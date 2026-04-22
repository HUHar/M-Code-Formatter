/*
 * M-Code-Formatierer
 * Pure tokenizer + pretty-printer for Power Query M.
 * The formatter NEVER changes the semantic content of the code — it only
 * rewrites whitespace/indentation. Non-whitespace tokens (identifiers,
 * operators, literals, comments) are passed through verbatim.
 */
(function (global) {
  'use strict';

  const KEYWORDS = new Set([
    'let', 'in', 'if', 'then', 'else', 'each', 'try', 'otherwise',
    'true', 'false', 'null', 'as', 'is', 'meta', 'type',
    'and', 'or', 'not', 'error', 'section', 'shared'
  ]);

  // ---- Tokenizer ----------------------------------------------------------

  function tokenize(src) {
    const tokens = [];
    const n = src.length;
    let i = 0;
    while (i < n) {
      const c = src[i];

      // whitespace (space/tab)
      if (c === ' ' || c === '\t') {
        let j = i + 1;
        while (j < n && (src[j] === ' ' || src[j] === '\t')) j++;
        tokens.push({ type: 'ws', value: src.slice(i, j) });
        i = j; continue;
      }

      // newline
      if (c === '\n' || c === '\r') {
        let j = i + 1;
        while (j < n && (src[j] === '\n' || src[j] === '\r')) j++;
        tokens.push({ type: 'nl', value: src.slice(i, j) });
        i = j; continue;
      }

      // line comment //
      if (c === '/' && src[i + 1] === '/') {
        let j = i + 2;
        while (j < n && src[j] !== '\n' && src[j] !== '\r') j++;
        tokens.push({ type: 'com_line', value: src.slice(i, j) });
        i = j; continue;
      }

      // block comment /* */
      if (c === '/' && src[i + 1] === '*') {
        let j = i + 2;
        while (j < n) {
          if (src[j] === '*' && src[j + 1] === '/') { j += 2; break; }
          j++;
        }
        tokens.push({ type: 'com_block', value: src.slice(i, j) });
        i = j; continue;
      }

      // string literal: "..."  (with "" escape)
      if (c === '"') {
        let j = i + 1;
        while (j < n) {
          if (src[j] === '"') {
            if (src[j + 1] === '"') { j += 2; continue; }
            j++; break;
          }
          j++;
        }
        tokens.push({ type: 'str', value: src.slice(i, j) });
        i = j; continue;
      }

      // quoted identifier: #"..."
      if (c === '#' && src[i + 1] === '"') {
        let j = i + 2;
        while (j < n) {
          if (src[j] === '"') {
            if (src[j + 1] === '"') { j += 2; continue; }
            j++; break;
          }
          j++;
        }
        tokens.push({ type: 'qid', value: src.slice(i, j) });
        i = j; continue;
      }

      // hash keyword: #date, #datetime, #infinity, #nan, #table, #sections, #shared, #binary, ...
      if (c === '#' && /[a-zA-Z]/.test(src[i + 1] || '')) {
        let j = i + 1;
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        tokens.push({ type: 'hashkw', value: src.slice(i, j) });
        i = j; continue;
      }

      // number
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        let j = i;
        // hex 0x...
        if (c === '0' && (src[i + 1] === 'x' || src[i + 1] === 'X')) {
          j = i + 2;
          while (j < n && /[0-9a-fA-F]/.test(src[j])) j++;
        } else {
          while (j < n && /[0-9]/.test(src[j])) j++;
          if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) {
            j++;
            while (j < n && /[0-9]/.test(src[j])) j++;
          }
          if (src[j] === 'e' || src[j] === 'E') {
            j++;
            if (src[j] === '+' || src[j] === '-') j++;
            while (j < n && /[0-9]/.test(src[j])) j++;
          }
        }
        tokens.push({ type: 'num', value: src.slice(i, j) });
        i = j; continue;
      }

      // identifier / keyword
      // Unicode-aware: the M language spec allows letters, digits, marks,
      // connector punctuation and formatting characters in identifiers, not
      // just ASCII. `Müller`, `Größe`, Greek, Cyrillic, CJK etc. must all be
      // recognised as a SINGLE identifier — splitting them would insert a
      // space and silently break the code (and, historically, fool the
      // canonical safety check since both sides would tokenize the same way).
      if (/[\p{L}_]/u.test(c)) {
        let j = i + 1;
        while (j < n && /[\p{L}\p{N}\p{M}\p{Pc}\p{Cf}]/u.test(src[j])) j++;
        const val = src.slice(i, j);
        tokens.push({ type: KEYWORDS.has(val) ? 'kw' : 'id', value: val });
        i = j; continue;
      }

      // multi-char operators
      const two = src.slice(i, i + 2);
      if (two === '=>' || two === '..' || two === '<=' || two === '>=' || two === '<>') {
        tokens.push({ type: 'op', value: two });
        i += 2; continue;
      }

      // single-char operators
      if ('=,;+-*/<>&?|@.'.indexOf(c) >= 0) {
        tokens.push({ type: 'op', value: c });
        i++; continue;
      }

      // brackets
      if ('()[]{}'.indexOf(c) >= 0) {
        tokens.push({ type: 'punct', value: c });
        i++; continue;
      }

      // unknown char – keep verbatim
      tokens.push({ type: 'other', value: c });
      i++;
    }
    return tokens;
  }

  // ---- Classification -----------------------------------------------------

  function classifyTokens(src) {
    const raw = tokenize(src);
    const out = [];
    let sawNL = true;
    for (const t of raw) {
      if (t.type === 'ws') continue;
      if (t.type === 'nl') { sawNL = true; continue; }
      if (t.type === 'com_line' || t.type === 'com_block') {
        out.push({ ...t, leadingNL: sawNL });
        sawNL = (t.type === 'com_line');
        continue;
      }
      out.push(t);
      sawNL = false;
    }
    return out;
  }

  function markUnary(tokens) {
    let prev = null;
    for (const t of tokens) {
      if (t.type === 'com_line' || t.type === 'com_block') continue;
      if (t.type === 'op' && (t.value === '-' || t.value === '+')) {
        if (!prev) {
          t.unary = true;
        } else if (prev.type === 'op') {
          t.unary = true;
        } else if (prev.type === 'kw') {
          // keywords like `then`, `else`, `if`, `return`, `in`, `as`, `is`,
          // `and`, `or`, `not` all introduce a fresh expression
          t.unary = true;
        } else if (prev.type === 'punct' && '([{'.indexOf(prev.value) >= 0) {
          t.unary = true;
        }
      }
      prev = t;
    }
  }

  function computeMatches(tokens) {
    const matches = new Array(tokens.length).fill(-1);
    const stack = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type !== 'punct') continue;
      if ('([{'.indexOf(t.value) >= 0) stack.push(i);
      else if (')]}'.indexOf(t.value) >= 0) {
        const open = stack.pop();
        if (open !== undefined) {
          matches[open] = i;
          matches[i] = open;
        }
      }
    }
    return matches;
  }

  // ---- Spacing ------------------------------------------------------------

  function spaceBefore(prev, curr) {
    if (!prev) return false;

    // No space right after opening bracket
    if (prev.type === 'punct' && '([{'.indexOf(prev.value) >= 0) return false;
    // No space right before closing bracket
    if (curr.type === 'punct' && ')]}'.indexOf(curr.value) >= 0) return false;

    // No space before , or ;
    if (curr.type === 'op' && (curr.value === ',' || curr.value === ';')) return false;

    // No space around member-access operators
    if (curr.type === 'op' && (curr.value === '.' || curr.value === '..')) return false;
    if (prev.type === 'op' && (prev.value === '.' || prev.value === '..')) return false;

    // No space before ? (optional field)
    if (curr.type === 'op' && curr.value === '?') return false;

    // Recursive-reference @: attaches to following identifier
    if (prev.type === 'op' && prev.value === '@') return false;

    // After a unary +/- : no space
    if (prev.type === 'op' && prev.unary) return false;

    // Before opening bracket
    if (curr.type === 'punct' && '([{'.indexOf(curr.value) >= 0) {
      // call / indexing: Identifier( , Identifier[ , )( , ][ , ])
      if (prev.type === 'id' || prev.type === 'qid' || prev.type === 'hashkw') return false;
      if (prev.type === 'punct' && ')]}'.indexOf(prev.value) >= 0) return false;
      // After ? (optional) -> no space? unlikely but safe
      if (prev.type === 'op' && prev.value === '?') return false;
      // Otherwise keep a space (after keywords, operators, commas, etc.)
      return true;
    }

    // Default: one space
    return true;
  }

  // ---- Formatter ----------------------------------------------------------

  const DEFAULT_OPTS = {
    indent: '    ',       // indent string (spaces or \t)
    maxLineLength: 120,
    breakRecords: true,
    breakLists: false,
  };

  function format(src, userOpts) {
    const opts = Object.assign({}, DEFAULT_OPTS, userOpts || {});
    const IS = opts.indent;

    const tokens = classifyTokens(src);
    if (tokens.length === 0) return '';
    markUnary(tokens);
    const matches = computeMatches(tokens);

    // Decide which bracket openings are multiline (first pass).
    const multiline = new Array(tokens.length).fill(false);
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type !== 'punct') continue;
      if ('([{'.indexOf(t.value) < 0) continue;
      const close = matches[i];
      if (close < 0) continue;

      const hasComma = rangeHasTopLevelComma(tokens, i + 1, close);
      const hasComment = rangeHasComment(tokens, i + 1, close);
      const hasLet = rangeHasKeyword(tokens, i + 1, close, 'let');
      const inline = renderInlineRange(tokens, i, close + 1);

      let go = false;
      if (hasComment) go = true;
      else if (hasLet) go = true;
      else if (!hasComma) go = false;
      else if (t.value === '[' && opts.breakRecords) go = true;
      else if (t.value === '{' && opts.breakLists) go = true;
      else if (inline.length > opts.maxLineLength) go = true;

      multiline[i] = go;
    }

    // Propagate: if any inner bracket is multiline, outer one is too.
    // Also propagate when outer-range renders too long counting inner breaks.
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.type !== 'punct' || '([{'.indexOf(t.value) < 0) continue;
        if (multiline[i]) continue;
        const close = matches[i];
        if (close < 0) continue;
        let hasInnerMulti = false;
        for (let j = i + 1; j < close; j++) {
          if (multiline[j]) { hasInnerMulti = true; break; }
        }
        if (hasInnerMulti) {
          // only parents with top-level commas benefit from breaking
          if (rangeHasTopLevelComma(tokens, i + 1, close)) {
            multiline[i] = true;
            changed = true;
          }
        }
      }
    }

    let out = '';
    let line = '';
    let indent = 0;

    const ctx = []; // stack of { kind:'let'|'open', value?, multi?, outerIndent, phase? }
    let prev = null;

    function atLineStart() { return /^[ \t]*$/.test(line); }

    function newline() {
      out += line.replace(/[ \t]+$/, '') + '\n';
      line = IS.repeat(indent);
    }

    function topCtx() { return ctx.length ? ctx[ctx.length - 1] : null; }

    function endLet() {
      const top = ctx.pop();
      indent = top.outerIndent;
      if (!atLineStart()) newline();
      else line = IS.repeat(indent);
    }

    function emitToken(tok) {
      if (!atLineStart() && prev && spaceBefore(prev, tok)) line += ' ';
      line += tok.value;
      prev = tok;
    }

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];

      // ---- Comments -----------------------------------------------------
      if (t.type === 'com_line' || t.type === 'com_block') {
        if (t.leadingNL) {
          if (!atLineStart()) newline();
          line += t.value;
          newline();
        } else {
          // inline trailing comment
          if (!line.endsWith(' ') && !atLineStart()) line += ' ';
          line += t.value;
          if (t.type === 'com_line') newline();
        }
        continue;
      }

      // ---- `let` -------------------------------------------------------
      if (t.type === 'kw' && t.value === 'let') {
        emitToken(t);
        ctx.push({ kind: 'let', phase: 'steps', outerIndent: indent });
        indent++;
        newline();
        continue;
      }

      // ---- `in` --------------------------------------------------------
      if (t.type === 'kw' && t.value === 'in') {
        // Inner let(s) in 'body' phase end here (they belong to nested scopes).
        while (topCtx() && topCtx().kind === 'let' && topCtx().phase === 'body') {
          endLet();
        }
        const top = topCtx();
        if (top && top.kind === 'let' && top.phase === 'steps') {
          indent = top.outerIndent;
          if (!atLineStart()) newline();
          else line = IS.repeat(indent);
          line += 'in';
          newline();
          indent = top.outerIndent + 1;
          line = IS.repeat(indent);
          top.phase = 'body';
          prev = t;
          continue;
        }
        // Otherwise fall through and treat like a keyword (very unusual)
      }

      // ---- opening bracket --------------------------------------------
      if (t.type === 'punct' && '([{'.indexOf(t.value) >= 0) {
        emitToken(t);
        const multi = multiline[i];
        ctx.push({ kind: 'open', value: t.value, multi, outerIndent: indent });
        if (multi) {
          indent = indent + 1;
          newline();
        }
        continue;
      }

      // ---- closing bracket --------------------------------------------
      if (t.type === 'punct' && ')]}'.indexOf(t.value) >= 0) {
        while (topCtx() && topCtx().kind === 'let') endLet();
        const top = ctx.pop();
        if (top && top.kind === 'open' && top.multi) {
          indent = top.outerIndent;
          if (!atLineStart()) newline();
          else line = IS.repeat(indent);
        }
        line += t.value;
        prev = t;
        continue;
      }

      // ---- comma -------------------------------------------------------
      if (t.type === 'op' && t.value === ',') {
        // Inner let in body ends at an outer comma.
        if (topCtx() && topCtx().kind === 'let' && topCtx().phase === 'body') {
          endLet();
        }
        const top = topCtx();
        line = line.replace(/[ \t]+$/, '') + ',';
        prev = t;
        if (top && top.kind === 'let' && top.phase === 'steps') {
          newline();
        } else if (top && top.kind === 'open' && top.multi) {
          newline();
        }
        // inline comma: next token's spaceBefore(prev=',', curr) will emit the space
        continue;
      }

      // ---- semicolon --------------------------------------------------
      if (t.type === 'op' && t.value === ';') {
        while (topCtx() && topCtx().kind === 'let') endLet();
        line = line.replace(/[ \t]+$/, '') + ';';
        newline();
        prev = t;
        continue;
      }

      // ---- default -----------------------------------------------------
      emitToken(t);
    }

    // Close any still-open let contexts
    while (topCtx() && topCtx().kind === 'let') endLet();

    // Flush final line
    if (line.replace(/\s+$/, '').length > 0) {
      out += line.replace(/[ \t]+$/, '');
    } else if (out.endsWith('\n')) {
      out = out.replace(/\n+$/, '');
    }

    return out;
  }

  function minify(src) {
    const tokens = classifyTokens(src);
    markUnary(tokens);
    let out = '';
    let prev = null;
    for (const t of tokens) {
      if (t.type === 'com_line') {
        // line comments must end the line; drop them to keep single-line output
        continue;
      }
      if (t.type === 'com_block') {
        if (prev) out += ' ';
        out += t.value;
        prev = t;
        continue;
      }
      if (prev && spaceBefore(prev, t)) out += ' ';
      out += t.value;
      prev = t;
    }
    return out;
  }

  // ---- helpers for multiline detection ------------------------------------

  function renderInlineRange(tokens, from, to) {
    let s = '';
    let prev = null;
    for (let i = from; i < to; i++) {
      const t = tokens[i];
      if (t.type === 'com_line' || t.type === 'com_block') continue;
      if (prev && spaceBefore(prev, t)) s += ' ';
      s += t.value;
      prev = t;
    }
    return s;
  }

  function rangeHasTopLevelComma(tokens, from, to) {
    let depth = 0;
    for (let i = from; i < to; i++) {
      const t = tokens[i];
      if (t.type === 'punct') {
        if ('([{'.indexOf(t.value) >= 0) depth++;
        else if (')]}'.indexOf(t.value) >= 0) depth--;
      } else if (t.type === 'op' && t.value === ',' && depth === 0) return true;
    }
    return false;
  }

  function rangeHasComment(tokens, from, to) {
    for (let i = from; i < to; i++) {
      if (tokens[i].type === 'com_line' || tokens[i].type === 'com_block') return true;
    }
    return false;
  }

  function rangeHasKeyword(tokens, from, to, kw) {
    for (let i = from; i < to; i++) {
      if (tokens[i].type === 'kw' && tokens[i].value === kw) return true;
    }
    return false;
  }

  // ---- stripped canonical form (for "content unchanged" verification) -----

  function canonical(src) {
    // Everything except whitespace between non-string/non-comment tokens.
    const tokens = classifyTokens(src);
    let s = '';
    for (const t of tokens) {
      if (t.type === 'com_line' || t.type === 'com_block') continue;
      s += t.value + '\0';
    }
    return s;
  }

  // ---- export -------------------------------------------------------------

  const api = {
    tokenize,
    classifyTokens,
    format,
    minify,
    canonical,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.MCodeFormatter = api;
})(typeof window !== 'undefined' ? window : globalThis);
