import { examples, initialText } from './examples.mjs';

const $ = selector => document.querySelector(selector);
const form = $('form'), text = $('#text'), speed = $('#speed');
const speak = $('#speak'), save = $('#save'), status = $('#status'), marked = $('#marked'), canvas = $('canvas');
const presets = form.querySelectorAll('[data-example]');

// parts: what has been said, as 16-bit sound for the file, with a peak for every 1/50 s for the picture.
// waiting: sentences still in 16 bits; queue: the next few in the hands of the sound card, by its clock. A phone has room for one
// copy of half an hour of sound, not for two.
const AHEAD = 3;
let worker, context, rendering = false, parts = [], peaks = [], waiting = [], queue = [], endTime = 0, rate, startTime, firstTime, frame;
const busy = () => rendering || waiting.length > 0 || queue.length > 0;

function updateButton() {
  speak.textContent = busy() ? 'Спыніць' : 'Агучыць';
  speak.classList.toggle('busy', busy());
}

function draw() {
  canvas.width = canvas.clientWidth * 2;
  canvas.height = canvas.clientHeight * 2;
  const ctx = canvas.getContext('2d'), stride = 8, count = Math.floor(canvas.width / stride);
  ctx.fillStyle = peaks.length ? '#007961' : '#c9dad2';
  for (let i = 0; i < count; i++) {
    const peak = peaks.length ? Math.max(...peaks.slice(Math.floor(i * peaks.length / count), Math.max(Math.floor((i + 1) * peaks.length / count), Math.floor(i * peaks.length / count) + 1))) : 0;
    const height = Math.max(4, Math.sqrt(peak) * canvas.height);
    ctx.fillRect(i * stride, (canvas.height - height) / 2, 4, height);
  }
}

function stop(message, error = false) {
  if (rendering) {
    worker?.terminate();
    worker = undefined;
    rendering = false;
  }
  for (const { source } of queue) {
    source.onended = null;
    source.stop();
  }
  cancelAnimationFrame(frame);
  waiting = [];
  queue = [];
  parts = [];
  marked.querySelector('.now')?.classList.remove('now');
  status.classList.toggle('error', error);
  status.textContent = message;
  updateButton();
}

function clearResult() {
  stop('');
  peaks = [];
  marked.replaceChildren();
  if (save.href) URL.revokeObjectURL(save.href);
  save.removeAttribute('href');
  save.setAttribute('aria-disabled', 'true');
  draw();
}

function refresh() {
  clearResult();
  for (const button of presets) button.setAttribute('aria-pressed', String(text.value === examples[button.dataset.example]));
  $('#counter').textContent = `${text.value.length} / ${text.maxLength}`;
  $('#tempo').value = Number(speed.value).toFixed(2).replace('.', ',') + '×';
}

function follow() {
  if (!queue.length) return;
  for (const { span, start, end } of queue) span.classList.toggle('now', context.currentTime >= start && context.currentTime < end);
  frame = requestAnimationFrame(follow);
}

function play() {
  while (waiting.length && queue.length < AHEAD) {
    const { sound, wait, span } = waiting.shift(), buffer = context.createBuffer(1, sound.length, rate), source = context.createBufferSource();
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < sound.length; i++) samples[i] = sound[i] / 32767;
    source.buffer = buffer;
    source.connect(context.destination);
    const start = Math.max(context.currentTime, endTime + wait), item = { source, span, start, end: start + buffer.duration };
    source.start(start);
    endTime = item.end;
    source.onended = () => {
      queue = queue.filter(other => other !== item);
      span.classList.remove('now');
      play();
      updateButton();
    };
    if (queue.push(item) === 1) follow();
  }
}

function keep({ pcm, wait, marked: words }) {
  const sound = new Int16Array(pcm.length), span = document.createElement('span'), step = Math.round(rate / 50);
  for (let i = 0; i < pcm.length; i++) sound[i] = Math.round(32767 * Math.max(-1, Math.min(1, pcm[i])));
  peaks.push(...new Array(Math.round(wait * 50)).fill(0));
  for (let i = 0; i < sound.length; i += step) {
    let peak = 0;
    for (let j = i; j < Math.min(i + step, sound.length); j++) peak = Math.max(peak, Math.abs(sound[j]));
    peaks.push(peak / 32767);
  }
  span.textContent = words;
  marked.append(span, ' ');
  if (wait) parts.push(new Int16Array(Math.round(wait * rate)));
  parts.push(sound);
  waiting.push({ sound, wait, span });
}

function wav() {
  const bytes = parts.reduce((n, p) => n + p.byteLength, 0), head = new DataView(new ArrayBuffer(44));
  const words = [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]], numbers = [[4, 36 + bytes], [16, 16], [24, rate], [28, 2 * rate], [40, bytes]];
  for (const [at, tag] of words) head.setUint32(at, tag);
  for (const [at, number] of numbers) head.setUint32(at, number, true);
  for (const [at, number] of [[20, 1], [22, 1], [32, 2], [34, 16]]) head.setUint16(at, number, true);
  return new Blob([head.buffer, ...parts], { type: 'audio/wav' });
}

function receive(data) {
  if (data.type === 'error') return stop(data.message, true);
  if (data.type === 'status') {
    status.textContent = data.message;
  } else if (data.type === 'audio') {
    firstTime ??= performance.now();
    rate = data.rate;
    keep(data);
    play();
    draw();
  } else if (data.type === 'done') {
    rendering = false;
    if (!parts.length) return stop('Увядзіце тэкст па-беларуску.', true);
    save.href = URL.createObjectURL(wav());
    save.removeAttribute('aria-disabled');
    const seconds = ms => ((ms - startTime) / 1000).toFixed(1), length = parts.reduce((n, p) => n + p.length, 0) / rate;
    status.textContent = `Запіс на ${length.toFixed(1)} с · Першы гук праз ${seconds(firstTime)} с · Гатова за ${seconds(performance.now())} с`.replaceAll('.', ',');
    parts = [];
    updateButton();
  }
}

form.onsubmit = async event => {
  event.preventDefault();
  if (busy()) return stop('Спынена.');
  clearResult();
  if (!/[\p{L}\p{N}]/u.test(text.value)) return stop('Увядзіце тэкст па-беларуску.', true);
  rendering = true;
  startTime = performance.now();
  firstTime = undefined;
  endTime = 0;
  updateButton();
  status.textContent = 'Рыхтую першы сказ…';
  try {
    context ??= new AudioContext();
    const awake = context.resume(), request = { text: text.value, speed: Number(speed.value) };
    if (!worker) {
      worker = window.offline ? new Worker(window.offline.worker) : new Worker('./worker.js', { type: 'module' });
      if (window.offline) request.files = window.offline.files;
    }
    const current = worker;
    worker.onmessage = ({ data }) => {
      if (current !== worker) return;
      try { receive(data); } catch (error) { console.error(error); stop('Не хапіла памяці ці гуку. Паспрабуйце карацейшы тэкст.', true); }
    };
    worker.onerror = event => {
      console.error(event.message, event.lineno, event.colno);
      stop('Не ўдалося запусціць сінтэз. Паспрабуйце абнавіць браўзер.', true);
    };
    await awake;
    if (current === worker) worker.postMessage(request);
  } catch (error) {
    stop(error.message, true);
  }
};

form.oninput = refresh;
function setText(value) {
  text.value = value;
  refresh();
  text.focus();
}
$('#clear').onclick = () => setText('');
for (const button of presets) button.onclick = () => setText(examples[button.dataset.example]);
if (window.offline) $('#origin').href = URL.createObjectURL(new Blob([window.offline.notices], { type: 'text/plain;charset=utf-8' }));
text.value = initialText;
refresh();
