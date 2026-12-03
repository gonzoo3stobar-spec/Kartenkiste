// Collection as CSV: reads the files Moxfield and ManaBox export (format found by the header, as in the MTG-Bibliothek) and
// writes the Moxfield collection format, which most other apps read. Importing adds to the collection, it never replaces it.
// Places (Fach, Ordner) are not part of a CSV: the backup file is for that.
//
// Conditions: the app keeps the Cardmarket scale (store.CONDS), the files use the American one. "Near Mint" is what every
// export writes when nobody chose a condition, so it is read as "no condition" (otherwise one import would tag every card).

import * as store from './store.js';
import { normalizeName } from './match.js';
import { matchLine, printingsOf, defaultPrinting } from './typing.js';
import { shareFile } from './backup.js';
import { t, tn, LOCALE } from './i18n.js';

let h = null;   // { ctx(), cardOf(i), openSheet, closeSheet, toast, esc, afterImport() }
export function initCsv(helpers) { h = helpers; }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const MAX_BYTES = 10 * 1024 * 1024, MAX_ROWS = 50000, MAX_COPIES = 100000, MAX_QTY = 999;

// ---- plain CSV ------------------------------------------------------------------------------------------------------------
/** text -> rows of fields (quotes, doubled quotes, line breaks inside quotes; the delimiter is ; when the first line has more of them) */
export function parseCsv(text) {
  const s = String(text || '').replace(/^﻿/, '');
  const first = s.split(/\r?\n/, 1)[0] || '';
  const count = ch => first.split(ch).length - 1;
  const d = count('\t') > count(',') && count('\t') > count(';') ? '\t' : count(';') > count(',') ? ';' : ',';
  const rows = [];
  let row = [], field = '', quoted = false, i = 0, any = false;
  const endField = () => { row.push(field); field = ''; };
  const endRow = () => { endField(); if (any || row.length > 1 || row[0] !== '') rows.push(row); row = []; any = false; };
  while (i < s.length) {
    const c = s[i];
    if (quoted) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i += 2; continue; } quoted = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"' && field === '') { quoted = true; any = true; i++; continue; }
    if (c === d) { endField(); i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { endRow(); i++; continue; }
    field += c; i++;
  }
  if (field !== '' || row.length) endRow();
  return rows;
}
/** rows -> CSV text, every field quoted, \n line ends (what Moxfield writes) */
export const toCsv = rows => rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n') + '\n';

// ---- conditions and languages -----------------------------------------------------------------------------------------------
const COND_IN = {
  mint: 'MT', m: 'MT', mt: 'MT',
  excellent: 'EX', ex: 'EX', lp: 'EX', 'lightly played': 'EX', lightly_played: 'EX', sp: 'EX', 'slightly played': 'EX',
  good: 'GD', gd: 'GD', mp: 'GD', 'moderately played': 'GD', moderately_played: 'GD',
  'light played': 'LP', light_played: 'LP',
  played: 'PL', pl: 'PL', hp: 'PL', 'heavily played': 'PL', heavily_played: 'PL', heavy_played: 'PL',
  poor: 'PO', po: 'PO', dmg: 'PO', dm: 'PO', d: 'PO', damaged: 'PO',
};
/** condition of a file -> store code or null (Near Mint and everything unknown: no condition) */
export const condIn = v => COND_IN[String(v || '').trim().toLowerCase()] || null;
const COND_OUT = { MT: 'Near Mint', NM: 'Near Mint', EX: 'Lightly Played', GD: 'Moderately Played', LP: 'Moderately Played', PL: 'Heavily Played', PO: 'Damaged' };
const LANG_IN = {
  en: 'en', eng: 'en', english: 'en', englisch: 'en', de: 'de', ger: 'de', deu: 'de', german: 'de', deutsch: 'de',
  fr: 'fr', french: 'fr', it: 'it', italian: 'it', es: 'es', sp: 'es', spanish: 'es', pt: 'pt', portuguese: 'pt', ja: 'ja', jp: 'ja', japanese: 'ja',
  ko: 'ko', kr: 'ko', korean: 'ko', ru: 'ru', russian: 'ru', zhs: 'zhs', cs: 'zhs', 'chinese simplified': 'zhs', 'simplified chinese': 'zhs',
  zht: 'zht', ct: 'zht', 'chinese traditional': 'zht', 'traditional chinese': 'zht',
};
const LANG_OUT = { en: 'English', de: 'German', fr: 'French', it: 'Italian', es: 'Spanish', pt: 'Portuguese', ja: 'Japanese', ko: 'Korean', ru: 'Russian',
  zhs: 'Chinese Simplified', zht: 'Chinese Traditional' };
const truthy = v => ['foil', 'etched', 'yes', 'true', '1', 'y', 'x'].includes(String(v || '').trim().toLowerCase());

// ---- reading ----------------------------------------------------------------------------------------------------------------
/** CSV text -> { fmt: 'moxfield' | 'manabox' | 'generic' | null, rows: [{line, name, qty, set, cn, sid, lang, foil, proxy, cond, note}],
 *  skipped: [{line, name, reason}] }; fmt null: not a collection file */
export function readRows(text) {
  const all = parseCsv(text);
  if (!all.length) return { fmt: null, rows: [], skipped: [{ line: 1, name: '', reason: t('Die Datei ist leer.') }] };
  const head = all[0].map(x => String(x).trim().toLowerCase());
  const has = k => head.includes(k);
  const fmt = has('scryfall id') || has('manabox id') || has('set code') ? 'manabox'
    : has('edition') && has('count') ? 'moxfield'
      : has('name') && (has('count') || has('quantity') || has('qty')) ? 'generic' : null;
  if (!fmt) return { fmt: null, rows: [], skipped: [{ line: 1, name: '', reason: t('Die Datei hat kein bekanntes Format. Die Kartenkiste liest CSV-Dateien von Moxfield und ManaBox.') }] };
  if (all.length - 1 > MAX_ROWS) return { fmt: null, rows: [], skipped: [{ line: 1, name: '', reason: t('Die Datei hat zu viele Zeilen (höchstens 50.000).') }] };
  const col = (r, ...keys) => { for (const k of keys) { const i = head.indexOf(k); if (i >= 0 && r[i] != null && String(r[i]).trim() !== '') return String(r[i]).trim(); } return ''; };
  const rows = [], skipped = [];
  for (let n = 1; n < all.length; n++) {
    const r = all[n], line = n + 1;
    const name = col(r, 'name');
    const sidRaw = col(r, 'scryfall id').toLowerCase();
    const countText = col(r, 'count', 'quantity', 'qty');
    const qty = countText ? Math.floor(Number(countText.replace(',', '.'))) : 1;
    if ((!name && !UUID.test(sidRaw)) || !(qty > 0)) { skipped.push({ line, name, reason: t('Zeile ohne Kartenname oder Anzahl.') }); continue; }
    rows.push({ line, name, qty: Math.min(MAX_QTY, qty), set: col(r, fmt === 'manabox' ? 'set code' : 'edition', 'set code', 'set').toLowerCase(),
      cn: col(r, 'collector number'), sid: UUID.test(sidRaw) ? sidRaw : '', lang: LANG_IN[col(r, 'language').toLowerCase()] || null,
      foil: truthy(col(r, 'foil')) ? 1 : 0, proxy: truthy(col(r, 'proxy')) ? 1 : 0, cond: condIn(col(r, 'condition')),
      note: store.cleanNote(col(r, 'tags', 'notes', 'note')) });
  }
  return { fmt, rows, skipped };
}

// ---- finding the printing -----------------------------------------------------------------------------------------------------
const front = s => String(s || '').split(' // ')[0];
function oracleOfName(name) {
  let m = matchLine({ name, set: null, cn: null });
  if (m.status !== 'ok' && name.includes(' // ')) m = matchLine({ name: front(name), set: null, cn: null });
  return m.status === 'ok' ? m.oi : -1;
}
/** does the row's name stand for this card? (a stale set code or a typo in the number must not import another card) */
function nameFits(row, card) {
  if (!row.name) return true;
  const want = normalizeName(row.name), wantFront = normalizeName(front(row.name));
  for (const n of [card.name, card.printed_name]) {
    if (!n) continue;
    if (normalizeName(n) === want || normalizeName(front(n)) === wantFront) return true;
  }
  return oracleOfName(row.name) === card.oracle;
}
/** the card of an import row: Scryfall id > set + number (+ language) when the name agrees > the name -> card or null */
export function resolveRow(row) {
  const db = h.ctx().db;
  if (row.sid) { const i = db.indexOfId(row.sid); if (i >= 0) return h.cardOf(i); }
  if (row.set && row.cn) {
    for (const lang of row.lang ? [row.lang, null] : [null]) {
      const i = db.lookupSetCn(row.set, row.cn, lang)[0];
      if (i === undefined) continue;
      const card = h.cardOf(i);
      if (nameFits(row, card)) return card;
    }
  }
  if (!row.name) return null;
  const oi = oracleOfName(row.name);
  if (oi < 0) return null;
  const prints = printingsOf(oi);
  const inSet = row.set ? prints.filter(c => c.set_code === row.set) : [];
  return inSet.find(c => c.lang === (row.lang || 'en')) || inSet[0] || defaultPrinting(oi, row.lang);
}

// ---- writing ------------------------------------------------------------------------------------------------------------------
const HEADER = ['Count', 'Tradelist Count', 'Name', 'Edition', 'Condition', 'Language', 'Foil', 'Tags', 'Last Modified', 'Collector Number', 'Alter', 'Proxy', 'Purchase Price'];
/** the collection as Moxfield CSV: one line per card, foil, condition and note */
export function collectionCsv(entries) {
  const rows = [HEADER];
  const sorted = [...entries].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'en') || a.set_code.localeCompare(b.set_code)
    || String(a.collector_number).localeCompare(String(b.collector_number), 'en', { numeric: true }) || a.foil - b.foil);
  for (const e of sorted) {
    const groups = new Map();
    for (const c of e.copies) { const k = (c.cond || '') + '|' + (c.note || ''); groups.set(k, { cond: c.cond, note: c.note, n: (groups.get(k)?.n || 0) + 1 }); }
    for (const g of groups.values()) {
      rows.push([g.n, 0, e.name, e.set_code, COND_OUT[g.cond] || 'Near Mint', LANG_OUT[e.lang] || e.lang, e.foil ? 'foil' : '', g.note || '',
        String(e.updated || '').replace('T', ' ').replace(/Z$/, ''), e.collector_number, 'False', e.proxy ? 'True' : 'False', '']);
    }
  }
  return toCsv(rows);
}
const pad = n => String(n).padStart(2, '0');
export function csvFile(d = new Date()) {
  return new File([collectionCsv([...store.items.values()])], `kartenkiste-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`, { type: 'text/csv' });
}

// ---- the sheet ----------------------------------------------------------------------------------------------------------------
const FMT_NAME = { moxfield: 'Moxfield', manabox: 'ManaBox', generic: t('einfache Liste') };
const num = n => Number(n).toLocaleString(LOCALE);

export function openCsv() {
  const b = h.openSheet(`<h2>${t('Import und Export')}</h2>
    <p class="small">${t('Hier holst du deine Sammlung aus einer anderen App in die Kartenkiste oder nimmst sie dorthin mit. Die Kartenkiste\n    liest und schreibt dafür CSV-Dateien, wie Moxfield und ManaBox sie verwenden.')}</p>
    <h3>${t('Sammlung importieren')}</h3>
    <p class="small">${t('Exportiere deine Sammlung in Moxfield oder ManaBox als CSV-Datei und wähle die Datei hier aus. Die Karten kommen zu\n    deiner Sammlung dazu, es wird nichts ersetzt. Bevor etwas gespeichert wird, zeigt dir die App, was sie gefunden hat.')}</p>
    <div class="buttons"><button class="primary" data-act="pick">${t('CSV-Datei auswählen')}</button></div>
    <input type="file" data-file accept=".csv,text/csv,text/comma-separated-values,text/plain" hidden>
    <div data-preview></div>
    <h3>${t('Sammlung exportieren')}</h3>
    <p class="small">${t('Die Datei hat das Format von Moxfield, das auch ManaBox und viele andere Apps einlesen. Fächer und Ordner stehen\n    nicht darin, dafür ist die Sicherungsdatei da.')}</p>
    <div class="buttons"><button data-act="export">${t('CSV-Datei speichern')}</button></div>`);
  const input = b.querySelector('[data-file]'), prev = b.querySelector('[data-preview]');
  b.querySelector('[data-act=pick]').onclick = () => {
    if (!h.ctx()) { h.toast(t('Die Kartenliste lädt noch. Gleich nochmal versuchen.')); return; }
    input.click();
  };
  b.querySelector('[data-act=export]').onclick = () => {
    if (!store.items.size) { h.toast(t('Die Sammlung ist noch leer.')); return; }
    // no await before shareFile(): Safari only opens the share sheet straight from the tap
    shareFile(csvFile(), t('Kartenkiste-Sammlung')).then(how => {
      if (how !== 'cancelled') h.toast(how === 'shared' ? t('CSV-Datei weitergegeben.') : t('CSV-Datei heruntergeladen (Ordner „Downloads“).'), { ms: 5000 });
    });
  };
  input.onchange = async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) { h.toast(t('Die Datei ist zu groß (höchstens 10 MB).'), { ms: 6000 }); return; }
    let text;
    try { text = await file.text(); } catch { h.toast(t('Die Datei konnte nicht gelesen werden.')); return; }
    await preview(prev, text);
  };
}

async function preview(el, text) {
  const esc = h.esc;
  const { fmt, rows, skipped } = readRows(text);
  if (!fmt) { el.innerHTML = `<div class="box"><p class="bad">${esc(skipped[0]?.reason || t('Die Datei konnte nicht gelesen werden.'))}</p></div>`; return; }
  el.innerHTML = `<div class="box small" data-prog>${t('Die App sucht die Karten …')}</div>`;
  const prog = el.querySelector('[data-prog]');
  const found = [];
  let t0 = performance.now();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    let card = null;
    try { card = resolveRow(r); } catch (e) { console.warn('csv row', r.line, e); }
    if (card) found.push({ ...r, card });
    else skipped.push({ line: r.line, name: r.name, reason: r.set && r.cn ? t('Karte nicht gefunden ({set} {cn}).', { set: r.set.toUpperCase(), cn: r.cn }) : t('Karte nicht gefunden.') });
    if (performance.now() - t0 > 60) {   // let the screen breathe
      if (!el.isConnected) return;
      prog.textContent = t('Die App sucht die Karten: Zeile {i} von {n} …', { i: i + 1, n: rows.length });
      await new Promise(res => setTimeout(res, 0));
      t0 = performance.now();
    }
  }
  if (!el.isConnected) return;
  skipped.sort((a, c) => a.line - c.line);
  const total = found.reduce((s, r) => s + r.qty, 0);
  const tooMany = total + store.totalCount() > MAX_COPIES;
  el.innerHTML = `<div class="box">
    <p>${t('<b>{cards}</b> in {rows} gefunden <span class="small">(Format: {fmt})</span>.', { cards: tn(total, '{n} Karte', '{n} Karten', { n: num(total) }), rows: tn(found.length, '{n} Zeile', '{n} Zeilen', { n: num(found.length) }), fmt: esc(FMT_NAME[fmt]) })}</p>
    ${skipped.length ? `<p class="small bad">${tn(skipped.length, '{n} Zeile wurde nicht erkannt und wird übersprungen:', '{n} Zeilen wurden nicht erkannt und werden übersprungen:', { n: num(skipped.length) })}</p>
      <ul class="small skiplist">${skipped.slice(0, 30).map(s => `<li>${t('Zeile {n}', { n: s.line })}${s.name ? ': ' + esc(s.name) : ''} · ${esc(s.reason)}</li>`).join('')}
      ${skipped.length > 30 ? `<li>${t('… und {n} weitere.', { n: skipped.length - 30 })}</li>` : ''}</ul>` : ''}
    ${tooMany ? `<p class="bad">${t('Zusammen mit deiner Sammlung wären das mehr als 100.000 Karten. So viele fasst die App nicht.')}</p>` : ''}
    ${store.items.size && found.length ? `<p class="small">${t('Die Karten kommen zu deiner Sammlung dazu. Speichere vorher eine Sicherung, wenn du den Import später zurücknehmen können willst.')}</p>` : ''}
    <div class="buttons"><button class="primary" data-act="add" ${found.length && !tooMany ? '' : 'disabled'}>${tn(total, '{n} Karte hinzufügen', '{n} Karten hinzufügen', { n: num(total) })}</button>
      <button data-act="cancel">${t('Abbrechen')}</button></div></div>`;
  el.scrollIntoView?.({ block: 'nearest' });
  el.querySelector('[data-act=cancel]').onclick = () => { el.innerHTML = ''; };
  el.querySelector('[data-act=add]').onclick = async ev => {
    ev.currentTarget.disabled = true;
    const n = await store.addMany(found);
    await h.afterImport();
    h.closeSheet();
    h.toast(tn(n, '{n} Karte importiert. Sie liegen jetzt bei „Einsortieren“.', '{n} Karten importiert. Sie liegen jetzt bei „Einsortieren“.', { n: num(n) }), { ms: 6000 });
  };
}
