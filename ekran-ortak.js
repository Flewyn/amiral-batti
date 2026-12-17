'use strict';
/* Ortak kabuk: bağlantı, oda, oyun seçimi, sonuç ekranı, efekt ve ses.
 * Her oyun EKRAN[id] = { tema, kur(kok, api) -> { guncelle(g, r), ek(i, g, r), soz(g, r), bitir() } } olarak eklenir. */
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const svg = (vb, inner, cls = '') => `<svg viewBox="${vb}" class="${cls}" aria-hidden="true">${inner}</svg>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const coarse = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RENK = ['#2f86ff', '#ff4a4f', '#27b36a', '#ffb020', '#a66bff', '#ff6fb5'];
const EKRAN = {};
const store = { get(a, k) { try { return a().getItem(k); } catch { return null; } }, set(a, k, v) { try { a().setItem(k, v); } catch {} } };
// Telefonda uygulama kapanınca koltuk kaybolmasın; masaüstünde iki sekme iki oyuncu olabilsin
const loc = () => localStorage, ses = () => (coarse ? localStorage : sessionStorage);

let token = null, lan = null, port = '', es = null, room = null, cur = null, deadline = null;

/* ---------- Sunucu bağlantısı ---------- */
async function post(body) {
  const r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, ...body }) }), j = await r.json();
  if (r.status === 401) { connect(); throw new Error(j.error); } if (!r.ok) throw new Error(j.error); return j;
}
const send = (type, extra) => post({ type, ...extra }).then(() => true, (e) => { toast(e instanceof TypeError ? 'Sunucuya ulaşılamıyor. Ağ bağlantını kontrol et.' : e.message); return false; });
let connId = 0;
async function connect() {
  const id = ++connId; if (es) es.close();
  try {
    const h = await post({ type: 'hello', token: token || store.get(ses, 'ab-token') }); if (id !== connId) return;
    token = h.token; lan = h.lan; port = h.port; store.set(ses, 'ab-token', token);
  } catch { toast('Sunucuya ulaşılamıyor, yeniden deneniyor.'); return setTimeout(() => id === connId && connect(), 2000); }
  es = new EventSource('/events?t=' + encodeURIComponent(token)); es.onmessage = (e) => render(JSON.parse(e.data));
  es.addEventListener('replaced', () => { es.close(); toast('Oyun başka bir sekmede açıldı. Buradan devam etmek için sayfayı yenile.', true); });
  es.onerror = () => { if (id === connId && es.readyState === 2) setTimeout(() => id === connId && connect(), 1500); };
}
// Telefon arka plandaki sayfayı dondurur, akış sessizce ölebilir: öne gelince yeniden bağlan
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else { if (hiddenAt && Date.now() - hiddenAt > 2000) connect(); keepAwake(); } });
let wake = null;
async function keepAwake() {
  const want = room && room.phase === 'game';
  try { if (want && !document.hidden && navigator.wakeLock && (!wake || wake.released)) { wake = { released: false }; wake = await navigator.wakeLock.request('screen'); } else if (!want && wake && wake.release) { wake.release(); wake = null; } } catch { wake = null; }
}
let toastT;
function toast(msg, keep) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastT); if (!keep) toastT = setTimeout(() => { $('toast').hidden = true; }, 3500); }

/* ---------- Arka plan teması: iki katman arasında yumuşak geçiş ---------- */
const TEMA = { deniz: ['#2b8fe0', '#0b4a98', '#062a5e', 1], kizil: ['#f0604d', '#b01a31', '#5a0a14', 1], cuha: ['#2f8f62', '#17603f', '#0a3322'], ahsap: ['#b97a45', '#7a4724', '#3c200f'], gece: ['#5a6b86', '#323f58', '#181f30'], gok: ['#8fd3ff', '#4ba3e6', '#1e5f9e'], mor: ['#8a63d8', '#51348f', '#25164a'], kum: ['#4fa79a', '#23695f', '#0e3832'] };
let temaAd = '', kat = 0;
function tema(ad) {
  if (ad === temaAd) return; temaAd = ad; const [a, b, c, w] = TEMA[ad], L = $('bg').querySelectorAll('i'); kat = 1 - kat;
  L[kat].style.background = `radial-gradient(120% 70% at 50% 0,${a},${b} 55%,${c})`; L[kat].style.opacity = 1; L[1 - kat].style.opacity = 0; L[kat].style.zIndex = 1; L[1 - kat].style.zIndex = 0;
  $('bg').classList.toggle('dalga', !!w); document.documentElement.style.setProperty('--deep', c); document.documentElement.style.setProperty('--btn', b); document.querySelector('meta[name=theme-color]').content = b;
}

/* ---------- Efektler: tek tuval, yalnızca parçacık varken çalışır ---------- */
const fx = (() => {
  const cv = $('fx'), g = cv.getContext('2d');
  let P = [], raf = 0, prev = 0, dpr = 1;
  const sprite = (stops) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, col]) => r.addColorStop(o, col)); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return c;
  };
  const S = {
    fire: sprite([[0, '#fffbe0'], [.25, '#ffd24a'], [.55, '#ff6a1acc'], [1, '#c0140000']]),
    smoke: sprite([[0, '#2b2523d9'], [.6, '#3a343080'], [1, '#3a343000']]),
    water: sprite([[0, '#ffffff'], [.5, '#d8f6ffcc'], [1, '#9fe4ff00']]),
  };
  const R = (a, b) => a + Math.random() * (b - a);
  function frame(now) {
    const dt = Math.min(.05, (now - prev) / 1000); prev = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    P = P.filter((p) => (p.t += dt) < p.life);
    for (const p of P) {
      if (p.t < 0) continue;      // gecikmeli başlayan
      const k = p.t / p.life;
      if (p.type === 'shell') {   // kavisli mermi: yükseldikçe büyür, gölgesi ayrılır
        const h = Math.sin(Math.PI * k), x = p.x + (p.x1 - p.x) * k, y = p.y + (p.y1 - p.y) * k, r = p.s * (.13 + .2 * h);
        g.globalAlpha = .35; g.fillStyle = '#001'; g.beginPath(); g.arc(x + h * p.s, y + h * p.s * 1.4, r, 0, 7); g.fill();
        g.globalAlpha = 1; g.fillStyle = '#1b1b22'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = '#ffb347'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .4, 0, 7); g.fill(); continue;
      }
      if (p.type === 'ring') {
        g.globalAlpha = (1 - k) * p.a; g.strokeStyle = p.c; g.lineWidth = p.w * (1 - k) + .5; g.beginPath(); g.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * Math.sqrt(k), 0, 7); g.stroke(); continue;
      }
      p.vy += p.g * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const r = p.r0 + (p.r1 - p.r0) * k;
      g.globalAlpha = Math.min(1, (1 - k) * 1.6) * p.a; g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      if (p.type === 'bit') { g.fillStyle = p.c; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); } else g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
    raf = P.length ? requestAnimationFrame(frame) : 0;
  }
  const add = (o) => {
    if (calm) return;
    P.push({ t: -(o.delay || 0), vx: 0, vy: 0, g: 0, drag: 0, a: 1, ...o });
    if (!raf) {
      dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
      prev = performance.now(); raf = requestAnimationFrame(frame);
    }
  };
  const burst = (n, f) => { for (let i = 0; i < n; i++) { const a = R(0, 6.283); add(f(Math.cos(a), Math.sin(a))); } };
  const KR = ['#2f86ff', '#ff4a4f', '#27b36a', '#ffd23f', '#ff6fb5', '#fff'];
  return {
    konfeti(x, y, delay = 0) { burst(26, (a) => ({ type: 'bit', c: KR[Math.random() * 6 | 0], x, y, vx: a * R(40, 260), vy: -R(80, 420), g: 520, drag: .8, r0: R(2.5, 5), r1: 2, life: R(1.2, 2.2), delay })); },
    kivilcim(x, y, c, n = 14) { burst(n, (a, b) => ({ type: 'bit', c, x, y, vx: a * R(40, 170), vy: b * R(40, 170), drag: 2, r0: R(1.5, 3.5), r1: .5, life: R(.35, .7) })); },
    shell(from, to, ms) { add({ type: 'shell', ...from, x1: to.x, y1: to.y, s: to.s, life: ms / 1000 }); },
    boom({ x, y, s }, k = 1, delay = 0) {
      add({ spr: S.fire, x, y, r0: s * 1.1 * k, r1: s * 2.6 * k, life: .28, add: true, delay });
      add({ type: 'ring', x, y, r0: s * .3, r1: s * 2.4 * k, w: 5, c: '#fff1c4', life: .45, delay });
      burst(16 * k, (a, b) => { const v = R(.3, 3) * s * k; return { spr: S.smoke, x, y, vx: a * v, vy: b * v - s, g: -s * 1.2, drag: 1.5, r0: s * .35, r1: s * R(.8, 1.3) * k, life: R(.8, 1.5), a: .75, delay: delay + .08 }; });
      burst(26 * k, (a, b) => { const v = R(1, 7) * s * k; return { spr: S.fire, x, y, vx: a * v, vy: b * v, drag: 4, r0: s * R(.35, .7), r1: s * .1, life: R(.35, .8), add: true, delay }; });
      burst(18 * k, (a, b) => { const v = R(4, 11) * s * k; return { type: 'bit', c: Math.random() < .5 ? '#ffd24a' : '#2a2a30', x, y, vx: a * v, vy: b * v - s * 2, g: s * 16, drag: .6, r0: R(1, 2.8), r1: .6, life: R(.5, 1), delay }; });
    },
    splash({ x, y, s }) {
      for (let i = 0; i < 3; i++) add({ type: 'ring', x, y, r0: s * .1, r1: s * (1 + i * .35), w: 3, c: '#fff', life: .9, delay: i * .13 });
      burst(8, (a, b) => ({ spr: S.water, x, y, vx: a * s, vy: b * s * .5 - s * 2.5, g: s * 7, r0: s * .35, r1: s * .55, life: .6, a: .85 }));
      burst(26, (a) => ({ spr: S.water, x, y, vx: a * R(.4, 2.6) * s, vy: -R(3, 9) * s, g: s * 20, r0: s * R(.08, .2), r1: s * .05, life: R(.5, .9) }));
    },
  };
})();

/* ---------- Ses: dosyasız, anlık üretilir ---------- */
const sfx = (() => {
  let ac = null, noise = null, muted = store.get(loc, 'ab-mute') === '1';
  addEventListener('pointerup', () => { // tarayıcılar sesi ancak ilk dokunuştan sonra açar
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume();
      if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch {}
  });
  const ok = () => !muted && ac && ac.state === 'running';
  function hiss(type, f0, f1, dur, vol, at = 0) {
    if (!ok() || !noise) return; const t = ac.currentTime + at, n = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    n.buffer = noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f).connect(v).connect(ac.destination); n.start(t); n.stop(t + dur);
  }
  function tone(f, dur, vol, at = 0, type = 'triangle') { if (!ok()) return; const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); }
  const ui = () => { $('mute').textContent = muted ? 'Sesi aç' : 'Sessiz'; };
  $('mute').onclick = () => { muted = !muted; store.set(loc, 'ab-mute', muted ? '1' : '0'); ui(); }; ui();
  return {
    fire() { hiss('lowpass', 900, 90, .25, .5); }, boom(at) { hiss('lowpass', 1400, 40, 1.1, 1, at); }, splash() { hiss('bandpass', 2600, 500, .7, .35); },
    tas() { hiss('bandpass', 2400, 1200, .06, .5); tone(420, .05, .12); }, kart() { hiss('highpass', 3000, 1500, .09, .22); }, tik(p = 0) { tone(520 + p * 35, .08, .14); },
    zar() { for (let i = 0; i < 6; i++) hiss('bandpass', 1800 + i * 150, 900, .05, .4, i * .11); }, yay() { hiss('highpass', 1200, 4000, .18, .25); tone(190, .12, .15); }, sap() { hiss('lowpass', 700, 120, .16, .7); },
    sira() { tone(660, .1, .1); tone(880, .14, .1, .09); }, kazan() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, .16, i * .12)); }, kayip() { [392, 330, 262].forEach((f, i) => tone(f, .3, .13, i * .16)); }, para() { tone(988, .07, .12); tone(1319, .16, .12, .07); },
  };
})();

/* ---------- Oyun kataloğu ---------- */
const g4 = (c, inner) => [c, inner];
const kk = (x, y, r, s, t = '#16202e') => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-11" y="-16" width="22" height="32" rx="3" fill="#fff" stroke="#0003"/><text x="0" y="7" font-size="20" text-anchor="middle" fill="${t}">${s}\uFE0E</text></g>`;
const ts = (x, y, n, c) => `<g transform="translate(${x} ${y})"><rect x="-10" y="-14" width="20" height="28" rx="4" fill="#fff7e2" stroke="#b79a62"/><text x="0" y="5" font-size="17" font-weight="800" text-anchor="middle" fill="${c}">${n}</text></g>`;
const KATALOG = {
  amiral: { ad: 'Amiral Battı', tur: 'Aksiyon', kisi: '2', renk: '#0f6fa8', ic: '<path d="M8 38h48l-7 13H16z" fill="#c3283a"/><path d="M18 30h22v8H18zM25 20h9v10h-9z" fill="#ffe3df"/><path d="M40 34h12v3H40z" fill="#6d0f1d"/><path d="M4 55q6-5 12 0t12 0 12 0 12 0 12 0" stroke="#fff" stroke-width="3" fill="none"/>', kural: 'Filonu yerleştir, sırayla rakip sulara ateş et. Rakibin beş gemisini önce batıran kazanır.' },
  okcu: { ad: 'Okçu', tur: 'Aksiyon', kisi: '2-6', renk: '#3f97dc', ic: '<circle cx="20" cy="16" r="6" fill="#16202e"/><path d="M20 22v18M20 40l-7 14M20 40l7 14M20 27l14 2" stroke="#16202e" stroke-width="4" stroke-linecap="round"/><path d="M34 14q12 15 0 30" fill="none" stroke="#7a4724" stroke-width="3"/><path d="M24 29h32m-7-4 8 4-8 4" stroke="#fff" stroke-width="3" fill="none"/>', kural: 'Parmağını geriye çekip bırak: yön ve güç çekişe göre belirlenir. Herkes 100 canla başlar. Kafa 70, göğüs 45, karın 35, bacak 25, kol 20 can götürür. Ayakta kalan kazanır.' },
  xox: { ad: 'XOX', tur: 'Tahta', kisi: '2-4', renk: '#51348f', ic: '<path d="M24 8v48M42 8v48M8 24h48M8 42h48" stroke="#fff8" stroke-width="3"/><path d="M11 11l9 9m0-9-9 9M46 46l9 9m0-9-9 9" stroke="#6cb0ff" stroke-width="4"/><circle cx="33" cy="33" r="6" stroke="#ff8a8d" stroke-width="4" fill="none"/>', kural: 'İki kişide 3x3 tahtada üç taş yan yana. Büyük tahtada beş taş. Üç kişide 7x7 tahtada dört taş, dört kişide üç taş gerekir.' },
  mangala: { ad: 'Mangala', tur: 'Tahta', kisi: '2', renk: '#7a4724', ic: '<rect x="4" y="16" width="56" height="32" rx="12" fill="#c98d55"/><g fill="#5b3317"><circle cx="20" cy="25" r="5"/><circle cx="32" cy="25" r="5"/><circle cx="44" cy="25" r="5"/><circle cx="20" cy="39" r="5"/><circle cx="32" cy="39" r="5"/><circle cx="44" cy="39" r="5"/></g><g fill="#ffd23f"><circle cx="19" cy="25" r="2"/><circle cx="33" cy="39" r="2"/><circle cx="45" cy="24" r="2"/></g>', kural: 'Kuyundaki taşları al, ilkini aldığın kuyuya bırakarak sağa doğru dağıt. Son taş hazinene gelirse bir daha oyna. Rakip kuyuda çift sayı yaparsan o kuyuyu alırsın. Kendi boş kuyuna gelirse karşısındakilerle birlikte alırsın. Bölgesi ilk biten, rakipte kalanları da toplar.' },
  satranc: { ad: 'Satranç', tur: 'Tahta', kisi: '2', renk: '#323f58', ic: '<path d="M18 54h28v-6H18zM22 48h20l-3-18h-14zM20 30h24v-5H20zM20 25V13h6v5h3v-5h6v5h3v-5h6v12z" fill="#f2e6cf"/>', kural: 'Tam satranç kuralları: rok, geçerken alma, terfi, pat, üç tekrar ve 50 hamle beraberliği.' },
  dama: { ad: 'Dama', tur: 'Tahta', kisi: '2', renk: '#6b3b1f', ic: '<g fill="#f2d9ab"><path d="M8 8h16v16H8zM40 8h16v16H40zM24 24h16v16H24zM8 40h16v16H8zM40 40h16v16H40z"/></g><circle cx="32" cy="32" r="13" fill="#c3283a" stroke="#fff" stroke-width="2"/><path d="M25 36v-8l4 4 3-6 3 6 4-4v8z" fill="#ffd23f"/>', kural: 'Türk daması: taşlar ileri ve yana gider, çapraz gitmez. Yeme zorunludur ve en çok taş alan yol seçilir. Son sıraya ulaşan taş dama olur, düz çizgide istediği kadar gider.' },
  batak: { ad: 'Batak', tur: 'Kart', kisi: '4', renk: '#17603f', ic: kk(20, 34, -14, '♠') + kk(33, 31, 0, '♥', '#cf2436') + kk(46, 34, 14, '♣'), kural: 'İhalede en yüksek sayıyı söyleyen kozu seçer ve başlar. Renge uyulur, mümkünse büyütülür, renk yoksa koz atılır. Dediğini alan aldığı el kadar puan kazanır, alamayan dediği kadar kaybeder. Hiç el alamayan da batar.' },
  batak3: { ad: '3\'lü Batak', tur: 'Kart', kisi: '3', renk: '#1f7a50', ic: kk(22, 34, -12, '♦', '#cf2436') + kk(42, 34, 12, '♠'), kural: 'Üç kişilik batak. Sinek 2 çıkarılır, herkese 17 kart dağıtılır, ihale 7\'den başlar. Gömmeli seçeneğinde ihaleyi alan yerdeki 4 kartı eline katıp 4 kart gömer.' },
  rus: { ad: 'Rus Batağı', tur: 'Kart', kisi: '2', renk: '#0d4a5c', ic: kk(22, 36, -8, '♣') + kk(42, 28, 8, '♥', '#cf2436') + '<path d="M12 10h14M12 14h10" stroke="#fff8" stroke-width="3"/>', kural: 'Herkese 4 kart verilir, 2\'si gömülür. Sırayla desteden kart açılır: alırsan sonraki kart kapalı gider, almazsan sonrakini almak zorundasın. Deste bitince 13\'er kartla sayı söylenir. İki taraf da pas derse ilk konuşana 7\'den kalır, o koz seçer ve başlar.' },
  pisti: { ad: 'Pişti', tur: 'Kart', kisi: '2-4', renk: '#8a2f4c', ic: kk(27, 34, -10, 'J', '#cf2436') + kk(38, 32, 8, 'J'), kural: 'Yerdekiyle aynı sayıyı ya da vale atan hepsini alır. Yerde tek kart varken aynısını atmak pişti, 10 puan (valeyle 20). As ve vale 1, sinek 2 iki, karo 10 üç, en çok kart 3 puan.' },
  pis7: { ad: 'Pis Yedili', tur: 'Kart', kisi: '2-6', renk: '#a3541a', ic: kk(24, 36, -12, '7') + kk(41, 30, 10, '7', '#cf2436'), kural: 'Aynı renk ya da aynı sayı at, elini ilk bitiren kazanır. 7: sonraki oyuncu 3 kart çeker, 7 ile üstüne atabilir. 8: sonraki bekler. 10: yön değişir. Vale: her kartın üstüne atılır ve renk seçtirir.' },
  okey: { ad: 'Okey', tur: 'Taş ve emlak', kisi: '2-4', renk: '#1d6b5f', ic: ts(18, 32, 5, '#cf2436') + ts(32, 32, 6, '#1d56b4') + ts(46, 32, 7, '#16202e'), kural: 'Göstergenin bir üstü okeydir ve her taşın yerine geçer. Taş çek, taş at. 14 taşın tamamı perlere girince ya da 7 çift olunca 15. taşı atarak bitir. Normal bitiş rakiplere 2, çift ya da okey atarak bitiş 4 ceza yazar.' },
  okey101: { ad: '101 Okey', tur: 'Taş ve emlak', kisi: '2-4', renk: '#27497d', ic: ts(18, 36, 10, '#cf2436') + ts(46, 36, 1, '#1d56b4') + ts(32, 30, 11, '#b97d00'), kural: 'Perlerinin toplamı en az 101 olunca ya da 5 çiftle elini açarsın. Açtıktan sonra yeni per indirir, masadaki perlere taş işlersin. Yandan alınan taş o tur kullanılmalıdır. Açamayana 202, kalan taşlara sayısı kadar ceza yazılır. Bitiren -101 alır.' },
  tapu: { ad: 'Tapu', tur: 'Taş ve emlak', kisi: '2-6', renk: '#2c7d72', ic: '<rect x="8" y="8" width="48" height="48" rx="5" fill="#eaf3e6"/><path d="M8 20h48M8 44h48M20 8v48M44 8v48" stroke="#2c7d72" stroke-width="2"/><path d="M8 8h12v5H8z" fill="#ff4a4f"/><path d="M44 8h12v5H44z" fill="#2f86ff"/><path d="M25 36v-7l7-6 7 6v7z" fill="#27b36a"/>', kural: 'Zar at, şehirleri satın al, kira topla. Almadığın tapu yarı fiyattan açık artırmaya çıkar. Bir rengin tamamını toplayınca ev ve otel kurarsın. Sıran gelince rakiplere takas teklif edebilir, karşı teklifle pazarlık yapabilirsin. İflas etmeyen ya da tur sınırında en zengin olan kazanır.' },
};
const TURLER = ['Kart', 'Taş ve emlak', 'Tahta', 'Aksiyon'];
const AYAR = {
  xox: { buyuk: ['İki kişide tahta', [[false, '3x3'], [true, '9x9, beş taş']]] }, amiral: { temas: ['Gemiler değebilir', [[false, 'Hayır'], [true, 'Evet']]], tekrar: ['İsabette tekrar atış', [[false, 'Hayır'], [true, 'Evet']]] },
  okcu: { ruzgar: ['Rüzgâr', [[true, 'Var'], [false, 'Yok']]], gez: ['Atıştan sonra yer değiştir', [[false, 'Hayır'], [true, 'Evet']]] }, tapu: { tur: ['Tur sınırı', [[20, '20'], [30, '30'], [50, '50'], [0, 'Yok']]] },
  batak3: { gomme: ['Gömmeli', [[false, 'Hayır'], [true, 'Evet']]] }, okey101: { katlamali: ['Katlamalı açma', [[false, 'Hayır'], [true, 'Evet']]] },
};
for (const k of ['batak', 'batak3', 'rus', 'pisti', 'pis7', 'okey', 'okey101']) AYAR[k] = { el: ['El sayısı', [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [11, '11']]], ...AYAR[k] };
const SEVIYE = ['Kolay', 'Orta', 'Zor'];
const aralik = (id) => { const [a, b] = KATALOG[id].kisi.split('-').map(Number); return [a, b || a]; };
const ikon = (id) => svg('0 0 64 64', KATALOG[id].ic);

/* ---------- Ekran yönetimi ---------- */
function render(st) {
  const had = room; room = st.room || null; if (room) room.at = performance.now(); keepAwake();
  const oyun = room && room.phase !== 'lobby';
  $('home').hidden = !!room; $('lobby').hidden = !room || oyun; $('game').hidden = !oyun;
  if (!oyun && cur) { cur.ui.bitir && cur.ui.bitir(); $('stage').replaceChildren(); cur = null; $('sum').hidden = true; }
  if (!had !== !room) scrollTo(0, 0); if (!room) { deadline = null; tema('deniz'); document.title = 'Oyun Odası'; return renderHome(st.rooms); }
  if (room.notice) toast(room.notice); if (!oyun) return renderLobby(); renderGame();
}
function renderHome(list) {
  $('noRooms').hidden = list.length > 0;
  $('rooms').replaceChildren(...list.map((r) => { const li = el('li'), d = el('div'); d.append(el('strong', '', r.host), el('small', '', `${r.game ? KATALOG[r.game].ad : 'Oyun seçiliyor'}, ${r.kisi} kişi`)); const b = btn('', 'Katıl', () => join(r.code)); b.setAttribute('aria-label', `${r.host} odasına katıl`); li.append(d, b); return li; }));
}
function segment(box, items, val, fn, kapali) { box.replaceChildren(...items.map(([v, t, off]) => { const b = btn('seg' + (v === val ? ' on' : ''), t, () => fn(v)); b.disabled = !!off || kapali; b.setAttribute('aria-pressed', v === val); return b; })); }
function shareUrl() { const local = /^(localhost|127\.|\[::1\])/.test(location.hostname); return `${local && lan ? `http://${lan}:${port}` : location.origin}/?oda=${room.code}`; }
function renderLobby() {
  deadline = null; tema('deniz'); document.title = 'Oyun Odası'; const r = room, h = r.host, k = r.people.length;
  $('lCode').textContent = r.code; $('lPeople').replaceChildren(...r.people.map((p, i) => { const c = el('span', 'kisi' + (p.online ? '' : ' off'), p.name + (p.me ? ' (sen)' : '') + (p.wins ? ` · ${p.wins} galibiyet` : '')); c.style.setProperty('--c', RENK[i]); return c; }));
  const sec = !r.game; $('pick').hidden = !sec; $('setup').hidden = sec;
  if (sec) {
    $('pickTitle').textContent = h ? 'Ne oynayalım?' : `${r.hostName} oyun seçiyor`;
    $('gallery').replaceChildren(...TURLER.flatMap((t) => [el('h3', '', t), (() => { const d = el('div', 'tiles'); d.append(...Object.keys(KATALOG).filter((id) => KATALOG[id].tur === t).map((id) => { const g = KATALOG[id], b = btn('tile', '', () => send('config', { game: id })); b.style.setProperty('--t', g.renk); b.innerHTML = ikon(id); b.append(el('b', '', g.ad), el('small', '', g.kisi + ' kişi')); b.disabled = !h || k > aralik(id)[1]; b.dataset.id = id; return b; })); return d; })()])); return;
  }
  const g = KATALOG[r.game], [mn, mx] = aralik(r.game); $('sIcon').innerHTML = ikon(r.game); $('sIcon').style.setProperty('--t', g.renk); $('sName').textContent = g.ad; $('sRule').textContent = g.kural;
  $('sBack').hidden = !h; $('nBox').hidden = mn === mx; segment($('nSeg'), Array.from({ length: mx - mn + 1 }, (_, i) => [mn + i, String(mn + i), mn + i < k]), r.n, (n) => send('config', { n }), !h);
  const bos = r.n - k; $('lvBox').hidden = bos <= 0; segment($('lvSeg'), SEVIYE.map((t, i) => [i, t]), r.level, (level) => send('config', { level }), !h);
  segment($('tSeg'), [[30, '30 sn'], [60, '60 sn'], [120, '2 dk'], [0, 'Süresiz']], r.turnSec, (turnSec) => send('config', { turnSec }), !h);
  $('optBox').replaceChildren(...Object.entries(AYAR[r.game] || {}).map(([key, [t, items]]) => { const d = el('div', 'ayar'), s = el('div', 'segs'); d.append(el('span', '', t), s); segment(s, items, r.opts[key], (val) => send('config', { opt: key, val }), !h); return d; }));
  $('seats').replaceChildren(...Array.from({ length: r.n }, (_, i) => { const p = r.people[i], li = el('li', p ? '' : 'bot', p ? p.name : `Yapay zekâ, ${SEVIYE[r.level].toLowerCase()}`); li.style.setProperty('--c', RENK[i]); return li; }));
  $('sInfo').textContent = bos > 0 ? `${bos} boş koltuk var. Arkadaşların gelirse onlar oturur, gelmezse yapay zekâ oynar.` : 'Herkes hazır.'; $('go').hidden = !h; $('sWait').hidden = h; $('sWait').textContent = `${r.hostName} oyunu başlatacak.`;
}
const api = {
  get r() { return room; }, get seat() { return room.seat; }, get mine() { return room.turn.includes(room.seat); }, ad: (i) => (i === room.seat ? 'Sen' : room.seats[i].name), renk: (i) => RENK[i],
  act: (m) => send('move', { m }), soz(h, d = '') { $('headline').textContent = h; $('detail').textContent = d; }, tema, sure(ms) { deadline = ms === null ? null : room.at + ms; },
  // Koltuğun bana göre yeri: 0 ben, 1 sağım (sıradaki), ... n-1 solum
  rel: (i) => (i - Math.max(0, room.seat) + room.n) % room.n,
};
let overFor = null, overT, sumT, siraKey = '';
function renderGame() {
  const r = room, E = EKRAN[r.game]; if (!cur || cur.gid !== r.gid) { if (cur && cur.ui.bitir) cur.ui.bitir(); $('stage').replaceChildren(); $('stage').className = 'st-' + r.game; $('over').hidden = true; $('sum').hidden = true; clearTimeout(overT); overFor = null; siraKey = ''; tema(E.tema); cur = { gid: r.gid, ui: E.kur($('stage'), api) }; scrollTo(0, 0); }
  $('gName').textContent = KATALOG[r.game].ad; const n = r.seats.length;
  $('chips').style.setProperty('--n', n > 4 ? 3 : n); $('chips').replaceChildren(...r.seats.map((k, i) => { const c = el('div', 'chip' + (r.turn.includes(i) ? ' on' : '') + (k.online ? '' : ' off')); c.style.setProperty('--c', RENK[i]); const x = cur.ui.ek ? cur.ui.ek(i, r.g, r) : ''; c.append(el('b', '', i === r.seat ? 'Sen' : k.name)); const s = el('small', '', k.online ? x : k.gitti ? 'ayrıldı' : 'bağlantı koptu'); if (x instanceof Node && k.online) s.replaceChildren(x); c.append(s); c.dataset.i = i; return c; }));
  const my = api.mine, away = r.seat >= 0 && r.seats[r.seat].away; $('away').hidden = !away || r.phase !== 'game';
  deadline = r.remainMs === null ? null : r.at + r.remainMs; document.title = (my ? '● Sıra sende - ' : '') + KATALOG[r.game].ad;
  const key = r.turn.join() + my; if (my && key !== siraKey) { sfx.sira(); if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(30); } siraKey = key;
  if (!cur.ui.kendi) { const w = r.turn.filter((i) => i !== r.seat).map((i) => r.seats[i].name); api.soz(my ? 'Sıra sende' : w.length ? `${w.join(', ')} oynuyor` : r.phase === 'over' ? 'Oyun bitti' : ' ', ''); }
  const s = cur.ui.guncelle(r.g, r); if (s) api.soz(s[0], s[1]); if (r.phase === 'over' && /batak|rus|pis|okey/.test(r.game)) api.soz('Oyun bitti');
  clearTimeout(sumT); if (r.sum && r.phase === 'game') sumT = setTimeout(() => { $('sumTitle').textContent = r.sum.title; tablo($('sumTable'), r); $('sumFoot').textContent = `${r.sum.hand}/${r.sum.hands} el oynandı. Sıradaki el birazdan başlıyor.`; $('sumShow').replaceChildren(...(cur && cur.ui.goster ? [cur.ui.goster(r.sum)] : []).filter(Boolean)); $('sum').hidden = false; }, 900); else $('sum').hidden = true;
  if (r.phase === 'over') { if (overFor !== r.gid) { overFor = r.gid; overT = setTimeout(bitis, calm ? 300 : r.anim + 500); } else if (!$('over').hidden) bitis(true); }
}
function tablo(t, r) {
  t.replaceChildren(); const h = el('tr'); ['Oyuncu', 'Bu el', 'Toplam'].forEach((x) => h.append(el('th', '', x))); t.append(h);
  for (const q of r.sum.rows) { const tr = el('tr'), a = el('td'); a.append(el('b', '', api.ad(q.seat)), el('small', '', q.note)); tr.append(a, el('td', '', (q.delta > 0 ? '+' : '') + q.delta), el('td', '', String(q.total))); t.append(tr); }
}
function bitis(tekrar) {
  const r = room; if (!r || r.phase !== 'over') return; const w = r.sonuc.win, ben = w.includes(r.seat);
  $('oTitle').textContent = !w.length ? 'Berabere' : w.length > 1 ? `Kazananlar: ${w.map(api.ad).join(', ')}` : ben ? 'Kazandın!' : `${api.ad(w[0])} kazandı`; $('oText').textContent = r.sonuc.text;
  $('oTable').hidden = !r.sum; if (r.sum) tablo($('oTable'), r); $('oShow').replaceChildren(...(r.sum && cur.ui.goster ? [cur.ui.goster(r.sum)] : []).filter(Boolean)); $('oBtns').hidden = !r.host; $('oWait').hidden = r.host; $('oWait').textContent = `${r.hostName} yeni oyunu başlatacak.`; $('over').hidden = false;
  if (tekrar === true) return; scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); if (ben) { sfx.kazan(); if (!calm) for (let i = 0; i < 5; i++) fx.konfeti(innerWidth * (.1 + .2 * i), innerHeight * .25, i * .12); } else if (w.length) sfx.kayip();
}
setInterval(() => { const c = $('clock'); c.hidden = deadline === null; if (deadline === null || !room) return; const s = Math.min(room.turnSec * (room.g && room.g.phase === 'placing' ? 2 : 1), Math.ceil(Math.max(0, deadline - performance.now()) / 1000)); c.textContent = s; c.classList.toggle('low', s <= 10); }, 200);

/* ---------- Düğmeler ---------- */
const getName = () => { const n = $('name').value.trim(); if (!n) { toast('Önce adını yaz.'); $('name').focus(); return null; } store.set(loc, 'ab-name', n); return n; };
const join = (code) => { const name = getName(); if (name) return send('join', { name, code }); };
$('createForm').onsubmit = (e) => { e.preventDefault(); const name = getName(); if (name) send('create', { name, hidden: $('hidden').checked }); };
$('joinForm').onsubmit = (e) => { e.preventDefault(); if ($('code').value.trim()) join($('code').value); else $('code').focus(); };
$('go').onclick = () => send('start'); $('sBack').onclick = () => send('config', { game: null }); $('oAgain').onclick = () => send('start'); $('oOther').onclick = () => send('config', { game: null }); $('away').querySelector('button').onclick = () => send('back');
$('rules').onclick = () => { $('rTitle').textContent = KATALOG[room.game].ad; $('rText').textContent = KATALOG[room.game].kural; $('rule').hidden = false; }; $('rClose').onclick = () => { $('rule').hidden = true; };
document.querySelectorAll('.leave').forEach((b) => { b.onclick = () => { if (room.phase === 'game' && !confirm('Oyun sürüyor. Çıkmak istiyor musun?')) return; send('leave'); }; });
if (navigator.share) $('copy').textContent = 'Davet et';
$('copy').onclick = async () => {
  const t = shareUrl(); if (navigator.share) { try { return await navigator.share({ title: 'Oyun Odası', text: `Gel oynayalım. Oda kodu: ${room.code}`, url: t }); } catch (e) { if (e.name === 'AbortError') return; } }
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove(); }
  toast(ok ? 'Davet bağlantısı kopyalandı.' : `Kopyalanamadı. Adres: ${t}`);
};
// Seçim penceresi: oyun ekranları kullanır (koz, terfi, renk...)
function sor(baslik, secenek, fn, iptal) { $('askTitle').textContent = baslik; $('askBox').replaceChildren(...secenek.map(([v, t, cls, html]) => { const b = btn('secim ' + (cls || ''), t || '', () => { $('ask').hidden = true; fn(v); }); if (html) { b.innerHTML = html; b.setAttribute('aria-label', t); } return b; })); $('askNo').hidden = !iptal; $('ask').hidden = false; }
$('askNo').onclick = () => { $('ask').hidden = true; };
function basla() {
  $('hidden').checked = location.protocol === 'https:'; $('name').value = store.get(loc, 'ab-name') || ''; $('hero').append(...['tapu', 'okey', 'batak', 'satranc', 'okcu'].map((id) => { const s = el('span'); s.style.setProperty('--t', KATALOG[id].renk); s.innerHTML = ikon(id); return s; }));
  const inv = new URLSearchParams(location.search).get('oda'); if (inv) { $('code').value = inv.slice(0, 4).toUpperCase(); history.replaceState(null, '', '/'); }
  connect().then(() => { if (inv) { if ($('name').value) join($('code').value); else { toast('Adını yazıp Katıl\'a bas.'); $('name').focus(); } } });
}
