// "Was ist neu?": the release notes friends see once after their installed app has updated itself (newest first).
// Every new release only needs a new entry at the TOP: a new id, the date, a title and 3 to 5 short German sentences without
// technical words. The app remembers the last id a person has seen (IndexedDB meta 'lastSeenRelease').
// Since the English version (2026-12-06) every new entry also gets `en: { date, title, points }`. In English the app shows
// only entries with an `en` part (people who use English installed after the older entries anyway).

export const RELEASES = [
  {
    id: '2026-12-14-hausregeln-budget',
    date: '14. Dezember 2026',
    title: 'Hausregeln, Deckwert und Formate',
    points: [
      'Unter „Decks“ gibt es jetzt die Hausregeln. Dort trägst du Karten ein, die in eurer Runde verboten sind, und deine Decks markieren sie rot.',
      'Jedes Deck zeigt seinen ungefähren Wert. Du kannst ein Budget festlegen und siehst sofort, ob das Deck drüber liegt.',
      'Bei jeder Karte steht, in welchen Formaten sie erlaubt, eingeschränkt oder gebannt ist.',
      'Die Ideen kamen aus den Kommentaren unter dem Video. Danke dafür!',
    ],
    en: {
      date: 'December 14, 2026',
      title: 'House rules, deck value and formats',
      points: [
        'Decks now has house rules. Add the cards your playgroup bans, and your decks mark them in red.',
        'Every deck shows its approximate value. Set a budget and you see right away if the deck goes over it.',
        'Every card shows the formats where it is legal, restricted or banned.',
        'These ideas came from the comments under the video. Thanks!',
      ],
    },
  },
  {
    id: '2026-12-07-sicherung-pruefung',
    date: '7. Dezember 2026',
    title: 'Sicherungen werden genauer geprüft',
    points: [
      'Beim Laden einer Sicherung schaut die App jetzt genauer hin, was in der Datei steht.',
      'Das ist vor allem wichtig, wenn dir jemand anderes seine Sicherung schickt.',
      'An deiner Sammlung ändert sich dadurch nichts.',
    ],
    en: {
      date: 'December 7, 2026',
      title: 'Backups are checked more closely',
      points: [
        'When you load a backup, the app now looks more closely at what is in the file.',
        'This matters most when someone else sends you their backup.',
        'Nothing changes in your collection.',
      ],
    },
  },
  {
    id: '2026-12-07-zubehoer-rangliste',
    date: '7. Dezember 2026',
    title: 'Zubehör als Rangliste',
    points: [
      'Im Reiter Zubehör stehen die Produkte jetzt als Rangliste, Platz 1 ist meine erste Empfehlung.',
      'Jede Art bekommt ihre eigene Liste, zum Beispiel Ordner, Boxen und Trennkarten getrennt.',
      'Unter jedem Produkt steht kurz, warum es auf diesem Platz ist.',
    ],
    en: {
      date: 'December 7, 2026',
      title: 'Gear as a ranking',
      points: [
        'The Gear tab now shows the products as a ranking, number 1 is my first pick.',
        'Every kind of product gets its own list, for example binders, boxes and dividers separately.',
        'Each product says in a few words why it sits in that place.',
      ],
    },
  },
  {
    id: '2026-12-07-zubehoer-katalog',
    date: '7. Dezember 2026',
    title: 'Zubehör mit Katalog',
    points: [
      'Der Reiter Zubehör hat neue Bilder und ist aufgeräumter.',
      'Oben in jeder Kategorie führt ein Link zum ganzen Katalog bei Amazon. Dort siehst du alle Produkte mit Fotos, Preisen und Bewertungen nebeneinander.',
      'Darunter findest du wie bisher jedes Produkt einzeln mit einer kurzen Beschreibung.',
    ],
    en: {
      date: 'December 7, 2026',
      title: 'Gear with a catalog',
      points: [
        'The Gear tab has new pictures and a cleaner look.',
        'At the top of each category, a link opens the whole catalog on Amazon, with photos, prices and ratings side by side.',
        'Below it you still find every product on its own with a short description.',
      ],
    },
  },
  {
    id: '2026-12-06-zubehoer',
    date: '6. Dezember 2026',
    title: 'Viel mehr Zubehör',
    points: [
      'Im Reiter Zubehör findest du jetzt 40 ausgesuchte Produkte, von Kartenhüllen über Deckboxen und Ordner bis zu Würfeln.',
      'Tippe auf eine Kategorie, dann siehst du die Produkte, jeweils mit einer kurzen Beschreibung.',
      'In den meisten Kategorien gibt es günstige Einsteiger-Produkte und hochwertigere Alternativen.',
    ],
    en: {
      date: 'December 6, 2026',
      title: 'Much more gear',
      points: [
        'The Gear tab now lists 40 hand-picked products, from sleeves and deck boxes to binders and dice.',
        'Tap a category to see its products, each with a short description.',
        'Most categories have cheaper starter picks and higher-quality alternatives.',
      ],
    },
  },
  {
    id: '2026-12-06-englisch',
    date: '6. Dezember 2026',
    title: 'Die Kartenkiste auf Englisch',
    points: [
      'Die App gibt es jetzt auch auf Englisch. Wer sie neu einrichtet, wird beim ersten Start gefragt, welche Sprache er spricht.',
      'Deine App bleibt auf Deutsch. Umstellen kannst du die Sprache jederzeit ganz oben in der Hilfe.',
      'Auf Englisch zeigt die App die Preise in US-Dollar, weil die meisten englischsprachigen Spieler damit rechnen.',
    ],
    en: {
      date: 'December 6, 2026',
      title: 'Kartenkiste in English',
      points: [
        'The app now speaks English. New users are asked which language they speak on the first start.',
        'You can switch the language anytime at the top of Help.',
        'In English, prices are shown in US dollars.',
      ],
    },
  },
  {
    id: '2026-12-04-effekte',
    date: '4. Dezember 2026',
    title: 'Effekte im Vordergrund',
    points: [
      'Die Animationen im Lebenszähler laufen jetzt über dem Menü-Knopf in der Mitte und werden nicht mehr von ihm verdeckt.',
      'Der Runenkreis zum Duellbeginn dreht sich etwas ruhiger.',
      'Ein Tipp auf den Bildschirm überspringt die Animation wie bisher.',
    ],
  },
  {
    id: '2026-12-03-hinweise',
    date: '3. Dezember 2026',
    title: 'Ruhigere Hinweise',
    points: [
      'Wenn beim Einlesen viele neue Fächer entstehen, nennt der Hinweis jetzt nur noch drei davon und zählt den Rest. So bleibt deine Sammlung sichtbar.',
      'Jeden Hinweis unten kannst du jetzt mit einem Tipp schließen.',
      'Beim Lebenszähler steht deine Startzahl nicht mehr doppelt da. Das Feld daneben ist nur noch für eine eigene Zahl.',
    ],
  },
  {
    id: '2026-12-03-asche',
    date: '3. Dezember 2026',
    title: 'Feuer im eigenen Feld',
    points: [
      'Das Feuer beim Ausscheiden bleibt jetzt im Feld des Spielers und schlägt nicht mehr ins Feld daneben.',
      'Wer gefallen ist, behält ein verkohltes Feld mit einem glimmenden Totenkopf, bis ihr neu startet. Hast du dich vertippt, tippst du einfach wieder auf das Feld und holst den Spieler zurück.',
      'Die Animationen kannst du jetzt auch im Reiter „Leben“ vor dem Spielstart ausschalten. Dann bekommst du den ganz normalen Lebenszähler.',
    ],
  },
  {
    id: '2026-12-03-leben',
    date: '3. Dezember 2026',
    title: 'Lebenszähler mit Commander-Bild',
    points: [
      'Beim Lebenszähler kann jetzt jeder Spieler auf seinen Namen tippen und seinen Commander suchen. Dessen Bild füllt dann sein ganzes Feld.',
      'Gift, Commander-Schaden und die anderen Marken tauchen erst im Feld auf, wenn sie zählen. Tippst du eine an, wird sie groß angezeigt und du zählst sie direkt im Feld.',
      'Monarch, Initiative und eine Notiz für Embleme sind dazugekommen. Das Spiel läuft jetzt im Vollbild, über das Menü kommst du jederzeit zurück zur App.',
      'Zum Start lodert Feuer oder ein Runenkreis auf, wer ausscheidet, verbrennt, und der Sieger bekommt einen Funkenregen. Startest du neu, kommen die Gefallenen mit einem Lichtschein zurück. Im Spielmenü kannst du die Effekte abschalten.',
      'Die Leiste mit dem Namen oben ist weg. Wer selbst einen Server mit der MTG-Bibliothek betreibt, findet ganz unten in der Hilfe den neuen Punkt „Eigener Server“.',
    ],
  },
  {
    id: '2026-12-03-rahmen',
    date: '3. Dezember 2026',
    title: 'Ruhigeres Bild am Handy',
    points: [
      'Die App steht jetzt fest auf dem Bildschirm. Beim Wischen bewegt sich nur noch der Inhalt nach oben und unten, die Leisten oben und unten bleiben stehen.',
      'Das Kreuz zum Schließen hat in jedem Fenster eine eigene Leiste und verdeckt keine Preise oder Daten mehr.',
      'Ein paar Stellen, an denen Text über den Rand lief oder Leerzeichen fehlten, sind behoben.',
    ],
  },
  {
    id: '2026-12-03-import',
    date: '3. Dezember 2026',
    title: 'Import, Export, Zustand und Notizen',
    points: [
      'Deine Sammlung aus Moxfield oder ManaBox kannst du jetzt als CSV-Datei einlesen. Den Knopf „Import und Export“ findest du in der Sammlung.',
      'Dort speicherst du deine Sammlung auch als CSV-Datei, um sie in einer anderen App zu öffnen.',
      'Bei jeder Karte kannst du den Zustand nach der Skala von Cardmarket und eine Notiz eintragen, zum Beispiel „signiert“. Beides ist freiwillig.',
      'Im Deck gibt es den Knopf „Deckliste kopieren“. Damit verschickst du ein Deck als Text oder fügst es bei Moxfield ein.',
    ],
  },
  {
    id: '2026-12-03-filter',
    date: '3. Dezember 2026',
    title: 'Sammlung filtern und sortieren',
    points: [
      'In der Sammlung gibt es jetzt den Knopf „Filter“. Damit zeigst du zum Beispiel nur grüne Karten, nur Kreaturen oder nur ein bestimmtes Fach.',
      'Unter „Passt in ein Deck mit den Farben“ wählst du die Farben deines Commanders und siehst sofort, welche deiner Karten in das Deck dürfen.',
      'Daneben kannst du die Liste anders sortieren, etwa nach Name, Preis oder Fach. Die App merkt sich deine Auswahl.',
    ],
  },
  {
    id: '2026-12-03-discord',
    date: '3. Dezember 2026',
    title: 'Die Kartenkiste im Discord',
    points: [
      'Auf meinem Discord gibt es jetzt einen eigenen Bereich für Magic und die Kartenkiste.',
      'Dort kannst du Ideen und Fehler melden, über Magic quatschen und deine Decks zeigen.',
      'Neue Funktionen kündige ich dort im Update-Kanal an. Den Link findest du unter Hilfe und unter Zubehör bei „Folg mir“.',
    ],
  },
  {
    id: '2026-12-03-umzug',
    date: '3. Dezember 2026',
    title: 'Keine Karte geht verloren',
    points: [
      'Manchmal legt Scryfall zwei Einträge derselben Karte zusammen oder nimmt eine Karte ganz aus seiner Liste.',
      'Deine Sammlung und deine Decks passen sich jetzt von selbst daran an, damit keine Karte ihr Bild oder ihren Preis verliert.',
      'Eine Karte, die es bei Scryfall nicht mehr gibt, bleibt trotzdem in deiner Sammlung. Sie bekommt dann den Hinweis „bei Scryfall entfernt“.',
    ],
  },
  {
    id: '2026-12-03-karten',
    date: '3. Dezember 2026',
    title: 'Neue Karten',
    points: [
      'Die Kartenliste ist auf dem neuesten Stand. Der Scanner kennt jetzt auch die Karten aus dem Set vom 13. November.',
      'Die neue Liste lädt die App von selbst im Hintergrund. Sie gilt ab dem nächsten Start.',
    ],
  },
  {
    id: '2026-12-03-zaehlung',
    date: '3. Dezember 2026',
    title: 'Folg mir und Zählung',
    points: [
      'Unten im Reiter „Zubehör“ und in der Hilfe findest du jetzt meinen YouTube-Kanal und mein Instagram.',
      'Die App sagt mir ab jetzt, wie oft sie eingerichtet und gestartet wird. Dabei geht nur „eingerichtet“ oder „gestartet“ an meinen Zähler, nichts über dich oder deine Karten.',
      'Willst du das nicht, schaltest du die Zählung in der Hilfe unter „Datenschutz“ aus.',
    ],
  },
  {
    id: '2026-12-03-zubehoer',
    date: '3. Dezember 2026',
    title: 'Zubehör',
    points: [
      'Neu ist der Reiter „Zubehör“. Dort findest du gut bewertete Hüllen, Deckboxen, Ordner, Spielmatten und Würfel.',
      'Tippst du auf eine Kategorie, öffnet sich meine Liste bei Amazon mit echten Fotos, Bewertungen und Preisen.',
      'Das sind Affiliate-Links. Kaufst du darüber, bekomme ich eine kleine Provision, für dich kostet es nichts extra. Danke für eure Unterstützung!',
    ],
  },
  {
    id: '2026-12-03-kaufen',
    date: '3. Dezember 2026',
    title: 'Fehlende Karten kaufen',
    points: [
      'Fehlen dir Karten für ein Deck, findest du im Deck jetzt den Knopf „Fehlende Karten kaufen“.',
      'Die App macht dir daraus eine fertige Liste. Die kopierst du und fügst sie bei Cardmarket in eine Wunschliste ein, dann sucht Cardmarket dir die günstigsten Händler.',
      'Jede fehlende Karte kannst du auch einzeln bei Cardmarket suchen.',
    ],
  },
  {
    id: '2026-11-16-leben',
    date: '16. November 2026',
    title: 'Lebenspunkte zählen',
    points: [
      'Neu ist der Reiter „Leben“. Du wählst dein Deck und zählst die Lebenspunkte am ganzen Tisch auf einem Handy oder nur deine eigenen.',
      'Giftmarken, Commander-Schaden, Commander-Steuer, Erfahrungsmarken und Energie zählt die App mit.',
      'Am Ende sagst du, ob du gewonnen oder verloren hast. Im Deck siehst du dann deine Bilanz mit der Gewinnrate.',
      'Ein laufendes Spiel bleibt erhalten, auch wenn du die App schließt. Die Spiele sind in der Sicherungsdatei enthalten.',
      'Beim Scannen findet die App Karten jetzt öfter, wenn der schwarze Rand auf einer dunklen oder bunten Unterlage kaum zu sehen ist.',
    ],
  },
  {
    id: '2026-11-16-scan',
    date: '16. November 2026',
    title: 'Schärfere Scans und mehr Hilfe an der Kamera',
    points: [
      'Die Kamera nimmt jetzt mehrere Bilder kurz hintereinander auf und nimmt das schärfste, am besten ohne Spiegelung auf dem Kartennamen.',
      'Du kannst nah heranzoomen und, wenn dein Handy es kann, das Licht einschalten. Liegt die Karte zu weit weg, sagt dir die App, dass du näher ran sollst.',
      'Sobald das Ergebnis da ist, spürst und hörst du es: ein heller Ton und grünes Blinken bei einer erkannten Karte, ein tiefer Ton und rotes Blinken sonst.',
      'Neu ist ein Schalter „Automatik“. Er ist zuerst aus. Wenn du ihn einschaltest, scannt die App von selbst, sobald die Karte ruhig im Rahmen liegt.',
    ],
  },
  {
    id: '2026-11-11-stability',
    date: '11. November 2026',
    title: 'Stabiler scannen auf dem Handy',
    points: [
      'Der Scanner lässt sich nach einem fehlgeschlagenen Foto wieder benutzen.',
      'Die Kamera startet zuverlässiger, auch wenn du zwischen Apps oder Ansichten wechselst.',
      'Die Bildgröße beim Scannen passt sich an dein Gerät an: mehr Qualität, wenn es die Ressourcen erlauben, weniger Last bei Engpässen.',
      'Bei Verbindungsproblemen nutzt die App ihre gespeicherte Version. Preisabfragen bleiben nicht mehr endlos hängen.',
      'Kartenansichten sind sparsamer. Fehlerhafte Sicherungsdateien werden vor dem Laden abgefangen.',
    ],
  },
  {
    id: '2026-11-11-shutter',
    date: '11. November 2026',
    title: 'Rückmeldung beim Fotografieren',
    points: [
      'Beim Fotografieren hörst du jetzt einen kurzen Auslöseton.',
      'Die Kameravorschau blitzt kurz auf, sobald das Bild aufgenommen ist.',
      'Auf Handys, die es unterstützen, spürst du außerdem eine kurze Vibration.',
    ],
  },
  {
    id: '2026-11-07',
    date: '7. November 2026',
    title: 'Decks, Eintippen und Wegräumen',
    points: [
      'Decks: Lege Commander-Decks an. Die App prüft die Regeln und zeigt dir, welche Karten noch fehlen.',
      'Eintippen: Suche eine Karte per Name auf Deutsch oder Englisch, oder füge eine ganze Liste auf einmal ein.',
      'Wegräumen: Such dir aus, ob deine Kiste nach Farbe, Kartentyp oder Aufgabe sortiert ist. Die App sagt dir bei jeder Karte, in welches Fach sie gehört.',
      'Ordner und Bulk: Karten ab 3 € schlägt die App für den Ordner vor, sehr billige für Bulk. Nachgedruckte Karten markierst du als Proxy, sie zählen dann nicht zum Wert.',
      'Einsortieren: Neue Karten liegen auf einem Stapel, den du Farbe für Farbe abhakst und dann speicherst. Die Fenster passen jetzt auf jedes iPhone, ohne dass du zoomen musst.',
    ],
  },
];

export const newestId = () => RELEASES[0].id;
/** the releases after `lastSeen` (newest first, at most `max`); all of them when lastSeen is unknown */
export function since(lastSeen, max = 3) {
  const k = RELEASES.findIndex(r => r.id === lastSeen);
  return (k < 0 ? RELEASES : RELEASES.slice(0, k)).slice(0, max);
}
