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
  const dCost = cmp.tkB.totalMatCost - cmp.tkA.totalMatCost;
  const dHrs = Number((cmp.tkB.totalLaborHrs - cmp.tkA.totalLaborHrs).toFixed(1));
  box.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">
      <div class="equip-row"><span class="equip-meta">Elements Delta</span><strong style="font-size:15px;">${cmp.tkB.elementCount - cmp.tkA.elementCount >= 0 ? "+" : ""}${cmp.tkB.elementCount - cmp.tkA.elementCount}</strong></div>
      <div class="equip-row"><span class="equip-meta">Demolished Delta</span><strong style="font-size:15px;">${cmp.tkB.demoCount - cmp.tkA.demoCount}</strong></div>
      <div class="equip-row"><span class="equip-meta">Est. Material Cost Δ</span><strong style="font-size:15px; color:#38bdf8;">${dCost >= 0 ? "+" : ""}\$${dCost.toLocaleString()}</strong></div>
      <div class="equip-row"><span class="equip-meta">Est. DIY Hours Δ</span><strong style="font-size:15px;">${dHrs >= 0 ? "+" : ""}${dHrs}h</strong></div>
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Discipline Breakdown (${escHtml(cmp.scA.name)} vs ${escHtml(cmp.scB.name)})</div>
      <table class="cmp-table">
        <thead><tr><th>Discipline</th><th>A Count</th><th>B Count</th><th>A Est. ($)</th><th>B Est. ($)</th><th>Cost Delta</th></tr></thead>
        <tbody>
          ${cmp.discRows.map(r => `<tr><td>${r.icon} ${escHtml(r.label)}</td><td>${r.countA}</td><td>${r.countB}</td><td>\$${r.costA.toLocaleString()}</td><td>\$${r.costB.toLocaleString()}</td><td><strong>${r.deltaCost >= 0 ? "+" : ""}\$${r.deltaCost.toLocaleString()}</strong></td></tr>`).join("")}
        </tbody>
      </table>
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Scenario B Material Quantity Roll-Up (${escHtml(cmp.scB.name)})</div>
      <div class="equip-meta">Studs: <strong>${cmp.tkB.studs} ea</strong> · Plates: <strong>${cmp.tkB.plateLf} LF</strong> · Drywall/OSB Sheets: <strong>${cmp.tkB.drySheets}</strong> · Wire/Pipe/Duct Runs: <strong>${cmp.tkB.pipeWireLf} LF</strong> · Concrete/Gravel: <strong>${cmp.tkB.concreteCy} CY</strong></div>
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
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Compare CSV"; }, 1600);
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

  const custom = ensureRoadmapSelectionInit();
  checksEl.innerHTML =
    `<span style="font-weight:700;">Include Projects:</span>` +
    custom.map(sc => `
      <label class="ot-chip" style="gap:5px; cursor:pointer;" data-active="${_roadmapSelectedIds.has(sc.id)}">
        <input type="checkbox" ${_roadmapSelectedIds.has(sc.id) ? "checked" : ""} onchange="toggleRoadmapScenario('${escHtml(sc.id)}')" />
        <span>${escHtml(sc.name)}</span>
      </label>`).join("") +
    `<button class="ot-chip" onclick="setAllRoadmapScenarios(true)">Select All</button>` +
    `<button class="ot-chip" onclick="setAllRoadmapScenarios(false)">Clear</button>`;

  const r = computeRoadmapRollup();
  const maxPhaseCost = Math.max(1, ...Object.values(r.phases).map(p => p.matCost));
  const phaseHtml = Object.entries(r.phases).map(([name, info]) => {
    const pct = Math.round((info.matCost / maxPhaseCost) * 100);
    return `
      <div style="margin-bottom:7px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:2px;">
          <strong>${escHtml(name)} (${info.count} items)</strong>
          <span>\$${Math.round(info.matCost).toLocaleString()} · ${info.laborHrs.toFixed(1)}h DIY</span>
        </div>
        <div style="height:8px; border-radius:999px; background:var(--card); border:1px solid var(--border); overflow:hidden;">
          <div style="width:${pct}%; height:100%; background:#38bdf8;"></div>
        </div>
      </div>`;
  }).join("");

  const discRows = Object.values(r.byDisc)
    .filter(d => d.count > 0)
    .map(d => `<tr><td>${escHtml(d.icon + " " + d.label)}</td><td>${d.count}</td><td>\$${Math.round(d.matCost).toLocaleString()}</td><td>${d.laborHrs.toFixed(1)}h</td></tr>`)
    .join("");

  const conflictHtml = r.demolishedOverlaps.length > 0
    ? `<div class="equip-row pc-card-accent-amber">
        <div style="font-weight:700; color:#f59e0b;">Shared Demolition Targets (${r.demolishedOverlaps.length})</div>
        ${r.demolishedOverlaps.map(o => `<div class="equip-meta"><code>${escHtml(o.partId)}</code> marked in: ${escHtml(o.owners.join(", "))}</div>`).join("")}
      </div>`
    : "";

  const rmLaborRate = typeof getCostBookLaborRate === "function" ? getCostBookLaborRate() : 0;
  const rmLaborTotal = Math.round(r.grandLaborHrs * rmLaborRate);
  body.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:8px;">
      <div class="equip-row"><div class="equip-meta">Selected Scenarios</div><div style="font-size:16px;font-weight:700;">${r.scenarios.length} / ${custom.length}</div></div>
      <div class="equip-row"><div class="equip-meta">Combined Material Budget</div><div style="font-size:16px;font-weight:700;color:#38bdf8;">\$${Math.round(r.grandMatCost).toLocaleString()}</div><div class="equip-meta">With ${r.contingencyPct}% Contingency: <strong>\$${(r.grandTotalWithContingency + rmLaborTotal).toLocaleString()}</strong></div></div>
      <div class="equip-row"><div class="equip-meta">Combined DIY Labor</div><div style="font-size:16px;font-weight:700;">${r.grandLaborHrs} hrs</div>${rmLaborRate > 0 ? `<div class="equip-meta">+\$${rmLaborTotal.toLocaleString()} @ \$${rmLaborRate}/hr</div>` : ""}</div>
      <div class="equip-row"><div class="equip-meta">Total Scope Items</div><div style="font-size:16px;font-weight:700;">${r.totalElements} (+${r.totalDemolished} demo)</div></div>
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:6px;">Phased Capital Roll-Up (Phase 1 -> Phase 3)</div>
      ${phaseHtml}
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Combined Discipline Breakdown</div>
      ${discRows ? `<table class="cmp-table"><thead><tr><th>Discipline</th><th>Items</th><th>Est. Materials</th><th>Est. DIY Labor</th></tr></thead><tbody>${discRows}</tbody></table>` : `<div class="equip-meta">Select one or more scenarios above to roll up costs.</div>`}
    </div>
    <div class="equip-row">
      <div style="font-weight:700; margin-bottom:4px;">Combined Bulk Material Quantities</div>
      <div class="equip-meta">Studs: <strong>${r.studs} ea</strong> · Plates: <strong>${r.plateLf} LF</strong> · Drywall/OSB Sheets: <strong>${r.drySheets}</strong> · Wire/Pipe/Duct Runs: <strong>${r.pipeWireLf} LF</strong> · Concrete/Gravel: <strong>${r.concreteCy} CY</strong></div>
    </div>
    ${conflictHtml}`;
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
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Roadmap CSV"; }, 1600);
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
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Roadmap MD"; }, 1600);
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

function renderPreflightQaModal() {
  const bar = document.getElementById("qa-summary-bar");
  const body = document.getElementById("qa-body");
  if (!bar || !body) return;
  const sc = getActiveScenario();
  if (!sc || sc.locked) {
    bar.innerHTML = `<span class="gap-chip">Select a Proposed Scenario first</span>`;
    body.innerHTML = `<div class="equip-row"><div class="equip-prose">As-Built Baseline is locked. Switch to any planned project scenario (e.g. <strong>PRJ-2026-06</strong>) to run automated clash and IRC/NEC Pre-Flight checks.</div></div>`;
    return;
  }
  const qa = runScenarioPreflightQA(sc);
  bar.innerHTML = `
    <span style="font-weight:700;">${escHtml(sc.name)}</span>
    <span class="equip-badge SAFETY">${qa.errorCount} Errors</span>
    <span class="equip-badge MAINTENANCE">${qa.warnCount} Warnings</span>
    <span class="gap-chip">${qa.infoCount} Notes</span>
    <span class="equip-badge ACTIVE">${qa.passedCount} / ${sc.elements.length} Clear</span>`;

  if (!qa.findings.length) {
    body.innerHTML = `<div class="equip-row pc-card-accent-green"><div style="font-weight:700;color:var(--accent-green);">All Clear — Zero Code or Opening Clashes Found</div><div class="equip-meta">All ${sc.elements.length} elements in ${escHtml(sc.name)} passed geometry, opening clearance, NEC height, frost depth, and scope note checks.</div></div>`;
    return;
  }
  const sevBadge = { ERROR: "SAFETY", WARN: "MAINTENANCE", INFO: "RETIRED" };
  body.innerHTML = qa.findings.map(f => `
    <div class="equip-row">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="equip-badge ${sevBadge[f.severity] || "RETIRED"}">${escHtml(f.severity)}</span>
          <span class="gap-chip">${escHtml(f.code)}</span>
          <strong>${escHtml(f.elName)}</strong>
        </div>
        <button onclick="closePreflightQaModal(); selectProposedElementUI('${escHtml(f.elId)}', true);" class="ot-chip" data-active="true">Fly To &rarr;</button>
      </div>
      <div class="equip-meta">${escHtml(f.detail)}</div>
    </div>`).join("");
}

function exportPreflightQaCsv() {
  const sc = getActiveScenario();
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
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export QA CSV"; }, 1600);
  }
}

// ============================================================================
// Smart Hardware Store Order List & Purchase Tracker Modal
// ============================================================================
let _shopScopeMode = "active";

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
  if (_shopScopeMode === "roadmap") {
    return ensureRoadmapSelectionInit().filter(s => _roadmapSelectedIds.has(s.id));
  }
  const sc = getActiveScenario();
  return (sc && !sc.locked) ? [sc] : [];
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
  _shopScopeMode = mode || "active";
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
  if (!body || !statEl) return;
  const wastePct = parseFloat(wasteSel ? wasteSel.value : "10") || 0;
  const scens = getShoppingScopeScenarios();
  if (!scens.length) {
    statEl.textContent = "0 SKUs";
    body.innerHTML = `<div class="equip-row"><div class="equip-prose">Select a proposed scenario (or check scenarios in Roadmap) to build your hardware store order list.</div></div>`;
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
  statEl.textContent = `${boughtCount}/${shop.totalSkus} purchased · \$${remainingCost.toLocaleString()} left (of \$${shop.grandEstCost.toLocaleString()})`;

  let html = "";
  for (const [aisle, rows] of byAisle.entries()) {
    html += `
      <div class="equip-row">
        <div style="font-weight:700; margin-bottom:4px; color:#38bdf8;">${escHtml(aisle)} (${rows.length} SKUs)</div>
        <table class="cmp-table">
          <thead><tr><th style="width:28px;">Got</th><th>SKU / Material</th><th>Order Qty</th><th>Pack / Purchasing Note</th><th>Est. Cost</th></tr></thead>
          <tbody>
            ${rows.map(it => {
              const isBought = checked.has(it.skuKey);
              return `<tr style="${isBought ? "opacity:0.48; text-decoration:line-through;" : ""}">
                <td><input type="checkbox" ${isBought ? "checked" : ""} onchange="toggleShoppingSkuChecked('${escHtml(it.skuKey)}')" /></td>
                <td><strong>${escHtml(it.item)}</strong><div style="font-size:11px;color:var(--muted-foreground);">${escHtml(it.sources.join(", "))}</div></td>
                <td><strong>${it.orderQty} ${escHtml(it.unit)}</strong></td>
                <td>${escHtml(it.packNote)}</td>
                <td>\$${it.estCost.toLocaleString()}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>`;
  }
  body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">No billable SKUs found.</div></div>`;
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
  triggerCsvDownload(`${pSlug}_Order_List_${_shopScopeMode}_${today}.csv`, lines.join("\r\n"), "Orders");
  const btn = document.getElementById("btn-shop-export");
  if (btn) {
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Order CSV"; }, 1600);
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
  const sc = getActiveScenario();
  if (!sc || sc.locked) {
    bar.innerHTML = `<span class="gap-chip">Select a Proposed Scenario first</span>`;
    body.innerHTML = `<div class="equip-row"><div class="equip-prose">As-Built Baseline is locked. Select any proposed project scenario to generate its sequenced local building dept / IRC / NEC rough-in and final inspection checklist.</div></div>`;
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
    if (!byStage.has(st.stage)) byStage.set(st.stage, []);
    byStage.get(st.stage).push({ st, isDone, checkedAt: rec ? rec.checkedAt : "" });
  });

  bar.innerHTML = `
    <span style="font-weight:700;">${escHtml(sc.name)}</span>
    <span class="equip-badge ${doneCnt === steps.length && steps.length ? "ACTIVE" : "MAINTENANCE"}">${doneCnt} / ${steps.length} Signed Off</span>`;

  let html = "";
  for (const [stage, rows] of byStage.entries()) {
    html += `
      <div class="equip-row">
        <div style="font-weight:700; color:#38bdf8; margin-bottom:4px;">${escHtml(stage)}</div>
        ${rows.map(({ st, isDone, checkedAt }) => `
          <label style="display:flex; align-items:flex-start; gap:8px; padding:5px 0; border-bottom:1px solid var(--border); cursor:pointer; ${isDone ? "opacity:0.65;" : ""}">
            <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleInspectionStepUI('${escHtml(sc.id)}', '${escHtml(st.stepKey)}')" style="margin-top:3px;" />
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <strong>${escHtml(st.title)}</strong>
                <span class="gap-chip">${escHtml(st.codeRef)}${checkedAt ? ` · ✓ ${escHtml(checkedAt)}` : ""}</span>
              </div>
              <div class="equip-meta">${escHtml(st.detail)}</div>
            </div>
          </label>`).join("")}
      </div>`;
  }
  body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">Add elements to this scenario to populate trade inspection steps.</div></div>`;
}

function exportInspectionChecklistCsv() {
  const sc = getActiveScenario();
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
    btn.textContent = "Exported ✓";
    setTimeout(() => { btn.textContent = "Export Checklist CSV"; }, 1600);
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
        const unitLbl = spec.unitCostLf !== undefined ? "$/LF" : (spec.unitCostSf !== undefined ? "$/SF" : "$/ea");
        const baseP = getSpecBaseUnitPrice(spec);
        const curOv = cb.overrides[key];
        const hay = `${d.label} ${t.label} ${spec.id}`.toLowerCase();
        if (q && !hay.includes(q)) return;
        rows.push({ key, toolLabel: t.label, specId: spec.id, unitLbl, baseP, curOv });
      });
    });
    if (!rows.length) return;
    html += `
      <div class="equip-row">
        <div style="font-weight:700; color:var(--accent-sky); margin-bottom:4px;">${d.icon} ${escHtml(d.label)}</div>
        <table class="cmp-table">
          <thead><tr><th>Tool</th><th>Material / Spec</th><th>Unit</th><th>Default</th><th>Custom Price Override</th></tr></thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${escHtml(r.toolLabel)}</td>
                <td><strong>${escHtml(r.specId)}</strong></td>
                <td>${escHtml(r.unitLbl)}</td>
                <td>\$${r.baseP.toFixed(2)}</td>
                <td><input type="number" step="0.05" min="0" aria-label="${escHtml(r.specId || r.toolLabel)} unit price in dollars" class="build-input" style="width:110px;" data-cb-key="${escHtml(r.key)}" value="${r.curOv > 0 ? r.curOv : ""}" placeholder="${r.baseP.toFixed(2)}" /></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  });
  body.innerHTML = html || `<div class="equip-row"><div class="equip-meta">No matching materials found.</div></div>`;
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

