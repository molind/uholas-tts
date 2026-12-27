export function concatFloat32(parts) {
  const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let start = 0;
  for (const part of parts) {
    samples.set(part, start);
    start += part.length;
  }
  return samples;
}

export function encodeWav(samples, rate = 24000) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const header = new DataView(buffer);
  const tag = (offset, str) => new Uint8Array(buffer, offset, str.length).set(new TextEncoder().encode(str));
  tag(0, 'RIFF');
  header.setUint32(4, buffer.byteLength - 8, true);
  tag(8, 'WAVEfmt ');
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, rate, true);
  header.setUint32(28, rate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  tag(36, 'data');
  header.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    header.setInt16(44 + 2 * i, Math.round(32767 * Math.max(-1, Math.min(1, samples[i]))), true);
  }
  return buffer;
}
