// ============================================================================
// PART 5: LIVE WORK-PACKAGE MASTER PROPERTY PORTFOLIO & CASH-FLOW ENGINE
//   Reads live Drive `property-projects-plan*.json` + `WbsPortfolioState.json`
//   Includes browser-preview fallback dataset with full schema parity
// ============================================================================

const WBS_STATE_STORAGE_KEY = "parcelcraft_wbs_state_v1";
const EXPENSES_STORAGE_KEY = "parcelcraft_expenses_v1";
const HISTORY_STORAGE_KEY = "parcelcraft_history_v1";

function _wbsPropSlug() {
  return (typeof getActivePropertySlug === "function") ? getActivePropertySlug() : "Parcel";
}

function _wbsPropTitle() {
  return (typeof getActivePropertyDisplayTitle === "function") ? getActivePropertyDisplayTitle() : "Active Property";
}

const FALLBACK_WBS_PLAN = {
  schema_version: "2026-12-16-v1",
  property_id: "PROP-01",
  property_address: "Sample Property Portfolio",
  portfolio_reference_totals: {
    wbs_zone_workbooks_count: 3,
    atomic_work_packages_count: 4,
    named_options_count: 5,
    total_diy_hours_est: 88,
    reference_baseline_midpoint_usd: 11285,
    actual_net_spend_to_date: 0
  },
  wbs_zone_workbooks: [
    { wbs_id: "WBS-01", structure_id: "STR-RES-1", building_name: "Main Residence", zone_or_room: "Basement / Core", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-02", structure_id: "STR-RES-1", building_name: "Main Residence", zone_or_room: "Electrical Service", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-03", structure_id: "STR-GAR-1", building_name: "Detached Garage", zone_or_room: "Workshop Bay", spreadsheet_url: "", folder_url: "" }
  ],
  work_packages: [
    {
      project_code: "WP-01-01", wbs_zone: "WBS-01", legacy_parent_prj: "SCN-CORE",
      project_title: "Basement Partition Strip & Utility Access Clearout",
      trade_discipline: "Selective Demolition", structure_id: "STR-RES-1", building_name: "Main Residence",
      zone_or_room: "Basement / Core", phase_tier: "Tier 1 - Demolition & Substructure Prep",
      commitment_status: "Active Gut / Concept", upstream_prerequisites: "NONE",
      unlocks_downstream: "WP-01-02, WP-02-01",
      critical_hold_point: "Clear non-structural partitions and verify main girder clear height (GAP-003).",
      season_window: "Any Season (Interior)", reference_option_id: "OPT-0101-A",
      diy_hours_est: 24, contractor_days_est: 0, execution_order_rank: 1,
      open_data_gaps: "GAP-003", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0101-A", name: "DIY Partition Strip + Debris Haul", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 24, days: 0, total_low: 650, total_high: 1150, total_mid: 900, notes: "Opens basement core for rough-in inspection." }
      ]
    },
    {
      project_code: "WP-01-02", wbs_zone: "WBS-01", legacy_parent_prj: "SCN-CORE",
      project_title: "Mudsill Treatment & Rim-Joist Rigid Foam Air-Sealing",
      trade_discipline: "Thermal & Moisture Envelope", structure_id: "STR-RES-1", building_name: "Main Residence",
      zone_or_room: "Basement / Core", phase_tier: "Tier 2 - Envelope Framing & MEP Rough-In",
      commitment_status: "Uncommitted Concept", upstream_prerequisites: "WP-01-01",
      unlocks_downstream: "NONE",
      critical_hold_point: "Verify dry sill readings and install 2-in rigid XPS rim blocks.",
      season_window: "Any Season (Interior)", reference_option_id: "OPT-0102-A",
      diy_hours_est: 16, contractor_days_est: 0, execution_order_rank: 2,
      open_data_gaps: "GAP-004", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0102-A", name: "DIY Borate + XPS / Spray-Foam Rim Seal", scope_type: "Repair & Preservation", tax_treat: "Operating Repair", hrs: 16, days: 0, total_low: 420, total_high: 680, total_mid: 550, notes: "Follows WP-01-01 interior strip." },
        { opt_id: "OPT-0102-B", name: "Turnkey Closed-Cell Spray Foam Rim + Walls", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 2, days: 1, total_low: 2400, total_high: 3600, total_mid: 3000, notes: "Contractor closed-cell application." }
      ]
    },
    {
      project_code: "WP-02-01", wbs_zone: "WBS-02", legacy_parent_prj: "SCN-GARAGE",
      project_title: "Main Service Upgrade -> 200A Copper-Bus Load Center & Surge",
      trade_discipline: "Electrical Distribution", structure_id: "STR-RES-1", building_name: "Main Residence",
      zone_or_room: "Electrical Service", phase_tier: "Tier 3 - Primary MEP & Shutoff Hubs",
      commitment_status: "Safety Priority", upstream_prerequisites: "WP-01-01",
      unlocks_downstream: "WP-03-01",
      critical_hold_point: "Coordinate utility meter disconnect & local electrical rough-in before re-energizing.",
      season_window: "Any Season (Priority)", reference_option_id: "OPT-0201-A",
      diy_hours_est: 8, contractor_days_est: 1, execution_order_rank: 3,
      open_data_gaps: "GAP-001", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0201-A", name: "Licensed Electrician 200A Main Swap w/ Whole-Home Surge", scope_type: "Safety / Capital", tax_treat: "Capital Basis Eligible", hrs: 8, days: 1, total_low: 2400, total_high: 3800, total_mid: 3100, notes: "Upgrades legacy main panel to modern 200A copper bus." },
        { opt_id: "OPT-0201-B", name: "400A Class-320 Service + Generator Transfer Switch", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 12, days: 2, total_low: 4800, total_high: 6900, total_mid: 5850, notes: "Supports detached shop feeder + standby generator." }
      ]
    },
    {
      project_code: "WP-03-01", wbs_zone: "WBS-03", legacy_parent_prj: "SCN-SHOP",
      project_title: "Detached Garage Workshop Finish, Sub-Panel Feeder & Unit Heater",
      trade_discipline: "Structural Framing & Shop MEP", structure_id: "STR-GAR-1", building_name: "Detached Garage",
      zone_or_room: "Workshop Bay", phase_tier: "Tier 4 - Shop & Exterior Outbuildings",
      commitment_status: "Uncommitted Concept", upstream_prerequisites: "WP-02-01",
      unlocks_downstream: "NONE",
      critical_hold_point: "Verify frost-free trench depth for underground feeder & gas supply before backfill.",
      season_window: "Frost-Free Trenching Window (Apr-Oct)", reference_option_id: "OPT-0301-A",
      diy_hours_est: 40, contractor_days_est: 1, execution_order_rank: 4,
      open_data_gaps: "GAP-005", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0301-A", name: "Type-X Wall Liner + 100A Sub-Panel + Unit Heater", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 40, days: 1, total_low: 5400, total_high: 8070, total_mid: 6735, notes: "Converts garage bay into four-season shop." }
      ]
    }
  ],
  adversarial_gc_audit_log: [
    {
      audit_id: "AUD-SAMPLE-01",
      date: "2026-12-15",
      defect_class: "Multi-Trade Scope Sequencing",
      severity: "HIGH",
      target_scope: "Basement Core (WP-01-01 -> WP-01-02)",
      finding: "Combined demolition, sill treatment, and closed-cell spray foam into one unsequenced line item.",
      resolution_or_gate: "RESOLVED — Split into sequential trade work packages with hard prerequisite gates."
    },
    {
      audit_id: "AUD-SAMPLE-02",
      date: "2026-12-15",
      defect_class: "Service Capacity Gate",
      severity: "CRITICAL",
      target_scope: "Main Electrical Panel (WP-02-01)",
      finding: "High-draw workshop and 240V EV loads require main service headroom verification prior to feeder trenching.",
      resolution_or_gate: "ACTIVE GATE — WP-02-01 set as upstream prerequisite for Detached Shop WP-03-01."
    }
  ]
};

const WBS_PLAN_STORAGE_KEY = "parcelcraft_wbs_plan_v1";
let _wbsActiveTab = "packages"; // "packages" | "cashflow" | "zones" | "audits" | "ledger" | "shopping" | "tools"
let _wbsSubTool = "shopping"; // "shopping" | "costbook" | "roadmap" | "compare" | "preflight" | "checklist" | "engcad"
let _wbsShowAddForm = false;
let _wbsEditingCode = null;
let _wbsFilters = { structure: "ALL", tier: "ALL", readiness: "ALL", season: "ALL", zone: "ALL", query: "" };

function getWbsRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function createEmptyWbsPlan() {
  return {
    schema_version: "2026-12-24-empty",
    property_id: "",
    property_address: "",
    portfolio_reference_totals: {
      wbs_zone_workbooks_count: 0,
      atomic_work_packages_count: 0,
      named_options_count: 0,
      total_diy_hours_est: 0,
      reference_baseline_midpoint_usd: 0,
      actual_net_spend_to_date: 0
    },
    wbs_zone_workbooks: [],
    work_packages: [],
    adversarial_gc_audit_log: []
  };
}

function getWbsPlanData() {
  const root = getWbsRoot();
  if (typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime()) {
    const live = root.__wbsPlanData && Array.isArray(root.__wbsPlanData.work_packages)
      ? root.__wbsPlanData
      : createEmptyWbsPlan();
    root.__wbsPlanData = live;
    return { plan: live, isLiveDrive: true };
  }
  if (root.__wbsPlanData && Array.isArray(root.__wbsPlanData.work_packages)) {
    return { plan: root.__wbsPlanData, isLiveDrive: true };
  }
  try {
    const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(WBS_PLAN_STORAGE_KEY) || "null") : null;
    if (saved && Array.isArray(saved.work_packages)) {
      root.__wbsPlanData = saved;
      return { plan: saved, isLiveDrive: true };
    }
  } catch (e) {}
  return { plan: FALLBACK_WBS_PLAN, isLiveDrive: false };
}

function saveWbsPlanData(nextPlan, persistRemote = true) {
  const root = getWbsRoot();
  const clean = nextPlan && Array.isArray(nextPlan.work_packages)
    ? nextPlan
    : createEmptyWbsPlan();
  root.__wbsPlanData = clean;
  if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(WBS_PLAN_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistWbsPlan === "function") {
    root.__persistWbsPlan(clean);
  }
  return clean;
}

function getPropertyExpensesList() {
  const root = getWbsRoot();
  if (Array.isArray(root.__propertyExpenses)) return root.__propertyExpenses;
  if (typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime()) {
    root.__propertyExpenses = [];
    return root.__propertyExpenses;
  }
  try {
    const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(EXPENSES_STORAGE_KEY) || "null") : null;
    if (Array.isArray(saved)) {
      root.__propertyExpenses = saved;
      return saved;
    }
  } catch (e) {}
  return [];
}

function savePropertyExpensesList(list, persistRemote = true) {
  const root = getWbsRoot();
  const clean = Array.isArray(list) ? list.filter(Boolean) : [];
  root.__propertyExpenses = clean;
  if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPropertyExpenses === "function") {
    root.__persistPropertyExpenses(clean);
  }
  return clean;
}

function addPropertyExpense(input) {
  if (!input || (!String(input.description || "").trim() && !String(input.vendor || "").trim())) return null;
  const list = [...getPropertyExpensesList()];
  const id = String(input.id || ("EXP-" + Date.now())).trim();
  const rec = {
    id,
    date: String(input.date || new Date().toISOString().slice(0, 10)).trim(),
    vendor: String(input.vendor || "Vendor").trim(),
    category: String(input.category || "Capital Improvement").trim(),
    basisType: String(input.basisType || "CAPITAL_BASIS").trim(),
    projectCode: String(input.projectCode || "").trim(),
    structureId: String(input.structureId || "STR-01").trim(),
    amountUsd: Number(input.amountUsd || 0) || 0,
    description: String(input.description || "").trim()
  };
  const idx = list.findIndex(x => x.id === id);
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], rec);
  else list.push(rec);
  return savePropertyExpensesList(list);
}

function deletePropertyExpense(id) {
  const list = getPropertyExpensesList().filter(x => x.id !== id);
  return savePropertyExpensesList(list);
}

function getPropertyHistoryList() {
  const root = getWbsRoot();
  if (Array.isArray(root.__propertyHistory)) return root.__propertyHistory;
  if (typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime()) {
    root.__propertyHistory = [];
    return root.__propertyHistory;
  }
  try {
    const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "null") : null;
    if (Array.isArray(saved)) {
      root.__propertyHistory = saved;
      return saved;
    }
  } catch (e) {}
  return [];
}

function savePropertyHistoryList(list, persistRemote = true) {
  const root = getWbsRoot();
  const clean = Array.isArray(list) ? list.filter(Boolean) : [];
  root.__propertyHistory = clean;
  if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPropertyHistory === "function") {
    root.__persistPropertyHistory(clean);
  }
  return clean;
}

function addPropertyHistoryEvent(input) {
  if (!input || !String(input.title || "").trim()) return null;
  const list = [...getPropertyHistoryList()];
  const id = String(input.id || ("HIS-" + Date.now())).trim();
  const rec = {
    id,
    eventDate: String(input.eventDate || new Date().toISOString().slice(0, 10)).trim(),
    eraType: String(input.eraType || "Acquisition / Milestone").trim(),
    structureId: String(input.structureId || "PARCEL").trim(),
    title: String(input.title || "").trim(),
    details: String(input.details || "").trim(),
    sourceDoc: String(input.sourceDoc || "").trim()
  };
  const idx = list.findIndex(x => x.id === id);
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], rec);
  else list.push(rec);
  list.sort((a, b) => String(b.eventDate || "").localeCompare(String(a.eventDate || "")));
  return savePropertyHistoryList(list);
}

function deletePropertyHistoryEvent(id) {
  const list = getPropertyHistoryList().filter(x => x.id !== id);
  return savePropertyHistoryList(list);
}

function saveNewExpenseUI(btnEl) {
  const wrap = btnEl ? btnEl.closest(".wbs-exp-form") : null;
  if (!wrap) return;
  const description = (wrap.querySelector(".we-desc")?.value || "").trim();
  const vendor = (wrap.querySelector(".we-vend")?.value || "").trim();
  if (!description && !vendor) return;
  addPropertyExpense({
    date: wrap.querySelector(".we-date")?.value || new Date().toISOString().slice(0, 10),
    vendor: vendor || "Vendor",
    category: wrap.querySelector(".we-cat")?.value || "Capital Improvement",
    basisType: wrap.querySelector(".we-basis")?.value || "CAPITAL_BASIS",
    projectCode: wrap.querySelector(".we-wp")?.value || "",
    structureId: wrap.querySelector(".we-bldg")?.value || "STR-01",
    amountUsd: parseFloat(wrap.querySelector(".we-amt")?.value || "0") || 0,
    description
  });
  renderWbsPortfolioModal();
}

function deleteExpenseUI(id) {
  const prev = getPropertyExpensesList().find(x => x && x.id === id);
  deletePropertyExpense(id);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.description || "Receipt",
      undo: () => {
        const list = getPropertyExpensesList().slice();
        if (!list.some(x => x && x.id === snap.id)) list.unshift(snap);
        savePropertyExpensesList(list, true);
        renderWbsPortfolioModal();
      },
      redo: () => {
        deletePropertyExpense(snap.id);
        renderWbsPortfolioModal();
      }
    });
  }
  renderWbsPortfolioModal();
}

function saveNewHistoryUI(btnEl) {
  const wrap = btnEl ? btnEl.closest(".wbs-hist-form") : null;
  if (!wrap) return;
  const title = (wrap.querySelector(".wh-title")?.value || "").trim();
  if (!title) return;
  addPropertyHistoryEvent({
    eventDate: wrap.querySelector(".wh-date")?.value || new Date().toISOString().slice(0, 10),
    eraType: wrap.querySelector(".wh-era")?.value || "Construction",
    structureId: wrap.querySelector(".wh-bldg")?.value || "PARCEL",
    title,
    details: wrap.querySelector(".wh-det")?.value || "",
    sourceDoc: wrap.querySelector(".wh-src")?.value || ""
  });
  renderWbsPortfolioModal();
}

function deleteHistoryUI(id) {
  const prev = getPropertyHistoryList().find(x => x && x.id === id);
  deletePropertyHistoryEvent(id);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.title || "History Event",
      undo: () => {
        const list = getPropertyHistoryList().slice();
        if (!list.some(x => x && x.id === snap.id)) list.unshift(snap);
        savePropertyHistoryList(list, true);
        renderWbsPortfolioModal();
      },
      redo: () => {
        deletePropertyHistoryEvent(snap.id);
        renderWbsPortfolioModal();
      }
    });
  }
  renderWbsPortfolioModal();
}

function addOrUpdateWbsWorkPackage(wpInput) {
  if (!wpInput || !String(wpInput.project_code || "").trim()) return null;
  const code = String(wpInput.project_code).trim().toUpperCase();
  const { plan } = getWbsPlanData();
  const cloned = JSON.parse(JSON.stringify(plan));
  const pkgs = cloned.work_packages || [];
  const mid = Number(wpInput.est_mid_usd !== undefined ? wpInput.est_mid_usd : (wpInput.options && wpInput.options[0] ? wpInput.options[0].total_mid : 0)) || 0;
  const hrs = Number(wpInput.diy_hours_est || 8) || 0;
  const item = {
    project_code: code,
    wbs_zone: String(wpInput.wbs_zone || "WBS-01").trim(),
    legacy_parent_prj: String(wpInput.legacy_parent_prj || "").trim(),
    project_title: String(wpInput.project_title || code).trim(),
    trade_discipline: String(wpInput.trade_discipline || "General Construction").trim(),
    structure_id: String(wpInput.structure_id || "STR-01").trim(),
    building_name: String(wpInput.building_name || wpInput.structure_id || "Main Property").trim(),
    zone_or_room: String(wpInput.zone_or_room || "General").trim(),
    phase_tier: String(wpInput.phase_tier || "Tier 1 - Site & Prep").trim(),
    commitment_status: String(wpInput.commitment_status || "Planned").trim(),
    upstream_prerequisites: String(wpInput.upstream_prerequisites || "NONE").trim() || "NONE",
    unlocks_downstream: String(wpInput.unlocks_downstream || "NONE").trim() || "NONE",
    critical_hold_point: String(wpInput.critical_hold_point || "").trim(),
    season_window: String(wpInput.season_window || "Any Season").trim(),
    reference_option_id: `OPT-${code.replace(/[^A-Z0-9]/g, "")}-A`,
    diy_hours_est: hrs,
    contractor_days_est: Number(wpInput.contractor_days_est || 0) || 0,
    execution_order_rank: Number(wpInput.execution_order_rank || pkgs.length + 1) || pkgs.length + 1,
    open_data_gaps: String(wpInput.open_data_gaps || "None").trim(),
    actual_net_spend_to_date: Number(wpInput.actual_net_spend_to_date || 0) || 0,
    options: Array.isArray(wpInput.options) && wpInput.options.length
      ? wpInput.options
      : [{
          opt_id: `OPT-${code.replace(/[^A-Z0-9]/g, "")}-A`,
          name: String(wpInput.option_name || "Baseline Scope"),
          scope_type: "Capital Improvement",
          tax_treat: "Capital Basis Eligible",
          hrs,
          days: Number(wpInput.contractor_days_est || 0) || 0,
          total_low: Math.round(mid * 0.85),
          total_high: Math.round(mid * 1.15),
          total_mid: mid,
          notes: String(wpInput.notes || "")
        }]
  };
  const idx = pkgs.findIndex((p) => p.project_code === code);
  if (idx >= 0) pkgs[idx] = item;
  else pkgs.push(item);
  cloned.work_packages = pkgs;
  saveWbsPlanData(cloned, true);
  return item;
}

function deleteWbsWorkPackage(code) {
  const { plan } = getWbsPlanData();
  const cloned = JSON.parse(JSON.stringify(plan));
  cloned.work_packages = (cloned.work_packages || []).filter((p) => p.project_code !== code);
  saveWbsPlanData(cloned, true);
  return cloned.work_packages.length;
}

function toggleAddWbsPackageForm(editCode) {
  if (editCode) {
    _wbsEditingCode = editCode;
    _wbsShowAddForm = true;
  } else {
    _wbsEditingCode = null;
    _wbsShowAddForm = !_wbsShowAddForm;
  }
  renderWbsPortfolioModal();
}

function saveWbsWorkPackageFromUI(btnEl) {
  const form = btnEl ? btnEl.closest(".wbs-crud-form") : document.querySelector("#wbs-body .wbs-crud-form");
  if (!form) return;
  const code = String(form.querySelector(".wbs-f-code")?.value || "").trim();
  const title = String(form.querySelector(".wbs-f-title")?.value || "").trim();
  if (!code || !title) return;
  addOrUpdateWbsWorkPackage({
    project_code: code,
    project_title: title,
    structure_id: form.querySelector(".wbs-f-struct")?.value || "STR-01",
    zone_or_room: form.querySelector(".wbs-f-zone")?.value || "General",
    trade_discipline: form.querySelector(".wbs-f-trade")?.value || "General Construction",
    phase_tier: form.querySelector(".wbs-f-tier")?.value || "Tier 1 - Site & Prep",
    upstream_prerequisites: form.querySelector(".wbs-f-prereq")?.value || "NONE",
    season_window: form.querySelector(".wbs-f-season")?.value || "Any Season",
    est_mid_usd: Number(form.querySelector(".wbs-f-mid")?.value || 1500) || 0,
    diy_hours_est: Number(form.querySelector(".wbs-f-hrs")?.value || 8) || 0,
    critical_hold_point: form.querySelector(".wbs-f-hold")?.value || ""
  });
  _wbsShowAddForm = false;
  _wbsEditingCode = null;
  renderWbsPortfolioModal();
}

function deleteWbsWorkPackageUI(code) {
  const { plan } = getWbsPlanData();
  const prev = (plan.work_packages || []).find(w => w && w.project_code === code);
  deleteWbsWorkPackage(code);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.project_title || code,
      undo: () => {
        addOrUpdateWbsWorkPackage(snap);
        renderWbsPortfolioModal();
      },
      redo: () => {
        deleteWbsWorkPackage(code);
        renderWbsPortfolioModal();
      }
    });
  }
  renderWbsPortfolioModal();
}

function normalizeWbsState(raw) {
  const mRaw = Number(raw && raw.monthlyBudgetUsd);
  const monthlyBudgetUsd = Number.isFinite(mRaw) && mRaw >= 1 ? Math.min(1000000, Math.round(mRaw)) : 2500;
  const workPackages = {};
  if (raw && raw.workPackages && typeof raw.workPackages === "object") {
    for (const [code, rec] of Object.entries(raw.workPackages)) {
      if (!code || !rec || typeof rec !== "object") continue;
      const spend = Number(rec.actualSpendUsd);
      workPackages[code] = {
        selectedOptId: rec.selectedOptId ? String(rec.selectedOptId) : "",
        status: ["Not Started", "In Progress", "Done", "Deferred"].includes(rec.status) ? rec.status : "Not Started",
        actualSpendUsd: Number.isFinite(spend) && spend >= 0 ? spend : 0,
        notes: rec.notes ? String(rec.notes) : ""
      };
    }
  }
  return { monthlyBudgetUsd, workPackages };
}

function getWbsState() {
  const root = getWbsRoot();
  if (!root.__wbsState) {
    let parsed = null;
    if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try {
        if (typeof localStorage !== "undefined") {
          parsed = JSON.parse(localStorage.getItem(WBS_STATE_STORAGE_KEY) || "null");
        }
      } catch (e) {}
    }
    root.__wbsState = normalizeWbsState(parsed || {});
  }
  return root.__wbsState;
}

function setWbsState(nextState, persistLocal = true, persistDrive = false) {
  const clean = normalizeWbsState(nextState || {});
  const root = getWbsRoot();
  root.__wbsState = clean;
  if (persistLocal && !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(WBS_STATE_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (e) {}
  }
  if (persistDrive && typeof root.__persistWbsState === "function") {
    root.__persistWbsState(clean);
  }
  return clean;
}

function parseWpCodeList(raw) {
  const txt = String(raw == null ? "" : raw).trim();
  if (!txt || txt.toUpperCase() === "NONE") return [];
  return txt.split(/[,;\s]+/).map(s => s.trim()).filter(s => /^WP-/i.test(s));
}

function getActiveWpOption(wp, ov) {
  const opts = Array.isArray(wp && wp.options) ? wp.options : [];
  if (!opts.length) return null;
  if (ov && ov.selectedOptId) {
    const hit = opts.find(o => o.opt_id === ov.selectedOptId);
    if (hit) return hit;
  }
  if (wp.reference_option_id) {
    const ref = opts.find(o => o.opt_id === wp.reference_option_id);
    if (ref) return ref;
  }
  return opts[0];
}

function computeWbsPortfolioMetrics(planData, wbsStateInput) {
  const plan = (planData && Array.isArray(planData.work_packages)) ? planData : FALLBACK_WBS_PLAN;
  const st = normalizeWbsState(wbsStateInput || getWbsState());
  const wps = plan.work_packages || [];
  const byCode = {};

  // First pass: resolve chosen options & user status
  wps.forEach(wp => {
    const code = wp.project_code;
    const ov = st.workPackages[code] || {};
    const status = ov.status || (wp.commitment_status === "Completed" ? "Done" : "Not Started");
    const opt = getActiveWpOption(wp, ov);
    const low = Number(opt ? opt.total_low : wp.ref_low || 0) || 0;
    const high = Number(opt ? opt.total_high : wp.ref_high || 0) || 0;
    const mid = Number(opt ? opt.total_mid : wp.ref_midpoint || ((low + high) * 0.5)) || 0;
    const diyHrs = Number(opt ? opt.hrs : wp.diy_hours_est || 0) || 0;
    const contractorDays = Number(opt ? opt.days : wp.contractor_days_est || 0) || 0;
    const baseSpend = Number(wp.actual_net_spend_to_date || 0) || 0;
    const actualSpend = ov.actualSpendUsd !== undefined && ov.actualSpendUsd > 0 ? ov.actualSpendUsd : baseSpend;
    const taxTreat = opt ? (opt.tax_treat || "") : "";
    byCode[code] = {
      wp,
      ov,
      status,
      readiness: "READY",
      unmetPrereqs: [],
      activeOpt: opt,
      low,
      mid,
      high,
      diyHrs,
      contractorDays,
      actualSpend,
      taxTreat
    };
  });

  // Second pass: resolve dependency readiness
  let doneCount = 0, inProgressCount = 0, readyCount = 0, blockedCount = 0, deferredCount = 0;
  let sumLow = 0, sumMid = 0, sumHigh = 0, capitalBasisMid = 0, actualSpend = 0, totalDiyHrs = 0, totalContractorDays = 0;
  const tierMap = new Map();

  wps.forEach(wp => {
    const rec = byCode[wp.project_code];
    const prereqs = parseWpCodeList(wp.upstream_prerequisites);
    const unmet = prereqs.filter(pCode => {
      const pr = byCode[pCode];
      return pr ? pr.status !== "Done" : false;
    });
    rec.unmetPrereqs = unmet;

    if (rec.status === "Done") {
      rec.readiness = "DONE";
      doneCount++;
    } else if (rec.status === "Deferred") {
      rec.readiness = "DEFERRED";
      deferredCount++;
    } else if (rec.status === "In Progress") {
      rec.readiness = "IN_PROGRESS";
      inProgressCount++;
    } else if (unmet.length > 0) {
      rec.readiness = "BLOCKED";
      blockedCount++;
    } else {
      rec.readiness = "READY";
      readyCount++;
    }

    if (rec.status !== "Deferred") {
      sumLow += rec.low;
      sumMid += rec.mid;
      sumHigh += rec.high;
      if (/capital/i.test(rec.taxTreat)) capitalBasisMid += rec.mid;
      totalDiyHrs += rec.diyHrs;
      totalContractorDays += rec.contractorDays;
    }
    actualSpend += rec.actualSpend;

    const tName = wp.phase_tier || "Unassigned Tier";
    if (!tierMap.has(tName)) {
      tierMap.set(tName, { tier: tName, count: 0, doneCount: 0, readyCount: 0, midTotal: 0, remainingMid: 0, diyHrs: 0 });
    }
    const tr = tierMap.get(tName);
    tr.count++;
    if (rec.status === "Done") tr.doneCount++;
    if (rec.readiness === "READY") tr.readyCount++;
    if (rec.status !== "Deferred") {
      tr.midTotal += rec.mid;
      if (rec.status !== "Done") tr.remainingMid += Math.max(0, rec.mid - rec.actualSpend);
      tr.diyHrs += rec.diyHrs;
    }
  });

  const remainingMid = Math.max(0, wps.reduce((acc, wp) => {
    const rec = byCode[wp.project_code];
    if (rec.status === "Done" || rec.status === "Deferred") return acc;
    return acc + Math.max(0, rec.mid - rec.actualSpend);
  }, 0));

  const monthsToFund = st.monthlyBudgetUsd > 0 ? Number((remainingMid / st.monthlyBudgetUsd).toFixed(1)) : 0;
  const byTier = Array.from(tierMap.values()).sort((a, b) => a.tier.localeCompare(b.tier));

  return {
    monthlyBudgetUsd: st.monthlyBudgetUsd,
    totalCount: wps.length,
    doneCount,
    inProgressCount,
    readyCount,
    blockedCount,
    deferredCount,
    sumLow: Math.round(sumLow),
    sumMid: Math.round(sumMid),
    sumHigh: Math.round(sumHigh),
    capitalBasisMid: Math.round(capitalBasisMid),
    actualSpend: Number(actualSpend.toFixed(2)),
    remainingMid: Math.round(remainingMid),
    totalDiyHrs: Math.round(totalDiyHrs),
    totalContractorDays: Math.round(totalContractorDays),
    monthsToFund,
    byCode,
    byTier
  };
}

function filterWbsWorkPackages(planData, metrics, filters) {
  const plan = (planData && Array.isArray(planData.work_packages)) ? planData : FALLBACK_WBS_PLAN;
  const flt = filters || _wbsFilters;
  const q = String(flt.query || "").trim().toLowerCase();

  return (plan.work_packages || []).filter(wp => {
    const rec = metrics.byCode[wp.project_code];
    if (flt.structure && flt.structure !== "ALL" && wp.structure_id !== flt.structure) return false;
    if (flt.tier && flt.tier !== "ALL" && wp.phase_tier !== flt.tier) return false;
    if (flt.zone && flt.zone !== "ALL" && wp.wbs_zone !== flt.zone) return false;
    if (flt.readiness && flt.readiness !== "ALL" && rec && rec.readiness !== flt.readiness) return false;
    if (flt.season === "ANY_SEASON" && !/any season/i.test(wp.season_window || "")) return false;
    if (flt.season === "FROST_FREE" && !/frost|may|spring|above-freezing|warm/i.test(wp.season_window || "")) return false;
    if (q) {
      const hay = `${wp.project_code} ${wp.wbs_zone} ${wp.legacy_parent_prj || ""} ${wp.project_title} ${wp.trade_discipline} ${wp.building_name} ${wp.zone_or_room} ${wp.critical_hold_point || ""} ${wp.open_data_gaps || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function mapWbsToTargetId(wp) {
  if (!wp) return "STR-01";
  const st = String(wp.structure_id || "").toUpperCase();
  if (/^STR-0[2-8]$/.test(st)) return st;
  const z = `${wp.zone_or_room || ""} ${wp.project_title || ""}`.toLowerCase();
  if (z.includes("garage")) return "RM-GARAGE";
  if (z.includes("laundry") || z.includes("utility")) return "RM-UTILITY";
  if (z.includes("crawl")) return "RM-KITCHEN";
  if (z.includes("kitchen")) return "RM-KITCHEN";
  if (z.includes("bath")) return "RM-BATH1";
  if (z.includes("office")) return "RM-OFFICE1";
  if (z.includes("living")) return "RM-LIVING";
  if (z.includes("dining")) return "RM-DINING";
  if (z.includes("well") || z.includes("mechanical") || z.includes("storage 1") || z.includes("basement")) return "RM-LL-MECH";
  return st.startsWith("STR-") ? st : "STR-01";
}

function flyToWbsTarget(projectCode) {
  const { plan } = getWbsPlanData();
  const wp = (plan.work_packages || []).find(w => w.project_code === projectCode);
  if (!wp) return;
  const targetId = mapWbsToTargetId(wp);
  if (typeof focusItemIn3DWorkspace === "function") {
    focusItemIn3DWorkspace(targetId, { inspectorTab: "specs", label: wp.project_title });
    return;
  }
  closeWbsPortfolioModal();
  if (typeof selectItem === "function") selectItem(targetId, true);
}

function launch3DScenarioFromWp(projectCode) {
  const { plan } = getWbsPlanData();
  const wp = (plan.work_packages || []).find(w => w.project_code === projectCode);
  if (!wp || typeof SCEN_STATE === "undefined") return null;

  const targetId = mapWbsToTargetId(wp);
  const existing = (SCEN_STATE.scenarios || []).find(
    s => !s.locked && (s.wbsCode === wp.project_code || (wp.legacy_parent_prj && s.id === wp.legacy_parent_prj))
  );
  let activeScen = existing;
  if (existing) {
    SCEN_STATE.activeId = existing.id;
    SCEN_STATE.viewMode = "proposed";
    saveScenariosToStorage();
  } else {
    const shortTitle = String(wp.project_title || "").slice(0, 44);
    activeScen = createScenario(`${wp.project_code}: ${shortTitle}`, {
      targetId,
      desc: `${wp.trade_discipline} (${wp.phase_tier}) — ${wp.critical_hold_point || ""}`,
      demolishedIds: [],
      elements: []
    });
    activeScen.wbsCode = wp.project_code;
    saveScenariosToStorage();
  }

  closeWbsPortfolioModal();
  if (typeof syncScenarioAfterMutation === "function") syncScenarioAfterMutation(true);
  if (typeof setLeftTab === "function" && typeof state !== "undefined" && state.leftTab !== "planner") setLeftTab("planner");
  if (typeof setPlannerSubTab === "function") setPlannerSubTab("build");
  if (typeof showDesktopToast === "function") {
    showDesktopToast("3D Scenario Ready", `${activeScen.name} -> target ${targetId}`, { hideFileActions: true });
  }
  return activeScen;
}

// ============================================================================
// Modal Controllers & Renderers (#wbs-modal)
// ============================================================================
function escWbs(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function openWbsPortfolioModal(initialTab, subTool) {
  if (initialTab) _wbsActiveTab = initialTab;
  if (subTool) _wbsSubTool = subTool;
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("wbs-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderWbsPortfolioModal();
}

function closeWbsPortfolioModal() {
  if (typeof setActiveWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "projects") {
    setActiveWorkspace("3d");
    return;
  }
  const modal = document.getElementById("wbs-modal");
  if (modal) modal.style.display = "none";
}

function setWbsPortfolioTab(tab, subTool) {
  if (typeof toggleWbsActionsMenu === "function") toggleWbsActionsMenu(false);
  const validTabs = ["packages", "cashflow", "zones", "audits", "ledger", "history", "shopping", "tools"];
  _wbsActiveTab = validTabs.includes(tab) ? tab : "packages";
  if (subTool) {
    _wbsSubTool = subTool;
  } else if (_wbsActiveTab === "shopping" && !["shopping", "costbook"].includes(_wbsSubTool)) {
    _wbsSubTool = "shopping";
  } else if (_wbsActiveTab === "tools" && !["roadmap", "compare", "preflight", "checklist", "engcad"].includes(_wbsSubTool)) {
    _wbsSubTool = "roadmap";
  }
  renderWbsPortfolioModal();
}

function getWbsSubTool() {
  return _wbsSubTool;
}

function getWbsPortfolioTab() {
  return _wbsActiveTab;
}

function stepBackWbsSubView() {
  if (_wbsActiveTab === "packages" && _wbsShowAddForm) {
    _wbsShowAddForm = false;
    _wbsEditingCode = null;
    renderWbsPortfolioModal();
    return true;
  }
  return false;
}

function toggleWbsActionsMenu(force) {
  if (typeof document === "undefined") return;
  const menu = document.getElementById("wbs-actions-menu");
  const btn = document.getElementById("btn-wbs-actions");
  if (!menu) return;
  const open = typeof force === "boolean" ? force : menu.style.display !== "flex";
  menu.style.display = open ? "flex" : "none";
  if (btn && typeof btn.setAttribute === "function") btn.setAttribute("aria-expanded", open ? "true" : "false");
}
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("click", (ev) => {
    const wrap = document.getElementById("wbs-actions-wrap");
    if (wrap && typeof wrap.contains === "function" && !wrap.contains(ev.target)) {
      toggleWbsActionsMenu(false);
    }
  });
}

function onWbsFilterChange() {
  _wbsFilters.structure = document.getElementById("wbs-flt-struct")?.value || "ALL";
  _wbsFilters.tier = document.getElementById("wbs-flt-tier")?.value || "ALL";
  _wbsFilters.readiness = document.getElementById("wbs-flt-ready")?.value || "ALL";
  _wbsFilters.season = document.getElementById("wbs-flt-season")?.value || "ALL";
  _wbsFilters.query = document.getElementById("wbs-flt-search")?.value || "";
  renderWbsPortfolioModal();
}

function resetWbsFiltersUI() {
  _wbsFilters = { structure: "ALL", tier: "ALL", readiness: "ALL", season: "ALL", zone: "ALL", query: "" };
  ["wbs-flt-struct", "wbs-flt-tier", "wbs-flt-ready", "wbs-flt-season"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "ALL";
  });
  const sEl = document.getElementById("wbs-flt-search");
  if (sEl) sEl.value = "";
  renderWbsPortfolioModal();
}

function mutateWpUserEntry(code, updater) {
  const cur = getWbsState();
  const next = JSON.parse(JSON.stringify(cur));
  if (!next.workPackages[code]) {
    next.workPackages[code] = { selectedOptId: "", status: "Not Started", actualSpendUsd: 0, notes: "" };
  }
  updater(next.workPackages[code]);
  setWbsState(next, true, true);
  renderWbsPortfolioModal();
}

function onWbsOptionChange(code, optId) {
  mutateWpUserEntry(code, rec => { rec.selectedOptId = optId; });
}

function onWbsStatusChange(code, status) {
  mutateWpUserEntry(code, rec => { rec.status = status; });
}

function onWbsActualSpendChange(code, val) {
  const num = parseFloat(val);
  mutateWpUserEntry(code, rec => { rec.actualSpendUsd = Number.isFinite(num) && num >= 0 ? num : 0; });
}

function onWbsMonthlyBudgetChange(val) {
  const num = parseFloat(val);
  if (!Number.isFinite(num)) return;
  const cur = getWbsState();
  cur.monthlyBudgetUsd = Math.max(1, Math.min(1000000, Math.round(num)));
  setWbsState(cur, true, true);
  renderWbsPortfolioModal();
}

function jumpToWbsCode(code) {
  _wbsActiveTab = "packages";
  _wbsFilters = { structure: "ALL", tier: "ALL", readiness: "ALL", season: "ALL", zone: "ALL", query: code };
  const sEl = document.getElementById("wbs-flt-search");
  if (sEl) sEl.value = code;
  renderWbsPortfolioModal();
}

function filterWbsByZoneUI(zoneId) {
  _wbsActiveTab = "packages";
  _wbsFilters = { structure: "ALL", tier: "ALL", readiness: "ALL", season: "ALL", zone: zoneId || "ALL", query: "" };
  renderWbsPortfolioModal();
}

function _getWbsBuildingNameMap(plan) {
  const map = new Map();
  if (typeof getPropertyStructuresList === "function") {
    (getPropertyStructuresList() || []).forEach(s => { if (s && s.id && s.name) map.set(s.id, s.name); });
  }
  ((plan && plan.wbs_zone_workbooks) || []).forEach(z => { if (z && z.structure_id && z.building_name && !map.has(z.structure_id)) map.set(z.structure_id, z.building_name); });
  ((plan && plan.work_packages) || []).forEach(w => { if (w && w.structure_id && w.building_name && !map.has(w.structure_id)) map.set(w.structure_id, w.building_name); });
  return map;
}

function populateWbsFilterDropdowns(plan) {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const wps = plan.work_packages || [];
  const nameMap = _getWbsBuildingNameMap(plan);
  const structSel = document.getElementById("wbs-flt-struct");
  if (structSel) {
    const structs = Array.from(new Set(wps.map(w => w.structure_id).filter(Boolean))).sort();
    structSel.innerHTML = `<option value="ALL">${isSimple ? "All Buildings" : "All Structures"} (${structs.length})</option>` +
      structs.map(s => `<option value="${escWbs(s)}">${escWbs(isSimple ? (nameMap.get(s) || s) : (nameMap.get(s) ? `${nameMap.get(s)} (${s})` : s))}</option>`).join("");
    structSel.value = structs.includes(_wbsFilters.structure) ? _wbsFilters.structure : "ALL";
  }
  const tierSel = document.getElementById("wbs-flt-tier");
  if (tierSel) {
    const tiers = Array.from(new Set(wps.map(w => w.phase_tier).filter(Boolean))).sort();
    tierSel.innerHTML = `<option value="ALL">${isSimple ? "All Stages" : "All Tiers"} (${tiers.length})</option>` +
      tiers.map(t => `<option value="${escWbs(t)}">${escWbs(t)}</option>`).join("");
    tierSel.value = tiers.includes(_wbsFilters.tier) ? _wbsFilters.tier : "ALL";
  }
  const readySel = document.getElementById("wbs-flt-ready");
  if (readySel) readySel.value = _wbsFilters.readiness || "ALL";
  const seasonSel = document.getElementById("wbs-flt-season");
  if (seasonSel) seasonSel.value = _wbsFilters.season || "ALL";
}

function renderWbsPortfolioModal() {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const srcBadge = document.getElementById("wbs-source-badge");
  const kpiBar = document.getElementById("wbs-kpi-bar");
  const fltBar = document.getElementById("wbs-filter-bar");
  const body = document.getElementById("wbs-body");
  if (!body || !kpiBar) return;

  if (typeof restoreDockedPanels === "function") restoreDockedPanels();

  ["packages", "cashflow", "zones", "audits", "ledger", "history", "shopping", "tools"].forEach(t => {
    document.getElementById(`wbs-tab-${t}`)?.setAttribute("data-active", _wbsActiveTab === t ? "true" : "false");
  });

  const { plan, isLiveDrive } = getWbsPlanData();
  const st = getWbsState();
  const metrics = computeWbsPortfolioMetrics(plan, st);
  const nameMap = _getWbsBuildingNameMap(plan);

  if (srcBadge) {
    srcBadge.textContent = isLiveDrive ? `${metrics.totalCount} Saved Projects` : `${metrics.totalCount} Sample Projects`;
    srcBadge.className = `equip-badge ${isLiveDrive ? "ACTIVE" : "MAINTENANCE"}`;
  }

  if (typeof setWorkspaceBreadcrumb === "function") {
    const tabNames = {
      packages: "All Projects",
      cashflow: "Budget",
      zones: "Areas",
      audits: "Reviews",
      ledger: "Receipts",
      history: "History",
      shopping: "Shopping",
      tools: "Planning"
    };
    const subNames = {
      shopping: "Shopping List",
      costbook: "Price Book",
      roadmap: "Project Roadmap",
      compare: "Compare Plans",
      preflight: "Project Checks",
      checklist: "Inspection Checklist",
      engcad: "2D Plans & Calculators"
    };
    const crumbs = [
      { label: "Projects", onClick: () => { _wbsShowAddForm = false; _wbsEditingCode = null; setWbsPortfolioTab("packages"); } },
      { label: tabNames[_wbsActiveTab] || "All Projects", onClick: () => { _wbsShowAddForm = false; _wbsEditingCode = null; setWbsPortfolioTab(_wbsActiveTab); } }
    ];
    if (_wbsActiveTab === "packages" && _wbsShowAddForm) {
      crumbs.push({ label: _wbsEditingCode ? `Edit ${_wbsEditingCode}` : "Add Project" });
    } else if (_wbsActiveTab === "shopping" || _wbsActiveTab === "tools") {
      crumbs.push({ label: subNames[_wbsSubTool] || _wbsSubTool });
    }
    setWorkspaceBreadcrumb(crumbs);
  }

  const hideKpiBar = (_wbsActiveTab === "packages" && _wbsShowAddForm) || _wbsActiveTab === "shopping" || _wbsActiveTab === "tools";
  kpiBar.style.display = hideKpiBar ? "none" : "";
  if (!hideKpiBar) {
    kpiBar.innerHTML = `
      <div class="pc-metric-strip">
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Estimated Total</span><strong class="pc-metric-val">\$${metrics.sumMid.toLocaleString()}</strong><span class="pc-metric-sub">\$${metrics.sumLow.toLocaleString()} – \$${metrics.sumHigh.toLocaleString()}</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Left to Budget</span><strong class="pc-metric-val">\$${metrics.remainingMid.toLocaleString()}</strong><span class="pc-metric-sub">Paid so far: \$${metrics.actualSpend.toLocaleString()}</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Time to Save</span><strong class="pc-metric-val">${metrics.monthsToFund} mo</strong><span class="pc-metric-sub">@ \$${metrics.monthlyBudgetUsd.toLocaleString()}/mo</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Project Status</span><strong class="pc-metric-val" style="font-size:1.15rem;">${metrics.readyCount} Ready · ${metrics.doneCount} Done</strong><span class="pc-metric-sub">${metrics.blockedCount} waiting · ${metrics.inProgressCount} active</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">DIY Time</span><strong class="pc-metric-val">${metrics.totalDiyHrs.toLocaleString()}h</strong><span class="pc-metric-sub">${metrics.totalContractorDays} contractor days</span></div>
      </div>`;
  }

  if (fltBar) {
    fltBar.style.display = (_wbsActiveTab === "packages" && !_wbsShowAddForm) ? "flex" : "none";
    if (_wbsActiveTab === "packages" && !_wbsShowAddForm) populateWbsFilterDropdowns(plan);
  }

  if (_wbsActiveTab === "shopping") {
    const activeSub = ["shopping", "costbook"].includes(_wbsSubTool) ? _wbsSubTool : "shopping";
    _wbsSubTool = activeSub;
    body.innerHTML = `<div class="pc-container-wide">
      <div class="pc-subnav-layout">
        <nav class="pc-subnav-rail" aria-label="Shopping Sections">
          <button id="wbs-sub-shopping" type="button" class="pc-subnav-btn" data-active="${activeSub === "shopping"}" onclick="setWbsPortfolioTab('shopping','shopping')">Shopping List</button>
          <button id="wbs-sub-costbook" type="button" class="pc-subnav-btn" data-active="${activeSub === "costbook"}" onclick="setWbsPortfolioTab('shopping','costbook')">Price Book</button>
        </nav>
        <div id="wbs-dock-host" style="min-width:0;"></div>
      </div>
    </div>`;
    const host = body.querySelector("#wbs-dock-host");
    if (activeSub === "costbook") {
      if (typeof getCostBookData === "function") {
        const cb = getCostBookData();
        const lr = document.getElementById("cb-labor-rate");
        if (lr) lr.value = String(cb.diyHourlyRate || 0);
      }
      if (typeof renderCostBookModal === "function") renderCostBookModal();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("costbook-modal", host);
    } else {
      if (typeof renderShoppingListModal === "function") renderShoppingListModal();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("shopping-modal", host);
    }
    return;
  }

  if (_wbsActiveTab === "tools") {
    const activeSub = ["roadmap", "compare", "preflight", "checklist", "engcad"].includes(_wbsSubTool) ? _wbsSubTool : "roadmap";
    _wbsSubTool = activeSub;
    body.innerHTML = `<div class="pc-container-wide">
      <div class="pc-subnav-layout">
        <nav class="pc-subnav-rail" aria-label="Planning Tools">
          <button id="wbs-sub-roadmap" type="button" class="pc-subnav-btn" data-active="${activeSub === "roadmap"}" onclick="setWbsPortfolioTab('tools','roadmap')">Project Roadmap</button>
          <button id="wbs-sub-compare" type="button" class="pc-subnav-btn" data-active="${activeSub === "compare"}" onclick="setWbsPortfolioTab('tools','compare')">Compare Plans</button>
          <button id="wbs-sub-preflight" type="button" class="pc-subnav-btn" data-active="${activeSub === "preflight"}" onclick="setWbsPortfolioTab('tools','preflight')">Project Checks</button>
          <button id="wbs-sub-checklist" type="button" class="pc-subnav-btn" data-active="${activeSub === "checklist"}" onclick="setWbsPortfolioTab('tools','checklist')">Inspection Checklist</button>
          <button id="wbs-sub-engcad" type="button" class="pc-subnav-btn" data-active="${activeSub === "engcad"}" onclick="setWbsPortfolioTab('tools','engcad')">2D Plans &amp; Calculators</button>
        </nav>
        <div id="wbs-dock-host" style="min-width:0;"></div>
      </div>
    </div>`;
    const host = body.querySelector("#wbs-dock-host");
    if (activeSub === "engcad") {
      if (typeof renderEngCadModal === "function") renderEngCadModal();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("engcad-modal", host);
    } else if (activeSub === "compare") {
      const selA = document.getElementById("cmp-scen-a");
      const selB = document.getElementById("cmp-scen-b");
      if (selA && selB && typeof SCEN_STATE !== "undefined") {
        const opts = (SCEN_STATE.scenarios || []).map(s => `<option value="${escWbs(s.id)}">${escWbs(s.name)}</option>`).join("");
        selA.innerHTML = opts;
        selB.innerHTML = opts;
        if (typeof AS_BUILT_SCENARIO_ID !== "undefined") selA.value = AS_BUILT_SCENARIO_ID;
        selB.value = (typeof AS_BUILT_SCENARIO_ID !== "undefined" && SCEN_STATE.activeId !== AS_BUILT_SCENARIO_ID)
          ? SCEN_STATE.activeId
          : (SCEN_STATE.scenarios[1] ? SCEN_STATE.scenarios[1].id : (typeof AS_BUILT_SCENARIO_ID !== "undefined" ? AS_BUILT_SCENARIO_ID : ""));
      }
      if (typeof renderScenarioCompareBody === "function") renderScenarioCompareBody();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("scenario-compare-modal", host);
    } else if (activeSub === "preflight") {
      if (typeof renderPreflightQaModal === "function") renderPreflightQaModal();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("preflight-modal", host);
    } else if (activeSub === "checklist") {
      if (typeof renderInspectionChecklistModal === "function") renderInspectionChecklistModal();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("checklist-modal", host);
    } else {
      if (typeof ensureRoadmapSelectionInit === "function") ensureRoadmapSelectionInit();
      if (typeof renderRoadmapModal === "function") renderRoadmapModal();
      if (typeof dockModalIntoHost === "function") dockModalIntoHost("roadmap-modal", host);
    }
    return;
  }

  if (_wbsActiveTab === "packages") {
    if (_wbsShowAddForm) {
      const editWp = _wbsEditingCode ? (plan.work_packages || []).find((x) => x.project_code === _wbsEditingCode) : null;
      const editMid = editWp && editWp.options && editWp.options[0] ? Number(editWp.options[0].total_mid || 0) : 2500;
      body.innerHTML = `<div class="pc-container-narrow">
        <div class="pc-subpage-bar">
          <div>
            <h2 class="pc-section-title">${editWp ? `Edit Project: ${escWbs(editWp.project_title)}` : "Add New Project"}</h2>
            <p class="pc-section-sub">Track scope, budget estimate, DIY hours, timing, and prerequisite order.</p>
          </div>
          <button type="button" class="pc-back-link" onclick="toggleAddWbsPackageForm()">&larr; Back to Projects</button>
        </div>
        <div class="insp-card wbs-crud-form" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px;">
            <label class="pc-field">Project ID *<input type="text" class="build-input wbs-f-code" placeholder="e.g., WP-04-01" value="${escWbs(editWp ? editWp.project_code : "")}" ${editWp ? "readonly" : ""} /></label>
            <label class="pc-field" style="grid-column:span 2;">Project Name *<input type="text" class="build-input wbs-f-title" placeholder="e.g., Replace Garage Sub-Panel" value="${escWbs(editWp ? editWp.project_title : "")}" /></label>
            <label class="pc-field">Building<input type="text" class="build-input wbs-f-struct" placeholder="e.g., STR-01" value="${escWbs(editWp ? editWp.structure_id : "STR-01")}" /></label>
            <label class="pc-field">Room or Area<input type="text" class="build-input wbs-f-zone" placeholder="e.g., Garage Bay" value="${escWbs(editWp ? editWp.zone_or_room : "General")}" /></label>
            <label class="pc-field">Trade / Type<input type="text" class="build-input wbs-f-trade" placeholder="e.g., Electrical" value="${escWbs(editWp ? editWp.trade_discipline : "General Construction")}" /></label>
            <label class="pc-field">Stage<input type="text" class="build-input wbs-f-tier" placeholder="e.g., Tier 1 - Site & Prep" value="${escWbs(editWp ? editWp.phase_tier : "Tier 1 - Site & Prep")}" /></label>
            <label class="pc-field">Estimated Cost ($)<input type="number" step="50" class="build-input wbs-f-mid" placeholder="2500" value="${editMid}" /></label>
            <label class="pc-field">DIY Hours<input type="number" step="1" class="build-input wbs-f-hrs" placeholder="12" value="${editWp ? editWp.diy_hours_est : 12}" /></label>
            <label class="pc-field">Do After (optional)<input type="text" class="build-input wbs-f-prereq" placeholder="NONE or WP-01-01" value="${escWbs(editWp ? editWp.upstream_prerequisites : "NONE")}" /></label>
            <label class="pc-field">Best Season<input type="text" class="build-input wbs-f-season" placeholder="e.g., Any Season" value="${escWbs(editWp ? editWp.season_window : "Any Season")}" /></label>
            <label class="pc-field" style="grid-column:1 / -1;">Before-You-Start Note<input type="text" class="build-input wbs-f-hold" placeholder="Permit check, shutoff step, or key measurement to confirm first…" value="${escWbs(editWp ? editWp.critical_hold_point : "")}" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-secondary" onclick="toggleAddWbsPackageForm()">Cancel</button>
            <button type="button" class="btn-primary" onclick="saveWbsWorkPackageFromUI(this)">Save Project</button>
          </div>
        </div>
      </div>`;
      return;
    }

    const list = filterWbsWorkPackages(plan, metrics, _wbsFilters);
    const readyColor = { DONE: "ACTIVE", READY: "ACTIVE", IN_PROGRESS: "MAINTENANCE", BLOCKED: "SAFETY", DEFERRED: "RETIRED" };
    const readyLabel = { DONE: "Done", READY: "Ready", IN_PROGRESS: "In Progress", BLOCKED: "Waiting", DEFERRED: "Paused" };

    const listHtml = list.map(wp => {
      const r = metrics.byCode[wp.project_code];
      const opts = Array.isArray(wp.options) ? wp.options : [];
      const downstream = parseWpCodeList(wp.unlocks_downstream);
      const badgeCls = readyColor[r.readiness] || "RETIRED";
      const badgeTxt = isSimple ? (readyLabel[r.readiness] || r.readiness) : r.readiness;
      const bldgLabel = wp.building_name || nameMap.get(wp.structure_id) || wp.structure_id;
      const cleanStage = isSimple ? String(wp.phase_tier || "").replace(/^Tier\s+\d+\s*-\s*/i, "") : (wp.phase_tier || "");
      const wpTitleForCode = (code) => {
        const rec = metrics.byCode[code];
        return (isSimple && rec && rec.wp && rec.wp.project_title) ? rec.wp.project_title : code;
      };
      return `
        <div class="pc-list-row" style="flex-direction:column; align-items:stretch; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; flex:1; min-width:220px;">
              <span class="equip-badge ${badgeCls}">${escWbs(badgeTxt)}</span>
              <strong style="font-size:0.95rem; font-weight:600; color:var(--foreground);">${escWbs(wp.project_title)}</strong>
              ${!isSimple ? `<span class="gap-chip">${escWbs(wp.project_code)}</span>` : ""}
              <span class="equip-meta">${escWbs(isSimple ? `${bldgLabel} · ${wp.zone_or_room}` : `${wp.structure_id} · ${wp.zone_or_room}`)}</span>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0; flex-wrap:wrap;">
              <strong style="font-size:0.95rem; font-weight:600; font-variant-numeric:tabular-nums; color:var(--foreground); margin-right:4px;">\$${r.mid.toLocaleString()}</strong>
              <span class="equip-meta" style="font-variant-numeric:tabular-nums;">(${r.diyHrs}h)</span>
              <button type="button" class="pc-btn-ghost" onclick="flyToWbsTarget('${escWbs(wp.project_code)}')" title="Show this area in 3D">${isSimple ? "Show in 3D" : "Fly 3D"}</button>
              <button type="button" class="pc-btn-ghost" onclick="toggleAddWbsPackageForm('${escWbs(wp.project_code)}')" title="Edit project details">Edit</button>
              <button type="button" class="btn-secondary" style="min-height:28px; padding:3px 10px; font-size:var(--pc-fs-xs);" onclick="launch3DScenarioFromWp('${escWbs(wp.project_code)}')" title="Plan this project in the 3D view">${isSimple ? "Plan in 3D" : "Open in 3D"}</button>
              <button type="button" class="pc-btn-ghost" onclick="deleteWbsWorkPackageUI('${escWbs(wp.project_code)}')" title="Remove project" aria-label="Remove project">&times;</button>
            </div>
          </div>

          <div class="equip-meta">
            <strong style="color:var(--foreground); font-weight:500;">${escWbs(cleanStage)}</strong> · ${escWbs(wp.trade_discipline)} · Best Time: ${escWbs(wp.season_window)}${(!isSimple && wp.legacy_parent_prj) ? ` · Parent: ${escWbs(wp.legacy_parent_prj)}` : ""}
          </div>
          ${wp.critical_hold_point ? `<div style="font-size:var(--pc-fs-xs); color:var(--muted-foreground);"><strong style="color:var(--foreground);">${isSimple ? "Before You Start:" : "Hold Point:"}</strong> ${escWbs(isSimple ? String(wp.critical_hold_point).replace(/\s*\(GAP-\d+\)/g, "") : wp.critical_hold_point)}</div>` : ""}

          <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:10px; padding-top:6px;">
            <label class="pc-field" style="min-width:140px;">Status
              <select class="build-select" onchange="onWbsStatusChange('${escWbs(wp.project_code)}', this.value)">
                ${["Not Started", "In Progress", "Done", "Deferred"].map(s => `<option value="${s}" ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}
              </select>
            </label>
            ${opts.length ? `
              <label class="pc-field" style="flex:1; min-width:220px;">Option
                <select class="build-select" onchange="onWbsOptionChange('${escWbs(wp.project_code)}', this.value)">
                  ${opts.map(o => `<option value="${escWbs(o.opt_id)}" ${r.activeOpt && r.activeOpt.opt_id === o.opt_id ? "selected" : ""}>${escWbs(isSimple ? o.name : `${o.opt_id}: ${o.name}`)} (\$${Number(o.total_mid || 0).toLocaleString()})</option>`).join("")}
                </select>
              </label>` : ""}
            <label class="pc-field" style="width:120px;">Paid ($)
              <input type="number" min="0" step="25" class="build-input" style="font-variant-numeric:tabular-nums;" value="${r.actualSpend}" onchange="onWbsActualSpendChange('${escWbs(wp.project_code)}', this.value)" />
            </label>
          </div>

          ${(r.unmetPrereqs.length || downstream.length || (!isSimple && wp.open_data_gaps && wp.open_data_gaps !== "None")) ? `<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; font-size:var(--pc-fs-xs);" class="equip-meta">
            ${r.unmetPrereqs.length ? `<span style="color:var(--accent-red);"><strong>${isSimple ? "Waiting On:" : "Blocked By:"}</strong> ${r.unmetPrereqs.map(p => `<button type="button" class="pc-btn-ghost" style="text-decoration:underline; padding:1px 4px;" onclick="jumpToWbsCode('${escWbs(p)}')">${escWbs(wpTitleForCode(p))}</button>`).join(" ")}</span>` : ""}
            ${downstream.length ? `<span><strong>${isSimple ? "Enables Next:" : "Unlocks:"}</strong> ${downstream.map(d => `<button type="button" class="pc-btn-ghost" style="text-decoration:underline; padding:1px 4px;" onclick="jumpToWbsCode('${escWbs(d)}')">${escWbs(wpTitleForCode(d))}</button>`).join(" ")}</span>` : ""}
            ${(!isSimple && wp.open_data_gaps && wp.open_data_gaps !== "None") ? `<span>· Gaps: ${escWbs(wp.open_data_gaps)}</span>` : ""}
          </div>` : ""}
        </div>`;
    }).join("");

    body.innerHTML = `<div class="pc-container">
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0;">
            <span class="pc-sheet-title">Projects</span>
            <span class="pc-sheet-count">${list.length} of ${metrics.totalCount}</span>
            ${_wbsFilters.zone !== "ALL" ? `<span class="gap-chip">Area: ${escWbs(_wbsFilters.zone)}</span>` : ""}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            ${_wbsFilters.zone !== "ALL" ? `<button type="button" class="pc-btn-ghost" onclick="resetWbsFiltersUI()">Clear area filter</button>` : ""}
            <span class="equip-meta">Choose options, track spending, or plan in 3D</span>
          </div>
        </div>
        ${listHtml || `<div class="pc-empty-state" style="border:none;"><div>No projects match these filters. <button type="button" class="btn-secondary" onclick="resetWbsFiltersUI()">Show All</button></div></div>`}
      </div>
    </div>`;
    return;
  }

  if (_wbsActiveTab === "cashflow") {
    const tierMax = Math.max(1, ...metrics.byTier.map(t => t.midTotal));
    let runningMonths = 0;
    const tierRows = metrics.byTier.map(t => {
      const tierMonths = metrics.monthlyBudgetUsd > 0 ? (t.remainingMid / metrics.monthlyBudgetUsd) : 0;
      runningMonths += tierMonths;
      const pct = Math.round((t.midTotal / tierMax) * 100);
      const tierLabel = isSimple ? String(t.tier || "").replace(/^Tier\s+\d+\s*-\s*/i, "") : t.tier;
      return `
        <div class="pc-list-row" style="flex-direction:column; align-items:stretch; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong style="font-size:0.95rem; font-weight:600; color:var(--foreground);">${escWbs(tierLabel)}</strong>
            <span class="equip-meta" style="font-variant-numeric:tabular-nums;">${t.doneCount}/${t.count} done · ${t.readyCount} ready · <strong style="color:var(--foreground);">\$${Math.round(t.midTotal).toLocaleString()}</strong> (${t.diyHrs}h DIY)</span>
          </div>
          <div style="height:6px; border-radius:3px; background:var(--surface-subtle, var(--muted)); overflow:hidden;">
            <div style="width:${pct}%; height:100%; background:var(--primary);"></div>
          </div>
          <div class="equip-meta" style="font-variant-numeric:tabular-nums;">${isSimple ? `Left to budget: <strong>\$${Math.round(t.remainingMid).toLocaleString()}</strong> · ~${tierMonths.toFixed(1)} mo to fund · cumulative month ${runningMonths.toFixed(1)}` : `Remaining: <strong>\$${Math.round(t.remainingMid).toLocaleString()}</strong> (~${tierMonths.toFixed(1)} mo duration · cumulative month ${runningMonths.toFixed(1)})`}</div>
        </div>`;
    }).join("");

    body.innerHTML = `<div class="pc-container">
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div>
            <div class="pc-sheet-title">${isSimple ? "Monthly Project Savings Planner" : "Monthly Self-Funding Budget Simulation"}</div>
            <div class="equip-meta" style="margin-top:2px;">${isSimple ? "Set your monthly project budget to estimate how long it will take to fund everything." : "Adjust monthly cash-flow allocation to project funding timeline and capital basis vs repair split."}</div>
          </div>
          <label style="display:inline-flex; align-items:center; gap:6px; font-size:var(--pc-fs-sm); font-weight:600;">
            <span>\$</span>
            <input id="wbs-budget-input" type="number" min="1" max="1000000" step="1" inputmode="numeric" value="${metrics.monthlyBudgetUsd}" onchange="onWbsMonthlyBudgetChange(this.value)" onkeydown="if(event.key==='Enter'){this.blur();}" aria-label="Monthly budget in US dollars" class="build-input" style="width:130px; font-weight:600; font-variant-numeric:tabular-nums;" />
            <span style="color:var(--muted-foreground);">/ mo</span>
          </label>
        </div>
        <div style="padding:14px 16px;">
          <div class="pc-metric-strip">
            <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Time to Save" : "Runway"}</span><strong class="pc-metric-val" id="wbs-runway-val">${metrics.monthsToFund} mo (${(metrics.monthsToFund / 12).toFixed(1)} yrs)</strong><span class="pc-metric-sub">@ \$${metrics.monthlyBudgetUsd.toLocaleString()}/mo</span></div>
            <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Home Improvements (Tax Basis)" : "Capital Basis Eligible"}</span><strong class="pc-metric-val">\$${metrics.capitalBasisMid.toLocaleString()}</strong></div>
            <div class="pc-metric-cell"><span class="pc-metric-lbl">${isSimple ? "Routine Repairs &amp; Upkeep" : "Operating / Repair Portion"}</span><strong class="pc-metric-val">\$${Math.max(0, metrics.sumMid - metrics.capitalBasisMid).toLocaleString()}</strong></div>
          </div>
        </div>
      </div>
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <span class="pc-sheet-title">Funding Schedule by Stage</span>
          <span class="pc-sheet-count">${metrics.byTier.length} stages</span>
        </div>
        ${tierRows || `<div class="pc-empty-state" style="border:none;"><div>No project stages yet.</div></div>`}
      </div>
    </div>`;
    return;
  }

  if (_wbsActiveTab === "zones") {
    const zones = Array.isArray(plan.wbs_zone_workbooks) ? plan.wbs_zone_workbooks : [];
    const wps = plan.work_packages || [];
    const zonesHtml = zones.map(z => {
      const zWps = wps.filter(w => w.wbs_zone === z.wbs_id);
      const zMid = zWps.reduce((s, w) => s + ((metrics.byCode[w.project_code] && metrics.byCode[w.project_code].mid) || 0), 0);
      const zDone = zWps.filter(w => metrics.byCode[w.project_code] && metrics.byCode[w.project_code].status === "Done").length;
      return `
        <div class="pc-list-row" style="flex-direction:row; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:0.95rem; font-weight:600;">${escWbs(z.building_name)} — ${escWbs(z.zone_or_room)}</strong>
              ${!isSimple ? `<span class="gap-chip">${escWbs(z.wbs_id)}</span>` : ""}
            </div>
            ${z.spreadsheet_url ? `<div class="equip-meta" style="margin-top:2px;">Workbook: ${escWbs(z.spreadsheet_id || z.wbs_id)}</div>` : ""}
          </div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span class="equip-meta" style="font-variant-numeric:tabular-nums;">${zWps.length} ${isSimple ? "projects" : "WPs"} · ${zDone} done · <strong style="color:var(--foreground);">\$${Math.round(zMid).toLocaleString()}</strong></span>
            <button type="button" class="pc-btn-ghost" onclick="filterWbsByZoneUI('${escWbs(z.wbs_id)}')">View Projects &rarr;</button>
          </div>
        </div>`;
    }).join("") || `<div class="pc-empty-state" style="border:none;"><div>No project areas defined yet.</div></div>`;
    body.innerHTML = `<div class="pc-container">
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="pc-sheet-title">Project Areas</span>
            <span class="pc-sheet-count">${zones.length}</span>
          </div>
          <span class="equip-meta">Group renovation work by building, floor, or yard zone</span>
        </div>
        ${zonesHtml}
      </div>
    </div>`;
    return;
  }

  if (_wbsActiveTab === "ledger") {
    const expenses = getPropertyExpensesList();
    const capBasisSum = expenses.filter(e => e.basisType === "CAPITAL_BASIS").reduce((s, e) => s + (Number(e.amountUsd) || 0), 0);
    const repairSum = expenses.filter(e => e.basisType !== "CAPITAL_BASIS").reduce((s, e) => s + (Number(e.amountUsd) || 0), 0);
    body.innerHTML = `<div class="pc-container">
      <div class="pc-metric-strip">
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Home Improvements (Tax Basis)</span><strong class="pc-metric-val">\$${capBasisSum.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Repairs &amp; Maintenance</span><strong class="pc-metric-val">\$${repairSum.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Saved Receipts</span><strong class="pc-metric-val">${expenses.length}</strong></div>
      </div>
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="pc-sheet-title">Receipts &amp; Project Spending</span>
            <span class="pc-sheet-count">${expenses.length}</span>
          </div>
          <span class="equip-meta">Track capital improvements alongside routine repairs</span>
        </div>
        ${expenses.map(e => `
          <div class="pc-list-row" style="flex-direction:row; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span class="equip-badge ${e.basisType === "CAPITAL_BASIS" ? "ACTIVE" : "MAINTENANCE"}">${e.basisType === "CAPITAL_BASIS" ? (isSimple ? "Improvement" : "CAPITAL BASIS") : (isSimple ? "Repair" : "REPAIR / OPEX")}</span>
                <strong style="font-size:0.95rem; font-weight:600;">${escWbs(e.vendor)}</strong>
                <span class="equip-meta" style="font-variant-numeric:tabular-nums;">${escWbs(e.date)}</span>
                ${(!isSimple && e.projectCode) ? `<span class="gap-chip">${escWbs(e.projectCode)}</span>` : ""}
                ${(!isSimple && e.structureId) ? `<span class="gap-chip">${escWbs(e.structureId)}</span>` : ""}
              </div>
              <div class="equip-meta" style="margin-top:2px;">${escWbs(e.category)} · ${escWbs(e.description)}</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
              <strong style="font-size:0.95rem; font-weight:600; font-variant-numeric:tabular-nums; color:var(--foreground);">\$${Number(e.amountUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              <button type="button" class="pc-btn-ghost" onclick="deleteExpenseUI('${escWbs(e.id)}')" title="Delete receipt" aria-label="Delete receipt">&times;</button>
            </div>
          </div>`).join("") || `<div class="pc-empty-state" style="border:none;"><div>No receipts logged yet. Open the form below to add one.</div></div>`}
      </div>
      <details class="pc-form-card wbs-exp-form">
        <summary class="pc-form-summary"><span>+ Add Receipt or Expense</span><span class="ws-sub">Click to open form</span></summary>
        <div class="pc-form-body">
          <div class="pc-form-grid">
            <label class="pc-field">Date<input type="text" class="build-input we-date" placeholder="YYYY-MM-DD" /></label>
            <label class="pc-field">Store or Contractor *<input type="text" class="build-input we-vend" placeholder="Vendor or Store *" /></label>
            <label class="pc-field">Category<input type="text" class="build-input we-cat" value="Home Improvement" placeholder="Category" /></label>
            <label class="pc-field">Tax Type<select class="build-select we-basis"><option value="CAPITAL_BASIS">Home Improvement (Tax Basis)</option><option value="REPAIR_OPEX">Routine Repair</option></select></label>
            <label class="pc-field">Amount ($)<input type="number" step="0.01" class="build-input we-amt" placeholder="0.00" /></label>
            <label class="pc-field">Building<input type="text" class="build-input we-bldg" value="STR-01" placeholder="Building" /></label>
            <label class="pc-field">Linked Project (optional)<input type="text" class="build-input we-wp" placeholder="Optional ID" /></label>
            <label class="pc-field" style="grid-column:span 2;">What Was Bought or Done *<input type="text" class="build-input we-desc" placeholder="Receipt description *" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-primary" onclick="saveNewExpenseUI(this)">+ Save Receipt</button>
          </div>
        </div>
      </details>
    </div>`;
    return;
  }

  if (_wbsActiveTab === "history") {
    const history = getPropertyHistoryList();
    body.innerHTML = `<div class="pc-container">
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="pc-sheet-title">Property History</span>
            <span class="pc-sheet-count">${history.length}</span>
          </div>
          <span class="equip-meta">Timeline of renovations, permits, deeds, and milestones</span>
        </div>
        ${history.map(h => `
          <div class="pc-list-row" style="flex-direction:column; align-items:stretch; gap:4px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span class="equip-meta" style="font-variant-numeric:tabular-nums; font-weight:500;">${escWbs(h.eventDate)}</span>
                <span class="equip-badge ACTIVE">${escWbs(h.eraType)}</span>
                ${(!isSimple && h.structureId) ? `<span class="gap-chip">${escWbs(h.structureId)}</span>` : ""}
                <strong style="font-size:0.95rem; font-weight:600;">${escWbs(h.title)}</strong>
              </div>
              <button type="button" class="pc-btn-ghost" onclick="deleteHistoryUI('${escWbs(h.id)}')" title="Remove event" aria-label="Remove history event">&times;</button>
            </div>
            ${h.details ? `<div style="font-size:var(--pc-fs-sm); color:var(--foreground);">${escWbs(h.details)}</div>` : ""}
            ${h.sourceDoc ? `<div class="equip-meta">Source: ${escWbs(h.sourceDoc)}</div>` : ""}
          </div>`).join("") || `<div class="pc-empty-state" style="border:none;"><div>No property history events logged yet. Open the form below to add one.</div></div>`}
      </div>
      <details class="pc-form-card wbs-hist-form">
        <summary class="pc-form-summary"><span>+ Add Property History Event (Renovation, Permit, Deed)</span><span class="ws-sub">Click to open form</span></summary>
        <div class="pc-form-body">
          <div class="pc-form-grid">
            <label class="pc-field">Year or Date<input type="text" class="build-input wh-date" placeholder="YYYY or YYYY-MM-DD" /></label>
            <label class="pc-field">Event Type<input type="text" class="build-input wh-era" value="Construction Phase" placeholder="Event Type" /></label>
            <label class="pc-field">Building or Property<input type="text" class="build-input wh-bldg" value="PARCEL" placeholder="Whole Property" /></label>
            <label class="pc-field">Source Reference<input type="text" class="build-input wh-src" placeholder="Permit, deed, etc." /></label>
            <label class="pc-field" style="grid-column:span 2;">Headline *<input type="text" class="build-input wh-title" placeholder="Short event title *" /></label>
            <label class="pc-field" style="grid-column:span 2;">Details<input type="text" class="build-input wh-det" placeholder="What happened or was replaced…" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-primary" onclick="saveNewHistoryUI(this)">+ Save Event</button>
          </div>
        </div>
      </details>
    </div>`;
    return;
  }

  const audits = Array.isArray(plan.adversarial_gc_audit_log) ? plan.adversarial_gc_audit_log : [];
  body.innerHTML = `<div class="pc-container">
    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="pc-sheet-title">Reviews &amp; Safety Gates</span>
          <span class="pc-sheet-count">${audits.length}</span>
        </div>
        <span class="equip-meta">Sequencing checks to confirm before starting construction</span>
      </div>
      ${audits.map(a => `
        <div class="pc-list-row" style="flex-direction:column; align-items:stretch; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="equip-badge ${a.severity === "CRITICAL" || a.severity === "HIGH" ? "SAFETY" : "MAINTENANCE"}">${escWbs(a.severity)}</span>
              ${!isSimple ? `<span class="gap-chip">${escWbs(a.audit_id)}</span>` : ""}
              <strong style="font-size:0.95rem; font-weight:600;">${escWbs(a.defect_class)}</strong>
            </div>
            <span class="equip-meta" style="font-variant-numeric:tabular-nums;">${escWbs(a.date)} · ${escWbs(a.target_scope)}</span>
          </div>
          <div style="font-size:var(--pc-fs-sm);"><strong>${isSimple ? "Note:" : "Finding:"}</strong> ${escWbs(a.finding)}</div>
          <div style="font-size:var(--pc-fs-sm); color:var(--muted-foreground);"><strong style="color:var(--foreground);">${isSimple ? "Next Step:" : "Gate / Resolution:"}</strong> ${escWbs(a.resolution_or_gate)}</div>
        </div>`).join("") || `<div class="pc-empty-state" style="border:none;"><div>No review notes yet.</div></div>`}
    </div>
  </div>`;
}

function exportWbsPortfolioCsv() {
  const { plan } = getWbsPlanData();
  const st = getWbsState();
  const metrics = computeWbsPortfolioMetrics(plan, st);
  const escCsv = (v) => {
    const s = String(v == null ? "" : v).replace(/\r?\n/g, " ").trim();
    return (s.indexOf(",") !== -1 || s.indexOf('"') !== -1) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [["Code", "Zone", "Structure", "Room/Location", "Tier", "Discipline", "Title", "Selected Option", "Status", "Readiness", "Unmet Prerequisites", "Low ($)", "Mid ($)", "High ($)", "Actual Paid ($)", "DIY Hrs", "Season Window"].map(escCsv).join(",")];
  (plan.work_packages || []).forEach(wp => {
    const r = metrics.byCode[wp.project_code];
    lines.push([
      wp.project_code, wp.wbs_zone, wp.structure_id, wp.zone_or_room, wp.phase_tier,
      wp.trade_discipline, wp.project_title, r.activeOpt ? `${r.activeOpt.opt_id}: ${r.activeOpt.name}` : "",
      r.status, r.readiness, r.unmetPrereqs.join("; "), r.low, r.mid, r.high, r.actualSpend, r.diyHrs, wp.season_window
    ].map(escCsv).join(","));
  });
  const today = new Date().toISOString().slice(0, 10);
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_wbsPropSlug()}_Master_WBS_Portfolio_${today}.csv`, lines.join("\r\n"), "Portfolio");
  }
  const btn = document.getElementById("btn-wbs-csv");
  if (btn) { btn.textContent = "Exported ✓"; setTimeout(() => { btn.textContent = "Export CSV"; }, 1600); }
}

function exportWbsCashflowMd() {
  const { plan } = getWbsPlanData();
  const st = getWbsState();
  const metrics = computeWbsPortfolioMetrics(plan, st);
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    `# ${_wbsPropTitle()} — Master Portfolio Cash-Flow & Tier Roll-Up`,
    ``,
    `- **Generated:** ${today}`,
    `- **Work Packages:** ${metrics.totalCount} (${metrics.doneCount} Done · ${metrics.readyCount} Ready · ${metrics.blockedCount} Blocked · ${metrics.inProgressCount} Active)`,
    `- **Selected Midpoint Budget:** \$${metrics.sumMid.toLocaleString()} (Low \$${metrics.sumLow.toLocaleString()} / High \$${metrics.sumHigh.toLocaleString()})`,
    `- **Actual Paid to Date:** \$${metrics.actualSpend.toLocaleString()}`,
    `- **Remaining to Fund:** \$${metrics.remainingMid.toLocaleString()} (~${metrics.monthsToFund} months at \$${metrics.monthlyBudgetUsd.toLocaleString()}/mo)`,
    `- **Capital Basis vs Repair:** \$${metrics.capitalBasisMid.toLocaleString()} Capital / \$${Math.max(0, metrics.sumMid - metrics.capitalBasisMid).toLocaleString()} Repair`,
    ``,
    `## Tier Cash-Flow Schedule`,
    ``,
    `| Tier | WPs | Done | Ready | Midpoint ($) | Remaining ($) | DIY Hrs |`,
    `| --- | --- | --- | --- | --- | --- | --- |`
  ];
  metrics.byTier.forEach(t => {
    lines.push(`| ${t.tier} | ${t.count} | ${t.doneCount} | ${t.readyCount} | \$${Math.round(t.midTotal).toLocaleString()} | \$${Math.round(t.remainingMid).toLocaleString()} | ${t.diyHrs}h |`);
  });
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(`${_wbsPropSlug()}_WBS_Cashflow_${today}.md`, lines.join("\r\n") + "\r\n", "text/markdown", "Portfolio");
  }
  const btn = document.getElementById("btn-wbs-md");
  if (btn) { btn.textContent = "Exported ✓"; setTimeout(() => { btn.textContent = "Cash-Flow MD"; }, 1600); }
}

if (typeof window !== "undefined") {
  window.__pcWbsApi = {
    FALLBACK_WBS_PLAN,
    createEmptyWbsPlan,
    getWbsPlanData,
    saveWbsPlanData,
    addOrUpdateWbsWorkPackage,
    deleteWbsWorkPackage,
    getPropertyExpensesList,
    savePropertyExpensesList,
    addPropertyExpense,
    deletePropertyExpense,
    getPropertyHistoryList,
    savePropertyHistoryList,
    addPropertyHistoryEvent,
    deletePropertyHistoryEvent,
    getWbsState,
    setWbsState,
    parseWpCodeList,
    getActiveWpOption,
    computeWbsPortfolioMetrics,
    filterWbsWorkPackages,
    mapWbsToTargetId,
    launch3DScenarioFromWp,
    setWbsPortfolioTab,
    getWbsPortfolioTab,
    getWbsSubTool,
    stepBackWbsSubView,
    toggleWbsActionsMenu,
    openWbsPortfolioModal,
    closeWbsPortfolioModal
  };
}
if (typeof globalThis !== "undefined") {
  globalThis.stepBackWbsSubView = stepBackWbsSubView;
  globalThis.toggleWbsActionsMenu = toggleWbsActionsMenu;
}
if (typeof window !== "undefined") {
  window.stepBackWbsSubView = stepBackWbsSubView;
  window.toggleWbsActionsMenu = toggleWbsActionsMenu;
}
