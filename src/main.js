// The game screen: what the player touches, what the buttons offer, and the replay of what happened.
import { PLANS } from '../plans/index.mjs';
import { Battle, chance } from './battle.js';
import { officialPlan } from './blueprint.js';
import {
  ERAS,
  FLOORS,
  campaignAt,
  endingOf,
  eraOf,
  goDown,
  mustChoose,
  newCampaign,
  tryAgain,
  usualSquad,
} from './campaign.js';
import { choicePage, floorsPage, squadPage } from './cards.js';
import { key } from './floor.js';
import { Feed } from './feed.js';
import { goalOf } from './goal.js';
import { aboutPage, isOpen, page, rulesPage, settingsPage } from './menu.js';
import { onSettings, settings, store } from './settings.js';
import { pauseSound, play, setTension } from './sound.js';
import { ROLES, SQUAD, modelOf, nameOf } from './squad.js';
import { percent, t } from './text.js';
import { View } from './view.js';
import { World, enemyModel, heightOf } from './world.js';

const { art, models } = window.PACKED;
const $ = id => document.getElementById(id);
const wait = ms =>
  new Promise(done =>
    setTimeout(
      done,
      ms * (settings.speed === 'fast' && document.body.classList.contains('waiting') ? 0.5 : 1),
    ),
  );

let battle = null;
let view = null;
let world = null; // stays null when the browser has no 3D: the plan alone is enough to play
let feed = null;
let chosen = null; // id of the soldier in hand
let eye = null; // id of the soldier whose camera is on
let wish = null; // what a second touch, or the yellow button, will do: { label, cost, detail, run, key, path, squares }
let lastSpot = null; // where the last touch was, in pixels
let aiming = false; // choosing where to send the flames
let busy = false;
let campaign = null; // the descent as it was when this floor started
let events = [];

// ---- Starting ------------------------------------------------------------------------------------
function prepare() {
  battle = new Battle({ plan: PLANS[1] });
  view = new View($('stage'), battle.floor, art);
  view.onTap = tap;
  try {
    world = new World($('gl'), art, models);
    world.load(battle.floor);
    feed = new Feed(world, art);
    world.ready.then(() => battle && show(battle));
  } catch (problem) {
    console.warn('No 3D here:', problem);
    world = null;
  }
  applySettings();
  requestAnimationFrame(frame);
}
/** Starts a floor: { number, level, squad, fakes, lost }, or goes on with one: { saved }. */
function open({ number = 1, ...options }) {
  const plan = PLANS[options.saved ? (options.saved.number ?? 1) : number]; // games saved before floor 2 have no number
  const before = battle.floor.plan;
  battle = new Battle({ plan, ...options });
  if (plan !== before) {
    view.load(battle.floor);
    world?.load(battle.floor);
    nameRooms();
  }
  battle.onEvent = event => events.push({ ...event, state: { ...battle.save(), ...seenBy() } });
  Object.assign(view, { aimed: 0, selected: null });
  world?.reset();
  chosen = battle.units[0]?.id ?? null;
  eye = chosen;
  wish = null;
  aiming = false;
  events = [];
  view.setWhole(false);
  view.comfortable();
  centerOnSquad();
  refresh();
}
function centerOnSquad() {
  const u = current() ?? battle.units[0];
  if (u) view.center(u.x, u.y + (battle.floor.plan.startDir ? 1 : -1));
}
/** What the screen may show: silent enemies only when somebody sees them, and the size of an echo when somebody can count. */
const seenBy = () => ({
  shown: battle.enemies.filter(e => battle.isShown(e)).map(e => e.id),
  counts: battle.has('readsEchoes'),
});
const current = () => battle.units.find(u => u.id === chosen);

function applySettings(name) {
  const { classList } = document.body;
  const camera = Boolean(world) && settings.quality !== 'off';
  classList.toggle('no3d', !world);
  classList.toggle('nocamera', !camera);
  classList.toggle('grain', settings.grain);
  classList.toggle('calm', !settings.flashes);
  classList.toggle('big', settings.bigText);
  document.documentElement.lang = settings.language;
  document.title = t('title');
  if (world) world.steady = !settings.flashes;
  nameRooms();
  $('orders').title = t('ordersTitle');
  $('goal').title = t('goalTitle');
  for (const [id, words] of [
    ['swap', 'swap'],
    ['whole', 'whole'],
    ['menu', 'menu'],
  ]) {
    $(id).title = t(words);
    $(id).setAttribute('aria-label', t(words));
  }
  if (name && battle) refresh();
}
const roomName = room => t('rooms.' + room);
function nameRooms() {
  view.name(roomName);
  // The signs need the font of the titles.
  if (world) document.fonts.load('700 66px Titles').finally(() => world.signs(roomName));
}
onSettings(applySettings);
/** The words that belong to the floor being played. */
const here = (name, ...values) => t(`floors.${battle.floor.plan.number}.${name}`, ...values);

// ---- Every frame ------------------------------------------------------------------------------------
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!world || document.hidden || document.body.classList.contains('title')) return;
  const every = { high: 14, medium: 30, low: 40, off: 60 }[settings.quality];
  if (now - last < every) return;
  const seconds = Math.min(0.1, (now - last) / 1000);
  last = now;
  world.pace = settings.speed === 'fast' ? 1.8 : 1;
  world.resize(Math.min(devicePixelRatio, { high: 2, medium: 1.4, low: 0.8, off: 1 }[settings.quality]));
  world.step(seconds);
  world.draw(
    { box: $('stage').getBoundingClientRect(), view: view.shown() },
    settings.quality === 'off' ? null : $('feed').getBoundingClientRect(),
  );
  if (settings.quality !== 'off') feed.follow();
}

/** Shows a state everywhere: plan, 3D and camera. */
function show(state) {
  if (state === battle) state = { ...battle, ...seenBy() };
  view.render(state);
  if (!world) return;
  world.sync(state, eye);
  const unit = state.units.find(u => u.id === eye) ?? null;
  feed.show(
    unit,
    SQUAD.filter(m => battle.came.includes(m.role) || battle.units.some(u => u.role === m.role)).findIndex(
      m => m.role === eye,
    ) + 1,
    state.turn,
    view.aimed,
  );
}
/** A sound at a place, heard by the soldier whose camera is on. */
const STEPS = { dog: 'paws', brute: 'heavy', climber: 'scrape', double: 'step' };
/** Pistols, the shotgun, and rifles for everybody else, copies included. */
const weaponOf = who => (who?.role === 'silva' ? 'pump' : who && ROLES[who.role].range ? 'pistol' : 'shot');
function sound(name, at = null) {
  const ear = battle.units.find(u => u.id === eye) ?? battle.units[0];
  if (!at || !ear) return play(name);
  const dx = at.x - ear.x,
    dy = at.y - ear.y;
  const right = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ][ear.dir];
  play(name, (dx * right[0] + dy * right[1]) / 4, Math.hypot(dx, dy));
}
const buzz = pattern => settings.vibration && navigator.vibrate?.(pattern);

// ---- Doing something, then showing it --------------------------------------------------------------
async function perform(action) {
  if (busy) return;
  busy = true;
  wish = null;
  lastSpot = null;
  aiming = false;
  view.aimed = 0;
  action();
  // Saved before the replay: closing the page does not bring anybody back.
  store.set('save', battle.over ? null : battle.save());
  await replay();
  busy = false;
  if (!current()) chosen = battle.units[0]?.id ?? null;
  eye = chosen;
  refresh();
  if (battle.twin) await chooseTwin();
  if (battle.over) showEnd();
}
/** Floor 19: two people with the same face. The real one wears its badge on the heart side; the game never says it. */
async function chooseTwin() {
  const { role, side } = battle.twin;
  const picture = art['pres_' + modelOf(role)];
  const looks = [0, 1].map(i => ({ picture, copy: i !== side, tag: !WITH_BADGE.includes(modelOf(role)) }));
  const answer = await choicePage({
    title: t('twinAsk'),
    text: t('twinNote', nameOf(role)),
    looks,
    buttons: [
      [t('twinLeft'), 0],
      [t('twinRight'), 1],
    ],
  });
  battle.answerTwin(answer);
  events = [];
  store.set('save', battle.save());
  refresh();
}
const WITH_BADGE = ['novak', 'ferrer', 'whitlock', 'aronsen']; // painted with their badge; the others get one on the close look

async function replay() {
  const list = events;
  events = [];
  const wasWhole = view.whole;
  const { classList } = document.body;
  /** During the enemies' turn, the camera goes to the soldier something happens to. */
  const watch = async (id, state) => {
    if (!classList.contains('waiting') || eye === id) return;
    eye = id;
    show(state);
    await wait(220);
  };
  for (const event of list) {
    const { type, state } = event;
    const who = state.units.find(u => u.id === event.id);
    const enemy = state.enemies.find(e => e.id === event.id);
    view.selected = chosen;
    if (type === 'enemies') {
      view.selected = null;
      $('tip').textContent = t('theyMove');
      classList.add('waiting');
      play('theirs');
      if (view.svg.clientWidth / view.floor.width < 60) view.setWhole(true); // on a small screen, watch the whole floor
    }
    if (type === 'shot') {
      await watch(event.id, state);
      view.shot(event.from, event.to);
      view.word(event.to.x, event.to.y, t(event.hit ? 'hit' : 'miss'));
      if (settings.flashes) world?.flash(event.from);
      if (eye === event.id) {
        feed?.recoil();
        world?.kick(0.5);
      }
      sound(weaponOf(who), event.from);
      sound(event.hit ? 'hit' : 'miss', event.to);
    }
    if (type === 'melee' && typeof event.id === 'number') {
      const target = state.units.find(u => u.x === event.x && u.y === event.y);
      if (target) await watch(target.id, state);
    }
    show(state);
    view.mark();
    if (type === 'shot') await wait(300);
    else if (type === 'move') {
      const at = who ?? enemy;
      const wet = at && battle.isWater(at.x, at.y);
      if (at && (wet || at.kind !== 'mute'))
        sound(wet ? 'splash' : who ? 'step' : (STEPS[enemy.kind] ?? 'shuffle'), at);
      await wait(who ? 135 : enemy ? 150 : 40);
    } else if (type === 'revealed') {
      view.word(event.x, event.y, '!', true);
      sound('reveal', event);
      await wait(240);
    } else if (type === 'killed') {
      world?.puddle(event.x, event.y);
      sound('dissolve', event);
      await wait(120);
    } else if (type === 'jam') {
      view.word(who.x, who.y, t('jam'), true);
      sound('jam', who);
      await wait(420);
    } else if (type === 'melee') {
      view.word(
        event.x,
        event.y,
        t(event.behind ? 'behind' : event.result ? 'contact' : 'parried'),
        event.behind,
      );
      sound('blow', event);
      if (who) feed?.swing();
      world?.kick(0.7);
      await wait(380);
    } else if (type === 'wounded') {
      if (who) await watch(who.id, state);
      view.word(event.x, event.y, t('wound'), true);
      sound('wounded', event);
      feed?.hit();
      world?.kick(1);
      buzz([60, 40, 60]);
      await wait(650);
    } else if (type === 'dead') {
      eye = event.id;
      show(state); // the camera of the dead shows no picture any more
      view.word(event.x, event.y, t('down', event.name), true);
      sound('dead');
      buzz(400);
      await wait(1300);
      eye = state.units[0]?.id ?? null;
    } else if (type === 'flame') {
      sound('flame', who);
      buzz(80);
      await wait(900);
    } else if (type === 'door') {
      if (event.forced) {
        view.word(event.x, event.y, t('forced'), true);
        sound('bang', event);
      }
      sound('door', event);
      await wait(event.forced ? 420 : 260);
    } else if (type === 'collapse') {
      play('reveal');
      await wait(900);
      const walled = Boolean(battle.floor.plan.walledUp);
      await page({
        className: 'card',
        picture: art[walled ? 'mur' : 'eboulement'],
        html: `<h1>${t(walled ? 'walledTitle' : 'collapse')}</h1><p>${t(walled ? 'walled1' : 'collapse1')}</p><p>${t(walled ? 'walled2' : 'collapse2')}</p>`,
        buttons: [[t('resume'), null, 'main']],
      });
    } else if (type === 'task') {
      const { kind } = battle.floor.plan.tasks.find(it => it.id === event.task);
      sound(['phone', 'panel', 'archive', 'mirror'].includes(kind) ? 'badge' : 'door', event);
      await wait(260);
    } else if (type === 'joined') {
      view.word(who.x, who.y, t('joined'));
      play('badge');
      await wait(500);
    } else if (type === 'healed') {
      view.word(event.x, event.y, t('healedWord'));
      play('confirm');
      await wait(400);
    } else if (type === 'staggered') {
      view.word(event.x, event.y, t('resists'), true);
      sound('blow', event);
      await wait(260);
    } else if (type === 'secret') {
      sound('cut', event);
      view.word(event.x, event.y, t('opened'));
      await wait(420);
    } else if (type === 'light') {
      play('confirm');
      await wait(400);
    } else if (type === 'shock') {
      play('shock');
      if (settings.flashes) world?.kick(1);
      view.word(state.units[0]?.x ?? 5, state.units[0]?.y ?? 5, t('shocked'), true);
      await wait(700);
    } else if (type === 'push') {
      sound('roll', who);
      await wait(170);
    } else if (type === 'flood') {
      play('water');
      $('tip').textContent = t('floodTip');
      await wait(900);
    } else if (type === 'floorMoves') {
      if (event.note) {
        play(event.note === 'moved' ? 'rise' : 'collapse');
        world?.kick(1);
        $('tip').textContent = t(event.note === 'crumble' ? 'crumbleTip' : 'planMoved');
        await wait(event.note === 'hole' ? 300 : 1100);
      }
    } else if (type === 'trap') {
      play('lift');
      await page({
        className: 'card',
        picture: art.gagne,
        html: `<h1>${t('trapTitle')}</h1><p>${t('trap1')}</p><p>${t('trap2')}</p>`,
        buttons: [[t('resume'), null, 'main']],
      });
    } else if (type === 'twist') {
      play('reveal');
      await wait(500);
      const [title, ...lines] = here('twist');
      await page({
        className: 'card',
        picture: art['scene' + state.number],
        html: `<h1>${title}</h1>${lines.map(l => `<p>${l}</p>`).join('')}`,
        buttons: [[t('resume'), null, 'main']],
      });
    } else if (type === 'bang') {
      view.word(event.x, event.y, t('bang'), true);
      sound('bang', event);
      await wait(420);
    } else if (type === 'echo') {
      play('echo');
      await wait(200);
    } else if (type === 'guard') {
      play('rise');
      await wait(700);
      await page({
        className: 'card',
        picture: art.copie,
        mirrored: true,
        html: `<h1>${t('guardRises')}</h1><p>${t('guardRises1')}</p><p>${t('guardRises2')}</p>`,
        buttons: [[t('resume'), null, 'main']],
      });
    } else if (type === 'badge') {
      view.word(who.x, who.y, t('gotBadge'));
      play('badge');
      await wait(350);
    } else if (type === 'watch') {
      sound('ready', who);
      await wait(100);
    } else if (type === 'orders') play('confirm');
    else if (type === 'turn' && classList.contains('waiting')) {
      classList.remove('waiting');
      eye = state.units.some(u => u.id === chosen) ? chosen : state.units[0]?.id;
      await wait(250);
      play('turnStart');
      view.setWhole(wasWhole);
      centerOnSquad();
    }
  }
  classList.remove('waiting');
}

// ---- What a touch means ------------------------------------------------------------------------------
function tap(x, y, spot) {
  if (busy || battle.over) return;
  // The second touch counts by its place on the screen: the panel may have moved the map a little.
  const near = Math.max(10, Math.min(24, view.scale / 2));
  if (wish && lastSpot && Math.hypot(spot.x - lastSpot.x, spot.y - lastSpot.y) < near)
    return perform(wish.run);
  lastSpot = spot;
  const unit = current();
  const enemy = battle.enemyAt(x, y);
  const friend = battle.unitAt(x, y);
  const door = battle.doorAt(x, y);
  const name = `${x},${y}`;
  if (wish?.key === name) return perform(wish.run); // second touch on the same square
  if (aiming) return aimFlames(x, y);
  if (friend) return select(friend.id);
  if (!unit) return;
  if (enemy) return aimAt(unit, enemy);
  if (!battle.found && battle.floor.plan.collapse?.shown.some(([a, b]) => a === x && b === y))
    return say(t('notThere'));
  if (battle.seated?.x === x && battle.seated.y === y) return say(t('seated'));
  if (battle.wagonAt(x, y)) return battle.canPush(unit) ? propose(pushWish(unit, name)) : say(t('wagonTip'));
  const task = battle.floor.plan.tasks?.find(it => it.at[0] === x && it.at[1] === y && !battle.isDone(it));
  if (task && battle.canDo(unit, task) && battle.budget(unit) >= task.cost)
    return propose(taskWish(unit, task));
  if (task?.person) return say(t('personTip'));
  const kind = battle.blocks[key(x, y)];
  if (kind && battle.canClear(unit) && battle.inFront(unit)[0].join() === name)
    return battle.budget(unit) < 3
      ? say(t('noTime', unit.name))
      : propose({
          key: name,
          label: t(kind === 'roots' ? 'clearRoots' : 'dig'),
          cost: 3,
          run: () => battle.clear(unit),
        });
  if (kind && (kind !== 'wall' || battle.seenWalls.includes(key(x, y))))
    return say(t(kind === 'void' ? 'crumbleTip' : 'wallTip'));
  if (door?.kind === 'remote' && !door.open) return say(t('remoteTip'));
  if (battle.echoAt(x, y)) return say(t('echoTip'));
  if (door && (!door.open || (battle.canUseDoor(unit, door) && !battle.reach(unit).has(name))))
    return approachDoor(unit, door);
  const way = battle.reach(unit).get(name);
  if (way?.cost)
    return propose({
      key: name,
      label: t('move'),
      cost: way.cost,
      path: pathOf(unit, way.steps),
      run: () => battle.walk(unit, way.steps),
    });
  if (battle.floor.has(x, y) && !(unit.x === x && unit.y === y))
    say(battle.budget(unit) ? t('tooFar') : t('noTime', unit.name));
  wish = null;
  refresh(true);
}
const pushWish = (unit, name) => ({ key: name, label: t('push'), cost: 1, run: () => battle.push(unit) });
/** What a soldier can do with a thing or a person; some of it opens a page first. */
function taskWish(unit, task) {
  const wish = { key: task.at.join(), label: t('tasks.' + task.kind), cost: task.cost };
  if (task.vents) return { ...wish, first: () => askVent(unit, task) };
  if (task.person) return { ...wish, label: t('tasks.person'), first: () => meet(unit, task) };
  return { ...wish, run: () => battle.doTask(unit, task) };
}
async function askVent(unit, task) {
  const open = battle.floor.plan.vents.map((_, i) => i).filter(i => !battle.shutVents.includes(i));
  const answer = await page({
    className: 'pause',
    html: `<h1>${t('whichVent')}</h1><p class="small">${t('ventsLeft', task.vents - battle.shutVents.length)}</p>`,
    buttons: [...open.map(i => [t('vent', i + 1), i]), [t('cancel'), null, 'quiet']],
  });
  if (answer === null) return refresh();
  perform(() => battle.doTask(unit, task, answer));
}
/** Somebody asks to come along. The page looks the same for a survivor and for a copy, except the badge. */
async function meet(unit, task) {
  const model = task.voice ? 'ferrer' : modelOf(task.person);
  const [title, text] = here('meet');
  const answer = await choicePage({
    title: task.voice ? '…' : title,
    text: `${text} ${t('lookClose')}`,
    looks: [
      {
        picture: art['pres_' + model],
        copy: Boolean(task.voice || task.fake),
        tag: !WITH_BADGE.includes(model),
      },
    ],
    buttons: [
      [t('comeWith'), 'yes'],
      [t('stayHere'), 'no'],
    ],
  });
  if (answer === 'yes') return perform(() => battle.doTask(unit, task));
  if (task.fake) return perform(() => battle.doTask(unit, task, false)); // refused, it shows what it is
  refresh();
}
const pathOf = (unit, steps) => [
  [unit.x, unit.y],
  ...steps.filter(s => s.x !== undefined).map(s => [s.x, s.y]),
];

function select(id) {
  chosen = id;
  eye = id;
  lastSpot = null;
  wish = null;
  aiming = false;
  play('click');
  refresh();
  const unit = current();
  if (!view.whole && unit) view.center(unit.x, unit.y);
}
/** Asks for a second touch, unless the player prefers one. Burning friends always asks. */
function propose(next, sure = false) {
  if (next.first) {
    if (busy) return;
    wish = null;
    lastSpot = null;
    play('click');
    return next.first();
  } // a page asks for the choice
  if (settings.touches === 1 && !sure) return perform(next.run);
  wish = next;
  play('click');
  refresh();
}

function aimAt(unit, enemy) {
  if (battle.canStrike(unit, enemy) && !battle.canShoot(unit, enemy))
    return battle.budget(unit) ? propose(strikeWish(unit, enemy)) : say(t('noTime', unit.name));
  if (battle.canShoot(unit, enemy))
    return battle.budget(unit) < battle.shotCost(unit)
      ? say(t('noTime', unit.name))
      : propose(shotWish(unit, enemy));
  if (unit.jammed) return say(t('jammedTip'));
  if (unit.charges && battle.canFlame(unit, enemy.x, enemy.y)) {
    aiming = true;
    return aimFlames(enemy.x, enemy.y);
  }
  if (enemy.harmless || enemy.kind === 'origin') return say(here('tipFirst'));
  say(t(ROLES[unit.role].gun ? 'cannotSee' : 'noGun', unit.name));
}
const shotChance = (unit, enemy) => chance(2, battle.shotTarget(unit, enemy));
const shotWish = (unit, enemy) => ({
  key: `${enemy.x},${enemy.y}`,
  enemy: enemy.id,
  label: t('shoot', percent(shotChance(unit, enemy))),
  cost: battle.shotCost(unit),
  detail: battle.shotCost(unit) ? '' : t('freeShot'),
  run: () => battle.shoot(unit, enemy),
});
const strikeWish = (unit, enemy) => {
  const odds = battle.strikeOdds(unit, enemy);
  return {
    key: `${enemy.x},${enemy.y}`,
    enemy: enemy.id,
    label: t('strike', percent(odds.win)),
    cost: 1,
    detail: t('risk', percent(odds.lose)),
    run: () => battle.strike(unit, enemy),
  };
};
function aimFlames(x, y) {
  const unit = current();
  if (!battle.canFlame(unit, x, y)) {
    aiming = false;
    wish = null;
    refresh(true);
    return say(t('noFlames'));
  }
  if (battle.budget(unit) < 2) {
    aiming = false;
    refresh(true);
    return say(t('noTime', unit.name));
  }
  const piece = battle.floor.piece(x, y);
  const squares = battle.floor.cells.filter(c => battle.floor.piece(c.x, c.y) === piece).map(c => [c.x, c.y]);
  const friends = battle.units.filter(u => battle.floor.piece(u.x, u.y) === piece).map(u => u.name);
  propose(
    {
      key: `${x},${y}`,
      label: t('burn'),
      cost: 2,
      detail: friends.length ? t('burnFriends', friends.join(', ')) : t('burnEach'),
      squares,
      run: () => battle.flame(unit, x, y),
    },
    true,
  );
}
function approachDoor(unit, door) {
  if (door.badge && !unit.badge && !ROLES[unit.role].opensBadge) {
    const carrier = battle.units.find(u => u.badge);
    return say(carrier ? t('badgeWith', carrier.name) : t('needBadge'));
  }
  if (door.broken) return say(t('brokenTip'));
  const label = t(door.open ? 'close' : 'open');
  const key = `${door.x},${door.y}`;
  if (battle.canUseDoor(unit, door))
    return battle.budget(unit)
      ? propose({ key, label, cost: 1, run: () => battle.useDoor(unit, door) })
      : say(t('noTime', unit.name));
  const way = battle.wayToDoor(unit, door);
  if (!way || way.cost + 1 > battle.budget(unit)) return say(t('doorFar'));
  propose({
    key,
    label,
    cost: way.cost + 1,
    path: [...pathOf(unit, way.steps), [door.x, door.y]],
    run: () => {
      if (battle.walk(unit, way.steps)) battle.useDoor(unit, door);
    },
  });
}

/** The goal in one sentence, with the count when there are several things to do. */
function goalWords({ words, needed, done, ready }) {
  const text = words === 'goalLeave' && battle.floor.plan.number > 2 ? t('goalLeave') : here(words);
  return text + (needed > 1 && !ready ? ` (${t('done', done, needed)})` : '');
}
function clockWords() {
  const { deadline } = battle.floor.plan;
  return deadline ? ` <em>${t('left2', deadline - battle.turn + 1)}</em>` : '';
}

// ---- Drawing the panel ---------------------------------------------------------------------------------
function refresh(keepTip = false) {
  const unit = current();
  view.selected = chosen;
  view.aimed = wish?.enemy ?? 0;
  show(battle);
  const goal = goalOf(battle);
  view.goals = battle.over ? [] : goal.boxes;
  view.mark(marks(unit));
  if (!keepTip) $('tip').textContent = advice(unit);
  $('goal').innerHTML =
    `<b>${t('floor', battle.floor.plan.number)} <i>${t('turn', battle.turn)}</i>${clockWords()}</b><span>${goalWords(goal)}</span>`;
  $('orders').innerHTML =
    `<b>${battle.orders}</b><span>${t('orders', battle.orders)}${battle.canRedraw ? `<br><u>${t('redraw')}</u>` : ''}</span>`;
  drawSquad();
  drawActions(unit);
  const left = battle.units.reduce((sum, u) => sum + u.points, 0);
  $('end').textContent = left ? t('endLeft', left) : t('end');
  $('end').classList.toggle('ready', !left);
  setTension(Math.min(1, battle.enemies.length * 0.3 + battle.units.filter(u => u.wounded).length * 0.12));
}

function marks(unit) {
  feed?.target(
    battle.enemies
      .map(e => ({
        id: e.id,
        x: e.x,
        y: e.y,
        tall: heightOf(enemyModel(e, battle.number)),
        seen: unit && battle.sees(unit, e.x, e.y),
        chance: null,
      }))
      .filter(e => e.seen),
  );
  if (!unit || busy || battle.over) return {};
  const signs = [],
    aims = [];
  for (const enemy of battle.enemies) {
    const odds =
      battle.canShoot(unit, enemy) && battle.budget(unit) >= battle.shotCost(unit)
        ? shotChance(unit, enemy)
        : battle.canStrike(unit, enemy) && battle.budget(unit)
          ? battle.strikeOdds(unit, enemy).win
          : null;
    if (odds !== null) signs.push({ ...enemy, text: percent(odds) });
    if (battle.sees(unit, enemy.x, enemy.y))
      aims.push({
        id: enemy.id,
        x: enemy.x,
        y: enemy.y,
        tall: heightOf(enemyModel(enemy, battle.number)),
        chance: odds,
      });
  }
  feed?.target(aims);
  if (aiming) {
    const pieces = new Set(
      battle.floor.cells.filter(c => battle.canFlame(unit, c.x, c.y)).map(c => battle.floor.piece(c.x, c.y)),
    );
    return {
      signs,
      squares: {
        fireable: battle.floor.cells
          .filter(c => pieces.has(battle.floor.piece(c.x, c.y)))
          .map(c => [c.x, c.y]),
        ...(wish?.squares && { fire: wish.squares }),
      },
    };
  }
  const near = [],
    dear = [];
  const { hidden, unlisted = [] } = battle.floor.plan;
  const known = new Set(battle.known);
  const unknown = (x, y) => (hidden || unlisted.includes(battle.floor.piece(x, y))) && !known.has(key(x, y));
  for (const [name, way] of battle.reach(unit))
    if (way.cost && !unknown(...name.split(',').map(Number)))
      (way.cost <= unit.points ? near : dear).push(name.split(',').map(Number));
  const seen = battle.floor.cells.filter(c => battle.sees(unit, c.x, c.y)).map(c => [c.x, c.y]);
  return { signs, path: wish?.path, squares: { view: seen, can: near, 'can dear': dear } };
}

function drawSquad() {
  $('squad').replaceChildren(
    ...SQUAD.filter(m => battle.came.includes(m.role) || battle.units.some(u => u.role === m.role)).map(
      ({ role, name }, i) => {
        const u = battle.units.find(x => x.id === role);
        const b = document.createElement('button');
        b.className = `member ${u ? '' : 'dead'} ${u?.wounded ? 'wounded' : ''} ${role === chosen ? 'on' : ''}`;
        b.disabled = !u;
        const [title, note] = t('roles')[role];
        b.title = `${name}, ${title}. ${note}`;
        const state = !u
          ? 'lost'
          : u.jammed
            ? 'jammed'
            : u.watch
              ? 'watching'
              : u.guard
                ? 'guarding'
                : u.wounded
                  ? 'wounded'
                  : '';
        const time = u
          ? Array.from(
              { length: u.wounded ? 3 : 4 },
              (_, n) => `<s class="${n < u.points ? 'full' : ''}"></s>`,
            ).join('')
          : '';
        b.innerHTML = `<div class="face" style="background-image:url(${art[modelOf(role)]})"></div><span>${name}</span><i>${time}</i>${state || u?.badge ? `<em class="${u?.badge ? 'carrier' : ''}">${[u?.badge && t('badge'), state && t(state)].filter(Boolean).join(' · ')}</em>` : ''}`;
        b.setAttribute(
          'aria-label',
          `${i + 1}. ${b.title} ${u ? t('seconds', u.points) : ''} ${state && t(state)}`,
        );
        b.onclick = () => {
          if (!busy) select(role);
        };
        return b;
      },
    ),
  );
}

function drawActions(unit) {
  const list = [];
  const add = (label, cost, run, { detail = '', className = '', always = false } = {}) => {
    const b = document.createElement('button');
    b.className = className;
    b.innerHTML =
      label +
      (cost || detail
        ? `<small>${[cost && t('short', cost), detail].filter(Boolean).join(', ')}</small>`
        : '');
    b.disabled = !always && battle.budget(unit) < (cost ?? 0);
    b.onclick = () => {
      if (!busy) run();
    };
    list.push(b);
    return b;
  };
  if (unit && !battle.over) {
    if (wish) {
      // one row only: the map must not move under the finger before the second touch
      add(wish.label, wish.cost, () => perform(wish.run), { detail: wish.detail, className: 'go' });
      add(
        t('cancel'),
        undefined,
        () => {
          wish = null;
          aiming = false;
          play('click');
          refresh();
        },
        { always: true },
      );
      return $('actions').replaceChildren(...list);
    }
    if (battle.canLeave()) {
      const out = battle.units.filter(u => !battle.isOut(u)).map(u => u.name);
      add(t('leave'), undefined, () => perform(() => battle.leave()), {
        detail: out.length ? t('leaveLose', out.join(', ')) : t('leaveAll'),
        className: out.length ? '' : 'go',
        always: true,
      });
    }
    // What this floor offers right here comes first.
    const offer = w =>
      add(w.label, w.cost, () => (w.first ? w.first() : perform(w.run)), { className: 'here' });
    for (const task of battle.floor.plan.tasks ?? [])
      if (battle.canDo(unit, task)) offer(taskWish(unit, task));
    if (battle.canClimb(unit)) offer({ label: t('climb'), cost: 1, run: () => battle.climb(unit) });
    if (battle.canPush(unit)) offer(pushWish(unit));
    if (battle.canClear(unit))
      offer({
        label: t(battle.blocks[key(...battle.inFront(unit)[0])] === 'roots' ? 'clearRoots' : 'dig'),
        cost: 3,
        run: () => battle.clear(unit),
      });
    if (battle.inTrap(unit)) offer({ label: t('takeTrap'), cost: 0, run: () => battle.takeTrap() });
    for (const friend of battle.units)
      if (battle.canHeal(unit, friend))
        offer({ label: t('heal', friend.name), cost: 2, run: () => battle.heal(unit, friend) });
    for (const [quarter, words, path] of [
      [-1, 'left', 'M5 12a7 7 0 1 1 3 5.7M5 6v6h6'],
      [1, 'right', 'M19 12a7 7 0 1 0-3 5.7M19 6v6h-6'],
    ]) {
      const b = add('', 1, () => perform(() => battle.turnBy(unit, quarter)), { className: 'icon' });
      b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
      b.title = t(words);
      b.setAttribute('aria-label', t(words));
    }
    for (const enemy of battle.enemies)
      if (battle.canStrike(unit, enemy)) {
        const w = strikeWish(unit, enemy);
        add(w.label, 1, () => perform(w.run), { detail: w.detail });
      }
    for (const door of battle.doors)
      if (door.open && battle.canUseDoor(unit, door))
        add(t('close'), 1, () => perform(() => battle.useDoor(unit, door)), { detail: t('closeNote') });
    if (battle.canWatch(unit) && !unit.watch && !unit.jammed)
      add(t('watch'), 2, () => perform(() => battle.setWatch(unit)), { detail: t('watchNote') });
    if (unit.role === 'flammes')
      add(
        t(aiming ? 'cancel' : 'flames'),
        aiming ? undefined : 2,
        () => {
          aiming = !aiming;
          wish = null;
          play('click');
          refresh();
        },
        { detail: aiming ? '' : t('charges', unit.charges) },
      ).disabled ||= !unit.charges;
    for (const friend of battle.units)
      if (battle.canGive(unit, friend))
        add(t('giveBadge', friend.name), 1, () => perform(() => battle.giveBadge(unit, friend)));
    if (!unit.guard)
      add(t('guard'), 2, () => perform(() => battle.setGuard(unit)), { detail: t('guardNote') });
  }
  $('actions').replaceChildren(...list);
}

function say(text) {
  $('tip').textContent = text;
  play('refuse');
}
/** One useful sentence at a time, the most urgent first. */
function advice(unit) {
  if (battle.over || !unit) return '';
  if (aiming) return t(wish ? 'tipBurnAgain' : 'tipBurn');
  if (wish) return t('tipConfirm');
  const targets = battle.enemies.filter(e => battle.canShoot(unit, e));
  if (targets.length && battle.budget(unit) >= battle.shotCost(unit))
    return t(unit.aim ? 'tipAim' : 'tipShoot');
  if (battle.canLeave()) return battle.floor.plan.number > 2 ? t('tipLeave') : here('tipLeave');
  if (battle.inTrap(unit)) return t('trapTip');
  if (!battle.units.some(u => u.points)) return t('tipNobody');
  if (!unit.points) return t('tipSpent', unit.name);
  if (
    (battle.turn === 1 && battle.doors.every(d => !d.open)) ||
    (battle.floor.plan.number > 2 && battle.turn <= 2)
  )
    return here('tipFirst', unit.name);
  if (battle.floor.plan.number > 1 && battle.doors.some(d => d.open && battle.canUseDoor(unit, d)))
    return t('tipClose');
  if (battle.enemies.length) return t('tipMelee');
  if (battle.turn <= 4 && !battle.units.some(u => u.watch)) return t('tipWatch');
  if (battle.seated && unit.y < 13) return t('tipPost');
  const carrier = battle.units.find(u => u.badge && u !== unit);
  if (carrier) return t('tipCarrier', carrier.name);
  const [title, note] = t('roles')[unit.role];
  return `${unit.name}, ${title.toLowerCase()}. ${note}`;
}

// ---- Pages ------------------------------------------------------------------------------------------------
async function titlePage() {
  document.body.classList.add('title');
  for (;;) {
    const saved = store.get('save');
    campaign = store.get('campaign') ?? fromBefore(saved);
    const aside = campaign?.picked || !campaign ? store.get('aside') : null; // the real descent, while trying other floors
    const go = saved
      ? [
          t('continue'),
          'saved',
          'main',
          `${t('floor', saved.number ?? 1)}, ${t('turn', saved.turn).toLowerCase()}`,
        ]
      : campaign && [
          t('continue'),
          'next',
          'main',
          `${t('floor', campaign.number)}, ${t('squadOf', campaign.roster.length)}`,
        ];
    const choice = await page({
      className: 'home',
      picture: art.titre,
      html: `<h1>${t('title').replace(/(\d+)/, '<b>$1</b>')}</h1><h2>${t('subtitle')}</h2>`,
      buttons: [
        ...(go ? [go] : []),
        ...(aside ? [[t('myDescent'), 'aside', go ? '' : 'main', t('floor', aside.campaign.number)]] : []),
        [t('newGame'), 'new', go || aside ? '' : 'main'],
        [t('chooseFloor'), 'floors', '', t('chooseFloorNote')],
        [t('settings'), 'settings'],
        [t('rules'), 'rules'],
        [t('credits'), 'about'],
      ],
    });
    if (choice === 'settings') await settingsPage();
    else if (choice === 'rules') await rulesPage();
    else if (choice === 'about') await aboutPage();
    else if (choice === 'aside') takeBack();
    else if (choice === 'new') {
      if (await briefing(newCampaign(null))) break;
    } else if (choice === 'floors') {
      const number = await floorsPage(n => t(`floors.${n}.name`), FLOORS);
      if (number && (await briefing(campaignAt(number, null)))) break;
    } else if (choice === 'next') {
      if (await briefing(campaign)) break;
    } else {
      open({ saved });
      break;
    }
  }
  document.body.classList.remove('title');
  store.set('save', battle.save());
  if (battle.twin) chooseTwin();
}
/** Games saved before the whole descent existed knew only the next floor and its squad. */
function fromBefore(saved) {
  const next = store.get('next');
  store.set('next', null);
  const old =
    next ??
    (saved && {
      number: saved.number ?? 1,
      level: saved.level,
      squad: saved.came ?? saved.units.map(u => u.role),
    });
  return old
    ? { ...campaignAt(old.number, old.level), roster: old.squad ?? usualSquad(newCampaign()), picked: false }
    : null;
}
/** Whoever is waiting at the start of the floor tells why, one page for each, and one for all the relief soldiers. */
async function arrivals({ arrived = [], number }) {
  if (number === 1) return;
  const { relief, ...known } = t('meets');
  const soldiers = arrived.filter(role => !known[role]);
  const pages = arrived.filter(role => known[role]).map(role => [[role], known[role]]);
  if (soldiers.length) pages.push([soldiers, relief[eraOf(number) - 1]]);
  for (const [roles, [title, ...lines]] of pages) {
    const said = lines.map(line => (typeof line === 'function' ? line(roles.map(nameOf).join(', ')) : line));
    const looks = [...new Set(roles.map(modelOf))].map(model => ({
      picture: art['pres_' + model],
      tag: true,
    }));
    await choicePage({ title, text: said.join('</p><p>'), looks, buttons: [[t('comeWith'), null, 'main']] });
  }
}
/** What is known before going in. The level is asked once, for the whole descent. */
async function briefing(next) {
  const { number, level } = next;
  await arrivals(next);
  const words = name => {
    const text = t(`floors.${number}.${name}`);
    return text === `floors.${number}.${name}` ? t(name) : text;
  };
  const names = roles => roles.map(nameOf).join(', ');
  const plan = PLANS[number];
  const answer = await page({
    className: `card ${number > 1 ? 'sheeted' : ''}`,
    picture:
      number > 1 && !plan.hidden
        ? officialPlan(plan, roomName)
        : art[number > 1 ? 'scene' + (number - 1) : 'dossier'],
    html: `<h2>${t('file', number)}</h2><h1>${t('floor', number)}<br>${words('name')}</h1><p>${words('briefing')}</p><p>${words('briefing2')}</p>${next.arrived?.length && number > 1 ? `<p><b>${t('arrived', names(next.arrived))}</b></p>` : ''}<p class="small">${number > 1 ? t('goingIn', names(next.roster)) : t('permanent')}${level && !next.picked && number > 1 ? `</p><p class="small">${triesNote(next)}` : ''}</p>`,
    buttons: [
      ...(level
        ? [[t('enter'), level, 'main']]
        : [
            [t('normal'), 'normal', 'main', words('normalNote')],
            [t('easy'), 'easy', '', words('easyNote')],
          ]),
      [t('back'), null, 'quiet'],
    ],
  });
  if (!answer) return false;
  const squad = mustChoose(next) ? await squadPage(next.roster, usualSquad(next), art) : next.roster;
  campaign = { ...next, level: answer };
  if (campaign.era) campaign.era = { ...campaign.era };
  if (campaign.picked) putAside();
  else store.set('aside', null);
  store.set('campaign', campaign);
  startFloor(squad);
  return true;
}
function startFloor(squad) {
  open({ number: campaign.number, level: campaign.level, squad, fakes: campaign.fakes, lost: campaign.lost });
}
/** Back to the start of the floor, or of the era when no try is left. A floor picked from the list can be played for ever. */
async function playAgain(next = campaign.picked ? campaign : tryAgain(campaign)) {
  if (next.number !== campaign.number) return briefing(next);
  const { came } = battle;
  campaign = next;
  store.set('campaign', campaign);
  startFloor(came);
  return true;
}
/** What playing again costs, said before the choice. */
const triesNote = c => {
  const first = ERAS[eraOf(c.number) - 1];
  return c.tries > 0 ? t('tries', c.tries, first) : t('backToEra', first);
};
const triesLeft = () => (campaign.picked ? '' : triesNote(campaign));
/** Trying a floor must not erase a real descent: it waits aside and comes back from the title. */
function putAside() {
  const real = store.get('campaign');
  if (real && !real.picked) store.set('aside', { campaign: real, save: store.get('save') });
}
function takeBack() {
  const { campaign: real, save } = store.get('aside');
  store.set('campaign', real);
  store.set('save', save);
  store.set('aside', null);
}
async function showEnd() {
  const won = battle.over === 'won';
  const { number } = battle.floor.plan;
  const names = battle.units.map(u => u.name + (u.wounded ? ` (${t('wounded')})` : '')).join(', ');
  const following = won ? goDown(campaign, battle) : null;
  const before = campaign;
  const again = campaign.picked ? campaign : tryAgain(campaign);
  // Written down at once: leaving the page does not give the try back.
  store.set('campaign', won ? (following.done ? null : following) : again);
  if (!won) store.set('save', null);
  play(won ? (number === 1 ? 'lift' : 'door') : 'dead');
  setTension(0);
  if (following?.done) return endingPage(following);
  const mayRetry = campaign.picked || !won || campaign.tries > 0;
  const all = t(`floors.${number}.all`).startsWith('floors.') ? t('all') : here('all');
  const late = battle.over === 'late';
  const note = triesLeft();
  const choice = await page({
    className: 'card wide',
    picture: art[won ? (number === 1 ? 'gagne' : number === 2 ? 'gagne2' : 'scene' + number) : 'perdu'],
    html: won
      ? `<h1>${here('won')}</h1><p>${t('wonNames', battle.units.length, battle.units.length + battle.dead.length, names)}</p><p>${battle.dead.length ? t('lostNames', battle.dead.join(', ')) : all}</p><p class="small">${t('healed')} ${t('stats', battle.turn, battle.killed)} ${note}</p>`
      : `<h1>${t(late ? 'tooLate' : 'lostAll')}</h1><p>${late ? t('tooLate1') : t('statsLost', battle.turn, battle.killed)}</p><p class="small">${note}</p>`,
    buttons: [
      ...(won ? [[t('floor', number + 1), 'on', 'main', t('squadOf', following.roster.length)]] : []),
      ...(mayRetry ? [[t('again'), 'again', won ? '' : 'main', t('squadOf', battle.came.length)]] : []),
      [t('quit'), null, 'quiet'],
    ],
  });
  if (choice === 'on' && (await briefing(following))) return store.set('save', battle.save());
  if (choice === 'again') {
    campaign = before;
    if (await playAgain(again)) return store.set('save', battle.save());
  }
  titlePage();
}
/** One of the three endings, then back to the title. */
async function endingPage(done) {
  const which = endingOf(done);
  const words = t('ends.' + which);
  const who = nameOf(which === 'copy' ? done.fakes[0] : done.roster[0]);
  await page({
    className: 'card wide',
    picture: art.scene20,
    html: `<h1>${here('won')}</h1>${here('twist')
      .slice(1)
      .map(l => `<p>${l}</p>`)
      .join('')}`,
    buttons: [[t('resume'), null, 'main']],
  });
  const lines = words.slice(1).map(line => (typeof line === 'function' ? line(who) : line));
  await page({
    className: 'card wide',
    picture: art[{ real: 'fin1', copy: 'fin2', alone: 'fin3' }[which]],
    html: `<h1>${words[0]}</h1>${lines.map(l => `<p>${l}</p>`).join('')}<p class="small">${t('endStats', done.roster.length, done.lost.length)}</p>`,
    buttons: [[t('theEnd'), null, 'main']],
  });
  campaign = null;
  titlePage();
}
/** For whoever clicked too fast: the goal again, where it is, and what has been learnt on this floor. */
async function goalPage() {
  if (busy || isOpen() || battle.over) return;
  const goal = goalOf(battle);
  const { pieces } = battle.floor.plan;
  const nameAt = piece => (pieces[piece]?.[4] ? roomName(pieces[piece][4]) : '');
  const room = goal.room === null ? '' : nameAt(goal.room);
  const where = !goal.boxes.length ? t('goalUnknown') : room ? t('goalRoom', room) : t('goalMarked');
  const extras = goal.extras.map(it => {
    const place = nameAt(battle.floor.piece(...it.at));
    return t('tasks.' + it.kind).toLowerCase() + (place && ` (${place})`);
  });
  const [title, ...lines] = battle.twist ? here('twist') : [];
  const choice = await page({
    className: 'sheet goalPage',
    html: `<h2>${t('floor', battle.floor.plan.number)}${clockWords()}</h2><h1>${goalWords(goal)}</h1><p>${where}${goal.words === 'goalLeave' || (goal.ready && goal.room !== null) ? ` ${t('goalTogether')}` : ''}</p>${extras.length ? `<p>${t('goalExtras', [...new Set(extras)].join(', '))}</p>` : ''}
      <h3>${t('goalBriefing')}</h3><p>${here('briefing')} ${here('briefing2')}</p>${title ? `<p><b>${title}.</b> ${lines.join(' ')}</p>` : ''}<h3>${t('goalTip')}</h3><p>${here('tipFirst', current()?.name)}</p>`,
    buttons: [
      ...(goal.boxes.length ? [[t('goalShow'), 'show', 'main']] : []),
      [t('resume'), null, goal.boxes.length ? '' : 'main'],
    ],
  });
  if (choice === 'show') {
    view.setWhole(true);
    view.callGoal();
  }
}
/** The orders, explained before anything is drawn again: the new number can be lower. */
async function ordersPage() {
  if (busy || isOpen() || battle.over) return;
  const { orders, canRedraw } = battle;
  const chief = battle.units.find(u => u.role === 'chef');
  const about = canRedraw ? t('ordersRedraw', chief.name, orders) : t(chief ? 'ordersUsed' : 'ordersNoChief');
  const again = await page({
    className: 'pause',
    html: `<h1>${orders} ${t('orders', orders)}</h1><p>${t('ordersWhat')}</p><p>${about}</p>`,
    buttons: canRedraw
      ? [
          [t('ordersKeep', orders), false, 'main'],
          [t('ordersAgain'), true],
        ]
      : [[t('resume'), false, 'main']],
  });
  if (again) perform(() => battle.redraw());
}
async function pausePage() {
  if (busy || isOpen()) return;
  for (;;) {
    const choice = await page({
      className: 'pause',
      html: `<h1>${t('menu')}</h1>`,
      buttons: [
        [t('resume'), null, 'main'],
        [t('goalTitle'), 'goal'],
        [t('settings'), 'settings'],
        [t('rules'), 'rules'],
        [t('restart'), 'restart', '', triesLeft()],
        [t('quit'), 'quit'],
      ],
    });
    if (choice === 'goal') return goalPage();
    if (choice === 'settings') await settingsPage();
    else if (choice === 'rules') await rulesPage();
    else if (choice === 'restart') {
      if (await playAgain()) {
        store.set('save', battle.save());
        return;
      }
    } else if (choice === 'quit') return titlePage();
    else return;
  }
}

// ---- Buttons and keys ---------------------------------------------------------------------------------------
$('end').onclick = () => perform(() => battle.endTurn());
$('orders').onclick = ordersPage;
$('goal').onclick = goalPage;
$('whole').onclick = () => {
  view.setWhole(!view.whole);
  if (!view.whole) centerOnSquad();
  play('click');
};
$('menu').onclick = pausePage;
const swap = () => {
  document.body.classList.toggle('cameraBig');
  play('click');
};
$('swap').onclick = e => {
  e.stopPropagation();
  swap();
};
$('feed').onclick = e => {
  if (!world || busy || battle.over) return;
  const r = $('feed').getBoundingClientRect();
  const people = [
    ...battle.enemies
      .filter(e => battle.isShown(e))
      .map(e => ({ x: e.x, y: e.y, tall: heightOf(enemyModel(e, battle.number)) })),
    ...(battle.floor.plan.tasks ?? [])
      .filter(it => it.person && !battle.isDone(it))
      .map(it => ({ x: it.at[0], y: it.at[1] })),
    ...(battle.seated ? [battle.seated] : []),
    ...battle.units.filter(u => u.id !== eye),
  ];
  const cell = world.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, people);
  if (cell) tap(...cell, { x: e.clientX, y: e.clientY });
};
document.addEventListener('visibilitychange', () => pauseSound(document.hidden));
addEventListener('keydown', e => {
  if (busy || isOpen() || battle.over) return;
  const unit = current();
  const member = [...$('squad').children][Number(e.key) - 1];
  if (member) {
    if (!member.disabled) member.click();
  } else if (e.key === 'ArrowLeft' && unit) perform(() => battle.turnBy(unit, -1));
  else if (e.key === 'ArrowRight' && unit) perform(() => battle.turnBy(unit, 1));
  else if (e.key === 'v' && unit) perform(() => battle.setWatch(unit));
  else if (e.key === 'c') swap();
  else if (e.key === 'o') goalPage();
  else if (e.key === 'Escape') {
    if (wish || aiming) {
      wish = null;
      aiming = false;
      refresh();
    } else pausePage();
  } else if (e.key === 'Enter' && wish && e.target === document.body) perform(wish.run);
  else if (e.key === 'f') perform(() => battle.endTurn());
  else return;
  e.preventDefault();
});

window.game = {
  get campaign() {
    return campaign;
  },
  get battle() {
    return battle;
  },
  get view() {
    return view;
  },
  get world() {
    return world;
  },
  get busy() {
    return busy;
  },
  refresh,
};
prepare();
titlePage();
