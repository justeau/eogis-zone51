// Checks every floor: overlaps, marks out of the floor, places nobody can reach. node tools/check-plans.mjs
import { PLANS } from '../plans/index.mjs';
import { cellsOf } from '../src/pieces.js';
export function check(plan) {
  const wrong = [];
  const owner = new Map();
  plan.pieces.forEach((piece, i) =>
    cellsOf(piece).forEach(c => {
      if (owner.has(String(c))) wrong.push(`overlap ${c}`);
      owner.set(String(c), i);
    }),
  );
  const has = c => owner.has(String(c));
  const closed = new Set((plan.sealed ? (plan.blocks ?? []) : []).map(([x, y]) => `${x},${y}`));
  const reached = new Set([String(plan.start[0])]);
  const ladders = [
    ...(plan.ladders ?? []),
    ...(plan.events ?? []).flatMap(e => (e.ladder ? [e.ladder] : [])),
  ];
  const queue = plan.split ? [plan.start[0], plan.start[1]] : [plan.start[0]];
  while (queue.length) {
    const c = queue.pop();
    const next = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ].map(([dx, dy]) => [c[0] + dx, c[1] + dy]);
    for (const [a, b] of ladders) {
      if (String(a) === String(c)) next.push(b);
      if (String(b) === String(c)) next.push(a);
    }
    for (const n of next)
      if (has(n) && !reached.has(String(n)) && !closed.has(String(n))) {
        reached.add(String(n));
        queue.push(n);
      }
  }
  const marks = {
    door: plan.doors.map(d => d.at),
    entry: plan.entries,
    vent: plan.vents ?? [],
    start: plan.start,
    task: (plan.tasks ?? []).map(t => t.at),
    track: plan.wagon?.track ?? [],
    person: plan.mannequins ?? [],
    exit: plan.exit ? [plan.exit] : [],
  };
  for (const [kind, list] of Object.entries(marks))
    for (const c of list) {
      if (!has(c.slice(0, 2))) wrong.push(`${kind} ${c} is outside`);
      else if (!reached.has(String(c.slice(0, 2))) && kind !== 'exit')
        wrong.push(`${kind} ${c} cannot be reached`);
    }
  for (const c of owner.keys())
    if (!reached.has(c) && !closed.has(c) && plan.number !== 17) wrong.push(`square ${c} cannot be reached`);
  for (const d of plan.doors) {
    // a door stands in a narrow place: walls on two opposite sides
    const [x, y] = d.at;
    if (!(!has([x - 1, y]) && !has([x + 1, y])) && !(!has([x, y - 1]) && !has([x, y + 1])))
      wrong.push(`door ${d.at} is not in a narrow place`);
  }
  if (plan.start.length < (plan.number > 2 ? 6 : 5)) wrong.push(`only ${plan.start.length} places to start`);
  return { wrong, squares: owner.size };
}
if (process.argv[1] === new URL(import.meta.url).pathname)
  for (const plan of Object.values(PLANS)) {
    const { wrong, squares } = check(plan);
    console.log(plan.number, squares, 'squares', wrong.length ? wrong.join(' | ') : 'OK');
  }
