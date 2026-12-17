'use strict';
const { need, rnd, pick, range, isInt, shuffle } = require('./ortak');
/* Kart numarası 0-51: tür = k/13 (0 maça, 1 kupa, 2 karo, 3 sinek), sıra = k%13 (0 = 2 ... 9 = J, 10 = Q, 11 = K, 12 = A) */
const su = (c) => ((c % 52) / 13) | 0, ra = (c) => c % 13;
const sortHand = (h) => h.sort((a, b) => [0, 1, 3, 2][su(a)] - [0, 1, 3, 2][su(b)] || ra(b) - ra(a));
const has = (h, c) => need(Number.isInteger(c) && h.includes(c), 'Bu kart elinde yok.');
const drop = (h, c) => h.splice(h.indexOf(c), 1);
// El sonu özeti; son elde oyun biter. low: düşük puan kazanır
function handEnd(G, title, delta, notes, low) {
  delta.forEach((d, i) => { G.total[i] += d; });
  G.sum = { title, rows: range(G.n).map((i) => ({ seat: i, note: notes ? notes[i] : '', delta: delta[i], total: G.total[i] })), hand: G.hand, hands: G.hands };
  if (G.hand >= G.hands) { const b = low ? Math.min(...G.total) : Math.max(...G.total); G.over = { win: range(G.n).filter((i) => G.total[i] === b), text: low ? 'En az ceza puanı kazanır.' : 'En yüksek puan kazanır.' }; } else G.pause = 7000;
}
const HANDS = (o) => ([1, 3, 5, 7, 11].includes(o.el) ? o.el : 1);

/* ================= BATAK (4'lü ihaleli, 3'lü, 2'li Rus) ================= */
const bestOf = (trick, koz) => trick.reduce((b, e) => (!b || (su(e.c) === su(b.c) ? ra(e.c) > ra(b.c) : su(e.c) === koz) ? e : b), null);
function kartlar(G, s) { // oynanabilir kartlar: renge uy, büyüt, yoksa koz
  const h = G.h[s], T = G.trick, k = G.koz;
  if (!T.length) { const o = h.filter((c) => su(c) !== k); return G.kirik || !o.length ? h : o; }
  const led = su(T[0].c), b = bestOf(T, k), same = h.filter((c) => su(c) === led);
  if (same.length) { if (su(b.c) === led) { const up = same.filter((c) => ra(c) > ra(b.c)); if (up.length) return up; } return same; }
  const kz = h.filter((c) => su(c) === k);
  if (kz.length) { if (su(b.c) === k) { const up = kz.filter((c) => ra(c) > ra(b.c)); if (up.length) return up; } return kz; }
  return h;
}
function guc(h, k, n) { // k koz iken beklenen el sayısı
  let v = 0; const kz = h.filter((c) => su(c) === k);
  kz.forEach((c, i) => { v += ra(c) === 12 ? 1 : ra(c) === 11 ? .9 : ra(c) === 10 ? .7 : i >= 3 ? .85 : .25; });
  for (let s = 0; s < 4; s++) if (s !== k) {
    const r = h.filter((c) => su(c) === s).map(ra), L = r.length;
    if (r.includes(12)) v += L > 6 ? .7 : .95; if (r.includes(11)) v += L > 1 && L < 6 ? .65 : .25; if (r.includes(10)) v += L > 2 && L < 5 ? .3 : .08;
    if (kz.length > 2 && L < 2) v += L ? .4 : .9;
  }
  return v * [0, 0, 1.22, 1.1, 1][n];
}
const enIyiKoz = (h, n) => range(4).map((k) => [guc(h, k, n), k]).sort((a, b) => b[0] - a[0])[0];
function mkBatak(id, n) {
  const max = n === 3 ? 17 : 13, E = {
    id, min: n, max: n,
    create(_, o, start) { const G = { n, o, hands: HANDS(o), hand: 0, total: Array(n).fill(0), d: (start + n - 1) % n, over: null, no: 0 }; E.deal(G); return G; },
    deal(G) {
      G.hand++; G.sum = null; G.no++; let dk = shuffle(range(52)); G.kirik = false; G.trick = []; G.won = Array(n).fill(0); G.koz = -1; G.bids = Array(n).fill(null); G.high = 0; G.own = -1; G.lastTrick = null; G.yer = [];
      const f = (G.d + 1) % n; G.max = max; G.min = n === 4 ? 5 : 7;
      if (n === 3) { if (G.o.gomme) { G.yer = dk.splice(0, 4); G.max = 16; } else dk = dk.filter((c) => c !== 39); } // sinek 2 çıkar: 51 = 3 x 17
      const k = n === 2 ? 4 : G.max; G.h = range(n).map(() => sortHand(dk.splice(0, k)));
      G.t = f; G.ilk = f; G.ph = n === 2 ? 'gom2' : 'ihale'; G.stok = dk; G.cop = 0; G.peek = null; G.son = Array(n).fill(null); G.gomdu = Array(n).fill(false);
    },
    turn: (G) => (G.ph === 'gom2' ? range(n).filter((s) => !G.gomdu[s]) : [G.t]),
    view(G, s) {
      const my = !G.over && !G.pause && G.t === s;
      return { ph: G.ph, hand: G.h[s], cnt: G.h.map((h) => h.length), trick: G.trick, won: G.won, koz: G.koz, bids: G.bids, high: G.high, own: G.own, min: G.min, max: G.max, t: G.t, d: G.d, no: G.no, total: G.total, gommeli: !!G.yer.length, stok: G.stok.length, kirik: G.kirik, lastTrick: G.lastTrick, el: G.hand, eller: G.hands,
        peek: my && G.ph === 'cek' ? G.peek : null, son: G.son[s], gomdu: G.gomdu[s], legal: my && G.ph === 'oyna' ? kartlar(G, s) : null };
    },
    act(G, s, m) {
      G.no++;
      if (G.ph === 'gom2' || G.ph === 'gom4') {
        const k = G.ph === 'gom2' ? 2 : 4, C = m.cards; need(Array.isArray(C) && C.length === k && new Set(C).size === k, `${k} kart seç.`); C.forEach((c) => has(G.h[s], c));
        C.forEach((c) => drop(G.h[s], c)); if (k === 4) { G.ph = 'koz'; G.yer = []; return; }
        G.gomdu[s] = true; G.cop += 2; if (G.gomdu.every(Boolean)) { G.ph = 'cek'; G.peek = G.stok.pop(); } return;
      }
      if (G.ph === 'cek') { // açtığını al -> sıradaki kapalı gider; alma -> sıradakini almak zorunlu
        need(typeof m.al === 'boolean', 'Al ya da geç.'); const a = G.peek, b = G.stok.pop(), al = m.al ? a : b;
        G.h[s].push(al); sortHand(G.h[s]); G.cop++; G.son[s] = { al, at: m.al ? b : a };
        if (G.stok.length) { G.t = 1 - s; G.peek = G.stok.pop(); } else { G.peek = null; G.ph = 'ihale'; G.t = G.ilk; } return;
      }
      if (G.ph === 'ihale') {
        const b = m.bid; need(b === 0 || (isInt(b, G.min, G.max + 1) && b > G.high), 'Daha yüksek bir sayı söylemelisin.');
        G.bids[s] = b; if (b) { G.high = b; G.own = s; }
        const act = range(n).filter((i) => G.bids[i] !== 0);
        if (!act.length) { G.own = n === 2 ? G.ilk : G.d; G.high = G.min; G.zorla = true; } // herkes pas: en düşük sayıdan üstüne kalır
        if (!act.length || b === G.max || (act.length === 1 && G.high)) { G.t = G.own; if (G.yer.length) { G.h[G.own].push(...G.yer); sortHand(G.h[G.own]); G.ph = 'gom4'; } else G.ph = 'koz'; return; }
        do G.t = (G.t + 1) % n; while (G.bids[G.t] === 0); return;
      }
      if (G.ph === 'koz') { need(isInt(m.koz, 0, 4), 'Koz seç.'); G.koz = m.koz; G.ph = 'oyna'; return; }
      has(G.h[s], m.card); need(kartlar(G, s).includes(m.card), !G.trick.length ? 'Koz daha açılmadı, önce başka renk oyna.' : 'Renge uymalı, mümkünse büyütmeli, renk yoksa koz atmalısın.');
      drop(G.h[s], m.card); G.trick.push({ s, c: m.card }); if (su(m.card) === G.koz) G.kirik = true; G.gor = (G.gor || new Set()); if (!G.trick.length || G.h.flat().length === n * G.max - 1) G.gor = new Set(); G.gor.add(m.card);
      if (G.trick.length === n) { G.won[bestOf(G.trick, G.koz).s]++; G.pause = 1500; } else G.t = (s + 1) % n;
    },
    step(G) {
      if (G.sum) { G.d = (G.d + 1) % n; return E.deal(G); }
      G.no++; const w = bestOf(G.trick, G.koz).s; G.lastTrick = { w, cards: G.trick }; G.trick = []; G.t = w;
      if (G.h.some((h) => h.length)) return;
      const d = range(n).map((i) => (i === G.own ? (G.won[i] >= G.high ? G.won[i] : -G.high) : G.won[i] || -G.high));
      handEnd(G, `${G.hand}. el bitti`, d, range(n).map((i) => (i === G.own ? `${G.high} dedi, ${G.won[i]} aldı` : `${G.won[i]} el`)));
    },
    bot(G, s, lv) {
      const h = G.h[s];
      if (G.ph === 'gom2' || G.ph === 'gom4') { const k = enIyiKoz(h, n)[1], v = (c) => ra(c) + (su(c) === k ? 20 : 0) + (ra(c) === 12 ? 15 : 0) + (G.ph === 'gom4' ? h.filter((x) => su(x) === su(c)).length : 0); return { cards: h.slice().sort((a, b) => v(a) - v(b)).slice(0, G.ph === 'gom2' ? 2 : 4) }; }
      if (G.ph === 'cek') { if (lv === 0) return { al: ra(G.peek) >= 5 || rnd(3) === 0 }; const L = range(4).map((x) => h.filter((c) => su(c) === x).length); return { al: ra(G.peek) + L[su(G.peek)] * 1.6 - (lv === 2 ? 0 : rnd(3)) > 8.6 }; }
      if (G.ph === 'ihale') { const g = enIyiKoz(h, n)[0] + (G.yer.length ? 1.2 : 0) + [rnd(3) - 1.6, -.4, 0][lv], b = Math.max(G.min, G.high + 1); return { bid: g >= b - .25 && b <= G.max ? b : 0 }; }
      if (G.ph === 'koz') return { koz: enIyiKoz(h, n)[1] };
      const L = kartlar(G, s); if (L.length === 1 || (lv === 0 && rnd(100) < 55)) return { card: pick(L) };
      const low = (A) => A.slice().sort((a, b) => ra(a) + (su(a) === G.koz ? 13 : 0) - ra(b) - (su(b) === G.koz ? 13 : 0))[0], seen = (c) => lv === 2 && (G.gor && G.gor.has(c)) || h.includes(c);
      const master = (c) => { for (let r = ra(c) + 1; r < 13; r++) if (!seen(su(c) * 13 + r)) return false; return true; };
      if (!G.trick.length) {
        const m = L.filter((c) => su(c) !== G.koz && master(c)); if (m.length) return { card: pick(m) };
        const kz = L.filter((c) => su(c) === G.koz); if (s === G.own && kz.length > 3) { const t = kz.find(master); if (t !== undefined) return { card: t }; }
        return { card: low(L) };
      }
      const b = bestOf(G.trick, G.koz), win = L.filter((c) => bestOf([...G.trick, { s, c }], G.koz).c === c && c !== b.c);
      if (!win.length) return { card: low(L) };
      if (G.trick.length === n - 1) return { card: low(win) };
      const mw = win.filter(master); return { card: mw.length ? low(mw) : low(win) };
    },
  };
  return E;
}

/* ================= PİŞTİ ================= */
const pisti = {
  id: 'pisti', min: 2, max: 4,
  create(n, o, start) { const G = { n, hands: HANDS(o), hand: 0, total: Array(n).fill(0), d: (start + n - 1) % n, no: 0, over: null }; pisti.deal(G); return G; },
  deal(G) {
    G.hand++; G.sum = null; G.no++; let k; do k = shuffle(range(52)); while (ra(k[3]) === 9); // açık kart vale olmasın
    G.pile = k.splice(0, 4); G.kapali = 3; G.stok = k; G.h = range(G.n).map(() => G.stok.splice(0, 4)); G.pts = Array(G.n).fill(0); G.say = Array(G.n).fill(0); G.pi = Array(G.n).fill(0); G.t = (G.d + 1) % G.n; G.lastCap = -1; G.cap = null; G.gor = [G.pile[3]];
  },
  turn: (G) => [G.t],
  view: (G, s) => ({ hand: G.h[s], cnt: G.h.map((h) => h.length), pile: G.pile.slice(-4).map((c, i, a) => (G.pile.length - a.length + i < G.kapali ? -1 : c)), pileN: G.pile.length, stok: G.stok.length, say: G.say, pi: G.pi, total: G.total, t: G.t, no: G.no, cap: G.cap, lastBy: G.lastBy, el: G.hand, eller: G.hands }),
  act(G, s, m) {
    has(G.h[s], m.card); drop(G.h[s], m.card); G.no++; G.lastBy = s; const top = G.pile[G.pile.length - 1], c = m.card, n = G.pile.length;
    G.pile.push(c); G.gor.push(c);
    if (n && (ra(c) === ra(top) || ra(c) === 9)) { const p = n === 1 && ra(c) === ra(top); G.cap = { by: s, pisti: p }; if (p) { G.pi[s]++; G.pts[s] += ra(c) === 9 ? 20 : 10; } G.pause = p ? 1900 : 1200; } else pisti.next(G, s);
  },
  take(G, s) { for (const c of G.pile) G.pts[s] += c === 3 * 13 ? 2 : c === 2 * 13 + 8 ? 3 : ra(c) === 12 || ra(c) === 9 ? 1 : 0; G.say[s] += G.pile.length; G.pile = []; G.kapali = 0; },
  next(G, s) {
    G.t = (s + 1) % G.n; if (G.h.some((h) => h.length)) return;
    if (G.stok.length) { G.h = range(G.n).map(() => G.stok.splice(0, 4)); return; }
    if (G.lastCap >= 0) pisti.take(G, G.lastCap); const mx = Math.max(...G.say), top = range(G.n).filter((i) => G.say[i] === mx); if (top.length === 1) G.pts[top[0]] += 3;
    handEnd(G, `${G.hand}. el bitti`, G.pts, range(G.n).map((i) => `${G.say[i]} kart, ${G.pi[i]} pişti`));
  },
  step(G) { G.no++; if (G.sum) { G.d = (G.d + 1) % G.n; return pisti.deal(G); } const s = G.cap.by; G.lastCap = s; G.cap = null; pisti.take(G, s); pisti.next(G, s); },
  bot(G, s, lv) {
    const h = G.h[s], n = G.pile.length, top = G.pile[n - 1]; if (lv === 0 && rnd(100) < 40) return { card: pick(h) };
    const same = h.find((c) => n && ra(c) === ra(top)); if (same !== undefined) return { card: same };
    const J = h.find((c) => ra(c) === 9), val = G.pile.slice(G.kapali).reduce((a, c) => a + (c === 39 ? 2 : c === 34 ? 3 : ra(c) === 12 || ra(c) === 9 ? 1 : 0), 0);
    if (J !== undefined && n && (n >= 4 || val)) return { card: J };
    const sc = (c) => (ra(c) === 9 ? -50 : 0) - (c === 39 || c === 34 ? 12 : ra(c) === 12 ? 6 : 0) + (lv === 2 ? G.gor.filter((x) => ra(x) === ra(c)).length * 5 : 0) + h.filter((x) => ra(x) === ra(c)).length * 2 + rnd(2);
    return { card: h.slice().sort((a, b) => sc(b) - sc(a))[0] };
  },
};

/* ================= PİS YEDİLİ ================= */
const PUAN = (c) => [2, 3, 4, 5, 6, 20, 8, 9, 10, 25, 10, 10, 11][ra(c)];
const pis7 = {
  id: 'pis7', min: 2, max: 6,
  create(n, o, start) { const G = { n, hands: HANDS(o), hand: 0, total: Array(n).fill(0), d: (start + n - 1) % n, no: 0, over: null }; pis7.deal(G); return G; },
  deal(G) {
    G.hand++; G.sum = null; G.no++; G.stok = shuffle(range(G.n > 4 ? 104 : 52)); G.h = range(G.n).map(() => sortHand(G.stok.splice(0, 7)));
    const i = G.stok.findIndex((c) => ![5, 6, 8, 9].includes(ra(c))); G.at = G.stok.splice(i, 1); G.su = su(G.at[0]); G.yon = 1; G.ceza = 0; G.cekti = false; G.t = (G.d + 1) % G.n; G.last = null;
  },
  turn: (G) => [G.t],
  ok(G, s) { const top = G.at[G.at.length - 1]; return G.h[s].filter((c) => (G.ceza ? ra(c) === 5 : ra(c) === 9 || su(c) === G.su || ra(c) === ra(top))); },
  view: (G, s) => ({ hand: G.h[s], cnt: G.h.map((h) => h.length), top: G.at[G.at.length - 1], su: G.su, yon: G.yon, ceza: G.ceza, cekti: G.cekti, stok: G.stok.length, t: G.t, no: G.no, total: G.total, last: G.last, legal: !G.over && !G.pause && G.t === s ? pis7.ok(G, s) : null, el: G.hand, eller: G.hands }),
  cek(G, s, k) { const r = []; while (k--) { if (!G.stok.length) { const t = G.at.pop(); G.stok = shuffle(G.at); G.at = [t]; } if (!G.stok.length) break; r.push(G.stok.pop()); } G.h[s].push(...r); sortHand(G.h[s]); return r.length; },
  go(G, k = 1) { G.t = (((G.t + G.yon * k) % G.n) + G.n) % G.n; G.cekti = false; },
  act(G, s, m) {
    if (m.cek) { need(!G.cekti, 'Zaten kart çektin.'); G.no++; const z = G.ceza, k = pis7.cek(G, s, z || 1); G.last = { by: s, cek: k }; G.ceza = 0; if (z) pis7.go(G); else { G.cekti = true; if (!pis7.ok(G, s).length) pis7.go(G); } return; }
    if (m.pas) { need(G.cekti, 'Önce kart çekmelisin.'); G.no++; G.last = { by: s, pas: true }; return pis7.go(G); }
    has(G.h[s], m.card); need(pis7.ok(G, s).includes(m.card), G.ceza ? 'Yalnızca 7 atabilir ya da ceza kartlarını çekebilirsin.' : 'Aynı renk, aynı sayı ya da vale atmalısın.');
    const r = ra(m.card); if (r === 9 && G.h[s].length > 1) need(isInt(m.su, 0, 4), 'Vale için renk seç.');
    G.no++; drop(G.h[s], m.card); G.at.push(m.card); G.su = r === 9 && isInt(m.su, 0, 4) ? m.su : su(m.card); G.last = { by: s, card: m.card };
    if (!G.h[s].length) { const p = G.h.map((h) => h.reduce((a, c) => a + PUAN(c), 0)); return handEnd(G, `${G.hand}. el bitti`, p, range(G.n).map((i) => (i === s ? 'Elini bitirdi' : `${G.h[i].length} kart kaldı`)), true); }
    if (r === 5) G.ceza += 3; if (r === 8) G.yon = -G.yon; pis7.go(G, r === 6 || (r === 8 && G.n === 2) ? 2 : 1);
  },
  step(G) { G.d = (G.d + 1) % G.n; pis7.deal(G); },
  bot(G, s, lv) {
    const L = pis7.ok(G, s), h = G.h[s], bs = () => { const r = range(4).map((x) => h.filter((c) => su(c) === x && ra(c) !== 9).length); return r.indexOf(Math.max(...r)); };
    if (!L.length) return G.cekti ? { pas: true } : { cek: true };
    const nx = G.h[(((s + G.yon) % G.n) + G.n) % G.n].length, v = (c) => (ra(c) === 9 ? (h.length < 4 ? 8 : -20) : PUAN(c) / 4 + h.filter((x) => su(x) === su(c)).length * 2) + ([5, 6].includes(ra(c)) ? (nx < 3 ? 30 : lv === 2 ? -3 : 0) : 0);
    const c = lv === 0 ? pick(L) : L.slice().sort((a, b) => v(b) - v(a))[0]; return { card: c, su: lv ? bs() : rnd(4) };
  },
};
module.exports = { batak: mkBatak('batak', 4), batak3: mkBatak('batak3', 3), rus: mkBatak('rus', 2), pisti, pis7, su, ra };
