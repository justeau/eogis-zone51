// Pages with a choice to make: who comes along, who goes down, which floor to try.
import { page } from './menu.js';
import { play } from './sound.js';
import { MOST, modelOf, nameOf } from './squad.js';
import { t } from './text.js';

/** A close look at one or two people. `looks`: [{ picture, copy, tag }]; a copy is the same picture in a mirror, badge included. */
export const closeLook = looks =>
  `<div class="close">${looks.map(({ picture, copy, tag }) => `<figure class="${copy ? 'copy' : ''}"><div style="background-image:url(${picture})"></div>${tag ? '<b></b>' : ''}</figure>`).join('')}</div>`;
export const choicePage = ({ title, text, looks, buttons }) =>
  page({ className: 'sheet', html: `<h1>${title}</h1>${closeLook(looks)}<p>${text}</p>`, buttons });

/** Six people at most: a touch takes somebody in or out. */
export async function squadPage(roster, usual, art) {
  const chosen = new Set(usual);
  await page({
    className: 'sheet',
    html: `<h1>${t('chooseSquad')}</h1><p class="small" id="count"></p><div class="people"></div>`,
    buttons: [[t('enter'), null, 'main']],
    after(root) {
      const list = root.querySelector('.people'),
        go = root.querySelector('nav button');
      const draw = () => {
        root.querySelector('#count').textContent = t('chooseSquadNote', chosen.size);
        go.disabled = !chosen.size || chosen.size > MOST;
        for (const b of list.children) {
          b.setAttribute('aria-pressed', chosen.has(b.dataset.role));
          b.disabled = !chosen.has(b.dataset.role) && chosen.size >= MOST;
        }
      };
      for (const role of roster) {
        const b = document.createElement('button');
        const [title] = t('roles')[role];
        b.dataset.role = role;
        b.innerHTML = `<div class="face" style="background-image:url(${art[modelOf(role)]})"></div><span>${nameOf(role)}<small>${title}</small></span>`;
        b.onclick = () => {
          chosen.has(role) ? chosen.delete(role) : chosen.add(role);
          play('click');
          draw();
        };
        list.append(b);
      }
      draw();
    },
  });
  return roster.filter(role => chosen.has(role));
}
/** Any floor, to try it. Gives its number, or null. */
export function floorsPage(nameOfFloor, count) {
  return new Promise(done => {
    page({
      className: 'sheet',
      html: `<h1>${t('chooseFloor')}</h1><div class="floors"></div>`,
      buttons: [[t('back'), null, 'main']],
      after(root) {
        for (let n = 1; n <= count; n++) {
          const b = document.createElement('button');
          b.innerHTML = `${n}. ${nameOfFloor(n)}`;
          b.onclick = () => {
            play('confirm');
            root.hidden = true;
            done(n);
          };
          root.querySelector('.floors').append(b);
        }
      },
    }).then(done);
  });
}
