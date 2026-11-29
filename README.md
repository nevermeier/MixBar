# MixBar

Cocktail-Rezepte als mobile-first Web-App (PWA, offline-fähig) – gebaut fürs Handy oder iPad neben dem Shaker.

- **Übersicht:** jedes Rezept als One-Pager-Karte (Bild, Glas, Methode, Eis, Zutaten, Garnitur, Variationen)
- **Mix-Modus:** Zutaten abhaken + Portionsrechner (1–30 Drinks inkl. Flaschenbedarf) → Glas → ein Schritt pro Screen → Garnieren & Servieren
- Wischen oder große Buttons, Timer bei Shake-/Rühr-Schritten, Display bleibt an (Wake Lock), Fortschrittsanzeige
- **Getränkeauswahl:** Drinks, die gerade nicht verfügbar sind, über „Auswahl“ ausschalten – sie verschwinden aus Übersicht, Filtern, Suche und Variations-Verweisen (gespeichert pro Gerät)
- **cl / oz:** Umschalter in der Kopfzeile und im Mix-Modus. Umrechnung nach Bar-Faustregel **1 oz ≈ 3 cl, ½ oz ≈ 1,5 cl**, gerundet auf Viertel bzw. Drittel (`≈` markiert gerundete Werte)
- **Mixxer:** Chat-Barkeeper (Button unten rechts), der per Claude neue Rezepte anlegt – siehe unten
- **Eigene Fotos** pro Rezept per Kamera/Upload – lokal auf dem Gerät gespeichert (IndexedDB)

## Live

**https://nevermeier.github.io/MixBar/** – auf dem iPhone/iPad in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach läuft die App auch offline.

Jeder Push auf `main` wird automatisch getestet und per GitHub Actions auf GitHub Pages veröffentlicht (`.github/workflows/deploy.yml`).

## Lokal starten & testen

Kein Build nötig:

```bash
npm start            # → http://localhost:8000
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
| `image`, `imageCredit` | Bild-URL oder lokaler Pfad (z. B. `img/mojito.jpg`) + Bildnachweis; `null` = gezeichnete Illustration |
| `color`, `accent` | Drinkfarbe und helle Akzentfarbe (für Glow, Mengen, Buttons) |
| `art` | Illustration: `garnish` (`citrus`, `cucumber`, `mint`, `passion`, `beans`, `pineapple`, `none`), `ice` (`cubes`, `crushed`, `none`), `fill` (0–1), optional `foam`, `layer`, `bubbles` |
| `glass` | `type` (`wine`, `copa`, `highball`, `tumbler`, `coupe`, `martini`, `hurricane`), `name`, `chill` (true/false), `chillNote` |
| `ice`, `method` | Kurztexte für Karte und Glas-Schritt |
| `ingredients[]` | `name`, `amount`, optional `amountMax` (Spanne), `unit` (`cl`, `Schuss`, `""` für Stückzahlen), `note`, `optional`, `garnish`, `plural`, `perUnitCl`, `bottle: { size (cl), label, labelPlural }` für den Flaschenrechner |
| `steps[]` | `title`, `text`, optional `timer` (Sekunden). `{{0}}` im Text setzt Zutat 0 mit Menge ein |
| `garnish` | `text`, `how`, `options[]` |
| `tips[]` | Tipps auf dem Servier-Screen |

Nach dem Ändern einfach neu laden – `recipes.json` wird immer zuerst frisch aus dem Netz geholt. Bei Änderungen an App-Dateien `VERSION` in `sw.js` hochzählen.

## Mixxer – neue Drinks per Chat

Unten rechts öffnet **Mixxer** einen Chat. Schreib einen Drink („Negroni“) oder eine Idee („etwas Fruchtiges mit Gin“) – Mixxer legt mit Claude ein vollständiges Rezept an (Glas, Eis, Zutaten, Schritte mit Timern, Garnitur, Tipps) und zeigt eine Vorschau. Mit „Zur MixBar hinzufügen“ landet es in der Übersicht (Badge „Mixxer“). Änderungswünsche („weniger süß“) einfach weiterschreiben.

- **Einrichtung:** Beim ersten Öffnen den eigenen API-Schlüssel aus der [Claude Console](https://console.anthropic.com/settings/keys) eintragen. Die Nutzung wird über dein Anthropic-Konto abgerechnet.
- **Datenschutz:** Schlüssel und Mixxer-Rezepte werden nur lokal auf dem Gerät gespeichert. Anfragen gehen direkt vom Gerät an die Anthropic-API (Modell `claude-opus-5-5`), es gibt keinen eigenen Server.
- **Löschen:** über „Auswahl“ (Papierkorb neben Mixxer-Rezepten).
- **Auf alle Geräte bringen:** Mixxer → Schlüssel-Symbol → „Als JSON kopieren“ und die Einträge in `data/recipes.json` einfügen.
- Claude liefert Rezepte über ein Werkzeug (`add_recipe`, striktes JSON-Schema); die App prüft jedes Rezept (Platzhalter, Mengen, Glas, Farben) und lässt Claude bei Fehlern automatisch korrigieren. Amerikanische oz-Angaben werden in cl umgerechnet.
- Das Claude-SDK liegt gebündelt in `js/vendor/anthropic-sdk.mjs` (neu bauen: `npm run build:sdk`) und wird erst geladen, wenn Mixxer etwas sendet.

## Fotos

Die Standardbilder sind gezeichnete SVG-Illustrationen in der Farbe des Drinks. Lizenzfreie Fotos (z. B. Unsplash) können pro Rezept über `image` eingetragen werden – am besten die Datei nach `img/` legen, dann ist sie auch offline verfügbar. Ein eigenes Foto, das im Mix-Modus über „Eigenes Foto“ aufgenommen wird, ersetzt das Standardbild nur auf dem jeweiligen Gerät.
