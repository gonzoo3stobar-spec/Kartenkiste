// Help content: used by the app's help tab and by hilfe.html (the same page as a link for friends).
// Texts German, plain sentences (Gonzo's text rules: no filler words, complete sentences).

import { isEn } from './i18n.js';

export const CHANNEL_URL = 'https://www.youtube.com/@gonzootv9036';   // GonzooTV = channel UCBmfRL6zY0-n11iwbJYSMqA
export const INSTAGRAM_URL = 'https://www.instagram.com/gonzoo.tv/';
export const DISCORD_URL = 'https://discord.gg/HkQ58yQtNQ';   // invite into the Magic area (role picked on join), never expires
/** "Folg mir" row: YouTube + Instagram + Discord (Gonzo 2026-12-03), at the end of the Zubehör tab and in "Über die Kartenkiste" */
const DE_FOLLOW = `<div class="follow"><span class="small">Folg mir</span>
  <a href="${CHANNEL_URL}" target="_blank" rel="noopener">YouTube</a>
  <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener">Instagram</a>
  <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a></div>`;
export const FAN_CONTENT = 'Kartenkiste is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.';

const DE_DIAGRAM = `
<figure class="flow" aria-label="So funktioniert die App">
  <div class="zone phone">
    <div class="zone-title">Alles passiert in deinem Handy</div>
    <ol class="steps">
      <li><b>Kamera</b><span>Du fotografierst eine Karte.</span></li>
      <li><b>Karte finden</b><span>Die App sucht den Kartenrand und richtet die Karte gerade aus.</span></li>
      <li><b>Name lesen und Bild vergleichen</b><span>Sie liest Titel und Sammlernummer und vergleicht das Bild.</span></li>
      <li><b>Kartenliste</b><span>Alle Karten liegen als Datenpaket im Handy, deshalb geht das auch offline.</span></li>
      <li><b>Deine Sammlung</b><span>Sie bleibt im Handy. Es gibt kein Konto.</span></li>
      <li><b>Sicherungsdatei</b><span>Mit einem Tipp legst du sie in iCloud Drive oder Google Drive ab.</span></li>
    </ol>
  </div>
  <div class="zone net">
    <div class="zone-title">Nur das kommt aus dem Internet</div>
    <ul class="plain">
      <li><b>Kartenbilder</b> von Scryfall. Was du einmal gesehen hast, zeigt die App auch offline.</li>
      <li><b>Preise</b> von Scryfall, wenn du auf „Preise aktualisieren“ tippst oder eine Karte scannst.</li>
      <li><b>Neue Kartenliste</b>, wenn es neue Sets gibt. Sie kommt von Scryfall über GitHub auf dein Handy.</li>
    </ul>
  </div>
  <p class="flow-note">Nichts davon landet bei GonzooTV, und niemand sieht deine Sammlung.</p>
</figure>`; // i18n-ok

const DE_INSTALL = `
<div class="two">
  <div class="box"><h4>iPhone (Safari)</h4>
    <ol>
      <li>Den Link in <b>Safari</b> öffnen.</li>
      <li>Unten auf das Teilen-Symbol tippen (Quadrat mit Pfeil nach oben).</li>
      <li><b>„Zum Home-Bildschirm“</b> wählen und auf „Hinzufügen“ tippen.</li>
      <li>Die App ab jetzt über das neue Symbol öffnen.</li>
    </ol>
  </div>
  <div class="box"><h4>Android (Chrome)</h4>
    <ol>
      <li>Den Link in <b>Chrome</b> öffnen.</li>
      <li>Oben rechts auf die drei Punkte tippen.</li>
      <li><b>„App installieren“</b> wählen (manchmal heißt es „Zum Startbildschirm hinzufügen“).</li>
      <li>Die App ab jetzt über das neue Symbol öffnen.</li>
    </ol>
  </div>
</div>
<p class="small">Safari und die installierte App haben auf dem iPhone getrennte Speicher. Scanne deshalb gleich in der installierten App.</p>`; // i18n-ok

const DE_SCAN_TIPS = `
<ul class="tips">
  <li><b>Dunkle, ruhige Unterlage.</b> Auf einer einfarbigen Matte oder einem dunklen Tisch findet die App den Kartenrand am besten.</li>
  <li><b>Ganze Karte im Rahmen.</b> Die Karte soll den Rahmen fast ausfüllen, ohne dass eine Ecke abgeschnitten ist.</li>
  <li><b>Licht ohne Spiegelung.</b> Halte das Handy so, dass keine Lampe auf der Karte glänzt. Karten in Hüllen spiegeln stärker, dann hilft es, das Handy etwas schräg zu halten.</li>
  <li><b>Erst auf „Karte erkannt“ warten.</b> Wird der Rand grün, ist die Karte gefunden und du kannst auslösen.</li>
</ul>`; // i18n-ok

const DE_APP_BOX = '<div id="help-status" class="box small">Speicher wird geprüft …</div><div class="buttons"><button id="help-save">Sicherung speichern</button><button id="help-load">Sicherung laden</button></div>'; // i18n-ok
const DE_COUNT_IN = 'Wenn du das nicht willst, schaltest du die Zählung hier aus:'; // i18n-ok
const DE_COUNT_OUT = 'Wenn du das nicht willst, schaltest du die Zählung in der App unter „Hilfe“ aus.'; // i18n-ok
const DE_COUNT_BOX = '<label class="auto-row"><input type="checkbox" id="help-count"><span>Zählung eingeschaltet</span></label>'; // i18n-ok

/** full help; inApp adds the storage status box (filled by the app) and the backup buttons */
function deHelpHtml({ inApp = false } = {}) {
  return `
<section class="help">
  <h2>So funktioniert die App</h2>
  ${DIAGRAM}

  <h2>Installieren</h2>
  ${INSTALL}

  <h2>Gut scannen</h2>
  ${SCAN_TIPS}

  <h2>Karten wegräumen</h2>
  <p>Die App sagt dir zu jeder Karte, in welches <b>Fach</b> deiner Kiste sie gehört. Wie die Kiste aufgeteilt ist, suchst du
  unter Sammlung → „Fächer & Ordner“ aus:</p>
  <ul>
    <li><b>Nach Farbe:</b> ein Fach je Farbe, dazu Mehrfarbig, Farblos & Artefakte und Länder.</li>
    <li><b>Nach Kartentyp:</b> ein Fach je Typ, also Kreaturen, Spontanzauber, Hexereien und so weiter.</li>
    <li><b>Nach Aufgabe:</b> ein Fach je Aufgabe im Commander, zum Beispiel Removal, Kartenziehen oder Ramp.</li>
  </ul>
  <p>Passen 100 Karten in ein Fach, beginnt danach ein zweites, zum Beispiel „Schwarz 2“. Wechselst du später das System,
  zeigt dir die App vorher eine Umräumliste.</p>
  <p>Für den <b>Ordner</b> gilt eine einzige Regel: Karten ab 3 € kommen hinein. Ordner und Bulk kannst du auch abschalten. Die Seltenheit spielt keine Rolle, die App
  entscheidet nach dem Preis. Sehr billige Karten unter 0,20 €, die kaum jemand spielt, schlägt sie für <b>Bulk</b> vor.
  Taugt so eine Karte trotzdem etwas, tippst du auf „Behalten“, dann kommt der Vorschlag nie wieder.</p>
  <p>Neue Scans landen bei <b>„Einsortieren“</b>. Dort siehst du, wohin jede Karte gehört, die Karten für den Ordner zuerst.
  Leg die Karte an ihren Platz, hake sie ab und tippe zum Schluss auf „Speichern“. Mit den Farben oben gehst du eine Farbe
  nach der anderen durch. Für Ordner und Bulk braucht die App die Preise, tippe dafür auf „Preise aktualisieren“.</p>
  <p>Eine nachgedruckte Karte markierst du in der Karte als <b>Proxy</b>. Sie zählt dann als Karte, aber nicht zum Wert, und
  die App schlägt sie nie für den Ordner oder Bulk vor.</p>

  <h2>Sammlung filtern und sortieren</h2>
  <p>Im Suchfeld der Sammlung tippst du den Namen einer Karte auf Deutsch oder Englisch ein. Mit dem Kürzel eines Sets
  bekommst du alle Karten aus diesem Set. Mit <b>„Filter“</b> grenzt du die Liste ein, zum Beispiel auf eine Farbe, einen Kartentyp, eine Aufgabe oder ein Fach.
  Wählst du in einer Gruppe mehrere Punkte, zeigt die App alle Karten, die zu einem davon passen. Wählst du in zwei Gruppen
  etwas aus, müssen beide Bedingungen stimmen, „Rot“ und „Kreaturen“ zeigt also nur rote Kreaturen.</p>
  <p>Unter <b>„Passt in ein Deck mit den Farben“</b> tippst du die Farben deines Commanders an. Die App zeigt dann jede deiner
  Karten, die du in dieses Deck legen darfst. Über „Sortieren“ ordnest du die Liste nach Name, Farbe, Preis, Anzahl, Set oder
  Fach. Die App merkt sich Filter und Sortierung, bis du sie änderst.</p>

  <h2>Zustand und Notiz</h2>
  <p>Tippst du in der Sammlung auf eine Karte, findest du dort den Kasten <b>„Zustand und Notiz“</b>. Den Zustand wählst du
  nach der Skala von Cardmarket, von Mint bis Poor. In die Notiz schreibst du, was du dir zu der Karte merken willst, zum
  Beispiel „signiert“ oder „von Tom geliehen“. Hast du eine Karte mehrmals, bekommt jedes Exemplar seine eigene Zeile.
  Beides ist freiwillig. Die Suche findet auch Notizen, und im Filter kannst du nach dem Zustand auswählen, sobald du ihn
  bei einer Karte eingetragen hast.</p>

  <h2>Import und Export</h2>
  <p>Führst du deine Sammlung schon in Moxfield oder ManaBox, musst du nichts neu scannen. Exportiere sie dort als CSV-Datei
  und tippe in der Sammlung auf <b>„Import und Export“</b>. Die App zeigt dir zuerst, welche Karten sie gefunden hat, und
  speichert erst nach deinem Tipp auf „hinzufügen“. Die Karten kommen zu deiner Sammlung dazu und liegen danach bei „Einsortieren“.</p>
  <p>Umgekehrt speichert die Kartenkiste deine Sammlung als CSV-Datei im Format von Moxfield. In einer solchen Datei steht bei
  jeder Karte „Near Mint“, solange niemand einen Zustand gewählt hat. Die Kartenkiste übernimmt deshalb nur Zustände, die davon
  abweichen. Ein Deck gibst du im Deck über „Deckliste kopieren“ als Text weiter.</p>

  <h2>Karten eintippen</h2>
  <p>Wenn eine Karte nicht erkannt wird, tippst du den Namen ein, ab zwei Buchstaben auf Deutsch oder Englisch. Danach wählst du
  Edition, Sprache, Anzahl, Foil und Proxy. Mit „Liste einfügen“ trägst du viele Karten auf einmal ein, eine pro Zeile, zum
  Beispiel „1 Sol Ring“. Die App zeigt vorher, was sie gefunden hat, und schlägt bei Tippfehlern Karten vor.</p>

  <h2>Decks</h2>
  <p>Im Reiter <b>Decks</b> legst du Commander-Decks an. Wähle den Commander und füge Karten per Scan, Eintippen oder aus deiner
  Sammlung hinzu. Die App prüft die Regeln: 100 Karten, die Farbidentität des Commanders, jede Karte nur einmal (außer Standardländer)
  und ob Karten verboten sind. Bei jeder Karte siehst du, ob du sie besitzt, ob ein anderes Deck sie schon braucht und wie viele fehlen.
  Die Zahlen zu Ramp, Kartenziehen, Removal und Länder zeigen, was in einem Commander-Deck üblich ist. Es sind Richtwerte, keine Regeln.</p>
  <p>Zum Scannen für ein Deck setzt du in dem Deck das Häkchen „Beim Scannen in dieses Deck legen“. Dann kommt jede gescannte Karte
  in die Sammlung und ins Deck.</p>

  <h2>Leben zählen</h2>
  <p>Im Reiter <b>Leben</b> wählst du dein Deck und startest ein Spiel. Mit „Ganzer Tisch auf diesem Handy“ bekommt jeder Spieler ein Feld,
  die oberen stehen auf dem Kopf. Mit „Nur meine Lebenspunkte“ hat jeder Spieler sein eigenes Handy. Dort siehst du nur dein Feld
  und zählst den Commander-Schaden für jeden Gegner einzeln. Tippe rechts auf das Feld für +1 und links für −1. Hältst du länger,
  zählt es schneller. Unter „Zähler“ findest du Giftmarken, Commander-Schaden, Commander-Steuer, Erfahrungsmarken und Energie.</p>
  <p>Mit „Spiel beenden“ sagst du, ob du gewonnen oder verloren hast. Nur dann zählt das Spiel, und du siehst die Bilanz im Deck. Ein Spiel ohne Deck
  zählt nie. Das laufende Spiel bleibt gespeichert, auch wenn du die App schließt.</p>

  <h2>Deine Daten</h2>
  <p>Deine Sammlung liegt nur in diesem Handy. Löschst du die App, ist sie weg. Speichere deshalb ab und zu eine
  <b>Sicherungsdatei</b>. Die App erinnert dich daran, wenn du viele Karten hinzugefügt hast.</p>
  <p>Auf dem iPhone wählst du im Teilen-Menü „In Dateien sichern“ und dann iCloud Drive. Auf Android landet die Datei
  in „Downloads“, von dort kannst du sie in Google Drive hochladen.</p>
  <p>Auf einem neuen Handy oder nach dem Neuinstallieren tippst du auf <b>„Sicherung laden“</b> und wählst die Datei aus.</p>
  ${inApp ? DE_APP_BOX : ''}

  <h2>Was offline geht</h2>
  <p>Scannen, die Sammlung und die Sicherung funktionieren ohne Internet, auch im Flugmodus. Eine Verbindung brauchen
  nur Kartenbilder, die du noch nie gesehen hast, und die Preise. Beim ersten Start lädt die App einmalig das Datenpaket mit allen
  Karten (etwa 30 MB, am besten im WLAN).</p>

  <h2>Über die Kartenkiste</h2>
  <p>Die Kartenkiste ist von <b>GonzooTV</b>. Sie ist kostenlos und braucht kein Konto. Wenn du magst, schau auf
  meinem YouTube-Kanal oder bei Instagram vorbei.</p>
  <p><b>Idee oder Fehler gefunden?</b> Schreib es mir im Discord im Forum „kartenkiste-feedback“. Dort kündige ich auch
  neue Funktionen an.</p>
  ${FOLLOW}
  <h2>Datenschutz</h2>
  <p>Deine Sammlung, deine Decks und deine Fotos bleiben im Handy. Davon schickt die App nichts an mich.</p>
  <p><b>Zählung:</b> Damit ich weiß, wie viele die Kartenkiste nutzen, schickt die App beim ersten Einrichten und bei jedem Start
  ein kurzes Signal an meinen Zähler bei Cloudflare. Darin steht nur „eingerichtet“ oder „gestartet“. Es geht kein Name mit,
  kein Konto, keine Karte und keine Kennung deines Handys. Ich speichere nur die Anzahl pro Tag, keine IP-Adressen und keine Cookies.
  ${inApp ? DE_COUNT_IN : DE_COUNT_OUT}</p>
  ${inApp ? DE_COUNT_BOX : ''}
  <p>Kartenbilder und Preise holt die App von Scryfall (cards.scryfall.io und api.scryfall.com). Für die Preise schickt sie dabei
  die Kennungen deiner Karten mit, aber keinen Namen und kein Konto. Scryfall sieht wie jede Webseite deine IP-Adresse, Cloudflare
  beim Zählen ebenso. Die Links im Reiter „Zubehör“ führen zu Amazon. Was dort passiert, regelt Amazon.</p>
  <h2>Preise</h2>
  <p>Die Preise kommen von Scryfall, das sie von Cardmarket übernimmt. Sie sind ein Richtwert für die englische
  Ausgabe einer Karte und nicht der Preis, den du beim Verkauf bekommst. Hat eine Karte keinen Euro-Preis, zeigt die
  App den Dollar-Preis.</p>
  <p class="small">Kartendaten und Kartenbilder: <a href="https://scryfall.com" target="_blank" rel="noopener">Scryfall</a>.
  Die Kartenkiste ist kein Angebot von Scryfall.</p>
  <p class="small" lang="en">${FAN_CONTENT}</p>
  <p class="small">Verwendete Software: OpenCV (Apache-2.0), ONNX Runtime Web (MIT), PaddleOCR-Modelle (Apache-2.0).</p>
  <p class="small">© 2026 GonzooTV, alle Rechte vorbehalten.</p>
</section>`; // i18n-ok
}

// ---- English version of the blocks above (chosen by isEn; the German blocks stay untouched) -------------------------
const EN_FOLLOW = `<div class="follow"><span class="small">Follow me</span>
  <a href="${CHANNEL_URL}" target="_blank" rel="noopener">YouTube</a>
  <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener">Instagram</a>
  <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a></div>`;

const EN_DIAGRAM = `
<figure class="flow" aria-label="How the app works">
  <div class="zone phone">
    <div class="zone-title">Everything happens on your phone</div>
    <ol class="steps">
      <li><b>Camera</b><span>You take a photo of a card.</span></li>
      <li><b>Find the card</b><span>The app looks for the edge of the card and straightens it.</span></li>
      <li><b>Read the name and compare the picture</b><span>It reads the title and the collector number and compares the artwork.</span></li>
      <li><b>Card list</b><span>All cards are stored on your phone as a data pack, so this works offline too.</span></li>
      <li><b>Your collection</b><span>It stays on your phone. There is no account.</span></li>
      <li><b>Backup file</b><span>One tap saves it to iCloud Drive or Google Drive.</span></li>
    </ol>
  </div>
  <div class="zone net">
    <div class="zone-title">Only this comes from the internet</div>
    <ul class="plain">
      <li><b>Card images</b> from Scryfall. Once you have seen one, the app shows it offline too.</li>
      <li><b>Prices</b> from Scryfall, when you tap “Update prices” or scan a card.</li>
      <li><b>A new card list</b>, when there are new sets. It comes from Scryfall through GitHub to your phone.</li>
    </ul>
  </div>
  <p class="flow-note">None of this goes to GonzooTV, and nobody can see your collection.</p>
</figure>`; // i18n-ok

const EN_INSTALL = `
<div class="two">
  <div class="box"><h4>iPhone (Safari)</h4>
    <ol>
      <li>Open the link in <b>Safari</b>.</li>
      <li>Tap the Share button at the bottom (a square with an arrow pointing up).</li>
      <li>Choose <b>“Add to Home Screen”</b> and tap “Add”.</li>
      <li>From now on, open the app from the new icon.</li>
    </ol>
  </div>
  <div class="box"><h4>Android (Chrome)</h4>
    <ol>
      <li>Open the link in <b>Chrome</b>.</li>
      <li>Tap the three dots at the top right.</li>
      <li>Choose <b>“Install app”</b> (sometimes it is called “Add to Home screen”).</li>
      <li>From now on, open the app from the new icon.</li>
    </ol>
  </div>
</div>
<p class="small">On an iPhone, Safari and the installed app have separate storage. So scan in the installed app right away.</p>`; // i18n-ok

const EN_SCAN_TIPS = `
<ul class="tips">
  <li><b>A dark, calm surface.</b> On a plain mat or a dark table, the app finds the edge of the card best.</li>
  <li><b>The whole card in the frame.</b> The card should almost fill the frame, with no corner cut off.</li>
  <li><b>Light without glare.</b> Hold your phone so that no lamp shines off the card. Sleeved cards reflect more, so it helps to tilt your phone a little.</li>
  <li><b>Wait for “Card detected” first.</b> When the edge turns green, the card is found and you can take the shot.</li>
</ul>`; // i18n-ok

const EN_APP_BOX = '<div id="help-status" class="box small">Checking storage …</div><div class="buttons"><button id="help-save">Save backup</button><button id="help-load">Load backup</button></div>'; // i18n-ok
const EN_COUNT_IN = "If you don't want that, you can turn the counting off here:"; // i18n-ok
const EN_COUNT_OUT = "If you don't want that, you can turn the counting off in the app under “Help”."; // i18n-ok
const EN_COUNT_BOX = '<label class="auto-row"><input type="checkbox" id="help-count"><span>Counting on</span></label>'; // i18n-ok

function enHelpHtml({ inApp = false } = {}) {
  return `
<section class="help">
  <h2>How the app works</h2>
  ${DIAGRAM}

  <h2>Install</h2>
  ${INSTALL}

  <h2>Scanning tips</h2>
  ${SCAN_TIPS}

  <h2>Putting cards away</h2>
  <p>For every card, the app tells you which <b>section</b> of your box it belongs in. You pick how the box is divided under
  Collection → “Sections & binder”:</p>
  <ul>
    <li><b>By color:</b> one section per color, plus Multicolor, Colorless & artifacts, and Lands.</li>
    <li><b>By card type:</b> one section per type, so Creatures, Instants, Sorceries and so on.</li>
    <li><b>By role:</b> one section per role in Commander, for example Removal, Card draw or Ramp.</li>
  </ul>
  <p>When 100 cards fit in a section, a second one starts after that, for example “Black 2”. If you change the system later,
  the app shows you a moving list first.</p>
  <p>The <b>binder</b> has a single rule: cards worth $3 or more go in. You can also turn binder and bulk off. Rarity does not matter, the app
  decides by price. For very cheap cards under $0.20 that hardly anyone plays, it suggests <b>Bulk</b>.
  If such a card is worth something to you anyway, tap “Keep” and the suggestion never comes back.</p>
  <p>New scans land in <b>“Put away”</b>. There you see where each card belongs, with the binder cards first.
  Put the card in its place, check it off and tap “Save” at the end. With the colors at the top you work through one color
  at a time. For binder and bulk the app needs prices, so tap “Update prices” first.</p>
  <p>You mark a reprinted card as a <b>Proxy</b> in the card. It then counts as a card, but not toward the value, and
  the app never suggests it for the binder or bulk.</p>

  <h2>Filtering and sorting your collection</h2>
  <p>In the search field of the collection, type the name of a card in German or English. With the abbreviation of a set
  you get all cards from that set. With <b>“Filter”</b> you narrow the list down, for example to a color, a card type, a role or a section.
  If you pick several items in one group, the app shows every card that matches any of them. If you pick something in two groups,
  both conditions must be true, so “Red” and “Creatures” shows only red creatures.</p>
  <p>Under <b>“Fits a deck with the colors”</b> you tap the colors of your commander. The app then shows every card of yours
  that you are allowed to put in that deck. With “Sort” you order the list by name, color, price, quantity, set or
  section. The app remembers filter and sort order until you change them.</p>

  <h2>Condition and note</h2>
  <p>When you tap a card in the collection, you find the box <b>“Condition and note”</b> there. You choose the condition
  on the Cardmarket scale, from Mint to Poor. In the note you write whatever you want to remember about the card, for
  example “signed” or “borrowed from Tom”. If you have a card several times, each copy gets its own row.
  Both are optional. Search also finds notes, and in the filter you can choose by condition as soon as you have entered it
  for a card.</p>

  <h2>Import and export</h2>
  <p>If you already keep your collection in Moxfield or ManaBox, you don't have to scan anything again. Export it there as a CSV file
  and tap <b>“Import and export”</b> in the collection. The app first shows you which cards it found, and
  saves only after you tap “Add”. The cards are added to your collection and then show up under “Put away”.</p>
  <p>The other way round, Kartenkiste saves your collection as a CSV file in Moxfield's format. In such a file, every card
  says “Near Mint” as long as nobody has chosen a condition. So Kartenkiste only takes over conditions that differ from that.
  You can share a deck as text in the deck with “Copy decklist”.</p>

  <h2>Adding cards by name</h2>
  <p>If a card is not recognized, type the name, from two letters on, in German or English. Then you choose
  set, language, quantity, foil and proxy. With “Paste list” you enter many cards at once, one per line, for
  example “1 Sol Ring”. The app shows what it found beforehand and suggests cards when you make a typo.</p>

  <h2>Decks</h2>
  <p>In the <b>Decks</b> tab you create Commander decks. Choose the commander and add cards by scanning, typing or from your
  collection. The app checks the rules: 100 cards, the commander's color identity, each card only once (except basic lands)
  and whether any cards are banned. For every card you see whether you own it, whether another deck already needs it and how many are missing.
  The numbers for ramp, card draw, removal and lands show what is common in a Commander deck. They are guidelines, not rules.</p>
  <p>To scan for a deck, tap “Put scanned cards in this deck” in that deck. Then every scanned card goes
  into your collection and into the deck.</p>

  <h2>Counting life</h2>
  <p>In the <b>Life</b> tab you choose your deck and start a game. With “Whole table on this phone” every player gets a field,
  and the upper ones are upside down. With “Just my life” every player has their own phone. There you only see your field
  and count commander damage for each opponent separately. Tap the right side of the field for +1 and the left side for −1. If you hold longer,
  it counts faster. Under “Counters” you find poison counters, commander damage, commander tax, experience counters and energy.</p>
  <p>With “End game” you say whether you won or lost. Only then does the game count, and you see the record in the deck. A game without a deck
  never counts. The running game stays saved, even if you close the app.</p>

  <h2>Your data</h2>
  <p>Your collection lives only on this phone. If you delete the app, it is gone. So save a
  <b>backup file</b> every now and then. The app reminds you when you have added a lot of cards.</p>
  <p>On an iPhone, choose “Save to Files” in the Share menu and then iCloud Drive. On Android the file ends up
  in “Downloads”, and from there you can upload it to Google Drive.</p>
  <p>On a new phone or after reinstalling, tap <b>“Load backup”</b> and choose the file.</p>
  ${inApp ? EN_APP_BOX : ''}

  <h2>What works offline</h2>
  <p>Scanning, the collection and the backup work without internet, even in airplane mode. Only card images you have never seen
  and the prices need a connection. On the first start, the app downloads the data pack with all cards once
  (about 30 MB, best on Wi-Fi).</p>

  <h2>About Kartenkiste</h2>
  <p>Kartenkiste is by <b>GonzooTV</b>. It is free and needs no account. If you like, stop by
  my YouTube channel or Instagram.</p>
  <p><b>Found an idea or a bug?</b> Write it to me on Discord in the “kartenkiste-feedback” forum. I also announce
  new features there.</p>
  ${FOLLOW}
  <h2>Privacy</h2>
  <p>Your collection, your decks and your photos stay on your phone. The app sends none of that to me.</p>
  <p><b>Counting:</b> So that I know how many people use Kartenkiste, the app sends a short signal to my counter at Cloudflare
  on first setup and on every start. It contains only “set up” or “started”. No name goes with it,
  no account, no card and no ID of your phone. I only store the number per day, no IP addresses and no cookies.
  ${inApp ? EN_COUNT_IN : EN_COUNT_OUT}</p>
  ${inApp ? EN_COUNT_BOX : ''}
  <p>The app gets card images and prices from Scryfall (cards.scryfall.io and api.scryfall.com). For the prices it sends
  the IDs of your cards, but no name and no account. Scryfall sees your IP address like any website, and so does Cloudflare
  when counting. The links in the “Gear” tab lead to Amazon. What happens there is up to Amazon.</p>
  <h2>Prices</h2>
  <p>The prices come from Scryfall, which takes them from TCGplayer (US dollars). They are a guide for the English
  printing of a card and not the price you get when you sell. If a card has no dollar price, the
  app shows the euro price from Cardmarket.</p>
  <p class="small">Card data and card images: <a href="https://scryfall.com" target="_blank" rel="noopener">Scryfall</a>.
  Kartenkiste is not an offering of Scryfall.</p>
  <p class="small" lang="en">${FAN_CONTENT}</p>
  <p class="small">Software used: OpenCV (Apache-2.0), ONNX Runtime Web (MIT), PaddleOCR models (Apache-2.0).</p>
  <p class="small">© 2026 GonzooTV, all rights reserved.</p>
</section>`; // i18n-ok
}

export const FOLLOW = isEn ? EN_FOLLOW : DE_FOLLOW;
export const DIAGRAM = isEn ? EN_DIAGRAM : DE_DIAGRAM;
export const INSTALL = isEn ? EN_INSTALL : DE_INSTALL;
export const SCAN_TIPS = isEn ? EN_SCAN_TIPS : DE_SCAN_TIPS;
export function helpHtml(opts = {}) { return isEn ? enHelpHtml(opts) : deHelpHtml(opts); }
