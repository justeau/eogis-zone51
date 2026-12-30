# Zone 51

A turn-based squad game going down an underground base. Twenty floors, three endings; `2-la-descente.md` (in French) is the outline, and it gives the story away. Everything is in one page, `zone51.html`: open it with a double click, no server and no network needed. Players: read [JOUER.md](JOUER.md) (in French), nothing else, to keep the surprise.

## How it is made

| Folder | What is inside |
|---|---|
| `src/battle.js`, `enemies.js`, `floor.js`, `pieces.js`, `squad.js`, `bestiary.js`, `drawing.js` | the rules, with no drawing at all |
| `src/campaign.js` | the whole descent: who is alive, who joins, tries, endings |
| `src/world.js`, `shaders.js` | the floor in 3D: one scene, seen from above and through the helmet camera |
| `src/view.js` | tokens, squares and touches on the plan |
| `src/blueprint.js` | the official plan shown before going in, lies included |
| `src/feed.js` | what is written over the camera, and the gear in hand |
| `src/menu.js`, `cards.js`, `settings.js`, `text.js`, `story.js` | pages, options, French and English |
| `src/goal.js` | what to do now and where: top bar, yellow frame, reminder page |
| `src/sound.js` | sounds: recordings for the weapons (`art/sons`, public domain, made by `outils/preparer-sons.mjs`), the rest computed by the browser |
| `src/main.js` | puts all of it together |
| `plans/` | the floors, drawn with letters; `outils/verifier-plans.mjs` checks them |
| `outils/` | painting, preparing the pictures, 3D characters, balance |
| `art/` | what goes in the page |

`npm install`, then `npm run build` and `npm test`.

## Pictures and characters

Painted and modelled by an AI running on a desktop computer (`outils/peindre*.mjs`, `outils/personnages.sh`). A copy is the same character in a mirror, so its badge changes sides.

Libraries: three.js (MIT). Font: Roboto Condensed (Apache 2.0).
