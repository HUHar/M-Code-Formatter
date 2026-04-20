/*
 * Small in-extension i18n layer.  Keys match the `data-i18n` / `data-i18n-title`
 * attributes used in popup.html.
 */
(function (global) {
  'use strict';

  const DICT = {
    de: {
      title: 'M-Code-Formatierer',
      settings: 'Einstellungen',
      indent: 'Einrückung',
      maxLineLength: 'Max. Zeilenlänge',
      breakRecords: 'Records mehrzeilig umbrechen',
      breakLists: 'Listen mehrzeilig umbrechen',
      highlight: 'Syntax-Highlighting',
      liveFormat: 'Automatisch beim Tippen formatieren',
      inputLabel: 'Eingabe',
      outputLabel: 'Ausgabe',
      paste: 'Einfügen',
      clear: 'Leeren',
      format: 'Formatieren',
      minify: 'Minify',
      copy: 'Kopieren',
      copied: 'In Zwischenablage kopiert.',
      copyFailed: 'Kopieren fehlgeschlagen.',
      nothingToCopy: 'Nichts zu kopieren.',
      nothingToFormat: 'Kein M-Code vorhanden.',
      pasteFailed: 'Zugriff auf die Zwischenablage nicht möglich.',
      pasted: 'Aus Zwischenablage eingefügt.',
      formatError: 'Formatierung fehlgeschlagen.',
      contentChanged: 'Warnung: Der Tokenvergleich hat eine Abweichung entdeckt – Eingabe unverändert belassen.',
      formatted: 'Formatiert.',
      minified: 'Minifiziert.',
      footerNote: 'Nur die Formatierung ändert sich – der Inhalt des Codes bleibt identisch.',
      footerHint: '· In Power BI / Fabric: Button direkt am Editor',
      placeholderOutput: 'Hier erscheint das formatierte Ergebnis.',
    },
    en: {
      title: 'M-Code Formatter',
      settings: 'Settings',
      indent: 'Indent',
      maxLineLength: 'Max. line length',
      breakRecords: 'Break records onto multiple lines',
      breakLists: 'Break lists onto multiple lines',
      highlight: 'Syntax highlighting',
      liveFormat: 'Format automatically while typing',
      inputLabel: 'Input',
      outputLabel: 'Output',
      paste: 'Paste',
      clear: 'Clear',
      format: 'Format',
      minify: 'Minify',
      copy: 'Copy',
      copied: 'Copied to clipboard.',
      copyFailed: 'Copy failed.',
      nothingToCopy: 'Nothing to copy.',
      nothingToFormat: 'No M-code to format.',
      pasteFailed: 'Clipboard access was denied.',
      pasted: 'Pasted from clipboard.',
      formatError: 'Formatting failed.',
      contentChanged: 'Warning: token compare detected a mismatch – input left untouched.',
      formatted: 'Formatted.',
      minified: 'Minified.',
      footerNote: 'Only whitespace is changed – the content of the code stays identical.',
      footerHint: '· In Power BI / Fabric: button right at the editor',
      placeholderOutput: 'Formatted result will appear here.',
    },
  };

  function detectDefault() {
    try {
      const lang = (navigator.language || 'de').slice(0, 2).toLowerCase();
      return DICT[lang] ? lang : 'de';
    } catch (_) {
      return 'de';
    }
  }

  const I18n = {
    lang: detectDefault(),
    t(key) {
      const d = DICT[this.lang] || DICT.de;
      return (key in d) ? d[key] : key;
    },
    setLang(lang) {
      if (DICT[lang]) this.lang = lang;
      this.apply();
    },
    apply(root) {
      root = root || document;
      root.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        el.textContent = this.t(key);
      });
      root.querySelectorAll('[data-i18n-title]').forEach((el) => {
        const key = el.getAttribute('data-i18n-title');
        el.setAttribute('title', this.t(key));
      });
      // html lang attr
      if (document.documentElement) {
        document.documentElement.setAttribute('lang', this.lang);
      }
      // output placeholder
      const out = document.getElementById('output');
      if (out) out.setAttribute('data-empty', this.t('placeholderOutput'));
      const inp = document.getElementById('input');
      if (inp) {
        inp.setAttribute(
          'placeholder',
          'let Source = Excel.CurrentWorkbook(){[Name="Tabelle1"]}[Content] in Source'
        );
      }
    },
  };

  global.I18n = I18n;
})(typeof window !== 'undefined' ? window : globalThis);
