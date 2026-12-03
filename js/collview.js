// Filter and sort of the collection list (tab "Sammlung"), as in the MTG-Bibliothek: colour, colour identity ("passt ins
// Deck"), card type, function, place, set, foil / proxy / removed at Scryfall; sort by last change, name, colour, price,
// quantity, set and number, place. Within one group the choices are OR, between groups AND. The choice is kept in meta
// 'collView' (not part of the backup). Card data (colour, type, function, identity) comes from pack/roles.json via storage.js.

import * as store from './store.js';
import * as storage from './storage.js';
import { t } from './i18n.js';

const COLORS = [['W', t('Weiß')], ['U', t('Blau')], ['B', t('Schwarz')], ['R', t('Rot')], ['G', t('Grün')], ['M', t('Mehrfarbig')], ['C', t('Farblos')]];
const IDENT = [['W', 'W'], ['U', 'U'], ['B', 'B'], ['R', 'R'], ['G', 'G']];
const MANA_NAME = { W: t('Weiß'), U: t('Blau'), B: t('Schwarz'), R: t('Rot'), G: t('Grün') };
const TYPES = [['C', t('Kreaturen')], ['I', t('Spontanzauber')], ['S', t('Hexereien')], ['A', t('Artefakte')], ['E', t('Verzauberungen')],
  ['P', t('Planeswalker')], ['L', t('Länder')], ['O', t('Sonstige')]];
const EXTRAS = [['foil', t('Foil')], ['proxy', t('Proxy')], ['note', t('Mit Notiz')], ['gone', t('Bei Scryfall entfernt')]];
export const SORTS = [['recent', t('Zuletzt geändert')], ['name', t('Name')], ['color', t('Farbe')], ['price', t('Preis')], ['qty', t('Anzahl')],
  ['set', t('Set und Nummer')], ['place', t('Fach')]];
const GROUPS = ['color', 'ident', 'type', 'role', 'place', 'cond', 'extra'];
const COLOUR_ORDER = 'WUBRGMC';

const empty = () => ({ color: [], ident: [], type: [], role: [], place: [], cond: [], set: '', extra: [] });
let view = { sort: 'recent', f: empty() };
let ui = null;

export function initCollView(hooks) { ui = hooks; }

/** loads the saved choice (meta 'collView'); unknown values are dropped */
export async function loadView() {
  const v = await store.getMeta('collView', null);
  if (!v || typeof v !== 'object') return;
  const f = empty();
  const arr = (x, ok) => (Array.isArray(x) ? x.filter(y => typeof y === 'string' && ok(y)) : []);
  if (v.f && typeof v.f === 'object') {
    f.color = arr(v.f.color, y => COLORS.some(c => c[0] === y));
    f.ident = arr(v.f.ident, y => IDENT.some(c => c[0] === y));
    f.type = arr(v.f.type, y => TYPES.some(c => c[0] === y));
    f.role = arr(v.f.role, y => storage.ROLE_KEYS.includes(y));
    f.place = arr(v.f.place, y => y.length < 40);
    f.cond = arr(v.f.cond, y => store.CONDS.includes(y));
    f.extra = arr(v.f.extra, y => EXTRAS.some(c => c[0] === y));
    f.set = typeof v.f.set === 'string' && v.f.set.length < 12 ? v.f.set : '';
  }
  view = { sort: SORTS.some(s => s[0] === v.sort) ? v.sort : 'recent', f };
}
const save = () => store.setMeta('collView', view).catch(() => {});

export const activeCount = () => GROUPS.reduce((n, g) => n + (g === 'ident' ? Math.min(1, view.f.ident.length) : view.f[g].length), 0) + (view.f.set ? 1 : 0);

// ---- what a card is ---------------------------------------------------------------------------------------------------------
/** place keys of an entry: the function / system key of each home section, 'binder', 'nohome', and 'open' (still to put away) */
function placesOf(e) {
  const out = new Set();
  for (const c of e.copies) {
    if (c.b) out.add('binder');
    else if (c.h) out.add(storage.homeRole(c.h));
    else out.add('nohome');
    if (!c.s) out.add('open');
  }
  return out;
}
const placeLabel = k => k === 'binder' ? t('Ordner') : k === 'nohome' ? t('Ohne Fach') : k === 'open' ? t('Noch einsortieren') : (storage.ROLE_LABELS[k] || k);

function matches(e, f) {
  const oid = e.oracle_id;
  if (f.color.length && !f.color.includes(storage.colourOf(oid))) return false;
  if (f.ident.length) {
    const r = storage.ruleOf(oid);
    if (!r || [...r.cid].some(c => !f.ident.includes(c))) return false;   // colourless cards fit every deck
  }
  if (f.type.length && !f.type.includes(storage.typeOf(oid))) return false;
  if (f.role.length && !f.role.includes(storage.roleOf(oid))) return false;
  if (f.place.length) { const p = placesOf(e); if (!f.place.some(k => p.has(k))) return false; }
  if (f.cond.length && !e.copies.some(c => f.cond.includes(c.cond))) return false;
  if (f.set && e.set_code !== f.set) return false;
  if (f.extra.length && !f.extra.some(k => (k === 'foil' ? e.foil : k === 'proxy' ? e.proxy : k === 'note' ? e.copies.some(c => c.note) : !!e.gone))) return false;
  return true;
}

const name = e => (e.printed_name || e.name || '');
const byName = (a, b) => name(a).localeCompare(name(b), 'de');
const eur = e => storage.eurOf(e);
const SORT_FN = {
  recent: (a, b) => (b.updated || '').localeCompare(a.updated || ''),
  name: byName,
  color: (a, b) => COLOUR_ORDER.indexOf(storage.colourOf(a.oracle_id)) - COLOUR_ORDER.indexOf(storage.colourOf(b.oracle_id)) || byName(a, b),
  price: (a, b) => (eur(b) ?? -1) - (eur(a) ?? -1) || byName(a, b),
  qty: (a, b) => b.qty - a.qty || byName(a, b),
  set: (a, b) => a.set_code.localeCompare(b.set_code) || String(a.collector_number).localeCompare(String(b.collector_number), 'en', { numeric: true }),
  place: (a, b) => { const x = storage.placeOrder(a), y = storage.placeOrder(b); return x[0] - y[0] || x[1] - y[1] || byName(a, b); },
};

/** the entries to show: text search (name, printed name, exact set code, a note) + filters, sorted */
export function apply(items, text = '') {
  const t = text.trim().toLowerCase();
  return items.filter(e => (!t || name(e).toLowerCase().includes(t) || (e.name || '').toLowerCase().includes(t) || e.set_code === t
    || e.copies.some(c => c.note && c.note.toLowerCase().includes(t))) && matches(e, view.f))
    .sort(SORT_FN[view.sort] || SORT_FN.recent);
}

// ---- the bar above the list -----------------------------------------------------------------------------------------------
/** filter button, sort choice and the active filters as chips that remove themselves on tap */
export function renderTools(el, shown, total, rerender) {
  if (!total || !ui) { el.innerHTML = ''; return; }
  const esc = ui.esc, n = activeCount();
  const chips = [];
  for (const g of GROUPS) for (const k of (g === 'ident' ? view.f.ident.slice(0, 1) : view.f[g])) chips.push([g, k, chipLabel(g, k)]);
  if (view.f.set) chips.push(['set', view.f.set, t('Set {code}', { code: view.f.set.toUpperCase() })]);
  const removeLabel = l => t('Filter {name} entfernen', { name: esc(l) });
  const shownText = t('{shown} von {total} verschiedenen Karten', { shown, total });
  el.innerHTML = `<div class="ctools">
      <button data-act="filter" class="${n ? 'primary' : ''}">${t('Filter')}${n ? ` <b class="badge">${n}</b>` : ''}</button>
      <label class="csort"><span class="small">${t('Sortieren:')}</span><select data-sort>${SORTS.map(([k, l]) => `<option value="${k}"${k === view.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    ${n ? `<div class="cchips cactive">${chips.map(([g, k, l]) => `<button class="cchip on" data-g="${g}" data-k="${esc(k)}" aria-label="${removeLabel(l)}">${esc(l)} ×</button>`).join('')}
      <button class="cchip" data-act="reset">${t('Alle aus')}</button></div>
      <div class="small">${shownText}</div>` : ''}`;
  el.querySelector('[data-act=filter]').onclick = () => openFilters(rerender);
  el.querySelector('[data-sort]').onchange = ev => { view.sort = ev.target.value; save(); rerender(); };
  el.querySelectorAll('.cactive [data-g]').forEach(b => { b.onclick = () => { toggle(b.dataset.g, b.dataset.k, false); rerender(); }; });
  const r = el.querySelector('[data-act=reset]');
  if (r) r.onclick = () => { view.f = empty(); save(); rerender(); };
}

function chipLabel(g, k) {
  if (g === 'color') return COLORS.find(c => c[0] === k)?.[1] || k;
  if (g === 'ident') return t('passt zu {colors}', { colors: view.f.ident.join('') });
  if (g === 'type') return TYPES.find(c => c[0] === k)?.[1] || k;
  if (g === 'role') return storage.ROLE_LABELS[k] || k;
  if (g === 'place') return placeLabel(k);
  if (g === 'cond') return t('Zustand {cond}', { cond: k });
  if (g === 'extra') return EXTRAS.find(c => c[0] === k)?.[1] || k;
  return k;
}

function toggle(g, k, on = null) {
  if (g === 'set') { view.f.set = on === false ? '' : k; save(); return; }
  if (g === 'ident' && on === false) { view.f.ident = []; save(); return; }   // the identity chip stands for the whole choice
  const list = view.f[g];
  const has = list.includes(k);
  if (on === null ? has : !on) view.f[g] = list.filter(x => x !== k);
  else if (!has) list.push(k);
  save();
}

// ---- the filter sheet -------------------------------------------------------------------------------------------------------
function openFilters(rerender) {
  const esc = ui.esc;
  const items = [...store.items.values()];
  const count = () => apply(items).length;
  // only offer what the collection holds
  const places = new Map(), sets = new Map();
  for (const e of items) {
    for (const k of placesOf(e)) places.set(k, (places.get(k) || 0) + 1);
    sets.set(e.set_code, (sets.get(e.set_code) || 0) + 1);
  }
  const placeKeys = [...places.keys()].sort((a, b) => placeRank(a) - placeRank(b));
  // conditions only show up once a card has one (or while such a filter is still set)
  const condKeys = store.CONDS.filter(k => view.f.cond.includes(k) || items.some(e => e.copies.some(c => c.cond === k)));
  const group = (g, title, opts, hint = '') => `<h3>${title}</h3>${hint ? `<p class="small">${hint}</p>` : ''}
    <div class="cchips">${opts.map(([k, l]) => `<button class="cchip${g === 'ident' ? ' mana m' + k : ''}${view.f[g].includes(k) ? ' on' : ''}" data-g="${g}" data-k="${esc(k)}"${g === 'ident' ? ` aria-label="${MANA_NAME[k]}"` : ''}>${esc(l)}</button>`).join('')}</div>`;
  const doneText = t('Fertig: <span data-count>{n}</span> Karten zeigen', { n: count() });
  const b = ui.openSheet(`<h2>${t('Filter')}</h2>
    ${!storage.rolesReady() ? `<p class="small">${t('Die Kartendaten laden noch. Farbe, Typ und Aufgabe gehen gleich.')}</p>` : ''}
    ${group('color', t('Farbe'), COLORS)}
    ${group('ident', t('Passt in ein Deck mit den Farben'), IDENT, t('Zeigt Karten, deren Farbidentität in diese Farben passt: W Weiß, U Blau, B Schwarz, R Rot, G Grün. Farblose Karten passen immer.'))}
    ${group('type', t('Kartentyp'), TYPES)}
    ${group('role', t('Aufgabe'), storage.ROLE_KEYS.map(k => [k, storage.ROLE_LABELS[k]]))}
    ${group('place', t('Ort'), placeKeys.map(k => [k, placeLabel(k)]))}
    <h3>${t('Set')}</h3><select data-set><option value="">${t('Alle Sets')}</option>${[...sets].sort((a, b) => a[0].localeCompare(b[0])).map(([k, n]) =>
      `<option value="${esc(k)}"${k === view.f.set ? ' selected' : ''}>${esc(k.toUpperCase())} (${n})</option>`).join('')}</select>
    ${condKeys.length ? group('cond', t('Zustand'), condKeys.map(k => [k, `${store.COND_LABELS[k]} (${k})`])) : ''}
    ${group('extra', t('Besonderes'), EXTRAS)}
    <div class="buttons"><button class="primary" data-act="done">${doneText}</button><button data-act="reset">${t('Alles zurücksetzen')}</button></div>`, () => rerender());
  const refresh = () => { b.querySelector('[data-count]').textContent = count(); rerender(); };
  b.onclick = ev => {
    const chip = ev.target.closest('.cchip[data-g]');
    if (chip) { toggle(chip.dataset.g, chip.dataset.k); chip.classList.toggle('on'); refresh(); return; }
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'done') ui.closeSheet();
    if (act === 'reset') { view.f = empty(); save(); b.querySelectorAll('.cchip.on').forEach(c => c.classList.remove('on')); b.querySelector('[data-set]').value = ''; refresh(); }
  };
  b.querySelector('[data-set]').onchange = ev => { toggle('set', ev.target.value, ev.target.value ? true : false); refresh(); };
}
function placeRank(k) {
  if (k === 'open') return -1;
  if (k === 'binder') return 900;
  if (k === 'nohome') return 901;
  const own = storage.SYSTEMS[storage.getSettings().system]?.keys || [];   // the sections of the current system first
  const i = own.indexOf(k);
  if (i >= 0) return i;
  if (k === storage.BULK) return 100;
  const j = storage.ALL_KEYS.indexOf(k);
  return j < 0 ? 800 : 200 + j;
}
