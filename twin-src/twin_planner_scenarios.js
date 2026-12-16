// ============================================================================
// PART 2B: DISCIPLINE BUILD MODES & FULL PROJECT SCENARIO MANAGER
//   Strict As-Built Isolation: Baseline stays 100% locked; all proposed
//   additions & demolitions live in versioned, persisted scenarios.
// ============================================================================

const AS_BUILT_SCENARIO_ID = "as-built";
const SCENARIO_STORAGE_KEY = "prp0011_scenarios_v1";

const BUILD_DISCIPLINES = [
  { id: "framing",    label: "Framing",    short: "Frame", hex: "#f59e0b", icon: "🪵", desc: "2×4 / 2×6 stud walls, openings, LVL beams, posts & joist decks" },
  { id: "electrical", label: "Electrical", short: "Elec",  hex: "#eab308", icon: "⚡", desc: "Panels, outlets, switches, GFCIs, LED fixtures, NM-B & EMT conduit" },
  { id: "plumbing",   label: "Plumbing",   short: "Plumb", hex: "#38bdf8", icon: "💧", desc: "PEX-B water lines, Sch 40 PVC DWV drains, LP gas runs & fixtures" },
  { id: "hvac",       label: "HVAC",       short: "HVAC",  hex: "#fb923c", icon: "🌡️", desc: "Furnaces, mini-splits, dehumidifiers, ducts, flues & registers" },
  { id: "envelope",   label: "Envelope",   short: "Env",   hex: "#a855f7", icon: "🏠", desc: "Rockwool, XPS foam, 20-mil vapor barriers, Type-X drywall & concrete" },
  { id: "site",       label: "Site/Civil", short: "Site",  hex: "#10b981", icon: "🌲", desc: "Fencing & gates, utility trenches & MDOT 21AA gravel pads" }
];

const TOOL_SPECS = {
  stud_wall: [
    { id: "2x4 @ 16\" O.C.", thkFt: 3.5 / 12, studDepth: 3.5 / 12, spacingIn: 16, lined: false, unitCostLf: 11.5, hex: "#deb068" },
    { id: "2x4 @ 16\" O.C. + Drywall", thkFt: 4.5 / 12, studDepth: 3.5 / 12, spacingIn: 16, lined: true, unitCostLf: 17.0, hex: "#e2e8f0" },
    { id: "2x6 @ 16\" O.C.", thkFt: 5.5 / 12, studDepth: 5.5 / 12, spacingIn: 16, lined: false, unitCostLf: 15.0, hex: "#d8a45a" },
    { id: "2x6 @ 16\" O.C. + R-19/Drywall", thkFt: 6.5 / 12, studDepth: 5.5 / 12, spacingIn: 16, lined: true, unitCostLf: 24.5, hex: "#e2e8f0" }
  ],
  opening: [
    { id: "36\"×80\" Interior Walk Door", wFt: 3.0, hFt: 6.67, kind: "door", unitCost: 295, hex: "#f8fafc" },
    { id: "10'×10' Shop Roll-Up Opening", wFt: 10.0, hFt: 10.0, kind: "door", unitCost: 1450, hex: "#cbd5e1" },
    { id: "36\"×48\" Egress / Vinyl Window", wFt: 3.0, hFt: 4.0, kind: "window", sillFt: 3.0, unitCost: 380, hex: "#93c5fd" }
  ],
  beam: [
    { id: "Double 2×10 SPF Girder", wFt: 3.0 / 12, hFt: 9.25 / 12, unitCostLf: 14.0, hex: "#cfa054" },
    { id: "1.75\"×11.875\" Double LVL", wFt: 3.5 / 12, hFt: 11.875 / 12, unitCostLf: 26.0, hex: "#b45309" },
    { id: "W8×18 Wide-Flange Steel Beam", wFt: 5.25 / 12, hFt: 8.14 / 12, unitCostLf: 48.0, hex: "#475569" }
  ],
  post: [
    { id: "6×6 PT Structural Post", wFt: 5.5 / 12, unitCost: 68, hex: "#b47b3a" },
    { id: "4×4 SPF Post", wFt: 3.5 / 12, unitCost: 34, hex: "#deb068" },
    { id: "3.5\" Concrete-Filled Lally Column", wFt: 4.0 / 12, unitCost: 115, hex: "#334155" }
  ],
  platform: [
    { id: "2×10 Joists @ 16\" + 3/4\" T&G OSB", jDepth: 9.25 / 12, spacingIn: 16, unitCostSf: 6.2, hex: "#d6a55c" },
    { id: "2×8 Joists @ 16\" + 5/4\" PT Decking", jDepth: 7.25 / 12, spacingIn: 16, unitCostSf: 7.8, hex: "#9a7b56" }
  ],
  panel: [
    { id: "200A Main Load Center", wFt: 1.25, hFt: 2.5, dFt: 0.35, unitCost: 1850, hex: "#475569" },
    { id: "100A Shop Sub-Panel", wFt: 1.15, hFt: 2.0, dFt: 0.32, unitCost: 920, hex: "#64748b" },
    { id: "60A Disconnect / Spa Box", wFt: 0.75, hFt: 1.1, dFt: 0.28, unitCost: 240, hex: "#94a3b8" }
  ],
  device: [
    { id: "20A WR-GFCI Quad Box", wFt: 0.42, hFt: 0.42, dFt: 0.22, unitCost: 65, hex: "#e2e8f0" },
    { id: "20A Duplex Receptacle", wFt: 0.26, hFt: 0.40, dFt: 0.18, unitCost: 32, hex: "#f8fafc" },
    { id: "240V 50A NEMA 14-50 (EV/Welder)", wFt: 0.40, hFt: 0.48, dFt: 0.25, unitCost: 135, hex: "#334155" },
    { id: "1-Gang / 3-Way Switch Box", wFt: 0.26, hFt: 0.40, dFt: 0.18, unitCost: 28, hex: "#fef08a" }
  ],
  light: [
    { id: "4'-0\" High-Output LED Strip", lenFt: 4.0, wFt: 0.45, hFt: 0.22, unitCost: 85, hex: "#f8fafc" },
    { id: "8'-0\" Shop High-Bay LED", lenFt: 8.0, wFt: 0.50, hFt: 0.25, unitCost: 145, hex: "#e0f2fe" },
    { id: "6\" IC Recessed LED Downlight", lenFt: 0.65, wFt: 0.65, hFt: 0.22, unitCost: 42, hex: "#fef9c3" },
    { id: "Exterior Twin LED Floodlight", lenFt: 0.85, wFt: 0.55, hFt: 0.45, unitCost: 95, hex: "#cbd5e1" }
  ],
  wire_run: [
    { id: "12/2 Yellow NM-B (20A)", radFt: 0.045, unitCostLf: 2.1, hex: "#facc15" },
    { id: "14/2 White NM-B (15A)", radFt: 0.040, unitCostLf: 1.6, hex: "#f8fafc" },
    { id: "6/3 SER 50A Feeder", radFt: 0.075, unitCostLf: 6.4, hex: "#1e293b" },
    { id: "3/4\" EMT Galvanized Conduit", radFt: 0.065, unitCostLf: 4.8, hex: "#94a3b8" },
    { id: "1-1/2\" Sch 80 PVC Trench Feeder", radFt: 0.105, unitCostLf: 7.5, hex: "#475569" }
  ],
  water_pipe: [
    { id: "3/4\" Blue PEX-B Cold Main", radFt: 0.055, unitCostLf: 2.4, hex: "#2563eb" },
    { id: "3/4\" Red PEX-B Hot Main", radFt: 0.055, unitCostLf: 2.4, hex: "#dc2626" },
    { id: "1/2\" PEX-B Fixture Branch", radFt: 0.042, unitCostLf: 1.6, hex: "#38bdf8" },
    { id: "3/4\" Type-L Copper Manifold", radFt: 0.055, unitCostLf: 7.2, hex: "#d97706" },
    { id: "1\" HDPE Yard Trench Water Line", radFt: 0.075, unitCostLf: 3.1, hex: "#0284c7" }
  ],
  dwv_pipe: [
    { id: "3\" White Sch 40 PVC Stack/Main", radFt: 0.145, unitCostLf: 6.8, hex: "#f8fafc" },
    { id: "2\" White Sch 40 PVC Drain", radFt: 0.100, unitCostLf: 4.2, hex: "#f1f5f9" },
    { id: "3/4\" PVC Condensate Drain", radFt: 0.055, unitCostLf: 1.8, hex: "#e2e8f0" },
    { id: "4\" Perforated French Drain", radFt: 0.185, unitCostLf: 4.5, hex: "#334155" }
  ],
  gas_pipe: [
    { id: "3/4\" Sch 40 Black-Iron LP Main", radFt: 0.060, unitCostLf: 5.5, hex: "#1e293b" },
    { id: "1/2\" Yellow CSST Coated Branch", radFt: 0.048, unitCostLf: 4.9, hex: "#facc15" },
    { id: "1\" Underground Yellow PE Gas", radFt: 0.078, unitCostLf: 5.2, hex: "#eab308" }
  ],
  plumb_fix: [
    { id: "Dual Whole-House Filter Rack", wFt: 2.2, hFt: 2.4, dFt: 0.9, unitCost: 480, hex: "#2563eb" },
    { id: "Tankless LP Water Heater (199k BTU)", wFt: 1.45, hFt: 2.4, dFt: 0.95, unitCost: 1650, hex: "#e2e8f0" },
    { id: "24\" Laundry Utility Scrub Sink", wFt: 2.0, hFt: 2.9, dFt: 1.8, unitCost: 420, hex: "#cbd5e1" },
    { id: "PEX-B Multi-Port Copper Manifold", wFt: 1.8, hFt: 1.5, dFt: 0.5, unitCost: 340, hex: "#d97706" },
    { id: "Frost-Free Yard Hydrant (6')", wFt: 0.45, hFt: 3.0, dFt: 0.45, unitCost: 260, hex: "#b91c1c" }
  ],
  hvac_unit: [
    { id: "90%+ LP Condensing Furnace / Unit", wFt: 1.85, hFt: 4.2, dFt: 2.35, unitCost: 3200, hex: "#64748b" },
    { id: "80k BTU Ceiling LP Shop Heater", wFt: 2.6, hFt: 1.6, dFt: 2.0, unitCost: 1450, hex: "#334155" },
    { id: "Wall-Mount Mini-Split Indoor Head", wFt: 3.1, hFt: 1.0, dFt: 0.85, unitCost: 1350, hex: "#f8fafc" },
    { id: "Crawlspace Dehumidifier (70-Pt)", wFt: 1.9, hFt: 1.45, dFt: 1.45, unitCost: 1480, hex: "#475569" },
    { id: "Garage Door UL-325 Belt Opener", wFt: 1.4, hFt: 0.65, dFt: 1.1, unitCost: 420, hex: "#94a3b8" }
  ],
  duct_run: [
    { id: "6\" Round 30-Ga Galv Supply", radFt: 0.25, unitCostLf: 5.5, hex: "#cbd5e1" },
    { id: "8\" UL 181 Insulated Flex Duct", radFt: 0.34, unitCostLf: 6.8, hex: "#94a3b8" },
    { id: "14\"×8\" Main Rectangular Trunk", radFt: 0.50, unitCostLf: 16.0, hex: "#94a3b8" },
    { id: "2\" Sch 40 PVC Direct-Vent Flue", radFt: 0.105, unitCostLf: 4.5, hex: "#f8fafc" }
  ],
  register: [
    { id: "4\"×10\" Floor / Wall Supply Register", wFt: 0.85, hFt: 0.35, dFt: 0.18, unitCost: 28, hex: "#f8fafc" },
    { id: "20\"×12\" Louvered Return Grille", wFt: 1.65, hFt: 1.0, dFt: 0.15, unitCost: 48, hex: "#e2e8f0" }
  ],
  insulation: [
    { id: "20-mil Encapsulation Liner", mode: "floor", thkFt: 0.08, unitCostSf: 1.85, hex: "#f8fafc" },
    { id: "2\" Closed-Cell Spray Foam", mode: "wall", thkFt: 2.0 / 12, unitCostSf: 3.2, hex: "#fde68a" },
    { id: "2\" Pink XPS Rigid Foam", mode: "wall", thkFt: 2.0 / 12, unitCostSf: 2.1, hex: "#f472b6" },
    { id: "3.5\" Rockwool R-15 Comfortbatt", mode: "wall", thkFt: 3.5 / 12, unitCostSf: 1.45, hex: "#9ca38f" },
    { id: "R-38 Blown Fiberglass Blanket", mode: "floor", thkFt: 1.0, unitCostSf: 1.65, hex: "#fbcfe8" }
  ],
  liner_wall: [
    { id: "5/8\" Type-X Fire Drywall", thkFt: 0.10, unitCostSf: 2.35, hex: "#e2e8f0" },
    { id: "29-Ga White Ribbed Steel Liner", thkFt: 0.08, unitCostSf: 2.85, hex: "#f8fafc" },
    { id: "1/2\" Drywall Painted Wall Liner", thkFt: 0.09, unitCostSf: 2.10, hex: "#f1f5f9" }
  ],
  concrete_slab: [
    { id: "4.0\" 4,000 PSI Concrete Slab", thkFt: 4.0 / 12, unitCostSf: 7.5, hex: "#cbd5e1" },
    { id: "6.0\" Reinforced Equipment Slab", thkFt: 6.0 / 12, unitCostSf: 10.2, hex: "#94a3b8" }
  ],
  fence_run: [
    { id: "4' Woven-Wire + PT Posts @ 8'", hFt: 4.0, unitCostLf: 10.5, hex: "#94a3b8" },
    { id: "6' Cedar Privacy Fence", hFt: 6.0, unitCostLf: 26.0, hex: "#c2864b" }
  ],
  trench: [
    { id: "36\" Deep Multi-Utility Trench", radFt: 0.35, unitCostLf: 14.0, hex: "#b45309" },
    { id: "48\" Buried Water/Power Corridor", radFt: 0.42, unitCostLf: 18.0, hex: "#0284c7" }
  ],
  gravel_pad: [
    { id: "6\" MDOT 21AA Gravel Pad", thkFt: 0.50, unitCostSf: 3.1, hex: "#9ca3af" }
  ]
};

const BUILD_TOOLS = [
  { id: "select",       disc: "common",     mode: "select",   label: "Select / Edit",  hint: "Click any proposed or existing 3D element to inspect or edit" },
  { id: "demo",         disc: "common",     mode: "demo",     label: "Demolish Item",  hint: "Click any existing As-Built 3D part to mark/unmark for demolition" },
  { id: "stud_wall",    disc: "framing",    mode: "line2",    label: "Stud Wall",      hint: "2 clicks: Start & End points -> emits 2×4/2×6 studs, plates & optional liner" },
  { id: "opening",      disc: "framing",    mode: "point1",   label: "Door / Window",  hint: "1 click: Places framed door/window opening at snapped workplane" },
  { id: "beam",         disc: "framing",    mode: "line2",    label: "Beam / Girder",  hint: "2 clicks: Spans LVL, 2×10 girder, or W8×18 steel beam" },
  { id: "post",         disc: "framing",    mode: "point1",   label: "Column / Post",  hint: "1 click: Places vertical structural post or Lally column" },
  { id: "platform",     disc: "framing",    mode: "rect2",    label: "Joist Deck",     hint: "2 opposite corners: Generates rim joists, 16\" O.C. joists & subfloor" },
  { id: "panel",        disc: "electrical", mode: "point1",   label: "Breaker Panel",  hint: "1 click: Places 200A/100A/60A electrical panel" },
  { id: "device",       disc: "electrical", mode: "point1",   label: "Outlet / Switch",hint: "1 click: Places 20A GFCI, duplex, 240V 50A, or switch box" },
  { id: "light",        disc: "electrical", mode: "point1",   label: "Light Fixture",  hint: "1 click: Places LED strip, high-bay, recessed, or floodlight" },
  { id: "wire_run",     disc: "electrical", mode: "poly",     label: "Wire / Conduit", hint: "Multi-click polyline run -> Enter / Dbl-Click / Finish Run to commit" },
  { id: "water_pipe",   disc: "plumbing",   mode: "poly",     label: "Water PEX/Cu",   hint: "Multi-click polyline run -> Enter / Dbl-Click / Finish Run to commit" },
  { id: "dwv_pipe",     disc: "plumbing",   mode: "poly",     label: "PVC DWV Drain",  hint: "Multi-click polyline run -> Enter / Dbl-Click / Finish Run to commit" },
  { id: "gas_pipe",     disc: "plumbing",   mode: "poly",     label: "LP Gas Line",    hint: "Multi-click polyline run -> Enter / Dbl-Click / Finish Run to commit" },
  { id: "plumb_fix",    disc: "plumbing",   mode: "point1",   label: "Fixture / WH",   hint: "1 click: Places filter rack, tankless WH, sink, manifold, or hydrant" },
  { id: "hvac_unit",    disc: "hvac",       mode: "point1",   label: "HVAC / Unit",    hint: "1 click: Places furnace, unit heater, mini-split, dehumidifier, or GDO" },
  { id: "duct_run",     disc: "hvac",       mode: "poly",     label: "Duct / Flue",    hint: "Multi-click polyline duct or PVC vent -> Enter / Dbl-Click to commit" },
  { id: "register",     disc: "hvac",       mode: "point1",   label: "Register / Vent",hint: "1 click: Places supply register or louvered return grille" },
  { id: "insulation",   disc: "envelope",   mode: "lineOrRect", label: "Insul / Vapor", hint: "2 clicks: Wall foam/batts or horizontal 20-mil floor barrier" },
  { id: "liner_wall",   disc: "envelope",   mode: "line2",    label: "Wall Liner",     hint: "2 clicks: Adds 5/8\" Type-X drywall or 29-ga white steel liner" },
  { id: "concrete_slab",disc: "envelope",   mode: "rect2",    label: "Concrete Slab",  hint: "2 opposite corners: Pours 4\" or 6\" reinforced concrete slab" },
  { id: "fence_run",    disc: "site",       mode: "line2",    label: "Fence Run",      hint: "2 clicks: Woven-wire or privacy fence with posts @ 8'-0\" O.C." },
  { id: "trench",       disc: "site",       mode: "poly",     label: "Utility Trench", hint: "Multi-click site trench corridor -> Enter / Dbl-Click to commit" },
  { id: "gravel_pad",   disc: "site",       mode: "rect2",    label: "Gravel Pad",     hint: "2 opposite corners: Compacts 6\" MDOT 21AA gravel pad" }
];

const SCEN_STATE = {
  scenarios: [],
  activeId: AS_BUILT_SCENARIO_ID,
  viewMode: "proposed",    // "as-built" | "proposed" | "diff"
  phaseFilter: "ALL",      // "ALL" | "Phase 1" | "Phase 2" | "Phase 3"
  activeTab: "scenarios",  // "scenarios" | "build"
  buildMode: "framing",
  activeTool: "select",
  snapFt: 0.5,
  orthoLock: true,
  autoXrayBuild: true,
  workZ: 0.67,
  heightFt: 8.0,
  rotDeg: 0,
  phaseTag: "Phase 1",
  draftPts: [],
  hoverWorldPt: null,
  selectedElementId: null,
  toolParams: {},
  undoStack: [],
  redoStack: [],
  version: 0
};

const COSTBOOK_STORAGE_KEY = "prp0011_costbook_v1";

function getCostBookRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function normalizeCostBook(raw) {
  const rateNum = Number(raw && raw.diyHourlyRate);
  const diyHourlyRate = Number.isFinite(rateNum) && rateNum >= 0 ? Math.min(500, rateNum) : 0;
  const overrides = {};
  if (raw && raw.overrides && typeof raw.overrides === "object") {
    for (const [k, v] of Object.entries(raw.overrides)) {
      const key = String(k || "").trim();
      const num = Number(v);
      if (key && Number.isFinite(num) && num > 0) {
        overrides[key] = Math.min(100000, num);
      }
    }
  }
  return { diyHourlyRate, overrides };
}

function getCostBookData() {
  const root = getCostBookRoot();
  if (!root.__costBook) {
    let parsed = null;
    try {
      if (typeof localStorage !== "undefined") {
        parsed = JSON.parse(localStorage.getItem(COSTBOOK_STORAGE_KEY) || "null");
      }
    } catch (e) {}
    root.__costBook = normalizeCostBook(parsed || {});
  }
  return root.__costBook;
}

function setCostBookData(nextData, persistLocal = true) {
  const clean = normalizeCostBook(nextData || {});
  getCostBookRoot().__costBook = clean;
  if (persistLocal) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(COSTBOOK_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (e) {}
  }
  return clean;
}

function getCostBookLaborRate() {
  return Number(getCostBookData().diyHourlyRate || 0);
}

function getSpecBaseUnitPrice(spec) {
  if (!spec) return 0;
  if (spec.unitCostLf !== undefined) return Number(spec.unitCostLf) || 0;
  if (spec.unitCostSf !== undefined) return Number(spec.unitCostSf) || 0;
  if (spec.unitCost !== undefined) return Number(spec.unitCost) || 0;
  return 0;
}

function getEffectiveSpecCost(toolId, spec) {
  const cb = getCostBookData();
  if (spec && toolId) {
    const ov = cb.overrides[`${toolId}::${spec.id}`];
    if (ov > 0) return ov;
  }
  return getSpecBaseUnitPrice(spec);
}

function getToolSpec(toolId, specName) {
  const arr = TOOL_SPECS[toolId];
  if (!arr || !arr.length) return null;
  if (specName) {
    const hit = arr.find(s => s.id === specName);
    if (hit) return hit;
  }
  const chosen = SCEN_STATE.toolParams[toolId];
  if (chosen) {
    const hit = arr.find(s => s.id === chosen);
    if (hit) return hit;
  }
  return arr[0];
}

function getBuildDiscInfo(discId) {
  return BUILD_DISCIPLINES.find(d => d.id === discId) || BUILD_DISCIPLINES[0];
}

function getBuildToolInfo(toolId) {
  return BUILD_TOOLS.find(t => t.id === toolId) || BUILD_TOOLS[0];
}

function b6WorldPt(lu, lv) {
  const rad = -4.5 * Math.PI / 180.0;
  const co = Math.cos(rad), si = Math.sin(rad);
  return [247.2 - lu * co + lv * si, 870.0 + lu * si + lv * co];
}

function makeStarterElement(id, disc, tool, name, spec, phase, pts, opts = {}) {
  return Object.assign({
    id, disc, tool, name, spec, phase,
    pts,
    z0: opts.z0 !== undefined ? opts.z0 : 0.67,
    z1: opts.z1 !== undefined ? opts.z1 : 8.67,
    rotDeg: opts.rotDeg !== undefined ? opts.rotDeg : -3.8,
    notes: opts.notes || ""
  }, opts);
}

function createDefaultScenarios() {
  const pH = (w, n) => houseWN(w, n);
  const hDeg = -3.8;
  const b6Deg = -4.5;

  const sAsBuilt = {
    id: AS_BUILT_SCENARIO_ID,
    name: "As-Built Baseline (Locked)",
    locked: true,
    targetId: "STR-01",
    desc: "Verified 2026-12-14 physical condition of 7214 S M-66 Hwy. Read-only ground truth.",
    focus: { w: 225, n: 695, z: 4, dist: 430 },
    demolishedIds: [],
    elements: []
  };

  const sGar = {
    id: "PRJ-2026-06",
    name: "PRJ-2026-06: Garage Finish & Safety",
    locked: false,
    targetId: "RM-GARAGE",
    desc: "Replace pre-1993 West Genie opener w/ UL-325 operator, line exposed garage stud walls w/ 5/8\" Type-X drywall, add 240V 50A shop/EV outlet + LED strips.",
    focus: { w: 224, n: 608, z: 4.5, dist: 52 },
    demolishedIds: ["RM-GARAGE::GDO-WEST"],
    elements: [
      makeStarterElement("EL-GAR-1", "hvac", "hvac_unit", "West Bay UL-325 Replacement Belt-Drive Opener", "Garage Door UL-325 Belt Opener", "Phase 1", [pH(259.1, 553.9)], { z0: 7.7, z1: 8.4, rotDeg: hDeg, notes: "Replaces pre-1993 Genie opener + adds IR photo-eyes." }),
      makeStarterElement("EL-GAR-2", "envelope", "liner_wall", "West Garage Wall 5/8\" Type-X Drywall Liner", "5/8\" Type-X Fire Drywall", "Phase 1", [pH(263.8, 545.2), pH(263.8, 566.6)], { z0: 1.35, z1: 9.0, rotDeg: hDeg, notes: "Covers exposed R-15 Rockwool batts over perlite-filled 2-course CMU curb." }),
      makeStarterElement("EL-GAR-3", "envelope", "liner_wall", "North Garage Wall 5/8\" Type-X Drywall Liner", "5/8\" Type-X Fire Drywall", "Phase 1", [pH(263.8, 566.6), pH(243.5, 566.6)], { z0: 1.35, z1: 9.0, rotDeg: hDeg, notes: "Continuous fire-rated finish across North garage wall." }),
      makeStarterElement("EL-GAR-4", "electrical", "device", "Garage East Wall 240V 50A NEMA 14-50 Shop / EV Drop", "240V 50A NEMA 14-50 (EV/Welder)", "Phase 2", [pH(243.4, 552.0)], { z0: 4.0, z1: 4.5, rotDeg: hDeg + 90, notes: "Flush heavy-duty 50A receptacle on Square D QO Ckts 22/24." }),
      makeStarterElement("EL-GAR-5", "electrical", "wire_run", "6/3 SER 50A Feeder (PNL-STR01-GAR -> Shop EV Outlet)", "6/3 SER 50A Feeder", "Phase 2", [[...pH(243.6, 560.5), 4.8], [...pH(243.6, 560.5), 8.8], [...pH(243.4, 552.0), 8.8], [...pH(243.4, 552.0), 4.2]], { z0: 4.2, z1: 8.8, rotDeg: hDeg }),
      makeStarterElement("EL-GAR-6", "electrical", "light", "Garage Dual 4'-0\" High-Output LED Shop Fixtures", "4'-0\" High-Output LED Strip", "Phase 2", [pH(258.5, 559.0)], { z0: 8.9, z1: 9.15, rotDeg: hDeg + 90 }),
      makeStarterElement("EL-GAR-7", "electrical", "light", "Garage East Bay 4'-0\" High-Output LED Shop Fixture", "4'-0\" High-Output LED Strip", "Phase 2", [pH(248.5, 559.0)], { z0: 8.9, z1: 9.15, rotDeg: hDeg + 90 })
    ]
  };

  const sMech = {
    id: "PRJ-2026-19",
    name: "PRJ-2026-19: FPE Main Panel & B1 Reorg",
    locked: false,
    targetId: "RM-LL-MECH",
    desc: "Decommission & remove 1960 FPE Stab-Lok panel and retired wood furnace; install 200A Square D QO Copper-Bus Main Panel, PEX-B copper transition manifold & framed utility alcove.",
    focus: { w: 175, n: 612, z: -2.0, dist: 50 },
    demolishedIds: ["RM-LL-MECH::PNL-MAIN", "RM-LL-MECH::FURN-1"],
    elements: [
      makeStarterElement("EL-B1-1", "electrical", "panel", "New 200A Square D QO Copper-Bus Main Panel", "200A Main Load Center", "Phase 1", [pH(212.2, 556.0)], { z0: -4.4, z1: -1.9, rotDeg: hDeg + 90, notes: "Directly replaces hazardous FPE Stab-Lok NC24 main panel." }),
      makeStarterElement("EL-B1-2", "plumbing", "plumb_fix", "B1 Storage 1/2 PEX-B Copper Distribution Manifold", "PEX-B Multi-Port Copper Manifold", "Phase 1", [pH(205.5, 565.5)], { z0: -4.2, z1: -2.7, rotDeg: hDeg + 90 }),
      makeStarterElement("EL-B1-3", "plumbing", "water_pipe", "3/4\" Blue PEX-B Trunk Upgrade (Storage 2 -> B1 Manifold)", "3/4\" Blue PEX-B Cold Main", "Phase 1", [[...pH(211.0, 574.0), -1.6], [...pH(205.5, 574.0), -1.6], [...pH(205.5, 565.5), -2.8]], { z0: -2.8, z1: -1.6 }),
      makeStarterElement("EL-B1-4", "framing", "stud_wall", "Storage 1 Mechanical Corridor 2×4 Divider Wall", "2x4 @ 16\" O.C.", "Phase 2", [pH(204.2, 550.2), pH(212.0, 550.2)], { z0: -8.0, z1: -0.9, rotDeg: hDeg }),
      makeStarterElement("EL-B1-5", "electrical", "light", "Storage 1 & Mech Corridor 4'-0\" LED Service Strip", "4'-0\" High-Output LED Strip", "Phase 1", [pH(208.0, 556.5)], { z0: -1.15, z1: -0.95, rotDeg: hDeg + 90 })
    ]
  };

  const sCrawl = {
    id: "PRJ-2026-18",
    name: "PRJ-2026-18: Crawlspace Encapsulation",
    locked: false,
    targetId: "RM-KITCHEN",
    desc: "Line bare dry sand floor in 1990 West-Addition crawlspace w/ 20-mil reinforced vapor barrier, closed-cell spray-foam rim joists & 70-pt dehumidifier.",
    focus: { w: 196, n: 612, z: -1.8, dist: 48 },
    demolishedIds: [],
    elements: [
      makeStarterElement("EL-CRW-1", "envelope", "insulation", "20-mil Reinforced Sand-Floor Encapsulation Liner", "20-mil Encapsulation Liner", "Phase 1", [pH(240.0, 545.2), pH(221.5, 565.0)], { z0: -3.52, z1: -3.44, rotDeg: hDeg, notes: "Taped seams over dry sand floor, wrapped 6\" up 1\" pink XPS perimeter." }),
      makeStarterElement("EL-CRW-2", "envelope", "insulation", "North Crawlspace Rim-Joist 2\" Closed-Cell Spray Foam", "2\" Closed-Cell Spray Foam", "Phase 1", [pH(240.2, 565.1), pH(221.3, 565.1)], { z0: -1.8, z1: -0.7, rotDeg: hDeg }),
      makeStarterElement("EL-CRW-3", "hvac", "hvac_unit", "Crawlspace Commercial 70-Pint Dehumidifier (Next to Amana #2)", "Crawlspace Dehumidifier (70-Pt)", "Phase 1", [pH(225.2, 554.0)], { z0: -3.45, z1: -2.0, rotDeg: hDeg }),
      makeStarterElement("EL-CRW-4", "plumbing", "dwv_pipe", "Dehumidifier 3/4\" PVC Condensate Line to Basement Sump", "3/4\" PVC Condensate Drain", "Phase 1", [[...pH(225.2, 554.0), -3.2], [...pH(214.0, 554.0), -3.4], [...pH(210.8, 564.8), -6.5]], { z0: -6.5, z1: -3.2 })
    ]
  };

  const sWell = {
    id: "PRJ-2026-09",
    name: "PRJ-2026-09: NW Well Vault Filter Hub",
    locked: false,
    targetId: "RM-LL-MECH",
    desc: "Remove disconnected 1960 shallow piston pump from Vault NW corner; install twin 20\" sediment/carbon filter rack, PEX-B bypass & 2\" XPS vault hatch liner.",
    focus: { w: 180, n: 645, z: -2.0, dist: 34 },
    demolishedIds: ["RM-LL-MECH::RETIRED-JET-PUMP"],
    elements: [
      makeStarterElement("EL-WL-1", "plumbing", "plumb_fix", "Twin 20\" Big-Blue Sediment + Carbon Filter Rack (Vault NW)", "Dual Whole-House Filter Rack", "Phase 1", [pH(211.6, 594.5)], { z0: -6.2, z1: -3.8, rotDeg: hDeg }),
      makeStarterElement("EL-WL-2", "plumbing", "water_pipe", "1\" Blue PEX-B Filter Bypass & Pressure Gauge Loop", "3/4\" Blue PEX-B Cold Main", "Phase 1", [[...pH(209.6, 592.6), -4.6], [...pH(211.6, 594.5), -4.6], [...pH(212.2, 592.3), -5.0]], { z0: -5.0, z1: -4.6 }),
      makeStarterElement("EL-WL-3", "envelope", "insulation", "SW Crouch-Door 2\" Pink XPS Removable Insul Panel", "2\" Pink XPS Rigid Foam", "Phase 1", [pH(212.4, 591.0), pH(212.4, 593.4)], { z0: -6.8, z1: -2.2, rotDeg: hDeg }),
      makeStarterElement("EL-WL-4", "electrical", "light", "Vault Ceiling Vapor-Tight 4' LED Task Light", "4'-0\" High-Output LED Strip", "Phase 1", [pH(210.5, 593.2)], { z0: -2.25, z1: -2.05, rotDeg: hDeg })
    ]
  };

  const sShop = {
    id: "PRJ-2026-15",
    name: "PRJ-2026-15: Bldg 6 Heated Shop Bay",
    locked: false,
    targetId: "STR-07",
    desc: "Upgrade Building 6 West bay with 200A sub-panel, 2×6 insulated partition wall + 10'×10' drive-through door opening, 80k BTU LP unit heater, 240V 50A drop & 8' high-bay LEDs.",
    focus: { w: 272, n: 870, z: 8.0, dist: 118 },
    demolishedIds: [],
    elements: [
      makeStarterElement("EL-SHP-1", "electrical", "panel", "Building 6 West Wall 200A Shop Sub-Panel", "200A Main Load Center", "Phase 1", [b6WorldPt(-71.0, 12.0)], { z0: 4.5, z1: 7.0, rotDeg: b6Deg + 90 }),
      makeStarterElement("EL-SHP-2", "framing", "stud_wall", "West Heated Shop Bay 2×6 Insulated Partition Wall", "2x6 @ 16\" O.C. + R-19/Drywall", "Phase 1", [b6WorldPt(-24.0, -22.5), b6WorldPt(-24.0, 22.5)], { z0: 0.35, z1: 13.0, rotDeg: b6Deg, notes: "Divides 52'x48' West Heated Shop from 101'x48' Cold RV Storage Bay." }),
      makeStarterElement("EL-SHP-3", "framing", "opening", "Partition 10'×10' Drive-Through Overhead Door Opening", "10'×10' Shop Roll-Up Opening", "Phase 1", [b6WorldPt(-24.0, 0.0)], { z0: 0.35, z1: 10.35, rotDeg: b6Deg + 90 }),
      makeStarterElement("EL-SHP-4", "electrical", "device", "South Shop Bench 240V 50A Welder Outlet", "240V 50A NEMA 14-50 (EV/Welder)", "Phase 2", [b6WorldPt(-48.0, -22.8)], { z0: 4.2, z1: 4.7, rotDeg: b6Deg }),
      makeStarterElement("EL-SHP-5", "electrical", "wire_run", "3/4\" EMT Conduit Welder & Bench Feed", "3/4\" EMT Galvanized Conduit", "Phase 2", [[...b6WorldPt(-71.0, 12.0), 7.0], [...b6WorldPt(-71.0, -22.8), 11.5], [...b6WorldPt(-48.0, -22.8), 11.5], [...b6WorldPt(-48.0, -22.8), 4.4]], { z0: 4.4, z1: 11.5 }),
      makeStarterElement("EL-SHP-6", "hvac", "hvac_unit", "West Shop 80,000 BTU Ceiling-Hung LP Unit Heater", "80k BTU Ceiling LP Shop Heater", "Phase 2", [b6WorldPt(-62.0, -14.0)], { z0: 10.5, z1: 12.1, rotDeg: b6Deg }),
      makeStarterElement("EL-SHP-7", "electrical", "light", "Heated Bay 8'-0\" High-Bay LED Strip #1 (West)", "8'-0\" Shop High-Bay LED", "Phase 1", [b6WorldPt(-56.0, 0.0)], { z0: 12.7, z1: 12.95, rotDeg: b6Deg }),
      makeStarterElement("EL-SHP-8", "electrical", "light", "Heated Bay 8'-0\" High-Bay LED Strip #2 (East)", "8'-0\" Shop High-Bay LED", "Phase 1", [b6WorldPt(-38.0, 0.0)], { z0: 12.7, z1: 12.95, rotDeg: b6Deg })
    ]
  };

  return [sAsBuilt, sGar, sMech, sCrawl, sWell, sShop];
}

function getActiveScenario() {
  return SCEN_STATE.scenarios.find(s => s.id === SCEN_STATE.activeId) || SCEN_STATE.scenarios[0] || null;
}

function getScenarioById(id) {
  return SCEN_STATE.scenarios.find(s => s.id === id) || null;
}

function isBaselineScenarioActive() {
  const sc = getActiveScenario();
  return !sc || sc.locked || sc.id === AS_BUILT_SCENARIO_ID;
}

function saveScenariosToStorage() {
  try {
    if (typeof localStorage === "undefined") return;
    const payload = {
      activeId: SCEN_STATE.activeId,
      viewMode: SCEN_STATE.viewMode,
      phaseFilter: SCEN_STATE.phaseFilter,
      customScenarios: SCEN_STATE.scenarios.filter(s => !s.locked)
    };
    localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function loadScenariosFromStorage() {
  const defaults = createDefaultScenarios();
  try {
    if (typeof localStorage === "undefined") {
      SCEN_STATE.scenarios = defaults;
      SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
      return;
    }
    const raw = localStorage.getItem(SCENARIO_STORAGE_KEY);
    if (!raw) {
      SCEN_STATE.scenarios = defaults;
      SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
      return;
    }
    const parsed = JSON.parse(raw);
    const asBuilt = defaults[0];
    const customList = Array.isArray(parsed.customScenarios) && parsed.customScenarios.length
      ? parsed.customScenarios.map(s => Object.assign({}, s, { locked: false }))
      : defaults.slice(1);
    SCEN_STATE.scenarios = [asBuilt, ...customList];
    const wantId = parsed.activeId || AS_BUILT_SCENARIO_ID;
    SCEN_STATE.activeId = SCEN_STATE.scenarios.some(s => s.id === wantId) ? wantId : AS_BUILT_SCENARIO_ID;
    if (parsed.viewMode === "as-built" || parsed.viewMode === "proposed" || parsed.viewMode === "diff") {
      SCEN_STATE.viewMode = parsed.viewMode;
    }
    if (parsed.phaseFilter) SCEN_STATE.phaseFilter = parsed.phaseFilter;
  } catch (e) {
    SCEN_STATE.scenarios = defaults;
    SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
  }
}

function pushScenarioUndo() {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  SCEN_STATE.undoStack.push({
    scenId: sc.id,
    elements: JSON.parse(JSON.stringify(sc.elements)),
    demolishedIds: [...sc.demolishedIds]
  });
  if (SCEN_STATE.undoStack.length > 40) SCEN_STATE.undoStack.shift();
  SCEN_STATE.redoStack = [];
}

function undoScenarioEdit() {
  if (!SCEN_STATE.undoStack.length) return false;
  const snap = SCEN_STATE.undoStack.pop();
  const sc = getScenarioById(snap.scenId);
  if (!sc || sc.locked) return false;
  SCEN_STATE.redoStack.push({
    scenId: sc.id,
    elements: JSON.parse(JSON.stringify(sc.elements)),
    demolishedIds: [...sc.demolishedIds]
  });
  sc.elements = snap.elements;
  sc.demolishedIds = snap.demolishedIds;
  SCEN_STATE.version++;
  saveScenariosToStorage();
  if (typeof syncScenarioAfterMutation === "function") syncScenarioAfterMutation();
  return true;
}

function redoScenarioEdit() {
  if (!SCEN_STATE.redoStack.length) return false;
  const snap = SCEN_STATE.redoStack.pop();
  const sc = getScenarioById(snap.scenId);
  if (!sc || sc.locked) return false;
  SCEN_STATE.undoStack.push({
    scenId: sc.id,
    elements: JSON.parse(JSON.stringify(sc.elements)),
    demolishedIds: [...sc.demolishedIds]
  });
  sc.elements = snap.elements;
  sc.demolishedIds = snap.demolishedIds;
  SCEN_STATE.version++;
  saveScenariosToStorage();
  if (typeof syncScenarioAfterMutation === "function") syncScenarioAfterMutation();
  return true;
}

let _scenUidCounter = 0;
function nextScenarioUid(prefix) {
  _scenUidCounter = (_scenUidCounter + 1) % 1679616;
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${_scenUidCounter.toString(36).toUpperCase()}`;
}

function createScenario(name, opts = {}) {
  const nName = String(name || "").trim() || `Project Scenario ${SCEN_STATE.scenarios.length}`;
  const id = nextScenarioUid("SCEN");
  const newScen = {
    id,
    name: nName,
    locked: false,
    targetId: opts.targetId || (typeof state !== "undefined" && state.selectedId) || "STR-01",
    desc: opts.desc || "Custom homeowner planning scenario created on 7214 S M-66 Hwy twin.",
    focus: opts.focus || (typeof state !== "undefined" ? { w: -state.target.x, n: state.target.y, z: state.target.z, dist: Math.min(180, Math.max(36, state.dist)) } : { w: 225, n: 695, z: 4, dist: 140 }),
    demolishedIds: Array.isArray(opts.demolishedIds) ? [...opts.demolishedIds] : [],
    elements: Array.isArray(opts.elements) ? JSON.parse(JSON.stringify(opts.elements)) : []
  };
  SCEN_STATE.scenarios.push(newScen);
  SCEN_STATE.activeId = id;
  SCEN_STATE.viewMode = "proposed";
  SCEN_STATE.version++;
  saveScenariosToStorage();
  return newScen;
}

function duplicateScenario(srcId) {
  const src = getScenarioById(srcId || SCEN_STATE.activeId);
  if (!src) return null;
  return createScenario(`${src.name.replace(/\s*\(Locked\)$/i, "")} (Copy)`, {
    targetId: src.targetId,
    desc: src.desc,
    focus: src.focus ? Object.assign({}, src.focus) : undefined,
    demolishedIds: src.demolishedIds,
    elements: src.elements
  });
}

function renameScenario(id, newName) {
  const sc = getScenarioById(id);
  const clean = String(newName || "").trim();
  if (!sc || sc.locked || !clean) return false;
  sc.name = clean;
  SCEN_STATE.version++;
  saveScenariosToStorage();
  return true;
}

function deleteScenario(id) {
  const idx = SCEN_STATE.scenarios.findIndex(s => s.id === id);
  if (idx <= 0 || SCEN_STATE.scenarios[idx].locked) return false;
  SCEN_STATE.scenarios.splice(idx, 1);
  if (SCEN_STATE.activeId === id) {
    SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
    SCEN_STATE.selectedElementId = null;
    SCEN_STATE.draftPts = [];
  }
  SCEN_STATE.version++;
  saveScenariosToStorage();
  return true;
}

function mergeScenarios(targetId, sourceId) {
  const dst = getScenarioById(targetId);
  const src = getScenarioById(sourceId);
  if (!dst || !src || dst.locked || dst.id === src.id) return false;
  pushScenarioUndo();
  const demoSet = new Set(dst.demolishedIds || []);
  (src.demolishedIds || []).forEach(d => demoSet.add(d));
  dst.demolishedIds = Array.from(demoSet);
  const existingIds = new Set(dst.elements.map(e => e.id));
  (src.elements || []).forEach(el => {
    const clone = JSON.parse(JSON.stringify(el));
    if (existingIds.has(clone.id)) clone.id = `${clone.id}-${Date.now().toString(36).slice(-4)}`;
    existingIds.add(clone.id);
    dst.elements.push(clone);
  });
  SCEN_STATE.version++;
  saveScenariosToStorage();
  return true;
}

// ============================================================================
// Parametric Takeoff & Cost Estimator
// ============================================================================
function elementPolylineLength(pts) {
  if (!pts || pts.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    total += Math.hypot((b[0] - a[0]), (b[1] - a[1]), ((b[2] !== undefined ? b[2] : 0) - (a[2] !== undefined ? a[2] : 0)));
  }
  return total;
}

function computeElementTakeoff(el) {
  if (!el) return { qty: 0, unit: "ea", matCost: 0, laborHrs: 0, summary: "", studs: 0, plateLf: 0, drySheets: 0, concreteCy: 0, pipeWireLf: 0 };
  const spec = getToolSpec(el.tool, el.spec);
  const pts = el.pts || [];
  const h = Math.max(0.25, Math.abs((el.z1 !== undefined ? el.z1 : 8.67) - (el.z0 !== undefined ? el.z0 : 0.67)));
  let len = 0, area = 0, qty = 1, unit = "ea", matCost = 0, laborHrs = 1.5;
  let studs = 0, plateLf = 0, drySheets = 0, concreteCy = 0, pipeWireLf = 0;

  if (el.tool === "stud_wall" && pts.length >= 2) {
    len = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    const spFt = ((spec && spec.spacingIn) ? spec.spacingIn : 16) / 12.0;
    studs = Math.max(2, Math.ceil(len / spFt) + 3);
    plateLf = len * 3.0;
    drySheets = (spec && spec.lined) ? Math.ceil((len * h * 2.0) / 32.0) : 0;
    qty = Number(len.toFixed(1));
    unit = "LF";
    matCost = el.unitCostOverride > 0 ? (el.unitCostOverride * len) : (len * (getEffectiveSpecCost(el.tool, spec) || 12));
    laborHrs = Math.max(1.0, len * (drySheets > 0 ? 0.55 : 0.30));
    return { qty, unit, matCost: Math.round(matCost), laborHrs: Number(laborHrs.toFixed(1)), studs, plateLf: Number(plateLf.toFixed(1)), drySheets, concreteCy: 0, pipeWireLf: 0,
      summary: `${len.toFixed(1)}' LF · ${studs} studs · ${plateLf.toFixed(0)}' plates${drySheets ? ` · ${drySheets} drywall sheets` : ""}` };
  }

  if (el.tool === "liner_wall" && pts.length >= 2) {
    len = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    area = len * h;
    drySheets = Math.ceil(area / 32.0);
    qty = Math.round(area);
    unit = "SF";
    matCost = el.unitCostOverride > 0 ? (el.unitCostOverride * area) : (area * (getEffectiveSpecCost(el.tool, spec) || 2.35));
    laborHrs = Math.max(1.0, area * 0.045);
    return { qty, unit, matCost: Math.round(matCost), laborHrs: Number(laborHrs.toFixed(1)), studs: 0, plateLf: 0, drySheets, concreteCy: 0, pipeWireLf: 0,
      summary: `${area.toFixed(0)} SF (${len.toFixed(1)}' × ${h.toFixed(1)}') · ${drySheets} sheets` };
  }

  if (el.tool === "insulation" && pts.length >= 2) {
    if (spec && spec.mode === "floor") {
      area = Math.max(1, Math.abs(pts[1][0] - pts[0][0]) * Math.abs(pts[1][1] - pts[0][1]));
    } else {
      len = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
      area = len * h;
    }
    qty = Math.round(area);
    unit = "SF";
    matCost = el.unitCostOverride > 0 ? (el.unitCostOverride * area) : (area * (getEffectiveSpecCost(el.tool, spec) || 2.0));
    laborHrs = Math.max(0.8, area * 0.028);
    return { qty, unit, matCost: Math.round(matCost), laborHrs: Number(laborHrs.toFixed(1)), studs: 0, plateLf: 0, drySheets: 0, concreteCy: 0, pipeWireLf: 0,
      summary: `${area.toFixed(0)} SF · ${el.spec}` };
  }

  if ((el.tool === "platform" || el.tool === "concrete_slab" || el.tool === "gravel_pad") && pts.length >= 2) {
    const dx = Math.max(0.5, Math.abs(pts[1][0] - pts[0][0]));
    const dy = Math.max(0.5, Math.abs(pts[1][1] - pts[0][1]));
    area = dx * dy;
    const thk = (spec && spec.thkFt) ? spec.thkFt : 0.35;
    concreteCy = (el.tool === "concrete_slab" || el.tool === "gravel_pad") ? Number(((area * thk) / 27.0).toFixed(2)) : 0;
    const subSheets = el.tool === "platform" ? Math.ceil(area / 32.0) : 0;
    qty = Math.round(area);
    unit = "SF";
    matCost = el.unitCostOverride > 0 ? (el.unitCostOverride * area) : (area * (getEffectiveSpecCost(el.tool, spec) || 6.5));
    laborHrs = Math.max(2.0, area * 0.055);
    return { qty, unit, matCost: Math.round(matCost), laborHrs: Number(laborHrs.toFixed(1)), studs: 0, plateLf: 0, drySheets: subSheets, concreteCy, pipeWireLf: 0,
      summary: `${dx.toFixed(1)}' × ${dy.toFixed(1)}' = ${area.toFixed(0)} SF${concreteCy ? ` · ${concreteCy} CY` : ` · ${subSheets} OSB sheets`}` };
  }

  if (["wire_run", "water_pipe", "dwv_pipe", "gas_pipe", "duct_run", "trench", "beam", "fence_run"].includes(el.tool) && pts.length >= 2) {
    len = elementPolylineLength(pts);
    pipeWireLf = Number((len * 1.10).toFixed(1));
    qty = pipeWireLf;
    unit = "LF";
    matCost = el.unitCostOverride > 0 ? (el.unitCostOverride * pipeWireLf) : (pipeWireLf * (getEffectiveSpecCost(el.tool, spec) || 4.5));
    laborHrs = Math.max(0.6, pipeWireLf * 0.065);
    const extras = el.tool === "fence_run" ? ` · ${Math.ceil(len / 8) + 1} posts` : (pts.length > 2 ? ` · ${pts.length - 2} elbows/bends` : "");
    return { qty, unit, matCost: Math.round(matCost), laborHrs: Number(laborHrs.toFixed(1)), studs: 0, plateLf: 0, drySheets: 0, concreteCy: 0, pipeWireLf,
      summary: `${len.toFixed(1)}' net (${pipeWireLf}' w/ 10% slack)${extras}` };
  }

  // Point 1x discrete item (panel, device, light, opening, post, plumb_fix, hvac_unit, register)
  matCost = el.unitCostOverride > 0 ? el.unitCostOverride : (getEffectiveSpecCost(el.tool, spec) || 125);
  laborHrs = el.tool === "panel" ? 8.0 : (el.tool === "hvac_unit" ? 6.0 : (el.tool === "plumb_fix" ? 3.5 : 1.5));
  return { qty: 1, unit: "ea", matCost: Math.round(matCost), laborHrs, studs: 0, plateLf: 0, drySheets: 0, concreteCy: 0, pipeWireLf: 0,
    summary: `1 ea · ${el.spec || el.name}` };
}

function computeScenarioTakeoff(scen) {
  const sc = scen || getActiveScenario();
  const out = {
    elementCount: sc ? sc.elements.length : 0,
    demoCount: sc ? sc.demolishedIds.length : 0,
    totalMatCost: 0,
    totalLaborHrs: 0,
    studs: 0,
    plateLf: 0,
    drySheets: 0,
    concreteCy: 0,
    pipeWireLf: 0,
    byDisc: {}
  };
  BUILD_DISCIPLINES.forEach(d => { out.byDisc[d.id] = { count: 0, matCost: 0, laborHrs: 0 }; });
  if (!sc) return out;
  sc.elements.forEach(el => {
    const tk = computeElementTakeoff(el);
    out.totalMatCost += tk.matCost;
    out.totalLaborHrs += tk.laborHrs;
    out.studs += tk.studs;
    out.plateLf += tk.plateLf;
    out.drySheets += tk.drySheets;
    out.concreteCy += tk.concreteCy;
    out.pipeWireLf += tk.pipeWireLf;
    if (!out.byDisc[el.disc]) out.byDisc[el.disc] = { count: 0, matCost: 0, laborHrs: 0 };
    out.byDisc[el.disc].count++;
    out.byDisc[el.disc].matCost += tk.matCost;
    out.byDisc[el.disc].laborHrs = Number((out.byDisc[el.disc].laborHrs + tk.laborHrs).toFixed(1));
  });
  out.totalLaborHrs = Number(out.totalLaborHrs.toFixed(1));
  out.plateLf = Number(out.plateLf.toFixed(1));
  out.concreteCy = Number(out.concreteCy.toFixed(2));
  out.pipeWireLf = Number(out.pipeWireLf.toFixed(1));
  return out;
}

function computeScenarioComparison(idA, idB) {
  const scA = getScenarioById(idA) || SCEN_STATE.scenarios[0];
  const scB = getScenarioById(idB) || getActiveScenario() || SCEN_STATE.scenarios[0];
  const tkA = computeScenarioTakeoff(scA);
  const tkB = computeScenarioTakeoff(scB);
  const discRows = BUILD_DISCIPLINES.map(d => ({
    id: d.id,
    label: d.label,
    icon: d.icon,
    countA: tkA.byDisc[d.id].count,
    countB: tkB.byDisc[d.id].count,
    costA: tkA.byDisc[d.id].matCost,
    costB: tkB.byDisc[d.id].matCost,
    deltaCost: tkB.byDisc[d.id].matCost - tkA.byDisc[d.id].matCost
  }));
  return { scA, scB, tkA, tkB, discRows };
}

function buildAggregatedShoppingList(scenarios, wastePct = 10) {
  const list = Array.isArray(scenarios) ? scenarios.filter(Boolean) : [];
  const wMul = 1 + Math.max(0, Number(wastePct) || 0) / 100;
  const skuMap = new Map();
  const discAisle = {
    framing: "Lumber & Framing",
    envelope: "Drywall & Envelope",
    electrical: "Electrical",
    plumbing: "Plumbing & LP Gas",
    hvac: "HVAC",
    site: "Site & Concrete"
  };

  const addSku = (skuKey, aisle, item, unit, rawQty, unitPrice, scenName, packSize = 1, packUnit = null) => {
    const cleanQty = Number(rawQty || 0);
    if (cleanQty <= 0) return;
    let rec = skuMap.get(skuKey);
    if (!rec) {
      rec = {
        skuKey,
        aisle,
        item,
        unit,
        rawQty: 0,
        packSize,
        packUnit,
        unitPrice: Number(unitPrice || 0),
        sources: new Set()
      };
      skuMap.set(skuKey, rec);
    }
    rec.rawQty += cleanQty;
    if (scenName) rec.sources.add(scenName);
  };

  list.forEach((sc) => {
    (sc.elements || []).forEach((el) => {
      const tk = computeElementTakeoff(el);
      const spec = getToolSpec(el.tool, el.spec);
      const aisle = discAisle[el.disc] || "General Building";
      const sName = sc.name;

      if (el.tool === "stud_wall") {
        const is2x6 = String(el.spec || "").includes("2x6");
        const studLabel = is2x6 ? "2×6×8' Kiln-Dried SPF Studs" : "2×4×8' Kiln-Dried SPF Studs";
        const plateLabel = is2x6 ? "2×6×8' Plates (Top/Double/Bottom)" : "2×4×8' Plates (Top/Double/Bottom)";
        addSku(studLabel.toLowerCase(), "Lumber & Framing", studLabel, "ea", tk.studs, is2x6 ? 6.5 : 4.25, sName);
        addSku(plateLabel.toLowerCase(), "Lumber & Framing", plateLabel, "ea (8' bd)", Math.ceil(tk.plateLf / 8), is2x6 ? 7.25 : 4.75, sName);
        if (tk.drySheets > 0) {
          addSku("drywall-4x8-sheet", "Drywall & Envelope", "4'×8' 1/2\" Drywall Sheet", "sheet", tk.drySheets, 14.5, sName);
          addSku("joint-compound-5gal", "Drywall & Envelope", "5-Gal All-Purpose Joint Compound", "bucket", tk.drySheets / 14, 21.0, sName);
          addSku("drywall-screws-5lb", "Drywall & Envelope", "5-lb Box #6×1-5/8\" Drywall Screws", "box", tk.drySheets / 20, 26.0, sName);
        }
      } else if (el.tool === "liner_wall") {
        addSku(`liner-${el.spec}`, "Drywall & Envelope", `${el.spec} (4'×8' Sheet)`, "sheet", tk.drySheets, 18.0, sName);
      } else if (el.tool === "platform") {
        addSku("osb-subfloor-34", "Lumber & Framing", "4'×8' 3/4\" T&G OSB Subfloor", "sheet", tk.drySheets, 32.0, sName);
        const joistEst = Math.max(4, Math.ceil((tk.qty || 16) / 14));
        addSku("joist-2x10-12", "Lumber & Framing", "2×10×12' SPF Floor/Ceiling Joists", "ea", joistEst, 21.0, sName);
      } else if (el.tool === "wire_run") {
        const isSpool = String(el.spec || "").includes("NM-B") || String(el.spec || "").includes("SER");
        addSku(`wire-${el.spec}`, "Electrical", `${el.spec}`, "LF", tk.pipeWireLf, getEffectiveSpecCost(el.tool, spec) || 2.1, sName, isSpool ? 250 : 10, isSpool ? "250' spool" : "10' stick");
      } else if (el.tool === "water_pipe" || el.tool === "dwv_pipe" || el.tool === "gas_pipe") {
        const isCoil = String(el.spec || "").includes("PEX") || String(el.spec || "").includes("CSST") || String(el.spec || "").includes("HDPE");
        addSku(`pipe-${el.spec}`, "Plumbing & LP Gas", `${el.spec}`, "LF", tk.pipeWireLf, getEffectiveSpecCost(el.tool, spec) || 3.5, sName, isCoil ? 100 : 10, isCoil ? "100' coil" : "10' stick");
      } else if (el.tool === "duct_run") {
        const isFlex = String(el.spec || "").includes("Flex");
        addSku(`duct-${el.spec}`, "HVAC", `${el.spec}`, "LF", tk.pipeWireLf, getEffectiveSpecCost(el.tool, spec) || 6.5, sName, isFlex ? 25 : 10, isFlex ? "25' box" : "10' stick");
      } else if (el.tool === "concrete_slab") {
        addSku(`conc-${el.spec}`, "Site & Concrete", `${el.spec} Ready-Mix`, "CY", tk.concreteCy, 175.0, sName);
      } else if (el.tool === "gravel_pad") {
        const tons = tk.concreteCy * 1.4;
        addSku("gravel-21aa", "Site & Concrete", "MDOT 21AA Crushed Limestone Gravel", "ton", tons, 32.0, sName);
      } else if (el.tool === "fence_run") {
        const posts = Math.ceil((tk.pipeWireLf / 1.1) / 8) + 1;
        addSku(`fence-${el.spec}`, "Site & Concrete", `${el.spec}`, "LF", tk.pipeWireLf, getEffectiveSpecCost(el.tool, spec) || 10.5, sName, 100, "100' roll");
        addSku("fence-pt-post", "Site & Concrete", "4\"×8' Treated Fence Line Post", "ea", posts, 16.0, sName);
      } else {
        const unitPrice = tk.qty > 0 ? tk.matCost / tk.qty : tk.matCost;
        addSku(`${el.tool}-${el.spec || el.name}`, aisle, el.spec || el.name, tk.unit, tk.qty || 1, unitPrice, sName);
      }
    });
  });

  const items = [];
  let grandEstCost = 0;
  for (const rec of skuMap.values()) {
    let orderQty;
    let packNote = "";
    if (rec.packSize > 1 && rec.packUnit) {
      const scaledLf = rec.rawQty * wMul;
      const packs = Math.ceil(scaledLf / rec.packSize);
      orderQty = Number(scaledLf.toFixed(1));
      packNote = `Order ${packs} × ${rec.packUnit}`;
    } else if (rec.unit === "CY") {
      orderQty = Number((rec.rawQty * wMul).toFixed(2));
      packNote = orderQty < 2.0 ? `≈ ${Math.ceil(orderQty * 45)} × 80-lb bags` : "Bulk truck delivery";
    } else {
      orderQty = Math.ceil(rec.rawQty * wMul);
      packNote = `${rec.rawQty.toFixed(1).replace(/\.0$/, "")} net + ${Math.round((wMul - 1) * 100)}% waste`;
    }
    const estCost = Math.round(orderQty * rec.unitPrice);
    grandEstCost += estCost;
    items.push({
      skuKey: rec.skuKey,
      aisle: rec.aisle,
      item: rec.item,
      unit: rec.unit,
      rawQty: Number(rec.rawQty.toFixed(2)),
      orderQty,
      packNote,
      unitPrice: Number(rec.unitPrice.toFixed(2)),
      estCost,
      sources: Array.from(rec.sources)
    });
  }

  items.sort((a, b) => a.aisle.localeCompare(b.aisle) || b.estCost - a.estCost || a.item.localeCompare(b.item));
  return { items, grandEstCost, totalSkus: items.length, wastePct: Number(wastePct) || 0 };
}

function buildScenarioBomCsvString(scen) {
  const sc = scen || getActiveScenario();
  const qFn = (v) => {
    const s = String(v == null ? "" : v).replace(/\r?\n/g, " ").trim();
    const nq = s.indexOf(",") !== -1 || s.indexOf('"') !== -1;
    return nq ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    ["Scenario", "Action", "Phase", "Discipline", "Element Name", "Spec / Material", "Qty", "Unit", "Est Material ($)", "Est Labor (hrs)", "Takeoff Details", "Element / Target ID"].map(qFn).join(",")
  ];
  if (sc) {
    (sc.demolishedIds || []).forEach(pid => {
      const cat = typeof ensurePropertyCatalog === "function" ? ensurePropertyCatalog() : null;
      const pm = cat && cat.partsMap ? cat.partsMap.get(pid) : null;
      lines.push([sc.name, "DEMOLISH", "Phase 1", "Existing", pm ? pm.name : pid, pm ? pm.mat : "As-Built Part", 1, "ea", 0, 1.5, "Removed / Demolished in Scenario", pid].map(qFn).join(","));
    });
    (sc.elements || []).forEach(el => {
      const tk = computeElementTakeoff(el);
      lines.push([sc.name, "ADD / BUILD", el.phase || "Phase 1", el.disc, el.name, el.spec, tk.qty, tk.unit, tk.matCost, tk.laborHrs, tk.summary, el.id].map(qFn).join(","));
    });
  }
  return lines.join("\r\n");
}

// ============================================================================
// 3D Parametric Geometry Compiler for Active Scenario
// ============================================================================
function scenPhasePasses(el) {
  const f = SCEN_STATE.phaseFilter;
  if (!f || f === "ALL") return true;
  if (f === "Phase 1") return el.phase === "Phase 1";
  if (f === "Phase 2") return el.phase === "Phase 1" || el.phase === "Phase 2";
  return true;
}

function emitScenarioWallLike(mb, sc, el, thkFt, hex, cat, matId, buildStuds, spacingIn, isDiff, isSel) {
  const pA = el.pts[0], pB = el.pts[1];
  const dx = (-pB[0]) - (-pA[0]), dy = pB[1] - pA[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.2) return;
  const deg = Math.atan2(dy, dx) * 180 / Math.PI;
  const cw = 0.5 * (pA[0] + pB[0]), cn = 0.5 * (pA[1] + pB[1]);
  const z0 = el.z0 !== undefined ? el.z0 : 0.67;
  const z1 = el.z1 !== undefined ? el.z1 : 8.67;
  const ed = isSel ? 0.98 : (isDiff ? 0.90 : 0.55);
  const pid = `SCEN::${sc.id}::${el.id}`;
  const specObj = getToolSpec(el.tool, el.spec);
  const meta = {
    partId: pid, parentId: sc.targetId || "STR-01", cat,
    name: `[PROPOSED: ${el.phase}] ${el.name}`,
    code: `[SCENARIO: ${sc.name}] ${el.spec}`,
    dims: `${len.toFixed(1)}' × ${(thkFt * 12).toFixed(1)}" × ${Math.abs(z1 - z0).toFixed(1)}' H`,
    mat: el.spec, fasteners: el.notes || `${el.phase} Proposed Assembly`
  };

  if (buildStuds) {
    // Bottom sole plate + double top plate + individual vertical studs @ spacingIn O.C.
    const plateH = 1.5 / 12.0;
    const studDepth = (specObj && specObj.studDepth) ? specObj.studDepth : thkFt;
    mb.addRotBoxPartWN(Object.assign({}, meta, { cat: "PLATE" }), cw, cn, len, studDepth, z0, z0 + plateH, deg, "#deb068", 1.0, ed, MAT.LUMBER_SPF, 0.25, 10);
    mb.addRotBoxPartWN(Object.assign({}, meta, { cat: "PLATE" }), cw, cn, len, studDepth, z1 - 2 * plateH, z1, deg, "#deb068", 1.0, ed, MAT.LUMBER_SPF, 0.25, 10);
    const spFt = (spacingIn || 16) / 12.0;
    const nStud = Math.max(2, Math.floor(len / spFt) + 1);
    const ux = dx / len, uy = dy / len;
    for (let i = 0; i <= nStud; i++) {
      const s = i === nStud ? len - 0.08 : Math.min(len - 0.08, 0.08 + i * spFt);
      const sx = -pA[0] + ux * s, sy = pA[1] + uy * s;
      mb.addRotBoxPartWN(meta, -sx, sy, 1.5 / 12.0, studDepth, z0 + plateH, z1 - 2 * plateH, deg, "#d8a45a", 1.0, ed, MAT.LUMBER_SPF, 0.25, 10);
    }
    if (specObj && specObj.lined) {
      mb.addRotBoxPartWN(Object.assign({}, meta, { cat: "INT_WALL" }), cw, cn, len, thkFt, z0, z1, deg, hex, 0.72, ed, MAT.FLAT, 0.18, 9);
    }
  } else {
    mb.addRotBoxPartWN(meta, cw, cn, len, thkFt, z0, z1, deg, hex, el.tool === "insulation" ? 0.85 : 0.96, ed, matId, 0.20, 10);
  }
}

function emitActiveScenarioGeometry(mb, renderState) {
  if (!SCEN_STATE || SCEN_STATE.activeId === AS_BUILT_SCENARIO_ID || SCEN_STATE.viewMode === "as-built") return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const isDiff = SCEN_STATE.viewMode === "diff";

  // 1. In Diff View, overlay translucent crimson ghosts + outlines where As-Built parts are Demolished!
  if (isDiff && sc.demolishedIds && sc.demolishedIds.length) {
    const cat = typeof ensurePropertyCatalog === "function" ? ensurePropertyCatalog() : null;
    if (cat && cat.partsMap) {
      sc.demolishedIds.forEach(dpid => {
        const pm = cat.partsMap.get(dpid);
        if (!pm || pm.cx === undefined) return;
        const meta = {
          partId: `SCEN::DEMO::${dpid}`, parentId: pm.parentId || "STR-01", cat: pm.cat || "MEP",
          name: `[DEMOLISHED] ${pm.name}`, code: `[DEMO IN: ${sc.name}]`,
          dims: pm.dims || "Demolished Component", mat: pm.mat || "Existing", fasteners: "Click Demo tool again to restore"
        };
        const r = Math.max(0.45, Math.min(2.2, (pm.r || 1.2) * 0.45));
        mb.addRotBoxPartWN(meta, -pm.cx, pm.cy, r * 2, r * 2, pm.cz - r * 0.65, pm.cz + r * 0.65, 0, "#ef4444", 0.36, 0.95, MAT.FLAT, 0.2, 10);
      });
    }
  }

  // 2. Emit every phased Proposed Element in the active scenario
  const parentFallback = sc.targetId || "STR-01";
  (sc.elements || []).forEach(el => {
    if (!scenPhasePasses(el)) return;
    const pts = el.pts || [];
    if (!pts.length) return;
    const spec = getToolSpec(el.tool, el.spec);
    const pid = `SCEN::${sc.id}::${el.id}`;
    const isSel = SCEN_STATE.selectedElementId === el.id;
    const ed = isSel ? 0.98 : (isDiff ? 0.92 : 0.58);
    const hex = (spec && spec.hex) ? spec.hex : getBuildDiscInfo(el.disc).hex;
    const z0 = el.z0 !== undefined ? el.z0 : 0.67;
    const z1 = el.z1 !== undefined ? el.z1 : (z0 + ((spec && spec.hFt) || 2.0));
    const deg = el.rotDeg || 0;
    const tk = computeElementTakeoff(el);

    if (el.tool === "stud_wall" && pts.length >= 2) {
      emitScenarioWallLike(mb, sc, el, (spec && spec.thkFt) || 0.35, hex, "STUD", MAT.LUMBER_SPF, true, (spec && spec.spacingIn) || 16, isDiff, isSel);
      return;
    }
    if (el.tool === "liner_wall" && pts.length >= 2) {
      emitScenarioWallLike(mb, sc, el, (spec && spec.thkFt) || 0.09, hex, "INT_WALL", MAT.FLAT, false, 16, isDiff, isSel);
      return;
    }
    if (el.tool === "beam" && pts.length >= 2) {
      const dx = (-pts[1][0]) - (-pts[0][0]), dy = pts[1][1] - pts[0][1];
      const len = Math.hypot(dx, dy);
      if (len < 0.2) return;
      const bDeg = Math.atan2(dy, dx) * 180 / Math.PI;
      const hB = (spec && spec.hFt) || 0.78;
      mb.addRotBoxPartWN({
        partId: pid, parentId: parentFallback, cat: "BEAM",
        name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
        dims: `${len.toFixed(1)}' Span · ${tk.summary}`, mat: el.spec, fasteners: el.notes || el.phase
      }, 0.5 * (pts[0][0] + pts[1][0]), 0.5 * (pts[0][1] + pts[1][1]), len, (spec && spec.wFt) || 0.30, z0, z0 + hB, bDeg, hex, 1.0, ed, MAT.LUMBER_SPF, 0.22, 10);
      return;
    }
    if (el.tool === "platform" && pts.length >= 2) {
      const wA = Math.min(pts[0][0], pts[1][0]), wB = Math.max(pts[0][0], pts[1][0]);
      const nA = Math.min(pts[0][1], pts[1][1]), nB = Math.max(pts[0][1], pts[1][1]);
      const lx = Math.max(0.5, wB - wA), ly = Math.max(0.5, nB - nA);
      const cw = 0.5 * (wA + wB), cn = 0.5 * (nA + nB);
      const jD = (spec && spec.jDepth) || 0.77;
      const meta = {
        partId: pid, parentId: parentFallback, cat: "JOIST",
        name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
        dims: `${lx.toFixed(1)}' × ${ly.toFixed(1)}' (${Math.round(lx * ly)} SF)`, mat: el.spec, fasteners: el.notes || el.phase
      };
      const nJ = Math.max(2, Math.floor(lx / 1.333) + 1);
      for (let i = 0; i < nJ; i++) {
        const u = wA + (i / Math.max(1, nJ - 1)) * lx;
        mb.addRotBoxPartWN(meta, u, cn, 0.125, ly, z0 - jD, z0, 0, "#deb068", 1.0, ed, MAT.LUMBER_SPF, 0.2, 10);
      }
      mb.addRotBoxPartWN(Object.assign({}, meta, { cat: "SUBFLOOR" }), cw, cn, lx, ly, z0, z0 + 0.07, 0, hex, 0.94, ed, MAT.OSB_FLAKE, 0.25, 9);
      return;
    }
    if (el.tool === "insulation" && pts.length >= 2) {
      if (spec && spec.mode === "floor") {
        const wA = Math.min(pts[0][0], pts[1][0]), wB = Math.max(pts[0][0], pts[1][0]);
        const nA = Math.min(pts[0][1], pts[1][1]), nB = Math.max(pts[0][1], pts[1][1]);
        mb.addRotBoxPartWN({
          partId: pid, parentId: parentFallback, cat: "VAPOR_INSUL",
          name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
          dims: tk.summary, mat: el.spec, fasteners: el.notes || el.phase
        }, 0.5 * (wA + wB), 0.5 * (nA + nB), Math.max(0.5, wB - wA), Math.max(0.5, nB - nA), z0, z0 + ((spec && spec.thkFt) || 0.08), 0, hex, 0.90, ed, MAT.FLAT, 0.16, 10);
      } else {
        emitScenarioWallLike(mb, sc, el, (spec && spec.thkFt) || 0.16, hex, "VAPOR_INSUL", MAT.FLAT, false, 16, isDiff, isSel);
      }
      return;
    }
    if ((el.tool === "concrete_slab" || el.tool === "gravel_pad") && pts.length >= 2) {
      const wA = Math.min(pts[0][0], pts[1][0]), wB = Math.max(pts[0][0], pts[1][0]);
      const nA = Math.min(pts[0][1], pts[1][1]), nB = Math.max(pts[0][1], pts[1][1]);
      const thk = (spec && spec.thkFt) || 0.35;
      mb.addRotBoxPartWN({
        partId: pid, parentId: parentFallback, cat: el.tool === "gravel_pad" ? "SITE_CIVIL" : "FLOOR_SLAB",
        name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
        dims: tk.summary, mat: el.spec, fasteners: el.notes || el.phase
      }, 0.5 * (wA + wB), 0.5 * (nA + nB), Math.max(0.5, wB - wA), Math.max(0.5, nB - nA), z0, z0 + thk, 0, hex, 0.95, ed, el.tool === "gravel_pad" ? MAT.ASPHALT_GRAV : MAT.CONCRETE, 0.16, 10);
      return;
    }
    if (el.tool === "fence_run" && pts.length >= 2) {
      const pA = pts[0], pB = pts[1];
      const dx = (-pB[0]) - (-pA[0]), dy = pB[1] - pA[1], len = Math.hypot(dx, dy);
      if (len < 0.5) return;
      const fDeg = Math.atan2(dy, dx) * 180 / Math.PI;
      const fH = (spec && spec.hFt) || 4.0;
      const fMeta = {
        partId: pid, parentId: "LAND-PINES", cat: "FENCE_RUN",
        name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
        dims: tk.summary, mat: el.spec, fasteners: el.notes || el.phase
      };
      mb.addRotBoxPartWN(fMeta, 0.5 * (pA[0] + pB[0]), 0.5 * (pA[1] + pB[1]), len, 0.16, z0, z0 + fH, fDeg, hex, 0.85, ed, MAT.WOOD_RED, 0.2, 10);
      const nPosts = Math.max(2, Math.floor(len / 8.0) + 1);
      const ux = dx / len, uy = dy / len;
      for (let i = 0; i < nPosts; i++) {
        const s = (i / Math.max(1, nPosts - 1)) * len;
        mb.addRotBoxPartWN(Object.assign({}, fMeta, { cat: "POST" }), -((-pA[0]) + ux * s), pA[1] + uy * s, 0.42, 0.42, z0 - 2.0, z0 + fH + 0.2, fDeg, "#78350f", 1.0, ed, MAT.WOOD_RED, 0.25, 10);
      }
      return;
    }
    if (["wire_run", "water_pipe", "dwv_pipe", "gas_pipe", "duct_run", "trench"].includes(el.tool) && pts.length >= 2) {
      const runCat = el.tool === "wire_run" ? "MEP_WIRE" : (el.tool === "duct_run" ? "MEP_HVAC" : (el.tool === "trench" ? "SITE_UTIL" : "MEP_PLUMB"));
      const pipePts = pts.map(p => [p[0], p[1], p[2] !== undefined ? p[2] : z0]);
      const rad = (spec && spec.radFt) || 0.08;
      mb.addPipePath(pipePts, rad, isSel ? "#38bdf8" : hex, null, {
        partId: pid, parentId: parentFallback, cat: runCat,
        name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
        dims: tk.summary, mat: el.spec, fasteners: el.notes || el.phase
      });
      return;
    }

    // 1-Click Discrete Point Objects (panel, device, light, opening, post, plumb_fix, hvac_unit, register)
    const p = pts[0];
    const catByTool = {
      opening: (spec && spec.kind === "window") ? "WINDOW" : "DOOR",
      post: "POST", panel: "MEP_PANEL", device: "MEP_DEVICE", light: "MEP_LIGHT",
      plumb_fix: "MEP_PLUMB", hvac_unit: "MEP_HVAC", register: "MEP_HVAC"
    };
    const wBox = (spec && (spec.lenFt || spec.wFt)) || 1.2;
    const dBox = (spec && (spec.dFt || spec.wFt)) || 0.5;
    const hBox = (spec && spec.hFt) || Math.max(0.3, Math.abs(z1 - z0));
    const zTop = z0 + hBox;
    const alpha = el.tool === "opening" ? 0.52 : 1.0;
    mb.addRotBoxPartWN({
      partId: pid, parentId: parentFallback, cat: catByTool[el.tool] || "MEP",
      name: `[PROPOSED: ${el.phase}] ${el.name}`, code: `[SCENARIO: ${sc.name}] ${el.spec}`,
      dims: `${wBox.toFixed(1)}' × ${dBox.toFixed(1)}' × ${hBox.toFixed(1)}' @ EL. ${z0.toFixed(1)}'`,
      mat: el.spec, fasteners: el.notes || `${el.phase} · Est. \$${tk.matCost}`
    }, p[0], p[1], wBox, dBox, z0, zTop, deg, hex, alpha, ed, MAT.BRUSHED_STEEL, 0.25, 11);
  });
}

// ============================================================================
// Quick Assembly Kits (9 Calibrated Multi-Element Parametric Templates)
// ============================================================================
const BUILD_TEMPLATE_KITS = [
  {
    id: "kit_room_12x12", disc: "framing", label: "12'×12' Framed Room Box",
    desc: "4 enclosed 2×4 drywall stud walls + 36\" walk door",
    items: [
      { disc: "framing", tool: "stud_wall", name: "Room South Wall (12')", spec: "2x4 @ 16\" O.C. + Drywall", dz0: 0, dz1: 8, pts: [[-6, -6], [6, -6]] },
      { disc: "framing", tool: "stud_wall", name: "Room North Wall (12')", spec: "2x4 @ 16\" O.C. + Drywall", dz0: 0, dz1: 8, pts: [[-6, 6], [6, 6]] },
      { disc: "framing", tool: "stud_wall", name: "Room West Wall (12')", spec: "2x4 @ 16\" O.C. + Drywall", dz0: 0, dz1: 8, pts: [[-6, -6], [-6, 6]] },
      { disc: "framing", tool: "stud_wall", name: "Room East Wall (12')", spec: "2x4 @ 16\" O.C. + Drywall", dz0: 0, dz1: 8, pts: [[6, -6], [6, 6]] },
      { disc: "framing", tool: "opening", name: "36\"×80\" Walk Door Entry", spec: "36\"×80\" Interior Walk Door", dz0: 0, dz1: 6.67, pts: [[0, -6]] }
    ]
  },
  {
    id: "kit_loft_10x16", disc: "framing", label: "10'×16' Storage Loft",
    desc: "2×10 joist deck + Double 2×10 girder + 2 6×6 posts",
    items: [
      { disc: "framing", tool: "platform", name: "10'×16' Loft Joist & OSB Deck", spec: "2×10 Joists @ 16\" + 3/4\" T&G OSB", dz0: 8, dz1: 8.85, pts: [[-8, -5], [8, 5]] },
      { disc: "framing", tool: "beam", name: "Loft Carrying Girder (16')", spec: "Double 2×10 SPF Girder", dz0: 7.2, dz1: 8.0, pts: [[-8, -5], [8, -5]] },
      { disc: "framing", tool: "post", name: "Loft Corner Post West", spec: "6×6 PT Structural Post", dz0: 0, dz1: 7.2, pts: [[-7.5, -5]] },
      { disc: "framing", tool: "post", name: "Loft Corner Post East", spec: "6×6 PT Structural Post", dz0: 0, dz1: 7.2, pts: [[7.5, -5]] }
    ]
  },
  {
    id: "kit_shop_20a_bench", disc: "electrical", label: "Shop 20A Workbench Pack",
    desc: "2 WR-GFCI quad boxes + 4' LED light + 12/2 NM-B run",
    items: [
      { disc: "electrical", tool: "device", name: "Workbench West 20A WR-GFCI Quad", spec: "20A WR-GFCI Quad Box", dz0: 3.5, dz1: 3.92, pts: [[-6, 0]] },
      { disc: "electrical", tool: "device", name: "Workbench East 20A WR-GFCI Quad", spec: "20A WR-GFCI Quad Box", dz0: 3.5, dz1: 3.92, pts: [[6, 0]] },
      { disc: "electrical", tool: "light", name: "Workbench 4' Task LED Strip", spec: "4'-0\" High-Output LED Strip", dz0: 8.0, dz1: 8.22, pts: [[0, 0]] },
      { disc: "electrical", tool: "wire_run", name: "12/2 NM-B Bench Homerun", spec: "12/2 Yellow NM-B (20A)", dz0: 3.8, dz1: 8.0, pts: [[-6, 0, 3.8], [-6, 0, 8.0], [6, 0, 8.0], [6, 0, 3.8]] }
    ]
  },
  {
    id: "kit_barn_100a_sub", disc: "electrical", label: "100A Barn Sub-Panel Pack",
    desc: "100A sub-panel + 6/3 SER feeder + 240V 50A outlet",
    items: [
      { disc: "electrical", tool: "panel", name: "100A Sub-Panel Load Center", spec: "100A Shop Sub-Panel", dz0: 4.0, dz1: 6.0, pts: [[-5, 0]] },
      { disc: "electrical", tool: "device", name: "240V 50A Welder/EV Outlet", spec: "240V 50A NEMA 14-50 (EV/Welder)", dz0: 4.0, dz1: 4.48, pts: [[5, 0]] },
      { disc: "electrical", tool: "wire_run", name: "6/3 SER 50A Sub-Panel Feeder", spec: "6/3 SER 50A Feeder", dz0: 4.4, dz1: 7.5, pts: [[-5, 0, 6.0], [-5, 0, 7.5], [5, 0, 7.5], [5, 0, 4.4]] }
    ]
  },
  {
    id: "kit_utility_sink", disc: "plumbing", label: "Utility Sink + PEX/DWV",
    desc: "24\" scrub sink + 1/2\" PEX-B supply + 2\" PVC DWV drain",
    items: [
      { disc: "plumbing", tool: "plumb_fix", name: "24\" Laundry Scrub Sink", spec: "24\" Laundry Utility Scrub Sink", dz0: 0, dz1: 2.9, pts: [[0, 0]] },
      { disc: "plumbing", tool: "water_pipe", name: "1/2\" PEX-B Sink Supply Branch", spec: "1/2\" PEX-B Fixture Branch", dz0: 1.5, dz1: 2.0, pts: [[-6, 0, 1.5], [0, 0, 1.5]] },
      { disc: "plumbing", tool: "dwv_pipe", name: "2\" Sch 40 PVC Sink Drain", spec: "2\" White Sch 40 PVC Drain", dz0: -0.5, dz1: 1.2, pts: [[0, 0, 1.2], [0, 0, -0.5], [6, 0, -0.7]] }
    ]
  },
  {
    id: "kit_tankless_wh", disc: "plumbing", label: "Tankless LP Heater Station",
    desc: "199k BTU heater + hot PEX + black-iron LP gas + PVC flue",
    items: [
      { disc: "plumbing", tool: "plumb_fix", name: "199k BTU Tankless LP Water Heater", spec: "Tankless LP Water Heater (199k BTU)", dz0: 3.5, dz1: 5.9, pts: [[0, 0]] },
      { disc: "plumbing", tool: "water_pipe", name: "3/4\" Red PEX-B Hot Main", spec: "3/4\" Red PEX-B Hot Main", dz0: 3.2, dz1: 6.5, pts: [[0, 0, 3.4], [6, 0, 3.4], [6, 0, 6.5]] },
      { disc: "plumbing", tool: "gas_pipe", name: "3/4\" Black-Iron LP Supply Line", spec: "3/4\" Sch 40 Black-Iron LP Main", dz0: 3.2, dz1: 6.5, pts: [[-5, 0, 6.5], [-5, 0, 3.2], [0, 0, 3.2]] },
      { disc: "hvac", tool: "duct_run", name: "2\" Sch 40 PVC Direct-Vent Flue", spec: "2\" Sch 40 PVC Direct-Vent Flue", dz0: 6.0, dz1: 8.5, pts: [[0, 0, 6.0], [0, 0, 8.2], [0, -4, 8.2]] }
    ]
  },
  {
    id: "kit_minisplit_zone", disc: "hvac", label: "Mini-Split + Condensate Zone",
    desc: "Indoor head + 60A disconnect + 3/4\" PVC condensate drain",
    items: [
      { disc: "hvac", tool: "hvac_unit", name: "Wall-Mount Mini-Split Head", spec: "Wall-Mount Mini-Split Indoor Head", dz0: 7.0, dz1: 8.0, pts: [[0, 0]] },
      { disc: "electrical", tool: "panel", name: "60A Mini-Split Service Disconnect", spec: "60A Disconnect / Spa Box", dz0: 4.5, dz1: 5.6, pts: [[4, -2]] },
      { disc: "plumbing", tool: "dwv_pipe", name: "Mini-Split 3/4\" Condensate Drain", spec: "3/4\" PVC Condensate Drain", dz0: 0.2, dz1: 7.0, pts: [[0, 0, 7.0], [4, 0, 7.0], [4, 0, 0.2]] }
    ]
  },
  {
    id: "kit_crawl_encap", disc: "envelope", label: "16'×20' Crawl Encapsulation",
    desc: "20-mil floor liner + 2\" spray-foam rim + 70-pt dehumidifier",
    items: [
      { disc: "envelope", tool: "insulation", name: "16'×20' 20-mil Vapor Liner", spec: "20-mil Encapsulation Liner", dz0: 0, dz1: 0.08, pts: [[-10, -8], [10, 8]] },
      { disc: "envelope", tool: "insulation", name: "North Rim-Joist 2\" Spray Foam", spec: "2\" Closed-Cell Spray Foam", dz0: 2.0, dz1: 3.1, pts: [[-10, 8], [10, 8]] },
      { disc: "envelope", tool: "insulation", name: "South Rim-Joist 2\" Spray Foam", spec: "2\" Closed-Cell Spray Foam", dz0: 2.0, dz1: 3.1, pts: [[-10, -8], [10, -8]] },
      { disc: "hvac", tool: "hvac_unit", name: "70-Pt Crawlspace Dehumidifier", spec: "Crawlspace Dehumidifier (70-Pt)", dz0: 0.1, dz1: 1.55, pts: [[0, 0]] }
    ]
  },
  {
    id: "kit_paddock_40x40", disc: "site", label: "40'×40' Paddock + Hydrant",
    desc: "40'×40' woven-wire perimeter fence + frost-free hydrant + water line",
    items: [
      { disc: "site", tool: "fence_run", name: "Paddock South Fence (40')", spec: "4' Woven-Wire + PT Posts @ 8'", dz0: 0, dz1: 4.0, pts: [[-20, -20], [20, -20]] },
      { disc: "site", tool: "fence_run", name: "Paddock North Fence (40')", spec: "4' Woven-Wire + PT Posts @ 8'", dz0: 0, dz1: 4.0, pts: [[-20, 20], [20, 20]] },
      { disc: "site", tool: "fence_run", name: "Paddock West Fence (40')", spec: "4' Woven-Wire + PT Posts @ 8'", dz0: 0, dz1: 4.0, pts: [[-20, -20], [-20, 20]] },
      { disc: "site", tool: "fence_run", name: "Paddock East Fence (40')", spec: "4' Woven-Wire + PT Posts @ 8'", dz0: 0, dz1: 4.0, pts: [[20, -20], [20, 20]] },
      { disc: "plumbing", tool: "plumb_fix", name: "Frost-Free Yard Hydrant (6')", spec: "Frost-Free Yard Hydrant (6')", dz0: 0, dz1: 3.0, pts: [[0, -18]] },
      { disc: "plumbing", tool: "water_pipe", name: "1\" HDPE Trench Water Line", spec: "1\" HDPE Yard Trench Water Line", dz0: -3.8, dz1: 0, pts: [[-25, -18, -3.8], [0, -18, -3.8], [0, -18, 0]] }
    ]
  }
];

function placeTemplateKitInActiveScenario(kitId, centerW, centerN, baseZ) {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return [];
  const kit = BUILD_TEMPLATE_KITS.find(k => k.id === kitId);
  if (!kit) return [];
  const cw = Number.isFinite(Number(centerW)) ? Number(centerW) : 225;
  const cn = Number.isFinite(Number(centerN)) ? Number(centerN) : 608;
  const bz = Number.isFinite(Number(baseZ)) ? Number(baseZ) : Number(SCEN_STATE.workZ || 0.67);
  pushScenarioUndo();
  const stamp = nextScenarioUid("EL-KIT");
  const added = kit.items.map((item, idx) => {
    const z0 = Number((bz + (item.dz0 || 0)).toFixed(2));
    const z1 = Number((bz + (item.dz1 !== undefined ? item.dz1 : 8)).toFixed(2));
    const pts = item.pts.map(p => [
      Number((cw + p[0]).toFixed(2)),
      Number((cn + p[1]).toFixed(2)),
      p[2] !== undefined ? Number((bz + p[2]).toFixed(2)) : z0
    ]);
    const el = {
      id: `${stamp}-${idx + 1}`,
      disc: item.disc,
      tool: item.tool,
      name: item.name,
      spec: item.spec,
      phase: SCEN_STATE.phaseTag || "Phase 1",
      pts,
      z0,
      z1,
      rotDeg: Number(SCEN_STATE.rotDeg || 0),
      notes: `Kit: ${kit.label}`
    };
    sc.elements.push(el);
    return el;
  });
  SCEN_STATE.draftPts = [];
  SCEN_STATE.selectedElementId = added[0] ? added[0].id : null;
  SCEN_STATE.viewMode = "proposed";
  SCEN_STATE.version++;
  saveScenariosToStorage();
  return added;
}

// ============================================================================
// Auto-Generated Trade Rough-In & Antrim County Permit Inspection Checklist
// ============================================================================
function buildScenarioInspectionChecklist(scen) {
  const sc = scen || getActiveScenario();
  if (!sc || sc.locked || (!(sc.elements && sc.elements.length) && !(sc.demolishedIds && sc.demolishedIds.length))) {
    return [];
  }
  const els = sc.elements || [];
  const demos = sc.demolishedIds || [];
  const discs = new Set(els.map(e => e.disc));
  const tools = new Set(els.map(e => e.tool));
  const steps = [];

  if (demos.length > 0) {
    steps.push(
      { stepKey: "demo_isolation", stage: "1. Demo & Make-Safe", codeRef: "MI OSHA / Safety", title: "Lockout/Tagout & Disconnect Utilities Before Demo", detail: `Verify zero voltage / capped water / closed LP gas before removing ${demos.length} baseline item(s).` },
      { stepKey: "demo_disposal", stage: "1. Demo & Make-Safe", codeRef: "Scope Verification", title: "Verify Safe Removal of Flagged As-Built Equipment", detail: `Confirm clean demolition of ${demos.slice(0, 3).join(", ")}${demos.length > 3 ? "…" : ""}.` }
    );
  }
  if (discs.has("site") || tools.has("trench") || tools.has("concrete_slab") || tools.has("gravel_pad")) {
    steps.push(
      { stepKey: "site_missdig", stage: "2. Site & Underground", codeRef: "MISS DIG 811", title: "MISS DIG 811 Stakeout & Private Utility Locate", detail: "Mark well line, septic field, 500g twin LP tank lines & buried feeders before digging." },
      { stepKey: "site_frost", stage: "2. Site & Underground", codeRef: "MI IPC 305.4", title: "42\" Frost Depth / Compacted Base Verification", detail: "Verify ≥42\" (-3.5') burial depth for water trenches or compacted MDOT 21AA slab base prior to backfill." }
    );
  }
  if (discs.has("framing")) {
    steps.push(
      { stepKey: "frame_structural", stage: "3. Framing Rough-In", codeRef: "MI IRC R602", title: "Plate Anchor, Stud Spacing & Header Schedule Check", detail: "Verify sole/double top plates, king/jack studs at openings, and Simpson fasteners on beams/posts." },
      { stepKey: "frame_fireblock", stage: "3. Framing Rough-In", codeRef: "MI IRC R302.11", title: "Draftstop & Fireblocking Concealed Cavities", detail: "Install approved blocking at top/bottom plates, soffits, and vertical chase penetrations." }
    );
  }
  if (discs.has("electrical")) {
    steps.push(
      { stepKey: "elec_permit_rough", stage: "4. Electrical Rough-In", codeRef: "NEC 110.26 / 300.4", title: "Antrim County Electrical Rough-In & Nail Plates", detail: "Verify 36\"×30\" working clearance at panels, 1/16\" steel stud nail plates, and box fill." },
      { stepKey: "elec_gfci_afci", stage: "4. Electrical Rough-In", codeRef: "NEC 210.8 / 210.12", title: "GFCI/AFCI Protection & Grounding Electrode Continuity", detail: "Verify WR-GFCI in wet/garage bays, dedicated 240V 50A breaker sizing & panel grounding." }
    );
  }
  if (discs.has("plumbing")) {
    steps.push(
      { stepKey: "plumb_pressure", stage: "5. Plumbing & LP Rough-In", codeRef: "MI IPC 312 / IFGC", title: "80 PSI Hydro / Air Pressure & DWV Slope Test", detail: "Hold working pressure on PEX manifolds/lines, verify 1/4\"/ft DWV slope, and 10 PSI LP gas leak test." }
    );
  }
  if (discs.has("hvac")) {
    steps.push(
      { stepKey: "hvac_venting", stage: "6. HVAC Rough-In", codeRef: "MI IMC 504 / M1801", title: "Flue Clearance, Condensate Routing & Equipment Drain", detail: "Verify 2\" PVC exhaust slope/termination clearance and positive condensate slope to sump/drain." }
    );
  }
  if (discs.has("envelope")) {
    steps.push(
      { stepKey: "env_fire_vapor", stage: "7. Insulation & Fire Liner", codeRef: "MI IRC R302.6", title: "Garage Fire Separation & Vapor Seam Inspection", detail: "Inspect 5/8\" Type-X drywall fastening or 20-mil crawlspace liner seam tape & rim spray foam before paint/cover." }
    );
  }
  steps.push(
    { stepKey: "final_commission", stage: "8. Final Trim & Sign-Off", codeRef: "Antrim Final / Drive", title: "Functional Load Test & Drive Photo Archive", detail: "Test GFCIs, fixtures, heaters/units under load, photograph closed work into Drive Vault & file permit sign-off." }
  );
  return steps;
}

function getScenarioHudColor(discId) {
  return getBuildDiscInfo(discId).hex || "#38bdf8";
}

function exportActiveScenarioJson() {
  const sc = getActiveScenario();
  if (!sc) return;
  const fname = `${sc.id.replace(/[^A-Za-z0-9_-]/g, "_")}_scenario.json`;
  const jsonText = JSON.stringify(sc, null, 2);
  if (typeof window.__desktopExportFile === "function") {
    window.__desktopExportFile(fname, jsonText, "Scenarios");
    return;
  }
  const blob = new Blob([jsonText], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fname;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
}

function importScenarioJsonText(rawText) {
  const obj = JSON.parse(rawText);
  if (!obj || !obj.name) throw new Error("Invalid scenario JSON");
  return createScenario(obj.name, {
    targetId: obj.targetId || "STR-01",
    desc: obj.desc || "Imported scenario",
    focus: obj.focus,
    demolishedIds: obj.demolishedIds || [],
    elements: obj.elements || []
  });
}

loadScenariosFromStorage();

if (typeof window !== "undefined") {
  window.__twinScenarioApi = {
    getState: () => SCEN_STATE,
    getActive: getActiveScenario,
    createScenario,
    duplicateScenario,
    renameScenario,
    deleteScenario,
    mergeScenarios,
    computeScenarioTakeoff,
    computeScenarioComparison,
    buildAggregatedShoppingList,
    buildScenarioBomCsvString,
    BUILD_TEMPLATE_KITS,
    placeTemplateKitInActiveScenario,
    buildScenarioInspectionChecklist,
    getCostBookData,
    setCostBookData,
    getCostBookLaborRate,
    getEffectiveSpecCost,
    getSpecBaseUnitPrice,
    undoScenarioEdit,
    redoScenarioEdit
  };
}
