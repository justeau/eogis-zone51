// What the deeper floors add: people, vents, water, ladders, cart, roots, falling ground, doubles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/battle.js';
import { key } from '../src/floor.js';
import { play } from './bot.mjs';
import { PLANS } from '../plans/index.mjs';

/** A quiet floor, to place people by hand. */
function quiet(number, options = {}) {
  const b = new Battle({ plan: PLANS[number], seed: 4, ...options });
  Object.assign(b, { echoes: [], enemies: b.enemies.filter(e => e.kind === 'origin'), orders: 6 });
  return b;
}
const taskOf = (b, test) => b.floor.plan.tasks.find(test);
const put = (b, i, [x, y], dir = 0) => Object.assign(b.units[i], { x, y, dir, points: 4 });

test('floor 3: the survivor joins, and the rescue counts', () => {
  const b = quiet(3);
  const task = taskOf(b, it => it.person);
  const u = put(b, 0, task.at); // next to or on the square: both are close enough
  assert.ok(b.doTask(u, task));
  assert.ok(b.units.some(it => it.role === 'novak' && !it.fake));
  assert.equal(b.personAt(...task.at), undefined);
});

test('floor 7: the voice is a trap, nobody joins', () => {
  const b = quiet(7);
  const task = taskOf(b, it => it.voice);
  const before = b.units.length;
  b.doTask(put(b, 0, task.at), task);
  assert.equal(b.units.length, before);
  assert.ok(b.enemies.length >= 1);
});

test('floor 16: the copy joins as a copy, or shows itself when refused', () => {
  for (const refused of [false, true]) {
    const b = quiet(16);
    const task = taskOf(b, it => it.fake);
    b.doTask(put(b, 0, task.at), task, refused ? false : null);
    assert.equal(
      b.units.some(u => u.fake),
      !refused,
    );
    assert.equal(
      b.enemies.some(e => e.kind === 'double'),
      refused,
    );
  }
});

test('floor 6: three vents of five can be shut, and no more', () => {
  const b = quiet(6);
  const task = taskOf(b, it => it.vents);
  const u = put(b, 0, task.at);
  for (const vent of [0, 2, 4]) {
    u.points = 4;
    assert.ok(b.doTask(u, task, vent));
  }
  assert.deepEqual(b.shutVents, [0, 2, 4]);
  assert.equal(b.canDo(u, task), false);
});

test('floor 11: a ladder leads to the other level', () => {
  const b = quiet(11);
  const [top, bottom] = b.ladders[0];
  const u = put(b, 0, top);
  assert.ok(b.climb(u));
  assert.deepEqual([u.x, u.y], bottom);
});

test('floor 12: the cart follows its rails, then rolls alone to the end', () => {
  const b = quiet(12);
  const { track } = b.floor.plan.wagon;
  for (const d of b.doors) d.open = true;
  b.units.length = 1;
  const u = put(b, 0, [track[0][0] - 1, track[0][1]], 1);
  for (let i = 0; i < 60 && !b.isReady(); i++) {
    u.points = 4;
    assert.ok(b.push(u), `stuck at ${b.wagon}`);
  }
  assert.equal(b.wagon, track.length - 1);
});

test('floor 15: the ground falls behind and takes those who stay', () => {
  const b = quiet(15);
  b.random = () => 0.99;
  b.units.length = 2;
  put(b, 0, [6, 1]);
  put(b, 1, b.floor.plan.exit);
  for (let i = 0; i < 12 && b.units.length > 1; i++) {
    b.echoes = [];
    b.enemies = [];
    b.endTurn();
  }
  assert.equal(b.units.length, 1);
  assert.equal(b.blocks[key(6, 1)], 'void');
});

test('floor 17: the lift without a bottom', () => {
  const b = quiet(17);
  const [x, y] = b.floor.plan.trap;
  b.units.length = 2;
  put(b, 0, [x, y]);
  assert.ok(b.inTrap(b.units[0]));
  b.takeTrap();
  assert.equal(b.units.length, 1);
  assert.equal(b.over, null);
});

test('floor 18: the dead of the squad come back, with their own face', () => {
  const b = new Battle({ plan: PLANS[18], seed: 2, squad: ['chef'], lost: ['flammes', 'novak'] });
  const roles = b.echoes
    .map(e => e.role)
    .filter(Boolean)
    .sort();
  assert.deepEqual(roles, ['flammes', 'novak']);
});

test('floor 19: choosing the wrong one keeps a copy and loses the real one', () => {
  for (const right of [true, false]) {
    const b = quiet(19);
    const role = b.units[1].role;
    b.twin = { role, side: 1 };
    b.answerTwin(right ? 1 : 0);
    assert.equal(b.units.find(u => u.role === role).fake, !right);
    assert.equal(b.lost.includes(role), !right);
    assert.equal(b.twin, null);
  }
});

test('floors 5 and 10 end when the time is over', () => {
  for (const number of [5, 10]) {
    const b = quiet(number);
    for (let i = 0; i < 40 && !b.over; i++) {
      b.echoes = [];
      b.enemies = [];
      b.endTurn();
    }
    assert.equal(b.over, 'late');
    assert.equal(b.turn, PLANS[number].deadline);
  }
});

test('a saved game goes on exactly as before, on every floor', () => {
  for (let n = 1; n <= 20; n++) {
    const a = new Battle({ plan: PLANS[n], seed: 11 });
    a.endTurn();
    const b = new Battle({ plan: PLANS[n], saved: JSON.parse(JSON.stringify(a.save())) });
    a.endTurn();
    b.endTurn();
    assert.deepEqual(b.save(), a.save(), `floor ${n}`);
  }
});

for (const [from, to] of [
  [3, 8],
  [9, 14],
  [15, 20],
])
  test(`whole games end on floors ${from} to ${to}`, () => {
    for (let n = from; n <= to; n++)
      for (const [seed, style] of [
        [1, 'rush'],
        [2, 'careful'],
      ]) {
        assert.ok(play({ plan: PLANS[n], level: 'easy', seed, style }).over, `floor ${n} never ends`);
      }
  });
