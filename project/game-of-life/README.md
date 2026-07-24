# Game of Life

An infinite-canvas implementation of Conway's Game of Life, styled with the
**Modernist** design system (flat, Archivo, red-on-paper, hard 2px rules).

## Run it

Open `Game of Life.dc.html` in a browser. No build step, no server, no
dependencies to install — it runs straight from the file.

> If your browser blocks the local stylesheet/runtime over the `file://`
> protocol, serve the folder instead:
> ```
> cd game-of-life
> python3 -m http.server 8000
> # then open http://localhost:8000/Game%20of%20Life.dc.html
> ```

## Features

- **Infinite canvas** — wheel / pinch to zoom, drag (Pan tool or two fingers)
  to move. Live cells continue off-screen without bound.
- **Brush** — *Add* paints live cells, *Subtract* erases. Drag to draw.
- **Patterns** — dropdown of still lifes, oscillators, spaceships and the
  Gosper glider gun. Pick one, then click the canvas to stamp it.
- **Custom RLE** — paste any [RLE](https://conwaylife.com/wiki/Run_Length_Encoded)
  pattern and load it as a stampable shape.
- **Transport** — Play / Pause, single Step, speed slider (1–40 gen/s),
  Random fill, Clear, grid toggle, toggleable state readout
  (generation, population, zoom, cursor).
- **Keyboard** — `Space` play/pause · `S` step · `G` grid · `R` random ·
  `C` clear · `Esc` cancel stamp.
- **Mobile** — responsive; the pattern panel slides in from the left.

## Files

| File | What it is |
| --- | --- |
| `Game of Life.dc.html` | The whole app — a single **Design Component**. Template (markup) + logic class (simulation engine, camera, input handling). |
| `support.js` | Design Component runtime. Do not edit. |
| `_ds/modernist-.../styles.css` | Modernist design-system tokens & component classes. The app takes every color, font and spacing value from here. |

## How it's built

A Design Component (`.dc.html`): the `<x-dc>` template holds all UI markup with
inline styles, and the `class Component extends DCLogic` block holds the logic.

Key pieces of the logic class:

- **State** — `this.cells` is a `Set` of `"x,y"` string keys (the only source of
  truth for the board). `this.cam = { ox, oy, scale }` is the camera:
  `screenX = ox + worldX * scale`.
- **Simulation** — `stepOnce()` tallies live-neighbour counts in a `Map`, then
  applies Conway's B3/S23 rule to build the next `Set`.
- **Rendering** — a `requestAnimationFrame` loop draws the grid + cells to a
  `<canvas>` each frame and advances the sim on a time accumulator keyed to the
  speed slider. React state is only used for infrequent UI (tool, toggles);
  the HUD numbers are written to the DOM directly to avoid re-render churn.
- **Input** — pointer events handle brush painting (Bresenham line fill),
  panning, and multi-touch pinch-zoom; the wheel zooms toward the cursor.
- **RLE** — `parseRLE()` decodes Run-Length-Encoded pattern text into cell
  coordinates; the same parser feeds both the built-in library and custom input.

## Editing in Claude Code

The design lives entirely in `Game of Life.dc.html`. Ask Claude to change the
template markup or the logic class directly. To restyle, edit the tokens at the
top of `styles.css` — every value in the app resolves from those CSS variables.
