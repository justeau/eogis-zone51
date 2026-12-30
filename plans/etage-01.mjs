// Floor 1, the reception. x to the right, y down, one unit = one square.
// The map is deliberately lopsided: floor 17 is the same one in a mirror and the player must notice it.
export default {
  number: 1,
  name: 'L’accueil',
  pieces: [
    // [model, x, y of its top left square, turn in quarter turns]
    ['salle-longue', 5, 21, 0, 'Hall'],
    ['couloir-court', 7, 18, 1],
    ['croisement', 6, 15, 0],
    ['couloir-court', 3, 16, 0],
    ['petite-salle', 0, 15, 0, 'Vestiaire'],
    ['couloir-court', 9, 16, 0],
    ['te', 12, 15, 1],
    ['couloir-court', 13, 18, 1],
    ['cul-de-sac', 13, 21, 0],
    ['couloir-long', 7, 9, 1],
    ['petite-salle', 6, 6, 0, 'Poste de garde'],
    ['couloir-long', 13, 9, 1],
    ['te', 12, 6, 1],
    ['couloir-court', 13, 3, 1],
    ['cul-de-sac', 13, 2, 0],
    ['couloir-court', 9, 7, 0],
    ['couloir-court', 3, 7, 0],
    ['coude', 1, 6, 0],
    ['couloir-court', 1, 3, 1],
    ['ascenseur', 0, 0, 0, 'Ascenseur'],
  ],
  // `signs`: the room announced on each side, first for who stands south or east of the door.
  doors: [
    { at: [7, 18], signs: [null, 'Hall'] }, { at: [3, 16], signs: ['Vestiaire'] }, { at: [7, 9], signs: ['Poste de garde'] }, { at: [9, 7], signs: ['Poste de garde'] },
    { at: [5, 7], badge: true, signs: ['Ascenseur', 'Poste de garde'] }, { at: [1, 3], badge: true, signs: ['Ascenseur'] },
  ],
  entries: [[13, 21], [13, 2], [0, 16]],
  start: [[7, 21], [6, 21], [8, 21], [6, 22], [8, 22]],
  badge: [7, 6],
  exit: [1, 1],
  pile: [6, 4, 2], // echoes worth one, two and three enemies
  // Lamps by piece (index in `pieces`), when they are not plain cold white: off, flicker, warm, blue, green, red.
  lamps: { 0: 'warm', 4: 'flicker', 5: 'flicker', 7: 'off', 8: 'off', 9: 'flicker', 10: 'blue', 11: 'off', 13: 'off', 14: 'red', 16: 'red', 17: 'flicker', 19: 'green' },
};
