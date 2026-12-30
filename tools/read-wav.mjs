// Reads a WAV file (16 or 24 bits) as one channel of numbers.
import { readFileSync } from 'node:fs';
export function wav(f) {
  const b = readFileSync(f);
  let o = 12,
    fmt,
    d;
  while (o + 8 <= b.length) {
    const id = b.toString('latin1', o, o + 4),
      n = b.readUInt32LE(o + 4);
    if (id === 'fmt ')
      fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) };
    if (id === 'data') {
      d = b.subarray(o + 8, Math.min(b.length, o + 8 + n));
      break;
    }
    o += 8 + n + (n & 1);
  }
  const by = fmt.bits / 8,
    n = Math.floor(d.length / by / fmt.ch),
    x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < fmt.ch; c++) {
      const p = (i * fmt.ch + c) * by;
      s += by === 2 ? d.readInt16LE(p) / 32768 : by === 3 ? d.readIntLE(p, 3) / 8388608 : d.readFloatLE(p);
    }
    x[i] = s / fmt.ch;
  }
  return { x, ...fmt };
}
