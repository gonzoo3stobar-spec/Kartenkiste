// Deck screen: the list of decks, one deck (commander, legality, role statistics, cards with "Besitz / in anderem Deck / fehlt"),
// adding cards by typing, from the collection or by scanning (the scan screen has a deck switch). UI text German.

import * as store from './store.js';
import * as st from './storage.js';
import * as dk from './decks.js';
import { canBeCommander, identityText, ROLE_HINTS, CURVE, TYPE_NAMES, TYPE_ORDER, PROBLEM_CODES, formatsHtml } from './commander.js';
import { openTyping, ownedOf } from './typing.js';
import { deckStats } from './life.js';
import { refreshPrices, fmtPrice, CUR } from './prices.js';
import { t, tn, LOCALE, isEn } from './i18n.js';

let h = null;   // { openSheet, closeSheet, toast, esc, imgUrl, cardOf, cardById, show, setScanDeck, scanDeck() }
let openId = null;
const fmt = n => Number(n).toLocaleString(LOCALE);
export function initDeckUi(helpers) { h = helpers; }

// ---- buying missing cards at Cardmarket (Gonzo 2026-12-03): no partner programme, a pure convenience. Cardmarket matches English
// names; the wants list takes pasted text with one card per line ("1 Sol Ring").
const CM_LANG = isEn ? 'en' : 'de';
const CM_SEARCH = name => `https://www.cardmarket.com/${CM_LANG}/Magic/Products/Search?searchString=${encodeURIComponent(name)}`;
const CM_WANTS = `https://www.cardmarket.com/${CM_LANG}/Magic/Wants`;
export function missingText(v) {
  return v.rows.filter(r => r.missing).sort((a, b) => a.card.name.localeCompare(b.card.name, 'en'))
    .map(r => `${r.missing} ${r.card.name}`).join('\n');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* old browser or no permission: select the field instead */ }
  return false;
}
function openBuySheet(id) {
  const v = dk.view(id), esc = h.esc, text = missingText(v), rows = v.rows.filter(r => r.missing);
  const n = rows.reduce((s, r) => s + r.missing, 0);
  const b = h.openSheet(`<h2>${t('Fehlende Karten kaufen')}</h2>
    <p class="small">${tn(n, '{n} Karte fehlt in „{name}“. So kaufst du alles auf einmal bei Cardmarket:', '{n} Karten fehlen in „{name}“. So kaufst du alles auf einmal bei Cardmarket:', { name: esc(v.deck.name) })}</p>
    <ol class="buysteps small"><li>${t('Tippe auf „Liste kopieren“.')}</li><li>${t('Öffne Cardmarket und melde dich an.')}</li>
      <li>${t('Lege unter „Wants“ eine neue Liste an und füge die kopierte Liste in das Textfeld ein.')}</li>
      <li>${t('Cardmarket sucht dir dann die günstigsten Händler für die ganze Liste.')}</li></ol>
    <textarea class="buylist" rows="${Math.min(8, Math.max(3, rows.length))}" readonly>${esc(text)}</textarea>
    <div class="buttons"><button class="primary" data-act="copy">${t('Liste kopieren')}</button>
      <a class="btn" href="${CM_WANTS}" target="_blank" rel="noopener">${t('Cardmarket öffnen ↗')}</a></div>
    <h3>${t('Einzeln suchen')}</h3>
    <ul class="buyone">${rows.map(r => `<li><span>${r.missing}× ${esc(r.card.printed_name || r.card.name)}</span>
      <a href="${CM_SEARCH(r.card.name)}" target="_blank" rel="noopener">${t('suchen ↗')}</a></li>`).join('')}</ul>
    <p class="small">${t('Cardmarket ist ein eigener Marktplatz. Die Kartenkiste bekommt dafür kein Geld.')}</p>`);
  b.querySelector('[data-act=copy]').onclick = async () => {
    if (await copyText(text)) { h.toast(t('Liste kopiert. Jetzt bei Cardmarket einfügen.')); return; }
    const ta = b.querySelector('.buylist'); ta.focus(); ta.select();
    h.toast(t('Markiert. Tippe auf „Kopieren“, um die Liste zu übernehmen.'));
  };
}
/** the deck as text for other apps and sites: "Commander" and "Deck" blocks with English names, one card per line
 *  (Moxfield, Archidekt and Arena read it, and so does "Liste einfügen" here) */
export function deckText(d) {
  const main = [...d.cards].sort((a, b) => a.name.localeCompare(b.name, 'en')).map(c => `${c.qty} ${c.name}`);
  return (d.commanders.length ? `Commander\n${d.commanders.map(c => `1 ${c.name}`).join('\n')}\n\nDeck\n` : '') + main.join('\n');
}
function openExportSheet(id) {
  const d = store.decks.get(id), text = deckText(d), esc = h.esc;
  const b = h.openSheet(`<h2>${t('Deckliste')}</h2>
    <p class="small">${t('Das ist „{name}“ als Text mit englischen Kartennamen. So kannst du das Deck verschicken oder bei Moxfield,\n    Archidekt und in anderen Apps einfügen. In der Kartenkiste liest „Eintippen“ → „Liste einfügen“ die Liste wieder ein.', { name: esc(d.name) })}</p>
    <textarea class="buylist" rows="10" readonly>${esc(text)}</textarea>
    <div class="buttons"><button class="primary" data-act="copy">${t('Liste kopieren')}</button></div>`);
  b.querySelector('[data-act=copy]').onclick = async () => {
    if (await copyText(text)) { h.toast(t('Deckliste kopiert.')); return; }
    const ta = b.querySelector('.buylist'); ta.focus(); ta.select();
    h.toast(t('Markiert. Tippe auf „Kopieren“, um die Liste zu übernehmen.'));
  };
}
export const currentDeck = () => openId;

export function renderDecks() {
  const el = document.getElementById('screen-decks');
  if (openId && !store.decks.has(openId)) openId = null;
  el.innerHTML = openId ? deckHtml(openId) : listHtml();
  (openId ? bindDeck : bindList)(el);
}

// ---- list of decks -------------------------------------------------------------------------------------------------------
function listHtml() {
  const list = dk.deckList(), esc = h.esc;
  return `<div class="coll-head"><h2>${t('Decks')} <span class="small">${t('Commander')}</span></h2></div>
    <div class="buttons"><button class="primary" data-act="new">${t('Neues Deck')}</button>
      <button data-act="house">${t('Hausregeln')}${dk.houseList().length ? ` <span class="small">(${dk.houseList().length})</span>` : ''}</button></div>
    ${list.length ? `<ul class="menu decks">${list.map(d => {
      const v = dk.view(d.id), n = v.check.stats.total;
      return `<li data-open="${esc(d.id)}"><b>${esc(d.name)}${d.commanders.length ? `<span class="small">${esc(d.commanders.map(c => c.printed_name || c.name).join(' & '))}</span>` : ''}</b>
        <span class="${v.check.ok ? 'ok' : ''}">${n}/100${v.check.ok ? ' ✓' : ''}${v.missing ? ` · ${t('{n} fehlen', { n: v.missing })}` : ''}${dk.overBudget(v) ? ` · <span class="decktag">${t('über Budget')}</span>` : ''}</span></li>`;
    }).join('')}</ul>` : `<div class="box"><p>${t('<b>Noch kein Deck.</b> Lege ein Commander-Deck an und füge Karten per Scan, Eintippen oder aus deiner Sammlung hinzu. Die App prüft die Commander-Regeln für dich.')}</p></div>`}`;
}
function bindList(el) {
  el.querySelector('[data-act=new]').onclick = () => {
    const b = h.openSheet(`<h2>${t('Neues Deck')}</h2><input type="text" data-name placeholder="${t('Name des Decks')}" autocomplete="off" maxlength="60">
      <div class="buttons stack"><button class="primary" data-act="ok">${t('Anlegen')}</button></div>`);
    const input = b.querySelector('[data-name]');
    setTimeout(() => input.focus(), 50);
    const go = async () => { const d = await dk.createDeck(input.value); h.closeSheet(); openId = d.id; renderDecks(); };
    b.querySelector('[data-act=ok]').onclick = go;
    input.onkeydown = e => { if (e.key === 'Enter') go(); };
  };
  el.querySelector('[data-act=house]').onclick = openHouseSheet;
  el.querySelectorAll('[data-open]').forEach(li => { li.onclick = () => { openId = li.dataset.open; renderDecks(); document.querySelector('main').scrollTo(0, 0); }; });
}

// ---- house rules (viewer wish 2026-12-14) ----------------------------------------------------------------------------------
function openHouseSheet() {
  const esc = h.esc, list = dk.houseList();
  const b = h.openSheet(`<h2>${t('Hausregeln')}</h2>
    <p class="small">${t('Karten, die in eurer Spielrunde verboten sind. Die Kartenkiste prüft damit deine eigenen Decks und markiert gebannte Karten rot. Jedes Deck kann die Hausregeln einzeln ausschalten.')}</p>
    ${list.length ? `<ul class="hlist">${list.map(c => `<li><span>${esc(c.printed_name || c.name)}${c.printed_name && c.printed_name !== c.name ? ` <span class="small">${esc(c.name)}</span>` : ''}</span>
      <button class="xs" data-unban="${esc(c.oracle_id)}">${t('Erlauben')}</button></li>`).join('')}</ul>`
      : `<div class="box small">${t('Noch keine Karte gebannt.')}</div>`}
    <div class="buttons"><button class="primary" data-act="ban">${t('Karte bannen')}</button></div>`);
  b.querySelectorAll('[data-unban]').forEach(x => { x.onclick = async () => { await dk.removeHouseBan(x.dataset.unban); openHouseSheet(); }; });
  b.querySelector('[data-act=ban]').onclick = () => openTyping({
    label: t('Welche Karte ist in eurer Runde verboten? Mit „Liste einfügen“ geht auch eine ganze Bannliste.'), addLabel: t('Bannen'), cardOnly: true,
    add: async (card, o) => {
      const ok = await dk.addHouseBan(card);
      if (!o?.quiet) { h.toast(ok ? t('<b>{name}</b> steht jetzt in den Hausregeln.', { name: esc2(card.printed_name || card.name) }) : t('Die Karte steht schon in den Hausregeln.')); openHouseSheet(); }
      return true;
    },
    done: openHouseSheet,
  });
}

// ---- deck value and budget ---------------------------------------------------------------------------------------------------
function valueHtml(v) {
  const d = v.deck, val = dk.deckValue(v), b = d.budget;
  if (!val.total) return '';
  const known = val.missing < val.total;
  const head = known ? `<b>${t('Deckwert ca. {price}', { price: fmtPrice({ value: val.sum, cur: CUR }) })}</b>${val.missing ? ` <span class="small">${tn(val.missing, '({n} Karte ohne Preis)', '({n} Karten ohne Preis)')}</span>` : ''}`
    : `<b>${t('Deckwert')}</b> <span class="small">${t('noch keine Preise geladen')}</span>`;
  let budget = '';
  if (b && b.cur !== CUR) budget = `<div class="small">${t('Budget {b} (in anderer Währung, kein Vergleich)', { b: fmtPrice(b) })}</div>`;
  else if (b) {
    const rest = b.value - val.sum;
    budget = rest < 0 ? `<div class="bad">${t('Budget {b}: {x} drüber', { b: fmtPrice(b), x: fmtPrice({ value: -rest, cur: CUR }) })}</div>`
      : `<div class="ok">${t('Budget {b}: noch {x} frei', { b: fmtPrice(b), x: fmtPrice({ value: rest, cur: CUR }) })}</div>${val.missing ? `<div class="small">${t('Ohne die Karten ohne Preis. Lade die Preise, damit der Vergleich stimmt.')}</div>` : ''}`;
  }
  return `<div class="deckstate deckvalue">${head}${budget}
    <div class="small">${t('Gerechnet mit der Druckversion im Deck, ohne Foil. Andere Drucke derselben Karte können günstiger sein.')}</div>
    <div class="buttons"><button data-act="dprices">${t('Preise laden')}</button><button data-act="budget">${b ? t('Budget ändern') : t('Budget festlegen')}</button></div></div>`;
}
async function loadDeckPrices(id, btn) {
  if (!navigator.onLine) { h.toast(t('Für Preise braucht die App Internet.')); return; }
  const v = dk.view(id);
  const cards = v.rows.map(r => h.cardById(r.card.card_id) || { card_id: r.card.card_id, lang: 'en' });
  btn.disabled = true;
  try {
    await refreshPrices(cards, (done, all) => { btn.textContent = t('Lädt {done}/{all} …', { done, all }); });
  } catch (e) { h.toast(h.esc(e.message), { ms: 6000 }); }
  renderDecks();
}
function askBudget(id) {
  const b = store.decks.get(id).budget;
  const cur = b && b.cur === CUR ? String(b.value).replace('.', isEn ? '.' : ',') : '';
  const raw = prompt(t('Budget für dieses Deck in {cur}. Leer lassen für kein Budget.', { cur: CUR }), cur);
  if (raw === null) return;
  const s = raw.replace(/[€$\s]/g, '');
  if (!s) { dk.setBudget(id, 0); return; }
  const n = Number(isEn ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.'));
  if (!(n > 0 && n <= 1000000)) { h.toast(t('Das ist kein gültiger Betrag.')); return; }
  dk.setBudget(id, n);
}

// ---- one deck --------------------------------------------------------------------------------------------------------------
const bar = (n, max, cls = '') => `<i class="${cls}" style="width:${max ? Math.round(100 * Math.min(n, max) / max) : 0}%"></i>`;
function statsHtml(s) {
  const roles = st.ROLE_KEYS.map(k => {
    const hint = ROLE_HINTS[k], n = s.roles[k];
    const state = hint ? (n < hint[0] ? 'low' : n > hint[1] ? 'high' : 'good') : '';
    return `<div class="stat"><span>${h.esc(st.ROLE_LABELS[k])}</span><span class="meter">${bar(n, hint ? hint[1] * 1.3 : 20, state)}</span>
      <b>${n}</b><span class="small">${hint ? t('üblich {a}–{b}', { a: hint[0], b: hint[1] }) : ''}</span></div>`;
  }).join('');
  const maxC = Math.max(1, ...Object.values(s.curve));
  const curve = `<div class="curve">${CURVE.map(k => `<div><span class="cb"><i style="height:${Math.round(100 * s.curve[k] / maxC)}%"></i></span><b>${s.curve[k]}</b><span class="small">${k}</span></div>`).join('')}</div>`;
  const colors = ['W', 'U', 'B', 'R', 'G', 'C'].filter(c => s.colors[c]).map(c => `<span class="pip pip-${c}">${c === 'C' ? '◇' : c} ${s.colors[c]}</span>`).join(' ');
  const types = [...TYPE_ORDER, ''].concat(['L']).map(t => t && s.types[t] ? `${TYPE_NAMES[t]} ${s.types[t]}` : '').filter(Boolean).join(' · ');
  return `<h3>${t('Aufgaben im Deck')}</h3><div class="stats">${roles}</div>
    <h3>${t('Manakosten')}</h3>${curve}<div class="small">${t('Durchschnitt {avg} · {nonlands} Nicht-Länder, {lands} Länder', { avg: isEn ? String(s.avgMv) : String(s.avgMv).replace('.', ','), nonlands: s.nonlands, lands: s.lands })}</div>
    <h3>${t('Farben und Typen')}</h3><div>${colors || '–'}</div><div class="small">${h.esc(types)}</div>`;
}
const gameDate = iso => { try { return new Date(iso).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return iso; } };
function bilanzHtml(id) {
  const s = deckStats(id), esc = h.esc;
  if (!s.n) return `<h3>${t('Bilanz')}</h3><div class="box small">${t('Mit diesem Deck wurde noch kein Spiel gezählt. Starte im Reiter „Leben“ ein Spiel und wähle dieses Deck.')}</div>`;
  return `<h3>${t('Bilanz')}</h3><div class="bilanz" data-bilanz>
    <div><b>${s.n}</b><span class="small">${t('Spiele')}</span></div><div><b>${s.wins}</b><span class="small">${t('Gewonnen')}</span></div>
    <div><b>${s.losses}</b><span class="small">${t('Verloren')}</span></div><div><b>${s.rate} %</b><span class="small">${t('Gewinnrate')}</span></div></div>
    <ul class="glist">${s.list.slice(0, 8).map(g => `<li><span><b class="${g.result === 'win' ? 'ok' : 'bad'}">${g.result === 'win' ? t('Gewonnen') : t('Verloren')}</b>
      <span class="small">${esc(gameDate(g.at))} · ${t('{n} Spieler', { n: g.players })}</span></span><button class="xs" data-delgame="${esc(g.id)}">${t('Eintrag löschen')}</button></li>`).join('')}</ul>
    ${s.n > 8 ? `<div class="small">${t('Die letzten 8 von {n} Spielen.', { n: s.n })}</div>` : ''}`;
}
function deckHtml(id) {
  const v = dk.view(id), d = v.deck, esc = h.esc, s = v.check.stats;
  const bad = new Set(v.check.errors.filter(e => PROBLEM_CODES.includes(e.code)).flatMap(e => e.cards));
  const nHouse = dk.houseList().length;
  const scanning = h.scanDeck() === id;
  const groups = new Map();
  for (const r of v.rows.filter(x => !x.commander)) {
    const t = st.ruleOf?.(r.card.oracle_id)?.ptype || 'O';
    if (!groups.has(t)) groups.set(t, []);
    groups.get(t).push(r);
  }
  const rowHtml = r => {
    const c = r.card, name = c.printed_name || c.name;
    const status = r.missing ? `<span class="bad">${tn(r.missing, '{n} fehlt', '{n} fehlen')}</span> · <a class="cmlink" href="${CM_SEARCH(c.name)}" target="_blank" rel="noopener">${t('bei Cardmarket ↗')}</a>` : `<span class="ok">${t('Besitz ✓')}</span>`;
    return `<div class="srow deckrow${bad.has(c.name) ? ' problem' : ''}" data-oid="${esc(c.oracle_id)}">
      <img class="thumb" loading="lazy" crossorigin="anonymous" src="${h.imgUrl(c.card_id, 'small')}" data-big="${esc(c.card_id)}" alt="">
      <div class="sinfo"><b class="sname" data-card>${esc(name)}</b>
        <div class="small">${status} · ${t('Besitz {n}', { n: r.owned })}${r.other ? ` · ${t('{n} in anderem Deck', { n: r.other })}` : ''}${bad.has(c.name) ? ` · <span class="bad">${t('Regelproblem')}</span>` : ''}</div></div>
      <div class="sprice">${r.qty}×</div></div>`;
  };
  const errs = v.check.errors.map(e => `<li class="bad">${esc(e.message)}</li>`).join('') + v.check.warnings.map(e => `<li class="small">${esc(e.message)}</li>`).join('');
  return `<div class="deckhead"><button class="xs back" data-act="back">${t('← Alle Decks')}</button>
      <h2 data-act="rename" title="${t('Name ändern')}">${esc(d.name)} <span class="small">✎</span></h2></div>
    <div class="cmdrs">${d.commanders.length ? d.commanders.map(c => `<div class="cmdr"><img crossorigin="anonymous" src="${h.imgUrl(c.card_id, 'small')}" data-big="${esc(c.card_id)}" alt="">
        <div><b>${esc(c.printed_name || c.name)}</b><div class="small">${t('Commander')}</div><button class="xs" data-act="uncmd" data-oid="${esc(c.oracle_id)}">${t('Kein Commander mehr')}</button></div></div>`).join('')
      : `<div class="box small">${t('<b>Noch kein Commander.</b> Tippe bei einer Karte auf „Als Commander“, oder suche ihn mit „Commander wählen“.')}</div>`}</div>
    <div class="deckstate ${v.check.ok ? 'okbox' : ''}"><b>${t('{n}/100 Karten', { n: s.total })}</b>${s.identity.length || d.commanders.length ? ` · ${t('Farbidentität {x}', { x: esc(identityText(new Set(s.identity))) })}` : ''}
      ${v.check.ok ? `<div class="ok">${t('Das Deck ist regelkonform ✓')}</div>` : `<ul class="errs">${errs}</ul>`}
      ${v.missing ? `<div class="small">${tn(v.missing, 'Es fehlen noch {n} Karte aus deiner Sammlung.', 'Es fehlen noch {n} Karten aus deiner Sammlung.')}</div>
        <div class="buttons"><button data-act="buy">${t('Fehlende Karten kaufen')}</button></div>` : ''}
      ${nHouse ? `<label class="check"><input type="checkbox" data-house ${dk.houseOn(d) ? 'checked' : ''}> ${tn(nHouse, 'Hausregeln prüfen ({n} Karte gebannt)', 'Hausregeln prüfen ({n} Karten gebannt)')}</label>` : ''}</div>
    ${valueHtml(v)}
    ${bilanzHtml(id)}
    <div class="buttons"><button data-act="type">${t('Eintippen')}</button><button data-act="coll">${t('Aus der Sammlung')}</button>
      <button data-act="cmdsearch">${t('Commander wählen')}</button></div>
    <label class="check scanline"><input type="checkbox" data-scan ${scanning ? 'checked' : ''}> ${t('Beim Scannen in dieses Deck legen')}</label>
    ${[...groups.keys()].sort((a, b) => TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b)).map(t => `<div class="sgroup"><div class="sgroup-head"><h3>${TYPE_NAMES[t]} <span class="small">${groups.get(t).reduce((n, r) => n + r.qty, 0)}</span></h3></div>
      ${groups.get(t).sort((a, b) => (a.card.printed_name || a.card.name).localeCompare(b.card.printed_name || b.card.name, 'de')).map(rowHtml).join('')}</div>`).join('')}
    ${d.cards.length ? '' : `<p class="empty">${t('Noch keine Karten im Deck.')}</p>`}
    ${statsHtml(s)}
    <div class="buttons">${d.cards.length || d.commanders.length ? `<button data-act="export">${t('Deckliste kopieren')}</button>` : ''}<button class="danger" data-act="delete">${t('Deck löschen')}</button></div>`;
}
function bindDeck(el) {
  const id = openId, esc = h.esc;
  const q = s => el.querySelector(s);
  q('[data-act=back]').onclick = () => { openId = null; renderDecks(); };
  q('[data-act=rename]').onclick = () => {
    const name = prompt(t('Name des Decks'), store.decks.get(id).name);
    if (name !== null) dk.renameDeck(id, name);
  };
  q('[data-act=delete]').onclick = async () => {
    if (!confirm(t('Das Deck „{name}“ löschen? Deine Sammlung bleibt unberührt.', { name: store.decks.get(id).name }))) return;
    await dk.removeDeck(id);
    if (h.scanDeck() === id) h.setScanDeck(null);
    openId = null; renderDecks();
  };
  el.querySelectorAll('[data-delgame]').forEach(b => { b.onclick = async () => {
    if (!confirm(t('Diesen Eintrag löschen? Das Spiel zählt dann nicht mehr in der Bilanz.'))) return;
    await store.deleteGame(b.dataset.delgame);
    renderDecks();
  }; });
  q('[data-scan]').onchange = e => { h.setScanDeck(e.target.checked ? id : null); h.toast(e.target.checked ? t('Beim Scannen kommen die Karten in Sammlung und Deck.') : t('Scannen legt die Karten wieder nur in die Sammlung.')); };
  q('[data-act=type]').onclick = () => openTyping(typingTarget(id));
  q('[data-act=cmdsearch]').onclick = () => openTyping({ ...typingTarget(id), label: t('Suche den Commander. Er zählt als erste Karte des Decks.'), addLabel: t('Als Commander'), commanderBtn: false,
    add: (card, o) => addCardTo(id, card, { ...o, commander: true }) });
  q('[data-act=coll]').onclick = () => openCollectionPicker(id);
  const buy = q('[data-act=buy]'); if (buy) buy.onclick = () => openBuySheet(id);
  const hs = q('[data-house]'); if (hs) hs.onchange = e => dk.setDeckHouse(id, e.target.checked);
  const dp = q('[data-act=dprices]'); if (dp) dp.onclick = e => loadDeckPrices(id, e.currentTarget);
  const bg = q('[data-act=budget]'); if (bg) bg.onclick = () => askBudget(id);
  const exp = q('[data-act=export]'); if (exp) exp.onclick = () => openExportSheet(id);
  el.querySelectorAll('[data-act=uncmd]').forEach(b => { b.onclick = () => dk.removeCommander(id, b.dataset.oid); });
  el.querySelectorAll('.deckrow [data-card]').forEach(n => { n.onclick = () => openCardSheet(id, n.closest('.deckrow').dataset.oid); });
}

/** adds a card to a deck (and to the collection when `own`), or makes it commander -> false when refused */
export async function addCardTo(id, card, { qty = 1, foil = 0, proxy = 0, own = false, commander = false, quiet = false } = {}) {
  const name = card.printed_name || card.name;
  if (own) await h.addToCollection(card, { qty, foil, proxy });
  if (commander) {
    const r = await dk.setCommander(id, card);
    if (!r.ok) { h.toast(esc2(r.message), { ms: 6000 }); return false; }
    if (!quiet) h.toast(t('<b>{name}</b> ist jetzt Commander.', { name: esc2(name) }));
    return true;
  }
  await dk.addCard(id, card, qty);
  if (!quiet) h.toast(own ? t('<b>{name}</b> liegt im Deck und in der Sammlung.', { name: esc2(name) }) : t('<b>{name}</b> liegt im Deck.', { name: esc2(name) }));
  return true;
}
const esc2 = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function typingTarget(id) {
  return { label: t('Ins Deck „{name}“', { name: store.decks.get(id).name }), deck: true, addLabel: t('Ins Deck'), commanderBtn: true, add: (card, o) => addCardTo(id, card, o) };
}

function openCardSheet(id, oid) {
  const v = dk.view(id), r = v.rows.find(x => x.card.oracle_id === oid);
  if (!r) return;
  const c = r.card, name = c.printed_name || c.name, esc = h.esc;
  const can = canBeCommander(oid);
  const b = h.openSheet(`<div class="result"><img class="cardimg" crossorigin="anonymous" src="${h.imgUrl(c.card_id)}" alt="${esc(name)}">
      <div class="result-info"><h2>${esc(name)}</h2><div class="small">${esc(st.ROLE_LABELS[st.roleOf(oid)] || '')}</div>
        <div class="small">${t('Besitz {n}', { n: r.owned })}${r.other ? ` · ${t('{n} in anderem Deck', { n: r.other })}` : ''}${r.missing ? ` · <span class="bad">${t('{n} fehlen', { n: r.missing })}</span>` : ''}</div>
        ${dk.houseList().some(x => x.oracle_id === oid) ? `<div class="small bad">${t('Nach euren Hausregeln gebannt')}${dk.houseOn(v.deck) ? '' : ` ${t('(in diesem Deck ausgeschaltet)')}`}</div>` : ''}
        ${formatsHtml(oid)}
        <div class="row"><div class="stepper"><button data-act="minus" aria-label="${t('weniger')}">−</button><b data-qty>${r.qty}</b><button data-act="plus" aria-label="${t('mehr')}">+</button></div></div></div></div>
    <div class="buttons stack">${can.ok !== false && !r.commander ? `<button data-act="cmd">${t('Als Commander')}</button>` : ''}
      <button class="danger" data-act="remove">${t('Aus dem Deck entfernen')}</button></div>`);
  b.querySelector('[data-act=minus]').onclick = async () => { await dk.setQty(id, oid, r.qty - 1); h.closeSheet(); if (r.qty > 1) openCardSheet(id, oid); };
  b.querySelector('[data-act=plus]').onclick = async () => { await dk.setQty(id, oid, r.qty + 1); h.closeSheet(); openCardSheet(id, oid); };
  b.querySelector('[data-act=remove]').onclick = async () => { await dk.setQty(id, oid, 0); h.closeSheet(); };
  b.querySelector('[data-act=cmd]')?.addEventListener('click', async () => { const res = await dk.setCommander(id, c); h.closeSheet(); if (!res.ok) h.toast(esc(res.message), { ms: 6000 }); });
}

function openCollectionPicker(id) {
  const esc = h.esc;
  const b = h.openSheet(`<h2>${t('Aus der Sammlung')}</h2><input type="search" data-q placeholder="${t('In der Sammlung suchen')}" autocomplete="off"><ul class="plist" data-list></ul>`);
  const list = b.querySelector('[data-list]');
  const render = () => {
    const f = b.querySelector('[data-q]').value.trim().toLowerCase();
    const d = store.decks.get(id);
    const by = new Map();
    for (const e of store.items.values()) { if (!e.oracle_id) continue; const x = by.get(e.oracle_id) || { e, n: 0 }; x.n += e.qty; by.set(e.oracle_id, x); }
    const rows = [...by.values()].filter(x => !f || (x.e.name || '').toLowerCase().includes(f) || (x.e.printed_name || '').toLowerCase().includes(f))
      .sort((a, c) => (a.e.printed_name || a.e.name).localeCompare(c.e.printed_name || c.e.name, 'de')).slice(0, 60);
    list.innerHTML = rows.map(({ e, n }) => {
      const inDeck = d.cards.find(c => c.oracle_id === e.oracle_id)?.qty || (d.commanders.some(c => c.oracle_id === e.oracle_id) ? 1 : 0);
      return `<li data-oid="${esc(e.oracle_id)}" data-key="${esc(e.key)}"><img loading="lazy" crossorigin="anonymous" src="${h.imgUrl(e.card_id, 'small')}" alt="">
        <div><b>${esc(e.printed_name || e.name)}</b><div class="small">${t('Besitz {n}×', { n })} · ${inDeck ? t('{n}× in diesem Deck', { n: inDeck }) : t('noch nicht im Deck')}</div></div><button class="xs" data-add>+ 1</button></li>`;
    }).join('') || `<li class="small">${t('Nichts gefunden.')}</li>`;
  };
  render();
  b.querySelector('[data-q]').oninput = render;
  list.onclick = async e => {
    const li = e.target.closest('li[data-oid]');
    if (!li || !e.target.closest('[data-add]')) return;
    const entry = store.items.get(li.dataset.key);
    await dk.addCard(id, { oracle_id: entry.oracle_id, card_id: entry.card_id, name: entry.name, printed_name: entry.printed_name }, 1);
    render();
  };
}
