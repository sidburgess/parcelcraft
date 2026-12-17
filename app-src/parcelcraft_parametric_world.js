// ============================================================================
// PART 2: DATA-DRIVEN PARAMETRIC 3D PROPERTY & BUILDING WORLD RENDERER
//   Renders any property defined in SQLite (`parcelcraft.db`) from scratch,
//   or delegates to an externally loaded Property Rich Pack if attached.
// ============================================================================

let _lastGroundTerrainKey = null;
let _lastParametricLotSig = "";

function computeExplodeSceneCacheKey() {
  const expAmt = state.explodeAmt || 0.0;
  const expTarget = (expAmt > 0.005 && typeof getExplodeTargetKey === "function") ? getExplodeTargetKey() : "";
  const detTarget = expTarget || state.detailStructKey || "";
  if (!detTarget) return "";
  const l = state.layers || {};
  return [
    detTarget,
    state.multiDetailKey || "",
    expAmt > 0.005 ? 1 : 0,
    state.hiddenVersion || 0,
    state.isoCacheKey || "",
    state.isolatedPartId || "",
    state.isolatedRelId || "",
    state.highlightCat || "",
    state.barnMode,
    state.treeMode,
    state.gridMode,
    state.gisLens,
    state.terrain3D ? 1 : 0,
    state.roofXray ? 1 : 0,
    state.stripSheathing ? 1 : 0,
    state.cutScope,
    state.cutZ < 0.5 ? 1 : (state.cutZ < 29.0 ? 2 : 0),
    state.secMode > 0 ? 1 : 0,
    state.navMode === "walk" ? 1 : 0,
    (typeof SCEN_STATE !== "undefined" ? `${SCEN_STATE.activeId}:${SCEN_STATE.viewMode}:${SCEN_STATE.phaseFilter}:${SCEN_STATE.version}` : ""),
    document.documentElement.classList.contains("light") ? 1 : 0,
    l.xrayGround ? 1 : 0, l.fences ? 1 : 0, l.furniture ? 1 : 0,
    l.waterBlue ? 1 : 0, l.waterRed ? 1 : 0, l.septicLp ? 1 : 0,
    l.electrical ? 1 : 0, l.interiorMep ? 1 : 0, l.mepXray ? 1 : 0
  ].join("|");
}

function getActiveStructuresList() {
  const root = typeof window !== "undefined" ? window : globalThis;
  return Array.isArray(root.__activePropertyStructures) ? root.__activePropertyStructures : [];
}

function syncParametricPropertyRegistries(profileInput, structuresInput) {
  const root = typeof window !== "undefined" ? window : globalThis;
  if (root.__parcelCraftActiveRichPack && root.__parcelCraftActiveRichPack.ITEMS) {
    // Rich pack populates ITEMS/VIEW_PRESETS/STRUCT_DATUMS directly
    if (typeof populatePresetSelect === "function") populatePresetSelect();
    return;
  }

  const prof = profileInput || root.__activePropertyProfile || (typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {
    code: "PROP-01",
    name: "New Property",
    lotWidthFt: 200,
    lotDepthFt: 200,
    acreage: 0.92,
    climateSnowPsf: 35,
    climateFrostIn: 36,
    datumLabel: "FIN. GR. EL. 0'-0\" = Local Benchmark"
  });
  const structs = Array.isArray(structuresInput) ? structuresInput : getActiveStructuresList();

  const lotW = Math.max(40, Number(prof.lotWidthFt || 200));
  const lotD = Math.max(40, Number(prof.lotDepthFt || 200));
  const halfW = lotW * 0.5;
  const halfD = lotD * 0.5;
  const frostFt = Math.max(1.0, (Number(prof.climateFrostIn || 36) / 12));

  const nextItems = {};
  nextItems["site_ground"] = {
    id: "site_ground",
    group: "Site & Land",
    name: `${prof.name || "Property"} Parcel (${lotW}' x ${lotD}')`,
    status: "verified",
    confidence: "PARAMETRIC DB",
    focus: { w: -halfW, n: halfD, z: 2, dist: Math.max(120, Math.max(lotW, lotD) * 1.15) },
    elevations: prof.datumLabel || "FIN. GR. EL. 0'-0\" = Site Benchmark",
    dims: `${lotW}' W x ${lotD}' D (~${Number(prof.acreage || 0.92).toFixed(2)} acres)`,
    materials: "Site grading envelope, survey perimeter markers, design climate baseline",
    mep: [prof.utilityElectric, prof.utilityFuel, prof.utilityWater].filter(Boolean).join(" · ") || "Configure utilities in Property Hub",
    gapIds: [],
    gapsSummary: prof.safetyNotes || "Add field measurements or utility specs via Field Docs.",
    sources: "ParcelCraft SQLite Property DB",
    notes: prof.address || ""
  };

  const nextBounds = {};
  const nextDatums = {
    "DEFAULT": [
      { z: 20.0, tag: "T.O.R. Max", sub: "+20'-0\"" },
      { z: 12.0, tag: "T.O.P. Barn", sub: "+12'-0\"" },
      { z: 9.0,  tag: "T.O.P. Res.", sub: "+9'-0\"" },
      { z: 4.5,  tag: "L1 Plan Cut", sub: "+4'-6\" (4' AFF)" },
      { z: 0.0,  tag: "FIN. GR.", sub: "0'-0\" BM" },
      { z: -frostFt, tag: "Frost Depth", sub: fmtArchFtIn(-frostFt) }
    ]
  };

  const nextPresets = [
    {
      id: "overview",
      group: "Overview & Survey",
      label: `${prof.name || "Property"} — Overview`,
      target: { w: -halfW, n: halfD, z: 4 },
      az: 0.35,
      el: 0.62,
      dist: Math.max(95, Math.max(lotW, lotD) * 0.92),
      ortho: false,
      lvl: "FULL"
    },
    {
      id: "siteL1",
      group: "Overview & Survey",
      label: "All Buildings — L1 Plan Cut (4' AFF)",
      target: { w: -halfW, n: halfD, z: 3 },
      az: 0.18,
      el: 0.92,
      dist: Math.max(95, Math.max(lotW, lotD) * 0.9),
      ortho: false,
      lvl: "L1"
    },
    {
      id: "plan2d",
      group: "Overview & Survey",
      label: "2D Architectural Site Plan (North-Up)",
      target: { w: -halfW, n: halfD, z: 0 },
      az: 0.0,
      el: 1.568,
      dist: Math.max(120, Math.max(lotW, lotD) * 1.15),
      ortho: true,
      lvl: "L1"
    }
  ];

  structs.forEach((s) => {
    const id = String(s.id || s.name);
    const x = Number(s.xFt || 0);
    const y = Number(s.yFt || 0);
    const w = Math.max(4, Number(s.widthFt || 24));
    const l = Math.max(4, Number(s.lengthFt || 24));
    const eave = Math.max(6, Number(s.eaveFt || 9));
    const ridge = Math.max(eave, Number(s.ridgeFt || eave + 4));
    const bsmt = s.hasBasement ? Math.max(4, Number(s.basementDepthFt || 8)) : 0;
    const wCoord = -x; // Engine convention: worldX = -w
    const diag = Math.hypot(w, l);

    nextItems[id] = {
      id,
      group: s.category || "Structures",
      name: `${s.name} (${w}'x${l}')`,
      status: "verified",
      confidence: "PARAMETRIC DB",
      focus: { w: wCoord, n: y, z: eave * 0.45, dist: Math.max(38, diag * 1.65) },
      elevations: `FIN.GR 0'-0" · Eave ${fmtArchFtIn(eave)} · Ridge ${fmtArchFtIn(ridge)}${bsmt > 0 ? ` · B1 -${bsmt}'-0"` : ""}`,
      dims: `${w}'-0" W x ${l}'-0" L (${Math.round(w * l)} sq ft footprint) · Rot ${Number(s.rotDeg || 0)}°`,
      materials: `${s.roofType || "Gable"} roof (${s.roofColor || "#334155"}) · Walls (${s.wallColor || "#e2e8f0"}) · ${s.hasBasement ? "Full Basement" : (s.floorType || "Slab-on-Grade")}`,
      mep: s.notes || "Select any Scenario element or MEP system to model additions.",
      gapIds: [],
      gapsSummary: "Parametric structure stored in ParcelCraft SQLite DB.",
      sources: "ParcelCraft Structures Table",
      notes: s.notes || ""
    };

    const margin = 4;
    const rad = (Number(s.rotDeg || 0) * Math.PI) / 180;
    const bx = Math.abs(w * Math.cos(rad)) + Math.abs(l * Math.sin(rad));
    const by = Math.abs(w * Math.sin(rad)) + Math.abs(l * Math.cos(rad));
    nextBounds[id] = [x - bx * 0.5 - margin, x + bx * 0.5 + margin, y - by * 0.5 - margin, y + by * 0.5 + margin];

    nextDatums[id] = [
      { z: ridge, tag: "T.O.R. Ridge", sub: fmtArchFtIn(ridge) },
      { z: eave, tag: "T.O.P. Eave", sub: fmtArchFtIn(eave) },
      { z: 4.5, tag: "L1 Plan Cut", sub: "+4'-6\"" },
      { z: 0.0, tag: "FIN. GR.", sub: "0'-0\"" },
      ...(bsmt > 0 ? [{ z: -bsmt, tag: "B1 Slab", sub: fmtArchFtIn(-bsmt) }] : [{ z: -frostFt, tag: "Frost Ftg", sub: fmtArchFtIn(-frostFt) }])
    ];

    nextPresets.push({
      id: `struct_${id}`,
      group: "Structures",
      label: s.name,
      target: { w: wCoord, n: y, z: eave * 0.4 },
      az: 0.65,
      el: 0.45,
      dist: Math.max(42, diag * 1.7),
      ortho: false,
      sel: id
    });
  });

  if (typeof ITEMS !== "undefined") { ITEMS = nextItems; }
  if (typeof STRUCT_BOUNDS !== "undefined") { STRUCT_BOUNDS = nextBounds; }
  if (typeof STRUCT_DATUMS !== "undefined") { STRUCT_DATUMS = nextDatums; }
  if (typeof VIEW_PRESETS !== "undefined") { VIEW_PRESETS = nextPresets; }
  root.ITEMS = nextItems;
  root.STRUCT_BOUNDS = nextBounds;
  root.STRUCT_DATUMS = nextDatums;
  root.VIEW_PRESETS = nextPresets;

  if (typeof populatePresetSelect === "function") populatePresetSelect();
}

function _emitParametricScenarioElements(mb, hudSink) {
  if (typeof SCEN_STATE === "undefined" || typeof getActiveScenario !== "function") return;
  const sc = getActiveScenario();
  if (!sc || !Array.isArray(sc.elements)) return;
  const phaseFilter = SCEN_STATE.phaseFilter || "ALL";
  const viewMode = SCEN_STATE.viewMode || "proposed";
  if (viewMode === "as-built") return;

  sc.elements.forEach((el) => {
    if (!el || (phaseFilter !== "ALL" && el.phase !== phaseFilter)) return;
    const pts = Array.isArray(el.pts) ? el.pts : [];
    if (pts.length === 0) return;
    const z0 = Number(el.z0 ?? 0);
    const z1 = Number(el.z1 ?? (z0 + 8));
    const col = el.colorHex || "#f59e0b";
    const meta = {
      partId: `SCEN::${el.id}`,
      parentId: sc.targetId || "site_ground",
      cat: "SCENARIO",
      name: `[${el.phase || "Phase 1"}] ${el.name || el.toolId}`,
      dims: `${el.spec || el.toolId} (${el.discipline || "framing"})`,
      notes: el.notes || ""
    };

    if (pts.length === 1) {
      const w = Number(pts[0][0]) || 0;
      const n = Number(pts[0][1]) || 0;
      const size = el.toolId === "panel" ? 1.4 : el.toolId === "hvac_unit" ? 2.2 : 0.75;
      mb.addRotBoxWN(w, n, size, size * 0.7, z0, Math.max(z0 + 0.5, z1), Number(el.rotDeg || 0), col, 1.0, 0.75, MAT.FLAT);
      mb.pickBoxes.push({ id: meta.partId, itemId: meta.parentId, part: meta, minX: -w - size, maxX: -w + size, minY: n - size, maxY: n + size, minZ: z0, maxZ: Math.max(z0 + 1, z1) });
    } else {
      const thk = el.toolId === "stud_wall" ? 0.35 : el.toolId === "liner_wall" ? 0.15 : 0.28;
      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = Number(pts[i][0]) || 0;
        const y1 = Number(pts[i][1]) || 0;
        const x2 = Number(pts[i + 1][0]) || 0;
        const y2 = Number(pts[i + 1][1]) || 0;
        const zz0 = pts[i][2] !== undefined ? Number(pts[i][2]) : z0;
        const zz1 = pts[i + 1][2] !== undefined ? Number(pts[i + 1][2]) : z1;
        if (["wire_run", "water_pipe", "dwv_pipe", "gas_pipe", "duct_run"].includes(el.toolId)) {
          mb.addPipePath([[x1, y1, zz0], [x2, y2, zz1]], el.toolId === "duct_run" ? 0.3 : 0.08, col, meta.parentId, meta);
        } else {
          const cx = (x1 + x2) * 0.5;
          const cy = (y1 + y2) * 0.5;
          const len = Math.max(0.25, Math.hypot(x2 - x1, y2 - y1));
          const deg = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
          mb.addRotBoxWN(cx, cy, len, thk, z0, Math.max(z0 + 0.3, z1), deg, col, 1.0, 0.7, MAT.FLAT);
        }
      }
      if (hudSink) {
        const mx = (Number(pts[0][0]) + Number(pts[pts.length - 1][0])) * 0.5;
        const my = (Number(pts[0][1]) + Number(pts[pts.length - 1][1])) * 0.5;
        hudSink.push({ id: meta.partId, text: el.name || el.spec, sub: el.discipline || "", x: -mx, y: my, z: Math.max(z0, z1) + 0.8, kind: "scen" });
      }
    }
  });
}

function rebuildScene(catalogPass = false) {
  const root = typeof window !== "undefined" ? window : globalThis;
  if (root.__parcelCraftActiveRichPack && typeof root.__parcelCraftActiveRichPack.rebuildRichScene === "function") {
    return root.__parcelCraftActiveRichPack.rebuildRichScene(catalogPass);
  }

  const savedHudLabels = hudLabels;
  if (catalogPass) {
    hudLabels = [];
  } else {
    sceneDirty = false;
    pickBoxes = [];
    partPickBoxes = [];
    fastenerGroups = [];
    hudLabels = [];
  }

  const curPickBoxes = catalogPass ? [] : pickBoxes;
  const curPartPicks = catalogPass ? [] : partPickBoxes;
  const curFastGroups = catalogPass ? [] : fastenerGroups;
  const hudSink = catalogPass ? [] : hudLabels;
  const explodeAmt = catalogPass ? 0.0 : (state.explodeAmt || 0.0);

  const mb = new MeshBuilder(curPickBoxes, curPartPicks, null, curFastGroups, catalogPass ? { catalogOnly: true } : null);
  const light = document.documentElement.classList.contains("light");

  const prof = root.__activePropertyProfile || (typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {
    name: "New Property", lotWidthFt: 200, lotDepthFt: 200
  });
  const structs = getActiveStructuresList();
  const lotW = Math.max(40, Number(prof.lotWidthFt || 200));
  const lotD = Math.max(40, Number(prof.lotDepthFt || 200));

  // Property Boundary Fence / Perimeter Survey Outline
  const xMin = 0, xMax = lotW, yMin = 0, yMax = lotD;
  const bCol = hexToRgba("#38bdf8", 0.9);
  mb.addLine([-xMin, yMin, 0.1], [-xMax, yMin, 0.1], bCol);
  mb.addLine([-xMax, yMin, 0.1], [-xMax, yMax, 0.1], bCol);
  mb.addLine([-xMax, yMax, 0.1], [-xMin, yMax, 0.1], bCol);
  mb.addLine([-xMin, yMax, 0.1], [-xMin, yMin, 0.1], bCol);

  // Corner survey pins
  [[xMin, yMin], [xMax, yMin], [xMax, yMax], [xMin, yMax]].forEach(([px, py]) => {
    mb.addBoxWN(px - 0.35, px + 0.35, py - 0.35, py + 0.35, 0, 3.2, "#ef4444", 1.0, 0.6, null, 2, MAT.FLAT);
  });

  // Survey Grid
  if (state.gridMode !== "off") {
    const step = Number(state.gridMode || 50) || 50;
    const gCol = hexToRgba(light ? "#cbd5e1" : "#334155", 0.55);
    for (let gx = 0; gx <= lotW; gx += step) {
      mb.addLine([-gx, 0, 0.03], [-gx, lotD, 0.03], gCol);
    }
    for (let gy = 0; gy <= lotD; gy += step) {
      mb.addLine([0, gy, 0.03], [-lotW, gy, 0.03], gCol);
    }
  }

  // Parametric Structures
  const expLift = explodeAmt * 10.0;
  structs.forEach((s) => {
    const id = String(s.id || s.name);
    const x = Number(s.xFt || 0);
    const y = Number(s.yFt || 0);
    const w = Math.max(4, Number(s.widthFt || 24));
    const l = Math.max(4, Number(s.lengthFt || 24));
    const eave = Math.max(6, Number(s.eaveFt || 9));
    const ridge = Math.max(eave, Number(s.ridgeFt || eave + 4));
    const deg = Number(s.rotDeg || 0);
    const rad = (deg * Math.PI) / 180;
    const wallHex = s.wallColor || "#e2e8f0";
    const roofHex = s.roofColor || "#334155";

    const xf = (lx, ly, z) => {
      const wx = x + lx * Math.cos(rad) - ly * Math.sin(rad);
      const wy = y + lx * Math.sin(rad) + ly * Math.cos(rad);
      return [-wx, wy, z];
    };

    let sMeta = {};
    try { sMeta = JSON.parse(s.metaJson || "{}") || {}; } catch (e) {}
    const cType = String(sMeta.constructionType || "").toLowerCase();
    const isPad = cType.includes("court") || cType.includes("pad");
    const isStilt = cType.includes("stilted") || cType.includes("elevated");

    // Foundation / Slab / Court / Stilts
    if (isPad) {
      mb.addRotBoxPartWN(
        { partId: `${id}::PAD`, parentId: id, cat: "FOUND", name: `${s.name} Paved Surface`, dims: `${w}'x${l}'` },
        x, y, w, l, 0.0, 0.25, deg, roofHex, 1.0, 0.6, MAT.CONCRETE
      );
      if (hudSink) {
        hudSink.push({ id, text: s.name, sub: `${w}'x${l}' Paved`, x: -x, y, z: 2.5, kind: "bldg" });
      }
      curPickBoxes.push({ id, minX: -x - w * 0.5, maxX: -x + w * 0.5, minY: y - l * 0.5, maxY: y + l * 0.5, minZ: 0, maxZ: Math.max(2, eave) });
      return;
    }

    const hw = w * 0.5;
    const hl = l * 0.5;
    const baseZ = isStilt ? eave * 0.52 : 0.45;
    if (isStilt) {
      [[-hw + 0.5, -hl + 0.5], [hw - 0.5, -hl + 0.5], [hw - 0.5, hl - 0.5], [-hw + 0.5, hl - 0.5]].forEach(([sx, sy]) => {
        const sp = xf(sx, sy, 0);
        mb.addRotBoxWN(-sp[0], sp[1], 0.5, 0.5, 0.0, baseZ, deg, "#92400e", 1.0, 0.6, null, 2, MAT.FLAT);
      });
      mb.addRotBoxPartWN({ partId: `${id}::DECK`, parentId: id, cat: "FOUND", name: `${s.name} Elevated Deck`, dims: `${w}'x${l}'` }, x, y, w, l, baseZ - 0.4, baseZ, deg, "#b45309", 1.0, 0.5, MAT.FLAT);
    } else if (s.hasBasement) {
      const bd = Math.max(4, Number(s.basementDepthFt || 8));
      mb.addRotBoxPartWN(
        { partId: `${id}::BSMT`, parentId: id, cat: "FOUND", name: `${s.name} Basement Shell`, dims: `${w}'x${l}'x${bd}'` },
        x, y, w + 0.5, l + 0.5, -bd, 0.4, deg, "#94a3b8", 1.0, 0.5, MAT.CMU_BLOCK
      );
    } else {
      mb.addRotBoxPartWN(
        { partId: `${id}::SLAB`, parentId: id, cat: "FOUND", name: `${s.name} Concrete Slab`, dims: `${w}'x${l}'x4"` },
        x, y, w + 0.6, l + 0.6, 0.0, 0.45, deg, "#94a3b8", 1.0, 0.5, MAT.CONCRETE
      );
    }

    // Perimeter Exterior Walls
    const wThk = 0.5;
    const wallZ0 = baseZ + expLift * 0.35;
    const wallZ1 = eave + expLift * 0.35;

    if (state.barnMode !== "none") {
      const wAlpha = state.barnMode === "xray" ? 0.45 : 1.0;
      // Front/Back X walls
      [[-hl + wThk * 0.5, "South Wall"], [hl - wThk * 0.5, "North Wall"]].forEach(([ly, lbl], idx) => {
        const p = xf(0, ly, 0);
        mb.addRotBoxPartWN(
          { partId: `${id}::WALL-${idx}`, parentId: id, cat: "WALL", name: `${s.name} ${lbl}`, dims: `${w}'x${eave}'` },
          -p[0], p[1], w, wThk, wallZ0, wallZ1, deg, wallHex, wAlpha, 0.6, MAT.LAP_WHITE
        );
      });
      // Side Y walls
      [[-hw + wThk * 0.5, "West Wall"], [hw - wThk * 0.5, "East Wall"]].forEach(([lx, lbl], idx) => {
        const p = xf(lx, 0, 0);
        mb.addRotBoxPartWN(
          { partId: `${id}::WALL-S${idx}`, parentId: id, cat: "WALL", name: `${s.name} ${lbl}`, dims: `${l}'x${eave}'` },
          -p[0], p[1], wThk, Math.max(0.5, l - wThk * 2), wallZ0, wallZ1, deg, wallHex, wAlpha, 0.6, MAT.LAP_WHITE
        );
      });
    } else {
      // Framing studs wireframe outline
      const frameCol = hexToRgba("#d97706", 0.9);
      const corners = [xf(-hw, -hl, wallZ0), xf(hw, -hl, wallZ0), xf(hw, hl, wallZ0), xf(-hw, hl, wallZ0)];
      const topCorners = [xf(-hw, -hl, wallZ1), xf(hw, -hl, wallZ1), xf(hw, hl, wallZ1), xf(-hw, hl, wallZ1)];
      for (let i = 0; i < 4; i++) {
        const n = (i + 1) % 4;
        mb.addLine([corners[i][0], corners[i][1], wallZ0], [topCorners[i][0], topCorners[i][1], wallZ1], frameCol);
        mb.addLine([topCorners[i][0], topCorners[i][1], wallZ1], [topCorners[n][0], topCorners[n][1], wallZ1], frameCol);
      }
    }

    // Entry Door Marker on Front (South) Wall
    const dp = xf(0, -hl - 0.08, 0);
    mb.addRotBoxWN(-dp[0], dp[1], 3.0, 0.25, wallZ0, Math.min(wallZ1 - 0.5, wallZ0 + 6.7), deg, "#b45309", 1.0, 0.6, null, 2, MAT.FLAT);

    // Roof System (Gable / Shed / Flat)
    const roofZ0 = eave + expLift;
    const roofZ1 = ridge + expLift;
    const rType = String(s.roofType || "gable").toLowerCase();
    const showSheathing = !state.stripSheathing;
    const rAlpha = state.roofXray ? 0.42 : 1.0;

    if (rType === "flat") {
      if (showSheathing) {
        mb.addRotBoxPartWN(
          { partId: `${id}::ROOF`, parentId: id, cat: "ROOF", name: `${s.name} Flat Roof Deck`, dims: `${w + 2}'x${l + 2}'` },
          x, y, w + 2.0, l + 2.0, roofZ0, roofZ0 + 0.65, deg, roofHex, rAlpha, 0.6, MAT.SHINGLE
        );
      }
    } else if (rType === "shed") {
      if (showSheathing) {
        mb.addRotBoxPartWN(
          { partId: `${id}::ROOF`, parentId: id, cat: "ROOF", name: `${s.name} Shed Roof Deck`, dims: `${w + 2}'x${l + 2}'` },
          x, y, w + 2.0, l + 2.0, roofZ0, roofZ0 + 0.65, deg, roofHex, rAlpha, 0.6, MAT.SHINGLE
        );
      }
    } else {
      if (showSheathing) {
        mb.addRotGableRoofWN(x, y, w, l, roofZ0, roofZ1, true, deg, roofHex, wallHex, rAlpha, 1.0, id, MAT.SHINGLE);
      } else {
        mb.addTrussArrayWN(x, y, w, l, roofZ0, roofZ1, true, deg, 4.0);
      }
    }

    // Bounding PickBox (worldX = -x) & HUD label
    const bx = Math.abs(w * Math.cos(rad)) + Math.abs(l * Math.sin(rad));
    const by = Math.abs(w * Math.sin(rad)) + Math.abs(l * Math.cos(rad));
    curPickBoxes.push({
      id,
      minX: -x - bx * 0.5, maxX: -x + bx * 0.5,
      minY: y - by * 0.5, maxY: y + by * 0.5,
      minZ: 0, maxZ: ridge
    });
    if (hudSink) {
      hudSink.push({
        id,
        text: s.name,
        sub: `${w}'x${l}' · Ridge ${fmtArchFtIn(ridge)}`,
        x: -x,
        y,
        z: roofZ1 + 1.8,
        kind: "bldg"
      });
    }
  });

  // Spatial Site Features (Paddocks, Fences, Drives, Forestry, Wells, Septic, Tanks & GIS Rings)
  const siteFeats = Array.isArray(root.__activePropertySiteFeatures) ? root.__activePropertySiteFeatures : [];
  siteFeats.forEach((f) => {
    const fx = Number(f.xFt || 0);
    const fy = Number(f.yFt || 0);
    const fw = Number(f.widthFt || 0);
    const fl = Number(f.lengthFt || 0);
    const fr = Number(f.radiusFt || 0);
    if (!fx && !fy && !fw && !fl && !fr) return;
    const kind = String(f.kind || "").toLowerCase();
    if (fr > 0 || kind.includes("legal") || kind.includes("soil")) {
      const segs = 36, r = fr > 0 ? fr : Math.max(20, fw * 0.5 || 40);
      const col = hexToRgba("#f59e0b", 0.9);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
        mb.addLine([-(fx + r * Math.cos(a0)), fy + r * Math.sin(a0), 0.3], [-(fx + r * Math.cos(a1)), fy + r * Math.sin(a1), 0.3], col);
      }
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "", x: -fx, y: fy, z: 3.0, kind: "gis" });
    } else if (kind.includes("paddock") || kind.includes("fence")) {
      const hw = (fw || 80) * 0.5, hl = (fl || 80) * 0.5;
      const fc = hexToRgba("#eab308", 0.9);
      const pts = [[fx - hw, fy - hl], [fx + hw, fy - hl], [fx + hw, fy + hl], [fx - hw, fy + hl]];
      for (let i = 0; i < 4; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % 4];
        mb.addLine([-p0[0], p0[1], 3.8], [-p1[0], p1[1], 3.8], fc);
        mb.addLine([-p0[0], p0[1], 1.8], [-p1[0], p1[1], 1.8], fc);
        mb.addRotBoxWN(-p0[0], p0[1], 0.4, 0.4, 0, 4.2, 0, "#92400e", 1.0, 0.5, null, 2, MAT.FLAT);
      }
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "Paddock", x: -fx, y: fy, z: 4.5, kind: "fence" });
    } else if (kind.includes("driveway") || kind.includes("culvert")) {
      mb.addRotBoxWN(fx, fy, Math.max(8, fw || 14), Math.max(12, fl || 40), 0.0, 0.14, 0, "#94a3b8", 1.0, 0.5, null, 2, MAT.FLAT);
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "", x: -fx, y: fy, z: 1.5, kind: "civil" });
    } else if (kind.includes("forestry") || kind.includes("tree")) {
      const hw = (fw || 60) * 0.5, hl = (fl || 60) * 0.5;
      mb.addRotBoxWN(fx, fy, fw || 60, fl || 60, 0.0, 0.2, 0, "#065f46", 0.35, 0.5, null, 2, MAT.FLAT);
      [[-0.28, -0.28], [0.28, -0.28], [0, 0], [-0.28, 0.28], [0.28, 0.28]].forEach(([ox, oy]) => {
        mb.addRotBoxWN(fx + ox * fw, fy + oy * fl, 4.5, 4.5, 4.0, 26.0, 0, "#047857", 0.9, 0.6, null, 2, MAT.FLAT);
      });
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "", x: -fx, y: fy, z: 28.0, kind: "tree" });
    } else if (kind.includes("well") || kind.includes("septic") || kind.includes("tank")) {
      const mCol = /septic/i.test(f.name) ? "#10b981" : (/lp|propane|fuel/i.test(f.name) ? "#f97316" : "#38bdf8");
      mb.addRotBoxWN(fx, fy, Math.max(3, fw || 4), Math.max(3, fl || 4), 0.0, 2.5, 0, mCol, 1.0, 0.7, null, 2, MAT.FLAT);
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "", x: -fx, y: fy, z: 4.0, kind: "util" });
    }
  });

  // Interior Room Callout Labels when plan cut / low cut active
  const roomsList = Array.isArray(root.__activePropertyRooms) ? root.__activePropertyRooms : [];
  if (hudSink && roomsList.length > 0 && ((state.cutZ || 32) <= 12 || state.archLevel === "L1" || state.archLevel === "B1")) {
    const roomsByStruct = new Map();
    roomsList.forEach((rm) => {
      const sid = rm.structId || "STR-01";
      if (!roomsByStruct.has(sid)) roomsByStruct.set(sid, []);
      roomsByStruct.get(sid).push(rm);
    });
    roomsByStruct.forEach((list, sid) => {
      const st = structs.find((s) => s.id === sid) || structs[0];
      if (!st) return;
      const cols = Math.ceil(Math.sqrt(list.length));
      list.forEach((rm, idx) => {
        const col = idx % cols, row = Math.floor(idx / cols);
        const ox = ((col + 0.5) / cols - 0.5) * (Number(st.widthFt || 32) * 0.7);
        const oy = ((row + 0.5) / Math.ceil(list.length / cols) - 0.5) * (Number(st.lengthFt || 32) * 0.7);
        hudSink.push({
          id: rm.id,
          text: rm.name,
          sub: `${rm.level || "L1"} · ${rm.widthFt}'x${rm.lengthFt}'`,
          x: -(Number(st.xFt || 0) + ox),
          y: Number(st.yFt || 0) + oy,
          z: rm.level === "B1" ? -4.0 : 5.0,
          kind: "room"
        });
      });
    });
  }

  // Scenario Proposed Additions Overlay
  _emitParametricScenarioElements(mb, hudSink);

  if (catalogPass) {
    hudLabels = savedHudLabels;
    return mb;
  }

  // Update Ground Mesh Buffer whenever Lot dimensions or Aerial texture change
  const lotSig = `${lotW}x${lotD}:${prof.aerialB64 ? prof.aerialB64.length : 0}:${state.terrain3D ? 1 : 0}`;
  if (_lastGroundTerrainKey !== lotSig) {
    _lastGroundTerrainKey = lotSig;
    const gPos = [
      -xMin, yMin, -0.05,  -xMax, yMin, -0.05,  -xMax, yMax, -0.05,
      -xMin, yMin, -0.05,  -xMax, yMax, -0.05,  -xMin, yMax, -0.05
    ];
    const gUV = [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0];
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundPos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gPos), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundUV);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gUV), gl.STATIC_DRAW);
    glBufs.groundCount = 6;
  }

  // Upload TypedArray Geometry Arena to WebGL
  const op = MESH_ARENA.opaque, tr = MESH_ARENA.trans, cad = MESH_ARENA.cad, phys = MESH_ARENA.phys;
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaquePos);  gl.bufferData(gl.ARRAY_BUFFER, op.P.subarray(0, op.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueNorm); gl.bufferData(gl.ARRAY_BUFFER, op.N.subarray(0, op.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueCol);  gl.bufferData(gl.ARRAY_BUFFER, op.C.subarray(0, op.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueUVM);  gl.bufferData(gl.ARRAY_BUFFER, op.U.subarray(0, op.count * 3), gl.STATIC_DRAW);
  glBufs.opaqueCount = op.count;

  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transPos);   gl.bufferData(gl.ARRAY_BUFFER, tr.P.subarray(0, tr.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transNorm);  gl.bufferData(gl.ARRAY_BUFFER, tr.N.subarray(0, tr.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transCol);   gl.bufferData(gl.ARRAY_BUFFER, tr.C.subarray(0, tr.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transUVM);   gl.bufferData(gl.ARRAY_BUFFER, tr.U.subarray(0, tr.count * 3), gl.STATIC_DRAW);
  glBufs.transCount = tr.count;

  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.cadLinePos); gl.bufferData(gl.ARRAY_BUFFER, cad.P.subarray(0, cad.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.cadLineCol); gl.bufferData(gl.ARRAY_BUFFER, cad.C.subarray(0, cad.count * 4), gl.STATIC_DRAW);
  glBufs.cadLineCount = cad.count;

  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.physLinePos); gl.bufferData(gl.ARRAY_BUFFER, phys.P.subarray(0, phys.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.physLineCol); gl.bufferData(gl.ARRAY_BUFFER, phys.C.subarray(0, phys.count * 4), gl.STATIC_DRAW);
  glBufs.physLineCount = phys.count;

  glBufs.hasDelta = false;
  fastenerData = mb.getFastenerSubarray();
  if (typeof finalizeScenePickIndices === "function") {
    finalizeScenePickIndices("", 0.0);
  }
  sceneDirty = false;
  shadowDirty = true;
}

function buildFullPropertyCatalog() {
  return rebuildScene(true);
}

if (typeof window !== "undefined") {
  window.syncParametricPropertyRegistries = syncParametricPropertyRegistries;
  window.__syncRichPackTextures = function () {
    _lastGroundTerrainKey = null;
    if (typeof loadBaseOrthoTexture === "function") {
      if (window.GROUND_JPG_B64) loadBaseOrthoTexture(window.GROUND_JPG_B64, (t) => { if (typeof groundGisTex !== "undefined") { groundGisTex = t; requestRender?.(); } });
      if (window.CLEAN_SAT_JPG_B64) loadBaseOrthoTexture(window.CLEAN_SAT_JPG_B64, (t) => { if (typeof groundCleanTex !== "undefined") { groundCleanTex = t; requestRender?.(); } });
    }
    if (typeof populatePresetSelect === "function") populatePresetSelect();
    if (typeof populatePhotoLensSelect === "function") populatePhotoLensSelect();
    sceneDirty = true;
    shadowDirty = true;
    if (typeof requestRender === "function") requestRender();
  };
}
