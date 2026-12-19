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
    interiorMep: true, mepXray: false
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

function renderLoop(now) {
  rafPending = false;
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
        ctx.font = "600 10px ui-monospace, SFMono-Regular, Consolas, monospace";
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)"; ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = "#67e8f9"; ctx.fillText(lb.text, p.x, p.y + 0.5);
        return;
      }
      const isSel = lb.id && lb.id === state.selectedId;
      const showSub = lb.sub && (isSel || effDist < 260);
      ctx.font = "600 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      const tw1 = ctx.measureText(lb.text).width;
      ctx.font = "500 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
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

      ctx.font = "600 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillStyle = (hc || isSel || lb.badgeHex) ? "#ffffff" : (light ? "#0f172a" : "#f8fafc");
      ctx.fillText(lb.text, p.x, showSub ? ry + 10.5 : ry + ph2 * 0.5 + 0.5);
      if (showSub) {
        ctx.font = "500 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
        ctx.fillStyle = (hc || isSel || lb.badgeHex) ? "rgba(255,255,255,0.92)" : (light ? "#475569" : "#94a3b8");
        ctx.fillText(lb.sub, p.x, ry + 22);
      }
    });
  }

  if (state.layers.parcel !== false && typeof drawPropertyBoundaryStakesHUD === "function") {
    const _profHud = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : null;
    drawPropertyBoundaryStakesHUD(ctx, projectPt2D, _profHud, W, H);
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
          ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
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
}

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
// Virtualized 3-Lens Nested BIM Object Tree Outliner (~69,400 Discrete Objects)
//   Lenses: 1) Spatial & Relational Assembly  2) Connected MEP Systems  3) Similar Type / BOM
// ============================================================================
let _propCatalog = null;
const _treeCache = { key: "", roots: [], nodeById: new Map(), partNodeIndex: new Map(), itemNodeIndex: new Map() };
const _treeExpandedByLens = {
  assembly: new Set(["asm:top:HOUSE", "asm:top:BARNS", "asm:top:SITE-UTIL"]),
  systems: new Set(["sys:ELEC", "sys:WATER", "sys:HVAC", "sys:SAN"]),
  similar: new Set(["sim:disc:FRAMING", "sim:disc:ENVELOPE", "sim:disc:MEP"]),
  clashes: new Set(["clash:rule:DEVICE_IN_OPENING", "clash:rule:RUN_THROUGH_OPENING", "clash:rule:RUN_THROUGH_STRUCTURE", "clash:rule:FLOATING_DEVICE", "clash:rule:EXPOSED_RUN"]),
  verify: new Set()
};
let _flatTreeRows = []; // Array of { node, depth, hasKids, isExp }
let _visStampKey = "";
let _isoStampKey = "";
const OT_ROW_H = 28;

const CAT_PIP_HEX = {
  FOOTING: "#94a3b8", STEM_WALL: "#94a3b8", FLOOR_SLAB: "#cbd5e1", SUBBASE: "#a8a29e", SITE_CIVIL: "#94a3b8",
  POST: "#d97706", BEAM: "#f59e0b", CARRIER: "#f59e0b", JOIST: "#d97706", SUBFLOOR: "#eab308",
  STUD: "#f59e0b", PLATE: "#d97706", TRUSS: "#f59e0b", PURLIN: "#eab308", GIRT: "#eab308", STAIR: "#d97706",
  ANCHOR_BOLT: "#a855f7", GUSSET: "#c084fc", CLIP: "#a855f7", BOLT: "#c084fc", HINGE: "#a855f7", HARDWARE: "#c084fc",
  SCREW_10: "#818cf8", ROOF_NAIL: "#818cf8", NAIL_8D: "#818cf8",
  ROOF_PANEL: "#ef4444", SHINGLE: "#64748b", STARTER_SHINGLE: "#475569", RIDGE_CAP: "#94a3b8",
  UNDERLAYMENT: "#38bdf8", OSB_SHEET: "#ca8a04", WALL_PANEL: "#f87171", GABLE_PANEL: "#f87171",
  SCREEN_PANEL: "#67e8f9", TRIM: "#e2e8f0", INT_WALL: "#e2e8f0", CEIL_LINER: "#cbd5e1",
  LINER_PANEL: "#e2e8f0", FINISH_FLOOR: "#b45309", VAPOR_INSUL: "#f472b6",
  DOOR: "#38bdf8", WINDOW: "#7dd3fc",
  MEP_PANEL: "#facc15", MEP_WIRE: "#fde047", MEP_DEVICE: "#fbbf24", MEP_LIGHT: "#fef08a",
  MEP_PLUMB: "#06b6d4", SITE_UTIL: "#06b6d4",
  MEP_HVAC: "#f97316", MEP: "#fb923c",
  CABINET: "#ec4899", APPLIANCE: "#f43f5e", FURNITURE: "#fb7185",
  FENCE_RUN: "#eab308", FARM_GATE: "#facc15",
  TREE_PINE: "#10b981", TREE_DECID: "#34d399"
};

function ensurePropertyCatalog() {
  if (_propCatalog) return _propCatalog;
  const raw = buildFullPropertyCatalog();
  const partsMap = (raw && (raw.partsMap || raw.catMap)) || new Map();
  const partsList = Array.from(partsMap.values());
  const childrenByRelId = new Map();
  const catCounts = new Map();
  const childCounts = new Map();

  for (let i = 0; i < partsList.length; i++) {
    const p = partsList[i];
    catCounts.set(p.cat, (catCounts.get(p.cat) || 0) + 1);
    if (p.relId && p.relId !== p.partId && partsMap.has(p.relId)) {
      // Guard against accidental cycles in relId chain
      let cur = partsMap.get(p.relId), cyc = false, guard = 0;
      while (cur && cur.relId && guard++ < 12) {
        if (cur.relId === p.partId) { cyc = true; break; }
        cur = partsMap.get(cur.relId);
      }
      if (!cyc) {
        let arr = childrenByRelId.get(p.relId);
        if (!arr) { arr = []; childrenByRelId.set(p.relId, arr); }
        arr.push(p);
        childCounts.set(p.relId, (childCounts.get(p.relId) || 0) + 1);
      }
    }
  }

  const fc = (raw && raw.fastCoords) || (raw && typeof raw.getFastenerSubarray === "function" ? raw.getFastenerSubarray() : []);
  const nFast = fc.length / 5;
  const grpRecs = ((raw && raw.fastGroups) || []).map((g, idx) => ({
    id: "FGRP:" + g.relPanelId,
    grpIdx: idx,
    parentId: g.parentId,
    relPanelId: g.relPanelId,
    cat: g.cat,
    labelPrefix: g.labelPrefix,
    dims: g.dims,
    mat: g.mat,
    attach: g.attach,
    count: 0,
    sx: 0, sy: 0, sz: 0,
    cx: 0, cy: 0, cz: 0, r: 0.4,
    coordOffsets: []
  }));

  for (let o = 0; o < fc.length; o += 5) {
    const gi = fc[o + 3];
    const rec = grpRecs[gi];
    if (!rec) continue;
    rec.sx += fc[o];
    rec.sy += fc[o + 1];
    rec.sz += fc[o + 2];
    rec.count++;
    rec.coordOffsets.push(o);
  }

  const fastByRelPanel = new Map();
  for (let i = 0; i < grpRecs.length; i++) {
    const rec = grpRecs[i];
    if (!rec.count) continue;
    rec.cx = rec.sx / rec.count;
    rec.cy = rec.sy / rec.count;
    rec.cz = rec.sz / rec.count;
    let maxD2 = 0.09;
    const offs = rec.coordOffsets;
    const step = offs.length > 32 ? Math.floor(offs.length / 16) : 1;
    for (let k = 0; k < offs.length; k += step) {
      const o = offs[k];
      const dx = fc[o] - rec.cx, dy = fc[o + 1] - rec.cy, dz = fc[o + 2] - rec.cz;
      const d2 = dx*dx + dy*dy + dz*dz;
      if (d2 > maxD2) maxD2 = d2;
    }
    rec.r = Math.sqrt(maxD2) + 0.35;
    catCounts.set(rec.cat, (catCounts.get(rec.cat) || 0) + rec.count);
    if (rec.relPanelId) {
      let arr = fastByRelPanel.get(rec.relPanelId);
      if (!arr) { arr = []; fastByRelPanel.set(rec.relPanelId, arr); }
      arr.push(rec);
      childCounts.set(rec.relPanelId, (childCounts.get(rec.relPanelId) || 0) + rec.count);
    }
  }

  _propCatalog = {
    partsMap,
    partsList,
    childrenByRelId,
    fastGroups: grpRecs.filter(r => r.count > 0),
    fastByRelPanel,
    fastCoords: fc,
    catCounts,
    childCounts,
    obbs: raw.obbs || [],
    openings: raw.openings || [],
    totalParts: partsList.length,
    totalFasteners: nFast,
    totalObjects: partsList.length + nFast
  };
  return _propCatalog;
}

function buildFastenerPartMetaFromCatalog(fGrp, seqIdx) {
  const cat = ensurePropertyCatalog();
  const fc = cat.fastCoords;
  let hitOff = -1;
  for (let i = 0; i < fGrp.coordOffsets.length; i++) {
    const o = fGrp.coordOffsets[i];
    if (fc[o + 4] === seqIdx) { hitOff = o; break; }
  }
  if (hitOff < 0 && fGrp.coordOffsets.length) hitOff = fGrp.coordOffsets[Math.min(fGrp.coordOffsets.length - 1, Math.max(0, seqIdx - 1))];
  const cx = hitOff >= 0 ? fc[hitOff] : fGrp.cx;
  const cy = hitOff >= 0 ? fc[hitOff + 1] : fGrp.cy;
  const cz = hitOff >= 0 ? fc[hitOff + 2] : fGrp.cz;
  return {
    partId: `${fGrp.relPanelId}::F-${seqIdx}`,
    parentId: fGrp.parentId,
    relId: fGrp.relPanelId,
    cat: fGrp.cat,
    name: `${fGrp.labelPrefix} #${seqIdx}`,
    code: fGrp.cat === "SCREW_10"
      ? "NFBA / MBMA Fastener Standard · #10-14 × 1-1/2\" EPDM Self-Drilling Screw"
      : (fGrp.cat === "ROOF_NAIL"
        ? "IRC R905.2.5 / R905.2.6 · 11-Ga (0.120\") × 1-1/4\" Hot-Dip Galvanized 3/8\"-Head Roofing Nail"
        : "IRC Table R602.3(1) · 8d (0.131\" × 2-1/2\") Structural Ring-Shank Nail"),
    dims: fGrp.dims,
    mat: fGrp.mat,
    fasteners: fGrp.attach,
    cx, cy, cz, nx: 0, ny: 0, nz: 1, isFastener: true
  };
}

function computeSeriesClusterName(rawName) {
  let s = String(rawName || "")
    .replace(/\s*\(of\s+\d+\)/gi, "")
    .replace(/,?\s*Course\s*#?\d+/gi, "")
    .replace(/\s*[—\-]?\s*Row\s*#?\d+,?\s*(Pine|Tree)\s*#?\d+/gi, " Pine")
    .replace(/\b(Bay|Zone|Section)\s*#?\d+\b/gi, "$1")
    .replace(/\b(Sheet|Panel|Plank|Board|Course)\s+[A-Z]{1,3}\d*-\d+\b/gi, "$1")
    .replace(/\b([NSEW]\d+-\d+)\b/g, "")
    .replace(/\s*#\d+\b/g, "")
    .replace(/,\s*(Shingle|Panel|Plank|Board)\b/gi, " $1")
    .replace(/\b(\w+)\s+\1\b/gi, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  return s || rawName;
}

function maybeClusterSiblingNodes(nodes, idPrefix, forceCluster) {
  const allow = forceCluster !== undefined ? forceCluster : state.treeClusterSimilar;
  if (!allow || nodes.length < 3) return nodes;
  const buckets = new Map();
  const order = [];
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    if (nd.kind !== "part" || !nd.partMeta) {
      order.push({ single: nd });
      continue;
    }
    const series = computeSeriesClusterName(nd.partMeta.name);
    const key = nd.partMeta.cat + "||" + series;
    let b = buckets.get(key);
    if (!b) {
      b = { key, cat: nd.partMeta.cat, series, items: [] };
      buckets.set(key, b);
      order.push({ bucket: b });
    }
    b.items.push(nd);
  }
  const out = [];
  let cSeq = 0;
  for (let i = 0; i < order.length; i++) {
    const entry = order[i];
    if (entry.single) { out.push(entry.single); continue; }
    const b = entry.bucket;
    if (b.items.length < 3) {
      for (let j = 0; j < b.items.length; j++) out.push(b.items[j]);
    } else {
      cSeq++;
      out.push({
        id: `${idPrefix}:clus:${cSeq}:${b.cat}`,
        kind: "cluster",
        label: `${b.items.length}× ${b.series}`,
        cat: b.cat,
        pipHex: CAT_PIP_HEX[b.cat] || "#38bdf8",
        isAttached: !!b.items[0].isAttached,
        children: b.items
      });
    }
  }
  return out;
}

function ensureLazyFastenerChildren(fgrpNode) {
  if (!fgrpNode || fgrpNode.kind !== "fgrp" || (fgrpNode.children && fgrpNode.children.length)) return fgrpNode.children || [];
  const cat = ensurePropertyCatalog();
  const fc = cat.fastCoords;
  const fg = fgrpNode.fGrp;
  const kids = [];
  for (let i = 0; i < fg.coordOffsets.length; i++) {
    const o = fg.coordOffsets[i];
    const seq = fc[o + 4];
    const hx = fc[o], hy = fc[o + 1], hz = fc[o + 2];
    kids.push({
      id: `${fgrpNode.id}:F-${seq}`,
      kind: "fast",
      targetId: `${fg.relPanelId}::F-${seq}`,
      label: `${fg.labelPrefix} #${seq}`,
      cat: fg.cat,
      pipHex: CAT_PIP_HEX[fg.cat] || "#818cf8",
      isAttached: true,
      fGrp: fg,
      fastSeq: seq,
      fastPt: [hx, hy, hz],
      cx: hx, cy: hy, cz: hz, r: 0.35,
      qty: 1,
      parentNode: fgrpNode,
      searchText: `${fg.labelPrefix} #${seq} ${fg.cat} ${fg.dims}`.toLowerCase()
    });
  }
  fgrpNode.children = kids;
  kids.forEach(k => _treeCache.nodeById.set(k.id, k));
  return kids;
}

function finalizeTreeBranch(node, parentNode = null) {
  node.parentNode = parentNode;
  _treeCache.nodeById.set(node.id, node);
  if (node.itemId && !_treeCache.itemNodeIndex.has(node.itemId)) {
    _treeCache.itemNodeIndex.set(node.itemId, node);
  }
  if (node.kind === "part" && node.partMeta) {
    if (!_treeCache.partNodeIndex.has(node.partMeta.partId)) {
      _treeCache.partNodeIndex.set(node.partMeta.partId, node);
    }
  } else if (node.kind === "fgrp" && node.fGrp) {
    if (!_treeCache.partNodeIndex.has(node.fGrp.id)) {
      _treeCache.partNodeIndex.set(node.fGrp.id, node);
    }
  }

  if (node.kind === "clash") {
    const c = node.clash;
    node.qty = 1;
    node.cx = c.pt[0]; node.cy = c.pt[1]; node.cz = c.pt[2]; node.r = 3.0;
    node.previewPartIds = c.bPid ? [c.aPid, c.bPid] : [c.aPid];
    node.searchText = `${c.aName} ${c.bLabel} ${c.rule} ${c.sev} ${c.zone} ${c.desc}`.toLowerCase();
    return node;
  }

  if (node.kind === "fgrp") {
    const fg = node.fGrp;
    node.qty = fg.count;
    node.cx = fg.cx; node.cy = fg.cy; node.cz = fg.cz; node.r = fg.r;
    node.previewPartIds = fg.relPanelId ? [fg.relPanelId] : [];
    node.searchText = `${node.label} ${fg.cat} ${PART_CAT_LABELS[fg.cat]||""} ${fg.dims} ${fg.mat}`.toLowerCase();
    return node;
  }

  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) finalizeTreeBranch(kids[i], node);

  if (node.kind === "part") {
    const pm = node.partMeta;
    let qty = 1;
    for (let i = 0; i < kids.length; i++) qty += kids[i].qty;
    node.qty = qty;
    node.cx = pm.cx; node.cy = pm.cy; node.cz = pm.cz; node.r = Math.max(0.4, pm.r || 1.2);
    node.previewPartIds = [pm.partId];
    node.searchText = `${pm.name} ${pm.partId} ${pm.cat} ${PART_CAT_LABELS[pm.cat]||""} ${pm.dims} ${pm.mat} ${pm.code}`.toLowerCase();
    return node;
  }

  // Folder / Cluster / Root roll-up
  let qty = 0, sx = 0, sy = 0, sz = 0, wSum = 0;
  const prev = [];
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    qty += c.qty;
    const w = Math.max(1, c.qty);
    if (c.cx !== undefined) { sx += c.cx * w; sy += c.cy * w; sz += c.cz * w; wSum += w; }
    if (prev.length < 180 && c.previewPartIds) {
      for (let j = 0; j < c.previewPartIds.length && prev.length < 180; j++) prev.push(c.previewPartIds[j]);
    }
  }
  node.qty = qty;
  if (wSum > 0) {
    node.cx = sx / wSum; node.cy = sy / wSum; node.cz = sz / wSum;
    let maxR = 1.5;
    for (let i = 0; i < kids.length; i++) {
      const c = kids[i];
      if (c.cx !== undefined) {
        const d = Math.hypot(c.cx - node.cx, c.cy - node.cy, c.cz - node.cz) + (c.r || 1.0);
        if (d > maxR) maxR = d;
      }
    }
    node.r = maxR;
  } else {
    node.cx = -225; node.cy = 695; node.cz = 4; node.r = 120;
  }
  node.previewPartIds = prev;
  node.searchText = `${node.label} ${node.itemId || ""} ${node.cat ? (PART_CAT_LABELS[node.cat] || node.cat) : ""}`.toLowerCase();
  return node;
}

function makePartNodeRecursive(pm, idPrefix, isAttached, visitedSet, includeRelChildren = true) {
  const cat = ensurePropertyCatalog();
  if (visitedSet.has(pm.partId)) return null;
  visitedSet.add(pm.partId);
  const nodeId = `${idPrefix}:part:${pm.partId}`;
  const childNodes = [];
  if (includeRelChildren) {
    const relKids = cat.childrenByRelId.get(pm.partId);
    if (relKids && relKids.length) {
      const builtRel = [];
      for (let i = 0; i < relKids.length; i++) {
        const cn = makePartNodeRecursive(relKids[i], nodeId, true, visitedSet, true);
        if (cn) builtRel.push(cn);
      }
      const clusteredRel = maybeClusterSiblingNodes(builtRel, nodeId + ":rel");
      for (let i = 0; i < clusteredRel.length; i++) childNodes.push(clusteredRel[i]);
    }
  }
  const fGrps = cat.fastByRelPanel.get(pm.partId);
  if (fGrps && fGrps.length) {
    for (let i = 0; i < fGrps.length; i++) {
      const fg = fGrps[i];
      const catShort = fg.cat === "SCREW_10" ? "#10-14 EPDM Self-Drilling Screws" : (fg.cat === "ROOF_NAIL" ? "1-1/4\" HDG Roofing Nails" : "8d Ring-Shank Structural Nails");
      childNodes.push({
        id: `${nodeId}:fgrp:${fg.grpIdx}`,
        kind: "fgrp",
        label: `${fg.count}× ${catShort}`,
        cat: fg.cat,
        pipHex: CAT_PIP_HEX[fg.cat] || "#818cf8",
        isAttached: true,
        fGrp: fg,
        hasLazyFast: true,
        children: null
      });
    }
  }
  return {
    id: nodeId,
    kind: "part",
    label: pm.name,
    cat: pm.cat,
    pipHex: CAT_PIP_HEX[pm.cat] || "#38bdf8",
    isAttached: !!isAttached,
    partMeta: pm,
    children: childNodes
  };
}

const ARCH_DISCIPLINE_BUCKETS = [
  { key: "FOUND", label: "Foundation, Slabs & Sub-Base", hex: "#94a3b8", cats: new Set(["FOOTING", "STEM_WALL", "ANCHOR_BOLT", "SUBBASE", "VAPOR_INSUL", "FLOOR_SLAB"]) },
  { key: "FRAME", label: "Structural Framing, Trusses & Subfloor", hex: "#f59e0b", cats: new Set(["POST", "BEAM", "CARRIER", "JOIST", "SUBFLOOR", "STUD", "PLATE", "TRUSS", "PURLIN", "GIRT", "GUSSET", "CLIP", "BOLT", "STAIR"]) },
  { key: "ENV",   label: "Walls, Ceilings, Siding & Roofing", hex: "#ef4444", cats: new Set(["OSB_SHEET", "UNDERLAYMENT", "WALL_PANEL", "GABLE_PANEL", "STARTER_SHINGLE", "SHINGLE", "RIDGE_CAP", "ROOF_PANEL", "TRIM", "INT_WALL", "CEIL_LINER", "LINER_PANEL", "FINISH_FLOOR"]) },
  { key: "OPEN",  label: "Doors, Windows & Architectural Hardware", hex: "#38bdf8", cats: new Set(["DOOR", "WINDOW", "SCREEN_PANEL", "HINGE", "HARDWARE"]) },
  { key: "ELEC",  label: "Electrical, Lighting & Controls", hex: "#facc15", cats: new Set(["MEP_PANEL", "MEP_WIRE", "MEP_DEVICE", "MEP_LIGHT"]) },
  { key: "PLUMB", label: "Plumbing, Water, HVAC & LP Gas", hex: "#06b6d4", cats: new Set(["MEP_PLUMB", "MEP_HVAC", "MEP"]) },
  { key: "FURN",  label: "Cabinetry, Appliances & Furnishings", hex: "#ec4899", cats: new Set(["CABINET", "APPLIANCE", "FURNITURE"]) },
  { key: "SITE",  label: "Exterior Site, Approach & Landscaping", hex: "#10b981", cats: new Set(["SITE_CIVIL", "SITE_UTIL", "TREE_PINE", "TREE_DECID", "FENCE_RUN", "FARM_GATE"]) }
];

function buildZoneDisciplineSubfolders(rootParts, idPrefix, visitedSet) {
  const buckets = ARCH_DISCIPLINE_BUCKETS.map(b => ({ spec: b, nodes: [] }));
  const fallback = [];
  for (let i = 0; i < rootParts.length; i++) {
    const pm = rootParts[i];
    const pNode = makePartNodeRecursive(pm, idPrefix, false, visitedSet, true);
    if (!pNode) continue;
    let placed = false;
    for (let j = 0; j < buckets.length; j++) {
      if (buckets[j].spec.cats.has(pm.cat)) {
        buckets[j].nodes.push(pNode);
        placed = true;
        break;
      }
    }
    if (!placed) fallback.push(pNode);
  }
  const folders = [];
  for (let j = 0; j < buckets.length; j++) {
    const bk = buckets[j];
    if (!bk.nodes.length) continue;
    const secId = `${idPrefix}:sec:${bk.spec.key}`;
    folders.push({
      id: secId,
      kind: "group",
      label: bk.spec.label,
      pipHex: bk.spec.hex,
      children: maybeClusterSiblingNodes(bk.nodes, secId)
    });
  }
  if (fallback.length) {
    const secId = `${idPrefix}:sec:OTHER`;
    folders.push({ id: secId, kind: "group", label: "Additional Components", pipHex: "#94a3b8", children: maybeClusterSiblingNodes(fallback, secId) });
  }
  return folders;
}

function buildAssemblyLensRoots() {
  const cat = ensurePropertyCatalog();
  const visited = new Set();
  const rootsByParent = new Map();
  for (let i = 0; i < cat.partsList.length; i++) {
    const p = cat.partsList[i];
    if (p.relId && p.relId !== p.partId && cat.partsMap.has(p.relId)) continue;
    let arr = rootsByParent.get(p.parentId);
    if (!arr) { arr = []; rootsByParent.set(p.parentId, arr); }
    arr.push(p);
  }

  const roots = [];
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const rooms = typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [];
  const roomsByStruct = new Map();
  rooms.forEach(rm => {
    const sid = rm.structureId || "";
    if (!sid) return;
    let arr = roomsByStruct.get(sid);
    if (!arr) { arr = []; roomsByStruct.set(sid, arr); }
    arr.push(rm);
  });

  // 1. Dynamic Buildings & Rooms from active property registry
  const buildingNodes = [];
  structs.forEach((s, idx) => {
    const sid = s.id || `STR-${idx + 1}`;
    const directParts = rootsByParent.get(sid) || [];
    rootsByParent.delete(sid);
    const sRooms = roomsByStruct.get(sid) || [];
    const roomChildren = [];
    sRooms.forEach(rm => {
      const rList = rootsByParent.get(rm.id) || [];
      rootsByParent.delete(rm.id);
      if (!rList.length) return;
      roomChildren.push({
        id: `asm:room:${rm.id}`,
        kind: "group",
        itemId: rm.id,
        structKey: sid,
        label: rm.name || rm.id,
        pipHex: rm.level === "B1" ? "#94a3b8" : "#38bdf8",
        children: buildZoneDisciplineSubfolders(rList, `asm:${rm.id}`, visited)
      });
    });
    const directFolders = directParts.length ? buildZoneDisciplineSubfolders(directParts, `asm:${sid}`, visited) : [];
    const children = [...roomChildren, ...directFolders];
    if (!children.length) return;
    const isAccessory = /barn|garage|shop|shed|shelter|outbuilding/i.test(`${s.category || ""} ${s.name || ""}`);
    buildingNodes.push({
      id: `asm:bldg:${sid}`,
      kind: "root",
      itemId: sid,
      structKey: sid,
      wholeHideId: "STRUCT:" + sid,
      label: s.name || (typeof ITEMS !== "undefined" && ITEMS[sid] ? ITEMS[sid].name : sid),
      pipHex: isAccessory ? "#ef4444" : "#38bdf8",
      children
    });
  });

  if (buildingNodes.length) {
    roots.push(...buildingNodes);
  }

  // 2. Site Utilities (Well, Water, Septic, Fuel, Electric Service)
  const utilSpecs = [
    ["UTIL-POWER",  "Power & Electric Lines", "#facc15"],
    ["UTIL-WELL",   "Water Well & Pump", "#38bdf8"],
    ["WATER-BLUE",  "Year-Round Water Lines", "#0284c7"],
    ["WATER-RED",   "Seasonal Water Lines", "#ef4444"],
    ["UTIL-SEPTIC", "Septic System", "#10b981"],
    ["UTIL-LP",     "Propane & Fuel Lines", "#f97316"]
  ];
  const utilFolders = [];
  utilSpecs.forEach(([uId, uLbl, uHex]) => {
    const uList = rootsByParent.get(uId) || [];
    rootsByParent.delete(uId);
    if (!uList.length) return;
    const uNodes = uList.map(p => makePartNodeRecursive(p, `asm:${uId}`, false, visited, true)).filter(Boolean);
    utilFolders.push({
      id: `asm:util:${uId}`,
      kind: "group",
      itemId: uId,
      label: uLbl,
      pipHex: uHex,
      children: maybeClusterSiblingNodes(uNodes, `asm:${uId}`)
    });
  });

  // 3. Fences, Trees, Driveways & Yard Features
  const yardChildren = [...utilFolders];
  const landParts = rootsByParent.get("LAND-PINES") || [];
  rootsByParent.delete("LAND-PINES");
  const fenceNodes = [], treeNodes = [], yardParts = [];
  landParts.forEach(p => {
    const node = makePartNodeRecursive(p, "asm:LAND", false, visited, true);
    if (!node) return;
    if (p.cat === "FENCE_RUN" || p.cat === "FARM_GATE") fenceNodes.push(node);
    else if (p.cat === "TREE_PINE" || p.cat === "TREE_DECID") treeNodes.push(node);
    else yardParts.push(node);
  });
  if (fenceNodes.length) {
    yardChildren.push({ id: "asm:yard:FENCES", kind: "group", label: "Fences & Gates", pipHex: "#eab308", children: maybeClusterSiblingNodes(fenceNodes, "asm:FENCES") });
  }
  if (treeNodes.length) {
    yardChildren.push({ id: "asm:yard:TREES", kind: "group", label: "Trees & Woods", pipHex: "#10b981", children: maybeClusterSiblingNodes(treeNodes, "asm:TREES") });
  }

  const remainingKeys = Array.from(rootsByParent.keys());
  remainingKeys.forEach(parentKey => {
    const remList = rootsByParent.get(parentKey) || [];
    rootsByParent.delete(parentKey);
    if (!remList.length) return;
    const nodes = remList.map(p => makePartNodeRecursive(p, `asm:${parentKey}`, false, visited, true)).filter(Boolean);
    if (!nodes.length) return;
    const itemName = (typeof ITEMS !== "undefined" && ITEMS[parentKey] && ITEMS[parentKey].name)
      ? ITEMS[parentKey].name
      : (parentKey === "SITE-CIVIL" ? "Driveways & Drainage" : parentKey);
    yardChildren.push({
      id: `asm:rem:${parentKey}`,
      kind: "group",
      itemId: (typeof ITEMS !== "undefined" && ITEMS[parentKey]) ? parentKey : undefined,
      label: itemName,
      pipHex: "#94a3b8",
      children: maybeClusterSiblingNodes(nodes, `asm:${parentKey}`)
    });
  });

  if (yardParts.length) {
    yardChildren.push({ id: "asm:yard:OTHER", kind: "group", label: "Grounds & Landscape", pipHex: "#10b981", children: yardParts });
  }

  if (yardChildren.length) {
    roots.push({
      id: "asm:top:YARD-UTILS",
      kind: "root",
      label: "Yard, Fences & Utilities",
      pipHex: "#06b6d4",
      children: yardChildren
    });
  }

  return roots;
}

function classifyMepSystemKey(pm) {
  const pid = pm.partId || "", pnt = pm.parentId || "", cat = pm.cat || "";
  const txt = `${pid} ${pm.name} ${pm.code} ${pm.mat}`.toLowerCase();
  if (pnt === "UTIL-POWER" || cat === "MEP_PANEL" || cat === "MEP_WIRE" || cat === "MEP_DEVICE" || cat === "MEP_LIGHT") return "ELEC";
  if (pnt === "STR-08" && cat === "SITE_UTIL") return "ELEC";
  if (pnt === "UTIL-LP" || cat === "MEP_HVAC" || cat === "MEP") return "HVAC";
  if (pnt === "UTIL-SEPTIC") return "SAN";
  if (pnt === "UTIL-WELL" || pnt === "WATER-BLUE" || pnt === "WATER-RED") return "WATER";
  if (cat === "SITE_CIVIL" && /culvert/i.test(txt)) return "SAN";
  if (cat === "APPLIANCE") {
    if (/furnace|woodstove|fireplace|dryer|range|hood|ac|mini-split|grill/i.test(txt)) return "HVAC";
    if (/water heater|washer|dishwasher|softener/i.test(txt)) return "WATER";
    if (/compressor|freezer|fridge|refrigerator/i.test(txt)) return "ELEC";
  }
  if (cat === "MEP_PLUMB") {
    if (/\blp\b|propane|black-iron|csst|gascock|gas line|gas shutoff/i.test(txt)) return "HVAC";
    if (/dwv|sanitary|sewer|vent stack|soil|p-trap|cleanout|toilet|wc|urinal|sump|gutter|downspout|trench-drain|floor drain/i.test(txt)) return "SAN";
    return "WATER";
  }
  return null;
}

function buildSystemsLensRoots() {
  const cat = ensurePropertyCatalog();
  const sysParts = { ELEC: [], WATER: [], HVAC: [], SAN: [] };
  const sysSet = new Set();

  for (let i = 0; i < cat.partsList.length; i++) {
    const pm = cat.partsList[i];
    const sk = classifyMepSystemKey(pm);
    if (sk) {
      sysParts[sk].push(pm);
      sysSet.add(pm.partId);
    }
  }

  const buildSysSubtreeList = (list, prefix, visited) => {
    const localSet = new Set(list.map(p => p.partId));
    const topList = list.filter(p => !p.relId || !localSet.has(p.relId));
    const nodes = [];
    for (let i = 0; i < topList.length; i++) {
      const n = makePartNodeRecursive(topList[i], prefix, false, visited, true);
      if (n) nodes.push(n);
    }
    return maybeClusterSiblingNodes(nodes, prefix);
  };

  // System 1: Electrical Power Distribution
  const vElec = new Set();
  const elecGrid = sysParts.ELEC.filter(p => p.parentId === "UTIL-POWER");
  const elecMtr02 = sysParts.ELEC.filter(p => p.parentId === "STR-08" || p.parentId === "STR-07");
  const elecHouse = sysParts.ELEC.filter(p => (p.parentId || "").startsWith("RM-"));
  const elecBarns = sysParts.ELEC.filter(p => /^STR-0[234569]$|^STR-11$/.test(p.parentId || ""));

  const houseBySub = [
    ["GAR", "Main Service Entrance & Primary Distribution Panel Zone", elecHouse.filter(p => p.parentId === "RM-GARAGE")],
    ["B1",  "Lower Level & Sub-Panel Circuits", elecHouse.filter(p => (p.parentId || "").startsWith("RM-LL"))],
    ["L1",  "Main Level Living, Kitchen, Baths & Bedroom Branch Circuits", elecHouse.filter(p => p.parentId !== "RM-GARAGE" && !(p.parentId || "").startsWith("RM-LL"))]
  ].filter(x => x[2].length > 0).map(([k, lbl, arr]) => ({
    id: `sys:ELEC:HOUSE:${k}`, kind: "group", structKey: "HOUSE", label: lbl, pipHex: "#fde047",
    children: buildSysSubtreeList(arr, `sys:ELEC:H:${k}`, vElec)
  }));

  const barnElecGroups = new Map();
  elecBarns.forEach(p => {
    let a = barnElecGroups.get(p.parentId);
    if (!a) { a = []; barnElecGroups.set(p.parentId, a); }
    a.push(p);
  });
  const barnElecNodes = Array.from(barnElecGroups.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([bId, arr]) => ({
    id: `sys:ELEC:BARN:${bId}`, kind: "group", itemId: bId, structKey: bId,
    label: `${ITEMS[bId] ? ITEMS[bId].name : bId} Sub-Panel & Circuits`, pipHex: "#fbbf24",
    children: buildSysSubtreeList(arr, `sys:ELEC:${bId}`, vElec)
  }));

  const sysElecRoot = {
    id: "sys:ELEC",
    kind: "root",
    label: "⚡ Electrical Panels & Wiring",
    pipHex: "#facc15",
    children: [
      { id: "sys:ELEC:GRID", kind: "group", itemId: "UTIL-POWER", label: "Utility Service & Feeders", pipHex: "#facc15", children: buildSysSubtreeList(elecGrid, "sys:ELEC:GRID", vElec) },
      { id: "sys:ELEC:MTR01-HOUSE", kind: "group", structKey: "HOUSE", label: "Main Electrical Service & Residence", pipHex: "#fde047", children: houseBySub },
      { id: "sys:ELEC:MTR01-BARNS", kind: "group", label: "Outbuilding Sub-Panels", pipHex: "#fbbf24", children: barnElecNodes },
      { id: "sys:ELEC:MTR02-STR08", kind: "group", itemId: "STR-08", structKey: "STR-08", label: "Secondary Utility Service", pipHex: "#f59e0b", children: buildSysSubtreeList(elecMtr02, "sys:ELEC:MTR02", vElec) }
    ].filter(g => g.children && g.children.length > 0)
  };

  // System 2: Potable Well, Hot/Cold Water & Pasture Hydraulics
  const vWat = new Set();
  const watWell = sysParts.WATER.filter(p => p.parentId === "UTIL-WELL");
  const watB1   = sysParts.WATER.filter(p => (p.parentId || "").startsWith("RM-LL"));
  const watL1   = sysParts.WATER.filter(p => (p.parentId || "").startsWith("RM-") && !(p.parentId || "").startsWith("RM-LL"));
  const watBlue = sysParts.WATER.filter(p => p.parentId === "WATER-BLUE" || /^STR-0/.test(p.parentId || ""));
  const watRed  = sysParts.WATER.filter(p => p.parentId === "WATER-RED");

  const sysWaterRoot = {
    id: "sys:WATER",
    kind: "root",
    label: "💧 Potable Well, Hot/Cold Water & Site Hydraulics",
    pipHex: "#38bdf8",
    children: [
      { id: "sys:WAT:WELL", kind: "group", itemId: "UTIL-WELL", label: "Source: Deep Drilled Well, Casing, Screen & Aquifer Strata", pipHex: "#38bdf8", children: buildSysSubtreeList(watWell, "sys:WAT:WELL", vWat) },
      { id: "sys:WAT:B1",   kind: "group", itemId: "RM-LL-MECH", structKey: "HOUSE", label: "Lower Level Well Entry, Pressure Tank, Backflow & Water Heater", pipHex: "#06b6d4", children: buildSysSubtreeList(watB1, "sys:WAT:B1", vWat) },
      { id: "sys:WAT:L1",   kind: "group", structKey: "HOUSE", label: "Main Level Cold/Hot Supply Zones, Fixtures & Hose Bibbs", pipHex: "#0ea5e9", children: buildSysSubtreeList(watL1, "sys:WAT:L1", vWat) },
      { id: "sys:WAT:BLUE", kind: "group", itemId: "WATER-BLUE", label: "Year-Round Frost-Free Yard Mains & Yard Hydrants (Blue)", pipHex: "#0284c7", children: buildSysSubtreeList(watBlue, "sys:WAT:BLUE", vWat) },
      { id: "sys:WAT:RED",  kind: "group", itemId: "WATER-RED", label: "Seasonal Site Water Mains, Laterals & Risers (Red)", pipHex: "#ef4444", children: buildSysSubtreeList(watRed, "sys:WAT:RED", vWat) }
    ].filter(g => g.children && g.children.length > 0)
  };

  // System 3: Fuel Gas, Forced-Air HVAC & Exhaust Ventilation
  const vHvac = new Set();
  const hvLpSite = sysParts.HVAC.filter(p => p.parentId === "UTIL-LP");
  const hvGasPip = sysParts.HVAC.filter(p => p.cat === "MEP_PLUMB");
  const hvHouse  = sysParts.HVAC.filter(p => (p.parentId || "").startsWith("RM-") && p.cat !== "MEP_PLUMB");
  const hvBarns  = sysParts.HVAC.filter(p => /^STR-/.test(p.parentId || "") && p.cat !== "MEP_PLUMB");

  const sysHvacRoot = {
    id: "sys:HVAC",
    kind: "root",
    label: "🔥 Fuel Gas Storage, Forced-Air HVAC & Exhaust Ventilation",
    pipHex: "#f97316",
    children: [
      { id: "sys:HV:LP",    kind: "group", itemId: "UTIL-LP", label: "Fuel Storage Tanks & Buried Yard Supply Lines", pipHex: "#f97316", children: buildSysSubtreeList(hvLpSite, "sys:HV:LP", vHvac) },
      { id: "sys:HV:GAS",   kind: "group", structKey: "HOUSE", label: "Interior Black-Iron / CSST Fuel Manifold, Branches & Valves", pipHex: "#fb923c", children: buildSysSubtreeList(hvGasPip, "sys:HV:GAS", vHvac) },
      { id: "sys:HV:HOUSE", kind: "group", structKey: "HOUSE", label: "Residence Furnaces, Supply/Return Trunks, Registers & Exhaust", pipHex: "#fdba74", children: buildSysSubtreeList(hvHouse, "sys:HV:HOUSE", vHvac) },
      { id: "sys:HV:BARNS", kind: "group", itemId: "STR-02", label: "Outbuilding Heating & Ridge/Gable Ventilation", pipHex: "#ea580c", children: buildSysSubtreeList(hvBarns, "sys:HV:BARNS", vHvac) }
    ].filter(g => g.children && g.children.length > 0)
  };

  // System 4: Sanitary DWV, Septic Drainfield & Storm Drainage
  const vSan = new Set();
  const sanSeptic = sysParts.SAN.filter(p => p.parentId === "UTIL-SEPTIC");
  const sanHouse  = sysParts.SAN.filter(p => (p.parentId || "").startsWith("RM-") && !/gutter|downspout|trench-drain/i.test(p.partId + " " + p.name));
  const sanStorm  = sysParts.SAN.filter(p => p.parentId !== "UTIL-SEPTIC" && !((p.parentId || "").startsWith("RM-") && !/gutter|downspout|trench-drain/i.test(p.partId + " " + p.name)));

  const sysSanRoot = {
    id: "sys:SAN",
    kind: "root",
    label: "♻️ Sanitary DWV Stacks, Septic Drainfield & Storm Drainage",
    pipHex: "#10b981",
    children: [
      { id: "sys:SAN:SEPTIC", kind: "group", itemId: "UTIL-SEPTIC", label: "Two-Chamber Septic Tank, D-Box & Leach Laterals", pipHex: "#10b981", children: buildSysSubtreeList(sanSeptic, "sys:SAN:SEPTIC", vSan) },
      { id: "sys:SAN:DWV",    kind: "group", structKey: "HOUSE", label: "Residence Sanitary DWV Soil/Vent Stacks, Traps & Sump", pipHex: "#34d399", children: buildSysSubtreeList(sanHouse, "sys:SAN:DWV", vSan) },
      { id: "sys:SAN:STORM",  kind: "group", label: "Roof Gutters, Downspouts, Floor Drains & Ditch Culverts", pipHex: "#6ee7b7", children: buildSysSubtreeList(sanStorm, "sys:SAN:STORM", vSan) }
    ].filter(g => g.children && g.children.length > 0)
  };

  return [sysElecRoot, sysWaterRoot, sysHvacRoot, sysSanRoot].filter(r => r.children.length > 0);
}

const SIMILAR_DISCIPLINES = [
  { id: "FRAMING",  label: "Structural Framing, Foundations & Slabs", hex: "#f59e0b", cats: new Set(["FOOTING", "STEM_WALL", "SUBBASE", "FLOOR_SLAB", "POST", "BEAM", "CARRIER", "JOIST", "SUBFLOOR", "STUD", "PLATE", "TRUSS", "PURLIN", "GIRT", "STAIR"]) },
  { id: "ENVELOPE", label: "Roofing, Siding, Sheathing & Interior Finishes", hex: "#ef4444", cats: new Set(["OSB_SHEET", "UNDERLAYMENT", "VAPOR_INSUL", "STARTER_SHINGLE", "SHINGLE", "RIDGE_CAP", "ROOF_PANEL", "WALL_PANEL", "GABLE_PANEL", "TRIM", "INT_WALL", "CEIL_LINER", "LINER_PANEL", "FINISH_FLOOR"]) },
  { id: "OPENINGS", label: "Doors, Windows, Cabinetry & Furnishings", hex: "#38bdf8", cats: new Set(["DOOR", "WINDOW", "SCREEN_PANEL", "CABINET", "APPLIANCE", "FURNITURE"]) },
  { id: "FASTEN",   label: "Fasteners, Bolts, Clips, Hinges & Connectors", hex: "#a855f7", cats: new Set(["SCREW_10", "ROOF_NAIL", "NAIL_8D", "ANCHOR_BOLT", "GUSSET", "CLIP", "BOLT", "HINGE", "HARDWARE"]) },
  { id: "MEP",      label: "MEP Electrical, Plumbing, Water & HVAC", hex: "#06b6d4", cats: new Set(["MEP_PANEL", "MEP_WIRE", "MEP_DEVICE", "MEP_LIGHT", "MEP_PLUMB", "MEP_HVAC", "MEP"]) },
  { id: "SITE",     label: "Site Civil, Rotational Fencing, Utilities & Forestry", hex: "#10b981", cats: new Set(["SITE_CIVIL", "SITE_UTIL", "FENCE_RUN", "FARM_GATE", "TREE_PINE", "TREE_DECID"]) }
];

function zoneLabelForParentId(pid) {
  if (!pid) return "Property Site";
  if (pid.startsWith("RM-")) return `STR-01 House — ${ITEMS[pid] ? ITEMS[pid].name : pid}`;
  return ITEMS[pid] ? ITEMS[pid].name : pid;
}

function buildSimilarLensRoots() {
  const cat = ensurePropertyCatalog();
  const activeSk = state.treeSimilarScope === "bldg" ? (getSelectedStructKey() || "HOUSE") : null;
  const inScope = (parentId) => {
    if (!activeSk) return true;
    return structKeyForParentId(parentId) === activeSk || parentId === activeSk;
  };

  // Group parts by cat -> specSeries -> parentZone
  const byCat = new Map();
  for (let i = 0; i < cat.partsList.length; i++) {
    const pm = cat.partsList[i];
    if (!inScope(pm.parentId)) continue;
    let cMap = byCat.get(pm.cat);
    if (!cMap) { cMap = { parts: [], fGrps: [] }; byCat.set(pm.cat, cMap); }
    cMap.parts.push(pm);
  }
  for (let i = 0; i < cat.fastGroups.length; i++) {
    const fg = cat.fastGroups[i];
    if (!inScope(fg.parentId)) continue;
    let cMap = byCat.get(fg.cat);
    if (!cMap) { cMap = { parts: [], fGrps: [] }; byCat.set(fg.cat, cMap); }
    cMap.fGrps.push(fg);
  }

  const roots = [];
  SIMILAR_DISCIPLINES.forEach(disc => {
    const catNodes = [];
    disc.cats.forEach(catKey => {
      const bucket = byCat.get(catKey);
      if (!bucket || (!bucket.parts.length && !bucket.fGrps.length)) return;
      const catTitle = PART_CAT_LABELS[catKey] || catKey;

      if (bucket.fGrps.length && !bucket.parts.length) {
        // Fastener BOM Category -> grouped by Building/Zone -> Fastener Group -> Lazy Screws/Nails
        const byZone = new Map();
        bucket.fGrps.forEach(fg => {
          const zKey = fg.parentId;
          let zArr = byZone.get(zKey);
          if (!zArr) { zArr = []; byZone.set(zKey, zArr); }
          zArr.push({
            id: `sim:fgrp:${fg.grpIdx}`,
            kind: "fgrp",
            label: `${fg.labelPrefix} (${fg.count})`,
            cat: fg.cat,
            pipHex: CAT_PIP_HEX[fg.cat] || "#818cf8",
            isAttached: false,
            fGrp: fg,
            hasLazyFast: true,
            children: null
          });
        });
        const zoneChildren = Array.from(byZone.entries()).map(([zId, fNodes]) => ({
          id: `sim:cat:${catKey}:zone:${zId}`,
          kind: "group",
          itemId: ITEMS[zId] ? zId : undefined,
          label: zoneLabelForParentId(zId),
          pipHex: CAT_PIP_HEX[catKey] || disc.hex,
          children: fNodes
        }));
        catNodes.push({
          id: `sim:cat:${catKey}`,
          kind: "group",
          cat: catKey,
          label: catTitle,
          pipHex: CAT_PIP_HEX[catKey] || disc.hex,
          children: zoneChildren.length === 1 ? zoneChildren[0].children : zoneChildren
        });
        return;
      }

      // Group parts in this category by normalized specification series
      const bySeries = new Map();
      for (let i = 0; i < bucket.parts.length; i++) {
        const pm = bucket.parts[i];
        const sKey = computeSeriesClusterName(pm.name);
        let sArr = bySeries.get(sKey);
        if (!sArr) { sArr = []; bySeries.set(sKey, sArr); }
        sArr.push(pm);
      }

      const seriesNodes = [];
      let sIdx = 0;
      bySeries.forEach((pArr, sLabel) => {
        sIdx++;
        const leafNodes = pArr.map(pm => ({
          id: `sim:part:${pm.partId}`,
          kind: "part",
          label: pm.name,
          cat: pm.cat,
          pipHex: CAT_PIP_HEX[pm.cat] || disc.hex,
          isAttached: false,
          partMeta: pm,
          children: []
        }));
        if (pArr.length === 1) {
          seriesNodes.push(leafNodes[0]);
        } else {
          seriesNodes.push({
            id: `sim:cat:${catKey}:ser:${sIdx}`,
            kind: "cluster",
            cat: catKey,
            label: `${pArr.length}× ${sLabel}`,
            pipHex: CAT_PIP_HEX[catKey] || disc.hex,
            children: leafNodes
          });
        }
      });

      catNodes.push({
        id: `sim:cat:${catKey}`,
        kind: "group",
        cat: catKey,
        label: catTitle,
        pipHex: CAT_PIP_HEX[catKey] || disc.hex,
        children: seriesNodes
      });
    });

    if (catNodes.length) {
      roots.push({
        id: `sim:disc:${disc.id}`,
        kind: "root",
        label: disc.label,
        pipHex: disc.hex,
        children: catNodes
      });
    }
  });

  return roots;
}

function ensureActiveTreeBuilt() {
  const scopePart = state.treeLens === "similar" ? `${state.treeSimilarScope}:${getSelectedStructKey() || "HOUSE"}` : (state.treeClusterSimilar ? "clus1" : "clus0");
  const wantKey = `${state.treeLens}|${scopePart}`;
  if (_treeCache.key === wantKey && _treeCache.roots.length) return _treeCache;

  _treeCache.key = wantKey;
  _treeCache.nodeById = new Map();
  _treeCache.partNodeIndex = new Map();
  _treeCache.itemNodeIndex = new Map();

  let roots;
  if (state.treeLens === "systems") roots = buildSystemsLensRoots();
  else if (state.treeLens === "similar") roots = buildSimilarLensRoots();
  else if (state.treeLens === "clashes") roots = buildClashLensRoots();
  else if (state.treeLens === "verify") roots = buildVerifyLensRoots();
  else roots = buildAssemblyLensRoots();

  for (let i = 0; i < roots.length; i++) finalizeTreeBranch(roots[i], null);
  _treeCache.roots = roots;
  _visStampKey = "";
  _isoStampKey = "";
  return _treeCache;
}

// Fast O(N) cached bottom-up visibility & isolation badge evaluation (0 = off/none, 1 = partial, 2 = all on)
function ensureTreeVisAndIsoBadges() {
  const tc = ensureActiveTreeBuilt();
  const hs = state.hiddenSet;
  const vKey = `${tc.key}|${state.hiddenVersion}`;
  if (_visStampKey !== vKey) {
    _visStampKey = vKey;
    const noHide = !hs || hs.size === 0;
    const evalVis = (nd) => {
      if (noHide) { nd._vis = 2; }
      if (nd.kind === "fast") {
        const fg = nd.fGrp;
        const h = !noHide && (hs.has(nd.targetId) || hs.has("FGRP:" + fg.relPanelId) || hs.has(fg.relPanelId) || hs.has("CAT:" + fg.cat) || hs.has("ITEM:" + fg.parentId) || hs.has("STRUCT:" + fg.parentId) || (fg.parentId.startsWith("RM-") && hs.has("STRUCT:HOUSE")));
        nd._vis = h ? 0 : 2;
        return nd._vis;
      }
      if (nd.kind === "fgrp") {
        if (noHide) { nd._vis = 2; return 2; }
        const fg = nd.fGrp;
        if (hs.has("FGRP:" + fg.relPanelId) || hs.has(fg.relPanelId) || hs.has("CAT:" + fg.cat) || hs.has("ITEM:" + fg.parentId) || hs.has("STRUCT:" + fg.parentId) || (fg.parentId.startsWith("RM-") && hs.has("STRUCT:HOUSE"))) {
          nd._vis = 0;
          if (nd.children) nd.children.forEach(c => { c._vis = 0; });
          return 0;
        }
        if (nd.children && nd.children.length) {
          let has0 = false, has2 = false;
          for (let i = 0; i < nd.children.length; i++) {
            const st = evalVis(nd.children[i]);
            if (st === 0) has0 = true; else if (st === 2) has2 = true; else { has0 = true; has2 = true; }
          }
          nd._vis = (has0 && has2) ? 1 : (has0 ? 0 : 2);
          return nd._vis;
        }
        nd._vis = 2;
        return 2;
      }
      if (nd.kind === "part") {
        const pm = nd.partMeta;
        const selfH = !noHide && (hs.has(pm.partId) || (pm.relId && hs.has(pm.relId)) || hs.has("CAT:" + pm.cat) || hs.has("ITEM:" + pm.parentId) || hs.has("STRUCT:" + pm.parentId) || (pm.parentId.startsWith("RM-") && hs.has("STRUCT:HOUSE")));
        let has0 = selfH, has2 = !selfH;
        const kids = nd.children || [];
        for (let i = 0; i < kids.length; i++) {
          const st = evalVis(kids[i]);
          if (st === 0) has0 = true; else if (st === 2) has2 = true; else { has0 = true; has2 = true; }
        }
        nd._vis = (has0 && has2) ? 1 : (has0 ? 0 : 2);
        return nd._vis;
      }
      if (!noHide && nd.wholeHideId && hs.has(nd.wholeHideId)) {
        const markZero = (x) => { x._vis = 0; if (x.children) x.children.forEach(markZero); };
        markZero(nd);
        return 0;
      }
      const kids = nd.children || [];
      if (!kids.length) { nd._vis = 2; return 2; }
      let has0 = false, has2 = false;
      for (let i = 0; i < kids.length; i++) {
        const st = evalVis(kids[i]);
        if (st === 0) has0 = true; else if (st === 2) has2 = true; else { has0 = true; has2 = true; }
      }
      nd._vis = (has0 && has2) ? 1 : (has0 ? 0 : 2);
      return nd._vis;
    };
    for (let i = 0; i < tc.roots.length; i++) evalVis(tc.roots[i]);
  }

  const mIso = (state.manualIsoSet && state.manualIsoSet.size > 0) ? state.manualIsoSet : null;
  const iKey = `${tc.key}|${mIso ? state.isoCacheKey : "none"}|${state.isolatedPartId || ""}`;
  if (_isoStampKey !== iKey) {
    _isoStampKey = iKey;
    const noIso = !mIso && !state.isolatedPartId;
    const evalIso = (nd) => {
      if (noIso) {
        nd._iso = 0;
        if (nd.children) for (let i = 0; i < nd.children.length; i++) evalIso(nd.children[i]);
        return 0;
      }
      if (nd.kind === "fast") {
        const fg = nd.fGrp;
        const on = mIso ? isFastenerInIsoSet(mIso, nd.targetId, fg.relPanelId, fg.parentId, fg.cat) : (state.isolatedPartId === nd.targetId);
        nd._iso = on ? 2 : 0;
        return nd._iso;
      }
      if (nd.kind === "fgrp") {
        const fg = nd.fGrp;
        const grpOn = mIso ? (mIso.has("FGRP:" + fg.relPanelId) || mIso.has(fg.relPanelId) || mIso.has("CAT:" + fg.cat) || mIso.has("ITEM:" + fg.parentId) || mIso.has("STRUCT:" + fg.parentId) || (fg.parentId.startsWith("RM-") && mIso.has("STRUCT:HOUSE"))) : (state.isolatedPartId === fg.relPanelId);
        if (grpOn) {
          nd._iso = 2;
          if (nd.children) nd.children.forEach(c => { c._iso = 2; });
          return 2;
        }
        if (nd.children && nd.children.length) {
          let h0 = false, h2 = false;
          for (let i = 0; i < nd.children.length; i++) {
            const st = evalIso(nd.children[i]);
            if (st === 0) h0 = true; else if (st === 2) h2 = true; else { h0 = true; h2 = true; }
          }
          nd._iso = (h0 && h2) ? 1 : (h2 ? 2 : 0);
          return nd._iso;
        }
        nd._iso = 0;
        return 0;
      }
      if (nd.kind === "part") {
        const pm = nd.partMeta;
        const selfOn = mIso ? isPartInIsoSet(mIso, pm.partId, pm.relId, pm.parentId, pm.cat) : (state.isolatedPartId === pm.partId);
        let h0 = !selfOn, h2 = selfOn;
        const kids = nd.children || [];
        for (let i = 0; i < kids.length; i++) {
          const st = evalIso(kids[i]);
          if (st === 0) h0 = true; else if (st === 2) h2 = true; else { h0 = true; h2 = true; }
        }
        nd._iso = (h0 && h2) ? 1 : (h2 ? 2 : 0);
        return nd._iso;
      }
      const kids = nd.children || [];
      if (!kids.length) { nd._iso = 0; return 0; }
      let h0 = false, h2 = false;
      for (let i = 0; i < kids.length; i++) {
        const st = evalIso(kids[i]);
        if (st === 0) h0 = true; else if (st === 2) h2 = true; else { h0 = true; h2 = true; }
      }
      nd._iso = (h0 && h2) ? 1 : (h2 ? 2 : 0);
      return nd._iso;
    };
    for (let i = 0; i < tc.roots.length; i++) evalIso(tc.roots[i]);
  }
}

function getTreeNodeVisState(node) {
  ensureTreeVisAndIsoBadges();
  return node._vis !== undefined ? node._vis : 2;
}
function getTreeNodeIsoState(node) {
  ensureTreeVisAndIsoBadges();
  return node._iso !== undefined ? node._iso : 0;
}

function collectTreeNodeTargetIds(node, outSet, forHide = false) {
  if (!node) return;
  if (forHide && node.wholeHideId && !state.treeFilter) {
    outSet.add(node.wholeHideId);
  }
  if (node.kind === "clash") {
    outSet.add(node.clash.aPid);
    if (node.clash.bPid) outSet.add(node.clash.bPid);
    return;
  }
  if (node.kind === "fast") {
    outSet.add(node.targetId);
    return;
  }
  if (node.kind === "fgrp") {
    outSet.add("FGRP:" + node.fGrp.relPanelId);
    return;
  }
  if (node.kind === "part" && node.partMeta) {
    outSet.add(node.partMeta.partId);
  }
  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) collectTreeNodeTargetIds(kids[i], outSet, false);
}

function toggleTreeNodeVisibility(node) {
  if (!node) return;
  const curVis = getTreeNodeVisState(node);
  const ids = new Set();
  collectTreeNodeTargetIds(node, ids, true);
  if (curVis === 0) {
    // Currently hidden -> restore all IDs in this subtree (plus any parent wholeHideId if needed)
    ids.forEach(id => state.hiddenSet.delete(id));
    if (node.wholeHideId) state.hiddenSet.delete(node.wholeHideId);
    let p = node.parentNode;
    while (p) {
      if (p.wholeHideId && state.hiddenSet.has(p.wholeHideId)) {
        // Expand whole-structure hide into sibling IDs so un-hiding one child works cleanly!
        state.hiddenSet.delete(p.wholeHideId);
        (p.children || []).forEach(sib => { if (sib !== node) collectTreeNodeTargetIds(sib, state.hiddenSet, true); });
      }
      p = p.parentNode;
    }
  } else {
    ids.forEach(id => state.hiddenSet.add(id));
  }
  syncVisAndDetailTargets();
}

function toggleTreeNodeIsolate(node) {
  if (!node) return;
  const curIso = getTreeNodeIsoState(node);
  const ids = new Set();
  collectTreeNodeTargetIds(node, ids, false);
  // For an attached child leaf (hinge, gusset, clip, screw), keep its host panel/member for crisp structural context!
  if (node.kind === "part" && node.partMeta && node.partMeta.relId) ids.add(node.partMeta.relId);
  if (node.kind === "fgrp" && node.fGrp && node.fGrp.relPanelId) ids.add(node.fGrp.relPanelId);
  if (node.kind === "fast" && node.fGrp && node.fGrp.relPanelId) ids.add(node.fGrp.relPanelId);

  if (curIso === 2 && state.manualIsoSet && Math.abs(state.manualIsoSet.size - ids.size) <= 2) {
    state.manualIsoSet = null;
  } else {
    state.manualIsoSet = ids;
    state.isolatedPartId = null;
    state.isolatedRelId = null;
    state.highlightCat = null;
  }
  syncVisAndDetailTargets();
}

function rebuildFlatVisibleTreeRows() {
  const tc = ensureActiveTreeBuilt();
  const expSet = _treeExpandedByLens[state.treeLens] || _treeExpandedByLens.assembly;
  const qRaw = (state.treeFilter || "").trim().toLowerCase();
  _flatTreeRows = [];

  if (!qRaw) {
    const walk = (nd, depth) => {
      const hasKids = !!(nd.hasLazyFast || (nd.children && nd.children.length > 0));
      const isExp = hasKids && expSet.has(nd.id);
      _flatTreeRows.push({ node: nd, depth, hasKids, isExp });
      if (isExp) {
        const kids = nd.hasLazyFast ? ensureLazyFastenerChildren(nd) : nd.children;
        for (let i = 0; i < kids.length; i++) walk(kids[i], depth + 1);
      }
    };
    for (let i = 0; i < tc.roots.length; i++) walk(tc.roots[i], 0);
    updateTreeStatHeader(null);
    return;
  }

  // Multi-token path-aware search filter across all ~69,400 objects!
  const tokens = qRaw.split(/\s+/).filter(Boolean).slice(0, 6);
  const fullMask = (1 << tokens.length) - 1;
  const wantFastLeaf = /#\d+|::f-/i.test(qRaw);
  let matchLeaves = 0;

  const evalFilter = (nd, ancMask) => {
    let ownMask = ancMask;
    const st = nd.searchText || "";
    for (let t = 0; t < tokens.length; t++) {
      if (!(ownMask & (1 << t)) && st.indexOf(tokens[t]) !== -1) ownMask |= (1 << t);
    }
    const selfHit = (ownMask === fullMask);
    let kids = nd.children;
    if (nd.hasLazyFast && wantFastLeaf && (ownMask > 0 || st.indexOf("#") !== -1)) {
      kids = ensureLazyFastenerChildren(nd);
    }
    const matchedKids = [];
    if (kids && kids.length) {
      // If a group/cluster itself matched all tokens, allow user to expand it normally rather than dumping 1,100 pines flat!
      if (selfHit && nd.kind !== "root") {
        matchLeaves += (nd.kind === "part" || nd.kind === "fgrp" || nd.kind === "fast") ? 1 : kids.length;
        return { node: nd, selfHit: true, matchedKids: null };
      }
      for (let i = 0; i < kids.length; i++) {
        const sub = evalFilter(kids[i], ownMask);
        if (sub) matchedKids.push(sub);
      }
    }
    if (selfHit || matchedKids.length > 0) {
      if (selfHit && (!kids || !kids.length)) matchLeaves++;
      return { node: nd, selfHit, matchedKids };
    }
    return null;
  };

  const emitFiltered = (entry, depth) => {
    const nd = entry.node;
    if (entry.matchedKids && entry.matchedKids.length > 0) {
      _flatTreeRows.push({ node: nd, depth, hasKids: true, isExp: true });
      for (let i = 0; i < entry.matchedKids.length; i++) emitFiltered(entry.matchedKids[i], depth + 1);
    } else {
      const hasKids = !!(nd.hasLazyFast || (nd.children && nd.children.length > 0));
      const isExp = hasKids && expSet.has(nd.id);
      _flatTreeRows.push({ node: nd, depth, hasKids, isExp });
      if (isExp) {
        const kids = nd.hasLazyFast ? ensureLazyFastenerChildren(nd) : nd.children;
        for (let i = 0; i < kids.length; i++) {
          _flatTreeRows.push({ node: kids[i], depth: depth + 1, hasKids: !!(kids[i].hasLazyFast || (kids[i].children && kids[i].children.length)), isExp: false });
        }
      }
    }
  };

  for (let i = 0; i < tc.roots.length; i++) {
    const res = evalFilter(tc.roots[i], 0);
    if (res) emitFiltered(res, 0);
  }
  updateTreeStatHeader(matchLeaves);
}

function updateTreeStatHeader(matchCount) {
  const cat = ensurePropertyCatalog();
  const statEl = document.getElementById("tree-stat-label");
  if (statEl) {
    if (matchCount !== null) {
      statEl.textContent = `${matchCount.toLocaleString()} matches · ${cat.totalObjects.toLocaleString()} objs`;
    } else {
      const hiddenCnt = state.hiddenSet ? state.hiddenSet.size : 0;
      if (state.treeLens === "verify") {
        const ps = getProvenanceSummary();
        statEl.textContent = `${ps.pctVerified}% evidence · ${(ps.counts.predicted + ps.counts.partial).toLocaleString()} to photograph`;
      } else if (state.treeLens === "clashes" && _clashReport) {
        const cc = _clashReport.counts;
        statEl.textContent = `${cc.total} clashes · ${cc.critical} crit · ${cc.major} major · ${cc.warning} warn`;
      } else {
      statEl.textContent = hiddenCnt > 0
        ? `${cat.totalObjects.toLocaleString()} objs (${hiddenCnt} hidden)`
        : `${cat.totalObjects.toLocaleString()} 3D objects`;
      }
    }
  }
  ["assembly", "systems", "similar", "clashes", "verify"].forEach(l => {
    document.getElementById("ot-lens-" + l)?.setAttribute("data-active", state.treeLens === l ? "true" : "false");
  });
  const clBtn = document.getElementById("btn-tree-cluster");
  if (clBtn) {
    if (state.treeLens === "verify") {
      clBtn.textContent = state.provMode ? "Tint 3D: On" : "Tint 3D: Off";
      clBtn.setAttribute("data-active", state.provMode ? "true" : "false");
      clBtn.title = "Color every 3D object by evidence level (Shortcut: V)";
    } else if (state.treeLens === "clashes") {
      clBtn.textContent = "Re-run";
      clBtn.setAttribute("data-active", "false");
      clBtn.title = "Re-run the property-wide clash detection";
    } else if (state.treeLens === "similar") {
      clBtn.textContent = state.treeSimilarScope === "bldg" ? "Scope: Bldg" : "Scope: All";
      clBtn.setAttribute("data-active", state.treeSimilarScope === "bldg" ? "true" : "false");
      clBtn.title = "Toggle Similar / BOM scope between Entire 44.18-Ac Property and Active Structure";
    } else {
      clBtn.textContent = "Cluster";
      clBtn.setAttribute("data-active", state.treeClusterSimilar ? "true" : "false");
      clBtn.title = "Auto-cluster repeated sibling parts (studs, trusses, panels, shingles)";
    }
  }
  const expBomBtn = document.getElementById("btn-tree-export-bom");
  if (expBomBtn) {
    expBomBtn.style.display = state.treeLens === "similar" ? "inline-flex" : "none";
  }
  const clrBtn = document.getElementById("tree-filter-clear");
  if (clrBtn) clrBtn.style.display = state.treeFilter ? "flex" : "none";
  const rstBtn = document.getElementById("tree-reset-vis");
  if (rstBtn) {
    const hasVisMod = (state.hiddenSet && state.hiddenSet.size > 0) || (state.manualIsoSet && state.manualIsoSet.size > 0) || (state.autoXraySet && state.autoXraySet.size > 0) || !!state.isolatedPartId || !!state.highlightCat;
    rstBtn.style.display = hasVisMod ? "inline-flex" : "none";
  }
}

function isTreeRowSelected(node) {
  if (state.selectedTreeNodeId && node.id === state.selectedTreeNodeId) return true;
  if (state.selectedPart) {
    if (node.kind === "part" && node.partMeta && node.partMeta.partId === state.selectedPart.partId) return true;
    if (node.kind === "fast" && node.targetId === state.selectedPart.partId) return true;
  } else if (!state.selectedGroupNode && state.selectedId && node.itemId === state.selectedId && node.kind !== "root") {
    return true;
  }
  return false;
}

function renderVirtualTreeViewport() {
  const vp = document.getElementById("explorer-viewport");
  const spacer = document.getElementById("explorer-spacer");
  const rowsBox = document.getElementById("explorer-rows");
  if (!vp || !spacer || !rowsBox) return;

  ensureTreeVisAndIsoBadges();
  const total = _flatTreeRows.length;
  spacer.style.height = `${Math.max(total * OT_ROW_H, 40)}px`;

  if (total === 0) {
    rowsBox.style.transform = "translateY(0px)";
    rowsBox.innerHTML = `<div style="padding:18px 12px; text-align:center; color:var(--muted-foreground); font-size:12px;">No 3D objects match &ldquo;${escHtml(state.treeFilter)}&rdquo;</div>`;
    return;
  }

  const scrollTop = vp.scrollTop || 0;
  const viewH = vp.clientHeight || 520;
  const firstIdx = Math.max(0, Math.floor(scrollTop / OT_ROW_H) - 7);
  const lastIdx = Math.min(total, Math.ceil((scrollTop + viewH) / OT_ROW_H) + 7);

  rowsBox.style.transform = `translateY(${firstIdx * OT_ROW_H}px)`;
  const html = [];
  for (let i = firstIdx; i < lastIdx; i++) {
    const row = _flatTreeRows[i];
    const nd = row.node;
    const vis = nd._vis !== undefined ? nd._vis : 2;
    const iso = nd._iso !== undefined ? nd._iso : 0;
    const sel = isTreeRowSelected(nd);
    const padLeft = 6 + row.depth * 13;
    const rowCls = `ot-row${sel ? " is-sel" : ""}${vis === 0 ? " is-hidden" : (vis === 1 ? " is-partial" : "")}${iso === 2 ? " is-iso" : ""}`;
    const chevHtml = row.hasKids
      ? `<span class="ot-chev exp" data-act="chev" title="${row.isExp ? "Collapse" : "Expand"}">${row.isExp ? "▾" : "▸"}</span>`
      : `<span class="ot-chev">·</span>`;
    const pipCls = (nd.kind === "part" || nd.kind === "fast") ? "ot-pip round" : "ot-pip";
    const relHtml = nd.isAttached ? `<span class="ot-rel-tag" title="Physically mounted / attached to parent element">↳</span>` : "";
    const qtyHtml = nd.qty > 1 ? `<span class="ot-qty">${nd.qty.toLocaleString()}</span>` : "";
    const visCls = vis === 0 ? "ot-btn vis-off on" : (vis === 1 ? "ot-btn vis-part on" : "ot-btn");
    const visIcon = vis === 0 ? "⊘" : "👁";
    const isoCls = iso === 2 ? "ot-btn iso-on on" : (iso === 1 ? "ot-btn vis-part on" : "ot-btn");

    html.push(
      `<div class="${rowCls}" data-ridx="${i}" style="padding-left:${padLeft}px;">` +
        chevHtml +
        `<span class="${pipCls}" style="background:${nd.pipHex || "#38bdf8"};"></span>` +
        relHtml +
        `<span class="ot-lbl" title="${escHtml(nd.label)}">${escHtml(nd.label)}</span>` +
        qtyHtml +
        `<span class="ot-act">` +
          `<button class="${visCls}" data-act="vis" title="${vis === 0 ? "Show in 3D" : "Hide in 3D"}">${visIcon}</button>` +
          `<button class="${isoCls}" data-act="iso" title="${iso === 2 ? "Clear Isolate" : "Isolate in 3D X-Ray"}">◎</button>` +
        `</span>` +
      `</div>`
    );
  }
  rowsBox.innerHTML = html.join("");
}

function refreshObjectTreeRowsOnly() {
  updateTreeStatHeader(state.treeFilter ? _flatTreeRows.length : null);
  renderVirtualTreeViewport();
}

function rebuildAndRenderObjectTree() {
  ensurePropertyCatalog();
  ensureActiveTreeBuilt();
  rebuildFlatVisibleTreeRows();
  renderVirtualTreeViewport();
}

function openAndRefreshObjectTree() {
  ensureTreeDelegatedEvents();
  rebuildAndRenderObjectTree();
  if (state.selectedPart || state.selectedId) {
    syncTreeToViewportSelection(false);
  }
  if (!_clashReport) {
    setTimeout(() => { try { runPropertyClashDetection(false); } catch (err) { console.error("Clash detection failed", err); } }, 60);
  }
}

function buildBreadcrumbForTreeNode(node) {
  const parts = [];
  let cur = node.parentNode;
  while (cur) { parts.unshift(cur.label); cur = cur.parentNode; }
  return parts.join(" › ");
}

function handleTreeNodeSingleClick(node) {
  if (!node) return;
  state.selectedTreeNodeId = node.id;

  if (node.kind === "clash") {
    selectClashRecord(node.clash);
    renderVirtualTreeViewport();
    return;
  }

  if (node.kind === "part" && node.partMeta) {
    // Use live coordinates if exploded, otherwise catalog 0% coordinates
    const liveArr = partBoxesById.get(node.partMeta.partId);
    const pObj = (liveArr && liveArr.length)
      ? Object.assign({}, node.partMeta, { cx: liveArr[0].cx, cy: liveArr[0].cy, cz: liveArr[0].cz })
      : Object.assign({}, node.partMeta);
    selectPart(pObj, false, true);
    renderVirtualTreeViewport();
    return;
  }

  if (node.kind === "fast" && node.fGrp) {
    const fMeta = buildFastenerPartMetaFromCatalog(node.fGrp, node.fastSeq);
    selectPart(fMeta, false, true);
    renderVirtualTreeViewport();
    return;
  }

  // Group / Cluster / Fastener-Array / System / Room / Building Selection!
  state.selectedPart = null;
  state.hoveredPart = null;

  // Determine primary ITEMS context for Inspector
  let ctxItemId = node.itemId || null;
  if (!ctxItemId && node.kind === "fgrp" && node.fGrp && ITEMS[node.fGrp.parentId]) ctxItemId = node.fGrp.parentId;
  if (!ctxItemId) {
    let p = node.parentNode;
    while (p && !ctxItemId) { if (p.itemId && ITEMS[p.itemId]) ctxItemId = p.itemId; p = p.parentNode; }
  }
  if (!ctxItemId && node.previewPartIds && node.previewPartIds.length) {
    const pm0 = ensurePropertyCatalog().partsMap.get(node.previewPartIds[0]);
    if (pm0 && ITEMS[pm0.parentId]) ctxItemId = pm0.parentId;
  }
  if (!ctxItemId && node.structKey === "HOUSE") ctxItemId = "RM-LIVING";
  if (!ctxItemId && node.verifyAll) ctxItemId = (state.selectedId && ITEMS[state.selectedId]) ? state.selectedId : "SITE-CIVIL";
  if (ctxItemId && ITEMS[ctxItemId]) state.selectedId = ctxItemId;
  state.inspectorOpen = true;

  // Collect category breakdown & highlight IDs
  const catTallies = new Map();
  const hlIds = [];
  let hasConcealedBldgMember = false;
  const scanSub = (nd) => {
    if (nd.kind === "part" && nd.partMeta) {
      catTallies.set(nd.partMeta.cat, (catTallies.get(nd.partMeta.cat) || 0) + 1);
      if (hlIds.length < 300) hlIds.push(nd.partMeta.partId);
      if (!hasConcealedBldgMember && isConcealedBuildingPart(nd.partMeta)) hasConcealedBldgMember = true;
    } else if (nd.kind === "fgrp" && nd.fGrp) {
      catTallies.set(nd.fGrp.cat, (catTallies.get(nd.fGrp.cat) || 0) + nd.fGrp.count);
      if (nd.fGrp.relPanelId && hlIds.length < 300) hlIds.push(nd.fGrp.relPanelId);
      if (structKeyForParentId(nd.fGrp.parentId)) hasConcealedBldgMember = true;
    }
    const kids = nd.children || [];
    for (let i = 0; i < kids.length; i++) scanSub(kids[i]);
  };
  scanSub(node);

  state.selectedGroupNode = {
    id: node.id,
    label: node.label,
    breadcrumb: buildBreadcrumbForTreeNode(node),
    totalQty: node.qty || 1,
    cx: node.cx, cy: node.cy, cz: node.cz, r: node.r,
    highlightIds: hlIds,
    catBreakdown: Array.from(catTallies.entries()).sort((a, b) => b[1] - a[1]),
    nodeRef: node
  };

  // At 0% explode: if user clicked an internal sub-assembly, cluster, MEP system, or BOM category (NOT a whole building root!), auto-ghost surrounding shell in X-Ray!
  const isWholeBuildingNode = !!node.wholeHideId;
  if (state.explodeAmt <= 0.005 && !(state.manualIsoSet && state.manualIsoSet.size > 0)) {
    if (!isWholeBuildingNode && hasConcealedBldgMember) {
      const xSet = new Set();
      collectTreeNodeTargetIds(node, xSet, false);
      if (node.kind === "fgrp" && node.fGrp && node.fGrp.relPanelId) xSet.add(node.fGrp.relPanelId);
      state.autoXraySet = xSet;
      syncVisAndDetailTargets(true);
    } else {
      const hadAuto = !!state.autoXraySet || !!state.autoGroundXray;
      state.autoXraySet = null;
      if (hadAuto || (node.cz !== undefined && node.cz < -0.18)) syncVisAndDetailTargets(true);
    }
  }

  syncInspector();
  syncStoreyPoleUI();
  renderVirtualTreeViewport();
  requestRender();
}

function flyToTreeNode(node) {
  if (!node) return;
  handleTreeNodeSingleClick(node);
  if (node.kind === "clash") {
    flyToActiveClash();
  } else if (state.selectedPart) {
    zoomToSelectedPart();
  } else if (state.selectedGroupNode) {
    zoomToSelectedGroup();
  }
}

let _treeEventsBound = false;
function ensureTreeDelegatedEvents() {
  if (_treeEventsBound) return;
  const rowsBox = document.getElementById("explorer-rows");
  if (!rowsBox) return;
  _treeEventsBound = true;

  let lastRowClickId = "", lastRowClickTs = 0;

  rowsBox.addEventListener("click", e => {
    const rowEl = e.target.closest(".ot-row");
    if (!rowEl) return;
    const rIdx = parseInt(rowEl.getAttribute("data-ridx"), 10);
    const entry = _flatTreeRows[rIdx];
    if (!entry) return;
    const nd = entry.node;
    const actEl = e.target.closest("[data-act]");
    const act = actEl ? actEl.getAttribute("data-act") : "";

    if (act === "chev") {
      e.stopPropagation();
      if (!entry.hasKids) return;
      const expSet = _treeExpandedByLens[state.treeLens];
      if (expSet.has(nd.id)) expSet.delete(nd.id);
      else {
        if (nd.hasLazyFast) ensureLazyFastenerChildren(nd);
        expSet.add(nd.id);
      }
      rebuildFlatVisibleTreeRows();
      renderVirtualTreeViewport();
      return;
    }
    if (act === "vis") {
      e.stopPropagation();
      toggleTreeNodeVisibility(nd);
      if (state.inspectorOpen) syncInspector();
      return;
    }
    if (act === "iso") {
      e.stopPropagation();
      toggleTreeNodeIsolate(nd);
      if (state.inspectorOpen) syncInspector();
      return;
    }
    const now = performance.now();
    if (nd.id === lastRowClickId && (now - lastRowClickTs) < 420) {
      lastRowClickId = "";
      lastRowClickTs = 0;
      flyToTreeNode(nd);
      return;
    }
    lastRowClickId = nd.id;
    lastRowClickTs = now;
    handleTreeNodeSingleClick(nd);
  });

  rowsBox.addEventListener("dblclick", e => {
    if (e.target.closest("[data-act]")) return;
    const rowEl = e.target.closest(".ot-row");
    if (!rowEl) return;
    const rIdx = parseInt(rowEl.getAttribute("data-ridx"), 10);
    const entry = _flatTreeRows[rIdx];
    if (!entry) return;
    e.preventDefault();
    lastRowClickId = "";
    lastRowClickTs = 0;
    flyToTreeNode(entry.node);
  });

  rowsBox.addEventListener("mouseover", e => {
    const rowEl = e.target.closest(".ot-row");
    const nextNode = rowEl ? (_flatTreeRows[parseInt(rowEl.getAttribute("data-ridx"), 10)]?.node || null) : null;
    if (state.hoveredTreeNode !== nextNode) {
      state.hoveredTreeNode = nextNode;
      requestRender();
    }
  });

  rowsBox.addEventListener("mouseleave", () => {
    if (state.hoveredTreeNode) {
      state.hoveredTreeNode = null;
      requestRender();
    }
  });

  // Left Drawer Right-Edge Drag Resizer (300px .. 640px)
  const resizer = document.getElementById("left-drawer-resizer");
  const drawer = document.getElementById("left-drawer");
  if (resizer && drawer) {
    let rDrag = null;
    resizer.addEventListener("mousedown", e => {
      if (state.leftTab !== "explorer") return;
      e.preventDefault();
      e.stopPropagation();
      rDrag = { x0: e.clientX, w0: drawer.getBoundingClientRect().width };
      resizer.classList.add("dragging");
    });
    window.addEventListener("mousemove", e => {
      if (!rDrag) return;
      const w = Math.max(300, Math.min(640, Math.round(rDrag.w0 + (e.clientX - rDrag.x0))));
      state.explorerWidth = w;
      if (state.leftTab === "explorer") drawer.style.width = `${w}px`;
    });
    window.addEventListener("mouseup", () => {
      if (rDrag) {
        rDrag = null;
        resizer.classList.remove("dragging");
      }
    });
  }
}

function syncTreeToViewportSelection(forceOpenDrawer = false) {
  if (forceOpenDrawer && state.leftTab !== "explorer") {
    setLeftTab("explorer");
  }
  if (state.leftTab !== "explorer") return;
  const tc = ensureActiveTreeBuilt();
  let targetNode = null;

  if (state.selectedPart) {
    const pid = state.selectedPart.partId || "";
    targetNode = tc.partNodeIndex.get(pid) || null;
    if (!targetNode && pid.indexOf("::F-") !== -1) {
      const rp = pid.slice(0, pid.indexOf("::F-"));
      const fgrpNode = tc.partNodeIndex.get("FGRP:" + rp);
      if (fgrpNode) {
        const kids = ensureLazyFastenerChildren(fgrpNode);
        targetNode = kids.find(k => k.targetId === pid) || fgrpNode;
      }
    }
  }
  if (!targetNode && state.selectedId) {
    targetNode = tc.itemNodeIndex.get(state.selectedId) || null;
  }
  if (!targetNode) {
    renderVirtualTreeViewport();
    return;
  }

  state.selectedTreeNodeId = targetNode.id;
  const expSet = _treeExpandedByLens[state.treeLens];
  let cur = targetNode.parentNode;
  while (cur) {
    expSet.add(cur.id);
    cur = cur.parentNode;
  }
  rebuildFlatVisibleTreeRows();
  const rowIdx = _flatTreeRows.findIndex(r => r.node.id === targetNode.id);
  const vp = document.getElementById("explorer-viewport");
  if (vp && rowIdx >= 0) {
    const rowTop = rowIdx * OT_ROW_H;
    const viewH = vp.clientHeight || 480;
    if (rowTop < vp.scrollTop + OT_ROW_H || rowTop > vp.scrollTop + viewH - OT_ROW_H * 2) {
      vp.scrollTop = Math.max(0, rowTop - Math.floor(viewH * 0.38));
    }
  }
  renderVirtualTreeViewport();
}

// ============================================================================
// Property-Wide Automated BIM / MEP Clash Detection Engine
//   R1 Device inside door/window opening      R2 Run passing through door/window opening
//   R3 Run penetrating structural member       R4 Device not mounted to any surface
//   R5 Exposed wire/pipe run in finished living space
// ============================================================================
const CLASH_RULES = {
  DEVICE_IN_OPENING:     { order: 1, label: "Device Inside a Door / Window Opening", icon: "⛔" },
  RUN_THROUGH_OPENING:   { order: 2, label: "Wire / Pipe / Duct Crossing a Door or Window Opening", icon: "⛔" },
  RUN_THROUGH_STRUCTURE: { order: 3, label: "Run Penetrating a Structural Member", icon: "⚠️" },
  FLOATING_DEVICE:       { order: 4, label: "Device / Fixture Not Mounted to Any Surface", icon: "⚠️" },
  EXPOSED_RUN:           { order: 5, label: "Exposed Run in Finished Living Space", icon: "◐" }
};
const CLASH_SEV_HEX = { critical: "#ef4444", major: "#f97316", warning: "#eab308" };
const CLASH_SEV_RANK = { critical: 0, major: 1, warning: 2 };
let _clashReport = null;

function obbWorldAabb(o) {
  const ex = Math.abs(o.ux) * o.hu + Math.abs(o.vx) * o.hv + Math.abs(o.wx) * o.hw;
  const ey = Math.abs(o.uy) * o.hu + Math.abs(o.vy) * o.hv + Math.abs(o.wy) * o.hw;
  const ez = Math.abs(o.uz) * o.hu + Math.abs(o.vz) * o.hv + Math.abs(o.wz) * o.hw;
  return [o.cx - ex, o.cx + ex, o.cy - ey, o.cy + ey, o.cz - ez, o.cz + ez];
}

// Distance from point to OBB (0 when inside), with optional per-axis padding
function pointObbDist(px, py, pz, o, padU = 0, padV = 0, padW = 0) {
  const dx = px - o.cx, dy = py - o.cy, dz = pz - o.cz;
  const lu = Math.abs(dx * o.ux + dy * o.uy + dz * o.uz) - (o.hu + padU);
  const lv = Math.abs(dx * o.vx + dy * o.vy + dz * o.vz) - (o.hv + padV);
  const lw = Math.abs(dx * o.wx + dy * o.wy + dz * o.wz) - (o.hw + padW);
  const qu = Math.max(0, lu), qv = Math.max(0, lv), qw = Math.max(0, lw);
  return Math.sqrt(qu * qu + qv * qv + qw * qw);
}

// Length of segment p0->p1 lying inside OBB (shrunk/expanded by pads). Returns { len, t0, t1 } or null
function segmentInsideObb(p0, p1, o, padU = 0, padV = 0, padW = 0) {
  const ax = [o.ux, o.vx, o.wx], ay = [o.uy, o.vy, o.wy], az = [o.uz, o.vz, o.wz];
  const half = [o.hu + padU, o.hv + padV, o.hw + padW];
  if (half[0] <= 0 || half[1] <= 0 || half[2] <= 0) return null;
  const rx = p0[0] - o.cx, ry = p0[1] - o.cy, rz = p0[2] - o.cz;
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  let tmin = 0, tmax = 1;
  for (let k = 0; k < 3; k++) {
    const lo = rx * ax[k] + ry * ay[k] + rz * az[k];
    const ld = dx * ax[k] + dy * ay[k] + dz * az[k];
    if (Math.abs(ld) < 1e-9) {
      if (Math.abs(lo) > half[k]) return null;
    } else {
      let t1 = (-half[k] - lo) / ld, t2 = (half[k] - lo) / ld;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  const segLen = Math.hypot(dx, dy, dz);
  return { len: (tmax - tmin) * segLen, t0: tmin, t1: tmax };
}

function buildClashSpatialGrid(entries, cell = 6.0) {
  const grid = new Map();
  const big = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const bb = e.aabb;
    const i0 = Math.floor(bb[0] / cell), i1 = Math.floor(bb[1] / cell);
    const j0 = Math.floor(bb[2] / cell), j1 = Math.floor(bb[3] / cell);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 80) { big.push(e); continue; }
    for (let ii = i0; ii <= i1; ii++) {
      for (let jj = j0; jj <= j1; jj++) {
        const key = ii * 100003 + jj;
        let arr = grid.get(key);
        if (!arr) { arr = []; grid.set(key, arr); }
        arr.push(e);
      }
    }
  }
  let stamp = 0;
  return {
    query(x0, x1, y0, y1, z0, z1, out) {
      stamp++;
      out.length = 0;
      const i0 = Math.floor(x0 / cell), i1 = Math.floor(x1 / cell);
      const j0 = Math.floor(y0 / cell), j1 = Math.floor(y1 / cell);
      const test = (e) => {
        if (e._stamp === stamp) return;
        e._stamp = stamp;
        const bb = e.aabb;
        if (bb[1] < x0 || bb[0] > x1 || bb[3] < y0 || bb[2] > y1 || bb[5] < z0 || bb[4] > z1) return;
        out.push(e);
      };
      for (let ii = i0; ii <= i1; ii++) {
        for (let jj = j0; jj <= j1; jj++) {
          const arr = grid.get(ii * 100003 + jj);
          if (arr) for (let k = 0; k < arr.length; k++) test(arr[k]);
        }
      }
      for (let k = 0; k < big.length; k++) test(big[k]);
      return out;
    }
  };
}

function clashZoneLabel(parentId) {
  if (!parentId) return "Property Site";
  if (parentId.startsWith("RM-")) return `STR-01 House — ${ITEMS[parentId] ? ITEMS[parentId].name : parentId}`;
  return ITEMS[parentId] ? ITEMS[parentId].name : parentId;
}

function runPropertyClashDetection(force = false) {
  if (_clashReport && !force) return _clashReport;
  const t0 = performance.now();
  const cat = ensurePropertyCatalog();
  const pm = cat.partsMap;

  const OPENING_CATS = new Set(["DOOR", "WINDOW"]);
  const STRUCT_CRIT = new Set(["BEAM", "POST", "CARRIER"]);
  const STRUCT_FRAME = new Set(["JOIST", "TRUSS", "STUD", "PLATE", "GIRT", "PURLIN"]);
  const SUPPORT_CATS = new Set(["STUD", "PLATE", "INT_WALL", "WALL_PANEL", "OSB_SHEET", "GABLE_PANEL", "LINER_PANEL", "CEIL_LINER",
    "GIRT", "POST", "PURLIN", "JOIST", "TRUSS", "BEAM", "CARRIER", "STEM_WALL", "FLOOR_SLAB", "SUBFLOOR", "FINISH_FLOOR",
    "CABINET", "APPLIANCE", "SCREEN_PANEL", "TRIM", "STAIR", "FOOTING", "VAPOR_INSUL", "UNDERLAYMENT", "ROOF_PANEL",
    "SITE_UTIL", "MEP_PANEL", "MEP_HVAC", "MEP", "MEP_PLUMB", "FENCE_RUN", "DOOR", "WINDOW"]);
  const CONCEAL_CATS = new Set(["STUD", "PLATE", "INT_WALL", "WALL_PANEL", "OSB_SHEET", "GABLE_PANEL", "CEIL_LINER", "LINER_PANEL",
    "JOIST", "TRUSS", "SUBFLOOR", "FINISH_FLOOR", "FLOOR_SLAB", "STEM_WALL", "CABINET", "APPLIANCE", "BEAM", "CARRIER",
    "VAPOR_INSUL", "TRIM", "STAIR"]);
  const FINISHED_ROOMS = new Set(["RM-LIVING", "RM-OFFICE1", "RM-DINING", "RM-KITCHEN", "RM-BED2", "RM-BED4", "RM-PRIMARY", "RM-UTILITY", "RM-LL-FAM"]);
  const RUN_CATS = new Set(["MEP_WIRE", "MEP_PLUMB", "MEP_HVAC", "MEP"]);

  // 1. Classify every catalog OBB
  const idxEntries = [];
  const runSegs = [];
  const obbsByPid = new Map();
  for (let i = 0; i < cat.obbs.length; i++) {
    const o = cat.obbs[i];
    const meta = pm.get(o.pid);
    if (!meta) continue;
    let arr = obbsByPid.get(o.pid);
    if (!arr) { arr = []; obbsByPid.set(o.pid, arr); }
    arr.push(o);
    const c = meta.cat;
    const elongated = o.hu > 0.35 && o.hu >= 2.5 * Math.max(o.hv, o.hw);
    if (RUN_CATS.has(c) && elongated) {
      const r = Math.max(0.02, Math.max(o.hv, o.hw) / 1.6);
      runSegs.push({
        o, meta, r,
        p0: [o.cx - o.ux * o.hu, o.cy - o.uy * o.hu, o.cz - o.uz * o.hu],
        p1: [o.cx + o.ux * o.hu, o.cy + o.uy * o.hu, o.cz + o.uz * o.hu]
      });
    }
    const isOpen = OPENING_CATS.has(c), isStr = STRUCT_CRIT.has(c) || STRUCT_FRAME.has(c) || c === "FOOTING";
    const isSup = SUPPORT_CATS.has(c), isCon = CONCEAL_CATS.has(c);
    if (isOpen || isStr || isSup || isCon) {
      idxEntries.push({ kind: "part", o, meta, cat: c, aabb: obbWorldAabb(o), isOpen, isStr, isSup, isCon });
    }
  }
  // Registered wall openings (house exterior + interior partition doors, windows, cased & pass-through openings)
  for (let i = 0; i < cat.openings.length; i++) {
    const op = cat.openings[i];
    idxEntries.push({ kind: "opening", o: op, meta: null, cat: op.kind, aabb: obbWorldAabb(op), isOpen: true, isStr: false, isSup: false, isCon: false });
  }
  const grid = buildClashSpatialGrid(idxEntries, 6.0);
  const cand = [];

  const clashes = [];
  const seen = new Set();
  const openingLabel = (e) => {
    if (e.kind === "opening") {
      const k = e.o.kind === "DOOR" ? "Door Opening" : (e.o.kind === "WINDOW" ? "Window Opening" : (e.o.kind === "PASS" ? "Pass-Through Opening" : "Cased Opening"));
      const w = (2 * e.o.hu * 12).toFixed(0);
      return `${w}" ${k} in ${e.o.wallDesc}`;
    }
    return e.meta.name;
  };
  const openingKey = (e) => e.kind === "opening" ? `OPEN@${e.o.cx.toFixed(1)},${e.o.cy.toFixed(1)},${e.o.cz.toFixed(1)}` : e.meta.partId;
  const pushClash = (rec) => {
    const key = `${rec.rule}|${rec.aPid}|${rec.bKey || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    rec.id = `clash:${clashes.length + 1}`;
    clashes.push(rec);
  };

  // 2. R1 — Wall devices, panels & wall/floor grilles sitting inside door/window/cased openings
  const deviceParts = [];
  for (let i = 0; i < cat.partsList.length; i++) {
    const p = cat.partsList[i];
    if (p.cat === "MEP_DEVICE" || p.cat === "MEP_PANEL") deviceParts.push(p);
    else if (p.cat === "MEP_HVAC" && (p.r || 1) < 1.1) deviceParts.push(p);
    else if (p.cat === "MEP_LIGHT") deviceParts.push(p);
  }
  for (let i = 0; i < deviceParts.length; i++) {
    const p = deviceParts[i];
    if (p.cat === "MEP_LIGHT") continue; // ceiling lights checked in R4 only
    grid.query(p.cx - 1, p.cx + 1, p.cy - 1, p.cy + 1, p.cz - 1, p.cz + 1, cand);
    for (let k = 0; k < cand.length; k++) {
      const e = cand[k];
      if (!e.isOpen) continue;
      if (e.meta && e.meta.partId === p.partId) continue;
      // Casing clearance 2.5" along wall, device projects up to ~4" off wall face
      const d = pointObbDist(p.cx, p.cy, p.cz, e.o, 0.21, 0.34, 0.08);
      if (d > 0) continue;
      // Skip openings whose bottom is above device (e.g. high transom) handled by z test; skip floor grilles under doors only if inside door
      const sev = "critical";
      pushClash({
        rule: "DEVICE_IN_OPENING", sev, aPid: p.partId, bPid: e.meta ? e.meta.partId : null, bKey: openingKey(e),
        bLabel: openingLabel(e), bObbs: [e.o], pt: [p.cx, p.cy, p.cz], parentId: p.parentId,
        desc: `${p.name} is positioned inside the ${openingLabel(e)}.`,
        fix: "Relocate the device onto solid wall framing at least 2½\" clear of the door/window casing (latch side preferred for switches)."
      });
    }
  }

  // 3. R2 & R3 — Wire, pipe & duct segments crossing openings or penetrating structural members
  for (let i = 0; i < runSegs.length; i++) {
    const s = runSegs[i];
    const bb = obbWorldAabb(s.o);
    grid.query(bb[0], bb[1], bb[2], bb[3], bb[4], bb[5], cand);
    const isHvacDuct = (s.meta.cat === "MEP_HVAC" || s.meta.cat === "MEP") && s.r >= 0.18;
    const isLargePipe = s.meta.cat === "MEP_PLUMB" && s.r >= 0.16;
    for (let k = 0; k < cand.length; k++) {
      const e = cand[k];
      if (e.meta && (e.meta.partId === s.meta.partId || e.meta.partId === s.meta.relId || e.meta.relId === s.meta.partId)) continue;
      if (e.isOpen) {
        // Opening volume shrunk 0.5" so runs in the header / below sill / at jamb edge don't flag
        const hit = segmentInsideObb(s.p0, s.p1, e.o, -0.04, 0.0, -0.06);
        if (hit && hit.len > 0.12) {
          const tm = 0.5 * (hit.t0 + hit.t1);
          const pt = [s.p0[0] + (s.p1[0] - s.p0[0]) * tm, s.p0[1] + (s.p1[1] - s.p0[1]) * tm, s.p0[2] + (s.p1[2] - s.p0[2]) * tm];
          const isDoor = (e.kind === "opening" ? e.o.kind === "DOOR" : e.cat === "DOOR") || (e.kind === "opening" && e.o.kind === "CASED");
          pushClash({
            rule: "RUN_THROUGH_OPENING", sev: isDoor ? "critical" : "major", aPid: s.meta.partId, bPid: e.meta ? e.meta.partId : null, bKey: openingKey(e),
            bLabel: openingLabel(e), bObbs: [e.o], pt, parentId: s.meta.parentId,
            desc: `${s.meta.name} passes ${hit.len.toFixed(1)}' through the ${openingLabel(e)}.`,
            fix: isDoor ? "Re-route the run over the door header (or under the floor) instead of across the opening." : "Re-route the run below the window sill or above the window header."
          });
        }
        continue;
      }
      if (!e.isStr) continue;
      const c = e.cat;
      let sev = null, why = "";
      if (STRUCT_CRIT.has(c)) { sev = "critical"; why = "cannot be cut or bored for MEP runs"; }
      else if (c === "FOOTING") { sev = "major"; why = "must not be penetrated except through a code-approved sleeve"; }
      else if (STRUCT_FRAME.has(c)) {
        if (isHvacDuct) { sev = "major"; why = "is too small to pass a duct of this size through"; }
        else if (isLargePipe) { sev = "warning"; why = "exceeds IRC R502.8 / R602.6 maximum bored-hole diameter for this pipe"; }
        else if (c === "TRUSS" && s.meta.cat !== "MEP_WIRE") { sev = "warning"; why = "is an engineered truss chord that may not be field-bored"; }
      }
      if (!sev) continue;
      const hit = segmentInsideObb(s.p0, s.p1, e.o, -0.03, -0.03, -0.03);
      if (!hit || hit.len < 0.04) continue;
      const tm = 0.5 * (hit.t0 + hit.t1);
      const pt = [s.p0[0] + (s.p1[0] - s.p0[0]) * tm, s.p0[1] + (s.p1[1] - s.p0[1]) * tm, s.p0[2] + (s.p1[2] - s.p0[2]) * tm];
      pushClash({
        rule: "RUN_THROUGH_STRUCTURE", sev, aPid: s.meta.partId, bPid: e.meta.partId, bKey: e.meta.partId,
        bLabel: e.meta.name, bObbs: [e.o], pt, parentId: s.meta.parentId,
        desc: `${s.meta.name} penetrates ${e.meta.name}, which ${why}.`,
        fix: STRUCT_CRIT.has(c) ? "Route the run below the girder/beam or around the post." : "Route the run parallel to the framing bay or offset it to clear the member."
      });
    }
  }

  // 4. R4 — Devices & fixtures not attached to any wall, ceiling, framing, cabinet or equipment surface
  for (let i = 0; i < deviceParts.length; i++) {
    const p = deviceParts[i];
    if (/POLE|PEDESTAL|YARD-LIGHT|PENDANT|CHAIN|FLOOD-POLE|LAMPPOST/i.test(p.partId)) continue;
    const lim = p.cat === "MEP_LIGHT" ? 0.85 : 0.45;
    grid.query(p.cx - 2, p.cx + 2, p.cy - 2, p.cy + 2, p.cz - 2, p.cz + 2, cand);
    let best = Infinity;
    for (let k = 0; k < cand.length; k++) {
      const e = cand[k];
      if (!e.isSup || !e.meta || e.meta.partId === p.partId) continue;
      const d = pointObbDist(p.cx, p.cy, p.cz, e.o);
      if (d < best) best = d;
      if (best <= lim) break;
    }
    if (best > lim) {
      pushClash({
        rule: "FLOATING_DEVICE", sev: "major", aPid: p.partId, bPid: null, bKey: "",
        bLabel: best === Infinity ? "No surface within 2'" : `Nearest surface ${(best * 12).toFixed(0)}" away`,
        bObbs: [], pt: [p.cx, p.cy, p.cz], parentId: p.parentId,
        desc: `${p.name} is not attached to any wall, ceiling, framing, cabinet or equipment surface (${best === Infinity ? "nothing within 2'" : (best * 12).toFixed(0) + "\" gap"}).`,
        fix: "Move the device onto the nearest wall/ceiling face or framing member, or add the missing wall/support it mounts to."
      });
    }
  }

  // 5. R5 — Exposed (unconcealed) wire / supply / drain runs inside finished living spaces
  const exposedByPid = new Map();
  for (let i = 0; i < runSegs.length; i++) {
    const s = runSegs[i];
    if (!FINISHED_ROOMS.has(s.meta.parentId)) continue;
    if (s.meta.cat !== "MEP_WIRE" && s.meta.cat !== "MEP_PLUMB") continue;
    if (/DOWNSPOUT|GUTTER|SILLCOCK|BIBB|EXT-|HYDRANT/i.test(s.meta.partId)) continue; // exterior-mounted by design
    const L = 2 * s.o.hu;
    if (L < 1.0) continue;
    const nS = Math.max(1, Math.floor((L - 0.6) / 0.75));
    for (let k = 0; k <= nS; k++) {
      const t = (0.3 + k * ((L - 0.6) / Math.max(1, nS))) / L;
      const px = s.p0[0] + (s.p1[0] - s.p0[0]) * t, py = s.p0[1] + (s.p1[1] - s.p0[1]) * t, pz = s.p0[2] + (s.p1[2] - s.p0[2]) * t;
      const zLo = s.meta.parentId === "RM-LL-FAM" ? -7.4 : 0.95, zHi = s.meta.parentId === "RM-LL-FAM" ? -0.75 : 7.85;
      if (pz < zLo || pz > zHi) continue;
      grid.query(px - 0.6, px + 0.6, py - 0.6, py + 0.6, pz - 0.6, pz + 0.6, cand);
      let concealed = false;
      for (let c = 0; c < cand.length; c++) {
        const e = cand[c];
        if (!e.isCon) continue;
        if (pointObbDist(px, py, pz, e.o, 0.28, 0.28, 0.28) <= 0) { concealed = true; break; }
      }
      if (!concealed) {
        const prev = exposedByPid.get(s.meta.partId);
        if (!prev) exposedByPid.set(s.meta.partId, { s, pt: [px, py, pz], n: 1 });
        else prev.n++;
      }
    }
  }
  exposedByPid.forEach(({ s, pt, n }) => {
    if (n < 2) return; // ignore single-sample grazes
    pushClash({
      rule: "EXPOSED_RUN", sev: "warning", aPid: s.meta.partId, bPid: null, bKey: "",
      bLabel: `~${(n * 0.75).toFixed(1)}' exposed`, bObbs: [], pt, parentId: s.meta.parentId,
      desc: `About ${(n * 0.75).toFixed(1)}' of ${s.meta.name} runs through open room air instead of inside a wall, floor, ceiling or cabinet.`,
      fix: "Re-route inside the nearest stud wall, joist bay or attic, or confirm in photos if it is genuinely surface-mounted."
    });
  });

  clashes.sort((a, b) => (CLASH_SEV_RANK[a.sev] - CLASH_SEV_RANK[b.sev]) || (CLASH_RULES[a.rule].order - CLASH_RULES[b.rule].order));
  const counts = { total: clashes.length, critical: 0, major: 0, warning: 0, byRule: {} };
  clashes.forEach(c => {
    counts[c.sev]++;
    counts.byRule[c.rule] = (counts.byRule[c.rule] || 0) + 1;
    const am = pm.get(c.aPid);
    c.aName = am ? am.name : c.aPid;
    c.zone = clashZoneLabel(c.parentId);
  });
  _clashReport = {
    clashes, counts,
    ms: Math.round(performance.now() - t0),
    checked: { devices: deviceParts.length, runSegments: runSegs.length, openings: cat.openings.length, indexed: idxEntries.length }
  };
  const lensBtn = document.getElementById("ot-lens-clashes");
  const isSimpleLens = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (lensBtn) lensBtn.textContent = `${isSimpleLens ? "Checks" : "Clashes"} (${clashes.length})`;
  return _clashReport;
}

function buildClashLensRoots() {
  const rep = runPropertyClashDetection(false);
  const byRule = new Map();
  rep.clashes.forEach(c => {
    let arr = byRule.get(c.rule);
    if (!arr) { arr = []; byRule.set(c.rule, arr); }
    arr.push(c);
  });
  const roots = [];
  Object.keys(CLASH_RULES).sort((a, b) => CLASH_RULES[a].order - CLASH_RULES[b].order).forEach(rk => {
    const list = byRule.get(rk);
    if (!list || !list.length) return;
    const byZone = new Map();
    list.forEach(c => {
      let z = byZone.get(c.zone);
      if (!z) { z = []; byZone.set(c.zone, z); }
      z.push(c);
    });
    const worst = list.reduce((m, c) => CLASH_SEV_RANK[c.sev] < CLASH_SEV_RANK[m] ? c.sev : m, "warning");
    const zoneNodes = Array.from(byZone.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([zn, zl]) => ({
      id: `clash:zone:${rk}:${zn}`,
      kind: "group",
      label: zn,
      pipHex: CLASH_SEV_HEX[zl.reduce((m, c) => CLASH_SEV_RANK[c.sev] < CLASH_SEV_RANK[m] ? c.sev : m, "warning")],
      children: zl.map(c => ({
        id: c.id,
        kind: "clash",
        clash: c,
        label: `${c.aName}  ⟷  ${c.bLabel}`,
        pipHex: CLASH_SEV_HEX[c.sev],
        children: []
      }))
    }));
    roots.push({
      id: `clash:rule:${rk}`,
      kind: "root",
      label: `${CLASH_RULES[rk].icon} ${CLASH_RULES[rk].label}`,
      pipHex: CLASH_SEV_HEX[worst],
      children: zoneNodes
    });
  });
  if (!roots.length) {
    roots.push({ id: "clash:none", kind: "root", label: "✅ No clashes detected across the property", pipHex: "#10b981", children: [] });
  }
  return roots;
}

function selectClashRecord(c) {
  if (!c) return;
  const cat = ensurePropertyCatalog();
  const am = cat.partsMap.get(c.aPid);
  if (am) {
    const liveArr = partBoxesById.get(am.partId);
    const pObj = (liveArr && liveArr.length)
      ? Object.assign({}, am, { cx: liveArr[0].cx, cy: liveArr[0].cy, cz: liveArr[0].cz })
      : Object.assign({}, am);
    selectPart(pObj, false, true);
  }
  state.activeClash = c;
  // Keep the conflicting member solid inside the X-ray shell as well
  if (c.bPid && state.autoXraySet) {
    state.autoXraySet.add(c.bPid);
    syncVisAndDetailTargets(true);
  }
  if (c.pt && c.pt[2] < -0.18 && !state.autoGroundXray) {
    state.autoGroundXray = true;
    shadowDirty = true;
  }
  syncInspector();
  requestRender();
}

function flyToActiveClash() {
  const c = state.activeClash;
  if (!c || !c.pt) return;
  closePhotoLensCard();
  startFlight({ target: { x: c.pt[0], y: c.pt[1], z: c.pt[2] }, dist: 7.5, el: Math.max(0.28, Math.min(0.75, state.el)), ortho: false }, 400);
}

function rerunClashDetection() {
  _clashReport = null;
  runPropertyClashDetection(true);
  if (state.treeLens === "clashes") {
    _treeCache.key = "";
    rebuildAndRenderObjectTree();
  }
}

// ============================================================================
// Evidence / Photo-Verification Engine
//   verified  = confirmed by photo, invoice, record, field walk, ortho or listing
//   partial   = part confirmed, part deduced (e.g. "PHOTO-VERIFIED PANEL + DEDUCED")
//   predicted = code-predicted / era-deduced, never seen
//   standard  = standard construction assumed from code tables (framing, fasteners)
// ============================================================================
const PROV_CLASSES = {
  verified:  { order: 3, label: "Verified (Photo / Record)",       short: "Verified",  hex: "#16a34a", rgb: [22, 163, 74] },
  partial:   { order: 1, label: "Partly Verified + Deduced",       short: "Partial",   hex: "#84cc16", rgb: [132, 204, 22] },
  predicted: { order: 0, label: "Code-Predicted / Era-Deduced",    short: "Predicted", hex: "#f59e0b", rgb: [245, 158, 11] },
  standard:  { order: 2, label: "Standard Construction Assumed",   short: "Assumed",   hex: "#64748b", rgb: [100, 116, 139] }
};
const PROV_HARD_RX = /PHOTO|FIELD[- ]VERIFIED|INVOICE|OWNER[- ]VERIFIED|BILLING|VENDOR|MLS|LISTING|ORTHO[- ](VERIFIED|CALIBRATED)|MAP[- ]VERIFIED|VIDEO|DIRECTORY|WELLOGIC|EGLE|HEALTH[- ]DEPT|PERMIT|ACCT #|REPORTED|VERIFIED/i;
const PROV_SOFT_RX = /PREDICTED|DEDUCED|ASSUMED|ESTIMATED/i;
const _provCache = new Map();

function provClassForMeta(m) {
  if (!m) return "standard";
  if (m.isFastener) return "standard";
  const pid = m.partId || "";
  const hit = pid ? _provCache.get(pid) : null;
  if (hit) return hit;
  const txt = `${m.code || ""} ${m.mat || ""} ${m.fasteners || ""}`;
  const hard = PROV_HARD_RX.test(txt), soft = PROV_SOFT_RX.test(txt);
  const cls = hard && soft ? "partial" : (hard ? "verified" : (soft ? "predicted" : "standard"));
  if (pid) _provCache.set(pid, cls);
  return cls;
}

function getProvenanceSummary() {
  const cat = ensurePropertyCatalog();
  if (cat._provSummary) return cat._provSummary;
  const counts = { verified: 0, partial: 0, predicted: 0, standard: 0 };
  const byZone = new Map();
  for (let i = 0; i < cat.partsList.length; i++) {
    const p = cat.partsList[i];
    const c = provClassForMeta(p);
    counts[c]++;
    let z = byZone.get(p.parentId);
    if (!z) { z = { parentId: p.parentId, verified: [], partial: [], predicted: [], standard: [] }; byZone.set(p.parentId, z); }
    z[c].push(p);
  }
  const total = cat.partsList.length;
  // Evidence score excludes "standard" framing/fasteners (code-table geometry nobody photographs piece by piece)
  const judged = counts.verified + counts.partial + counts.predicted;
  cat._provSummary = {
    counts, total, byZone,
    pctVerified: judged ? Math.round(100 * (counts.verified + 0.5 * counts.partial) / judged) : 0
  };
  return cat._provSummary;
}

// Category -> concrete photo instruction used for room-by-room shot lists
const SHOT_GUIDE = [
  { cats: ["MEP_PANEL"], text: "Electrical panel / meter: cover closed, cover open (breakers), and a sharp close-up of the circuit directory" },
  { cats: ["MEP_DEVICE"], text: "Switches, outlets & GFCIs: step back ~6' so each device AND the nearest door, window or corner is in frame" },
  { cats: ["MEP_LIGHT"], text: "Light fixtures: wide shot of each ceiling/wall fixture showing where it sits relative to the walls" },
  { cats: ["MEP_WIRE"], text: "Wiring: open joist bays (basement/crawl/attic), cable entries at the panel, and any surface conduit runs" },
  { cats: ["MEP_PLUMB"], text: "Plumbing: under every sink, behind toilets, water heater top fittings, exposed pipe runs, and roof vent stacks from outside" },
  { cats: ["MEP_HVAC", "MEP"], text: "HVAC: each supply register & return grille in context, furnace + plenum, visible duct trunks, exhaust fans" },
  { cats: ["APPLIANCE"], text: "Appliances & equipment: full view plus the model/serial data plate" },
  { cats: ["CABINET", "FURNITURE"], text: "Built-ins & cabinetry: straight-on wide shot of each wall" },
  { cats: ["DOOR", "WINDOW", "SCREEN_PANEL", "HINGE", "HARDWARE"], text: "Doors & windows: each opening straight-on, plus the hinge and lock side" },
  { cats: ["TRUSS", "PURLIN", "CARRIER", "CEIL_LINER", "LINER_PANEL", "VAPOR_INSUL"], text: "Attic / ceiling: from the hatch with flash \u2014 truss spacing, insulation, vent pipes and duct runs" },
  { cats: ["STUD", "PLATE", "INT_WALL", "GIRT", "POST", "BEAM", "JOIST", "SUBFLOOR", "STAIR", "GUSSET", "CLIP", "BOLT"], text: "Framing: any exposed framing \u2014 garage, unfinished basement ceiling, barn posts/girts" },
  { cats: ["FOOTING", "STEM_WALL", "FLOOR_SLAB", "SUBBASE", "ANCHOR_BOLT"], text: "Foundation: exposed foundation at grade on each side, plus basement walls and floor" },
  { cats: ["ROOF_PANEL", "SHINGLE", "STARTER_SHINGLE", "RIDGE_CAP", "UNDERLAYMENT", "OSB_SHEET", "TRIM"], text: "Roof: each slope from the ground plus every penetration (vents, chimney, stacks)" },
  { cats: ["WALL_PANEL", "GABLE_PANEL", "FINISH_FLOOR"], text: "Exterior walls & finishes: each elevation straight-on" },
  { cats: ["SITE_UTIL"], text: "Site utilities: wellhead, septic lids/risers, LP tanks + regulators, meter poles, transformer, hydrants" },
  { cats: ["SITE_CIVIL", "FENCE_RUN", "FARM_GATE", "TREE_PINE", "TREE_DECID"], text: "Site: driveways, culverts, fence corners and gates, notable trees" }
];

function buildShotListForParts(parts, maxPerGuide = 3) {
  const out = [];
  SHOT_GUIDE.forEach(g => {
    const items = parts.filter(p => g.cats.includes(p.cat));
    if (!items.length) return;
    const names = items.slice(0, maxPerGuide).map(p => p.name.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s{2,}/g, " ").trim());
    out.push({ text: g.text, count: items.length, examples: names });
  });
  return out;
}

function getZoneNeedsPhoto(parentId) {
  const sum = getProvenanceSummary();
  const z = sum.byZone.get(parentId);
  if (!z) return [];
  return z.predicted.concat(z.partial);
}

function buildFullShotListText() {
  const sum = getProvenanceSummary();
  const zones = Array.from(sum.byZone.values())
    .map(z => ({ z, need: z.predicted.length + z.partial.length }))
    .filter(e => e.need > 0)
    .sort((a, b) => b.need - a.need);
  const lines = [];
  const propTitle = (typeof getActivePropertyDisplayTitle === "function") ? getActivePropertyDisplayTitle() : "ParcelCraft Property";
  lines.push(`${propTitle} \u2014 Photo Shot List (${new Date().toLocaleDateString()})`);
  lines.push(`Evidence score: ${sum.pctVerified}% \u00b7 ${sum.counts.verified} verified \u00b7 ${sum.counts.partial} partly verified \u00b7 ${sum.counts.predicted} predicted \u00b7 ${sum.counts.standard} standard-assumed`);
  lines.push("");
  zones.forEach(({ z, need }) => {
    lines.push(`## ${clashZoneLabel(z.parentId)} \u2014 ${need} item(s) to photograph`);
    buildShotListForParts(z.predicted.concat(z.partial)).forEach(s => {
      lines.push(`[ ] ${s.text} (${s.count}) \u2014 e.g. ${s.examples.join("; ")}`);
    });
    lines.push("");
  });
  return lines.join("\n");
}

function copyTextToClipboard(txt, okMsg) {
  const done = () => { tooltip.textContent = okMsg || "Copied to clipboard"; tooltip.style.left = "50%"; tooltip.style.top = "70px"; tooltip.style.display = "block"; setTimeout(() => { tooltip.style.display = "none"; }, 1600); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy());
  } else fallbackCopy();
  function fallbackCopy() {
    const ta = document.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) {}
    document.body.removeChild(ta);
  }
}

function copyFullShotList() {
  copyTextToClipboard(buildFullShotListText(), "Full property shot list copied");
}

function copySelectedZoneShotList() {
  const g = state.selectedGroupNode;
  if (!g || !g.nodeRef) return;
  const nd = g.nodeRef;
  if (nd.verifyAll) { copyFullShotList(); return; }
  const pid = nd.verifyZone;
  if (!pid) return;
  const items = buildShotListForParts(getZoneNeedsPhoto(pid));
  const txt = [`${clashZoneLabel(pid)} \u2014 Photo Shot List`].concat(items.map(s => `[ ] ${s.text} (${s.count}) \u2014 e.g. ${s.examples.join("; ")}`)).join("\n");
  copyTextToClipboard(txt, "Room shot list copied");
}

function buildVerifyLensRoots() {
  const sum = getProvenanceSummary();
  const roots = [];
  roots.push({
    id: "ver:shotlist",
    kind: "root",
    verifyAll: true,
    label: `\ud83d\udccb Full Property Shot List \u2014 ${sum.pctVerified}% evidence score`,
    pipHex: "#38bdf8",
    children: []
  });
  const zones = Array.from(sum.byZone.values())
    .map(z => {
      const judged = z.verified.length + z.partial.length + z.predicted.length;
      const pct = judged ? Math.round(100 * (z.verified.length + 0.5 * z.partial.length) / judged) : 100;
      return { z, pct, need: z.predicted.length + z.partial.length };
    })
    .sort((a, b) => (b.need - a.need) || a.pct - b.pct);
  zones.forEach(({ z, pct, need }) => {
    const groups = [];
    ["predicted", "partial", "standard", "verified"].forEach(cls => {
      const list = z[cls];
      if (!list.length) return;
      const leafs = list.map(pm => ({
        id: `ver:part:${pm.partId}`,
        kind: "part",
        label: pm.name,
        cat: pm.cat,
        pipHex: PROV_CLASSES[cls].hex,
        partMeta: pm,
        children: []
      }));
      const gid = `ver:${z.parentId}:${cls}`;
      groups.push({
        id: gid,
        kind: "group",
        label: `${PROV_CLASSES[cls].label}`,
        pipHex: PROV_CLASSES[cls].hex,
        children: maybeClusterSiblingNodes(leafs, gid, true)
      });
    });
    roots.push({
      id: `ver:zone:${z.parentId}`,
      kind: "root",
      itemId: ITEMS[z.parentId] ? z.parentId : undefined,
      verifyZone: z.parentId,
      label: `${clashZoneLabel(z.parentId)} \u2014 ${pct}% \u00b7 ${need} to photograph`,
      pipHex: pct >= 70 ? "#16a34a" : (pct >= 40 ? "#f59e0b" : "#ef4444"),
      children: groups
    });
  });
  return roots;
}

// ---- Color-by-evidence 3D tint (recolors triangles by the part box that contains them) ----
let _provLegendEl = null;
function syncProvenanceLegend() {
  if (!_provLegendEl) {
    const vp = document.getElementById("viewport");
    if (!vp) return;
    _provLegendEl = document.createElement("div");
    _provLegendEl.id = "prov-legend";
    _provLegendEl.style.cssText = "display:none; position:absolute; bottom:48px; left:50%; transform:translateX(-50%); z-index:22; background:var(--card); border:1px solid var(--border); border-radius:10px; padding:6px 12px; font-size:12px; box-shadow:0 8px 24px rgba(0,0,0,0.3); gap:12px; align-items:center; white-space:nowrap;";
    vp.appendChild(_provLegendEl);
  }
  if (!state.provMode) { _provLegendEl.style.display = "none"; return; }
  const sum = getProvenanceSummary();
  const sw = (cls) => `<span style="display:inline-flex; align-items:center; gap:5px;"><span style="width:11px; height:11px; border-radius:3px; background:${PROV_CLASSES[cls].hex};"></span>${PROV_CLASSES[cls].short} ${sum.counts[cls].toLocaleString()}</span>`;
  _provLegendEl.innerHTML = `<strong>Evidence ${sum.pctVerified}%</strong>${sw("verified")}${sw("partial")}${sw("predicted")}${sw("standard")}<span style="color:var(--muted-foreground);">Grey = shell / not itemized \u00b7 V to toggle</span>`;
  _provLegendEl.style.display = "flex";
}

function toggleProvenanceTint(force) {
  state.provMode = force !== undefined ? !!force : !state.provMode;
  syncVisAndDetailTargets(true);
  sceneDirty = true;
  shadowDirty = true;
  syncProvenanceLegend();
  if (state.leftTab === "explorer") updateTreeStatHeader(state.treeFilter ? _flatTreeRows.length : null);
  requestRender();
}

function applyProvenanceTint() {
  if (!state.provMode || typeof MESH_ARENA === "undefined") return;
  const tS = glBufs.hasDelta ? 0.02 : 0.0;
  const entries = [];
  for (let i = 0; i < partPickBoxes.length; i++) {
    const b = partPickBoxes[i];
    if (!b.meta || !b.meta.partId) continue;
    const pad = 0.04;
    const o = {
      cx: b.cxBase + b.dcx * tS, cy: b.cyBase + b.dcy * tS, cz: b.czBase + b.dcz * tS,
      ux: b.ux, uy: b.uy, uz: b.uz, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz,
      hu: Math.max(0.02, (b.visHuBase + b.dvisHu * tS)) + pad,
      hv: Math.max(0.02, (b.visHvBase + b.dvisHv * tS)) + pad,
      hw: Math.max(0.02, (b.visHwBase + b.dvisHw * tS)) + pad
    };
    entries.push({ o, aabb: obbWorldAabb(o), vol: o.hu * o.hv * o.hw, rgb: PROV_CLASSES[provClassForMeta(b.meta)].rgb });
  }
  const grid = buildClashSpatialGrid(entries, 4.0);
  const cand = [];
  const tintArena = (ar) => {
    const P = ar.P, C = ar.C, n = ar.count - (ar.count % 3);
    for (let v = 0; v < n; v += 3) {
      const i3 = v * 3;
      const cx = (P[i3] + P[i3 + 3] + P[i3 + 6]) / 3, cy = (P[i3 + 1] + P[i3 + 4] + P[i3 + 7]) / 3, cz = (P[i3 + 2] + P[i3 + 5] + P[i3 + 8]) / 3;
      grid.query(cx - 0.01, cx + 0.01, cy - 0.01, cy + 0.01, cz - 0.01, cz + 0.01, cand);
      let best = null, bestVol = Infinity;
      for (let k = 0; k < cand.length; k++) {
        const e = cand[k];
        if (e.vol >= bestVol) continue;
        if (pointObbDist(cx, cy, cz, e.o) <= 0) { best = e; bestVol = e.vol; }
      }
      for (let q = 0; q < 3; q++) {
        const c4 = (v + q) * 4;
        const lum = (0.299 * C[c4] + 0.587 * C[c4 + 1] + 0.114 * C[c4 + 2]) / 255;
        if (best) {
          const k2 = 0.72 + 0.28 * lum;
          C[c4] = best.rgb[0] * k2; C[c4 + 1] = best.rgb[1] * k2; C[c4 + 2] = best.rgb[2] * k2;
        } else {
          const g = 70 + 95 * lum;
          C[c4] = g; C[c4 + 1] = g + 4; C[c4 + 2] = g + 10;
        }
      }
    }
  };
  tintArena(MESH_ARENA.opaque);
  tintArena(MESH_ARENA.trans);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueCol); gl.bufferData(gl.ARRAY_BUFFER, MESH_ARENA.opaque.C.subarray(0, MESH_ARENA.opaque.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transCol);  gl.bufferData(gl.ARRAY_BUFFER, MESH_ARENA.trans.C.subarray(0, MESH_ARENA.trans.count * 4), gl.STATIC_DRAW);
}

// Top-Level HTML Handlers for shell_template.html
function setTreeLens(lens) {
  if (!["assembly", "systems", "similar", "clashes", "verify"].includes(lens)) return;
  state.treeLens = lens;
  rebuildAndRenderObjectTree();
  if (state.selectedPart || state.selectedId) syncTreeToViewportSelection(false);
}

let _treeFilterTimer = null;
function onTreeFilterInput(val) {
  state.treeFilter = String(val || "");
  const expBomBtn = document.getElementById("btn-tree-export-bom");
  if (expBomBtn) {
    expBomBtn.style.display = state.treeLens === "similar" ? "inline-flex" : "none";
  }
  const clrBtn = document.getElementById("tree-filter-clear");
  if (clrBtn) clrBtn.style.display = state.treeFilter ? "flex" : "none";
  if (_treeFilterTimer) clearTimeout(_treeFilterTimer);
  _treeFilterTimer = setTimeout(() => {
    const vp = document.getElementById("explorer-viewport");
    if (vp) vp.scrollTop = 0;
    rebuildFlatVisibleTreeRows();
    renderVirtualTreeViewport();
  }, 45);
}

function clearTreeFilter() {
  state.treeFilter = "";
  const inp = document.getElementById("tree-filter");
  if (inp) inp.value = "";
  const vp = document.getElementById("explorer-viewport");
  if (vp) vp.scrollTop = 0;
  rebuildFlatVisibleTreeRows();
  renderVirtualTreeViewport();
}

function resetAllTreeVisibility() {
  state.hiddenSet.clear();
  state.manualIsoSet = null;
  state.autoXraySet = null;
  state.isolatedPartId = null;
  state.isolatedRelId = null;
  state.highlightCat = null;
  state.selectedGroupNode = null;
  syncVisAndDetailTargets();
  if (state.inspectorOpen) syncInspector();
}

function toggleTreeClusterOrScope() {
  if (state.treeLens === "verify") {
    toggleProvenanceTint();
    return;
  }
  if (state.treeLens === "clashes") {
    rerunClashDetection();
    return;
  }
  if (state.treeLens === "similar") {
    state.treeSimilarScope = state.treeSimilarScope === "all" ? "bldg" : "all";
  } else {
    state.treeClusterSimilar = !state.treeClusterSimilar;
  }
  _treeCache.key = "";
  rebuildAndRenderObjectTree();
}

function revealSelectedInTree() {
  if (state.treeFilter) {
    state.treeFilter = "";
    const inp = document.getElementById("tree-filter");
    if (inp) inp.value = "";
  }
  syncTreeToViewportSelection(true);
}

function collapseAllTreeNodes() {
  const expSet = _treeExpandedByLens[state.treeLens];
  if (expSet) expSet.clear();
  const vp = document.getElementById("explorer-viewport");
  if (vp) vp.scrollTop = 0;
  rebuildFlatVisibleTreeRows();
  renderVirtualTreeViewport();
}

function onExplorerScroll() {
  renderVirtualTreeViewport();
}

function renderExplorerTree() {
  if (state.leftTab !== "explorer") return;
  if (_treeCache.key && state.treeLens === "similar" && state.treeSimilarScope === "bldg") {
    ensureActiveTreeBuilt();
    rebuildFlatVisibleTreeRows();
  }
  renderVirtualTreeViewport();
}

// ============================================================================
// BOM CSV Export + Property Equipment & Hazard Register
// ============================================================================
function csvEsc(val) {
  const s = String(val == null ? "" : val).replace(/\r?\n/g, " ").trim();
  const needQ = s.indexOf(",") !== -1 || s.indexOf('"') !== -1;
  return needQ ? `"${s.replace(/"/g, '""')}"` : s;
}

function triggerTextDownload(filename, text, mime, subfolder) {
  if (typeof window.__desktopExportFile === "function") {
    window.__desktopExportFile(filename, text, subfolder || "Exports");
    return;
  }
  const blob = new Blob([text], { type: `${mime};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

function triggerCsvDownload(filename, csvText, subfolder) {
  triggerTextDownload(filename, "\uFEFF" + csvText, "text/csv", subfolder || "Exports");
}

function bomDisciplineLabel(catKey) {
  for (let i = 0; i < SIMILAR_DISCIPLINES.length; i++) {
    if (SIMILAR_DISCIPLINES[i].cats.has(catKey)) return SIMILAR_DISCIPLINES[i].label;
  }
  return "Other / Misc";
}

function buildBomCsvString() {
  const cat = ensurePropertyCatalog();
  const activeSk = state.treeSimilarScope === "bldg" ? (getSelectedStructKey() || "HOUSE") : null;
  const inScope = (parentId) => !activeSk || structKeyForParentId(parentId) === activeSk || parentId === activeSk;
  const qToks = String(state.treeFilter || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesFilter = (str) => !qToks.length || qToks.every(t => str.indexOf(t) !== -1);

  const grouped = new Map();
  for (let i = 0; i < cat.partsList.length; i++) {
    const pm = cat.partsList[i];
    if (!inScope(pm.parentId)) continue;
    const disc = bomDisciplineLabel(pm.cat);
    const catLbl = PART_CAT_LABELS[pm.cat] || pm.cat;
    const ser = computeSeriesClusterName(pm.name);
    const zLbl = zoneLabelForParentId(pm.parentId);
    const hay = `${disc} ${catLbl} ${ser} ${zLbl} ${pm.mat || ""} ${pm.dims || ""} ${pm.code || ""}`.toLowerCase();
    if (!matchesFilter(hay)) continue;
    const key = `${pm.cat}|${ser}|${pm.parentId}`;
    let row = grouped.get(key);
    if (!row) {
      row = {
        disc, catLbl, ser, qty: 0, unit: "ea", zLbl,
        mat: pm.mat || "", dims: pm.dims || "", code: pm.code || "",
        ev: (PROV_CLASSES[provClassForMeta(pm)] && PROV_CLASSES[provClassForMeta(pm)].label) || "Standard Construction Assumed"
      };
      grouped.set(key, row);
    }
    row.qty += 1;
  }

  for (let i = 0; i < cat.fastGroups.length; i++) {
    const fg = cat.fastGroups[i];
    if (!inScope(fg.parentId)) continue;
    const disc = bomDisciplineLabel(fg.cat);
    const catLbl = PART_CAT_LABELS[fg.cat] || fg.cat;
    const ser = `${fg.labelPrefix} (${fg.attach || "Fastener Schedule"})`;
    const zLbl = zoneLabelForParentId(fg.parentId);
    const hay = `${disc} ${catLbl} ${ser} ${zLbl} ${fg.mat || ""} ${fg.dims || ""}`.toLowerCase();
    if (!matchesFilter(hay)) continue;
    const key = `F:${fg.cat}|${ser}|${fg.parentId}`;
    let row = grouped.get(key);
    if (!row) {
      row = {
        disc, catLbl, ser, qty: 0, unit: "pcs", zLbl,
        mat: fg.mat || "", dims: fg.dims || "",
        code: "Standard Code / Manufacturer Fastener Schedule",
        ev: "Standard Construction"
      };
      grouped.set(key, row);
    }
    row.qty += fg.count;
  }

  const lines = [
    ["Discipline", "Category", "Series / Item Name", "Quantity", "Unit", "Structure / Zone", "Material", "Dimensions", "Code / Spec", "Evidence Status"].map(csvEsc).join(",")
  ];
  const sorted = Array.from(grouped.values()).sort((a, b) =>
    a.disc.localeCompare(b.disc) || a.catLbl.localeCompare(b.catLbl) || a.zLbl.localeCompare(b.zLbl) || a.ser.localeCompare(b.ser)
  );
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    lines.push([r.disc, r.catLbl, r.ser, r.qty, r.unit, r.zLbl, r.mat, r.dims, r.code, r.ev].map(csvEsc).join(","));
  }
  return lines.join("\r\n");
}
if (typeof window !== "undefined") window.__pcBomCsvPreview = buildBomCsvString;

function exportBomCsv() {
  const csvText = buildBomCsvString();
  const activeSk = state.treeSimilarScope === "bldg" ? (getSelectedStructKey() || "HOUSE") : "ALL";
  const scopeSlug = activeSk.replace(/[^A-Za-z0-9_-]/g, "_");
  const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${slug}_BOM_${scopeSlug}_${today}.csv`, csvText, "BOM");
  const btn = document.getElementById("btn-tree-export-bom");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

let _showAddEquipForm = false;

function getEquipmentRegisterList() {
  const root = typeof window !== "undefined" ? window : globalThis;
  if (Array.isArray(root.__activePropertyEquipment) && root.__activePropertyEquipment.length > 0) {
    return root.__activePropertyEquipment;
  }
  if (root.__parcelCraftActiveRichPack && Array.isArray(root.__parcelCraftActiveRichPack.EQUIPMENT_REGISTER)) {
    return root.__parcelCraftActiveRichPack.EQUIPMENT_REGISTER;
  }
  return Array.isArray(root.__activePropertyEquipment) ? root.__activePropertyEquipment : [];
}
if (typeof window !== "undefined") window.getEquipmentRegisterList = getEquipmentRegisterList;

function persistEquipmentRegisterList(nextList) {
  const arr = Array.isArray(nextList) ? nextList : [];
  if (typeof window !== "undefined") {
    window.__activePropertyEquipment = arr;
    if (typeof window.__persistPropertyEquipment === "function") {
      window.__persistPropertyEquipment(arr);
    } else {
      try { localStorage.setItem("parcelcraft_equipment_v1", JSON.stringify(arr)); } catch (e) {}
    }
  }
}

function toggleAddEquipmentForm(forceVal) {
  _showAddEquipForm = forceVal !== undefined ? !!forceVal : !_showAddEquipForm;
  renderEquipmentRegister();
}

function saveNewEquipmentEntryUI(btnEl) {
  const box = document.getElementById("equip-list");
  const form = btnEl ? btnEl.closest(".equip-add-form") : (box ? box.querySelector(".equip-add-form") : null);
  if (!form) return;
  const priority = (form.querySelector(".eq-add-priority")?.value || "ACTIVE").trim();
  const code = (form.querySelector(".eq-add-code")?.value || "").trim() || ("EQ-" + Date.now().toString(36).slice(-4).toUpperCase());
  const name = (form.querySelector(".eq-add-name")?.value || "").trim();
  if (!name) return;
  const location = (form.querySelector(".eq-add-loc")?.value || "").trim() || "General / Utility";
  const makeModel = (form.querySelector(".eq-add-spec")?.value || "").trim() || "Standard Specification";
  const feed = (form.querySelector(".eq-add-feed")?.value || "").trim() || "Unassigned utility feed";
  const notes = (form.querySelector(".eq-add-notes")?.value || "").trim() || "";
  const itemId = (form.querySelector(".eq-add-struct")?.value || "").trim() || "STR-01";
  const cur = getEquipmentRegisterList().slice();
  cur.unshift({ priority, code, name, location, makeModel, feed, notes, itemId, partId: "" });
  persistEquipmentRegisterList(cur);
  _showAddEquipForm = false;
  renderEquipmentRegister();
}

function deleteEquipmentEntryUI(code) {
  const prev = getEquipmentRegisterList().find(r => r && r.code === code);
  const next = getEquipmentRegisterList().filter(r => r && r.code !== code);
  persistEquipmentRegisterList(next);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.name || code,
      undo: () => {
        const list = getEquipmentRegisterList().slice();
        if (!list.some(r => r && r.code === snap.code)) list.push(snap);
        persistEquipmentRegisterList(list);
        renderEquipmentRegister();
      },
      redo: () => {
        persistEquipmentRegisterList(getEquipmentRegisterList().filter(r => r && r.code !== snap.code));
        renderEquipmentRegister();
      }
    });
  }
  renderEquipmentRegister();
}

function setEquipFilter(f) {
  state.equipFilter = f || "ALL";
  ["ALL", "SAFETY", "MAINTENANCE", "ACTIVE", "RETIRED"].forEach(k => {
    document.getElementById("equip-flt-" + k)?.setAttribute("data-active", state.equipFilter === k ? "true" : "false");
  });
  renderEquipmentRegister();
}

function openEquipmentRegister() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setUtilitiesTab === "function") {
    setUtilitiesTab("equipment");
    setActiveWorkspace("utilities");
    return;
  }
  const modal = document.getElementById("equip-modal");
  if (!modal) return;
  modal.style.display = "flex";
  setEquipFilter(state.equipFilter || "ALL");
  const inp = document.getElementById("equip-search");
  if (inp) { inp.focus(); }
}

function closeEquipmentRegister() {
  if (typeof isModalDocked === "function" && isModalDocked("equip-modal")) {
    if (typeof setUtilitiesTab === "function") setUtilitiesTab("panels");
    return;
  }
  const modal = document.getElementById("equip-modal");
  if (modal) modal.style.display = "none";
}

function getFilteredEquipmentRows() {
  const rank = { SAFETY: 0, MAINTENANCE: 1, ACTIVE: 2, RETIRED: 3 };
  const f = state.equipFilter || "ALL";
  const q = String(document.getElementById("equip-search")?.value || "").trim().toLowerCase();
  const toks = q.split(/\s+/).filter(Boolean);
  return getEquipmentRegisterList()
    .map((r, origIdx) => ({ r, origIdx }))
    .filter(({ r }) => {
      if (f !== "ALL" && r.priority !== f) return false;
      if (!toks.length) return true;
      const hay = `${r.priority} ${r.code} ${r.name} ${r.location} ${r.makeModel} ${r.feed} ${r.notes}`.toLowerCase();
      return toks.every(tk => hay.indexOf(tk) !== -1);
    })
    .sort((a, b) => ((rank[a.r.priority] ?? 9) - (rank[b.r.priority] ?? 9)) || (a.origIdx - b.origIdx));
}

let _openServiceFormCode = null;

function getMaintenanceEntries() {
  if (typeof window !== "undefined" && Array.isArray(window.__maintenanceLog)) {
    return window.__maintenanceLog;
  }
  return [];
}

function getMaintEntriesForCode(code) {
  return getMaintenanceEntries().filter(e => e && e.code === code);
}

function persistMaintEntries(nextList) {
  if (typeof window !== "undefined") {
    window.__maintenanceLog = nextList;
    if (typeof window.__persistMaintenanceLog === "function") {
      window.__persistMaintenanceLog();
    } else {
      try { localStorage.setItem("parcelcraft_maint_log_v1", JSON.stringify(nextList)); } catch (e) {}
    }
  }
}

function toggleEquipServiceForm(code) {
  _openServiceFormCode = (_openServiceFormCode === code) ? null : code;
  renderEquipmentRegister();
}

function saveEquipServiceEntry(btnEl, code) {
  const form = btnEl.closest(".equip-svc-form");
  if (!form) return;
  const dateVal = (form.querySelector(".svc-date")?.value || "").trim() || new Date().toISOString().slice(0, 10);
  const costVal = parseFloat(form.querySelector(".svc-cost")?.value || "0") || 0;
  const notesVal = (form.querySelector(".svc-notes")?.value || "").trim();
  if (!notesVal) return;
  const entry = {
    id: "ML-" + Date.now().toString(36).toUpperCase(),
    code,
    date: dateVal,
    cost: Number(costVal.toFixed(2)),
    notes: notesVal
  };
  persistMaintEntries([entry, ...getMaintenanceEntries()]);
  _openServiceFormCode = null;
  renderEquipmentRegister();
}

function deleteEquipServiceEntry(entryId) {
  persistMaintEntries(getMaintenanceEntries().filter(e => e.id !== entryId));
  renderEquipmentRegister();
}

function renderEquipmentRegister() {
  const box = document.getElementById("equip-list");
  if (!box) return;
  const allEquip = getEquipmentRegisterList();
  const rows = getFilteredEquipmentRows();
  const cntEl = document.getElementById("equip-count");
  if (cntEl) cntEl.textContent = `${rows.length} of ${allEquip.length} items`;
  const today = new Date().toISOString().slice(0, 10);
  const canOpenManuals = typeof window.openDocVaultSearch === "function" && window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.exists;
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const structOpts = (structs.length ? structs : [{ id: "STR-01", name: "Main Residence" }]).map(s => `<option value="${escHtml(s.id)}">${escHtml(s.id + " — " + s.name)}</option>`).join("");
  const addBarHtml = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
      <span class="equip-meta">Log HVAC, electrical panels, wells, septic, pumps &amp; safety hazards for this property DB.</span>
      <button onclick="toggleAddEquipmentForm()" class="ot-chip" data-active="${_showAddEquipForm}">${_showAddEquipForm ? "Cancel" : "+ Add Equipment / Hazard"}</button>
    </div>
    ${_showAddEquipForm ? `
      <div class="equip-row equip-add-form" style="border-color:var(--primary); gap:6px;">
        <div style="display:grid; grid-template-columns:130px 120px 1fr 160px; gap:6px;">
          <select class="build-select eq-add-priority">
            <option value="ACTIVE">ACTIVE</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
            <option value="SAFETY">SAFETY</option>
            <option value="RETIRED">RETIRED</option>
          </select>
          <input type="text" class="build-input eq-add-code" placeholder="Code (EQ-01)" />
          <input type="text" class="build-input eq-add-name" placeholder="Equipment / Hazard Name *" />
          <select class="build-select eq-add-struct">${structOpts}</select>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
          <input type="text" class="build-input eq-add-loc" placeholder="Location (e.g. Utility Room)" />
          <input type="text" class="build-input eq-add-spec" placeholder="Make / Model / Capacity" />
          <input type="text" class="build-input eq-add-feed" placeholder="Utility Feed / Breaker / Valve" />
        </div>
        <div style="display:flex; gap:6px;">
          <input type="text" class="build-input eq-add-notes" style="flex:1;" placeholder="Action notes, filter size, inspection date…" />
          <button onclick="saveNewEquipmentEntryUI(this)" class="hdr-btn" data-active="true" style="height:26px;">Save Equipment</button>
        </div>
      </div>` : ""}`;
  if (!rows.length) {
    box.innerHTML = addBarHtml + `<div style="padding:20px; text-align:center; color:var(--muted-foreground, #94a3b8); font-size:12px;">No equipment or hazard entries recorded for this property yet. Click <strong>+ Add Equipment / Hazard</strong> above.</div>`;
    return;
  }
  box.innerHTML = addBarHtml + rows.map(({ r, origIdx }) => {
    const logs = getMaintEntriesForCode(r.code);
    const logsHtml = logs.length > 0
      ? `<div style="margin-top:4px; padding-top:4px; border-top:1px dashed var(--border); display:flex; flex-direction:column; gap:3px;">
          ${logs.map(lg => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:11px; color:var(--muted-foreground);">
              <span><strong style="color:var(--foreground);">${escHtml(lg.date)}</strong>${lg.cost > 0 ? ` · <strong style="color:#10b981;">\$${lg.cost}</strong>` : ""} — ${escHtml(lg.notes)}</span>
              <button onclick="deleteEquipServiceEntry('${escHtml(lg.id)}')" class="ot-chip" style="height:19px; padding:0 5px;" title="Remove log entry">&times;</button>
            </div>`).join("")}
        </div>`
      : "";
    const formHtml = _openServiceFormCode === r.code
      ? `<div class="equip-svc-form" style="margin-top:5px; padding:7px; border-radius:6px; border:1px solid var(--primary); background:var(--card); display:flex; flex-wrap:wrap; gap:5px; align-items:center;">
          <input type="date" class="build-input svc-date" value="${today}" style="width:128px;" />
          <input type="number" step="1" min="0" placeholder="$ Cost" class="build-input svc-cost" style="width:82px;" />
          <input type="text" placeholder="Filter, inspection, repair, serial #…" class="build-input svc-notes" style="flex:1; min-width:160px;" />
          <button onclick="saveEquipServiceEntry(this, '${escHtml(r.code)}')" class="ot-chip" data-active="true">Save Log</button>
        </div>`
      : "";
    const manualsBtn = canOpenManuals
      ? `<button onclick="closeEquipmentRegister(); openDocVaultSearch('${escHtml(r.code)}', '${escHtml(r.name).replace(/'/g, "&#39;")}')" class="ot-chip" style="flex-shrink:0;" title="Find matching PDF manuals &amp; warranties in Docs Vault">Manuals</button>`
      : "";
    const delBtn = (!window.__parcelCraftActiveRichPack && r.code)
      ? `<button onclick="deleteEquipmentEntryUI('${escHtml(r.code)}')" class="ot-chip" title="Remove equipment record">&times;</button>`
      : "";
    return `
    <div class="equip-row">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; min-width:0;">
          <span class="equip-badge ${escHtml(r.priority)}">${escHtml(r.priority)}</span>
          <span class="gap-chip">${escHtml(r.code)}</span>
          <strong style="font-size:13px;">${escHtml(r.name)}</strong>
        </div>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button onclick="toggleEquipServiceForm('${escHtml(r.code)}')" class="ot-chip" title="Log maintenance, filter change, or repair">+ Service${logs.length ? " (" + logs.length + ")" : ""}</button>
          ${manualsBtn}
          <button onclick="flyToEquipmentRow(${origIdx})" class="ot-chip" style="font-weight:600;" title="Close register and fly 3D camera directly to this equipment">Fly To &rarr;</button>
          ${delBtn}
        </div>
      </div>
      <div class="equip-meta"><strong>Location:</strong> ${escHtml(r.location)} &middot; <strong>Spec:</strong> ${escHtml(r.makeModel)}</div>
      <div class="equip-meta"><strong>Utility Feed:</strong> ${escHtml(r.feed)}</div>
      <div style="font-size:12px; line-height:1.45;">${escHtml(r.notes)}</div>
      ${logsHtml}
      ${formHtml}
    </div>`;
  }).join("");
}

function flyToEquipmentRow(idx) {
  const row = getEquipmentRegisterList()[idx];
  closeEquipmentRegister();
  if (!row) return;
  const cat = ensurePropertyCatalog();
  if (row.partId && (partBoxesById.has(row.partId) || cat.partsMap.has(row.partId))) {
    selectPartById(row.partId, true);
    state.inspectorOpen = true;
    syncInspector();
    syncStoreyPoleUI();
    return;
  }
  if (row.itemId && ITEMS[row.itemId]) {
    selectItem(row.itemId, true);
  }
}

function buildEquipmentRegisterCsvString() {
  const rows = getFilteredEquipmentRows();
  const lines = [
    ["Priority", "Code", "Equipment / Hazard Name", "Location", "Make / Model / Spec", "Utility Feed", "Notes & Action", "3D Part ID", "Service History"].map(csvEsc).join(",")
  ];
  rows.forEach(({ r }) => {
    const svc = getMaintEntriesForCode(r.code).map(lg => `${lg.date}${lg.cost > 0 ? " ($" + lg.cost + ")" : ""}: ${lg.notes}`).join(" | ");
    lines.push([r.priority, r.code, r.name, r.location, r.makeModel, r.feed, r.notes, r.partId || r.itemId, svc].map(csvEsc).join(","));
  });
  return lines.join("\r\n");
}
if (typeof window !== "undefined") window.__pcEquipCsvPreview = buildEquipmentRegisterCsvString;

function exportEquipmentRegisterCsv() {
  const csvText = buildEquipmentRegisterCsvString();
  const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${slug}_Equipment_Register_${today}.csv`, csvText, "Register");
  const btn = document.getElementById("btn-equip-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

// ============================================================================
// Scenarios & Discipline Build Studio UI + Viewport Authoring
// ============================================================================
let _showInlineNewScen = false;
let _inlineRenameScenId = null;
let _showInlineMergeBox = false;

function populateScenarioSelect() {
  const sel = document.getElementById("scenario-select");
  if (!sel || typeof SCEN_STATE === "undefined") return;
  sel.innerHTML = SCEN_STATE.scenarios.map(s =>
    `<option value="${escHtml(s.id)}" ${s.id === SCEN_STATE.activeId ? "selected" : ""}>${escHtml(s.id === AS_BUILT_SCENARIO_ID ? "Existing Property" : s.name)}</option>`
  ).join("");
  sel.value = SCEN_STATE.activeId;
}

function syncScenarioAfterMutation(flyFocus = false) {
  populateScenarioSelect();
  SCEN_STATE.version++;
  sceneDirty = true;
  shadowDirty = true;
  if (flyFocus) {
    const sc = getActiveScenario();
    if (sc && sc.focus) {
      startFlight({
        target: { x: -sc.focus.w, y: sc.focus.n, z: sc.focus.z || 2 },
        dist: sc.focus.dist || 90,
        el: sc.focus.el || 0.56,
        ortho: false
      });
    }
  }
  renderPlannerPane();
  if (state.inspectorOpen) syncInspector();
  requestRender();
}

function openFirstEditableScenarioUI() {
  const list = (typeof SCEN_STATE !== "undefined" && Array.isArray(SCEN_STATE.scenarios)) ? SCEN_STATE.scenarios : [];
  const first = list.find(s => s && !s.locked);
  if (first) {
    selectScenarioById(first.id);
    if (typeof setPlannerSubTab === "function") setPlannerSubTab("build");
    return first.id;
  }
  if (typeof promptNewScenario === "function") promptNewScenario();
  return null;
}

function selectScenarioById(id, flyTo = true) {
  if (!getScenarioById(id)) return;
  SCEN_STATE.activeId = id;
  SCEN_STATE.draftPts = [];
  SCEN_STATE.selectedElementId = null;
  if (id !== AS_BUILT_SCENARIO_ID && SCEN_STATE.viewMode === "as-built") {
    SCEN_STATE.viewMode = "proposed";
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(flyTo);
}

function onScenarioSelectChange(id) {
  selectScenarioById(id, true);
}

function openBuildStudio() {
  if (state.leftTab !== "planner") setLeftTab("planner");
  setPlannerSubTab("build");
}

function setPlannerSubTab(tab) {
  SCEN_STATE.activeTab = tab === "build" ? "build" : "scenarios";
  document.getElementById("planner-tab-scenarios")?.setAttribute("data-active", SCEN_STATE.activeTab === "scenarios" ? "true" : "false");
  document.getElementById("planner-tab-build")?.setAttribute("data-active", SCEN_STATE.activeTab === "build" ? "true" : "false");
  const sDiv = document.getElementById("planner-sub-scenarios");
  const bDiv = document.getElementById("planner-sub-build");
  if (sDiv) sDiv.style.display = SCEN_STATE.activeTab === "scenarios" ? "block" : "none";
  if (bDiv) bDiv.style.display = SCEN_STATE.activeTab === "build" ? "block" : "none";
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function setScenarioViewMode(mode) {
  if (!["as-built", "proposed", "diff"].includes(mode)) return;
  SCEN_STATE.viewMode = mode;
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function setScenarioPhaseFilter(phase) {
  SCEN_STATE.phaseFilter = phase || "ALL";
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function onScenarioUndoClick() {
  undoScenarioEdit();
}

function onScenarioRedoClick() {
  redoScenarioEdit();
}

function promptNewScenario(presetName) {
  if (typeof presetName === "string" && presetName.trim()) {
    _showInlineNewScen = false;
    createScenario(presetName.trim());
    setPlannerSubTab("build");
    syncScenarioAfterMutation(false);
    return;
  }
  _showInlineNewScen = true;
  if (state.leftTab !== "planner") setLeftTab("planner");
  setPlannerSubTab("scenarios");
  renderPlannerPane();
  setTimeout(() => document.getElementById("scen-new-name-input")?.focus(), 20);
}

function confirmNewScenarioUI() {
  const inp = document.getElementById("scen-new-name-input");
  const nm = String(inp ? inp.value : "").trim() || `Project Scenario ${SCEN_STATE.scenarios.length}`;
  _showInlineNewScen = false;
  createScenario(nm);
  setPlannerSubTab("build");
  syncScenarioAfterMutation(false);
}

function cancelNewScenarioUI() {
  _showInlineNewScen = false;
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function cloneActiveScenarioUI() {
  duplicateScenario(SCEN_STATE.activeId);
  syncScenarioAfterMutation(false);
}

function startRenameScenarioUI(id) {
  _inlineRenameScenId = id;
  const sc = getScenarioById(id);
  renderPlannerPane();
  const inp = document.getElementById("scen-rename-input");
  if (inp && sc) inp.value = sc.name;
  setTimeout(() => inp?.focus(), 20);
}

function confirmRenameScenarioUI() {
  const inp = document.getElementById("scen-rename-input");
  const targetId = _inlineRenameScenId || SCEN_STATE.activeId;
  if (inp && inp.value.trim()) renameScenario(targetId, inp.value.trim());
  _inlineRenameScenId = null;
  syncScenarioAfterMutation(false);
}

function cancelRenameScenarioUI() {
  _inlineRenameScenId = null;
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function deleteScenarioUI(id) {
  deleteScenario(id);
  syncScenarioAfterMutation(false);
}

function mergeIntoActiveScenarioUI() {
  if (isBaselineScenarioActive()) return;
  _showInlineMergeBox = !_showInlineMergeBox;
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function confirmMergeScenarioUI() {
  const srcSel = document.getElementById("scen-merge-src");
  const srcId = srcSel ? srcSel.value : "";
  _showInlineMergeBox = false;
  if (srcId && mergeScenarios(SCEN_STATE.activeId, srcId)) {
    syncScenarioAfterMutation(false);
  } else {
    renderPlannerPane();
  }
}

function exportActiveScenarioBomCsv() {
  const sc = getActiveScenario();
  if (!sc) return;
  const csvText = buildScenarioBomCsvString(sc);
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${pSlug}_${slug}_Takeoff_${today}.csv`, csvText, "Scenarios");
  const btn = document.getElementById("btn-scen-bom");
  if (btn) {
    btn.textContent = "BOM CSV ✓";
    setTimeout(() => { btn.textContent = "BOM CSV"; }, 1500);
  }
}

function exportActiveScenarioReportMd() {
  const sc = getActiveScenario();
  if (!sc) return;
  const tk = computeScenarioTakeoff(sc);
  const today = new Date().toISOString().slice(0, 10);
  const mdSafe = (v) => String(v == null ? "" : v).replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
  const lines = [
    `# ${sc.name}`,
    ``,
    `- **Scenario ID:** \`${sc.id}\``,
    `- **Target Building:** ${sc.targetId || "STR-01"}`,
    `- **Generated:** ${today}`,
    `- **Description:** ${sc.desc || "Custom property planning scenario"}`,
    ``,
    `## Executive Takeoff Summary`,
    ``,
    `| Metric | Quantity |`,
    `| --- | --- |`,
    `| Proposed Elements | ${tk.elementCount} |`,
    `| Demolished Baseline Items | ${tk.demoCount} |`,
    `| Estimated Material Cost | \$${tk.totalMatCost} |`,
    `| Estimated DIY Labor | ${tk.totalLaborHrs} hrs |`,
    `| Framing Studs | ${tk.studs} ea |`,
    `| Wall Plates | ${tk.plateLf} LF |`,
    `| Drywall / OSB Sheets | ${tk.drySheets} sheets |`,
    `| Pipe / Wire / Duct Runs | ${tk.pipeWireLf} LF |`,
    `| Concrete / Gravel Volume | ${tk.concreteCy} CY |`,
    ``,
    `## Cost Breakdown by Discipline`,
    ``,
    `| Discipline | Items | Material Cost | Labor Hours |`,
    `| --- | --- | --- | --- |`
  ];
  BUILD_DISCIPLINES.forEach(d => {
    const row = tk.byDisc && tk.byDisc[d.id];
    if (row && row.count > 0) {
      lines.push(`| ${d.label} | ${row.count} | \$${Math.round(row.matCost)} | ${row.laborHrs.toFixed(1)}h |`);
    }
  });
  lines.push(
    ``,
    `## Detailed Element Scope Schedule`,
    ``,
    `| Phase | Discipline | Element | Spec | Elevation (ft) | Quantity / Summary | Est. Cost | Notes |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- |`
  );
  (sc.elements || []).forEach(el => {
    const etk = computeElementTakeoff(el);
    const dInfo = getBuildDiscInfo(el.disc);
    const elRange = `${Number(el.z0 || 0).toFixed(1)}' to ${Number(el.z1 || 0).toFixed(1)}'`;
    lines.push(`| ${mdSafe(el.phase)} | ${mdSafe(dInfo.label)} | ${mdSafe(el.name)} | ${mdSafe(el.spec)} | ${elRange} | ${mdSafe(etk.summary)} | \$${etk.matCost} | ${mdSafe(el.notes || "")} |`);
  });
  if ((sc.demolishedIds || []).length > 0) {
    lines.push(``, `## Demolished As-Built Baseline Items`, ``);
    sc.demolishedIds.forEach(pid => {
      lines.push(`- \`${pid}\``);
    });
  }
  const mdText = lines.join("\r\n") + "\r\n";
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerTextDownload(`${pSlug}_${slug}_Project_Brief.md`, mdText, "text/markdown", "Scenarios");
  const btn = document.getElementById("btn-scen-report");
  if (btn) {
    btn.textContent = "Scope MD ✓";
    setTimeout(() => { btn.textContent = "Scope MD"; }, 1500);
  }
}

function renderCompositeSnapshotDataUrl(titleOverride) {
  render();
  const w = glCanvas.width || glCanvas.clientWidth || 1280;
  const h = glCanvas.height || glCanvas.clientHeight || 720;
  const barH = 54;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h + barH;
  const octx = out.getContext("2d");
  octx.fillStyle = "#0b1120";
  octx.fillRect(0, 0, w, h + barH);
  octx.drawImage(glCanvas, 0, 0, w, h);
  octx.drawImage(hudCanvas, 0, 0, w, h);

  // AIA Architectural Title Block
  octx.fillStyle = "#0f172a";
  octx.fillRect(0, h, w, barH);
  octx.fillStyle = "#38bdf8";
  octx.fillRect(0, h, w, 2);

  const sc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
  const scenTitle = titleOverride || (sc ? sc.name : "As-Built Baseline");
  const today = new Date().toISOString().slice(0, 10);
  const scaleMeta = `${state.photoreal ? "Photoreal" : "BIM"} · ${state.archLevel || "FULL"} · Zoom ${Math.round(state.dist || 0)}'`;

  const propHdr = ((typeof getActivePropertyDisplayTitle === "function" ? getActivePropertyDisplayTitle() : "ParcelCraft Property") + " · PARCELCRAFT").toUpperCase();
  const datumLbl = (typeof getActivePropertyProfile === "function" && getActivePropertyProfile().datumLabel) ? getActivePropertyProfile().datumLabel : "BM 0'-0\" = SITE GRADE";

  octx.textBaseline = "middle";
  octx.fillStyle = "#f8fafc";
  octx.font = "700 15px system-ui, -apple-system, Segoe UI, sans-serif";
  octx.textAlign = "left";
  octx.fillText(propHdr, 16, h + 18);

  octx.fillStyle = "#94a3b8";
  octx.font = "500 12px ui-monospace, SFMono-Regular, Consolas, monospace";
  octx.fillText(scaleMeta, 16, h + 38);

  octx.textAlign = "center";
  octx.fillStyle = "#38bdf8";
  octx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
  octx.fillText(scenTitle, Math.round(w / 2), h + 28);

  octx.textAlign = "right";
  octx.fillStyle = "#e2e8f0";
  octx.font = "600 12px ui-monospace, SFMono-Regular, Consolas, monospace";
  octx.fillText(`${today} · ${datumLbl}`, w - 16, h + 28);

  return out.toDataURL("image/png");
}

function captureViewportSnapshotPng() {
  const dataUrl = renderCompositeSnapshotDataUrl();
  const sc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
  const slug = (sc ? sc.id : "as_built").replace(/[^A-Za-z0-9_-]/g, "_");
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const fname = `${pSlug}_${slug}_${stamp}.png`;
  if (typeof window.__desktopExportPng === "function") {
    window.__desktopExportPng(fname, dataUrl, "Snapshots");
  } else {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fname;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 1000);
  }
  const btn = document.getElementById("btn-capture-snap");
  if (btn) {
    btn.textContent = "Saved ✓";
    setTimeout(() => { btn.textContent = "Snap"; }, 1500);
  }
}

function captureMultiViewSnapshots(sc) {
  const saved = {
    target: { x: state.target.x, y: state.target.y, z: state.target.z },
    az: state.az,
    el: state.el,
    dist: state.dist,
    ortho: state.ortho,
    navMode: state.navMode,
    elevView: state.elevView,
    cutZ: state.cutZ,
    archLevel: state.archLevel,
    stripSheathing: state.stripSheathing,
    secMode: state.secMode
  };
  let view3d = "", viewPlan = "", viewElev = "";
  try {
    flight = null;
    view3d = renderCompositeSnapshotDataUrl(`${sc.name} — 3D Perspective`);

    const bk = sc.targetId === "STR-01" ? "HOUSE" : sc.targetId;
    const sb = (typeof STRUCT_BOUNDS !== "undefined" && STRUCT_BOUNDS[bk]) ? STRUCT_BOUNDS[bk] : null;
    let cx = saved.target.x, cy = saved.target.y, cz = saved.target.z, span = 80;
    if (sb) {
      cx = 0.5 * (sb[0] + sb[1]);
      cy = 0.5 * (sb[2] + sb[3]);
      span = Math.max(46, Math.max(sb[1] - sb[0], sb[3] - sb[2]) * 1.35);
    } else if (sc.elements && sc.elements.length > 0) {
      let sw = 0, sn = 0, cnt = 0;
      sc.elements.forEach(el => (el.pts || []).forEach(p => { sw += p[0]; sn += p[1]; cnt++; }));
      if (cnt > 0) { cx = -(sw / cnt); cy = sn / cnt; }
    }

    state.navMode = "orbit";
    state.secMode = 0;
    state.target = { x: cx, y: cy, z: 4.0 };
    state.ortho = true;
    state.elevView = "plan";
    state.az = 0.0;
    state.el = 1.568;
    state.dist = span;
    if (bk === "HOUSE") {
      setArchLevel("L1", true);
    } else {
      setArchLevel("FULL", true);
    }
    viewPlan = renderCompositeSnapshotDataUrl(`${sc.name} — Top Plan`);

    state.az = 0.0;
    state.el = 0.03;
    state.dist = span;
    state.target = { x: cx, y: cy, z: 6.5 };
    setArchLevel("FULL", true);
    viewElev = renderCompositeSnapshotDataUrl(`${sc.name} — South Elevation`);
  } finally {
    flight = null;
    state.target = saved.target;
    state.az = saved.az;
    state.el = saved.el;
    state.dist = saved.dist;
    state.ortho = saved.ortho;
    state.navMode = saved.navMode;
    state.elevView = saved.elevView;
    state.secMode = saved.secMode;
    setArchLevel(saved.archLevel || "FULL", true);
    state.cutZ = saved.cutZ;
    state.stripSheathing = saved.stripSheathing;
    syncStoreyPoleUI();
    render();
  }
  return { view3d, viewPlan, viewElev };
}

function exportActiveScenarioPlanSheetHtml() {
  const sc = getActiveScenario();
  if (!sc) return;
  const tk = computeScenarioTakeoff(sc);
  const qa = runScenarioPreflightQA(sc);
  const shop = buildAggregatedShoppingList([sc], 10);
  const snaps = captureMultiViewSnapshots(sc);
  const today = new Date().toISOString().slice(0, 10);
  const discRowsHtml = BUILD_DISCIPLINES.map(d => {
    const row = tk.byDisc && tk.byDisc[d.id];
    if (!row || row.count === 0) return "";
    return `<tr><td>${escHtml(d.icon + " " + d.label)}</td><td>${row.count}</td><td>\$${Math.round(row.matCost).toLocaleString()}</td><td>${row.laborHrs.toFixed(1)}h</td></tr>`;
  }).join("");
  const orderRowsHtml = shop.items.map(it => `
    <tr><td>${escHtml(it.aisle)}</td><td><strong>${escHtml(it.item)}</strong></td><td>${it.orderQty} ${escHtml(it.unit)}</td><td>${escHtml(it.packNote)}</td><td>\$${it.estCost.toLocaleString()}</td></tr>
  `).join("");
  const qaRowsHtml = qa.findings.slice(0, 25).map(f => `
    <tr><td><strong>${escHtml(f.severity)}</strong></td><td>${escHtml(f.code)}</td><td>${escHtml(f.elName)}</td><td>${escHtml(f.detail)}</td></tr>
  `).join("");
  const scopeRowsHtml = (sc.elements || []).map(el => {
    const etk = computeElementTakeoff(el);
    const dInfo = getBuildDiscInfo(el.disc);
    const elRange = `${Number(el.z0 || 0).toFixed(1)}' to ${Number(el.z1 || 0).toFixed(1)}'`;
    return `<tr><td>${escHtml(el.phase)}</td><td>${escHtml(dInfo.label)}</td><td><strong>${escHtml(el.name)}</strong></td><td>${escHtml(el.spec)}</td><td>${elRange}</td><td>${escHtml(etk.summary)}</td><td>\$${etk.matCost}</td><td>${escHtml(el.notes || "")}</td></tr>`;
  }).join("");
  const demoHtml = (sc.demolishedIds || []).length > 0
    ? `<h2>Demolished Baseline Items (${sc.demolishedIds.length})</h2><ul>${sc.demolishedIds.map(pid => `<li><code>${escHtml(pid)}</code></li>`).join("")}</ul>`
    : "";

  const propTitleHtml = escHtml(typeof getActivePropertyDisplayTitle === "function" ? getActivePropertyDisplayTitle() : "ParcelCraft Property");
  const ownerName = (typeof window !== "undefined" && window.__desktopAppSettings && window.__desktopAppSettings.ownerName) ? String(window.__desktopAppSettings.ownerName).trim() : "";
  const ownerSuffix = ownerName ? ` &middot; Owner: ${escHtml(ownerName)}` : "";
  const datumHtml = escHtml((typeof getActivePropertyProfile === "function" && getActivePropertyProfile().datumLabel) ? getActivePropertyProfile().datumLabel : "BM 0'-0\" = Site Grade");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>3-Sheet Contractor Drawing Package — ${escHtml(sc.name)}</title>
<style>
  @page { size: landscape; margin: 0.4in; }
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 20px; font-size: 12px; }
  .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; }
  .print-btn { padding: 7px 14px; border-radius: 6px; border: none; background: #2563eb; color: #ffffff; font-weight: 700; cursor: pointer; font-size: 12px; }
  .sheet { margin-bottom: 28px; }
  @media print { .no-print { display: none !important; } body { padding: 0; } .sheet { page-break-after: always; margin-bottom: 0; } .sheet:last-child { page-break-after: auto; } }
  .sheet-hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
  .sheet-hdr h1 { margin: 0; font-size: 20px; }
  .sheet-meta { text-align: right; font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: #334155; }
  .snap-img { width: 100%; border: 1px solid #94a3b8; border-radius: 6px; margin-bottom: 12px; display: block; }
  .two-up { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
  .kpi-lbl { font-size: 11px; color: #475569; font-weight: 700; text-transform: uppercase; }
  .kpi-val { font-size: 17px; font-weight: 800; margin-top: 2px; }
  h2 { font-size: 14px; margin: 12px 0 6px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
  th { background: #e2e8f0; font-weight: 700; }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <div><strong>${propTitleHtml} &middot; 3-Sheet Architectural Contractor Drawing Package</strong> &mdash; Print / Save as PDF</div>
    <button class="print-btn" onclick="window.print()">Print / Save as PDF (3 Sheets)</button>
  </div>

  <section class="sheet">
    <div class="sheet-hdr">
      <div><h1>${escHtml(sc.name)}</h1><div style="color:#475569; margin-top:2px;">${escHtml(sc.desc || "Proposed Scope Plan Sheet")}</div></div>
      <div class="sheet-meta"><div><strong>SHEET A-101 &middot; 3D OVERVIEW &middot; ${escHtml(sc.id)}</strong></div><div>Target: ${escHtml(sc.targetId || "STR-01")} &middot; Issued: ${today}${ownerSuffix}</div><div>${propTitleHtml} &middot; ${datumHtml}</div></div>
    </div>
    <img class="snap-img" src="${snaps.view3d}" alt="3D Plan View Snapshot" />
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-lbl">Elements</div><div class="kpi-val">${tk.elementCount}</div></div>
      <div class="kpi"><div class="kpi-lbl">Est. Materials</div><div class="kpi-val">\$${tk.totalMatCost.toLocaleString()}</div></div>
      <div class="kpi"><div class="kpi-lbl">Est. DIY Labor</div><div class="kpi-val">${tk.totalLaborHrs}h</div></div>
      <div class="kpi"><div class="kpi-lbl">Code QA</div><div class="kpi-val">${qa.errorCount} Err / ${qa.warnCount} Warn</div></div>
      <div class="kpi"><div class="kpi-lbl">Order SKUs (+10%)</div><div class="kpi-val">${shop.totalSkus} · \$${shop.grandEstCost.toLocaleString()}</div></div>
    </div>
  </section>

  <section class="sheet">
    <div class="sheet-hdr">
      <div><h1>Orthographic Plan &amp; Elevation Views</h1></div>
      <div class="sheet-meta"><div><strong>SHEET A-102 &middot; ORTHO PLAN &amp; ELEVATION &middot; ${escHtml(sc.id)}</strong></div><div>${propTitleHtml} &middot; ${today}</div></div>
    </div>
    <div class="two-up">
      <div><img class="snap-img" src="${snaps.viewPlan}" alt="Orthographic Plan" /></div>
      <div><img class="snap-img" src="${snaps.viewElev}" alt="Cardinal Elevation" /></div>
    </div>
    ${discRowsHtml ? `<h2>Cost Breakdown by Discipline</h2><table><thead><tr><th>Discipline</th><th>Items</th><th>Est. Material Cost</th><th>DIY Labor</th></tr></thead><tbody>${discRowsHtml}</tbody></table>` : ""}
  </section>

  <section class="sheet">
    <div class="sheet-hdr">
      <div><h1>Material Order, Code QA &amp; Scope Schedule</h1></div>
      <div class="sheet-meta"><div><strong>SHEET A-103 &middot; SCHEDULE &amp; ORDER &middot; ${escHtml(sc.id)}</strong></div><div>${propTitleHtml} &middot; ${today}</div></div>
    </div>
    <h2>Aggregated Store Order List (+10% Waste Factor · Est. \$${shop.grandEstCost.toLocaleString()})</h2>
    <table><thead><tr><th>Aisle</th><th>Material / SKU</th><th>Order Qty</th><th>Pack Note</th><th>Est. Cost</th></tr></thead><tbody>${orderRowsHtml || `<tr><td colspan="5" style="text-align:center;color:#64748b;">No order items.</td></tr>`}</tbody></table>
    ${qaRowsHtml ? `<h2>Pre-Flight Code &amp; Clash QA Findings (${qa.errorCount} Errors, ${qa.warnCount} Warnings, ${qa.infoCount} Info)</h2><table><thead><tr><th>Severity</th><th>Code</th><th>Element</th><th>Finding</th></tr></thead><tbody>${qaRowsHtml}</tbody></table>` : ""}
    <h2>Scope &amp; Construction Schedule</h2>
    <table><thead><tr><th>Phase</th><th>Discipline</th><th>Element</th><th>Specification</th><th>Elevation</th><th>Takeoff / Qty</th><th>Est. Cost</th><th>Field Notes</th></tr></thead><tbody>${scopeRowsHtml || `<tr><td colspan="8" style="text-align:center;color:#64748b;">No proposed elements in this scenario yet.</td></tr>`}</tbody></table>
    ${demoHtml}
  </section>
</body>
</html>`;

  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerTextDownload(`${pSlug}_${slug}_Plan_Sheet.html`, html, "text/html", "Sheets");
  const btn = document.getElementById("btn-scen-sheet");
  if (btn) {
    btn.textContent = "3-Sheet ✓";
    setTimeout(() => { btn.textContent = "Plan Sheet"; }, 1500);
  }
}

function triggerScenarioImport() {
  document.getElementById("scenario-import-file")?.click();
}

function onScenarioFileImport(inputEl) {
  const f = inputEl && inputEl.files && inputEl.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      importScenarioJsonText(String(reader.result || ""));
      syncScenarioAfterMutation(true);
    } catch (e) {}
    inputEl.value = "";
  };
  reader.readAsText(f);
}

function restoreDemolishedPartUI(partId) {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const idx = sc.demolishedIds.indexOf(partId);
  if (idx === -1) return;
  pushScenarioUndo();
  sc.demolishedIds.splice(idx, 1);
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function flyToDemolishedPartUI(partId) {
  selectPartById(partId, true);
}

function selectProposedElementUI(elId, flyTo = false) {
  const sc = getActiveScenario();
  if (!sc) return;
  const el = sc.elements.find(x => x.id === elId);
  if (!el) return;
  SCEN_STATE.selectedElementId = el.id;
  const pid = `SCEN::${sc.id}::${el.id}`;
  const boxes = partBoxesById.get(pid);
  if (boxes && boxes.length) {
    selectPart(Object.assign({}, boxes[0].meta, { cx: boxes[0].cx, cy: boxes[0].cy, cz: boxes[0].cz }), flyTo, false);
  } else {
    state.selectedPart = null;
    state.inspectorOpen = true;
    syncInspector();
    syncStoreyPoleUI();
    if (flyTo && el.pts && el.pts[0]) {
      startFlight({ target: { x: -el.pts[0][0], y: el.pts[0][1], z: el.z0 || 2 }, dist: 22, el: 0.48, ortho: false });
    }
  }
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function deleteProposedElementUI(elId) {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const idx = sc.elements.findIndex(x => x.id === elId);
  if (idx === -1) return;
  pushScenarioUndo();
  sc.elements.splice(idx, 1);
  if (SCEN_STATE.selectedElementId === elId) {
    SCEN_STATE.selectedElementId = null;
    if (state.selectedPart && String(state.selectedPart.partId || "").startsWith("SCEN::")) {
      state.selectedPart = null;
    }
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function setBuildDiscipline(discId) {
  SCEN_STATE.buildMode = discId;
  const discTools = BUILD_TOOLS.filter(t => t.disc === discId);
  if (discTools.length) setActiveBuildTool(discTools[0].id);
  else renderBuildToolsUI();
}

function setActiveBuildTool(toolId) {
  SCEN_STATE.activeTool = toolId;
  SCEN_STATE.draftPts = [];
  SCEN_STATE.hoverWorldPt = null;
  if (SCEN_STATE.autoXrayBuild && ["electrical", "plumbing", "hvac"].includes(getBuildToolInfo(toolId).disc)) {
    if (!state.layers.mepXray) {
      state.layers.mepXray = true;
      const chk = document.getElementById("chk-mep-xray");
      if (chk) chk.checked = true;
      document.getElementById("btn-mep-xray")?.setAttribute("data-active", "true");
      sceneDirty = true;
    }
  }
  renderBuildToolsUI();
  requestRender();
}

function onBuildSpecChange(val) {
  SCEN_STATE.toolParams[SCEN_STATE.activeTool] = val;
  renderBuildToolsUI();
}

function onBuildWorkZChange(val) {
  const z = parseFloat(val);
  if (!Number.isNaN(z)) {
    SCEN_STATE.workZ = z;
    renderBuildToolsUI();
    requestRender();
  }
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function setBuildWorkZ(z) {
  SCEN_STATE.workZ = z;
  const inp = document.getElementById("bparam-z");
  if (inp) inp.value = String(z);
  requestRender();
}

function onBuildHeightChange(val) {
  const h = parseFloat(val);
  if (!Number.isNaN(h) && h > 0.2) SCEN_STATE.heightFt = h;
}

function onBuildSnapChange(val) {
  const s = parseFloat(val);
  if (!Number.isNaN(s) && s > 0) SCEN_STATE.snapFt = s;
}

function onBuildPhaseChange(val) {
  SCEN_STATE.phaseTag = val || "Phase 1";
}

function onBuildOrthoChange(chk) {
  SCEN_STATE.orthoLock = !!chk;
}

function onBuildAutoXrayChange(chk) {
  SCEN_STATE.autoXrayBuild = !!chk;
}

function cancelBuildDraft() {
  SCEN_STATE.draftPts = [];
  renderBuildToolsUI();
  requestRender();
}

function finishBuildDraftRun() {
  const pts = SCEN_STATE.draftPts;
  if (!pts || pts.length < 2) return;
  commitBuiltElement(SCEN_STATE.activeTool, pts.slice());
}

function commitBuiltElement(toolId, pts) {
  let sc = getActiveScenario();
  if (!sc || sc.locked) return null;
  const tool = getBuildToolInfo(toolId);
  const spec = getToolSpec(toolId);
  pushScenarioUndo();
  const z0 = SCEN_STATE.workZ;
  const hDefault = (spec && spec.hFt) ? spec.hFt : SCEN_STATE.heightFt;
  const z1 = z0 + hDefault;
  const el = {
    id: `EL-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    disc: tool.disc === "common" ? SCEN_STATE.buildMode : tool.disc,
    tool: toolId,
    name: `${spec ? spec.id : tool.label}`,
    spec: spec ? spec.id : tool.label,
    phase: SCEN_STATE.phaseTag || "Phase 1",
    pts: pts.map(p => [Number(p[0].toFixed(2)), Number(p[1].toFixed(2)), p[2] !== undefined ? Number(p[2].toFixed(2)) : Number(z0.toFixed(2))]),
    z0: Number(z0.toFixed(2)),
    z1: Number(z1.toFixed(2)),
    rotDeg: SCEN_STATE.rotDeg || 0,
    notes: `Placed in ${BUILD_DISCIPLINES.find(d => d.id === SCEN_STATE.buildMode)?.label || "Build"} Mode`
  };
  sc.elements.push(el);
  SCEN_STATE.draftPts = [];
  SCEN_STATE.selectedElementId = el.id;
  SCEN_STATE.viewMode = "proposed";
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
  selectProposedElementUI(el.id, false);
  return el;
}

function renderBuildToolsUI() {
  const locked = isBaselineScenarioActive();
  const guardEl = document.getElementById("build-asbuilt-guard");
  const wbEl = document.getElementById("build-active-workbench");
  if (guardEl) guardEl.style.display = locked ? "block" : "none";
  if (wbEl) wbEl.style.display = locked ? "none" : "block";
  if (locked) return;

  BUILD_DISCIPLINES.forEach(d => {
    document.getElementById("bdisc-" + d.id)?.setAttribute("data-active", SCEN_STATE.buildMode === d.id ? "true" : "false");
  });
  document.getElementById("btool-select")?.setAttribute("data-active", SCEN_STATE.activeTool === "select" ? "true" : "false");
  document.getElementById("btool-demo")?.setAttribute("data-active", SCEN_STATE.activeTool === "demo" ? "true" : "false");

  const dInfo = getBuildDiscInfo(SCEN_STATE.buildMode);
  const titleEl = document.getElementById("build-disc-tools-title");
  if (titleEl) titleEl.textContent = `${dInfo.label} Tools`;

  const grid = document.getElementById("build-tool-grid");
  if (grid) {
    const modeTagMap = { point1: "1-Click", line2: "2-Pt", rect2: "Area", lineOrRect: "2-Pt", poly: "Multi-Pt" };
    const tList = BUILD_TOOLS.filter(t => t.disc === SCEN_STATE.buildMode);
    grid.innerHTML = tList.map(t => {
      const mTag = modeTagMap[t.mode] || "";
      return `<button onclick="setActiveBuildTool('${t.id}')" class="build-btn" data-active="${SCEN_STATE.activeTool === t.id ? "true" : "false"}" title="${escHtml(t.hint)}"><span>${escHtml(t.label)}</span>${mTag ? `<span class="tool-mode-tag">${mTag}</span>` : ""}</button>`;
    }).join("");
  }

  const kitsGrid = document.getElementById("build-kits-grid");
  if (kitsGrid && typeof BUILD_TEMPLATE_KITS !== "undefined") {
    const kits = BUILD_TEMPLATE_KITS.filter(k => k.disc === SCEN_STATE.buildMode);
    kitsGrid.innerHTML = kits.map(k => {
      let kitCost = 0;
      (k.items || []).forEach(it => {
        kitCost += computeElementTakeoff({
          tool: it.tool, disc: it.disc, spec: it.spec, pts: it.pts,
          z0: it.dz0 || 0, z1: it.dz1 !== undefined ? it.dz1 : 8
        }).matCost;
      });
      return `<button onclick="placeBuildKitAtView('${escHtml(k.id)}')" class="kit-card-btn" title="${escHtml(k.desc)}"><span class="kit-card-title">+ ${escHtml(k.label)}</span><span class="kit-card-meta">${k.items.length} pcs · ~\$${kitCost.toLocaleString()}</span></button>`;
    }).join("") || `<span style="font-size:11px; color:var(--muted-foreground);">No kits for this trade</span>`;
  }
  if (typeof updateContextCoach === "function") updateContextCoach();

  const tool = getBuildToolInfo(SCEN_STATE.activeTool);
  const specs = TOOL_SPECS[SCEN_STATE.activeTool];
  const specWrap = document.getElementById("bparam-spec-wrap");
  const specSel = document.getElementById("bparam-spec");
  if (specWrap && specSel) {
    if (specs && specs.length) {
      specWrap.style.display = "block";
      const curSpec = getToolSpec(SCEN_STATE.activeTool);
      specSel.innerHTML = specs.map(s => `<option value="${escHtml(s.id)}" ${curSpec && s.id === curSpec.id ? "selected" : ""}>${escHtml(s.id)}</option>`).join("");
    } else {
      specWrap.style.display = "none";
    }
  }

  const msgEl = document.getElementById("build-draft-msg");
  const actEl = document.getElementById("build-draft-actions");
  if (msgEl) {
    if (SCEN_STATE.draftPts.length > 0) {
      const len = elementPolylineLength(SCEN_STATE.draftPts);
      msgEl.textContent = `${tool.label}: ${SCEN_STATE.draftPts.length} pt(s) placed (${len.toFixed(1)}') · Click next pt or Finish`;
    } else {
      msgEl.textContent = `${tool.label}: ${tool.hint}`;
    }
  }
  if (actEl) {
    const showBtns = SCEN_STATE.draftPts.length > 0;
    actEl.style.display = showBtns ? "flex" : "none";
    const finBtn = document.getElementById("btn-draft-finish");
    if (finBtn) finBtn.style.display = (tool.mode === "poly" && SCEN_STATE.draftPts.length >= 2) ? "inline-flex" : "none";
  }

  const zInp = document.getElementById("bparam-z");
  if (zInp) zInp.value = String(SCEN_STATE.workZ);
  const hInp = document.getElementById("bparam-h");
  if (hInp) hInp.value = String(SCEN_STATE.heightFt);
  const phSel = document.getElementById("bparam-phase");
  if (phSel) phSel.value = SCEN_STATE.phaseTag;
  const oChk = document.getElementById("bparam-ortho");
  if (oChk) oChk.checked = !!SCEN_STATE.orthoLock;
  const xChk = document.getElementById("bparam-xray");
  if (xChk) xChk.checked = !!SCEN_STATE.autoXrayBuild;
}

function renderPlannerPane() {
  const sc = getActiveScenario();
  if (!sc) return;

  const badgeEl = document.getElementById("scen-active-badge");
  if (badgeEl) badgeEl.textContent = sc.name;
  ["as-built", "proposed", "diff"].forEach(m => {
    document.getElementById("scen-view-" + m)?.setAttribute("data-active", SCEN_STATE.viewMode === m ? "true" : "false");
  });
  [["ALL", "ALL"], ["Phase 1", "Phase1"], ["Phase 2", "Phase2"], ["Phase 3", "Phase3"]].forEach(([ph, idSuf]) => {
    document.getElementById("scen-phase-" + idSuf)?.setAttribute("data-active", SCEN_STATE.phaseFilter === ph ? "true" : "false");
  });

  const uBtn = document.getElementById("btn-scen-undo");
  const rBtn = document.getElementById("btn-scen-redo");
  if (uBtn) uBtn.style.opacity = SCEN_STATE.undoStack.length ? "1" : "0.45";
  if (rBtn) rBtn.style.opacity = SCEN_STATE.redoStack.length ? "1" : "0.45";

  const cntTop = document.getElementById("scen-total-count");
  if (cntTop) cntTop.textContent = `${SCEN_STATE.scenarios.length} scenarios`;

  const newBox = document.getElementById("scen-new-box");
  if (newBox) newBox.style.display = _showInlineNewScen ? "block" : "none";
  const renBox = document.getElementById("scen-rename-box");
  if (renBox) renBox.style.display = _inlineRenameScenId ? "block" : "none";
  const mrgBox = document.getElementById("scen-merge-box");
  if (mrgBox) {
    const showM = _showInlineMergeBox && !isBaselineScenarioActive();
    mrgBox.style.display = showM ? "block" : "none";
    const mSel = document.getElementById("scen-merge-src");
    if (showM && mSel) {
      const others = SCEN_STATE.scenarios.filter(o => !o.locked && o.id !== sc.id);
      mSel.innerHTML = others.map(o => `<option value="${escHtml(o.id)}">${escHtml(o.name)}</option>`).join("");
    }
  }

  const sListEl = document.getElementById("scenario-list");
  const cbLaborRate = typeof getCostBookLaborRate === "function" ? getCostBookLaborRate() : 0;
  if (sListEl) {
    sListEl.innerHTML = SCEN_STATE.scenarios.map(s => {
      const tk = computeScenarioTakeoff(s);
      const isAct = s.id === sc.id;
      const laborCost = Math.round(tk.totalLaborHrs * cbLaborRate);
      return `
        <div class="scen-card ${isAct ? "active" : ""}" onclick="selectScenarioById('${escHtml(s.id)}', true)">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; margin-bottom:3px;">
            <strong style="font-size:12px;">${escHtml(s.name)}</strong>
            <span class="scen-pill">${s.locked ? "LOCKED" : `~\$${(tk.totalMatCost + laborCost).toLocaleString()}`}</span>
          </div>
          <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">${escHtml(s.desc || "")}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px;">
            <span style="color:var(--muted-foreground);">+${tk.elementCount} built · -${tk.demoCount} demo · ${tk.totalLaborHrs}h${laborCost > 0 ? ` (\$${laborCost.toLocaleString()})` : ""}</span>
            ${!s.locked ? `<span style="display:inline-flex; gap:4px;" onclick="event.stopPropagation()">
              <button onclick="startRenameScenarioUI('${escHtml(s.id)}')" class="ot-chip">Rename</button>
              <button onclick="deleteScenarioUI('${escHtml(s.id)}')" class="ot-chip">Del</button>
            </span>` : ""}
          </div>
        </div>`;
    }).join("");
  }

  const elListBox = document.getElementById("scenario-elements-list");
  const elCnt = document.getElementById("scen-elem-count");
  const totalItems = (sc.demolishedIds?.length || 0) + (sc.elements?.length || 0);
  if (elCnt) elCnt.textContent = `${totalItems} item(s)`;
  if (elListBox) {
    if (!totalItems) {
      elListBox.innerHTML = `<div class="insp-prose" style="color:var(--muted-foreground);">${sc.locked ? "Pure verified As-Built ground truth. Switch to a starter project or click + New to start building." : "No proposed edits yet. Open Build Modes tab above to add walls, wiring, plumbing, HVAC, or demolish existing parts."}</div>`;
    } else {
      let eHtml = "";
      (sc.demolishedIds || []).forEach(dpid => {
        eHtml += `
          <div class="scen-card" style="border-color:#ef4444; padding:6px 8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:5px;">
              <strong style="color:#f87171; font-size:12px;">[DEMO] ${escHtml(dpid)}</strong>
              <span style="display:inline-flex; gap:3px;">
                <button onclick="flyToDemolishedPartUI('${escHtml(dpid)}')" class="ot-chip">Fly</button>
                <button onclick="restoreDemolishedPartUI('${escHtml(dpid)}')" class="ot-chip">Restore</button>
              </span>
            </div>
          </div>`;
      });
      (sc.elements || []).forEach(el => {
        const tk = computeElementTakeoff(el);
        const dInfo = getBuildDiscInfo(el.disc);
        const isSel = SCEN_STATE.selectedElementId === el.id;
        eHtml += `
          <div class="scen-card ${isSel ? "active" : ""}" style="padding:6px 8px;" onclick="selectProposedElementUI('${escHtml(el.id)}', true)">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:5px; margin-bottom:2px;">
              <strong style="font-size:12px;">${dInfo.icon} ${escHtml(el.name)}</strong>
              <span class="scen-pill">${escHtml(el.phase)}</span>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:5px; font-size:12px; color:var(--muted-foreground);">
              <span>${escHtml(tk.summary)} · ~\$${tk.matCost}</span>
              <span onclick="event.stopPropagation()"><button onclick="deleteProposedElementUI('${escHtml(el.id)}')" class="ot-chip">Del</button></span>
            </div>
          </div>`;
      });
      elListBox.innerHTML = eHtml;
    }
  }
  renderBuildToolsUI();
}

function updateSelectedProposedField(field, val) {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  pushScenarioUndo();
  if (field === "z0" || field === "z1" || field === "rotDeg" || field === "unitCostOverride") {
    const num = parseFloat(val);
    if (!Number.isNaN(num)) el[field] = num;
  } else {
    el[field] = String(val || "");
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function getProposedNudgeStepFt() {
  const raw = (typeof SCEN_STATE !== "undefined" && Number.isFinite(Number(SCEN_STATE.nudgeStepFt)))
    ? Number(SCEN_STATE.nudgeStepFt)
    : 0.5;
  return raw > 0 ? raw : 0.5;
}

function setProposedNudgeStepFt(stepFt) {
  if (typeof SCEN_STATE === "undefined") return;
  const num = Number(stepFt);
  if (!Number.isFinite(num) || num <= 0) return;
  SCEN_STATE.nudgeStepFt = Number(num.toFixed(4));
  if (typeof syncInspector === "function") syncInspector();
}

function nudgeSelectedProposedByStep(dirLeftRight, dirFwdBack, dirUpDown) {
  const step = getProposedNudgeStepFt();
  const dw = (Number(dirLeftRight) || 0) * step;
  const dn = (Number(dirFwdBack) || 0) * step;
  const dz = (Number(dirUpDown) || 0) * step;
  nudgeSelectedProposed(dw, dn, dz);
}

function rotateSelectedProposed(deltaDeg) {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  const deg = Number(deltaDeg) || 0;
  if (!deg) return;
  pushScenarioUndo();
  el.rotDeg = (((Number(el.rotDeg) || 0) + deg) % 360 + 360) % 360;
  if (el.pts && el.pts.length >= 2) {
    let cx = 0, cy = 0;
    el.pts.forEach(p => { cx += p[0]; cy += p[1]; });
    cx /= el.pts.length;
    cy /= el.pts.length;
    const rad = (deg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    el.pts = el.pts.map(p => {
      const dx = p[0] - cx;
      const dy = p[1] - cy;
      return [
        Number((cx + dx * cosA - dy * sinA).toFixed(2)),
        Number((cy + dx * sinA + dy * cosA).toFixed(2)),
        p[2] !== undefined ? p[2] : el.z0
      ];
    });
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function startMoveProposedElement3D(elId) {
  if (typeof SCEN_STATE === "undefined") return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const targetId = elId || SCEN_STATE.selectedElementId;
  const el = sc.elements.find(x => x.id === targetId);
  if (!el) return;
  if (SCEN_STATE.moveElementModeId === targetId) {
    cancelMoveProposedElement3D();
    return;
  }
  SCEN_STATE.selectedElementId = targetId;
  SCEN_STATE.moveElementModeId = targetId;
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Move in 3D", `Click anywhere in the 3D view to move "${el.name}" · Esc to cancel`, { hideFileActions: true });
  }
  if (typeof syncInspector === "function") syncInspector();
}

function cancelMoveProposedElement3D() {
  if (typeof SCEN_STATE === "undefined") return;
  if (!SCEN_STATE.moveElementModeId) return;
  SCEN_STATE.moveElementModeId = null;
  if (typeof syncInspector === "function") syncInspector();
}

function formatBuildCursorMeasurement(tool, draftPts, hoverPt, workZ, spec) {
  if (!tool || !hoverPt) return "";
  const zVal = Number.isFinite(Number(workZ)) ? Number(workZ) : 0;
  const pts = Array.isArray(draftPts) ? draftPts : [];
  if (tool.mode === "point1" || pts.length === 0) {
    return `${tool.label || "Place"} · Elev ${zVal.toFixed(1)} ft · Click to place`;
  }
  const allPts = [...pts, hoverPt];
  const isRect = tool.mode === "rect2" || (tool.mode === "lineOrRect" && spec && spec.mode === "floor");
  if (isRect) {
    const a = allPts[0], b = allPts[allPts.length - 1];
    const w = Math.abs(b[0] - a[0]);
    const d = Math.abs(b[1] - a[1]);
    const area = Math.round(w * d);
    const rate = (typeof getEffectiveSpecCost === "function" && spec) ? getEffectiveSpecCost(tool.id, spec) : 0;
    const estCost = (spec && spec.unitCostSf && rate > 0) ? Math.round(area * rate) : 0;
    return `${w.toFixed(1)} ft × ${d.toFixed(1)} ft (${area} sq ft)${estCost > 0 ? ` · ~\$${estCost}` : ""}`;
  }
  const pA = allPts[allPts.length - 2], pB = allPts[allPts.length - 1];
  const segLen = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
  let totalLen = 0;
  for (let i = 1; i < allPts.length; i++) {
    totalLen += Math.hypot(allPts[i][0] - allPts[i - 1][0], allPts[i][1] - allPts[i - 1][1]);
  }
  const rate = (typeof getEffectiveSpecCost === "function" && spec) ? getEffectiveSpecCost(tool.id, spec) : 0;
  const estCost = (spec && spec.unitCostLf && rate > 0) ? Math.round(totalLen * rate) : 0;
  return `Length ${segLen.toFixed(1)} ft${allPts.length > 2 ? ` (Total ${totalLen.toFixed(1)} ft)` : ""} · Elev ${zVal.toFixed(1)} ft${estCost > 0 ? ` · ~\$${estCost}` : ""}`;
}

function updateBuildMeasurePill(clientX, clientY, visible) {
  const pill = document.getElementById("build-measure-pill");
  if (!pill) return;
  if (!visible || typeof SCEN_STATE === "undefined" || state.leftTab !== "planner" || !SCEN_STATE.hoverWorldPt) {
    pill.style.display = "none";
    return;
  }
  const toolId = SCEN_STATE.activeTool;
  if (!toolId || toolId === "select" || toolId === "demo") {
    pill.style.display = "none";
    return;
  }
  const tool = getBuildToolInfo(toolId);
  const spec = getToolSpec(toolId);
  let txt = formatBuildCursorMeasurement(tool, SCEN_STATE.draftPts, SCEN_STATE.hoverWorldPt, SCEN_STATE.workZ, spec);
  if (!txt) {
    pill.style.display = "none";
    return;
  }
  const activeSc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
  const checkPts = [...(SCEN_STATE.draftPts || []), SCEN_STATE.hoverWorldPt];
  const clash = evaluateLiveProposedClashHint(toolId, checkPts, SCEN_STATE.workZ, activeSc);
  if (SCEN_STATE.wallSnapInfo && SCEN_STATE.wallSnapInfo.snapped) {
    txt += " · Snapped to wall";
  }
  if (clash) {
    txt += ` · ⚠ ${clash.message}`;
    pill.style.borderColor = clash.level === "error" ? "#ef4444" : "#f59e0b";
  } else {
    pill.style.borderColor = "#38bdf8";
  }
  pill.textContent = txt;
  const vw = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
  const vh = typeof window !== "undefined" ? (window.innerHeight || 720) : 720;
  const left = Math.max(8, Math.min(vw - 260, clientX + 16));
  const top = Math.max(52, Math.min(vh - 42, clientY - 30));
  pill.style.left = left + "px";
  pill.style.top = top + "px";
  pill.style.display = "block";
}

function onBuildWallSnapChange(checked) {
  if (typeof SCEN_STATE !== "undefined") SCEN_STATE.wallSnapEnabled = Boolean(checked);
}

function snapPointToNearestWallSurface(pt, scenario, structures, maxDistFt = 2.0) {
  const safePt = Array.isArray(pt) ? pt : [0, 0, 0];
  const segments = [];
  if (scenario && Array.isArray(scenario.elements)) {
    scenario.elements.forEach((el) => {
      if (!el || el.tool !== "stud_wall" || !Array.isArray(el.pts) || el.pts.length < 2) return;
      for (let i = 1; i < el.pts.length; i++) {
        segments.push({ a: el.pts[i - 1], b: el.pts[i], label: el.name || "Planned Wall" });
      }
    });
  }
  (Array.isArray(structures) ? structures : []).forEach((s) => {
    if (!s || !s.widthFt || !s.lengthFt) return;
    const cx = Number(s.xFt || 0), cy = Number(s.yFt || 0);
    const hw = Number(s.widthFt) * 0.5, hl = Number(s.lengthFt) * 0.5;
    const rad = ((Number(s.rotDeg) || 0) * Math.PI) / 180;
    const cosA = Math.cos(rad), sinA = Math.sin(rad);
    const rot = (dx, dy) => [cx + dx * cosA - dy * sinA, cy + dx * sinA + dy * cosA];
    const c0 = rot(-hw, -hl), c1 = rot(hw, -hl), c2 = rot(hw, hl), c3 = rot(-hw, hl);
    const nm = s.name || "Building Wall";
    segments.push({ a: c0, b: c1, label: nm }, { a: c1, b: c2, label: nm }, { a: c2, b: c3, label: nm }, { a: c3, b: c0, label: nm });
  });

  let bestDist = maxDistFt + 0.0001;
  let best = null;
  for (const seg of segments) {
    const ax = seg.a[0], ay = seg.a[1], bx = seg.b[0], by = seg.b[1];
    const abx = bx - ax, aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((safePt[0] - ax) * abx + (safePt[1] - ay) * aby) / abLenSq));
    const px = ax + abx * t;
    const py = ay + aby * t;
    const d = Math.hypot(safePt[0] - px, safePt[1] - py);
    if (d <= maxDistFt && d < bestDist) {
      bestDist = d;
      best = {
        pt: [Number(px.toFixed(2)), Number(py.toFixed(2)), safePt[2] !== undefined ? safePt[2] : 0],
        snapped: true,
        wallAngleDeg: Math.round(((Math.atan2(aby, abx) * 180) / Math.PI + 360) % 180),
        wallLabel: seg.label
      };
    }
  }
  return best || { pt: safePt, snapped: false, wallAngleDeg: null, wallLabel: "" };
}

function _distPtToSeg2D(p, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-6) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / abLenSq));
  return Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + aby * t));
}

function evaluateLiveProposedClashHint(toolId, pts, workZ, scenario, excludeId = null) {
  if (!scenario || !Array.isArray(scenario.elements) || !Array.isArray(pts) || !pts.length) return null;
  const p0 = pts[0];
  const z0 = Number.isFinite(Number(workZ)) ? Number(workZ) : 0;
  for (const other of scenario.elements) {
    if (!other || (excludeId && other.id === excludeId) || !Array.isArray(other.pts) || !other.pts.length) continue;
    const op = other.pts[0];
    const oz0 = Number(other.z0 || 0), oz1 = Number(other.z1 !== undefined ? other.z1 : oz0 + 7);
    if (["device", "panel", "plumb_fix"].includes(toolId) && other.tool === "opening") {
      if (Math.hypot(p0[0] - op[0], p0[1] - op[1]) < 1.75 && z0 >= oz0 - 0.5 && z0 <= oz1 + 0.5) {
        return { level: "warn", message: "Too close to door/window opening" };
      }
    }
    if (["plumb_fix", "water_pipe", "dwv_pipe"].includes(toolId) && other.tool === "panel") {
      if (pts.some(pt => Math.hypot(pt[0] - op[0], pt[1] - op[1]) < 2.0)) {
        return { level: "error", message: "Clearance conflict near breaker panel" };
      }
    }
    if (["stud_wall", "beam"].includes(toolId) && other.tool === "opening" && pts.length >= 2) {
      for (let i = 1; i < pts.length; i++) {
        if (_distPtToSeg2D(op, pts[i - 1], pts[i]) < 0.75) {
          return { level: "warn", message: "Crosses a door/window opening" };
        }
      }
    }
  }
  return null;
}

function open3dContextMenu(clientX, clientY, hit) {
  const menu = document.getElementById("ctx-menu-3d");
  if (!menu) return;
  const items = [];
  const partId = hit && hit.part ? String(hit.part.partId || "") : "";
  if (partId.startsWith("SCEN::") && typeof SCEN_STATE !== "undefined") {
    const elId = partId.split("::").slice(2).join("::");
    items.push({ label: "Inspect Details", fn: () => { SCEN_STATE.selectedElementId = elId; if (typeof toggleInspector === "function") toggleInspector(true); if (typeof syncInspector === "function") syncInspector(); } });
    items.push({ label: "Move in 3D", fn: () => { startMoveProposedElement3D(elId); } });
    items.push({ label: "Rotate 90°", fn: () => { SCEN_STATE.selectedElementId = elId; rotateSelectedProposed(90); } });
    items.push({ label: "Duplicate", fn: () => { SCEN_STATE.selectedElementId = elId; duplicateSelectedProposedElement(); } });
    items.push({ sep: true });
    items.push({ label: "Delete Item", danger: true, fn: () => { deleteProposedElementUI(elId); } });
  } else if (hit && hit.id && typeof ITEMS !== "undefined" && ITEMS[hit.id]) {
    const targetId = hit.id;
    items.push({ label: `Inspect ${ITEMS[targetId].name || "Item"}`, fn: () => { selectItem(targetId, false); if (typeof toggleInspector === "function") toggleInspector(true); } });
    items.push({ label: "Zoom to Item", fn: () => { selectItem(targetId, true); } });
    if (hit.part) {
      items.push({ label: "Isolate Part", fn: () => { state.isolatedPartId = hit.part.partId; syncVisAndDetailTargets(); requestRender(); } });
    }
    items.push({ sep: true });
    items.push({ label: "Move / Resize Building", fn: () => { if (typeof startDirectEditStructure3D === "function") startDirectEditStructure3D(targetId); } });
    items.push({ label: "Open Renovation Planner", fn: () => { if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner"); } });
  } else {
    items.push({ label: "Reset Camera View", fn: () => { if (typeof applyPreset === "function") applyPreset("overview"); } });
    items.push({ label: "Toggle Wall X-Ray (U)", fn: () => { if (typeof toggleMepXray === "function") toggleMepXray(); } });
    items.push({ label: "Measure Distance (M)", fn: () => { if (typeof toggleMeasure === "function") toggleMeasure(); } });
    items.push({ sep: true });
    items.push({ label: "Open Renovation Planner (B)", fn: () => { if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner"); } });
  }

  menu.innerHTML = items.map((it, i) => it.sep
    ? `<div class="ctx-menu-sep"></div>`
    : `<button class="ctx-menu-item${it.danger ? " danger" : ""}" role="menuitem" data-ctx-idx="${i}">${escHtml(it.label)}</button>`
  ).join("");
  menu.querySelectorAll("[data-ctx-idx]").forEach(btn => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const idx = Number(btn.getAttribute("data-ctx-idx"));
      close3dContextMenu();
      if (items[idx] && typeof items[idx].fn === "function") items[idx].fn();
    };
  });
  const vw = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
  const vh = typeof window !== "undefined" ? (window.innerHeight || 720) : 720;
  menu.style.left = Math.max(8, Math.min(vw - 210, clientX)) + "px";
  menu.style.top = Math.max(8, Math.min(vh - 200, clientY)) + "px";
  menu.style.display = "flex";
}

function close3dContextMenu() {
  const menu = document.getElementById("ctx-menu-3d");
  if (menu) menu.style.display = "none";
}

function nudgeSelectedProposed(dw, dn, dz) {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  pushScenarioUndo();
  el.pts = (el.pts || []).map(p => [p[0] + dw, p[1] + dn, (p[2] !== undefined ? p[2] + dz : (el.z0 + dz))]);
  el.z0 = Number(((el.z0 || 0) + dz).toFixed(2));
  el.z1 = Number(((el.z1 || 0) + dz).toFixed(2));
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function duplicateSelectedProposedElement() {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  pushScenarioUndo();
  const clone = JSON.parse(JSON.stringify(el));
  clone.id = `EL-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  clone.name = `${el.name} (Copy)`;
  clone.pts = clone.pts.map(p => [p[0] + 1.5, p[1] + 1.5, p[2]]);
  sc.elements.push(clone);
  SCEN_STATE.selectedElementId = clone.id;
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function extendSelectedProposedVertex() {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el || !el.pts || el.pts.length < 2) return;
  pushScenarioUndo();
  const a = el.pts[el.pts.length - 2];
  const b = el.pts[el.pts.length - 1];
  const dw = Number((b[0] - a[0]).toFixed(2)) || 4.0;
  const dn = Number((b[1] - a[1]).toFixed(2)) || 0;
  const stepW = Math.abs(dw) >= Math.abs(dn) ? Math.sign(dw) * 4.0 : 0;
  const stepN = Math.abs(dn) > Math.abs(dw) ? Math.sign(dn) * 4.0 : 0;
  el.pts.push([Number((b[0] + stepW).toFixed(2)), Number((b[1] + stepN).toFixed(2)), b[2] !== undefined ? b[2] : el.z0]);
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function trimSelectedProposedVertex() {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el || !el.pts || el.pts.length <= 2) return;
  pushScenarioUndo();
  el.pts.pop();
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function buildSelectedProposedCardHtml() {
  if (typeof SCEN_STATE === "undefined" || !SCEN_STATE.selectedElementId) return "";
  const sc = getActiveScenario();
  if (!sc || sc.locked) return "";
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return "";
  const tk = computeElementTakeoff(el);
  const dInfo = getBuildDiscInfo(el.disc);
  const specs = (typeof TOOL_SPECS !== "undefined" && TOOL_SPECS[el.tool]) ? TOOL_SPECS[el.tool] : [];
  const specOpts = specs.map(sp => `<option value="${escHtml(sp.id)}" ${sp.id === el.spec ? "selected" : ""}>${escHtml(sp.id)}</option>`).join("");
  const specFieldHtml = specOpts
    ? `<div style="margin-bottom:6px;"><div style="font-size:12px; color:var(--muted-foreground); margin-bottom:2px;">Spec / Material</div><select id="prop-edit-spec" class="build-select" onchange="updateSelectedProposedField('spec', this.value)">${specOpts}</select></div>`
    : "";
  const isPoly = ["wire_run", "water_pipe", "dwv_pipe", "gas_pipe", "duct_run", "trench"].includes(el.tool);
  const polyBtns = isPoly
    ? `<div style="display:flex; gap:4px; margin-bottom:6px;">
        <button onclick="extendSelectedProposedVertex()" class="ot-chip" title="Append a new 4' vertex segment">+ Extend Pt</button>
        ${el.pts.length > 2 ? `<button onclick="trimSelectedProposedVertex()" class="ot-chip" title="Remove final vertex">- Drop Last Pt</button>` : ""}
      </div>`
    : "";
  const vertexHint = (el.pts && el.pts.length >= 2)
    ? `<div style="font-size:11px; color:#38bdf8; margin-bottom:6px;">Tip: Drag the blue end handles in 3D to stretch, or click Move in 3D</div>`
    : "";
  const clashHint = evaluateLiveProposedClashHint(el.tool, el.pts, el.z0, sc, el.id);
  const clashHtml = clashHint
    ? `<div style="font-size:11px; font-weight:600; padding:5px 8px; border-radius:6px; margin-bottom:6px; border:1px solid ${clashHint.level === "error" ? "#ef4444" : "#f59e0b"}; color:${clashHint.level === "error" ? "#fca5a5" : "#fde68a"}; background:rgba(15,23,42,0.5);">⚠ ${escHtml(clashHint.message)}</div>`
    : "";
  const curStep = getProposedNudgeStepFt();
  const isMoving3d = typeof SCEN_STATE !== "undefined" && SCEN_STATE.moveElementModeId === el.id;
  return `
    <div class="insp-card" style="border-color:${dInfo.hex}; box-shadow:0 0 0 1px ${dInfo.hex};">
      ${clashHtml}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
        <span class="equip-badge ACTIVE">${escHtml(dInfo.icon + " " + dInfo.label)}</span>
        <span class="gap-chip">${escHtml(el.phase)} · ~\$${tk.matCost}</span>
      </div>
      <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">Planned Item (${escHtml(sc.name)})</div>
      <div style="margin-bottom:6px;">
        <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:2px;">Name</div>
        <input id="prop-edit-name" type="text" class="build-input" value="${escHtml(el.name)}" onchange="updateSelectedProposedField('name', this.value)" />
      </div>
      ${specFieldHtml}
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:4px; margin-bottom:6px;">
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Bottom (ft)</div>
          <input id="prop-edit-z0" type="number" step="0.25" class="build-input" value="${el.z0}" onchange="updateSelectedProposedField('z0', this.value)" />
        </div>
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Top (ft)</div>
          <input id="prop-edit-z1" type="number" step="0.25" class="build-input" value="${el.z1}" onchange="updateSelectedProposedField('z1', this.value)" />
        </div>
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Angle (&deg;)</div>
          <input id="prop-edit-rot" type="number" step="5" class="build-input" value="${el.rotDeg !== undefined ? el.rotDeg : 0}" onchange="updateSelectedProposedField('rotDeg', this.value)" />
        </div>
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Stage</div>
          <select id="prop-edit-phase" class="build-select" onchange="updateSelectedProposedField('phase', this.value)">
            <option value="Phase 1" ${el.phase === "Phase 1" ? "selected" : ""}>Phase 1</option>
            <option value="Phase 2" ${el.phase === "Phase 2" ? "selected" : ""}>Phase 2</option>
            <option value="Phase 3" ${el.phase === "Phase 3" ? "selected" : ""}>Phase 3</option>
          </select>
        </div>
      </div>
      <div style="margin-bottom:6px;">
        <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:2px;">Notes &amp; Details</div>
        <input id="prop-edit-notes" type="text" class="build-input" value="${escHtml(el.notes || "")}" placeholder="e.g., 20A GFCI outlet, pressure-treated lumber..." onchange="updateSelectedProposedField('notes', this.value)" />
      </div>
      <div style="font-size:12px; margin-bottom:6px; font-family:ui-monospace,SFMono-Regular,Consolas,monospace;">Estimate: ${escHtml(tk.summary)} · ${tk.laborHrs}h DIY</div>
      ${vertexHint}
      ${polyBtns}
      <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap; margin-bottom:4px;">
        <span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">Move Step:</span>
        <button onclick="setProposedNudgeStepFt(1/12)" class="ot-chip" data-active="${Math.abs(curStep - 1/12) < 0.01}">1&quot;</button>
        <button onclick="setProposedNudgeStepFt(0.5)" class="ot-chip" data-active="${Math.abs(curStep - 0.5) < 0.01}">6&quot;</button>
        <button onclick="setProposedNudgeStepFt(1.0)" class="ot-chip" data-active="${Math.abs(curStep - 1.0) < 0.01}">1'</button>
      </div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:3px; margin-bottom:5px;">
        <button onclick="nudgeSelectedProposedByStep(-1, 0, 0)" class="ot-chip">&larr; Left</button>
        <button onclick="nudgeSelectedProposedByStep(0, 1, 0)" class="ot-chip">&uarr; Back</button>
        <button onclick="nudgeSelectedProposedByStep(1, 0, 0)" class="ot-chip">&rarr; Right</button>
        <button onclick="nudgeSelectedProposedByStep(0, -1, 0)" class="ot-chip">&darr; Forward</button>
        <button onclick="nudgeSelectedProposedByStep(0, 0, 1)" class="ot-chip">&#9650; Up</button>
        <button onclick="nudgeSelectedProposedByStep(0, 0, -1)" class="ot-chip">&#9660; Down</button>
      </div>
      <div style="display:flex; align-items:center; gap:3px; flex-wrap:wrap; margin-bottom:6px;">
        <span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">Rotate:</span>
        <button onclick="rotateSelectedProposed(-90)" class="ot-chip">&#8634; -90&deg;</button>
        <button onclick="rotateSelectedProposed(-15)" class="ot-chip">&#8634; -15&deg;</button>
        <button onclick="rotateSelectedProposed(15)" class="ot-chip">&#8635; +15&deg;</button>
        <button onclick="rotateSelectedProposed(90)" class="ot-chip">&#8635; +90&deg;</button>
      </div>
      <div class="seg-grid c3">
        <button onclick="startMoveProposedElement3D('${escHtml(el.id)}')" style="${isMoving3d ? "background:#38bdf8; color:#0f172a; font-weight:700;" : ""}">${isMoving3d ? "Cancel Move" : "✥ Move in 3D"}</button>
        <button onclick="duplicateSelectedProposedElement()">Duplicate</button>
        <button onclick="deleteProposedElementUI('${escHtml(el.id)}')" style="color:#f87171;">Delete Item</button>
      </div>
    </div>`;
}

// ============================================================================
// Scenario Compare Modal
// ============================================================================
function openScenarioCompareModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("tools", "compare");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("scenario-compare-modal");
  if (!modal) return;
  const selA = document.getElementById("cmp-scen-a");
  const selB = document.getElementById("cmp-scen-b");
  if (selA && selB) {
    const opts = SCEN_STATE.scenarios.map(s => `<option value="${escHtml(s.id)}">${escHtml(s.name)}</option>`).join("");
    selA.innerHTML = opts;
    selB.innerHTML = opts;
    selA.value = AS_BUILT_SCENARIO_ID;
    selB.value = SCEN_STATE.activeId !== AS_BUILT_SCENARIO_ID ? SCEN_STATE.activeId : (SCEN_STATE.scenarios[1] ? SCEN_STATE.scenarios[1].id : AS_BUILT_SCENARIO_ID);
  }
  modal.style.display = "flex";
  renderScenarioCompareBody();
}

function closeScenarioCompareModal() {
  if (typeof isModalDocked === "function" && isModalDocked("scenario-compare-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("scenario-compare-modal");
  if (modal) modal.style.display = "none";
}

function renderScenarioCompareBody() {
  const box = document.getElementById("cmp-body");
  if (!box) return;
  const idA = document.getElementById("cmp-scen-a")?.value || AS_BUILT_SCENARIO_ID;
  const idB = document.getElementById("cmp-scen-b")?.value || SCEN_STATE.activeId;
  const cmp = computeScenarioComparison(idA, idB);
  const dCost = cmp.tkB.totalMatCost - cmp.tkA.totalMatCost;
  const dHrs = Number((cmp.tkB.totalLaborHrs - cmp.tkA.totalLaborHrs).toFixed(1));
  box.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">
      <div class="equip-row"><span class="equip-meta">Elements Delta</span><strong style="font-size:15px;">${cmp.tkB.elementCount - cmp.tkA.elementCount >= 0 ? "+" : ""}${cmp.tkB.elementCount - cmp.tkA.elementCount}</strong></div>
      <div class="equip-row"><span class="equip-meta">Demolished Delta</span><strong style="font-size:15px;">${cmp.tkB.demoCount - cmp.tkA.demoCount}</strong></div>
      <div class="equip-row"><span class="equip-meta">Est. Material Cost Δ</span><strong style="font-size:15px; color:#38bdf8;">${dCost >= 0 ? "+" : ""}\$${dCost.toLocaleString()}</strong></div>
      <div class="equip-row"><span class="equip-meta">Est. DIY Hours Δ</span><strong style="font-size:15px;">${dHrs >= 0 ? "+" : ""}${dHrs}h</strong></div>
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Discipline Breakdown (${escHtml(cmp.scA.name)} vs ${escHtml(cmp.scB.name)})</div>
      <table class="cmp-table">
        <thead><tr><th>Discipline</th><th>A Count</th><th>B Count</th><th>A Est. ($)</th><th>B Est. ($)</th><th>Cost Delta</th></tr></thead>
        <tbody>
          ${cmp.discRows.map(r => `<tr><td>${r.icon} ${escHtml(r.label)}</td><td>${r.countA}</td><td>${r.countB}</td><td>\$${r.costA.toLocaleString()}</td><td>\$${r.costB.toLocaleString()}</td><td><strong>${r.deltaCost >= 0 ? "+" : ""}\$${r.deltaCost.toLocaleString()}</strong></td></tr>`).join("")}
        </tbody>
      </table>
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Scenario B Material Quantity Roll-Up (${escHtml(cmp.scB.name)})</div>
      <div class="equip-meta">Studs: <strong>${cmp.tkB.studs} ea</strong> · Plates: <strong>${cmp.tkB.plateLf} LF</strong> · Drywall/OSB Sheets: <strong>${cmp.tkB.drySheets}</strong> · Wire/Pipe/Duct Runs: <strong>${cmp.tkB.pipeWireLf} LF</strong> · Concrete/Gravel: <strong>${cmp.tkB.concreteCy} CY</strong></div>
    </div>`;
}

function exportScenarioComparisonCsv() {
  const idA = document.getElementById("cmp-scen-a")?.value || AS_BUILT_SCENARIO_ID;
  const idB = document.getElementById("cmp-scen-b")?.value || SCEN_STATE.activeId;
  const cmp = computeScenarioComparison(idA, idB);
  const lines = [
    ["Metric / Discipline", cmp.scA.name, cmp.scB.name, "Delta (B - A)"].map(csvEsc).join(","),
    ["Elements Count", cmp.tkA.elementCount, cmp.tkB.elementCount, cmp.tkB.elementCount - cmp.tkA.elementCount].map(csvEsc).join(","),
    ["Demolished Count", cmp.tkA.demoCount, cmp.tkB.demoCount, cmp.tkB.demoCount - cmp.tkA.demoCount].map(csvEsc).join(","),
    ["Estimated Material Cost ($)", cmp.tkA.totalMatCost, cmp.tkB.totalMatCost, cmp.tkB.totalMatCost - cmp.tkA.totalMatCost].map(csvEsc).join(","),
    ["Estimated DIY Labor (hrs)", cmp.tkA.totalLaborHrs, cmp.tkB.totalLaborHrs, Number((cmp.tkB.totalLaborHrs - cmp.tkA.totalLaborHrs).toFixed(1))].map(csvEsc).join(",")
  ];
  cmp.discRows.forEach(r => {
    lines.push([`${r.label} Cost ($)`, r.costA, r.costB, r.deltaCost].map(csvEsc).join(","));
  });
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${pSlug}_Scenario_Compare_${today}.csv`, lines.join("\r\n"), "Scenarios");
  const btn = document.getElementById("btn-cmp-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Compare CSV"; }, 1600);
  }
}

// ============================================================================
// Master Project Roadmap & Multi-Scenario Budget Roll-Up Modal
// ============================================================================
let _roadmapSelectedIds = null;

function ensureRoadmapSelectionInit() {
  const custom = SCEN_STATE.scenarios.filter(s => !s.locked);
  if (_roadmapSelectedIds === null) {
    _roadmapSelectedIds = new Set(custom.map(s => s.id));
  } else {
    const valid = new Set(custom.map(s => s.id));
    for (const id of Array.from(_roadmapSelectedIds)) {
      if (!valid.has(id)) _roadmapSelectedIds.delete(id);
    }
  }
  return custom;
}

function openRoadmapModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    ensureRoadmapSelectionInit();
    setWbsPortfolioTab("tools", "roadmap");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("roadmap-modal");
  if (!modal) return;
  ensureRoadmapSelectionInit();
  modal.style.display = "flex";
  renderRoadmapModal();
}

function closeRoadmapModal() {
  if (typeof isModalDocked === "function" && isModalDocked("roadmap-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("roadmap-modal");
  if (modal) modal.style.display = "none";
}

function toggleRoadmapScenario(id) {
  ensureRoadmapSelectionInit();
  if (_roadmapSelectedIds.has(id)) _roadmapSelectedIds.delete(id);
  else _roadmapSelectedIds.add(id);
  renderRoadmapModal();
}

function setAllRoadmapScenarios(selectAll) {
  const custom = ensureRoadmapSelectionInit();
  _roadmapSelectedIds = selectAll ? new Set(custom.map(s => s.id)) : new Set();
  renderRoadmapModal();
}

function computeRoadmapRollup() {
  const custom = ensureRoadmapSelectionInit();
  const chosen = custom.filter(s => _roadmapSelectedIds.has(s.id));
  const rollup = {
    scenarios: chosen,
    grandMatCost: 0,
    grandLaborHrs: 0,
    totalElements: 0,
    totalDemolished: 0,
    studs: 0,
    plateLf: 0,
    drySheets: 0,
    pipeWireLf: 0,
    concreteCy: 0,
    phases: {
      "Phase 1": { count: 0, matCost: 0, laborHrs: 0 },
      "Phase 2": { count: 0, matCost: 0, laborHrs: 0 },
      "Phase 3": { count: 0, matCost: 0, laborHrs: 0 }
    },
    byDisc: {},
    demolishedOverlaps: []
  };
  BUILD_DISCIPLINES.forEach(d => {
    rollup.byDisc[d.id] = { id: d.id, label: d.label, icon: d.icon, count: 0, matCost: 0, laborHrs: 0 };
  });

  const demoOwners = new Map();
  chosen.forEach(sc => {
    const tk = computeScenarioTakeoff(sc);
    rollup.grandMatCost += tk.totalMatCost;
    rollup.grandLaborHrs += tk.totalLaborHrs;
    rollup.totalElements += tk.elementCount;
    rollup.totalDemolished += tk.demoCount;
    rollup.studs += tk.studs;
    rollup.plateLf += tk.plateLf;
    rollup.drySheets += tk.drySheets;
    rollup.pipeWireLf += tk.pipeWireLf;
    rollup.concreteCy += tk.concreteCy;

    (sc.elements || []).forEach(el => {
      const etk = computeElementTakeoff(el);
      const ph = rollup.phases[el.phase] || rollup.phases["Phase 1"];
      ph.count += 1;
      ph.matCost += etk.matCost;
      ph.laborHrs += etk.laborHrs;
      const dRow = rollup.byDisc[el.disc];
      if (dRow) {
        dRow.count += 1;
        dRow.matCost += etk.matCost;
        dRow.laborHrs += etk.laborHrs;
      }
    });

    (sc.demolishedIds || []).forEach(pid => {
      if (!demoOwners.has(pid)) demoOwners.set(pid, []);
      demoOwners.get(pid).push(sc.name);
    });
  });

  rollup.grandLaborHrs = Number(rollup.grandLaborHrs.toFixed(1));
  rollup.plateLf = Number(rollup.plateLf.toFixed(1));
  rollup.pipeWireLf = Number(rollup.pipeWireLf.toFixed(1));
  rollup.concreteCy = Number(rollup.concreteCy.toFixed(2));
  for (const [partId, owners] of demoOwners.entries()) {
    if (owners.length >= 2) rollup.demolishedOverlaps.push({ partId, owners });
  }
  const contRaw = (typeof window !== "undefined" && window.__desktopAppSettings && window.__desktopAppSettings.contingencyPct !== undefined)
    ? Number(window.__desktopAppSettings.contingencyPct)
    : 15;
  const contPct = Number.isFinite(contRaw) ? Math.max(0, Math.min(100, contRaw)) : 15;
  rollup.contingencyPct = contPct;
  rollup.contingencyAmt = Math.round(rollup.grandMatCost * (contPct / 100));
  rollup.grandTotalWithContingency = Math.round(rollup.grandMatCost + rollup.contingencyAmt);
  return rollup;
}

function renderRoadmapModal() {
  const checksEl = document.getElementById("roadmap-checks");
  const body = document.getElementById("roadmap-body");
  if (!checksEl || !body) return;

  const custom = ensureRoadmapSelectionInit();
  checksEl.innerHTML =
    `<span style="font-weight:700;">Include Projects:</span>` +
    custom.map(sc => `
      <label class="ot-chip" style="gap:5px; cursor:pointer;" data-active="${_roadmapSelectedIds.has(sc.id)}">
        <input type="checkbox" ${_roadmapSelectedIds.has(sc.id) ? "checked" : ""} onchange="toggleRoadmapScenario('${escHtml(sc.id)}')" />
        <span>${escHtml(sc.name)}</span>
      </label>`).join("") +
    `<button class="ot-chip" onclick="setAllRoadmapScenarios(true)">Select All</button>` +
    `<button class="ot-chip" onclick="setAllRoadmapScenarios(false)">Clear</button>`;

  const r = computeRoadmapRollup();
  const maxPhaseCost = Math.max(1, ...Object.values(r.phases).map(p => p.matCost));
  const phaseHtml = Object.entries(r.phases).map(([name, info]) => {
    const pct = Math.round((info.matCost / maxPhaseCost) * 100);
    return `
      <div style="margin-bottom:7px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:2px;">
          <strong>${escHtml(name)} (${info.count} items)</strong>
          <span>\$${Math.round(info.matCost).toLocaleString()} · ${info.laborHrs.toFixed(1)}h DIY</span>
        </div>
        <div style="height:8px; border-radius:999px; background:var(--card); border:1px solid var(--border); overflow:hidden;">
          <div style="width:${pct}%; height:100%; background:#38bdf8;"></div>
        </div>
      </div>`;
  }).join("");

  const discRows = Object.values(r.byDisc)
    .filter(d => d.count > 0)
    .map(d => `<tr><td>${escHtml(d.icon + " " + d.label)}</td><td>${d.count}</td><td>\$${Math.round(d.matCost).toLocaleString()}</td><td>${d.laborHrs.toFixed(1)}h</td></tr>`)
    .join("");

  const conflictHtml = r.demolishedOverlaps.length > 0
    ? `<div class="equip-row" style="border-color:#f59e0b;">
        <div style="font-weight:700; color:#f59e0b;">Shared Demolition Targets (${r.demolishedOverlaps.length})</div>
        ${r.demolishedOverlaps.map(o => `<div class="equip-meta"><code>${escHtml(o.partId)}</code> marked in: ${escHtml(o.owners.join(", "))}</div>`).join("")}
      </div>`
    : "";

  const rmLaborRate = typeof getCostBookLaborRate === "function" ? getCostBookLaborRate() : 0;
  const rmLaborTotal = Math.round(r.grandLaborHrs * rmLaborRate);
  body.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:8px;">
      <div class="equip-row"><div class="equip-meta">Selected Scenarios</div><div style="font-size:16px;font-weight:700;">${r.scenarios.length} / ${custom.length}</div></div>
      <div class="equip-row"><div class="equip-meta">Combined Material Budget</div><div style="font-size:16px;font-weight:700;color:#38bdf8;">\$${Math.round(r.grandMatCost).toLocaleString()}</div><div class="equip-meta">With ${r.contingencyPct}% Contingency: <strong>\$${(r.grandTotalWithContingency + rmLaborTotal).toLocaleString()}</strong></div></div>
      <div class="equip-row"><div class="equip-meta">Combined DIY Labor</div><div style="font-size:16px;font-weight:700;">${r.grandLaborHrs} hrs</div>${rmLaborRate > 0 ? `<div class="equip-meta">+\$${rmLaborTotal.toLocaleString()} @ \$${rmLaborRate}/hr</div>` : ""}</div>
      <div class="equip-row"><div class="equip-meta">Total Scope Items</div><div style="font-size:16px;font-weight:700;">${r.totalElements} (+${r.totalDemolished} demo)</div></div>
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:6px;">Phased Capital Roll-Up (Phase 1 -> Phase 3)</div>
      ${phaseHtml}
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Combined Discipline Breakdown</div>
      ${discRows ? `<table class="cmp-table"><thead><tr><th>Discipline</th><th>Items</th><th>Est. Materials</th><th>Est. DIY Labor</th></tr></thead><tbody>${discRows}</tbody></table>` : `<div class="equip-meta">Select one or more scenarios above to roll up costs.</div>`}
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Combined Bulk Material Quantities</div>
      <div class="equip-meta">Studs: <strong>${r.studs} ea</strong> · Plates: <strong>${r.plateLf} LF</strong> · Drywall/OSB Sheets: <strong>${r.drySheets}</strong> · Wire/Pipe/Duct Runs: <strong>${r.pipeWireLf} LF</strong> · Concrete/Gravel: <strong>${r.concreteCy} CY</strong></div>
    </div>
    ${conflictHtml}`;
}

function exportRoadmapCsv() {
  const r = computeRoadmapRollup();
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    ["Section", "Item / Scenario", "Count", "Material Cost ($)", "DIY Labor (hrs)", "Notes"].map(csvEsc).join(",")
  ];
  r.scenarios.forEach(sc => {
    const tk = computeScenarioTakeoff(sc);
    lines.push(["Scenario", sc.name, tk.elementCount, tk.totalMatCost, tk.totalLaborHrs, `${tk.demoCount} demo`].map(csvEsc).join(","));
  });
  Object.entries(r.phases).forEach(([ph, info]) => {
    lines.push(["Phase", ph, info.count, Math.round(info.matCost), info.laborHrs.toFixed(1), ""].map(csvEsc).join(","));
  });
  Object.values(r.byDisc).forEach(d => {
    if (d.count > 0) lines.push(["Discipline", d.label, d.count, Math.round(d.matCost), d.laborHrs.toFixed(1), ""].map(csvEsc).join(","));
  });
  lines.push(["GRAND TOTAL", `${r.scenarios.length} scenarios`, r.totalElements, Math.round(r.grandMatCost), r.grandLaborHrs, `${r.studs} studs; ${r.pipeWireLf} LF runs; ${r.concreteCy} CY`].map(csvEsc).join(","));
  lines.push([`WITH ${r.contingencyPct}% CONTINGENCY`, `+ \$${r.contingencyAmt.toLocaleString()} contingency`, r.totalElements, r.grandTotalWithContingency, r.grandLaborHrs, "Configured in Desktop Settings"].map(csvEsc).join(","));

  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_Master_Roadmap_${today}.csv`, lines.join("\r\n"), "Roadmap");
  const btn = document.getElementById("btn-roadmap-csv");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Roadmap CSV"; }, 1600);
  }
}

function exportRoadmapBriefMd() {
  const r = computeRoadmapRollup();
  const today = new Date().toISOString().slice(0, 10);
  const propTitle = typeof getActivePropertyDisplayTitle === "function" ? getActivePropertyDisplayTitle() : "ParcelCraft Property";
  const lines = [
    `# ${propTitle} — Master Property Project Roadmap`,
    ``,
    `- **Generated:** ${today}`,
    `- **Included Scenarios:** ${r.scenarios.length}`,
    `- **Combined Material Estimate:** \$${Math.round(r.grandMatCost).toLocaleString()}`,
    `- **Total w/ ${r.contingencyPct}% Contingency:** \$${r.grandTotalWithContingency.toLocaleString()} (+ \$${r.contingencyAmt.toLocaleString()})`,
    `- **Combined DIY Labor Estimate:** ${r.grandLaborHrs} hrs`,
    `- **Combined Quantities:** ${r.studs} studs · ${r.plateLf} LF plates · ${r.drySheets} sheets · ${r.pipeWireLf} LF runs · ${r.concreteCy} CY concrete/gravel`,
    ``,
    `## Scenarios Included`,
    ``,
    `| Scenario | Elements | Demo Items | Est. Materials | DIY Labor |`,
    `| --- | --- | --- | --- | --- |`
  ];
  r.scenarios.forEach(sc => {
    const tk = computeScenarioTakeoff(sc);
    lines.push(`| ${sc.name} | ${tk.elementCount} | ${tk.demoCount} | \$${tk.totalMatCost} | ${tk.totalLaborHrs}h |`);
  });
  lines.push(``, `## Phased Budget Roll-Up`, ``, `| Phase | Elements | Est. Materials | DIY Labor |`, `| --- | --- | --- | --- |`);
  Object.entries(r.phases).forEach(([ph, info]) => {
    lines.push(`| ${ph} | ${info.count} | \$${Math.round(info.matCost)} | ${info.laborHrs.toFixed(1)}h |`);
  });
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerTextDownload(`${pSlug}_Master_Roadmap_${today}.md`, lines.join("\r\n") + "\r\n", "text/markdown", "Roadmap");
  const btn = document.getElementById("btn-roadmap-md");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Roadmap MD"; }, 1600);
  }
}

// ============================================================================
// Proposed Scenario Pre-Flight Code & Clash QA Modal
// ============================================================================
function runScenarioPreflightQA(scen) {
  const sc = scen || getActiveScenario();
  const findings = [];
  if (!sc || sc.locked) {
    return { findings, errorCount: 0, warnCount: 0, infoCount: 0, passedCount: 0 };
  }
  const cat = ensurePropertyCatalog();
  const openings = cat && Array.isArray(cat.openings) ? cat.openings : [];
  const hb = (typeof STRUCT_BOUNDS !== "undefined" && STRUCT_BOUNDS.HOUSE) ? STRUCT_BOUNDS.HOUSE : null;
  let errorCount = 0, warnCount = 0, infoCount = 0, passedCount = 0;

  const pushFinding = (severity, code, el, detail) => {
    if (severity === "ERROR") errorCount++;
    else if (severity === "WARN") warnCount++;
    else infoCount++;
    findings.push({ severity, code, elId: el.id, elName: el.name, disc: el.disc, detail });
  };

  (sc.elements || []).forEach(el => {
    const startErrs = errorCount + warnCount;
    const pts = el.pts || [];
    const z0 = Number(el.z0 !== undefined ? el.z0 : 0.67);
    const z1 = Number(el.z1 !== undefined ? el.z1 : z0 + 8.0);

    if (pts.length >= 2 && elementPolylineLength(pts) < 0.5) {
      pushFinding("ERROR", "BIM-GEO-01", el, `Zero-length or <0.5' geometry (${elementPolylineLength(pts).toFixed(2)}' span).`);
    }
    if (["stud_wall", "opening", "post", "liner_wall"].includes(el.tool) && z1 <= z0) {
      pushFinding("ERROR", "BIM-GEO-02", el, `Top Z1 (${z1.toFixed(1)}') must exceed Base Z0 (${z0.toFixed(1)}').`);
    }

    if (el.tool !== "opening" && pts.length >= 1 && openings.length > 0) {
      const zMid = 0.5 * (z0 + z1);
      const samplePts = [];
      for (let i = 0; i < pts.length; i++) {
        samplePts.push(pts[i]);
        if (i + 1 < pts.length) {
          samplePts.push([0.5 * (pts[i][0] + pts[i + 1][0]), 0.5 * (pts[i][1] + pts[i + 1][1]), zMid]);
        }
      }
      for (const sp of samplePts) {
        const sx = -sp[0], sy = sp[1], sz = sp[2] !== undefined ? sp[2] : zMid;
        const hitOp = openings.find(op => pointObbDist(sx, sy, sz, op, 0.05, 0.05, 0.05) <= 0.01);
        if (hitOp) {
          pushFinding("ERROR", "IRC R311 / NEC", el, `Intersects existing opening (${hitOp.wallDesc || hitOp.kind}) at EL ${sz.toFixed(1)}'.`);
          break;
        }
      }
    }

    if (el.tool === "panel") {
      const floorZ = z0 < -1.0 ? -8.0 : 0.67;
      const topAff = z1 - floorZ;
      const botAff = z0 - floorZ;
      if (topAff > 6.58 || botAff < 1.5) {
        pushFinding("WARN", "NEC 110.26 / 404.8", el, `Panel spans ${botAff.toFixed(1)}'–${topAff.toFixed(1)}' AFF (target working range 1.5'–6.5' AFF).`);
      }
    }

    if (el.tool === "trench" || (el.tool === "water_pipe" && z0 < 0 && pts[0] && hb && (-pts[0][0] < hb[0] || -pts[0][0] > hb[1] || pts[0][1] < hb[2] || pts[0][1] > hb[3]))) {
      if (z0 > -3.5) {
        pushFinding("WARN", "IPC 305.4 (MI 42\")", el, `Burial EL ${z0.toFixed(1)}' is shallower than Michigan -3.5' (42") frost line.`);
      }
    }

    if (!String(el.notes || "").trim()) {
      pushFinding("INFO", "SCOPE-NOTE", el, `Add contractor spec notes (circuit #, lumber grade, or inspection note).`);
    }

    if ((errorCount + warnCount) === startErrs) passedCount++;
  });

  return { findings, errorCount, warnCount, infoCount, passedCount };
}

function openPreflightQaModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("tools", "preflight");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("preflight-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderPreflightQaModal();
}

function closePreflightQaModal() {
  if (typeof isModalDocked === "function" && isModalDocked("preflight-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("preflight-modal");
  if (modal) modal.style.display = "none";
}

function renderPreflightQaModal() {
  const bar = document.getElementById("qa-summary-bar");
  const body = document.getElementById("qa-body");
  if (!bar || !body) return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) {
    bar.innerHTML = `<span class="gap-chip">Select a Proposed Scenario first</span>`;
    body.innerHTML = `<div class="equip-row"><div class="equip-prose">As-Built Baseline is locked. Switch to any planned project scenario (e.g. <strong>PRJ-2026-06</strong>) to run automated clash and IRC/NEC Pre-Flight checks.</div></div>`;
    return;
  }
  const qa = runScenarioPreflightQA(sc);
  bar.innerHTML = `
    <span style="font-weight:700;">${escHtml(sc.name)}</span>
    <span class="equip-badge SAFETY">${qa.errorCount} Errors</span>
    <span class="equip-badge MAINTENANCE">${qa.warnCount} Warnings</span>
    <span class="gap-chip">${qa.infoCount} Notes</span>
    <span class="equip-badge ACTIVE">${qa.passedCount} / ${sc.elements.length} Clear</span>`;

  if (!qa.findings.length) {
    body.innerHTML = `<div class="equip-row" style="border-color:#10b981;"><div style="font-weight:700;color:#10b981;">All Clear — Zero Code or Opening Clashes Found</div><div class="equip-meta">All ${sc.elements.length} elements in ${escHtml(sc.name)} passed geometry, opening clearance, NEC height, frost depth, and scope note checks.</div></div>`;
    return;
  }
  const sevBadge = { ERROR: "SAFETY", WARN: "MAINTENANCE", INFO: "RETIRED" };
  body.innerHTML = qa.findings.map(f => `
    <div class="equip-row">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="equip-badge ${sevBadge[f.severity] || "RETIRED"}">${escHtml(f.severity)}</span>
          <span class="gap-chip">${escHtml(f.code)}</span>
          <strong>${escHtml(f.elName)}</strong>
        </div>
        <button onclick="closePreflightQaModal(); selectProposedElementUI('${escHtml(f.elId)}', true);" class="ot-chip" data-active="true">Fly To &rarr;</button>
      </div>
      <div class="equip-meta">${escHtml(f.detail)}</div>
    </div>`).join("");
}

function exportPreflightQaCsv() {
  const sc = getActiveScenario();
  if (!sc) return;
  const qa = runScenarioPreflightQA(sc);
  const lines = [["Severity", "Code Rule", "Element", "Discipline", "Element ID", "Finding"].map(csvEsc).join(",")];
  qa.findings.forEach(f => {
    lines.push([f.severity, f.code, f.elName, f.disc, f.elId, f.detail].map(csvEsc).join(","));
  });
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_${slug}_Preflight_QA.csv`, lines.join("\r\n"), "Scenarios");
  const btn = document.getElementById("btn-qa-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export QA CSV"; }, 1600);
  }
}

// ============================================================================
// Smart Hardware Store Order List & Purchase Tracker Modal
// ============================================================================
let _shopScopeMode = "active";

function getShoppingCheckedSet() {
  const list = (typeof window !== "undefined" && Array.isArray(window.__shoppingChecklist)) ? window.__shoppingChecklist : [];
  return new Set(list.filter(x => x && x.checked).map(x => x.skuKey));
}

function persistShoppingListChecks(checkedSet) {
  const arr = Array.from(checkedSet).map(skuKey => ({ id: "SH-" + skuKey, skuKey, checked: true }));
  if (typeof window !== "undefined") {
    window.__shoppingChecklist = arr;
    if (typeof window.__persistShoppingChecklist === "function") {
      window.__persistShoppingChecklist();
    } else {
      try { localStorage.setItem("parcelcraft_shopping_v1", JSON.stringify(arr)); } catch (e) {}
    }
  }
}

function getShoppingScopeScenarios() {
  if (_shopScopeMode === "roadmap") {
    return ensureRoadmapSelectionInit().filter(s => _roadmapSelectedIds.has(s.id));
  }
  const sc = getActiveScenario();
  return (sc && !sc.locked) ? [sc] : [];
}

function openShoppingListModal(scopeMode) {
  if (scopeMode) _shopScopeMode = scopeMode;
  const sel = document.getElementById("shop-scope-select");
  if (sel) sel.value = _shopScopeMode;
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("shopping", "shopping");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("shopping-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderShoppingListModal();
}

function closeShoppingListModal() {
  if (typeof isModalDocked === "function" && isModalDocked("shopping-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("shopping-modal");
  if (modal) modal.style.display = "none";
}

function onShoppingScopeChange(mode) {
  _shopScopeMode = mode || "active";
  renderShoppingListModal();
}

function toggleShoppingSkuChecked(skuKey) {
  const set = getShoppingCheckedSet();
  if (set.has(skuKey)) set.delete(skuKey);
  else set.add(skuKey);
  persistShoppingListChecks(set);
  renderShoppingListModal();
}

function clearShoppingChecksUI() {
  persistShoppingListChecks(new Set());
  renderShoppingListModal();
}

function renderShoppingListModal() {
  const body = document.getElementById("shopping-body");
  const statEl = document.getElementById("shop-progress-stat");
  const wasteSel = document.getElementById("shop-waste-select");
  if (!body || !statEl) return;
  const wastePct = parseFloat(wasteSel ? wasteSel.value : "10") || 0;
  const scens = getShoppingScopeScenarios();
  if (!scens.length) {
    statEl.textContent = "0 SKUs";
    body.innerHTML = `<div class="equip-row"><div class="equip-prose">Select a proposed scenario (or check scenarios in Roadmap) to build your hardware store order list.</div></div>`;
    return;
  }
  const shop = buildAggregatedShoppingList(scens, wastePct);
  const checked = getShoppingCheckedSet();
  let boughtCount = 0, remainingCost = 0;
  const byAisle = new Map();
  shop.items.forEach(it => {
    const isBought = checked.has(it.skuKey);
    if (isBought) boughtCount++;
    else remainingCost += it.estCost;
    if (!byAisle.has(it.aisle)) byAisle.set(it.aisle, []);
    byAisle.get(it.aisle).push(it);
  });
  statEl.textContent = `${boughtCount}/${shop.totalSkus} purchased · \$${remainingCost.toLocaleString()} left (of \$${shop.grandEstCost.toLocaleString()})`;

  let html = "";
  for (const [aisle, rows] of byAisle.entries()) {
    html += `
      <div class="equip-row">
        <div style="font-weight:700; margin-bottom:4px; color:#38bdf8;">${escHtml(aisle)} (${rows.length} SKUs)</div>
        <table class="cmp-table">
          <thead><tr><th style="width:28px;">Got</th><th>SKU / Material</th><th>Order Qty</th><th>Pack / Purchasing Note</th><th>Est. Cost</th></tr></thead>
          <tbody>
            ${rows.map(it => {
              const isBought = checked.has(it.skuKey);
              return `<tr style="${isBought ? "opacity:0.48; text-decoration:line-through;" : ""}">
                <td><input type="checkbox" ${isBought ? "checked" : ""} onchange="toggleShoppingSkuChecked('${escHtml(it.skuKey)}')" /></td>
                <td><strong>${escHtml(it.item)}</strong><div style="font-size:11px;color:var(--muted-foreground);">${escHtml(it.sources.join(", "))}</div></td>
                <td><strong>${it.orderQty} ${escHtml(it.unit)}</strong></td>
                <td>${escHtml(it.packNote)}</td>
                <td>\$${it.estCost.toLocaleString()}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>`;
  }
  body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">No billable SKUs found.</div></div>`;
}

function exportShoppingListCsv() {
  const wastePct = parseFloat(document.getElementById("shop-waste-select")?.value || "10") || 0;
  const scens = getShoppingScopeScenarios();
  const shop = buildAggregatedShoppingList(scens, wastePct);
  const checked = getShoppingCheckedSet();
  const today = new Date().toISOString().slice(0, 10);
  const lines = [["Purchased", "Store Aisle", "Material / SKU", "Order Qty", "Unit", "Pack Note", "Unit Price ($)", "Est. Cost ($)", "Scenarios"].map(csvEsc).join(",")];
  shop.items.forEach(it => {
    lines.push([checked.has(it.skuKey) ? "YES" : "NO", it.aisle, it.item, it.orderQty, it.unit, it.packNote, it.unitPrice, it.estCost, it.sources.join(" | ")].map(csvEsc).join(","));
  });
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_Order_List_${_shopScopeMode}_${today}.csv`, lines.join("\r\n"), "Orders");
  const btn = document.getElementById("btn-shop-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Order CSV"; }, 1600);
  }
}

// ============================================================================
// Quick Assembly Kit Placement, Inspection Checklists & Local Price Book Modals
// ============================================================================
function placeBuildKitAtView(kitId) {
  if (isBaselineScenarioActive()) {
    setPlannerSubTab("build");
    return;
  }
  const step = SCEN_STATE.snapFt || 0.5;
  const cw = Math.round((-state.target.x) / step) * step;
  const cn = Math.round(state.target.y / step) * step;
  const added = placeTemplateKitInActiveScenario(kitId, cw, cn, SCEN_STATE.workZ);
  if (!added || !added.length) return;
  syncScenarioAfterMutation(false);
  selectProposedElementUI(added[0].id, false);
  const kit = (typeof BUILD_TEMPLATE_KITS !== "undefined") ? BUILD_TEMPLATE_KITS.find(k => k.id === kitId) : null;
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Quick Kit Placed", `${kit ? kit.label : kitId} (+${added.length} elements at current view)`, { hideFileActions: true });
  }
}

function getInspectionCheckedMap() {
  const list = (typeof window !== "undefined" && Array.isArray(window.__inspectionChecklists)) ? window.__inspectionChecklists : [];
  const map = new Map();
  list.forEach(r => { if (r && r.id) map.set(r.id, r); });
  return map;
}

function persistInspectionChecklistMap(map) {
  const arr = Array.from(map.values());
  if (typeof window !== "undefined") {
    window.__inspectionChecklists = arr;
    if (typeof window.__persistInspectionChecklists === "function") {
      window.__persistInspectionChecklists();
    } else {
      try { localStorage.setItem("parcelcraft_inspections_v1", JSON.stringify(arr)); } catch (e) {}
    }
  }
}

function openInspectionChecklistModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("tools", "checklist");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("checklist-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderInspectionChecklistModal();
}

function closeInspectionChecklistModal() {
  if (typeof isModalDocked === "function" && isModalDocked("checklist-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("checklist-modal");
  if (modal) modal.style.display = "none";
}

function toggleInspectionStepUI(scenId, stepKey) {
  const id = `${scenId}::${stepKey}`;
  const map = getInspectionCheckedMap();
  const prev = map.get(id);
  const nextDone = !(prev && prev.done);
  map.set(id, {
    id,
    scenarioId: scenId,
    stepKey,
    done: nextDone,
    checkedAt: nextDone ? new Date().toISOString().slice(0, 10) : ""
  });
  persistInspectionChecklistMap(map);
  renderInspectionChecklistModal();
}

function renderInspectionChecklistModal() {
  const bar = document.getElementById("chk-summary-bar");
  const body = document.getElementById("chk-body");
  if (!bar || !body) return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) {
    bar.innerHTML = `<span class="gap-chip">Select a Proposed Scenario first</span>`;
    body.innerHTML = `<div class="equip-row"><div class="equip-prose">As-Built Baseline is locked. Select any proposed project scenario to generate its sequenced local building dept / IRC / NEC rough-in and final inspection checklist.</div></div>`;
    return;
  }
  const steps = buildScenarioInspectionChecklist(sc);
  const map = getInspectionCheckedMap();
  let doneCnt = 0;
  const byStage = new Map();
  steps.forEach(st => {
    const rec = map.get(`${sc.id}::${st.stepKey}`);
    const isDone = Boolean(rec && rec.done);
    if (isDone) doneCnt++;
    if (!byStage.has(st.stage)) byStage.set(st.stage, []);
    byStage.get(st.stage).push({ st, isDone, checkedAt: rec ? rec.checkedAt : "" });
  });

  bar.innerHTML = `
    <span style="font-weight:700;">${escHtml(sc.name)}</span>
    <span class="equip-badge ${doneCnt === steps.length && steps.length ? "ACTIVE" : "MAINTENANCE"}">${doneCnt} / ${steps.length} Signed Off</span>`;

  let html = "";
  for (const [stage, rows] of byStage.entries()) {
    html += `
      <div class="equip-row">
        <div style="font-weight:700; color:#38bdf8; margin-bottom:4px;">${escHtml(stage)}</div>
        ${rows.map(({ st, isDone, checkedAt }) => `
          <label style="display:flex; align-items:flex-start; gap:8px; padding:5px 0; border-bottom:1px solid var(--border); cursor:pointer; ${isDone ? "opacity:0.65;" : ""}">
            <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleInspectionStepUI('${escHtml(sc.id)}', '${escHtml(st.stepKey)}')" style="margin-top:3px;" />
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <strong>${escHtml(st.title)}</strong>
                <span class="gap-chip">${escHtml(st.codeRef)}${checkedAt ? ` · ✓ ${escHtml(checkedAt)}` : ""}</span>
              </div>
              <div class="equip-meta">${escHtml(st.detail)}</div>
            </div>
          </label>`).join("")}
      </div>`;
  }
  body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">Add elements to this scenario to populate trade inspection steps.</div></div>`;
}

function exportInspectionChecklistCsv() {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const steps = buildScenarioInspectionChecklist(sc);
  const map = getInspectionCheckedMap();
  const lines = [["Scenario", "Stage", "Code Ref", "Checklist Item", "Signed Off", "Date", "Details"].map(csvEsc).join(",")];
  steps.forEach(st => {
    const rec = map.get(`${sc.id}::${st.stepKey}`);
    lines.push([sc.name, st.stage, st.codeRef, st.title, (rec && rec.done) ? "YES" : "NO", (rec && rec.checkedAt) || "", st.detail].map(csvEsc).join(","));
  });
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_${slug}_Inspections.csv`, lines.join("\r\n"), "Checklists");
  const btn = document.getElementById("btn-chk-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Checklist CSV"; }, 1600);
  }
}

function openCostBookModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("shopping", "costbook");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("costbook-modal");
  if (!modal) return;
  const cb = getCostBookData();
  const lr = document.getElementById("cb-labor-rate");
  if (lr) lr.value = String(cb.diyHourlyRate || 0);
  modal.style.display = "flex";
  renderCostBookModal();
}

function closeCostBookModal() {
  if (typeof isModalDocked === "function" && isModalDocked("costbook-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("costbook-modal");
  if (modal) modal.style.display = "none";
}

function renderCostBookModal() {
  const body = document.getElementById("cb-body");
  if (!body) return;
  const q = String(document.getElementById("cb-search")?.value || "").trim().toLowerCase();
  const cb = getCostBookData();

  let html = "";
  BUILD_DISCIPLINES.forEach(d => {
    const tools = BUILD_TOOLS.filter(t => t.disc === d.id && Array.isArray(TOOL_SPECS[t.id]));
    const rows = [];
    tools.forEach(t => {
      TOOL_SPECS[t.id].forEach(spec => {
        const key = `${t.id}::${spec.id}`;
        const unitLbl = spec.unitCostLf !== undefined ? "$/LF" : (spec.unitCostSf !== undefined ? "$/SF" : "$/ea");
        const baseP = getSpecBaseUnitPrice(spec);
        const curOv = cb.overrides[key];
        const hay = `${d.label} ${t.label} ${spec.id}`.toLowerCase();
        if (q && !hay.includes(q)) return;
        rows.push({ key, toolLabel: t.label, specId: spec.id, unitLbl, baseP, curOv });
      });
    });
    if (!rows.length) return;
    html += `
      <div class="equip-row">
        <div style="font-weight:700; color:#38bdf8; margin-bottom:4px;">${d.icon} ${escHtml(d.label)}</div>
        <table class="cmp-table">
          <thead><tr><th>Tool</th><th>Material / Spec</th><th>Unit</th><th>Default</th><th>Custom Price Override</th></tr></thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${escHtml(r.toolLabel)}</td>
                <td><strong>${escHtml(r.specId)}</strong></td>
                <td>${escHtml(r.unitLbl)}</td>
                <td>\$${r.baseP.toFixed(2)}</td>
                <td><input type="number" step="0.05" min="0" class="build-input" style="width:110px; height:24px;" data-cb-key="${escHtml(r.key)}" value="${r.curOv > 0 ? r.curOv : ""}" placeholder="${r.baseP.toFixed(2)}" /></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  });
  body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">No matching materials found.</div></div>`;
}

function applyCostBookRefreshAndPersist(saved) {
  if (typeof window !== "undefined" && typeof window.__persistCostBook === "function") {
    window.__persistCostBook(saved);
  }
  syncScenarioAfterMutation(false);
  const rmModal = document.getElementById("roadmap-modal");
  if (rmModal && rmModal.style.display === "flex") renderRoadmapModal();
  const cmpModal = document.getElementById("scenario-compare-modal");
  if (cmpModal && cmpModal.style.display === "flex") renderScenarioCompareBody();
  const shModal = document.getElementById("shopping-modal");
  if (shModal && shModal.style.display === "flex") renderShoppingListModal();
}

function saveCostBookModalUI() {
  const rate = parseFloat(document.getElementById("cb-labor-rate")?.value || "0") || 0;
  const overrides = {};
  document.querySelectorAll("#cb-body input[data-cb-key]").forEach(inp => {
    const key = inp.getAttribute("data-cb-key");
    const val = parseFloat(inp.value);
    if (key && Number.isFinite(val) && val > 0) {
      overrides[key] = val;
    }
  });
  const saved = setCostBookData({ diyHourlyRate: rate, overrides }, true);
  applyCostBookRefreshAndPersist(saved);
  closeCostBookModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Price Book Updated", `${Object.keys(saved.overrides).length} custom rate(s) · \$${saved.diyHourlyRate}/hr labor`, { hideFileActions: true });
  }
}

function resetCostBookDefaultsUI() {
  const saved = setCostBookData({ diyHourlyRate: 0, overrides: {} }, true);
  const lr = document.getElementById("cb-labor-rate");
  if (lr) lr.value = "0";
  renderCostBookModal();
  applyCostBookRefreshAndPersist(saved);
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
// Global Command & Search Palette ('/' or Ctrl+K)
// ============================================================================
let cmdOpen = false, cmdResults = [], cmdIdx = 0;
function openSearchModal() {
  cmdOpen = true;
  document.getElementById("cmd-modal").style.display = "flex";
  const inp = document.getElementById("cmd-input");
  if (inp) { inp.value = ""; inp.focus(); }
  updateSearchResults("");
}
function closeSearchModal() { cmdOpen = false; document.getElementById("cmd-modal").style.display = "none"; }
function updateSearchResults(qRaw) {
  const q = qRaw.trim().toLowerCase(), list = [];
  if (!q || "mep wires wiring romex conduit switches outlets gfci breaker panel meter vents ducts hvac plumbing pex pvc thermostat smoke".includes(q) || q.includes("wire") || q.includes("mep") || q.includes("vent") || q.includes("switch") || q.includes("outlet") || q.includes("duct")) {
    list.push({ kind: "mepxray", title: "Action: Toggle MEP Wall & Ceiling X-Ray — Inspect All Wires, Switches, Vents & Pipes (U)", sub: "Ghosts drywall/ceilings/roofs to reveal all [PHOTO-VERIFIED] & [CODE-PREDICTED] 3D utilities" });
  }
  if (!q || "explode assembly screws fasteners hinges clips bolts gussets sheets purlins girts studs nfba irc bom".includes(q) || q.includes("explode") || q.includes("screw") || q.includes("hinge") || q.includes("panel")) {
    list.push({ kind: "explode", title: "Action: Explode Selected Structure — Click Individual Panels, Hinges, MEP & #10 Screws (X)", sub: "Separates 36\" 29-ga sheets, trusses, purlins, girts, hinges, MEP runs & #10 screws" });
  }
  if (!q || "nested object tree outliner assembly systems similar bom hide isolate cluster".includes(q) || q.includes("tree") || q.includes("bom")) {
    list.push({ kind: "tree", title: "Action: Open Nested BIM Object Tree Outliner — Assembly · Systems · Similar/BOM ([)", sub: "Browse, search, hide, isolate, or X-ray reveal all ~69,000 discrete 3D objects & fasteners" });
  }
  if (q && q.length >= 2) {
    const cat = ensurePropertyCatalog();
    const qToks = q.split(/\s+/).filter(Boolean);
    for (let i = 0, hits = 0; i < cat.partsList.length && hits < 9; i++) {
      const pm = cat.partsList[i];
      const hay = `${pm.name} ${pm.partId} ${pm.cat} ${PART_CAT_LABELS[pm.cat]||""} ${pm.code} ${pm.mat}`.toLowerCase();
      if (qToks.every(tk => hay.indexOf(tk) !== -1)) {
        hits++;
        list.push({ kind: "part", partId: pm.partId, title: `3D Object: ${pm.name}`, sub: `${pm.dims} · ${zoneLabelForParentId(pm.parentId)}` });
      }
    }
  }
  [
    { id: "topo", title: "GIS Overlay: USGS 3DEP 1m LiDAR Contours & Runoff", sub: "2-ft / 5-ft NAVD88 contours + stormwater gradient + 3D DEM" },
    { id: "soil", title: "GIS Overlay: USDA NRCS SSURGO Soil Survey", sub: "Soil classifications, drainage groups & bearing capacity" },
    { id: "legal", title: "GIS Overlay: Parcel Setbacks, Easements & ROW", sub: "Recorded setbacks, easements & exclusion buffers" },
    { id: "climate", title: "GIS Overlay: Wind, Design Snow Load & Solar PV", sub: "Prevailing wind vector, solstice sun arcs & roof PV potential" }
  ].forEach(ov => {
    if (q && (`${ov.id} ${ov.title} ${ov.sub} gis overlay lidar soil gas solar wind snow`.toLowerCase().includes(q))) {
      list.push({ kind: "gis", id: ov.id, title: ov.title, sub: ov.sub });
    }
  });
  ARCH_LEVELS.forEach(lv => {
    if (q && (`${lv.id} ${lv.short} ${lv.aia} ${lv.desc} attic elevation level datum`.toLowerCase().includes(q))) {
      list.push({ kind: "level", id: lv.id, title: `Datum Level: ${lv.aia}`, sub: lv.desc });
    }
  });
  if (typeof PHOTO_LENSES !== "undefined") {
    PHOTO_LENSES.forEach((pl, idx) => {
      if (!q || pl.title.toLowerCase().includes(q) || "photo lens camera".includes(q)) {
        list.push({ kind: "lens", idx, title: `Photo Lens: ${pl.title}`, sub: `Photoreal Eye-Level Camera · ${formatTod(pl.tod)}` });
      }
    });
  }
  if (typeof SCEN_STATE !== "undefined") {
    SCEN_STATE.scenarios.forEach(sc => {
      if (!q || `${sc.name} ${sc.desc} scenario build project`.toLowerCase().includes(q)) {
        list.push({ kind: "scenario", id: sc.id, title: `Scenario: ${sc.name}`, sub: sc.locked ? "Verified As-Built Baseline" : `${sc.elements.length} proposed · ${sc.demolishedIds.length} demo` });
      }
    });
    BUILD_DISCIPLINES.forEach(d => {
      if (!q || `${d.label} ${d.desc} build mode`.toLowerCase().includes(q)) {
        list.push({ kind: "buildmode", id: d.id, title: `Build Mode: ${d.icon} ${d.label}`, sub: d.desc });
      }
    });
  }
  Object.values(ITEMS).forEach(it => {
    const hay = `${it.id} ${it.name} ${it.group} ${it.elevations||""} ${it.materials} ${it.mep} ${(it.gapIds||[]).join(" ")} ${it.notes}`.toLowerCase();
    if (!q || hay.includes(q)) list.push({ kind: "item", id: it.id, title: it.name, sub: `${it.group} · ${it.elevations || it.confidence}` });
  });
  VIEW_PRESETS.forEach(vp => {
    if (q && `${vp.label} ${vp.group}`.toLowerCase().includes(q)) list.push({ kind: "preset", id: vp.id, title: `View: ${vp.label}`, sub: vp.group });
  });
  if (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) {
    window.__customBookmarks.forEach(bm => {
      if (!q || `${bm.label} bookmark saved view`.toLowerCase().includes(q)) {
        list.push({ kind: "bookmark", id: bm.id, title: `Saved View: ★ ${bm.label}`, sub: `${bm.createdAt || ""} · Level ${bm.archLevel || "FULL"}` });
      }
    });
  }
  cmdResults = list.slice(0, 14); cmdIdx = 0; renderSearchList();
}
function renderSearchList() {
  const box = document.getElementById("cmd-results");
  if (!cmdResults.length) { box.innerHTML = `<div style="padding:14px; opacity:0.65; text-align:center;">No matching items</div>`; return; }
  box.innerHTML = cmdResults.map((r, i) => `<div onclick="execSearchResult(${i})" class="cmd-row ${i === cmdIdx ? 'active' : ''}"><div style="font-weight:600;">${r.title}</div><div style="font-size:12px; opacity:0.75;">${r.sub}</div></div>`).join("");
}
function execSearchResult(idx) {
  const r = cmdResults[idx]; closeSearchModal();
  if (!r) return;
  if (r.kind === "tree") setLeftTab("explorer");
  else if (r.kind === "scenario") { if (state.leftTab !== "planner") setLeftTab("planner"); selectScenarioById(r.id, true); }
  else if (r.kind === "buildmode") { openBuildStudio(); setBuildDiscipline(r.id); }
  else if (r.kind === "mepxray") toggleMepXray();
  else if (r.kind === "explode") toggleExplodeQuick();
  else if (r.kind === "part") selectPartById(r.partId, true);
  else if (r.kind === "gis") setGisLens(r.id);
  else if (r.kind === "level") setArchLevel(r.id);
  else if (r.kind === "lens") activatePhotoLens(r.idx);
  else if (r.kind === "preset") applyPreset(r.id);
  else if (r.kind === "bookmark") applyCustomBookmarkById(r.id);
  else selectItem(r.id, true);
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
