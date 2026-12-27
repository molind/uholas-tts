// node scripts/voice/speak.mjs OUT.wav "Любы тэкст."
// node scripts/voice/speak.mjs VOICE OUT.wav "Любы тэкст." [names.txt [other.gguf]]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { encodeWav, concatFloat32 } from '../../web/wav.mjs';
import { createSpeaker } from '../../web/voice/speaker.mjs';
import { files, readNames } from './files.mjs';
import { sha256, voiceCode } from './code.mjs';
const args = process.argv.slice(2);
if (args.length === 2 && /\.wav$/i.test(args[0])) args.unshift(undefined);
if (args.length < 3 || args.length > 5) {
  console.error('node scripts/voice/speak.mjs [uholas] OUT.wav "Тэкст для агучвання"');
  process.exit(1);
}
const [name, out, text, list, model] = args, start = performance.now();
const voice = model ? readFileSync(model) : files.voice;
const speaker = await createSpeaker({ ...files, voice, names: list && readNames(list) });
if (name !== undefined && !speaker.voices.includes(name)) {
  console.error(`Невядомы голас «${name}». Даступныя галасы — ${speaker.voices.join(', ')}.`);
  process.exit(1);
}
const code = voiceCode(sha256(voice), name ?? speaker.voices[0]);
const loaded = performance.now(), sounds = [], silence = ms => new Float32Array(Math.round(speaker.sampleRate * ms / 1000));
let first = 0, pause = 0;
for (const part of speaker.speak(text, { voice: name })) {
  first ||= performance.now();
  if (sounds.length) sounds.push(silence(pause));
  sounds.push(part.audio);
  pause = part.pause;
  console.log(part.marked);
}
if (!sounds.length) throw new Error('У тэксце няма чаго чытаць.');
const end = performance.now(), all = concatFloat32(sounds), rate = speaker.sampleRate;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(encodeWav(all, rate)));
console.log(`${name ?? speaker.voices[0]} ${code} · load ${Math.round(loaded - start)} ms, first sound after ${Math.round(first - loaded)} ms, all in ${Math.round(end - loaded)} ms for ${(all.length / rate).toFixed(1)} s of sound`);
