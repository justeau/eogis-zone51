// The goal must always be somewhere to be seen, except on the floors without a plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS } from '../plans/index.mjs';
import { Battle } from '../src/battle.js';
import { goalOf } from '../src/goal.js';

test('every floor shows where its goal is, and an unknown exit stays unknown', () => {
  for (const plan of Object.values(PLANS)) {
    const battle = new Battle({ plan, seed: 3 });
    const { boxes, words } = goalOf(battle);
    assert.equal(words, 'goalFirst', `${plan.number}`);
    if (plan.hidden) {
      assert.equal(boxes.length, 0, `${plan.number} gives the exit away`);
      continue;
    }
    assert.ok(boxes.length, `${plan.number} shows nothing`);
    for (const [x, y, w, h] of boxes)
      assert.ok(
        x >= 0 && y >= 0 && x + w <= battle.floor.width && y + h <= battle.floor.height,
        `${plan.number}`,
      );
  }
});
test('once the tasks are done, the frame goes to the exit', () => {
  for (const plan of Object.values(PLANS).filter(
    p => p.exit && !p.hidden && p.tasks?.some(it => it.need) && !p.wagon,
  )) {
    const battle = new Battle({ plan, seed: 3 });
    for (const task of battle.tasks) task.done = true;
    battle.known = battle.floor.cells.map(c => c.y * 100 + c.x);
    const {
      boxes: [[x, y, w, h]],
      room,
    } = goalOf(battle);
    assert.equal(room, battle.floor.piece(...plan.exit), `${plan.number}`);
    assert.ok(plan.exit[0] >= x && plan.exit[0] < x + w && plan.exit[1] >= y && plan.exit[1] < y + h);
  }
});
test('the generator comes before the relays', () => {
  const battle = new Battle({ plan: PLANS[13], seed: 3 });
  assert.equal(goalOf(battle).boxes.length, 1);
  battle.tasks.find(it => it.id === '1').done = true;
  assert.equal(goalOf(battle).boxes.length, 3);
});
