// Tab "Leben": start screen (deck, mode, players, starting life), the game screen (panels per player or one panel for the user),
// the counter drawer, the game menu and the end sheet. Rules and state: life.js. UI text German.

import * as store from './store.js';
import * as life from './life.js';
import { deckList } from './decks.js';
import { findCards, cardsReady } from './typing.js';
import * as fx from './fx.js';
import { t, tn } from './i18n.js';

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
  for (const t of focusTimers.values()) clearTimeout(t);
  focus.clear();
  for (const t of deathTimers.values()) clearTimeout(t);
  deathTimers.clear();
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
  const sel = { deckId, mode, players: Math.min(life.PICK_PLAYERS, prefs.players || life.DEFAULT_PLAYERS), opponents: Math.min(life.PICK_PLAYERS - 1, prefs.opponents || life.DEFAULT_OPPONENTS), life: prefs.life || life.DEFAULT_LIFE };
  const mins = g ? Math.max(0, Math.round((Date.now() - g.startedAt) / 60000)) : 0;
  const resumeInfo = !g ? '' : (g.mode === 'solo' ? t('Nur deine Lebenspunkte, {n} Gegner', { n: g.n - 1 }) : t('Ganzer Tisch, {n} Spieler', { n: g.n }))
    + (g.deckName ? ' · ' + esc(g.deckName) : ' · ' + t('ohne Deck')) + ' · ' + tn(mins, 'vor {n} Minute gestartet', 'vor {n} Minuten gestartet');
  const row = (id, title, sub, img) => `<li data-deck="${esc(id)}" class="${sel.deckId === (id || null) ? 'on' : ''}" role="radio" aria-checked="${sel.deckId === (id || null)}">
      <span class="lart">${img}</span><span class="linfo"><b>${esc(title)}</b><span class="small">${esc(sub)}</span></span></li>`;
  root.innerHTML = `<div class="life-start">
    <div class="coll-head"><h2>${t('Leben')}</h2></div>
    ${g ? `<div class="box life-resume"><b>${t('Ein Spiel läuft noch.')}</b>
      <div class="small">${resumeInfo}</div>
      <div class="buttons"><button class="primary" data-act="resume">${t('Spiel fortsetzen')}</button></div></div>` : ''}
    <h3>${t('Mit welchem Deck spielst du?')}</h3>
    <ul class="life-decks" role="radiogroup">
      ${decks.map(d => row(d.id, d.name, life.recordText(life.deckStats(d.id)), art(d.commanders[0]?.card_id))).join('')}
      ${row('', t('Ohne Deck spielen'), t('Solche Spiele werden nicht gezählt.'), '')}
    </ul>
    ${decks.length ? '' : `<p class="small">${t('Du hast noch kein Deck. Lege im Reiter „Decks“ eines an, dann zählt die App deine Siege und Niederlagen.')}</p>`}
    <h3>${t('Wie spielt ihr?')}</h3>
    <div class="seg modes" data-modes>
      <button data-mode="table" class="${sel.mode === 'table' ? 'on' : ''}"><b>${t('Ganzer Tisch auf diesem Handy')}</b><span class="small">${t('Alle Spieler tippen auf demselben Handy.')}</span></button>
      <button data-mode="solo" class="${sel.mode === 'solo' ? 'on' : ''}"><b>${t('Nur meine Lebenspunkte')}</b><span class="small">${t('Jeder hat sein eigenes Handy.')}</span></button>
    </div>
    <div data-table ${sel.mode === 'table' ? '' : 'hidden'}><h3>${t('Wie viele Spieler?')}</h3>
      <div class="seg" data-players>${[2, 3, 4].map(n => `<button data-n="${n}" class="${sel.players === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div data-solo ${sel.mode === 'solo' ? '' : 'hidden'}><h3>${t('Wie viele Gegner hast du?')}</h3>
      <div class="seg" data-opps>${[1, 2, 3].map(n => `<button data-n="${n}" class="${sel.opponents === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <h3>${t('Mit wie vielen Lebenspunkten startet ihr?')}</h3>
    <div class="seg" data-lives>${[20, 30, 40].map(n => `<button data-n="${n}" class="${sel.life === n ? 'on' : ''}">${n}</button>`).join('')}
      <input type="number" inputmode="numeric" min="1" max="999" data-life value="${[20, 30, 40].includes(sel.life) ? '' : sel.life}" placeholder="${t('eigene')}" aria-label="${t('Eigene Zahl')}"></div>
    <label class="check lsw start-fx">${FX_LABEL(fxOn())}</label>
    <div class="buttons"><button class="primary startbtn" data-act="start">${t('Spiel starten')}</button></div>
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
  q('[data-lives]').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) { sel.life = Number(b.dataset.n); q('[data-life]').value = ''; mark(q('[data-lives]'), sel.life); } });
  q('[data-fx]').addEventListener('change', e => setFx(e.target.checked));
  q('[data-life]').addEventListener('input', e => { const n = Math.round(Number(e.target.value)); if (n >= 1) sel.life = Math.min(999, n); mark(q('[data-lives]'), sel.life); });
  q('[data-act=start]').addEventListener('click', async () => {
    if (life.getLive() && !confirm(t('Das laufende Spiel wird verworfen. Ein neues Spiel starten?'))) return;
    const deck = sel.deckId ? store.decks.get(sel.deckId) : null;
    prefs = { ...prefs, deckId: deck ? deck.id : null, mode: sel.mode, players: sel.players, opponents: sel.opponents, life: sel.life };
    life.savePrefs(prefs);
    life.setLive(life.newGame({ mode: sel.mode, players: sel.players, opponents: sel.opponents, startLife: sel.life, deck }));
    view = 'game';
    renderLife();
    startFx();
  });
}

// ---- game screen -------------------------------------------------------------------------------------------------------------
// Every counter waits in the "Marken" drawer. Once it is not 0 (or a marker / note is set) it comes to the front as a big plaque
// under the life total (Gonzo 03.12.). Tapping a plaque switches the panel's big number to that counter: the two halves then
// change it, a tap on the plaque or a few quiet seconds bring the life total back.
const KINDS = {
  poison: { label: t('Gift'), long: t('Giftmarken'), step: 1, sub: t('ab 10 verloren'), warn: 7 },
  tax: { label: t('Steuer'), long: t('Commander-Steuer'), step: 2, sub: t('je 2 mehr') },
  xp: { label: t('Erfahrung'), long: t('Erfahrungsmarken'), step: 1 },
  energy: { label: t('Energie'), long: t('Energie'), step: 1 },
};
const MARK_ICON = { monarch: '👑', initiative: '🏰' };
const FOCUS_MS = 8000;
const focus = new Map();      // panel index -> counter key ('poison', 'c2' ...) while the big number shows it
const focusTimers = new Map();

const cmdFrom = k => (k && k[0] === 'c' ? Number(k.slice(1)) : -1);
function valueOf(g, i, k) { const j = cmdFrom(k); return j >= 0 ? g.players[i].cmd[j] : g.players[i][k]; }
function labelOf(g, k) { const j = cmdFrom(k); return j >= 0 ? t('Commander-Schaden von {name}', { name: g.players[j].name }) : KINDS[k].label; }
const stepOf = k => (cmdFrom(k) >= 0 ? 1 : KINDS[k].step);
const warnOf = (k, v) => (cmdFrom(k) >= 0 ? v >= 15 : KINDS[k].warn ? v >= KINDS[k].warn : false);
/** changes counter k of player i -> the change that really happened */
function changeKey(g, i, k, d) {
  const j = cmdFrom(k);
  if (j >= 0) return life.changeCmd(g, i, j, d);
  const before = g.players[i][k];
  return life.changeCounter(g, i, k, d) - before;
}
function setFocus(i, k) {
  clearTimeout(focusTimers.get(i));
  if (k) { focus.set(i, k); armFocus(i); } else focus.delete(i);
  const d = deltas.get(i); if (d) { clearTimeout(d.t); deltas.delete(i); }
  panels.find(p => p.i === i)?.el.querySelector('[data-delta]')?.classList.remove('on');
}
function armFocus(i) {
  clearTimeout(focusTimers.get(i));
  focusTimers.set(i, setTimeout(() => { if (holding) return armFocus(i); setFocus(i, null); paint(); }, FOCUS_MS));
}

// ---- effects (fx.js, Gonzo 03.12.): a start effect, a player who stays out burns down, the winner gets sparks ---------------------
const DEATH_MS = 1500;              // out for this long (not just a slip of the finger) before the effect plays
const fallen = new Set();           // players whose effect has run; back in the game = removed again
const charred = new Set();          // ... whose burn has finished: their panel stays burnt (skull, embers) until they are back or a restart
let holdDead = false;               // keep the burnt panels for two frames on "Neu starten" until the revive effect covers them
const DEAD_REASON = { poison: t('durch Gift'), commander: t('durch Commander-Schaden') };
const deathTimers = new Map();
let celebrated = false;             // the win effect ran in this game
const fxOn = () => prefs.fx !== false;
// one switch, shown on the start screen (before the start animation would play) and in the game menu (Gonzo 03.12.)
const FX_LABEL = on => `<input type="checkbox" data-fx ${on ? 'checked' : ''}> ${t('Animationen: Feuer und Funken bei Start, Ausscheiden und Sieg')}`;
function setFx(on) { prefs = { ...prefs, fx: on }; life.savePrefs(prefs); syncDead(true); }
const alive = g => g.players.map((_, i) => i).filter(i => !life.status(g, i).out);
const panelOf = i => panels.find(p => p.i === i);
function startFx() {
  fallen.clear(); charred.clear(); celebrated = false; syncDead();
  if (fxOn()) fx.play(Math.random() < 0.5 ? 'start-fire' : 'start-runes');
}
/** after every paint: start the wait for players who just went out, forget those who are back */
function watchFx() {
  const g = life.getLive();
  if (!g) return;
  for (const { i } of panels) {
    if (!life.status(g, i).out) { fallen.delete(i); charred.delete(i); clearTimeout(deathTimers.get(i)); deathTimers.delete(i); continue; }
    if (!fallen.has(i) && !deathTimers.has(i)) deathTimers.set(i, setTimeout(() => fall(i), DEATH_MS));
  }
  syncDead();
}
/** burnt panels: class "fallen" (style.css) + embers (fx.smoulder); `still` = no entrance animation (coming back to a game) */
function syncDead(still = false) {
  const g = life.getLive();
  if (!g) return;
  for (const { i, el: p } of panels) {
    const box = p.querySelector('.lp-dead');
    const dead = fxOn() && (charred.has(i) || (holdDead && p.classList.contains('fallen')));
    if (dead !== p.classList.contains('fallen')) {
      p.classList.toggle('fallen', dead); p.classList.toggle('still', dead && still);
      if (dead) fx.smoulder(box); else fx.quench(box);
    }
    if (dead) box.querySelector('[data-dead-reason]').textContent = DEAD_REASON[life.status(g, i).reason] || '';
  }
}
async function fall(i) {
  deathTimers.delete(i);
  const g = life.getLive(), p = panelOf(i);
  if (!g || view !== 'game' || !p || fallen.has(i) || !life.status(g, i).out) return;
  if (holding || document.getElementById('life-ov') || fx.playing()) { deathTimers.set(i, setTimeout(() => fall(i), 400)); return; }
  fallen.add(i);
  if (fxOn()) await fx.play('death', { rect: p.el.getBoundingClientRect(), rot: p.el.classList.contains('rot') });
  if (fallen.has(i) && life.status(g, i).out) { charred.add(i); syncDead(); }   // the burnt panel takes over right where the fire ends
  // whole table on this phone: the last one standing has won
  const left = alive(g);
  if (!life.solo(g) && left.length === 1 && !celebrated && !deathTimers.size) await celebrate(left[0]);
}
async function celebrate(i) {
  celebrated = true;
  const p = panelOf(i);
  if (fxOn() && p) await fx.play('win', { rect: p.el.getBoundingClientRect(), rot: p.el.classList.contains('rot') });
}

const artImgs = ids => ids.map(id => `<img crossorigin="anonymous" alt="" src="${h.imgUrl(id, 'art_crop')}">`).join('');
function panelHtml(g, i, rot) {
  const esc = h.esc, own = life.solo(g) && i === 0;
  return `<div class="lp${rot ? ' rot' : ''}${i === 0 ? ' own' : ''}" data-i="${i}" style="--c:${life.COLORS[i % life.COLORS.length]}">
    <div class="lp-art" data-art></div>
    <div class="lp-shade"></div><div class="lp-tap" data-tap></div>${fx.deadHtml()}
    <button class="lp-name${own ? ' solo-name' : ''}" data-act="who" aria-label="${t('Name und Commander')}">${esc(own ? (g.deckName || t('Dein Spiel')) : g.players[i].name)}</button>
    <span class="lp-hint l">${MINUS}</span><span class="lp-hint r">+</span>
    <div class="lp-mid"><div class="lp-what" data-what></div><div class="lp-num"><span data-life>0</span><span class="lp-delta" data-delta></span></div><div class="lp-state" data-state></div></div>
    <div class="lp-chips" data-chips></div>
    <button class="lp-ctr" data-act="ctr" aria-label="${t('Marken für {name}', { name: esc(g.players[i].name) })}">${t('Marken')}</button>
    <div class="lp-start" data-start>${t('Beginnt!')}</div>
  </div>`;
}
function renderGame() {
  const g = life.getLive(), root = el();
  document.body.classList.add('playing');
  focus.clear();
  const rows = life.layout(g);
  root.innerHTML = `<div class="life-game n${g.n} ${life.solo(g) ? 'solo' : 'table'} frame-glut" style="--rows:${rows.length}">
    ${rows.map(r => `<div class="life-row c${r.cells.length}">${r.cells.map(i => panelHtml(g, i, r.rot)).join('')}</div>`).join('')}
    <button class="life-menu" data-act="menu" aria-label="${t('Spielmenü')}">${t('Menü')}</button></div>`;
  // coming back to a running game: who is already out has had their effect
  fallen.clear(); charred.clear();
  for (let i = 0; i < g.n; i++) if (life.hasPanel(g, i) && life.status(g, i).out) { fallen.add(i); charred.add(i); }
  celebrated = !life.solo(g) && alive(g).length <= 1;
  const game = root.querySelector('.life-game');
  game.addEventListener('contextmenu', e => e.preventDefault());
  panels = [...root.querySelectorAll('.lp')].map(p => ({ i: Number(p.dataset.i), el: p }));
  for (const p of panels) bindPanel(p);
  root.querySelector('[data-act=menu]').addEventListener('click', openMenu);
  syncDead(true);
  paint();
  acquireLock();
}

function plaques(g, i) {
  const pl = g.players[i], esc = h.esc, k0 = focus.get(i), out = [];
  const num = (k, inner) => {
    const v = valueOf(g, i, k);
    if (!v && k0 !== k) return;
    out.push(`<button class="plq${warnOf(k, v) ? ' warn' : ''}${k0 === k ? ' on' : ''}" data-k="${k}">${inner}<b>${v}</b></button>`);
  };
  num('poison', `<span>☠ ${t('Gift')}</span>`);
  pl.cmd.forEach((_, j) => {
    if (j === i) return;
    const a = g.players[j].art[0];
    num('c' + j, `${a ? `<img alt="" crossorigin="anonymous" src="${h.imgUrl(a, 'art_crop')}">` : '<span>⚔</span>'}<span>${esc(short(g.players[j].name))}</span>`);
  });
  for (const k of ['tax', 'xp', 'energy']) num(k, `<span>${KINDS[k].label}</span>`);
  for (const m of Object.keys(life.MARKERS)) if (g[m] === i) out.push(`<button class="plq mk" data-open="1"><span>${MARK_ICON[m]} ${life.MARKERS[m]}</span></button>`);
  if (pl.note) out.push(`<button class="plq note" data-open="1"><span>✎ ${esc(pl.note)}</span></button>`);
  return out.join('');
}
function paint() {
  const g = life.getLive();
  if (!g) return;
  for (const { i, el: p } of panels) {
    const pl = g.players[i], st = life.status(g, i), k = focus.get(i);
    p.classList.toggle('focus', !!k);
    p.querySelector('[data-life]').textContent = k ? String(valueOf(g, i, k)) : fmt(pl.life);
    p.querySelector('[data-what]').textContent = k ? labelOf(g, k) : '';
    const nm = p.querySelector('[data-act=who]'); if (nm && !nm.classList.contains('solo-name')) nm.textContent = pl.name;
    p.classList.toggle('out', st.out);
    p.querySelector('[data-state]').textContent = st.out ? (life.REASON_TEXT[st.reason] || t('ausgeschieden')) : k ? t('{life} Lebenspunkte', { life: fmt(pl.life) }) : '';
    p.querySelector('[data-chips]').innerHTML = plaques(g, i);
    const box = p.querySelector('[data-art]'), ids = pl.art.join(',');
    if (box.dataset.ids !== ids) {
      box.dataset.ids = ids;
      box.innerHTML = artImgs(pl.art);
      box.querySelectorAll('img').forEach(im => im.addEventListener('error', () => im.remove()));   // offline and never seen: plain colour
    }
  }
  watchFx();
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
  if (holding || deathTimers.size || fx.playing()) { endTimer = setTimeout(checkEnd, 400); return; }   // effects first, then the question
  const s = life.suggestion(g);
  if (!s) { g.offered = null; return; }
  if (g.offered === s || !g.deckId) return;
  g.offered = s; life.save();
  openEnd(s);
}

function bindPanel({ i, el: p }) {
  const tap = p.querySelector('[data-tap]'), rot = p.classList.contains('rot');
  let t = 0, t0 = 0, sign = 1, down = false;
  const bump = big => {
    const g = life.getLive(), k = focus.get(i);
    if (k) { const real = changeKey(g, i, k, sign * stepOf(k)); if (real) showDelta(i, real); armFocus(i); }
    else { const d = sign * (big ? 10 : 1); life.changeLife(g, i, d); showDelta(i, d); }
    changed();
  };
  const tick = () => {
    const el = performance.now() - t0;
    bump(el > 1000);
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
    bump(false);
    t = setTimeout(tick, 450);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) tap.addEventListener(ev, stop);
  p.querySelector('[data-act=ctr]').addEventListener('click', () => openDrawer(i, rot));
  p.querySelector('[data-act=who]').addEventListener('click', () => openPlayer(i, rot));
  p.querySelector('[data-chips]').addEventListener('click', e => {
    const b = e.target.closest('button.plq');
    if (!b) return;
    if (b.dataset.open) return openDrawer(i, rot);
    setFocus(i, focus.get(i) === b.dataset.k ? null : b.dataset.k);
    paint();
  });
}
const defaultName = (g, i) => (i === 0 ? t('Du') : life.solo(g) ? t('Gegner {n}', { n: i }) : t('Spieler {n}', { n: i + 1 }));

// ---- overlays (player, counter drawer, menu) -----------------------------------------------------------------------------------
function openOverlay(html, { rot = false, cls = '' } = {}) {
  closeOverlay();
  const ov = document.createElement('div');
  ov.id = 'life-ov'; ov.className = 'life-ov ' + cls + (rot ? ' rot' : '');
  ov.innerHTML = html;
  document.body.appendChild(ov);
  return ov;
}
function closeOverlay() { document.getElementById('life-ov')?.remove(); }

/** name and commander picture(s) of player i; the search runs on the app's offline card list */
function openPlayer(i, rot, back = null) {
  const g = life.getLive(), esc = h.esc, pl = g.players[i];
  const named = !(life.solo(g) && i === 0);
  const ov = openOverlay(`<div class="life-drawer">
    <div class="ldh"><b>${esc(named ? pl.name : g.deckName || t('Dein Spiel'))}</b></div>
    ${named ? `<label class="field">${t('Name')}<input data-name maxlength="20" autocomplete="off" value="${esc(pl.name)}"></label>` : ''}
    <h3>${t('Commander')}</h3>
    <div class="lcmd-cur" data-cur></div>
    <label class="field">${t('Commander suchen')}<input data-q type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t('Name, deutsch oder englisch')}"></label>
    <ul class="lcmd-hits" data-hits></ul>
    <p class="small">${t('Das Bild füllt das Feld des Spielers. Bei Partnern einfach einen zweiten Commander dazu wählen.')}</p>
    <div class="buttons"><button class="primary" data-act="done">${t('Fertig')}</button></div></div>`, { rot, cls: 'drawer' });
  const cur = () => {
    ov.querySelector('[data-cur]').innerHTML = pl.art.length
      ? pl.art.map(id => `<span class="lcmd-pic"><img crossorigin="anonymous" alt="" src="${h.imgUrl(id, 'art_crop')}"><button data-rm="${esc(id)}" aria-label="${t('Bild entfernen')}">×</button></span>`).join('')
      : `<p class="small">${t('Noch kein Commander gewählt.')}</p>`;
  };
  cur();
  const hits = ov.querySelector('[data-hits]');
  let found = [];
  ov.querySelector('[data-q]').addEventListener('input', e => {
    const q = e.target.value.trim();
    if (q.length < 2) { hits.innerHTML = ''; return; }
    found = findCards(q);
    hits.innerHTML = found.length ? found.map((x, k) => `<li data-pick="${k}"><img loading="lazy" crossorigin="anonymous" alt="" src="${h.imgUrl(x.pick.card_id, 'art_crop')}"><b>${esc(x.display)}</b></li>`).join('')
      : `<li class="small">${!cardsReady() ? t('Die Kartenliste lädt noch.') : t('Keine Karte gefunden.')}</li>`;
  });
  hits.addEventListener('click', e => {
    const li = e.target.closest('[data-pick]'); if (!li) return;
    const id = found[Number(li.dataset.pick)].pick.card_id;
    life.setArt(g, i, pl.art.length >= 2 ? [pl.art[0], id] : [...pl.art, id]);
    ov.querySelector('[data-q]').value = ''; hits.innerHTML = '';
    cur(); changed();
  });
  ov.addEventListener('click', e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { life.setArt(g, i, pl.art.filter(x => x !== rm.dataset.rm)); cur(); changed(); return; }
    if (e.target.closest('[data-act=done]')) {
      const nm = ov.querySelector('[data-name]');
      if (nm) pl.name = nm.value.trim().slice(0, 20) || defaultName(g, i);
      closeOverlay(); changed();
      if (back) back();
    }
  });
}

function openDrawer(i, rot) {
  const g = life.getLive(), esc = h.esc, pl = g.players[i];
  const others = g.players.map((p, j) => j).filter(j => j !== i);
  const stepRow = (key, label, sub, extra = '') => `<div class="lrow"><span class="lname">${extra || `<button class="lbtn" data-f="${key}">${esc(label)} ›</button>`}${sub ? `<small>${esc(sub)}</small>` : ''}</span>
    <span class="lstep"><button data-k="${key}" data-d="-1" aria-label="${t('{label} weniger', { label: esc(label) })}">${MINUS}</button><b data-v="${key}">0</b><button data-k="${key}" data-d="1" aria-label="${t('{label} mehr', { label: esc(label) })}">+</button></span></div>`;
  const cmdLabel = j => {
    const a = g.players[j].art[0];
    return `<button class="lbtn" data-f="c${j}">${a ? `<img alt="" crossorigin="anonymous" src="${h.imgUrl(a, 'art_crop')}">` : ''}${t('von {name}', { name: esc(g.players[j].name) })} ›</button>${life.solo(g) ? `<button class="lbtn small" data-who="${j}">${t('Name, Commander ✎')}</button>` : ''}`;
  };
  const ov = openOverlay(`<div class="life-drawer">
    <div class="ldh"><b>${esc(pl.name)}</b><span class="ldlife" data-dl></span></div>
    <p class="small">${t('Tipp auf den Namen einer Marke: Dann zeigt das Feld sie groß an und du zählst dort mit Tippen.')}</p>
    ${stepRow('poison', KINDS.poison.long, KINDS.poison.sub)}
    <h3>${t('Commander-Schaden')}${g.cmdLife ? '' : ` ${t('(zieht keine Lebenspunkte ab)')}`}</h3>
    ${others.map(j => stepRow('c' + j, t('Commander-Schaden von {name}', { name: g.players[j].name }), t('ab 21 verloren'), cmdLabel(j))).join('')}
    <h3>${t('Weitere Zähler')}</h3>
    ${['tax', 'xp', 'energy'].map(k => stepRow(k, KINDS[k].long, KINDS[k].sub)).join('')}
    <h3>${t('Monarch und Initiative')}</h3>
    <div class="lmarks">${Object.keys(life.MARKERS).map(m => `<button data-mk="${m}"></button>`).join('')}</div>
    <h3>${t('Embleme und Notizen')}</h3>
    <input class="lnote" data-note maxlength="${life.NOTE_MAX}" autocomplete="off" placeholder="${t('z. B. Emblem: Kreaturen erhalten +1/+1')}" value="${esc(pl.note)}">
    <div class="buttons"><button class="primary" data-act="done">${t('Fertig')}</button></div></div>`, { rot, cls: 'drawer' });
  const sync = () => {
    ov.querySelector('[data-dl]').textContent = t('{life} Lebenspunkte', { life: fmt(pl.life) });
    for (const k of Object.keys(KINDS)) ov.querySelector(`[data-v=${k}]`).textContent = pl[k];
    for (const j of others) { const b = ov.querySelector(`[data-v=c${j}]`); b.textContent = pl.cmd[j]; b.classList.toggle('bad', pl.cmd[j] >= life.CMD_OUT); }
    ov.querySelector('[data-v=poison]').classList.toggle('bad', pl.poison >= life.POISON_OUT);
    for (const m of Object.keys(life.MARKERS)) {
      const b = ov.querySelector(`[data-mk=${m}]`), at = g[m];
      b.classList.toggle('on', at === i);
      b.textContent = `${MARK_ICON[m]} ${life.MARKERS[m]}${at === i ? `: ${t('hast du')}` : at != null ? `: ${t('hat {name}', { name: g.players[at].name })}` : ''}`;
    }
  };
  sync();
  const finish = () => { life.setNote(g, i, ov.querySelector('[data-note]').value); closeOverlay(); changed(); };
  ov.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'done') return finish();
    if (b.dataset.f) { life.setNote(g, i, ov.querySelector('[data-note]').value); closeOverlay(); setFocus(i, b.dataset.f); changed(); return; }
    if (b.dataset.who) { life.setNote(g, i, ov.querySelector('[data-note]').value); return openPlayer(Number(b.dataset.who), rot, () => openDrawer(i, rot)); }
    if (b.dataset.mk) { life.toggleMarker(g, b.dataset.mk, i); sync(); paint(); life.save(); return; }
    const k = b.dataset.k;
    if (!k) return;
    const real = changeKey(g, i, k, Number(b.dataset.d) * stepOf(k));
    if (cmdFrom(k) >= 0 && real && g.cmdLife) showDelta(i, -real);
    sync(); paint(); life.save();
  });
}

function openMenu() {
  const g = life.getLive();
  const ov = openOverlay(`<div class="life-menu-body"><h2>${t('Spielmenü')}</h2>
    ${life.solo(g) ? '' : `<button data-act="first">${t('Startspieler auslosen')}</button>`}
    <button data-act="restart">${t('Neu starten')}</button>
    <button data-act="pause">${t('Pause: zurück zur App')}</button>
    <label class="check lsw">${FX_LABEL(fxOn())}</label>
    <label class="check lsw"><input type="checkbox" data-cmdlife ${g.cmdLife ? 'checked' : ''}> ${t('Commander-Schaden zieht Lebenspunkte ab')}</label>
    <button class="danger" data-act="end">${t('Spiel beenden')}</button>
    <button class="primary" data-act="close">${t('Weiterspielen')}</button></div>`, { cls: 'menu' });
  ov.addEventListener('click', e => {
    if (e.target === ov) { closeOverlay(); return; }
    const a = e.target.closest('button')?.dataset.act;
    if (a === 'close') closeOverlay();
    else if (a === 'first') { closeOverlay(); drawFirst(); }
    else if (a === 'pause') { closeOverlay(); life.save(); view = 'start'; renderLife(); document.querySelector('main').scrollTo(0, 0); }   // the game stays, the tabs come back
    else if (a === 'restart') {
      if (!confirm(t('Das Spiel neu starten? Alle Lebenspunkte und Zähler gehen auf den Anfang zurück.'))) return;
      const back = [...fallen].map(panelOf).filter(Boolean).map(p => ({ rect: p.el.getBoundingClientRect(), rot: p.el.classList.contains('rot') }));
      holdDead = back.length > 0 && fxOn();
      life.restart(g); closeOverlay(); changed();
      if (holdDead) {   // the fallen come back; their burnt panels go once the revive effect has drawn its first frame
        fallen.clear(); charred.clear(); celebrated = false; fx.play('revive', { panels: back });
        requestAnimationFrame(() => requestAnimationFrame(() => { holdDead = false; syncDead(); }));
      } else startFx();
    } else if (a === 'end') { closeOverlay(); openEnd(life.suggestion(g)); }
  });
  ov.querySelector('[data-cmdlife]').addEventListener('change', e => { g.cmdLife = e.target.checked; life.save(); });
  ov.querySelector('[data-fx]').addEventListener('change', e => setFx(e.target.checked));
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
  const text = hint === 'loss' ? t('Du bist ausgeschieden. Hast du das Spiel verloren?') : hint === 'win' ? t('Alle anderen sind ausgeschieden. Hast du das Spiel gewonnen?') : t('Wie ist das Spiel ausgegangen?');
  const b = h.openSheet(`<h2>${t('Spiel beenden')}</h2>
    ${counted ? `<p>${text}</p><div class="buttons stack">
      <button class="${hint === 'win' ? 'primary' : ''}" data-r="win">${t('Gewonnen')}</button>
      <button class="${hint === 'loss' ? 'primary' : ''}" data-r="loss">${t('Verloren')}</button>
      <button data-r="skip">${t('Nicht werten')}</button></div>`
    : `<p>${t('Ohne Deck wird das Spiel nicht gezählt.')}</p><div class="buttons stack"><button class="primary" data-r="skip">${t('Spiel beenden')}</button></div>`}`);
  b.onclick = async e => {
    const r = e.target.closest('button[data-r]')?.dataset.r;
    if (!r) return;
    h.closeSheet(true);
    if (r === 'win' && !celebrated) await celebrate(0);   // a win the app could not see by itself (solo, or ended by hand)
    await finish(r);
  };
}
async function finish(result) {
  const g = life.getLive();
  if (!g) return;
  clearTimeout(endTimer);
  let msg = t('Das Spiel ist beendet. Es wurde nicht gezählt.');
  if ((result === 'win' || result === 'loss') && g.deckId && store.decks.has(g.deckId)) {
    await store.saveGame(life.record(g, result));
    msg = result === 'win' ? t('Gezählt: gewonnen.') : t('Gezählt: verloren.');
  }
  await life.clearLive();
  closeOverlay();
  view = 'start';
  renderLife();
  document.querySelector('main').scrollTo(0, 0);
  h.toast(msg);
}
