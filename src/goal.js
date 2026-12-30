// What the squad has to do right now, and where: for the top bar, the yellow frame on the plan and the page that reminds of it.
import { key } from './floor.js';

/** `words`: which text of the floor; `boxes`: where, as [x, y, width, height]; `room`: the piece of the exit; `extras`: useful, not needed. */
export function goalOf(battle) {
  const { plan } = battle.floor;
  const { badge, collapse, walledUp, tasks = [], hidden, unlisted = [], ring, trap, wagon } = plan;
  const known = (x, y) =>
    !(hidden || unlisted.includes(battle.floor.piece(x, y))) || battle.known.includes(key(x, y));
  const needed = tasks.filter(it => it.need);
  const ready = battle.isReady();
  const carried = battle.units.some(u => u.badge);
  const words = battle.canLeave()
    ? 'goalLeave'
    : (badge && carried) ||
        ((collapse || walledUp) && battle.found) ||
        (needed.length && ready) ||
        (wagon && ready)
      ? 'goalThen'
      : 'goalFirst';
  const goal = {
    words,
    boxes: [],
    room: null,
    done: needed.filter(it => battle.isDone(it)).length,
    needed: needed.length,
    ready,
    extras: tasks.filter(it => !it.need && !it.person && !battle.isDone(it) && known(...it.at)),
  };
  const square = ([x, y]) => {
    if (known(x, y)) goal.boxes.push([x, y, 1, 1]);
  };
  const wholePiece = ([x, y]) => {
    if (!known(x, y)) return;
    goal.room = battle.floor.piece(x, y);
    const cells = battle.floor.cells.filter(
      c => battle.floor.piece(c.x, c.y) === goal.room && known(c.x, c.y),
    );
    const [left, top] = [Math.min(...cells.map(c => c.x)), Math.min(...cells.map(c => c.y))];
    goal.boxes.push([
      left,
      top,
      Math.max(...cells.map(c => c.x)) - left + 1,
      Math.max(...cells.map(c => c.y)) - top + 1,
    ]);
  };

  if (badge && !carried) square(battle.badgeAt ? [battle.badgeAt.x, battle.badgeAt.y] : badge);
  else if (!ready && trap)
    wholePiece(trap); // the squad still believes in this lift
  else if (!ready && wagon) square(wagon.track[battle.wagon]);
  // Only what can be done now: no relay before the generator.
  else if (!ready)
    for (const it of needed) {
      if (!battle.isDone(it) && (it.after ?? []).every(id => battle.tasks.find(task => task.id === id).done))
        square(it.at);
    }
  else if (plan.exit) wholePiece(plan.exit);
  else if (ring) goal.boxes.push([ring[0], ring[1], ring[2] - ring[0] + 1, ring[3] - ring[1] + 1]);
  return goal;
}
