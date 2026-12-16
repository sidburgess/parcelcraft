// ============================================================================
// PART 5: LIVE 61-WORK-PACKAGE MASTER PROPERTY PORTFOLIO & CASH-FLOW ENGINE
//   Reads live Drive `property-projects-plan*.json` + `WbsPortfolioState.json`
//   Includes browser-preview fallback dataset with full schema parity
// ============================================================================

const WBS_STATE_STORAGE_KEY = "prp0011_wbs_state_v1";

const FALLBACK_WBS_PLAN = {
  schema_version: "2026-12-15-v1",
  property_id: "PRP-0011",
  property_address: "7214 S M-66 Hwy, Mancelona, MI 49659",
  portfolio_reference_totals: {
    wbs_zone_workbooks_count: 6,
    atomic_work_packages_count: 6,
    named_options_count: 8,
    total_diy_hours_est: 112,
    reference_baseline_midpoint_usd: 15845,
    actual_net_spend_to_date: 67.3
  },
  wbs_zone_workbooks: [
    { wbs_id: "WBS-01", structure_id: "STR-01", building_name: "House (STR-01)", zone_or_room: "Core Basement", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-04", structure_id: "STR-01", building_name: "House (STR-01)", zone_or_room: "1990 West Crawlspace", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-05", structure_id: "STR-01", building_name: "House (STR-01)", zone_or_room: "Attached Garage", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-10", structure_id: "STR-01", building_name: "House (STR-01)", zone_or_room: "Whole-House Electrical", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-15", structure_id: "STR-07", building_name: "Building 6 (STR-07)", zone_or_room: "Heated Shop Bay", spreadsheet_url: "", folder_url: "" },
    { wbs_id: "WBS-16", structure_id: "STR-06", building_name: "Building 5 (STR-06)", zone_or_room: "Commercial Storage Portfolio", spreadsheet_url: "", folder_url: "" }
  ],
  work_packages: [
    {
      project_code: "WP-01-01", wbs_zone: "WBS-01", legacy_parent_prj: "PRJ-2026-08",
      project_title: "House Core Basement Full Partition Gut & Legacy Furnace/Debris Strip",
      trade_discipline: "Selective Demolition", structure_id: "STR-01", building_name: "House (STR-01)",
      zone_or_room: "Core Basement", phase_tier: "Tier 1 - Demolition & Substructure Prep",
      commitment_status: "Active Gut / Concept", upstream_prerequisites: "NONE",
      unlocks_downstream: "WP-01-02, WP-10-01",
      critical_hold_point: "Remove non-structural partitions & strip retired wood furnace; measure raw W8x18 beam clear height (GAP-036).",
      season_window: "Any Season (Interior)", reference_option_id: "OPT-0101-A",
      diy_hours_est: 28, contractor_days_est: 0, execution_order_rank: 1,
      open_data_gaps: "GAP-036", actual_net_spend_to_date: 67.3,
      options: [
        { opt_id: "OPT-0101-A", name: "DIY Partition Strip + Dumpster Haul", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 28, days: 0, total_low: 710, total_high: 1260, total_mid: 985, notes: "Leaves bare CMU shell and open 2x10 joists." }
      ]
    },
    {
      project_code: "WP-01-02", wbs_zone: "WBS-01", legacy_parent_prj: "PRJ-2026-08",
      project_title: "Core Basement Mudsill Borate Preservation & Rim-Joist Air-Sealing",
      trade_discipline: "Structural Preservation & Air-Sealing", structure_id: "STR-01", building_name: "House (STR-01)",
      zone_or_room: "Core Basement", phase_tier: "Tier 1 - Demolition & Substructure Prep",
      commitment_status: "Uncommitted Concept", upstream_prerequisites: "WP-01-01",
      unlocks_downstream: "WP-04-02",
      critical_hold_point: "Vacuum sill plates, apply Bora-Care, install 2-in rigid XPS rim blocks & air-seal.",
      season_window: "Any Season (Interior)", reference_option_id: "OPT-0102-A",
      diy_hours_est: 16, contractor_days_est: 0, execution_order_rank: 2,
      open_data_gaps: "Inspect SE sill moisture reading", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0102-A", name: "DIY Borate Treatment + XPS/Foam Rim Seal", scope_type: "Repair & Preservation", tax_treat: "Operating Repair", hrs: 16, days: 0, total_low: 420, total_high: 680, total_mid: 550, notes: "Requires WP-01-01 partition strip first." }
      ]
    },
    {
      project_code: "WP-10-01", wbs_zone: "WBS-10", legacy_parent_prj: "PRJ-2026-19",
      project_title: "FPE Stab-Lok Main Panel Replacement -> 200A Square D QO Copper-Bus",
      trade_discipline: "Electrical Distribution", structure_id: "STR-01", building_name: "House (STR-01)",
      zone_or_room: "Core Basement", phase_tier: "Tier 3 - Primary MEP & Shutoff Hubs",
      commitment_status: "Safety Priority", upstream_prerequisites: "WP-01-01",
      unlocks_downstream: "WP-05-01, WP-15-01",
      critical_hold_point: "Coordinate GLE meter pull & Antrim County electrical rough-in before energizing new 200A main.",
      season_window: "Any Season (Winter Priority)", reference_option_id: "OPT-1001-A",
      diy_hours_est: 14, contractor_days_est: 1, execution_order_rank: 3,
      open_data_gaps: "Verify MTR-01 meter base rating", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-1001-A", name: "Licensed Electrician 200A Swap w/ Surge + AFCI/GFCI", scope_type: "Safety / Capital", tax_treat: "Capital Basis Eligible", hrs: 8, days: 1, total_low: 2400, total_high: 3800, total_mid: 3100, notes: "Replaces hazardous Federal Pacific Stab-Lok panel." },
        { opt_id: "OPT-1001-B", name: "400A Class-320 Service Upgrade w/ Transfer Switch", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 12, days: 2, total_low: 4800, total_high: 6900, total_mid: 5850, notes: "Future-proofs shop feeder + standby generator." }
      ]
    },
    {
      project_code: "WP-04-02", wbs_zone: "WBS-04", legacy_parent_prj: "PRJ-2026-18",
      project_title: "House 1990 Crawlspace 20-Mil Ground Vapor Liner & R-15 CMU / R-19 Rim Encapsulation",
      trade_discipline: "Thermal & Moisture Envelope", structure_id: "STR-01", building_name: "House (STR-01)",
      zone_or_room: "1990 West Crawlspace", phase_tier: "Tier 2 - Envelope Framing & MEP Rough-In",
      commitment_status: "Uncommitted Concept", upstream_prerequisites: "WP-01-02",
      unlocks_downstream: "NONE",
      critical_hold_point: "Lay 20-mil reinforced poly (12-in taped laps, sealed 6-in up CMU) + R-15 continuous CMU wall insulation.",
      season_window: "Any Season (Interior)", reference_option_id: "OPT-0402-A",
      diy_hours_est: 18, contractor_days_est: 0, execution_order_rank: 4,
      open_data_gaps: "Verify crawlspace sq ft", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0402-A", name: "DIY 20-Mil Liner + Polyiso + 70-Pt Dehumidifier", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 18, days: 0, total_low: 1950, total_high: 2750, total_mid: 2350, notes: "Code-compliant conditioned crawlspace." },
        { opt_id: "OPT-0402-B", name: "Pro Closed-Cell Spray Foam + Heavy Liner Turnkey", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 4, days: 2, total_low: 4600, total_high: 6200, total_mid: 5400, notes: "Turnkey contractor spray application." }
      ]
    },
    {
      project_code: "WP-05-01", wbs_zone: "WBS-05", legacy_parent_prj: "PRJ-2026-06",
      project_title: "Attached Garage UL-325 Opener Replacement, 5/8\" Type-X Firewall & 50A EV Drop",
      trade_discipline: "Lighting, Millwork & Garage Equipment", structure_id: "STR-01", building_name: "House (STR-01)",
      zone_or_room: "Attached Garage", phase_tier: "Tier 4 - House Interior Trade Packages",
      commitment_status: "Planned Phase 1", upstream_prerequisites: "NONE",
      unlocks_downstream: "NONE",
      critical_hold_point: "Verify pre-1993 Genie opener replaced + IRC R302.6 Type-X fire separation over exposed Rockwool.",
      season_window: "Spring-Fall Preferred", reference_option_id: "OPT-0501-A",
      diy_hours_est: 26, contractor_days_est: 0, execution_order_rank: 5,
      open_data_gaps: "None", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-0501-A", name: "DIY Type-X Drywall + Belt GDO + 240V 50A EV Drop", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 26, days: 0, total_low: 1350, total_high: 1950, total_mid: 1650, notes: "Maps directly to PRJ-2026-06 scenario." }
      ]
    },
    {
      project_code: "WP-15-01", wbs_zone: "WBS-15", legacy_parent_prj: "PRJ-2026-15",
      project_title: "Building 6 West Bay Heated Shop Partition, 200A Sub-Panel & 80k BTU LP Heater",
      trade_discipline: "Structural Framing & Shop MEP", structure_id: "STR-07", building_name: "Building 6 (STR-07)",
      zone_or_room: "Heated Shop Bay", phase_tier: "Tier 5 - Owner Shop & STR Utility Outbuildings",
      commitment_status: "Uncommitted Concept", upstream_prerequisites: "WP-10-01",
      unlocks_downstream: "WP-16-01",
      critical_hold_point: "Confirm 10x10 roll-up door framing clear + LP manifold line pressure test before commissioning heater.",
      season_window: "Frost-Free Trenching Window (May-Oct)", reference_option_id: "OPT-1501-A",
      diy_hours_est: 44, contractor_days_est: 1, execution_order_rank: 6,
      open_data_gaps: "Verify Building 6 concrete slab thickness", actual_net_spend_to_date: 0,
      options: [
        { opt_id: "OPT-1501-A", name: "2x6 Insulated Partition + Modine LP Heater + 8' High-Bays", scope_type: "Capital Improvement", tax_treat: "Capital Basis Eligible", hrs: 44, days: 1, total_low: 5800, total_high: 8600, total_mid: 7200, notes: "Converts 52x48 West bay into year-round shop." }
      ]
    }
  ],
  adversarial_gc_audit_log: [
    {
      audit_id: "AUD-2026-12-15-01",
      date: "2026-12-15",
      defect_class: "Multi-Trade Mega-Project Bundling",
      severity: "HIGH",
      target_scope: "PRJ-2026-08 (Core Basement)",
      finding: "Bundled demolition, mudsill borate preservation, slab epoxy, framing, flooring, and ceiling into 1 mega project.",
      resolution_or_gate: "RESOLVED — Split into atomic single-trade WPs (WP-01-01 through WP-01-06) with hard prerequisite sequencing."
    },
    {
      audit_id: "AUD-2026-12-15-02",
      date: "2026-12-15",
      defect_class: "Panel Hazard Sequencing Gate",
      severity: "CRITICAL",
      target_scope: "PNL-STR01-MAIN (FPE Stab-Lok)",
      finding: "New shop & garage circuits must not depend indefinitely on legacy 1960 Federal Pacific Stab-Lok main bus.",
      resolution_or_gate: "ACTIVE GATE — WP-10-01 FPE swap placed in Tier 3 as upstream prerequisite for Bldg 6 Shop (WP-15-01)."
    }
  ]
};

let _wbsActiveTab = "packages"; // "packages" | "cashflow" | "zones" | "audits"
let _wbsFilters = { structure: "ALL", tier: "ALL", readiness: "ALL", season: "ALL", zone: "ALL", query: "" };

function getWbsRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function getWbsPlanData() {
  const root = getWbsRoot();
  if (root.__wbsPlanData && Array.isArray(root.__wbsPlanData.work_packages)) {
    return { plan: root.__wbsPlanData, isLiveDrive: true };
  }
  return { plan: FALLBACK_WBS_PLAN, isLiveDrive: false };
}

function normalizeWbsState(raw) {
  const mRaw = Number(raw && raw.monthlyBudgetUsd);
  const monthlyBudgetUsd = Number.isFinite(mRaw) && mRaw >= 250 ? Math.min(25000, mRaw) : 2500;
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
    try {
      if (typeof localStorage !== "undefined") {
        parsed = JSON.parse(localStorage.getItem(WBS_STATE_STORAGE_KEY) || "null");
      }
    } catch (e) {}
    root.__wbsState = normalizeWbsState(parsed || {});
  }
  return root.__wbsState;
}

function setWbsState(nextState, persistLocal = true, persistDrive = false) {
  const clean = normalizeWbsState(nextState || {});
  const root = getWbsRoot();
  root.__wbsState = clean;
  if (persistLocal) {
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

function mapWbsToTwinTargetId(wp) {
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
  const targetId = mapWbsToTwinTargetId(wp);
  closeWbsPortfolioModal();
  if (typeof selectItem === "function") selectItem(targetId, true);
}

function launch3DScenarioFromWp(projectCode) {
  const { plan } = getWbsPlanData();
  const wp = (plan.work_packages || []).find(w => w.project_code === projectCode);
  if (!wp || typeof SCEN_STATE === "undefined") return null;

  const targetId = mapWbsToTwinTargetId(wp);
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

function openWbsPortfolioModal(initialTab) {
  const modal = document.getElementById("wbs-modal");
  if (!modal) return;
  if (initialTab) _wbsActiveTab = initialTab;
  modal.style.display = "flex";
  renderWbsPortfolioModal();
}

function closeWbsPortfolioModal() {
  const modal = document.getElementById("wbs-modal");
  if (modal) modal.style.display = "none";
}

function setWbsPortfolioTab(tab) {
  _wbsActiveTab = ["packages", "cashflow", "zones", "audits"].includes(tab) ? tab : "packages";
  renderWbsPortfolioModal();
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
  cur.monthlyBudgetUsd = Math.max(250, Math.min(25000, Math.round(num)));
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

function populateWbsFilterDropdowns(plan) {
  const wps = plan.work_packages || [];
  const structSel = document.getElementById("wbs-flt-struct");
  if (structSel) {
    const structs = Array.from(new Set(wps.map(w => w.structure_id).filter(Boolean))).sort();
    structSel.innerHTML = `<option value="ALL">All Structures (${structs.length})</option>` +
      structs.map(s => `<option value="${escWbs(s)}">${escWbs(s)}</option>`).join("");
    structSel.value = structs.includes(_wbsFilters.structure) ? _wbsFilters.structure : "ALL";
  }
  const tierSel = document.getElementById("wbs-flt-tier");
  if (tierSel) {
    const tiers = Array.from(new Set(wps.map(w => w.phase_tier).filter(Boolean))).sort();
    tierSel.innerHTML = `<option value="ALL">All Tiers (${tiers.length})</option>` +
      tiers.map(t => `<option value="${escWbs(t)}">${escWbs(t)}</option>`).join("");
    tierSel.value = tiers.includes(_wbsFilters.tier) ? _wbsFilters.tier : "ALL";
  }
  const readySel = document.getElementById("wbs-flt-ready");
  if (readySel) readySel.value = _wbsFilters.readiness || "ALL";
  const seasonSel = document.getElementById("wbs-flt-season");
  if (seasonSel) seasonSel.value = _wbsFilters.season || "ALL";
}

function renderWbsPortfolioModal() {
  const srcBadge = document.getElementById("wbs-source-badge");
  const kpiBar = document.getElementById("wbs-kpi-bar");
  const fltBar = document.getElementById("wbs-filter-bar");
  const body = document.getElementById("wbs-body");
  if (!body || !kpiBar) return;

  ["packages", "cashflow", "zones", "audits"].forEach(t => {
    document.getElementById(`wbs-tab-${t}`)?.setAttribute("data-active", _wbsActiveTab === t ? "true" : "false");
  });

  const { plan, isLiveDrive } = getWbsPlanData();
  const st = getWbsState();
  const metrics = computeWbsPortfolioMetrics(plan, st);

  if (srcBadge) {
    srcBadge.textContent = isLiveDrive ? `Drive Live (${metrics.totalCount} WPs)` : `Preview (${metrics.totalCount} Sample WPs)`;
    srcBadge.className = `equip-badge ${isLiveDrive ? "ACTIVE" : "MAINTENANCE"}`;
  }

  kpiBar.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:8px; width:100%;">
      <div class="equip-row" style="padding:6px 9px;"><span class="equip-meta">Selected Midpoint Budget</span><strong style="font-size:14px; color:#38bdf8;">\$${metrics.sumMid.toLocaleString()}</strong><span class="equip-meta">\$${metrics.sumLow.toLocaleString()} – \$${metrics.sumHigh.toLocaleString()}</span></div>
      <div class="equip-row" style="padding:6px 9px;"><span class="equip-meta">Remaining to Fund</span><strong style="font-size:14px;">\$${metrics.remainingMid.toLocaleString()}</strong><span class="equip-meta">Actual Paid: \$${metrics.actualSpend.toLocaleString()}</span></div>
      <div class="equip-row" style="padding:6px 9px;"><span class="equip-meta">Cash-Flow Runway</span><strong style="font-size:14px; color:#10b981;">${metrics.monthsToFund} mo</strong><span class="equip-meta">@ \$${metrics.monthlyBudgetUsd.toLocaleString()}/mo</span></div>
      <div class="equip-row" style="padding:6px 9px;"><span class="equip-meta">Readiness Gates</span><strong style="font-size:14px;">${metrics.readyCount} Ready · ${metrics.doneCount} Done</strong><span class="equip-meta">${metrics.blockedCount} Blocked · ${metrics.inProgressCount} Active</span></div>
      <div class="equip-row" style="padding:6px 9px;"><span class="equip-meta">Labor Effort</span><strong style="font-size:14px;">${metrics.totalDiyHrs.toLocaleString()}h DIY</strong><span class="equip-meta">${metrics.totalContractorDays} contractor days</span></div>
    </div>`;

  if (fltBar) {
    fltBar.style.display = _wbsActiveTab === "packages" ? "flex" : "none";
    if (_wbsActiveTab === "packages") populateWbsFilterDropdowns(plan);
  }

  if (_wbsActiveTab === "packages") {
    const list = filterWbsWorkPackages(plan, metrics, _wbsFilters);
    const readyColor = { DONE: "ACTIVE", READY: "ACTIVE", IN_PROGRESS: "MAINTENANCE", BLOCKED: "SAFETY", DEFERRED: "RETIRED" };
    let html = `
      <div class="equip-row" style="padding:7px 10px; border-color:var(--primary); font-size:11.5px;">
        <div><strong>How to Use:</strong> Switch <strong>Option (A/B/C)</strong> on multi-option packages to simulate scope/cost · Mark upstream prerequisites <strong>Done</strong> to unlock <strong>BLOCKED</strong> downstream packages · Click <strong>+ Open in 3D Studio</strong> to build &amp; cost that scope in 3D. Showing <strong>${list.length} of ${metrics.totalCount}</strong> work packages${_wbsFilters.zone !== "ALL" ? ` in <strong>${escWbs(_wbsFilters.zone)}</strong> <button class="ot-chip" onclick="resetWbsFiltersUI()">Clear Zone</button>` : ""}.</div>
      </div>`;

    html += list.map(wp => {
      const r = metrics.byCode[wp.project_code];
      const opts = Array.isArray(wp.options) ? wp.options : [];
      const downstream = parseWpCodeList(wp.unlocks_downstream);
      const badgeCls = readyColor[r.readiness] || "RETIRED";
      return `
        <div class="equip-row">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; flex:1; min-width:240px;">
              <span class="equip-badge ${badgeCls}">${escWbs(r.readiness)}</span>
              <span class="gap-chip">${escWbs(wp.project_code)}</span>
              <span class="gap-chip">${escWbs(wp.structure_id)} · ${escWbs(wp.zone_or_room)}</span>
              <strong style="font-size:13px;">${escWbs(wp.project_title)}</strong>
            </div>
            <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
              <strong style="color:#38bdf8; font-size:13px;">\$${r.mid.toLocaleString()}</strong>
              <span class="equip-meta">(${r.diyHrs}h)</span>
              <button class="ot-chip" onclick="flyToWbsTarget('${escWbs(wp.project_code)}')" title="Fly 3D Camera to ${escWbs(mapWbsToTwinTargetId(wp))}">Fly 3D</button>
              <button class="ot-chip" data-active="true" onclick="launch3DScenarioFromWp('${escWbs(wp.project_code)}')" title="Open or create 3D modeling scenario for ${escWbs(wp.project_code)}">+ Open in 3D Studio</button>
            </div>
          </div>

          <div class="equip-meta">
            <strong>${escWbs(wp.phase_tier)}</strong> · ${escWbs(wp.trade_discipline)} · Window: <em>${escWbs(wp.season_window)}</em>${wp.legacy_parent_prj ? ` · Parent: <code>${escWbs(wp.legacy_parent_prj)}</code>` : ""}
          </div>
          ${wp.critical_hold_point ? `<div style="font-size:12px; color:var(--foreground);"><strong>Hold Point:</strong> ${escWbs(wp.critical_hold_point)}</div>` : ""}

          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:4px; padding-top:6px; border-top:1px solid var(--border);">
            <label style="display:flex; align-items:center; gap:4px;">
              <span class="equip-meta">Status:</span>
              <select class="build-select" style="width:124px; height:25px;" onchange="onWbsStatusChange('${escWbs(wp.project_code)}', this.value)">
                ${["Not Started", "In Progress", "Done", "Deferred"].map(s => `<option value="${s}" ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}
              </select>
            </label>
            ${opts.length ? `
              <label style="display:flex; align-items:center; gap:4px; flex:1; min-width:220px;">
                <span class="equip-meta">Option:</span>
                <select class="build-select" style="height:25px;" onchange="onWbsOptionChange('${escWbs(wp.project_code)}', this.value)">
                  ${opts.map(o => `<option value="${escWbs(o.opt_id)}" ${r.activeOpt && r.activeOpt.opt_id === o.opt_id ? "selected" : ""}>${escWbs(o.opt_id)}: ${escWbs(o.name)} (\$${Number(o.total_mid || 0).toLocaleString()})</option>`).join("")}
                </select>
              </label>` : ""}
            <label style="display:flex; align-items:center; gap:4px;">
              <span class="equip-meta">Paid $:</span>
              <input type="number" min="0" step="25" class="build-input" style="width:82px; height:25px;" value="${r.actualSpend}" onchange="onWbsActualSpendChange('${escWbs(wp.project_code)}', this.value)" />
            </label>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; font-size:11px;" class="equip-meta">
            ${r.unmetPrereqs.length ? `<span style="color:#f87171;"><strong>Blocked By:</strong> ${r.unmetPrereqs.map(p => `<button class="ot-chip" onclick="jumpToWbsCode('${escWbs(p)}')">${escWbs(p)}</button>`).join(" ")}</span>` : ""}
            ${downstream.length ? `<span><strong>Unlocks:</strong> ${downstream.map(d => `<button class="ot-chip" onclick="jumpToWbsCode('${escWbs(d)}')">${escWbs(d)}</button>`).join(" ")}</span>` : ""}
            ${wp.open_data_gaps && wp.open_data_gaps !== "None" ? `<span>· Gaps: ${escWbs(wp.open_data_gaps)}</span>` : ""}
          </div>
        </div>`;
    }).join("");

    body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">No work packages match these filters. <button class="ot-chip" onclick="resetWbsFiltersUI()">Reset Filters</button></div></div>`;
    return;
  }

  if (_wbsActiveTab === "cashflow") {
    const tierMax = Math.max(1, ...metrics.byTier.map(t => t.midTotal));
    let runningMonths = 0;
    const tierRows = metrics.byTier.map(t => {
      const tierMonths = metrics.monthlyBudgetUsd > 0 ? (t.remainingMid / metrics.monthlyBudgetUsd) : 0;
      runningMonths += tierMonths;
      const pct = Math.round((t.midTotal / tierMax) * 100);
      return `
        <div class="equip-row">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <strong>${escWbs(t.tier)}</strong>
            <span class="gap-chip">${t.doneCount}/${t.count} Done · ${t.readyCount} Ready · \$${Math.round(t.midTotal).toLocaleString()} (${t.diyHrs}h DIY)</span>
          </div>
          <div style="height:9px; border-radius:999px; background:var(--card); border:1px solid var(--border); overflow:hidden; margin:4px 0;">
            <div style="width:${pct}%; height:100%; background:#38bdf8;"></div>
          </div>
          <div class="equip-meta">Remaining: <strong>\$${Math.round(t.remainingMid).toLocaleString()}</strong> (~${tierMonths.toFixed(1)} mo tier duration · cumulative month ${runningMonths.toFixed(1)})</div>
        </div>`;
    }).join("");

    body.innerHTML = `
      <div class="equip-row" style="border-color:var(--primary);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div>
            <strong>Monthly Self-Funding Budget Simulation</strong>
            <div class="equip-meta">Adjust monthly cash-flow allocation to project total funding timeline &amp; capital basis vs repair split.</div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input id="wbs-budget-slider" type="range" min="500" max="15000" step="250" value="${metrics.monthlyBudgetUsd}" oninput="onWbsMonthlyBudgetChange(this.value)" style="width:180px; accent-color:var(--primary);" />
            <strong id="wbs-budget-val" style="min-width:96px; color:#10b981;">\$${metrics.monthlyBudgetUsd.toLocaleString()}/mo</strong>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:6px;">
          <div class="insp-card" style="margin:0;"><div class="insp-label">Runway at \$${metrics.monthlyBudgetUsd.toLocaleString()}/mo</div><div class="insp-val" id="wbs-runway-val">${metrics.monthsToFund} months (${(metrics.monthsToFund / 12).toFixed(1)} yrs)</div></div>
          <div class="insp-card" style="margin:0;"><div class="insp-label">Capital Basis Eligible</div><div class="insp-val">\$${metrics.capitalBasisMid.toLocaleString()}</div></div>
          <div class="insp-card" style="margin:0;"><div class="insp-label">Operating / Repair Portion</div><div class="insp-val">\$${Math.max(0, metrics.sumMid - metrics.capitalBasisMid).toLocaleString()}</div></div>
        </div>
      </div>
      ${tierRows}`;
    return;
  }

  if (_wbsActiveTab === "zones") {
    const zones = Array.isArray(plan.wbs_zone_workbooks) ? plan.wbs_zone_workbooks : [];
    const wps = plan.work_packages || [];
    body.innerHTML = zones.map(z => {
      const zWps = wps.filter(w => w.wbs_zone === z.wbs_id);
      const zMid = zWps.reduce((s, w) => s + ((metrics.byCode[w.project_code] && metrics.byCode[w.project_code].mid) || 0), 0);
      const zDone = zWps.filter(w => metrics.byCode[w.project_code] && metrics.byCode[w.project_code].status === "Done").length;
      return `
        <div class="equip-row">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <span class="gap-chip">${escWbs(z.wbs_id)}</span>
              <strong style="margin-left:6px;">${escWbs(z.building_name)} — ${escWbs(z.zone_or_room)}</strong>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="gap-chip">${zWps.length} WPs · ${zDone} Done · \$${Math.round(zMid).toLocaleString()}</span>
              <button class="ot-chip" data-active="true" onclick="filterWbsByZoneUI('${escWbs(z.wbs_id)}')">View WPs &rarr;</button>
            </div>
          </div>
          ${z.spreadsheet_url ? `<div class="equip-meta">Google Sheet ID: <code>${escWbs(z.spreadsheet_id || z.wbs_id)}</code></div>` : ""}
        </div>`;
    }).join("") || `<div class="equip-row"><div class="equip-meta">No WBS zones defined.</div></div>`;
    return;
  }

  const audits = Array.isArray(plan.adversarial_gc_audit_log) ? plan.adversarial_gc_audit_log : [];
  body.innerHTML = audits.map(a => `
    <div class="equip-row">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="equip-badge ${a.severity === "CRITICAL" || a.severity === "HIGH" ? "SAFETY" : "MAINTENANCE"}">${escWbs(a.severity)}</span>
          <span class="gap-chip">${escWbs(a.audit_id)}</span>
          <strong>${escWbs(a.defect_class)}</strong>
        </div>
        <span class="equip-meta">${escWbs(a.date)} · ${escWbs(a.target_scope)}</span>
      </div>
      <div style="font-size:12px;"><strong>Finding:</strong> ${escWbs(a.finding)}</div>
      <div style="font-size:12px; color:#10b981;"><strong>Gate / Resolution:</strong> ${escWbs(a.resolution_or_gate)}</div>
    </div>`).join("") || `<div class="equip-row"><div class="equip-meta">No audit entries logged.</div></div>`;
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
    triggerCsvDownload(`7214_M66_Master_WBS_Portfolio_${today}.csv`, lines.join("\r\n"), "Portfolio");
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
    `# 7214 S M-66 Hwy — Master Portfolio Cash-Flow & Tier Roll-Up`,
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
    triggerTextDownload(`7214_M66_WBS_Cashflow_${today}.md`, lines.join("\r\n") + "\r\n", "text/markdown", "Portfolio");
  }
  const btn = document.getElementById("btn-wbs-md");
  if (btn) { btn.textContent = "Exported ✓"; setTimeout(() => { btn.textContent = "Cash-Flow MD"; }, 1600); }
}

if (typeof window !== "undefined") {
  window.__twinWbsApi = {
    FALLBACK_WBS_PLAN,
    getWbsPlanData,
    getWbsState,
    setWbsState,
    parseWpCodeList,
    getActiveWpOption,
    computeWbsPortfolioMetrics,
    filterWbsWorkPackages,
    mapWbsToTwinTargetId,
    launch3DScenarioFromWp,
    openWbsPortfolioModal,
    closeWbsPortfolioModal
  };
}
