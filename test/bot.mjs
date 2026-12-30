// Automatic players, used by the tests and to set the difficulty.
import { Battle } from '../src/battle.js';
import { DIRS, distance, key } from '../src/floor.js';
import { ROLES } from '../src/squad.js';
import first from '../plans/floor-01.mjs';

const beside = ([x, y]) => DIRS.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
/** Walking distance to the nearest of `goals`, shut doors and roots included, doors opened from elsewhere left out. */
function map(battle, goals) {
  const far = new Map();
  const queue = goals.filter(g => battle.floor.has(g.x, g.y));
  for (const g of queue) far.set(key(g.x, g.y), 0);
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    const next = beside([x, y]);
    const end = battle.otherEnd(x, y);
    if (end) next.push({ x: end[0], y: end[1] });
    for (const n of next) {
      const k = key(n.x, n.y);
      if (far.has(k) || !battle.floor.has(n.x, n.y) || (battle.blocks[k] && battle.blocks[k] !== 'roots'))
        continue;
      if (
        battle.personAt(n.x, n.y) ||
        battle.wagonAt(n.x, n.y) ||
        (battle.isShut(n.x, n.y) && battle.doorAt(n.x, n.y).kind === 'remote')
      )
        continue;
      far.set(k, far.get(key(x, y)) + 1);
      queue.push(n);
    }
  }
  return (x, y) => far.get(key(x, y)) ?? 99;
}

/** Where this soldier should go now: the nearest thing to do, then the way out. */
function goalsOf(battle, unit) {
  const { plan } = battle.floor;
  if (plan.badge && !battle.units.some(u => u.badge))
    return [battle.badgeAt ?? battle.seated ?? battle.enemies.find(e => e.badge)];
  const open = (plan.tasks ?? []).filter(
    task => task.need && !battle.isDone(task) && (task.after ?? []).every(id => battle.isDone({ id })),
  );
  const at = map(battle, [unit]);
  if (open.length) {
    // The last panel of floor 20 waits until she is in the middle.
    const near = open.filter(
      task => Math.min(...[{ x: task.at[0], y: task.at[1] }, ...beside(task.at)].map(c => at(c.x, c.y))) < 99,
    );
    if (near.length) {
      // People share the work: a task somebody else is closer to counts for more.
      const cost = task =>
        at(...task.at) +
        6 *
          battle.units.filter(
            u =>
              u !== unit &&
              distance(u, { x: task.at[0], y: task.at[1] }) <
                distance(unit, { x: task.at[0], y: task.at[1] }),
          ).length *
          (open.length > 1);
      const task = near.sort((a, b) => cost(a) - cost(b))[0];
      return [{ x: task.at[0], y: task.at[1] }];
    }
  }
  if (plan.wagon && !battle.isReady()) {
    const [cart, next] = [plan.wagon.track[battle.wagon], plan.wagon.track[battle.wagon + 1]];
    return beside(cart).filter(c => battle.isFloor(c.x, c.y) && (c.x !== next[0] || c.y !== next[1]));
  }
  return plan.exit ? [{ x: plan.exit[0], y: plan.exit[1] }] : [{ x: unit.x, y: unit.y }];
}
/** Floor 20: a walk whose mirror image brings the Origin back inside the ring. */
function lead(battle, unit) {
  const [x0, y0, x1, y1] = battle.floor.plan.ring;
  const it = battle.enemies.find(e => e.kind === 'origin');
  const inside = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const best = [...battle.reach(unit).values()]
    .filter(s => s.cost > 0 && s.steps.some(step => step.x !== undefined))
    .map(s => {
      let { x, y } = it,
        from = unit;
      for (const step of s.steps)
        if (step.x !== undefined) {
          const nx = x - (step.x - from.x),
            ny = y + (step.y - from.y);
          if (battle.isFloor(nx, ny) && !battle.enemies.some(e => e !== it && e.x === nx && e.y === ny))
            [x, y] = [nx, ny];
          from = step;
        }
      return { ...s, ok: inside(x, y), away: Math.hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2) };
    })
    .sort((a, b) => a.away - b.away || a.cost - b.cost)[0];
  if (best) battle.walk(unit, best.steps);
}

/** style: 'rush' runs and never watches; 'careful' leaves the last gunners on watch while the others go on. */
export function play({
  plan = first,
  level,
  seed,
  style,
  squad = null,
  fakes = [],
  lost = [],
  battle = new Battle({ plan, level, seed, squad, fakes, lost }),
  onEvent = () => {},
}) {
  const out = plan.exit ? { x: plan.exit[0], y: plan.exit[1] } : null;
  // The way in of the last room: those who are out stand far from it.
  const gate =
    out &&
    plan.doors
      .map(d => d.at)
      .sort((a, b) => Math.hypot(a[0] - out.x, a[1] - out.y) - Math.hypot(b[0] - out.x, b[1] - out.y))[0];
  const depth = (x, y) => Math.hypot(x - gate[0], y - gate[1]);
  battle.onEvent = onEvent;
  while (!battle.over && battle.turn < 60) {
    if (battle.orders < 3) battle.redraw();
    const order = new Map(battle.units.map(u => [u, map(battle, goalsOf(battle, u))(u.x, u.y)]));
    for (const unit of [...battle.units].sort((a, b) => b.badge - a.badge || order.get(a) - order.get(b))) {
      const { gun, heals } = ROLES[unit.role];
      const canWatch = battle.canWatch(unit);
      for (let guard = 0; guard < 25 && battle.units.includes(unit) && !battle.over; guard++) {
        const at = map(battle, goalsOf(battle, unit));
        const here = at(unit.x, unit.y);
        const budget = battle.budget(unit);
        const isRear =
          battle.units.filter(u => u !== unit && at(u.x, u.y) < here).length >= battle.units.length - 2;
        const struck = battle.enemies.find(e => !e.harmless && battle.canStrike(unit, e));
        const target = battle.enemies
          .filter(e => !e.harmless && battle.canShoot(unit, e))
          .sort((a, b) => distance(a, unit) - distance(b, unit))[0];
        if (gun && target && budget >= battle.shotCost(unit)) {
          battle.shoot(unit, target);
          continue;
        }
        if (struck && budget >= 1) {
          battle.strike(unit, struck);
          continue;
        }
        const hurt = heals && battle.units.find(u => battle.canHeal(unit, u));
        if (hurt && budget >= 2) {
          battle.heal(unit, hurt);
          continue;
        }
        if (unit.charges && budget >= 2) {
          const prey = battle.enemies.find(
            e =>
              !e.harmless &&
              e.kind !== 'origin' &&
              battle.canFlame(unit, e.x, e.y) &&
              !battle.units.some(u => battle.floor.piece(u.x, u.y) === battle.floor.piece(e.x, e.y)),
          );
          if (prey) {
            battle.flame(unit, prey.x, prey.y);
            continue;
          }
        }
        const task = (plan.tasks ?? []).find(
          it =>
            battle.canDo(unit, it) &&
            (it.need || (it.person && !it.voice && !it.fake)) &&
            !(
              plan.ring &&
              battle.tasks.filter(d => !d.done).length === 1 &&
              !battle.enemies.some(
                e =>
                  e.kind === 'origin' &&
                  e.x >= plan.ring[0] &&
                  e.x <= plan.ring[2] &&
                  e.y >= plan.ring[1] &&
                  e.y <= plan.ring[3],
              )
            ),
        );
        if (task && budget >= task.cost) {
          battle.doTask(unit, task);
          if (battle.twin) battle.answerTwin(battle.twin.side);
          continue;
        }
        if (budget >= 1 && battle.canPush(unit)) {
          battle.push(unit);
          continue;
        }
        const spare = Math.min(
          budget,
          unit.points - (style === 'careful' && canWatch && !unit.badge && isRear && !plan.crumble ? 2 : 0),
        );
        if (spare < 1) break;
        if (
          out &&
          battle.isOut(unit) &&
          battle.isReady() &&
          (!plan.badge || battle.units.some(u => u.badge))
        ) {
          // Make room: go and stand at the back, away from the door.
          const back = [...battle.reach(unit, spare).values()]
            .map(s => ({ ...s, depth: depth(s.x, s.y) }))
            .filter(s => battle.isOut(s) && s.depth > depth(unit.x, unit.y) && s.cost > 0)
            .sort((a, b) => b.depth - a.depth || a.cost - b.cost)[0];
          if (!back) break;
          battle.walk(unit, back.steps);
          continue;
        }
        if (battle.canClimb(unit) && at(...battle.otherEnd(unit.x, unit.y)) < here) {
          battle.climb(unit);
          continue;
        }
        const ahead =
          unit.badge &&
          battle.units.find(
            u => Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y) === 1 && at(u.x, u.y) < here,
          );
        if (ahead && !battle.isOut(ahead)) {
          if (battle.canGive(unit, ahead)) battle.giveBadge(unit, ahead);
          break;
        }
        const door = battle.doors.find(d => !d.open && battle.canUseDoor(unit, d) && at(d.x, d.y) < here);
        if (door) {
          battle.useDoor(unit, door);
          continue;
        }
        const [fx, fy] = battle.inFront(unit)[0];
        if (battle.canClear(unit) && battle.blocks[key(fx, fy)] === 'roots' && at(fx, fy) < here) {
          if (budget < 3) break;
          battle.clear(unit);
          continue;
        }
        const root = beside([unit.x, unit.y]).findIndex(
          c => battle.blocks[key(c.x, c.y)] === 'roots' && at(c.x, c.y) < here,
        );
        const best = [...battle.reach(unit, spare).values()]
          .filter(s => s.cost > 0)
          .map(s => ({ ...s, far: at(s.x, s.y) }))
          .sort((a, b) => a.far - b.far || a.cost - b.cost)[0];
        const facing = battle.doors.find(
          d => !d.open && d.kind !== 'remote' && (!d.badge || unit.badge) && at(d.x, d.y) === here - 1,
        );
        if (facing) {
          const way = battle.wayToDoor(unit, facing);
          if (way?.steps.length && way.cost < spare) {
            battle.walk(unit, way.steps);
            continue;
          }
        }
        if (!best || best.far >= here) {
          if (root >= 0 && root !== unit.dir) {
            battle.walk(unit, [{ dir: root }]);
            continue;
          }
          break;
        }
        battle.walk(unit, best.steps);
      }
      if (style === 'careful' && battle.units.includes(unit) && unit.points >= 2 && !battle.over)
        canWatch ? battle.setWatch(unit) : battle.setGuard(unit);
    }
    if (battle.over) break;
    if (plan.ring && battle.tasks.filter(d => !d.done).length <= 1) {
      const free = [...battle.units].sort((a, b) => battle.budget(b) - battle.budget(a))[0];
      if (free) lead(battle, free);
    }
    const last = plan.deadline && battle.turn >= plan.deadline - 1;
    if (
      battle.canLeave() &&
      battle.units.every(
        u => battle.isOut(u) || battle.turn > 30 || last || (plan.crumble && battle.turn > 12),
      )
    )
      battle.leave();
    else battle.endTurn();
  }
  return battle;
}
