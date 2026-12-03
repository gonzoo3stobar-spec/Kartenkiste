// Commander decks (store.js: decks). A deck lists its cards by oracle id (any printing counts); the commander(s) are listed
// apart and count as cards 1 and 2 of the 100. "Besitz" is what the collection holds of the card, "in anderem Deck" what the
// other decks use of it, "fehlt" what is left over. Rules: commander.js.

//
// Viewer wishes 2026-12-14 (video comments): "Hausregeln" = one list of cards the user's play group does not allow (meta
// 'houseBans' [{oracle_id, name, printed_name}], part of the backup); every own deck checks it unless the deck switched it off
// (deck.house === false). Budget per deck: deck.budget = {value, cur} (cur '€' or '$'); the deck value counts the printing
// in the deck, non-foil, at the live Scryfall price (prices.js).

import * as store from './store.js';
import { canBeCommander, checkDeck } from './commander.js';
import { priceOf, CUR } from './prices.js';
import { t } from './i18n.js';

// ---- house rules ------------------------------------------------------------------------------------------------------------
export const MAX_HOUSE = 2000;
let house = [], houseSet = false;   // houseSet: the list was ever saved (only then the backup carries it, so an emptied list syncs too)
export async function loadHouse() { const v = await store.getMeta('houseBans'); houseSet = Array.isArray(v); house = houseSet ? v : []; }
export const houseList = () => [...house];
export const houseKnown = () => houseSet;
const byName = (a, b) => (a.printed_name || a.name).localeCompare(b.printed_name || b.name, 'de');
/** replaces the list (restore, own server) */
export async function setHouse(list) {
  house = [...list].sort(byName).slice(0, MAX_HOUSE);
  houseSet = true;
  await store.setMeta('houseBans', house);
  store.notify();
}
/** bans a card for the house rules -> false when it is already on the list or the list is full */
export async function addHouseBan(card) {
  if (!card?.oracle_id || house.some(c => c.oracle_id === card.oracle_id) || house.length >= MAX_HOUSE) return false;
  await setHouse([...house, { oracle_id: card.oracle_id, name: String(card.name || '?'), printed_name: card.printed_name || null }]);
  return true;
}
export const removeHouseBan = oid => setHouse(house.filter(c => c.oracle_id !== oid));
/** does this deck check the house rules? (on unless switched off) */
export const houseOn = d => d.house !== false;
export async function setDeckHouse(id, on) {
  const { house: _, ...d } = store.decks.get(id);
  return store.saveDeck(on ? d : { ...d, house: false });
}

// ---- budget and value ---------------------------------------------------------------------------------------------------------
export async function setBudget(id, value) {
  const { budget: _, ...d } = store.decks.get(id);
  return store.saveDeck(value > 0 ? { ...d, budget: { value: Math.round(value * 100) / 100, cur: CUR } } : d);
}
/** value of a deck view in the main currency: { sum, missing (cards without a price in CUR), total (cards) } */
export function deckValue(v) {
  let sum = 0, missing = 0, total = 0;
  for (const r of v.rows) {
    total += r.qty;
    const p = priceOf({ card_id: r.card.card_id, foil: 0 });
    if (p && p.cur === CUR) sum += p.value * r.qty; else missing += r.qty;
  }
  return { sum, missing, total };
}
/** true when the known prices alone are above the deck's budget (same currency only) */
export function overBudget(v) {
  const b = v.deck.budget;
  return !!(b && b.cur === CUR && deckValue(v).sum > b.value);
}

const now = () => new Date().toISOString();
const slim = c => ({ oracle_id: c.oracle_id, card_id: c.card_id, name: c.name, printed_name: c.printed_name || null });
export const deckList = () => [...store.decks.values()].sort((a, b) => String(b.updated).localeCompare(String(a.updated)));

export async function createDeck(name) {
  const d = { id: store.deckId(), name: String(name || '').trim() || t('Neues Deck'), created: now(), updated: now(), commanders: [], cards: [] };
  return store.saveDeck(d);
}
export const renameDeck = (id, name) => store.saveDeck({ ...store.decks.get(id), name: String(name || '').trim() || t('Deck') });
export const removeDeck = id => store.deleteDeck(id);

/** adds qty copies of a card to the main deck -> the deck. A card that is the commander of this deck is not added twice. */
export async function addCard(id, card, qty = 1) {
  const d = store.decks.get(id);
  if (!d || !card.oracle_id) return d;
  if (d.commanders.some(c => c.oracle_id === card.oracle_id)) return d;
  const cards = [...d.cards];
  const k = cards.findIndex(c => c.oracle_id === card.oracle_id);
  if (k >= 0) cards[k] = { ...cards[k], qty: cards[k].qty + qty };
  else cards.push({ ...slim(card), qty });
  return store.saveDeck({ ...d, cards });
}
/** sets the quantity of a card (0 removes it) */
export async function setQty(id, oid, qty) {
  const d = store.decks.get(id);
  const cards = d.cards.map(c => c.oracle_id === oid ? { ...c, qty } : c).filter(c => c.qty > 0);
  return store.saveDeck({ ...d, cards });
}
/** makes a card a commander (max. two) -> {ok, message}; a card that cannot lead a deck is refused */
export async function setCommander(id, card) {
  const d = store.decks.get(id);
  const can = canBeCommander(card.oracle_id);
  if (can.ok === false) return { ok: false, message: t('„{name}“ kann nicht Commander sein ({reason}).', { name: card.printed_name || card.name, reason: can.reason }) };
  if (d.commanders.some(c => c.oracle_id === card.oracle_id)) return { ok: true, message: '' };
  if (d.commanders.length >= 2) return { ok: false, message: t('Ein Deck hat höchstens zwei Commander. Nimm zuerst einen heraus.') };
  const cards = d.cards.filter(c => c.oracle_id !== card.oracle_id);
  await store.saveDeck({ ...d, commanders: [...d.commanders, slim(card)], cards });
  return { ok: true, message: '' };
}
export async function removeCommander(id, oid) {
  const d = store.decks.get(id);
  return store.saveDeck({ ...d, commanders: d.commanders.filter(c => c.oracle_id !== oid) });
}

// ---- what the collection and the other decks hold -------------------------------------------------------------------------
export function ownedMap() {
  const m = new Map();
  for (const e of store.items.values()) if (e.oracle_id) m.set(e.oracle_id, (m.get(e.oracle_id) || 0) + e.qty);
  return m;
}
/** copies of a card the other decks use */
export function usedElsewhere(id) {
  const m = new Map();
  for (const d of store.decks.values()) {
    if (d.id === id) continue;
    for (const c of [...d.commanders.map(x => ({ ...x, qty: 1 })), ...d.cards]) m.set(c.oracle_id, (m.get(c.oracle_id) || 0) + c.qty);
  }
  return m;
}
/** the deck as the rules see it plus a status per card: { deck, check, rows: [{card, qty, owned, other, missing, commander}], missing } */
export function view(id) {
  const deck = store.decks.get(id);
  const owned = ownedMap(), other = usedElsewhere(id);
  const status = (c, qty) => {
    const o = owned.get(c.oracle_id) || 0, x = other.get(c.oracle_id) || 0;
    return { owned: o, other: x, missing: Math.max(0, qty - Math.max(0, o - x)) };
  };
  const rows = [
    ...deck.commanders.map(c => ({ card: c, qty: 1, commander: true, ...status(c, 1) })),
    ...deck.cards.map(c => ({ card: c, qty: c.qty, commander: false, ...status(c, c.qty) })),
  ];
  const hb = houseOn(deck) && house.length ? new Set(house.map(c => c.oracle_id)) : null;
  return { deck, check: checkDeck(deck.commanders, deck.cards, { house: hb }), rows, missing: rows.reduce((s, r) => s + r.missing, 0) };
}
