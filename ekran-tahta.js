'use strict';
/* ================= XOX ================= */
EKRAN.xox = {
  tema: 'mor',
  kur(kok, api) {
    const SH = ['<path d="M9 9l22 22M31 9L9 31"/>', '<circle cx="20" cy="20" r="12"/>', '<path d="M20 8l12 22H8z"/>', '<path d="M9 9h22v22H9z"/>'], b = el('div', 'xox'); kok.append(b); let S = 0, C = [], prev = [];
    return {
      ek: (i) => svgEl(SH[i], RENK[i]),
      guncelle(g) {
        if (S !== g.S) { S = g.S; b.style.setProperty('--s', S); prev = Array(S * S).fill(-1); C = prev.map((_, c) => { const k = btn('', '', () => { if (api.mine && k.dataset.v === '-1') api.act({ c }); }); return k; }); b.replaceChildren(...C); }
        g.b.forEach((v, c) => { const k = C[c]; if (v !== prev[c]) { k.innerHTML = v < 0 ? '' : svg('0 0 40 40', SH[v]); if (v >= 0) { k.style.setProperty('--c', RENK[v]); if (c === g.last) sfx.tas(); } prev[c] = v; } k.dataset.v = v; k.classList.toggle('son', c === g.last); k.classList.toggle('kz', !!g.line && g.line.includes(c)); k.setAttribute('aria-label', `${(c / S | 0) + 1}. sıra ${c % S + 1}. sütun, ${v < 0 ? 'boş' : api.ad(v)}`); });
        b.classList.toggle('acik', api.mine); return [api.r.phase === 'over' ? 'Oyun bitti' : api.mine ? 'Sıra sende' : `${api.ad(api.r.turn[0] ?? 0)} oynuyor`, `${g.K} taşı yan yana diz.`];
      },
    };
  },
};
const svgEl = (inner, c) => { const s = el('span', 'mini'); s.style.color = c; s.innerHTML = svg('0 0 40 40', inner); return s; };

/* ================= MANGALA ================= */
EKRAN.mangala = {
  tema: 'ahsap',
  kur(kok, api) {
    const m = el('div', 'mangala'); kok.append(m); const ben = Math.max(0, api.seat), P = []; let no = -1, seq = 0, busy = false, G = null;
    const TC = ['#ffd23f', '#ff7a59', '#6cc4ff', '#8fe388', '#f5f0e6', '#d9a3ff'];
    const kuyu = (i, cls) => { const b = btn('kuyu ' + cls, '', () => { if (api.mine && !busy && i >= ben * 7 && i < ben * 7 + 6 && G.b[i]) api.act({ pit: i - ben * 7 }); }); b.append(el('i'), el('b')); P[i] = b; return b; };
    const r = 1 - ben; m.append(kuyu(r * 7 + 6, 'haz sol')); for (let k = 5; k >= 0; k--) m.append(kuyu(r * 7 + k, 'ust')); m.append(kuyu(ben * 7 + 6, 'haz sag')); for (let k = 0; k < 6; k++) m.append(kuyu(ben * 7 + k, 'alt'));
    const ciz = (b) => b.forEach((n, i) => { const k = P[i], t = k.firstChild; k.lastChild.textContent = n; while (t.childElementCount > n) t.lastChild.remove(); while (t.childElementCount < n) { const q = t.childElementCount, s = el('s'), a = q * 2.4 + i, d = i % 7 === 6 ? 1 : Math.min(1, Math.sqrt(q) / 3.2); s.style.cssText = `left:${50 + Math.cos(a) * 30 * d}%;top:${i % 7 === 6 ? 8 + (q * 37 % 84) : 50 + Math.sin(a) * 34 * d}%;background:${TC[(q * 5 + i) % 6]}`; t.append(s); } k.setAttribute('aria-label', `${i % 7 === 6 ? 'Hazine' : 'Kuyu'}, ${n} taş`); });
    async function oynat(g) {
      const id = ++seq, l = g.last, b = l.before.slice(); busy = true; b[l.from] = 0; ciz(b); P[l.from].classList.add('al');
      for (const [k, i] of l.path.entries()) { b[i]++; ciz(b); P[i].classList.remove('vur'); void P[i].offsetWidth; P[i].classList.add('vur'); sfx.tik(k % 12); await wait(250); if (id !== seq) return; }
      if (l.cap) { l.cap.forEach((i) => P[i].classList.add('kap')); sfx.para(); await wait(600); if (id !== seq) return; } P.forEach((p) => p.classList.remove('al', 'kap')); busy = false; son();
    }
    const son = () => { const g = G; ciz(g.b); P.forEach((p, i) => { p.classList.toggle('oyna', api.mine && i >= ben * 7 && i < ben * 7 + 6 && g.b[i] > 0); p.disabled = false; }); const l = g.last; api.soz(api.r.phase === 'over' ? 'Oyun bitti' : api.mine ? (l && l.by === ben && l.again ? 'Bir daha oyna' : 'Sıra sende') : `${api.ad(1 - ben)} oynuyor`, l && l.got ? `${api.ad(l.by)} ${l.got} taş topladı.` : api.mine ? 'Alttaki kuyulardan birini seç.' : ''); };
    return { kendi: true, ek: (i, g) => `${g.b[i * 7 + 6]} taş`, bitir() { seq++; }, guncelle(g) { G = g; if (no >= 0 && g.no === no + 1 && !calm && !document.hidden) { no = g.no; P.forEach((p) => p.classList.remove('oyna')); oynat(g); } else if (g.no !== no || !busy) { no = g.no; seq++; busy = false; son(); } } };
  },
};

/* ================= 8x8 tahta (satranç ve dama) ================= */
const TAS = { // özgün sade silüetler, 45 birimlik kare
  1: '<circle cx="22.5" cy="14" r="5.5"/><path d="M17 20h11l-2 3c1 6 3 9 6 12H13c3-3 5-6 6-12z"/>',
  2: '<path d="M14 35c0-8 8-10 7-16l-7 4-3-4c3-6 7-10 13-12l1-4 4 5c7 4 8 14 6 27z"/><circle cx="22" cy="13" r="1.4" class="g"/>',
  3: '<circle cx="22.5" cy="7.5" r="2.5"/><path d="M22.5 10c7 5 8 11 4 16h-8c-4-5-3-11 4-16zM17 28h11l3 7H14z"/><path d="M22.5 14v7M19.5 17.5h6" class="c"/>',
  4: '<path d="M12 8h5v4h3.500V8h4v4H28V8h5v8l-4 3v11l3 5H13l3-5V19l-4-3z"/>',
  5: '<path d="M9 13l6 9 2-12 5.500 11L28 10l2 12 6-9-4 18 1 4H12l1-4z"/><circle cx="9" cy="12" r="2.200"/><circle cx="17" cy="9" r="2.200"/><circle cx="28" cy="9" r="2.200"/><circle cx="36" cy="12" r="2.200"/>',
  6: '<path d="M20.800 4h3.400v3.500h3.500v3.400h-3.500V15h-3.400v-4.100h-3.500V7.500h3.500z"/><path d="M22.500 16c4-5 13-4 13 3 0 5-4 7-4 12l1 4h-20l1-4c0-5-4-7-4-12 0-7 9-8 13-3z"/>',
};
const tasSvg = (p) => svg('0 0 45 45', TAS[p & 7] + '<path d="M11 36h23v4H11z"/>', p >> 3 ? 'siyah' : 'beyaz');
function tahta8(kok, api, o) {
  const b = el('div', 'tahta8 ' + o.cls), kat = el('div', 'taslar'), C = []; kok.append(b); let sec = [], G = null, M = new Map(), no = -1, seq = 0, busy = false, ters = false;
  for (let i = 0; i < 64; i++) { const k = btn((i + (i >> 3)) % 2 ? 'koyu' : 'acik', '', () => tikla(i)); C[i] = k; b.append(k); } b.append(kat);
  const yer = (e, i) => { const x = ters ? 7 - (i & 7) : i & 7, y = ters ? 7 - (i >> 3) : i >> 3; e.style.transform = `translate(${x * 100}%,${y * 100}%)`; };
  const yap = (p, i) => { const e = el('div', 'tas'); e.innerHTML = o.ciz(p); e.dataset.p = p; yer(e, i); kat.append(e); return e; };
  function esitle(bd) { for (let i = 0; i < 64; i++) { const e = M.get(i), p = bd[i]; if (e && (!p || +e.dataset.p !== p)) { e.remove(); M.delete(i); } if (p && !M.has(i)) M.set(i, yap(p, i)); } }
  const yollar = () => (G && G.legal && !busy && api.mine ? G.legal.map(o.yol) : []);
  function boya() {
    const Y = yollar(), U = Y.filter((y) => sec.every((s, k) => y[k] === s)), lst = G.last ? o.yol(G.last) : [];
    C.forEach((k, i) => { k.className = ((i + (i >> 3)) % 2 ? 'koyu' : 'acik') + (sec.includes(i) ? ' sec' : '') + (sec.length && U.some((y) => y[sec.length] === i) ? (G.b[i] ? ' hedef dolu' : ' hedef') : '') + (!sec.length && Y.some((y) => y[0] === i) && o.zorunlu && o.zorunlu(G) ? ' mec' : '') + (lst.includes(i) ? ' son' : '') + (o.tehlike && o.tehlike(G, i) ? ' sah' : ''); k.setAttribute('aria-label', 'abcdefgh'[i & 7] + (8 - (i >> 3)) + ' ' + (o.ad(G.b[i]) || 'boş')); });
  }
  function tikla(i) {
    const Y = yollar(); if (!Y.length) return; const n = [...sec, i], U = Y.filter((y) => n.every((s, k) => y[k] === s));
    if (sec.length && U.length) { sec = n; if (U.every((y) => y.length === n.length)) { const t = sec; sec = []; o.gonder(t, G, api); } } else sec = Y.some((y) => y[0] === i) && sec[0] !== i ? [i] : []; boya();
  }
  async function oynat(g) {
    const id = ++seq; busy = true; sec = []; boya(); const y = o.yol(g.last), e = M.get(y[0]); if (e) {
      M.delete(y[0]); e.classList.add('git'); const cp = g.last.cp || [];
      for (let k = 1; k < y.length; k++) { yer(e, y[k]); await wait(230); if (id !== seq) return; sfx.tas(); const c = cp[k - 1] ?? (cp.length ? null : y[k]); if (c !== null && M.has(c)) { const r = e.getBoundingClientRect(); fx.kivilcim(r.left + r.width / 2, r.top + r.height / 2, '#fff'); M.get(c).remove(); M.delete(c); } }
      e.classList.remove('git'); M.set(y[y.length - 1], e);
    } busy = false; esitle(g.b); boya(); o.sonra && o.sonra(g);
  }
  return {
    guncelle(g) { const t = o.ters(g); if (t !== ters) { ters = t; b.classList.toggle('ters', t); kat.replaceChildren(); M.clear(); } G = g; if (no >= 0 && g.no === no + 1 && g.last && !calm && !document.hidden) { no = g.no; oynat(g); } else if (g.no !== no || !busy) { no = g.no; seq++; busy = false; sec = []; esitle(g.b); boya(); o.sonra && o.sonra(g); } },
    bitir() { seq++; },
  };
}
EKRAN.satranc = {
  tema: 'gece',
  kur(kok, api) {
    const AD = ['', 'piyon', 'at', 'fil', 'kale', 'vezir', 'şah'], ren = (g, i) => (i === g.w ? 0 : 1), al = [el('div', 'alinan'), el('div', 'alinan')]; kok.append(al[0]);
    const T = tahta8(kok, api, { cls: 'satranc', ciz: tasSvg, yol: (m) => [m[0], m[1]], ters: (g) => api.seat >= 0 && ren(g, api.seat) === 1, ad: (p) => p && `${p >> 3 ? 'siyah' : 'beyaz'} ${AD[p & 7]}`, tehlike: (g, i) => g.check && g.b[i] === 6 + g.t * 8,
      gonder([f, t], g, a) { const p = g.legal.filter((m) => m[0] === f && m[1] === t); if (p.length > 1) sor('Piyon neye dönüşsün?', [5, 4, 3, 2].map((q) => [q, AD[q], 'tasli', tasSvg(q + g.t * 8)]), (q) => a.act({ m: [f, t, q] })); else a.act({ m: [f, t, 0] }); } }); kok.append(al[1]);
    return { kendi: true, bitir: T.bitir, ek: (i, g) => (ren(g, i) ? 'Siyah' : 'Beyaz'), guncelle(g) {
      T.guncelle(g); const me = api.seat >= 0 ? ren(g, api.seat) : 0; [0, 1].forEach((k) => { const c = k ? 1 - me : me; al[k].innerHTML = g.cap.filter((p) => p >> 3 === c).sort((a, b) => b - a).map(tasSvg).join(''); });
      api.soz(api.r.phase === 'over' ? 'Oyun bitti' : api.mine ? 'Sıra sende' : `${api.ad(1 - Math.max(0, api.seat))} düşünüyor`, g.check ? 'Şah!' : api.mine ? 'Taşına, sonra gideceği kareye dokun.' : '');
    } };
  },
};
EKRAN.dama = {
  tema: 'ahsap',
  kur(kok, api) {
    const T = tahta8(kok, api, { cls: 'dama', ciz: (p) => svg('0 0 45 45', `<circle cx="22.5" cy="24.500" r="16" fill="#0005"/><circle cx="22.500" cy="22" r="16" fill="${p > 0 ? RENK[0] : RENK[1]}" stroke="#fff" stroke-width="1.500"/><circle cx="22.500" cy="22" r="11" fill="none" stroke="#ffffff80" stroke-width="2"/>${Math.abs(p) === 2 ? '<path d="M13 29V17l5 5 4.500-8 4.500 8 5-5v12z" fill="#ffd23f" stroke="#6b4a00"/>' : ''}`), yol: (m) => m.path, ters: () => api.seat === 1, ad: (p) => p && (p > 0 ? 'mavi' : 'kırmızı') + (Math.abs(p) === 2 ? ' dama' : ' taş'), zorunlu: (g) => g.legal.length && g.legal[0].cp.length, gonder: (y, g, a) => a.act({ path: y }) });
    return { kendi: true, bitir: T.bitir, ek: (i, g) => `${g.b.filter((p) => (i ? p < 0 : p > 0)).length} taş`, guncelle(g) { T.guncelle(g); api.soz(api.r.phase === 'over' ? 'Oyun bitti' : api.mine ? 'Sıra sende' : `${api.ad(1 - Math.max(0, api.seat))} düşünüyor`, api.mine && g.legal.length && g.legal[0].cp.length ? 'Yeme zorunlu: sarı çerçeveli taşı oyna.' : api.mine ? 'Taşına, sonra gideceği kareye dokun.' : ''); } };
  },
};

/* ================= OKÇU ================= */
EKRAN.okcu = {
  tema: 'gok',
  kur(kok, api) {
    const cv = el('canvas', 'okcu'), g = cv.getContext('2d'), ip = el('p', 'soft orta', 'Geriye doğru çek, bırakınca ok fırlar.'); kok.append(cv, ip);
    let V = null, W = 0, H = 0, k = 1, dpr = 1, raf = 0, no = -1, ucus = null, cek = null, yazi = [], sapla = [], sars = null, t0 = 0, sonAtis = null; const bulut = [[120, .9, 1], [480, .78, .7], [820, .86, .85]];
    const yer = (x) => { const T = V.T; return T[0] + T[1] * Math.sin(x / T[2] + T[3]) + T[4] * Math.sin(x / T[5] + T[6]); }, X = (x) => x * k, Y = (y) => H - y * k;
    function boyut() { const w = kok.clientWidth; if (!w) return; const h = Math.min(w * (w > 600 ? .62 : 1.35), innerHeight - cv.getBoundingClientRect().top - scrollY - 62); W = w; H = Math.max(260, h); k = W / 1000; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; }
    const ro = new ResizeObserver(() => { boyut(); iste(); }); ro.observe(kok);
    const dur = (x0, y0, a, p, w, t) => { const v = V.K.vmax * p / 100, r = a * Math.PI / 180; return [x0 + v * Math.cos(r) * t + w * t * t / 2, y0 + v * Math.sin(r) * t - V.K.g * t * t / 2, Math.atan2(v * Math.sin(r) - V.K.g * t, v * Math.cos(r) + w * t)]; };
    function ok(x, y, a, c = '#3b2412') { g.save(); g.translate(X(x), Y(y)); g.rotate(-a); const L = Math.max(16, 42 * k); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, 0); g.stroke(); g.fillStyle = '#e8eef5'; g.beginPath(); g.moveTo(5, 0); g.lineTo(-4, -3.5); g.lineTo(-4, 3.5); g.fill(); g.strokeStyle = '#ff4a4f'; g.beginPath(); g.moveTo(-L, 0); g.lineTo(-L - 4, -4); g.moveTo(-L, 0); g.lineTo(-L - 4, 4); g.stroke(); g.restore(); }
    function adam(p, i, acik, aci, guc) {
      const ol = p.hp <= 0, sx = sars && sars.i === i ? Math.sin(performance.now() / 22) * 4 * Math.max(0, 1 - (performance.now() - sars.t) / 500) : 0; g.save(); g.translate(X(p.x) + sx, Y(p.y)); g.scale(k, -k); if (ol) g.rotate(-Math.PI / 2.1);
      g.lineCap = 'round'; g.strokeStyle = ol ? '#5c6470' : '#18202c'; g.lineWidth = 8; const yon = aci === undefined ? (p.x < 500 ? 1 : -1) : Math.cos(aci) >= 0 ? 1 : -1; g.beginPath(); g.moveTo(-13, 0); g.lineTo(0, 34); g.lineTo(13, 0); g.moveTo(0, 34); g.lineTo(0, 70); g.stroke();
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(0, 82, 12, 0, 7); g.fill(); g.strokeStyle = RENK[i]; g.lineWidth = 6; g.beginPath(); g.moveTo(-11, 85); g.lineTo(11, 85); g.moveTo(-11 * yon, 85); g.lineTo(-24 * yon, 79); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 44); g.lineTo(0, 62); g.stroke();
      if (!ol) { const a = aci ?? (yon > 0 ? .15 : Math.PI - .15); g.translate(0, 62); g.rotate(a); g.strokeStyle = '#18202c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(24, 0); g.stroke(); const c = -(guc || 0) * .2; g.strokeStyle = '#8a4f21'; g.lineWidth = 5; g.beginPath(); g.arc(4, 0, 24, -1.15, 1.15); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(14, 22); g.lineTo(14 + c - 4, 0); g.lineTo(14, -22); g.stroke(); if (acik) { g.strokeStyle = '#3b2412'; g.lineWidth = 3; g.beginPath(); g.moveTo(10 + c, 0); g.lineTo(44 + c, 0); g.stroke(); } }
      g.restore();
      const bw = Math.max(40, 70 * k), bx = Math.min(W - bw - 4, Math.max(4, X(p.x) - bw / 2)), by = Y(p.y + 112); if (!ol) { g.fillStyle = '#0008'; g.fillRect(bx - 2, by - 2, bw + 4, 9); g.fillStyle = p.hp > 50 ? '#4fe08a' : p.hp > 25 ? '#ffd23f' : '#ff5b5f'; g.fillRect(bx, by, bw * p.hp / 100, 5); }
      g.font = '700 12px system-ui'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#0b2b4acc'; g.fillStyle = '#fff'; const ad = i === api.seat ? 'Sen' : api.r.seats[i].name, tx = Math.min(W - 34, Math.max(34, X(p.x))); g.strokeText(ad, tx, by - 6); g.fillText(ad, tx, by - 6);
    }
    function ciz(now) {
      raf = 0; if (!V || !W) return; let devam = false; const t = now / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#57b4f2'); s.addColorStop(.7, '#c9ecff'); s.addColorStop(1, '#ffe9c2'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(W * .82, H * .14, 24, 0, 7); g.fill();
      g.fillStyle = '#ffffffd9'; for (const [x, y, q] of bulut) { const cx = ((x + t * (V.wind || 6) * .25) % 1200 + 1200) % 1200 - 100, cy = H * (1 - y); for (const [a, b, r] of [[0, 0, 22], [22, 5, 16], [-22, 6, 15]]) { g.beginPath(); g.arc(X(cx) + a * q, cy + b * q, r * q, 0, 7); g.fill(); } }
      g.fillStyle = '#8fbf9f'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= 1000; x += 20) g.lineTo(X(x), Y(270 + 60 * Math.sin(x / 130 + 1) + 30 * Math.sin(x / 47))); g.lineTo(W, H); g.fill();
      g.fillStyle = '#3f8f4f'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= 1000; x += 10) g.lineTo(X(x), Y(yer(x))); g.lineTo(W, H); g.fill(); g.strokeStyle = '#7fd06b'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= 1000; x += 10) g.lineTo(X(x), Y(yer(x))); g.stroke();
      for (const a of sapla) ok(...a);
      const P = ucus ? ucus.l.pos : V.p, sira = V.t; let aci, guc; if (cek && cek.p > 4) { aci = cek.a * Math.PI / 180; guc = cek.p; }
      P.forEach((p, i) => { const at = ucus ? ucus.l.by === i : api.r.phase === 'game' && sira === i; adam(p, i, at && !ucus, at ? (ucus ? ucus.l.a * Math.PI / 180 : i === api.seat ? aci : undefined) : undefined, at && i === api.seat ? guc : 0); });
      if (!ucus && api.r.phase === 'game' && V.p[sira]) { const p = V.p[sira], y = Y(p.y + 150) + Math.sin(t * 4) * 4; g.fillStyle = RENK[sira]; g.beginPath(); g.moveTo(X(p.x) - 8, y - 10); g.lineTo(X(p.x) + 8, y - 10); g.lineTo(X(p.x), y); g.fill(); devam = !document.hidden; }
      if (cek && cek.p > 4) { const me = V.p[api.seat]; g.fillStyle = '#fff'; for (let q = .05; q < .55; q += .05) { const [x, y] = dur(me.x, me.y + V.K.arm, cek.a, cek.p, V.wind, q); g.globalAlpha = 1 - q * 1.5; g.beginPath(); g.arc(X(x), Y(y), 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#ffffffb0'; g.setLineDash([5, 5]); g.lineWidth = 2; g.beginPath(); g.moveTo(cek.x0, cek.y0); g.lineTo(cek.x, cek.y); g.stroke(); g.setLineDash([]); }
      if (ucus) { const q = (now - t0) / 1000, l = ucus.l, o = l.pos[l.by]; if (q < l.t) { for (let z = 0; z < 8; z++) { const [x, y] = dur(o.x, o.y + V.K.arm, l.a, l.p, l.wind, Math.max(0, q - z * .02)); g.fillStyle = `rgba(255,255,255,${.5 - z * .06})`; g.beginPath(); g.arc(X(x), Y(y), 2, 0, 7); g.fill(); } ok(...dur(o.x, o.y + V.K.arm, l.a, l.p, l.wind, q)); } else if (!ucus.vurdu) { ucus.vurdu = true; carp(l); } devam = true; }
      yazi = yazi.filter((y) => now - y.t < 1500); for (const y of yazi) { const q = (now - y.t) / 1500; g.globalAlpha = 1 - q; g.font = `900 ${y.b}px system-ui`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#5a0a14'; g.fillStyle = y.c; g.strokeText(y.s, y.x, y.y - q * 46); g.fillText(y.s, y.x, y.y - q * 46); g.globalAlpha = 1; devam = true; }
      if (devam) iste();
    }
    const iste = () => { if (!raf) raf = requestAnimationFrame(ciz); };
    function carp(l) {
      const now = performance.now(), r = cv.getBoundingClientRect(); if (l.hit !== null) { sfx.sap(); sars = { i: l.hit, t: now }; const x = Math.min(W - 60, Math.max(60, X(l.x))); yazi.push({ s: `${l.part[0].toLocaleUpperCase('tr') + l.part.slice(1)}! -${l.dmg}`, x, y: Y(l.y) - 26, t: now, c: l.part === 'kafa' ? '#ffd23f' : '#fff', b: l.part === 'kafa' ? 26 : 21 }); fx.kivilcim(r.left + X(l.x), r.top + Y(l.y), '#ff4a4f', 22); if (navigator.vibrate && l.hit === api.seat && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(120); } else if (l.x > -50 && l.x < 1050) { sfx.tas(); const o = l.pos[l.by]; sapla.push(dur(o.x, o.y + V.K.arm, l.a, l.p, l.wind, l.t)); if (sapla.length > 12) sapla.shift(); fx.kivilcim(r.left + X(l.x), r.top + Y(l.y), '#8a6a3f', 8); } else yazi.push({ s: 'Dışarı!', x: W / 2, y: H / 3, t: now, c: '#fff', b: 20 });
      setTimeout(() => { if (ucus && ucus.l === l) { ucus = null; durum(); iste(); } }, 900);
    }
    const nis = (e) => { const r = cv.getBoundingClientRect(); cek.x = e.clientX - r.left; cek.y = e.clientY - r.top; const dx = cek.x0 - cek.x, dy = cek.y - cek.y0; cek.p = Math.min(100, Math.hypot(dx, dy) / Math.min(190, W * .42) * 100); cek.a = Math.atan2(dy, dx) * 180 / Math.PI; api.soz(`Açı ${Math.round(Math.abs(cek.a) > 90 ? 180 - Math.abs(cek.a) : cek.a)}°, güç ${Math.round(cek.p)}`, cek.p < 10 ? 'Daha fazla çek.' : sonAtis ? `Önceki atışın: ${sonAtis}` : 'Bırakınca ok fırlar.'); iste(); };
    cv.addEventListener('pointerdown', (e) => { if (!api.mine || ucus || e.button) return; cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(); cek = { x0: e.clientX - r.left, y0: e.clientY - r.top, p: 0, a: 0 }; nis(e); });
    cv.addEventListener('pointermove', (e) => { if (cek) nis(e); });
    cv.addEventListener('pointerup', (e) => { if (!cek) return; nis(e); const c = cek; cek = null; if (c.p >= 10 && api.mine) { sonAtis = `açı ${Math.round(Math.abs(c.a) > 90 ? 180 - Math.abs(c.a) : c.a)}°, güç ${Math.round(c.p)}`; sfx.yay(); api.act({ a: c.a, p: c.p }); } else durum(); iste(); });
    cv.addEventListener('pointercancel', () => { cek = null; durum(); iste(); });
    const durum = () => { const w = V.wind, r = w ? `Rüzgâr ${w > 0 ? '→' : '←'} ${Math.abs(w)}` : ''; api.soz(api.r.phase === 'over' ? 'Oyun bitti' : api.mine ? 'Sıra sende' : `${api.ad(V.t)} nişan alıyor`, r); };
    return { kendi: true, ek: (i, v) => { const h = (ucus ? ucus.l.pos : v.p)[i].hp; return h ? `${h} can` : 'elendi'; }, bitir() { ro.disconnect(); if (raf) cancelAnimationFrame(raf); raf = -1; }, guncelle(v) { const yeni = no >= 0 && v.no === no + 1 && v.last && !calm && !document.hidden; V = v; no = v.no; if (!W) boyut(); if (yeni) { ucus = { l: v.last }; t0 = performance.now(); if (v.last.by !== api.seat) sfx.yay(); api.soz(`${api.ad(v.last.by)} atış yaptı`, ''); } else if (!ucus && !cek) durum(); iste(); } };
  },
};
