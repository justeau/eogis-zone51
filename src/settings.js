// What the player chose, kept in the browser when it allows it.
export const store = {
  get(name) {
    try {
      return JSON.parse(localStorage.getItem('zone51.' + name));
    } catch {
      return null;
    }
  },
  set(name, value) {
    try {
      localStorage.setItem('zone51.' + name, JSON.stringify(value));
    } catch {
      /* the game works without it */
    }
  },
};
const small = matchMedia('(pointer: coarse)').matches;
export const settings = {
  language: (navigator.language ?? 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en',
  music: 60,
  effects: 80,
  quality: small ? 'medium' : 'high', // high, medium, low, off
  grain: true,
  flashes: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  speed: 'normal', // normal, fast
  touches: 2, // touches needed to confirm
  vibration: true,
  bigText: false,
  ...store.get('settings'),
};
const listeners = [];
export const onSettings = listener => listeners.push(listener);
export function change(name, value) {
  settings[name] = value;
  store.set('settings', settings);
  for (const listener of listeners) listener(name);
}
