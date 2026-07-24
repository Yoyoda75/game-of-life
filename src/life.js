"use strict";

// Pure Conway mechanics. No imports, no DOM, no rendering.
// Cells are stored internally as "x,y" string keys in a Set — an
// implementation detail that never leaks past this module's public surface.

export const CONWAY = { birth: [3], survival: [2, 3] };

function key(x, y) {
  return x + ',' + y;
}

function parseKey(k) {
  const i = k.indexOf(',');
  return [+k.slice(0, i), +k.slice(i + 1)];
}

export function createLife(rule = CONWAY) {
  let cells = new Set();
  let generation = 0;
  let currentRule = { birth: rule.birth.slice(), survival: rule.survival.slice() };

  return {
    get rule() {
      return currentRule;
    },
    set rule(r) {
      currentRule = { birth: r.birth.slice(), survival: r.survival.slice() };
    },
    get generation() {
      return generation;
    },
    get population() {
      return cells.size;
    },

    step() {
      const counts = new Map();
      for (const k of cells) {
        const [x, y] = parseKey(k);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            if (!dx && !dy) continue;
            const nk = key(x + dx, y + dy);
            counts.set(nk, (counts.get(nk) || 0) + 1);
          }
        }
      }
      const next = new Set();
      for (const [k, n] of counts) {
        if (currentRule.birth.includes(n) || (currentRule.survival.includes(n) && cells.has(k))) {
          next.add(k);
        }
      }
      const died = [];
      for (const k of cells) {
        if (!next.has(k)) died.push(parseKey(k));
      }
      cells = next;
      generation++;
      return { died };
    },

    has(x, y) {
      return cells.has(key(x, y));
    },
    set(x, y) {
      cells.add(key(x, y));
    },
    remove(x, y) {
      cells.delete(key(x, y));
    },

    stamp(patCells, x, y) {
      for (const [dx, dy] of patCells) cells.add(key(x + dx, y + dy));
    },

    randomize(region, density, rng = Math.random) {
      const next = new Set();
      for (let x = region.x0; x <= region.x1; x++) {
        for (let y = region.y0; y <= region.y1; y++) {
          if (rng() < density) next.add(key(x, y));
        }
      }
      cells = next;
      generation = 0;
    },

    clear() {
      cells = new Set();
      generation = 0;
    },

    forEach(cb) {
      for (const k of cells) {
        const i = k.indexOf(',');
        cb(+k.slice(0, i), +k.slice(i + 1));
      }
    },

    bounds() {
      if (cells.size === 0) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const k of cells) {
        const [x, y] = parseKey(k);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      return { minX, minY, maxX, maxY };
    },

    snapshot() {
      return { cells: new Set(cells), generation };
    },

    restore(snap) {
      cells = new Set(snap.cells);
      generation = snap.generation;
    },
  };
}
