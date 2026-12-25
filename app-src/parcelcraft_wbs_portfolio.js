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
      project_title: "Main Service Upgrade to 200A Copper-Bus Load Center and Surge",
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
      target_scope: "Basement Core (WP-01-01 to WP-01-02)",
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
let _wbsActiveTab = "packages"; // "packages" | "schedule" | "tools" | "bids" | "shopping" | "cashflow"
let _wbsSubTool = "roadmap"; // "shopping" | "costbook" | "roadmap" | "compare" | "cad" | "checks"
let _wbsGroupBy = "list"; // "list" | "stage" | "building" | "trade"
let _wbsChecksLens = "preflight"; // "preflight" | "checklist" | "audits"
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

function _wbsAllowLocalCache() {
  return typeof isLocalPropertyCacheAllowed === "function"
    ? isLocalPropertyCacheAllowed()
    : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime());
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
  if (_wbsAllowLocalCache()) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(WBS_PLAN_STORAGE_KEY) || "null") : null;
      if (saved && Array.isArray(saved.work_packages)) {
        root.__wbsPlanData = saved;
        return { plan: saved, isLiveDrive: true };
      }
    } catch (e) {}
  }
  return { plan: FALLBACK_WBS_PLAN, isLiveDrive: false };
}

function saveWbsPlanData(nextPlan, persistRemote = true) {
  const root = getWbsRoot();
  const clean = nextPlan && Array.isArray(nextPlan.work_packages)
    ? nextPlan
    : createEmptyWbsPlan();
  root.__wbsPlanData = clean;
  if (_wbsAllowLocalCache()) {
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
  if (!_wbsAllowLocalCache()) {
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
  if (_wbsAllowLocalCache()) {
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
  if (!_wbsAllowLocalCache()) {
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
  if (_wbsAllowLocalCache()) {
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

function renderPropertyHistorySectionHtml() {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const { plan } = getWbsPlanData();
  const history = getPropertyHistoryList();
  const bldgNames = _getWbsBuildingNameMap(plan);
  const opts = [`<option value="PARCEL">Whole property</option>`];
  bldgNames.forEach((name, id) => opts.push(`<option value="${escWbs(id)}">${escWbs(name)}</option>`));
  const openJs = `const d=this.closest('.pc-history-host').querySelector('.wbs-hist-form'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); const f = d.querySelector('input'); if (f) f.focus(); }`;
  return `<div class="pc-history-host pc-stack" oninput="event.stopPropagation()">
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Property history <span class="pc-sheet-count">${history.length}</span></h2>
        <p class="pc-set-desc">Renovations, permits, deeds, and other milestones, newest first.</p>
      </div>
      <div class="pc-group-actions">
        <button type="button" class="btn-secondary" onclick="${openJs}">Add event</button>
      </div>
    </div>
    <div class="pc-sheet">
      ${history.map(h => `
        <div class="pc-item-row">
          <div class="pc-item-row-main">
            <div class="pc-item-row-name">
              <span class="pc-num equip-meta">${escWbs(h.eventDate)}</span>
              <strong>${escWbs(h.title)}</strong>
              ${h.eraType ? `<span class="pc-status-tag">${escWbs(h.eraType)}</span>` : ""}
            </div>
            ${h.details ? `<div class="pc-item-row-note">${escWbs(h.details)}</div>` : ""}
            ${(h.sourceDoc || (h.structureId && h.structureId !== "PARCEL")) ? `<div class="equip-meta">${[h.structureId && h.structureId !== "PARCEL" ? (bldgNames.get(h.structureId) || (!isSimple ? h.structureId : "")) : "", h.sourceDoc ? `Source: ${h.sourceDoc}` : ""].filter(Boolean).map(escWbs).join(" · ")}</div>` : ""}
          </div>
          <div class="pc-item-row-actions">
            <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteHistoryUI('${escWbs(h.id)}')" aria-label="Remove history event ${escWbs(h.title)}">Remove</button>
          </div>
        </div>`).join("") || `<div class="pc-sheet-empty">No history yet. Use Add event to record when something was built, replaced, permitted, or sold.</div>`}
    </div>
    <details class="pc-form-card wbs-hist-form">
      <summary class="pc-form-summary"><span>Add a history event</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
      <div class="pc-form-body">
        <div class="pc-form-grid">
          <label class="pc-field" style="grid-column:span 2;">What happened *<input type="text" class="build-input wh-title" placeholder="e.g., Roof replaced" /></label>
          <label class="pc-field">Year or date<input type="text" class="build-input wh-date" placeholder="e.g., 2019 or 2019-06-14" /></label>
          <label class="pc-field">Event type<select class="build-select wh-era"><option>Renovation</option><option>Repair</option><option>Construction</option><option>Permit</option><option>Deed or sale</option><option>Inspection</option><option>Other</option></select></label>
          <label class="pc-field">Building<select class="build-select wh-bldg">${opts.join("")}</select></label>
          <label class="pc-field">Source<input type="text" class="build-input wh-src" placeholder="e.g., Permit number or deed book" /></label>
          <label class="pc-field" style="grid-column:span 2;">Details<input type="text" class="build-input wh-det" placeholder="What was done, replaced, or changed" /></label>
        </div>
        <div class="pc-form-actions">
          <button type="button" class="btn-primary" onclick="saveNewHistoryUI(this)">Save event</button>
        </div>
      </div>
    </details>
  </div>`;
}

function refreshPropertyHistorySectionDOM() {
  if (typeof document !== "undefined") {
    const host = document.querySelector("#prop-history-section");
    if (host) {
      host.innerHTML = renderPropertyHistorySectionHtml();
      return;
    }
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
  refreshPropertyHistorySectionDOM();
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
        refreshPropertyHistorySectionDOM();
      },
      redo: () => {
        deletePropertyHistoryEvent(snap.id);
        refreshPropertyHistorySectionDOM();
      }
    });
  }
  refreshPropertyHistorySectionDOM();
}

function addOrUpdateWbsWorkPackage(wpInput) {
  if (!wpInput || !String(wpInput.project_code || "").trim()) return null;
  const code = String(wpInput.project_code).trim().toUpperCase();
  const { plan } = getWbsPlanData();
  const cloned = JSON.parse(JSON.stringify(plan));
  const pkgs = cloned.work_packages || [];
  const mid = Number(wpInput.est_mid_usd !== undefined ? wpInput.est_mid_usd : (wpInput.options && wpInput.options[0] ? wpInput.options[0].total_mid : 0)) || 0;
  const hrs = Number(wpInput.diy_hours_est || 8) || 0;
  const sid = String(wpInput.structure_id || "STR-01").trim();
  const matchedStruct = typeof getPropertyStructuresList === "function"
    ? (getPropertyStructuresList() || []).find((s) => s && s.id === sid)
    : null;
  const rawTrade = String(wpInput.trade_discipline || "General Construction").trim();
  const csiResolved = typeof resolveCsiMasterFormatTrade === "function"
    ? resolveCsiMasterFormatTrade(wpInput.csi_division || wpInput.csiDivision || rawTrade)
    : null;
  const item = {
    project_code: code,
    wbs_zone: String(wpInput.wbs_zone || "WBS-01").trim(),
    legacy_parent_prj: String(wpInput.legacy_parent_prj || "").trim(),
    project_title: String(wpInput.project_title || code).trim(),
    trade_discipline: rawTrade,
    csi_division: csiResolved ? csiResolved.division : String(wpInput.csi_division || "01"),
    structure_id: sid,
    building_name: String(wpInput.building_name || (matchedStruct && matchedStruct.name) || sid || "Main Property").trim(),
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

let _wbsPrefillDraft = null;

function toggleAddWbsPackageForm(editCode) {
  _wbsPrefillDraft = null;
  if (editCode) {
    _wbsEditingCode = editCode;
    _wbsShowAddForm = true;
  } else {
    _wbsEditingCode = null;
    _wbsShowAddForm = !_wbsShowAddForm;
  }
  renderWbsPortfolioModal();
}

function openPrefilledWbsProjectFormUI(prefill) {
  _wbsEditingCode = null;
  _wbsPrefillDraft = prefill && typeof prefill === "object" ? { ...prefill } : null;
  _wbsActiveTab = "packages";
  _wbsShowAddForm = true;
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("projects");
  } else {
    renderWbsPortfolioModal();
  }
  if (typeof document !== "undefined") {
    const titleInp = document.getElementById("wbs-body")?.querySelector?.(".wbs-f-title");
    if (titleInp && typeof titleInp.focus === "function") titleInp.focus();
  }
  return _wbsPrefillDraft;
}

function openWbsProjectFromHomeUI(code) {
  const cleanCode = String(code || "").trim();
  _wbsShowAddForm = false;
  _wbsEditingCode = null;
  _wbsActiveTab = "packages";
  _wbsFilters = { structure: "ALL", tier: "ALL", readiness: "ALL", season: "ALL", zone: "ALL", query: "" };
  if (typeof window !== "undefined" && cleanCode) {
    window._wbsExpandedCode = cleanCode;
  }
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("projects");
  } else {
    renderWbsPortfolioModal();
  }
  if (typeof document !== "undefined" && cleanCode) {
    const row = document.getElementById("wbs-body")?.querySelector?.(`.pc-proj-item[data-code="${cleanCode}"]`);
    if (row && typeof row.scrollIntoView === "function") {
      row.scrollIntoView({ block: "center" });
    }
  }
}

function saveWbsWorkPackageFromUI(btnEl) {
  const form = btnEl ? btnEl.closest(".wbs-crud-form") : document.getElementById("wbs-body")?.querySelector?.(".wbs-crud-form");
  if (!form) return;
  const rawCode = String(form.querySelector(".wbs-f-code")?.value || "").trim();
  const title = String(form.querySelector(".wbs-f-title")?.value || "").trim();
  if (!title) {
    if (typeof showDesktopToast === "function") {
      showDesktopToast("Project name needed", "Enter a project name before saving.", { hideFileActions: true });
    }
    form.querySelector(".wbs-f-title")?.focus?.();
    return;
  }
  const code = rawCode || ("WP-" + Date.now().toString(36).slice(-4).toUpperCase());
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
  _wbsPrefillDraft = null;
  if (typeof window !== "undefined") window._wbsExpandedCode = code;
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
    if (_wbsAllowLocalCache()) {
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
  if (persistLocal && _wbsAllowLocalCache()) {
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

function findLinkedScenarioForWp(wp) {
  if (!wp || typeof SCEN_STATE === "undefined" || !Array.isArray(SCEN_STATE.scenarios)) return null;
  const normTitle = String(wp.project_title || "").trim().toLowerCase();
  return SCEN_STATE.scenarios.find((s) => {
    if (!s || s.locked) return false;
    if (s.wbsCode === wp.project_code) return true;
    if (wp.legacy_parent_prj && s.id === wp.legacy_parent_prj) return true;
    const sn = String(s.name || "").trim().toLowerCase();
    return Boolean(normTitle && (sn === normTitle || sn === `${String(wp.project_code || "").toLowerCase()}: ${normTitle}`));
  }) || null;
}

function launch3DScenarioFromWp(projectCode) {
  const { plan } = getWbsPlanData();
  const wp = (plan.work_packages || []).find(w => w.project_code === projectCode);
  if (!wp || typeof SCEN_STATE === "undefined") return null;

  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const targetId = mapWbsToTargetId(wp);
  const existing = findLinkedScenarioForWp(wp);
  let activeScen = existing;
  if (existing) {
    SCEN_STATE.activeId = existing.id;
    SCEN_STATE.viewMode = "proposed";
    if (!existing.wbsCode) existing.wbsCode = wp.project_code;
    saveScenariosToStorage();
  } else {
    const rawTitle = String(wp.project_title || "Renovation Option").trim();
    const shortTitle = rawTitle.length > 64 ? rawTitle.slice(0, 62).replace(/\s+\S*$/, "") + "…" : rawTitle;
    const scenName = isSimple ? shortTitle : `${wp.project_code}: ${shortTitle}`;
    activeScen = createScenario(scenName, {
      targetId,
      desc: `${wp.trade_discipline || "Renovation"} (${wp.phase_tier || "Planned"})${wp.critical_hold_point ? ` — ${wp.critical_hold_point}` : ""}`,
      demolishedIds: [],
      elements: []
    });
    activeScen.wbsCode = wp.project_code;
    saveScenariosToStorage();
  }

  if (typeof toggle3dPanelDrawer === "function") {
    toggle3dPanelDrawer("planner");
  } else {
    closeWbsPortfolioModal();
    if (typeof setLeftTab === "function" && typeof state !== "undefined" && state.leftTab !== "planner") setLeftTab("planner");
  }
  if (typeof syncScenarioAfterMutation === "function") syncScenarioAfterMutation(true);
  if (typeof setPlannerSubTab === "function") setPlannerSubTab("build");
  if (typeof selectItem === "function") {
    const resolvedId = (typeof window !== "undefined" && window.__pcWorkspaceApi && typeof window.__pcWorkspaceApi.focusItemIn3DWorkspace === "function" && typeof ITEMS !== "undefined" && !ITEMS[targetId])
      ? targetId
      : targetId;
    try {
      if (typeof ITEMS !== "undefined" && ITEMS[resolvedId]) selectItem(resolvedId, true);
    } catch (_) {}
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast("3D Design Option Ready", `${activeScen.name} is active in 3D Build.`, { hideFileActions: true });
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
  if (tab === "history" && typeof setPropertyHubTab === "function" && typeof setActiveWorkspace === "function") {
    setPropertyHubTab("profile");
    setActiveWorkspace("properties");
    return;
  }
  if (tab === "zones") {
    _wbsActiveTab = "packages";
    _wbsGroupBy = "building";
    renderWbsPortfolioModal();
    return;
  }
  if (tab === "audits") {
    _wbsActiveTab = "tools";
    _wbsSubTool = "checks";
    _wbsChecksLens = "audits";
    renderWbsPortfolioModal();
    return;
  }
  if (tab === "ledger" || tab === "budget") {
    _wbsActiveTab = "cashflow";
    renderWbsPortfolioModal();
    return;
  }
  const normalizedTab = tab === "designs" ? "tools" : (tab === "gantt" ? "schedule" : tab);
  const validTabs = ["packages", "schedule", "tools", "bids", "shopping", "cashflow", "history"];
  _wbsActiveTab = validTabs.includes(normalizedTab) ? normalizedTab : "packages";

  if (subTool) {
    if (subTool === "engcad") {
      _wbsSubTool = "cad";
    } else if (["preflight", "checklist", "audits"].includes(subTool)) {
      _wbsChecksLens = subTool;
      _wbsSubTool = "checks";
    } else {
      _wbsSubTool = subTool;
    }
  } else if (_wbsActiveTab === "shopping" && !["shopping", "costbook"].includes(_wbsSubTool)) {
    _wbsSubTool = "shopping";
  } else if (_wbsActiveTab === "tools" && !["roadmap", "compare", "cad", "checks"].includes(_wbsSubTool)) {
    _wbsSubTool = "roadmap";
  }
  renderWbsPortfolioModal();
}

function setWbsGroupByUI(mode) {
  _wbsGroupBy = ["list", "stage", "building", "trade"].includes(mode) ? mode : "list";
  renderWbsPortfolioModal();
}

function setWbsChecksLensUI(lens) {
  _wbsChecksLens = ["preflight", "checklist", "audits"].includes(lens) ? lens : "preflight";
  _wbsActiveTab = "tools";
  _wbsSubTool = "checks";
  renderWbsPortfolioModal();
}

function openWbsAddReceiptUI() {
  if (_wbsActiveTab !== "cashflow") {
    _wbsActiveTab = "cashflow";
    renderWbsPortfolioModal();
  }
  if (typeof document !== "undefined") {
    const det = document.querySelector("#wbs-body .wbs-exp-form");
    if (det) {
      det.open = true;
      if (typeof det.scrollIntoView === "function") det.scrollIntoView({ block: "nearest" });
      const inp = det.querySelector("input");
      if (inp && typeof inp.focus === "function") inp.focus();
    }
  }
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
  let firstName = "";
  if (typeof getPropertyStructuresList === "function") {
    (getPropertyStructuresList() || []).forEach(s => {
      if (s && s.id && s.name) {
        map.set(s.id, s.name);
        if (!firstName) firstName = s.name;
      }
    });
  }
  if (firstName) {
    ["STR-01", "STR-RES-1", "STR-HOUSE-1"].forEach((aliasId) => {
      if (!map.has(aliasId)) map.set(aliasId, firstName);
    });
  }
  ((plan && plan.wbs_zone_workbooks) || []).forEach(z => { if (z && z.structure_id && z.building_name && !map.has(z.structure_id)) map.set(z.structure_id, z.building_name); });
  ((plan && plan.work_packages) || []).forEach(w => { if (w && w.structure_id && w.building_name && !map.has(w.structure_id)) map.set(w.structure_id, w.building_name); });
  if (!map.has("PARCEL")) map.set("PARCEL", "Parcel Grounds");
  return map;
}

function populateWbsFilterDropdowns(plan) {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const wps = plan.work_packages || [];
  const nameMap = _getWbsBuildingNameMap(plan);
  const structSel = document.getElementById("wbs-flt-struct");
  if (structSel) {
    const structs = Array.from(new Set(wps.map(w => w.structure_id).filter(Boolean))).sort();
    structSel.innerHTML = `<option value="ALL">${isSimple ? "All buildings" : "All structures"} (${structs.length})</option>` +
      structs.map(s => `<option value="${escWbs(s)}">${escWbs(isSimple ? (nameMap.get(s) || s) : (nameMap.get(s) ? `${nameMap.get(s)} (${s})` : s))}</option>`).join("");
    structSel.value = structs.includes(_wbsFilters.structure) ? _wbsFilters.structure : "ALL";
  }
  const tierSel = document.getElementById("wbs-flt-tier");
  if (tierSel) {
    const tiers = Array.from(new Set(wps.map(w => w.phase_tier).filter(Boolean))).sort();
    tierSel.innerHTML = `<option value="ALL">${isSimple ? "All stages" : "All tiers"} (${tiers.length})</option>` +
      tiers.map(t => `<option value="${escWbs(t)}">${escWbs(t)}</option>`).join("");
    tierSel.value = tiers.includes(_wbsFilters.tier) ? _wbsFilters.tier : "ALL";
  }
  const readySel = document.getElementById("wbs-flt-ready");
  if (readySel) readySel.value = _wbsFilters.readiness || "ALL";
  const seasonSel = document.getElementById("wbs-flt-season");
  if (seasonSel) seasonSel.value = _wbsFilters.season || "ALL";
}

function syncWbsContextualHeaderCta() {
  if (typeof document === "undefined") return;
  const cta = document.getElementById("btn-wbs-new-top");
  if (!cta) return;
  if (_wbsActiveTab === "packages") {
    if (_wbsShowAddForm) {
      cta.style.display = "none";
    } else {
      cta.style.display = "";
      cta.textContent = "Add project";
      cta.onclick = () => { setWbsPortfolioTab("packages"); toggleAddWbsPackageForm(); };
    }
  } else if (_wbsActiveTab === "tools") {
    cta.style.display = "";
    cta.textContent = "Open 3D Build";
    cta.onclick = () => { if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner"); };
  } else if (_wbsActiveTab === "bids") {
    cta.style.display = "";
    cta.textContent = "Print bid packet";
    cta.onclick = () => { if (typeof exportContractorBidPacketHtml === "function") exportContractorBidPacketHtml(); };
  } else if (_wbsActiveTab === "cashflow") {
    cta.style.display = "";
    cta.textContent = "Add receipt";
    cta.onclick = () => openWbsAddReceiptUI();
  } else {
    cta.style.display = "none";
  }
}

function renderWbsPortfolioModal() {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const srcBadge = document.getElementById("wbs-source-badge");
  const kpiBar = document.getElementById("wbs-kpi-bar");
  const fltBar = document.getElementById("wbs-filter-bar");
  const body = document.getElementById("wbs-body");
  if (!body || !kpiBar) return;

  if (typeof restoreDockedPanels === "function") restoreDockedPanels();
  syncWbsContextualHeaderCta();

  ["packages", "schedule", "tools", "bids", "shopping", "cashflow"].forEach(t => {
    document.getElementById(`wbs-tab-${t}`)?.setAttribute("data-active", _wbsActiveTab === t ? "true" : "false");
  });

  const { plan, isLiveDrive } = getWbsPlanData();
  const st = getWbsState();
  const metrics = computeWbsPortfolioMetrics(plan, st);
  const nameMap = _getWbsBuildingNameMap(plan);

  if (srcBadge) {
    const hasSampleRows = !isLiveDrive && Array.isArray(plan.work_packages) && plan.work_packages.length > 0;
    srcBadge.textContent = "Sample data";
    srcBadge.className = "pc-status-tag";
    srcBadge.hidden = !hasSampleRows;
    srcBadge.title = hasSampleRows ? "These are example projects. Add your own to replace them." : "";
  }

  if (typeof setWorkspaceBreadcrumb === "function") {
    const tabNames = {
      packages: "Projects",
      schedule: "Schedule",
      tools: "Designs",
      bids: "Bids",
      shopping: "Shopping",
      cashflow: "Budget",
      history: "History"
    };
    const crumbs = [
      { label: "Projects", onClick: () => { _wbsShowAddForm = false; _wbsEditingCode = null; setWbsPortfolioTab("packages"); } },
      { label: tabNames[_wbsActiveTab] || "Projects", onClick: () => { _wbsShowAddForm = false; _wbsEditingCode = null; setWbsPortfolioTab(_wbsActiveTab); } }
    ];
    if (_wbsActiveTab === "packages" && _wbsShowAddForm) {
      crumbs.push({ label: _wbsEditingCode ? "Edit project" : "Add project" });
    }
    setWorkspaceBreadcrumb(crumbs);
  }

  const hideKpiBar = !((_wbsActiveTab === "packages" && !_wbsShowAddForm) || _wbsActiveTab === "cashflow");
  kpiBar.style.display = hideKpiBar ? "none" : "";
  if (!hideKpiBar) {
    kpiBar.innerHTML = `
      <div class="pc-metric-strip">
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Estimated total</span><strong class="pc-metric-val">\$${metrics.sumMid.toLocaleString()}</strong><span class="pc-metric-sub">\$${metrics.sumLow.toLocaleString()} – \$${metrics.sumHigh.toLocaleString()}</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Left to budget</span><strong class="pc-metric-val">\$${metrics.remainingMid.toLocaleString()}</strong><span class="pc-metric-sub">Paid so far: \$${metrics.actualSpend.toLocaleString()}</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Time to save</span><strong class="pc-metric-val">${metrics.monthsToFund} months</strong><span class="pc-metric-sub">Saving \$${metrics.monthlyBudgetUsd.toLocaleString()} a month</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">Project status</span><strong class="pc-metric-val">${metrics.readyCount} ready · ${metrics.doneCount} done</strong><span class="pc-metric-sub">${metrics.blockedCount} waiting · ${metrics.inProgressCount} active</span></div>
        <div class="pc-metric-cell"><span class="pc-metric-lbl">DIY time</span><strong class="pc-metric-val">${metrics.totalDiyHrs.toLocaleString()} hours</strong><span class="pc-metric-sub">${metrics.totalContractorDays} contractor days</span></div>
      </div>`;
  }

  if (fltBar) {
    fltBar.style.display = (_wbsActiveTab === "packages" && !_wbsShowAddForm) ? "flex" : "none";
    if (_wbsActiveTab === "packages" && !_wbsShowAddForm) populateWbsFilterDropdowns(plan);
  }

  if (_wbsActiveTab === "schedule") {
    body.innerHTML = `<div class="pc-container-wide"><div id="wbs-schedule-host"></div></div>`;
    const host = body.querySelector("#wbs-schedule-host");
    if (typeof renderEngCadSection === "function") {
      renderEngCadSection("gantt", host);
    } else if (typeof dockModalIntoHost === "function") {
      if (typeof setEngCadTab === "function") setEngCadTab("gantt");
      dockModalIntoHost("engcad-modal", host);
    }
    return;
  }

  if (_wbsActiveTab === "bids") {
    body.innerHTML = `<div class="pc-container-wide"><div id="wbs-bids-host"></div></div>`;
    const host = body.querySelector("#wbs-bids-host");
    if (typeof renderEngCadSection === "function") {
      renderEngCadSection("bids", host);
    } else if (typeof dockModalIntoHost === "function") {
      if (typeof setEngCadTab === "function") setEngCadTab("bids");
      dockModalIntoHost("engcad-modal", host);
    }
    return;
  }

  if (_wbsActiveTab === "shopping") {
    const activeSub = ["shopping", "costbook"].includes(_wbsSubTool) ? _wbsSubTool : "shopping";
    _wbsSubTool = activeSub;
    body.innerHTML = `<div class="pc-container-wide pc-stack">
      <div class="pc-subtab-bar">
        <div class="seg-bar" role="group" aria-label="Shopping view">
          <button id="wbs-sub-shopping" type="button" class="seg-btn" data-active="${activeSub === "shopping"}" onclick="setWbsPortfolioTab('shopping','shopping')">Shopping list</button>
          <button id="wbs-sub-costbook" type="button" class="seg-btn" data-active="${activeSub === "costbook"}" onclick="setWbsPortfolioTab('shopping','costbook')">Price book</button>
        </div>
      </div>
      <div id="wbs-dock-host" style="min-width:0;"></div>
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
    const activeSub = ["roadmap", "compare", "cad", "checks"].includes(_wbsSubTool) ? _wbsSubTool : "roadmap";
    _wbsSubTool = activeSub;
    const checksLensBar = activeSub === "checks"
      ? `<div class="pc-chip-row" role="group" aria-label="Check type">
          <button type="button" class="ot-chip" data-active="${_wbsChecksLens === "preflight"}" onclick="setWbsChecksLensUI('preflight')">Safety checks</button>
          <button type="button" class="ot-chip" data-active="${_wbsChecksLens === "checklist"}" onclick="setWbsChecksLensUI('checklist')">Permit checklist</button>
          <button type="button" class="ot-chip" data-active="${_wbsChecksLens === "audits"}" onclick="setWbsChecksLensUI('audits')">Review notes</button>
        </div>`
      : "";
    body.innerHTML = `<div class="pc-container-wide pc-stack">
      <div class="pc-subtab-bar" style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
        <div class="seg-bar" role="group" aria-label="3D design view">
          <button id="wbs-sub-roadmap" type="button" class="seg-btn" data-active="${activeSub === "roadmap"}" onclick="setWbsPortfolioTab('tools','roadmap')">Roadmap</button>
          <button id="wbs-sub-compare" type="button" class="seg-btn" data-active="${activeSub === "compare"}" onclick="setWbsPortfolioTab('tools','compare')">Compare</button>
          <button id="wbs-sub-engcad" type="button" class="seg-btn" data-active="${activeSub === "cad"}" onclick="setWbsPortfolioTab('tools','cad')">2D sheets</button>
          <button id="wbs-sub-checks" type="button" class="seg-btn" data-active="${activeSub === "checks"}" onclick="setWbsPortfolioTab('tools','checks')">Checks</button>
        </div>
        ${checksLensBar}
      </div>
      <div id="wbs-dock-host" style="min-width:0;"></div>
    </div>`;
    const host = body.querySelector("#wbs-dock-host");
    if (activeSub === "cad") {
      if (typeof renderEngCadSection === "function") {
        renderEngCadSection("cad", host);
      } else {
        if (typeof renderEngCadModal === "function") renderEngCadModal();
        if (typeof dockModalIntoHost === "function") dockModalIntoHost("engcad-modal", host);
      }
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
    } else if (activeSub === "checks") {
      if (_wbsChecksLens === "checklist") {
        if (typeof renderInspectionChecklistModal === "function") renderInspectionChecklistModal();
        if (typeof dockModalIntoHost === "function") dockModalIntoHost("checklist-modal", host);
      } else if (_wbsChecksLens === "audits") {
        const audits = Array.isArray(plan.adversarial_gc_audit_log) ? plan.adversarial_gc_audit_log : [];
        const _sevTone = (s) => { const v = String(s || "").toUpperCase(); return v === "CRITICAL" ? "danger" : (v === "HIGH" ? "waiting" : "neutral"); };
        const _splitGate = (txt) => {
          const m = String(txt || "").match(/^\s*(RESOLVED|ACTIVE GATE|OPEN|PENDING)\s*[\u2014\-:]+\s*/i);
          if (!m) return { state: "", text: String(txt || "") };
          return { state: /resolved/i.test(m[1]) ? "Resolved" : "Open", text: String(txt).slice(m[0].length) };
        };
        const _scopeText = (s) => isSimple ? String(s || "").replace(/\s*\((?:WP|STR|EQ)-[^)]*\)/g, "") : String(s || "");
        const _sevLabel = (s) => { const v = String(s || "").toLowerCase(); return v ? v.charAt(0).toUpperCase() + v.slice(1) + (isSimple ? " priority" : "") : "Note"; };
        host.innerHTML = `<div class="pc-stack">
          <div class="pc-group-head">
            <div>
              <h2 class="pc-set-group-title">${isSimple ? "Review notes" : "Reviews and hold points"} <span class="pc-sheet-count">${audits.length}</span></h2>
              <p class="pc-set-desc">Things to confirm before work starts, in the order they matter.</p>
            </div>
          </div>
          <div class="pc-sheet">
            ${audits.map(a => `
              <div class="pc-item-row">
                <div class="pc-item-row-main">
                  <div class="pc-item-row-name">
                    <strong>${escWbs(a.defect_class)}</strong>
                    <span class="pc-state" data-tone="${_sevTone(a.severity)}">${escWbs(_sevLabel(a.severity))}</span>
                    ${!isSimple ? `<span class="gap-chip">${escWbs(a.audit_id)}</span>` : ""}
                  </div>
                  <div class="equip-meta">${[a.date, _scopeText(a.target_scope)].filter(Boolean).map(escWbs).join(" · ")}</div>
                  <div class="pc-item-row-note">${escWbs(a.finding)}</div>
                  ${a.resolution_or_gate ? (() => { const g = _splitGate(a.resolution_or_gate); return `<div class="pc-proj-note"><span class="pc-proj-note-lbl">${isSimple ? "Next step" : "Resolution"}</span> ${escWbs(g.text)}${g.state ? ` <span class="pc-state" data-tone="${g.state === "Resolved" ? "done" : "waiting"}">${g.state}</span>` : ""}</div>`; })() : ""}
                </div>
              </div>`).join("") || `<div class="pc-sheet-empty">No review notes yet.</div>`}
          </div>
        </div>`;
      } else {
        if (typeof renderPreflightQaModal === "function") renderPreflightQaModal();
        if (typeof dockModalIntoHost === "function") dockModalIntoHost("preflight-modal", host);
      }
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
      const pf = !editWp && _wbsPrefillDraft ? _wbsPrefillDraft : null;
      const editMid = editWp && editWp.options && editWp.options[0]
        ? Number(editWp.options[0].total_mid || 0)
        : (pf && Number.isFinite(Number(pf.midUsd)) ? Number(pf.midUsd) : 2500);
      const structList = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
      const defaultStructId = (structList[0] && structList[0].id) ? structList[0].id : "STR-01";
      const valTitle = editWp ? editWp.project_title : (pf ? (pf.title || "") : "");
      const rawStruct = editWp ? editWp.structure_id : (pf && pf.structureId ? pf.structureId : defaultStructId);
      const valStruct = (rawStruct === "STR-01" && structList.length > 0 && !structList.some((s) => s && s.id === "STR-01")) ? defaultStructId : rawStruct;
      const valZone = editWp ? editWp.zone_or_room : (pf ? (pf.zone || "General") : "General");
      const valTrade = editWp ? editWp.trade_discipline : (pf ? (pf.trade || "General Construction") : "General Construction");
      const valTier = editWp ? editWp.phase_tier : (pf ? (pf.tier || "Tier 1 - Site & Prep") : "Tier 1 - Site & Prep");
      const valHrs = editWp ? editWp.diy_hours_est : (pf && Number.isFinite(Number(pf.diyHrs)) ? Number(pf.diyHrs) : 12);
      const valPrereq = editWp ? (editWp.upstream_prerequisites || "NONE") : (pf ? (pf.prereq || "NONE") : "NONE");
      const valSeason = editWp ? editWp.season_window : (pf ? (pf.season || "Any Season") : "Any Season");
      const valHold = editWp ? editWp.critical_hold_point : (pf ? (pf.holdNote || "") : "");

      const structChoices = structList.map((s) => [s.id, isSimple ? (s.name || s.id) : `${s.name || s.id} (${s.id})`]);
      if (!structChoices.some(([id]) => id === "SITE")) structChoices.push(["SITE", isSimple ? "Site & Grounds" : "Site & Grounds (SITE)"]);
      if (valStruct && !structChoices.some(([id]) => id === valStruct)) structChoices.unshift([valStruct, nameMap.get(valStruct) || valStruct]);

      const tierChoices = [
        "Tier 1 - Site & Prep",
        "Tier 1 - Demolition & Substructure Prep",
        "Tier 2 - Envelope & Core MEP",
        "Tier 3 - Outbuildings & Finish",
        "Tier 4 - Landscape & Deferred"
      ];
      if (valTier && !tierChoices.includes(valTier)) tierChoices.unshift(valTier);
      const fmtTierOpt = (t) => isSimple ? String(t).replace(/^Tier\s+(\d+)\s*-\s*/i, "Stage $1 — ") : t;

      const prereqChoices = [["NONE", "None — can start right away"]];
      (plan.work_packages || []).forEach((w) => {
        if (!w || (editWp && w.project_code === editWp.project_code)) return;
        prereqChoices.push([w.project_code, isSimple ? w.project_title : `${w.project_code}: ${w.project_title}`]);
      });
      if (valPrereq && valPrereq !== "NONE" && !prereqChoices.some(([c]) => c === valPrereq)) {
        prereqChoices.push([valPrereq, valPrereq]);
      }

      const seasonChoices = ["Any Season", "Any Season (Interior)", "Any Season (Priority)", "Spring / Summer", "Summer / Early Fall", "Frost-Free Trenching Window (Apr–Oct)"];
      if (valSeason && !seasonChoices.includes(valSeason)) seasonChoices.unshift(valSeason);

      const csiDatalistOpts = (typeof CSI_MASTERFORMAT_TRADES !== "undefined" && Array.isArray(CSI_MASTERFORMAT_TRADES))
        ? CSI_MASTERFORMAT_TRADES.map((t) => `<option value="${escWbs(t.label)}"></option>`).join("")
        : "";
      body.innerHTML = `<div class="pc-container-narrow">
        <div class="pc-subpage-head">
          <button type="button" class="pc-back-link" onclick="toggleAddWbsPackageForm()">&larr; Projects</button>
          <h2 class="pc-section-title">${editWp ? `Edit ${escWbs(editWp.project_title)}` : "Add a project"}</h2>
          <p class="pc-section-sub">Track scope, budget estimate, DIY hours, timing, and what has to happen first.</p>
        </div>
        <div class="insp-card wbs-crud-form" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px;">
            <label class="pc-field" style="grid-column:span 2;">Project name *<input type="text" class="build-input wbs-f-title" placeholder="e.g., Replace Garage Sub-Panel" value="${escWbs(valTitle)}" /></label>
            <label class="pc-field">Project ID (optional)<input type="text" class="build-input wbs-f-code" placeholder="Auto-assigned if blank" value="${escWbs(editWp ? editWp.project_code : "")}" ${editWp ? "readonly" : ""} /></label>
            <label class="pc-field">Building
              <select class="build-select wbs-f-struct">${structChoices.map(([v, l]) => `<option value="${escWbs(v)}" ${v === valStruct ? "selected" : ""}>${escWbs(l)}</option>`).join("")}</select>
            </label>
            <label class="pc-field">Room or area<input type="text" class="build-input wbs-f-zone" placeholder="e.g., Garage Bay" value="${escWbs(valZone)}" /></label>
            <label class="pc-field">Trade / type<input type="text" list="wbs-csi-trades-list" class="build-input wbs-f-trade" placeholder="e.g., Electrical — Division 26" value="${escWbs(valTrade)}" /><datalist id="wbs-csi-trades-list">${csiDatalistOpts}</datalist></label>
            <label class="pc-field">${isSimple ? "Stage" : "Phase / tier"}
              <select class="build-select wbs-f-tier">${tierChoices.map((t) => `<option value="${escWbs(t)}" ${t === valTier ? "selected" : ""}>${escWbs(fmtTierOpt(t))}</option>`).join("")}</select>
            </label>
            <label class="pc-field">Estimated cost ($)<input type="number" step="50" class="build-input pc-num wbs-f-mid" placeholder="2500" value="${editMid}" /></label>
            <label class="pc-field">DIY hours<input type="number" step="1" class="build-input pc-num wbs-f-hrs" placeholder="12" value="${valHrs}" /></label>
            <label class="pc-field">Do after (optional)
              <select class="build-select wbs-f-prereq">${prereqChoices.map(([v, l]) => `<option value="${escWbs(v)}" ${v === valPrereq ? "selected" : ""}>${escWbs(l)}</option>`).join("")}</select>
            </label>
            <label class="pc-field">Best season
              <select class="build-select wbs-f-season">${seasonChoices.map((s) => `<option value="${escWbs(s)}" ${s === valSeason ? "selected" : ""}>${escWbs(s)}</option>`).join("")}</select>
            </label>
            <label class="pc-field" style="grid-column:1 / -1;">Before-you-start note<input type="text" class="build-input wbs-f-hold" placeholder="Permit check, shutoff step, or key measurement to confirm first…" value="${escWbs(valHold)}" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-secondary" onclick="toggleAddWbsPackageForm()">Cancel</button>
            <button type="button" class="btn-primary" onclick="saveWbsWorkPackageFromUI(this)">Save project</button>
          </div>
        </div>
      </div>`;
      return;
    }

    const list = filterWbsWorkPackages(plan, metrics, _wbsFilters);
    const readyLabel = { DONE: "Done", READY: "Ready", IN_PROGRESS: "In progress", BLOCKED: "Waiting", DEFERRED: "Paused" };
    if (typeof window !== "undefined" && typeof window.toggleWbsRowExpanded !== "function") {
      window._wbsExpandedCode = undefined;
      window.toggleWbsRowExpanded = function (code) {
        const cur = window._wbsExpandedCode;
        window._wbsExpandedCode = (cur === code) ? "__NONE__" : code;
        renderWbsPortfolioModal();
      };
    }
    const defaultOpenWp = list.find((w) => metrics.byCode[w.project_code]?.readiness === "READY") || list[0] || null;
    const activeExpCode = (typeof window !== "undefined" && window._wbsExpandedCode !== undefined)
      ? window._wbsExpandedCode
      : (defaultOpenWp ? defaultOpenWp.project_code : "__NONE__");

    const icoChev = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;
    const ico3d = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>`;
    const icoPlan = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
    const icoEdit = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
    const icoTrash = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

    const renderWpRowHtml = (wp) => {
      const r = metrics.byCode[wp.project_code];
      const opts = Array.isArray(wp.options) ? wp.options : [];
      const downstream = parseWpCodeList(wp.unlocks_downstream);
      const linkedScen = findLinkedScenarioForWp(wp);
      const badgeTxt = isSimple ? (readyLabel[r.readiness] || r.readiness) : r.readiness;
      const bldgLabel = nameMap.get(wp.structure_id) || wp.building_name || wp.structure_id;
      const cleanStage = isSimple ? String(wp.phase_tier || "").replace(/^Tier\s+\d+\s*-\s*/i, "") : (wp.phase_tier || "");
      const wpTitleForCode = (code) => {
        const rec = metrics.byCode[code];
        return (isSimple && rec && rec.wp && rec.wp.project_title) ? rec.wp.project_title : code;
      };
      const statusTone = { DONE: "done", READY: "ready", IN_PROGRESS: "active", BLOCKED: "waiting", DEFERRED: "paused" }[r.readiness] || "paused";
      const isExpanded = activeExpCode === wp.project_code;
      const chosenOptLabel = r.activeOpt ? r.activeOpt.name : "";
      const summarySubParts = [
        isSimple ? bldgLabel : wp.structure_id,
        wp.zone_or_room,
        chosenOptLabel || cleanStage,
        wp.season_window || ""
      ].filter(Boolean).map((x) => escWbs(x)).join(" · ");
      const csiTrade = typeof resolveCsiMasterFormatTrade === "function"
        ? resolveCsiMasterFormatTrade(wp.csi_division || wp.csiDivision || wp.trade_discipline)
        : null;
      const tradeDisplay = csiTrade ? csiTrade.label : (wp.trade_discipline || "");
      const trayMetaParts = [
        (chosenOptLabel && cleanStage) ? cleanStage : "",
        tradeDisplay ? `Trade: ${tradeDisplay}` : "",
        (!isSimple && wp.legacy_parent_prj) ? `Parent: ${wp.legacy_parent_prj}` : ""
      ].filter(Boolean).map((x) => escWbs(x)).join(" · ");
      return `
        <div class="pc-proj-item" data-code="${escWbs(wp.project_code)}" data-expanded="${isExpanded ? "true" : "false"}">
          <div class="pc-proj-summary-bar" role="button" tabindex="0" aria-expanded="${isExpanded ? "true" : "false"}" onclick="if(!event.target.closest('.pc-proj-stop')) toggleWbsRowExpanded('${escWbs(wp.project_code)}')" onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('.pc-proj-stop')){event.preventDefault();toggleWbsRowExpanded('${escWbs(wp.project_code)}');}">
            <span class="pc-proj-chev" aria-hidden="true">${icoChev}</span>
            <div class="pc-proj-main">
              <div class="pc-proj-line1">
                <strong class="pc-proj-name">${escWbs(wp.project_title)}</strong>
                <span class="pc-state" data-tone="${statusTone}">${escWbs(badgeTxt)}</span>
                ${!isSimple ? `<span class="gap-chip">${escWbs(wp.project_code)}</span>` : ""}
              </div>
              <div class="pc-proj-subline">${summarySubParts}</div>
            </div>
            <div class="pc-proj-right pc-proj-stop">
              <div class="pc-proj-cost-col">
                <strong class="pc-num" style="font-size:0.96rem; color:var(--foreground);">\$${r.mid.toLocaleString()}</strong>
                <div class="equip-meta pc-num" style="font-size:12px;">${r.diyHrs} hrs${r.actualSpend > 0 ? ` · \$${r.actualSpend.toLocaleString()} paid` : ""}</div>
              </div>
              <div class="pc-row-quiet-actions" style="gap:3px;">
                <button type="button" class="pc-icon-btn" onclick="flyToWbsTarget('${escWbs(wp.project_code)}')" data-tip="Show in 3D" aria-label="Show in 3D: ${escWbs(wp.project_title)}">${ico3d}</button>
                <button type="button" class="pc-icon-btn" onclick="launch3DScenarioFromWp('${escWbs(wp.project_code)}')" data-tip="Plan in 3D" aria-label="Plan in 3D: ${escWbs(wp.project_title)}">${icoPlan}</button>
                <button type="button" class="pc-icon-btn" onclick="toggleAddWbsPackageForm('${escWbs(wp.project_code)}')" data-tip="Edit details" aria-label="Edit ${escWbs(wp.project_title)}">${icoEdit}</button>
                <button type="button" class="pc-icon-btn pc-icon-btn-danger" onclick="deleteWbsWorkPackageUI('${escWbs(wp.project_code)}')" data-tip="Remove project" aria-label="Remove ${escWbs(wp.project_title)}">${icoTrash}</button>
              </div>
            </div>
          </div>

          <div class="pc-proj-tray">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div class="pc-proj-meta">${trayMetaParts || `<span style="color:var(--muted-foreground);">Linked 3D workspace &amp; progress</span>`}</div>
              <div style="display:inline-flex; align-items:center; gap:6px; font-size:12px;">
                <span class="pc-status-tag">${linkedScen ? `3D design: ${escWbs(linkedScen.name)} (${(linkedScen.elements || []).length} items)` : "3D design: Not modeled yet"}</span>
                <button type="button" class="pc-link-btn" onclick="launch3DScenarioFromWp('${escWbs(wp.project_code)}')">${linkedScen ? "Open in 3D Build &rarr;" : "Start 3D design &rarr;"}</button>
              </div>
            </div>
            ${wp.critical_hold_point ? `<div class="pc-proj-note"><span class="pc-proj-note-lbl">${isSimple ? "Before you start" : "Hold point"}</span> ${escWbs(isSimple ? String(wp.critical_hold_point).replace(/\s*\(GAP-\d+\)/g, "") : wp.critical_hold_point)}</div>` : ""}

            <div class="pc-row-controls">
              <label class="pc-field pc-proj-f-status">Status
                <select class="build-select" onchange="onWbsStatusChange('${escWbs(wp.project_code)}', this.value)">
                  ${[["Not Started", "Not started"], ["In Progress", "In progress"], ["Done", "Done"], ["Deferred", "Paused"]].map(([v, l]) => `<option value="${v}" ${r.status === v ? "selected" : ""}>${l}</option>`).join("")}
                </select>
              </label>
              ${opts.length > 1 ? `
                <label class="pc-field pc-proj-f-option">${isSimple ? "Chosen option" : "Option"}
                  <select class="build-select" onchange="onWbsOptionChange('${escWbs(wp.project_code)}', this.value)">
                    ${opts.map(o => `<option value="${escWbs(o.opt_id)}" ${r.activeOpt && r.activeOpt.opt_id === o.opt_id ? "selected" : ""}>${escWbs(isSimple ? o.name : `${o.opt_id}: ${o.name}`)} (\$${Number(o.total_mid || 0).toLocaleString()})</option>`).join("")}
                  </select>
                </label>` : ""}
              <label class="pc-field pc-proj-f-paid">Paid so far ($)
                <input type="number" min="0" step="25" class="build-input pc-num" value="${r.actualSpend}" onchange="onWbsActualSpendChange('${escWbs(wp.project_code)}', this.value)" />
              </label>
            </div>

            ${(r.unmetPrereqs.length || downstream.length || (!isSimple && wp.open_data_gaps && wp.open_data_gaps !== "None")) ? `<div class="pc-proj-deps">
              ${r.unmetPrereqs.length ? `<span class="pc-proj-dep" data-tone="waiting"><span class="pc-proj-note-lbl">${isSimple ? "Waiting on" : "Blocked by"}</span> ${r.unmetPrereqs.map(p => `<button type="button" class="pc-link-btn" onclick="jumpToWbsCode('${escWbs(p)}')">${escWbs(wpTitleForCode(p))}</button>`).join('<span aria-hidden="true">, </span>')}</span>` : ""}
              ${downstream.length ? `<span class="pc-proj-dep"><span class="pc-proj-note-lbl">${isSimple ? "Enables next" : "Unlocks"}</span> ${downstream.map(d => `<button type="button" class="pc-link-btn" onclick="jumpToWbsCode('${escWbs(d)}')">${escWbs(wpTitleForCode(d))}</button>`).join('<span aria-hidden="true">, </span>')}</span>` : ""}
              ${(!isSimple && wp.open_data_gaps && wp.open_data_gaps !== "None") ? `<span>· Gaps: ${escWbs(wp.open_data_gaps)}</span>` : ""}
            </div>` : ""}
          </div>
        </div>`;
    };

    const groupBarHtml = `<div style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap;">
      <span class="equip-meta" style="font-size:12px;">Group by</span>
      <div class="seg-bar" role="group" aria-label="Group projects by">
        <button type="button" class="seg-btn" data-active="${_wbsGroupBy === "list"}" onclick="setWbsGroupByUI('list')">List</button>
        <button type="button" class="seg-btn" data-active="${_wbsGroupBy === "stage"}" onclick="setWbsGroupByUI('stage')">Stage</button>
        <button type="button" class="seg-btn" data-active="${_wbsGroupBy === "building"}" onclick="setWbsGroupByUI('building')">Building</button>
        <button type="button" class="seg-btn" data-active="${_wbsGroupBy === "trade"}" onclick="setWbsGroupByUI('trade')">Trade</button>
      </div>
      ${_wbsFilters.zone !== "ALL" ? `<button type="button" class="pc-btn-ghost" onclick="resetWbsFiltersUI()">Clear area filter</button>` : ""}
    </div>`;

    let groupedBodyHtml = "";
    if (!list.length) {
      groupedBodyHtml = `<div class="pc-empty-state" style="border:none;"><div>No projects match these filters. <button type="button" class="btn-secondary" onclick="resetWbsFiltersUI()">Show all</button></div></div>`;
    } else if (_wbsGroupBy === "list") {
      groupedBodyHtml = list.map(renderWpRowHtml).join("");
    } else {
      const buckets = new Map();
      list.forEach((wp) => {
        let key = "General";
        if (_wbsGroupBy === "stage") {
          key = (isSimple ? String(wp.phase_tier || "").replace(/^Tier\s+\d+\s*-\s*/i, "") : wp.phase_tier) || "General stage";
        } else if (_wbsGroupBy === "building") {
          const bName = nameMap.get(wp.structure_id) || wp.building_name || wp.structure_id || "Property";
          key = wp.zone_or_room ? `${bName} · ${wp.zone_or_room}` : bName;
        } else if (_wbsGroupBy === "trade") {
          key = wp.trade_discipline || "General trade";
        }
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(wp);
      });
      groupedBodyHtml = Array.from(buckets.entries()).map(([gName, items]) => {
        const subMid = items.reduce((s, w) => s + ((metrics.byCode[w.project_code] && metrics.byCode[w.project_code].mid) || 0), 0);
        const subDone = items.filter((w) => metrics.byCode[w.project_code]?.status === "Done").length;
        return `<div style="padding:8px 16px; background:var(--surface-subtle, var(--muted)); border-bottom:1px solid var(--border-subtle, var(--border)); display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:8px;">
            <strong style="font-size:var(--pc-fs-sm); font-weight:600; color:var(--foreground);">${escWbs(gName)}</strong>
            <span class="pc-sheet-count">${items.length}</span>
            ${subDone > 0 ? `<span class="equip-meta">${subDone} done</span>` : ""}
          </div>
          <strong class="pc-num" style="font-size:var(--pc-fs-sm); color:var(--foreground);">\$${Math.round(subMid).toLocaleString()}</strong>
        </div>${items.map(renderWpRowHtml).join("")}`;
      }).join("");
    }

    body.innerHTML = `<div class="pc-container">
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0;">
            <span class="pc-sheet-title">Projects</span>
            <span class="pc-sheet-count">${list.length} of ${metrics.totalCount}</span>
            ${_wbsFilters.zone !== "ALL" ? `<span class="gap-chip">Area: ${escWbs(_wbsFilters.zone)}</span>` : ""}
          </div>
          ${groupBarHtml}
        </div>
        ${groupedBodyHtml}
      </div>
    </div>`;
    return;
  }

  const _wbsOpenFormJs = (sel) => `const d=this.closest('.pc-container').querySelector('${sel}'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); const f = d.querySelector('input'); if (f) f.focus(); }`;
  const _wbsMoney = (n, frac) => `\$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 })}`;
  const _wbsBldgOptions = (includeWhole) => {
    const names = _getWbsBuildingNameMap(plan);
    const opts = [];
    if (includeWhole) opts.push(`<option value="PARCEL">Whole property</option>`);
    names.forEach((name, id) => opts.push(`<option value="${escWbs(id)}">${escWbs(name)}</option>`));
    if (!names.size && !includeWhole) opts.push(`<option value="STR-01">Main building</option>`);
    return opts.join("");
  };

  if (_wbsActiveTab === "history") {
    body.innerHTML = `<div class="pc-container">${renderPropertyHistorySectionHtml()}</div>`;
    return;
  }

  // Unified Budget + Receipts (planned funding + actual spend ledger on one cohesive page)
  const totalMid = Math.max(1, metrics.byTier.reduce((s, t) => s + (t.midTotal || 0), 0));
  let runningMonths = 0;
  const _plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const _months = (m) => { const v = Math.round(m * 10) / 10; return `${v} ${v === 1 ? "month" : "months"}`; };
  const fundedBy = (() => {
    const m = Number(metrics.monthsToFund) || 0;
    if (m <= 0) return "";
    const d = new Date();
    d.setMonth(d.getMonth() + Math.ceil(m));
    return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  })();
  const tierRows = metrics.byTier.map(t => {
    const tierMonths = metrics.monthlyBudgetUsd > 0 ? (t.remainingMid / metrics.monthlyBudgetUsd) : 0;
    runningMonths += tierMonths;
    const share = Math.round(((t.midTotal || 0) / totalMid) * 100);
    const tierLabel = isSimple ? String(t.tier || "").replace(/^Tier\s+\d+\s*-\s*/i, "") : t.tier;
    return `
      <div class="pc-item-row pc-stage-row">
        <div class="pc-item-row-main">
          <div class="pc-item-row-name"><strong>${escWbs(tierLabel)}</strong></div>
          <div class="equip-meta">${t.doneCount} of ${_plural(t.count, "project", "projects")} done · ${t.readyCount} ready · ${_plural(t.diyHrs, "DIY hour", "DIY hours")}</div>
          <div class="pc-meter" role="img" aria-label="${share}% of the total estimate"><span style="width:${share}%"></span></div>
          <div class="equip-meta">${t.remainingMid > 0 ? `${isSimple ? "Left to budget" : "Remaining"} \$${Math.round(t.remainingMid).toLocaleString()} · about ${_months(tierMonths)} · funded by month ${Math.ceil(runningMonths)}` : "Fully paid"}</div>
        </div>
        <div class="pc-item-row-actions"><strong class="pc-num">\$${Math.round(t.midTotal).toLocaleString()}</strong></div>
      </div>`;
  }).join("");

  const expenses = getPropertyExpensesList();
  const capBasisSum = expenses.filter(e => e.basisType === "CAPITAL_BASIS").reduce((s, e) => s + (Number(e.amountUsd) || 0), 0);
  const repairSum = expenses.filter(e => e.basisType !== "CAPITAL_BASIS").reduce((s, e) => s + (Number(e.amountUsd) || 0), 0);
  const bldgNames = _getWbsBuildingNameMap(plan);
  if (typeof window !== "undefined" && typeof window.setWbsBudgetLensUI !== "function") {
    window._wbsBudgetLens = "cashflow";
    window.setWbsBudgetLensUI = function (lens) {
      window._wbsBudgetLens = lens === "appraisal" ? "appraisal" : "cashflow";
      renderWbsPortfolioModal();
    };
  }
  const activeBudgetLens = (typeof window !== "undefined" && window._wbsBudgetLens === "appraisal") ? "appraisal" : "cashflow";
  const budgetLensBarHtml = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:14px;">
      <div class="seg-bar" role="group" aria-label="Budget view">
        <button type="button" data-active="${activeBudgetLens === "cashflow"}" onclick="setWbsBudgetLensUI('cashflow')">Spending plan</button>
        <button type="button" data-active="${activeBudgetLens === "appraisal"}" onclick="setWbsBudgetLensUI('appraisal')">Appraisal ROI</button>
      </div>
    </div>`;

  if (activeBudgetLens === "appraisal" && typeof renderForm1004AppraisalRoiViewHtml === "function") {
    body.innerHTML = `<div class="pc-container">${budgetLensBarHtml}${renderForm1004AppraisalRoiViewHtml(plan, st)}</div>`;
    return;
  }

  const expCsvImportHtml = typeof renderGuidedCsvImportCardHtml === "function" ? renderGuidedCsvImportCardHtml("expenses") : "";

  body.innerHTML = `<div class="pc-container">
    ${budgetLensBarHtml}
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">${isSimple ? "Monthly savings plan" : "Monthly self-funding simulation"}</h2>
        <p class="pc-set-desc">${isSimple ? "Set how much you put toward projects each month to see when everything is paid for." : "Adjust the monthly allocation to project the funding timeline and the capital basis versus repair split."}</p>
      </div>
    </div>
    <div class="pc-set-card">
      <div class="pc-set-row">
        <div class="pc-set-text">
          <div class="pc-set-label"><label for="wbs-budget-input">Monthly project budget</label></div>
          <p class="pc-set-desc">${metrics.totalCount === 0 ? "Add a project to estimate your monthly payoff timeline." : (fundedBy ? `At this rate, everything is paid for by about ${escWbs(fundedBy)}.` : "All planned projects are paid in full.")}</p>
        </div>
        <div class="pc-set-control">
          <div class="pc-input-affix">
            <span aria-hidden="true">$</span>
            <input id="wbs-budget-input" type="number" min="1" max="1000000" step="1" inputmode="numeric" value="${metrics.monthlyBudgetUsd}" onchange="onWbsMonthlyBudgetChange(this.value)" onkeydown="if(event.key==='Enter'){this.blur();}" class="build-input pc-num" />
            <span aria-hidden="true">per month</span>
          </div>
        </div>
      </div>
      <div class="pc-set-row pc-set-row-stack">
        <dl class="pc-facts pc-facts-wide">
          <div><dt>${isSimple ? "Home improvements (tax basis)" : "Capital basis eligible"}</dt><dd class="pc-num">\$${metrics.capitalBasisMid.toLocaleString()}</dd></div>
          <div><dt>${isSimple ? "Routine repairs and upkeep" : "Operating and repair portion"}</dt><dd class="pc-num">\$${Math.max(0, metrics.sumMid - metrics.capitalBasisMid).toLocaleString()}</dd></div>
        </dl>
      </div>
    </div>
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Funding by stage <span class="pc-sheet-count">${metrics.byTier.length}</span></h2>
        <p class="pc-set-desc">Stages are paid for in order. Bars show each stage's share of the total estimate.</p>
      </div>
    </div>
    <div class="pc-sheet">
      ${tierRows || `<div class="pc-sheet-empty">No project stages yet.</div>`}
    </div>

    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Receipts <span class="pc-sheet-count">${expenses.length}</span></h2>
        <p class="pc-set-desc">${expenses.length ? `Improvements ${_wbsMoney(capBasisSum, true)} · Repairs ${_wbsMoney(repairSum, true)} · Total ${_wbsMoney(capBasisSum + repairSum, true)}` : "Keep receipts for improvements, which add to your home's tax basis, separate from routine repairs."}</p>
      </div>
    </div>
    <div class="pc-sheet">
      ${expenses.map(e => `
        <div class="pc-item-row">
          <div class="pc-item-row-main">
            <div class="pc-item-row-name">
              <strong>${escWbs(e.vendor)}</strong>
              <span class="pc-status-tag">${e.basisType === "CAPITAL_BASIS" ? (isSimple ? "Improvement" : "Capital basis") : (isSimple ? "Repair" : "Repair / operating")}</span>
              ${(!isSimple && e.projectCode) ? `<span class="gap-chip">${escWbs(e.projectCode)}</span>` : ""}
            </div>
            <div class="equip-meta">${[e.date, e.category, bldgNames.get(e.structureId) || "", e.description].filter(Boolean).map(escWbs).join(" · ")}</div>
          </div>
          <div class="pc-item-row-actions">
            <strong class="pc-num">${_wbsMoney(e.amountUsd, true)}</strong>
            <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteExpenseUI('${escWbs(e.id)}')" aria-label="Delete receipt from ${escWbs(e.vendor)}">Delete</button>
          </div>
        </div>`).join("") || `<div class="pc-sheet-empty">No receipts yet. Use Add receipt to record what you paid and whether it was an improvement or a repair.</div>`}
    </div>
    <details class="pc-form-card wbs-exp-form">
      <summary class="pc-form-summary"><span>Add a receipt</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
      <div class="pc-form-body">
        <div class="pc-form-grid">
          <label class="pc-field">Store or contractor *<input type="text" class="build-input we-vend" placeholder="e.g., Hardware store" /></label>
          <label class="pc-field">Date<input type="date" class="build-input we-date" /></label>
          <label class="pc-field">Amount ($)<input type="number" step="0.01" min="0" class="build-input we-amt" placeholder="0.00" /></label>
          <label class="pc-field">Type<select class="build-select we-basis"><option value="CAPITAL_BASIS">Improvement</option><option value="REPAIR_OPEX">Routine repair</option></select></label>
          <label class="pc-field">Category<input type="text" class="build-input we-cat" value="Home improvement" placeholder="e.g., Roofing" /></label>
          <label class="pc-field">Building<select class="build-select we-bldg">${_wbsBldgOptions(false)}</select></label>
          <label class="pc-field" style="grid-column:span 2;">What was bought or done *<input type="text" class="build-input we-desc" placeholder="e.g., Gutter guards and downspout extensions" /></label>
          ${!isSimple ? `<label class="pc-field">Linked project code<input type="text" class="build-input we-wp" placeholder="Optional" /></label>` : ""}
        </div>
        <div class="pc-form-actions">
          <button type="button" class="btn-primary" onclick="saveNewExpenseUI(this)">Save receipt</button>
        </div>
      </div>
    </details>
    ${expCsvImportHtml}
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
  const lines = [["Code", "Zone", "Structure", "Room/Location", "Tier", "Discipline", "CSI_MasterFormat", "Title", "Selected Option", "Status", "Readiness", "Unmet Prerequisites", "Low ($)", "Mid ($)", "High ($)", "Actual Paid ($)", "DIY Hrs", "Season Window"].map(escCsv).join(",")];
  (plan.work_packages || []).forEach(wp => {
    const r = metrics.byCode[wp.project_code];
    const csi = typeof resolveCsiMasterFormatTrade === "function"
      ? resolveCsiMasterFormatTrade(wp.csi_division || wp.csiDivision || wp.trade_discipline)
      : { label: wp.trade_discipline || "" };
    lines.push([
      wp.project_code, wp.wbs_zone, wp.structure_id, wp.zone_or_room, wp.phase_tier,
      wp.trade_discipline, csi.label, wp.project_title, r.activeOpt ? `${r.activeOpt.opt_id}: ${r.activeOpt.name}` : "",
      r.status, r.readiness, r.unmetPrereqs.join("; "), r.low, r.mid, r.high, r.actualSpend, r.diyHrs, wp.season_window
    ].map(escCsv).join(","));
  });
  const today = new Date().toISOString().slice(0, 10);
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_wbsPropSlug()}_Master_WBS_Portfolio_${today}.csv`, lines.join("\r\n"), "Portfolio");
  }
  const btn = document.getElementById("btn-wbs-csv");
  if (btn) { btn.textContent = "Exported"; setTimeout(() => { btn.textContent = "Export CSV"; }, 1600); }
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
  if (btn) { btn.textContent = "Exported"; setTimeout(() => { btn.textContent = "Cash-Flow MD"; }, 1600); }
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
    renderPropertyHistorySectionHtml,
    getWbsState,
    setWbsState,
    parseWpCodeList,
    getActiveWpOption,
    computeWbsPortfolioMetrics,
    filterWbsWorkPackages,
    mapWbsToTargetId,
    findLinkedScenarioForWp,
    launch3DScenarioFromWp,
    openPrefilledWbsProjectFormUI,
    openWbsProjectFromHomeUI,
    setWbsPortfolioTab,
    setWbsGroupByUI,
    setWbsChecksLensUI,
    openWbsAddReceiptUI,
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
  globalThis.renderPropertyHistorySectionHtml = renderPropertyHistorySectionHtml;
  globalThis.setWbsGroupByUI = setWbsGroupByUI;
  globalThis.setWbsChecksLensUI = setWbsChecksLensUI;
  globalThis.openWbsAddReceiptUI = openWbsAddReceiptUI;
  globalThis.openPrefilledWbsProjectFormUI = openPrefilledWbsProjectFormUI;
  globalThis.openWbsProjectFromHomeUI = openWbsProjectFromHomeUI;
  globalThis.findLinkedScenarioForWp = findLinkedScenarioForWp;
}
if (typeof window !== "undefined") {
  window.stepBackWbsSubView = stepBackWbsSubView;
  window.toggleWbsActionsMenu = toggleWbsActionsMenu;
  window.renderPropertyHistorySectionHtml = renderPropertyHistorySectionHtml;
  window.setWbsGroupByUI = setWbsGroupByUI;
  window.setWbsChecksLensUI = setWbsChecksLensUI;
  window.openWbsAddReceiptUI = openWbsAddReceiptUI;
  window.openPrefilledWbsProjectFormUI = openPrefilledWbsProjectFormUI;
  window.openWbsProjectFromHomeUI = openWbsProjectFromHomeUI;
  window.findLinkedScenarioForWp = findLinkedScenarioForWp;
}

