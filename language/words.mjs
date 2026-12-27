// Tiny networks over the letters of a word that know GrammarDB by heart (net.py, gender.py).
// const { stress, sure } = loadWords(words.bin); stress('магчымасць') is 2, the second vowel; 0 for a word without vowels; sure() tells how
// sure the network is, from 0 to 1.
// const gender = loadGender(gender.bin); gender('стол') is 'm', gender('рукі', true) is 'f': the form after 1 and after 2.
const VOWELS = 'аеёіоуыэюя';

// One spelling for a word, as in words.py: small letters, one apostrophe, no ґ, no soft sign of assimilation, у for the first ў.
export function plain(word) {
  let w = word.toLowerCase().replace(/[’ʼ]/g, "'").replaceAll('ґ', 'г').replaceAll('\u0301', '');
  w = w.replace(/(?<=[сзцнл])ь(?=[бвгджзклмнпрстфхцчш])/g, '').replace(/(?<=[сзцн])ь(?=[яеёюі])/g, "'");
  return w.startsWith('ў') ? 'у' + w.slice(1) : w;
}

function unpack(bytes) {
  const end = bytes.indexOf(10), head = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end))), tensors = {};
  let at = end + 1;
  const floats = count => {
    const out = new Float32Array(bytes.slice(at, at + 4 * count).buffer);
    at += 4 * count;
    return out;
  };
  for (const [name, shape, bits] of head.tensors) {
    const count = shape.reduce((a, b) => a * b, 1);
    if (bits === 32) { tensors[name] = floats(count); continue; }
    const scale = floats(shape[0]), row = count / shape[0], out = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const bit = i * bits, byte = at + (bit >> 3), value = (bytes[byte] | bytes[byte + 1] << 8) >> (bit & 7);
      out[i] = scale[Math.floor(i / row)] * (value << (32 - bits) >> (32 - bits));
    }
    at += Math.ceil(count * bits / 8);
    tensors[name] = out;
  }
  return [head, tensors];
}

const gelu = x => {
  if (x > 8) return x;
  if (x < -8) return 0;
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
  const tail = 0.5 * t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
  return x * (x < 0 ? tail : 1 - tail);
};

// The scores of every letter, one after another.
function network(buffer) {
  // A plain view: slice() of Node's Buffer would not copy.
  const [head, tensors] = unpack(ArrayBuffer.isView(buffer) ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength) : new Uint8Array(buffer));
  const { width, layers, letters } = head;
  const layer = name => ({ weight: tensors[name + '.weight'], bias: tensors[name + '.bias'] });
  const [letter, start, end] = ['letter', 'start', 'end'].map(name => tensors[name + '.weight']);
  const blocks = Array.from({ length: layers }, (_, l) => ({ norm: layer(`blocks.${l}.norm`), wide: layer(`blocks.${l}.wide`), back: layer(`blocks.${l}.back`) }));
  const norm = layer('norm'), out = layer('out');

  function normalize(x, count, { weight, bias }) {
    const y = new Float32Array(x.length);
    for (let t = 0; t < count; t++) {
      const row = t * width;
      let mean = 0, spread = 0;
      for (let i = 0; i < width; i++) mean += x[row + i];
      mean /= width;
      for (let i = 0; i < width; i++) spread += (x[row + i] - mean) ** 2;
      const scale = 1 / Math.sqrt(spread / width + 1e-5);
      for (let i = 0; i < width; i++) y[row + i] = (x[row + i] - mean) * scale * weight[i] + bias[i];
    }
    return y;
  }

  // Every output sees `reach` neighbouring letters; reach 1 is a plain matrix product. Weights: [outputs, reach, inputs].
  function multiply(x, count, { weight, bias }, inputs) {
    const outputs = bias.length, span = weight.length / outputs, half = (span / inputs - 1) / 2 * inputs, size = count * inputs;
    const y = new Float32Array(count * outputs);
    for (let t = 0; t < count; t++) {
      const shift = t * inputs - half, first = Math.max(0, -shift), last = Math.min(span, size - shift);
      for (let o = 0; o < outputs; o++) {
        const row = o * span;
        let a = bias[o], b = 0, c = 0, d = 0;
        for (let i = first; i < last; i += 4) {
          a += weight[row + i] * x[shift + i]; b += weight[row + i + 1] * x[shift + i + 1];
          c += weight[row + i + 2] * x[shift + i + 2]; d += weight[row + i + 3] * x[shift + i + 3];
        }
        y[t * outputs + o] = a + b + c + d;
      }
    }
    return y;
  }

  function think(word) {
    const ids = [...word].map(c => letters.indexOf(c)), count = ids.length, x = new Float32Array(count * width);
    for (let t = 0; t < count; t++) {
      const a = ids[t] * width, b = t * width, c = Math.min(count - t, 32) * width;
      for (let i = 0; i < width; i++) x[t * width + i] = letter[a + i] + start[b + i] + end[c + i];
    }
    for (const block of blocks) {
      const h = multiply(normalize(x, count, block.norm), count, block.wide, width);
      for (let i = 0; i < h.length; i++) h[i] = gelu(h[i]);
      const back = multiply(h, count, block.back, 2 * width);
      for (let i = 0; i < x.length; i++) x[i] += back[i];
    }
    return multiply(normalize(x, count, norm), count, out, width);
  }
  return word => [...word].every(c => letters.includes(c)) && think(word);  // foreign letters: no answer
}

export function loadWords(buffer) {
  const think = network(buffer), known = new Map();
  // [the stressed vowel, how sure the network is of it]
  function ask(word) {
    const first = word.toLowerCase().startsWith('ў') ? 1 : 0;  // this ў counts as у for the network and as no vowel for the answer
    const letters_ = plain(word).slice(0, 32), places = [...letters_].flatMap((c, i) => VOWELS.includes(c) ? [i] : []).slice(first);
    if (places.length < 2) return [places.length, 1];
    const key = first + letters_;
    if (!known.has(key)) {
      const score = think(letters_);  // without an answer the last but one
      const chance = places.map(p => score ? Math.exp(score[p]) : 0), best = Math.max(...chance);
      known.set(key, score ? [1 + chance.indexOf(best), best / chance.reduce((a, b) => a + b)] : [places.length - 1, 0]);
    }
    return known.get(key);
  }
  return { stress: word => ask(word)[0], sure: word => ask(word)[1] };
}

export function loadGender(buffer) {
  const think = network(buffer);
  return (word, plural = false) => {
    const score = word && think((plural ? '-' : '') + plain(word).slice(0, 31));
    if (!score) return;
    const last = [...score.slice(-3)];
    return 'mfn'[last.indexOf(Math.max(...last))];
  };
}
