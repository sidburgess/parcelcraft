// =========================================================================
// PARCELCRAFT v5.0.0 — MODULAR 3D HUD OVERLAYS & LABEL DECLUTTERING
// Extracted from parcelcraft_ux_controller.js for cleaner maintainability.
// =========================================================================

(function () {
  "use strict";

  function _rectsOverlap(a, b, pad) {
    const p = Number(pad) || 0;
    return !(
      a.x + a.w + p < b.x ||
      a.x > b.x + b.w + p ||
      a.y + a.h + p < b.y ||
      a.y > b.y + b.h + p
    );
  }

  function placeNonOverlappingLabelRect(rx, ry, w, h, occupied, isSelected, viewH) {
    const occ = Array.isArray(occupied) ? occupied : [];
    const maxY = Math.max(48, (Number(viewH) || 720) - h - 42);
    const minY = 28;
    const base = { x: rx, y: ry, w, h };
    if (isSelected) {
      return { x: rx, y: Math.max(minY, Math.min(maxY, ry)), w, h, placed: true, nudged: false };
    }
    const hasHit = (cand) => occ.some((o) => _rectsOverlap(cand, o, 4));
    if (!hasHit(base)) {
      return { x: rx, y: ry, w, h, placed: true, nudged: false };
    }
    const offsets = [-(h + 6), (h + 6), -2 * (h + 6), 2 * (h + 6)];
    for (let i = 0; i < offsets.length; i++) {
      const ny = ry + offsets[i];
      if (ny < minY || ny > maxY) continue;
      const cand = { x: rx, y: ny, w, h };
      if (!hasHit(cand)) {
        return { x: rx, y: ny, w, h, placed: true, nudged: true };
      }
    }
    return { x: rx, y: ry, w, h, placed: false, nudged: false };
  }

  function drawPropertyBoundaryStakesHUD(ctx, projectPt2D, prof, W, H) {
    if (!ctx || typeof projectPt2D !== "function") return 0;
    const lw = Number((prof && prof.lotWidthFt) || 0);
    const ld = Number((prof && prof.lotDepthFt) || 0);
    if (lw < 10 || ld < 10) return 0;
    const hw = lw * 0.5;
    const hd = ld * 0.5;
    const corners = [
      { label: "NW", x: -hw, y: hd },
      { label: "NE", x: hw, y: hd },
      { label: "SE", x: hw, y: -hd },
      { label: "SW", x: -hw, y: -hd }
    ];
    const proj = corners.map((c) => {
      const p = projectPt2D(c.x, c.y, 0.25);
      return p ? { ...c, px: p.x, py: p.y } : null;
    });
    if (proj.every(Boolean)) {
      ctx.save();
      ctx.strokeStyle = "rgba(249, 115, 22, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      proj.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      let drawn = 0;
      proj.forEach((p) => {
        if (p.px < 16 || p.px > W - 16 || p.py < 16 || p.py > H - 16) return;
        ctx.fillStyle = "#f97316";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.px, p.py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(p.px + 6, p.py - 9, 22, 14);
        ctx.fillStyle = "#fdba74";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(p.label, p.px + 9, p.py - 2);
        drawn++;
      });
      ctx.restore();
      return drawn;
    }
    return 0;
  }

  const api = {
    placeNonOverlappingLabelRect,
    drawPropertyBoundaryStakesHUD
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pc3dOverlaysApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pc3dOverlaysApi = api;
  }
})();
