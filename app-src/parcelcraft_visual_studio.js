// ============================================================================
// PART 1C: DIRECT 3D EDITING, SATELLITE CALIBRATOR, 2D FLOORPLAN & INTAKE INBOX
// ============================================================================

function _vsRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _vsEsc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------- A. Pro Tools Popover ----------
function toggleProToolsMenu(force) {
  const menu = document.getElementById("pro-tools-menu");
  const btn = document.getElementById("btn-pro-tools");
  if (!menu) return false;
  const open = typeof force === "boolean" ? force : (menu.style.display !== "flex");
  menu.style.display = open ? "flex" : "none";
  if (btn) btn.setAttribute("data-active", open ? "true" : "false");
  return open;
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("mousedown", (e) => {
    const wrap = document.getElementById("pro-tools-wrap");
    const menu = document.getElementById("pro-tools-menu");
    if (!wrap || !menu || menu.style.display !== "flex") return;
    if (wrap.contains && !wrap.contains(e.target)) {
      toggleProToolsMenu(false);
    }
  });
}

// ---------- B. Direct 3D Structure Manipulation (Move / Resize / Rotate + Undo) ----------
const _vsR = _vsRoot();
if (!_vsR.__pcStructEdit) {
  _vsR.__pcStructEdit = {
    active: false,
    structId: null,
    dragMode: null, // "move" | "resize" | null
    cornerIdx: -1,
    startPt: null,
    origStruct: null,
    undoStack: []
  };
}

function _getEditableStructById(id) {
  if (!id || typeof getPropertyStructuresList !== "function") return null;
  return getPropertyStructuresList().find((s) => String(s.id) === String(id)) || null;
}

function _saveEditableStructRecord(updated, syncScene = true) {
  if (!updated || typeof getPropertyStructuresList !== "function" || typeof setPropertyStructuresList !== "function") return null;
  const list = [...getPropertyStructuresList()];
  const idx = list.findIndex((s) => String(s.id) === String(updated.id));
  if (idx < 0) return null;
  list[idx] = updated;
  setPropertyStructuresList(list);
  const root = _vsRoot();
  if (typeof root.__savePropertyStructureRemote === "function") {
    root.__savePropertyStructureRemote(updated);
  }
  if (syncScene) {
    if (typeof syncParametricPropertyRegistries === "function" && typeof getActivePropertyProfile === "function") {
      syncParametricPropertyRegistries(getActivePropertyProfile(), list);
    }
    if (typeof populatePresetSelect === "function") populatePresetSelect();
    if (typeof sceneDirty !== "undefined") sceneDirty = true;
    if (typeof shadowDirty !== "undefined") shadowDirty = true;
    if (typeof requestRender === "function") requestRender();
  }
  _updateDirectEditBanner();
  return updated;
}

function _updateDirectEditBanner() {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.active) return;
  const s = _getEditableStructById(st.structId);
  const titleEl = document.getElementById("se-title");
  const subEl = document.getElementById("se-sub");
  if (!s) return;
  if (titleEl) titleEl.textContent = `Editing ${s.name || s.id} in 3D`;
  if (subEl) {
    const sf = Math.round(Number(s.widthFt || 0) * Number(s.lengthFt || 0));
    subEl.textContent = `Pos: W=${Number(s.xFt || 0).toFixed(1)}', N=${Number(s.yFt || 0).toFixed(1)}' · Size: ${Number(s.widthFt || 0).toFixed(1)}'×${Number(s.lengthFt || 0).toFixed(1)}' (${sf} sq ft) · Angle: ${Number(s.rotDeg || 0).toFixed(0)}° · Drag corners/center or R to rotate`;
  }
}

function applyDirectStructureTransform(structId, patch, pushUndo = true) {
  const cur = _getEditableStructById(structId);
  if (!cur || !patch || typeof patch !== "object") return null;
  const st = _vsRoot().__pcStructEdit;
  if (pushUndo && st) {
    st.undoStack.push(JSON.parse(JSON.stringify(cur)));
    if (st.undoStack.length > 30) st.undoStack.shift();
  }
  const nextW = patch.widthFt !== undefined ? Math.max(6, Number(Number(patch.widthFt).toFixed(1))) : Number(cur.widthFt || 20);
  const nextL = patch.lengthFt !== undefined ? Math.max(6, Number(Number(patch.lengthFt).toFixed(1))) : Number(cur.lengthFt || 20);
  const nextX = patch.xFt !== undefined ? Number(Number(patch.xFt).toFixed(1)) : Number(cur.xFt || 0);
  const nextY = patch.yFt !== undefined ? Number(Number(patch.yFt).toFixed(1)) : Number(cur.yFt || 0);
  const nextRot = patch.rotDeg !== undefined ? (((Number(patch.rotDeg) % 360) + 360) % 360) : Number(cur.rotDeg || 0);

  let nextMeta = {};
  try { nextMeta = JSON.parse(cur.metaJson || "{}") || {}; } catch (e) {}
  nextMeta.grossSqFt = Math.round(nextW * nextL);

  const nextObj = {
    ...cur,
    xFt: nextX,
    yFt: nextY,
    widthFt: nextW,
    lengthFt: nextL,
    rotDeg: Number(nextRot.toFixed(1)),
    metaJson: JSON.stringify(nextMeta)
  };
  return _saveEditableStructRecord(nextObj, true);
}

function undoDirectStructureTransform() {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.undoStack.length) return false;
  const prev = st.undoStack.pop();
  if (!prev) return false;
  _saveEditableStructRecord(prev, true);
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Undid Edit", `Restored ${prev.name || prev.id} geometry`, { hideFileActions: true });
  }
  return true;
}

function startDirectEditStructure3D(structId) {
  const s = _getEditableStructById(structId);
  if (!s) return false;
  if (typeof cancelMapPlacementMode === "function") cancelMapPlacementMode();
  if (typeof closePropertyHubModal === "function") closePropertyHubModal();
  const st = _vsRoot().__pcStructEdit;
  st.active = true;
  st.structId = s.id;
  st.dragMode = null;
  st.cornerIdx = -1;
  st.startPt = null;
  st.origStruct = null;

  const banner = document.getElementById("struct-edit-banner");
  if (banner) banner.style.display = "flex";
  if (typeof selectItem === "function") selectItem(s.id, true);
  _updateDirectEditBanner();
  if (typeof requestRender === "function") requestRender();
  return true;
}

function rotateDirectStructureUI(deltaDeg = 15) {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.active || !st.structId) return 0;
  const cur = _getEditableStructById(st.structId);
  if (!cur) return 0;
  const nextRot = (((Number(cur.rotDeg || 0) + Number(deltaDeg || 15)) % 360) + 360) % 360;
  const res = applyDirectStructureTransform(st.structId, { rotDeg: nextRot }, true);
  return res ? res.rotDeg : nextRot;
}

function stopDirectEditStructure3D() {
  const st = _vsRoot().__pcStructEdit;
  if (!st) return;
  st.active = false;
  st.dragMode = null;
  st.origStruct = null;
  const banner = document.getElementById("struct-edit-banner");
  if (banner) banner.style.display = "none";
  if (typeof glCanvas !== "undefined" && glCanvas && glCanvas.style) {
    glCanvas.style.cursor = "grab";
  }
  if (typeof requestRender === "function") requestRender();
}

function getDirectEditHandles2D() {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.active || !st.structId || typeof projectPt2D !== "function") return null;
  const s = _getEditableStructById(st.structId);
  if (!s) return null;
  const cx = Number(s.xFt || 0);
  const cy = Number(s.yFt || 0);
  const hw = Math.max(4, Number(s.widthFt || 24)) * 0.5;
  const hl = Math.max(4, Number(s.lengthFt || 24)) * 0.5;
  const rad = ((Number(s.rotDeg || 0)) * Math.PI) / 180;
  const rotPt = (lx, ly) => {
    const wx = cx + lx * Math.cos(rad) - ly * Math.sin(rad);
    const wy = cy + lx * Math.sin(rad) + ly * Math.cos(rad);
    return { wx, wy, scr: projectPt2D(-wx, wy, 0.45) };
  };
  return {
    struct: s,
    center: { wx: cx, wy: cy, scr: projectPt2D(-cx, cy, Math.max(1.5, Number(s.eaveFt || 8) * 0.5)) },
    rotHandle: rotPt(0, hl + 12),
    frontMid: rotPt(0, -hl),
    sideMid: rotPt(hw, 0),
    corners: [rotPt(-hw, -hl), rotPt(hw, -hl), rotPt(hw, hl), rotPt(-hw, hl)]
  };
}

function handleDirectEditMouseDown(sx, sy, shiftKey) {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.active || !st.structId || typeof screenToGround !== "function") return false;
  const handles = getDirectEditHandles2D();
  if (!handles) return false;
  if (handles.rotHandle && handles.rotHandle.scr && Math.hypot(handles.rotHandle.scr.x - sx, handles.rotHandle.scr.y - sy) <= 15) {
    const gpt = screenToGround(sx, sy);
    if (!gpt) return false;
    st.dragMode = "rotate";
    st.cornerIdx = -1;
    st.startPt = { w: -gpt.x, n: gpt.y };
    st.origStruct = JSON.parse(JSON.stringify(handles.struct));
    st.undoStack.push(JSON.parse(JSON.stringify(handles.struct)));
    if (typeof glCanvas !== "undefined" && glCanvas) glCanvas.style.cursor = "grabbing";
    return true;
  }
  for (let i = 0; i < handles.corners.length; i++) {
    const c = handles.corners[i];
    if (c.scr && Math.hypot(c.scr.x - sx, c.scr.y - sy) <= 14) {
      const gpt = screenToGround(sx, sy);
      if (!gpt) return false;
      st.dragMode = "resize";
      st.cornerIdx = i;
      st.startPt = { w: -gpt.x, n: gpt.y };
      st.origStruct = JSON.parse(JSON.stringify(handles.struct));
      st.undoStack.push(JSON.parse(JSON.stringify(handles.struct)));
      if (typeof glCanvas !== "undefined" && glCanvas) glCanvas.style.cursor = "nwse-resize";
      return true;
    }
  }
  if (handles.center.scr && Math.hypot(handles.center.scr.x - sx, handles.center.scr.y - sy) <= 18) {
    const gpt = screenToGround(sx, sy);
    if (!gpt) return false;
    st.dragMode = "move";
    st.startPt = { w: -gpt.x, n: gpt.y };
    st.origStruct = JSON.parse(JSON.stringify(handles.struct));
    st.undoStack.push(JSON.parse(JSON.stringify(handles.struct)));
    if (typeof glCanvas !== "undefined" && glCanvas) glCanvas.style.cursor = "move";
    return true;
  }
  return false;
}

function handleDirectEditMouseMove(sx, sy, shiftKey) {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.active || !st.dragMode || !st.origStruct || typeof screenToGround !== "function") return false;
  const gpt = screenToGround(sx, sy);
  if (!gpt) return true;
  const snap = shiftKey ? 0.5 : 1.0;
  const curW = Math.round((-gpt.x) / snap) * snap;
  const curN = Math.round((gpt.y) / snap) * snap;
  const orig = st.origStruct;

  if (st.dragMode === "move") {
    const dw = curW - st.startPt.w;
    const dn = curN - st.startPt.n;
    applyDirectStructureTransform(orig.id, {
      xFt: Number(orig.xFt || 0) + dw,
      yFt: Number(orig.yFt || 0) + dn
    }, false);
  } else if (st.dragMode === "rotate") {
    const dx = curW - Number(orig.xFt || 0);
    const dy = curN - Number(orig.yFt || 0);
    const angDeg = (Math.atan2(-dx, dy) * 180) / Math.PI;
    const step = shiftKey ? 5 : 15;
    const snapped = (((Math.round(angDeg / step) * step) % 360) + 360) % 360;
    applyDirectStructureTransform(orig.id, { rotDeg: snapped }, false);
  } else if (st.dragMode === "resize") {
    const rad = ((Number(orig.rotDeg || 0)) * Math.PI) / 180;
    const dx = curW - Number(orig.xFt || 0);
    const dy = curN - Number(orig.yFt || 0);
    const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
    const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);
    applyDirectStructureTransform(orig.id, {
      widthFt: Math.max(6, Math.round((Math.abs(lx) * 2) / snap) * snap),
      lengthFt: Math.max(6, Math.round((Math.abs(ly) * 2) / snap) * snap)
    }, false);
  }
  return true;
}

function handleDirectEditMouseUp() {
  const st = _vsRoot().__pcStructEdit;
  if (!st || !st.dragMode) return false;
  st.dragMode = null;
  st.cornerIdx = -1;
  st.origStruct = null;
  if (typeof glCanvas !== "undefined" && glCanvas && glCanvas.style) glCanvas.style.cursor = "grab";
  return true;
}

function drawDirectEditHUD(W, H, light) {
  const handles = getDirectEditHandles2D();
  if (!handles || typeof ctx === "undefined" || !ctx) return;
  const validCorners = handles.corners.map((c) => c.scr).filter(Boolean);
  ctx.save();
  if (validCorners.length === 4) {
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.6;
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.beginPath();
    ctx.moveTo(validCorners[0].x, validCorners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(validCorners[i].x, validCorners[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    validCorners.forEach((p) => {
      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }
  if (handles.rotHandle && handles.rotHandle.scr && handles.center.scr) {
    const rp = handles.rotHandle.scr;
    const topMid = (handles.corners[2] && handles.corners[2].scr && handles.corners[3] && handles.corners[3].scr)
      ? { x: 0.5 * (handles.corners[2].scr.x + handles.corners[3].scr.x), y: 0.5 * (handles.corners[2].scr.y + handles.corners[3].scr.y) }
      : handles.center.scr;
    ctx.strokeStyle = "#a855f7";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(topMid.x, topMid.y);
    ctx.lineTo(rp.x, rp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#a855f7";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const drawPill = (pt, text, fg, bg) => {
    if (!pt) return;
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    const tw = ctx.measureText(text).width + 10;
    ctx.fillStyle = bg || "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(pt.x - tw * 0.5, pt.y - 9, tw, 17);
    ctx.fillStyle = fg || "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, pt.x, pt.y);
  };
  const s = handles.struct;
  const wVal = Math.round(Number(s.widthFt || 0));
  const lVal = Math.round(Number(s.lengthFt || 0));
  const sqFt = Math.round(wVal * lVal);
  const rotDeg = Math.round(Number(s.rotDeg || 0));
  if (handles.frontMid && handles.frontMid.scr) {
    drawPill({ x: handles.frontMid.scr.x, y: handles.frontMid.scr.y + 14 }, `${wVal}'-0"`, "#7dd3fc");
  }
  if (handles.sideMid && handles.sideMid.scr) {
    drawPill({ x: handles.sideMid.scr.x + 22, y: handles.sideMid.scr.y }, `${lVal}'-0"`, "#7dd3fc");
  }
  if (handles.center.scr) {
    const cp = handles.center.scr;
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPill({ x: cp.x, y: cp.y - 20 }, `${wVal}' × ${lVal}' · ${sqFt.toLocaleString()} sq ft · Rot ${rotDeg}°`, "#fde68a");
  }
  ctx.restore();
}

// ---------- C. Satellite / Drone Overlay 2-Point Scale Calibrator ----------
let _satCalState = {
  b64: "",
  imgW: 1000,
  imgH: 1000,
  imgObj: null,
  pts: [] // normalized [{ nx, ny }] on image
};

function computeCalibratedLotDimensions(imgW, imgH, p1, p2, knownDistFt) {
  const w = Math.max(1, Number(imgW || 1));
  const h = Math.max(1, Number(imgH || 1));
  const distFt = Number(knownDistFt || 0);
  if (!p1 || !p2 || !(distFt > 0)) return null;
  const x1 = p1.x !== undefined ? Number(p1.x) : Number(p1.nx || 0) * w;
  const y1 = p1.y !== undefined ? Number(p1.y) : Number(p1.ny || 0) * h;
  const x2 = p2.x !== undefined ? Number(p2.x) : Number(p2.nx || 0) * w;
  const y2 = p2.y !== undefined ? Number(p2.y) : Number(p2.ny || 0) * h;
  const pxDist = Math.hypot(x2 - x1, y2 - y1);
  if (!(pxDist > 0.5)) return null;
  const ftPerPx = distFt / pxDist;
  const lotWidthFt = Math.round(w * ftPerPx);
  const lotDepthFt = Math.round(h * ftPerPx);
  const acreage = Number(((lotWidthFt * lotDepthFt) / 43560).toFixed(2));
  return {
    pxDist: Number(pxDist.toFixed(2)),
    ftPerPx: Number(ftPerPx.toFixed(4)),
    lotWidthFt,
    lotDepthFt,
    acreage
  };
}

function prepareSatCalibratorForDock() {
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {};
  const b64 = prof.aerialB64 || _vsRoot().GROUND_JPG_B64 || "";
  _satCalState.b64 = b64;
  _satCalState.pts = [];
  _satCalState.imgObj = null;
  if (b64 && typeof Image !== "undefined") {
    const im = new Image();
    im.onload = () => {
      _satCalState.imgW = im.naturalWidth || 1000;
      _satCalState.imgH = im.naturalHeight || 1000;
      _satCalState.imgObj = im;
      renderSatCalCanvas();
    };
    im.src = `data:image/jpeg;base64,${b64}`;
  }
  renderSatCalCanvas();
}

function openSatCalibratorModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setPropertyHubTab === "function") {
    setPropertyHubTab("land", "satcal");
    setActiveWorkspace("properties");
    return;
  }
  const modal = document.getElementById("sat-cal-modal");
  if (!modal) return;
  modal.style.display = "flex";
  prepareSatCalibratorForDock();
}

function closeSatCalibratorModal() {
  if (typeof isModalDocked === "function" && isModalDocked("sat-cal-modal")) {
    if (typeof setPropLandModeUI === "function") setPropLandModeUI("features");
    else if (typeof setPropertyHubTab === "function") setPropertyHubTab("land", "features");
    return;
  }
  const modal = document.getElementById("sat-cal-modal");
  if (modal) modal.style.display = "none";
}

function resetSatCalPoints() {
  _satCalState.pts = [];
  renderSatCalCanvas();
}

function onSatCalFileSelected(inp) {
  const file = inp && inp.files && inp.files[0];
  if (!file || typeof FileReader === "undefined") return;
  const reader = new FileReader();
  reader.onload = () => {
    const url = String(reader.result || "");
    const b64 = url.includes(";base64,") ? url.split(";base64,")[1] : url;
    _satCalState.b64 = b64;
    _satCalState.pts = [];
    if (typeof Image !== "undefined") {
      const im = new Image();
      im.onload = () => {
        _satCalState.imgW = im.naturalWidth || 1000;
        _satCalState.imgH = im.naturalHeight || 1000;
        _satCalState.imgObj = im;
        renderSatCalCanvas();
      };
      im.src = url;
    } else {
      renderSatCalCanvas();
    }
  };
  reader.readAsDataURL(file);
}

function onSatCalCanvasClick(evt) {
  const cv = document.getElementById("sat-cal-canvas");
  if (!cv) return;
  const rect = cv.getBoundingClientRect();
  if (!(rect.width > 0 && rect.height > 0)) return;
  const nx = Math.max(0, Math.min(1, (evt.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (evt.clientY - rect.top) / rect.height));
  if (_satCalState.pts.length >= 2) _satCalState.pts = [];
  _satCalState.pts.push({ nx, ny });
  renderSatCalCanvas();
}

function renderSatCalCanvas() {
  const cv = document.getElementById("sat-cal-canvas");
  const readout = document.getElementById("sat-cal-readout");
  if (!cv) return;
  if (!cv.__satBound) {
    cv.__satBound = true;
    cv.addEventListener("click", onSatCalCanvasClick);
  }
  const c2 = cv.getContext("2d");
  if (!c2) return;
  const W = cv.width, H = cv.height;
  c2.clearRect(0, 0, W, H);
  if (_satCalState.imgObj) {
    c2.drawImage(_satCalState.imgObj, 0, 0, W, H);
  } else {
    const isLight = typeof document !== "undefined" && document.documentElement.classList.contains("light");
    c2.fillStyle = isLight ? "#f8fafc" : "#0f172a";
    c2.fillRect(0, 0, W, H);
    c2.strokeStyle = isLight ? "#e2e8f0" : "#1e293b";
    c2.lineWidth = 1;
    for (let x = 0; x <= W; x += 38) { c2.beginPath(); c2.moveTo(x, 0); c2.lineTo(x, H); c2.stroke(); }
    for (let y = 0; y <= H; y += 38) { c2.beginPath(); c2.moveTo(0, y); c2.lineTo(W, y); c2.stroke(); }
    c2.fillStyle = isLight ? "#475467" : "#94a3b8";
    c2.font = "500 13px -apple-system, sans-serif";
    c2.textAlign = "center";
    c2.fillText("Choose a satellite or drone photo above, or click two reference points on this grid", W * 0.5, H * 0.5);
  }

  _satCalState.pts.forEach((p, idx) => {
    const px = p.nx * W, py = p.ny * H;
    c2.fillStyle = idx === 0 ? "#10b981" : "#f59e0b";
    c2.strokeStyle = "#ffffff";
    c2.lineWidth = 2;
    c2.beginPath();
    c2.arc(px, py, 6, 0, Math.PI * 2);
    c2.fill();
    c2.stroke();
  });

  if (_satCalState.pts.length === 2) {
    const [p1, p2] = _satCalState.pts;
    c2.strokeStyle = "#38bdf8";
    c2.lineWidth = 2.5;
    c2.beginPath();
    c2.moveTo(p1.nx * W, p1.ny * H);
    c2.lineTo(p2.nx * W, p2.ny * H);
    c2.stroke();
    const knownDist = Number(document.getElementById("sat-cal-dist")?.value || 100) || 100;
    const calc = computeCalibratedLotDimensions(_satCalState.imgW, _satCalState.imgH, p1, p2, knownDist);
    if (calc && readout) {
      readout.innerHTML = `<strong style="color:#10b981;">Calibrated!</strong> Span = ${knownDist}' (${calc.pxDist} px, ${calc.ftPerPx} ft/px) &rarr; Lot Width <strong>${calc.lotWidthFt}'</strong> × Depth <strong>${calc.lotDepthFt}'</strong> (~<strong>${calc.acreage} acres</strong>)`;
    }
  } else if (readout) {
    readout.textContent = _satCalState.pts.length === 1
      ? "Point 1 set! Now click Point 2 at the opposite end of your known measurement."
      : "Click Point 1 and Point 2 along a known distance (e.g., barn wall or driveway) to scale your lot automatically.";
  }
}

function applySatCalibrationUI() {
  if (_satCalState.pts.length !== 2) {
    if (typeof showDesktopToast === "function") showDesktopToast("Pick 2 Points", "Click two reference points on the image first.", { hideFileActions: true });
    return;
  }
  const knownDist = Number(document.getElementById("sat-cal-dist")?.value || 100) || 100;
  const calc = computeCalibratedLotDimensions(_satCalState.imgW, _satCalState.imgH, _satCalState.pts[0], _satCalState.pts[1], knownDist);
  if (!calc || typeof getActivePropertyProfile !== "function" || typeof setActivePropertyProfile !== "function") return;
  const nextProf = {
    ...getActivePropertyProfile(),
    lotWidthFt: calc.lotWidthFt,
    lotDepthFt: calc.lotDepthFt,
    acreage: calc.acreage,
    aerialB64: _satCalState.b64 || getActivePropertyProfile().aerialB64 || ""
  };
  setActivePropertyProfile(nextProf, true);
  if (nextProf.aerialB64) {
    _vsRoot().GROUND_JPG_B64 = nextProf.aerialB64;
    if (typeof loadBaseOrthoTexture === "function") {
      loadBaseOrthoTexture(nextProf.aerialB64, (t) => {
        if (typeof groundGisTex !== "undefined") groundGisTex = t;
        if (typeof requestRender === "function") requestRender();
      });
    }
  }
  if (typeof sceneDirty !== "undefined") sceneDirty = true;
  if (typeof requestRender === "function") requestRender();
  closeSatCalibratorModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Satellite Calibrated", `Lot scaled to ${calc.lotWidthFt}'×${calc.lotDepthFt}' (~${calc.acreage} ac)`, { hideFileActions: true });
  }
}

// ---------- D. Interactive 2D Interior Floor Plan & Room Sketcher ----------
let _fpState = {
  structId: "",
  level: "L1",
  tool: "draw", // "draw" | "select" | "door" | "outlet" | "plumbing"
  selectedRoomId: null,
  dragStartFt: null,
  dragCurFt: null
};

function createRoomFromCanvasRect(structId, level, name, rectFt) {
  if (!rectFt || typeof getPropertyRoomsList !== "function" || typeof savePropertyRoomsList !== "function") return null;
  const w = Math.max(4, Math.round(Number(rectFt.widthFt || rectFt.w || 10)));
  const l = Math.max(4, Math.round(Number(rectFt.lengthFt || rectFt.l || 10)));
  const xFt = Number(Number(rectFt.xFt || rectFt.x || 0).toFixed(1));
  const yFt = Number(Number(rectFt.yFt || rectFt.y || 0).toFixed(1));
  const list = [...getPropertyRoomsList()];
  const room = {
    id: `RM-${Date.now().toString().slice(-4)}-${list.length + 1}`,
    structId: String(structId || "STR-01"),
    level: String(level || "L1"),
    name: String(name || `Room ${list.length + 1}`).trim(),
    xFt,
    yFt,
    widthFt: w,
    lengthFt: l,
    ceilingFt: level === "B1" ? 7.5 : 8.5,
    floorType: level === "B1" ? "Concrete" : "Standard",
    fixtures: [],
    notes: "Sketched in 2D Floor Plan"
  };
  list.push(room);
  savePropertyRoomsList(list, true);
  return room;
}

function moveRoomInFloorplan(roomId, dxFt, dyFt) {
  if (!roomId || typeof getPropertyRoomsList !== "function" || typeof savePropertyRoomsList !== "function") return null;
  const list = [...getPropertyRoomsList()];
  const idx = list.findIndex((r) => r.id === roomId);
  if (idx < 0) return null;
  const cur = list[idx];
  const next = {
    ...cur,
    xFt: Number((Number(cur.xFt || 0) + Number(dxFt || 0)).toFixed(1)),
    yFt: Number((Number(cur.yFt || 0) + Number(dyFt || 0)).toFixed(1))
  };
  list[idx] = next;
  savePropertyRoomsList(list, true);
  return next;
}

function addFloorplanFixture(roomId, fixture) {
  if (!roomId || !fixture || typeof getPropertyRoomsList !== "function" || typeof savePropertyRoomsList !== "function") return null;
  const list = [...getPropertyRoomsList()];
  const idx = list.findIndex((r) => r.id === roomId);
  if (idx < 0) return null;
  const cur = list[idx];
  const fixtures = Array.isArray(cur.fixtures) ? [...cur.fixtures] : [];
  const rec = {
    id: `FX-${Date.now().toString().slice(-4)}`,
    kind: String(fixture.kind || "door"),
    label: String(fixture.label || fixture.kind || "Door"),
    rx: Number(fixture.rx || 0),
    ry: Number(fixture.ry || 0)
  };
  fixtures.push(rec);
  const next = {
    ...cur,
    fixtures,
    notes: `${fixtures.length} fixture(s): ${fixtures.map((f) => f.label).join(", ")}`
  };
  list[idx] = next;
  savePropertyRoomsList(list, true);
  return next;
}

function _getFpStructAndMetrics() {
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  if (!structs.length) return null;
  const s = structs.find((x) => x.id === _fpState.structId) || structs[0];
  _fpState.structId = s.id;
  const sw = Math.max(12, Number(s.widthFt || 32));
  const sl = Math.max(12, Number(s.lengthFt || 32));
  const cv = document.getElementById("fp-sketch-canvas");
  const W = cv ? cv.width : 630;
  const H = cv ? cv.height : 440;
  const pad = 34;
  const scale = Math.min((W - pad * 2) / sw, (H - pad * 2) / sl);
  const ox = (W - sw * scale) * 0.5;
  const oy = (H - sl * scale) * 0.5;
  return { s, sw, sl, scale, ox, oy, W, H };
}

function prepareFloorplanSketcherForDock(structId) {
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  if (!structs.length) return false;
  _fpState.structId = structId && structs.some((s) => s.id === structId) ? structId : (_fpState.structId && structs.some((s) => s.id === _fpState.structId) ? _fpState.structId : structs[0].id);
  _fpState.selectedRoomId = null;
  const sel = document.getElementById("fp-struct-select");
  if (sel) {
    sel.innerHTML = structs.map((s) => `<option value="${_vsEsc(s.id)}" ${s.id === _fpState.structId ? "selected" : ""}>${_vsEsc(s.name)} (${s.widthFt}'×${s.lengthFt}')</option>`).join("");
  }
  const lvlSel = document.getElementById("fp-level-select");
  if (lvlSel) {
    const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
    const fpMap = {
      L1: isSimple ? "Main Floor" : "Main Floor (L1)",
      L2: isSimple ? "Second Floor" : "Second Floor (L2)",
      ATTIC: "Attic / Loft",
      B1: isSimple ? "Basement" : "Basement (B1)",
      GARAGE: "Garage"
    };
    Array.from(lvlSel.options || []).forEach((opt) => {
      if (opt && fpMap[opt.value]) opt.textContent = fpMap[opt.value];
    });
    lvlSel.value = _fpState.level;
  }
  _bindFpCanvasEvents();
  setFloorplanTool(_fpState.tool);
  return true;
}

function openFloorplanSketcherModal(structId) {
  if (structId) {
    const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
    if (structs.some((s) => s.id === structId)) _fpState.structId = structId;
  }
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setPropertyHubTab === "function") {
    setPropertyHubTab("rooms", "sketch");
    setActiveWorkspace("properties");
    return;
  }
  const modal = document.getElementById("floorplan-modal");
  if (!modal) return;
  if (!prepareFloorplanSketcherForDock(structId)) return;
  modal.style.display = "flex";
}

function closeFloorplanSketcherModal() {
  if (typeof isModalDocked === "function" && isModalDocked("floorplan-modal")) {
    if (typeof setPropRoomsModeUI === "function") setPropRoomsModeUI("list");
    else if (typeof setPropertyHubTab === "function") setPropertyHubTab("rooms", "list");
    return;
  }
  const modal = document.getElementById("floorplan-modal");
  if (modal) modal.style.display = "none";
}

function onFpStructLevelChange() {
  _fpState.structId = document.getElementById("fp-struct-select")?.value || _fpState.structId;
  _fpState.level = document.getElementById("fp-level-select")?.value || _fpState.level;
  _fpState.selectedRoomId = null;
  renderFloorplanCanvas();
}

function setFloorplanTool(tool) {
  _fpState.tool = tool || "draw";
  ["draw", "select", "door", "window", "outlet", "plumbing"].forEach((t) => {
    document.getElementById(`fp-tool-${t}`)?.setAttribute("data-active", _fpState.tool === t ? "true" : "false");
  });
  renderFloorplanCanvas();
}

function snapFloorplanPtToRooms(pt, rooms, excludeRoomId, sw, sl, thresholdFt = 0.75) {
  if (!pt) return pt;
  let fx = pt.fx, fy = pt.fy;
  let snappedX = false, snappedY = false;
  const xTargets = [-sw * 0.5, sw * 0.5];
  const yTargets = [-sl * 0.5, sl * 0.5];
  (Array.isArray(rooms) ? rooms : []).forEach((r) => {
    if (!r || r.id === excludeRoomId) return;
    const rx = Number(r.xFt || 0), ry = Number(r.yFt || 0);
    const hw = Math.max(4, Number(r.widthFt || 10)) * 0.5;
    const hl = Math.max(4, Number(r.lengthFt || 10)) * 0.5;
    xTargets.push(rx - hw, rx + hw);
    yTargets.push(ry - hl, ry + hl);
  });
  let bestDx = thresholdFt + 0.001;
  xTargets.forEach((tx) => {
    const d = Math.abs(fx - tx);
    if (d <= thresholdFt && d < bestDx) { bestDx = d; fx = tx; snappedX = true; }
  });
  let bestDy = thresholdFt + 0.001;
  yTargets.forEach((ty) => {
    const d = Math.abs(fy - ty);
    if (d <= thresholdFt && d < bestDy) { bestDy = d; fy = ty; snappedY = true; }
  });
  return { fx: Number(fx.toFixed(2)), fy: Number(fy.toFixed(2)), snappedX, snappedY };
}

function resizeRoomCornerInFloorplan(roomId, corner, fx, fy) {
  if (typeof getPropertyRoomsList !== "function" || typeof savePropertyRoomsList !== "function") return null;
  const m = _getFpStructAndMetrics();
  const list = getPropertyRoomsList().slice();
  const idx = list.findIndex((r) => r && r.id === roomId);
  if (idx < 0) return null;
  const r = list[idx];
  const sw = m ? m.sw : 200;
  const sl = m ? m.sl : 200;
  const rx = Number(r.xFt || 0), ry = Number(r.yFt || 0);
  const hw = Math.max(4, Number(r.widthFt || 10)) * 0.5;
  const hl = Math.max(4, Number(r.lengthFt || 10)) * 0.5;
  let x1 = rx - hw, x2 = rx + hw, y1 = ry - hl, y2 = ry + hl;
  const cfx = Math.max(-sw * 0.5, Math.min(sw * 0.5, Number(fx)));
  const cfy = Math.max(-sl * 0.5, Math.min(sl * 0.5, Number(fy)));
  if (corner === "nw") { x1 = Math.min(x2 - 4, cfx); y1 = Math.min(y2 - 4, cfy); }
  else if (corner === "ne") { x2 = Math.max(x1 + 4, cfx); y1 = Math.min(y2 - 4, cfy); }
  else if (corner === "sw") { x1 = Math.min(x2 - 4, cfx); y2 = Math.max(y1 + 4, cfy); }
  else if (corner === "se") { x2 = Math.max(x1 + 4, cfx); y2 = Math.max(y1 + 4, cfy); }
  const widthFt = Number(Math.max(4, x2 - x1).toFixed(2));
  const lengthFt = Number(Math.max(4, y2 - y1).toFixed(2));
  const next = { ...r, xFt: Number(((x1 + x2) * 0.5).toFixed(2)), yFt: Number(((y1 + y2) * 0.5).toFixed(2)), widthFt, lengthFt };
  list[idx] = next;
  savePropertyRoomsList(list, true);
  return next;
}

function _findFpCornerHandleAt(px, py) {
  if (!_fpState.selectedRoomId) return null;
  const m = _getFpStructAndMetrics();
  if (!m) return null;
  const rooms = (typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [])
    .filter((r) => r.structId === _fpState.structId && (r.level || "L1") === _fpState.level);
  const r = rooms.find((rm) => rm.id === _fpState.selectedRoomId);
  if (!r) return null;
  const rx = Number(r.xFt || 0), ry = Number(r.yFt || 0);
  const rw = Math.max(4, Number(r.widthFt || 10));
  const rl = Math.max(4, Number(r.lengthFt || 10));
  const x0 = m.ox + (rx + m.sw * 0.5 - rw * 0.5) * m.scale;
  const y0 = m.oy + (ry + m.sl * 0.5 - rl * 0.5) * m.scale;
  const x1 = x0 + rw * m.scale;
  const y1 = y0 + rl * m.scale;
  const handles = [
    { corner: "nw", x: x0, y: y0 },
    { corner: "ne", x: x1, y: y0 },
    { corner: "sw", x: x0, y: y1 },
    { corner: "se", x: x1, y: y1 }
  ];
  for (const h of handles) {
    if (Math.hypot(px - h.x, py - h.y) <= 9) return h.corner;
  }
  return null;
}

function _canvasToFloorFt(evt) {
  const cv = document.getElementById("fp-sketch-canvas");
  const m = _getFpStructAndMetrics();
  if (!cv || !m) return null;
  const rect = cv.getBoundingClientRect();
  const px = ((evt.clientX - rect.left) / rect.width) * m.W;
  const py = ((evt.clientY - rect.top) / rect.height) * m.H;
  const fx = Math.max(-m.sw * 0.5, Math.min(m.sw * 0.5, Math.round(((px - m.ox) / m.scale) - m.sw * 0.5)));
  const fy = Math.max(-m.sl * 0.5, Math.min(m.sl * 0.5, Math.round(((py - m.oy) / m.scale) - m.sl * 0.5)));
  return { fx, fy };
}

function _findFpRoomAt(fx, fy) {
  const rooms = (typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [])
    .filter((r) => r.structId === _fpState.structId && (r.level || "L1") === _fpState.level);
  for (let i = rooms.length - 1; i >= 0; i--) {
    const r = rooms[i];
    const rx = Number(r.xFt || 0), ry = Number(r.yFt || 0);
    const hw = Math.max(4, Number(r.widthFt || 10)) * 0.5;
    const hl = Math.max(4, Number(r.lengthFt || 10)) * 0.5;
    if (fx >= rx - hw && fx <= rx + hw && fy >= ry - hl && fy <= ry + hl) return r;
  }
  return null;
}

function _bindFpCanvasEvents() {
  const cv = document.getElementById("fp-sketch-canvas");
  if (!cv || cv.__fpBound) return;
  cv.__fpBound = true;
  cv.addEventListener("mousedown", (e) => {
    const m = _getFpStructAndMetrics();
    const rawPt = _canvasToFloorFt(e);
    if (!rawPt || !m) return;
    const rooms = (typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [])
      .filter((r) => r.structId === _fpState.structId && (r.level || "L1") === _fpState.level);
    const rect = cv.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * m.W;
    const py = ((e.clientY - rect.top) / rect.height) * m.H;
    if (_fpState.tool === "draw") {
      const snapped = snapFloorplanPtToRooms(rawPt, rooms, null, m.sw, m.sl);
      _fpState.dragStartFt = snapped;
      _fpState.dragCurFt = snapped;
      _fpState.resizeCorner = null;
    } else if (_fpState.tool === "select") {
      const corner = _findFpCornerHandleAt(px, py);
      if (corner && _fpState.selectedRoomId) {
        _fpState.resizeCorner = corner;
        _fpState.dragStartFt = rawPt;
        renderFloorplanCanvas();
        return;
      }
      _fpState.resizeCorner = null;
      const hit = _findFpRoomAt(rawPt.fx, rawPt.fy);
      _fpState.selectedRoomId = hit ? hit.id : null;
      _fpState.dragStartFt = hit ? rawPt : null;
      renderFloorplanCanvas();
    } else {
      const hit = _findFpRoomAt(rawPt.fx, rawPt.fy);
      if (hit) {
        addFloorplanFixture(hit.id, { kind: _fpState.tool, label: _fpState.tool.toUpperCase(), rx: rawPt.fx - Number(hit.xFt || 0), ry: rawPt.fy - Number(hit.yFt || 0) });
        _fpState.selectedRoomId = hit.id;
        renderFloorplanCanvas();
      }
    }
  });
  cv.addEventListener("mousemove", (e) => {
    if (!_fpState.dragStartFt) return;
    const m = _getFpStructAndMetrics();
    const rawPt = _canvasToFloorFt(e);
    if (!rawPt || !m) return;
    const rooms = (typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [])
      .filter((r) => r.structId === _fpState.structId && (r.level || "L1") === _fpState.level);
    const dimEl = document.getElementById("fp-dim-readout");
    if (_fpState.tool === "draw") {
      const snapped = snapFloorplanPtToRooms(rawPt, rooms, null, m.sw, m.sl);
      _fpState.dragCurFt = snapped;
      if (dimEl) {
        const w = Math.abs(snapped.fx - _fpState.dragStartFt.fx);
        const l = Math.abs(snapped.fy - _fpState.dragStartFt.fy);
        dimEl.textContent = `${w.toFixed(1)} ft × ${l.toFixed(1)} ft (${Math.round(w * l)} sq ft)${(snapped.snappedX || snapped.snappedY) ? " · Snapped" : ""}`;
      }
      renderFloorplanCanvas();
    } else if (_fpState.tool === "select" && _fpState.resizeCorner && _fpState.selectedRoomId) {
      const snapped = snapFloorplanPtToRooms(rawPt, rooms, _fpState.selectedRoomId, m.sw, m.sl);
      const updated = resizeRoomCornerInFloorplan(_fpState.selectedRoomId, _fpState.resizeCorner, snapped.fx, snapped.fy);
      if (dimEl && updated) {
        dimEl.textContent = `${updated.widthFt} ft × ${updated.lengthFt} ft (${Math.round(updated.widthFt * updated.lengthFt)} sq ft)`;
      }
      renderFloorplanCanvas();
    } else if (_fpState.tool === "select" && _fpState.selectedRoomId) {
      moveRoomInFloorplan(_fpState.selectedRoomId, rawPt.fx - _fpState.dragStartFt.fx, rawPt.fy - _fpState.dragStartFt.fy);
      _fpState.dragStartFt = rawPt;
      renderFloorplanCanvas();
    }
  });
  cv.addEventListener("mouseup", () => {
    if (_fpState.tool === "draw" && _fpState.dragStartFt && _fpState.dragCurFt) {
      const x1 = _fpState.dragStartFt.fx, y1 = _fpState.dragStartFt.fy;
      const x2 = _fpState.dragCurFt.fx, y2 = _fpState.dragCurFt.fy;
      const w = Math.abs(x2 - x1), l = Math.abs(y2 - y1);
      if (w >= 4 && l >= 4) {
        const rm = createRoomFromCanvasRect(_fpState.structId, _fpState.level, "", {
          xFt: (x1 + x2) * 0.5,
          yFt: (y1 + y2) * 0.5,
          widthFt: w,
          lengthFt: l
        });
        if (rm) _fpState.selectedRoomId = rm.id;
      }
    }
    _fpState.dragStartFt = null;
    _fpState.dragCurFt = null;
    _fpState.resizeCorner = null;
    renderFloorplanCanvas();
  });
}

function setSatCalDefaultSpanUI() {
  _satCalState.pts = [
    { nx: 0.25, ny: 0.5 },
    { nx: 0.75, ny: 0.5 }
  ];
  renderSatCalCanvas();
  return _satCalState.pts;
}

function addDefaultFpRoomUI() {
  const m = _getFpStructAndMetrics();
  const structId = m ? m.s.id : (_fpState.structId || "STR-01");
  const level = _fpState.level || "L1";
  const existing = (typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [])
    .filter((r) => r.structId === structId && (r.level || "L1") === level);
  const offset = (existing.length % 4) * 3;
  const rm = createRoomFromCanvasRect(structId, level, `Room ${existing.length + 1}`, {
    xFt: -4 + offset,
    yFt: -3 + offset,
    widthFt: 12,
    lengthFt: 12
  });
  if (rm) {
    _fpState.selectedRoomId = rm.id;
    if (typeof pushGlobalUndo === "function") {
      const createdId = rm.id;
      const snap = JSON.parse(JSON.stringify(rm));
      pushGlobalUndo({
        silent: true,
        label: `Add ${snap.name}`,
        undo: () => {
          savePropertyRoomsList(getPropertyRoomsList().filter((r) => r.id !== createdId), true);
          if (_fpState.selectedRoomId === createdId) _fpState.selectedRoomId = null;
          renderFloorplanCanvas();
        },
        redo: () => {
          const list = getPropertyRoomsList().slice();
          if (!list.some((r) => r.id === snap.id)) list.push(snap);
          savePropertyRoomsList(list, true);
          _fpState.selectedRoomId = snap.id;
          renderFloorplanCanvas();
        }
      });
    }
    renderFloorplanCanvas();
  }
  return rm;
}

function nudgeSelectedFpRoomUI(dxFt, dyFt) {
  if (!_fpState.selectedRoomId) return null;
  const updated = moveRoomInFloorplan(_fpState.selectedRoomId, Number(dxFt || 0), Number(dyFt || 0));
  if (updated && typeof pushGlobalUndo === "function") {
    const rid = _fpState.selectedRoomId;
    const dx = Number(dxFt || 0), dy = Number(dyFt || 0);
    pushGlobalUndo({
      silent: true,
      label: `Move ${updated.name}`,
      undo: () => { moveRoomInFloorplan(rid, -dx, -dy); renderFloorplanCanvas(); },
      redo: () => { moveRoomInFloorplan(rid, dx, dy); renderFloorplanCanvas(); }
    });
  }
  renderFloorplanCanvas();
  return updated;
}

function addFixtureToSelectedFpRoomUI(kind) {
  if (!_fpState.selectedRoomId) return null;
  const cleanKind = String(kind || "door").toLowerCase();
  const updated = addFloorplanFixture(_fpState.selectedRoomId, {
    kind: cleanKind,
    label: cleanKind.toUpperCase(),
    rx: cleanKind === "door" ? -2 : (cleanKind === "window" ? 2 : 0),
    ry: cleanKind === "outlet" ? -2 : 2
  });
  renderFloorplanCanvas();
  return updated;
}

function updateSelectedFpRoomUI(btnEl) {
  const wrap = document.getElementById("fp-room-inspector");
  if (!wrap || !_fpState.selectedRoomId || typeof getPropertyRoomsList !== "function") return null;
  const list = [...getPropertyRoomsList()];
  const idx = list.findIndex((r) => r.id === _fpState.selectedRoomId);
  if (idx < 0) return null;
  const prevSnap = JSON.parse(JSON.stringify(list[idx]));
  const name = wrap.querySelector(".fp-r-name")?.value?.trim() || list[idx].name;
  const wVal = Number(wrap.querySelector(".fp-r-w")?.value);
  const lVal = Number(wrap.querySelector(".fp-r-l")?.value);
  const xVal = Number(wrap.querySelector(".fp-r-x")?.value);
  const yVal = Number(wrap.querySelector(".fp-r-y")?.value);
  const w = Math.max(4, Number.isFinite(wVal) && wVal > 0 ? Number(wVal.toFixed(1)) : Number(list[idx].widthFt || 10));
  const l = Math.max(4, Number.isFinite(lVal) && lVal > 0 ? Number(lVal.toFixed(1)) : Number(list[idx].lengthFt || 10));
  const xFt = Number.isFinite(xVal) ? Number(xVal.toFixed(1)) : Number(list[idx].xFt || 0);
  const yFt = Number.isFinite(yVal) ? Number(yVal.toFixed(1)) : Number(list[idx].yFt || 0);
  const nextSnap = { ...list[idx], name, widthFt: w, lengthFt: l, xFt, yFt };
  list[idx] = nextSnap;
  savePropertyRoomsList(list, true);
  if (typeof pushGlobalUndo === "function") {
    const rid = nextSnap.id;
    pushGlobalUndo({
      silent: true,
      label: `Update ${nextSnap.name}`,
      undo: () => {
        const cur = getPropertyRoomsList().slice();
        const i = cur.findIndex((r) => r.id === rid);
        if (i >= 0) { cur[i] = prevSnap; savePropertyRoomsList(cur, true); renderFloorplanCanvas(); }
      },
      redo: () => {
        const cur = getPropertyRoomsList().slice();
        const i = cur.findIndex((r) => r.id === rid);
        if (i >= 0) { cur[i] = nextSnap; savePropertyRoomsList(cur, true); renderFloorplanCanvas(); }
      }
    });
  }
  renderFloorplanCanvas();
  return nextSnap;
}

function deleteSelectedFpRoomUI(id) {
  if (typeof getPropertyRoomsList !== "function" || typeof savePropertyRoomsList !== "function") return;
  const prev = getPropertyRoomsList().find((r) => r && r.id === id);
  savePropertyRoomsList(getPropertyRoomsList().filter((r) => r.id !== id), true);
  if (_fpState.selectedRoomId === id) _fpState.selectedRoomId = null;
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.name || "Room",
      undo: () => {
        const list = getPropertyRoomsList().slice();
        if (!list.some((r) => r && r.id === snap.id)) list.push(snap);
        savePropertyRoomsList(list, true);
        _fpState.selectedRoomId = snap.id;
        renderFloorplanCanvas();
      },
      redo: () => {
        savePropertyRoomsList(getPropertyRoomsList().filter((r) => r.id !== snap.id), true);
        if (_fpState.selectedRoomId === snap.id) _fpState.selectedRoomId = null;
        renderFloorplanCanvas();
      }
    });
  }
  renderFloorplanCanvas();
}

function syncFloorplanTo3dUI() {
  if (typeof sceneDirty !== "undefined") sceneDirty = true;
  if (typeof requestRender === "function") requestRender();
  closeFloorplanSketcherModal();
  if (typeof renderPropertyHubModal === "function" && document.getElementById("property-modal")?.style.display === "flex") {
    renderPropertyHubModal();
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast("2D Floor Plan Synced", "Rooms and fixtures updated in 3D view.", { hideFileActions: true });
  }
}

function renderFloorplanCanvas() {
  const cv = document.getElementById("fp-sketch-canvas");
  const insp = document.getElementById("fp-room-inspector");
  const m = _getFpStructAndMetrics();
  if (!cv || !m) return;
  const c2 = cv.getContext("2d");
  if (!c2) return;
  const { sw, sl, scale, ox, oy, W, H } = m;
  const isLight = typeof document !== "undefined" && document.documentElement.classList.contains("light");
  c2.clearRect(0, 0, W, H);
  c2.fillStyle = isLight ? "#f8fafc" : "#0b1120";
  c2.fillRect(0, 0, W, H);

  // Exterior shell + 2-ft grid
  c2.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "#1e293b";
  c2.lineWidth = 1;
  for (let gx = 0; gx <= sw; gx += 4) {
    const px = ox + gx * scale;
    c2.beginPath(); c2.moveTo(px, oy); c2.lineTo(px, oy + sl * scale); c2.stroke();
  }
  for (let gy = 0; gy <= sl; gy += 4) {
    const py = oy + gy * scale;
    c2.beginPath(); c2.moveTo(ox, py); c2.lineTo(ox + sw * scale, py); c2.stroke();
  }
  c2.strokeStyle = isLight ? "#475569" : "#94a3b8";
  c2.lineWidth = 2.5;
  c2.strokeRect(ox, oy, sw * scale, sl * scale);

  // Exterior building dimension labels
  c2.fillStyle = isLight ? "#334155" : "#94a3b8";
  c2.font = "600 12px Inter, 'Segoe UI Variable Text', system-ui, sans-serif";
  c2.textAlign = "center";
  c2.fillText(`${sw} ft`, ox + sw * scale * 0.5, Math.max(12, oy - 7));
  c2.save();
  c2.translate(Math.max(12, ox - 10), oy + sl * scale * 0.5);
  c2.rotate(-Math.PI * 0.5);
  c2.fillText(`${sl} ft`, 0, 0);
  c2.restore();

  const allRooms = typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [];
  const propBadge = document.getElementById("prop-active-badge");
  if (propBadge && typeof getActivePropertyProfile === "function" && typeof getPropertyStructuresList === "function") {
    const pProf = getActivePropertyProfile();
    const dispName = typeof getDisplayPropertyName === "function" ? getDisplayPropertyName(pProf) : (pProf.name || "My Property");
    const nB = getPropertyStructuresList().length;
    const nR = allRooms.length;
    propBadge.textContent = `${dispName} · ${nB} ${nB === 1 ? "building" : "buildings"} · ${nR} ${nR === 1 ? "room" : "rooms"}`;
    const listBtn = document.querySelector("#prop-body [aria-label='Rooms view'] .seg-btn:first-child");
    if (listBtn) listBtn.textContent = `Room list (${nR})`;
  }
  const rooms = allRooms
    .filter((r) => r.structId === _fpState.structId && (r.level || "L1") === _fpState.level);

  rooms.forEach((r, idx) => {
    const rx = Number(r.xFt || 0), ry = Number(r.yFt || 0);
    const rw = Math.max(4, Number(r.widthFt || 10));
    const rl = Math.max(4, Number(r.lengthFt || 10));
    const x0 = ox + (rx + sw * 0.5 - rw * 0.5) * scale;
    const y0 = oy + (ry + sl * 0.5 - rl * 0.5) * scale;
    const sel = r.id === _fpState.selectedRoomId;
    c2.fillStyle = sel ? (isLight ? "rgba(3, 105, 161, 0.16)" : "rgba(56, 189, 248, 0.25)") : "rgba(16, 185, 129, 0.16)";
    c2.strokeStyle = sel ? (isLight ? "#0369a1" : "#38bdf8") : (isLight ? "#047857" : "#10b981");
    c2.lineWidth = sel ? 2.4 : 1.6;
    c2.fillRect(x0, y0, rw * scale, rl * scale);
    c2.strokeRect(x0, y0, rw * scale, rl * scale);
    c2.fillStyle = isLight ? "#0f172a" : "#f8fafc";
    c2.font = "600 12px Inter, 'Segoe UI Variable Text', system-ui, sans-serif";
    c2.textAlign = "center";
    c2.fillText(`${r.name} (${rw}' × ${rl}')`, x0 + rw * scale * 0.5, y0 + rl * scale * 0.5);

    if (sel && _fpState.tool === "select") {
      c2.fillStyle = isLight ? "#0369a1" : "#38bdf8";
      c2.strokeStyle = isLight ? "#ffffff" : "#0b1120";
      c2.lineWidth = 1.5;
      [[x0, y0], [x0 + rw * scale, y0], [x0, y0 + rl * scale], [x0 + rw * scale, y0 + rl * scale]].forEach(([hx, hy]) => {
        c2.fillRect(hx - 4.5, hy - 4.5, 9, 9);
        c2.strokeRect(hx - 4.5, hy - 4.5, 9, 9);
      });
    }

    (Array.isArray(r.fixtures) ? r.fixtures : []).forEach((fx) => {
      const fpx = ox + (rx + Number(fx.rx || 0) + sw * 0.5) * scale;
      const fpy = oy + (ry + Number(fx.ry || 0) + sl * 0.5) * scale;
      if (fx.kind === "door") {
        c2.strokeStyle = "#ec4899";
        c2.lineWidth = 1.8;
        c2.beginPath(); c2.moveTo(fpx, fpy); c2.lineTo(fpx + 10, fpy); c2.stroke();
        c2.beginPath(); c2.arc(fpx, fpy, 10, 0, Math.PI * 0.5); c2.stroke();
      } else if (fx.kind === "window") {
        c2.strokeStyle = "#38bdf8";
        c2.lineWidth = 2;
        c2.beginPath(); c2.moveTo(fpx - 8, fpy - 2); c2.lineTo(fpx + 8, fpy - 2); c2.stroke();
        c2.beginPath(); c2.moveTo(fpx - 8, fpy + 2); c2.lineTo(fpx + 8, fpy + 2); c2.stroke();
      } else {
        c2.fillStyle = fx.kind === "outlet" ? "#f59e0b" : "#3b82f6";
        c2.beginPath(); c2.arc(fpx, fpy, 4.5, 0, Math.PI * 2); c2.fill();
      }
    });
  });

  if (_fpState.tool === "draw" && _fpState.dragStartFt && _fpState.dragCurFt) {
    const x1 = Math.min(_fpState.dragStartFt.fx, _fpState.dragCurFt.fx);
    const y1 = Math.min(_fpState.dragStartFt.fy, _fpState.dragCurFt.fy);
    const w = Math.abs(_fpState.dragCurFt.fx - _fpState.dragStartFt.fx);
    const l = Math.abs(_fpState.dragCurFt.fy - _fpState.dragStartFt.fy);
    const rx0 = ox + (x1 + sw * 0.5) * scale;
    const ry0 = oy + (y1 + sl * 0.5) * scale;
    c2.strokeStyle = "#f59e0b";
    c2.setLineDash([5, 4]);
    c2.strokeRect(rx0, ry0, w * scale, l * scale);
    c2.setLineDash([]);
    const lbl = `${w.toFixed(1)} ft × ${l.toFixed(1)} ft (${Math.round(w * l)} sq ft)`;
    c2.font = "600 12px Inter, 'Segoe UI Variable Text', system-ui, sans-serif";
    const tw = c2.measureText(lbl).width + 10;
    const lx = rx0 + w * scale * 0.5;
    const ly = ry0 + l * scale * 0.5;
    c2.fillStyle = isLight ? "rgba(255,255,255,0.94)" : "rgba(15,23,42,0.92)";
    c2.fillRect(lx - tw * 0.5, ly - 9, tw, 18);
    c2.fillStyle = isLight ? "#0f172a" : "#fde68a";
    c2.textAlign = "center";
    c2.fillText(lbl, lx, ly + 4);
  }

  if (insp) {
    const selRm = rooms.find((r) => r.id === _fpState.selectedRoomId) || rooms[0] || null;
    if (selRm && !_fpState.selectedRoomId) _fpState.selectedRoomId = selRm.id;
    insp.innerHTML = `
      <div class="equip-row" style="display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong>Rooms on this floor (${rooms.length})</strong>
          <button type="button" class="btn-secondary" onclick="addDefaultFpRoomUI()">Add room</button>
        </div>
        <div class="equip-meta">Drag on the grid or click <strong>Add room</strong>, then type exact dimensions or place fixtures below.</div>
      </div>
      ${selRm ? `
        <div class="equip-row" style="display:flex; flex-direction:column; gap:8px;">
          <div style="font-weight:600; font-size:var(--pc-fs-sm);">Selected: ${_vsEsc(selRm.name)}</div>
          <label class="pc-field">Room name<input type="text" class="build-input fp-r-name" value="${_vsEsc(selRm.name)}" /></label>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <label class="pc-field">Width (ft)<input type="number" step="0.5" min="4" class="build-input fp-r-w pc-num" value="${selRm.widthFt}" /></label>
            <label class="pc-field">Length (ft)<input type="number" step="0.5" min="4" class="build-input fp-r-l pc-num" value="${selRm.lengthFt}" /></label>
            <label class="pc-field">X offset (ft)<input type="number" step="0.5" class="build-input fp-r-x pc-num" value="${Number(selRm.xFt || 0)}" /></label>
            <label class="pc-field">Y offset (ft)<input type="number" step="0.5" class="build-input fp-r-y pc-num" value="${Number(selRm.yFt || 0)}" /></label>
          </div>
          <div style="display:flex; gap:4px; flex-wrap:wrap;" role="group" aria-label="Nudge selected room 1 foot">
            <button type="button" class="ot-chip" onclick="nudgeSelectedFpRoomUI(-1, 0)" aria-label="Move room 1 foot west">&larr; 1'</button>
            <button type="button" class="ot-chip" onclick="nudgeSelectedFpRoomUI(1, 0)" aria-label="Move room 1 foot east">&rarr; 1'</button>
            <button type="button" class="ot-chip" onclick="nudgeSelectedFpRoomUI(0, -1)" aria-label="Move room 1 foot north">&uarr; 1'</button>
            <button type="button" class="ot-chip" onclick="nudgeSelectedFpRoomUI(0, 1)" aria-label="Move room 1 foot south">&darr; 1'</button>
          </div>
          <div style="display:flex; gap:4px; flex-wrap:wrap;" role="group" aria-label="Add fixture to selected room">
            <button type="button" class="ot-chip" onclick="addFixtureToSelectedFpRoomUI('door')">Add door</button>
            <button type="button" class="ot-chip" onclick="addFixtureToSelectedFpRoomUI('window')">Add window</button>
            <button type="button" class="ot-chip" onclick="addFixtureToSelectedFpRoomUI('outlet')">Add outlet</button>
            <button type="button" class="ot-chip" onclick="addFixtureToSelectedFpRoomUI('plumbing')">Add plumbing</button>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px;">
            <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteSelectedFpRoomUI('${_vsEsc(selRm.id)}')" aria-label="Delete ${_vsEsc(selRm.name)}">Delete</button>
            <button type="button" class="btn-secondary" onclick="updateSelectedFpRoomUI(this)">Update room</button>
          </div>
        </div>` : `<div class="equip-row"><div class="equip-meta">Click <strong>Add room</strong> above or drag across the floor grid to start sketching.</div></div>`}
      ${rooms.map((r) => `
        <button type="button" class="ot-chip" style="justify-content:space-between; display:flex; width:100%;" data-active="${r.id === _fpState.selectedRoomId}" onclick="_fpState.selectedRoomId='${_vsEsc(r.id)}'; renderFloorplanCanvas();">
          <span>${_vsEsc(r.name)}</span>
          <span class="pc-num">${r.widthFt}' × ${r.lengthFt}'</span>
        </button>`).join("")}`;
  }
}

// ---------- E. Unified Photo, Receipt & Document Intake Inbox ----------
let _intakeTab = "photo";
let _intakeAttachmentName = "";
let _intakeRecent = [];

function processIntakeSubmission(payload) {
  if (!payload || !payload.kind) return { ok: false, reason: "missing_kind" };
  const kind = String(payload.kind);
  const date = String(payload.date || new Date().toISOString().slice(0, 10));
  const structId = String(payload.structureId || "STR-01").trim();

  if (kind === "photo") {
    const text = String(payload.notes || payload.summary || "Field photo logged").trim();
    const gapId = String(payload.gapId || "").trim();
    let noteRec = null;
    if (typeof getFieldNotesList === "function" && typeof saveFieldNotesList === "function") {
      noteRec = {
        id: `NOTE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        createdAt: date,
        category: String(payload.category || "Photo Observation"),
        targetId: structId,
        targetName: structId,
        gapId,
        text: payload.attachmentName ? `[${payload.attachmentName}] ${text}` : text
      };
      saveFieldNotesList([noteRec, ...getFieldNotesList()]);
    }
    if (gapId && payload.closeGap && typeof collectPropertyGapCatalog === "function" && typeof updateGapRecordState === "function") {
      let match = collectPropertyGapCatalog().find((r) => r.gapId === gapId || r.id === gapId);
      if (!match && typeof addCustomDataGap === "function") {
        addCustomDataGap({ gapId, targetName: structId, group: "Intake", summary: text });
        match = collectPropertyGapCatalog().find((r) => r.gapId === gapId || r.id === gapId);
      }
      if (match) {
        updateGapRecordState(match.id, { status: "verified", verifiedValue: text, notes: text });
      }
    }
    const entry = { kind, date, summary: `Photo note on ${structId}${gapId ? " (" + gapId + ")" : ""}: ${text}` };
    _intakeRecent.unshift(entry);
    return { ok: true, kind, summary: entry.summary, record: noteRec };
  }

  if (kind === "receipt") {
    const vendor = String(payload.vendor || "Vendor").trim();
    const amountUsd = Number(payload.amountUsd || 0) || 0;
    const description = String(payload.description || "Property expense").trim();
    let expList = null;
    if (typeof addPropertyExpense === "function") {
      expList = addPropertyExpense({
        date,
        vendor,
        category: payload.category || "Capital Improvement",
        basisType: payload.basisType || "CAPITAL_BASIS",
        projectCode: payload.projectCode || "",
        structureId: structId,
        amountUsd,
        description: payload.attachmentName ? `[${payload.attachmentName}] ${description}` : description
      });
    }
    const entry = { kind, date, summary: `Logged $${amountUsd.toLocaleString()} receipt from ${vendor}: ${description}` };
    _intakeRecent.unshift(entry);
    return { ok: true, kind, summary: entry.summary, record: expList };
  }

  if (kind === "lab") {
    const labName = String(payload.labName || "Testing Lab").trim();
    const overallResult = String(payload.overallResult || "PASS").trim().toUpperCase();
    const analyteSummary = String(payload.analyteSummary || "").trim();
    let labRes = null;
    if (typeof addOrUpdateLabTest === "function") {
      labRes = addOrUpdateLabTest({
        sampleType: payload.sampleType || "Well Water",
        labName,
        reportNumber: payload.reportNumber || "",
        sampleDate: date,
        overallResult,
        analyteSummary,
        recommendations: payload.recommendations || ""
      });
    }
    if (payload.addTimeline && typeof addPropertyHistoryEvent === "function") {
      addPropertyHistoryEvent({
        eventDate: date,
        eraType: "Lab Certification",
        structureId: "PARCEL",
        title: `${payload.sampleType || "Well Water"} Lab ${overallResult} (${labName})`,
        details: analyteSummary
      });
    }
    const entry = { kind, date, summary: `Lab ${overallResult} from ${labName}${payload.reportNumber ? " #" + payload.reportNumber : ""}` };
    _intakeRecent.unshift(entry);
    return { ok: true, kind, summary: entry.summary, record: labRes };
  }

  return { ok: false, reason: "unknown_kind" };
}

function openIntakeInboxModal(tab = "photo", forceOverlay = false) {
  _intakeTab = ["photo", "receipt", "lab"].includes(tab) ? tab : "photo";
  _intakeAttachmentName = "";
  if (!forceOverlay && typeof setActiveWorkspace === "function") {
    if (_intakeTab === "receipt" && typeof openWbsAddReceiptUI === "function") {
      setActiveWorkspace("projects");
      openWbsAddReceiptUI();
      return;
    }
    if (_intakeTab === "lab" && typeof setUtilitiesTab === "function") {
      setUtilitiesTab("labs");
      setActiveWorkspace("utilities");
      if (typeof openUtilInlineFormUI === "function") openUtilInlineFormUI(".util-lab-form");
      return;
    }
    if (typeof setFieldDocsTab === "function") {
      setFieldDocsTab("notes");
      setActiveWorkspace("library");
      return;
    }
  }
  const modal = document.getElementById("intake-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderIntakeInboxModal();
}

function closeIntakeInboxModal() {
  if (typeof isModalDocked === "function" && isModalDocked("intake-modal")) {
    if (typeof setFieldDocsTab === "function") setFieldDocsTab("photos");
    return;
  }
  const modal = document.getElementById("intake-modal");
  if (modal) modal.style.display = "none";
}

function setIntakeTab(tab) {
  _intakeTab = ["photo", "receipt", "lab"].includes(tab) ? tab : "photo";
  renderIntakeInboxModal();
}

function onIntakeFileSelected(inp) {
  const f = inp && inp.files && inp.files[0];
  if (f) {
    _intakeAttachmentName = f.name;
    renderIntakeInboxModal();
  }
}

function submitIntakeInboxUI() {
  const body = document.getElementById("intake-form-body");
  if (!body) return;
  const g = (cls) => String(body.querySelector(`.${cls}`)?.value || "").trim();
  const payload = { kind: _intakeTab, attachmentName: _intakeAttachmentName };
  if (_intakeTab === "photo") {
    payload.structureId = g("in-struct") || "STR-01";
    payload.gapId = g("in-gap");
    payload.closeGap = !!body.querySelector(".in-close-gap")?.checked;
    payload.notes = g("in-notes");
  } else if (_intakeTab === "receipt") {
    payload.date = g("in-date") || new Date().toISOString().slice(0, 10);
    payload.vendor = g("in-vendor");
    payload.amountUsd = parseFloat(g("in-amt") || "0") || 0;
    payload.category = g("in-cat") || "Capital Improvement";
    payload.basisType = g("in-basis") || "CAPITAL_BASIS";
    payload.description = g("in-desc");
  } else {
    payload.sampleType = g("in-ltype") || "Well Water";
    payload.labName = g("in-lab");
    payload.reportNumber = g("in-rpt");
    payload.date = g("in-ldate") || new Date().toISOString().slice(0, 10);
    payload.overallResult = g("in-res") || "PASS";
    payload.analyteSummary = g("in-analytes");
    payload.addTimeline = !!body.querySelector(".in-timeline")?.checked;
  }
  const out = processIntakeSubmission(payload);
  if (out.ok) {
    _intakeAttachmentName = "";
    renderIntakeInboxModal();
    if (typeof renderEnhancedGapsPane === "function") renderEnhancedGapsPane();
    if (typeof renderSetupChecklistUI === "function") renderSetupChecklistUI();
    if (typeof showDesktopToast === "function") showDesktopToast("Intake Logged", out.summary, { hideFileActions: true });
  }
}

function renderIntakeInboxModal() {
  const body = document.getElementById("intake-form-body");
  const recent = document.getElementById("intake-recent-list");
  if (!body) return;
  ["photo", "receipt", "lab"].forEach((t) => {
    document.getElementById(`intake-tab-${t}`)?.setAttribute("data-active", _intakeTab === t ? "true" : "false");
  });
  const today = new Date().toISOString().slice(0, 10);
  const attachBadge = _intakeAttachmentName
    ? `<span class="pc-state" data-tone="ready">Attached: ${_vsEsc(_intakeAttachmentName)}</span>`
    : "";

  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const structOptions = structs.length
    ? structs.map((s) => `<option value="${_vsEsc(s.id)}">${_vsEsc(s.name || s.id)}</option>`).join("")
    : `<option value="STR-01">Main building</option>`;

  if (_intakeTab === "photo") {
    body.innerHTML = `
      <div class="pc-set-card">
        <div class="pc-card-head">
          <h3 class="pc-card-title">Save a photo or measurement note</h3>
          ${attachBadge}
        </div>
        <div style="padding:14px 16px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
            <label class="pc-field">Building
              <select class="build-select in-struct">${structOptions}</select>
            </label>
            <label class="pc-field">Checklist item (optional)
              <input type="text" class="build-input in-gap" placeholder="Optional item code" />
            </label>
          </div>
          <label class="pc-field">Notes
            <textarea class="build-input in-notes" rows="3" style="resize:vertical;" placeholder="Describe measurements, breaker labels, equipment condition, or what the photo shows"></textarea>
          </label>
          <label style="display:inline-flex; align-items:center; gap:8px; font-size:var(--pc-fs-sm); cursor:pointer;">
            <input type="checkbox" class="in-close-gap" checked />
            <span>Mark matching checklist item as verified</span>
          </label>
        </div>
        <div class="pc-card-foot">
          <button type="button" class="btn-primary" onclick="submitIntakeInboxUI()">Save note</button>
        </div>
      </div>`;
  } else if (_intakeTab === "receipt") {
    body.innerHTML = `
      <div class="pc-set-card">
        <div class="pc-card-head">
          <h3 class="pc-card-title">Save a receipt or invoice</h3>
          ${attachBadge}
        </div>
        <div style="padding:14px 16px; display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
          <label class="pc-field">Date
            <input type="text" class="build-input in-date" value="${today}" />
          </label>
          <label class="pc-field">Store or contractor *
            <input type="text" class="build-input in-vendor" placeholder="e.g., Local hardware store" />
          </label>
          <label class="pc-field">Amount ($)
            <input type="number" step="0.01" class="build-input in-amt" placeholder="0.00" />
          </label>
          <label class="pc-field">Category
            <input type="text" class="build-input in-cat" value="Home improvement" />
          </label>
          <label class="pc-field">Tax category
            <select class="build-select in-basis">
              <option value="CAPITAL_BASIS">Home improvement (adds to tax basis)</option>
              <option value="REPAIR_OPEX">Repair or maintenance</option>
            </select>
          </label>
          <label class="pc-field">What was bought or done *
            <input type="text" class="build-input in-desc" placeholder="Describe purchase or work" />
          </label>
        </div>
        <div class="pc-card-foot">
          <button type="button" class="btn-primary" onclick="submitIntakeInboxUI()">Save receipt</button>
        </div>
      </div>`;
  } else {
    body.innerHTML = `
      <div class="pc-set-card">
        <div class="pc-card-head">
          <h3 class="pc-card-title">Save a water or soil lab test</h3>
          ${attachBadge}
        </div>
        <div style="padding:14px 16px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
            <label class="pc-field">Sample type
              <input type="text" class="build-input in-ltype" value="Well water" />
            </label>
            <label class="pc-field">Lab or agency *
              <input type="text" class="build-input in-lab" placeholder="Accredited testing lab" />
            </label>
            <label class="pc-field">Report number
              <input type="text" class="build-input in-rpt" placeholder="Optional" />
            </label>
            <label class="pc-field">Test date
              <input type="text" class="build-input in-ldate" value="${today}" />
            </label>
            <label class="pc-field">Result
              <select class="build-select in-res">
                <option value="PASS">Pass</option>
                <option value="ACTION">Needs action</option>
                <option value="FAIL">Fail</option>
              </select>
            </label>
            <label class="pc-field">Findings
              <input type="text" class="build-input in-analytes" placeholder="Bacteria, nitrate, hardness, or pH" />
            </label>
          </div>
          <label style="display:inline-flex; align-items:center; gap:8px; font-size:var(--pc-fs-sm); cursor:pointer;">
            <input type="checkbox" class="in-timeline" checked />
            <span>Also add milestone to property history</span>
          </label>
        </div>
        <div class="pc-card-foot">
          <button type="button" class="btn-primary" onclick="submitIntakeInboxUI()">Save lab test</button>
        </div>
      </div>`;
  }

  if (recent) {
    recent.innerHTML = _intakeRecent.length
      ? `<div class="pc-sheet">
          <div class="pc-sheet-hdr"><span class="pc-sheet-title">Saved this session <span class="pc-sheet-count">${_intakeRecent.length}</span></span></div>
          ${_intakeRecent.slice(0, 6).map((r) => `
            <div class="pc-item-row">
              <div class="pc-item-main">
                <div class="pc-item-title-row">
                  <span class="pc-status-tag">${_vsEsc(r.kind === "photo" ? "Note" : (r.kind === "receipt" ? "Receipt" : "Lab test"))}</span>
                  <span style="font-size:var(--pc-fs-sm); color:var(--foreground);">${_vsEsc(r.summary)}</span>
                </div>
              </div>
            </div>`).join("")}
        </div>`
      : `<div class="equip-meta">Saved items appear automatically in Field notes, Receipts, or Lab tests.</div>`;
  }
}

// ---------- F. Multi-Point Draw Paths on 3D Land (Driveways / Fences / Buried Lines) ----------
const PATH_DRAW_PRESETS = {
  driveway: { key: "driveway", label: "Driveway / Access Lane", kind: "Driveway / Access", widthFt: 12, depthFt: 0, color: "#94a3b8" },
  fence: { key: "fence", label: "Paddock / Fence Line", kind: "Paddock / Fence", widthFt: 1, depthFt: 0, color: "#eab308" },
  water: { key: "water", label: "Buried Water Line", kind: "Buried Utility - Water", widthFt: 1, depthFt: 4.0, color: "#38bdf8" },
  electric: { key: "electric", label: "Buried Electric Feeder", kind: "Buried Utility - Electric", widthFt: 1, depthFt: 2.5, color: "#f59e0b" },
  propane: { key: "propane", label: "Buried Propane / Gas Line", kind: "Buried Utility - Propane", widthFt: 1, depthFt: 2.0, color: "#f97316" }
};

if (!_vsR.__pcPathDraw) {
  _vsR.__pcPathDraw = {
    active: false,
    presetKey: "fence",
    name: "",
    widthFt: 1,
    depthFt: 0,
    pts: [],
    hoverPt: null
  };
}

function computePolylineLengthFt(pts) {
  if (!Array.isArray(pts) || pts.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (!a || !b) continue;
    total += Math.hypot(Number(b[0] || 0) - Number(a[0] || 0), Number(b[1] || 0) - Number(a[1] || 0));
  }
  return Number(total.toFixed(1));
}

function _updatePathDrawBanner() {
  const st = _vsRoot().__pcPathDraw;
  if (!st) return;
  const preset = PATH_DRAW_PRESETS[st.presetKey] || PATH_DRAW_PRESETS.fence;
  const titleEl = document.getElementById("pd-title");
  const subEl = document.getElementById("pd-sub");
  const selEl = document.getElementById("pd-preset-select");
  if (selEl) selEl.value = preset.key;
  if (titleEl) {
    titleEl.textContent = `Draw ${st.name || preset.label} on 3D Land`;
  }
  if (subEl) {
    const len = computePolylineLengthFt(st.pts);
    const depthTxt = st.depthFt > 0 ? ` · ${st.depthFt} ft deep` : (st.widthFt > 2 ? ` · ${st.widthFt} ft wide` : "");
    subEl.textContent = `${st.pts.length} point${st.pts.length === 1 ? "" : "s"} · ${len} ft${depthTxt} · Click points on your yard · Double-click or Enter to Finish · Esc to Cancel`;
  }
}

function startPathDrawMode(presetKey = "fence", customName = "", opts = {}) {
  const preset = PATH_DRAW_PRESETS[presetKey] || PATH_DRAW_PRESETS.fence;
  if (typeof cancelMapPlacementMode === "function") cancelMapPlacementMode();
  if (typeof stopDirectEditStructure3D === "function") stopDirectEditStructure3D();
  if (typeof closePropertyHubModal === "function") closePropertyHubModal();
  if (typeof closeDashboardModal === "function") closeDashboardModal();

  const st = _vsRoot().__pcPathDraw;
  st.active = true;
  st.presetKey = preset.key;
  st.name = String(customName || "").trim() || preset.label;
  st.widthFt = Number(opts.widthFt !== undefined ? opts.widthFt : preset.widthFt) || preset.widthFt;
  st.depthFt = Number(opts.depthFt !== undefined ? opts.depthFt : preset.depthFt) || 0;
  st.pts = [];
  st.hoverPt = null;

  const banner = document.getElementById("path-draw-banner");
  if (banner) banner.style.display = "flex";
  if (typeof glCanvas !== "undefined" && glCanvas && glCanvas.style) {
    glCanvas.style.cursor = "crosshair";
  }
  _updatePathDrawBanner();
  if (typeof requestRender === "function") requestRender();
  return true;
}

function setPathDrawPresetUI(presetKey) {
  const preset = PATH_DRAW_PRESETS[presetKey];
  const st = _vsRoot().__pcPathDraw;
  if (!preset || !st) return;
  const prevPreset = PATH_DRAW_PRESETS[st.presetKey];
  st.presetKey = preset.key;
  if (!st.name || (prevPreset && st.name === prevPreset.label)) {
    st.name = preset.label;
  }
  st.widthFt = preset.widthFt;
  st.depthFt = preset.depthFt;
  _updatePathDrawBanner();
  if (typeof requestRender === "function") requestRender();
}

function updatePathDrawHover(pt, shiftKey = false) {
  const st = _vsRoot().__pcPathDraw;
  if (!st || !st.active || !pt) return;
  const snap = shiftKey ? 0.5 : 1.0;
  st.hoverPt = [
    Math.round((-pt.x) / snap) * snap,
    Math.round((pt.y) / snap) * snap
  ];
  if (typeof requestRender === "function") requestRender();
}

function addPathDrawPoint(w, n, shiftKey = false) {
  const st = _vsRoot().__pcPathDraw;
  if (!st || !st.active) return null;
  const snap = shiftKey ? 0.5 : 1.0;
  const pt = [
    Math.round(Number(w || 0) / snap) * snap,
    Math.round(Number(n || 0) / snap) * snap
  ];
  st.pts.push(pt);
  _updatePathDrawBanner();
  if (typeof requestRender === "function") requestRender();
  return pt;
}

function undoPathDrawPoint() {
  const st = _vsRoot().__pcPathDraw;
  if (!st || !st.active || !st.pts.length) return false;
  st.pts.pop();
  _updatePathDrawBanner();
  if (typeof requestRender === "function") requestRender();
  return true;
}

function cancelPathDrawMode() {
  const st = _vsRoot().__pcPathDraw;
  if (st) {
    st.active = false;
    st.pts = [];
    st.hoverPt = null;
  }
  const banner = document.getElementById("path-draw-banner");
  if (banner) banner.style.display = "none";
  if (typeof glCanvas !== "undefined" && glCanvas && glCanvas.style) {
    glCanvas.style.cursor = (typeof state !== "undefined" && state && state.measureMode) ? "crosshair" : "grab";
  }
  if (typeof requestRender === "function") requestRender();
}

function finishPathDrawMode() {
  const st = _vsRoot().__pcPathDraw;
  if (!st || !st.active || st.pts.length < 2) return null;
  const preset = PATH_DRAW_PRESETS[st.presetKey] || PATH_DRAW_PRESETS.fence;
  const pts = st.pts.map((p) => [Number(p[0]), Number(p[1])]);
  const totalFt = computePolylineLengthFt(pts);
  let minW = Infinity, maxW = -Infinity, minN = Infinity, maxN = -Infinity, sumW = 0, sumN = 0;
  pts.forEach(([w, n]) => {
    if (w < minW) minW = w;
    if (w > maxW) maxW = w;
    if (n < minN) minN = n;
    if (n > maxN) maxN = n;
    sumW += w;
    sumN += n;
  });
  const cx = sumW / pts.length;
  const cy = sumN / pts.length;
  const spanW = Math.max(1, maxW - minW);
  const spanN = Math.max(1, maxN - minN);
  const dimsParts = [`${totalFt} ft`];
  if (st.depthFt > 0) dimsParts.push(`${st.depthFt} ft deep`);
  else if (st.widthFt > 2) dimsParts.push(`${st.widthFt} ft wide`);

  const feat = {
    id: `SF-PATH-${Date.now().toString(36).toUpperCase()}`,
    kind: preset.kind,
    name: st.name || preset.label,
    dimsOrQty: dimsParts.join(" · "),
    location: `W ${cx.toFixed(0)}', N ${cy.toFixed(0)}'`,
    status: "Verified",
    notes: `Drawn directly on 3D parcel (${pts.length} vertices)`,
    xFt: Number(cx.toFixed(1)),
    yFt: Number(cy.toFixed(1)),
    widthFt: st.widthFt > 2 ? st.widthFt : Number(spanW.toFixed(1)),
    lengthFt: Number(spanN.toFixed(1)),
    depthFt: st.depthFt,
    points: pts
  };

  if (typeof getPropertySiteFeaturesList === "function" && typeof savePropertySiteFeaturesList === "function") {
    const next = [...getPropertySiteFeaturesList(), feat];
    savePropertySiteFeaturesList(next, true);
  }
  cancelPathDrawMode();
  if (typeof sceneDirty !== "undefined") sceneDirty = true;
  if (typeof shadowDirty !== "undefined") shadowDirty = true;
  if (typeof requestRender === "function") requestRender();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Path Saved to 3D Land", `${feat.name} (${feat.dimsOrQty})`, { hideFileActions: true });
  }
  return feat;
}

function drawPathDrawHUD(W, H, light) {
  const st = _vsRoot().__pcPathDraw;
  if (!st || !st.active || typeof ctx === "undefined" || !ctx || typeof projectPt2D !== "function") return;
  const preset = PATH_DRAW_PRESETS[st.presetKey] || PATH_DRAW_PRESETS.fence;
  const allPts = [...st.pts];
  if (st.hoverPt) allPts.push(st.hoverPt);
  if (allPts.length === 0) return;

  ctx.save();
  const scrPts = st.pts.map((p) => projectPt2D(-p[0], p[1], 0.35)).filter(Boolean);
  if (scrPts.length >= 2) {
    ctx.strokeStyle = preset.color;
    ctx.lineWidth = st.widthFt > 2 ? 4.5 : 3.0;
    ctx.beginPath();
    ctx.moveTo(scrPts[0].x, scrPts[0].y);
    for (let i = 1; i < scrPts.length; i++) ctx.lineTo(scrPts[i].x, scrPts[i].y);
    ctx.stroke();
  }
  if (st.pts.length > 0 && st.hoverPt) {
    const pLast = projectPt2D(-st.pts[st.pts.length - 1][0], st.pts[st.pts.length - 1][1], 0.35);
    const pHov = projectPt2D(-st.hoverPt[0], st.hoverPt[1], 0.35);
    if (pLast && pHov) {
      ctx.strokeStyle = preset.color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pLast.x, pLast.y);
      ctx.lineTo(pHov.x, pHov.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  scrPts.forEach((sp, idx) => {
    ctx.fillStyle = idx === scrPts.length - 1 ? "#ffffff" : preset.color;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  const tailPt = st.hoverPt || st.pts[st.pts.length - 1];
  const tailScr = tailPt ? projectPt2D(-tailPt[0], tailPt[1], 0.6) : null;
  if (tailScr && allPts.length >= 2) {
    const totalFt = computePolylineLengthFt(allPts);
    const lbl = `${preset.label}: ${totalFt} ft (${st.pts.length} points)`;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
    const lw = ctx.measureText(lbl).width + 14;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(tailScr.x - lw * 0.5, tailScr.y - 26, lw, 19);
    ctx.fillStyle = preset.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(lbl, tailScr.x, tailScr.y - 16);
  }
  ctx.restore();
}

if (typeof window !== "undefined") {
  window.__pcVisualStudioApi = {
    toggleProToolsMenu,
    startDirectEditStructure3D,
    stopDirectEditStructure3D,
    applyDirectStructureTransform,
    undoDirectStructureTransform,
    rotateDirectStructureUI,
    handleDirectEditMouseDown,
    handleDirectEditMouseMove,
    handleDirectEditMouseUp,
    drawDirectEditHUD,
    computeCalibratedLotDimensions,
    openSatCalibratorModal,
    closeSatCalibratorModal,
    applySatCalibrationUI,
    setSatCalDefaultSpanUI,
    createRoomFromCanvasRect,
    moveRoomInFloorplan,
    resizeRoomCornerInFloorplan,
    snapFloorplanPtToRooms,
    addFloorplanFixture,
    addDefaultFpRoomUI,
    nudgeSelectedFpRoomUI,
    addFixtureToSelectedFpRoomUI,
    updateSelectedFpRoomUI,
    openFloorplanSketcherModal,
    closeFloorplanSketcherModal,
    setFloorplanTool,
    renderFloorplanCanvas,
    processIntakeSubmission,
    openIntakeInboxModal,
    closeIntakeInboxModal,
    setIntakeTab,
    PATH_DRAW_PRESETS,
    computePolylineLengthFt,
    startPathDrawMode,
    setPathDrawPresetUI,
    updatePathDrawHover,
    addPathDrawPoint,
    undoPathDrawPoint,
    finishPathDrawMode,
    cancelPathDrawMode,
    drawPathDrawHUD
  };
}
