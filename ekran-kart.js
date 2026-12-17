'use strict';
/* Ortak kart çizimi. 0-51: tür = k/13 (maça kupa karo sinek), sıra 0 = 2 ... 12 = A; -1 kapalı */
const SUS = ['♠', '♥', '♦', '♣'], SUAD = ['maça', 'kupa', 'karo', 'sinek'], RAS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const suK = (c) => ((c % 52) / 13) | 0, kartAd = (c) => `${SUAD[suK(c)]} ${RAS[c % 13]}`;
function kart(c, cls = '') {
  const e = el('div', 'kart ' + cls); if (c < 0) { e.classList.add('arka'); return e; } const s = suK(c), r = RAS[c % 13]; if (s === 1 || s === 2) e.classList.add('kir');
  const q = SUS[s] + '\uFE0E'; e.innerHTML = `<span><b>${r}</b><i>${q}</i></span><em>${q}</em>`; return e;
}
/* Masa: diğer oyuncular yukarıda, ortada oyun alanı, altta elim */
function kartMasa(kok, api) {
  const masa = el('div', 'masa'), orta = el('div', 'orta'), kisi = el('div', 'kisiler'), ustum = el('div', 'islem'), elim = el('div', 'elim'); masa.append(kisi, orta); kok.append(masa, ustum, elim);
  let sec = [], sonEl = '', D = null;
  // Masadaki yön (dx, dy): 0 ben altta, sonra saat yönünün tersine sağ, üst, sol
  const yon = (i) => { const n = api.r.n, r = api.rel(i); if (!r) return [0, 1]; if (n === 2) return [0, -1]; if (n === 3) return r === 1 ? [1, -.55] : [-1, -.55]; const a = Math.PI / 2 - 2 * Math.PI * r / n; return [Math.cos(a), Math.sin(a)]; };
  function oyuncular(g) { kisi.replaceChildren(...api.r.seats.map((k, i) => { if (i === api.seat || (api.seat < 0 && !i)) return null; const [x, y] = yon(i), d = el('div', 'oyuncu' + (api.r.turn.includes(i) ? ' on' : '')); d.style.cssText = `left:${50 + x * 39}%;top:${50 + y * 42}%;--c:${RENK[i]}`; const f = el('div', 'yelpaze'); for (let q = 0; q < Math.min(6, g.cnt[i]); q++) f.append(el('i')); d.append(f, el('b', '', k.name), el('small', '', g.cnt[i] + ' kart')); return d; }).filter(Boolean)); }
  /* d: {cards, legal (null = hepsi sönük), cok (kaç kart seçilecek), oyna(c), sec(list)} */
  function elCiz(d) {
    D = d; const key = d.cards.join() + '|' + (d.legal || []).join() + d.cok; if (key !== sonEl) sec = sec.filter((c) => d.cards.includes(c) && (d.cok || (d.legal || []).includes(c))); sonEl = key; const n = d.cards.length, iki = n > 13 ? Math.ceil(n / 2) : n; elim.classList.toggle('iki', n > 13); elim.style.setProperty('--n', Math.max(5, iki));
    const eski = new Set([...elim.querySelectorAll('.kart')].map((x) => +x.dataset.c)), ilk = !eski.size, rows = [d.cards.slice(0, iki), d.cards.slice(iki)].filter((r) => r.length);
    elim.replaceChildren(...rows.map((r) => { const s = el('div', 'sira'); s.append(...r.map((c) => { const k = kart(c), izin = d.cok || (d.legal && d.legal.includes(c)), b = btn('kb', '', () => tik(c)); b.append(k); b.disabled = !izin; if (!izin && d.legal) b.classList.add('olmaz'); b.setAttribute('aria-label', kartAd(c)); k.dataset.c = c; if (sec.includes(c)) b.classList.add('sec'); if (!ilk && !eski.has(c)) b.classList.add('yeni'); return b; })); return s; }));
  }
  function tik(c) {
    if (D.cok) { sec = sec.includes(c) ? sec.filter((x) => x !== c) : sec.length < D.cok ? [...sec, c] : [...sec.slice(1), c]; elCiz(D); D.sec && D.sec(sec); return; }
    if (coarse && sec[0] !== c) { sec = [c]; elCiz(D); return; } sec = []; D.oyna(c); // dokunmatikte ikinci dokunuş oynar
  }
  return { masa, orta, islem: ustum, elim, yon, oyuncular, elCiz, get sec() { return sec; }, temizle() { sec = []; } };
}
const ipucu = () => (coarse ? 'Kartı seç, oynamak için bir daha dokun.' : 'Oynamak için karta tıkla.');
function kozSor(b, fn, iptal) { sor(b, [0, 1, 3, 2].map((s) => [s, SUAD[s], 'koz' + (s === 1 || s === 2 ? ' kir' : ''), `<b>${SUS[s]}\uFE0E</b>${SUAD[s]}`]), fn, iptal); }

/* ================= BATAK AİLESİ ================= */
function batakEkran(kok, api) {
  const T = kartMasa(kok, api); let no = -1, oynanan = 0;
  return {
    kendi: true,
    ek(i, g) { const t = g.total.some(Boolean) || g.el > 1 ? ` · ${g.total[i]}p` : ''; if (g.ph === 'ihale') return (g.bids[i] === null ? '…' : g.bids[i] ? g.bids[i] + ' dedi' : 'pas') + t; if (g.ph === 'cek' || g.ph === 'gom2') return `${g.cnt[i]} kart` + t; return (i === g.own ? `${g.won[i]}/${g.high}` : `${g.won[i]} el`) + t; },
    guncelle(g) {
      T.oyuncular(g); const me = api.seat, my = api.mine, w = g.t, kim = api.ad(w), O = T.orta, I = T.islem; let soz = [my ? 'Sıra sende' : `${kim} oynuyor`, ''];
      O.replaceChildren(); I.replaceChildren(); let E = { cards: g.hand || [], legal: null, oyna: (c) => { sfx.kart(); api.act({ card: c }); } };
      if (g.koz >= 0) { const k = el('div', 'rozet' + (g.koz === 1 || g.koz === 2 ? ' kir' : '')); k.innerHTML = `Koz <b>${SUS[g.koz]}\uFE0E</b>`; O.append(k); }
      if (g.ph === 'gom2' || g.ph === 'gom4') {
        const k = g.ph === 'gom2' ? 2 : 4; if (g.ph === 'gom2' ? !g.gomdu && me >= 0 : my) { E = { cards: g.hand, cok: k, sec: () => dug() }; const b = btn('main', '', () => { if (T.sec.length === k) { const c = T.sec; T.temizle(); api.act({ cards: c }); } }), dug = () => { b.disabled = T.sec.length !== k; b.textContent = `${T.sec.length}/${k} kartı göm`; }; dug(); I.append(b); soz = [`${k} kart göm`, g.ph === 'gom4' ? 'Yerdeki 4 kart eline katıldı.' : 'Dört karttan ikisini seçip kapalı bırak.']; } else soz = [g.ph === 'gom2' ? 'Rakip kart gömüyor' : `${kim} kart gömüyor`, ''];
      } else if (g.ph === 'cek') {
        const d = el('div', 'deste'); d.append(kart(-1), el('b', '', g.stok + (g.peek === null ? 1 : 0) + ' kart')); O.append(d); if (g.peek !== null) { const a = kart(g.peek, 'buyuk ac'); O.append(a); I.append(btn('main', 'Elime al', () => { sfx.kart(); api.act({ al: true }); }), btn('', 'Alma, sonrakini çek', () => { sfx.kart(); api.act({ al: false }); })); soz = ['Bu kartı ister misin?', 'Almazsan sonraki kartı almak zorundasın.']; } else soz = [`${kim} kart çekiyor`, g.son && g.son.al !== undefined ? `Son aldığın: ${kartAd(g.son.al)}. Giden: ${kartAd(g.son.at)}.` : ''];
      } else if (g.ph === 'ihale') {
        const y = el('div', 'yuksek'); y.append(el('small', '', 'En yüksek'), el('b', '', g.high ? String(g.high) : '-')); O.append(y); soz = [my ? 'Kaç el alırsın?' : `${kim} düşünüyor`, g.son && g.son.al !== undefined && !g.high ? `Deste bitti. Son aldığın: ${kartAd(g.son.al)}.` : g.high ? `${api.ad(g.own)} ${g.high} dedi.` : `İhale ${g.min}'den başlar.`];
        if (my) { const s = el('div', 'sayilar'); for (let b = Math.max(g.min, g.high + 1); b <= g.max; b++) s.append(btn('', String(b), () => api.act({ bid: b }))); I.append(btn('main', 'Pas', () => api.act({ bid: 0 })), s); }
      } else if (g.ph === 'koz') { soz = my ? ['Kozu seç', `İhale ${g.high} ile sende.`] : [`${kim} koz seçiyor`, `${g.high} dedi.`]; if (my) I.append(...[0, 1, 3, 2].map((s) => { const b = btn('koz' + (s === 1 || s === 2 ? ' kir' : ''), '', () => api.act({ koz: s })); b.innerHTML = `<b>${SUS[s]}\uFE0E</b>`; b.setAttribute('aria-label', SUAD[s]); return b; })); } else {
        const kz = g.trick.length === api.r.n && !api.r.turn.length; let b = null; if (kz) b = g.trick.reduce((q, e) => (!q || (suK(e.c) === suK(q.c) ? e.c % 13 > q.c % 13 : suK(e.c) === g.koz) ? e : q), null);
        g.trick.forEach((e, q) => { const k = kart(e.c, 'atilan'), [x, y] = T.yon(e.s); k.style.setProperty('--x', x * 62 + 'px'); k.style.setProperty('--y', y * 46 - 6 + 'px'); k.style.setProperty('--fx', x * 190 + 'px'); k.style.setProperty('--fy', y * 190 + 'px'); if (q === g.trick.length - 1 && g.no !== no && !kz) k.classList.add('gel'); if (q === g.trick.length - 1 && g.no !== no) { if (kz) k.classList.add('gel'); sfx.kart(); } if (b === e) k.classList.add('kazan'); O.append(k); });
        E.legal = g.legal; soz = kz ? [`${api.ad(b.s)} ${b.s === me ? 'aldın' : 'aldı'}`, ''] : [my ? 'Sıra sende' : `${kim} oynuyor`, my ? ipucu() : `${api.ad(g.own)} ${g.high} dedi.`];
      }
      T.elCiz(E); no = g.no; api.soz(...soz);
    },
  };
}
for (const id of ['batak', 'batak3', 'rus']) EKRAN[id] = { tema: 'cuha', kur: batakEkran };

/* ================= PİŞTİ ================= */
EKRAN.pisti = {
  tema: 'cuha',
  kur(kok, api) {
    const T = kartMasa(kok, api); let no = -1;
    return {
      kendi: true, ek: (i, g) => `${g.say[i]} kart` + (g.pi[i] ? ` +${g.pi[i]} pişti` : '') + (g.eller > 1 ? `, ${g.total[i]}p` : ''),
      guncelle(g) {
        T.oyuncular(g); const O = T.orta; O.replaceChildren(); const yeni = g.no !== no && no >= 0;
        g.pile.forEach((c, i) => { const k = kart(c, 'yigin'), son = i === g.pile.length - 1; k.style.setProperty('--x', (i - (g.pile.length - 1) / 2) * 20 + 'px'); k.style.setProperty('--r', [-7, 4, -3, 6][(g.pileN - g.pile.length + i) % 4] + 'deg'); if (son && yeni && g.lastBy !== undefined) { const [x, y] = T.yon(g.lastBy); k.style.setProperty('--fx', x * 190 + 'px'); k.style.setProperty('--fy', y * 190 + 'px'); k.classList.add('gel'); sfx.kart(); } O.append(k); });
        const d = el('div', 'deste kose'); if (g.stok) d.append(kart(-1), el('b', '', g.stok + ' kart')); O.append(d, el('div', 'rozet', g.pileN ? `Yerde ${g.pileN} kart` : 'Yer boş'));
        if (g.cap) { if (g.cap.pisti) { O.append(el('div', 'bagir', 'PİŞTİ!')); if (yeni) { sfx.kazan(); const r = O.getBoundingClientRect(); fx.konfeti(r.left + r.width / 2, r.top + r.height / 2); } } else if (yeni) sfx.para(); }
        T.elCiz({ cards: g.hand || [], legal: api.mine ? g.hand : null, oyna: (c) => api.act({ card: c }) }); no = g.no;
        api.soz(g.cap ? `${api.ad(g.cap.by)} ${g.cap.by === api.seat ? 'topladın' : 'topladı'}` : api.mine ? 'Sıra sende' : `${api.ad(g.t)} oynuyor`, api.mine ? ipucu() : '');
      },
    };
  },
};

/* ================= PİS YEDİLİ ================= */
EKRAN.pis7 = {
  tema: 'cuha',
  kur(kok, api) {
    const T = kartMasa(kok, api); let no = -1;
    return {
      kendi: true, ek: (i, g) => `${g.cnt[i]} kart` + (g.eller > 1 || g.total[i] ? `, ${g.total[i]}p` : ''),
      guncelle(g) {
        T.oyuncular(g); const O = T.orta, I = T.islem, my = api.mine, L = g.last, yeni = g.no !== no && no >= 0; O.replaceChildren(); I.replaceChildren();
        const d = btn('deste yan', '', () => { if (my && !g.cekti) { sfx.kart(); api.act({ cek: true }); } }); d.append(kart(-1), el('b', '', g.ceza ? `${g.ceza} çek` : 'Kart çek')); d.disabled = !my || g.cekti; if (g.ceza) d.classList.add('ceza'); O.append(d);
        const k = kart(g.top, 'acik'); if (yeni && L && L.card !== undefined) { const [x, y] = T.yon(L.by); k.style.setProperty('--fx', x * 190 + 'px'); k.style.setProperty('--fy', y * 190 + 'px'); k.classList.add('gel'); sfx.kart(); } O.append(k);
        const s = el('div', 'rozet' + (g.su === 1 || g.su === 2 ? ' kir' : '')); s.innerHTML = `Renk <b>${SUS[g.su]}\uFE0E</b> ${api.r.n > 2 ? (g.yon > 0 ? '⟲' : '⟳') : ''}`; O.append(s);
        if (my && g.cekti) I.append(btn('main', 'Pas geç', () => api.act({ pas: true })));
        T.elCiz({ cards: g.hand || [], legal: g.legal, oyna: (c) => { if (c % 13 === 9 && g.hand.length > 1) kozSor('Hangi renk devam etsin?', (su) => api.act({ card: c, su }), true); else api.act({ card: c }); } }); no = g.no;
        const ne = L ? (L.cek !== undefined ? `${api.ad(L.by)} ${L.cek} kart ${L.by === api.seat ? 'çektin' : 'çekti'}.` : L.pas ? `${api.ad(L.by)} pas.` : g.cnt[L.by] === 1 ? `${api.ad(L.by)}: tek kart!` : '') : '';
        api.soz(my ? 'Sıra sende' : `${api.ad(g.t)} oynuyor`, my && g.ceza ? `7 at ya da ${g.ceza} kart çek.` : my && g.legal && !g.legal.length ? 'Atacak kartın yok, desteden çek.' : ne || (my ? ipucu() : ''));
      },
    };
  },
};
