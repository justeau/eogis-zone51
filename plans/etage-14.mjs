// Floor 14, the set: a false little town. Some of the mannequins move, when nobody looks.
import { drawFloor } from '../src/drawing.js';
export default drawFloor({
  number: 14, wall: 'ville', ground: 'sol3', lamp: 'warm',
  map: `
    AAA.HHHH..III..
    AAA.HHHH..III..
    AAA.HHHH..III..
    .a...b.....c...
    rrrrrsssssttttt
    rrrrrsssssttttt
    .d....uuu....e.
    JJJJ..uuu.KKKK.
    JJJJffuuugKKKK.
    JJJJ..uuu.KKKK.
    ......zzz...h..
    ......zzz...h..
    vvvvvwwwwwxxxxx
    vvvvvwwwwwxxxxx
    .i....j.....k..
    LLLL..MMM..NNNN
    LLLL..MMM..NNNN
    LLLL..MMM..NNNN
    .......q.......
    ......XXX......
    ......XXX......
    ......XXX......`,
  marks: `
    SSS.M.......m..
    SSS............
    .......m..M....
    .+...+.....+...
    ...m..........E
    E......m.......
    .+...........+.
    m.......m..m...
    ....+....+.....
    ...M.........m.
    ............+..
    ......m........
    E.m......m.....
    ..............E
    .+....+.....+..
    ......M......m.
    .m......m......
    1.............M
    .......R.......
    ...............
    .......X.......
    ...............`,
  rooms: { A: { name: 'Escalier', skin: 'mur3' }, H: { name: 'Maison 1' }, I: { name: 'Maison 2' }, J: { name: 'Maison 3' }, K: { name: 'Épicerie' }, L: { name: 'Maison 4' }, M: { name: 'Maison 5' }, N: { name: 'Coiffeur' }, X: { name: 'Cave', skin: 'mur3' }, s: { lamp: 'flicker' }, x: { lamp: 'off' }, t: { lamp: 'off' }, z: { lamp: 'flicker' } },
  startDir: 2, pile: [7, 3, 0], bestiary: { staff: 2, mute: 1 }, pace: { start: 0, quiet: 2 },
  tasks: { 1: { kind: 'phone', cost: 1, opens: [[7, 18]] } }, twist: { on: 'task:1' },
});
