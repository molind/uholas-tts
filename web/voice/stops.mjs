// Short pauses at signs, the twin of with_stops() in training/small-01/voice.py: at a dash always, at a comma in a long sentence.
// The voice learned from a reader who pauses at one comma in three and at one dash in twenty.
const STOPS = { ',': [0.12, 13, 26], '—': [0, 15, 30], ':': [0, 17, 34], ';': [0, 19, 38], '…': [0, 22, 45] };  // chance, least and most frames
const BREATH = 14, REST = 8, WHOLE = 40, ITEM = 9;  // sounds since the last pause, up to the end, in all; fewer between signs is a list
const LUNGS = 36;  // nobody says more in one breath when there is a comma to rest at
const SILENT = new Set(['<pad>', '<bos>', '<eos>', '<sp>', ',', '.', '?', '!', ';', ':', '"', "'", '(', ')', '—', '…']);

function roundEven(x) {
  const down = Math.floor(x), rest = x - down;
  return rest > 0.5 || (rest === 0.5 && down % 2) ? down + 1 : down;
}

// speed: the limits follow the pace, as the lengths do.
export function withStops(symbols, chance, lengths, frames, speed = 1) {
  const out = Array.from(frames), sound = symbols.map(s => !SILENT.has(s)), total = sound.filter(Boolean).length;
  let since = 0, part = 0, before = 0;
  symbols.forEach((s, k) => {
    if (sound[k]) { since++; part++; before++; }
    const stop = Object.hasOwn(STOPS, s) && STOPS[s], rest = total - before;
    if (stop && before && rest) {
      const [from, least, most] = stop;
      let next = 0;
      for (let m = k + 1; m < symbols.length && !Object.hasOwn(STOPS, symbols[m]); m++) next += sound[m];
      const long = since >= BREATH && rest >= REST && since + rest >= WHOLE && Math.min(part, next) >= ITEM;
      if (s === ',' ? out[k] || (chance[k] >= from && long) || (since >= LUNGS && rest >= REST) : chance[k] >= from) out[k] = Math.min(Math.max(roundEven(lengths[k]), Math.round(least / speed)), Math.round(most / speed));
    }
    if (out[k] && !sound[k]) since = 0;
    if (stop) part = 0;
  });
  return out;
}
