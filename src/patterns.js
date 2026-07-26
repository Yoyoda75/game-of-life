"use strict";

// Pure RLE parsing + built-in pattern library. No imports.
// parse() returns raw decoded cells, uncentred. Centring is a separate
// step (centre()) the caller applies at placement time.

const RAW = {
  block: '2o$2o!',
  beehive: 'b2o$o2bo$b2o!',
  loaf: 'b2ob$o2bo$bobo$2bo!',
  blinker: '3o!',
  toad: 'b3o$3ob!',
  beacon: '2o2b$2o2b$2b2o$2b2o!',
  pulsar: '2b3o3b3o2b$13b$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b$13b$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo$13b$2b3o3b3o2b!',
  glider: 'bo$2bo$3o!',
  lwss: 'bo2bo$o4b$o3bo$4o!',
  gun: '24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!',
};

export const KEYS = Object.keys(RAW);

function bounds(rawCells) {
  let maxX = 0, maxY = 0;
  for (const [x, y] of rawCells) {
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { maxX, maxY };
}

export function centre(rawCells) {
  const { maxX, maxY } = bounds(rawCells);
  const cx = Math.floor(maxX / 2), cy = Math.floor(maxY / 2);
  const cells = rawCells.map(([x, y]) => [x - cx, y - cy]);
  return { cells, width: maxX + 1, height: maxY + 1 };
}

export function parse(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  let body = '';
  for (const line of lines) {
    if (/^\s*x\s*=/i.test(line)) continue;
    body += line.trim();
  }
  if (!body) throw new Error('No pattern data found.');

  const rawCells = [];
  let x = 0, y = 0, count = '';
  for (const ch of body) {
    if (ch >= '0' && ch <= '9') {
      count += ch;
      continue;
    }
    const n = count ? parseInt(count, 10) : 1;
    count = '';
    if (ch === 'b' || ch === '.') x += n;
    else if (ch === 'o' || ch === '*') {
      for (let i = 0; i < n; i++) rawCells.push([x++, y]);
    } else if (ch === '$') {
      y += n;
      x = 0;
    } else if (ch === '!') break;
    else if (/\s/.test(ch)) continue;
    else throw new Error('Unexpected character: "' + ch + '"');
  }
  if (!rawCells.length) throw new Error('Pattern is empty.');
  const { maxX, maxY } = bounds(rawCells);
  return { cells: rawCells, width: maxX + 1, height: maxY + 1 };
}

export function pattern(key) {
  if (!RAW[key]) return null;
  return parse(RAW[key]);
}
