// Tab "Zubehör": five category tiles, each opens one idea list in Gonzo's Amazon storefront (Gonzo 2026-12-03).
// Amazon shows the real photos, ratings and prices there; the app only shows an AI category image ("KI-Beispielbild").
// The products themselves are managed in the storefront (amazon.de/shop/gonzoo3stobar -> Inhalt verwalten), so changing
// them needs no app release. Tag kartenkiste01-21 keeps clicks from the app measurable on their own.

import { FOLLOW } from './help.js';

const TAG = 'kartenkiste01-21';
const LIST = id => `https://www.amazon.de/shop/gonzoo3stobar/list/${id}?linkCode=spc&tag=${TAG}`;

// img: file in img/zubehoer/ (null = drawn dice symbol until the AI image exists)
export const CATEGORIES = [
  { id: '3T3DHJRRMA4HJ', title: 'Hüllen', sub: 'Damit nichts verkratzt', img: 'huellen.webp' },
  { id: '3QPELNGZ72LRD', title: 'Deckboxen', sub: 'Für dein Commander-Deck', img: 'deckboxen.webp' },
  { id: '1OO6MK42WHIS1', title: 'Ordner & Sammeln', sub: 'Ordner und Kartons', img: 'ordner.webp' },
  { id: '3LFDT7IOSKMLC', title: 'Spieltisch', sub: 'Spielmatten', img: 'spieltisch.webp' },
  { id: '3OR3625RVC6MK', title: 'Würfel & Zubehör', sub: 'Zähler, Token, Toploader', img: 'wuerfel.webp' },
];

const DICE = `<svg class="z-dice" viewBox="0 0 120 120" aria-hidden="true">
  <rect x="14" y="30" width="54" height="54" rx="10" fill="#111" stroke="#555" stroke-width="2" transform="rotate(-12 41 57)"/>
  <g fill="#eee" transform="rotate(-12 41 57)"><circle cx="27" cy="43" r="5"/><circle cx="41" cy="57" r="5"/><circle cx="55" cy="71" r="5"/></g>
  <rect x="56" y="44" width="50" height="50" rx="9" fill="#eee" stroke="#999" stroke-width="2" transform="rotate(10 81 69)"/>
  <g fill="#111" transform="rotate(10 81 69)"><circle cx="68" cy="56" r="4.6"/><circle cx="94" cy="56" r="4.6"/><circle cx="68" cy="82" r="4.6"/><circle cx="94" cy="82" r="4.6"/></g>
</svg>`;

export function zubehoerHtml() {
  const tiles = CATEGORIES.map(c => `<a class="z-tile" href="${LIST(c.id)}" target="_blank" rel="sponsored noopener">
      <span class="z-pic">${c.img ? `<img src="img/zubehoer/${c.img}" alt="" loading="lazy" width="512" height="512">` : DICE}
        ${c.img ? '<i class="z-ki">KI-Beispielbild</i>' : ''}</span>
      <b>${c.title}</b><span class="small">${c.sub}</span>
    </a>`).join('');
  return `<h2>Zubehör</h2>
    <p class="small">Gutes Zubehör für Magic, nach Bewertungen ausgesucht. Tippe auf eine Kategorie, dann öffnet sich die passende Liste
      in meinem Amazon-Store mit echten Fotos, Bewertungen und Preisen.</p>
    <div class="box small z-ad"><b>Werbung</b> · Danke für eure Unterstützung ❤️ Das hier sind Affiliate-Links. Wenn ihr darüber kauft,
      bekomme ich eine kleine Provision, euch kostet es nichts extra. Als Amazon-Partner verdiene ich an qualifizierten Verkäufen.</div>
    <div class="z-grid">${tiles}</div>
    ${FOLLOW}`;
}
