'use strict';
/* ================= TAPU ================= */
const GRUP = ['#8d6248', '#57bfe8', '#d457a6', '#f28a2b', '#e0383e', '#f2c928', '#2fa65a', '#3556c9', '#5f6b7a', '#8fa3b5'];
const TIK = { basla: '<path d="M6 14h14M14 8l6 6-6 6" />', 'Fırsat': '<path d="M10 10a4 4 0 1 1 5 4c-1 .6-1 1-1 3M14 21v.1"/>', 'Kader': '<path d="M6 11h16v11H6zM6 15h16M9 11V7h10v4"/>', vergi: '<path d="M12 5v17c5 0 8-3 8-7M8 13l9-4M8 17l9-4"/>', ulasim: '<path d="M7 7h14v12H7zM7 14h14M10 22v-3M18 22v-3"/>', kurum: '<path d="M15 5l-6 10h5l-1 8 6-11h-5z"/>', hapis: '<path d="M7 6v16M12 6v16M17 6v16M22 6v16M5 6h19M5 22h19"/>', mola: '<path d="M9 8h10l-2 6 2 8H9l2-8zM6 22h16"/>', git: '<path d="M8 20c0-8 4-11 11-11M15 5l5 4-5 5"/>' };
const PR = (n) => '₺' + n;
EKRAN.tapu = {
  tema: 'kum',
  kur(kok, api) {
    let G = null, no = -1, seq = 0, busy = false, secili = null, pos = [], acikPencere = null, sonTeklif = '';
    const b = el('div', 'tapu'), orta = el('div', 'tapuorta'), zk = el('div', 'zarlar'), bilgi = el('div', 'tbilgi'), log = el('div', 'tlog'), isl = el('div', 'islem'), mal = el('div', 'mallar'); orta.append(zk, bilgi, log); kok.append(b, isl, mal);
    const zar = [0, 1].map(() => { const z = el('div', 'zar'), k = el('div', 'kup'); for (let f = 1; f <= 6; f++) { const y = el('div', 'yuz y' + f); for (let q = 0; q < f; q++) y.append(el('i')); k.append(y); } z.append(k); zk.append(z); return k; });
    const DON = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] }; let tur = [0, 0];
    const C = [], tok = []; const hucre = (i) => (i <= 10 ? [11, 11 - i] : i <= 20 ? [21 - i, 1] : i <= 30 ? [1, i - 19] : [i - 29, 11]); // satır, sütun
    const KOSE = [
      '<small>Her geçişte ₺200 al</small><b>BAŞLA</b><svg viewBox="0 0 60 24" class="ok"><path d="M58 12H14M24 2 12 12l12 10" /></svg>',
      '<div class="hapisk"><span></span><b>NEZARET</b></div><small class="ziyaret">Sadece ziyaret</small>',
      '<svg viewBox="0 0 28 28" class="tik"><path d="M7 11h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM20 13h2a2 2 0 0 1 0 5h-2.500M10 8c0-2 2-2 2-4M15 8c0-2 2-2 2-4"/></svg><b>ÇAY MOLASI</b>',
      '<svg viewBox="0 0 28 28" class="tik"><path d="M9 6h10l-2 5H11zM14 11v4M8 23c0-4 3-7 6-7s6 3 6 7z"/></svg><b>NEZARETE GİT</b>'];
    function kur() {
      G.kare.forEach((k, i) => {
        const [r, c] = hucre(i), yan = i % 10 === 0 ? 'kose k' + i / 10 : i < 10 ? 'alt' : i < 20 ? 'sol' : i < 30 ? 'ust' : 'sag';
        const h = btn('hucre ' + yan + (k.t === 'sehir' ? '' : ' ozel'), '', () => detay(i)); h.style.gridArea = `${r}/${c}`; h.setAttribute('aria-label', k.ad); const ic = el('div', 'ic');
        if (i % 10 === 0) ic.innerHTML = KOSE[i / 10];
        else if (k.t === 'sehir') { const bd = el('div', 'band'); bd.style.background = GRUP[k.g]; bd.append(el('em', 'evler')); const ad = el('span', 'ad', k.ad.toLocaleUpperCase('tr')); ad.style.fontSize = Math.min(.86, 5.4 / k.ad.length) + 'em'; ic.append(bd, ad, el('span', 'fiyat', PR(k.f))); } // uzun ad bölünmesin, küçülsün
        else { ic.append(el('span', 'ad', k.ad.toLocaleUpperCase('tr'))); ic.insertAdjacentHTML('beforeend', svg('0 0 28 28', TIK[k.t === 'kart' ? k.ad : k.t], 'tik ' + (k.ad === 'Fırsat' ? 'turuncu' : k.ad === 'Kader' ? 'mavi' : ''))); ic.append(el('span', 'fiyat', k.f ? PR(k.f) : k.v ? `${PR(k.v)} öde` : '')); }
        h.append(ic); C[i] = h; b.append(h);
      });
      const deste = (cls, ad) => { const d = el('div', 'tdeste ' + cls); d.append(el('b', '', '?'), el('small', '', ad)); return d; };
      dF = deste('firsat', 'FIRSAT'); dK = deste('kader', 'KADER'); orta.insertBefore(el('div', 'tlogo', 'TAPU'), bilgi); orta.append(dF, dK); b.append(orta);
      G.p.forEach((p, i) => { const t = el('div', 'piyon'); t.style.setProperty('--c', RENK[i]); t.textContent = api.r.seats[i].name.split(' ').pop()[0].toLocaleUpperCase('tr'); tok[i] = t; b.append(t); pos[i] = p.pos; });
    }
    let dF = null, dK = null;
    const mrk = (i) => { const [r, c] = hucre(i), f = (q) => (q === 1 ? .75 : q === 11 ? 11.25 : q) / 12; return [f(c), f(r)]; };
    // Nezarettekiler kafesin içinde, ziyaretçiler köşenin dış şeridinde durur
    function koy(i, p) {
      pos[i] = p; const ic = p === 10 && G.p[i].hapis > 0 && !tok[i].classList.contains('yuru'); let [x, y] = mrk(p); if (p === 10) { x = ic ? 1 / 12 : .24 / 12; y = ic ? 11 / 12 : 11.5 / 12; }
      const ay = pos.map((q, j) => j).filter((j) => pos[j] === p && !G.p[j].out && (p !== 10 || (G.p[j].hapis > 0) === ic)), k = ay.indexOf(i), n = ay.length, a = n > 1 ? k / n * 6.28 : 0, rr = n > 1 ? 1.7 : 0;
      tok[i].style.left = x * 100 + Math.cos(a) * rr + '%'; tok[i].style.top = y * 100 + Math.sin(a) * rr + '%'; tok[i].classList.toggle('icerde', ic);
    }
    function zarGoster(z, anim) { zar.forEach((k, i) => { const [x, y] = DON[z[i]]; if (anim) tur[i] += 2; k.style.transition = anim && !calm ? `transform ${1 + i * .15}s cubic-bezier(.2,.7,.2,1)` : 'none'; k.style.transform = `rotateX(${x + tur[i] * 360}deg) rotateY(${y + tur[i] * 360 * (i ? -1 : 1)}deg)`; }); }
    function kartGoster(d, x) { const k = el('div', 'tkart ' + (d === 'Fırsat' ? 'firsat' : 'kader')); k.append(el('b', '', d.toLocaleUpperCase('tr')), el('p', '', x)); bilgi.replaceChildren(k); const q = d === 'Fırsat' ? dF : dK; if (q) { q.classList.remove('cek'); void q.offsetWidth; q.classList.add('cek'); } }
    async function oynat(g) {
      const id = ++seq, l = g.last, i = l.by; busy = true; isl.replaceChildren(); kapat(); b.classList.add('salla'); zk.classList.remove('bos'); sfx.zar(); zarGoster(l.zar, true); bilgi.replaceChildren(); await wait(1250); b.classList.remove('salla'); if (id !== seq) return; tok[i].classList.add('yuru');
      const ilk = l.yol[0]; if (ilk !== undefined) { let p = l.from; const n = (ilk - p + 40) % 40; for (let q = 0; q < n; q++) { p = (p + 1) % 40; koy(i, p); sfx.tik(q % 12); await wait(160); if (id !== seq) return; } }
      if (l.kart) { kartGoster(l.kart.d, l.kart.x); await wait(1500); if (id !== seq) return; } if (l.yol.length > 1 || l.jail) { koy(i, g.p[i].pos); sfx.tas(); await wait(500); if (id !== seq) return; }
      tok[i].classList.remove('yuru'); if (l.kira && (l.kira.to === api.seat || i === api.seat)) { sfx.para(); const r = tok[i].getBoundingClientRect(); fx.kivilcim(r.left + 10, r.top + 10, '#ffd23f', 18); } busy = false; ciz();
    }
    function ciz() {
      const g = G; g.p.forEach((p, i) => { if (pos[i] !== p.pos || !tok[i].style.left) koy(i, p.pos); tok[i].hidden = p.out; }); g.p.forEach((p, i) => koy(i, p.pos)); if (g.zar) zarGoster(g.zar, false); zk.classList.toggle('bos', !g.zar);
      C.forEach((h, i) => { const o = g.own[i]; h.style.setProperty('--o', o >= 0 ? RENK[o] : 'transparent'); h.classList.toggle('sahip', o >= 0); h.classList.toggle('ipotek', g.ip[i]); h.classList.toggle('burada', g.p[g.t].pos === i); const e = h.querySelector('.evler'); if (!e) return; e.className = 'evler' + (g.ev[i] === 5 ? ' otel' : ''); e.replaceChildren(...Array.from({ length: g.ev[i] === 5 ? 1 : g.ev[i] }, () => el('i'))); });
      log.replaceChildren(...g.log.slice(-3).map((x) => { const p = el('p'); const a = el('b', '', api.ad(x.s)); a.style.color = RENK[x.s]; p.append(a, ' ' + x.x); return p; })); const k = g.kare[g.p[g.t].pos];
      if (!g.last || !g.last.kart || g.last.n !== g.no) { bilgi.replaceChildren(); if (g.acik) { const a = g.acik, d = el('div', 'tacik'); d.append(el('small', '', 'Açık artırma'), el('b', '', g.kare[a.i].ad), el('span', '', a.by >= 0 ? `${PR(a.fiyat)} · ${api.ad(a.by)}` : `Açılış ${PR(a.fiyat + 10)}`)); bilgi.append(d); } else { const d = el('div', 'tacik'); d.append(el('small', '', `${g.tur + 1}. tur${g.lim && g.lim < 150 ? ' / ' + g.lim : ''}`), el('b', '', k.ad)); if (k.f && g.own[g.p[g.t].pos] < 0) d.append(el('span', '', PR(k.f))); bilgi.append(d); } }
      islemler(); mallar(); soz(); teklifBak();
    }
    function soz() {
      const g = G, my = api.mine, w = api.r.turn[0] ?? g.t, kim = api.ad(w); if (api.r.phase === 'over') return api.soz('Oyun bitti', '');
      if (g.teklif) return api.soz(my ? 'Sana teklif var' : `${kim} teklifi düşünüyor`, `${api.ad(g.teklif.from)} takas öneriyor.`); if (g.acik) return api.soz(my ? 'Artırıyor musun?' : `${kim} düşünüyor`, `${g.kare[g.acik.i].ad}: ${g.acik.by < 0 ? 'açılış ' + PR(g.acik.fiyat + 10) : PR(g.acik.fiyat)}`);
      if (g.borc) return api.soz(my ? `${PR(g.borc.m)} borcun var` : `${kim} para arıyor`, my ? 'Ev sat, ipotek et ya da takas yap.' : g.borc.why); const hp = g.p[g.t].hapis; if (g.ph === 'zar' && hp) return api.soz(my ? 'Nezarettesin' : `${kim} nezarette`, `${hp}. deneme / 3. Çift atarsa çıkar${hp === 3 ? ', atamazsa ₺50 ödeyip çıkar' : ''}. Kefalet ₺50.`);
      api.soz(my ? { zar: 'Zar at', al: 'Satın alıyor musun?', bitir: 'Turunu tamamla' }[g.ph] : `${kim} oynuyor`, my && g.ph === 'bitir' ? 'Ev kurmak için kendi tapuna dokun.' : '');
    }
    function islemler() {
      isl.replaceChildren(); const g = G, s = api.seat, p = g.p[s]; if (!api.mine || api.r.phase !== 'game') return; const A = (t, m, c = '') => { const x = btn(c, t, () => api.act(m)); isl.append(x); return x; };
      if (g.teklif) { isl.append(btn('main', 'Teklifi gör', () => { sonTeklif = ''; teklifBak(); })); return; }
      if (g.acik) { const f = g.acik.fiyat; for (const k of [10, 50, 100]) A(`${PR(f + k)}`, { pey: f + k }, k === 10 ? 'main' : '').disabled = p.para < f + k; A('Pas', { pas: true }); return; }
      if (g.borc) { A(`Öde ${PR(g.borc.m)}`, { ode: true }, 'main').disabled = p.para < g.borc.m; isl.append(btn('', 'Takas', () => takasSec())); isl.append(btn('quiet', 'İflas et', () => { if (confirm('İflas edersen oyundan çıkarsın. Emin misin?')) api.act({ iflas: true }); })); return; }
      if (g.ph === 'al') { const k = g.kare[p.pos]; A(`Satın al ${PR(k.f)}`, { al: true }, 'main').disabled = p.para < k.f; A('Açık artırma', { acik: true }); isl.append(btn('quiet', 'Tapuya bak', () => detay(p.pos))); return; }
      if (g.ph === 'zar') { A(p.hapis ? 'Çift için zar at' : 'Zar at', { zar: true }, 'main'); if (p.hapis) { A(`${PR(50)} öde, çık`, { kefalet: true }).disabled = p.para < 50; if (p.kart) A('Çıkış kartı', { cikis: true }); } } else A('Turu bitir', { bitir: true }, 'main'); isl.append(btn('', 'Takas teklif et', () => takasSec()));
    }
    const tapuSatir = (i) => { const k = G.kare[i], x = el('span', 'tapucik' + (G.ip[i] ? ' ip' : '')); x.style.setProperty('--g', GRUP[k.g]); x.append(k.ad); if (G.ev[i]) x.append(el('b', '', G.ev[i] === 5 ? ' otel' : ` ${G.ev[i]} ev`)); return x; };
    function mallar() {
      mal.replaceChildren(...G.p.map((p, i) => {
        const d = el('div', 'mal' + (p.out ? ' out' : '')), h = el('div', 'malb'), dst = el('div', 'deste2'); d.style.setProperty('--c', RENK[i]);
        h.append(el('b', '', api.ad(i)), el('span', '', p.out ? 'iflas' : PR(p.para))); const ek = p.out ? '' : `servet ${PR(G.servet[i])}${p.kart ? ' · çıkış kartı' : ''}${p.hapis ? ' · nezarette' : ''}`;
        const O = G.own.map((o, j) => j).filter((j) => G.own[j] === i).sort((x, y) => G.kare[x].g - G.kare[y].g || x - y);
        for (const j of O) { const c = btn('tkk' + (G.ip[j] ? ' ip' : ''), '', () => detay(j)); c.style.setProperty('--g', GRUP[G.kare[j].g]); c.append(el('b', '', G.kare[j].ad)); c.setAttribute('aria-label', G.kare[j].ad + ' tapusu'); dst.append(c); }
        if (!O.length) dst.append(el('p', 'bosd', 'Henüz tapu yok'));
        d.append(h, el('small', 'malek', ek), dst); return d;
      }));
      const me = mal.children[api.seat]; if (me) mal.prepend(me);
    }
    function pencere(node) { kapat(); const p = el('div', 'perde'), k = el('div', 'kutu genis'); k.append(node); p.append(k); p.onclick = (e) => { if (e.target === p) kapat(); }; document.body.append(p); acikPencere = p; }
    function kapat() { if (acikPencere) acikPencere.remove(); acikPencere = null; secili = null; }
    function detay(i) {
      const g = G, k = g.kare[i], o = g.own[i], my = o === api.seat, d = el('div', 'stack'), sn = el('div', 'senet'), h = el('div', 'sbas'); h.style.background = GRUP[k.g] || '#2c7d72';
      const satir = (t, a, v, on) => { const r = el('tr', on ? 'simdi' : ''); r.append(el('td', '', a), el('td', '', v)); t.append(r); };
      if (k.f) { h.append(el('small', '', 'TAPU SENEDİ'), el('b', '', k.ad.toLocaleUpperCase('tr'))); sn.append(h); const t = el('table');
        if (k.t === 'sehir') {
          const tam = g.gr[k.g].every((j) => g.own[j] === o && o >= 0), e = g.ev[i];
          satir(t, 'Kira', PR(k.k[0]), o >= 0 && !e && !tam); satir(t, 'Renk grubu tamamsa', PR(k.k[0] * 2), o >= 0 && !e && tam);
          for (let q = 1; q <= 4; q++) satir(t, `${q} evle`, PR(k.k[q]), e === q); satir(t, 'Otelle', PR(k.k[5]), e === 5); sn.append(t);
          const t2 = el('table', 'alt2'); satir(t2, 'Ev fiyatı', PR(k.ev)); satir(t2, 'Otel fiyatı', `${PR(k.ev)} + 4 ev`); satir(t2, 'İpotek değeri', PR(k.f / 2)); sn.append(t2);
        } else if (k.t === 'ulasim') { const n = g.gr[8].filter((j) => o >= 0 && g.own[j] === o).length; [25, 50, 100, 200].forEach((v, q) => satir(t, `${q + 1} ulaşım tapusuyla`, PR(v), n === q + 1)); sn.append(t); const t2 = el('table', 'alt2'); satir(t2, 'İpotek değeri', PR(k.f / 2)); sn.append(t2); }
        else { sn.append(el('p', 'sacik', 'Kira, atılan zarın 4 katıdır. İki idare de aynı kişideyse zarın 10 katı.')); const t2 = el('table', 'alt2'); satir(t2, 'İpotek değeri', PR(k.f / 2)); sn.append(t2); }
        if (g.ip[i]) sn.append(el('div', 'ipdamga', 'İPOTEKLİ'));
      } else { h.append(el('b', '', k.ad.toLocaleUpperCase('tr'))); sn.append(h, el('p', 'sacik', { basla: 'Her geçişte ₺200 alırsın.', kart: 'Desteden bir kart çekilir ve hemen uygulanır.', vergi: `${PR(k.v)} ödenir.`, hapis: 'Nezarete düşen burada kalır: çift atarak, ₺50 kefaletle ya da çıkış kartıyla çıkar. Üçüncü denemede de çift atamazsa ₺50 ödeyip çıkar. Sadece üstünden geçen ziyaretçidir.', mola: 'Dinlen, bir şey ödemezsin.', git: 'Doğruca nezarete gidersin, başlangıçtan para almazsın.' }[k.t] || '')); }
      d.append(sn); if (k.f) d.append(el('p', 'soft orta', o < 0 ? 'Sahibi yok.' : `Sahibi: ${api.ad(o)}`));
      const r = el('div', 'row'), A = (t, m, ok, cls = '') => { const x = btn(cls, t, () => { api.act(m); kapat(); }); x.disabled = !ok; r.append(x); return x; };
      if (my) {
        const sra = api.mine && !busy && !g.teklif && !g.acik;
        if (k.t === 'sehir') {
          const gr = g.gr[k.g], tam = gr.every((j) => g.own[j] === o), e = g.ev[i], esit = gr.every((j) => g.ev[j] >= e), ipv = gr.some((j) => g.ip[j]);
          if (e < 5) A(e === 4 ? `Otel kur ${PR(k.ev)}` : `${e + 1}. evi kur ${PR(k.ev)}`, { ev: true, i }, sra && !g.borc && tam && esit && !ipv && g.p[o].para >= k.ev, 'main');
          if (e) A(e === 5 ? `Oteli sat ${PR(k.ev / 2)}` : `Ev sat ${PR(k.ev / 2)}`, { evsat: true, i }, sra);
          const neden = !tam ? 'Ev kurmak için bu rengin bütün şehirleri senin olmalı.' : ipv ? 'Gruptaki ipotekleri kaldırınca ev kurabilirsin.' : !esit ? 'Evler eşit kurulur: önce gruptaki diğer şehirlere de ev kur.' : e === 5 ? 'Bu şehirde otel var.' : !sra ? 'Ev, kendi sıranda kurulur.' : '';
          if (neden) d.append(el('p', 'soft orta', neden));
        }
        A(g.ip[i] ? `İpoteği kaldır ${PR(Math.ceil(k.f * .55))}` : `İpotek et +${PR(k.f / 2)}`, { ipotek: true, i }, api.mine && !busy && !g.teklif && !g.acik);
      } else if (o >= 0 && api.mine && !busy && !g.teklif && !g.acik) r.append(btn('', 'Bu tapu için takas öner', () => takas(o, { ver: [], al: [i] })));
      r.append(btn('quiet', 'Kapat', kapat)); d.append(r); pencere(d);
    }
    function takasSec() { const O = G.p.map((p, i) => i).filter((i) => i !== api.seat && !G.p[i].out); if (O.length === 1) return takas(O[0]); sor('Kiminle takas?', O.map((i) => [i, api.r.seats[i].name]), (i) => takas(i), true); }
    // Teklif hazırlama: on = ön seçili tapular, karsi = pazarlık yanıtı
    function takas(to, on = {}, karsi) {
      const me = api.seat, d = el('div', 'stack'), V = { ver: { m: new Set(on.ver || []), para: on.verP || 0, kart: on.verK || 0 }, al: { m: new Set(on.al || []), para: on.alP || 0, kart: on.alK || 0 } }; d.append(el('h2', '', karsi ? `${api.r.seats[to].name} için karşı teklif` : `${api.r.seats[to].name} ile takas`)); const kol = el('div', 'kollar'); d.append(kol);
      for (const [y, kimin, bas] of [['ver', me, 'Sen veriyorsun'], ['al', to, 'Sen istiyorsun']]) {
        const c = el('div', 'kol'); c.style.setProperty('--c', RENK[kimin]); c.append(el('b', '', bas)); const pr = el('div', 'parak'), v = el('output', '', PR(V[y].para)), set = (n) => { V[y].para = Math.max(0, Math.min(G.p[kimin].para, n)); v.textContent = PR(V[y].para); }; pr.append(btn('', '−', () => set(V[y].para - 10)), v, btn('', '+', () => set(V[y].para + 10)), btn('', '+100', () => set(V[y].para + 100))); c.append(pr);
        const L = G.own.map((o, i) => i).filter((i) => G.own[i] === kimin).sort((a, q) => G.kare[a].g - G.kare[q].g); for (const i of L) { const evli = G.kare[i].g < 8 && G.gr[G.kare[i].g].some((j) => G.ev[j]), lb = el('label', 'check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = V[y].m.has(i); cb.disabled = evli; cb.onchange = () => { if (cb.checked) V[y].m.add(i); else V[y].m.delete(i); }; lb.append(cb, tapuSatir(i)); c.append(lb); } if (!L.length) c.append(el('p', 'soft', 'Tapusu yok.'));
        if (G.p[kimin].kart) { const lb = el('label', 'check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!V[y].kart; cb.onchange = () => { V[y].kart = cb.checked ? 1 : 0; }; lb.append(cb, 'Çıkış kartı'); c.append(lb); } kol.append(c);
      }
      const r = el('div', 'row'); r.append(btn('main', karsi ? 'Karşı teklifi gönder' : 'Teklif et', async () => { const f = (x) => ({ m: [...x.m], para: x.para, kart: x.kart }), q = { ver: f(V.ver), al: f(V.al) }; if (await api.act(karsi ? { cevap: 'karsi', ...q } : { teklif: { to, ...q } })) kapat(); }), btn('quiet', 'Vazgeç', () => { kapat(); if (karsi) { sonTeklif = ''; teklifBak(); } })); d.append(r); pencere(d);
    }
    function teklifBak() {
      const t = G.teklif; if (!t) { if (sonTeklif) { sonTeklif = ''; kapat(); if (G.last && G.last.n === G.no) { if (G.last.tip === 'takas') { toast('Anlaşma tamam, tapular el değiştirdi.'); sfx.para(); } else if (G.last.tip === 'red') toast(`${api.ad(G.last.by)} teklifi ${G.last.by === api.seat ? 'reddettin' : 'reddetti'}.`); } } return; }
      const key = JSON.stringify(t); if (key === sonTeklif) return; sonTeklif = key; const bana = t.to === api.seat, d = el('div', 'stack'); d.append(el('h2', '', bana ? `${api.r.seats[t.from].name} ${t.kez ? 'karşı teklif veriyor' : 'teklif ediyor'}` : `${api.ad(t.from)}: ${api.r.seats[t.to].name} için teklif`)); const kol = el('div', 'kollar');
      for (const [x, kim, b1] of [[t.ver, t.from, bana ? 'Sana verecek' : `${api.ad(t.from)} verecek`], [t.al, t.to, bana ? 'Senden istiyor' : `${api.ad(t.to)} verecek`]]) { const c = el('div', 'kol'); c.style.setProperty('--c', RENK[kim]); c.append(el('b', '', b1)); if (x.para) c.append(el('p', 'tutar', PR(x.para))); x.m.forEach((i) => { const p = el('p'); p.append(tapuSatir(i), el('small', '', ' ' + PR(G.kare[i].f))); c.append(p); }); if (x.kart) c.append(el('p', '', 'Çıkış kartı')); if (!x.para && !x.m.length && !x.kart) c.append(el('p', 'soft', 'Hiçbir şey')); kol.append(c); } d.append(kol);
      const r = el('div', 'row'); if (bana) { r.append(btn('main', 'Kabul et', () => api.act({ cevap: 'kabul' })), btn('', 'Pazarlık et', () => takas(t.from, { ver: t.al.m, verP: t.al.para, verK: t.al.kart, al: t.ver.m, alP: t.ver.para, alK: t.ver.kart }, true)), btn('', 'Reddet', () => api.act({ cevap: 'red' }))); sfx.sira(); } else r.append(btn('quiet', 'Kapat', kapat)); d.append(r); pencere(d);
    }
    return {
      kendi: true, ek: (i, g) => (busy ? '' : g.p[i].out ? 'iflas' : PR(g.p[i].para)), bitir() { seq++; kapat(); },
      guncelle(g) { G = g; if (!C.length) kur(); const l = g.last, yeni = no >= 0 && g.no === no + 1 && l && l.tip === 'zar' && l.n === g.no && !calm && !document.hidden; const ayni = g.no === no; no = g.no; if (yeni) { api.soz(`${api.ad(l.by)} zar attı`, ''); oynat(g); } else if (!ayni || !busy) { seq++; busy = false; tok.forEach((t) => t.classList.remove('yuru')); b.classList.remove('salla'); if (l && l.tip === 'tapu' && l.n === g.no) sfx.para(); ciz(); } },
    };
  },
};
