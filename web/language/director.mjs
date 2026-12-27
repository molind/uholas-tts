// Based on training/free-teacher/director.py. The main accent was recalibrated on Belarusian readings.
//
// The big voice reads every sentence another way; the small one, told nothing, says the middle of all ways, with every accent alike. The director draws one way:
// how high each stressed word is usually said in its place plus a chance of the size the big voice has. The same text is always performed the same way.
import { END, QUESTION, SMALL, WH as QUESTIONS, count, crc32, describe, question, questionWord, rise, sign, words } from './melody.mjs';

const MARK = '\u0301', SPREAD = 2.25, MOST = 4.5, LITTLE = 0.5, CHANCE = 0.85, STEP = 1.3;  // semitones
// Semitones over the middle of the sentence, by the numbers of describe(), then the length of the sentence and one: grades.py.
const usual = {
  said: [
    2.247, 0.877, -4.305, -0.67, -2.877, 1.53, -0.819, 0.465, 0.321, 0.959, -0.706,
    -2.73, 0.307, -0.142, 0.085, 0.284, -0.818, 0.276, 0.388, 0.404, -1.017, 3.644,
  ],
  word: [
    2.262, 0.727, -2.829, -0.439, -1.248, -1.42, -0.493, 0.142, -0.053, -0.214, -0.509,
    -0.726, -0.134, -0.423, 0.139, -0.006, -0.077, 0.334, -0.049, 0.739, -1.069, 3.638,
  ],
  ci: [
    2.726, 0.874, -3.939, -0.59, -0.781, -0.339, -0.634, 0.792, 0.437, 0.941, -0.31,
    -3.446, -0.105, 0.048, -0.001, 0.194, -0.364, 0.609, 0.02, 0.164, -1.075, 3.381,
  ],
};

// mulberry32 from the crc of a text: numbers between 0 and 1.
function chances(text) {
  let a = crc32(text);
  return () => {
    a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function bell(next) {
  const u = next(), v = next();
  return Math.sqrt(-2 * Math.log(1 - u)) * Math.cos(2 * Math.PI * v);
}
const step = u => u < 0.25 ? -1 : u < 0.75 ? 0 : 1;
const within = (x, most) => Math.max(-most, Math.min(most, x));

export function perform(s, salt = '', chance = CHANCE) {
  const n = count(s), asks = QUESTION.test(s);
  if (s.includes('^') || !asks && n < 2) return s;
  const all = words(s), asked = asks ? questionWord(s, all) : -1;
  if (asks && !END.test(s)) {
    const tag = confirmation(s, all);
    if (tag) return taggedQuestion(s, all, asked, tag);
    // Even a single accent can carry the whole question: «Пачнём?».
    if (n && asked < 0 && mustRise(s, all, n)) return question(s, all);
    const directed = shortQuestion(s, all, asked, n);
    if (directed) return directed;
  }
  if (n < 2) return s;
  const next = chances(s + salt), on = all.map((word, k) => ({ ...word, k })).filter(word => word.mark >= 0);
  const table = usual[!asks ? 'said' : asked >= 0 ? 'word' : 'ci'];
  const accents = [];  // one for every stress mark, two in «навуко́ва-тэхні́чны»
  for (const [j, word] of on.entries()) {
    const x = describe(s, all, word, j, on.length), sum = [...x, n / 10, x[4] * n / 10, 1].reduce((total, value, i) => total + value * table[i], 0);
    for (let at = s.indexOf(MARK, word.start); at >= 0 && at < word.end; at = s.indexOf(MARK, at + 1)) accents.push({ at, usual: sum, small: SMALL.has(word.x), word });
  }
  for (const a of accents) a.chance = within(bell(next) * SPREAD * chance, MOST);
  for (const a of accents) if (a.small) a.chance = Math.min(a.chance, LITTLE);
  // Give variation less say in choosing the main word. Keep the full variation on secondary accents.
  const height = a => a.usual + 0.5 * a.chance;
  const order = [...accents].sort((a, b) => height(b) - height(a));
  const main = height(order[0]) - height(order[1]) >= 1 ? order[0] : null;
  let out = s;
  for (const a of accents.toReversed()) {
    const c = a === main ? '^' : main?.word === a.word ? '' : a.chance > STEP ? '+' : a.chance < -STEP ? '~' : '';
    if (c) out = out.slice(0, a.at + 1) + c + out.slice(a.at + 1);
  }
  return out;
}

// A clitic can be a question on its own or ask for confirmation after the clause.
// Match the entire tag, so «Чаму так?» stays one question. Keep the separator for the pause.
const TAGS = new Set(['так', 'не', 'ну', 'ці не', 'хіба не', 'не так', 'ці не так', 'хіба не так']);
export function confirmation(s, all) {
  if (!QUESTION.test(s)) return null;
  const start = 1 + Math.max(s.lastIndexOf(','), s.lastIndexOf('—'), s.lastIndexOf('–'));
  const tail = (all ?? words(s)).filter(word => word.start >= start);
  const phrase = tail.map(word => word.x).join(' ').replace(/^(?:а|ну) /u, '');
  if (!TAGS.has(phrase)) return null;
  return { clause: s.slice(0, start), last: tail.at(-1) };
}

// «Я нічога не пераблытала, так?» asks twice. Keep both questions in the same breath.
function taggedQuestion(s, all, asked, { clause, last }) {
  const tagged = peak(s, last) ?? s;
  if (last.x !== 'так' || !clause) return tagged;
  const left = all.filter(word => word.start < clause.length), n = count(clause);
  const directed = shortQuestion(clause, left, asked, n);
  if (directed) return directed + tagged.slice(clause.length);
  return n ? sign(tagged, rise(clause)) : tagged;
}

function peak(s, { x, start, mark }) {
  if (mark >= 0) return sign(s, mark);
  const vowel = x.search(/[аеёіоуыэюя]/u);
  if (vowel < 0 || /[аеёіоуыэюя]/u.test(x.slice(vowel + 1))) return null;
  const at = start + vowel + 1;
  return s.slice(0, at) + MARK + '^' + s.slice(at);
}

// A short question with its own question word usually falls. Give that word the peak even when it normally leans
// on its neighbour («дзе», «як», «што»). The acute on a leaning word belongs to the performance only.
function shortQuestion(s, all, asked, n) {
  // In «Вось тут, так?» both words on the left normally lean on a neighbour. Give one a peak.
  if (!n && asked < 0) {
    const last = all.findLast(({ x }) => !['ж', 'жа', 'б', 'бы'].includes(x));
    return last ? peak(s, last) : null;
  }
  if (n > 6 || !all[asked]) return null;
  let out = s;
  for (let k = all.length - 1; k >= 0; k--) {
    const { x, mark } = all[k];
    if (k === asked) {
      out = peak(out, all[k]);
      if (!out) return null;
    } else if (mark >= 0) {
      const weight = SMALL.has(x) ? '~' : k === all.length - 1 ? '+' : '';
      out = out.slice(0, mark + 1) + weight + out.slice(mark + 1);
    }
  }
  return out;
}

// ask.wants(): a question that nothing but the melody makes.
function mustRise(s, all, n) {
  if (s.includes(':')) return false;
  // «Хто-небудзь» is indefinite. Splitting it at the hyphen would turn it into the question word «хто».
  const w = all.map(word => word.x), first = w.slice(0, 3);
  if (w.some(x => QUESTIONS.has(x)) || w.includes('ці') || first.includes('хіба') || count(s.slice(rise(s) + 1)) > 1) return false;
  return n <= (first.includes('няўжо') ? 4 : 9);
}

// The mood of one sentence after another: pace and level wander by a step; a cry is higher, the narrator after a remark lower and quicker.
export function moods(salt = '') {
  let pace = 0, level = 0, n = 0;
  return s => {
    s = s.trim();
    const next = chances(`${s}${n++}${salt}mood`);
    level = within(level + step(next()), 1);
    pace = within(pace + step(next()), 1);
    const asks = QUESTION.test(s), cry = /![»"” ]*$/u.test(s), aside = /^[—–][—– ]*\p{Ll}/u.test(s);
    const l = asks ? 0 : cry ? 1 : aside ? -1 : level, p = asks ? 0 : aside ? 1 : pace;
    return ['slow', 'even', 'fast'][p + 1] + ['low', 'mid', 'high'][l + 1];
  };
}
