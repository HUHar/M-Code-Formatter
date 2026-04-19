/*
 * Content script (ISOLATED world).  Runs on Power BI / Fabric.
 *
 *   1. Watches the DOM for Monaco editor instances.
 *   2. Injects a small floating "M" button into each editor.
 *   3. On click: asks page-world.js for the current code, formats it, sends
 *      the formatted version back, and toasts the result.  The original is
 *      copied to the clipboard first, so the user has a safety net.
 *
 * The formatter module (formatter.js) is loaded in the same isolated world
 * just before this file, so `window.MCodeFormatter` is available here — but
 * importantly NOT in the host page.
 */
(function () {
  'use strict';

  const F = window.MCodeFormatter;
  if (!F) return; // formatter failed to load — bail out silently

  const BTN_CLASS = 'mcf-floating-btn';
  const STATE_ATTR = 'data-mcf-ready';
  let uidCounter = 0;

  // ---- settings ---------------------------------------------------------

  const DEFAULTS = {
    indentSize: '4',
    maxLineLength: 120,
    breakRecords: true,
    breakLists: false,
    lang: 'de',
  };

  function loadSettings() {
    return new Promise(function (resolve) {
      try {
        chrome.storage.sync.get(DEFAULTS, function (data) {
          resolve(Object.assign({}, DEFAULTS, data || {}));
        });
      } catch (_) {
        resolve(DEFAULTS);
      }
    });
  }

  function indentStringFrom(settings) {
    if (settings.indentSize === 'tab') return '\t';
    const n = parseInt(settings.indentSize, 10);
    return ' '.repeat(n > 0 ? n : 4);
  }

  // ---- i18n (toasts + aria labels) -------------------------------------

  const STRINGS = {
    de: {
      btnTitle: 'M-Code formatieren',
      formatted: 'M-Code formatiert',
      noCode: 'Kein M-Code im Editor.',
      backup: 'Original in Zwischenablage',
      failed: 'Formatieren fehlgeschlagen',
      contentChanged: 'Abgebrochen: Inhalt hätte sich geändert.',
      noEditor: 'Monaco-Editor nicht gefunden.',
    },
    en: {
      btnTitle: 'Format M code',
      formatted: 'M code formatted',
      noCode: 'No M code in editor.',
      backup: 'Original copied to clipboard',
      failed: 'Format failed',
      contentChanged: 'Aborted: content would have changed.',
      noEditor: 'Monaco editor not found.',
    },
  };
  function t(key, lang) {
    return (STRINGS[lang] || STRINGS.de)[key] || key;
  }

  // ---- toast -----------------------------------------------------------

  function toast(msg, kind) {
    let el = document.querySelector('.mcf-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'mcf-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'mcf-toast show ' + (kind === 'error' ? 'error' : 'success');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.className = 'mcf-toast';
    }, 3200);
  }

  // ---- bridge (page-world) ---------------------------------------------

  function requestWithTimeout(outgoing, incoming, detail, ms) {
    return new Promise(function (resolve, reject) {
      const id = detail.id;
      function handler(e) {
        if (!e.detail || e.detail.id !== id) return;
        window.removeEventListener(incoming, handler);
        clearTimeout(timer);
        if (e.detail.error) reject(new Error(e.detail.error));
        else resolve(e.detail);
      }
      const timer = setTimeout(function () {
        window.removeEventListener(incoming, handler);
        reject(new Error('timeout'));
      }, ms);
      window.addEventListener(incoming, handler);
      window.dispatchEvent(new CustomEvent(outgoing, { detail: detail }));
    });
  }

  function requestCode(id) {
    return requestWithTimeout('mcf-get-code', 'mcf-code-response', { id: id }, 2500)
      .then(function (d) { return d.text || ''; });
  }

  function sendCode(id, text) {
    return requestWithTimeout('mcf-set-code', 'mcf-set-code-done', { id: id, text: text }, 2500);
  }

  // ---- main action ------------------------------------------------------

  async function formatEditor(editorEl) {
    const settings = await loadSettings();
    const lang = settings.lang || 'de';
    const id = editorEl.getAttribute('data-mcf-editor-id');
    try {
      const src = await requestCode(id);
      if (!src || !src.trim()) {
        toast(t('noCode', lang), 'error');
        return;
      }

      // Safety net: stash original in clipboard before we overwrite.
      let backedUp = false;
      try {
        await navigator.clipboard.writeText(src);
        backedUp = true;
      } catch (_) {
        // ignore — we will still try to format
      }

      const formatted = F.format(src, {
        indent: indentStringFrom(settings),
        maxLineLength: settings.maxLineLength || 120,
        breakRecords: !!settings.breakRecords,
        breakLists: !!settings.breakLists,
      });

      // Canonical-form safety check (same guard as the popup).
      if (F.canonical(src) === F.canonical(formatted)) {
        if (src === formatted) {
          toast(t('formatted', lang), 'success');
          return;
        }
        await sendCode(id, formatted);
        const suffix = backedUp ? ' · ' + t('backup', lang) : '';
        toast(t('formatted', lang) + suffix, 'success');
      } else {
        toast(t('contentChanged', lang), 'error');
      }
    } catch (e) {
      const msg = (e && e.message === 'no-editor') ? t('noEditor', lang) : t('failed', lang);
      toast(msg, 'error');
      // eslint-disable-next-line no-console
      console.warn('[M-Code-Formatierer]', e);
    }
  }

  // ---- button injection ------------------------------------------------

  function createButton(editorEl, lang) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.setAttribute('aria-label', t('btnTitle', lang));
    btn.setAttribute('title', t('btnTitle', lang));
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 19V5l4 6 4-6v14"/>' +
      '<path d="M15 8h5M15 12h5M15 16h3"/>' +
      '</svg>';
    btn.addEventListener('click', async function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.classList.contains('busy')) return;
      btn.classList.add('busy');
      try {
        await formatEditor(editorEl);
      } finally {
        btn.classList.remove('busy');
      }
    });
    return btn;
  }

  function eligibleEditor(el) {
    // Heuristic: the advanced editor / formula editor is big enough. Tiny
    // inline monacos (read-only previews, single-line "name" edits, etc.)
    // get skipped so we don't litter the UI.
    const rect = el.getBoundingClientRect();
    if (rect.width < 260 || rect.height < 120) return false;
    // must not already have a button
    if (el.querySelector(':scope > .' + BTN_CLASS)) return false;
    return true;
  }

  async function scan() {
    const nodes = document.querySelectorAll('.monaco-editor');
    if (!nodes.length) return;
    let settings = null;
    for (const el of nodes) {
      if (!eligibleEditor(el)) continue;
      if (!settings) settings = await loadSettings();
      if (!el.hasAttribute('data-mcf-editor-id')) {
        el.setAttribute('data-mcf-editor-id', 'mcf-' + (++uidCounter));
      }
      const cs = window.getComputedStyle(el);
      if (cs.position === 'static') el.style.position = 'relative';
      el.setAttribute(STATE_ATTR, '1');
      el.appendChild(createButton(el, settings.lang));
    }
  }

  // ---- boot -------------------------------------------------------------

  let scanTimer = 0;
  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 120);
  }

  const obs = new MutationObserver(scheduleScan);
  obs.observe(document.documentElement, { childList: true, subtree: true });
  scheduleScan();
})();
