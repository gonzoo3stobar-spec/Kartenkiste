// Tab "Leben": start screen (deck, mode, players, starting life), the game screen (panels per player or one panel for the user),
// the counter drawer, the game menu and the end sheet. Rules and state: life.js. UI text German.

import * as store from './store.js';
import * as life from './life.js';
import { deckList } from './decks.js';

let h = null;            // { openSheet, closeSheet, toast, esc, imgUrl }
let view = 'start';      // 'start' | 'game' (stays 'game' when the user switches tabs and comes back; a reload starts at 'start')
let prefs = {};
let panels = [];         // [{ i, el }] of the shown game
const deltas = new Map();
let holding = false, endTimer = 0, pickTimer = 0;
const MINUS = '−';
const el = () => document.getElementById('screen-life');
const fmt = n => (n < 0 ? MINUS + Math.abs(n) : String(n));
const short = s => { const t = String(s); return t.length > 9 ? t.slice(0, 8) + '…' : t; };

export function initLifeUi(helpers) { h = helpers; }
export async function loadLifeState() { await life.loadLive(); prefs = await life.loadPrefs(); }
export const inGame = () => view === 'game' && !!life.getLive();

export function renderLife() {
  if (view === 'game' && life.getLive()) renderGame(); else { view = 'start'; renderStart(); }
}
/** the user leaves the tab: let the screen sleep again, close what is open */
export function leaveLife() {
  releaseLock();
  document.body.classList.remove('playing');
  closeOverlay();
  clearTimeout(pickTimer); clearTimeout(endTimer);
  for (const d of deltas.values()) clearTimeout(d.t);
  deltas.clear();
}
/** the store changed (a backup was loaded ...): redraw the start screen only */
export function refreshLife() { if (view === 'start') renderStart(); }

// ---- wake lock ---------------------------------------------------------------------------------------------------------------
let lock = null, wantLock = false, acquiring = false;
async function acquireLock() {
  wantLock = true;
  if (!('wakeLock' in navigator) || lock || acquiring || document.hidden) return;
  acquiring = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
  acquiring = false;
}
function releaseLock() { wantLock = false; try { lock?.release(); } catch { /* */ } lock = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantLock) acquireLock(); });
export const wakeState = () => ({ want: wantLock, held: !!lock });

// ---- start screen ------------------------------------------------------------------------------------------------------------
function art(cardId) { return cardId ? `<img crossorigin="anonymous" alt="" src="${h.imgUrl(cardId, 'art_crop')}">` : ''; }
function renderStart() {
  releaseLock();
  document.body.classList.remove('playing');
  const root = el(), esc = h.esc, g = life.getLive();
  const decks = deckList();
  let deckId = prefs.deckId !== undefined && (prefs.deckId === null || store.decks.has(prefs.deckId)) ? prefs.deckId : null;
  if (deckId && !store.decks.has(deckId)) deckId = null;
  const mode = prefs.mode === 'solo' ? 'solo' : 'table';
  const sel = { deckId, mode, players: prefs.players || life.DEFAULT_PLAYERS, opponents: prefs.opponents || life.DEFAULT_OPPONENTS, life: prefs.life || life.DEFAULT_LIFE };
  const mins = g ? Math.max(0, Math.round((Date.now() - g.startedAt) / 60000)) : 0;
  const row = (id, title, sub, img) => `<li data-deck="${esc(id)}" class="${sel.deckId === (id || null) ? 'on' : ''}" role="radio" aria-checked="${sel.deckId === (id || null)}">
      <span class="lart">${img}</span><span class="linfo"><b>${esc(title)}</b><span class="small">${esc(sub)}</span></span></li>`;
  root.innerHTML = `<div class="life-start">
    <div class="coll-head"><h2>Leben</h2></div>
    ${g ? `<div class="box life-resume"><b>Ein Spiel läuft noch.</b>
      <div class="small">${g.mode === 'solo' ? `Nur deine Lebenspunkte, ${g.n - 1} ${g.n === 2 ? 'Gegner' : 'Gegner'}` : `Ganzer Tisch, ${g.n} Spieler`}${g.deckName ? ` · ${esc(g.deckName)}` : ' · ohne Deck'} · vor ${mins} ${mins === 1 ? 'Minute' : 'Minuten'} gestartet</div>
      <div class="buttons"><button class="primary" data-act="resume">Spiel fortsetzen</button></div></div>` : ''}
    <h3>Mit welchem Deck spielst du?</h3>
    <ul class="life-decks" role="radiogroup">
      ${decks.map(d => row(d.id, d.name, life.recordText(life.deckStats(d.id)), art(d.commanders[0]?.card_id))).join('')}
      ${row('', 'Ohne Deck spielen', 'Solche Spiele werden nicht gezählt.', '')}
    </ul>
    ${decks.length ? '' : '<p class="small">Du hast noch kein Deck. Lege im Reiter „Decks“ eines an, dann zählt die App deine Siege und Niederlagen.</p>'}
    <h3>Wie spielt ihr?</h3>
    <div class="seg modes" data-modes>
      <button data-mode="table" class="${sel.mode === 'table' ? 'on' : ''}"><b>Ganzer Tisch auf diesem Handy</b><span class="small">Alle Spieler tippen auf demselben Handy.</span></button>
      <button data-mode="solo" class="${sel.mode === 'solo' ? 'on' : ''}"><b>Nur meine Lebenspunkte</b><span class="small">Jeder hat sein eigenes Handy.</span></button>
    </div>
    <div data-table ${sel.mode === 'table' ? '' : 'hidden'}><h3>Wie viele Spieler?</h3>
      <div class="seg" data-players>${[2, 3, 4, 5, 6].map(n => `<button data-n="${n}" class="${sel.players === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div data-solo ${sel.mode === 'solo' ? '' : 'hidden'}><h3>Wie viele Gegner hast du?</h3>
      <div class="seg" data-opps>${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${sel.opponents === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <h3>Mit wie vielen Lebenspunkten startet ihr?</h3>
    <div class="seg" data-lives>${[20, 30, 40].map(n => `<button data-n="${n}" class="${sel.life === n ? 'on' : ''}">${n}</button>`).join('')}
      <input type="number" inputmode="numeric" min="1" max="999" data-life value="${sel.life}" aria-label="Eigene Zahl"></div>
    <div class="buttons"><button class="primary startbtn" data-act="start">Spiel starten</button></div>
  </div>`;
  const q = s => root.querySelector(s);
  const mark = (box, n) => box.querySelectorAll('button[data-n]').forEach(b => b.classList.toggle('on', Number(b.dataset.n) === n));
  q('[data-act=resume]')?.addEventListener('click', () => { view = 'game'; renderLife(); });
  root.querySelectorAll('[data-deck]').forEach(li => li.addEventListener('click', () => {
    sel.deckId = li.dataset.deck || null;
    root.querySelectorAll('[data-deck]').forEach(x => { const on = (x.dataset.deck || null) === sel.deckId; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
  }));
  root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    sel.mode = b.dataset.mode;
    root.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b));
    q('[data-table]').hidden = sel.mode !== 'table'; q('[data-solo]').hidden = sel.mode !== 'solo';
  }));
  q('[data-players]').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) { sel.players = Number(b.dataset.n); mark(q('[data-players]'), sel.players); } });
  q('[data-opps]').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) { sel.opponents = Number(b.dataset.n); mark(q('[data-opps]'), sel.opponents); } });
  q('[data-lives]').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) { sel.life = Number(b.dataset.n); q('[data-life]').value = sel.life; mark(q('[data-lives]'), sel.life); } });
  q('[data-life]').addEventListener('input', e => { const n = Math.round(Number(e.target.value)); if (n >= 1) sel.life = Math.min(999, n); mark(q('[data-lives]'), sel.life); });
  q('[data-act=start]').addEventListener('click', async () => {
    if (life.getLive() && !confirm('Das laufende Spiel wird verworfen. Ein neues Spiel starten?')) return;
    const deck = sel.deckId ? store.decks.get(sel.deckId) : null;
    prefs = { deckId: deck ? deck.id : null, mode: sel.mode, players: sel.players, opponents: sel.opponents, life: sel.life };
    life.savePrefs(prefs);
    life.setLive(life.newGame({ mode: sel.mode, players: sel.players, opponents: sel.opponents, startLife: sel.life, deck }));
    view = 'game';
    renderLife();
  });
}

// ---- game screen -------------------------------------------------------------------------------------------------------------
function panelHtml(g, i, rot, showArt) {
  const esc = h.esc;
  return `<div class="lp${rot ? ' rot' : ''}${i === 0 ? ' own' : ''}" data-i="${i}" style="--c:${life.COLORS[i % life.COLORS.length]}">
    ${showArt && i === 0 && g.art ? `<img class="lp-art" crossorigin="anonymous" alt="" src="${h.imgUrl(g.art, 'art_crop')}">` : ''}
    <div class="lp-shade"></div><div class="lp-tap" data-tap></div>
    ${life.solo(g) ? `<div class="lp-name solo-name">${esc(g.deckName || 'Dein Spiel')}</div>` : `<button class="lp-name" data-act="name">${esc(g.players[i].name)}</button>`}
    <span class="lp-hint l">${MINUS}</span><span class="lp-hint r">+</span>
    <div class="lp-mid"><div class="lp-num"><span data-life>0</span><span class="lp-delta" data-delta></span></div><div class="lp-state" data-state></div></div>
    <div class="lp-chips" data-chips></div>
    <button class="lp-ctr" data-act="ctr" aria-label="Zähler für ${esc(g.players[i].name)}">Zähler</button>
    <div class="lp-start" data-start>Beginnt!</div>
  </div>`;
}
function renderGame() {
  const g = life.getLive(), root = el();
  document.body.classList.add('playing');
  const rows = life.layout(g);
  root.innerHTML = `<div class="life-game n${g.n} ${life.solo(g) ? 'solo' : 'table'}" style="--rows:${rows.length}">
    ${rows.map(r => `<div class="life-row c${r.cells.length}">${r.cells.map(i => panelHtml(g, i, r.rot, true)).join('')}</div>`).join('')}
    <button class="life-menu" data-act="menu" aria-label="Spielmenü">Menü</button></div>`;
  const game = root.querySelector('.life-game');
  game.addEventListener('contextmenu', e => e.preventDefault());
  root.querySelectorAll('.lp-art').forEach(im => im.addEventListener('error', () => im.remove()));   // offline and never seen: plain colour
  panels = [...root.querySelectorAll('.lp')].map(p => ({ i: Number(p.dataset.i), el: p }));
  for (const p of panels) bindPanel(p);
  root.querySelector('[data-act=menu]').addEventListener('click', openMenu);
  paint();
  acquireLock();
}

function paint() {
  const g = life.getLive();
  if (!g) return;
  for (const { i, el: p } of panels) {
    const pl = g.players[i], st = life.status(g, i);
    p.querySelector('[data-life]').textContent = fmt(pl.life);
    const nm = p.querySelector('button.lp-name'); if (nm) nm.textContent = pl.name;
    p.classList.toggle('out', st.out);
    p.querySelector('[data-state]').textContent = st.out ? (life.REASON_TEXT[st.reason] || 'ausgeschieden') : '';
    const chips = [];
    if (pl.poison) chips.push(['Gift ' + pl.poison, pl.poison >= 7 ? 'warn' : '']);
    pl.cmd.forEach((n, j) => { if (n && j !== i) chips.push([`⚔ ${n} von ${short(g.players[j].name)}`, n >= 15 ? 'warn' : '']); });
    if (pl.tax) chips.push(['Steuer ' + pl.tax, '']);
    if (pl.xp) chips.push(['Erfahrung ' + pl.xp, '']);
    if (pl.energy) chips.push(['Energie ' + pl.energy, '']);
    p.querySelector('[data-chips]').innerHTML = chips.map(([t, c]) => `<span class="chip2 ${c}">${h.esc(t)}</span>`).join('');
  }
}

function showDelta(i, d) {
  const p = panels.find(x => x.i === i); if (!p) return;
  const cur = deltas.get(i) || { acc: 0, t: 0 };
  cur.acc += d;
  clearTimeout(cur.t);
  const node = p.el.querySelector('[data-delta]');
  node.textContent = cur.acc === 0 ? '±0' : (cur.acc > 0 ? '+' : MINUS) + Math.abs(cur.acc);
  node.classList.add('on');
  cur.t = setTimeout(() => { node.classList.remove('on'); cur.acc = 0; }, 2000);
  deltas.set(i, cur);
}
/** after any change: repaint, save, look at the end of the game later (not while a finger is down or a drawer is open) */
function changed() {
  paint();
  life.save();
  clearTimeout(endTimer);
  endTimer = setTimeout(checkEnd, 700);
}
function checkEnd() {
  const g = life.getLive();
  if (!g || view !== 'game' || document.getElementById('life-ov') || !document.getElementById('sheet').hidden) return;
  if (holding) { endTimer = setTimeout(checkEnd, 400); return; }
  const s = life.suggestion(g);
  if (!s) { g.offered = null; return; }
  if (g.offered === s || !g.deckId) return;
  g.offered = s; life.save();
  openEnd(s);
}

function bindPanel({ i, el: p }) {
  const tap = p.querySelector('[data-tap]'), rot = p.classList.contains('rot');
  let t = 0, t0 = 0, sign = 1, down = false;
  const bump = d => { life.changeLife(life.getLive(), i, d); showDelta(i, d); changed(); };
  const tick = () => {
    const el = performance.now() - t0, step = el > 1000 ? 10 : 1;
    bump(sign * step);
    t = setTimeout(tick, el > 1000 ? 260 : 120);
  };
  const stop = () => { clearTimeout(t); if (down) { down = false; holding = false; } };
  tap.addEventListener('pointerdown', e => {
    if (down || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { tap.setPointerCapture(e.pointerId); } catch { /* */ }
    const r = tap.getBoundingClientRect();
    let rel = (e.clientX - r.left) / r.width;
    if (rot) rel = 1 - rel;   // the rotated player's right hand is on the left of the screen
    sign = rel >= 0.5 ? 1 : -1;
    down = true; holding = true; t0 = performance.now();
    bump(sign);
    t = setTimeout(tick, 450);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) tap.addEventListener(ev, stop);
  p.querySelector('[data-act=ctr]').addEventListener('click', () => openDrawer(i, rot));
  p.querySelector('[data-act=name]')?.addEventListener('click', () => rename(i));
}
function rename(i) {
  const g = life.getLive(), pl = g.players[i];
  const v = prompt('Name', pl.name);
  if (v === null) return;
  pl.name = v.trim().slice(0, 20) || (i === 0 ? 'Du' : `${life.solo(g) ? 'Gegner' : 'Spieler'} ${life.solo(g) ? i : i + 1}`);
  changed();
}

// ---- overlays (counter drawer, menu) -------------------------------------------------------------------------------------------
function openOverlay(html, { rot = false, cls = '' } = {}) {
  closeOverlay();
  const ov = document.createElement('div');
  ov.id = 'life-ov'; ov.className = 'life-ov ' + cls + (rot ? ' rot' : '');
  ov.innerHTML = html;
  document.body.appendChild(ov);
  return ov;
}
function closeOverlay() { document.getElementById('life-ov')?.remove(); }

const COUNTERS = [['poison', 'Giftmarken', 1, 'ab 10 verloren'], ['tax', 'Commander-Steuer', 2, 'je 2 mehr'], ['xp', 'Erfahrungsmarken', 1, ''], ['energy', 'Energie', 1, '']];
function openDrawer(i, rot) {
  const g = life.getLive(), esc = h.esc, pl = g.players[i];
  const others = g.players.map((p, j) => j).filter(j => j !== i);
  const stepRow = (key, label, sub, step, extra = '') => `<div class="lrow"><span class="lname">${extra || esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>
    <span class="lstep"><button data-k="${key}" data-d="${-step}" aria-label="${esc(label)} weniger">${MINUS}</button><b data-v="${key}">0</b><button data-k="${key}" data-d="${step}" aria-label="${esc(label)} mehr">+</button></span></div>`;
  const ov = openOverlay(`<div class="life-drawer">
    <div class="ldh"><b>${esc(pl.name)}</b><span class="ldlife" data-dl></span></div>
    ${COUNTERS.slice(0, 1).map(([k, l, s, sub]) => stepRow(k, l, sub, s)).join('')}
    <h3>Commander-Schaden${g.cmdLife ? '' : ' (zieht keine Lebenspunkte ab)'}</h3>
    ${others.map(j => stepRow('c' + j, 'Commander-Schaden von ' + g.players[j].name, 'ab 21 verloren', 1, life.solo(g) ? `<button class="lbtn" data-rn="${j}">${esc(g.players[j].name)} ✎</button>` : `von ${esc(g.players[j].name)}`)).join('')}
    <h3>Weitere Zähler</h3>
    ${COUNTERS.slice(1).map(([k, l, s, sub]) => stepRow(k, l, sub, s)).join('')}
    <div class="buttons"><button class="primary" data-act="done">Fertig</button></div></div>`, { rot, cls: 'drawer' });
  const sync = () => {
    ov.querySelector('[data-dl]').textContent = fmt(pl.life) + ' Lebenspunkte';
    for (const [k] of COUNTERS) ov.querySelector(`[data-v=${k}]`).textContent = pl[k];
    for (const j of others) { const b = ov.querySelector(`[data-v=c${j}]`); b.textContent = pl.cmd[j]; b.classList.toggle('bad', pl.cmd[j] >= life.CMD_OUT); }
    ov.querySelector('[data-v=poison]').classList.toggle('bad', pl.poison >= life.POISON_OUT);
  };
  sync();
  ov.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'done') { closeOverlay(); changed(); return; }
    if (b.dataset.rn) { rename(Number(b.dataset.rn)); const j = Number(b.dataset.rn); b.textContent = g.players[j].name + ' ✎'; return; }
    const d = Number(b.dataset.d), k = b.dataset.k;
    if (!k) return;
    if (k[0] === 'c') { const j = Number(k.slice(1)), real = life.changeCmd(g, i, j, d); if (real && g.cmdLife) showDelta(i, -real); }
    else life.changeCounter(g, i, k, d);
    sync(); paint(); life.save();
  });
}

function openMenu() {
  const g = life.getLive();
  const ov = openOverlay(`<div class="life-menu-body"><h2>Spielmenü</h2>
    ${life.solo(g) ? '' : '<button data-act="first">Startspieler auslosen</button>'}
    <button data-act="restart">Neu starten</button>
    <label class="check lsw"><input type="checkbox" data-cmdlife ${g.cmdLife ? 'checked' : ''}> Commander-Schaden zieht Lebenspunkte ab</label>
    <button class="danger" data-act="end">Spiel beenden</button>
    <button class="primary" data-act="close">Weiterspielen</button></div>`, { cls: 'menu' });
  ov.addEventListener('click', e => {
    if (e.target === ov) { closeOverlay(); return; }
    const a = e.target.closest('button')?.dataset.act;
    if (a === 'close') closeOverlay();
    else if (a === 'first') { closeOverlay(); drawFirst(); }
    else if (a === 'restart') {
      if (!confirm('Das Spiel neu starten? Alle Lebenspunkte und Zähler gehen auf den Anfang zurück.')) return;
      life.restart(g); closeOverlay(); changed();
    } else if (a === 'end') { closeOverlay(); openEnd(life.suggestion(g)); }
  });
  ov.querySelector('[data-cmdlife]').addEventListener('change', e => { g.cmdLife = e.target.checked; life.save(); });
}

function drawFirst() {
  const g = life.getLive(), target = life.randomStarter(g);
  clearTimeout(pickTimer);
  const mark = k => panels.forEach(p => p.el.classList.toggle('pick', p.i === k));
  let k = Math.floor(Math.random() * g.n), steps = 0;
  const total = g.n * 2 + ((target - k + g.n) % g.n);
  const step = () => {
    mark(k % g.n);
    if (steps >= total) { pickTimer = setTimeout(() => mark(-1), 3000); return; }
    k++; steps++;
    pickTimer = setTimeout(step, 90 + steps * 12);
  };
  step();
}

// ---- end sheet ---------------------------------------------------------------------------------------------------------------
function openEnd(hint) {
  const g = life.getLive();
  if (!g || !document.getElementById('sheet').hidden) return;
  const counted = !!(g.deckId && store.decks.has(g.deckId));
  const text = hint === 'loss' ? 'Du bist ausgeschieden. Hast du das Spiel verloren?' : hint === 'win' ? 'Alle anderen sind ausgeschieden. Hast du das Spiel gewonnen?' : 'Wie ist das Spiel ausgegangen?';
  const b = h.openSheet(`<h2>Spiel beenden</h2>
    ${counted ? `<p>${text}</p><div class="buttons stack">
      <button class="${hint === 'win' ? 'primary' : ''}" data-r="win">Gewonnen</button>
      <button class="${hint === 'loss' ? 'primary' : ''}" data-r="loss">Verloren</button>
      <button data-r="skip">Nicht werten</button></div>`
    : `<p>Ohne Deck wird das Spiel nicht gezählt.</p><div class="buttons stack"><button class="primary" data-r="skip">Spiel beenden</button></div>`}`);
  b.onclick = async e => {
    const r = e.target.closest('button[data-r]')?.dataset.r;
    if (!r) return;
    h.closeSheet(true);
    await finish(r);
  };
}
async function finish(result) {
  const g = life.getLive();
  if (!g) return;
  clearTimeout(endTimer);
  let msg = 'Das Spiel ist beendet. Es wurde nicht gezählt.';
  if ((result === 'win' || result === 'loss') && g.deckId && store.decks.has(g.deckId)) {
    await store.saveGame(life.record(g, result));
    msg = result === 'win' ? 'Gezählt: gewonnen.' : 'Gezählt: verloren.';
  }
  await life.clearLive();
  closeOverlay();
  view = 'start';
  renderLife();
  window.scrollTo(0, 0);
  h.toast(msg);
}
