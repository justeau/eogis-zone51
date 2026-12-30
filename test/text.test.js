// Both languages must say the same things.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

globalThis.matchMedia ??= () => ({ matches: false });
const { ALL_TEXT, percent, t } = await import('../src/text.js');
const { settings } = await import('../src/settings.js');
const { ROLES } = await import('../src/squad.js');

const names = (o, head = '') =>
  Object.entries(o)
    .flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? names(v, head + k + '.')
        : [`${head}${k}:${Array.isArray(v) ? v.length : typeof v}`],
    )
    .sort();

test('French and English have the same entries, of the same kind', () => {
  assert.deepEqual(names(ALL_TEXT.en), names(ALL_TEXT.fr));
  for (const language of ['fr', 'en'])
    assert.deepEqual(Object.keys(ALL_TEXT[language].roles).sort(), Object.keys(ROLES).sort());
});
test('every word used by the screen exists', () => {
  const code = ['main', 'menu', 'feed']
    .map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'))
    .join('\n');
  const used = [...code.matchAll(/\bt\('([\w.]+)'/g)].map(m => m[1]).filter(name => !name.endsWith('.'));
  assert.ok(used.length > 60);
  for (const name of used)
    assert.notEqual(
      name.split('.').reduce((at, part) => at?.[part], ALL_TEXT.fr),
      undefined,
      name,
    );
});
test('every room and sign of the floor has a name in both languages', async () => {
  const plans = Object.values((await import('../plans/index.mjs')).PLANS);
  const rooms = plans
    .flatMap(plan => [...plan.pieces.map(p => p[4]), ...plan.doors.flatMap(d => d.signs ?? [])])
    .filter(Boolean);
  for (const plan of plans)
    for (const name of ['name', 'briefing', 'goalFirst', 'goalThen', 'tipFirst', 'won'])
      for (const language of ['fr', 'en'])
        assert.ok(ALL_TEXT[language].floors[plan.number][name], `${language} ${plan.number}: ${name}`);
  for (const room of rooms)
    for (const language of ['fr', 'en']) assert.ok(ALL_TEXT[language].rooms[room], `${language}: ${room}`);
});
test('numbers and plurals follow the language', () => {
  settings.language = 'fr';
  assert.equal(t('seconds', 1), '1 seconde');
  assert.equal(percent(0.31), '31 %');
  settings.language = 'en';
  assert.equal(t('seconds', 3), '3 seconds');
  assert.equal(percent(0.31), '31%');
});

test('everybody who can join has a role to read, in both languages', async () => {
  const { SQUAD } = await import('../src/squad.js');
  for (const text of Object.values(ALL_TEXT))
    for (const { role } of SQUAD) assert.ok(text.roles[role]?.length >= 2, role);
});
