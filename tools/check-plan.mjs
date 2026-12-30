// Checks a floor: node tools/check-plan.mjs floor-01
import { cellsOf, MODELS } from '../src/pieces.js';
const floor = (await import(`../plans/${process.argv[2]}.mjs`)).default;
const key = ([x, y]) => x + ',' + y;
const owner = new Map();
floor.pieces.forEach((piece, i) =>
  cellsOf(piece).forEach(c => {
    if (owner.has(key(c))) throw new Error(`pieces ${owner.get(key(c)) + 1} and ${i + 1} overlap at ${c}`);
    owner.set(key(c), i);
  }),
);
/** Steps from one square to all others; diagonals count one, but never between two walls. */
function steps(from) {
  const far = new Map([[key(from), 0]]);
  for (const queue = [from]; queue.length;) {
    const [x, y] = queue.shift();
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const next = [x + dx, y + dy];
        if (!owner.has(key(next)) || far.has(key(next))) continue;
        if (dx && dy && !owner.has(key([x + dx, y])) && !owner.has(key([x, y + dy]))) continue;
        far.set(key(next), far.get(key([x, y])) + 1);
        queue.push(next);
      }
  }
  return far;
}
const start = steps(floor.start[0]);
console.log('squares', owner.size, 'reached', start.size, start.size === owner.size ? 'OK' : 'BROKEN');
const count = {};
for (const [model] of floor.pieces) count[MODELS[model].name] = (count[MODELS[model].name] ?? 0) + 1;
console.log(floor.pieces.length, 'pieces', count);
for (const mark of [
  ...floor.doors.map(d => d.at),
  ...floor.entries,
  ...floor.start,
  ...(floor.badge ? [floor.badge] : []),
  floor.exit,
])
  if (!owner.has(key(mark))) throw new Error('outside: ' + mark);
const aim = floor.badge ?? floor.exit;
if (floor.badge)
  console.log(
    'start to badge',
    start.get(key(floor.badge)),
    '| badge to exit',
    steps(floor.badge).get(key(floor.exit)),
  );
console.log('start to exit', start.get(key(floor.exit)));
for (const e of floor.entries) {
  const s = steps(e);
  console.log(
    'entry',
    e,
    'to goal',
    s.get(key(aim)),
    'to start',
    s.get(key(floor.start[0])),
    'to exit',
    s.get(key(floor.exit)),
  );
}
for (const c of floor.collapse?.shown ?? [])
  if (owner.has(key(c))) throw new Error('shown by the plan and real: ' + c);
const xs = [...owner.keys()].map(k => k.split(',').map(Number));
console.log('size', Math.max(...xs.map(c => c[0])) + 1, 'x', Math.max(...xs.map(c => c[1])) + 1);
let mirror = 0;
const w = Math.max(...xs.map(c => c[0]));
for (const [x, y] of xs) if (owner.has(key([w - x, y]))) mirror++;
console.log('squares unchanged in the mirror', Math.round((100 * mirror) / xs.length) + '%');
for (let y = 0; y < 24; y++)
  console.log(
    Array.from({ length: w + 1 }, (_, x) =>
      floor.doors.some(d => key(d.at) === key([x, y]))
        ? '+'
        : floor.entries.some(e => key(e) === key([x, y]))
          ? 'E'
          : owner.has(key([x, y]))
            ? 'o'
            : '.',
    ).join(''),
  );
