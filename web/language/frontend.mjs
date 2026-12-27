// Any Belarusian text -> phonemes of the small voice: numbers and abbreviations in words, the stress of every word, BelG2P with a
// patch of 8 kB in place of its grammar of 7 MB.
//
// const frontend = await createFrontend({ words, gender, context, symbols, names }); for (const part of frontend.encode(text)) voice.synthesize(part.ids, part.stress)
// words    loadWords() of words.mjs: the stress of a word from its letters
// gender   loadGender(): «дзве рукі», «два сталы»; may be left out, then endings tell it
// accents  for a voice that was taught the weight of words: 'director' (director.mjs), then every part has a style too, or a way of melody.mjs; otherwise null
// context  loadStress() of stress.mjs: words with several stresses, by their sentence; may be left out
// names    { 'Гары': 'Га́ры' } of this text, they go before everything else but the marks that stand in it
// longest  sounds and signs in one part. The voice learned from sentences of up to 116, but reads 260 as cleanly, and a whole
//          sentence sounds more alive than its pieces (10 pairs of 12, training/small-01/long_sentences.py)
// A part is a sentence, or a piece of a long one, and tells how many milliseconds of silence follow it.
import { confirmation, moods, perform } from './director.mjs';
import { WORD, count as accentCount, emphasize, mainAccents, withoutSigns } from './melody.mjs';
import { createSounds } from './sounds.mjs';
import patch from './patch.json' with { type: 'json' };
import capitals from './capitals.json' with { type: 'json' };
import resources from './resources.json' with { type: 'json' };
import { PhonemeEncoder, ensureFinished } from './phoneme-encoder.js';
import { plain } from './words.mjs';
import { normalize } from './normalize.mjs';

const MARK = '\u0301', REST = '\ue000', VOWELS = /[аеёіоуыэюя]/giu;
// A new sentence begins with a capital, a new remark with a dash and a capital.
// A direct follow-up after a question can also start in lowercase: «Не пераблытала? так?».
const END = /(?<=[.!?…]["'”“’»)\]]*)\s+(?=["'“„«([]*[А-ЯЁІЎҐ]|[—–-]\s*[А-ЯЁІЎҐ])|(?<=\?[!.…]{0,2})\s+(?=[а-яёіўґ])/u;
// The narrator after a question or a cry in quotes: a sentence of its own for a voice that asks by its melody, or the question never rises.
const REPLY = /(?<=[?!]["'”“’»)]*)\s*(?=[—–-]\s*[а-яёіўґ])/u;
// REST follows the comma at the end of a line of a poem, where the voice has to rest.
export const PAUSE = { piece: 150, verse: 300, reply: 330, line: 380, sentence: 450, paragraph: 700 };  // milliseconds of silence, the voice's own included
const SHORT = 44, HUGE = 600;  // letters: a line of a poem or a list, a sentence nobody can say
// Little words that lean on their neighbours, from BelG2P's own list, as in the training (training/small-01/g2p.mjs).
const leaning = new Set(resources['/org/alex73/fanetyka/impl/nienacisknyja.txt'].split('\n')
  .map(line => line.trim().match(/^[CEI]\/([^\s-]+(?:-[^\s]+)?)/)?.[1]).filter(Boolean));
// Compounds that do not follow the rule of hyphened().
const odd = Object.fromEntries(['калі́-нікалі́', 'даўны́м-даўно́', 'то́-та', 'ша́хер-ма́хер', 'усё́-такі', 'ўсё́-такі', 'усё́-ткі', 'ўсё́-ткі'].map(word => [word.replaceAll(MARK, ''), word]));
const count = word => word.match(VOWELS)?.length ?? 0;

const resting = text => text.split(',').slice(1).map(after => after.startsWith(REST));  // for every comma
const between = piece => piece.endsWith(REST) ? PAUSE.verse : PAUSE.piece;

// Gaps between sentences in continuous reading. Keep paragraph breaks and held lines of verse intact.
function readingPause(s, pause) {
  if (pause === PAUSE.reply) return 285;
  if (pause !== PAUSE.sentence && pause !== PAUSE.line) return pause;
  const end = s.trim().replace(/[»”“"’')\]]+$/u, '');
  if (end.endsWith('…') || end.endsWith('...')) return 535;
  if (end.endsWith('?')) return pause === PAUSE.line && /^[—–]/u.test(s) ? 490 : 450;
  if (end.endsWith('!')) return 395;
  return accentCount(end) <= 2 ? 315 : 370;
}

function accented(word, n) {
  let seen = 0;
  return word.replace(VOWELS, v => ++seen === n ? v + MARK : v);
}

// What a page or a book brings along and nobody reads: tags, soft hyphens, marks on consonants, signs of a Latin keyboard.
const BLOCK = /<\/?(?:p|br|div|li|ul|ol|h[1-6]|tr|table|blockquote|pre)\b[^<>]*>/giu;
const INLINE = /<\/?(?:a|a_href|strong|b|i|em|u|s|span|img|font|code|small|sup|sub|td|th)\b[^<>]*>/giu;
const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', lt: '<', gt: '>', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…' };
export function clean(text) {
  return text.normalize('NFC').replaceAll('´', MARK)
    .replace(BLOCK, '\n').replace(INLINE, '').replace(/&([a-z]+);/gu, (all, name) => ENTITIES[name] ?? all)
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/gu, '').replace(/[\u2010\u2011]/gu, '-')
    .replace(/(?<=[а-яёіўґ])-(?=\s+(?:і|й|ды|або|альбо|ці)\s)/giu, '')  // «аўдыё- і відэаматэрыял»
    .replace(/ъ(?![а-яё])/giu, '')
    .replace(/(?<![\p{L}\p{N}])i(?=\s+[а-яёіўґ])/gu, 'і').replace(/(^|[.!?…«—]\s*)I(?=\s+[а-яёіўґ])/gu, '$1І')
    .replace(/(?<=[а-яёіўґ\u0301])[‘’ʼ`′](?=[а-яёіўґ])/giu, "'")
    .replace(/(?<![аеёіоуыэюяaeiouy])\u0301/giu, '');
}

// Paragraphs, each with the pause after it. A line broken by the width of a page goes on in the next one; the lines of a poem or
// of a list in small letters stay apart, in one array.
function* paragraphs(text) {
  const all = text.split(/\r?\n/u).map(line => line.trim());
  for (let i = 0; i < all.length; i++) {
    if (!all[i]) continue;
    const lines = [all[i]];
    for (let next; (next = all[i + 1]) && !/[.!?…:;]["'”“’»)]*$/u.test(lines.at(-1)); i++) {
      const goes = /^[а-яёіўґ]/u.test(next), width = all[i].length;
      if (goes && /[а-яёіўґ]-$/u.test(all[i])) lines.push(lines.pop().slice(0, -1) + next);
      else if (width >= SHORT && (goes || width >= SHORT + 16)) lines.push(lines.pop() + ' ' + next);
      else if (goes) lines.push(next);
      else break;
    }
    yield [lines, all[i + 1] && lines.join().length < SHORT ? PAUSE.line : PAUSE.paragraph];
  }
}

// The place to cut a sentence that is too long: a sign or at least a space near the middle, not after a little word and not
// inside a number.
const NUMBER = /^(?:сто|дзвесце|трыста|чатырыста|сорак|дзевяноста|адзін|адна|два|дзве|тры|чатыры|восем|сем|(?:пяць|шэсць|дзевяць|дзесяць)|\S*(?:наццаць|дзясят|дзесят|дваццаць|трыццаць|сот)|тысяч\S*|мільён\S*|мільярд\S*)$/u;
function middle(text) {
  let best = 0, least = Infinity;
  const bare = text.toLowerCase().replaceAll(MARK, '');
  for (const { index } of bare.matchAll(/\s+/gu)) {
    const before = bare.slice(0, index).match(/\S+$/u)?.[0] ?? '', after = bare.slice(index).match(/\S+/u)?.[0] ?? '';
    const sign = /[;:—…\ue000]$/u.test(before) ? 0 : /,$/u.test(before) ? 0.05 : 0.3;
    const cost = Math.abs(index / bare.length - 0.5) + sign + (sign === 0.3 && before.length < 4 ? 0.3 : 0) + (NUMBER.test(before) && NUMBER.test(after) ? 0.3 : 0);
    if (index && cost < least) [best, least] = [index, cost];
  }
  if (!best) return Math.ceil(text.length / 2);
  let at = 0;  // the same place in the text with its marks
  for (let letters = 0; letters < best; at++) if (text[at] !== MARK) letters++;
  return at;
}

export async function createFrontend({ words, gender, context, symbols, names = {}, longest = 260, accents = null }) {
  const encoder = new PhonemeEncoder({ symbols });
  const sounds = await createSounds({ resources, patch, load: () => import('./belg2p.mjs') });

  // head: the capital of the first word in a sentence says nothing. alone: even a little word has a stress in «абы-я́к».
  function simple(word, head = false, alone = false) {
    if (word.includes(MARK) || !alone && leaning.has(word.toLowerCase())) return word;
    const key = /^[А-ЯЁІЎҐ]/u.test(word) && plain(word);
    return names[word] ?? accented(word, key && (capitals.always[key] || !head && word !== word.toUpperCase() && capitals.inside[key]) || words.stress(word));
  }
  // «навуко́ва-тэхні́чны», «рок-гу́рт», «Мінск-Масква́»: the last part has its stress, earlier ones when they are longer than a syllable.
  // So reads all but one in a thousand of the 90 thousand such words in GrammarDB.
  function hyphened(word, head) {
    const lower = word.toLowerCase(), parts = word.split('-').map(part => names[part] ?? part);
    if (leaning.has(lower)) return word;
    if (Object.hasOwn(odd, lower)) return [...odd[lower]].reduce(([out, at], c) => c === MARK ? [out + c, at] : [out + word[at], at + 1], ['', 0])[0];
    return parts.map((part, i) => i + 1 === parts.length ? simple(part, false, true) : count(part) < 2 || lower.startsWith('абы-') ? part : simple(part, head && !i)).join('-');
  }

  // One sentence with a mark on the stressed vowel of every word that has a stress. The networks do not see the rests.
  function mark(sentence) {
    const rests = resting(sentence), text = sentence.replaceAll(REST, ''), chosen = context ? context.mark(text, names)[0] : text;
    const marked = chosen.replace(WORD, (word, at) => {
      const head = /(?:^|[.!?…:—]["'”»)]*\s)[^\p{L}]*$/u.test(chosen.slice(Math.max(0, at - 8), at));
      return word.includes('-') ? hyphened(word, head) : simple(word, head);
    });
    let n = 0;
    return rests.includes(true) ? marked.replace(/,/g, comma => rests[n++] ? comma + REST : comma) : marked;
  }

  function spoken(marked) {
    try {
      return sounds(marked);
    } catch {  // one impossible word must not silence the sentence
      return marked.split(' ').map(word => { try { return sounds(word); } catch { return ''; } }).join(' ');
    }
  }

  // hold: places of the commas where the voice has to rest; halves: the same in two, for a voice that finds it too long.
  function* parts(marked, pause = PAUSE.sentence, most = longest, style = null) {
    const text = marked.replaceAll(REST, ''), told = accents === 'director' ? perform(text) : accents ? emphasize(text, accents) : text;
    const part = encoder.encode(spoken(withoutSigns(told)));
    if (!part.hasPronounceable) return;
    const at = part.ids.length > most && middle(marked);
    if (at && at < marked.length) {
      const first = marked.slice(0, at);
      yield* parts(first, between(first), most, style);
      yield* parts(marked.slice(at).trim(), pause, most, style);
      return;
    }
    const rests = resting(marked), tag = style && confirmation(text);
    if (rests.length && tag?.clause.endsWith(',')) rests[rests.length - 1] = true;
    const hold = part.symbols.flatMap((s, k) => s === ',' ? [k] : []).filter((_, n) => rests[n]);
    const stress = mainAccents(told, Array.from(part.stress, Number));
    yield {
      ids: Array.from(part.ids, Number), stress, symbols: part.symbols,
      tagVowel: tag?.last.x === 'так' ? stress.lastIndexOf(2) : -1,
      marked: withoutSigns(text), pause: style ? readingPause(text, pause) : pause, hold, style,
      halves: () => parts(marked, pause, Math.ceil(part.ids.length * 0.6), style),
    };
  }

  // The networks look at a whole sentence, so one without an end is cut before they do.
  function* bites(sentence) {
    if (sentence.length <= HUGE) return yield sentence;
    const at = middle(sentence);
    yield* bites(sentence.slice(0, at));
    yield* bites(sentence.slice(at).trim());
  }

  function* encode(text) {
    const mood = accents === 'director' ? moods() : () => null;
    for (const [lines, pause] of paragraphs(clean(text))) {
      const read = lines.map((line, i) => normalize(line, { gender }).trim() + (i + 1 === lines.length ? '' : REST)).join(' ')
        .replace(/([,—–-]?)\ue000/gu, (_, sign) => (sign || ',') + (sign && sign !== ',' ? '' : REST));
      // In „…?“ the closing quote is also used as an opening quote in other conventions.
      const finished = /[.!?…]“$/u.test(read) ? read : ensureFinished(read);
      const sentences = finished.replace(/\s+/gu, ' ').trim().split(END);
      for (const [i, sentence] of sentences.entries()) {
        const all = [...bites(sentence)];
        for (const [k, bite] of all.entries()) {
          const after = k + 1 < all.length ? between(bite) : i + 1 < sentences.length ? PAUSE.sentence : pause;
          const marked = mark(bite), pieces = accents ? marked.split(REPLY) : [marked];
          for (const [n, piece] of pieces.entries()) yield* parts(piece, n + 1 < pieces.length ? PAUSE.reply : after, longest, mood(piece));
        }
      }
    }
  }
  return { mark, encode, parts };
}
