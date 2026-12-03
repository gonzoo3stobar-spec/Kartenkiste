// Backup file: the whole collection as JSON (kartenkiste-YYYY-MM-DD.json).
// Saving goes through the share sheet (iPhone: "In Dateien sichern" -> iCloud Drive; Android: Google Drive) when the
// browser accepts the file there (navigator.canShare), otherwise it is offered as a download. Restoring reads the file
// through the normal file picker and replaces the collection.
//
// Version 5 (2026-12-03) adds per copy cond (condition, store.CONDS) and note. A file is only written as version 5 when a copy
// carries one of them, so older apps still load every backup that has nothing they would lose.
// Version 4 (2026-11-16) adds games [{id, at, deckId, deckName, result, players, minutes, life}] (life counter, store.js); older files have none and
// loading them keeps the games already on the phone.
// Version 2 (2026-11-06) adds per card oracle_id and copies [{id, h, b, at, s}] (place and "Einsortieren" state, see
// store.js) and at the top storage {capacity, binderMin, system, binderOn, bulkOn}, verdicts {oracle_id: ISO} ("Behalten") and roleOverrides
// {oracle_id: role} ("Aufgabe ändern"), and per card proxy (0/1). Version 1 files still load: their cards lie on the pile
// without a place.

import { items, decks, games, keyOf, newCopy, CONDS, cleanNote } from './store.js';
import { t } from './i18n.js';
import { getSettings, getVerdicts, getOverrides, ROLE_KEYS, ALL_KEYS } from './storage.js';
import { houseList, houseKnown, MAX_HOUSE } from './decks.js';
// 2026-12-14 (no version change, older apps ignore the fields): houseBans [{oracle_id, name, printed_name}] at the top ("Hausregeln",
// only once the list was ever saved) and per deck house: false (house rules switched off) and budget {value, cur}.

export const FORMAT = 'kartenkiste-backup';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const pad = n => String(n).padStart(2, '0');
export function fileName(d = new Date()) { return `kartenkiste-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`; }

/** the backup as a File (synchronous: called inside the tap so the share sheet is allowed) */
export function backupFile() {
  return new File([JSON.stringify(backupData(), null, 1)], fileName(), { type: 'application/json' });
}

/** the backup as a plain object (also the snapshot the sync sends to the own server, js/sync.js) */
export function backupData() {
  const cards = [...items.values()].sort((a, b) => a.added < b.added ? -1 : a.added > b.added ? 1 : 0).map(e => ({
    card_id: e.card_id, name: e.name, printed_name: e.printed_name, set_code: e.set_code, collector_number: e.collector_number,
    lang: e.lang, foil: e.foil, proxy: e.proxy ? 1 : 0, qty: e.qty, added: e.added, updated: e.updated, oracle_id: e.oracle_id || null,
    ...(e.gone ? { gone: e.gone } : {}),   // Scryfall deleted the card id (migrate.js); older app versions ignore the field
    copies: e.copies.map(c => ({ id: c.id, h: c.h || null, b: c.b ? 1 : 0, at: c.at, s: c.s || null, ...(c.cond ? { cond: c.cond } : {}), ...(c.note ? { note: c.note } : {}) })),
  }));
  const info = cards.some(e => e.copies.some(c => c.cond || c.note));
  const body = { format: FORMAT, version: info ? 5 : 4, app: 'Kartenkiste', exported: new Date().toISOString(), entries: cards.length,
    copies: cards.reduce((s, c) => s + c.qty, 0), storage: getSettings(), verdicts: getVerdicts(), roleOverrides: getOverrides(),
    decks: [...decks.values()].map(d => ({ id: d.id, name: d.name, created: d.created, updated: d.updated, commanders: d.commanders, cards: d.cards,
      ...(d.house === false ? { house: false } : {}), ...(budgetOf(d.budget) ? { budget: budgetOf(d.budget) } : {}) })),
    games: [...games.values()].map(g => ({ id: g.id, at: g.at, deckId: g.deckId, deckName: g.deckName, result: g.result, players: g.players, minutes: g.minutes, life: g.life })), cards };
  if (houseKnown()) body.houseBans = houseList().map(c => ({ oracle_id: c.oracle_id, name: c.name, printed_name: c.printed_name || null }));
  return body;
}

/**
 * Save the backup. Must be called directly from a tap handler (no await before it).
 * -> Promise<'shared' | 'downloaded' | 'cancelled'>
 */
export function saveBackup() { return shareFile(backupFile(), t('Kartenkiste-Sicherung')); }
/** hands a file to the share sheet, or downloads it where the browser cannot share files (same rule: straight from the tap) */
export function shareFile(file, title) {
  let canShare = false;
  try { canShare = !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch { canShare = false; }
  if (!canShare) { download(file); return Promise.resolve('downloaded'); }
  return navigator.share({ files: [file], title }).then(() => 'shared', e => {
    if (e && e.name === 'AbortError') return 'cancelled';
    console.warn('share failed, download instead', e);
    download(file);
    return 'downloaded';
  });
}

export function download(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = file.name; a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const HOME = new RegExp(`^(${ALL_KEYS.join('|')}):[1-9][0-9]{0,3}$`);
const isoOr = (v, d) => (typeof v === 'string' && !isNaN(Date.parse(v)) ? v : d);
// ids of copies, decks and games: letters, digits, - and _ only (app ids are base36, MTG-Bibliothek exports use 'bib-d1').
// Security scan 2026-12-07: an id from a shared file reached an HTML attribute unescaped; nothing else may get through here.
const SAFE_ID = /^[0-9A-Za-z_-]{1,40}$/;
const idOk = v => typeof v === 'string' && SAFE_ID.test(v);
const MAX_DECKS = 2000, MAX_DECK_CARDS = 500;
/** the copies of a backup card, checked; missing ones (version 1, damaged file) lie on the pile without a place */
function readCopies(raw, qty, added) {
  const out = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    if (!c || typeof c !== 'object' || out.length >= qty) continue;
    const base = newCopy(isoOr(c.at, added));
    out.push({ id: idOk(c.id) ? c.id : base.id, h: typeof c.h === 'string' && HOME.test(c.h) ? c.h : null,
      b: c.b ? 1 : 0, at: base.at, s: c.s ? isoOr(c.s, null) : null, ...(CONDS.includes(c.cond) ? { cond: c.cond } : {}), ...(cleanNote(c.note) ? { note: cleanNote(c.note) } : {}) });
  }
  while (out.length < qty) out.push(newCopy(added));
  return out;
}
/** `gone` (card id deleted at Scryfall, migrate.js): a date or true, anything else is dropped */
const goneOf = c => (c && (c.gone === true || (typeof c.gone === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.gone))) ? { gone: c.gone } : {});
const cardRef = c => (c && typeof c === 'object' && typeof c.oracle_id === 'string' && UUID.test(c.oracle_id) && typeof c.card_id === 'string' && UUID.test(c.card_id)
  ? { oracle_id: c.oracle_id, card_id: c.card_id, name: String(c.name || '?'), printed_name: c.printed_name ? String(c.printed_name) : null, ...goneOf(c) } : null);
/** decks of a version 3 backup, checked; a damaged card is dropped */
function readDecks(raw, now) {
  const out = [];
  if (Array.isArray(raw) && raw.length > MAX_DECKS) throw new Error(t('Die Sicherung enthält zu viele Decks (höchstens 2.000).'));
  for (const d of Array.isArray(raw) ? raw : []) {
    if (!d || !idOk(d.id)) continue;
    if (Array.isArray(d.cards) && d.cards.length > MAX_DECK_CARDS) throw new Error(t('Ein Deck in der Sicherung enthält zu viele Karten (höchstens 500 verschiedene).'));
    const cards = new Map();
    for (const c of Array.isArray(d.cards) ? d.cards : []) {
      const r = cardRef(c), qty = Math.floor(Number(c?.qty));
      if (r && qty > 0) cards.set(r.oracle_id, { ...r, qty: Math.min(99, qty + (cards.get(r.oracle_id)?.qty || 0)) });
    }
    out.push({ id: d.id, name: String(d.name || 'Deck').slice(0, 60), created: isoOr(d.created, now), updated: isoOr(d.updated, now),
      commanders: (Array.isArray(d.commanders) ? d.commanders : []).map(cardRef).filter(Boolean).slice(0, 2), cards: [...cards.values()],
      ...(d.house === false ? { house: false } : {}), ...(budgetOf(d.budget) ? { budget: budgetOf(d.budget) } : {}) });
  }
  return out;
}
/** a deck budget {value, cur} or null (anything else in a file is dropped) */
function budgetOf(b) {
  if (!b || typeof b !== 'object') return null;
  const value = Number(b.value);
  return (b.cur === '€' || b.cur === '$') && Number.isFinite(value) && value > 0 && value <= 1000000 ? { value: Math.round(value * 100) / 100, cur: b.cur } : null;
}
/** the house rules list of a backup -> [{oracle_id, name, printed_name}] or null when the file has none (the phone keeps its list) */
function readHouse(raw) {
  if (raw === undefined) return null;
  if (!Array.isArray(raw)) return [];
  if (raw.length > MAX_HOUSE) throw new Error(t('Die Sicherung enthält zu viele Karten in den Hausregeln (höchstens 2.000).'));
  const out = new Map();
  for (const c of raw) {
    if (!c || typeof c !== 'object' || typeof c.oracle_id !== 'string' || !UUID.test(c.oracle_id)) continue;
    out.set(c.oracle_id, { oracle_id: c.oracle_id, name: String(c.name || '?').slice(0, 150), printed_name: c.printed_name ? String(c.printed_name).slice(0, 150) : null });
  }
  return [...out.values()];
}
const MAX_GAMES = 20000;
/** counted games of a version 4 backup, checked; a damaged entry is dropped */
function readGames(raw, now) {
  if (raw === undefined) return null;
  if (!Array.isArray(raw)) return [];
  if (raw.length > MAX_GAMES) throw new Error(t('Die Sicherung enthält zu viele Spiele (höchstens 20.000).'));
  const out = new Map();
  for (const g of raw) {
    if (!g || !idOk(g.id)) continue;
    if (g.result !== 'win' && g.result !== 'loss') continue;
    const players = Math.floor(Number(g.players)), minutes = Math.round(Number(g.minutes)), life = Math.round(Number(g.life));
    if (!(players >= 2 && players <= 6)) continue;
    out.set(g.id, { id: g.id, at: isoOr(g.at, now), deckId: idOk(g.deckId) ? g.deckId : null,
      deckName: String(g.deckName || 'Deck').slice(0, 60), result: g.result, players,
      minutes: Number.isFinite(minutes) ? Math.min(10080, Math.max(0, minutes)) : 0, life: Number.isFinite(life) ? Math.min(9999, Math.max(-999, life)) : 0 });
  }
  return [...out.values()];
}
const objOf = (v, ok) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  for (const [k, x] of Object.entries(v)) if (UUID.test(k) && ok(x)) out[k] = x;
  return out;
};

/** reads and checks a backup file -> { entries: [store entries], exported, copies, skipped, meta, decks }; decks is null for files before version 3, games is null for files before version 4, meta is null for version 1
 *  files, else {storage, verdicts, roleOverrides}; throws an Error with a German message */
export async function readBackup(file) {
  if (file.size > 50 * 1024 * 1024) throw new Error(t('Die Sicherungsdatei ist zu groß (höchstens 50 MB).'));
  let data;
  try { data = JSON.parse(await file.text()); } catch { throw new Error(t('Die Datei ist keine Kartenkiste-Sicherung (kein JSON).')); }
  if (!data || data.format !== FORMAT || !Array.isArray(data.cards)) throw new Error(t('Die Datei ist keine Kartenkiste-Sicherung.'));
  if (data.version > 5) throw new Error(t('Die Sicherung stammt aus einer neueren Version der App. Bitte die App aktualisieren.'));
  // Validate before creating per-copy objects: Infinity or huge quantities can freeze the UI.
  const MAX_COPIES = 100000;
  let total = 0;
  for (const c of data.cards) {
    if (!c || typeof c.card_id !== 'string' || !UUID.test(c.card_id)) continue;
    const qty = Number(c.qty);
    if (!Number.isSafeInteger(qty) || qty < 0) throw new Error(t('Die Sicherung enthält eine ungültige Kartenanzahl.'));
    total += qty;
    if (total > MAX_COPIES) throw new Error(t('Die Sicherung enthält zu viele Karten (höchstens 100.000 Exemplare).'));
  }
  const now = new Date().toISOString();
  const merged = new Map();
  let skipped = 0;
  for (const c of data.cards) {
    const qty = Math.floor(Number(c?.qty));
    if (!c || typeof c.card_id !== 'string' || !UUID.test(c.card_id) || !(qty > 0)) { skipped++; continue; }
    const foil = c.foil ? 1 : 0, key = keyOf(c.card_id, foil);
    const old = merged.get(key);
    const added = isoOr(c.added, now);
    const copies = readCopies(c.copies, qty, added);
    if (old) { old.qty += qty; old.copies = old.copies.concat(copies); if (c.proxy) old.proxy = 1; continue; }
    merged.set(key, {
      key, card_id: c.card_id, name: String(c.name || '?'), printed_name: c.printed_name ? String(c.printed_name) : null,
      set_code: String(c.set_code || ''), collector_number: String(c.collector_number || ''), lang: String(c.lang || 'en'),
      foil, proxy: c.proxy ? 1 : 0, qty, added, updated: isoOr(c.updated, now), oracle_id: typeof c.oracle_id === 'string' && UUID.test(c.oracle_id) ? c.oracle_id : null,
      copies, ...goneOf(c),
    });
  }
  const entries = [...merged.values()];
  const deckList = readDecks(data.decks, now);
  const meta = data.version >= 2 ? {
    storage: data.storage && typeof data.storage === 'object' ? { capacity: data.storage.capacity, binderMin: data.storage.binderMin,
      system: data.storage.system, binderOn: data.storage.binderOn, bulkOn: data.storage.bulkOn } : null,
    verdicts: objOf(data.verdicts, x => typeof x === 'string'),
    roleOverrides: objOf(data.roleOverrides, x => ROLE_KEYS.includes(x)),
  } : null;
  return { entries, exported: data.exported || null, copies: entries.reduce((s, e) => s + e.qty, 0), skipped, meta, decks: data.version >= 3 ? deckList : null,
    games: data.version >= 4 ? readGames(data.games, now) : null, houseBans: readHouse(data.houseBans) };
}
