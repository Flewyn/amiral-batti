'use strict';
const { need, rnd, pick, range, shuffle } = require('./ortak');
const T = require('./taslar');
function handEnd(G, title, delta, notes, show) {
  delta.forEach((d, i) => { G.total[i] += d; });
  G.sum = { title, rows: range(G.n).map((i) => ({ seat: i, note: notes[i], delta: delta[i], total: G.total[i] })), hand: G.hand, hands: G.hands, show, g: G.g };
  if (G.hand >= G.hands) { const b = Math.min(...G.total); G.over = { win: range(G.n).filter((i) => G.total[i] === b), text: 'En az ceza puanı kazanır.' }; } else G.pause = 9000;
}
const HANDS = (o) => ([1, 3, 5, 7, 11].includes(o.el) ? o.el : 1);
const own = (G, s, k) => need(Number.isInteger(k) && G.h[s].includes(k), 'Bu taş elinde yok.');
const drop = (h, k) => h.splice(h.indexOf(k), 1);
function mk(id, size) {
  const E = {
    id, min: 2, max: 4,
    create(n, o, start) { const G = { n, o, hands: HANDS(o), hand: 0, total: Array(n).fill(0), b: start, no: 0, over: null }; E.deal(G); return G; },
    deal(G) {
      G.hand++; G.sum = null; G.no++; const d = shuffle(range(106)); let i = d.findIndex((k) => k < 104); G.g = d.splice(i, 1)[0]; G.ok = T.okeyOf(G.g);
      G.h = range(G.n).map((s) => d.splice(0, size + (s === G.b ? 1 : 0))); G.stok = d; G.at = range(G.n).map(() => []); G.t = G.b; G.ph = 'at'; G.last = null;
      G.ac = Array(G.n).fill(null); G.masa = []; G.sol = null; G.indi = 0; G.esik = 101;
    },
    turn: (G) => [G.t], prev: (G, s) => (s + G.n - 1) % G.n,
    view: (G, s) => ({ hand: G.h[s], cnt: G.h.map((h) => h.length), g: G.g, stok: G.stok.length, at: G.at.map((a) => a[a.length - 1] ?? null), ph: G.ph, t: G.t, no: G.no, last: G.last, total: G.total, el: G.hand, eller: G.hands, ac: G.ac, masa: G.masa, sol: G.t === s ? G.sol : null, solVar: G.sol !== null, esik: G.esik }),
    draw(G, s, m) {
      need(G.ph === 'cek', 'Zaten taş çektin, şimdi bir taş at.'); G.no++;
      if (m.cek === 'sol') { const p = G.at[E.prev(G, s)]; need(p.length, 'Yanda taş yok.'); const k = p.pop(); G.h[s].push(k); G.last = { by: s, cek: 'sol', k }; if (id === 'okey101') { G.sol = k; G.indi = 0; } } else { G.h[s].push(G.stok.pop()); G.last = { by: s, cek: 'yer' }; }
      G.ph = 'at';
    },
    toss(G, s, k) { drop(G.h[s], k); G.at[s].push(k); G.last = { by: s, at: k }; G.t = (s + 1) % G.n; G.ph = 'cek'; G.sol = null; },
    step(G) { G.b = (G.b + 1) % G.n; E.deal(G); },
  };
  return E;
}

/* ================= DÜZ OKEY ================= */
const okey = mk('okey', 14);
okey.biter = (h, ok) => { if (h.length !== 14) return null; const r = T.coz(h, ok, 'say', true); if (r.n === 14) return { melds: r.melds, cift: false }; const c = T.ciftler(h, ok); return c.melds.length === 7 ? { melds: c.melds, cift: true } : null; };
okey.act = (G, s, m) => {
  if (m.cek) return okey.draw(G, s, m);
  need(G.ph === 'at', 'Önce taş çekmelisin.');
  const k = m.bit ?? m.at; own(G, s, k);
  if (m.bit !== undefined) {
    const r = okey.biter(G.h[s].filter((x) => x !== k), G.ok); need(r, 'Elin henüz bitmiyor: 14 taşın hepsi perlerde ya da 7 çift olmalı.'); G.no++;
    drop(G.h[s], k); const j = T.info(k, G.ok).j, c = (j ? 2 : 1) * (r.cift ? 2 : 1) * 2; G.last = { by: s, bit: k };
    return handEnd(G, 'El bitti', range(G.n).map((i) => (i === s ? 0 : c)), range(G.n).map((i) => (i === s ? (j ? 'Okey atarak bitti' : r.cift ? 'Çiftten bitti' : 'Bitti') : '')), { seat: s, melds: r.melds });
  }
  G.no++; okey.toss(G, s, k); if (!G.stok.length) handEnd(G, 'Taşlar bitti, el berabere', Array(G.n).fill(0), Array(G.n).fill(''), null);
};
okey.bot = (G, s, lv) => {
  const h = G.h[s], ok = G.ok;
  if (G.ph === 'cek') {
    const p = G.at[okey.prev(G, s)], k = p[p.length - 1];
    if (lv && k !== undefined) { if (T.info(k, ok).j) return { cek: 'sol' }; if (T.coz([...h, k], ok, 'say', true).n > T.coz(h, ok, 'say', true).n + (lv === 1 ? 1 : 0)) return { cek: 'sol' }; }
    return { cek: 'yer' };
  }
  const r = T.coz(h, ok, 'say', true), c = T.ciftler(h, ok);
  if (r.n >= 14 || c.melds.length >= 7) for (const k of [...r.rest, ...h]) if (okey.biter(h.filter((x) => x !== k), ok)) return { bit: k };
  let R = r.rest.filter((k) => !T.info(k, ok).j); if (!R.length) R = h.filter((k) => !T.info(k, ok).j);
  if (lv === 0 && rnd(100) < 40) return { at: pick(R) };
  if (c.melds.length >= 5 && lv === 2) { const q = c.rest.filter((k) => !T.info(k, ok).j); if (q.length) return { at: pick(q) }; }
  const base = lv === 2 ? R : r.rest.length ? R : h; return { at: R.slice().sort((a, b) => T.umut(a, base, ok) - T.umut(b, base, ok) || rnd(3) - 1)[0] };
};

/* ================= 101 OKEY ================= */
const okey101 = mk('okey101', 21);
const tas = (k, ok) => { const t = T.info(k, ok); return t.j ? 101 : t.n; };
okey101.son = (G, w, okeyli) => {
  const ok = G.ok, d = range(G.n).map((i) => { if (i === w) return -101 * (okeyli ? 2 : 1) * (G.ac[i] === 'cift' ? 2 : 1); let v = G.ac[i] ? G.h[i].reduce((a, k) => a + tas(k, ok), 0) * (G.ac[i] === 'cift' ? 2 : 1) : 202; if (w >= 0 && okeyli) v *= 2; return v; });
  handEnd(G, w < 0 ? 'Taşlar bitti' : 'El bitti', d, range(G.n).map((i) => (i === w ? (okeyli ? 'Okeyle bitti' : 'Bitti') : G.ac[i] ? `${G.h[i].length} taş kaldı` : 'Açamadı')), null);
};
okey101.act = (G, s, m) => {
  const h = G.h[s], ok = G.ok;
  if (m.cek) return okey101.draw(G, s, m);
  need(G.ph === 'at', 'Önce taş çekmelisin.');
  const use = (ids) => { ids.forEach((k) => { drop(h, k); if (k === G.sol) G.sol = null; }); G.indi++; };
  if (m.geri) { need(G.sol !== null, 'Geri bırakacak taş yok.'); G.no++; drop(h, G.sol); G.at[okey101.prev(G, s)].push(G.sol); G.sol = null; h.push(G.stok.pop()); G.last = { by: s, cek: 'yer' }; return; }
  if (m.ac) {
    const A = m.ac; need(Array.isArray(A) && A.length && A.length < 13 && A.every(Array.isArray), 'Per yok.'); const f = A.flat(); need(new Set(f).size === f.length, 'Aynı taş iki kez kullanılamaz.'); f.forEach((k) => own(G, s, k)); need(f.length < h.length, 'Atmak için en az bir taş kalmalı.');
    const ci = A.every((g) => g.length === 2); let P;
    if (ci) { need(A.every((g) => T.cift(g[0], g[1], ok)), 'Çiftler aynı taş olmalı.'); need(G.ac[s] === 'cift' || (!G.ac[s] && A.length >= 5), 'Çift açmak için en az 5 çift gerekir.'); P = A.map((g) => ({ tip: 'cift', ids: g })); } else {
      need(G.ac[s] !== 'cift', 'Çift açan oyuncu yeni per indiremez, taş işleyebilir.'); P = A.map((g) => T.per(g, ok, false)); need(P.every(Boolean), 'Perlerden biri geçersiz.');
      if (!G.ac[s]) { const t = P.reduce((a, p) => a + p.sum, 0); need(t >= G.esik, `Açmak için perlerin toplamı en az ${G.esik} olmalı, şu an ${t}.`); if (G.o.katlamali) G.esik = t + 1; }
    }
    G.no++; use(f); const ilk = !G.ac[s]; G.ac[s] = G.ac[s] || (ci ? 'cift' : 'seri'); G.masa.push(...P.map((p) => ({ ...p, s }))); G.last = { by: s, ac: A.length, ilk }; return;
  }
  if (m.isle !== undefined) {
    own(G, s, m.isle); need(G.ac[s], 'Taş işlemek için önce elini açmalısın.'); need(h.length > 1, 'Son taşını atarak bitirmelisin.'); const p = G.masa[m.per]; need(p, 'Per yok.');
    const q = T.ekle(p, m.isle, ok); need(q, 'Bu taş o pere uymuyor.'); G.no++; G.masa[m.per] = q; use([m.isle]); G.last = { by: s, isle: m.isle }; return;
  }
  own(G, s, m.at); need(G.sol === null, 'Yandan aldığın taşı bu el kullanmalısın. Kullanamıyorsan geri bırak.');
  G.no++; const j = !!T.info(m.at, ok).j; okey101.toss(G, s, m.at);
  if (!h.length) return okey101.son(G, s, j); if (!G.stok.length) okey101.son(G, -1, false);
};
okey101.bot = (G, s, lv) => {
  const h = G.h[s], ok = G.ok, addable = (k) => G.masa.findIndex((p) => T.ekle(p, k, ok)), trim = (M) => { while (M.length && M.flat().length >= h.length) { const g = M.find((x) => x.length > 3); if (g) g.pop(); else M.pop(); } return M; };
  const acar = (H) => { const r = T.coz(H, ok, 'top', false), c = T.ciftler(H, ok); if (r.sum >= G.esik && r.n < H.length) return r.melds; if (c.melds.length >= 5 && lv) return c.melds; return null; };
  if (G.ph === 'cek') {
    const p = G.at[okey101.prev(G, s)], k = p[p.length - 1];
    if (lv && k !== undefined) { if (!G.ac[s]) { const a = acar([...h, k]); if (a && a.flat().includes(k)) return { cek: 'sol' }; } else if (addable(k) >= 0 || (G.ac[s] === 'seri' && h.length > 2 && T.coz([...h, k], ok, 'top', false).melds.flat().includes(k))) return { cek: 'sol' }; }
    return { cek: 'yer' };
  }
  if (!G.ac[s]) { const a = acar(h); if (a && (G.sol === null || a.flat().includes(G.sol)) && !(lv === 0 && rnd(3) === 0 && G.sol === null)) { const M = a.flat().length < h.length ? a : null; if (M) return { ac: M }; } } else {
    if (G.ac[s] === 'seri') { const M = trim(T.coz(h, ok, 'top', false).melds); if (M.length) return { ac: M }; }
    if (h.length > 1) for (const k of h) if (!T.info(k, ok).j || h.length > 2) { const i = addable(k); if (i >= 0) return { isle: k, per: i }; }
  }
  if (G.sol !== null) return { geri: true };
  const r = T.coz(h, ok, 'top', false); let R = r.rest.filter((k) => !T.info(k, ok).j); if (!R.length) R = h.filter((k) => !T.info(k, ok).j); if (!R.length) R = h;
  if (lv === 0 && rnd(100) < 40) return { at: pick(R) };
  const v = (k) => (G.ac[s] ? -tas(k, ok) : T.umut(k, h, ok) * 3 - (lv === 2 ? 0 : tas(k, ok) / 4)); return { at: R.slice().sort((a, b) => v(a) - v(b))[0] };
};
module.exports = { okey, okey101 };
