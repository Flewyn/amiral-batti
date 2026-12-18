'use strict';
const { need, rnd, pick, range, isInt, shuffle } = require('./ortak');
/* ================= TAPU: 40 kareli emlak ticareti oyunu =================
   Tahta, şehir seçimi, fiyatlar ve kart metinleri bu oyuna özgüdür. */
const S = (ad, g, f) => ({ t: 'sehir', ad, g, f }), L = (ad) => ({ t: 'ulasim', ad, f: 200, g: 8 }), K = (ad) => ({ t: 'kurum', ad, f: 150, g: 9 });
const KARE = [
  { t: 'basla', ad: 'Başlangıç' }, S('Mardin', 0, 60), S('Kars', 0, 70), { t: 'kart', ad: 'Fırsat' }, { t: 'vergi', ad: 'Gelir vergisi', v: 180 }, L('Otogar'), S('Sivas', 1, 100), S('Erzurum', 1, 100), { t: 'kart', ad: 'Kader' }, S('Malatya', 1, 120),
  { t: 'hapis', ad: 'Nezarethane' }, S('Rize', 2, 140), K('Elektrik idaresi'), S('Samsun', 2, 140), S('Trabzon', 2, 160), L('Gar'), S('Hatay', 3, 180), { t: 'kart', ad: 'Fırsat' }, S('Adana', 3, 180), S('Mersin', 3, 200),
  { t: 'mola', ad: 'Çay molası' }, S('Konya', 4, 220), S('Kayseri', 4, 220), { t: 'kart', ad: 'Kader' }, S('Eskişehir', 4, 240), L('Liman'), S('Denizli', 5, 260), S('Manisa', 5, 260), K('Su idaresi'), S('Bursa', 5, 280),
  { t: 'git', ad: 'Nezarete git' }, S('Muğla', 6, 300), S('Antalya', 6, 300), { t: 'kart', ad: 'Fırsat' }, S('İzmir', 6, 320), L('Havalimanı'), { t: 'vergi', ad: 'Lüks vergisi', v: 100 }, S('Ankara', 7, 350), { t: 'kart', ad: 'Kader' }, S('İstanbul', 7, 400),
];
const EV = [50, 50, 100, 100, 150, 150, 200, 200], GR = range(10).map((g) => range(40).filter((i) => KARE[i].g === g));
KARE.forEach((k) => { if (k.t === 'sehir') { const b = Math.max(4, Math.round((k.f * k.f) / 4200 + 2)); k.k = [1, 5, 14, 33, 41, 49].map((m) => Math.round((b * m) / 2) * 2); k.ev = EV[k.g]; } });
const KART = {
  'Fırsat': [['Yaz sezonu açıldı. Antalya\'ya git.', { git: 32 }], ['İş görüşmesi: İstanbul\'a git.', { git: 39 }], ['Uçağa yetiş: Havalimanına git.', { git: 35 }], ['Başlangıç karesine ilerle.', { git: 0 }], ['Yanlış yola saptın, 3 kare geri dön.', { geri: 3 }], ['Hız sınırını aştın. Nezarete git.', { hapis: 1 }], ['Avukatın işini iyi yaptı: nezaretten ücretsiz çıkış.', { cikis: 1 }], ['Kiracılar depozito yatırdı.', { para: 120 }], ['Geliştirdiğin uygulama tuttu.', { para: 150 }], ['Tamirat: her ev için 25, her otel için 100 öde.', { tamir: [25, 100] }], ['Trafik cezası.', { para: -40 }], ['Doğum günün: herkes sana 20 verir.', { herkes: 20 }]],
  'Kader': [['Banka hesabında hata senin lehine.', { para: 180 }], ['Dededen miras kaldı.', { para: 100 }], ['Diş tedavisi.', { para: -60 }], ['Okul taksiti.', { para: -100 }], ['Sigorta iadesi.', { para: 50 }], ['Tarlada hasat bereketli.', { para: 80 }], ['Düğün davetleri: herkese 15 ver.', { herkes: -15 }], ['Kimliğini unuttun. Nezarete git.', { hapis: 1 }], ['Tanıdık bir komiser: nezaretten ücretsiz çıkış.', { cikis: 1 }], ['Kars\'ta kar tatili: Kars\'a git.', { git: 2 }], ['Belediye harcı: her ev için 40, her otel için 115 öde.', { tamir: [40, 115] }], ['Yarışmada ikinci oldun.', { para: 20 }]],
};
const PARA = 1500, MAAS = 200, KEFALET = 50;
const mulk = (i) => KARE[i].f !== undefined;
const tam = (G, s, g) => GR[g].every((i) => G.own[i] === s);
const say = (G, g) => GR[g].some((i) => G.ev[i] > 0);
function kira(G, i, z) {
  const o = G.own[i], k = KARE[i]; if (k.t === 'ulasim') return 25 * 2 ** (GR[8].filter((j) => G.own[j] === o).length - 1);
  if (k.t === 'kurum') return z * (tam(G, o, 9) ? 10 : 4); return G.ev[i] ? k.k[G.ev[i]] : k.k[0] * (tam(G, o, k.g) ? 2 : 1);
}
const servet = (G, s) => range(40).reduce((a, i) => a + (G.own[i] === s ? (G.ip[i] ? KARE[i].f / 2 : KARE[i].f) + G.ev[i] * (KARE[i].ev || 0) : 0), G.p[s].para);
const E = {
  id: 'tapu', min: 2, max: 6, KARE,
  create(n, o, start) {
    const G = { n, t: start, ph: 'zar', p: range(n).map(() => ({ para: PARA, pos: 0, hapis: 0, kart: 0, out: false })), own: Array(40).fill(-1), ev: Array(40).fill(0), ip: Array(40).fill(false), cift: 0, zar: null, tur: 0, lim: [20, 30, 50].includes(o.tur) ? o.tur : 150, /* "sınırsız" da 150 turda kapanır: iki kişide para durmadan artar */ ilk: start, teklif: null, acik: null, borc: null, log: [], ln: 0, last: null, no: 0, dk: {}, denedi: 0, over: null };
    for (const d in KART) G.dk[d] = shuffle(range(KART[d].length)); return G;
  },
  log(G, s, x) { G.log.push({ n: ++G.ln, s, x }); if (G.log.length > 30) G.log.shift(); },
  turn: (G) => (G.teklif ? [G.teklif.to] : G.acik ? [G.acik.t] : G.borc ? [G.borc.s] : [G.t]),
  view: (G, s) => ({ kare: KARE, gr: GR, p: G.p, own: G.own, ev: G.ev, ip: G.ip, t: G.t, ph: G.ph, zar: G.zar, cift: G.cift, tur: G.tur, lim: G.lim, teklif: G.teklif, acik: G.acik, borc: G.borc, log: G.log.slice(-12), last: G.last, no: G.no, servet: range(G.n).map((i) => servet(G, i)), sen: s }),
  // Para öde; yetmezse borç aşamasına geç
  ode(G, s, m, to, why) {
    const p = G.p[s]; if (p.para >= m) { p.para -= m; if (to >= 0) G.p[to].para += m; return true; }
    G.borc = { s, m, to, why }; return false;
  },
  hapse(G, s) { const p = G.p[s]; p.pos = 10; p.hapis = 1; G.cift = 0; G.ph = 'bitir'; G.last.jail = true; E.log(G, s, 'nezarete girdi'); },
  ilerle(G, s, to, para = true) { const p = G.p[s]; if (para && to < p.pos) { p.para += MAAS; E.log(G, s, `başlangıçtan geçti, +${MAAS}`); } p.pos = to; G.last.yol.push(to); },
  var(G, s, z, kart) {
    const p = G.p[s], i = p.pos, k = KARE[i]; G.ph = 'bitir';
    if (mulk(i)) {
      if (G.own[i] < 0) { G.ph = 'al'; return; } if (G.own[i] === s || G.ip[i]) return;
      const r = kira(G, i, z) * (kart && k.t === 'ulasim' ? 2 : 1); E.log(G, s, `${k.ad} için ${r} kira`); G.last.kira = { to: G.own[i], m: r }; E.ode(G, s, r, G.own[i], `${k.ad} kirası`); return;
    }
    if (k.t === 'vergi') { E.log(G, s, `${k.ad}: ${k.v}`); E.ode(G, s, k.v, -1, k.ad); return; } if (k.t === 'git') return E.hapse(G, s);
    if (k.t !== 'kart') return;
    const d = G.dk[k.ad], c = d.shift(), [x, e] = KART[k.ad][c]; d.push(c); G.last.kart = { d: k.ad, x, para: e.para || 0 }; E.log(G, s, x);
    if (e.para > 0) p.para += e.para; else if (e.para) E.ode(G, s, -e.para, -1, k.ad);
    if (e.cikis) p.kart++; if (e.hapis) return E.hapse(G, s); if (e.git !== undefined) { E.ilerle(G, s, e.git); return E.var(G, s, z, true); } if (e.geri) { E.ilerle(G, s, i - e.geri, false); return E.var(G, s, z); }
    if (e.tamir) { let m = 0; for (let j = 0; j < 40; j++) if (G.own[j] === s) m += G.ev[j] === 5 ? e.tamir[1] : G.ev[j] * e.tamir[0]; if (m) E.ode(G, s, m, -1, 'Tamirat'); }
    if (e.herkes) { const O = range(G.n).filter((j) => j !== s && !G.p[j].out); if (e.herkes > 0) for (const j of O) { const m = Math.min(G.p[j].para, e.herkes); G.p[j].para -= m; p.para += m; } else { const m = Math.min(p.para, -e.herkes * O.length), q = Math.floor(m / O.length); O.forEach((j) => { G.p[j].para += q; p.para -= q; }); } }
  },
  sira(G) {
    const al = range(G.n).filter((i) => !G.p[i].out); if (al.length === 1) { G.over = { win: al, text: 'Rakiplerin hepsi iflas etti.' }; return; }
    let w = false; do { G.t = (G.t + 1) % G.n; if (G.t === G.ilk) w = true; } while (G.p[G.t].out); if (w) G.tur++;
    G.ph = 'zar'; G.cift = 0; G.denedi = 0; G.zar = null;
    if (G.lim && G.tur >= G.lim) { const v = range(G.n).map((i) => (G.p[i].out ? -1 : servet(G, i))), m = Math.max(...v); G.over = { win: range(G.n).filter((i) => v[i] === m), text: `${G.lim} tur doldu. En yüksek servet: ${m}.` }; }
  },
  acikBitir(G) { const a = G.acik; G.acik = null; G.ph = 'bitir'; if (a.by >= 0) { G.p[a.by].para -= a.fiyat; G.own[a.i] = a.by; E.log(G, a.by, `${KARE[a.i].ad} açık artırmasını ${a.fiyat} ile aldı`); } else E.log(G, G.t, `${KARE[a.i].ad} satılmadı`); },
  teklifOk(G, t) {
    const chk = (s, d) => { need(d && typeof d === 'object' && Array.isArray(d.m) && d.m.length <= 28 && new Set(d.m).size === d.m.length, 'Teklif bozuk.'); need(isInt(d.para, 0, 1e6) && d.para <= G.p[s].para, 'Teklifteki para kasada yok.'); need(isInt(d.kart, 0, 10) && d.kart <= G.p[s].kart, 'Çıkış kartı yok.'); for (const i of d.m) { need(isInt(i, 0, 40) && G.own[i] === s, 'Tapu sahibi değişmiş.'); need(!(KARE[i].g < 8 && say(G, KARE[i].g)), 'Üzerinde ev olan renk grubu takas edilemez.'); } };
    chk(t.from, t.ver); chk(t.to, t.al); need(t.ver.m.length + t.al.m.length + t.ver.kart + t.al.kart > 0, 'Teklifte en az bir tapu ya da kart olmalı.');
  },
  act(G, s, m) {
    const p = G.p[s], bos = !G.teklif && !G.acik, yonet = bos && (['zar', 'bitir', 'al'].includes(G.ph)); G.no++;
    if (G.teklif) {
      const t = G.teklif;
      if (m.cevap === 'kabul') { E.teklifOk(G, t); const tr = (a, b, d) => { G.p[a].para -= d.para; G.p[b].para += d.para; G.p[a].kart -= d.kart; G.p[b].kart += d.kart; d.m.forEach((i) => { G.own[i] = b; }); }; tr(t.from, t.to, t.ver); tr(t.to, t.from, t.al); G.teklif = null; G.last = { tip: 'takas', by: s, n: G.no }; E.log(G, s, 'teklifi kabul etti'); return; }
      if (m.cevap === 'karsi') { need(t.kez < 6, 'Pazarlık sınırı doldu: kabul et ya da reddet.'); const q = { from: s, to: t.from, ver: m.ver, al: m.al, kez: t.kez + 1, bas: t.bas }; E.teklifOk(G, q); G.teklif = { from: q.from, to: q.to, ver: { m: q.ver.m, para: q.ver.para, kart: q.ver.kart }, al: { m: q.al.m, para: q.al.para, kart: q.al.kart }, kez: q.kez }; E.log(G, s, 'karşı teklif verdi'); return; }
      need(m.cevap === 'red', 'Teklifi yanıtla.'); G.teklif = null; G.last = { tip: 'red', by: s, n: G.no }; E.log(G, s, 'teklifi reddetti'); return;
    }
    if (G.acik) {
      const a = G.acik; if (m.pey) { need(isInt(m.pey, a.fiyat + 1, p.para + 1), p.para <= a.fiyat ? 'Paran yetmiyor.' : 'Daha yüksek bir teklif ver.'); a.fiyat = m.pey; a.by = s; } else { need(m.pas, 'Artır ya da pas de.'); a.var = a.var.filter((i) => i !== s); }
      if (!a.var.length || (a.var.length === 1 && a.by === a.var[0])) return E.acikBitir(G); do a.t = (a.t + 1) % G.n; while (!a.var.includes(a.t)); return;
    }
    if (m.teklif) { need(yonet || G.borc, 'Şu an teklif verilemez.'); need(!G.borc || G.borc.s === s, 'Sıra sende değil.'); need(isInt(m.teklif.to, 0, G.n) && m.teklif.to !== s && !G.p[m.teklif.to].out, 'Kime teklif vereceğini seç.'); need(++G.denedi <= 6, 'Bu tur için teklif hakkın doldu.'); const q = m.teklif, cp = (d) => ({ m: d && d.m, para: d && d.para, kart: (d && d.kart) || 0 }), t = { from: s, to: q.to, ver: cp(q.ver), al: cp(q.al), kez: 0 }; E.teklifOk(G, t); G.teklif = t; E.log(G, s, 'takas teklif etti'); return; }
    const i = m.i;
    if (m.ipotek) { need(isInt(i, 0, 40) && G.own[i] === s, 'Bu tapu sende değil.'); if (G.ip[i]) { const c = Math.ceil(KARE[i].f * .55); need(p.para >= c, 'Paran yetmiyor.'); need(!G.borc, 'Önce borcunu öde.'); p.para -= c; G.ip[i] = false; E.log(G, s, `${KARE[i].ad} ipoteğini kaldırdı`); } else { need(!(KARE[i].g < 8 && say(G, KARE[i].g)), 'Önce bu gruptaki evleri sat.'); p.para += KARE[i].f / 2; G.ip[i] = true; E.log(G, s, `${KARE[i].ad} ipotek edildi`); } return; }
    if (m.evsat) { need(isInt(i, 0, 40) && G.own[i] === s && G.ev[i] > 0, 'Satılacak ev yok.'); need(GR[KARE[i].g].every((j) => G.ev[j] <= G.ev[i]), 'Evler eşit azaltılmalı.'); G.ev[i]--; p.para += KARE[i].ev / 2; E.log(G, s, `${KARE[i].ad} evi sattı`); return; }
    if (G.borc) {
      const b = G.borc; if (m.ode) { need(p.para >= b.m, 'Para hâlâ yetmiyor: ev sat, ipotek et ya da takas yap.'); G.borc = null; E.ode(G, s, b.m, b.to); return; }
      need(m.iflas, 'Önce borcunu ödemelisin.'); G.borc = null; p.out = true; E.log(G, s, 'iflas etti'); G.last = { tip: 'iflas', by: s, n: G.no };
      for (let j = 0; j < 40; j++) if (G.own[j] === s) { if (G.ev[j]) { p.para += G.ev[j] * KARE[j].ev / 2; G.ev[j] = 0; } G.own[j] = b.to; if (b.to < 0) G.ip[j] = false; } if (b.to >= 0) { G.p[b.to].para += p.para; G.p[b.to].kart += p.kart; } p.para = 0; p.kart = 0; return E.sira(G);
    }
    if (m.ev) { need(yonet, 'Şu an ev kurulamaz.'); need(isInt(i, 0, 40) && KARE[i].t === 'sehir' && tam(G, s, KARE[i].g), 'Ev kurmak için rengin tamamı senin olmalı.'); const g = GR[KARE[i].g]; need(g.every((j) => !G.ip[j]), 'Grupta ipotekli tapu var.'); need(G.ev[i] < 5, 'Zaten otel var.'); need(g.every((j) => G.ev[j] >= G.ev[i]), 'Evler eşit dağıtılmalı.'); need(p.para >= KARE[i].ev, 'Paran yetmiyor.'); p.para -= KARE[i].ev; G.ev[i]++; E.log(G, s, `${KARE[i].ad}: ${G.ev[i] === 5 ? 'otel' : G.ev[i] + '. ev'}`); return; }
    if (G.ph === 'al') {
      const k = KARE[p.pos]; if (m.al) { need(p.para >= k.f, 'Paran yetmiyor.'); p.para -= k.f; G.own[p.pos] = s; G.ph = 'bitir'; G.last = { tip: 'tapu', by: s, i: p.pos, n: G.no }; E.log(G, s, `${k.ad} tapusunu aldı (${k.f})`); return; }
      need(m.acik, 'Satın al ya da açık artırmaya çıkar.'); const v = range(G.n).filter((j) => !G.p[j].out); G.acik = { i: p.pos, fiyat: k.f / 2 - 10, by: -1 /* açılış: yarı fiyat, yoksa ucuza kapatma taktiği oyunu bozar */, var: v, t: s }; G.ph = 'acik'; do G.acik.t = (G.acik.t + 1) % G.n; while (!v.includes(G.acik.t)); E.log(G, s, `${k.ad} açık artırmada`); return;
    }
    if (G.ph === 'zar') {
      if (p.hapis && (m.kefalet || m.cikis)) { if (m.cikis) { need(p.kart, 'Çıkış kartın yok.'); p.kart--; } else { need(p.para >= KEFALET, 'Paran yetmiyor.'); p.para -= KEFALET; } p.hapis = 0; E.log(G, s, m.cikis ? 'çıkış kartıyla nezaretten çıktı' : `${KEFALET} kefalet ödeyip nezaretten çıktı`); return; }
      need(m.zar, 'Önce zar at.'); const a = 1 + rnd(6), b = 1 + rnd(6), z = a + b; G.zar = [a, b]; G.last = { tip: 'zar', by: s, zar: [a, b], from: p.pos, yol: [], n: G.no }; G.anim = 1500; let dbl = a === b;
      if (p.hapis) { G.last.cikti = true; if (!dbl) { if (p.hapis < 3) { p.hapis++; G.ph = 'bitir'; E.log(G, s, `${a} + ${b}: çift atamadı, nezarette kaldı`); return; } p.hapis = 0; E.log(G, s, `${a} + ${b}: 3. denemede de çift yok, ${KEFALET} ödeyip çıktı`); if (p.para < KEFALET) { p.para = 0; } else p.para -= KEFALET; } else { p.hapis = 0; E.log(G, s, `${a} + ${b}: çift attı, nezaretten çıktı`); } dbl = false; G.cift = 0; } else if (dbl && ++G.cift === 3) { E.log(G, s, 'üst üste üç çift attı'); return E.hapse(G, s); }
      G.son = dbl; if (!G.last.cikti) E.log(G, s, `${a} + ${b} attı`); E.ilerle(G, s, (p.pos + z) % 40); E.var(G, s, z); G.anim += z * 170 + (G.last.yol.length > 1 ? 1500 : 0) + (G.last.kart ? 1500 : 0); if (p.hapis) G.son = false; return;
    }
    need(m.bitir, 'Turunu bitir.'); if (G.son && !p.hapis) { G.son = false; G.ph = 'zar'; return; } G.son = false; E.sira(G);
  },
  /* Bir mülkün s için değeri: grup tamamlama ve rakibi engelleme payıyla */
  deger(G, s, i) { const k = KARE[i], g = GR[k.g], b = g.filter((j) => j !== i && G.own[j] === s).length; let v = k.f * (G.ip[i] ? .6 : 1); if (k.g < 8) v *= b === g.length - 1 ? 2.3 : b ? 1.35 : 1; else if (k.g === 8) v *= 1 + b * .25; return v; },
  kazanc(G, s, ver, al) { // takastan s'nin kârı; rakibe tekel vermenin bedeli de düşülür
    const o = al.m.length ? G.own[al.m[0]] : -1; let v = al.para - ver.para + (al.kart - ver.kart) * 40;
    const own = G.own.slice(); al.m.forEach((i) => { G.own[i] = s; }); for (const i of al.m) v += E.deger(G, s, i); G.own = own; for (const i of ver.m) v -= E.deger(G, s, i);
    const to = ver.to; if (to !== undefined) { const ow = G.own.slice(); ver.m.forEach((i) => { G.own[i] = to; }); for (const g of new Set(ver.m.map((i) => KARE[i].g))) if (g < 8 && tam(G, to, g)) v -= GR[g].reduce((a, i) => a + KARE[i].f, 0) * .8; G.own = ow; } return v;
  },
  bot(G, s, lv) {
    const p = G.p[s], yedek = [200, 110, G.own.includes(-1) ? 40 : 130][lv];
    if (G.teklif) { const t = G.teklif, k = E.kazanc(G, s, { ...t.al, to: t.from }, t.ver), lim = [-20, 10, 30][lv]; if (k >= lim) return { cevap: 'kabul' }; const ek = Math.ceil((lim - k + 10) / 10) * 10; if (t.kez < 3 && lv && t.al.m.length && ek < G.p[t.from].para * .6) { const pr = t.ver.para + ek; if (pr <= G.p[t.from].para && k > -600) return { cevap: 'karsi', ver: t.al, al: { ...t.ver, para: pr } }; } return { cevap: 'red' }; }
    if (G.acik && lv === 0 && (G.t === s || rnd(2))) return { pas: true }; // kolay seviye fırsatı kaçırır
    if (G.acik) { const a = G.acik, mx = Math.min(p.para - yedek / 2, E.deger(G, s, a.i) * [.85, 1, 1.1][lv]), n = a.fiyat + (a.fiyat < 100 ? 10 : 20); return n <= mx ? { pey: Math.floor(n) } : { pas: true }; }
    const mine = range(40).filter((i) => G.own[i] === s);
    if (G.borc) { if (p.para >= G.borc.m) return { ode: true }; const e = mine.filter((i) => G.ev[i] && GR[KARE[i].g].every((j) => G.ev[j] <= G.ev[i])); const q = mine.filter((i) => !G.ip[i] && !(KARE[i].g < 8 && say(G, KARE[i].g))).sort((a, b) => E.deger(G, s, a) - E.deger(G, s, b)); if (q.length && (!e.length || KARE[q[0]].g > 7 || !tam(G, s, KARE[q[0]].g))) return { ipotek: true, i: q[0] }; if (e.length) return { evsat: true, i: e[0] }; return { iflas: true }; }
    if (G.ph === 'al') { const k = KARE[p.pos]; return p.para >= k.f && (p.para - k.f >= yedek * (E.deger(G, s, p.pos) > k.f * 2 ? 0 : 1) ) && (lv || rnd(3)) ? { al: true } : { acik: true }; }
    if (G.ph === 'zar' && p.hapis) { if (p.kart) return { cikis: true }; if (G.own.includes(-1) && p.para > 300) return { kefalet: true }; }
    if (G.ph === 'bitir' || G.ph === 'zar') {
      const b = mine.filter((i) => KARE[i].t === 'sehir' && G.ev[i] < 5 && tam(G, s, KARE[i].g) && GR[KARE[i].g].every((j) => !G.ip[j] && G.ev[j] >= G.ev[i]) && p.para - KARE[i].ev >= yedek).sort((x, y) => KARE[y].f - KARE[x].f); if (b.length && (lv || !rnd(4))) return { ev: true, i: b[0] };
      const ip = mine.filter((i) => G.ip[i] && p.para - KARE[i].f * .55 > yedek + 200); if (ip.length) return { ipotek: true, i: ip[0] };
      if (G.ph === 'bitir' && lv && !G.denedi && rnd(100) < [0, 35, 60][lv]) { // grubu tamamlayan tek eksik için teklif ver
        for (const g of shuffle(range(8))) { const ek = GR[g].filter((i) => G.own[i] !== s); if (ek.length !== 1 || G.own[ek[0]] < 0 || say(G, g)) continue; const to = G.own[ek[0]], i = ek[0]; let para = Math.min(Math.floor(p.para - yedek), Math.round(KARE[i].f * 1.45 / 10) * 10); if (para < 10) para = 0; const ver = { m: [], para, kart: 0 }; const sw = mine.find((j) => KARE[j].g !== g && !(KARE[j].g < 8 && say(G, KARE[j].g)) && KARE[j].g < 8 && GR[KARE[j].g].some((q) => q !== j && G.own[q] === to)); if (sw !== undefined && rnd(2)) ver.m.push(sw); const al = { m: [i], para: 0, kart: 0 }; if ((ver.m.length || para) && E.kazanc(G, s, { ...ver, to }, al) > 0) return { teklif: { to, ver, al } }; }
      }
      return G.ph === 'zar' ? { zar: true } : { bitir: true };
    }
    return { bitir: true };
  },
};
module.exports = { tapu: E };
