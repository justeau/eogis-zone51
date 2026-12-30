// The rules of one floor. No drawing here: every change is told to `onEvent`, so the screen can replay it.
import { KINDS, kindOf } from './bestiary.js';
import { DIRS, Floor, distance, key, lineIsClear, relative } from './floor.js';
import { FIRST, POINTS, RANGE, ROLES, SQUAD, WOUNDED_POINTS, nameOf } from './squad.js';
import { enemyPhase, placeRevealed } from './enemies.js';

export const LEVELS = ['easy', 'normal'];
/** How many echoes at the start, one quiet turn out of how many (0: never quiet) or `only` one busy turn out of how many, and from which turn. */
export function paceOf(plan, level) {
  const { start = 2, quiet = 3, from = 1 } = plan.pace ?? {};
  return level === 'easy'
    ? { start: Math.max(0, start - 1), quiet: 2, only: quiet === 2 ? 3 : 0, from }
    : { start, quiet, from };
}
/** Chance that at least one of `dice` reaches `target`. */
export const chance = (dice, target) => 1 - ((target - 1) / 6) ** dice;

export class Battle {
  /** `squad`: the roles that come in, everybody when missing. Pass `saved` (from `save()`) to go on with a game. */
  constructor({
    plan,
    level = 'normal',
    seed = Date.now() % 1e9,
    squad = null,
    fakes = [],
    lost = [],
    saved = null,
  }) {
    this.floor = new Floor(plan);
    this.onEvent = () => {};
    const came = squad ?? FIRST;
    Object.assign(this, {
      number: plan.number,
      level,
      seed,
      turn: 0,
      orders: 0,
      canRedraw: false,
      over: null,
      killed: 0,
      nextId: 1,
      dead: [],
      deadRoles: [],
      units: SQUAD.filter(member => came.includes(member.role)).map((member, i) =>
        this.#recruit(
          member.role,
          plan.start[i],
          plan.startDirs?.[i] ?? plan.startDir ?? 0,
          fakes.includes(member.role),
        ),
      ),
      came,
      fakes,
      lost, // who came in, to play the floor again; `lost`: who died on the floors above
      enemies: [],
      echoes: [],
      fires: [],
      badgeAt: plan.badgeAt ? { x: plan.badgeAt[0], y: plan.badgeAt[1] } : null,
      seated: plan.badge ? { x: plan.badge[0], y: plan.badge[1] } : null,
      found: false, // has the squad seen where the official plan is wrong?
      doors: plan.doors.map(d => ({
        x: d.at[0],
        y: d.at[1],
        kind: d.kind ?? '',
        badge: Boolean(d.badge),
        open: Boolean(d.open),
        locked: false,
        broken: false,
      })),
      pile: [],
      tasks: (plan.tasks ?? []).map(task => ({ id: task.id, done: false })),
      blocks: Object.fromEntries((plan.blocks ?? []).map(([x, y, kind]) => [key(x, y), kind])), // squares closed for now: wall, rubble, roots
      water: [...(plan.water ?? [])],
      lit: [],
      known: [],
      seenWalls: [],
      shutVents: [],
      ladders: structuredClone(plan.ladders ?? []),
      wagon: plan.wagon ? 0 : null,
      trail: [],
      healed: false,
      dug: false,
      twist: false,
      twin: null,
      twinDone: false,
      crumbled: -1,
    });
    if (saved) {
      Object.assign(this, structuredClone(saved));
      return;
    }
    for (const [x, y, alive] of plan.mannequins ?? [])
      this.enemies.push({
        id: this.nextId++,
        x,
        y,
        points: 0,
        face: 0,
        kind: 'mannequin',
        hp: 1,
        harmless: !alive,
      });
    if (plan.origin)
      this.enemies.push({
        id: this.nextId++,
        x: plan.origin[0],
        y: plan.origin[1],
        points: 0,
        face: 0,
        kind: 'origin',
        hp: 99,
      });
    if (this.has('knowsPlans')) {
      this.found = true;
      if (!plan.sealed)
        for (const [k, kind] of Object.entries(this.blocks)) if (kind === 'wall') delete this.blocks[k];
    }
    const gates = this.gates();
    for (let i = 0; i < paceOf(plan, level).start; i++) this.addEcho(gates[i % gates.length]);
    // On floor 18 the dead of the squad are waiting, five at most.
    if (plan.dead)
      for (const role of (lost.length ? lost : came).slice(0, 5))
        this.addEcho(gates[this.nextId % gates.length], 1, 'double', role);
    this.startTurn();
  }
  #recruit(role, [x, y], dir = 0, fake = false) {
    return {
      id: role,
      role,
      name: nameOf(role),
      x,
      y,
      dir,
      points: 0,
      wounded: false,
      watch: false,
      guard: false,
      jammed: false,
      freeShot: false,
      aim: 0,
      badge: false,
      charges: ROLES[role].charges ?? 0,
      fake,
    };
  }
  /** Is somebody with this talent still here? */
  has(talent) {
    return this.units.some(u => ROLES[u.role][talent]);
  }

  save() {
    const { floor, onEvent, ...state } = this;
    return structuredClone(state);
  }

  tell(type, details = {}) {
    this.onEvent({ type, ...details });
  }

  // ---- Chance -------------------------------------------------------------------------------
  random() {
    // mulberry32: the seed is saved, so leaving the page does not change the luck
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  die() {
    return 1 + Math.floor(this.random() * 6);
  }
  dice(n) {
    return Array.from({ length: n }, () => this.die());
  }

  // ---- What stands where ----------------------------------------------------------------------
  unitAt(x, y) {
    return this.units.find(u => u.x === x && u.y === y);
  }
  enemyAt(x, y) {
    return this.enemies.find(e => e.x === x && e.y === y);
  }
  echoAt(x, y) {
    return this.echoes.find(e => e.x === x && e.y === y);
  }
  doorAt(x, y) {
    return this.doors.find(d => d.x === x && d.y === y);
  }
  isShut(x, y) {
    const d = this.doorAt(x, y);
    return Boolean(d) && !d.open;
  }
  /** Is there floor here, and is it free of walls, rubble and roots? */
  isFloor(x, y) {
    return this.floor.has(x, y) && !this.blocks[key(x, y)];
  }
  isWater(x, y) {
    return this.water.includes(this.floor.piece(x, y));
  }
  personAt(x, y) {
    return this.floor.plan.tasks?.find(
      task => task.person && task.at[0] === x && task.at[1] === y && !this.isDone(task),
    );
  }
  wagonAt(x, y) {
    const at = this.wagon === null ? null : this.floor.plan.wagon.track[this.wagon];
    return Boolean(at) && at[0] === x && at[1] === y;
  }
  isDark(x, y) {
    return Boolean(this.floor.plan.dark) && !this.lit.includes(this.floor.piece(x, y));
  }
  /** Silent enemies show only when somebody sees them, or when they wade. */
  isShown(enemy) {
    return !kindOf(enemy).silent || this.isWater(enemy.x, enemy.y) || this.isSeen(enemy.x, enemy.y);
  }
  isBurning(x, y) {
    return this.fires.includes(this.floor.piece(x, y));
  }
  isTaken(x, y) {
    return Boolean(
      this.unitAt(x, y) ||
      this.enemyAt(x, y) ||
      this.echoAt(x, y) ||
      (this.seated?.x === x && this.seated.y === y) ||
      this.personAt(x, y) ||
      this.wagonAt(x, y),
    );
  }
  isBlocked(x, y) {
    return !this.isFloor(x, y) || this.isShut(x, y) || this.isTaken(x, y) || this.isBurning(x, y);
  }
  /** One step, diagonals included, but never squeezed between two obstacles. */
  canStep(from, x, y) {
    if (this.isBlocked(x, y)) return false;
    const diagonal = x !== from.x && y !== from.y;
    return !diagonal || !(this.isBlocked(x, from.y) && this.isBlocked(from.x, y));
  }
  sees(unit, x, y) {
    const { ahead, aside } = relative(unit.dir, x - unit.x, y - unit.y);
    if (ahead < 1 || aside > ahead) return false;
    if (this.isDark(x, y) && distance(unit, { x, y }) > 3) return false;
    return this.lineClear(unit, { x, y });
  }
  /** A shut grid stops people, not looks. */
  lineClear(from, to) {
    return lineIsClear(
      from,
      to,
      (x, y) =>
        !this.isFloor(x, y) ||
        (this.isShut(x, y) && this.doorAt(x, y).kind !== 'grid') ||
        this.isBurning(x, y) ||
        this.isTaken(x, y),
    );
  }
  isSeen(x, y) {
    return this.units.some(u => this.sees(u, x, y));
  }
  /** The three squares in front of a soldier, straight ahead first. */
  inFront({ x, y, dir }) {
    const [fx, fy] = DIRS[dir];
    return [
      [x + fx, y + fy],
      [x + fx + fy, y + fy + fx],
      [x + fx - fy, y + fy - fx],
    ];
  }

  // ---- The squad's turn -----------------------------------------------------------------------
  startTurn() {
    this.turn++;
    this.fires = [];
    for (const u of this.units)
      Object.assign(u, {
        points: u.wounded ? WOUNDED_POINTS : POINTS,
        watch: false,
        guard: false,
        jammed: false,
        freeShot: false,
        aim: 0,
      });
    this.orders = this.die();
    this.canRedraw = this.units.some(u => u.role === 'chef');
    this.trail = [];
    this.tell('turn');
    this.#calendar();
    if (!this.over) this.reveal();
  }
  redraw() {
    if (!this.canRedraw) return;
    this.orders = this.die();
    this.canRedraw = false;
    this.tell('orders');
  }
  /** Own points first, then the shared orders. */
  budget(unit) {
    return unit.points + this.orders;
  }
  #pay(unit, cost) {
    if (this.over || this.budget(unit) < cost) return false;
    const own = Math.min(unit.points, cost);
    unit.points -= own;
    this.orders -= cost - own;
    this.canRedraw = false;
    return true;
  }
  /** Doing anything else ends watching, guarding and the steady aim. */
  #leaveStance(unit) {
    Object.assign(unit, { watch: false, guard: false, aim: 0, freeShot: false });
  }

  /** Every place a soldier can reach: Map of "x,y" to the cheapest { cost, steps }. */
  reach(unit, budget = this.budget(unit)) {
    const best = new Map();
    const states = new Map();
    const layers = Array.from({ length: budget + 1 }, () => []);
    const add = (cost, x, y, dir, steps) => {
      const name = `${x},${y},${dir}`;
      if (cost > budget || (states.has(name) && states.get(name).cost <= cost)) return;
      const state = { cost, x, y, dir, steps };
      states.set(name, state);
      layers[cost].push(state);
    };
    add(0, unit.x, unit.y, unit.dir, []);
    for (const layer of layers)
      for (let i = 0; i < layer.length; i++) {
        const s = layer[i];
        if (states.get(`${s.x},${s.y},${s.dir}`) !== s) continue;
        const place = `${s.x},${s.y}`;
        if (!best.has(place)) best.set(place, s);
        for (const turn of [1, 3])
          add(s.cost + 1, s.x, s.y, (s.dir + turn) % 4, [...s.steps, { dir: (s.dir + turn) % 4 }]);
        const back = this.inFront({ ...s, dir: (s.dir + 2) % 4 });
        for (const [cost, squares] of [
          [1, this.inFront(s)],
          [2, back],
        ])
          for (const [x, y] of squares) {
            // The square the soldier leaves is free again.
            if (x === unit.x && y === unit.y ? false : !this.canStep(s, x, y)) continue;
            const price = cost + (this.isWater(x, y) ? 1 : 0);
            add(s.cost + price, x, y, s.dir, [...s.steps, { x, y, cost: price }]);
          }
      }
    return Object.assign(best, { states });
  }
  /** Cheapest way to stand in front of a door: { cost, steps } without the door itself. */
  wayToDoor(unit, door) {
    let best = null;
    for (const s of this.reach(unit).states.values()) {
      if (s.x === door.x && s.y === door.y) continue;
      if (this.inFront(s).some(([x, y]) => x === door.x && y === door.y) && (!best || s.cost < best.cost))
        best = s;
    }
    return best;
  }
  /** Follows the steps, and stops at once when something new shows up. */
  walk(unit, steps) {
    for (const step of steps) {
      const cost = step.cost ?? 1;
      if (step.x !== undefined && !this.canStep(unit, step.x, step.y)) return false;
      if (!this.#pay(unit, cost)) return false;
      this.#leaveStance(unit);
      if (step.x === undefined) unit.dir = step.dir;
      else {
        if (this.trail[0] !== unit.id) this.trail = [unit.id];
        this.trail.push([step.x - unit.x, step.y - unit.y]);
        unit.x = step.x;
        unit.y = step.y;
      }
      unit.freeShot = ROLES[unit.role].gun;
      this.#pickUp(unit);
      this.tell('move', { id: unit.id });
      if (this.reveal() || this.#wakeGuard()) return false;
    }
    return true;
  }
  turnBy(unit, quarter) {
    return this.walk(unit, [{ dir: (unit.dir + quarter + 4) % 4 }]);
  }

  #pickUp(unit) {
    if (this.badgeAt?.x !== unit.x || this.badgeAt.y !== unit.y) return;
    this.badgeAt = null;
    unit.badge = true;
    this.tell('badge', { id: unit.id });
  }
  /** The seated guard gets up as soon as somebody comes close. */
  #wakeGuard() {
    if (!this.seated || !this.units.some(u => distance(u, this.seated) <= 1)) return false;
    const guard = { id: this.nextId++, ...this.seated, points: 0, face: 1, badge: true };
    this.seated = null;
    this.enemies.push(guard);
    this.tell('guard', { id: guard.id });
    return true;
  }

  canUseDoor(unit, door) {
    if (!this.inFront(unit).some(([x, y]) => x === door.x && y === door.y)) return false;
    if (door.kind === 'remote') return false;
    if (door.badge && !unit.badge && !ROLES[unit.role].opensBadge) return false;
    return !door.open || (!door.broken && !this.isTaken(door.x, door.y));
  }
  useDoor(unit, door) {
    if (!this.canUseDoor(unit, door) || !this.#pay(unit, 1)) return false;
    this.#leaveStance(unit);
    door.open = !door.open;
    door.locked = !door.open; // a door the squad shuts has to be forced
    this.tell('door', { x: door.x, y: door.y });
    this.reveal();
    return true;
  }

  /** Does this door hold back an enemy, or an echo? */
  holds(door, enemy = null) {
    return Boolean(['grid', 'remote'].includes(door.kind) || door.locked || (door.badge && !enemy?.badge));
  }
  openByEnemy(door, forced) {
    Object.assign(door, { open: true, locked: false, broken: forced });
    this.tell('door', { x: door.x, y: door.y, forced });
    this.reveal();
  }

  /** The badge can go to any teammate next to the carrier, or it stays stuck behind others in a corridor. */
  canGive(unit, friend) {
    return unit.badge && friend !== unit && distance(unit, friend) <= 1;
  }
  giveBadge(unit, friend) {
    if (!this.canGive(unit, friend) || !this.#pay(unit, 1)) return false;
    this.#leaveStance(unit);
    unit.badge = false;
    friend.badge = true;
    this.tell('badge', { id: friend.id });
    return true;
  }

  canShoot(unit, enemy) {
    const { gun, range = 99 } = ROLES[unit.role];
    return (
      gun &&
      !unit.jammed &&
      enemy.kind !== 'origin' &&
      distance(unit, enemy) <= range &&
      this.sees(unit, enemy.x, enemy.y)
    );
  }
  shotCost(unit) {
    return unit.freeShot ? 0 : 1;
  }
  /** A second shot at the same target, without moving, is better. */
  shotTarget(unit, enemy) {
    return Math.min(ROLES[unit.role].target ?? 6, kindOf(enemy).target) - (unit.aim === enemy.id ? 1 : 0);
  }
  shoot(unit, enemy) {
    if (!this.canShoot(unit, enemy) || !this.#pay(unit, this.shotCost(unit))) return false;
    Object.assign(unit, { freeShot: false, watch: false, guard: false });
    this.#fire(unit, enemy);
    return true;
  }
  #fire(unit, enemy) {
    const target = this.shotTarget(unit, enemy);
    const roll = this.dice(2);
    const hit = roll.some(d => d >= target);
    unit.aim = hit ? 0 : enemy.id;
    this.tell('shot', {
      id: unit.id,
      target: enemy.id,
      from: { x: unit.x, y: unit.y },
      to: { x: enemy.x, y: enemy.y },
      hit,
    });
    if (hit) this.wound(enemy);
    return roll[0] === roll[1];
  }
  /** A hit: most enemies fall, the big ones need several. */
  wound(enemy) {
    enemy.hp = (enemy.hp ?? 1) - 1;
    if (enemy.hp > 0) this.tell('staggered', { x: enemy.x, y: enemy.y });
    else this.kill(enemy);
  }
  kill(enemy) {
    this.enemies = this.enemies.filter(e => e !== enemy);
    this.killed++;
    if (enemy.badge) this.badgeAt = { x: enemy.x, y: enemy.y };
    this.tell('killed', { x: enemy.x, y: enemy.y });
  }

  canFlame(unit, x, y) {
    return (
      unit.charges > 0 &&
      this.floor.has(x, y) &&
      !this.isShut(x, y) &&
      !this.isBurning(x, y) &&
      distance(unit, { x, y }) <= RANGE &&
      this.floor.piece(x, y) !== this.floor.piece(unit.x, unit.y) &&
      this.sees(unit, x, y)
    );
  }
  /** Fills a whole piece of the map with fire until the end of the turn. */
  flame(unit, x, y) {
    if (!this.canFlame(unit, x, y) || !this.#pay(unit, 2)) return false;
    this.#leaveStance(unit);
    unit.charges--;
    const piece = this.floor.piece(x, y);
    const inside = who => who.x !== undefined && this.floor.piece(who.x, who.y) === piece;
    this.fires.push(piece);
    this.tell('flame', { id: unit.id, piece });
    if (this.seated && inside(this.seated) && this.die() >= 2) {
      this.badgeAt = this.seated;
      this.seated = null;
      this.killed++;
    }
    for (const enemy of this.enemies.filter(inside))
      if (enemy.kind !== 'origin' && this.die() >= 2) this.kill(enemy);
    for (const [k, kind] of Object.entries(this.blocks))
      if (kind === 'roots' && this.floor.pieceOf.get(Number(k)) === piece) delete this.blocks[k];
    this.echoes = this.echoes.filter(echo => {
      if (!inside(echo) || this.die() < 2) return true;
      this.killed += echo.value;
      this.tell('killed', { x: echo.x, y: echo.y });
      return false;
    });
    for (const friend of this.units.filter(inside)) if (this.die() >= 2) this.hurt(friend);
    return true;
  }

  canWatch(unit) {
    const { gun, watch = true } = ROLES[unit.role];
    return gun && watch;
  }
  setWatch(unit) {
    if (!this.canWatch(unit) || unit.watch || !this.#pay(unit, 2)) return false;
    this.#leaveStance(unit);
    unit.watch = true;
    this.tell('watch', { id: unit.id });
    return true;
  }
  setGuard(unit) {
    if (unit.guard || !this.#pay(unit, 2)) return false;
    this.#leaveStance(unit);
    unit.guard = true;
    this.tell('watch', { id: unit.id });
    return true;
  }
  /** Every soldier on watch fires at an enemy that has just acted in view. A double jams the gun. */
  watchFire(enemy) {
    for (const unit of this.units) {
      if (!this.enemies.includes(enemy)) return;
      if (
        !unit.watch ||
        unit.jammed ||
        enemy.harmless ||
        enemy.kind === 'origin' ||
        distance(unit, enemy) > RANGE ||
        !this.sees(unit, enemy.x, enemy.y)
      )
        continue;
      if (!this.#fire(unit, enemy)) continue;
      Object.assign(unit, { jammed: true, watch: false });
      this.tell('jam', { id: unit.id });
    }
  }

  // ---- Hand to hand ---------------------------------------------------------------------------
  /** Dice of both sides when `unit` faces the enemy, or not. */
  meleeDice(unit, facing, enemy) {
    const role = ROLES[unit.role];
    return {
      bonus: facing ? role.melee : 0,
      enemyDice: Math.max(1, kindOf(enemy).dice - (facing && role.shield ? 1 : 0)),
    };
  }
  /** Exact chances of a blow given by `unit`: { win, lose }. */
  strikeOdds(unit, foe) {
    if (foe?.harmless) return { win: 1, lose: 0 };
    const { bonus, enemyDice } = this.meleeDice(unit, true, foe);
    let win = 0,
      lose = 0;
    for (let own = 1; own <= 6; own++) {
      const below = Math.min(1, Math.max(0, own + bonus - 1) / 6) ** enemyDice;
      const upTo = Math.min(1, (own + bonus) / 6) ** enemyDice;
      win += below / 6;
      lose += (1 - upTo) / 6;
    }
    return { win, lose };
  }
  #fight(unit, facing, foe) {
    if (foe.harmless) return 1;
    const { bonus, enemyDice } = this.meleeDice(unit, facing, foe);
    const enemy = Math.max(...this.dice(enemyDice));
    let own = this.die() + bonus;
    if (unit.guard && own <= enemy) own = this.die() + bonus;
    return Math.sign(own - enemy);
  }
  canStrike(unit, enemy) {
    if (enemy.kind === 'origin') return false;
    const [x, y] = this.inFront(unit)[0];
    return enemy.x === x && enemy.y === y;
  }
  strike(unit, enemy) {
    if (!this.canStrike(unit, enemy) || !this.#pay(unit, 1)) return false;
    this.#leaveStance(unit);
    const result = this.#fight(unit, true, enemy);
    this.tell('melee', { id: unit.id, x: enemy.x, y: enemy.y, result });
    if (result > 0) this.wound(enemy);
    if (result < 0) this.hurt(unit);
    return true;
  }
  /** An enemy attacks. From behind, the soldier can at best turn round. */
  attack(enemy, unit) {
    const facing = this.canStrike(unit, enemy);
    const result = this.#fight(unit, facing, enemy);
    this.tell('melee', { id: enemy.id, x: unit.x, y: unit.y, result: -result, behind: !facing });
    Object.assign(unit, { watch: false, aim: 0 });
    if (result < 0) return this.hurt(unit);
    if (facing && result > 0) return enemy.kind === 'origin' ? undefined : this.wound(enemy);
    if (!facing) {
      unit.dir = DIRS.findIndex(([dx, dy]) => unit.x + dx === enemy.x && unit.y + dy === enemy.y);
      this.tell('move', { id: unit.id });
      this.reveal();
    }
  }
  /** The first blow wounds, the second one kills for good. */
  hurt(unit) {
    if (!unit.wounded) {
      Object.assign(unit, { wounded: true, watch: false, guard: false });
      this.tell('wounded', { id: unit.id, x: unit.x, y: unit.y });
      return;
    }
    this.units = this.units.filter(u => u !== unit);
    this.dead.push(unit.name);
    this.deadRoles.push(unit.role);
    if (unit.badge) this.badgeAt = { x: unit.x, y: unit.y };
    this.tell('dead', { id: unit.id, name: unit.name, x: unit.x, y: unit.y });
    if (!this.units.length) this.finish('lost');
  }

  // ---- Echoes ---------------------------------------------------------------------------------
  /** An echo hides one to three enemies. Each floor says how many of each are in the pile. */
  drawEcho() {
    if (!this.pile.length) {
      this.pile = this.floor.plan.pile.flatMap((count, i) => Array(count).fill(i + 1));
      for (let i = this.pile.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.pile[i], this.pile[j]] = [this.pile[j], this.pile[i]];
      }
    }
    return this.pile.pop();
  }
  /** New echoes wait outside, at an entry, before they step in. */
  addEcho([x, y, vent], value = this.drawEcho(), kind = null, role = null) {
    this.echoes.push({
      id: this.nextId++,
      value: vent ? Math.min(2, value) : value,
      gate: { x, y },
      waited: 0,
      ...(vent && { kind: 'climber', vent: true }),
      ...(kind && { kind, role }),
    });
  }
  /** Where they come in: entries, and vents that are still open. */
  gates() {
    const { entries, vents = [] } = this.floor.plan;
    return [
      ...entries.filter(([x, y]) => this.isFloor(x, y)),
      ...vents.flatMap(([x, y], i) => (this.shutVents.includes(i) ? [] : [[x, y, true]])),
    ];
  }
  /** Echoes in view turn into enemies. Returns true when something showed up. */
  reveal() {
    let found = false;
    for (const echo of [...this.echoes]) {
      if (echo.x === undefined || !this.isSeen(echo.x, echo.y)) continue;
      placeRevealed(this, echo, true);
      found = true;
    }
    this.#look();
    return this.#seeCollapse() || this.#seeSecrets() || found;
  }
  /** Floors without a plan: remembers what has been seen. */
  #look() {
    const { hidden, unlisted = [] } = this.floor.plan;
    if (!hidden && !unlisted.length) return;
    const known = new Set(this.known);
    for (const c of this.floor.cells) {
      const k = key(c.x, c.y);
      if (
        !known.has(k) &&
        (hidden || unlisted.includes(this.floor.piece(c.x, c.y))) &&
        (this.unitAt(c.x, c.y) || this.isSeen(c.x, c.y))
      )
        this.known.push(k);
    }
  }
  /** A false wall gives way to whoever stands beside it. */
  #seeSecrets() {
    let found = false;
    for (const [k, kind] of Object.entries(this.blocks)) {
      const x = k % 100,
        y = Math.floor(k / 100);
      if (
        kind === 'wall' &&
        !this.seenWalls.includes(Number(k)) &&
        ((this.found && !this.floor.plan.trap) || this.isSeen(x, y))
      )
        this.seenWalls.push(Number(k));
      // A door walled up for good: the official plan still shows it, until somebody sees the wall.
      if (
        kind === 'wall' &&
        this.floor.plan.sealed &&
        !this.found &&
        this.floor.plan.walledUp &&
        this.isSeen(x, y)
      ) {
        this.found = true;
        this.tell('collapse');
        found = true;
      }
      if (
        kind !== 'wall' ||
        this.floor.plan.sealed ||
        !this.units.some(u => Math.abs(u.x - x) + Math.abs(u.y - y) === 1)
      )
        continue;
      delete this.blocks[k];
      this.tell('secret', { x, y });
      found = true;
    }
    return found;
  }
  #seeCollapse() {
    const { collapse } = this.floor.plan;
    if (!collapse || this.found) return false;
    const [x, y] = collapse.at;
    if (!this.isSeen(x, y) && !this.unitAt(x, y)) return false;
    this.found = true;
    this.tell('collapse', { x, y });
    return true;
  }

  // ---- Tasks: fuses, levers, panels, people --------------------------------------------------------
  isDone(task) {
    return this.tasks.find(it => it.id === task.id)?.done ?? false;
  }
  isReady() {
    const { tasks = [], wagon } = this.floor.plan;
    return (
      tasks.every(task => !task.need || this.isDone(task)) &&
      (!wagon || this.wagon === wagon.track.length - 1)
    );
  }
  canDo(unit, task) {
    const [x, y] = task.at;
    return (
      !this.isDone(task) &&
      Math.abs(unit.x - x) + Math.abs(unit.y - y) <= 1 &&
      this.isFloor(x, y) &&
      (!task.after || task.after.every(id => this.tasks.find(it => it.id === id).done))
    );
  }
  /** `choice`: which vent to shut, or false to leave somebody behind. */
  doTask(unit, task, choice = null) {
    if (!this.canDo(unit, task) || !this.#pay(unit, task.cost)) return false;
    this.#leaveStance(unit);
    const state = this.tasks.find(it => it.id === task.id);
    if (task.vents) {
      this.shutVents.push(choice);
      this.echoes = this.echoes.filter(
        e =>
          !(
            e.x === undefined &&
            e.vent &&
            this.floor.plan.vents[choice].every((v, i) => v === [e.gate.x, e.gate.y][i])
          ),
      );
      state.done = this.shutVents.length >= task.vents;
    } else state.done = true;
    const [x, y] = task.at;
    this.tell('task', { id: unit.id, task: task.id, x, y });
    if (task.person) {
      if (choice === false || task.voice) this.#ambush(task);
      else {
        this.units.push({
          ...this.#recruit(task.person, task.at, (unit.dir + 2) % 4, Boolean(task.fake)),
          points: 2,
        });
        this.tell('joined', { id: task.person });
      }
    }
    for (const [dx, dy] of task.opens ?? []) this.#open(this.doorAt(dx, dy));
    if (task.opensAll) for (const door of this.doors) if (!door.badge) this.#open(door);
    for (const [bx, by] of task.unblocks ?? []) {
      delete this.blocks[key(bx, by)];
      this.tell('secret', { x: bx, y: by });
    }
    if (task.lights?.length) {
      this.lit.push(...task.lights);
      this.tell('light', { x, y });
    }
    if (task.shock) this.#shock();
    if (this.floor.plan.allOpen && this.isReady()) for (const door of this.doors) this.#open(door);
    if (this.floor.plan.twist?.on === 'tasks' && this.isReady()) this.#twist();
    if (this.floor.plan.twist?.on === `task:${task.id}`) this.#twist();
    if (this.floor.plan.twin === task.id) this.#meetTwin();
    this.reveal();
    return true;
  }
  #open(door) {
    if (door.open) return;
    Object.assign(door, { open: true, locked: false });
    this.tell('door', { x: door.x, y: door.y });
  }
  /** It was not a survivor. */
  #ambush(task) {
    const [x, y] = task.at;
    const add = (cx, cy) => {
      const e = {
        id: this.nextId++,
        x: cx,
        y: cy,
        points: 0,
        face: 1,
        kind: task.voice ? 'climber' : 'double',
        role: task.voice ? null : task.person,
        hp: 1,
      };
      this.enemies.push(e);
      this.tell('revealed', { id: e.id, x: cx, y: cy });
    };
    add(x, y);
    if (task.voice)
      for (const [dx, dy] of DIRS)
        if (this.enemies.length < 12 && this.canStep({ x, y }, x + dx, y + dy)) {
          add(x + dx, y + dy);
          break;
        }
  }
  #shock() {
    this.tell('shock');
    for (const e of this.enemies.filter(it => this.isWater(it.x, it.y))) this.kill(e);
    this.echoes = this.echoes.filter(e => {
      const wet = e.x !== undefined && this.isWater(e.x, e.y);
      if (wet) this.killed += e.value;
      return !wet;
    });
    for (const u of this.units.filter(it => this.isWater(it.x, it.y))) this.hurt(u);
  }
  #twist() {
    if (this.twist) return;
    this.twist = true;
    this.tell('twist');
  }
  /** Two people with the same face: the player has to choose. */
  #meetTwin() {
    const real = this.units.filter(u => !u.fake);
    if (!real.length) return;
    this.twin = {
      role: real[Math.floor(this.random() * real.length)].role,
      side: this.random() < 0.5 ? 0 : 1,
    };
  }
  /** `side`: the one the player takes, 0 left or 1 right. */
  answerTwin(side) {
    if (!this.twin) return;
    const unit = this.units.find(u => u.role === this.twin.role);
    if (unit && side !== this.twin.side) {
      unit.fake = true;
      this.lost.push(unit.role);
    }
    this.twin = null;
    this.twinDone = true;
    this.tell('orders');
  }

  // ---- Ladders, cart, roots, talents -----------------------------------------------------------------
  otherEnd(x, y) {
    for (const [a, b] of this.ladders) {
      if (a[0] === x && a[1] === y) return b;
      if (b[0] === x && b[1] === y) return a;
    }
    return null;
  }
  canClimb(unit) {
    const end = this.otherEnd(unit.x, unit.y);
    return Boolean(end) && !this.isBlocked(...end);
  }
  climb(unit) {
    if (!this.canClimb(unit) || !this.#pay(unit, 1)) return false;
    this.#leaveStance(unit);
    [unit.x, unit.y] = this.otherEnd(unit.x, unit.y);
    this.tell('move', { id: unit.id });
    this.reveal();
    return true;
  }
  canPush(unit) {
    if (this.wagon === null) return false;
    const { track } = this.floor.plan.wagon;
    const at = track[this.wagon],
      next = track[this.wagon + 1];
    if (!next || Math.abs(unit.x - at[0]) + Math.abs(unit.y - at[1]) !== 1) return false;
    return !(unit.x === next[0] && unit.y === next[1]) && !this.isBlocked(...next);
  }
  push(unit) {
    if (!this.canPush(unit) || !this.#pay(unit, 1)) return false;
    this.#leaveStance(unit);
    const { track, runs } = this.floor.plan.wagon;
    [unit.x, unit.y] = track[this.wagon];
    this.wagon++;
    unit.dir = Math.max(
      0,
      DIRS.findIndex(
        ([dx, dy]) => track[this.wagon][0] - unit.x === dx && track[this.wagon][1] - unit.y === dy,
      ),
    );
    this.tell('push', { id: unit.id });
    // The last slope: it goes on alone and stops for nobody.
    if (this.wagon >= runs)
      while (this.wagon < track.length - 1) {
        const [x, y] = track[this.wagon + 1];
        const enemy = this.enemyAt(x, y),
          friend = this.unitAt(x, y);
        if (this.isShut(x, y)) this.openByEnemy(this.doorAt(x, y), true);
        if (enemy) this.kill(enemy);
        this.echoes = this.echoes.filter(e => e.x !== x || e.y !== y);
        if (friend) {
          const aside = this.floor.cells.find(
            c =>
              distance(c, friend) === 1 &&
              !track.some(([tx, ty]) => tx === c.x && ty === c.y) &&
              !this.isBlocked(c.x, c.y),
          );
          if (!aside) break;
          Object.assign(friend, { x: aside.x, y: aside.y });
          this.hurt(friend);
        }
        this.wagon++;
        this.tell('push', { id: unit.id });
      }
    this.reveal();
    return true;
  }
  /** Something to clear just ahead: roots for everybody, anything once per floor for the driller. */
  canClear(unit) {
    const [x, y] = this.inFront(unit)[0];
    const kind = this.floor.has(x, y) && this.blocks[key(x, y)];
    if (kind === 'roots') return true;
    return Boolean(kind) && kind !== 'void' && Boolean(ROLES[unit.role].digs) && !this.dug;
  }
  clear(unit) {
    if (!this.canClear(unit) || !this.#pay(unit, 3)) return false;
    this.#leaveStance(unit);
    const [x, y] = this.inFront(unit)[0];
    if (this.blocks[key(x, y)] !== 'roots') this.dug = true;
    delete this.blocks[key(x, y)];
    this.tell('secret', { x, y });
    this.reveal();
    return true;
  }
  canHeal(unit, friend) {
    return Boolean(ROLES[unit.role].heals) && !this.healed && friend.wounded && distance(unit, friend) <= 1;
  }
  heal(unit, friend) {
    if (!this.canHeal(unit, friend) || !this.#pay(unit, 2)) return false;
    this.#leaveStance(unit);
    this.healed = true;
    friend.wounded = false;
    this.tell('healed', { id: friend.id, x: friend.x, y: friend.y });
    return true;
  }

  // ---- What the floor does by itself, at the start of a turn -------------------------------------------
  #calendar() {
    const { events = [], flood = [], roots, crumble, twist, mutes, split } = this.floor.plan;
    // Two groups: when one of them is gone, nobody is left to open the doors of the other, so they give way.
    if (split && (this.units.every(u => u.x < split) || this.units.every(u => u.x > split)))
      for (const door of this.doors) if (door.kind === 'remote') this.#open(door);
    for (const event of events)
      if (event.turn === this.turn) {
        for (const [x, y] of event.unblock ?? []) delete this.blocks[key(x, y)];
        // Nobody is ever walled in: a square with somebody on it stays open.
        for (const [x, y] of event.block ?? [])
          if (!this.isTaken(x, y)) this.blocks[key(x, y)] = event.kind ?? 'wall';
        if (event.ladder) this.ladders.push(event.ladder);
        for (const [x, y, kind] of event.spawn ?? [])
          if (!this.isBlocked(x, y))
            this.enemies.push({ id: this.nextId++, x, y, points: 0, face: 0, kind, hp: KINDS[kind].hp });
        this.tell('floorMoves', { note: event.note });
      }
    for (const rise of flood)
      if (rise.turn === this.turn) {
        this.water.push(...rise.pieces);
        this.tell('flood');
      }
    if (roots) this.#growRoots(roots);
    if (crumble && this.turn >= crumble.from)
      this.#crumble((this.turn - crumble.from + 1) * crumble.rate - 1);
    if (mutes && this.turn % mutes === 0) this.#sendMute();
    if (twist?.on === `turn:${this.turn}`) this.#twist();
  }
  #sendMute() {
    const free = this.gates().filter(([x, y]) => !this.isTaken(x, y) && !this.isSeen(x, y));
    if (!free.length) return;
    const [x, y] = free[Math.floor(this.random() * free.length)];
    this.enemies.push({ id: this.nextId++, x, y, points: 0, face: 0, kind: 'mute', hp: 1 });
  }
  /** The roots gain a square or two a turn, towards the water. */
  #growRoots({ towards, then, after, speed = 1 }) {
    const goal = this.tasks.find(it => it.id === after)?.done ? then : towards;
    for (let n = 0; n < speed; n++) {
      const edge = this.floor.cells.filter(
        c =>
          !this.isBlocked(c.x, c.y) &&
          !this.doorAt(c.x, c.y) &&
          !this.floor.plan.tasks.some(task => task.at[0] === c.x && task.at[1] === c.y) &&
          this.floor.piece(c.x, c.y) !== this.floor.piece(...this.floor.plan.exit) &&
          DIRS.some(([dx, dy]) => this.blocks[key(c.x + dx, c.y + dy)] === 'roots'),
      );
      if (!edge.length) return;
      edge.sort(
        (a, b) => Math.hypot(a.x - goal[0], a.y - goal[1]) - Math.hypot(b.x - goal[0], b.y - goal[1]),
      );
      const c = edge[Math.min(edge.length - 1, Math.floor(this.random() * 3))];
      this.blocks[key(c.x, c.y)] = 'roots';
    }
    this.tell('floorMoves', {});
  }
  /** The ground goes, row after row, with whoever is still on it. */
  #crumble(row) {
    this.crumbled = row;
    for (const c of this.floor.cells) if (c.y <= row) this.blocks[key(c.x, c.y)] = 'void';
    this.tell('floorMoves', { note: 'crumble' });
    this.enemies = this.enemies.filter(e => e.y > row);
    this.echoes = this.echoes.filter(e => (e.y ?? e.gate.y) > row);
    for (const u of this.units.filter(it => it.y <= row)) {
      u.wounded = true;
      this.hurt(u);
    }
  }

  // ---- End of turn, end of game -----------------------------------------------------------------
  endTurn() {
    if (this.over) return;
    this.tell('enemies');
    enemyPhase(this);
    const { deadline, origin, ring } = this.floor.plan;
    if (!this.over && origin && this.isReady()) {
      const it = this.enemies.find(e => e.kind === 'origin');
      if (it.x >= ring[0] && it.x <= ring[2] && it.y >= ring[1] && it.y <= ring[3]) {
        this.#twist();
        return this.finish('won');
      }
    }
    if (!this.over && this.turn >= deadline) return this.canLeave() ? this.leave() : this.finish('late');
    if (!this.over) this.startTurn();
  }
  /** In the last room: a lift, a staircase… */
  isOut(unit) {
    return (
      Boolean(this.floor.plan.exit) &&
      this.floor.piece(unit.x, unit.y) === this.floor.piece(...this.floor.plan.exit)
    );
  }
  canLeave() {
    return (
      !this.over &&
      this.isReady() &&
      this.units.some(u => this.isOut(u) && (u.badge || !this.floor.plan.badge))
    );
  }
  /** The squad goes down with those who are in the last room. The others are lost. */
  leave() {
    if (!this.canLeave()) return;
    this.left = this.units.filter(u => !this.isOut(u)).map(u => u.name);
    this.dead.push(...this.left);
    this.deadRoles.push(...this.units.filter(u => !this.isOut(u)).map(u => u.role));
    this.units = this.units.filter(u => this.isOut(u));
    if (this.floor.plan.twist?.on === 'win') this.#twist();
    this.finish('won');
  }
  /** The lift of floor 17 has no bottom. */
  inTrap(unit) {
    const { trap } = this.floor.plan;
    return Boolean(trap) && this.floor.piece(unit.x, unit.y) === this.floor.piece(...trap);
  }
  takeTrap() {
    const fallen = this.units.filter(u => this.inTrap(u));
    if (!fallen.length) return;
    this.tell('trap');
    this.units = this.units.filter(u => !fallen.includes(u));
    this.dead.push(...fallen.map(u => u.name));
    this.deadRoles.push(...fallen.map(u => u.role));
    if (!this.units.length) this.finish('lost');
  }
  finish(result) {
    this.over = result;
    this.tell('over');
  }
}
