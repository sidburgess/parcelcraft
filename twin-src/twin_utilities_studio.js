// ============================================================================
// PART 6: UTILITIES COMMAND CENTER — ELECTRICAL PANELS, NEC 220 LOAD & WATER
//   Reads live Drive `panels-circuits.csv` & `buried-water-runs.csv`
//   Persists traced circuit edits (`PanelCircuitEdits.json`) & blowout log (`WaterWinterization.json`)
// ============================================================================

const PANEL_EDITS_STORAGE_KEY = "prp0011_panel_edits_v1";
const WATER_STATE_STORAGE_KEY = "prp0011_water_state_v1";

const FALLBACK_PANELS_ROWS = [
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1 West CMU Wall", main_amps: "100-125A Est", breaker_slot: "MAIN-LUGS", circuit_amps: "100", poles: "2", wire_gauge_type: "SER/Conduit", routing_method: "Crawlspace", load_description: "Federal Pacific Electric (FPE) STAB-LOK 24-Space Main Panel (SAFETY PRIORITY)", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Non-trip hazard + open left bus slots" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1", main_amps: "100-125A Est", breaker_slot: "1", circuit_amps: "15", poles: "1", wire_gauge_type: "14/2 Cu (1960)", routing_method: "Basement joists", load_description: "1960 Core Branch Circuit (unlabeled on FPE card)", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Red-tip Stab-Lok" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1", main_amps: "100-125A Est", breaker_slot: "4", circuit_amps: "15", poles: "1", wire_gauge_type: "14/2 Cu", routing_method: "Basement joists", load_description: "Lights basement (Hall globe + keyless pull-chain)", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Directory line 4" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1", main_amps: "100-125A Est", breaker_slot: "5", circuit_amps: "15", poles: "1", wire_gauge_type: "14/2 Cu", routing_method: "Basement joists", load_description: "Legacy 1960 Gas Furnace Circuit", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Directory line 5" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1", main_amps: "100-125A Est", breaker_slot: "7-9", circuit_amps: "40", poles: "2", wire_gauge_type: "8/3 Cu Feeder", routing_method: "Basement joists", load_description: "Sub-Panel Feeder -> PNL-STR01-PRI Primary Closet", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "2-pole 40A Stab-Lok" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1", main_amps: "100-125A Est", breaker_slot: "11-13", circuit_amps: "30", poles: "2", wire_gauge_type: "10/2 Cu", routing_method: "Basement joists", load_description: "Submersible 240V Well Pump / Electric WH #1", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Franklin 240V control box" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-MAIN", building_id: "STR-01", panel_location: "Basement Storage 1", main_amps: "100-125A Est", breaker_slot: "20-24", circuit_amps: "50", poles: "2", wire_gauge_type: "6/3 Cu/AL", routing_method: "Crawlspace", load_description: "240V Range / Sub-Feeder", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Wide 2-pole Stab-Lok" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-GAR", building_id: "STR-01", panel_location: "Attached Garage East/South Wall", main_amps: "100A Est", breaker_slot: "MAIN-LUGS", circuit_amps: "100", poles: "2", wire_gauge_type: "SER Feeder", routing_method: "Crawlspace", load_description: "Square D QO QOC24U 24-Space Panel (1990 West Addition)", gfci_afci: "Visi-Trip", confidence: "PHOTO-VERIFIED", notes: "Modern QO breakers" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-GAR", building_id: "STR-01", panel_location: "Attached Garage", main_amps: "100A Est", breaker_slot: "1", circuit_amps: "15", poles: "1", wire_gauge_type: "14/2 NM-B", routing_method: "Attic", load_description: "Lights Kitchen (1-10)", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "QO 10kA" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-GAR", building_id: "STR-01", panel_location: "Attached Garage", main_amps: "100A Est", breaker_slot: "4", circuit_amps: "20", poles: "1", wire_gauge_type: "12/2 NM-B", routing_method: "Garage Attic", load_description: "Garage Fire-Wall & Workbench Receptacles", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Add GFCI upgrade" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-GAR", building_id: "STR-01", panel_location: "Attached Garage", main_amps: "100A Est", breaker_slot: "6", circuit_amps: "20", poles: "1", wire_gauge_type: "12/2 NM-B", routing_method: "Crawlspace", load_description: "Kitchen Small-Appliance Countertop GFCI #1", gfci_afci: "Device GFCI", confidence: "PHOTO-VERIFIED", notes: "QO 10kA" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-GAR", building_id: "STR-01", panel_location: "Attached Garage", main_amps: "100A Est", breaker_slot: "17-19", circuit_amps: "30", poles: "2", wire_gauge_type: "10/3 NM-B", routing_method: "Crawlspace", load_description: "Laundry 240V 30A Electric Clothes Dryer", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "2-pole 30A QO" },
  { meter_id: "MTR-01", panel_id: "PNL-STR01-GAR", building_id: "STR-01", panel_location: "Attached Garage", main_amps: "100A Est", breaker_slot: "20", circuit_amps: "20", poles: "1", wire_gauge_type: "12/2 NM-B", routing_method: "Crawlspace", load_description: "Dedicated Laundry Washing Machine Outlet", gfci_afci: "None", confidence: "PHOTO-VERIFIED", notes: "Slots 21-24 spare" },
  { meter_id: "MTR-02", panel_id: "PNL-STR08-MAIN", building_id: "STR-08", panel_location: "Building 7 (40x144) SE Gable", main_amps: "100A Est", breaker_slot: "MAIN", circuit_amps: "100", poles: "2", wire_gauge_type: "Overhead Triplex", routing_method: "M-66 Drop", load_description: "Dedicated 2nd GLE Meter (#609501003) & Bldg 7 Service", gfci_afci: "None", confidence: "VERIFIED-PHOTO", notes: "SE gable weatherhead" }
];

const FALLBACK_WATER_ROWS = [
  { run_id: "BLD-01", network_color: "Blue", zone: "Buildings", from_node: "Wellhead (140ft)", to_node: "STR-01 House Well Alcove", pipe_material_est: "Poly / Copper", diameter_est: "1 in", depth_ft_est: "5.0", outlet_type: "Main Manifold + Blowout Port", fall_2026_winterized: "No", winterized_date: "", confidence: "VERIFIED", notes: "40-50 PSI air blowout port in NW basement alcove" },
  { run_id: "BLD-02", network_color: "Blue", zone: "Buildings", from_node: "STR-01 House", to_node: "STR-02 Building 4", pipe_material_est: "Black Poly", diameter_est: "1 in", depth_ft_est: "4.5", outlet_type: "Interior Manifold", fall_2026_winterized: "No", winterized_date: "", confidence: "REPORTED", notes: "West trunk hub feeding Bldg 4 & branching SW" },
  { run_id: "BLD-05", network_color: "Blue", zone: "Buildings", from_node: "STR-04 Bldg 2", to_node: "STR-03 Building 1", pipe_material_est: "Black Poly", diameter_est: "1 in", depth_ft_est: "4.5", outlet_type: "Center-Post Frost-Free Hydrant", fall_2026_winterized: "Yes", winterized_date: "2026-11-29", confidence: "VERIFIED", notes: "Feeds overhead PVC rafter line" },
  { run_id: "BLD-08", network_color: "Blue", zone: "Buildings", from_node: "STR-07 Bldg 6", to_node: "STR-08 Building 7", pipe_material_est: "Black Poly", diameter_est: "1 in", depth_ft_est: "4.5", outlet_type: "Frost-Free Hydrant w/ Y-Splitter", fall_2026_winterized: "Yes", winterized_date: "2026-11-29", confidence: "VERIFIED", notes: "Only hydrant w/ Y-splitter" },
  { run_id: "SP-TRUNK", network_color: "Red", zone: "South Pasture", from_node: "STR-03 Bldg 1", to_node: "South Pasture E-W Alley", pipe_material_est: "Black Poly", diameter_est: "1 in", depth_ft_est: "2.5", outlet_type: "Main Pasture Header", fall_2026_winterized: "No", winterized_date: "", confidence: "ORTHO + MAP", notes: "Shallow 2.5' pasture trunk — blowout required before hard freeze" },
  { run_id: "SP-01", network_color: "Red", zone: "South Pasture", from_node: "SP-TRUNK (W=60)", to_node: "East M-66 Fence Lateral", pipe_material_est: "Black Poly", diameter_est: "3/4-1 in", depth_ft_est: "2.5", outlet_type: "Pasture Riser(s)", fall_2026_winterized: "No", winterized_date: "", confidence: "ORTHO + MAP", notes: "Verify riser valve shutoff" },
  { run_id: "NP-04", network_color: "Red", zone: "North Pasture", from_node: "NP-TRUNK (W=886)", to_node: "Far-West North Lateral", pipe_material_est: "Black Poly", diameter_est: "1 in", depth_ft_est: "2.0", outlet_type: "Open 1in Black Poly Riser", fall_2026_winterized: "N/A (Isolated)", winterized_date: "", confidence: "FIELD VERIFIED", notes: "Open line @ N~1150; cap/valve before reconnecting" }
];

let _utilActiveTab = "panels"; // "panels" | "nec" | "water"
let _utilSelectedPanel = "PNL-STR01-MAIN";
let _utilWaterFilter = "ALL";
let _utilNecOpts = {
  serviceAmps: 200,
  sqft: 4076,
  smallApplianceCkts: 3,
  laundryCkts: 1,
  appliancesVa: 22100,
  hvacVa: 3600,
  extraEvVa: 0,
  includeScenarioLoads: true
};

function getUtilRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function getPanelEditsList() {
  const root = getUtilRoot();
  if (!Array.isArray(root.__panelCircuitEdits)) {
    try {
      if (typeof localStorage !== "undefined") {
        const arr = JSON.parse(localStorage.getItem(PANEL_EDITS_STORAGE_KEY) || "[]");
        root.__panelCircuitEdits = Array.isArray(arr) ? arr : [];
      } else {
        root.__panelCircuitEdits = [];
      }
    } catch (e) {
      root.__panelCircuitEdits = [];
    }
  }
  return root.__panelCircuitEdits;
}

function savePanelEditsList(list) {
  const clean = Array.isArray(list) ? list : [];
  const root = getUtilRoot();
  root.__panelCircuitEdits = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PANEL_EDITS_STORAGE_KEY, JSON.stringify(clean));
  } catch (e) {}
  if (typeof root.__persistPanelEdits === "function") root.__persistPanelEdits(clean);
}

function getWaterWinterStateList() {
  const root = getUtilRoot();
  if (!Array.isArray(root.__waterWinterState)) {
    try {
      if (typeof localStorage !== "undefined") {
        const arr = JSON.parse(localStorage.getItem(WATER_STATE_STORAGE_KEY) || "[]");
        root.__waterWinterState = Array.isArray(arr) ? arr : [];
      } else {
        root.__waterWinterState = [];
      }
    } catch (e) {
      root.__waterWinterState = [];
    }
  }
  return root.__waterWinterState;
}

function saveWaterWinterStateList(list) {
  const clean = Array.isArray(list) ? list : [];
  const root = getUtilRoot();
  root.__waterWinterState = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(WATER_STATE_STORAGE_KEY, JSON.stringify(clean));
  } catch (e) {}
  if (typeof root.__persistWaterState === "function") root.__persistWaterState(clean);
}

function getRawPanelsData() {
  const root = getUtilRoot();
  if (Array.isArray(root.__drivePanelsRows) && root.__drivePanelsRows.length > 0) {
    return { rows: root.__drivePanelsRows, isLive: true };
  }
  return { rows: FALLBACK_PANELS_ROWS, isLive: false };
}

function getRawWaterData() {
  const root = getUtilRoot();
  if (Array.isArray(root.__driveWaterRows) && root.__driveWaterRows.length > 0) {
    return { rows: root.__driveWaterRows, isLive: true };
  }
  return { rows: FALLBACK_WATER_ROWS, isLive: false };
}

function parseLeadingSlotNum(slotStr) {
  const m = String(slotStr || "").match(/\d+/);
  return m ? parseInt(m[0], 10) : 999;
}

function getMergedPanelCircuits(rawRows, editsInput) {
  const rows = Array.isArray(rawRows) ? rawRows : getRawPanelsData().rows;
  const edits = Array.isArray(editsInput) ? editsInput : getPanelEditsList();
  const editByKey = new Map();
  edits.forEach(e => {
    if (e && e.panelId && e.slot) editByKey.set(`${e.panelId}::${e.slot}`, e);
  });

  const panelMap = new Map();
  const ensurePanel = (r) => {
    const pid = r.panel_id || r.panelId || "PNL-UNKNOWN";
    if (!panelMap.has(pid)) {
      panelMap.set(pid, {
        panelId: pid,
        meterId: r.meter_id || "MTR-01",
        buildingId: r.building_id || "STR-01",
        location: r.panel_location || "",
        mainAmps: r.main_amps || "TBD",
        headerRow: null,
        circuits: [],
        oddSlots: [],
        evenSlots: [],
        gfciCount: 0,
        twoPoleCount: 0,
        isFpeHazard: false
      });
    }
    return panelMap.get(pid);
  };

  const seenKeys = new Set();
  rows.forEach(r => {
    const grp = ensurePanel(r);
    const slot = String(r.breaker_slot || "");
    if (/MAIN/i.test(slot)) {
      grp.headerRow = r;
      if (/FPE|Federal Pacific|Stab-Lok/i.test(`${r.load_description || ""} ${r.notes || ""}`)) {
        grp.isFpeHazard = true;
      }
      return;
    }
    const key = `${grp.panelId}::${slot}`;
    seenKeys.add(key);
    const ov = editByKey.get(key);
    const merged = {
      slot,
      slotNum: parseLeadingSlotNum(slot),
      amps: (ov && ov.amps) ? ov.amps : (r.circuit_amps || "15"),
      poles: (ov && ov.poles) ? ov.poles : (r.poles || "1"),
      wire: (ov && ov.wire) ? ov.wire : (r.wire_gauge_type || ""),
      desc: (ov && ov.desc) ? ov.desc : (r.load_description || ""),
      gfci: (ov && ov.gfci) ? ov.gfci : (r.gfci_afci || "None"),
      notes: (ov && ov.notes) ? ov.notes : (r.notes || ""),
      edited: Boolean(ov)
    };
    grp.circuits.push(merged);
  });

  // Also include user-added custom circuits that weren't in CSV
  edits.forEach(e => {
    if (!e || !e.panelId || !e.slot) return;
    const key = `${e.panelId}::${e.slot}`;
    if (seenKeys.has(key)) return;
    const grp = ensurePanel({ panel_id: e.panelId, building_id: e.panelId.includes("STR08") ? "STR-08" : "STR-01" });
    grp.circuits.push({
      slot: String(e.slot),
      slotNum: parseLeadingSlotNum(e.slot),
      amps: e.amps || "20",
      poles: e.poles || "1",
      wire: e.wire || "12/2 NM-B",
      desc: e.desc || "Traced Circuit",
      gfci: e.gfci || "None",
      notes: e.notes || "User traced circuit",
      edited: true
    });
  });

  for (const grp of panelMap.values()) {
    if (grp.panelId === "PNL-STR01-MAIN") grp.isFpeHazard = true;
    grp.circuits.sort((a, b) => a.slotNum - b.slotNum || a.slot.localeCompare(b.slot));
    grp.circuits.forEach(c => {
      if (String(c.poles) === "2") grp.twoPoleCount++;
      if (c.gfci && c.gfci !== "None") grp.gfciCount++;
      if (c.slotNum % 2 === 1) grp.oddSlots.push(c);
      else grp.evenSlots.push(c);
    });
  }
  return panelMap;
}

function estimateActiveScenarioAddedVa(scen) {
  const sc = scen || (typeof getActiveScenario === "function" ? getActiveScenario() : null);
  if (!sc || sc.locked || !Array.isArray(sc.elements)) return 0;
  let va = 0;
  sc.elements.forEach(el => {
    if (el.tool === "device") {
      va += /240V|50A/i.test(el.spec || "") ? 12000 : 360;
    } else if (el.tool === "light") {
      va += 150;
    } else if (el.tool === "hvac_unit") {
      va += /Dehum|Mini-Split|Heater/i.test(el.spec || "") ? 2400 : 800;
    }
  });
  return va;
}

function computeNec220LoadCalc(opts) {
  const o = opts || {};
  const serviceAmps = Math.max(60, Number(o.serviceAmps) || 200);
  const sqft = Math.max(400, Number(o.sqft) || 4076);
  const smallApp = Math.max(2, Number(o.smallApplianceCkts) || 3);
  const laundry = Math.max(1, Number(o.laundryCkts) || 1);
  const appliancesVa = Math.max(0, Number(o.appliancesVa !== undefined ? o.appliancesVa : 22100));
  const hvacVa = Math.max(0, Number(o.hvacVa !== undefined ? o.hvacVa : 3600));
  const extraEvVa = Math.max(0, Number(o.extraEvVa) || 0);
  const scenarioAddedVa = Math.max(0, Number(o.scenarioAddedVa) || 0);

  const generalLightingVa = sqft * 3;
  const branchLoadVa = (smallApp + laundry) * 1500;
  const rawGeneralVa = generalLightingVa + branchLoadVa + appliancesVa;
  const firstTenK = Math.min(10000, rawGeneralVa);
  const remainderFortyPct = Math.max(0, rawGeneralVa - 10000) * 0.40;
  const generalDemandVa = Math.round(firstTenK + remainderFortyPct);

  const totalDemandVa = Math.round(generalDemandVa + hvacVa + extraEvVa + scenarioAddedVa);
  const demandAmps = Number((totalDemandVa / 240).toFixed(1));
  const utilizationPct = Number(((demandAmps / serviceAmps) * 100).toFixed(1));
  const status = utilizationPct > 90 ? "OVERLOAD" : (utilizationPct > 80 ? "TIGHT" : "PASS");

  return {
    serviceAmps,
    sqft,
    rawGeneralVa,
    generalDemandVa,
    hvacVa,
    extraEvVa,
    scenarioAddedVa,
    totalDemandVa,
    demandAmps,
    utilizationPct,
    status
  };
}

function getMergedWaterRuns(rawRows, stateInput) {
  const rows = Array.isArray(rawRows) ? rawRows : getRawWaterData().rows;
  const saved = Array.isArray(stateInput) ? stateInput : getWaterWinterStateList();
  const stateMap = new Map();
  saved.forEach(s => { if (s && s.runId) stateMap.set(s.runId, s); });

  let winterizedCount = 0, shallowFreezeRiskCount = 0, isolatedCount = 0, activeUnwinterizedCount = 0;
  const runs = rows.map(r => {
    const runId = r.run_id || "";
    const ov = stateMap.get(runId);
    const baseWin = String(r.fall_2026_winterized || "");
    const isolated = /isolat/i.test(baseWin);
    const winterized = ov ? Boolean(ov.winterized) : /^yes/i.test(baseWin);
    const date = (ov && ov.date) ? ov.date : (r.winterized_date || "");
    const psi = (ov && ov.psi) ? ov.psi : "";
    const depthFt = parseFloat(r.depth_ft_est || "4.5") || 4.5;
    const freezeRisk = !winterized && !isolated && depthFt <= 3.0;

    if (isolated) isolatedCount++;
    else if (winterized) winterizedCount++;
    else activeUnwinterizedCount++;
    if (freezeRisk) shallowFreezeRiskCount++;

    return {
      runId,
      networkColor: r.network_color || "Blue",
      zone: r.zone || "",
      fromNode: r.from_node || "",
      toNode: r.to_node || "",
      material: `${r.diameter_est || ""} ${r.pipe_material_est || ""}`.trim(),
      depthFt,
      outletType: r.outlet_type || "",
      notes: r.notes || "",
      winterized,
      isolated,
      freezeRisk,
      date,
      psi
    };
  });

  return {
    runs,
    totalRuns: runs.length,
    winterizedCount,
    activeUnwinterizedCount,
    shallowFreezeRiskCount,
    isolatedCount
  };
}

function buildPrintablePanelDirectoryHtml(panelInfo) {
  const p = panelInfo || { panelId: "PNL-UNKNOWN", meterId: "", location: "", mainAmps: "", oddSlots: [], evenSlots: [] };
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const maxRows = Math.max(p.oddSlots.length, p.evenSlots.length, 6);
  let rowsHtml = "";
  for (let i = 0; i < maxRows; i++) {
    const l = p.oddSlots[i];
    const r = p.evenSlots[i];
    rowsHtml += `<tr>
      <td>${l ? `${esc(l.slot)} · ${esc(l.amps)}A${l.poles === "2" ? " 2P" : ""}` : ""}</td>
      <td>${l ? esc(l.desc) : ""}</td>
      <td>${r ? esc(r.desc) : ""}</td>
      <td>${r ? `${esc(r.slot)} · ${esc(r.amps)}A${r.poles === "2" ? " 2P" : ""}` : ""}</td>
    </tr>`;
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.panelId)} Directory</title>
<style>body{font-family:Segoe UI,sans-serif;padding:24px;color:#0f172a;}table{width:100%;border-collapse:collapse;margin-top:12px;}th,td{border:1px solid #334155;padding:6px 8px;font-size:12px;}th{background:#e2e8f0;}</style>
</head><body>
<h2>${esc(p.panelId)} — Electrical Panel Door Directory (7214 S M-66 Hwy)</h2>
<div>Meter: <strong>${esc(p.meterId)}</strong> · Main: <strong>${esc(p.mainAmps)}</strong> · Location: ${esc(p.location)}</div>
<table><thead><tr><th>Left Ckt</th><th>Load Description</th><th>Load Description</th><th>Right Ckt</th></tr></thead><tbody>${rowsHtml}</tbody></table>
</body></html>`;
}

// ============================================================================
// Modal Controllers & Renderers (#utilities-modal)
// ============================================================================
function escUtil(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function openUtilitiesModal(initialTab) {
  const modal = document.getElementById("utilities-modal");
  if (!modal) return;
  if (initialTab) _utilActiveTab = initialTab;
  modal.style.display = "flex";
  renderUtilitiesModal();
}

function closeUtilitiesModal() {
  const modal = document.getElementById("utilities-modal");
  if (modal) modal.style.display = "none";
}

function setUtilitiesTab(tab) {
  _utilActiveTab = ["panels", "nec", "water"].includes(tab) ? tab : "panels";
  renderUtilitiesModal();
}

function selectUtilPanelUI(panelId) {
  _utilSelectedPanel = panelId;
  renderUtilitiesModal();
}

function setUtilWaterFilterUI(flt) {
  _utilWaterFilter = flt || "ALL";
  renderUtilitiesModal();
}

function saveCustomPanelCircuitUI() {
  const box = document.getElementById("util-body");
  if (!box) return;
  const slot = box.querySelector("#util-add-slot")?.value.trim();
  const amps = box.querySelector("#util-add-amps")?.value.trim() || "20";
  const poles = box.querySelector("#util-add-poles")?.value || "1";
  const wire = box.querySelector("#util-add-wire")?.value.trim() || "12/2 NM-B";
  const desc = box.querySelector("#util-add-desc")?.value.trim();
  if (!slot || !desc) return;
  const list = [...getPanelEditsList()];
  const id = `${_utilSelectedPanel}::${slot}`;
  const idx = list.findIndex(x => x.id === id);
  const rec = { id, panelId: _utilSelectedPanel, slot, amps, poles, wire, desc, gfci: "None", notes: "Logged via Studio" };
  if (idx >= 0) list[idx] = rec;
  else list.push(rec);
  savePanelEditsList(list);
  renderUtilitiesModal();
}

function flyToUtilBuildingUI(buildingId, enableXray) {
  closeUtilitiesModal();
  if (enableXray && typeof state !== "undefined" && state.layers && !state.layers.xrayGround) {
    if (typeof toggleLayer === "function") toggleLayer("xrayGround", true);
    const chk = document.getElementById("chk-xray-ground");
    if (chk) chk.checked = true;
  }
  if (typeof selectItem === "function") selectItem(buildingId || "STR-01", true);
}

function printPanelDirectoryUI() {
  const panelMap = getMergedPanelCircuits();
  const info = panelMap.get(_utilSelectedPanel);
  if (!info) return;
  const html = buildPrintablePanelDirectoryHtml(info);
  const fname = `${_utilSelectedPanel.replace(/[^A-Za-z0-9_-]/g, "_")}_Directory.html`;
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(fname, html, "text/html", "Utilities");
  }
}

function updateNecInputUI(field, val, isBool = false) {
  _utilNecOpts[field] = isBool ? Boolean(val) : (parseFloat(val) || 0);
  renderUtilitiesModal();
}

function toggleWaterRunWinterizedUI(runId, checked) {
  const list = [...getWaterWinterStateList()];
  const idx = list.findIndex(x => x.runId === runId);
  const today = new Date().toISOString().slice(0, 10);
  const prev = idx >= 0 ? list[idx] : { id: runId, runId, psi: "45" };
  const rec = Object.assign({}, prev, {
    id: runId,
    runId,
    winterized: Boolean(checked),
    date: checked ? (prev.date || today) : ""
  });
  if (idx >= 0) list[idx] = rec;
  else list.push(rec);
  saveWaterWinterStateList(list);
  renderUtilitiesModal();
}

function exportWaterWinterCsvUI() {
  const wData = getMergedWaterRuns();
  const qFn = (v) => {
    const s = String(v == null ? "" : v).replace(/\r?\n/g, " ").trim();
    return (s.indexOf(",") !== -1 || s.indexOf('"') !== -1) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [["Run ID", "Network", "Zone", "From", "To", "Pipe", "Depth (ft)", "Winterized", "Freeze Risk", "Blowout Date", "Notes"].map(qFn).join(",")];
  wData.runs.forEach(r => {
    lines.push([r.runId, r.networkColor, r.zone, r.fromNode, r.toNode, r.material, r.depthFt, r.winterized ? "YES" : (r.isolated ? "ISOLATED" : "NO"), r.freezeRisk ? "HIGH RISK" : "OK", r.date, r.notes].map(qFn).join(","));
  });
  const today = new Date().toISOString().slice(0, 10);
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`7214_M66_Water_Winterization_${today}.csv`, lines.join("\r\n"), "Utilities");
  }
}

function renderUtilitiesModal() {
  const badgeEl = document.getElementById("util-source-badge");
  const body = document.getElementById("util-body");
  if (!body) return;

  ["panels", "nec", "water"].forEach(t => {
    document.getElementById(`util-tab-${t}`)?.setAttribute("data-active", _utilActiveTab === t ? "true" : "false");
  });

  const rawPanels = getRawPanelsData();
  const rawWater = getRawWaterData();
  const isLive = rawPanels.isLive || rawWater.isLive;
  if (badgeEl) {
    badgeEl.textContent = isLive ? "Drive CSV Live" : "Preview Dataset";
    badgeEl.className = `equip-badge ${isLive ? "ACTIVE" : "MAINTENANCE"}`;
  }

  if (_utilActiveTab === "panels") {
    const panelMap = getMergedPanelCircuits(rawPanels.rows);
    const panelIds = Array.from(panelMap.keys());
    if (!panelMap.has(_utilSelectedPanel) && panelIds.length) _utilSelectedPanel = panelIds[0];
    const p = panelMap.get(_utilSelectedPanel);

    const pillsHtml = panelIds.map(pid => {
      const pi = panelMap.get(pid);
      return `<button class="ot-chip" data-active="${pid === _utilSelectedPanel}" onclick="selectUtilPanelUI('${escUtil(pid)}')">${pi.isFpeHazard ? "⚠ " : "⚡ "}${escUtil(pid)} (${pi.circuits.length})</button>`;
    }).join("");

    const hazardHtml = p && p.isFpeHazard
      ? `<div class="equip-row" style="border-color:#ef4444;">
          <div style="font-weight:700; color:#f87171;">SAFETY PRIORITY: Vintage Federal Pacific Electric (FPE Stab-Lok) Panel</div>
          <div class="equip-meta">Slated for replacement in WP-10-01 / PRJ-2026-19 -> 200A Square D QO Copper-Bus Main Panel.</div>
        </div>`
      : "";

    const renderSide = (arr, sideTitle) => `
      <div class="equip-row">
        <div style="font-weight:700; color:#38bdf8; margin-bottom:4px;">${sideTitle} (${arr.length} ckts)</div>
        ${arr.map(c => `
          <div style="display:flex; align-items:center; gap:6px; padding:4px 0; border-bottom:1px solid var(--border); font-size:12px;">
            <span class="gap-chip" style="min-width:50px; text-align:center;">#${escUtil(c.slot)}</span>
            <span class="equip-badge ${String(c.poles) === "2" ? "MAINTENANCE" : "ACTIVE"}">${escUtil(c.amps)}A${String(c.poles) === "2" ? "·2P" : ""}</span>
            <span style="flex:1; min-width:0;"><strong>${escUtil(c.desc)}</strong> <span class="equip-meta">${escUtil(c.wire)}${c.gfci && c.gfci !== "None" ? ` · ${escUtil(c.gfci)}` : ""}</span></span>
          </div>`).join("") || `<div class="equip-meta">No circuits logged on this bus side.</div>`}
      </div>`;

    body.innerHTML = `
      <div class="equip-row">
        <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center; justify-content:space-between;">
          <div style="display:flex; flex-wrap:wrap; gap:5px;">${pillsHtml}</div>
          <div style="display:flex; gap:5px;">
            <button class="ot-chip" onclick="flyToUtilBuildingUI('${escUtil(p ? p.buildingId : "STR-01")}', false)">Fly 3D</button>
            <button class="ot-chip" data-active="true" onclick="printPanelDirectoryUI()">Print Panel Card</button>
          </div>
        </div>
        ${p ? `<div class="equip-meta" style="margin-top:4px;">${p.headerRow && p.headerRow.load_description ? `<strong>${escUtil(p.headerRow.load_description)}</strong> · ` : ""}Meter: <strong>${escUtil(p.meterId)}</strong> · Main: <strong>${escUtil(p.mainAmps)}</strong> · Location: ${escUtil(p.location)} · ${p.twoPoleCount} 2-Pole · ${p.gfciCount} GFCI</div>` : ""}
      </div>
      ${hazardHtml}
      ${p ? `<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">${renderSide(p.oddSlots, "Left Bus (Odd Slots)")}${renderSide(p.evenSlots, "Right Bus (Even Slots)")}</div>` : ""}
      <div class="equip-row">
        <div style="font-weight:700; margin-bottom:4px;">Log / Update Traced Circuit in ${escUtil(_utilSelectedPanel)}</div>
        <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
          <input id="util-add-slot" type="text" class="build-input" style="width:74px;" placeholder="Slot #" />
          <input id="util-add-amps" type="text" class="build-input" style="width:66px;" value="20" placeholder="Amps" />
          <select id="util-add-poles" class="build-select" style="width:76px;"><option value="1">1-Pole</option><option value="2">2-Pole</option></select>
          <input id="util-add-wire" type="text" class="build-input" style="width:110px;" value="12/2 NM-B" placeholder="Wire" />
          <input id="util-add-desc" type="text" class="build-input" style="flex:1; min-width:160px;" placeholder="Load description (e.g., Well House GFI Outlets)" />
          <button id="btn-util-add-ckt" class="hdr-btn" data-active="true" onclick="saveCustomPanelCircuitUI()">Save Circuit</button>
        </div>
      </div>`;
    return;
  }

  if (_utilActiveTab === "nec") {
    const scen = typeof getActiveScenario === "function" ? getActiveScenario() : null;
    const scenVa = _utilNecOpts.includeScenarioLoads ? estimateActiveScenarioAddedVa(scen) : 0;
    const calc = computeNec220LoadCalc(Object.assign({}, _utilNecOpts, { scenarioAddedVa: scenVa }));
    const barColor = calc.status === "OVERLOAD" ? "#ef4444" : (calc.status === "TIGHT" ? "#f59e0b" : "#10b981");
    const pctClamped = Math.min(100, calc.utilizationPct);

    body.innerHTML = `
      <div class="equip-row" style="border-color:${barColor};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <strong style="font-size:14px;">NEC Article 220.82 Optional Service Load Calculation</strong>
            <div class="equip-meta">Evaluates main service utilization including 100% of first 10kVA + 40% remainder + HVAC + EV/Shop loads.</div>
          </div>
          <span id="nec-status-badge" class="equip-badge ${calc.status === "OVERLOAD" ? "SAFETY" : (calc.status === "TIGHT" ? "MAINTENANCE" : "ACTIVE")}">${calc.status} · ${calc.utilizationPct}%</span>
        </div>
        <div style="height:12px; border-radius:999px; background:var(--card); border:1px solid var(--border); overflow:hidden; margin:6px 0;">
          <div style="width:${pctClamped}%; height:100%; background:${barColor}; transition:width 0.15s;"></div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">
          <div class="insp-card" style="margin:0;"><div class="insp-label">Calculated Demand</div><div class="insp-val" id="nec-demand-amps">${calc.demandAmps} A @ 240V</div></div>
          <div class="insp-card" style="margin:0;"><div class="insp-label">Total Demand VA</div><div class="insp-val">${calc.totalDemandVa.toLocaleString()} VA</div></div>
          <div class="insp-card" style="margin:0;"><div class="insp-label">Service Rating</div><div class="insp-val">${calc.serviceAmps} A</div></div>
          <div class="insp-card" style="margin:0;"><div class="insp-label">Active 3D Scenario Load</div><div class="insp-val">+${calc.scenarioAddedVa.toLocaleString()} VA</div></div>
        </div>
      </div>
      <div class="equip-row">
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px;">
          <label><span class="equip-meta">Main Service Size (Amps)</span>
            <select id="nec-service-select" class="build-select" onchange="updateNecInputUI('serviceAmps', this.value)">
              ${[100, 125, 200, 400].map(a => `<option value="${a}" ${_utilNecOpts.serviceAmps === a ? "selected" : ""}>${a}A Service${a === 100 ? " (Est. FPE Legacy)" : (a === 200 ? " (WP-10-01 Upgrade)" : "")}</option>`).join("")}
            </select>
          </label>
          <label><span class="equip-meta">EV Charger / Welder Add (VA)</span>
            <select id="nec-ev-select" class="build-select" onchange="updateNecInputUI('extraEvVa', this.value)">
              <option value="0" ${_utilNecOpts.extraEvVa === 0 ? "selected" : ""}>None (0 VA)</option>
              <option value="7200" ${_utilNecOpts.extraEvVa === 7200 ? "selected" : ""}>30A Dryer/Shop (7,200 VA)</option>
              <option value="12000" ${_utilNecOpts.extraEvVa === 12000 ? "selected" : ""}>50A NEMA 14-50 EV/Welder (12,000 VA)</option>
              <option value="19200" ${_utilNecOpts.extraEvVa === 19200 ? "selected" : ""}>Dual 50A EV + Shop Sub-Panel (19,200 VA)</option>
            </select>
          </label>
          <label><span class="equip-meta">Conditioned Area (Sq Ft)</span>
            <input type="number" step="50" min="800" class="build-input" value="${_utilNecOpts.sqft}" onchange="updateNecInputUI('sqft', this.value)" />
          </label>
        </div>
        <label class="chk-line" style="margin-top:6px;">
          <span>Include electrical additions from active 3D Scenario (${escUtil(scen ? scen.name : "None")})</span>
          <input type="checkbox" ${_utilNecOpts.includeScenarioLoads ? "checked" : ""} onchange="updateNecInputUI('includeScenarioLoads', this.checked, true)" />
        </label>
      </div>`;
    return;
  }

  const wData = getMergedWaterRuns(rawWater.rows);
  const filteredRuns = wData.runs.filter(r => {
    if (_utilWaterFilter === "BLUE") return /blue/i.test(r.networkColor);
    if (_utilWaterFilter === "SP") return /south pasture/i.test(r.zone);
    if (_utilWaterFilter === "NP") return /north pasture/i.test(r.zone);
    if (_utilWaterFilter === "NEED") return !r.winterized && !r.isolated;
    return true;
  });

  body.innerHTML = `
    <div class="equip-row" style="border-color:${wData.shallowFreezeRiskCount > 0 ? "#ef4444" : "#10b981"};">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <strong style="font-size:14px;">Buried Water Runs &amp; Fall Winterization Console</strong>
          <div id="water-summary-stat" class="equip-meta">${wData.winterizedCount} Winterized · ${wData.activeUnwinterizedCount} Active/Open · ${wData.isolatedCount} Isolated · <strong style="color:${wData.shallowFreezeRiskCount > 0 ? "#f87171" : "#10b981"};">${wData.shallowFreezeRiskCount} Shallow Freeze Risk (≤3.0')</strong></div>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button class="ot-chip" data-active="${_utilWaterFilter === "ALL"}" onclick="setUtilWaterFilterUI('ALL')">All (${wData.totalRuns})</button>
          <button class="ot-chip" data-active="${_utilWaterFilter === "BLUE"}" onclick="setUtilWaterFilterUI('BLUE')">Blue Lines</button>
          <button class="ot-chip" data-active="${_utilWaterFilter === "SP"}" onclick="setUtilWaterFilterUI('SP')">S Pasture</button>
          <button class="ot-chip" data-active="${_utilWaterFilter === "NP"}" onclick="setUtilWaterFilterUI('NP')">N Pasture</button>
          <button class="ot-chip" data-active="${_utilWaterFilter === "NEED"}" onclick="setUtilWaterFilterUI('NEED')">Needs Blowout (${wData.activeUnwinterizedCount})</button>
          <button class="ot-chip" onclick="exportWaterWinterCsvUI()">Export CSV</button>
        </div>
      </div>
    </div>
    ${filteredRuns.map(r => `
      <div class="equip-row">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="equip-badge ${r.winterized ? "ACTIVE" : (r.freezeRisk ? "SAFETY" : "MAINTENANCE")}">${r.winterized ? "WINTERIZED" : (r.isolated ? "ISOLATED" : (r.freezeRisk ? "FREEZE RISK" : "ACTIVE"))}</span>
            <span class="gap-chip">${escUtil(r.runId)}</span>
            <strong>${escUtil(r.fromNode)} &rarr; ${escUtil(r.toNode)}</strong>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer; font-size:12px;">
              <input type="checkbox" ${r.winterized ? "checked" : ""} onchange="toggleWaterRunWinterizedUI('${escUtil(r.runId)}', this.checked)" />
              <span>Blown Out${r.date ? ` (${escUtil(r.date)})` : ""}</span>
            </label>
            <button class="ot-chip" onclick="flyToUtilBuildingUI('${escUtil((r.toNode.match(/STR-\d+/) || ["STR-01"])[0])}', true)">Water X-Ray 3D</button>
          </div>
        </div>
        <div class="equip-meta">${escUtil(r.networkColor)} Network · ${escUtil(r.zone)} · ${escUtil(r.material)} @ ${r.depthFt}' depth · ${escUtil(r.outletType)}</div>
        ${r.notes ? `<div style="font-size:11.5px; color:var(--foreground);">${escUtil(r.notes)}</div>` : ""}
      </div>`).join("")}`;
}

if (typeof window !== "undefined") {
  window.__twinUtilitiesApi = {
    FALLBACK_PANELS_ROWS,
    FALLBACK_WATER_ROWS,
    getMergedPanelCircuits,
    computeNec220LoadCalc,
    estimateActiveScenarioAddedVa,
    getMergedWaterRuns,
    buildPrintablePanelDirectoryHtml,
    openUtilitiesModal,
    closeUtilitiesModal
  };
}
