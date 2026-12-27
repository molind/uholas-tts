import { readGGUF, TinyVoca } from './tiny-voca.mjs';
import prompts from './prompts.json' with { type: 'json' };

export const meters = [0, ...Object.keys(prompts.prefixes).map(Number)];
export const commands = Object.keys(prompts.commands);

export function cue(name, distance = 0) {
  if (!commands.includes(name)) throw new RangeError('Невядомая каманда.');
  const command = prompts.commands[name];
  if (distance === 0) return command;
  if (!command.distance || !meters.includes(distance)) throw new RangeError('Недаступная адлегласць.');
  const prefix = prompts.prefixes[distance];
  const phones = prompts.exceptions[distance + '/' + name] ?? {
    ids: prefix.ids.concat(command.ids.slice(1)),
    stress: prefix.stress.concat(command.stress.slice(1)),
  };
  return { text: prefix.text + ' ' + command.text.toLowerCase(), ...phones };
}

export function createSpeaker(buffer) {
  const model = new TinyVoca(readGGUF(buffer));
  function render({ ids, stress }, { voice = 'BELKORPUS', speed = 1 } = {}) {
    if (!model.voices.includes(voice)) throw new RangeError('Невядомы голас.');
    if (!Number.isFinite(speed) || speed < 0.75 || speed > 1.5) throw new RangeError('Недапушчальны тэмп.');
    const { audio } = model.synthesize(ids, stress, { voice, speed });
    let peak = 1;
    for (const sample of audio) peak = Math.max(peak, Math.abs(sample));
    if (!Number.isFinite(peak)) throw new Error('Памылка сінтэзу.');
    if (peak > 1) for (let i = 0; i < audio.length; i++) audio[i] /= peak;
    return audio;
  }
  return {
    sampleRate: model.config.sample_rate, voices: model.voices, symbols: model.symbols,
    maxTokens: model.config.max_tokens, render,
    speak: (command, distance, options) => render(cue(command, distance), options),
  };
}
