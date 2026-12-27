import { createSpeaker } from './speaker.mjs';

const files = { voice: 'voice.gguf', words: '../language/words.bin', gender: '../language/gender.bin', stress: '../language/stress.bin', grammar: '../language/stress.json' };
let speaker;

async function load() {
  let got = 0;
  const out = {};
  await Promise.all(Object.entries(files).map(async ([name, path]) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Не ўдалося загрузіць ${path}.`);
    const parts = [];
    for (const reader = response.body.getReader();;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      postMessage({ type: 'status', message: `Загружаю голас… ${(got / 1e6).toFixed(1).replace('.', ',')} МБ` });
    }
    out[name] = await new Blob(parts).arrayBuffer();
  }));
  return out;
}

self.onmessage = async ({ data }) => {
  try {
    // The one-file page brings its files in base64: unpacked here, not where the buttons are.
    const own = data.files && Object.fromEntries(Object.entries(data.files).map(([name, text]) => [name, Uint8Array.from(atob(text), c => c.charCodeAt(0))]));
    speaker ??= await createSpeaker(own ?? await load());
    let wait = 0, n = 0;
    for (const { marked, audio, pause } of speaker.speak(data.text, data)) {
      postMessage({ type: 'audio', pcm: audio, rate: speaker.sampleRate, wait, marked }, [audio.buffer]);
      postMessage({ type: 'status', message: `Агучана фрагментаў — ${++n}…` });
      wait = pause / 1000;
    }
    postMessage({ type: 'done' });
  } catch (error) {
    postMessage({ type: 'error', message: error.message || 'Не атрымалася агучыць тэкст.' });
  }
};
