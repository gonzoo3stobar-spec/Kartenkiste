// Tab "Zubehör": five category tiles, each opens a sheet with hand-picked products and direct Amazon links
// (Gonzo 2026-12-06: "den Store befüllen, mehr Material, Unterschiede, nur gute Produkte"; before that the tiles opened ideas
// lists in his Amazon storefront, which needed hand work at Amazon for every change).
// The app shows no Amazon photos, prices or ratings (partner rules without the product API): own short descriptions and a
// link per product. Prices and photos are on the Amazon page. The old AI example images and their "KI-Beispielbild" label are gone
// (Gonzo 2026-12-07: "machen die komplette Ästhetik hinüber"); new pictures come without a label (Gonzo the same day), so they
// must be clear illustrations of the category, never something that looks like a photo of one of the listed products.
// Threshold for every product (checked live on amazon.de, see PRODUKTE_Kandidaten_2026-12-06.md): at least 4.5 stars and
// 1,000 ratings (or a known accessory brand with 150), in stock, nothing from Wizards. Tag kartenkiste01-21 keeps clicks
// from the app measurable on their own. To change the selection edit PRODUCTS below and bump SHELL_CACHE.
// Names and notes are written in both languages here (marked i18n-ok), not through t(): they belong to the product.

import { FOLLOW } from './help.js';
import { t, isEn } from './i18n.js';

const TAG = 'kartenkiste01-21';
const LINK = asin => `https://www.amazon.de/dp/${asin}?tag=${TAG}`;
// storefront idea lists, created again by Neon on 2026-12-07 (live; the app tag keeps app clicks apart from the store's own tag)
const LIST = id => `https://www.amazon.de/shop/gonzoo3stobar/list/${id}?tag=${TAG}`;
const START = 'E', TOP = 'P';   // Einsteiger / Premium, '' = no grade (a different kind of product)

// img: file in img/zubehoer/ shown small at the left of the row (null = text only).
// catalog: link to the whole category at Amazon with photos side by side (Gonzo 2026-12-07: "in der obersten Zeile einfach einmal
// hin zum gesamten Katalog"), shown in the sheet's first line; null = no link until the storefront list exists again.
export const CATEGORIES = [
  { id: 'huellen', title: t('Hüllen'), sub: t('Damit nichts verkratzt'), catalog: LIST('2Y52H60L14KT9'), img: 'huellen.webp' },
  { id: 'deckboxen', title: t('Deckboxen'), sub: t('Für dein Commander-Deck'), catalog: LIST('2RWAJG7QK0U9S'), img: 'deckboxen.webp' },
  { id: 'ordner', title: t('Ordner & Sammeln'), sub: t('Ordner und Kartons'), catalog: LIST('I8Y6I5LVGH18'), img: 'ordner.webp' },
  { id: 'tisch', title: t('Spieltisch'), sub: t('Spielmatten'), catalog: LIST('2TDL432U7RTE5'), img: 'spieltisch.webp' },
  { id: 'wuerfel', title: t('Würfel & Zubehör'), sub: t('Würfel, Toploader, Magnethüllen'), catalog: LIST('1EKXCFHB6G8YM'), img: 'wuerfel.webp' },
];

// Ranking (Gonzo 2026-12-07: "eine Ranking-Liste je Kategorie von der Empfehlung", one rank list per kind of product, not across
// the whole category). GROUPS gives the kinds per category in display order; inside a group the order of PRODUCTS is the rank.
// Ranks follow the checked ratings in PRODUKTE_Kandidaten_2026-12-06.md and what each product is for; the note says why.
// [group key, German title, English title]
export const GROUPS = {
  huellen: [['aussen', 'Hüllen', 'Sleeves'], ['innen', 'Innenhüllen zum doppelten Hüllen', 'Inner sleeves for double-sleeving']], // i18n-ok
  deckboxen: [['box', 'Deckboxen', 'Deck boxes']], // i18n-ok
  ordner: [['ordner', 'Ordner', 'Binders'], ['box', 'Aufbewahrungsboxen', 'Storage boxes'], ['trenner', 'Trennkarten', 'Dividers']], // i18n-ok
  tisch: [['matte', 'Spielmatten', 'Playmats'], ['roehre', 'Röhren für die Matte', 'Tubes for your mat']], // i18n-ok
  wuerfel: [['schutz', 'Toploader und Magnethalter', 'Toploaders and magnetic holders'], ['penny', 'Dünne Hüllen für Toploader', 'Thin sleeves for toploaders'], // i18n-ok
    ['zaehl', 'Zählwürfel', 'Counter dice'], ['w20', 'W20 und Würfelsets', 'D20s and dice sets'], ['sonst', 'Zum Beschriften', 'To write on']], // i18n-ok
};

// [category, asin, grade, German name, English name, German note, English note, group]; order inside a group = rank
export const PRODUCTS = [
  ['huellen', 'B073G88D1M', TOP, 'Dragon Shield Matte, 100 Stück, Schwarz', 'Dragon Shield Matte, 100 count, black', 'Der Standard vieler Spieler, hält lange und lässt sich gut mischen.', 'What many players use, lasts long and shuffles well.', 'aussen'], // i18n-ok
  ['huellen', 'B084TMH8L1', TOP, 'Gamegenic Matte Prime, 100 Stück, Weiß', 'Gamegenic Matte Prime, 100 count, white', 'Matte Hülle von Gamegenic, die beste Alternative zu Dragon Shield.', 'Matte sleeve from Gamegenic, the best alternative to Dragon Shield.', 'aussen'], // i18n-ok
  ['huellen', 'B08WX4Y25G', START, 'Ultra PRO Eclipse matt, 100 Stück, Schwarz', 'Ultra PRO Eclipse matte, 100 count, black', 'Günstiger, für den Einstieg reicht sie völlig.', 'Cheaper, and perfectly fine to get started.', 'aussen'], // i18n-ok
  ['huellen', 'B00J96GVRM', TOP, 'Ultimate Guard Katana, 100 Stück, transparent', 'Ultimate Guard Katana, 100 count, clear', 'Klare Hülle für alle, die auch die Rückseite sehen wollen.', 'Clear sleeve for everyone who wants to see the card back too.', 'aussen'], // i18n-ok
  ['huellen', 'B0B337ZY41', TOP, 'Dragon Shield Matte, 100 Stück, Rot', 'Dragon Shield Matte, 100 count, red', 'Platz 1 in Rot, damit du ein zweites Deck auseinanderhältst.', 'Number 1 in red, so you can tell a second deck apart.', 'aussen'], // i18n-ok
  ['huellen', 'B0007N7PB2', START, 'KMC Perfect Size Innenhüllen, 100 Stück', 'KMC Perfect Size inner sleeves, 100 count', 'Der Klassiker zum doppelten Hüllen, passt genau in die Hüllen oben.', 'The classic for double-sleeving, fits the sleeves above exactly.', 'innen'], // i18n-ok
  ['huellen', 'B07RZBBG14', TOP, 'Dragon Shield Sealable Innenhüllen, 100 Stück', 'Dragon Shield Sealable inner sleeves, 100 count', 'Lässt sich verschließen, dafür teurer als KMC.', 'Can be sealed, but costs more than KMC.', 'innen'], // i18n-ok

  ['deckboxen', 'B06XGR6PVM', START, 'Ultimate Guard Boulder 100+, Smaragd', 'Ultimate Guard Boulder 100+, emerald', 'Stabil, günstig und in vielen Farben zu haben.', 'Sturdy, cheap and available in many colours.', 'box'], // i18n-ok
  ['deckboxen', 'B00FRIE9B6', TOP, 'Ultra PRO Satin Tower, Blau', 'Ultra PRO Satin Tower, blue', 'Mit Würfelfach, die am häufigsten bewertete Box hier.', 'Has a dice compartment, the most reviewed box here.', 'box'], // i18n-ok
  ['deckboxen', 'B0C9VBY11T', START, 'Gamegenic Bastion 100+ XL, Schwarz', 'Gamegenic Bastion 100+ XL, black', 'Fasst 100 doppelt gehüllte Karten und passt in den Gamegenic Dungeon.', 'Fits 100 double-sleeved cards and slots into the Gamegenic Dungeon.', 'box'], // i18n-ok
  ['deckboxen', 'B0BRPS49NK', TOP, 'Ultimate Guard Sidewinder 133+, Schwarz', 'Ultimate Guard Sidewinder 133+, black', 'Etwas größer, mit Platz für 133 Karten und Zubehör.', 'A bit bigger, with room for 133 cards and extras.', 'box'], // i18n-ok
  ['deckboxen', 'B0B41K8HX4', TOP, "Ultimate Guard Flip'n'Tray 100+, Schwarz", "Ultimate Guard Flip'n'Tray 100+, black", 'Aufklappbar mit Fach für Würfel und Marker, eher teuer.', 'Flips open with a tray for dice and counters, on the pricey side.', 'box'], // i18n-ok
  ['deckboxen', 'B084TM866X', START, 'Gamegenic Deck Holder 100+, Schwarz', 'Gamegenic Deck Holder 100+, black', 'Die einfachste Box, wenn es nur günstig sein soll.', 'The simplest box, if all you want is cheap.', 'box'], // i18n-ok

  ['ordner', 'B071V91LGC', TOP, 'Vault X Ordner mit 9 Taschen, Reißverschluss, 360 Karten', 'Vault X 9-pocket zip binder, 360 cards', 'Die richtige Größe für die meisten Sammlungen.', 'The right size for most collections.', 'ordner'], // i18n-ok
  ['ordner', 'B08G8VL2C2', TOP, 'Vault X Ordner mit 12 Taschen, Reißverschluss, 480 Karten', 'Vault X 12-pocket zip binder, 480 cards', 'Für große Sammlungen, die meisten Karten pro Seite.', 'For big collections, the most cards per page.', 'ordner'], // i18n-ok
  ['ordner', 'B07S95HXP1', START, 'Vault X Ordner mit 4 Taschen, Reißverschluss, 160 Karten', 'Vault X 4-pocket zip binder, 160 cards', 'Klein, für die besten Karten oder zum Mitnehmen.', 'Small, for your best cards or to take along.', 'ordner'], // i18n-ok
  ['ordner', 'B0CG1MM7NY', TOP, 'Vault X Aufbewahrungsbox mit Magnetdeckel, Blaugrün', 'Vault X storage box with magnetic lid, teal', 'Feste Box mit Trennwänden für Deckboxen, Toploader und Karten in Hüllen.', 'Sturdy box with dividers for deck boxes, toploaders and sleeved cards.', 'box'], // i18n-ok
  ['ordner', 'B0BGMM6PB6', TOP, 'Ultimate Guard Arkhive 800+, Grau', 'Ultimate Guard Arkhive 800+, grey', 'Hochwertige Box für 800 und mehr Karten in Hüllen.', 'High-quality box for 800+ sleeved cards.', 'box'], // i18n-ok
  ['ordner', 'B08R7TB83N', TOP, 'Gamegenic Dungeon 1100+, Schwarz', 'Gamegenic Dungeon 1100+, black', 'Groß, für mehrere Decks, lässt sich umbauen.', 'Big, for several decks, can be rebuilt.', 'box'], // i18n-ok
  ['ordner', 'B0D8TD1X4V', START, 'UAONO Aufbewahrungsbox 2400+ mit 24 Teilern', 'UAONO storage box 2400+ with 24 dividers', 'Viel Platz für Karten ohne Hüllen, Teiler sind dabei.', 'Lots of room for unsleeved cards, dividers included.', 'box'], // i18n-ok
  ['ordner', 'B084TMFBSP', '', 'Gamegenic Trennkarten, 10 Farben', 'Gamegenic card dividers, 10 colours', 'Bunte Trenner mit Reiter, passend für deine Fächer.', 'Colourful dividers with tabs, made for your sections.', 'trenner'], // i18n-ok
  ['ordner', 'B00YRSGQYK', '', 'Ultimate Guard Kartentrenner, 10 Stück, Schwarz', 'Ultimate Guard card dividers, 10 count, black', 'Schlichte schwarze Trenner für Box oder Deck.', 'Plain black dividers for a box or a deck.', 'trenner'], // i18n-ok

  ['tisch', 'B084TM7TWH', START, 'Gamegenic Prime Playmat, Schwarz, 61 x 35 cm', 'Gamegenic Prime Playmat, black, 61 x 35 cm', 'Schlichte Matte, 2 mm dick und besser bewertet als die zweite.', 'Plain mat, 2 mm thick and rated better than the second one.', 'matte'], // i18n-ok
  ['tisch', 'B00P9FJVAG', TOP, 'Ultimate Guard Monochrome, Schwarz, 61 x 35 cm', 'Ultimate Guard Monochrome, black, 61 x 35 cm', 'Matte vom Markenhersteller, schwarz mit kleinem Logo.', 'Mat from a brand maker, black with a small logo.', 'matte'], // i18n-ok
  ['tisch', 'B084TMK61Z', '', 'Gamegenic Playmat Tube, Blau', 'Gamegenic Playmat Tube, blue', 'Sechseckig, rollt nicht vom Tisch.', 'Hexagonal, so it does not roll off the table.', 'roehre'], // i18n-ok
  ['tisch', 'B0797PFJJ6', '', 'Ultimate Guard MatPod, Schwarz', 'Ultimate Guard MatPod, black', 'Runde Schutzröhre, damit die Matte nicht knickt.', 'Round protective tube so the mat does not crease.', 'roehre'], // i18n-ok

  ['wuerfel', 'B08B9LWQ36', TOP, 'Ultra PRO Toploader 3 x 4 Zoll mit Hüllen, 200 Stück', 'Ultra PRO toploaders 3 x 4 in with sleeves, 200 count', 'Toploader und passende Hüllen in einem Paket.', 'Toploaders and matching sleeves in one pack.', 'schutz'], // i18n-ok
  ['wuerfel', 'B000Q5ZMM0', START, 'Ultra PRO Toploader 3 x 4 Zoll, 25 Stück', 'Ultra PRO toploaders 3 x 4 in, 25 count', 'Kleine Packung für ein paar wertvolle Karten.', 'Small pack for a few valuable cards.', 'schutz'], // i18n-ok
  ['wuerfel', 'B073G9MZSZ', TOP, 'Ultra PRO Magnet-Halter 35 pt, 5 Stück', 'Ultra PRO 35 pt magnetic holders, 5 count', 'Fester Schutz für einzelne teure Karten.', 'Solid protection for single expensive cards.', 'schutz'], // i18n-ok
  ['wuerfel', 'B0812Z3RPY', '', 'Ultra PRO Toploader 3 x 4 Zoll, 100 Stück', 'Ultra PRO toploaders 3 x 4 in, 100 count', 'Die mittlere Packung, ohne Hüllen.', 'The middle-sized pack, without sleeves.', 'schutz'], // i18n-ok
  ['wuerfel', 'B085B6XFB1', START, 'Ultra PRO Soft Sleeves, 500 Stück', 'Ultra PRO soft sleeves, 500 count', 'Dünne Hüllen, die unter den Toploader gehören, sehr oft bewertet.', 'Thin sleeves that go under a toploader, very often reviewed.', 'penny'], // i18n-ok
  ['wuerfel', 'B096YFSYCK', '', 'Vault X Penny Sleeves, 200 Stück', 'Vault X penny sleeves, 200 count', 'Dieselbe Art dünner Hülle in kleinerer Packung.', 'The same kind of thin sleeve in a smaller pack.', 'penny'], // i18n-ok
  ['wuerfel', 'B0F1ZY214K', '', 'Bescon Plus-Minus-Würfel, 36 Stück, Lila', 'Bescon plus/minus dice, 36 count, purple', 'Würfel mit + und − für Marken wie +1/+1, im Commander ständig gebraucht.', 'Dice with + and − for counters like +1/+1, needed all the time in Commander.', 'zaehl'], // i18n-ok
  ['wuerfel', 'B0BP79PD1K', '', 'Bescon Plus-Minus-Würfel, 36 Stück, Blau', 'Bescon plus/minus dice, 36 count, blue', 'Dieselben Plus-Minus-Würfel in Blau.', 'The same plus/minus dice in blue.', 'zaehl'], // i18n-ok
  ['wuerfel', 'B077LY92XH', START, 'Bescon W6 12 mm, 36 Stück, Blau', 'Bescon d6 12 mm, 36 count, blue', 'Kleine Würfel zum Zählen von Marken und Counters.', 'Small dice for counting tokens and counters.', 'zaehl'], // i18n-ok
  ['wuerfel', 'B077LVZT7G', '', 'Bescon W6 12 mm, 36 Stück, Grün', 'Bescon d6 12 mm, 36 count, green', 'Dieselben Zählwürfel in Grün, um zwei Arten Marken zu trennen.', 'The same counting dice in green, to keep two kinds of counters apart.', 'zaehl'], // i18n-ok
  ['wuerfel', 'B00QC5545S', '', 'SmartDealsPro D20, 10 Stück', 'SmartDealsPro d20, 10 count', 'Zehn D20 in gemischten Farben, für Lebenspunkte oder Zufall.', 'Ten d20s in mixed colours, for life totals or randomness.', 'w20'], // i18n-ok
  ['wuerfel', 'B08YJGD7W8', '', 'SIQUK W20-Set, 35 Würfel mit Beutel', 'SIQUK d20 set, 35 dice with a bag', 'Ein Vorrat an W20 für die ganze Runde, die Farben sind zufällig.', 'A stack of d20s for the whole table, colours are random.', 'w20'], // i18n-ok
  ['wuerfel', 'B08PZF2YMS', '', 'CREEBUY Würfelset mit 7 Würfeln, Blau-Schwarz', 'CREEBUY 7-piece dice set, blue and black', 'Das klassische Set mit allen Würfelformen.', 'The classic set with every dice shape.', 'w20'], // i18n-ok
  ['wuerfel', 'B08KRSXCYY', '', 'Apostrophe Games abwischbare Karten, 180 Stück', 'Apostrophe Games dry-erase cards, 180 count', 'Zum Beschriften als Spielstein oder Emblem, danach wieder abwischen.', 'Write on them as a token or emblem, then wipe them clean.', 'sonst'], // i18n-ok
];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grade = g => g === START ? t('Einsteiger') : g === TOP ? t('Premium') : '';

export function zubehoerHtml() {
  const tiles = CATEGORIES.map(c => `<button class="z-tile" data-cat="${c.id}">
      ${c.img ? `<img class="z-pic" src="img/zubehoer/${c.img}" alt="" loading="lazy" width="56" height="56">` : ''}
      <span class="z-tile-text"><b>${c.title}</b><span class="small">${c.sub}</span></span>
      <span class="z-count">${PRODUCTS.filter(p => p[0] === c.id).length} ›</span>
    </button>`).join('');
  return `<h2>${t('Zubehör')}</h2>
    <p class="small">${t('Gutes Zubehör für Magic, nach Bewertungen ausgesucht. Tippe auf eine Kategorie, dann siehst du die Produkte. Ein Tipp auf ein Produkt öffnet es bei Amazon, mit echten Fotos, Bewertungen und Preisen.')}</p>
    ${isEn ? `<div class="box small z-shop"><b>Heads-up:</b> these links open Amazon.de, the German store. It ships to many European countries.
      Elsewhere, look for the same products in your local store.</div>` : ''}
    <div class="box small z-ad"><b>${t('Werbung')}</b> · ${t('Danke für eure Unterstützung ❤️ Das hier sind Affiliate-Links. Wenn ihr darüber kauft, bekomme ich eine kleine Provision, euch kostet es nichts extra. Als Amazon-Partner verdiene ich an qualifizierten Verkäufen.')}</div>
    <div class="z-grid">${tiles}</div>
    ${FOLLOW}`;
}

/** the sheet of one category: a rank list per kind of product, each with grade, a short note and its link */
export function categoryHtml(id) {
  const c = CATEGORIES.find(x => x.id === id);
  if (!c) return '';
  const row = ([, asin, g, de, en, noteDe, noteEn], rank) => `<li><a class="z-prod" href="${LINK(asin)}" target="_blank" rel="sponsored noopener">
      ${rank ? `<span class="z-rank${rank === 1 ? ' z-rank1' : ''}">${rank}</span>` : ''}
      <span class="z-prod-text"><b>${esc(isEn ? en : de)}</b>${grade(g) ? ` <i class="z-grade z-${g}">${grade(g)}</i>` : ''}
        <span class="small">${esc(isEn ? noteEn : noteDe)}</span></span>
      <span class="z-go">${t('Bei Amazon')} ↗</span></a></li>`;
  // one rank list per kind of product; a group with one product gets no number, a category with one group no heading
  const groups = GROUPS[id] || [];
  const rows = groups.map(([key, de, en]) => {
    const items = PRODUCTS.filter(p => p[0] === id && p[7] === key);
    if (!items.length) return '';
    return `${groups.length > 1 ? `<h4 class="z-group">${esc(isEn ? en : de)}</h4>` : ''}
      <ol class="z-list">${items.map((p, i) => row(p, items.length > 1 ? i + 1 : 0)).join('')}</ol>`;
  }).join('');
  // first line of the sheet (Gonzo 2026-12-07: "in der obersten Zeile einfach einmal hin zum gesamten Katalog")
  const catalog = c.catalog ? `<p class="z-catalog-line"><a class="z-catalog" href="${c.catalog}" target="_blank" rel="sponsored noopener">${t('Zum ganzen Katalog mit Fotos')} ↗</a></p>` : '';
  return `<h3>${c.title}</h3>
    ${catalog}
    <p class="small"><b>${t('Werbung')}</b> · ${t('Affiliate-Links, Preise und Fotos siehst du bei Amazon. Am 6.12.2026 geprüft: mindestens 4,5 Sterne, viele Bewertungen, lieferbar.')}</p>
    <p class="small">${t('Je Produktart nach meiner Empfehlung sortiert, Platz 1 zuerst.')}</p>
    ${rows}`;
}
