/*
 * Popup glue: settings persistence, event wiring, copy/paste, safety check.
 */
(function () {
  'use strict';

  const F = window.MCodeFormatter;
  const H = window.MCodeHighlighter;
  const I18n = window.I18n;

  const $ = (id) => document.getElementById(id);

  const el = {
    input: $('input'),
    output: $('output'),
    format: $('format'),
    minify: $('minify'),
    copy: $('copy'),
    paste: $('paste'),
    clear: $('clear'),
    lang: $('lang'),
    toggleSettings: $('toggleSettings'),
    settings: $('settings'),
    indentSize: $('indentSize'),
    maxLineLength: $('maxLineLength'),
    breakRecords: $('breakRecords'),
    breakLists: $('breakLists'),
    highlight: $('highlight'),
    liveFormat: $('liveFormat'),
    status: $('status'),
  };

  const DEFAULTS = {
    lang: I18n.lang,
    indentSize: '4',
    maxLineLength: 120,
    breakRecords: true,
    breakLists: false,
    highlight: true,
    liveFormat: false,
    showSettings: false,
  };

  function getIndentString() {
    const v = el.indentSize.value;
    if (v === 'tab') return '\t';
    const n = parseInt(v, 10);
    return ' '.repeat(isFinite(n) && n > 0 ? n : 4);
  }

  function currentOptions() {
    return {
      indent: getIndentString(),
      maxLineLength: parseInt(el.maxLineLength.value, 10) || 120,
      breakRecords: !!el.breakRecords.checked,
      breakLists: !!el.breakLists.checked,
    };
  }

  function setStatus(msg, kind) {
    el.status.textContent = msg || '';
    el.status.classList.remove('success', 'error');
    if (kind) el.status.classList.add(kind);
    if (msg) {
      clearTimeout(setStatus._t);
      setStatus._t = setTimeout(() => {
        el.status.textContent = '';
        el.status.classList.remove('success', 'error');
      }, 3500);
    }
  }

  function renderOutput(text) {
    if (!text) {
      el.output.textContent = '';
      return;
    }
    if (el.highlight.checked) {
      el.output.innerHTML = H.highlight(text);
    } else {
      el.output.textContent = text;
    }
  }

  function doFormat() {
    const src = el.input.value;
    if (!src.trim()) {
      renderOutput('');
      setStatus(I18n.t('nothingToFormat'));
      return;
    }
    try {
      const opts = currentOptions();
      const formatted = F.format(src, opts);
      // Safety: token-canonical form must match the input's canonical form.
      const a = F.canonical(src);
      const b = F.canonical(formatted);
      if (a !== b) {
        setStatus(I18n.t('contentChanged'), 'error');
        return;
      }
      renderOutput(formatted);
      setStatus(I18n.t('formatted'), 'success');
    } catch (e) {
      console.error(e);
      setStatus(I18n.t('formatError'), 'error');
    }
  }

  function doMinify() {
    const src = el.input.value;
    if (!src.trim()) {
      renderOutput('');
      setStatus(I18n.t('nothingToFormat'));
      return;
    }
    try {
      const minified = F.minify(src);
      renderOutput(minified);
      setStatus(I18n.t('minified'), 'success');
    } catch (e) {
      console.error(e);
      setStatus(I18n.t('formatError'), 'error');
    }
  }

  function getOutputText() {
    // Prefer textContent so we retrieve the un-highlighted plain text.
    return el.output.textContent || '';
  }

  async function doCopy() {
    const text = getOutputText();
    if (!text.trim()) {
      setStatus(I18n.t('nothingToCopy'));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus(I18n.t('copied'), 'success');
    } catch (e) {
      // fallback: use a hidden textarea
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setStatus(I18n.t('copied'), 'success');
      } catch (e2) {
        setStatus(I18n.t('copyFailed'), 'error');
      }
    }
  }

  async function doPaste() {
    try {
      const text = await navigator.clipboard.readText();
      el.input.value = text;
      setStatus(I18n.t('pasted'), 'success');
      if (el.liveFormat.checked) doFormat();
    } catch (e) {
      setStatus(I18n.t('pasteFailed'), 'error');
    }
  }

  function doClear() {
    el.input.value = '';
    renderOutput('');
    setStatus('');
    el.input.focus();
  }

  function applyLang(lang) {
    I18n.setLang(lang);
    el.lang.value = I18n.lang;
  }

  // -- settings persistence ------------------------------------------------

  function loadSettings() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get(DEFAULTS, (data) => resolve(data || DEFAULTS));
      } else {
        try {
          const raw = localStorage.getItem('mcf_settings');
          resolve(raw ? Object.assign({}, DEFAULTS, JSON.parse(raw)) : DEFAULTS);
        } catch (_) {
          resolve(DEFAULTS);
        }
      }
    });
  }

  function saveSettings() {
    const data = {
      lang: el.lang.value,
      indentSize: el.indentSize.value,
      maxLineLength: parseInt(el.maxLineLength.value, 10) || 120,
      breakRecords: !!el.breakRecords.checked,
      breakLists: !!el.breakLists.checked,
      highlight: !!el.highlight.checked,
      liveFormat: !!el.liveFormat.checked,
      showSettings: !el.settings.hasAttribute('hidden'),
    };
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set(data);
    } else {
      try { localStorage.setItem('mcf_settings', JSON.stringify(data)); } catch (_) {}
    }
  }

  function applySettings(s) {
    el.lang.value = s.lang;
    applyLang(s.lang);
    el.indentSize.value = String(s.indentSize);
    el.maxLineLength.value = s.maxLineLength;
    el.breakRecords.checked = !!s.breakRecords;
    el.breakLists.checked = !!s.breakLists;
    el.highlight.checked = !!s.highlight;
    el.liveFormat.checked = !!s.liveFormat;
    if (s.showSettings) el.settings.removeAttribute('hidden');
    else el.settings.setAttribute('hidden', '');
  }

  // -- events --------------------------------------------------------------

  function bind() {
    el.format.addEventListener('click', doFormat);
    el.minify.addEventListener('click', doMinify);
    el.copy.addEventListener('click', doCopy);
    el.paste.addEventListener('click', doPaste);
    el.clear.addEventListener('click', doClear);

    el.lang.addEventListener('change', () => {
      applyLang(el.lang.value);
      saveSettings();
    });

    el.toggleSettings.addEventListener('click', () => {
      if (el.settings.hasAttribute('hidden')) {
        el.settings.removeAttribute('hidden');
        el.toggleSettings.setAttribute('aria-pressed', 'true');
      } else {
        el.settings.setAttribute('hidden', '');
        el.toggleSettings.setAttribute('aria-pressed', 'false');
      }
      saveSettings();
    });

    [el.indentSize, el.maxLineLength, el.breakRecords, el.breakLists,
     el.highlight, el.liveFormat].forEach((c) => {
      c.addEventListener('change', () => {
        saveSettings();
        if (el.liveFormat.checked && el.input.value.trim()) doFormat();
        else if (el.output.textContent.trim() && c === el.highlight) {
          renderOutput(el.output.textContent);
        }
      });
    });

    let liveTimer = 0;
    el.input.addEventListener('input', () => {
      if (!el.liveFormat.checked) return;
      clearTimeout(liveTimer);
      liveTimer = setTimeout(doFormat, 250);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const mac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const mod = mac ? e.metaKey : e.ctrlKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        doFormat();
      } else if (mod && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
        e.preventDefault();
        doCopy();
      }
    });
  }

  // -- boot ---------------------------------------------------------------

  document.addEventListener('DOMContentLoaded', async () => {
    const s = await loadSettings();
    applySettings(s);
    I18n.apply();
    bind();
  });
})();
