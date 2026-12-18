'use strict';
/*
 * Oyun Odası sunucusu.  Çalıştırma: node server.js  (Node.js 18+, npm paketi gerekmez)
 *
 *   istemci -> sunucu : POST /api      (komut ve hamleler, JSON)
 *   sunucu -> istemci : GET  /events   (Server-Sent Events)
 *
 * Bu dosya oyunların kuralını bilmez; kurallar oyun-*.js motorlarındadır (arayüz: ortak.js).
 * Her değişiklikte oyuncuya, kendi koltuğunun görebileceği durumun tamamı gönderilir.
 */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), zlib = require('zlib');
const { Hata, need, rnd, range } = require('./ortak');
const MOTOR = { ...require('./oyun-tahta'), ...require('./oyun-kart'), ...require('./oyun-tas'), ...require('./oyun-tapu') };

const PORT = Number(process.env.PORT) || 3000;
const GRACE_MS = Number(process.env.GRACE_MS) || 90_000; // kopan oyuncunun koltuğunu tutma süresi
const HIZ = Number(process.env.HIZ) || 1;                // test için: bekleme sürelerini böler
const HEARTBEAT_MS = 15_000, MAX_BODY = 8192, MAX_SESSIONS = 500, MAX_KISI = 6;
const AWAY_AFTER = 3;                // bu kadar sırayı üst üste kaçıranın yerine bot oynar, dönünce bırakır
const SURELER = [0, 30, 60, 120];
const CODE_CHARS = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
const BOT_AD = ['Bot Ada', 'Bot Can', 'Bot Ece', 'Bot Kaan', 'Bot Mira', 'Bot Ozan'];
// Oyun başına izin verilen ayarlar; istemciden gelen başka değer yok sayılır
const el = { el: [1, 3, 5, 7, 11] }, AYAR = {
  xox: { buyuk: [false, true] }, amiral: { temas: [false, true], tekrar: [false, true] }, okcu: { ruzgar: [true, false], gez: [false, true] }, tapu: { tur: [30, 20, 50, 0] },
  batak: el, batak3: { ...el, gomme: [false, true] }, rus: el, pisti: el, pis7: el, okey: el, okey101: { ...el, katlamali: [false, true] },
};

const sessions = new Map(), rooms = new Map();
const cleanName = (n) => String(n ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, 16);

function newSession() {
  need(sessions.size < MAX_SESSIONS, 'Sunucu dolu, biraz sonra tekrar dene.');
  const s = { token: crypto.randomBytes(18).toString('base64url'), name: '', room: null, res: null, grace: null };
  sessions.set(s.token, s); startGrace(s); return s;
}
function startGrace(s) { clearTimeout(s.grace); s.grace = setTimeout(() => { if (s.res) return; try { leave(s, 'koptu'); } catch (e) { console.error('ayrılma hatası', e && e.stack); } sessions.delete(s.token); }, GRACE_MS); }
function newCode() { for (;;) { const c = range(4).map(() => CODE_CHARS[rnd(CODE_CHARS.length)]).join(''); if (!rooms.has(c)) return c; } }

/* ---------- Oda ---------- */
const seatOf = (room, s) => (room.seats ? room.seats.findIndex((k) => k.s === s) : -1);
const fits = (id, n) => n >= MOTOR[id].min && n <= MOTOR[id].max;
function setGame(room, id, n) {
  const E = MOTOR[id]; room.game = id; room.n = Math.max(E.min, Math.min(E.max, Math.max(n || 2, room.people.length)));
  room.opts = {}; for (const k in AYAR[id] || {}) room.opts[k] = AYAR[id][k][0];
}
function start(room) {
  const E = MOTOR[room.game]; need(E, 'Önce bir oyun seç.'); need(room.people.length <= room.n, `Bu oyun ${room.n} kişi için ayarlı, odada ${room.people.length} kişi var.`);
  let b = 0; const used = new Set(room.people.map((p) => p.s.name));
  room.seats = room.people.map((p) => ({ s: p.s, name: p.s.name, bot: false, away: false, missed: 0 }));
  while (room.seats.length < room.n) { while (used.has(BOT_AD[b % 6])) b++; room.seats.push({ s: null, name: BOT_AD[b++ % 6], bot: true, away: false, missed: 0 }); }
  room.round = (room.round || 0) + 1; room.G = E.create(room.n, room.opts, room.round === 1 ? rnd(room.n) : room.round % room.n);
  room.phase = 'game'; room.gid = crypto.randomBytes(4).toString('hex'); room.sonuc = null; room.err = 0; sched(room); pushRoom(room); pushLobby();
}
// Her hamleden sonra: süreyi, bot düşünme payını ve bekleme adımını yeniden kur
function sched(room) {
  const G = room.G, now = Date.now(), a = (G.anim || 0) / HIZ; G.anim = 0; room.a = a;
  if (G.over) { room.phase = 'over'; room.stepAt = room.deadline = 0; room.sonuc = G.over; for (const i of G.over.win) { const p = room.people.find((q) => q.s === room.seats[i].s); if (p) p.wins++; } return; }
  if (G.pause) { room.stepAt = now + a + G.pause / HIZ; room.deadline = 0; return; }
  room.stepAt = 0; room.botAt = now + a + (650 + rnd(750)) / HIZ * (room.game === 'tapu' ? .55 : 1); // Tapu'da bir tur çok hamle: botlar bekletmesin
  const hazirlik = G.ph === 'placing' ? 2 : 1; room.deadline = room.turnSec ? now + a + room.turnSec * 1000 * hazirlik : 0;
}
function play(room, seat, move) { MOTOR[room.game].act(room.G, seat, move); room.err = 0; sched(room); pushRoom(room); }
function botPlay(room, seat) {
  try { play(room, seat, MOTOR[room.game].bot(room.G, seat, room.seats[seat].bot ? room.level : 1)); } catch (e) { // beklenmez; kilitlenmesin
    console.error('bot hatası', room.game, e.message); if (++room.err > 10) { room.G.over = { win: [], text: 'Beklenmeyen bir hata oldu, oyun iptal edildi.' }; sched(room); pushRoom(room); } else room.botAt = Date.now() + 300;
  }
}
function tick() {
  const now = Date.now();
  for (const room of rooms.values()) try {
    if (room.phase !== 'game') continue; const G = room.G, E = MOTOR[room.game];
    if (room.stepAt) { if (now >= room.stepAt) { G.pause = 0; E.step(G); sched(room); pushRoom(room); } continue; }
    const T = E.turn(G), b = now >= room.botAt ? T.find((i) => room.seats[i].bot || room.seats[i].away) : undefined;
    if (b !== undefined) { botPlay(room, b); continue; }
    if (room.deadline && now >= room.deadline) for (const i of T) { const k = room.seats[i]; if (k.bot || k.away || room.phase !== 'game') continue; if (++k.missed >= AWAY_AFTER) k.away = true; botPlay(room, i); }
  } catch (e) { odaHata(room, e); }
}
// Bir odadaki hata bütün sunucuyu düşürmesin: o oyunu kapat, diğerleri sürsün
function odaHata(room, e) {
  console.error('oda hatası', room.code, room.game, e && e.stack);
  try { if (room.G) { room.G.over = { win: [], text: 'Beklenmeyen bir hata oldu, oyun durduruldu.' }; room.G.pause = 0; room.stepAt = 0; } room.phase = 'over'; room.sonuc = room.G ? room.G.over : null; pushRoom(room); } catch { rooms.delete(room.code); }
}
function leave(s, why) {
  const room = s.room; if (!room) return; s.room = null; room.people = room.people.filter((p) => p.s !== s);
  if (!room.people.length) { rooms.delete(room.code); return pushLobby(); }
  if (room.host === s) room.host = room.people[0].s;
  const i = seatOf(room, s);
  if (i >= 0 && room.phase === 'game') {
    const k = room.seats[i]; k.s = null;
    if (room.seats.length === 2 && room.seats[1 - i].s) { room.G.over = { win: [1 - i], text: why === 'koptu' ? 'Rakibin bağlantısı geri gelmedi.' : 'Rakip oyundan çıktı.' }; room.G.pause = 0; sched(room); } else { k.bot = true; k.name += ' (bot)'; room.botAt = Date.now() + 1200; } // kalanlar oyuna devam eder
  } else if (i >= 0) room.seats[i].s = null;
  room.notice = `${s.name} odadan ayrıldı.`; pushRoom(room); pushLobby();
}

/* ---------- Görünüm ---------- */
const roomList = () => [...rooms.values()].filter((r) => r.phase !== 'game' && !r.hidden && r.people.length < MAX_KISI).map((r) => ({ code: r.code, host: r.host.name, game: r.game, kisi: r.people.length }));
function viewFor(s) {
  const r = s.room; if (!r) return { rooms: roomList() };
  const seat = seatOf(r, s), E = MOTOR[r.game], oyun = r.phase !== 'lobby' && r.G && seat >= 0; // oyun bitince gelen kişi oda ekranını görür
  return { room: {
    code: r.code, phase: oyun ? r.phase : 'lobby', host: r.host === s, hostName: r.host.name, game: r.game, n: r.n, level: r.level, turnSec: r.turnSec, opts: r.opts, notice: r.notice || null, gid: r.gid,
    people: r.people.map((p) => ({ name: p.s.name, me: p.s === s, online: !!p.s.res, wins: p.wins })),
    ...(oyun ? { seat, seats: r.seats.map((k) => ({ name: k.name, bot: k.bot, away: k.away, gitti: !k.bot && !k.s, online: k.bot || !!(k.s && k.s.res) })), turn: r.G.over || r.G.pause ? [] : E.turn(r.G), remainMs: r.deadline ? Math.max(0, r.deadline - Date.now()) : null, sum: r.G.sum || null, sonuc: r.sonuc, anim: r.a, g: E.view(r.G, seat) } : {}),
  } };
}
function push(s) { if (!s.res) return; try { s.res.write(`data: ${JSON.stringify(viewFor(s))}\n\n`); } catch (e) { console.error('gönderim hatası', s.room && s.room.game, e && e.message); } }
function pushRoom(room) { for (const p of room.people) push(p.s); room.notice = null; }
function pushLobby() { for (const s of sessions.values()) if (!s.room) push(s); }

/* ---------- Komutlar ---------- */
const hostRoom = (s) => { need(s.room, 'Bir odada değilsin.'); need(s.room.host === s, 'Bunu yalnızca odayı kuran yapabilir.'); return s.room; };
const actions = {
  create(s, m) {
    need(!s.room, 'Zaten bir odadasın.'); s.name = cleanName(m.name); need(s.name, 'Önce adını yaz.');
    const room = { code: newCode(), host: s, people: [{ s, wins: 0 }], hidden: m.hidden === true, phase: 'lobby', game: null, n: 2, level: 1, turnSec: 60, opts: {}, seats: null, G: null, round: 0 };
    rooms.set(room.code, room); s.room = room; pushRoom(room); pushLobby();
  },
  join(s, m) {
    need(!s.room, 'Zaten bir odadasın.'); s.name = cleanName(m.name); need(s.name, 'Önce adını yaz.');
    const room = rooms.get(String(m.code ?? '').trim().toUpperCase()); need(room, 'Bu kodla bir oda yok. Kodu kontrol et.'); need(room.phase !== 'game', 'Bu odada oyun sürüyor, bitince girebilirsin.'); need(room.people.length < MAX_KISI, 'Bu oda dolu.');
    const ad = s.name; let k = 2; while (room.people.some((p) => p.s.name === s.name)) s.name = `${ad.slice(0, 13)} ${k++}`;
    room.people.push({ s, wins: 0 }); s.room = room; if (room.game) room.n = Math.max(room.n, Math.min(MOTOR[room.game].max, room.people.length)); room.notice = `${s.name} odaya katıldı.`; pushRoom(room); pushLobby();
  },
  config(s, m) { // oyun, kişi sayısı, zorluk, süre, oyuna özel ayarlar
    const r = hostRoom(s); need(r.phase !== 'game', 'Oyun sürerken ayar değişmez.');
    if (m.game !== undefined) { if (m.game === null) r.game = null; else { need(Object.hasOwn(MOTOR, m.game), 'Böyle bir oyun yok.'); need(r.people.length <= MOTOR[m.game].max, `Bu oyun en çok ${MOTOR[m.game].max} kişilik, odada ${r.people.length} kişi var.`); setGame(r, m.game, r.n); } r.phase = 'lobby'; }
    if (m.n !== undefined) { need(r.game && Number.isInteger(m.n) && fits(r.game, m.n) && m.n >= r.people.length, 'Bu kişi sayısı olmaz.'); r.n = m.n; }
    if ([0, 1, 2].includes(m.level)) r.level = m.level; if (SURELER.includes(m.turnSec)) r.turnSec = m.turnSec;
    if (m.opt && r.game && AYAR[r.game] && Object.hasOwn(AYAR[r.game], m.opt) && AYAR[r.game][m.opt].includes(m.val)) r.opts[m.opt] = m.val;
    pushRoom(r); pushLobby();
  },
  start(s) { const r = hostRoom(s); need(r.phase !== 'game', 'Oyun zaten başladı.'); start(r); },
  move(s, m) {
    const r = s.room; need(r && r.phase === 'game', 'Şu an oyun yok.'); const i = seatOf(r, s); need(i >= 0, 'Bu oyunda koltuğun yok.');
    const k = r.seats[i]; if (k.away) { k.away = false; k.missed = 0; }
    need(!r.G.pause && MOTOR[r.game].turn(r.G).includes(i), 'Sıra sende değil.'); need(m.m && typeof m.m === 'object', 'Bozuk hamle.'); k.missed = 0; play(r, i, m.m);
  },
  back(s) { const r = s.room, i = r ? seatOf(r, s) : -1; if (i >= 0 && r.seats[i].away) { r.seats[i].away = false; r.seats[i].missed = 0; pushRoom(r); } },
  leave(s) { leave(s, 'ayrıldı'); push(s); },
};

/* ---------- HTTP ---------- */
function lanAddresses() {
  const score = (ip) => (ip.startsWith('192.168.56.') ? 3 : ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2); let ifs;
  try { ifs = os.networkInterfaces(); } catch { return []; } // yeni Android'de (Termux) izin hatası verebiliyor
  return Object.values(ifs).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address).sort((a, b) => score(a) - score(b));
}
const sendJson = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
function handleApi(req, res) {
  if (!String(req.headers['content-type']).startsWith('application/json')) return sendJson(res, 415, { error: 'JSON bekleniyor.' });
  const chunks = []; let size = 0; req.on('data', (d) => { size += d.length; if (size > MAX_BODY) req.destroy(); else chunks.push(d); }); req.on('error', () => {});
  req.on('end', () => {
    try {
      let m; try { m = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Hata('Bozuk istek.'); } need(m && typeof m === 'object', 'Bozuk istek.');
      if (m.type === 'hello') { const s = sessions.get(m.token) || newSession(); return sendJson(res, 200, { token: s.token, lan: lanAddresses()[0] || null, port: PORT }); }
      const s = sessions.get(m.token); if (!s) return sendJson(res, 401, { error: 'Oturum düştü, yeniden bağlanılıyor.' });
      need(Object.hasOwn(actions, m.type), 'Bilinmeyen komut.'); actions[m.type](s, m); sendJson(res, 200, { ok: true });
    } catch (e) { if (e instanceof Hata) return sendJson(res, 400, { error: e.message }); console.error(e); sendJson(res, 500, { error: 'Sunucu hatası.' }); }
  });
}
function handleEvents(req, res, url) {
  const s = sessions.get(url.searchParams.get('t')); if (!s) return sendJson(res, 401, { error: 'Oturum yok.' });
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); req.socket.setNoDelay(true); res.write('retry: 1500\n\n');
  if (s.res) { s.res.write('event: replaced\ndata: 1\n\n'); s.res.end(); }
  clearTimeout(s.grace); s.res = res; if (s.room) pushRoom(s.room); else push(s);
  res.on('close', () => { if (s.res !== res) return; s.res = null; startGrace(s); if (s.room) pushRoom(s.room); });
}
const MANIFEST = { name: 'Oyun Odası', short_name: 'Oyun Odası', lang: 'tr', start_url: '/', display: 'standalone', background_color: '#0b3f86', theme_color: '#0b3f86', icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }] };
// Yalnızca istemci dosyaları sunulur; motorlar ve sunucu kodu dışarı verilmez
const DOSYA = { '/': 'index.html', '/icon.png': 'icon.png', '/taslar.js': 'taslar.js' };
for (const f of fs.readdirSync(__dirname)) if (/^ekran-[a-z0-9]+\.(js|css)$/.test(f)) DOSYA['/' + f] = f;
const TIP = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png' }, bellek = {};
function handleFile(req, res, f) {
  let b = bellek[f]; if (!b) { try { const d = fs.readFileSync(path.join(__dirname, f)); b = bellek[f] = { d, z: f.endsWith('png') ? null : zlib.gzipSync(d), e: '"' + crypto.createHash('md5').update(d).digest('hex') + '"' }; } catch { res.writeHead(404); return res.end('Dosya eksik: ' + f); } }
  const h = { 'Content-Type': TIP[f.split('.').pop()], 'Cache-Control': 'no-cache', ETag: b.e, Vary: 'Accept-Encoding' }; if (req.headers['if-none-match'] === b.e) { res.writeHead(304, h); return res.end(); }
  if (b.z && /gzip/.test(req.headers['accept-encoding'] || '')) { h['Content-Encoding'] = 'gzip'; res.writeHead(200, h); return res.end(b.z); } res.writeHead(200, h); res.end(b.d);
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/saglik') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok ' + rooms.size + ' oda, surum 12182356'); }
  if (req.method === 'POST' && url.pathname === '/api') return handleApi(req, res);
  if (req.method === 'GET' && url.pathname === '/events') return handleEvents(req, res, url);
  if (req.method === 'GET' && url.pathname === '/manifest.webmanifest') { res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' }); return res.end(JSON.stringify(MANIFEST)); }
  if ((req.method === 'GET' || req.method === 'HEAD') && Object.hasOwn(DOSYA, url.pathname)) return handleFile(req, res, DOSYA[url.pathname]);
  res.writeHead(404); res.end();
});
// Son güvenlik ağı: yakalanmayan hata süreci kapatmasın, kayda düşsün
process.on('uncaughtException', (e) => console.error('yakalanmayan hata', e && e.stack));
process.on('unhandledRejection', (e) => console.error('yakalanmayan söz', e));
if (require.main === module) {
  setInterval(tick, 100); setInterval(() => { for (const s of sessions.values()) if (s.res) s.res.write(': hb\n\n'); }, HEARTBEAT_MS);
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} kullanımda. Başka port dene: PORT=8080 node server.js` : e); process.exit(1); });
  server.listen(PORT, '0.0.0.0', () => { console.log('\n  Oyun Odası hazır:\n'); for (const ip of lanAddresses()) console.log(`    http://${ip}:${PORT}`); console.log(`    http://localhost:${PORT}\n`); });
}
