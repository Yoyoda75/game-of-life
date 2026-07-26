"use strict";

// Pure viewport math: pan/zoom/fit and screen<->cell conversion. No imports.

const BASE_SCALE = 18;

export function createCamera() {
  let ox = 0, oy = 0, scale = BASE_SCALE;
  let vw = 0, vh = 0;

  const camera = {
    get baseScale() {
      return BASE_SCALE;
    },
    get scale() {
      return scale;
    },
    get ox() {
      return ox;
    },
    get oy() {
      return oy;
    },

    resize(w, h) {
      vw = w;
      vh = h;
    },

    screenToCell(sx, sy) {
      return {
        x: Math.floor((sx - ox) / scale),
        y: Math.floor((sy - oy) / scale),
      };
    },

    zoomAt(sx, sy, factor) {
      const old = scale;
      const ns = Math.max(2, Math.min(64, old * factor));
      const k = ns / old;
      ox = sx - (sx - ox) * k;
      oy = sy - (sy - oy) * k;
      scale = ns;
    },

    zoomIn() {
      if (!vw && !vh) return;
      camera.zoomAt(vw / 2, vh / 2, 1.3);
    },

    zoomOut() {
      if (!vw && !vh) return;
      camera.zoomAt(vw / 2, vh / 2, 0.77);
    },

    panBy(dx, dy) {
      ox += dx;
      oy += dy;
    },

    fit(bounds) {
      if (!vw && !vh) return;
      if (!bounds) {
        scale = BASE_SCALE;
        ox = vw / 2;
        oy = vh / 2;
        return;
      }
      const { minX, minY, maxX, maxY } = bounds;
      const pad = 4;
      const cw = maxX - minX + 1 + pad * 2, ch = maxY - minY + 1 + pad * 2;
      scale = Math.max(3, Math.min(40, Math.min(vw / cw, vh / ch)));
      const midX = (minX + maxX + 1) / 2, midY = (minY + maxY + 1) / 2;
      ox = vw / 2 - midX * scale;
      oy = vh / 2 - midY * scale;
    },

    visibleRegion() {
      return {
        x0: Math.floor((0 - ox) / scale),
        y0: Math.floor((0 - oy) / scale),
        x1: Math.ceil((vw - ox) / scale),
        y1: Math.ceil((vh - oy) / scale),
      };
    },
  };

  return camera;
}
