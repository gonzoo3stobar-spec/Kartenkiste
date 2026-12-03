// Scryfall card migrations ("Kartenumzüge"). Scryfall sometimes merges a card id into another one or deletes it
// (api.scryfall.com/migrations). The pack carries the ones whose old id is gone (pack/migrations.json, tools/build_pack.py):
//   { v: 1, at: 'YYYY-MM-DD', merge: { oldId: newId }, delete: { id: 'YYYY-MM-DD' } }
// Without this a card whose id moved would lose its picture and price in the collection and the decks.
//
// migrate(state, mig, db) is pure (no DOM, no IndexedDB; tested by tools/migrate_test.mjs):
//   collection entry, merge  -> rewritten to the new id (key `${id}|${foil}`); if that entry exists already, the copies
//                               are joined. Name, set and number come from the card data when it knows the new id.
//   collection entry, delete -> stays, marked `gone: 'YYYY-MM-DD'` ("bei Scryfall entfernt"), never removed silently
//   deck card, merge         -> new id (+ name/oracle from the card data); delete -> another printing of the same card
//                               when the card data has one (decks count any printing), else marked `gone`
// Applying it twice changes nothing: a merged id is not in the entries any more, a gone entry is not marked again.
// So it simply runs on every start (and after loading a backup); saving only happens when something changed.

import { tn } from './i18n.js';

const keyOf = (cardId, foil) => `${cardId}|${foil ? 1 : 0}`;

/** the printing the card data has for a card id -> {name, printed_name, set_code, collector_number, lang, oracle_id} | null */
function infoOf(db, id) {
  if (!db) return null;
  const i = db.indexOfId(id);
  if (i < 0) return null;
  const r = db.row(i);
  return { name: r.name, printed_name: r.printed_name || null, set_code: r.set_code, collector_number: r.collector_number, lang: r.lang,
    oracle_id: r.oracle >= 0 ? db.oracleId(r.oracle) : null };
}

/** another printing of the same card (for a deck card whose id was deleted): English, newest, not a promo; null if none */
function otherPrinting(db, oracleId, avoid) {
  if (!db || !oracleId || !db.printingsOf || !db.oracleIndex) return null;
  const oi = db.oracleIndex(oracleId);
  if (oi === undefined || oi === null || oi < 0) return null;
  let best = null, bestScore = null;
  for (const i of db.printingsOf(oi)) {
    const r = db.row(i);
    if (avoid.has(r.id)) continue;
    const score = [r.lang === 'en' ? 1 : 0, r.promo ? 0 : 1, Number(r.rel) || 0];
    if (!best || score[0] > bestScore[0] || (score[0] === bestScore[0] && (score[1] > bestScore[1] || (score[1] === bestScore[1] && score[2] > bestScore[2])))) {
      best = r; bestScore = score;
    }
  }
  return best ? best.id : null;
}

const earlier = (a, b) => (!a ? b : !b ? a : String(a) < String(b) ? a : b);

/**
 * state: { entries: [collection entry], decks: [deck] }; mig: migrations.json; db: CardDb or null
 * -> { entries: [changed or new entries], removeKeys: [keys gone by a merge], decks: [changed decks],
 *      merged (copies moved to a new id), gone (copies newly marked), deckCards (deck cards changed) }
 */
export function migrate(state, mig, db = null) {
  const out = { entries: [], removeKeys: [], decks: [], merged: 0, gone: 0, deckCards: 0 };
  const merge = mig && typeof mig.merge === 'object' && mig.merge ? mig.merge : {};
  const del = mig && typeof mig.delete === 'object' && mig.delete ? mig.delete : {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---- collection
  const work = new Map(state.entries.map(e => [e.key, e]));
  const touched = new Set(), removed = new Set();
  for (const e0 of state.entries) {
    const e = work.get(e0.key);
    if (!e) continue;   // merged into another entry earlier in this run
    if (has(merge, e.card_id)) {
      const nid = merge[e.card_id];
      const info = infoOf(db, nid);
      const nkey = keyOf(nid, e.foil);
      const fields = info ? { name: info.name, printed_name: info.printed_name, set_code: info.set_code, collector_number: info.collector_number,
        lang: info.lang, oracle_id: info.oracle_id || e.oracle_id || null } : {};
      const other = work.get(nkey);
      let next;
      if (other && other !== e) {
        next = { ...other, qty: other.qty + e.qty, copies: [...other.copies, ...e.copies], proxy: other.proxy || e.proxy ? 1 : 0,
          oracle_id: other.oracle_id || e.oracle_id || null, added: earlier(other.added, e.added), updated: new Date().toISOString() };
        delete next.gone;
      } else {
        next = { ...e, ...fields, key: nkey, card_id: nid, updated: new Date().toISOString() };
        delete next.gone;
      }
      work.delete(e.key);
      if (e.key !== nkey) { removed.add(e.key); }
      removed.delete(nkey);
      work.set(nkey, next);
      touched.add(nkey);
      out.merged += e.qty;
    } else if (has(del, e.card_id) && !e.gone) {
      work.set(e.key, { ...e, gone: String(del[e.card_id] || '') || true });
      touched.add(e.key);
      out.gone += e.qty;
    }
  }
  out.entries = [...touched].filter(k => work.has(k)).map(k => work.get(k));
  out.removeKeys = [...removed].filter(k => !work.has(k));

  // ---- decks (cards are listed by oracle id; card_id is only the printing shown)
  for (const d of state.decks) {
    let changed = false;
    const fix = c => {
      if (!c || typeof c.card_id !== 'string') return c;
      if (has(merge, c.card_id)) {
        const nid = merge[c.card_id], info = infoOf(db, nid);
        changed = true; out.deckCards++;
        const n = { ...c, card_id: nid, ...(info ? { name: info.name, printed_name: info.printed_name, oracle_id: info.oracle_id || c.oracle_id } : {}) };
        delete n.gone;
        return n;
      }
      if (has(del, c.card_id) && !c.gone) {
        const alt = otherPrinting(db, c.oracle_id, new Set([c.card_id]));
        changed = true; out.deckCards++;
        if (alt) { const n = { ...c, card_id: alt }; delete n.gone; return n; }
        return { ...c, gone: String(del[c.card_id] || '') || true };
      }
      return c;
    };
    const commanders = (d.commanders || []).map(fix);
    let cards = (d.cards || []).map(fix);
    if (!changed) continue;
    // a merge can bring two rows onto the same oracle id: join them (and drop a card that is now the commander)
    const cmdr = new Set(commanders.map(c => c.oracle_id));
    const byOracle = new Map();
    for (const c of cards) {
      if (cmdr.has(c.oracle_id)) continue;
      const have = byOracle.get(c.oracle_id);
      if (have) have.qty += c.qty; else byOracle.set(c.oracle_id, { ...c });
    }
    cards = [...byOracle.values()];
    const seen = new Set();
    out.decks.push({ ...d, commanders: commanders.filter(c => !seen.has(c.oracle_id) && seen.add(c.oracle_id)), cards });
  }
  return out;
}

/** loads pack/migrations.json (from the data cache through the worker); null when the installed pack has none */
export async function loadMigrations(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const m = await r.json();
    return m && m.v === 1 ? m : null;
  } catch { return null; }
}

/**
 * Applies the migrations to the stored collection and decks (store.js) and remembers the result in meta 'migrations'.
 * -> { merged, gone, deckCards } (all 0: nothing to do)
 */
export async function applyMigrations(store, mig, db = null) {
  if (!mig) return { merged: 0, gone: 0, deckCards: 0 };
  const r = migrate({ entries: [...store.items.values()], decks: [...store.decks.values()] }, mig, db);
  if (r.entries.length || r.removeKeys.length) await store.migrateEntries(r.entries, r.removeKeys);
  for (const d of r.decks) await store.saveDeck(d, { quiet: true });
  if (r.merged || r.gone || r.deckCards) {
    await store.setMeta('migrations', { at: mig.at || null, applied: new Date().toISOString(), merged: r.merged, gone: r.gone, deckCards: r.deckCards });
  }
  return { merged: r.merged, gone: r.gone, deckCards: r.deckCards };
}

/** German toast text for a result, '' when nothing changed */
export function migrationText({ merged, gone, deckCards }) {
  const parts = [];
  const n = merged + deckCards;
  if (n) parts.push(tn(n, 'Eine Karte wurde an die neue Kartenliste angepasst.', '{n} Karten wurden an die neue Kartenliste angepasst.'));
  if (gone) parts.push(tn(gone, 'Eine Karte gibt es bei Scryfall nicht mehr. Sie bleibt mit einem Hinweis in deiner Sammlung.',
    '{n} Karten gibt es bei Scryfall nicht mehr. Sie bleiben mit einem Hinweis in deiner Sammlung.'));
  return parts.join(' ');
}
