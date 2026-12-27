// Sentences with their sounds and pauses for tests/engine.test.mjs and scripts/voice/bench.mjs.
import { files } from '../../scripts/voice/files.mjs';
import { createFrontend } from '../../web/language/frontend.mjs';
import { loadStress } from '../../web/language/stress.mjs';
import { loadGender, loadWords } from '../../web/language/words.mjs';
import { withStops } from '../../web/voice/stops.mjs';

export const voiceFile = () => new Uint8Array(files.voice).buffer;
export const passage = 'Яна ішла ўздоўж ракі і глядзела на ваду, а калі дайшла да старога моста, спынілася на хвіліну, каб паслухаць, як шапаціць у чароце вецер і як на другім беразе, недзе далёка за высокімі дрэвамі, пераклікаюцца людзі, што паволі вяртаюцца з працы.';

export async function sentences(symbols, texts) {
  const frontend = await createFrontend({ words: loadWords(files.words), gender: loadGender(files.gender),
                                          context: loadStress(files.stress, files.grammar), symbols });
  return texts.map(text => {
    const [part, extra] = frontend.encode(text);
    if (!part || extra) throw new Error('expected a single part: ' + text);
    const plan = (...args) => {
      const frames = withStops(...args);
      for (const k of part.hold) frames[k] = Math.max(frames[k], Math.round(20 / args[4]));
      return frames;
    };
    return { ...part, plan };
  });
}

// Stretch the natural pauses and sounds proportionally to hit a given frame count.
export function fit(plan, frames) {
  return (...args) => {
    const lengths = plan(...args), total = lengths.reduce((a, b) => a + b);
    let at = 0, prev = 0;
    return lengths.map(length => {
      const end = Math.round((at += length) * frames / total);
      const n = end - prev;
      prev = end;
      return n;
    });
  };
}
