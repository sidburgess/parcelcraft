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
    btn.textContent = "Exported";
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
  const isSimple = typeof getUxMode === "function" ? getUxMode() !== "pro" : true;
  const cntEl = document.getElementById("equip-count");
  if (cntEl) cntEl.textContent = rows.length === allEquip.length ? `${allEquip.length} ${allEquip.length === 1 ? "item" : "items"}` : `${rows.length} of ${allEquip.length}`;
  const today = new Date().toISOString().slice(0, 10);
  const canOpenManuals = typeof window.openDocVaultSearch === "function" && window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.exists;
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const structOpts = (structs.length ? structs : [{ id: "STR-01", name: "Main building" }]).map(s => `<option value="${escHtml(s.id)}">${escHtml(s.name || s.id)}</option>`).join("");
  const addFormHtml = _showAddEquipForm ? `
      <div class="pc-set-card equip-add-form">
        <div class="pc-card-head"><h3 class="pc-card-title">Add equipment</h3></div>
        <div class="pc-card-form pc-card-form-3">
          <label class="pc-field" data-span="2">Name *<input type="text" class="build-input eq-add-name" placeholder="e.g., Furnace" /></label>
          <label class="pc-field">Status<select class="build-select eq-add-priority">
            <option value="ACTIVE">In service</option>
            <option value="MAINTENANCE">Needs service</option>
            <option value="SAFETY">Safety concern</option>
            <option value="RETIRED">Retired</option>
          </select></label>
          <label class="pc-field">Building<select class="build-select eq-add-struct">${structOpts}</select></label>
          <label class="pc-field">Location<input type="text" class="build-input eq-add-loc" placeholder="e.g., Utility room" /></label>
          <label class="pc-field">Make, model, or capacity<input type="text" class="build-input eq-add-spec" placeholder="Optional" /></label>
          <label class="pc-field">Powered or fed by<input type="text" class="build-input eq-add-feed" placeholder="e.g., Breaker 12 or main valve" /></label>
          <label class="pc-field">Reference code<input type="text" class="build-input eq-add-code" placeholder="Optional, e.g., EQ-01" /></label>
          <label class="pc-field">Notes<input type="text" class="build-input eq-add-notes" placeholder="Filter size, last inspection, and so on" /></label>
        </div>
        <div class="pc-card-foot">
          <button type="button" class="btn-secondary" onclick="toggleAddEquipmentForm(false)">Cancel</button>
          <button type="button" onclick="saveNewEquipmentEntryUI(this)" class="btn-primary">Save equipment</button>
        </div>
      </div>` : "";
  if (!rows.length) {
    box.innerHTML = addFormHtml + `<div class="pc-sheet"><div class="pc-sheet-empty">${allEquip.length ? "No equipment matches this filter." : "No equipment yet. Use Add equipment to record your furnace, water heater, well pump, or panels."}</div></div>`;
    return;
  }
  const STATE = {
    SAFETY: { tone: "danger", label: "Safety concern" },
    MAINTENANCE: { tone: "waiting", label: "Needs service" },
    ACTIVE: { tone: "ready", label: "In service" },
    RETIRED: { tone: "neutral", label: "Retired" }
  };
  const PLACEHOLDERS = /^(general \/ utility|standard specification|unassigned utility feed)$/i;
  const fmtCost = (n) => `\$${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  box.innerHTML = addFormHtml + `<div class="pc-sheet">` + rows.map(({ r, origIdx }) => {
    const st = STATE[r.priority] || { tone: "neutral", label: r.priority || "Unknown" };
    const logs = getMaintEntriesForCode(r.code);
    const metaParts = [r.location, r.makeModel, r.feed ? `Fed by ${r.feed}` : ""].filter(v => v && !PLACEHOLDERS.test(String(v)) && !/^Fed by unassigned/i.test(String(v)));
    const logsHtml = logs.length > 0
      ? `<ul class="pc-svc-log" aria-label="Service history for ${escHtml(r.name)}">
          ${logs.map(lg => `
            <li>
              <span><span class="pc-num">${escHtml(lg.date)}</span>${lg.cost > 0 ? ` · <span class="pc-num">${fmtCost(lg.cost)}</span>` : ""} · ${escHtml(lg.notes)}</span>
              <button type="button" onclick="deleteEquipServiceEntry('${escHtml(lg.id)}')" class="pc-btn-ghost pc-btn-ghost-danger" aria-label="Remove service entry from ${escHtml(lg.date)}">Remove</button>
            </li>`).join("")}
        </ul>`
      : "";
    const formHtml = _openServiceFormCode === r.code
      ? `<div class="equip-svc-form pc-svc-form">
          <label class="pc-field">Date<input type="date" class="build-input svc-date" value="${today}" /></label>
          <label class="pc-field">Cost ($)<input type="number" step="1" min="0" placeholder="0" class="build-input svc-cost" /></label>
          <label class="pc-field pc-svc-notes">What was done *<input type="text" placeholder="e.g., Replaced filter, annual inspection" class="build-input svc-notes" /></label>
          <div class="pc-svc-actions">
            <button type="button" onclick="toggleEquipServiceForm('${escHtml(r.code)}')" class="btn-secondary">Cancel</button>
            <button type="button" onclick="saveEquipServiceEntry(this, '${escHtml(r.code)}')" class="btn-primary">Save entry</button>
          </div>
        </div>`
      : "";
    const manualsBtn = canOpenManuals
      ? `<button type="button" onclick="closeEquipmentRegister(); openDocVaultSearch('${escHtml(r.code)}', '${escHtml(r.name).replace(/'/g, "&#39;")}')" class="pc-btn-ghost">Manuals</button>`
      : "";
    const delBtn = (!window.__parcelCraftActiveRichPack && r.code)
      ? `<button type="button" onclick="deleteEquipmentEntryUI('${escHtml(r.code)}')" class="pc-btn-ghost pc-btn-ghost-danger" aria-label="Remove ${escHtml(r.name)}">Remove</button>`
      : "";
    return `
    <div class="pc-item-row equip-item">
      <div class="pc-item-row-main">
        <div class="pc-item-row-name">
          <strong>${escHtml(r.name)}</strong>
          <span class="pc-state" data-tone="${st.tone}">${escHtml(st.label)}</span>
          ${!isSimple && r.code ? `<span class="gap-chip">${escHtml(r.code)}</span>` : ""}
        </div>
        ${metaParts.length ? `<div class="equip-meta">${metaParts.map(escHtml).join(" · ")}</div>` : ""}
        ${r.notes ? `<div class="pc-item-row-note">${escHtml(r.notes)}</div>` : ""}
      </div>
      <div class="pc-item-row-actions">
        <button type="button" onclick="toggleEquipServiceForm('${escHtml(r.code)}')" class="pc-btn-ghost" aria-expanded="${_openServiceFormCode === r.code}">Log service${logs.length ? ` (${logs.length})` : ""}</button>
        ${manualsBtn}
        <button type="button" onclick="flyToEquipmentRow(${origIdx})" class="pc-btn-ghost">Show in 3D</button>
        ${delBtn}
      </div>
      ${logsHtml || formHtml ? `<div class="pc-item-row-extra">${logsHtml}${formHtml}</div>` : ""}
    </div>`;
  }).join("") + `</div>`;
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
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}


// ============================================================================
// Global Command & Search Palette ('/' or Ctrl+K)
// ============================================================================
let cmdOpen = false, cmdResults = [], cmdIdx = 0;
function syncSearchClosedState() {
  cmdOpen = false;
}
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
  const isSimple = typeof isSimpleUxMode === "function" && isSimpleUxMode();

  [
    { wsId: "home", title: "Home", sub: "Property overview, reminders, and quick actions" },
    { wsId: "3d", title: "3D View", sub: "Explore your land, buildings, and utilities in 3D" },
    { wsId: "properties", title: "Properties", sub: "Switch properties, edit buildings, rooms, and land boundaries" },
    { wsId: "projects", title: "Projects", sub: "Plan renovations, budgets, shopping lists, and receipts" },
    { wsId: "utilities", title: "Utilities", sub: "Breaker panels, power capacity, water lines, bills, and lab tests" },
    { wsId: "library", title: "Library", sub: "Missing details, field notes, photos, and printable reports" },
    { wsId: "settings", title: "Settings", sub: "Appearance, units, files, backups, updates, and privacy" },
    { wsId: "help", title: "Help", sub: "Step-by-step guides and keyboard shortcuts" },
    { wsId: "assistant", title: "Assistant", sub: "Ask questions about your buildings, setbacks, panels, or budget" },
    { wsId: "views", title: "Saved views", sub: "Jump to bookmarked camera angles around your property" }
  ].forEach(pg => {
    if (!q || `${pg.wsId} ${pg.title} ${pg.sub} page workspace open go to`.toLowerCase().includes(q)) {
      list.push({ kind: "workspace", wsId: pg.wsId, cat: "Page", title: pg.title, sub: pg.sub });
    }
  });

  if (!q || "mep wires wiring romex conduit switches outlets gfci breaker panel meter vents ducts hvac plumbing pex pvc thermostat smoke xray x-ray walls inside".includes(q) || q.includes("wire") || q.includes("mep") || q.includes("vent") || q.includes("switch") || q.includes("outlet") || q.includes("duct") || q.includes("xray") || q.includes("pipe")) {
    list.push({ kind: "mepxray", cat: "Action", title: "See inside walls and ceilings (U)", sub: "Make walls and roofs semi-transparent to inspect wiring, pipes, outlets, and vents" });
  }
  if (!q || "explode assembly screws fasteners hinges clips bolts gussets sheets purlins girts studs roof framing panels".includes(q) || q.includes("explode") || q.includes("screw") || q.includes("hinge") || q.includes("panel")) {
    list.push({ kind: "explode", cat: "Action", title: "Pull building layers apart (X)", sub: "Separate roof, walls, framing, and utility runs so you can inspect inside" });
  }
  if (!q || "tree buildings items list hide isolate search browse".includes(q) || q.includes("tree") || q.includes("bom") || q.includes("list")) {
    list.push({ kind: "tree", cat: "Action", title: "Open buildings and items tree ([)", sub: "Browse, filter, hide, or isolate any building, room, or part in 3D" });
  }
  if (q && q.length >= 2) {
    const cat = ensurePropertyCatalog();
    const qToks = q.split(/\s+/).filter(Boolean);
    for (let i = 0, hits = 0; i < cat.partsList.length && hits < 9; i++) {
      const pm = cat.partsList[i];
      const hay = `${pm.name} ${pm.partId} ${pm.cat} ${PART_CAT_LABELS[pm.cat]||""} ${pm.code} ${pm.mat}`.toLowerCase();
      if (qToks.every(tk => hay.indexOf(tk) !== -1)) {
        hits++;
        list.push({ kind: "part", cat: "3D part", partId: pm.partId, title: pm.name, sub: `${pm.dims} · ${zoneLabelForParentId(pm.parentId)}` });
      }
    }
  }
  [
    { id: "topo", title: "Slope and elevation contours", sub: "Ground height lines and water runoff direction" },
    { id: "soil", title: "Soil types and drainage", sub: "Soil classifications, drainage groups, and bearing strength" },
    { id: "legal", title: "Lot lines, setbacks, and easements", sub: "Recorded setbacks, easements, and buildable area" },
    { id: "climate", title: "Sun, wind, and snow load", sub: "Prevailing wind, sun paths, and roof solar potential" }
  ].forEach(ov => {
    if (q && (`${ov.id} ${ov.title} ${ov.sub} gis overlay lidar soil gas solar wind snow setback`.toLowerCase().includes(q))) {
      list.push({ kind: "gis", cat: "Map layer", id: ov.id, title: ov.title, sub: ov.sub });
    }
  });
  ARCH_LEVELS.forEach(lv => {
    if (q && (`${lv.id} ${lv.short} ${lv.aia} ${lv.desc} attic elevation level floor datum`.toLowerCase().includes(q))) {
      list.push({ kind: "level", cat: "Level", id: lv.id, title: isSimple ? (lv.short || lv.aia) : lv.aia, sub: lv.desc });
    }
  });
  if (typeof PHOTO_LENSES !== "undefined") {
    PHOTO_LENSES.forEach((pl, idx) => {
      if (!q || pl.title.toLowerCase().includes(q) || "photo lens camera".includes(q)) {
        list.push({ kind: "lens", cat: "Camera", idx, title: pl.title, sub: `Eye-level photo view · ${formatTod(pl.tod)}` });
      }
    });
  }
  if (typeof SCEN_STATE !== "undefined") {
    SCEN_STATE.scenarios.forEach(sc => {
      if (!q || `${sc.name} ${sc.desc} scenario build project plan`.toLowerCase().includes(q)) {
        list.push({ kind: "scenario", cat: "Plan", id: sc.id, title: sc.name, sub: sc.locked ? "Existing property (baseline)" : `${sc.elements.length} added · ${sc.demolishedIds.length} removed` });
      }
    });
    BUILD_DISCIPLINES.forEach(d => {
      if (!q || `${d.label} ${d.desc} build mode draw`.toLowerCase().includes(q)) {
        const simpleSubs = {
          structure: "Draw walls, floors, roofs, decks, and framing",
          electrical: "Sketch wiring, outlets, switches, and panels",
          plumbing: "Lay out water pipes, drains, valves, and fixtures",
          hvac: "Add ducts, vents, heating, and cooling units",
          site: "Draw driveways, fences, trenches, and yard features",
          demo: "Mark existing items to remove or replace"
        };
        list.push({ kind: "buildmode", cat: "Draw tool", id: d.id, title: d.label, sub: (isSimple && simpleSubs[d.id]) ? simpleSubs[d.id] : d.desc });
      }
    });
  }
  Object.values(ITEMS).forEach(it => {
    const hay = `${it.id} ${it.name} ${it.group} ${it.elevations||""} ${it.materials} ${it.mep} ${(it.gapIds||[]).join(" ")} ${it.notes}`.toLowerCase();
    if (!q || hay.includes(q)) list.push({ kind: "item", cat: "Building", id: it.id, title: it.name, sub: `${it.group}${it.elevations ? ` · ${it.elevations}` : ""}` });
  });
  VIEW_PRESETS.forEach(vp => {
    if (q && `${vp.label} ${vp.group}`.toLowerCase().includes(q)) list.push({ kind: "preset", cat: "View", id: vp.id, title: vp.label, sub: vp.group });
  });
  if (typeof window !== "undefined" && Array.isArray(window.__customBookmarks)) {
    window.__customBookmarks.forEach(bm => {
      if (!q || `${bm.label} bookmark saved view`.toLowerCase().includes(q)) {
        list.push({ kind: "bookmark", cat: "Saved view", id: bm.id, title: bm.label, sub: `${bm.createdAt || "Saved camera angle"}` });
      }
    });
  }
  cmdResults = list.slice(0, 24); cmdIdx = 0; renderSearchList();
}
function renderSearchList() {
  const box = document.getElementById("cmd-results");
  if (!box) return;
  if (!cmdResults.length) { box.innerHTML = `<div style="padding:18px; color:var(--muted-foreground); text-align:center;">No matching pages, buildings, or actions</div>`; return; }
  box.innerHTML = cmdResults.map((r, i) => `
    <div role="option" aria-selected="${i === cmdIdx ? "true" : "false"}" tabindex="0" onclick="execSearchResult(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();execSearchResult(${i});}" class="cmd-row ${i === cmdIdx ? "active" : ""}">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div style="min-width:0;">
          <div style="font-weight:600;">${escHtml(r.title)}</div>
          <div style="font-size:12px; color:var(--muted-foreground);">${escHtml(r.sub)}</div>
        </div>
        ${r.cat ? `<span class="pc-status-tag" style="flex-shrink:0;">${escHtml(r.cat)}</span>` : ""}
      </div>
    </div>`).join("");
}
function execSearchResult(idx) {
  const r = cmdResults[idx];
  cmdOpen = false;
  const m = document.getElementById("cmd-modal");
  if (m) m.style.display = "none";
  if (!r) return;
  if (r.kind === "workspace") {
    if (typeof setActiveWorkspace === "function") setActiveWorkspace(r.wsId);
    return;
  }
  if (typeof setActiveWorkspace === "function") setActiveWorkspace("3d");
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
if (typeof globalThis !== "undefined") {
  globalThis.syncSearchClosedState = syncSearchClosedState;
}
if (typeof window !== "undefined") {
  window.syncSearchClosedState = syncSearchClosedState;
}

