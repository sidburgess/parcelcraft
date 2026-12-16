// ============================================================================
// PART 7: PROPERTY DOCUMENTATION & FIELD CAPTURE WORKBENCH
//   - Room & Building Data-Gap Burndown Scorecard (DataGapsState.json)
//   - Timestamped Field Capture Notes + Camera Viewpoints (FieldCaptureNotes.json)
//   - Append-Only Markdown Field Log (00 - Overview & Master Index/Field_Capture_Log.md)
//   - Tailored Gemini Phone Capture Prompt Builder & Printable Property Dossier HTML
// ============================================================================

const GAP_STATE_STORAGE_KEY = "prp0011_gap_state_v1";
const FIELD_NOTES_STORAGE_KEY = "prp0011_field_notes_v1";

const FALLBACK_GAP_ITEMS = {
  site_elec: {
    id: "site_elec",
    name: "GLE Overhead Primary & Meters",
    group: "Utilities & MEP",
    gapIds: ["GAP-017", "GAP-019", "GAP-020"],
    gapsSummary: "Dual GLE accounts verified (GAP-016 closed). Trace which middle barns feed off MTR-01 vs MTR-02.",
    sources: "GLE Meter #609501002 & #609501003 · 2026-12 Photos"
  },
  str_02: {
    id: "str_02",
    name: "STR-02 Building 4 (40x50)",
    group: "Outbuildings",
    gapIds: ["GAP-003", "GAP-004", "GAP-005", "GAP-006", "GAP-007"],
    gapsSummary: "Verify sub-panel amperage, slab drain outfall routing, Amana LP BTU rating & attic truss spacing.",
    sources: "VERIFIED 40x50 Footprint · Amana LP Furnace"
  },
  str_03: {
    id: "str_03",
    name: "STR-03 Building 1 (52x192)",
    group: "Outbuildings",
    gapIds: ["GAP-023", "GAP-046", "GAP-047"],
    gapsSummary: "Verify interior concrete slab/dirt zones, center-post BLD-05 hydrant flow & door framing heights.",
    sources: "GIS-ORTHO 52x192 · BLD-05 Water Map"
  },
  str_07: {
    id: "str_07",
    name: "STR-07 Building 6 Shop (48x153)",
    group: "Outbuildings",
    gapIds: ["GAP-023", "GAP-031", "GAP-032", "GAP-033"],
    gapsSummary: "Document shop electrical sub-panel amperage, concrete slab control joints & BLD-07 shutoff valve.",
    sources: "GIS-ORTHO 48x153 · Slab Verified"
  },
  house_basement: {
    id: "house_basement",
    name: "STR-01 Basement Storage 1 & MEP Core",
    group: "STR-01 House",
    gapIds: ["GAP-064", "GAP-060", "GAP-036", "GAP-037"],
    gapsSummary: "Verify Federal Pacific Stab-Lok main feeder gauge, furnace plenum static pressure & joist clear span.",
    sources: "2026-12-05 Photos · Condensing Furnace #2"
  },
  paddocks: {
    id: "paddocks",
    name: "Rotational Paddocks & Fencing",
    group: "Site & Pastures",
    gapIds: ["GAP-053", "GAP-054", "GAP-055", "GAP-057"],
    gapsSummary: "Record fence energizer location & joule rating, gate widths & seasonal water riser winterization caps.",
    sources: "Antrim GIS Ortho · Pasture Water Runs"
  }
};

let _fdocActiveTab = "gaps"; // "gaps" | "notes" | "binder"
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

function getGapStateList() {
  const root = _fdRoot();
  if (!Array.isArray(root.__dataGapsState)) {
    try {
      const saved = JSON.parse(localStorage.getItem(GAP_STATE_STORAGE_KEY) || "[]");
      root.__dataGapsState = Array.isArray(saved) ? saved : [];
    } catch (e) {
      root.__dataGapsState = [];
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
  try {
    localStorage.setItem(GAP_STATE_STORAGE_KEY, JSON.stringify(clean));
  } catch (e) {}
  if (typeof root.__persistGapState === "function") {
    root.__persistGapState(clean);
  }
  return clean;
}

function getFieldNotesList() {
  const root = _fdRoot();
  if (!Array.isArray(root.__fieldCaptureNotes)) {
    try {
      const saved = JSON.parse(localStorage.getItem(FIELD_NOTES_STORAGE_KEY) || "[]");
      root.__fieldCaptureNotes = Array.isArray(saved) ? saved : [];
    } catch (e) {
      root.__fieldCaptureNotes = [];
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
  try {
    localStorage.setItem(FIELD_NOTES_STORAGE_KEY, JSON.stringify(clean));
  } catch (e) {}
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
  return globalItems || FALLBACK_GAP_ITEMS;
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
  Object.values(dict).forEach((it) => {
    if (!it || !Array.isArray(it.gapIds) || it.gapIds.length === 0) return;
    const itemId = String(it.id || "");
    const itemName = String(it.name || itemId);
    const group = String(it.group || "Property");
    it.gapIds.forEach((gid) => {
      const gapId = String(gid || "").trim();
      if (!gapId) return;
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
        updatedAt: String((st && st.updatedAt) || "")
      });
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
  const row = catalog.find((r) => r.id === key);
  if (!row) return getGapStateList();

  const nextList = getGapStateList().slice();
  const idx = nextList.findIndex((x) => x.id === key);
  const base = idx >= 0 ? { ...nextList[idx] } : { id: key, gapId: row.gapId, itemId: row.itemId, itemName: row.itemName };
  const merged = {
    ...base,
    ...patch,
    id: key,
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

function buildGeminiPhoneCapturePrompt(targetKey, catalog) {
  const rows = Array.isArray(catalog) ? catalog : collectPropertyGapCatalog();
  const key = String(targetKey || "ALL_OPEN");
  const filtered = rows.filter((r) => {
    if (r.status === "verified" || r.status === "na") return false;
    if (key === "ALL_OPEN") return true;
    return r.itemId === key || r.group === key;
  });
  const targetLabel = key === "ALL_OPEN"
    ? "All Remaining Open Gaps (7214 S M-66 Hwy)"
    : (filtered[0]?.itemName || filtered[0]?.group || key);

  const uniqueGaps = [];
  const seen = new Set();
  filtered.forEach((r) => {
    const k = `${r.gapId}::${r.itemName}`;
    if (seen.has(k)) return;
    seen.add(k);
    uniqueGaps.push(`- ${r.gapId} (${r.itemName}): ${r.summary}`);
  });

  const checklistLines = uniqueGaps.length > 0
    ? uniqueGaps.slice(0, 18).join("\n")
    : "- All cataloged gaps for this scope are already marked Verified! Record any new measurements, serial plates, or framing notes observed on-site.";

  return [
    `Focus Scope: ${targetLabel} — 7214 S M-66 Hwy (Mancelona, MI 49659)`,
    `Read my Google Sheet "Property Data Gaps Tracker — 7214 S M-66 Hwy" in Google Drive along with these field photos / voice notes.`,
    `Please extract exact measurements, panel/equipment model numbers, wire gauges, pipe materials, and clearances for these Open GAP-IDs:`,
    checklistLines,
    ``,
    `Return your answer as a concise bulleted list formatted as:`,
    `- [GAP-ID] | Status: Verified / Partial | Captured Value: <exact reading or spec> | Notes: <relevant condition or follow-up>`
  ].join("\n");
}

function buildPropertyMasterDossierHtml(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const catalog = Array.isArray(o.catalog) ? o.catalog : collectPropertyGapCatalog();
  const score = o.score || computeDocumentationScorecard(catalog, o.notes);
  const notes = Array.isArray(o.notes) ? o.notes : getFieldNotesList();
  const root = _fdRoot();
  const wbsPlan = o.wbsPlan || root.__wbsPlanData || null;
  const wbsCount = wbsPlan && Array.isArray(wbsPlan.work_packages) ? wbsPlan.work_packages.length : 0;
  const generatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");

  const itemsDict = _getSourceItemsDict(o.itemsDict);
  const structureRows = Object.values(itemsDict)
    .filter((it) => it && (it.group === "Outbuildings" || String(it.id || "").startsWith("str_") || String(it.id || "").startsWith("house_")))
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

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>PRP-0011 Master Property Dossier — 7214 S M-66 Hwy</title>
<style>
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 28px 36px; line-height: 1.45; }
  h1, h2 { color: #0f172a; border-bottom: 2px solid #cbd5e1; padding-bottom: 4px; margin-top: 22px; }
  .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 14px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
  .kpi-lbl { font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; }
  .kpi-val { font-size: 20px; font-weight: 800; color: #0369a1; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; }
  .warn { border-left: 4px solid #dc2626; background: #fef2f2; padding: 10px 12px; border-radius: 6px; margin: 12px 0; font-size: 13px; }
  @media print { body { margin: 12px; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="float:right;"><button onclick="window.print()">Print / Save PDF</button></div>
  <h1>PRP-0011 Master Property Dossier &mdash; 7214 S M-66 Hwy</h1>
  <p><strong>Location:</strong> Mancelona, MI 49659 (Antrim County Tax ID <code>05-11-108-001-10</code>, Sec 8 T29N R6W, 44.18 Acres)<br />
  <strong>Owners:</strong> Mark Sidney Burgess, II &amp; Melinda D. Burgess &middot; <strong>Datum:</strong> <code>FIN. GR. EL. 0'-0" = 1,134.43' NAVD88</code> &middot; <strong>Generated:</strong> ${_fdEsc(generatedAt)}</p>

  <div class="kpi-row">
    <div class="kpi"><div class="kpi-lbl">Documentation Verified</div><div class="kpi-val">${score.pct}%</div></div>
    <div class="kpi"><div class="kpi-lbl">Closed / Total Gaps</div><div class="kpi-val">${score.closedCount} / ${score.totalGaps}</div></div>
    <div class="kpi"><div class="kpi-lbl">Field Notes Logged</div><div class="kpi-val">${score.noteCount}</div></div>
    <div class="kpi"><div class="kpi-lbl">Portfolio Work Packages</div><div class="kpi-val">${wbsCount || 61} WPs</div></div>
  </div>

  <div class="warn">
    <strong>Priority Safety &amp; Winterization Alerts:</strong>
    (1) <code>PNL-STR01-MAIN</code> in House Basement Storage 1 is a vintage <strong>Federal Pacific Stab-Lok 24-space panel</strong> (priority replacement under NEC upgrade).
    (2) Two active Great Lakes Energy accounts: <code>MTR-01 #609501002</code> (House/Compound) &amp; <code>MTR-02 #609501003</code> (Building 7 SE gable).
    (3) 42&ndash;48" frost depth &amp; 70 psf snow load design baseline; pasture Red water lines sit at ~2.5' and require air blowout before hard freeze.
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
          <strong style="font-size:12px;">Property Docs Burndown</strong>
          <span class="equip-badge ${score.pct >= 80 ? 'ACTIVE' : 'MAINTENANCE'}">${score.pct}% (${score.closedCount}/${score.totalGaps})</span>
        </div>
        <div style="height:6px; border-radius:4px; background:var(--muted); overflow:hidden; margin-bottom:6px;">
          <div style="height:100%; width:${score.pct}%; background:var(--primary); transition:width .2s;"></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:11px; color:var(--muted-foreground); margin-bottom:6px;">
          <span>${score.openCount} Open · ${score.inProgressCount} Partial · ${score.noteCount} Notes</span>
          <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;">
            <input type="checkbox" ${_gapsPaneOpenOnly ? "checked" : ""} onchange="toggleGapsPaneOpenOnly(this.checked)" />
            <span>Open only</span>
          </label>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          <button onclick="openFieldDocsModal('gaps')" class="ot-chip" data-active="true">Field Docs Workbench</button>
          <button onclick="openFieldDocsModal('notes')" class="ot-chip">+ Log Note (${score.noteCount})</button>
          <button onclick="openFieldDocsModal('binder')" class="ot-chip">Dossier</button>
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
    listBox.innerHTML = `<div class="insp-card"><div class="insp-prose">All tracked field gaps in this filter are verified! Open the <strong>Field Docs Workbench</strong> to log extra measurements or export the Master Property Dossier.</div></div>`;
    return;
  }

  listBox.innerHTML = filteredItems.map((it) => {
    const rows = gapLookup.get(it.id) || [];
    const openRows = rows.filter((r) => r.status === "open" || r.status === "in_progress");
    const doneRows = rows.filter((r) => r.status === "verified" || r.status === "na");
    const firstOpen = openRows[0] || rows[0];
    const badgeCol = openRows.length === 0 ? "background:#10b981; color:#fff;" : "";
    return `
      <div class="insp-card" style="cursor:pointer; ${it.id === activeId ? 'border-color:var(--primary);' : ''}" onclick="selectItem('${_fdEsc(it.id)}', true)">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
          <strong style="font-size:12px;">${_fdEsc(it.name)}</strong>
          <span class="gap-chip" style="${badgeCol}">${openRows.length === 0 ? "VERIFIED" : _fdEsc(firstOpen.gapId)}${openRows.length > 1 ? " +" + (openRows.length - 1) : ""}</span>
        </div>
        <div class="insp-prose" style="margin-bottom:5px;">${_fdEsc(it.gapsSummary)}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;" onclick="event.stopPropagation()">
          <span style="font-size:10px; color:var(--muted-foreground);">${doneRows.length}/${rows.length} closed</span>
          <div style="display:inline-flex; gap:4px;">
            <button class="ot-chip" onclick="openFieldDocsForTarget('${_fdEsc(it.id)}', 'gaps')">Verify Gaps</button>
            <button class="ot-chip" onclick="openFieldDocsForTarget('${_fdEsc(it.id)}', 'notes')">+ Note</button>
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

function openFieldDocsModal(tab) {
  if (tab) _fdocActiveTab = tab;
  const m = document.getElementById("field-docs-modal");
  if (!m) return;
  m.style.display = "flex";
  renderFieldDocsModal();
}

function closeFieldDocsModal() {
  const m = document.getElementById("field-docs-modal");
  if (m) m.style.display = "none";
}

function setFieldDocsTab(tab) {
  _fdocActiveTab = tab || "gaps";
  renderFieldDocsModal();
}

function renderFieldDocsModal() {
  const body = document.getElementById("fdoc-body");
  if (!body) return;

  const tabs = [
    ["gaps", "fdoc-tab-gaps"],
    ["notes", "fdoc-tab-notes"],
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
    badge.className = `equip-badge ${score.pct >= 80 ? "ACTIVE" : "MAINTENANCE"}`;
    badge.textContent = `${score.pct}% Verified (${score.closedCount}/${score.totalGaps} Gaps · ${score.noteCount} Notes)`;
  }

  if (_fdocActiveTab === "gaps") {
    _renderFdocGapsTab(body, catalog, score);
  } else if (_fdocActiveTab === "notes") {
    _renderFdocNotesTab(body, catalog, notes);
  } else {
    _renderFdocBinderTab(body, catalog, notes, score);
  }
}

function _renderFdocGapsTab(body, catalog, score) {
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
      <div class="insp-card" style="padding:7px 9px; margin:0; cursor:pointer; ${_fdocGapGroup === g.group ? "border-color:var(--primary);" : ""}" onclick="onFdocGapGroupSelect('${_fdEsc(g.group)}')">
        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:3px;">
          <strong>${_fdEsc(g.group)}</strong>
          <span>${g.pct}%</span>
        </div>
        <div style="height:4px; border-radius:3px; background:var(--muted); overflow:hidden;">
          <div style="height:100%; width:${g.pct}%; background:var(--primary);"></div>
        </div>
        <div style="font-size:10px; color:var(--muted-foreground); margin-top:3px;">${g.open} open · ${g.verified + g.na}/${g.total} done</div>
      </div>
    `).join("");

  const rowsHtml = filtered.length === 0
    ? `<div class="insp-card"><div class="insp-prose">No data gaps match the current filter. Reset filters above to view all ${catalog.length} tracked field checks.</div></div>`
    : filtered.map((r) => `
      <div class="equip-row" data-gap-key="${_fdEsc(r.id)}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <span class="gap-chip" style="margin-right:6px;">${_fdEsc(r.gapId)}</span>
            <strong>${_fdEsc(r.itemName)}</strong>
            <span style="font-size:11px; color:var(--muted-foreground);"> &middot; ${_fdEsc(r.group)}</span>
          </div>
          <div style="display:inline-flex; gap:5px; align-items:center;">
            <select class="build-select" style="width:120px; padding:2px 6px;" onchange="updateGapRecordState('${_fdEsc(r.id)}', { status: this.value })">
              <option value="open" ${r.status === "open" ? "selected" : ""}>Open</option>
              <option value="in_progress" ${r.status === "in_progress" ? "selected" : ""}>Partial / WIP</option>
              <option value="verified" ${r.status === "verified" ? "selected" : ""}>Verified</option>
              <option value="na" ${r.status === "na" ? "selected" : ""}>N/A Closed</option>
            </select>
            <button class="ot-chip" onclick="flyToGapZone('${_fdEsc(r.itemId)}')">Fly 3D</button>
          </div>
        </div>
        <div style="font-size:12px; color:var(--muted-foreground);">${_fdEsc(r.summary)}</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <input type="text" class="build-input" style="flex:1; min-width:220px;" placeholder="Captured value / measurement (e.g., 200A Square D, 4-inch slab, etc.)" value="${_fdEsc(r.capturedValue)}" onchange="updateGapRecordState('${_fdEsc(r.id)}', { capturedValue: this.value })" />
          <input type="text" class="build-input" style="flex:1; min-width:180px;" placeholder="Photo / verification note…" value="${_fdEsc(r.note)}" onchange="updateGapRecordState('${_fdEsc(r.id)}', { note: this.value })" />
        </div>
      </div>
    `).join("");

  body.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:8px; margin-bottom:10px;">
      ${groupCards}
    </div>
    <div class="equip-row" style="margin-bottom:10px; background:var(--muted);">
      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
        <button class="ot-chip" data-active="${_fdocGapFilter === "ALL" ? "true" : "false"}" onclick="onFdocGapFilterSelect('ALL')">All (${score.totalGaps})</button>
        <button class="ot-chip" data-active="${_fdocGapFilter === "OPEN" ? "true" : "false"}" onclick="onFdocGapFilterSelect('OPEN')">Remaining Open (${score.openCount + score.inProgressCount})</button>
        <button class="ot-chip" data-active="${_fdocGapFilter === "VERIFIED" ? "true" : "false"}" onclick="onFdocGapFilterSelect('VERIFIED')">Verified (${score.verifiedCount})</button>
        <button class="ot-chip" data-active="${_fdocGapFilter === "NA" ? "true" : "false"}" onclick="onFdocGapFilterSelect('NA')">N/A (${score.naCount})</button>
        <select class="build-select" style="width:170px;" onchange="onFdocGapGroupSelect(this.value, true)">
          <option value="ALL">All Groups</option>
          ${groups.map((g) => `<option value="${_fdEsc(g)}" ${_fdocGapGroup === g ? "selected" : ""}>${_fdEsc(g)}</option>`).join("")}
        </select>
        <input type="text" class="build-input" style="flex:1; min-width:150px;" placeholder="Filter GAP-ID or description…" value="${_fdEsc(_fdocGapQuery)}" oninput="onFdocGapQueryInput(this.value)" />
        <button class="ot-chip" onclick="exportFieldGapsCsv()">Export CSV</button>
      </div>
    </div>
    <div style="display:flex; flex-direction:column; gap:7px;">${rowsHtml}</div>
  `;
}

function _renderFdocNotesTab(body, catalog, notes) {
  const dict = _getSourceItemsDict();
  const activeId = (typeof state !== "undefined" && state.selectedId) ? state.selectedId : Object.keys(dict)[0];
  const itemOptions = Object.values(dict)
    .map((it) => `<option value="${_fdEsc(it.id)}" ${it.id === activeId ? "selected" : ""}>${_fdEsc(it.name)} (${_fdEsc(it.group || "")})</option>`)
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
    ? `<div class="insp-card"><div class="insp-prose">No field capture notes logged yet. Record a measurement, voice note, or Gemini phone observation above to save to <code>FieldCaptureNotes.json</code> &amp; <code>Field_Capture_Log.md</code>.</div></div>`
    : filteredNotes.map((n) => `
      <div class="equip-row">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <span class="equip-badge ACTIVE" style="margin-right:6px;">${_fdEsc(n.category)}</span>
            <strong>${_fdEsc(n.targetName || n.targetId)}</strong>
            ${n.gapId ? `<span class="gap-chip" style="margin-left:6px;">${_fdEsc(n.gapId)}</span>` : ""}
            <span style="font-size:11px; color:var(--muted-foreground);"> &middot; ${_fdEsc(n.createdAt || "")}</span>
          </div>
          <div style="display:inline-flex; gap:5px;">
            ${n.camera ? `<button class="ot-chip" onclick="flyToFieldNoteCamera('${_fdEsc(n.id)}')">Fly Camera</button>` : `<button class="ot-chip" onclick="flyToGapZone('${_fdEsc(n.targetId)}')">Fly Zone</button>`}
            <button class="ot-chip" onclick="deleteFieldNoteRecord('${_fdEsc(n.id)}')">Delete</button>
          </div>
        </div>
        <div style="font-size:12px;">${_fdEsc(n.text)}</div>
      </div>
    `).join("");

  body.innerHTML = `
    <div style="display:grid; grid-template-columns:1.15fr 1fr; gap:10px; margin-bottom:10px;">
      <div class="insp-card" style="padding:10px; margin:0;">
        <div style="font-weight:700; font-size:12px; margin-bottom:6px;">Log New Field Observation / Measurement</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
          <select data-fdoc-role="note-target" class="build-select">${itemOptions}</select>
          <select data-fdoc-role="note-cat" class="build-select">
            <option value="Measurement">Measurement</option>
            <option value="Photo Check">Photo Check</option>
            <option value="Utility Trace">Utility Trace</option>
            <option value="Safety / Hazard">Safety / Hazard</option>
            <option value="Material / Spec">Material / Spec</option>
            <option value="WBS Field Note">WBS Field Note</option>
          </select>
        </div>
        <div style="display:flex; gap:6px; margin-bottom:6px; align-items:center;">
          <select data-fdoc-role="note-gap" class="build-select" style="flex:1;">
            <option value="">(Optional) Link Open GAP-ID…</option>
            ${openGaps.slice(0, 60).map((g) => `<option value="${_fdEsc(g.gapId)}">${_fdEsc(g.gapId)} — ${_fdEsc(g.itemName)}</option>`).join("")}
          </select>
          <label style="display:inline-flex; align-items:center; gap:4px; font-size:11px; white-space:nowrap;">
            <input data-fdoc-role="note-cam" type="checkbox" checked />
            <span>Pin 3D Camera</span>
          </label>
        </div>
        <textarea data-fdoc-role="note-text" class="build-input" style="width:100%; min-height:66px; resize:vertical; margin-bottom:6px;" placeholder="Enter tape measure reading, breaker slot observation, wellhead pressure, framing spacing, or Gemini voice transcription…"></textarea>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span style="font-size:10px; color:var(--muted-foreground);">Saves to <code>FieldCaptureNotes.json</code> &amp; appends to <code>Field_Capture_Log.md</code></span>
          <button class="ot-chip" data-active="true" onclick="submitNewFieldNote()">Save Field Note</button>
        </div>
      </div>

      <div class="insp-card" style="padding:10px; margin:0;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <strong style="font-size:12px;">Gemini Phone Capture Prompt Builder</strong>
          <button class="ot-chip" data-active="true" onclick="copyGeminiPhonePrompt()">Copy Prompt</button>
        </div>
        <select class="build-select" style="width:100%; margin-bottom:6px;" onchange="onFdocPromptTargetChange(this.value)">
          <option value="ALL_OPEN" ${_fdocPromptTarget === "ALL_OPEN" ? "selected" : ""}>All Remaining Open Gaps (${openGaps.length})</option>
          ${promptScopes}
        </select>
        <textarea data-fdoc-role="gemini-prompt" readonly class="build-input" style="width:100%; min-height:92px; font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:11px;">${_fdEsc(promptText)}</textarea>
      </div>
    </div>

    <div class="equip-row" style="margin-bottom:8px; background:var(--muted);">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong>Logged Field Notes (${filteredNotes.length})</strong>
        <div style="display:flex; gap:6px; align-items:center;">
          <input type="text" class="build-input" style="width:220px;" placeholder="Search field notes…" value="${_fdEsc(_fdocNoteQuery)}" oninput="onFdocNoteQueryInput(this.value)" />
          <button class="ot-chip" onclick="exportFieldNotesCsv()">Export CSV</button>
        </div>
      </div>
    </div>
    <div style="display:flex; flex-direction:column; gap:6px;">${notesRows}</div>
  `;
}

function _renderFdocBinderTab(body, catalog, notes, score) {
  body.innerHTML = `
    <div class="equip-row" style="margin-bottom:10px;">
      <div><strong>Master Property Documentation Binder &amp; Exports</strong> &mdash; Package verified specs, data-gap burndown (${score.pct}% closed), safety advisories, and field notes for contractors, lenders, appraisers, or offline inspection binders.</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
        <button class="ot-chip" data-active="true" onclick="exportPropertyDossierHtml()">Export Printable Master Dossier (.html)</button>
        <button class="ot-chip" onclick="exportFieldGapsCsv()">Export Data Gaps CSV</button>
        <button class="ot-chip" onclick="exportFieldNotesCsv()">Export Field Notes CSV</button>
        <button class="ot-chip" onclick="if(typeof window.backupWorkspaceNow==='function'){window.backupWorkspaceNow();}">Backup Workspace JSONs to Drive</button>
      </div>
    </div>

    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:10px;">
      <div class="insp-card" style="margin:0;">
        <div class="insp-label">Verification Coverage</div>
        <div style="font-size:20px; font-weight:800; color:var(--primary);">${score.pct}%</div>
        <div class="insp-prose">${score.verifiedCount} verified &middot; ${score.openCount} open &middot; ${score.totalGaps} total</div>
      </div>
      <div class="insp-card" style="margin:0;">
        <div class="insp-label">Logged Field Observations</div>
        <div style="font-size:20px; font-weight:800; color:#10b981;">${notes.length}</div>
        <div class="insp-prose">Appends cleanly to <code>00 - Overview &amp; Master Index/Field_Capture_Log.md</code></div>
      </div>
      <div class="insp-card" style="margin:0;">
        <div class="insp-label">Baseline Protection</div>
        <div style="font-size:15px; font-weight:800; color:#f59e0b;">Read-Only Master</div>
        <div class="insp-prose">Edits isolate into <code>DataGapsState.json</code> &amp; <code>FieldCaptureNotes.json</code></div>
      </div>
    </div>

    <div class="insp-card" style="margin:0;">
      <div class="insp-label">What Goes Into Your Printable Master Property Dossier</div>
      <div class="insp-prose">
        &bull; <strong>Property Legal &amp; Datum Block:</strong> Tax ID <code>05-11-108-001-10</code>, 44.18 acres, Benchmark <code>1,134.43' NAVD88</code>.<br />
        &bull; <strong>Safety &amp; Utility Priorities:</strong> Federal Pacific Stab-Lok panel replacement note, dual GLE accounts (<code>#609501002</code> &amp; <code>#609501003</code>), and Pasture Red winterization alert.<br />
        &bull; <strong>Structures Registry + Data Gaps Schedule:</strong> All ${Object.keys(_getSourceItemsDict()).length} digital twin assemblies and ${catalog.length} tracked GAP items with captured values.<br />
        &bull; <strong>Chronological Field Notes Log:</strong> All ${notes.length} field measurements and observations recorded in this workbench.
      </div>
    </div>
  `;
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
    showDesktopToast("Field Note Saved", `${targetName} — saved to FieldCaptureNotes.json`, { hideFileActions: true });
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
    triggerCsvDownload("7214_S_M66_Data_Gaps_Status.csv", lines.join("\n"), "BOM");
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
    triggerCsvDownload("7214_S_M66_Field_Notes.csv", lines.join("\n"), "BOM");
  }
}

function exportPropertyDossierHtml() {
  const html = buildPropertyMasterDossierHtml();
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload("7214_S_M66_Property_Dossier.html", html, "text/html", "Sheets");
  }
}

if (typeof window !== "undefined") {
  window.__twinFieldDocsApi = {
    FALLBACK_GAP_ITEMS,
    getGapStateList,
    saveGapStateList,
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
    renderFieldDocsModal
  };
}
