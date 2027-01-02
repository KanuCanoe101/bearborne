# Bearborne: Lightning Quest

A 16-bit bear action platformer that runs in your browser.

**Play now: https://kanucanoe101.github.io/bearborne/**

## Downloads

Download the latest Windows zip from GitHub Releases: [Bearborne-Windows-x64.zip](https://github.com/KanuCanoe101/bearborne/releases/latest/download/Bearborne-Windows-x64.zip). Unzip it and run `BearborneSlice.exe`.

This repository holds the game itself: `index.html`, `styles.css`, `src/`, `data/` and `assets/`. GitHub Pages serves these files directly, so there is no build step for the site. To update the game, change the files and push to `main`; GitHub Pages rebuilds the site by itself in about a minute.

- Four bears with their own shot and shield: Kanu (lightning), Cinder (fire), Lumi (ice) and Posey (plants)
- Three worlds of four levels each (Lumi's World, Cinder's World, Posey's World) and the final boss, Rift Warden
- Every level is a maze of screen-sized rooms. Each room change fades to black, cuts to the next room, and fades back in
- Roll under low gaps, climb ladders, charge shots, and use the right power on barriers, vines, ice and more
- Three save files. Saves keep cleared levels, beaten bosses, freed sisters, rainbow gems and settings
- Options: music volume, sound volume, pixel scale, and a maze map that shows visited rooms on the pause screen with room-name captions
- A wrong-power cue tells you when a barrier needs a different power
- HOW TO PLAY on the title menu shows the controls (keyboard and gamepad), the four bear powers, and tips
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

Gamepad (standard layout): the D-pad or left stick moves. A jumps and confirms. X shoots (hold to charge). B rolls and goes back. Y uses the shield. LB rolls, RB uses the shield, and LT/RT shoot. Back opens options. Start pauses and switches bear. The D-pad moves in menus.

On the title menu, HOW TO PLAY opens the help screen: A/D turns the pages, J goes on, and K goes back.

## Files

- `index.html`, `styles.css`: the page
- `src/`: the game code
- `data/`: level, room, enemy, menu, save and sound data
- `assets/`: bear sprite sheets, music tracks and sound effect files
- `server.js`: tiny local server for play without GitHub Pages
- `tools/`: room builders, room checks, and the music and sound builders

## Run locally

```sh
bun server.js
```

Then open http://127.0.0.1:4173. You can also open `index.html` through any static web server.

## Checks and tools

- `bun tools/check-rooms.js`: checks room data, doorways and room fades for every level. Add a level id (for example `bun tools/check-rooms.js w1-2`) to check one level
- `bun tools/build-world1-rooms.js`, `build-world2-rooms.js`, `build-world3-rooms.js`, `build-final-rooms.js`, `build-test-level-rooms.js`: rebuild the level JSON from the room builders
- `bun tools/build-final-boss.js`: rebuild the final boss data
- `bun tools/build-sfx.js`, `bun tools/build-music.js`: rebuild the sound effect and music files from the recipes

## Checks on every push

`.github/workflows/checks.yml` runs on each push and pull request. It runs `bun tools/check-rooms.js`, rebuilds every level, boss, sound and music file from the builders, fails if the rebuilt files differ from the committed files, and test-builds `src/main.js` for the browser.

## Publish checklist

GitHub Pages serves `main` directly. After you push, GitHub rebuilds the site in about a minute.

1. Run `bun tools/check-rooms.js`. All levels must pass.
2. Run the builders and check `git status`. If a file changed, commit it.
3. Open https://kanucanoe101.github.io/bearborne/ and check the title screen and the browser console.
4. If a stage, boss or sound changed, play that part once.
