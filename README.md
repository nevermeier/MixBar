# MixBar

Cocktail-Rezepte als mobile-first Web-App (PWA, offline-fähig) – gebaut fürs Handy oder iPad neben dem Shaker.

- **Übersicht:** kompaktes Raster (2 Spalten am Handy, 4+ am iPad) mit Bild, Name, Glas und Variationen; über ⚙︎ auf „Ausführlich“ umschaltbar (One-Pager-Karte mit allen Zutaten und Garnitur)
- **Filter:** Kategorien, Sammlungen, ♥ Favoriten, „Zuletzt gemixt“ und „Jetzt mixbar“ – mit Trefferzahl und „Filter zurücksetzen“
- **Mix-Modus:** Zutaten abhaken + Portionsrechner (1–30 Drinks inkl. Flaschenbedarf, Einkaufsliste teilen) → Glas → ein Schritt pro Screen → Garnieren & Servieren. Fortschritt nach Phasen (Vorbereiten · Mixen · Servieren), Zutatenliste jederzeit über das Listen-Symbol
- Wischen oder große Buttons, Timer bei Shake-/Rühr-Schritten, Display bleibt an (Wake Lock)
- **Was kann ich mixen?** Unter „Meine Bar → Zu Hause“ anhaken, was da ist (gruppiert nach Spirituosen, Likören, Säften, Fillern, Frischem; mit Suche). Sofort steht dort, wie viele Drinks gehen und bei wie vielen nur eine Zutat fehlt; „+1 mixbar“ zeigt, welcher Einkauf am meisten bringt. In der Übersicht filtern „Kann ich mixen“ und „Fehlt 1“, Karten zeigen „Alles da“ oder „Fehlt: …“, der Mix-Modus und die Einkaufsliste markieren fehlende Zutaten. Mixxer schlägt „Mit meinen Zutaten“ einen neuen Drink vor. Garnitur und optionale Zutaten zählen nicht; „Limettensaft“ zählt als Limette.
- **Drinks ausblenden:** unter „Meine Bar → Drinks ausblenden“ – ausgeblendete Drinks verschwinden aus Übersicht, Filtern und Suche („Alle aus“ und Löschen mit „Rückgängig“)
- **cl / oz / Cups:** in den Einstellungen (⚙︎) und im Mix-Modus. **Cups** zeigt alles in deinen eigenen Messbechern (Standard 1,5 cl und 3 cl, bis zu drei Größen in cl oder oz einstellbar), z. B. „1× 3 cl + 1× 1,5 cl“. Damit das aufgeht, wird das ganze Rezept um höchstens 20–25 % skaliert – mal etwas mehr, mal etwas weniger, das Verhältnis der Zutaten bleibt so gut wie gleich. Der Mix-Modus zeigt die Rezeptmenge zum Vergleich und wie viel größer/kleiner der Drink wird; die Einkaufsliste bleibt in cl. Sonst: Umrechnung nach Bar-Faustregel **1 oz ≈ 3 cl, ½ oz ≈ 1,5 cl**, gerundet auf Viertel bzw. Drittel (`≈` markiert gerundete Werte)
- **Mixxer:** Chat-Barkeeper (Button unten rechts), der per Claude neue Rezepte anlegt – siehe unten
- **Bilder:** Fotos pro Rezept (siehe [`docs/BILDER.md`](docs/BILDER.md)) oder eigene Fotos per Kamera/Upload (lokal in IndexedDB). Ohne Foto zeichnet die App eine Illustration, die aus den Rezeptdaten zusammengesetzt wird: Glas, Eis, Optik der Flüssigkeit, Zutaten im Glas und alle Garnituren

## Live

**https://nevermeier.github.io/MixBar/** – auf dem iPhone/iPad in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach läuft die App auch offline.

Jeder Push auf `main` wird automatisch getestet und per GitHub Actions auf GitHub Pages veröffentlicht (`.github/workflows/deploy.yml`).

## Lokal starten & testen

Kein Build nötig:

```bash
npm start            # → http://localhost:8000 (nur dieser Rechner)
npm run lan          # zusätzlich im WLAN erreichbar (iPad/iPhone)
npm install && npx playwright install chromium   # einmalig für die Tests
npm test             # Datenprüfung der Rezepte + End-to-End-Tests im Browser
```

Die Tests prüfen u. a. die Rezept-JSON (Platzhalter, Variationen, Flaschenangaben), Portionsrechner, Checkliste, Wischen, Timer, eigene Fotos, Offline-Modus und das Layout auf iPhone und iPad.

## Neues Rezept hinzufügen

Alle Rezepte liegen in [`data/recipes.json`](data/recipes.json). Ein Eintrag:

| Feld | Bedeutung |
|---|---|
| `id` | eindeutiger Schlüssel (auch für die URL `#id` und eigene Fotos) |
| `name`, `category`, `tags` | Name, Filter-Kategorie, Sammlungen (z. B. `"ube"`) |
| `variationOf` | `id` des Basis-Rezepts – Variationen erscheinen direkt darunter und auf der Basis-Karte |
| `image`, `imageCredit` | Bild-URL, lokaler Pfad (z. B. `img/mojito.jpg`) oder `{ src, srcset, sizes }` + Bildnachweis; `null` = gezeichnete Illustration. Bildsprache, Shot-Liste und Prompts: [`docs/BILDER.md`](docs/BILDER.md) |
| `color`, `accent` | Drinkfarbe und helle Akzentfarbe (für Glow, Mengen, Buttons) |
| `art` | Illustration (siehe `js/art-spec.js`): `garnish[]` – alle sichtbaren Garnituren (`orange-wheel`, `grapefruit-wheel`, `lime-wheel`, `lime-wedge`, `lemon-zest`, `orange-zest`, `cucumber`, `mint`, `passion`, `beans`, `pineapple`, `cherry`, `straw`, `juniper`, `rosemary`), `inside[]` – was man im Glas sieht (`lime-pieces`, `mint-leaves`, `passion-seeds`, `cucumber-slices`, `citrus-slice`), `texture` (`clear`, `sparkling`, `creamy`, `foam`, `layered`), `ice` (`cubes`, `crushed`, `none`), `fill` (0–1), `foam`/`layer` (Farbe bei Schaum bzw. Schicht). Ein Test prüft, dass jede Garnitur-Zutat im Bild auftaucht |
| `glass` | `type` (`wine`, `copa`, `highball`, `tumbler`, `coupe`, `martini`, `hurricane`), `name`, `chill` (true/false), `chillNote` |
| `ice`, `method` | Kurztexte für Karte und Glas-Schritt |
| `ingredients[]` | `name`, `amount`, optional `amountMax` (Spanne), `unit` (`cl`, `Schuss`, `""` für Stückzahlen), `note`, `optional`, `garnish`, `plural`, `perUnitCl`, `bottle: { size (cl), label, labelPlural }` für den Flaschenrechner |
| `steps[]` | `title`, `text`, optional `timer` (Sekunden). `{{0}}` im Text setzt Zutat 0 mit Menge ein |
| `garnish` | `text`, `how`, `options[]` |
| `tips[]` | Tipps auf dem Servier-Screen |

Nach dem Ändern einfach neu laden – `recipes.json` wird immer zuerst frisch aus dem Netz geholt. Bei Änderungen an App-Dateien `VERSION` in `sw.js` hochzählen.

## Mixxer – neue Drinks per Chat

Unten rechts öffnet **Mixxer** einen Chat. Schreib einen Drink („Negroni“) oder eine Idee („etwas Fruchtiges mit Gin“) – Mixxer legt mit Claude ein vollständiges Rezept an (Glas, Eis, Zutaten, Schritte mit Timern, Garnitur, Tipps) und zeigt eine Vorschau. Mit „Zur MixBar hinzufügen“ landet es in der Übersicht (Badge „Mixxer“). Änderungswünsche („weniger süß“) einfach weiterschreiben.

- **Ohne Zusatzkosten (Standard):** Mixxer schreibt die Anfrage – „Anfrage kopieren“, in der Claude-App (claude.ai, dein normales Konto) einfügen und senden, Claudes Antwort kopieren und in Mixxer einfügen → „Rezept übernehmen“. Die App prüft das Rezept genauso wie beim API-Weg; bei Fehlern gibt es eine Korrektur-Anfrage zum Kopieren. Die Antwort kann auch direkt ins Chatfeld eingefügt werden.
- **Automatisch mit API-Schlüssel (optional):** in Mixxer → Einstellungen → „Mit API-Schlüssel“. Beim ersten Senden fragt Mixxer nach dem eigenen API-Schlüssel aus der [Claude Console](https://console.anthropic.com/settings/keys) und schickt die Nachricht danach automatisch ab. Die Nutzung wird über dein Anthropic-Konto abgerechnet.
- **Datenschutz:** Schlüssel und Mixxer-Rezepte werden nur lokal auf dem Gerät gespeichert. Anfragen gehen direkt vom Gerät an die Anthropic-API (Modell `claude-opus-5-5`), es gibt keinen eigenen Server.
- **Löschen:** über „Meine Bar“ → Drinks (Papierkorb neben Mixxer-Rezepten, mit „Rückgängig“).
- **Auf alle Geräte bringen:** Mixxer → Einstellungen → „Als JSON kopieren“ und die Einträge in `data/recipes.json` einfügen.
- Claude liefert Rezepte über ein Werkzeug (`add_recipe`, striktes JSON-Schema); die App prüft jedes Rezept (Platzhalter, Mengen, Glas, Farben) und lässt Claude bei Fehlern automatisch korrigieren. Amerikanische oz-Angaben werden in cl umgerechnet. Claude beschreibt auch das Bild (Garnituren, Zutaten im Glas, Optik), damit die Illustration zum Rezept passt.
- Das Claude-SDK liegt gebündelt in `js/vendor/anthropic-sdk.mjs` (neu bauen: `npm run build:sdk`) und wird erst geladen, wenn Mixxer etwas sendet.


### Schlüssel lokal hinterlegen & aufs iPad bringen

1. Im Projektordner eine Datei `.env.local` anlegen (steht in `.gitignore`, wird nie committet):
   ```
   MIXXER_KEY=sk-ant-…
   ```
2. `npm start` → auf `http://localhost:8000` ist Mixxer sofort verbunden.
3. **iPad/iPhone:** auf dem Rechner Mixxer → Einstellungen → **„QR-Code anzeigen“**, mit der Kamera des iPads scannen, in Safari **„Verbinden“** bestätigen. Danach „Teilen → Zum Home-Bildschirm“.
   - **Online-Version (empfohlen):** öffnet die App über HTTPS – mit Offline-Modus und „Display bleibt an“. Funktioniert, sobald dieser Stand auf `main` veröffentlicht ist.
   - **WLAN:** mit `npm run lan` statt `npm start` erscheint zusätzlich ein Link ins lokale Netz (beide Geräte im selben WLAN). Browser erlauben Offline-Modus und Wake Lock nur über HTTPS – lokal im WLAN fehlen diese beiden.

**Warum das sicher ist**

- Der Schlüssel steht im Link nur hinter `#`. Dieser Teil wird von Browsern nie an einen Server geschickt – weder an GitHub Pages noch an den lokalen Server. Die App speichert ihn nach Bestätigung im Gerät und entfernt ihn sofort aus der Adresszeile.
- Der lokale Server gibt den Schlüssel aus `.env.local` nur an Anfragen vom eigenen Rechner (localhost) heraus, nie an Geräte im WLAN, und liefert keine versteckten Dateien (`.env.local`, `.git`, `node_modules`) aus.
- Ein Link mit fremdem Schlüssel wird nie stillschweigend übernommen – die App fragt immer nach.
- Empfehlung: in der Claude Console einen eigenen Schlüssel nur für MixBar mit Ausgabenlimit anlegen. QR-Code nicht fotografieren oder teilen.
- iOS trennt teilweise den Speicher von Safari und Home-Bildschirm-App. Fragt Mixxer in der Home-Bildschirm-App trotzdem nach dem Schlüssel: auf dem Rechner „Link kopieren“, per AirDrop/Universal Clipboard aufs iPad und den kompletten Link dort ins Schlüsselfeld einfügen.

## MixBar in claude.ai (Artifact)

Dieselbe App gibt es auch als Artifact in claude.ai: Dort fragt **Mixxer Claude direkt über dein Claude-Konto** – ohne API-Schlüssel, ohne Kopieren, ohne Zusatzkosten (zählt zum normalen Claude-Kontingent; beim ersten Mal fragt claude.ai einmal um Erlaubnis). Eigene Rezepte liegen dort im privaten Speicher des Artifacts und sind auf allen Geräten gleich.

- Bauen: `npm run build:artifact` → `_artifact/index.html` (CSS und JS eingebettet) + `_artifact/data/recipes.json`
- Veröffentlichen/aktualisieren: mit Claude Code als Artifact veröffentlichen (Fähigkeiten `sample`, `db`, `user`)
- Unterschiede: kein Offline-Modus und kein API-Schlüssel (die Artifact-Sandbox erlaubt keinen Service Worker und keine fremden Server); Mixxer hat dort „Direkt mit Claude“ und als Ausweichweg „Über Claude-App“
- Die App erkennt selbst, wo sie läuft (`js/host.js`); `tests/artifact.test.mjs` prüft die gebaute Seite mit nachgebildeter claude.ai-Umgebung

## Fotos

Ohne Foto zeichnet die App eine Illustration aus den Rezeptdaten (Glas, Eis, Flüssigkeit, Zutaten im Glas, Garnituren). Fotos werden pro Rezept über `image` eingetragen – Bildsprache, Shot-Liste und fertige Prompts für alle Rezepte stehen in [`docs/BILDER.md`](docs/BILDER.md). Am besten die Datei nach `img/` legen, dann ist sie auch offline verfügbar. Ein eigenes Foto, das im Mix-Modus über „Eigenes Foto“ aufgenommen wird, ersetzt das Standardbild nur auf dem jeweiligen Gerät.
