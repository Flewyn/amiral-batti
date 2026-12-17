'use strict';
const { need, rnd, pick, range, isInt, shuffle } = require('./ortak');

/* ================= XOX ================= */
const xox = {
  id: 'xox', min: 2, max: 4,
  create(n, o, start) {
    const [S, K] = n === 2 ? (o.buyuk ? [9, 5] : [3, 3]) : n === 3 ? [7, 4] : [7, 3];
    return { n, S, K, b: Array(S * S).fill(-1), t: start, last: -1, line: null, over: null };
  },
  turn: (G) => [G.t],
  view: ({ S, K, b, last, line }) => ({ S, K, b, last, line }),
  line(G, c) { // c karesinden geçen K'lık dizi
    const { S, K, b } = G, x = c % S, y = (c / S) | 0, p = b[c];
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const L = [c];
      for (const s of [1, -1]) for (let k = 1; ; k++) {
        const X = x + dx * k * s, Y = y + dy * k * s;
        if (X < 0 || Y < 0 || X >= S || Y >= S || b[Y * S + X] !== p) break;
        L.push(Y * S + X);
      }
      if (L.length >= K) return L;
    }
    return null;
  },
  act(G, s, m) {
    need(isInt(m.c, 0, G.b.length) && G.b[m.c] < 0, 'Bu kare dolu.');
    G.b[m.c] = s; G.last = m.c; G.line = xox.line(G, m.c);
    if (G.line) G.over = { win: [s], text: `${G.K} taşı yan yana dizdi.` };
    else if (!G.b.includes(-1)) G.over = { win: [], text: 'Tahta doldu, berabere.' };
    else G.t = (s + 1) % G.n;
  },
  bot(G, s, lv) {
    const E = range(G.b.length).filter((c) => G.b[c] < 0);
    if (lv === 0 && rnd(100) < 45) return { c: pick(E) };
    if (G.S === 3 && lv === 2) { // 3x3 tam çözülebilir: minimax
      const b = G.b.slice(), T = { S: 3, K: 3, b };
      const rec = (p) => {
        let best = -2, mv = -1;
        for (let c = 0; c < 9; c++) if (b[c] < 0) {
          b[c] = p; const v = xox.line(T, c) ? 1 : b.includes(-1) ? -rec(1 - p)[0] : 0; b[c] = -1;
          if (v > best) { best = v; mv = c; }
        }
        return [best, mv];
      };
      return { c: E.length === 9 ? pick([0, 2, 4, 6, 8]) : rec(s)[1] };
    }
    // Her karenin içinden geçen K'lık pencereleri puanla: kendi dizini uzat, rakibinkini kes
    const { S, K, b } = G; let best = [], bv = -1;
    for (const c of E) {
      const x = c % S, y = (c / S) | 0; let v = 4 - (Math.abs(x - S / 2 + .5) + Math.abs(y - S / 2 + .5)) / S;
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (let o = -K + 1; o <= 0; o++) {
        let who = -1, cnt = 0, ok = true;
        for (let k = 0; k < K; k++) {
          const X = x + dx * (o + k), Y = y + dy * (o + k);
          if (X < 0 || Y < 0 || X >= S || Y >= S) { ok = false; break; }
          const q = b[Y * S + X]; if (q < 0) continue;
          if (who < 0) who = q; if (q !== who) { ok = false; break; } cnt++;
        }
        if (!ok) continue;
        if (!cnt) v += .3; else v += who === s ? (cnt === K - 1 ? 1e6 : 3 * 9 ** cnt) : (cnt === K - 1 ? 1e5 : 2 * 9 ** cnt) * (lv === 2 ? 1 : .6);
      }
      if (v > bv + 1e-9) { bv = v; best = [c]; } else if (v > bv - 1e-9) best.push(c);
    }
    return { c: pick(best) };
  },
};

/* ================= MANGALA (Türk kuralları) =================
   0-5: 1. oyuncu kuyuları, 6: hazinesi, 7-12: 2. oyuncu, 13: hazinesi */
function sow(b, s, pit) {
  b = b.slice(); let i = s * 7 + pit, k = b[i]; const store = s * 7 + 6, foe = (1 - s) * 7 + 6, path = [], own = (j) => j >= s * 7 && j < s * 7 + 6;
  b[i] = 0;
  if (k > 1) { b[i] = 1; k--; path.push(i); } // birden çok taşta ilki aldığı kuyuda kalır
  while (k) { i = (i + 1) % 14; if (i === foe) continue; b[i]++; k--; path.push(i); }
  let cap = null;
  if (i === store) { /* son taş hazinede: bir hamle daha */ }
  else if (!own(i) && b[i] % 2 === 0) { cap = [i]; }
  else if (own(i) && b[i] === 1 && b[12 - i] > 0) cap = [i, 12 - i];
  let got = 0; if (cap) { for (const j of cap) { got += b[j]; b[j] = 0; } b[store] += got; }
  let t = i === store ? s : 1 - s, end = false;
  for (const q of [0, 1]) if (!end && range(6).every((j) => !b[q * 7 + j])) { // bölgesi biten, rakipte kalanları da alır
    end = true; for (let j = 0; j < 6; j++) { b[q * 7 + 6] += b[(1 - q) * 7 + j]; b[(1 - q) * 7 + j] = 0; }
  }
  return { b, t, end, path, cap, got };
}
const mangala = {
  id: 'mangala', min: 2, max: 2,
  create: (n, o, start) => ({ b: range(14).map((i) => (i % 7 === 6 ? 0 : 4)), t: start, last: null, no: 0, over: null }),
  turn: (G) => [G.t],
  view: ({ b, last, no }) => ({ b, last, no }),
  act(G, s, m) {
    need(isInt(m.pit, 0, 6) && G.b[s * 7 + m.pit] > 0, 'Boş kuyudan oynanmaz.');
    const r = sow(G.b, s, m.pit);
    G.last = { by: s, from: s * 7 + m.pit, before: G.b, path: r.path, cap: r.cap, got: r.got, again: r.t === s && !r.end };
    G.no++; G.b = r.b; G.t = r.t; G.anim = 260 * r.path.length + 700;
    if (r.end) { const a = r.b[6], c = r.b[13]; G.over = { win: a === c ? [] : [a > c ? 0 : 1], text: `Hazineler ${a} - ${c}.` }; }
  },
  bot(G, s, lv) {
    const mv = (b, p) => range(6).filter((j) => b[p * 7 + j]);
    if (lv === 0 && rnd(100) < 50) return { pit: pick(mv(G.b, s)) };
    const rec = (b, p, d, al, be) => {
      if (!d) return b[s * 7 + 6] - b[(1 - s) * 7 + 6];
      for (const j of mv(b, p)) {
        const r = sow(b, p, j), v = r.end ? (r.b[s * 7 + 6] - r.b[(1 - s) * 7 + 6]) * 10 : rec(r.b, r.t, d - 1, al, be);
        if (p === s) al = Math.max(al, v); else be = Math.min(be, v);
        if (al >= be) break;
      }
      return p === s ? al : be;
    };
    let best = [], bv = -1e9;
    for (const j of mv(G.b, s)) {
      const r = sow(G.b, s, j), v = r.end ? (r.b[s * 7 + 6] - r.b[(1 - s) * 7 + 6]) * 10 : rec(r.b, r.t, [0, 2, 7][lv], -1e9, 1e9);
      if (v > bv) { bv = v; best = [j]; } else if (v === bv) best.push(j);
    }
    return { pit: pick(best) };
  },
};

/* ================= SATRANÇ =================
   1 piyon 2 at 3 fil 4 kale 5 vezir 6 şah; siyah +8. Kare 0=a8 ... 63=h1 */
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], OR = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DG, ...OR];
const at = (b, x, y) => (x >= 0 && y >= 0 && x < 8 && y < 8 ? b[y * 8 + x] : -1);
function attacked(b, sq, by) {
  const x = sq & 7, y = sq >> 3, o = by * 8, d = by ? -1 : 1;
  if (at(b, x - 1, y + d) === 1 + o || at(b, x + 1, y + d) === 1 + o) return true;
  for (const [a, c] of KN) if (at(b, x + a, y + c) === 2 + o) return true;
  for (const [a, c] of ALL) if (at(b, x + a, y + c) === 6 + o) return true;
  for (let k = 0; k < 8; k++) {
    const [dx, dy] = ALL[k], p = (k < 4 ? 3 : 4) + o; let X = x + dx, Y = y + dy, q;
    while (!(q = at(b, X, Y))) { X += dx; Y += dy; }
    if (q === p || q === 5 + o) return true;
  }
  return false;
}
const side = (p) => (p ? p >> 3 : -1);
function pseudo(P, capOnly) {
  const { b, t } = P, M = [];
  for (let f = 0; f < 64; f++) {
    const p = b[f]; if (side(p) !== t) continue;
    const k = p & 7, x = f & 7, y = f >> 3;
    if (k === 1) {
      const d = t ? 1 : -1, put = (to) => { if (to >> 3 === (t ? 7 : 0)) for (const q of capOnly ? [5] : [5, 4, 3, 2]) M.push([f, to, q]); else M.push([f, to, 0]); };
      for (const a of [-1, 1]) { const q = at(b, x + a, y + d), to = f + d * 8 + a; if (q > 0 && side(q) !== t) put(to); else if (q === 0 && to === P.ep) M.push([f, to, 0]); }
      if (!b[f + d * 8] && (!capOnly || y + d === (t ? 7 : 0))) { put(f + d * 8); if (!capOnly && y === (t ? 1 : 6) && !b[f + d * 16]) M.push([f, f + d * 16, 0]); }
    } else if (k === 2 || k === 6) {
      for (const [a, c] of k === 2 ? KN : ALL) { const q = at(b, x + a, y + c); if (q >= 0 && side(q) !== t && (q || !capOnly)) M.push([f, f + c * 8 + a, 0]); }
      if (k === 6 && !capOnly) {
        const c = P.c >> (t * 2);
        if (c & 1 && !b[f + 1] && !b[f + 2] && !attacked(b, f, 1 - t) && !attacked(b, f + 1, 1 - t)) M.push([f, f + 2, 0]);
        if (c & 2 && !b[f - 1] && !b[f - 2] && !b[f - 3] && !attacked(b, f, 1 - t) && !attacked(b, f - 1, 1 - t)) M.push([f, f - 2, 0]);
      }
    } else for (const [dx, dy] of k === 3 ? DG : k === 4 ? OR : ALL) {
      for (let X = x + dx, Y = y + dy; ; X += dx, Y += dy) {
        const q = at(b, X, Y); if (q < 0 || (q && side(q) === t)) break;
        if (q || !capOnly) M.push([f, Y * 8 + X, 0]); if (q) break;
      }
    }
  }
  return M;
}
const CR = {}; CR[60] = 3; CR[63] = 1; CR[56] = 2; CR[4] = 12; CR[7] = 4; CR[0] = 8;
function make(P, [f, to, pr]) {
  const b = P.b.slice(), p = b[f], t = P.t; let ep = -1;
  const reset = (p & 7) === 1 || b[to];
  b[to] = pr ? pr + t * 8 : p; b[f] = 0;
  if ((p & 7) === 1) { if (to === P.ep) b[to + (t ? -8 : 8)] = 0; if (Math.abs(to - f) === 16) ep = (f + to) / 2; }
  if ((p & 7) === 6 && Math.abs(to - f) === 2) { const r = to > f ? f + 3 : f - 4; b[(f + to) / 2] = b[r]; b[r] = 0; }
  return { b, t: 1 - t, c: P.c & ~(CR[f] || 0) & ~(CR[to] || 0), ep, h: reset ? 0 : P.h + 1 };
}
const king = (b, t) => b.indexOf(6 + t * 8);
function legal(P, capOnly) { return pseudo(P, capOnly).filter((m) => { const Q = make(P, m); return !attacked(Q.b, king(Q.b, P.t), 1 - P.t); }); }
const VAL = [0, 100, 320, 330, 500, 900, 0];
function evalC(P) {
  let v = 0, mat = 0;
  for (let i = 0; i < 64; i++) if (P.b[i] && (P.b[i] & 7) !== 1) mat += VAL[P.b[i] & 7];
  for (let i = 0; i < 64; i++) {
    const p = P.b[i]; if (!p) continue;
    const k = p & 7, s = p >> 3, x = i & 7, y = s ? i >> 3 : 7 - (i >> 3), c = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
    let q = VAL[k];
    if (k === 1) q += y * y * (mat < 3000 ? 3 : 1.2) + (x > 2 && x < 5 ? c * 8 : 0); else if (k === 2) q += c * 14 - 20; else if (k === 3) q += c * 8 - (y ? 0 : 12); else if (k === 4) q += y === 6 ? 20 : 0;
    else if (k === 5) q += c * 3; else q += mat > 2600 ? (y ? -25 * y : 0) + (x > 5 || x < 3 ? 25 : 0) : c * 12;
    v += s === P.t ? q : -q;
  }
  return v;
}
// full: bütün hamlelerin gerçek puanı (orta/kolay seviye yakın puanlılardan seçer)
function searchC(P, depth, ms, full) {
  let nodes = 0; const end = Date.now() + ms, STOP = {};
  const ord = (P, M) => M.sort((a, b) => sc(P, b) - sc(P, a)), sc = (P, m) => (P.b[m[1]] ? 10 * VAL[P.b[m[1]] & 7] - VAL[P.b[m[0]] & 7] + 1e4 : 0) + m[2] * 100;
  const rec = (P, d, al, be, ply) => {
    if (!(++nodes & 255) && Date.now() > end) throw STOP;
    const us = P.t, q = d <= 0, chk = !q && attacked(P.b, king(P.b, us), 1 - us); let any = false;
    if (q) { const e = evalC(P); if (e >= be || d < -4) return e; al = Math.max(al, e); }
    for (const m of ord(P, pseudo(P, q))) {
      const Q = make(P, m); if (attacked(Q.b, king(Q.b, us), 1 - us)) continue;
      any = true; const v = -rec(Q, d - 1, -be, -al, ply + 1); if (v >= be) return v; if (v > al) al = v;
    }
    if (!q && !any) return chk ? -1e5 + ply : 0;
    return al;
  };
  let M = legal(P).map((m) => ({ m, v: 0 }));
  shuffle(M); ord(P, []); M.sort((a, b) => sc(P, b.m) - sc(P, a.m));
  try {
    for (let d = 1; d <= depth; d++) {
      let al = -1e9; const R = [];
      for (const e of M) { const v = -rec(make(P, e.m), d - 1, -1e9, d === 1 || full ? 1e9 : -al, 1); R.push({ m: e.m, v }); if (v > al) al = v; }
      M = R.sort((a, b) => b.v - a.v);
    }
  } catch (e) { if (e !== STOP) throw e; }
  return M;
}
const satranc = {
  id: 'satranc', min: 2, max: 2, legal, make, attacked, king,
  create(n, o, start) {
    const B = [4, 2, 3, 5, 6, 3, 2, 4], b = [...B.map((p) => p + 8), ...Array(8).fill(9), ...Array(32).fill(0), ...Array(8).fill(1), ...B];
    return { w: start, P: { b, t: 0, c: 15, ep: -1, h: 0 }, rep: {}, last: null, no: 0, cap: [], over: null };
  },
  seat: (G, t) => (t ? 1 - G.w : G.w),
  turn: (G) => [satranc.seat(G, G.P.t)],
  view(G, s) { return { b: G.P.b, w: G.w, t: G.P.t, last: G.last, no: G.no, cap: G.cap, check: attacked(G.P.b, king(G.P.b, G.P.t), 1 - G.P.t), legal: !G.over && satranc.turn(G)[0] === s ? legal(G.P) : [] }; },
  act(G, s, m) {
    const L = legal(G.P), mv = Array.isArray(m.m) && L.find((l) => l[0] === m.m[0] && l[1] === m.m[1] && (l[2] || 0) === (m.m[2] || 0));
    need(mv, 'Bu hamle kurallara uymuyor.');
    const k = G.P.b[mv[1]]; if (k) G.cap.push(k); else if (mv[1] === G.P.ep && (G.P.b[mv[0]] & 7) === 1) G.cap.push(1 + (1 - G.P.t) * 8);
    G.P = make(G.P, mv); G.last = mv; G.no++; G.anim = 250;
    const P = G.P, key = P.b.join() + P.t + P.c + P.ep; G.rep[key] = (G.rep[key] || 0) + 1;
    const rest = P.b.filter((p) => p && (p & 7) !== 6);
    if (!legal(P).length) G.over = attacked(P.b, king(P.b, P.t), 1 - P.t) ? { win: [s], text: 'Şah mat.' } : { win: [], text: 'Pat, berabere.' };
    else if (P.h >= 100) G.over = { win: [], text: '50 hamle kuralı, berabere.' };
    else if (G.rep[key] >= 3) G.over = { win: [], text: 'Üç kez aynı konum, berabere.' };
    else if (!rest.length || (rest.length === 1 && [2, 3].includes(rest[0] & 7))) G.over = { win: [], text: 'Mat edecek taş kalmadı, berabere.' };
  },
  bot(G, s, lv) {
    if (lv === 0 && rnd(100) < 25) return { m: pick(legal(G.P)) };
    const M = searchC(G.P, [1, 2, 5][lv], [300, 500, 700][lv], lv < 2);
    if (lv === 2) return { m: M[0].m };
    const tol = lv ? 25 : 110; return { m: pick(M.filter((e) => e.v >= M[0].v - tol)).m };
  },
};

/* ================= TÜRK DAMASI =================
   +1/+2 koltuk 0 (yukarı oynar), -1/-2 koltuk 1; 2 = dama. Zorunlu ve en çok taş alan yeme. */
function damaMoves(b, s) {
  const S = s ? -1 : 1, fw = s ? 1 : -1; let caps = [], best = 0; const quiet = [];
  for (let f = 0; f < 64; f++) {
    const p = b[f]; if (p * S <= 0) continue; const K = Math.abs(p) === 2;
    const go = (bb, x, y, path, cp, pdx, pdy) => {
      let ext = false;
      for (const [dx, dy] of OR) {
        if (!K && dy === -fw) continue; if (cp.length && dx === -pdx && dy === -pdy) continue; // geri dönerek yiyemez
        let X = x + dx, Y = y + dy, q; if (K) while ((q = at8(bb, X, Y)) === 0) { X += dx; Y += dy; }
        q = at8(bb, X, Y); if (q === null || q * S >= 0) continue;
        const c = Y * 8 + X; X += dx; Y += dy;
        while (at8(bb, X, Y) === 0) {
          const nb = bb.slice(); nb[y * 8 + x] = 0; nb[c] = 0; nb[Y * 8 + X] = p; ext = true;
          go(nb, X, Y, [...path, Y * 8 + X], [...cp, c], dx, dy);
          if (!K) break; X += dx; Y += dy;
        }
      }
      if (!ext && cp.length) { if (cp.length > best) { best = cp.length; caps = []; } if (cp.length === best) caps.push({ path, cp }); }
    };
    go(b, f & 7, f >> 3, [f], [], 0, 0);
    if (!best) for (const [dx, dy] of OR) {
      if (!K && dy === -fw) continue;
      for (let X = (f & 7) + dx, Y = (f >> 3) + dy; at8(b, X, Y) === 0; X += dx, Y += dy) { quiet.push({ path: [f, Y * 8 + X], cp: [] }); if (!K) break; }
    }
  }
  return best ? caps : quiet;
}
const at8 = (b, x, y) => (x >= 0 && y >= 0 && x < 8 && y < 8 ? b[y * 8 + x] : null);
function damaMake(b, m, s) {
  b = b.slice(); const p = b[m.path[0]], to = m.path[m.path.length - 1]; b[m.path[0]] = 0; for (const c of m.cp) b[c] = 0;
  b[to] = Math.abs(p) === 1 && to >> 3 === (s ? 7 : 0) ? p * 2 : p; return b;
}
const dama = {
  id: 'dama', min: 2, max: 2, moves: damaMoves,
  create: (n, o, start) => ({ b: range(64).map((i) => { const y = i >> 3; return y === 1 || y === 2 ? -1 : y === 5 || y === 6 ? 1 : 0; }), t: start, last: null, no: 0, q: 0, over: null }),
  turn: (G) => [G.t],
  view: (G, s) => ({ b: G.b, last: G.last, no: G.no, legal: !G.over && G.t === s ? damaMoves(G.b, s) : [] }),
  act(G, s, m) {
    const mv = Array.isArray(m.path) && damaMoves(G.b, s).find((l) => l.path.join() === m.path.join());
    need(mv, 'Bu hamle olmaz. Yeme varsa en çok taş alan hamle zorunludur.');
    G.q = mv.cp.length || Math.abs(G.b[mv.path[0]]) === 1 ? 0 : G.q + 1;
    G.b = damaMake(G.b, mv, s); G.last = { ...mv, by: s }; G.no++; G.t = 1 - s; G.anim = 250 * (mv.path.length - 1);
    const a = G.b.filter((p) => p > 0), c = G.b.filter((p) => p < 0);
    if (!damaMoves(G.b, G.t).length) G.over = { win: [s], text: (G.t ? c : a).length ? 'Rakibin hamlesi kalmadı.' : 'Rakibin bütün taşlarını aldı.' };
    else if (G.q >= 40 || (a.length === 1 && c.length === 1 && a[0] === 2 && c[0] === -2)) G.over = { win: [], text: 'İlerleme yok, berabere.' };
  },
  bot(G, s, lv) {
    const M = damaMoves(G.b, s); if (M.length === 1) return { path: M[0].path };
    if (lv === 0 && rnd(100) < 40) return { path: pick(M).path };
    const end = Date.now() + 600, STOP = {}; let nd = 0;
    const ev = (b, t) => { let v = 0; for (let i = 0; i < 64; i++) { const p = b[i]; if (p) v += Math.abs(p) === 2 ? Math.sign(p) * 420 : p > 0 ? 100 + (7 - (i >> 3)) * 5 : -100 - (i >> 3) * 5; } return t ? -v : v; };
    const rec = (b, t, d, al, be) => {
      if (!(++nd & 127) && Date.now() > end) throw STOP;
      const L = damaMoves(b, t); if (!L.length) return -9e4 - d; if (d <= 0 && (!L[0].cp.length || d < -4)) return ev(b, t);
      for (const m of L) { const v = -rec(damaMake(b, m, t), 1 - t, d - 1, -be, -al); if (v > al) al = v; if (al >= be) break; } return al;
    };
    let R = shuffle(M.map((m) => ({ m, v: 0 })));
    try { for (let d = 0; d <= [0, 1, 6][lv]; d++) { const Q = []; let al = -1e9; for (const e of R) { const v = -rec(damaMake(G.b, e.m, s), 1 - s, d, -1e9, -al + 1); Q.push({ m: e.m, v }); al = Math.max(al, v); } R = Q.sort((x, y) => y.v - x.v); } } catch (e) { if (e !== STOP) throw e; }
    return { path: R[0].m.path };
  },
};

/* ================= AMİRAL BATTI ================= */
const N = 10, FLEET = [['Uçak gemisi', 5], ['Zırhlı', 4], ['Kruvazör', 3], ['Denizaltı', 3], ['Muhrip', 2]].map(([name, len]) => ({ name, len }));
function shipCells({ x, y, v }, len) {
  if (!isInt(x, 0, N) || !isInt(y, 0, N) || (v ? y : x) + len > N) return null;
  return range(len).map((i) => (v ? (y + i) * N + x : y * N + x + i));
}
const around = (c) => { const r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = c % N + dx, y = ((c / N) | 0) + dy; if (x >= 0 && y >= 0 && x < N && y < N) r.push(y * N + x); } return r; };
function validateFleet(raw, touch) {
  if (!Array.isArray(raw) || raw.length !== FLEET.length) return null;
  const own = Array(100).fill(-1), out = [];
  for (let i = 0; i < raw.length; i++) {
    if (!raw[i] || typeof raw[i] !== 'object') return null;
    const sh = { x: raw[i].x, y: raw[i].y, v: raw[i].v === true }, cells = shipCells(sh, FLEET[i].len);
    if (!cells || cells.some((c) => (touch ? [c] : around(c)).some((k) => own[k] >= 0))) return null;
    cells.forEach((c) => { own[c] = i; }); out.push({ ...sh, cells });
  }
  return out;
}
function randomFleet(touch) { for (;;) { const f = validateFleet(FLEET.map(() => ({ x: rnd(N), y: rnd(N), v: !!rnd(2) })), touch); if (f) return f.map(({ x, y, v }) => ({ x, y, v })); } }
const sunk = (sh, shots) => sh.cells.every((c) => shots[c]);
function boardView(f, shots) { const o = shots.map((s) => (s ? 1 : 0)); if (f) for (const s of f) { const v = sunk(s, shots) ? 3 : 2; for (const c of s.cells) if (shots[c]) o[c] = v; } return o; }
const amiral = {
  id: 'amiral', min: 2, max: 2, FLEET, validateFleet,
  create: (n, o, start) => ({ o, ph: 'placing', t: start, f: [null, null], shots: [Array(100).fill(false), Array(100).fill(false)], fired: [0, 0], hits: [0, 0], last: null, no: 0, over: null }),
  turn: (G) => (G.ph === 'placing' ? [0, 1].filter((s) => !G.f[s]) : [G.t]),
  // Rakibin YÜZEN gemilerinin yeri maç bitene kadar asla gönderilmez
  view(G, s) {
    const e = 1 - s, side = (p, all) => ({ ready: !!G.f[p], board: boardView(G.f[p], G.shots[p]), sunk: FLEET.map((_, i) => !!(G.f[p] && sunk(G.f[p][i], G.shots[p]))), fleet: G.f[p] && G.ph !== 'placing' || all ? G.f[p] && G.f[p].map((h) => (all || G.over || sunk(h, G.shots[p]) ? { x: h.x, y: h.y, v: h.v } : null)) : null });
    return { phase: G.over ? 'over' : G.ph, touch: !!G.o.temas, fleetDef: FLEET, me: side(s, true), opp: side(e, false), myTurn: !G.over && G.ph === 'battle' && G.t === s, shotNo: G.no, fired: G.fired[s], hits: G.hits[s], last: G.last ? { ...G.last, mine: G.last.by === s } : null };
  },
  act(G, s, m) {
    if (G.ph === 'placing') { const f = validateFleet(m.fleet, G.o.temas); need(f, 'Gemi yerleşimi geçersiz.'); G.f[s] = f; if (G.f[0] && G.f[1]) G.ph = 'battle'; return; }
    const e = 1 - s, c = m.cell; need(isInt(c, 0, 100), 'Geçersiz kare.'); need(!G.shots[e][c], 'Bu kareye zaten ateş ettin.');
    G.shots[e][c] = true; G.fired[s]++; G.no++;
    const i = G.f[e].findIndex((h) => h.cells.includes(c)), hit = i >= 0, sk = hit && sunk(G.f[e][i], G.shots[e]); if (hit) G.hits[s]++;
    G.last = { by: s, cell: c, kind: sk ? 'sunk' : hit ? 'hit' : 'miss', ship: sk ? FLEET[i].name : null }; G.anim = 2400;
    if (G.f[e].every((h) => sunk(h, G.shots[e]))) G.over = { win: [s], text: 'Rakip filonun tamamı battı.' }; else if (!(hit && G.o.tekrar)) G.t = e;
  },
  bot(G, s, lv) {
    if (G.ph === 'placing') return { fleet: randomFleet(G.o.temas) };
    const e = 1 - s, v = boardView(G.f[e], G.shots[e]), free = range(100).filter((c) => !v[c]); // yalnızca atışların görünen sonucu
    if (rnd(100) < [50, 12, 0][lv]) return { cell: pick(free) };
    const ban = v.map((k) => k === 1 || k === 3); if (!G.o.temas) v.forEach((k, c) => { if (k === 3) around(c).forEach((j) => { ban[j] = true; }); });
    const w = Array(100).fill(0); // olası her yerleşimi say: en çok yerleşimin geçtiği kare en olası
    FLEET.forEach((f, i) => { if (sunk(G.f[e][i], G.shots[e])) return; for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (const d of [false, true]) { const C = shipCells({ x, y, v: d }, f.len); if (!C || C.some((c) => ban[c])) continue; const h = C.filter((c) => v[c] === 2).length; for (const c of C) if (!v[c]) w[c] += 30 ** h; } });
    const mx = Math.max(...free.map((c) => w[c])); return { cell: pick(free.filter((c) => w[c] === mx)) };
  },
};

/* ================= OKÇU =================
   y yukarı. Figür ayak noktasından ölçülür. İstemci aynı formülle uçuşu çizer. */
const OK = { W: 1000, g: 520, vmax: 860, arm: 62, dmg: { kafa: 70, göğüs: 45, karın: 35, bacak: 25, kol: 20 } };
const ground = (T, x) => T[0] + T[1] * Math.sin(x / T[2] + T[3]) + T[4] * Math.sin(x / T[5] + T[6]);
const segd = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
function part(p, x, y) {
  const dx = x - p.x, dy = y - p.y; if (Math.abs(dx) > 30 || dy < -4 || dy > 98) return null;
  if (Math.hypot(dx, dy - 82) < 12) return 'kafa'; if (segd(dx, dy, 0, 54, 0, 70) < 7) return 'göğüs'; if (segd(dx, dy, 0, 34, 0, 54) < 7) return 'karın';
  if (Math.min(segd(dx, dy, 0, 64, 22, 52), segd(dx, dy, 0, 64, -22, 52)) < 4) return 'kol'; if (Math.min(segd(dx, dy, 0, 34, 13, 0), segd(dx, dy, 0, 34, -13, 0)) < 5) return 'bacak'; return null;
}
function fly(G, s, a, p) {
  const me = G.p[s], v = OK.vmax * p / 100, r = a * Math.PI / 180, vx = v * Math.cos(r), vy = v * Math.sin(r), x0 = me.x, y0 = me.y + OK.arm;
  for (let t = 0; t < 8; t += 1 / 240) {
    const x = x0 + vx * t + G.wind * t * t / 2, y = y0 + vy * t - OK.g * t * t / 2;
    if (x < -60 || x > OK.W + 60) return { t, x, y, hit: null };
    if (t > .02) for (let i = 0; i < G.n; i++) if (i !== s && G.p[i].hp > 0) { const q = part(G.p[i], x, y); if (q) return { t, x, y, hit: i, part: q }; }
    if (y < ground(G.T, x)) return { t, x, y, hit: null };
  }
  return { t: 8, x: -99, y: 0, hit: null };
}
const okcu = {
  id: 'okcu', min: 2, max: 6, OK,
  place(G, s) { for (let k = 0; ; k++) { const x = 50 + rnd(OK.W - 100); if (k > 300 || G.p.every((q, i) => i === s || !q || q.hp <= 0 || Math.abs(q.x - x) > (G.n > 4 ? 90 : 150))) return { x, y: ground(G.T, x) }; } },
  create(n, o, start) {
    const G = { n, o, T: [150, 30 + rnd(50), 110 + rnd(60), rnd(628) / 100, 15 + rnd(30), 45 + rnd(40), rnd(628) / 100], p: [], t: start, wind: 0, last: null, no: 0, over: null };
    for (let i = 0; i < n; i++) G.p[i] = { hp: 100, ...okcu.place(G, i) }; G.wind = o.ruzgar ? rnd(161) - 80 : 0; return G;
  },
  turn: (G) => [G.t],
  view: ({ T, p, wind, last, no, t }) => ({ T, p, wind, last, no, t, K: OK }),
  act(G, s, m) {
    need(Number.isFinite(m.a) && Number.isFinite(m.p), 'Geçersiz atış.'); const a = ((m.a % 360) + 360) % 360, p = Math.max(10, Math.min(100, m.p));
    const r = fly(G, s, a, p), pos = G.p.map((q) => ({ ...q })); let dmg = 0;
    if (r.hit !== null) { dmg = OK.dmg[r.part]; G.p[r.hit].hp = Math.max(0, G.p[r.hit].hp - dmg); }
    G.last = { by: s, a, p, wind: G.wind, t: r.t, x: r.x, y: r.y, hit: r.hit, part: r.part || null, dmg, pos }; G.no++; G.anim = r.t * 1000 + 1300;
    const al = range(G.n).filter((i) => G.p[i].hp > 0); if (al.length === 1) { G.over = { win: al, text: 'Ayakta kalan son okçu.' }; return; }
    do G.t = (G.t + 1) % G.n; while (G.p[G.t].hp <= 0);
    if (G.o.gez) Object.assign(G.p[s], okcu.place(G, s)); G.wind = G.o.ruzgar ? rnd(161) - 80 : 0;
  },
  bot(G, s, lv) {
    const al = range(G.n).filter((i) => i !== s && G.p[i].hp > 0), C = [];
    for (let a = 20; a <= 160; a += 4) if (a < 82 || a > 98) for (let p = 30; p <= 100; p += 1.5) { const r = fly(G, s, a, p); if (r.hit !== null) C.push({ a, p, v: OK.dmg[r.part] + (G.p[r.hit].hp <= OK.dmg[r.part] ? 60 : 0) + rnd(30) }); }
    if (!C.length) { const g = G.p[pick(al)].x > G.p[s].x; return { a: g ? 45 : 135, p: 60 + rnd(30) }; }
    C.sort((x, y) => y.v - x.v); const c = lv === 2 ? C[0] : pick(C), j = (k) => ((rnd(2001) + rnd(2001)) / 2000 - 1) * k;
    return { a: c.a + j([9, 4, 1.6][lv]), p: c.p + j([12, 5, 2][lv]) };
  },
};
module.exports = { xox, mangala, satranc, dama, amiral, okcu };
