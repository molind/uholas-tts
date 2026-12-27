// The page of web/voice/ in one file that opens without a server: bun scripts/voice/page.mjs [OUT.html], build/uholas.html by default.
// Its scripts are bundled in one piece each, so it also runs in Safari 16.4 to 17.1, which do not import JSON. Then the bundle reads a
// few sentences, so that an old part cannot slip through.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { notices } from './notices.mjs';
import { sha256, voiceCode } from './code.mjs';
import { files } from './files.mjs';
import { examples } from '../../web/voice/examples.mjs';

const web = fileURLToPath(new URL('../../web/', import.meta.url));
const out = process.argv[2] ?? fileURLToPath(new URL('../../build/uholas.html', import.meta.url));
const read = path => readFileSync(web + path, 'utf8');
async function bundle(entry) {
  const result = await Bun.build({ entrypoints: [web + 'voice/' + entry], target: 'browser', format: 'iife', minify: true });
  if (!result.success) throw new AggregateError(result.logs, entry);
  return result.outputs[0].text();
}
const worker = await bundle('worker.js'), app = await bundle('app.js');
const code = voiceCode(sha256(files.voice));
const inline = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, bytes.toString('base64')]));
const script = `window.offline = { worker: URL.createObjectURL(new Blob([${JSON.stringify(worker)}], {type:'text/javascript'})), files: ${JSON.stringify(inline)}, notices: ${JSON.stringify(notices)} };\n${app}`;

const said = [];
globalThis.postMessage = message => said.push(message);
globalThis.self = globalThis;
(0, eval)(worker);
await globalThis.onmessage({ data: { files: inline, text: 'Ідзі назад. Праз 1,5 км павярніце направа.\nАлена чытае 2 кнігі з 10:00 да 18:30.', speed: 1 } });
const heard = said.filter(m => m.type === 'audio'), want = 'Ідзі́ наза́д. Праз паўтара́ кіламе́тра павярні́це напра́ва. Але́на чыта́е дзве́ кні́гі з дзесяці́ гадзі́н да васямна́ццаці гадзі́н трыццаці́ хвілі́н.';
if (heard.map(m => m.marked).join(' ') !== want || said.at(-1).type !== 'done') throw new Error(`the built page reads: ${JSON.stringify(said.map(m => m.marked ?? m.message ?? m.type))}`);
said.length = 0;
await globalThis.onmessage({ data: { text: examples.stress, speed: 1 } });
const demo = said.filter(m => m.type === 'audio');
if (said.at(-1).type !== 'done' || !demo.map(m => m.marked).join(' ').includes('Дзе мае́ ключы́? Хто́ ма́е запасны́ клю́ч?') ||
    !demo.every(m => m.rate === 24000 && m.pcm.every(Number.isFinite) && m.pcm.some(x => Math.abs(x) > 0.01))) {
  throw new Error('The offline demo failed to produce the expected accents and audio.');
}
const html = read('voice/index.html')
  .replace('<link rel="stylesheet" href="../style.css">', () => `<style>${read('style.css')}</style>`)
  .replace(/<script[^>]*>[\s\S]*?<\/script>/, () => `<script>${script.replace(/<\/script/gi, '<\\/script')}</script>`);
if (!html.includes('window.offline =') || html.includes('href="../style.css"')) throw new Error('Page was not bundled');
if (!html.includes(`<code>${code}</code>`) || !html.includes(`download="uholas-${code}.wav"`)) {
  throw Error('Update the voice code in web/voice/index.html to ' + code);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${out}: ${(statSync(out).size / 1e6).toFixed(2)} MB; it reads ${heard.length} sentences, ${(heard.reduce((n, m) => n + m.pcm.length, 0) / heard[0].rate).toFixed(1)} s of sound`);
process.exit(0);  // onmessage keeps Bun waiting for more
