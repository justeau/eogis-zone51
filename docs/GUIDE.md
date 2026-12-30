# How the game is made

For anyone who wants to understand or change the code. You need [Node.js](https://nodejs.org) 22 or later, then `npm ci` once: it installs three.js, which draws the 3D, and esbuild, which joins the files.

```bash
npm run build     # makes EoGIS-Zone51.html from src/, plans/ and art/
npm test          # checks the rules, the floors, both languages and the built page
```

Never edit `EoGIS-Zone51.html` by hand: the build overwrites it. To try a change, build, then open the file in a browser.

## The parts

| Folder | What it holds |
| --- | --- |
| `src/` | The code: rules, screens, texts. |
| `plans/` | The twenty floors, drawn with letters. |
| `art/` | Pictures, characters and sounds, ready for the game. |
| `tools/` | Checking the floors, setting the difficulty, preparing pictures and sounds. |
| `test/` | The tests, and the automatic player they use (`bot.mjs`). |

### The rules

They work without any display, so they also run alone in the tests and the tools.

| File | Contents |
| --- | --- |
| `battle.js` | One floor being played: moving, shooting, watching, tasks, end of turn. |
| `enemies.js` | The enemies' turn. |
| `bestiary.js`, `squad.js` | What each enemy and each soldier can do. **Most balance changes happen here.** |
| `campaign.js` | The whole descent: who is alive, who joins, tries left, endings. |
| `goal.js` | What has to be done right now, and where. |
| `floor.js`, `pieces.js`, `drawing.js` | The squares of a floor, and how letters become rooms. |

### The screens

| File | Contents |
| --- | --- |
| `main.js` | What a touch means, the buttons, the pages, and playing back what happened. |
| `view.js` | The plan: tokens, coloured squares, zoom. |
| `world.js`, `shaders.js` | The floor in 3D, drawn once for the plan and once for the helmet camera. |
| `feed.js` | What is written over the camera, and the gear in hand. |
| `blueprint.js` | The official plan shown before going in. |
| `menu.js`, `cards.js`, `settings.js` | Pages, choices, options. |
| `sound.js` | Recorded weapons, computed music and noises. |
| `text.js`, `story.js` | Every text, in French and in English. |

## What happens when a soldier shoots

1. A touch on an enemy: `tap()` in `main.js` shows the chances. A second touch confirms.
2. `perform()` calls the rule in `battle.js`. It applies the whole action **at once** and tells a list of events: shot, hit, miss, echo...
3. The game is saved before anything is shown: closing the page does not bring anybody back.
4. `replay()` shows the events one by one, each with the state of the floor at that moment.

In the code, `points` are what the player reads as "seconds".

## Recipes

After each one: `npm run build`, then `npm test`. The tests say what is missing.

**Change the strength of an enemy.** Edit its line in `src/bestiary.js`. Then run `npm run balance -- 100 6-8`: the automatic player plays floors 6 to 8 a hundred times each and prints how often it wins.

**Fix or change a text.** Buttons and rules are in `src/text.js`, the story is in `src/story.js`. Each text is there twice, in French and in English: change both.

**Change a floor.** Edit its file in `plans/`. In `map`, a group of the same letter is a room or a corridor. In `marks`, on the same grid, signs place doors, entries and things to do: the list is at the top of `src/drawing.js`. `npm run plans` finds overlaps and places nobody can reach. Floor 17 is made from floor 1.

**Change a picture or a sound.** Put a file with the same name in `art/` or `art/sons/`. Add the author and the licence to `CREDITS.md`.

**Paint new pictures.** The painting tools need an image generator and Blender installed beside this folder. They are kept here to show how the pictures were made; the game is built without them.

## Things to know

- **Saved games.** A game is saved as it is in the browser. Renaming one of its fields breaks the games in progress.
- **Chance.** The rules never call `Math.random()` while playing: they use the generator of the floor, so that a game can be replayed from its seed.
- **No 3D?** The plan is also drawn flat, and the game can be played without the camera.
- **Online version.** `index.html` leads to the game, `manifest.webmanifest`, `icons/` and `sw.js` let a phone install it. A new version shows the second time the game is opened.
- **Formatting.** The code follows [Prettier](https://prettier.io), with the settings of `.prettierrc.json`: `npx prettier --write src tools test build.mjs`.

## Publish a new version

1. Build and test, then raise the version in `package.json`.
2. Commit and push to `main`: the online version follows within a few minutes.
3. Create a release on GitHub and attach `EoGIS-Zone51.html`, so that the download link of the README gives the new file.
