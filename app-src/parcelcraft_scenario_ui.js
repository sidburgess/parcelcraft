// ============================================================================
// Scenarios & Discipline Build Studio UI + Viewport Authoring
// ============================================================================
let _showInlineNewScen = false;
let _inlineRenameScenId = null;
let _showInlineMergeBox = false;

function populateScenarioSelect() {
  const sel = document.getElementById("scenario-select");
  if (!sel || typeof SCEN_STATE === "undefined") return;
  sel.innerHTML = SCEN_STATE.scenarios.map(s =>
    `<option value="${escHtml(s.id)}" ${s.id === SCEN_STATE.activeId ? "selected" : ""}>${escHtml(s.id === AS_BUILT_SCENARIO_ID ? "Existing property" : s.name)}</option>`
  ).join("");
  sel.value = SCEN_STATE.activeId;
  const menu = document.getElementById("scenario-picker-menu");
  if (menu) {
    menu.innerHTML = `<div class="tb-dd-group" role="presentation">Design Options</div>` + SCEN_STATE.scenarios.map(s => {
      const lbl = s.id === AS_BUILT_SCENARIO_ID ? "Existing property" : s.name;
      const act = s.id === SCEN_STATE.activeId;
      return `<button type="button" class="tb-dd-item" role="option" tabindex="${act ? "0" : "-1"}" aria-selected="${act ? "true" : "false"}" data-dd-val="${escHtml(s.id)}" onclick="selectTopScenarioItem(this.getAttribute('data-dd-val'))"><span class="tb-dd-chk">${act ? "✓" : ""}</span><span class="tb-dd-lbl">${escHtml(lbl)}</span></button>`;
    }).join("");
  }
  if (typeof syncTopDropdownLabels === "function") syncTopDropdownLabels();
}

function syncScenarioAfterMutation(flyFocus = false) {
  populateScenarioSelect();
  SCEN_STATE.version++;
  sceneDirty = true;
  shadowDirty = true;
  if (flyFocus) {
    const sc = getActiveScenario();
    if (sc && sc.focus) {
      startFlight({
        target: { x: -sc.focus.w, y: sc.focus.n, z: sc.focus.z || 2 },
        dist: sc.focus.dist || 90,
        el: sc.focus.el || 0.56,
        ortho: false
      });
    }
  }
  renderPlannerPane();
  if (state.inspectorOpen) syncInspector();
  requestRender();
}

function openFirstEditableScenarioUI() {
  const list = (typeof SCEN_STATE !== "undefined" && Array.isArray(SCEN_STATE.scenarios)) ? SCEN_STATE.scenarios : [];
  const first = list.find(s => s && !s.locked);
  if (first) {
    selectScenarioById(first.id);
    if (typeof setPlannerSubTab === "function") setPlannerSubTab("build");
    return first.id;
  }
  if (typeof promptNewScenario === "function") promptNewScenario();
  return null;
}

function selectScenarioById(id, flyTo = true) {
  if (!getScenarioById(id)) return;
  SCEN_STATE.activeId = id;
  SCEN_STATE.draftPts = [];
  SCEN_STATE.selectedElementId = null;
  if (id !== AS_BUILT_SCENARIO_ID && SCEN_STATE.viewMode === "as-built") {
    SCEN_STATE.viewMode = "proposed";
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(flyTo);
}

function onScenarioSelectChange(id) {
  selectScenarioById(id, true);
}

function openBuildStudio() {
  if (state.leftTab !== "planner") setLeftTab("planner");
  setPlannerSubTab("build");
}

function setPlannerSubTab(tab) {
  SCEN_STATE.activeTab = tab === "build" ? "build" : "scenarios";
  document.getElementById("planner-tab-scenarios")?.setAttribute("data-active", SCEN_STATE.activeTab === "scenarios" ? "true" : "false");
  document.getElementById("planner-tab-build")?.setAttribute("data-active", SCEN_STATE.activeTab === "build" ? "true" : "false");
  const sDiv = document.getElementById("planner-sub-scenarios");
  const bDiv = document.getElementById("planner-sub-build");
  if (sDiv) sDiv.style.display = SCEN_STATE.activeTab === "scenarios" ? "block" : "none";
  if (bDiv) bDiv.style.display = SCEN_STATE.activeTab === "build" ? "block" : "none";
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function setScenarioViewMode(mode) {
  if (!["as-built", "proposed", "diff"].includes(mode)) return;
  SCEN_STATE.viewMode = mode;
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function setScenarioPhaseFilter(phase) {
  SCEN_STATE.phaseFilter = phase || "ALL";
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function onScenarioUndoClick() {
  undoScenarioEdit();
}

function onScenarioRedoClick() {
  redoScenarioEdit();
}

function promptNewScenario(presetName) {
  if (typeof presetName === "string" && presetName.trim()) {
    _showInlineNewScen = false;
    createScenario(presetName.trim());
    setPlannerSubTab("build");
    syncScenarioAfterMutation(false);
    return;
  }
  _showInlineNewScen = true;
  if (state.leftTab !== "planner") setLeftTab("planner");
  setPlannerSubTab("scenarios");
  renderPlannerPane();
  setTimeout(() => document.getElementById("scen-new-name-input")?.focus(), 20);
}

function confirmNewScenarioUI() {
  const inp = document.getElementById("scen-new-name-input");
  const nm = String(inp ? inp.value : "").trim() || `Project Scenario ${SCEN_STATE.scenarios.length}`;
  _showInlineNewScen = false;
  createScenario(nm);
  setPlannerSubTab("build");
  syncScenarioAfterMutation(false);
}

function cancelNewScenarioUI() {
  _showInlineNewScen = false;
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function cloneActiveScenarioUI() {
  duplicateScenario(SCEN_STATE.activeId);
  syncScenarioAfterMutation(false);
}

function startRenameScenarioUI(id) {
  _inlineRenameScenId = id;
  const sc = getScenarioById(id);
  renderPlannerPane();
  const inp = document.getElementById("scen-rename-input");
  if (inp && sc) inp.value = sc.name;
  setTimeout(() => inp?.focus(), 20);
}

function confirmRenameScenarioUI() {
  const inp = document.getElementById("scen-rename-input");
  const targetId = _inlineRenameScenId || SCEN_STATE.activeId;
  if (inp && inp.value.trim()) renameScenario(targetId, inp.value.trim());
  _inlineRenameScenId = null;
  syncScenarioAfterMutation(false);
}

function cancelRenameScenarioUI() {
  _inlineRenameScenId = null;
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function deleteScenarioUI(id) {
  deleteScenario(id);
  syncScenarioAfterMutation(false);
}

function mergeIntoActiveScenarioUI() {
  if (isBaselineScenarioActive()) return;
  _showInlineMergeBox = !_showInlineMergeBox;
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function confirmMergeScenarioUI() {
  const srcSel = document.getElementById("scen-merge-src");
  const srcId = srcSel ? srcSel.value : "";
  _showInlineMergeBox = false;
  if (srcId && mergeScenarios(SCEN_STATE.activeId, srcId)) {
    syncScenarioAfterMutation(false);
  } else {
    renderPlannerPane();
  }
}

function exportActiveScenarioBomCsv() {
  const sc = getActiveScenario();
  if (!sc) return;
  const csvText = buildScenarioBomCsvString(sc);
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${pSlug}_${slug}_Takeoff_${today}.csv`, csvText, "Scenarios");
  const btn = document.getElementById("btn-scen-bom");
  if (btn) {
    btn.textContent = "BOM CSV";
    setTimeout(() => { btn.textContent = "BOM CSV"; }, 1500);
  }
}

function exportActiveScenarioReportMd() {
  const sc = getActiveScenario();
  if (!sc) return;
  const tk = computeScenarioTakeoff(sc);
  const today = new Date().toISOString().slice(0, 10);
  const mdSafe = (v) => String(v == null ? "" : v).replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
  const lines = [
    `# ${sc.name}`,
    ``,
    `- **Scenario ID:** \`${sc.id}\``,
    `- **Target Building:** ${sc.targetId || "STR-01"}`,
    `- **Generated:** ${today}`,
    `- **Description:** ${sc.desc || "Custom property planning scenario"}`,
    ``,
    `## Executive Takeoff Summary`,
    ``,
    `| Metric | Quantity |`,
    `| --- | --- |`,
    `| Proposed Elements | ${tk.elementCount} |`,
    `| Demolished Baseline Items | ${tk.demoCount} |`,
    `| Estimated Material Cost | \$${tk.totalMatCost} |`,
    `| Estimated DIY Labor | ${tk.totalLaborHrs} hrs |`,
    `| Framing Studs | ${tk.studs} ea |`,
    `| Wall Plates | ${tk.plateLf} LF |`,
    `| Drywall / OSB Sheets | ${tk.drySheets} sheets |`,
    `| Pipe / Wire / Duct Runs | ${tk.pipeWireLf} LF |`,
    `| Concrete / Gravel Volume | ${tk.concreteCy} CY |`,
    ``,
    `## Cost Breakdown by Discipline`,
    ``,
    `| Discipline | Items | Material Cost | Labor Hours |`,
    `| --- | --- | --- | --- |`
  ];
  BUILD_DISCIPLINES.forEach(d => {
    const row = tk.byDisc && tk.byDisc[d.id];
    if (row && row.count > 0) {
      lines.push(`| ${d.label} | ${row.count} | \$${Math.round(row.matCost)} | ${row.laborHrs.toFixed(1)}h |`);
    }
  });
  lines.push(
    ``,
    `## Detailed Element Scope Schedule`,
    ``,
    `| Phase | Discipline | Element | Spec | Elevation (ft) | Quantity / Summary | Est. Cost | Notes |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- |`
  );
  (sc.elements || []).forEach(el => {
    const etk = computeElementTakeoff(el);
    const dInfo = getBuildDiscInfo(el.disc);
    const elRange = `${Number(el.z0 || 0).toFixed(1)}' to ${Number(el.z1 || 0).toFixed(1)}'`;
    lines.push(`| ${mdSafe(el.phase)} | ${mdSafe(dInfo.label)} | ${mdSafe(el.name)} | ${mdSafe(el.spec)} | ${elRange} | ${mdSafe(etk.summary)} | \$${etk.matCost} | ${mdSafe(el.notes || "")} |`);
  });
  if ((sc.demolishedIds || []).length > 0) {
    lines.push(``, `## Demolished As-Built Baseline Items`, ``);
    sc.demolishedIds.forEach(pid => {
      lines.push(`- \`${pid}\``);
    });
  }
  const mdText = lines.join("\r\n") + "\r\n";
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerTextDownload(`${pSlug}_${slug}_Project_Brief.md`, mdText, "text/markdown", "Scenarios");
  const btn = document.getElementById("btn-scen-report");
  if (btn) {
    btn.textContent = "Scope MD";
    setTimeout(() => { btn.textContent = "Scope MD"; }, 1500);
  }
}

function renderCompositeSnapshotDataUrl(titleOverride) {
  render();
  const w = glCanvas.width || glCanvas.clientWidth || 1280;
  const h = glCanvas.height || glCanvas.clientHeight || 720;
  const barH = 54;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h + barH;
  const octx = out.getContext("2d");
  octx.fillStyle = "#0b1120";
  octx.fillRect(0, 0, w, h + barH);
  octx.drawImage(glCanvas, 0, 0, w, h);
  octx.drawImage(hudCanvas, 0, 0, w, h);

  // AIA Architectural Title Block
  octx.fillStyle = "#0f172a";
  octx.fillRect(0, h, w, barH);
  octx.fillStyle = "#38bdf8";
  octx.fillRect(0, h, w, 2);

  const sc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
  const scenTitle = titleOverride || (sc ? sc.name : "As-Built Baseline");
  const today = new Date().toISOString().slice(0, 10);
  const scaleMeta = `${state.photoreal ? "Photoreal" : "BIM"} · ${state.archLevel || "FULL"} · Zoom ${Math.round(state.dist || 0)}'`;

  const propHdr = ((typeof getActivePropertyDisplayTitle === "function" ? getActivePropertyDisplayTitle() : "ParcelCraft Property") + " · PARCELCRAFT").toUpperCase();
  const datumLbl = (typeof getActivePropertyProfile === "function" && getActivePropertyProfile().datumLabel) ? getActivePropertyProfile().datumLabel : "BM 0'-0\" = SITE GRADE";

  octx.textBaseline = "middle";
  octx.fillStyle = "#f8fafc";
  octx.font = "700 15px system-ui, -apple-system, Segoe UI, sans-serif";
  octx.textAlign = "left";
  octx.fillText(propHdr, 16, h + 18);

  octx.fillStyle = "#94a3b8";
  octx.font = "500 12px ui-monospace, SFMono-Regular, Consolas, monospace";
  octx.fillText(scaleMeta, 16, h + 38);

  octx.textAlign = "center";
  octx.fillStyle = "#38bdf8";
  octx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
  octx.fillText(scenTitle, Math.round(w / 2), h + 28);

  octx.textAlign = "right";
  octx.fillStyle = "#e2e8f0";
  octx.font = "600 12px ui-monospace, SFMono-Regular, Consolas, monospace";
  octx.fillText(`${today} · ${datumLbl}`, w - 16, h + 28);

  return out.toDataURL("image/png");
}

function captureViewportSnapshotPng() {
  const dataUrl = renderCompositeSnapshotDataUrl();
  const sc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
  const slug = (sc ? sc.id : "as_built").replace(/[^A-Za-z0-9_-]/g, "_");
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const fname = `${pSlug}_${slug}_${stamp}.png`;
  if (typeof window.__desktopExportPng === "function") {
    window.__desktopExportPng(fname, dataUrl, "Snapshots");
  } else {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fname;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 1000);
  }
  const btn = document.getElementById("btn-capture-snap");
  if (btn) {
    btn.textContent = "Saved";
    setTimeout(() => { btn.textContent = "Snap"; }, 1500);
  }
}

function captureMultiViewSnapshots(sc) {
  const saved = {
    target: { x: state.target.x, y: state.target.y, z: state.target.z },
    az: state.az,
    el: state.el,
    dist: state.dist,
    ortho: state.ortho,
    navMode: state.navMode,
    elevView: state.elevView,
    cutZ: state.cutZ,
    archLevel: state.archLevel,
    stripSheathing: state.stripSheathing,
    secMode: state.secMode
  };
  let view3d = "", viewPlan = "", viewElev = "";
  try {
    flight = null;
    view3d = renderCompositeSnapshotDataUrl(`${sc.name} — 3D Perspective`);

    const bk = sc.targetId === "STR-01" ? "HOUSE" : sc.targetId;
    const sb = (typeof STRUCT_BOUNDS !== "undefined" && STRUCT_BOUNDS[bk]) ? STRUCT_BOUNDS[bk] : null;
    let cx = saved.target.x, cy = saved.target.y, cz = saved.target.z, span = 80;
    if (sb) {
      cx = 0.5 * (sb[0] + sb[1]);
      cy = 0.5 * (sb[2] + sb[3]);
      span = Math.max(46, Math.max(sb[1] - sb[0], sb[3] - sb[2]) * 1.35);
    } else if (sc.elements && sc.elements.length > 0) {
      let sw = 0, sn = 0, cnt = 0;
      sc.elements.forEach(el => (el.pts || []).forEach(p => { sw += p[0]; sn += p[1]; cnt++; }));
      if (cnt > 0) { cx = -(sw / cnt); cy = sn / cnt; }
    }

    state.navMode = "orbit";
    state.secMode = 0;
    state.target = { x: cx, y: cy, z: 4.0 };
    state.ortho = true;
    state.elevView = "plan";
    state.az = 0.0;
    state.el = 1.568;
    state.dist = span;
    if (bk === "HOUSE") {
      setArchLevel("L1", true);
    } else {
      setArchLevel("FULL", true);
    }
    viewPlan = renderCompositeSnapshotDataUrl(`${sc.name} — Top Plan`);

    state.az = 0.0;
    state.el = 0.03;
    state.dist = span;
    state.target = { x: cx, y: cy, z: 6.5 };
    setArchLevel("FULL", true);
    viewElev = renderCompositeSnapshotDataUrl(`${sc.name} — South Elevation`);
  } finally {
    flight = null;
    state.target = saved.target;
    state.az = saved.az;
    state.el = saved.el;
    state.dist = saved.dist;
    state.ortho = saved.ortho;
    state.navMode = saved.navMode;
    state.elevView = saved.elevView;
    state.secMode = saved.secMode;
    setArchLevel(saved.archLevel || "FULL", true);
    state.cutZ = saved.cutZ;
    state.stripSheathing = saved.stripSheathing;
    syncStoreyPoleUI();
    render();
  }
  return { view3d, viewPlan, viewElev };
}

function exportActiveScenarioPlanSheetHtml() {
  const sc = getActiveScenario();
  if (!sc) return;
  const tk = computeScenarioTakeoff(sc);
  const qa = runScenarioPreflightQA(sc);
  const shop = buildAggregatedShoppingList([sc], 10);
  const snaps = captureMultiViewSnapshots(sc);
  const today = new Date().toISOString().slice(0, 10);
  const discRowsHtml = BUILD_DISCIPLINES.map(d => {
    const row = tk.byDisc && tk.byDisc[d.id];
    if (!row || row.count === 0) return "";
    return `<tr><td>${escHtml(d.label)}</td><td>${row.count}</td><td>\$${Math.round(row.matCost).toLocaleString()}</td><td>${row.laborHrs.toFixed(1)}h</td></tr>`;
  }).join("");
  const orderRowsHtml = shop.items.map(it => `
    <tr><td>${escHtml(it.aisle)}</td><td><strong>${escHtml(it.item)}</strong></td><td>${it.orderQty} ${escHtml(it.unit)}</td><td>${escHtml(it.packNote)}</td><td>\$${it.estCost.toLocaleString()}</td></tr>
  `).join("");
  const qaRowsHtml = qa.findings.slice(0, 25).map(f => `
    <tr><td><strong>${escHtml(f.severity)}</strong></td><td>${escHtml(f.code)}</td><td>${escHtml(f.elName)}</td><td>${escHtml(f.detail)}</td></tr>
  `).join("");
  const scopeRowsHtml = (sc.elements || []).map(el => {
    const etk = computeElementTakeoff(el);
    const dInfo = getBuildDiscInfo(el.disc);
    const elRange = `${Number(el.z0 || 0).toFixed(1)}' to ${Number(el.z1 || 0).toFixed(1)}'`;
    return `<tr><td>${escHtml(el.phase)}</td><td>${escHtml(dInfo.label)}</td><td><strong>${escHtml(el.name)}</strong></td><td>${escHtml(el.spec)}</td><td>${elRange}</td><td>${escHtml(etk.summary)}</td><td>\$${etk.matCost}</td><td>${escHtml(el.notes || "")}</td></tr>`;
  }).join("");
  const demoHtml = (sc.demolishedIds || []).length > 0
    ? `<h2>Demolished Baseline Items (${sc.demolishedIds.length})</h2><ul>${sc.demolishedIds.map(pid => `<li><code>${escHtml(pid)}</code></li>`).join("")}</ul>`
    : "";

  const propTitleHtml = escHtml(typeof getActivePropertyDisplayTitle === "function" ? getActivePropertyDisplayTitle() : "ParcelCraft Property");
  const ownerName = (typeof window !== "undefined" && window.__desktopAppSettings && window.__desktopAppSettings.ownerName) ? String(window.__desktopAppSettings.ownerName).trim() : "";
  const ownerSuffix = ownerName ? ` &middot; Owner: ${escHtml(ownerName)}` : "";
  const datumHtml = escHtml((typeof getActivePropertyProfile === "function" && getActivePropertyProfile().datumLabel) ? getActivePropertyProfile().datumLabel : "BM 0'-0\" = Site Grade");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>3-Sheet Contractor Drawing Package — ${escHtml(sc.name)}</title>
<style>
  @page { size: landscape; margin: 0.4in; }
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 20px; font-size: 12px; }
  .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; }
  .print-btn { padding: 7px 14px; border-radius: 6px; border: none; background: #2563eb; color: #ffffff; font-weight: 700; cursor: pointer; font-size: 12px; }
  .sheet { margin-bottom: 28px; }
  @media print { .no-print { display: none !important; } body { padding: 0; } .sheet { page-break-after: always; margin-bottom: 0; } .sheet:last-child { page-break-after: auto; } }
  .sheet-hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
  .sheet-hdr h1 { margin: 0; font-size: 20px; }
  .sheet-meta { text-align: right; font-family: ui-monospace, Consolas, monospace; font-size: 12px; color: #334155; }
  .snap-img { width: 100%; border: 1px solid #94a3b8; border-radius: 6px; margin-bottom: 12px; display: block; }
  .two-up { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
  .kpi-lbl { font-size: 12px; color: #475569; font-weight: 700; text-transform: uppercase; }
  .kpi-val { font-size: 17px; font-weight: 800; margin-top: 2px; }
  h2 { font-size: 14px; margin: 12px 0 6px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
  th { background: #e2e8f0; font-weight: 700; }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <div><strong>${propTitleHtml} &middot; 3-Sheet Architectural Contractor Drawing Package</strong> &mdash; Print / Save as PDF</div>
    <button class="print-btn" onclick="window.print()">Print / save as PDF (3 sheets)</button>
  </div>

  <section class="sheet">
    <div class="sheet-hdr">
      <div><h1>${escHtml(sc.name)}</h1><div style="color:#475569; margin-top:2px;">${escHtml(sc.desc || "Proposed Scope Plan Sheet")}</div></div>
      <div class="sheet-meta"><div><strong>SHEET A-101 &middot; 3D OVERVIEW &middot; ${escHtml(sc.id)}</strong></div><div>Target: ${escHtml(sc.targetId || "STR-01")} &middot; Issued: ${today}${ownerSuffix}</div><div>${propTitleHtml} &middot; ${datumHtml}</div></div>
    </div>
    <img class="snap-img" src="${snaps.view3d}" alt="3D Plan View Snapshot" />
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-lbl">Elements</div><div class="kpi-val">${tk.elementCount}</div></div>
      <div class="kpi"><div class="kpi-lbl">Est. Materials</div><div class="kpi-val">\$${tk.totalMatCost.toLocaleString()}</div></div>
      <div class="kpi"><div class="kpi-lbl">Est. DIY Labor</div><div class="kpi-val">${tk.totalLaborHrs}h</div></div>
      <div class="kpi"><div class="kpi-lbl">Code QA</div><div class="kpi-val">${qa.errorCount} Err / ${qa.warnCount} Warn</div></div>
      <div class="kpi"><div class="kpi-lbl">Order SKUs (+10%)</div><div class="kpi-val">${shop.totalSkus} · \$${shop.grandEstCost.toLocaleString()}</div></div>
    </div>
  </section>

  <section class="sheet">
    <div class="sheet-hdr">
      <div><h1>Orthographic Plan &amp; Elevation Views</h1></div>
      <div class="sheet-meta"><div><strong>SHEET A-102 &middot; ORTHO PLAN &amp; ELEVATION &middot; ${escHtml(sc.id)}</strong></div><div>${propTitleHtml} &middot; ${today}</div></div>
    </div>
    <div class="two-up">
      <div><img class="snap-img" src="${snaps.viewPlan}" alt="Orthographic Plan" /></div>
      <div><img class="snap-img" src="${snaps.viewElev}" alt="Cardinal Elevation" /></div>
    </div>
    ${discRowsHtml ? `<h2>Cost Breakdown by Discipline</h2><table><thead><tr><th>Discipline</th><th>Items</th><th>Est. Material Cost</th><th>DIY Labor</th></tr></thead><tbody>${discRowsHtml}</tbody></table>` : ""}
  </section>

  <section class="sheet">
    <div class="sheet-hdr">
      <div><h1>Material Order, Code QA &amp; Scope Schedule</h1></div>
      <div class="sheet-meta"><div><strong>SHEET A-103 &middot; SCHEDULE &amp; ORDER &middot; ${escHtml(sc.id)}</strong></div><div>${propTitleHtml} &middot; ${today}</div></div>
    </div>
    <h2>Aggregated Store Order List (+10% Waste Factor · Est. \$${shop.grandEstCost.toLocaleString()})</h2>
    <table><thead><tr><th>Aisle</th><th>Material / SKU</th><th>Order Qty</th><th>Pack Note</th><th>Est. Cost</th></tr></thead><tbody>${orderRowsHtml || `<tr><td colspan="5" style="text-align:center;color:#64748b;">No order items.</td></tr>`}</tbody></table>
    ${qaRowsHtml ? `<h2>Pre-Flight Code &amp; Clash QA Findings (${qa.errorCount} Errors, ${qa.warnCount} Warnings, ${qa.infoCount} Info)</h2><table><thead><tr><th>Severity</th><th>Code</th><th>Element</th><th>Finding</th></tr></thead><tbody>${qaRowsHtml}</tbody></table>` : ""}
    <h2>Scope &amp; Construction Schedule</h2>
    <table><thead><tr><th>Phase</th><th>Discipline</th><th>Element</th><th>Specification</th><th>Elevation</th><th>Takeoff / Qty</th><th>Est. Cost</th><th>Field Notes</th></tr></thead><tbody>${scopeRowsHtml || `<tr><td colspan="8" style="text-align:center;color:#64748b;">No proposed elements in this scenario yet.</td></tr>`}</tbody></table>
    ${demoHtml}
  </section>
</body>
</html>`;

  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerTextDownload(`${pSlug}_${slug}_Plan_Sheet.html`, html, "text/html", "Sheets");
  const btn = document.getElementById("btn-scen-sheet");
  if (btn) {
    btn.textContent = "3-Sheet";
    setTimeout(() => { btn.textContent = "Plan Sheet"; }, 1500);
  }
}

function triggerScenarioImport() {
  document.getElementById("scenario-import-file")?.click();
}

function onScenarioFileImport(inputEl) {
  const f = inputEl && inputEl.files && inputEl.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      importScenarioJsonText(String(reader.result || ""));
      syncScenarioAfterMutation(true);
    } catch (e) {}
    inputEl.value = "";
  };
  reader.readAsText(f);
}

function restoreDemolishedPartUI(partId) {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const idx = sc.demolishedIds.indexOf(partId);
  if (idx === -1) return;
  pushScenarioUndo();
  sc.demolishedIds.splice(idx, 1);
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function flyToDemolishedPartUI(partId) {
  selectPartById(partId, true);
}

function selectProposedElementUI(elId, flyTo = false) {
  const sc = getActiveScenario();
  if (!sc) return;
  const el = sc.elements.find(x => x.id === elId);
  if (!el) return;
  SCEN_STATE.selectedElementId = el.id;
  const pid = `SCEN::${sc.id}::${el.id}`;
  const boxes = partBoxesById.get(pid);
  if (boxes && boxes.length) {
    selectPart(Object.assign({}, boxes[0].meta, { cx: boxes[0].cx, cy: boxes[0].cy, cz: boxes[0].cz }), flyTo, false);
  } else {
    state.selectedPart = null;
    state.inspectorOpen = true;
    syncInspector();
    syncStoreyPoleUI();
    if (flyTo && el.pts && el.pts[0]) {
      startFlight({ target: { x: -el.pts[0][0], y: el.pts[0][1], z: el.z0 || 2 }, dist: 22, el: 0.48, ortho: false });
    }
  }
  renderPlannerPane();
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function deleteProposedElementUI(elId) {
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const idx = sc.elements.findIndex(x => x.id === elId);
  if (idx === -1) return;
  pushScenarioUndo();
  sc.elements.splice(idx, 1);
  if (SCEN_STATE.selectedElementId === elId) {
    SCEN_STATE.selectedElementId = null;
    if (state.selectedPart && String(state.selectedPart.partId || "").startsWith("SCEN::")) {
      state.selectedPart = null;
    }
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function setBuildDiscipline(discId) {
  SCEN_STATE.buildMode = discId;
  const discTools = BUILD_TOOLS.filter(t => t.disc === discId);
  if (discTools.length) setActiveBuildTool(discTools[0].id);
  else renderBuildToolsUI();
}

function setActiveBuildTool(toolId) {
  SCEN_STATE.activeTool = toolId;
  SCEN_STATE.draftPts = [];
  SCEN_STATE.hoverWorldPt = null;
  if (SCEN_STATE.autoXrayBuild && ["electrical", "plumbing", "hvac"].includes(getBuildToolInfo(toolId).disc)) {
    if (!state.layers.mepXray) {
      state.layers.mepXray = true;
      const chk = document.getElementById("chk-mep-xray");
      if (chk) chk.checked = true;
      document.getElementById("btn-mep-xray")?.setAttribute("data-active", "true");
      sceneDirty = true;
    }
  }
  renderBuildToolsUI();
  requestRender();
}

function onBuildSpecChange(val) {
  SCEN_STATE.toolParams[SCEN_STATE.activeTool] = val;
  renderBuildToolsUI();
}

function onBuildWorkZChange(val) {
  const z = parseFloat(val);
  if (!Number.isNaN(z)) {
    SCEN_STATE.workZ = z;
    renderBuildToolsUI();
    requestRender();
  }
  if (typeof updateContextCoach === "function") updateContextCoach();
}

function setBuildWorkZ(z) {
  SCEN_STATE.workZ = z;
  const inp = document.getElementById("bparam-z");
  if (inp) inp.value = String(z);
  requestRender();
}

function onBuildHeightChange(val) {
  const h = parseFloat(val);
  if (!Number.isNaN(h) && h > 0.2) SCEN_STATE.heightFt = h;
}

function onBuildSnapChange(val) {
  const s = parseFloat(val);
  if (!Number.isNaN(s) && s > 0) SCEN_STATE.snapFt = s;
}

function onBuildPhaseChange(val) {
  SCEN_STATE.phaseTag = val || "Phase 1";
}

function onBuildOrthoChange(chk) {
  SCEN_STATE.orthoLock = !!chk;
}

function onBuildAutoXrayChange(chk) {
  SCEN_STATE.autoXrayBuild = !!chk;
}

function cancelBuildDraft() {
  SCEN_STATE.draftPts = [];
  renderBuildToolsUI();
  requestRender();
}

function finishBuildDraftRun() {
  const pts = SCEN_STATE.draftPts;
  if (!pts || pts.length < 2) return;
  commitBuiltElement(SCEN_STATE.activeTool, pts.slice());
}

function commitBuiltElement(toolId, pts) {
  let sc = getActiveScenario();
  if (!sc || sc.locked) return null;
  const tool = getBuildToolInfo(toolId);
  const spec = getToolSpec(toolId);
  pushScenarioUndo();
  const z0 = SCEN_STATE.workZ;
  const hDefault = (spec && spec.hFt) ? spec.hFt : SCEN_STATE.heightFt;
  const z1 = z0 + hDefault;
  const el = {
    id: `EL-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    disc: tool.disc === "common" ? SCEN_STATE.buildMode : tool.disc,
    tool: toolId,
    name: `${spec ? spec.id : tool.label}`,
    spec: spec ? spec.id : tool.label,
    phase: SCEN_STATE.phaseTag || "Phase 1",
    pts: pts.map(p => [Number(p[0].toFixed(2)), Number(p[1].toFixed(2)), p[2] !== undefined ? Number(p[2].toFixed(2)) : Number(z0.toFixed(2))]),
    z0: Number(z0.toFixed(2)),
    z1: Number(z1.toFixed(2)),
    rotDeg: SCEN_STATE.rotDeg || 0,
    notes: `Placed in ${BUILD_DISCIPLINES.find(d => d.id === SCEN_STATE.buildMode)?.label || "Build"} Mode`
  };
  sc.elements.push(el);
  SCEN_STATE.draftPts = [];
  SCEN_STATE.selectedElementId = el.id;
  SCEN_STATE.viewMode = "proposed";
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
  selectProposedElementUI(el.id, false);
  return el;
}

function renderBuildToolsUI() {
  const locked = isBaselineScenarioActive();
  const guardEl = document.getElementById("build-asbuilt-guard");
  const wbEl = document.getElementById("build-active-workbench");
  if (guardEl) guardEl.style.display = locked ? "block" : "none";
  if (wbEl) wbEl.style.display = locked ? "none" : "block";
  if (locked) return;

  BUILD_DISCIPLINES.forEach(d => {
    document.getElementById("bdisc-" + d.id)?.setAttribute("data-active", SCEN_STATE.buildMode === d.id ? "true" : "false");
  });
  document.getElementById("btool-select")?.setAttribute("data-active", SCEN_STATE.activeTool === "select" ? "true" : "false");
  document.getElementById("btool-demo")?.setAttribute("data-active", SCEN_STATE.activeTool === "demo" ? "true" : "false");

  const dInfo = getBuildDiscInfo(SCEN_STATE.buildMode);
  const titleEl = document.getElementById("build-disc-tools-title");
  if (titleEl) titleEl.textContent = `${dInfo.label} Tools`;

  const grid = document.getElementById("build-tool-grid");
  if (grid) {
    const modeTagMap = { point1: "1-Click", line2: "2-Pt", rect2: "Area", lineOrRect: "2-Pt", poly: "Multi-Pt" };
    const tList = BUILD_TOOLS.filter(t => t.disc === SCEN_STATE.buildMode);
    grid.innerHTML = tList.map(t => {
      const mTag = modeTagMap[t.mode] || "";
      return `<button onclick="setActiveBuildTool('${t.id}')" class="build-btn" data-active="${SCEN_STATE.activeTool === t.id ? "true" : "false"}" title="${escHtml(t.hint)}"><span>${escHtml(t.label)}</span>${mTag ? `<span class="tool-mode-tag">${mTag}</span>` : ""}</button>`;
    }).join("");
  }

  const kitsGrid = document.getElementById("build-kits-grid");
  if (kitsGrid && typeof BUILD_TEMPLATE_KITS !== "undefined") {
    const kits = BUILD_TEMPLATE_KITS.filter(k => k.disc === SCEN_STATE.buildMode);
    kitsGrid.innerHTML = kits.map(k => {
      let kitCost = 0;
      (k.items || []).forEach(it => {
        kitCost += computeElementTakeoff({
          tool: it.tool, disc: it.disc, spec: it.spec, pts: it.pts,
          z0: it.dz0 || 0, z1: it.dz1 !== undefined ? it.dz1 : 8
        }).matCost;
      });
      return `<button onclick="placeBuildKitAtView('${escHtml(k.id)}')" class="kit-card-btn" title="${escHtml(k.desc)}"><span class="kit-card-title">+ ${escHtml(k.label)}</span><span class="kit-card-meta">${k.items.length} pcs · ~\$${kitCost.toLocaleString()}</span></button>`;
    }).join("") || `<span style="font-size:12px; color:var(--muted-foreground);">No kits for this trade</span>`;
  }
  if (typeof updateContextCoach === "function") updateContextCoach();

  const tool = getBuildToolInfo(SCEN_STATE.activeTool);
  const specs = TOOL_SPECS[SCEN_STATE.activeTool];
  const specWrap = document.getElementById("bparam-spec-wrap");
  const specSel = document.getElementById("bparam-spec");
  if (specWrap && specSel) {
    if (specs && specs.length) {
      specWrap.style.display = "block";
      const curSpec = getToolSpec(SCEN_STATE.activeTool);
      specSel.innerHTML = specs.map(s => `<option value="${escHtml(s.id)}" ${curSpec && s.id === curSpec.id ? "selected" : ""}>${escHtml(s.id)}</option>`).join("");
    } else {
      specWrap.style.display = "none";
    }
  }

  const msgEl = document.getElementById("build-draft-msg");
  const actEl = document.getElementById("build-draft-actions");
  if (msgEl) {
    if (SCEN_STATE.draftPts.length > 0) {
      const len = elementPolylineLength(SCEN_STATE.draftPts);
      msgEl.textContent = `${tool.label}: ${SCEN_STATE.draftPts.length} pt(s) placed (${len.toFixed(1)}') · Click next pt or Finish`;
    } else {
      msgEl.textContent = `${tool.label}: ${tool.hint}`;
    }
  }
  if (actEl) {
    const showBtns = SCEN_STATE.draftPts.length > 0;
    actEl.style.display = showBtns ? "flex" : "none";
    const finBtn = document.getElementById("btn-draft-finish");
    if (finBtn) finBtn.style.display = (tool.mode === "poly" && SCEN_STATE.draftPts.length >= 2) ? "inline-flex" : "none";
  }

  const zInp = document.getElementById("bparam-z");
  if (zInp) zInp.value = String(SCEN_STATE.workZ);
  const hInp = document.getElementById("bparam-h");
  if (hInp) hInp.value = String(SCEN_STATE.heightFt);
  const phSel = document.getElementById("bparam-phase");
  if (phSel) phSel.value = SCEN_STATE.phaseTag;
  const oChk = document.getElementById("bparam-ortho");
  if (oChk) oChk.checked = !!SCEN_STATE.orthoLock;
  const xChk = document.getElementById("bparam-xray");
  if (xChk) xChk.checked = !!SCEN_STATE.autoXrayBuild;
}

function renderPlannerPane() {
  const sc = getActiveScenario();
  if (!sc) return;
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const displayScenName = (s) => (s && s.id === AS_BUILT_SCENARIO_ID && isSimple) ? "Existing property" : (s ? s.name : "");

  const badgeEl = document.getElementById("scen-active-badge");
  if (badgeEl) badgeEl.textContent = displayScenName(sc);
  ["as-built", "proposed", "diff"].forEach(m => {
    document.getElementById("scen-view-" + m)?.setAttribute("data-active", SCEN_STATE.viewMode === m ? "true" : "false");
  });
  [["ALL", "ALL"], ["Phase 1", "Phase1"], ["Phase 2", "Phase2"], ["Phase 3", "Phase3"]].forEach(([ph, idSuf]) => {
    document.getElementById("scen-phase-" + idSuf)?.setAttribute("data-active", SCEN_STATE.phaseFilter === ph ? "true" : "false");
  });

  const uBtn = document.getElementById("btn-scen-undo");
  const rBtn = document.getElementById("btn-scen-redo");
  if (uBtn) uBtn.style.opacity = SCEN_STATE.undoStack.length ? "1" : "0.45";
  if (rBtn) rBtn.style.opacity = SCEN_STATE.redoStack.length ? "1" : "0.45";

  const cntTop = document.getElementById("scen-total-count");
  if (cntTop) {
    const nScen = SCEN_STATE.scenarios.length;
    cntTop.textContent = isSimple
      ? `${nScen} ${nScen === 1 ? "option" : "options"}`
      : `${nScen} ${nScen === 1 ? "scenario" : "scenarios"}`;
  }

  const newBox = document.getElementById("scen-new-box");
  if (newBox) newBox.style.display = _showInlineNewScen ? "block" : "none";
  const renBox = document.getElementById("scen-rename-box");
  if (renBox) renBox.style.display = _inlineRenameScenId ? "block" : "none";
  const mrgBox = document.getElementById("scen-merge-box");
  if (mrgBox) {
    const showM = _showInlineMergeBox && !isBaselineScenarioActive();
    mrgBox.style.display = showM ? "block" : "none";
    const mSel = document.getElementById("scen-merge-src");
    if (showM && mSel) {
      const others = SCEN_STATE.scenarios.filter(o => !o.locked && o.id !== sc.id);
      mSel.innerHTML = others.map(o => `<option value="${escHtml(o.id)}">${escHtml(o.name)}</option>`).join("");
    }
  }

  const sListEl = document.getElementById("scenario-list");
  const cbLaborRate = typeof getCostBookLaborRate === "function" ? getCostBookLaborRate() : 0;
  if (sListEl) {
    sListEl.innerHTML = SCEN_STATE.scenarios.map(s => {
      const tk = computeScenarioTakeoff(s);
      const isAct = s.id === sc.id;
      const laborCost = Math.round(tk.totalLaborHrs * cbLaborRate);
      return `
        <div class="scen-card ${isAct ? "active" : ""}" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" onclick="selectScenarioById('${escHtml(s.id)}', true)">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; margin-bottom:3px;">
            <strong style="font-size:12px;">${escHtml(displayScenName(s))}</strong>
            <span class="scen-pill">${s.locked ? (isSimple ? "Read-only" : "LOCKED") : `~\$${(tk.totalMatCost + laborCost).toLocaleString()}`}</span>
          </div>
          <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">${escHtml(s.locked && isSimple ? "Your current buildings and utilities (never overwritten by design options)." : (s.desc || ""))}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px;">
            <span style="color:var(--muted-foreground);">+${tk.elementCount} ${isSimple ? "added" : "built"} · -${tk.demoCount} ${isSimple ? "removed" : "demo"} · ${tk.totalLaborHrs}h${laborCost > 0 ? ` (\$${laborCost.toLocaleString()})` : ""}</span>
            ${!s.locked ? `<span style="display:inline-flex; gap:4px;" onclick="event.stopPropagation()">
              <button type="button" onclick="startRenameScenarioUI('${escHtml(s.id)}')" class="ot-chip">Rename</button>
              <button type="button" onclick="deleteScenarioUI('${escHtml(s.id)}')" class="ot-chip">${isSimple ? "Delete" : "Del"}</button>
            </span>` : ""}
          </div>
        </div>`;
    }).join("");
  }

  const elListBox = document.getElementById("scenario-elements-list");
  const elCnt = document.getElementById("scen-elem-count");
  const totalItems = (sc.demolishedIds?.length || 0) + (sc.elements?.length || 0);
  if (elCnt) elCnt.textContent = `${totalItems} ${totalItems === 1 ? "item" : "items"}`;
  if (elListBox) {
    if (!totalItems) {
      elListBox.innerHTML = `<div class="insp-prose" style="color:var(--muted-foreground);">${sc.locked ? (isSimple ? "Your existing property is protected. Pick an option above or click New option to try out renovations." : "Pure verified As-Built ground truth. Switch to a starter project or click New option to start building.") : (isSimple ? "No planned items yet. Switch to Draw tools above to add walls, outlets, plumbing, or HVAC." : "No proposed edits yet. Open Build modes above to add walls, wiring, plumbing, HVAC, or demolish existing parts.")}</div>`;
    } else {
      let eHtml = "";
      (sc.demolishedIds || []).forEach(dpid => {
        eHtml += `
          <div class="scen-card" style="border-color:var(--accent-red); padding:6px 8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:5px;">
              <strong style="color:var(--accent-red); font-size:12px;">[DEMO] ${escHtml(dpid)}</strong>
              <span style="display:inline-flex; gap:3px;">
                <button type="button" onclick="flyToDemolishedPartUI('${escHtml(dpid)}')" class="ot-chip">Fly</button>
                <button type="button" onclick="restoreDemolishedPartUI('${escHtml(dpid)}')" class="ot-chip">Restore</button>
              </span>
            </div>
          </div>`;
      });
      (sc.elements || []).forEach(el => {
        const tk = computeElementTakeoff(el);
        const dInfo = getBuildDiscInfo(el.disc);
        const isSel = SCEN_STATE.selectedElementId === el.id;
        eHtml += `
          <div class="scen-card ${isSel ? "active" : ""}" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" style="padding:6px 8px;" onclick="selectProposedElementUI('${escHtml(el.id)}', true)">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:5px; margin-bottom:2px;">
              <strong style="font-size:12px;">${escHtml(el.name)}</strong>
              <span class="scen-pill">${escHtml(el.phase)}</span>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:5px; font-size:12px; color:var(--muted-foreground);">
              <span>${escHtml(tk.summary)} · ~\$${tk.matCost}</span>
              <span onclick="event.stopPropagation()"><button onclick="deleteProposedElementUI('${escHtml(el.id)}')" class="ot-chip">Del</button></span>
            </div>
          </div>`;
      });
      elListBox.innerHTML = eHtml;
    }
  }
  renderBuildToolsUI();
}

function updateSelectedProposedField(field, val) {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  pushScenarioUndo();
  if (field === "z0" || field === "z1" || field === "rotDeg" || field === "unitCostOverride") {
    const num = parseFloat(val);
    if (!Number.isNaN(num)) el[field] = num;
  } else {
    el[field] = String(val || "");
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function getProposedNudgeStepFt() {
  const raw = (typeof SCEN_STATE !== "undefined" && Number.isFinite(Number(SCEN_STATE.nudgeStepFt)))
    ? Number(SCEN_STATE.nudgeStepFt)
    : 0.5;
  return raw > 0 ? raw : 0.5;
}

function setProposedNudgeStepFt(stepFt) {
  if (typeof SCEN_STATE === "undefined") return;
  const num = Number(stepFt);
  if (!Number.isFinite(num) || num <= 0) return;
  SCEN_STATE.nudgeStepFt = Number(num.toFixed(4));
  if (typeof syncInspector === "function") syncInspector();
}

function nudgeSelectedProposedByStep(dirLeftRight, dirFwdBack, dirUpDown) {
  const step = getProposedNudgeStepFt();
  const dw = (Number(dirLeftRight) || 0) * step;
  const dn = (Number(dirFwdBack) || 0) * step;
  const dz = (Number(dirUpDown) || 0) * step;
  nudgeSelectedProposed(dw, dn, dz);
}

function rotateSelectedProposed(deltaDeg) {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  const deg = Number(deltaDeg) || 0;
  if (!deg) return;
  pushScenarioUndo();
  el.rotDeg = (((Number(el.rotDeg) || 0) + deg) % 360 + 360) % 360;
  if (el.pts && el.pts.length >= 2) {
    let cx = 0, cy = 0;
    el.pts.forEach(p => { cx += p[0]; cy += p[1]; });
    cx /= el.pts.length;
    cy /= el.pts.length;
    const rad = (deg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    el.pts = el.pts.map(p => {
      const dx = p[0] - cx;
      const dy = p[1] - cy;
      return [
        Number((cx + dx * cosA - dy * sinA).toFixed(2)),
        Number((cy + dx * sinA + dy * cosA).toFixed(2)),
        p[2] !== undefined ? p[2] : el.z0
      ];
    });
  }
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function startMoveProposedElement3D(elId) {
  if (typeof SCEN_STATE === "undefined") return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) return;
  const targetId = elId || SCEN_STATE.selectedElementId;
  const el = sc.elements.find(x => x.id === targetId);
  if (!el) return;
  if (SCEN_STATE.moveElementModeId === targetId) {
    cancelMoveProposedElement3D();
    return;
  }
  SCEN_STATE.selectedElementId = targetId;
  SCEN_STATE.moveElementModeId = targetId;
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Move in 3D", `Click anywhere in the 3D view to move "${el.name}" · Esc to cancel`, { hideFileActions: true });
  }
  if (typeof syncInspector === "function") syncInspector();
}

function cancelMoveProposedElement3D() {
  if (typeof SCEN_STATE === "undefined") return;
  if (!SCEN_STATE.moveElementModeId) return;
  SCEN_STATE.moveElementModeId = null;
  if (typeof syncInspector === "function") syncInspector();
}

function formatBuildCursorMeasurement(tool, draftPts, hoverPt, workZ, spec) {
  if (!tool || !hoverPt) return "";
  const zVal = Number.isFinite(Number(workZ)) ? Number(workZ) : 0;
  const pts = Array.isArray(draftPts) ? draftPts : [];
  if (tool.mode === "point1" || pts.length === 0) {
    return `${tool.label || "Place"} · Elev ${zVal.toFixed(1)} ft · Click to place`;
  }
  const allPts = [...pts, hoverPt];
  const isRect = tool.mode === "rect2" || (tool.mode === "lineOrRect" && spec && spec.mode === "floor");
  if (isRect) {
    const a = allPts[0], b = allPts[allPts.length - 1];
    const w = Math.abs(b[0] - a[0]);
    const d = Math.abs(b[1] - a[1]);
    const area = Math.round(w * d);
    const rate = (typeof getEffectiveSpecCost === "function" && spec) ? getEffectiveSpecCost(tool.id, spec) : 0;
    const estCost = (spec && spec.unitCostSf && rate > 0) ? Math.round(area * rate) : 0;
    return `${w.toFixed(1)} ft × ${d.toFixed(1)} ft (${area} sq ft)${estCost > 0 ? ` · ~\$${estCost}` : ""}`;
  }
  const pA = allPts[allPts.length - 2], pB = allPts[allPts.length - 1];
  const segLen = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
  let totalLen = 0;
  for (let i = 1; i < allPts.length; i++) {
    totalLen += Math.hypot(allPts[i][0] - allPts[i - 1][0], allPts[i][1] - allPts[i - 1][1]);
  }
  const rate = (typeof getEffectiveSpecCost === "function" && spec) ? getEffectiveSpecCost(tool.id, spec) : 0;
  const estCost = (spec && spec.unitCostLf && rate > 0) ? Math.round(totalLen * rate) : 0;
  return `Length ${segLen.toFixed(1)} ft${allPts.length > 2 ? ` (Total ${totalLen.toFixed(1)} ft)` : ""} · Elev ${zVal.toFixed(1)} ft${estCost > 0 ? ` · ~\$${estCost}` : ""}`;
}

function updateBuildMeasurePill(clientX, clientY, visible) {
  const pill = document.getElementById("build-measure-pill");
  if (!pill) return;
  if (!visible || typeof SCEN_STATE === "undefined" || state.leftTab !== "planner" || !SCEN_STATE.hoverWorldPt) {
    pill.style.display = "none";
    return;
  }
  const toolId = SCEN_STATE.activeTool;
  if (!toolId || toolId === "select" || toolId === "demo") {
    pill.style.display = "none";
    return;
  }
  const tool = getBuildToolInfo(toolId);
  const spec = getToolSpec(toolId);
  let txt = formatBuildCursorMeasurement(tool, SCEN_STATE.draftPts, SCEN_STATE.hoverWorldPt, SCEN_STATE.workZ, spec);
  if (!txt) {
    pill.style.display = "none";
    return;
  }
  const activeSc = typeof getActiveScenario === "function" ? getActiveScenario() : null;
  const checkPts = [...(SCEN_STATE.draftPts || []), SCEN_STATE.hoverWorldPt];
  const clash = evaluateLiveProposedClashHint(toolId, checkPts, SCEN_STATE.workZ, activeSc);
  if (SCEN_STATE.wallSnapInfo && SCEN_STATE.wallSnapInfo.snapped) {
    txt += " · Snapped to wall";
  }
  if (clash) {
    txt += ` · Warning: ${clash.message}`;
    pill.style.borderColor = clash.level === "error" ? "#ef4444" : "#f59e0b";
  } else {
    pill.style.borderColor = "#38bdf8";
  }
  pill.textContent = txt;
  const vw = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
  const vh = typeof window !== "undefined" ? (window.innerHeight || 720) : 720;
  const left = Math.max(8, Math.min(vw - 260, clientX + 16));
  const top = Math.max(52, Math.min(vh - 42, clientY - 30));
  pill.style.left = left + "px";
  pill.style.top = top + "px";
  pill.style.display = "block";
}

function onBuildWallSnapChange(checked) {
  if (typeof SCEN_STATE !== "undefined") SCEN_STATE.wallSnapEnabled = Boolean(checked);
}

function snapPointToNearestWallSurface(pt, scenario, structures, maxDistFt = 2.0) {
  const safePt = Array.isArray(pt) ? pt : [0, 0, 0];
  const segments = [];
  if (scenario && Array.isArray(scenario.elements)) {
    scenario.elements.forEach((el) => {
      if (!el || el.tool !== "stud_wall" || !Array.isArray(el.pts) || el.pts.length < 2) return;
      for (let i = 1; i < el.pts.length; i++) {
        segments.push({ a: el.pts[i - 1], b: el.pts[i], label: el.name || "Planned Wall" });
      }
    });
  }
  (Array.isArray(structures) ? structures : []).forEach((s) => {
    if (!s || !s.widthFt || !s.lengthFt) return;
    const cx = Number(s.xFt || 0), cy = Number(s.yFt || 0);
    const hw = Number(s.widthFt) * 0.5, hl = Number(s.lengthFt) * 0.5;
    const rad = ((Number(s.rotDeg) || 0) * Math.PI) / 180;
    const cosA = Math.cos(rad), sinA = Math.sin(rad);
    const rot = (dx, dy) => [cx + dx * cosA - dy * sinA, cy + dx * sinA + dy * cosA];
    const c0 = rot(-hw, -hl), c1 = rot(hw, -hl), c2 = rot(hw, hl), c3 = rot(-hw, hl);
    const nm = s.name || "Building Wall";
    segments.push({ a: c0, b: c1, label: nm }, { a: c1, b: c2, label: nm }, { a: c2, b: c3, label: nm }, { a: c3, b: c0, label: nm });
  });

  let bestDist = maxDistFt + 0.0001;
  let best = null;
  for (const seg of segments) {
    const ax = seg.a[0], ay = seg.a[1], bx = seg.b[0], by = seg.b[1];
    const abx = bx - ax, aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((safePt[0] - ax) * abx + (safePt[1] - ay) * aby) / abLenSq));
    const px = ax + abx * t;
    const py = ay + aby * t;
    const d = Math.hypot(safePt[0] - px, safePt[1] - py);
    if (d <= maxDistFt && d < bestDist) {
      bestDist = d;
      best = {
        pt: [Number(px.toFixed(2)), Number(py.toFixed(2)), safePt[2] !== undefined ? safePt[2] : 0],
        snapped: true,
        wallAngleDeg: Math.round(((Math.atan2(aby, abx) * 180) / Math.PI + 360) % 180),
        wallLabel: seg.label
      };
    }
  }
  return best || { pt: safePt, snapped: false, wallAngleDeg: null, wallLabel: "" };
}

function _distPtToSeg2D(p, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-6) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / abLenSq));
  return Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + aby * t));
}

function evaluateLiveProposedClashHint(toolId, pts, workZ, scenario, excludeId = null) {
  if (!scenario || !Array.isArray(scenario.elements) || !Array.isArray(pts) || !pts.length) return null;
  const p0 = pts[0];
  const z0 = Number.isFinite(Number(workZ)) ? Number(workZ) : 0;
  for (const other of scenario.elements) {
    if (!other || (excludeId && other.id === excludeId) || !Array.isArray(other.pts) || !other.pts.length) continue;
    const op = other.pts[0];
    const oz0 = Number(other.z0 || 0), oz1 = Number(other.z1 !== undefined ? other.z1 : oz0 + 7);
    if (["device", "panel", "plumb_fix"].includes(toolId) && other.tool === "opening") {
      if (Math.hypot(p0[0] - op[0], p0[1] - op[1]) < 1.75 && z0 >= oz0 - 0.5 && z0 <= oz1 + 0.5) {
        return { level: "warn", message: "Too close to door/window opening" };
      }
    }
    if (["plumb_fix", "water_pipe", "dwv_pipe"].includes(toolId) && other.tool === "panel") {
      if (pts.some(pt => Math.hypot(pt[0] - op[0], pt[1] - op[1]) < 2.0)) {
        return { level: "error", message: "Clearance conflict near breaker panel" };
      }
    }
    if (["stud_wall", "beam"].includes(toolId) && other.tool === "opening" && pts.length >= 2) {
      for (let i = 1; i < pts.length; i++) {
        if (_distPtToSeg2D(op, pts[i - 1], pts[i]) < 0.75) {
          return { level: "warn", message: "Crosses a door/window opening" };
        }
      }
    }
  }
  return null;
}

function open3dContextMenu(clientX, clientY, hit) {
  const menu = document.getElementById("ctx-menu-3d");
  if (!menu) return;
  const items = [];
  const partId = hit && hit.part ? String(hit.part.partId || "") : "";
  if (partId.startsWith("SCEN::") && typeof SCEN_STATE !== "undefined") {
    const elId = partId.split("::").slice(2).join("::");
    items.push({ label: "Inspect Details", fn: () => { SCEN_STATE.selectedElementId = elId; if (typeof toggleInspector === "function") toggleInspector(true); if (typeof syncInspector === "function") syncInspector(); } });
    items.push({ label: "Move in 3D", fn: () => { startMoveProposedElement3D(elId); } });
    items.push({ label: "Rotate 90°", fn: () => { SCEN_STATE.selectedElementId = elId; rotateSelectedProposed(90); } });
    items.push({ label: "Duplicate", fn: () => { SCEN_STATE.selectedElementId = elId; duplicateSelectedProposedElement(); } });
    items.push({ sep: true });
    items.push({ label: "Delete Item", danger: true, fn: () => { deleteProposedElementUI(elId); } });
  } else if (hit && hit.id && typeof ITEMS !== "undefined" && ITEMS[hit.id]) {
    const targetId = hit.id;
    items.push({ label: `Inspect ${ITEMS[targetId].name || "Item"}`, fn: () => { selectItem(targetId, false); if (typeof toggleInspector === "function") toggleInspector(true); } });
    items.push({ label: "Zoom to Item", fn: () => { selectItem(targetId, true); } });
    if (hit.part) {
      items.push({ label: "Isolate Part", fn: () => { state.isolatedPartId = hit.part.partId; syncVisAndDetailTargets(); requestRender(); } });
    }
    items.push({ sep: true });
    items.push({ label: "Move / Resize Building", fn: () => { if (typeof startDirectEditStructure3D === "function") startDirectEditStructure3D(targetId); } });
    items.push({ label: "Open Renovation Planner", fn: () => { if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner"); } });
  } else {
    items.push({ label: "Reset Camera View", fn: () => { if (typeof applyPreset === "function") applyPreset("overview"); } });
    items.push({ label: "Toggle Wall X-Ray (U)", fn: () => { if (typeof toggleMepXray === "function") toggleMepXray(); } });
    items.push({ label: "Measure Distance (M)", fn: () => { if (typeof toggleMeasure === "function") toggleMeasure(); } });
    items.push({ sep: true });
    items.push({ label: "Open Renovation Planner (B)", fn: () => { if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner"); } });
  }

  menu.innerHTML = items.map((it, i) => it.sep
    ? `<div class="ctx-menu-sep"></div>`
    : `<button class="ctx-menu-item${it.danger ? " danger" : ""}" role="menuitem" data-ctx-idx="${i}">${escHtml(it.label)}</button>`
  ).join("");
  menu.querySelectorAll("[data-ctx-idx]").forEach(btn => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const idx = Number(btn.getAttribute("data-ctx-idx"));
      close3dContextMenu();
      if (items[idx] && typeof items[idx].fn === "function") items[idx].fn();
    };
  });
  const vw = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
  const vh = typeof window !== "undefined" ? (window.innerHeight || 720) : 720;
  menu.style.left = Math.max(8, Math.min(vw - 210, clientX)) + "px";
  menu.style.top = Math.max(8, Math.min(vh - 200, clientY)) + "px";
  menu.style.display = "flex";
}

function close3dContextMenu() {
  const menu = document.getElementById("ctx-menu-3d");
  if (menu) menu.style.display = "none";
}

function nudgeSelectedProposed(dw, dn, dz) {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  pushScenarioUndo();
  el.pts = (el.pts || []).map(p => [p[0] + dw, p[1] + dn, (p[2] !== undefined ? p[2] + dz : (el.z0 + dz))]);
  el.z0 = Number(((el.z0 || 0) + dz).toFixed(2));
  el.z1 = Number(((el.z1 || 0) + dz).toFixed(2));
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function duplicateSelectedProposedElement() {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return;
  pushScenarioUndo();
  const clone = JSON.parse(JSON.stringify(el));
  clone.id = `EL-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  clone.name = `${el.name} (Copy)`;
  clone.pts = clone.pts.map(p => [p[0] + 1.5, p[1] + 1.5, p[2]]);
  sc.elements.push(clone);
  SCEN_STATE.selectedElementId = clone.id;
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function extendSelectedProposedVertex() {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el || !el.pts || el.pts.length < 2) return;
  pushScenarioUndo();
  const a = el.pts[el.pts.length - 2];
  const b = el.pts[el.pts.length - 1];
  const dw = Number((b[0] - a[0]).toFixed(2)) || 4.0;
  const dn = Number((b[1] - a[1]).toFixed(2)) || 0;
  const stepW = Math.abs(dw) >= Math.abs(dn) ? Math.sign(dw) * 4.0 : 0;
  const stepN = Math.abs(dn) > Math.abs(dw) ? Math.sign(dn) * 4.0 : 0;
  el.pts.push([Number((b[0] + stepW).toFixed(2)), Number((b[1] + stepN).toFixed(2)), b[2] !== undefined ? b[2] : el.z0]);
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function trimSelectedProposedVertex() {
  const sc = getActiveScenario();
  if (!sc || sc.locked || !SCEN_STATE.selectedElementId) return;
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el || !el.pts || el.pts.length <= 2) return;
  pushScenarioUndo();
  el.pts.pop();
  saveScenariosToStorage();
  syncScenarioAfterMutation(false);
}

function buildSelectedProposedCardHtml() {
  if (typeof SCEN_STATE === "undefined" || !SCEN_STATE.selectedElementId) return "";
  const sc = getActiveScenario();
  if (!sc || sc.locked) return "";
  const el = sc.elements.find(x => x.id === SCEN_STATE.selectedElementId);
  if (!el) return "";
  const tk = computeElementTakeoff(el);
  const dInfo = getBuildDiscInfo(el.disc);
  const specs = (typeof TOOL_SPECS !== "undefined" && TOOL_SPECS[el.tool]) ? TOOL_SPECS[el.tool] : [];
  const specOpts = specs.map(sp => `<option value="${escHtml(sp.id)}" ${sp.id === el.spec ? "selected" : ""}>${escHtml(sp.id)}</option>`).join("");
  const specFieldHtml = specOpts
    ? `<div style="margin-bottom:6px;"><div style="font-size:12px; color:var(--muted-foreground); margin-bottom:2px;">Spec / Material</div><select id="prop-edit-spec" class="build-select" onchange="updateSelectedProposedField('spec', this.value)">${specOpts}</select></div>`
    : "";
  const isPoly = ["wire_run", "water_pipe", "dwv_pipe", "gas_pipe", "duct_run", "trench"].includes(el.tool);
  const polyBtns = isPoly
    ? `<div style="display:flex; gap:4px; margin-bottom:6px;">
        <button onclick="extendSelectedProposedVertex()" class="ot-chip" title="Append a new 4' vertex segment">+ Extend Pt</button>
        ${el.pts.length > 2 ? `<button onclick="trimSelectedProposedVertex()" class="ot-chip" title="Remove final vertex">- Drop Last Pt</button>` : ""}
      </div>`
    : "";
  const vertexHint = (el.pts && el.pts.length >= 2)
    ? `<div style="font-size:12px; color:var(--accent-sky); margin-bottom:6px;">Tip: Drag the blue end handles in 3D to stretch, or click Move in 3D</div>`
    : "";
  const clashHint = evaluateLiveProposedClashHint(el.tool, el.pts, el.z0, sc, el.id);
  const clashHtml = clashHint
    ? `<div style="font-size:12px; font-weight:600; padding:5px 8px; border-radius:6px; margin-bottom:6px; border:1px solid ${clashHint.level === "error" ? "#ef4444" : "#f59e0b"}; color:${clashHint.level === "error" ? "var(--accent-red)" : "var(--accent-amber)"}; background:var(--surface-raised);">${escHtml(clashHint.message)}</div>`
    : "";
  const curStep = getProposedNudgeStepFt();
  const isMoving3d = typeof SCEN_STATE !== "undefined" && SCEN_STATE.moveElementModeId === el.id;
  return `
    <div class="insp-card" style="border-color:${dInfo.hex}; box-shadow:0 0 0 1px ${dInfo.hex};">
      ${clashHtml}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
        <span class="equip-badge ACTIVE">${escHtml(dInfo.label)}</span>
        <span class="gap-chip">${escHtml(el.phase)} · ~\$${tk.matCost}</span>
      </div>
      <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:4px;">Planned Item (${escHtml(sc.name)})</div>
      <div style="margin-bottom:6px;">
        <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:2px;">Name</div>
        <input id="prop-edit-name" type="text" class="build-input" value="${escHtml(el.name)}" onchange="updateSelectedProposedField('name', this.value)" />
      </div>
      ${specFieldHtml}
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:4px; margin-bottom:6px;">
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Bottom (ft)</div>
          <input id="prop-edit-z0" type="number" step="0.25" class="build-input" value="${el.z0}" onchange="updateSelectedProposedField('z0', this.value)" />
        </div>
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Top (ft)</div>
          <input id="prop-edit-z1" type="number" step="0.25" class="build-input" value="${el.z1}" onchange="updateSelectedProposedField('z1', this.value)" />
        </div>
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Angle (&deg;)</div>
          <input id="prop-edit-rot" type="number" step="5" class="build-input" value="${el.rotDeg !== undefined ? el.rotDeg : 0}" onchange="updateSelectedProposedField('rotDeg', this.value)" />
        </div>
        <div>
          <div style="font-size:12px; color:var(--muted-foreground);">Stage</div>
          <select id="prop-edit-phase" class="build-select" onchange="updateSelectedProposedField('phase', this.value)">
            <option value="Phase 1" ${el.phase === "Phase 1" ? "selected" : ""}>Phase 1</option>
            <option value="Phase 2" ${el.phase === "Phase 2" ? "selected" : ""}>Phase 2</option>
            <option value="Phase 3" ${el.phase === "Phase 3" ? "selected" : ""}>Phase 3</option>
          </select>
        </div>
      </div>
      <div style="margin-bottom:6px;">
        <div style="font-size:12px; color:var(--muted-foreground); margin-bottom:2px;">Notes &amp; Details</div>
        <input id="prop-edit-notes" type="text" class="build-input" value="${escHtml(el.notes || "")}" placeholder="e.g., 20A GFCI outlet, pressure-treated lumber..." onchange="updateSelectedProposedField('notes', this.value)" />
      </div>
      <div style="font-size:12px; margin-bottom:6px; font-family:ui-monospace,SFMono-Regular,Consolas,monospace;">Estimate: ${escHtml(tk.summary)} · ${tk.laborHrs}h DIY</div>
      ${vertexHint}
      ${polyBtns}
      <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap; margin-bottom:4px;">
        <span style="font-size:12px; color:var(--muted-foreground); font-weight:600;">Move Step:</span>
        <button type="button" aria-label="1-inch nudge step" onclick="setProposedNudgeStepFt(1/12)" class="ot-chip" data-active="${Math.abs(curStep - 1/12) < 0.01}">1&quot;</button>
        <button type="button" aria-label="6-inch nudge step" onclick="setProposedNudgeStepFt(0.5)" class="ot-chip" data-active="${Math.abs(curStep - 0.5) < 0.01}">6&quot;</button>
        <button type="button" aria-label="1-foot nudge step" onclick="setProposedNudgeStepFt(1.0)" class="ot-chip" data-active="${Math.abs(curStep - 1.0) < 0.01}">1'</button>
      </div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:3px; margin-bottom:5px;">
        <button onclick="nudgeSelectedProposedByStep(-1, 0, 0)" class="ot-chip">&larr; Left</button>
        <button onclick="nudgeSelectedProposedByStep(0, 1, 0)" class="ot-chip">&uarr; Back</button>
        <button onclick="nudgeSelectedProposedByStep(1, 0, 0)" class="ot-chip">&rarr; Right</button>
        <button onclick="nudgeSelectedProposedByStep(0, -1, 0)" class="ot-chip">&darr; Forward</button>
        <button onclick="nudgeSelectedProposedByStep(0, 0, 1)" class="ot-chip">&#9650; Up</button>
        <button onclick="nudgeSelectedProposedByStep(0, 0, -1)" class="ot-chip">&#9660; Down</button>
      </div>
      <div style="display:flex; align-items:center; gap:3px; flex-wrap:wrap; margin-bottom:6px;">
        <span style="font-size:12px; color:var(--muted-foreground); font-weight:600;">Rotate:</span>
        <button onclick="rotateSelectedProposed(-90)" class="ot-chip">&#8634; -90&deg;</button>
        <button onclick="rotateSelectedProposed(-15)" class="ot-chip">&#8634; -15&deg;</button>
        <button onclick="rotateSelectedProposed(15)" class="ot-chip">&#8635; +15&deg;</button>
        <button onclick="rotateSelectedProposed(90)" class="ot-chip">&#8635; +90&deg;</button>
      </div>
      <div class="seg-grid c3">
        <button onclick="startMoveProposedElement3D('${escHtml(el.id)}')" style="${isMoving3d ? "background:#38bdf8; color:#0f172a; font-weight:700;" : ""}">${isMoving3d ? "Cancel Move" : "Move in 3D"}</button>
        <button onclick="duplicateSelectedProposedElement()">Duplicate</button>
        <button onclick="deleteProposedElementUI('${escHtml(el.id)}')" style="color:#f87171;">Delete item</button>
      </div>
    </div>`;
}
