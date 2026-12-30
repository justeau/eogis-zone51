# EoGIS Zone 51

A turn-based squad game in a single HTML file. The base no longer answers. Lead your squad down its twenty floors, one at a time, and find out what happened.

![Title page of EoGIS Zone 51](docs/home.jpg)

## Play

**[Play it online](https://justeau.github.io/eogis-zone51/)**, or keep it on your computer or phone:

1. **[Download EoGIS-Zone51.html](https://github.com/justeau/eogis-zone51/releases/latest/download/EoGIS-Zone51.html)** (about 16 MB, latest version).
2. Open it in Chrome, on a computer or an Android phone.

**On a phone:** open the online version in Chrome, then choose *Add to Home screen* and *Install* in the menu. It then opens like an app, without the browser bar, and updates itself. It also works offline.

There is nothing you have to install, no account, no advertising and no tracking. The downloaded file works offline, and your game is saved in your browser. In English and French: the language is the first choice in Settings.

## What is in it

- **Twenty floors, each with its own idea:** kennels, flooded dormitories, a greenhouse that grows, a plan that lies.
- **Two views at once:** the plan from above, and the helmet camera, which shows exactly what the soldier in hand can see.
- **Time is the only currency:** four seconds per soldier and per turn, for walking, shooting, opening a door or standing watch.
- **Losses are for good:** survivors met on the way, each with a talent, make up for them. Three endings.
- **Clear odds:** the chances are shown before every shot and every blow.
- **Your pace:** easy or normal, any floor can be tried on its own, and the goal can be read again at any time.

![The helmet camera, with the chances of hitting](docs/camera.jpg)

![A floor seen from above](docs/plan.jpg)

## Change it

With Node.js installed:

```bash
npm ci            # three.js and esbuild, once
npm run build     # makes the single file from src/, plans/ and art/
npm test          # checks the rules, the floors, both languages and the page
```

**[The guide](docs/GUIDE.md)** explains how the game is made and how to change it: strength of an enemy, texts, floors, pictures. The guide does not give the story away, but `src/story.js` and `plans/` do.

## Licences

The code is under the [MIT licence](LICENSE). The weapon sounds are in the public domain, the font is under the Apache licence, version 2.0. The pictures and the characters were made with AI on a desktop computer. See [CREDITS.md](CREDITS.md) for authors, sources and terms.

## See also

[EoGIS Conquest](https://github.com/justeau/eogis-conquest), a fantasy strategy game, [EoGIS Monitor](https://github.com/justeau/eogis-monitor), a world monitor, and [EoGIS France](https://github.com/justeau/eogis-monitor-france), France and its communes. All are single HTML files too.
