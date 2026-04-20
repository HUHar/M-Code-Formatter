// Node test harness for formatter.js
// Run with: node tests/formatter.test.js
const path = require('path');
const fs = require('fs');

// Load extension/formatter.js as a CommonJS module via a small shim.
const src = fs.readFileSync(
  path.join(__dirname, '..', 'extension', 'formatter.js'),
  'utf8'
);
const mod = { exports: {} };
const shimGlobal = {};
const loader = new Function('module', 'exports', 'global', src);
loader(mod, mod.exports, shimGlobal);
const F = mod.exports;

const SAMPLES = {
  simple: `let Source = Excel.CurrentWorkbook(){[Name="Tabelle1"]}[Content] in Source`,
  ugly: `let    Source=Excel.Workbook(File.Contents("C:\\\\data.xlsx"),null,true),
#"Geänderter Typ"=Table.TransformColumnTypes(Source,{{"A",type text},{"B",Int64.Type}}),Gefiltert=Table.SelectRows(#"Geänderter Typ",each([A]<>null and [B]>0))
in Gefiltert`,
  nested: `let
// Ausgangstabelle
Source = Table.FromRecords({[A=1,B=2],[A=3,B=4]}),
Added = Table.AddColumn(Source, "C", each if [A]>1 then [A]*[B] else 0),
Grouped = Table.Group(Added, {"A"}, {{"Sum", each List.Sum([C]), type number}})
in Grouped`,
  comments: `// header
let
    /* block */
    x = 1, // trailing
    y = x + 2
in
    y`,
  deepFunc: `let f = (a as number, b as number) as number => let t = a + b in t * 2 in f(3,4)`,
  optional: `let r = [a=1, b=2], v = r[b]?, t = Record.FieldOrDefault(r, "c", null) in v`,
  longline: `let x = List.Transform({1,2,3,4,5,6,7,8,9,10,11,12,13,14,15}, each _ * 2) in x`,
  bigRecord: `let r = [FirstName="Ulrik", LastName="Harnisch", Email="ulrik.harnisch@gmail.com", Created=#date(2026,4,17)] in r`,
  each: `let s = List.Transform({1..5}, each _ * _) in s`,
  minusUnary: `let a = -5, b = 10 + -3, c = -a in a + b + c`,
};

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exitCode = 1;
  }
}

for (const [name, src] of Object.entries(SAMPLES)) {
  console.log('\n===', name, '===');
  try {
    const out = F.format(src);
    console.log(out);
    const a = F.canonical(src);
    const b = F.canonical(out);
    if (a !== b) {
      assert(false, `${name}: canonical form changed`);
      console.log('--- src canon ---');
      console.log(JSON.stringify(a));
      console.log('--- out canon ---');
      console.log(JSON.stringify(b));
    } else {
      console.log('[canonical match]');
    }
  } catch (e) {
    assert(false, `${name}: exception ${e.message}`);
    console.error(e);
  }
}

// Minify round-trip safety
console.log('\n=== minify check ===');
for (const [name, src] of Object.entries(SAMPLES)) {
  const m = F.minify(src);
  const stripComments = (s) => s.replace(/\/\/[^\n\r]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const canonStripped = (s) => F.canonical(stripComments(s));
  if (canonStripped(src) !== F.canonical(m)) {
    assert(false, `${name}: minify changed content`);
  } else {
    console.log(name, 'OK');
  }
}

if (!process.exitCode) console.log('\nAll tests passed.');
