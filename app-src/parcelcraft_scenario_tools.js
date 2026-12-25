// =========================================================================
// PARCELCRAFT v5.1.0 — SCENARIO COMPARE, ROADMAP, QA, SHOPPING & PRICE BOOK MODULE
// Extracted from parcelcraft_ux_controller.js for clean modular architecture.
// =========================================================================

// ============================================================================
// Scenario Compare Modal
// ============================================================================
function openScenarioCompareModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("tools", "compare");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("scenario-compare-modal");
  if (!modal) return;
  const selA = document.getElementById("cmp-scen-a");
  const selB = document.getElementById("cmp-scen-b");
  if (selA && selB) {
    const opts = SCEN_STATE.scenarios.map(s => `<option value="${escHtml(s.id)}">${escHtml(s.name)}</option>`).join("");
    selA.innerHTML = opts;
    selB.innerHTML = opts;
    selA.value = AS_BUILT_SCENARIO_ID;
    selB.value = SCEN_STATE.activeId !== AS_BUILT_SCENARIO_ID ? SCEN_STATE.activeId : (SCEN_STATE.scenarios[1] ? SCEN_STATE.scenarios[1].id : AS_BUILT_SCENARIO_ID);
  }
  modal.style.display = "flex";
  renderScenarioCompareBody();
}

function closeScenarioCompareModal() {
  if (typeof isModalDocked === "function" && isModalDocked("scenario-compare-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("scenario-compare-modal");
  if (modal) modal.style.display = "none";
}

function renderScenarioCompareBody() {
  const box = document.getElementById("cmp-body");
  if (!box) return;
  const idA = document.getElementById("cmp-scen-a")?.value || AS_BUILT_SCENARIO_ID;
  const idB = document.getElementById("cmp-scen-b")?.value || SCEN_STATE.activeId;
  const cmp = computeScenarioComparison(idA, idB);
  const dEl = cmp.tkB.elementCount - cmp.tkA.elementCount;
  const dDemo = cmp.tkB.demoCount - cmp.tkA.demoCount;
  const dCost = cmp.tkB.totalMatCost - cmp.tkA.totalMatCost;
  const dHrs = Number((cmp.tkB.totalLaborHrs - cmp.tkA.totalLaborHrs).toFixed(1));
  box.innerHTML = `
    <div class="pc-metric-strip">
      <div class="pc-metric-cell"><span class="pc-metric-lbl">Items added</span><strong class="pc-metric-val">${dEl >= 0 ? "+" : ""}${dEl}</strong></div>
      <div class="pc-metric-cell"><span class="pc-metric-lbl">Items removed</span><strong class="pc-metric-val">${dDemo}</strong></div>
      <div class="pc-metric-cell"><span class="pc-metric-lbl">Material cost difference</span><strong class="pc-metric-val">${dCost >= 0 ? "+" : ""}\$${dCost.toLocaleString()}</strong></div>
      <div class="pc-metric-cell"><span class="pc-metric-lbl">DIY time difference</span><strong class="pc-metric-val">${dHrs >= 0 ? "+" : ""}${dHrs} hours</strong></div>
    </div>
    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <span class="pc-sheet-title">Difference by trade</span>
        <span class="equip-meta">${escHtml(cmp.scA.name)} vs. ${escHtml(cmp.scB.name)}</span>
      </div>
      <div style="padding:4px 16px 12px;">
        <table class="cmp-table">
          <thead><tr><th>Trade</th><th>Baseline</th><th>Comparison</th><th>Baseline cost</th><th>Comparison cost</th><th>Difference</th></tr></thead>
          <tbody>
            ${cmp.discRows.map(r => `<tr><td>${escHtml(r.label)}</td><td class="pc-num">${r.countA}</td><td class="pc-num">${r.countB}</td><td class="pc-num">\$${r.costA.toLocaleString()}</td><td class="pc-num">\$${r.costB.toLocaleString()}</td><td class="pc-num"><strong>${r.deltaCost >= 0 ? "+" : ""}\$${r.deltaCost.toLocaleString()}</strong></td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>
    <div class="pc-set-card">
      <div class="pc-set-row pc-set-row-stack">
        <div class="pc-set-label">Estimated material quantities (${escHtml(cmp.scB.name)})</div>
        <dl class="pc-facts">
          <div><dt>Wall studs</dt><dd class="pc-num">${cmp.tkB.studs} pcs</dd></div>
          <div><dt>Framing plates</dt><dd class="pc-num">${cmp.tkB.plateLf} ft</dd></div>
          <div><dt>Drywall and sheathing</dt><dd class="pc-num">${cmp.tkB.drySheets} sheets</dd></div>
          <div><dt>Wire, pipe, and duct</dt><dd class="pc-num">${cmp.tkB.pipeWireLf} ft</dd></div>
          <div><dt>Concrete and gravel</dt><dd class="pc-num">${cmp.tkB.concreteCy} cu yd</dd></div>
        </dl>
      </div>
    </div>`;
}

function exportScenarioComparisonCsv() {
  const idA = document.getElementById("cmp-scen-a")?.value || AS_BUILT_SCENARIO_ID;
  const idB = document.getElementById("cmp-scen-b")?.value || SCEN_STATE.activeId;
  const cmp = computeScenarioComparison(idA, idB);
  const lines = [
    ["Metric / Discipline", cmp.scA.name, cmp.scB.name, "Delta (B - A)"].map(csvEsc).join(","),
    ["Elements Count", cmp.tkA.elementCount, cmp.tkB.elementCount, cmp.tkB.elementCount - cmp.tkA.elementCount].map(csvEsc).join(","),
    ["Demolished Count", cmp.tkA.demoCount, cmp.tkB.demoCount, cmp.tkB.demoCount - cmp.tkA.demoCount].map(csvEsc).join(","),
    ["Estimated Material Cost ($)", cmp.tkA.totalMatCost, cmp.tkB.totalMatCost, cmp.tkB.totalMatCost - cmp.tkA.totalMatCost].map(csvEsc).join(","),
    ["Estimated DIY Labor (hrs)", cmp.tkA.totalLaborHrs, cmp.tkB.totalLaborHrs, Number((cmp.tkB.totalLaborHrs - cmp.tkA.totalLaborHrs).toFixed(1))].map(csvEsc).join(",")
  ];
  cmp.discRows.forEach(r => {
    lines.push([`${r.label} Cost ($)`, r.costA, r.costB, r.deltaCost].map(csvEsc).join(","));
  });
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  const today = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`${pSlug}_Scenario_Compare_${today}.csv`, lines.join("\r\n"), "Scenarios");
  const btn = document.getElementById("btn-cmp-export");
  if (btn) {
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

// ============================================================================
// Master Project Roadmap & Multi-Scenario Budget Roll-Up Modal
// ============================================================================
let _roadmapSelectedIds = null;

function ensureRoadmapSelectionInit() {
  const custom = SCEN_STATE.scenarios.filter(s => !s.locked);
  if (_roadmapSelectedIds === null) {
    _roadmapSelectedIds = new Set(custom.map(s => s.id));
  } else {
    const valid = new Set(custom.map(s => s.id));
    for (const id of Array.from(_roadmapSelectedIds)) {
      if (!valid.has(id)) _roadmapSelectedIds.delete(id);
    }
  }
  return custom;
}

function openRoadmapModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    ensureRoadmapSelectionInit();
    setWbsPortfolioTab("tools", "roadmap");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("roadmap-modal");
  if (!modal) return;
  ensureRoadmapSelectionInit();
  modal.style.display = "flex";
  renderRoadmapModal();
}

function closeRoadmapModal() {
  if (typeof isModalDocked === "function" && isModalDocked("roadmap-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("roadmap-modal");
  if (modal) modal.style.display = "none";
}

function toggleRoadmapScenario(id) {
  ensureRoadmapSelectionInit();
  if (_roadmapSelectedIds.has(id)) _roadmapSelectedIds.delete(id);
  else _roadmapSelectedIds.add(id);
  renderRoadmapModal();
}

function setAllRoadmapScenarios(selectAll) {
  const custom = ensureRoadmapSelectionInit();
  _roadmapSelectedIds = selectAll ? new Set(custom.map(s => s.id)) : new Set();
  renderRoadmapModal();
}

function computeRoadmapRollup() {
  const custom = ensureRoadmapSelectionInit();
  const chosen = custom.filter(s => _roadmapSelectedIds.has(s.id));
  const rollup = {
    scenarios: chosen,
    grandMatCost: 0,
    grandLaborHrs: 0,
    totalElements: 0,
    totalDemolished: 0,
    studs: 0,
    plateLf: 0,
    drySheets: 0,
    pipeWireLf: 0,
    concreteCy: 0,
    phases: {
      "Phase 1": { count: 0, matCost: 0, laborHrs: 0 },
      "Phase 2": { count: 0, matCost: 0, laborHrs: 0 },
      "Phase 3": { count: 0, matCost: 0, laborHrs: 0 }
    },
    byDisc: {},
    demolishedOverlaps: []
  };
  BUILD_DISCIPLINES.forEach(d => {
    rollup.byDisc[d.id] = { id: d.id, label: d.label, icon: d.icon, count: 0, matCost: 0, laborHrs: 0 };
  });

  const demoOwners = new Map();
  chosen.forEach(sc => {
    const tk = computeScenarioTakeoff(sc);
    rollup.grandMatCost += tk.totalMatCost;
    rollup.grandLaborHrs += tk.totalLaborHrs;
    rollup.totalElements += tk.elementCount;
    rollup.totalDemolished += tk.demoCount;
    rollup.studs += tk.studs;
    rollup.plateLf += tk.plateLf;
    rollup.drySheets += tk.drySheets;
    rollup.pipeWireLf += tk.pipeWireLf;
    rollup.concreteCy += tk.concreteCy;

    (sc.elements || []).forEach(el => {
      const etk = computeElementTakeoff(el);
      const ph = rollup.phases[el.phase] || rollup.phases["Phase 1"];
      ph.count += 1;
      ph.matCost += etk.matCost;
      ph.laborHrs += etk.laborHrs;
      const dRow = rollup.byDisc[el.disc];
      if (dRow) {
        dRow.count += 1;
        dRow.matCost += etk.matCost;
        dRow.laborHrs += etk.laborHrs;
      }
    });

    (sc.demolishedIds || []).forEach(pid => {
      if (!demoOwners.has(pid)) demoOwners.set(pid, []);
      demoOwners.get(pid).push(sc.name);
    });
  });

  rollup.grandLaborHrs = Number(rollup.grandLaborHrs.toFixed(1));
  rollup.plateLf = Number(rollup.plateLf.toFixed(1));
  rollup.pipeWireLf = Number(rollup.pipeWireLf.toFixed(1));
  rollup.concreteCy = Number(rollup.concreteCy.toFixed(2));
  for (const [partId, owners] of demoOwners.entries()) {
    if (owners.length >= 2) rollup.demolishedOverlaps.push({ partId, owners });
  }
  const contRaw = (typeof window !== "undefined" && window.__desktopAppSettings && window.__desktopAppSettings.contingencyPct !== undefined)
    ? Number(window.__desktopAppSettings.contingencyPct)
    : 15;
  const contPct = Number.isFinite(contRaw) ? Math.max(0, Math.min(100, contRaw)) : 15;
  rollup.contingencyPct = contPct;
  rollup.contingencyAmt = Math.round(rollup.grandMatCost * (contPct / 100));
  rollup.grandTotalWithContingency = Math.round(rollup.grandMatCost + rollup.contingencyAmt);
  return rollup;
}

function renderRoadmapModal() {
  const checksEl = document.getElementById("roadmap-checks");
  const body = document.getElementById("roadmap-body");
  if (!checksEl || !body) return;

  const isSimpleRm = typeof getUxMode === "function" && getUxMode() === "simple";
  const custom = ensureRoadmapSelectionInit();
  checksEl.innerHTML =
    `<span class="equip-meta" style="font-weight:500; color:var(--foreground);">Options included</span>` +
    (custom.length
      ? custom.map(sc => `
          <label class="ot-chip" style="gap:6px; cursor:pointer;" data-active="${_roadmapSelectedIds.has(sc.id)}">
            <input type="checkbox" ${_roadmapSelectedIds.has(sc.id) ? "checked" : ""} onchange="toggleRoadmapScenario('${escHtml(sc.id)}')" />
            <span>${escHtml(sc.name)}</span>
          </label>`).join("") +
        `<button type="button" class="pc-btn-ghost" onclick="setAllRoadmapScenarios(true)">Select all</button>` +
        `<button type="button" class="pc-btn-ghost" onclick="setAllRoadmapScenarios(false)">Clear</button>`
      : `<span class="equip-meta">No design options created yet.</span>`);

  const r = computeRoadmapRollup();
  const totalPhaseCost = Math.max(1, Object.values(r.phases).reduce((s, p) => s + (p.matCost || 0), 0));
  const phaseHtml = Object.entries(r.phases).map(([name, info]) => {
    const pct = Math.round(((info.matCost || 0) / totalPhaseCost) * 100);
    const dispStage = isSimpleRm ? String(name).replace(/^Phase\s+/i, "Stage ") : name;
    return `
      <div class="pc-item-row">
        <div class="pc-item-row-main">
          <div class="pc-item-row-name"><strong>${escHtml(dispStage)}</strong></div>
          <div class="equip-meta">${info.count} ${info.count === 1 ? "item" : "items"} · ${info.laborHrs.toFixed(1)} DIY hours</div>
          <div class="pc-meter" role="img" aria-label="${pct}% of planned materials"><span style="width:${pct}%"></span></div>
        </div>
        <div class="pc-item-row-actions"><strong class="pc-num">\$${Math.round(info.matCost).toLocaleString()}</strong></div>
      </div>`;
  }).join("");

  const discRows = Object.values(r.byDisc)
    .filter(d => d.count > 0)
    .map(d => `<tr><td>${escHtml(d.label)}</td><td class="pc-num">${d.count}</td><td class="pc-num">\$${Math.round(d.matCost).toLocaleString()}</td><td class="pc-num">${d.laborHrs.toFixed(1)} hrs</td></tr>`)
    .join("");

  const conflictHtml = r.demolishedOverlaps.length > 0
    ? `<div class="pc-alert" data-tone="warning" role="note">
        <div class="pc-alert-title">Items marked for removal in more than one option (${r.demolishedOverlaps.length})</div>
        <div class="pc-alert-body">${r.demolishedOverlaps.map(o => `${escHtml(o.partId)} (${escHtml(o.owners.join(", "))})`).join(" · ")}</div>
      </div>`
    : "";

  const rmLaborRate = typeof getCostBookLaborRate === "function" ? getCostBookLaborRate() : 0;
  const rmLaborTotal = Math.round(r.grandLaborHrs * rmLaborRate);
  body.innerHTML = `
    <div class="pc-metric-strip">
      <div class="pc-metric-cell"><span class="pc-metric-lbl">Options included</span><strong class="pc-metric-val">${r.scenarios.length} of ${custom.length}</strong></div>
      <div class="pc-metric-cell"><span class="pc-metric-lbl">Estimated materials</span><strong class="pc-metric-val">\$${Math.round(r.grandMatCost).toLocaleString()}</strong><span class="pc-metric-sub">With ${r.contingencyPct}% contingency: \$${(r.grandTotalWithContingency + rmLaborTotal).toLocaleString()}</span></div>
      <div class="pc-metric-cell"><span class="pc-metric-lbl">DIY time</span><strong class="pc-metric-val">${r.grandLaborHrs} hours</strong>${rmLaborRate > 0 ? `<span class="pc-metric-sub">+\$${rmLaborTotal.toLocaleString()} at \$${rmLaborRate}/hr</span>` : `<span class="pc-metric-sub">Materials only (\$0/hr labor)</span>`}</div>
      <div class="pc-metric-cell"><span class="pc-metric-lbl">Items planned</span><strong class="pc-metric-val">${r.totalElements}</strong><span class="pc-metric-sub">${r.totalDemolished} marked for removal</span></div>
    </div>
    ${conflictHtml}
    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <span class="pc-sheet-title">${isSimpleRm ? "Cost by stage" : "Cost by phase"}</span>
      </div>
      ${phaseHtml}
    </div>
    <div class="pc-sheet">
      <div class="pc-sheet-hdr">
        <span class="pc-sheet-title">By trade</span>
      </div>
      ${discRows ? `<div style="padding:4px 16px 12px;"><table class="cmp-table"><thead><tr><th>Trade</th><th>Items</th><th>Estimated materials</th><th>DIY time</th></tr></thead><tbody>${discRows}</tbody></table></div>` : `<div class="pc-sheet-empty">Select one or more options above to total materials by trade.</div>`}
    </div>
    <div class="pc-set-card">
      <div class="pc-set-row pc-set-row-stack">
        <div class="pc-set-label">Combined material quantities</div>
        <dl class="pc-facts">
          <div><dt>Wall studs</dt><dd class="pc-num">${r.studs} pcs</dd></div>
          <div><dt>Framing plates</dt><dd class="pc-num">${r.plateLf} ft</dd></div>
          <div><dt>Drywall and sheathing</dt><dd class="pc-num">${r.drySheets} sheets</dd></div>
          <div><dt>Wire, pipe, and duct</dt><dd class="pc-num">${r.pipeWireLf} ft</dd></div>
          <div><dt>Concrete and gravel</dt><dd class="pc-num">${r.concreteCy} cu yd</dd></div>
        </dl>
      </div>
    </div>`;
}

function exportRoadmapCsv() {
  const r = computeRoadmapRollup();
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    ["Section", "Item / Scenario", "Count", "Material Cost ($)", "DIY Labor (hrs)", "Notes"].map(csvEsc).join(",")
  ];
  r.scenarios.forEach(sc => {
    const tk = computeScenarioTakeoff(sc);
    lines.push(["Scenario", sc.name, tk.elementCount, tk.totalMatCost, tk.totalLaborHrs, `${tk.demoCount} demo`].map(csvEsc).join(","));
  });
  Object.entries(r.phases).forEach(([ph, info]) => {
    lines.push(["Phase", ph, info.count, Math.round(info.matCost), info.laborHrs.toFixed(1), ""].map(csvEsc).join(","));
  });
  Object.values(r.byDisc).forEach(d => {
    if (d.count > 0) lines.push(["Discipline", d.label, d.count, Math.round(d.matCost), d.laborHrs.toFixed(1), ""].map(csvEsc).join(","));
  });
  lines.push(["GRAND TOTAL", `${r.scenarios.length} scenarios`, r.totalElements, Math.round(r.grandMatCost), r.grandLaborHrs, `${r.studs} studs; ${r.pipeWireLf} LF runs; ${r.concreteCy} CY`].map(csvEsc).join(","));
  lines.push([`WITH ${r.contingencyPct}% CONTINGENCY`, `+ \$${r.contingencyAmt.toLocaleString()} contingency`, r.totalElements, r.grandTotalWithContingency, r.grandLaborHrs, "Configured in Desktop Settings"].map(csvEsc).join(","));

  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_Master_Roadmap_${today}.csv`, lines.join("\r\n"), "Roadmap");
  const btn = document.getElementById("btn-roadmap-csv");
  if (btn) {
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

function exportRoadmapBriefMd() {
  const r = computeRoadmapRollup();
  const today = new Date().toISOString().slice(0, 10);
  const propTitle = typeof getActivePropertyDisplayTitle === "function" ? getActivePropertyDisplayTitle() : "ParcelCraft Property";
  const lines = [
    `# ${propTitle} — Master Property Project Roadmap`,
    ``,
    `- **Generated:** ${today}`,
    `- **Included Scenarios:** ${r.scenarios.length}`,
    `- **Combined Material Estimate:** \$${Math.round(r.grandMatCost).toLocaleString()}`,
    `- **Total w/ ${r.contingencyPct}% Contingency:** \$${r.grandTotalWithContingency.toLocaleString()} (+ \$${r.contingencyAmt.toLocaleString()})`,
    `- **Combined DIY Labor Estimate:** ${r.grandLaborHrs} hrs`,
    `- **Combined Quantities:** ${r.studs} studs · ${r.plateLf} LF plates · ${r.drySheets} sheets · ${r.pipeWireLf} LF runs · ${r.concreteCy} CY concrete/gravel`,
    ``,
    `## Scenarios Included`,
    ``,
    `| Scenario | Elements | Demo Items | Est. Materials | DIY Labor |`,
    `| --- | --- | --- | --- | --- |`
  ];
  r.scenarios.forEach(sc => {
    const tk = computeScenarioTakeoff(sc);
    lines.push(`| ${sc.name} | ${tk.elementCount} | ${tk.demoCount} | \$${tk.totalMatCost} | ${tk.totalLaborHrs}h |`);
  });
  lines.push(``, `## Phased Budget Roll-Up`, ``, `| Phase | Elements | Est. Materials | DIY Labor |`, `| --- | --- | --- | --- |`);
  Object.entries(r.phases).forEach(([ph, info]) => {
    lines.push(`| ${ph} | ${info.count} | \$${Math.round(info.matCost)} | ${info.laborHrs.toFixed(1)}h |`);
  });
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerTextDownload(`${pSlug}_Master_Roadmap_${today}.md`, lines.join("\r\n") + "\r\n", "text/markdown", "Roadmap");
  const btn = document.getElementById("btn-roadmap-md");
  if (btn) {
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export summary"; }, 1600);
  }
}

// ============================================================================
// Proposed Scenario Pre-Flight Code & Clash QA Modal
// ============================================================================
function runScenarioPreflightQA(scen) {
  const sc = scen || getActiveScenario();
  const findings = [];
  if (!sc || sc.locked) {
    return { findings, errorCount: 0, warnCount: 0, infoCount: 0, passedCount: 0 };
  }
  const cat = ensurePropertyCatalog();
  const openings = cat && Array.isArray(cat.openings) ? cat.openings : [];
  const hb = (typeof STRUCT_BOUNDS !== "undefined" && STRUCT_BOUNDS.HOUSE) ? STRUCT_BOUNDS.HOUSE : null;
  let errorCount = 0, warnCount = 0, infoCount = 0, passedCount = 0;

  const pushFinding = (severity, code, el, detail) => {
    if (severity === "ERROR") errorCount++;
    else if (severity === "WARN") warnCount++;
    else infoCount++;
    findings.push({ severity, code, elId: el.id, elName: el.name, disc: el.disc, detail });
  };

  (sc.elements || []).forEach(el => {
    const startErrs = errorCount + warnCount;
    const pts = el.pts || [];
    const z0 = Number(el.z0 !== undefined ? el.z0 : 0.67);
    const z1 = Number(el.z1 !== undefined ? el.z1 : z0 + 8.0);

    if (pts.length >= 2 && elementPolylineLength(pts) < 0.5) {
      pushFinding("ERROR", "BIM-GEO-01", el, `Zero-length or <0.5' geometry (${elementPolylineLength(pts).toFixed(2)}' span).`);
    }
    if (["stud_wall", "opening", "post", "liner_wall"].includes(el.tool) && z1 <= z0) {
      pushFinding("ERROR", "BIM-GEO-02", el, `Top Z1 (${z1.toFixed(1)}') must exceed Base Z0 (${z0.toFixed(1)}').`);
    }

    if (el.tool !== "opening" && pts.length >= 1 && openings.length > 0) {
      const zMid = 0.5 * (z0 + z1);
      const samplePts = [];
      for (let i = 0; i < pts.length; i++) {
        samplePts.push(pts[i]);
        if (i + 1 < pts.length) {
          samplePts.push([0.5 * (pts[i][0] + pts[i + 1][0]), 0.5 * (pts[i][1] + pts[i + 1][1]), zMid]);
        }
      }
      for (const sp of samplePts) {
        const sx = -sp[0], sy = sp[1], sz = sp[2] !== undefined ? sp[2] : zMid;
        const hitOp = openings.find(op => pointObbDist(sx, sy, sz, op, 0.05, 0.05, 0.05) <= 0.01);
        if (hitOp) {
          pushFinding("ERROR", "IRC R311 / NEC", el, `Intersects existing opening (${hitOp.wallDesc || hitOp.kind}) at EL ${sz.toFixed(1)}'.`);
          break;
        }
      }
    }

    if (el.tool === "panel") {
      const floorZ = z0 < -1.0 ? -8.0 : 0.67;
      const topAff = z1 - floorZ;
      const botAff = z0 - floorZ;
      if (topAff > 6.58 || botAff < 1.5) {
        pushFinding("WARN", "NEC 110.26 / 404.8", el, `Panel spans ${botAff.toFixed(1)}'–${topAff.toFixed(1)}' AFF (target working range 1.5'–6.5' AFF).`);
      }
    }

    if (el.tool === "trench" || (el.tool === "water_pipe" && z0 < 0 && pts[0] && hb && (-pts[0][0] < hb[0] || -pts[0][0] > hb[1] || pts[0][1] < hb[2] || pts[0][1] > hb[3]))) {
      if (z0 > -3.5) {
        pushFinding("WARN", "IPC 305.4 Frost Depth", el, `Burial EL ${z0.toFixed(1)}' is shallower than local design frost line.`);
      }
    }

    if (!String(el.notes || "").trim()) {
      pushFinding("INFO", "SCOPE-NOTE", el, `Add contractor spec notes (circuit #, lumber grade, or inspection note).`);
    }

    if ((errorCount + warnCount) === startErrs) passedCount++;
  });

  return { findings, errorCount, warnCount, infoCount, passedCount };
}

function openPreflightQaModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("tools", "preflight");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("preflight-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderPreflightQaModal();
}

function closePreflightQaModal() {
  if (typeof isModalDocked === "function" && isModalDocked("preflight-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("preflight-modal");
  if (modal) modal.style.display = "none";
}

let _toolInspectScenarioId = null;

function _getUnlockedToolScenarios() {
  return (typeof SCEN_STATE !== "undefined" && Array.isArray(SCEN_STATE.scenarios))
    ? SCEN_STATE.scenarios.filter(s => s && !s.locked)
    : [];
}

function _resolveToolInspectScenario() {
  const proposed = _getUnlockedToolScenarios();
  if (_toolInspectScenarioId) {
    const picked = proposed.find(s => s.id === _toolInspectScenarioId);
    if (picked) return picked;
  }
  const active = getActiveScenario();
  if (active && !active.locked) {
    _toolInspectScenarioId = active.id;
    return active;
  }
  if (proposed.length) {
    _toolInspectScenarioId = proposed[0].id;
    return proposed[0];
  }
  return active;
}

function setToolInspectScenarioUI(id) {
  _toolInspectScenarioId = id || null;
  renderPreflightQaModal();
  renderInspectionChecklistModal();
}

function renderPreflightQaModal() {
  const bar = document.getElementById("qa-summary-bar");
  const body = document.getElementById("qa-body");
  if (!bar || !body) return;
  const isSimple = typeof getUxMode === "function" ? getUxMode() !== "pro" : true;
  const proposed = _getUnlockedToolScenarios();
  const sc = _resolveToolInspectScenario();
  if (!sc || sc.locked) {
    bar.innerHTML = `<span class="equip-meta">No project plans created yet</span>`;
    body.innerHTML = `<div class="pc-sheet"><div class="pc-sheet-empty">Create a project plan in 3D View (Panels &rsaquo; Renovate) to check clearances, frost depth, and opening conflicts.</div></div>`;
    return;
  }
  const qa = runScenarioPreflightQA(sc);
  const planOpts = proposed.map(p => `<option value="${escHtml(p.id)}" ${p.id === sc.id ? "selected" : ""}>${escHtml(p.name)}</option>`).join("");
  const summaryTone = qa.errorCount > 0 ? "danger" : (qa.warnCount > 0 ? "waiting" : "ready");
  const summaryText = qa.errorCount > 0
    ? `${qa.errorCount} ${qa.errorCount === 1 ? "error" : "errors"}`
    : (qa.warnCount > 0 ? `${qa.warnCount} ${qa.warnCount === 1 ? "warning" : "warnings"}` : `${qa.passedCount} of ${(sc.elements || []).length} items clear`);
  bar.innerHTML = `
    <span class="equip-meta" style="font-weight:500; color:var(--foreground);">Plan</span>
    <select aria-label="Project plan to check" class="build-select" style="flex:1; min-width:200px; max-width:340px;" onchange="setToolInspectScenarioUI(this.value)">${planOpts}</select>
    <span class="pc-state" data-tone="${summaryTone}">${escHtml(summaryText)}</span>
    ${qa.infoCount > 0 ? `<span class="equip-meta">${qa.infoCount} ${qa.infoCount === 1 ? "note" : "notes"}</span>` : ""}`;

  if (!qa.findings.length) {
    body.innerHTML = `<div class="pc-sheet"><div class="pc-sheet-empty">All ${(sc.elements || []).length} items in ${escHtml(sc.name)} passed clearance, height, frost-depth, and note checks.</div></div>`;
    return;
  }
  const sevMap = {
    ERROR: { tone: "danger", label: "Error" },
    WARN: { tone: "waiting", label: "Warning" },
    INFO: { tone: "neutral", label: "Note" }
  };
  body.innerHTML = `<div class="pc-sheet">` + qa.findings.map(f => {
    const sv = sevMap[f.severity] || sevMap.INFO;
    return `
    <div class="pc-item-row">
      <div class="pc-item-row-main">
        <div class="pc-item-row-name">
          <strong>${escHtml(f.elName)}</strong>
          <span class="pc-state" data-tone="${sv.tone}">${sv.label}</span>
          ${(!isSimple && f.code) ? `<span class="gap-chip">${escHtml(f.code)}</span>` : ""}
        </div>
        <div class="equip-meta">${escHtml(f.detail)}</div>
      </div>
      <div class="pc-item-row-actions">
        <button type="button" onclick="if(typeof selectScenarioById==='function')selectScenarioById('${escHtml(sc.id)}', false); closePreflightQaModal(); selectProposedElementUI('${escHtml(f.elId)}', true);" class="pc-btn-ghost">Show in 3D</button>
      </div>
    </div>`;
  }).join("") + `</div>`;
}

function exportPreflightQaCsv() {
  const sc = _resolveToolInspectScenario();
  if (!sc) return;
  const qa = runScenarioPreflightQA(sc);
  const lines = [["Severity", "Code Rule", "Element", "Discipline", "Element ID", "Finding"].map(csvEsc).join(",")];
  qa.findings.forEach(f => {
    lines.push([f.severity, f.code, f.elName, f.disc, f.elId, f.detail].map(csvEsc).join(","));
  });
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_${slug}_Preflight_QA.csv`, lines.join("\r\n"), "Scenarios");
  const btn = document.getElementById("btn-qa-export");
  if (btn) {
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

// ============================================================================
// Smart Hardware Store Order List & Purchase Tracker Modal
// ============================================================================
let _shopScopeMode = "roadmap";

function getShoppingCheckedSet() {
  const list = (typeof window !== "undefined" && Array.isArray(window.__shoppingChecklist)) ? window.__shoppingChecklist : [];
  return new Set(list.filter(x => x && x.checked).map(x => x.skuKey));
}

function persistShoppingListChecks(checkedSet) {
  const arr = Array.from(checkedSet).map(skuKey => ({ id: "SH-" + skuKey, skuKey, checked: true }));
  if (typeof window !== "undefined") {
    window.__shoppingChecklist = arr;
    if (typeof window.__persistShoppingChecklist === "function") {
      window.__persistShoppingChecklist();
    } else if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try { localStorage.setItem("parcelcraft_shopping_v1", JSON.stringify(arr)); } catch (e) {}
    }
  }
}

function getShoppingScopeScenarios() {
  if (String(_shopScopeMode || "").startsWith("plan:")) {
    const id = _shopScopeMode.slice(5);
    const match = _getUnlockedToolScenarios().find(s => s.id === id);
    return match ? [match] : [];
  }
  if (_shopScopeMode === "roadmap") {
    return ensureRoadmapSelectionInit().filter(s => _roadmapSelectedIds.has(s.id));
  }
  const sc = getActiveScenario();
  if (sc && !sc.locked) return [sc];
  return ensureRoadmapSelectionInit().filter(s => _roadmapSelectedIds.has(s.id));
}

function openShoppingListModal(scopeMode) {
  if (scopeMode) _shopScopeMode = scopeMode;
  const sel = document.getElementById("shop-scope-select");
  if (sel) sel.value = _shopScopeMode;
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("shopping", "shopping");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("shopping-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderShoppingListModal();
}

function closeShoppingListModal() {
  if (typeof isModalDocked === "function" && isModalDocked("shopping-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("shopping-modal");
  if (modal) modal.style.display = "none";
}

function onShoppingScopeChange(mode) {
  _shopScopeMode = mode || "roadmap";
  renderShoppingListModal();
}

function toggleShoppingSkuChecked(skuKey) {
  const set = getShoppingCheckedSet();
  if (set.has(skuKey)) set.delete(skuKey);
  else set.add(skuKey);
  persistShoppingListChecks(set);
  renderShoppingListModal();
}

function clearShoppingChecksUI() {
  persistShoppingListChecks(new Set());
  renderShoppingListModal();
}

function renderShoppingListModal() {
  const body = document.getElementById("shopping-body");
  const statEl = document.getElementById("shop-progress-stat");
  const wasteSel = document.getElementById("shop-waste-select");
  const scopeSel = document.getElementById("shop-scope-select");
  if (!body || !statEl) return;
  const proposed = _getUnlockedToolScenarios();
  if (scopeSel) {
    const active = getActiveScenario();
    const opts = [
      `<option value="roadmap">Selected roadmap plans</option>`,
      ...(active && !active.locked ? [`<option value="active">Active 3D plan (${escHtml(active.name)})</option>`] : []),
      ...proposed.map(p => `<option value="plan:${escHtml(p.id)}">${escHtml(p.name)}</option>`)
    ];
    scopeSel.innerHTML = opts.join("");
    const validVals = ["roadmap", ...(active && !active.locked ? ["active"] : []), ...proposed.map(p => `plan:${p.id}`)];
    if (!validVals.includes(_shopScopeMode)) _shopScopeMode = "roadmap";
    scopeSel.value = _shopScopeMode;
  }
  const wastePct = parseFloat(wasteSel ? wasteSel.value : "10") || 0;
  const scens = getShoppingScopeScenarios();
  if (!scens.length) {
    statEl.textContent = "0 items";
    body.innerHTML = `<div class="pc-sheet"><div class="pc-sheet-empty">No materials yet. Select one or more plans in Project roadmap, or add items to a plan in 3D View.</div></div>`;
    return;
  }
  const shop = buildAggregatedShoppingList(scens, wastePct);
  const checked = getShoppingCheckedSet();
  let boughtCount = 0, remainingCost = 0;
  const byAisle = new Map();
  shop.items.forEach(it => {
    const isBought = checked.has(it.skuKey);
    if (isBought) boughtCount++;
    else remainingCost += it.estCost;
    if (!byAisle.has(it.aisle)) byAisle.set(it.aisle, []);
    byAisle.get(it.aisle).push(it);
  });
  statEl.textContent = `${boughtCount} of ${shop.totalSkus} bought · \$${remainingCost.toLocaleString()} left (of \$${shop.grandEstCost.toLocaleString()})`;

  let html = "";
  for (const [aisle, rows] of byAisle.entries()) {
    const cleanAisle = String(aisle || "").replace(/\s*&\s*/g, " and ");
    html += `
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="pc-sheet-title">${escHtml(cleanAisle)}</span>
            <span class="pc-sheet-count">${rows.length}</span>
          </div>
        </div>
        <div style="padding:4px 16px 12px;">
          <table class="cmp-table">
            <thead><tr><th style="width:36px;">Bought</th><th>Material</th><th>Quantity</th><th>Order note</th><th>Estimated cost</th></tr></thead>
            <tbody>
              ${rows.map(it => {
                const isBought = checked.has(it.skuKey);
                return `<tr style="${isBought ? "opacity:0.5; text-decoration:line-through;" : ""}">
                  <td><input type="checkbox" aria-label="Mark ${escHtml(it.item)} bought" ${isBought ? "checked" : ""} onchange="toggleShoppingSkuChecked('${escHtml(it.skuKey)}')" /></td>
                  <td><strong>${escHtml(it.item)}</strong><div class="equip-meta">${escHtml(it.sources.join(", "))}</div></td>
                  <td class="pc-num"><strong>${it.orderQty} ${escHtml(it.unit)}</strong></td>
                  <td>${escHtml(it.packNote)}</td>
                  <td class="pc-num">\$${it.estCost.toLocaleString()}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }
  body.innerHTML = html || `<div class="pc-sheet"><div class="pc-sheet-empty">No materials in this plan yet.</div></div>`;
}

function exportShoppingListCsv() {
  const wastePct = parseFloat(document.getElementById("shop-waste-select")?.value || "10") || 0;
  const scens = getShoppingScopeScenarios();
  const shop = buildAggregatedShoppingList(scens, wastePct);
  const checked = getShoppingCheckedSet();
  const today = new Date().toISOString().slice(0, 10);
  const lines = [["Purchased", "Store Aisle", "Material / SKU", "Order Qty", "Unit", "Pack Note", "Unit Price ($)", "Est. Cost ($)", "Scenarios"].map(csvEsc).join(",")];
  shop.items.forEach(it => {
    lines.push([checked.has(it.skuKey) ? "YES" : "NO", it.aisle, it.item, it.orderQty, it.unit, it.packNote, it.unitPrice, it.estCost, it.sources.join(" | ")].map(csvEsc).join(","));
  });
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_Order_List_${String(_shopScopeMode).replace(/[^A-Za-z0-9_-]/g, "_")}_${today}.csv`, lines.join("\r\n"), "Orders");
  const btn = document.getElementById("btn-shop-export");
  if (btn) {
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

// ============================================================================
// Quick Assembly Kit Placement, Inspection Checklists & Local Price Book Modals
// ============================================================================
function placeBuildKitAtView(kitId) {
  if (isBaselineScenarioActive()) {
    setPlannerSubTab("build");
    return;
  }
  const step = SCEN_STATE.snapFt || 0.5;
  const cw = Math.round((-state.target.x) / step) * step;
  const cn = Math.round(state.target.y / step) * step;
  const added = placeTemplateKitInActiveScenario(kitId, cw, cn, SCEN_STATE.workZ);
  if (!added || !added.length) return;
  syncScenarioAfterMutation(false);
  selectProposedElementUI(added[0].id, false);
  const kit = (typeof BUILD_TEMPLATE_KITS !== "undefined") ? BUILD_TEMPLATE_KITS.find(k => k.id === kitId) : null;
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Quick Kit Placed", `${kit ? kit.label : kitId} (+${added.length} elements at current view)`, { hideFileActions: true });
  }
}

function getInspectionCheckedMap() {
  const list = (typeof window !== "undefined" && Array.isArray(window.__inspectionChecklists)) ? window.__inspectionChecklists : [];
  const map = new Map();
  list.forEach(r => { if (r && r.id) map.set(r.id, r); });
  return map;
}

function persistInspectionChecklistMap(map) {
  const arr = Array.from(map.values());
  if (typeof window !== "undefined") {
    window.__inspectionChecklists = arr;
    if (typeof window.__persistInspectionChecklists === "function") {
      window.__persistInspectionChecklists();
    } else if (!(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try { localStorage.setItem("parcelcraft_inspections_v1", JSON.stringify(arr)); } catch (e) {}
    }
  }
}

function openInspectionChecklistModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("tools", "checklist");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("checklist-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderInspectionChecklistModal();
}

function closeInspectionChecklistModal() {
  if (typeof isModalDocked === "function" && isModalDocked("checklist-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("checklist-modal");
  if (modal) modal.style.display = "none";
}

function toggleInspectionStepUI(scenId, stepKey) {
  const id = `${scenId}::${stepKey}`;
  const map = getInspectionCheckedMap();
  const prev = map.get(id);
  const nextDone = !(prev && prev.done);
  map.set(id, {
    id,
    scenarioId: scenId,
    stepKey,
    done: nextDone,
    checkedAt: nextDone ? new Date().toISOString().slice(0, 10) : ""
  });
  persistInspectionChecklistMap(map);
  renderInspectionChecklistModal();
}

function renderInspectionChecklistModal() {
  const bar = document.getElementById("chk-summary-bar");
  const body = document.getElementById("chk-body");
  if (!bar || !body) return;
  const proposed = _getUnlockedToolScenarios();
  const sc = _resolveToolInspectScenario();
  if (!sc || sc.locked) {
    bar.innerHTML = `<span class="equip-meta">No project plans created yet</span>`;
    body.innerHTML = `<div class="pc-sheet"><div class="pc-sheet-empty">Create a project plan in 3D View (Panels &rsaquo; Renovate) to generate rough-in and final inspection steps.</div></div>`;
    return;
  }
  const steps = buildScenarioInspectionChecklist(sc);
  const map = getInspectionCheckedMap();
  let doneCnt = 0;
  const byStage = new Map();
  steps.forEach(st => {
    const rec = map.get(`${sc.id}::${st.stepKey}`);
    const isDone = Boolean(rec && rec.done);
    if (isDone) doneCnt++;
    const cleanStage = String(st.stage || "").replace(/^\d+\.\s*/, "");
    if (!byStage.has(cleanStage)) byStage.set(cleanStage, []);
    byStage.get(cleanStage).push({ st, isDone, checkedAt: rec ? rec.checkedAt : "" });
  });

  const planOpts = proposed.map(p => `<option value="${escHtml(p.id)}" ${p.id === sc.id ? "selected" : ""}>${escHtml(p.name)}</option>`).join("");
  const doneTone = doneCnt === steps.length && steps.length ? "ready" : (doneCnt > 0 ? "active" : "neutral");
  bar.innerHTML = `
    <span class="equip-meta" style="font-weight:500; color:var(--foreground);">Plan</span>
    <select aria-label="Project plan for inspection checklist" class="build-select" style="flex:1; min-width:200px; max-width:340px;" onchange="setToolInspectScenarioUI(this.value)">${planOpts}</select>
    <span class="pc-state" data-tone="${doneTone}">${doneCnt} of ${steps.length} signed off</span>`;

  let html = "";
  let stageIdx = 0;
  for (const [stage, rows] of byStage.entries()) {
    stageIdx += 1;
    html += `
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <span class="pc-sheet-title">${stageIdx}. ${escHtml(stage)}</span>
        </div>
        ${rows.map(({ st, isDone, checkedAt }) => `
          <div class="pc-item-row" style="${isDone ? "opacity:0.65;" : ""}">
            <label class="pc-check-row" style="flex:1; min-width:0;">
              <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleInspectionStepUI('${escHtml(sc.id)}', '${escHtml(st.stepKey)}')" />
              <span>
                <span class="pc-check-title">${escHtml(st.title)}</span>
                <span class="pc-check-sub">${escHtml(st.detail)}</span>
              </span>
            </label>
            <div class="pc-item-row-actions">
              <span class="pc-status-tag">${escHtml(st.codeRef)}${checkedAt ? ` · ${escHtml(checkedAt)}` : ""}</span>
            </div>
          </div>`).join("")}
      </div>`;
  }
  body.innerHTML = html || `<div class="pc-sheet"><div class="pc-sheet-empty">Add items to this plan in 3D View to populate trade inspection steps.</div></div>`;
}

function exportInspectionChecklistCsv() {
  const sc = _resolveToolInspectScenario();
  if (!sc || sc.locked) return;
  const steps = buildScenarioInspectionChecklist(sc);
  const map = getInspectionCheckedMap();
  const lines = [["Scenario", "Stage", "Code Ref", "Checklist Item", "Signed Off", "Date", "Details"].map(csvEsc).join(",")];
  steps.forEach(st => {
    const rec = map.get(`${sc.id}::${st.stepKey}`);
    lines.push([sc.name, st.stage, st.codeRef, st.title, (rec && rec.done) ? "YES" : "NO", (rec && rec.checkedAt) || "", st.detail].map(csvEsc).join(","));
  });
  const slug = sc.id.replace(/[^A-Za-z0-9_-]/g, "_");
  const pSlug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "parcel";
  triggerCsvDownload(`${pSlug}_${slug}_Inspections.csv`, lines.join("\r\n"), "Checklists");
  const btn = document.getElementById("btn-chk-export");
  if (btn) {
    btn.textContent = "Exported";
    setTimeout(() => { btn.textContent = "Export CSV"; }, 1600);
  }
}

function openCostBookModal() {
  if (typeof setActiveWorkspace === "function" && typeof dockModalIntoHost === "function" && typeof setWbsPortfolioTab === "function") {
    setWbsPortfolioTab("shopping", "costbook");
    setActiveWorkspace("projects");
    return;
  }
  const modal = document.getElementById("costbook-modal");
  if (!modal) return;
  const cb = getCostBookData();
  const lr = document.getElementById("cb-labor-rate");
  if (lr) lr.value = String(cb.diyHourlyRate || 0);
  modal.style.display = "flex";
  renderCostBookModal();
}

function closeCostBookModal() {
  if (typeof isModalDocked === "function" && isModalDocked("costbook-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const modal = document.getElementById("costbook-modal");
  if (modal) modal.style.display = "none";
}

function renderCostBookModal() {
  const body = document.getElementById("cb-body");
  if (!body) return;
  const q = String(document.getElementById("cb-search")?.value || "").trim().toLowerCase();
  const cb = getCostBookData();

  let html = "";
  BUILD_DISCIPLINES.forEach(d => {
    const tools = BUILD_TOOLS.filter(t => t.disc === d.id && Array.isArray(TOOL_SPECS[t.id]));
    const rows = [];
    tools.forEach(t => {
      TOOL_SPECS[t.id].forEach(spec => {
        const key = `${t.id}::${spec.id}`;
        const unitLbl = spec.unitCostLf !== undefined ? "per ft" : (spec.unitCostSf !== undefined ? "per sq ft" : "each");
        const baseP = getSpecBaseUnitPrice(spec);
        const curOv = cb.overrides[key];
        const hay = `${d.label} ${t.label} ${spec.id}`.toLowerCase();
        if (q && !hay.includes(q)) return;
        rows.push({ key, toolLabel: t.label, specId: spec.id, unitLbl, baseP, curOv });
      });
    });
    if (!rows.length) return;
    const csiTag = typeof resolveCsiMasterFormatTrade === "function"
      ? resolveCsiMasterFormatTrade(d.label)
      : null;
    html += `
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="pc-sheet-title">${escHtml(d.label)}</span>
            <span class="pc-sheet-count">${rows.length}</span>
            ${csiTag ? `<span class="pc-status-tag">${escHtml(csiTag.label)}</span>` : ""}
          </div>
        </div>
        <div style="padding:4px 16px 12px;">
          <table class="cmp-table">
            <thead><tr><th>Category</th><th>Material</th><th>Unit</th><th>Default price</th><th>Your price ($)</th></tr></thead>
            <tbody>
              ${rows.map(r => {
                const fmtBase = Number(r.baseP || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                return `
                <tr>
                  <td>${escHtml(r.toolLabel)}</td>
                  <td><strong>${escHtml(r.specId)}</strong></td>
                  <td>${escHtml(r.unitLbl)}</td>
                  <td class="pc-num">\$${fmtBase}</td>
                  <td><input type="number" step="0.05" min="0" aria-label="${escHtml(r.specId || r.toolLabel)} unit price in dollars" class="build-input pc-num" style="width:116px;" data-cb-key="${escHtml(r.key)}" value="${r.curOv > 0 ? r.curOv : ""}" placeholder="${r.baseP.toFixed(2)}" /></td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  });
  body.innerHTML = html || `<div class="pc-sheet"><div class="pc-sheet-empty">No matching materials found.</div></div>`;
}

function applyCostBookRefreshAndPersist(saved) {
  if (typeof window !== "undefined" && typeof window.__persistCostBook === "function") {
    window.__persistCostBook(saved);
  }
  syncScenarioAfterMutation(false);
  const rmModal = document.getElementById("roadmap-modal");
  if (rmModal && rmModal.style.display === "flex") renderRoadmapModal();
  const cmpModal = document.getElementById("scenario-compare-modal");
  if (cmpModal && cmpModal.style.display === "flex") renderScenarioCompareBody();
  const shModal = document.getElementById("shopping-modal");
  if (shModal && shModal.style.display === "flex") renderShoppingListModal();
}

function saveCostBookModalUI() {
  const rate = parseFloat(document.getElementById("cb-labor-rate")?.value || "0") || 0;
  const overrides = {};
  document.querySelectorAll("#cb-body input[data-cb-key]").forEach(inp => {
    const key = inp.getAttribute("data-cb-key");
    const val = parseFloat(inp.value);
    if (key && Number.isFinite(val) && val > 0) {
      overrides[key] = val;
    }
  });
  const saved = setCostBookData({ diyHourlyRate: rate, overrides }, true);
  applyCostBookRefreshAndPersist(saved);
  closeCostBookModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Price Book Updated", `${Object.keys(saved.overrides).length} custom rate(s) · \$${saved.diyHourlyRate}/hr labor`, { hideFileActions: true });
  }
}

function resetCostBookDefaultsUI() {
  const saved = setCostBookData({ diyHourlyRate: 0, overrides: {} }, true);
  const lr = document.getElementById("cb-labor-rate");
  if (lr) lr.value = "0";
  renderCostBookModal();
  applyCostBookRefreshAndPersist(saved);
}

