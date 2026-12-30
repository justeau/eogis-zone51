// The models of pieces: the squares each one covers, before turning. Shared by every floor.
const box = (w, h) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]);
export const MODELS = {
  'couloir-court': { name: 'Couloir court', cells: box(3, 1) },
  'couloir-long': { name: 'Couloir long', cells: box(6, 1) },
  coude: {
    name: 'Coude',
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
    ],
  },
  te: {
    name: 'T',
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [1, 1],
    ],
  },
  croisement: {
    name: 'Croisement',
    cells: [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [1, 2],
    ],
  },
  'cul-de-sac': { name: 'Cul-de-sac', cells: box(1, 1) },
  'petite-salle': { name: 'Petite salle', cells: box(3, 3) },
  'salle-longue': { name: 'Salle longue', cells: box(6, 3) },
  // Open plan offices: the blocks of desks are holes one cannot cross nor see through. In two parts, so that one flame does not fill it all.
  'salle-bureaux': { name: 'Bureaux', cells: box(4, 5).filter(([x, y]) => !(y % 2 && (x === 1 || x === 2))) },
  'salle-bureaux-bord': { name: 'Bureaux, bord', cells: box(3, 5).filter(([x, y]) => !(y % 2 && x < 2)) },
  escalier: { name: 'Escalier', cells: box(3, 3) },
  ascenseur: { name: 'Ascenseur', cells: box(3, 3) },
};

/** Squares of a placed piece on the floor, after its quarter turns, from its top left corner. */
export function cellsOf([model, x, y, turns = 0, , drawn]) {
  if (drawn) return drawn; // floors drawn with letters, see drawing.js
  let cells = MODELS[model].cells;
  for (let n = 0; n < turns; n++) cells = cells.map(([cx, cy]) => [-cy, cx]);
  const left = Math.min(...cells.map(c => c[0]));
  const top = Math.min(...cells.map(c => c[1]));
  return cells.map(([cx, cy]) => [cx - left + x, cy - top + y]);
}
