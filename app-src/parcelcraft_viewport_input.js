// ============================================================================
// Viewport Workplane Intersection, Grid Snap, Ortho Lock & Rubber-Band HUD
// ============================================================================
function getBuildWorldSnapPoint(sx, sy, shiftDown = false, zOverride = null, altDown = false) {
  const r = screenRay(sx, sy);
  let rawX = null, rawY = null, zVal = zOverride !== null ? zOverride : SCEN_STATE.workZ;
  if (Math.abs(r.dz) > 1e-4) {
    const t = (zVal - r.oz) / r.dz;
    if (t > 0 || cam.ortho) {
      rawX = r.ox + t * r.dx;
      rawY = r.oy + t * r.dy;
    }
  }
  if (rawX === null) {
    const gp = screenToGround(sx, sy);
    if (!gp) return null;
    rawX = gp.x; rawY = gp.y;
  }
  let w = -rawX, n = rawY;
  SCEN_STATE.magnetSnapActive = false;

  if (!altDown) {
    const candPts = [];
    const sc = getActiveScenario();
    if (sc && !sc.locked && Array.isArray(sc.elements)) {
      sc.elements.forEach(el => {
        if (drag && drag.kind === "scen_elem" && drag.elId === el.id) return;
        (el.pts || []).forEach(p => candPts.push(p));
      });
    }
    (SCEN_STATE.draftPts || []).forEach(p => candPts.push(p));
    let bestD = 1.5, bestPt = null;
    for (let i = 0; i < candPts.length; i++) {
      const cp = candPts[i];
      const d = Math.hypot(w - cp[0], n - cp[1]);
      if (d < bestD) { bestD = d; bestPt = cp; }
    }
    if (bestPt) {
      w = bestPt[0];
      n = bestPt[1];
      SCEN_STATE.magnetSnapActive = true;
    }
  }

  if (!SCEN_STATE.magnetSnapActive) {
    const step = SCEN_STATE.snapFt || 0.5;
    w = Math.round(w / step) * step;
    n = Math.round(n / step) * step;
  }
  SCEN_STATE.wallSnapInfo = null;
  const wallTools = ["device", "panel", "light", "opening", "plumb_fix", "hvac_unit"];
  if (SCEN_STATE.wallSnapEnabled !== false && wallTools.includes(SCEN_STATE.activeTool) && !altDown) {
    const activeSc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
    const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
    const ws = snapPointToNearestWallSurface([w, n, zVal], activeSc, structs, 2.0);
    if (ws.snapped) {
      w = ws.pt[0];
      n = ws.pt[1];
      SCEN_STATE.wallSnapInfo = ws;
      SCEN_STATE.magnetSnapActive = true;
    }
  }

  if ((SCEN_STATE.orthoLock || shiftDown) && SCEN_STATE.draftPts.length > 0 && !SCEN_STATE.magnetSnapActive) {
    const last = SCEN_STATE.draftPts[SCEN_STATE.draftPts.length - 1];
    const dw = w - last[0], dn = n - last[1];
    if (Math.abs(dw) >= Math.abs(dn)) n = last[1];
    else w = last[0];
  }
  return [Number(w.toFixed(2)), Number(n.toFixed(2)), Number(zVal.toFixed(2))];
}

function handleBuildModeCanvasClick(sx, sy, shiftDown, altDown = false) {
  if (isBaselineScenarioActive()) {
    setPlannerSubTab("build");
    return false;
  }
  const toolId = SCEN_STATE.activeTool;
  if (toolId === "demo") {
    const hit = pickAt(sx, sy);
    if (hit && hit.part && !String(hit.part.partId || "").startsWith("SCEN::")) {
      const sc = getActiveScenario();
      pushScenarioUndo();
      const idx = sc.demolishedIds.indexOf(hit.part.partId);
      if (idx === -1) sc.demolishedIds.push(hit.part.partId);
      else sc.demolishedIds.splice(idx, 1);
      saveScenariosToStorage();
      syncScenarioAfterMutation(false);
    }
    return true;
  }
  const pt = getBuildWorldSnapPoint(sx, sy, shiftDown, null, altDown);
  if (!pt) return true;
  const tool = getBuildToolInfo(toolId);
  if (tool.mode === "point1") {
    commitBuiltElement(toolId, [pt]);
    return true;
  }
  SCEN_STATE.draftPts.push(pt);
  if ((tool.mode === "line2" || tool.mode === "rect2" || tool.mode === "lineOrRect") && SCEN_STATE.draftPts.length >= 2) {
    commitBuiltElement(toolId, SCEN_STATE.draftPts.slice(0, 2));
    return true;
  }
  renderBuildToolsUI();
  requestRender();
  return true;
}

function getDraggableProposedElement(sx, sy, altKey) {
  if (typeof SCEN_STATE === "undefined" || isBaselineScenarioActive() || state.measureMode) return null;
  const allowSelectDrag = state.leftTab === "planner" && SCEN_STATE.activeTool === "select";
  const allowAltDrag = Boolean(altKey && SCEN_STATE.selectedElementId);
  if (!allowSelectDrag && !allowAltDrag) return null;
  const sc = getActiveScenario();
  if (!sc || !Array.isArray(sc.elements)) return null;
  if (allowAltDrag) {
    return sc.elements.find(el => el.id === SCEN_STATE.selectedElementId) || null;
  }
  const hit = pickAt(sx, sy);
  const partId = hit && hit.part ? String(hit.part.partId || "") : "";
  if (!partId.startsWith("SCEN::")) return null;
  const parts = partId.split("::");
  if (parts.length < 3 || parts[1] === "DEMO") return null;
  const elId = parts.slice(2).join("::");
  return sc.elements.find(el => el.id === elId) || null;
}

function drawBuildModeHUD(W, H, light) {
  if (typeof drag !== "undefined" && drag && drag.kind === "scen_elem" && drag.moved && typeof SCEN_STATE !== "undefined") {
    const sc = getActiveScenario();
    const el = sc && sc.elements ? sc.elements.find(x => x.id === drag.elId) : null;
    if (el && el.pts && el.pts.length) {
      let sw = 0, sn = 0;
      el.pts.forEach(p => { sw += p[0]; sn += p[1]; });
      const cw = sw / el.pts.length, cn = sn / el.pts.length;
      const pp = projectPt2D(-cw, cn, Number(el.z1 !== undefined ? el.z1 : el.z0 || 0) + 0.6);
      if (pp) {
        ctx.save();
        const signW = drag.curDw >= 0 ? "+" : "";
        const signN = drag.curDn >= 0 ? "+" : "";
        const lbl = `Move: ΔW ${signW}${drag.curDw.toFixed(1)}' · ΔN ${signN}${drag.curDn.toFixed(1)}'`;
        ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
        const tw = ctx.measureText(lbl).width + 12;
        ctx.fillStyle = "rgba(15,23,42,0.92)";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.4;
        ctx.fillRect(pp.x - tw * 0.5, pp.y - 22, tw, 18);
        ctx.strokeRect(pp.x - tw * 0.5, pp.y - 22, tw, 18);
        ctx.fillStyle = "#38bdf8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, pp.x, pp.y - 13);
        ctx.restore();
      }
    }
  }
  if (typeof drag !== "undefined" && drag && drag.kind === "scen_vertex" && drag.moved && typeof SCEN_STATE !== "undefined") {
    const sc = getActiveScenario();
    const el = sc && sc.elements ? sc.elements.find(x => x.id === drag.elId) : null;
    if (el && el.pts && el.pts[drag.vIdx]) {
      const vp = el.pts[drag.vIdx];
      const pp = projectPt2D(-vp[0], vp[1], vp[2] !== undefined ? vp[2] : el.z0);
      if (pp) {
        const etk = computeElementTakeoff(el);
        const lbl = `${etk.summary} · ~\$${etk.matCost}`;
        ctx.save();
        ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
        const tw = ctx.measureText(lbl).width + 12;
        ctx.fillStyle = "rgba(15,23,42,0.92)";
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 1.4;
        ctx.fillRect(pp.x - tw * 0.5, pp.y - 28, tw, 18);
        ctx.strokeRect(pp.x - tw * 0.5, pp.y - 28, tw, 18);
        ctx.fillStyle = "#22d3ee";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, pp.x, pp.y - 19);
        ctx.restore();
      }
    }
  }
  if (typeof SCEN_STATE !== "undefined" && !isBaselineScenarioActive() && SCEN_STATE.selectedElementId && (state.leftTab === "planner" || (typeof drag !== "undefined" && drag && drag.kind === "scen_vertex"))) {
    const sc = getActiveScenario();
    const selEl = sc && sc.elements ? sc.elements.find(x => x.id === SCEN_STATE.selectedElementId) : null;
    if (selEl && Array.isArray(selEl.pts) && selEl.pts.length >= 2) {
      ctx.save();
      selEl.pts.forEach((p, vi) => {
        const z = p[2] !== undefined ? p[2] : (selEl.z0 !== undefined ? selEl.z0 : 0.67);
        const pp = projectPt2D(-p[0], p[1], z);
        if (!pp) return;
        const isHot = typeof drag !== "undefined" && drag && drag.kind === "scen_vertex" && drag.vIdx === vi;
        vertexHandleRects.push({ elId: selEl.id, vIdx: vi, w: p[0], n: p[1], z, x: pp.x - 10, y: pp.y - 10, wBox: 20, hBox: 20 });
        ctx.fillStyle = isHot ? "#f59e0b" : "#06b6d4";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(`V${vi + 1}`, pp.x + 9, pp.y - 4);
      });
      ctx.restore();
    }
  }
  if (state.leftTab !== "planner" || SCEN_STATE.activeTool === "select") return;
  const tool = getBuildToolInfo(SCEN_STATE.activeTool);
  const col = tool.id === "demo" ? "#ef4444" : getScenarioHudColor(SCEN_STATE.buildMode);

  if (SCEN_STATE.hoverWorldPt && tool.id !== "demo") {
    const [w, n, z] = SCEN_STATE.hoverWorldPt;
    const p = projectPt2D(-w, n, z);
    if (p) {
      ctx.save();
      const isMag = Boolean(SCEN_STATE.magnetSnapActive);
      const hudCol = isMag ? "#10b981" : col;
      ctx.strokeStyle = hudCol;
      ctx.lineWidth = isMag ? 2.2 : 1.8;
      ctx.beginPath();
      if (isMag) {
        ctx.moveTo(p.x, p.y - 9); ctx.lineTo(p.x + 9, p.y); ctx.lineTo(p.x, p.y + 9); ctx.lineTo(p.x - 9, p.y); ctx.closePath();
      } else {
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      }
      ctx.moveTo(p.x - 10, p.y); ctx.lineTo(p.x + 10, p.y);
      ctx.moveTo(p.x, p.y - 10); ctx.lineTo(p.x, p.y + 10);
      ctx.stroke();
      const lbl = `${isMag ? "SNAP · " : ""}W ${w.toFixed(1)}' · N ${n.toFixed(1)}' · EL ${z.toFixed(1)}'`;
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Consolas, monospace";
      const tw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = "rgba(15,23,42,0.88)";
      ctx.fillRect(p.x + 10, p.y - 22, tw, 18);
      ctx.fillStyle = hudCol;
      ctx.fillText(lbl, p.x + 15, p.y - 13);
      ctx.restore();
    }
  }

  if (SCEN_STATE.draftPts.length > 0) {
    const pts = [...SCEN_STATE.draftPts];
    if (SCEN_STATE.hoverWorldPt) pts.push(SCEN_STATE.hoverWorldPt);
    if (pts.length >= 2) {
      const spec = getToolSpec(tool.id);
      const isRect = tool.mode === "rect2" || (tool.mode === "lineOrRect" && spec && spec.mode === "floor");
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      if (isRect) {
        const a = pts[0], b = pts[pts.length - 1];
        const corners = [
          projectPt2D(-a[0], a[1], SCEN_STATE.workZ),
          projectPt2D(-b[0], a[1], SCEN_STATE.workZ),
          projectPt2D(-b[0], b[1], SCEN_STATE.workZ),
          projectPt2D(-a[0], b[1], SCEN_STATE.workZ)
        ];
        if (corners.every(Boolean)) {
          ctx.beginPath();
          corners.forEach((c, idx) => idx === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y));
          ctx.closePath();
          ctx.stroke();
          const area = Math.abs(b[0] - a[0]) * Math.abs(b[1] - a[1]);
          const lbl = `${Math.abs(b[0] - a[0]).toFixed(1)}' × ${Math.abs(b[1] - a[1]).toFixed(1)}' (${Math.round(area)} SF)`;
          ctx.setLineDash([]);
          ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
          const mx = 0.5 * (corners[0].x + corners[2].x), my = 0.5 * (corners[0].y + corners[2].y);
          const tw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = "rgba(15,23,42,0.9)";
          ctx.fillRect(mx - tw * 0.5, my - 9, tw, 18);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(lbl, mx, my);
        }
      } else {
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          const pp = projectPt2D(-pt[0], pt[1], pt[2] !== undefined ? pt[2] : SCEN_STATE.workZ);
          if (pp) { if (idx === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y); }
        });
        ctx.stroke();
        ctx.setLineDash([]);
        const pA = pts[pts.length - 2], pB = pts[pts.length - 1];
        const sA = projectPt2D(-pA[0], pA[1], pA[2] !== undefined ? pA[2] : SCEN_STATE.workZ);
        const sB = projectPt2D(-pB[0], pB[1], pB[2] !== undefined ? pB[2] : SCEN_STATE.workZ);
        if (sA && sB) {
          const segLen = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
          let totalLen = 0;
          for (let i = 1; i < pts.length; i++) {
            totalLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          }
          const rate = getEffectiveSpecCost(tool.id, spec);
          const estCost = (spec && spec.unitCostLf && rate > 0) ? Math.round(totalLen * rate) : 0;
          const mx = 0.5 * (sA.x + sB.x), my = 0.5 * (sA.y + sB.y) - 12;
          const lbl = `${segLen.toFixed(1)}'${pts.length > 2 ? ` (Total ${totalLen.toFixed(1)}')` : ""}${estCost > 0 ? ` · ~\$${estCost}` : ""}`;
          ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
          const tw = ctx.measureText(lbl).width + 12;
          ctx.fillStyle = "rgba(15,23,42,0.9)";
          ctx.fillRect(mx - tw * 0.5, my - 9, tw, 18);
          ctx.fillStyle = col;
          ctx.fillText(lbl, mx, my);
        }
      }
      ctx.restore();
    }
  }
}

function renderGapsPane() {
  if (typeof renderEnhancedGapsPane === "function") {
    renderEnhancedGapsPane();
    return;
  }
  const box = document.getElementById("gaps-list");
  if (!box) return;
  const items = Object.values(ITEMS).filter(it => it.gapIds && it.gapIds.length);
  items.sort((a, b) => (a.id === state.selectedId ? -1 : b.id === state.selectedId ? 1 : 0));
  box.innerHTML = items.map(it => `
    <div class="insp-card" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" style="cursor:pointer; ${it.id === state.selectedId ? 'border-color:var(--primary);' : ''}" onclick="selectItem('${it.id}', true)">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
        <strong style="font-size:12px;">${it.name}</strong>
        <span class="gap-chip">${it.gapIds[0]}${it.gapIds.length > 1 ? ' +' + (it.gapIds.length - 1) : ''}</span>
      </div>
      <div class="insp-prose">${it.gapsSummary}</div>
    </div>
  `).join("");
}

// ============================================================================
// Survey Multi-Point Measure Tape
// ============================================================================
function toggleMeasure() {
  state.measureMode = !state.measureMode;
  state.measurePts = []; state.measureHover = null;
  document.getElementById("btn-measure")?.setAttribute("data-active", state.measureMode ? "true" : "false");
  updateMeasureBanner(); requestRender();
}
function clearMeasure() { state.measurePts = []; state.measureHover = null; updateMeasureBanner(); requestRender(); }
function convertTapeToBuildElement() {
  if (!state.measurePts || state.measurePts.length < 2 || isBaselineScenarioActive()) return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const el = document.getElementById("measure-readout");
  const sel = el ? el.querySelector("select") : null;
  const toolId = (sel && sel.value) ? sel.value : "stud_wall";
  const tool = getBuildToolInfo(toolId);
  const spec = getToolSpec(toolId);
  const worldPts = state.measurePts.map(p => [
    Number((-p.x).toFixed(2)),
    Number(p.y.toFixed(2)),
    Number((p.z !== undefined ? p.z : SCEN_STATE.workZ).toFixed(2))
  ]);
  pushScenarioUndo();
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  let lastAdded = null;
  if (tool.mode === "poly") {
    lastAdded = {
      id: `EL-TP-${stamp}`,
      disc: tool.disc,
      tool: toolId,
      name: `${spec ? spec.id : tool.label} (Survey Tape)`,
      spec: spec ? spec.id : tool.label,
      phase: SCEN_STATE.phaseTag || "Phase 1",
      pts: worldPts,
      z0: worldPts[0][2],
      z1: Number((worldPts[0][2] + ((spec && spec.hFt) || SCEN_STATE.heightFt)).toFixed(2)),
      rotDeg: 0,
      notes: "Converted directly from 3D Survey Tape measurement"
    };
    sc.elements.push(lastAdded);
  } else {
    for (let i = 0; i < worldPts.length - 1; i++) {
      const a = worldPts[i], b = worldPts[i + 1];
      const z0 = Math.min(a[2], b[2]);
      lastAdded = {
        id: `EL-TP-${stamp}-${i + 1}`,
        disc: tool.disc,
        tool: toolId,
        name: `${spec ? spec.id : tool.label} (Tape Seg ${i + 1})`,
        spec: spec ? spec.id : tool.label,
        phase: SCEN_STATE.phaseTag || "Phase 1",
        pts: [a, b],
        z0,
        z1: Number((z0 + ((spec && spec.hFt) || SCEN_STATE.heightFt)).toFixed(2)),
        rotDeg: 0,
        notes: "Converted directly from 3D Survey Tape measurement"
      };
      sc.elements.push(lastAdded);
    }
  }
  SCEN_STATE.selectedElementId = lastAdded ? lastAdded.id : null;
  SCEN_STATE.viewMode = "proposed";
  SCEN_STATE.version++;
  saveScenariosToStorage();
  state.measureMode = false;
  state.measurePts = [];
  state.measureHover = null;
  document.getElementById("btn-measure")?.setAttribute("data-active", "false");
  updateMeasureBanner();
  if (state.leftTab !== "planner") setLeftTab("planner");
  setPlannerSubTab("build");
  syncScenarioAfterMutation(false);
  if (lastAdded) selectProposedElementUI(lastAdded.id, false);
}
function updateMeasureBanner() {
  const el = document.getElementById("measure-readout");
  if (!state.measureMode) {
    el.style.display = "none";
    if (typeof updateContextCoach === "function") updateContextCoach();
    return;
  }
  el.style.display = "flex";
  const pts = [...state.measurePts];
  if (state.measureHover) pts.push(state.measureHover);
  if (pts.length < 2) {
    el.innerHTML = `<span>Click start point on ground or building (Esc to exit)</span>`;
    if (typeof updateContextCoach === "function") updateContextCoach();
    return;
  }
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
  const a = pts[pts.length - 2], b = pts[pts.length - 1];
  const dW = (-b.x) - (-a.x), dN = b.y - a.y, dZ = (b.z || 0) - (a.z || 0);
  const canBuild = state.measurePts.length >= 2 && typeof isBaselineScenarioActive === "function" && !isBaselineScenarioActive();
  const buildUi = canBuild
    ? ` <select style="margin-left:8px; height:auto; padding:2px 6px; line-height:1.2; font-size:12px; border-radius:4px; background:var(--background); color:var(--foreground); border:1px solid var(--border);"><option value="stud_wall">Stud Wall</option><option value="wire_run">Wire / Conduit</option><option value="water_pipe">Water PEX/Cu</option><option value="dwv_pipe">PVC DWV Drain</option><option value="gas_pipe">LP Gas Line</option><option value="duct_run">Duct / Flue</option><option value="fence_run">Fence Run</option><option value="trench">Utility Trench</option></select><button onclick="convertTapeToBuildElement()" class="ot-chip" data-active="true" style="margin-left:4px; height:22px;">Build along tape</button>`
    : "";
  el.innerHTML = `<span>Horiz: <strong>${total.toFixed(1)}'</strong> (${fmtArchFtIn(total, false)}) · ΔW=${dW >= 0 ? '+' : ''}${dW.toFixed(1)}' · ΔN=${dN >= 0 ? '+' : ''}${dN.toFixed(1)}'${Math.abs(dZ) > 0.1 ? ' · ΔEL=' + fmtArchFtIn(dZ) : ''}</span>${buildUi} <button onclick="clearMeasure()" style="margin-left:8px; text-decoration:underline; background:none; border:none; color:inherit; cursor:pointer; font-size:12px;">Reset</button>`;
  if (typeof updateContextCoach === "function") updateContextCoach();
}

// ============================================================================
// Mouse, Wheel & Keyboard Event Listeners
// ============================================================================
let drag = null;
let _lastRightDragMoved = false;
glCanvas.addEventListener("contextmenu", e => {
  e.preventDefault();
  if (_lastRightDragMoved) { _lastRightDragMoved = false; return; }
  const rect = glCanvas.getBoundingClientRect();
  const hit = pickAt(e.clientX - rect.left, e.clientY - rect.top);
  open3dContextMenu(e.clientX, e.clientY, hit);
});
window.addEventListener("click", e => {
  const menu = document.getElementById("ctx-menu-3d");
  if (menu && menu.style.display === "flex" && !menu.contains(e.target)) {
    close3dContextMenu();
  }
});

glCanvas.addEventListener("mousedown", e => {
  if (document.activeElement && document.activeElement !== document.body) {
    document.activeElement.blur?.();
  }
  flight = null;
  if (e.button === 0 && !e.shiftKey) {
    const rect = glCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    if (window.__pcStructEdit && window.__pcStructEdit.active && typeof handleDirectEditMouseDown === "function") {
      if (handleDirectEditMouseDown(sx, sy, e.shiftKey)) {
        drag = { kind: "struct_edit" };
        requestRender();
        return;
      }
    }
    const vhHit = pickAt(sx, sy);
    if (vhHit && vhHit.vertexHandle && typeof SCEN_STATE !== "undefined" && !isBaselineScenarioActive()) {
      const vh = vhHit.vertexHandle;
      const sc = getActiveScenario();
      const el = sc && sc.elements ? sc.elements.find(x => x.id === vh.elId) : null;
      if (el && el.pts && el.pts[vh.vIdx]) {
        drag = {
          kind: "scen_vertex",
          elId: vh.elId,
          vIdx: vh.vIdx,
          z0: vh.z,
          origPt: [...el.pts[vh.vIdx]],
          pushedUndo: false,
          x0: e.clientX,
          y0: e.clientY,
          moved: false
        };
        glCanvas.style.cursor = "move";
        requestRender();
        return;
      }
    }
    const dragEl = getDraggableProposedElement(sx, sy, e.altKey);
    if (dragEl && Array.isArray(dragEl.pts) && dragEl.pts.length > 0) {
      const startSnap = getBuildWorldSnapPoint(sx, sy, false, dragEl.z0);
      if (startSnap) {
        SCEN_STATE.selectedElementId = dragEl.id;
        drag = {
          kind: "scen_elem",
          elId: dragEl.id,
          origPts: dragEl.pts.map(p => [...p]),
          startW: startSnap[0],
          startN: startSnap[1],
          z0: dragEl.z0,
          curDw: 0,
          curDn: 0,
          pushedUndo: false,
          x0: e.clientX,
          y0: e.clientY,
          moved: false
        };
        glCanvas.style.cursor = "move";
        requestRender();
        return;
      }
    }
  }
  drag = { btn: e.button, shift: e.shiftKey, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
  glCanvas.style.cursor = "grabbing";
});

let hoverRafPending = false, lastHoverClientX = 0, lastHoverClientY = 0;
function runDeferredHoverPick() {
  hoverRafPending = false;
  if (drag) return;
  const rect = glCanvas.getBoundingClientRect();
  const sx = lastHoverClientX - rect.left, sy = lastHoverClientY - rect.top;
  const inside = sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height;
  if (!inside || !cam.W) { tooltip.style.display = "none"; updateBuildMeasurePill(0, 0, false); return; }

  const gp = screenToGround(sx, sy);
  if (typeof SCEN_STATE !== "undefined" && state.leftTab === "planner" && SCEN_STATE.activeTool !== "select" && SCEN_STATE.activeTool !== "demo") {
    SCEN_STATE.hoverWorldPt = getBuildWorldSnapPoint(sx, sy, keysHeld.has("shift"), null, keysHeld.has("alt"));
    updateBuildMeasurePill(lastHoverClientX, lastHoverClientY, true);
    requestRender();
  } else if (typeof SCEN_STATE !== "undefined" && SCEN_STATE.hoverWorldPt) {
    SCEN_STATE.hoverWorldPt = null;
    updateBuildMeasurePill(0, 0, false);
  } else {
    updateBuildMeasurePill(0, 0, false);
  }
  if (gp) {
    const cc = document.getElementById("cursor-coords");
    if (cc) {
      const gw = -gp.x, gn = gp.y;
      const navd = (typeof LIDAR_DEM !== "undefined" ? (LIDAR_DEM.bmNavd88 + sampleLidarDZ(gw, gn)).toFixed(1) + "' ASL" : "");
      cc.textContent = formatStatusCoordText(gw, gn, gp.z, navd);
    }
    if (state.measureMode) { state.measureHover = gp; updateMeasureBanner(); requestRender(); }
  }

  const hit = pickAt(sx, sy);
  if (hit && hit.vertexHandle) {
    const vh = hit.vertexHandle;
    tooltip.textContent = `Drag Vertex V${vh.vIdx + 1} (W ${vh.w.toFixed(1)}' · N ${vh.n.toFixed(1)}')`;
    tooltip.style.left = (lastHoverClientX + 12) + "px"; tooltip.style.top = (lastHoverClientY + 12) + "px";
    tooltip.style.display = "block"; glCanvas.style.cursor = "move";
    return;
  }
  if (hit && hit.lensIdx !== undefined && typeof PHOTO_LENSES !== "undefined") {
    if (state.hoveredPart) { state.hoveredPart = null; requestRender(); }
    tooltip.textContent = "Photo Lens: " + PHOTO_LENSES[hit.lensIdx].title;
    tooltip.style.left = (lastHoverClientX + 12) + "px"; tooltip.style.top = (lastHoverClientY + 12) + "px";
    tooltip.style.display = "block"; glCanvas.style.cursor = "pointer";
    return;
  }
  if (hit && hit.customPinId) {
    if (state.hoveredPart) { state.hoveredPart = null; requestRender(); }
    tooltip.textContent = "Drive Photo Pin: " + hit.customPinLabel;
    tooltip.style.left = (lastHoverClientX + 12) + "px"; tooltip.style.top = (lastHoverClientY + 12) + "px";
    tooltip.style.display = "block"; glCanvas.style.cursor = "pointer";
    return;
  }
  const hPart = (hit && hit.part) ? hit.part : null;
  const prevPartId = state.hoveredPart ? state.hoveredPart.partId : null;
  const nextPartId = hPart ? hPart.partId : null;
  const hid = hit ? hit.id : null;
  if (hid !== state.hoveredId || nextPartId !== prevPartId) {
    state.hoveredId = hid;
    state.hoveredPart = hPart;
    requestRender();
  }
  if (hPart && !state.measureMode) {
    if (hit.pt) {
      const cc = document.getElementById("cursor-coords");
      if (cc) cc.textContent = formatStatusCoordText(-hit.pt.x, hit.pt.y, hit.pt.z);
    }
    tooltip.textContent = `${hPart.name} — Click to inspect · Dbl-click to zoom`;
    tooltip.style.left = (lastHoverClientX + 12) + "px"; tooltip.style.top = (lastHoverClientY + 12) + "px";
    tooltip.style.display = "block"; glCanvas.style.cursor = "pointer";
  } else if (hid && ITEMS[hid] && !state.measureMode) {
    if (hit.pt) {
      const cc = document.getElementById("cursor-coords");
      if (cc) cc.textContent = formatStatusCoordText(-hit.pt.x, hit.pt.y, hit.pt.z);
    }
    tooltip.textContent = ITEMS[hid].name;
    tooltip.style.left = (lastHoverClientX + 12) + "px"; tooltip.style.top = (lastHoverClientY + 12) + "px";
    tooltip.style.display = "block"; glCanvas.style.cursor = "pointer";
  } else {
    tooltip.style.display = "none";
    glCanvas.style.cursor = state.measureMode ? "crosshair" : "grab";
  }
}

window.addEventListener("mousemove", e => {
  if (drag && drag.kind === "scen_vertex") {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 3) drag.moved = true;
    const rect = glCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const curSnap = getBuildWorldSnapPoint(sx, sy, false, drag.z0);
    if (drag.moved && curSnap) {
      const sc = getActiveScenario();
      const el = sc && sc.elements ? sc.elements.find(x => x.id === drag.elId) : null;
      if (el && el.pts && el.pts[drag.vIdx]) {
        let nw = curSnap[0], nn = curSnap[1];
        if (e.shiftKey && el.pts.length >= 2) {
          const refIdx = drag.vIdx > 0 ? drag.vIdx - 1 : 1;
          const refPt = el.pts[refIdx];
          if (refPt) {
            if (Math.abs(nw - refPt[0]) >= Math.abs(nn - refPt[1])) nn = refPt[1];
            else nw = refPt[0];
          }
        }
        if (!drag.pushedUndo) {
          pushScenarioUndo();
          drag.pushedUndo = true;
        }
        el.pts[drag.vIdx] = [nw, nn, drag.origPt[2]];
        sceneDirty = true;
        shadowDirty = true;
        requestRender();
      }
    }
    return;
  }
  if (drag && drag.kind === "scen_elem") {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
    const rect = glCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const curSnap = getBuildWorldSnapPoint(sx, sy, false, drag.z0);
    if (drag.moved && curSnap) {
      const dw = Number((curSnap[0] - drag.startW).toFixed(2));
      const dn = Number((curSnap[1] - drag.startN).toFixed(2));
      if (dw !== drag.curDw || dn !== drag.curDn) {
        const sc = getActiveScenario();
        const el = sc && sc.elements ? sc.elements.find(x => x.id === drag.elId) : null;
        if (el) {
          if (!drag.pushedUndo) {
            pushScenarioUndo();
            drag.pushedUndo = true;
          }
          el.pts = drag.origPts.map(p => [
            Number((p[0] + dw).toFixed(2)),
            Number((p[1] + dn).toFixed(2)),
            p[2]
          ]);
          drag.curDw = dw;
          drag.curDn = dn;
          sceneDirty = true;
          shadowDirty = true;
          requestRender();
        }
      }
    }
    return;
  }
  if (drag) {
    const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
    drag.lx = e.clientX; drag.ly = e.clientY;

    if (state.navMode === "walk" && drag.btn === 0 && !drag.shift) {
      state.eye.yaw -= dx * 0.0042;
      state.eye.pitch = Math.max(-1.35, Math.min(1.25, state.eye.pitch - dy * 0.0042));
    } else if (drag.btn === 2 || drag.btn === 1 || drag.shift || state.navMode === "plan") {
      const panScale = cam.ortho ? (1 / cam.orthoScale) : (state.dist / cam.focal);
      state.target.x -= (dx * cam.rx - dy * cam.ux) * panScale;
      state.target.y -= (dx * cam.ry - dy * cam.uy) * panScale;
      if (!cam.ortho && state.navMode !== "plan") state.target.z -= (dx * cam.rz - dy * cam.uz) * panScale * 0.35;
      else if (cam.ortho && state.el < 0.28) state.target.z += dy * panScale;
    } else {
      if (cam.ortho && state.el < 0.28) {
        state.ortho = false;
        state.elevView = "3d";
        const elSel = document.getElementById("elev-select"); if (elSel) elSel.value = "3d";
      }
      state.az += dx * 0.0065;
      state.el = Math.max(0.03, Math.min(1.55, state.el + dy * 0.0065));
    }
    requestRender();
    return;
  }

  if (drag && drag.kind === "struct_edit" && typeof handleDirectEditMouseMove === "function") {
    const rect = glCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    handleDirectEditMouseMove(sx, sy, e.shiftKey);
    return;
  }
  if (window.__pcMapPlacement && window.__pcMapPlacement.active && typeof updateMapPlacementHover === "function") {
    const rect = glCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    if (sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
      const pt = screenToGround(sx, sy);
      if (pt) updateMapPlacementHover(pt, e.shiftKey);
    }
  }
  if (window.__pcPathDraw && window.__pcPathDraw.active && typeof updatePathDrawHover === "function") {
    const rect = glCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    if (sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
      const pt = screenToGround(sx, sy);
      if (pt) updatePathDrawHover(pt, e.shiftKey);
    }
  }
  lastHoverClientX = e.clientX;
  lastHoverClientY = e.clientY;
  if (!hoverRafPending) {
    hoverRafPending = true;
    requestAnimationFrame(runDeferredHoverPick);
  }
});

window.addEventListener("mouseup", e => {
  if (drag && drag.btn === 2) _lastRightDragMoved = Boolean(drag.moved);
  flushDeferredInspectorSync();
  if (!drag) return;
  if (drag.kind === "struct_edit") {
    drag = null;
    if (typeof handleDirectEditMouseUp === "function") handleDirectEditMouseUp();
    return;
  }
  if (drag.kind === "scen_vertex") {
    const didMove = drag.pushedUndo;
    drag = null;
    glCanvas.style.cursor = state.measureMode ? "crosshair" : "grab";
    if (didMove) {
      saveScenariosToStorage();
      syncScenarioAfterMutation(false);
    }
    return;
  }
  if (drag.kind === "scen_elem") {
    const didMove = drag.pushedUndo;
    const elId = drag.elId;
    drag = null;
    glCanvas.style.cursor = state.measureMode ? "crosshair" : "grab";
    if (didMove) {
      saveScenariosToStorage();
      syncScenarioAfterMutation(false);
    } else {
      selectProposedElementUI(elId, false);
    }
    return;
  }
  const wasClick = !drag.moved && e.button === 0;
  const rect = glCanvas.getBoundingClientRect();
  const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
  drag = null;
  glCanvas.style.cursor = state.measureMode ? "crosshair" : "grab";

  if (wasClick && sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
    if (window.__pcPathDraw && window.__pcPathDraw.active && typeof addPathDrawPoint === "function") {
      const pt = screenToGround(sx, sy);
      if (pt) addPathDrawPoint(-pt.x, pt.y, e.shiftKey);
      return;
    }
    if (window.__pcMapPlacement && window.__pcMapPlacement.active && typeof commitMapPlacementAt === "function") {
      const pt = screenToGround(sx, sy);
      if (pt) commitMapPlacementAt(-pt.x, pt.y);
      return;
    }
    if (typeof SCEN_STATE !== "undefined" && SCEN_STATE.moveElementModeId) {
      const sc = getActiveScenario();
      const mvEl = sc && !sc.locked ? sc.elements.find(x => x.id === SCEN_STATE.moveElementModeId) : null;
      const targetPt = getBuildWorldSnapPoint(sx, sy, e.shiftKey, mvEl ? mvEl.z0 : null, e.altKey);
      if (mvEl && targetPt && mvEl.pts && mvEl.pts.length) {
        let cx = 0, cy = 0;
        mvEl.pts.forEach(p => { cx += p[0]; cy += p[1]; });
        cx /= mvEl.pts.length;
        cy /= mvEl.pts.length;
        const dw = Number((targetPt[0] - cx).toFixed(2));
        const dn = Number((targetPt[1] - cy).toFixed(2));
        pushScenarioUndo();
        mvEl.pts = mvEl.pts.map(p => [Number((p[0] + dw).toFixed(2)), Number((p[1] + dn).toFixed(2)), p[2]]);
        saveScenariosToStorage();
        syncScenarioAfterMutation(false);
        if (typeof showDesktopToast === "function") {
          showDesktopToast("Moved in 3D", `Moved "${mvEl.name}"`, { hideFileActions: true });
        }
      }
      SCEN_STATE.moveElementModeId = null;
      if (typeof syncInspector === "function") syncInspector();
      return;
    }
    if (typeof SCEN_STATE !== "undefined" && state.leftTab === "planner" && SCEN_STATE.activeTool !== "select") {
      if (handleBuildModeCanvasClick(sx, sy, e.shiftKey, e.altKey)) return;
    }
    const hit = pickAt(sx, sy);
    if (hit && hit.lensIdx !== undefined) { activatePhotoLens(hit.lensIdx); return; }
    if (hit && hit.customPinId && typeof window.activateCustomPhotoPin === "function") { window.activateCustomPhotoPin(hit.customPinId); return; }
    if (state.measureMode) {
      const pt = (hit && hit.pt) ? hit.pt : screenToGround(sx, sy);
      if (pt) { state.measurePts.push(pt); updateMeasureBanner(); requestRender(); }
      return;
    }
    if (hit && hit.part) { selectPart(hit.part, false); return; }
    if (hit && hit.id) { selectItem(hit.id, false); return; }
    if ((state.selectedPart || state.selectedGroupNode || state.autoXraySet) && !state.isolatedPartId && !(state.manualIsoSet && state.manualIsoSet.size > 0)) clearSelectedPart();
  }
});

glCanvas.addEventListener("dblclick", e => {
  const rect = glCanvas.getBoundingClientRect();
  const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
  if (window.__pcPathDraw && window.__pcPathDraw.active && window.__pcPathDraw.pts && window.__pcPathDraw.pts.length >= 2 && typeof finishPathDrawMode === "function") {
    finishPathDrawMode();
    return;
  }
  if (typeof SCEN_STATE !== "undefined" && state.leftTab === "planner" && SCEN_STATE.activeTool !== "select") {
    const tInfo = getBuildToolInfo(SCEN_STATE.activeTool);
    if (tInfo.mode === "poly" && SCEN_STATE.draftPts.length >= 2) {
      finishBuildDraftRun();
      return;
    }
  }
  const hit = pickAt(sx, sy);
  if (hit && hit.lensIdx !== undefined) { activatePhotoLens(hit.lensIdx); return; }
  if (hit && hit.customPinId && typeof window.activateCustomPhotoPin === "function") { window.activateCustomPhotoPin(hit.customPinId); return; }
  if (hit && hit.part) { selectPart(hit.part, true); return; }
  if (hit && hit.id && ITEMS[hit.id]) { selectItem(hit.id, true); return; }
  const gp = screenToGround(sx, sy);
  if (gp) startFlight({ target: { x: gp.x, y: gp.y, z: gp.z }, dist: Math.max(24, state.dist * 0.55), ortho: state.ortho });
});

glCanvas.addEventListener("wheel", e => {
  e.preventDefault(); flight = null;
  const rect = glCanvas.getBoundingClientRect();
  const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
  if (state.navMode === "walk") {
    const step = (e.deltaY < 0 ? 12 : -12);
    state.eye.x += (-Math.sin(state.eye.yaw)) * step;
    state.eye.y += ( Math.cos(state.eye.yaw)) * step;
    requestRender(); return;
  }
  const hit3d = (e.deltaY < 0 && (state.explodeAmt > 0.005 || state.dist < 65)) ? pickAt(sx, sy) : null;
  const before = screenToGround(sx, sy);
  state.dist = Math.max(1.5, Math.min(2400, state.dist * Math.exp(e.deltaY * 0.0011)));
  computeCamera(rect.width, rect.height);
  if (hit3d && hit3d.pt && e.deltaY < 0) {
    state.target.x += (hit3d.pt.x - state.target.x) * 0.20;
    state.target.y += (hit3d.pt.y - state.target.y) * 0.20;
    state.target.z += (hit3d.pt.z - state.target.z) * 0.20;
  } else {
    const after = screenToGround(sx, sy);
    if (before && after && e.deltaY < 0 && state.el > 0.25 && Math.abs(state.target.z) < 5.0) {
      state.target.x += (before.x - after.x) * 0.45;
      state.target.y += (before.y - after.y) * 0.45;
    }
  }
  requestRender();
}, { passive: false });

window.addEventListener("keydown", e => {
  const act = document.activeElement;
  const tag = act?.tagName;
  const inpType = (act?.type || "").toLowerCase();
  const typing = tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && !["range","checkbox","radio","button","color"].includes(inpType));
  const cmdModalEl = document.getElementById("cmd-modal");
  const isSearchOpen = !!(cmdModalEl && cmdModalEl.style.display === "flex");
  if (!isSearchOpen && typeof cmdOpen !== "undefined" && cmdOpen) {
    if (typeof syncSearchClosedState === "function") syncSearchClosedState();
    else cmdOpen = false;
  }
  if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (!typing && e.key === "/")) {
    e.preventDefault(); isSearchOpen ? closeSearchModal() : openSearchModal(); return;
  }
  if (isSearchOpen) {
    if (e.key === "Escape") closeSearchModal();
    else if (e.key === "ArrowDown") { e.preventDefault(); cmdIdx = Math.min(cmdResults.length - 1, cmdIdx + 1); renderSearchList(); }
    else if (e.key === "ArrowUp")   { e.preventDefault(); cmdIdx = Math.max(0, cmdIdx - 1); renderSearchList(); }
    else if (e.key === "Enter")     { e.preventDefault(); execSearchResult(cmdIdx); }
    return;
  }

  // 1. Lightboxes & transient popups
  const expPrivModal = document.getElementById("export-privacy-modal");
  if (expPrivModal && expPrivModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeExportPrivacyDialog === "function") closeExportPrivacyDialog();
    return;
  }
  const pvModal = document.getElementById("photo-lightbox-modal");
  if (pvModal && pvModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closePhotoLightbox === "function") closePhotoLightbox();
    else if (e.key === "ArrowLeft" && typeof stepPhotoLightbox === "function") { e.preventDefault(); stepPhotoLightbox(-1); }
    else if (e.key === "ArrowRight" && typeof stepPhotoLightbox === "function") { e.preventDefault(); stepPhotoLightbox(1); }
    return;
  }
  const ptLbModal = document.getElementById("pt-lightbox-modal");
  if (ptLbModal && ptLbModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closePhotoTimelineLightbox === "function") closePhotoTimelineLightbox();
    else if (e.key === "ArrowLeft" && typeof stepPhotoTimelineLightbox === "function") { e.preventDefault(); stepPhotoTimelineLightbox(-1); }
    else if (e.key === "ArrowRight" && typeof stepPhotoTimelineLightbox === "function") { e.preventDefault(); stepPhotoTimelineLightbox(1); }
    return;
  }
  const ctxMenu = document.getElementById("ctx-menu-3d");
  if (ctxMenu && ctxMenu.style.display === "flex") {
    if (e.key === "Escape") close3dContextMenu();
    return;
  }
  const spotCard = document.getElementById("pc-spotlight-card");
  if (spotCard && spotCard.style.display === "block") {
    if (e.key === "Escape" && typeof closeSpotlightTour === "function") closeSpotlightTour();
    return;
  }

  // 2. Active 3D draw/edit tools
  if (!typing && window.__pcPathDraw && window.__pcPathDraw.active) {
    if (e.key === "Escape" && typeof cancelPathDrawMode === "function") { cancelPathDrawMode(); return; }
    if (e.key === "Enter" && typeof finishPathDrawMode === "function") {
      e.preventDefault();
      finishPathDrawMode();
      return;
    }
    if ((e.key === "Backspace" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z")) && typeof undoPathDrawPoint === "function") {
      e.preventDefault();
      undoPathDrawPoint();
      return;
    }
  }
  if (!typing && window.__pcStructEdit && window.__pcStructEdit.active) {
    if (e.key === "Escape" && typeof stopDirectEditStructure3D === "function") { stopDirectEditStructure3D(); return; }
    if ((e.key === "r" || e.key === "R") && typeof rotateDirectStructureUI === "function") {
      e.preventDefault();
      rotateDirectStructureUI(e.shiftKey ? 90 : 15);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && typeof undoDirectStructureTransform === "function") {
      e.preventDefault();
      undoDirectStructureTransform();
      return;
    }
  }
  if (!typing && window.__pcMapPlacement && window.__pcMapPlacement.active) {
    if (e.key === "Escape" && typeof cancelMapPlacementMode === "function") { cancelMapPlacementMode(); return; }
    if ((e.key === "r" || e.key === "R") && typeof rotateMapPlacement === "function") {
      e.preventDefault();
      rotateMapPlacement(e.shiftKey ? 90 : 15);
      return;
    }
  }

  // 3. Global Undo / Redo across all workspaces (Home, Property, Projects, Utilities, Library, 3D View)
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) {
    e.preventDefault();
    const in3d = typeof getActiveWorkspace !== "function" || getActiveWorkspace() === "3d";
    const hasScenUndo = typeof SCEN_STATE !== "undefined" && Array.isArray(SCEN_STATE.undoStack) && SCEN_STATE.undoStack.length > 0;
    if (e.shiftKey) {
      if (!in3d && typeof canRedoGlobal === "function" && canRedoGlobal()) redoGlobalAction();
      else if (typeof redoScenarioEdit === "function") redoScenarioEdit();
      else if (typeof canRedoGlobal === "function" && canRedoGlobal()) redoGlobalAction();
    } else if (!in3d && typeof canUndoGlobal === "function" && canUndoGlobal()) {
      undoGlobalAction();
    } else if (hasScenUndo) {
      undoScenarioEdit();
    } else if (typeof canUndoGlobal === "function" && canUndoGlobal()) {
      undoGlobalAction();
    }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !typing) {
    e.preventDefault();
    const in3d = typeof getActiveWorkspace !== "function" || getActiveWorkspace() === "3d";
    if (!in3d && typeof canRedoGlobal === "function" && canRedoGlobal()) redoGlobalAction();
    else if (typeof redoScenarioEdit === "function") redoScenarioEdit();
    else if (typeof canRedoGlobal === "function" && canRedoGlobal()) redoGlobalAction();
    return;
  }

  // 4. Global Alt+1..6, Alt+,, & Alt+ArrowLeft workspace navigation
  if (!typing && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    if (e.key === "ArrowLeft" && typeof goBackWorkspace === "function") {
      e.preventDefault();
      goBackWorkspace("3d");
      return;
    }
    const wsMap = { "1": "home", "2": "3d", "3": "properties", "4": "projects", "5": "utilities", "6": "library", ",": "settings" };
    if (wsMap[e.key] && typeof setActiveWorkspace === "function") {
      e.preventDefault();
      setActiveWorkspace(wsMap[e.key]);
      return;
    }
  }

  // 5. Full-page workspace & tool Escape handlers
  const eqModal = document.getElementById("equip-modal");
  if (eqModal && eqModal.style.display === "flex") {
    if (e.key === "Escape") closeEquipmentRegister();
    return;
  }
  const cmpModal = document.getElementById("scenario-compare-modal");
  if (cmpModal && cmpModal.style.display === "flex") {
    if (e.key === "Escape") closeScenarioCompareModal();
    return;
  }
  const rmModal = document.getElementById("roadmap-modal");
  if (rmModal && rmModal.style.display === "flex") {
    if (e.key === "Escape") closeRoadmapModal();
    return;
  }
  const stModal = document.getElementById("settings-modal");
  if (stModal && stModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeDesktopSettingsModal === "function") closeDesktopSettingsModal();
    return;
  }
  const satModal = document.getElementById("sat-cal-modal");
  if (satModal && satModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeSatCalibratorModal === "function") closeSatCalibratorModal();
    return;
  }
  const fpModal = document.getElementById("floorplan-modal");
  if (fpModal && fpModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeFloorplanSketcherModal === "function") closeFloorplanSketcherModal();
    return;
  }
  const inModal = document.getElementById("intake-modal");
  if (inModal && inModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeIntakeInboxModal === "function") closeIntakeInboxModal();
    return;
  }
  const dashModal = document.getElementById("dashboard-modal");
  if (dashModal && dashModal.style.display === "flex") {
    if (e.key === "Escape") {
      if (typeof goBackWorkspace === "function") goBackWorkspace("3d");
      else if (typeof closeDashboardModal === "function") closeDashboardModal();
    }
    return;
  }
  const stourModal = document.getElementById("startup-tour-modal");
  if (stourModal && stourModal.style.display === "flex") {
    if (e.key === "Escape" && typeof skipStartupTourToSetupUI === "function") {
      skipStartupTourToSetupUI();
    } else if (!typing && e.key === "ArrowRight" && typeof stepStartupTourUI === "function") {
      e.preventDefault();
      stepStartupTourUI(1);
    } else if (!typing && e.key === "ArrowLeft" && typeof stepStartupTourUI === "function") {
      e.preventDefault();
      stepStartupTourUI(-1);
    }
    return;
  }
  const wnModal = document.getElementById("whats-new-modal");
  if (wnModal && wnModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeWhatsNewModal === "function") closeWhatsNewModal();
    return;
  }
  const onbModal = document.getElementById("onboarding-modal");
  if (onbModal && onbModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeOnboardingWizard === "function") closeOnboardingWizard(false);
    return;
  }
  const aiModal = document.getElementById("ai-assistant-modal");
  if (aiModal && aiModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeAiAssistantModal === "function") closeAiAssistantModal();
    return;
  }
  const propModal = document.getElementById("property-modal");
  if (propModal && propModal.style.display === "flex") {
    if (e.key === "Escape") {
      if (typeof stepBackPropertySubView === "function" && stepBackPropertySubView()) return;
      if (typeof goBackWorkspace === "function") goBackWorkspace("3d");
      else if (typeof closePropertyHubModal === "function") closePropertyHubModal();
    }
    return;
  }
  const bmModal = document.getElementById("bookmark-modal");
  if (bmModal && bmModal.style.display === "flex") {
    if (e.key === "Escape") closeBookmarkModal();
    return;
  }
  const qaModal = document.getElementById("preflight-modal");
  if (qaModal && qaModal.style.display === "flex") {
    if (e.key === "Escape") closePreflightQaModal();
    return;
  }
  const shopModal = document.getElementById("shopping-modal");
  if (shopModal && shopModal.style.display === "flex") {
    if (e.key === "Escape") closeShoppingListModal();
    return;
  }
  const chkModal = document.getElementById("checklist-modal");
  if (chkModal && chkModal.style.display === "flex") {
    if (e.key === "Escape") closeInspectionChecklistModal();
    return;
  }
  const cbModal = document.getElementById("costbook-modal");
  if (cbModal && cbModal.style.display === "flex") {
    if (e.key === "Escape") closeCostBookModal();
    return;
  }
  const gdModal = document.getElementById("guide-modal");
  if (gdModal && gdModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeGuidesModal === "function") closeGuidesModal();
    return;
  }
  const wbsModal = document.getElementById("wbs-modal");
  if (wbsModal && wbsModal.style.display === "flex") {
    if (e.key === "Escape") {
      const wbsMenu = document.getElementById("wbs-actions-menu");
      if (wbsMenu && wbsMenu.style.display === "flex" && typeof toggleWbsActionsMenu === "function") {
        toggleWbsActionsMenu(false);
        return;
      }
      if (typeof stepBackWbsSubView === "function" && stepBackWbsSubView()) return;
      if (typeof goBackWorkspace === "function") goBackWorkspace("3d");
      else if (typeof closeWbsPortfolioModal === "function") closeWbsPortfolioModal();
    }
    return;
  }
  const utModal = document.getElementById("utilities-modal");
  if (utModal && utModal.style.display === "flex") {
    if (e.key === "Escape") {
      if (typeof goBackWorkspace === "function") goBackWorkspace("3d");
      else if (typeof closeUtilitiesModal === "function") closeUtilitiesModal();
    }
    return;
  }
  const fdModal = document.getElementById("field-docs-modal");
  if (fdModal && fdModal.style.display === "flex") {
    if (e.key === "Escape") {
      if (typeof goBackWorkspace === "function") goBackWorkspace("3d");
      else if (typeof closeFieldDocsModal === "function") closeFieldDocsModal();
    }
    return;
  }
  const ecModal = document.getElementById("engcad-modal");
  if (ecModal && ecModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeEngCadModal === "function") closeEngCadModal();
    return;
  }
  if (typing) return;
  const k = e.key.toLowerCase();
  if (["w","a","s","d","q","e","arrowup","arrowdown","arrowleft","arrowright","shift","alt"].includes(k)) {
    if (tag === "SELECT" && k.startsWith("arrow")) return;
    if (tag === "SELECT") act.blur?.();
    e.preventDefault();
    flight = null;
    if (!keysHeld.size) lastFrameTs = performance.now();
    keysHeld.add(k);
    requestRender();
    return;
  }
  if (e.key === "Enter" && typeof SCEN_STATE !== "undefined" && state.leftTab === "planner" && SCEN_STATE.draftPts.length >= 2) {
    e.preventDefault();
    finishBuildDraftRun();
    return;
  }
  if (e.key === "?" && !typing && typeof openGuidesModal === "function") {
    e.preventDefault();
    openGuidesModal();
    return;
  }
  if (e.key === "Escape") {
    if (typeof SCEN_STATE !== "undefined" && SCEN_STATE.moveElementModeId) { cancelMoveProposedElement3D(); }
    else if (typeof SCEN_STATE !== "undefined" && SCEN_STATE.draftPts.length > 0) { cancelBuildDraft(); }
    else if (typeof SCEN_STATE !== "undefined" && state.leftTab === "planner" && SCEN_STATE.activeTool !== "select") { setActiveBuildTool("select"); }
    else if (state.activeLensIdx >= 0 || (state.lensGhostAlpha || 0) > 0.01) closePhotoLensCard();
    else if (state.measureMode) toggleMeasure();
    else if (state.manualIsoSet && state.manualIsoSet.size > 0) { state.manualIsoSet = null; syncVisAndDetailTargets(); if (state.inspectorOpen) syncInspector(); }
    else if (state.isolatedPartId || state.highlightCat) clearPartFilters(true);
    else if (state.selectedPart || state.selectedGroupNode || state.autoXraySet) clearSelectedPart();
    else if (state.explodeAmt > 0.005) setExplodeSlider(0);
    else if (state.secMode > 0) setSectionMode(0);
    else if (state.navMode === "walk") setNavMode("orbit");
    else if (state.inspectorOpen) toggleInspector(false);
    else if (state.leftTab) setLeftTab(null);
  } else if (k === "b") setLeftTab(state.leftTab === "planner" ? null : "planner");
  else if (k === "h") setLeftTab(state.leftTab === "photos" ? null : "photos");
  else if (k === "j") { if (typeof openFieldDocsModal === "function") openFieldDocsModal("docs"); }
  else if (k === "c") captureViewportSnapshotPng();
  else if (k === "x") toggleExplodeQuick();
  else if (k === "u") toggleMepXray();
  else if (k === "i" && (state.explodeAmt > 0.005 || state.selectedPart || state.hoveredPart || state.selectedGroupNode)) {
    if (state.selectedGroupNode) toggleIsolateSelectedGroup();
    else {
      if (!state.selectedPart && state.hoveredPart) selectPart(state.hoveredPart, false);
      if (state.selectedPart) toggleIsolatePart();
    }
  }
  else if (k === "f" && (state.selectedPart || state.selectedGroupNode)) {
    if (state.selectedPart) zoomToSelectedPart(); else zoomToSelectedGroup();
  }
  else if (k === "v") toggleProvenanceTint();
  else if (k === "p") setRenderLens(!state.photoreal);
  else if (k === "o") {
    const gOrder = ["off", "topo", "soil", "legal", "climate"];
    setGisLens(gOrder[(gOrder.indexOf(state.gisLens) + 1) % gOrder.length]);
  }
  else if (k === "l") toggleStoreyPole();
  else if (e.key === "[") setLeftTab(state.leftTab ? null : "explorer");
  else if (e.key === "]") toggleInspector();
  else if (k === "m") toggleMeasure();
  else if (k === "n") snapNorthUp();
  else if (k === "r") {
    const order = ["FULL", "ATTIC", "TOP", "L1", "B1"];
    setArchLevel(order[(order.indexOf(state.archLevel) + 1) % order.length]);
  }
  else if (k === "t") { const o = ["solid","ghost","off"]; setTreeMode(o[(o.indexOf(state.treeMode)+1)%o.length]); }
  else if (k === "g") { const o = ["10","50","100","off"]; setGridMode(o[(o.indexOf(state.gridMode)+1)%o.length]); }
});

window.addEventListener("keyup", e => keysHeld.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keysHeld.clear());
window.addEventListener("resize", () => { syncStoreyPoleUI(); requestRender(); });
window.addEventListener("themechange", () => { sceneDirty = true; requestRender(); });

if (typeof syncParametricPropertyRegistries === "function") syncParametricPropertyRegistries();
if (typeof syncPropertyHeaderBranding === "function") syncPropertyHeaderBranding();
populatePresetSelect();
if (typeof populateScenarioSelect === "function") populateScenarioSelect();
populatePhotoLensSelect();
renderExplorerTree();
syncNavModeButtons();
syncInspector();
syncStoreyPoleUI();
updateTodLabel();
requestRender();

// Opt-in Automated WebGL Explode Stress-Test & Telemetry Suite (?bench=1)
if (typeof window !== "undefined" && window.location && window.location.search.indexOf("bench=1") !== -1) {
  setTimeout(() => {
    try {
      let rebuildCount = 0;
      const origRebuild = rebuildScene;
      rebuildScene = function() { if (!arguments[0]) rebuildCount++; return origRebuild.apply(this, arguments); };

      const heapMB = () => (performance.memory && performance.memory.usedJSHeapSize) ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(1)) : null;
      const baseHeapMB = heapMB();
      const baseGlErr = gl.getError();

      const structIds = ["RM-GARAGE", "STR-02", "STR-03", "STR-04", "STR-05", "STR-06", "STR-07", "STR-08", "STR-09", "STR-11"];
      const structResults = [];
      for (let i = 0; i < structIds.length; i++) {
        const id = structIds[i];
        setExplodeSlider(0, false);
        renderLoop(performance.now());
        selectItem(id, false);
        const t0 = performance.now();
        setExplodeSlider(75, false);
        renderLoop(performance.now());
        const dt = performance.now() - t0;
        structResults.push({
          id,
          buildMs: Number(dt.toFixed(1)),
          hasDelta: !!glBufs.hasDelta,
          glErr: gl.getError(),
          opaqueVerts: glBufs.opaqueCount,
          cadVerts: glBufs.cadLineCount,
          parts: partPickBoxes.length,
          fasteners: fastenerData.length >> 3
        });
      }

      // Test .insp-exp-slider survival across 0% -> 35% -> 80% drag
      selectItem("RM-GARAGE", false);
      state.inspectorOpen = true;
      state.inspectorTab = "asm";
      setExplodeSlider(0, false);
      syncInspector();
      const slBefore = document.querySelector(".insp-exp-slider");
      setExplodeSlider(35, false, true);
      setExplodeSlider(80, false, true);
      const sliderSurvived = (slBefore !== null && document.querySelector(".insp-exp-slider") === slBefore);
      flushDeferredInspectorSync();

      // 200-frame continuous GPU Slider Scrub on STR-01 House (heaviest building!)
      selectItem("RM-GARAGE", false);
      setExplodeSlider(5, false);
      flight = null;
      state.target = { x: -175, y: 606, z: 11.5 };
      state.dist = 102;
      state.az = 0.56;
      state.el = 0.42;
      renderLoop(performance.now());

      rebuildCount = 0;
      const scrubStart = performance.now();
      for (let s = 0; s < 200; s++) {
        const v = s < 95 ? (5 + s) : (s < 190 ? (100 - (s - 95)) : (5 + (s - 190) * 7));
        setExplodeSlider(v, false, true);
        renderLoop(performance.now());
      }
      gl.finish();
      const scrubTotalMs = performance.now() - scrubStart;
      const scrubRebuilds = rebuildCount;
      const postScrubHeapMB = heapMB();
      const scrubGlErr = gl.getError();

      // 400-raycast 20x20 viewport hover grid on exploded STR-01 House @ 75%
      setExplodeSlider(75, false);
      flight = null;
      state.target = { x: -175, y: 606, z: 11.5 };
      state.dist = 102;
      state.az = 0.56;
      state.el = 0.42;
      renderLoop(performance.now());
      const rect = glCanvas.getBoundingClientRect();
      let partHits = 0, fastHits = 0;
      const rayStart = performance.now();
      for (let gx = 0; gx < 20; gx++) {
        for (let gy = 0; gy < 20; gy++) {
          const sx = rect.width * (0.18 + 0.64 * (gx / 19));
          const sy = rect.height * (0.18 + 0.64 * (gy / 19));
          const h = pickAt(sx, sy);
          if (h && h.part) {
            if (h.part.isFastener) fastHits++;
            else partHits++;
          }
        }
      }
      const rayTotalMs = performance.now() - rayStart;

      // Photoreal shadow map + Isolate check on exploded House
      setRenderLens(true);
      renderLoop(performance.now());
      const photoGlErr = gl.getError();
      setRenderLens(false);
      state.inspectorOpen = false;
      syncStoreyPoleUI();
      renderLoop(performance.now());

      const report = {
        allDeltaParityOK: structResults.every(r => r.hasDelta && r.glErr === 0),
        baseGlErr,
        scrubGlErr,
        photoGlErr,
        sliderSurvived,
        baseHeapMB,
        postScrubHeapMB,
        house200ScrubTotalMs: Number(scrubTotalMs.toFixed(1)),
        houseScrubMsPerFrame: Number((scrubTotalMs / 200).toFixed(2)),
        houseRebuildsDuring200Scrub: scrubRebuilds,
        ray400TotalMs: Number(rayTotalMs.toFixed(2)),
        rayMsPerPick: Number((rayTotalMs / 400).toFixed(3)),
        rayPartHits: partHits,
        rayFastHits: fastHits,
        structures: structResults
      };
      const pre = document.createElement("pre");
      pre.id = "bench-report";
      pre.style.cssText = "position:fixed;bottom:34px;left:54px;z-index:9999;max-width:460px;max-height:220px;overflow:auto;background:rgba(15,23,42,0.92);color:#34d399;border:1px solid #10b981;border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.35;pointer-events:auto;";
      pre.textContent = JSON.stringify(report, null, 2);
      document.body.appendChild(pre);
    } catch (err) {
      const pre = document.createElement("pre");
      pre.id = "bench-report";
      pre.textContent = "BENCH_ERROR: " + (err && err.stack ? err.stack : String(err));
      document.body.appendChild(pre);
    }
  }, 700);
} else if (typeof location !== "undefined" && /[?&]verify=(1|post)\b/.test(location.search)) {
  setTimeout(() => {
    const pre = document.createElement("pre");
    pre.id = "verify-report";
    pre.style.cssText = "position:fixed;bottom:34px;left:54px;z-index:9999;max-width:760px;max-height:420px;overflow:auto;background:rgba(15,23,42,0.94);color:#bbf7d0;border:1px solid #16a34a;border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.35;pointer-events:auto;white-space:pre-wrap;";
    try {
      const ps = getProvenanceSummary();
      const zoneStats = Array.from(ps.byZone.values()).map(z => ({ zone: clashZoneLabel(z.parentId), id: z.parentId, verified: z.verified.length, partial: z.partial.length, predicted: z.predicted.length, standard: z.standard.length }));
      pre.textContent = JSON.stringify({ counts: ps.counts, pctVerified: ps.pctVerified, total: ps.total, zones: zoneStats }) + "\n\n" + buildFullShotListText();
      if (/[?&]verify=post\b/.test(location.search) && location.protocol.startsWith("http")) {
        fetch("/__verify_report", { method: "POST", body: pre.textContent }).catch(() => {});
      }
    } catch (err) {
      pre.textContent = "VERIFY_ERROR: " + (err && err.stack ? err.stack : String(err));
    }
    document.body.appendChild(pre);
  }, 700);
} else if (typeof location !== "undefined" && /[?&]clash=(1|post)\b/.test(location.search)) {
  setTimeout(() => {
    const pre = document.createElement("pre");
    pre.id = "clash-report";
    pre.style.cssText = "position:fixed;bottom:34px;left:54px;z-index:9999;max-width:760px;max-height:420px;overflow:auto;background:rgba(15,23,42,0.94);color:#fde68a;border:1px solid #f59e0b;border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.35;pointer-events:auto;white-space:pre-wrap;";
    try {
      const rep = runPropertyClashDetection(true);
      const lines = rep.clashes.map(c => `[${c.sev}] ${c.rule} | ${c.zone} | ${c.aPid} | ${c.aName} <-> ${c.bLabel} | pt=${c.pt.map(v => v.toFixed(2)).join(",")}`);
      pre.textContent = JSON.stringify({ ms: rep.ms, counts: rep.counts, checked: rep.checked }) + "\n" + lines.join("\n");
      if (/[?&]clash=post\b/.test(location.search) && location.protocol.startsWith("http")) {
        fetch("/__clash_report", { method: "POST", body: pre.textContent }).catch(() => {});
      }
    } catch (err) {
      pre.textContent = "CLASH_ERROR: " + (err && err.stack ? err.stack : String(err));
    }
    document.body.appendChild(pre);
  }, 700);
} else if (typeof location !== "undefined" && /[?&]walktest=/.test(location.search)) {
  setTimeout(() => {
    const isXray = /[?&]walktest=xray\b/.test(location.search);
    const ePt = (typeof houseXY === "function" && typeof HW === "function" && typeof HN === "function") ? houseXY(-HW(206.4), HN(558.8)) : [-30, 45];
    const lPt = (typeof houseXY === "function" && typeof HW === "function" && typeof HN === "function") ? houseXY(-HW(230.0), HN(559.8)) : [-50, 45];
    const dx = lPt[0] - ePt[0], dy = lPt[1] - ePt[1];
    flight = null;
    state.navMode = "walk";
    state.ortho = false;
    state.eye = { x: ePt[0], y: ePt[1], z: 5.95, yaw: Math.atan2(-dx, dy), pitch: -0.055 };
    state.layers.mepXray = isXray;
    const chkMep = document.getElementById("chk-mep-xray");
    if (chkMep) chkMep.checked = isXray;
    syncNavModeButtons();
    sceneDirty = true;
    shadowDirty = true;
    renderLoop(performance.now());
  }, 350);
}
