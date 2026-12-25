// ============================================================================
// PART 8: 2D CAD DXF/SVG EXPORTER, LOCAL ENGINEERING CALCULATORS,
//   TOPOLOGICAL WBS GANTT SCHEDULER & CONTRACTOR QUOTE COMPARATOR
// ============================================================================

const CONTRACTOR_QUOTES_STORAGE_KEY = "parcelcraft_contractor_quotes_v1";

function _ecPropProfile() {
  return (typeof getActivePropertyProfile === "function")
    ? getActivePropertyProfile()
    : {
        code: "PROP-01",
        name: "Active Property",
        datumLabel: "FIN. GR. EL. 0'-0\" = Local Site Benchmark",
        climateSnowPsf: 35,
        climateFrostIn: 36,
        frostFreeStartMonth: 4
      };
}

function _ecPropSlug() {
  return (typeof getActivePropertySlug === "function") ? getActivePropertySlug() : "Parcel";
}

function applyPropertyClimateToCalculators(prof) {
  const p = prof || _ecPropProfile();
  if (Number.isFinite(Number(p.climateSnowPsf)) && Number(p.climateSnowPsf) > 0) {
    _engCalcInputs.groundSnowPsf = Number(p.climateSnowPsf);
  }
  if (Number.isFinite(Number(p.climateFrostIn)) && Number(p.climateFrostIn) >= 0) {
    _engCalcInputs.depthIn = Number(p.climateFrostIn);
  }
  if (Number.isFinite(Number(p.frostFreeStartMonth)) && Number(p.frostFreeStartMonth) >= 1) {
    _engGanttOpts.startCalendarMonth = Math.min(12, Math.max(1, Number(p.frostFreeStartMonth)));
  }
}

let _engActiveTab = "cad"; // "cad" | "calc" | "gantt" | "bids"
let _engCadState = { includeRefBuildings: true };
let _engCalcInputs = {
  groundSnowPsf: 70,
  slopeRise: 4,
  thermalFactor: 1.0,
  memberSize: "2x8",
  spacingIn: 16,
  spanFt: 14,
  concreteMode: "pier",
  concreteCount: 12,
  diameterIn: 16,
  depthIn: 48,
  lengthFt: 24,
  widthFt: 16,
  thickIn: 4,
  wastePct: 10,
  tankGal: 1000,
  usablePct: 80,
  btuPerHr: 80000,
  dutyPct: 35,
  staticWaterFt: 104,
  drawdownFt: 15,
  pressurePsi: 50,
  frictionFt: 12,
  gpm: 12
};
let _engGanttOpts = { includeDone: true, startCalendarMonth: 4 }; // 4 = April frost-free kickoff
let _engQuoteFilter = "ALL";

function _ecRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _ecEsc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _ecCsvCell(v) {
  const s = String(v == null ? "" : v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function _ecFmtFtIn(ft) {
  const sign = ft < 0 ? "-" : "";
  const abs = Math.abs(Number(ft) || 0);
  let whole = Math.floor(abs);
  let inches = Math.round((abs - whole) * 12);
  if (inches === 12) { whole += 1; inches = 0; }
  return `${sign}${whole}'-${inches}"`;
}

function _getActiveScenarioSafe(customScen) {
  if (customScen && typeof customScen === "object") return customScen;
  const root = _ecRoot();
  if (typeof getActiveScenario === "function") return getActiveScenario();
  if (root.__pcScenarioApi && typeof root.__pcScenarioApi.getActiveScenario === "function") {
    return root.__pcScenarioApi.getActiveScenario();
  }
  return { id: "as-built", name: "As-Built Baseline", elements: [] };
}

function _getWbsPlanSafe(customPlan) {
  if (customPlan && Array.isArray(customPlan.work_packages)) return customPlan;
  const root = _ecRoot();
  if (root.__wbsPlanData && Array.isArray(root.__wbsPlanData.work_packages)) return root.__wbsPlanData;
  if (typeof getWbsPlanData === "function") return getWbsPlanData().plan;
  if (root.__pcWbsApi && typeof root.__pcWbsApi.getWbsPlanData === "function") {
    return root.__pcWbsApi.getWbsPlanData().plan;
  }
  return { work_packages: [] };
}

function _getWbsStateSafe(customState) {
  if (customState && typeof customState === "object") return customState;
  const root = _ecRoot();
  if (typeof getWbsState === "function") return getWbsState();
  if (root.__pcWbsApi && typeof root.__pcWbsApi.getWbsState === "function") {
    return root.__pcWbsApi.getWbsState();
  }
  return { monthlyBudgetUsd: 2500, workPackages: {} };
}

function _discLayerInfo(disc) {
  switch (String(disc || "").toLowerCase()) {
    case "framing":    return { layer: "A-FRAM", colorIdx: 3, hex: "#f59e0b" };
    case "electrical": return { layer: "E-ELEC", colorIdx: 2, hex: "#eab308" };
    case "plumbing":   return { layer: "P-PLUM", colorIdx: 5, hex: "#38bdf8" };
    case "hvac":       return { layer: "M-HVAC", colorIdx: 1, hex: "#fb923c" };
    case "envelope":   return { layer: "A-ENVL", colorIdx: 6, hex: "#a855f7" };
    case "site":       return { layer: "C-SITE", colorIdx: 3, hex: "#10b981" };
    default:           return { layer: "G-ANNO", colorIdx: 7, hex: "#cbd5e1" };
  }
}

function _getActiveStructureFootprints() {
  const list = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  if (!Array.isArray(list)) return [];
  return list
    .map((s) => {
      if (!s) return null;
      const w = Number(s.widthFt) || 0;
      const l = Number(s.lengthFt) || 0;
      if (w <= 0 || l <= 0) return null;
      const cx = Number(s.xFt) || 0;
      const cy = Number(s.yFt) || 0;
      const name = s.name || "Building";
      const dims = `${Math.round(w)}' × ${Math.round(l)}'`;
      const labelParts = [s.id || "", name].filter(Boolean).join(" ");
      return {
        id: s.id || "",
        name,
        dims,
        label: `${labelParts} (${Math.round(w)}x${Math.round(l)})`,
        x0: cx - w * 0.5,
        y0: cy - l * 0.5,
        x1: cx + w * 0.5,
        y1: cy + l * 0.5
      };
    })
    .filter(Boolean);
}

function buildScenarioDxf(scenarioInput, opts) {
  const sc = _getActiveScenarioSafe(scenarioInput);
  const o = opts && typeof opts === "object" ? opts : {};
  const includeRef = o.includeRefBuildings !== false;
  const els = Array.isArray(sc.elements) ? sc.elements : [];

  const out = [];
  const push = (code, val) => { out.push(String(code), String(val)); };

  push(0, "SECTION");
  push(2, "HEADER");
  push(9, "$ACADVER");
  push(1, "AC1009");
  push(9, "$INSUNITS");
  push(70, "2");
  push(0, "ENDSEC");

  push(0, "SECTION");
  push(2, "TABLES");
  push(0, "TABLE");
  push(2, "LAYER");
  const layers = [
    ["0", 7],
    ["G-ANNO", 7],
    ["G-BLDG", 8],
    ["A-FRAM", 3],
    ["E-ELEC", 2],
    ["P-PLUM", 5],
    ["M-HVAC", 1],
    ["A-ENVL", 6],
    ["C-SITE", 3]
  ];
  push(70, layers.length);
  layers.forEach(([nm, ci]) => {
    push(0, "LAYER");
    push(2, nm);
    push(70, 0);
    push(62, ci);
    push(6, "CONTINUOUS");
  });
  push(0, "ENDTAB");
  push(0, "ENDSEC");

  push(0, "SECTION");
  push(2, "ENTITIES");

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const track = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  const emitLine = (layer, x1, y1, x2, y2) => {
    track(x1, y1);
    track(x2, y2);
    push(0, "LINE");
    push(8, layer);
    push(10, x1.toFixed(3));
    push(20, y1.toFixed(3));
    push(30, "0.0");
    push(11, x2.toFixed(3));
    push(21, y2.toFixed(3));
    push(31, "0.0");
  };

  const emitText = (layer, x, y, h, text) => {
    track(x, y);
    push(0, "TEXT");
    push(8, layer);
    push(10, x.toFixed(3));
    push(20, y.toFixed(3));
    push(30, "0.0");
    push(40, h.toFixed(2));
    push(1, String(text || "").replace(/[\r\n]+/g, " ").slice(0, 120));
  };

  if (includeRef && els.length === 0) {
    _getActiveStructureFootprints().forEach((b) => {
      emitLine("G-BLDG", b.x0, b.y0, b.x1, b.y0);
      emitLine("G-BLDG", b.x1, b.y0, b.x1, b.y1);
      emitLine("G-BLDG", b.x1, b.y1, b.x0, b.y1);
      emitLine("G-BLDG", b.x0, b.y1, b.x0, b.y0);
      emitText("G-ANNO", b.x0 + 2, (b.y0 + b.y1) * 0.5, 2.5, b.label);
    });
  }

  els.forEach((el) => {
    const pts = Array.isArray(el.pts) ? el.pts : [];
    if (pts.length === 0) return;
    const info = _discLayerInfo(el.discipline);
    if (pts.length === 1) {
      const x = Number(pts[0][0]) || 0;
      const y = Number(pts[0][1]) || 0;
      track(x, y);
      push(0, "CIRCLE");
      push(8, info.layer);
      push(10, x.toFixed(3));
      push(20, y.toFixed(3));
      push(30, "0.0");
      push(40, "0.75");
      emitText("G-ANNO", x + 1.0, y + 0.5, 1.0, el.name || el.spec || el.toolId);
    } else {
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = Number(pts[i][0]) || 0;
        const y1 = Number(pts[i][1]) || 0;
        const x2 = Number(pts[i + 1][0]) || 0;
        const y2 = Number(pts[i + 1][1]) || 0;
        totalLen += Math.hypot(x2 - x1, y2 - y1);
        emitLine(info.layer, x1, y1, x2, y2);
      }
      const mx = ((Number(pts[0][0]) || 0) + (Number(pts[pts.length - 1][0]) || 0)) * 0.5;
      const my = ((Number(pts[0][1]) || 0) + (Number(pts[pts.length - 1][1]) || 0)) * 0.5;
      emitText("G-ANNO", mx, my + 0.6, 0.9, `${el.spec || el.toolId} (${_ecFmtFtIn(totalLen)})`);
    }
  });

  if (!Number.isFinite(minX)) { minX = 0; maxX = 50; minY = 0; maxY = 50; }
  const prof = _ecPropProfile();
  emitText("G-ANNO", minX, minY - 4.0, 1.4, `${prof.code || "PARCEL"} ${prof.name || ""} | Scenario: ${sc.name || sc.id} | Units: Decimal Feet | ${prof.datumLabel || "Datum 0'-0\""}`);

  push(0, "ENDSEC");
  push(0, "EOF");
  return out.join("\n") + "\n";
}

function buildScenarioSvgPlan(scenarioInput, opts) {
  const sc = _getActiveScenarioSafe(scenarioInput);
  const o = opts && typeof opts === "object" ? opts : {};
  const els = Array.isArray(sc.elements) ? sc.elements : [];

  const coords = [];
  els.forEach((el) => {
    (Array.isArray(el.pts) ? el.pts : []).forEach((p) => {
      coords.push([Number(p[0]) || 0, Number(p[1]) || 0]);
    });
  });

  const activeFootprints = _getActiveStructureFootprints();
  let useRef = o.includeRefBuildings !== false && coords.length === 0 && activeFootprints.length > 0;
  if (useRef) {
    activeFootprints.forEach((b) => {
      coords.push([b.x0, b.y0], [b.x1, b.y1]);
    });
  }
  const isEmptyPlan = coords.length === 0;
  if (isEmptyPlan) coords.push([0, 0], [40, 24]);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  coords.forEach(([x, y]) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });

  const padFt = Math.max(4, Math.max(maxX - minX, maxY - minY) * 0.14);
  minX -= padFt; maxX += padFt;
  minY -= padFt; maxY += padFt;

  const spanX = Math.max(10, maxX - minX);
  const spanY = Math.max(10, maxY - minY);
  const W = 900, H = 480, margin = 46;
  const drawW = W - margin * 2;
  const drawH = H - margin * 2 - 34;
  const scale = Math.min(drawW / spanX, drawH / spanY);
  const ox = margin + (drawW - spanX * scale) * 0.5;
  const oy = margin + (drawH - spanY * scale) * 0.5;

  const sx = (x) => (ox + (x - minX) * scale).toFixed(1);
  const sy = (y) => (oy + (maxY - y) * scale).toFixed(1);

  const isLight = typeof document !== "undefined"
    && document.documentElement
    && document.documentElement.classList
    && typeof document.documentElement.classList.contains === "function"
    && document.documentElement.classList.contains("light");

  const bgHex = isLight ? "#f8fafc" : "#0f172a";
  const borderHex = isLight ? "#cbd5e1" : "#334155";
  const titleBarBg = isLight ? "#f1f5f9" : "#1e293b";
  const textHex = isLight ? "#0f172a" : "#f8fafc";
  const mutedHex = isLight ? "#475569" : "#cbd5e1";
  const bldgFill = isLight ? "rgba(2,132,199,0.08)" : "rgba(56,189,248,0.10)";
  const bldgStroke = isLight ? "#64748b" : "#94a3b8";
  const compassBg = isLight ? "rgba(255,255,255,0.95)" : "rgba(15,23,42,0.92)";
  const scaleStroke = isLight ? "#0284c7" : "#38bdf8";
  const pointStroke = isLight ? "#ffffff" : "#0f172a";

  const svgItems = [];
  if (isEmptyPlan) {
    svgItems.push(`<text x="${(W * 0.5).toFixed(1)}" y="${(H * 0.48).toFixed(1)}" fill="${mutedHex}" font-size="14" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">No buildings or planned changes yet</text>`);
  } else if (useRef) {
    activeFootprints.forEach((b) => {
      const rx = Number(sx(b.x0));
      const ry = Number(sy(b.y1));
      const rw = Math.abs(Number(sx(b.x1)) - rx);
      const rh = Math.abs(Number(sy(b.y0)) - ry);
      svgItems.push(`<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${bldgFill}" stroke="${bldgStroke}" stroke-width="1.5" stroke-dasharray="5 3" rx="2" />`);
      if (rw >= 36 && rh >= 18) {
        const cx = (rx + rw * 0.5).toFixed(1);
        const maxChars = Math.max(8, Math.floor((rw - 8) / 5.4));
        const rawName = String(b.name || b.label || "Building");
        const words = rawName.trim().split(/\s+/);
        const splitTwoLines = () => {
          if (words.length < 2) return null;
          let bestIdx = 1, bestMax = Infinity;
          for (let i = 1; i < words.length; i++) {
            const l1 = words.slice(0, i).join(" ");
            const l2 = words.slice(i).join(" ");
            const m = Math.max(l1.length, l2.length);
            if (m < bestMax) { bestMax = m; bestIdx = i; }
          }
          return [words.slice(0, bestIdx).join(" "), words.slice(bestIdx).join(" ")];
        };
        const twoLines = (rawName.length > maxChars && rh >= 52) ? splitTwoLines() : null;
        if (twoLines && Math.max(twoLines[0].length, twoLines[1].length) <= maxChars + 2) {
          const cy = ry + rh * 0.5;
          svgItems.push(`<text x="${cx}" y="${(cy - 10).toFixed(1)}" fill="${textHex}" font-size="11.5" font-weight="600" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(twoLines[0])}</text>`);
          svgItems.push(`<text x="${cx}" y="${(cy + 3).toFixed(1)}" fill="${textHex}" font-size="11.5" font-weight="600" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(twoLines[1])}</text>`);
          if (b.dims) {
            svgItems.push(`<text x="${cx}" y="${(cy + 17).toFixed(1)}" fill="${mutedHex}" font-size="11" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(b.dims)}</text>`);
          }
        } else {
          const cleanName = rawName.length > maxChars ? `${rawName.slice(0, Math.max(4, maxChars - 1))}…` : rawName;
          if (rh >= 36 && b.dims) {
            const cy = ry + rh * 0.5;
            svgItems.push(`<text x="${cx}" y="${(cy - 2).toFixed(1)}" fill="${textHex}" font-size="12" font-weight="600" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(cleanName)}</text>`);
            svgItems.push(`<text x="${cx}" y="${(cy + 13).toFixed(1)}" fill="${mutedHex}" font-size="11" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(b.dims)}</text>`);
          } else {
            svgItems.push(`<text x="${cx}" y="${(ry + rh * 0.5 + 4).toFixed(1)}" fill="${textHex}" font-size="11.5" font-weight="600" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(cleanName)}</text>`);
          }
        }
      }
    });
  }

  const placedPtLabels = [];
  const haloStyle = `paint-order:stroke; stroke:${bgHex}; stroke-width:3.5px; stroke-linejoin:round;`;
  els.forEach((el) => {
    const pts = Array.isArray(el.pts) ? el.pts : [];
    if (pts.length < 2) return;
    const info = _discLayerInfo(el.discipline);
    let totalLen = 0;
    const poly = pts.map((p, idx) => {
      const x = Number(p[0]) || 0;
      const y = Number(p[1]) || 0;
      if (idx > 0) totalLen += Math.hypot(x - (Number(pts[idx - 1][0]) || 0), y - (Number(pts[idx - 1][1]) || 0));
      return `${sx(x)},${sy(y)}`;
    }).join(" ");
    svgItems.push(`<polyline points="${poly}" fill="none" stroke="${info.hex}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`);
    const x0px = Number(sx(Number(pts[0][0]) || 0));
    const y0px = Number(sy(Number(pts[0][1]) || 0));
    const x1px = Number(sx(Number(pts[pts.length - 1][0]) || 0));
    const y1px = Number(sy(Number(pts[pts.length - 1][1]) || 0));
    const mxNum = (x0px + x1px) * 0.5;
    const myNum = (y0px + y1px) * 0.5;
    const isVert = Math.abs(y1px - y0px) > Math.abs(x1px - x0px) * 1.3;
    const dimTxt = _ecFmtFtIn(totalLen);
    const dimW = Math.max(38, dimTxt.length * 6.8);
    const dxPos = isVert ? (mxNum < W * 0.5 ? mxNum - 9 : mxNum + 9) : mxNum;
    const dyPos = isVert ? myNum + 4 : myNum - 7;
    const dAnchor = isVert ? (mxNum < W * 0.5 ? "end" : "start") : "middle";
    const bx0 = dAnchor === "end" ? dxPos - dimW : (dAnchor === "start" ? dxPos : dxPos - dimW * 0.5);
    placedPtLabels.push({ x0: bx0, x1: bx0 + dimW, y: dyPos });
    svgItems.push(`<text x="${dxPos.toFixed(1)}" y="${dyPos.toFixed(1)}" fill="${textHex}" font-size="12" font-weight="600" text-anchor="${dAnchor}" style="${haloStyle}" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(dimTxt)}</text>`);
  });

  els.forEach((el, ptIdx) => {
    const pts = Array.isArray(el.pts) ? el.pts : [];
    if (pts.length !== 1) return;
    const cxNum = Number(sx(Number(pts[0][0]) || 0));
    const cyNum = Number(sy(Number(pts[0][1]) || 0));
    placedPtLabels.push({ dotIdx: ptIdx, x0: cxNum - 7, x1: cxNum + 7, y: cyNum + 4 });
  });

  els.forEach((el, ptIdx) => {
    const pts = Array.isArray(el.pts) ? el.pts : [];
    if (pts.length !== 1) return;
    const info = _discLayerInfo(el.discipline);
    const cx = sx(Number(pts[0][0]) || 0);
    const cy = sy(Number(pts[0][1]) || 0);
    const cxNum = Number(cx);
    const cyNum = Number(cy);
    const rawLbl = String(el.name || el.toolId || "").trim();
    const shortLbl = rawLbl.length > 30 ? rawLbl.slice(0, 29).trimEnd() + "…" : rawLbl;
    const flipLeft = cxNum > W * 0.54;
    const anchor = flipLeft ? "end" : "start";
    const tx = flipLeft ? cxNum - 9 : cxNum + 9;
    const estW = Math.max(48, shortLbl.length * 6.5);
    const x0 = flipLeft ? tx - estW : tx;
    const x1 = flipLeft ? tx : tx + estW;
    const candidates = [0, -16, 16, -32, 32, -48, 48, -64, 64];
    let chosenY = cyNum + 4;
    for (let ci = 0; ci < candidates.length; ci++) {
      const candY = Math.max(26, Math.min(H - 52, cyNum + 4 + candidates[ci]));
      const hit = placedPtLabels.some((p) => p.dotIdx !== ptIdx && !(x1 < p.x0 - 6 || x0 > p.x1 + 6) && Math.abs(candY - p.y) < 14);
      if (!hit) { chosenY = candY; break; }
    }
    placedPtLabels.push({ x0, x1, y: chosenY });
    svgItems.push(`<circle cx="${cx}" cy="${cy}" r="5.5" fill="${info.hex}" stroke="${pointStroke}" stroke-width="1.4" />`);
    if (Math.abs(chosenY - (cyNum + 4)) >= 12) {
      svgItems.push(`<line x1="${cx}" y1="${cy}" x2="${(flipLeft ? tx + 2 : tx - 2).toFixed(1)}" y2="${(chosenY - 3).toFixed(1)}" stroke="${mutedHex}" stroke-width="0.9" stroke-dasharray="2 2" />`);
    }
    svgItems.push(`<text x="${tx.toFixed(1)}" y="${chosenY.toFixed(1)}" fill="${textHex}" font-size="12" text-anchor="${anchor}" style="${haloStyle}" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(shortLbl)}</text>`);
  });

  const barFt = spanX > 120 ? 50 : spanX > 40 ? 20 : 10;
  const clampedBarPx = Math.min(180, Math.max(28, Number((barFt * scale).toFixed(1))));
  const scaleRightX = W - 22;

  const prof = _ecPropProfile();
  const isSimpleSvg = typeof getUxMode === "function" && getUxMode() === "simple";
  const rawDatum = String(prof.datumLabel || "Datum 0'-0\"");
  const svgDatumLabel = (isSimpleSvg && /^FIN\.\s*GR\.\s*EL\./i.test(rawDatum)) ? "Ground level 0'-0\"" : rawDatum;
  const planTitle = `${prof.code || "PARCEL"} 2D True-Scale Plan — ${sc.id === "as-built" && isSimpleSvg ? "Existing property" : (sc.name || sc.id)} (${els.length} ${els.length === 1 ? "item" : "items"})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="background:${bgHex}; border-radius:6px; display:block;">
  <rect x="0" y="0" width="${W}" height="${H}" fill="${bgHex}" rx="6" />
  <rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="none" stroke="${borderHex}" stroke-width="1" />
  ${svgItems.join("\n  ")}
  <g transform="translate(${W - 42}, 36)">
    <circle cx="0" cy="0" r="15" fill="${compassBg}" stroke="${bldgStroke}" stroke-width="1.1" />
    <polygon points="0,-11 4.5,4 0,1.5 -4.5,4" fill="#dc2626" />
    <text x="0" y="12" fill="${textHex}" font-size="11" font-weight="600" text-anchor="middle" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">N</text>
  </g>
  <rect x="8" y="${H - 42}" width="${W - 16}" height="34" fill="${titleBarBg}" stroke="${borderHex}" stroke-width="1" />
  <text x="18" y="${H - 21}" fill="${textHex}" font-size="12" font-weight="600" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">${_ecEsc(planTitle)}</text>
  <text x="${scaleRightX}" y="${H - 27}" fill="${mutedHex}" font-size="11.5" text-anchor="end" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif">Scale: ${barFt}'-0" · ${_ecEsc(svgDatumLabel)}</text>
  <line x1="${(scaleRightX - clampedBarPx).toFixed(1)}" y1="${H - 17}" x2="${scaleRightX}" y2="${H - 17}" stroke="${scaleStroke}" stroke-width="2.5" />
</svg>`;
}

function computeSnowLoadAndSpan(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const pg = Math.max(10, Number(o.groundSnowPsf ?? 70) || 70);
  const rise = Math.max(0, Number(o.slopeRise ?? 4) || 0);
  const ct = Math.max(0.8, Math.min(1.3, Number(o.thermalFactor ?? 1.0) || 1.0));
  const memberSize = String(o.memberSize || "2x8");
  const spacingIn = Math.max(12, Math.min(24, Number(o.spacingIn ?? 16) || 16));
  const spanFt = Math.max(4, Number(o.spanFt ?? 14) || 14);

  const pitchDeg = Math.atan(rise / 12) * (180 / Math.PI);
  const cs = pitchDeg <= 15 ? 1.0 : Math.max(0.55, +(1.0 - ((pitchDeg - 15) / 55)).toFixed(3));
  const pf = 0.7 * 1.0 * ct * 1.0 * pg;
  const roofSnowPsf = Math.round(pf * cs * 10) / 10;
  const deadPsf = 15;
  const totalPsf = Math.round((roofSnowPsf + deadPsf) * 10) / 10;

  const base16At64Psf = { "2x6": 11.4, "2x8": 15.1, "2x10": 19.3, "2x12": 23.4 }[memberSize] || 15.1;
  const loadRatio = Math.sqrt(64 / Math.max(20, totalPsf));
  const spacingRatio = Math.pow(16 / spacingIn, 0.33);
  const allowableSpanFt = Math.round(base16At64Psf * loadRatio * spacingRatio * 100) / 100;
  const utilizationPct = Math.round((spanFt / Math.max(1, allowableSpanFt)) * 100);
  const status = utilizationPct > 100 ? "UNDERSIZED" : utilizationPct > 88 ? "TIGHT" : "PASS";

  return {
    groundSnowPsf: pg,
    pitchDeg: Math.round(pitchDeg * 10) / 10,
    slopeFactorCs: cs,
    roofSnowPsf,
    totalPsf,
    memberSize,
    spacingIn,
    spanFt,
    allowableSpanFt,
    utilizationPct,
    status
  };
}

function computeConcreteFootingCalc(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const mode = String(o.mode || "pier");
  const count = Math.max(1, Number(o.count ?? 12) || 1);
  const diameterIn = Math.max(6, Number(o.diameterIn ?? 16) || 16);
  const depthIn = Math.max(6, Number(o.depthIn ?? 48) || 48);
  const lengthFt = Math.max(1, Number(o.lengthFt ?? 24) || 24);
  const widthFt = Math.max(1, Number(o.widthFt ?? 16) || 16);
  const thickIn = Math.max(2, Number(o.thickIn ?? 4) || 4);
  const wastePct = Math.max(0, Math.min(30, Number(o.wastePct ?? 10) || 0));

  let rawCf = 0;
  if (mode === "pier") {
    const rFt = (diameterIn / 12) * 0.5;
    rawCf = count * Math.PI * rFt * rFt * (depthIn / 12);
  } else if (mode === "trench") {
    rawCf = lengthFt * (diameterIn / 12) * (depthIn / 12);
  } else {
    rawCf = lengthFt * widthFt * (thickIn / 12);
  }

  const cubicFeet = Math.round(rawCf * (1 + wastePct / 100) * 10) / 10;
  const cubicYards = Math.round((cubicFeet / 27) * 100) / 100;
  const bags80lb = Math.ceil(cubicFeet / 0.6);
  const shortLoadFee = cubicYards > 0 && cubicYards < 4 ? 150 : 0;
  const estReadyMixUsd = Math.round(cubicYards * 175 + shortLoadFee);
  const frostCompliant = mode === "slab" ? true : depthIn >= 42;

  return {
    mode,
    depthIn,
    cubicFeet,
    cubicYards,
    bags80lb,
    estReadyMixUsd,
    frostCompliant
  };
}

function computePropaneAndWellCalc(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const tankGal = Math.max(100, Number(o.tankGal ?? 1000) || 1000);
  const usablePct = Math.max(50, Math.min(90, Number(o.usablePct ?? 80) || 80));
  const btuPerHr = Math.max(10000, Number(o.btuPerHr ?? 80000) || 80000);
  const dutyPct = Math.max(5, Math.min(100, Number(o.dutyPct ?? 35) || 35));

  const usableGal = Math.round(tankGal * (usablePct / 100) * 10) / 10;
  const galPerDay = Math.round((btuPerHr / 91500) * 24 * (dutyPct / 100) * 100) / 100;
  const autonomyDays = galPerDay > 0 ? Math.round((usableGal / galPerDay) * 10) / 10 : 0;
  const refillTriggerDays = Math.round(autonomyDays * 0.7 * 10) / 10;

  const staticWaterFt = Math.max(10, Number(o.staticWaterFt ?? 104) || 104);
  const drawdownFt = Math.max(0, Number(o.drawdownFt ?? 15) || 0);
  const pressurePsi = Math.max(20, Number(o.pressurePsi ?? 50) || 50);
  const frictionFt = Math.max(0, Number(o.frictionFt ?? 12) || 0);
  const gpm = Math.max(3, Number(o.gpm ?? 12) || 12);

  const tdhFt = Math.round(staticWaterFt + drawdownFt + pressurePsi * 2.31 + frictionFt);
  const hydroHp = (tdhFt * gpm) / (3960 * 0.55);
  const recommendedHp = hydroHp <= 0.5 ? "0.5 HP" : hydroHp <= 0.75 ? "0.75 HP" : hydroHp <= 1.0 ? "1.0 HP" : hydroHp <= 1.5 ? "1.5 HP" : "2.0+ HP";

  return {
    usableGal,
    galPerDay,
    autonomyDays,
    refillTriggerDays,
    tdhFt,
    hydroHp: Math.round(hydroHp * 100) / 100,
    recommendedHp
  };
}

function _parseWpPrereqs(str) {
  const s = String(str || "").trim();
  if (!s || /^none$/i.test(s)) return [];
  return s.split(/[,\s;]+/).map((x) => x.trim()).filter((x) => /^WP-\d+-\d+$/i.test(x));
}

function computeWbsGanttSchedule(planData, wbsStateInput, opts) {
  const plan = _getWbsPlanSafe(planData);
  const st = _getWbsStateSafe(wbsStateInput);
  const o = opts && typeof opts === "object" ? opts : {};
  const includeDone = o.includeDone !== false;
  const startCalMonth = Math.max(1, Math.min(12, Number(o.startCalendarMonth || 4) || 4));
  const monthlyBudget = Math.max(1, Number(st.monthlyBudgetUsd || 2500) || 2500);
  const wps = Array.isArray(plan.work_packages) ? plan.work_packages : [];
  const byCode = new Map();
  wps.forEach((wp) => byCode.set(wp.project_code, wp));

  const endCache = new Map();
  const visiting = new Set();

  const resolveStartEnd = (code) => {
    if (endCache.has(code)) return endCache.get(code);
    const wp = byCode.get(code);
    if (!wp) return { startMonth: 0, endMonth: 0 };

    const ov = (st.workPackages && st.workPackages[code]) || {};
    const status = ov.status || (wp.commitment_status === "Completed" ? "Done" : "Not Started");
    const prereqs = _parseWpPrereqs(wp.upstream_prerequisites);
    let earliestStart = 0;

    if (!visiting.has(code)) {
      visiting.add(code);
      prereqs.forEach((pCode) => {
        if (byCode.has(pCode)) {
          const pr = resolveStartEnd(pCode);
          if (pr.endMonth > earliestStart) earliestStart = pr.endMonth;
        }
      });
      visiting.delete(code);
    }

    const optsArr = Array.isArray(wp.options) ? wp.options : [];
    const activeOpt = optsArr.find((x) => x.opt_id === (ov.selectedOptId || wp.reference_option_id)) || optsArr[0];
    const estMid = Number(activeOpt ? activeOpt.total_mid : wp.ref_midpoint || 0) || 0;
    const isFrostFree = /frost/i.test(String(wp.season_window || ""));

    if (isFrostFree && status !== "Done" && status !== "Deferred") {
      // Respect local frost-free construction window (default Apr..Oct)
      const prof = _ecPropProfile();
      const ffStart = Math.max(1, Math.min(12, Number(prof.frostFreeStartMonth || 4) || 4));
      const ffEnd = Math.max(ffStart, Math.min(12, Number(prof.frostFreeEndMonth || 10) || 10));
      for (let guard = 0; guard < 12; guard++) {
        const calM = ((startCalMonth - 1 + earliestStart) % 12) + 1;
        if (calM >= ffStart && calM <= ffEnd) break;
        earliestStart += 1;
      }
    }

    const durationMonths = status === "Done" || status === "Deferred"
      ? 0
      : Math.max(1, Math.min(4, Math.ceil((estMid * 0.45) / monthlyBudget) || 1));
    const endMonth = earliestStart + durationMonths;
    const res = { startMonth: earliestStart, endMonth, durationMonths, status, estMid, prereqs, isFrostFree };
    endCache.set(code, res);
    return res;
  };

  const items = [];
  let maxEnd = 1;
  wps.forEach((wp) => {
    const r = resolveStartEnd(wp.project_code);
    if (!includeDone && r.status === "Done") return;
    if (r.endMonth > maxEnd) maxEnd = r.endMonth;
    items.push({
      code: wp.project_code,
      title: wp.project_title,
      tier: wp.phase_tier || "",
      season: r.isFrostFree ? "FROST_FREE" : "ANY_SEASON",
      status: r.status,
      prereqs: r.prereqs,
      startMonth: r.startMonth,
      endMonth: r.endMonth,
      durationMonths: r.durationMonths,
      estMid: r.estMid
    });
  });

  items.sort((a, b) => a.startMonth - b.startMonth || a.code.localeCompare(b.code));
  return { items, totalMonths: maxEnd, startCalendarMonth: startCalMonth };
}

function getContractorQuotesList() {
  const root = _ecRoot();
  if (!Array.isArray(root.__contractorQuotes)) {
    if (!(typeof isLocalPropertyCacheAllowed === "function" ? isLocalPropertyCacheAllowed() : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime()))) {
      root.__contractorQuotes = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(CONTRACTOR_QUOTES_STORAGE_KEY) || "[]");
        root.__contractorQuotes = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__contractorQuotes = [];
      }
    }
  }
  return root.__contractorQuotes;
}

function saveContractorQuotesList(list) {
  const root = _ecRoot();
  const clean = (Array.isArray(list) ? list : []).filter(
    (q) => q && String(q.id || "").trim() && String(q.wpCode || "").trim() && String(q.vendor || "").trim()
  );
  root.__contractorQuotes = clean;
  if (typeof isLocalPropertyCacheAllowed === "function" ? isLocalPropertyCacheAllowed() : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
    try {
      localStorage.setItem(CONTRACTOR_QUOTES_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof root.__persistContractorQuotes === "function") {
    root.__persistContractorQuotes(clean);
  }
  return clean;
}

function compareQuotesForTarget(quotesList, planData) {
  const quotes = Array.isArray(quotesList) ? quotesList : getContractorQuotesList();
  const plan = _getWbsPlanSafe(planData);
  const wbsByCode = new Map();
  (plan.work_packages || []).forEach((wp) => {
    const opts = Array.isArray(wp.options) ? wp.options : [];
    const mid = Number(opts[0] ? opts[0].total_mid : wp.ref_midpoint || 0) || 0;
    wbsByCode.set(wp.project_code, { title: wp.project_title, estMid: mid });
  });

  const bestByWp = new Map();
  quotes.forEach((q) => {
    if (String(q.status || "") === "Declined") return;
    const amt = Number(q.amountUsd || 0) || 0;
    if (!bestByWp.has(q.wpCode) || amt < bestByWp.get(q.wpCode).amt) {
      bestByWp.set(q.wpCode, { id: q.id, amt });
    }
  });

  return quotes.map((q) => {
    const amt = Math.round(Number(q.amountUsd || 0) || 0);
    const ref = wbsByCode.get(q.wpCode) || { title: q.wpCode, estMid: 0 };
    const estMid = Math.round(ref.estMid);
    const deltaUsd = estMid > 0 ? amt - estMid : 0;
    const deltaPct = estMid > 0 ? Math.round(((amt - estMid) / estMid) * 100) : 0;
    const best = bestByWp.get(q.wpCode);
    return {
      ...q,
      amountUsd: amt,
      wpTitle: ref.title,
      estMid,
      deltaUsd,
      deltaPct,
      isLowestForWp: Boolean(best && best.id === q.id && String(q.status || "") !== "Declined")
    };
  });
}

let _engHostContainer = null;
let _engHostSection = null;

function renderEngCadSection(section, targetBody) {
  if (!targetBody) return false;
  _engHostContainer = targetBody;
  _engHostSection = section || "cad";
  const sc = _getActiveScenarioSafe();
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  if (_engHostSection === "calc") {
    applyPropertyClimateToCalculators(_ecPropProfile());
    _renderEngCalcTab(targetBody);
  } else if (_engHostSection === "gantt") {
    _renderEngGanttTab(targetBody, isSimple);
  } else if (_engHostSection === "bids") {
    _renderEngBidsTab(targetBody, isSimple);
  } else {
    _renderEngCadTab(targetBody, sc, isSimple);
  }
  return true;
}

function openEngCadModal(tab) {
  const nextTab = tab || _engActiveTab || "cad";
  _engActiveTab = nextTab;
  applyPropertyClimateToCalculators(_ecPropProfile());
  if (typeof setActiveWorkspace === "function") {
    if (nextTab === "calc" && typeof setUtilitiesTab === "function") {
      setUtilitiesTab("calculators");
      setActiveWorkspace("utilities");
      return;
    }
    if (typeof setWbsPortfolioTab === "function") {
      if (nextTab === "gantt") {
        setWbsPortfolioTab("schedule");
      } else if (nextTab === "bids") {
        setWbsPortfolioTab("bids");
      } else {
        setWbsPortfolioTab("tools", "cad");
      }
      setActiveWorkspace("projects");
      return;
    }
  }
  const m = document.getElementById("engcad-modal");
  if (!m) return;
  m.style.display = "flex";
  renderEngCadModal();
}

function closeEngCadModal() {
  if (typeof isModalDocked === "function" && isModalDocked("engcad-modal")) {
    if (typeof setWbsPortfolioTab === "function") setWbsPortfolioTab("packages");
    return;
  }
  const m = document.getElementById("engcad-modal");
  if (m) m.style.display = "none";
}

function setEngCadTab(tab) {
  _engActiveTab = tab || "cad";
  renderEngCadModal();
}

function renderEngCadModal() {
  if (_engHostContainer && _engHostContainer.isConnected && _engHostSection) {
    renderEngCadSection(_engHostSection, _engHostContainer);
  }
  const body = document.getElementById("engcad-body");
  if (!body) return;

  const tabs = [
    ["cad", "engcad-tab-cad"],
    ["calc", "engcad-tab-calc"],
    ["gantt", "engcad-tab-gantt"],
    ["bids", "engcad-tab-bids"]
  ];
  tabs.forEach(([t, id]) => {
    const btn = document.getElementById(id);
    if (btn) btn.setAttribute("data-active", _engActiveTab === t ? "true" : "false");
  });

  const sc = _getActiveScenarioSafe();
  const isSimple = typeof getUxMode !== "function" || getUxMode() === "simple";
  const elCount = (sc.elements || []).length;
  const badge = document.getElementById("engcad-badge");
  if (badge) {
    badge.className = "equip-badge ACTIVE";
    badge.textContent = isSimple
      ? `${sc.name || sc.id} · ${elCount} ${elCount === 1 ? "added item" : "added items"}`
      : `${sc.id} · ${elCount} CAD elements`;
  }

  if (_engActiveTab === "cad") {
    _renderEngCadTab(body, sc, isSimple);
  } else if (_engActiveTab === "calc") {
    _renderEngCalcTab(body);
  } else if (_engActiveTab === "gantt") {
    _renderEngGanttTab(body, isSimple);
  } else {
    _renderEngBidsTab(body, isSimple);
  }
}

function _renderEngCadTab(body, sc, isSimple) {
  const svg = buildScenarioSvgPlan(sc, _engCadState);
  const subDesc = isSimple
    ? "True-scale 2D architectural sheet in feet and inches. Export CAD or 3D model files to share with architects, engineers, and contractors."
    : "Exports decimal-feet linework by NCS CAD layer (C-PROP, C-TOPO, C-BLDG, C-UTIL, A-WALL, E-ELEC, P-PLUM, M-HVAC) plus 3D glTF (.glb) and Wavefront (.obj) meshes.";
  const icoDlCad = `<svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const cad3dGuideHtml = typeof renderCad3dExportGuideCardHtml === "function" ? renderCad3dExportGuideCardHtml() : "";
  body.innerHTML = `
    <div class="pc-stack">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">2D drawing sheet</h2>
          <p class="pc-set-desc">${subDesc}</p>
        </div>
        <div class="pc-group-actions">
          <button type="button" class="btn-secondary" onclick="exportActiveScenarioDxf()" data-tip="Download active option DXF">${icoDlCad}<span>Option DXF</span></button>
          <button type="button" class="btn-secondary" onclick="exportActiveScenarioSvg()" data-tip="Download vector SVG">${icoDlCad}<span>SVG</span></button>
        </div>
      </div>
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <label style="display:inline-flex; align-items:center; gap:8px; font-size:var(--pc-fs-sm); cursor:pointer;">
            <input type="checkbox" ${_engCadState.includeRefBuildings ? "checked" : ""} onchange="onEngCadRefToggle(this.checked)" />
            <span>Include existing building outlines when plan has no added items</span>
          </label>
          <span class="equip-meta">${_ecEsc(isSimple && sc.id === "as-built" ? "Existing property (Read-only)" : (sc.name || sc.id))}</span>
        </div>
        <div style="height:430px; padding:12px; background:var(--surface-subtle);">
          ${svg}
        </div>
      </div>
      ${cad3dGuideHtml}
    </div>
  `;
}

function _renderEngCalcTab(body) {
  const snow = computeSnowLoadAndSpan(_engCalcInputs);
  const conc = computeConcreteFootingCalc({
    mode: _engCalcInputs.concreteMode,
    count: _engCalcInputs.concreteCount,
    diameterIn: _engCalcInputs.diameterIn,
    depthIn: _engCalcInputs.depthIn,
    lengthFt: _engCalcInputs.lengthFt,
    widthFt: _engCalcInputs.widthFt,
    thickIn: _engCalcInputs.thickIn,
    wastePct: _engCalcInputs.wastePct
  });
  const util = computePropaneAndWellCalc(_engCalcInputs);

  const snowTone = snow.status === "PASS" ? "ready" : (snow.status === "TIGHT" ? "waiting" : "danger");
  const snowText = snow.status === "PASS"
    ? `Pass (${snow.utilizationPct}%)`
    : (snow.status === "TIGHT" ? `Near limit (${snow.utilizationPct}%)` : `Over span (${snow.utilizationPct}%)`);
  const reqFrostIn = Number(_ecPropProfile().climateFrostIn || 36);
  const isSlab = conc.mode === "slab";
  const concTone = isSlab ? "neutral" : (conc.depthIn >= reqFrostIn ? "ready" : "danger");
  const concText = isSlab
    ? "Slab estimate"
    : (conc.depthIn >= reqFrostIn ? `${reqFrostIn}"+ frost depth` : `Below ${reqFrostIn}" frost depth`);
  const plowCardHtml = typeof renderDrivewayPlowMarkerCardHtml === "function" ? renderDrivewayPlowMarkerCardHtml() : "";

  body.innerHTML = `
    <div class="pc-stack">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Site calculators</h2>
          <p class="pc-set-desc">Deterministic structural, concrete, propane, well pump, and winter driveway stake estimates using your property climate settings.</p>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:16px; align-items:start;">
        <div class="pc-set-card">
          <div class="pc-card-head">
            <h3 class="pc-card-title">Snow load and roof span</h3>
            <span class="pc-state" data-tone="${snowTone}">${_ecEsc(snowText)}</span>
          </div>
          <div style="padding:14px 16px; display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <label class="pc-field">Ground snow (psf)<input type="number" class="build-input" value="${_engCalcInputs.groundSnowPsf}" onchange="onEngCalcField('groundSnowPsf', this.value)" /></label>
            <label class="pc-field">Roof pitch (rise per 12)<input type="number" class="build-input" value="${_engCalcInputs.slopeRise}" onchange="onEngCalcField('slopeRise', this.value)" /></label>
            <label class="pc-field">Lumber size<select class="build-select" onchange="onEngCalcField('memberSize', this.value, true)">
              ${["2x6", "2x8", "2x10", "2x12"].map((m) => `<option value="${m}" ${_engCalcInputs.memberSize === m ? "selected" : ""}>${m} SPF #2</option>`).join("")}
            </select></label>
            <label class="pc-field">Joist spacing (in)<select class="build-select" onchange="onEngCalcField('spacingIn', this.value)">
              ${[12, 16, 24].map((sp) => `<option value="${sp}" ${_engCalcInputs.spacingIn === sp ? "selected" : ""}>${sp}" spacing</option>`).join("")}
            </select></label>
            <label class="pc-field" style="grid-column:span 2;">Clear span (ft)<input type="number" step="0.5" class="build-input" value="${_engCalcInputs.spanFt}" onchange="onEngCalcField('spanFt', this.value)" /></label>
          </div>
          <div style="padding:12px 16px; border-top:1px solid var(--border-subtle); background:var(--surface-subtle);">
            <dl class="pc-facts">
              <div><dt>Roof snow load</dt><dd>${snow.roofSnowPsf} psf (${snow.totalPsf} psf total)</dd></div>
              <div><dt>Max allowable span</dt><dd><strong>${_ecEsc(_ecFmtFtIn(snow.allowableSpanFt))}</strong></dd></div>
            </dl>
          </div>
        </div>

        <div class="pc-set-card">
          <div class="pc-card-head">
            <h3 class="pc-card-title">Footings and concrete</h3>
            <span class="pc-state" data-tone="${concTone}">${_ecEsc(concText)}</span>
          </div>
          <div style="padding:14px 16px; display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <label class="pc-field" style="grid-column:span 2;">Pour type<select class="build-select" onchange="onEngCalcField('concreteMode', this.value, true)">
              <option value="pier" ${_engCalcInputs.concreteMode === "pier" ? "selected" : ""}>Post piers</option>
              <option value="trench" ${_engCalcInputs.concreteMode === "trench" ? "selected" : ""}>Strip footing</option>
              <option value="slab" ${_engCalcInputs.concreteMode === "slab" ? "selected" : ""}>Concrete slab</option>
            </select></label>
            <label class="pc-field">${_engCalcInputs.concreteMode === "pier" ? "Number of piers" : "Length (ft)"}<input type="number" class="build-input" value="${_engCalcInputs.concreteMode === "pier" ? _engCalcInputs.concreteCount : _engCalcInputs.lengthFt}" onchange="onEngCalcField(_engCalcInputs.concreteMode === 'pier' ? 'concreteCount' : 'lengthFt', this.value)" /></label>
            <label class="pc-field">${_engCalcInputs.concreteMode === "slab" ? "Width (ft)" : "Diameter or width (in)"}<input type="number" class="build-input" value="${_engCalcInputs.concreteMode === "slab" ? _engCalcInputs.widthFt : _engCalcInputs.diameterIn}" onchange="onEngCalcField(_engCalcInputs.concreteMode === 'slab' ? 'widthFt' : 'diameterIn', this.value)" /></label>
            <label class="pc-field">${_engCalcInputs.concreteMode === "slab" ? "Slab thickness (in)" : "Footing depth (in)"}<input type="number" class="build-input" value="${_engCalcInputs.concreteMode === "slab" ? _engCalcInputs.thickIn : _engCalcInputs.depthIn}" onchange="onEngCalcField(_engCalcInputs.concreteMode === 'slab' ? 'thickIn' : 'depthIn', this.value)" /></label>
            <label class="pc-field">Waste allowance (%)<input type="number" class="build-input" value="${_engCalcInputs.wastePct}" onchange="onEngCalcField('wastePct', this.value)" /></label>
          </div>
          <div style="padding:12px 16px; border-top:1px solid var(--border-subtle); background:var(--surface-subtle);">
            <dl class="pc-facts">
              <div><dt>Ready-mix volume</dt><dd><strong>${conc.cubicYards} cu yd</strong> (~\$${conc.estReadyMixUsd})</dd></div>
              <div><dt>80-lb bags</dt><dd>${conc.bags80lb} bags (${conc.cubicFeet} cu ft)</dd></div>
            </dl>
          </div>
        </div>

        <div class="pc-set-card">
          <div class="pc-card-head">
            <h3 class="pc-card-title">Propane and well pump</h3>
            <span class="pc-state" data-tone="ready">${_ecEsc(util.recommendedHp)} pump</span>
          </div>
          <div style="padding:14px 16px; display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <label class="pc-field">Propane tank total (gal)<input type="number" class="build-input" value="${_engCalcInputs.tankGal}" onchange="onEngCalcField('tankGal', this.value)" /></label>
            <label class="pc-field">Heater rating (BTU/hr)<input type="number" step="5000" class="build-input" value="${_engCalcInputs.btuPerHr}" onchange="onEngCalcField('btuPerHr', this.value)" /></label>
            <label class="pc-field">Average run time (%)<input type="number" class="build-input" value="${_engCalcInputs.dutyPct}" onchange="onEngCalcField('dutyPct', this.value)" /></label>
            <label class="pc-field">Well static water (ft)<input type="number" class="build-input" value="${_engCalcInputs.staticWaterFt}" onchange="onEngCalcField('staticWaterFt', this.value)" /></label>
            <label class="pc-field">Target pressure (PSI)<input type="number" class="build-input" value="${_engCalcInputs.pressurePsi}" onchange="onEngCalcField('pressurePsi', this.value)" /></label>
            <label class="pc-field">Flow rate (GPM)<input type="number" class="build-input" value="${_engCalcInputs.gpm}" onchange="onEngCalcField('gpm', this.value)" /></label>
          </div>
          <div style="padding:12px 16px; border-top:1px solid var(--border-subtle); background:var(--surface-subtle);">
            <dl class="pc-facts">
              <div><dt>Propane usage</dt><dd>${util.galPerDay} gal/day · Refill at ~${util.refillTriggerDays} days</dd></div>
              <div><dt>Total dynamic head</dt><dd><strong>${util.tdhFt} ft</strong> (${_ecEsc(util.recommendedHp)})</dd></div>
            </dl>
          </div>
        </div>
      </div>
      ${plowCardHtml}
    </div>
  `;
}

function _renderEngGanttTab(body, isSimple) {
  const sched = computeWbsGanttSchedule(null, null, _engGanttOpts);
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const cols = Math.max(6, Math.min(24, sched.totalMonths));

  const headerMonths = Array.from({ length: cols }, (_, i) => {
    const mName = monthNames[(sched.startCalendarMonth - 1 + i) % 12];
    return `<div style="flex:1; min-width:34px; text-align:center; font-size:12px; font-weight:600; color:var(--muted-foreground); border-left:1px solid var(--border-subtle); padding:4px 0;">M${i + 1}<br/><span style="font-weight:400;">${mName}</span></div>`;
  }).join("");

  const bars = sched.items.slice(0, 61).map((it) => {
    const leftPct = Math.min(96, (it.startMonth / cols) * 100);
    const widthPct = Math.max(3.5, Math.min(100 - leftPct, (Math.max(1, it.durationMonths || 1) / cols) * 100));
    const barCol = it.status === "Done" ? "var(--accent-green)" : (it.season === "FROST_FREE" ? "var(--accent-amber)" : "var(--primary)");
    const startM = it.startMonth + 1;
    const endM = Math.max(startM, it.endMonth);
    const spanTxt = endM > startM ? `M${startM}–M${endM}` : `M${startM}`;
    return `
      <div style="display:flex; align-items:center; gap:12px; padding:8px 14px; border-bottom:1px solid var(--border-subtle); font-size:var(--pc-fs-sm);">
        <div style="width:248px; flex-shrink:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${_ecEsc(it.title)}">
          ${!isSimple ? `<span class="gap-chip" style="margin-right:6px;">${_ecEsc(it.code)}</span>` : ""}
          <span style="font-weight:500; color:var(--foreground);">${_ecEsc(it.title)}</span>
        </div>
        <div style="flex:1; height:14px; background:var(--surface-subtle); border-radius:999px; position:relative; overflow:hidden;">
          <div style="position:absolute; top:2px; bottom:2px; left:${leftPct.toFixed(1)}%; width:${widthPct.toFixed(1)}%; background:${barCol}; border-radius:999px;"></div>
        </div>
        <div class="equip-meta" style="width:142px; flex-shrink:0; text-align:right; font-variant-numeric:tabular-nums;">
          ${spanTxt} · <strong style="color:var(--foreground); font-weight:600;">\$${Math.round(it.estMid).toLocaleString()}</strong>
        </div>
      </div>
    `;
  }).join("");

  const icoGanttDl = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const icoGanttDoc = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`;
  body.innerHTML = `
    <div class="pc-stack">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Project schedule <span class="pc-sheet-count">${sched.items.length}</span></h2>
          <p class="pc-set-desc">${sched.totalMonths}-month timeline ordered by prerequisites and seasonal weather windows. Export .ics to open milestones in Google, Apple, or Outlook Calendar.</p>
        </div>
        <div class="pc-group-actions">
          <select class="build-select" aria-label="Schedule start month" style="width:auto; min-width:176px;" onchange="onEngGanttStartMonth(this.value)">
            ${monthNames.map((mn, i) => `<option value="${i + 1}" ${_engGanttOpts.startCalendarMonth === i + 1 ? "selected" : ""}>Start month: ${mn}</option>`).join("")}
          </select>
          <button type="button" class="btn-secondary" onclick="if(typeof exportPropertyCalendarIcsUI==='function') exportPropertyCalendarIcsUI()">Export calendar (.ics)</button>
          <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportWbsGanttCsv()" data-tip="Export schedule CSV" aria-label="Export schedule CSV">${icoGanttDl}</button>
          <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportWbsGanttMd()" data-tip="Export schedule summary" aria-label="Export schedule summary">${icoGanttDoc}</button>
        </div>
      </div>
      <div class="pc-sheet" style="overflow:auto;">
        <div class="pc-sheet-hdr">
          <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap; font-size:var(--pc-fs-xs); color:var(--muted-foreground);">
            <span class="pc-state" data-tone="active">Year-round work</span>
            <span class="pc-state" data-tone="waiting">Warm-weather only</span>
            <span class="pc-state" data-tone="ready">Completed</span>
          </div>
        </div>
        <div style="min-width:680px;">
          <div style="display:flex; align-items:center; gap:12px; padding:6px 14px; background:var(--surface-subtle); border-bottom:1px solid var(--border-subtle);">
            <div style="width:248px; flex-shrink:0; font-size:12px; font-weight:600; color:var(--muted-foreground);">Project</div>
            <div style="flex:1; display:flex;">${headerMonths}</div>
            <div style="width:142px; flex-shrink:0; text-align:right; font-size:12px; font-weight:600; color:var(--muted-foreground);">Months · Estimate</div>
          </div>
          <div>${bars || `<div class="pc-sheet-empty">No scheduled projects yet.</div>`}</div>
        </div>
      </div>
    </div>
  `;
}

function _renderEngBidsTab(body, isSimple) {
  const plan = _getWbsPlanSafe();
  const wps = Array.isArray(plan.work_packages) ? plan.work_packages : [];
  const titleByCode = new Map(wps.map((w) => [w.project_code, w.project_title]));
  const rawQuotes = getContractorQuotesList();
  const compared = compareQuotesForTarget(rawQuotes, plan);
  const filtered = _engQuoteFilter === "ALL" ? compared : compared.filter((q) => q.status === _engQuoteFilter);

  const wpOpts = wps.slice(0, 61).map((w) => {
    const rawT = String(w.project_title || "");
    const label = isSimple
      ? (rawT.length > 34 ? `${rawT.slice(0, 33).trimEnd()}…` : rawT)
      : `${w.project_code} — ${rawT.length > 26 ? `${rawT.slice(0, 25).trimEnd()}…` : rawT}`;
    return `<option value="${_ecEsc(w.project_code)}">${_ecEsc(label)}</option>`;
  }).join("");

  const rowsHtml = filtered.length === 0
    ? `<div class="pc-sheet-empty">${compared.length > 0 ? `No saved quotes match this status filter. <button type="button" class="pc-link-btn" onclick="onEngQuoteFilterChange('ALL')">Show all ${compared.length} quotes</button>` : "No contractor quotes saved yet. Add a quote on the left to compare it against your project estimate."}</div>`
    : filtered.map((q) => {
        const sign = q.deltaUsd > 0 ? "+" : "";
        const projTitle = titleByCode.get(q.wpCode) || q.wpCode;
        const deltaTone = q.deltaUsd <= 0 ? "ready" : "waiting";
        const deltaLabel = q.estMid > 0
          ? `${sign}\$${q.deltaUsd.toLocaleString()} (${sign}${q.deltaPct}%) vs estimate`
          : "No baseline estimate";
        return `
          <div class="pc-item-row">
            <div class="pc-item-main">
              <div class="pc-item-title-row">
                <strong class="pc-item-title">${_ecEsc(q.vendor)}</strong>
                ${!isSimple ? `<span class="gap-chip">${_ecEsc(q.wpCode)}</span>` : ""}
                <span class="pc-status-tag">${_ecEsc(projTitle)}</span>
                ${q.isLowestForWp ? `<span class="pc-state" data-tone="ready">Lowest bid</span>` : ""}
              </div>
              <div class="pc-item-meta">
                <span class="pc-state" data-tone="${q.estMid > 0 ? deltaTone : "neutral"}">${_ecEsc(deltaLabel)}</span>
                ${q.notes ? ` · ${_ecEsc(q.notes)}` : ""}
              </div>
            </div>
            <div class="pc-item-actions" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:0.95rem; font-weight:600; font-variant-numeric:tabular-nums;">\$${q.amountUsd.toLocaleString()}</strong>
              <select class="build-select" aria-label="Quote status for ${_ecEsc(q.vendor)}" style="width:126px;" onchange="updateContractorQuoteStatus('${_ecEsc(q.id)}', this.value)">
                ${["Received", "Shortlisted", "Awarded", "Declined"].map((s) => `<option value="${s}" ${q.status === s ? "selected" : ""}>${s}</option>`).join("")}
              </select>
              <button type="button" class="btn-secondary" onclick="acceptContractorQuoteToBudget('${_ecEsc(q.id)}')">Accept to budget</button>
              <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteContractorQuote('${_ecEsc(q.id)}')" aria-label="Delete quote from ${_ecEsc(q.vendor)}">Delete</button>
            </div>
          </div>
        `;
      }).join("");

  const icoBidsDl = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const isHostedInProjects = Boolean(_engHostContainer && _engHostContainer === body);
  const csvImportHtml = typeof renderGuidedCsvImportCardHtml === "function" ? renderGuidedCsvImportCardHtml("quotes") : "";
  body.innerHTML = `
    <div class="pc-stack">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Contractor bids <span class="pc-sheet-count">${compared.length}</span></h2>
          <p class="pc-set-desc">Compare contractor quotes against your project estimates and link awarded bids to your budget.</p>
        </div>
        <div class="pc-group-actions">
          <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="exportContractorQuotesCsv()" data-tip="Export quotes CSV" aria-label="Export quotes CSV">${icoBidsDl}</button>
          ${isHostedInProjects ? "" : `<button type="button" class="btn-secondary" onclick="exportContractorBidPacketHtml()">Print bid packet</button>`}
        </div>
      </div>
      <div style="display:grid; grid-template-columns:minmax(320px, 372px) minmax(0, 1fr); gap:16px; align-items:start;">
        <div class="pc-set-card">
          <div class="pc-card-head">
            <h3 class="pc-card-title">Add contractor quote</h3>
          </div>
          <div style="padding:14px 16px; display:flex; flex-direction:column; gap:10px;">
            <label class="pc-field">Project
              <select data-eng-role="qt-wp" aria-label="Project for quote" class="build-select">${wpOpts}</select>
            </label>
            <label class="pc-field">Contractor or company *
              <input data-eng-role="qt-vendor" aria-label="Contractor or vendor name" type="text" class="build-input" placeholder="e.g., Local electrical contractor" />
            </label>
            <div style="display:grid; grid-template-columns:1fr 132px; gap:10px;">
              <label class="pc-field">Quote amount ($)
                <input data-eng-role="qt-amount" aria-label="Quote amount in dollars" type="number" class="build-input" placeholder="0" />
              </label>
              <label class="pc-field">Status
                <select data-eng-role="qt-status" aria-label="Quote status" class="build-select">
                  <option value="Received">Received</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="Awarded">Awarded</option>
                  <option value="Declined">Declined</option>
                </select>
              </label>
            </div>
            <label class="pc-field">Notes
              <input data-eng-role="qt-notes" aria-label="Scope exclusions, warranty, or lead time" type="text" class="build-input" placeholder="Warranty, lead time, or exclusions" />
            </label>
          </div>
          <div class="pc-card-foot">
            <button type="button" class="btn-primary" onclick="submitContractorQuote()">Save quote</button>
          </div>
        </div>
        <div class="pc-sheet">
          <div class="pc-sheet-hdr">
            <span class="pc-sheet-title">Saved quotes <span class="pc-sheet-count">${filtered.length}</span></span>
            <select class="build-select" aria-label="Filter contractor quotes by status" style="width:154px;" onchange="onEngQuoteFilterChange(this.value)">
              <option value="ALL" ${_engQuoteFilter === "ALL" ? "selected" : ""}>All statuses</option>
              <option value="Received" ${_engQuoteFilter === "Received" ? "selected" : ""}>Received</option>
              <option value="Shortlisted" ${_engQuoteFilter === "Shortlisted" ? "selected" : ""}>Shortlisted</option>
              <option value="Awarded" ${_engQuoteFilter === "Awarded" ? "selected" : ""}>Awarded</option>
              <option value="Declined" ${_engQuoteFilter === "Declined" ? "selected" : ""}>Declined</option>
            </select>
          </div>
          ${rowsHtml}
        </div>
      </div>
      ${csvImportHtml}
    </div>
  `;
}

function onEngCadRefToggle(flag) {
  _engCadState.includeRefBuildings = !!flag;
  renderEngCadModal();
}

function exportActiveScenarioDxf() {
  const sc = _getActiveScenarioSafe();
  const dxf = buildScenarioDxf(sc, _engCadState);
  const slug = String(sc.id || "plan").replace(/[^a-zA-Z0-9_-]/g, "_");
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(`${_ecPropSlug()}_${slug}_Plan.dxf`, dxf, "application/dxf", "CAD");
  }
}

function exportActiveScenarioSvg() {
  const sc = _getActiveScenarioSafe();
  const svg = buildScenarioSvgPlan(sc, _engCadState);
  const slug = String(sc.id || "plan").replace(/[^a-zA-Z0-9_-]/g, "_");
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(`${_ecPropSlug()}_${slug}_Plan.svg`, svg, "image/svg+xml", "CAD");
  }
}

function onEngCalcField(key, val, isStr) {
  _engCalcInputs[key] = isStr ? String(val || "") : (Number(val) || 0);
  renderEngCadModal();
}

function onEngGanttStartMonth(val) {
  _engGanttOpts.startCalendarMonth = Number(val) || 4;
  renderEngCadModal();
}

function exportWbsGanttCsv() {
  const sched = computeWbsGanttSchedule(null, null, _engGanttOpts);
  const lines = [["WPCode", "Title", "Season", "Status", "StartMonth", "EndMonth", "DurationMonths", "EstMidUSD", "Prerequisites"].join(",")];
  sched.items.forEach((it) => {
    lines.push([
      _ecCsvCell(it.code),
      _ecCsvCell(it.title),
      _ecCsvCell(it.season),
      _ecCsvCell(it.status),
      it.startMonth + 1,
      Math.max(it.startMonth + 1, it.endMonth),
      it.durationMonths,
      Math.round(it.estMid),
      _ecCsvCell(it.prereqs.join("; "))
    ].join(","));
  });
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_ecPropSlug()}_Gantt_Schedule.csv`, lines.join("\n"), "BOM");
  }
}

function exportWbsGanttMd() {
  const sched = computeWbsGanttSchedule(null, null, _engGanttOpts);
  const prof = _ecPropProfile();
  const lines = [
    `# ${prof.code || "PARCEL"} WBS Topological Gantt Schedule (${sched.totalMonths} Months)`,
    ``,
    `| WP | Title | Window | Months | Mid Est | Dependencies |`,
    `| :--- | :--- | :--- | :--- | ---: | :--- |`
  ];
  sched.items.forEach((it) => {
    lines.push(`| ${it.code} | ${it.title} | ${it.season} | M${it.startMonth + 1}..M${Math.max(it.startMonth + 1, it.endMonth)} | $${Math.round(it.estMid).toLocaleString()} | ${it.prereqs.join(", ") || "NONE"} |`);
  });
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(`${_ecPropSlug()}_Gantt_Schedule.md`, lines.join("\n"), "text/markdown", "Sheets");
  }
}

function submitContractorQuote() {
  const body = (_engHostContainer && _engHostContainer.isConnected) ? _engHostContainer : document.getElementById("engcad-body");
  if (!body) return;
  const wpCode = String(body.querySelector("[data-eng-role='qt-wp']")?.value || "WP-01-01").trim();
  const vendor = String(body.querySelector("[data-eng-role='qt-vendor']")?.value || "").trim();
  const amountUsd = Number(body.querySelector("[data-eng-role='qt-amount']")?.value || 0) || 0;
  const status = String(body.querySelector("[data-eng-role='qt-status']")?.value || "Received");
  const notes = String(body.querySelector("[data-eng-role='qt-notes']")?.value || "").trim();
  if (!vendor || amountUsd <= 0) return;

  const rec = {
    id: `QT-${Date.now().toString(36).toUpperCase()}`,
    wpCode,
    vendor,
    amountUsd: Math.round(amountUsd),
    status,
    notes,
    date: new Date().toISOString().slice(0, 10)
  };
  saveContractorQuotesList([rec, ...getContractorQuotesList()]);
  renderEngCadModal();
}

function updateContractorQuoteStatus(id, status) {
  const next = getContractorQuotesList().map((q) => (q.id === id ? { ...q, status } : q));
  saveContractorQuotesList(next);
  renderEngCadModal();
}

function deleteContractorQuote(id) {
  saveContractorQuotesList(getContractorQuotesList().filter((q) => q.id !== id));
  renderEngCadModal();
}

function onEngQuoteFilterChange(val) {
  _engQuoteFilter = val || "ALL";
  renderEngCadModal();
}

function exportContractorQuotesCsv() {
  const compared = compareQuotesForTarget(getContractorQuotesList());
  const lines = [["QuoteId", "WPCode", "Vendor", "QuoteUSD", "WbsEstMidUSD", "DeltaUSD", "DeltaPct", "LowestBid", "Status", "Notes"].join(",")];
  compared.forEach((q) => {
    lines.push([
      _ecCsvCell(q.id),
      _ecCsvCell(q.wpCode),
      _ecCsvCell(q.vendor),
      q.amountUsd,
      q.estMid,
      q.deltaUsd,
      q.deltaPct,
      q.isLowestForWp ? "YES" : "NO",
      _ecCsvCell(q.status),
      _ecCsvCell(q.notes || "")
    ].join(","));
  });
  if (typeof triggerCsvDownload === "function") {
    triggerCsvDownload(`${_ecPropSlug()}_Contractor_Quotes.csv`, lines.join("\n"), "BOM");
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.renderEngCadSection = renderEngCadSection;
}
if (typeof window !== "undefined") {
  window.renderEngCadSection = renderEngCadSection;
  window.__pcEngCadApi = {
    applyPropertyClimateToCalculators,
    buildScenarioDxf,
    buildScenarioSvgPlan,
    computeSnowLoadAndSpan,
    computeConcreteFootingCalc,
    computePropaneAndWellCalc,
    computeWbsGanttSchedule,
    getContractorQuotesList,
    saveContractorQuotesList,
    compareQuotesForTarget,
    openEngCadModal,
    closeEngCadModal,
    setEngCadTab,
    renderEngCadModal,
    renderEngCadSection
  };
}
