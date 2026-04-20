/*
 * Lightweight M-code syntax highlighter.
 * Renders a token list as HTML using class names defined in popup.css
 * (.tok-kw, .tok-str, .tok-num, .tok-com, .tok-id, .tok-qid, .tok-op).
 *
 * Because we output into an element's textContent for the *text* case and
 * into innerHTML for the *highlight* case, all string interpolation is
 * carefully HTML-escaped.
 */
(function (global) {
  'use strict';

  function escapeHtml(s) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Re-tokenize the formatted text so the highlighter preserves exactly the
  // whitespace that the formatter produced.
  function highlight(formattedText) {
    const F = global.MCodeFormatter;
    if (!F) return escapeHtml(formattedText);

    const raw = F.tokenize(formattedText);
    let out = '';
    for (const t of raw) {
      switch (t.type) {
        case 'ws':
        case 'nl':
          out += escapeHtml(t.value);
          break;
        case 'com_line':
        case 'com_block':
          out += `<span class="tok-com">${escapeHtml(t.value)}</span>`;
          break;
        case 'str':
          out += `<span class="tok-str">${escapeHtml(t.value)}</span>`;
          break;
        case 'num':
          out += `<span class="tok-num">${escapeHtml(t.value)}</span>`;
          break;
        case 'kw':
          out += `<span class="tok-kw">${escapeHtml(t.value)}</span>`;
          break;
        case 'hashkw':
          out += `<span class="tok-kw">${escapeHtml(t.value)}</span>`;
          break;
        case 'qid':
          out += `<span class="tok-qid">${escapeHtml(t.value)}</span>`;
          break;
        case 'id':
          out += `<span class="tok-id">${escapeHtml(t.value)}</span>`;
          break;
        case 'op':
          out += `<span class="tok-op">${escapeHtml(t.value)}</span>`;
          break;
        case 'punct':
          out += `<span class="tok-op">${escapeHtml(t.value)}</span>`;
          break;
        default:
          out += escapeHtml(t.value);
      }
    }
    return out;
  }

  global.MCodeHighlighter = { highlight, escapeHtml };
})(typeof window !== 'undefined' ? window : globalThis);
