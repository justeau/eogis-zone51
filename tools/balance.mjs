// Plays many games to set the difficulty, one process per floor: node tools/balance.mjs [games] [floors, as 3-10] [squad size]
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { PLANS } from '../plans/index.mjs';
import { SQUAD } from '../src/squad.js';
import { play } from '../test/bot.mjs';

const [games = '100', floors = '1-20', size = '5', only] = process.argv.slice(2);
/** Who may be there on each floor: the first five, then the people who joined on the way. */
const JOIN = { haddad: 5, silva: 11, petrov: 16, novak: 4, ferrer: 8, whitlock: 10, aronsen: 14 };
export const available = floor => SQUAD.map(m => m.role).filter((role, i) => i < 5 || JOIN[role] <= floor);
if (!only) {
  const [from, to = from] = floors.split('-').map(Number);
  const todo = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const run = () => {
    const n = todo.shift();
    if (n) fork(new URL(import.meta.url).pathname, [games, floors, size, String(n)]).on('exit', run);
  };
  for (let i = 0; i < Math.min(8, availableParallelism() - 3); i++) run();
} else {
  const plan = PLANS[only];
  const parts = [];
  for (const [level, style] of [
    ['easy', 'rush'],
    ['easy', 'careful'],
    ['normal', 'rush'],
    ['normal', 'careful'],
  ]) {
    const sum = { won: 0, turns: 0, saved: 0, stuck: 0, late: 0, killed: 0 };
    for (let seed = 1; seed <= Number(games); seed++) {
      const all = available(plan.number);
      const squad = all
        .map((role, i) => ({ role, rank: (i * 7 + seed * 5) % all.length }))
        .sort((a, b) => a.rank - b.rank)
        .slice(0, Number(size))
        .map(m => m.role);
      const b = play({ plan, squad, level, seed: seed * 7919, style });
      if (b.over === 'won') {
        sum.won++;
        sum.turns += b.turn;
        sum.saved += b.units.length;
      } else if (b.over === 'late') sum.late++;
      else if (!b.over) sum.stuck++;
      sum.killed += b.killed;
    }
    parts.push(
      `${level[0]}/${style[0]} ${String(Math.round((100 * sum.won) / games)).padStart(3)}% ${(sum.turns / sum.won).toFixed(0).padStart(2)}t saved ${(sum.saved / sum.won).toFixed(1)}${sum.stuck ? ` STUCK ${sum.stuck}` : ''}${sum.late ? ` late ${sum.late}` : ''} k${(sum.killed / games).toFixed(0)}`,
    );
  }
  console.log(`${only.padStart(2)} | ${parts.join(' | ')}`);
}
