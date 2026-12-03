// Life counter: state and rules (no DOM). The running game is one object kept in meta 'liveGame' (saved after every change);
// a counted game goes to store.games (see store.js). UI: lifeui.js.
//
// game: { v, id, startedAt (ms), mode 'table' | 'solo', n (players incl. the user), startLife, deckId, deckName, art (card id of the
//   user's commander picture, kept for older versions), cmdLife (commander damage also takes life), offered (last suggestion
//   shown: 'win' | 'loss' | null), monarch / initiative (player index or null: the marker wanders),
//   players: [{ name, life, poison, tax, xp, energy, cmd: [damage received from player j], art: [card ids of the commander
//   pictures, 2 for partners], note (emblems and the like, free text) }] }
// Player 0 is the user. In mode 'solo' (each player has their own phone) players 1.. are the opponents: only their commander
// damage matters, they have no panel.

import * as store from './store.js';
import { t, tn } from './i18n.js';

// new games: 2 to 4 players (Gonzo 03.12.: Commander is played by four); games with up to 6 saved before still load
export const MIN_PLAYERS = 2, MAX_PLAYERS = 6, PICK_PLAYERS = 4, DEFAULT_PLAYERS = 4, DEFAULT_LIFE = 40, DEFAULT_OPPONENTS = 3;
export const POISON_OUT = 10, CMD_OUT = 21;
export const LIVE_KEY = 'liveGame', PREFS_KEY = 'lifePrefs';
export const COLORS = ['#3a5f86', '#6d4b7d', '#4d7048', '#80603a', '#744853', '#3f6e6e'];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const int = (v, lo, hi, d) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? clamp(x, lo, hi) : d; };

/** options: { mode, players (table), opponents (solo), startLife, deck } */
export function newGame({ mode = 'table', players = DEFAULT_PLAYERS, opponents = DEFAULT_OPPONENTS, startLife = DEFAULT_LIFE, deck = null } = {}) {
  const solo = mode === 'solo';
  const n = solo ? int(opponents, 1, PICK_PLAYERS - 1, DEFAULT_OPPONENTS) + 1 : int(players, MIN_PLAYERS, PICK_PLAYERS, DEFAULT_PLAYERS);
  const life = int(startLife, 1, 999, DEFAULT_LIFE);
  const g = {
    v: 1, id: store.gameId(), startedAt: Date.now(), mode: solo ? 'solo' : 'table', n, startLife: life,
    deckId: deck?.id || null, deckName: deck?.name || null, art: deck?.commanders?.[0]?.card_id || null, cmdLife: true, offered: null,
    monarch: null, initiative: null,
    players: Array.from({ length: n }, (_, i) => blank(i, n, life, solo)),
  };
  g.players[0].art = (deck?.commanders || []).map(c => c.card_id).filter(Boolean).slice(0, 2);
  return g;
}
const blank = (i, n, life, solo) => ({ name: i === 0 ? t('Du') : solo ? t('Gegner {n}', { n: i }) : t('Spieler {n}', { n: i + 1 }), life, poison: 0, tax: 0, xp: 0, energy: 0,
  cmd: Array(n).fill(0), art: [], note: '' });

/** same players and commanders, everything else back to the start */
export function restart(g) {
  g.startedAt = Date.now(); g.offered = null; g.monarch = null; g.initiative = null;
  for (const p of g.players) { p.life = g.startLife; p.poison = 0; p.tax = 0; p.xp = 0; p.energy = 0; p.cmd = Array(g.n).fill(0); p.note = ''; }
}

export const NOTE_MAX = 120;
export const MARKERS = { monarch: t('Monarch'), initiative: t('Initiative') };
/** gives the monarch / the initiative to player i; again on the holder takes it away */
export function toggleMarker(g, key, i) { g[key] = g[key] === i ? null : i; return g[key]; }
/** commander pictures of player i: card ids, at most two (partners) */
export function setArt(g, i, ids) {
  g.players[i].art = [...new Set(ids.filter(x => typeof x === 'string' && x))].slice(0, 2);
  if (i === 0) g.art = g.players[0].art[0] || null;
}
export const setNote = (g, i, text) => { g.players[i].note = String(text || '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX); };

export const solo = g => g.mode === 'solo';
export const hasPanel = (g, i) => !solo(g) || i === 0;

/** rows of panels, top to bottom, as player indexes; the user (0) lies bottom left, every row but the bottom one is rotated */
export function layout(g) {
  if (solo(g)) return [{ cells: [0], rot: false }];
  const n = g.n;
  const rows = [];
  if (n === 2) rows.push({ cells: [1], rot: true }, { cells: [0], rot: false });
  else {
    const pairs = Math.floor(n / 2);
    if (n % 2) rows.push({ cells: [n - 1], rot: true });
    for (let r = pairs - 1; r >= 0; r--) rows.push({ cells: [2 * r, 2 * r + 1], rot: r > 0 });
  }
  return rows;
}

export function changeLife(g, i, d) { const p = g.players[i]; p.life = clamp(p.life + d, -999, 9999); return p.life; }
const MAXC = { poison: 99, tax: 98, xp: 99, energy: 99 };
export function changeCounter(g, i, key, d) { const p = g.players[i]; p[key] = clamp(p[key] + d, 0, MAXC[key]); return p[key]; }
/** commander damage `to` received from `from` (takes life when the rule is on) -> the change that really happened */
export function changeCmd(g, to, from, d) {
  if (to === from) return 0;
  const p = g.players[to], cur = p.cmd[from], next = clamp(cur + d, 0, 99), real = next - cur;
  p.cmd[from] = next;
  if (g.cmdLife && real) p.life = clamp(p.life - real, -999, 9999);
  return real;
}

/** -> { out, reason: 'poison' | 'commander' | 'life' | null, from } */
export function status(g, i) {
  const p = g.players[i];
  if (p.poison >= POISON_OUT) return { out: true, reason: 'poison', from: -1 };
  const top = Math.max(...p.cmd);
  if (top >= CMD_OUT) return { out: true, reason: 'commander', from: p.cmd.indexOf(top) };
  if (p.life <= 0) return { out: true, reason: 'life', from: -1 };
  return { out: false, reason: null, from: -1 };
}
export const REASON_TEXT = { poison: t('verloren durch Gift'), commander: t('verloren durch Commander-Schaden'), life: t('ausgeschieden') };

/** what the app offers when the game looks over: 'loss' (the user is out), 'win' (all others are out; never in solo mode, the
 *  app cannot see the other phones) or null */
export function suggestion(g) {
  if (status(g, 0).out) return 'loss';
  if (solo(g)) return null;
  for (let i = 1; i < g.n; i++) if (!status(g, i).out) return null;
  return 'win';
}

/** the counted entry for store.saveGame */
export function record(g, result, now = Date.now()) {
  return { id: store.gameId(), at: new Date(now).toISOString(), deckId: g.deckId, deckName: g.deckName || 'Deck', result, players: g.n,
    minutes: Math.min(10080, Math.max(0, Math.round((now - g.startedAt) / 60000))), life: g.players[0].life };
}
export const randomStarter = (g, rnd = Math.random) => Math.min(g.n - 1, Math.floor(rnd() * g.n));

// ---- numbers per deck --------------------------------------------------------------------------------------------------------
export const gamesOf = deckId => [...store.games.values()].filter(g => g.deckId === deckId).sort((a, b) => String(b.at).localeCompare(String(a.at)));
export function deckStats(deckId) {
  const list = gamesOf(deckId), wins = list.filter(g => g.result === 'win').length, n = list.length;
  return { n, wins, losses: n - wins, rate: n ? Math.round(100 * wins / n) : null, list };
}
export const recordText = s => (s.n ? tn(s.n, '{n} Spiel · {wins} gewonnen · {rate} %', '{n} Spiele · {wins} gewonnen · {rate} %', { wins: s.wins, rate: s.rate }) : t('Noch keine Spiele'));

// ---- the running game: saved after every change -----------------------------------------------------------------------------
let live = null, writing = null, dirty = false;
export const getLive = () => live;
const okNum = v => Number.isFinite(v);
function valid(g) {
  if (!g || g.v !== 1 || !Array.isArray(g.players) || g.players.length !== g.n || g.n < 2 || g.n > MAX_PLAYERS) return null;
  if (!g.players.every(p => p && okNum(p.life) && okNum(p.poison) && okNum(p.tax) && okNum(p.xp) && okNum(p.energy) && Array.isArray(p.cmd) && p.cmd.length === g.n)) return null;
  g.mode = g.mode === 'solo' ? 'solo' : 'table';
  // games saved by the version before commander pictures per player, markers and notes
  for (const p of g.players) {
    p.art = Array.isArray(p.art) ? p.art.filter(x => typeof x === 'string').slice(0, 2) : [];
    p.note = typeof p.note === 'string' ? p.note.slice(0, NOTE_MAX) : '';
  }
  if (g.art && !g.players[0].art.length) g.players[0].art = [g.art];
  for (const k of Object.keys(MARKERS)) if (!(Number.isInteger(g[k]) && g[k] >= 0 && g[k] < g.n)) g[k] = null;
  return g;
}
export async function loadLive() { live = valid(await store.getMeta(LIVE_KEY, null)); return live; }
export function setLive(g) { live = g; return save(); }
export const clearLive = () => setLive(null);
/** writes the running game (writes are queued, the last state always wins) */
export function save() {
  dirty = true;
  if (!writing) writing = (async () => {
    while (dirty) { dirty = false; try { await store.setMeta(LIVE_KEY, live); } catch (e) { console.warn('save game', e); } }
    writing = null;
  })();
  return writing;
}
export const flush = () => writing || Promise.resolve();

export async function loadPrefs() { const p = await store.getMeta(PREFS_KEY, null); return p && typeof p === 'object' ? p : {}; }
export const savePrefs = p => store.setMeta(PREFS_KEY, p);
