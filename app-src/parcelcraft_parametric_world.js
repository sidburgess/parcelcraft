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
    l.electrical ? 1 : 0, l.interiorMep ? 1 : 0, l.mepXray ? 1 : 0,
    l.plowMarkers === false ? 0 : 1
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
    group: "Land & Property",
    name: `${prof.name || "Property"} (${lotW} ft × ${lotD} ft)`,
    status: "verified",
    confidence: "Saved Property",
    focus: { w: -halfW, n: halfD, z: 2, dist: Math.max(120, Math.max(lotW, lotD) * 1.15) },
    elevations: "Ground level (0 ft)",
    dims: `${lotW} ft wide × ${lotD} ft deep (${Number(prof.acreage || 0.92).toFixed(2)} acres)`,
    materials: "Property boundary, yard terrain, and local weather settings",
    mep: [prof.utilityElectric, prof.utilityFuel, prof.utilityWater].filter(Boolean).join(" · ") || "Add utility details under Property Details",
    gapIds: [],
    gapsSummary: prof.safetyNotes || "Add measurements or utility notes under Checklist & Notes.",
    sources: "Saved in ParcelCraft",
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
      group: "Views",
      label: "Overview",
      target: { w: -halfW, n: halfD, z: 4 },
      az: 0.35,
      el: 0.62,
      dist: Math.max(95, Math.max(lotW, lotD) * 0.92),
      ortho: false,
      lvl: "FULL"
    },
    {
      id: "siteL1",
      group: "Views",
      label: "Floor Plan Cut (All Buildings)",
      target: { w: -halfW, n: halfD, z: 3 },
      az: 0.18,
      el: 0.92,
      dist: Math.max(95, Math.max(lotW, lotD) * 0.9),
      ortho: false,
      lvl: "L1"
    },
    {
      id: "plan2d",
      group: "Views",
      label: "2D Site Plan (Top-Down)",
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

    const codeTag = String(s.code || "").trim();
    const formerArr = Array.isArray(s.formerCodes) ? s.formerCodes.filter(Boolean) : [];
    const formerLabel = formerArr.length ? `Formerly: ${formerArr.join(", ")}` : "";
    const displayTitle = codeTag && !String(s.name || "").toUpperCase().startsWith(codeTag.toUpperCase())
      ? `${s.name} · ${codeTag} (${w}' × ${l}')`
      : `${s.name} (${w}' × ${l}')`;

    nextItems[id] = {
      id,
      uuid: s.uuid || "",
      code: codeTag,
      buildingNumber: s.buildingNumber != null ? s.buildingNumber : null,
      formerCodes: formerArr,
      group: s.category || "Buildings",
      name: displayTitle,
      status: "verified",
      confidence: "Saved Building",
      focus: { w: wCoord, n: y, z: eave * 0.45, dist: Math.max(38, diag * 1.65) },
      elevations: `Walls: ${eave} ft tall · Peak: ${ridge} ft${bsmt > 0 ? ` · Basement: ${bsmt} ft deep` : ""}`,
      dims: `${w} ft wide × ${l} ft deep (${Math.round(w * l).toLocaleString()} sq ft)${Number(s.rotDeg || 0) ? ` · Turned ${Number(s.rotDeg)}°` : ""}`,
      materials: `${s.roofType || "Gable"} roof · ${s.hasBasement ? "Full Basement" : (s.floorType || "Concrete Slab")}`,
      mep: s.notes || "Open Renovate or Utilities to plan changes.",
      gapIds: [],
      gapsSummary: formerLabel ? `${formerLabel} · Saved building in your property.` : "Saved building in your property.",
      sources: "Saved in ParcelCraft",
      notes: [formerLabel, s.notes || ""].filter(Boolean).join(" · ")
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
      group: "Buildings",
      label: codeTag ? `${s.name} (${codeTag})` : s.name,
      target: { w: wCoord, n: y, z: eave * 0.4 },
      az: 0.65,
      el: 0.45,
      dist: Math.max(42, diag * 1.7),
      ortho: false,
      sel: id
    });
  });

  const siteFeatsReg = Array.isArray(root.__activePropertySiteFeatures) ? root.__activePropertySiteFeatures : [];
  siteFeatsReg.forEach((f) => {
    if (!f || !f.id) return;
    const pts = Array.isArray(f.points) && f.points.length >= 2 ? f.points : null;
    let fx = Number(f.xFt || 0);
    let fy = Number(f.yFt || 0);
    if (pts) {
      const _ptW = (p) => Array.isArray(p) ? Number(p[0] || 0) : Number((p && p.w) || 0);
      const _ptN = (p) => Array.isArray(p) ? Number(p[1] || 0) : Number((p && p.n) || 0);
      fx = pts.reduce((a, p) => a + _ptW(p), 0) / pts.length;
      fy = pts.reduce((a, p) => a + _ptN(p), 0) / pts.length;
    }
    const depth = Number(f.depthFt || 0);
    nextItems[f.id] = {
      id: f.id,
      isSiteFeature: true,
      group: f.kind || "Yard & Land",
      name: f.name || f.id,
      status: "verified",
      confidence: "Yard Feature",
      focus: { w: -fx, n: fy, z: 2, dist: 95 },
      elevations: depth > 0 ? `Buried ${depth.toFixed(1)} ft underground` : "Ground level",
      dims: f.dimsOrQty || ((f.widthFt && f.lengthFt) ? `${f.widthFt} ft × ${f.lengthFt} ft` : "Yard Feature"),
      materials: f.kind || "Yard Feature",
      mep: f.notes || "Drawn or saved on your yard.",
      gapIds: [],
      gapsSummary: "",
      sources: "Saved in ParcelCraft",
      notes: f.notes || f.location || ""
    };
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

    // Entry Door, Exterior Windows & Garage/Barn Bay Openings
    if (state.barnMode !== "none") {
      const dp = xf(0, -hl - 0.08, 0);
      const doorTop = Math.min(wallZ1 - 0.4, wallZ0 + 6.7);
      if (doorTop > wallZ0 + 1.0) {
        mb.addRotBoxPartWN(
          { partId: `${id}::DOOR-ENTRY`, parentId: id, cat: "DOOR", name: `${s.name} Entry Door`, dims: `3'x6'-8"` },
          -dp[0], dp[1], 3.0, 0.25, wallZ0, doorTop, deg, "#b45309", 1.0, 0.6, MAT.FLAT
        );
      }

      const isRes = /res|house|cabin|home/i.test(String(s.category || "") + " " + String(s.name || ""));
      if (isRes) {
        const winZ0 = wallZ0 + 2.6;
        const winZ1 = Math.min(wallZ1 - 0.5, wallZ0 + 6.8);
        if (winZ1 > winZ0 + 1.0) {
          const spanX = Math.max(0, w - 8);
          const countX = Math.max(2, Math.min(5, Math.floor(spanX / 12) + 1));
          for (let wi = 0; wi < countX; wi++) {
            const lx = countX === 1 ? 0 : -w * 0.36 + (w * 0.72 * wi) / (countX - 1);
            if (Math.abs(lx) >= 4.2) {
              const wps = xf(lx, -hl - 0.06, 0);
              mb.addRotBoxPartWN(
                { partId: `${id}::WIN-S-${wi}`, parentId: id, cat: "WINDOW", name: `${s.name} South Window #${wi + 1}`, dims: `3'-2"x4'-2"` },
                -wps[0], wps[1], 3.2, 0.24, winZ0, winZ1, deg, "#38bdf8", 0.65, 0.75, MAT.FLAT
              );
            }
            const wpn = xf(lx, hl + 0.06, 0);
            mb.addRotBoxPartWN(
              { partId: `${id}::WIN-N-${wi}`, parentId: id, cat: "WINDOW", name: `${s.name} North Window #${wi + 1}`, dims: `3'-2"x4'-2"` },
              -wpn[0], wpn[1], 3.2, 0.24, winZ0, winZ1, deg, "#38bdf8", 0.65, 0.75, MAT.FLAT
            );
          }
          if (l >= 18) {
            const countY = Math.max(1, Math.min(4, Math.floor((l - 8) / 14) + 1));
            for (let wi = 0; wi < countY; wi++) {
              const ly = countY === 1 ? 0 : -l * 0.32 + (l * 0.64 * wi) / (countY - 1);
              [[-hw - 0.06, "West"], [hw + 0.06, "East"]].forEach(([sideX, lbl], si) => {
                const wp = xf(sideX, ly, 0);
                mb.addRotBoxPartWN(
                  { partId: `${id}::WIN-${lbl[0]}-${wi}`, parentId: id, cat: "WINDOW", name: `${s.name} ${lbl} Window #${wi + 1}`, dims: `3'-2"x4'-2"` },
                  -wp[0], wp[1], 0.24, 3.2, winZ0, winZ1, deg, "#38bdf8", 0.65, 0.75, MAT.FLAT
                );
              });
            }
          }
        }
      } else if (!isStilt && (w >= 18 || l >= 18)) {
        const bayCount = w >= 34 ? 2 : 1;
        const bayTop = Math.min(wallZ1 - 0.7, wallZ0 + 9.0);
        if (bayTop > wallZ0 + 3.0) {
          for (let bi = 0; bi < bayCount; bi++) {
            const bxOff = bayCount === 1 ? (w >= 20 ? -w * 0.22 : 0) : (bi === 0 ? -w * 0.24 : w * 0.24);
            const bp = xf(bxOff, -hl - 0.08, 0);
            mb.addRotBoxPartWN(
              { partId: `${id}::OHD-${bi}`, parentId: id, cat: "DOOR", name: `${s.name} Overhead Bay #${bi + 1}`, dims: `10'x${(bayTop - wallZ0).toFixed(1)}'` },
              -bp[0], bp[1], Math.min(10.0, w * 0.35), 0.28, wallZ0, bayTop, deg, "#cbd5e1", 1.0, 0.85, MAT.PANEL_VERT
            );
          }
        }
        const mdp = xf(hw + 0.06, -hl * 0.35, 0);
        if (doorTop > wallZ0 + 1.0) {
          mb.addRotBoxPartWN(
            { partId: `${id}::DOOR-MAN`, parentId: id, cat: "DOOR", name: `${s.name} Service Man Door`, dims: `3'x6'-8"` },
            -mdp[0], mdp[1], 0.25, 3.0, wallZ0, doorTop, deg, "#92400e", 1.0, 0.65, MAT.FLAT
          );
        }
      }
    }

    // Interior Room Partitions & Fixtures from 2D Floor Plan Sketcher / Rooms DB
    const allRoomsList = Array.isArray(root.__activePropertyRooms) ? root.__activePropertyRooms : [];
    const primaryResId = (structs.find((st) => /res|house|cabin|home/i.test(String(st.category || "") + " " + String(st.name || ""))) || structs[0] || {}).id;
    const structRooms = allRoomsList.filter((rm) => rm && (rm.structId === id || (rm.structId === "STR-01" && id === primaryResId)));
    if (structRooms.length > 0 && !isStilt) {
      const cols = Math.ceil(Math.sqrt(structRooms.length));
      const rows = Math.max(1, Math.ceil(structRooms.length / cols));
      const intAlpha = state.barnMode === "xray" ? 0.55 : 0.95;
      structRooms.forEach((rm, rIdx) => {
        const hasCoords = Number.isFinite(Number(rm.xFt)) && Number.isFinite(Number(rm.yFt)) && (Number(rm.xFt) !== 0 || Number(rm.yFt) !== 0 || Array.isArray(rm.fixtures));
        let rx = Number(rm.xFt || 0);
        let ry = Number(rm.yFt || 0);
        if (!hasCoords) {
          const col = rIdx % cols;
          const row = Math.floor(rIdx / cols);
          rx = ((col + 0.5) / cols - 0.5) * Math.max(4, w - 2.4);
          ry = ((row + 0.5) / rows - 0.5) * Math.max(4, l - 2.4);
        }
        const rw = Math.min(Math.max(4, Number(rm.widthFt || 10)), Math.max(4, w - 1.2));
        const rl = Math.min(Math.max(4, Number(rm.lengthFt || 10)), Math.max(4, l - 1.2));
        rx = Math.max(-hw + rw * 0.5 + 0.5, Math.min(hw - rw * 0.5 - 0.5, rx));
        ry = Math.max(-hl + rl * 0.5 + 0.5, Math.min(hl - rl * 0.5 - 0.5, ry));

        const isB1 = rm.level === "B1" && s.hasBasement;
        const rz0 = isB1 ? (-Math.max(4, Number(s.basementDepthFt || 8)) + 0.25 + expLift * 0.15) : wallZ0;
        const rz1 = isB1 ? (-0.15 + expLift * 0.15) : Math.min(wallZ1 - 0.15, wallZ0 + Math.min(8.5, Number(rm.ceilingFt || 8.0)));
        if (rz1 <= rz0 + 1.0) return;

        const rhw = rw * 0.5;
        const rhl = rl * 0.5;
        const pThk = 0.33;
        [
          { lx: rx, ly: ry - rhl, lxLen: rw, lyLen: pThk, lbl: "South Partition" },
          { lx: rx, ly: ry + rhl, lxLen: rw, lyLen: pThk, lbl: "North Partition" },
          { lx: rx - rhw, ly: ry, lxLen: pThk, lyLen: rl, lbl: "West Partition" },
          { lx: rx + rhw, ly: ry, lxLen: pThk, lyLen: rl, lbl: "East Partition" }
        ].forEach((pw, wi) => {
          const wp = xf(pw.lx, pw.ly, 0);
          mb.addRotBoxPartWN(
            { partId: `${id}::RM-${rm.id}-W${wi}`, parentId: id, cat: "INT_WALL", name: `${rm.name} ${pw.lbl}`, dims: `${pw.lxLen.toFixed(1)}'x${pw.lyLen.toFixed(1)}'` },
            -wp[0], wp[1], pw.lxLen, pw.lyLen, rz0, rz1, deg, "#e2e8f0", intAlpha, 0.45, MAT.FLAT
          );
        });

        (Array.isArray(rm.fixtures) ? rm.fixtures : []).forEach((fx, fIdx) => {
          const fLx = rx + Number(fx.rx || 0);
          const fLy = ry + Number(fx.ry || 0);
          const fp = xf(fLx, fLy, 0);
          const fKind = String(fx.kind || "outlet").toLowerCase();
          if (fKind === "door") {
            mb.addRotBoxPartWN(
              { partId: `${id}::RM-${rm.id}-FX${fIdx}`, parentId: id, cat: "DOOR", name: `${rm.name} Interior Door`, dims: `2'-10"x6'-8"` },
              -fp[0], fp[1], 2.8, 0.42, rz0, Math.min(rz1 - 0.25, rz0 + 6.7), deg, "#92400e", 1.0, 0.6, MAT.FLAT
            );
          } else if (fKind === "plumbing") {
            mb.addRotBoxPartWN(
              { partId: `${id}::RM-${rm.id}-FX${fIdx}`, parentId: id, cat: "PLUMB", name: `${rm.name} Plumbing Fixture`, dims: `1.6'x1.2'` },
              -fp[0], fp[1], 1.6, 1.2, rz0, Math.min(rz1 - 0.3, rz0 + 2.5), deg, "#3b82f6", 1.0, 0.6, MAT.FLAT
            );
          } else {
            mb.addRotBoxPartWN(
              { partId: `${id}::RM-${rm.id}-FX${fIdx}`, parentId: id, cat: "ELEC", name: `${rm.name} Electrical Outlet`, dims: `0.55'x0.35'` },
              -fp[0], fp[1], 0.55, 0.35, rz0 + 1.2, Math.min(rz1 - 0.3, rz0 + 2.1), deg, "#f59e0b", 1.0, 0.7, MAT.FLAT
            );
          }
        });
      });
    }

    // Roof System (Gable / Shed / Flat)
    const roofZ0 = eave + expLift;
    const roofZ1 = ridge + expLift;
    const rType = String(s.roofType || "gable").toLowerCase();
    const showSheathing = !state.stripSheathing;
    const rAlpha = state.roofXray ? 0.42 : 1.0;
    const roofMat = /pole|metal|steel/i.test(cType + " " + String(sMeta.roofMaterial || "")) ? MAT.STEEL_RIB : MAT.SHINGLE;

    if (rType === "flat") {
      if (showSheathing) {
        mb.addRotBoxPartWN(
          { partId: `${id}::ROOF`, parentId: id, cat: "ROOF", name: `${s.name} Flat Roof Deck`, dims: `${w + 2}'x${l + 2}'` },
          x, y, w + 2.0, l + 2.0, roofZ0, roofZ0 + 0.65, deg, roofHex, rAlpha, 0.6, roofMat
        );
      }
    } else if (rType === "shed") {
      if (showSheathing) {
        mb.addRotBoxPartWN(
          { partId: `${id}::ROOF`, parentId: id, cat: "ROOF", name: `${s.name} Shed Roof Deck`, dims: `${w + 2}'x${l + 2}'` },
          x, y, w + 2.0, l + 2.0, roofZ0, roofZ0 + 0.65, deg, roofHex, rAlpha, 0.6, roofMat
        );
      }
    } else {
      if (showSheathing) {
        mb.addRotGableRoofWN(x, y, w, l, roofZ0, roofZ1, true, deg, roofHex, wallHex, rAlpha, 1.5, roofMat, MAT.LAP_WHITE);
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
        sub: `${w}' × ${l}' · Ridge ${fmtArchFtIn(ridge)}`,
        x: -x,
        y,
        z: roofZ1 + 1.8,
        kind: "bldg"
      });
    }
  });

  // Spatial Site Features (Paddocks, Fences, Drives, Forestry, Wells, Septic, Tanks, Polylines & GIS Rings)
  const siteFeats = Array.isArray(root.__activePropertySiteFeatures) ? root.__activePropertySiteFeatures : [];

  // Deed-Shaped 3D Buildable Setback Envelope (dashed amber inset polygon following angled lot edges)
  if (typeof evaluateSetbackAndBufferConflicts === "function") {
    const sb3d = evaluateSetbackAndBufferConflicts(prof, structs, siteFeats);
    const showSetback3d = Boolean((state.layers && state.layers.setbacks) || sb3d.hasCustomPolygon);
    if (showSetback3d && Array.isArray(sb3d.setbackPolygon) && sb3d.setbackPolygon.length >= 3) {
      const sbCol = hexToRgba(light ? "#d97706" : "#facc15", 0.92);
      const elevAt3d = (gx, gy) => (state.terrain3D && typeof evaluateTerrainElevationFt === "function")
        ? evaluateTerrainElevationFt(gx, gy, prof, structs) + 0.24
        : 0.24;
      const ring = sb3d.setbackPolygon;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 0.5) continue;
        const dashFt = 7.0;
        const gapFt = 4.5;
        const cycle = dashFt + gapFt;
        for (let d = 0; d < segLen; d += cycle) {
          const t0 = d / segLen;
          const t1 = Math.min(1, (d + dashFt) / segLen);
          const x0 = a[0] + (b[0] - a[0]) * t0;
          const y0 = a[1] + (b[1] - a[1]) * t0;
          const x1 = a[0] + (b[0] - a[0]) * t1;
          const y1 = a[1] + (b[1] - a[1]) * t1;
          mb.addLine([x0, y0, elevAt3d(x0, y0)], [x1, y1, elevAt3d(x1, y1)], sbCol);
        }
      }
    }
  }
  siteFeats.forEach((f) => {
    const hasPolyline = Array.isArray(f.points) && f.points.length >= 2;
    const fx = Number(f.xFt || 0);
    const fy = Number(f.yFt || 0);
    const fw = Number(f.widthFt || 0);
    const fl = Number(f.lengthFt || 0);
    const fr = Number(f.radiusFt || 0);
    if (!hasPolyline && !fx && !fy && !fw && !fl && !fr) return;
    const kind = String(f.kind || "").toLowerCase();

    if (hasPolyline) {
      const pts = f.points.map((p) => Array.isArray(p) ? [Number(p[0] || 0), Number(p[1] || 0)] : [Number((p && p.w) || 0), Number((p && p.n) || 0)]);
      if (kind.includes("boundary") || kind.includes("parcel") || kind.includes("deed") || kind.includes("legal")) {
        const bCol = hexToRgba("#f97316", 0.96);
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i], p1 = pts[i + 1];
          mb.addLine([-p0[0], p0[1], 0.25], [-p1[0], p1[1], 0.25], bCol);
          mb.addLine([-p0[0], p0[1], 2.4], [-p1[0], p1[1], 2.4], bCol);
          mb.addRotBoxWN(p0[0], p0[1], 0.55, 0.55, 0, 3.0, 0, "#f97316", 1.0, 0.5, null, 2, MAT.FLAT);
        }
        const pLast = pts[pts.length - 1];
        if (Math.hypot(pLast[0] - pts[0][0], pLast[1] - pts[0][1]) > 0.5) {
          mb.addRotBoxWN(pLast[0], pLast[1], 0.55, 0.55, 0, 3.0, 0, "#f97316", 1.0, 0.5, null, 2, MAT.FLAT);
        }
      } else if (kind.includes("buried") || kind.includes("water") || kind.includes("electric") || kind.includes("propane") || kind.includes("gas") || kind.includes("sewer") || kind.includes("telecom") || kind.includes("fiber") || kind.includes("utility")) {
        const apwaInfo = typeof inferApwa811FromFeature === "function" ? inferApwa811FromFeature(f) : null;
        const uCol = apwaInfo
          ? apwaInfo.hexLine
          : (kind.includes("electric") ? "#dc2626" : ((kind.includes("propane") || kind.includes("gas")) ? "#ca8a04" : (kind.includes("telecom") || kind.includes("fiber") ? "#ea580c" : (kind.includes("sewer") || kind.includes("septic") ? "#16a34a" : (kind.includes("seasonal") || kind.includes("irrigat") ? "#7c3aed" : "#0284c7")))));
        const depthFt = Math.max(0.5, Math.abs(Number(f.depthFt || 3.0)));
        mb.addPipePath(
          pts.map(([pw, pn]) => [pw, pn, -depthFt]),
          0.22,
          uCol,
          f.id,
          { partId: `SF::${f.id}`, parentId: "site_ground", cat: "MEP", name: f.name || "Buried Line", dims: `${apwaInfo ? apwaInfo.flagLabel + " · " : ""}${f.dimsOrQty || `@ ${depthFt}' depth`}` }
        );
        const traceCol = hexToRgba(uCol, 0.85);
        for (let i = 0; i < pts.length - 1; i++) {
          mb.addLine([-pts[i][0], pts[i][1], 0.16], [-pts[i + 1][0], pts[i + 1][1], 0.16], traceCol);
        }
      } else if (kind.includes("fence") || kind.includes("paddock")) {
        const fc = hexToRgba("#eab308", 0.92);
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i], p1 = pts[i + 1];
          mb.addLine([-p0[0], p0[1], 3.8], [-p1[0], p1[1], 3.8], fc);
          mb.addLine([-p0[0], p0[1], 1.8], [-p1[0], p1[1], 1.8], fc);
          const segLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          const steps = Math.max(1, Math.min(24, Math.ceil(segLen / 14)));
          for (let sIdx = 0; sIdx <= steps; sIdx++) {
            const t = sIdx / steps;
            const px = p0[0] + (p1[0] - p0[0]) * t;
            const py = p0[1] + (p1[1] - p0[1]) * t;
            mb.addRotBoxWN(px, py, 0.35, 0.35, 0, 4.2, 0, "#92400e", 1.0, 0.5, null, 2, MAT.FLAT);
          }
        }
      } else {
        const ribW = Math.max(6, Number(f.widthFt || 12));
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i], p1 = pts[i + 1];
          const mx = (p0[0] + p1[0]) * 0.5;
          const my = (p0[1] + p1[1]) * 0.5;
          const segLen = Math.max(1.0, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]));
          const segDeg = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * (180 / Math.PI);
          mb.addRotBoxPartWN(
            { partId: `SF::${f.id}-S${i}`, parentId: "site_ground", cat: "CIVIL", name: f.name || "Driveway", dims: f.dimsOrQty || `${segLen.toFixed(0)}'` },
            mx, my, segLen, ribW, 0.0, 0.16, segDeg, "#94a3b8", 1.0, 0.5, MAT.CONCRETE
          );
        }
      }
      let minW = Infinity, maxW = -Infinity, minN = Infinity, maxN = -Infinity;
      pts.forEach(([pw, pn]) => {
        if (pw < minW) minW = pw;
        if (pw > maxW) maxW = pw;
        if (pn < minN) minN = pn;
        if (pn > maxN) maxN = pn;
      });
      if (Number.isFinite(minW) && f.id) {
        curPickBoxes.push({
          id: f.id,
          minX: -maxW - 3, maxX: -minW + 3,
          minY: minN - 3, maxY: maxN + 3,
          minZ: -(Math.abs(Number(f.depthFt || 0)) + 1), maxZ: 4.5
        });
      }
      if (hudSink) {
        const mid = pts[Math.floor(pts.length * 0.5)];
        hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "", x: -mid[0], y: mid[1], z: 3.2, kind: "civil" });
      }
      return;
    }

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
        const edgeLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const steps = Math.max(1, Math.min(18, Math.ceil(edgeLen / 16)));
        for (let sIdx = 0; sIdx < steps; sIdx++) {
          const t = sIdx / steps;
          mb.addRotBoxWN(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, 0.4, 0.4, 0, 4.2, 0, "#92400e", 1.0, 0.5, null, 2, MAT.FLAT);
        }
      }
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "Paddock", x: -fx, y: fy, z: 4.5, kind: "fence" });
    } else if (kind.includes("driveway") || kind.includes("culvert")) {
      mb.addRotBoxWN(fx, fy, Math.max(8, fw || 14), Math.max(12, fl || 40), 0.0, 0.14, 0, "#94a3b8", 1.0, 0.5, null, 2, MAT.CONCRETE);
      if (hudSink) hudSink.push({ id: f.id, text: f.name, sub: f.dimsOrQty || "", x: -fx, y: fy, z: 1.5, kind: "civil" });
    } else if (kind.includes("forestry") || kind.includes("tree")) {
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
    const primaryResId = (structs.find((st) => /res|house|cabin|home/i.test(String(st.category || "") + " " + String(st.name || ""))) || structs[0] || {}).id;
    roomsList.forEach((rm) => {
      const sid = (rm.structId === "STR-01" && !structs.some((st) => st.id === "STR-01") && primaryResId) ? primaryResId : (rm.structId || primaryResId || "STR-01");
      if (!roomsByStruct.has(sid)) roomsByStruct.set(sid, []);
      roomsByStruct.get(sid).push(rm);
    });
    roomsByStruct.forEach((list, sid) => {
      const st = structs.find((s) => s.id === sid) || structs[0];
      if (!st) return;
      const sx = Number(st.xFt || 0), sy = Number(st.yFt || 0);
      const sw = Math.max(4, Number(st.widthFt || 32)), sl = Math.max(4, Number(st.lengthFt || 32));
      const rad = (Number(st.rotDeg || 0) * Math.PI) / 180;
      const cols = Math.ceil(Math.sqrt(list.length));
      const rows = Math.max(1, Math.ceil(list.length / cols));
      list.forEach((rm, idx) => {
        const hasCoords = Number.isFinite(Number(rm.xFt)) && Number.isFinite(Number(rm.yFt)) && (Number(rm.xFt) !== 0 || Number(rm.yFt) !== 0 || Array.isArray(rm.fixtures));
        let ox = Number(rm.xFt || 0);
        let oy = Number(rm.yFt || 0);
        if (!hasCoords) {
          const col = idx % cols, row = Math.floor(idx / cols);
          ox = ((col + 0.5) / cols - 0.5) * (sw * 0.7);
          oy = ((row + 0.5) / rows - 0.5) * (sl * 0.7);
        }
        const wx = sx + ox * Math.cos(rad) - oy * Math.sin(rad);
        const wy = sy + ox * Math.sin(rad) + oy * Math.cos(rad);
        hudSink.push({
          id: rm.id,
          text: rm.name,
          sub: `${rm.level || "L1"} · ${rm.widthFt}' × ${rm.lengthFt}'`,
          x: -wx,
          y: wy,
          z: rm.level === "B1" ? -4.0 : 5.0,
          kind: "room"
        });
      });
    });
  }

  // Scenario Proposed Additions Overlay
  _emitParametricScenarioElements(mb, hudSink);

  // Driveway Snow-Plow Reflective Stakes Overlay (ST-0012 / ER-0003)
  if (!catalogPass && typeof emit3dDrivewayPlowMarkers === "function") {
    emit3dDrivewayPlowMarkers(mb, hudSink);
  }

  if (catalogPass) {
    hudLabels = savedHudLabels;
    return mb;
  }

  // Update Ground Mesh Buffer whenever Lot dimensions, Terrain mode, or Aerial texture change
  const structCountSig = Array.isArray(structs) ? structs.length : 0;
  const elevPtsSig = (prof && Array.isArray(prof.elevationPoints)) ? prof.elevationPoints.length : 0;
  const lotSig = `${lotW}x${lotD}:${prof.aerialB64 ? prof.aerialB64.length : 0}:${state.terrain3D ? 1 : 0}:${structCountSig}:${elevPtsSig}`;
  if (_lastGroundTerrainKey !== lotSig) {
    _lastGroundTerrainKey = lotSig;
    const gMesh = (typeof buildSubdividedGroundMesh === "function")
      ? buildSubdividedGroundMesh(xMin, xMax, yMin, yMax, prof, structs, Boolean(state.terrain3D), 24)
      : {
          positions: new Float32Array([
            -xMin, yMin, -0.05,  -xMax, yMin, -0.05,  -xMax, yMax, -0.05,
            -xMin, yMin, -0.05,  -xMax, yMax, -0.05,  -xMin, yMax, -0.05
          ]),
          uvs: new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]),
          vertexCount: 6
        };
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundPos);
    gl.bufferData(gl.ARRAY_BUFFER, gMesh.positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundUV);
    gl.bufferData(gl.ARRAY_BUFFER, gMesh.uvs, gl.STATIC_DRAW);
    glBufs.groundCount = gMesh.vertexCount;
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
