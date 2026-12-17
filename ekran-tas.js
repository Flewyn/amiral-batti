'use strict';
/* ================= OKEY ve 101 ================= */
const TRENK = ['#d0202f', '#1a2230', '#1c58c4', '#b97a00'], TAD = ['kırmızı', 'siyah', 'mavi', 'sarı'];
function tasEl(k, ok, cls = '') {
  const e = el('div', 'otas ' + cls); if (k === null || k === undefined) { e.classList.add('yok'); return e; } if (k < 0) { e.classList.add('ters'); return e; }
  if (k >= 104) { e.innerHTML = '<b class="sahte">★</b>'; e.title = 'Sahte okey'; return e; } const c = ((k % 52) / 13) | 0, n = k % 13 + 1; e.style.color = TRENK[c]; e.append(el('b', '', String(n)), el('i')); if (ok && Tas.info(k, ok).j) e.classList.add('okeyt'); return e;
}
const tasAd = (k, ok) => (k >= 104 ? 'sahte okey' : `${TAD[((k % 52) / 13) | 0]} ${k % 13 + 1}${ok && Tas.info(k, ok).j ? ' (okey)' : ''}`);
function okeyEkran(id) {
  return function kur(kok, api) {
    const yuz = id === 'okey101', KOL = innerWidth > 700 ? 15 : 11, SIR = yuz ? (KOL > 11 ? 2 : 3) : 2, SL = KOL * SIR, wrap = !yuz;
    const alan = el('div', 'okeymasa'), digerl = el('div', 'digerl'), orta = el('div', 'okorta'), masa = el('div', 'permasa'), isl = el('div', 'islem'), ist = el('div', 'istaka'); ist.style.setProperty('--k', KOL); ist.style.setProperty('--r', SIR); alan.append(digerl, orta); if (yuz) alan.append(masa); kok.append(alan, isl, ist);
    const Y = Array.from({ length: SL }, (_, i) => { const d = el('div', 'yuva'); d.dataset.y = i; ist.append(d); return d; }); let S = Array(SL).fill(null), sec = null, G = null, ok = null, el0 = -1, no = -1, hedefY = null;
    const bul = (k) => S.indexOf(k), elde = () => S.filter((k) => k !== null);
    // Taşı yuvaya koy: doluysa sağa, olmazsa sola iterek yer aç
    function koy(k, y) { const e = bul(k); if (e >= 0) S[e] = null; if (S[y] === null) { S[y] = k; return; } const a = Math.floor(y / KOL) * KOL; let r = y; while (r < a + KOL && S[r] !== null) r++; if (r < a + KOL) { for (; r > y; r--) S[r] = S[r - 1]; S[y] = k; return; } r = y; while (r >= a && S[r] !== null) r--; if (r >= a) { for (; r < y; r++) S[r] = S[r + 1]; S[y] = k; return; } if (e >= 0) { S[e] = S[y]; S[y] = k; } else S[S.indexOf(null)] = k; }
    function esitle(h) { S = S.map((k) => (k !== null && h.includes(k) ? k : null)); const yeni = h.filter((k) => !S.includes(k)); if (yeni.length > 3) diz(h); else for (const k of yeni) { if (hedefY !== null) koy(k, hedefY); else { let y = SL - 1; while (y >= 0 && S[y] !== null) y--; while (y > 0 && S[y - 1] === null && y % KOL) y--; if (y % KOL && y + 1 < SL && (y + 1) % KOL && S[y] === null && S[y - 1] !== null && S[y + 1] === null) y++; S[y] = k; } } hedefY = null; }
    function yerlestir(gr) { // grupları aralarında boşlukla sıralara dağıt
      S = Array(SL).fill(null); let r = 0, c = 0, top = gr.flat().length; const tek = [];
      for (const g of gr) { if (g.length > KOL) { tek.push(...g); continue; } let q = r; for (;;) { if (c && c + g.length > KOL) { q++; c = 0; } if (q >= SIR) break; if (c + g.length <= KOL) break; } if (q >= SIR) { tek.push(...g); continue; } r = q; g.forEach((k) => { S[r * KOL + c++] = k; }); c++; } for (const k of tek) S[S.indexOf(null)] = k; return top;
    }
    const sirala = (a) => a.sort((x, y) => { const p = Tas.info(x, ok), q = Tas.info(y, ok); return (p.j ? 99 : p.c) - (q.j ? 99 : q.c) || p.n - q.n; });
    function diz(h) { const r = Tas.coz(h, ok, yuz ? 'top' : 'say', wrap), by = {}; sirala(r.rest).forEach((k) => { const t = Tas.info(k, ok), q = t.j ? 9 : t.c; (by[q] = by[q] || []).push(k); }); const R = Object.values(by); if (r.melds.flat().length + r.melds.length + r.rest.length + R.length > SL) yerlestir([...r.melds, ...[R.flat()].filter((x) => x.length)]); else yerlestir([...r.melds, ...R]); }
    function dizCift(h) { const r = Tas.ciftler(h, ok); yerlestir([...r.melds, sirala(r.rest)].filter((x) => x.length)); }
    const gruplar = () => { const A = []; for (let r = 0; r < SIR; r++) { let g = []; for (let c = 0; c <= KOL; c++) { const k = c < KOL ? S[r * KOL + c] : null; if (k !== null) g.push(k); else { if (g.length) A.push(g); g = []; } } } return A; };
    function perler() { const A = gruplar(), P = A.filter((g) => Tas.per(g, ok, wrap)), C = A.filter((g) => g.length === 2 && Tas.cift(g[0], g[1], ok)); return { P, C, top: P.reduce((a, g) => a + Tas.per(g, ok, wrap).sum, 0) }; }
    const at = (k) => { sec = null; sfx.tas(); api.act({ at: k }); }, bit = (k) => { sec = null; api.act({ bit: k }); }, isle = (k, i) => { sec = null; sfx.tas(); api.act({ isle: k, per: i }); }, cek = (w) => { sfx.tas(); api.act({ cek: w }); };
    const atar = () => api.mine && G.ph === 'at';
    function ciz() {
      const pr = new Set(); if (G.hand) for (const g of gruplar()) if (Tas.per(g, ok, wrap)) g.forEach((k) => pr.add(k));
      Y.forEach((d, i) => { const k = S[i]; d.replaceChildren(); d.classList.toggle('per', k !== null && pr.has(k)); if (k === null) return; const t = tasEl(k, ok, k === sec ? 'sec' : ''); t.tabIndex = 0; t.setAttribute('role', 'button'); t.setAttribute('aria-label', tasAd(k, ok)); t.onpointerdown = (e) => tut(e, k, t, i); t.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sec = sec === k ? null : k; ciz(); } }; d.append(t); });
      dugme();
    }
    function dugme() {
      isl.replaceChildren(); if (!G.hand) return; const sol = el('div', 'row');
      if (atar() && sec !== null) sol.append(btn('main', 'Taşı at', () => at(sec)));
      if (!yuz && atar() && sec !== null) sol.append(btn('', 'Bu taşla bitir', () => bit(sec)));
      if (yuz && atar()) {
        const q = perler(), a = G.ac[api.seat]; if (a !== 'cift' && q.P.length) { const b = btn(a || q.top >= G.esik ? 'main' : '', a ? `${q.P.length} per indir` : `Elini aç (${q.top}/${G.esik})`, () => { if (q.P.flat().length >= G.hand.length) return toast('Atmak için elinde bir taş kalmalı.'); api.act({ ac: q.P }); }); b.disabled = !a && q.top < G.esik; sol.append(b); }
        if (a !== 'seri' && q.C.length >= (a ? 1 : 5)) sol.append(btn('main', `${q.C.length} çift aç`, () => api.act({ ac: q.C }))); if (G.sol !== null) sol.append(btn('', 'Taşı geri bırak', () => api.act({ geri: true })));
      }
      sol.append(btn('quiet', 'Diz', () => { sec = null; diz(elde()); ciz(); }), btn('quiet', 'Çift diz', () => { sec = null; dizCift(elde()); ciz(); })); isl.append(sol);
    }
    // Sürükle-bırak: ıstakada yer değiştir, at, bitir ya da masadaki pere işle
    function tut(e, k, t, y0) {
      if (e.button) return; e.preventDefault(); t.setPointerCapture(e.pointerId); const x = e.clientX, y = e.clientY; let git = false, ust = null;
      const bk = (ev) => { t.style.visibility = 'hidden'; const h = document.elementFromPoint(ev.clientX, ev.clientY); t.style.visibility = ''; return h && h.closest('[data-y],[data-at],[data-bit],[data-per]'); };
      t.onpointermove = (ev) => { if (!git && Math.hypot(ev.clientX - x, ev.clientY - y) < 7) return; git = true; t.classList.add('suruk'); t.style.transform = `translate(${ev.clientX - x}px,${ev.clientY - y}px) scale(1.12)`; const h = bk(ev); if (h !== ust) { ust && ust.classList.remove('uzer'); ust = h; ust && ust.classList.add('uzer'); } };
      const son = (ev) => { t.onpointermove = t.onpointerup = t.onpointercancel = null; ust && ust.classList.remove('uzer'); if (ev.type === 'pointercancel') return ciz(); if (!git) { sec = sec === k ? null : k; return ciz(); } const h = bk(ev); t.style.transform = ''; if (h) { if (h.dataset.y !== undefined) { koy(k, +h.dataset.y); sfx.tik(); } else if (!atar()) toast(api.mine ? 'Önce taş çekmelisin.' : 'Sıra sende değil.'); else if (h.dataset.at) return at(k), ciz(); else if (h.dataset.bit) return bit(k), ciz(); else if (h.dataset.per !== undefined) return isle(k, +h.dataset.per), ciz(); } ciz(); };
      t.onpointerup = son; t.onpointercancel = son;
    }
    // Desteden ya da yandan sürükleyerek çekme: bırakılan yuvaya yerleşir
    function kaynak(b, w) { b.onpointerdown = (e) => { if (b.disabled || e.button) return; const x = e.clientX, y = e.clientY; b.setPointerCapture(e.pointerId); let git = false; b.onpointermove = (ev) => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 8) git = true; if (git) b.firstChild.style.transform = `translate(${ev.clientX - x}px,${ev.clientY - y}px) scale(1.1)`; }; b.onpointerup = b.onpointercancel = (ev) => { b.onpointermove = b.onpointerup = b.onpointercancel = null; b.firstChild.style.transform = ''; if (!git || ev.type === 'pointercancel') return; b.dataset.git = 1; setTimeout(() => delete b.dataset.git, 60); b.style.pointerEvents = 'none'; const h = document.elementFromPoint(ev.clientX, ev.clientY), q = h && h.closest('[data-y]'); b.style.pointerEvents = ''; if (q) { hedefY = +q.dataset.y; cek(w); } }; }; b.onclick = () => { if (!b.dataset.git) cek(w); }; }
    function masaCiz() {
      const n = api.r.n, me = Math.max(0, api.seat), prev = (me + n - 1) % n, my = api.mine && G.ph === 'cek', oth = Array.from({ length: n }, (_, i) => i).filter((i) => i !== me && i !== prev);
      digerl.replaceChildren(...oth.map((i) => { const d = el('div', 'digeri'); d.style.setProperty('--c', RENK[i]); d.append(tasEl(G.at[i], ok, 'kucuk'), el('small', '', `${api.r.seats[i].name} attı`)); return d; }));
      const yuva = (t, lab, cls) => { const b = btn('okyer ' + (cls || ''), '', null); b.append(t, el('small', '', lab)); return b; };
      const sol = yuva(tasEl(G.at[prev], ok, api.r.turn.length && G.last && G.last.by === prev && G.last.at !== undefined && G.no !== no ? 'dus' : ''), `${api.r.seats[prev].name} attı`, my && G.at[prev] !== null ? 'al' : ''); sol.disabled = !my || G.at[prev] === null; kaynak(sol, 'sol');
      const des = yuva(tasEl(-1), `${G.stok} taş`, my ? 'al' : ''); des.disabled = !my; kaynak(des, 'yer');
      const gos = el('div', 'okyer'); gos.append(tasEl(G.g, null), el('small', '', 'Gösterge')); const om = el('div', 'okyer'); om.append(tasEl(okeyTasi(G.g), null, 'okeyt'), el('small', '', 'Okey'));
      const atl = yuva(tasEl(G.at[me], ok), 'Buraya at', atar() ? 'al' : ''); atl.dataset.at = 1; atl.onclick = () => { if (atar() && sec !== null) at(sec); }; orta.replaceChildren(sol, gos, om, des, atl);
      if (!yuz) { const b = yuva(tasEl(null), 'Bitir', 'bit' + (atar() ? ' al' : '')); b.firstChild.textContent = '✓'; b.dataset.bit = 1; b.onclick = () => { if (atar() && sec !== null) bit(sec); else toast('Bitirmek için 15. taşı seç ya da buraya sürükle.'); }; orta.append(b); }
      if (yuz) { masa.replaceChildren(...G.masa.map((p, i) => { const b = btn('perm' + (sec !== null && Tas.ekle(p, sec, ok) ? ' uy' : ''), '', () => { if (atar() && sec !== null) isle(sec, i); }); b.dataset.per = i; b.style.setProperty('--c', RENK[p.s]); b.append(...p.ids.map((k) => tasEl(k, ok, 'mini'))); b.setAttribute('aria-label', 'Masadaki per: ' + p.ids.map((k) => tasAd(k, ok)).join(', ')); return b; })); if (!G.masa.length) masa.append(el('p', 'soft', `Açılan perler burada görünür. Açmak için ${G.esik} gerekir.`)); }
    }
    const okeyTasi = (g) => { const o = Tas.okeyOf(g); return o.c * 13 + o.n - 1; };
    return {
      kendi: true, ek: (i, g) => `${g.cnt[i]} taş` + (yuz ? (g.ac[i] ? ' ✓' : '') : '') + (g.eller > 1 || g.total[i] ? `, ${g.total[i]}p` : ''),
      goster: (s) => { if (!s.show) return null; const d = el('div', 'goster'); s.show.melds.forEach((m) => { const p = el('div', 'perm'); p.append(...m.map((k) => tasEl(k, Tas.okeyOf(s.g), 'mini'))); d.append(p); }); return d; },
      guncelle(g) {
        G = g; ok = Tas.okeyOf(g.g); if (el0 !== g.el) { el0 = g.el; S = Array(SL).fill(null); sec = null; } if (g.hand) { esitle(g.hand); if (sec !== null && !g.hand.includes(sec)) sec = null; }
        const L = g.last; if (g.no !== no && no >= 0 && L && L.by !== api.seat && L.at !== undefined) sfx.tas(); masaCiz(); ciz(); no = g.no; const kim = api.ad(g.t);
        const ne = L ? (L.ilk ? `${api.ad(L.by)} elini ${L.by === api.seat ? 'açtın' : 'açtı'}!` : L.ac ? `${api.ad(L.by)} per ${L.by === api.seat ? 'indirdin' : 'indirdi'}.` : L.isle !== undefined ? `${api.ad(L.by)} taş ${L.by === api.seat ? 'işledin' : 'işledi'}.` : L.cek === 'sol' ? `${api.ad(L.by)} yandan ${L.by === api.seat ? 'aldın' : 'aldı'}.` : '') : '';
        api.soz(api.mine ? (g.ph === 'cek' ? 'Taş çek' : 'Taş at') : `${kim} oynuyor`, api.mine ? (g.ph === 'cek' ? 'Desteden ya da soldaki oyuncunun attığından.' : g.sol !== null && yuz ? 'Yandan aldığın taşı bu tur kullanmalısın.' : 'Taşı seçip at ya da sürükle.') : ne);
      },
    };
  };
}
EKRAN.okey = { tema: 'kum', kur: okeyEkran('okey') };
EKRAN.okey101 = { tema: 'gece', kur: okeyEkran('okey101') };
