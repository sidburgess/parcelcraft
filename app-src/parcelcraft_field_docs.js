// ============================================================================
// PART 7: PROPERTY DOCUMENTATION & FIELD CAPTURE WORKBENCH
//   - Room & Building Data-Gap Burndown Scorecard (DataGapsState.json)
//   - Timestamped Field Capture Notes + Camera Viewpoints (FieldCaptureNotes.json)
//   - Append-Only Markdown Field Log (00 - Overview & Master Index/Field_Capture_Log.md)
//   - Tailored Gemini Phone Capture Prompt Builder & Printable Property Dossier HTML
// ============================================================================

const GAP_STATE_STORAGE_KEY = "parcelcraft_gap_state_v1";
const CUSTOM_GAPS_STORAGE_KEY = "parcelcraft_custom_gaps_v1";
const FIELD_NOTES_STORAGE_KEY = "parcelcraft_field_notes_v1";

function _fdProfile() {
  return (typeof getActivePropertyProfile === "function")
    ? getActivePropertyProfile()
    : {
        code: "PROP-01",
        name: "Active Property",
        address: "",
        municipality: "",
        parcelId: "",
        acreage: 1.0,
        datumLabel: "FIN. GR. EL. 0'-0\" = Local Site Benchmark",
        climateSnowPsf: 35,
        climateFrostIn: 36,
        utilityElectric: "",
        utilityFuel: "",
        utilityWater: "",
        safetyNotes: ""
      };
}

function _fdPropSlug() {
  return (typeof getActivePropertySlug === "function") ? getActivePropertySlug() : "Parcel";
}

const FALLBACK_GAP_ITEMS = {
  main_panel: {
    id: "main_panel",
    name: "Main Electrical Panel & Service",
    group: "Utilities & MEP",
    gapIds: ["GAP-001", "GAP-002"],
    gapsSummary: "Verify main breaker amperage, grounding electrode conductor size, and open breaker slots.",
    sources: "Property Utility Audit"
  },
  main_struct: {
    id: "main_struct",
    name: "Primary Residence Structure",
    group: "Buildings",
    gapIds: ["GAP-003", "GAP-004", "GAP-005"],
    gapsSummary: "Confirm exterior footing depth, attic insulation R-value, and joist clear spans.",
    sources: "Site Inspection"
  },
  site_water: {
    id: "site_water",
    name: "Water Supply & Yard Lines",
    group: "Site & Utilities",
    gapIds: ["GAP-006", "GAP-007"],
    gapsSummary: "Locate main shutoff valve, blowout ports, and shallow yard branch depths.",
    sources: "Winterization Checklist"
  }
};

let _fdocActiveTab = "photos"; // "photos" | "docs" | "notes" | "gaps" | "binder"
let _fdocPhotosMode = "gallery"; // "gallery" | "timeline" | "compare"
let _fdocGalleryCat = "ALL";
let _fdocGalleryQuery = "";
let _fdocDocCat = "ALL";
let _fdocDocQuery = "";
let _fdocGapFilter = "ALL"; // "ALL" | "OPEN" | "VERIFIED" | "NA"
let _fdocGapGroup = "ALL";
let _fdocGapQuery = "";
let _fdocNoteQuery = "";
let _fdocPromptTarget = "ALL_OPEN";
let _gapsPaneOpenOnly = false;

function _fdRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _fdEsc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _fdCsvCell(v) {
  const s = String(v == null ? "" : v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function _fdAllowLocalCache() {
  return typeof isLocalPropertyCacheAllowed === "function"
    ? isLocalPropertyCacheAllowed()
    : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime());
}

function getGapStateList() {
  const root = _fdRoot();
  if (!Array.isArray(root.__dataGapsState)) {
    if (!_fdAllowLocalCache()) {
      root.__dataGapsState = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(GAP_STATE_STORAGE_KEY) || "[]");
        root.__dataGapsState = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__dataGapsState = [];
      }
    }
  }
  return root.__dataGapsState;
}

function saveGapStateList(list) {
  const root = _fdRoot();
  const clean = (Array.isArray(list) ? list : []).filter(
    (x) => x && String(x.id || "").trim() && String(x.gapId || "").trim()
  );
  root.__dataGapsState = clean;
  if (_fdAllowLocalCache()) {
    try {
      localStorage.setItem(GAP_STATE_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof root.__persistGapState === "function") {
    root.__persistGapState(clean);
  }
  return clean;
}

function getFieldNotesList() {
  const root = _fdRoot();
  if (!Array.isArray(root.__fieldCaptureNotes)) {
    if (!_fdAllowLocalCache()) {
      root.__fieldCaptureNotes = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(FIELD_NOTES_STORAGE_KEY) || "[]");
        root.__fieldCaptureNotes = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__fieldCaptureNotes = [];
      }
    }
  }
  return root.__fieldCaptureNotes;
}

function saveFieldNotesList(list) {
  const root = _fdRoot();
  const clean = (Array.isArray(list) ? list : []).filter(
    (x) => x && String(x.id || "").trim() && String(x.targetId || "").trim() && String(x.category || "").trim()
  );
  root.__fieldCaptureNotes = clean;
  if (_fdAllowLocalCache()) {
    try {
      localStorage.setItem(FIELD_NOTES_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof root.__persistFieldNotes === "function") {
    root.__persistFieldNotes(clean);
  }
  return clean;
}

function _getSourceItemsDict(customDict) {
  if (customDict && typeof customDict === "object" && Object.keys(customDict).length > 0) {
    return customDict;
  }
  const root = _fdRoot();
  const globalItems = (typeof ITEMS !== "undefined" && ITEMS && Object.keys(ITEMS).length > 0)
    ? ITEMS
    : (root.ITEMS && Object.keys(root.ITEMS).length > 0 ? root.ITEMS : null);
  if (globalItems) return globalItems;
  if (typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime()) return {};
  return FALLBACK_GAP_ITEMS;
}

function getCustomGapsList() {
  const root = _fdRoot();
  if (!Array.isArray(root.__customDataGaps)) {
    if (!_fdAllowLocalCache()) {
      root.__customDataGaps = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(CUSTOM_GAPS_STORAGE_KEY) || "[]");
        root.__customDataGaps = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__customDataGaps = [];
      }
    }
  }
  return root.__customDataGaps;
}

function saveCustomGapsList(list, persistRemote = true) {
  const root = _fdRoot();
  const clean = (Array.isArray(list) ? list : []).filter(
    (x) => x && String(x.id || "").trim() && String(x.gapId || "").trim()
  );
  root.__customDataGaps = clean;
  if (_fdAllowLocalCache()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(CUSTOM_GAPS_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistCustomGaps === "function") {
    root.__persistCustomGaps(clean);
  }
  return clean;
}

function addCustomDataGap(gapObj) {
  if (!gapObj || !String(gapObj.gapId || "").trim()) return null;
  const gapId = String(gapObj.gapId).trim().toUpperCase();
  const item = {
    id: String(gapObj.id || `CG-${gapId}`),
    gapId,
    itemId: String(gapObj.itemId || "STR-01").trim(),
    itemName: String(gapObj.targetName || gapObj.itemName || "Custom Property Check").trim(),
    group: String(gapObj.group || "Custom Check").trim(),
    summary: String(gapObj.summary || "").trim(),
    sources: String(gapObj.sources || "User Field Audit").trim()
  };
  const next = getCustomGapsList().filter((g) => g.gapId !== gapId);
  next.push(item);
  saveCustomGapsList(next, true);
  return item;
}

function deleteCustomDataGap(gapIdOrId) {
  const next = getCustomGapsList().filter((g) => g.id !== gapIdOrId && g.gapId !== gapIdOrId);
  saveCustomGapsList(next, true);
  return next.length;
}

function collectPropertyGapCatalog(itemsDict, gapStatesList) {
  const dict = _getSourceItemsDict(itemsDict);
  const states = Array.isArray(gapStatesList) ? gapStatesList : getGapStateList();
  const stateById = new Map();
  const stateByGapId = new Map();
  states.forEach((s) => {
    if (!s) return;
    if (s.id) stateById.set(String(s.id), s);
    if (s.gapId && !stateByGapId.has(String(s.gapId))) stateByGapId.set(String(s.gapId), s);
  });

  const rows = [];
  const seenGapIds = new Set();
  Object.values(dict).forEach((it) => {
    if (!it || !Array.isArray(it.gapIds) || it.gapIds.length === 0) return;
    const itemId = String(it.id || "");
    const itemName = String(it.name || itemId);
    const group = String(it.group || "Property");
    it.gapIds.forEach((gid) => {
      const gapId = String(gid || "").trim();
      if (!gapId) return;
      seenGapIds.add(gapId);
      const key = `${itemId}::${gapId}`;
      const st = stateById.get(key) || stateByGapId.get(gapId) || null;
      const status = st && ["open", "in_progress", "verified", "na"].includes(st.status)
        ? st.status
        : "open";
      rows.push({
        id: key,
        itemId,
        itemName,
        group,
        gapId,
        summary: String(it.gapsSummary || ""),
        sources: String(it.sources || ""),
        status,
        capturedValue: String((st && st.capturedValue) || ""),
        note: String((st && st.note) || ""),
        updatedAt: String((st && st.updatedAt) || ""),
        isCustom: false
      });
    });
  });

  getCustomGapsList().forEach((cg) => {
    const gapId = String(cg.gapId || "").trim();
    if (!gapId || seenGapIds.has(gapId)) return;
    seenGapIds.add(gapId);
    const key = `${cg.itemId || "CUSTOM"}::${gapId}`;
    const st = stateById.get(key) || stateByGapId.get(gapId) || null;
    const status = st && ["open", "in_progress", "verified", "na"].includes(st.status)
      ? st.status
      : "open";
    rows.push({
      id: key,
      itemId: String(cg.itemId || "STR-01"),
      itemName: String(cg.itemName || cg.targetName || "Custom Property Check"),
      group: String(cg.group || "Custom Check"),
      gapId,
      summary: String(cg.summary || ""),
      sources: String(cg.sources || "User Field Audit"),
      status,
      capturedValue: String((st && st.capturedValue) || ""),
      note: String((st && st.note) || ""),
      updatedAt: String((st && st.updatedAt) || ""),
      isCustom: true,
      customRecordId: cg.id
    });
  });

  rows.sort((a, b) => {
    const rank = { open: 0, in_progress: 1, verified: 2, na: 3 };
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    return a.gapId.localeCompare(b.gapId) || a.itemName.localeCompare(b.itemName);
  });
  return rows;
}

function computeDocumentationScorecard(catalog, notesList) {
  const rows = Array.isArray(catalog) ? catalog : collectPropertyGapCatalog();
  const notes = Array.isArray(notesList) ? notesList : getFieldNotesList();
  const byGroup = {};
  let verifiedCount = 0;
  let inProgressCount = 0;
  let openCount = 0;
  let naCount = 0;

  rows.forEach((r) => {
    if (!byGroup[r.group]) {
      byGroup[r.group] = { group: r.group, total: 0, open: 0, verified: 0, inProgress: 0, na: 0, pct: 0 };
    }
    const g = byGroup[r.group];
    g.total += 1;
    if (r.status === "verified") {
      verifiedCount += 1;
      g.verified += 1;
    } else if (r.status === "in_progress") {
      inProgressCount += 1;
      g.inProgress += 1;
    } else if (r.status === "na") {
      naCount += 1;
      g.na += 1;
    } else {
      openCount += 1;
      g.open += 1;
    }
  });

  Object.values(byGroup).forEach((g) => {
    g.pct = g.total > 0 ? Math.round(((g.verified + g.na) / g.total) * 100) : 100;
  });

  const totalGaps = rows.length;
  const closedCount = verifiedCount + naCount;
  const pct = totalGaps > 0 ? Math.round((closedCount / totalGaps) * 100) : 100;

  return {
    totalGaps,
    verifiedCount,
    inProgressCount,
    openCount,
    naCount,
    closedCount,
    pct,
    noteCount: notes.length,
    byGroup
  };
}

function updateGapRecordState(key, patch) {
  const catalog = collectPropertyGapCatalog();
  const row = catalog.find((r) => r.id === key || r.gapId === key || r.customRecordId === key);
  if (!row) return getGapStateList();
  const canonicalKey = row.id;

  const nextList = getGapStateList().slice();
  const idx = nextList.findIndex((x) => x.id === canonicalKey || x.gapId === row.gapId);
  const base = idx >= 0 ? { ...nextList[idx] } : { id: canonicalKey, gapId: row.gapId, itemId: row.itemId, itemName: row.itemName };
  const merged = {
    ...base,
    ...patch,
    id: canonicalKey,
    gapId: row.gapId,
    updatedAt: new Date().toISOString().slice(0, 10)
  };
  if (idx >= 0) nextList[idx] = merged;
  else nextList.push(merged);
  saveGapStateList(nextList);

  renderEnhancedGapsPane();
  renderFieldDocsModal();
  return nextList;
}

function buildGeminiPhoneCapturePrompt(targetKey, catalog, profileOverride) {
  const rows = Array.isArray(catalog) ? catalog : collectPropertyGapCatalog();
  const prof = profileOverride || _fdProfile();
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const propLabel = prof.address ? `${prof.name} (${prof.address})` : (prof.name || "Active Property");
  const key = String(targetKey || "ALL_OPEN");
  const filtered = rows.filter((r) => {
    if (r.status === "verified" || r.status === "na") return false;
    if (key === "ALL_OPEN") return true;
    return r.itemId === key || r.group === key;
  });
  const targetLabel = key === "ALL_OPEN"
    ? (isSimple ? `All remaining details (${propLabel})` : `All Remaining Open Gaps (${propLabel})`)
    : (filtered[0]?.itemName || filtered[0]?.group || key);

  const uniqueGaps = [];
  const seen = new Set();
  filtered.forEach((r) => {
    const k = `${r.gapId}::${r.itemName}`;
    if (seen.has(k)) return;
    seen.add(k);
    uniqueGaps.push(isSimple
      ? `- ${r.itemName} (${r.gapId}): ${r.summary}`
      : `- ${r.gapId} (${r.itemName}): ${r.summary}`);
  });

  const checklistLines = uniqueGaps.length > 0
    ? uniqueGaps.slice(0, 18).join("\n")
    : "- All listed items in this area are already verified. Record any new measurements, model numbers, or site notes observed.";

  if (isSimple) {
    return [
      `Focus area: ${targetLabel}`,
      `Review the attached photos or voice notes for "${propLabel}" and extract exact measurements, panel or equipment model numbers, wire sizes, pipe materials, and clearances for these items:`,
      checklistLines,
      ``,
      `Return a concise bulleted list formatted as:`,
      `- [Building or item] | Status: Verified or Partial | Measurement: <exact reading or spec> | Notes: <condition or follow-up>`
    ].join("\n");
  }

  return [
    `Focus Scope: ${targetLabel}`,
    `Review the attached field photos / voice notes for "${propLabel}" and extract exact measurements, panel/equipment model numbers, wire gauges, pipe materials, and clearances for these Open GAP-IDs:`,
    checklistLines,
    ``,
    `Return your answer as a concise bulleted list formatted as:`,
    `- [GAP-ID] | Status: Verified / Partial | Captured Value: <exact reading or spec> | Notes: <relevant condition or follow-up>`
  ].join("\n");
}

function buildPropertyMasterDossierHtml(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const redactOwnerContact = Boolean(o.redactOwnerContact);
  const redactFinancial = Boolean(o.redactFinancialAndAccounts);
  const redactGps = Boolean(o.redactGpsCoords);
  const prof = o.profile || _fdProfile();
  const catalog = Array.isArray(o.catalog) ? o.catalog : collectPropertyGapCatalog();
  const score = o.score || computeDocumentationScorecard(catalog, o.notes);
  const notes = Array.isArray(o.notes) ? o.notes : getFieldNotesList();
  const root = _fdRoot();
  const wbsPlan = o.wbsPlan || root.__wbsPlanData || null;
  const wbsCount = wbsPlan && Array.isArray(wbsPlan.work_packages) ? wbsPlan.work_packages.length : 0;
  const generatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");

  const itemsDict = _getSourceItemsDict(o.itemsDict);
  const structureRows = Object.values(itemsDict)
    .filter((it) => it && it.id !== "site_ground")
    .slice(0, 24)
    .map((it) => `<tr>
      <td><code>${_fdEsc(it.id)}</code></td>
      <td><strong>${_fdEsc(it.name)}</strong></td>
      <td>${_fdEsc(it.group || "")}</td>
      <td>${_fdEsc(it.confidence || "MODEL")}</td>
      <td>${_fdEsc(it.dims || it.elevations || "-")}</td>
    </tr>`).join("");

  const gapRowsHtml = catalog.slice(0, 120).map((g) => `<tr>
    <td><strong>${_fdEsc(g.gapId)}</strong></td>
    <td>${_fdEsc(g.status.toUpperCase())}</td>
    <td>${_fdEsc(g.itemName)}</td>
    <td>${_fdEsc(g.capturedValue || g.note || g.summary)}</td>
  </tr>`).join("");

  const noteRowsHtml = notes.length > 0
    ? notes.slice(0, 80).map((n) => `<tr>
        <td>${_fdEsc(n.createdAt || "")}</td>
        <td><strong>${_fdEsc(n.category)}</strong></td>
        <td>${_fdEsc(n.targetName || n.targetId)}</td>
        <td>${_fdEsc(n.gapId || "-")}</td>
        <td>${_fdEsc(n.text || "")}</td>
      </tr>`).join("")
    : `<tr><td colspan="5">No field capture notes logged yet.</td></tr>`;

  const alertText = prof.safetyNotes
    ? _fdEsc(prof.safetyNotes)
    : `Design baseline: ${Number(prof.climateSnowPsf || 35)} psf ground snow / ${Number(prof.climateFrostIn || 36)}" frost depth. Review electrical panels and winterize shallow seasonal lines before freezing weather.`;

  const cfg = (root.__desktopAppSettings && typeof root.__desktopAppSettings === "object") ? root.__desktopAppSettings : {};
  const ownerContact = redactOwnerContact ? "" : [prof.owners || cfg.ownerName, cfg.ownerEmail, cfg.ownerPhone].filter(Boolean).join(" · ");
  const acqLegal = [
    prof.acquiredDate ? `Acquired ${prof.acquiredDate}${(!redactOwnerContact && prof.priorOwners) ? " from " + prof.priorOwners : ""}` : ((!redactOwnerContact && prof.priorOwners) ? `Prior Owners: ${prof.priorOwners}` : ""),
    (!redactGps && prof.plssLegal) ? `PLSS: ${prof.plssLegal}` : "",
    (!redactFinancial && prof.propertyTaxEst) ? `Tax: ${prof.propertyTaxEst}` : "",
    (!redactFinancial && prof.insuranceCarrier) ? `Ins: ${prof.insuranceCarrier}` : ""
  ].filter(Boolean).join(" · ");
  const mineralTelecom = [
    prof.mineralRightsFraction ? `Minerals: ${prof.mineralRightsFraction}` : "",
    prof.royaltyOperator ? `Operator: ${prof.royaltyOperator}${(!redactFinancial && prof.royaltyOwnerId) ? " (#" + prof.royaltyOwnerId + ")" : ""}${(!redactFinancial && prof.royaltyInterest) ? " RI " + prof.royaltyInterest : ""}${(!redactFinancial && prof.royaltyMonthlyEst) ? " ~" + prof.royaltyMonthlyEst : ""}` : "",
    prof.telecomProviders ? `Telecom: ${prof.telecomProviders}` : ""
  ].filter(Boolean).join(" · ");
  const soilsLegal = [
    prof.soilPrimary ? `Soils: ${prof.soilPrimary}${prof.soilSecondary ? " / " + prof.soilSecondary : ""}` : "",
    prof.legalSetbacks ? `Setbacks: ${prof.legalSetbacks}` : "",
    prof.wellSpecs ? `Well: ${prof.wellSpecs}` : "",
    prof.septicSpecs ? `Septic: ${prof.septicSpecs}` : "",
    prof.fuelSpecs ? `Fuel: ${prof.fuelSpecs}` : ""
  ].filter(Boolean).join(" · ");

  const accounts = typeof getPropertyAccountsList === "function" ? getPropertyAccountsList() : (Array.isArray(root.__propertyAccounts) ? root.__propertyAccounts : []);
  const labs = typeof getPropertyLabTestsList === "function" ? getPropertyLabTestsList() : (Array.isArray(root.__propertyLabTests) ? root.__propertyLabTests : []);
  const expenses = typeof getPropertyExpensesList === "function" ? getPropertyExpensesList() : (Array.isArray(root.__propertyExpenses) ? root.__propertyExpenses : []);
  const history = typeof getPropertyHistoryList === "function" ? getPropertyHistoryList() : (Array.isArray(root.__propertyHistory) ? root.__propertyHistory : []);

  const accountsHtml = accounts.length ? `
  <h2>4. Utility Accounts, Fuel Vendors &amp; Telecom (${accounts.length})</h2>
  <table>
    <thead><tr><th>Service</th><th>Provider</th><th>Account / Meter ID</th><th>Plan / Rate</th><th>Est. $/mo</th><th>Notes</th></tr></thead>
    <tbody>${accounts.map(a => `<tr><td><strong>${_fdEsc(a.serviceType)}</strong></td><td>${_fdEsc(a.provider)}</td><td>${redactFinancial ? "Redacted" : _fdEsc([a.accountNumber, a.meterOrId].filter(Boolean).join(" / ") || "-")}</td><td>${redactFinancial ? "Redacted" : _fdEsc(a.planOrRate || "-")}</td><td>${redactFinancial ? "Redacted" : (a.monthlyEstUsd ? "$" + Number(a.monthlyEstUsd).toLocaleString() : "-")}</td><td>${_fdEsc([redactOwnerContact ? "" : a.contact, a.notes].filter(Boolean).join(" · ") || "-")}</td></tr>`).join("")}</tbody>
  </table>` : "";

  const labsHtml = labs.length ? `
  <h2>5. Water, Soil &amp; Environmental Lab Test Reports (${labs.length})</h2>
  <table>
    <thead><tr><th>Date</th><th>Type</th><th>Lab / Report #</th><th>Result</th><th>Analytes &amp; Treatment</th></tr></thead>
    <tbody>${labs.map(l => `<tr><td>${_fdEsc(l.sampleDate)}</td><td>${_fdEsc(l.sampleType)}</td><td><strong>${_fdEsc(l.labName)}</strong> ${_fdEsc(l.reportNumber ? "#" + l.reportNumber : "")}</td><td><strong>${_fdEsc(l.overallResult)}</strong></td><td>${_fdEsc([l.analyteSummary, l.recommendations].filter(Boolean).join(" · "))}</td></tr>`).join("")}</tbody>
  </table>` : "";

  const capTotal = expenses.filter(e => e.basisType === "CAPITAL_BASIS").reduce((s, e) => s + (Number(e.amountUsd) || 0), 0);
  const ledgerHistHtml = (expenses.length || history.length) ? `
  <h2>6. Capital Basis Ledger (${redactFinancial ? "Redacted" : `${expenses.length}, Cap Basis $${Math.round(capTotal).toLocaleString()}`}) &amp; Property Timeline (${history.length})</h2>
  ${redactFinancial ? (expenses.length ? `<p style="font-size:12px; color:#475569;">Financial ledger and tax-basis amounts are redacted from this export.</p>` : "") : (expenses.length ? `<table><thead><tr><th>Date</th><th>Vendor</th><th>Type / WP</th><th>Amount</th><th>Description</th></tr></thead><tbody>${expenses.map(e => `<tr><td>${_fdEsc(e.date)}</td><td><strong>${_fdEsc(e.vendor)}</strong></td><td>${_fdEsc(e.basisType)} ${e.projectCode ? "(" + _fdEsc(e.projectCode) + ")" : ""}</td><td>$${Number(e.amountUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td>${_fdEsc(e.description)}</td></tr>`).join("")}</tbody></table>` : "")}
  ${history.length ? `<table><thead><tr><th>Date</th><th>Era / Type</th><th>Scope</th><th>Event &amp; Notes</th></tr></thead><tbody>${history.map(h => `<tr><td><strong>${_fdEsc(h.eventDate)}</strong></td><td>${_fdEsc(h.eraType)}</td><td>${_fdEsc(h.structureId)}</td><td><strong>${_fdEsc(h.title)}</strong>${h.details ? " — " + _fdEsc(h.details) : ""}</td></tr>`).join("")}</tbody></table>` : ""}` : "";

  const mTasks = (typeof getMaintenanceTasksList === "function" ? getMaintenanceTasksList() : []) || [];
  const maintHtml = mTasks.length ? `
  <h2>7. Recurring Maintenance Schedule &amp; Safety Reminders (${mTasks.length})</h2>
  <table>
    <thead><tr><th>Task</th><th>Category</th><th>Status</th><th>Last Done</th><th>Next Due</th><th>Notes</th></tr></thead>
    <tbody>${mTasks.map((t) => {
      const st = typeof computeMaintenanceStatus === "function" ? computeMaintenanceStatus(t) : { status: "SCHEDULED", nextDueDate: t.nextDueDate || "-" };
      return `<tr><td><strong>${_fdEsc(t.title)}</strong></td><td>${_fdEsc(t.category)}</td><td>${_fdEsc(st.status)}</td><td>${_fdEsc(t.lastDoneDate || "-")}</td><td>${_fdEsc(st.nextDueDate)}</td><td>${_fdEsc(t.notes || t.seasonHint || "-")}</td></tr>`;
    }).join("")}</tbody>
  </table>` : "";

  const siteInfra = ((typeof getPropertySiteFeaturesList === "function" ? getPropertySiteFeaturesList() : []) || []).filter((f) => !/photo lens/i.test(String(f.kind || "")));
  const siteInfraHtml = siteInfra.length ? `
  <h2>8. Site Infrastructure, Fences, Driveways &amp; Buried Utilities (${siteInfra.length})</h2>
  <table>
    <thead><tr><th>Type</th><th>Feature Name</th><th>Dimensions / Depth</th><th>Status</th><th>Notes</th></tr></thead>
    <tbody>${siteInfra.map((f) => `<tr><td>${_fdEsc(f.kind)}</td><td><strong>${_fdEsc(f.name)}</strong></td><td>${_fdEsc(f.dimsOrQty || "-")}</td><td>${_fdEsc(f.status || "-")}</td><td>${_fdEsc(f.notes || f.location || "-")}</td></tr>`).join("")}</tbody>
  </table>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${_fdEsc(prof.code || "PROP")} Master Property Dossier — ${_fdEsc(prof.name || "ParcelCraft")}</title>
<style>
  @page { size: letter; margin: 0.6in; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 28px 36px; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h1, h2 { color: #0f172a; border-bottom: 2px solid #cbd5e1; padding-bottom: 4px; margin-top: 22px; break-after: avoid; page-break-after: avoid; }
  .print-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #0369a1; padding-bottom: 10px; margin-bottom: 12px; }
  .print-btn { padding: 7px 14px; border-radius: 6px; border: 1px solid #0369a1; background: #0369a1; color: #ffffff; font-weight: 700; cursor: pointer; font-size: 13px; }
  .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 14px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; break-inside: avoid; page-break-inside: avoid; }
  .kpi-lbl { font-size: 12px; text-transform: uppercase; color: #475569; font-weight: 700; }
  .kpi-val { font-size: 20px; font-weight: 800; color: #0369a1; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; }
  .warn { border-left: 4px solid #dc2626; background: #fef2f2; padding: 10px 12px; border-radius: 6px; margin: 12px 0; font-size: 13px; break-inside: avoid; page-break-inside: avoid; }
  .print-footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 12px; color: #475569; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
  @media print { body { margin: 0; } .no-print { display: none !important; } }
</style>
</head>
<body>
  <div class="print-header">
    <div>
      <h1 style="margin:0; border:none; padding:0;">${_fdEsc(prof.code || "PROP")} Master Property Dossier &mdash; ${_fdEsc(prof.name || "Property")}</h1>
      <div style="font-size:12px; color:#475569; margin-top:3px;">Generated: ${_fdEsc(generatedAt)}</div>
    </div>
    <button class="print-btn no-print" onclick="window.print()">Print / save as PDF</button>
  </div>
  <p><strong>Location:</strong> ${_fdEsc(redactOwnerContact ? (prof.municipality || "Address redacted") : (prof.address || prof.municipality || "Unassigned"))} ${(!redactOwnerContact && prof.parcelId) ? `(Parcel ID <code>${_fdEsc(prof.parcelId)}</code>, ` : "("}${Number(prof.acreage || 0).toFixed(2)} Acres)${redactGps ? " &middot; Real-world GPS coordinates omitted" : ""}<br />
  ${ownerContact ? `<strong>Owner:</strong> ${_fdEsc(ownerContact)}<br />` : ""}
  ${acqLegal ? `<strong>Acquisition &amp; Legal:</strong> ${_fdEsc(acqLegal)}<br />` : ""}
  ${mineralTelecom ? `<strong>Minerals, Royalties &amp; Telecom:</strong> ${_fdEsc(mineralTelecom)}<br />` : ""}
  <strong>Datum:</strong> <code>${_fdEsc(prof.datumLabel || "FIN. GR. EL. 0'-0\"")}</code> &middot; <strong>Climate:</strong> ${Number(prof.climateSnowPsf || 35)} psf snow / ${Number(prof.climateFrostIn || 36)}" frost</p>

  <div class="kpi-row">
    <div class="kpi"><div class="kpi-lbl">Documentation Verified</div><div class="kpi-val">${score.pct}%</div></div>
    <div class="kpi"><div class="kpi-lbl">Closed / Total Gaps</div><div class="kpi-val">${score.closedCount} / ${score.totalGaps}</div></div>
    <div class="kpi"><div class="kpi-lbl">Field Notes Logged</div><div class="kpi-val">${score.noteCount}</div></div>
    <div class="kpi"><div class="kpi-lbl">Tracked Projects</div><div class="kpi-val">${wbsCount}</div></div>
  </div>

  <div class="warn">
    <strong>Priority Safety, Utilities &amp; Climate Advisories:</strong>
    ${alertText}
    ${prof.utilityElectric ? `<br /><strong>Electric:</strong> ${_fdEsc(prof.utilityElectric)}` : ""}
    ${prof.utilityFuel ? ` &middot; <strong>Fuel:</strong> ${_fdEsc(prof.utilityFuel)}` : ""}
    ${prof.utilityWater ? ` &middot; <strong>Water:</strong> ${_fdEsc(prof.utilityWater)}` : ""}
    ${soilsLegal ? `<br /><strong>Site / Soils / Setbacks:</strong> ${_fdEsc(soilsLegal)}` : ""}
  </div>

  <h2>1. Buildings &amp; Property Assemblies Registry</h2>
  <table>
    <thead><tr><th>ID</th><th>Structure / Zone</th><th>Group</th><th>Confidence</th><th>Dimensions / Elevations</th></tr></thead>
    <tbody>${structureRows}</tbody>
  </table>

  <h2>2. Field Data Gaps Burndown (${score.openCount} Remaining Open)</h2>
  <table>
    <thead><tr><th>GAP ID</th><th>Status</th><th>Target Zone</th><th>Captured Value / Remaining Check</th></tr></thead>
    <tbody>${gapRowsHtml}</tbody>
  </table>

  <h2>3. Timestamped Field Capture Notes Log</h2>
  <table>
    <thead><tr><th>Date</th><th>Category</th><th>Building / Zone</th><th>GAP ID</th><th>Observation / Measurement</th></tr></thead>
    <tbody>${noteRowsHtml}</tbody>
  </table>
  ${accountsHtml}
  ${labsHtml}
  ${ledgerHistHtml}
  ${maintHtml}
  ${siteInfraHtml}
  <div class="print-footer">
    <span>Generated by ParcelCraft &mdash; Stored locally on your computer</span>
    <span>${_fdEsc(prof.name || "Property")} &middot; ${_fdEsc(generatedAt)}</span>
  </div>
</body>
</html>`;
}

function renderEnhancedGapsPane() {
  const scoreBox = document.getElementById("gaps-scorecard-box");
  const listBox = document.getElementById("gaps-list");
  if (!listBox) return;

  const dict = _getSourceItemsDict();
  const catalog = collectPropertyGapCatalog(dict);
  const score = computeDocumentationScorecard(catalog);
  const activeId = (typeof state !== "undefined" && state.selectedId) ? state.selectedId : "";

  if (scoreBox) {
    scoreBox.innerHTML = `
      <div class="insp-card" style="padding:8px 9px; margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
          <strong style="font-size:13px;">Property checklist progress</strong>
          <span class="equip-badge ${score.pct >= 80 ? 'ACTIVE' : 'MAINTENANCE'}">${score.pct}% (${score.closedCount}/${score.totalGaps})</span>
        </div>
        <div class="pc-meter" style="margin-bottom:6px;">
          <div class="pc-meter-fill" style="width:${score.pct}%;"></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px; color:var(--muted-foreground); margin-bottom:6px;">
          <span>${score.openCount} to check · ${score.inProgressCount} in progress · ${score.noteCount} notes</span>
          <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;">
            <input type="checkbox" ${_gapsPaneOpenOnly ? "checked" : ""} onchange="toggleGapsPaneOpenOnly(this.checked)" />
            <span>To check only</span>
          </label>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" onclick="openFieldDocsModal('gaps')" class="ot-chip" data-active="true">Open checklist</button>
          <button type="button" onclick="if(typeof openIntakeInboxModal==='function')openIntakeInboxModal('photo')" class="ot-chip" data-active="true">Quick add</button>
          <button type="button" onclick="openFieldDocsModal('notes')" class="ot-chip">Add note (${score.noteCount})</button>
          <button type="button" onclick="openFieldDocsModal('binder')" class="ot-chip">Print report</button>
        </div>
      </div>
    `;
  }

  const gapLookup = new Map();
  catalog.forEach((r) => {
    if (!gapLookup.has(r.itemId)) gapLookup.set(r.itemId, []);
    gapLookup.get(r.itemId).push(r);
  });

  const items = Object.values(dict).filter((it) => it && Array.isArray(it.gapIds) && it.gapIds.length > 0);
  const filteredItems = items.filter((it) => {
    if (!_gapsPaneOpenOnly) return true;
    const rows = gapLookup.get(it.id) || [];
    return rows.some((r) => r.status === "open" || r.status === "in_progress");
  });
  filteredItems.sort((a, b) => (a.id === activeId ? -1 : b.id === activeId ? 1 : 0));

  if (filteredItems.length === 0) {
    listBox.innerHTML = `<div class="insp-card"><div class="insp-prose">Everything in this view is verified. Open <strong>Library</strong> to add extra measurements or print your property report.</div></div>`;
    return;
  }

  const isSimpleGaps = typeof getUxMode !== "function" || getUxMode() === "simple";
  listBox.innerHTML = filteredItems.map((it) => {
    const rows = gapLookup.get(it.id) || [];
    const openRows = rows.filter((r) => r.status === "open" || r.status === "in_progress");
    const doneRows = rows.filter((r) => r.status === "verified" || r.status === "na");
    const firstOpen = openRows[0] || rows[0];
    const statusChipTxt = openRows.length === 0
      ? "Verified"
      : (isSimpleGaps ? `${openRows.length} to check` : `${_fdEsc(firstOpen.gapId)}${openRows.length > 1 ? " +" + (openRows.length - 1) : ""}`);
    return `
      <div class="insp-card" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" style="cursor:pointer; ${it.id === activeId ? 'border-color:var(--primary);' : ''}" onclick="selectItem('${_fdEsc(it.id)}', true)">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
          <strong style="font-size:13px;">${_fdEsc(it.name)}</strong>
          <span class="pc-state" data-tone="${openRows.length === 0 ? "ready" : "waiting"}">${statusChipTxt}</span>
        </div>
        <div class="insp-prose" style="margin-bottom:5px;">${_fdEsc(it.gapsSummary)}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;" onclick="event.stopPropagation()">
          <span style="font-size:12px; color:var(--muted-foreground);">${doneRows.length} of ${rows.length} checked</span>
          <div style="display:inline-flex; gap:4px;">
            <button type="button" class="ot-chip" onclick="openFieldDocsForTarget('${_fdEsc(it.id)}', 'gaps')">Verify</button>
            <button type="button" class="ot-chip" onclick="openFieldDocsForTarget('${_fdEsc(it.id)}', 'notes')">Add note</button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function toggleGapsPaneOpenOnly(flag) {
  _gapsPaneOpenOnly = !!flag;
  renderEnhancedGapsPane();
}

function openFieldDocsForTarget(targetId, tab) {
  _fdocPromptTarget = targetId || "ALL_OPEN";
  _fdocGapGroup = "ALL";
  _fdocGapQuery = "";
  openFieldDocsModal(tab || "gaps");
  if (tab === "notes") {
    const body = document.getElementById("fdoc-body");
    const sel = body?.querySelector("[data-fdoc-role='note-target']");
    if (sel && targetId) sel.value = targetId;
  }
}

function openFieldDocsModal(tab, subMode) {
  if (tab) setFieldDocsTab(tab, subMode);
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("library");
    return;
  }
  const m = document.getElementById("field-docs-modal");
  if (!m) return;
  m.style.display = "flex";
  renderFieldDocsModal();
}

function closeFieldDocsModal() {
  if (typeof setActiveWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "library") {
    setActiveWorkspace("3d");
    return;
  }
  const m = document.getElementById("field-docs-modal");
  if (m) m.style.display = "none";
}

function _normalizeFdocTab(tab) {
  if (!tab) return "photos";
  if (tab === "dossier" || tab === "report") return "binder";
  if (tab === "checklist") return "gaps";
  if (tab === "documents" || tab === "manuals") return "docs";
  if (tab === "intake" || tab === "quickadd") return "notes";
  if (tab === "timeline") {
    _fdocPhotosMode = "timeline";
    return "photos";
  }
  if (tab === "compare" || tab === "beforeafter") {
    _fdocPhotosMode = "compare";
    return "photos";
  }
  if (tab === "gallery") {
    _fdocPhotosMode = "gallery";
    return "photos";
  }
  return ["photos", "docs", "notes", "gaps", "binder"].includes(tab) ? tab : "photos";
}

function setFieldDocsTab(tab, subMode) {
  _fdocActiveTab = _normalizeFdocTab(tab);
  if (_fdocActiveTab === "photos" && subMode && ["gallery", "timeline", "compare"].includes(subMode)) {
    _fdocPhotosMode = subMode;
  }
  renderFieldDocsModal();
}

function setFdocPhotosModeUI(mode) {
  _fdocPhotosMode = ["gallery", "timeline", "compare"].includes(mode) ? mode : "gallery";
  _fdocActiveTab = "photos";
  renderFieldDocsModal();
}

function setFdocGalleryCatUI(cat) {
  _fdocGalleryCat = cat || "ALL";
  renderFieldDocsModal();
}

function onFdocGalleryQueryInput(val) {
  _fdocGalleryQuery = String(val || "");
  renderFieldDocsModal();
}

function refreshLibraryPhotosUI() {
  const bridge = _fdRoot().__pcMediaVaultBridge;
  if (bridge && typeof bridge.refreshPhotoVault === "function") {
    bridge.refreshPhotoVault(true);
  }
  renderFieldDocsModal();
}

function triggerLibraryAddPhotosUI() {
  const root = _fdRoot();
  if (typeof document !== "undefined") {
    const inp = document.querySelector("#fdoc-body [data-fdoc-role='add-photos-input']");
    if (inp && typeof inp.click === "function") {
      inp.click();
      return;
    }
  }
  if (typeof root.openDriveWorkspaceFolder === "function") {
    root.openDriveWorkspaceFolder();
  }
}

function onLibraryAddPhotosSelectedUI(inp) {
  const files = inp && inp.files ? Array.from(inp.files) : [];
  if (!files.length) return;
  const root = _fdRoot();
  if (_fdocPhotosMode !== "compare" && typeof root.__pcCloudUploadPhotos === "function") {
    root.__pcCloudUploadPhotos(files);
    inp.value = "";
    return;
  }
  if (_fdocPhotosMode !== "compare") {
    _fdocPhotosMode = "compare";
    renderFieldDocsModal();
  }
  if (typeof onBeforeAfterFileChange === "function") {
    onBeforeAfterFileChange("before", { files: [files[0]] });
    if (files[1]) onBeforeAfterFileChange("after", { files: [files[1]] });
  } else if (typeof handleDroppedFiles === "function") {
    handleDroppedFiles(files);
  }
}

function triggerLibraryAddDocsUI() {
  if (typeof document !== "undefined") {
    const inp = document.querySelector("#fdoc-body [data-fdoc-role='add-docs-input']");
    if (inp && typeof inp.click === "function") {
      inp.click();
      return;
    }
  }
  openLibraryDocsFolderUI();
}

function onLibraryAddDocsSelectedUI(inp) {
  const files = inp && inp.files ? Array.from(inp.files) : [];
  if (!files.length) return;
  const root = _fdRoot();
  if (typeof root.__pcCloudUploadDocuments === "function") {
    root.__pcCloudUploadDocuments(files);
  }
  inp.value = "";
}

function setFdocDocsFilterUI(cat, query) {
  if (cat !== undefined && cat !== null) _fdocDocCat = String(cat || "ALL");
  if (query !== undefined && query !== null) _fdocDocQuery = String(query || "");
  if (_fdocActiveTab === "docs") renderFieldDocsModal();
}

function onFdocDocsQueryInput(val) {
  _fdocDocQuery = String(val || "");
  renderFieldDocsModal();
}

function refreshLibraryDocsUI() {
  const bridge = _fdRoot().__pcMediaVaultBridge;
  if (bridge && typeof bridge.refreshDocVault === "function") {
    bridge.refreshDocVault(true);
  }
  renderFieldDocsModal();
}

function openLibraryDocsFolderUI() {
  const root = _fdRoot();
  const bridge = root.__pcMediaVaultBridge;
  if (bridge && bridge.hasTauri && typeof root.openDriveWorkspaceFolder === "function") {
    root.openDriveWorkspaceFolder();
    return;
  }
  if (typeof openPropertyHubModal === "function") {
    openPropertyHubModal("switch");
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Property Folder", "Connect or switch your local property folder in ParcelCraft Desktop to open files directly.", { hideFileActions: true });
  }
}

function syncFieldDocsContextualHeaderCta() {
  if (typeof document === "undefined") return;
  const cta = document.getElementById("btn-fdoc-primary");
  if (!cta) return;
  const isCloudWeb = Boolean(_fdRoot().__PARCELCRAFT_WEB_APP__);
  if (_fdocActiveTab === "photos") {
    cta.style.display = "";
    cta.textContent = "Add photos";
    cta.onclick = () => triggerLibraryAddPhotosUI();
  } else if (_fdocActiveTab === "docs") {
    cta.style.display = "";
    cta.textContent = isCloudWeb ? "Add document" : "Open docs folder";
    cta.onclick = () => (isCloudWeb ? triggerLibraryAddDocsUI() : openLibraryDocsFolderUI());
  } else if (_fdocActiveTab === "notes") {
    cta.style.display = "none";
  } else if (_fdocActiveTab === "gaps") {
    cta.style.display = "";
    cta.textContent = "Add item";
    cta.onclick = () => {
      const d = document.querySelector("#fdoc-body .fdoc-add-gap-form");
      if (d) {
        d.open = true;
        d.scrollIntoView({ block: "nearest" });
        const f = d.querySelector("input");
        if (f) f.focus();
      }
    };
  } else if (_fdocActiveTab === "binder") {
    cta.style.display = "";
    cta.textContent = "Export printable report";
    cta.onclick = () => exportPropertyDossierHtml();
  } else {
    cta.style.display = "none";
  }
}

function renderFieldDocsModal() {
  const body = document.getElementById("fdoc-body");
  if (!body) return;
  _fdocActiveTab = _normalizeFdocTab(_fdocActiveTab);

  if (typeof restoreDockedPanels === "function") restoreDockedPanels();
  syncFieldDocsContextualHeaderCta();

  const tabs = [
    ["photos", "fdoc-tab-photos"],
    ["docs", "fdoc-tab-docs"],
    ["notes", "fdoc-tab-notes"],
    ["gaps", "fdoc-tab-gaps"],
    ["binder", "fdoc-tab-binder"]
  ];
  tabs.forEach(([t, id]) => {
    const btn = document.getElementById(id);
    if (btn) btn.setAttribute("data-active", _fdocActiveTab === t ? "true" : "false");
  });

  const catalog = collectPropertyGapCatalog();
  const notes = getFieldNotesList();
  const score = computeDocumentationScorecard(catalog, notes);
  const badge = document.getElementById("fdoc-progress-badge");
  if (badge) {
    badge.className = "pc-hdr-meta";
    const metaTxt = score.totalGaps > 0
      ? `${score.pct}% complete · ${score.closedCount} of ${score.totalGaps} details confirmed`
      : (notes.length > 0 ? `${notes.length} ${notes.length === 1 ? "saved note" : "saved notes"}` : "");
    badge.textContent = metaTxt;
    badge.hidden = !metaTxt;
  }

  if (typeof setWorkspaceBreadcrumb === "function") {
    const tabLabels = {
      photos: "Photos",
      docs: "Documents",
      notes: "Notes",
      gaps: "Checklist",
      binder: "Report"
    };
    const crumbs = [
      { label: "Library", onClick: () => setFieldDocsTab("photos") },
      { label: tabLabels[_fdocActiveTab] || "Photos", onClick: () => setFieldDocsTab(_fdocActiveTab) }
    ];
    if (_fdocActiveTab === "photos") {
      const modeMap = { gallery: "Gallery", timeline: "Timeline", compare: "Compare" };
      crumbs.push({ label: modeMap[_fdocPhotosMode] || "Gallery" });
    }
    setWorkspaceBreadcrumb(crumbs);
  }

  if (_fdocActiveTab === "photos") {
    _renderFdocPhotosTab(body);
    return;
  }
  if (_fdocActiveTab === "docs") {
    _renderFdocDocsTab(body);
    return;
  }
  if (_fdocActiveTab === "gaps") {
    _renderFdocGapsTab(body, catalog, score);
  } else if (_fdocActiveTab === "notes") {
    _renderFdocNotesTab(body, catalog, notes);
  } else {
    _renderFdocBinderTab(body, catalog, notes, score);
  }
}

function _renderFdocPhotosTab(body) {
  const modeBarHtml = `<div class="seg-bar" role="group" aria-label="Photos view">
    <button type="button" class="seg-btn" data-active="${_fdocPhotosMode === "gallery"}" onclick="setFdocPhotosModeUI('gallery')">Gallery</button>
    <button type="button" class="seg-btn" data-active="${_fdocPhotosMode === "timeline"}" onclick="setFdocPhotosModeUI('timeline')">Timeline</button>
    <button type="button" class="seg-btn" data-active="${_fdocPhotosMode === "compare"}" onclick="setFdocPhotosModeUI('compare')">Compare</button>
  </div>`;

  let contentHtml = "";
  if (_fdocPhotosMode === "timeline") {
    contentHtml = typeof renderPhotoTimelineHtml === "function"
      ? renderPhotoTimelineHtml()
      : `<div class="pc-empty-state">Photo timeline is loading…</div>`;
  } else if (_fdocPhotosMode === "compare") {
    contentHtml = typeof renderBeforeAfterCompareHtml === "function"
      ? renderBeforeAfterCompareHtml()
      : `<div class="pc-empty-state">Before and after comparison is loading…</div>`;
  } else {
    contentHtml = typeof renderLibraryPhotoGalleryHtml === "function"
      ? renderLibraryPhotoGalleryHtml(_fdocGalleryCat, _fdocGalleryQuery)
      : `<div class="pc-empty-state">Photo gallery is loading…</div>`;
  }

  const headMeta = _fdocPhotosMode === "timeline"
    ? { title: "Photo timeline", desc: "Group workspace photos by camera month and apply building or trade tags in batch." }
    : (_fdocPhotosMode === "compare"
      ? { title: "Before and after", desc: "Choose any two local photos or drag an image onto the window to compare progress side by side." }
      : { title: "Property photos", desc: "Browse workspace photos, filter by trade or 3D pin status, and send shots to Before and after." });

  body.innerHTML = `<div class="pc-container-wide pc-stack">
    <input type="file" accept="image/*" multiple data-fdoc-role="add-photos-input" style="display:none;" onchange="onLibraryAddPhotosSelectedUI(this)" />
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">${headMeta.title}</h2>
        <p class="pc-set-desc">${headMeta.desc}</p>
      </div>
      <div class="pc-group-actions" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary" onclick="if(typeof exportShareSafePhotosZipUI==='function')exportShareSafePhotosZipUI()">Share photos (.zip)</button>
        ${modeBarHtml}
      </div>
    </div>
    ${contentHtml}
  </div>`;

  if (_fdocPhotosMode === "gallery" && typeof hydrateLibraryPhotoGalleryThumbs === "function") {
    hydrateLibraryPhotoGalleryThumbs(body);
  }
}

function _renderFdocDocsTab(body) {
  const root = _fdRoot();
  const bridge = root.__pcMediaVaultBridge;
  const hasTauriDocs = !!(bridge && bridge.hasTauri && typeof bridge.getDocsState === "function");
  const hasCloudDocs = !hasTauriDocs && typeof root.__pcCloudListDocs === "function";
  const cloudDocs = hasCloudDocs ? root.__pcCloudListDocs() : [];
  let rawDocs = [];
  let isSample = false;
  let isLoading = false;

  if (hasTauriDocs) {
    const dv = bridge.getDocsState();
    if (!dv.loaded && !dv.loading && typeof bridge.refreshDocVault === "function") {
      bridge.refreshDocVault(false);
    }
    isLoading = !!dv.loading;
    rawDocs = Array.isArray(dv.docs) ? dv.docs : [];
  } else if (hasCloudDocs && Array.isArray(cloudDocs) && cloudDocs.length > 0) {
    rawDocs = cloudDocs;
  } else {
    isSample = true;
    rawDocs = [
      { fileName: "Main_House_Furnace_Service_Manual.pdf", category: "Manuals", folder: "Documents/Manuals", ext: "PDF", sizeBytes: 2420000, modifiedSecs: 1786838400 },
      { fileName: "Well_Pump_Pressure_Tank_Warranty.pdf", category: "Warranties", folder: "Documents/Warranties", ext: "PDF", sizeBytes: 640000, modifiedSecs: 1785283200 },
      { fileName: "Parcel_Boundary_Survey_Notes.pdf", category: "Legal & Title", folder: "Documents/Legal", ext: "PDF", sizeBytes: 3180000, modifiedSecs: 1782864000 },
      { fileName: "Garage_Subpanel_Material_Receipt.pdf", category: "Receipts", folder: "Documents/Receipts", ext: "PDF", sizeBytes: 410000, modifiedSecs: 1787529600 },
      { fileName: "Property_Master_Dossier_Export.html", category: "Exports", folder: "Exports/Sheets", ext: "HTML", sizeBytes: 185000, modifiedSecs: 1787961600, actionType: "report" }
    ];
  }

  const docCats = ["ALL", "Manuals", "Warranties", "Projects", "Receipts", "Legal & Title", "Exports"];
  const q = _fdocDocQuery.trim().toLowerCase();
  const filtered = rawDocs.filter((d) => {
    if (_fdocDocCat !== "ALL" && String(d.category || "") !== _fdocDocCat) return false;
    if (!q) return true;
    return `${d.fileName || ""} ${d.folder || ""} ${d.relPath || ""} ${d.category || ""} ${d.ext || ""}`.toLowerCase().includes(q);
  });

  const icoRefresh = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`;
  const fmtBytes = (b) => (!b ? "0 KB" : (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`));
  const fmtDt = (secs) => {
    if (!secs) return "";
    const d = new Date(Number(secs) * 1000);
    return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
  };

  let rowsHtml = "";
  if (isLoading) {
    rowsHtml = `<div class="pc-sheet-empty">Indexing documents in your active property…</div>`;
  } else if (filtered.length === 0) {
    rowsHtml = `<div class="pc-sheet-empty">${rawDocs.length === 0
      ? "No PDFs, manuals, surveys, or exported sheets saved for this property yet."
      : `No documents match ${_fdocDocQuery.trim() ? `"${_fdEsc(_fdocDocQuery.trim())}"` : `category "${_fdEsc(_fdocDocCat)}"`}. <button type="button" class="pc-link-btn" onclick="setFdocDocsFilterUI('ALL', '')">Show all ${rawDocs.length} documents</button>`}</div>`;
  } else {
    rowsHtml = filtered.slice(0, 200).map((d) => {
      const dt = fmtDt(d.modifiedSecs);
      const relEsc = _fdEsc(String(d.relPath || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
      const idEsc = _fdEsc(String(d.mediaId || "").replace(/'/g, "\\'"));
      const actionsHtml = hasTauriDocs
        ? `<button type="button" class="btn-secondary" onclick="if(typeof openWorkspaceDocByPath==='function')openWorkspaceDocByPath('${relEsc}')">Open</button>
           <button type="button" class="pc-btn-ghost" onclick="if(typeof revealWorkspaceDocByPath==='function')revealWorkspaceDocByPath('${relEsc}')">Show in folder</button>`
        : (d.mediaId
          ? `<button type="button" class="btn-secondary" onclick="if(typeof window.__pcCloudOpenDoc==='function')window.__pcCloudOpenDoc('${idEsc}')">Open</button>
             <button type="button" class="pc-btn-ghost" onclick="if(typeof window.__pcCloudDeleteDoc==='function')window.__pcCloudDeleteDoc('${idEsc}')">Remove</button>`
          : (d.actionType === "report"
            ? `<button type="button" class="btn-secondary" onclick="exportPropertyDossierHtml()">Export report</button>`
            : `<button type="button" class="pc-btn-ghost" onclick="setFieldDocsTab('binder')">Include in report</button>`));
      return `
      <div class="pc-item-row">
        <div class="pc-item-main">
          <div class="pc-item-title-row">
            <span class="doc-ext">${_fdEsc(d.ext || "DOC")}</span>
            <strong class="pc-item-title">${_fdEsc(d.fileName)}</strong>
            <span class="pc-status-tag">${_fdEsc(d.category || "Document")}</span>
          </div>
          <div class="pc-item-meta pc-num">${_fdEsc(d.folder || "Documents")}${dt ? ` · ${dt}` : ""} · ${fmtBytes(d.sizeBytes)}</div>
        </div>
        <div class="pc-item-actions" style="display:inline-flex; gap:6px; align-items:center;">
          ${actionsHtml}
        </div>
      </div>`;
    }).join("");
  }

  body.innerHTML = `<div class="pc-container-wide pc-stack">
    <input type="file" accept=".pdf,.txt,.md,.csv,.json,.html,.svg,image/*" multiple data-fdoc-role="add-docs-input" style="display:none;" onchange="onLibraryAddDocsSelectedUI(this)" />
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Documents and manuals <span class="pc-sheet-count">${rawDocs.length}</span></h2>
        <p class="pc-set-desc">Equipment manuals, warranties, boundary surveys, receipts, and printable drawing sheets saved with your property.</p>
      </div>
      <div class="pc-group-actions">
        <span class="pc-status-tag">${isSample ? "Sample data" : `${rawDocs.length} saved`}</span>
      </div>
    </div>

    <div class="pc-sheet">
      <div class="pc-sheet-hdr" style="gap:8px;">
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          ${docCats.map((c) => {
            const cArg = _fdEsc(c.replace(/'/g, "\\'"));
            return `<button type="button" class="ot-chip" data-active="${_fdocDocCat === c ? "true" : "false"}" onclick="setFdocDocsFilterUI('${cArg}', null)">${c === "ALL" ? `All (${rawDocs.length})` : _fdEsc(c)}</button>`;
          }).join("")}
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <input type="text" aria-label="Search property documents" class="build-input" style="width:246px;" placeholder="Filter manuals or PDFs…" value="${_fdEsc(_fdocDocQuery)}" oninput="onFdocDocsQueryInput(this.value)" />
          <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="refreshLibraryDocsUI()" data-tip="Rescan documents folder" aria-label="Rescan documents folder">${icoRefresh}</button>
        </div>
      </div>
      ${rowsHtml}
    </div>
  </div>`;
}

function resetFdocGapFiltersUI() {
  _fdocGapFilter = "ALL";
  _fdocGapGroup = "ALL";
  _fdocGapQuery = "";
  renderFieldDocsModal();
}

function resetFdocGalleryFiltersUI() {
  _fdocGalleryCat = "ALL";
  _fdocGalleryQuery = "";
  renderFieldDocsModal();
}

function _renderFdocGapsTab(body, catalog, score) {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const groups = Array.from(new Set(catalog.map((r) => r.group))).sort();
  const q = _fdocGapQuery.trim().toLowerCase();
  const filtered = catalog.filter((r) => {
    if (_fdocGapFilter === "OPEN" && (r.status === "verified" || r.status === "na")) return false;
    if (_fdocGapFilter === "VERIFIED" && r.status !== "verified") return false;
    if (_fdocGapFilter === "NA" && r.status !== "na") return false;
    if (_fdocGapGroup !== "ALL" && r.group !== _fdocGapGroup) return false;
    if (q) {
      const hay = `${r.gapId} ${r.itemName} ${r.group} ${r.summary} ${r.capturedValue} ${r.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const groupCards = Object.values(score.byGroup)
    .sort((a, b) => a.pct - b.pct)
    .map((g) => `
      <div class="pc-metric-cell" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" style="cursor:pointer; ${(_fdocGapGroup === g.group) ? "background:var(--sidebar-active);" : ""}" onclick="onFdocGapGroupSelect('${_fdEsc(g.group)}')">
        <div style="display:flex; justify-content:space-between; font-size:var(--pc-fs-sm); margin-bottom:4px;">
          <strong style="font-weight:600; color:var(--foreground);">${_fdEsc(g.group)}</strong>
          <span style="font-weight:600; font-variant-numeric:tabular-nums;">${g.pct}%</span>
        </div>
        <div style="height:4px; border-radius:2px; background:var(--surface-subtle, var(--muted)); overflow:hidden;">
          <div style="height:100%; width:${g.pct}%; background:var(--primary);"></div>
        </div>
        <div class="pc-metric-sub" style="margin-top:4px; font-variant-numeric:tabular-nums;">${g.open} left · ${g.verified + g.na}/${g.total} done</div>
      </div>
    `).join("");

  const rowsHtml = filtered.length === 0
    ? (catalog.length === 0
      ? `<div class="pc-sheet-empty">Nothing to confirm yet. As you add buildings, utilities, and equipment, details worth measuring or photographing will appear here. You can also add your own item.</div>`
      : `<div class="pc-sheet-empty">No items match these filters. <button type="button" class="pc-link-btn" onclick="resetFdocGapFiltersUI()">Show all ${catalog.length} items</button></div>`)
    : filtered.map((r) => `
      <div class="pc-list-row" data-gap-key="${_fdEsc(r.id)}" style="flex-direction:column; align-items:stretch; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div>
            ${!isSimple ? `<span class="gap-chip" style="margin-right:6px;">${_fdEsc(r.gapId)}</span>` : ""}
            <strong style="font-size:0.95rem; font-weight:600;">${_fdEsc(r.itemName)}</strong>
            <span class="equip-meta"> &middot; ${_fdEsc(r.group)}</span>
          </div>
          <div style="display:inline-flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <select aria-label="Checklist status for ${_fdEsc(r.itemName)}" class="build-select" style="width:148px;" onchange="updateGapRecordState('${_fdEsc(r.id)}', { status: this.value })">
              <option value="open" ${r.status === "open" ? "selected" : ""}>To check</option>
              <option value="in_progress" ${r.status === "in_progress" ? "selected" : ""}>In progress</option>
              <option value="verified" ${r.status === "verified" ? "selected" : ""}>Verified</option>
              <option value="na" ${r.status === "na" ? "selected" : ""}>Not applicable</option>
            </select>
            <button type="button" class="pc-btn-ghost" onclick="flyToGapZone('${_fdEsc(r.itemId)}')">${isSimple ? "Show in 3D" : "Fly 3D"}</button>
            ${r.isCustom ? `<button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteCustomDataGapUI('${_fdEsc(r.gapId)}')" aria-label="Remove checklist item ${_fdEsc(r.itemName)}">Remove</button>` : ""}
          </div>
        </div>
        <div style="font-size:var(--pc-fs-sm); color:var(--muted-foreground);">${_fdEsc(r.summary)}</div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px;">
          <input type="text" aria-label="Saved answer or measurement for ${_fdEsc(r.itemName)}" class="build-input" placeholder="Saved answer or measurement (e.g., 200A panel, 4-inch slab)" value="${_fdEsc(r.capturedValue)}" onchange="updateGapRecordState('${_fdEsc(r.id)}', { capturedValue: this.value })" />
          <input type="text" aria-label="Note or photo reference for ${_fdEsc(r.itemName)}" class="build-input" placeholder="Note or photo reference…" value="${_fdEsc(r.note)}" onchange="updateGapRecordState('${_fdEsc(r.id)}', { note: this.value })" />
        </div>
      </div>
    `).join("");

  const addGapFormHtml = `
    <details class="pc-form-card fdoc-add-gap-form">
      <summary class="pc-form-summary"><span>Add item to check</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
      <div class="pc-form-body">
        <div class="pc-form-grid">
          <label class="pc-field">Item code *<input type="text" class="build-input fg-id" placeholder="e.g., CHK-101" /></label>
          <label class="pc-field">Building or room<input type="text" class="build-input fg-target" placeholder="e.g., Main House / Basement" /></label>
          <label class="pc-field">Category<input type="text" class="build-input fg-group" value="Property check" placeholder="Category" /></label>
          <label class="pc-field" style="grid-column:span 2;">What needs to be measured or checked? *<input type="text" class="build-input fg-summary" placeholder="Describe what to measure, photograph, or verify" /></label>
        </div>
        <div class="pc-form-actions">
          <button type="button" class="btn-primary" onclick="submitAddCustomGapUI(this)">Add item</button>
        </div>
      </div>
    </details>`;

  body.innerHTML = `<div class="pc-container">
    ${groupCards ? `<div class="pc-metric-strip">${groupCards}</div>` : ""}
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Property checklist <span class="pc-sheet-count">${score.totalGaps}</span></h2>
        <p class="pc-set-desc">Measurements, labels, and photos that make your plans and estimates accurate.</p>
      </div>
      <div class="pc-group-actions">
        <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportFieldGapsCsv()" data-tip="Export checklist CSV" aria-label="Export checklist CSV"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
      </div>
    </div>
    <div class="pc-sheet">
      <div class="pc-sheet-hdr" style="gap:8px;">
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button type="button" class="ot-chip" data-active="${_fdocGapFilter === "ALL" ? "true" : "false"}" onclick="onFdocGapFilterSelect('ALL')">All (${score.totalGaps})</button>
          <button type="button" class="ot-chip" data-active="${_fdocGapFilter === "OPEN" ? "true" : "false"}" onclick="onFdocGapFilterSelect('OPEN')">To check (${score.openCount + score.inProgressCount})</button>
          <button type="button" class="ot-chip" data-active="${_fdocGapFilter === "VERIFIED" ? "true" : "false"}" onclick="onFdocGapFilterSelect('VERIFIED')">Verified (${score.verifiedCount})</button>
          <button type="button" class="ot-chip" data-active="${_fdocGapFilter === "NA" ? "true" : "false"}" onclick="onFdocGapFilterSelect('NA')">Not applicable (${score.naCount})</button>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <select aria-label="Filter checklist by category" class="build-select" style="width:175px;" onchange="onFdocGapGroupSelect(this.value, true)">
            <option value="ALL">All categories</option>
            ${groups.map((g) => `<option value="${_fdEsc(g)}" ${_fdocGapGroup === g ? "selected" : ""}>${_fdEsc(g)}</option>`).join("")}
          </select>
          <input type="text" aria-label="Search checklist items" class="build-input" style="width:200px;" placeholder="Filter items" value="${_fdEsc(_fdocGapQuery)}" oninput="onFdocGapQueryInput(this.value)" />
        </div>
      </div>
      ${rowsHtml}
    </div>
    ${addGapFormHtml}
  </div>`;
}

function _renderFdocNotesTab(body, catalog, notes) {
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const dict = _getSourceItemsDict();
  const activeId = (typeof state !== "undefined" && state.selectedId) ? state.selectedId : Object.keys(dict)[0];
  const itemOptions = Object.values(dict)
    .map((it) => {
      const baseName = it.id === "site_ground" && isSimple
        ? "Whole property"
        : String(it.name || it.id).replace(/\s*\(\d+\s*ft\s*[×x]\s*\d+\s*ft\)\s*$/i, "");
      const optLabel = (!isSimple && it.group) ? `${baseName} (${it.group})` : baseName;
      return `<option value="${_fdEsc(it.id)}" ${it.id === activeId ? "selected" : ""}>${_fdEsc(optLabel)}</option>`;
    })
    .join("");
  const openGaps = catalog.filter((r) => r.status === "open" || r.status === "in_progress");
  const promptText = buildGeminiPhoneCapturePrompt(_fdocPromptTarget, catalog);
  const promptScopes = Array.from(new Set(openGaps.map((r) => r.itemId))).map((id) => {
    const it = dict[id];
    return `<option value="${_fdEsc(id)}" ${_fdocPromptTarget === id ? "selected" : ""}>${_fdEsc(it ? it.name : id)}</option>`;
  }).join("");

  const q = _fdocNoteQuery.trim().toLowerCase();
  const filteredNotes = notes.filter((n) => {
    if (!q) return true;
    return `${n.targetName} ${n.category} ${n.gapId} ${n.text} ${n.createdAt}`.toLowerCase().includes(q);
  });

  const notesRows = filteredNotes.length === 0
    ? (notes.length > 0
      ? `<div class="pc-sheet-empty">No saved notes match "${_fdEsc(_fdocNoteQuery.trim())}". <button type="button" class="pc-link-btn" onclick="onFdocNoteQueryInput('')">Show all ${notes.length} notes</button></div>`
      : `<div class="pc-sheet-empty">No property notes saved yet. Add a measurement, photo note, or inspection reminder above — saved automatically to your property folder.</div>`)
    : filteredNotes.map((n) => `
      <div class="pc-item-row">
        <div class="pc-item-main">
          <div class="pc-item-title-row">
            <strong class="pc-item-title">${_fdEsc(n.targetName || n.targetId)}</strong>
            <span class="pc-status-tag">${_fdEsc(n.category)}</span>
            ${(!isSimple && n.gapId) ? `<span class="gap-chip">${_fdEsc(n.gapId)}</span>` : ""}
            <span class="equip-meta" style="font-variant-numeric:tabular-nums;">${_fdEsc(n.createdAt || "")}</span>
          </div>
          <div class="pc-item-meta" style="color:var(--foreground);">${_fdEsc(n.text)}</div>
        </div>
        <div class="pc-item-actions" style="display:inline-flex; gap:4px;">
          ${n.camera
            ? `<button type="button" class="pc-btn-ghost" onclick="flyToFieldNoteCamera('${_fdEsc(n.id)}')">Show in 3D</button>`
            : `<button type="button" class="pc-btn-ghost" onclick="flyToGapZone('${_fdEsc(n.targetId)}')">Show in 3D</button>`}
          <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteFieldNoteRecord('${_fdEsc(n.id)}')" aria-label="Delete note on ${_fdEsc(n.targetName || n.targetId)}">Delete</button>
        </div>
      </div>
    `).join("");

  const icoCopy = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  const icoDl = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

  body.innerHTML = `<div class="pc-container">
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Field notes <span class="pc-sheet-count">${notes.length}</span></h2>
        <p class="pc-set-desc">Record room measurements, breaker labels, water pressure readings, and site observations.</p>
      </div>
    </div>

    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(330px, 1fr)); gap:16px; align-items:start;">
      <div class="pc-set-card">
        <div class="pc-card-head"><h3 class="pc-card-title">Add a property note or measurement</h3></div>
        <div style="padding:14px 16px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <label class="pc-field">Building or area<select data-fdoc-role="note-target" class="build-select">${itemOptions}</select></label>
            <label class="pc-field">Note type<select data-fdoc-role="note-cat" class="build-select">
              <option value="Measurement">Measurement</option>
              <option value="Photo Check">Photo note</option>
              <option value="Utility Trace">Utility note</option>
              <option value="Safety / Hazard">Safety note</option>
              <option value="Material / Spec">Material or model number</option>
              <option value="WBS Field Note">Project note</option>
            </select></label>
          </div>
          <label class="pc-field">Link to checklist item (optional)
            <select data-fdoc-role="note-gap" class="build-select">
              <option value="">None</option>
              ${openGaps.slice(0, 60).map((g) => `<option value="${_fdEsc(g.gapId)}">${_fdEsc(isSimple ? `${g.itemName} — ${g.summary.slice(0, 48)}` : `${g.gapId} — ${g.itemName}`)}</option>`).join("")}
            </select>
          </label>
          <label style="display:inline-flex; align-items:center; gap:8px; font-size:var(--pc-fs-sm); cursor:pointer;">
            <input data-fdoc-role="note-cam" type="checkbox" checked />
            <span>Save current 3D camera angle with this note</span>
          </label>
          <label class="pc-field">Observation or measurement *
            <textarea data-fdoc-role="note-text" class="build-input" style="width:100%; min-height:78px; resize:vertical;" placeholder="Write down measurements, breaker numbers, water pressure, model numbers, or photo notes"></textarea>
          </label>
        </div>
        <div class="pc-card-foot" style="justify-content:space-between;">
          <span class="equip-meta">Saved automatically to your property folder</span>
          <button type="button" class="btn-primary" onclick="submitNewFieldNote()">Save note</button>
        </div>
      </div>

      <div class="pc-set-card">
        <div class="pc-card-head">
          <h3 class="pc-card-title">Phone walkthrough prompt</h3>
          <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="copyGeminiPhonePrompt()" data-tip="Copy prompt" aria-label="Copy prompt">${icoCopy}</button>
        </div>
        <div style="padding:14px 16px; display:flex; flex-direction:column; gap:12px;">
          <label class="pc-field">Focus area
            <select class="build-select" onchange="onFdocPromptTargetChange(this.value)">
              <option value="ALL_OPEN" ${_fdocPromptTarget === "ALL_OPEN" ? "selected" : ""}>All remaining items (${openGaps.length})</option>
              ${promptScopes}
            </select>
          </label>
          <textarea data-fdoc-role="gemini-prompt" aria-label="Phone walkthrough checklist prompt" readonly class="build-input" style="width:100%; min-height:248px; padding:10px 12px; font-size:var(--pc-fs-xs); line-height:1.55; resize:vertical;">${_fdEsc(promptText)}</textarea>
        </div>
      </div>
    </div>

    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <span class="pc-sheet-title">Saved property notes <span class="pc-sheet-count">${filteredNotes.length}</span></span>
        <div style="display:flex; align-items:center; gap:8px;">
          <input type="text" aria-label="Search saved notes" class="build-input" style="width:220px;" placeholder="Filter notes" value="${_fdEsc(_fdocNoteQuery)}" oninput="onFdocNoteQueryInput(this.value)" />
          ${notes.length > 0 ? `<button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportFieldNotesCsv()" data-tip="Export notes CSV" aria-label="Export notes CSV">${icoDl}</button>` : ""}
        </div>
      </div>
      ${notesRows}
    </div>
  </div>`;
}

function _renderFdocBinderTab(body, catalog, notes, score) {
  const prof = _fdProfile();
  const dispPropName = typeof getDisplayPropertyName === "function" ? getDisplayPropertyName(prof) : (prof.name || "My Property");
  const zoneCount = Object.keys(_getSourceItemsDict()).filter((k) => k !== "site_ground").length;
  const icoPrint = `<svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`;
  const icoCsv = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg>`;
  const icoDl = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const hasChecklistItems = score.totalGaps > 0;
  const progressDesc = hasChecklistItems ? `checklist progress (${score.pct}% complete)` : "checklist records";
  body.innerHTML = `<div class="pc-container">
    <div class="pc-group-head">
      <div>
        <h2 class="pc-set-group-title">Printable property report</h2>
        <p class="pc-set-desc">Export verified specifications, ${progressDesc}, climate settings, and saved notes for contractors, lenders, or your home binder.</p>
      </div>
      <div class="pc-group-actions">
        <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportFieldGapsCsv()" data-tip="Export checklist CSV" aria-label="Export checklist CSV">${icoCsv}</button>
        <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportFieldNotesCsv()" data-tip="Export field notes CSV" aria-label="Export field notes CSV">${icoDl}</button>
      </div>
    </div>

    <div class="pc-metric-strip">
      <div class="pc-metric-cell">
        <div class="pc-metric-lbl">Checklist progress</div>
        <div class="pc-metric-val">${hasChecklistItems ? `${score.pct}%` : "No items yet"}</div>
        <div class="pc-metric-sub">${hasChecklistItems ? `${score.verifiedCount} verified · ${score.openCount} to check · ${score.totalGaps} total` : "Add items in Checklist to track field verification"}</div>
      </div>
      <div class="pc-metric-cell">
        <div class="pc-metric-lbl">Saved property notes</div>
        <div class="pc-metric-val">${notes.length}</div>
        <div class="pc-metric-sub">Saved automatically to your property folder</div>
      </div>
      <div class="pc-metric-cell">
        <div class="pc-metric-lbl">Buildings and areas</div>
        <div class="pc-metric-val">${zoneCount}</div>
        <div class="pc-metric-sub">${Number(prof.acreage || 0).toFixed(2)} acres · ${Number(prof.climateSnowPsf || 35)} psf snow load</div>
      </div>
    </div>

    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <span class="pc-sheet-title">Included in the printable report</span>
      </div>
      <div style="padding:14px 16px;">
        <dl class="pc-facts pc-facts-wide">
          <div>
            <dt>Property summary</dt>
            <dd>${_fdEsc(dispPropName)}${(prof.parcelId && !/^00-00-000?-000$/.test(String(prof.parcelId).trim())) ? ` · ${_fdEsc(prof.parcelId)}` : ""} · ${Number(prof.acreage || 0).toFixed(2)} acres</dd>
          </div>
          <div>
            <dt>Climate and safety</dt>
            <dd>${Number(prof.climateSnowPsf || 35)} psf ground snow load · ${Number(prof.climateFrostIn || 36)}-inch frost depth${prof.safetyNotes ? ` · ${_fdEsc(prof.safetyNotes)}` : ""}</dd>
          </div>
          <div>
            <dt>Buildings and checklist</dt>
            <dd>${zoneCount} buildings and site areas · ${catalog.length} checklist items with confirmed measurements</dd>
          </div>
          <div>
            <dt>Records and history</dt>
            <dd>${notes.length} field notes plus utility accounts, water and soil lab reports, receipts, and property history</dd>
          </div>
        </dl>
      </div>
    </div>
  </div>`;
}

function onFdocGapFilterSelect(val) {
  _fdocGapFilter = val || "ALL";
  renderFieldDocsModal();
}

function onFdocGapGroupSelect(val, exactOnly) {
  if (!exactOnly && _fdocGapGroup === val) {
    _fdocGapGroup = "ALL";
  } else {
    _fdocGapGroup = val || "ALL";
  }
  renderFieldDocsModal();
}

function onFdocGapQueryInput(val) {
  _fdocGapQuery = String(val || "");
  renderFieldDocsModal();
}

function onFdocNoteQueryInput(val) {
  _fdocNoteQuery = String(val || "");
  renderFieldDocsModal();
}

function onFdocPromptTargetChange(val) {
  _fdocPromptTarget = val || "ALL_OPEN";
  renderFieldDocsModal();
}

function flyToGapZone(itemId) {
  if (typeof focusItemIn3DWorkspace === "function") {
    focusItemIn3DWorkspace(itemId, { inspectorTab: "gaps" });
    return;
  }
  closeFieldDocsModal();
  if (typeof selectItem === "function") selectItem(itemId, true);
}

function submitNewFieldNote() {
  const body = document.getElementById("fdoc-body");
  if (!body) return;
  const targetSel = body.querySelector("[data-fdoc-role='note-target']");
  const catSel = body.querySelector("[data-fdoc-role='note-cat']");
  const gapSel = body.querySelector("[data-fdoc-role='note-gap']");
  const camChk = body.querySelector("[data-fdoc-role='note-cam']");
  const txtEl = body.querySelector("[data-fdoc-role='note-text']");

  const text = String(txtEl ? txtEl.value : "").trim();
  if (!text) return;

  const dict = _getSourceItemsDict();
  const targetId = String(targetSel ? targetSel.value : "site_ground");
  const targetName = dict[targetId] ? dict[targetId].name : targetId;
  const category = String(catSel ? catSel.value : "Measurement");
  const gapId = String(gapSel ? gapSel.value : "").trim();
  const includeCam = !!(camChk && camChk.checked);
  const nowDate = new Date().toISOString().slice(0, 10);

  let camera = null;
  if (includeCam && typeof state !== "undefined" && state.target) {
    camera = {
      target: { x: state.target.x, y: state.target.y, z: state.target.z },
      az: state.az,
      el: state.el,
      dist: state.dist,
      ortho: !!state.ortho
    };
  }

  const record = {
    id: `FN-${Date.now().toString(36).toUpperCase()}`,
    targetId,
    targetName,
    category,
    gapId,
    text,
    camera,
    createdAt: nowDate
  };

  const next = [record, ...getFieldNotesList()];
  saveFieldNotesList(next);

  const mdLines = [
    `## ${nowDate} | ${targetName} (${category})${gapId ? ` [${gapId}]` : ""}`,
    `- **Note ID:** \`${record.id}\``,
    `- **Observation:** ${text}`
  ];
  if (camera) {
    mdLines.push(`- **3D Camera View:** target (${camera.target.x.toFixed(1)}, ${camera.target.y.toFixed(1)}, ${camera.target.z.toFixed(1)}) az=${camera.az.toFixed(2)} dist=${camera.dist.toFixed(1)}`);
  }
  const root = _fdRoot();
  if (typeof root.__appendFieldCaptureMd === "function") {
    root.__appendFieldCaptureMd(mdLines.join("\n"));
  }

  renderEnhancedGapsPane();
  renderFieldDocsModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Note Saved", `${targetName} — saved to your property library`, { hideFileActions: true });
  }
}

function deleteFieldNoteRecord(noteId) {
  const next = getFieldNotesList().filter((n) => n.id !== noteId);
  saveFieldNotesList(next);
  renderEnhancedGapsPane();
  renderFieldDocsModal();
}

function flyToFieldNoteCamera(noteId) {
  const note = getFieldNotesList().find((n) => n.id === noteId);
  if (!note) return;
  if (typeof focusItemIn3DWorkspace === "function") {
    focusItemIn3DWorkspace(note.targetId, { inspectorTab: "gaps", camera: note.camera || null, label: note.targetName || note.targetId });
    return;
  }
  closeFieldDocsModal();
  if (note.targetId && typeof selectItem === "function") {
    selectItem(note.targetId, !note.camera);
  }
  if (note.camera && typeof startFlight === "function") {
    startFlight(note.camera, 420);
  }
}

function copyGeminiPhonePrompt() {
  const body = document.getElementById("fdoc-body");
  const ta = body?.querySelector("[data-fdoc-role='gemini-prompt']");
  const txt = ta ? ta.value : buildGeminiPhoneCapturePrompt(_fdocPromptTarget);
  if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).catch(() => {});
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Gemini Phone Prompt Copied", "Paste into Gemini mobile app with photos/voice notes.", { hideFileActions: true });
  }
}

function exportFieldGapsCsv() {
  const catalog = collectPropertyGapCatalog();
  const lines = [["GapId", "Status", "ItemId", "StructureOrZone", "Group", "CapturedValue", "Note", "Summary", "UpdatedAt"].join(",")];
  catalog.forEach((r) => {
    lines.push([
      _fdCsvCell(r.gapId),
      _fdCsvCell(r.status),
      _fdCsvCell(r.itemId),
      _fdCsvCell(r.itemName),
      _fdCsvCell(r.group),
      _fdCsvCell(r.capturedValue),
      _fdCsvCell(r.note),
      _fdCsvCell(r.summary),
      _fdCsvCell(r.updatedAt)
    ].join(","));
  });
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_fdPropSlug()}_Data_Gaps_Status.csv`, lines.join("\n"), "BOM");
  }
}

function exportFieldNotesCsv() {
  const notes = getFieldNotesList();
  const lines = [["NoteId", "Date", "Category", "TargetId", "TargetName", "GapId", "Observation"].join(",")];
  notes.forEach((n) => {
    lines.push([
      _fdCsvCell(n.id),
      _fdCsvCell(n.createdAt),
      _fdCsvCell(n.category),
      _fdCsvCell(n.targetId),
      _fdCsvCell(n.targetName),
      _fdCsvCell(n.gapId),
      _fdCsvCell(n.text)
    ].join(","));
  });
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_fdPropSlug()}_Field_Notes.csv`, lines.join("\n"), "BOM");
  }
}

function exportPropertyDossierHtml(opts) {
  const o = opts || {};
  if (!o.skipPrivacyDialog && typeof document !== "undefined" && document.getElementById("export-privacy-modal") && typeof openExportPrivacyDialog === "function") {
    openExportPrivacyDialog("property_dossier", o);
    return null;
  }
  const html = buildPropertyMasterDossierHtml(o);
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(`${_fdPropSlug()}_Property_Dossier.html`, html, "text/html", "Sheets");
  }
  return true;
}

function submitAddCustomGapUI(btnEl) {
  const form = btnEl ? btnEl.closest(".fdoc-add-gap-form") : document.querySelector("#fdoc-body .fdoc-add-gap-form");
  if (!form) return;
  const gapId = String(form.querySelector(".fg-id")?.value || "").trim();
  const summary = String(form.querySelector(".fg-summary")?.value || "").trim();
  if (!gapId || !summary) return;
  addCustomDataGap({
    gapId,
    targetName: form.querySelector(".fg-target")?.value || "Property Field Check",
    group: form.querySelector(".fg-group")?.value || "Field Check",
    summary
  });
  renderFieldDocsModal();
  renderEnhancedGapsPane();
}

function deleteCustomDataGapUI(gapId) {
  const prev = getCustomGapsList().find(g => g && (g.gapId === gapId || g.id === gapId));
  deleteCustomDataGap(gapId);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.title || gapId,
      undo: () => {
        const list = getCustomGapsList().slice();
        if (!list.some(g => g && g.id === snap.id)) list.push(snap);
        saveCustomGapsList(list, true);
        renderFieldDocsModal();
        renderEnhancedGapsPane();
      },
      redo: () => {
        deleteCustomDataGap(gapId);
        renderFieldDocsModal();
        renderEnhancedGapsPane();
      }
    });
  }
  renderFieldDocsModal();
  renderEnhancedGapsPane();
}

if (typeof window !== "undefined") {
  window.__refreshLibraryVaultView = () => {
    const m = document.getElementById("field-docs-modal");
    if (m && m.style.display === "flex" && (_fdocActiveTab === "photos" || _fdocActiveTab === "docs")) {
      renderFieldDocsModal();
    }
  };
  window.__pcFieldDocsApi = {
    FALLBACK_GAP_ITEMS,
    getGapStateList,
    saveGapStateList,
    getCustomGapsList,
    saveCustomGapsList,
    addCustomDataGap,
    deleteCustomDataGap,
    getFieldNotesList,
    saveFieldNotesList,
    collectPropertyGapCatalog,
    computeDocumentationScorecard,
    updateGapRecordState,
    buildGeminiPhoneCapturePrompt,
    buildPropertyMasterDossierHtml,
    renderEnhancedGapsPane,
    openFieldDocsModal,
    closeFieldDocsModal,
    setFieldDocsTab,
    setFdocPhotosModeUI,
    setFdocGalleryCatUI,
    resetFdocGalleryFiltersUI,
    setFdocDocsFilterUI,
    resetFdocGapFiltersUI,
    syncFieldDocsContextualHeaderCta,
    renderFieldDocsModal
  };
}
