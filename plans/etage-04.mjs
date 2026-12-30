// Floor 4, the servers: the lift has no power. Three fuses, far from each other, then back to the lift.
import { drawFloor } from '../src/drawing.js';
export default drawFloor({
  number: 4,
  map: `
    FFFF...GGG.....
    FFFFaaaGGGbbbb.
    FFFF...GGG...b.
    .c......d....b.
    .c......d....b.
    .c..RRRRRRR.TTT
    .cccRRRRRRReTTT
    .f..UUUUUUU.TTT
    .f..UUUUUUU.TTT
    .f.....g.....h.
    .f.....g.....h.
    JJJ....g.....h.
    JJJkkkkLLLmmmh.
    JJJ....LLL...n.
    .o.....LLL...n.
    .o......p....n.
    .o......p....n.
    .ooooooopnnnnn.`,
  marks: `
    .1.............
    ....+.+......E.
    ...............
    ...............
    .+......+....+.
    ..............2
    ...+.......+...
    ...............
    ...............
    .......+.....+.
    .+.............
    3..............
    ...+..+SSS+....
    ........X......
    .......S.S.....
    ........S......
    ...............
    .E...........E.`,
  rooms: { L: { name: 'Monte-charge', lamp: 'red' }, F: { name: 'Bandes', skin: 'serveurs', lamp: 'warm' }, G: { name: 'Contrôle', skin: 'bureaux', lamp: 'flicker' }, R: { name: 'Serveurs', skin: 'serveurs', lamp: 'blue' }, U: { skin: 'serveurs', lamp: 'blue' }, T: { name: 'Onduleurs', skin: 'serveurs', lamp: 'flicker' }, J: { name: 'Câblage', skin: 'serveurs', lamp: 'off' }, c: { lamp: 'off' }, h: { lamp: 'off' }, o: { lamp: 'red' }, n: { lamp: 'flicker' } },
  pile: [7, 3, 1], bestiary: { staff: 2, dog: 1 }, pace: { start: 1, quiet: 3 },
  tasks: { 1: { kind: 'fuse' }, 2: { kind: 'fuse' }, 3: { kind: 'fuse' } },
  unlisted: 'U', allOpen: true, twist: { on: 'tasks' },
});
