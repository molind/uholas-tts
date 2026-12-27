import { phonemizeIPA } from './belg2p.mjs';
import resources from './resources.json' with { type: 'json' };
import normalization from './normalization.json' with { type: 'json' };
import { normalizeNumbers } from './number-words.js';
import { PhonemeEncoder, splitSentences, splitShorter } from './phoneme-encoder.js';

// Keep BelG2P's phonetic rules. Avoid loading the full grammar and stress tables on a phone.
globalThis.belg2pResources = resources;
globalThis.belg2pGrammar = {};

const words = `
пра́з адзі́н два́ тры́ чаты́ры пя́ць шэ́сць се́м во́сем дзе́вяць ну́ль
дзе́сяць адзіна́ццаць двана́ццаць трына́ццаць чатырна́ццаць пятна́ццаць шасна́ццаць
сямна́ццаць васямна́ццаць дзевятна́ццаць два́ццаць тры́ццаць со́рак пяцьдзяся́т
шэсцьдзяся́т се́мдзесят во́семдзесят дзевяно́ста сто́ дзве́сце тры́ста чаты́рыста
пяцьсо́т шэсцьсо́т семсо́т восемсо́т дзевяцьсо́т адна́ дзве́ ты́сяча ты́сячы ты́сяч
ме́тр ме́тры ме́траў кіламе́тр кіламе́тры кіламе́траў паўтара́ кіламе́тра
павярні́це напра́ва нале́ва развярні́цеся крыху́ рэ́зка звярні́це
ру́х ру́ху ру́хайцеся праця́гвайце е́дзьце ідзі́це про́ста пра́ма дале́й
на́ скрыжава́нні кольцы́ кругавы́м вы́берыце зʼе́зд зʼе́дзьце вы́езд
пе́ршы другі́ трэ́ці чацвё́рты пя́ты шо́сты ле́вага пра́вага бо́ку
трыма́йцеся паласы́ ле́вай пра́вай займі́це паласу́ по́тым па́сля напе́радзе
маршру́т зме́нены пералі́чаны пракла́дзены вы́ прыбылі́ ме́сца прызначэ́ння
да́ па́ пло́шчы свабо́ды праспе́кт незале́жнасці ву́ліца ву́ліцу ву́ліцы
я́нкі купа́лы максі́ма багдано́віча мі́нск мі́нску белару́сь белару́сі
до́бры дзе́нь дзя́куй віта́ю я́ размаўля́ю па-белару́ску белару́скую мо́ву
я́к ва́ш любі́мы ве́рш гучы́ць прывіта́нне гаво́рыць вялі́кі ро́дная мо́ва
бе́з вады́ у́ таку́ю спё́ку сапра́ўдная а́ для́ хле́ба патрэ́бная жы́тняя
яшчэ́ світа́нку мы́ вы́йшлі ха́ты на́д нё́манам стая́ў густы́ тума́н ра́птам
друго́га бе́рага пачу́ўся знаё́мы го́лас дзе́ та́к до́ўга хадзі́лі
кні́гі выла́зяць сталы́ кана́пы зьбіра́юцца збіра́юцца невялі́кія гру́ды во́кнамі
`;
const accents = new Map(words.trim().split(/\s+/).map(w => [w.replaceAll('\u0301', ''), w]));
const letter = /[а-яіўёґʼ\u0301-]+/giu;

function accent(word) {
  if (word.includes('\u0301')) return word;
  const known = accents.get(word.toLowerCase());
  if (known) {
    const position = known.indexOf('\u0301');
    return word.slice(0, position) + '\u0301' + word.slice(position);
  }
  if (word.includes('-')) return word.split('-').map(accent).join('-');
  if ((word.match(/[оё]/giu) ?? []).length === 1) return word.replace(/[оё]/iu, '$&\u0301');
  if ((word.match(/[аеіуыэюя]/giu) ?? []).length === 1) return word.replace(/[аеіуыэюя]/iu, '$&\u0301');
  return word;
}

function measure(amount, unit) {
  const n = amount % 100;
  const ending = n >= 11 && n <= 14 ? 'аў' : n % 10 === 1 ? '' : [2, 3, 4].includes(n % 10) ? 'ы' : 'аў';
  return amount + ' ' + unit + ending;
}

function expandDistance(_, digits, fraction = '', unit) {
  const whole = Number(digits.replace(/\s/gu, ''));
  const km = unit.toLowerCase() === 'км';
  if ((fraction && !km) || fraction.length > 3 || whole > 999999) {
    throw new Error('Запішыце адлегласць словамі або цэлым лікам метраў.');
  }
  const meters = km ? whole * 1000 + Number(fraction.padEnd(3, '0')) : whole;
  if (meters === 1500) return 'паўтара кіламетра';
  if (meters < 1000) return measure(meters, 'метр');
  const tail = meters % 1000;
  return measure(Math.floor(meters / 1000), 'кіламетр') + (tail ? ' ' + measure(tail, 'метр') : '');
}

export function prepare(text) {
  const plain = text.normalize('NFC').replaceAll('´', '\u0301')
    .replace(/(?<=[а-яёўіґ\u0301])['’‘](?=[а-яёўіґ])/giu, 'ʼ')
    .replace(/(\d+(?:[ \u00a0\u202f]\d{3})*)(?:[.,](\d+))?\s*(к?м)(?![\p{L}\p{N}])/giu, expandDistance);
  const normalized = Array.from(normalizeNumbers(plain), c => normalization[c] ?? c).join('');
  return normalized.replace(/\s+/gu, ' ').trim().replace(letter, accent);
}

export function* encodeText(engine, text, speed = 1) {
  const encoder = new PhonemeEncoder({ symbols: engine.symbols });
  function* encode(sentence) {
    const part = encoder.encode(phonemizeIPA(sentence));
    if (!part.hasPronounceable) return;
    if (part.ids.length > Math.min(encoder.maxTokens, 150 * speed)) {
      const smaller = splitShorter(sentence);
      if (!smaller.length) throw new Error('Занадта доўгае слова.');
      for (const piece of smaller) yield* encode(piece);
      return;
    }
    yield { ids: Array.from(part.ids, Number), stress: Array.from(part.stress, Number) };
  }
  for (const sentence of splitSentences(prepare(text))) yield* encode(sentence);
}
