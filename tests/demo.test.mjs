// The public GGUF and its sentence director, with both default and explicit voice selection.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mock } from 'node:test';
import { examples, initialText } from '../web/voice/examples.mjs';
import { concatFloat32, encodeWav } from '../web/wav.mjs';
import { createSpeaker } from '../web/voice/speaker.mjs';
import { readGGUF, TinyVoca } from '../web/voice/tiny-voca.mjs';
import { balance, finalPair, phraseBreaks, readingPitch, READING_LIFT, shorten } from '../web/voice/prosody.mjs';
import { files } from '../scripts/voice/files.mjs';
import { sha256, voiceCode } from '../scripts/voice/code.mjs';
import { notices } from '../scripts/voice/notices.mjs';

const speaker = await createSpeaker(files);
assert.equal(speaker.sampleRate, 24000);
assert.deepEqual(speaker.voices, ['uholas']);
// Several candidates have the same GGUF name and shape. This is the selected «Размоўны».
const digest = sha256(files.voice);
assert.equal(digest, '19ec002515702fd624662704af05448f02aa35a772440fdf3e0188b3da0710b6');
const code = voiceCode(digest, speaker.voices[0]);
assert.equal(code, '19EC0');
const gguf = readGGUF(new Uint8Array(files.voice).buffer);
assert.equal(gguf.meta['general.name'], 'uholas');
const { model } = JSON.parse(new TextDecoder().decode(gguf.files['config.json']));
assert.equal(model.channels, 192);
assert.deepEqual(model.speakers, ['slow', 'even', 'fast'].flatMap(pace => ['low', 'mid', 'high'].map(level => 'uholas-' + pace + level)));
const index = readFileSync(new URL('../web/voice/index.html', import.meta.url), 'utf8');
assert.deepEqual([...index.matchAll(/data-example="(\w+)"/g)].map(m => m[1]), Object.keys(examples));
assert.ok(index.includes(`<title>Уголас · Размоўны ${code}</title>`));
assert.ok(index.includes(`«Размоўны» <code>${code}</code>`));
assert.ok(index.includes(`download="uholas-${code}.wav"`));
assert.match(index, /Уго́лас/);
assert.equal(initialText, examples.scene);
for (const part of ['Evgen Bodunov', 'BelVoice', 'GNU GENERAL PUBLIC LICENSE', 'GNU LESSER GENERAL PUBLIC LICENSE', 'Apache License', 'CC BY-SA 4.0']) {
  assert.ok(notices.includes(part), part);
}

for (const [name, text] of Object.entries(examples)) {
  const spoken = [...speaker.speak(text)];
  assert.ok(spoken.length, name);
  for (const { audio, marked, pause } of spoken) {
    assert.ok(marked && Number.isFinite(pause) && pause >= 0);
    assert.ok(audio.every(x => Number.isFinite(x) && Math.abs(x) <= 1) && audio.some(x => Math.abs(x) > 0.01), marked);
  }
  if (name === 'stress') {
    assert.ok(!text.includes('\u0301'));
    const marks = spoken.map(p => p.marked).join(' ');
    assert.match(marks, /Уго́лас/);
    assert.match(marks, /Дзе мае́ ключы́\? Хто́ ма́е запасны́ клю́ч\?/);
    const manual = [...speaker.speak(text.replace('мае ключы', 'мае́ ключы').replace('мае запасны', 'ма́е запасны'), { voice: 'uholas' })];
    assert.deepEqual(spoken.map(p => p.audio), manual.map(p => p.audio));
  }
  if (text === initialText && !existsSync(new URL('../release/', import.meta.url))) {
    const wav = readFileSync(new URL('../samples/uholas.wav', import.meta.url));
    const pieces = spoken.flatMap(({ audio, pause }, i) => i + 1 === spoken.length
      ? [audio] : [audio, new Float32Array(Math.round(speaker.sampleRate * pause / 1000))]);
    const expected = Buffer.from(encodeWav(concatFloat32(pieces), speaker.sampleRate));
    assert.equal(wav.length, expected.length);
    assert.deepEqual(wav.subarray(0, 44), expected.subarray(0, 44));
    // Allow small floating-point differences between the packaging and playback machines.
    let power = 0, error = 0;
    for (let i = 44; i < expected.length; i += 2) {
      const sample = expected.readInt16LE(i);
      power += sample ** 2;
      error += (wav.readInt16LE(i) - sample) ** 2;
    }
    assert.ok(10 * Math.log10(power / error) > 45, 'The release sample must be the initial reading from this model');
  }
  console.log(name, spoken.length, 'parts');
}

// Keep lexical marks and the performance separate, including the two readings of «мае».
const parts = text => [...speaker.frontend.encode(text)];
const accents = text => parts(text)[0].stress.filter(Boolean);
const [keys, spare] = parts('Дзе мае ключы? Хто мае запасны ключ?');
assert.equal(keys.marked, 'Дзе мае́ ключы́?');
assert.equal(spare.marked, 'Хто́ ма́е запасны́ клю́ч?');
assert.deepEqual(keys.stress.filter(Boolean), [2, 4, 3]);
assert.deepEqual(keys.stress, parts('Дзе́ мае́ ключы́?')[0].stress);
for (const text of ['(Дзе мае ключы?)', '“Дзе мае ключы?”', '„Дзе мае ключы?“']) {
  assert.deepEqual(accents(text), [2, 4, 3], text);
}
assert.deepEqual(accents('А дзе ж твае лісты?'), [2, 4, 3]);
assert.deepEqual(accents('Чуеш?'), [2]);
assert.deepEqual(accents('Чуеш.'), [1]);
assert.deepEqual(accents('«Пачнём?»'), [2]);
assert.deepEqual(accents('(Пачнём?)'), [2]);
assert.deepEqual(accents('Як справы?'), [2, 3]);
assert.deepEqual(accents('Дзе?'), [2]);
assert.deepEqual(accents('Так?'), [2]);
assert.deepEqual(accents('Так.'), []);
assert.deepEqual(accents('«Не?»'), [2]);
assert.deepEqual(accents('Ну?'), [2]);
assert.deepEqual(accents('Ідзём, так?'), [2, 2]);
assert.deepEqual(accents('Ідзём, та́к?'), [2, 2]);
assert.deepEqual(accents('Ты мяне чуеш, так?'), [1, 1, 2, 2]);
assert.deepEqual(accents('Гэта твае ключы — так?'), [1, 1, 2, 2]);
assert.deepEqual(accents('«Пачнём, так?»'), [2, 2]);
assert.deepEqual(accents('Я, здаецца, не памыліўся, так?'), [1, 1, 2, 2]);
assert.deepEqual(accents('Ідзём, ці не?'), [1, 2]);
assert.deepEqual(accents('Ідзём, ці не так?'), [2, 2]);
assert.deepEqual(accents('Ці не так?'), [2]);
assert.deepEqual(accents('А так?'), [2]);
assert.deepEqual(accents('Так, так?'), [2, 2]);
assert.deepEqual(accents('Вось тут, так?'), [2, 2]);
assert.deepEqual(parts('Тут жа?')[0].stress, parts('Ту́т жа?')[0].stress);
assert.deepEqual(accents('Дзе мае ключы, так?'), [2, 4, 3, 2]);
assert.match(parts('Я не пераблыта́ла, та́к?')[0].marked, /пераблыта́ла, та́к\?/);
assert.deepEqual(accents('Ты зрабіў так?'), [1, 2]);
assert.deepEqual(accents('Хто так?'), [2]);
assert.deepEqual(accents('Чаму так?'), [2]);
const [confirmation] = parts('Я нічога не пераблытала, так?');
assert.deepEqual(confirmation.stress.filter(Boolean), [1, 1, 2, 2]);
assert.match(confirmation.marked, /пераблы́тала, так\?/);
assert.deepEqual(confirmation.hold, [confirmation.symbols.indexOf(',')]);
const separate = parts('Я нічога не пераблытала? так?');
assert.deepEqual(separate.map(p => p.stress.filter(Boolean)), [[1, 1, 2], [2]]);
const [line, aside] = parts('— Ідзём, так? — спытаў ён.');
assert.deepEqual(line.stress.filter(Boolean), [2, 2]);
assert.match(aside.marked, /спыта́ў/);
const [verse] = parts('Ужо хутка,\nа мы паспеем,\nтак?');
assert.deepEqual(verse.hold, [verse.symbols.indexOf(','), verse.symbols.lastIndexOf(',')]);
assert.deepEqual(parts('Я, можа, прыйду — так?')[0].hold, []);

// Observe the production speaker, including pauses and pitch shaping. Input accents alone cannot
// establish that «так?» rises. In the short version, the unassisted model used to end nearly flat.
const trace = mock.method(TinyVoca.prototype, 'synthesize').mock;
try {
  for (const [text, speed] of [['Я нічога не пераблытала, так?', 1], ['Ты мяне чуеш, так?', 1], ['Ідзём, так?', 1],
    ['Пачнём, так?', 0.75], ['Зноў, так?', 1.5], ['Так?', 1]]) {
    const [part] = parts(text);
    const [reading] = speaker.speak(text, { speed });
    const { f0, durations } = trace.calls.at(-1).result;
    const at = part.tagVowel;
    assert.equal(part.symbols[at], 'a');
    assert.ok(reading.audio.every(Number.isFinite));
    const rise = k => {
      const start = durations.slice(0, k).reduce((a, b) => a + b, 0);
      return 12 * Math.log2(f0[start + durations[k] - 1] / f0[start]);
    };
    assert.ok(rise(at) > 1, text);
    if (text.startsWith('Я нічога')) assert.ok(rise(part.stress.indexOf(2)) > 0, text);
    if (text.startsWith('Ты мяне')) assert.ok(rise(part.stress.indexOf(2)) > 1, text);
  }
  for (const text of ['Чаму так?', 'Ты зрабіў так?', 'Ідзём, так.', 'Так, я слухаю.']) {
    assert.equal(parts(text)[0].tagVowel, -1, text);
  }
} finally {
  trace.restore();
}

assert.deepEqual(accents('Хто дапаможа?'), [2, 3]);
assert.deepEqual(accents('Хто-небудзь дапаможа?'), [1, 2]);
assert.deepEqual(accents('Ты каго-небудзь бачыў?'), [1, 1, 1, 2]);
assert.equal(parts('Ты ведаеш, дзе яна?')[0].stress.filter(Boolean).length, 3);
const pauses = parts('Цішэй. Адсюль ужо відаць мора. Чуеш? А вось і мы… Спынімся.').map(p => p.pause);
assert.ok(pauses.every((ms, i) => !i || ms > pauses[i - 1]));

const phones = {
  isPause: speaker.symbols.map(x => ['<sp>', '<bos>', '<eos>', '?', '.'].includes(x)),
  isVowel: speaker.symbols.map(x => ['a', 'ɛ', 'i', 'ɔ', 'u', 'ɨ'].includes(x)),
};

// Brief pitch changes stay audible without lifting an already high pitch accent.
// The pitch estimated during silence cannot affect the two sounding regions.
for (const speed of [0.25, 1, 4]) {
  const semitone = Math.LN2 / 12;
  const symbols = ['a', '<sp>', 'a'], ids = symbols.map(s => speaker.symbols.indexOf(s));
  const n = Math.round(20 / speed), frames = [n, n, n];
  const curve = silence => {
    const p = new Float32Array(3 * n);
    p[1] = semitone;
    p.fill(silence, n, 2 * n);
    p[3 * n - 1] = 9 * semitone;
    readingPitch(p, frames, { ids, symbols }, phones, speed);
    return p;
  };
  const a = curve(0), b = curve(1);
  assert.ok(a.every(Number.isFinite));
  assert.deepEqual(a.slice(0, n), b.slice(0, n));
  assert.deepEqual(a.slice(2 * n), b.slice(2 * n));
  assert.ok(a[1] - a[0] > semitone);
  assert.ok(a.at(-1) + READING_LIFT <= 9 * semitone + 1e-6);
  const quiet = Float32Array.of(0, 0);
  readingPitch(quiet, [2], { ids: [ids[1]], symbols: ['<sp>'] }, phones, speed);
  assert.deepEqual(quiet, Float32Array.of(0, 0));
}
const pair = finalPair(keys, phones);
assert.equal(keys.symbols[pair.weak], 'u');
assert.equal(keys.symbols[pair.tonic], 'ɨ');
assert.equal(finalPair(parts('Дзе мае клю́чы?')[0], phones), null);
assert.equal(finalPair(parts('Гэта твае ключы?')[0], phones), null);
assert.equal(finalPair(spare, phones), null);
for (const speed of [0.25, 0.75, 1, 1.5, 4]) {
  const frames = keys.ids.map(() => 1);
  frames[pair.weak] = Math.round(11 / speed);
  frames[pair.tonic] = Math.round(17 / speed);
  shorten(pair, frames, speed);
  assert.ok(frames[pair.weak] >= 1 && frames[pair.weak] * speed <= 9);
  assert.equal(frames[pair.tonic], Math.round(17 / speed));
  const [utterance] = speaker.speak(keys.marked, { speed });
  assert.ok(utterance.audio.every(v => Number.isFinite(v) && Math.abs(v) <= 1));
}
const testPair = { weak: 0, tonic: 2, weight: 1 };
const levels = new Float32Array(24).fill(.5).fill(.25, 12);
balance(testPair, [8, 4, 12], levels, 1);
assert.ok(levels[4] < .5 && levels[18] > .25);
const even = levels.fill(.25);
balance(testPair, [8, 4, 12], even, 1);
assert.ok(even.every(v => v === .25));

// A long clause can breathe at a written boundary. Lists, individual words, and held pauses stay intact.
for (const speed of [0.25, 1, 4]) {
  const marks = ['a', ',', 'i', ';', 'u'];
  const run = original => {
    const lengths = original.map(x => x / speed);
    phraseBreaks(marks, [0, 0.1, 0, 0.9, 0], lengths, speed);
    return lengths.map(x => x * speed);
  };
  assert.deepEqual(run([60, 0, 60, 0, 60]), [60, 0, 60, 0, 60]);
  assert.deepEqual(run([560, 0, 40, 0, 40]), [560, 0, 40, 0, 40]);
  assert.deepEqual(run([240, 40, 200, 0, 120]), [240, 40, 200, 0, 120]);
  const long = run([220, 0, 140, 0, 240]);
  assert.equal(long[1], 0);
  assert.ok(long[3] >= 28 && long[3] <= 34);
  assert.ok(run([250, 20, 200, 0, 80])[1] > 20);
}
