"""Build a self-contained standalone web page from the extension/ sources.

Run from the repo root:
    python scripts/build-web.py
    -> web/m-code-formatter.html

The result is a single HTML file with formatter.js, highlighter.js, i18n.js
and popup.js inlined. 100 % client-side: no network, no dependencies, no
build step at runtime. Open with a double-click (file://) or drop onto any
static hosting (GitHub Pages, Netlify, S3, …).

web/ is gitignored — the file is regenerated on demand from extension/.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "extension"
OUT_DIR = ROOT / "web"
OUT_DIR.mkdir(exist_ok=True)
OUT_FILE = OUT_DIR / "m-code-formatter.html"


def read(name: str) -> str:
    return (EXT / name).read_text(encoding="utf-8")


# -- Safety: if any source file accidentally contains the literal "</script>",
# browsers will close the script tag early. Guard against that.
for name in ("formatter.js", "highlighter.js", "i18n.js", "popup.js"):
    if "</script>" in read(name).lower():
        raise SystemExit(f"refusing to inline {name}: contains </script>")

formatter_js = read("formatter.js")
highlighter_js = read("highlighter.js")
i18n_js = read("i18n.js")
popup_js = read("popup.js")

# Inline SVG favicon (rounded square + emerald M).
FAVICON = (
    "data:image/svg+xml;utf8,"
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>"
    "<rect width='32' height='32' rx='7' fill='%23111827'/>"
    "<rect x='5' y='8' width='3' height='16' rx='1' fill='%2310b981'/>"
    "<rect x='11' y='6' width='2.5' height='18' rx='1' fill='%2310b981'/>"
    "<rect x='15' y='10' width='2.5' height='14' rx='1' fill='%23059669'/>"
    "<rect x='19' y='6' width='2.5' height='18' rx='1' fill='%2310b981'/>"
    "<rect x='23' y='8' width='3' height='16' rx='1' fill='%2310b981'/>"
    "</svg>"
)

# Gear icon (copy of popup.html's inline SVG).
GEAR_SVG = (
    "<svg viewBox='0 0 24 24' width='16' height='16' aria-hidden='true'>"
    "<path fill='currentColor' d='M19.14 12.94a7.49 7.49 0 0 0 0-1.88l2.03-1.58"
    "a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.28 7.28 0 0"
    " 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54"
    "c-.58.23-1.12.55-1.62.94l-2.39-.96a.5.5 0 0 0-.61.22L2.66 8.84a.5.5 0 0"
    " 0 .12.64l2.03 1.58a7.49 7.49 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.64"
    "l1.92 3.32c.14.24.42.33.61.22l2.39-.96c.5.39 1.04.71 1.62.94l.36 2.54c."
    "05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.58-.23 1.12-.55 1.6"
    "2-.94l2.39.96c.25.11.47.02.61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1."
    "58ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z'/></svg>"
)

CSS = r"""
:root {
  --bg: #0b1220;
  --bg-elev: #111827;
  --bg-elev-2: #1f2937;
  --border: #263041;
  --fg: #f3f4f6;
  --fg-mute: #9ca3af;
  --accent: #10b981;
  --accent-600: #059669;
  --accent-700: #047857;
  --danger: #ef4444;
  --warn: #f59e0b;

  --kw: #f472b6;
  --str: #a7f3d0;
  --num: #fcd34d;
  --com: #6b7280;
  --ident: #e5e7eb;
  --op: #93c5fd;
  --qid: #c4b5fd;

  --radius: 10px;
  --gap: 12px;
}

@media (prefers-color-scheme: light) {
  :root {
    --bg: #f8fafc;
    --bg-elev: #ffffff;
    --bg-elev-2: #eef2f7;
    --border: #e2e8f0;
    --fg: #0f172a;
    --fg-mute: #64748b;
    --accent: #059669;
    --accent-600: #047857;
    --accent-700: #065f46;

    --kw: #be185d;
    --str: #047857;
    --num: #b45309;
    --com: #64748b;
    --ident: #0f172a;
    --op: #1d4ed8;
    --qid: #6d28d9;
  }
}

* { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  height: 100%;
  background: var(--bg);
  color: var(--fg);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen,
    Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif;
  font-size: 14px;
  line-height: 1.5;
}

body {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* top bar */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elev);
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand .logo {
  width: 28px; height: 28px;
  border-radius: 6px;
  background: #111827;
  display: flex; align-items: center; justify-content: center;
  color: var(--accent);
  font-weight: 800;
  letter-spacing: -1px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
  border: 1px solid var(--border);
}
.brand h1 { font-size: 16px; margin: 0; font-weight: 600; }
.brand .tag {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--accent);
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 600;
}

.topbar-actions { display: flex; gap: 8px; align-items: center; }

select, input[type="number"] {
  background: var(--bg);
  color: var(--fg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 13px;
}

.icon-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--fg-mute);
  padding: 5px 7px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.icon-btn:hover { color: var(--fg); background: var(--bg-elev-2); }
.icon-btn[aria-pressed="true"] { color: var(--accent); }

/* settings */
.settings {
  padding: 12px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elev);
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 8px 22px;
}
.settings .row { display: flex; align-items: center; gap: 10px; }
.settings .row label { color: var(--fg-mute); font-size: 13px; }
.settings .check { display: flex; gap: 8px; align-items: center; cursor: pointer; }
.settings .check span { color: var(--fg); }

/* main area */
.main {
  flex: 1;
  padding: 16px 20px;
  display: grid;
  gap: var(--gap);
  grid-template-columns: 1fr 1fr;
  grid-template-areas:
    "input  output"
    "actions actions";
  max-width: 1600px;
  width: 100%;
  margin: 0 auto;
}
.pane.input-pane  { grid-area: input; }
.pane.output-pane { grid-area: output; }
.actions          { grid-area: actions; }

@media (max-width: 820px) {
  .main {
    grid-template-columns: 1fr;
    grid-template-areas:
      "input"
      "actions"
      "output";
  }
}

.pane { display: flex; flex-direction: column; gap: 6px; min-height: 0; }
.pane-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.pane-head label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--fg-mute);
  font-weight: 600;
}
.pane-actions { display: flex; gap: 6px; align-items: center; }

textarea#input, pre#output {
  width: 100%;
  min-height: 420px;
  height: calc(100vh - 320px);
  overflow: auto;
  resize: vertical;
  background: var(--bg-elev);
  color: var(--fg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Consolas, "Courier New", monospace;
  font-size: 13px;
  line-height: 1.6;
  tab-size: 4;
}
textarea#input {
  outline: none;
  white-space: pre;
}
textarea#input:focus { border-color: var(--accent); }

pre#output {
  margin: 0;
  white-space: pre;
}
pre#output:empty::before {
  content: attr(data-empty);
  color: var(--fg-mute);
  font-style: italic;
}

.actions {
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
  padding-top: 2px;
}

.btn {
  background: var(--bg-elev-2);
  color: var(--fg);
  border: 1px solid var(--border);
  padding: 8px 18px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
}
.btn:hover { border-color: var(--accent); }
.btn.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #04251b;
  font-weight: 600;
}
.btn.primary:hover { background: var(--accent-600); border-color: var(--accent-600); }
.btn.ghost {
  background: transparent;
  border-color: transparent;
  color: var(--fg-mute);
  padding: 5px 10px;
  font-size: 12px;
}
.btn.ghost:hover { color: var(--fg); background: var(--bg-elev-2); }

.status {
  font-size: 12px;
  color: var(--fg-mute);
  min-height: 16px;
}
.status.success { color: var(--accent); }
.status.error { color: var(--danger); }

/* footer */
.footer {
  padding: 10px 20px;
  font-size: 12px;
  color: var(--fg-mute);
  border-top: 1px solid var(--border);
  background: var(--bg-elev);
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  align-items: center;
  justify-content: space-between;
}
.footer .privacy {
  color: var(--accent);
  font-weight: 600;
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.footer .privacy::before {
  content: "";
  width: 8px; height: 8px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent);
}
.footer .kbd {
  font-family: "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
  background: var(--bg-elev-2);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 11px;
}

/* Syntax highlight classes */
.tok-kw  { color: var(--kw); font-weight: 600; }
.tok-str { color: var(--str); }
.tok-num { color: var(--num); }
.tok-com { color: var(--com); font-style: italic; }
.tok-id  { color: var(--ident); }
.tok-qid { color: var(--qid); }
.tok-op  { color: var(--op); }
"""

HTML = """<!doctype html>
<!--
  M-Code Formatter · Standalone web page
  Auto-generated by scripts/build-web.py from the files in extension/.
  Do not edit this file directly — regenerate with:  python scripts/build-web.py

  Everything (tokenizer, pretty-printer, highlighter, UI) runs in the browser.
  No network requests, no telemetry, no external dependencies.
-->
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>M-Code Formatter · Standalone</title>
  <meta name="description" content="Power Query M code formatter — runs 100% in your browser, no data leaves your machine." />
  <link rel="icon" href="__FAVICON__" />
  <style>__CSS__</style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <span class="logo" aria-hidden="true">M</span>
      <h1 data-i18n="title">M-Code-Formatierer</h1>
      <span class="tag">Standalone</span>
    </div>
    <div class="topbar-actions">
      <select id="lang" aria-label="Language" title="Language">
        <option value="de">DE</option>
        <option value="en">EN</option>
      </select>
      <button id="toggleSettings" class="icon-btn" title="Einstellungen" data-i18n-title="settings">
        __GEAR_SVG__
      </button>
    </div>
  </header>

  <section id="settings" class="settings" hidden>
    <div class="row">
      <label for="indentSize" data-i18n="indent">Einrückung</label>
      <select id="indentSize">
        <option value="2">2</option>
        <option value="4" selected>4</option>
        <option value="6">6</option>
        <option value="8">8</option>
        <option value="tab">Tab</option>
      </select>
    </div>
    <div class="row">
      <label for="maxLineLength" data-i18n="maxLineLength">Max. Zeilenlänge</label>
      <input id="maxLineLength" type="number" min="40" max="400" step="5" value="120" />
    </div>
    <div class="row">
      <label class="check">
        <input id="breakRecords" type="checkbox" checked />
        <span data-i18n="breakRecords">Records mehrzeilig umbrechen</span>
      </label>
    </div>
    <div class="row">
      <label class="check">
        <input id="breakLists" type="checkbox" />
        <span data-i18n="breakLists">Listen mehrzeilig umbrechen</span>
      </label>
    </div>
    <div class="row">
      <label class="check">
        <input id="highlight" type="checkbox" checked />
        <span data-i18n="highlight">Syntax-Highlighting</span>
      </label>
    </div>
    <div class="row">
      <label class="check">
        <input id="liveFormat" type="checkbox" />
        <span data-i18n="liveFormat">Automatisch beim Tippen formatieren</span>
      </label>
    </div>
  </section>

  <main class="main">
    <section class="pane input-pane">
      <div class="pane-head">
        <label for="input" data-i18n="inputLabel">Eingabe</label>
        <div class="pane-actions">
          <button id="paste" class="btn ghost" data-i18n="paste">Einfügen</button>
          <button id="clear" class="btn ghost" data-i18n="clear">Leeren</button>
        </div>
      </div>
      <textarea id="input" spellcheck="false" autofocus
        placeholder='let Source = Excel.CurrentWorkbook(){[Name="Tabelle1"]}[Content] in Source'></textarea>
    </section>

    <section class="pane output-pane">
      <div class="pane-head">
        <label data-i18n="outputLabel">Ausgabe</label>
        <div class="pane-actions">
          <span id="status" class="status" aria-live="polite"></span>
        </div>
      </div>
      <pre id="output" class="output" tabindex="0"></pre>
    </section>

    <div class="actions">
      <button id="format" class="btn primary" data-i18n="format">Formatieren</button>
      <button id="minify" class="btn" data-i18n="minify">Minify</button>
      <button id="copy" class="btn" data-i18n="copy">Kopieren</button>
    </div>
  </main>

  <footer class="footer">
    <span class="privacy">100 % lokal · nichts verlässt deinen Browser</span>
    <span>
      <span class="kbd">Ctrl/Cmd</span>+<span class="kbd">Enter</span> formatiert ·
      <span class="kbd">Ctrl/Cmd</span>+<span class="kbd">Shift</span>+<span class="kbd">C</span> kopiert
    </span>
  </footer>

  <script>__FORMATTER_JS__</script>
  <script>__HIGHLIGHTER_JS__</script>
  <script>__I18N_JS__</script>
  <script>__POPUP_JS__</script>
</body>
</html>
"""

out = (
    HTML
    .replace("__FAVICON__", FAVICON)
    .replace("__GEAR_SVG__", GEAR_SVG)
    .replace("__CSS__", CSS)
    .replace("__FORMATTER_JS__", formatter_js)
    .replace("__HIGHLIGHTER_JS__", highlighter_js)
    .replace("__I18N_JS__", i18n_js)
    .replace("__POPUP_JS__", popup_js)
)

OUT_FILE.write_text(out, encoding="utf-8")
size_kb = OUT_FILE.stat().st_size / 1024
print(f"wrote {OUT_FILE} ({size_kb:.1f} KB)")
