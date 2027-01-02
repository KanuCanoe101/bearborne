# Web reference screenshots

These 480x272 PNG files are captured from the real browser renderer by
`tools/unity-shot-capture.js`. They are the reference for the Unity screenshot
comparison in `tools/unity-shot-compare.js`.

## Regenerate references

```sh
bun tools/unity-shot-capture.js
# or one screen:
bun tools/unity-shot-capture.js --only title,options-before
```

The capture tool uses Bun's local static server and a headless Chromium browser
(Edge on Windows, Chrome/Chromium elsewhere, or set `BROWSER_PATH`). It loads
`tools/unity-shot-harness.html`, builds the real browser `Game` with an
in-memory save store, jumps to each screen with the flow debug helpers, fixes
the menu clock and captures the 480x272 canvas. Data comes directly from the
current web `data/` and `src/` files.

## Compare Unity screenshots

Generate screenshots with the built Unity playtest, then run:

```sh
bun tools/unity-shot-compare.js --unity /path/to/playtest/shots
```

Useful options: `--only 01-title,02-options-before`, `--allow-missing`,
`--json`. The manifest `tools/unity-shot-manifest.json` maps Unity shot names
to reference names and sets a per-image difference limit. The comparator decodes
PNG files with built-in zlib only, reports per-image difference, and exits
non-zero when a pair is missing or over its limit.

## Covered screens

Title (empty and with a save), new/load/save file lists, fresh and loaded stage
select, Options (first row, scale row, changed values), How To Play pages 1-3,
Intro slides 1 and 3, Ending slides 1-3, and Credits.

Pause map, game over, and stage clear are not captured yet. They need live stage
state, so add them to the manifest and harness only when that state can be set
deterministically.
