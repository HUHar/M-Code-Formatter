# M-Code Formatter

A Chrome extension that **formats Power Query M code without altering its
content**. Works both as a popup (paste → format → copy) and as an in-place
button inside the Power Query / Mashup editor on **Power BI** and
**Microsoft Fabric**.

> 🇩🇪 Deutsche Fassung: siehe [`README.md`](./README.md)

---

## Contents

- [Features](#features)
- [Installation](#installation)
- [Usage](#usage)
- [Safety & Guarantees](#safety--guarantees)
- [Project Layout](#project-layout)
- [Development](#development)
- [Versioning & Changelog](#versioning--changelog)
- [License](#license)

---

## Features

- **Popup** with input/output panes, syntax highlighting, minify, copy, paste,
  clear.
- **In-editor button** on `app.powerbi.com`, `*.powerbi.com`,
  `*.fabric.microsoft.com` and `*.powerquery.microsoft.com` (Mashup editor
  iframe). One click formats the current editor contents in place.
- **Original backup**: before overwriting the editor, the untouched original
  is copied to the clipboard.
- **Undo-friendly**: write uses `executeEdits` + `pushUndoStop`, so `Ctrl+Z`
  reverts the formatting.
- **Safety check**: a token-exact canonical comparison runs before and after
  formatting. If anything disagrees, the write is aborted and the code is
  left alone.
- **Bilingual** UI (German / English, switchable, persisted).
- **Configurable**: indent (2/4/6/8 spaces or tab), max line length, break
  records/lists onto multiple lines, syntax highlighting, live format on
  typing.
- **Shortcuts**: `Ctrl/Cmd+Enter` formats in the popup, `Ctrl/Cmd+Shift+C`
  copies.

---

## Installation

### Latest development version (`extension/`)

1. Open `chrome://extensions` in Chrome.
2. Toggle **Developer mode** (top right).
3. Click **Load unpacked** and pick the [`extension/`](./extension) folder.

### A specific release

The folders under [`releases/`](./releases) are loadable 1:1:

| Version | Folder | What's in it |
|--------:|--------|--------------|
| 2.0.1   | [`releases/v2.0.1/`](./releases/v2.0.1) | Popup + in-editor button (current) |
| 1.0.1   | [`releases/v1.0.1/`](./releases/v1.0.1) | Popup only |

> If you load several versions in parallel, disable the ones you don't need
> on `chrome://extensions` to avoid multiple toolbar icons.

---

## Usage

### In the popup

1. Click the extension icon in the Chrome toolbar.
2. Paste M code into the input field (or use the **Paste** button).
3. Click **Format** (or press `Ctrl/Cmd+Enter`).
4. Click **Copy** to put the formatted version on the clipboard.

### In the Power Query / Mashup editor (since v2.0.0)

1. Open a Power BI or Fabric workspace, edit a dataflow.
2. Open the **Advanced Editor**.
3. A small green **M** button appears in the top right of the M editor.
4. Click it — the code is formatted, the original is copied to the
   clipboard for safety, and a toast notification reports the result.

---

## Safety & Guarantees

> **Promise**: the content of your code never changes. Only whitespace and
> line breaks.

How this is enforced technically:

1. When tokenizing, all non-whitespace tokens (identifiers, operators,
   strings, numbers, comments) are passed through **verbatim**.
2. Before returning the output, `canonical(input)` is compared to
   `canonical(output)`. `canonical` strips whitespace + comments and joins
   the remaining tokens with `\0` as a separator.
3. **If the comparison fails, the result is discarded** and the user sees
   a warning.

For the in-editor path there is an additional layer:

- The original is written to the clipboard before overwriting the editor
  (`Ctrl+V` as a fallback).
- The write uses `editor.executeEdits(...)` with `pushUndoStop`, so
  `Ctrl+Z` fully reverts the change.

---

## Project Layout

```
M-Code-Formatierer/
├── README.md                ← German version
├── README.en.md             ← you are here
├── CHANGELOG.md             ← Keep-a-Changelog history
├── LICENSE                  ← MIT
├── .gitignore
│
├── extension/               ← current source of truth, loadable in Chrome
│   ├── manifest.json
│   ├── popup.html / popup.css / popup.js
│   ├── content.js / page-world.js / content.css
│   ├── formatter.js         ← tokenizer + pretty-printer
│   ├── highlighter.js       ← syntax highlighter
│   ├── i18n.js              ← DE/EN dictionaries
│   └── icons/
│
├── releases/                ← immutable snapshots of shipped versions
│   ├── v1.0.1/              ← popup only
│   └── v2.0.1/              ← popup + in-editor button
│
├── scripts/
│   └── generate-icons.py    ← generates PNG icons of all sizes
│
├── tests/
│   ├── formatter.test.js    ← tokenizer tests + canonical roundtrip
│   └── edge-cases.test.js   ← edge cases (empty, idempotent, section, …)
│
└── docs/
    └── ARCHITECTURE.md      ← how the pieces fit together
```

---

## Development

### Run tests

```bash
node tests/formatter.test.js
node tests/edge-cases.test.js
```

Both scripts load `extension/formatter.js` directly (no build step needed)
and verify among other things that `canonical(src) === canonical(format(src))`
for a range of realistic M-code samples.

### Regenerate icons

```bash
pip install Pillow
python scripts/generate-icons.py
```

Writes fresh PNGs to `extension/icons/`.

### Cut a new version

1. Make changes in `extension/`, test them locally.
2. Bump `extension/manifest.json` → `version` (SemVer:
   `MAJOR.MINOR.PATCH`).
3. Add a section for the new version in `CHANGELOG.md`
   (*Added / Changed / Fixed / Removed / Security*).
4. Snapshot `extension/`:

   ```bash
   cp -r extension releases/vX.Y.Z
   ```

5. Tag: `git tag vX.Y.Z && git push --tags`.

> Convention: `releases/vX.Y.Z/` is **immutable** after the cut. Bugfixes
> require a new `vX.Y.Z+1` snapshot.

---

## Versioning & Changelog

See [`CHANGELOG.md`](./CHANGELOG.md) for the full history.

Versioning: [Semantic Versioning](https://semver.org/).

- **MAJOR** – breaking change to user workflow (e.g. popup removed).
- **MINOR** – new feature (e.g. toolbar integration in v2.0.0).
- **PATCH** – bug fix or manifest tweak without visible behaviour change.

---

## License

[MIT](./LICENSE) © 2026 Ulrik Harnisch
