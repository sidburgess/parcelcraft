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
  try {
    const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(MAINTENANCE_STORAGE_KEY) || "null") : null;
    if (Array.isArray(saved)) {
      root.__maintenanceTasks = saved;
      return saved;
    }
  } catch (e) {}
  root.__maintenanceTasks = DEFAULT_MAINTENANCE_TASKS.map((t) => ({ ...t }));
  return root.__maintenanceTasks;
}

function saveMaintenanceTasksList(list, persistRemote = true) {
  const root = _dashRoot();
  const clean = Array.isArray(list) ? list.filter(Boolean) : [];
  root.__maintenanceTasks = clean;
  if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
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
    showDesktopToast("Maintenance Logged ✓", "Next due date rolled forward and added to Timeline.", { hideFileActions: true });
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

function renderDashboardModal() {
  const body = document.getElementById("dashboard-body");
  const badge = document.getElementById("dash-prop-badge");
  if (!body) return;
  const s = computeHomeownerDashboardSummary();
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (badge) {
    badge.textContent = `${s.profile.name || "My Property"} (${s.structureCount} ${s.structureCount === 1 ? "Building" : "Buildings"} · ${s.totalSqFt.toLocaleString()} sq ft)`;
  }

  const fmtUsd = (n) => {
    const num = Number(n || 0);
    return `${num < 0 ? "-" : ""}\$${Math.abs(Math.round(num)).toLocaleString()}`;
  };
  const mAlerts = s.maintenance.overdueCount + s.maintenance.dueSoonCount;

  const taskRows = s.maintenance.tasks.length
    ? s.maintenance.tasks.map((t) => {
    const badgeCls = t.status === "OVERDUE" ? "SAFETY" : (t.status === "DUE_SOON" ? "MAINTENANCE" : "ACTIVE");
    const statusTxt = t.status === "OVERDUE"
      ? `OVERDUE (${Math.abs(t.daysUntil)}d)`
      : (t.status === "DUE_SOON" ? `DUE IN ${t.daysUntil}d` : `Due ${t.nextDueDate}`);
    return `
      <div class="equip-row" style="padding:12px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="equip-badge ${badgeCls}">${_dashEsc(statusTxt)}</span>
            <strong style="font-size:0.967rem;">${_dashEsc(t.title)}</strong>
            <span class="gap-chip">${_dashEsc(t.category)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button type="button" class="ot-chip" onclick="completeMaintenanceTaskUI('${_dashEsc(t.id)}')">&#10003; Mark Done</button>
            <button type="button" class="ot-chip" onclick="deleteMaintenanceTaskUI('${_dashEsc(t.id)}')" title="Delete reminder" aria-label="Delete reminder">&times;</button>
          </div>
        </div>
        <div class="equip-meta">Last done: ${_dashEsc(t.lastDoneDate || "—")} · Every ${t.intervalMonths} mo (${_dashEsc(t.seasonHint)})${t.notes ? ` · ${_dashEsc(t.notes)}` : ""}</div>
      </div>`;
  }).join("")
    : `<div class="pc-empty-state">
        <div>No maintenance reminders scheduled yet. Add a reminder below, or load a starter seasonal checklist.</div>
        <div><button type="button" class="btn-secondary" onclick="loadStarterMaintenanceTasksUI()">+ Load Starter Reminders</button></div>
      </div>`;

  const readyRows = s.readyWorkPackages.length
    ? s.readyWorkPackages.map((r) => `
      <div class="equip-row" style="padding:12px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div style="min-width:0; flex:1;">
            ${!isSimple ? `<span class="gap-chip">${_dashEsc(r.wp.project_code)}</span> ` : ""}
            <strong style="font-size:0.967rem;">${_dashEsc(r.wp.project_title)}</strong>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="gap-chip" style="font-variant-numeric:tabular-nums;">${fmtUsd(r.mid)} · ${r.diyHrs || 0}h DIY</span>
            <button class="ot-chip" onclick="if(typeof flyToWbsTarget==='function') flyToWbsTarget('${_dashEsc(r.wp.project_code)}');">Show in 3D</button>
            <button class="ot-chip" onclick="if(typeof launch3DScenarioFromWp==='function') launch3DScenarioFromWp('${_dashEsc(r.wp.project_code)}');">Plan in 3D</button>
          </div>
        </div>
        <div class="equip-meta">${_dashEsc(r.wp.building_name || "")} · ${_dashEsc(r.wp.season_window || "")}</div>
      </div>`).join("")
    : `<div class="pc-empty-state"><div>No ready projects queued right now. Open Projects to add or update steps.</div></div>`;

  const onbProg = typeof computeOnboardingProgress === "function" ? computeOnboardingProgress() : null;
  const setupBannerHtml = (onbProg && onbProg.doneCount < onbProg.totalCount) ? `
    <div class="equip-row pc-card-accent-blue" style="gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <strong style="font-size:1rem;">Getting Started (${onbProg.doneCount} of ${onbProg.totalCount} steps done)</strong>
          <span class="equip-meta">${onbProg.pct}% complete</span>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          ${onbProg.items.filter((it) => !it.done).slice(0, 3).map((it) => `<button class="ot-chip" onclick="runChecklistAction('${_dashEsc(it.actionKey)}')">${_dashEsc(it.label)} &rarr;</button>`).join("")}
          <button class="btn-secondary" onclick="if(typeof openOnboardingWizard==='function') openOnboardingWizard(0);">Run Setup Wizard</button>
        </div>
      </div>
      <div style="height:6px; border-radius:999px; background:var(--surface-subtle, var(--card)); overflow:hidden;">
        <div style="height:100%; width:${onbProg.pct}%; background:var(--accent-green);"></div>
      </div>
    </div>` : "";

  if (typeof setWorkspaceBreadcrumb === "function") {
    setWorkspaceBreadcrumb([{ label: "Home" }]);
  }

  body.innerHTML = `
    <div class="pc-container">
      ${setupBannerHtml}
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:12px;">
        <div class="insp-card">
          <div class="equip-meta">Buildings &amp; Size</div>
          <div class="pc-kpi-val">${s.structureCount} ${s.structureCount === 1 ? "Building" : "Buildings"}</div>
          <div class="equip-meta">${s.totalSqFt.toLocaleString()} sq ft · ${s.roomCount} rooms · ${s.siteFeatureCount} yard features</div>
        </div>
        <div class="insp-card">
          <div class="equip-meta">Yearly Running Cost</div>
          <div class="pc-kpi-val" style="color:${s.netAnnualCarryEst > 0 ? "var(--accent-amber)" : "var(--accent-green)"};">${fmtUsd(s.netAnnualCarryEst)}/yr</div>
          <div class="equip-meta">Utilities + Taxes &minus; Income</div>
        </div>
        <div class="insp-card">
          <div class="equip-meta">Tracked Improvements</div>
          <div class="pc-kpi-val" style="color:var(--accent-sky);">${fmtUsd(s.capitalBasisTotalUsd)}</div>
          <div class="equip-meta">${s.expenseCount} receipts · ${fmtUsd(s.repairOpexTotalUsd)} repairs</div>
        </div>
        <div class="insp-card ${mAlerts > 0 ? "pc-card-accent-amber" : ""}">
          <div class="equip-meta">Maintenance Due</div>
          <div class="pc-kpi-val" style="color:${s.maintenance.overdueCount > 0 ? "var(--accent-red)" : (s.maintenance.dueSoonCount > 0 ? "var(--accent-amber)" : "var(--accent-green)")};">${mAlerts} Due / Overdue</div>
          <div class="equip-meta">${s.maintenance.tasks.length} scheduled reminders</div>
        </div>
        <div class="insp-card">
          <div class="equip-meta">Projects Ready</div>
          <div class="pc-kpi-val">${s.readyWorkPackages.length} of ${s.totalWps}</div>
          <div class="equip-meta">Ready to start</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:minmax(0, 1.35fr) minmax(300px, 1fr); gap:16px; align-items:start;">
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="equip-row">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="font-size:1.05rem;">Maintenance &amp; Seasonal Reminders (${s.maintenance.tasks.length})</strong>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px; margin-top:4px;">${taskRows}</div>
          </div>
          <details class="pc-form-card dash-mnt-form">
            <summary class="pc-form-summary"><span>+ Add Maintenance Reminder</span><span class="ws-sub">Click to open form</span></summary>
            <div class="pc-form-body">
              <div class="pc-form-grid">
                <label class="pc-field" style="grid-column:span 2;">Task Name *<input type="text" class="build-input dash-mnt-title" placeholder="e.g., Chimney Sweep or Furnace Filter *" /></label>
                <label class="pc-field">Category<input type="text" class="build-input dash-mnt-cat" value="Mechanical" placeholder="Category" /></label>
                <label class="pc-field">Repeat Every (Months)<input type="number" min="1" class="build-input dash-mnt-int" value="12" title="Interval in months" /></label>
                <label class="pc-field">Next Due Date<input type="text" class="build-input dash-mnt-due" placeholder="YYYY-MM-DD" /></label>
                <label class="pc-field">Notes<input type="text" class="build-input dash-mnt-notes" placeholder="Filter size, phone #, etc." /></label>
              </div>
              <div class="pc-form-actions">
                <button class="btn-primary" onclick="addMaintenanceTaskUI()">+ Save Reminder</button>
              </div>
            </div>
          </details>
        </div>

        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="equip-row">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="font-size:1.05rem;">Yearly Costs &amp; Tax Summary</strong>
              <button class="btn-secondary" onclick="exportCpaCapitalBasisCsv()">Export Tax CSV</button>
            </div>
            <div style="display:grid; grid-template-columns:1fr auto; gap:8px 14px; font-size:0.933rem; margin-top:6px; font-variant-numeric:tabular-nums;">
              <span style="color:var(--muted-foreground);">Yearly Utilities</span><strong>${fmtUsd(s.annualUtilityEst)}</strong>
              <span style="color:var(--muted-foreground);">Yearly Property Tax</span><strong>${fmtUsd(s.annualPropertyTaxEst)}</strong>
              <span style="color:var(--muted-foreground);">Lease / Other Income</span><strong style="color:var(--accent-green);">-${fmtUsd(s.annualRoyaltyIncomeEst)}</strong>
              <span style="border-top:1px solid var(--border-subtle, var(--border)); padding-top:8px;"><strong>Estimated Net Yearly Cost</strong></span><strong style="border-top:1px solid var(--border-subtle, var(--border)); padding-top:8px;">${fmtUsd(s.netAnnualCarryEst)}</strong>
              <span style="color:var(--muted-foreground);">Home Improvements (Tax Basis)</span><strong style="color:var(--accent-sky);">${fmtUsd(s.capitalBasisTotalUsd)}</strong>
              <span style="color:var(--muted-foreground);">Repairs &amp; Maintenance</span><strong>${fmtUsd(s.repairOpexTotalUsd)}</strong>
            </div>
          </div>

          <div class="equip-row">
            <strong style="font-size:1.05rem; margin-bottom:2px;">Quick Actions</strong>
            <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px;">
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('driveway')">Draw Driveway</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('fence')">Draw Fence</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('water')">Draw Water Line</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="closeDashboardModal(); if(typeof openFloorplanSketcherModal==='function') openFloorplanSketcherModal();">2D Floor Plan</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="closeDashboardModal(); if(typeof openIntakeInboxModal==='function') openIntakeInboxModal('receipt');">Add Receipt</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="exportCpaCapitalBasisCsv()">Export Tax CSV</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="if(typeof exportPropertyDossierHtml==='function') exportPropertyDossierHtml()">Print Report</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="if(typeof exportFullPropertyBundleUI==='function') exportFullPropertyBundleUI()">Save Backup</button>
            </div>
          </div>

          <div class="equip-row">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="font-size:1.05rem;">Projects Ready to Start (${s.readyWorkPackages.length})</strong>
              <button class="btn-secondary" onclick="if(typeof openWbsPortfolioModal==='function') openWbsPortfolioModal();">All Projects</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px; margin-top:4px;">${readyRows}</div>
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
    setQuickViewPresetUI
  };
}
