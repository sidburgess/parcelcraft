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
  let profileLabel = "Property Benchmark";
  if (sk === "UTIL-WELL") {
    profileLabel = (ITEMS && ITEMS["UTIL-WELL"] && ITEMS["UTIL-WELL"].name) ? ITEMS["UTIL-WELL"].name : "Well";
  } else if (sk) {
    const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
    const match = Array.isArray(structs)
      ? (structs.find((s) => s && (s.id === sk || (sk === "HOUSE" && /house|home|resid/i.test(String(s.category || s.name || ""))))) || (sk === "HOUSE" ? structs[0] : null))
      : null;
    profileLabel = (match && match.name) || (ITEMS && ITEMS[sk] && ITEMS[sk].name) || sk;
  }
  const pNameEl = document.getElementById("storey-profile-name");
  if (pNameEl) pNameEl.textContent = profileLabel;

  const tickBox = document.getElementById("datum-tick-list");
  if (tickBox) {
    const datums = getDatumProfileForSelection(state.selectedId);
    const isSimple = typeof getUxMode === "function" && getUxMode() === "simple";
    const plainTag = (t) => !isSimple ? t : (
      /^T\.O\.R\./i.test(t) ? "Roof peak" :
      /^T\.O\.P\./i.test(t) ? "Wall top" :
      /B\.O\.T\.|Attic/i.test(t) ? "Attic floor" :
      /^L2\b/i.test(t) ? "Floor 2 cut" :
      /^L1\b/i.test(t) ? "Main floor (4 ft)" :
      /^FIN\.\s*GR\./i.test(t) ? "Ground level" :
      /^B1\b|Footing|Slab/i.test(t) ? "Basement" : t
    );
    tickBox.innerHTML = datums.map(d => {
      const isBM = Math.abs(d.z) < 0.05;
      const nearCut = (state.cutZ < 29.0 && Math.abs(state.cutZ - d.z) < 1.1) ||
                      (state.archLevel === "ATTIC" && d.tag.includes("Attic") || (state.archLevel === "ATTIC" && d.tag.includes("B.O.T."))) ||
                      (state.archLevel === "B1" && d.z <= -7.5) ||
                      (state.archLevel === "FULL" && d.tag.startsWith("T.O.R."));
      const dispTag = plainTag(d.tag);
      return `<button class="datum-row ${nearCut ? 'active' : ''} ${isBM ? 'bm' : ''}" onclick="snapToDatumTick(${d.z})" title="Click to slice height at ${dispTag} (${d.sub})">
        <span class="datum-sym">⊕</span>
        <span class="datum-tag">${dispTag}</span>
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
function getOpenTopDropdownName() {
  for (const w of ["preset", "scenario"]) {
    const m = document.getElementById(`${w}-picker-menu`);
    if (m && m.style && m.style.display === "flex") return w;
  }
  return null;
}

function focusTopDropdownOption(which, targetIndexOrMode) {
  const menu = document.getElementById(`${which}-picker-menu`);
  if (!menu || typeof menu.querySelectorAll !== "function") return null;
  const items = Array.from(menu.querySelectorAll(".tb-dd-item")).filter((el) => !el.disabled);
  if (!items.length) return null;
  let idx = 0;
  if (targetIndexOrMode === "first") {
    idx = 0;
  } else if (targetIndexOrMode === "last") {
    idx = items.length - 1;
  } else if (targetIndexOrMode === "active" || targetIndexOrMode === undefined) {
    const selIdx = items.findIndex((el) => el.getAttribute && el.getAttribute("aria-selected") === "true");
    idx = selIdx >= 0 ? selIdx : 0;
  } else {
    const n = Number(targetIndexOrMode);
    idx = Number.isFinite(n) ? (((Math.trunc(n) % items.length) + items.length) % items.length) : 0;
  }
  items.forEach((el, i) => {
    if (el.setAttribute) el.setAttribute("tabindex", i === idx ? "0" : "-1");
  });
  const chosen = items[idx];
  if (chosen && typeof chosen.focus === "function") {
    try { chosen.focus(); } catch (_) {}
  }
  if (chosen && typeof chosen.scrollIntoView === "function") {
    try { chosen.scrollIntoView({ block: "nearest" }); } catch (_) {}
  }
  return chosen;
}

function closeAllTopDropdowns(opts) {
  const openWhich = getOpenTopDropdownName();
  ["preset", "scenario"].forEach((w) => {
    const m = document.getElementById(`${w}-picker-menu`);
    const b = document.getElementById(`${w}-picker-btn`);
    if (m) m.style.display = "none";
    if (b) {
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("data-active", "false");
    }
  });
  if (opts && opts.restoreFocus && openWhich) {
    const triggerBtn = document.getElementById(`${openWhich}-picker-btn`);
    if (triggerBtn && typeof triggerBtn.focus === "function") {
      try { triggerBtn.focus(); } catch (_) {}
    }
  }
  return openWhich;
}

function toggleTopDropdown(which, force, opts) {
  const menu = document.getElementById(`${which}-picker-menu`);
  const btn = document.getElementById(`${which}-picker-btn`);
  if (!menu) return false;
  const open = typeof force === "boolean" ? force : (menu.style.display !== "flex");
  closeAllTopDropdowns(!open && opts && opts.restoreFocus ? { restoreFocus: true } : undefined);
  if (open) {
    if (typeof toggleProToolsMenu === "function") toggleProToolsMenu(false);
    menu.style.display = "flex";
    if (btn) {
      btn.setAttribute("aria-expanded", "true");
      btn.setAttribute("data-active", "true");
    }
    if (!opts || opts.focusOption !== false) {
      focusTopDropdownOption(which, (opts && opts.initialFocus) || "active");
    }
  }
  return open;
}

function syncTopDropdownLabels() {
  const pSel = document.getElementById("preset-select");
  const pLbl = document.getElementById("preset-picker-label");
  const pMenu = document.getElementById("preset-picker-menu");
  if (pSel && pLbl) {
    const opt = pSel.options && pSel.selectedIndex >= 0 ? pSel.options[pSel.selectedIndex] : null;
    pLbl.textContent = (opt && opt.textContent) ? opt.textContent.trim() : "Overview";
  }
  if (pSel && pMenu && pMenu.querySelectorAll) {
    const curVal = pSel.value;
    pMenu.querySelectorAll(".tb-dd-item").forEach((el) => {
      const active = el.getAttribute("data-dd-val") === curVal;
      el.setAttribute("aria-selected", active ? "true" : "false");
      el.setAttribute("tabindex", active ? "0" : "-1");
      const chk = el.querySelector ? el.querySelector(".tb-dd-chk") : null;
      if (chk) chk.textContent = active ? "✓" : "";
    });
  }
  const sSel = document.getElementById("scenario-select");
  const sLbl = document.getElementById("scenario-picker-label");
  const sMenu = document.getElementById("scenario-picker-menu");
  if (sSel && sLbl) {
    const opt = sSel.options && sSel.selectedIndex >= 0 ? sSel.options[sSel.selectedIndex] : null;
    sLbl.textContent = (opt && opt.textContent) ? opt.textContent.trim() : "Existing property";
  }
  if (sSel && sMenu && sMenu.querySelectorAll) {
    const curVal = sSel.value;
    sMenu.querySelectorAll(".tb-dd-item").forEach((el) => {
      const active = el.getAttribute("data-dd-val") === curVal;
      el.setAttribute("aria-selected", active ? "true" : "false");
      el.setAttribute("tabindex", active ? "0" : "-1");
      const chk = el.querySelector ? el.querySelector(".tb-dd-chk") : null;
      if (chk) chk.textContent = active ? "✓" : "";
    });
  }
}

function selectTopPresetItem(val, opts) {
  closeAllTopDropdowns({ restoreFocus: !opts || opts.restoreFocus !== false });
  applyPreset(val);
}

function selectTopScenarioItem(id, opts) {
  closeAllTopDropdowns({ restoreFocus: !opts || opts.restoreFocus !== false });
  if (typeof onScenarioSelectChange === "function") onScenarioSelectChange(id);
}

function handleTopDropdownKeydown(e, whichHint) {
  if (!e || e.__pcTopDdHandled) return false;
  const openWhich = getOpenTopDropdownName();
  const which = openWhich || whichHint;
  if (!which) return false;
  const menu = document.getElementById(`${which}-picker-menu`);
  if (!menu) return false;
  const isOpen = Boolean(menu.style && menu.style.display === "flex");

  if (!isOpen) {
    if (e.key === "ArrowDown") {
      e.__pcTopDdHandled = true;
      if (typeof e.preventDefault === "function") e.preventDefault();
      toggleTopDropdown(which, true, { initialFocus: "active" });
      return true;
    }
    if (e.key === "ArrowUp") {
      e.__pcTopDdHandled = true;
      if (typeof e.preventDefault === "function") e.preventDefault();
      toggleTopDropdown(which, true, { initialFocus: "last" });
      return true;
    }
    if (e.key === "Home") {
      e.__pcTopDdHandled = true;
      if (typeof e.preventDefault === "function") e.preventDefault();
      toggleTopDropdown(which, true, { initialFocus: "first" });
      return true;
    }
    if (e.key === "End") {
      e.__pcTopDdHandled = true;
      if (typeof e.preventDefault === "function") e.preventDefault();
      toggleTopDropdown(which, true, { initialFocus: "last" });
      return true;
    }
    return false;
  }

  const items = typeof menu.querySelectorAll === "function"
    ? Array.from(menu.querySelectorAll(".tb-dd-item")).filter((el) => !el.disabled)
    : [];
  const activeEl = (typeof document !== "undefined" && document.activeElement) || null;
  let curIdx = items.indexOf(activeEl);
  if (curIdx < 0 && e.target) {
    curIdx = items.indexOf(e.target);
  }
  if (curIdx < 0) {
    curIdx = items.findIndex((el) => el.getAttribute && el.getAttribute("aria-selected") === "true");
  }

  if (e.key === "ArrowDown") {
    e.__pcTopDdHandled = true;
    if (typeof e.preventDefault === "function") e.preventDefault();
    focusTopDropdownOption(which, curIdx < 0 ? 0 : curIdx + 1);
    return true;
  }
  if (e.key === "ArrowUp") {
    e.__pcTopDdHandled = true;
    if (typeof e.preventDefault === "function") e.preventDefault();
    focusTopDropdownOption(which, curIdx < 0 ? items.length - 1 : curIdx - 1);
    return true;
  }
  if (e.key === "Home") {
    e.__pcTopDdHandled = true;
    if (typeof e.preventDefault === "function") e.preventDefault();
    focusTopDropdownOption(which, "first");
    return true;
  }
  if (e.key === "End") {
    e.__pcTopDdHandled = true;
    if (typeof e.preventDefault === "function") e.preventDefault();
    focusTopDropdownOption(which, "last");
    return true;
  }
  if (e.key === "Enter" || e.key === " ") {
    const targetItem = curIdx >= 0 ? items[curIdx] : null;
    if (targetItem) {
      e.__pcTopDdHandled = true;
      if (typeof e.preventDefault === "function") e.preventDefault();
      const val = targetItem.getAttribute("data-dd-val");
      if (which === "preset") selectTopPresetItem(val, { restoreFocus: true });
      else selectTopScenarioItem(val, { restoreFocus: true });
      return true;
    }
  }
  if (e.key === "Escape") {
    e.__pcTopDdHandled = true;
    if (typeof e.preventDefault === "function") e.preventDefault();
    if (typeof e.stopPropagation === "function") e.stopPropagation();
    closeAllTopDropdowns({ restoreFocus: true });
    return true;
  }
  if (e.key === "Tab") {
    closeAllTopDropdowns({ restoreFocus: false });
    return false;
  }
  return false;
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("mousedown", (e) => {
    const pw = document.getElementById("preset-picker-wrap");
    const sw = document.getElementById("scenario-picker-wrap");
    if ((pw && pw.contains && pw.contains(e.target)) || (sw && sw.contains && sw.contains(e.target))) return;
    closeAllTopDropdowns();
  });
  document.addEventListener("keydown", (e) => {
    if (!e || e.__pcTopDdHandled) return;
    const openWhich = getOpenTopDropdownName();
    if (openWhich) {
      handleTopDropdownKeydown(e, openWhich);
    }
  });
}

function populatePresetSelect() {
  const sel = document.getElementById("preset-select");
  if (!sel) return;
  const prevVal = sel.value;
  const groups = {};
  VIEW_PRESETS.forEach(vp => { (groups[vp.group] = groups[vp.group] || []).push(vp); });
  const customBms = (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) ? window.__customBookmarks : [];
  const customOptGroup = customBms.length > 0
    ? `<optgroup label="Saved Views">` + customBms.map(bm => `<option value="BM::${escHtml(bm.id)}">${escHtml(bm.label)}</option>`).join("") + `</optgroup>`
    : "";
  sel.innerHTML = customOptGroup + Object.entries(groups).map(([gName, list]) =>
    `<optgroup label="${escHtml(gName)}">` + list.map(v => `<option value="${escHtml(v.id)}">${escHtml(v.label)}</option>`).join("") + `</optgroup>`
  ).join("");
  if (prevVal && Array.from(sel.options || []).some((o) => o.value === prevVal)) {
    sel.value = prevVal;
  }
  const activeVal = sel.value || (VIEW_PRESETS[0] ? VIEW_PRESETS[0].id : "");
  const menu = document.getElementById("preset-picker-menu");
  if (menu) {
    const renderItem = (val, label) => {
      const act = val === activeVal;
      return `<button type="button" class="tb-dd-item" role="option" tabindex="${act ? "0" : "-1"}" aria-selected="${act ? "true" : "false"}" data-dd-val="${escHtml(val)}" onclick="selectTopPresetItem(this.getAttribute('data-dd-val'))"><span class="tb-dd-chk">${act ? "✓" : ""}</span><span class="tb-dd-lbl">${escHtml(label)}</span></button>`;
    };
    const bmHtml = customBms.length > 0
      ? `<div class="tb-dd-group" role="presentation">Saved Views</div>` + customBms.map(bm => renderItem(`BM::${bm.id}`, bm.label)).join("")
      : "";
    const grpHtml = Object.entries(groups).map(([gName, list]) =>
      `<div class="tb-dd-group" role="presentation">${escHtml(gName)}</div>` + list.map(v => renderItem(String(v.id), String(v.label))).join("")
    ).join("");
    menu.innerHTML = bmHtml + grpHtml;
  }
  syncTopDropdownLabels();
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
  syncTopDropdownLabels();
}

function openBookmarkModal() {
  const modal = document.getElementById("bookmark-modal");
  if (!modal) return;
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("views", { silent: true });
  } else {
    modal.style.display = "flex";
  }
  if (typeof setWorkspaceBreadcrumb === "function") {
    setWorkspaceBreadcrumb([
      { label: "3D View", onClick: () => setActiveWorkspace("3d") },
      { label: "Saved views" }
    ]);
  }
  renderBookmarkList();
  const inp = document.getElementById("bm-new-name");
  if (inp) setTimeout(() => inp.focus(), 40);
}

function closeBookmarkModal() {
  if (typeof goBackWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "views") {
    goBackWorkspace("3d");
    return;
  }
  const modal = document.getElementById("bookmark-modal");
  if (modal) modal.style.display = "none";
}

function renderBookmarkList() {
  const list = (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) ? window.__customBookmarks : [];
  const box = document.getElementById("bookmark-list");
  if (box) {
    if (!list.length) {
      box.innerHTML = `<div class="pc-sheet"><div class="pc-sheet-empty">No saved views yet. Frame an angle in 3D View, enter a name above, and choose Save current view.</div></div>`;
    } else {
      box.innerHTML = `<div class="pc-sheet">` + list.map(bm => `
        <div class="pc-item-row">
          <div class="pc-item-row-main">
            <div class="pc-item-row-name"><strong>${escHtml(bm.label)}</strong></div>
            <div class="equip-meta">${[bm.createdAt || "", `Level ${bm.archLevel || "Full"}`, `Distance ${Math.round(Number(bm.dist || 0))} ft`].filter(Boolean).map(escHtml).join(" · ")}</div>
          </div>
          <div class="pc-item-row-actions">
            <button type="button" onclick="jumpToCustomBookmarkUI('${escHtml(bm.id)}')" class="btn-secondary">Open view</button>
            <button type="button" onclick="deleteCustomBookmarkUI('${escHtml(bm.id)}')" class="pc-btn-ghost pc-btn-ghost-danger" aria-label="Delete saved view ${escHtml(bm.label)}">Delete</button>
          </div>
        </div>`).join("") + `</div>`;
    }
  }
  const drawerBox = document.getElementById("bookmark-drawer-list");
  if (drawerBox) {
    if (!list.length) {
      drawerBox.innerHTML = `<div class="insp-card"><div class="insp-prose">No saved camera angles yet. Orbit to any viewpoint in the 3D canvas, name it above, and click <strong>Save view</strong>.</div></div>`;
    } else {
      drawerBox.innerHTML = list.map(bm => `
        <div class="insp-card" style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
          <div style="min-width:0; flex:1;">
            <div style="font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(bm.label)}</div>
            <div style="font-size:12px; color:var(--muted-foreground);">${[bm.archLevel || "Full", `${Math.round(Number(bm.dist || 0))} ft`].map(escHtml).join(" · ")}</div>
          </div>
          <div style="display:inline-flex; gap:4px; flex-shrink:0;">
            <button type="button" onclick="jumpToCustomBookmarkUI('${escHtml(bm.id)}')" class="ot-chip" data-active="true">Fly to</button>
            <button type="button" onclick="deleteCustomBookmarkUI('${escHtml(bm.id)}')" class="ot-chip" aria-label="Delete saved view ${escHtml(bm.label)}">&times;</button>
          </div>
        </div>`).join("");
    }
  }
}

function saveCurrentCameraBookmarkUI(fromDrawer) {
  const drawerInp = document.getElementById("bm-drawer-name");
  const modalInp = document.getElementById("bm-new-name");
  const raw = fromDrawer
    ? (drawerInp ? drawerInp.value.trim() : "")
    : ((modalInp && modalInp.value.trim()) || (drawerInp ? drawerInp.value.trim() : ""));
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
    } else if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try { localStorage.setItem("parcelcraft_bookmarks_v1", JSON.stringify(window.__customBookmarks)); } catch (e) {}
    }
  }
  if (modalInp) modalInp.value = "";
  if (drawerInp) drawerInp.value = "";
  if (typeof syncParametricPropertyRegistries === "function") syncParametricPropertyRegistries();
  if (typeof syncPropertyHeaderBranding === "function") syncPropertyHeaderBranding();
  populatePresetSelect();
  renderBookmarkList();
}

function jumpToCustomBookmarkUI(bmId) {
  if (typeof getActiveWorkspace === "function" && getActiveWorkspace() === "views") {
    closeBookmarkModal();
  }
  applyCustomBookmarkById(bmId);
}

function deleteCustomBookmarkUI(bmId) {
  if (typeof window === "undefined") return;
  window.__customBookmarks = (window.__customBookmarks || []).filter(x => x.id !== bmId);
  if (typeof window.__persistCustomBookmarks === "function") {
    window.__persistCustomBookmarks();
  } else if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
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
  syncTopDropdownLabels();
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
  if ((tab === "docs" || tab === "gaps") && typeof openFieldDocsModal === "function") {
    openFieldDocsModal(tab);
    return;
  }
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
  const topViewsBtn = document.getElementById("btn-save-bookmark");
  if (topViewsBtn) topViewsBtn.setAttribute("data-active", state.leftTab === "bookmarks" ? "true" : "false");

  const expPane = document.getElementById("pane-explorer");
  const photosPane = document.getElementById("pane-photos");
  const docsPane = document.getElementById("pane-docs");
  const scrollWrap = document.getElementById("left-drawer-scroll");
  const resizer = document.getElementById("left-drawer-resizer");
  if (expPane) expPane.style.display = (state.leftTab === "explorer") ? "flex" : "none";
  if (photosPane) photosPane.style.display = (state.leftTab === "photos") ? "flex" : "none";
  if (docsPane) docsPane.style.display = "none";
  if (scrollWrap) scrollWrap.style.display = (state.leftTab && state.leftTab !== "explorer" && state.leftTab !== "photos") ? "block" : "none";
  if (resizer) resizer.style.display = (state.leftTab === "explorer") ? "block" : "none";

  ["explorer", "planner", "layers", "bookmarks", "photos", "help"].forEach(t => {
    const btn = (t !== "help") ? document.getElementById("tab-btn-" + t) : null;
    const pane = document.getElementById("pane-" + t);
    if (btn) btn.setAttribute("data-active", state.leftTab === t ? "true" : "false");
    if (pane && t !== "explorer" && t !== "photos") pane.style.display = state.leftTab === t ? "block" : "none";
  });
  const titles = {
    explorer: "Buildings & Items",
    planner: "3D Build Studio",
    layers: "Show / Hide Layers",
    bookmarks: "Saved Camera Views",
    photos: "3D Photo Pins",
    help: "Keyboard Shortcuts"
  };
  const dt = document.getElementById("drawer-title");
  if (dt && state.leftTab) dt.textContent = titles[state.leftTab];
  if (state.leftTab === "explorer" && typeof openAndRefreshObjectTree === "function") openAndRefreshObjectTree();
  if (state.leftTab === "planner" && typeof renderPlannerPane === "function") renderPlannerPane();
  if (state.leftTab === "bookmarks" && typeof renderBookmarkList === "function") renderBookmarkList();
  if (state.leftTab === "photos" && typeof openAndRefreshPhotoVault === "function") openAndRefreshPhotoVault();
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
  if (typeof refreshTerrainHydroSummaryUI === "function") refreshTerrainHydroSummaryUI();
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
      `<div style="margin-top:5px; color:var(--muted-foreground);">${escHtml(p.soilNotes || "Configure soil drainage, bearing, and well-seal notes in Properties > Property details.")}</div>`;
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
  } else if (key === "contours" || key === "runoff" || key === "setbacks") {
    if (typeof refreshTerrainHydroSummaryUI === "function") refreshTerrainHydroSummaryUI();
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

// Details Inspector & Selection/Isolation extracted to app-src/parcelcraft_inspector.js
