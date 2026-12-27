// A falling phrase can make a long, clear pretonic vowel sound stressed too. Keep the fall, but leave the
// last stressed vowel enough time and energy to stand out. Calibrated on the 24 kHz voice at 256 samples per frame.
const CLOSE = new Set(['i', 'u', 'ɨ']);
const BREAKS = new Set([',', '—', ':', ';']);
const SEMITONE = Math.LN2 / 12;
// Move the source slightly higher. The decoder still receives the original vocal register.
export const READING_LIFT = 0.72 * SEMITONE;

// Two time scales on the log-frequency curve. Pauses have no pitch to contribute,
// and the predicted pitch on consonants is less reliable than on vowels.
function smooth(pitch, weight, width) {
  const n = pitch.length, result = new Float32Array(n);
  const extent = Math.ceil(2.7 * width);
  const kernel = Float32Array.from({ length: extent + 1 }, (_, i) => Math.exp(-0.5 * (i / width) ** 2));
  for (let t = 0; t < n; t++) {
    let sum = 0, mass = 0;
    const stop = Math.min(t + extent + 1, n);
    for (let j = Math.max(0, t - extent); j < stop; j++) {
      const w = weight[j] * kernel[Math.abs(t - j)];
      sum += w * pitch[j];
      mass += w;
    }
    result[t] = mass > 0 ? sum / mass : pitch[t];
  }
  return result;
}

// Position bias of this voice, in semitones, fitted to relative vowel heights
// in Belarusian readings (training/prosody/transfer/trend.py). x runs from -1 to 1.
const trend = x => x * (1.033 + x * (-0.930 + 0.348 * x));

export function readingPitch(pitch, frames, { ids, symbols }, model, speed) {
  const n = pitch.length, weight = new Float32Array(n);
  let at = 0, vowels = 0, centre = 0, sum = 0, mass = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], end = at + frames[i];
    const w = model.isPause[id] ? 0 : model.isVowel[id] ? 1 : 0.18;
    if (w === 1 && end > at) {
      centre += trend((at + end) / n - 1);
      vowels++;
    }
    for (; at < end; at++) {
      weight[at] = w;
      sum += pitch[at] * w;
      mass += w;
    }
  }
  if (!vowels) return;
  const mean = sum / mass;
  const syllable = smooth(pitch, weight, 7 / speed), word = smooth(pitch, weight, 28 / speed);
  // Keep the learned accents. Ease the high onset of longer phrases while
  // recovering the faster movement lost in synthesis. Questions already have a rise.
  const amount = symbols.includes('?') ? 0.45 : 1;
  const strength = 0.4 * Math.max(0, Math.min(1, (vowels - 3) / 5));
  for (let t = 0; t < n; t++) {
    const position = strength * (trend((2 * t + 1) / n - 1) - centre / vowels);
    const movement = 0.44 * (pitch[t] - syllable[t]) + 0.20 * (syllable[t] - word[t]);
    const change = amount * movement - 0.12 * (word[t] - mean) + position * SEMITONE;
    // At already high peaks, avoid adding even the 0.72-semitone lift in register.
    const room = Math.max(-READING_LIFT, 8 * SEMITONE - pitch[t]);
    pitch[t] += Math.max(-2.6 * SEMITONE, Math.min(2.6 * SEMITONE, change, room));
  }
}

// A confirmation can ask twice. Nudge only a weak rise on the earlier
// accent. Leave the tag to tagRise and preserve strong accents.
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const ease = t => t * t * (3 - 2 * t);

export function firstRise(pitch, frames, part, model, speed = 1) {
  const { tagVowel, stress, ids } = part;
  if (!(tagVowel > 0)) return;
  const k = stress.lastIndexOf(2, tagVowel - 1);
  if (k < 1 || !model.isVowel[ids[k]] || frames[k] < 3) return;
  let a = 0;
  for (let i = 0; i < k; i++) a += frames[i];
  const n = frames[k], third = Math.floor(n / 3), end = a + n;
  let first = 0, last = 0, peak = -Infinity;
  for (let i = 0; i < third; i++) {
    first += pitch[a + i];
    last += pitch[end - 1 - i];
  }
  const motion = (last - first) / (third * SEMITONE);
  if (motion >= 1.65) return;
  for (let i = a; i < end; i++) peak = Math.max(peak, pitch[i] / SEMITONE);

  // At high peaks get the contrast mostly by lowering the onset.
  const lower = clamp((peak - 2) / 5.5, .40, .9);
  const tilt = Math.min(1.2 * (1.65 - motion), 2 / Math.max(lower, 1 - lower));
  const pad = j => model.isVowel[ids[j]] || model.isPause[ids[j]]
    ? 0 : Math.min(frames[j], Math.round(3 / speed));
  const left = pad(k - 1), right = pad(k + 1);
  for (let i = -left; i < n + right; i++) {
    const turn = ease(clamp((i / (n - 1) - .08) / .70, 0, 1));
    const fade = Math.min(1, (i + left + 1) / (left + 1), (n + right - i) / (right + 1));
    pitch[a + i] += SEMITONE * tilt * (turn - lower) * fade;
  }
}

// A second pitch accent can come out nearly level in a short «Ідзём, так?». Move the vowel
// partway towards a five-semitone rise. For an already high pitch, lower the onset more
// than we raise the end. Ease the correction out through the two adjacent consonants.
export function tagRise(pitch, durations, vowel) {
  const length = durations[vowel];
  if (length < 2) return;
  let start = 0;
  for (let i = 0; i < vowel; i++) start += durations[i];
  const end = start + length;
  const first = pitch[start] / SEMITONE, last = pitch[end - 1] / SEMITONE;
  const extra = Math.min(4.5, 0.8 * (5 - (last - first)));
  if (extra <= 0) return;
  const lower = Math.max(0.05, Math.min(0.7, (last - 3) / 5));
  const pad = Math.min(3, durations[vowel - 1] ?? 0, durations[vowel + 1] ?? 0);
  for (let t = start - pad; t < end + pad; t++) {
    const u = Math.max(0, Math.min(1, (t - start) / (0.88 * (length - 1))));
    const fade = Math.min(1, (t - start + pad + 1) / (pad + 1), (end + pad - t) / (pad + 1));
    pitch[t] += (u * u * (3 - 2 * u) - lower) * extra * fade * SEMITONE;
  }
}

// Work in frames at normal speed (94 frames/s). In long prose the learned pauses are short and the model
// sometimes runs two clauses together. Leave room for a breath at one written break within a long run.
export function phraseBreaks(symbols, chance, frames, speed) {
  const marks = [];
  let spoken = 0;
  for (let i = 0; i < symbols.length; i++) {
    if (BREAKS.has(symbols[i])) marks.push({ i, at: spoken, rest: frames[i] > 0 });
    else spoken += frames[i] * speed;
  }
  if (spoken < 390 || !marks.length) return;

  // Prefer a balanced split and a sign the voice was likely to pause at. The two sides must each be long
  // enough to stand alone. The sentinel closes the last run without making a pause at the very end.
  let start = 0, from = 0;
  for (let k = 0; k <= marks.length; k++) {
    if (k < marks.length && !marks[k].rest) continue;
    const end = marks[k]?.at ?? spoken, span = end - start;
    if (span > 450) {
      let chosen, best = 0;
      for (let j = from; j < k; j++) {
        const mark = marks[j], shorter = Math.min(mark.at - start, end - mark.at);
        const score = shorter / span + 0.34 * chance[mark.i];
        if (shorter >= 130 && score > best) { chosen = mark; best = score; }
      }
      if (chosen) chosen.rest = true;
    }
    start = end;
    from = k + 1;
  }

  start = 0;
  for (const { i, at, rest } of marks) {
    if (!rest) continue;
    const since = at - start;
    if (since >= 165 && spoken - at >= 85) {
      const target = Math.min(34, 24 + (since - 160) * 0.04);
      const length = frames[i] ? 0.25 * frames[i] * speed + 0.75 * target : target;
      frames[i] = Math.max(frames[i], Math.round(length / speed));
    } else if (!frames[i]) frames[i] = Math.round(20 / speed);
    start = at;
  }
}

export function finalPair({ ids, stress, symbols }, model) {
  let last = ids.length - 1;
  while (last >= 0 && model.isPause[ids[last]]) last--;
  let tonic, weak;
  for (let i = last; i >= 0 && !model.isPause[ids[i]]; i--) {
    if (!model.isVowel[ids[i]]) continue;
    if (tonic === undefined) {
      if (!stress[i] || stress[i] === 2) return null;  // already carries the pitch peak
      tonic = i;
    } else {
      if (stress[i]) return null;  // another stress in a compound
      weak ??= i;
    }
  }
  if (weak === undefined || !CLOSE.has(symbols[weak])) return null;
  return { weak, tonic, weight: CLOSE.has(symbols[tonic]) ? 1 : 0.5 };
}

export function shorten({ weak, tonic, weight }, frames, speed) {
  const limit = Math.max(2, Math.min(7.5 / speed, 0.54 * frames[tonic]));
  const excess = Math.max(0, frames[weak] - limit);
  frames[weak] -= Math.round(weight * Math.min(excess, 4 / speed, frames[weak] * 0.32));
}

function power(audio, start, end) {
  let sum = 0;
  for (let t = start; t < end; t++) sum += audio[t] ** 2;
  return sum / (end - start);
}

// Limit the difference to the usual end-of-phrase fade, at most 2.5 dB of correction per vowel.
// Ramp through the edges of each sound so a changed gain cannot introduce a click.
export function balance({ weak, tonic, weight }, frames, audio, hop) {
  let start = 0;
  for (let i = 0; i < weak; i++) start += frames[i] * hop;
  const end = start + frames[weak] * hop;
  let next = end;
  for (let i = weak + 1; i < tonic; i++) next += frames[i] * hop;
  const stop = next + frames[tonic] * hop;
  const a = power(audio, start, end), b = power(audio, next, stop);
  if (!a || !b) return;
  const change = weight * Math.min(2.5, (10 * Math.log10(a / b) - 1.4) / 2);
  if (change <= 0) return;
  const ramp = (from, to, db) => {
    const pad = Math.min(4 * hop, to - from);
    for (let t = Math.max(0, from - pad); t < Math.min(audio.length, to + pad); t++) {
      const envelope = Math.min(1, (t - from + pad) / (1.5 * pad), (to + pad - t) / (1.5 * pad));
      audio[t] *= 10 ** (db * envelope / 20);
    }
  };
  ramp(start, end, -change);
  ramp(next, stop, change);
}
