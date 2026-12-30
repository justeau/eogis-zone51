// How the enemies play. They follow the same rules as everybody: no knowledge of the dice to come.
import { KINDS, kindOf } from './bestiary.js';
import { DIRS, distance, key } from './floor.js';
import { paceOf } from './battle.js';

const ECHO_POINTS = 6;
const KEEP_OUT = 6; // a soldier this close keeps newcomers outside for one turn
const FACES = 3;

/** Steps to the nearest square beside a soldier, for every square. Others in the way cost a little more. */
function wayToSquad(battle, enemy = null) {
  const { smashes } = kindOf(enemy);
  const far = new Map();
  const rings = []; // squares by cost: cheaper than sorting a queue
  const at = (x, y) => far.get(key(x, y)) ?? 999; // far, but still a number: some places may be cut off
  const push = (x, y, cost) => {
    if (cost < at(x, y)) {
      far.set(key(x, y), cost);
      (rings[cost] ??= []).push([x, y]);
    }
  };
  for (const u of battle.units) push(u.x, u.y, 0);
  for (let cost = 0; cost < rings.length; cost++)
    for (const [x, y] of rings[cost] ?? []) {
      if (cost > at(x, y)) continue;
      const end = cost > 0 && battle.otherEnd(x, y);
      if (end && !battle.unitAt(...end)) push(...end, cost + 1);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          if ((!dx && !dy) || !battle.isFloor(x + dx, y + dy)) continue;
          if (dx && dy && (cost === 0 || (!battle.isFloor(x + dx, y) && !battle.isFloor(x, y + dy))))
            continue; // blows are never diagonal
          if (
            battle.unitAt(x + dx, y + dy) ||
            battle.isBurning(x + dx, y + dy) ||
            battle.wagonAt(x + dx, y + dy) ||
            battle.personAt(x + dx, y + dy)
          )
            continue;
          const door = battle.isShut(x + dx, y + dy) ? battle.doorAt(x + dx, y + dy) : null;
          if (door?.kind === 'remote' || (door?.kind === 'grid' && !smashes)) continue;
          const crowd = battle.enemyAt(x + dx, y + dy) || battle.echoAt(x + dx, y + dy) ? 2 : 0;
          push(
            x + dx,
            y + dy,
            cost +
              1 +
              crowd +
              (battle.isWater(x + dx, y + dy) ? 1 : 0) +
              (door ? (battle.holds(door) && !smashes ? 4 : 1) : 0),
          );
        }
    }
  return at;
}
const around = ({ x, y }) =>
  [-1, 0, 1]
    .flatMap(dx => [-1, 0, 1].map(dy => ({ x: x + dx, y: y + dy })))
    .filter(c => c.x !== x || c.y !== y);

/** What hides behind an echo: the floor says how often each kind comes. */
function pickKind(battle) {
  const list = Object.entries(battle.floor.plan.bestiary ?? { staff: 1 });
  if (list.length === 1) return list[0][0];
  let left = battle.random() * list.reduce((sum, [, weight]) => sum + weight, 0);
  return (list.find(([, weight]) => (left -= weight) < 0) ?? list[0])[0];
}
/** Turns an echo into its enemies: the first on its square, the others beside it. */
export function placeRevealed(battle, echo, seen) {
  battle.echoes = battle.echoes.filter(e => e !== echo);
  const add = ({ x, y }) => {
    const kind = echo.kind ?? pickKind(battle);
    const enemy = {
      id: battle.nextId++,
      x,
      y,
      points: 0,
      face: Math.floor(battle.random() * FACES),
      kind,
      hp: KINDS[kind].hp,
    };
    if (kind === 'double')
      enemy.role = echo.role ?? battle.came[Math.floor(battle.random() * battle.came.length)];
    battle.enemies.push(enemy);
    battle.tell('revealed', { id: enemy.id, x, y });
    return enemy;
  };
  const placed = [add(echo)];
  while (placed.length < echo.value) {
    const free = around(echo).filter(
      c => battle.canStep(echo, c.x, c.y) && (seen || !battle.isSeen(c.x, c.y)),
    );
    if (!free.length) break; // no room: the others are lost
    // Seen, the squad places them, so as far as possible. Otherwise they come as close as they can.
    const near = c => Math.min(...battle.units.map(u => distance(u, c)));
    free.sort((a, b) => (seen ? near(b) - near(a) : near(a) - near(b)));
    placed.push(add(free[0]));
  }
  return placed;
}

export function enemyPhase(battle) {
  reinforce(battle);
  for (const enemy of battle.enemies) enemy.points = kindOf(enemy).points;
  const byDistance = list => {
    const at = wayToSquad(battle);
    return [...list].sort((a, b) => at(a.x, a.y) - at(b.x, b.y));
  };
  moveOrigin(battle);
  for (const enemy of byDistance(battle.enemies)) if (enemy.kind !== 'origin') act(battle, enemy);
  for (const echo of byDistance(battle.echoes.filter(e => e.x !== undefined))) moveEcho(battle, echo);
  for (const echo of battle.echoes.filter(e => e.x === undefined)) enter(battle, echo);
}

function reinforce(battle) {
  const { quiet, from, only } = paceOf(battle.floor.plan, battle.level);
  const rushed = battle.level === 'normal' && battle.turn >= (battle.floor.plan.rush ?? Infinity);
  if (
    battle.turn < from ||
    (only && battle.turn % only) ||
    (quiet && !only && battle.turn % quiet === 0 && !rushed)
  )
    return;
  const at = wayToSquad(battle);
  const gates = battle
    .gates()
    .filter(
      ([x, y]) => battle.echoes.filter(e => e.x === undefined && e.gate.x === x && e.gate.y === y).length < 3,
    );
  if (!gates.length) return;
  // Often the closest entry, sometimes another one, so that no side is ever safe.
  gates.sort((a, b) => at(a[0], a[1]) - at(b[0], b[1]));
  battle.addEcho(gates[battle.random() < 0.55 ? 0 : Math.floor(battle.random() * gates.length)]);
  battle.tell('echo');
}

function enter(battle, echo) {
  const { x, y } = echo.gate;
  const tooClose = !echo.vent && battle.units.some(u => distance(u, echo.gate) <= KEEP_OUT);
  if (
    (tooClose && echo.waited++ < 1) ||
    !battle.isFloor(x, y) ||
    battle.isTaken(x, y) ||
    battle.isBurning(x, y) ||
    battle.isSeen(x, y)
  )
    return;
  Object.assign(echo, { x, y, waited: 0 });
  battle.tell('move', { id: echo.id });
  moveEcho(battle, echo, ECHO_POINTS - 1);
}

/** Best next square towards the squad, or null. */
function nextStep(battle, who, at) {
  const here = at(who.x, who.y);
  let best = null;
  for (const c of around(who)) {
    if (!battle.isFloor(c.x, c.y) || battle.isTaken(c.x, c.y) || battle.isBurning(c.x, c.y)) continue;
    const shut = battle.isShut(c.x, c.y);
    if (!shut && !battle.canStep(who, c.x, c.y)) continue;
    if (shut && c.x !== who.x && c.y !== who.y) continue;
    const cost = at(c.x, c.y);
    if (cost < here && (!best || cost < best.cost)) best = { ...c, cost, shut };
  }
  const end = battle.otherEnd(who.x, who.y);
  if (end && !battle.isBlocked(...end) && at(...end) < (best?.cost ?? here))
    best = { x: end[0], y: end[1], cost: at(...end), shut: false };
  return best;
}

/** An echo comes closer without being seen, then bursts out when it can strike or when it is tired of waiting. */
function moveEcho(battle, echo, points = ECHO_POINTS) {
  const fresh = points === ECHO_POINTS;
  const hidden = !battle.isSeen(echo.x, echo.y);
  if (
    fresh &&
    hidden &&
    (wayToSquad(battle)(echo.x, echo.y) <= KINDS[echo.kind ?? 'staff'].points || echo.waited >= 2)
  ) {
    const group = placeRevealed(battle, echo, false);
    for (const enemy of group) enemy.points = kindOf(enemy).points;
    for (const enemy of group) act(battle, enemy);
    return;
  }
  const start = points;
  while (points > 0 && battle.echoes.includes(echo)) {
    const step = nextStep(battle, echo, wayToSquad(battle));
    if (!step) break;
    if (step.shut) {
      const door = battle.doorAt(step.x, step.y);
      if (battle.holds(door)) break; // only enemies in the open can force it
      battle.openByEnemy(door, false);
    } else {
      if (battle.isSeen(step.x, step.y) || battle.units.some(u => distance(u, step) <= 1)) break;
      echo.x = step.x;
      echo.y = step.y;
      battle.tell('move', { id: echo.id });
    }
    points--;
  }
  echo.waited = points > start - 2 ? echo.waited + 1 : 0;
}

function act(battle, enemy) {
  const kind = kindOf(enemy);
  if (enemy.harmless || (enemy.kind === 'mannequin' && battle.isSeen(enemy.x, enemy.y))) return;
  while (enemy.points > 0 && battle.enemies.includes(enemy) && !battle.over) {
    const prey = DIRS.map(([dx, dy]) => battle.unitAt(enemy.x + dx, enemy.y + dy))
      .filter(Boolean)
      // The back first, then the wounded.
      .sort((a, b) => battle.canStrike(a, enemy) - battle.canStrike(b, enemy) || b.wounded - a.wounded)[0];
    enemy.points--;
    if (prey) {
      battle.attack(enemy, prey);
      enemy.points = 0; // one blow a turn: a wounded soldier always gets a chance to react
    } else if (kind.gun && !enemy.fired && shootAt(battle, enemy, kind.gun)) {
      enemy.points = 0;
    } else {
      const step = nextStep(battle, enemy, wayToSquad(battle, enemy));
      if (!step) return;
      // Wading takes twice as long.
      if (battle.isWater(step.x, step.y) && !step.shut) enemy.points--;
      if (step.shut) {
        const door = battle.doorAt(step.x, step.y);
        const held = battle.holds(door, enemy);
        if (held && !kind.smashes && !battle.dice(2).includes(6))
          battle.tell('bang', { x: door.x, y: door.y });
        else battle.openByEnemy(door, held);
      } else {
        enemy.x = step.x;
        enemy.y = step.y;
        battle.tell('move', { id: enemy.id });
        // A mannequin freezes as soon as somebody looks at it.
        if (enemy.kind === 'mannequin' && battle.isSeen(enemy.x, enemy.y)) enemy.points = 0;
      }
    }
    if (battle.enemies.includes(enemy)) battle.watchFire(enemy);
  }
}

/** Copies of soldiers shoot like soldiers: two dice, a six hurts. */
function shootAt(battle, enemy, range) {
  const prey = battle.units
    .filter(u => distance(u, enemy) <= range && battle.lineClear(enemy, u))
    .sort((a, b) => distance(a, enemy) - distance(b, enemy))[0];
  if (!prey) return false;
  const hit = battle.dice(2).includes(6);
  battle.tell('shot', {
    id: enemy.id,
    target: prey.id,
    from: { x: enemy.x, y: enemy.y },
    to: { x: prey.x, y: prey.y },
    hit,
  });
  if (hit) battle.hurt(prey);
  return true;
}

/** The Origin repeats, in a mirror, the last walk of the squad. */
function moveOrigin(battle) {
  const it = battle.enemies.find(e => e.kind === 'origin');
  if (!it) return;
  for (const [dx, dy] of battle.trail.slice(1)) {
    const x = it.x - dx,
      y = it.y + dy;
    const unit = battle.unitAt(x, y);
    if (unit) {
      battle.tell('melee', { id: it.id, x, y, result: 1, behind: false });
      battle.hurt(unit);
      break;
    }
    if (!battle.canStep(it, x, y)) continue;
    it.x = x;
    it.y = y;
    battle.tell('move', { id: it.id });
  }
}
