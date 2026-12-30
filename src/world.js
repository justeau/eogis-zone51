// The floor in 3D, shown twice: from above for the plan, and through the helmet camera of one soldier.
// One unit = one square. North is -z.
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  MirroredRepeatWrapping,
  Scene,
  ShaderMaterial,
  Texture,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DIRS, key, lineIsClear } from './floor.js';
import { modelOf } from './squad.js';
import { FIRES, LAMPS, TORCHES, fireFragment, fireVertex, fragment, vertex } from './shaders.js';

const CEILING = 1.5;
const DOOR = 1.24; // height of the doors, under a lintel that carries the name of the room
const LOW = 0.4; // height of the walls on the plan
const EYE = 1.0;
const PERSON = 1.16;
const EVERYWHERE = 0,
  INSIDE = 1,
  ABOVE = 2; // layers: both views, the helmet camera only, the plan only
const COLORS = {
  white: [0.8, 0.97, 1],
  flicker: [0.8, 0.97, 1],
  warm: [1, 0.8, 0.52],
  blue: [0.35, 0.62, 1],
  green: [0.45, 1, 0.66],
  red: [1, 0.13, 0.07],
  off: null,
};
/** The painted wall of each room, by name of the piece on the plan. */
const WALLS = { Hall: 'hall', Vestiaire: 'vestiaire', 'Poste de garde': 'poste', Ascenseur: 'ascenseur' };
const WIDE = [
  'hall',
  'vestiaire',
  'poste',
  'bureaux',
  'archives',
  'direction',
  'chenil',
  'serveurs',
  'froid',
  'dortoir',
  'serre',
  'plans',
  'commandement',
  'ville',
]; // paintings that cover two squares
const CEILINGS = { sol2: 'sol2', sol3: 'sol3' };
/** The staff: stone skin high up, their colours again further down. */
export const FACES = ['chercheuse', 'garde', 'technicien'];
const LIVING = ['docteure', 'gardien', 'mecano'];
const KIND_MODELS = {
  dog: 'chien',
  climber: 'grimpeur',
  brute: 'masse',
  mute: 'muet',
  mannequin: 'mannequin',
  origin: 'origine2',
};
const HEIGHTS = { assis: 0.92, chien: 0.72, masse: 1.42, muet: 1.36, grimpeur: 1.08, origine2: 1.44 };
/** Which character shows an enemy, and how tall it is. */
export const enemyModel = (e, number) =>
  KIND_MODELS[e.kind] ??
  (e.kind === 'double'
    ? modelOf(e.role)
    : (number > 5 && number !== 17 ? LIVING : FACES)[e.badge ? 1 : e.face]);
export const heightOf = model => HEIGHTS[model] ?? PERSON;
const stoneOn = number => (number <= 5 ? 1 : number <= 10 ? 0.45 : 0); // how grey the copies are

const angleOf = dir => (-dir * Math.PI) / 2; // turn around y so that -z looks towards `dir`
const nearAngle = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Collects quads cut into small tiles, with the neon light computed at each corner. */
class Quads {
  constructor(lightAt) {
    Object.assign(this, { lightAt, position: [], normal: [], uv: [], light: [], index: [] });
  }
  add(origin, across, up, normal, uv, cell, cuts = 4) {
    const first = this.position.length / 3;
    for (let j = 0; j <= cuts; j++)
      for (let i = 0; i <= cuts; i++) {
        const a = i / cuts,
          b = j / cuts;
        const p = [0, 1, 2].map(k => origin[k] + across[k] * a + up[k] * b);
        this.position.push(...p);
        this.normal.push(...normal);
        this.uv.push(uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * b);
        this.light.push(...this.lightAt(p, normal, cell));
      }
    for (let j = 0; j < cuts; j++)
      for (let i = 0; i < cuts; i++) {
        const n = first + j * (cuts + 1) + i;
        this.index.push(n, n + 1, n + cuts + 2, n, n + cuts + 2, n + cuts + 1);
      }
  }
  geometry() {
    const g = new BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
      ['light', 4],
    ])
      g.setAttribute(name, new Float32BufferAttribute(this[name], size));
    g.setIndex(this.index);
    return g;
  }
}

/** A box standing on `y`, centred on x and z. */
function addBox(quads, x, y, z, w, h, d, cell = null) {
  const [a, b, c] = [w / 2, h, d / 2];
  quads.add([x - a, y, z + c], [w, 0, 0], [0, b, 0], [0, 0, 1], [0, 0, 1, 1], cell, 1);
  quads.add([x + a, y, z - c], [-w, 0, 0], [0, b, 0], [0, 0, -1], [0, 0, 1, 1], cell, 1);
  quads.add([x + a, y, z + c], [0, 0, -d], [0, b, 0], [1, 0, 0], [0, 0, 1, 1], cell, 1);
  quads.add([x - a, y, z - c], [0, 0, d], [0, b, 0], [-1, 0, 0], [0, 0, 1, 1], cell, 1);
  quads.add([x - a, y + b, z + c], [w, 0, 0], [0, 0, -d], [0, 1, 0], [0, 0, 1, 1], cell, 1);
}

/** Which points of a standing body belong to its arms: on each side, the emptiest slanted line between hip and shoulder. */
function armsOf(shape) {
  const { position } = shape.attributes,
    { min, max } = shape.boundingBox;
  const width = max.x - min.x,
    height = max.y - min.y,
    middle = (min.x + max.x) / 2;
  const points = Array.from({ length: position.count }, (_, i) => [
    (position.getX(i) - middle) / width,
    (position.getY(i) - min.y) / height,
  ]);
  const cut = [-1, 1].map(side => {
    const near = points
      .filter(([x, y]) => x * side > 0.05 && y > 0.46 && y < 0.78)
      .map(([x, y]) => [x * side, y]);
    let best = null;
    for (let top = 0.16; top <= 0.42; top += 0.01)
      for (let slope = -0.1; slope <= 0.5; slope += 0.05) {
        let on = 0,
          out = 0;
        for (const [x, y] of near) {
          const away = x - top - slope * (0.78 - y);
          if (Math.abs(away) < 0.02) on++;
          if (away > 0) out++;
        }
        if (out < near.length * 0.18 || out > near.length * 0.6) continue;
        if (!best || on < best.on) best = { on, top, slope };
      }
    return best;
  });
  const beyond = points.map(([x, y]) => {
    const c = cut[x < 0 ? 0 : 1];
    return Boolean(c) && y > 0.34 && y < 0.87 && Math.abs(x) > c.top + c.slope * (0.78 - y);
  });
  // From the upper arm, from neighbour to neighbour, down to the hand: a pocket or a coat tail out there is not an arm.
  // Points at the same place are one point: the unfolding of the texture had split them.
  const spots = new Map(),
    same = points.map((_, i) => {
      const at = [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 2000)).join();
      if (!spots.has(at)) spots.set(at, i);
      return spots.get(at);
    });
  const index = Array.from(shape.index.array),
    near = new Map();
  for (let i = 0; i < index.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = same[index[i + k]],
        b = same[index[i + ((k + 1) % 3)]];
      for (const [from, to] of [
        [a, b],
        [b, a],
      ])
        near.has(from) ? near.get(from).push(to) : near.set(from, [to]);
    }
  const isArm = new Set(),
    queue = same.filter((at, i) => beyond[i] && points[i][1] > 0.68 && points[i][1] < 0.76);
  while (queue.length) {
    const at = queue.pop();
    if (isArm.has(at) || !beyond[at]) continue;
    isArm.add(at);
    queue.push(...(near.get(at) ?? []));
  }
  const arm = new Float32Array(
    points.map(([, y], i) => (isArm.has(same[i]) ? Math.min(1, (0.87 - y) / 0.09) : 0)),
  );
  // The modeller welds the hands to the hips: that skin is cut, or it would stretch like a web.
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const three = index.slice(i, i + 3),
      w = three.map(v => arm[v]);
    if (Math.max(...w) - Math.min(...w) < 0.5 || Math.min(...three.map(v => points[v][1])) > 0.7)
      kept.push(...three);
  }
  return { arm, kept };
}

/** Characters whose arms move. The soldiers keep theirs on their gun. */
const POSED = [
  'chercheuse',
  'garde',
  'technicien',
  'docteure',
  'gardien',
  'mecano',
  'masse',
  'grimpeur',
  'mannequin',
];
/** How each kind stands: arms, elbows, one foot ahead; bent back, head forward, head on one side. `a` and `b` go from 0 to 1. */
const POSES = {
  staff: (a, b) => [
    [0.1 + a * 0.45, 0.1 + b * 0.45, 0.3 + a * 0.35, 0.07],
    [0.2, 0.1, (a - 0.5) * 0.7],
  ],
  brute: (a, b) => [
    [0.12 + a * 0.25, 0.12 + b * 0.25, 0.4, 0.1],
    [0.3, -0.08, (a - 0.5) * 0.3],
  ],
  climber: (a, b) => [
    [0.4 + a * 0.5, 0.3 + b * 0.4, 0.45, 0.13],
    [0.62, -0.5, (a - 0.5) * 0.7],
  ],
  mannequin: (a, b) => [
    [a * 1.5, b * 0.7, 0.2 + b * 0.9, 0.03],
    [0, 0, (b - 0.5) * 0.5],
  ],
  double: a => [
    [0, 0, 0, 0.07],
    [0.14, 0.08, (a - 0.5) * 0.6],
  ], // its gun is one with its arms
  mute: a => [
    [0, 0, 0, 0],
    [0.12, 0.16, a < 0.5 ? -0.3 : 0.3],
  ],
};

/** How much brighter the back of a model must be: the 3D modeller paints some backs almost black, others not. */
const BACK_LEVEL = 0.43;
function backLift(image, { uv, normal }) {
  const size = 128;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0, size, size);
  const { data } = c.getImageData(0, 0, size, size);
  let sum = 0,
    count = 0;
  for (let i = 0; i < uv.count; i++) {
    if (normal.getZ(i) > -0.3) continue;
    const at =
      4 *
      (Math.min(size - 1, ((uv.getY(i) % 1) * size) | 0) * size +
        Math.min(size - 1, ((uv.getX(i) % 1) * size) | 0));
    // Same softening as in the shader.
    sum += ((data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11) / 255) ** 0.62;
    count++;
  }
  return count ? Math.max(1, Math.min(2.2, (BACK_LEVEL * count) / sum)) : 1;
}

export class World {
  /** `art` holds the pictures (data addresses) and `models` the characters (base64). */
  constructor(canvas, art, models) {
    Object.assign(this, {
      canvas,
      art,
      figures: new Map(),
      time: 0,
      dirty: true,
      eye: null,
      fires: [],
      puddles: [],
    });
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x05080a);
    this.above = new PerspectiveCamera(40, 1, 0.5, 60);
    this.above.up.set(0, 0, -1);
    this.above.layers.enable(ABOVE);
    this.inside = new PerspectiveCamera(50, 1, 0.03, 40);
    this.inside.rotation.order = 'YXZ';
    this.inside.layers.enable(INSIDE);
    this.shared = {
      uTorchAt: { value: Array.from({ length: TORCHES }, () => new Vector3()) },
      uTorchTo: { value: Array.from({ length: TORCHES }, () => new Vector3(0, 0, -1)) },
      uTorchOn: { value: new Array(TORCHES).fill(0) },
      uLamp: { value: Array.from({ length: LAMPS }, () => new Vector4()) },
      uLampColor: { value: Array.from({ length: LAMPS }, () => new Color()) },
      uFire: { value: Array.from({ length: FIRES }, () => new Vector4()) },
      uTorch: { value: 1 },
      uFlashAt: { value: new Vector3() },
      uFlash: { value: 0 },
      uFlicker: { value: 1 },
      uFog: { value: 0 },
      uAir: { value: new Color(0.012, 0.02, 0.024) },
      uCeiling: { value: CEILING },
      uExposure: { value: 1.7 },
      uTime: { value: 0 },
    };
    this.textures = {};
    this.ready = this.#loadFigures(models);
  }
  /** Builds a floor in place of the one before. Characters and pictures are kept for the next one. */
  load(floor, lit = []) {
    this.scene?.traverse(part => {
      part.geometry?.dispose();
      part.material?.dispose();
    });
    this.lit = [...lit];
    Object.assign(this, {
      terrainOf: null,
      propsOf: null,
      cart: null,
      floor,
      scene: new Scene(),
      figures: new Map(),
      puddles: [],
      fires: [],
      units: null,
      eye: null,
    });
    this.#placeLamps();
    this.#build();
  }

  // ---- Materials ----------------------------------------------------------------------------------
  #texture(name) {
    if (this.textures[name]) return this.textures[name];
    const texture = new Texture();
    // Mirrored repeats hide the seams of a painted picture.
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
    texture.anisotropy = 4;
    const picture = new Image();
    picture.onload = () => {
      texture.image = picture;
      texture.needsUpdate = true;
      this.dirty = true;
    };
    picture.src = this.art[name] ?? this.art.mur;
    return (this.textures[name] = texture);
  }
  #material(map, { figure = false, tint = 0xffffff, wet = 0, glow = 0, flat = false, ...options } = {}) {
    const own = {
      map: { value: map },
      uTint: { value: new Color(tint) },
      uWet: { value: wet },
      uGlow: { value: glow },
    };
    if (figure)
      Object.assign(
        own,
        UniformsUtils.clone({
          uWalk: { value: 0 },
          uLean: { value: 0 },
          uHit: { value: 0 },
          uSeed: { value: 0 },
          uGrim: { value: 0 },
          uArms: { value: new Vector4() },
          uBend: { value: new Vector4(0, 0, 0, 1) },
          uAround: { value: new Vector3(0.3, 0.3, 0.3) },
          uFade: { value: 1 },
        }),
      );
    return new ShaderMaterial({
      uniforms: { ...this.shared, ...own },
      vertexShader: vertex,
      fragmentShader: fragment,
      defines: { ...(figure && { FIGURE: '' }), ...(flat && { FLAT: '' }) },
      side: DoubleSide,
      ...options,
    });
  }
  #plain(color) {
    const c = document.createElement('canvas');
    c.width = c.height = 2;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, 2, 2);
    return new CanvasTexture(c);
  }

  // ---- Light ---------------------------------------------------------------------------------------
  #placeLamps() {
    const { floor } = this;
    this.lamps = [];
    floor.plan.pieces.forEach(([model], piece) => {
      const cells = floor.cells.filter(c => floor.piece(c.x, c.y) === piece);
      const xs = cells.map(c => c.x),
        ys = cells.map(c => c.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const wide = x1 - x0 >= y1 - y0;
      const spots =
        model === 'couloir-long' ||
        (model === 'salle' && cells.length > 24) ||
        (model === 'couloir' && cells.length > 5)
          ? [0.25, 0.75]
          : model === 'salle-longue'
            ? [0.2, 0.8]
            : [0.5];
      const kind = floor.plan.dark
        ? this.lit.includes(piece)
          ? 'warm'
          : 'off'
        : (floor.plan.lamps?.[piece] ?? 'white');
      for (const s of spots) {
        let x = x0 + 0.5 + (x1 - x0) * (wide ? s : 0.5),
          z = y0 + 0.5 + (y1 - y0) * (wide ? 0.5 : s);
        if (!floor.has(Math.floor(x), Math.floor(z))) {
          x = cells[0].x + 0.5;
          z = cells[0].y + 0.5;
        }
        this.lamps.push({
          x,
          z,
          wide,
          kind,
          color: COLORS[kind],
          cell: { x: Math.floor(x), y: Math.floor(z) },
          power: model.includes('salle') || model === 'ascenseur' ? 1.35 : 1,
        });
      }
    });
  }
  /** Neon light at a point: red, green, blue, and the part that flickers. */
  lightAt([x, y, z], normal, cell) {
    const out = [0.012, 0.02, 0.026, 0];
    const opaque = (cx, cy) =>
      !this.floor.has(cx, cy) ||
      this.floor.plan.doors.some(d => d.kind !== 'grid' && d.at[0] === cx && d.at[1] === cy);
    for (const lamp of this.lamps) {
      if (!lamp.color) continue;
      const d = [lamp.x - x, CEILING - 0.05 - y, lamp.z - z];
      const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      if (l2 > 42 || !lineIsClear(lamp.cell, cell, opaque)) continue;
      const l = Math.sqrt(l2) || 0.01;
      const facing =
        normal[1] < -0.5
          ? 0.22
          : Math.max(0, (d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2]) / l) * 0.75 + 0.25;
      const amount = (lamp.power * 1.05 * facing) / (0.42 + l2 * l * 0.62);
      if (lamp.kind === 'flicker') out[3] += amount;
      else for (let k = 0; k < 3; k++) out[k] += amount * lamp.color[k];
    }
    // Dirt gathers in the corners: darker near the floor and the ceiling.
    if (Math.abs(normal[1]) < 0.5) {
      const shade = 0.55 + 0.45 * Math.min(1, y / 0.35, (CEILING - y) / 0.25);
      for (let k = 0; k < 4; k++) out[k] *= shade;
    }
    return out;
  }

  // ---- Walls, floor, doors ---------------------------------------------------------------------------
  #skin(piece) {
    const { plan } = this.floor;
    return (
      plan.skins?.[piece] ??
      (plan.number <= 5 || plan.number === 17 ? WALLS[plan.pieces[piece][4]] : null) ??
      plan.wall ??
      'mur'
    );
  }
  #build() {
    const { floor, scene } = this;
    const light = (p, n, cell) => this.lightAt(p, n, cell);
    const ground = new Quads(light),
      ceiling = new Quads(light),
      tops = new Quads(light),
      lamps = new Quads(() => [0, 0, 0, 0]);
    const walls = {},
      low = {};
    const { collapse } = floor.plan;
    const shown = new Set(collapse?.shown.map(String));
    const truth = new Quads(light);
    for (const cell of floor.cells) {
      const { x, y } = cell;
      ground.add(
        [x, 0, y + 1],
        [1, 0, 0],
        [0, 0, -1],
        [0, 1, 0],
        [x / 2, y / 2, (x + 1) / 2, (y + 1) / 2],
        cell,
      );
      ceiling.add(
        [x, CEILING, y],
        [1, 0, 0],
        [0, 0, 1],
        [0, -1, 0],
        [x / 2, y / 2, (x + 1) / 2, (y + 1) / 2],
        cell,
      );
      const piece = floor.piece(x, y);
      const own = this.#skin(piece);
      for (const [dx, dz] of DIRS) {
        if (floor.has(x + dx, y + dz)) continue;
        const rubble =
          collapse &&
          x === collapse.at[0] &&
          y === collapse.at[1] &&
          dx === collapse.side[0] &&
          dz === collapse.side[1];
        const skin = rubble ? 'eboulement' : own;
        const span = rubble ? 1 : WIDE.includes(skin) ? 2 : 1.5;
        const lie = shown.has(`${x + dx},${y + dz}`); // the official plan has no wall here
        // Seen from inside, the wall runs from left to right.
        const right = [-dz, dx];
        const cx = x + 0.5 + dx * 0.5,
          cz = y + 0.5 + dz * 0.5;
        const start = [cx - right[0] * 0.5, 0, cz - right[1] * 0.5];
        const s = rubble ? 0 : start[0] * right[0] + start[2] * right[1];
        const normal = [-dx, 0, -dz];
        (walls[skin] ??= new Quads(light)).add(
          start,
          [right[0], 0, right[1]],
          [0, CEILING, 0],
          normal,
          [s / span, 0, (s + 1) / span, 1],
          cell,
          5,
        );
        if (!lie)
          (low[skin] ??= new Quads(light)).add(
            start,
            [right[0], 0, right[1]],
            [0, LOW, 0],
            normal,
            [s / span, 0, (s + 1) / span, 0.42],
            cell,
            3,
          );
        // The cut top of the wall, longer at an end when a corner has to be closed.
        const thick = 0.12;
        const before = floor.has(x - right[0], y - right[1]) ? 0 : thick,
          after = floor.has(x + right[0], y + right[1]) ? 0 : thick;
        const from = [start[0] - right[0] * before, LOW, start[2] - right[1] * before];
        (lie ? truth : tops).add(
          from,
          [right[0] * (1 + before + after), 0, right[1] * (1 + before + after)],
          [dx * thick, 0, dz * thick],
          [0, 1, 0],
          [0, 0, 1, 1],
          cell,
          1,
        );
      }
    }
    for (const lamp of this.lamps) {
      const [a, b] = lamp.wide ? [0.42, 0.06] : [0.06, 0.42];
      const c = lamp.color ?? [0.03, 0.03, 0.03];
      const part = lamp.kind === 'flicker' ? [0, 0, 0, 6] : [...c.map(v => v * 6), 0];
      lamps.lightAt = () => part;
      lamps.add(
        [lamp.x - a, CEILING - 0.03, lamp.z - b],
        [a * 2, 0, 0],
        [0, 0, b * 2],
        [0, -1, 0],
        [0, 0, 1, 1],
        lamp.cell,
        1,
      );
    }
    const show = (quads, material, layer) => {
      const m = new Mesh(quads.geometry(), material);
      m.layers.set(layer);
      scene.add(m);
      return m;
    };
    this.ground = show(
      ground,
      this.#material(this.#texture(floor.plan.ground ?? 'sol'), {
        wet: floor.plan.ground === 'sol3' ? 0.12 : 0.55,
      }),
      EVERYWHERE,
    );
    show(
      ceiling,
      this.#material(this.#texture(CEILINGS[floor.plan.ground] ?? 'plafond'), { tint: 0xa8b0b0 }),
      INSIDE,
    );
    show(lamps, this.#material(this.#plain('#fff')), INSIDE);
    for (const [skin, quads] of Object.entries(walls))
      show(
        quads,
        this.#material(this.#texture(skin), {
          tint: skin === 'mur' ? 0xb9c4c4 : 0xffffff,
          glow: skin === 'poste' ? 0.12 : 0,
        }),
        INSIDE,
      );
    for (const [skin, quads] of Object.entries(low)) show(quads, this.#material(this.#texture(skin)), ABOVE);
    show(tops, this.#material(this.#plain('#dfeaec'), { glow: 0.32 }), ABOVE);

    // The wrong part of the official plan, shown from above until the squad finds out.
    this.lies = new Group();
    this.truth = new Group();
    if (collapse) {
      const pale = () => [0.2, 0.23, 0.25, 0];
      const ways = new Quads(pale),
        edge = new Quads(pale),
        heap = new Quads(() => [0.5, 0.5, 0.5, 0]);
      for (const [x, y] of collapse.shown) {
        ways.add(
          [x, 0, y + 1],
          [1, 0, 0],
          [0, 0, -1],
          [0, 1, 0],
          [x / 2, y / 2, (x + 1) / 2, (y + 1) / 2],
          null,
          1,
        );
        for (const [dx, dz] of DIRS) {
          if (floor.has(x + dx, y + dz) || shown.has(`${x + dx},${y + dz}`)) continue;
          const [across, deep] = dx
            ? [
                [0, 0, 1.24],
                [dx * 0.12, 0, 0],
              ]
            : [
                [1.24, 0, 0],
                [0, 0, dz * 0.12],
              ];
          edge.add(
            [x + (dx ? (dx + 1) / 2 : -0.12), LOW, y + (dz ? (dz + 1) / 2 : -0.12)],
            across,
            deep,
            [0, 1, 0],
            [0, 0, 1, 1],
            null,
            1,
          );
        }
      }
      const [hx, hy] = [collapse.at[0] + collapse.side[0], collapse.at[1] + collapse.side[1]];
      heap.add([hx, 0.02, hy + 1], [1, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 1, 1], null, 1);
      const put = (group, quads, material) => {
        const m = new Mesh(quads.geometry(), material);
        m.layers.set(ABOVE);
        group.add(m);
      };
      put(this.lies, ways, this.#material(this.#texture('sol')));
      put(this.lies, edge, this.#material(this.#plain('#dfeaec'), { glow: 0.32 }));
      put(this.truth, truth, this.#material(this.#plain('#dfeaec'), { glow: 0.32 }));
      put(this.truth, heap, this.#material(this.#texture('eboulement'), { glow: 0.3 }));
      scene.add(this.lies, this.truth);
    }

    // Around the rooms, the rock, with the fine grid of a drawing board.
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 128;
    const pen = sheet.getContext('2d');
    pen.fillStyle = '#081014';
    pen.fillRect(0, 0, 128, 128);
    pen.strokeStyle = '#152830';
    pen.strokeRect(0, 0, 128, 128);
    pen.strokeStyle = '#0e1c22';
    for (const k of [32, 64, 96]) {
      pen.beginPath();
      pen.moveTo(k, 0);
      pen.lineTo(k, 128);
      pen.moveTo(0, k);
      pen.lineTo(128, k);
      pen.stroke();
    }
    const lines = new CanvasTexture(sheet);
    lines.wrapS = lines.wrapT = RepeatWrapping;
    lines.anisotropy = 4;
    const rock = new Quads(() => [0, 0, 0, 0]);
    rock.add([-30, -0.02, 60], [80, 0, 0], [0, 0, -100], [0, 1, 0], [0, 0, 80, 100], null, 1);
    this.rock = this.#material(lines, { glow: 1.5 });
    show(rock, this.rock, ABOVE);
    this.terrain = new Group();
    this.props = new Group();
    scene.add(this.terrain, this.props);

    this.doors = floor.plan.doors.map(({ at: [x, y], badge, kind }) => this.#door(x, y, badge, kind));
    if (floor.plan.number <= 10 || floor.plan.number === 17) this.#papers();
    this.fireMaterial = new ShaderMaterial({
      uniforms: { uTime: this.shared.uTime },
      vertexShader: fireVertex,
      fragmentShader: fireFragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    this.fireShape = new PlaneGeometry(1.1, 1.25).translate(0, 0.62, 0);
    this.fireGroup = new Group();
    scene.add(this.fireGroup);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const round = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    round.addColorStop(0, 'rgba(0,0,0,.85)');
    round.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = round;
    g.fillRect(0, 0, 64, 64);
    this.shadow = new CanvasTexture(c);
  }
  #door(x, y, badge, kind = '') {
    const across = this.floor.has(x - 1, y) && this.floor.has(x + 1, y); // the corridor runs east-west
    const group = new Group();
    group.position.set(x + 0.5, 0, y + 0.5);
    if (across) group.rotation.y = Math.PI / 2;
    const dim = (p, n) => {
      const l = this.lightAt([x + 0.5, 0.75, y + 0.5], [0, 1, 0], { x, y });
      return l.map(v => v * 1.5 + 0.02);
    };
    const leaves = [],
      caps = [];
    for (const side of [-1, 1])
      for (const [height, layer] of [
        [DOOR, INSIDE],
        [LOW + 0.06, ABOVE],
      ]) {
        const quads = new Quads(dim);
        const t = 0.07,
          left = side < 0 ? -0.5 : 0;
        const [u0, u1] = side < 0 ? [0, 0.5] : [0.5, 1];
        if (kind === 'grid') {
          // bars: one sees and shoots through
          for (let i = 0; i < 4; i++) addBox(quads, left + 0.06 + i * 0.125, 0, 0, 0.03, height, 0.03);
          for (const y0 of layer === INSIDE ? [0.12, 0.6, 1.08] : [height - 0.04])
            addBox(quads, left + 0.25, y0, 0, 0.5, 0.04, 0.04);
        } else {
          quads.add(
            [left, 0, t],
            [0.5, 0, 0],
            [0, height, 0],
            [0, 0, 1],
            [u0, 0, u1, height / DOOR],
            null,
            1,
          );
          quads.add(
            [left + 0.5, 0, -t],
            [-0.5, 0, 0],
            [0, height, 0],
            [0, 0, -1],
            [u1, 0, u0, height / DOOR],
            null,
            1,
          );
          const inner = side < 0 ? left + 0.5 : left;
          quads.add(
            [inner, 0, -t],
            [0, 0, 2 * t],
            [0, height, 0],
            [side < 0 ? 1 : -1, 0, 0],
            [0.48, 0, 0.52, 1],
            null,
            1,
          );
        }
        const leaf = new Mesh(
          quads.geometry(),
          kind === 'grid'
            ? this.#material(this.#plain('#93a1a6'), { glow: 0.05 })
            : this.#material(this.#texture(badge ? 'portebadge' : 'porte'), {
                glow: 0.04,
                tint: badge ? 0xffffff : kind === 'remote' ? 0xb07068 : 0x8fa0a8,
              }),
        );
        leaf.layers.set(layer);
        const parts = [leaf];
        if (layer === ABOVE) {
          const top = new Quads(dim);
          top.add(
            [left, height, t + 0.03],
            [0.5, 0, 0],
            [0, 0, -2 * t - 0.06],
            [0, 1, 0],
            [0, 0, 1, 1],
            null,
            1,
          );
          const cap = new Mesh(top.geometry(), this.#material(this.#plain('#fff'), { glow: 0.9 }));
          caps.push(cap);
          cap.layers.set(ABOVE);
          parts.push(cap);
        }
        for (const part of parts) {
          part.userData.side = side;
          leaves.push(part);
          group.add(part);
        }
      }
    // The lintel, the same on both sides.
    const lintel = new Quads(dim);
    lintel.add([-0.5, DOOR, 0.1], [1, 0, 0], [0, CEILING - DOOR, 0], [0, 0, 1], [0, 0.8, 0.6, 0.97], null, 1);
    lintel.add(
      [0.5, DOOR, -0.1],
      [-1, 0, 0],
      [0, CEILING - DOOR, 0],
      [0, 0, -1],
      [0, 0.8, 0.6, 0.97],
      null,
      1,
    );
    lintel.add([-0.5, DOOR, 0.1], [1, 0, 0], [0, 0, -0.2], [0, -1, 0], [0, 0.8, 0.6, 0.85], null, 1);
    const beam = new Mesh(lintel.geometry(), this.#material(this.#texture('mur'), { tint: 0x7e8a8c }));
    beam.layers.set(INSIDE);
    group.add(beam);
    this.scene.add(group);
    const door = { x, y, leaves, caps, group, across, open: 0, wanted: 0 };
    return door;
  }

  // ---- What changes during the game: roots, rubble, water, squares nobody has seen ----------------------
  #group(group, quads, material, layer) {
    if (!quads.index.length) return;
    const m = new Mesh(quads.geometry(), material);
    m.layers.set(layer);
    group.add(m);
  }
  #empty(group) {
    for (const part of [...group.children]) {
      part.geometry.dispose();
      if (part.material !== this.rock) part.material.dispose();
      group.remove(part);
    }
  }
  #terrain(state) {
    const { blocks = {}, water = [], known = [], seenWalls = [] } = state;
    const { plan } = this.floor;
    const name = JSON.stringify([blocks, water, known.length, seenWalls]);
    if (name === this.terrainOf) return;
    this.terrainOf = name;
    this.#empty(this.terrain);
    const light = (p, n, cell) => this.lightAt(p, n, cell);
    const inside = {},
      above = {},
      pool = new Quads(light),
      cover = new Quads(() => [0, 0, 0, 0]);
    const skinOf = { rubble: plan.ground === 'sol3' ? 'planches' : 'eboulement', roots: 'racines' };
    for (const [k, kind] of Object.entries(blocks)) {
      const x = k % 100,
        y = Math.floor(k / 100);
      if (kind === 'void') {
        (above.void ??= new Quads(() => [0, 0, 0, 0])).add(
          [x, 0.03, y + 1],
          [1, 0, 0],
          [0, 0, -1],
          [0, 1, 0],
          [0, 0, 1, 1],
          null,
          1,
        );
        continue;
      }
      const skin = skinOf[kind] ?? this.#skin(this.floor.piece(x, y));
      for (const [dx, dz] of DIRS) {
        // seen from each free neighbour
        if (!this.floor.has(x - dx, y - dz) || blocks[key(x - dx, y - dz)]) continue;
        const right = [-dz, dx],
          cx = x + 0.5 - dx * 0.5,
          cz = y + 0.5 - dz * 0.5;
        (inside[skin] ??= new Quads(light)).add(
          [cx - right[0] * 0.5, 0, cz - right[1] * 0.5],
          [right[0], 0, right[1]],
          [0, CEILING, 0],
          [-dx, 0, -dz],
          [0, 0, 1, 1],
          { x: x - dx, y: y - dz },
          4,
        );
      }
      // A wall that the plan does not show yet stays a surprise on the plan.
      if (kind === 'wall' && plan.sealed && !seenWalls.includes(Number(k))) continue;
      (above[kind] ??= new Quads(() => [0.4, 0.4, 0.4, 0])).add(
        [x, LOW, y + 1],
        [1, 0, 0],
        [0, 0, -1],
        [0, 1, 0],
        [0, 0, 1, 1],
        null,
        1,
      );
    }
    for (const [skin, quads] of Object.entries(inside))
      this.#group(
        this.terrain,
        quads,
        this.#material(this.#texture(skin), { glow: skin === 'racines' ? 0.05 : 0 }),
        INSIDE,
      );
    for (const [kind, quads] of Object.entries(above))
      this.#group(
        this.terrain,
        quads,
        kind === 'void'
          ? this.#material(this.#plain('#000'))
          : this.#material(kind === 'wall' ? this.#plain('#4a565c') : this.#texture(skinOf[kind]), {
              glow: 0.3,
            }),
        kind === 'void' ? EVERYWHERE : ABOVE,
      );
    const lit = new Set(known);
    const covers = (x, y) =>
      this.floor.has(x, y) &&
      (plan.hidden || plan.unlisted?.includes(this.floor.piece(x, y))) &&
      !lit.has(key(x, y));
    for (const { x, y } of this.floor.cells) {
      if (water.includes(this.floor.piece(x, y)) && blocks[key(x, y)] !== 'void')
        pool.add([x, 0.05, y + 1], [1, 0, 0], [0, 0, -1], [0, 1, 0], [0, 0, 1, 1], { x, y }, 2);
      if (!covers(x, y)) continue;
      const side = (dx, dy) => (this.floor.has(x + dx, y + dy) && !covers(x + dx, y + dy) ? 0 : 0.24); // hides the top of the walls as well, seen from the side too
      const [w, e, n, s] = [side(-1, 0), side(1, 0), side(0, -1), side(0, 1)];
      cover.add(
        [x - w, LOW + 0.1, y + 1 + s],
        [1 + w + e, 0, 0],
        [0, 0, -1 - n - s],
        [0, 1, 0],
        [x - w, -y - 1 - s, x + 1 + e, -y + n],
        null,
        1,
      );
    }
    this.#group(
      this.terrain,
      pool,
      this.#material(this.#plain('#123c4a'), { wet: 2.4, glow: 0.12 }),
      EVERYWHERE,
    );
    this.#group(this.terrain, cover, this.rock, ABOVE);
  }
  /** Things to use, ladders, rails and the cart. */
  #things(state) {
    const { plan } = this.floor;
    const name = JSON.stringify([state.tasks, state.ladders, state.shutVents]);
    if (name !== this.propsOf) {
      this.propsOf = name;
      this.#empty(this.props);
      const light = (p, n, cell) => this.lightAt(p, n, cell).map(v => v + 0.05);
      const parts = {},
        flatParts = {}; // on the plan only what lies on the floor: tall things would lean over the walls
      const box = (color, x, y, dx, h, dz, w, tall, d) =>
        addBox(
          ((h + tall < 0.06 ? flatParts : parts)[color] ??= new Quads(light)),
          x + 0.5 + dx,
          h,
          y + 0.5 + dz,
          w,
          tall,
          d,
          { x, y },
        );
      const wallOf = (x, y) => DIRS.find(([dx, dy]) => !this.floor.has(x + dx, y + dy)) ?? [0, 0];
      for (const task of plan.tasks ?? []) {
        if (task.person) continue;
        const done = state.tasks?.find(it => it.id === task.id)?.done;
        const [x, y] = task.at,
          [wx, wy] = wallOf(x, y);
        const dx = wx * 0.36,
          dz = wy * 0.36,
          flat = wx !== 0; // against the wall
        const put = (color, h, w, tall, d, lift = 0) =>
          box(color, x, y, dx - wx * lift, h, dz - wy * lift, flat ? d : w, tall, flat ? w : d);
        const lamp = done ? 'green' : 'yellow';
        if (task.kind === 'panel') {
          if (!done) {
            put('silver', 0.06, 0.6, 1.12, 0.05);
            put('yellow', 0, 0.66, 0.05, 0.1);
          }
        } else if (task.kind === 'mirror') {
          if (done) {
            box('silver', x, y, 0, 0.04, 0, 0.7, 1.25, 0.06);
          }
          box(lamp, x, y, 0, 0.005, 0, 0.8, 0.02, 0.12);
        } else if (task.kind === 'phone') {
          put('wood', 0, 0.55, 0.5, 0.3);
          put('black', 0.5, 0.26, 0.12, 0.2);
          put(done ? 'green' : 'red', 0.62, 0.06, 0.04, 0.06);
        } else if (task.kind === 'archive') {
          put('wood', 0, 0.7, 0.55, 0.32);
          if (!done) put('blue', 0.56, 0.5, 0.02, 0.26);
        } else {
          put('olive', 0.12, 0.46, 0.72, 0.18);
          put(lamp, 0.62, 0.3, 0.1, 0.04, 0.1);
          put('black', 0.3, 0.3, 0.2, 0.03, 0.1);
        }
      }
      (plan.vents ?? []).forEach(([x, y], i) => {
        const shut = state.shutVents?.includes(i);
        box(shut ? 'olive' : 'black', x, y, 0, 0.004, 0, 0.7, 0.012, 0.7);
        if (!shut)
          for (const k of [-0.24, -0.08, 0.08, 0.24]) box('silver', x, y, k, 0.018, 0, 0.04, 0.015, 0.7);
      });
      for (const ends of state.ladders ?? [])
        ends.forEach(([x, y], top) => {
          const [wx, wy] = wallOf(x, y);
          if (!top) box('black', x, y, 0, 0.004, 0, 0.72, 0.01, 0.72); // the hole to the level below
          const dx = wx * 0.4,
            dz = wy * 0.4,
            flat = wx !== 0;
          for (const k of [-0.2, 0.2])
            box('wood', x, y, flat ? dx : k, 0, flat ? k : dz, 0.05, CEILING, 0.05);
          for (let h = 0.15; h < CEILING; h += 0.22)
            box('wood', x, y, dx, h, dz, flat ? 0.04 : 0.4, 0.04, flat ? 0.4 : 0.04);
        });
      if (plan.wagon)
        plan.wagon.track.forEach(([x, y], i, all) => {
          const [nx, ny] = all[i + 1] ?? all[i - 1];
          for (const k of [-0.2, 0.2])
            box(
              'silver',
              x,
              y,
              nx !== x ? 0 : k,
              0.004,
              nx !== x ? k : 0,
              nx !== x ? 1 : 0.05,
              0.03,
              ny !== y ? 1 : 0.05,
            );
          box('wood', x, y, 0, 0.002, 0, nx !== x ? 0.14 : 0.62, 0.012, nx !== x ? 0.62 : 0.14);
        });
      const colors = {
        olive: ['#5a6148', 0.05],
        yellow: ['#ffc814', 1.6],
        green: ['#38d67a', 1.2],
        red: ['#ff3a26', 1.6],
        blue: ['#3f86c8', 0.5],
        silver: ['#a9b6ba', 0.12],
        black: ['#0a0d0f', 0],
        wood: ['#5b4028', 0.05],
      };
      for (const [list, layer] of [
        [parts, INSIDE],
        [flatParts, EVERYWHERE],
      ])
        for (const [color, quads] of Object.entries(list))
          this.#group(
            this.props,
            quads,
            this.#material(this.#plain(colors[color][0]), {
              glow: colors[color][1],
              wet: color === 'silver' ? 0.6 : 0,
            }),
            layer,
          );
    }
    if (!plan.wagon) return;
    if (!this.cart) {
      const quads = new Quads(() => [0.5, 0.45, 0.4, 0]);
      addBox(quads, 0, 0.1, 0, 0.78, 0.86, 0.78);
      this.cart = new Mesh(quads.geometry(), this.#material(this.#texture('wagon'), { glow: 0.12 }));
      this.cart.layers.set(INSIDE);
      this.scene.add(this.cart);
    }
    const [x, y] = plan.wagon.track[state.wagon];
    this.cart.userData.wanted = { x: x + 0.5, z: y + 0.5 };
    this.cart.userData.at ??= { x: x + 0.5, z: y + 0.5 };
  }

  /** Lit signs over the doors. `words` gives the name of a room in the chosen language. */
  signs(words) {
    this.words = words;
    for (const door of this.doors) {
      for (const old of door.signs ?? []) door.group.remove(old);
      door.signs = [];
      const names = this.floor.plan.doors.find(d => d.at[0] === door.x && d.at[1] === door.y).signs ?? [];
      names.forEach((name, side) => {
        if (!name) return;
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = '#0c2a33';
        g.fillRect(0, 0, 512, 128);
        g.strokeStyle = g.fillStyle = '#e9f6f4';
        g.lineWidth = 5;
        g.strokeRect(8, 8, 496, 112);
        g.font = '700 66px Titles, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(words(name).toUpperCase(), 256, 68, 460);
        const picture = new CanvasTexture(c);
        picture.anisotropy = 4;
        const plate = new Mesh(
          new PlaneGeometry(0.74, 0.185),
          this.#material(picture, { glow: 0.55, flat: true }),
        );
        // First name: read from the south or the east of the door. Second: from the other side.
        plate.position.set(0, (DOOR + CEILING) / 2, side ? -0.105 : 0.105);
        plate.rotation.y = side ? Math.PI : 0;
        plate.layers.set(INSIDE);
        door.group.add(plate);
        door.signs.push(plate);
      });
    }
    this.dirty = true;
  }
  /** Sheets of paper left on the floor, always at the same places. */
  #papers() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 88;
    const g = c.getContext('2d');
    g.fillStyle = '#d9d6c8';
    g.fillRect(0, 0, 64, 88);
    g.fillStyle = '#5b5a55';
    for (let y = 12; y < 78; y += 6) g.fillRect(8, y, 24 + ((y * 7) % 25), 2);
    g.fillStyle = '#a3241a';
    g.fillRect(40, 70, 16, 7);
    const sheets = new Quads((p, n, cell) => this.lightAt(p, n, cell));
    let seed = 51;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const cell of this.floor.cells)
      for (let n = Math.floor(random() * 5) - 2; n > 0; n--) {
        const a = random() * 6.28,
          x = cell.x + 0.2 + random() * 0.6,
          z = cell.y + 0.2 + random() * 0.6;
        const u = [Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13],
          v = [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18];
        sheets.add(
          [x - (u[0] + v[0]) / 2, 0.006 + random() * 0.004, z - (u[2] + v[2]) / 2],
          u,
          v,
          [0, 1, 0],
          [0, 0, 1, 1],
          cell,
          1,
        );
      }
    this.scene.add(new Mesh(sheets.geometry(), this.#material(new CanvasTexture(c))));
  }

  // ---- Characters ---------------------------------------------------------------------------------------
  async #loadFigures(models) {
    this.models = {};
    const loader = new GLTFLoader().register(parser => ({
      // Reads the pictures without "blob:" addresses, which some phone viewers forbid.
      name: 'EXT_texture_webp',
      async loadTexture(index) {
        const wanted = parser.json.textures[index];
        const source = parser.json.images[wanted.extensions?.EXT_texture_webp?.source ?? wanted.source];
        const data = await parser.getDependency('bufferView', source.bufferView);
        const texture = new Texture(
          await createImageBitmap(new Blob([data], { type: source.mimeType }), {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          }),
        );
        texture.flipY = false;
        texture.wrapS = texture.wrapT = RepeatWrapping;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        parser.associations.set(texture, { textures: index });
        return texture;
      },
    }));
    await Promise.all(
      Object.entries(models).map(async ([name, text]) => {
        const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
        const { scene } = await loader.parseAsync(bytes.buffer, '');
        scene.updateMatrixWorld(true);
        let mesh = null;
        scene.traverse(part => {
          if (part.isMesh) mesh ??= part;
        });
        const shape = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        shape.computeBoundingBox();
        const { min, max } = shape.boundingBox;
        const scale = heightOf(name) / (max.y - min.y);
        const { position, normal } = shape.attributes;
        const { arm, kept } = armsOf(shape);
        shape.setAttribute('arm', new Float32BufferAttribute(arm, 1));
        if (POSED.includes(name)) shape.setIndex(kept);
        const front = new Float32Array(position.count * 3);
        for (let i = 0; i < position.count; i++)
          front.set(
            [
              (position.getX(i) - min.x) / (max.x - min.x),
              (position.getY(i) - min.y) / (max.y - min.y),
              normal.getZ(i),
            ],
            i * 3,
          );
        shape.setAttribute('front', new Float32BufferAttribute(front, 3));
        shape.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2).scale(scale, scale, scale);
        this.models[name] = {
          shape,
          map: mesh.material.map,
          lift: backLift(mesh.material.map.image, shape.attributes),
          front: this.#texture('devant_' + name),
        };
      }),
    );
    this.dirty = true;
  }
  #figure(id, model, mirrored, stone = 0, kind = '') {
    let f = this.figures.get(id);
    if (f || !this.models?.chef) return f;
    model = this.models[model] ? model : 'garde';
    const { shape, map, front, lift } = this.models[model];
    const material = this.#material(map, { figure: true, transparent: true });
    material.uniforms.uFront = { value: front };
    material.uniforms.uBack = {
      value: new Color(...(stone ? [0.95, 0.95, 0.95] : [0.98, 1.02, 0.86])).multiplyScalar(lift),
    };
    material.uniforms.uSeed.value = Math.random() * 6;
    material.uniforms.uHit.value = stone;
    material.uniforms.uGrim.value = kind ? 1 : 0;
    // Always the same stance for the same enemy, never the same for two of them.
    const chance = n => {
      const v = Math.sin((Number(id) || 1) * n) * 43758.5;
      return v - Math.floor(v);
    };
    const [arms, bend] = POSES[kind]?.(chance(12.9), chance(78.2)) ?? [
      [0, 0, 0, 0],
      [0, 0, 0],
    ];
    material.uniforms.uArms.value.set(...arms);
    material.uniforms.uBend.value.set(...bend, heightOf(model));
    const body = new Mesh(shape, material);
    body.layers.set(INSIDE);
    if (mirrored) body.scale.x = -1; // a copy is the same person in a mirror
    const shade = new Mesh(
      new PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2).translate(0, 0.012, 0),
      new ShaderMaterial({
        uniforms: { map: { value: this.shadow } },
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform sampler2D map; varying vec2 v; void main(){gl_FragColor=vec4(0.,0.,0.,texture2D(map,v).a*.8);}',
      }),
    );
    const group = new Group().add(body, shade);
    this.scene.add(group);
    f = { group, body, material, at: null, angle: 0, wanted: null, falling: 0 };
    this.figures.set(id, f);
    return f;
  }

  /** Puts everybody where the state says. `eye` is the soldier whose camera is on. */
  sync(state, eye) {
    // Floor 13: the lamps are part of the walls, so lighting a relay builds the floor again.
    if ((state.lit?.length ?? 0) !== this.lit.length) {
      this.load(this.floor, state.lit);
      if (this.words) this.signs(this.words);
    }
    this.#terrain(state);
    this.#things(state);
    const { number } = this.floor.plan;
    const alive = new Set();
    const put = (id, model, x, y, angle, mirrored = false, stone = 0, kind = '') => {
      const f = this.#figure(id, model, mirrored, stone, kind);
      if (!f) return;
      alive.add(id);
      f.wanted = { x: x + 0.5, z: y + 0.5, angle };
      f.id = id;
      const lit = this.lightAt([x + 0.5, 0.6, y + 0.5], [0, 1, 0], { x, y });
      f.lit = lit;
      if (!f.at) {
        f.at = { x: x + 0.5, z: y + 0.5 };
        f.angle = angle;
      }
    };
    this.units = state.units.map(u => ({ id: u.id, x: u.x, y: u.y, dir: u.dir, wounded: u.wounded }));
    for (const u of state.units) put(u.id, modelOf(u.role), u.x, u.y, angleOf(u.dir), Boolean(u.fake));
    if (state.seated) put('seated', 'assis', state.seated.x, state.seated.y, Math.PI, true, 1);
    const facing = at => {
      const prey = [...state.units].sort(
        (a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y),
      )[0];
      return prey ? Math.atan2(-(prey.x - at.x), -(prey.y - at.y)) : 0;
    };
    // Those who wait for the squad. A copy wears its badge on the wrong side, here as everywhere.
    for (const task of this.floor.plan.tasks ?? [])
      if (task.person && !state.tasks?.find(it => it.id === task.id)?.done) {
        const [x, y] = task.at;
        put(
          'person' + task.id,
          task.voice ? 'ferrer' : modelOf(task.person),
          x,
          y,
          facing({ x, y }),
          Boolean(task.voice || task.fake),
        );
      }
    for (const e of state.enemies) {
      if (state.shown && !state.shown.includes(e.id)) continue;
      // Copies look at the closest soldier.
      const prey = [...state.units].sort(
        (a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y),
      )[0];
      const angle = prey ? Math.atan2(-(prey.x - e.x), -(prey.y - e.y)) : 0;
      put(
        e.id,
        enemyModel(e, number),
        e.x,
        e.y,
        angle,
        true,
        KIND_MODELS[e.kind] ? 0 : number === 17 ? 0 : stoneOn(number),
        e.kind ?? 'staff',
      );
      const f = this.figures.get(e.id);
      if (f) f.close = prey && Math.abs(prey.x - e.x) + Math.abs(prey.y - e.y) <= 1;
    }
    for (const [id, f] of this.figures)
      if (!alive.has(id) && !f.falling) f.falling = id === 'seated' ? 1 : 0.001;
    for (const d of state.doors) {
      const door = this.doors.find(v => v.x === d.x && v.y === d.y);
      door.wanted = d.open ? 1 : 0;
      for (const cap of door.caps)
        cap.material.uniforms.uTint.value.set(
          d.kind === 'grid'
            ? 0x9fb3bb
            : d.kind === 'remote'
              ? 0xd8281c
              : d.locked
                ? 0xff6a2a
                : d.badge
                  ? 0xffc814
                  : 0x1fa3d8,
        );
    }
    this.lies.visible = !state.found;
    this.truth.visible = Boolean(state.found);
    if (state.fires.join() !== this.fires.join()) this.#setFires([...state.fires]);
    const watcher = this.units.find(u => u.id === eye) ?? null;
    if (watcher) {
      const jump = this.eye?.id !== watcher.id;
      this.eye = { ...this.eye, id: watcher.id, cell: watcher, wounded: watcher.wounded };
      if (jump || !this.eye.at)
        Object.assign(this.eye, {
          at: { x: watcher.x + 0.5, z: watcher.y + 0.5 },
          angle: angleOf(watcher.dir),
        });
    } else this.eye = null;
    this.dirty = true;
  }
  /** A new floor starts: nobody falls, nothing stays from the last game. */
  reset() {
    for (const f of this.figures.values()) this.scene.remove(f.group);
    for (const p of this.puddles) this.scene.remove(p);
    this.figures.clear();
    this.puddles = [];
    this.eye = null;
    for (const d of this.doors) d.open = 0;
  }
  #setFires(pieces) {
    this.fires = pieces;
    this.fireGroup.clear();
    this.shared.uFire.value.forEach((v, i) => {
      const cells = this.floor.cells.filter(c => this.floor.piece(c.x, c.y) === pieces[i]);
      if (!cells.length) return v.set(0, 0, 0, 0);
      const middle = cells[Math.floor(cells.length / 2)];
      v.set(middle.x + 0.5, 0.6, middle.y + 0.5, 1);
    });
    for (const piece of pieces)
      for (const c of this.floor.cells)
        if (this.floor.piece(c.x, c.y) === piece)
          for (const turn of [0.4, 1.97]) {
            const flame = new Mesh(this.fireShape, this.fireMaterial);
            flame.position.set(c.x + 0.5, 0, c.y + 0.5);
            flame.rotation.y = turn;
            flame.layers.set(INSIDE);
            this.fireGroup.add(flame);
          }
  }
  /** What is left of a copy: a dark pool that shines like a mirror. */
  puddle(x, y) {
    const shape = new Quads(() => [0.05, 0.05, 0.05, 0]);
    const n = 40,
      seed = x * 3.1 + y * 7.7;
    shape.position.push(0, 0, 0);
    shape.normal.push(0, 1, 0);
    shape.uv.push(0, 0);
    shape.light.push(0, 0, 0, 0);
    for (let i = 0; i <= n; i++) {
      const a = ((i % n) / n) * Math.PI * 2,
        r = 0.3 + 0.09 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2);
      shape.position.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      shape.normal.push(0, 1, 0);
      shape.uv.push(0, 0);
      shape.light.push(0, 0, 0, 0);
      if (i) shape.index.push(0, i, i + 1);
    }
    const m = new Mesh(shape.geometry(), this.#material(this.#plain('#0a0f11'), { wet: 2.2 }));
    m.position.set(x + 0.5, 0.008, y + 0.5);
    this.scene.add(m);
    this.puddles.push(m);
    if (this.puddles.length > 24) this.scene.remove(this.puddles.shift());
  }
  flash(from) {
    this.shared.uFlashAt.value.set(from.x + 0.5, 0.95, from.y + 0.5);
    this.shared.uFlash.value = 1;
  }
  kick(amount) {
    this.shake = amount;
  }

  // ---- Every frame -----------------------------------------------------------------------------------------
  step(seconds) {
    const { shared } = this;
    this.time += seconds;
    shared.uTime.value = this.time;
    shared.uFlash.value = Math.max(0, shared.uFlash.value - seconds * 9);
    const t = this.time;
    const dip = Math.sin(t * 2.3) * Math.sin(t * 7.1 + 1) > 0.55 || Math.sin(t * 0.7) > 0.93;
    shared.uFlicker.value = this.steady ? 0.8 : dip ? 0.25 + 0.5 * Math.random() : 1;
    this.shake = Math.max(0, (this.shake ?? 0) - seconds * 3);
    const speed = 8.5 * (this.pace ?? 1);
    const walk = (it, goal) => {
      const dx = goal.x - it.x,
        dz = goal.z - it.z,
        l = Math.hypot(dx, dz);
      const go = Math.min(l, Math.max(speed, l * 6) * seconds);
      if (l > 0.001) {
        it.x += (dx / l) * go;
        it.z += (dz / l) * go;
      }
      return l > 0.02;
    };
    for (const [id, f] of this.figures) {
      const u = f.material.uniforms;
      if (f.falling) {
        f.falling += seconds * 2.2;
        f.body.rotation.x = Math.min(1.5, f.falling * 1.5);
        u.uFade.value = Math.max(0, 1.6 - f.falling);
        if (f.falling > 1.6) {
          this.scene.remove(f.group);
          this.figures.delete(id);
        }
      } else {
        const moving = walk(f.at, f.wanted);
        u.uWalk.value += ((moving ? 1 : 0) - u.uWalk.value) * Math.min(1, seconds * 14);
        u.uLean.value += ((f.close ? 0.9 : moving ? 0.35 : 0) - u.uLean.value) * Math.min(1, seconds * 6);
        f.angle += (nearAngle(f.angle, f.wanted.angle) - f.angle) * Math.min(1, seconds * 12);
      }
      f.group.position.set(f.at.x, 0, f.at.z);
      f.group.rotation.y = f.angle + Math.PI; // the models look towards +z
      const [r, g, b, k] = f.lit;
      const e = k * shared.uFlicker.value;
      u.uAround.value.set(r + e * 0.75 + 0.03, g + e * 0.95 + 0.035, b + e + 0.04);
      f.group.visible = !(this.eye?.id === id && this.drawing === 'inside');
    }
    if (this.cart) {
      walk(this.cart.userData.at, this.cart.userData.wanted);
      this.cart.position.set(this.cart.userData.at.x, 0, this.cart.userData.at.z);
    }
    for (const d of this.doors) {
      const move = d.wanted - d.open;
      d.open += Math.sign(move) * Math.min(Math.abs(move), seconds * 5);
      // The leaves shrink into the walls: on the plan nothing sticks out of the corridor.
      const width = 1 - 0.86 * d.open;
      for (const leaf of d.leaves) {
        leaf.scale.x = width;
        leaf.position.x = leaf.userData.side * 0.5 * (1 - width);
      }
    }
    if (this.eye) {
      const { cell } = this.eye;
      this.eye.moving = walk(this.eye.at, { x: cell.x + 0.5, z: cell.y + 0.5 });
      this.eye.angle +=
        (nearAngle(this.eye.angle, angleOf(cell.dir)) - this.eye.angle) * Math.min(1, seconds * 11);
    }
    this.units?.slice(0, TORCHES).forEach((u, i) => {
      const f = this.figures.get(u.id);
      const at = f?.at ?? { x: u.x + 0.5, z: u.y + 0.5 };
      const angle = f?.angle ?? angleOf(u.dir);
      const dir = shared.uTorchTo.value[i].set(-Math.sin(angle), -0.13, -Math.cos(angle)).normalize();
      shared.uTorchAt.value[i].set(at.x + dir.x * 0.2, 0.92, at.z + dir.z * 0.2);
    });
    shared.uTorchOn.value = shared.uTorchOn.value.map((_, i) => (this.units?.[i] ? 1 : 0));
  }

  #nearLamps(x, z) {
    const near = this.lamps
      .filter(l => l.color)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    this.shared.uLamp.value.forEach((v, i) => {
      const l = near[i];
      if (!l) return v.set(0, 0, 0, 0);
      v.set(l.x, l.z, l.wide ? 0.42 : -0.42, l.kind === 'flicker' ? this.shared.uFlicker.value : 1);
      this.shared.uLampColor.value[i].setRGB(...l.color);
    });
  }
  resize(ratio) {
    const w = innerWidth,
      h = innerHeight;
    if (this.size === `${w},${h},${ratio}`) return;
    this.size = `${w},${h},${ratio}`;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
  }
  #area(box) {
    const y = innerHeight - box.bottom;
    this.renderer.setViewport(box.left, y, box.width, box.height);
    this.renderer.setScissor(box.left, y, box.width, box.height);
    this.renderer.clear();
  }
  /** `plan`: { box, view } with the part of the plan shown. `feed`: the box of the helmet camera. */
  draw(plan, feed) {
    const { renderer, shared, scene } = this;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    if (plan) {
      this.#area(plan.box);
      const { x, y, width, height } = plan.view;
      const far = 15;
      this.above.fov = (2 * Math.atan(height / 2 / far) * 180) / Math.PI;
      this.above.aspect = width / height;
      this.above.position.set(x + width / 2, far, y + height / 2);
      this.above.lookAt(x + width / 2, 0, y + height / 2);
      this.above.updateProjectionMatrix();
      shared.uFog.value = 0;
      shared.uTorch.value = 1.5;
      shared.uExposure.value = this.floor.plan.ground === 'sol3' ? 3.4 : 1.9; // earth is darker than tiles
      this.#nearLamps(x + width / 2, y + height / 2);
      for (const f of this.figures.values()) f.group.visible = true;
      renderer.render(scene, this.above);
    }
    if (feed && this.eye) {
      this.#area(feed);
      const cam = this.inside;
      cam.aspect = feed.width / feed.height;
      cam.fov = Math.min(64, (2 * Math.atan(Math.tan(0.76) / cam.aspect) * 180) / Math.PI);
      const { at, angle, moving } = this.eye;
      const t = this.time,
        s = (this.shake ?? 0) * 0.09;
      const bob = moving ? Math.abs(Math.sin(t * 13)) * 0.025 : Math.sin(t * 1.6) * 0.004;
      cam.position.set(
        at.x + Math.sin(angle) * 0.3,
        EYE + bob + (Math.random() - 0.5) * s,
        at.z + Math.cos(angle) * 0.3,
      );
      cam.rotation.set(
        -0.06 + (Math.random() - 0.5) * s,
        angle + (Math.random() - 0.5) * s,
        moving ? Math.sin(t * 6.5) * 0.012 : 0,
      );
      cam.updateProjectionMatrix();
      shared.uFog.value = 0.014;
      shared.uTorch.value = 0.75;
      shared.uExposure.value = 1.25;
      this.#nearLamps(at.x - Math.sin(angle) * 3, at.z - Math.cos(angle) * 3);
      for (const [id, f] of this.figures) f.group.visible = id !== this.eye.id;
      renderer.render(scene, cam);
    }
  }

  /** Where somebody shows on the helmet camera, in parts of its box: { x, top, bottom, far } or null. */
  onFeed(x, y, tall = PERSON) {
    const cam = this.inside;
    cam.updateMatrixWorld();
    const low = new Vector3(x + 0.5, 0.05, y + 0.5).project(cam),
      high = new Vector3(x + 0.5, tall, y + 0.5).project(cam);
    if (low.z > 1 || Math.abs(low.x) > 1.1) return null;
    return { x: (low.x + 1) / 2, top: (1 - high.y) / 2, bottom: (1 - low.y) / 2 };
  }
  /** The square touched on the helmet camera: somebody first, else the floor, a door or nothing. */
  pick(px, py, people) {
    const best = people
      .map(p => ({ p, spot: this.onFeed(p.x, p.y, p.tall) }))
      .filter(
        ({ spot }) =>
          spot &&
          py > spot.top - 0.04 &&
          py < spot.bottom + 0.04 &&
          Math.abs(px - spot.x) < (spot.bottom - spot.top) * 0.3,
      )
      .sort((a, b) => b.spot.bottom - a.spot.bottom)[0];
    if (best) return [best.p.x, best.p.y];
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(px * 2 - 1, 1 - py * 2), this.inside);
    ray.layers.enable(INSIDE);
    const hit = ray.intersectObjects([this.ground, ...this.doors.flatMap(d => d.leaves)], false)[0];
    if (!hit) return null;
    return [
      Math.floor(hit.point.x - ray.ray.direction.x * -0.1),
      Math.floor(hit.point.z - ray.ray.direction.z * -0.1),
    ];
  }
}
