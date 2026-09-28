# M-Code-Formatierer

Eine Chrome-Erweiterung, die **Power Query M-Code formatiert, ohne den Inhalt
zu verändern**. Funktioniert sowohl als Popup (Code einfügen → formatieren →
kopieren) als auch direkt im Power Query-/Mashup-Editor von **Power BI** und
**Microsoft Fabric** (Floating-Button am Editor).

> 🇬🇧 English version: see [`README.en.md`](./README.en.md)

---

## Inhalte

- [Features](#features)
- [Installation](#installation)
- [Verwendung](#verwendung)
- [Sicherheit & Garantien](#sicherheit--garantien)
- [Projektstruktur](#projektstruktur)
- [Entwicklung](#entwicklung)
- [Versionierung & Changelog](#versionierung--changelog)
- [Lizenz](#lizenz)

---

## Features

- **Popup** mit Eingabe-/Ausgabebereich, Syntax-Highlighting, Minify, Kopieren,
  Einfügen, Leeren.
- **In-Editor-Button** auf `app.powerbi.com`, `*.powerbi.com`,
  `*.fabric.microsoft.com` und `*.powerquery.microsoft.com` (Mashup-Editor-Iframe).
  Ein Klick formatiert den aktuellen Editorinhalt direkt.
- **Original-Backup**: Vor dem Überschreiben des Editor-Inhalts wandert die
  unveränderte Originalversion in die Zwischenablage.
- **Undo-fähig**: Der Editor-Schreibvorgang nutzt `executeEdits` mit
  `pushUndoStop`, sodass `Ctrl+Z` die Formatierung rückgängig macht.
- **Sicherheits-Check**: Vor und nach dem Formatieren wird ein Token-genauer
  Canonical-Vergleich gemacht. Bei jeder Abweichung wird die Formatierung
  abgebrochen und der Inhalt bleibt unangetastet.
- **Zweisprachig**: Oberfläche in Deutsch oder Englisch (umschaltbar, persistent).
- **Konfigurierbar**: Einrückung (2/4/6/8 Spaces oder Tab), max. Zeilenlänge,
  Records/Listen mehrzeilig, Syntax-Highlighting, Live-Format beim Tippen.
- **Tastenkürzel**: `Ctrl/Cmd+Enter` formatiert im Popup, `Ctrl/Cmd+Shift+C` kopiert.

---

## Installation

### Aktuelle Entwicklungsversion (`extension/`)

1. In Chrome `chrome://extensions` öffnen.
2. „Entwicklermodus" aktivieren (oben rechts).
3. „Entpackte Erweiterung laden" klicken und den Ordner [`extension/`](./extension)
   auswählen.

### Eine bestimmte Release-Version

Die Ordner unter [`releases/`](./releases) sind 1:1 ladbare Snapshots:

| Version | Ordner | Inhalt |
|--------:|--------|--------|
| 2.0.1 | [`releases/v2.0.1/`](./releases/v2.0.1) | Popup + In-Editor-Button (aktuell) |
| 1.0.1 | [`releases/v1.0.1/`](./releases/v1.0.1) | Nur Popup |

> Wenn du parallel mehrere Versionen geladen hast, deaktiviere die nicht
> benötigte unter `chrome://extensions`, damit nicht mehrere Buttons in der
> Symbolleiste auftauchen.

---

## Verwendung

### Im Popup

1. Auf das Extension-Icon in der Toolbar klicken.
2. M-Code in das Eingabefeld einfügen (oder „Einfügen"-Button nutzen).
3. „Formatieren" klicken (oder `Ctrl/Cmd+Enter`).
4. „Kopieren" klicken, um die formatierte Version in die Zwischenablage zu
   übernehmen.

### Im Power Query-/Mashup-Editor (ab v2.0.0)

1. Power BI- oder Fabric-Workspace öffnen, einen Dataflow bearbeiten.
2. „Erweiterten Editor" öffnen.
3. Oben rechts im M-Editor erscheint ein kleiner grüner **M**-Button.
4. Klicken — der Code wird formatiert, das Original liegt zur Sicherheit
   in der Zwischenablage. Ein Toast unten rechts meldet das Ergebnis.

---

## Sicherheit & Garantien

> **Versprechen**: Der Inhalt deines Codes ändert sich nie. Nur Whitespace
> und Zeilenumbrüche.

So wird das technisch abgesichert:

1. Beim Tokenizen werden alle nicht-Whitespace-Tokens (Identifier, Operatoren,
   Strings, Zahlen, Kommentare) **wortwörtlich** durchgereicht.
2. Vor der Ausgabe wird `canonical(input)` mit `canonical(output)` verglichen.
   `canonical` strippt Whitespace und Kommentare und verbindet alle übrigen
   Tokens mit `\0` als Separator.
3. **Stimmt der Vergleich nicht überein, wird das Ergebnis verworfen** und
   eine Warnung angezeigt.

Für den In-Editor-Anwendungsfall kommt zusätzlich:

- Original-Code wird vor dem Überschreiben in die Zwischenablage kopiert
  (`Ctrl+V` als Notfall-Rückspielen).
- Schreibvorgang erfolgt über `editor.executeEdits(...)` mit
  `pushUndoStop`, also ist `Ctrl+Z` voll funktionsfähig.

---

## Projektstruktur

```text
M-Code-Formatierer/
├── README.md                ← (du bist hier)
├── README.en.md             ← englische Variante
├── CHANGELOG.md             ← Versionshistorie (Keep-a-Changelog)
├── LICENSE                  ← MIT
├── .gitignore
│
├── extension/               ← aktueller Stand, ladbar in Chrome
│   ├── manifest.json
│   ├── popup.html / popup.css / popup.js
│   ├── content.js / page-world.js / content.css
│   ├── formatter.js         ← Tokenizer + Pretty-Printer
│   ├── highlighter.js       ← Syntax-Highlighting
│   ├── i18n.js              ← DE/EN-Wörterbücher
│   └── icons/
│
├── releases/                ← unveränderliche Snapshots ladbarer Versionen
│   ├── v1.0.1/              ← nur Popup
│   └── v2.0.1/              ← Popup + In-Editor-Button
│
├── scripts/
│   ├── generate-icons.py    ← erzeugt PNG-Icons aller Größen
│   ├── package-release.py   ← baut Drop-in-ZIPs der Snapshots nach dist/
│   └── build-web.py         ← baut selbst-enthaltene web/m-code-formatter.html
│
├── tests/
│   ├── formatter.test.js    ← Tokenizer-Tests + Canonical-Roundtrip
│   └── edge-cases.test.js   ← Edge-Cases (leer, idempotent, Section, …)
│
├── docs/
│   └── ARCHITECTURE.md      ← Aufbau & Bridge zwischen Welten
│
├── dist/                    ← (gitignoriert) gepackte Release-ZIPs
└── web/                     ← (gitignoriert) standalone HTML-Fassung
```

---

## Entwicklung

### Tests laufen lassen

```bash
node tests/formatter.test.js
node tests/edge-cases.test.js
```

Beide Skripte laden `extension/formatter.js` direkt (kein Build-Step nötig)
und prüfen u. a., dass `canonical(src) === canonical(format(src))` für eine
Reihe realistischer M-Code-Beispiele gilt.

### Icons neu erzeugen

```bash
pip install Pillow
python scripts/generate-icons.py
```

Schreibt frische PNGs nach `extension/icons/`.

### Standalone-Webseite bauen

Wer die Erweiterung nicht installieren kann/will, kann dieselbe Logik auch
als reine HTML-Seite nutzen — alles läuft im Browser, nichts wird an einen
Server geschickt:

```bash
python scripts/build-web.py
# → web/m-code-formatter.html (ca. 45 KB)
```

Das Ergebnis ist eine einzige HTML-Datei mit `formatter.js`, `highlighter.js`,
`i18n.js` und der Glue-Logik inline. Einfach doppelklicken oder auf einem
beliebigen Static-Host deployen (GitHub Pages, Netlify, S3, …). `web/` ist
gitignoriert; jedes Mal bauen heißt, dass die Seite immer synchron zur
`extension/`-Version ist.

### Neue Version cutten

1. Änderungen in `extension/` machen, lokal testen.
2. `extension/manifest.json` → `version` hochzählen (SemVer:
   `MAJOR.MINOR.PATCH`).
3. `CHANGELOG.md` Eintrag unter der neuen Version anlegen
   (Sektionen: *Hinzugefügt / Geändert / Behoben / Entfernt / Sicherheit*).
4. `extension/` als Snapshot kopieren:

   ```bash
   cp -r extension releases/vX.Y.Z
   ```

5. Drop-in-ZIP für das GitHub-Release bauen:

   ```bash
   python scripts/package-release.py vX.Y.Z
   # → dist/m-code-formatierer-vX.Y.Z.zip
   ```

6. Git-Tag setzen: `git tag vX.Y.Z && git push --tags`.
7. Auf GitHub unter *Releases* → „Draft a new release", den Tag
   auswählen und `dist/m-code-formatierer-vX.Y.Z.zip` als **Asset**
   anhängen. User können das ZIP dann entpacken und direkt unter
   `chrome://extensions` → „Entpackte Erweiterung laden" laden.

> Konvention: `releases/vX.Y.Z/` ist **immutable** — wird nach dem Cut nicht
> mehr verändert. Bugfixes erfordern einen neuen `vX.Y.Z+1`-Snapshot.
>
> `dist/` ist gitignoriert — die ZIPs leben nur als GitHub-Release-Assets,
> nicht im Repo.

---

## Versionierung & Changelog

Siehe [`CHANGELOG.md`](./CHANGELOG.md) für die vollständige Versionshistorie.

Versionierung: [Semantic Versioning](https://semver.org/lang/de/).

- **MAJOR** – Breaking Change am User-Workflow (z. B. Popup entfernt).
- **MINOR** – Neues Feature (z. B. Toolbar-Integration in v2.0.0).
- **PATCH** – Bugfix oder Manifest-Anpassung ohne sichtbare Verhaltensänderung.

---

## Lizenz

[MIT](./LICENSE) © 2026 Ulrik Harnisch