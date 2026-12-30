import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, chance } from '../src/battle.js';
import { play } from './bot.mjs';
import plan from '../plans/floor-01.mjs';
import offices from '../plans/floor-02.mjs';

/** A game with nobody around, to place people by hand. */
function empty() {
  const b = new Battle({ plan, seed: 1 });
  Object.assign(b, { echoes: [], enemies: [], orders: 0 });
  return b;
}
const unit = (b, id) => b.units.find(u => u.id === id);
const enemy = (b, x, y) => {
  const e = { id: b.nextId++, x, y, points: 0, face: 0 };
  b.enemies.push(e);
  return e;
};
const rolls = (b, ...values) => {
  b.die = () => values.shift() ?? 1;
};

test('a soldier sees ahead only, and neither through doors nor through friends', () => {
  const b = empty();
  const u = unit(b, 'chef');
  assert.equal(b.sees(u, 7, 19), true);
  assert.equal(b.sees(u, 7, 17), false, 'shut door');
  assert.equal(b.sees(u, 7, 22), false, 'behind');
  b.doorAt(7, 18).open = true;
  assert.equal(b.sees(u, 7, 12), true);
  Object.assign(unit(b, 'bouclier'), { x: 7, y: 15 });
  assert.equal(b.sees(u, 7, 12), false, 'a friend in the way');
});

test('points first, then orders; turning costs one, going back two', () => {
  const b = empty();
  const u = unit(b, 'chef');
  b.orders = 2;
  assert.equal(b.budget(u), 6);
  b.turnBy(u, 1);
  assert.equal(u.points, 3);
  const back = b.reach(unit(b, 'bouclier')).get('8,23');
  assert.equal(back.cost, 2);
  u.points = 0;
  b.turnBy(u, 1);
  assert.equal(b.orders, 1);
});

test('one free shot after a move, a better second shot, and the odds shown are right', () => {
  const b = empty();
  const u = unit(b, 'chef');
  const e = enemy(b, 7, 19);
  b.doorAt(7, 18).open = true;
  u.freeShot = true;
  rolls(b, 1, 2, 5, 1);
  b.shoot(u, e);
  assert.equal(u.points, 4);
  assert.equal(b.shotTarget(u, e), 5);
  b.shoot(u, e);
  assert.equal(u.points, 3);
  assert.equal(b.enemies.length, 0);
  assert.equal(Math.round(100 * chance(2, 6)), 31);
  assert.equal(Math.round(100 * chance(2, 5)), 56);
});

test('a double jams the gun on watch, and it works again next turn', () => {
  const b = empty();
  const u = unit(b, 'chef');
  b.setWatch(u);
  const e = enemy(b, 7, 19);
  rolls(b, 3, 3);
  b.watchFire(e);
  assert.equal(u.jammed, true);
  b.startTurn();
  assert.equal(u.jammed, false);
});

test('the first blow wounds, the second kills, and the badge falls', () => {
  const b = empty();
  const u = unit(b, 'chef');
  u.badge = true;
  b.hurt(u);
  assert.equal(u.wounded, true);
  b.hurt(u);
  assert.equal(b.units.includes(u), false);
  assert.deepEqual(b.badgeAt, { x: 7, y: 21 });
  assert.deepEqual(b.dead, ['Diallo']);
});

test('attacked from behind, a soldier cannot kill but turns round', () => {
  const b = empty();
  const u = unit(b, 'chef');
  const e = enemy(b, 7, 22);
  rolls(b, 1, 1, 6);
  b.attack(e, u);
  assert.equal(b.enemies.length, 1);
  assert.equal(u.dir, 2);
});

test('fire fills one piece of the map and stops at a shut door', () => {
  const b = empty();
  const u = unit(b, 'flammes');
  Object.assign(u, { x: 7, y: 17 });
  enemy(b, 7, 14);
  enemy(b, 7, 10);
  enemy(b, 7, 8);
  rolls(b, 6, 6, 6);
  assert.equal(b.canFlame(u, 7, 14), true);
  b.flame(u, 7, 14);
  assert.deepEqual(
    b.enemies.map(e => e.y),
    [8],
  );
  assert.equal(b.isBlocked(7, 12), true);
  assert.equal(u.charges, 5);
});

test('the seated guard gets up when somebody comes close', () => {
  const b = empty();
  const u = unit(b, 'chef');
  Object.assign(u, { x: 7, y: 8 });
  b.walk(u, [{ x: 7, y: 7, cost: 1 }]);
  assert.equal(b.seated, null);
  assert.equal(b.enemies[0].badge, true);
  b.kill(b.enemies[0]);
  assert.deepEqual(b.badgeAt, { x: 7, y: 6 });
});

test('badge doors need the badge, and the badge can change hands', () => {
  const b = empty();
  const [a, c] = [unit(b, 'chef'), unit(b, 'fusilier1')];
  Object.assign(a, { x: 6, y: 7, dir: 3 });
  const door = b.doorAt(5, 7);
  assert.equal(b.useDoor(a, door), false);
  Object.assign(c, { x: 7, y: 7, dir: 3, badge: true });
  assert.equal(b.giveBadge(c, a), true);
  assert.equal(b.useDoor(a, door), true);
});

test('leaving saves those in the lift and loses the others', () => {
  const b = empty();
  Object.assign(unit(b, 'chef'), { x: 1, y: 1, badge: true });
  b.leave();
  assert.equal(b.over, 'won');
  assert.equal(b.units.length, 1);
  assert.equal(b.dead.length, 4);
});

test('a saved game goes on with the same luck', () => {
  const a = new Battle({ plan, seed: 42 });
  const b = new Battle({ plan, saved: a.save() });
  for (const x of [a, b]) for (let i = 0; i < 5; i++) x.endTurn();
  assert.deepEqual(a.save(), b.save());
});

test('whole games always end, echoes never stand in view, nobody shares a square', () => {
  for (const level of ['easy', 'normal'])
    for (let seed = 1; seed <= 12; seed++) {
      const b = play({ level, seed, style: seed % 2 ? 'rush' : 'careful', onEvent() {} });
      assert.ok(b.over, `${level} ${seed} never ends`);
      const all = [...b.units, ...b.enemies, ...b.echoes.filter(e => e.x !== undefined)].map(
        w => `${w.x},${w.y}`,
      );
      assert.equal(new Set(all).size, all.length);
      for (const e of b.echoes)
        if (e.x !== undefined && b.over === 'lost') assert.equal(b.isSeen(e.x, e.y), false);
    }
});

test('a door the squad shuts has to be forced, and then it no longer shuts', () => {
  const b = empty();
  const u = unit(b, 'chef');
  Object.assign(u, { x: 7, y: 19 });
  const door = b.doorAt(7, 18);
  b.useDoor(u, door);
  assert.equal(b.holds(door), false);
  b.useDoor(u, door);
  assert.deepEqual([door.open, door.locked, b.holds(door)], [false, true, true]);
  b.openByEnemy(door, true);
  assert.equal(b.canUseDoor(u, door), false);
});

test('an echo stops at a locked door and opens a plain one', () => {
  for (const locked of [false, true]) {
    const b = empty();
    b.doorAt(7, 18).locked = locked;
    b.echoes = [{ id: 99, value: 1, gate: { x: 7, y: 17 }, waited: 0, x: 7, y: 15 }];
    for (const u of b.units) u.y = 23;
    b.random = () => 0.99;
    b.endTurn();
    assert.equal(b.doorAt(7, 18).open, !locked);
  }
});

test('floor 2: survivors only, the lie shows once seen, and leaving needs no badge', () => {
  const b = new Battle({ plan: offices, seed: 3, squad: ['fusilier1', 'bouclier'] });
  Object.assign(b, { echoes: [], enemies: [], orders: 6 });
  assert.deepEqual(
    b.units.map(u => u.name),
    ['Kerr', 'Moreno'],
  );
  assert.deepEqual(b.came, ['fusilier1', 'bouclier']);
  assert.equal(b.seated, null);
  const u = unit(b, 'fusilier1');
  Object.assign(u, { x: 8, y: 1, dir: 1 });
  assert.equal(b.reveal(), false);
  b.useDoor(u, b.doorAt(9, 1));
  assert.equal(b.found, true);
  assert.equal(b.canLeave(), false);
  Object.assign(u, { x: 13, y: 22 });
  b.leave();
  assert.equal(b.over, 'won');
  assert.deepEqual(b.dead, ['Moreno']);
});

test('whole games always end on floor 2, whatever is left of the squad', () => {
  for (const squad of [null, ['chef', 'flammes', 'bouclier'], ['fusilier2']])
    for (let seed = 1; seed <= 6; seed++) {
      const b = play({ plan: offices, level: 'normal', seed, squad, style: seed % 2 ? 'rush' : 'careful' });
      assert.ok(b.over, `${squad} ${seed} never ends`);
    }
});
