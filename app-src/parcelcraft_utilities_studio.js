// ============================================================================
// PART 6: UTILITIES COMMAND CENTER — ELECTRICAL PANELS, NEC 220 LOAD & WATER
//   Reads live Drive `panels-circuits.csv` & `buried-water-runs.csv`
//   Persists traced circuit edits (`PanelCircuitEdits.json`) & blowout log (`WaterWinterization.json`)
// ============================================================================

const PANEL_EDITS_STORAGE_KEY = "parcelcraft_panel_edits_v1";
const WATER_STATE_STORAGE_KEY = "parcelcraft_water_state_v1";
const ACCOUNTS_STORAGE_KEY = "parcelcraft_accounts_v1";
const LAB_TESTS_STORAGE_KEY = "parcelcraft_lab_tests_v1";

function _utilPropSlug() {
  return (typeof getActivePropertySlug === "function") ? getActivePropertySlug() : "Parcel";
}

function _utilPropTitle() {
  return (typeof getActivePropertyDisplayTitle === "function") ? getActivePropertyDisplayTitle() : "Active Property";
}

const FALLBACK_PANELS_ROWS = [
  { meter_id: "MTR-01", panel_id: "PNL-MAIN-100", building_id: "STR-RES-1", panel_location: "Basement / Utility Wall", main_amps: "100A Legacy", breaker_slot: "MAIN-LUGS", circuit_amps: "100", poles: "2", wire_gauge_type: "SER Feeder", routing_method: "Conduit", load_description: "Legacy Federal Pacific (FPE) 100A Main Panel (Upgrade Priority)", gfci_afci: "None", confidence: "SAMPLE", notes: "Inspect main bus and replace older breaker panels as needed" },
  { meter_id: "MTR-01", panel_id: "PNL-MAIN-100", building_id: "STR-RES-1", panel_location: "Basement / Utility Wall", main_amps: "100A Legacy", breaker_slot: "1", circuit_amps: "15", poles: "1", wire_gauge_type: "14/2 Cu", routing_method: "Floor joists", load_description: "Lighting Branch Circuit", gfci_afci: "None", confidence: "SAMPLE", notes: "Sample circuit" },
  { meter_id: "MTR-01", panel_id: "PNL-MAIN-100", building_id: "STR-RES-1", panel_location: "Basement / Utility Wall", main_amps: "100A Legacy", breaker_slot: "4", circuit_amps: "20", poles: "1", wire_gauge_type: "12/2 NM-B", routing_method: "Floor joists", load_description: "Well Pump / Sump Receptacles", gfci_afci: "GFCI", confidence: "SAMPLE", notes: "" },
  { meter_id: "MTR-01", panel_id: "PNL-MAIN-100", building_id: "STR-RES-1", panel_location: "Basement / Utility Wall", main_amps: "100A Legacy", breaker_slot: "7-9", circuit_amps: "40", poles: "2", wire_gauge_type: "8/3 Cu", routing_method: "Conduit", load_description: "Electric Range / Sub-Feeder", gfci_afci: "None", confidence: "SAMPLE", notes: "" },
  { meter_id: "MTR-01", panel_id: "PNL-GAR-SUB", building_id: "STR-GAR-1", panel_location: "Detached Garage East Wall", main_amps: "100A Sub", breaker_slot: "MAIN-LUGS", circuit_amps: "100", poles: "2", wire_gauge_type: "SER Feeder", routing_method: "Trench Conduit", load_description: "Square D QO 100A Shop Sub-Panel", gfci_afci: "Visi-Trip", confidence: "SAMPLE", notes: "Modern copper bus" },
  { meter_id: "MTR-01", panel_id: "PNL-GAR-SUB", building_id: "STR-GAR-1", panel_location: "Detached Garage East Wall", main_amps: "100A Sub", breaker_slot: "1", circuit_amps: "20", poles: "1", wire_gauge_type: "12/2 NM-B", routing_method: "EMT Conduit", load_description: "Garage Workbench GFCI Receptacles", gfci_afci: "Device GFCI", confidence: "SAMPLE", notes: "" },
  { meter_id: "MTR-01", panel_id: "PNL-GAR-SUB", building_id: "STR-GAR-1", panel_location: "Detached Garage East Wall", main_amps: "100A Sub", breaker_slot: "17-19", circuit_amps: "30", poles: "2", wire_gauge_type: "10/3 NM-B", routing_method: "EMT Conduit", load_description: "240V Compressor / Dryer Circuit", gfci_afci: "None", confidence: "SAMPLE", notes: "" }
];

const FALLBACK_WATER_ROWS = [
  { run_id: "W-MAIN", network_color: "Blue", utility_type: "water_potable", quality_level: "QL-B", zone: "Main Line", from_node: "Well / Curb Stop", to_node: "Main Residence Utility", pipe_material_est: "Poly / PEX", diameter_est: "1 in", depth_ft_est: "5.0", outlet_type: "Main Shutoff + Blowout Port", fall_2026_winterized: "No", winterized_date: "", confidence: "SAMPLE", notes: "Year-round frost-protected supply trunk" },
  { run_id: "W-GAR", network_color: "Blue", utility_type: "water_potable", quality_level: "QL-C", zone: "Outbuildings", from_node: "Main Residence", to_node: "Detached Garage", pipe_material_est: "Poly", diameter_est: "1 in", depth_ft_est: "4.5", outlet_type: "Frost-Free Hydrant", fall_2026_winterized: "Yes", winterized_date: "2026-11-20", confidence: "SAMPLE", notes: "Deep frost-buried branch" },
  { run_id: "W-YD-1", network_color: "Purple", utility_type: "water_nonpotable", quality_level: "QL-C", zone: "Seasonal Yard", from_node: "Yard Manifold", to_node: "South Garden Hydrant", pipe_material_est: "Black Poly", diameter_est: "1 in", depth_ft_est: "2.5", outlet_type: "Seasonal Riser", fall_2026_winterized: "No", winterized_date: "", confidence: "SAMPLE", notes: "Shallow seasonal line — blowout required before hard freeze" },
  { run_id: "W-YD-2", network_color: "Purple", utility_type: "water_nonpotable", quality_level: "QL-D", zone: "Seasonal Yard", from_node: "South Garden", to_node: "West Paddock Trough", pipe_material_est: "Black Poly", diameter_est: "3/4 in", depth_ft_est: "2.5", outlet_type: "Trough Float Valve", fall_2026_winterized: "No", winterized_date: "", confidence: "SAMPLE", notes: "Drain & air blowout prior to frost" }
];

let _utilActiveTab = "panels"; // "panels" | "water" | "equipment" | "calculators" | "accounts" | "labs"
let _utilElecMode = "panels"; // "panels" | "nec"
let _utilSelectedPanel = "PNL-MAIN-100";
let _utilWaterFilter = "ALL";
let _utilNecOpts = {
  serviceAmps: 200,
  sqft: 2400,
  smallApplianceCkts: 3,
  laundryCkts: 1,
  appliancesVa: 18500,
  hvacVa: 3600,
  extraEvVa: 0,
  includeScenarioLoads: true
};

function getUtilRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _utilAllowLocalCache() {
  return typeof isLocalPropertyCacheAllowed === "function"
    ? isLocalPropertyCacheAllowed()
    : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime());
}

function getPanelEditsList() {
  const root = getUtilRoot();
  if (!Array.isArray(root.__panelCircuitEdits)) {
    if (!_utilAllowLocalCache()) {
      root.__panelCircuitEdits = [];
    } else {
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
  }
  return root.__panelCircuitEdits;
}

function savePanelEditsList(list) {
  const clean = Array.isArray(list) ? list : [];
  const root = getUtilRoot();
  root.__panelCircuitEdits = clean;
  if (_utilAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(PANEL_EDITS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof root.__persistPanelEdits === "function") root.__persistPanelEdits(clean);
}

function getWaterWinterStateList() {
  const root = getUtilRoot();
  if (!Array.isArray(root.__waterWinterState)) {
    if (!_utilAllowLocalCache()) {
      root.__waterWinterState = [];
    } else {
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
  }
  return root.__waterWinterState;
}

function saveWaterWinterStateList(list) {
  const clean = Array.isArray(list) ? list : [];
  const root = getUtilRoot();
  root.__waterWinterState = clean;
  if (_utilAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(WATER_STATE_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof root.__persistWaterState === "function") root.__persistWaterState(clean);
}

const PANELS_ROWS_STORAGE_KEY = "parcelcraft_panels_rows_v1";
const WATER_ROWS_STORAGE_KEY = "parcelcraft_water_rows_v1";

function getRawPanelsData() {
  const root = getUtilRoot();
  const isDesk = typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime();
  if (isDesk) {
    return { rows: Array.isArray(root.__drivePanelsRows) ? root.__drivePanelsRows : [], isLive: true };
  }
  if (Array.isArray(root.__drivePanelsRows) && root.__drivePanelsRows.length > 0) {
    return { rows: root.__drivePanelsRows, isLive: true };
  }
  if (_utilAllowLocalCache()) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PANELS_ROWS_STORAGE_KEY) || "null") : null;
      if (Array.isArray(saved) && saved.length > 0) {
        root.__drivePanelsRows = saved;
        return { rows: saved, isLive: true };
      }
    } catch (e) {}
  }
  return { rows: FALLBACK_PANELS_ROWS, isLive: false };
}

function getEditablePanelsRows() {
  return getRawPanelsData().rows.slice();
}

function saveEditablePanelsRows(rows, persistRemote = true) {
  const root = getUtilRoot();
  const clean = Array.isArray(rows) ? rows : [];
  root.__drivePanelsRows = clean;
  if (_utilAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(PANELS_ROWS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPanelsRows === "function") {
    root.__persistPanelsRows(clean);
  }
  return clean;
}

function getPropertyAccountsList() {
  const root = getUtilRoot();
  if (Array.isArray(root.__propertyAccounts)) return root.__propertyAccounts;
  if (!_utilAllowLocalCache()) {
    root.__propertyAccounts = [];
    return root.__propertyAccounts;
  }
  try {
    const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(ACCOUNTS_STORAGE_KEY) || "null") : null;
    if (Array.isArray(saved)) {
      root.__propertyAccounts = saved;
      return saved;
    }
  } catch (e) {}
  return [];
}

function savePropertyAccountsList(list, persistRemote = true) {
  const root = getUtilRoot();
  const clean = Array.isArray(list) ? list.filter(Boolean) : [];
  root.__propertyAccounts = clean;
  if (_utilAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPropertyAccounts === "function") {
    root.__persistPropertyAccounts(clean);
  }
  return clean;
}

function addOrUpdatePropertyAccount(input) {
  if (!input || (!String(input.provider || "").trim() && !String(input.serviceType || "").trim())) return null;
  const list = [...getPropertyAccountsList()];
  const id = String(input.id || ("ACCT-" + Date.now())).trim();
  const rec = {
    id,
    serviceType: String(input.serviceType || "Utility").trim(),
    provider: String(input.provider || "Provider").trim(),
    accountNumber: String(input.accountNumber || "").trim(),
    meterOrId: String(input.meterOrId || "").trim(),
    planOrRate: String(input.planOrRate || "").trim(),
    monthlyEstUsd: Number(input.monthlyEstUsd || 0) || 0,
    contact: String(input.contact || "").trim(),
    status: String(input.status || "ACTIVE").trim(),
    notes: String(input.notes || "").trim()
  };
  const idx = list.findIndex(x => x.id === id);
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], rec);
  else list.push(rec);
  return savePropertyAccountsList(list);
}

function deletePropertyAccount(id) {
  const list = getPropertyAccountsList().filter(x => x.id !== id);
  return savePropertyAccountsList(list);
}

function getPropertyLabTestsList() {
  const root = getUtilRoot();
  if (Array.isArray(root.__propertyLabTests)) return root.__propertyLabTests;
  if (!_utilAllowLocalCache()) {
    root.__propertyLabTests = [];
    return root.__propertyLabTests;
  }
  try {
    const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(LAB_TESTS_STORAGE_KEY) || "null") : null;
    if (Array.isArray(saved)) {
      root.__propertyLabTests = saved;
      return saved;
    }
  } catch (e) {}
  return [];
}

function savePropertyLabTestsList(list, persistRemote = true) {
  const root = getUtilRoot();
  const clean = Array.isArray(list) ? list.filter(Boolean) : [];
  root.__propertyLabTests = clean;
  if (_utilAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(LAB_TESTS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPropertyLabTests === "function") {
    root.__persistPropertyLabTests(clean);
  }
  return clean;
}

function addOrUpdateLabTest(input) {
  if (!input || (!String(input.labName || "").trim() && !String(input.reportNumber || "").trim() && !String(input.analyteSummary || "").trim())) return null;
  const list = [...getPropertyLabTestsList()];
  const id = String(input.id || ("LAB-" + Date.now())).trim();
  const rec = {
    id,
    sampleType: String(input.sampleType || "Well Water").trim(),
    labName: String(input.labName || "Testing Lab").trim(),
    reportNumber: String(input.reportNumber || "").trim(),
    sampleDate: String(input.sampleDate || new Date().toISOString().slice(0, 10)).trim(),
    overallResult: String(input.overallResult || "PASS").trim().toUpperCase(),
    analyteSummary: String(input.analyteSummary || "").trim(),
    recommendations: String(input.recommendations || "").trim(),
    sourceDoc: String(input.sourceDoc || "").trim()
  };
  const idx = list.findIndex(x => x.id === id);
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], rec);
  else list.push(rec);
  return savePropertyLabTestsList(list);
}

function deleteLabTest(id) {
  const list = getPropertyLabTestsList().filter(x => x.id !== id);
  return savePropertyLabTestsList(list);
}

function addOrUpdatePanelHeader(panelInput) {
  if (!panelInput || !String(panelInput.panel_id || "").trim()) return null;
  const pid = String(panelInput.panel_id).trim().toUpperCase();
  const rows = getEditablePanelsRows();
  const row = {
    id: `HDR-${pid}`,
    meter_id: String(panelInput.meter_id || "MTR-01").trim(),
    panel_id: pid,
    building_id: String(panelInput.building_id || "STR-01").trim(),
    panel_location: String(panelInput.panel_location || "Utility Wall").trim(),
    main_amps: String(panelInput.main_amps || "200A").trim(),
    breaker_slot: "MAIN-LUGS",
    circuit_amps: String(panelInput.main_amps || "200").replace(/[^0-9]/g, "") || "200",
    poles: "2",
    wire_gauge_type: String(panelInput.wire_gauge_type || "4/0 SER").trim(),
    routing_method: String(panelInput.routing_method || "Conduit").trim(),
    load_description: String(panelInput.load_description || `${pid} Distribution Panel`).trim(),
    gfci_afci: String(panelInput.gfci_afci || "None").trim(),
    confidence: "USER-DB",
    notes: String(panelInput.notes || "").trim()
  };
  const next = rows.filter((r) => !((r.panel_id || r.panelId) === pid && String(r.breaker_slot || "").toUpperCase().includes("MAIN")));
  next.unshift(row);
  saveEditablePanelsRows(next, true);
  _utilSelectedPanel = pid;
  return row;
}

function deletePanelById(panelId) {
  const rows = getEditablePanelsRows().filter((r) => (r.panel_id || r.panelId) !== panelId);
  saveEditablePanelsRows(rows, true);
  const nextEdits = getPanelEditsList().filter((e) => e && e.panelId !== panelId);
  savePanelEditsList(nextEdits);
  _utilSelectedPanel = rows[0] ? (rows[0].panel_id || rows[0].panelId) : "";
  return rows.length;
}

function getRawWaterData() {
  const root = getUtilRoot();
  const isDesk = typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime();
  if (isDesk) {
    return { rows: Array.isArray(root.__driveWaterRows) ? root.__driveWaterRows : [], isLive: true };
  }
  if (Array.isArray(root.__driveWaterRows) && root.__driveWaterRows.length > 0) {
    return { rows: root.__driveWaterRows, isLive: true };
  }
  if (_utilAllowLocalCache()) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(WATER_ROWS_STORAGE_KEY) || "null") : null;
      if (Array.isArray(saved) && saved.length > 0) {
        root.__driveWaterRows = saved;
        return { rows: saved, isLive: true };
      }
    } catch (e) {}
  }
  return { rows: FALLBACK_WATER_ROWS, isLive: false };
}

function getEditableWaterRows() {
  return getRawWaterData().rows.slice();
}

function saveEditableWaterRows(rows, persistRemote = true) {
  const root = getUtilRoot();
  const clean = Array.isArray(rows) ? rows : [];
  root.__driveWaterRows = clean;
  if (_utilAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(WATER_ROWS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistWaterRows === "function") {
    root.__persistWaterRows(clean);
  }
  return clean;
}

function addOrUpdateWaterRun(runInput) {
  if (!runInput || !String(runInput.run_id || "").trim()) return null;
  const rid = String(runInput.run_id).trim().toUpperCase();
  const baseRow = {
    id: rid,
    run_id: rid,
    utility_type: String(runInput.utility_type || runInput.utilityType || "").trim(),
    network_color: String(runInput.network_color || "Blue").trim(),
    quality_level: String(runInput.quality_level || runInput.qualityLevel || "QL-C").trim(),
    zone: String(runInput.zone || "Outbuildings").trim(),
    from_node: String(runInput.from_node || "Main Manifold").trim(),
    to_node: String(runInput.to_node || "Yard Hydrant").trim(),
    pipe_material_est: String(runInput.pipe_material_est || "HDPE / PEX").trim(),
    diameter_est: String(runInput.diameter_est || "1 in").trim(),
    depth_ft_est: String(runInput.depth_ft_est || "4.5").trim(),
    outlet_type: String(runInput.outlet_type || "Frost-Free Hydrant").trim(),
    fall_2026_winterized: runInput.winterized ? "Yes" : "No",
    winterized_date: "",
    confidence: String(runInput.quality_level || runInput.qualityLevel || "QL-C").trim(),
    notes: String(runInput.notes || "").trim()
  };
  const norm = typeof normalizeWaterRun811AndAsce === "function" ? normalizeWaterRun811AndAsce(baseRow) : baseRow;
  const row = {
    ...baseRow,
    utility_type: norm.utilityType || baseRow.utility_type || "water_potable",
    network_color: norm.apwaColor || baseRow.network_color,
    quality_level: norm.qualityLevel || baseRow.quality_level
  };
  const next = getEditableWaterRows().filter((r) => (r.run_id || r.id) !== rid);
  next.push(row);
  saveEditableWaterRows(next, true);
  return row;
}

function deleteWaterRunById(runId) {
  const next = getEditableWaterRows().filter((r) => (r.run_id || r.id) !== runId);
  saveEditableWaterRows(next, true);
  return next.length;
}

function saveNewPanelHeaderUI(btnEl) {
  const form = btnEl ? btnEl.closest(".util-add-panel-form") : document.querySelector("#util-body .util-add-panel-form");
  if (!form) return;
  const pid = String(form.querySelector(".up-id")?.value || "").trim();
  if (!pid) return;
  addOrUpdatePanelHeader({
    panel_id: pid,
    meter_id: form.querySelector(".up-meter")?.value || "MTR-01",
    building_id: form.querySelector(".up-bldg")?.value || "STR-01",
    main_amps: form.querySelector(".up-amps")?.value || "200A",
    panel_location: form.querySelector(".up-loc")?.value || "Utility Wall",
    load_description: form.querySelector(".up-desc")?.value || `${pid} Panel`
  });
  renderUtilitiesModal();
}

function deleteSelectedPanelUI(panelId) {
  deletePanelById(panelId);
  renderUtilitiesModal();
}

function saveNewWaterRunUI(btnEl) {
  const form = btnEl ? btnEl.closest(".util-add-water-form") : document.querySelector("#util-body .util-add-water-form");
  if (!form) return;
  const rid = String(form.querySelector(".uw-id")?.value || "").trim();
  if (!rid) return;
  const colOrType = form.querySelector(".uw-col")?.value || "water_potable";
  const qlCode = form.querySelector(".uw-ql")?.value || "QL-C";
  addOrUpdateWaterRun({
    run_id: rid,
    utility_type: colOrType,
    network_color: colOrType,
    quality_level: qlCode,
    from_node: form.querySelector(".uw-from")?.value || "Source",
    to_node: form.querySelector(".uw-to")?.value || "Destination",
    depth_ft_est: form.querySelector(".uw-depth")?.value || "4.5",
    outlet_type: form.querySelector(".uw-outlet")?.value || "Hydrant",
    notes: form.querySelector(".uw-notes")?.value || ""
  });
  renderUtilitiesModal();
}

function deleteWaterRunUI(runId) {
  deleteWaterRunById(runId);
  renderUtilitiesModal();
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
      if (/FPE|Federal Pacific|Zinsco|Challenger|Non-Trip Hazard/i.test(`${r.load_description || ""} ${r.notes || ""}`)) {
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
  const runs = rows.map(rawRow => {
    const r = typeof normalizeWaterRun811AndAsce === "function" ? normalizeWaterRun811AndAsce(rawRow) : rawRow;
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
      utilityType: r.utilityType || "water_potable",
      networkColor: r.apwaColor || r.network_color || "Blue",
      apwaFlagLabel: r.apwaFlagLabel || (r.network_color === "Purple" ? "811 Purple — Seasonal / Irrigation" : "811 Blue — Potable Water"),
      apwaHex: r.apwaHex || "#0284c7",
      legacyNetworkColor: r.legacyNetworkColor || r.network_color || "Blue",
      qualityLevel: r.qualityLevel || "QL-C",
      qualityLabel: r.qualityLabel || "Estimated from Surface Risers / Hydrants (QL-C)",
      digGuidance: r.digGuidance || "Call 811 before digging.",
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
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(p.panelId)} Directory</title>
<style>
  @page { size: letter; margin: 0.5in; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; padding: 20px; color: #0f172a; line-height: 1.4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .panel-card { border: 2px solid #0f172a; border-radius: 8px; padding: 16px; }
  .panel-hdr { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #334155; padding-bottom: 8px; margin-bottom: 10px; }
  .print-btn { padding: 6px 12px; border-radius: 6px; border: 1px solid #0369a1; background: #0369a1; color: #ffffff; font-weight: 700; cursor: pointer; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td { border: 1px solid #334155; padding: 6px 8px; font-size: 12px; text-align: left; }
  th { background: #e2e8f0; font-weight: 700; }
  .panel-foot { margin-top: 10px; font-size: 12px; color: #475569; font-weight: 600; }
  @media print { body { padding: 0; } .no-print { display: none !important; } }
</style>
</head><body>
  <div class="panel-card">
    <div class="panel-hdr">
      <div>
        <h2 style="margin:0;">${esc(p.panelId)} — Breaker Panel Door Card (${esc(_utilPropTitle())})</h2>
        <div style="font-size:12.5px; margin-top:4px;">Meter: <strong>${esc(p.meterId)}</strong> · Main Breaker: <strong>${esc(p.mainAmps)}</strong> · Location: ${esc(p.location)}</div>
      </div>
      <button class="print-btn no-print" onclick="window.print()">Print panel door card</button>
    </div>
    <table><thead><tr><th>Left Breaker</th><th>Circuit / Room</th><th>Circuit / Room</th><th>Right Breaker</th></tr></thead><tbody>${rowsHtml}</tbody></table>
    <div class="panel-foot">Safety Reminder: Turn off the main breaker and test circuits before servicing.</div>
  </div>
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
  if (initialTab) setUtilitiesTab(initialTab);
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("utilities");
    return;
  }
  const modal = document.getElementById("utilities-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderUtilitiesModal();
}

function closeUtilitiesModal() {
  if (typeof setActiveWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "utilities") {
    setActiveWorkspace("3d");
    return;
  }
  const modal = document.getElementById("utilities-modal");
  if (modal) modal.style.display = "none";
}

function setUtilitiesTab(tab, elecMode) {
  if (tab === "nec") {
    _utilActiveTab = "panels";
    _utilElecMode = "nec";
    renderUtilitiesModal();
    return;
  }
  const aliasMap = { electrical: "panels", calc: "calculators", bills: "accounts", testing: "labs" };
  const norm = aliasMap[tab] || tab;
  _utilActiveTab = ["panels", "water", "equipment", "calculators", "accounts", "labs"].includes(norm) ? norm : "panels";
  if (_utilActiveTab === "panels") {
    _utilElecMode = elecMode === "nec" ? "nec" : (tab === "panels" && !elecMode ? "panels" : _utilElecMode);
  }
  renderUtilitiesModal();
}

function setUtilElectricalModeUI(mode) {
  _utilActiveTab = "panels";
  _utilElecMode = mode === "nec" ? "nec" : "panels";
  renderUtilitiesModal();
}

function openUtilInlineFormUI(formSel) {
  if (typeof document === "undefined") return;
  const det = document.querySelector(`#util-body ${formSel}`);
  if (det) {
    det.open = true;
    if (typeof det.scrollIntoView === "function") det.scrollIntoView({ block: "nearest" });
    const inp = det.querySelector("input");
    if (inp && typeof inp.focus === "function") inp.focus();
  }
}

function getUtilitiesTab() {
  return _utilActiveTab;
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
  if (typeof focusItemIn3DWorkspace === "function") {
    focusItemIn3DWorkspace(buildingId || "STR-01", { inspectorTab: "mep", enableGroundXray: !!enableXray });
    return;
  }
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
  const lines = [["Run ID", "APWA_811_Color", "Utility_Type", "ASCE_38_Quality_Level", "Dig_Safety_Guidance", "Zone", "From", "To", "Pipe", "Depth (ft)", "Winterized", "Freeze Risk", "Blowout Date", "Notes"].map(qFn).join(",")];
  wData.runs.forEach(r => {
    lines.push([r.runId, r.networkColor, r.utilityType, r.qualityLevel, r.digGuidance, r.zone, r.fromNode, r.toNode, r.material, r.depthFt, r.winterized ? "YES" : (r.isolated ? "ISOLATED" : "NO"), r.freezeRisk ? "HIGH RISK" : "OK", r.date, r.notes].map(qFn).join(","));
  });
  const today = new Date().toISOString().slice(0, 10);
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_utilPropSlug()}_Water_Winterization_${today}.csv`, lines.join("\r\n"), "Utilities");
  }
}

function saveNewAccountUI(btnEl) {
  const wrap = btnEl ? btnEl.closest(".util-acct-form") : null;
  if (!wrap) return;
  const provider = (wrap.querySelector(".ua-prov")?.value || "").trim();
  const serviceType = (wrap.querySelector(".ua-svc")?.value || "").trim();
  if (!provider && !serviceType) return;
  addOrUpdatePropertyAccount({
    serviceType: serviceType || "Utility",
    provider: provider || "Utility Provider",
    accountNumber: wrap.querySelector(".ua-acct")?.value || "",
    meterOrId: wrap.querySelector(".ua-meter")?.value || "",
    planOrRate: wrap.querySelector(".ua-rate")?.value || "",
    monthlyEstUsd: parseFloat(wrap.querySelector(".ua-mo")?.value || "0") || 0,
    contact: wrap.querySelector(".ua-contact")?.value || "",
    notes: wrap.querySelector(".ua-notes")?.value || ""
  });
  renderUtilitiesModal();
}

function deleteAccountUI(id) {
  const prev = getPropertyAccountsList().find(x => x && x.id === id);
  deletePropertyAccount(id);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.provider || snap.service || "Account",
      undo: () => {
        const list = getPropertyAccountsList().slice();
        if (!list.some(x => x && x.id === snap.id)) list.push(snap);
        savePropertyAccountsList(list, true);
        renderUtilitiesModal();
      },
      redo: () => {
        deletePropertyAccount(snap.id);
        renderUtilitiesModal();
      }
    });
  }
  renderUtilitiesModal();
}

function saveNewLabTestUI(btnEl) {
  const wrap = btnEl ? btnEl.closest(".util-lab-form") : null;
  if (!wrap) return;
  const labName = (wrap.querySelector(".ul-lab")?.value || "").trim();
  const reportNumber = (wrap.querySelector(".ul-rpt")?.value || "").trim();
  const analyteSummary = (wrap.querySelector(".ul-sum")?.value || "").trim();
  if (!labName && !reportNumber && !analyteSummary) return;
  addOrUpdateLabTest({
    sampleType: wrap.querySelector(".ul-type")?.value || "Well Water",
    labName: labName || "Lab",
    reportNumber,
    sampleDate: wrap.querySelector(".ul-date")?.value || new Date().toISOString().slice(0, 10),
    overallResult: wrap.querySelector(".ul-res")?.value || "PASS",
    analyteSummary,
    recommendations: wrap.querySelector(".ul-rec")?.value || ""
  });
  renderUtilitiesModal();
}

function deleteLabTestUI(id) {
  const prev = getPropertyLabTestsList().find(x => x && x.id === id);
  deleteLabTest(id);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.reportNumber || snap.labName || "Lab Test",
      undo: () => {
        const list = getPropertyLabTestsList().slice();
        if (!list.some(x => x && x.id === snap.id)) list.push(snap);
        savePropertyLabTestsList(list, true);
        renderUtilitiesModal();
      },
      redo: () => {
        deleteLabTest(snap.id);
        renderUtilitiesModal();
      }
    });
  }
  renderUtilitiesModal();
}

function planUtilityRemediationProjectUI(kind, arg1, arg2) {
  if (typeof openPrefilledWbsProjectFormUI !== "function") return null;
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {};
  const frostIn = Number(prof.climateFrostIn || 36) || 36;
  const structs = typeof getPropertyStructuresList === "function" ? (getPropertyStructuresList() || []) : [];
  const primaryBldgId = (structs[0] && structs[0].id) ? String(structs[0].id) : "STR-01";
  if (kind === "panel_hazard") {
    const panelName = String(arg1 || "Main panel").trim();
    const rawArg2 = String(arg2 || "").trim();
    const bldgId = (rawArg2 && (!structs.length || structs.some((s) => s && s.id === rawArg2))) ? rawArg2 : primaryBldgId;
    return openPrefilledWbsProjectFormUI({
      title: `Replace ${panelName} with modern 200A breaker panel`,
      structureId: bldgId,
      zone: "Utility / Panel",
      trade: "Electrical",
      tier: "Tier 1 - Safety & Infrastructure",
      midUsd: 3200,
      diyHrs: 4,
      season: "Any Season",
      holdNote: "Pull electrical permit and schedule utility meter disconnect before replacement."
    });
  }
  if (kind === "nec_overload") {
    const curAmps = Number(arg1 || 100) || 100;
    const nextAmps = curAmps < 200 ? 200 : 400;
    return openPrefilledWbsProjectFormUI({
      title: `Upgrade main electrical service from ${curAmps}A to ${nextAmps}A`,
      structureId: primaryBldgId,
      zone: "Main Service Entrance",
      trade: "Electrical",
      tier: "Tier 1 - Safety & Infrastructure",
      midUsd: nextAmps >= 400 ? 5400 : 3400,
      diyHrs: 6,
      season: "Any Season",
      holdNote: "Confirm utility transformer capacity and weatherhead/meter base rating before adding heavy 240V loads."
    });
  }
  if (kind === "water_freeze") {
    const count = Number(arg1 || 1) || 1;
    return openPrefilledWbsProjectFormUI({
      title: `Re-trench ${count} shallow water ${count === 1 ? "line" : "lines"} below ${frostIn}" frost line`,
      structureId: primaryBldgId,
      zone: "Yard Water Distribution",
      trade: "Plumbing & Site",
      tier: "Tier 1 - Safety & Infrastructure",
      midUsd: Math.max(1200, count * 950),
      diyHrs: Math.max(8, count * 6),
      season: "Warm-Weather Outdoor",
      holdNote: `Call 811 utility locate before trenching to at least ${Math.ceil(frostIn / 12 + 0.5)} ft depth.`
    });
  }
  if (kind === "lab_action") {
    const sampleType = String(arg1 || "Well water").trim();
    const rec = String(arg2 || "Install filtration / shock-chlorinate and re-test").trim();
    return openPrefilledWbsProjectFormUI({
      title: `Remediation & filtration for ${sampleType}`,
      structureId: primaryBldgId,
      zone: "Well / Water Treatment",
      trade: "Plumbing & Water Quality",
      tier: "Tier 1 - Safety & Infrastructure",
      midUsd: 1650,
      diyHrs: 6,
      season: "Any Season",
      holdNote: rec
    });
  }
  return null;
}

function syncUtilitiesContextualHeaderCta() {
  if (typeof document === "undefined") return;
  const cta = document.getElementById("btn-util-equip");
  if (!cta) return;
  if (_utilActiveTab === "panels") {
    if (_utilElecMode === "nec") {
      cta.style.display = "none";
    } else {
      cta.style.display = "";
      cta.textContent = "Add panel";
      cta.onclick = () => openUtilInlineFormUI(".util-add-panel-form");
    }
  } else if (_utilActiveTab === "water") {
    cta.style.display = "";
    cta.textContent = "Draw water line";
    cta.onclick = () => { if (typeof startPathDrawMode === "function") startPathDrawMode("water"); };
  } else if (_utilActiveTab === "equipment") {
    cta.style.display = "";
    cta.textContent = "Add equipment";
    cta.onclick = () => {
      setUtilitiesTab("equipment");
      if (typeof toggleAddEquipmentForm === "function") toggleAddEquipmentForm(true);
    };
  } else if (_utilActiveTab === "accounts") {
    cta.style.display = "";
    cta.textContent = "Add account";
    cta.onclick = () => openUtilInlineFormUI(".util-acct-form");
  } else if (_utilActiveTab === "labs") {
    cta.style.display = "";
    cta.textContent = "Log lab test";
    cta.onclick = () => openUtilInlineFormUI(".util-lab-form");
  } else {
    cta.style.display = "none";
  }
}

function renderUtilitiesModal() {
  const badgeEl = document.getElementById("util-source-badge");
  const body = document.getElementById("util-body");
  if (!body) return;

  if (typeof restoreDockedPanels === "function") restoreDockedPanels();
  syncUtilitiesContextualHeaderCta();

  ["panels", "water", "equipment", "calculators", "accounts", "labs"].forEach(t => {
    document.getElementById(`util-tab-${t}`)?.setAttribute("data-active", _utilActiveTab === t ? "true" : "false");
  });

  if (typeof setWorkspaceBreadcrumb === "function") {
    const tabLabels = {
      panels: "Electrical",
      water: "Water",
      equipment: "Equipment",
      calculators: "Calculators",
      accounts: "Bills",
      labs: "Testing"
    };
    setWorkspaceBreadcrumb([
      { label: "Utilities", onClick: () => setUtilitiesTab("panels") },
      { label: tabLabels[_utilActiveTab] || "Electrical" }
    ]);
  }

  if (_utilActiveTab === "equipment") {
    body.innerHTML = `<div class="pc-container-wide"><div id="util-equip-dock-host"></div></div>`;
    const host = body.querySelector("#util-equip-dock-host");
    if (typeof setEquipFilter === "function" && typeof state !== "undefined") {
      setEquipFilter(state.equipFilter || "ALL");
    } else if (typeof renderEquipmentRegister === "function") {
      renderEquipmentRegister();
    }
    if (typeof dockModalIntoHost === "function") dockModalIntoHost("equip-modal", host);
    return;
  }

  if (_utilActiveTab === "calculators") {
    body.innerHTML = `<div class="pc-container-wide"><div id="util-calc-host"></div></div>`;
    const host = body.querySelector("#util-calc-host");
    if (typeof renderEngCadSection === "function") {
      renderEngCadSection("calc", host);
    } else if (typeof dockModalIntoHost === "function") {
      if (typeof setEngCadTab === "function") setEngCadTab("calc");
      dockModalIntoHost("engcad-modal", host);
    }
    return;
  }

  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const rawPanels = getRawPanelsData();
  const rawWater = getRawWaterData();
  const accountsList = getPropertyAccountsList();
  const labsList = getPropertyLabTestsList();
  const isLive = rawPanels.isLive || rawWater.isLive || accountsList.length > 0 || labsList.length > 0;
  if (badgeEl) {
    badgeEl.textContent = "Sample data";
    badgeEl.className = "pc-status-tag";
    badgeEl.hidden = !!isLive;
    badgeEl.title = isLive ? "" : "This is example data. Add your own panels, lines, and bills to replace it.";
  }

  if (_utilActiveTab === "panels") {
    const panelMap = getMergedPanelCircuits(rawPanels.rows);
    const panelIds = Array.from(panelMap.keys());
    if (!panelIds.length) {
      _utilSelectedPanel = "";
    } else if (!panelMap.has(_utilSelectedPanel)) {
      _utilSelectedPanel = panelIds[0];
    }
    const p = _utilSelectedPanel ? panelMap.get(_utilSelectedPanel) : null;

    const _friendlyPanelPillLabel = (pid, pi) => {
      if (!isSimple) return pid;
      if (/^PNL-MAIN/i.test(pid)) {
        const amps = String((pi && pi.mainAmps) || "").match(/\d+A/i);
        return amps ? `Main Panel · ${amps[0]}` : "Main Panel";
      }
      if (/^PNL-GAR/i.test(pid)) return "Garage Sub-Panel";
      if (/^PNL-(SHOP|BARN)/i.test(pid)) return "Shop Sub-Panel";
      if (/^PNL-/i.test(pid) && pi && pi.location) {
        const locFirst = String(pi.location).split(/[\/·,]/)[0].trim();
        if (locFirst && locFirst.length <= 22) return `${locFirst} Panel`;
      }
      return pid;
    };

    const pillsHtml = panelIds.map(pid => {
      const pi = panelMap.get(pid);
      const pillLbl = _friendlyPanelPillLabel(pid, pi);
      return `<button type="button" class="ot-chip" data-active="${pid === _utilSelectedPanel}" onclick="selectUtilPanelUI('${escUtil(pid)}')">${pi.isFpeHazard ? `<span class="pc-dot pc-dot-err" style="margin-right:4px;" aria-hidden="true"></span>` : ""}${escUtil(pillLbl)} (${pi.circuits.length})</button>`;
    }).join("");

    const hazardHtml = p && p.isFpeHazard
      ? `<div class="pc-alert" data-tone="danger" role="note">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <div class="pc-alert-title">This panel needs inspection or replacement</div>
            <button type="button" class="btn-secondary" onclick="planUtilityRemediationProjectUI('panel_hazard', '${escUtil(p.panelId).replace(/'/g, "\\'")}', '${escUtil(p.buildingId || "STR-01").replace(/'/g, "\\'")}')">Plan panel upgrade in Projects &rarr;</button>
          </div>
          <div class="pc-alert-body">Older panels of this type are a known safety risk. Plan a main panel upgrade in Projects before adding heavy 240V tools, heaters, or EV chargers.</div>
        </div>`
      : "";

    if (typeof window !== "undefined" && typeof window.prefillPanelCircuitSlot !== "function") {
      window.prefillPanelCircuitSlot = function (slotVal, ckt) {
        const sEl = document.querySelector("#util-add-slot");
        const aEl = document.querySelector("#util-add-amps");
        const pEl = document.querySelector("#util-add-poles");
        const wEl = document.querySelector("#util-add-wire");
        const dEl = document.querySelector("#util-add-desc");
        if (sEl) sEl.value = String(slotVal || "");
        if (ckt) {
          if (aEl && ckt.amps) aEl.value = String(ckt.amps);
          if (pEl && ckt.poles) pEl.value = String(ckt.poles);
          if (wEl && ckt.wire) wEl.value = String(ckt.wire);
          if (dEl && ckt.desc) dEl.value = String(ckt.desc);
        } else if (dEl) {
          dEl.value = "";
        }
        if (dEl && typeof dEl.focus === "function") {
          dEl.scrollIntoView({ block: "nearest" });
          dEl.focus();
        }
      };
    }

    const ico3dUtil = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>`;
    const icoPrintUtil = `<svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`;
    const icoTrashUtil = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

    const buildBusbarScheduleHtml = (panel) => {
      const oddMap = new Map();
      const evenMap = new Map();
      let maxSlot = 8;
      const parseFirstSlot = (s) => {
        const m = String(s || "").match(/\d+/);
        return m ? parseInt(m[0], 10) : 0;
      };
      (panel.oddSlots || []).forEach((c) => {
        const n = parseFirstSlot(c.slot);
        if (n > 0) {
          oddMap.set(n, c);
          if (n + 1 > maxSlot) maxSlot = n + 1;
        }
      });
      (panel.evenSlots || []).forEach((c) => {
        const n = parseFirstSlot(c.slot);
        if (n > 0) {
          evenMap.set(n, c);
          if (n > maxSlot) maxSlot = n;
        }
      });
      if (maxSlot % 2 !== 0) maxSlot += 1;
      maxSlot = Math.min(42, Math.max(8, maxSlot));
      const rowPairs = [];
      for (let r = 1; r <= maxSlot; r += 2) {
        const oddNum = r;
        const evenNum = r + 1;
        const cL = oddMap.get(oddNum) || null;
        const cR = evenMap.get(evenNum) || null;
        const l2p = Boolean(cL && String(cL.poles) === "2");
        const r2p = Boolean(cR && String(cR.poles) === "2");
        const leftCktHtml = cL
          ? `<div class="pc-bus-ckt" onclick="prefillPanelCircuitSlot('${escUtil(cL.slot)}', {amps:'${escUtil(cL.amps)}',poles:'${escUtil(cL.poles)}',wire:'${escUtil(cL.wire)}',desc:'${escUtil(cL.desc)}'})" title="Click to edit circuit #${escUtil(cL.slot)}">
              <strong style="font-weight:600; color:var(--foreground); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escUtil(cL.desc)}</strong>
              <span class="equip-meta" style="font-size:12px;">${escUtil(cL.wire)}${cL.gfci && cL.gfci !== "None" ? ` · ${escUtil(cL.gfci)}` : ""}</span>
            </div>`
          : `<div class="pc-bus-ckt pc-bus-ckt-open" onclick="prefillPanelCircuitSlot('${oddNum}')">Open slot — click to wire</div>`;
        const leftBrkHtml = cL
          ? `<div class="pc-bus-slot-cell">
              <span class="pc-bus-slot-num">#${escUtil(cL.slot)}</span>
              <span class="pc-brk-switch" data-2p="${l2p ? "true" : "false"}">${escUtil(cL.amps)}A${l2p ? "·2P" : ""}</span>
            </div>`
          : `<div class="pc-bus-slot-cell">
              <span class="pc-bus-slot-num">#${oddNum}</span>
              <span class="pc-brk-knockout">—</span>
            </div>`;
        const rightBrkHtml = cR
          ? `<div class="pc-bus-slot-cell">
              <span class="pc-brk-switch" data-2p="${r2p ? "true" : "false"}">${escUtil(cR.amps)}A${r2p ? "·2P" : ""}</span>
              <span class="pc-bus-slot-num">#${escUtil(cR.slot)}</span>
            </div>`
          : `<div class="pc-bus-slot-cell">
              <span class="pc-brk-knockout">—</span>
              <span class="pc-bus-slot-num">#${evenNum}</span>
            </div>`;
        const rightCktHtml = cR
          ? `<div class="pc-bus-ckt pc-bus-ckt-r" onclick="prefillPanelCircuitSlot('${escUtil(cR.slot)}', {amps:'${escUtil(cR.amps)}',poles:'${escUtil(cR.poles)}',wire:'${escUtil(cR.wire)}',desc:'${escUtil(cR.desc)}'})" title="Click to edit circuit #${escUtil(cR.slot)}">
              <strong style="font-weight:600; color:var(--foreground); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escUtil(cR.desc)}</strong>
              <span class="equip-meta" style="font-size:12px;">${escUtil(cR.wire)}${cR.gfci && cR.gfci !== "None" ? ` · ${escUtil(cR.gfci)}` : ""}</span>
            </div>`
          : `<div class="pc-bus-ckt pc-bus-ckt-r pc-bus-ckt-open" onclick="prefillPanelCircuitSlot('${evenNum}')">Open slot — click to wire</div>`;
        rowPairs.push(`
          <div class="pc-bus-pair">
            ${leftCktHtml}
            ${leftBrkHtml}
            <div class="pc-bus-spine" aria-hidden="true"><span class="pc-bus-lug"></span></div>
            ${rightBrkHtml}
            ${rightCktHtml}
          </div>`);
      }
      const leftHdr = isSimple ? "Left side (odd slots)" : "Left bus (odd slots)";
      const rightHdr = isSimple ? "Right side (even slots)" : "Right bus (even slots)";
      return `
        <div class="pc-bus-panel">
          <div class="pc-bus-hdr">
            <span>${leftHdr} (${(panel.oddSlots || []).length})</span>
            <span style="grid-column:2 / 5; text-align:center; color:var(--foreground);">${escUtil(panel.mainAmps)} · 120/240V BUS</span>
            <span style="text-align:right;">${rightHdr} (${(panel.evenSlots || []).length})</span>
          </div>
          ${rowPairs.join("")}
        </div>`;
    };

    const panelsBodyHtml = p
      ? `<div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">${pillsHtml}</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="flyToUtilBuildingUI('${escUtil(p.buildingId)}', false)" data-tip="${isSimple ? "Show in 3D" : "Fly 3D"}" aria-label="${isSimple ? "Show in 3D" : "Fly 3D"}">${ico3dUtil}</button>
            <button type="button" class="btn-secondary" onclick="printPanelDirectoryUI()">${icoPrintUtil}<span>Print door label</span></button>
            <button type="button" class="pc-icon-btn pc-icon-btn-danger" onclick="deleteSelectedPanelUI('${escUtil(p.panelId)}')" data-tip="Delete panel" aria-label="Delete panel ${escUtil(p.panelId)}">${icoTrashUtil}</button>
          </div>
        </div>
        <div class="pc-panel-summary">
          ${p.headerRow && p.headerRow.load_description ? `<div class="pc-panel-desc">${escUtil(p.headerRow.load_description)}</div>` : ""}
          <dl class="pc-facts">
            <div><dt>Main breaker</dt><dd>${escUtil(p.mainAmps)}</dd></div>
            <div><dt>Meter</dt><dd>${escUtil(p.meterId)}</dd></div>
            <div><dt>Location</dt><dd>${escUtil(p.location)}</dd></div>
            <div><dt>240V breakers</dt><dd class="pc-num">${p.twoPoleCount}</dd></div>
            <div><dt>GFCI</dt><dd class="pc-num">${p.gfciCount}</dd></div>
          </dl>
        </div>
      </div>
      ${hazardHtml}
      ${buildBusbarScheduleHtml(p)}
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <span class="pc-sheet-title">Add or update a circuit</span>
          <span class="equip-meta">Click any slot above or enter a slot number to wire or update it.</span>
        </div>
        <div class="pc-card-form pc-card-form-ckt">
          <label class="pc-field">Slot number<input id="util-add-slot" type="text" class="build-input" placeholder="e.g., 1" /></label>
          <label class="pc-field">Amps<input id="util-add-amps" type="text" class="build-input" value="20" placeholder="20" /></label>
          <label class="pc-field">Voltage<select id="util-add-poles" class="build-select"><option value="1">Single pole (120V)</option><option value="2">Double pole (240V)</option></select></label>
          <label class="pc-field">Wire size<input id="util-add-wire" type="text" class="build-input" value="12/2 NM-B" placeholder="12/2 NM-B" /></label>
          <label class="pc-field" data-span="2">What it powers<input id="util-add-desc" type="text" class="build-input" placeholder="e.g., Garage outlets" /></label>
        </div>
        <div class="pc-card-foot">
          <button id="btn-util-add-ckt" type="button" class="btn-primary" onclick="saveCustomPanelCircuitUI()">Save circuit</button>
        </div>
      </div>`
      : `<div class="pc-empty-state"><div>No breaker panels yet. Use <strong>Add panel</strong> to record your first one.</div></div>`;

    const elecModeBarHtml = `<div class="seg-bar" role="group" aria-label="Electrical view">
      <button type="button" class="seg-btn" data-active="${_utilElecMode !== "nec"}" onclick="setUtilElectricalModeUI('panels')">Panels (${panelIds.length})</button>
      <button type="button" class="seg-btn" data-active="${_utilElecMode === "nec"}" onclick="setUtilElectricalModeUI('nec')">Capacity</button>
    </div>`;

    if (_utilElecMode === "nec") {
      const scen = typeof getActiveScenario === "function" ? getActiveScenario() : null;
      const scenVa = _utilNecOpts.includeScenarioLoads ? estimateActiveScenarioAddedVa(scen) : 0;
      const calc = computeNec220LoadCalc(Object.assign({}, _utilNecOpts, { scenarioAddedVa: scenVa }));
      const barColor = calc.status === "OVERLOAD" ? "var(--accent-red)" : (calc.status === "TIGHT" ? "var(--accent-amber)" : "var(--primary)");
      const pctClamped = Math.min(100, calc.utilizationPct);
      const statusLabel = isSimple ? ({ OVERLOAD: "Over capacity", TIGHT: "Tight margin", PASS: "Room to spare", OK: "Room to spare" }[calc.status] || calc.status) : ({ OVERLOAD: "Overload", TIGHT: "Tight", PASS: "Pass", OK: "Pass" }[calc.status] || calc.status);
      const statusTone = calc.status === "OVERLOAD" ? "danger" : (calc.status === "TIGHT" ? "waiting" : "ready");
      const overloadAlertHtml = calc.status === "OVERLOAD"
        ? `<div class="pc-alert" data-tone="danger" role="note">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
              <div class="pc-alert-title">Estimated demand (${calc.demandAmps}A) exceeds your ${calc.serviceAmps}A main service</div>
              <button type="button" class="btn-secondary" onclick="planUtilityRemediationProjectUI('nec_overload', ${calc.serviceAmps})">Plan ${calc.serviceAmps < 200 ? "200A" : "400A"} service upgrade in Projects &rarr;</button>
            </div>
            <div class="pc-alert-body">Upgrade the main electrical service before energizing new 240V shop subpanels, heaters, or EV chargers.</div>
          </div>`
        : "";

      body.innerHTML = `<div class="pc-container">
        <div class="pc-group-head">
          <div>
            <h2 class="pc-set-group-title">${isSimple ? "Electrical service capacity" : "Service capacity check (NEC 220.82)"}</h2>
            <p class="pc-set-desc">Checks whether your main breaker has enough room for existing loads plus new heaters, shop tools, or EV chargers.</p>
          </div>
          <div class="pc-group-actions">${elecModeBarHtml}</div>
        </div>
        ${overloadAlertHtml}
        <div class="pc-sheet">
          <div class="pc-sheet-hdr">
            <span class="pc-sheet-title">Service load summary</span>
            <span id="nec-status-badge" class="pc-state" data-tone="${statusTone}">${statusLabel} · ${calc.utilizationPct}% used</span>
          </div>
          <div style="padding:14px 16px; display:flex; flex-direction:column; gap:14px;">
            <div style="height:8px; border-radius:4px; background:var(--surface-subtle, var(--muted)); overflow:hidden;">
              <div style="width:${pctClamped}%; height:100%; background:${barColor}; transition:width 0.15s;"></div>
            </div>
            <div class="pc-metric-strip">
              <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Estimated load" : "Calculated demand"}</span><strong class="pc-metric-val" id="nec-demand-amps">${calc.demandAmps} A</strong><span class="pc-metric-sub">At 240 volts</span></div>
              <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Estimated watts" : "Total demand VA"}</span><strong class="pc-metric-val">${calc.totalDemandVa.toLocaleString()} ${isSimple ? "W" : "VA"}</strong></div>
              <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Main breaker size" : "Service rating"}</span><strong class="pc-metric-val">${calc.serviceAmps} A</strong></div>
              <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Added by active option" : "Active 3D scenario load"}</span><strong class="pc-metric-val">+${calc.scenarioAddedVa.toLocaleString()} ${isSimple ? "W" : "VA"}</strong></div>
            </div>
          </div>
        </div>
        <div class="pc-sheet">
          <div class="pc-sheet-hdr"><span class="pc-sheet-title">Assumptions</span></div>
          <div style="padding:14px 16px; display:flex; flex-direction:column; gap:12px;">
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
              <label class="pc-field">Main breaker size (amps)
                <select id="nec-service-select" class="build-select" onchange="updateNecInputUI('serviceAmps', this.value)">
                  ${[100, 125, 200, 400].map(a => `<option value="${a}" ${_utilNecOpts.serviceAmps === a ? "selected" : ""}>${a}A main service</option>`).join("")}
                </select>
              </label>
              <label class="pc-field">Planned large load
                <select id="nec-ev-select" class="build-select" onchange="updateNecInputUI('extraEvVa', this.value)">
                  <option value="0" ${_utilNecOpts.extraEvVa === 0 ? "selected" : ""}>None</option>
                  <option value="7200" ${_utilNecOpts.extraEvVa === 7200 ? "selected" : ""}>30A dryer or shop tool (7,200W)</option>
                  <option value="12000" ${_utilNecOpts.extraEvVa === 12000 ? "selected" : ""}>50A EV charger or welder (12,000W)</option>
                  <option value="19200" ${_utilNecOpts.extraEvVa === 19200 ? "selected" : ""}>Two 50A circuits, EV and shop subpanel (19,200W)</option>
                </select>
              </label>
              <label class="pc-field">Home heated size (sq ft)
                <input type="number" step="50" min="800" class="build-input" value="${_utilNecOpts.sqft}" onchange="updateNecInputUI('sqft', this.value)" />
              </label>
            </div>
            <label class="pc-check-row">
              <input type="checkbox" ${_utilNecOpts.includeScenarioLoads ? "checked" : ""} onchange="updateNecInputUI('includeScenarioLoads', this.checked, true)" />
              <span><span class="pc-check-title">Include electrical additions from the active 3D option</span><span class="pc-check-sub">Active option: ${escUtil(scen ? scen.name : "none")}</span></span>
            </label>
          </div>
        </div>
      </div>`;
      return;
    }

    body.innerHTML = `<div class="pc-container">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Breaker panels <span class="pc-sheet-count">${panelIds.length}</span></h2>
          <p class="pc-set-desc">Map circuits, check breaker ratings, and print a directory for each panel door.</p>
        </div>
        <div class="pc-group-actions">${elecModeBarHtml}</div>
      </div>
      ${panelsBodyHtml}
      <details class="pc-form-card util-add-panel-form">
        <summary class="pc-form-summary"><span>Add a panel</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
        <div class="pc-form-body">
          <div class="pc-form-grid">
            <label class="pc-field">Panel name *<input type="text" class="build-input up-id" placeholder="e.g., Garage subpanel" /></label>
            <label class="pc-field">Meter<input type="text" class="build-input up-meter" value="MTR-01" placeholder="Meter" /></label>
            <label class="pc-field">Building<input type="text" class="build-input up-bldg" value="STR-01" placeholder="Building" /></label>
            <label class="pc-field">Main breaker<input type="text" class="build-input up-amps" value="100A" placeholder="100A" /></label>
            <label class="pc-field">Location<input type="text" class="build-input up-loc" placeholder="e.g., Basement, north wall" /></label>
            <label class="pc-field">Notes / brand<input type="text" class="build-input up-desc" placeholder="Notes or panel brand" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-primary" onclick="saveNewPanelHeaderUI(this)">Add panel</button>
          </div>
        </div>
      </details>
    </div>`;
    return;
  }

  if (_utilActiveTab === "accounts") {
    const monthlyTotal = accountsList.reduce((s, a) => s + (Number(a.monthlyEstUsd) || 0), 0);
    body.innerHTML = `<div class="pc-container">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Utility bills <span class="pc-sheet-count">${accountsList.length}</span></h2>
          <p class="pc-set-desc">Track utility providers, account numbers, and average monthly costs (estimated \$${monthlyTotal.toLocaleString()} / month).</p>
        </div>
      </div>
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <span class="pc-sheet-title">Saved accounts <span class="pc-sheet-count">${accountsList.length}</span></span>
          <span class="equip-meta" style="font-variant-numeric:tabular-nums;">Monthly total <strong style="color:var(--foreground);">\$${monthlyTotal.toLocaleString()}</strong></span>
        </div>
        ${accountsList.map(a => `
          <div class="pc-item-row">
            <div class="pc-item-main">
              <div class="pc-item-title-row">
                <strong class="pc-item-title">${escUtil(a.provider)}</strong>
                <span class="pc-status-tag">${escUtil(a.serviceType)}</span>
              </div>
              <div class="pc-item-meta">${[a.accountNumber ? `Account ${a.accountNumber}` : "", a.meterOrId ? `Meter ${a.meterOrId}` : "", a.planOrRate, a.contact, a.notes].filter(Boolean).map(escUtil).join(" · ") || "No account details entered"}</div>
            </div>
            <div class="pc-item-actions" style="display:flex; align-items:center; gap:8px;">
              ${a.monthlyEstUsd ? `<strong style="font-size:0.95rem; font-weight:600; font-variant-numeric:tabular-nums;">\$${Number(a.monthlyEstUsd).toLocaleString()}<span class="equip-meta" style="font-weight:400;"> / mo</span></strong>` : ""}
              <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteAccountUI('${escUtil(a.id)}')" aria-label="Delete ${escUtil(a.provider)} account">Delete</button>
            </div>
          </div>`).join("") || `<div class="pc-sheet-empty">No utility accounts saved yet. Add your electric, water, propane, or internet provider below.</div>`}
      </div>
      <details class="pc-form-card util-acct-form">
        <summary class="pc-form-summary"><span>Add a utility account</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
        <div class="pc-form-body">
          <div class="pc-form-grid">
            <label class="pc-field">Service type<input type="text" class="build-input ua-svc" placeholder="e.g., Electric" /></label>
            <label class="pc-field">Provider or company *<input type="text" class="build-input ua-prov" placeholder="Company name" /></label>
            <label class="pc-field">Account number<input type="text" class="build-input ua-acct" placeholder="Optional" /></label>
            <label class="pc-field">Meter or tank size<input type="text" class="build-input ua-meter" placeholder="Optional" /></label>
            <label class="pc-field">Plan or rate<input type="text" class="build-input ua-rate" placeholder="Plan or rate" /></label>
            <label class="pc-field">Monthly average ($)<input type="number" step="1" class="build-input ua-mo" placeholder="0" /></label>
            <label class="pc-field">Phone or website<input type="text" class="build-input ua-contact" placeholder="Phone or portal" /></label>
            <label class="pc-field">Notes<input type="text" class="build-input ua-notes" placeholder="Delivery notes or autopay" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-primary" onclick="saveNewAccountUI(this)">Save account</button>
          </div>
        </div>
      </details>
    </div>`;
    return;
  }

  if (_utilActiveTab === "labs") {
    body.innerHTML = `<div class="pc-container">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Lab tests <span class="pc-sheet-count">${labsList.length}</span></h2>
          <p class="pc-set-desc">Water quality, bacteria, nitrate, hardness, and soil test history.</p>
        </div>
      </div>
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <span class="pc-sheet-title">Saved test reports <span class="pc-sheet-count">${labsList.length}</span></span>
        </div>
        ${labsList.map(l => {
          const needsRemediation = l.overallResult !== "PASS";
          const stArg = escUtil(String(l.sampleType || "Well water").replace(/'/g, "\\'"));
          const recArg = escUtil(String(l.recommendations || l.analyteSummary || "Follow up on lab test findings").replace(/'/g, "\\'"));
          return `
          <div class="pc-item-row">
            <div class="pc-item-main">
              <div class="pc-item-title-row">
                <strong class="pc-item-title">${escUtil(l.sampleType)}</strong>
                <span class="pc-state" data-tone="${l.overallResult === "PASS" ? "ready" : (l.overallResult === "FAIL" ? "danger" : "waiting")}">${l.overallResult === "PASS" ? "Pass" : (l.overallResult === "FAIL" ? "Fail" : "Needs action")}</span>
                <span class="equip-meta" style="font-variant-numeric:tabular-nums;">${[l.labName, l.reportNumber ? `Report ${l.reportNumber}` : "", l.sampleDate].filter(Boolean).map(escUtil).join(" · ")}</span>
              </div>
              ${l.analyteSummary ? `<div class="pc-item-meta" style="color:var(--foreground);">${escUtil(l.analyteSummary)}</div>` : ""}
              ${l.recommendations ? `<div class="pc-item-meta">Recommended: ${escUtil(l.recommendations)}</div>` : ""}
            </div>
            <div class="pc-item-actions" style="display:inline-flex; gap:6px; align-items:center; flex-wrap:wrap;">
              ${needsRemediation ? `<button type="button" class="pc-btn-ghost" onclick="planUtilityRemediationProjectUI('lab_action', '${stArg}', '${recArg}')">Plan treatment in Projects</button>` : ""}
              <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteLabTestUI('${escUtil(l.id)}')" aria-label="Delete lab report from ${escUtil(l.sampleDate)}">Delete</button>
            </div>
          </div>`;
        }).join("") || `<div class="pc-sheet-empty">No lab tests saved yet. Add a water or soil test below to keep a record over time.</div>`}
      </div>
      <details class="pc-form-card util-lab-form">
        <summary class="pc-form-summary"><span>Log a lab test</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
        <div class="pc-form-body">
          <div class="pc-form-grid">
            <label class="pc-field">Sample type<input type="text" class="build-input ul-type" value="Well water" placeholder="e.g., Well water" /></label>
            <label class="pc-field">Lab or agency *<input type="text" class="build-input ul-lab" placeholder="Lab name" /></label>
            <label class="pc-field">Report number<input type="text" class="build-input ul-rpt" placeholder="Optional" /></label>
            <label class="pc-field">Test date<input type="text" class="build-input ul-date" placeholder="YYYY-MM-DD" /></label>
            <label class="pc-field">Result<select class="build-select ul-res"><option value="PASS">Pass</option><option value="ACTION">Needs action</option><option value="FAIL">Fail</option></select></label>
            <label class="pc-field" style="grid-column:span 2;">Findings (nitrate, hardness, bacteria)<input type="text" class="build-input ul-sum" placeholder="Main test results" /></label>
            <label class="pc-field">Recommendations<input type="text" class="build-input ul-rec" placeholder="Filter or follow-up steps" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-primary" onclick="saveNewLabTestUI(this)">Save lab test</button>
          </div>
        </div>
      </details>
    </div>`;
    return;
  }

  const wData = getMergedWaterRuns(rawWater.rows);
  const filteredRuns = wData.runs.filter(r => {
    if (_utilWaterFilter === "BLUE") return r.utilityType === "water_potable" || /blue/i.test(r.networkColor);
    if (_utilWaterFilter === "PURPLE") return r.utilityType === "water_nonpotable" || /purple/i.test(r.networkColor);
    if (String(_utilWaterFilter).startsWith("ZONE:")) return String(r.zone || "") === String(_utilWaterFilter).slice(5);
    if (_utilWaterFilter === "NEED") return !r.winterized && !r.isolated;
    return true;
  });

  const waterZones = Array.from(new Set(wData.runs.map((r) => String(r.zone || "").trim()).filter(Boolean))).sort();
  const freezeAlertHtml = wData.shallowFreezeRiskCount > 0
    ? `<div class="pc-alert" data-tone="warning" role="note">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div class="pc-alert-title">${wData.shallowFreezeRiskCount} shallow ${wData.shallowFreezeRiskCount === 1 ? "line is" : "lines are"} at risk of freezing</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${_utilWaterFilter !== "NEED" ? `<button type="button" class="pc-btn-ghost" onclick="setUtilWaterFilterUI('NEED')">Filter lines needing drain</button>` : ""}
            <button type="button" class="btn-secondary" onclick="planUtilityRemediationProjectUI('water_freeze', ${wData.shallowFreezeRiskCount})">Plan frost-depth trenching in Projects &rarr;</button>
          </div>
        </div>
        <div class="pc-alert-body">Lines buried above your parcel's frost depth should be drained or blown out before a hard freeze, or re-trenched below frost line for year-round service.</div>
      </div>`
    : "";
  const icoWaterDl = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const apwaKeyCardHtml = typeof renderApwa811AndAsceKeyHtml === "function" ? renderApwa811AndAsceKeyHtml() : "";
  body.innerHTML = `<div class="pc-container">
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Water lines <span class="pc-sheet-count">${wData.totalRuns}</span></h2>
        <p id="water-summary-stat" class="pc-set-desc">${wData.winterizedCount} winterized · ${wData.activeUnwinterizedCount} in use · ${wData.isolatedCount} shut off</p>
      </div>
      <div class="pc-group-actions">
        <button type="button" class="btn-secondary" onclick="openUtilInlineFormUI('.util-add-water-form')">Add water line</button>
        <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportWaterWinterCsvUI()" data-tip="Export water lines CSV" aria-label="Export water lines CSV">${icoWaterDl}</button>
      </div>
    </div>
    ${freezeAlertHtml}
    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <div class="pc-chip-row" role="group" aria-label="Filter water lines">
          <button type="button" class="ot-chip" data-active="${_utilWaterFilter === "ALL"}" onclick="setUtilWaterFilterUI('ALL')">All</button>
          <button type="button" class="ot-chip" data-active="${_utilWaterFilter === "NEED"}" onclick="setUtilWaterFilterUI('NEED')">Needs draining (${wData.activeUnwinterizedCount})</button>
          <button type="button" class="ot-chip" data-active="${_utilWaterFilter === "BLUE"}" onclick="setUtilWaterFilterUI('BLUE')">811 Blue (potable)</button>
          <button type="button" class="ot-chip" data-active="${_utilWaterFilter === "PURPLE"}" onclick="setUtilWaterFilterUI('PURPLE')">811 Purple (seasonal)</button>
          ${waterZones.map((z) => `<button type="button" class="ot-chip" data-active="${_utilWaterFilter === `ZONE:${z}`}" onclick="setUtilWaterFilterUI(this.dataset.flt)" data-flt="ZONE:${escUtil(z)}">${escUtil(z)}</button>`).join("")}
        </div>
      </div>
      ${filteredRuns.map(r => {
        const badge811 = typeof renderApwa811BadgeHtml === "function"
          ? renderApwa811BadgeHtml(r.utilityType || r.networkColor)
          : `<span class="pc-status-tag">${escUtil(r.apwaFlagLabel || r.networkColor)}</span>`;
        return `
        <div class="pc-list-row" style="flex-direction:column; align-items:stretch; gap:4px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:0.95rem; font-weight:600;">${escUtil(r.fromNode)} &rarr; ${escUtil(r.toNode)}</strong>
              ${badge811}
              <span class="pc-status-tag" title="${escUtil(r.digGuidance)}">${escUtil(r.qualityLevel)}</span>
              <span class="pc-state" data-tone="${r.winterized ? "done" : (r.isolated ? "neutral" : (r.freezeRisk ? "danger" : "active"))}">${r.winterized ? "Winterized" : (r.isolated ? "Shut off" : (r.freezeRisk ? "Freeze risk" : "In use"))}</span>
              ${!isSimple ? `<span class="gap-chip">${escUtil(r.runId)}</span>` : ""}
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-size:var(--pc-fs-sm);">
                <input type="checkbox" ${r.winterized ? "checked" : ""} onchange="toggleWaterRunWinterizedUI('${escUtil(r.runId)}', this.checked)" />
                <span>${isSimple ? "Drained for winter" : "Blown out"}${r.date ? ` (${escUtil(r.date)})` : ""}</span>
              </label>
              <button type="button" class="pc-btn-ghost" onclick="flyToUtilBuildingUI('${escUtil((r.toNode.match(/STR-\d+/) || ["STR-01"])[0])}', true)">${isSimple ? "Show in 3D" : "Water X-Ray 3D"}</button>
              <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteWaterRunUI('${escUtil(r.runId)}')" aria-label="Remove water line ${escUtil(r.fromNode)} to ${escUtil(r.toNode)}">Remove</button>
            </div>
          </div>
          <div class="equip-meta">${escUtil(r.qualityLabel)} · ${escUtil(r.zone)} · ${escUtil(r.material)} · ${r.depthFt} ft deep · ${escUtil(r.outletType)}</div>
          ${r.notes ? `<div style="font-size:var(--pc-fs-sm); color:var(--foreground);">${escUtil(r.notes)}</div>` : ""}
        </div>`;
      }).join("") || `<div class="pc-sheet-empty">${wData.totalRuns > 0 ? `No water lines match this filter. <button type="button" class="pc-link-btn" onclick="setUtilWaterFilterUI('ALL')">Show all ${wData.totalRuns} water lines</button>` : "No buried water lines recorded yet. Add a line below or draw one on the 3D map."}</div>`}
    </div>
    ${apwaKeyCardHtml}
    <details class="pc-form-card util-add-water-form">
      <summary class="pc-form-summary"><span>Add a water line</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
      <div class="pc-form-body">
        <div class="pc-form-grid">
          <label class="pc-field">Line name *<input type="text" class="build-input uw-id" placeholder="e.g., Barn water line" /></label>
          <label class="pc-field">811 flag color<select class="build-select uw-col"><option value="water_potable">Blue — Potable</option><option value="water_nonpotable">Purple — Seasonal</option><option value="sewer">Green — Sewer</option><option value="gas">Yellow — Gas / LP</option><option value="electric">Red — Electric</option><option value="telecom">Orange — Telecom</option></select></label>
          <label class="pc-field">Location confidence<select class="build-select uw-ql"><option value="QL-C">Risers / est (QL-C)</option><option value="QL-A">Verified dug (QL-A)</option><option value="QL-B">811 flagged (QL-B)</option><option value="QL-D">Memory sketch (QL-D)</option></select></label>
          <label class="pc-field">Starts at<input type="text" class="build-input uw-from" placeholder="e.g., Well or manifold" /></label>
          <label class="pc-field">Runs to<input type="text" class="build-input uw-to" placeholder="e.g., Barn hydrant" /></label>
          <label class="pc-field">Depth (ft)<input type="number" step="0.5" class="build-input uw-depth" value="4.5" placeholder="4.5" /></label>
          <label class="pc-field">Shutoff / faucet<input type="text" class="build-input uw-outlet" placeholder="e.g., Yard hydrant" /></label>
          <label class="pc-field">Notes<input type="text" class="build-input uw-notes" placeholder="Pipe size or winter drain instructions" /></label>
        </div>
        <div class="pc-form-actions">
          <button type="button" class="btn-primary" onclick="saveNewWaterRunUI(this)">Add water line</button>
        </div>
      </div>
    </details>
  </div>`;
}

if (typeof globalThis !== "undefined") {
  globalThis.setUtilElectricalModeUI = setUtilElectricalModeUI;
  globalThis.openUtilInlineFormUI = openUtilInlineFormUI;
  globalThis.planUtilityRemediationProjectUI = planUtilityRemediationProjectUI;
}
if (typeof window !== "undefined") {
  window.setUtilElectricalModeUI = setUtilElectricalModeUI;
  window.openUtilInlineFormUI = openUtilInlineFormUI;
  window.planUtilityRemediationProjectUI = planUtilityRemediationProjectUI;
  window.__pcUtilitiesApi = {
    FALLBACK_PANELS_ROWS,
    FALLBACK_WATER_ROWS,
    getEditablePanelsRows,
    saveEditablePanelsRows,
    addOrUpdatePanelHeader,
    deletePanelById,
    getEditableWaterRows,
    saveEditableWaterRows,
    addOrUpdateWaterRun,
    deleteWaterRunById,
    getPropertyAccountsList,
    savePropertyAccountsList,
    addOrUpdatePropertyAccount,
    deletePropertyAccount,
    getPropertyLabTestsList,
    savePropertyLabTestsList,
    addOrUpdateLabTest,
    deleteLabTest,
    getMergedPanelCircuits,
    computeNec220LoadCalc,
    estimateActiveScenarioAddedVa,
    getMergedWaterRuns,
    buildPrintablePanelDirectoryHtml,
    setUtilitiesTab,
    setUtilElectricalModeUI,
    openUtilInlineFormUI,
    planUtilityRemediationProjectUI,
    getUtilitiesTab,
    openUtilitiesModal,
    closeUtilitiesModal
  };
}
