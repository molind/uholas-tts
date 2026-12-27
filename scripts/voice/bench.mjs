// How fast is the engine beside the one it comes from, and what takes the time:
// node --expose-gc --v8-pool-size=1 --wasm-num-compilation-tasks=1 --single-threaded-gc scripts/voice/bench.mjs
import { Session } from 'node:inspector/promises';
import { setImmediate } from 'node:timers/promises';
import * as original from '../../web/compact/tiny-voca.mjs';
import { sentences, voiceFile, passage, fit } from '../../tests/voice/sentences.mjs';

const reference = new original.TinyVoca(original.readGGUF(voiceFile()));
const parts = await sentences(reference.symbols, [
  'Калі пачаўся дождж, мы схаваліся пад старой яблыняй у садзе.',
  'Калі яны спусціліся да ракі, сонца ўжо схавалася за лесам, і на другім беразе адно за адным пачалі запальвацца вокны ў хатах.',
  passage,
]);
// Node's arrayBuffers excludes wasm. Take the baseline with the frontend
// and reference already loaded, before the accelerated engine's tables.
async function buffers() {
  await setImmediate();
  globalThis.gc?.();
  return process.memoryUsage().arrayBuffers;
}
const before = await buffers(), fast = await import('../../web/voice/tiny-voca.mjs');
const load = () => new fast.TinyVoca(fast.readGGUF(voiceFile()));
const model = load();
if (!model.kernel) throw new Error('SIMD unavailable');
const { memory } = model.kernel, loaded = memory.buffer.byteLength;
const say = (m, { ids, stress, plan }) => m.synthesize(ids, stress, { plan, seed: 12345 });
const mib = bytes => (bytes / 1048576).toFixed(2);

async function footprint(seconds) {
  const part = parts.at(-1), c = model.config, frames = Math.round(seconds * c.sample_rate / c.hop);
  const { audio } = say(model, { ...part, plan: fit(part.plan, frames) });
  const wasm = memory.buffer.byteLength, js = await buffers() - before;
  console.log(`${seconds} s, ${frames} frames: ${mib(wasm)} MiB wasm (${mib(loaded)} loaded + ${mib(wasm - loaded)} scratch),`,
    `${mib(audio.byteLength)} MiB audio`, globalThis.gc ? `— ${mib(wasm + js)} MiB with retained JS buffers including audio` : '');
}

// A separate sampling pass gives exclusive shares, including calls nested
// inside attention and the filters. Leave the profiler off for timings.
// V8 sometimes charges wasm samples to the entry wrapper. Identify it by
// the signature in kernel.c. Both matrix products share an entry wrapper.
const wrappers = {
  'js-to-wasm:iiiiiiii:': 'multiply wrapper',
  'js-to-wasm:iiii:': 'fft',
  'js-to-wasm:iiiiii:': 'depthwise',
  'js-to-wasm:iiiif:': 'softmax',
  'js-to-wasm:iiiid:': 'softmax64',
};
async function profile(name, m, part) {
  const session = new Session();
  session.connect();
  try {
    await session.post('Profiler.enable');
    await session.post('Profiler.setSamplingInterval', { interval: 200 });
    await session.post('Profiler.start');
    say(m, part);
    const { profile: { nodes } } = await session.post('Profiler.stop');
    const hits = new Map();
    let samples = 0;
    for (const { callFrame, hitCount } of nodes) {
      if (!hitCount || callFrame.functionName === '(idle)') continue;
      const fn = callFrame.functionName || '(anonymous)';
      const key = callFrame.url.startsWith('wasm:') ? 'wasm ' + (wrappers[fn] ?? fn) : fn;
      hits.set(key, (hits.get(key) || 0) + hitCount);
      samples += hitCount;
    }
    console.log(name, 'self time including wasm entry wrappers,', samples, 'samples');
    for (const [fn, n] of [...hits].sort((a, b) => b[1] - a[1])) {
      console.log((100 * n / samples).toFixed(2).padStart(6) + '%', fn);
    }
  } finally {
    session.disconnect();
  }
}

function best(m, part, spent) {
  let ms = Infinity, stages;
  for (let i = 0; i < 7; i++) {
    for (const key in spent) spent[key] = 0;
    const start = performance.now();
    say(m, part);
    const elapsed = performance.now() - start;
    if (elapsed < ms) { ms = elapsed; stages = { ...spent }; }
  }
  if (part === parts.at(-1)) {
    console.log(m === model ? 'SIMD' : 'original', 'stages including callees');
    for (const [fn, time] of Object.entries(stages)) console.log((100 * time / ms).toFixed(2).padStart(6) + '%', fn);
  }
  return ms;
}

await footprint(10);
console.log(process.version, process.arch, 'best of 7, ms and seconds per second of audio');
for (const part of parts) {
  const n = say(reference, part).audio.length;
  if (say(model, part).audio.length !== n) throw new Error('different durations');
  const js = best(reference, part, original.spent), simd = best(model, part, fast.spent), s = n / model.config.sample_rate;
  const time = ms => ms.toFixed(1) + ' ms (' + (ms / 1000 / s).toFixed(4) + ')';
  console.log(s.toFixed(3) + ' s', 'original', time(js), 'SIMD', time(simd), (js / simd).toFixed(2) + 'x');
}
await profile('original', reference, parts.at(-1));
await profile('SIMD', model, parts.at(-1));
await footprint(30);
