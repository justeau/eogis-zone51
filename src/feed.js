// What is written over the helmet camera: who, where, the targets, and the gear in hand.
import { ROLES } from './squad.js';
import { percent, t } from './text.js';

const $ = id => document.getElementById(id);
const GEAR = { flammes: 'm_flammes', bouclier: 'm_bouclier' };
const gearOf = role =>
  GEAR[role] ?? ((ROLES[role].gun && !ROLES[role].range) || role === 'silva' ? 'm_fusil' : '');

export class Feed {
  constructor(world, art) {
    Object.assign(this, { world, art, shown: [] });
    this.marks = new Map();
  }

  /** `unit` is the soldier whose camera is on, or null when the signal is lost. */
  show(unit, number, turn, aimed = null) {
    const box = $('feed');
    this.unit = unit;
    this.aimed = aimed;
    box.classList.toggle('dead', !unit);
    if (!unit) {
      $('lost').textContent = t('signalLost');
      return;
    }
    $('who').textContent = `${t('cam')} ${number} ${unit.name}`;
    $('rec').textContent = `T${String(turn).padStart(2, '0')}`;
    $('heading').textContent = t('compass')[unit.dir];
    box.classList.toggle('hurt', unit.wounded);
    const gear = gearOf(unit.role);
    if (this.gear !== gear) {
      this.gear = gear;
      if (gear) $('gear').src = this.art[gear] ?? '';
      $('gear').className = gear;
      $('gear').hidden = !gear;
    }
    $('gear').classList.toggle('ready', unit.watch || unit.guard);
  }
  /** Brackets around the enemies in view: [{ id, x, y, chance }]. */
  target(list) {
    this.shown = list;
  }
  /** Follows the camera, at every frame. */
  follow() {
    const eye = this.world.eye;
    $('gear').classList.toggle('walking', Boolean(eye?.moving));
    const seen = new Set();
    if (this.unit)
      for (const e of this.shown) {
        const spot = this.world.onFeed(e.x, e.y, e.tall);
        if (!spot || spot.x < 0 || spot.x > 1) continue;
        seen.add(e.id);
        let mark = this.marks.get(e.id);
        if (!mark) {
          mark = document.createElement('div');
          this.marks.set(e.id, mark);
          $('targets').append(mark);
        }
        const high = spot.bottom - spot.top;
        mark.className = this.aimed === e.id ? 'mark on' : 'mark';
        mark.style.cssText = `left:${spot.x * 100}%;top:${Math.max(11, spot.top * 100)}%;height:${Math.min(94, high * 100)}%`;
        mark.dataset.chance = e.chance === null ? '' : percent(e.chance);
      }
    for (const [id, mark] of this.marks)
      if (!seen.has(id)) {
        mark.remove();
        this.marks.delete(id);
      }
  }
  #once(name) {
    const g = $('gear');
    g.classList.remove(name);
    void g.offsetWidth;
    g.classList.add(name);
    setTimeout(() => g.classList.remove(name), 400);
  }
  recoil() {
    this.#once('fires');
  }
  swing() {
    this.#once('swings');
  }
  hit() {
    const b = $('blood');
    b.classList.remove('now');
    void b.offsetWidth;
    b.classList.add('now');
  }
}
