# Mario Numberblocks

A side-scrolling platformer for little ones, rebuilt for the web from the family's Unity version.
Play as **Mario** (mushrooms, fire flowers, stars, keys and springs) or as a **Numberblock**
who grows and shrinks (+1, +2, ×2, −1, ÷2) to open number gates, build number bridges and
balance scales. Sums are shown on screen and counted out loud with chimes: "3… 4… FOUR!".

There is also **2 Players**: Mario and a Numberblock play the same level together on one screen.
The Numberblock solves the number puzzles for both, and anyone who falls behind or drops into a
pit floats back to their partner in a bubble.

Built with [Phaser 4](https://phaser.io) + TypeScript + Vite and runs in any modern browser
(Mac, iPad, phone). All art, music and sound are generated in code, so there are no asset files.

## Playing

Pick a hero, then a level (all 5 are always open) and a difficulty, then **Play!**

| Action | Keyboard | Controller (Xbox / PlayStation) | Touch |
|---|---|---|---|
| Move | ← → or A D | Stick or D-pad | ◀ ▶ |
| Jump / swim | Space, W or ↑ | A / ✕ | JUMP |
| Fireball | F, X or Left Shift | B or X / ○ or □ | FIRE |
| Lie flat (Numberblock) | ↓ or S | Down | ▼ |
| Pause | P or Esc | Start / Options | II |
| Difficulty (level screen) | 1 / 2 / 3 or Tab | LB / RB | tap a chip |

**2 Players on one keyboard:** Mario uses W A S D + F, the Numberblock uses the arrows + Enter.
With controllers, each player presses A on their own controller on the "Who plays who?" screen.

Touch buttons appear automatically after you touch the screen and hide when a key is pressed;
the pause menu can force them on or off. The speaker icon (top right) mutes everything.

**Sound on iPad/iPhone:** Safari only turns sound on after a tap, so tap the screen once.

### Difficulty

| | Easy | Medium | Hard |
|---|---|---|---|
| Enemies | slow | normal | fast |
| Clock | 400 s | 300 s | 200 s |
| Falling in a pit | bubble back (2nd time: carried across) | back to checkpoint | back to checkpoint |
| Walker hit (Numberblock) | −1 | −1 | −2 |
| Any hit (Mario) | lose one power level | lose one power level | straight back to small |
| Score multiplier | ×1 | ×1.5 | ×2 |

### Levels

1. **Green Hills**: blocks, mushrooms, number pads and the first gates
2. **Sunset Hills**: moving lifts
3. **Number Castle**: lava, torches and gates for 3, 6, 5 and 10
4. **Sky Islands**: number bridges (7 and 8) over the clouds
5. **Coral Reef**: swimming, crabs, urchins and balancing scales

Each level has two stars: one for finishing as Mario (cap) and one as a Numberblock (block).
The top 3 scores are kept per level and difficulty.

## Running it

```bash
npm install
npm run dev        # http://localhost:5173, also reachable from other devices on your Wi-Fi
```

In development builds the browser console has `__mn` for testing:
`__mn.warp(col)`, `__mn.setNumber(n)`, `__mn.setPower('fire')`, `__mn.state()`.

**Play on the iPad from your Mac:** run `npm run dev`, then open the "Network" URL it prints
(for example `http://192.168.1.20:5173`) in Safari on the iPad. Use Share → **Add to Home Screen**
for a full-screen app icon.

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Deploying (GitHub Pages)

`.github/workflows/deploy.yml` builds and publishes the game on every push to `main`.

## Project layout

```
src/
  main.ts               Phaser setup and scene list
  config.ts             all tuning: physics, difficulty table, scores, colours
  scenes/
    BootScene.ts        draws all the art, waits for the font
    MenuScene.ts        hero choice, 2-player join, level + difficulty, how to play
    GameScene.ts        the level: rules, puzzles, camera, timer, finish
    HudScene.ts         top bar, messages, count-ups, pause menu, end card
    OverlayScene.ts     mute button, pause button, touch buttons
  game/
    Hero.ts             Mario and the Numberblock (movement, power-ups, shapes)
    entities.ts         enemies, blocks, coins, power-ups, fireballs
    puzzles.ts          pads, springs, gates, keys, bridges, scales, lifts, flagpole, castle
    background.ts       parallax backdrops and decorations
  heroes/numberLayout.ts  how 1-10 blocks are arranged (standing and lying flat)
  level/
    builder.ts          small API for writing levels
    levels.ts           the 5 levels
  world/physics.ts      tile + moving-platform collision
  art/                  pixel art drawn in code
  systems/
    input.ts            keyboard halves, controllers and touch as "devices"
    audio.ts            synthesised sound effects and music
    save.ts             stars, high scores and settings (localStorage)
```

## Roadmap

- [ ] Teamwork Meadow: co-op team-up puzzles (Mario carries a block, Numberblocks combine)
- [ ] Google TV app: wrap this build with Capacitor (an Android WebView app with TV launcher support)
- [ ] Player profiles and cloud high scores
- [ ] Recorded voice lines (could be the kids' own voices!)
- [ ] Offline support (service worker)

## Characters & IP

Mario belongs to Nintendo and Numberblocks to Blue Zoo / Alphablocks Ltd. This is a private,
non-commercial family project; the art is drawn from scratch in code.
