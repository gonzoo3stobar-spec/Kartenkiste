// UI language (German / English). The German text is the key: t('Sammlung') returns 'Collection' in English
// (dictionary js/lang-en.js), and the German text itself in German, so German stays exactly as written in the code.
//
// - Placeholders: t('{n} Karten', { n }) -> '{n} cards'. Values are inserted as given (escape HTML before, as before).
// - Context: a German text that needs two different English words gets a suffix, t('Leben|tab'); the suffix is cut off
//   in German. Use it only when one German word really means two things.
// - The language is read once at load from localStorage 'kk-lang' (sync: module constants like labels are built at import
//   time). Changing it stores the new value and reloads the page (setLang). No choice yet = German until the first-start
//   question (app.js) has asked; installed apps from before the English version never get asked and stay German.
// - Card names, card text and set names come from the card data / Scryfall and are never translated here.

import EN from './lang-en.js';

const KEY = 'kk-lang';
let stored = null;
try { stored = localStorage.getItem(KEY); } catch { /* private mode: German, ask every start */ }

export const lang = stored === 'en' ? 'en' : 'de';
/** true once the user (or the existing-user rule) has picked a language */
export const langChosen = stored === 'en' || stored === 'de';
/** locale for numbers and dates */
export const LOCALE = lang === 'en' ? 'en-US' : 'de-DE';
export const isEn = lang === 'en';

try { document.documentElement.lang = lang; } catch { /* worker / node */ }

const missing = new Set();
const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s);
const strip = s => s.replace(/\|[a-z0-9-]+$/, '');

/** translate a German UI text (see the header) */
export function t(de, vars) {
  if (lang === 'en') {
    const en = EN[de];
    if (en != null) return fill(en, vars);
    if (!missing.has(de)) { missing.add(de); console.warn('i18n: no English for', JSON.stringify(de)); }
  }
  return fill(strip(de), vars);
}
/** one/many: tn(n, '{n} Karte', '{n} Karten') */
export const tn = (n, one, many, vars = {}) => t(n === 1 ? one : many, { n, ...vars });

/** language for a new user: the phone's language when it is German, otherwise English */
export function guessLang() {
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'de']);
  return String(list[0] || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
}
/** stores the choice; reload = true reloads the page when the language changes */
export function setLang(l, { reload = true } = {}) {
  const next = l === 'en' ? 'en' : 'de';
  try { localStorage.setItem(KEY, next); } catch { /* */ }
  if (reload && next !== lang) location.reload();
}
/** translates the static texts of a page part (index.html): text nodes and placeholder / aria-label / title, exact matches only */
export function translateDom(root) {
  if (lang !== 'en' || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const s = n.nodeValue, k = s.trim();
    if (k && EN[k] != null) n.nodeValue = s.replace(k, EN[k]);
  }
  for (const el of root.querySelectorAll('[placeholder],[aria-label],[title]')) {
    for (const a of ['placeholder', 'aria-label', 'title']) {
      const v = el.getAttribute(a);
      if (v && EN[v] != null) el.setAttribute(a, EN[v]);
    }
  }
}
/** dev / checks: German keys asked for without an English text in this session */
export const missingEnglish = () => [...missing];
