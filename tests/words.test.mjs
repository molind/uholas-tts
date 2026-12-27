// web/language/words.mjs against Python and the dictionary on 3000 words for the stress and 3000 for the gender, and the time of a word.
import { readFileSync } from 'node:fs';
import { loadGender, loadWords } from '../web/language/words.mjs';
const at = name => new URL(name, import.meta.url);
const { stress } = loadWords(readFileSync(at('../web/language/words.bin'))), rows = JSON.parse(readFileSync(at('voice/words.json')));
for (const [w] of rows.slice(0, 200)) stress(w + 'а');
let same = 0, right = 0;
const start = performance.now();
for (const [w, python, truth] of rows) { const n = stress(w); same += n === python; right += n === truth; if (n !== python) console.log('differs', w, n, python); }
console.log(`${same} of ${rows.length} like Python, ${right} right, ${((performance.now() - start) / rows.length).toFixed(2)} ms a word`);
console.log(['ўлада', 'Ўсе', 'сьвятло', 'Герміёна', 'Арґус', 'мурзілка', 'звязда', 'пад’езд', 'дзьверы'].map(w => w + ' ' + stress(w)).join(', '));
const gender = loadGender(readFileSync(at('../web/language/gender.bin'))), nouns = JSON.parse(readFileSync(at('voice/genders.json')));
let alike = 0, good = 0;
for (const [w, plural, python, truth] of nouns) { const g = gender(w, !!plural); alike += g === python; good += g === truth; }
console.log(`gender: ${alike} of ${nouns.length} like Python, ${good} right`);
console.log(['стол', 'рука', 'акно', 'крэсла', 'ноч', 'бацька', 'пралайфер'].map(w => w + ' ' + gender(w)).join(', '), '| 2:', ['сталы', 'рукі', 'вокны', 'канцэрты', 'выпадкі', 'нататкі', 'сяброўкі', 'смартфоны'].map(w => w + ' ' + gender(w, true)).join(', '));
if (same < rows.length * 0.999 || right < rows.length * 0.999 || alike < nouns.length * 0.999 || good < nouns.length * 0.97) process.exit(1);
