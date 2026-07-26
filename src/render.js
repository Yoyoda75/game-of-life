"use strict";

// Owns the canvas + 2d context. No imports. Stateless re appearance —
// every draw() call reads theme/style/color/grid from the bundle it's
// given. The only state render keeps between frames is the trail fade map,
// advanced once per generation via recordStep(), not once per frame.

function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function themeFor(t) {
  if (t === 'midnight') return { bg: '#0b0b0f', minor: 'rgba(235,235,245,0.06)', major: 'rgba(235,235,245,0.16)', axis: 'rgba(235,235,245,0.30)' };
  if (t === 'graphite') return { bg: '#1c1c1e', minor: 'rgba(235,235,245,0.05)', major: 'rgba(235,235,245,0.14)', axis: 'rgba(235,235,245,0.26)' };
  return { bg: '#ffffff', minor: 'rgba(60,60,67,0.06)', major: 'rgba(60,60,67,0.16)', axis: 'rgba(60,60,67,0.28)' };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paintCell(ctx, px, py, sz, style) {
  if (style === 'dot') {
    const r = sz / 2;
    ctx.beginPath();
    ctx.arc(px + r, py + r, Math.max(1, r), 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'inset') {
    const r = Math.min(4, sz * 0.26);
    if (r > 1) {
      roundRect(ctx, px, py, sz, sz, r);
      ctx.fill();
    } else {
      ctx.fillRect(px, py, sz, sz);
    }
  } else {
    ctx.fillRect(px, py, sz, sz);
  }
}

function autoColor(themeBg) {
  const [br, bg, bb] = hexToRgb(themeBg);
  return '#' + [255 - br, 255 - bg, 255 - bb].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function createRender(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  let trail = new Map();

  return {
    resize(nw, nh, ndpr) {
      w = nw;
      h = nh;
      dpr = ndpr;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    },

    themeBg(theme) {
      return themeFor(theme).bg;
    },

    cellColor(theme, custom) {
      return custom || autoColor(themeFor(theme).bg);
    },

    recordStep(died) {
      for (const [x, col] of trail) {
        for (const [y, a] of col) {
          const v = a - 0.16;
          if (v <= 0) col.delete(y);
          else col.set(y, v);
        }
        if (col.size === 0) trail.delete(x);
      }
      for (const [x, y] of died) {
        let col = trail.get(x);
        if (!col) { col = new Map(); trail.set(x, col); }
        col.set(y, 1);
      }
    },

    clearTrails() {
      trail.clear();
    },

    draw({ life, camera, hover, pattern, appearance }) {
      if (!ctx || !w || !h) return;
      const s = camera.scale, ox = camera.ox, oy = camera.oy;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const th = themeFor(appearance.theme);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = th.bg;
      ctx.fillRect(0, 0, w, h);

      const { x0, y0, x1, y1 } = camera.visibleRegion();

      if (appearance.showGrid && s > 4) {
        ctx.lineWidth = 1;
        for (let x = x0; x <= x1 + 1; x++) {
          const sx = Math.round(ox + x * s) + 0.5;
          ctx.strokeStyle = x % 10 === 0 ? th.major : th.minor;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, h);
          ctx.stroke();
        }
        for (let y = y0; y <= y1 + 1; y++) {
          const sy = Math.round(oy + y * s) + 0.5;
          ctx.strokeStyle = y % 10 === 0 ? th.major : th.minor;
          ctx.beginPath();
          ctx.moveTo(0, sy);
          ctx.lineTo(w, sy);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = th.axis;
      ctx.lineWidth = 1;
      const oX = Math.round(ox) + 0.5, oY = Math.round(oy) + 0.5;
      if (oX > -20 && oX < w + 20 && oY > -20 && oY < h + 20) {
        ctx.beginPath();
        ctx.moveTo(oX - 6, oY);
        ctx.lineTo(oX + 6, oY);
        ctx.moveTo(oX, oY - 6);
        ctx.lineTo(oX, oY + 6);
        ctx.stroke();
      }

      const gap = s >= 9 ? 1 : 0;
      const style = appearance.style;
      const sz = Math.max(1, Math.ceil(s) - gap);
      const activeColor = appearance.cellColor || autoColor(th.bg);
      const [cr, cg, cb] = hexToRgb(activeColor);

      if (trail.size) {
        for (const [x, col] of trail) {
          if (x < x0 - 1 || x > x1 + 1) continue;
          for (const [y, a] of col) {
            if (y < y0 - 1 || y > y1 + 1) continue;
            ctx.fillStyle = 'rgba(' + cr + ',' + cg + ',' + cb + ',' + a * 0.5 + ')';
            paintCell(ctx, Math.round(ox + x * s), Math.round(oy + y * s), sz, style);
          }
        }
      }

      ctx.fillStyle = activeColor;
      life.forEach((x, y) => {
        if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) return;
        paintCell(ctx, Math.round(ox + x * s), Math.round(oy + y * s), sz, style);
      });

      if (pattern && hover) {
        ctx.fillStyle = activeColor;
        ctx.globalAlpha = 0.32;
        for (const [dx, dy] of pattern.cells) {
          const x = hover.x + dx, y = hover.y + dy;
          paintCell(ctx, Math.round(ox + x * s), Math.round(oy + y * s), sz, style);
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },
  };
}
