// =========================================================================
// PARCELCRAFT v5.2.0 — WEBGL RENDERER, SHADERS, CAMERA & SHADOW PASS MODULE
// Extracted from parcelcraft_ux_controller.js (identical load order).
// =========================================================================

// ============================================================================
// PART 3: WEBGL RUNTIME, SECTION/DATUM CONTROLLER, STOREY POLE & WORKSPACE UX
// ============================================================================
let state = {
  photoreal: false,      // false = Crisp BIM/Technical | true = Photorealistic PBR + Sun Shadows + Sky!
  timeOfDay: 19.65,      // Hours (5.8 .. 21.2) — defaults to warm 7:39 PM Golden-Hour Sunset!
  showLensPins: true,
  activeLensIdx: -1,
  lensGhostAlpha: 0,
  navMode: "orbit",      // "orbit" | "walk" | "plan"
  elevView: "3d",        // "3d" | "plan" | "east" | "south" | "west" | "north" | "secEW" | "secNS"
  az: 0.22, el: 0.68, dist: 175,
  target: { x: -55, y: 65, z: 4 },
  eye: { x: -55, y: 12, z: 6.0, yaw: 0.0, pitch: -0.04 },
  ortho: false,

  // Unified Multi-Building Architectural Elevation & Section State (BM 0'-0" = Datum Grade)
  archLevel: "FULL",     // "FULL" | "ATTIC" | "TOP" | "L1" | "GRADE" | "B1" | "CUSTOM"
  cutZ: 32.0,            // Continuous GPU horizontal section plane in feet (-9.0 .. +32.0)
  stripSheathing: false, // Strips sloped roof shingles/metal to expose House & Barn 3D Attic Trusses!
  roofXray: false,       // Translucent roof sheathing option
  cutScope: "all",       // "all" (All Structures) | "bldg" (Selected Structure Section Box Only!)
  secMode: 0,            // 0 = Off, 1 = E-W Cross-Section (North-facing), 2 = N-S Cross-Section (West-facing)
  secVal: 620.0,         // World Y (for E-W) or World X (for N-S) section plane coordinate
  storeyPoleOpen: false, // Collapsible right-edge AIA Storey Pole ruler

  barnMode: "solid",     // "solid" | "xray" | "none"
  explodeAmt: 0.0,       // 0.0 = Assembled | 0.01..1.0 = Standards-Driven Multi-Layer & Fastener Explode!
  selectedPart: null,    // Active single exploded 3D component or fastener metadata
  hoveredPart: null,     // Hovered single exploded 3D component or fastener metadata
  isolatedPartId: null,  // Ghosts all other parts in exploded building to 11% alpha
  isolatedRelId: null,   // Related parent/panel ID kept opaque alongside isolated hardware/fastener
  highlightCat: null,    // Highlights all parts of matching category across exploded building
  detailStructKey: null, // Activates discrete building anatomy at 0% explode ("HOUSE" | "STR-02".."STR-09" | "STR-11")
  multiDetailSet: null,  // Optional Set of multiple detail buildings active at 0% explode (e.g. property-wide BOM isolate)
  multiDetailKey: "",
  autoGroundXray: false, // Auto-ghosts ground plane when inspecting/isolating subgrade footings, tanks, or pipes
  hiddenSet: new Set(),  // Hidden partIds, "FGRP:" + relPanelId, relPanelId + "::F-" + seq, "ITEM:" + id, "STRUCT:" + sk
  hiddenVersion: 0,
  manualIsoSet: null,    // Explicit user Isolate Set from Nested Object Tree or Inspector
  autoXraySet: null,     // Automatic 0%-explode X-ray reveal Set when selecting internal objects in tree
  isoCacheKey: "",
  selectedGroupNode: null,
  hoveredTreeNode: null,
  selectedTreeNodeId: null,
  activeClash: null,     // Active clash record selected from the Clashes lens
  provMode: false,       // Color-by-evidence 3D tint (verified / partial / predicted / standard)
  treeLens: "assembly",  // "assembly" | "systems" | "similar"
  treeClusterSimilar: true,
  treeSimilarScope: "all", // "all" | "bldg"
  treeFilter: "",
  explorerWidth: 420,
  equipFilter: "ALL",
  treeMode: "solid",     // "solid" | "ghost" | "off"
  gridMode: "50",        // "10" | "50" | "100" | "off"
  labelMode: "smart",    // "smart" | "sel" | "all" | "off"
  gisLens: "off",        // "off" | "topo" | "soil" | "legal" | "climate"
  terrain3D: false,      // True 3D USGS 3DEP 1m LiDAR DEM ground mesh
  aerialBase: "clean",   // "clean" (Crisp EPSG:3857 Satellite) | "gis" (County GIS Parcel Ortho)
  satOpacity: 0.92,
  layers: {
    satGround: true, xrayGround: false, fences: true, furniture: true,
    waterBlue: true, waterRed: true, septicLp: true, electrical: true,
    interiorMep: true, mepXray: false,
    contours: false, runoff: false, setbacks: false, plowMarkers: true
  },
  leftTab: null,
  inspectorOpen: false,
  inspectorTab: "specs",
  selectedId: null,
  hoveredId: null,
  measureMode: false, measurePts: [], measureHover: null
};

const glCanvas = document.getElementById("glcanvas");
const hudCanvas = document.getElementById("hudcanvas");
const gl = glCanvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: true });
const ctx = hudCanvas.getContext("2d");
const tooltip = document.getElementById("tooltip");

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  return s;
}
function createProgram(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  return p;
}

const shadowProg = createProgram(SHADOW_VS, SHADOW_FS);
const skyProg    = createProgram(SKY_VS, SKY_FS);
const triProg    = createProgram(TRI_TEX_VS, TRI_TEX_FS);
const texProg    = createProgram(GROUND_VS, GROUND_FS);
const lineProg   = createProgram(LINE_VS, LINE_FS);

const glBufs = {
  opaquePos: gl.createBuffer(), opaqueDelta: gl.createBuffer(), opaqueNorm: gl.createBuffer(), opaqueCol: gl.createBuffer(), opaqueUVM: gl.createBuffer(), opaqueCount: 0,
  transPos: gl.createBuffer(),  transDelta: gl.createBuffer(),  transNorm: gl.createBuffer(),  transCol: gl.createBuffer(),  transUVM: gl.createBuffer(),  transCount: 0,
  cadLinePos: gl.createBuffer(), cadLineDelta: gl.createBuffer(), cadLineCol: gl.createBuffer(), cadLineCount: 0,
  physLinePos: gl.createBuffer(), physLineDelta: gl.createBuffer(), physLineCol: gl.createBuffer(), physLineCount: 0,
  groundPos: gl.createBuffer(), groundUV: gl.createBuffer(), groundCount: 6,
  skyQuad: gl.createBuffer(),
  hasDelta: false
};

gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.skyQuad);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1]), gl.STATIC_DRAW);

const atlasTex = gl.createTexture();
{
  const atlasCanvas = buildProceduralAtlas();
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}

const SHADOW_RES = 2048;
let shadowFBO = null, shadowTex = null, shadowOK = false;
let shadowDirty = true, lastShadowKey = "";
let sunState = { center: [-240, 680, 0], right: [1,0,0], up: [0,1,0], fwd: [0,0,-1], halfExt: 320 };
{
  shadowFBO = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
  shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW_RES, SHADOW_RES, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHADOW_RES, SHADOW_RES);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  shadowOK = (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
}

gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundPos);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
  -1460, -20, -0.09,   60, -20, -0.09,   60, 1680, -0.09,
  -1460, -20, -0.09,   60, 1680, -0.09, -1460, 1680, -0.09
]), gl.STATIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundUV);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,1, 1,1, 1,0, 0,1, 1,0, 0,0]), gl.STATIC_DRAW);

let groundGisTex = null, groundCleanTex = null, groundTexReady = false;
const fallbackGroundTex = gl.createTexture();
{
  gl.bindTexture(gl.TEXTURE_2D, fallbackGroundTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([88, 116, 68, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}
function loadBaseOrthoTexture(b64Str, assignCb) {
  if (!b64Str || b64Str.length < 100) return;
  const img = new Image();
  img.onload = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    assignCb(t);
    groundTexReady = !!(groundCleanTex || groundGisTex);
    sceneDirty = true;
    requestRender();
  };
  img.src = "data:image/jpeg;base64," + b64Str;
}
loadBaseOrthoTexture(GROUND_JPG_B64, t => { groundGisTex = t; });
if (typeof CLEAN_SAT_JPG_B64 !== "undefined") loadBaseOrthoTexture(CLEAN_SAT_JPG_B64, t => { groundCleanTex = t; });

let sceneDirty = true;
let pickBoxes = [];
let partPickBoxes = [];
let fastenerData = new Float32Array(0);
let fastenerGroups = [];
let hudLabels = [];
let labelRects = [];
let lensPinRects = [];
let customPinRects = [];
let vertexHandleRects = [];
let cam = {};

// O(1) Part Lookup Maps & Chunked Spatial Fastener Raycast Index
let builtExplodeCacheKey = "";
let partBoxesById = new Map();
let partCatCounts = new Map();
let fastCatCounts = new Map();
let partChildCounts = new Map();
const FAST_CHUNK_SIZE = 64;
let fastChunkSpheres = new Float32Array(0); // [cx, cy, cz, rPad] per 64 fasteners
let fastChunkCount = 0;
let fastPositionsDirty = true;
let fastChunksDirty = true;
let _deferredInspSync = false;

function finalizeScenePickIndices(expCacheKey, explodeAmt) {
  builtExplodeCacheKey = expCacheKey || "";
  partBoxesById = new Map();
  const catSets = new Map();
  const childSets = new Map();
  for (let i = 0, n = partPickBoxes.length; i < n; i++) {
    const b = partPickBoxes[i];
    const m = b.meta;
    if (!m) continue;
    const pid = m.partId;
    if (pid) {
      let arr = partBoxesById.get(pid);
      if (!arr) { arr = []; partBoxesById.set(pid, arr); }
      arr.push(b);
      if (m.cat) {
        let cs = catSets.get(m.cat);
        if (!cs) { cs = new Set(); catSets.set(m.cat, cs); }
        cs.add(pid);
      }
      if (m.relId) {
        let ch = childSets.get(m.relId);
        if (!ch) { ch = new Set(); childSets.set(m.relId, ch); }
        ch.add(pid);
      }
    }
  }
  partCatCounts = new Map();
  catSets.forEach((set, cat) => partCatCounts.set(cat, set.size));
  partChildCounts = new Map();
  childSets.forEach((set, relId) => partChildCounts.set(relId, set.size));

  fastCatCounts = new Map();
  const fCount = typeof MESH_ARENA !== "undefined" ? MESH_ARENA.fast.count : (fastenerData.length >> 3);
  for (let k = 0; k < fCount; k++) {
    const grp = fastenerGroups[fastenerData[k * 8 + 6]];
    if (!grp) continue;
    if (grp.cat) fastCatCounts.set(grp.cat, (fastCatCounts.get(grp.cat) || 0) + 1);
    if (grp.relPanelId) partChildCounts.set(grp.relPanelId, (partChildCounts.get(grp.relPanelId) || 0) + 1);
  }

  if (builtExplodeCacheKey) {
    applyExplodeAmtToPickData(explodeAmt);
  } else {
    fastPositionsDirty = false;
    fastChunksDirty = true;
  }
}

function applyExplodeAmtToPickData(t) {
  for (let i = 0, n = partPickBoxes.length; i < n; i++) {
    const b = partPickBoxes[i];
    if (b.dcx === 0 && b.dcy === 0 && b.dcz === 0 && b.dhu === 0 && b.dhv === 0 && b.dhw === 0) continue;
    b.cx = b.cxBase + b.dcx * t;
    b.cy = b.cyBase + b.dcy * t;
    b.cz = b.czBase + b.dcz * t;
    const hu = Math.max(0.04, b.huBase + b.dhu * t);
    const hv = Math.max(0.04, b.hvBase + b.dhv * t);
    const hw = Math.max(0.04, b.hwBase + b.dhw * t);
    b.hu = hu; b.hv = hv; b.hw = hw;
    b.visHu = Math.max(0.02, b.visHuBase + b.dvisHu * t);
    b.visHv = Math.max(0.02, b.visHvBase + b.dvisHv * t);
    b.visHw = Math.max(0.02, b.visHwBase + b.dvisHw * t);
    const r2 = hu*hu + hv*hv + hw*hw;
    b.boundR2 = r2;
    b.boundR = Math.sqrt(r2);
  }
  for (let i = 0, n = hudLabels.length; i < n; i++) {
    const lb = hudLabels[i];
    if (lb.xBase !== undefined) {
      lb.x = lb.xBase + lb.dx * t;
      lb.y = lb.yBase + lb.dy * t;
      lb.z = lb.zBase + lb.dz * t;
    }
  }
  // Keep any selected/hovered part coordinates live during 120 FPS GPU slider drag!
  const syncLivePart = (p) => {
    if (!p) return;
    if (p.isFastener && p.fastIdx !== undefined && typeof MESH_ARENA !== "undefined") {
      const f = MESH_ARENA.fast, i3 = p.fastIdx * 3;
      if (p.fastIdx < f.count) {
        p.cx = f.origin[i3]   + f.delta[i3]   * t;
        p.cy = f.origin[i3+1] + f.delta[i3+1] * t;
        p.cz = f.origin[i3+2] + f.delta[i3+2] * t;
      }
    } else if (p.partId) {
      const arr = partBoxesById.get(p.partId);
      if (arr && arr.length > 0) {
        p.cx = arr[0].cx; p.cy = arr[0].cy; p.cz = arr[0].cz;
      }
    }
  };
  syncLivePart(state.selectedPart);
  syncLivePart(state.hoveredPart);
  fastPositionsDirty = true;
  fastChunksDirty = true;
}

function ensureFastenerSpatialIndex() {
  if (typeof MESH_ARENA === "undefined") return;
  const f = MESH_ARENA.fast;
  const n = f.count;
  if (n === 0) { fastChunkCount = 0; return; }
  if (fastPositionsDirty) {
    const t = glBufs.hasDelta ? (state.explodeAmt || 0.0) : 0.0;
    const d = f.data, o = f.origin, dl = f.delta;
    for (let k = 0; k < n; k++) {
      const i8 = k * 8, i3 = k * 3;
      d[i8]   = o[i3]   + dl[i3]   * t;
      d[i8+1] = o[i3+1] + dl[i3+1] * t;
      d[i8+2] = o[i3+2] + dl[i3+2] * t;
    }
    fastPositionsDirty = false;
  }
  if (fastChunksDirty) {
    const nChunks = Math.ceil(n / FAST_CHUNK_SIZE);
    if (fastChunkSpheres.length < nChunks * 4) {
      fastChunkSpheres = new Float32Array(nChunks * 4 * 2);
    }
    const d = f.data, cs = fastChunkSpheres;
    for (let c = 0; c < nChunks; c++) {
      const k0 = c * FAST_CHUNK_SIZE, k1 = Math.min(n, k0 + FAST_CHUNK_SIZE), cnt = k1 - k0;
      let sx = 0, sy = 0, sz = 0;
      for (let k = k0; k < k1; k++) {
        const i8 = k * 8;
        sx += d[i8]; sy += d[i8+1]; sz += d[i8+2];
      }
      const cx = sx / cnt, cy = sy / cnt, cz = sz / cnt;
      let maxD2 = 0;
      for (let k = k0; k < k1; k++) {
        const i8 = k * 8;
        const dx = d[i8] - cx, dy = d[i8+1] - cy, dz = d[i8+2] - cz;
        const dist2 = dx*dx + dy*dy + dz*dz;
        if (dist2 > maxD2) maxD2 = dist2;
      }
      const o4 = c * 4;
      cs[o4] = cx; cs[o4+1] = cy; cs[o4+2] = cz;
      cs[o4+3] = Math.sqrt(maxD2) + 0.48; // +0.48' covers max ray pick tolerance + shank
    }
    fastChunkCount = nChunks;
    fastChunksDirty = false;
  }
}

// ============================================================================
// Active Section-Box, Structure Anatomy & Visibility/Isolation Helpers
// ============================================================================
const DETAIL_CAPABLE_STRUCTS = new Set(["HOUSE", "STR-02", "STR-03", "STR-04", "STR-05", "STR-06", "STR-07", "STR-08", "STR-09", "STR-11"]);
const EXTERIOR_SKIN_CATS = new Set(["ROOF_PANEL", "SHINGLE", "STARTER_SHINGLE", "RIDGE_CAP", "WALL_PANEL", "GABLE_PANEL", "SCREEN_PANEL", "TRIM", "WINDOW", "DOOR"]);

function structKeyForParentId(parentId) {
  if (!parentId) return null;
  if (parentId === "HOUSE" || parentId.startsWith("RM-")) return "HOUSE";
  if (DETAIL_CAPABLE_STRUCTS.has(parentId)) return parentId;
  return null;
}

function isConcealedBuildingPart(part) {
  if (!part) return false;
  const sk = structKeyForParentId(part.parentId);
  if (!sk) return false;
  if (part.isFastener) return true;
  const pid = part.partId || "";
  if (/::APRON-|::WALK-|::FRONT-MULCH|::SHRUB-|::POLE-MTR02|::XFMR-MTR02|::SPAN-/.test(pid)) return false;
  if (/MTR-01|MTR-02|EXT-LIGHT|BIBB-|RV-PEDESTAL|SAT-DISH/.test(pid)) return false;
  if (EXTERIOR_SKIN_CATS.has(part.cat)) return false;
  return true;
}

function getActiveIsoSet() {
  if (state.manualIsoSet && state.manualIsoSet.size > 0) return state.manualIsoSet;
  if (state.explodeAmt <= 0.005 && state.autoXraySet && state.autoXraySet.size > 0) return state.autoXraySet;
  return null;
}

function isPartInIsoSet(isoSet, partId, relId, parentId, cat) {
  if (!isoSet) return true;
  if (partId && isoSet.has(partId)) return true;
  if (relId && isoSet.has(relId)) return true;
  if (cat && isoSet.has("CAT:" + cat)) return true;
  if (parentId) {
    if (isoSet.has("ITEM:" + parentId) || isoSet.has("STRUCT:" + parentId)) return true;
    if (parentId.startsWith("RM-") && isoSet.has("STRUCT:HOUSE")) return true;
  }
  return false;
}

function isFastenerInIsoSet(isoSet, fPartId, relPanelId, parentId, cat) {
  if (!isoSet) return true;
  if (fPartId && isoSet.has(fPartId)) return true;
  if (relPanelId && (isoSet.has(relPanelId) || isoSet.has("FGRP:" + relPanelId))) return true;
  if (cat && isoSet.has("CAT:" + cat)) return true;
  if (parentId) {
    if (isoSet.has("ITEM:" + parentId) || isoSet.has("STRUCT:" + parentId)) return true;
    if (parentId.startsWith("RM-") && isoSet.has("STRUCT:HOUSE")) return true;
  }
  return false;
}

function buildSceneIsoOpts(detailTarget) {
  const isoSet = getActiveIsoSet();
  let hs = (state.hiddenSet && state.hiddenSet.size > 0) ? state.hiddenSet : null;
  if (typeof SCEN_STATE !== "undefined" && SCEN_STATE.activeId !== AS_BUILT_SCENARIO_ID && SCEN_STATE.viewMode !== "as-built") {
    const sc = getActiveScenario();
    if (sc && sc.demolishedIds && sc.demolishedIds.length) {
      const merged = hs ? new Set(hs) : new Set();
      sc.demolishedIds.forEach(d => merged.add(d));
      hs = merged;
    }
  }
  if (!detailTarget && !state.multiDetailSet && !hs && !isoSet && !state.isolatedPartId && !state.highlightCat) return null;
  let hasIndFastHide = false, hasIndFastIso = false;
  if (hs) {
    for (const id of hs) { if (id.indexOf("::F-") !== -1) { hasIndFastHide = true; break; } }
  }
  if (isoSet) {
    for (const id of isoSet) { if (id.indexOf("::F-") !== -1) { hasIndFastIso = true; break; } }
  }
  return {
    isoPartId: isoSet ? null : state.isolatedPartId,
    isoRelId: state.isolatedRelId,
    hlCat: isoSet ? null : state.highlightCat,
    hiddenSet: hs,
    isoSet,
    hasIndFastHide,
    hasIndFastIso,
    isoGhostAlpha: (state.manualIsoSet && state.manualIsoSet.size > 0) ? 0.10 : 0.14
  };
}

let _isoKeySeq = 0;
function syncVisAndDetailTargets(skipTreeRender = false) {
  const needed = new Set();
  const cat = (typeof _propCatalog !== "undefined") ? _propCatalog : null;
  const addStructFromId = (id, forHide) => {
    if (!id) return;
    if (id.startsWith("STRUCT:")) return; // Whole-structure hide/iso works on assembled shell too
    if (id.startsWith("ITEM:")) {
      const itemId = id.slice(5);
      if (itemId.startsWith("RM-")) needed.add("HOUSE");
      return;
    }
    if (id.startsWith("FGRP:")) {
      const rp = id.slice(5);
      const pm = cat && cat.partsMap.get(rp);
      const sk = pm ? structKeyForParentId(pm.parentId) : structKeyForParentId(rp.split("::")[0]);
      if (sk) needed.add(sk);
      return;
    }
    const basePid = id.indexOf("::F-") !== -1 ? id.slice(0, id.indexOf("::F-")) : id;
    const pm = cat && cat.partsMap.get(basePid);
    if (pm) {
      const sk = structKeyForParentId(pm.parentId);
      if (sk) {
        if (!forHide || !String(pm.cat || "").startsWith("MEP_")) needed.add(sk);
      }
      return;
    }
    const prefix = basePid.split("::")[0];
    const sk = structKeyForParentId(prefix);
    if (sk) needed.add(sk);
  };

  if (state.hiddenSet && state.hiddenSet.size > 0) {
    state.hiddenSet.forEach(id => addStructFromId(id, true));
  }
  const isoSet = getActiveIsoSet();
  if (isoSet && isoSet.size > 0) {
    isoSet.forEach(id => addStructFromId(id, false));
  }

  let primarySk = null;
  const selSk = getSelectedStructKey();
  if (selSk && needed.has(selSk)) primarySk = selSk;
  else if (needed.size > 0) primarySk = needed.values().next().value;
  // Color-by-evidence: itemize the selected building at 0% explode so its framing/MEP can be tinted individually
  if (!primarySk && state.provMode && state.explodeAmt <= 0.005 && selSk) primarySk = selSk;

  const multiSet = needed.size > 1 ? needed : null;
  const multiKey = multiSet ? Array.from(multiSet).sort().join(",") : "";

  let wantGroundXray = false;
  if (state.selectedPart && state.selectedPart.cz !== undefined && state.selectedPart.cz < -0.18) {
    wantGroundXray = true;
  } else if (state.selectedGroupNode && state.selectedGroupNode.cz !== undefined && state.selectedGroupNode.cz < -0.18) {
    wantGroundXray = true;
  } else if (state.manualIsoSet && state.manualIsoSet.size > 0 && cat) {
    let subCnt = 0, totCnt = 0;
    state.manualIsoSet.forEach(id => {
      const pm = cat.partsMap.get(id);
      if (pm) { totCnt++; if (pm.cz < -0.18) subCnt++; }
    });
    if (totCnt > 0 && subCnt === totCnt) wantGroundXray = true;
  }

  state.detailStructKey = primarySk;
  state.multiDetailSet = multiSet;
  state.multiDetailKey = multiKey;
  state.autoGroundXray = wantGroundXray;
  state.hiddenVersion++;
  state.isoCacheKey = isoSet ? ("iso_" + (++_isoKeySeq)) : "";
  sceneDirty = true;
  shadowDirty = true;

  const rstBtn = document.getElementById("tree-reset-vis");
  if (rstBtn) {
    const hasVisMod = (state.hiddenSet && state.hiddenSet.size > 0) || (state.manualIsoSet && state.manualIsoSet.size > 0) || (state.autoXraySet && state.autoXraySet.size > 0) || !!state.isolatedPartId || !!state.highlightCat;
    rstBtn.style.display = hasVisMod ? "inline-flex" : "none";
  }
  if (!skipTreeRender && typeof refreshObjectTreeRowsOnly === "function" && state.leftTab === "explorer") {
    refreshObjectTreeRowsOnly();
  }
  requestRender();
}

function getSelectedStructKey() {
  if (!state.selectedId) return null;
  if (state.selectedId.startsWith("RM-")) return "HOUSE";
  if (STRUCT_BOUNDS[state.selectedId] && state.selectedId !== "STR-10") return state.selectedId;
  return null;
}

// Resolve which building explodes when state.explodeAmt > 0 (selected building, or nearest structure to camera target)
function getExplodeTargetKey() {
  const sk = getSelectedStructKey();
  if (sk) return sk;
  let bestK = "STR-07", bestD = Infinity;
  Object.entries(STRUCT_BOUNDS).forEach(([k, b]) => {
    if (k === "STR-10") return;
    const cx = 0.5 * (b[0] + b[1]), cy = 0.5 * (b[2] + b[3]);
    const d = Math.hypot(cx - state.target.x, cy - state.target.y);
    if (d < bestD) { bestD = d; bestK = k; }
  });
  return bestK;
}

function getActiveCutBox() {
  if (state.cutScope === "bldg") {
    const sk = getSelectedStructKey();
    if (sk && STRUCT_BOUNDS[sk]) return STRUCT_BOUNDS[sk];
  }
  return [-5000.0, 5000.0, -5000.0, 5000.0];
}

function isWorldPtClipped(x, y, z) {
  const cb = getActiveCutBox();
  if (x < cb[0] || x > cb[1] || y < cb[2] || y > cb[3]) return false;
  const effCutZ = state.cutZ >= 29.0 ? 999.0 : state.cutZ;
  if (z > effCutZ) return true;
  if (state.secMode === 1 && y < state.secVal) return true;
  if (state.secMode === 2 && x > state.secVal) return true;
  return false;
}

function bindSectionUniforms(prog) {
  const cb = getActiveCutBox();
  const effCutZ = state.cutZ >= 29.0 ? 999.0 : state.cutZ;
  const uCutZ = gl.getUniformLocation(prog, "uCutZ");
  if (uCutZ !== null) gl.uniform1f(uCutZ, effCutZ);
  const uCutBox = gl.getUniformLocation(prog, "uCutBox");
  if (uCutBox !== null) gl.uniform4f(uCutBox, cb[0], cb[1], cb[2], cb[3]);
  const uSecMode = gl.getUniformLocation(prog, "uSecMode");
  if (uSecMode !== null) gl.uniform1f(uSecMode, state.secMode);
  const uSecVal = gl.getUniformLocation(prog, "uSecVal");
  if (uSecVal !== null) gl.uniform1f(uSecVal, state.secVal);
}

// ============================================================================
// Camera Math (Orbit, First-Person Walk, Plan & True Orthographic Elevations)
// ============================================================================
let flight = null;
function startFlight(goal, durationMs = 420) {
  if (state.navMode === "walk" && !goal.keepWalk) setNavMode("orbit", true);
  let dAz = ((goal.az !== undefined ? goal.az : state.az) - state.az);
  while (dAz > Math.PI) dAz -= Math.PI * 2;
  while (dAz < -Math.PI) dAz += Math.PI * 2;
  flight = {
    t0: performance.now(), dur: durationMs,
    sT: { ...state.target }, eT: goal.target || { ...state.target },
    sAz: state.az, eAz: state.az + dAz,
    sEl: state.el, eEl: goal.el !== undefined ? goal.el : state.el,
    sD: state.dist, eD: goal.dist !== undefined ? goal.dist : state.dist,
    ortho: goal.ortho !== undefined ? goal.ortho : false
  };
  state.ortho = flight.ortho;
  requestRender();
}

function stepFlight(now) {
  if (!flight) return false;
  const u = Math.min(1, (now - flight.t0) / flight.dur);
  const k = u < 0.5 ? 4*u*u*u : 1 - Math.pow(-2*u + 2, 3) / 2;
  state.target.x = flight.sT.x + (flight.eT.x - flight.sT.x) * k;
  state.target.y = flight.sT.y + (flight.eT.y - flight.sT.y) * k;
  state.target.z = flight.sT.z + (flight.eT.z - flight.sT.z) * k;
  state.az = flight.sAz + (flight.eAz - flight.sAz) * k;
  state.el = flight.sEl + (flight.eEl - flight.sEl) * k;
  state.dist = flight.sD + (flight.eD - flight.sD) * k;
  if (u >= 1) flight = null;
  return true;
}

function computeCamera(W, H) {
  if (state.navMode === "walk") {
    const { x: cx, y: cy, z: cz, yaw, pitch } = state.eye;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fx = -Math.sin(yaw) * cp, fy = Math.cos(yaw) * cp, fz = sp;
    let rx = fy, ry = -fx, rz = 0;
    const rl = Math.hypot(rx, ry) || 1; rx/=rl; ry/=rl;
    const ux = ry*fz - rz*fy, uy = rz*fx - rx*fz, uz = rx*fy - ry*fx;
    const focal = Math.min(W, H) * 0.78;
    cam = { cx, cy, cz, fx, fy, fz, rx, ry, rz, ux, uy, uz, W, H, focal, ortho: false, orthoScale: 1, headingRad: yaw };
    return;
  }
  const { az, el, dist, target, ortho } = state;
  const ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
  const cx = target.x + dist * ce * sa;
  const cy = target.y - dist * ce * ca;
  const cz = target.z + dist * se;
  let fx = target.x - cx, fy = target.y - cy, fz = target.z - cz;
  const fl = Math.hypot(fx, fy, fz) || 1; fx/=fl; fy/=fl; fz/=fl;
  let rx = ca, ry = sa, rz = 0;
  const ux = ry*fz - rz*fy, uy = rz*fx - rx*fz, uz = rx*fy - ry*fx;
  const focal = Math.min(W, H) * 0.92;
  const orthoScale = (Math.min(W, H) * 0.88) / dist;
  cam = { cx, cy, cz, fx, fy, fz, rx, ry, rz, ux, uy, uz, W, H, focal, ortho, orthoScale, headingRad: az };
}

function projectPt2D(x, y, z) {
  const dx = x - cam.cx, dy = y - cam.cy, dz = z - cam.cz;
  const vx = dx*cam.rx + dy*cam.ry + dz*cam.rz;
  const vy = dx*cam.ux + dy*cam.uy + dz*cam.uz;
  const vz = dx*cam.fx + dy*cam.fy + dz*cam.fz;
  if (!cam.ortho && vz < 0.08) return null;
  const s = cam.ortho ? cam.orthoScale : (cam.focal / vz);
  return { x: cam.W * 0.5 + vx * s, y: cam.H * 0.5 - vy * s, vz };
}

function screenRay(sx, sy) {
  const nx = sx - cam.W * 0.5, ny = cam.H * 0.5 - sy;
  if (cam.ortho) {
    const vx = nx / cam.orthoScale, vy = ny / cam.orthoScale;
    return { ox: cam.cx + vx*cam.rx + vy*cam.ux, oy: cam.cy + vx*cam.ry + vy*cam.uy, oz: cam.cz + vx*cam.rz + vy*cam.uz, dx: cam.fx, dy: cam.fy, dz: cam.fz };
  }
  let dx = nx*cam.rx + ny*cam.ux + cam.focal*cam.fx;
  let dy = nx*cam.ry + ny*cam.uy + cam.focal*cam.fy;
  let dz = nx*cam.rz + ny*cam.uz + cam.focal*cam.fz;
  const l = Math.hypot(dx, dy, dz) || 1;
  return { ox: cam.cx, oy: cam.cy, oz: cam.cz, dx: dx/l, dy: dy/l, dz: dz/l };
}

function screenToGround(sx, sy) {
  const r = screenRay(sx, sy);
  if (Math.abs(r.dz) < 1e-5) return null;
  // Hit Basement T.O.S. (-8'-0") when hovering inside open House basement cut, else Grade 0'-0"!
  if (state.cutZ < 0.55) {
    const tb = (-8.0 - r.oz) / r.dz;
    if (tb > 0 || cam.ortho) {
      const bx = r.ox + tb*r.dx, by = r.oy + tb*r.dy;
      if (bx >= -182.8 && bx <= -158.0 && by >= 597.5 && by <= 642.5) return { x: bx, y: by, z: -8.0 };
    }
  }
  const planeZ = 0.0;
  const t = (planeZ - r.oz) / r.dz;
  return (t < 0 && !cam.ortho) ? null : { x: r.ox + t*r.dx, y: r.oy + t*r.dy, z: planeZ };
}

function rayObbIntersect(r, b, zTopClamp) {
  const z1Eff = Math.min(b.z1, zTopClamp);
  if (z1Eff <= b.z0 + 0.01) return null;
  const co = Math.cos(-b.rad), si = Math.sin(-b.rad);
  const rx = r.ox - b.cx, ry = r.oy - b.cy;
  const lox = rx*co - ry*si, loy = rx*si + ry*co;
  const ldx = r.dx*co - r.dy*si, ldy = r.dx*si + r.dy*co;
  const invX = 1 / (ldx || 1e-9), invY = 1 / (ldy || 1e-9), invZ = 1 / (r.dz || 1e-9);
  let t1 = (-b.hx - lox)*invX, t2 = (b.hx - lox)*invX;
  let tmin = Math.min(t1, t2), tmax = Math.max(t1, t2);
  let ty1 = (-b.hy - loy)*invY, ty2 = (b.hy - loy)*invY;
  tmin = Math.max(tmin, Math.min(ty1, ty2)); tmax = Math.min(tmax, Math.max(ty1, ty2));
  let tz1 = (b.z0 - r.oz)*invZ, tz2 = (z1Eff - r.oz)*invZ;
  tmin = Math.max(tmin, Math.min(tz1, tz2)); tmax = Math.min(tmax, Math.max(tz1, tz2));
  if (tmax < Math.max(0, tmin)) return null;
  const hitT = tmin > 0 ? tmin : tmax;
  return { t: hitT, x: r.ox + hitT*r.dx, y: r.oy + hitT*r.dy, z: r.oz + hitT*r.dz };
}

function rayPartObbIntersect(r, b) {
  const rx = r.ox - b.cx, ry = r.oy - b.cy, rz = r.oz - b.cz;
  // Fast 6-multiply bounding-sphere rejection (skips >99% of OBBs before slab divisions!)
  const tc = -(rx*r.dx + ry*r.dy + rz*r.dz);
  if (!cam.ortho && tc + b.boundR < 0.05) return null;
  if (rx*rx + ry*ry + rz*rz - tc*tc > b.boundR2 + 1e-3) return null;

  const lou = rx*b.ux + ry*b.uy + rz*b.uz;
  const lov = rx*b.vx + ry*b.vy + rz*b.vz;
  const low = rx*b.wx + ry*b.wy + rz*b.wz;
  const ldu = r.dx*b.ux + r.dy*b.uy + r.dz*b.uz;
  const ldv = r.dx*b.vx + r.dy*b.vy + r.dz*b.vz;
  const ldw = r.dx*b.wx + r.dy*b.wy + r.dz*b.wz;

  let tmin = -Infinity, tmax = Infinity;
  if (Math.abs(ldu) < 1e-8) { if (Math.abs(lou) > b.hu) return null; }
  else {
    const t1 = (-b.hu - lou) / ldu, t2 = (b.hu - lou) / ldu;
    if (t1 < t2) { if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; }
    else         { if (t2 > tmin) tmin = t2; if (t1 < tmax) tmax = t1; }
    if (tmin > tmax) return null;
  }
  if (Math.abs(ldv) < 1e-8) { if (Math.abs(lov) > b.hv) return null; }
  else {
    const t1 = (-b.hv - lov) / ldv, t2 = (b.hv - lov) / ldv;
    if (t1 < t2) { if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; }
    else         { if (t2 > tmin) tmin = t2; if (t1 < tmax) tmax = t1; }
    if (tmin > tmax) return null;
  }
  if (Math.abs(ldw) < 1e-8) { if (Math.abs(low) > b.hw) return null; }
  else {
    const t1 = (-b.hw - low) / ldw, t2 = (b.hw - low) / ldw;
    if (t1 < t2) { if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; }
    else         { if (t2 > tmin) tmin = t2; if (t1 < tmax) tmax = t1; }
    if (tmin > tmax) return null;
  }
  if (!cam.ortho && tmax < 0.05) return null;
  const hitT = (!cam.ortho && tmin <= 0.05) ? tmax : tmin;
  return { t: hitT, x: r.ox + hitT*r.dx, y: r.oy + hitT*r.dy, z: r.oz + hitT*r.dz };
}

function pickExplodedPartOrFastener(r, assembledMode = false) {
  const isoId = state.isolatedPartId, isoRel = state.isolatedRelId;
  const manualIso = (state.manualIsoSet && state.manualIsoSet.size > 0) ? state.manualIsoSet : null;
  const autoXray = (!manualIso && state.explodeAmt <= 0.005 && state.autoXraySet && state.autoXraySet.size > 0) ? state.autoXraySet : null;
  const passesIso = (partId, relId) => {
    if (!isoId) return true;
    return partId === isoId || (relId && relId === isoId) || (isoRel && partId === isoRel);
  };

  let bestSolidB = null, bestSolidHit = null, bestSolidScore = Infinity, bestSolidT = Infinity;
  let bestGhostB = null, bestGhostHit = null, bestGhostScore = Infinity;

  const mepExposedBase = state.layers.mepXray || isoId || manualIso || autoXray || state.highlightCat || state.roofXray || state.stripSheathing || state.cutZ < 24.5 || state.secMode > 0 || state.navMode === "walk" || state.dist < 78;
  const treeOpen = state.leftTab === "explorer";

  for (let i = 0, n = partPickBoxes.length; i < n; i++) {
    const b = partPickBoxes[i];
    const m = b.meta;
    if (isoId && !passesIso(m.partId, m.relId)) continue;
    if (manualIso && !isPartInIsoSet(manualIso, m.partId, m.relId, m.parentId, m.cat)) continue;

    if (assembledMode && !String(m.partId || "").startsWith("SCEN::")) {
      const cat = m.cat || "";
      const isMep = cat.startsWith("MEP_") || cat === "MEP";
      if (isMep && !mepExposedBase) {
        const isHousePart = (m.parentId || "").startsWith("RM-");
        if (isHousePart || state.barnMode === "solid") {
          const pid = m.partId || "";
          if (!/MTR-|EXT-|ROOF-|EXH-FAN|RV-PEDESTAL|BIBB-|SAT-DISH/.test(pid)) continue;
        }
      } else if (!isMep) {
        // Exterior site, fence, gate, sport court, driveway, culvert, utility, and visible house interior parts
        if (!treeOpen && state.dist > 175 && (cat === "TREE_PINE" || cat === "TREE_DECID" || cat === "INT_WALL" || cat === "FINISH_FLOOR" || cat === "CEIL_LINER")) {
          continue;
        }
        if ((m.parentId || "").startsWith("RM-") && state.cutZ >= 24.5 && !state.roofXray && !state.stripSheathing && state.secMode === 0 && state.navMode !== "walk" && !state.layers.mepXray) {
          if (cat === "INT_WALL" || cat === "FINISH_FLOOR" || cat === "CEIL_LINER" || cat === "CABINET" || cat === "APPLIANCE" || cat === "FURNITURE" || cat === "STAIR") {
            const pid = m.partId || "";
            if (!/PATIO|BBQ|FRONT-MULCH|SHRUB/.test(pid)) continue;
          }
        }
      }
    }
    const hit = rayPartObbIntersect(r, b);
    if (!hit || isWorldPtClipped(hit.x, hit.y, hit.z)) continue;
    if (assembledMode && !state.layers.mepXray && !isoId && !manualIso && !autoXray && !state.highlightCat && !state.autoGroundXray) {
      const walkBelow = (state.navMode === "walk" && cam.cz < 0.65);
      if (hit.z < -0.20 && !state.layers.xrayGround && state.cutZ >= 0.55 && !walkBelow) continue;
      if (hit.z < 0.25 && (m.parentId || "").startsWith("RM-LL") && state.cutZ >= 0.65 && !walkBelow) continue;
    }
    const score = hit.t - (b.prio - 8) * 0.14;
    let isSolid = !state.highlightCat || m.cat === state.highlightCat;
    if (autoXray) {
      // When surrounding shell is ghosted in 0%-explode X-ray, let clicks pass right through ghosted skin panels onto internal framing/MEP!
      const inXrayTarget = isPartInIsoSet(autoXray, m.partId, m.relId, m.parentId, m.cat);
      if (!inXrayTarget && (EXTERIOR_SKIN_CATS.has(m.cat) || m.cat === "OSB_SHEET" || m.cat === "UNDERLAYMENT" || m.cat === "CEIL_LINER" || m.cat === "LINER_PANEL" || m.cat === "VAPOR_INSUL")) {
        isSolid = false;
      }
    }
    if (isSolid) {
      if (hit.t < bestSolidT) bestSolidT = hit.t;
      if (score < bestSolidScore) { bestSolidScore = score; bestSolidB = b; bestSolidHit = hit; }
    } else if (score < bestGhostScore) {
      bestGhostScore = score; bestGhostB = b; bestGhostHit = hit;
    }
  }

  // Spatial-Chunked Individual Screw & Nail Raycast (Zero String Allocations Until Hit!)
  let bestFastMeta = null, bestFastPt = null, bestFastRank = Infinity;
  if (!assembledMode && fastenerData.length > 0) {
    ensureFastenerSpatialIndex();
    const totalFast = fastenerData.length >> 3;
    const hlCat = state.highlightCat;
    const hlIsFast = hlCat === "SCREW_10" || hlCat === "ROOF_NAIL" || hlCat === "NAIL_8D";
    for (let ch = 0; ch < fastChunkCount; ch++) {
      const o4 = ch * 4;
      const ccx = fastChunkSpheres[o4], ccy = fastChunkSpheres[o4+1], ccz = fastChunkSpheres[o4+2], rPad = fastChunkSpheres[o4+3];
      const cvx = ccx - r.ox, cvy = ccy - r.oy, cvz = ccz - r.oz;
      const ctc = cvx*r.dx + cvy*r.dy + cvz*r.dz;
      if (!cam.ortho && ctc + rPad < 0.05) continue;
      if (!hlIsFast && ctc - rPad > bestSolidT + 0.38) continue;
      if (cvx*cvx + cvy*cvy + cvz*cvz - ctc*ctc > rPad * rPad) continue;

      const k0 = ch * FAST_CHUNK_SIZE, k1 = Math.min(totalFast, k0 + FAST_CHUNK_SIZE);
      for (let k = k0; k < k1; k++) {
        const i = k * 8;
        const hx = fastenerData[i], hy = fastenerData[i+1], hz = fastenerData[i+2];
        const vx = hx - r.ox, vy = hy - r.oy, vz = hz - r.oz;
        const t = vx*r.dx + vy*r.dy + vz*r.dz;
        if (!cam.ortho && t <= 0.05) continue;
        const grpIdx = fastenerData[i+6];
        const grp = fastenerGroups[grpIdx];
        if (!grp) continue;
        const fHighlighted = hlCat && hlCat === grp.cat;
        if (!fHighlighted && t > bestSolidT + 0.38) continue;

        const tol = Math.max(0.055, Math.min(0.32, cam.ortho ? (7.5 / cam.orthoScale) : ((7.5 * t) / (cam.focal || 650))));
        const dHead2 = Math.max(0, vx*vx + vy*vy + vz*vz - t*t);
        const nx = fastenerData[i+3], ny = fastenerData[i+4], nz = fastenerData[i+5];
        const mx = vx - nx*0.06, my = vy - ny*0.06, mz = vz - nz*0.06;
        const tm = mx*r.dx + my*r.dy + mz*r.dz;
        const dMid2 = Math.max(0, mx*mx + my*my + mz*mz - tm*tm);
        const d2 = dHead2 < dMid2 ? dHead2 : dMid2;
        if (d2 <= tol * tol && !isWorldPtClipped(hx, hy, hz)) {
          const seqIdx = fastenerData[i+7];
          const fPartId = `${grp.relPanelId}::F-${seqIdx}`;
          if (isoId && !passesIso(fPartId, grp.relPanelId)) continue;
          if (manualIso && !isFastenerInIsoSet(manualIso, fPartId, grp.relPanelId, grp.parentId, grp.cat)) continue;
          if (autoXray && !isFastenerInIsoSet(autoXray, fPartId, grp.relPanelId, grp.parentId, grp.cat)) continue;
          const rank = (d2 / (tol * tol)) + t * 0.015 - (fHighlighted ? 100.0 : 0.0);
          if (rank < bestFastRank) {
            bestFastRank = rank;
            bestFastPt = { t, x: hx, y: hy, z: hz };
            bestFastMeta = {
              partId: fPartId, parentId: grp.parentId, relId: grp.relPanelId, cat: grp.cat,
              name: `${grp.labelPrefix} #${seqIdx}`,
              code: grp.cat === "SCREW_10"
                ? "NFBA / MBMA Fastener Standard · #10-14 × 1-1/2\" EPDM Self-Drilling Screw"
                : (grp.cat === "ROOF_NAIL"
                  ? "IRC R905.2.5 / R905.2.6 · 11-Ga (0.120\") × 1-1/4\" Hot-Dip Galvanized 3/8\"-Head Roofing Nail"
                  : "IRC Table R602.3(1) · 8d (0.131\" × 2-1/2\") Structural Ring-Shank Nail"),
              dims: grp.dims, mat: grp.mat, fasteners: grp.attach,
              cx: hx, cy: hy, cz: hz, nx, ny, nz, fastIdx: k, isFastener: true
            };
          }
        }
      }
    }
  }

  if (bestFastMeta) {
    return { id: bestFastMeta.parentId, part: bestFastMeta, pt: bestFastPt };
  }
  const chosenB = bestSolidB || bestGhostB;
  const chosenHit = bestSolidHit || bestGhostHit;
  if (chosenB) {
    const pObj = Object.assign({}, chosenB.meta, { cx: chosenB.cx, cy: chosenB.cy, cz: chosenB.cz });
    return { id: chosenB.meta.parentId, part: pObj, pt: chosenHit };
  }
  return null;
}

function pickAt(sx, sy) {
  for (let i = vertexHandleRects.length - 1; i >= 0; i--) {
    const vh = vertexHandleRects[i];
    if (sx >= vh.x && sx <= vh.x + vh.wBox && sy >= vh.y && sy <= vh.y + vh.hBox) return { vertexHandle: vh, id: null, pt: null };
  }
  for (let i = lensPinRects.length - 1; i >= 0; i--) {
    const lp = lensPinRects[i];
    if (sx >= lp.x && sx <= lp.x + lp.w && sy >= lp.y && sy <= lp.y + lp.h) return { lensIdx: lp.idx, id: null, pt: null };
  }
  for (let i = customPinRects.length - 1; i >= 0; i--) {
    const cp = customPinRects[i];
    if (sx >= cp.x && sx <= cp.x + cp.w && sy >= cp.y && sy <= cp.y + cp.h) return { customPinId: cp.id, customPinLabel: cp.label, id: null, pt: null };
  }
  const r = screenRay(sx, sy);
  if (state.explodeAmt > 0.005 && (partPickBoxes.length > 0 || fastenerData.length > 0)) {
    const pHit = pickExplodedPartOrFastener(r, false);
    if (pHit) return pHit;
  }
  const hasZeroExpDetail = state.explodeAmt <= 0.005 && !!(state.detailStructKey || state.multiDetailSet || (state.manualIsoSet && state.manualIsoSet.size > 0));
  if (hasZeroExpDetail && state.manualIsoSet && state.manualIsoSet.size > 0) {
    const isoHit = pickExplodedPartOrFastener(r, false);
    if (isoHit) return isoHit;
  }
  for (let i = labelRects.length - 1; i >= 0; i--) {
    const lr = labelRects[i];
    if (lr.id && sx >= lr.x && sx <= lr.x + lr.w && sy >= lr.y && sy <= lr.y + lr.h) return { id: lr.id, pt: null };
  }
  const cb = getActiveCutBox();
  let bestId = null, bestScore = Infinity, bestPt = null;
  const effCutZ = state.cutZ >= 29.0 ? 999.0 : state.cutZ;
  const subXray = state.layers.xrayGround || state.autoGroundXray;
  pickBoxes.forEach(b => {
    if (state.hiddenSet && state.hiddenSet.size > 0) {
      if (state.hiddenSet.has("ITEM:" + b.id) || state.hiddenSet.has("STRUCT:" + b.id) || (b.id && b.id.startsWith("RM-") && state.hiddenSet.has("STRUCT:HOUSE"))) return;
    }
    const inBsmtOpen = (b.cx >= -183.3 && b.cx <= -157.5 && b.cy >= 597.0 && b.cy <= 643.0 && state.cutZ < 0.65);
    if (!subXray && state.cutZ >= 0.05 && b.z1 <= 0.05 && !inBsmtOpen) return;
    const inCutBox = (b.cx >= cb[0] && b.cx <= cb[1] && b.cy >= cb[2] && b.cy <= cb[3]);
    const zClamp = inCutBox ? effCutZ : 999.0;
    const hit = rayObbIntersect(r, b, zClamp);
    if (hit) {
      if (!subXray && state.cutZ >= 0.05 && hit.z < -0.10 && !inBsmtOpen) return;
      if (inCutBox && ((state.secMode === 1 && hit.y < state.secVal) || (state.secMode === 2 && hit.x > state.secVal))) return;
      const score = hit.t - b.prio * 1.4;
      if (score < bestScore) { bestScore = score; bestId = b.id; bestPt = hit; }
    }
  });
  if (hasZeroExpDetail) {
    const detHit = pickExplodedPartOrFastener(r, false);
    if (detHit && detHit.pt) {
      const hitSk = structKeyForParentId(detHit.id);
      const isDetailedSk = (hitSk && (hitSk === state.detailStructKey || (state.multiDetailSet && state.multiDetailSet.has(hitSk))));
      if (!bestPt || isDetailedSk || detHit.pt.t <= bestPt.t + 1.5) return detHit;
    }
  }
  // Assembled-Mode 3D Per-Object Raycast (MEP, Fences, Gates, Driveways, Culverts, Hoops, Trees & Interior Furnishings!)
  if (state.explodeAmt <= 0.005 && partPickBoxes.length > 0) {
    const mepHit = pickExplodedPartOrFastener(r, true);
    if (mepHit && mepHit.pt) {
      const seeThrough = state.layers.mepXray || state.isolatedPartId || state.highlightCat || state.autoGroundXray || state.navMode === "walk" || state.cutZ < 24.5 || state.roofXray || state.stripSheathing || state.secMode > 0 || (!((mepHit.id || "").startsWith("RM-")) && state.barnMode !== "solid");
      if (!bestPt || mepHit.pt.t <= bestPt.t + 1.65 || (seeThrough && (mepHit.id === bestId || mepHit.pt.t <= bestPt.t + 18.0))) {
        return mepHit;
      }
    }
  }
  return bestId ? { id: bestId, pt: bestPt } : null;
}

// ============================================================================
// Shadow Map Pass, Atmospheric Sky Pass & Main Render Loop
// ============================================================================
let rafPending = false;
function requestRender() {
  if (!rafPending) { rafPending = true; requestAnimationFrame(renderLoop); }
}

const keysHeld = new Set();
let lastFrameTs = performance.now();

function stepKeyboardNav(dt) {
  if (!keysHeld.size) return false;
  const mod = (keysHeld.has("shift") ? 2.8 : 1.0) * (keysHeld.has("alt") ? 0.25 : 1.0);
  let moved = false;
  if (state.navMode === "walk") {
    const nearHouse = (state.eye.x > -244 && state.eye.x < -144 && state.eye.y > 575 && state.eye.y < 670);
    const spd = (nearHouse ? 18.0 : 48.0) * mod * dt;
    const zSpd = 18.0 * mod * dt;
    const fx = -Math.sin(state.eye.yaw), fy = Math.cos(state.eye.yaw), fz = Math.sin(state.eye.pitch) * 0.55;
    const rx = fy, ry = -fx;
    if (keysHeld.has("w")) { state.eye.x += fx*spd; state.eye.y += fy*spd; state.eye.z += fz*spd; moved = true; }
    if (keysHeld.has("s")) { state.eye.x -= fx*spd; state.eye.y -= fy*spd; state.eye.z -= fz*spd; moved = true; }
    if (keysHeld.has("d")) { state.eye.x += rx*spd; state.eye.y += ry*spd; moved = true; }
    if (keysHeld.has("a")) { state.eye.x -= rx*spd; state.eye.y -= ry*spd; moved = true; }
    if (keysHeld.has("e")) { state.eye.z = Math.min(180.0, state.eye.z + zSpd); moved = true; }
    if (keysHeld.has("q")) { state.eye.z = Math.max(-142.0, state.eye.z - zSpd); moved = true; }
    if (keysHeld.has("arrowleft"))  { state.eye.yaw -= 1.35 * dt; moved = true; }
    if (keysHeld.has("arrowright")) { state.eye.yaw += 1.35 * dt; moved = true; }
    if (keysHeld.has("arrowup"))    { state.eye.pitch = Math.min(1.25, state.eye.pitch + 0.95 * dt); moved = true; }
    if (keysHeld.has("arrowdown"))  { state.eye.pitch = Math.max(-1.35, state.eye.pitch - 0.95 * dt); moved = true; }
  } else if (state.navMode === "plan" || (cam.ortho && state.el >= 0.28)) {
    // 2D Top-Down Plan Mode: WASD pans across map (screen Up/Left/Down/Right) & Q/E zooms Out/In!
    const spd = Math.max(4.0, state.dist * 0.72) * mod * dt;
    const ux = -Math.sin(state.az), uy = Math.cos(state.az);
    const rx = Math.cos(state.az), ry = Math.sin(state.az);
    if (keysHeld.has("w") || keysHeld.has("arrowup"))    { state.target.x += ux*spd; state.target.y += uy*spd; moved = true; }
    if (keysHeld.has("s") || keysHeld.has("arrowdown"))  { state.target.x -= ux*spd; state.target.y -= uy*spd; moved = true; }
    if (keysHeld.has("d") || keysHeld.has("arrowright")) { state.target.x += rx*spd; state.target.y += ry*spd; moved = true; }
    if (keysHeld.has("a") || keysHeld.has("arrowleft"))  { state.target.x -= rx*spd; state.target.y -= ry*spd; moved = true; }
    if (keysHeld.has("e")) { state.dist = Math.max(4.0, state.dist * Math.exp(-1.15 * mod * dt)); moved = true; }
    if (keysHeld.has("q")) { state.dist = Math.min(2400, state.dist * Math.exp( 1.15 * mod * dt)); moved = true; }
  } else {
    // 3D Orbit & Orthographic Elevations: WASD pans Horizontally, Q/E pans Vertically (Down/Up), Arrows Orbit/Tilt!
    const spd = Math.max(2.2, state.dist * 0.72) * mod * dt;
    const zSpd = Math.max(1.5, Math.min(85.0, state.dist * 0.52)) * mod * dt;
    const fx = -Math.sin(state.az), fy = Math.cos(state.az);
    const rx = Math.cos(state.az), ry = Math.sin(state.az);
    if (cam.ortho && state.el < 0.28) {
      if (keysHeld.has("w")) { state.dist = Math.max(4.0, state.dist * Math.exp(-1.1 * mod * dt)); moved = true; }
      if (keysHeld.has("s")) { state.dist = Math.min(2400, state.dist * Math.exp( 1.1 * mod * dt)); moved = true; }
    } else {
      if (keysHeld.has("w")) { state.target.x += fx*spd; state.target.y += fy*spd; moved = true; }
      if (keysHeld.has("s")) { state.target.x -= fx*spd; state.target.y -= fy*spd; moved = true; }
    }
    if (keysHeld.has("d")) { state.target.x += rx*spd; state.target.y += ry*spd; moved = true; }
    if (keysHeld.has("a")) { state.target.x -= rx*spd; state.target.y -= ry*spd; moved = true; }
    if (keysHeld.has("e")) { state.target.z = Math.min(160.0, state.target.z + zSpd); moved = true; }
    if (keysHeld.has("q")) { state.target.z = Math.max(-142.0, state.target.z - zSpd); moved = true; }
    if (keysHeld.has("arrowleft"))  { state.az -= 1.25 * dt; moved = true; }
    if (keysHeld.has("arrowright")) { state.az += 1.25 * dt; moved = true; }
    if (keysHeld.has("arrowup"))    { state.el = Math.min(1.55, state.el + 0.90 * dt); moved = true; }
    if (keysHeld.has("arrowdown"))  { state.el = Math.max(0.03, state.el - 0.90 * dt); moved = true; }
  }
  return moved;
}

function updateShadowMapIfNeeded(sun) {
  if (!state.photoreal || !shadowOK || !glBufs.opaqueCount) return;
  const focusX = state.navMode === "walk" ? state.eye.x : state.target.x;
  const focusY = state.navMode === "walk" ? state.eye.y : state.target.y;
  const cx = Math.round(focusX / 32) * 32;
  const cy = Math.round(focusY / 32) * 32;
  const halfExt = state.navMode === "walk" ? 165 : (state.dist < 180 ? 175 : state.dist < 520 ? 380 : 880);
  const key = `${cx},${cy},${halfExt},${state.timeOfDay.toFixed(2)},${state.cutZ.toFixed(2)},${state.cutScope},${state.secMode},${state.secVal.toFixed(1)},${state.explodeAmt.toFixed(2)},${getExplodeTargetKey()||""},${state.detailStructKey||""},${state.multiDetailKey||""},${state.hiddenVersion},${state.isoCacheKey||""},${state.isolatedPartId||""},${state.highlightCat||""}`;
  if (!shadowDirty && key === lastShadowKey) return;

  lastShadowKey = key;
  shadowDirty = false;
  const L = [-sun.dir[0], -sun.dir[1], -sun.dir[2]];
  const rh = Math.hypot(L[0], L[1]) || 1;
  const R = [L[1] / rh, -L[0] / rh, 0];
  const U = [R[1]*L[2] - R[2]*L[1], R[2]*L[0] - R[0]*L[2], R[0]*L[1] - R[1]*L[0]];
  sunState = { center: [cx, cy, 4], right: R, up: U, fwd: L, halfExt };

  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
  gl.viewport(0, 0, SHADOW_RES, SHADOW_RES);
  gl.clearColor(1.0, 1.0, 1.0, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.depthMask(true);

  gl.useProgram(shadowProg);
  gl.uniform3fv(gl.getUniformLocation(shadowProg, "uSunCenter"), sunState.center);
  gl.uniform3fv(gl.getUniformLocation(shadowProg, "uSunRight"), sunState.right);
  gl.uniform3fv(gl.getUniformLocation(shadowProg, "uSunUp"), sunState.up);
  gl.uniform3fv(gl.getUniformLocation(shadowProg, "uSunFwd"), sunState.fwd);
  gl.uniform1f(gl.getUniformLocation(shadowProg, "uSunHalfExt"), sunState.halfExt);
  const uShExp = gl.getUniformLocation(shadowProg, "uExplodeT");
  if (uShExp !== null) gl.uniform1f(uShExp, glBufs.hasDelta ? (state.explodeAmt || 0.0) : 0.0);
  bindSectionUniforms(shadowProg);

  const aPos = gl.getAttribLocation(shadowProg, "aPos");
  const aDelta = gl.getAttribLocation(shadowProg, "aDelta");
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaquePos);
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
  if (aDelta >= 0) {
    if (glBufs.hasDelta) {
      gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueDelta);
      gl.enableVertexAttribArray(aDelta);
      gl.vertexAttribPointer(aDelta, 3, gl.FLOAT, false, 0, 0);
    } else {
      gl.disableVertexAttribArray(aDelta);
      gl.vertexAttrib3f(aDelta, 0.0, 0.0, 0.0);
    }
  }
  gl.drawArrays(gl.TRIANGLES, 0, glBufs.opaqueCount);
  if (aDelta >= 0 && glBufs.hasDelta) gl.disableVertexAttribArray(aDelta);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function bindProgramUniforms(prog, sun) {
  gl.useProgram(prog);
  const uExpLoc = gl.getUniformLocation(prog, "uExplodeT");
  if (uExpLoc !== null) gl.uniform1f(uExpLoc, glBufs.hasDelta ? (state.explodeAmt || 0.0) : 0.0);
  gl.uniform3f(gl.getUniformLocation(prog, "uCamPos"), cam.cx, cam.cy, cam.cz);
  gl.uniform3f(gl.getUniformLocation(prog, "uRight"), cam.rx, cam.ry, cam.rz);
  gl.uniform3f(gl.getUniformLocation(prog, "uUp"), cam.ux, cam.uy, cam.uz);
  gl.uniform3f(gl.getUniformLocation(prog, "uFwd"), cam.fx, cam.fy, cam.fz);
  gl.uniform1f(gl.getUniformLocation(prog, "uOrtho"), cam.ortho ? 1.0 : 0.0);
  if (cam.ortho) {
    gl.uniform4f(gl.getUniformLocation(prog, "uProj"), (2 * cam.orthoScale) / cam.W, (2 * cam.orthoScale) / cam.H, -1200.0, 3200.0);
  } else {
    const zNear = state.navMode === "walk" ? 0.35 : Math.max(0.08, Math.min(36.0, state.dist * 0.025));
    const zFar  = state.navMode === "walk" ? 3600.0 : Math.max(2500.0, state.dist * 4.5 + 2200.0);
    gl.uniform4f(gl.getUniformLocation(prog, "uProj"), (2 * cam.focal) / cam.W, (2 * cam.focal) / cam.H, zNear, zFar);
  }
  bindSectionUniforms(prog);
  if (sun && gl.getUniformLocation(prog, "uPhotoreal") !== null) {
    gl.uniform1f(gl.getUniformLocation(prog, "uPhotoreal"), (state.photoreal && shadowOK) ? 1.0 : 0.0);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSunDir"), sun.dir);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSunCol"), sun.sunCol);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSkyZenith"), sun.skyZenith);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSkyHorizon"), sun.skyHorizon);
    gl.uniform1f(gl.getUniformLocation(prog, "uShadowStrength"), sun.shadowStrength);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSunCenter"), sunState.center);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSunRight"), sunState.right);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSunUp"), sunState.up);
    gl.uniform3fv(gl.getUniformLocation(prog, "uSunFwd"), sunState.fwd);
    gl.uniform1f(gl.getUniformLocation(prog, "uSunHalfExt"), sunState.halfExt);
    if (gl.getUniformLocation(prog, "uInteriorGlow") !== null) {
      gl.uniform1f(gl.getUniformLocation(prog, "uInteriorGlow"), sun.interiorGlow);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.uniform1i(gl.getUniformLocation(prog, "uShadowMap"), 1);
    gl.activeTexture(gl.TEXTURE0);
  }
}

function drawTexTriBatch(posB, deltaB, normB, colB, uvmB, count) {
  if (!count) return;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.uniform1i(gl.getUniformLocation(triProg, "uAtlas"), 0);
  const aPos = gl.getAttribLocation(triProg, "aPos");
  const aDelta = gl.getAttribLocation(triProg, "aDelta");
  const aNorm = gl.getAttribLocation(triProg, "aNorm");
  const aCol = gl.getAttribLocation(triProg, "aCol");
  const aUVM = gl.getAttribLocation(triProg, "aUVM");
  gl.bindBuffer(gl.ARRAY_BUFFER, posB);  gl.enableVertexAttribArray(aPos);  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
  if (aDelta >= 0) {
    if (glBufs.hasDelta && deltaB) {
      gl.bindBuffer(gl.ARRAY_BUFFER, deltaB); gl.enableVertexAttribArray(aDelta); gl.vertexAttribPointer(aDelta, 3, gl.FLOAT, false, 0, 0);
    } else {
      gl.disableVertexAttribArray(aDelta); gl.vertexAttrib3f(aDelta, 0.0, 0.0, 0.0);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, normB); gl.enableVertexAttribArray(aNorm); gl.vertexAttribPointer(aNorm, 3, gl.BYTE, true, 4, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, colB);  gl.enableVertexAttribArray(aCol);  gl.vertexAttribPointer(aCol, 4, gl.UNSIGNED_BYTE, true, 4, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, uvmB);  gl.enableVertexAttribArray(aUVM);  gl.vertexAttribPointer(aUVM, 3, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, count);
  gl.disableVertexAttribArray(aUVM);
  gl.disableVertexAttribArray(aNorm);
  gl.disableVertexAttribArray(aCol);
  if (aDelta >= 0 && glBufs.hasDelta) gl.disableVertexAttribArray(aDelta);
}

function drawLineBuf(posB, deltaB, colB, count) {
  if (!count) return;
  const aPos = gl.getAttribLocation(lineProg, "aPos");
  const aDelta = gl.getAttribLocation(lineProg, "aDelta");
  const aCol = gl.getAttribLocation(lineProg, "aCol");
  gl.bindBuffer(gl.ARRAY_BUFFER, posB); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
  if (aDelta >= 0) {
    if (glBufs.hasDelta && deltaB) {
      gl.bindBuffer(gl.ARRAY_BUFFER, deltaB); gl.enableVertexAttribArray(aDelta); gl.vertexAttribPointer(aDelta, 3, gl.FLOAT, false, 0, 0);
    } else {
      gl.disableVertexAttribArray(aDelta); gl.vertexAttrib3f(aDelta, 0.0, 0.0, 0.0);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, colB); gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 4, gl.UNSIGNED_BYTE, true, 4, 0);
  gl.drawArrays(gl.LINES, 0, count);
  gl.disableVertexAttribArray(aCol);
  if (aDelta >= 0 && glBufs.hasDelta) gl.disableVertexAttribArray(aDelta);
}

// Draw True AIA Architectural Horizontal Datum Lines & Quartered Circle ⊕ Symbols in Ortho Elevations / Cross-Sections!
function drawArchitecturalDatumHUD(W, H, light) {
  const isOrthoElev = cam.ortho && state.el < 0.28;
  const isCrossSec  = state.secMode > 0 && state.el < 0.55;
  if (!isOrthoElev && !isCrossSec) return;

  const datums = getDatumProfileForSelection(state.selectedId);
  const rightPad = state.storeyPoleOpen ? (state.inspectorOpen ? 495 : 185) : (state.inspectorOpen ? 330 : 28);
  const xLineEnd = Math.max(200, W - rightPad);
  const usedY = [];

  ctx.save();
  datums.forEach(d => {
    if (d.z > state.cutZ + 0.25 && state.cutZ < 29.0) return;
    const p = projectPt2D(state.target.x, state.target.y, d.z);
    if (!p || p.y < 38 || p.y > H - 52) return;
    if (usedY.some(uy => Math.abs(uy - p.y) < 20)) return;
    usedY.push(p.y);

    const isBM = Math.abs(d.z) < 0.05;
    const stroke = isBM ? "#10b981" : (light ? "rgba(37, 99, 235, 0.52)" : "rgba(56, 189, 248, 0.50)");

    ctx.strokeStyle = stroke;
    ctx.lineWidth = isBM ? 1.5 : 1.0;
    ctx.setLineDash(isBM ? [] : [6, 4]);
    ctx.beginPath();
    ctx.moveTo(22, p.y);
    ctx.lineTo(xLineEnd, p.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Classic AIA Quartered Elevation Datum Symbol (⊕) at left margin (x = 22)
    const r = 6.5, cx = 22, cy = p.y;
    ctx.fillStyle = light ? "#ffffff" : "#0f172a";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isBM ? "#10b981" : "#3b82f6";
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, -Math.PI*0.5, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, Math.PI*0.5, Math.PI); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = isBM ? "#10b981" : (light ? "#1e3a8a" : "#93c5fd");
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.moveTo(cx - r - 2, cy); ctx.lineTo(cx + r + 2, cy);
    ctx.moveTo(cx, cy - r - 2); ctx.lineTo(cx, cy + r + 2);
    ctx.stroke();

    // Crisp AIA Datum Tag Pill ("T.O.R. Main  EL. +15'-10\"")
    const labelTxt = `${d.tag}  EL. ${fmtArchFtIn(d.z)}`;
    ctx.font = "600 11px ui-monospace, SFMono-Regular, Consolas, monospace";
    const tw = ctx.measureText(labelTxt).width + 12;
    ctx.fillStyle = light ? "rgba(255,255,255,0.92)" : "rgba(15,23,42,0.88)";
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(34, cy - 9, tw, 18, 4); else ctx.rect(34, cy - 9, tw, 18);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = isBM ? (light ? "#047857" : "#34d399") : (light ? "#0f172a" : "#e2e8f0");
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(labelTxt, 40, cy + 0.5);
  });

  // Active Horizontal Section-Cut Plane Line (if cutZ < 29')
  if (state.cutZ < 29.0) {
    const pc = projectPt2D(state.target.x, state.target.y, state.cutZ);
    if (pc && pc.y >= 34 && pc.y <= H - 48) {
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.8; ctx.setLineDash([8, 4]);
      ctx.beginPath(); ctx.moveTo(16, pc.y); ctx.lineTo(xLineEnd, pc.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

function formatStatusCoordText(wFt, nFt, zFt, extraTag = "") {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (isSimple) {
    const zLbl = Math.abs(Number(zFt || 0)) < 0.2
      ? "Ground"
      : (Number(zFt) < 0 ? `${Math.abs(Number(zFt)).toFixed(1)} ft deep` : `${Number(zFt).toFixed(1)} ft high`);
    return `${Math.round(Number(wFt || 0))} ft W, ${Math.round(Number(nFt || 0))} ft N · ${zLbl}`;
  }
  return `W = ${Number(wFt || 0).toFixed(1)}' · N = ${Number(nFt || 0).toFixed(1)}' · EL. ${fmtArchFtIn(zFt)}${extraTag ? " (" + extraTag + ")" : ""}`;
}

window.__pcRenderStats = window.__pcRenderStats || { lastFrameMs: 0, frameCount: 0, renderErrors: 0 };

function getParcelCraftDiagnostics() {
  const structs = typeof getPropertyStructuresList === "function" ? (getPropertyStructuresList() || []) : [];
  const rooms = typeof getPropertyRoomsList === "function" ? (getPropertyRoomsList() || []) : [];
  const scens = (typeof SCEN_STATE !== "undefined" && Array.isArray(SCEN_STATE.scenarios)) ? SCEN_STATE.scenarios : [];
  return {
    version: (typeof window !== "undefined" && window.__PARCELCRAFT_BUILD_VERSION) || "7.7.0",
    activeWorkspace: typeof getActiveWorkspace === "function" ? getActiveWorkspace() : "3d",
    structureCount: structs.length,
    roomCount: rooms.length,
    scenarioCount: scens.length,
    lastFrameMs: Number((window.__pcRenderStats.lastFrameMs || 0).toFixed(2)),
    frameCount: window.__pcRenderStats.frameCount || 0,
    renderErrors: window.__pcRenderStats.renderErrors || 0
  };
}
if (typeof window !== "undefined") window.getParcelCraftDiagnostics = getParcelCraftDiagnostics;

function renderLoop(now) {
  const _frameT0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  rafPending = false;
  try {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
  lastFrameTs = now;
  const flying = stepFlight(now);
  const walking = stepKeyboardNav(dt);

  if (sceneDirty) {
    rebuildScene();
    if (state.provMode) applyProvenanceTint();
  }
  const rect = document.getElementById("viewport").getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.max(1, Math.floor(rect.width * dpr)), ph = Math.max(1, Math.floor(rect.height * dpr));
  if (glCanvas.width !== pw || glCanvas.height !== ph) {
    glCanvas.width = pw; glCanvas.height = ph;
    hudCanvas.width = pw; hudCanvas.height = ph;
  }
  const W = rect.width, H = rect.height;
  computeCamera(W, H);

  const sun = computeSunAtmosphere(state.timeOfDay);
  updateShadowMapIfNeeded(sun);

  const needle = document.getElementById("compass-needle");
  if (needle) needle.style.transform = `rotate(${(cam.headingRad * 180 / Math.PI).toFixed(1)}deg)`;
  const scaleEl = document.getElementById("scale-readout");
  if (scaleEl) {
    const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
    if (state.navMode === "walk") {
      scaleEl.textContent = isSimple
        ? `Walk View · Eye Height ${Number(state.eye.z || 5.5).toFixed(1)} ft`
        : `Eye EL. ${fmtArchFtIn(state.eye.z)} · Hdg ${(((cam.headingRad*180/Math.PI)%360+360)%360).toFixed(0)}°`;
    } else if (isSimple) {
      const modeLbl = state.photoreal ? "Realistic" : "3D View";
      const cutLbl = state.cutZ >= 29.0
        ? (state.stripSheathing ? "Roof Framing" : "Full Exterior")
        : (state.cutZ <= 0.5 ? "Ground Level" : "Inside Cutaway");
      scaleEl.textContent = `${modeLbl} · ${cutLbl} · ${Math.round(state.dist)} ft view`;
    } else {
      const expTag = state.explodeAmt > 0.005 ? ` · Exploded ${Math.round(state.explodeAmt * 100)}%` : "";
      const cutTag = state.cutZ >= 29.0 ? (state.stripSheathing ? "Attic B.O.T." : "Full T.O.R.") : `Cut EL. ${fmtArchFtIn(state.cutZ)}`;
      scaleEl.textContent = `${state.photoreal ? "Photoreal" : (state.ortho ? "Ortho" : "BIM")} · ${cutTag}${expTag} · Zoom ${Math.round(state.dist)}'`;
    }
  }

  const light = document.documentElement.classList.contains("light");
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, pw, ph);
  gl.clearColor(light ? 0.88 : 0.06, light ? 0.92 : 0.09, light ? 0.96 : 0.15, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // 0. Photoreal Sky Dome
  if (state.photoreal) {
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(skyProg);
    gl.uniform3f(gl.getUniformLocation(skyProg, "uRight"), cam.rx, cam.ry, cam.rz);
    gl.uniform3f(gl.getUniformLocation(skyProg, "uUp"), cam.ux, cam.uy, cam.uz);
    gl.uniform3f(gl.getUniformLocation(skyProg, "uFwd"), cam.fx, cam.fy, cam.fz);
    gl.uniform3fv(gl.getUniformLocation(skyProg, "uSunDir"), sun.dir);
    gl.uniform3fv(gl.getUniformLocation(skyProg, "uSunCol"), sun.sunCol);
    gl.uniform3fv(gl.getUniformLocation(skyProg, "uSkyZenith"), sun.skyZenith);
    gl.uniform3fv(gl.getUniformLocation(skyProg, "uSkyHorizon"), sun.skyHorizon);
    gl.uniform2f(gl.getUniformLocation(skyProg, "uFovScale"), (W * 0.5) / cam.focal, (H * 0.5) / cam.focal);
    gl.uniform1f(gl.getUniformLocation(skyProg, "uOrtho"), cam.ortho ? 1.0 : 0.0);
    const aQ = gl.getAttribLocation(skyProg, "aQuad");
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.skyQuad);
    gl.enableVertexAttribArray(aQ);
    gl.vertexAttribPointer(aQ, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(aQ);
    gl.depthMask(true);
  }

  gl.enable(gl.DEPTH_TEST);

  // 1. Solid EL. 0'-0" Site Ground Pass (True Depth Occlusion unless Underground X-Ray or Subgrade Cut is Active!)
  const activeGroundTex = (state.aerialBase === "clean" && groundCleanTex) ? groundCleanTex : (groundGisTex || groundCleanTex);
  {
    const isSubgradeXray = state.layers.xrayGround || state.cutZ < -0.05 || state.autoGroundXray;
    const gAlpha = isSubgradeXray ? 0.32 : 1.0;
    const satMix = (state.layers.satGround && activeGroundTex) ? (state.photoreal ? 1.0 : state.satOpacity) : 0.0;
    if (gAlpha < 0.99) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    else { gl.disable(gl.BLEND); gl.depthMask(true); }
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 1.5);
    bindProgramUniforms(texProg, sun);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, activeGroundTex || fallbackGroundTex);
    gl.uniform1i(gl.getUniformLocation(texProg, "uTex"), 0);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.uniform1i(gl.getUniformLocation(texProg, "uAtlas"), 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(gl.getUniformLocation(texProg, "uGroundAlpha"), gAlpha);
    gl.uniform1f(gl.getUniformLocation(texProg, "uSatMix"), satMix);
    const expLoc = gl.getUniformLocation(texProg, "uExplodeCutBox");
    if (expLoc !== null) {
      const ek = state.explodeAmt > 0.005 ? getExplodeTargetKey() : ((state.autoGroundXray && state.detailStructKey) ? state.detailStructKey : null);
      const eb = (ek && STRUCT_BOUNDS[ek]) ? STRUCT_BOUNDS[ek] : null;
      if (eb) gl.uniform4f(expLoc, eb[0] - 6.0, eb[1] + 6.0, eb[2] - 6.0, eb[3] + 6.0);
      else    gl.uniform4f(expLoc, -9999.0, -9999.0, -9999.0, -9999.0);
    }
    const aPos = gl.getAttribLocation(texProg, "aPos"), aUV = gl.getAttribLocation(texProg, "aUV");
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundPos); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundUV);  gl.enableVertexAttribArray(aUV);  gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, glBufs.groundCount || 6);
    gl.disableVertexAttribArray(aUV);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);
  }

  // 2. Opaque PBR Textured 3D BIM Solids (True un-offset depth so interior rafters/posts NEVER bleed through roofs/walls!)
  gl.disable(gl.BLEND);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  bindProgramUniforms(triProg, sun);
  drawTexTriBatch(glBufs.opaquePos, glBufs.opaqueDelta, glBufs.opaqueNorm, glBufs.opaqueCol, glBufs.opaqueUVM, glBufs.opaqueCount);

  // 3. Physical 3D Lines (uDepthBias = 0.0) & Surface CAD Edge Outlines (uDepthBias = 0.00032)
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  bindProgramUniforms(lineProg, null);
  const uBiasLoc = gl.getUniformLocation(lineProg, "uDepthBias");
  if (uBiasLoc !== null) gl.uniform1f(uBiasLoc, 0.0);
  drawLineBuf(glBufs.physLinePos, glBufs.physLineDelta, glBufs.physLineCol, glBufs.physLineCount);
  if (!state.photoreal) {
    if (uBiasLoc !== null) gl.uniform1f(uBiasLoc, 0.00032);
    drawLineBuf(glBufs.cadLinePos, glBufs.cadLineDelta, glBufs.cadLineCol, glBufs.cadLineCount);
  }

  // 4. Translucent Glass, Ghosted Trees & X-Ray Roofs
  if (glBufs.transCount > 0) {
    gl.depthMask(false);
    bindProgramUniforms(triProg, sun);
    drawTexTriBatch(glBufs.transPos, glBufs.transDelta, glBufs.transNorm, glBufs.transCol, glBufs.transUVM, glBufs.transCount);
    gl.depthMask(true);
  }

  // 5. 2D HUD Overlay (AIA Datum Leaders, Selection Outlines, Photo-Lens Pins, Smart Storey Labels & Tape)
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);
  labelRects = [];
  lensPinRects = [];
  customPinRects = [];
  vertexHandleRects = [];

  drawArchitecturalDatumHUD(W, H, light);

  const activeExpKey = state.explodeAmt > 0.005 ? getExplodeTargetKey() : null;
  const idToStructKey = (itemId) => {
    if (!itemId) return null;
    if (itemId.startsWith("RM-")) return "HOUSE";
    return STRUCT_BOUNDS[itemId] ? itemId : null;
  };

  [state.hoveredId, state.selectedId].forEach((id, idx) => {
    if (!id) return;
    if (activeExpKey && idToStructKey(id) === activeExpKey) return;
    pickBoxes.filter(b => b.id === id && !b.noOutline).forEach(b => {
      const zDraw = Math.min(b.z1, state.cutZ) + 0.12;
      if (zDraw < b.z0) return;
      let pts;
      if (b.poly) {
        pts = b.poly.map(([pw, pn]) => projectPt2D(-pw, pn, zDraw));
      } else {
        const co = Math.cos(b.rad), si = Math.sin(b.rad);
        pts = [[-b.hx,-b.hy],[b.hx,-b.hy],[b.hx,b.hy],[-b.hx,b.hy]].map(([lx,ly]) =>
          projectPt2D(b.cx + lx*co - ly*si, b.cy + lx*si + ly*co, zDraw)
        );
      }
      if (pts.some(p => !p)) return;
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.strokeStyle = idx === 1 ? "#38bdf8" : "#fbbf24";
      ctx.lineWidth = idx === 1 ? 2.2 : 1.5;
      ctx.stroke();
    });
  });

  // True 3D Oriented Wireframe Outlines for Hovered & Selected Parts, Tree Clusters, MEP Systems & Fasteners!
  if (state.explodeAmt > 0.005 || state.hoveredPart || state.selectedPart || state.selectedGroupNode || state.hoveredTreeNode || state.activeClash) {
    const obbEdges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    const drawBoxesWire3D = (boxes, hex, lw) => {
      if (!boxes || !boxes.length) return;
      ctx.save();
      boxes.forEach(b => {
        const hu = Math.max(0.025, b.visHu) + 0.015;
        const hv = Math.max(0.025, b.visHv) + 0.015;
        const hw = Math.max(0.020, b.visHw) + 0.015;
        const c3 = (su, sv, sw) => projectPt2D(
          b.cx + su*hu*b.ux + sv*hv*b.vx + sw*hw*b.wx,
          b.cy + su*hu*b.uy + sv*hv*b.vy + sw*hw*b.wy,
          b.cz + su*hu*b.uz + sv*hv*b.vz + sw*hw*b.wz
        );
        const cs = [c3(-1,-1,-1), c3(1,-1,-1), c3(1,1,-1), c3(-1,1,-1), c3(-1,-1,1), c3(1,-1,1), c3(1,1,1), c3(-1,1,1)];
        [["rgba(15, 23, 42, 0.78)", lw + 1.8], [hex, lw]].forEach(([col, w]) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.beginPath();
          obbEdges.forEach(([ia, ib]) => {
            const pa = cs[ia], pb = cs[ib];
            if (pa && pb) { ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); }
          });
          ctx.stroke();
        });
      });
      ctx.restore();
    };
    const drawFastMarker3D = (cx, cy, cz, nx, ny, nz, hex, lw) => {
      const pH = projectPt2D(cx, cy, cz);
      if (!pH) return;
      const pTip = projectPt2D(cx - (nx||0)*0.14, cy - (ny||0)*0.14, cz - (nz||0)*0.14);
      const rPx = Math.max(6.5, Math.min(16.0, cam.ortho ? 0.30 * cam.orthoScale : (0.20 * cam.focal) / Math.max(0.2, pH.vz)));
      ctx.save();
      [["rgba(15, 23, 42, 0.85)", lw + 2.2], [hex, lw + 0.4]].forEach(([col, w]) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        if (pTip) { ctx.moveTo(pTip.x, pTip.y); ctx.lineTo(pH.x, pH.y); }
        ctx.moveTo(pH.x, pH.y - rPx); ctx.lineTo(pH.x + rPx, pH.y);
        ctx.lineTo(pH.x, pH.y + rPx); ctx.lineTo(pH.x - rPx, pH.y);
        ctx.closePath();
        ctx.moveTo(pH.x - rPx - 4, pH.y); ctx.lineTo(pH.x - rPx * 0.55, pH.y);
        ctx.moveTo(pH.x + rPx * 0.55, pH.y); ctx.lineTo(pH.x + rPx + 4, pH.y);
        ctx.moveTo(pH.x, pH.y - rPx - 4); ctx.lineTo(pH.x, pH.y - rPx * 0.55);
        ctx.moveTo(pH.x, pH.y + rPx * 0.55); ctx.lineTo(pH.x, pH.y + rPx + 4);
        ctx.stroke();
      });
      ctx.restore();
    };
    const drawPartWire3D = (part, hex, lw) => {
      if (!part) return;
      if (part.isFastener) {
        drawFastMarker3D(part.cx, part.cy, part.cz, part.nx, part.ny, part.nz, hex, lw);
        return;
      }
      const boxes = partBoxesById.get(part.partId);
      if (boxes && boxes.length) {
        drawBoxesWire3D(boxes, hex, lw);
      } else if (part.cx !== undefined) {
        drawFastMarker3D(part.cx, part.cy, part.cz, 0, 0, 0, hex, lw);
      }
    };
    const drawGroupWire3D = (partIds, fallbackPt, hex, lw, cap) => {
      let drawn = 0;
      if (partIds && partIds.length) {
        ctx.save();
        const collected = [];
        for (let i = 0; i < partIds.length && collected.length < cap; i++) {
          const arr = partBoxesById.get(partIds[i]);
          if (arr) {
            for (let j = 0; j < arr.length && collected.length < cap; j++) collected.push(arr[j]);
          }
        }
        ctx.restore();
        if (collected.length) {
          drawBoxesWire3D(collected, hex, lw);
          drawn = collected.length;
        }
      }
      if (!drawn && fallbackPt && fallbackPt.cx !== undefined) {
        drawFastMarker3D(fallbackPt.cx, fallbackPt.cy, fallbackPt.cz, 0, 0, 0, hex, lw);
      }
    };

    if (state.selectedGroupNode && state.selectedGroupNode.highlightIds) {
      drawGroupWire3D(state.selectedGroupNode.highlightIds, state.selectedGroupNode, "#38bdf8", 1.7, 260);
    }
    if (state.hoveredTreeNode) {
      const hn = state.hoveredTreeNode;
      if (hn.kind === "part" && hn.partMeta) {
        drawPartWire3D(hn.partMeta, "#fbbf24", 1.9);
      } else if (hn.kind === "fast" && hn.fastPt) {
        drawFastMarker3D(hn.fastPt[0], hn.fastPt[1], hn.fastPt[2], 0, 0, 0, "#fbbf24", 1.9);
      } else if (hn.previewPartIds) {
        drawGroupWire3D(hn.previewPartIds, hn, "#fbbf24", 1.5, 110);
      }
    }
    if (state.hoveredPart && (!state.selectedPart || state.hoveredPart.partId !== state.selectedPart.partId)) {
      drawPartWire3D(state.hoveredPart, "#fbbf24", 1.8);
    }
    if (state.selectedPart) {
      drawPartWire3D(state.selectedPart, "#38bdf8", 2.4);
    }
    if (state.activeClash) {
      const ac = state.activeClash;
      const sevHex = ac.sev === "critical" ? "#ef4444" : (ac.sev === "major" ? "#f97316" : "#eab308");
      if (ac.bObbs && ac.bObbs.length) {
        drawBoxesWire3D(ac.bObbs.map(o => ({
          cx: o.cx, cy: o.cy, cz: o.cz, ux: o.ux, uy: o.uy, uz: o.uz, vx: o.vx, vy: o.vy, vz: o.vz, wx: o.wx, wy: o.wy, wz: o.wz,
          visHu: o.hu, visHv: o.hv, visHw: o.hw
        })), sevHex, 2.0);
      }
      if (ac.pt) {
        const pc = projectPt2D(ac.pt[0], ac.pt[1], ac.pt[2]);
        if (pc) {
          const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
          ctx.save();
          ctx.strokeStyle = sevHex;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(pc.x, pc.y, 11 + pulse * 6, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = sevHex;
          ctx.beginPath(); ctx.arc(pc.x, pc.y, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  const occupied = [];
  const overlaps = (r) => occupied.some(o => !(r.x + r.w + 6 < o.x || r.x > o.x + o.w + 6 || r.y + r.h + 4 < o.y || r.y > o.y + o.h + 4));

  if (state.photoreal && state.showLensPins && typeof PHOTO_LENSES !== "undefined") {
    PHOTO_LENSES.forEach((pl, idx) => {
      if (state.activeLensIdx === idx && state.navMode === "walk") return;
      const p = projectPt2D(-pl.w, pl.n, pl.z + 1.2);
      if (!p || p.x < 24 || p.x > W - 24 || p.y < 24 || p.y > H - 24 || p.vz > 650) return;
      const isAct = state.activeLensIdx === idx;
      const rw = 26, rh = 22, rx = p.x - 13, ry = p.y - 11;
      occupied.push({ x: rx, y: ry, w: rw, h: rh });
      lensPinRects.push({ idx, x: rx, y: ry, w: rw, h: rh });
      ctx.fillStyle = isAct ? "#f59e0b" : "rgba(16, 185, 129, 0.92)";
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, rw, rh, 6); else ctx.rect(rx, ry, rw, rh);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(p.x - 6, p.y - 4, 12, 8);
      ctx.fillRect(p.x - 3, p.y - 6, 6, 2);
      ctx.fillStyle = isAct ? "#f59e0b" : "#047857";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI*2); ctx.fill();
    });
  }

  if (state.showLensPins !== false && typeof window !== "undefined" && Array.isArray(window.__customPhotoPins)) {
    window.__customPhotoPins.forEach((pin) => {
      const p = projectPt2D(-Number(pin.w || 0), Number(pin.n || 0), Number(pin.z || 4) + 1.2);
      if (!p || p.x < 24 || p.x > W - 24 || p.y < 24 || p.y > H - 24 || p.vz > 900) return;
      const rw = 26, rh = 22, rx = p.x - 13, ry = p.y - 11;
      occupied.push({ x: rx, y: ry, w: rw, h: rh });
      customPinRects.push({ id: pin.id, label: pin.label || pin.fileName || "Drive Photo Pin", x: rx, y: ry, w: rw, h: rh });
      ctx.fillStyle = "#0284c7";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, rw, rh, 6); else ctx.rect(rx, ry, rw, rh);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(p.x - 6, p.y - 4, 12, 8);
      ctx.fillRect(p.x - 3, p.y - 6, 6, 2);
      ctx.fillStyle = "#0284c7";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
    });
  }

  // Storey-Aware Semantic HUD Labels (Suppresses Orthographic Elevation Clutter when Datum Leaders are Active!)
  const isOrthoElev = cam.ortho && state.el < 0.28;
  const effLabelMode = isOrthoElev ? "sel" : ((state.photoreal && state.labelMode === "smart") ? "sel" : state.labelMode);
  if (effLabelMode !== "off") {
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const effDist = state.navMode === "walk" ? 85 : state.dist;
    let walkInsideStruct = null;
    if (state.navMode === "walk" && state.explodeAmt <= 0.005) {
      for (const [sk, sb] of Object.entries(STRUCT_BOUNDS)) {
        if (sk === "STR-10") continue;
        if (state.eye.x >= sb[0] - 1.5 && state.eye.x <= sb[1] + 1.5 && state.eye.y >= sb[2] - 1.5 && state.eye.y <= sb[3] + 1.5 && state.eye.z < 16.5) {
          walkInsideStruct = sk;
          break;
        }
      }
    }
    const candidates = hudLabels.filter(lb => {
      if (lb.explodeHint && (state.explodeAmt <= 0.02 || state.isolatedPartId || getActiveIsoSet())) return false;
      // Suppress exterior building, utility, and survey-grid badges from bleeding through solid walls during interior Walk mode
      if (walkInsideStruct) {
        if (lb.kind === "grid" || lb.kind === "util" || lb.kind === "bldg") return false;
        if (walkInsideStruct === "HOUSE" && lb.id && !lb.id.startsWith("RM-")) return false;
      }
      // Dynamic Architectural Storey Filtering based on Live state.cutZ & state.stripSheathing!
      if (lb.lvlZone === "B1" && state.cutZ >= 0.62) return false;
      if (lb.lvlZone === "L1" && (state.cutZ < 0.62 || (state.cutZ > 9.1 && !state.roofXray && !state.stripSheathing) || (state.stripSheathing && state.cutZ > 12.0))) return false;
      if (lb.lvlZone === "ATTIC" && !(state.stripSheathing && state.cutZ >= 9.5)) return false;
      const effHudCutZ = state.cutZ >= 29.0 ? 999.0 : state.cutZ;
      if (isWorldPtClipped(lb.x, lb.y, Math.min(lb.z, effHudCutZ - 0.1))) return false;

      if (lb.kind === "grid") return !state.photoreal && state.gridMode !== "off" && effDist <= (lb.maxDist || 950);
      if (state.explodeAmt > 0.005 && (state.isolatedPartId || state.highlightCat || effDist < 52)) return false;
      if (effLabelMode === "sel") return lb.id && (lb.id === state.selectedId || lb.id === state.hoveredId);
      if (effLabelMode === "smart") {
        if (lb.id === state.selectedId || lb.id === state.hoveredId) return true;
        if (lb.minDist && effDist < lb.minDist) return false;
        if (lb.maxDist && effDist > lb.maxDist) return false;
      }
      return true;
    }).map(lb => {
      const effHudCutZ = state.cutZ >= 29.0 ? 999.0 : state.cutZ;
      const p = projectPt2D(lb.x, lb.y, Math.min(lb.z, effHudCutZ + 1.5));
      const prio = (lb.id === state.selectedId) ? 100 : (lb.id === state.hoveredId) ? 90 : (lb.kind === "bldg") ? 50 : (lb.kind === "util") ? 40 : (lb.kind === "room") ? 30 : 10;
      return { lb, p, prio };
    }).filter(c => c.p && c.p.x > 36 && c.p.x < W - (state.storeyPoleOpen ? 175 : 36) && c.p.y > 24 && c.p.y < H - 36)
      .sort((a, b) => b.prio - a.prio || a.p.vz - b.p.vz);

    candidates.forEach(({ lb, p }) => {
      if (lb.kind === "grid") {
        const gw = 48, gh = 16, gx = p.x - 24, gy = p.y - 8;
        if (overlaps({ x: gx, y: gy, w: gw, h: gh })) return;
        occupied.push({ x: gx, y: gy, w: gw, h: gh });
        ctx.font = "600 10px Inter, 'Segoe UI Variable Text', system-ui, sans-serif";
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)"; ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = "#67e8f9"; ctx.fillText(lb.text, p.x, p.y + 0.5);
        return;
      }
      const isSel = lb.id && lb.id === state.selectedId;
      const showSub = lb.sub && (isSel || effDist < 260);
      ctx.font = "600 11px Inter, 'Segoe UI Variable Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      const tw1 = ctx.measureText(lb.text).width;
      ctx.font = "500 10px Inter, 'Segoe UI Variable Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      const tw2 = showSub ? ctx.measureText(lb.sub).width : 0;
      const pw2 = Math.max(tw1, tw2) + 14, ph2 = showSub ? 30 : 20;
      const rx = p.x - pw2 * 0.5;
      let ry = p.y - ph2 * 0.5;
      if (typeof placeNonOverlappingLabelRect === "function") {
        const res = placeNonOverlappingLabelRect(rx, ry, pw2, ph2, occupied, isSel, H);
        if (!res.placed && !isSel) return;
        ry = res.y;
      } else if (!isSel && overlaps({ x: rx, y: ry, w: pw2, h: ph2 })) {
        return;
      }
      occupied.push({ x: rx, y: ry, w: pw2, h: ph2 });
      labelRects.push({ id: lb.id, x: rx, y: ry, w: pw2, h: ph2 });

      const hc = typeof document !== "undefined" && document.documentElement && document.documentElement.classList.contains("high-contrast");
      ctx.fillStyle = hc ? "#000000" : (isSel ? "#2563eb" : (lb.badgeHex || (light ? "rgba(255,255,255,0.90)" : "rgba(15,23,42,0.86)")));
      ctx.strokeStyle = hc ? "#facc15" : (isSel ? "#93c5fd" : (light ? "#94a3b8" : "#334155"));
      ctx.lineWidth = hc ? 1.8 : 1.1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, pw2, ph2, 5); else ctx.rect(rx, ry, pw2, ph2);
      ctx.fill(); ctx.stroke();

      ctx.font = "600 11px Inter, 'Segoe UI Variable Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillStyle = (hc || isSel || lb.badgeHex) ? "#ffffff" : (light ? "#0f172a" : "#f8fafc");
      ctx.fillText(lb.text, p.x, showSub ? ry + 10.5 : ry + ph2 * 0.5 + 0.5);
      if (showSub) {
        ctx.font = "500 10px Inter, 'Segoe UI Variable Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
        ctx.fillStyle = (hc || isSel || lb.badgeHex) ? "rgba(255,255,255,0.92)" : (light ? "#475569" : "#94a3b8");
        ctx.fillText(lb.sub, p.x, ry + 22);
      }
    });
  }

  if (state.layers.parcel !== false && typeof drawPropertyBoundaryStakesHUD === "function") {
    const _profHud = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : null;
    drawPropertyBoundaryStakesHUD(ctx, projectPt2D, _profHud, W, H);
  }
  if (typeof drawTerrainAndSetbacksHUD === "function") {
    const _profHud2 = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : null;
    const _structsHud = Array.isArray(window.__activePropertyStructures) ? window.__activePropertyStructures : [];
    const _featsHud = Array.isArray(window.__activePropertySiteFeatures) ? window.__activePropertySiteFeatures : [];
    drawTerrainAndSetbacksHUD(ctx, projectPt2D, _profHud2, _structsHud, _featsHud, state, W, H);
  }

  // Multi-Point Survey Measure Tape
  if (state.measureMode && state.measurePts.length > 0) {
    const pts = [...state.measurePts];
    if (state.measureHover) pts.push(state.measureHover);
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
    ctx.beginPath();
    pts.forEach((m, i) => {
      const p = projectPt2D(m.x, m.y, m.z + 0.25);
      if (p) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    });
    ctx.stroke(); ctx.setLineDash([]);
    pts.forEach((m, i) => {
      const p = projectPt2D(m.x, m.y, m.z + 0.25);
      if (!p) return;
      ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI*2); ctx.fill();
      if (i > 0) {
        const a = pts[i - 1], pA = projectPt2D(a.x, a.y, a.z + 0.25);
        if (pA) {
          const d = Math.hypot(m.x - a.x, m.y - a.y);
          const mx = 0.5*(pA.x+p.x), my = 0.5*(pA.y+p.y) - 10;
          const lbl = `${d.toFixed(1)}'`;
          ctx.font = "600 11px Inter, 'Segoe UI Variable Text', system-ui, sans-serif";
          const lw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = "rgba(15,23,42,0.9)"; ctx.fillRect(mx - lw*0.5, my - 9, lw, 18);
          ctx.fillStyle = "#fde047"; ctx.fillText(lbl, mx, my);
        }
      }
    });
  }

  if (typeof drawBuildModeHUD === "function") drawBuildModeHUD(W, H, light);
  if (typeof drawMapPlacementHUD === "function") drawMapPlacementHUD(W, H, light);
  if (typeof drawDirectEditHUD === "function") drawDirectEditHUD(W, H, light);
  if (typeof drawPathDrawHUD === "function") drawPathDrawHUD(W, H, light);

  ctx.restore();
  if (flying || walking || state.activeClash) requestRender();
  } catch (err) {
    window.__pcRenderStats.renderErrors = (window.__pcRenderStats.renderErrors || 0) + 1;
    if (typeof console !== "undefined" && console.warn) console.warn("Render frame warning:", err);
  } finally {
    const _frameT1 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    window.__pcRenderStats.lastFrameMs = Math.max(0, _frameT1 - _frameT0);
    window.__pcRenderStats.frameCount = (window.__pcRenderStats.frameCount || 0) + 1;
  }
}

