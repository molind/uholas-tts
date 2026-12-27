// Any Belarusian text in, sound out: everything the page needs in one place.
//
// const speaker = await createSpeaker({ voice, words, gender, stress, grammar, names })   the files of the voice and of the language, as
//                                                                                         bytes; names and longest go to the frontend
// for (const { marked, audio, pause } of speaker.speak(text, { voice: speaker.voices[0], speed: 1 })) …   sentence by sentence
import { TinyVoca, readGGUF } from './tiny-voca.mjs';
import { withStops } from './stops.mjs';
import { balance, finalPair, firstRise, phraseBreaks, readingPitch, READING_LIFT, shorten, tagRise } from './prosody.mjs';
import { createFrontend } from '../language/frontend.mjs';
import { loadGender, loadWords } from '../language/words.mjs';
import { loadStress } from '../language/stress.mjs';

// One's own bytes: a Buffer of Node may be a window into a larger one.
const own = bytes => ArrayBuffer.isView(bytes) ? new Uint8Array(bytes).buffer : bytes;

export async function createSpeaker({ voice, words, gender, stress, grammar, ...options }) {
  const model = new TinyVoca(readGGUF(own(voice)));
  const frontend = await createFrontend({ words: loadWords(own(words)), gender: loadGender(own(gender)), context: loadStress(own(stress), own(grammar)), symbols: model.symbols, accents: model.config.main_accent ?? null, ...options });

  // The voice begins and ends with some silence of its own, longer or shorter. A little of it stays, more at the end, where the
  // last sound dies away; the pause takes that into account.
  const LEAD = 20, TAIL = 80;  // milliseconds
  function trimmed(audio, loudest) {
    const quiet = loudest * 0.01, samples = ms => Math.round(model.config.sample_rate * ms / 1000);
    let from = 0, to = audio.length;
    while (from < to && Math.abs(audio[from]) < quiet) from++;
    while (to > from && Math.abs(audio[to - 1]) < quiet) to--;
    return audio.slice(Math.max(0, from - samples(LEAD)), Math.min(audio.length, to + samples(TAIL)));
  }

  // Slow, with all its rests, a sentence may outgrow the frames a voice can hold: then it is said in two.
  function* voiced(parts, options) {
    for (const part of parts) {
      const pair = part.style && finalPair(part, model);
      const plan = (...given) => {
        const frames = part.style ? [...given[3]] : withStops(...given);
        if (pair) shorten(pair, frames, options.speed);
        for (const k of part.hold) frames[k] = Math.max(frames[k], Math.round(20 / options.speed));
        if (part.style) phraseBreaks(part.symbols, given[1], frames, options.speed);
        if (options.pauseScale !== 1) {
          for (let i = 1; i < frames.length - 1; i++) {
            if (frames[i] && ',—:;…'.includes(part.symbols[i])) frames[i] = Math.max(1, Math.round(frames[i] * options.pauseScale));
          }
        }
        return frames;
      };
      const pitchShift = (part.style ? READING_LIFT : 0) + options.pitchShift;
      const planPitch = part.style || options.adjustPitch ? (pitch, frames) => {
        if (part.style) readingPitch(pitch, frames, part, model, options.speed);
        options.adjustPitch?.(pitch, frames, part, model, options.speed);
        if (part.tagVowel >= 0) tagRise(pitch, frames, part.tagVowel);
      } : null;
      let result;
      try {
        const voice = part.style ? `${options.voice}-${part.style}` : options.voice;
        result = model.synthesize(part.ids, part.stress, { ...options, voice, plan, planPitch, pitchShift });
      } catch (error) {
        if (!(error instanceof RangeError) || part.ids.length < 20) throw error;
      }
      if (!result) {
        yield* voiced(part.halves(), options);
        continue;
      }
      if (pair) balance(pair, result.durations, result.audio, model.config.hop);
      yield [part, result.audio];
    }
  }

  // The styles of a voice are voices of the model; the page shows their common name.
  const directed = model.config.main_accent === 'director';
  const voices = directed ? [...new Set(model.voices.map(name => name.slice(0, name.lastIndexOf('-'))))] : model.voices;
  // A custom editor replaces firstRise. Pass null to skip that correction in comparisons.
  function* speak(text, { voice = voices[0], speed = 1, pauseScale = 1, pitchShift = 0, pitchRange = 1, vowelNoiseDb = 0,
    adjustPitch = directed ? firstRise : null } = {}) {
    const options = { voice, speed, pauseScale, pitchShift, pitchRange, vowelNoiseDb, adjustPitch };
    for (const [part, audio] of voiced(frontend.encode(text), options)) {
      let peak = 0;
      for (const x of audio) peak = Math.max(peak, Math.abs(x));
      if (peak > 1) for (let i = 0; i < audio.length; i++) audio[i] /= peak;
      yield { marked: part.marked, audio: trimmed(audio, Math.min(peak, 1)), pause: Math.max(0, part.pause * pauseScale / speed - LEAD - TAIL) };
    }
  }
  return { sampleRate: model.config.sample_rate, voices, symbols: model.symbols, frontend, speak };
}
