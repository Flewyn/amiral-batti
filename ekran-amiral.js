'use strict';
/* ================= AMİRAL BATTI =================
 * Saldırılan tahta iki oyuncuda da yukarıda ve büyük; ekran rengi ateş edenin rengi. */
EKRAN.amiral = { tema: 'deniz', kur(kok, api) {
const N = 10, label = (c) => 'ABCDEFGHIJ'[Math.floor(c / N)] + (c % N + 1);
let FLEET = api.r.g.fleetDef, V = null, placeKey = '', draft = null, target = null, shotSeen = null, busy = false, seq = 0, topBoard = 'opp', firing = false;
/* ---------- Gemi çizimleri ----------
   Kuşbakışı, burun sağda. Bir kare = 40 birim, renkler tarafın CSS değişkenlerinden gelir. */
const hull = (L, w, f = 'var(--hull)') =>
  `<path d="M6 ${20 - w * .8}Q2 20 6 ${20 + w * .8}L${L - 30} ${20 + w}Q${L - 10} ${20 + w * .75} ${L - 2} 20Q${L - 10} ${20 - w * .75} ${L - 30} ${20 - w}Z" fill="${f}"/>`;
const deck = (L, w) => `<path d="M10 ${20 - w * .8}L${L - 32} ${20 - w}Q${L - 16} ${20 - w * .6} ${L - 10} 20Q${L - 16} ${20 + w * .6} ${L - 32} ${20 + w}L10 ${20 + w * .8}Z" fill="var(--deck)"/>`;
const box = (x, y, w, h, f, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const gun = (x, d = 1, s = 1) => box(d > 0 ? x : x - 17 * s, 20 - 4 * s, 17 * s, 2.4 * s, 'var(--dark)', 1) + box(d > 0 ? x : x - 17 * s, 20 + 1.6 * s, 17 * s, 2.4 * s, 'var(--dark)', 1)
  + box(x - 6 * s, 20 - 6.5 * s, 12 * s, 13 * s, 'var(--hull)', 4 * s) + dot(x, 20, 2.4 * s, 'var(--trim)');
const jet = (x, y) => `<path d="M${x + 11} ${y}L${x + 4} ${y - 1.5}L${x} ${y - 6}H${x - 3}L${x - 1} ${y - 1.5}L${x - 6} ${y - 1}L${x - 8} ${y - 3.5}V${y + 3.5}L${x - 6} ${y + 1}L${x - 1} ${y + 1.5}L${x - 3} ${y + 6}H${x}L${x + 4} ${y + 1.5}Z" fill="var(--trim)"/>`;
const foam = (L, w) => `<path d="M${L - 4} 20Q${L - 22} ${20 - w - 5} ${L - 52} ${20 - w - 2}M${L - 4} 20Q${L - 22} ${20 + w + 5} ${L - 52} ${20 + w + 2}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
const ART = [
  // Uçak gemisi: eğik pist, ada kulesi, uçaklar
  () => foam(200, 14) + `<path d="M6 8L120 8L132 3H168L197 12V28L180 34H24L6 30Z" fill="var(--hull)"/><path d="M10 11L122 11L133 6H166L193 14V26L178 31H26L10 27Z" fill="#4b5666"/>`
    + `<path d="M14 25L150 9" stroke="#fff" stroke-width="1.6" stroke-dasharray="8 5"/><path d="M96 23H188" stroke="#ffd23f" stroke-width="1.6" stroke-dasharray="6 4"/>`
    + box(84, 26, 34, 7, 'var(--hull)') + box(90, 27.5, 14, 4, 'var(--trim)') + dot(111, 29.5, 2, 'var(--dark)') + jet(34, 16) + jet(58, 14) + jet(150, 18) + jet(174, 18),
  // Zırhlı: üç ağır taret
  () => foam(160, 14) + hull(160, 14) + deck(160, 10) + gun(120) + gun(96) + gun(28, -1) + box(50, 11, 30, 18, 'var(--hull)', 5) + box(55, 14, 14, 12, 'var(--trim)', 3) + dot(75, 20, 4, 'var(--dark)') + dot(44, 20, 3.4, 'var(--dark)'),
  // Kruvazör: helikopter pisti
  () => foam(120, 12) + hull(120, 12) + deck(120, 8.5) + `<circle cx="20" cy="20" r="7" fill="none" stroke="var(--dark)" stroke-width="1.6"/><path d="M17.5 16.5v7M22.5 16.5v7M17.5 20h5" stroke="var(--dark)" stroke-width="1.6"/>`
    + box(36, 12, 28, 16, 'var(--hull)', 4) + box(50, 14.5, 10, 11, 'var(--trim)', 3) + dot(42, 20, 3.4, 'var(--dark)') + gun(80, 1, .9),
  // Denizaltı: ince gövde, yelken, pervane
  () => `<path d="M4 12V28M1 14L8 26M8 14L1 26" stroke="var(--trim)" stroke-width="2" opacity=".8"/><path d="M12 9L22 17V23L12 31Z" fill="var(--dark)"/><path d="M8 20C18 11 34 10 52 10H92C108 10 117 15 117 20S108 30 92 30H52C34 30 18 29 8 20Z" fill="var(--hull)"/>`
    + `<path d="M22 17Q60 11 104 15" stroke="var(--deck)" stroke-width="2.4" fill="none" opacity=".75" stroke-linecap="round"/><path d="M72 4V36H79V4Z" fill="var(--dark)"/><ellipse cx="72" cy="20" rx="13" ry="5.5" fill="var(--dark)"/><ellipse cx="74" cy="20" rx="7" ry="2.8" fill="var(--trim)"/>` + dot(44, 20, 3, 'var(--dark)') + dot(96, 20, 2.5, 'var(--dark)'),
  // Muhrip: küçük ve çevik
  () => foam(80, 10) + hull(80, 10) + deck(80, 7) + gun(50, 1, .75) + box(22, 13.5, 18, 13, 'var(--hull)', 3) + box(30, 15.5, 7, 9, 'var(--trim)', 2) + dot(15, 20, 3, 'var(--dark)'),
];
function shipSvg(i, v) {
  const L = FLEET[i].len * 40;
  return `<svg viewBox="0 0 ${v ? `40 ${L}` : `${L} 40`}" aria-hidden="true">${v ? `<g transform="translate(40 0) rotate(90)">${ART[i]()}</g>` : ART[i]()}</svg>`;
}

/* ---------- Tahta bileşeni ---------- */
function makeBoard(root, name) {
  const labels = (cls, f) => {
    const d = document.createElement('div'); d.className = 'labels ' + cls; d.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < N; i++) { const s = document.createElement('span'); s.textContent = f(i); d.append(s); }
    return d;
  };
  const xs = labels('x', (i) => i + 1), ys = labels('y', (i) => 'ABCDEFGHIJ'[i]);
  const sea = document.createElement('div'); sea.className = 'sea';
  const grid = document.createElement('div'); grid.className = 'cells';
  const cells = Array.from({ length: N * N }, (_, c) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cell'; b.dataset.v = 0; b.tabIndex = c ? -1 : 0;
    grid.append(b); return b;
  });
  grid.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.key];
    const c = cells.indexOf(document.activeElement);
    if (!d || c < 0) return;
    e.preventDefault();
    const t = c + d;
    if (t < 0 || t >= N * N || (Math.abs(d) === 1 && Math.floor(t / N) !== Math.floor(c / N))) return;
    cells[c].tabIndex = -1; cells[t].tabIndex = 0; cells[t].focus();
  });
  sea.append(grid); root.append(xs, ys, sea);
  // overflow:clip bilmeyen eski tarayıcıda odaklanma tahtayı içten kaydırabilir; geri al
  sea.addEventListener('scroll', () => { sea.scrollLeft = sea.scrollTop = 0; });
  const words = ['boş', 'karavana', 'isabet', 'batık'];
  let drawn = '';
  return {
    sea, cells, root,
    setCells(v) {
      cells.forEach((b, c) => { b.dataset.v = v[c]; b.setAttribute('aria-label', `${name} ${label(c)}, ${words[v[c]]}`); });
    },
    mark(c) {
      cells.forEach((b, i) => {
        b.classList.toggle('target', i === c);
        b.classList.toggle('line', c !== null && i !== c && (i % N === c % N || Math.floor(i / N) === Math.floor(c / N)));
      });
      [...xs.children].forEach((s, i) => s.classList.toggle('on', c !== null && i === c % N));
      [...ys.children].forEach((s, i) => s.classList.toggle('on', c !== null && i === Math.floor(c / N)));
    },
    // fleet içinde null = konumu bilinmeyen gemi. Değişmediyse yeniden çizme (salınım baştan başlamasın).
    setShips(fleet, sunk = [], ghost = false, force = false) {
      const key = JSON.stringify([fleet, sunk, ghost]);
      if (key === drawn && !force) return;
      drawn = key;
      sea.querySelectorAll('.ship').forEach((s) => s.remove());
      (fleet || []).forEach((sh, i) => {
        if (!sh) return;
        const kutu = document.createElement('div'); kutu.className = 'ship' + (sunk[i] ? ' wreck' : ghost ? ' ghost' : ''); kutu.dataset.i = i; pose(kutu, sh, i); sea.append(kutu);
      });
    },
    center(c) { const r = cells[c].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width }; },
  };
}
function pose(el, sh, i) {
  const L = FLEET[i].len * 10;
  if (el.dataset.v !== String(sh.v)) { el.dataset.v = sh.v; el.innerHTML = shipSvg(i, sh.v); }
  Object.assign(el.style, { left: sh.x * 10 + '%', top: sh.y * 10 + '%', width: (sh.v ? 10 : L) + '%', height: (sh.v ? L : 10) + '%' });
}

const boards = el('div', 'boards'), wrap = { opp: el('div', 'wrap top'), mine: el('div', 'wrap bot') }, cap = { opp: el('p', 'cap'), mine: el('p', 'cap') }, bd = { opp: el('div', 'board'), mine: el('div', 'board') }, panel = el('div', 'panel');
for (const k of ['opp', 'mine']) wrap[k].append(cap[k], bd[k]);
const bFire = btn('main', 'Kare seç', () => { if (target !== null) fire(target); }), bReady = btn('main', 'Hazırım', () => { if (!V.me.ready) api.act({ fleet: draft }); }), bMix = btn('', 'Karıştır', () => { draft = randomFleet(); editShips(); }), pb = el('div', 'placeBtns'), liste = el('ul', 'fleet');
pb.append(bReady, bMix); panel.append(bFire, pb, liste); boards.append(wrap.opp, wrap.mine, panel); kok.append(boards);
const opp = makeBoard(bd.opp, 'Rakip'), mine = makeBoard(bd.mine, 'Filon'), ben = Math.max(0, api.seat); bd.opp.dataset.s = 1 - ben; bd.mine.dataset.s = ben;
function showTop(which, animate) {
  if (which === topBoard) return; topBoard = which; const els = [wrap.opp, wrap.mine], old = els.map((e) => e.getBoundingClientRect());
  els[0].className = 'wrap ' + (which === 'opp' ? 'top' : 'bot'); els[1].className = 'wrap ' + (which === 'mine' ? 'top' : 'bot'); if (!animate || calm) return;
  els.forEach((e, i) => { const a = old[i], b = e.getBoundingClientRect(); if (a.width && b.width) e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.6,0,.2,1)' }); });
}
/* ---------- Yerleştirme ---------- */
const rect = (s, i) => ({ x0: s.x, y0: s.y, x1: s.x + (s.v ? 0 : FLEET[i].len - 1), y1: s.y + (s.v ? FLEET[i].len - 1 : 0) });
// Dikdörtgen çakışma testi; temas yasaksa gemi 1 kare şişirilir. Sunucu ayrıca doğrular.
function fits(list, i, s) {
  const a = rect(s, i), g = V.touch ? 0 : 1;
  if (a.x0 < 0 || a.y0 < 0 || a.x1 >= N || a.y1 >= N) return false;
  return list.every((o, j) => {
    if (j === i || !o) return true;
    const b = rect(o, j);
    return a.x0 - g > b.x1 || a.x1 + g < b.x0 || a.y0 - g > b.y1 || a.y1 + g < b.y0;
  });
}
function randomFleet() {
  for (;;) { // nadiren sıkışır; sıkışırsa baştan
    const list = [];
    for (let i = 0; i < FLEET.length; i++) for (let k = 0; k < 200; k++) {
      const s = { x: Math.random() * N | 0, y: Math.random() * N | 0, v: Math.random() < .5 };
      if (fits(list, i, s)) { list[i] = s; break; }
    }
    if (FLEET.every((_, i) => list[i])) return list;
  }
}
const nope = (el) => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); };
function rotate(kutu, i) {
  const s = draft[i], len = FLEET[i].len;
  // Olduğu yerde sığmazsa eksen boyunca kaydırarak en yakın uygun yeri ara
  for (let k = 0; k < len * 2; k++) {
    const d = (k % 2 ? -1 : 1) * Math.ceil(k / 2);
    const t = s.v ? { x: s.x + d, y: s.y, v: false } : { x: s.x, y: s.y + d, v: true };
    if (fits(draft, i, t)) { draft[i] = t; return pose(kutu, t, i); }
  }
  nope(kutu); toast('Burada dönecek yer yok, önce gemiyi taşı.');
}
function editShips() {
  mine.setShips(draft, [], false, true);
  mine.sea.querySelectorAll('.ship').forEach((kutu) => {
    const i = +kutu.dataset.i;
    kutu.tabIndex = 0; kutu.setAttribute('role', 'button');
    kutu.setAttribute('aria-label', `${FLEET[i].name}, ok tuşlarıyla taşı, R ile döndür`);
    kutu.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) {
        e.preventDefault();
        const t = { ...draft[i], x: draft[i].x + d[0], y: draft[i].y + d[1] };
        if (fits(draft, i, t)) { draft[i] = t; pose(kutu, t, i); } else nope(kutu);
      } else if (['r', 'R', 'Enter', ' '].includes(e.key)) { e.preventDefault(); rotate(kutu, i); }
    });
    kutu.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      kutu.setPointerCapture(e.pointerId);
      const size = mine.sea.clientWidth / N, from = { ...draft[i] }, px = e.clientX, py = e.clientY;
      const maxX = N - (from.v ? 1 : FLEET[i].len), maxY = N - (from.v ? FLEET[i].len : 1);
      let moved = false, cur = from;
      const move = (ev) => {
        const dx = ev.clientX - px, dy = ev.clientY - py;
        if (!moved && Math.hypot(dx, dy) < 8) return; // 8 px altı: sürükleme değil dokunma
        moved = true; kutu.classList.add('drag');
        const cl = (a, m) => Math.min(m, Math.max(0, a));
        cur = { ...from, x: cl(from.x + Math.round(dx / size), maxX), y: cl(from.y + Math.round(dy / size), maxY) };
        pose(kutu, cur, i); kutu.classList.toggle('bad', !fits(draft, i, cur));
      };
      const end = (ev) => {
        kutu.removeEventListener('pointermove', move); kutu.removeEventListener('pointerup', end); kutu.removeEventListener('pointercancel', end);
        kutu.classList.remove('drag', 'bad');
        if (!draft) return;
        if (!moved) { if (ev.type === 'pointerup') rotate(kutu, i); return; }
        if (ev.type === 'pointerup' && fits(draft, i, cur)) draft[i] = cur; else { pose(kutu, from, i); nope(kutu); }
      };
      kutu.addEventListener('pointermove', move); kutu.addEventListener('pointerup', end); kutu.addEventListener('pointercancel', end);
    });
  });
}


const canFire = (c) => V && !busy && V.phase === 'battle' && V.myTurn && topBoard === 'opp' && V.opp.board[c] === 0;
function aim(c) { target = c; opp.mark(c); bFire.disabled = c === null; bFire.textContent = c !== null ? `${label(c)} ateş!` : V && V.myTurn ? 'Kare seç' : 'Bekle'; }
async function fire(c) { if (firing || !canFire(c)) return; firing = true; aim(null); await api.act({ cell: c }); firing = false; }
opp.cells.forEach((b, c) => b.addEventListener('click', () => { if (!canFire(c)) return; if (!coarse || target === c) fire(c); else aim(c); }));
function fleetList(side, sunk) { liste.replaceChildren(...FLEET.map((f, i) => { const li = el('li', (side ? 'red' : 'blue') + (sunk[i] ? ' gone' : '')); li.innerHTML = shipSvg(i, false); li.append(f.name); return li; })); }
const shotText = (l) => `${l.mine ? 'Sen' : 'Rakip'} ${label(l.cell)}: ` + (l.kind === 'miss' ? 'karavana.' : l.kind === 'hit' ? 'isabet!' : `${l.ship} battı!`);
function renderPlace() {
  const editing = !V.me.ready; shotSeen = 0; api.tema(ben ? 'kizil' : 'deniz'); showTop('mine', false); bFire.hidden = liste.hidden = true; pb.hidden = !editing;
  if (!draft) draft = V.me.fleet || randomFleet(); const key = 'p' + editing; if (placeKey !== key) { placeKey = key; mine.setCells(Array(100).fill(0)); opp.setCells(Array(100).fill(0)); if (editing) editShips(); else mine.setShips(draft, [], false, true); }
  mine.sea.classList.toggle('edit', editing); api.soz(editing ? 'Filonu yerleştir' : 'Rakip yerleştiriyor', editing ? 'Sürükle: taşı. Dokun: döndür.' : 'O da hazır olunca savaş başlar.');
}
async function playShot(l) {
  const id = ++seq, board = l.mine ? opp : mine; busy = true; api.sure(null); aim(null); showTop(l.mine ? 'opp' : 'mine', false); const to = board.center(l.cell);
  if (!calm) { fx.shell({ x: innerWidth / 2, y: l.mine ? innerHeight + 20 : -20 }, to, 480); sfx.fire(); await wait(480); if (id !== seq) return; }
  const { me, opp: o } = V, b = l.mine ? o : me; board.setCells(b.board);
  if (l.mine) opp.setShips(o.fleet && o.fleet.map((s, i) => (o.sunk[i] ? s : null)), o.sunk); else mine.setShips(me.fleet, me.sunk);
  api.soz(l.kind === 'miss' ? 'Karavana' : l.kind === 'hit' ? 'İsabet!' : `${l.ship} battı!`, shotText(l));
  if (l.kind === 'miss') { fx.splash(to); sfx.splash(); } else {
    fx.boom(to, l.kind === 'sunk' ? 1.3 : 1); sfx.boom(0);
    if (l.kind === 'sunk') { const i = FLEET.findIndex((f) => f.name === l.ship), s = b.fleet && b.fleet[i]; if (s) for (let k = 0; k < FLEET[i].len; k++) { const c = s.v ? (s.y + k) * N + s.x : s.y * N + s.x + k; fx.boom(board.center(c), .8, .2 + k * .14); sfx.boom(.2 + k * .14); } }
    boards.classList.remove('shake'); void boards.offsetWidth; boards.classList.add('shake'); if (!l.mine && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(l.kind === 'sunk' ? [90, 60, 90, 60, 220] : 90);
  }
  await wait(l.kind === 'sunk' ? 1700 : l.kind === 'hit' ? 1150 : 950); if (id !== seq) return; busy = false; settle();
}
function settle() {
  const { me, opp: o, last } = V, battle = V.phase === 'battle', my = V.myTurn, side = battle ? (my ? ben : 1 - ben) : api.r.sonuc && api.r.sonuc.win[0] === ben ? ben : 1 - ben;
  opp.setCells(o.board); mine.setCells(me.board); opp.setShips(o.fleet, o.sunk, !battle); mine.setShips(me.fleet, me.sunk); api.tema(side ? 'kizil' : 'deniz'); showTop(battle && !my ? 'mine' : 'opp', true);
  bFire.hidden = !battle || !coarse; pb.hidden = true; liste.hidden = false; opp.sea.classList.toggle('aim', battle && my); aim(battle && my && target !== null && !o.board[target] ? target : null); fleetList(1 - ben, o.sunk); api.sure(api.r.remainMs);
  api.soz(battle ? (my ? 'Ateş sırası sende' : `${api.ad(1 - ben)} nişan alıyor`) : 'Oyun bitti', last ? (battle ? shotText(last) : `${V.fired} atışta ${V.hits} isabet.`) : my ? 'Vurmak istediğin kareyi seç.' : 'Filon ateş altında.');
}
return {
  kendi: true, ek: (i, g) => `${(i === ben ? g.me : g.opp).sunk.filter((x) => !x).length} gemi`, bitir() { seq++; api.tema('deniz'); },
  guncelle(g) {
    V = g; cap.mine.textContent = 'Senin filon'; cap.opp.textContent = `${api.ad(1 - ben)} filosu`; const place = g.phase === 'placing'; boards.classList.toggle('place', place); wrap.opp.hidden = place; if (place) return renderPlace();
    const l = g.last, fresh = shotSeen !== null && g.shotNo === shotSeen + 1 && l && !document.hidden; shotSeen = g.shotNo; draft = null; placeKey = ''; mine.sea.classList.remove('edit'); if (fresh) playShot(l); else if (!busy) settle(); else api.sure(null);
  },
};
} };
