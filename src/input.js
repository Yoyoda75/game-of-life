"use strict";

// Pointer + keyboard handling. No imports — drives life/camera by reference.
// Thin seam: gestures change the world directly (draw, stamp, pan, zoom).
// App-level actions (play/step/clear/random/undo) go through commands.*.

export function createInput(canvas, { life, camera, checkpoint, commands, onChange }) {
  let tool = 'add';
  let pattern = null;
  let hoverCell = null;
  let pointers = new Map();
  let dragging = null;
  let lastPt = null;
  let painting = false;
  let lastCell = null;
  let pinch = null;
  const space = false;

  function eventCell(e) {
    const r = canvas.getBoundingClientRect();
    return camera.screenToCell(e.clientX - r.left, e.clientY - r.top);
  }

  function applyCursor() {
    canvas.style.cursor = tool === 'pan' ? 'grab' : tool === 'stamp' ? 'copy' : 'crosshair';
  }

  function lineCells(a, b) {
    if (!a) return [b];
    const out = [];
    let x0 = a.x, y0 = a.y;
    const x1 = b.x, y1 = b.y;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      out.push({ x: x0, y: y0 });
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return out;
  }

  function applyBrush(cell) {
    if (tool === 'erase') life.remove(cell.x, cell.y);
    else life.set(cell.x, cell.y);
  }

  function handlePinch() {
    const pts = [...pointers.values()];
    const p1 = pts[0], p2 = pts[1];
    const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    const r = canvas.getBoundingClientRect();
    const m = { x: (p1.x + p2.x) / 2 - r.left, y: (p1.y + p2.y) / 2 - r.top };
    if (pinch) {
      camera.zoomAt(m.x, m.y, dist / pinch.dist);
      camera.panBy(m.x - pinch.m.x, m.y - pinch.m.y);
    }
    pinch = { dist, m };
  }

  function onPointerDown(e) {
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      painting = false;
      dragging = null;
      pinch = null;
      return;
    }
    if (tool === 'pan' || space || e.button === 1 || e.button === 2) {
      dragging = 'pan';
      lastPt = { x: e.clientX, y: e.clientY };
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (tool === 'stamp') {
      if (pattern) {
        const c = eventCell(e);
        checkpoint();
        life.stamp(pattern.cells, c.x, c.y);
      }
      return;
    }
    checkpoint();
    painting = true;
    const c = eventCell(e);
    applyBrush(c);
    lastCell = c;
  }

  function onPointerMove(e) {
    const r = canvas.getBoundingClientRect();
    hoverCell = camera.screenToCell(e.clientX - r.left, e.clientY - r.top);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      handlePinch();
      return;
    }
    if (dragging === 'pan') {
      camera.panBy(e.clientX - lastPt.x, e.clientY - lastPt.y);
      lastPt = { x: e.clientX, y: e.clientY };
      return;
    }
    if (painting) {
      const c = eventCell(e);
      for (const cell of lineCells(lastCell, c)) applyBrush(cell);
      lastCell = c;
    }
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      dragging = null;
      painting = false;
      lastCell = null;
      applyCursor();
    }
  }

  function onPointerLeave() {
    hoverCell = null;
  }

  function onWheel(e) {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    camera.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.pow(1.0018, -e.deltaY));
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onKeyDown(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'input' || tag === 'select') return;
    if (e.code === 'Space') {
      e.preventDefault();
      commands.play();
    } else if (e.key === 's' || e.key === 'S') {
      commands.step();
    } else if (e.key === 'g' || e.key === 'G') {
      commands.toggleGrid();
    } else if (e.key === 'r' || e.key === 'R') {
      commands.random();
    } else if (e.key === 'c' || e.key === 'C') {
      commands.clear();
    } else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      commands.undo();
    } else if (e.key === 'Escape') {
      tool = 'add';
      pattern = null;
      applyCursor();
      onChange();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);

  applyCursor();

  return {
    setTool(t) {
      tool = t;
      pattern = null;
      applyCursor();
      onChange();
    },
    setPattern(p) {
      pattern = p;
      tool = p ? 'stamp' : 'add';
      applyCursor();
      onChange();
    },
    get tool() {
      return tool;
    },
    get pattern() {
      return pattern;
    },
    get hoverCell() {
      return hoverCell;
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
