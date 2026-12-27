// loadStress(stressBin, stressJson) accepts ArrayBuffers or Uint8Arrays.
// mark(text, names) returns [markedText, [[markedWord, percent], ...]] like say.mark.
// An optional third argument collects the unrounded distributions by syllable.
const acute = '\u0301', vowels = 'аеёіоуыэюя';
const word = /[А-Яа-яЁёІіЎўҐґ\u0301]+(?:['’ʼ][А-Яа-яЁёІіЎўҐґ\u0301]+)*|\p{Nd}+|[A-Za-z]+|[^\p{White_Space}\x1c-\x1f]/gu;
const spell = w => w.toLowerCase().replace(/[’ʼ]/g, "'").replace(/\p{Nd}/gu, '0').replace(/[a-z]/g, 'a');
const indexed = list => new Map(list.map((s, i) => [s, i + 1]));

function expand(text) {
  let prev = '';
  return text.split('|').map(s => prev = prev.slice(0, parseInt(s[0], 36)) + s.slice(1));
}

function unpack(bin, m) {
  const b = ArrayBuffer.isView(bin) ? new Uint8Array(bin.buffer, bin.byteOffset, bin.byteLength) : new Uint8Array(bin);
  if (new TextDecoder().decode(b.subarray(0, 4)) !== 'BE01') throw Error('Unknown stress format');
  const view = new DataView(b.buffer, b.byteOffset, b.length), tensors = {};
  let at = 4;
  function floats(n) {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++, at += 4) x[i] = view.getFloat32(at, true);
    return x;
  }
  for (const [name, rows, cols, bits] of m.tensors) {
    if (bits === 32) {
      tensors[name] = floats(rows * cols);
      continue;
    }
    // Signed little-endian fields. Shift left then right to extend the sign.
    const scales = floats(rows), x = new Float32Array(rows * cols);
    for (let r = 0, j = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++, j++) {
        const bit = j * bits, value = view.getUint32(at + (bit >> 3), true) >>> (bit & 7);
        x[j] = scales[r] * (value << (32 - bits) >> (32 - bits));
      }
    }
    at += Math.ceil(x.length * bits / 8);
    tensors[name] = x;
  }
  const stat = new Map(m.stat.map(w => [w, b[at++]]));
  const tags = m.tags.map(([kind, tag]) => ({ kind, tag, mask: b[at++] }));
  const size = m.heads.reduce((a, n) => a + n), stride = Math.ceil(size / 8);
  const masks = Array.from({length: m.masks}, () => {
    const mask = Uint8Array.from({length: size}, (_, i) => b[at + (i >> 3)] >> (i & 7) & 1);
    at += stride;
    return mask;
  });
  const learned = indexed(m.learned);
  const lemmas = expand(m.lemmas).map(w => ({ lower: /\p{Ll}/u.test(w[0]), id: learned.get(w) || 0 }));
  const index = () => b[at] < 128 ? b[at++] : (b[at++] & 127) + 128 * b[at++];
  const forms = new Map();
  for (const w of expand(m.forms)) {
    let lemma;
    const rows = [];
    for (let count = b[at++]; count > 0; count--) {
      const flags = b[at++], tag = index();
      if (flags & 128) lemma = index();
      rows.push({ n: 1 + (flags & 7), books: flags >> 3 & 7, few: flags & 64, tag, lemma });
    }
    forms.set(w, rows);
  }
  if (at !== b.length) throw Error('Mismatched stress data');
  return { tensors, stat, tags, masks, lemmas, forms };
}

// Interleave four output rows so one input feeds four accumulators.
function linear(weight, bias) {
  const rows = bias.length, cols = weight.length / rows;
  const padded = (rows + 3) & ~3, w = new Float32Array(padded * cols);
  const initial = new Float32Array(padded);
  initial.set(bias);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++) w[(r & ~3) * cols + 4 * i + (r & 3)] = weight[r * cols + i];
  return (x, y = new Float32Array(padded)) => {
    for (let r = 0, j = 0; r < rows; r += 4) {
      let a = initial[r], b = initial[r + 1], c = initial[r + 2], d = initial[r + 3];
      for (let i = 0; i < cols; i++, j += 4) {
        const v = x[i];
        a += v * w[j]; b += v * w[j + 1]; c += v * w[j + 2]; d += v * w[j + 3];
      }
      y[r] = a; y[r + 1] = b; y[r + 2] = c; y[r + 3] = d;
    }
    return padded === rows ? y : y.subarray(0, rows);
  };
}

function gelu(x) {
  // Normal CDF via the error function (Abramowitz and Stegun 7.1.26).
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const tail = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592)
    * t * Math.exp(-0.5 * x * x) * 0.5;
  return x * (x < 0 ? tail : 1 - tail);
}

function softmax(x, start = 0, end = x.length) {
  let max = -Infinity, sum = 0;
  for (let i = start; i < end; i++) max = Math.max(max, x[i]);
  for (let i = start; i < end; i++) sum += x[i] = Math.exp(x[i] - max);
  for (let i = start; i < end; i++) x[i] /= sum;
  return x;
}

function reader(m, t) {
  const common = indexed(m.common), chars = [...m.letters];
  const letter = t['tagger.letter.weight'], word = t['tagger.word.weight'];
  const dim = letter.length / (chars.length + 1);
  const dense = name => linear(t['tagger.' + name + '.weight'], t['tagger.' + name + '.bias']);
  const first = dense('spell.0'), second = dense('spell.2'), output = dense('out');
  const h = t['tagger.context.bias_hh_l0'].length / 3;

  function gates(layer) {
    const map = key => linear(t['tagger.context.weight_' + key + layer], t['tagger.context.bias_' + key + layer]);
    return { input: map('ih_l'), state: map('hh_l') };
  }
  const bottom = [gates('0'), gates('0_reverse')], top = [gates('1'), gates('1_reverse')];
  function embed(w, initial) {
    const spelling = spell(w ?? '[MASK]');
    const ids = new Uint8Array(m.tail + m.head + 1);
    if (w !== null) {
      const letters = [...spelling].map(c => {
        const i = chars.indexOf(c);
        return i < 0 ? chars.length : i;
      });
      const tail = letters.slice(-m.tail);
      ids.set(tail, m.tail - tail.length);
      ids.set(letters.slice(0, m.head), m.tail);
      const c = [...w][0];
      ids[ids.length - 1] = !c || c === c.toLowerCase() ? 1 :
        w.length > c.length && w === w.toUpperCase() ? 4 : initial ? 3 : 2;
    }
    const x = new Float32Array(ids.length * dim);
    for (let i = 0; i < ids.length; i++) x.set(letter.subarray(ids[i] * dim, (ids[i] + 1) * dim), i * dim);
    const y = second(first(x).map(gelu)), offset = (common.get(spelling) || 0) * y.length;
    for (let i = 0; i < y.length; i++) y[i] += word[offset + i];
    return bottom.map(g => g.input(y));
  }
  const hidden = embed(null);
  const sigmoid = x => 1 / (1 + Math.exp(-x));
  const zero = new Float32Array(h), recurrent = new Float32Array(3 * h), input = new Float32Array(3 * h);
  function step(layer, x, prev, y, offset) {
    layer.state(prev, recurrent);
    for (let i = 0; i < h; i++) {
      const reset = sigmoid(x[i] + recurrent[i]), keep = sigmoid(x[h + i] + recurrent[h + i]);
      const value = Math.tanh(x[2 * h + i] + reset * recurrent[2 * h + i]);
      y[offset + i] = value + keep * (prev[i] - value);
    }
    return y.subarray(offset, offset + h);
  }

  // Reuse both the visible pass and the unaffected halves of the lower GRU.
  function window(tokens) {
    const n = tokens.length;
    function lower(hide, visible) {
      const low = Array.from({length: n}, (_, i) => new Float32Array(visible ? visible[i] : 2 * h));
      for (let d = 0; d < 2; d++) {
        const start = visible ? hide : d ? n - 1 : 0, end = d ? -1 : n, delta = d ? -1 : 1, off = d * h;
        let prev = low[start - delta]?.subarray(off, off + h) ?? zero;
        for (let i = start; i !== end; i += delta) {
          prev = step(bottom[d], (i === hide ? hidden : tokens[i])[d], prev, low[i], off);
        }
      }
      return low;
    }
    // Advance each direction only as far as the requested position.
    function upper(low) {
      const high = [], next = [0, n - 1], prev = [zero, zero];
      return at => {
        for (let d = 0; d < 2; d++) {
          const delta = d ? -1 : 1;
          while ((at - next[d]) * delta >= 0) {
            const i = next[d], y = high[i] ??= new Float32Array(2 * h);
            prev[d] = step(top[d], top[d].input(low[i], input), prev[d], y, d * h);
            next[d] += delta;
          }
        }
        return high[at];
      };
    }
    const visible = lower(-1), seen = upper(visible);
    return i => [seen(i), upper(lower(i, visible))(i)];
  }
  function grammar(state) {
    const p = output(state);
    let at = 0;
    for (const size of m.heads) {
      softmax(p, at, at + size);
      at += size;
    }
    return p;
  }
  return { embed, window, grammar };
}

function lookup(forms, w) {
  const base = w.replaceAll('ґ', 'г');
  const modern = base.replace(/([сзцнл])ь(?=[бвгджзклмнпрстфхцчш])/g, '$1');
  const keys = [base, modern, modern.replace(/([сзцн])ь(?=[яеёюі])/g, "$1'")];
  if (base.startsWith('ў')) keys.push(...keys.map(k => 'у' + k.slice(1)));
  for (const key of keys) {
    const found = forms.get(key);
    if (!found) continue;
    const shift = base.startsWith('ў') && key.startsWith('у') ? 1 : 0;
    const count = [...w].filter(c => vowels.includes(c)).length;
    return found.filter(r => r.n > shift && r.n <= count + shift).map(r => ({ ...r, n: r.n - shift }));
  }
  return [];
}

function normalize(x) {
  let mean = 0, variance = 0;
  for (const v of x) mean += v;
  mean /= x.length;
  for (const v of x) variance += (v - mean) ** 2;
  const scale = 1 / Math.sqrt(variance / x.length + 1e-5);
  return x.map(v => (v - mean) * scale);
}

export function loadStress(bin, json) {
  const m = typeof json === 'string' ? JSON.parse(json) :
    ArrayBuffer.isView(json) || json instanceof ArrayBuffer ? JSON.parse(new TextDecoder().decode(json)) : json;
  const { tensors: t, stat, tags, masks, lemmas, forms } = unpack(bin, m);
  const net = reader(m, t), words = indexed(m.words), senses = indexed(m.senses);
  // The reader now owns its embeddings and interleaved copies of the matrices.
  for (const name of Object.keys(t)) if (name.startsWith('tagger.')) delete t[name];
  const few = new Set(m.few), degree = new Set([...m.degree, 'мае', 'твае', 'свае', 'нашы', 'вашы', 'яго', 'яе']);
  function counted(tokens, i) {
    for (let j = i - 1; j >= Math.max(0, i - 4); j--) {
      const w = tokens[j].toLowerCase();
      if (few.has(w) || /^\p{Nd}*[234]$/u.test(w) && !/1[234]$/.test(w)) return true;
      if (!/[ыі][ях]$/.test(w) && !degree.has(w)) break;
    }
    return false;
  }
  function options(tokens, i, w) {
    const all = lookup(forms, w);
    if (!all.some(r => r.n !== all[0].n)) return;
    const count = counted(tokens, i), small = /\p{Ll}/u.test(tokens[i][0]);
    const own = r => r.lemma + '/' + tags[r.tag].tag;
    const special = new Set(all.filter(r => r.few).map(own)), rows = new Map();
    const key = r => [r.n, r.tag, r.lemma].join('/');
    for (const r of all) {
      if (r.few ? !count : count && special.has(own(r))) continue;
      if (small && tags[r.tag].kind.startsWith('NP')) continue;
      const k = key(r);
      if (!rows.has(k) || rows.get(k).books < r.books) rows.set(k, r);
    }
    if (!rows.size) for (const r of all) rows.set(key(r), r);
    return rows.values();
  }
  function fit(mask, p) {
    let result = 0, i = 0;
    for (const size of m.heads) {
      let sum = 0;
      for (let j = 0; j < size; j++, i++) sum += mask[i] * p[i];
      result += Math.log(sum * (1 - m.floor) + m.floor);
    }
    return result;
  }

  function score(tokens, i, w, rows, [visible, hidden]) {
    const name = i > 0 && /\p{Lu}/u.test(tokens[i][0]) && !'.!?…:—–-«„“"('.includes(tokens[i - 1]);
    const key = name ? w + '^' : w;
    const seen = net.grammar(visible), alone = net.grammar(hidden), state = normalize(hidden);
    const groups = new Map(), pull = new Float64Array(9), p = new Float64Array(9);
    const [a, b, books, usual, weight] = t.w;
    for (const r of rows) {
      const { mask, kind } = tags[r.tag], group = 2 * mask + (kind[1] === 'P');
      if (!groups.has(group)) groups.set(group, []);
      const lemma = lemmas[r.lemma], n = r.n;
      const form = a * fit(masks[mask], seen) + b * fit(masks[mask], alone) - (name && lemma.lower ? 2 : 0);
      const word = t['word.weight'][words.get(key + ' ' + n) || 0] + (!name && stat.get(w) === n ? usual : 0);
      const offset = (senses.get(w + ' ' + n) || 0) * state.length;
      let sense = 0;
      for (let j = 0; j < state.length; j++) sense += t['sense.weight'][offset + j] * state[j];
      const habit = books * Math.log1p(r.books) + t['lemma.weight'][lemma.id] + word + sense;
      groups.get(group).push({ n, form, habit });
      pull[n] = Math.max(-50, weight * word);
    }
    // Normalize habits within a form. The common fit denominator in joint.score
    // cancels in the final softmax, even when the name penalty differs by row.
    for (const group of groups.values()) {
      const within = softmax(group.map(r => r.habit));
      group.forEach((r, j) => p[r.n] += Math.exp(r.form) * within[j]);
    }
    return softmax(p.map((v, n) => Math.log(v) + pull[n]));
  }

  function mark(text, names = {}, probabilities) {
    const found = [...text.matchAll(word)], tokens = found.map(m => m[0].replaceAll(acute, ''));
    const overrides = new Map(Object.entries(names));
    for (const [k, v] of Object.entries(names)) overrides.set(k.toUpperCase(), v.toUpperCase());
    const choices = [], embeddings = [], out = [];
    let last = 0, left, right, read;
    for (let i = 0; i < found.length; i++) {
      const token = tokens[i], start = found[i].index;
      if (token !== found[i][0]) continue;
      let marked = overrides.get(token);
      if (marked === undefined) {
        const w = spell(token), rows = options(tokens, i, w);
        if (!rows) continue;
        const lo = Math.max(0, i - 24), hi = Math.min(tokens.length, i + 25);
        if (lo !== left || hi !== right) {
          if (read) embeddings.fill(undefined, left, Math.min(lo, right));
          left = lo; right = hi;
          const inputs = [];
          for (let j = lo; j < hi; j++) {
            // A capital at the start of a cropped window has a different embedding.
            if (j === lo) inputs.push(net.embed(tokens[j], true));
            else inputs.push(embeddings[j] ??= net.embed(tokens[j], false));
          }
          read = net.window(inputs);
        }
        const p = score(tokens, i, w, rows, read(i - lo));
        probabilities?.push(Array.from(p));
        const best = Math.max(...p);
        let n = p.indexOf(best), at = 0;
        for (const c of token.toLowerCase()) {
          at++;
          if (vowels.includes(c) && --n === 0) break;
        }
        marked = token.slice(0, at) + acute + token.slice(at);
        const percent = best * 100, floor = Math.floor(percent);
        choices.push([marked, percent - floor === 0.5 ? floor + (floor & 1) : Math.round(percent)]);
      }
      out.push(text.slice(last, start), marked);
      last = start + token.length;
    }
    return [out.join('') + text.slice(last), choices];
  }
  return { mark };
}
