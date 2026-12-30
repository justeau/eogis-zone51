import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRIES,
  campaignAt,
  endingOf,
  goDown,
  mustChoose,
  newCampaign,
  tryAgain,
  usualSquad,
} from '../src/campaign.js';

const result = (roles, { dead = [], fakes = [], came = roles.concat(dead), lost = [] } = {}) => ({
  units: roles.map(role => ({ role, fake: fakes.includes(role) })),
  deadRoles: dead,
  came,
  lost,
});

test('the dead stay dead, and relief comes when too few are left', () => {
  const c = goDown(
    newCampaign('normal'),
    result(['chef'], { dead: ['fusilier1', 'fusilier2', 'flammes', 'bouclier'] }),
  );
  assert.equal(c.number, 2);
  assert.equal(c.roster.length, 3);
  assert.ok(!c.roster.includes('flammes'));
  assert.deepEqual(c.arrived, ['releve1', 'releve2']);
});

test('those who stayed out of the floor are still there after it', () => {
  const c = campaignAt(12, 'normal');
  assert.ok(mustChoose(c));
  const squad = usualSquad(c);
  const next = goDown(c, result(squad.slice(0, 5), { dead: [squad[5]], came: squad }));
  assert.equal(next.roster.length, c.roster.length - 1);
});

test('no try left: back to the start of the era, with the people of that time', () => {
  let c = { ...newCampaign('easy'), number: 5 };
  c = goDown(c, result(['chef', 'fusilier1', 'fusilier2', 'flammes', 'bouclier', 'haddad']));
  assert.equal(c.number, 6);
  c = goDown(c, result(['chef', 'fusilier1'], { dead: ['fusilier2', 'flammes', 'bouclier', 'haddad'] }));
  for (let i = 0; i < TRIES; i++) {
    c = tryAgain(c);
    assert.equal(c.number, 7);
  }
  c = tryAgain(c);
  assert.equal(c.number, 6);
  assert.equal(c.roster.length, 6);
  assert.equal(c.tries, TRIES);
});

test('three endings', () => {
  const at20 = campaignAt(20, 'easy');
  const end = (...args) => endingOf(goDown({ ...at20, roster: usualSquad(at20) }, result(...args)));
  assert.equal(end(['chef', 'novak'], { came: usualSquad(at20) }), 'real');
  assert.equal(end(['chef', 'novak'], { came: usualSquad(at20), fakes: ['novak'] }), 'copy');
  assert.equal(end(['chef'], { came: usualSquad(at20) }), 'alone');
});

test('nobody joins without a word: a meeting is written for each, in both languages', async () => {
  globalThis.matchMedia ??= () => ({ matches: false });
  const { ALL_TEXT } = await import('../src/text.js');
  for (const { meets } of Object.values(ALL_TEXT)) {
    assert.equal(meets.relief.length, 4);
    for (let number = 2; number <= 20; number++)
      for (const role of campaignAt(number, 'normal').arrived)
        assert.ok(role.startsWith('releve') || meets[role]?.length >= 3, `${number}: ${role}`);
  }
});
