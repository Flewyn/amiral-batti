/* Okey taşları: per bulma ve doğrulama. Hem sunucu hem tarayıcı aynı dosyayı kullanır.
 * Taş 0-103: renk = (k%52)/13 (0 kırmızı 1 siyah 2 mavi 3 sarı), sayı = k%13+1. 104-105 sahte okey. */
(function (root, f) { if (typeof module === 'object') module.exports = f(); else root.Tas = f(); })(this, function () {
  'use strict';
  const okeyOf = (g) => ({ c: ((g % 52) / 13) | 0, n: ((g % 13) + 1) % 13 + 1 }); // göstergenin bir üstü
  function info(k, ok) { if (k >= 104) return { c: ok.c, n: ok.n, sahte: true }; const c = ((k % 52) / 13) | 0, n = k % 13 + 1; return c === ok.c && n === ok.n ? { j: true } : { c, n }; }
  /* Sıralı verilen taşlar geçerli bir per mi? wrap: 12-13-1 geçerli (düz okey) */
  function per(ids, ok, wrap) {
    if (ids.length < 3) return null; const T = ids.map((k) => info(k, ok)), real = T.filter((t) => !t.j); if (!real.length) return null;
    let best = null;
    if (ids.length <= 4 && real.every((t) => t.n === real[0].n) && new Set(real.map((t) => t.c)).size === real.length) best = { tip: 'grup', n: real[0].n, ids: ids.slice(), sum: real[0].n * ids.length };
    if (real.every((t) => t.c === real[0].c)) for (const rev of [false, true]) {
      const A = rev ? T.slice().reverse() : T, I = rev ? ids.slice().reverse() : ids.slice(), f = A.findIndex((t) => !t.j);
      for (const base of A[f].n === 1 && wrap ? [1, 14] : [A[f].n]) {
        const lo = base - f, hi = lo + A.length - 1; if (lo < 1 || hi > (wrap ? 14 : 13)) continue;
        if (A.every((t, i) => t.j || t.n === lo + i || (wrap && lo + i === 14 && t.n === 1))) { let sum = 0; for (let v = lo; v <= hi; v++) sum += v === 14 ? 1 : v; if (!best || sum > best.sum) best = { tip: 'seri', c: real[0].c, lo, hi, ids: I, sum }; }
      }
    }
    return best;
  }
  const cift = (a, b, ok) => { const x = info(a, ok), y = info(b, ok); return x.j || y.j || (x.c === y.c && x.n === y.n); };
  /* Açılmış pere taş ekle; olmuyorsa null */
  function ekle(p, k, ok) {
    if (p.tip === 'cift') return null; const t = info(k, ok);
    if (p.tip === 'grup') { if (p.ids.length > 3 || (!t.j && (t.n !== p.n || p.ids.some((i) => info(i, ok).c === t.c)))) return null; return { ...p, ids: [...p.ids, k] }; }
    if (p.hi < 13 && (t.j || (t.c === p.c && t.n === p.hi + 1))) return { ...p, hi: p.hi + 1, ids: [...p.ids, k] };
    if (p.lo > 1 && (t.j || (t.c === p.c && t.n === p.lo - 1))) return { ...p, lo: p.lo - 1, ids: [k, ...p.ids] };
    return null;
  }
  /* Eli perlere en iyi böl. mode 'say': en çok taş, 'top': en yüksek toplam. En küçük taştan başlayıp
   * "bırak" ya da "içinde olduğu her per" diye dallanır; kalan taş kümesine göre ezberler. */
  function coz(ids, ok, mode, wrap) {
    const cnt = new Array(52).fill(0), L = Array.from({ length: 52 }, () => []), Js = []; let J = 0;
    for (const k of ids) { const t = info(k, ok); if (t.j) { J++; Js.push(k); } else { const i = (t.n - 1) * 4 + t.c; cnt[i]++; L[i].push(k); } }
    const memo = new Map(), val = (len, sum) => (mode === 'say' ? len : sum + len * .01);
    function rec(from) {
      while (from < 52 && !cnt[from]) from++; if (from === 52) return { v: 0, m: null, nx: null };
      const key = from + '|' + cnt.slice(from).join('') + J; const h = memo.get(key); if (h) return h;
      const c = from % 4, n = (from >> 2) + 1; cnt[from]--; let r = rec(from), best = { v: r.v, m: null, nx: r };
      const tryM = (use, j, len, sum, desc) => { use.forEach((i) => cnt[i]--); J -= j; const q = rec(from); use.forEach((i) => cnt[i]++); J += j; const v = val(len, sum) + q.v; if (v > best.v + 1e-9) best = { v, m: desc, nx: q }; };
      const oth = [0, 1, 2, 3].filter((x) => x !== c && cnt[(n - 1) * 4 + x]);
      for (let b = 0; b < 1 << oth.length; b++) { const S = oth.filter((_, i) => b >> i & 1); for (let j = 0; j <= J; j++) { const len = 1 + S.length + j; if (len === 3 || len === 4) tryM(S.map((x) => (n - 1) * 4 + x), j, len, n * len, [from, ...S.map((x) => (n - 1) * 4 + x), ...Array(j).fill(-1)]); } }
      for (let l = 0; l <= J && n - l >= 1; l++) { // başa l okey koyup yukarı uzat
        const use = [], d = [...Array(l).fill(-1), from]; let j = l, sum = 0; for (let v = n - l; v <= n; v++) sum += v;
        for (let v = n + 1; v <= 13; v++) { if (d.length >= 3) tryM(use.slice(), j, d.length, sum, d.slice()); const i = (v - 1) * 4 + c; if (cnt[i]) { use.push(i); d.push(i); } else if (j < J) { j++; d.push(-1); } else { v = 99; continue; } sum += v; if (v === 13 && d.length >= 3) tryM(use.slice(), j, d.length, sum, d.slice()); }
        if (n === 13 && d.length >= 3) tryM([], j, d.length, sum, d.slice());
      }
      if (n === 1 && wrap) { const use = [], d = [from]; let j = 0, sum = 1; for (let v = 13; v > 1; v--) { const i = (v - 1) * 4 + c; if (cnt[i]) { use.push(i); d.unshift(i); } else if (j < J) { j++; d.unshift(-1); } else break; sum += v; if (d.length >= 3) tryM(use.slice(), j, d.length, sum, d.slice()); } }
      cnt[from]++; memo.set(key, best); return best;
    }
    let q = rec(0); const melds = []; let sum = 0;
    for (; q; q = q.nx) if (q.m) { const g = q.m.map((i) => (i < 0 ? Js.pop() : L[i].pop())); melds.push(g); }
    const used = new Set(melds.flat()); for (const g of melds) { const p = per(g, ok, wrap); sum += p ? p.sum : 0; }
    return { melds, rest: ids.filter((k) => !used.has(k)), sum, n: used.size };
  }
  function ciftler(ids, ok) {
    const m = new Map(), J = [], P = [], R = []; for (const k of ids) { const t = info(k, ok); if (t.j) { J.push(k); continue; } const q = t.c * 20 + t.n; if (m.has(q)) { P.push([m.get(q), k]); m.delete(q); } else m.set(q, k); }
    for (const k of m.values()) if (J.length) P.push([k, J.pop()]); else R.push(k); while (J.length > 1) P.push([J.pop(), J.pop()]); R.push(...J); return { melds: P, rest: R };
  }
  // Taşın eldeki diğerleriyle per kurma umudu: botun hangi taşı atacağını belirler
  function umut(k, ids, ok) { const t = info(k, ok); if (t.j) return 99; let v = 0; const seen = new Set(); for (const i of ids) { if (i === k) continue; const u = info(i, ok); if (u.j) continue; const q = u.c * 20 + u.n; if (seen.has(q)) continue; seen.add(q); if (u.n === t.n && u.c !== t.c) v += 2; if (u.c === t.c) { const d = Math.abs(u.n - t.n); if (d === 1) v += 2.2; else if (d === 2) v += 1.2; } } return v; }
  return { okeyOf, info, per, cift, ekle, coz, ciftler, umut };
});
