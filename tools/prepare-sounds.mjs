// Makes the weapon sounds from the recordings in ../sons-libres: node tools/prepare-sounds.mjs
// Each sound has three versions (a, b, c) in dessins/sons; CHOICE says which one goes into the game (art/sons).
// A shot is three layers: the crack taken close, the body taken further away, and a low push. The outdoor echo is cut:
// the game adds the echo of its corridors.
import { execFile } from 'node:child_process';
import { copyFileSync, globSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { promisify } from 'node:util';
import { wav } from './read-wav.mjs';

const CHOICE = {
  shot: 'a',
  pistol: 'a',
  pump: 'a',
  hit: 'a',
  miss: 'a',
  blow: 'a',
  cut: 'b',
  flame: 'a',
  jam: 'a',
  ready: 'a',
  shock: 'a',
};

const root = new URL('..', import.meta.url).pathname;
const RATE = 44100;
const packs = {
  gun: root + '../sons-libres/armes-paquet/Prepared SFX Library/',
  pack: root + '../sons-libres/combat-paquet/',
  rpg: root + '../sons-libres/rpg/',
};
const read = {};
/** 'gun:AR-15/D_32P' or 'pack:knife_slice_' (the start of a name is enough). */
function load(ref) {
  if (read[ref]) return read[ref];
  const [pack, name] = ref.split(':');
  const file = pack === 'pack' ? globSync(`${packs.pack}*/${name}*.wav`)[0] : `${packs[pack]}${name}.wav`;
  return (read[ref] = wav(file));
}

/** A two-pole filter, run in place. */
function filter(x, type, frequency) {
  const w = (2 * Math.PI * Math.min(frequency, RATE * 0.45)) / RATE,
    cos = Math.cos(w),
    alpha = Math.sin(w) / 1.414;
  const b1 = type === 'low' ? 1 - cos : -(1 + cos),
    b0 = Math.abs(b1) / 2,
    a0 = 1 + alpha;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = (b0 * x[i] + b1 * x1 + b0 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}
/** One piece of a recording, brought to a peak of `gain`. With `shot`, it starts right on the shot nearest to `from`. */
function piece({
  of,
  from = 0,
  length = 9,
  gain = 1,
  speed = 1,
  low = 0,
  high = 0,
  at = 0,
  shot = false,
  attack = 0.002,
  fade = 0.5,
  dies = 0,
}) {
  const { x, sr } = load(of);
  let start = Math.floor(from * sr);
  if (shot) {
    const a = Math.max(0, (start - 0.05 * sr) | 0),
      b = Math.min(x.length, (start + 0.1 * sr) | 0);
    let peak = 0;
    for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(x[i]));
    start = a;
    while (Math.abs(x[start]) < peak * 0.2) start++;
    start = Math.max(0, (start - 0.002 * sr) | 0);
  }
  const step = (sr * speed) / RATE,
    count = Math.min(length * RATE, (x.length - start) / step) | 0;
  const y = new Float32Array(count);
  // Averages the samples it steps over, which keeps the 96 kHz recordings clean at 44.1 kHz.
  for (let i = 0; i < count; i++) {
    const p = start + i * step,
      n = Math.max(1, Math.round(step));
    let sum = 0;
    for (let k = 0; k < n; k++) {
      const q = p + k,
        j = q | 0;
      sum += (x[j] ?? 0) + ((x[j + 1] ?? 0) - (x[j] ?? 0)) * (q - j);
    }
    y[i] = sum / n;
  }
  if (low) filter(y, 'low', low);
  if (high) filter(y, 'high', high);
  let peak = 1e-9;
  for (const v of y) peak = Math.max(peak, Math.abs(v));
  // Outdoors, trees send a shot back 0.1 to 0.2 s later: it would sound like a second shot.
  if (dies) for (let i = 0; i < count; i++) y[i] *= Math.exp(-i / RATE / dies);
  const rise = attack * RATE,
    hold = count * (1 - fade);
  for (let i = 0; i < count; i++)
    y[i] *= (gain / peak) * Math.min(1, i / rise) * (i < hold ? 1 : (1 - (i - hold) / (count - hold)) ** 2);
  return { y, at };
}
/** The low push under a shot: a tone that falls. */
function push(gain, from, to, length, at = 0) {
  const y = new Float32Array((length * RATE) | 0);
  let turn = 0;
  for (let i = 0; i < y.length; i++) {
    const age = i / y.length;
    turn += (from * (to / from) ** age) / RATE;
    y[i] = Math.sin(turn * 2 * Math.PI) * gain * Math.min(1, i / 90) * (1 - age) ** 2;
  }
  return { y, at };
}
/** Adds the layers up; `drive` thickens a sound the way a loud gun does in a small room. */
function mix(layers, { level, drive = 1 }) {
  const length = Math.max(...layers.map(({ y, at }) => Math.ceil(at * RATE) + y.length));
  const out = new Float32Array(length);
  for (const { y, at } of layers) {
    const o = Math.round(at * RATE);
    for (let i = 0; i < y.length; i++) out[o + i] += y[i];
  }
  let peak = 0;
  for (let i = 0; i < length; i++) {
    out[i] = Math.tanh(out[i] * drive);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < length; i++) out[i] *= level / peak;
  return out;
}

// ---- The recipes ---------------------------------------------------------------------------------------------------
const CLICK = [
  { of: 'gun:Model 12/K_17P', from: 3.04, length: 0.24 },
  { of: 'gun:Model 12/K_17P', from: 3.9, length: 0.24 },
];
const PUMP = [
  { of: 'gun:Model 12/K_22P', from: 4.18, length: 0.75 },
  { of: 'gun:Model 12/K_22P', from: 3.22, length: 0.75 },
];
const gun = (
  near,
  far,
  { body = 0.55, low = 9000, deep = [0.7, 120, 42, 0.2], length = 0.55, after = () => [], level = 0.95 } = {},
) =>
  near[1]
    .flatMap((n, i) =>
      far[1].map((f, j) =>
        mix(
          [
            piece({ of: 'gun:' + near[0], from: n, shot: true, length: 0.3, low, gain: 1, dies: 0.08 }),
            piece({
              of: 'gun:' + far[0],
              from: f,
              shot: true,
              length,
              low: low * 0.6,
              gain: body,
              fade: 0.75,
              dies: length / 8,
            }),
            push(...deep),
            ...after(i + j),
          ],
          { level, drive: 2.2 },
        ),
      ),
    )
    .slice(0, 4);
const pumped = k => [piece({ ...PUMP[k % 2], at: 0.42, gain: 0.13, low: 4200, high: 180, fade: 0.2 })];
const bigGun = { body: 0.75, low: 7000, deep: [0.95, 95, 32, 0.32], length: 0.6, after: pumped };
const punch = (kind, n, extra = {}) => piece({ of: `pack:impact_punch_${kind}_00${n}`, low: 5000, ...extra });

const SOUNDS = {
  shot: {
    a: () => gun(['AR-15/D_32P', [0.7, 5.64]], ['AR-15/D_24P', [0.54, 3.91]]),
    b: () =>
      gun(['AK-47/C_28P', [0.61, 3.25, 6.1, 9.15]], ['AK-47/C_31P', [4.41]], { body: 0.65, low: 7500 }),
    c: () =>
      gun(['SKS/U_14P', [3.57, 6.75, 10.21, 13.29]], ['SKS/U_19P', [2.61]], {
        body: 0.8,
        low: 6500,
        deep: [0.85, 105, 36, 0.28],
      }),
  },
  pistol: {
    a: () =>
      gun(['Walther PPQ/X_39P', [1.4, 6.44, 10.66]], ['Walther PPQ/X_31P', [1.08]], {
        body: 0.4,
        deep: [0.5, 150, 60, 0.13],
        length: 0.4,
        level: 0.85,
      }),
    b: () =>
      gun(['1911/A_42P', [0.94, 5]], ['1911/A_34P', [1.54, 6.65]], {
        body: 0.5,
        low: 7500,
        deep: [0.6, 130, 50, 0.16],
        length: 0.45,
        level: 0.85,
      }),
    c: () =>
      gun(['Smith & Wesson 642/V_27P', [0.8, 6.21]], ['Smith & Wesson 642/V_22P', [0.67, 5.5]], {
        body: 0.5,
        low: 8000,
        deep: [0.5, 140, 55, 0.14],
        length: 0.4,
        level: 0.85,
      }),
  },
  pump: {
    a: () => gun(['Nova/O_21P', [0.43, 3.46]], ['Nova/O_17P', [0.69, 3.7]], bigGun),
    b: () => gun(['Model 12/K_22P', [0.84, 7.44]], ['Model 12/K_17P', [0.9, 7.05]], bigGun),
    c: () => gun(['CD/H_21P', [0.46, 3.07]], ['CD/H_16P', [0.6, 4.11]], bigGun),
  },
  // A bullet into a body: they are made of something wet.
  hit: {
    a: () =>
      [0, 1, 2].map(n =>
        mix(
          [
            punch('medium', n),
            piece({ of: 'pack:slime_000', gain: 0.45, low: 3500, at: 0.02, speed: 0.9 + n * 0.1 }),
          ],
          { level: 0.55, drive: 1.3 },
        ),
      ),
    b: () => [0, 1, 2].map(n => mix([punch('heavy', n, { speed: 1.1 })], { level: 0.6, drive: 1.5 })),
    c: () =>
      [0.69, 1.25, 2.14].map((from, n) =>
        mix(
          [
            punch('medium', n + 2, { gain: 0.7 }),
            piece({ of: 'pack:slime_001', from, length: 0.35, gain: 0.9, low: 3000 }),
          ],
          { level: 0.55 },
        ),
      ),
  },
  // A bullet into a concrete wall: a dull knock, then crumbs.
  miss: {
    a: () =>
      [0, 1, 2].map(n =>
        mix(
          [
            punch('medium', n, { speed: 1.35, gain: 0.8 }),
            piece({
              of: `pack:explosion_crunch_00${n}`,
              length: 0.4,
              low: 4000,
              high: 300,
              gain: 0.35,
              at: 0.02,
              fade: 0.9,
            }),
          ],
          { level: 0.4 },
        ),
      ),
    b: () =>
      [1, 2, 1].map((n, i) =>
        mix(
          [
            piece({ of: `pack:Break_0${n}`, low: 4500, speed: 0.8 + i * 0.12 }),
            punch('medium', i + 1, { gain: 0.5 }),
          ],
          { level: 0.4 },
        ),
      ),
    c: () =>
      [0, 1, 2].map(n =>
        mix(
          [
            piece({
              of: `pack:explosion_crunch_00${n + 1}`,
              length: 0.3,
              low: 5000,
              high: 200,
              speed: 1.3,
              fade: 0.9,
            }),
          ],
          { level: 0.35 },
        ),
      ),
  },
  blow: {
    a: () =>
      [0, 1, 3, 4].map(n => mix([punch('heavy', n), push(0.6, 110, 45, 0.16)], { level: 0.8, drive: 1.6 })),
    b: () =>
      [0, 1, 2].map(n =>
        mix(
          [
            piece({ of: 'rpg:cloth-heavy', length: 0.22, gain: 0.35, low: 3000 }),
            punch('heavy', n, { at: 0.1, speed: 0.85 }),
            push(0.7, 95, 38, 0.2, 0.1),
          ],
          { level: 0.8, drive: 1.6 },
        ),
      ),
    c: () =>
      [0, 1, 2].map(n =>
        mix([punch('heavy', n), piece({ of: 'pack:slime_000', gain: 0.6, low: 2500, at: 0.05 })], {
          level: 0.75,
          drive: 1.4,
        }),
      ),
  },
  cut: {
    a: () =>
      [0, 1].map(n =>
        mix(
          [0, 1, 2].map(k =>
            piece({
              of: (n + k) % 2 ? 'pack:knife_slice2' : 'pack:knife_slice_',
              low: 4500,
              at: k * 0.2,
              length: 0.4,
              gain: 0.9 - k * 0.15,
              speed: 0.9 + k * 0.05,
            }),
          ),
          { level: 0.24 },
        ),
      ),
    b: () =>
      [0, 1].map(n =>
        mix(
          [0, 1, 2].map(k =>
            piece({ of: 'rpg:cloth', low: 5000, at: k * 0.17, speed: 1.3 - k * 0.1 + n * 0.1, length: 0.3 }),
          ),
          { level: 0.24 },
        ),
      ),
    c: () =>
      [0, 1].map(n =>
        mix(
          [
            piece({ of: n ? 'pack:knife_slice2' : 'pack:knife_slice_', low: 3500, speed: 0.75 }),
            piece({ of: 'rpg:cloth-heavy', low: 2500, gain: 0.6, at: 0.12 }),
          ],
          { level: 0.24 },
        ),
      ),
  },
  flame: {
    a: () =>
      [3, 4].map(n =>
        mix(
          [
            piece({ of: `pack:Fire Spell Impact ${n}`, low: 5000, speed: 0.85 }),
            piece({ of: 'pack:low_frequency_explosion_000', low: 400, gain: 0.8, attack: 0.1 }),
            piece({
              of: 'pack:Fire Spell Impact 5',
              low: 3000,
              gain: 0.5,
              at: 0.25,
              attack: 0.15,
              speed: 0.75,
            }),
          ],
          { level: 0.85, drive: 1.5 },
        ),
      ),
    b: () =>
      [1, 2].map(n =>
        mix(
          [
            piece({ of: `pack:Fire Spell Impact ${n}`, low: 5000, length: 2.6 }),
            piece({ of: 'pack:low_frequency_explosion_000', low: 300, gain: 0.7, attack: 0.08 }),
          ],
          { level: 0.85, drive: 1.5 },
        ),
      ),
    c: () =>
      [0, 1].map(n =>
        mix(
          [0, 0.35, 0.7, 1.05].map((at, k) =>
            piece({
              of: `pack:explosion_crunch_00${1 + ((k + n) % 4)}`,
              low: 1800,
              attack: 0.18,
              speed: 0.55,
              length: 1.3,
              gain: 0.8 - k * 0.12,
              at,
              fade: 0.8,
            }),
          ),
          { level: 0.85, drive: 1.4 },
        ),
      ),
  },
  // The trigger clicks on nothing, twice.
  jam: {
    a: () =>
      [0, 1].map(n =>
        mix(
          [
            piece({ ...CLICK[n], low: 3500, high: 200 }),
            piece({ ...CLICK[1 - n], low: 3000, high: 200, at: 0.21, gain: 0.8 }),
          ],
          { level: 0.2 },
        ),
      ),
    b: () => [0, 1].map(n => mix([piece({ ...PUMP[n], low: 3500, high: 200, speed: 1.2 })], { level: 0.2 })),
    c: () =>
      [0, 1].map(n =>
        mix(
          [0, 0.13, 0.26].map((at, k) =>
            piece({ ...CLICK[n], length: 0.12, low: 2800, high: 200, at, gain: 1 - k * 0.2 }),
          ),
          { level: 0.2 },
        ),
      ),
  },
  // A gun brought to the shoulder: cloth, then one soft click.
  ready: {
    a: () =>
      [0, 1].map(n =>
        mix(
          [
            piece({ of: 'rpg:cloth-heavy', low: 3500, gain: 0.8, speed: 1 + n * 0.1 }),
            piece({ ...CLICK[n], low: 2800, high: 200, at: 0.2, gain: 0.7 }),
          ],
          { level: 0.14 },
        ),
      ),
    b: () => [0, 1].map(n => mix([piece({ ...CLICK[n], low: 2800, high: 200 })], { level: 0.14 })),
    c: () =>
      [0, 1].map(n => mix([piece({ of: 'rpg:cloth', low: 3500, speed: 0.9 + n * 0.1 })], { level: 0.14 })),
  },
  shock: {
    a: () => [mix([piece({ of: 'pack:Retro Electric Sparks 01', low: 4500, length: 0.9 })], { level: 0.27 })],
    b: () => [mix([piece({ of: 'pack:Lightning Spell Impact 3', low: 4500, length: 1.3 })], { level: 0.3 })],
    c: () => [mix([piece({ of: 'pack:ElectricExplosion', low: 3500, length: 1.2 })], { level: 0.27 })],
  },
};

function wavFile(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}
const all = root + 'dessins/sons/',
  game = root + 'art/sons/';
for (const folder of [all, game]) {
  mkdirSync(folder, { recursive: true });
  for (const f of globSync(folder + '*.mp3')) rmSync(f);
}
const jobs = [];
for (const [name, versions] of Object.entries(SOUNDS))
  for (const [version, make] of Object.entries(versions))
    make().forEach((x, i) => {
      const file = `${all}${name}-${version}-${i + 1}`;
      writeFileSync(file + '.wav', wavFile(x));
      jobs.push({ file, name, chosen: CHOICE[name] === version, take: i + 1 });
    });
const run = promisify(execFile);
await Promise.all(
  Array.from({ length: Math.min(6, cpus().length) }, async () => {
    for (let job; (job = jobs.pop());) {
      await run('gst-launch-1.0', [
        '-q',
        'filesrc',
        `location=${job.file}.wav`,
        '!',
        'wavparse',
        '!',
        'audioconvert',
        '!',
        'lamemp3enc',
        'target=bitrate',
        'cbr=true',
        'bitrate=96',
        'mono=true',
        'encoding-engine-quality=high',
        '!',
        'xingmux',
        '!',
        'filesink',
        `location=${job.file}.mp3`,
      ]);
      rmSync(job.file + '.wav');
      if (job.chosen) copyFileSync(job.file + '.mp3', `${game}${job.name}-${job.take}.mp3`);
    }
  }),
);
console.log(globSync(all + '*.mp3').length, 'sounds,', globSync(game + '*.mp3').length, 'in the game');
