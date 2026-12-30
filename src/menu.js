// The full-screen pages: title, new game, settings, rules, about, and the cards shown during the game.
import { play, startSound } from './sound.js';
import { change, settings } from './settings.js';
import { t } from './text.js';

const box = document.getElementById('screen');
export const isOpen = () => !box.hidden;

/** Shows a page and waits for a button. Buttons: [label, value, 'main' or '']. */
export function page({
  className = '',
  picture = '',
  mirrored = false,
  html,
  buttons = [],
  after = () => {},
}) {
  return new Promise(done => {
    box.hidden = false;
    box.className = className;
    box.innerHTML = `<div class="picture ${mirrored ? 'mirrored' : ''}"></div><section>${html}<nav></nav></section>`;
    if (picture) box.firstElementChild.style.backgroundImage = `url(${picture})`;
    for (const [label, value, kind = '', note = ''] of buttons) {
      const b = document.createElement('button');
      b.className = kind;
      b.innerHTML = label + (note ? `<small>${note}</small>` : '');
      b.onclick = () => {
        startSound();
        play(kind === 'main' ? 'confirm' : 'click');
        box.hidden = true;
        done(value);
      };
      box.querySelector('nav').append(b);
    }
    box.querySelector('nav button')?.focus({ preventScroll: true });
    box.scrollTop = 0;
    after(box);
  });
}

export const rulesPage = () =>
  page({
    className: 'sheet',
    html: `<h1>${t('rules')}</h1><ul>${t('help')}</ul><p class="small">${t('keys')}</p>`,
    buttons: [[t('back'), null, 'main']],
  });
export const aboutPage = () =>
  page({
    className: 'sheet',
    html: `<h1>${t('credits')}</h1><p>${t('about')}</p><p class="small">${t('aboutTools')}</p>`,
    buttons: [[t('back'), null, 'main']],
  });

export async function settingsPage() {
  const yesNo = [
    [true, 'yes'],
    [false, 'no'],
  ];
  const rows = [
    [
      'language',
      [
        ['fr', 'Français'],
        ['en', 'English'],
      ],
    ],
    ['music', 'range'],
    ['effects', 'range'],
    [
      'quality',
      [
        ['high', 'high'],
        ['medium', 'medium'],
        ['low', 'low'],
        ['off', 'off'],
      ],
    ],
    ['grain', yesNo],
    ['flashes', yesNo],
    [
      'speed',
      [
        ['normal', 'normal'],
        ['fast', 'fast'],
      ],
    ],
    [
      'touches',
      [
        [2, 'two'],
        [1, 'one'],
      ],
    ],
    ...(navigator.vibrate ? [['vibration', yesNo]] : []),
    ['bigText', yesNo],
    ...(document.documentElement.requestFullscreen ? [['fullscreen', yesNo]] : []),
  ];
  const again = await page({
    className: 'sheet',
    html: `<h1>${t('settings')}</h1><div class="rows"></div>`,
    buttons: [[t('back'), null, 'main']],
    after(root) {
      for (const [name, options] of rows) {
        const row = document.createElement('div');
        row.innerHTML = `<label id="l-${name}">${t('set.' + name)}</label>`;
        if (options === 'range') {
          const r = document.createElement('input');
          Object.assign(r, { type: 'range', min: 0, max: 100, step: 5, value: settings[name] });
          r.setAttribute('aria-labelledby', 'l-' + name);
          r.oninput = () => {
            startSound();
            change(name, Number(r.value));
          };
          r.onchange = () => name === 'effects' && play('step');
          row.append(r);
        } else {
          const group = document.createElement('div');
          group.className = 'choice';
          group.setAttribute('role', 'radiogroup');
          group.setAttribute('aria-labelledby', 'l-' + name);
          for (const [value, label] of options) {
            const b = document.createElement('button');
            b.textContent = name === 'language' ? label : t('opt.' + label);
            b.setAttribute('role', 'radio');
            const now = () => (name === 'fullscreen' ? Boolean(document.fullscreenElement) : settings[name]);
            const mark = () => {
              for (const other of group.children) other.setAttribute('aria-checked', other === b);
            };
            b.setAttribute('aria-checked', now() === value);
            b.onclick = () => {
              startSound();
              play('click');
              mark();
              if (name === 'fullscreen')
                return void (value
                  ? document.documentElement.requestFullscreen().catch(() => {})
                  : document.fullscreenElement && document.exitFullscreen());
              change(name, value);
              if (name === 'vibration' && value) navigator.vibrate(40);
              if (name === 'language') root.dispatchEvent(new Event('redo'));
            };
            group.append(b);
          }
          row.append(group);
        }
        root.querySelector('.rows').append(row);
      }
      // A new language: the page is written again at once.
      root.addEventListener('redo', () => settingsAgain(), { once: true });
    },
  });
  return again;
  function settingsAgain() {
    const texts = [
      ['h1', t('settings')],
      ['nav button', t('back')],
    ];
    for (const [where, text] of texts) box.querySelector(where).textContent = text;
    for (const [name, options] of rows) {
      const row = document.getElementById('l-' + name).parentElement;
      row.firstElementChild.textContent = t('set.' + name);
      if (Array.isArray(options) && name !== 'language')
        [...row.lastElementChild.children].forEach((b, i) => {
          b.textContent = t('opt.' + options[i][1]);
        });
    }
    box.addEventListener('redo', () => settingsAgain(), { once: true });
  }
}
