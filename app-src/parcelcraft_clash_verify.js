// =========================================================================
// PARCELCRAFT v5.1.0 — CLASH DETECTION & VERIFICATION MODULE
// Extracted from parcelcraft_ux_controller.js for clean modular architecture.
// =========================================================================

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

