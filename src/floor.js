// The floor as a grid: which squares exist, which piece they belong to, and straight lines between them.
import { cellsOf } from './pieces.js';

/** The four directions a soldier can face: north, east, south, west. */
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const key = (x, y) => y * 100 + x;
export const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export class Floor {
  constructor(plan) {
    this.plan = plan;
    this.pieceOf = new Map();
    plan.pieces.forEach((piece, i) => cellsOf(piece).forEach(([x, y]) => this.pieceOf.set(key(x, y), i)));
    this.cells = [...this.pieceOf.keys()].map(k => ({ x: k % 100, y: Math.floor(k / 100) }));
    this.width = Math.max(...this.cells.map(c => c.x)) + 1;
    this.height = Math.max(...this.cells.map(c => c.y)) + 1;
  }

  has(x, y) {
    return this.pieceOf.has(key(x, y));
  }
  piece(x, y) {
    return this.pieceOf.get(key(x, y));
  }
  model(x, y) {
    return this.plan.pieces[this.piece(x, y)]?.[0];
  }
}

/** Splits an offset into steps ahead and steps aside for someone facing `dir`. */
export function relative(dir, dx, dy) {
  const [fx, fy] = DIRS[dir];
  return { ahead: dx * fx + dy * fy, aside: Math.abs(dx * fy) + Math.abs(dy * fx) };
}

/** Is the straight line free between two squares? When it passes exactly between two squares, one free side is enough. */
export function lineIsClear(from, to, isOpaque) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const count = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 1; i < count; i++) {
    const x = from.x + (dx * i) / count;
    const y = from.y + (dy * i) / count;
    const xs = Math.abs(x % 1) === 0.5 ? [Math.floor(x), Math.ceil(x)] : [Math.round(x)];
    const ys = Math.abs(y % 1) === 0.5 ? [Math.floor(y), Math.ceil(y)] : [Math.round(y)];
    if (xs.every(cx => ys.every(cy => isOpaque(cx, cy)))) return false;
  }
  return true;
}
