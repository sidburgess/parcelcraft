// ============================================================================
// AIA Architectural Datum Levels, Storey Pole, Scope & Elevation Views
// ============================================================================
function setArchLevel(lvlId, silent = false) {
  const lv = ARCH_LEVELS.find(l => l.id === lvlId);
  if (!lv) return;
  state.archLevel = lv.id;
  state.cutZ = lv.zCut;
  state.stripSheathing = lv.stripSheathing;
  sceneDirty = true;
  shadowDirty = true;
  syncStoreyPoleUI();
  if (!silent) requestRender();
}

function setCutZSlider(val) {
  const z = parseFloat(val);
  const wasFull = state.cutZ >= 29.0;
  state.cutZ = z;
  state.archLevel = "CUSTOM";
  const wantStrip = z < 24.5;
  if (wantStrip !== state.stripSheathing || wasFull !== (z >= 29.0)) {
    state.stripSheathing = wantStrip;
    sceneDirty = true;
  }
  shadowDirty = true;
  syncStoreyPoleUI();
  requestRender();
}

function snapToDatumTick(zVal) {
  if (zVal <= -20.0) {
    state.layers.xrayGround = true;
    const chk = document.getElementById("chk-xray-ground");
    if (chk) chk.checked = true;
    sceneDirty = true;
    const wPt = houseXY(-HW(214.6), HN(565.4));
    startFlight({ target: { x: wPt[0], y: wPt[1], z: zVal }, el: 0.22, dist: 120, ortho: false });
    return;
  }
  if (zVal >= 15.0) { setArchLevel("FULL"); return; }
  if (zVal >= 9.6)  { setArchLevel("ATTIC"); return; }
  if (zVal >= 8.2)  { setArchLevel("TOP"); return; }
  if (zVal >= 3.5)  { setArchLevel("L1"); return; }
  if (zVal >= -0.2) { setArchLevel("GRADE"); return; }
  setArchLevel("B1");
}

function setCutScope(scope) {
  state.cutScope = scope;
  if (scope === "bldg" && !getSelectedStructKey()) {
    state.selectedId = "STR-02";
    syncInspector();
    renderExplorerTree();
  }
  sceneDirty = true;
  shadowDirty = true;
  syncStoreyPoleUI();
  requestRender();
}

function toggleRoofXray(checked) {
  state.roofXray = checked;
  if (checked && state.stripSheathing && state.cutZ > 25.0) {
    state.stripSheathing = false;
    state.archLevel = "FULL";
  }
  sceneDirty = true;
  syncStoreyPoleUI();
  requestRender();
}

function getSectionRangeForCurrentFocus() {
  const sk = getSelectedStructKey() || "HOUSE";
  const b = STRUCT_BOUNDS[sk] || STRUCT_BOUNDS["HOUSE"];
  if (state.secMode === 1) return { min: b[2] - 8, max: b[3] + 8, mid: 0.5 * (b[2] + b[3]), label: "N" };
  return { min: b[0] - 8, max: b[1] + 8, mid: 0.5 * (b[0] + b[1]), label: "W" };
}

function setSectionMode(mode, keepCamera = false) {
  state.secMode = mode;
  sceneDirty = true;
  if (mode > 0) {
    const rng = getSectionRangeForCurrentFocus();
    state.secVal = rng.mid;
    if (state.cutZ < 20.0) {
      state.cutZ = 32.0;
      state.stripSheathing = false;
      state.archLevel = "FULL";
      sceneDirty = true;
    }
    if (!keepCamera) {
      const sk = getSelectedStructKey() || "HOUSE";
      const b = STRUCT_BOUNDS[sk] || STRUCT_BOUNDS["HOUSE"];
      const cx = 0.5 * (b[0] + b[1]), cy = 0.5 * (b[2] + b[3]);
      const span = Math.max(b[1] - b[0], b[3] - b[2]);
      startFlight({
        target: { x: cx, y: cy, z: sk === "HOUSE" ? 3.5 : 7.0 },
        az: mode === 1 ? 0.0 : Math.PI * 0.5,
        el: 0.08,
        dist: Math.max(82, span * 1.35),
        ortho: true
      });
    }
  }
  shadowDirty = true;
  syncStoreyPoleUI();
  requestRender();
}

function setSectionSlider(val) {
  state.secVal = parseFloat(val);
  shadowDirty = true;
  syncStoreyPoleUI();
  requestRender();
}

function setElevationView(mode) {
  state.elevView = mode;
  const selEl = document.getElementById("elev-select");
  if (selEl) selEl.value = mode;
  closePhotoLensCard();

  if (mode === "3d") {
    if (state.secMode > 0) setSectionMode(0, true);
    setNavMode("orbit");
    return;
  }
  if (mode === "plan") {
    if (state.secMode > 0) setSectionMode(0, true);
    setNavMode("plan");
    return;
  }
  if (mode === "secEW") { setSectionMode(1, false); return; }
  if (mode === "secNS") { setSectionMode(2, false); return; }

  // True Architectural Cardinal Orthographic Elevation (East / South / West / North)
  if (state.secMode > 0) setSectionMode(0, true);
  if (state.cutZ < 24.0) setArchLevel("FULL", true);

  const azMap = { south: 0.0, east: Math.PI * 0.5, north: Math.PI, west: -Math.PI * 0.5 };
  const sk = getSelectedStructKey();
  let tx = -275, ty = 710, tz = 8.0, dist = 420;
  if (sk && STRUCT_BOUNDS[sk]) {
    const b = STRUCT_BOUNDS[sk];
    tx = 0.5 * (b[0] + b[1]);
    ty = 0.5 * (b[2] + b[3]);
    tz = sk === "HOUSE" ? 5.0 : 8.5;
    dist = Math.max(88, Math.max(b[1] - b[0], b[3] - b[2]) * 1.32);
  } else if (state.dist < 250) {
    const hb = STRUCT_BOUNDS["HOUSE"];
    tx = 0.5 * (hb[0] + hb[1]); ty = 0.5 * (hb[2] + hb[3]); tz = 5.0; dist = 128;
  }
  state.navMode = "orbit";
  syncNavModeButtons();
  startFlight({ target: { x: tx, y: ty, z: tz }, az: azMap[mode] || 0, el: 0.03, dist, ortho: true }, 400);
}

function toggleStoreyPole(forceState) {
  state.storeyPoleOpen = forceState !== undefined ? forceState : !state.storeyPoleOpen;
  syncStoreyPoleUI();
  requestRender();
}

function syncStoreyPoleUI() {
  const pole = document.getElementById("storey-pole");
  const btn = document.getElementById("btn-storey-toggle");
  if (btn) btn.setAttribute("data-active", state.storeyPoleOpen ? "true" : "false");
  if (pole) {
    const drawerVis = !!(state.inspectorOpen && state.selectedId && ITEMS[state.selectedId]);
    const drwEl = document.getElementById("right-drawer");
    const drwW = (drwEl && drawerVis) ? Math.ceil(drwEl.getBoundingClientRect().width || 316) : 0;
    pole.style.display = state.storeyPoleOpen ? "flex" : "none";
    pole.style.right = drawerVis ? `${drwW + 22}px` : "10px";
  }

  document.querySelectorAll("[data-lvl-btn]").forEach(b => {
    b.setAttribute("data-active", b.getAttribute("data-lvl-btn") === state.archLevel ? "true" : "false");
  });

  const sl = document.getElementById("zcut-slider");
  if (sl) sl.value = String(Math.min(26.0, Math.max(-9.0, state.cutZ)));
  const zr = document.getElementById("zcut-readout");
  if (zr) {
    zr.textContent = state.cutZ >= 29.0
      ? (state.stripSheathing ? "Attic B.O.T." : "Uncut (+32')")
      : `EL. ${fmtArchFtIn(state.cutZ)}`;
  }

  const chkRx = document.getElementById("chk-roof-xray");
  if (chkRx) chkRx.checked = state.roofXray;
  document.getElementById("scope-all")?.setAttribute("data-active", state.cutScope === "all" ? "true" : "false");
  document.getElementById("scope-bldg")?.setAttribute("data-active", state.cutScope === "bldg" ? "true" : "false");
  [0, 1, 2].forEach(m => document.getElementById("sec-" + m)?.setAttribute("data-active", state.secMode === m ? "true" : "false"));

  const secRow = document.getElementById("sec-slider-row");
  if (secRow) {
    secRow.style.display = state.secMode > 0 ? "block" : "none";
    if (state.secMode > 0) {
      const rng = getSectionRangeForCurrentFocus();
      const sSl = document.getElementById("sec-slider");
      if (sSl) { sSl.min = String(rng.min); sSl.max = String(rng.max); sSl.value = String(state.secVal); }
      const sRd = document.getElementById("sec-readout");
      if (sRd) {
        const coordTxt = state.secMode === 1 ? `N = ${state.secVal.toFixed(1)}'` : `W = ${(-state.secVal).toFixed(1)}'`;
        sRd.textContent = coordTxt;
      }
    }
  }

  // Render Active Structure's AIA Storey Datum Schedule inside #datum-tick-list
  const sk = getSelectedStructKey() || (state.selectedId === "UTIL-WELL" ? "UTIL-WELL" : null);
  const profNames = { HOUSE: "STR-01 House", "STR-02": "Bldg 4 (Attic)", "STR-03": "Bldg 1 Pole", "STR-04": "Bldg 2 Pole", "STR-05": "Bldg 3 Brooder", "STR-06": "Bldg 5 Barn", "STR-07": "Bldg 6 Shop", "STR-08": "Bldg 7 Barn", "STR-09": "Shelter", "STR-11": "Playhouse (+12'-6\")", "UTIL-WELL": "140' Well Borehole" };
  const pNameEl = document.getElementById("storey-profile-name");
  if (pNameEl) pNameEl.textContent = sk ? (profNames[sk] || sk) : "Estate Benchmark";

  const tickBox = document.getElementById("datum-tick-list");
  if (tickBox) {
    const datums = getDatumProfileForSelection(state.selectedId);
    tickBox.innerHTML = datums.map(d => {
      const isBM = Math.abs(d.z) < 0.05;
      const nearCut = (state.cutZ < 29.0 && Math.abs(state.cutZ - d.z) < 1.1) ||
                      (state.archLevel === "ATTIC" && d.tag.includes("Attic") || (state.archLevel === "ATTIC" && d.tag.includes("B.O.T."))) ||
                      (state.archLevel === "B1" && d.z <= -7.5) ||
                      (state.archLevel === "FULL" && d.tag.startsWith("T.O.R."));
      return `<button class="datum-row ${nearCut ? 'active' : ''} ${isBM ? 'bm' : ''}" onclick="snapToDatumTick(${d.z})" title="Click to set architectural view at ${d.tag} (${d.sub})">
        <span class="datum-sym">⊕</span>
        <span class="datum-tag">${d.tag}</span>
        <span class="datum-val">${d.sub.split(" ")[0]}</span>
      </button>`;
    }).join("");
  }
  syncExplodeUI();
}

function syncExplodeUI() {
  const pct = Math.round((state.explodeAmt || 0) * 100);
  const sl = document.getElementById("explode-slider");
  if (sl) sl.value = String(pct);
  const rd = document.getElementById("explode-readout");
  if (rd) rd.textContent = pct > 0 ? `${pct}% (X)` : "0% (X)";
  const lSl = document.getElementById("layer-explode-slider");
  if (lSl) lSl.value = String(pct);
  const lRd = document.getElementById("layer-explode-val");
  if (lRd) lRd.textContent = `${pct}%`;
  const iSl = document.querySelector(".insp-exp-slider");
  if (iSl) iSl.value = String(pct);
  const iRd = document.querySelector(".insp-exp-val");
  if (iRd) iRd.textContent = `${pct}%`;
}

function flushDeferredInspectorSync() {
  if (_deferredInspSync) {
    _deferredInspSync = false;
    if (state.inspectorOpen) syncInspector();
  }
}

function setExplodeSlider(val, autoFrame = false, fromInspSlider = false) {
  const pct = Math.max(0, Math.min(100, parseFloat(val) || 0));
  const wasZero = state.explodeAmt <= 0.005;
  const prevInspOpen = state.inspectorOpen;
  state.explodeAmt = pct / 100.0;
  const nowZero = state.explodeAmt <= 0.005;

  if (!nowZero) {
    if (!getSelectedStructKey()) {
      const tk = getExplodeTargetKey();
      state.selectedId = tk === "HOUSE" ? "RM-GARAGE" : tk;
      state.inspectorOpen = true;
      state.inspectorTab = "asm";
      renderExplorerTree();
    } else if (wasZero && state.inspectorOpen) {
      state.inspectorTab = "asm";
    }
    if (state.cutZ < 24.0) setArchLevel("FULL", true);
    if (autoFrame) {
      const tk = getExplodeTargetKey();
      const b = STRUCT_BOUNDS[tk];
      if (b) {
        const cx = 0.5 * (b[0] + b[1]), cy = 0.5 * (b[2] + b[3]);
        const span = Math.max(b[1] - b[0], b[3] - b[2]);
        startFlight({ target: { x: cx, y: cy, z: 11.0 }, el: Math.max(0.34, Math.min(0.62, state.el)), dist: Math.max(78, span * 1.32), ortho: false }, 420);
      }
    }
    const wantKey = (typeof computeExplodeSceneCacheKey === "function") ? computeExplodeSceneCacheKey() : "";
    if (!sceneDirty && glBufs.hasDelta && wantKey && builtExplodeCacheKey === wantKey) {
      // Pure 120 FPS GPU Explode path: ZERO CPU geometry rebuild!
      applyExplodeAmtToPickData(state.explodeAmt);
    } else {
      sceneDirty = true;
    }
  } else {
    const keepZeroSelection = !!(state.detailStructKey || state.multiDetailSet || (state.manualIsoSet && state.manualIsoSet.size > 0) || (state.autoXraySet && state.autoXraySet.size > 0));
    if (!keepZeroSelection && (!state.selectedPart || !String(state.selectedPart.cat || "").startsWith("MEP_"))) {
      state.selectedPart = null;
      state.hoveredPart = null;
      state.isolatedPartId = null;
      state.isolatedRelId = null;
      state.highlightCat = null;
    }
    const wantZeroKey = (typeof computeExplodeSceneCacheKey === "function") ? computeExplodeSceneCacheKey() : "";
    if (!sceneDirty && glBufs.hasDelta && wantZeroKey && builtExplodeCacheKey === wantZeroKey) {
      applyExplodeAmtToPickData(0.0);
    } else {
      builtExplodeCacheKey = "";
      sceneDirty = true;
    }
  }

  shadowDirty = true;
  if (prevInspOpen !== state.inspectorOpen) syncStoreyPoleUI();
  else syncExplodeUI();

  // Never destroy .insp-exp-slider via innerHTML while the user is interacting with it!
  if (wasZero !== nowZero && state.inspectorOpen) {
    const draggingInspSlider = fromInspSlider || !!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("insp-exp-slider"));
    if (draggingInspSlider) _deferredInspSync = true;
    else syncInspector();
  }
  requestRender();
}

function toggleExplodeQuick() {
  if (state.explodeAmt > 0.04) setExplodeSlider(0, false);
  else setExplodeSlider(75, true);
}

// ============================================================================
// Photoreal Lens Controls, Time-of-Day Sun Bar & 9 Camera Photo-Lenses!
// ============================================================================
function setRenderLens(isPhoto) {
  state.photoreal = isPhoto;
  document.getElementById("lens-bim")?.setAttribute("data-active", !isPhoto ? "true" : "false");
  document.getElementById("lens-photo")?.setAttribute("data-active", isPhoto ? "true" : "false");
  const pb = document.getElementById("photoreal-bar");
  if (pb) pb.style.display = isPhoto ? "flex" : "none";
  if (!isPhoto) closePhotoLensCard();
  sceneDirty = true;
  shadowDirty = true;
  updateTodLabel();
  requestRender();
}

function formatTod(h) {
  let hr = Math.floor(h), mn = Math.round((h - hr) * 60);
  if (mn === 60) { hr++; mn = 0; }
  const ampm = hr >= 12 ? "PM" : "AM";
  const hr12 = hr > 12 ? hr - 12 : (hr === 0 ? 12 : hr);
  return `${hr12}:${mn < 10 ? "0" + mn : mn} ${ampm}`;
}

function setTimeOfDay(val) {
  state.timeOfDay = parseFloat(val);
  const sl = document.getElementById("tod-slider");
  if (sl) sl.value = state.timeOfDay;
  updateTodLabel();
  shadowDirty = true;
  requestRender();
}

function updateTodLabel() {
  const lbl = document.getElementById("tod-readout");
  if (lbl) lbl.textContent = formatTod(state.timeOfDay);
}

function toggleLensPins(checked) {
  state.showLensPins = checked;
  requestRender();
}

function populatePhotoLensSelect() {
  const sel = document.getElementById("photo-lens-select");
  if (!sel || typeof PHOTO_LENSES === "undefined") return;
  sel.innerHTML = `<option value="-1">Camera Lenses (${PHOTO_LENSES.length})…</option>` +
    PHOTO_LENSES.map((pl, i) => `<option value="${i}">${pl.title}</option>`).join("");
}

function activatePhotoLens(idx) {
  const i = parseInt(idx, 10);
  if (isNaN(i) || i < 0 || typeof PHOTO_LENSES === "undefined" || !PHOTO_LENSES[i]) {
    closePhotoLensCard();
    return;
  }
  if (!state.photoreal) setRenderLens(true);
  const pl = PHOTO_LENSES[i];
  state.activeLensIdx = i;
  const sel = document.getElementById("photo-lens-select");
  if (sel) sel.value = String(i);
  // Restore full ceilings & roofs at eye level so interior/exterior camera lenses are 100% enclosed!
  if (state.archLevel !== "FULL" || state.secMode > 0) {
    state.secMode = 0;
    setArchLevel("FULL", true);
  }
  setTimeOfDay(pl.tod);

  flight = null; state.ortho = false;
  state.navMode = "walk"; syncNavModeButtons();
  state.eye.x = -pl.w; state.eye.y = pl.n; state.eye.z = pl.z;
  state.eye.yaw = pl.yaw; state.eye.pitch = pl.pitch;

  const card = document.getElementById("lens-card");
  const img = document.getElementById("lens-card-img");
  const ghostImg = document.getElementById("lens-ghost-overlay");
  const titleEl = document.getElementById("lens-card-title");
  const metaEl = document.getElementById("lens-card-meta");
  const src = "data:image/jpeg;base64," + pl.jpg;
  if (img) img.src = src;
  if (ghostImg) ghostImg.src = src;
  if (titleEl) titleEl.textContent = pl.title;
  if (metaEl) metaEl.textContent = `W=${pl.w}' · N=${pl.n}' · Eye EL. ${fmtArchFtIn(pl.z)} · ${formatTod(pl.tod)}`;
  if (card) card.style.display = "block";
  requestRender();
}

function stepPhotoLens(delta) {
  if (typeof PHOTO_LENSES === "undefined" || !PHOTO_LENSES.length) return;
  const next = ((state.activeLensIdx < 0 ? 0 : state.activeLensIdx + delta) + PHOTO_LENSES.length) % PHOTO_LENSES.length;
  activatePhotoLens(next);
}

function setLensGhostAlpha(val) {
  state.lensGhostAlpha = parseFloat(val) / 100;
  const ghostImg = document.getElementById("lens-ghost-overlay");
  if (ghostImg) {
    ghostImg.style.opacity = String(state.lensGhostAlpha);
    ghostImg.style.display = state.lensGhostAlpha > 0.01 ? "block" : "none";
  }
}

function closePhotoLensCard() {
  state.activeLensIdx = -1;
  const card = document.getElementById("lens-card");
  if (card) card.style.display = "none";
  const sel = document.getElementById("photo-lens-select");
  if (sel) sel.value = "-1";
  setLensGhostAlpha(0);
  const sl = document.getElementById("lens-ghost-slider");
  if (sl) sl.value = "0";
  requestRender();
}

// ============================================================================
// Standard Workspace UI Actions
// ============================================================================
function populatePresetSelect() {
  const sel = document.getElementById("preset-select");
  if (!sel) return;
  const groups = {};
  VIEW_PRESETS.forEach(vp => { (groups[vp.group] = groups[vp.group] || []).push(vp); });
  const customBms = (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) ? window.__customBookmarks : [];
  const customOptGroup = customBms.length > 0
    ? `<optgroup label="★ Saved Views">` + customBms.map(bm => `<option value="BM::${escHtml(bm.id)}">★ ${escHtml(bm.label)}</option>`).join("") + `</optgroup>`
    : "";
  sel.innerHTML = customOptGroup + Object.entries(groups).map(([gName, list]) =>
    `<optgroup label="${gName}">` + list.map(v => `<option value="${v.id}">${v.label}</option>`).join("") + `</optgroup>`
  ).join("");
}

function applyCustomBookmarkById(bmId) {
  const list = (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) ? window.__customBookmarks : [];
  const bm = list.find(x => x.id === bmId);
  if (!bm) return;
  closePhotoLensCard();
  if (bm.archLevel && typeof setArchLevel === "function") setArchLevel(bm.archLevel, true);
  if (bm.photoreal !== undefined && state.photoreal !== Boolean(bm.photoreal)) {
    setRenderLens(Boolean(bm.photoreal));
  }
  if (bm.explodeAmt !== undefined && Math.abs((state.explodeAmt || 0) - Number(bm.explodeAmt)) > 0.005) {
    setExplodeSlider(Math.round(Number(bm.explodeAmt) * 100), true);
  }
  if (bm.mepXray !== undefined && state.layers && Boolean(state.layers.mepXray) !== Boolean(bm.mepXray)) {
    toggleMepXray();
  }
  if (bm.selectedId && ITEMS[bm.selectedId]) selectItem(bm.selectedId, false);
  if (bm.target) {
    startFlight({
      target: { x: bm.target.x, y: bm.target.y, z: bm.target.z },
      az: Number(bm.az !== undefined ? bm.az : state.az),
      el: Number(bm.el !== undefined ? bm.el : state.el),
      dist: Number(bm.dist !== undefined ? bm.dist : state.dist),
      ortho: Boolean(bm.ortho)
    }, 460);
  }
  const sel = document.getElementById("preset-select");
  if (sel) sel.value = "BM::" + bmId;
}

function openBookmarkModal() {
  const modal = document.getElementById("bookmark-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderBookmarkList();
  const inp = document.getElementById("bm-new-name");
  if (inp) setTimeout(() => inp.focus(), 40);
}

function closeBookmarkModal() {
  const modal = document.getElementById("bookmark-modal");
  if (modal) modal.style.display = "none";
}

function renderBookmarkList() {
  const box = document.getElementById("bookmark-list");
  if (!box) return;
  const list = (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) ? window.__customBookmarks : [];
  if (!list.length) {
    box.innerHTML = `<div class="equip-row"><div class="equip-meta">No custom 3D camera views saved yet. Frame any room, barn, or elevation and click <strong>Save Current View</strong> above!</div></div>`;
    return;
  }
  box.innerHTML = list.map(bm => `
    <div class="equip-row" style="flex-direction:row; align-items:center; justify-content:space-between; gap:8px;">
      <div style="min-width:0;">
        <div style="font-weight:700; font-size:13px;">★ ${escHtml(bm.label)}</div>
        <div class="equip-meta">${escHtml(bm.createdAt || "")} · Level ${escHtml(bm.archLevel || "FULL")} · Zoom ${Math.round(Number(bm.dist || 0))}'</div>
      </div>
      <div style="display:flex; gap:5px; flex-shrink:0;">
        <button onclick="jumpToCustomBookmarkUI('${escHtml(bm.id)}')" class="ot-chip" data-active="true">Jump</button>
        <button onclick="deleteCustomBookmarkUI('${escHtml(bm.id)}')" class="ot-chip">Delete</button>
      </div>
    </div>`).join("");
}

function saveCurrentCameraBookmarkUI() {
  const inp = document.getElementById("bm-new-name");
  const raw = inp ? inp.value.trim() : "";
  const label = raw || `Saved View ${(window.__customBookmarks || []).length + 1}`;
  const bm = {
    id: "BM-" + Date.now().toString(36).toUpperCase(),
    label,
    createdAt: new Date().toISOString().slice(0, 10),
    target: { x: state.target.x, y: state.target.y, z: state.target.z },
    az: state.az,
    el: state.el,
    dist: state.dist,
    ortho: Boolean(state.ortho),
    archLevel: state.archLevel || "FULL",
    photoreal: Boolean(state.photoreal),
    explodeAmt: Number((state.explodeAmt || 0).toFixed(2)),
    mepXray: Boolean(state.layers && state.layers.mepXray),
    selectedId: state.selectedId || null
  };
  if (typeof window !== "undefined") {
    window.__customBookmarks = [...(window.__customBookmarks || []), bm];
    if (typeof window.__persistCustomBookmarks === "function") {
      window.__persistCustomBookmarks();
    } else {
      try { localStorage.setItem("parcelcraft_bookmarks_v1", JSON.stringify(window.__customBookmarks)); } catch (e) {}
    }
  }
  if (inp) inp.value = "";
  if (typeof syncParametricPropertyRegistries === "function") syncParametricPropertyRegistries();
if (typeof syncPropertyHeaderBranding === "function") syncPropertyHeaderBranding();
populatePresetSelect();
  renderBookmarkList();
}

function jumpToCustomBookmarkUI(bmId) {
  closeBookmarkModal();
  applyCustomBookmarkById(bmId);
}

function deleteCustomBookmarkUI(bmId) {
  if (typeof window === "undefined") return;
  window.__customBookmarks = (window.__customBookmarks || []).filter(x => x.id !== bmId);
  if (typeof window.__persistCustomBookmarks === "function") {
    window.__persistCustomBookmarks();
  } else {
    try { localStorage.setItem("parcelcraft_bookmarks_v1", JSON.stringify(window.__customBookmarks)); } catch (e) {}
  }
  if (typeof syncParametricPropertyRegistries === "function") syncParametricPropertyRegistries();
if (typeof syncPropertyHeaderBranding === "function") syncPropertyHeaderBranding();
populatePresetSelect();
  renderBookmarkList();
}

function applyPreset(id) {
  if (String(id || "").startsWith("BM::")) {
    applyCustomBookmarkById(String(id).slice(4));
    return;
  }
  const vp = VIEW_PRESETS.find(v => v.id === id);
  if (!vp) return;
  closePhotoLensCard();
  if (state.secMode > 0) { state.secMode = 0; shadowDirty = true; }
  state.elevView = vp.ortho ? "plan" : "3d";
  const elSel = document.getElementById("elev-select");
  if (elSel) elSel.value = state.elevView;

  const sel = document.getElementById("preset-select");
  if (sel) sel.value = id;
  if (vp.lvl) setArchLevel(vp.lvl, true);
  else if (state.cutZ < 24.0 && !vp.sel?.startsWith("RM-")) setArchLevel("FULL", true);

  const wantExp = vp.explode !== undefined ? vp.explode : 0.0;
  if (state.selectedPart || state.isolatedPartId || state.highlightCat) {
    state.selectedPart = null; state.hoveredPart = null;
    state.isolatedPartId = null; state.isolatedRelId = null; state.highlightCat = null;
    sceneDirty = true; shadowDirty = true;
  }
  if (Math.abs(state.explodeAmt - wantExp) > 0.005) {
    state.explodeAmt = wantExp;
    if (wantExp > 0.01) state.inspectorTab = "asm";
    sceneDirty = true;
    shadowDirty = true;
  }
  if (vp.gisLens !== undefined) setGisLens(vp.gisLens, true);
  if (vp.xrayGround !== undefined) {
    state.layers.xrayGround = vp.xrayGround;
    const chk = document.getElementById("chk-xray-ground");
    if (chk) chk.checked = vp.xrayGround;
    sceneDirty = true;
  }
  if (vp.ortho) {
    state.navMode = "plan"; syncNavModeButtons();
  } else if (state.navMode === "plan") {
    state.navMode = "orbit"; syncNavModeButtons();
  }
  if (vp.sel) selectItem(vp.sel, false);
  else syncStoreyPoleUI();

  startFlight({
    target: { x: -vp.target.w, y: vp.target.n, z: vp.target.z },
    az: vp.az, el: vp.el, dist: vp.dist, ortho: !!vp.ortho
  });
}

function setNavMode(mode, skipFlight = false) {
  const prev = state.navMode;
  state.navMode = mode;
  if (prev === "walk" || mode === "walk") sceneDirty = true;
  syncNavModeButtons();
  const wb = document.getElementById("walk-banner");
  if (wb) wb.style.display = (mode === "walk" && !state.photoreal) ? "block" : "none";

  if (mode === "plan") {
    closePhotoLensCard();
    state.elevView = "plan";
    const elSel = document.getElementById("elev-select"); if (elSel) elSel.value = "plan";
    startFlight({ az: 0.0, el: 1.568, dist: Math.max(120, state.dist), ortho: true }, 380);
  } else if (mode === "walk") {
    flight = null; state.ortho = false;
    state.elevView = "3d";
    const elSel = document.getElementById("elev-select"); if (elSel) elSel.value = "3d";
    const zEye = state.cutZ < 0.6 ? -2.4 : 5.8;
    if (state.cutZ >= 0.6 && state.cutZ < 9.0) setArchLevel("FULL", true);
    const pullBack = Math.min(48, Math.max(14, state.dist * 0.25));
    state.eye.x = state.target.x + pullBack * Math.sin(state.az);
    state.eye.y = state.target.y - pullBack * Math.cos(state.az);
    state.eye.z = zEye;
    state.eye.yaw = state.az;
    state.eye.pitch = -0.04;
    requestRender();
  } else {
    closePhotoLensCard();
    state.ortho = false;
    state.elevView = "3d";
    const elSel = document.getElementById("elev-select"); if (elSel) elSel.value = "3d";
    if (prev === "walk" && !skipFlight) {
      state.az = state.eye.yaw; state.el = 0.58; state.dist = 95;
      state.target = { x: state.eye.x - 35*Math.sin(state.eye.yaw), y: state.eye.y + 35*Math.cos(state.eye.yaw), z: Math.max(0, state.eye.z - 3) };
    } else if ((prev === "plan" || state.el < 0.2) && !skipFlight) {
      startFlight({ el: 0.68, ortho: false }, 360);
    }
    requestRender();
  }
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function syncNavModeButtons() {
  ["orbit", "walk", "plan"].forEach(m => {
    const b = document.getElementById("cam-" + m);
    if (b) b.setAttribute("data-active", m === state.navMode ? "true" : "false");
  });
}

function snapNorthUp() {
  if (state.navMode === "walk") { state.eye.yaw = 0; state.eye.pitch = 0; requestRender(); return; }
  startFlight({ az: 0.0, el: state.ortho ? (state.el < 0.25 ? state.el : 1.568) : Math.max(0.45, state.el), ortho: state.ortho }, 340);
}

function setLeftTab(tab) {
  if (tab && typeof getActiveWorkspace === "function" && getActiveWorkspace() !== "3d" && typeof setActiveWorkspace === "function") {
    setActiveWorkspace("3d", { silent: true });
  }
  state.leftTab = (state.leftTab === tab) ? null : tab;
  if (!state.leftTab) state.hoveredTreeNode = null;
  const drawer = document.getElementById("left-drawer");
  if (drawer) {
    drawer.style.display = state.leftTab ? "flex" : "none";
    drawer.setAttribute("data-tab", state.leftTab || "");
    drawer.style.width = (state.leftTab === "explorer") ? `${state.explorerWidth}px` : "";
  }
  const topTreeBtn = document.getElementById("btn-tree-top");
  if (topTreeBtn) topTreeBtn.setAttribute("data-active", state.leftTab === "explorer" ? "true" : "false");
  const topBuildBtn = document.getElementById("btn-build-top");
  if (topBuildBtn) topBuildBtn.setAttribute("data-active", state.leftTab === "planner" ? "true" : "false");
  const panelsBtn = document.getElementById("btn-3d-panels");
  if (panelsBtn) panelsBtn.setAttribute("data-active", state.leftTab ? "true" : "false");

  const expPane = document.getElementById("pane-explorer");
  const photosPane = document.getElementById("pane-photos");
  const docsPane = document.getElementById("pane-docs");
  const scrollWrap = document.getElementById("left-drawer-scroll");
  const resizer = document.getElementById("left-drawer-resizer");
  if (expPane) expPane.style.display = (state.leftTab === "explorer") ? "flex" : "none";
  if (photosPane) photosPane.style.display = (state.leftTab === "photos") ? "flex" : "none";
  if (docsPane) docsPane.style.display = (state.leftTab === "docs") ? "flex" : "none";
  if (scrollWrap) scrollWrap.style.display = (state.leftTab && state.leftTab !== "explorer" && state.leftTab !== "photos" && state.leftTab !== "docs") ? "block" : "none";
  if (resizer) resizer.style.display = (state.leftTab === "explorer") ? "block" : "none";

  ["explorer", "planner", "photos", "docs", "layers", "gaps", "help"].forEach(t => {
    const btn = (t !== "gaps") ? document.getElementById("tab-btn-" + t) : null;
    const pane = document.getElementById("pane-" + t);
    if (btn) btn.setAttribute("data-active", state.leftTab === t ? "true" : "false");
    if (pane && t !== "explorer" && t !== "photos" && t !== "docs") pane.style.display = state.leftTab === t ? "block" : "none";
  });
  const titles = { explorer: "Buildings & Items", planner: "Renovation Planner", photos: "Property Photos", docs: "Documents & Manuals", layers: "Show / Hide Layers", gaps: "Property Checklist", help: "Keyboard Shortcuts" };
  const dt = document.getElementById("drawer-title");
  if (dt && state.leftTab) dt.textContent = titles[state.leftTab];
  if (state.leftTab === "explorer" && typeof openAndRefreshObjectTree === "function") openAndRefreshObjectTree();
  if (state.leftTab === "planner" && typeof renderPlannerPane === "function") renderPlannerPane();
  if (state.leftTab === "photos" && typeof openAndRefreshPhotoVault === "function") openAndRefreshPhotoVault();
  if (state.leftTab === "docs" && typeof openAndRefreshDocVault === "function") openAndRefreshDocVault();
  if (state.leftTab === "gaps") renderGapsPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
  requestRender();
}

function setSegGroup(prefix, values, activeVal) {
  values.forEach(v => {
    const el = document.getElementById(prefix + "-" + v);
    if (el) el.setAttribute("data-active", v === activeVal ? "true" : "false");
  });
}

function setBarnMode(mode) { state.barnMode = mode; setSegGroup("bm", ["solid", "xray", "none"], mode); sceneDirty = true; requestRender(); }
function setTreeMode(mode) { state.treeMode = mode; setSegGroup("tr", ["solid", "ghost", "off"], mode); sceneDirty = true; requestRender(); }
function setGridMode(mode) { state.gridMode = mode; setSegGroup("gr", ["10", "50", "100", "off"], mode); sceneDirty = true; requestRender(); }
function setLabelMode(mode) { state.labelMode = mode; setSegGroup("lb", ["smart", "sel", "all", "off"], mode); requestRender(); }

function setAerialBase(mode) {
  state.aerialBase = mode;
  setSegGroup("ab", ["clean", "gis"], mode);
  requestRender();
}

function toggleTerrain3D(checked) {
  state.terrain3D = checked;
  const chk = document.getElementById("chk-terrain-3d");
  if (chk) chk.checked = checked;
  sceneDirty = true;
  shadowDirty = true;
  syncGisLegendUI();
  requestRender();
}

function setGisLens(mode, silent = false) {
  state.gisLens = mode || "off";
  if (state.gisLens !== "off") closePhotoLensCard();
  const sel = document.getElementById("gis-lens-select");
  if (sel) sel.value = state.gisLens;
  setSegGroup("gis-btn", ["off", "topo", "soil", "legal", "climate"], state.gisLens);
  syncGisLegendUI();
  sceneDirty = true;
  if (!silent) requestRender();
}

function syncGisLegendUI() {
  const card = document.getElementById("gis-legend-card");
  const title = document.getElementById("gis-legend-title");
  const body = document.getElementById("gis-legend-body");
  if (!card || !title || !body) return;
  if (state.gisLens === "off" || state.activeLensIdx >= 0) {
    card.style.display = "none";
    return;
  }
  card.style.display = "block";
  const sw = (hex, txt) => `<div style="display:flex; align-items:center; gap:7px; margin:2px 0;"><span style="width:12px; height:12px; border-radius:3px; background:${hex}; flex-shrink:0; border:1px solid rgba(255,255,255,0.25);"></span><span>${txt}</span></div>`;
  if (state.gisLens === "topo") {
    title.textContent = "USGS 3DEP 1-Meter LiDAR & Runoff";
    body.innerHTML =
      sw("#10e0b8", "Index Contours (1,120' / 1,130' / 1,135' BM / 1,140')") +
      sw("#facc15", "2-ft Intermediate Contours (1,112'–1,145' NAVD88)") +
      sw("#38bdf8", "Snowmelt & Stormwater Downhill Vectors") +
      `<div style="margin-top:6px; padding-top:6px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
        <span style="color:var(--muted-foreground);">Relief: 33.2' across 44.18 ac</span>
        <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-weight:600;">
          <input type="checkbox" ${state.terrain3D ? "checked" : ""} onchange="toggleTerrain3D(this.checked)" style="accent-color:var(--primary);" /> 3D Mesh
        </label>
      </div>`;
  } else if (state.gisLens === "soil") {
    const p = (typeof getActivePropertyProfile === "function") ? getActivePropertyProfile() : {};
    title.textContent = "USDA NRCS SSURGO Soil Survey";
    body.innerHTML =
      sw("#f59e0b", escHtml(p.soilPrimary || "Primary Parcel Soil Series & Bearing Zone")) +
      sw("#ea580c", escHtml(p.soilSecondary || "Secondary Slope / Timber Soil Strata")) +
      `<div style="margin-top:5px; color:var(--muted-foreground);">${escHtml(p.soilNotes || "Configure NRCS SSURGO soil drainage, bearing, and well-seal notes in Property Hub -> Profile & Climate.")}</div>`;
  } else if (state.gisLens === "legal") {
    const p = (typeof getActivePropertyProfile === "function") ? getActivePropertyProfile() : {};
    title.textContent = "Setbacks, Easements, Leases & ROW";
    body.innerHTML =
      sw("#f59e0b", "Exclusion / Hazard Buffer Zones") +
      sw("#a855f7", "Recorded Utility & Flowline Easements") +
      sw("#38bdf8", escHtml(p.legalSetbacks || "Roadway ROW & Municipal Building Setbacks")) +
      `<div style="margin-top:5px; color:var(--muted-foreground);">${escHtml(p.legalDescription || "Configure parcel PIN, deed liber/page, and setback notes in Property Hub.")}</div>`;
  } else if (state.gisLens === "climate") {
    const p = (typeof getActivePropertyProfile === "function") ? getActivePropertyProfile() : {};
    const snow = Number(p.climateSnowPsf || 35);
    const frost = Number(p.climateFrostIn || 36);
    const lat = Number(p.latitudeDeg || 42.0);
    title.textContent = `Wind, ${snow} psf Snow & Solar Profile`;
    body.innerHTML =
      sw("#38bdf8", "Prevailing Winter Storm Wind Vector") +
      sw("#bae6fd", `Design Ground Snow Load: ${snow} psf · Frost Depth: ${frost}"`) +
      sw("#f59e0b", `${lat.toFixed(2)}°N Solstice & Equinox Solar Path Arcs`) +
      sw("#1d4ed8", "South-Facing Roof Azimuth Solar PV Candidate Planes");
  }
}
function setSatOpacity(val) {
  state.satOpacity = Math.max(0, Math.min(1, parseFloat(val) / 100));
  const lbl = document.getElementById("sat-opacity-val");
  if (lbl) lbl.textContent = Math.round(state.satOpacity * 100) + "%";
  requestRender();
}
function toggleLayer(key, checked) {
  state.layers[key] = checked;
  if (key === "mepXray") {
    const btn = document.getElementById("btn-mep-xray");
    if (btn) btn.setAttribute("data-active", checked ? "true" : "false");
    const chk = document.getElementById("chk-mep-xray");
    if (chk) chk.checked = checked;
  } else if (key === "interiorMep") {
    const chk = document.getElementById("chk-int-mep");
    if (chk) chk.checked = checked;
  }
  sceneDirty = true;
  shadowDirty = true;
  if (state.inspectorOpen) syncInspector();
  requestRender();
}

function toggleMepXray(forceVal) {
  const next = forceVal !== undefined ? !!forceVal : !state.layers.mepXray;
  if (next && state.layers.interiorMep === false) {
    state.layers.interiorMep = true;
    const chkInt = document.getElementById("chk-int-mep");
    if (chkInt) chkInt.checked = true;
  }
  toggleLayer("mepXray", next);
}

function selectItem(id, fly = false, fromTree = false) {
  const prevSk = getSelectedStructKey();
  state.selectedId = id;
  state.selectedGroupNode = null;
  state.activeClash = null;
  if (!fromTree) {
    state.selectedPart = null;
    state.hoveredPart = null;
    if (state.autoXraySet) {
      state.autoXraySet = null;
      syncVisAndDetailTargets(true);
    }
  }
  state.inspectorOpen = !!id;
  if (state.provMode && fromTree === false) syncVisAndDetailTargets(true);
  if (prevSk !== getSelectedStructKey()) {
    state.selectedPart = null;
    state.hoveredPart = null;
    state.isolatedPartId = null;
    state.isolatedRelId = null;
    state.highlightCat = null;
    if (state.cutScope === "bldg" || state.explodeAmt > 0.005) {
      sceneDirty = true;
      shadowDirty = true;
    }
  }
  syncInspector();
  syncStoreyPoleUI();
  if (!fromTree && state.leftTab === "explorer" && typeof syncTreeToViewportSelection === "function") {
    syncTreeToViewportSelection(false);
  } else {
    renderExplorerTree();
  }
  if (state.leftTab === "gaps") renderGapsPane();
  if (fly && id && ITEMS[id]) {
    closePhotoLensCard();
    const f = ITEMS[id].focus;
    if (state.explodeAmt <= 0.005 && !state.autoXraySet && !state.manualIsoSet) {
      if (id.startsWith("RM-LL") && state.cutZ > 0.5) setArchLevel("B1", true);
      else if (id.startsWith("RM-") && !id.startsWith("RM-LL") && state.cutZ > 20.0 && !state.photoreal && id !== "RM-GARAGE" && id !== "RM-PORCH") setArchLevel("TOP", true);
      else if (!id.startsWith("RM-") && state.archLevel === "B1") setArchLevel("FULL", true);
    }
    startFlight({ target: { x: -f.w, y: f.n, z: state.explodeAmt > 0.005 ? f.z + 5.0 : f.z }, dist: state.explodeAmt > 0.005 ? Math.max(78, f.dist * 1.15) : f.dist, el: Math.max(0.38, Math.min(0.85, state.el)), ortho: false });
  } else {
    requestRender();
  }
  if (typeof updateContextCoach === "function") updateContextCoach();
}

if (typeof ITEMS !== "undefined" && !ITEMS["SITE-CIVIL"]) {
  ITEMS["SITE-CIVIL"] = {
    id: "SITE-CIVIL",
    group: "Grounds & Land",
    name: "Roadway Frontage, Driveways, Culverts & Entry",
    status: "verified",
    confidence: "SURVEY + ORTHO",
    focus: { w: 40, n: 60, z: 0, dist: 220 },
    elevations: "Datum Benchmark EL. 0'-0\"",
    dims: "Configured in Active Property DB Profile",
    materials: "Asphalt roadway frontage, galvanized drainage culverts, compacted gravel drives",
    mep: "Primary overhead/URD electric & telecom corridor along frontage ROW",
    gapIds: [],
    gapsSummary: "Verify driveway approaches, drainage culverts, and address marker in Field Docs.",
    sources: "ParcelCraft Property DB",
    notes: "Site civil infrastructure including driveways, aprons, culverts, and property entry signage."
  };
}

const PART_CAT_LABELS = {
  ROOF_PANEL: "29-Ga Ribbed Steel Roof Panel",
  SHINGLE: "Individual 39-3/8\"×13-1/4\" Arch. Shingle",
  STARTER_SHINGLE: "Eave Starter Strip Shingle",
  RIDGE_CAP: "12\"×12\" Folded Ridge-Cap Shingle",
  UNDERLAYMENT: "Ice & Water Shield / Roof Underlayment",
  WALL_PANEL: "Exterior Wall Panel / Lap Plank",
  SCREEN_PANEL: "Extruded-Aluminum Porch Screen Panel",
  GABLE_PANEL: "Mitered Gable Panel",
  LINER_PANEL: "29-Ga Interior Ceiling Liner",
  CEIL_LINER: "Interior Gypsum / T&G Wood Ceiling & Scuttle",
  INT_WALL: "Interior 2×4 Stud Partition Wall",
  OSB_SHEET: "APA Structural OSB Sheet",
  TRIM: "Sheet-Metal Trim / Vent",
  PURLIN: "2×4 Roof Purlin",
  GIRT: "2×6 Wall Girt",
  TRUSS: "Engineered Wood Fink Truss",
  STUD: "2×4 Dimensional Wall Stud",
  PLATE: "2×4 Wall Top / Sole Plate",
  BEAM: "Structural Steel / Wood Girder",
  CARRIER: "2×10 Truss Carrier Header",
  POST: "6×6 / Lally Structural Column",
  STAIR: "Wood Stair Tread / Entry Step Landing",
  FOOTING: "Concrete Strip / Frost Pad Footing",
  STEM_WALL: "CMU / Concrete Frost Stem Wall",
  ANCHOR_BOLT: "1/2\"×10\" HDG J-Bolt Sill Anchor",
  SUBBASE: "4\" MDOT 21AA Granular Sub-Base",
  VAPOR_INSUL: "10-mil Vapor Barrier / Rigid XPS / Batt Insulation",
  FLOOR_SLAB: "Control-Jointed Floor Slab Bay",
  JOIST: "Dimensional Floor / Deck Joist",
  SUBFLOOR: "4'×8' × 3/4\" T&G OSB Subfloor",
  FINISH_FLOOR: "Architectural Finish Flooring",
  DOOR: "Structural Door Leaf / Section",
  WINDOW: "Insulated Low-E Vinyl Window Unit",
  HINGE: "Structural Door Hinge / Trolley",
  HARDWARE: "Door Track / Trolley / Lock / Spring",
  GUSSET: "20-Ga Connector Gusset Plate",
  CLIP: "Simpson H2.5A Hurricane Tie",
  BOLT: "Structural Hex Through-Bolt",
  CABINET: "Built-In Millwork, Cabinetry & Shelving",
  APPLIANCE: "Conveyed Appliance & Mechanical Equipment",
  FURNITURE: "Interior & Patio Furnishings",
  MEP: "Mechanical / HVAC Equipment",
  MEP_PANEL: "Electrical Panel / Utility Meter",
  MEP_WIRE: "Electrical Wiring / Conduit Run",
  MEP_DEVICE: "Wall Switch / Receptacle / GFCI",
  MEP_LIGHT: "Luminaire / Opener / Control Sensor",
  MEP_HVAC: "HVAC Equipment / Duct / Vent / Register",
  MEP_PLUMB: "Plumbing / Water / DWV / Gas Piping",
  SCREW_10: "#10-14 EPDM Self-Drilling Screw",
  ROOF_NAIL: "11-Ga × 1-1/4\" HDG 3/8\"-Head Roofing Nail",
  NAIL_8D: "8d Ring-Shank Structural Nail",
  FENCE_RUN: "Woven-Wire Rotational Paddock / Backstop Fence",
  FARM_GATE: "12'-0\" Galvanized Tubular Livestock Gate",
  SITE_CIVIL: "Highway, Gravel Driveways, Aprons & Culverts",
  SITE_UTIL: "Subsurface & Overhead Site Utility Infrastructure",
  TREE_PINE: "Mature Red Pine & Conifer Timber",
  TREE_DECID: "Deciduous Hardwood Shade Tree"
};

function escHtml(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function selectPart(partObj, flyTo = false, fromTree = false) {
  if (!partObj) { clearSelectedPart(); return; }
  state.activeClash = null;
  const prevSk = getSelectedStructKey();
  state.selectedPart = partObj;
  state.selectedGroupNode = null;
  const pidStr = String(partObj.partId || "");
  const isScenPart = pidStr.startsWith("SCEN::");
  if (typeof SCEN_STATE !== "undefined") {
    if (isScenPart) {
      const segs = pidStr.split("::");
      SCEN_STATE.selectedElementId = segs[2] || null;
      if (state.leftTab === "planner" && typeof renderPlannerPane === "function") renderPlannerPane();
    } else {
      SCEN_STATE.selectedElementId = null;
    }
  }
  if (partObj.parentId && ITEMS[partObj.parentId]) state.selectedId = partObj.parentId;
  state.inspectorOpen = true;
  const isMepPart = String(partObj.cat || "").startsWith("MEP_");
  if (isScenPart) {
    state.inspectorTab = "specs";
  } else if (state.explodeAmt <= 0.005 && isMepPart) {
    state.inspectorTab = "mep";
  } else if (!computeStandardAssemblyBOM(state.selectedId) && !isMepPart) {
    state.inspectorTab = "specs";
  } else if (state.inspectorTab !== "mep" || !isMepPart) {
    state.inspectorTab = "asm";
  }
  if (state.isolatedPartId && state.isolatedPartId !== partObj.partId && state.isolatedPartId !== partObj.relId && state.isolatedRelId !== partObj.partId) {
    state.isolatedPartId = partObj.partId;
    state.isolatedRelId = partObj.relId || null;
    sceneDirty = true;
    shadowDirty = true;
  }

  // Automatic 0%-explode in-place X-Ray reveal when selecting concealed internal building parts (unless manualIsoSet is active)
  if (!isScenPart && state.explodeAmt <= 0.005 && !(state.manualIsoSet && state.manualIsoSet.size > 0)) {
    const sk = structKeyForParentId(partObj.parentId);
    if (sk && isConcealedBuildingPart(partObj)) {
      if (state.cutZ < 24.0 && (fromTree || state.archLevel !== "FULL")) {
        // Keep current cut if already open, otherwise full X-ray shell handles visibility cleanly
      }
      const xSet = new Set([partObj.partId]);
      if (partObj.relId) xSet.add(partObj.relId);
      if (typeof _propCatalog !== "undefined" && _propCatalog) {
        const ch = _propCatalog.childrenByRelId.get(partObj.partId);
        if (ch) ch.forEach(c => xSet.add(c.partId));
        if (_propCatalog.fastByRelPanel.has(partObj.partId)) xSet.add("FGRP:" + partObj.partId);
      }
      state.autoXraySet = xSet;
      syncVisAndDetailTargets(true);
    } else if (sk && fromTree) {
      // Exterior skin part on a building selected from tree at 0% explode: keep solid shell, activate discrete OBBs for crisp 3D outline!
      state.autoXraySet = null;
      state.detailStructKey = sk;
      state.multiDetailSet = null;
      state.multiDetailKey = "";
      state.autoGroundXray = (partObj.cz !== undefined && partObj.cz < -0.18);
      sceneDirty = true;
      shadowDirty = true;
    } else {
      const hadAuto = !!state.autoXraySet || !!state.autoGroundXray;
      state.autoXraySet = null;
      if (hadAuto || (partObj.cz !== undefined && partObj.cz < -0.18)) syncVisAndDetailTargets(true);
    }
  }

  if (prevSk !== getSelectedStructKey()) {
    sceneDirty = true;
    shadowDirty = true;
  }
  if (!fromTree && state.leftTab === "explorer" && typeof syncTreeToViewportSelection === "function") {
    syncTreeToViewportSelection(false);
  } else if (prevSk !== getSelectedStructKey()) {
    renderExplorerTree();
  }
  syncInspector();
  syncStoreyPoleUI();
  if (flyTo) zoomToSelectedPart();
  else requestRender();
}

function selectPartById(partId, flyTo = false) {
  if (!partId) return;
  const arr = partBoxesById.get(partId);
  const b = (arr && arr.length) ? arr[0] : partPickBoxes.find(x => x.meta.partId === partId);
  if (b) {
    selectPart(Object.assign({}, b.meta, { cx: b.cx, cy: b.cy, cz: b.cz }), flyTo, false);
    return;
  }
  const cat = ensurePropertyCatalog();
  const pm = cat.partsMap.get(partId);
  if (pm) {
    selectPart(Object.assign({}, pm), flyTo, true);
    if (state.leftTab === "explorer") syncTreeToViewportSelection(false);
    return;
  }
  const fSep = partId.indexOf("::F-");
  if (fSep !== -1) {
    const rp = partId.slice(0, fSep), seq = parseInt(partId.slice(fSep + 4), 10);
    const fgList = cat.fastByRelPanel.get(rp);
    if (fgList && fgList.length) {
      const fMeta = buildFastenerPartMetaFromCatalog(fgList[0], seq);
      if (fMeta) {
        selectPart(fMeta, flyTo, true);
        if (state.leftTab === "explorer") syncTreeToViewportSelection(false);
      }
    }
  }
}

function zoomToSelectedPart() {
  const p = state.selectedPart;
  if (!p) return;
  closePhotoLensCard();
  if (p.isFastener) {
    startFlight({
      target: { x: p.cx, y: p.cy, z: p.cz },
      dist: 2.2,
      el: Math.max(0.20, Math.min(0.85, state.el)),
      ortho: false
    }, 380);
    return;
  }
  const boxes = partBoxesById.get(p.partId) || partPickBoxes.filter(b => b.meta.partId === p.partId);
  if (!boxes.length) {
    const rEst = (p.r && p.r > 0.1) ? p.r : 2.5;
    startFlight({
      target: { x: p.cx !== undefined ? p.cx : state.target.x, y: p.cy !== undefined ? p.cy : state.target.y, z: p.cz !== undefined ? p.cz : state.target.z },
      dist: Math.max(2.6, Math.min(180.0, rEst * 2.45)),
      el: Math.max(0.22, Math.min(0.85, state.el)),
      ortho: false
    }, 380);
    return;
  }
  let sx = 0, sy = 0, sz = 0, maxHalf = 0.25;
  boxes.forEach(b => {
    sx += b.cx; sy += b.cy; sz += b.cz;
    maxHalf = Math.max(maxHalf, Math.hypot(b.visHu, b.visHv, b.visHw));
  });
  const n = boxes.length;
  startFlight({
    target: { x: sx / n, y: sy / n, z: sz / n },
    dist: Math.max(2.4, Math.min(180.0, maxHalf * 2.35)),
    el: Math.max(0.22, Math.min(0.85, state.el)),
    ortho: false
  }, 380);
}

function toggleIsolatePart() {
  const p = state.selectedPart;
  if (!p) return;
  if (state.manualIsoSet && state.manualIsoSet.size > 0 && state.manualIsoSet.has(p.partId) && state.manualIsoSet.size <= 3) {
    state.manualIsoSet = null;
    state.isolatedPartId = null;
    state.isolatedRelId = null;
    syncVisAndDetailTargets();
    syncInspector();
    return;
  }
  if (state.explodeAmt <= 0.005) {
    const s = new Set([p.partId]);
    if (p.relId) s.add(p.relId);
    state.manualIsoSet = s;
    state.isolatedPartId = null;
    state.isolatedRelId = null;
    state.highlightCat = null;
    syncVisAndDetailTargets();
    syncInspector();
    return;
  }
  if (state.isolatedPartId === p.partId) {
    state.isolatedPartId = null;
    state.isolatedRelId = null;
  } else {
    state.manualIsoSet = null;
    state.isolatedPartId = p.partId;
    state.isolatedRelId = p.relId || null;
    state.highlightCat = null;
  }
  sceneDirty = true;
  shadowDirty = true;
  syncVisAndDetailTargets();
  syncInspector();
}

function toggleHighlightSelectedCat() {
  const p = state.selectedPart;
  if (!p || !p.cat) return;
  if (state.explodeAmt <= 0.005) {
    if (state.manualIsoSet && state.manualIsoSet.size === 1 && state.manualIsoSet.has("CAT:" + p.cat)) {
      state.manualIsoSet = null;
      state.highlightCat = null;
    } else {
      const cat = ensurePropertyCatalog();
      const s = new Set(["CAT:" + p.cat]);
      const sk = structKeyForParentId(p.parentId);
      cat.partsList.forEach(pm => {
        if (pm.cat === p.cat && (!sk || structKeyForParentId(pm.parentId) === sk)) s.add(pm.partId);
      });
      state.manualIsoSet = s;
      state.isolatedPartId = null;
      state.isolatedRelId = null;
      state.highlightCat = null;
    }
    syncVisAndDetailTargets();
    syncInspector();
    return;
  }
  if (state.highlightCat === p.cat) {
    state.highlightCat = null;
  } else {
    state.manualIsoSet = null;
    state.highlightCat = p.cat;
    state.isolatedPartId = null;
    state.isolatedRelId = null;
  }
  sceneDirty = true;
  shadowDirty = true;
  syncVisAndDetailTargets();
  syncInspector();
}

function selectParentOfSelectedPart() {
  if (state.selectedPart && state.selectedPart.relId) {
    selectPartById(state.selectedPart.relId, false);
  }
}

function clearPartFilters(keepSelection = false) {
  const hadVisIso = !!(state.isolatedPartId || state.highlightCat || state.manualIsoSet || state.autoXraySet || state.selectedGroupNode);
  state.isolatedPartId = null;
  state.isolatedRelId = null;
  state.highlightCat = null;
  state.manualIsoSet = null;
  if (!keepSelection) {
    state.selectedPart = null;
    state.selectedGroupNode = null;
    state.selectedTreeNodeId = null;
    state.autoXraySet = null;
    state.activeClash = null;
  }
  if (hadVisIso) syncVisAndDetailTargets();
  syncInspector();
  requestRender();
}

function clearSelectedPart() {
  clearPartFilters(false);
}

function zoomToSelectedGroup() {
  const g = state.selectedGroupNode;
  if (!g) return;
  closePhotoLensCard();
  startFlight({
    target: { x: g.cx, y: g.cy, z: g.cz },
    dist: Math.max(3.0, Math.min(680.0, (g.r || 12.0) * 2.35)),
    el: Math.max(0.24, Math.min(0.85, state.el)),
    ortho: false
  }, 400);
}

function toggleIsolateSelectedGroup() {
  const g = state.selectedGroupNode;
  if (!g || !g.nodeRef) return;
  toggleTreeNodeIsolate(g.nodeRef);
  syncInspector();
}

function toggleHideSelectedGroup() {
  const g = state.selectedGroupNode;
  if (!g || !g.nodeRef) return;
  toggleTreeNodeVisibility(g.nodeRef);
  syncInspector();
}

function clearSelectedGroup() {
  state.selectedGroupNode = null;
  state.selectedTreeNodeId = null;
  state.autoXraySet = null;
  syncVisAndDetailTargets();
  syncInspector();
}

function toggleInspector(forceState) {
  state.inspectorOpen = forceState !== undefined ? forceState : !state.inspectorOpen;
  if (state.inspectorOpen && !state.selectedId) state.selectedId = "STR-02";
  syncInspector();
  syncStoreyPoleUI();
  requestRender();
}
function setInspectorTab(t) { state.inspectorTab = t; syncInspector(); }

function syncInspector() {
  const drw = document.getElementById("right-drawer");
  const tBtn = document.getElementById("btn-inspector-toggle");
  const poleEl = document.getElementById("storey-pole");
  const drawerVis = !!(state.inspectorOpen && state.selectedId && ITEMS[state.selectedId]);
  if (tBtn) tBtn.setAttribute("data-active", drawerVis ? "true" : "false");
  if (!drw) return;
  if (!drawerVis) {
    drw.style.display = "none";
    if (poleEl) poleEl.style.right = "10px";
    return;
  }
  drw.style.display = "flex";
  if (poleEl) {
    const drwW = Math.ceil(drw.getBoundingClientRect().width || 316);
    poleEl.style.right = `${drwW + 22}px`;
  }
  const it = ITEMS[state.selectedId];
  ["specs", "asm", "mep", "gaps"].forEach(t => document.getElementById("itab-" + t)?.setAttribute("data-active", state.inspectorTab === t ? "true" : "false"));
  document.getElementById("insp-group").textContent = it.group;
  document.getElementById("insp-title").textContent = it.name;
  document.getElementById("insp-badge").textContent = it.confidence;

  const buildActiveClashCardHtml = () => {
    const c = state.activeClash;
    if (!c) return "";
    const sevHex = c.sev === "critical" ? "#ef4444" : (c.sev === "major" ? "#f97316" : "#eab308");
    const ruleLbl = (typeof CLASH_RULES !== "undefined" && CLASH_RULES[c.rule]) ? CLASH_RULES[c.rule].label : c.rule;
    return `
      <div class="insp-card" style="border-color:${sevHex}; box-shadow:0 0 0 1px ${sevHex};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:700; background:${sevHex}; color:#ffffff;">${escHtml(c.sev.toUpperCase())} CLASH</span>
          <button onclick="flyToActiveClash()" style="background:none; border:none; color:var(--primary); font-weight:700; font-size:12px; cursor:pointer;">Fly To &rarr;</button>
        </div>
        <div style="font-weight:700; font-size:13px; line-height:1.35; margin-bottom:4px;">${escHtml(ruleLbl)}</div>
        <div class="insp-prose" style="margin-bottom:6px;">${escHtml(c.desc)}</div>
        <div style="font-size:12px; padding:6px 7px; border-radius:5px; border:1px solid var(--border); margin-bottom:4px;"><strong>Conflicts with:</strong> ${escHtml(c.bLabel)}</div>
        <div style="font-size:12px; color:var(--muted-foreground);"><strong style="color:var(--foreground);">Suggested fix:</strong> ${escHtml(c.fix)}</div>
      </div>`;
  };

  const buildSelectedGroupCardHtml = () => {
    const g = state.selectedGroupNode;
    if (!g) return "";
    if (g.nodeRef && (g.nodeRef.verifyZone || g.nodeRef.verifyAll)) {
      const nd = g.nodeRef;
      const ps = getProvenanceSummary();
      let headline, parts;
      if (nd.verifyAll) {
        parts = ensurePropertyCatalog().partsList.filter(p => { const c = provClassForMeta(p); return c === "predicted" || c === "partial"; });
        headline = `Whole property · ${ps.pctVerified}% evidence score`;
      } else {
        parts = getZoneNeedsPhoto(nd.verifyZone);
        headline = clashZoneLabel(nd.verifyZone);
      }
      const shots = buildShotListForParts(parts);
      const z = nd.verifyZone ? ps.byZone.get(nd.verifyZone) : null;
      const cnt = z ? { verified: z.verified.length, partial: z.partial.length, predicted: z.predicted.length, standard: z.standard.length } : ps.counts;
      const bar = ["verified", "partial", "predicted", "standard"].map(c => `<span style="display:inline-flex; align-items:center; gap:4px;"><span style="width:10px; height:10px; border-radius:2px; background:${PROV_CLASSES[c].hex};"></span>${cnt[c]}</span>`).join(" ");
      const rows = shots.length ? shots.map(s => `<div style="padding:5px 0; border-bottom:1px solid var(--border); font-size:12px;"><div><strong>☐ ${escHtml(s.text)}</strong> <span class="gap-chip" style="font-size:12px;">${s.count}</span></div><div style="color:var(--muted-foreground); margin-top:2px;">e.g. ${escHtml(s.examples.join("; "))}</div></div>`).join("") : `<div class="insp-prose">Nothing left to photograph here — everything is verified or standard construction.</div>`;
      return `
        <div class="insp-card" style="border-color:#38bdf8; box-shadow:0 0 0 1px #38bdf8;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
            <span class="insp-label" style="margin:0;">📷 Photo Shot List</span>
            <button onclick="copySelectedZoneShotList()" style="background:none; border:none; color:var(--primary); font-weight:700; font-size:12px; cursor:pointer;">Copy List</button>
          </div>
          <div style="font-weight:700; font-size:13px; margin-bottom:4px;">${escHtml(headline)}</div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:12px; margin-bottom:8px;">${bar}</div>
          <div class="seg-grid c2" style="margin-bottom:8px;">
            <button onclick="zoomToSelectedGroup()">Fly To</button>
            <button onclick="toggleProvenanceTint()" data-active="${state.provMode ? 'true' : 'false'}">${state.provMode ? "Tint 3D: On" : "Tint 3D (V)"}</button>
          </div>
          ${rows}
        </div>`;
    }
    const visSt = g.nodeRef && typeof getTreeNodeVisState === "function" ? getTreeNodeVisState(g.nodeRef) : 2;
    const isoSt = g.nodeRef && typeof getTreeNodeIsoState === "function" ? getTreeNodeIsoState(g.nodeRef) : 0;
    const coordLine = (g.cx !== undefined)
      ? `Center: W = ${(-g.cx).toFixed(1)}' · N = ${g.cy.toFixed(1)}' · EL. ${fmtArchFtIn(g.cz)}`
      : "";
    const topCatsHtml = (g.catBreakdown || []).slice(0, 5).map(([catKey, cnt]) =>
      `<div style="display:flex; justify-content:space-between; gap:8px; font-size:12px;"><span>${escHtml(PART_CAT_LABELS[catKey] || catKey)}</span><strong style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace;">${cnt.toLocaleString()}</strong></div>`
    ).join("");
    return `
      <div class="insp-card" style="border-color:#38bdf8; box-shadow:0 0 0 1px #38bdf8;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <button onclick="clearSelectedGroup()" style="background:none; border:none; padding:0; color:var(--primary); font-weight:700; font-size:12px; cursor:pointer; text-decoration:underline;">&larr; Clear Group</button>
          <span class="gap-chip" style="font-size:12px;">${g.totalQty.toLocaleString()} Objects</span>
        </div>
        <div style="font-weight:700; font-size:13px; line-height:1.35; margin-bottom:3px;">${escHtml(g.label)}</div>
        ${g.breadcrumb ? `<div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">${escHtml(g.breadcrumb)}</div>` : ""}
        ${coordLine ? `<div style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12px; color:var(--muted-foreground); margin-bottom:8px;">${coordLine}</div>` : ""}
        <div class="seg-grid c3" style="margin-bottom:8px;">
          <button onclick="zoomToSelectedGroup()" title="Smoothly fly camera to frame this entire group/cluster">Fly To</button>
          <button onclick="toggleIsolateSelectedGroup()" data-active="${isoSt === 2 ? 'true' : 'false'}" title="Ghost rest of scene in X-Ray so only this group stays solid">${isoSt === 2 ? "Un-Isolate" : "Isolate"}</button>
          <button onclick="toggleHideSelectedGroup()" data-active="${visSt === 0 ? 'true' : 'false'}" title="Hide or show all objects in this group">${visSt === 0 ? "Show All" : "Hide All"}</button>
        </div>
        ${topCatsHtml ? `<div style="display:flex; flex-direction:column; gap:3px; border-top:1px solid var(--border); padding-top:6px;">${topCatsHtml}</div>` : ""}
      </div>`;
  };

  const buildSelectedPartCardHtml = () => {
    const sp = state.selectedPart;
    if (!sp) return "";
    const catLbl = PART_CAT_LABELS[sp.cat] || sp.cat || "Component";
    const isIso = state.isolatedPartId === sp.partId || !!(state.manualIsoSet && state.manualIsoSet.has(sp.partId) && state.manualIsoSet.size <= 3);
    const isHl  = state.highlightCat === sp.cat || !!(state.manualIsoSet && state.manualIsoSet.has("CAT:" + sp.cat));
    const codeStr = String(sp.code || "");
    const hasHardVerify = /PHOTO-VERIFIED|FIELD-VERIFIED|INVOICE-VERIFIED|MAP-VERIFIED|MLS-VERIFIED/.test(codeStr);
    const isPred  = (codeStr.includes("CODE-PREDICTED") || codeStr.includes("DEDUCED")) && !hasHardVerify;
    const isVer   = (hasHardVerify || codeStr.includes("VERIFIED")) && !isPred;
    const provBadge = isPred
      ? `<div style="margin-bottom:6px;"><span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:700; background:rgba(245,158,11,0.18); color:#f59e0b; border:1px solid rgba(245,158,11,0.45);">◐ PHASE-DEDUCED / PREDICTED — Refine w/ Photo</span></div>`
      : (isVer ? `<div style="margin-bottom:6px;"><span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:700; background:rgba(16,185,129,0.18); color:#10b981; border:1px solid rgba(16,185,129,0.45);">● PHOTO / RECORD VERIFIED</span></div>` : "");

    const catRef = (typeof _propCatalog !== "undefined") ? _propCatalog : null;
    const sameCatCount = sp.isFastener
      ? ((fastCatCounts.get(sp.cat) || 0) || (catRef && catRef.catCounts.get(sp.cat)) || 0)
      : ((partCatCounts.get(sp.cat) || 0) || (catRef && catRef.catCounts.get(sp.cat)) || 0);
    const attachedCount = sp.isFastener
      ? 0
      : ((partChildCounts.get(sp.partId) || 0) || (catRef && catRef.childCounts.get(sp.partId)) || 0);

    let parentName = null;
    if (sp.relId) {
      const pArr = partBoxesById.get(sp.relId);
      const pb = (pArr && pArr.length) ? pArr[0] : partPickBoxes.find(b => b.meta.partId === sp.relId);
      if (pb) parentName = pb.meta.name;
      else if (catRef && catRef.partsMap.has(sp.relId)) parentName = catRef.partsMap.get(sp.relId).name;
    }
    const coordLine = (sp.cx !== undefined)
      ? `W = ${(-sp.cx).toFixed(2)}' · N = ${sp.cy.toFixed(2)}' · EL. ${fmtArchFtIn(sp.cz)}`
      : "";

    return `
      <div class="insp-card" style="border-color:var(--primary); box-shadow:0 0 0 1px var(--primary);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <button onclick="clearSelectedPart()" style="background:none; border:none; padding:0; color:var(--primary); font-weight:700; font-size:12px; cursor:pointer; text-decoration:underline;">&larr; Clear Selection</button>
          <span class="gap-chip" style="font-size:12px;">${escHtml(catLbl)}</span>
        </div>
        ${provBadge}
        <div style="font-weight:700; font-size:13px; line-height:1.35; margin-bottom:3px;">${escHtml(sp.name)}</div>
        ${coordLine ? `<div style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12px; color:var(--muted-foreground); margin-bottom:8px;">${coordLine}</div>` : ""}
        <div class="seg-grid c3" style="margin-bottom:8px;">
          <button onclick="zoomToSelectedPart()" title="Fly camera right up to this individual part, wire, switch or screw (F)">Zoom In</button>
          <button onclick="toggleIsolatePart()" data-active="${isIso ? 'true' : 'false'}" title="Ghost rest of building to 10% opacity so only this element &amp; its connections stay solid (Shortcut: I)">${isIso ? "Un-Isolate" : "Isolate (I)"}</button>
          <button onclick="toggleHighlightSelectedCat()" data-active="${isHl ? 'true' : 'false'}" title="Highlight all ${sameCatCount} components of this exact type">${isHl ? "Clear Type" : `Type (${sameCatCount})`}</button>
        </div>
        ${parentName ? `<div style="margin-bottom:8px; padding:5px 7px; border-radius:5px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px;"><span style="color:var(--muted-foreground);">Connected To: <strong style="color:var(--foreground);">${escHtml(parentName)}</strong></span><button onclick="selectParentOfSelectedPart()" style="background:none; border:none; color:var(--primary); font-weight:700; font-size:12px; cursor:pointer; flex-shrink:0;">Select &rarr;</button></div>` : ""}
        ${attachedCount > 0 ? `<div style="margin-bottom:8px; font-size:12px; color:var(--muted-foreground);">Connected 3D Sub-Elements / Fasteners: <strong style="color:var(--foreground);">${attachedCount} clickable pieces</strong></div>` : ""}
        <div style="display:flex; flex-direction:column; gap:5px; font-size:12px; border-top:1px solid var(--border); padding-top:6px;">
          <div><span style="color:var(--muted-foreground); font-weight:700;">Provenance &amp; Code:</span> ${escHtml(sp.code || "IRC / NEC Standard")}</div>
          <div><span style="color:var(--muted-foreground); font-weight:700;">Dimensions:</span> <span style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace;">${escHtml(sp.dims || "Standard")}</span></div>
          <div><span style="color:var(--muted-foreground); font-weight:700;">Material:</span> ${escHtml(sp.mat || "Standard")}</div>
          <div><span style="color:var(--muted-foreground); font-weight:700;">Mounting / Circuit:</span> ${escHtml(sp.fasteners || "Standard Schedule")}</div>
        </div>
      </div>`;
  };

  const buildProposedEditorHtml = () => (typeof buildSelectedProposedCardHtml === "function" ? buildSelectedProposedCardHtml() : "");
  const activeSelCardHtml = (state.activeClash ? buildActiveClashCardHtml() : "") + buildProposedEditorHtml() + (state.selectedPart ? buildSelectedPartCardHtml() : (state.selectedGroupNode ? buildSelectedGroupCardHtml() : ""));
  const body = document.getElementById("inspector-body");
  const isEditableStruct = typeof getPropertyStructuresList === "function" && getPropertyStructuresList().some((st) => String(st.id) === String(state.selectedId));
  let quickActHtml = "";
  if (isEditableStruct) {
    quickActHtml = `
      <div class="insp-card" style="padding:8px 10px; border-color:var(--primary);">
        <div class="insp-label" style="margin-bottom:5px;">1-Click Building Actions</div>
        <div class="seg-grid c2" style="gap:5px;">
          <button onclick="if(typeof startDirectEditStructure3D==='function') startDirectEditStructure3D(state.selectedId)" title="Drag center to move, corners to resize, R to rotate in 3D">✥ Move / Resize</button>
          <button onclick="if(typeof openFloorplanSketcherModal==='function') openFloorplanSketcherModal(state.selectedId)" title="Sketch interior rooms, doors, outlets &amp; plumbing on 2D grid">📐 2D Floor Plan</button>
          <button onclick="if(typeof openIntakeInboxModal==='function') openIntakeInboxModal('photo')" title="Attach photo or field observation for this building">📸 Log Photo</button>
          <button onclick="if(typeof openWbsPortfolioModal==='function') openWbsPortfolioModal()" title="View planned renovations &amp; work packages">📋 Projects</button>
        </div>
      </div>`;
  } else if (it.isSiteFeature) {
    quickActHtml = `
      <div class="insp-card" style="padding:8px 10px; border-color:#10b981;">
        <div class="insp-label" style="margin-bottom:5px;">Site Feature Actions</div>
        <div class="seg-grid c2" style="gap:5px;">
          <button onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('fence')">✏️ Draw Another</button>
          <button onclick="if(typeof deletePropertySiteFeatureUI==='function'){deletePropertySiteFeatureUI(state.selectedId); selectItem('site_ground', false);}">🗑️ Delete Feature</button>
        </div>
      </div>`;
  }
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (state.inspectorTab === "specs") {
    const hLbl = isSimple ? "Building Heights" : "Architectural Elevations (BM 0'-0\")";
    const dLbl = isSimple ? "Size &amp; Footprint" : "Dimensions &amp; Survey Coordinates";
    const nLbl = isSimple ? "Notes &amp; Details" : "Overview &amp; Layout";
    const elevCard = it.elevations ? `<div class="insp-card"><div class="insp-label">${hLbl}</div><div class="insp-val" style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace;">${it.elevations}</div></div>` : "";
    const drivePhotosBtn = (typeof window.openPhotoVaultForSelection === "function" && window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.exists)
      ? `<div class="insp-card" style="padding:8px 10px;"><button onclick="openPhotoVaultForSelection(state.selectedId, null)" class="hdr-btn" style="width:100%; justify-content:center;">Browse Property Photos (${window.__desktopWorkspaceStatus.totalPhotoCount || window.__desktopWorkspaceStatus.photoCount || 0})</button></div>`
      : "";
    body.innerHTML = `${activeSelCardHtml}${quickActHtml}${elevCard}<div class="insp-card"><div class="insp-label">${dLbl}</div><div class="insp-val">${it.dims}</div></div><div class="insp-card"><div class="insp-label">${nLbl}</div><div class="insp-prose">${it.notes}</div></div>${drivePhotosBtn}`;
  } else if (state.inspectorTab === "asm") {
    const asm = computeStandardAssemblyBOM(state.selectedId);
    if (!asm) {
      body.innerHTML = isSimple
        ? `${activeSelCardHtml}<div class="insp-card"><div class="insp-label">Yard &amp; Site Feature</div><div class="insp-prose">Select any building to inspect its layers and estimated materials, or browse all items in the <strong>Panels</strong> drawer.</div></div>`
        : `${activeSelCardHtml}<div class="insp-card"><div class="insp-label">Civil / Infrastructure Element</div><div class="insp-prose">Select any building on your property to inspect its material stack-up, framing/sheathing takeoff, and fastener schedule—or browse all individual civil, fencing, utility, and forestry elements in the <strong>Objects</strong> tree.</div></div>`;
    } else {
      const pct = Math.round((state.explodeAmt || 0) * 100);
      let partCardHtml = activeSelCardHtml;
      if (!partCardHtml && state.explodeAmt > 0.005) {
        partCardHtml = `
          <div class="insp-card" style="border-style:dashed;">
            <div class="insp-label" style="margin-bottom:3px;">${isSimple ? "Click Any Part to Inspect" : "Interactive 3D Part, MEP &amp; Fastener Picker Active"}</div>
            <div class="insp-prose">${isSimple ? "Hover or click any wall panel, beam, switch, outlet, light, or pipe in 3D to see details, zoom in (dbl-click), or isolate it (<strong>I</strong>)." : "Hover or click <strong>any single 36&quot; metal panel, 4'&times;8' OSB sheet, truss, purlin, girt, post, door hinge, gusset, bolt, #10 EPDM screw, Romex wire, conduit, switch, GFCI, light, duct, or pipe</strong> in 3D to inspect, zoom in (dbl-click), or isolate (<strong>I</strong>)."}</div>
          </div>`;
      }

      const bomRows = asm.bom.map(([k, v]) => `
        <div style="padding:5px 0; border-bottom:1px solid var(--border); display:flex; flex-direction:column; gap:2px;">
          <span style="font-weight:700; color:var(--muted-foreground); font-size:12px;">${k}</span>
          <span style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12px; font-weight:600;">${v}</span>
        </div>`).join("");
      body.innerHTML = `
        ${partCardHtml}
        <div class="insp-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <span class="insp-label" style="margin:0;">${isSimple ? "Pull Building Layers Apart (X)" : "3D Exploded Assembly (Shortcut: X)"}</span>
            <span class="insp-exp-val" style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-weight:700;">${pct}%</span>
          </div>
          <input type="range" class="insp-exp-slider" min="0" max="100" step="1" value="${pct}" oninput="setExplodeSlider(this.value, false, true)" onchange="flushDeferredInspectorSync()" style="width:100%; accent-color:var(--primary); margin-bottom:6px;" />
          <div class="seg-grid c3">
            <button onclick="setExplodeSlider(0)">0% Solid</button>
            <button onclick="setExplodeSlider(70, true)">70% Apart</button>
            <button onclick="setExplodeSlider(100, true)">100% Full</button>
          </div>
        </div>
        <div class="insp-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:5px;">
            <span class="insp-label" style="margin:0;">${isSimple ? "Wall, Roof &amp; Base Layers" : "Assumed Code &amp; Stack-Up"}</span>
            <span class="gap-chip" style="font-size:12px;">${isSimple ? "Estimated" : "STANDARD-ASSUMED"}</span>
          </div>
          <div style="font-weight:700; margin-bottom:6px; font-size:12px;">${asm.code}</div>
          <div class="insp-prose" style="display:flex; flex-direction:column; gap:5px;">
            <div><strong>Wall:</strong> ${asm.wallStack}</div>
            <div><strong>Roof:</strong> ${asm.roofStack}</div>
            <div><strong>Base:</strong> ${asm.foundStack}</div>
          </div>
        </div>
        <div class="insp-card">
          <div class="insp-label">${isSimple ? "Estimated Materials List" : "Standard Material &amp; Fastener Schedule"}</div>
          <div>${bomRows}</div>
        </div>`;
    }
  } else if (state.inspectorTab === "mep") {
    const mepSeen = new Map();
    partPickBoxes.forEach(b => {
      const m = b.meta;
      if (m && m.parentId === state.selectedId && String(m.cat || "").startsWith("MEP_") && !mepSeen.has(m.partId)) {
        mepSeen.set(m.partId, m);
      }
    });
    const mepItems = Array.from(mepSeen.values());
    let verCnt = 0, predCnt = 0;
    const isMepPred = c => {
      const s = String(c || "");
      return (s.includes("CODE-PREDICTED") || s.includes("DEDUCED")) && !/PHOTO-VERIFIED|FIELD-VERIFIED|INVOICE-VERIFIED|MAP-VERIFIED|MLS-VERIFIED/.test(s);
    };
    mepItems.forEach(m => { if (isMepPred(m.code)) predCnt++; else verCnt++; });
    const mepRowsHtml = mepItems.map(m => {
      const isPred = isMepPred(m.code);
      const active = state.selectedPart && state.selectedPart.partId === m.partId;
      const dot = isPred ? `<span style="color:#f59e0b; flex-shrink:0;" title="Estimated — Confirm with photo or inspection">◐</span>` : `<span style="color:#10b981; flex-shrink:0;" title="Confirmed">●</span>`;
      const safePid = String(m.partId).replace(/'/g, "\\'");
      return `<button onclick="selectPartById('${safePid}', true)" style="width:100%; text-align:left; padding:6px 7px; margin-bottom:4px; border-radius:6px; border:1px solid ${active ? 'var(--primary)' : 'var(--border)'}; background:${active ? 'rgba(37,99,235,0.14)' : 'transparent'}; color:var(--foreground); cursor:pointer; display:flex; align-items:flex-start; gap:6px; font-size:12px;">
        ${dot}
        <span style="display:flex; flex-direction:column; gap:1px; min-width:0;">
          <strong style="line-height:1.25;">${escHtml(m.name)}</strong>
          <span style="color:var(--muted-foreground); font-size:12px;">${escHtml(PART_CAT_LABELS[m.cat] || m.cat)} · ${isPred ? (isSimple ? 'Estimated' : 'DEDUCED / PREDICTED') : (isSimple ? 'Confirmed' : 'VERIFIED')}</span>
        </span>
      </button>`;
    }).join("");

    const selMepCard = (state.activeClash ? buildActiveClashCardHtml() : "") + ((state.selectedPart && String(state.selectedPart.cat || "").startsWith("MEP_")) ? buildSelectedPartCardHtml() : (state.selectedGroupNode ? buildSelectedGroupCardHtml() : ""));
    body.innerHTML = `
      ${selMepCard}
      <div class="insp-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <span class="insp-label" style="margin:0;">${isSimple ? "See Through Walls &amp; Layers" : "3D MEP X-Ray &amp; Explode"}</span>
          <span class="kbd-tag">U / X</span>
        </div>
        <div class="seg-grid c2">
          <button onclick="toggleMepXray()" data-active="${state.layers.mepXray ? 'true' : 'false'}">${state.layers.mepXray ? "⚡ Wall X-Ray: ON" : "⚡ Wall X-Ray (U)"}</button>
          <button onclick="toggleExplodeQuick()" data-active="${state.explodeAmt > 0.04 ? 'true' : 'false'}">${state.explodeAmt > 0.04 ? "Put Back Together" : "Pull Layers Apart (X)"}</button>
        </div>
      </div>
      ${mepItems.length ? `<div class="insp-card"><div class="insp-label" style="display:flex; justify-content:space-between;"><span>${isSimple ? "Utilities &amp; Fixtures Inside" : "Clickable 3D MEP Elements"} (${mepItems.length})</span><span><span style="color:#10b981;">●${verCnt}</span> · <span style="color:#f59e0b;">◐${predCnt}</span></span></div><div style="font-size:12px; color:var(--muted-foreground); margin-bottom:6px;">Click any wire, switch, outlet, light, vent, or pipe below (or in 3D) to zoom to it:</div><div>${mepRowsHtml}</div></div>` : ""}
      <div class="insp-card"><div class="insp-label">${isSimple ? "Utilities &amp; Fixtures Summary" : "Utilities, Fixtures &amp; MEP Summary"}</div><div class="insp-prose">${it.mep}</div></div>
      <div class="insp-card"><div class="insp-label">${isSimple ? "Walls, Roof &amp; Finishes" : "Envelope &amp; Surface Materials"}</div><div class="insp-prose">${it.materials}</div></div>`;
  } else {
    const chips = !isSimple ? (it.gapIds || []).map(g => `<span class="gap-chip">${g}</span>`).join(" ") : "";
    body.innerHTML = `<div class="insp-card"><div class="insp-label">${isSimple ? "Items to Double-Check" : "Tracked Data Gaps"}</div>${chips ? `<div style="margin:4px 0 6px 0; display:flex; flex-wrap:wrap; gap:4px;">${chips}</div>` : ""}<div class="insp-prose">${it.gapsSummary}</div></div><div class="insp-card"><div class="insp-label">${isSimple ? "Where This Info Came From" : "Primary Verification Sources"}</div><div class="insp-prose">${it.sources}</div></div>`;
  }
}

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
    <div class="insp-card" style="cursor:pointer; ${it.id === state.selectedId ? 'border-color:var(--primary);' : ''}" onclick="selectItem('${it.id}', true)">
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
    ? ` <select style="margin-left:8px; height:22px; font-size:11px; border-radius:4px; background:var(--background); color:var(--foreground); border:1px solid var(--border);"><option value="stud_wall">Stud Wall</option><option value="wire_run">Wire / Conduit</option><option value="water_pipe">Water PEX/Cu</option><option value="dwv_pipe">PVC DWV Drain</option><option value="gas_pipe">LP Gas Line</option><option value="duct_run">Duct / Flue</option><option value="fence_run">Fence Run</option><option value="trench">Utility Trench</option></select><button onclick="convertTapeToBuildElement()" class="ot-chip" data-active="true" style="margin-left:4px; height:22px;">Build Along Tape</button>`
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
  const typing = tag === "TEXTAREA" || (tag === "INPUT" && !["range","checkbox","radio","button","color"].includes(inpType));
  if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (!typing && e.key === "/")) {
    e.preventDefault(); cmdOpen ? closeSearchModal() : openSearchModal(); return;
  }
  if (cmdOpen) {
    if (e.key === "Escape") closeSearchModal();
    else if (e.key === "ArrowDown") { e.preventDefault(); cmdIdx = Math.min(cmdResults.length - 1, cmdIdx + 1); renderSearchList(); }
    else if (e.key === "ArrowUp")   { e.preventDefault(); cmdIdx = Math.max(0, cmdIdx - 1); renderSearchList(); }
    else if (e.key === "Enter")     { e.preventDefault(); execSearchResult(cmdIdx); }
    return;
  }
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
  const pvModal = document.getElementById("photo-lightbox-modal");
  if (pvModal && pvModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closePhotoLightbox === "function") closePhotoLightbox();
    else if (e.key === "ArrowLeft" && typeof stepPhotoLightbox === "function") { e.preventDefault(); stepPhotoLightbox(-1); }
    else if (e.key === "ArrowRight" && typeof stepPhotoLightbox === "function") { e.preventDefault(); stepPhotoLightbox(1); }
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
    if (e.key === "Escape" && typeof closeDashboardModal === "function") closeDashboardModal();
    return;
  }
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
  const onbModal = document.getElementById("onboarding-modal");
  if (onbModal && onbModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeOnboardingWizard === "function") closeOnboardingWizard(false);
    return;
  }
  if (!typing && window.__pcMapPlacement && window.__pcMapPlacement.active) {
    if (e.key === "Escape" && typeof cancelMapPlacementMode === "function") { cancelMapPlacementMode(); return; }
    if ((e.key === "r" || e.key === "R") && typeof rotateMapPlacement === "function") {
      e.preventDefault();
      rotateMapPlacement(e.shiftKey ? 90 : 15);
      return;
    }
  }
  const propModal = document.getElementById("property-modal");
  if (propModal && propModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closePropertyHubModal === "function") closePropertyHubModal();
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
  const gdModal = document.getElementById("guide-modal");
  if (gdModal && gdModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeGuidesModal === "function") closeGuidesModal();
    return;
  }
  const wbsModal = document.getElementById("wbs-modal");
  if (wbsModal && wbsModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeWbsPortfolioModal === "function") closeWbsPortfolioModal();
    return;
  }
  const utModal = document.getElementById("utilities-modal");
  if (utModal && utModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeUtilitiesModal === "function") closeUtilitiesModal();
    return;
  }
  const fdModal = document.getElementById("field-docs-modal");
  if (fdModal && fdModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeFieldDocsModal === "function") closeFieldDocsModal();
    return;
  }
  const ecModal = document.getElementById("engcad-modal");
  if (ecModal && ecModal.style.display === "flex") {
    if (e.key === "Escape" && typeof closeEngCadModal === "function") closeEngCadModal();
    return;
  }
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
  else if (k === "j") setLeftTab(state.leftTab === "docs" ? null : "docs");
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
