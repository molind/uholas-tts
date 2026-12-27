// The files of the voice and of the language for Node, and names of a book: one marked word a line.
import { readFileSync } from 'node:fs';
const file = path => readFileSync(new URL('../../web/' + path, import.meta.url));
export const files = {
  voice: file('voice/voice.gguf'), words: file('language/words.bin'), gender: file('language/gender.bin'), stress: file('language/stress.bin'), grammar: file('language/stress.json'),
};
export const readNames = path => Object.fromEntries(readFileSync(path, 'utf8').split('\n').filter(l => l.includes('\u0301')).map(l => [l.trim().replaceAll('\u0301', ''), l.trim()]));
export const bookNames = readNames(new URL('names-hpmor.txt', import.meta.url));
