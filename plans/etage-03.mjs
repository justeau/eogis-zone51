// Floor 3, the kennel: dogs, and gates that stop them but not the bullets. The straight way to the lift is walled up.
import { drawFloor } from '../src/drawing.js';
export default drawFloor({
  number: 3,
  map: `
    AAA.........NNN
    AAAaaabbbcccNNN
    AAA...b.....NNN
    ......b......d.
    ......b......d.
    ..KKKKKKK....d.
    ..KKKKKKKeeeed.
    ..KKKKKKK....f.
    ..KKKKKKK....f.
    ..g...h......f.
    ..g...h......f.
    ..g..HHHHHH..f.
    iig..HHHHHHkkf.
    ..p..HHHHHH..l.
    ..pmmHHHHHH..l.
    ..q...n......l.
    ..q...n......l.
    ..q...n.....XXX
    ..qqqqnoooooXXX
    ............XXX`,
  marks: `
    SS.............
    SSS+.......+.P.
    S..............
    ...............
    ......+......#.
    ...............
    .........#.....
    ...............
    ...............
    ..#............
    ......+........
    ...............
    E..........#...
    ...............
    ...+.........E.
    ......+........
    .............w.
    ...............
    ..E........+...
    .............X.`,
  rooms: { A: { name: 'Escalier', lamp: 'warm' }, K: { name: 'Chenil', skin: 'chenil', lamp: 'flicker' }, H: { name: 'Dressage', skin: 'chenil' }, N: { name: 'Local électrique', lamp: 'off' }, X: { name: 'Monte-charge', lamp: 'green' }, l: { lamp: 'off' }, f: { lamp: 'flicker' }, q: { lamp: 'red' }, d: { lamp: 'off' }, b: { lamp: 'flicker' } },
  startDir: 1, pile: [6, 4, 2], bestiary: { dog: 1 }, pace: { start: 0, quiet: 0, from: 2 },
  sealed: true, walledUp: true,
  person: { person: 'novak' }, twist: { on: 'turn:3' },
});
