import { createHash } from 'node:crypto';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// Short labels for listeners. Keep the full digest and speaker ID for loading and verification.
// The nine styles of uholas share a code. The older GGUFs have several distinct speakers.
const assigned = new Map(); // Fail a build if two voices on the same page would look identical.
export function voiceCode(digest, speaker = 'uholas') {
  if (!/^[a-f0-9]{64}$/.test(digest)) throw Error('Expected the SHA-256 of a voice file');
  const identity = speaker === 'uholas' ? digest : sha256(digest + '/' + speaker);
  // The suffix also covers the rare digest consisting entirely of digits or letters.
  const source = identity.toUpperCase() + 'A0';
  for (let i = 0; i <= source.length - 5; i++) {
    const code = source.slice(i, i + 5);
    if (!/[A-F]/.test(code) || !/[0-9]/.test(code)) continue;
    if (assigned.has(code) && assigned.get(code) !== identity) throw Error('Duplicate voice code ' + code);
    assigned.set(code, identity);
    return code;
  }
  throw Error('No mixed five-character code in ' + identity);
}
