// Turns a floor drawn with letters into pieces. In `map`, each group of the same letter is a piece; in `marks`, on the same grid:
// + door, B badge door, # grid, R door opened from elsewhere, E entry, V vent, S start, X exit, 0-9 tasks, P person,
// w false wall, r rubble, o roots, M living mannequin, m harmless mannequin, L ladder ends (in order: top, bottom, top, bottom).
const lines = text =>
  text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

export function drawFloor({ map, marks, rooms = {}, tasks = {}, person, doors: doorDetails = {}, ...plan }) {
  const rows = lines(map);
  const at = (x, y) => rows[y]?.[x] ?? '.';
  const letters = [];
  const pieces = [];
  const done = new Set();
  rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      if (letter === '.' || done.has(`${x},${y}`)) return;
      const cells = [];
      for (const queue = [[x, y]]; queue.length;) {
        const [cx, cy] = queue.pop();
        if (at(cx, cy) !== letter || done.has(`${cx},${cy}`)) continue;
        done.add(`${cx},${cy}`);
        cells.push([cx, cy]);
        queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      const room = rooms[letter];
      letters.push(letter);
      pieces.push([
        room?.name ? 'salle' : 'couloir',
        Math.min(...cells.map(c => c[0])),
        Math.min(...cells.map(c => c[1])),
        0,
        room?.name,
        cells,
      ]);
    }),
  );
  const byLetter = (list = '') => [...list].flatMap(l => letters.flatMap((k, i) => (k === l ? [i] : [])));
  const found = {};
  lines(marks).forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark !== '.') (found[mark] ??= []).push([x, y]);
    }),
  );
  const signs = ([x, y]) => {
    // A door announces the rooms on each side: first for who stands south or east of it.
    const name = (cx, cy) => rooms[at(cx, cy)]?.name ?? null;
    const across = at(x - 1, y) !== '.' && at(x + 1, y) !== '.';
    return across ? [name(x - 1, y), name(x + 1, y)] : [name(x, y - 1), name(x, y + 1)];
  };
  const kinds = { '+': '', B: 'badge', '#': 'grid', R: 'remote' };
  const doors = Object.entries(kinds).flatMap(([mark, kind]) =>
    (found[mark] ?? []).map(d => ({
      at: d,
      kind,
      badge: kind === 'badge',
      signs: kind === 'grid' ? [] : signs(d),
      ...doorDetails[String(d)],
    })),
  );
  const blocks = Object.entries({ w: 'wall', r: 'rubble', o: 'roots' }).flatMap(([mark, kind]) =>
    (found[mark] ?? []).map(c => [...c, kind]),
  );
  const ends = found.L ?? [];
  return {
    ...plan,
    pieces,
    doors,
    blocks,
    lamps: Object.fromEntries(
      letters.flatMap((l, i) => (rooms[l]?.lamp ? [[i, rooms[l].lamp]] : plan.lamp ? [[i, plan.lamp]] : [])),
    ),
    skins: Object.fromEntries(letters.flatMap((l, i) => (rooms[l]?.skin ? [[i, rooms[l].skin]] : []))),
    entries: found.E ?? [],
    vents: found.V ?? [],
    start: plan.start ?? found.S,
    exit: found.X?.[0] ?? null,
    tasks: Object.entries(tasks)
      .map(([id, task]) => ({
        id,
        at: found[id][0],
        cost: 2,
        need: true,
        ...task,
        lights: byLetter(task.lights),
      }))
      .concat(person ? [{ id: 'P', at: found.P[0], cost: 1, need: false, ...person, lights: [] }] : []),
    ladders:
      plan.ladders ??
      (ends.length ? ends.slice(0, ends.length / 2).map((e, i) => [e, ends[ends.length / 2 + i]]) : []),
    mannequins: [...(found.M ?? []).map(c => [...c, true]), ...(found.m ?? []).map(c => [...c, false])],
    water: byLetter(plan.water),
    unlisted: byLetter(plan.unlisted),
    flood: (plan.flood ?? []).map(f => ({ ...f, pieces: byLetter(f.pieces) })),
  };
}
