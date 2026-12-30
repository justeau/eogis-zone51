// Draws the floor and the tokens in one SVG, and turns fingers into squares. One unit = one square.
const NS = 'http://www.w3.org/2000/svg';
const node = (tag, attributes = {}, parent = null) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v);
  parent?.append(el);
  return el;
};

import { enemyModel } from './world.js';
import { modelOf } from './squad.js';
import { key } from './floor.js';
const TOKENS = { garde: 'garde2', assis: 'garde2' }; // pictures with another name than the character
const SIGNS = {
  fuse: 'M.05 -.3 L-.15 .04 H.15 L-.05 .3',
  power: 'M.05 -.3 L-.15 .04 H.15 L-.05 .3',
  generator: 'M.05 -.3 L-.15 .04 H.15 L-.05 .3',
  relay: 'M-.16 -.05 a.16 .16 0 1 1 .32 0 q0 .1 -.08 .16 v.1 h-.16 v-.1 q-.08 -.06 -.08 -.16',
  panel: 'M-.13 -.24 H.13 V.24 H-.13 Z M-.05 .06 L.06 -.12',
  mirror: 'M-.13 -.24 H.13 V.24 H-.13 Z M-.05 .06 L.06 -.12',
  valve: 'M-.2 0 a.2 .2 0 1 0 .4 0 a.2 .2 0 1 0 -.4 0 M-.2 0 H.2 M0 -.2 V.2',
  archive: 'M-.15 -.22 H.15 V.22 H-.15 Z M-.08 -.08 H.08 M-.08 .06 H.08',
  phone: 'M-.2 -.16 q.2 -.12 .4 0 M-.12 -.1 L-.18 .18 H.18 L.12 -.1',
  lever: 'M-.15 .2 H.15 M0 .2 L.12 -.2',
  vents: 'M-.2 -.16 H.2 M-.2 0 H.2 M-.2 .16 H.2',
};

export class View {
  constructor(svg, floor, art) {
    Object.assign(this, { svg, art, tokens: new Map(), onTap: () => {} });
    const defs = node('defs', {}, svg);
    node('circle', { r: 0.36 }, node('clipPath', { id: 'round' }, defs));
    this.layers = Object.fromEntries(
      ['ground', 'blocks', 'marks', 'walls', 'things', 'doors', 'tokens', 'effects'].map(name => [
        name,
        node('g', {}, svg),
      ]),
    );
    this.load(floor);
    this.#listen();
    // When the panel below grows or shrinks, the map keeps its place under the finger.
    let height = 0;
    new ResizeObserver(() => {
      if (height && this.scale && !this.whole) this.camera.y += (svg.clientHeight - height) / 2 / this.scale;
      height = svg.clientHeight;
      this.look();
    }).observe(svg);
  }

  /** Draws a floor in place of the one before. */
  load(floor) {
    this.floor = floor;
    this.camera = { x: floor.width / 2, y: floor.height / 2, width: floor.width + 2 };
    this.whole = false;
    this.fires = [];
    this.tokens.clear();
    for (const layer of Object.values(this.layers)) layer.replaceChildren();
    this.signs?.remove();
    this.#drawGround();
  }

  /** Names of the rooms, in the chosen language. */
  name(words) {
    for (const [name, el] of this.labels) el.textContent = words(name).toUpperCase();
  }

  #drawGround() {
    this.labels = [];
    const { floor } = this;
    const kind = { ascenseur: 'lift', coude: 'link', te: 'link', croisement: 'link', 'cul-de-sac': 'link' };
    for (const { x, y } of floor.cells) {
      const model = floor.model(x, y);
      node(
        'rect',
        {
          x,
          y,
          width: 1,
          height: 1,
          class: `tile ${model.includes('salle') ? 'room' : (kind[model] ?? '')}`,
        },
        this.layers.ground,
      );
      for (const [dx, dy, x1, y1, x2, y2] of [
        [0, -1, 0, 0, 1, 0],
        [0, 1, 0, 1, 1, 1],
        [-1, 0, 0, 0, 0, 1],
        [1, 0, 1, 0, 1, 1],
      ])
        if (!floor.has(x + dx, y + dy))
          node('line', { x1: x + x1, y1: y + y1, x2: x + x2, y2: y + y2, class: 'wall' }, this.layers.walls);
    }
    // What the official plan shows and does not exist: like the rest at first, crossed out once the squad knows.
    this.lies = node('g', {}, this.layers.ground);
    for (const [x, y] of floor.plan.collapse?.shown ?? []) {
      node('rect', { x, y, width: 1, height: 1, class: 'tile' }, this.lies);
      node('rect', { x: x + 0.12, y: y + 0.12, width: 0.76, height: 0.76, class: 'lie' }, this.lies);
    }
    floor.plan.pieces.forEach(([, x, y, , name], piece) => {
      if (name) {
        const el = node('text', { x: x + 0.1, y: y - 0.28, class: 'label' }, this.layers.walls);
        el.dataset.piece = piece;
        this.labels.push([name, el]);
      }
    });
  }

  /** Puts every token where the state says. */
  render(state) {
    this.#things(state);
    const alive = new Set();
    const place = (id, className, x, y, build) => {
      let g = this.tokens.get(id);
      if (!g) {
        g = node('g', {}, this.layers.tokens);
        build(g);
        this.tokens.set(id, g);
      }
      g.setAttribute('class', `token ${className}`);
      g.style.transform = `translate(${x + 0.5}px, ${y + 0.5}px)`;
      alive.add(id);
      return g;
    };
    const face = (g, art, mirrored) =>
      node(
        'image',
        {
          href: this.art[art],
          x: -0.36,
          y: -0.36,
          width: 0.72,
          height: 0.72,
          'clip-path': 'url(#round)',
          ...(mirrored && { transform: 'scale(-1 1)' }),
        },
        g,
      );
    if (state.seated)
      place('seated', 'enemy seated', state.seated.x, state.seated.y, g => {
        node('circle', { r: 0.4, fill: '#30383d', stroke: '#6d7a82', 'stroke-width': 0.06 }, g);
        face(g, 'garde2', true);
      });
    if (state.badgeAt)
      place('badge', '', state.badgeAt.x, state.badgeAt.y, g =>
        node(
          'rect',
          {
            x: -0.28,
            y: -0.18,
            width: 0.56,
            height: 0.36,
            rx: 0.05,
            fill: '#ffd21f',
            stroke: '#14191c',
            'stroke-width': 0.06,
          },
          g,
        ),
      );
    for (const e of state.echoes) {
      const at = e.x === undefined ? this.#outside(e.gate) : e;
      const g = place(`echo${e.id}`, 'echo', at.x, at.y, el => {
        node('circle', { r: 0.5 }, el);
        node('circle', { r: 0.27, class: 'core' }, el);
        node('text', { class: 'sign' }, el);
      });
      // Aronsen can count them.
      g.lastChild.textContent = state.counts ? e.value : '?';
      g.style.opacity = e.x === undefined ? 0.65 : 1;
    }
    for (const e of state.enemies)
      if (!state.shown || state.shown.includes(e.id))
        place(
          e.id,
          `enemy ${this.aimed === e.id ? 'aimed' : ''} ${e.hp > 1 && e.kind === 'brute' ? 'thick' : ''}`,
          e.x,
          e.y,
          g => {
            node('circle', { r: 0.42, class: 'ring' }, g);
            const model = enemyModel(e, this.floor.plan.number);
            face(g, TOKENS[model] ?? model, true);
          },
        );
    for (const u of state.units) {
      const g = place(
        u.id,
        `unit ${u.wounded ? 'wounded' : ''} ${this.selected === u.id ? 'on' : ''}`,
        u.x,
        u.y,
        el => {
          node('path', { d: 'M-.2 -.4 L0 -.62 L.2 -.4 Z', class: 'nose' }, el);
          node('circle', { r: 0.42, class: 'ring' }, el);
          face(el, modelOf(u.role), Boolean(u.fake));
          node('text', { class: 'sign stance', x: -0.34, y: -0.3 }, el);
        },
      );
      const nose = g.firstChild;
      // Always the short way round: the angle may go past a full turn.
      const before = Number(nose.dataset.turn ?? u.dir);
      const turn = before + ((((u.dir - before) % 4) + 6) % 4) - 2;
      nose.dataset.turn = turn;
      nose.style.transform = `rotate(${turn * 90}deg)`;
      g.lastChild.textContent = u.jammed ? 'X' : u.watch ? 'V' : u.guard ? 'G' : '';
    }
    for (const [id, g] of this.tokens)
      if (!alive.has(id)) {
        g.remove();
        this.tokens.delete(id);
      }

    this.layers.doors.replaceChildren();
    for (const d of state.doors) {
      const flat = this.floor.has(d.x - 1, d.y) && this.floor.has(d.x + 1, d.y);
      const [w, h] = flat ? [0.26, 1] : [1, 0.26];
      node(
        'rect',
        {
          x: d.x + 0.5 - w / 2,
          y: d.y + 0.5 - h / 2,
          width: w,
          height: h,
          class: `door ${d.open ? 'open' : ''}`,
          fill:
            d.kind === 'grid'
              ? '#9fb3bb'
              : d.kind === 'remote'
                ? '#c9281c'
                : d.locked
                  ? '#e0622a'
                  : d.badge
                    ? '#f2c230'
                    : '#2a6d90',
        },
        this.layers.doors,
      );
    }
    this.lies.setAttribute('class', state.found ? 'found' : '');
    this.fires = state.fires;
  }
  /** Things to do, people who wait, ladders, vents, the cart, and the squares that are closed. */
  #things(state) {
    const { plan } = this.floor;
    const known = new Set(state.known);
    const covered = (x, y) =>
      (plan.hidden || plan.unlisted?.includes(this.floor.piece(x, y))) && !known.has(key(x, y));
    const { blocks, things } = this.layers;
    blocks.replaceChildren();
    things.replaceChildren();
    for (const { x, y } of this.floor.cells) {
      const kind = state.blocks?.[key(x, y)];
      const shown = kind && !(kind === 'wall' && plan.sealed && !state.seenWalls?.includes(key(x, y)));
      if (shown || covered(x, y))
        node(
          'rect',
          { x, y, width: 1, height: 1, class: `block ${covered(x, y) ? 'unknown' : kind}` },
          blocks,
        );
      else if (state.water?.includes(this.floor.piece(x, y)))
        node('rect', { x, y, width: 1, height: 1, class: 'water' }, blocks);
    }
    for (const [, el] of this.labels)
      el.style.display =
        (plan.hidden || plan.unlisted?.includes(Number(el.dataset.piece))) &&
        !this.floor.cells.some(
          c => this.floor.piece(c.x, c.y) === Number(el.dataset.piece) && known.has(key(c.x, c.y)),
        )
          ? 'none'
          : '';
    const at = (x, y, className) =>
      node('g', { transform: `translate(${x + 0.5} ${y + 0.5})`, class: className }, things);
    (state.ladders ?? []).forEach(([a, b], n) =>
      [a, b].forEach(([x, y], low) => {
        if (covered(x, y)) return;
        const g = at(x, y, 'thing ladder');
        node('path', { d: 'M-.15 -.3 V.3 M.15 -.3 V.3 M-.15 -.18 H.15 M-.15 0 H.15 M-.15 .18 H.15' }, g);
        node('text', { class: 'sign', x: 0.32, y: -0.3 }, g).textContent = `${n + 1}${low ? '↑' : '↓'}`;
      }),
    );
    (plan.vents ?? []).forEach(([x, y], n) => {
      const g = at(x, y, `thing vent ${state.shutVents?.includes(n) ? 'shut' : ''}`);
      node('path', { d: 'M-.3 -.2 H.3 M-.3 0 H.3 M-.3 .2 H.3' }, g);
      node('text', { class: 'sign', x: 0.32, y: -0.3 }, g).textContent = n + 1;
    });
    if (plan.wagon && state.wagon !== null) {
      const [x, y] = plan.wagon.track[state.wagon];
      node(
        'polyline',
        {
          points: plan.wagon.track
            .slice(state.wagon)
            .map(([tx, ty]) => `${tx + 0.5},${ty + 0.5}`)
            .join(' '),
          class: 'rail',
        },
        things,
      );
      node('rect', { x: -0.38, y: -0.38, width: 0.76, height: 0.76, rx: 0.08 }, at(x, y, 'thing cart'));
    }
    for (const task of plan.tasks ?? []) {
      const [x, y] = task.at;
      const done = state.tasks?.find(it => it.id === task.id)?.done;
      if (covered(x, y) || (task.person && done)) continue;
      const g = at(x, y, `thing task ${done ? 'done' : ''} ${task.need ? '' : 'optional'}`);
      if (task.person) {
        node('circle', { r: 0.42 }, g);
        node('text', { class: 'sign' }, g).textContent = '…';
      } else {
        node('rect', { x: -0.36, y: -0.36, width: 0.72, height: 0.72, rx: 0.1 }, g);
        node('path', { d: SIGNS[task.kind] ?? '' }, g);
      }
    }
  }
  /** Where an echo waits: just outside the map, beside its entry. */
  #outside({ x, y }) {
    const [dx, dy] = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ].find(([ax, ay]) => !this.floor.has(x + ax, y + ay)) ?? [0, 0];
    return { x: x + dx, y: y + dy };
  }

  /** Coloured squares under the tokens: { className: [[x, y], …] }, a path and target signs. */
  mark({ squares = {}, path = null, signs = [] } = {}) {
    const layer = this.layers.marks;
    layer.replaceChildren();
    for (const { x, y } of this.floor.cells)
      if (this.fires?.includes(this.floor.piece(x, y)))
        node('rect', { x, y, width: 1, height: 1, class: 'fire' }, layer);
    for (const [className, list] of Object.entries(squares))
      for (const [x, y] of list)
        node(
          'rect',
          { x: x + 0.06, y: y + 0.06, width: 0.88, height: 0.88, rx: 0.08, class: className },
          layer,
        );
    // The goal keeps its yellow corners all the time.
    for (const [x, y, w, h] of this.goals ?? []) {
      const [a, b, c, d] = [x - 0.04, y - 0.04, x + w + 0.04, y + h + 0.04],
        n = Math.min(0.6, w * 0.34);
      node(
        'path',
        {
          d: `M${a} ${b + n} V${b} H${a + n} M${c - n} ${b} H${c} V${b + n} M${c} ${d - n} V${d} H${c - n} M${a + n} ${d} H${a} V${d - n}`,
          class: 'target',
        },
        layer,
      );
    }
    if (path?.length) {
      node(
        'polyline',
        { points: path.map(([x, y]) => `${x + 0.5},${y + 0.5}`).join(' '), class: 'path' },
        layer,
      );
      const [x, y] = path.at(-1);
      node('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.44, class: 'goal' }, layer);
    }
    this.signs?.remove();
    this.signs = node('g', {}, this.svg);
    for (const { x, y, text } of signs)
      node('text', { x: x + 0.5, y: y - 0.02, class: 'sign' }, this.signs).textContent = text;
  }
  shot(from, to) {
    const line = node(
      'line',
      { x1: from.x + 0.5, y1: from.y + 0.5, x2: to.x + 0.5, y2: to.y + 0.5, class: 'shot' },
      this.layers.effects,
    );
    setTimeout(() => line.remove(), 320);
  }
  word(x, y, text, bad = false) {
    const el = node(
      'text',
      { x: x + 0.5, y: y + 0.1, class: `word ${bad ? 'bad' : ''}` },
      this.layers.effects,
    );
    el.textContent = text;
    setTimeout(() => el.remove(), 820);
  }

  // ---- Camera ------------------------------------------------------------------------------
  look() {
    const { clientWidth: w, clientHeight: h } = this.svg;
    if (!w || !h) return;
    const all = Math.max(this.floor.width + 2.4, (this.floor.height + 2.6) * (w / h));
    const c = this.camera;
    c.width = Math.min(all, Math.max(5, c.width));
    const width = this.whole ? all : c.width;
    const height = width * (h / w);
    const middle = (wish, size, seen) => (seen >= size + 2.4 ? size / 2 : Math.min(size, Math.max(0, wish)));
    c.x = middle(this.whole ? this.floor.width / 2 : c.x, this.floor.width, width);
    c.y = middle(this.whole ? this.floor.height / 2 : c.y, this.floor.height, height);
    this.svg.setAttribute('viewBox', `${c.x - width / 2} ${c.y - height / 2} ${width} ${height}`);
    this.scale = w / width;
  }
  /** Squares wide enough to touch, wider on a large screen. */
  comfortable() {
    const w = this.svg.clientWidth;
    this.camera.width = Math.max(5, w / (w > 800 ? 54 : 42));
  }
  /** What part of the floor is shown, for the 3D drawing under this one. */
  shown() {
    const { x, y, width, height } = this.svg.viewBox.baseVal;
    return { x, y, width, height };
  }
  center(x, y) {
    this.camera.x = x + 0.5;
    this.camera.y = y + 0.5;
    this.look();
  }
  /** Makes the frame of the goal flash for a moment. */
  callGoal() {
    this.svg.classList.add('calling');
    clearTimeout(this.calling);
    this.calling = setTimeout(() => this.svg.classList.remove('calling'), 4000);
  }
  setWhole(on) {
    this.whole = on;
    this.look();
  }
  #square(event) {
    const box = this.svg.getBoundingClientRect();
    const view = this.svg.viewBox.baseVal;
    return [
      Math.floor(view.x + (event.clientX - box.left) / this.scale),
      Math.floor(view.y + (event.clientY - box.top) / this.scale),
    ];
  }
  #listen() {
    const fingers = new Map();
    let moved = 0;
    let gap = 0;
    const zoom = factor => {
      if (this.whole) {
        this.camera.width = this.svg.viewBox.baseVal.width;
        this.whole = false;
      }
      this.camera.width /= factor;
      this.look();
    };
    this.svg.addEventListener('pointerdown', e => {
      this.svg.setPointerCapture(e.pointerId);
      if (!fingers.size) moved = 0;
      fingers.set(e.pointerId, e);
      gap = 0;
    });
    this.svg.addEventListener('pointermove', e => {
      const before = fingers.get(e.pointerId);
      if (!before) return;
      moved += Math.hypot(e.clientX - before.clientX, e.clientY - before.clientY);
      fingers.set(e.pointerId, e);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        const now = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (gap) zoom(now / gap);
        gap = now;
        moved = 99;
      } else if (moved > 9 && !this.whole) {
        this.camera.x -= (e.clientX - before.clientX) / this.scale;
        this.camera.y -= (e.clientY - before.clientY) / this.scale;
        this.look();
      }
    });
    const up = e => {
      if (fingers.delete(e.pointerId) && e.type === 'pointerup' && moved <= 9 && !fingers.size)
        this.onTap(...this.#square(e), { x: e.clientX, y: e.clientY });
    };
    this.svg.addEventListener('pointerup', up);
    this.svg.addEventListener('pointercancel', up);
    this.svg.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15);
      },
      { passive: false },
    );
  }
}
