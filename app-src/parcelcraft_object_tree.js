// =========================================================================
// PARCELCRAFT v5.1.0 — OBJECT TREE OUTLINER MODULE
// Extracted from parcelcraft_ux_controller.js for clean modular architecture.
// =========================================================================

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
    label: "Electrical Panels & Wiring",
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
    label: "Potable Well, Hot/Cold Water & Site Hydraulics",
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
    label: "Fuel Gas Storage, Forced-Air HVAC & Exhaust Ventilation",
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
    label: "Sanitary DWV Stacks, Septic Drainfield & Storm Drainage",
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
    const visIcon = vis === 0
      ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    const isoCls = iso === 2 ? "ot-btn iso-on on" : (iso === 1 ? "ot-btn vis-part on" : "ot-btn");

    html.push(
      `<div class="${rowCls}" data-ridx="${i}" style="padding-left:${padLeft}px;">` +
        chevHtml +
        `<span class="${pipCls}" style="background:${nd.pipHex || "#38bdf8"};"></span>` +
        relHtml +
        `<span class="ot-lbl" title="${escHtml(nd.label)}">${escHtml(nd.label)}</span>` +
        qtyHtml +
        `<span class="ot-act">` +
          `<button type="button" class="${visCls}" data-act="vis" title="${vis === 0 ? "Show in 3D" : "Hide in 3D"}" aria-label="${vis === 0 ? "Show in 3D" : "Hide in 3D"}">${visIcon}</button>` +
          `<button type="button" class="${isoCls}" data-act="iso" title="${iso === 2 ? "Clear Isolate" : "Isolate in 3D X-Ray"}" aria-label="${iso === 2 ? "Clear isolate" : "Isolate in 3D view"}">◎</button>` +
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

