// =========================================================================
// PARCELCRAFT v7.6.0 — FORM 1004 APPRAISAL ROI & DRIVEWAY PLOW MARKER ENGINE
// Implements:
//   ST-0011 (ER-0002): URAR Form 1004 Appraisal Intake, Baseline Valuation
//                      Decomposition & Per-Project / Per-Room ROI Engine
//   ST-0012 (ER-0003): Driveway Snow-Plow Marker Estimator & Deterministic
//                      Arc-Length Even-Spacing 3D/2D Placement Planner
// =========================================================================

(function () {
  "use strict";

  function _apRoot() {
    if (typeof window !== "undefined" && typeof globalThis !== "undefined" && window !== globalThis && typeof Proxy === "function") {
      return new Proxy(window, {
        get(target, prop) {
          return prop in target ? target[prop] : globalThis[prop];
        },
        set(target, prop, val) {
          target[prop] = val;
          globalThis[prop] = val;
          return true;
        }
      });
    }
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function _apEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  function _apMoney(v) {
    const n = Math.round(Number(v || 0));
    const abs = Math.abs(n).toLocaleString();
    return n < 0 ? `-$${abs}` : `$${abs}`;
  }

  function _apPct(v) {
    const n = Number(v || 0);
    if (!Number.isFinite(n)) return "0%";
    const sign = n > 0 ? "+" : "";
    return `${sign}${n.toFixed(1)}%`;
  }

  // =========================================================================
  // PART 1: ST-0011 (ER-0002) — URAR FORM 1004 APPRAISAL INTAKE & ROI ENGINE
  // =========================================================================
  const UAD_CONDITION_DESCRIPTIONS = {
    C1: "C1 — Brand new, never occupied",
    C2: "C2 — Like-new / completely renovated",
    C3: "C3 — Well maintained, updated systems",
    C4: "C4 — Functional, minor deferred upkeep",
    C5: "C5 — Obvious deferred upkeep / worn",
    C6: "C6 — Substantial safety / structural repairs"
  };

  const UAD_QUALITY_DESCRIPTIONS = {
    Q1: "Q1 — Bespoke architect-designed luxury",
    Q2: "Q2 — Custom high-grade finishes",
    Q3: "Q3 — Semi-custom upgraded finishes",
    Q4: "Q4 — Standard builder-grade code finishes",
    Q5: "Q5 — Economy basic construction",
    Q6: "Q6 — Minimal simple shell construction"
  };

  const DEFAULT_FORM_1004_BASELINE = {
    appraisedValueUsd: 385000,
    effectiveDate: "",
    ansiAboveGradeSqFt: 2150,
    belowGradeTotalSqFt: 1100,
    belowGradeFinishedSqFt: 400,
    aboveGradeBedrooms: 3,
    aboveGradeBaths: 2.0,
    belowGradeBedrooms: 0,
    belowGradeBaths: 0,
    uadCondition: "C4",
    uadQuality: "Q4",
    siteValueUsd: 85000,
    outbuildingsValueUsd: 40000,
    activeStructureId: "",
    sourceFileName: "",
    compWeights: {
      glaPerSqFtUsd: 95,
      basementFinishPerSqFtUsd: 42,
      fullBathUsd: 9500,
      halfBathUsd: 4800,
      bedroomAboveGradeUsd: 8000,
      garageOrBayUsd: 11000,
      uadConditionStepPct: 7.5,
      uadQualityStepPct: 9.5,
      neighborhoodCeilingUsd: 0
    }
  };

  function _resolvePrimaryResidenceId(structs) {
    const list = Array.isArray(structs) ? structs : [];
    const primary = list.find((s) =>
      s && (/residence/i.test(String(s.category || "")) || /\b(main\s+house|main\s+residence|primary\s+residence|farmhouse|house|home)\b/i.test(String(s.name || "")))
    ) || list[0] || null;
    return primary ? String(primary.id) : "STR-01";
  }

  function normalizeForm1004Baseline(raw, structsInput) {
    const r = _apRoot();
    const structs = Array.isArray(structsInput)
      ? structsInput
      : (typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : []);
    let obj = {};
    if (typeof raw === "string" && raw.trim()) {
      try { obj = JSON.parse(raw); } catch (_) { obj = {}; }
    } else if (raw && typeof raw === "object") {
      obj = raw;
    }
    const cw = (obj.compWeights && typeof obj.compWeights === "object") ? obj.compWeights : {};
    const cond = /^C[1-6]$/i.test(String(obj.uadCondition || "")) ? String(obj.uadCondition).toUpperCase() : DEFAULT_FORM_1004_BASELINE.uadCondition;
    const qual = /^Q[1-6]$/i.test(String(obj.uadQuality || "")) ? String(obj.uadQuality).toUpperCase() : DEFAULT_FORM_1004_BASELINE.uadQuality;
    const defaultStructId = _resolvePrimaryResidenceId(structs);
    let activeSid = String(obj.activeStructureId || "").trim();
    if (!activeSid || (structs.length > 0 && !structs.some((s) => s && (s.id === activeSid || s.uuid === activeSid || s.code === activeSid)))) {
      activeSid = defaultStructId;
    }

    return {
      appraisedValueUsd: Math.max(0, Number(obj.appraisedValueUsd ?? DEFAULT_FORM_1004_BASELINE.appraisedValueUsd) || 0),
      effectiveDate: String(obj.effectiveDate || "").trim(),
      ansiAboveGradeSqFt: Math.max(0, Number(obj.ansiAboveGradeSqFt ?? DEFAULT_FORM_1004_BASELINE.ansiAboveGradeSqFt) || 0),
      belowGradeTotalSqFt: Math.max(0, Number(obj.belowGradeTotalSqFt ?? DEFAULT_FORM_1004_BASELINE.belowGradeTotalSqFt) || 0),
      belowGradeFinishedSqFt: Math.max(0, Number(obj.belowGradeFinishedSqFt ?? DEFAULT_FORM_1004_BASELINE.belowGradeFinishedSqFt) || 0),
      aboveGradeBedrooms: Math.max(0, Math.round(Number(obj.aboveGradeBedrooms ?? DEFAULT_FORM_1004_BASELINE.aboveGradeBedrooms) || 0)),
      aboveGradeBaths: Math.max(0, Number(obj.aboveGradeBaths ?? DEFAULT_FORM_1004_BASELINE.aboveGradeBaths) || 0),
      belowGradeBedrooms: Math.max(0, Math.round(Number(obj.belowGradeBedrooms ?? DEFAULT_FORM_1004_BASELINE.belowGradeBedrooms) || 0)),
      belowGradeBaths: Math.max(0, Number(obj.belowGradeBaths ?? DEFAULT_FORM_1004_BASELINE.belowGradeBaths) || 0),
      uadCondition: cond,
      uadQuality: qual,
      siteValueUsd: Math.max(0, Number(obj.siteValueUsd ?? DEFAULT_FORM_1004_BASELINE.siteValueUsd) || 0),
      outbuildingsValueUsd: Math.max(0, Number(obj.outbuildingsValueUsd ?? DEFAULT_FORM_1004_BASELINE.outbuildingsValueUsd) || 0),
      activeStructureId: activeSid,
      sourceFileName: String(obj.sourceFileName || "").trim(),
      compWeights: {
        glaPerSqFtUsd: Math.max(10, Number(cw.glaPerSqFtUsd ?? DEFAULT_FORM_1004_BASELINE.compWeights.glaPerSqFtUsd) || 95),
        basementFinishPerSqFtUsd: Math.max(5, Number(cw.basementFinishPerSqFtUsd ?? DEFAULT_FORM_1004_BASELINE.compWeights.basementFinishPerSqFtUsd) || 42),
        fullBathUsd: Math.max(1000, Number(cw.fullBathUsd ?? DEFAULT_FORM_1004_BASELINE.compWeights.fullBathUsd) || 9500),
        halfBathUsd: Math.max(500, Number(cw.halfBathUsd ?? DEFAULT_FORM_1004_BASELINE.compWeights.halfBathUsd) || 4800),
        bedroomAboveGradeUsd: Math.max(500, Number(cw.bedroomAboveGradeUsd ?? DEFAULT_FORM_1004_BASELINE.compWeights.bedroomAboveGradeUsd) || 8000),
        garageOrBayUsd: Math.max(1000, Number(cw.garageOrBayUsd ?? DEFAULT_FORM_1004_BASELINE.compWeights.garageOrBayUsd) || 11000),
        uadConditionStepPct: Math.max(1, Math.min(30, Number(cw.uadConditionStepPct ?? DEFAULT_FORM_1004_BASELINE.compWeights.uadConditionStepPct) || 7.5)),
        uadQualityStepPct: Math.max(1, Math.min(35, Number(cw.uadQualityStepPct ?? DEFAULT_FORM_1004_BASELINE.compWeights.uadQualityStepPct) || 9.5)),
        neighborhoodCeilingUsd: Math.max(0, Number(cw.neighborhoodCeilingUsd ?? 0) || 0)
      }
    };
  }

  function getForm1004AppraisalBaseline(profInput) {
    const r = _apRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    return normalizeForm1004Baseline(prof && prof.appraisalJson ? prof.appraisalJson : null);
  }

  function saveForm1004AppraisalBaseline(nextData, persistRemote = true) {
    const r = _apRoot();
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {};
    const clean = normalizeForm1004Baseline(nextData);
    if (typeof r.setActivePropertyProfile === "function") {
      r.setActivePropertyProfile({ ...prof, appraisalJson: JSON.stringify(clean) }, persistRemote);
    }
    return clean;
  }

  function _numClean(str) {
    const n = Number(String(str || "").replace(/[,$\s]/g, ""));
    return Number.isFinite(n) ? n : null;
  }

  function _normIsoDate(raw) {
    const s = String(raw || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (m) {
      const mm = m[1].padStart(2, "0");
      const dd = m[2].padStart(2, "0");
      const yy = m[3].length === 2 ? `20${m[3]}` : m[3];
      return `${yy}-${mm}-${dd}`;
    }
    return "";
  }

  function parseForm1004AppraisalText(rawText, existingBaseline) {
    const text = String(rawText || "");
    const base = normalizeForm1004Baseline(existingBaseline || null);
    const extractedFields = [];

    const valMatch =
      text.match(/(?:Indicated\s+Value\s+by\s+Sales\s+Comparison(?:\s+Approach)?|Opinion\s+of\s+Market\s+Value|Appraised\s+(?:Market\s+)?Value|Market\s+Value|AS[- ]IS\s+Value)[^$\d\n]{0,45}\$?\s*([\d,]{4,12})/i) ||
      text.match(/\bVALUE\s*[:=]\s*\$?\s*([\d,]{5,12})/i);
    if (valMatch) {
      const v = _numClean(valMatch[1]);
      if (v && v >= 5000) { base.appraisedValueUsd = v; extractedFields.push("appraisedValueUsd"); }
    }

    const dateMatch = text.match(/(?:Effective\s+Date(?:\s+of\s+Appraisal)?|Date\s+of\s+Inspection(?:\s+and\s+Effective\s+Date)?|Appraisal\s+Date|as\s+of)[^0-9\n]{0,30}(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
    if (dateMatch) {
      const iso = _normIsoDate(dateMatch[1]);
      if (iso) { base.effectiveDate = iso; extractedFields.push("effectiveDate"); }
    }

    const glaMatch = text.match(/(?:Gross\s+Living\s+Area|Above[- ]Grade\s+(?:GLA|Living\s+Area|Sq\.?\s*Ft\.?)|ANSI\s+GLA|\bGLA\b)[^0-9\n]{0,35}([\d,]{3,6})\s*(?:sq\.?\s*ft\.?|sf)?/i);
    if (glaMatch) {
      const g = _numClean(glaMatch[1]);
      if (g && g >= 200) { base.ansiAboveGradeSqFt = g; extractedFields.push("ansiAboveGradeSqFt"); }
    }

    // UAD compact basement format e.g. "1400sf700sf" or "1200sf0sf" or explicit prose
    const uadBsmtMatch = text.match(/\b(\d{3,5})\s*sf\s*(\d{1,5})\s*sf(?:wo|pt|in|up)?\b/i);
    if (uadBsmtMatch) {
      base.belowGradeTotalSqFt = Number(uadBsmtMatch[1]);
      base.belowGradeFinishedSqFt = Math.min(base.belowGradeTotalSqFt, Number(uadBsmtMatch[2]));
      extractedFields.push("belowGradeTotalSqFt", "belowGradeFinishedSqFt");
    } else {
      const bTot = text.match(/(?:Basement(?:\s+&\s+Finished\s+Rooms)?\s+Below\s+Grade|Below[- ]Grade\s+(?:Total|Area|Sq\.?\s*Ft\.?)|Basement\s+Area)[^0-9\n]{0,35}([\d,]{2,6})/i);
      if (bTot) {
        const bt = _numClean(bTot[1]);
        if (bt !== null) { base.belowGradeTotalSqFt = bt; extractedFields.push("belowGradeTotalSqFt"); }
      }
      const bFin = text.match(/(?:Below[- ]Grade\s+Finished|Finished\s+Basement(?:\s+Area)?)[^0-9\n]{0,35}([\d,]{1,6})/i);
      if (bFin) {
        const bf = _numClean(bFin[1]);
        if (bf !== null) { base.belowGradeFinishedSqFt = bf; extractedFields.push("belowGradeFinishedSqFt"); }
      }
    }

    const condMatch = text.match(/(?:Condition(?:\s+Rating)?[^A-Za-z0-9\n]{0,20}|\bUAD\b[^\n]{0,25})\b(C[1-6])\b/i) || text.match(/\b(C[1-6])\b(?=[\s,;\/]+Q[1-6]\b|\s*[-–—]|\s+condition)/i) || text.match(/;\s*(C[1-6])\s*;/);
    if (condMatch) {
      base.uadCondition = condMatch[1].toUpperCase();
      extractedFields.push("uadCondition");
    }

    const qualMatch = text.match(/(?:Quality(?:\s+of\s+Construction)?[^A-Za-z0-9\n]{0,20}|\bUAD\b[^\n]{0,25})\b(Q[1-6])\b/i) || text.match(/\b(Q[1-6])\b(?=[\s,;\/]+C[1-6]\b|\s*[-–—]|\s+quality)/i) || text.match(/;\s*(Q[1-6])\s*;/);
    if (qualMatch) {
      base.uadQuality = qualMatch[1].toUpperCase();
      extractedFields.push("uadQuality");
    }

    const bedMatch = text.match(/(?:Above[- ]Grade\s+Bedrooms?|Bedrooms?(?:\s+Above\s+Grade)?)[^0-9\n]{0,20}(\d{1,2})/i);
    if (bedMatch) {
      base.aboveGradeBedrooms = Number(bedMatch[1]);
      extractedFields.push("aboveGradeBedrooms");
    }
    const bathMatch = text.match(/(?:Above[- ]Grade\s+Baths?|Baths?(?:\s+Above\s+Grade)?)[^0-9\n]{0,20}(\d{1,2}(?:\.\d)?)/i);
    if (bathMatch) {
      base.aboveGradeBaths = Number(bathMatch[1]);
      extractedFields.push("aboveGradeBaths");
    }
    const bgBedMatch = text.match(/(?:Below[- ]Grade\s+Bedrooms?|Basement\s+Bedrooms?)[^0-9\n]{0,20}(\d{1,2})/i);
    if (bgBedMatch) {
      base.belowGradeBedrooms = Number(bgBedMatch[1]);
      extractedFields.push("belowGradeBedrooms");
    }

    const siteMatch = text.match(/(?:Opinion\s+of\s+Site\s+Value|Site\s+Value|Land\s+Value)[^$\d\n]{0,35}\$?\s*([\d,]{3,11})/i);
    if (siteMatch) {
      const sv = _numClean(siteMatch[1]);
      if (sv !== null) { base.siteValueUsd = sv; extractedFields.push("siteValueUsd"); }
    }

    const outbMatch = text.match(/(?:Outbuildings?(?:\s+Adjustment|\s+Value)?|Accessory\s+(?:Structures?|Buildings?)|Barns?\s*(?:\/|and)\s*Shops?|Site\s+Improvements\s+Value)[^$\d\n]{0,40}\$?\s*([\d,]{3,11})/i);
    if (outbMatch) {
      const ov = _numClean(outbMatch[1]);
      if (ov !== null) { base.outbuildingsValueUsd = ov; extractedFields.push("outbuildingsValueUsd"); }
    }

    const glaWtMatch = text.match(/(?:GLA\s+(?:Grid\s+)?Adj(?:ustment)?|Sq\.?\s*Ft\.?\s+Adj(?:ustment)?|GLA\s+Weight)[^$\d\n]{0,25}\$?\s*(\d{2,4})(?:\s*\/\s*(?:sf|sq\.?\s*ft))?/i);
    if (glaWtMatch) {
      const gw = _numClean(glaWtMatch[1]);
      if (gw && gw >= 15) { base.compWeights.glaPerSqFtUsd = gw; extractedFields.push("glaPerSqFtUsd"); }
    }

    const bathWtMatch = text.match(/(?:Full\s+Bath\s+Adj(?:ustment)?|Bath(?:room)?\s+Adj(?:ustment)?)[^$\d\n]{0,25}\$?\s*([\d,]{3,6})/i);
    if (bathWtMatch) {
      const bw = _numClean(bathWtMatch[1]);
      if (bw && bw >= 1000) { base.compWeights.fullBathUsd = bw; extractedFields.push("fullBathUsd"); }
    }

    const garWtMatch = text.match(/(?:Garage(?:\s*\/\s*Bay)?\s+Adj(?:ustment)?|Stall\s+Adj(?:ustment)?)[^$\d\n]{0,25}\$?\s*([\d,]{3,6})/i);
    if (garWtMatch) {
      const garW = _numClean(garWtMatch[1]);
      if (garW && garW >= 1000) { base.compWeights.garageOrBayUsd = garW; extractedFields.push("garageOrBayUsd"); }
    }

    return {
      ok: extractedFields.length > 0,
      extractedFields,
      baseline: normalizeForm1004Baseline(base)
    };
  }

  function decomposeBaselineValuation(baselineInput) {
    const b = normalizeForm1004Baseline(baselineInput);
    const glaVal = Math.round(b.ansiAboveGradeSqFt * b.compWeights.glaPerSqFtUsd);
    const bgUnfinSqFt = Math.max(0, b.belowGradeTotalSqFt - b.belowGradeFinishedSqFt);
    const bgVal = Math.round(b.belowGradeFinishedSqFt * b.compWeights.basementFinishPerSqFtUsd + bgUnfinSqFt * 14);
    const rawSum = b.siteValueUsd + b.outbuildingsValueUsd + glaVal + bgVal;
    const residualImprovementAdj = b.appraisedValueUsd > 0 ? (b.appraisedValueUsd - rawSum) : 0;
    const dwellingImprovementBase = Math.max(
      50000,
      b.appraisedValueUsd > 0
        ? Math.max(glaVal + bgVal, b.appraisedValueUsd - b.siteValueUsd - b.outbuildingsValueUsd)
        : (glaVal + bgVal)
    );
    return {
      appraisedValueUsd: b.appraisedValueUsd,
      siteValueUsd: b.siteValueUsd,
      outbuildingsValueUsd: b.outbuildingsValueUsd,
      aboveGradeGlaEstimateUsd: glaVal,
      belowGradeEstimateUsd: bgVal,
      dwellingImprovementBaseUsd: dwellingImprovementBase,
      qualityLocationResidualUsd: residualImprovementAdj
    };
  }

  function _parseSqFtHint(text) {
    const m = String(text || "").match(/(\d{2,5})\s*(?:sq\.?\s*ft\.?|sf\b)/i);
    if (m) return Number(m[1]);
    const dim = String(text || "").match(/(\d{1,3})\s*['’]?\s*[x×]\s*(\d{1,3})\s*['’]?/i);
    if (dim) return Number(dim[1]) * Number(dim[2]);
    return 0;
  }

  function classifyWorkPackageValuationMechanics(wp, optInput, baselineInput) {
    const b = normalizeForm1004Baseline(baselineInput);
    const decomp = decomposeBaselineValuation(b);
    const opt = optInput || (Array.isArray(wp && wp.options) && wp.options[0]) || {};
    const hay = `${wp && wp.project_title || ""} ${wp && wp.zone_or_room || ""} ${wp && wp.trade_discipline || ""} ${opt.name || ""} ${opt.notes || ""} ${opt.scope_type || ""} ${opt.tax_treat || ""}`.toLowerCase();

    const diyCashCostUsd = Math.max(0, Number(opt.total_mid ?? 0) || 0);
    const diyHours = Math.max(0, Number(opt.hrs ?? (wp && wp.diy_hours_est) ?? 0) || 0);
    const turnkeyContractorCostUsd = Number(opt.turnkey_mid) > 0
      ? Math.round(Number(opt.turnkey_mid))
      : (diyHours > 0
          ? Math.round(diyCashCostUsd + diyHours * 85 + diyCashCostUsd * 0.22)
          : Math.round(diyCashCostUsd * 1.15));

    // 1. Movable Personal Property ($0 Appraisal Contributory Value)
    const isPersonalProperty =
      /personal\s+property|non[- ]realty|chattel/i.test(String(opt.tax_treat || "") + " " + String(opt.scope_type || "")) ||
      /\b(movable|furniture|furnishing|sofa|sectional|couch|mattress|bed\s+frame|area\s+rug|curtains?|drapes?|portable\s+generator|freestanding\s+(?:fridge|refrigerator|freezer|washer|dryer|stove)|plug[- ]in\s+hot\s+tub|tool\s+chest|lawn\s+mower|tractor|patio\s+set|staging\s+decor)\b/i.test(hay);

    if (isPersonalProperty) {
      return {
        basisClass: "PERSONAL_PROPERTY",
        basisLabel: "Movable personal property ($0 appraisal value)",
        mechanicCode: "PERSONAL_PROPERTY_EXCLUDED",
        mechanicLabel: "Movable Personal Property ($0 Form 1004 Value)",
        diyCashCostUsd,
        diyHours,
        turnkeyContractorCostUsd,
        liftLowUsd: 0,
        liftMidUsd: 0,
        liftHighUsd: 0,
        diyNetGainUsd: -diyCashCostUsd,
        diyCashRoiPct: diyCashCostUsd > 0 ? -100.0 : 0,
        impliedEquityPerDiyHourUsd: 0,
        turnkeyNetGainUsd: -turnkeyContractorCostUsd,
        turnkeyRoiPct: turnkeyContractorCostUsd > 0 ? -100.0 : 0,
        isKitchenUpgrade: false,
        isPrimaryBathUpgrade: false,
        rationale: "Appraisers exclude movable chattel, freestanding appliances, and furnishings under Fannie Mae Form 1004 real-property rules ($0 contributory value)."
      };
    }

    const isBelowGrade = /\b(basement|below[- ]grade|lower[- ]level|walkout|cellar|\bb1\b)\b/i.test(hay);
    const isKitchenUpgrade = /\b(kitchen|cabinetry|countertop|butler\s+pantry)\b/i.test(hay) && !/\boutdoor\s+kitchen\b/i.test(hay);
    const isPrimaryBathUpgrade = /\b(primary\s+bath|master\s+bath|en[- ]?suite\s+bath|main\s+bath|full\s+bath\s+remodel|bathroom\s+remodel)\b/i.test(hay);

    let mechanicCode = "UAD_BRACKET_SHIFTER";
    let mechanicLabel = "UAD Condition / Quality Bracket Shifter";
    let liftMid = 0;
    let rationale = "";

    // Check Risk / Insurability / Financing Cure Infrastructure first
    if (/\b(fpe|federal\s+pacific|zinsco|breaker\s+panel|main\s+panel|service\s+upgrade|200a|400a|rewire|roof\s+replace|new\s+roof|structural|sister\s+joist|foundation|footing|sump|drain\s+tile|frost[- ]depth|frost\s+line|septic|drainfield|well\s+pump|filtration|radon|asbestos|mold|egress\s+window|furnace|boiler|heat\s+pump|hvac)\b/i.test(hay)) {
      mechanicCode = "RISK_FINANCING_CURE";
      mechanicLabel = "Risk / Insurability / Financing Cure";
      // Cures lender/insurer C5/C6 holds & recovers ~78%–95% of turnkey value on rural/acreage appraisals
      liftMid = Math.round(Math.max(diyCashCostUsd * 1.05, turnkeyContractorCostUsd * 0.84));
      rationale = "Eliminates VA/FHA/conventional underwriting or insurance holds and protects C3/C4 marketability.";
    } else if (
      /\b(addition|add\s+gla|expand\s+living|dormer\s+addition|sunroom\s+heated|add\s+(?:a\s+)?(?:full\s+|half\s+)?bath|new\s+bathroom|finish\s+basement|basement\s+finish|garage\s+bay|attached\s+garage|pole\s+barn\s+bay)\b/i.test(hay)
    ) {
      mechanicCode = "DIRECT_GRID_DRIVER";
      mechanicLabel = "Direct Grid Line-Item Driver";
      const sqFt = _parseSqFtHint(hay);
      if (/\badd\s+half\s+bath|powder\s+room\s+add/i.test(hay)) {
        liftMid = b.compWeights.halfBathUsd;
        rationale = `Direct Form 1004 bath count adjustment (+0.1 half bath @ ${_apMoney(b.compWeights.halfBathUsd)}).`;
      } else if (/\b(add\s+(?:a\s+)?(?:full\s+)?bath|new\s+bathroom)\b/i.test(hay)) {
        liftMid = b.compWeights.fullBathUsd + (isBelowGrade ? 0 : Math.round(sqFt * b.compWeights.glaPerSqFtUsd * 0.35));
        rationale = `Direct Form 1004 full-bath grid line adjustment (@ ${_apMoney(b.compWeights.fullBathUsd)}).`;
      } else if (isBelowGrade && /\bfinish/i.test(hay)) {
        const effSq = sqFt > 0 ? sqFt : 450;
        liftMid = Math.round(effSq * b.compWeights.basementFinishPerSqFtUsd);
        rationale = `Below-grade finished area grid driver (${effSq} sq ft @ $${b.compWeights.basementFinishPerSqFtUsd}/sq ft).`;
      } else if (/\b(garage\s+bay|attached\s+garage|carport|stall)\b/i.test(hay)) {
        const bays = /\b(2|two|double)\b/i.test(hay) ? 2 : (/\b(3|three|triple)\b/i.test(hay) ? 3 : 1);
        liftMid = bays * b.compWeights.garageOrBayUsd;
        rationale = `Direct Form 1004 garage/bay grid line adjustment (${bays} bay @ ${_apMoney(b.compWeights.garageOrBayUsd)}).`;
      } else {
        const effSq = sqFt > 0 ? sqFt : 240;
        liftMid = Math.round(effSq * b.compWeights.glaPerSqFtUsd);
        rationale = `ANSI above-grade GLA expansion (${effSq} sq ft @ $${b.compWeights.glaPerSqFtUsd}/sq ft).`;
      }
    } else if (
      /\b(pool|hot\s+tub|sauna|outdoor\s+kitchen|pergola|gazebo|koi|putting\s+green|wine\s+cellar|theater\s+room|luxury\s+spa|custom\s+stone\s+patio|fire\s+pit)\b/i.test(hay)
    ) {
      mechanicCode = "LIFESTYLE_SUPERADEQUACY";
      mechanicLabel = "Lifestyle / Superadequacy Item";
      const ceiling = b.compWeights.neighborhoodCeilingUsd > 0
        ? b.compWeights.neighborhoodCeilingUsd
        : (b.appraisedValueUsd > 0 ? Math.round(b.appraisedValueUsd * 1.38) : 0);
      const rawLift = Math.round(turnkeyContractorCostUsd * 0.42);
      const headroom = ceiling > 0 && b.appraisedValueUsd > 0 ? Math.max(0, ceiling - b.appraisedValueUsd) : rawLift;
      liftMid = ceiling > 0 ? Math.min(rawLift, headroom) : rawLift;
      rationale = "Subject to neighborhood comp ceiling and functional superadequacy discounting (~35%–50% contributory recapture).";
    } else {
      mechanicCode = "UAD_BRACKET_SHIFTER";
      mechanicLabel = "UAD Condition / Quality Bracket Shifter";
      const qStepUsd = Math.round(decomp.dwellingImprovementBaseUsd * (b.compWeights.uadQualityStepPct / 100));
      const cStepUsd = Math.round(decomp.dwellingImprovementBaseUsd * (b.compWeights.uadConditionStepPct / 100));
      if (isKitchenUpgrade) {
        liftMid = Math.round(Math.min(qStepUsd * 0.55 + cStepUsd * 0.35, turnkeyContractorCostUsd * 0.92));
        rationale = "Primary UAD Q/C anchor — kitchens carry the highest single-room weight in UAD C3/C2 and Q3 bracket upgrades.";
      } else if (isPrimaryBathUpgrade) {
        liftMid = Math.round(Math.min(qStepUsd * 0.32 + cStepUsd * 0.25, turnkeyContractorCostUsd * 0.88));
        rationale = "Core UAD bath anchor — pairs with kitchen finishes to unlock whole-dwelling UAD condition/quality step shifts.";
      } else {
        liftMid = Math.round(turnkeyContractorCostUsd * 0.74);
        rationale = "Contributes toward whole-dwelling UAD interior condition/finish cohesion.";
      }
    }

    const liftLowUsd = Math.round(liftMid * 0.82);
    const liftHighUsd = Math.round(liftMid * 1.18);
    const diyNetGainUsd = liftMid - diyCashCostUsd;
    const diyCashRoiPct = diyCashCostUsd > 0 ? Number(((diyNetGainUsd / diyCashCostUsd) * 100).toFixed(1)) : 0;
    const impliedEquityPerDiyHourUsd = diyHours > 0
      ? Number((Math.max(0, liftMid - diyCashCostUsd) / diyHours).toFixed(2))
      : 0;
    const turnkeyNetGainUsd = liftMid - turnkeyContractorCostUsd;
    const turnkeyRoiPct = turnkeyContractorCostUsd > 0 ? Number(((turnkeyNetGainUsd / turnkeyContractorCostUsd) * 100).toFixed(1)) : 0;

    return {
      basisClass: "REAL_ESTATE_CAPITAL_BASIS",
      basisLabel: "Real-estate capital basis",
      mechanicCode,
      mechanicLabel,
      diyCashCostUsd,
      diyHours,
      turnkeyContractorCostUsd,
      liftLowUsd,
      liftMidUsd: liftMid,
      liftHighUsd,
      diyNetGainUsd,
      diyCashRoiPct,
      impliedEquityPerDiyHourUsd,
      turnkeyNetGainUsd,
      turnkeyRoiPct,
      isKitchenUpgrade,
      isPrimaryBathUpgrade,
      rationale
    };
  }

  function _matchesActiveStructure(wpStructId, activeStruct, allStructs) {
    const raw = String(wpStructId || "").trim();
    if (!activeStruct) return true;
    if (!raw || raw.toUpperCase() === "SITE") return false;
    const r = _apRoot();
    if (typeof r.resolveStructureByRef === "function") {
      const resolved = r.resolveStructureByRef(raw, allStructs);
      if (resolved && activeStruct.uuid && resolved.uuid === activeStruct.uuid) return true;
      if (resolved && resolved.id === activeStruct.id) return true;
    }
    const ru = raw.toUpperCase();
    return (
      ru === String(activeStruct.id || "").toUpperCase() ||
      ru === String(activeStruct.code || "").toUpperCase() ||
      ru === String(activeStruct.uuid || "").toUpperCase() ||
      (Array.isArray(activeStruct.formerCodes) && activeStruct.formerCodes.some((fc) => String(fc).toUpperCase() === ru))
    );
  }

  function evaluatePortfolioAppraisalRoi(profInput, planInput, wbsStateInput, overrideStructureId) {
    const r = _apRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const structs = typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [];
    const baseline = getForm1004AppraisalBaseline(prof);
    if (overrideStructureId) baseline.activeStructureId = String(overrideStructureId);

    const activeStruct = (typeof r.resolveStructureByRef === "function"
      ? r.resolveStructureByRef(baseline.activeStructureId, structs)
      : null) || structs.find((s) => s && s.id === baseline.activeStructureId) || structs[0] || { id: baseline.activeStructureId || "STR-01", name: "Primary Residence" };

    const plan = planInput || (typeof r.getWbsPlanData === "function" ? (r.getWbsPlanData() || {}).plan : null) || { work_packages: [] };
    const st = wbsStateInput || (typeof r.getWbsState === "function" ? r.getWbsState() : { packages: {} });
    const pkgStates = (st && st.packages) || {};

    const allWps = Array.isArray(plan.work_packages) ? plan.work_packages : [];
    const scopedWps = [];
    let excludedOtherStructuresCount = 0;

    allWps.forEach((wp) => {
      if (!wp) return;
      if (_matchesActiveStructure(wp.structure_id, activeStruct, structs)) {
        scopedWps.push(wp);
      } else {
        excludedOtherStructuresCount++;
      }
    });

    let hasActiveKitchenUpgrade = false;
    let hasActivePrimaryBathUpgrade = false;
    let nonAnchorUadShifterCount = 0;
    const cohesionFlags = [];
    const ansiFlags = [];

    const evaluatedPackages = scopedWps.map((wp) => {
      const saved = pkgStates[wp.project_code] || {};
      const status = saved.status || wp.commitment_status || "Planned";
      const opts = Array.isArray(wp.options) && wp.options.length
        ? wp.options
        : [{ opt_id: `${wp.project_code}-A`, name: "Baseline Scope", total_mid: 0, hrs: wp.diy_hours_est || 0 }];
      const chosenId = saved.optionId || wp.reference_option_id || opts[0].opt_id;
      const optionEvaluations = opts.map((o) => ({
        optId: o.opt_id,
        optionName: o.name || o.opt_id,
        isSelected: o.opt_id === chosenId,
        ...classifyWorkPackageValuationMechanics(wp, o, baseline)
      }));
      const selectedEval = optionEvaluations.find((x) => x.isSelected) || optionEvaluations[0];

      if (status !== "Deferred") {
        if (selectedEval.isKitchenUpgrade) hasActiveKitchenUpgrade = true;
        if (selectedEval.isPrimaryBathUpgrade) hasActivePrimaryBathUpgrade = true;
        if (selectedEval.mechanicCode === "UAD_BRACKET_SHIFTER" && !selectedEval.isKitchenUpgrade && !selectedEval.isPrimaryBathUpgrade) {
          nonAnchorUadShifterCount++;
        }
      }

      // Check ANSI Z765 Above-Grade vs Below-Grade Bedroom-Count Shifts
      const hay = `${wp.project_title || ""} ${wp.zone_or_room || ""} ${selectedEval.optionName || ""}`.toLowerCase();
      const mentionsBsmt = /\b(basement|below[- ]grade|lower[- ]level|walkout|\bb1\b)\b/i.test(hay);
      const mentionsBedroom = /\b(bedroom|bunk\s+room|egress\s+suite|sleeping\s+room|\bbr\b)\b/i.test(hay);
      const removesAboveBedroom = !mentionsBsmt && /\b(convert|turn|merge|remove|eliminat)[^.\n]{0,40}bedroom\b/i.test(hay);

      if (mentionsBsmt && mentionsBedroom) {
        ansiFlags.push({
          code: "ANSI_BELOW_GRADE_BEDROOM",
          projectCode: wp.project_code,
          projectTitle: wp.project_title,
          message: `${wp.project_title}: Under ANSI Z765 / Fannie Mae Form 1004 rules, basement or walkout lower-level bedrooms are excluded from Above-Grade Bedroom count and Above-Grade GLA, and are valued strictly on the Below-Grade Finished Rooms line.`
        });
      } else if (removesAboveBedroom) {
        ansiFlags.push({
          code: "ANSI_ABOVE_GRADE_BEDROOM_REDUCTION",
          projectCode: wp.project_code,
          projectTitle: wp.project_title,
          message: `${wp.project_title}: Converting an existing above-grade bedroom reduces the Form 1004 Above-Grade Bedroom count (est. -${_apMoney(baseline.compWeights.bedroomAboveGradeUsd)} grid impact if dropping below 3 above-grade bedrooms).`
        });
      }

      return {
        projectCode: wp.project_code,
        projectTitle: wp.project_title,
        roomOrZone: String(wp.zone_or_room || "General Structure").trim() || "General Structure",
        status,
        selectedEval,
        optionEvaluations
      };
    });

    // Check Whole-House UAD Cohesion Dependencies
    const condNum = Number(String(baseline.uadCondition).slice(1)) || 4;
    const qualNum = Number(String(baseline.uadQuality).slice(1)) || 4;
    let cohesionHaircutFactor = 1.0;
    if (nonAnchorUadShifterCount > 0 && (condNum >= 3 || qualNum >= 4) && (!hasActiveKitchenUpgrade || !hasActivePrimaryBathUpgrade)) {
      const missing = [];
      if (!hasActiveKitchenUpgrade) missing.push("Kitchen");
      if (!hasActivePrimaryBathUpgrade) missing.push("Primary Bath");
      cohesionHaircutFactor = 0.85;
      cohesionFlags.push({
        code: "UAD_COHESION_CAP",
        missingAnchors: missing,
        message: `Whole-house UAD cohesion warning: ${nonAnchorUadShifterCount} interior finish upgrade(s) are planned while ${missing.join(" and ")} remain unrenovated on a ${baseline.uadCondition}/${baseline.uadQuality} baseline. Appraisers cap whole-dwelling UAD bracket upgrades (e.g., ${baseline.uadQuality} -> Q${Math.max(1, qualNum - 1)}) when kitchen or primary bath finishes lag behind living areas.`
      });
    }

    // Apply cohesion cap to non-anchor UAD shifters when flagged & roll up by room + structure totals
    const roomMap = new Map();
    let totalDiyCashUsd = 0;
    let totalTurnkeyUsd = 0;
    let totalDiyHours = 0;
    let totalLiftLowUsd = 0;
    let totalLiftMidUsd = 0;
    let totalLiftHighUsd = 0;
    let personalPropertyExcludedUsd = 0;

    evaluatedPackages.forEach((pkg) => {
      if (pkg.status === "Deferred") return;
      const ev = pkg.selectedEval;
      if (ev.mechanicCode === "UAD_BRACKET_SHIFTER" && !ev.isKitchenUpgrade && !ev.isPrimaryBathUpgrade && cohesionHaircutFactor < 1.0) {
        ev.liftLowUsd = Math.round(ev.liftLowUsd * cohesionHaircutFactor);
        ev.liftMidUsd = Math.round(ev.liftMidUsd * cohesionHaircutFactor);
        ev.liftHighUsd = Math.round(ev.liftHighUsd * cohesionHaircutFactor);
        ev.diyNetGainUsd = ev.liftMidUsd - ev.diyCashCostUsd;
        ev.diyCashRoiPct = ev.diyCashCostUsd > 0 ? Number(((ev.diyNetGainUsd / ev.diyCashCostUsd) * 100).toFixed(1)) : 0;
        ev.impliedEquityPerDiyHourUsd = ev.diyHours > 0 ? Number((Math.max(0, ev.liftMidUsd - ev.diyCashCostUsd) / ev.diyHours).toFixed(2)) : 0;
        ev.turnkeyNetGainUsd = ev.liftMidUsd - ev.turnkeyContractorCostUsd;
        ev.turnkeyRoiPct = ev.turnkeyContractorCostUsd > 0 ? Number(((ev.turnkeyNetGainUsd / ev.turnkeyContractorCostUsd) * 100).toFixed(1)) : 0;
      }

      if (ev.basisClass === "PERSONAL_PROPERTY") {
        personalPropertyExcludedUsd += ev.diyCashCostUsd;
      }
      totalDiyCashUsd += ev.diyCashCostUsd;
      totalTurnkeyUsd += ev.turnkeyContractorCostUsd;
      totalDiyHours += ev.diyHours;
      totalLiftLowUsd += ev.liftLowUsd;
      totalLiftMidUsd += ev.liftMidUsd;
      totalLiftHighUsd += ev.liftHighUsd;

      const rk = pkg.roomOrZone;
      if (!roomMap.has(rk)) {
        roomMap.set(rk, {
          room: rk,
          packageCount: 0,
          diyCashCostUsd: 0,
          turnkeyContractorCostUsd: 0,
          diyHours: 0,
          liftLowUsd: 0,
          liftMidUsd: 0,
          liftHighUsd: 0
        });
      }
      const rm = roomMap.get(rk);
      rm.packageCount++;
      rm.diyCashCostUsd += ev.diyCashCostUsd;
      rm.turnkeyContractorCostUsd += ev.turnkeyContractorCostUsd;
      rm.diyHours += ev.diyHours;
      rm.liftLowUsd += ev.liftLowUsd;
      rm.liftMidUsd += ev.liftMidUsd;
      rm.liftHighUsd += ev.liftHighUsd;
    });

    const byRoom = Array.from(roomMap.values()).map((rm) => ({
      ...rm,
      diyCashRoiPct: rm.diyCashCostUsd > 0 ? Number((((rm.liftMidUsd - rm.diyCashCostUsd) / rm.diyCashCostUsd) * 100).toFixed(1)) : 0,
      impliedEquityPerDiyHourUsd: rm.diyHours > 0 ? Number((Math.max(0, rm.liftMidUsd - rm.diyCashCostUsd) / rm.diyHours).toFixed(2)) : 0,
      turnkeyRoiPct: rm.turnkeyContractorCostUsd > 0 ? Number((((rm.liftMidUsd - rm.turnkeyContractorCostUsd) / rm.turnkeyContractorCostUsd) * 100).toFixed(1)) : 0
    })).sort((a, b) => b.liftMidUsd - a.liftMidUsd);

    const totalDiyCashRoiPct = totalDiyCashUsd > 0 ? Number((((totalLiftMidUsd - totalDiyCashUsd) / totalDiyCashUsd) * 100).toFixed(1)) : 0;
    const totalImpliedEquityPerDiyHourUsd = totalDiyHours > 0 ? Number((Math.max(0, totalLiftMidUsd - totalDiyCashUsd) / totalDiyHours).toFixed(2)) : 0;
    const totalTurnkeyRoiPct = totalTurnkeyUsd > 0 ? Number((((totalLiftMidUsd - totalTurnkeyUsd) / totalTurnkeyUsd) * 100).toFixed(1)) : 0;
    const projectedAfterRepairValueMidUsd = baseline.appraisedValueUsd + totalLiftMidUsd;

    return {
      baseline,
      decomposition: decomposeBaselineValuation(baseline),
      activeStructure: {
        id: activeStruct.id,
        uuid: activeStruct.uuid || "",
        code: activeStruct.code || activeStruct.id,
        name: activeStruct.name || activeStruct.id
      },
      excludedOtherStructuresCount,
      packages: evaluatedPackages,
      byRoom,
      cohesionFlags,
      ansiFlags,
      totals: {
        diyCashCostUsd: totalDiyCashUsd,
        turnkeyContractorCostUsd: totalTurnkeyUsd,
        diyHours: totalDiyHours,
        personalPropertyExcludedUsd,
        liftLowUsd: totalLiftLowUsd,
        liftMidUsd: totalLiftMidUsd,
        liftHighUsd: totalLiftHighUsd,
        diyCashRoiPct: totalDiyCashRoiPct,
        impliedEquityPerDiyHourUsd: totalImpliedEquityPerDiyHourUsd,
        turnkeyRoiPct: totalTurnkeyRoiPct,
        projectedAfterRepairValueLowUsd: baseline.appraisedValueUsd + totalLiftLowUsd,
        projectedAfterRepairValueMidUsd,
        projectedAfterRepairValueHighUsd: baseline.appraisedValueUsd + totalLiftHighUsd
      }
    };
  }

  async function ingestForm1004PdfOrTextFileUI(inputEl) {
    const r = _apRoot();
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || typeof FileReader === "undefined") return null;
    const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";

    const applyExtracted = (rawText) => {
      const cur = getForm1004AppraisalBaseline();
      const parsed = parseForm1004AppraisalText(rawText, cur);
      const next = { ...parsed.baseline, sourceFileName: file.name };
      saveForm1004AppraisalBaseline(next, true);
      if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast(
          parsed.ok ? "Form 1004 Appraisal Imported" : "Appraisal File Attached",
          parsed.ok
            ? `Extracted ${parsed.extractedFields.length} URAR field(s) from ${file.name} (Value ${_apMoney(next.appraisedValueUsd)}, ${next.uadCondition}/${next.uadQuality}).`
            : `Loaded ${file.name}. Review or enter baseline Form 1004 numbers below.`,
          { hideFileActions: true }
        );
      }
      return parsed;
    };

    if (!isPdf) {
      return new Promise((resolve) => {
        const rd = new FileReader();
        rd.onload = () => resolve(applyExtracted(String(rd.result || "")));
        rd.readAsText(file);
      });
    }

    return new Promise((resolve) => {
      const rd = new FileReader();
      rd.onload = async () => {
        const pdfBytes = new Uint8Array(rd.result);
        let text = "";
        if (typeof r.extractPdfDeedContent === "function") {
          try {
            const info = r.extractPdfDeedContent(pdfBytes);
            text = String((info && info.fullText) || "").trim();
          } catch (_) {}
        }
        if (!text && r.__TAURI_INTERNALS__ && typeof r.__TAURI_INTERNALS__.invoke === "function") {
          try {
            const b64 = typeof r._uint8ToBase64 === "function" ? r._uint8ToBase64(pdfBytes) : "";
            if (b64) {
              const rustPdf = await r.__TAURI_INTERNALS__.invoke("extract_pdf_deed_text", { pdfBase64: b64 });
              if (rustPdf && rustPdf.fullText) text = String(rustPdf.fullText).trim();
            }
          } catch (_) {}
        }
        resolve(applyExtracted(text));
      };
      rd.readAsArrayBuffer(file);
    });
  }

  function updateForm1004FieldUI(field, value) {
    const r = _apRoot();
    const cur = getForm1004AppraisalBaseline();
    if (String(field).startsWith("cw.")) {
      const k = String(field).slice(3);
      cur.compWeights[k] = Number(value) || 0;
    } else if (["effectiveDate", "uadCondition", "uadQuality", "activeStructureId"].includes(field)) {
      cur[field] = String(value || "").trim();
    } else {
      cur[field] = Number(value) || 0;
    }
    saveForm1004AppraisalBaseline(cur, true);
    if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
  }

  function parsePastedForm1004NotesUI(btnEl) {
    const r = _apRoot();
    const box = btnEl ? btnEl.closest(".pc-appraisal-paste") : null;
    const raw = box ? String(box.querySelector("textarea")?.value || "") : "";
    if (!raw.trim()) return false;
    const cur = getForm1004AppraisalBaseline();
    const parsed = parseForm1004AppraisalText(raw, cur);
    saveForm1004AppraisalBaseline(parsed.baseline, true);
    if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(
        "Appraisal Text Parsed",
        `Updated ${parsed.extractedFields.length} Form 1004 field(s) from pasted URAR text.`,
        { hideFileActions: true }
      );
    }
    return parsed;
  }

  function renderForm1004AppraisalRoiViewHtml(planInput, wbsStateInput) {
    const r = _apRoot();
    const structs = typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [];
    const rep = evaluatePortfolioAppraisalRoi(null, planInput, wbsStateInput);
    const b = rep.baseline;
    const d = rep.decomposition;
    const t = rep.totals;

    const structOpts = (structs.length ? structs : [{ id: "STR-01", name: "Primary Residence" }]).map((s) => {
      const lbl = s.code ? `${s.code} — ${s.name}` : (s.name || s.id);
      const shortLbl = lbl.length > 22 ? `${lbl.slice(0, 21).trimEnd()}…` : lbl;
      return `<option value="${_apEsc(s.id)}" ${s.id === rep.activeStructure.id ? "selected" : ""}>${_apEsc(shortLbl)}</option>`;
    }).join("");

    const alertsHtml = [
      ...rep.cohesionFlags.map((f) => `<div class="pc-alert" data-tone="warning" role="note"><div class="pc-alert-title">UAD whole-house quality cohesion dependency</div><div class="pc-alert-body">${_apEsc(f.message)}</div></div>`),
      ...rep.ansiFlags.map((f) => `<div class="pc-alert" data-tone="warning" role="note"><div class="pc-alert-title">ANSI Z765 bedroom / grade classification note</div><div class="pc-alert-body">${_apEsc(f.message)}</div></div>`)
    ].join("");

    const roomRowsHtml = rep.byRoom.map((rm) => `
      <tr>
        <td><strong>${_apEsc(rm.room)}</strong> <span class="pc-sheet-count">${rm.packageCount}</span></td>
        <td class="pc-num">${_apMoney(rm.diyCashCostUsd)}</td>
        <td class="pc-num">${_apMoney(rm.turnkeyContractorCostUsd)}</td>
        <td class="pc-num">${_apMoney(rm.liftLowUsd)} – ${_apMoney(rm.liftHighUsd)}</td>
        <td class="pc-num"><strong>${_apPct(rm.diyCashRoiPct)}</strong>${rm.diyHours > 0 ? `<div class="equip-meta">$${rm.impliedEquityPerDiyHourUsd.toFixed(0)}/hr (${rm.diyHours}h)</div>` : ""}</td>
        <td class="pc-num">${_apPct(rm.turnkeyRoiPct)}</td>
      </tr>
    `).join("") || `<tr><td colspan="6">No active renovation projects assigned to ${_apEsc(rep.activeStructure.name)}.</td></tr>`;

    const pkgRowsHtml = rep.packages.map((p) => {
      const ev = p.selectedEval;
      const tone = ev.basisClass === "PERSONAL_PROPERTY"
        ? "danger"
        : (ev.diyCashRoiPct >= 15 ? "ready" : (ev.diyCashRoiPct >= -10 ? "active" : "waiting"));
      const multiOptNote = p.optionEvaluations.length > 1
        ? `<div class="equip-meta" style="margin-top:4px;">Options compared: ${p.optionEvaluations.map((o) => `${_apEsc(o.optionName)} (DIY ${_apPct(o.diyCashRoiPct)} / GC ${_apPct(o.turnkeyRoiPct)})`).join(" · ")}</div>`
        : "";
      return `
        <div class="pc-item-row" style="flex-direction:column; align-items:stretch; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <strong>${_apEsc(p.projectTitle)}</strong>
                <span class="pc-status-tag">${_apEsc(p.roomOrZone)}</span>
                <span class="pc-state" data-tone="${tone}">${_apEsc(ev.mechanicLabel)}</span>
                ${p.status === "Deferred" ? `<span class="pc-state" data-tone="neutral">Paused (excluded)</span>` : ""}
              </div>
              <div class="equip-meta" style="margin-top:3px;">${_apEsc(ev.basisLabel)} · ${_apEsc(ev.rationale)}</div>
              ${multiOptNote}
            </div>
            <div style="text-align:right; font-variant-numeric:tabular-nums; flex-shrink:0;">
              <div>Est. lift: <strong>${_apMoney(ev.liftMidUsd)}</strong> <span class="equip-meta">(${_apMoney(ev.liftLowUsd)}–${_apMoney(ev.liftHighUsd)})</span></div>
              <div class="equip-meta">DIY Cash ${_apMoney(ev.diyCashCostUsd)} (<strong>${_apPct(ev.diyCashRoiPct)}</strong>${ev.diyHours > 0 ? ` · $${ev.impliedEquityPerDiyHourUsd.toFixed(0)}/hr` : ""}) · Turnkey GC ${_apMoney(ev.turnkeyContractorCostUsd)} (${_apPct(ev.turnkeyRoiPct)})</div>
            </div>
          </div>
        </div>`;
    }).join("") || `<div class="pc-sheet-empty">No projects assigned to ${_apEsc(rep.activeStructure.name)} yet. Switch the active building or add a project in the Project list tab.</div>`;

    return `
      <div class="pc-stack">
        <div class="pc-group-head">
          <div>
            <h2 class="pc-set-group-title">Form 1004 appraisal intake and renovation ROI</h2>
            <p class="pc-set-desc">Ingest a Fannie Mae Form 1004 / VA URAR appraisal PDF, decompose baseline value across land, outbuildings, ANSI GLA, and UAD C1–C6 / Q1–Q6 ratings, and compare DIY sweat-equity ROI against turnkey contractor ROI.</p>
          </div>
          <div class="pc-group-actions">
            <label class="pc-field" style="margin:0; min-width:176px;">
              <select class="build-select" aria-label="Active building for appraisal ROI" onchange="updateForm1004FieldUI('activeStructureId', this.value)">${structOpts}</select>
            </label>
            <label class="btn-secondary" style="cursor:pointer; display:inline-flex; align-items:center;">
              <span>Import Form 1004 PDF</span>
              <input type="file" accept=".pdf,.txt,application/pdf,text/plain" style="display:none;" onchange="ingestForm1004PdfOrTextFileUI(this)" />
            </label>
          </div>
        </div>

        <div class="pc-metric-strip">
          <div class="pc-metric-cell">
            <div class="pc-metric-lbl">Baseline appraisal</div>
            <div class="pc-metric-val pc-num">${_apMoney(b.appraisedValueUsd)}</div>
            <div class="pc-metric-sub">${_apEsc(b.uadCondition)} / ${_apEsc(b.uadQuality)}${b.effectiveDate ? ` · ${_apEsc(b.effectiveDate)}` : ""}</div>
          </div>
          <div class="pc-metric-cell">
            <div class="pc-metric-lbl">Projected value (mid)</div>
            <div class="pc-metric-val pc-num">${_apMoney(t.projectedAfterRepairValueMidUsd)}</div>
            <div class="pc-metric-sub">Lift ${_apMoney(t.liftLowUsd)} – ${_apMoney(t.liftHighUsd)}</div>
          </div>
          <div class="pc-metric-cell">
            <div class="pc-metric-lbl">DIY cash ROI</div>
            <div class="pc-metric-val pc-num">${_apPct(t.diyCashRoiPct)}</div>
            <div class="pc-metric-sub">${t.diyHours > 0 ? `$${t.impliedEquityPerDiyHourUsd.toFixed(0)}/hr across ${t.diyHours} DIY hrs` : `Cash spend ${_apMoney(t.diyCashCostUsd)}`}</div>
          </div>
          <div class="pc-metric-cell">
            <div class="pc-metric-lbl">Turnkey contractor ROI</div>
            <div class="pc-metric-val pc-num">${_apPct(t.turnkeyRoiPct)}</div>
            <div class="pc-metric-sub">GC equiv. ${_apMoney(t.turnkeyContractorCostUsd)}</div>
          </div>
        </div>

        ${alertsHtml}

        <div class="pc-set-card">
          <div class="pc-card-head">
            <h3 class="pc-card-title">URAR Form 1004 baseline decomposition${b.sourceFileName ? ` · ${_apEsc(b.sourceFileName)}` : ""}</h3>
            <span class="equip-meta">Site ${_apMoney(d.siteValueUsd)} · Outbuildings ${_apMoney(d.outbuildingsValueUsd)} · Dwelling base ${_apMoney(d.dwellingImprovementBaseUsd)}</span>
          </div>
          <div style="padding:14px 16px; display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:10px;">
            <label class="pc-field">Appraised value ($)<input type="number" step="1000" class="build-input pc-num" value="${b.appraisedValueUsd}" onchange="updateForm1004FieldUI('appraisedValueUsd', this.value)" /></label>
            <label class="pc-field">Effective date<input type="date" class="build-input" value="${_apEsc(b.effectiveDate)}" onchange="updateForm1004FieldUI('effectiveDate', this.value)" /></label>
            <label class="pc-field">UAD Condition<select class="build-select" onchange="updateForm1004FieldUI('uadCondition', this.value)">
              ${["C1", "C2", "C3", "C4", "C5", "C6"].map((c) => `<option value="${c}" ${b.uadCondition === c ? "selected" : ""}>${c} condition</option>`).join("")}
            </select></label>
            <label class="pc-field">UAD Quality<select class="build-select" onchange="updateForm1004FieldUI('uadQuality', this.value)">
              ${["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"].map((q) => `<option value="${q}" ${b.uadQuality === q ? "selected" : ""}>${q} quality</option>`).join("")}
            </select></label>
            <label class="pc-field">ANSI above-grade sq ft<input type="number" step="10" class="build-input pc-num" value="${b.ansiAboveGradeSqFt}" onchange="updateForm1004FieldUI('ansiAboveGradeSqFt', this.value)" /></label>
            <label class="pc-field">Below-grade total sq ft<input type="number" step="10" class="build-input pc-num" value="${b.belowGradeTotalSqFt}" onchange="updateForm1004FieldUI('belowGradeTotalSqFt', this.value)" /></label>
            <label class="pc-field">Below-grade finished sq ft<input type="number" step="10" class="build-input pc-num" value="${b.belowGradeFinishedSqFt}" onchange="updateForm1004FieldUI('belowGradeFinishedSqFt', this.value)" /></label>
            <label class="pc-field">Above-grade bedrooms<input type="number" min="0" step="1" class="build-input pc-num" value="${b.aboveGradeBedrooms}" onchange="updateForm1004FieldUI('aboveGradeBedrooms', this.value)" /></label>
            <label class="pc-field">Above-grade baths<input type="number" min="0" step="0.5" class="build-input pc-num" value="${b.aboveGradeBaths}" onchange="updateForm1004FieldUI('aboveGradeBaths', this.value)" /></label>
            <label class="pc-field">Site / acreage value ($)<input type="number" step="1000" class="build-input pc-num" value="${b.siteValueUsd}" onchange="updateForm1004FieldUI('siteValueUsd', this.value)" /></label>
            <label class="pc-field">Outbuildings value ($)<input type="number" step="1000" class="build-input pc-num" value="${b.outbuildingsValueUsd}" onchange="updateForm1004FieldUI('outbuildingsValueUsd', this.value)" /></label>
            <label class="pc-field">Comp GLA weight ($/sq ft)<input type="number" step="1" class="build-input pc-num" value="${b.compWeights.glaPerSqFtUsd}" onchange="updateForm1004FieldUI('cw.glaPerSqFtUsd', this.value)" /></label>
            <label class="pc-field">Bsmt finish ($/sq ft)<input type="number" step="1" class="build-input pc-num" value="${b.compWeights.basementFinishPerSqFtUsd}" onchange="updateForm1004FieldUI('cw.basementFinishPerSqFtUsd', this.value)" /></label>
            <label class="pc-field">Full bath grid adj ($)<input type="number" step="250" class="build-input pc-num" value="${b.compWeights.fullBathUsd}" onchange="updateForm1004FieldUI('cw.fullBathUsd', this.value)" /></label>
            <label class="pc-field">Garage / bay adj ($)<input type="number" step="250" class="build-input pc-num" value="${b.compWeights.garageOrBayUsd}" onchange="updateForm1004FieldUI('cw.garageOrBayUsd', this.value)" /></label>
            <label class="pc-field">Comp ceiling ($, 0=auto)<input type="number" step="5000" class="build-input pc-num" value="${b.compWeights.neighborhoodCeilingUsd}" onchange="updateForm1004FieldUI('cw.neighborhoodCeilingUsd', this.value)" /></label>
          </div>
          <details class="pc-form-card pc-appraisal-paste" style="margin:0 16px 14px;">
            <summary class="pc-form-summary"><span>Paste Form 1004 / URAR text excerpt</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
            <div class="pc-form-body">
              <label class="pc-field">Appraisal text or sales comparison summary
                <textarea rows="3" class="build-input" placeholder="Paste text from Form 1004 (e.g., Indicated Value by Sales Comparison: $410,000 · Effective Date: 2026-10-15 · GLA: 2,280 sq ft · UAD C3 / Q3 · Site Value: $95,000)"></textarea>
              </label>
              <div class="pc-form-actions">
                <button type="button" class="btn-secondary" onclick="parsePastedForm1004NotesUI(this)">Extract appraisal fields</button>
              </div>
            </div>
          </details>
        </div>

        <div class="pc-sheet">
          <div class="pc-sheet-hdr">
            <span class="pc-sheet-title">Room-by-room contributory value (${_apEsc(rep.activeStructure.name)})</span>
            <span class="equip-meta">${rep.excludedOtherStructuresCount > 0 ? `${rep.excludedOtherStructuresCount} project(s) on other structures excluded from this building view` : "Scoped strictly to selected structure"}</span>
          </div>
          <div style="overflow-x:auto; padding:4px 14px 12px;">
            <table class="cmp-table">
              <thead>
                <tr>
                  <th>Room / zone</th>
                  <th style="text-align:right;">DIY cash</th>
                  <th style="text-align:right;">Turnkey GC</th>
                  <th style="text-align:right;">Valuation range</th>
                  <th style="text-align:right;">DIY cash ROI</th>
                  <th style="text-align:right;">Turnkey ROI</th>
                </tr>
              </thead>
              <tbody>${roomRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <div class="pc-sheet">
          <div class="pc-sheet-hdr">
            <span class="pc-sheet-title">Work package valuation mechanics <span class="pc-sheet-count">${rep.packages.length}</span></span>
            ${t.personalPropertyExcludedUsd > 0 ? `<span class="pc-state" data-tone="waiting">${_apMoney(t.personalPropertyExcludedUsd)} movable personal property excluded ($0 appraisal lift)</span>` : `<span class="equip-meta">Real-estate capital basis vs personal property</span>`}
          </div>
          ${pkgRowsHtml}
        </div>
      </div>`;
  }

  // =========================================================================
  // PART 2: ST-0012 (ER-0003) — DRIVEWAY SNOW-PLOW MARKER ESTIMATOR & PLANNER
  // =========================================================================
  const DEFAULT_PLOW_MARKER_SETTINGS = {
    targetSpacingFt: 25,
    setbackFt: 1.0,
    pattern: "BOTH", // "BOTH" | "LEFT" | "RIGHT" | "STAGGERED"
    spareCount: 4,
    manualLengthFt: 150,
    manualWidthFt: 12,
    disabledDrivewayIds: []
  };

  function normalizePlowMarkerSettings(raw) {
    let obj = {};
    if (typeof raw === "string" && raw.trim()) {
      try { obj = JSON.parse(raw); } catch (_) { obj = {}; }
    } else if (raw && typeof raw === "object") {
      obj = raw;
    }
    const pat = ["BOTH", "LEFT", "RIGHT", "STAGGERED"].includes(String(obj.pattern || "").toUpperCase())
      ? String(obj.pattern).toUpperCase()
      : "BOTH";
    return {
      targetSpacingFt: Math.max(4, Math.min(200, Number(obj.targetSpacingFt ?? DEFAULT_PLOW_MARKER_SETTINGS.targetSpacingFt) || 25)),
      setbackFt: Math.max(0, Math.min(15, Number(obj.setbackFt ?? DEFAULT_PLOW_MARKER_SETTINGS.setbackFt) ?? 1.0)),
      pattern: pat,
      spareCount: Math.max(0, Math.min(200, Math.round(Number(obj.spareCount ?? DEFAULT_PLOW_MARKER_SETTINGS.spareCount) || 0))),
      manualLengthFt: Math.max(10, Math.min(10000, Number(obj.manualLengthFt ?? DEFAULT_PLOW_MARKER_SETTINGS.manualLengthFt) || 150)),
      manualWidthFt: Math.max(6, Math.min(60, Number(obj.manualWidthFt ?? DEFAULT_PLOW_MARKER_SETTINGS.manualWidthFt) || 12)),
      disabledDrivewayIds: Array.isArray(obj.disabledDrivewayIds) ? obj.disabledDrivewayIds.map(String) : []
    };
  }

  function getDrivewayPlowMarkerSettings(profInput) {
    const r = _apRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    return normalizePlowMarkerSettings(prof && prof.plowMarkerJson ? prof.plowMarkerJson : null);
  }

  function saveDrivewayPlowMarkerSettings(nextSettings, persistRemote = true) {
    const r = _apRoot();
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {};
    const clean = normalizePlowMarkerSettings(nextSettings);
    if (typeof r.setActivePropertyProfile === "function") {
      r.setActivePropertyProfile({ ...prof, plowMarkerJson: JSON.stringify(clean) }, persistRemote);
    }
    if (typeof r.sceneDirty !== "undefined") r.sceneDirty = true;
    if (typeof r.requestRender === "function") r.requestRender();
    return clean;
  }

  function extractDrivewayCandidates(siteFeaturesInput) {
    const r = _apRoot();
    const feats = Array.isArray(siteFeaturesInput)
      ? siteFeaturesInput
      : (typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : []);
    const candidates = [];

    feats.forEach((f, idx) => {
      if (!f || typeof f !== "object") return;
      const hay = `${f.kind || ""} ${f.name || ""}`.toLowerCase();
      const isDrive = /\b(drive|driveway|access\s+lane|access\s+road|lane|turnaround|apron)\b/.test(hay);
      if (!isDrive) return;

      const id = String(f.id || `DRV-${idx + 1}`);
      const name = String(f.name || `Driveway ${idx + 1}`);
      const rawPts = Array.isArray(f.points) ? f.points : [];

      if (rawPts.length >= 2) {
        const pts = rawPts.map((p) => (
          Array.isArray(p)
            ? { w: Number(p[0] || 0), n: Number(p[1] || 0) }
            : { w: Number((p && p.w) || 0), n: Number((p && p.n) || 0) }
        ));
        let len = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          len += Math.hypot(pts[i + 1].w - pts[i].w, pts[i + 1].n - pts[i].n);
        }
        if (len >= 1) {
          candidates.push({
            id,
            name,
            sourceType: "polyline",
            widthFt: Math.max(6, Number(f.widthFt || 12)),
            lengthFt: Number(len.toFixed(2)),
            centerline: pts
          });
        }
      } else {
        const cx = Number(f.xFt || 0);
        const cy = Number(f.yFt || 0);
        let rawW = Number(f.widthFt || 0);
        let rawL = Number(f.lengthFt || 0);
        if ((!rawW || !rawL) && f.dimsOrQty) {
          const dm = String(f.dimsOrQty).match(/(\d+(?:\.\d+)?)\s*['’]?\s*[x×]\s*(\d+(?:\.\d+)?)/i);
          if (dm) { rawW = Number(dm[1]); rawL = Number(dm[2]); }
        }
        const widthFt = Math.max(6, Math.min(rawW || 12, rawL || 12) || 12);
        const lengthFt = Math.max(10, Math.max(rawW || 0, rawL || 0) || 80);
        const alongWest = (rawW > rawL && rawL > 0);
        const centerline = alongWest
          ? [{ w: cx - lengthFt * 0.5, n: cy }, { w: cx + lengthFt * 0.5, n: cy }]
          : [{ w: cx, n: cy - lengthFt * 0.5 }, { w: cx, n: cy + lengthFt * 0.5 }];
        candidates.push({
          id,
          name,
          sourceType: "rectangle",
          widthFt,
          lengthFt: Number(lengthFt.toFixed(2)),
          centerline
        });
      }
    });

    return candidates;
  }

  function _subdividePolylineStations(centerline, targetSpacingFt) {
    const segs = [];
    let totalLen = 0;
    for (let i = 0; i < centerline.length - 1; i++) {
      const p0 = centerline[i];
      const p1 = centerline[i + 1];
      const dw = p1.w - p0.w;
      const dn = p1.n - p0.n;
      const segLen = Math.hypot(dw, dn);
      if (segLen > 1e-6) {
        segs.push({ p0, p1, dw, dn, segLen, tw: dw / segLen, tn: dn / segLen, cumStart: totalLen, cumEnd: totalLen + segLen });
        totalLen += segLen;
      }
    }
    if (totalLen <= 1e-6 || segs.length === 0) {
      return { totalLengthFt: 0, intervals: 0, exactIntervalFt: 0, stations: [] };
    }
    const intervals = Math.max(1, Math.round(totalLen / Math.max(1, targetSpacingFt)));
    const exactIntervalFt = totalLen / intervals;
    const stations = [];

    for (let k = 0; k <= intervals; k++) {
      const dist = k === intervals ? totalLen : k * exactIntervalFt;
      let segIdx = segs.findIndex((sg) => dist <= sg.cumEnd + 1e-7);
      if (segIdx < 0) segIdx = segs.length - 1;
      const sg = segs[segIdx];
      const localT = sg.segLen > 0 ? Math.max(0, Math.min(1, (dist - sg.cumStart) / sg.segLen)) : 0;
      const cw = sg.p0.w + sg.dw * localT;
      const cn = sg.p0.n + sg.dn * localT;

      // Smooth tangent across interior bend vertices for mitered outward normals
      let tw = sg.tw;
      let tn = sg.tn;
      if (localT <= 1e-4 && segIdx > 0) {
        const prev = segs[segIdx - 1];
        const aw = prev.tw + sg.tw;
        const an = prev.tn + sg.tn;
        const al = Math.hypot(aw, an);
        if (al > 1e-5) { tw = aw / al; tn = an / al; }
      } else if (localT >= 1 - 1e-4 && segIdx < segs.length - 1) {
        const nxt = segs[segIdx + 1];
        const aw = sg.tw + nxt.tw;
        const an = sg.tn + nxt.tn;
        const al = Math.hypot(aw, an);
        if (al > 1e-5) { tw = aw / al; tn = an / al; }
      }

      // In ParcelCraft local coordinates (w = Westing, n = Northing),
      // Easting E = -w, Northing N = n. Forward tangent in (E,N) is (-tw, tn).
      // Rotating +90 deg CCW in (E,N) yields Left = (-tn, -tw) -> in (w,n): (+tn, -tw).
      stations.push({
        stationIndex: k,
        stationFt: Number(dist.toFixed(2)),
        centerW: cw,
        centerN: cn,
        leftNw: tn,
        leftNn: -tw
      });
    }

    return {
      totalLengthFt: Number(totalLen.toFixed(2)),
      intervals,
      exactIntervalFt: Number(exactIntervalFt.toFixed(2)),
      stations
    };
  }

  function computeDrivewayPlowMarkerPlan(siteFeaturesInput, settingsInput) {
    const cfg = normalizePlowMarkerSettings(settingsInput !== undefined ? settingsInput : getDrivewayPlowMarkerSettings());
    const allCandidates = extractDrivewayCandidates(siteFeaturesInput);
    const disabledSet = new Set(cfg.disabledDrivewayIds);

    let activeDriveways = allCandidates.filter((d) => !disabledSet.has(d.id));
    let usedManualFallback = false;

    if (allCandidates.length === 0) {
      usedManualFallback = true;
      activeDriveways = [{
        id: "MANUAL-DRV",
        name: "Manual driveway length",
        sourceType: "manual",
        widthFt: cfg.manualWidthFt,
        lengthFt: cfg.manualLengthFt,
        centerline: [{ w: 0, n: 0 }, { w: 0, n: cfg.manualLengthFt }]
      }];
    }

    const stakes = [];
    let totalLinearFt = 0;
    let baseMarkersCount = 0;

    const drivewaySummaries = activeDriveways.map((drv) => {
      const sub = _subdividePolylineStations(drv.centerline, cfg.targetSpacingFt);
      const offsetFt = drv.widthFt * 0.5 + cfg.setbackFt;
      let drvMarkerCount = 0;

      sub.stations.forEach((st) => {
        const sides = [];
        if (cfg.pattern === "BOTH") {
          sides.push("Left", "Right");
        } else if (cfg.pattern === "LEFT") {
          sides.push("Left");
        } else if (cfg.pattern === "RIGHT") {
          sides.push("Right");
        } else {
          sides.push(st.stationIndex % 2 === 0 ? "Left" : "Right");
        }

        sides.forEach((side) => {
          const sign = side === "Left" ? 1 : -1;
          const stakeW = Number((st.centerW + sign * st.leftNw * offsetFt).toFixed(2));
          const stakeN = Number((st.centerN + sign * st.leftNn * offsetFt).toFixed(2));
          stakes.push({
            drivewayId: drv.id,
            drivewayName: drv.name,
            stationIndex: st.stationIndex,
            stationFt: st.stationFt,
            side,
            w: stakeW,
            n: stakeN
          });
          drvMarkerCount++;
        });
      });

      totalLinearFt += sub.totalLengthFt;
      baseMarkersCount += drvMarkerCount;

      return {
        id: drv.id,
        name: drv.name,
        sourceType: drv.sourceType,
        widthFt: drv.widthFt,
        lengthFt: sub.totalLengthFt,
        intervals: sub.intervals,
        exactIntervalFt: sub.exactIntervalFt,
        stationCount: sub.stations.length,
        markerCount: drvMarkerCount,
        centerline: drv.centerline
      };
    });

    return {
      settings: cfg,
      candidates: allCandidates.map((c) => ({ ...c, enabled: !disabledSet.has(c.id) })),
      driveways: drivewaySummaries,
      usedManualFallback,
      totalLinearFt: Number(totalLinearFt.toFixed(2)),
      baseMarkersCount,
      spareCount: cfg.spareCount,
      totalMarkersRequired: baseMarkersCount + cfg.spareCount,
      stakes
    };
  }

  function emit3dDrivewayPlowMarkers(mb, hudSink) {
    const r = _apRoot();
    if (!mb || typeof mb.addRotBoxWN !== "function") return 0;
    if (typeof r.state !== "undefined" && r.state && r.state.layers && r.state.layers.plowMarkers === false) {
      return 0;
    }
    const feats = Array.isArray(r.__activePropertySiteFeatures)
      ? r.__activePropertySiteFeatures
      : (typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : []);
    const candidates = extractDrivewayCandidates(feats);
    if (candidates.length === 0) return 0;

    const plan = computeDrivewayPlowMarkerPlan(feats, getDrivewayPlowMarkerSettings());
    const matFlat = (typeof r.MAT !== "undefined" && r.MAT && r.MAT.FLAT !== undefined) ? r.MAT.FLAT : 0;
    plan.stakes.forEach((sk) => {
      // 42-inch high-visibility safety-orange fiberglass shaft + 6-inch silver reflective collar
      mb.addRotBoxWN(sk.w, sk.n, 0.18, 0.18, 0.0, 3.5, 0, "#ea580c", 1.0, 0.5, null, 2, matFlat);
      mb.addRotBoxWN(sk.w, sk.n, 0.22, 0.22, 3.5, 4.0, 0, "#f8fafc", 1.0, 0.85, null, 2, matFlat);
    });
    if (hudSink && plan.stakes.length > 0) {
      const first = plan.stakes[0];
      hudSink.push({
        id: "plow_markers_hud",
        text: `Plow Stakes (${plan.baseMarkersCount})`,
        sub: `${plan.driveways[0] ? plan.driveways[0].exactIntervalFt : plan.settings.targetSpacingFt}' even spacing`,
        x: -first.w,
        y: first.n,
        z: 4.8,
        kind: "civil"
      });
    }
    return plan.stakes.length;
  }

  function buildPlowMarker2dSvg(plan) {
    const svgW = 540;
    const svgH = 210;
    const pad = 26;
    const allPts = [];
    plan.driveways.forEach((d) => d.centerline.forEach((p) => allPts.push({ x: -p.w, y: p.n })));
    plan.stakes.forEach((s) => allPts.push({ x: -s.w, y: s.n }));
    if (allPts.length === 0) {
      return `<div class="pc-sheet-empty">Select at least one driveway above to preview stake placement.</div>`;
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    allPts.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
    const spanX = Math.max(20, maxX - minX);
    const spanY = Math.max(20, maxY - minY);
    const scale = Math.min((svgW - pad * 2) / spanX, (svgH - pad * 2) / spanY);
    const ox = (svgW - spanX * scale) * 0.5;
    const oy = (svgH - spanY * scale) * 0.5;
    const sx = (x) => ox + (x - minX) * scale;
    const sy = (y) => svgH - (oy + (y - minY) * scale);

    const ribbons = plan.driveways.map((d) => {
      const ptsStr = d.centerline.map((p) => `${sx(-p.w).toFixed(1)},${sy(p.n).toFixed(1)}`).join(" ");
      const strokeW = Math.max(5, Math.min(28, d.widthFt * scale));
      return `<polyline points="${ptsStr}" fill="none" stroke="#94a3b8" stroke-opacity="0.45" stroke-width="${strokeW.toFixed(1)}" stroke-linecap="butt" stroke-linejoin="round" />
              <polyline points="${ptsStr}" fill="none" stroke="#475569" stroke-width="1.4" stroke-dasharray="4,4" />`;
    }).join("");

    const labelStep = Math.max(1, Math.ceil(plan.stakes.length / 12));
    const dots = plan.stakes.map((sk, idx) => {
      const cx = sx(-sk.w).toFixed(1);
      const cy = sy(sk.n).toFixed(1);
      const fill = sk.side === "Left" ? "#ea580c" : "#0284c7";
      const showLbl = (idx % labelStep === 0) || idx === plan.stakes.length - 1;
      const lbl = showLbl
        ? `<text x="${(Number(cx) + (sk.side === "Left" ? -5 : 5)).toFixed(1)}" y="${(Number(cy) - 5).toFixed(1)}" text-anchor="${sk.side === "Left" ? "end" : "start"}" font-size="9.5" fill="var(--foreground)">${Math.round(sk.stationFt)}'</text>`
        : "";
      return `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${fill}" stroke="#ffffff" stroke-width="1" />${lbl}`;
    }).join("");

    return `<svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="200" role="img" aria-label="2D driveway snow-plow stake placement diagram">
      ${ribbons}
      ${dots}
      <g transform="translate(${svgW - 22}, 24)">
        <polygon points="0,-10 4,4 0,1 -4,4" fill="var(--foreground)" />
        <text y="13" text-anchor="middle" font-size="9.5" fill="var(--foreground)">N</text>
      </g>
    </svg>`;
  }

  function buildPrintablePlowMarkerScheduleHtml(planInput) {
    const r = _apRoot();
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {};
    const plan = planInput || computeDrivewayPlowMarkerPlan();
    const today = new Date().toISOString().slice(0, 10);
    const rows = plan.stakes.map((sk, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${_apEsc(sk.drivewayName)}</td>
        <td><strong>Station ${sk.stationFt.toFixed(1)}'</strong></td>
        <td>${_apEsc(sk.side)} edge</td>
        <td style="text-align:right;">${sk.w.toFixed(1)}' W</td>
        <td style="text-align:right;">${sk.n.toFixed(1)}' N</td>
      </tr>`).join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Driveway Snow-Plow Stake Schedule — ${_apEsc(prof.name || "Property")}</title>
<style>
  @page { size: letter; margin: 0.5in; }
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; margin: 20px; line-height: 1.4; }
  .hdr { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #0f172a; padding-bottom:8px; margin-bottom:12px; }
  .kpis { display:grid; grid-template-columns:repeat(4, 1fr); gap:10px; margin-bottom:14px; }
  .card { border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px; font-size:12px; }
  table { width:100%; border-collapse:collapse; font-size:12px; }
  th, td { border:1px solid #cbd5e1; padding:5px 8px; text-align:left; }
  th { background:#f1f5f9; }
  @media print { .no-print { display:none !important; } body { margin:0; } }
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1 style="margin:0; font-size:18px;">Driveway Snow-Plow Marker Field Installation Schedule</h1>
      <div style="font-size:12px; color:#334155;">${_apEsc(prof.name || "Property")} · Prepared ${today}</div>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:7px 12px; cursor:pointer;">Print / save PDF</button>
  </div>
  <div class="kpis">
    <div class="card"><div>Total Driveway Length</div><strong>${plan.totalLinearFt.toFixed(1)} ft</strong></div>
    <div class="card"><div>Exact Even Spacing</div><strong>${plan.driveways[0] ? plan.driveways[0].exactIntervalFt.toFixed(2) : plan.settings.targetSpacingFt} ft</strong></div>
    <div class="card"><div>Outward Edge Setback</div><strong>${plan.settings.setbackFt.toFixed(1)} ft</strong> (${_apEsc(plan.settings.pattern)})</div>
    <div class="card"><div>Total Stakes to Purchase</div><strong>${plan.totalMarkersRequired}</strong> (${plan.baseMarkersCount} placed + ${plan.spareCount} spares)</div>
  </div>
  <table>
    <thead><tr><th>#</th><th>Driveway</th><th>Station Distance</th><th>Side</th><th style="text-align:right;">Westing</th><th style="text-align:right;">Northing</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
  }

  function exportPrintablePlowMarkerScheduleUI() {
    const r = _apRoot();
    const plan = computeDrivewayPlowMarkerPlan();
    const html = buildPrintablePlowMarkerScheduleHtml(plan);
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Plow_Marker_Schedule_${today}.html`;
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, html, "text/html", "Utilities");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Staking Schedule Ready", fname, { hideFileActions: true });
    }
    return { filename: fname, html };
  }

  function updatePlowMarkerFieldUI(field, val) {
    const r = _apRoot();
    const cur = getDrivewayPlowMarkerSettings();
    if (field === "pattern") {
      cur.pattern = String(val || "BOTH").toUpperCase();
    } else {
      cur[field] = Number(val);
    }
    saveDrivewayPlowMarkerSettings(cur, true);
    if (typeof r.renderEngCadModal === "function") r.renderEngCadModal();
    if (typeof r.renderUtilitiesModal === "function" && typeof r.getUtilitiesTab === "function" && r.getUtilitiesTab() === "calculators") {
      r.renderUtilitiesModal();
    }
  }

  function togglePlowMarkerDrivewayUI(drivewayId, enabled) {
    const r = _apRoot();
    const cur = getDrivewayPlowMarkerSettings();
    const set = new Set(cur.disabledDrivewayIds);
    if (enabled) set.delete(String(drivewayId));
    else set.add(String(drivewayId));
    cur.disabledDrivewayIds = Array.from(set);
    saveDrivewayPlowMarkerSettings(cur, true);
    if (typeof r.renderEngCadModal === "function") r.renderEngCadModal();
    if (typeof r.renderUtilitiesModal === "function" && typeof r.getUtilitiesTab === "function" && r.getUtilitiesTab() === "calculators") {
      r.renderUtilitiesModal();
    }
  }

  function renderDrivewayPlowMarkerCardHtml() {
    const plan = computeDrivewayPlowMarkerPlan();
    const cfg = plan.settings;
    const exactSummary = plan.driveways.length === 1
      ? `${plan.driveways[0].exactIntervalFt.toFixed(2)} ft even interval`
      : `${plan.driveways.length} active segments`;

    const selectorHtml = plan.candidates.length > 0
      ? `<div style="display:flex; flex-wrap:wrap; gap:10px; padding:10px 16px; border-bottom:1px solid var(--border-subtle); background:var(--surface-subtle);">
          <span style="font-size:var(--text-xs); font-weight:600; color:var(--muted-foreground);">Saved driveways:</span>
          ${plan.candidates.map((c) => `
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:var(--text-xs); cursor:pointer;">
              <input type="checkbox" ${c.enabled ? "checked" : ""} onchange="togglePlowMarkerDrivewayUI('${_apEsc(c.id)}', this.checked)" />
              <span>${_apEsc(c.name)} (${Math.round(c.lengthFt)}' × ${Math.round(c.widthFt)}')</span>
            </label>`).join("")}
        </div>`
      : `<div style="padding:10px 16px; border-bottom:1px solid var(--border-subtle); background:var(--surface-subtle); display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; align-items:end;">
          <div class="equip-meta">No drawn driveway found on this property yet — enter manual driveway dimensions below or draw a driveway on the 3D map.</div>
          <label class="pc-field">Manual driveway length (ft)<input type="number" min="10" step="5" class="build-input pc-num" value="${cfg.manualLengthFt}" onchange="updatePlowMarkerFieldUI('manualLengthFt', this.value)" /></label>
          <label class="pc-field">Driveway width (ft)<input type="number" min="6" step="1" class="build-input pc-num" value="${cfg.manualWidthFt}" onchange="updatePlowMarkerFieldUI('manualWidthFt', this.value)" /></label>
        </div>`;

    const perDrvMeta = plan.driveways.map((d) =>
      `${_apEsc(d.name)}: ${d.lengthFt.toFixed(1)} ft · ${d.exactIntervalFt.toFixed(2)} ft spacing · ${d.markerCount} stakes`
    ).join(" · ");

    const tableRows = plan.stakes.slice(0, 80).map((sk, i) => `
      <tr>
        <td class="pc-num">${i + 1}</td>
        <td>${_apEsc(sk.drivewayName)}</td>
        <td class="pc-num"><strong>Station ${sk.stationFt.toFixed(1)}'</strong></td>
        <td>${_apEsc(sk.side)}</td>
        <td class="pc-num" style="text-align:right;">${sk.w.toFixed(1)}' W</td>
        <td class="pc-num" style="text-align:right;">${sk.n.toFixed(1)}' N</td>
      </tr>`).join("");

    return `
      <div class="pc-set-card">
        <div class="pc-card-head">
          <div>
            <h3 class="pc-card-title">Driveway snow-plow marker estimator and placement planner</h3>
            <p class="pc-set-desc" style="margin:2px 0 0;">Evenly subdivides your driveway centerline so reflective stakes line up from entrance to end without short leftover gaps, and previews stakes in 3D View.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="pc-state" data-tone="ready">${plan.totalMarkersRequired} stakes total (${_apEsc(exactSummary)})</span>
            <button type="button" class="btn-secondary" onclick="exportPrintablePlowMarkerScheduleUI()">Print staking schedule</button>
          </div>
        </div>
        ${selectorHtml}
        <div style="padding:14px 16px; display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px; align-items:start;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <label class="pc-field">Target spacing (ft)<input type="number" min="4" max="200" step="1" class="build-input pc-num" value="${cfg.targetSpacingFt}" onchange="updatePlowMarkerFieldUI('targetSpacingFt', this.value)" /></label>
            <label class="pc-field">Edge setback (ft)<input type="number" min="0" max="15" step="0.5" class="build-input pc-num" value="${cfg.setbackFt}" onchange="updatePlowMarkerFieldUI('setbackFt', this.value)" /></label>
            <label class="pc-field">Placement pattern<select class="build-select" onchange="updatePlowMarkerFieldUI('pattern', this.value)">
              <option value="BOTH" ${cfg.pattern === "BOTH" ? "selected" : ""}>Both edges</option>
              <option value="LEFT" ${cfg.pattern === "LEFT" ? "selected" : ""}>Left edge only</option>
              <option value="RIGHT" ${cfg.pattern === "RIGHT" ? "selected" : ""}>Right edge only</option>
              <option value="STAGGERED" ${cfg.pattern === "STAGGERED" ? "selected" : ""}>Staggered</option>
            </select></label>
            <label class="pc-field">Corner / spare stakes<input type="number" min="0" max="200" step="1" class="build-input pc-num" value="${cfg.spareCount}" onchange="updatePlowMarkerFieldUI('spareCount', this.value)" /></label>
            <div style="grid-column:span 2; padding:10px 12px; border-radius:8px; background:var(--surface-subtle); border:1px solid var(--border-subtle);">
              <dl class="pc-facts">
                <div><dt>Driveway length</dt><dd class="pc-num">${plan.totalLinearFt.toFixed(1)} ft</dd></div>
                <div><dt>Placed stakes</dt><dd class="pc-num">${plan.baseMarkersCount}</dd></div>
                <div><dt>Spares</dt><dd class="pc-num">${plan.spareCount}</dd></div>
                <div><dt>Buy count</dt><dd class="pc-num"><strong>${plan.totalMarkersRequired}</strong></dd></div>
              </dl>
              ${perDrvMeta ? `<div class="equip-meta" style="margin-top:6px;">${perDrvMeta}</div>` : ""}
            </div>
          </div>
          <div style="border:1px solid var(--border-subtle); border-radius:8px; background:var(--surface-subtle); padding:8px;">
            ${buildPlowMarker2dSvg(plan)}
            <div class="equip-meta" style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:2px 6px;">
              <span>Orange = Left edge · Blue = Right edge</span>
              <span>Toggle 3D stakes in 3D View &rarr; Layers</span>
            </div>
          </div>
        </div>
        <details class="pc-form-card" style="margin:0 16px 14px;">
          <summary class="pc-form-summary"><span>Station-distance field placement schedule (${plan.stakes.length} stakes)</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
          <div class="pc-form-body" style="overflow-x:auto;">
            <table class="cmp-table">
              <thead><tr><th>#</th><th>Driveway</th><th>Station</th><th>Side</th><th style="text-align:right;">Westing</th><th style="text-align:right;">Northing</th></tr></thead>
              <tbody>${tableRows || `<tr><td colspan="6">No stakes generated.</td></tr>`}</tbody>
            </table>
          </div>
        </details>
      </div>`;
  }

  const api = {
    // ST-0011 (ER-0002)
    UAD_CONDITION_DESCRIPTIONS,
    UAD_QUALITY_DESCRIPTIONS,
    DEFAULT_FORM_1004_BASELINE,
    normalizeForm1004Baseline,
    getForm1004AppraisalBaseline,
    saveForm1004AppraisalBaseline,
    parseForm1004AppraisalText,
    decomposeBaselineValuation,
    classifyWorkPackageValuationMechanics,
    evaluatePortfolioAppraisalRoi,
    ingestForm1004PdfOrTextFileUI,
    updateForm1004FieldUI,
    parsePastedForm1004NotesUI,
    renderForm1004AppraisalRoiViewHtml,
    // ST-0012 (ER-0003)
    DEFAULT_PLOW_MARKER_SETTINGS,
    normalizePlowMarkerSettings,
    getDrivewayPlowMarkerSettings,
    saveDrivewayPlowMarkerSettings,
    extractDrivewayCandidates,
    computeDrivewayPlowMarkerPlan,
    emit3dDrivewayPlowMarkers,
    buildPlowMarker2dSvg,
    buildPrintablePlowMarkerScheduleHtml,
    exportPrintablePlowMarkerScheduleUI,
    updatePlowMarkerFieldUI,
    togglePlowMarkerDrivewayUI,
    renderDrivewayPlowMarkerCardHtml
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcAppraisalPlowApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcAppraisalPlowApi = api;
  }
})();
