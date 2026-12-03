// Help content: used by the app's help tab and by hilfe.html (the same page as a link for friends).
// Texts German, plain sentences (Gonzo's text rules: no filler words, complete sentences).

export const CHANNEL_URL = 'https://www.youtube.com/@gonzootv9036';   // GonzooTV = channel UCBmfRL6zY0-n11iwbJYSMqA
export const INSTAGRAM_URL = 'https://www.instagram.com/gonzoo.tv/';
export const DISCORD_URL = 'https://discord.gg/HkQ58yQtNQ';   // invite into the Magic area (role picked on join), never expires
/** "Folg mir" row: YouTube + Instagram + Discord (Gonzo 2026-12-03), at the end of the Zubehör tab and in "Über die Kartenkiste" */
export const FOLLOW = `<div class="follow"><span class="small">Folg mir</span>
  <a href="${CHANNEL_URL}" target="_blank" rel="noopener">YouTube</a>
  <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener">Instagram</a>
  <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a></div>`;
export const FAN_CONTENT = 'Kartenkiste is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.';

export const DIAGRAM = `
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
</figure>`;

export const INSTALL = `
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
<p class="small">Safari und die installierte App haben auf dem iPhone getrennte Speicher. Scanne deshalb gleich in der installierten App.</p>`;

export const SCAN_TIPS = `
<ul class="tips">
  <li><b>Dunkle, ruhige Unterlage.</b> Auf einer einfarbigen Matte oder einem dunklen Tisch findet die App den Kartenrand am besten.</li>
  <li><b>Ganze Karte im Rahmen.</b> Die Karte soll den Rahmen fast ausfüllen, ohne dass eine Ecke abgeschnitten ist.</li>
  <li><b>Licht ohne Spiegelung.</b> Halte das Handy so, dass keine Lampe auf der Karte glänzt. Karten in Hüllen spiegeln stärker, dann hilft es, das Handy etwas schräg zu halten.</li>
  <li><b>Erst auf „Karte erkannt“ warten.</b> Wird der Rand grün, ist die Karte gefunden und du kannst auslösen.</li>
</ul>`;

/** full help; inApp adds the storage status box (filled by the app) and the backup buttons */
export function helpHtml({ inApp = false } = {}) {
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
  ${inApp ? '<div id="help-status" class="box small">Speicher wird geprüft …</div><div class="buttons"><button id="help-save">Sicherung speichern</button><button id="help-load">Sicherung laden</button></div>' : ''}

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
  ${inApp ? 'Wenn du das nicht willst, schaltest du die Zählung hier aus:' : 'Wenn du das nicht willst, schaltest du die Zählung in der App unter „Hilfe“ aus.'}</p>
  ${inApp ? '<label class="auto-row"><input type="checkbox" id="help-count"><span>Zählung eingeschaltet</span></label>' : ''}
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
</section>`;
}
