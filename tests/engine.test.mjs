// The engine of the new voice: with its WebAssembly kernel and without it, against the engine it comes from (web/compact/tiny-voca.mjs, which
// knows no plan of pauses).
import assert from 'node:assert/strict';
import * as original from '../web/compact/tiny-voca.mjs';
import { TinyVoca, readGGUF, gaussianNoise } from '../web/voice/tiny-voca.mjs';
import { sentences, voiceFile, passage, fit } from './voice/sentences.mjs';

const file = voiceFile(), reference = new original.TinyVoca(original.readGGUF(file));
const parts = await sentences(reference.symbols, [
  'Так!',
  'Ты дзе?',
  'Добры дзень!',
  'Хто-небудзь дапаможа?',
  'Праз 200 м павярніце налева.',
  'Сонца ўзышло — пара ў дарогу.',
  'А над хатай месяц ясны\nлічыць зоркі да відна.',
  'Калі пачаўся дождж, мы схаваліся пад старой яблыняй у садзе.',
  'Ён спыніўся каля веснічак, зняў з пляча цяжкую торбу і толькі тады заўважыў, што ў хаце ўжо гарыць святло.',
  passage,
]);

const parsed = readGGUF(file), tensor = parsed.tensors['model/frame_position.weight'];
assert.equal(tensor.data, tensor.data);
const wasm = globalThis.WebAssembly;
let fallback;
try {
  globalThis.WebAssembly = undefined;
  fallback = new TinyVoca(readGGUF(file));
} finally {
  globalThis.WebAssembly = wasm;
}
const fast = new TinyVoca(parsed);
assert.ok(fast.kernel, 'SIMD required for the comparison');
assert.equal(fallback.kernel, null);
assert.deepEqual(fast.voices, reference.voices);
assert.deepEqual(fast.symbols, reference.symbols);
assert.deepEqual(gaussianNoise(13, 73), original.gaussianNoise(13, 73));

let largest = 0, nearest = Infinity, comparisons = 0, mismatches = 0;
function compare(part, options) {
  const run = m => m.synthesize(part.ids, part.stress, options);
  const expected = run(options.plan || options.planPitch ? fallback : reference), got = run(fast);
  for (const [mode, result] of [['SIMD', got], ['JS', run(fallback)]]) {
    const label = [mode, part.marked, options.voice ?? 0, options.speed ?? 1, !!options.plan].join(' ');
    const before = mismatches;
    assert.equal(result.durations.length, part.ids.length, label);
    for (let i = 0; i < part.ids.length; i++) {
      if (result.durations[i] === expected.durations[i]) continue;
      console.error(label, 'token', i, reference.symbols[part.ids[i]], 'frames', result.durations[i], 'expected', expected.durations[i]);
      mismatches++;
    }
    if (mismatches !== before) continue;  // sample positions no longer line up
    result.f0.forEach((f, i) => assert.ok(Math.abs(f - expected.f0[i]) < 0.001, `${label} pitch ${f} for ${expected.f0[i]}`));
    assert.equal(result.audio.length, expected.audio.length, label);
    if (mode === 'JS') { assert.deepEqual(result.f0, expected.f0, label); assert.deepEqual(result.audio, expected.audio, label); }
    else {
      // Only phase: the pitch moves by less than 0.001 cents, and over half a minute of one sentence that adds up.
      let diff = 0, error = 0, sound = 0;
      for (let i = 0; i < result.audio.length; i++) {
        const d = result.audio[i] - expected.audio[i];
        diff = Math.max(diff, Math.abs(d));
        error += d * d;
        sound += expected.audio[i] ** 2;
      }
      const below = 10 * Math.log10(sound / error);
      assert.ok(below > 45, `${label}: the difference is only ${below.toFixed(1)} dB below the sound`);
      largest = Math.max(largest, diff);
      nearest = Math.min(nearest, below);
    }
    comparisons++;
  }
  return got;
}

const memory = fast.kernel.memory, loaded = memory.buffer.byteLength;
const short = parts[0], long = parts.at(-1), options = { seed: 351, voice: 1, pitchShift: 0.1, pitchRange: 0.8 };
const first = compare(short, options), snapshot = structuredClone(first), small = memory.buffer.byteLength;
assert.ok(first.audio.buffer !== memory.buffer && first.f0.buffer !== memory.buffer);
compare(long, { seed: 73, plan: fit(long.plan, 3000) });
const peak = memory.buffer;
assert.ok(peak.byteLength > small);
assert.deepEqual(compare(short, options), snapshot);
assert.deepEqual(first, snapshot);
assert.equal(memory.buffer, peak);
compare(short, { ...options, noise: gaussianNoise(first.audio.length, 89) });
compare(short, { seed: 35, plan: fit(short.plan, 1) });
const raised = compare(short, { ...options, planPitch(pitch, durations) {
  assert.equal(pitch.length, durations.reduce((sum, n) => sum + n, 0));
  for (let i = 0; i < pitch.length; i++) pitch[i] += Math.LN2 / 12;
} });
assert.deepEqual(raised.durations, first.durations);
assert.ok(raised.f0.some((p, i) => Math.abs(p / first.f0[i] - 2 ** (1 / 12)) < 1e-5));
assert.notDeepEqual(raised.audio, first.audio);
assert.deepEqual(first, snapshot);
console.log('short / 3000 frames / short, wasm bytes', { loaded, small, peak: peak.byteLength });

for (const part of parts) {
  for (const voice of reference.voices) for (const speed of [0.75, 1, 1.5]) for (const plan of [null, part.plan]) {
    compare(part, { voice, speed, plan, seed: 12345 });
  }
  console.log(part.ids.length, 'tokens, max error', largest, 'duration mismatches so far', mismatches);
}
assert.equal(memory.buffer, peak);
globalThis.gc?.();
const { arrayBuffers, rss } = process.memoryUsage();
console.log({ comparisons, mismatches, largest, 'dB below the sound': nearest, wasm: memory.buffer.byteLength, arrayBuffers, rss });
assert.equal(mismatches, 0, 'different symbol durations');
