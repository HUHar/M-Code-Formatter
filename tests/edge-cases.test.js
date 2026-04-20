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
];

let pass = 0, fail = 0;
for (const t of tests) {
  console.log('\n===', t.name, '===');
  try {
    const out = F.format(t.src);
    console.log(out || '(empty)');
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
