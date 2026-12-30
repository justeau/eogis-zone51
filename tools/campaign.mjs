// Plays the whole descent many times: node tools/campaign.mjs [campaigns] [games kept from: 1 = clumsy, 3 = good player]
import { fork } from 'node:child_process';
import { PLANS } from '../plans/index.mjs';
import { goDown, newCampaign, tryAgain, usualSquad } from '../src/campaign.js';
import { play } from '../test/bot.mjs';
const [count = '2', skill = '3', only = 'both', level, part] = process.argv.slice(2);
const until = Date.now() + 50000; // unfinished campaigns are told as such
if (!level) {
  for (const l of only === 'both' ? ['easy', 'normal'] : [only])
    for (let p = 0; p < (only === 'both' ? 4 : 8); p++)
      fork(new URL(import.meta.url).pathname, [count, skill, only, l, String(p)]);
} else {
  const out = [];
  for (let n = 0; n < Number(count); n++) {
    let c = newCampaign(level),
      again = 0,
      back = 0;
    const sizes = [];
    let seed = (Number(part) * 1000 + n + 1) * 104729;
    const lostAt = {};
    while (!c.done && again < 60 && Date.now() < until) {
      // A good player does better than one automatic game: keep the best of a few.
      const tries = Array.from({ length: Number(skill) }, (_, i) =>
        play({
          plan: PLANS[c.number],
          level,
          seed: (seed += 7919),
          style: i % 2 ? 'careful' : 'rush',
          squad: usualSquad(c),
          fakes: c.fakes,
          lost: c.lost,
        }),
      );
      const best = tries.sort(
        (a, b) => (b.over === 'won') - (a.over === 'won') || b.units.length - a.units.length,
      )[0];
      if (best.over === 'won') {
        c = goDown(c, best);
        if ([6, 11, 16, 21].includes(c.number)) sizes.push(c.roster.length);
      } else {
        const before = c.number;
        lostAt[before] = (lostAt[before] ?? 0) + 1;
        c = tryAgain(c);
        again++;
        if (c.number < before) back++;
      }
    }
    out.push(
      `${c.done ? 'END' : 'floor ' + c.number} left ${sizes.join('/')} again ${again} back ${back} lost at ${JSON.stringify(lostAt)}`,
    );
  }
  console.log(
    `${level} ${part}: ${out.filter(l => l.startsWith('END')).length}/${count} finished\n   ${out.slice(0, 4).join('\n   ')}`,
  );
}
