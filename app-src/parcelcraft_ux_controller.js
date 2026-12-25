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
    gapsSummary: "Verify driveway approaches, drainage culverts, and address marker in Library.",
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
  SUBBASE: "4\" Crushed Granular Sub-Base",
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
          <span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:600; background:${sevHex}; color:#ffffff;">${escHtml(c.sev.toUpperCase())} CLASH</span>
          <button onclick="flyToActiveClash()" style="background:none; border:none; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer;">Fly To &rarr;</button>
        </div>
        <div style="font-weight:600; font-size:13px; line-height:1.35; margin-bottom:4px;">${escHtml(ruleLbl)}</div>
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
      const bar = ["verified", "partial", "predicted", "standard"].map(c => `<span class="pc-num" style="display:inline-flex; align-items:center; gap:4px;"><span style="width:10px; height:10px; border-radius:2px; background:${PROV_CLASSES[c].hex};"></span>${cnt[c]}</span>`).join(" ");
      const rows = shots.length ? shots.map(s => `<div style="padding:5px 0; border-bottom:1px solid var(--border); font-size:12px;"><div><strong>${escHtml(s.text)}</strong> <span class="gap-chip pc-num" style="font-size:12px;">${s.count}</span></div><div style="color:var(--muted-foreground); margin-top:2px;">e.g. ${escHtml(s.examples.join("; "))}</div></div>`).join("") : `<div class="insp-prose">Nothing left to photograph here — everything is verified or standard construction.</div>`;
      return `
        <div class="insp-card" style="border-color:var(--accent-sky); box-shadow:0 0 0 1px var(--accent-sky);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
            <span class="insp-label" style="margin:0;">Photo Shot List</span>
            <button onclick="copySelectedZoneShotList()" style="background:none; border:none; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer;">Copy list</button>
          </div>
          <div style="font-weight:600; font-size:13px; margin-bottom:4px;">${escHtml(headline)}</div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:12px; margin-bottom:8px;">${bar}</div>
          <div class="seg-grid c2" style="margin-bottom:8px;">
            <button onclick="zoomToSelectedGroup()">Fly to</button>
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
      `<div style="display:flex; justify-content:space-between; gap:8px; font-size:12px;"><span>${escHtml(PART_CAT_LABELS[catKey] || catKey)}</span><strong class="pc-num">${cnt.toLocaleString()}</strong></div>`
    ).join("");
    return `
      <div class="insp-card" style="border-color:var(--accent-sky); box-shadow:0 0 0 1px var(--accent-sky);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <button onclick="clearSelectedGroup()" style="background:none; border:none; padding:0; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer; text-decoration:underline;">&larr; Clear Group</button>
          <span class="gap-chip pc-num" style="font-size:12px;">${g.totalQty.toLocaleString()} Objects</span>
        </div>
        <div style="font-weight:600; font-size:13px; line-height:1.35; margin-bottom:3px;">${escHtml(g.label)}</div>
        ${g.breadcrumb ? `<div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">${escHtml(g.breadcrumb)}</div>` : ""}
        ${coordLine ? `<div class="pc-num" style="font-size:12px; color:var(--muted-foreground); margin-bottom:8px;">${coordLine}</div>` : ""}
        <div class="seg-grid c3" style="margin-bottom:8px;">
          <button onclick="zoomToSelectedGroup()" title="Smoothly fly camera to frame this entire group/cluster">Fly to</button>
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
      ? `<div style="margin-bottom:6px;"><span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:600; background:var(--status-warn-bg); color:var(--status-warn-fg); border:1px solid var(--status-warn-bd);">◐ PHASE-DEDUCED / PREDICTED — Refine w/ Photo</span></div>`
      : (isVer ? `<div style="margin-bottom:6px;"><span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:600; background:var(--status-ok-bg); color:var(--status-ok-fg); border:1px solid var(--status-ok-bd);">● PHOTO / RECORD VERIFIED</span></div>` : "");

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
      <div class="insp-card" style="border-color:var(--primary-text); box-shadow:0 0 0 1px var(--primary-text);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <button onclick="clearSelectedPart()" style="background:none; border:none; padding:0; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer; text-decoration:underline;">&larr; Clear Selection</button>
          <span class="gap-chip" style="font-size:12px;">${escHtml(catLbl)}</span>
        </div>
        ${provBadge}
        <div style="font-weight:600; font-size:13px; line-height:1.35; margin-bottom:3px;">${escHtml(sp.name)}</div>
        ${coordLine ? `<div class="pc-num" style="font-size:12px; color:var(--muted-foreground); margin-bottom:8px;">${coordLine}</div>` : ""}
        <div class="seg-grid c3" style="margin-bottom:8px;">
          <button onclick="zoomToSelectedPart()" title="Fly camera right up to this individual part, wire, switch or screw (F)">Zoom in</button>
          <button onclick="toggleIsolatePart()" data-active="${isIso ? 'true' : 'false'}" title="Ghost rest of building to 10% opacity so only this element &amp; its connections stay solid (Shortcut: I)">${isIso ? "Un-Isolate" : "Isolate (I)"}</button>
          <button onclick="toggleHighlightSelectedCat()" data-active="${isHl ? 'true' : 'false'}" title="Highlight all ${sameCatCount} components of this exact type">${isHl ? "Clear Type" : `Type (${sameCatCount})`}</button>
        </div>
        ${parentName ? `<div style="margin-bottom:8px; padding:5px 7px; border-radius:5px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px;"><span style="color:var(--muted-foreground);">Connected To: <strong style="color:var(--foreground);">${escHtml(parentName)}</strong></span><button onclick="selectParentOfSelectedPart()" style="background:none; border:none; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer; flex-shrink:0;">Select &rarr;</button></div>` : ""}
        ${attachedCount > 0 ? `<div style="margin-bottom:8px; font-size:12px; color:var(--muted-foreground);">Connected 3D Sub-Elements / Fasteners: <strong style="color:var(--foreground);">${attachedCount} clickable pieces</strong></div>` : ""}
        <div style="display:flex; flex-direction:column; gap:5px; font-size:12px; border-top:1px solid var(--border); padding-top:6px;">
          <div><span style="color:var(--muted-foreground); font-weight:600;">Provenance &amp; Code:</span> ${escHtml(sp.code || "IRC / NEC Standard")}</div>
          <div><span style="color:var(--muted-foreground); font-weight:600;">Dimensions:</span> <span class="pc-num">${escHtml(sp.dims || "Standard")}</span></div>
          <div><span style="color:var(--muted-foreground); font-weight:600;">Material:</span> ${escHtml(sp.mat || "Standard")}</div>
          <div><span style="color:var(--muted-foreground); font-weight:600;">Mounting / Circuit:</span> ${escHtml(sp.fasteners || "Standard Schedule")}</div>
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
      <div class="insp-card" style="padding:8px 10px; border-color:var(--border);">
        <div class="insp-label" style="margin-bottom:5px;">1-Click Building Actions</div>
        <div class="seg-grid c2" style="gap:5px;">
          <button onclick="if(typeof startDirectEditStructure3D==='function') startDirectEditStructure3D(state.selectedId)" title="Drag center to move, corners to resize, R to rotate in 3D">Move / Resize</button>
          <button onclick="if(typeof openFloorplanSketcherModal==='function') openFloorplanSketcherModal(state.selectedId)" title="Sketch interior rooms, doors, outlets &amp; plumbing on 2D grid">2D Floor Plan</button>
          <button onclick="if(typeof openIntakeInboxModal==='function') openIntakeInboxModal('photo')" title="Attach photo or field observation for this building">Log Photo</button>
          <button onclick="if(typeof openWbsPortfolioModal==='function') openWbsPortfolioModal()" title="View planned renovations &amp; work packages">Projects</button>
        </div>
      </div>`;
  } else if (it.isSiteFeature) {
    quickActHtml = `
      <div class="insp-card" style="padding:8px 10px; border-color:var(--accent-green);">
        <div class="insp-label" style="margin-bottom:5px;">Site Feature Actions</div>
        <div class="seg-grid c2" style="gap:5px;">
          <button onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('fence')">Draw Another</button>
          <button onclick="if(typeof deletePropertySiteFeatureUI==='function'){deletePropertySiteFeatureUI(state.selectedId); selectItem('site_ground', false);}">Delete Feature</button>
        </div>
      </div>`;
  }
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (state.inspectorTab === "specs") {
    const hLbl = isSimple ? "Building Heights" : "Architectural Elevations (BM 0'-0\")";
    const dLbl = isSimple ? "Size &amp; Footprint" : "Dimensions &amp; Survey Coordinates";
    const nLbl = isSimple ? "Notes &amp; Details" : "Overview &amp; Layout";
    const elevCard = it.elevations ? `<div class="insp-card"><div class="insp-label">${hLbl}</div><div class="insp-val pc-num">${it.elevations}</div></div>` : "";
    const drivePhotosBtn = (typeof window.openPhotoVaultForSelection === "function" && window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.exists)
      ? `<div class="insp-card" style="padding:8px 10px;"><button onclick="openPhotoVaultForSelection(state.selectedId, null)" class="hdr-btn" style="width:100%; justify-content:center;">Browse Property Photos (${window.__desktopWorkspaceStatus.totalPhotoCount || window.__desktopWorkspaceStatus.photoCount || 0})</button></div>`
      : "";
    body.innerHTML = `${activeSelCardHtml}${quickActHtml}${elevCard}<div class="insp-card"><div class="insp-label">${dLbl}</div><div class="insp-val pc-num">${it.dims}</div></div><div class="insp-card"><div class="insp-label">${nLbl}</div><div class="insp-prose">${it.notes}</div></div>${drivePhotosBtn}`;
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
          <span style="font-weight:600; color:var(--muted-foreground); font-size:12px;">${k}</span>
          <span class="pc-num" style="font-size:12px; font-weight:600;">${v}</span>
        </div>`).join("");
      body.innerHTML = `
        ${partCardHtml}
        <div class="insp-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <span class="insp-label" style="margin:0;">${isSimple ? "Pull Building Layers Apart (X)" : "3D Exploded Assembly (Shortcut: X)"}</span>
            <span class="insp-exp-val pc-num" style="font-weight:600;">${pct}%</span>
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
          <div style="font-weight:600; margin-bottom:6px; font-size:12px;">${asm.code}</div>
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
          <button onclick="toggleMepXray()" data-active="${state.layers.mepXray ? 'true' : 'false'}">${state.layers.mepXray ? "Wall X-Ray: ON" : "Wall X-Ray (U)"}</button>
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

