# Architecture

This document describes how the pieces of the **M-Code-Formatierer** Chrome
extension fit together. It is aimed at future contributors (including future
me) who need to touch the code without re-learning the whole thing.

---

## 1. Bird's-eye view

The extension has two independent entry points that share one formatter:

```
┌───────────────────────────────┐       ┌──────────────────────────────┐
│ Popup (Chrome toolbar icon)   │       │ In-editor button             │
│                               │       │ (Power BI / Fabric / Mashup) │
│  popup.html  →  popup.js      │       │                              │
│    ├─ highlighter.js          │       │  content.js  (ISOLATED world)│
│    ├─ i18n.js                 │       │    └─ injects button + toast │
│    └─ formatter.js  ◄─────────┼───────┼──  page-world.js (MAIN world)│
│                               │       │    └─ talks to window.monaco│
└───────────────────────────────┘       └──────────────────────────────┘
```

Both paths call the same `formatter.js`. The difference is only **where the
input comes from** and **where the output goes**.

---

## 2. `formatter.js` — the only thing that moves code

`formatter.js` is a standalone module with three public functions:

| Function         | What it does                                             |
|------------------|----------------------------------------------------------|
| `format(src)`    | Pretty-prints M code (indentation, line breaks).         |
| `minify(src)`    | Collapses to a single line, keeps all tokens.            |
| `canonical(src)` | Returns a stable token-only signature (no whitespace, no comments). |

Internally:

1. **Tokenizer** — produces a flat `Token[]` array with kind + verbatim text.
   Every non-whitespace token is passed through **unchanged** (identifiers,
   strings, numbers, operators, comments).
2. **Pretty-printer** — walks the tokens with a small context stack
   (`let`, `paren`, `record`, `list`) and decides indent + line breaks.
3. **Canonical form** — strips whitespace and comments, joins the remaining
   token texts with `\0` as a separator. This is the fingerprint used to
   prove the content hasn't changed.

### The safety guarantee

The formatter never returns anything unless:

```
canonical(input) === canonical(output)
```

If this check fails, the caller is told the format was rejected, and the
original source is returned untouched. This is the single most important
invariant of the project — do not break it.

The module exports differently depending on environment:
- Node (tests): `module.exports = { format, minify, canonical }`
- Browser: `window.MCodeFormatter = { ... }` (via `extension/formatter.js`'s
  guarded init)

This is what lets `tests/formatter.test.js` load the same file the
extension ships, without a build step.

---

## 3. The popup path

Nothing here is surprising — it's a classic MV3 popup:

1. `popup.html` hosts `<textarea>` input + `<pre>` output.
2. `popup.js`
   - loads/saves settings via `chrome.storage.sync`
   - wires buttons: Format, Minify, Copy, Paste, Clear
   - calls `MCodeFormatter.format(...)` on the input
   - hands the result to `highlighter.js` for syntax-highlighted rendering
   - translates UI strings via `i18n.js` (DE/EN)

No background script, no service worker. Everything runs in the popup's
own context when it is open.

---

## 4. The in-editor path — two worlds, one editor

This is the tricky part. Power BI / Fabric embed the Power Query editor
in a **cross-origin iframe** (e.g. `europe.prod.powerquery.microsoft.com`).
Inside that iframe, Microsoft loads Monaco and keeps a reference to it on
`window.monaco`.

Problem: a Chrome MV3 content script runs in an **isolated world** by
default. It shares the page's DOM but **not** its JS globals, so it cannot
see `window.monaco` directly.

Solution: two content scripts, one per world.

### 4.1 `content.js` (ISOLATED world)

Runs as `"world": "ISOLATED"` (the default). It has access to:
- `chrome.*` APIs (storage, runtime, clipboard via permission)
- the page's DOM (can inject buttons, read element geometry)

Responsibilities:
- **Discovery**: a `MutationObserver` (debounced ~120 ms) scans for Monaco
  editor DOM nodes (`.monaco-editor`) that are large enough to be an actual
  editor (≥ 260×120 px) and don't already have our button.
- **Injection**: it appends a small green **M** button absolutely positioned
  in the top-right of the editor, and a toast container at the bottom-right
  of the document.
- **Click handling**: on click it
  1. asks for the code via a `CustomEvent('mcf-get-code')`
  2. waits for the `mcf-code-response`
  3. calls `MCodeFormatter.format(code)` (loaded via the same content
     script's `formatter.js`)
  4. copies the **original** to the clipboard (safety net — user can
     `Ctrl+V` to restore)
  5. dispatches `CustomEvent('mcf-set-code', { detail: formatted })`
  6. waits for `mcf-set-code-done` and shows a toast

### 4.2 `page-world.js` (MAIN world)

Runs as `"world": "MAIN"`. Has access to the page's real `window` — so it
can see `window.monaco`. It has **no** access to `chrome.*` APIs.

It listens for two custom events on the window:

| Event            | Direction | Payload                        |
|------------------|-----------|--------------------------------|
| `mcf-get-code`   | in        | –                              |
| `mcf-code-response` | out    | `{ code: string }`             |
| `mcf-set-code`   | in        | `{ detail: string }` (new code)|
| `mcf-set-code-done` | out    | `{ ok: boolean, error?: string }` |

It finds the active Monaco editor via `monaco.editor.getEditors()` (picks
the first one with a non-empty model) and uses
`editor.executeEdits('mcf-format', [{ range: model.getFullModelRange(), text: formatted }])`
with `pushUndoStop()` before and after, so `Ctrl+Z` reverts the change
cleanly.

### 4.3 Why `all_frames: true` + `match_about_blank: true`

The editor iframe lives under `*.powerquery.microsoft.com` but is also
sometimes hosted inline under `*.powerbi.com` / `*.fabric.microsoft.com`.
During navigation, Chrome may briefly render an `about:blank` frame before
the real URL commits. To survive all of that:

- `host_permissions` + both `content_scripts.matches` include all three
  hostnames plus `<all_urls>`-adjacent wildcards we actually care about.
- `all_frames: true` injects into every frame, not just the top one.
- `match_about_blank: true` catches the transient blank frame.

This was the fix shipped in **v2.0.1**; without it, the button did not
appear in the real editor iframe.

---

## 5. Settings, i18n, highlighter

- **Settings** (`popup.js` + `content.js`): indent size, break records /
  lists multi-line, max line length, highlight on/off, live format on
  typing, language. Stored in `chrome.storage.sync` under a flat key set.
- **i18n** (`i18n.js`): static dictionary with a `t(key, lang)` helper. The
  popup re-renders on language switch; the content script reads the language
  once per page load.
- **Highlighter** (`highlighter.js`): consumes the same token stream as the
  formatter, emits `<span class="mcf-tok-…">` wrappers. Used only in the
  popup's output panel.

---

## 6. Build & release

There is **no build step**. Everything in `extension/` is shipped as-is.

Releases are plain folder copies of `extension/` at a point in time:

```
extension/           ← HEAD
releases/v1.0.1/     ← frozen snapshot
releases/v2.0.1/     ← frozen snapshot
```

Tests load `extension/formatter.js` directly through Node's `Function`
constructor trick (see `tests/formatter.test.js`), which is why changing
`formatter.js` never needs a rebuild — tests see the same file Chrome sees.

The icon PNGs are generated by `scripts/generate-icons.py` (Pillow); they
are committed so that a fresh clone can be loaded without running Python.

---

## 7. Invariants worth preserving

If you change anything, keep these in mind:

1. **Content never changes.** `canonical(input) === canonical(output)` must
   hold for every path that writes code back somewhere.
2. **Undo works.** Any write into Monaco must go through `executeEdits`
   with `pushUndoStop`, not `editor.setValue` / `model.setValue`.
3. **Original is recoverable.** Before overwriting the editor, copy the
   original to the clipboard.
4. **No build tooling.** `extension/` loads straight into Chrome. Tests
   load the same files straight into Node.
5. **Two-world bridge stays minimal.** The ISOLATED ↔ MAIN bridge has four
   events total. Add more only if you really need to.
