// web/language/stress.mjs against Python: the same choices for words with several stresses, voice/stress.jsonl. A folder with stress.bin and
// stress.json made by training/context-stress/browser/export.py --float may be given to compare in full precision.
import assert from 'node:assert/strict';
import { readFileSync as file } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStress } from '../web/language/stress.mjs';

const here = path => fileURLToPath(new URL(path, import.meta.url)), [full] = process.argv.slice(2);
const cases = file(here('voice/stress.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
console.log(cases.length, 'sentences', Object.fromEntries(
  Object.entries(Object.groupBy(cases, r => r.source)).map(([k, v]) => [k, v.length])));

function test(dir, mode) {
  const json = file(join(dir, 'stress.json'));
  assert.equal(JSON.parse(json).mode, mode);
  const { mark } = loadStress(file(join(dir, 'stress.bin')), json);
  for (const r of cases.slice(0, 40)) mark(r.text, r.names);
  let ms = 0, total = 0, same = 0, exact = 0, max = 0, worst;
  for (const r of cases) {
    const p = [], start = performance.now();
    const [text, choices] = mark(r.text, r.names, p);
    ms += performance.now() - start;
    assert.equal(choices.length, r.choices.length, r.text);
    assert.equal(p.length, r.p.length);
    assert.equal(text.replaceAll('\u0301', ''), r.marked.replaceAll('\u0301', ''));
    if (text === r.marked) exact++;
    if (mode === 'float' || choices.every(([w], i) => w === r.choices[i][0])) assert.equal(text, r.marked);
    for (const [i, [word, percent]] of choices.entries()) {
      total++;
      if (word === r.choices[i][0]) same++;
      else console.log(r.source, 'choice', i + 1, 'expected', r.choices[i][0], 'got', word);
      assert.equal(p[i].length, 9);
      assert(Math.abs(percent - r.choices[i][1]) <= 2, r.text);
      assert(Math.abs(percent - Math.max(...p[i]) * 100) <= 0.5);
      const error = Math.max(...p[i].map((v, j) => Math.abs(v - r.p[i][j])));
      assert(Number.isFinite(error));
      if (error > max) { max = error; worst = r.text; }
    }
  }
  console.log(`${mode}: ${same}/${total} choices (${(100 * same / total).toFixed(3)}%), ${exact}/${cases.length} texts, max |Δp| ${max.toPrecision(4)}, ${(ms / cases.length).toFixed(2)} ms/sentence`);
  assert(same / total >= (mode === 'float' ? 1 : 0.997));
  assert(max <= 0.02, worst);
}
if (full) test(full, 'float');
test(here('../web/language'), 'compact');
