# Gold Miner

A simple Gold Miner game built with HTML5 Canvas and plain JavaScript. No frameworks, no build step, no dependencies.

## How to play

- The hook swings back and forth. Click, tap, or press **Space** / **↓** to drop it.
- Grab gold and diamonds to earn money. Rocks are heavy and cheap. Bags (`?`) hold $50–$800.
- Heavier items are pulled up more slowly, so choose carefully.
- Reach the **Goal** before the 60-second timer runs out to advance to the next level.
- Grabbed a heavy rock by mistake? Press **↑** or **D** (or the Dynamite button) to blow it up.
- After each level, spend money in the **shop**:

| Article | Effect |
|---|---|
| Dynamite | Destroy the item on your hook |
| Strength Drink | Pull items up 50% faster next level |
| Lucky Clover | Bigger prizes in mystery bags next level |
| Rock Book | Rocks worth 3x next level |
| Diamond Polish | Diamonds worth 50% more next level |
| Pocket Watch | +15 seconds next level |

- **M** toggles music. The buttons under the game toggle music and sound effects.

## Features

- Sound effects and background music generated with the Web Audio API, so there are no audio files.
- Animations: spinning winch, a miner who turns the crank, swaying grass, moving clouds, twinkling gold, glowing diamonds, particle bursts, explosions with screen shake, a pulsing timer, and fade-ins between levels.
- Your own character image: see below.
- **Full screen, any orientation:** the game always fills the whole screen. Rotate your phone or tablet (with auto-rotate on) and the play area reshapes itself: tall in portrait, wide in landscape. Items keep their relative positions when you rotate mid-level.
- **Full Screen button** hides the browser bars (Android, desktop). On iPhone, use Safari's **Share → Add to Home Screen** and launch the game from the icon to play full screen.

### How fit-to-screen works

`resize()` in `game.js` (section 7b) measures the screen. The shorter side is always 600 game units, and the longer side stretches to match the screen shape. Everything is drawn in game units and scaled to real pixels in `draw()`, so the game looks sharp on any screen. `resize()` runs on `resize` and `orientationchange` events.

## Use your own character image

Save your picture as `assets/miner.png`. The game picks it up automatically. If the file isn't there, it draws a built-in miner. See `assets/README.md` for tips.

## Project structure

```
gold-miner/
├── index.html      # Page layout, overlays and shop
├── style.css       # Styling and responsive layout
├── audio.js        # Sound effects + music (Web Audio API)
├── game.js         # Game logic, shop, animations, drawing, main loop
├── manifest.json   # Lets the game be installed to a home screen, full screen, any orientation
├── icons/          # App icons for the home screen
├── assets/
│   └── miner.png   # (optional) your character image
└── README.md
```

`game.js` is split into numbered sections (setup, character image, items, shop, state, level generation, flow, input, update, drawing, main loop) so you can find things quickly.

## Run locally

Open `index.html` in your browser. That's it.

Optional, if you prefer a local server:

```bash
npx serve .
```

## Push to GitHub

1. Create a new empty repository on GitHub (for example `gold-miner`). Don't add a README.
2. In a terminal inside this folder:

```bash
git init
git add .
git commit -m "Initial commit: Gold Miner game"
git branch -M main
git remote add origin https://github.com/<your-username>/gold-miner.git
git push -u origin main
```

## Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New → Project** and import your `gold-miner` repository.
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty.
4. Click **Deploy**. You'll get a live URL in under a minute.

Every `git push` to `main` redeploys automatically.

## Ideas to extend it

- Add moving items (e.g. a mole carrying a diamond).
- Add more shop articles: add an entry to `SHOP_ITEMS` and an icon to `ICONS` in `game.js`, then use `boosts.yourId` in the game logic.
- Change the music: edit the `MELODY` and `CHORD_ROOTS` arrays in `audio.js`.
- Tweak the numbers in `ITEM_TYPES` and the speed constants in section 12 of `game.js` to change difficulty.
