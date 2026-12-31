# 迷你文明 Mini Civilization

**中文指南：** [怎么玩](docs/zh/how-to-play.md) · [核心概念](docs/zh/core-concepts.md) · [每轮进展](docs/每轮进展.md)。游戏界面为中文，首页点“快速开始”即可开玩。

A 3D civilization sandbox on a hand-painted tabletop. Start with a few huts around a fire, and end with whatever your people decide to become. Unexplored land is a parchment map; as you travel, it rises into a painted world.

## Play

- **Without installing anything:** open `dist/mini-civilization.html` with a double click. It is one file and works offline.
- **From the source:** run `npm start` and open http://localhost:8080. There is nothing to compile.
- **With friends:** 热座多人 on the title screen lets 2 to 4 people take turns on the same device.
- **First game:** the interface is in Chinese. 快速开始 on the title screen starts a gentle 20–30 minute game with every setting chosen for you.

It needs a browser with WebGL 2 (current Chrome, Edge, Firefox or Safari). The game picks a picture quality by itself; you can change it in the menu.

| | Mouse and keyboard | Touch |
|---|---|---|
| Move | Drag, WASD or arrows | Drag |
| Zoom | Wheel, + and − | Pinch |
| Turn the table | Right drag, Q and E | Twist two fingers |
| Next decision or end turn | Space or Enter | The large button |
| Panels | T, C, F, V, O | The bar at the bottom |
| Hide the interface | H | |

## How it works

Cities run themselves. You choose what they care about, where new ones stand, what to study, which traditions to keep, whom to befriend and when to fight. The large button always shows the next thing that needs you, and *Auto* lets quiet turns pass.

- 36 technologies in 4 eras and 5 branches. Pick a distant one and your scholars find the way.
- 28 buildings, 17 wonders, 8 governments, and 19 traditions of which you can keep 8.
- 10 rival peoples with their own temperaments, up to 5 in one world. The diplomacy panel shows exactly why they like or dislike you, and you are warned when one of them gathers troops at your border. Above the gentle difficulty they also lean towards a victory of their own.
- Hot-seat multiplayer for 2 to 4 people on one device. A curtain hides the table while it changes hands; every player has their own map, letters and diary, and offers between players are answered by the other person.
- 6 kinds of army company, up to 4 fighting together, with a preview before every battle.
- Four seasons, each with one small gift, and the snow, blossom and falling leaves that go with them. The menu can hold the year at the season you like best.
- 11 natural wonders to find, and free villages to befriend. Friends share their craft, and old friends may join you.
- An aim for every age, chosen from three. It cannot be failed and its reward is for good.
- Notable people who settle in your cities, or leave you one great work.
- 56 illustrated events and letters, some of which come back years later, 6 optional goals, and play never has to stop.
- 6 tales: worlds that begin with a story told in three parts, such as *The Last Winter* and *The Old Road*.
- 3 modes: Quick, Standard and Endless sandbox. 6 kinds of world, any seed.

The game saves itself every turn in the browser. *Copy save text* in the menu moves a world to another device.

## Code

The state holds the letters, diary and news of whoever is at the screen (`state.player`); in a shared game the other players' papers wait in `state.desks`, and `Game.pass()` hands the seat on. Rules and interface use `g.me` and `g.pl` and never assume player 0.

| Folder | What it holds |
|---|---|
| `src/core` | The simulation: world generation, economy, military, diplomacy, rivals, villages, events, aims and tales. No graphics, runs in Node. |
| `src/render` | The 3D world: models built in code, terrain, shaders, scenery, weather, moving life, camera and lighting. |
| `src/ui` | Interface: panels, cards, labels, icons, minimap, title screen, advice. |
| `src/audio` | Music, nature and effects, all synthesised while you play. |
| `src/core/story.js` | Aims, notable people and tales, with all their words. Start here to write a tale of your own. |
| `src/core/data.js` | Every number and text for technologies, buildings, wonders, modes and difficulty. Start here to rebalance. |

The interface only reads the game state and calls methods on `Game`; the simulation reports what happened as a list of events that the 3D view plays out.

```bash
npm test
```

runs world generation checks, the promises the interface makes (`tests/rules.mjs`), shared games for 2 to 4 players (`tests/hotseat.mjs`), every event with every choice, every tale from first page to last, exact save and load, and whole games played by the council.

```bash
npm install && npm run build
```

packs everything into `dist/mini-civilization.html`.

## Credits

All models, textures, icons, music and sounds are original and made in code. [three.js](https://threejs.org) is used under the MIT License (`vendor/three.LICENSE`). The typefaces Marcellus and Alegreya Sans are used under the SIL Open Font License (texts in `assets/fonts`).
