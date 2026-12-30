// Draws a floor as a page: node tools/draw-plan.mjs floor-01 output.html
import { writeFileSync } from 'node:fs';
import { cellsOf, MODELS } from '../src/pieces.js';

const [name, output] = process.argv.slice(2);
const floor = (await import(`../plans/${name}.mjs`)).default;
const S = 56; // size of a square
const has = new Map();
floor.pieces.forEach((p, i) => cellsOf(p).forEach(([x, y]) => has.set(x + ',' + y, i)));
const W = 14 * S,
  H = 24 * S;
const tints = { couloir: '#aeb9c1', liaison: '#8fa9bb', salle: '#ccd4d8', ascenseur: '#8cb8a6' };
const tint = m =>
  m.startsWith('couloir')
    ? tints.couloir
    : m.includes('salle')
      ? tints.salle
      : m === 'ascenseur'
        ? tints.ascenseur
        : tints.liaison;
const isDoor = (x, y) => floor.doors.find(d => d.at[0] === x && d.at[1] === y);

function map({ numbers }) {
  let floorTiles = '',
    walls = '',
    seams = '',
    marks = '';
  floor.pieces.forEach((piece, i) => {
    const cells = cellsOf(piece);
    for (const [x, y] of cells) {
      floorTiles += `<rect x="${x * S}" y="${y * S}" width="${S}" height="${S}" fill="${tint(piece[0])}" stroke="#7f8b93" stroke-width="1"/>`;
      for (const [dx, dy, x1, y1, x2, y2] of [
        [0, -1, 0, 0, 1, 0],
        [0, 1, 0, 1, 1, 1],
        [-1, 0, 0, 0, 0, 1],
        [1, 0, 1, 0, 1, 1],
      ]) {
        const next = has.get(`${x + dx},${y + dy}`);
        const line = `x1="${(x + x1) * S}" y1="${(y + y1) * S}" x2="${(x + x2) * S}" y2="${(y + y2) * S}"`;
        if (next === undefined) walls += `<line ${line}/>`;
        else if (next !== i) seams += `<line ${line}/>`;
      }
    }
    if (numbers) {
      // The number sits on the middle square, or beside it when that square already carries a mark.
      const free = cells.filter(
        ([x, y]) =>
          !isDoor(x, y) &&
          ![...floor.start, floor.badge, floor.exit, ...floor.entries].some(c => c[0] === x && c[1] === y),
      );
      const [x, y] = (free.length ? free : cells)[Math.floor((free.length || cells.length) / 2)];
      if (!free.length)
        marks += `<text class="l" x="${(x - 0.35) * S}" y="${(y + 0.5) * S + 7}" text-anchor="end">${i + 1}</text>`;
      else marks += `<text class="n" x="${(x + 0.5) * S}" y="${(y + 0.5) * S + 7}">${i + 1}</text>`;
    }
  });
  for (const {
    at: [x, y],
    badge,
  } of floor.doors) {
    const across = has.has(`${x - 1},${y}`) && has.has(`${x + 1},${y}`);
    const [w, h] = across ? [14, S] : [S, 14];
    marks += `<rect x="${(x + 0.5) * S - w / 2}" y="${(y + 0.5) * S - h / 2}" width="${w}" height="${h}" fill="${badge ? '#f2c230' : '#2f6f8f'}" stroke="#10161a" stroke-width="3"/>`;
  }
  for (const [x, y] of floor.entries)
    marks += `<path d="M${(x + 0.5) * S} ${y * S + 9} L${(x + 1) * S - 7} ${(y + 1) * S - 10} H${x * S + 7} Z" fill="#c9372c" stroke="#10161a" stroke-width="3"/>`;
  for (const [x, y] of floor.start)
    marks += `<circle cx="${(x + 0.5) * S}" cy="${(y + 0.5) * S}" r="17" fill="#1f5fa8" stroke="#fff" stroke-width="4"/>`;
  const [bx, by] = floor.badge;
  marks += `<rect x="${bx * S + 8}" y="${by * S + 15}" width="${S - 16}" height="${S - 30}" rx="4" fill="#f2c230" stroke="#10161a" stroke-width="3"/>`;
  const [ex, ey] = floor.exit;
  marks += `<circle cx="${(ex + 0.5) * S}" cy="${(ey + 0.5) * S}" r="34" fill="none" stroke="#0e5c43" stroke-width="7"/><path d="M${(ex + 0.5) * S - 13} ${(ey + 0.5) * S - 6} h26 l-13 20 z" fill="#0e5c43"/>`;
  return `<g>${floorTiles}<g stroke="#4b5a64" stroke-width="4" stroke-dasharray="7 6">${seams}</g><g stroke="#e9eef0" stroke-width="7" stroke-linecap="square">${walls}</g>${marks}</g>`;
}
const label = (x, y, text, anchor = 'start') =>
  `<text class="l" x="${x * S}" y="${y * S}" text-anchor="${anchor}">${text}</text>`;
const names =
  label(3.3, 1.7, 'ASCENSEUR') +
  label(9.25, 6.35 - 0.6, 'POSTE DE GARDE', 'end')
    .replace('text-anchor="end"', 'text-anchor="middle"')
    .replace(/x="[\d.]+"/, `x="${7.5 * S}"`) +
  label(0, 14.7, 'VESTIAIRE') +
  label(5, 24.65, 'HALL D’ENTRÉE');
const counts = {};
floor.pieces.forEach(([m], i) => (counts[m] ??= []).push(i + 1));
const icon = {
  start: '<circle cx="17" cy="17" r="12" fill="#1f5fa8" stroke="#fff" stroke-width="3"/>',
  badge: '<rect x="2" y="8" width="30" height="19" rx="3" fill="#f2c230"/>',
  entry: '<path d="M17 3 L32 30 H2 Z" fill="#c9372c"/>',
  door: '<rect x="2" y="12" width="30" height="10" fill="#2f6f8f" stroke="#cfd8dc"/>',
  locked: '<rect x="2" y="12" width="30" height="10" fill="#f2c230" stroke="#cfd8dc"/>',
  exit: '<circle cx="17" cy="17" r="13" fill="none" stroke="#3fae86" stroke-width="5"/>',
};
const legend = [
  ['start', 'Départ des 5 équipiers'],
  ['badge', 'Le badge, sur le garde assis'],
  ['exit', 'But : l’ascenseur'],
  ['door', 'Porte'],
  ['locked', 'Porte à badge'],
  ['entry', 'Entrée des ennemis'],
];
writeFileSync(
  output,
  `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#12181c;color:#e6ecef;font:26px/1.35 "DejaVu Sans",sans-serif;width:1500px}
main{display:flex;gap:44px;padding:44px}h1{font-size:44px;margin:0 0 6px}p{margin:0 0 22px;color:#aebbc2}
h2{font-size:28px;margin:30px 0 10px;color:#f2c230}ul{list-style:none;margin:0;padding:0}li{display:flex;gap:14px;align-items:center;margin:9px 0}
.n{font:bold 21px "DejaVu Sans";fill:#24323b;text-anchor:middle}.l{font:bold 23px "DejaVu Sans";fill:#e6ecef;letter-spacing:1px}
table{border-collapse:collapse;font-size:23px}td{padding:5px 14px 5px 0;border-bottom:1px solid #2c383f}td:nth-child(2){color:#f2c230}td:last-child{color:#aebbc2}
.mini{display:flex;gap:26px;align-items:flex-end}.mini svg{width:230px;display:block}.mini div{text-align:center;font-size:21px;color:#aebbc2}
</style><main><svg width="${W + 40}" height="${H + 90}" viewBox="-20 -20 ${W + 40} ${H + 90}">${map({ numbers: true })}${names}</svg>
<section><h1>Étage ${floor.number} : ${floor.name}</h1><p>${floor.pieces.length} pièces, ${Object.keys(counts).length} modèles</p>
<ul>${legend.map(([k, t]) => `<li><svg width="34" height="34">${icon[k]}</svg>${t}</li>`).join('')}</ul>
<h2>Les pièces</h2><table>${Object.entries(counts)
    .map(([m, n]) => `<tr><td>${MODELS[m].name}</td><td>${n.length}</td><td>n° ${n.join(', ')}</td></tr>`)
    .join('')}</table>
<h2>Le même en miroir, à l’étage 17</h2><div class="mini"><div><svg viewBox="-20 -20 ${W + 40} ${H + 40}">${map({})}</svg>Étage 1</div><div><svg viewBox="-20 -20 ${W + 40} ${H + 40}"><g transform="translate(${W} 0) scale(-1 1)">${map({})}</g></svg>Étage 17</div></div>
</section></main>`,
);
