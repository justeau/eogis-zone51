// Floor 2, the offices. x to the right, y down, one unit = one square.
// The straight way of the official plan is blocked: the squad has to cross the offices.
const column = (x, from, to) => Array.from({ length: to - from + 1 }, (_, i) => [x, from + i]);
export default {
  number: 2,
  name: 'Les bureaux',
  pieces: [
    // [model, x, y of its top left square, turn in quarter turns, name]
    ['ascenseur', 0, 0, 0, 'Ascenseur'],
    ['couloir-court', 3, 1, 0],
    ['te', 6, 1, 0],
    ['couloir-court', 9, 1, 0],
    ['couloir-court', 7, 3, 1],
    ['salle-bureaux', 4, 6, 0, 'Bureaux'],
    ['salle-bureaux-bord', 8, 6, 0],
    ['cul-de-sac', 11, 8, 0],
    ['cul-de-sac', 3, 8, 0],
    ['petite-salle', 0, 7, 0, 'Direction'],
    ['couloir-court', 1, 10, 1],
    ['cul-de-sac', 1, 13, 0],
    ['petite-salle', 0, 14, 0, 'Archives'],
    ['couloir-court', 3, 15, 0],
    ['couloir-court', 7, 11, 1],
    ['te', 6, 14, 1],
    ['couloir-court', 7, 17, 1],
    ['te', 6, 20, 2],
    ['couloir-court', 3, 21, 0],
    ['petite-salle', 0, 20, 0, 'Courrier'],
    ['couloir-court', 9, 21, 0],
    ['escalier', 12, 21, 0, 'Escalier'],
  ],
  // `signs`: the room announced on each side, first for who stands south or east of the door.
  doors: [
    { at: [3, 1], signs: ['Ascenseur'] }, { at: [9, 1], signs: [null, 'Escalier'] }, { at: [7, 5], signs: [null, 'Bureaux'] },
    { at: [3, 8], signs: ['Direction', 'Bureaux'] }, { at: [1, 13], signs: ['Direction', 'Archives'] }, { at: [3, 15], signs: ['Archives'] },
    { at: [7, 11], signs: ['Bureaux'] }, { at: [5, 21], signs: ['Courrier'] }, { at: [11, 21], signs: [null, 'Escalier'] },
  ],
  entries: [[11, 1], [11, 8], [0, 16], [0, 21]],
  start: [[2, 1], [1, 1], [2, 0], [1, 2], [0, 1]],
  startDir: 1,
  exit: [13, 22],
  pile: [5, 4, 3], // echoes worth one, two and three enemies
  pace: { start: 3, quiet: 3 },
  // From this turn on somebody comes at every turn, in normal.
  rush: 6,
  // What the official plan shows and what is not there: `at` is where the squad finds out, `side` where the rubble stands.
  collapse: { at: [11, 1], side: [1, 0], shown: [[12, 1], [13, 1], ...column(13, 2, 20)] },
  skins: { 5: 'bureaux', 6: 'bureaux', 9: 'direction', 12: 'archives', 19: 'archives', 21: 'escalier' },
  // Lamps by piece (index in `pieces`), when they are not plain cold white: off, flicker, warm, blue, green, red.
  lamps: { 0: 'green', 1: 'flicker', 3: 'off', 4: 'warm', 5: 'warm', 6: 'flicker', 7: 'red', 8: 'off', 9: 'warm', 10: 'off', 12: 'off', 13: 'flicker', 15: 'white', 16: 'flicker', 17: 'red', 18: 'off', 19: 'flicker', 21: 'warm' },
};
