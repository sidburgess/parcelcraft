// =========================================================================
// PARCELCRAFT v5.1.0 — EQUIPMENT REGISTER & GLOBAL SEARCH MODULE
// Extracted from parcelcraft_ux_controller.js for clean modular architecture.
// =========================================================================

// ============================================================================
// BOM CSV Export + Property Equipment & Hazard Register
// ============================================================================
function csvEsc(val) {
  const s = String(val == null ? "" : val).replace(/\r?\n/g, " ").trim();
  const needQ = s.indexOf(",") !== -1 || s.indexOf('"') !== -1;
  return needQ ? `"${s.replace(/"/g, '""')}"` : s;
}

function triggerTextDownload(filename, text, mime, subfolder) {
  if (typeof window.__desktopExportFile === "function") {
    window.__desktopExportFile(filename, text, subfolder || "Exports");
    return;
  }
  const blob = new Blob([text], { type: `${mime};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

function triggerCsvDownload(filename, csvText, subfolder) {
  triggerTextDownload(filename, "\uFEFF" + csvText, "text/csv", subfolder || "Exports");
}

function bomDisciplineLabel(catKey) {
  for (let i = 0; i < SIMILAR_DISCIPLINES.length; i++) {
    if (SIMILAR_DISCIPLINES[i].cats.has(catKey)) return SIMILAR_DISCIPLINES[i].label;
  }
  return "Other / Misc";
}

function buildBomCsvString() {
  const cat = ensurePropertyCatalog();
  const activeSk = state.treeSimilarScope === "bldg" ? (getSelectedStructKey() || "HOUSE") : null;
  const inScope = (parentId) => !activeSk || structKeyForParentId(parentId) === activeSk || parentId === activeSk;
  const qToks = String(state.treeFilter || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesFilter = (str) => !qToks.length || qToks.every(t => str.indexOf(t) !== -1);

  const grouped = new Map();
  for (let i = 0; i < cat.partsList.length; i++) {
    const pm = cat.partsList[i];
    if (!inScope(pm.parentId)) continue;
    const disc = bomDisciplineLabel(pm.cat);
    const catLbl = PART_CAT_LABELS[pm.cat] || pm.cat;
    const ser = computeSeriesClusterName(pm.name);
    const zLbl = zoneLabelForParentId(pm.parentId);
    const hay = `${disc} ${catLbl} ${ser} ${zLbl} ${pm.mat || ""} ${pm.dims || ""} ${pm.code || ""}`.toLowerCase();
    if (!matchesFilter(hay)) continue;
    const key = `${pm.cat}|${ser}|${pm.parentId}`;
    let row = grouped.get(key);
    if (!row) {
      row = {
        disc, catLbl, ser, qty: 0, unit: "ea", zLbl,
        mat: pm.mat || "", dims: pm.dims || "", code: pm.code || "",
        ev: (PROV_CLASSES[provClassForMeta(pm)] && PROV_CLASSES[provClassForMeta(pm)].label) || "Standard Construction Assumed"
      };
      grouped.set(key, row);
    }
    row.qty += 1;
  }

  for (let i = 0; i < cat.fastGroups.length; i++) {
    const fg = cat.fastGroups[i];
    if (!inScope(fg.parentId)) continue;
    const disc = bomDisciplineLabel(fg.cat);
    const catLbl = PART_CAT_LABELS[fg.cat] || fg.cat;
    const ser = `${fg.labelPrefix} (${fg.attach || "Fastener Schedule"})`;
    const zLbl = zoneLabelForParentId(fg.parentId);
    const hay = `${disc} ${catLbl} ${ser} ${zLbl} ${fg.mat || ""} ${fg.dims || ""}`.toLowerCase();
    if (!matchesFilter(hay)) continue;
    const key = `F:${fg.cat}|${ser}|${fg.parentId}`;
    let row = grouped.get(key);
    if (!row) {
      row = {
        disc, catLbl, ser, qty: 0, unit: "pcs", zLbl,
        mat: fg.mat || "", dims: fg.dims || "",
        code: "Standard Code / Manufacturer Fastener Schedule",
        ev: "Standard Construction"
      };
      grouped.set(key, row);
    }
    row.qty += fg.count;
  }

  const lines = [
    ["Discipline", "Category", "Series / Item Name", "Quantity", "Unit", "Structure / Zone", "Material", "Dimensions", "Code / Spec", "Evidence Status"].map(csvEsc).join(",")
  ];
  const sorted = Array.from(grouped.values()).sort((a, b) =>
    a.disc.localeCompare(b.disc) || a.catLbl.localeCompare(b.catLbl) || a.zLbl.localeCompare(b.zLbl) || a.ser.localeCompare(b.ser)
  );
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    lines.push([r.disc, r.catLbl, r.ser, r.qty, r.unit, r.zLbl, r.mat, r.dims, r.code, r.ev].map(csvEsc).join(","));
  }
  return lines.join("\r\n");
}
if (typeof window !== "undefined") window.__pcBomCsvPreview = buildBomCsvString;

function exportBomCsv() {
  const csvText = buildBomCsvString();
  const activeSk = state.treeSimilarScope === "bldg" ? (getSelectedStructKey() || "HOUSE") : "ALL";
  const scopeSlug = activeSk.replace(/[^A-Za-z0-9_-]/g, "_");
  const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${slug}_BOM_${scopeSlug}_${today}.csv`, csvText, "BOM");
  const btn = document.getElementById("btn-tree-export-bom");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

let _showAddEquipForm = false;

function getEquipmentRegisterList() {
  const root = typeof window !== "undefined" ? window : globalThis;
  if (Array.isArray(root.__activePropertyEquipment) && root.__activePropertyEquipment.length > 0) {
    return root.__activePropertyEquipment;
  }
  if (root.__parcelCraftActiveRichPack && Array.isArray(root.__parcelCraftActiveRichPack.EQUIPMENT_REGISTER)) {
    return root.__parcelCraftActiveRichPack.EQUIPMENT_REGISTER;
  }
  return Array.isArray(root.__activePropertyEquipment) ? root.__activePropertyEquipment : [];
}
if (typeof window !== "undefined") window.getEquipmentRegisterList = getEquipmentRegisterList;

function persistEquipmentRegisterList(nextList) {
  const arr = Array.isArray(nextList) ? nextList : [];
  if (typeof window !== "undefined") {
    window.__activePropertyEquipment = arr;
    if (typeof window.__persistPropertyEquipment === "function") {
      window.__persistPropertyEquipment(arr);
    } else if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try { localStorage.setItem("parcelcraft_equipment_v1", JSON.stringify(arr)); } catch (e) {}
    }
  }
}

function toggleAddEquipmentForm(forceVal) {
  _showAddEquipForm = forceVal !== undefined ? !!forceVal : !_showAddEquipForm;
  renderEquipmentRegister();
}

function saveNewEquipmentEntryUI(btnEl) {
  const box = document.getElementById("equip-list");
  const form = btnEl ? btnEl.closest(".equip-add-form") : (box ? box.querySelector(".equip-add-form") : null);
  if (!form) return;
  const priority = (form.querySelector(".eq-add-priority")?.value || "ACTIVE").trim();
  const code = (form.querySelector(".eq-add-code")?.value || "").trim() || ("EQ-" + Date.now().toString(36).slice(-4).toUpperCase());
  const name = (form.querySelector(".eq-add-name")?.value || "").trim();
  if (!name) return;
  const location = (form.querySelector(".eq-add-loc")?.value || "").trim() || "General / Utility";
  const makeModel = (form.querySelector(".eq-add-spec")?.value || "").trim() || "Standard Specification";
  const feed = (form.querySelector(".eq-add-feed")?.value || "").trim() || "Unassigned utility feed";
  const notes = (form.querySelector(".eq-add-notes")?.value || "").trim() || "";
  const itemId = (form.querySelector(".eq-add-struct")?.value || "").trim() || "STR-01";
  const cur = getEquipmentRegisterList().slice();
  cur.unshift({ priority, code, name, location, makeModel, feed, notes, itemId, partId: "" });
  persistEquipmentRegisterList(cur);
  _showAddEquipForm = false;
  renderEquipmentRegister();
}

function deleteEquipmentEntryUI(code) {
  const prev = getEquipmentRegisterList().find(r => r && r.code === code);
  const next = getEquipmentRegisterList().filter(r => r && r.code !== code);
  persistEquipmentRegisterList(next);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.name || code,
      undo: () => {
        const list = getEquipmentRegisterList().slice();
        if (!list.some(r => r && r.code === snap.code)) list.push(snap);
        persistEquipmentRegisterList(list);
        renderEquipmentRegister();
      },
      redo: () => {
        persistEquipmentRegisterList(getEquipmentRegisterList().filter(r => r && r.code !== snap.code));
        renderEquipmentRegister();
      }
    });
  }
  renderEquipmentRegister();
}

function setEquipFilter(f) {
  state.equipFilter = f || "ALL";
  ["ALL", "SAFETY", "MAINTENANCE", "ACTIVE", "RETIRED"].forEach(k => {
    document.getElementById("equip-flt-" + k)?.setAttribute("data-active", state.equipFilter === k ? "true" : "false");
  });
  renderEquipmentRegister();
}

function openEquipmentRegister() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setUtilitiesTab === "function") {
    setUtilitiesTab("equipment");
    setActiveWorkspace("utilities");
    return;
  }
  const modal = document.getElementById("equip-modal");
  if (!modal) return;
  modal.style.display = "flex";
  setEquipFilter(state.equipFilter || "ALL");
  const inp = document.getElementById("equip-search");
  if (inp) { inp.focus(); }
}

function closeEquipmentRegister() {
  if (typeof isModalDocked === "function" && isModalDocked("equip-modal")) {
    if (typeof setUtilitiesTab === "function") setUtilitiesTab("panels");
    return;
  }
  const modal = document.getElementById("equip-modal");
  if (modal) modal.style.display = "none";
}

function getFilteredEquipmentRows() {
  const rank = { SAFETY: 0, MAINTENANCE: 1, ACTIVE: 2, RETIRED: 3 };
  const f = state.equipFilter || "ALL";
  const q = String(document.getElementById("equip-search")?.value || "").trim().toLowerCase();
  const toks = q.split(/\s+/).filter(Boolean);
  return getEquipmentRegisterList()
    .map((r, origIdx) => ({ r, origIdx }))
    .filter(({ r }) => {
      if (f !== "ALL" && r.priority !== f) return false;
      if (!toks.length) return true;
      const hay = `${r.priority} ${r.code} ${r.name} ${r.location} ${r.makeModel} ${r.feed} ${r.notes}`.toLowerCase();
      return toks.every(tk => hay.indexOf(tk) !== -1);
    })
    .sort((a, b) => ((rank[a.r.priority] ?? 9) - (rank[b.r.priority] ?? 9)) || (a.origIdx - b.origIdx));
}

let _openServiceFormCode = null;

function getMaintenanceEntries() {
  if (typeof window !== "undefined" && Array.isArray(window.__maintenanceLog)) {
    return window.__maintenanceLog;
  }
  return [];
}

function getMaintEntriesForCode(code) {
  return getMaintenanceEntries().filter(e => e && e.code === code);
}

function persistMaintEntries(nextList) {
  if (typeof window !== "undefined") {
    window.__maintenanceLog = nextList;
    if (typeof window.__persistMaintenanceLog === "function") {
      window.__persistMaintenanceLog();
    } else if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try { localStorage.setItem("parcelcraft_maint_log_v1", JSON.stringify(nextList)); } catch (e) {}
    }
  }
}

function toggleEquipServiceForm(code) {
  _openServiceFormCode = (_openServiceFormCode === code) ? null : code;
  renderEquipmentRegister();
}

function saveEquipServiceEntry(btnEl, code) {
  const form = btnEl.closest(".equip-svc-form");
  if (!form) return;
  const dateVal = (form.querySelector(".svc-date")?.value || "").trim() || new Date().toISOString().slice(0, 10);
  const costVal = parseFloat(form.querySelector(".svc-cost")?.value || "0") || 0;
  const notesVal = (form.querySelector(".svc-notes")?.value || "").trim();
  if (!notesVal) return;
  const entry = {
    id: "ML-" + Date.now().toString(36).toUpperCase(),
    code,
    date: dateVal,
    cost: Number(costVal.toFixed(2)),
    notes: notesVal
  };
  persistMaintEntries([entry, ...getMaintenanceEntries()]);
  _openServiceFormCode = null;
  renderEquipmentRegister();
}

function deleteEquipServiceEntry(entryId) {
  persistMaintEntries(getMaintenanceEntries().filter(e => e.id !== entryId));
  renderEquipmentRegister();
}

function renderEquipmentRegister() {
  const box = document.getElementById("equip-list");
  if (!box) return;
  const allEquip = getEquipmentRegisterList();
  const rows = getFilteredEquipmentRows();
  const cntEl = document.getElementById("equip-count");
  if (cntEl) cntEl.textContent = `${rows.length} of ${allEquip.length} items`;
  const today = new Date().toISOString().slice(0, 10);
  const canOpenManuals = typeof window.openDocVaultSearch === "function" && window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.exists;
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const structOpts = (structs.length ? structs : [{ id: "STR-01", name: "Main Residence" }]).map(s => `<option value="${escHtml(s.id)}">${escHtml(s.id + " — " + s.name)}</option>`).join("");
  const addBarHtml = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
      <span class="equip-meta">Log HVAC, electrical panels, wells, septic, pumps &amp; safety hazards for this property DB.</span>
      <button onclick="toggleAddEquipmentForm()" class="ot-chip" data-active="${_showAddEquipForm}">${_showAddEquipForm ? "Cancel" : "+ Add Equipment / Hazard"}</button>
    </div>
    ${_showAddEquipForm ? `
      <div class="equip-row equip-add-form" style="border-color:var(--primary); gap:6px;">
        <div style="display:grid; grid-template-columns:130px 120px 1fr 160px; gap:6px;">
          <select class="build-select eq-add-priority">
            <option value="ACTIVE">ACTIVE</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
            <option value="SAFETY">SAFETY</option>
            <option value="RETIRED">RETIRED</option>
          </select>
          <input type="text" class="build-input eq-add-code" placeholder="Code (EQ-01)" />
          <input type="text" class="build-input eq-add-name" placeholder="Equipment / Hazard Name *" />
          <select class="build-select eq-add-struct">${structOpts}</select>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
          <input type="text" class="build-input eq-add-loc" placeholder="Location (e.g. Utility Room)" />
          <input type="text" class="build-input eq-add-spec" placeholder="Make / Model / Capacity" />
          <input type="text" class="build-input eq-add-feed" placeholder="Utility Feed / Breaker / Valve" />
        </div>
        <div style="display:flex; gap:6px;">
          <input type="text" class="build-input eq-add-notes" style="flex:1;" placeholder="Action notes, filter size, inspection date…" />
          <button onclick="saveNewEquipmentEntryUI(this)" class="hdr-btn" data-active="true" style="height:26px;">Save Equipment</button>
        </div>
      </div>` : ""}`;
  if (!rows.length) {
    box.innerHTML = addBarHtml + `<div style="padding:20px; text-align:center; color:var(--muted-foreground, #94a3b8); font-size:12px;">No equipment or hazard entries recorded for this property yet. Click <strong>+ Add Equipment / Hazard</strong> above.</div>`;
    return;
  }
  box.innerHTML = addBarHtml + rows.map(({ r, origIdx }) => {
    const logs = getMaintEntriesForCode(r.code);
    const logsHtml = logs.length > 0
      ? `<div style="margin-top:4px; padding-top:4px; border-top:1px dashed var(--border); display:flex; flex-direction:column; gap:3px;">
          ${logs.map(lg => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:11px; color:var(--muted-foreground);">
              <span><strong style="color:var(--foreground);">${escHtml(lg.date)}</strong>${lg.cost > 0 ? ` · <strong style="color:#10b981;">\$${lg.cost}</strong>` : ""} — ${escHtml(lg.notes)}</span>
              <button onclick="deleteEquipServiceEntry('${escHtml(lg.id)}')" class="ot-chip" style="height:19px; padding:0 5px;" title="Remove log entry">&times;</button>
            </div>`).join("")}
        </div>`
      : "";
    const formHtml = _openServiceFormCode === r.code
      ? `<div class="equip-svc-form" style="margin-top:5px; padding:7px; border-radius:6px; border:1px solid var(--primary); background:var(--card); display:flex; flex-wrap:wrap; gap:5px; align-items:center;">
          <input type="date" class="build-input svc-date" value="${today}" style="width:128px;" />
          <input type="number" step="1" min="0" placeholder="$ Cost" class="build-input svc-cost" style="width:82px;" />
          <input type="text" placeholder="Filter, inspection, repair, serial #…" class="build-input svc-notes" style="flex:1; min-width:160px;" />
          <button onclick="saveEquipServiceEntry(this, '${escHtml(r.code)}')" class="ot-chip" data-active="true">Save Log</button>
        </div>`
      : "";
    const manualsBtn = canOpenManuals
      ? `<button onclick="closeEquipmentRegister(); openDocVaultSearch('${escHtml(r.code)}', '${escHtml(r.name).replace(/'/g, "&#39;")}')" class="ot-chip" style="flex-shrink:0;" title="Find matching PDF manuals &amp; warranties in Docs Vault">Manuals</button>`
      : "";
    const delBtn = (!window.__parcelCraftActiveRichPack && r.code)
      ? `<button onclick="deleteEquipmentEntryUI('${escHtml(r.code)}')" class="ot-chip" title="Remove equipment record">&times;</button>`
      : "";
    return `
    <div class="equip-row">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; min-width:0;">
          <span class="equip-badge ${escHtml(r.priority)}">${escHtml(r.priority)}</span>
          <span class="gap-chip">${escHtml(r.code)}</span>
          <strong style="font-size:13px;">${escHtml(r.name)}</strong>
        </div>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button onclick="toggleEquipServiceForm('${escHtml(r.code)}')" class="ot-chip" title="Log maintenance, filter change, or repair">+ Service${logs.length ? " (" + logs.length + ")" : ""}</button>
          ${manualsBtn}
          <button onclick="flyToEquipmentRow(${origIdx})" class="ot-chip" style="font-weight:600;" title="Close register and fly 3D camera directly to this equipment">Fly To &rarr;</button>
          ${delBtn}
        </div>
      </div>
      <div class="equip-meta"><strong>Location:</strong> ${escHtml(r.location)} &middot; <strong>Spec:</strong> ${escHtml(r.makeModel)}</div>
      <div class="equip-meta"><strong>Utility Feed:</strong> ${escHtml(r.feed)}</div>
      <div style="font-size:12px; line-height:1.45;">${escHtml(r.notes)}</div>
      ${logsHtml}
      ${formHtml}
    </div>`;
  }).join("");
}

function flyToEquipmentRow(idx) {
  const row = getEquipmentRegisterList()[idx];
  closeEquipmentRegister();
  if (!row) return;
  const cat = ensurePropertyCatalog();
  if (row.partId && (partBoxesById.has(row.partId) || cat.partsMap.has(row.partId))) {
    selectPartById(row.partId, true);
    state.inspectorOpen = true;
    syncInspector();
    syncStoreyPoleUI();
    return;
  }
  if (row.itemId && ITEMS[row.itemId]) {
    selectItem(row.itemId, true);
  }
}

function buildEquipmentRegisterCsvString() {
  const rows = getFilteredEquipmentRows();
  const lines = [
    ["Priority", "Code", "Equipment / Hazard Name", "Location", "Make / Model / Spec", "Utility Feed", "Notes & Action", "3D Part ID", "Service History"].map(csvEsc).join(",")
  ];
  rows.forEach(({ r }) => {
    const svc = getMaintEntriesForCode(r.code).map(lg => `${lg.date}${lg.cost > 0 ? " ($" + lg.cost + ")" : ""}: ${lg.notes}`).join(" | ");
    lines.push([r.priority, r.code, r.name, r.location, r.makeModel, r.feed, r.notes, r.partId || r.itemId, svc].map(csvEsc).join(","));
  });
  return lines.join("\r\n");
}
if (typeof window !== "undefined") window.__pcEquipCsvPreview = buildEquipmentRegisterCsvString;

function exportEquipmentRegisterCsv() {
  const csvText = buildEquipmentRegisterCsvString();
  const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${slug}_Equipment_Register_${today}.csv`, csvText, "Register");
  const btn = document.getElementById("btn-equip-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}


// ============================================================================
// Global Command & Search Palette ('/' or Ctrl+K)
// ============================================================================
let cmdOpen = false, cmdResults = [], cmdIdx = 0;
function openSearchModal() {
  cmdOpen = true;
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("search", { silent: true });
  } else {
    const m = document.getElementById("cmd-modal");
    if (m) m.style.display = "flex";
  }
  if (typeof setWorkspaceBreadcrumb === "function") {
    setWorkspaceBreadcrumb([{ label: "Search" }]);
  }
  const inp = document.getElementById("cmd-input");
  if (inp) { inp.value = ""; inp.focus(); }
  updateSearchResults("");
}
function closeSearchModal() {
  cmdOpen = false;
  if (typeof goBackWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "search") {
    goBackWorkspace("3d");
    return;
  }
  const m = document.getElementById("cmd-modal");
  if (m) m.style.display = "none";
}
function updateSearchResults(qRaw) {
  const q = qRaw.trim().toLowerCase(), list = [];
  if (!q || "mep wires wiring romex conduit switches outlets gfci breaker panel meter vents ducts hvac plumbing pex pvc thermostat smoke".includes(q) || q.includes("wire") || q.includes("mep") || q.includes("vent") || q.includes("switch") || q.includes("outlet") || q.includes("duct")) {
    list.push({ kind: "mepxray", title: "Action: Toggle MEP Wall & Ceiling X-Ray — Inspect All Wires, Switches, Vents & Pipes (U)", sub: "Ghosts drywall/ceilings/roofs to reveal all [PHOTO-VERIFIED] & [CODE-PREDICTED] 3D utilities" });
  }
  if (!q || "explode assembly screws fasteners hinges clips bolts gussets sheets purlins girts studs nfba irc bom".includes(q) || q.includes("explode") || q.includes("screw") || q.includes("hinge") || q.includes("panel")) {
    list.push({ kind: "explode", title: "Action: Explode Selected Structure — Click Individual Panels, Hinges, MEP & #10 Screws (X)", sub: "Separates 36\" 29-ga sheets, trusses, purlins, girts, hinges, MEP runs & #10 screws" });
  }
  if (!q || "nested object tree outliner assembly systems similar bom hide isolate cluster".includes(q) || q.includes("tree") || q.includes("bom")) {
    list.push({ kind: "tree", title: "Action: Open Nested BIM Object Tree Outliner — Assembly · Systems · Similar/BOM ([)", sub: "Browse, search, hide, isolate, or X-ray reveal all ~69,000 discrete 3D objects & fasteners" });
  }
  if (q && q.length >= 2) {
    const cat = ensurePropertyCatalog();
    const qToks = q.split(/\s+/).filter(Boolean);
    for (let i = 0, hits = 0; i < cat.partsList.length && hits < 9; i++) {
      const pm = cat.partsList[i];
      const hay = `${pm.name} ${pm.partId} ${pm.cat} ${PART_CAT_LABELS[pm.cat]||""} ${pm.code} ${pm.mat}`.toLowerCase();
      if (qToks.every(tk => hay.indexOf(tk) !== -1)) {
        hits++;
        list.push({ kind: "part", partId: pm.partId, title: `3D Object: ${pm.name}`, sub: `${pm.dims} · ${zoneLabelForParentId(pm.parentId)}` });
      }
    }
  }
  [
    { id: "topo", title: "GIS Overlay: USGS 3DEP 1m LiDAR Contours & Runoff", sub: "2-ft / 5-ft NAVD88 contours + stormwater gradient + 3D DEM" },
    { id: "soil", title: "GIS Overlay: USDA NRCS SSURGO Soil Survey", sub: "Soil classifications, drainage groups & bearing capacity" },
    { id: "legal", title: "GIS Overlay: Parcel Setbacks, Easements & ROW", sub: "Recorded setbacks, easements & exclusion buffers" },
    { id: "climate", title: "GIS Overlay: Wind, Design Snow Load & Solar PV", sub: "Prevailing wind vector, solstice sun arcs & roof PV potential" }
  ].forEach(ov => {
    if (q && (`${ov.id} ${ov.title} ${ov.sub} gis overlay lidar soil gas solar wind snow`.toLowerCase().includes(q))) {
      list.push({ kind: "gis", id: ov.id, title: ov.title, sub: ov.sub });
    }
  });
  ARCH_LEVELS.forEach(lv => {
    if (q && (`${lv.id} ${lv.short} ${lv.aia} ${lv.desc} attic elevation level datum`.toLowerCase().includes(q))) {
      list.push({ kind: "level", id: lv.id, title: `Datum Level: ${lv.aia}`, sub: lv.desc });
    }
  });
  if (typeof PHOTO_LENSES !== "undefined") {
    PHOTO_LENSES.forEach((pl, idx) => {
      if (!q || pl.title.toLowerCase().includes(q) || "photo lens camera".includes(q)) {
        list.push({ kind: "lens", idx, title: `Photo Lens: ${pl.title}`, sub: `Photoreal Eye-Level Camera · ${formatTod(pl.tod)}` });
      }
    });
  }
  if (typeof SCEN_STATE !== "undefined") {
    SCEN_STATE.scenarios.forEach(sc => {
      if (!q || `${sc.name} ${sc.desc} scenario build project`.toLowerCase().includes(q)) {
        list.push({ kind: "scenario", id: sc.id, title: `Scenario: ${sc.name}`, sub: sc.locked ? "Verified As-Built Baseline" : `${sc.elements.length} proposed · ${sc.demolishedIds.length} demo` });
      }
    });
    BUILD_DISCIPLINES.forEach(d => {
      if (!q || `${d.label} ${d.desc} build mode`.toLowerCase().includes(q)) {
        list.push({ kind: "buildmode", id: d.id, title: `Build Mode: ${d.icon} ${d.label}`, sub: d.desc });
      }
    });
  }
  Object.values(ITEMS).forEach(it => {
    const hay = `${it.id} ${it.name} ${it.group} ${it.elevations||""} ${it.materials} ${it.mep} ${(it.gapIds||[]).join(" ")} ${it.notes}`.toLowerCase();
    if (!q || hay.includes(q)) list.push({ kind: "item", id: it.id, title: it.name, sub: `${it.group} · ${it.elevations || it.confidence}` });
  });
  VIEW_PRESETS.forEach(vp => {
    if (q && `${vp.label} ${vp.group}`.toLowerCase().includes(q)) list.push({ kind: "preset", id: vp.id, title: `View: ${vp.label}`, sub: vp.group });
  });
  if (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) {
    window.__customBookmarks.forEach(bm => {
      if (!q || `${bm.label} bookmark saved view`.toLowerCase().includes(q)) {
        list.push({ kind: "bookmark", id: bm.id, title: `Saved View: ★ ${bm.label}`, sub: `${bm.createdAt || ""} · Level ${bm.archLevel || "FULL"}` });
      }
    });
  }
  cmdResults = list.slice(0, 14); cmdIdx = 0; renderSearchList();
}
function renderSearchList() {
  const box = document.getElementById("cmd-results");
  if (!cmdResults.length) { box.innerHTML = `<div style="padding:14px; opacity:0.65; text-align:center;">No matching items</div>`; return; }
  box.innerHTML = cmdResults.map((r, i) => `<div onclick="execSearchResult(${i})" class="cmd-row ${i === cmdIdx ? 'active' : ''}"><div style="font-weight:600;">${r.title}</div><div style="font-size:12px; opacity:0.75;">${r.sub}</div></div>`).join("");
}
function execSearchResult(idx) {
  const r = cmdResults[idx]; closeSearchModal();
  if (!r) return;
  if (r.kind === "tree") setLeftTab("explorer");
  else if (r.kind === "scenario") { if (state.leftTab !== "planner") setLeftTab("planner"); selectScenarioById(r.id, true); }
  else if (r.kind === "buildmode") { openBuildStudio(); setBuildDiscipline(r.id); }
  else if (r.kind === "mepxray") toggleMepXray();
  else if (r.kind === "explode") toggleExplodeQuick();
  else if (r.kind === "part") selectPartById(r.partId, true);
  else if (r.kind === "gis") setGisLens(r.id);
  else if (r.kind === "level") setArchLevel(r.id);
  else if (r.kind === "lens") activatePhotoLens(r.idx);
  else if (r.kind === "preset") applyPreset(r.id);
  else if (r.kind === "bookmark") applyCustomBookmarkById(r.id);
  else selectItem(r.id, true);
}

