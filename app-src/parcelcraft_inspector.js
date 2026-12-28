// ============================================================================
// Right-Side Details Inspector & 3D Item / Part / Group Selection Controller
// (Extracted from parcelcraft_ux_controller.js; size guardrail < 64 KB)
// ============================================================================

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
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
          <span style="display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:600; background:${sevHex}; color:#ffffff;">${escHtml(String(c.sev || "").toUpperCase())} CLASH</span>
          <button type="button" onclick="flyToActiveClash()" style="background:none; border:none; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer;">Fly To &rarr;</button>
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
            <button type="button" onclick="copySelectedZoneShotList()" style="background:none; border:none; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer;">Copy list</button>
          </div>
          <div style="font-weight:600; font-size:13px; margin-bottom:4px;">${escHtml(headline)}</div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:12px; margin-bottom:8px;">${bar}</div>
          <div class="seg-grid c2" style="margin-bottom:8px;">
            <button type="button" onclick="zoomToSelectedGroup()">Fly to</button>
            <button type="button" onclick="toggleProvenanceTint()" data-active="${state.provMode ? 'true' : 'false'}">${state.provMode ? "Tint 3D: On" : "Tint 3D (V)"}</button>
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
          <button type="button" onclick="clearSelectedGroup()" style="background:none; border:none; padding:0; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer; text-decoration:underline;">&larr; Clear Group</button>
          <span class="gap-chip pc-num" style="font-size:12px;">${g.totalQty.toLocaleString()} Objects</span>
        </div>
        <div style="font-weight:600; font-size:13px; line-height:1.35; margin-bottom:3px;">${escHtml(g.label)}</div>
        ${g.breadcrumb ? `<div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">${escHtml(g.breadcrumb)}</div>` : ""}
        ${coordLine ? `<div class="pc-num" style="font-size:12px; color:var(--muted-foreground); margin-bottom:8px;">${escHtml(coordLine)}</div>` : ""}
        <div class="seg-grid c3" style="margin-bottom:8px;">
          <button type="button" onclick="zoomToSelectedGroup()" title="Smoothly fly camera to frame this entire group/cluster">Fly to</button>
          <button type="button" onclick="toggleIsolateSelectedGroup()" data-active="${isoSt === 2 ? 'true' : 'false'}" title="Ghost rest of scene in X-Ray so only this group stays solid">${isoSt === 2 ? "Un-Isolate" : "Isolate"}</button>
          <button type="button" onclick="toggleHideSelectedGroup()" data-active="${visSt === 0 ? 'true' : 'false'}" title="Hide or show all objects in this group">${visSt === 0 ? "Show All" : "Hide All"}</button>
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
          <button type="button" onclick="clearSelectedPart()" style="background:none; border:none; padding:0; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer; text-decoration:underline;">&larr; Clear Selection</button>
          <span class="gap-chip" style="font-size:12px;">${escHtml(catLbl)}</span>
        </div>
        ${provBadge}
        <div style="font-weight:600; font-size:13px; line-height:1.35; margin-bottom:3px;">${escHtml(sp.name)}</div>
        ${coordLine ? `<div class="pc-num" style="font-size:12px; color:var(--muted-foreground); margin-bottom:8px;">${escHtml(coordLine)}</div>` : ""}
        <div class="seg-grid c3" style="margin-bottom:8px;">
          <button type="button" onclick="zoomToSelectedPart()" title="Fly camera right up to this individual part, wire, switch or screw (F)">Zoom in</button>
          <button type="button" onclick="toggleIsolatePart()" data-active="${isIso ? 'true' : 'false'}" title="Ghost rest of building to 10% opacity so only this element &amp; its connections stay solid (Shortcut: I)">${isIso ? "Un-Isolate" : "Isolate (I)"}</button>
          <button type="button" onclick="toggleHighlightSelectedCat()" data-active="${isHl ? 'true' : 'false'}" title="Highlight all ${sameCatCount} components of this exact type">${isHl ? "Clear Type" : `Type (${sameCatCount})`}</button>
        </div>
        ${parentName ? `<div style="margin-bottom:8px; padding:5px 7px; border-radius:5px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px;"><span style="color:var(--muted-foreground);">Connected To: <strong style="color:var(--foreground);">${escHtml(parentName)}</strong></span><button type="button" onclick="selectParentOfSelectedPart()" style="background:none; border:none; color:var(--primary-text); font-weight:600; font-size:12px; cursor:pointer; flex-shrink:0;">Select &rarr;</button></div>` : ""}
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
  if (!body) return;
  if (!body.__pcInspectorDelegated && typeof body.addEventListener === "function") {
    body.__pcInspectorDelegated = true;
    body.addEventListener("click", (e) => {
      const target = e && e.target;
      const btn = target && typeof target.closest === "function" ? target.closest("[data-insp-part-id]") : null;
      if (!btn) return;
      const pid = btn.getAttribute("data-insp-part-id");
      if (pid) selectPartById(pid, true);
    });
  }

  const isEditableStruct = typeof getPropertyStructuresList === "function" && getPropertyStructuresList().some((st) => String(st.id) === String(state.selectedId));
  let quickActHtml = "";
  if (isEditableStruct) {
    quickActHtml = `
      <div class="insp-card" style="padding:8px 10px; border-color:var(--border);">
        <div class="insp-label" style="margin-bottom:5px;">1-Click Building Actions</div>
        <div class="seg-grid c2" style="gap:5px;">
          <button type="button" onclick="if(typeof startDirectEditStructure3D==='function') startDirectEditStructure3D(state.selectedId)" title="Drag center to move, corners to resize, R to rotate in 3D">Move / Resize</button>
          <button type="button" onclick="if(typeof openFloorplanSketcherModal==='function') openFloorplanSketcherModal(state.selectedId)" title="Sketch interior rooms, doors, outlets &amp; plumbing on 2D grid">2D Floor Plan</button>
          <button type="button" onclick="if(typeof openIntakeInboxModal==='function') openIntakeInboxModal('photo')" title="Attach photo or field observation for this building">Log Photo</button>
          <button type="button" onclick="if(typeof openWbsPortfolioModal==='function') openWbsPortfolioModal()" title="View planned renovations &amp; work packages">Projects</button>
        </div>
      </div>`;
  } else if (it.isSiteFeature) {
    quickActHtml = `
      <div class="insp-card" style="padding:8px 10px; border-color:var(--accent-green);">
        <div class="insp-label" style="margin-bottom:5px;">Site Feature Actions</div>
        <div class="seg-grid c2" style="gap:5px;">
          <button type="button" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('fence')">Draw Another</button>
          <button type="button" onclick="if(typeof deletePropertySiteFeatureUI==='function'){deletePropertySiteFeatureUI(state.selectedId); selectItem('site_ground', false);}">Delete Feature</button>
        </div>
      </div>`;
  }
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (state.inspectorTab === "specs") {
    const hLbl = isSimple ? "Building Heights" : "Architectural Elevations (BM 0'-0\")";
    const dLbl = isSimple ? "Size &amp; Footprint" : "Dimensions &amp; Survey Coordinates";
    const nLbl = isSimple ? "Notes &amp; Details" : "Overview &amp; Layout";
    const elevCard = it.elevations ? `<div class="insp-card"><div class="insp-label">${hLbl}</div><div class="insp-val pc-num">${escHtml(it.elevations)}</div></div>` : "";
    const drivePhotosBtn = (typeof window !== "undefined" && typeof window.openPhotoVaultForSelection === "function" && window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.exists)
      ? `<div class="insp-card" style="padding:8px 10px;"><button type="button" onclick="openPhotoVaultForSelection(state.selectedId, null)" class="hdr-btn" style="width:100%; justify-content:center;">Browse Property Photos (${Number(window.__desktopWorkspaceStatus.totalPhotoCount || window.__desktopWorkspaceStatus.photoCount || 0)})</button></div>`
      : "";
    body.innerHTML = `${activeSelCardHtml}${quickActHtml}${elevCard}<div class="insp-card"><div class="insp-label">${dLbl}</div><div class="insp-val pc-num">${escHtml(it.dims)}</div></div><div class="insp-card"><div class="insp-label">${nLbl}</div><div class="insp-prose">${escHtml(it.notes)}</div></div>${drivePhotosBtn}`;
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

      const bomRows = (asm.bom || []).map(([k, v]) => `
        <div style="padding:5px 0; border-bottom:1px solid var(--border); display:flex; flex-direction:column; gap:2px;">
          <span style="font-weight:600; color:var(--muted-foreground); font-size:12px;">${escHtml(k)}</span>
          <span class="pc-num" style="font-size:12px; font-weight:600;">${escHtml(v)}</span>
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
            <button type="button" onclick="setExplodeSlider(0)">0% Solid</button>
            <button type="button" onclick="setExplodeSlider(70, true)">70% Apart</button>
            <button type="button" onclick="setExplodeSlider(100, true)">100% Full</button>
          </div>
        </div>
        <div class="insp-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:5px;">
            <span class="insp-label" style="margin:0;">${isSimple ? "Wall, Roof &amp; Base Layers" : "Assumed Code &amp; Stack-Up"}</span>
            <span class="gap-chip" style="font-size:12px;">${isSimple ? "Estimated" : "STANDARD-ASSUMED"}</span>
          </div>
          <div style="font-weight:600; margin-bottom:6px; font-size:12px;">${escHtml(asm.code)}</div>
          <div class="insp-prose" style="display:flex; flex-direction:column; gap:5px;">
            <div><strong>Wall:</strong> ${escHtml(asm.wallStack)}</div>
            <div><strong>Roof:</strong> ${escHtml(asm.roofStack)}</div>
            <div><strong>Base:</strong> ${escHtml(asm.foundStack)}</div>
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
      const escPid = escHtml(String(m.partId || ""));
      return `<button type="button" data-insp-part-id="${escPid}" style="width:100%; text-align:left; padding:6px 7px; margin-bottom:4px; border-radius:6px; border:1px solid ${active ? 'var(--primary)' : 'var(--border)'}; background:${active ? 'rgba(37,99,235,0.14)' : 'transparent'}; color:var(--foreground); cursor:pointer; display:flex; align-items:flex-start; gap:6px; font-size:12px;">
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
          <button type="button" onclick="toggleMepXray()" data-active="${state.layers.mepXray ? 'true' : 'false'}">${state.layers.mepXray ? "Wall X-Ray: ON" : "Wall X-Ray (U)"}</button>
          <button type="button" onclick="toggleExplodeQuick()" data-active="${state.explodeAmt > 0.04 ? 'true' : 'false'}">${state.explodeAmt > 0.04 ? "Put Back Together" : "Pull Layers Apart (X)"}</button>
        </div>
      </div>
      ${mepItems.length ? `<div class="insp-card"><div class="insp-label" style="display:flex; justify-content:space-between;"><span>${isSimple ? "Utilities &amp; Fixtures Inside" : "Clickable 3D MEP Elements"} (${mepItems.length})</span><span><span style="color:#10b981;">●${verCnt}</span> · <span style="color:#f59e0b;">◐${predCnt}</span></span></div><div style="font-size:12px; color:var(--muted-foreground); margin-bottom:6px;">Click any wire, switch, outlet, light, vent, or pipe below (or in 3D) to zoom to it:</div><div>${mepRowsHtml}</div></div>` : ""}
      <div class="insp-card"><div class="insp-label">${isSimple ? "Utilities &amp; Fixtures Summary" : "Utilities, Fixtures &amp; MEP Summary"}</div><div class="insp-prose">${escHtml(it.mep)}</div></div>
      <div class="insp-card"><div class="insp-label">${isSimple ? "Walls, Roof &amp; Finishes" : "Envelope &amp; Surface Materials"}</div><div class="insp-prose">${escHtml(it.materials)}</div></div>`;
  } else {
    const chips = !isSimple ? (it.gapIds || []).map(g => `<span class="gap-chip">${escHtml(g)}</span>`).join(" ") : "";
    body.innerHTML = `<div class="insp-card"><div class="insp-label">${isSimple ? "Items to Double-Check" : "Tracked Data Gaps"}</div>${chips ? `<div style="margin:4px 0 6px 0; display:flex; flex-wrap:wrap; gap:4px;">${chips}</div>` : ""}<div class="insp-prose">${escHtml(it.gapsSummary)}</div></div><div class="insp-card"><div class="insp-label">${isSimple ? "Where This Info Came From" : "Primary Verification Sources"}</div><div class="insp-prose">${escHtml(it.sources)}</div></div>`;
  }
}
