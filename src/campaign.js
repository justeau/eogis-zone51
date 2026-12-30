// The whole descent: who is alive, who joins, how many times a floor can be played again, and the ending.
import { FIRST, MOST, SQUAD } from './squad.js';

export const FLOORS = 20;
export const TRIES = 3; // for each era
export const ERAS = [1, 6, 11, 16]; // first floor of each era
export const eraOf = number => ERAS.filter(n => n <= number).length;
const ALWAYS = { 5: 'haddad', 11: 'silva', 16: 'petrov' }; // those who are waiting at the start of a floor
const OPTIONAL = { novak: 3, ferrer: 7, whitlock: 9, aronsen: 13 }; // those the squad can find, and where
const RELIEF = SQUAD.map(m => m.role).filter(role => role.startsWith('releve')); // soldiers from above, then what is left of the garrison
// Going on alone from floor to floor is no fun, and two people can hardly win: 4 at the start of an era, 3 elsewhere.
const enoughAt = number => (ERAS.includes(number) ? 4 : 3);
const inOrder = roles => SQUAD.map(m => m.role).filter(role => roles.includes(role));

const picture = ({ number, roster, lost, fakes, relief }) =>
  structuredClone({ number, roster, lost, fakes, relief });
export function newCampaign(level) {
  const c = {
    level,
    number: 1,
    roster: [...FIRST],
    lost: [],
    fakes: [],
    relief: 0,
    tries: TRIES,
    arrived: [],
  };
  return { ...c, era: picture(c) };
}
/** To start on any floor: everybody one could have by then. */
export function campaignAt(number, level) {
  const roster = inOrder([
    ...FIRST,
    ...Object.entries(ALWAYS)
      .filter(([n]) => n < number)
      .map(([, r]) => r),
    ...Object.entries(OPTIONAL)
      .filter(([, n]) => n < number)
      .map(([r]) => r),
  ]);
  const c = { ...newCampaign(level), number, roster };
  return { ...arrive(c), picked: true };
}
/** Who joins at the start of the floor. */
function arrive(c) {
  const arrived = [];
  const add = role => {
    if (!c.roster.includes(role) && !c.lost.includes(role)) {
      c.roster = inOrder([...c.roster, role]);
      arrived.push(role);
    }
  };
  if (ALWAYS[c.number]) add(ALWAYS[c.number]);
  while (c.roster.length < enoughAt(c.number) && c.relief < RELIEF.length) add(RELIEF[c.relief++]);
  c.arrived = arrived;
  if (ERAS.includes(c.number) || !c.era) {
    c.tries = TRIES;
    c.era = picture(c);
  }
  return c;
}
export const mustChoose = c => c.roster.length > MOST;
/** The six who go in when nobody chooses. */
export const usualSquad = c => c.roster.slice(0, MOST);

/** The floor is won: counts the dead, the rescued, and goes down. */
export function goDown(c, battle) {
  const came = battle.units.map(u => u.role);
  const gone = [...battle.deadRoles, ...battle.lost.filter(role => !c.lost.includes(role))];
  const stayed = c.roster.filter(role => !battle.came.includes(role));
  const next = {
    ...structuredClone(c),
    number: c.number + 1,
    roster: inOrder([...stayed, ...came]),
    lost: [...new Set([...c.lost, ...gone])],
    fakes: battle.units.filter(u => u.fake).map(u => u.role),
  };
  // The one who was replaced by a copy is dead, but somebody with that face still walks along.
  return next.number > FLOORS ? { ...next, done: true } : arrive(next);
}
/** The floor is lost: again with the same people, or back to the start of the era. */
export function tryAgain(c) {
  const next = structuredClone(c);
  next.arrived = [];
  if (next.tries > 0) {
    next.tries--;
    return next;
  }
  return { ...next, ...structuredClone(next.era), tries: TRIES };
}
/** Which of the three endings: alone, with a copy, or all real. */
export const endingOf = c => (c.roster.length === 1 ? 'alone' : c.fakes.length ? 'copy' : 'real');
