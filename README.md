# Game of Life

A browser Conway's Game of Life. Single page, no build step.

## Architecture

Six ES modules in `src/`, split into two buckets.

Pure mechanics — no DOM, headless-testable:
- `life.js` — the grid and the step rule. Owns cells, generation, population.
- `patterns.js` — RLE parsing and the built-in pattern library.

UI:
- `camera.js` — pan/zoom/fit math and screen-to-cell conversion.
- `render.js` — owns the canvas, paints one frame from whatever state it's given.
- `input.js` — pointer and keyboard handling; drives life/camera directly.
- `app.js` — the only module that imports the other five. Owns app state, the run loop, undo, and all DOM wiring.

## Run in dev mode

ES modules don't load over `file://`, so serve the repo root over HTTP:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/. Any static file server works — this isn't Python-specific.

## Deploy

GitHub Pages serves the files as-is over HTTPS. No build, no config — the imports are relative, so pushing to the Pages branch/folder is enough.

## Controls

- Add / Erase / Pan tools, drag to draw or pan
- Space — play/pause
- S — step one generation
- R — random fill
- C — clear
- G — toggle grid
- Ctrl/Cmd+Z — undo
- Wheel / pinch — zoom
