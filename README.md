# Bearborne: Lightning Quest

A 16-bit bear action platformer that runs in your browser.

**Play now: https://kanucanoe101.github.io/bearborne/**

This repository holds the game itself: `index.html`, `styles.css`, `src/`, `data/` and `assets/`. GitHub Pages serves these files directly, so there is no build step for the site. To update the game, change the files and push to `main`; GitHub Pages rebuilds the site by itself in about a minute.

- Four bears with their own shot and shield: Kanu (lightning), Cinder (fire), Lumi (ice) and Posey (plants)
- Three worlds of four levels each (Lumi's World, Cinder's World, Posey's World), the Dunes Dojo test stage, and the final boss, Rift Warden
- Every level is a maze of screen-sized rooms. Each room change fades to black, cuts to the next room, and fades back in
- Roll under low gaps, climb ladders, charge shots, and use the right power on barriers, vines, ice and more
- Three save files. Saves keep cleared levels, beaten bosses, freed sisters, rainbow gems and settings
- Options: music volume, sound volume, pixel scale, and a maze map that shows visited rooms on the pause screen with room-name captions
- A wrong-power cue tells you when a barrier needs a different power
- Music and sound effects for every screen, stage, boss, enemy, action and menu

## Controls

- W/A/S/D: move, climb ladders. S + Space drops through one-way platforms. W at the stone door enters the boss room
- Space: jump
- J: shoot (tap to fire, hold and release to charge). W+J shoots up; W+A/D+J shoots diagonal up
- K: roll under 1-tile-high gaps. Space during a roll jumps and keeps the low body
- L: active bear's shield. It blocks enemy shots and applies its power to touching enemies and barriers
- I: pause and switch bear. On stage select: save files
- O: options from stage select
- H: show hitboxes
- R: reset the stage
- In menus: W/S moves, A/D changes a value, J/Space/Enter confirms, K/Escape goes back

## Files

- `index.html`, `styles.css`: the page
- `src/`: the game code
- `data/`: level, room, enemy, menu, save and sound data
- `assets/`: bear sprite sheets, music tracks and sound effect files
- `server.js`: tiny local server for play without GitHub Pages
- `tools/`: room builders, room checks, and the music and sound builders
- `prompts/`, `Reference Maps/`, `PASTE_GUIDE.txt`, `game_prompt_master.txt`: design notes and reference material used to build the game

## Run locally

```sh
bun server.js
```

Then open http://127.0.0.1:4173. You can also open `index.html` through any static web server.

## Checks and tools

- `bun tools/check-rooms.js`: checks room data, doorways and room fades for every level. Add a level id (for example `bun tools/check-rooms.js w1-2`) to check one level
- `bun tools/build-world1-rooms.js`, `build-world2-rooms.js`, `build-world3-rooms.js`, `build-final-rooms.js`, `build-test-level-rooms.js`: rebuild the level JSON from the room builders
- `bun tools/build-sfx.js`, `bun tools/build-music.js`: rebuild the sound effect and music files from the recipes
