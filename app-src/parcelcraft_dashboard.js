// ============================================================================
// PART 1D: HOMEOWNER COMMAND CENTER, MAINTENANCE CALENDAR & CPA TAX BASIS EXPORT
// ============================================================================

const MAINTENANCE_STORAGE_KEY = "parcelcraft_maintenance_v1";

const DEFAULT_MAINTENANCE_TASKS = [
  {
    id: "MNT-WINTER-WATER",
    title: "Fall Water Line Winterization & Air Blowout",
    category: "Water & Plumbing",
    intervalMonths: 12,
    lastDoneDate: "2025-10-15",
    nextDueDate: "2026-10-15",
    seasonHint: "Fall (Pre-Freeze)",
    notes: "Shut off yard isolation valves and blow out shallow exterior hydrants."
  },
  {
    id: "MNT-WELL-TEST",
    title: "Annual Well Water Quality Lab Test",
    category: "Water & Environmental",
    intervalMonths: 12,
    lastDoneDate: "2026-04-10",
    nextDueDate: "2027-04-10",
    seasonHint: "Spring",
    notes: "Test coliform bacteria, nitrate/nitrite, hardness, and iron with accredited lab."
  },
  {
    id: "MNT-SEPTIC",
    title: "Septic Tank Inspection & Pump-Out",
    category: "Sanitary / Septic",
    intervalMonths: 36,
    lastDoneDate: "2025-07-01",
    nextDueDate: "2028-07-01",
    seasonHint: "Summer (Every 3 Yrs)",
    notes: "Inspect baffles, sludge depth, and outlet filter; log pump receipt in Expenses."
  },
  {
    id: "MNT-HVAC",
    title: "Annual Heating / HVAC Filter & Safety Check",
    category: "HVAC & Mechanical",
    intervalMonths: 6,
    lastDoneDate: "2026-08-01",
    nextDueDate: "2027-02-01",
    seasonHint: "Fall & Spring",
    notes: "Replace pleated filters, inspect condensate drain, and verify burner ignition."
  },
  {
    id: "MNT-ELEC-SAFETY",
    title: "Electrical Panel Torque, GFCI & Smoke/CO Test",
    category: "Electrical & Life Safety",
    intervalMonths: 6,
    lastDoneDate: "2026-06-15",
    nextDueDate: "2026-12-15",
    seasonHint: "Twice Yearly",
    notes: "Test GFCI outlets, smoke/CO alarms, and clear 36\" NEC clearance around panels."
  },
  {
    id: "MNT-ROOF-FENCE",
    title: "Seasonal Roof, Gutter & Perimeter Fence Walk",
    category: "Envelope & Site",
    intervalMonths: 6,
    lastDoneDate: "2026-07-01",
    nextDueDate: "2027-01-01",
    seasonHint: "Spring & Fall",
    notes: "Check roof flashing, clear downspouts, walk paddock fence posts and culverts."
  }
];

function _dashRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _dashEsc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _isoToday() {
  return new Date().toISOString().slice(0, 10);
}

function _addMonthsIso(isoDateStr, monthsToAdd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDateStr || ""));
  const base = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : new Date();
  const y = base.getUTCFullYear();
  const mo = base.getUTCMonth();
  const d = base.getUTCDate();
  const targetMonth = mo + Math.max(1, Number(monthsToAdd || 12));
  const lastDayOfTarget = new Date(Date.UTC(y, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTarget);
  return new Date(Date.UTC(y, targetMonth, clampedDay)).toISOString().slice(0, 10);
}

function _daysBetweenIso(fromIso, toIso) {
  const p = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
  };
  const a = p(fromIso);
  const b = p(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86400000);
}

function buildStarterMaintenanceTasks(refDateStr = _isoToday()) {
  const ref = String(refDateStr || _isoToday()).slice(0, 10);
  const addDays = (days) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ref);
    const base = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : new Date();
    base.setUTCDate(base.getUTCDate() + Math.max(1, Number(days) || 30));
    return base.toISOString().slice(0, 10);
  };
  const offsets = [30, 60, 90, 120, 180, 365];
  return DEFAULT_MAINTENANCE_TASKS.map((t, idx) => ({
    ...t,
    lastDoneDate: "",
    nextDueDate: addDays(offsets[idx] || (idx + 1) * 30)
  }));
}

function loadStarterMaintenanceTasksUI() {
  saveMaintenanceTasksList(buildStarterMaintenanceTasks(), true);
  renderDashboardModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Starter Reminders Added", "Added 6 seasonal maintenance reminders with upcoming due dates.", { hideFileActions: true });
  }
}

function getMaintenanceTasksList() {
  const root = _dashRoot();
  if (Array.isArray(root.__maintenanceTasks)) return root.__maintenanceTasks;
  if (typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime()) {
    root.__maintenanceTasks = [];
    return root.__maintenanceTasks;
  }
  if (typeof isLocalPropertyCacheAllowed === "function" ? isLocalPropertyCacheAllowed() : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(MAINTENANCE_STORAGE_KEY) || "null") : null;
      if (Array.isArray(saved)) {
        root.__maintenanceTasks = saved;
        return saved;
      }
    } catch (e) {}
  }
  root.__maintenanceTasks = DEFAULT_MAINTENANCE_TASKS.map((t) => ({ ...t }));
  return root.__maintenanceTasks;
}

function saveMaintenanceTasksList(list, persistRemote = true) {
  const root = _dashRoot();
  const clean = Array.isArray(list) ? list.filter(Boolean) : [];
  root.__maintenanceTasks = clean;
  if (typeof isLocalPropertyCacheAllowed === "function" ? isLocalPropertyCacheAllowed() : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(MAINTENANCE_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistMaintenanceTasks === "function") {
    root.__persistMaintenanceTasks(clean);
  }
  return clean;
}

function computeMaintenanceStatus(task, refDateStr = _isoToday()) {
  const ref = String(refDateStr || _isoToday()).slice(0, 10);
  const interval = Math.max(1, Number((task && task.intervalMonths) || 12));
  const nextDueDate = (task && task.nextDueDate)
    ? String(task.nextDueDate).slice(0, 10)
    : _addMonthsIso((task && task.lastDoneDate) || ref, interval);
  const daysUntil = _daysBetweenIso(ref, nextDueDate);
  let status = "UPCOMING";
  if (daysUntil < 0) status = "OVERDUE";
  else if (daysUntil <= 30) status = "DUE_SOON";
  return { status, daysUntil, nextDueDate };
}

function addMaintenanceTask(input) {
  if (!input || !String(input.title || "").trim()) return null;
  const list = getMaintenanceTasksList().slice();
  const intervalMonths = Math.max(1, Number(input.intervalMonths || 12));
  const lastDoneDate = String(input.lastDoneDate || _isoToday()).slice(0, 10);
  const nextDueDate = String(input.nextDueDate || _addMonthsIso(lastDoneDate, intervalMonths)).slice(0, 10);
  const rec = {
    id: String(input.id || `MNT-${Date.now().toString(36).toUpperCase()}`),
    title: String(input.title).trim(),
    category: String(input.category || "General").trim(),
    intervalMonths,
    lastDoneDate,
    nextDueDate,
    seasonHint: String(input.seasonHint || `Every ${intervalMonths} mo`).trim(),
    notes: String(input.notes || "").trim()
  };
  const idx = list.findIndex((t) => t.id === rec.id);
  if (idx >= 0) list[idx] = { ...list[idx], ...rec };
  else list.push(rec);
  saveMaintenanceTasksList(list, true);
  return rec;
}

function completeMaintenanceTask(id, completedDateStr = _isoToday()) {
  const list = getMaintenanceTasksList().slice();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return null;
  const doneDate = String(completedDateStr || _isoToday()).slice(0, 10);
  const interval = Math.max(1, Number(list[idx].intervalMonths || 12));
  const nextDue = _addMonthsIso(doneDate, interval);
  const updated = { ...list[idx], lastDoneDate: doneDate, nextDueDate: nextDue };
  list[idx] = updated;
  saveMaintenanceTasksList(list, true);
  if (typeof addPropertyHistoryEvent === "function") {
    addPropertyHistoryEvent({
      eventDate: doneDate,
      eraType: "Maintenance Completed",
      structureId: "PARCEL",
      title: `Completed: ${updated.title}`,
      details: `${updated.category} · Next due ${nextDue}`
    });
  }
  return updated;
}

function deleteMaintenanceTask(id) {
  return saveMaintenanceTasksList(getMaintenanceTasksList().filter((t) => t.id !== id), true);
}

function computeHomeownerDashboardSummary(refDateStr = _isoToday()) {
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {};
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const rooms = typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [];
  const siteFeats = typeof getPropertySiteFeaturesList === "function" ? getPropertySiteFeaturesList() : [];
  const accounts = typeof getPropertyAccountsList === "function" ? getPropertyAccountsList() : [];
  const expenses = typeof getPropertyExpensesList === "function" ? getPropertyExpensesList() : [];

  const totalSqFt = structs.reduce((acc, s) => acc + Math.round(Number(s.widthFt || 0) * Number(s.lengthFt || 0)), 0);

  let annualUtilityEst = 0;
  let accountIncomeEst = 0;
  accounts.forEach((a) => {
    const mo = Number(a.monthlyEstUsd ?? a.monthlyCostEst ?? 0);
    if (!Number.isFinite(mo) || mo === 0) return;
    if (mo < 0 || /royalt|lease\s*income|credit/i.test(String(a.serviceType || a.utilityType || "") + " " + String(a.planOrRate || a.ratePlan || ""))) {
      accountIncomeEst += Math.abs(mo) * 12;
    } else {
      annualUtilityEst += mo * 12;
    }
  });
  const annualPropertyTaxEst = Number(prof.propertyTaxEst || 0) || 0;
  const annualRoyaltyIncomeEst = (Number(prof.royaltyMonthlyEst || 0) || 0) * 12 + accountIncomeEst;
  const netAnnualCarryEst = Number((annualUtilityEst + annualPropertyTaxEst - annualRoyaltyIncomeEst).toFixed(2));

  let capitalBasisTotalUsd = 0;
  let repairOpexTotalUsd = 0;
  expenses.forEach((e) => {
    const amt = Number(e.amountUsd || 0) || 0;
    if (String(e.basisType || "").toUpperCase() === "CAPITAL_BASIS") capitalBasisTotalUsd += amt;
    else repairOpexTotalUsd += amt;
  });

  const gaps = typeof collectPropertyGapCatalog === "function" ? collectPropertyGapCatalog() : [];
  const openGapsCount = gaps.filter((g) => g.status !== "verified").length;
  const verifiedGapsCount = gaps.filter((g) => g.status === "verified").length;

  const rawTasks = getMaintenanceTasksList();
  const tasks = rawTasks.map((t) => {
    const st = computeMaintenanceStatus(t, refDateStr);
    return { ...t, ...st };
  }).sort((a, b) => a.daysUntil - b.daysUntil);

  const overdueCount = tasks.filter((t) => t.status === "OVERDUE").length;
  const dueSoonCount = tasks.filter((t) => t.status === "DUE_SOON").length;
  const upcomingCount = tasks.length - overdueCount - dueSoonCount;

  let readyWorkPackages = [];
  let totalWps = 0;
  let remainingBudgetMid = 0;
  if (typeof getWbsPlanData === "function" && typeof getWbsState === "function" && typeof computeWbsPortfolioMetrics === "function") {
    const { plan } = getWbsPlanData();
    const wMetrics = computeWbsPortfolioMetrics(plan, getWbsState());
    totalWps = wMetrics.totalCount || 0;
    remainingBudgetMid = wMetrics.remainingMid || 0;
    const wRows = Array.isArray(wMetrics.rows) ? wMetrics.rows : Object.values(wMetrics.byCode || {});
    readyWorkPackages = wRows
      .filter((r) => r && r.readiness === "READY" && r.status !== "Done")
      .sort((a, b) => (a.wp?.execution_order_rank || 999) - (b.wp?.execution_order_rank || 999))
      .slice(0, 6);
  }

  return {
    profile: prof,
    structureCount: structs.length,
    totalSqFt,
    roomCount: rooms.length,
    siteFeatureCount: siteFeats.length,
    openGapsCount,
    verifiedGapsCount,
    annualUtilityEst: Number(annualUtilityEst.toFixed(2)),
    annualPropertyTaxEst: Number(annualPropertyTaxEst.toFixed(2)),
    annualRoyaltyIncomeEst: Number(annualRoyaltyIncomeEst.toFixed(2)),
    netAnnualCarryEst,
    capitalBasisTotalUsd: Number(capitalBasisTotalUsd.toFixed(2)),
    repairOpexTotalUsd: Number(repairOpexTotalUsd.toFixed(2)),
    totalLoggedExpensesUsd: Number((capitalBasisTotalUsd + repairOpexTotalUsd).toFixed(2)),
    expenseCount: expenses.length,
    maintenance: { overdueCount, dueSoonCount, upcomingCount, tasks },
    readyWorkPackages,
    totalWps,
    remainingBudgetMid
  };
}

function buildCpaCapitalBasisCsv() {
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {};
  const expenses = typeof getPropertyExpensesList === "function" ? getPropertyExpensesList() : [];
  const escCsv = (val) => {
    const s = String(val == null ? "" : val);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, "\"\"")}"` : s;
  };
  const sorted = expenses.slice().sort((a, b) => {
    const aCap = String(a.basisType || "").toUpperCase() === "CAPITAL_BASIS" ? 0 : 1;
    const bCap = String(b.basisType || "").toUpperCase() === "CAPITAL_BASIS" ? 0 : 1;
    if (aCap !== bCap) return aCap - bCap;
    return String(a.date || "").localeCompare(String(b.date || ""));
  });

  let capTotal = 0;
  let repTotal = 0;
  const lines = [
    ["Date", "Tax_Basis_Class", "Category", "Vendor", "Structure_ID", "Project_Code", "Description", "Amount_USD", "Property_Code", "Property_Name"].join(",")
  ];
  sorted.forEach((e) => {
    const basis = String(e.basisType || "").toUpperCase() === "CAPITAL_BASIS" ? "CAPITAL_BASIS" : "REPAIR_OPEX";
    const amt = Number(e.amountUsd || 0) || 0;
    if (basis === "CAPITAL_BASIS") capTotal += amt;
    else repTotal += amt;
    lines.push([
      e.date || "",
      basis,
      e.category || "",
      e.vendor || "",
      e.structureId || "",
      e.projectCode || "",
      e.description || "",
      amt.toFixed(2),
      prof.code || "",
      prof.name || ""
    ].map(escCsv).join(","));
  });

  lines.push(["SUMMARY", "CAPITAL_BASIS_TOTAL", "IRS Basis Adjustment", "", "", "", "Total Capitalized Improvements", capTotal.toFixed(2), prof.code || "", prof.name || ""].map(escCsv).join(","));
  lines.push(["SUMMARY", "REPAIR_OPEX_TOTAL", "Operating & Maintenance", "", "", "", "Total Repairs & Maintenance", repTotal.toFixed(2), prof.code || "", prof.name || ""].map(escCsv).join(","));
  return lines.join("\r\n");
}

function exportCpaCapitalBasisCsv() {
  const csv = buildCpaCapitalBasisCsv();
  const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "Parcel";
  const today = _isoToday();
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${slug}_CPA_Capital_Basis_${today}.csv`, csv, "Portfolio");
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast("CPA Basis Exported", `Saved ${slug}_CPA_Capital_Basis_${today}.csv`, { hideFileActions: true });
  }
  return csv;
}

function openDashboardModal() {
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("home");
    return;
  }
  const modal = document.getElementById("dashboard-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderDashboardModal();
}

function closeDashboardModal() {
  if (typeof setActiveWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "home") {
    setActiveWorkspace("3d");
    return;
  }
  const modal = document.getElementById("dashboard-modal");
  if (modal) modal.style.display = "none";
}

function completeMaintenanceTaskUI(id) {
  completeMaintenanceTask(id, _isoToday());
  renderDashboardModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Maintenance Logged", "Next due date rolled forward and added to Timeline.", { hideFileActions: true });
  }
}

function deleteMaintenanceTaskUI(id) {
  const prev = getMaintenanceTasksList().find(t => t && t.id === id);
  deleteMaintenanceTask(id);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.title || "Maintenance Task",
      undo: () => {
        const list = getMaintenanceTasksList().slice();
        if (!list.some(t => t && t.id === snap.id)) list.push(snap);
        saveMaintenanceTasksList(list, true);
        renderDashboardModal();
      },
      redo: () => {
        deleteMaintenanceTask(snap.id);
        renderDashboardModal();
      }
    });
  }
  renderDashboardModal();
}

let _dashMaintFormOpen = false;
function toggleDashMaintForm(force) {
  _dashMaintFormOpen = typeof force === "boolean" ? force : !_dashMaintFormOpen;
  renderDashboardModal();
  if (_dashMaintFormOpen) {
    const inp = document.querySelector("#dashboard-body .dash-mnt-title");
    if (inp && typeof inp.focus === "function") inp.focus();
  }
}

function addMaintenanceTaskUI() {
  const body = document.getElementById("dashboard-body");
  if (!body) return;
  const g = (cls) => String(body.querySelector(`.${cls}`)?.value || "").trim();
  const title = g("dash-mnt-title");
  if (!title) return;
  addMaintenanceTask({
    title,
    category: g("dash-mnt-cat") || "General",
    intervalMonths: parseInt(g("dash-mnt-int") || "12", 10) || 12,
    nextDueDate: g("dash-mnt-due") || "",
    seasonHint: g("dash-mnt-cat") || "Recurring",
    notes: g("dash-mnt-notes")
  });
  renderDashboardModal();
}

let _homeSampleCalloutDismissed = false;

function dismissHomeSampleCalloutUI() {
  _homeSampleCalloutDismissed = true;
  renderDashboardModal();
}

function openDashMaintDetailsUI() {
  if (typeof document === "undefined") return;
  const det = document.querySelector("#dashboard-body .dash-mnt-form");
  if (det) {
    det.open = true;
    if (typeof det.scrollIntoView === "function") det.scrollIntoView({ block: "nearest" });
    const inp = det.querySelector(".dash-mnt-title");
    if (inp && typeof inp.focus === "function") inp.focus();
  }
}

function renderDashboardModal() {
  const body = document.getElementById("dashboard-body");
  const badge = document.getElementById("dash-prop-badge");
  if (!body) return;
  const s = computeHomeownerDashboardSummary();
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (badge) {
    const dispPropName = typeof getDisplayPropertyName === "function" ? getDisplayPropertyName(s.profile) : (s.profile.name || "My Property");
    badge.textContent = `${dispPropName} · ${s.structureCount} ${s.structureCount === 1 ? "building" : "buildings"} · ${s.totalSqFt.toLocaleString()} sq ft`;
  }

  const fmtUsd = (n) => {
    const num = Number(n || 0);
    return `${num < 0 ? "-" : ""}\$${Math.abs(Math.round(num)).toLocaleString()}`;
  };
  const mAlerts = s.maintenance.overdueCount + s.maintenance.dueSoonCount;

  const icoCheck = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const icoTrash = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
  const ico3dJump = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>`;
  const icoPlan3d = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
  const icoDownload = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const icoPlus = `<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;

  const isDesk = typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime();
  const isUnconfiguredSample = !isDesk && (!_homeSampleCalloutDismissed) && (!s.profile.name || s.profile.name === "New Property" || s.profile.name === "Sample Homestead");
  const sampleCalloutHtml = isUnconfiguredSample
    ? `<div class="pc-set-callout" role="status" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding:10px 14px;">
        <span style="font-size:var(--pc-fs-sm); color:var(--foreground);"><strong>Viewing sample property</strong> — Set up your own parcel or load a saved property file (.json) anytime.</span>
        <div style="display:inline-flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" onclick="if(typeof openStartupFeatureTour==='function') openStartupFeatureTour(0, { manual: true });">Feature overview</button>
          <button type="button" class="btn-secondary" onclick="if(typeof openOnboardingWizard==='function') openOnboardingWizard(0);">Set up my property</button>
          <button type="button" class="pc-btn-ghost" onclick="dismissHomeSampleCalloutUI()">Dismiss</button>
        </div>
      </div>`
    : (typeof renderHomeWhatsNewCalloutHtml === "function" ? renderHomeWhatsNewCalloutHtml() : "");

  // Spatial Building Footprint Strip — proportional mini architectural plan silhouettes
  const structs = typeof getPropertyStructuresList === "function" ? (getPropertyStructuresList() || []) : [];
  const maxSpan = Math.max(48, ...structs.map((st) => Math.max(Number(st.widthFt || 24), Number(st.lengthFt || st.depthFt || 24))));
  const bldgCardsHtml = structs.map((st) => {
    const wFt = Math.max(8, Math.round(Number(st.widthFt || 24)));
    const dFt = Math.max(8, Math.round(Number(st.lengthFt || st.depthFt || 24)));
    const sqft = Math.round(wFt * dFt * Math.max(1, Number(st.floors || 1)));
    const pw = Math.max(16, Math.min(48, Math.round((wFt / maxSpan) * 46)));
    const ph = Math.max(14, Math.min(38, Math.round((dFt / maxSpan) * 38)));
    const rx = Math.round((60 - pw) / 2);
    const ry = Math.round((50 - ph) / 2);
    const ridgeLine = pw >= ph
      ? `<line x1="${rx + 2}" y1="${Math.round(ry + ph / 2)}" x2="${rx + pw - 2}" y2="${Math.round(ry + ph / 2)}" stroke="currentColor" stroke-width="1" stroke-dasharray="2.5 2" opacity="0.5"/>`
      : `<line x1="${Math.round(rx + pw / 2)}" y1="${ry + 2}" x2="${Math.round(rx + pw / 2)}" y2="${ry + ph - 2}" stroke="currentColor" stroke-width="1" stroke-dasharray="2.5 2" opacity="0.5"/>`;
    const planSvg = `<svg width="60" height="50" viewBox="0 0 60 50" aria-hidden="true">
      <rect x="${rx}" y="${ry}" width="${pw}" height="${ph}" rx="1.5" fill="var(--primary-soft)" stroke="currentColor" stroke-width="1.5"/>
      ${ridgeLine}
    </svg>`;
    return `
      <button type="button" class="pc-bldg-card" onclick="if(typeof focusItemIn3DWorkspace==='function') focusItemIn3DWorkspace('${_dashEsc(st.id)}'); else if(typeof setActiveWorkspace==='function') setActiveWorkspace('3d');" aria-label="Show in 3D: ${_dashEsc(st.name || st.id)}">
        <div class="pc-bldg-plan">${planSvg}</div>
        <div class="pc-bldg-info">
          <span class="pc-bldg-name">${_dashEsc(st.name || st.id)}</span>
          <span class="pc-bldg-dims">${wFt}' × ${dFt}' · ${sqft.toLocaleString()} sq ft</span>
        </div>
        <span class="pc-bldg-jump" title="Show in 3D"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7"/><polyline points="8 7 17 7 17 16"/></svg></span>
      </button>`;
  }).join("");

  const addBldgCardHtml = `
    <button type="button" class="pc-bldg-card pc-bldg-card-add" aria-label="Add building" onclick="if(typeof openPropertyHubModal==='function'){ openPropertyHubModal('site'); if(typeof setPropertyBuildingView==='function') setPropertyBuildingView('form'); }">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      <span>Add building</span>
    </button>`;

  const taskRows = s.maintenance.tasks.length
    ? s.maintenance.tasks.map((t) => {
    const tone = t.status === "OVERDUE" ? "danger" : (t.status === "DUE_SOON" ? "waiting" : "neutral");
    const nDays = Math.abs(Number(t.daysUntil) || 0);
    const statusTxt = t.status === "OVERDUE"
      ? `Overdue by ${nDays} ${nDays === 1 ? "day" : "days"}`
      : (t.status === "DUE_SOON" ? `Due in ${nDays} ${nDays === 1 ? "day" : "days"}` : `Due ${t.nextDueDate}`);
    return `
      <div class="pc-task-row">
        <button type="button" class="pc-task-check" data-tone="${tone}" onclick="completeMaintenanceTaskUI('${_dashEsc(t.id)}')" data-tip="Complete task" aria-label="Complete reminder: ${_dashEsc(t.title)}">${icoCheck}</button>
        <div style="min-width:0; flex:1; display:flex; flex-direction:column; gap:3px;">
          <div style="display:flex; align-items:baseline; justify-content:space-between; gap:8px 12px; flex-wrap:wrap;">
            <strong style="font-size:0.933rem; font-weight:600; color:var(--foreground);">${_dashEsc(t.title)}</strong>
            <span class="pc-state" data-tone="${tone}" style="flex-shrink:0;">${_dashEsc(statusTxt)}</span>
          </div>
          <div class="equip-meta">${_dashEsc(t.category)} · Every ${t.intervalMonths} ${Number(t.intervalMonths) === 1 ? "month" : "months"} · Last done ${_dashEsc(t.lastDoneDate || "never")}</div>
          ${t.notes ? `<div class="equip-meta">${_dashEsc(t.notes)}</div>` : ""}
        </div>
        <div class="pc-row-quiet-actions">
          <button type="button" class="pc-icon-btn pc-icon-btn-danger" onclick="deleteMaintenanceTaskUI('${_dashEsc(t.id)}')" data-tip="Delete reminder" aria-label="Delete reminder: ${_dashEsc(t.title)}">${icoTrash}</button>
        </div>
      </div>`;
  }).join("")
    : `<div style="padding:28px 20px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:10px;">
        <div class="equip-meta">No reminders scheduled yet.</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
          <button type="button" class="btn-secondary" onclick="loadStarterMaintenanceTasksUI()">Load starter reminders</button>
          <button type="button" class="btn-secondary" onclick="openDashMaintDetailsUI()">Add reminder</button>
        </div>
      </div>`;

  const readyRows = s.readyWorkPackages.length
    ? s.readyWorkPackages.map((r) => `
      <div class="pc-list-row">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; width:100%;">
          <div style="min-width:0; flex:1;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              ${!isSimple ? `<span class="gap-chip">${_dashEsc(r.wp.project_code)}</span>` : ""}
              <button type="button" class="pc-link-btn" style="font-size:0.9rem; font-weight:600; color:var(--foreground); text-decoration:none; text-align:left;" onclick="if(typeof openWbsProjectFromHomeUI==='function') openWbsProjectFromHomeUI('${_dashEsc(r.wp.project_code)}'); else if(typeof openWbsPortfolioModal==='function') openWbsPortfolioModal();">${_dashEsc(r.wp.project_title)}</button>
            </div>
            <div class="equip-meta" style="font-variant-numeric:tabular-nums;">${fmtUsd(r.mid)} · ${r.diyHrs || 0} DIY hrs${r.wp.building_name ? ` · ${_dashEsc(r.wp.building_name)}` : ""}</div>
          </div>
          <div style="display:flex; align-items:center; gap:2px; flex-shrink:0;">
            <button type="button" class="pc-icon-btn" onclick="if(typeof flyToWbsTarget==='function') flyToWbsTarget('${_dashEsc(r.wp.project_code)}');" data-tip="Show in 3D" aria-label="Show in 3D: ${_dashEsc(r.wp.project_title)}">${ico3dJump}</button>
            <button type="button" class="pc-icon-btn" onclick="if(typeof launch3DScenarioFromWp==='function') launch3DScenarioFromWp('${_dashEsc(r.wp.project_code)}');" data-tip="Plan in 3D" aria-label="Plan in 3D: ${_dashEsc(r.wp.project_title)}">${icoPlan3d}</button>
          </div>
        </div>
      </div>`).join("")
    : `<div style="padding:18px 16px;" class="equip-meta">No projects unlocked yet. Complete prerequisite steps in Projects to unlock the next stage.</div>`;

  const onbProg = typeof computeOnboardingProgress === "function" ? computeOnboardingProgress() : null;
  const setupIncomplete = Boolean(onbProg && onbProg.doneCount < onbProg.totalCount);

  if (typeof setWorkspaceBreadcrumb === "function") {
    setWorkspaceBreadcrumb([{ label: "Home" }]);
  }

  const qaIco = (d) => `<svg class="pc-ico" viewBox="0 0 24 24">${d}</svg>`;
  const maintSubText = s.maintenance.overdueCount > 0
    ? `${s.maintenance.overdueCount} overdue · ${s.maintenance.tasks.length} scheduled`
    : `${s.maintenance.tasks.length} scheduled reminders`;

  const hasFinancialData = Boolean(
    s.annualUtilityEst || s.annualPropertyTaxEst || s.annualRoyaltyIncomeEst ||
    s.capitalBasisTotalUsd || s.repairOpexTotalUsd || s.expenseCount
  );
  const costBodyHtml = hasFinancialData
    ? `<div>
        <div class="pc-ledger-row"><span style="color:var(--muted-foreground);">Yearly utilities</span><span>${fmtUsd(s.annualUtilityEst)}</span></div>
        <div class="pc-ledger-row"><span style="color:var(--muted-foreground);">Yearly property tax</span><span>${fmtUsd(s.annualPropertyTaxEst)}</span></div>
        <div class="pc-ledger-row"><span style="color:var(--muted-foreground);">Rental and other income</span><span>${s.annualRoyaltyIncomeEst > 0 ? `-${fmtUsd(s.annualRoyaltyIncomeEst)}` : fmtUsd(0)}</span></div>
        <div class="pc-ledger-row is-total"><span>Yearly running cost</span><span>${fmtUsd(s.netAnnualCarryEst)}</span></div>
        <div class="pc-ledger-row"><span style="color:var(--muted-foreground);">Home improvements (tax basis)</span><span>${fmtUsd(s.capitalBasisTotalUsd)}</span></div>
        <div class="pc-ledger-row"><span style="color:var(--muted-foreground);">Repairs and maintenance</span><span>${fmtUsd(s.repairOpexTotalUsd)}</span></div>
      </div>`
    : `<div style="padding:14px 16px; display:flex; flex-direction:column; gap:10px;">
        <div class="equip-meta">No utility bills, property taxes, or improvement receipts logged yet.</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" onclick="if(typeof setActiveWorkspace==='function'){ setActiveWorkspace('utilities'); if(typeof setUtilitiesTab==='function') setUtilitiesTab('accounts'); }">Log utility bill</button>
          <button type="button" class="btn-secondary" onclick="if(typeof openIntakeInboxModal==='function') openIntakeInboxModal('receipt');">Add receipt</button>
        </div>
      </div>`;

  const fourthMetricCell = setupIncomplete
    ? `<div class="pc-metric-cell">
        <div class="pc-metric-lbl" style="display:flex; justify-content:space-between; align-items:center;">
          <span>Property setup</span>
          <button type="button" class="pc-link-btn" style="font-size:12px;" onclick="if(typeof openOnboardingWizard==='function') openOnboardingWizard(0);">Continue &rarr;</button>
        </div>
        <div class="pc-metric-val">${onbProg.doneCount} <span style="font-size:0.9rem; font-weight:500; color:var(--muted-foreground);">of ${onbProg.totalCount}</span></div>
        <div class="pc-meter" style="margin-top:4px;"><span style="width:${onbProg.pct}%;"></span></div>
      </div>`
    : `<div class="pc-metric-cell">
        <div class="pc-metric-lbl">Tracked improvements</div>
        <div class="pc-metric-val">${fmtUsd(s.capitalBasisTotalUsd)}</div>
        <div class="pc-metric-sub">${s.expenseCount} receipts · ${fmtUsd(s.repairOpexTotalUsd)} repairs</div>
      </div>`;

  body.innerHTML = `
    <div class="pc-container">
      ${sampleCalloutHtml}
      <div class="pc-bldg-strip">
        ${bldgCardsHtml}
        ${addBldgCardHtml}
      </div>

      <div class="pc-metric-strip">
        <div class="pc-metric-cell">
          <div class="pc-metric-lbl">Parcel &amp; floor area</div>
          <div class="pc-metric-val">${Number(s.profile.acreage || 0).toFixed(2)} <span style="font-size:0.9rem; font-weight:500; color:var(--muted-foreground);">ac</span></div>
          <div class="pc-metric-sub">${s.totalSqFt.toLocaleString()} sq ft across ${s.structureCount} ${s.structureCount === 1 ? "building" : "buildings"}</div>
        </div>
        <div class="pc-metric-cell">
          <div class="pc-metric-lbl">Projects ready</div>
          <div class="pc-metric-val">${s.readyWorkPackages.length} <span style="font-size:0.9rem; font-weight:500; color:var(--muted-foreground);">of ${s.totalWps}</span></div>
          <div class="pc-metric-sub">Ready to start</div>
        </div>
        <div class="pc-metric-cell">
          <div class="pc-metric-lbl">Maintenance due</div>
          <div class="pc-metric-val">${mAlerts}</div>
          <div class="pc-metric-sub">${maintSubText}</div>
        </div>
        ${fourthMetricCell}
      </div>

      <div style="display:grid; grid-template-columns:minmax(0, 1.45fr) minmax(300px, 1fr); gap:20px; align-items:start;">
        <div class="pc-sheet">
          <div class="pc-sheet-hdr">
            <span class="pc-sheet-title">Maintenance reminders <span class="pc-sheet-count">${s.maintenance.tasks.length}</span></span>
            <div style="display:inline-flex; align-items:center; gap:6px;">
              <button type="button" class="pc-btn-ghost" onclick="if(typeof exportPropertyCalendarIcsUI==='function') exportPropertyCalendarIcsUI()" data-tip="Open reminders and winterization deadlines in Google, Apple, or Outlook Calendar">Calendar (.ics)</button>
              <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="openDashMaintDetailsUI()" data-tip="Add reminder" aria-label="Add reminder">${icoPlus}</button>
            </div>
          </div>
          <div>${taskRows}</div>
          <div class="equip-meta" style="padding:8px 14px; border-top:1px solid var(--border-subtle);">Tip: Export Calendar (.ics) to add recurring maintenance, fall water-line winterization, and project milestones to Google, Apple, or Outlook Calendar.</div>
          <details class="pc-form-card dash-mnt-form">
            <summary class="pc-form-summary"><span>Add a reminder</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
            <div class="pc-form-body">
              <div class="pc-form-grid">
                <label class="pc-field" style="grid-column:span 2;">Task name *<input type="text" class="build-input dash-mnt-title" placeholder="e.g., Chimney sweep or furnace filter" /></label>
                <label class="pc-field">Category<input type="text" class="build-input dash-mnt-cat" value="Mechanical" placeholder="Category" /></label>
                <label class="pc-field">Repeat every (months)<input type="number" min="1" class="build-input dash-mnt-int" value="12" title="Interval in months" /></label>
                <label class="pc-field">Next due date<input type="text" class="build-input dash-mnt-due" placeholder="YYYY-MM-DD" /></label>
                <label class="pc-field">Notes<input type="text" class="build-input dash-mnt-notes" placeholder="Filter size, phone #, etc." /></label>
              </div>
              <div class="pc-form-actions">
                <button type="button" class="btn-primary" onclick="addMaintenanceTaskUI()">Save reminder</button>
              </div>
            </div>
          </details>
        </div>

        <div style="display:flex; flex-direction:column; gap:16px;">
          <div class="pc-sheet">
            <div class="pc-sheet-hdr">
              <span class="pc-sheet-title">Ready to start <span class="pc-sheet-count">${s.readyWorkPackages.length}</span></span>
              <button type="button" class="pc-link-btn" style="font-size:12.5px;" onclick="if(typeof openWbsPortfolioModal==='function') openWbsPortfolioModal();">All projects &rarr;</button>
            </div>
            <div>${readyRows}</div>
          </div>

          <div class="pc-sheet">
            <div class="pc-sheet-hdr">
              <span class="pc-sheet-title">Yearly costs and tax summary</span>
              <button type="button" class="pc-icon-btn" onclick="exportCpaCapitalBasisCsv()" data-tip="Export tax CSV" aria-label="Export tax CSV">${icoDownload}</button>
            </div>
            ${costBodyHtml}
          </div>

          <div class="pc-sheet">
            <div class="pc-sheet-hdr">
              <span class="pc-sheet-title">Studio shortcuts</span>
            </div>
            <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:2px; padding:6px;">
              <button type="button" class="pc-action-item" onclick="if(typeof setActiveWorkspace==='function') setActiveWorkspace('3d');">${qaIco('<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>')}<span>Explore in 3D</span></button>
              <button type="button" class="pc-action-item" onclick="if(typeof openFloorplanSketcherModal==='function') openFloorplanSketcherModal();">${qaIco('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h18M10 10v11"/>')}<span>Room sketch</span></button>
              <button type="button" class="pc-action-item" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('driveway')">${qaIco('<path d="M4 19L10 5M20 19L14 5M12 7v2M12 12v2M12 17v2"/>')}<span>Draw driveway</span></button>
              <button type="button" class="pc-action-item" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('fence')">${qaIco('<path d="M4 6v14M12 6v14M20 6v14M4 10h16M4 15h16"/>')}<span>Draw fence</span></button>
              <button type="button" class="pc-action-item" onclick="if(typeof setActiveWorkspace==='function'){ setActiveWorkspace('utilities'); if(typeof setUtilitiesTab==='function') setUtilitiesTab('panels'); }">${qaIco('<rect x="5" y="3" width="14" height="18" rx="2"/><line x1="12" y1="7" x2="12" y2="17"/><line x1="8" y1="9" x2="10" y2="9"/><line x1="14" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/>')}<span>Breaker panels</span></button>
              <button type="button" class="pc-action-item" onclick="if(typeof setActiveWorkspace==='function'){ setActiveWorkspace('library'); if(typeof setFieldDocsTab==='function') setFieldDocsTab('binder'); }">${qaIco('<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>')}<span>Property report</span></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function setQuickViewPresetUI(mode) {
  const clean = ["exterior", "inside", "underground"].includes(mode) ? mode : "exterior";
  ["exterior", "inside", "underground"].forEach((k) => {
    if (typeof document !== "undefined") {
      document.getElementById(`qcut-${k}`)?.setAttribute("data-active", clean === k ? "true" : "false");
    }
  });
  if (typeof state !== "undefined" && state) {
    if (clean === "exterior") {
      state.barnMode = "solid";
      if (state.layers) {
        state.layers.xrayGround = false;
        state.layers.mepXray = false;
      }
      if (typeof setArchLevel === "function") setArchLevel("FULL", true);
    } else if (clean === "inside") {
      state.barnMode = "xray";
      if (state.layers) {
        state.layers.xrayGround = false;
      }
      if (typeof setArchLevel === "function") setArchLevel("L1", true);
    } else {
      state.barnMode = "xray";
      if (state.layers) {
        state.layers.xrayGround = true;
        state.layers.mepXray = true;
      }
      if (typeof setArchLevel === "function") setArchLevel("FULL", true);
    }
  }
  if (typeof sceneDirty !== "undefined") sceneDirty = true;
  if (typeof shadowDirty !== "undefined") shadowDirty = true;
  if (typeof requestRender === "function") requestRender();
  return clean;
}

if (typeof window !== "undefined") {
  window.__pcDashboardApi = {
    DEFAULT_MAINTENANCE_TASKS,
    buildStarterMaintenanceTasks,
    loadStarterMaintenanceTasksUI,
    getMaintenanceTasksList,
    saveMaintenanceTasksList,
    addMaintenanceTask,
    completeMaintenanceTask,
    deleteMaintenanceTask,
    computeMaintenanceStatus,
    computeHomeownerDashboardSummary,
    buildCpaCapitalBasisCsv,
    exportCpaCapitalBasisCsv,
    openDashboardModal,
    closeDashboardModal,
    renderDashboardModal,
    dismissHomeSampleCalloutUI,
    openDashMaintDetailsUI,
    setQuickViewPresetUI
  };
}
