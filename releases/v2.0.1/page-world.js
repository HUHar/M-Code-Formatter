/*
 * Page-world bridge: runs in the host page's JS context so it can access the
 * `monaco` global (Monaco editor). It only exposes two things via DOM events:
 *
 *   event "mcf-get-code" { detail: { id } }  →  event "mcf-code-response" { detail: { id, text|error } }
 *   event "mcf-set-code" { detail: { id, text } }  →  event "mcf-set-code-done" { detail: { id, ok, error? } }
 *
 * Nothing else is exposed to the page, and no chrome.* APIs are touched here.
 */
(function () {
  'use strict';
  if (window.__mcfBridgeLoaded) return;
  window.__mcfBridgeLoaded = true;

  function getMonaco() {
    try { return window.monaco; } catch (_) { return null; }
  }

  function allEditors() {
    const m = getMonaco();
    if (!m || !m.editor) return [];
    // getEditors() is the standard API; fall back to model traversal.
    if (typeof m.editor.getEditors === 'function') {
      try { return m.editor.getEditors() || []; } catch (_) {}
    }
    return [];
  }

  function findEditorForElement(targetEl) {
    const editors = allEditors();
    if (!editors.length) return null;
    if (!targetEl) return editors[0];

    // exact / ancestor / descendant match
    for (const ed of editors) {
      const dom = ed.getDomNode && ed.getDomNode();
      if (!dom) continue;
      if (dom === targetEl || dom.contains(targetEl) || targetEl.contains(dom)) return ed;
    }
    // Fall back to the first visible editor.
    for (const ed of editors) {
      const dom = ed.getDomNode && ed.getDomNode();
      if (!dom) continue;
      const r = dom.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return ed;
    }
    return editors[0] || null;
  }

  function targetElementForId(id) {
    if (!id) return null;
    return document.querySelector('[data-mcf-editor-id="' + CSS.escape(id) + '"]');
  }

  window.addEventListener('mcf-get-code', function (e) {
    const id = e.detail && e.detail.id;
    try {
      const el = targetElementForId(id);
      const ed = findEditorForElement(el);
      if (!ed) {
        dispatch('mcf-code-response', { id: id, error: 'no-editor' });
        return;
      }
      const text = ed.getValue();
      dispatch('mcf-code-response', { id: id, text: text });
    } catch (err) {
      dispatch('mcf-code-response', { id: id, error: String(err && err.message || err) });
    }
  });

  window.addEventListener('mcf-set-code', function (e) {
    const id = e.detail && e.detail.id;
    const text = e.detail && e.detail.text;
    try {
      const el = targetElementForId(id);
      const ed = findEditorForElement(el);
      if (!ed) {
        dispatch('mcf-set-code-done', { id: id, ok: false, error: 'no-editor' });
        return;
      }
      const model = ed.getModel && ed.getModel();
      if (!model) {
        // fallback: setValue
        ed.setValue(text);
        dispatch('mcf-set-code-done', { id: id, ok: true });
        return;
      }
      // Use executeEdits so Monaco keeps this in its undo stack.
      ed.pushUndoStop();
      ed.executeEdits(
        'mcf-format',
        [{ range: model.getFullModelRange(), text: text, forceMoveMarkers: true }]
      );
      ed.pushUndoStop();
      dispatch('mcf-set-code-done', { id: id, ok: true });
    } catch (err) {
      dispatch('mcf-set-code-done', { id: id, ok: false, error: String(err && err.message || err) });
    }
  });

  function dispatch(name, detail) {
    window.dispatchEvent(new CustomEvent(name, { detail: detail }));
  }
})();
