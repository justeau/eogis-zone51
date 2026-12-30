// Weapons and blows are real recordings (public domain, see art/sons/ORIGINES.txt); everything else is computed by the
// browser: filtered noise and low tones. Both go through the echo of a corridor.
import { onSettings, settings } from './settings.js';

let audio, effects, guns, music, hall, hiss, tension;
/** Recordings by sound name: { pistol: [take, take…] }. Empty until decoded; the computed sound stands in meanwhile. */
const takes = {};
const lastTake = {};

export function startSound() {
  if (audio) return audio.resume();
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  audio = new Audio();
  build(audio);
  loadTakes(window.PACKED.sounds);
  setInterval(() => {
    if (audio.state === 'running') far();
  }, 7000);
}
export const pauseSound = paused => audio && (paused ? audio.suspend() : audio.resume());

/** Plugs everything into `context` (the tests give one that computes without a loudspeaker). */
export function build(context) {
  audio = context;
  const out = audio.createDynamicsCompressor();
  out.connect(audio.destination);
  effects = audio.createGain();
  music = audio.createGain();
  effects.connect(out);
  // Gunshots have their own way out: the general compressor would flatten them to the level of a click.
  guns = audio.createGain();
  const limit = audio.createDynamicsCompressor();
  limit.threshold.value = -5;
  limit.knee.value = 4;
  limit.attack.value = 0.001;
  limit.release.value = 0.12;
  guns.connect(limit).connect(audio.destination);
  music.connect(out);
  hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // The corridor: a tail of noise that dies away and gets duller.
  const tail = audio.createBuffer(2, audio.sampleRate * 1.7, audio.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = tail.getChannelData(c);
    let dull = 0;
    for (let i = 0; i < d.length; i++) {
      const age = i / d.length;
      dull += (Math.random() * 2 - 1 - dull) * (0.55 - 0.45 * age);
      d[i] = dull * (1 - age) ** 3.2;
    }
  }
  hall = audio.createConvolver();
  hall.buffer = tail;
  const wet = audio.createGain();
  wet.gain.value = 0.5;
  hall.connect(wet).connect(effects);
  ambience();
  volumes();
  onSettings(volumes);
}
/** Turns the recordings (MP3 in base64, named "pistol-1", "pistol-2"…) into something playable. A phone that cannot read one keeps the computed sound. */
export async function loadTakes(recordings) {
  await Promise.all(
    Object.entries(recordings).map(async ([file, data]) => {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      const name = file.replace(/-\d+$/, '');
      try {
        const buffer = await audio.decodeAudioData(bytes.buffer);
        // MP3 adds a short silence at the start: skipped, or the shot would come after the flash.
        const start = buffer.getChannelData(0).findIndex(v => Math.abs(v) > 0.01);
        (takes[name] ??= []).push({ buffer, start: Math.max(0, start / buffer.sampleRate - 0.002) });
      } catch {
        /* computed sound instead */
      }
    }),
  );
}
function volumes() {
  if (!audio) return;
  effects.gain.value = 2.6 * (settings.effects / 100) ** 1.5;
  guns.gain.value = 1.9 * (settings.effects / 100) ** 1.5;
  music.gain.value = (settings.music / 100) ** 1.5;
}

function ambience() {
  const drone = (frequency, volume, detune = 0) => {
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = frequency;
    o.detune.value = detune;
    g.gain.value = volume;
    o.connect(g).connect(music);
    o.start();
    return g;
  };
  drone(100, 0.012);
  drone(200, 0.006); // the neon tubes
  drone(41, 0.11);
  drone(41.4, 0.11); // two close low notes that beat slowly
  const air = noise(320, 'lowpass', 0.5, music);
  air.gain.gain.value = 0.05;
  // The dread: two notes that rub, louder when copies are in sight.
  tension = audio.createGain();
  tension.gain.value = 0;
  tension.connect(music);
  for (const [f, v] of [
    [58.3, 0.16],
    [61.7, 0.16],
    [116.5, 0.05],
    [87, 0.07],
    [174.6, 0.03],
    [185, 0.03],
  ]) {
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.value = v;
    o.connect(g).connect(tension);
    o.start();
  }
}
/** From 0 (quiet) to 1 (surrounded). */
export function setTension(level) {
  tension?.gain.setTargetAtTime(level, audio.currentTime, 1.2);
}

function noise(frequency, type, quality, out) {
  const source = audio.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = quality;
  const gain = audio.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(out);
  source.start(0, Math.random());
  return { source, filter, gain };
}
/** Where a sound comes from: -1 left, 1 right, and how far. */
function place(side = 0, distance = 0, way = effects) {
  const pan = audio.createStereoPanner();
  pan.pan.value = Math.max(-0.85, Math.min(0.85, side));
  const level = audio.createGain();
  level.gain.value = 1 / (1 + distance * 0.16);
  level.connect(pan);
  pan.connect(way);
  pan.connect(hall);
  return level;
}
function burst(
  out,
  volume,
  seconds,
  from,
  to,
  { type = 'lowpass', late = 0, attack = 0.003, quality = 0.7 } = {},
) {
  const now = audio.currentTime + late;
  const { source, filter, gain } = noise(from, type, quality, out);
  filter.frequency.setValueAtTime(from, now);
  filter.frequency.exponentialRampToValueAtTime(to, now + seconds);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0005, now + seconds);
  source.stop(now + seconds + 0.02);
}
function tone(out, volume, seconds, from, to, { type = 'sine', late = 0, attack = 0.004 } = {}) {
  const now = audio.currentTime + late;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, now);
  o.frequency.exponentialRampToValueAtTime(to, now + seconds);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(volume, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, now + seconds);
  o.connect(g).connect(out);
  o.start(now);
  o.stop(now + seconds + 0.02);
}

const SOUNDS = {
  click(o) {
    tone(o, 0.35, 0.05, 420, 300);
  },
  confirm(o) {
    tone(o, 0.12, 0.07, 330, 330);
    tone(o, 0.12, 0.1, 495, 495, { late: 0.06 });
  },
  refuse(o) {
    tone(o, 0.4, 0.16, 210, 140);
  },
  step(o) {
    const v = 0.8 + Math.random() * 0.4;
    burst(o, 0.55 * v, 0.1, 900 * v, 160);
    tone(o, 0.5 * v, 0.07, 105, 55);
    burst(o, 0.035, 0.12, 2600, 1300, { type: 'bandpass', late: 0.04 });
  },
  shuffle(o) {
    burst(o, 0.18, 0.24, 420, 160, { attack: 0.08 });
    tone(o, 0.16, 0.1, 78, 44, { late: 0.05 });
  },
  turn(o) {
    burst(o, 0.2, 0.14, 1500, 600, { type: 'bandpass', attack: 0.04 });
  },
  door(o) {
    burst(o, 0.3, 0.5, 260, 1100, { attack: 0.06 });
    tone(o, 0.3, 0.5, 62, 88, { attack: 0.05 });
    tone(o, 0.35, 0.16, 95, 42, { late: 0.42 });
  },
  bang(o) {
    for (const late of [0, 0.19, 0.34]) {
      tone(o, 0.7, 0.24, 92, 38, { late });
      burst(o, 0.24, 0.14, 500, 110, { late });
    }
  },
  shot(o) {
    burst(o, 0.95, 0.055, 5200, 1500);
    burst(o, 0.75, 0.32, 1500, 110);
    tone(o, 0.85, 0.17, 165, 42);
  },
  pistol(o) {
    SOUNDS.shot(o);
  },
  pump(o) {
    SOUNDS.shot(o);
    SOUNDS.shot(o);
  },
  ready(o) {
    SOUNDS.jam(o);
  }, // a weapon raised, for those who stand watch
  shock(o) {
    SOUNDS.jam(o);
  }, // electric water
  miss(o) {
    burst(o, 0.18, 0.16, 1500, 380, { type: 'bandpass', late: 0.09 });
  },
  paws(o) {
    for (const late of [0, 0.07, 0.17, 0.24]) burst(o, 0.22, 0.05, 1500, 500, { late });
    tone(o, 0.12, 0.3, 74, 60, { type: 'triangle', attack: 0.1 });
  }, // a dog: four quick steps and a low growl
  heavy(o) {
    tone(o, 0.85, 0.3, 70, 28);
    burst(o, 0.4, 0.2, 380, 80);
    burst(o, 0.12, 0.5, 700, 200, { late: 0.1, attack: 0.05 });
  }, // the brute
  scrape(o) {
    for (const late of [0, 0.09, 0.21])
      burst(o, 0.16, 0.12, 700, 1500, { type: 'bandpass', late, attack: 0.04, quality: 1.5 });
  }, // nails on concrete
  splash(o) {
    burst(o, 0.4, 0.28, 700, 1700, { type: 'bandpass', attack: 0.03 });
    burst(o, 0.25, 0.4, 420, 200, { late: 0.05 });
  },
  roll(o) {
    burst(o, 0.45, 0.45, 220, 130, { attack: 0.08 });
    tone(o, 0.35, 0.4, 52, 46, { attack: 0.08 });
  },
  water(o) {
    burst(o, 0.7, 2.6, 240, 900, { attack: 0.7 });
    tone(o, 0.4, 2.4, 44, 60, { attack: 0.8 });
  },
  collapse(o) {
    for (let i = 0; i < 6; i++) {
      const late = i * 0.16 + Math.random() * 0.1;
      tone(o, 0.6, 0.35, 80 - i * 5, 26, { late });
      burst(o, 0.45, 0.4, 900 - i * 90, 90, { late });
    }
  },
  cut(o) {
    for (const late of [0, 0.18, 0.36])
      burst(o, 0.3, 0.12, 1800, 500, { type: 'bandpass', late, attack: 0.02 });
  },
  hit(o) {
    burst(o, 0.4, 0.13, 620, 130, { late: 0.05 });
    tone(o, 0.42, 0.16, 125, 48, { late: 0.05 });
  },
  dissolve(o) {
    burst(o, 0.26, 0.9, 950, 110, { late: 0.12, attack: 0.1 });
    for (let i = 0; i < 7; i++)
      tone(o, 0.07, 0.09, 180 + Math.random() * 220, 420 + Math.random() * 260, {
        late: 0.2 + Math.random() * 0.6,
      });
  },
  jam(o) {
    burst(o, 0.25, 0.04, 1300, 700);
    burst(o, 0.25, 0.05, 1000, 500, { late: 0.12 });
  },
  flame(o) {
    burst(o, 0.8, 1.9, 300, 950, { attack: 0.16 });
    burst(o, 0.4, 2.2, 1900, 380, { attack: 0.3 });
    tone(o, 0.4, 1.2, 58, 36, { attack: 0.1 });
  },
  blow(o) {
    burst(o, 0.25, 0.12, 900, 2000, { type: 'bandpass', attack: 0.07 });
    tone(o, 0.6, 0.15, 135, 46, { late: 0.1 });
    burst(o, 0.4, 0.09, 800, 160, { late: 0.1 });
  },
  wounded(o) {
    tone(o, 0.6, 0.2, 110, 40);
    burst(o, 0.35, 0.5, 700, 180, { type: 'bandpass', attack: 0.05, quality: 2 });
    for (const late of [0.5, 0.72, 1.25, 1.47]) tone(o, 0.5, 0.16, 62, 38, { late });
  },
  dead(o) {
    burst(o, 0.45, 1.4, 3200, 1800, { type: 'bandpass', quality: 0.4 });
    tone(o, 0.5, 1.6, 82, 30, { late: 0.1 });
  },
  reveal(o) {
    tone(o, 0.42, 0.9, 98, 92, { type: 'triangle' });
    tone(o, 0.36, 0.9, 104, 110, { type: 'triangle' });
    burst(o, 0.3, 0.4, 260, 1500, { attack: 0.22 });
  },
  echo(o) {
    tone(o, 0.24, 0.5, 340, 310);
    tone(o, 0.09, 0.5, 340, 310, { late: 0.32 });
  },
  rise(o) {
    tone(o, 0.5, 2.4, 46, 74, { type: 'triangle', attack: 0.9 });
    tone(o, 0.4, 2.4, 49, 79, { type: 'triangle', attack: 0.9 });
    burst(o, 0.24, 1.6, 200, 700, { attack: 0.8 });
  },
  badge(o) {
    tone(o, 0.17, 0.09, 523, 523);
    tone(o, 0.17, 0.2, 784, 784, { late: 0.1 });
  },
  turnStart(o) {
    tone(o, 0.14, 0.25, 196, 196);
    tone(o, 0.12, 0.4, 294, 294, { late: 0.12 });
  },
  theirs(o) {
    tone(o, 0.35, 0.9, 65, 49, { type: 'triangle', attack: 0.05 });
  },
  lift(o) {
    tone(o, 0.45, 3.4, 72, 38, { attack: 0.4 });
    burst(o, 0.35, 3.4, 420, 130, { attack: 0.5 });
    tone(o, 0.5, 0.3, 80, 40);
  },
};
export const SOUND_NAMES = Object.keys(SOUNDS);
const GUNS = /^(shot|pistol|pump)/;
/** Plays one take, never the same twice in a row, and never at quite the same pitch. */
function playTake(name, out, distance) {
  const list = takes[name];
  let pick = Math.floor(Math.random() * list.length);
  if (pick === lastTake[name]) pick = (pick + 1) % list.length;
  lastTake[name] = pick;
  const source = audio.createBufferSource(),
    dull = audio.createBiquadFilter();
  source.buffer = list[pick].buffer;
  source.playbackRate.value = 0.96 + Math.random() * 0.08;
  // Far away, walls eat the sharp part of a sound first.
  dull.type = 'lowpass';
  dull.frequency.value = Math.max(900, 16000 / (1 + distance * 0.35));
  source.connect(dull).connect(out);
  source.start(0, list[pick].start);
}
/** Plays a sound; `side` and `distance` say where it happens. */
export function play(name, side = 0, distance = 0) {
  if (!audio || audio.state === 'suspended' || !settings.effects) return;
  if (!takes[name]?.length) return SOUNDS[name](place(side, distance));
  playTake(name, place(side, distance, GUNS.test(name) ? guns : effects), distance);
}
/** Now and then, something far away. */
function far() {
  if (Math.random() < 0.55 || !settings.music) return;
  const o = audio.createGain();
  o.gain.value = 0.35;
  const pan = audio.createStereoPanner();
  pan.pan.value = Math.random() * 1.6 - 0.8;
  o.connect(pan);
  pan.connect(music);
  pan.connect(hall);
  if (Math.random() < 0.5) tone(o, 0.4, 0.6, 70, 34);
  else burst(o, 0.3, 1.4, 260, 120, { attack: 0.5 });
}
