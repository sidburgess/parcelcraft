// ============================================================================
// PART 1B: FIRST-RUN SETUP WIZARD, SIMPLE/PRO UX MODE, CHECKLIST & MAP PLACEMENT
// ============================================================================

const UX_MODE_STORAGE_KEY = "parcelcraft_ux_mode_v1";
const TEXT_SCALE_STORAGE_KEY = "parcelcraft_text_scale_v1";
const ONBOARDING_DONE_KEY = "parcelcraft_onboarding_done_v1";
const CHECKLIST_HIDDEN_KEY = "parcelcraft_checklist_hidden_v1";
const MAP_PLACE_DONE_KEY = "parcelcraft_map_place_done_v1";

const CLIMATE_PRESETS = {
  northern: {
    id: "northern",
    label: "Northern Heavy Snow",
    summary: "Deep winters, heavy roof snow (70 psf) & 48\" frost footings",
    snowPsf: 70,
    frostIn: 48,
    frostFreeStartMonth: 5,
    frostFreeEndMonth: 10
  },
  moderate: {
    id: "moderate",
    label: "Four-Season Moderate",
    summary: "Balanced mid-latitude climate (35 psf snow, 36\" frost footings)",
    snowPsf: 35,
    frostIn: 36,
    frostFreeStartMonth: 4,
    frostFreeEndMonth: 10
  },
  mild: {
    id: "mild",
    label: "Mild / Southern",
    summary: "Warm climate with light frost (15 psf load, 12\" footings)",
    snowPsf: 15,
    frostIn: 12,
    frostFreeStartMonth: 3,
    frostFreeEndMonth: 11
  }
};

const LOT_SIZE_PRESETS = {
  "1ac": { id: "1ac", label: "1 Acre", acreage: 1.0, widthFt: 210, depthFt: 210, sub: "210' × 210' homestead" },
  "5ac": { id: "5ac", label: "5 Acres", acreage: 5.0, widthFt: 460, depthFt: 470, sub: "460' × 470' small acreage" },
  "20ac": { id: "20ac", label: "20 Acres", acreage: 20.0, widthFt: 930, depthFt: 930, sub: "930' × 930' rural parcel" },
  "40ac": { id: "40ac", label: "40+ Acres", acreage: 40.0, widthFt: 1320, depthFt: 1320, sub: "1,320' × 1,320' estate / farm" }
};

const STARTER_BUILDING_TEMPLATES = {
  house: {
    key: "house",
    id: "STR-RES-1",
    code: "STR-01",
    name: "Main House",
    category: "Residence",
    widthFt: 48,
    lengthFt: 32,
    eaveFt: 9,
    ridgeFt: 16,
    wallColor: "#e2e8f0",
    roofColor: "#334155",
    hasBasement: true,
    basementDepthFt: 8,
    constructionType: "Wood Frame"
  },
  garage: {
    key: "garage",
    id: "STR-GAR-1",
    code: "STR-02",
    name: "Detached Garage",
    category: "Outbuildings",
    widthFt: 24,
    lengthFt: 28,
    eaveFt: 9,
    ridgeFt: 15,
    wallColor: "#cbd5e1",
    roofColor: "#334155",
    hasBasement: false,
    basementDepthFt: 0,
    constructionType: "Wood Frame"
  },
  barn: {
    key: "barn",
    id: "STR-BARN-1",
    code: "STR-03",
    name: "Pole Barn / Shop",
    category: "Outbuildings",
    widthFt: 40,
    lengthFt: 60,
    eaveFt: 12,
    ridgeFt: 20,
    wallColor: "#991b1b",
    roofColor: "#f8fafc",
    hasBasement: false,
    basementDepthFt: 0,
    constructionType: "Pole Barn"
  },
  shed: {
    key: "shed",
    id: "STR-SHED-1",
    code: "STR-04",
    name: "Garden Shed",
    category: "Outbuildings",
    widthFt: 12,
    lengthFt: 16,
    eaveFt: 8,
    ridgeFt: 11,
    wallColor: "#7c2d12",
    roofColor: "#475569",
    hasBasement: false,
    basementDepthFt: 0,
    constructionType: "Skid / Shelter"
  }
};

let _onbStep = 0; // 0: Welcome, 1: Land & Climate, 2: Buildings, 3: Launch Summary
let _onbChecklistExpanded = false;
let _onbDraft = {
  mode: "new",
  landMode: "preset",
  name: "",
  address: "",
  owners: "",
  lotKey: "5ac",
  climateKey: "moderate",
  buildings: ["house", "garage"],
  deedText: "",
  deedScanStatus: ""
};

const _ONB_SAMPLE_METES = [
  "Commencing at the Southeast corner of Section 14, T10N, R4W; thence N 00° 00' 00\" E, 330.00 feet to the Point of Beginning (POB);",
  "thence N 89° 45' 12\" E, 660.00 feet;",
  "thence S 00° 14' 48\" E, 330.00 feet;",
  "thence S 89° 45' 12\" W, 660.00 feet;",
  "thence N 00° 14' 48\" W, 330.00 feet to the Point of Beginning."
].join("\n");

const _ONB_SAMPLE_PLSS = "The South 1/2 of the Northeast 1/4 of the Northwest 1/4 of Section 14, T10N, R4W, containing 20.00 acres, more or less.";

function _onbRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _onbEsc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------- A. Simple vs Pro UX Mode ----------
function getUxMode() {
  const root = _onbRoot();
  if (root.__parcelCraftUxMode === "pro" || root.__parcelCraftUxMode === "simple") {
    return root.__parcelCraftUxMode;
  }
  try {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem(UX_MODE_STORAGE_KEY) : null;
    if (saved === "pro" || saved === "simple") {
      root.__parcelCraftUxMode = saved;
      return saved;
    }
  } catch (e) {}
  return "simple";
}

function applyUxModeToDom(mode) {
  const cleanMode = mode === "pro" ? "pro" : "simple";
  const isSimple = cleanMode === "simple";
  if (typeof document === "undefined") return cleanMode;
  const docEl = document.documentElement;
  if (docEl && docEl.classList) {
    docEl.classList.toggle("ux-simple", isSimple);
  }
  const btn = document.getElementById("btn-ux-mode");
  if (btn) {
    btn.textContent = isSimple ? "Simple" : "Pro";
    btn.style.borderColor = "";
    btn.style.color = "";
  }
  const sel = document.getElementById("set-ux-mode");
  if (sel) sel.value = cleanMode;

  const railLabels = {
    "tab-btn-dashboard": "Home",
    "ws-btn-3d": "3D View",
    "tab-btn-portfolio": "Projects",
    "tab-btn-utilities": "Utilities",
    "tab-btn-gaps": "Library",
    "tab-btn-property": "Property",
    "tab-btn-guides": "Help",
    "tab-btn-settings": "Settings"
  };
  Object.entries(railLabels).forEach(([id, txt]) => {
    const lbl = document.getElementById(id)?.querySelector?.(".rail-lbl");
    if (lbl) lbl.textContent = txt;
  });

  const topLabels = {
    "btn-tree-top": isSimple ? "Items" : "Objects",
    "lens-bim": isSimple ? "Model" : "Structure",
    "lens-photo": "Realistic",
    "btn-mep-xray": isSimple ? "Pipes & Wires" : "X-Ray",
    "btn-inspector-toggle": "Details"
  };
  Object.entries(topLabels).forEach(([id, txt]) => {
    const el = document.getElementById(id);
    if (el) {
      const span = el.querySelector?.("span");
      if (span) span.textContent = txt;
      else el.textContent = txt;
    }
  });

  const inspLabels = {
    "itab-specs": isSimple ? "Details" : "Specs",
    "itab-asm": isSimple ? "Materials" : "Assembly",
    "itab-mep": isSimple ? "Utilities" : "MEP",
    "itab-gaps": isSimple ? "Checklist" : "Gaps"
  };
  Object.entries(inspLabels).forEach(([id, txt]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  });

  const drawerLabels = {
    "layers-storey-title": isSimple ? "Floor cutaway" : "Architectural Storey / Cut",
    "lvl-cut-top": isSimple ? "Wall top" : "T.O.P.",
    "lvl-cut-l1": isSimple ? "Main floor" : "L1 (4')",
    "lvl-cut-grade": isSimple ? "Ground" : "Grade",
    "lvl-cut-b1": isSimple ? "Basement" : "B1 (-8')",
    "lbl-roof-xray": isSimple ? "See through roof" : "Translucent Roof X-Ray",
    "planner-tab-scenarios": isSimple ? "Options" : "Scenarios",
    "planner-tab-build": isSimple ? "Draw tools" : "Build modes",
    "scen-view-as-built": isSimple ? "Existing" : "As-Built",
    "scen-view-proposed": isSimple ? "Planned" : "Proposed",
    "scen-view-diff": isSimple ? "Changes" : "Diff",
    "scen-phase-Phase1": isSimple ? "Stage 1" : "P1",
    "scen-phase-Phase2": isSimple ? "Stage 2" : "P2",
    "scen-phase-Phase3": isSimple ? "Stage 3" : "P3",
    "btn-scen-bom": isSimple ? "Parts CSV" : "BOM CSV"
  };
  Object.entries(drawerLabels).forEach(([id, txt]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  });

  const fpLvlSel = document.getElementById("fp-level-select");
  if (fpLvlSel && fpLvlSel.options) {
    const fpMap = {
      L1: isSimple ? "Main Floor" : "Main Floor (L1)",
      L2: isSimple ? "Second Floor" : "Second Floor (L2)",
      ATTIC: "Attic / Loft",
      B1: isSimple ? "Basement" : "Basement (B1)",
      GARAGE: "Garage"
    };
    Array.from(fpLvlSel.options).forEach((opt) => {
      if (opt && fpMap[opt.value]) opt.textContent = fpMap[opt.value];
    });
  }

  const regLbl = document.getElementById("prop-registry-label");
  if (regLbl) {
    regLbl.textContent = "";
  }

  const treeLensLabels = {
    "ot-lens-assembly": isSimple ? "Rooms" : "Assembly",
    "ot-lens-similar": isSimple ? "Parts" : "BOM",
    "ot-lens-clashes": isSimple ? "Checks" : "Clashes",
    "ot-lens-verify": isSimple ? "Photos" : "Verify"
  };
  Object.entries(treeLensLabels).forEach(([id, txt]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  });
  return cleanMode;
}

function getTextScale() {
  const root = _onbRoot();
  if (root.__parcelCraftTextScale === "large" || root.__parcelCraftTextScale === "standard") {
    return root.__parcelCraftTextScale;
  }
  try {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem(TEXT_SCALE_STORAGE_KEY) : null;
    if (saved === "large" || saved === "standard") {
      root.__parcelCraftTextScale = saved;
      return saved;
    }
  } catch (e) {}
  return "standard";
}

function applyTextScaleToDom(scale) {
  const clean = scale === "large" ? "large" : "standard";
  if (typeof document !== "undefined") {
    document.documentElement?.classList?.toggle("text-large", clean === "large");
    const sel = document.getElementById("set-text-scale");
    if (sel) sel.value = clean;
  }
  return clean;
}

function setTextScaleUI(scale) {
  const clean = scale === "large" ? "large" : "standard";
  _onbRoot().__parcelCraftTextScale = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(TEXT_SCALE_STORAGE_KEY, clean);
  } catch (e) {}
  applyTextScaleToDom(clean);
  return clean;
}

function setUxMode(mode) {
  const clean = mode === "pro" ? "pro" : "simple";
  const root = _onbRoot();
  root.__parcelCraftUxMode = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(UX_MODE_STORAGE_KEY, clean);
  } catch (e) {}
  applyUxModeToDom(clean);
  const ws = typeof getActiveWorkspace === "function" ? getActiveWorkspace() : "3d";
  try {
    if (ws === "home" && typeof renderDashboardModal === "function") renderDashboardModal();
    else if (ws === "projects" && typeof renderWbsPortfolioModal === "function") renderWbsPortfolioModal();
    else if (ws === "utilities" && typeof renderUtilitiesModal === "function") renderUtilitiesModal();
    else if (ws === "library" && typeof renderFieldDocsModal === "function") renderFieldDocsModal();
    else if (ws === "properties" && typeof renderPropertyHubModal === "function") renderPropertyHubModal();
    if (typeof renderPlannerPane === "function") renderPlannerPane();
    if (typeof syncInspector === "function" && typeof state !== "undefined" && state.inspectorOpen) syncInspector();
    if (typeof requestRender === "function") requestRender();
  } catch (e) {}
  if (typeof root.announceStatus === "function") {
    root.announceStatus(clean === "simple" ? "Simple mode active" : "Pro engineering mode active", false);
  }
  return clean;
}

function toggleUxModeUI() {
  return setUxMode(getUxMode() === "simple" ? "pro" : "simple");
}

// ---------- B. 4-Step First-Run Setup Wizard ----------
function shouldAutoOpenOnboarding() {
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem(ONBOARDING_DONE_KEY) === "1") {
      return false;
    }
  } catch (e) {}
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : null;
  if (!prof) return true;
  return String(prof.code || "") === "PROP-01" && String(prof.name || "") === "New Property";
}

function openOnboardingWizard(step = 0) {
  const modal = document.getElementById("onboarding-modal");
  if (!modal) return;
  _onbStep = Math.max(0, Math.min(3, Number(step) || 0));
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : null;
  if (prof && prof.name && prof.name !== "New Property" && !_onbDraft.name) {
    _onbDraft.name = prof.name;
    _onbDraft.address = prof.address || "";
    _onbDraft.owners = prof.owners || "";
  }
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("setup", { silent: true });
  } else {
    modal.style.display = "flex";
  }
  renderOnboardingWizard();
}

function closeOnboardingWizard(markDone = true) {
  if (typeof window !== "undefined") {
    window.__pcLastWipeSummary = null;
  }
  if (typeof closeStartupFeatureTour === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "welcome") {
    closeStartupFeatureTour({ markSeen: markDone, returnToPrevious: true });
  }
  if (typeof goBackWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "setup") {
    goBackWorkspace("3d");
  } else {
    const modal = document.getElementById("onboarding-modal");
    if (modal) modal.style.display = "none";
  }
  if (markDone) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    } catch (e) {}
  }
  renderSetupChecklistUI();
}

function setOnboardingStep(step) {
  _saveOnbStepInputs();
  _onbStep = Math.max(0, Math.min(3, Number(step) || 0));
  renderOnboardingWizard();
}

function selectOnbLotPresetUI(lotKey) {
  _saveOnbStepInputs();
  if (LOT_SIZE_PRESETS[lotKey]) {
    _onbDraft.lotKey = lotKey;
    _onbDraft.landMode = "preset";
  }
  renderOnboardingWizard();
}

function startOnbLegalDescriptionSetupUI() {
  _saveOnbStepInputs();
  _onbDraft.landMode = "deed";
  _onbStep = 1;
  renderOnboardingWizard();
}

function setOnbLandModeUI(mode) {
  _saveOnbStepInputs();
  _onbDraft.landMode = mode === "deed" ? "deed" : "preset";
  renderOnboardingWizard();
}

function _parseOnbDeedDraft(rawText) {
  const root = _onbRoot();
  const txt = String(rawText !== undefined ? rawText : (_onbDraft.deedText || "")).trim();
  if (typeof root.parseLegalDescriptionText === "function") {
    return root.parseLegalDescriptionText(txt);
  }
  return { kind: "empty", calls: [], traverse: { localPoints: [], acreage: 0, areaSqFt: 0, closureErrorFt: 0, closureStatus: "empty", lotWidthFt: 0, lotDepthFt: 0, spanWFt: 0, spanNFt: 0, perimeterFt: 0 }, summary: "Paste a legal description or upload a deed photo / PDF scan." };
}

function _renderOnbDeedPreviewHtml(parsed) {
  const root = _onbRoot();
  const trav = parsed && parsed.traverse;
  const hasPoly = Boolean(trav && Array.isArray(trav.localPoints) && trav.localPoints.length >= 3);
  const svgHtml = typeof root.buildDeedPreviewSvg === "function"
    ? root.buildDeedPreviewSvg(hasPoly ? trav : null, 280, 142)
    : `<div class="equip-meta" style="padding:20px; text-align:center; border:1px solid var(--border); border-radius:8px;">Enter deed calls to preview boundary</div>`;
  if (!hasPoly) {
    return `
      <div class="onb-deed-svg">${svgHtml}</div>
      <div class="onb-deed-metrics" style="display:flex; flex-wrap:wrap; gap:5px; margin-top:5px;">
        <span class="gap-chip">Awaiting deed calls or PLSS description</span>
      </div>
      <div class="equip-meta onb-deed-summary" style="margin-top:3px;">${_onbEsc((parsed && parsed.summary) || "Paste bearings/distances or upload a deed photo or multi-page PDF.")}</div>`;
  }
  const cLabel = trav.closureStatus === "closed"
    ? `Closed (${trav.closureErrorFt.toFixed(2)}' error)`
    : (trav.closureStatus === "minor_gap" ? `Minor Gap (${trav.closureErrorFt.toFixed(2)}')` : `Open Traverse (${trav.closureErrorFt.toFixed(2)}' gap)`);
  const cColor = trav.closureStatus === "closed" ? "var(--accent-green)" : (trav.closureStatus === "minor_gap" ? "var(--accent-amber)" : "var(--accent-red)");
  return `
    <div class="onb-deed-svg">${svgHtml}</div>
    <div class="onb-deed-metrics" style="display:flex; flex-wrap:wrap; gap:5px; margin-top:5px;">
      <span class="gap-chip"><strong>Acreage:</strong> ${trav.acreage.toFixed(2)} ac (${trav.areaSqFt.toLocaleString()} sq ft)</span>
      <span class="gap-chip" style="border-color:${cColor}; color:${cColor}; font-weight:600;"><strong>Closure:</strong> ${_onbEsc(cLabel)}</span>
      <span class="gap-chip">${Math.round(trav.spanWFt).toLocaleString()}' × ${Math.round(trav.spanNFt).toLocaleString()}'</span>
    </div>
    <div class="equip-meta onb-deed-summary" style="margin-top:3px;">${_onbEsc(parsed.summary)}</div>`;
}

function onOnbDeedTextInputUI(val) {
  _onbDraft.deedText = String(val || "");
  if (_onbDraft.deedText.trim()) _onbDraft.landMode = "deed";
  const parsed = _parseOnbDeedDraft(_onbDraft.deedText);
  const host = typeof document !== "undefined" ? document.querySelector("#onb-body .onb-deed-preview-host") : null;
  if (host) {
    host.innerHTML = _renderOnbDeedPreviewHtml(parsed);
  }
  const card = typeof document !== "undefined" ? document.querySelector("#onb-body .onb-deed-intake-card") : null;
  if (card && card.setAttribute) {
    card.setAttribute("data-selected", _onbDraft.landMode === "deed" ? "true" : "false");
  }
  return parsed;
}

function loadOnbSampleDeedUI(kind) {
  _saveOnbStepInputs();
  _onbDraft.landMode = "deed";
  _onbDraft.deedScanStatus = "";
  _onbDraft.deedText = kind === "plss" ? _ONB_SAMPLE_PLSS : _ONB_SAMPLE_METES;
  renderOnboardingWizard();
}

async function scanOnbDeedFileUI(inputEl) {
  _saveOnbStepInputs();
  const root = _onbRoot();
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return null;
  _onbDraft.landMode = "deed";
  _onbDraft.deedScanStatus = `Reading ${file.name || "deed document"}…`;
  const statusNode = typeof document !== "undefined" ? document.querySelector("#onb-body .onb-deed-scan-status") : null;
  if (statusNode) statusNode.textContent = _onbDraft.deedScanStatus;

  if (typeof root.extractDeedTextFromFile === "function") {
    const res = await root.extractDeedTextFromFile(file);
    _onbDraft.deedScanStatus = res.message || "";
    if (res.ok && res.extracted) {
      _onbDraft.deedText = res.extracted;
    }
    if (inputEl) inputEl.value = "";
    renderOnboardingWizard();
    return res;
  }
  _onbDraft.deedScanStatus = "Deed scanner unavailable.";
  if (inputEl) inputEl.value = "";
  renderOnboardingWizard();
  return { ok: false };
}

function selectOnbClimatePresetUI(climateKey) {
  _saveOnbStepInputs();
  if (CLIMATE_PRESETS[climateKey]) _onbDraft.climateKey = climateKey;
  renderOnboardingWizard();
}

function toggleOnbBuildingTemplateUI(tplKey) {
  _saveOnbStepInputs();
  const idx = _onbDraft.buildings.indexOf(tplKey);
  if (idx >= 0) _onbDraft.buildings.splice(idx, 1);
  else _onbDraft.buildings.push(tplKey);
  renderOnboardingWizard();
}

function triggerOnbSeedButtonUI(btnEl) {
  const inp = btnEl?.parentElement?.querySelector?.(".onb-seed-file") || document.querySelector("#onb-body .onb-seed-file");
  if (!inp) return false;
  inp.value = "";
  inp.click();
  return true;
}

function triggerOnbSeedUploadUI(inp) {
  if (!inp || !inp.files || !inp.files[0]) return;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(ONBOARDING_DONE_KEY, "1");
  } catch (e) {}
  if (typeof onPropertySeedFileSelected === "function") {
    onPropertySeedFileSelected(inp);
  }
  closeOnboardingWizard(true);
}

function _saveOnbStepInputs() {
  const body = document.getElementById("onb-body");
  if (!body) return;
  const nEl = body.querySelector(".onb-in-name");
  const aEl = body.querySelector(".onb-in-addr");
  const oEl = body.querySelector(".onb-in-owners");
  const dEl = body.querySelector(".onb-in-deed");
  if (nEl) _onbDraft.name = nEl.value.trim();
  if (aEl) _onbDraft.address = aEl.value.trim();
  if (oEl) _onbDraft.owners = oEl.value.trim();
  if (dEl) _onbDraft.deedText = dEl.value;
}

function exploreSamplePropertyUI() {
  completeOnboardingWizard({
    name: "Sample Homestead",
    address: "100 Meadow Lane",
    owners: "Homeowner",
    lotKey: "5ac",
    climateKey: "moderate",
    buildings: ["house", "garage", "barn"]
  });
}

function completeOnboardingWizard(overrideDraft = null) {
  _saveOnbStepInputs();
  const root = _onbRoot();
  const d = overrideDraft ? { ..._onbDraft, ...overrideDraft } : _onbDraft;
  const lot = LOT_SIZE_PRESETS[d.lotKey] || LOT_SIZE_PRESETS["5ac"];
  const clim = CLIMATE_PRESETS[d.climateKey] || CLIMATE_PRESETS.moderate;
  const propName = (d.name || "").trim() || "My Homestead";
  const slug = propName.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase() || "HOME";
  const profCode = `${slug}-01`;

  const deedRaw = String(d.deedText || "").trim();
  const useDeed = Boolean(deedRaw && (d.landMode === "deed" || (overrideDraft && overrideDraft.deedText)));
  const deedParsed = useDeed ? _parseOnbDeedDraft(deedRaw) : null;
  const deedTrav = deedParsed && deedParsed.traverse && Array.isArray(deedParsed.traverse.localPoints) && deedParsed.traverse.localPoints.length >= 3
    ? deedParsed.traverse
    : null;

  const finalWidthFt = deedTrav ? deedTrav.lotWidthFt : lot.widthFt;
  const finalDepthFt = deedTrav ? deedTrav.lotDepthFt : lot.depthFt;
  const finalAcreage = deedTrav ? deedTrav.acreage : lot.acreage;

  const baseProf = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {};
  const nextProf = {
    ...baseProf,
    code: profCode,
    name: propName,
    address: d.address || "",
    owners: d.owners || "",
    acreage: finalAcreage,
    lotWidthFt: finalWidthFt,
    lotDepthFt: finalDepthFt,
    legalDescription: deedTrav ? deedRaw : (baseProf.legalDescription || ""),
    climateSnowPsf: clim.snowPsf,
    climateFrostIn: clim.frostIn,
    frostFreeStartMonth: clim.frostFreeStartMonth,
    frostFreeEndMonth: clim.frostFreeEndMonth,
    sceneMode: "parametric"
  };

  if (typeof setActivePropertyProfile === "function") {
    setActivePropertyProfile(nextProf, true);
  }

  let deedFeat = null;
  if (deedTrav) {
    deedFeat = {
      id: "DEED-BOUNDARY-MAIN",
      name: "Deed Parcel Boundary",
      kind: "Parcel Boundary (Deed)",
      xFt: Number((deedTrav.lotWidthFt * 0.5).toFixed(1)),
      yFt: Number((deedTrav.lotDepthFt * 0.5).toFixed(1)),
      widthFt: Number(deedTrav.spanWFt.toFixed(1)),
      lengthFt: Number(deedTrav.spanNFt.toFixed(1)),
      points: deedTrav.localPoints,
      dimsOrQty: `${deedTrav.acreage.toFixed(2)} ac · ${Math.round(deedTrav.perimeterFt)}' perim`,
      location: `${Math.round(deedTrav.spanWFt)}' × ${Math.round(deedTrav.spanNFt)}'`,
      status: deedTrav.closureStatus === "closed" ? "Deed Closed" : "Needs Review",
      notes: deedParsed.summary
    };
    const prevFeats = typeof getPropertySiteFeaturesList === "function"
      ? (getPropertySiteFeaturesList() || []).filter((f) => f && f.id !== "DEED-BOUNDARY-MAIN")
      : [];
    const nextFeats = [...prevFeats, deedFeat];
    if (typeof savePropertySiteFeaturesList === "function") {
      savePropertySiteFeaturesList(nextFeats, true);
    } else {
      root.__activePropertySiteFeatures = nextFeats;
    }
  }

  const chosen = Array.isArray(d.buildings) && d.buildings.length ? d.buildings : ["house"];
  let cx = finalWidthFt * 0.45;
  let cy = finalDepthFt * 0.45;
  if (deedTrav && deedTrav.localPoints.length >= 3) {
    let sumW = 0, sumN = 0;
    deedTrav.localPoints.forEach(([pw, pn]) => { sumW += pw; sumN += pn; });
    cx = sumW / deedTrav.localPoints.length;
    cy = sumN / deedTrav.localPoints.length;
  }
  const offsets = [
    [0, 0],
    [-68, -22],
    [10, 72],
    [76, -34]
  ];
  const createdStructs = chosen.map((key, idx) => {
    const tpl = STARTER_BUILDING_TEMPLATES[key] || STARTER_BUILDING_TEMPLATES.house;
    const off = offsets[idx] || [idx * 45, 0];
    return {
      id: tpl.id,
      code: tpl.code,
      name: tpl.name,
      category: tpl.category,
      xFt: Math.round(cx + off[0]),
      yFt: Math.round(cy + off[1]),
      zFt: 0,
      widthFt: tpl.widthFt,
      lengthFt: tpl.lengthFt,
      eaveFt: tpl.eaveFt,
      ridgeFt: tpl.ridgeFt,
      rotDeg: 0,
      roofType: "gable",
      wallColor: tpl.wallColor,
      roofColor: tpl.roofColor,
      floorType: tpl.hasBasement ? "basement" : "slab",
      hasBasement: !!tpl.hasBasement,
      basementDepthFt: Number(tpl.basementDepthFt || 0),
      notes: "Starter building added via Setup Wizard",
      metaJson: JSON.stringify({
        constructionType: tpl.constructionType,
        grossSqFt: Math.round(tpl.widthFt * tpl.lengthFt)
      })
    };
  });

  if (typeof setPropertyStructuresList === "function") {
    setPropertyStructuresList(createdStructs);
  }
  if (typeof root.__savePropertyStructureRemote === "function") {
    createdStructs.forEach((s) => root.__savePropertyStructureRemote(s));
  }
  if (typeof state !== "undefined" && state && state.target) {
    state.target.x = -cx;
    state.target.y = cy;
    state.dist = Math.max(180, Math.max(finalWidthFt, finalDepthFt) * 0.55);
  }
  if (typeof syncParametricPropertyRegistries === "function") {
    syncParametricPropertyRegistries(nextProf, createdStructs);
  }
  if (typeof applyPropertyClimateToCalculators === "function") {
    applyPropertyClimateToCalculators(nextProf);
  }
  if (typeof syncPropertyHeaderBranding === "function") syncPropertyHeaderBranding();
  if (typeof populatePresetSelect === "function") populatePresetSelect();
  if (typeof sceneDirty !== "undefined") sceneDirty = true;
  if (typeof shadowDirty !== "undefined") shadowDirty = true;
  if (typeof requestRender === "function") requestRender();

  closeOnboardingWizard(true);
  if (typeof getActiveWorkspace === "function" && getActiveWorkspace() === "home" && typeof renderDashboardModal === "function") {
    renderDashboardModal();
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast(
      "Property Ready",
      deedFeat
        ? `${propName} created from ${finalAcreage.toFixed(2)} ac legal description with ${createdStructs.length} starter building(s).`
        : `${propName} created with ${createdStructs.length} starter building(s).`,
      { hideFileActions: true }
    );
  }
  return { profile: nextProf, structures: createdStructs, deedBoundary: deedFeat };
}

function renderOnboardingWizard() {
  const stepsEl = document.getElementById("onb-step-indicator");
  const bodyEl = document.getElementById("onb-body");
  const footEl = document.getElementById("onb-footer");
  if (!stepsEl || !bodyEl || !footEl) return;

  const titles = ["1. Start", "2. Location", "3. Buildings", "4. Finish"];
  stepsEl.innerHTML = titles.map((t, idx) =>
    `<span class="onb-step-pill" data-active="${_onbStep === idx}" data-done="${_onbStep > idx}">${t}</span>`
  ).join("");
  if (typeof setWorkspaceBreadcrumb === "function") {
    setWorkspaceBreadcrumb([
      { label: "Setup", onClick: () => setOnboardingStep(0) },
      { label: titles[_onbStep] || titles[0] }
    ]);
  }

  if (_onbStep === 0) {
    const wipeSum = (typeof window !== "undefined" && window.__pcLastWipeSummary && Array.isArray(window.__pcLastWipeSummary.steps))
      ? window.__pcLastWipeSummary
      : null;
    const wipeBannerHtml = wipeSum ? `
      <div class="pc-alert" data-tone="info" role="status">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong class="pc-alert-title">Personal Data Wipe Verified</strong>
          <button type="button" class="pc-btn-ghost" onclick="window.__pcLastWipeSummary=null; renderOnboardingWizard();">Dismiss</button>
        </div>
        <div class="pc-wipe-steps" style="background:transparent; border:none; padding:4px 0 0 0;">
          ${wipeSum.steps.map((st) => `<div class="pc-wipe-step-row"><span class="pc-wipe-step-ok">&#10003;</span><span>${_onbEsc(st)}</span></div>`).join("")}
        </div>
      </div>` : "";
    bodyEl.innerHTML = `
      ${wipeBannerHtml}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; font-size:var(--pc-fs-sm); color:var(--muted-foreground);">
        <span>Choose how you want to set up your property workspace. Everything stays stored locally on your computer.</span>
        <button type="button" class="pc-btn-ghost" onclick="if(typeof openStartupFeatureTour==='function') openStartupFeatureTour(0, { manual: true });">View feature overview &rarr;</button>
      </div>
      <div class="onb-grid-2">
        <button type="button" class="onb-card" style="padding:18px 20px; gap:8px;" data-selected="${_onbDraft.landMode !== 'deed'}" onclick="_onbDraft.landMode='preset'; setOnboardingStep(1)">
          <div style="display:flex; width:100%; justify-content:space-between; align-items:center; gap:8px;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="color:var(--muted-foreground);" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
            ${_onbDraft.landMode !== "deed" ? `<span class="pc-status-tag">Selected</span>` : ""}
          </div>
          <strong style="font-size:1rem;">Set up my property</strong>
          <span style="font-size:var(--pc-fs-sm); color:var(--muted-foreground); line-height:1.45;">Enter your property name, acreage, climate, and starter buildings in under a minute.</span>
        </button>
        <button type="button" class="onb-card" style="padding:18px 20px; gap:8px;" data-selected="${_onbDraft.landMode === 'deed'}" onclick="startOnbLegalDescriptionSetupUI()">
          <div style="display:flex; width:100%; justify-content:space-between; align-items:center; gap:8px;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="color:var(--muted-foreground);" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
            ${_onbDraft.landMode === "deed" ? `<span class="pc-status-tag">Selected</span>` : ""}
          </div>
          <strong style="font-size:1rem;">Start from a legal description</strong>
          <span style="font-size:var(--pc-fs-sm); color:var(--muted-foreground); line-height:1.45;">Paste deed calls or upload a deed photo or multi-page PDF scan with deterministic survey math.</span>
        </button>
        <button type="button" class="onb-card" style="padding:18px 20px; gap:8px;" onclick="triggerOnbSeedButtonUI(this)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="color:var(--muted-foreground);" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          <strong style="font-size:1rem;">Open a saved property file (.json)</strong>
          <span style="font-size:var(--pc-fs-sm); color:var(--muted-foreground); line-height:1.45;">Loads immediately after selecting your saved .json file — no extra step.</span>
        </button>
        <input type="file" accept=".json" style="display:none;" class="onb-seed-file" onchange="triggerOnbSeedUploadUI(this)" />
        <button type="button" class="onb-card" style="padding:18px 20px; gap:8px;" onclick="exploreSamplePropertyUI()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="color:var(--muted-foreground);" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
          <strong style="font-size:1rem;">Explore the sample property</strong>
          <span style="font-size:var(--pc-fs-sm); color:var(--muted-foreground); line-height:1.45;">Open a prebuilt 5-acre homestead with a house, detached garage, and barn.</span>
        </button>
      </div>`;
    footEl.innerHTML = `
      <button type="button" class="btn-secondary" onclick="closeOnboardingWizard(true)">Skip for now</button>
      <button type="button" class="btn-primary" onclick="setOnboardingStep(1)">Continue</button>`;
    return;
  }

  if (_onbStep === 1) {
    const isDeedMode = _onbDraft.landMode === "deed";
    const deedParsed = _parseOnbDeedDraft(_onbDraft.deedText);
    const lotCards = Object.values(LOT_SIZE_PRESETS).map((l) => `
      <button type="button" class="onb-card" style="padding:12px 14px;" data-selected="${!isDeedMode && _onbDraft.lotKey === l.id}" onclick="selectOnbLotPresetUI('${l.id}')">
        <strong>${_onbEsc(l.label)}</strong>
        <span style="font-size:var(--pc-fs-xs); color:var(--muted-foreground);">${_onbEsc(l.sub)}</span>
      </button>`).join("");
    const climCards = Object.values(CLIMATE_PRESETS).map((c) => `
      <button type="button" class="onb-card" style="padding:12px 14px;" data-selected="${_onbDraft.climateKey === c.id}" onclick="selectOnbClimatePresetUI('${c.id}')">
        <strong>${_onbEsc(c.label)}</strong>
        <span style="font-size:var(--pc-fs-xs); color:var(--muted-foreground);">${_onbEsc(c.summary)}</span>
      </button>`).join("");
    bodyEl.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <label class="pc-field"><span>Property name</span>
          <input type="text" class="build-input onb-in-name" value="${_onbEsc(_onbDraft.name)}" placeholder="e.g., Oak Ridge Homestead" />
        </label>
        <label class="pc-field"><span>Owner names <span style="font-weight:400; color:var(--muted-foreground);">(optional)</span></span>
          <input type="text" class="build-input onb-in-owners" value="${_onbEsc(_onbDraft.owners)}" placeholder="Optional" />
        </label>
        <label class="pc-field" style="grid-column:span 2;"><span>Street address or location <span style="font-weight:400; color:var(--muted-foreground);">(optional)</span></span>
          <input type="text" class="build-input onb-in-addr" value="${_onbEsc(_onbDraft.address)}" placeholder="Optional street address or town" />
        </label>
      </div>
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <div style="font-size:var(--pc-fs-sm); font-weight:600;">Land size and boundary</div>
          <div class="seg-bar">
            <button type="button" class="seg-btn" data-active="${!isDeedMode}" onclick="setOnbLandModeUI('preset')">Lot size presets</button>
            <button type="button" class="seg-btn" data-active="${isDeedMode}" onclick="setOnbLandModeUI('deed')">Legal description</button>
          </div>
        </div>
        <div class="onb-grid-2" style="grid-template-columns:repeat(4,1fr); margin-bottom:10px; ${isDeedMode ? "display:none;" : ""}">${lotCards}</div>
        <div class="pc-set-card onb-deed-intake-card" data-selected="${isDeedMode}" style="${isDeedMode ? "border-color:var(--primary);" : "display:none;"}">
          <div class="pc-card-head">
            <div>
              <h3 class="pc-card-title">Start from a legal description (text, deed photo, or PDF)</h3>
              <div class="equip-meta">Paste metes and bounds or PLSS calls, or upload a deed photo or multi-page PDF. Deterministic survey math previews acreage and closure before creation.</div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <label class="btn-secondary" style="cursor:pointer;">Upload deed photo or PDF<input type="file" class="onb-deed-file" accept="image/*,.pdf,application/pdf" style="display:none;" onchange="scanOnbDeedFileUI(this)" /></label>
              <button type="button" class="btn-secondary" onclick="loadOnbSampleDeedUI('metes')">Sample metes</button>
              <button type="button" class="btn-secondary" onclick="loadOnbSampleDeedUI('plss')">Sample PLSS</button>
            </div>
          </div>
          <div style="padding:12px 16px; display:flex; flex-direction:column; gap:8px;">
            ${_onbDraft.deedScanStatus ? `<div class="equip-meta onb-deed-scan-status">${_onbEsc(_onbDraft.deedScanStatus)}</div>` : `<div class="equip-meta onb-deed-scan-status" style="display:none;"></div>`}
            <div style="display:grid; grid-template-columns:minmax(220px, 1.05fr) minmax(220px, 1fr); gap:12px; align-items:start;">
              <label class="pc-field">Legal description text
                <textarea class="build-input onb-in-deed" rows="4" style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12px; resize:vertical;" placeholder="Paste deed legal description (e.g., thence N 89° 45' 12&quot; E, 660.00 feet...)" oninput="onOnbDeedTextInputUI(this.value)">${_onbEsc(_onbDraft.deedText)}</textarea>
              </label>
              <div class="onb-deed-preview-host">${_renderOnbDeedPreviewHtml(deedParsed)}</div>
            </div>
          </div>
        </div>
      </div>
      <div>
        <div style="font-size:var(--pc-fs-sm); font-weight:600; margin-bottom:8px;">Climate and winter loads</div>
        <div class="onb-grid">${climCards}</div>
      </div>`;
    footEl.innerHTML = `
      <button type="button" class="btn-secondary" onclick="setOnboardingStep(0)">Back</button>
      <button type="button" class="btn-primary" onclick="setOnboardingStep(2)">Continue</button>`;
    return;
  }

  if (_onbStep === 2) {
    const plainTypeMap = {
      "IRC Light-Frame": "Wood frame",
      "NFBA Post-Frame": "Post-frame",
      "Skid / Shelter": "Shed or shelter",
      "CMU / Masonry": "Masonry or concrete"
    };
    const bCards = Object.values(STARTER_BUILDING_TEMPLATES).map((b) => {
      const sel = _onbDraft.buildings.includes(b.key);
      const niceType = plainTypeMap[b.constructionType] || b.constructionType;
      return `
        <button type="button" class="onb-card" data-selected="${sel}" onclick="toggleOnbBuildingTemplateUI('${b.key}')">
          <div style="display:flex; width:100%; justify-content:space-between; align-items:center;">
            <strong>${_onbEsc(b.name)}</strong>
            <span class="pc-status-tag">${sel ? "Included" : "Add"}</span>
          </div>
          <span style="font-size:var(--pc-fs-xs); color:var(--muted-foreground);">${b.widthFt}' × ${b.lengthFt}' · ${_onbEsc(niceType)}</span>
        </button>`;
    }).join("");
    bodyEl.innerHTML = `
      <div style="font-size:var(--pc-fs-sm); color:var(--muted-foreground);">
        Choose starter buildings to place on your 3D land. You can resize, move, or add buildings anytime in <strong>Property</strong>.
      </div>
      <div class="onb-grid-2">${bCards}</div>`;
    footEl.innerHTML = `
      <button type="button" class="btn-secondary" onclick="setOnboardingStep(1)">Back</button>
      <button type="button" class="btn-primary" onclick="setOnboardingStep(3)">Continue</button>`;
    return;
  }

  const lot = LOT_SIZE_PRESETS[_onbDraft.lotKey] || LOT_SIZE_PRESETS["5ac"];
  const clim = CLIMATE_PRESETS[_onbDraft.climateKey] || CLIMATE_PRESETS.moderate;
  const revDeed = _onbDraft.landMode === "deed" && _onbDraft.deedText.trim() ? _parseOnbDeedDraft(_onbDraft.deedText) : null;
  const revTrav = revDeed && revDeed.traverse && Array.isArray(revDeed.traverse.localPoints) && revDeed.traverse.localPoints.length >= 3
    ? revDeed.traverse
    : null;
  const revClosure = revTrav
    ? (revTrav.closureStatus === "closed" ? `Closed (${revTrav.closureErrorFt.toFixed(2)}' error)` : (revTrav.closureStatus === "minor_gap" ? `Minor gap (${revTrav.closureErrorFt.toFixed(2)}')` : `Open traverse (${revTrav.closureErrorFt.toFixed(2)}' gap)`))
    : "";
  const landSummaryHtml = revTrav
    ? `Deed parcel (${revTrav.acreage.toFixed(2)} ac · ${revTrav.lotWidthFt}' × ${revTrav.lotDepthFt}' · ${_onbEsc(revClosure)})`
    : `${_onbEsc(lot.label)} (${lot.widthFt}' × ${lot.depthFt}')`;
  const bNames = (_onbDraft.buildings.length ? _onbDraft.buildings : ["house"])
    .map((k) => (STARTER_BUILDING_TEMPLATES[k] ? STARTER_BUILDING_TEMPLATES[k].name : k))
    .join(", ");
  bodyEl.innerHTML = `
    <div class="pc-sheet">
      <div class="pc-sheet-hdr"><span class="pc-sheet-title">Review property setup</span></div>
      <div style="padding:14px 16px;">
        <dl class="pc-facts pc-facts-wide">
          <div><dt>Property name</dt><dd>${_onbEsc(_onbDraft.name || "My Homestead")}</dd></div>
          <div><dt>Land and climate</dt><dd>${landSummaryHtml} · ${_onbEsc(clim.label)}</dd></div>
          <div><dt>Starter buildings</dt><dd>${_onbEsc(bNames)}</dd></div>
        </dl>
      </div>
    </div>`;
  if (revTrav) {
    bodyEl.innerHTML += `<div class="pc-set-card" style="padding:14px 16px;">${_renderOnbDeedPreviewHtml(revDeed)}</div>`;
  }
  bodyEl.innerHTML += `
    <div class="pc-sheet">
      <div class="pc-sheet-hdr"><span class="pc-sheet-title">Where to find things</span></div>
      <div style="padding:14px 16px; font-size:var(--pc-fs-sm); color:var(--muted-foreground); line-height:1.6;">
        Use the left sidebar to move between <strong>Home</strong>, <strong>3D View</strong>, <strong>Property</strong>, <strong>Projects</strong>, <strong>Utilities</strong>, and <strong>Library</strong>. Use the bottom 3D dock to switch <strong>Exterior</strong>, <strong>Inside</strong>, or <strong>Underground</strong>, and switch between <strong>Simple</strong> and <strong>Pro</strong> in the top bar anytime.
      </div>
    </div>`;
  footEl.innerHTML = `
    <button type="button" class="btn-secondary" onclick="setOnboardingStep(2)">Back</button>
    <button id="btn-onb-launch" type="button" class="btn-primary" onclick="completeOnboardingWizard()">Create property</button>`;
}

// ---------- C. Getting Started Checklist ----------
function computeOnboardingProgress() {
  const prof = typeof getActivePropertyProfile === "function" ? getActivePropertyProfile() : {};
  const structs = typeof getPropertyStructuresList === "function" ? getPropertyStructuresList() : [];
  const rooms = typeof getPropertyRoomsList === "function" ? getPropertyRoomsList() : [];
  const sfs = typeof getPropertySiteFeaturesList === "function" ? getPropertySiteFeaturesList() : [];
  const accts = typeof getPropertyAccountsList === "function" ? getPropertyAccountsList() : [];
  const wps = typeof getWbsPlanData === "function" ? (getWbsPlanData().plan?.work_packages || []) : [];
  let placedMap = false;
  try {
    placedMap = typeof localStorage !== "undefined" && localStorage.getItem(MAP_PLACE_DONE_KEY) === "1";
  } catch (e) {}

  const items = [
    {
      id: "profile",
      label: "Name & set your property address",
      done: Boolean(prof && prof.name && prof.name !== "New Property"),
      actionKey: "open_profile"
    },
    {
      id: "buildings",
      label: "Add your main house & outbuildings",
      done: structs.length >= 1,
      actionKey: "open_buildings"
    },
    {
      id: "place_map",
      label: "Place an item directly on the 3D map",
      done: placedMap || sfs.some((x) => Number.isFinite(Number(x.xFt))),
      actionKey: "place_shed"
    },
    {
      id: "land",
      label: "Add rooms, pastures, driveway, or well",
      done: rooms.length > 0 || sfs.length > 0,
      actionKey: "open_land"
    },
    {
      id: "utilities",
      label: "Record utility accounts or breaker panels",
      done: accts.length > 0,
      actionKey: "open_accounts"
    },
    {
      id: "projects",
      label: "Review or add a project plan",
      done: wps.length > 4 || (typeof getState === "function" && (getState()?.scenarios?.length || 0) > 3),
      actionKey: "open_plans"
    }
  ];
  const doneCount = items.filter((i) => i.done).length;
  return { doneCount, totalCount: items.length, pct: Math.round((doneCount / items.length) * 100), items };
}

function toggleSetupChecklistOpen() {
  _onbChecklistExpanded = !_onbChecklistExpanded;
  renderSetupChecklistUI();
}

function dismissSetupChecklistUI() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CHECKLIST_HIDDEN_KEY, "1");
  } catch (e) {}
  renderSetupChecklistUI();
}

function runChecklistAction(actionKey) {
  if (actionKey === "open_profile" && typeof openPropertyHubModal === "function") return openPropertyHubModal("profile");
  if (actionKey === "open_buildings" && typeof openPropertyHubModal === "function") return openPropertyHubModal("site");
  if (actionKey === "open_land" && typeof openPropertyHubModal === "function") return openPropertyHubModal("land");
  if (actionKey === "open_accounts" && typeof openUtilitiesModal === "function") return openUtilitiesModal("accounts");
  if (actionKey === "open_plans" && typeof openWbsPortfolioModal === "function") return openWbsPortfolioModal("packages");
  if (actionKey === "place_shed") {
    return startMapPlacementMode({
      kind: "structure",
      template: { ...STARTER_BUILDING_TEMPLATES.shed, id: "", code: "" }
    });
  }
}

function renderSetupChecklistUI() {
  const wrap = document.getElementById("setup-checklist-wrap");
  const pill = document.getElementById("setup-checklist-pill");
  const card = document.getElementById("setup-checklist-card");
  if (!wrap || !pill || !card) return;
  let hidden = false;
  try {
    hidden = typeof localStorage !== "undefined" && localStorage.getItem(CHECKLIST_HIDDEN_KEY) === "1";
  } catch (e) {}
  if (hidden) {
    wrap.style.display = "none";
    return;
  }
  const prog = computeOnboardingProgress();
  wrap.style.display = "flex";
  pill.textContent = prog.doneCount === prog.totalCount
    ? `Setup Complete (${prog.doneCount}/${prog.totalCount})`
    : `Setup Progress: ${prog.doneCount} / ${prog.totalCount}`;
  card.style.display = _onbChecklistExpanded ? "flex" : "none";
  if (_onbChecklistExpanded) {
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong>Getting Started (${prog.pct}%)</strong>
        <div style="display:flex; gap:6px;">
          <button type="button" class="ot-chip" onclick="dismissSetupChecklistUI()">Hide</button>
          <button type="button" class="close-btn" aria-label="Close setup checklist" style="width:20px; height:20px;" onclick="toggleSetupChecklistOpen()">&times;</button>
        </div>
      </div>
      ${prog.items.map((it) => `
        <button type="button" class="ot-chip" style="justify-content:space-between; display:flex; width:100%; text-align:left; padding:6px 8px;" onclick="runChecklistAction('${it.actionKey}')">
          <span style="display:inline-flex; align-items:center; gap:7px;"><span class="pc-dot ${it.done ? "pc-dot-ok" : "pc-dot-muted"}"></span>${_onbEsc(it.label)}</span>
          <span style="color:var(--muted-foreground);">&rarr;</span>
        </button>`).join("")}`;
  }
}

// ---------- D. Click-on-Land Visual Placement ("Place on Map") ----------
const _mapPlaceRoot = _onbRoot();
if (!_mapPlaceRoot.__pcMapPlacement) {
  _mapPlaceRoot.__pcMapPlacement = {
    active: false,
    kind: "structure",
    template: null,
    hoverPt: null,
    rotDeg: 0
  };
}

function startMapPlacementMode(opts) {
  const root = _onbRoot();
  const st = root.__pcMapPlacement;
  if (!st || !opts || !opts.template) return false;
  if (typeof closePropertyHubModal === "function") closePropertyHubModal();
  st.active = true;
  st.kind = opts.kind === "siteFeature" ? "siteFeature" : "structure";
  st.template = { ...opts.template };
  st.rotDeg = Number(opts.template.rotDeg || 0) || 0;
  st.hoverPt = null;

  if (typeof glCanvas !== "undefined" && glCanvas && glCanvas.style) {
    glCanvas.style.cursor = "crosshair";
  }
  const banner = document.getElementById("map-place-banner");
  const titleEl = document.getElementById("map-place-title");
  const subEl = document.getElementById("map-place-sub");
  if (banner) banner.style.display = "flex";
  if (titleEl) {
    const label = st.template.name || (st.kind === "siteFeature" ? "Land Feature" : "Building");
    titleEl.textContent = `Click on the 3D land to place: ${label}`;
  }
  if (subEl) {
    subEl.textContent = `Angle: ${st.rotDeg}° · Move mouse to preview · Press R to rotate · Esc to cancel`;
  }
  if (typeof requestRender === "function") requestRender();
  return true;
}

function rotateMapPlacement(deltaDeg = 15) {
  const st = _onbRoot().__pcMapPlacement;
  if (!st || !st.active) return 0;
  st.rotDeg = ((Number(st.rotDeg || 0) + Number(deltaDeg || 15)) % 360 + 360) % 360;
  const subEl = document.getElementById("map-place-sub");
  if (subEl) {
    const posStr = st.hoverPt ? `W=${st.hoverPt.xFt.toFixed(0)}' · N=${st.hoverPt.yFt.toFixed(0)}' · ` : "";
    subEl.textContent = `${posStr}Angle: ${st.rotDeg}° · Click land to place · R to rotate`;
  }
  if (typeof requestRender === "function") requestRender();
  return st.rotDeg;
}

function cancelMapPlacementMode() {
  const st = _onbRoot().__pcMapPlacement;
  if (!st) return;
  st.active = false;
  st.hoverPt = null;
  if (typeof glCanvas !== "undefined" && glCanvas && glCanvas.style) {
    glCanvas.style.cursor = (typeof state !== "undefined" && state && state.measureMode) ? "crosshair" : "grab";
  }
  const banner = document.getElementById("map-place-banner");
  if (banner) banner.style.display = "none";
  if (typeof requestRender === "function") requestRender();
}

function updateMapPlacementHover(worldPt, fineSnap = false) {
  const st = _onbRoot().__pcMapPlacement;
  if (!st || !st.active || !worldPt) return null;
  const step = fineSnap ? 0.5 : 1.0;
  const xFt = Math.round((-worldPt.x) / step) * step;
  const yFt = Math.round((worldPt.y) / step) * step;
  st.hoverPt = { xFt, yFt };
  const subEl = document.getElementById("map-place-sub");
  if (subEl) {
    subEl.textContent = `W=${xFt.toFixed(0)}' · N=${yFt.toFixed(0)}' · Angle: ${st.rotDeg}° · Click to drop · R to rotate`;
  }
  if (typeof requestRender === "function") requestRender();
  return st.hoverPt;
}

function commitMapPlacementAt(xFt, yFt) {
  const root = _onbRoot();
  const st = root.__pcMapPlacement;
  if (!st || !st.active || !st.template) return null;
  const snapX = Number(Number(xFt || 0).toFixed(1));
  const snapY = Number(Number(yFt || 0).toFixed(1));
  const tpl = st.template;
  let savedRecord = null;

  if (st.kind === "siteFeature") {
    const list = typeof getPropertySiteFeaturesList === "function" ? [...getPropertySiteFeaturesList()] : [];
    const id = tpl.id && String(tpl.id).trim() ? String(tpl.id).trim() : `SF-${Date.now().toString().slice(-4)}`;
    savedRecord = {
      id,
      kind: tpl.kind || "Paddock / Fence",
      name: tpl.name || "Placed Land Feature",
      dimsOrQty: tpl.dimsOrQty || `${Number(tpl.widthFt || 20)}'×${Number(tpl.lengthFt || 20)}'`,
      location: tpl.location || "Placed on Map",
      xFt: snapX,
      yFt: snapY,
      widthFt: Number(tpl.widthFt || 20) || 20,
      lengthFt: Number(tpl.lengthFt || 20) || 20,
      radiusFt: Number(tpl.radiusFt || 0) || 0,
      status: tpl.status || "Map Placed",
      notes: tpl.notes || "Placed visually on 3D map"
    };
    const idx = list.findIndex((r) => r.id === id);
    if (idx >= 0) list[idx] = savedRecord;
    else list.push(savedRecord);
    if (typeof savePropertySiteFeaturesList === "function") savePropertySiteFeaturesList(list, true);
  } else {
    const list = typeof getPropertyStructuresList === "function" ? [...getPropertyStructuresList()] : [];
    const nextNum = list.length + 1;
    const id = tpl.id && String(tpl.id).trim() ? String(tpl.id).trim() : `STR-${String(nextNum).padStart(2, "0")}`;
    const w = Number(tpl.widthFt || 24) || 24;
    const l = Number(tpl.lengthFt || 32) || 32;
    const eave = Number(tpl.eaveFt || 10) || 10;
    const ridge = Number(tpl.ridgeFt || eave + 5) || eave + 5;
    savedRecord = {
      id,
      code: tpl.code || id,
      name: tpl.name || `Building ${nextNum}`,
      category: tpl.category || "Outbuildings",
      xFt: snapX,
      yFt: snapY,
      zFt: 0,
      widthFt: w,
      lengthFt: l,
      eaveFt: eave,
      ridgeFt: ridge,
      rotDeg: Number(st.rotDeg || 0) || 0,
      roofType: tpl.roofType || "gable",
      wallColor: tpl.wallColor || "#e2e8f0",
      roofColor: tpl.roofColor || "#334155",
      floorType: tpl.floorType || "slab",
      hasBasement: !!tpl.hasBasement,
      basementDepthFt: Number(tpl.basementDepthFt || 0) || 0,
      notes: tpl.notes || "Placed visually on 3D map",
      metaJson: JSON.stringify({
        constructionType: tpl.constructionType || "Wood Frame",
        grossSqFt: Math.round(w * l)
      })
    };
    const idx = list.findIndex((s) => s.id === id);
    if (idx >= 0) list[idx] = savedRecord;
    else list.push(savedRecord);
    if (typeof setPropertyStructuresList === "function") setPropertyStructuresList(list);
    if (typeof root.__savePropertyStructureRemote === "function") root.__savePropertyStructureRemote(savedRecord);
  }

  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(MAP_PLACE_DONE_KEY, "1");
  } catch (e) {}
  cancelMapPlacementMode();
  if (typeof syncParametricPropertyRegistries === "function" && typeof getActivePropertyProfile === "function" && typeof getPropertyStructuresList === "function") {
    syncParametricPropertyRegistries(getActivePropertyProfile(), getPropertyStructuresList());
  }
  if (typeof populatePresetSelect === "function") populatePresetSelect();
  if (typeof sceneDirty !== "undefined") sceneDirty = true;
  if (typeof shadowDirty !== "undefined") shadowDirty = true;
  if (typeof requestRender === "function") requestRender();
  renderSetupChecklistUI();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Placed on Map", `${savedRecord.name} dropped at W=${snapX}', N=${snapY}' (${st.rotDeg}°)`, { hideFileActions: true });
  }
  return savedRecord;
}

function drawMapPlacementHUD(W, H, light) {
  const st = _onbRoot().__pcMapPlacement;
  if (!st || !st.active || !st.hoverPt || !st.template) return;
  if (typeof ctx === "undefined" || !ctx || typeof projectPt2D !== "function") return;
  const cx = st.hoverPt.xFt;
  const cy = st.hoverPt.yFt;
  const tpl = st.template;
  const rad = ((Number(st.rotDeg || 0)) * Math.PI) / 180;
  const radiusFt = Number(tpl.radiusFt || 0);

  ctx.save();
  ctx.fillStyle = "rgba(16, 185, 129, 0.25)";
  ctx.strokeStyle = "#10b981";
  ctx.lineWidth = 2.4;

  if (radiusFt > 0) {
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const pt = projectPt2D(-(cx + Math.cos(a) * radiusFt), cy + Math.sin(a) * radiusFt, 0.35);
      if (!pt) continue;
      if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
      else ctx.lineTo(pt.x, pt.y);
    }
    if (started) { ctx.closePath(); ctx.fill(); ctx.stroke(); }
  } else {
    const hw = Math.max(4, Number(tpl.widthFt || 24)) * 0.5;
    const hl = Math.max(4, Number(tpl.lengthFt || 24)) * 0.5;
    const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([lx, ly]) => {
      const wx = cx + lx * Math.cos(rad) - ly * Math.sin(rad);
      const wy = cy + lx * Math.sin(rad) + ly * Math.cos(rad);
      return projectPt2D(-wx, wy, 0.35);
    }).filter(Boolean);
    if (corners.length === 4) {
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  const centerScreen = projectPt2D(-cx, cy, 2.0);
  if (centerScreen) {
    const lbl = `${tpl.name || "Item"} (${Number(tpl.widthFt || 20)}'×${Number(tpl.lengthFt || 20)}') · ${st.rotDeg}°`;
    ctx.font = "700 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const tw = ctx.measureText(lbl).width + 14;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(centerScreen.x - tw * 0.5, centerScreen.y - 12, tw, 22);
    ctx.fillStyle = "#34d399";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(lbl, centerScreen.x, centerScreen.y - 1);
  }
  ctx.restore();
}

function resetOnboardingWizardDraft() {
  _onbDraft = {
    mode: "new",
    landMode: "preset",
    name: "",
    address: "",
    owners: "",
    lotKey: "5ac",
    climateKey: "moderate",
    buildings: ["house", "garage"],
    deedText: "",
    deedScanStatus: ""
  };
  _onbStep = 0;
  return true;
}

if (typeof window !== "undefined") {
  window.resetOnboardingWizardDraft = resetOnboardingWizardDraft;
  window.__pcOnboardingApi = {
    CLIMATE_PRESETS,
    LOT_SIZE_PRESETS,
    STARTER_BUILDING_TEMPLATES,
    getUxMode,
    setUxMode,
    toggleUxModeUI,
    applyUxModeToDom,
    getTextScale,
    applyTextScaleToDom,
    setTextScaleUI,
    shouldAutoOpenOnboarding,
    openOnboardingWizard,
    closeOnboardingWizard,
    setOnboardingStep,
    resetOnboardingWizardDraft,
    startOnbLegalDescriptionSetupUI,
    setOnbLandModeUI,
    onOnbDeedTextInputUI,
    loadOnbSampleDeedUI,
    scanOnbDeedFileUI,
    completeOnboardingWizard,
    computeOnboardingProgress,
    renderSetupChecklistUI,
    toggleSetupChecklistOpen,
    dismissSetupChecklistUI,
    startMapPlacementMode,
    rotateMapPlacement,
    cancelMapPlacementMode,
    updateMapPlacementHover,
    commitMapPlacementAt,
    drawMapPlacementHUD
  };
  if (typeof setTimeout === "function") {
    setTimeout(() => {
      try {
        applyUxModeToDom(getUxMode());
        applyTextScaleToDom(getTextScale());
        renderSetupChecklistUI();
        if (typeof syncWhatsNewBadgeUI === "function") syncWhatsNewBadgeUI();
        if (typeof shouldAutoOpenStartupTour === "function" && shouldAutoOpenStartupTour() && typeof openStartupFeatureTour === "function") {
          openStartupFeatureTour(0, { manual: false });
        } else if (shouldAutoOpenOnboarding()) {
          openOnboardingWizard(0);
        }
      } catch (e) {}
    }, 120);
  }
}
