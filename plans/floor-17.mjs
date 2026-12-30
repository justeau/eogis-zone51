// Floor 17, the reception again: floor 1 in a mirror. The lift is a trap; the real way down hides behind the lockers.
import first from './floor-01.mjs';
import { cellsOf } from '../src/pieces.js';
const added = [['couloir', 1, 18, 0, null, [[1, 18]]], ['salle', 0, 19, 0, 'Escalier', [0, 1, 2].flatMap((x) => [19, 20, 21].map((y) => [x, y]))]];
const pieces = [...first.pieces, ...added];
const cells = pieces.map(cellsOf);
const width = Math.max(...cells.flat().map((c) => c[0]));
const flip = ([x, ...rest]) => [width - x, ...rest];
const floor = new Set(cells.flat().map(String));
export default {
  number: 17, wall: null, sealed: true,
  pieces: pieces.map((p, i) => { const flipped = cells[i].map(flip); return [i < first.pieces.length ? (p[4] ? 'salle' : 'couloir') : p[0], Math.min(...flipped.map((c) => c[0])), p[2], 0, p[4], flipped]; }),
  doors: first.doors.map((d) => { const across = floor.has(String([d.at[0] - 1, d.at[1]])) && floor.has(String([d.at[0] + 1, d.at[1]])); const [a = null, b = null] = d.signs; return { at: flip(d.at), signs: across ? [b, a] : [a, b] }; }),
  entries: first.entries.map(flip), start: [...first.start, [7, 22]].map(flip), exit: flip([1, 20]), trap: flip([1, 1]),
  unlisted: [first.pieces.length, first.pieces.length + 1],
  blocks: [[...flip([1, 18]), 'wall']],
  tasks: [{ id: '1', at: flip([6, 6]), cost: 1, need: true, kind: 'phone', unblocks: [flip([1, 18])], lights: [] }],
  pile: [5, 4, 3], bestiary: { staff: 2, dog: 1 }, pace: { start: 0, quiet: 0, from: 5 },
  lamps: { ...first.lamps, [first.pieces.length + 1]: 'warm' }, skins: { [first.pieces.length + 1]: 'escalier' }, twist: { on: 'task:1' },
};
