# Number Hop

A couch co-op number platformer made for a 5-year-old (and a 1-year-old sidekick).
Jump on **Numblings** (friendly number creatures made of stacked cubes) to split them:
stomp a **5** and it pops into a **2** and a **3**. Stomp a **1** to turn it into a star.
Collect **10 stars** to fill the ten-frame and open the door.

- Nobody gets hurt: bumping a Numbling just bounces you back, and falling in a pit floats you
  back in a bubble.
- Numbers are spoken out loud ("Five! Two and three!") and stars are counted aloud, so no
  reading is needed.
- **Buddy mode** is for toddlers: a floating star that can't fall or fail. It flies anywhere,
  collects stars by touching them, tickles Numblings, and every button makes sparkles.

Built with [Phaser 4](https://phaser.io) + TypeScript + Vite, and runs in any modern browser.
All art and sound are generated in code for now, so there are no asset files to manage.

## Playing

Up to 4 players. Each controller, or each half of the keyboard, joins separately.

| Action | Xbox | PlayStation | Keyboard (left) | Keyboard (right) |
|---|---|---|---|---|
| Join / jump | A or X | ✕ or □ | W / Space | ↑ |
| Move | Stick / D-pad | Stick / D-pad | A D | ← → |
| Hero ↔ Buddy (title screen) | Y | △ | E | / |
| Leave (title) / Menu (paused) | B | ○ | X | Backspace |
| Bubble to your partner | LB/RB/LT/RT | L1/R1/L2/R2 | Q | . |
| Start / pause | Menu | Options | Enter | Enter |

If one hero keeps pushing at the edge of the screen while the other is stuck, the stuck one is
bubbled over automatically.

**Sound on iPad/iPhone:** Safari only turns sound on after a tap, so tap the screen once on the
title screen. Controller presses alone don't count.

## Running it

```bash
npm install
npm run dev        # http://localhost:5173, also reachable from other devices on your Wi-Fi
```

**Play on the iPad from your Mac:** run `npm run dev`, then open the "Network" URL it prints
(for example `http://192.168.1.20:5173`) in Safari on the iPad. Pair the controllers with the
iPad under Settings → Bluetooth. Use Share → **Add to Home Screen** for a full-screen app icon.

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Deploying (GitHub Pages)

`.github/workflows/deploy.yml` builds and publishes the game on every push to `main`.
Turn it on once in the repo's **Settings → Pages → Build and deployment → Source: GitHub Actions**.
The game will then be live at `https://<your-user>.github.io/<repo-name>/`.

## Making levels

Levels are ASCII art in `src/level/levels.ts`. Each string is one row and there are exactly 18 rows:

```
.  sky          #  ground        =  brick       S  stone
P  start        *  star          1-9  Numbling  D  door
```

Characters and the door stand on the tile below them. This is a fun one to design together!

## Project layout

```
src/
  main.ts               Phaser game config
  config.ts             tuning: speeds, jump height, colours
  types.ts
  scenes/
    BootScene.ts        generates textures, then shows the title
    TitleScene.ts       join screen (press a button to join, Y for hero/buddy)
    GameScene.ts        the level: camera, splitting, stars, door, pause, win
  entities/
    Hero.ts             platforming player (coyote time, jump buffer, variable jump)
    Buddy.ts            toddler-friendly floating star
    Numbling.ts         number creature that walks and turns at ledges
  systems/
    input.ts            gamepads + keyboard as uniform "devices"
    textures.ts         all placeholder art, drawn with Canvas 2D
    sfx.ts              synthesised sound effects (Web Audio)
    speech.ts           numbers read aloud (speechSynthesis)
    scores.ts           high scores behind an async ScoreStore interface (localStorage for now)
    background.ts       sky, parallax hills, clouds
  level/levels.ts       level maps
```

## Roadmap

- [ ] More levels (adding with Numblings up to 10, a "make 10" door, a snow world…)
- [ ] Google TV / Android TV app: wrap this same build with Capacitor (an Android WebView app with
      TV launcher support), then sideload it with `adb`. Already designed for TV: 16:9, controller-only menus.
- [ ] Player profiles (pick who's playing, each with an avatar)
- [ ] Cloud high scores and profiles: swap `LocalScoreStore` for a Supabase/Firebase-backed `ScoreStore`
- [ ] Touch controls for playing on a phone without a controller
- [ ] Real artwork, music and recorded voice lines (could be the kids' own voices!)
- [ ] Offline support (service worker)

## Characters & IP

All characters (the star-cap heroes, the Numblings and the star Buddy) are original designs,
so the game can be shared publicly later without problems.
