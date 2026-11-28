# MixBar

Cocktail-Rezepte als mobile-first Web-App (PWA, offline-fähig) – gebaut fürs Handy oder iPad neben dem Shaker.

- **Übersicht:** jedes Rezept als One-Pager-Karte (Bild, Glas, Methode, Eis, Zutaten, Garnitur, Variationen)
- **Mix-Modus:** Zutaten abhaken + Portionsrechner (1–30 Drinks inkl. Flaschenbedarf) → Glas → ein Schritt pro Screen → Garnieren & Servieren
- Wischen oder große Buttons, Timer bei Shake-/Rühr-Schritten, Display bleibt an (Wake Lock), Fortschrittsanzeige
- **Getränkeauswahl:** Drinks, die gerade nicht verfügbar sind, über „Auswahl“ ausschalten – sie verschwinden aus Übersicht, Filtern, Suche und Variations-Verweisen (gespeichert pro Gerät)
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

## Fotos

Die Standardbilder sind gezeichnete SVG-Illustrationen in der Farbe des Drinks. Lizenzfreie Fotos (z. B. Unsplash) können pro Rezept über `image` eingetragen werden – am besten die Datei nach `img/` legen, dann ist sie auch offline verfügbar. Ein eigenes Foto, das im Mix-Modus über „Eigenes Foto“ aufgenommen wird, ersetzt das Standardbild nur auf dem jeweiligen Gerät.
