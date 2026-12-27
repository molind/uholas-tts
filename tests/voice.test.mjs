// The new voice, the whole way from letters to sounds; exits with 1 when something got worse.
//   takes      texts of the training with their marks give the tokens the voice learned from (training/small-01/reference.py)
//   stress     sentences of the treebank without marks: how many words get the right one; the same for the user's own, if on this disk
//   distances  every command of the navigation with every distance has the words of today's page
//   news       raw sentences of the treebank, if it is on this disk: nothing throws, nothing unknown, no part too long
//   long       endless sentences are cut, words without a space too
//   poem       the voice rests at the end of every line, however long the poem and slow the pace
//   read       whole texts a listener would complain about, voice/read.txt: written | read, ⏎ is a new line, / a new part
import { existsSync, readFileSync } from 'node:fs';
import { bookNames, files } from '../scripts/voice/files.mjs';
import { commands, meters, cue } from '../web/compact/navigation.mjs';
import { createFrontend } from '../web/language/frontend.mjs';
import { loadStress } from '../web/language/stress.mjs';
import { prepare } from '../web/language/text.mjs';
import { loadGender, loadWords } from '../web/language/words.mjs';
import { createSpeaker } from '../web/voice/speaker.mjs';

const lines = path => readFileSync(new URL(path, import.meta.url), 'utf8').split('\n').filter(Boolean);
const speaker = await createSpeaker(files), { symbols } = speaker;
// Seconds of silence inside a sound, in pieces of 20 ms.
function quiet(audio) {
  let n = 0;
  for (let i = 0; i + 480 <= audio.length; i += 480) if (audio.subarray(i, i + 480).every(x => Math.abs(x) < 0.004)) n++;
  return n / 50;
}
const language = { words: loadWords(files.words), gender: loadGender(files.gender), context: loadStress(files.stress, files.grammar), symbols };
const frontend = await createFrontend({ ...language, names: bookNames }), plain = await createFrontend(language);
const rows = lines('voice/takes.jsonl').map(line => JSON.parse(line)), most = (map, n = 12) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => `${c}× ${k}`).join('; ');
const add = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
let failed = 0;
function report(name, right, all, least, wrong) {
  const ok = right >= least * all;
  failed += !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${right} of ${all}${wrong.size ? '; ' + most(wrong) : ''}`);
}

{ // Words with hyphens stood in the training without any mark; here they have one, so they are left out.
  const wrong = new Map(), takes = rows.filter(r => r.kind === 'take' && !/\p{L}-\p{L}/u.test(r.text));
  let same = 0;
  for (const r of takes) {
    const parts = [...frontend.encode(r.text)], ids = parts[0]?.ids ?? [];
    if (parts.length === 1 && ids.join() === r.tokens.join() && parts[0].stress.join() === r.stress.join()) { same++; continue; }
    const want = r.tokens.map(t => symbols[t]), got = ids.map(t => symbols[t]), at = want.findIndex((s, i) => s !== got[i]);
    add(wrong, parts.length > 1 ? `${parts.length} parts` : at < 0 ? `stress ${parts[0]?.marked}` : `${want.slice(Math.max(0, at - 1), at + 3).join(' ')} | ${got.slice(Math.max(0, at - 1), at + 3).join(' ')}`);
  }
  report('takes', same, takes.length, 0.996, wrong);
}
const WORD = /[а-яёіўґ\u0301]+(?:[ʼ'’][а-яёіўґ\u0301]+)*/giu, one = w => w?.toLowerCase().replace(/[ʼ'’]/g, "'");
const own = new URL('../training/select-01/sentences.json', import.meta.url), unseen = existsSync(own) ? JSON.parse(readFileSync(own, 'utf8')) : [];
for (const [kind, least, some] of [['treebank', 0.998, rows.filter(r => r.kind === 'sentence')], ['own', 0.985, unseen.map(r => ({ text: r.marked }))]]) {
  if (!some.length) continue;
  const wrong = new Map(), start = performance.now();
  let right = 0, all = 0;
  for (const r of some) {
    const a = r.text.match(WORD), b = frontend.mark(r.text.replaceAll('\u0301', '')).match(WORD);
    a.forEach((w, i) => { if (w.includes('\u0301')) { all++; if (one(w) === one(b[i])) right++; else add(wrong, `${w} → ${b[i]}`); } });
  }
  report(`stress, ${kind}, ${((performance.now() - start) / some.length).toFixed(1)} ms each`, right, all, least, wrong);
}
{
  const wrong = new Map();
  let same = 0, all = 0;
  for (const name of commands) for (const distance of meters) {
    let want;
    try { want = cue(name, distance); } catch { continue; }
    all++;
    const tail = cue(name).text, text = distance ? `Праз ${distance} м ${tail[0].toLowerCase()}${tail.slice(1)}` : tail;
    const got = [...plain.encode(text)].map(p => p.marked).join(' '), bare = t => t.replaceAll('\u0301', '').replace(/[ʼ’]/g, "'").toLowerCase();
    if (bare(got) === bare(prepare(want.text))) same++; else add(wrong, `${text} → ${got} | ${prepare(want.text)}`);
  }
  report('distances', same, all, 1, wrong);
}
const treebank = '../training/context-stress/vendor/UD_Belarusian-HSE/';
if (!existsSync(new URL(treebank, import.meta.url))) console.log('skip news: no treebank here');
else {
  const wrong = new Map(), unknown = new Map();
  let right = 0, all = 0, parts = 0, longest = 0;
  for (const p of ['train', 'dev', 'test']) for (const line of lines(`${treebank}be_hse-ud-${p}.conllu`)) {
    if (!line.startsWith('# text = ')) continue;
    all++;
    if (all % 7) continue; // a seventh is enough for a minute
    try {
      const got = [...plain.encode(line.slice(9))];
      parts += got.length;
      longest = Math.max(longest, ...got.map(g => g.ids.length));
      const strange = got.flatMap(g => g.symbols.includes('<unk>') ? [g.marked] : []);
      if (strange.length) add(unknown, strange[0].slice(0, 90)); else right++;
    } catch (e) { add(wrong, `${e.message}: ${line.slice(9, 100)}`); }
  }
  report(`news, ${parts} parts, longest ${longest}`, right, Math.floor(all / 7), 1, new Map([...wrong, ...unknown]));
}
{
  const wrong = new Map(), texts = ['Дома '.repeat(400), 'Яна ішла ўздоўж ракі і глядзела на ваду '.repeat(30), 'Мама — '.repeat(300) + 'мама', 'а'.repeat(3000), 'ха-'.repeat(900) + 'ха'];
  let right = 0;
  for (const text of texts) {
    const most = Math.max(...[...plain.encode(text)].map(p => p.ids.length));
    if (most <= 260) right++; else add(wrong, `${text.slice(0, 20)}: ${most}`);
  }
  report('long', right, texts.length, 1, wrong);
}
{
  const [part] = plain.encode('Дзе ж ты, позняя дарога,\nпавярнула ад сяла\nі куды вядзеш?'), held = part.hold.map(k => part.symbols.slice(k - 1, k + 1).join(''));
  report('poem', held.join() === 'a,,a,' ? 1 : 0, 1, 1, new Map([[held.join(' '), 1]]));
  const wrong = new Map();
  let right = 0, all = 0;
  for (const count of [24, 43, 90]) for (const speed of [0.5, 0.75, 1.5]) for (const voice of speaker.voices) {
    all++;
    try {
      const said = [...speaker.speak(Array(count).fill('верым').join('\n'), { voice, speed })], words = said.map(p => p.marked).join(' ').split(' ').length;
      const least = count * 0.18 / speed, silence = said.reduce((n, p) => n + quiet(p.audio) + p.pause / 1000, 0);
      if (words === count && silence > least) right++; else add(wrong, `${count} lines at ${speed}: ${words} words, ${silence.toFixed(1)} s of rest for ${least.toFixed(1)}`);
    } catch (e) { add(wrong, `${count} lines at ${speed}: ${e.message}`); }
  }
  report('long poem', right, all, 1, wrong);
}
{
  const wrong = new Map(), cases = lines('voice/read.txt').filter(l => l.includes(' | '));
  let right = 0;
  for (const line of cases) {
    const [text, want] = line.replaceAll('⏎', '\n').split(' | '), got = [...plain.encode(text)].map(p => p.marked).join(' / ');
    if (got === want) right++; else add(wrong, `${text} → ${got}`);
  }
  report('read', right, cases.length, 1, wrong);
}
process.exit(failed ? 1 : 0);
