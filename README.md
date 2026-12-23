# Red Meridian

A 3D colony survival game on an alien hex globe, played in the browser. Land six colonists, feed them, keep them warm, hold the night, and charge the Worldheart.

**Play it: https://michaelxingchenli.github.io/project-mars/**

## Play locally

```bash
python3 -m http.server 8741 --directory red-meridian
```

Then open http://localhost:8741. There is no build step. Three.js and the fonts load from the web.

## Files

| File | What it holds |
|---|---|
| `red-meridian/sim.js` | World generation and all game rules. Also runs in Node |
| `red-meridian/game.js` | Rendering, controls, menus and saving |
| `red-meridian/models.js` | Low-poly 3D models |
| `red-meridian/index.html`, `style.css` | Page and interface styles |
| `bot.js`, `all.sh` | A simple bot that plays full games to check balance |
| `savetest.js` | Checks that saves restore exactly and bad saves are rejected |

## Checks

```bash
node savetest.js
```

```bash
bash all.sh
```

Every push to `main` deploys the `red-meridian` folder to GitHub Pages.
