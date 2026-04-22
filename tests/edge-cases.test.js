// Edge-case test harness for formatter.js
// Run with: node tests/edge-cases.test.js
const path = require('path');
const fs = require('fs');

const src = fs.readFileSync(
  path.join(__dirname, '..', 'extension', 'formatter.js'),
  'utf8'
);
const mod = { exports: {} };
new Function('module', 'exports', 'global', src)(mod, mod.exports, {});
const F = mod.exports;

const tests = [
  // empty
  { name: 'empty', src: '' },
  // just an identifier
  { name: 'identifier', src: 'Source' },
  // no let
  { name: 'naked record', src: '[a=1,b=2,c=3]' },
  // idempotent check: feed formatted output back in
  { name: 'idempotent', src: 'let a=1,b=2 in a+b' },
  // section
  { name: 'section', src: 'section MySection; shared f = 1; shared g = 2;' },
  // strings with quotes
  { name: 'quotes', src: 'let x = "a""b""c", y = "simple" in x&y' },
  // block comment inline
  { name: 'inline block', src: 'let x /* foo */ = 1 in x' },
  // nested parens with long args
  { name: 'long args', src: `let x = SomeVeryLongFunctionName(argumentOne, argumentTwo, argumentThree, argumentFour, argumentFive, argumentSix) in x` },
  // already beautifully formatted
  { name: 'already', src:
`let
    a = 1,
    b = 2
in
    a + b` },
  // hex & scientific
  { name: 'numbers', src: 'let x = 0xFF, y = 1.5e-3, z = #infinity in x+y*z' },
  // metadata
  { name: 'meta', src: 'let x = 1 meta [Description = "foo"] in x' },
  // list range
  { name: 'range', src: 'let x = {1..100} in List.Count(x)' },

  // --- Unicode identifiers (regression for v2.0.1 umlaut bug) ------------
  // Pre-v2.0.2 the tokenizer split `Müller` into [M, ü, ller] and the
  // pretty-printer inserted spaces ("M ü ller"), corrupting the code.
  // Worse: canonical() used the same broken tokenizer so the safety check
  // did NOT catch it. These tests assert the identifier stays intact AND
  // that the output literally contains the original identifier (stronger
  // than the canonical check alone).
  { name: 'umlaut id',      src: 'let Müller = 1 in Müller',
    mustContain: ['Müller', 'Müller'], mustNotContain: ['M ü', 'M ü ller'] },
  { name: 'sharp s',        src: 'let Straße = "foo", Größe = 10 in Straße',
    mustContain: ['Straße', 'Größe'] },
  { name: 'mixed umlauts',  src: 'let Übersicht = 1, Äpfel = 2, Öl = 3 in Übersicht + Äpfel + Öl',
    mustContain: ['Übersicht', 'Äpfel', 'Öl'] },
  { name: 'french accents', src: 'let naïve = 1, café = 2, élève = 3 in naïve + café + élève',
    mustContain: ['naïve', 'café', 'élève'] },
  { name: 'greek letters',  src: 'let α = 1, β = 2, γ = α + β in γ',
    mustContain: ['α', 'β', 'γ'] },
  { name: 'cjk ids',        src: 'let 東京 = 1, 日本 = 2 in 東京 + 日本',
    mustContain: ['東京', '日本'] },
  { name: 'umlaut record',  src: 'let r = [Müller = 1, Größe = 2] in r',
    mustContain: ['Müller', 'Größe'] },
  { name: 'quoted id DE',   src: 'let #"Geänderter Typ" = 1 in #"Geänderter Typ"',
    mustContain: ['#"Geänderter Typ"'] },
];

let pass = 0, fail = 0;
for (const t of tests) {
  console.log('\n===', t.name, '===');
  try {
    const out = F.format(t.src);
    console.log(out || '(empty)');

    // Content check (literal substring presence). This is stronger than the
    // canonical check alone: it catches bugs where canonical and output
    // agree but both are wrong (e.g. the pre-v2.0.2 umlaut splitting bug,
    // where canonical("Müller") and canonical("M ü ller") both produced
    // the same token stream and the check was fooled).
    let contentOk = true;
    for (const needle of (t.mustContain || [])) {
      if (!out.includes(needle)) {
        console.log('FAIL — output missing literal', JSON.stringify(needle));
        contentOk = false;
      }
    }
    for (const forbidden of (t.mustNotContain || [])) {
      if (out.includes(forbidden)) {
        console.log('FAIL — output contains forbidden', JSON.stringify(forbidden));
        contentOk = false;
      }
    }
    if (!contentOk) { fail++; continue; }

    const a = F.canonical(t.src);
    const b = F.canonical(out);
    if (a !== b) {
      console.log('FAIL — content changed');
      console.log('src:', JSON.stringify(a));
      console.log('out:', JSON.stringify(b));
      fail++;
    } else {
      // idempotency check: format(format(src)) === format(src)
      const out2 = F.format(out);
      if (out !== out2) {
        console.log('WARN — not idempotent');
        console.log('1st:', JSON.stringify(out));
        console.log('2nd:', JSON.stringify(out2));
      }
      pass++;
    }
  } catch (e) {
    console.error('EXCEPTION', e);
    fail++;
  }
}

console.log(`\npassed ${pass}, failed ${fail}`);
process.exitCode = fail ? 1 : 0;
