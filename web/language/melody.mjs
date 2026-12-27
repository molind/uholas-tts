const MARK = '\u0301';
export const WORD = /[а-яёіўґ\u0301]+(?:[ʼ'’-][а-яёіўґ\u0301]+)*/giu;
// Python's \s includes four control characters and excludes the byte order mark.
const SPACE = String.raw`[\p{White_Space}\x1c-\x1f]`;
export const END = new RegExp(`(?<=[.!?…][»”]?)(?=${SPACE}+[«—„"А-ЯЁІЎ])|(?<=[?!][»”]?)(?=${SPACE}*—${SPACE}*[а-яёіў])`, 'u');
export const QUESTION = new RegExp(`[?][!.…]*[»”“"’')\\]]*${SPACE}*$`, 'u');
const set = words => new Set(words.split(/\s+/u));
export const WH = set(`хто каго каму кім што чаго чаму чым які якога якому якім якая якой якую якою якое якія якіх якімі чый чыйго
чыйму чыім чыя чыёй чыю чыёю чыё чые чыіх чыімі каторы каторага катораму каторым каторая каторай каторую
каторае каторыя каторых колькі дзе куды адкуль скуль калі як нашто навошта`);
const LINK = set(`што каб калі як дзе які якая якія якое якую якога хто чаму куды колькі пакуль быццам нібы бо`);
const OPENS = set(`але ды не так ну а слухай слухайце скажы скажыце дык і дарэчы добра можа значыць мабыць прабач прабачце`);
export const SMALL = set(`я ты ён яна яно мы вы яны мяне цябе яго яе нас вас іх мне табе яму ёй нам вам ім мной табой намі вамі імі ёю
сябе сабе сабой мой твой наш ваш свой мая твая наша ваша свая маё тваё сваё мае твае нашы вашы свае майго
твайго свайго маёй тваёй сваёй маю тваю сваю нашу вашу нашай вашай нашага вашага сваім сваіх маім маіх гэты
гэта гэтая гэтае гэтыя гэтага гэтай гэтым гэтых гэтаму гэтую той тая тое тыя таго тым тых тую таму такі такая
такое такія такога такой такую такім такіх быў была было былі ёсць будзе будуць буду будзем будзеш быць стаў
стала сталі можа мог магла маглі можна трэба каб што як калі дзе хто які якая якое якія якога якой якую якім
якіх чым чаго каго каму кім чаму куды адкуль так тут там ужо яшчэ потым тады цяпер зараз бо але або альбо ці ж
жа бы б а і й ды нібы быццам пакуль хоць няхай хай вось у ў з са за на па пра праз пад над перад перада пасля
паміж між каля ля ад ада да для без бяз з-за з-пад па-над сярод вакол замест акрамя апрача супраць паўз праміж
насупраць дзеля паводле згодна адносна пры аб`);
const STRONG = set(`толькі нават менавіта вельмі зусім самы самая самае самыя самага самай ніколі нічога ніхто нідзе ніякі ніякага
заўсёды усе усё ўсе ўсё усіх ўсіх кожны кожная кожнага надта вельмі-вельмі абсалютна адразу раптам нарэшце`);
const LEAD = set(`толькі нават менавіта вельмі зусім самы самая самае самыя надта а`);

const weights = {
  'first': 0.859, 'second': 0.451, 'last': -1.582, 'last-but-one': -0.497,
  'place': -0.093, 'place²': -0.63, 'small': -0.397, 'strong': 0.102,
  'after-not': 0.022, 'after-strong': 0.229, 'before-comma': 0.392, 'before-dash': -0.576,
  'after-comma': -0.046, 'long': -0.452, 'name': 0.415, 'number': -0.178,
  'first-small': -0.109, 'first-comma': -0.116, 'last-of-many': -0.352,
};
const NUMBER = /^(?:адзін|адна|адно|два|дзве|тры|чатыры|пяць|шэсць|сем|восем|дзевяць|дзесяць|сто|першы|першая|другі|другая|трэці|.*(?:наццаць|дзясят|дзесят|дваццаць|трыццаць|сорак|дзвесце|трыста|тысяч|мільён).*)$/u;

// The main word, a strong one, a weak one: what the stressed sound is told instead of 1.
const SIGNS = { '^': 2, '+': 3, '~': 4 };
export const withoutSigns = text => text.replace(/[\^+~]/gu, '');
export const bare = text => withoutSigns(text).replaceAll(MARK, '').toLowerCase();
export const count = text => text.split(MARK).length - 1;
export const sign = (s, at) => s.slice(0, at + 1) + '^' + s.slice(at + 1);

export function mainAccents(text, stress) {
  const out = stress.slice(), places = [];
  stress.forEach((value, i) => { if (value) places.push(i); });
  if (!/[\^+~]/u.test(text) || places.length !== count(text)) return out;
  let at = 0;
  for (const [word] of text.matchAll(/[А-Яа-яЁёІіЎўҐґ'’ʼ\u0301^+~-]+/gu)) {
    const n = count(word);
    for (let i = 0; n && i < word.length; i++) {
      if (SIGNS[word[i]]) out[places[at + Math.max(0, count(word.slice(0, i)) - 1)]] = SIGNS[word[i]];
    }
    at += n;
  }
  return out;
}

export function words(s, pattern = WORD) {
  return Array.from(s.matchAll(pattern), ({ 0: word, index }) => ({
    start: index, end: index + word.length, x: bare(word), capital: /^\p{Lu}/u.test(word),
    mark: word.includes(MARK) ? index + word.indexOf(MARK) : -1,
  }));
}

// Count the same words the director will mark, even inside quotes and parentheses.
// A comma after a word that means something ends the search.
const LATE = set('як калі што');
export function questionWord(s, all = words(s)) {
  let n = 0;
  for (const [k, { x, end }] of all.slice(0, 7).entries()) {
    if (WH.has(x) && n < (LATE.has(x) ? 2 : 3)) return k;
    if (OPENS.has(x)) continue;
    n++;
    if (/[,;:]/u.test(s.slice(end, all[k + 1]?.start))) break;
  }
  return -1;
}

// nucleus.ask splits compounds at hyphens.
export function rise(s) {
  const w = words(s, /[а-яёіўґ'’ʼ\u0301]+/giu);
  let stop = w.length, opening = true;
  for (let i = 1; i < w.length; i++) {
    opening &&= OPENS.has(w[i - 1].x);
    const comma = s.slice(w[i - 1].end, w[i].start).includes(',');
    if (!opening && (comma ? LINK.has(w[i].x) || LINK.has(w[i + 1]?.x) : w[i].x === 'ці')) {
      stop = i;
      break;
    }
  }
  if (stop === w.length && stop > 1 && w.at(-1).capital && s.slice(w.at(-2).end, w.at(-1).start).includes(',')) stop--;
  const stressed = word => word.mark >= 0;
  return (w.slice(0, stop).findLast(stressed) ?? w.findLast(stressed)).mark;
}

// The word that asks: a question word of its own, not one that opens a subordinate clause; after «ці» at the beginning the first stressed
// word, as living readers do, and a long question with «няўжо» falls after it; otherwise the word that rises.
export function question(s, all = words(s)) {
  const x = all.map(word => word.x), first = Math.max(0, all.findIndex(word => word.mark >= 0));
  let own = -1;
  const word = questionWord(s, all);
  if (word >= 0) {
    own = all.findIndex((q, k) => k >= word && q.mark >= 0);  // «Што зда́рылася?»: a little question word leans on the next one
    if (own < 0) own = first;
  } else if (x.slice(0, 3).includes('няўжо') && count(s) > 4) own = x.indexOf('няўжо');
  else if (x[0] === 'ці' || x[1] === 'ці' && OPENS.has(x[0])) own = first;
  return sign(s, own < 0 ? rise(s) : all[own].mark);
}

// What a word is in its sentence: the numbers that both the choice of the main word and the director weigh, in this order.
const KEYS = ['first', 'second', 'last', 'last-but-one', 'place', 'place²', 'small', 'strong', 'after-not', 'after-strong', 'before-comma', 'before-dash',
  'after-comma', 'long', 'name', 'number', 'first-small', 'first-comma', 'last-of-many'];
export function describe(s, all, { x, start, end, capital, k }, j, n) {
  const prev = all[k - 1], before = prev ? s.slice(prev.end, start) : '', after = s.slice(end, all[k + 1]?.start);
  const first = j === 0, last = j === n - 1, r = j / Math.max(n - 1, 1), comma = !last && after.includes(',');
  const small = SMALL.has(x), syllables = x.match(/[аеёіоуыэюя]/gu)?.length ?? 0;
  return [first, j === 1, last, n > 2 && j === n - 2, r, r * r, small, STRONG.has(x), prev?.x === 'не' || prev?.x === 'ні', LEAD.has(prev?.x), comma,
    !last && /[—–:;]/u.test(after), /[,—]/u.test(before), Math.min(syllables, 5) / 5, capital && k > 0, NUMBER.test(x), first && small, first && comma, last && n > 6].map(Number);
}
const score = (...word) => describe(...word).reduce((sum, value, i) => sum + value * weights[KEYS[i]], 0);

export function crc32(text) {
  let crc = -1;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

function one(s, how) {
  if (s.includes('^') || !s.includes(MARK)) return s;
  const all = words(s, WORD), on = [];
  all.forEach((word, k) => { if (word.mark >= 0) on.push({ ...word, k }); });
  if (QUESTION.test(s)) return question(s, all);
  if (how === 'none' || on.length < 2) return s;
  if (how === 'first') return sign(s, on[0].mark);

  const full = on.some(word => !SMALL.has(word.x));
  const scores = on.map((word, j) => full && SMALL.has(word.x) ? -Infinity : score(s, all, word, j, on.length));
  const best = scores.reduce((a, b) => Math.max(a, b));
  if (how !== 'living') return sign(s, on[scores.indexOf(best)].mark);

  const r = crc32(bare(s)) / 2 ** 32;
  if (r < .2) return s;
  const p = scores.map(x => Math.exp(x - best)), total = p.reduce((a, b) => a + b);
  let sum = 0;
  for (const [j, value] of p.entries()) {
    sum += value / total;
    if (sum >= (r - .2) / .8) return sign(s, on[j].mark);
  }
  return sign(s, on.at(-1).mark);
}

export function emphasize(marked, how = 'likely') {
  return marked.split(END).map(s => one(s, how)).join('');
}
