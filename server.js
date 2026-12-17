'use strict';
/*
 * Amiral Battı - yerel ağ sunucusu
 *
 * Çalıştırma :  node server.js            (Node.js 18+, npm paketi gerekmez)
 * Port değişimi:  PORT=8080 node server.js  (Windows PowerShell: $env:PORT=8080; node server.js)
 *
 * Haberleşme:
 *   istemci -> sunucu : POST /api      (hamleler, JSON)
 *   sunucu -> istemci : GET  /events   (Server-Sent Events, tek yönlü kalıcı akış)
 *
 * Sunucu tek yetkilidir: her değişiklikte oyuncuya kendi görebileceği durumun
 * TAMAMI gönderilir. Paket kaybı / yeniden bağlanma sonrası ayrıca eşitleme gerekmez.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

/* ---------- Ayarlar ---------- */
const PORT = Number(process.env.PORT) || 3000;
const N = 10;                       // tahta kenarı
const FLEET = [                     // klasik filo: toplam 17 kare
  { name: 'Uçak gemisi', len: 5 },
  { name: 'Zırhlı', len: 4 },
  { name: 'Kruvazör', len: 3 },
  { name: 'Denizaltı', len: 3 },
  { name: 'Muhrip', len: 2 },
];
// Telefon ekranı kapanınca akış kopar; oyuncuya dönmesi için tanınan süre.
const GRACE_MS = Number(process.env.GRACE_MS) || 90_000;
const HEARTBEAT_MS = 15_000;        // ara cihazlar boş bağlantıyı kapatmasın diye
const ANIM_MS = 2500;              // mermi + patlama + tahta dönüşü süresi oyuncunun süresinden yenmesin
const MAX_MISSED_TURNS = 3;         // arka arkaya süresi dolan sıra -> hükmen yenilgi
const TURN_CHOICES = [0, 30, 60];   // saniye, 0 = süresiz
const MAX_BODY = 4096;              // bayt
const MAX_SESSIONS = 500;
const CODE_CHARS = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; // karışan 0/O, 1/I yok

/* ---------- Oyun kuralları (ağdan bağımsız, saf fonksiyonlar) ---------- */

// Geminin kapladığı hücre indeksleri; tahta dışına taşıyorsa null
function shipCells(ship, len) {
  const { x, y, v } = ship;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) return null;
  if ((v ? x : x + len - 1) >= N || (v ? y + len - 1 : y) >= N) return null;
  return Array.from({ length: len }, (_, i) => (v ? (y + i) * N + x : y * N + x + i));
}

// Geçerliyse [{x,y,v,cells}], değilse null döner
function validateFleet(raw, allowTouch) {
  if (!Array.isArray(raw) || raw.length !== FLEET.length) return null;
  const owner = new Array(N * N).fill(-1);
  const fleet = [];
  for (let i = 0; i < raw.length; i++) {
    if (!raw[i] || typeof raw[i] !== 'object') return null;
    const ship = { x: raw[i].x, y: raw[i].y, v: raw[i].v === true };
    const cells = shipCells(ship, FLEET[i].len);
    if (!cells) return null;
    for (const c of cells) {
      const r = allowTouch ? 0 : 1; // temas yasaksa 8 komşuya da bak
      const cx = c % N, cy = Math.floor(c / N);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const o = owner[ny * N + nx];
        if (o !== -1 && o !== i) return null;
      }
    }
    for (const c of cells) owner[c] = i;
    fleet.push({ ...ship, cells });
  }
  return fleet;
}

const isSunk = (ship, shots) => ship.cells.every((c) => shots[c]);

// shots: bu tahtaya atılan atışlar (bool[100]). 0 boş, 1 karavana, 2 isabet, 3 batık
function boardView(fleet, shots) {
  const out = new Array(N * N).fill(0);
  for (let c = 0; c < out.length; c++) if (shots[c]) out[c] = 1;
  if (fleet) for (const s of fleet) {
    const val = isSunk(s, shots) ? 3 : 2;
    for (const c of s.cells) if (shots[c]) out[c] = val;
  }
  return out;
}

/* ---------- Oturumlar ve odalar ---------- */
const sessions = new Map(); // token -> oturum
const rooms = new Map();    // kod   -> oda

class UserError extends Error {}
const need = (cond, msg) => { if (!cond) throw new UserError(msg); };

function newSession() {
  need(sessions.size < MAX_SESSIONS, 'Sunucu dolu, biraz sonra tekrar dene.');
  const s = { token: crypto.randomBytes(18).toString('base64url'), name: '', room: null, res: null, grace: null };
  sessions.set(s.token, s);
  startGrace(s);
  return s;
}

function startGrace(s) {
  clearTimeout(s.grace);
  s.grace = setTimeout(() => {
    if (s.res) return;
    leaveRoom(s, 'koptu');
    sessions.delete(s.token);
  }, GRACE_MS);
}

function newCode() {
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(code)) return code;
  }
}

const cleanName = (n) => String(n ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, 16);
// side: 0 mavi, 1 kırmızı
const newPlayer = (s, side) => ({ s, side, fleet: null, shots: new Array(N * N).fill(false), wins: 0, again: false, missed: 0, fired: 0, hits: 0 });
const otherOf = (room, p) => room.players.find((q) => q !== p) || null;

function resetRound(room, phase) {
  room.phase = phase;
  room.turn = null; room.deadline = 0; room.winner = null; room.reason = null; room.last = null; room.shotNo = 0;
  for (const p of room.players) {
    Object.assign(p, { fleet: null, shots: new Array(N * N).fill(false), again: false, missed: 0, fired: 0, hits: 0 });
  }
}

function setTurn(room, p) {
  room.turn = p;
  room.deadline = room.opts.turnSec ? Date.now() + room.opts.turnSec * 1000 + ANIM_MS : 0;
}

function finish(room, winner, reason) {
  room.phase = 'over'; room.winner = winner; room.reason = reason;
  room.loser = otherOf(room, winner);
  room.turn = null; room.deadline = 0;
  winner.wins++;
}

function leaveRoom(s, reason) {
  const room = s.room;
  if (!room) return;
  s.room = null;
  const me = room.players.find((p) => p.s === s);
  const opp = otherOf(room, me);
  if (room.phase === 'battle' && opp) {
    room.goneFleet = me.fleet;        // maç sonu ekranında gösterilecek
    room.goneShots = me.shots;
    room.goneName = s.name;
    finish(room, opp, reason);
  }
  room.players = room.players.filter((p) => p !== me);
  if (!room.players.length) rooms.delete(room.code);
  else {
    if (room.phase === 'placing') { resetRound(room, 'waiting'); room.notice = `${s.name} odadan ayrıldı.`; }
    pushRoom(room);
  }
  pushLobby();
}

/* ---------- İstemciye giden görünüm ---------- */
const roomList = () => [...rooms.values()]
  .filter((r) => r.phase === 'waiting' && !r.opts.hidden)
  .map((r) => ({ code: r.code, host: r.players[0].s.name, opts: r.opts }));

// KRİTİK: rakibin YÜZEN gemilerinin konumu maç bitene kadar bu nesneye asla yazılmaz.
// Yazılsaydı tarayıcının geliştirici konsolundan görülebilirdi.
function viewFor(s) {
  const room = s.room;
  if (!room) return { rooms: roomList() };
  const me = room.players.find((p) => p.s === s);
  const opp = otherOf(room, me);
  const oppFleet = opp ? opp.fleet : room.goneFleet;
  const oppShots = opp ? opp.shots : room.goneShots;
  const over = room.phase === 'over';
  const bare = (f) => f && f.map(({ x, y, v }) => ({ x, y, v }));
  // Batan gemi artık sır değil: enkazı çizilebilsin diye konumu gönderilir, kalanlar null kalır
  const wrecks = (f, shots) => (f ? f.map((sh) => (over || isSunk(sh, shots) ? { x: sh.x, y: sh.y, v: sh.v } : null)) : null);
  const sunk = (f, shots) => FLEET.map((_, i) => !!(f && shots && isSunk(f[i], shots)));
  return {
    room: {
      code: room.code, phase: room.phase, opts: room.opts, notice: room.notice || null,
      me: { name: s.name, side: me.side, ready: !!me.fleet, fleet: bare(me.fleet), board: boardView(me.fleet, me.shots),
            sunk: sunk(me.fleet, me.shots), wins: me.wins, again: me.again, fired: me.fired, hits: me.hits },
      opp: (opp || (over && room.goneName)) ? {
        name: opp ? opp.s.name : room.goneName, here: !!opp, online: !!(opp && opp.s.res),
        ready: !!(opp && opp.fleet), board: boardView(oppFleet, oppShots || []), sunk: sunk(oppFleet, oppShots),
        fleet: wrecks(oppFleet, oppShots), side: 1 - me.side, wins: opp ? opp.wins : 0, again: !!(opp && opp.again),
      } : null,
      shotNo: room.shotNo,
      myTurn: room.turn === me,
      // Mutlak saat değil KALAN süre: cihazların saatleri birbirini tutmayabilir.
      remainMs: room.deadline ? Math.max(0, room.deadline - Date.now()) : null,
      won: over ? room.winner === me : null, reason: room.reason,
      last: room.last ? { ...room.last, by: undefined, mine: room.last.by === me } : null,
    },
  };
}

function push(s) { if (s.res) s.res.write(`data: ${JSON.stringify(viewFor(s))}\n\n`); }
function pushRoom(room) { for (const p of room.players) push(p.s); room.notice = null; }
function pushLobby() { for (const s of sessions.values()) if (!s.room) push(s); }

/* ---------- Oyuncu komutları ---------- */
function inRoom(s, ...phases) {
  need(s.room, 'Bir odada değilsin.');
  need(phases.includes(s.room.phase), 'Bu hamle şu an yapılamaz.');
  const me = s.room.players.find((p) => p.s === s);
  return { room: s.room, me, opp: otherOf(s.room, me) };
}

const actions = {
  create(s, m) {
    need(!s.room, 'Zaten bir odadasın.');
    s.name = cleanName(m.name); need(s.name, 'Önce adını yaz.');
    const o = m.opts || {};
    const room = {
      code: newCode(), phase: 'waiting', players: [newPlayer(s, 0)],
      opts: {
        hitAgain: o.hitAgain === true, allowTouch: o.allowTouch === true, hidden: o.hidden === true,
        turnSec: TURN_CHOICES.includes(o.turnSec) ? o.turnSec : 60,
      },
    };
    resetRound(room, 'waiting');
    rooms.set(room.code, room); s.room = room;
    pushRoom(room); pushLobby();
  },
  join(s, m) {
    need(!s.room, 'Zaten bir odadasın.');
    s.name = cleanName(m.name); need(s.name, 'Önce adını yaz.');
    const room = rooms.get(String(m.code ?? '').trim().toUpperCase());
    need(room, 'Bu kodla bir oda yok. Kodu kontrol et.');
    need(room.phase === 'waiting' && room.players.length === 1, 'Bu oda dolu.');
    room.players.push(newPlayer(s, 1 - room.players[0].side)); s.room = room;
    room.goneFleet = room.goneShots = room.goneName = room.loser = null;
    resetRound(room, 'placing');
    pushRoom(room); pushLobby();
  },
  place(s, m) {
    const { room, me, opp } = inRoom(s, 'placing');
    const fleet = validateFleet(m.fleet, room.opts.allowTouch);
    need(fleet, 'Gemi yerleşimi geçersiz.');
    me.fleet = fleet;
    if (opp.fleet) {
      room.phase = 'battle';
      // Rövanşta kaybeden başlar, ilk maçta kura
      setTurn(room, room.players.includes(room.loser) ? room.loser : room.players[crypto.randomInt(2)]);
    }
    pushRoom(room);
  },
  unplace(s) { const { room, me } = inRoom(s, 'placing'); me.fleet = null; pushRoom(room); },
  fire(s, m) {
    const { room, me, opp } = inRoom(s, 'battle');
    need(room.turn === me, 'Sıra rakipte.');
    const c = m.cell;
    need(Number.isInteger(c) && c >= 0 && c < N * N, 'Geçersiz kare.');
    need(!opp.shots[c], 'Bu kareye zaten ateş ettin.');
    opp.shots[c] = true; me.missed = 0; me.fired++;
    const idx = opp.fleet.findIndex((sh) => sh.cells.includes(c));
    const hit = idx !== -1;
    if (hit) me.hits++;
    const sank = hit && isSunk(opp.fleet[idx], opp.shots);
    room.shotNo++;
    room.last = { by: me, cell: c, kind: sank ? 'sunk' : hit ? 'hit' : 'miss', ship: sank ? FLEET[idx].name : null };
    if (opp.fleet.every((sh) => isSunk(sh, opp.shots))) finish(room, me, 'filo');
    else setTurn(room, hit && room.opts.hitAgain ? me : opp);
    pushRoom(room);
  },
  again(s) {
    const { room, me, opp } = inRoom(s, 'over');
    if (!opp) {                       // rakip gitti: odayı yeniden ilana çıkar
      room.goneFleet = room.goneShots = room.goneName = room.loser = null;
      me.wins = 0; resetRound(room, 'waiting'); pushLobby();
    } else { me.again = true; if (opp.again) resetRound(room, 'placing'); }
    pushRoom(room);
  },
  leave(s) { leaveRoom(s, 'ayrıldı'); push(s); },
};

/* ---------- Zamanlayıcılar ---------- */
function tick() {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.phase !== 'battle' || !room.deadline || now < room.deadline) continue;
    const late = room.turn, opp = otherOf(room, late);
    room.shotNo++;
    room.last = { by: late, cell: null, kind: 'timeout', ship: null };
    if (++late.missed >= MAX_MISSED_TURNS) finish(room, opp, 'süre');
    else setTurn(room, opp);
    pushRoom(room);
  }
}

/* ---------- HTTP ---------- */
function lanAddresses() {
  const score = (ip) => (ip.startsWith('192.168.56.') ? 3 : ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
  let ifs;
  // Yeni Android sürümlerinde (Termux) bu çağrı izin hatası fırlatabiliyor; oyun yine de çalışsın
  try { ifs = os.networkInterfaces(); } catch { return []; }
  return Object.values(ifs).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address)
    .sort((a, b) => score(a) - score(b));
}

const sendJson = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
};

function handleApi(req, res) {
  // JSON zorunluluğu başka sitelerden gizlice form gönderilmesini de engeller
  if (!String(req.headers['content-type']).startsWith('application/json')) return sendJson(res, 415, { error: 'JSON bekleniyor.' });
  const chunks = []; let size = 0;
  req.on('data', (d) => { size += d.length; if (size > MAX_BODY) req.destroy(); else chunks.push(d); });
  req.on('error', () => {});
  req.on('end', () => {
    try {
      let m;
      try { m = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new UserError('Bozuk istek.'); }
      need(m && typeof m === 'object', 'Bozuk istek.');
      if (m.type === 'hello') {
        const s = sessions.get(m.token) || newSession();
        return sendJson(res, 200, { token: s.token, lan: lanAddresses()[0] || null, port: PORT, fleet: FLEET });
      }
      const s = sessions.get(m.token);
      if (!s) return sendJson(res, 401, { error: 'Oturum düştü, sayfa yenileniyor.' });
      need(Object.hasOwn(actions, m.type), 'Bilinmeyen komut.');
      actions[m.type](s, m);
      sendJson(res, 200, { ok: true });
    } catch (e) {
      if (e instanceof UserError) return sendJson(res, 400, { error: e.message });
      console.error(e);
      sendJson(res, 500, { error: 'Sunucu hatası.' });
    }
  });
}

function handleEvents(req, res, url) {
  const s = sessions.get(url.searchParams.get('t'));
  if (!s) return sendJson(res, 401, { error: 'Oturum yok.' });
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  req.socket.setNoDelay(true);      // Nagle kapalı: küçük paketler bekletilmesin
  res.write('retry: 1500\n\n');
  if (s.res) { s.res.write('event: replaced\ndata: 1\n\n'); s.res.end(); } // aynı oturum ikinci sekmede açıldı
  clearTimeout(s.grace);
  s.res = res;
  if (s.room) pushRoom(s.room); else push(s);
  res.on('close', () => {
    if (s.res !== res) return;
    s.res = null; startGrace(s);
    if (s.room) pushRoom(s.room);
  });
}

// Telefonda "Ana ekrana ekle" denince uygulama gibi tam ekran açılması için
const MANIFEST = {
  name: 'Amiral Battı', short_name: 'Amiral Battı', lang: 'tr', start_url: '/', display: 'standalone',
  background_color: '#0b3f86', theme_color: '#0b3f86',
  icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }],
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/api') return handleApi(req, res);
  if (req.method === 'GET' && url.pathname === '/events') return handleEvents(req, res, url);
  if (req.method === 'GET' && url.pathname === '/manifest.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
    return res.end(JSON.stringify(MANIFEST));
  }
  if (req.method === 'GET' && url.pathname === '/icon.png') {
    return fs.readFile(path.join(__dirname, 'icon.png'), (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=86400' }); res.end(buf);
    });
  }
  if (req.method === 'GET' && url.pathname === '/') {
    return fs.readFile(path.join(__dirname, 'index.html'), (err, buf) => {
      if (err) { res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('index.html, server.js ile aynı klasörde olmalı.'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
  }
  res.writeHead(404); res.end();
});

if (require.main === module) {
  setInterval(tick, 250);
  setInterval(() => { for (const s of sessions.values()) if (s.res) s.res.write(': hb\n\n'); }, HEARTBEAT_MS);
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} kullanımda. Başka port dene: PORT=8080 node server.js` : e);
    process.exit(1);
  });
  server.listen(PORT, '0.0.0.0', () => { // 0.0.0.0: tüm ağ arayüzlerini dinle
    console.log('\n  Amiral Battı hazır. Aynı ağdaki cihazlardan şu adresi açın:\n');
    const ips = lanAddresses();
    for (const ip of ips) console.log(`    http://${ip}:${PORT}`);
    if (!ips.length) console.log(`    http://BU-CİHAZIN-IP-ADRESİ:${PORT}   (Wi-Fi ayarlarından bakın)`);
    console.log(`    http://localhost:${PORT}   (bu bilgisayar)\n`);
  });
}

module.exports = { validateFleet, boardView, shipCells, FLEET };
