const binary = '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';

// A model keeps offsets, never views. Grow only while loading weights and
// at the start of a phase, once its actual number of tokens or frames is known.
const tileRows = 2;
const up = (n, tile = 16) => Math.ceil(n / tile) * tile;
let module;
export function createKernel() {
  let wasm;
  try {
    module ||= new WebAssembly.Module(Uint8Array.from(atob(binary), c => c.charCodeAt(0)));
    wasm = new WebAssembly.Instance(module).exports;
  } catch {
    return null;  // no SIMD, or WebAssembly disabled
  }
  const { memory } = wasm;
  let end = wasm.__heap_base.value;
  function reserve(bytes) {
    const more = end + bytes - memory.buffer.byteLength;
    if (more > 0) memory.grow(Math.ceil(more / 65536));
    return memory.buffer;
  }

  function pack({ weight, bias, shape: [outputs, inputs, taps = 1] }, tile) {
    const length = up(outputs, tile) * (1 + inputs * taps), offset = end;
    const dest = new Float32Array(reserve(length * 4), offset, length);
    for (let o = 0; o < outputs; o++) {
      let at = (o - o % tile) * (1 + inputs * taps) + o % tile;
      dest[at] = bias[o];
      for (let k = 0; k < taps; k++) {
        for (let i = 0; i < inputs; i++) dest[at += tile] = weight[(o * inputs + i) * taps + k];
      }
    }
    end += length * 4;
    return offset;
  }

  function work(n, channels, middle, wide, width, padding, fftSize) {
    // All products write the last tile in full. Duration convolutions
    // also need room to pad their input rows at both ends.
    const rows = up(n, tileRows) + padding, main = rows * (channels + middle + wide);
    const kSize = up(n) * (width + 1), vSize = width * (n + 1);
    const temp = 2 * n * width + kSize + vSize + tileRows * up(n);
    const buffer = reserve(4 * (main + Math.max(temp, 12 * fftSize)));
    let at = end;
    const take = size => { at += size * 4; return new Float32Array(buffer, at - size * 4, size); };
    const x = take(rows * channels), y = take(rows * middle), z = take(rows * wide);
    const scratch = at, turn = new Float64Array(buffer, at, n * width);
    at += turn.byteLength;
    const keys = take(kSize), values = take(vSize), scores = take(tileRows * up(n));

    function linear(x, y, { weight, shape: [outputs, inputs, taps = 1] }) {
      const stride = up(outputs);
      if (taps > 1) {
        const padded = new Float32Array(buffer, x.byteOffset, (n + taps - 1) * inputs);
        const left = (taps >> 1) * inputs;
        padded.copyWithin(left, 0, n * inputs);
        padded.fill(0, 0, left); padded.fill(0, left + n * inputs);
      }
      wasm.multiply(y.byteOffset, x.byteOffset, weight, n, outputs, inputs * taps, inputs, stride);
      if (stride !== outputs) {
        for (let t = 1; t < n; t++) y.copyWithin(t * outputs, t * stride, t * stride + outputs);
      }
    }

    function depthwise(x, y, weight, taps) {
      wasm.depthwise(y.byteOffset, x.byteOffset, weight, n, channels, taps);
    }

    function attention(qkv, mixed, scale) {
      const tile = 16;
      const kStep = tile * (width + 1), vStep = tile * (n + 1), stride = up(n, tile);
      // Pack one head at a time. Each panel starts with zero biases.
      keys.fill(0); values.fill(0);
      for (let h = 0; h < channels; h += width) {
        for (let t = 0; t < n; t++) {
          const q = t * 3 * channels + h, k = q + channels, v = k + channels;
          let dest = Math.floor(t / tile) * kStep + tile + t % tile;
          for (let i = 0; i < width; i += 2, dest += 2 * tile) {
            const cos = turn[t * width + i], sin = turn[t * width + i + 1];
            const a = qkv[q + i], b = qkv[q + i + 1];
            qkv[q + i] = a * cos - b * sin;
            qkv[q + i + 1] = a * sin + b * cos;
            keys[dest] = qkv[k + i] * cos - qkv[k + i + 1] * sin;
            keys[dest + tile] = qkv[k + i] * sin + qkv[k + i + 1] * cos;
          }
          for (let i = 0, p = (t + 1) * tile; i < width; i += tile, p += vStep) {
            for (let j = 0; j < tile; j++) values[p + j] = qkv[v + i + j];
          }
        }
        for (let t = 0; t < n; t += tileRows) {
          const count = Math.min(tileRows, n - t);
          const query = qkv.byteOffset + 4 * (t * 3 * channels + h);
          const dest = mixed.byteOffset + 4 * (t * channels + h);
          wasm.multiply(scores.byteOffset, query, keys.byteOffset, count, n, width, 3 * channels, stride);
          wasm.softmax(scores.byteOffset, count, n, stride, scale);
          wasm.multiply(dest, scores.byteOffset, values.byteOffset, count, width, n, stride, channels);
        }
      }
    }

    function fft(size, { cos, sin }) {
      const table = new Float64Array(buffer, scratch, 2 * size);
      let p = 0;
      for (let half = 2; half < size; half *= 2) {
        for (let k = 0; k < half; k++) {
          const i = k * size / (2 * half);
          table[p + k] = cos[i]; table[p + half + k] = sin[i];
        }
        p += 2 * half;
      }
      const array = () => { p += size; return new Float64Array(buffer, scratch + 8 * (p - size), size); };
      return { re: array(), im: array(), cr: array(), ci: array(),
               fft: (re, im) => wasm.fft(re.byteOffset, im.byteOffset, size, scratch) };
    }
    return { x, y, z, turn, linear, depthwise, attention, fft };
  }
  return { pack, work, memory };
}
