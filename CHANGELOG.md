# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden hier dokumentiert.

Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
und das Projekt folgt [Semantic Versioning](https://semver.org/lang/de/).

---

## [Unreleased]

### Geplant / Planned
- Optionaler Tastatur-Shortcut (z. B. `Alt+Shift+F`) im Editor
- Einbettung in Power Apps / Dataverse Dataflows (`make.powerapps.com`)
- Toolbar-Integration zusätzlich zum Floating-Button

---

## [2.0.2] – 2026-04-22

### Sicherheit / Safety — ⚠️ wichtiger Fix
- **Umlaute und andere Nicht-ASCII-Buchstaben in Identifier-Namen**
  (`Müller`, `Größe`, `Übersicht`, `Straße`, `naïve`, Griechisch, Kyrillisch,
  CJK etc.) wurden vom Tokenizer fälschlicherweise an jedem solchen Zeichen
  gesplittet. Der Pretty-Printer hat dann Leerzeichen dazwischengesetzt:
  aus `Müller` wurde `M ü ller` — **syntaktisch kaputter M-Code**.
- Besonders heikel: der Canonical-Check hat die Veränderung **nicht** erkannt,
  weil er denselben fehlerhaften Tokenizer verwendet hat. Die „Inhalt bleibt
  garantiert unverändert"-Garantie war damit in dieser Kategorie umgangen.
- **Behoben** durch Umstellung des Identifier-Regex auf Unicode-Property-
  Escapes (`\p{L}`, `\p{N}`, `\p{M}`, `\p{Pc}`, `\p{Cf}` mit `u`-Flag), wie
  es der M-Sprachspezifikation entspricht. `#"…"`-Quoted Identifier waren
  nie betroffen.
- **Empfehlung:** Alle vorherigen Versionen (`v1.0.0`, `v1.0.1`, `v2.0.0`,
  `v2.0.1`) haben denselben Bug. Wer mit deutschem / französischem /
  griechischem / CJK-M-Code arbeitet, sollte auf v2.0.2 upgraden.

### Hinzugefügt / Added
- Regressionstests in `tests/edge-cases.test.js` für Umlaute, `ß`, Accents,
  Griechisch, CJK und German-Quoted-Identifier (`#"Geänderter Typ"`).
  Die Tests prüfen jetzt zusätzlich zum Canonical-Vergleich auch, dass
  erwartete Identifier-Literale tatsächlich im Output auftauchen — das ist
  strenger als reiner Canonical-Vergleich und hätte den v2.0.1-Bug gefangen.

### Geändert / Changed
- Manifest-Version auf `2.0.2`.

---

## [2.0.1] – 2026-04-20

### Behoben / Fixed
- `host_permissions` und Content-Script-`matches` um `https://*.powerquery.microsoft.com/*` erweitert.
  Der Mashup-/Power-Query-Editor läuft als Cross-Origin-Iframe unter z. B.
  `europe.prod.powerquery.microsoft.com`; ohne diese Freigabe wurde der
  Floating-Button nicht in den Editor-Iframe injiziert.
- `match_about_blank: true` ergänzt für kurzlebige `about:blank`-Zwischenframes.

### Geändert / Changed
- Manifest-Version auf `2.0.1`, Beschreibung präzisiert (Mashup-Editor erwähnt).

---

## [2.0.0] – 2026-04-19

### Hinzugefügt / Added
- **Floating-Button direkt im Monaco-Editor** auf `app.powerbi.com` und
  `*.fabric.microsoft.com` (Power Query / Dataflow-Editor).
- `content.js` (ISOLATED world): MutationObserver, Button-Injektion, Toast.
- `page-world.js` (MAIN world): Brücke zum globalen `monaco`-Objekt; nutzt
  `monaco.editor.getEditors()` und `editor.executeEdits` mit
  `pushUndoStop`, sodass `Ctrl+Z` nach dem Formatieren funktioniert.
- `content.css`: Button (oben rechts im Editor) + Toast-Benachrichtigung.
- Original-Code wird vor dem Überschreiben automatisch in die Zwischenablage
  kopiert (Sicherheitsnetz).
- Footer-Hinweis im Popup, dass der Button im Editor zur Verfügung steht.

### Sicherheit / Safety
- Derselbe `canonical(src) === canonical(formatted)` Token-Vergleich wie im
  Popup; bei Abweichung wird der Editorinhalt **nicht** überschrieben.

---

## [1.0.1] – 2026-04-17

### Behoben / Fixed
- `default_locale: "de"` aus dem Manifest entfernt.
  Chrome erwartet bei gesetztem `default_locale` ein `_locales/`-Verzeichnis;
  da die i18n in `i18n.js` zur Laufzeit gelöst wird, war der Eintrag falsch
  und führte zu „Default locale was specified, but _locales subtree is missing".

---

## [1.0.0] – 2026-04-17

### Hinzugefügt / Added
- Erste Version der Chrome-Erweiterung **M-Code-Formatierer**.
- Popup-Oberfläche mit Eingabe-/Ausgabebereich, Syntax-Highlighting,
  Buttons für Formatieren, Minify, Kopieren, Einfügen, Leeren.
- Einstellungen: Einrückung (2/4/6/8/Tab), max. Zeilenlänge,
  Records/Listen mehrzeilig, Highlighting an/aus, Live-Format beim Tippen.
- Persistenz der Einstellungen über `chrome.storage.sync`.
- Sprachumschalter Deutsch / Englisch (Wörterbuch in `i18n.js`).
- Tastenkürzel: `Ctrl/Cmd+Enter` formatiert, `Ctrl/Cmd+Shift+C` kopiert.
- M-Code-Tokenizer + Pretty-Printer in `formatter.js`:
  Token-genaues Re-Indenting; **Inhalt des Codes bleibt garantiert
  unverändert** (verifiziert per Canonical-Form-Vergleich).
- Syntax-Highlighter (`highlighter.js`) mit Klassen für Schlüsselwörter,
  Strings, Zahlen, Kommentare, Operatoren, Quoted Identifier.

[Unreleased]: ./extension
[2.0.2]: ./releases/v2.0.2
[2.0.1]: ./releases/v2.0.1
[1.0.1]: ./releases/v1.0.1

<!--
  v2.0.0 and v1.0.0 were superseded the same day by 2.0.1 / 1.0.1 and
  were never snapshotted separately. The current versions of each major
  are `releases/v2.0.1/` and `releases/v1.0.1/`.
-->

