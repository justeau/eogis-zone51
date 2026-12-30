// The official plan of a floor, as the staff left it: what the squad is shown before going in, lies included.
import { cellsOf } from './pieces.js';

/** A picture (data address). `words` gives the name of a room in the chosen language. */
export function officialPlan(plan, words) {
  const missing = plan.unlisted ?? []; // rooms the plan leaves out
  const secret = new Set(
    (plan.sealed ? [] : (plan.blocks ?? [])).filter(b => b[2] === 'wall').map(([x, y]) => `${x},${y}`),
  ); // passages it does not show
  const cells = [
    ...plan.pieces
      .flatMap((p, i) => (missing.includes(i) ? [] : cellsOf(p)))
      .filter(c => !secret.has(String(c))),
    ...(plan.collapse?.shown ?? []),
  ];
  const has = new Set(cells.map(String));
  const width = Math.max(...cells.map(c => c[0])) + 1,
    height = Math.max(...cells.map(c => c[1])) + 1;
  let ground = '',
    walls = '';
  for (const [x, y] of cells) {
    ground += `M${x} ${y}h1v1h-1z`;
    if (!has.has(`${x},${y - 1}`)) walls += `M${x} ${y}h1`;
    if (!has.has(`${x},${y + 1}`)) walls += `M${x} ${y + 1}h1`;
    if (!has.has(`${x - 1},${y}`)) walls += `M${x} ${y}v1`;
    if (!has.has(`${x + 1},${y}`)) walls += `M${x + 1} ${y}v1`;
  }
  const names = plan.pieces
    .filter((p, i) => p[4] && !missing.includes(i))
    .map(([, x, y, , name]) => {
      const right = x > width - 5; // on the right the name goes under the room, away from the dotted way
      return `<text x="${right ? x + 3 : x}" y="${right ? y + 3.8 : y - 0.3}" text-anchor="${right ? 'end' : 'start'}">${words(name)}</text>`;
    })
    .join('');
  const way = plan.collapse
    ? [[plan.start[0][0], plan.start[0][1]], plan.collapse.shown[1], plan.exit]
        .map(([x, y]) => `${x + 0.5},${y + 0.5}`)
        .join(' ')
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -2 ${width + 3} ${height + 3.5}" width="600" height="${Math.round((600 * (height + 3.5)) / (width + 3))}">
<defs><pattern id="g" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 0H1M0 0V1" stroke="#2f6a86" stroke-width=".03"/></pattern></defs>
<rect x="-2" y="-2" width="99" height="99" fill="#123c50"/><rect x="-2" y="-2" width="99" height="99" fill="url(#g)"/>
<path d="${ground}" fill="#1d5873"/><path d="${walls}" stroke="#e6f4f6" stroke-width=".13" stroke-linecap="square"/>
<polyline points="${way}" fill="none" stroke="#ffc814" stroke-width=".22" stroke-dasharray=".5 .35"/>
<g fill="#e6f4f6" font-family="sans-serif" font-weight="700" font-size=".72">${names}</g></svg>`;
  return 'data:image/svg+xml;base64,' + btoa(String.fromCharCode(...new TextEncoder().encode(svg)));
}
