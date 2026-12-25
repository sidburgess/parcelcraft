// ============================================================================
// PART 9: MULTI-PROPERTY HUB, NEW PROPERTY WIZARD, PARAMETRIC SITE &
//   BUILDINGS EDITOR, AERIAL UPLOADER & DYNAMIC PROPERTY PROFILE API
// ============================================================================

const PROP_PROFILE_KEY = "parcelcraft_profile_v1";
const PROP_STRUCTS_KEY = "parcelcraft_structures_v1";
const PROP_REG_KEY = "parcelcraft_registry_v1";
const PROP_ROOMS_KEY = "parcelcraft_rooms_v1";
const PROP_SITE_FEAT_KEY = "parcelcraft_site_features_v1";

const PROPERTY_LOCAL_STORAGE_KEYS = [
  "parcelcraft_profile_v1",
  "parcelcraft_structures_v1",
  "parcelcraft_registry_v1",
  "parcelcraft_rooms_v1",
  "parcelcraft_site_features_v1",
  "parcelcraft_equipment_v1",
  "parcelcraft_wbs_plan_v1",
  "parcelcraft_wbs_state_v1",
  "parcelcraft_expenses_v1",
  "parcelcraft_history_v1",
  "parcelcraft_maintenance_v1",
  "parcelcraft_maint_log_v1",
  "parcelcraft_panel_edits_v1",
  "parcelcraft_panels_rows_v1",
  "parcelcraft_water_state_v1",
  "parcelcraft_water_rows_v1",
  "parcelcraft_accounts_v1",
  "parcelcraft_lab_tests_v1",
  "parcelcraft_gap_state_v1",
  "parcelcraft_custom_gaps_v1",
  "parcelcraft_field_notes_v1",
  "parcelcraft_contractor_quotes_v1",
  "parcelcraft_costbook_v1",
  "parcelcraft_scenarios_v1",
  "parcelcraft_bookmarks_v1",
  "parcelcraft_shopping_v1",
  "parcelcraft_inspections_v1",
  "parcelcraft_photo_tag_overrides_v1"
];

const APP_PREF_LOCAL_STORAGE_KEYS = [
  "parcelcraft_app_settings_v1",
  "parcelcraft_ux_mode_v1",
  "parcelcraft_text_scale_v1",
  "parcelcraft_onboarding_done_v1",
  "parcelcraft_checklist_hidden_v1",
  "parcelcraft_map_place_done_v1",
  "parcelcraft_guide_progress_v1",
  "parcelcraft_coach_collapsed_v1",
  "parcelcraft_sidebar_collapsed_v1"
];

function isDesktopTauriRuntime() {
  const root = _pmRoot();
  return Boolean(root && (root.__TAURI_INTERNALS__ || root.__TAURI__));
}

function isCloudWebRuntime() {
  const root = _pmRoot();
  return Boolean(root && root.__PARCELCRAFT_WEB_APP__);
}

function isLocalPropertyCacheAllowed() {
  return !isDesktopTauriRuntime() && !isCloudWebRuntime();
}

function purgePropertyBrowserCache() {
  let cleared = 0;
  try {
    if (typeof localStorage !== "undefined" && localStorage) {
      PROPERTY_LOCAL_STORAGE_KEYS.forEach((k) => {
        try {
          if (typeof localStorage.getItem === "function") {
            if (localStorage.getItem(k) !== null) cleared++;
          }
          if (typeof localStorage.removeItem === "function") {
            localStorage.removeItem(k);
          }
        } catch (e) {}
      });
    }
  } catch (e) {}
  return cleared;
}

function purgeAllAppBrowserCache() {
  let cleared = 0;
  try {
    if (typeof localStorage !== "undefined" && localStorage) {
      const toRemove = new Set([...PROPERTY_LOCAL_STORAGE_KEYS, ...APP_PREF_LOCAL_STORAGE_KEYS]);
      try {
        const len = Number(localStorage.length || 0);
        for (let i = 0; i < len; i++) {
          const key = typeof localStorage.key === "function" ? localStorage.key(i) : null;
          if (key && /^parcelcraft_/i.test(key)) toRemove.add(key);
        }
      } catch (e) {}
      toRemove.forEach((k) => {
        try {
          if (typeof localStorage.getItem === "function" && localStorage.getItem(k) !== null) {
            cleared++;
          }
          if (typeof localStorage.removeItem === "function") {
            localStorage.removeItem(k);
          }
        } catch (e) {}
      });
      if (typeof localStorage.clear === "function") {
        try { localStorage.clear(); } catch (e) {}
      }
    }
  } catch (e) {}
  try {
    if (typeof sessionStorage !== "undefined" && sessionStorage && typeof sessionStorage.clear === "function") {
      sessionStorage.clear();
    }
  } catch (e) {}
  return cleared;
}

function resetAllInMemoryPropertyState(opts = {}) {
  const root = _pmRoot();
  const isDesk = isDesktopTauriRuntime();
  root.__activePropertyProfile = isDesk
    ? { ...DEFAULT_PROPERTY_PROFILE, address: "", municipality: "", parcelId: "", owners: "" }
    : { ...DEFAULT_PROPERTY_PROFILE };
  root.__activePropertyStructures = [];
  root.__activePropertyRooms = [];
  root.__activePropertySiteFeatures = [];
  root.__activePropertyEquipment = [];
  root.__wbsPlanData = typeof createEmptyWbsPlan === "function"
    ? createEmptyWbsPlan()
    : {
        schema_version: "2026-12-24-empty",
        property_id: "",
        property_address: "",
        portfolio_reference_totals: {
          wbs_zone_workbooks_count: 0,
          atomic_work_packages_count: 0,
          named_options_count: 0,
          total_diy_hours_est: 0,
          reference_baseline_midpoint_usd: 0,
          actual_net_spend_to_date: 0
        },
        wbs_zone_workbooks: [],
        work_packages: [],
        adversarial_gc_audit_log: []
      };
  root.__wbsState = { monthlyBudgetUsd: 2500, workPackages: {} };
  root.__drivePanelsRows = [];
  root.__panelCircuitEdits = [];
  root.__driveWaterRows = [];
  root.__waterWinterState = [];
  root.__propertyAccounts = [];
  root.__propertyLabTests = [];
  root.__propertyExpenses = [];
  root.__propertyHistory = [];
  root.__maintenanceTasks = [];
  root.__maintenanceLog = [];
  root.__customDataGaps = [];
  root.__dataGapsState = [];
  root.__fieldCaptureNotes = [];
  root.__contractorQuotes = [];
  root.__costBook = { diyHourlyRate: 0, overrides: {} };
  root.__customBookmarks = [];
  root.__customPhotoPins = [];
  root.__photoTagOverrides = {};
  root.__shoppingChecklist = [];
  root.__inspectionChecklists = [];
  root.__parcelCraftActiveRichPack = null;
  root.GROUND_JPG_B64 = "";
  if (opts && opts.clearRegistry) {
    root.__registeredProperties = [];
    if (typeof root.resetStartupAndWhatsNewInMemoryState === "function") {
      try { root.resetStartupAndWhatsNewInMemoryState(); } catch (e) {}
    }
  }
  if (typeof SCEN_STATE !== "undefined" && SCEN_STATE) {
    SCEN_STATE.scenarios = (typeof createBaselineOnlyScenarios === "function" && isDesk)
      ? createBaselineOnlyScenarios()
      : (typeof createDefaultScenarios === "function" ? createDefaultScenarios() : []);
    SCEN_STATE.activeId = typeof AS_BUILT_SCENARIO_ID !== "undefined" ? AS_BUILT_SCENARIO_ID : "SCN-AS-BUILT";
  }
  if (typeof clearGlobalUndoHistory === "function") {
    try { clearGlobalUndoHistory(); } catch (e) {}
  } else if (root.__pcUndoApi && typeof root.__pcUndoApi.clearGlobalUndoHistory === "function") {
    try { root.__pcUndoApi.clearGlobalUndoHistory(); } catch (e) {}
  }
  if (typeof root.resetAiAssistantSession === "function") {
    try { root.resetAiAssistantSession(); } catch (e) {}
  }
  if (typeof root.resetOnboardingWizardDraft === "function") {
    try { root.resetOnboardingWizardDraft(); } catch (e) {}
  }
  return true;
}

const DEFAULT_PROPERTY_PROFILE = {
  code: "PROP-01",
  name: "New Property",
  address: "100 Countryside Way",
  municipality: "Local Township",
  parcelId: "00-00-000-000",
  acreage: 1.5,
  datumLabel: "FIN. GR. EL. 0'-0\" = Local Site Benchmark",
  datumElevFt: 0.0,
  latitudeDeg: 40.0,
  lotWidthFt: 240,
  lotDepthFt: 240,
  climateSnowPsf: 35,
  climateFrostIn: 36,
  frostFreeStartMonth: 4,
  frostFreeEndMonth: 10,
  utilityElectric: "200A Main Service Panel",
  utilityFuel: "Propane / Natural Gas",
  utilityWater: "Municipal / Well Water",
  safetyNotes: "Log breaker hazards, frost valves, and structural notes in Utilities and Library.",
  sceneMode: "parametric",
  aerialB64: "",
  soilPrimary: "",
  soilSecondary: "",
  soilNotes: "",
  legalSetbacks: "",
  legalDescription: "",
  mineralLeaseNotes: "",
  wellSpecs: "",
  septicSpecs: "",
  fuelSpecs: "",
  accessDrivewayNotes: "",
  owners: "",
  acquiredDate: "",
  priorOwners: "",
  plssLegal: "",
  mineralRightsFraction: "",
  royaltyOperator: "",
  royaltyOwnerId: "",
  royaltyInterest: "",
  royaltyMonthlyEst: 0,
  propertyTaxEst: 0,
  insuranceCarrier: "",
  telecomProviders: "",
  originLat: null,
  originLon: null,
  northDeclinationDeg: 0,
  crsEpsg: "EPSG:4326",
  appraisalJson: "{}",
  plowMarkerJson: "{}"
};

const DEFAULT_SAMPLE_STRUCTURES = [
  {
    id: "STR-RES-1",
    uuid: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    code: "HSE-01",
    buildingNumber: 0,
    formerCodes: ["MAIN"],
    name: "Main Residence",
    category: "Residence",
    xFt: 105,
    yFt: 110,
    zFt: 0,
    widthFt: 44,
    lengthFt: 28,
    eaveFt: 9.0,
    ridgeFt: 16.5,
    rotDeg: 0,
    roofType: "gable",
    wallColor: "#e2e8f0",
    roofColor: "#334155",
    floorType: "basement",
    hasBasement: true,
    basementDepthFt: 8.0,
    notes: "Primary residence parametric envelope."
  },
  {
    id: "STR-GAR-1",
    uuid: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
    code: "STR-01",
    buildingNumber: 1,
    formerCodes: ["GAR"],
    name: "Detached Garage / Shop",
    category: "Outbuildings",
    xFt: 165,
    yFt: 135,
    zFt: 0,
    widthFt: 24,
    lengthFt: 28,
    eaveFt: 10.0,
    ridgeFt: 15.5,
    rotDeg: 0,
    roofType: "gable",
    wallColor: "#cbd5e1",
    roofColor: "#475569",
    floorType: "slab",
    hasBasement: false,
    basementDepthFt: 0.0,
    notes: "Detached workshop / storage bay."
  }
];

let _propActiveTab = "profile"; // "profile" | "land" | "site" | "rooms" | "switch"
let _propRoomsMode = "list"; // "list" | "sketch"
let _propLandMode = "features"; // "features" | "satcal"
let _editingStructId = null;

function _pmRoot() {
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _pmEsc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _pmNormalizeStructures(arr) {
  const list = Array.isArray(arr) ? arr : [];
  const root = _pmRoot();
  if (typeof root.normalizeStructuresWithUuids === "function") {
    return root.normalizeStructuresWithUuids(list);
  }
  return list.map((s, idx) => {
    if (!s || typeof s !== "object") return s;
    const id = String(s.id || `STR-${idx + 1}`).trim();
    const uuid = String(s.uuid || "").trim().length >= 16
      ? String(s.uuid).trim()
      : `00000000-0000-4000-8000-${id.replace(/[^a-zA-Z0-9]/g, "0").padEnd(12, "0").slice(0, 12).toLowerCase()}`;
    return {
      ...s,
      id,
      uuid,
      code: String(s.code || id).trim() || id,
      buildingNumber: s.buildingNumber != null && s.buildingNumber !== "" ? Number(s.buildingNumber) : null,
      formerCodes: Array.isArray(s.formerCodes) ? s.formerCodes : []
    };
  });
}

function getActivePropertyProfile() {
  const root = _pmRoot();
  if (!root.__activePropertyProfile) {
    if (isDesktopTauriRuntime()) {
      root.__activePropertyProfile = { ...DEFAULT_PROPERTY_PROFILE, address: "", municipality: "", parcelId: "", owners: "" };
    } else if (isLocalPropertyCacheAllowed()) {
      try {
        const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_PROFILE_KEY) || "null") : null;
        root.__activePropertyProfile = saved && typeof saved === "object"
          ? { ...DEFAULT_PROPERTY_PROFILE, ...saved }
          : { ...DEFAULT_PROPERTY_PROFILE };
      } catch (e) {
        root.__activePropertyProfile = { ...DEFAULT_PROPERTY_PROFILE };
      }
    } else {
      root.__activePropertyProfile = { ...DEFAULT_PROPERTY_PROFILE };
    }
  }
  return root.__activePropertyProfile;
}

function setActivePropertyProfile(prof, persistRemote = true) {
  const clean = { ...DEFAULT_PROPERTY_PROFILE, ...(prof || {}) };
  const root = _pmRoot();
  root.__activePropertyProfile = clean;
  if (isLocalPropertyCacheAllowed()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(PROP_PROFILE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  syncPropertyHeaderBranding();
  if (typeof syncParametricPropertyRegistries === "function") {
    syncParametricPropertyRegistries(clean, getPropertyStructuresList());
  }
  if (typeof applyPropertyClimateToCalculators === "function") {
    applyPropertyClimateToCalculators(clean);
  }
  if (persistRemote && typeof root.__persistPropertyProfile === "function") {
    root.__persistPropertyProfile(clean);
  }
  if (typeof sceneDirty !== "undefined") {
    sceneDirty = true;
    if (typeof requestRender === "function") requestRender();
  }
  return clean;
}

function getPropertyStructuresList() {
  const root = _pmRoot();
  if (!Array.isArray(root.__activePropertyStructures)) {
    if (isDesktopTauriRuntime()) {
      root.__activePropertyStructures = [];
    } else if (isLocalPropertyCacheAllowed()) {
      try {
        const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_STRUCTS_KEY) || "null") : null;
        root.__activePropertyStructures = Array.isArray(saved)
          ? _pmNormalizeStructures(saved)
          : _pmNormalizeStructures(JSON.parse(JSON.stringify(DEFAULT_SAMPLE_STRUCTURES)));
      } catch (e) {
        root.__activePropertyStructures = _pmNormalizeStructures(JSON.parse(JSON.stringify(DEFAULT_SAMPLE_STRUCTURES)));
      }
    } else {
      root.__activePropertyStructures = _pmNormalizeStructures(JSON.parse(JSON.stringify(DEFAULT_SAMPLE_STRUCTURES)));
    }
  } else {
    root.__activePropertyStructures = _pmNormalizeStructures(root.__activePropertyStructures);
  }
  return root.__activePropertyStructures;
}

function setPropertyStructuresList(list, persistRemote = true) {
  const clean = _pmNormalizeStructures(Array.isArray(list) ? list : []);
  const root = _pmRoot();
  root.__activePropertyStructures = clean;
  if (isLocalPropertyCacheAllowed()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(PROP_STRUCTS_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (typeof syncParametricPropertyRegistries === "function") {
    syncParametricPropertyRegistries(getActivePropertyProfile(), clean);
  }
  if (persistRemote && typeof root.__persistPropertyStructures === "function") {
    root.__persistPropertyStructures(clean);
  }
  if (typeof sceneDirty !== "undefined") {
    sceneDirty = true;
    if (typeof requestRender === "function") requestRender();
  }
  return clean;
}

function getPropertyRoomsList() {
  const root = _pmRoot();
  if (!Array.isArray(root.__activePropertyRooms)) {
    if (!isLocalPropertyCacheAllowed()) {
      root.__activePropertyRooms = [];
    } else {
      try {
        const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_ROOMS_KEY) || "[]") : [];
        root.__activePropertyRooms = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__activePropertyRooms = [];
      }
    }
  }
  return root.__activePropertyRooms;
}

function savePropertyRoomsList(list, persistRemote = true) {
  const clean = Array.isArray(list) ? list : [];
  const root = _pmRoot();
  root.__activePropertyRooms = clean;
  if (isLocalPropertyCacheAllowed()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(PROP_ROOMS_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPropertyRooms === "function") {
    root.__persistPropertyRooms(clean);
  }
  return clean;
}

function getPropertySiteFeaturesList() {
  const root = _pmRoot();
  if (!Array.isArray(root.__activePropertySiteFeatures)) {
    if (!isLocalPropertyCacheAllowed()) {
      root.__activePropertySiteFeatures = [];
    } else {
      try {
        const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_SITE_FEAT_KEY) || "[]") : [];
        root.__activePropertySiteFeatures = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__activePropertySiteFeatures = [];
      }
    }
  }
  return root.__activePropertySiteFeatures;
}

function savePropertySiteFeaturesList(list, persistRemote = true) {
  const clean = Array.isArray(list) ? list : [];
  const root = _pmRoot();
  root.__activePropertySiteFeatures = clean;
  if (isLocalPropertyCacheAllowed()) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(PROP_SITE_FEAT_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  if (persistRemote && typeof root.__persistPropertySiteFeatures === "function") {
    root.__persistPropertySiteFeatures(clean);
  }
  if (typeof syncParametricPropertyRegistries === "function") {
    syncParametricPropertyRegistries(getActivePropertyProfile(), getPropertyStructuresList());
  }
  return clean;
}

function getRegisteredPropertiesList() {
  const root = _pmRoot();
  if (!Array.isArray(root.__registeredProperties)) {
    if (!isLocalPropertyCacheAllowed()) {
      root.__registeredProperties = [];
    } else {
      try {
        const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_REG_KEY) || "[]") : [];
        root.__registeredProperties = Array.isArray(saved) ? saved : [];
      } catch (e) {
        root.__registeredProperties = [];
      }
    }
  }
  return root.__registeredProperties;
}

function getActivePropertySlug() {
  const p = getActivePropertyProfile();
  const base = String(p.code || p.name || "parcel").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  return base || "Parcel";
}

function getActivePropertyDisplayTitle() {
  const p = getActivePropertyProfile();
  return p.address && p.name && p.address !== p.name
    ? `${p.name} (${p.address})`
    : (p.name || p.address || "Untitled Property");
}

function getDisplayPropertyName(profInput) {
  const p = profInput || getActivePropertyProfile();
  const isDesk = typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime();
  const isUnconfiguredBrowserSample = !isDesk && getRegisteredPropertiesList().length === 0 && (!p.name || p.name === "New Property");
  return isUnconfiguredBrowserSample ? "Sample Property" : (String(p.name || "My Property").trim() || "My Property");
}

function syncPropertyHeaderBranding() {
  const p = getActivePropertyProfile();
  const pill = document.getElementById("brand-property-btn");
  const rawName = getDisplayPropertyName(p);
  if (pill) {
    pill.textContent = rawName.length > 20 ? rawName.slice(0, 18) + "…" : rawName;
    pill.title = `${getActivePropertyDisplayTitle()} — Click to switch or edit your property`;
  }
  if (typeof document !== "undefined" && document.title) {
    document.title = `ParcelCraft — ${rawName || "3D Property & Project Studio"}`;
  }
}

function _normalizePropTab(tab, subMode) {
  if (!tab || tab === "details") return "profile";
  if (tab === "hub" || tab === "properties") return "switch";
  if (tab === "buildings") return "site";
  if (tab === "editors") return subMode === "satcal" ? "land" : "rooms";
  return ["profile", "land", "site", "rooms", "switch"].includes(tab) ? tab : "profile";
}

function openPropertyHubModal(tab, subMode) {
  if (tab) setPropertyHubTab(tab, subMode);
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("properties");
    return;
  }
  const m = document.getElementById("property-modal");
  if (!m) return;
  m.style.display = "flex";
  renderPropertyHubModal();
}

function closePropertyHubModal() {
  if (typeof setActiveWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "properties") {
    setActiveWorkspace("3d");
    return;
  }
  const m = document.getElementById("property-modal");
  if (m) m.style.display = "none";
}

let _propSwitchSubView = null;
let _propBuildingView = "list";

function setPropertySwitchSubView(view) {
  _propSwitchSubView = view || null;
  renderPropertyHubModal();
}

function setPropertyBuildingView(view, structId) {
  _propBuildingView = view === "form" ? "form" : "list";
  _editingStructId = (view === "form" && structId) ? structId : null;
  renderPropertyHubModal();
}

function setPropRoomsModeUI(mode) {
  _propActiveTab = "rooms";
  _propRoomsMode = mode === "sketch" ? "sketch" : "list";
  renderPropertyHubModal();
}

function setPropLandModeUI(mode) {
  _propActiveTab = "land";
  _propLandMode = mode === "satcal" ? "satcal" : "features";
  renderPropertyHubModal();
}

function setPropertyHubTab(tab, subMode) {
  if (tab === "editors") {
    if (subMode === "satcal") {
      _propActiveTab = "land";
      _propLandMode = "satcal";
    } else {
      _propActiveTab = "rooms";
      _propRoomsMode = "sketch";
    }
  } else {
    _propActiveTab = _normalizePropTab(tab, subMode);
    if (_propActiveTab === "rooms") {
      _propRoomsMode = (subMode === "sketch" || subMode === "floorplan") ? "sketch" : (subMode === "list" ? "list" : _propRoomsMode);
    } else if (_propActiveTab === "land") {
      _propLandMode = subMode === "satcal" ? "satcal" : (subMode === "features" ? "features" : _propLandMode);
    }
  }
  _propSwitchSubView = null;
  _propBuildingView = "list";
  renderPropertyHubModal();
}

function stepBackPropertySubView() {
  if (_propActiveTab === "switch" && _propSwitchSubView === "new") {
    _propSwitchSubView = null;
    renderPropertyHubModal();
    return true;
  }
  if (_propActiveTab === "site" && _propBuildingView === "form") {
    _propBuildingView = "list";
    _editingStructId = null;
    renderPropertyHubModal();
    return true;
  }
  if (_propActiveTab === "rooms" && _propRoomsMode === "sketch") {
    _propRoomsMode = "list";
    renderPropertyHubModal();
    return true;
  }
  if (_propActiveTab === "land" && _propLandMode === "satcal") {
    _propLandMode = "features";
    renderPropertyHubModal();
    return true;
  }
  return false;
}

function syncPropertyContextualHeaderCta() {
  if (typeof document === "undefined") return;
  const cta = document.getElementById("btn-prop-primary");
  if (!cta) return;
  if (_propActiveTab === "site") {
    if (_propBuildingView === "form") {
      cta.style.display = "none";
    } else {
      cta.style.display = "";
      cta.textContent = "Add building";
      cta.onclick = () => setPropertyBuildingView("form");
    }
  } else if (_propActiveTab === "land") {
    if (_propLandMode === "satcal") {
      cta.style.display = "";
      cta.textContent = "Apply to 3D view";
      cta.onclick = () => { if (typeof applySatCalibrationUI === "function") applySatCalibrationUI(); };
    } else {
      cta.style.display = "";
      cta.textContent = "Permit site plan";
      cta.onclick = () => exportPermitSitePlanHtml();
    }
  } else if (_propActiveTab === "rooms") {
    if (_propRoomsMode === "sketch") {
      cta.style.display = "";
      cta.textContent = "Save to 3D";
      cta.onclick = () => { if (typeof syncFloorplanTo3dUI === "function") syncFloorplanTo3dUI(); };
    } else {
      cta.style.display = "";
      cta.textContent = "Add room";
      cta.onclick = () => {
        const inp = document.querySelector("#prop-body [data-prop-role='rm-name']");
        if (inp) {
          inp.scrollIntoView({ block: "nearest", behavior: "smooth" });
          inp.focus();
        }
      };
    }
  } else if (_propActiveTab === "switch") {
    if (_propSwitchSubView === "new") {
      cta.style.display = "none";
    } else {
      cta.style.display = "";
      cta.textContent = "New property";
      cta.onclick = () => setPropertySwitchSubView("new");
    }
  } else {
    cta.style.display = "none";
  }
}

function renderPropertyHubModal() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  _propActiveTab = _normalizePropTab(_propActiveTab);

  if (typeof restoreDockedPanels === "function") restoreDockedPanels();
  syncPropertyContextualHeaderCta();

  const tabTitles = {
    profile: "Details",
    land: "Land",
    site: "Buildings",
    rooms: "Rooms",
    switch: "Properties"
  };

  [["profile", "prop-tab-profile"], ["land", "prop-tab-land"], ["site", "prop-tab-site"], ["rooms", "prop-tab-rooms"], ["switch", "prop-tab-switch"]].forEach(([t, id]) => {
    const b = document.getElementById(id);
    if (b) b.setAttribute("data-active", _propActiveTab === t ? "true" : "false");
  });

  const p = getActivePropertyProfile();
  const structs = getPropertyStructuresList();
  const badge = document.getElementById("prop-active-badge");
  if (badge) {
    const nB = structs.length;
    const nR = getPropertyRoomsList().length;
    badge.className = "pc-hdr-meta";
    badge.textContent = `${getDisplayPropertyName(p)} · ${nB} ${nB === 1 ? "building" : "buildings"} · ${nR} ${nR === 1 ? "room" : "rooms"}`;
  }

  if (typeof setWorkspaceBreadcrumb === "function") {
    const crumbs = [
      { label: "Property", onClick: () => setPropertyHubTab("profile") },
      { label: tabTitles[_propActiveTab] || "Details", onClick: () => setPropertyHubTab(_propActiveTab) }
    ];
    if (_propActiveTab === "switch" && _propSwitchSubView === "new") {
      crumbs.push({ label: "New property" });
    } else if (_propActiveTab === "site" && _propBuildingView === "form") {
      const editMatch = _editingStructId ? structs.find((s) => s.id === _editingStructId) : null;
      crumbs.push({ label: editMatch ? editMatch.name : "Add building" });
    }
    setWorkspaceBreadcrumb(crumbs);
  }

  if (_propActiveTab === "switch") {
    _renderPropSwitchTab(body, p);
  } else if (_propActiveTab === "site") {
    _renderPropSiteTab(body, p);
  } else if (_propActiveTab === "rooms") {
    _renderPropRoomsTab(body, p, structs);
  } else if (_propActiveTab === "land") {
    _renderPropLandTab(body, p, structs);
  } else {
    _renderPropProfileTab(body, p);
  }
}

function _renderPropSwitchTab(body, prof) {
  const regList = getRegisteredPropertiesList();
  const isDesktop = typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
  const isCloudWeb = isCloudWebRuntime();

  if (_propSwitchSubView === "new") {
    body.innerHTML = `<div class="pc-container-narrow">
      <div class="pc-subpage-bar">
        <div>
          <h2 class="pc-section-title">Start new property workspace</h2>
          <p class="pc-section-sub">Give your property a name, approximate lot size, and local weather defaults.</p>
        </div>
        <button type="button" class="pc-back-link" onclick="setPropertySwitchSubView(null)">&larr; Back to My Properties</button>
      </div>
      <div class="insp-card" style="display:flex; flex-direction:column; gap:14px;">
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px;">
          <label class="pc-field">Property name<input data-prop-role="new-name" type="text" class="build-input" placeholder="e.g., Oak Creek Ranch" /></label>
          <label class="pc-field">Short label (optional)<input data-prop-role="new-code" type="text" class="build-input" placeholder="e.g., PROP-02" /></label>
          <label class="pc-field" style="grid-column:span 2;">Street address, city, state<input data-prop-role="new-addr" type="text" class="build-input" placeholder="e.g., 420 Country Rd, Springfield" /></label>
          ${isCloudWeb ? "" : `<label class="pc-field" style="grid-column:span 2;">Save folder on your computer (optional)<input data-prop-role="new-ws" type="text" class="build-input" placeholder="e.g., C:\\Users\\Name\\Documents\\ParcelCraft\\OakCreek" /></label>`}
          <label class="pc-field">Lot width (ft)<input data-prop-role="new-w" type="number" class="build-input" value="240" /></label>
          <label class="pc-field">Lot depth (ft)<input data-prop-role="new-d" type="number" class="build-input" value="240" /></label>
          <label class="pc-field"><span>Snow load (lbs/sq ft)<span class="pc-hint-dot" tabindex="0" title="Weight of winter snow your roof must support—used in roof and beam calculators.">?</span></span><input data-prop-role="new-snow" type="number" class="build-input" value="35" /></label>
          <label class="pc-field"><span>Frost depth (inches)<span class="pc-hint-dot" tabindex="0" title="How deep the ground freezes in winter—tells you how deep footings and buried water pipes must go.">?</span></span><input data-prop-role="new-frost" type="number" class="build-input" value="36" /></label>
        </div>
        <label style="display:flex; flex-direction:row; align-items:center; gap:8px; font-size:var(--pc-fs-sm); cursor:pointer;">
          <input data-prop-role="new-starter" type="checkbox" checked />
          <span>Start with 2 sample buildings (Main House + Garage)</span>
        </label>
        <div class="pc-form-actions">
          <button type="button" class="btn-secondary" onclick="setPropertySwitchSubView(null)">Cancel</button>
          <button type="button" class="btn-primary" onclick="submitCreateNewProperty()">Create &amp; switch property</button>
        </div>
      </div>
    </div>`;
    return;
  }

  const emptyMsg = isDesktop
    ? `No other properties saved yet. Use <strong>Open folder</strong> to add an existing property folder, or <strong>Import file</strong> to bring in a backup.`
    : (isCloudWeb
      ? `No saved properties yet. Select <strong>New property</strong> above or <strong>Import file</strong> to save properties to your account.`
      : `This browser preview keeps one property. Open the desktop app to save several properties in their own folders.`);
  const activeId = String((typeof window !== "undefined" && window.__activeCloudPropertyId) || "").trim();
  const activeName = String((prof && prof.name) || "").trim().toLowerCase();
  const cardsHtml = regList.length === 0
    ? `<div class="pc-sheet-empty">${emptyMsg}</div>`
    : regList.map((r) => {
      const isCurrent = activeId ? (String(r.id || "") === activeId) : (activeName && String(r.name || "").trim().toLowerCase() === activeName);
      return `
      <div class="pc-item-row">
        <div class="pc-item-row-main">
          <div class="pc-item-row-name">
            <span>${_pmEsc(r.name)}</span>
            ${isCurrent ? `<span class="pc-status-tag">Open now</span>` : ""}
          </div>
          ${r.address ? `<div class="equip-meta">${_pmEsc(r.address)}</div>` : ""}
          ${r.workspacePath ? `<div class="pc-item-row-path">${_pmEsc(r.workspacePath)}</div>` : ""}
        </div>
        <div class="pc-item-row-actions">
          ${isCurrent ? "" : `<button type="button" class="btn-secondary" onclick="switchRegisteredProperty('${_pmEsc(r.id)}')">Open</button>`}
          <button type="button" class="pc-btn-ghost" onclick="unregisterPropertyEntry('${_pmEsc(r.id)}')" aria-label="Remove ${_pmEsc(r.name)} from this list">Remove</button>
        </div>
      </div>`;
    }).join("");

  const savedDesc = isCloudWeb
    ? "Switch between your saved properties, start a new property, or import a backup file."
    : "Each property keeps its own folder of buildings, projects, photos, and backups.";

  body.innerHTML = `<div class="pc-container pc-stack">
    <section class="pc-set-group" aria-labelledby="prop-saved-title">
      <div class="pc-group-head">
        <div>
          <h2 id="prop-saved-title" class="pc-set-group-title">Saved properties <span class="pc-sheet-count">${regList.length}</span></h2>
          <p class="pc-set-desc">${savedDesc}</p>
        </div>
        <div class="pc-group-actions">
          ${isCloudWeb ? "" : `<button type="button" class="btn-secondary" onclick="browseAndOpenPropertyFolderUI()">Open folder…</button>`}
          <button type="button" class="btn-secondary" onclick="triggerPropertySeedFilePicker(this)" title="Import a saved property file (.json)">Import file</button>
          <input data-prop-role="seed-file" type="file" accept=".json" style="display:none;" onchange="onPropertySeedFileSelected(this)" aria-label="Property file to import" />
        </div>
      </div>
      <div class="pc-set-card">
        ${cardsHtml}
        ${isCloudWeb ? "" : `<details class="pc-form-card pc-inline-details">
          <summary class="pc-form-summary"><span>Open a folder by typing its path</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
          <div class="pc-form-body">
            <label class="pc-field">Property folder path
              <input data-prop-role="open-ws" type="text" class="build-input" placeholder="e.g., D:\\Properties\\MyHomestead" />
            </label>
            <div class="pc-form-actions">
              <button type="button" class="pc-btn-ghost" onclick="if(typeof window.importLegacyWorkspaceNow==='function'){window.importLegacyWorkspaceNow();}">Re-scan folder</button>
              <button type="button" class="btn-primary" onclick="submitOpenExistingProperty()">Open path</button>
            </div>
          </div>
        </details>`}
      </div>
    </section>

    <section class="pc-set-group" aria-labelledby="prop-files-title">
      <h2 id="prop-files-title" class="pc-set-group-title">Backup and setup</h2>
      <div class="pc-set-card">
        <div class="pc-set-row">
          <div class="pc-set-text">
            <div class="pc-set-label">Backup file</div>
            <p class="pc-set-desc">Save everything about this property into one file you can keep somewhere safe, save directly to a cloud drive, or move to another computer.</p>
          </div>
          <div class="pc-set-control">
            <button type="button" class="btn-secondary" onclick="exportFullPropertyBundleUI()">Save backup file</button>
            <button type="button" class="btn-secondary" onclick="if(typeof savePropertyBundleAsUI==='function') savePropertyBundleAsUI(); else exportFullPropertyBundleUI();">Save backup as…</button>
          </div>
        </div>
        <div class="pc-set-row">
          <div class="pc-set-text">
            <div class="pc-set-label">Feature overview</div>
            <p class="pc-set-desc">Walk through ParcelCraft&#39;s 3D modeling, utilities, renovation ROI, seasonal planners, and exports.</p>
          </div>
          <div class="pc-set-control"><button type="button" class="btn-secondary" onclick="if(typeof openStartupFeatureTour==='function')openStartupFeatureTour(0, { manual: true });">Open feature overview</button></div>
        </div>
        <div class="pc-set-row">
          <div class="pc-set-text">
            <div class="pc-set-label">Setup wizard</div>
            <p class="pc-set-desc">Walk through name, location, buildings, and climate step by step.</p>
          </div>
          <div class="pc-set-control"><button type="button" class="btn-secondary" onclick="if(typeof openOnboardingWizard==='function')openOnboardingWizard(0);">Run setup wizard</button></div>
        </div>
      </div>
    </section>
  </div>`;
}

function _renderPropSiteTab(body, prof) {
  const structs = getPropertyStructuresList();
  const editObj = _editingStructId ? structs.find((s) => s.id === _editingStructId) : null;

  if (_propBuildingView === "form") {
    let editMeta = {};
    if (editObj && editObj.metaJson) {
      try { editMeta = JSON.parse(editObj.metaJson) || {}; } catch (e) {}
    }
    const constOpts = [
      ["Wood Frame", "IRC Light-Frame"],
      ["Pole Barn / Post-Frame", "NFBA Post-Frame"],
      ["Concrete / Masonry", "CMU / Masonry"],
      ["Paved Court / Pad", "Paved Court / Pad"],
      ["Shed / Shelter", "Skid / Shelter"],
      ["Elevated / Stilted", "Elevated / Stilted"]
    ].map(([lbl, v]) => `<option value="${v}" ${(editMeta.constructionType === v || editMeta.constructionType === lbl) ? "selected" : ""}>${lbl}</option>`).join("");

    body.innerHTML = `<div class="pc-container-narrow">
      <div class="pc-subpage-bar">
        <div>
          <h2 class="pc-section-title">${editObj ? `Edit Building: ${_pmEsc(editObj.name)}` : "Add New Building"}</h2>
          <p class="pc-section-sub">Enter real-world dimensions and roof style, or click Place on 3D Map to position it directly on your land.</p>
        </div>
        <button type="button" class="pc-back-link" onclick="setPropertyBuildingView('list')">&larr; Back to Buildings</button>
      </div>

      <div class="insp-card" style="display:flex; flex-direction:column; gap:14px;">
        <div>
          <h3 class="pc-section-title" style="font-size:1rem;">Basics</h3>
          <p class="pc-section-sub">Name, editable building code, category, roof shape, and construction style.</p>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px;">
          <label class="pc-field" style="grid-column:1 / -1;">Building name<input data-prop-role="st-name" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.name : "")}" placeholder="e.g., Timber Shop / Barn" /></label>
          <label class="pc-field">Building code<input data-prop-role="st-code" type="text" class="build-input" value="${_pmEsc(editObj ? (editObj.code || "") : "")}" placeholder="e.g., STR-01 or HSE-01" /></label>
          <label class="pc-field">Building number (optional)<input data-prop-role="st-bnum" type="number" min="0" class="build-input" value="${editObj && editObj.buildingNumber != null ? editObj.buildingNumber : ""}" placeholder="e.g., 1" /></label>
          <label class="pc-field">Category<select data-prop-role="st-cat" class="build-select">
            ${["Residence", "Outbuildings", "Workshop", "Barn", "Shed", "Utility", "Grounds"].map((c) => `<option value="${c}" ${editObj && editObj.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select></label>
          <label class="pc-field">Roof style<select data-prop-role="st-roof" class="build-select">
            ${[["gable", "Gable"], ["shed", "Shed"], ["flat", "Flat"]].map(([val, lbl]) => `<option value="${val}" ${editObj && editObj.roofType === val ? "selected" : ""}>${lbl}</option>`).join("")}
          </select></label>
          <label class="pc-field">Construction type<select data-prop-role="st-const" class="build-select">${constOpts}</select></label>
          <label class="pc-field">Build / phase year(s)<input data-prop-role="st-year" type="text" class="build-input" value="${_pmEsc(editMeta.yearBuilt || "")}" placeholder="e.g., 1960 / 1990" /></label>
        </div>
        ${editObj ? `<div class="equip-meta pc-pro-only">Immutable internal UUID: ${_pmEsc(editObj.uuid)}${Array.isArray(editObj.formerCodes) && editObj.formerCodes.length ? ` · Formerly: ${_pmEsc(editObj.formerCodes.join(", "))}` : ""}</div>` : ""}
      </div>

      <div class="insp-card" style="display:flex; flex-direction:column; gap:14px;">
        <div>
          <h3 class="pc-section-title" style="font-size:1rem;">Size &amp; map placement</h3>
          <p class="pc-section-sub">Footprint, height, angle, and position from the west and north edges of your lot.</p>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px;">
          <label class="pc-field">Width X (ft)<input data-prop-role="st-w" type="number" class="build-input" value="${editObj ? editObj.widthFt : 32}" /></label>
          <label class="pc-field">Length Y (ft)<input data-prop-role="st-l" type="number" class="build-input" value="${editObj ? editObj.lengthFt : 40}" /></label>
          <label class="pc-field">Wall / eave height (ft)<input data-prop-role="st-eave" type="number" class="build-input" value="${editObj ? editObj.eaveFt : 10}" /></label>
          <label class="pc-field">Peak / ridge height (ft)<input data-prop-role="st-ridge" type="number" class="build-input" value="${editObj ? editObj.ridgeFt : 16}" /></label>
          <label class="pc-field">Position west (ft)<input data-prop-role="st-x" type="number" class="build-input" value="${editObj ? editObj.xFt : Math.round((prof.lotWidthFt || 200) * 0.5)}" /></label>
          <label class="pc-field">Position north (ft)<input data-prop-role="st-y" type="number" class="build-input" value="${editObj ? editObj.yFt : Math.round((prof.lotDepthFt || 200) * 0.5)}" /></label>
          <label class="pc-field">Rotation (deg)<input data-prop-role="st-rot" type="number" class="build-input" value="${editObj ? editObj.rotDeg : 0}" /></label>
          <label class="pc-field">Gross sq ft<input data-prop-role="st-sqft" type="number" class="build-input" value="${_pmEsc(editMeta.grossSqFt || "")}" placeholder="e.g., 2000" /></label>
        </div>
        <label style="display:flex; flex-direction:row; align-items:center; gap:8px; font-size:var(--pc-fs-sm); cursor:pointer;">
          <input data-prop-role="st-bsmt" type="checkbox" ${editObj && editObj.hasBasement ? "checked" : ""} />
          <span>Includes a basement foundation</span>
        </label>
      </div>

      <div class="insp-card" style="display:flex; flex-direction:column; gap:14px;">
        <div>
          <h3 class="pc-section-title" style="font-size:1rem;">Finishes &amp; notes</h3>
          <p class="pc-section-sub">Materials, colors, confidence label, and utility or inspection notes.</p>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:12px;">
          <label class="pc-field">Floor type<input data-prop-role="st-floor" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.floorType : "slab")}" placeholder="slab / basement / dirt" /></label>
          <label class="pc-field">Siding material<input data-prop-role="st-siding" type="text" class="build-input" value="${_pmEsc(editMeta.siding || "")}" placeholder="29-ga steel / lap" /></label>
          <label class="pc-field">Roof material<input data-prop-role="st-roofmat" type="text" class="build-input" value="${_pmEsc(editMeta.roofMaterial || "")}" placeholder="Shingle / metal" /></label>
          <label class="pc-field">Confidence tag<input data-prop-role="st-conf" type="text" class="build-input" value="${_pmEsc(editMeta.confidence || "VERIFIED")}" /></label>
          <label class="pc-field">Attached main building ID<input data-prop-role="st-parent" type="text" class="build-input" value="${_pmEsc(editMeta.parentStructId || "")}" placeholder="Optional (e.g., STR-01)" /></label>
          <label class="pc-field">Wall color (hex)<input data-prop-role="st-wcol" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.wallColor : "#cbd5e1")}" /></label>
          <label class="pc-field">Roof color (hex)<input data-prop-role="st-rcol" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.roofColor : "#334155")}" /></label>
          <label class="pc-field" style="grid-column:1 / -1;">Notes, utilities, water &amp; power<input data-prop-role="st-notes" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.notes : "")}" placeholder="Sub-panel size, water hydrant, foundation details…" /></label>
        </div>
      </div>

      <div class="pc-form-actions" style="justify-content:space-between; flex-wrap:wrap;">
        <button type="button" class="btn-secondary" onclick="setPropertyBuildingView('list')">Cancel</button>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" onclick="startPlaceStructureFromFormUI()">Place on 3D map</button>
          <button type="button" class="btn-primary" onclick="submitPropertyStructureUI()">${editObj ? "Save Building Changes" : "Add Building"}</button>
        </div>
      </div>
    </div>`;
    return;
  }

  const listHtml = structs.length === 0
    ? `<div class="pc-sheet-empty">No buildings on this property yet. Use <strong>Add building</strong>, or place a ready-made footprint below.</div>`
    : structs.map((s) => {
      let sm = {};
      try { sm = JSON.parse(s.metaJson || "{}") || {}; } catch (e) {}
      const sqFt = sm.grossSqFt ? sm.grossSqFt : Math.round(s.widthFt * s.lengthFt);
      const bNumTag = s.buildingNumber != null && s.buildingNumber > 0 ? `Building ${s.buildingNumber}` : "";
      const tags = [s.code || "", bNumTag, s.category || "Building", sm.constructionType].filter(Boolean)
        .map((t) => `<span class="pc-status-tag">${_pmEsc(t)}</span>`).join("");
      const formerLine = Array.isArray(s.formerCodes) && s.formerCodes.length
        ? `<div class="equip-meta">Formerly: ${_pmEsc(s.formerCodes.join(", "))}</div>`
        : "";
      return `
      <div class="pc-item-row">
        <div class="pc-item-row-main">
          <div class="pc-item-row-name"><span>${_pmEsc(s.name)}</span>${tags}</div>
          <div class="equip-meta pc-num">${s.widthFt}' × ${s.lengthFt}' · ${sqFt.toLocaleString()} sq ft · wall ${s.eaveFt}' · peak ${s.ridgeFt}'</div>
          ${formerLine}
          ${s.notes ? `<div class="equip-meta">${_pmEsc(s.notes)}</div>` : ""}
        </div>
        <div class="pc-item-row-actions" style="gap:6px;">
          <button type="button" class="btn-secondary" onclick="selectStructureForEdit('${_pmEsc(s.id)}')">Edit</button>
          <button type="button" class="btn-secondary" onclick="if(typeof openFloorplanSketcherModal==='function') openFloorplanSketcherModal('${_pmEsc(s.id)}');" title="Sketch rooms and fixtures on a 2D grid">Room sketch</button>
          <button type="button" class="pc-btn-ghost" onclick="if(typeof focusItemIn3DWorkspace==='function') focusItemIn3DWorkspace('${_pmEsc(s.id)}', { inspectorTab: 'specs' }); else { closePropertyHubModal(); if(typeof selectItem==='function') selectItem('${_pmEsc(s.id)}', true); }">Show in 3D</button>
          <button type="button" class="pc-btn-ghost" onclick="if(typeof startDirectEditStructure3D==='function') startDirectEditStructure3D('${_pmEsc(s.id)}');" title="Move, resize, or rotate this building directly in the 3D view">Move in 3D</button>
          <button type="button" class="pc-icon-btn pc-icon-btn-danger" onclick="deletePropertyStructureUI('${_pmEsc(s.id)}')" data-tip="Delete building" aria-label="Delete ${_pmEsc(s.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
        </div>
      </div>`;
    }).join("");

  const renumberPanelHtml = typeof renderBuildingRenumberPanelHtml === "function" ? renderBuildingRenumberPanelHtml(structs) : "";

  body.innerHTML = `<div class="pc-container pc-stack">
    <section class="pc-set-group" aria-labelledby="prop-bld-title">
      <div class="pc-group-head">
        <h2 id="prop-bld-title" class="pc-set-group-title">Buildings <span class="pc-sheet-count">${structs.length}</span></h2>
        <div class="pc-group-actions">
          ${structs.length > 0 ? `<button type="button" class="btn-secondary" onclick="if(typeof toggleBuildingRenumberDialogUI==='function') toggleBuildingRenumberDialogUI();">Renumber by direction</button>` : ""}
          <button type="button" class="pc-btn-ghost" onclick="exportAllStructuresAndRebuild()" title="Redraw every building in the 3D view from this list">Refresh 3D view</button>
        </div>
      </div>
      ${renumberPanelHtml}
      <div class="pc-set-card">${listHtml}</div>
    </section>

    <section class="pc-set-group" aria-labelledby="prop-tpl-title">
      <div>
        <h2 id="prop-tpl-title" class="pc-set-group-title">Place a ready-made footprint</h2>
        <p class="pc-set-desc">Pick one, then click where it goes in the 3D view. You can resize it afterward.</p>
      </div>
      <div class="pc-set-card">
        <div class="pc-set-row pc-set-row-stack">
          <div class="pc-set-label">Quick start</div>
          <div class="pc-set-control pc-set-control-start">
            <button type="button" class="btn-secondary" onclick="quickPlaceBuildingPresetUI('house')">House</button>
            <button type="button" class="btn-secondary" onclick="quickPlaceBuildingPresetUI('garage')">Garage</button>
            <button type="button" class="btn-secondary" onclick="quickPlaceBuildingPresetUI('barn')">Barn</button>
            <button type="button" class="btn-secondary" onclick="quickPlaceBuildingPresetUI('shed')">Shed</button>
          </div>
        </div>
        <div class="pc-set-row pc-set-row-stack">
          <div class="pc-set-label">Buildings, land, and utilities</div>
          ${typeof renderLandStampLibraryHtml === "function" ? renderLandStampLibraryHtml() : ""}
        </div>
      </div>
    </section>

    <section class="pc-set-group" aria-labelledby="prop-aerial-title">
      <h2 id="prop-aerial-title" class="pc-set-group-title">Aerial image and site plan</h2>
      <div class="pc-set-card">
        <div class="pc-set-row">
          <div class="pc-set-text">
            <div class="pc-set-label">Aerial photo</div>
            <p class="pc-set-desc">Lay a satellite or drone photo under your land, then mark two points of known distance so it matches real-world scale.</p>
          </div>
          <div class="pc-set-control">
            <button type="button" class="btn-secondary" onclick="this.nextElementSibling.click()">Upload photo</button><input type="file" accept="image/*" style="display:none;" aria-label="Aerial photo to upload" onchange="onPropAerialFileSelected(this)" />
            <button type="button" class="btn-secondary" onclick="setPropertyHubTab('land', 'satcal')">Set scale</button>
          </div>
        </div>
        <div class="pc-set-row">
          <div class="pc-set-text">
            <div class="pc-set-label">Permit site plan</div>
            <p class="pc-set-desc">A printable, to-scale drawing of your lot with buildings, setbacks, and a north arrow.</p>
          </div>
          <div class="pc-set-control"><button type="button" class="btn-secondary" onclick="exportPermitSitePlanHtml()">Export site plan (PDF)</button></div>
        </div>
      </div>
    </section>
  </div>`;
}

function _renderPropProfileTab(body, prof) {
  body.innerHTML = `<div class="pc-container-narrow pc-stack" oninput="markPropertyDetailsDirty(true)">
    <section class="pc-set-group">
      <div>
        <h2 class="pc-set-group-title">Ownership</h2>
        <p class="pc-set-desc">How this property appears across reports, headers, and backups.</p>
      </div>
      <div class="pc-set-card">
      <div class="pc-card-form">
        <label class="pc-field">Property name<input data-prop-role="pr-name" type="text" class="build-input" value="${_pmEsc(prof.name)}" /></label>
        <label class="pc-field">Property code<input data-prop-role="pr-code" type="text" class="build-input" value="${_pmEsc(prof.code)}" /></label>
        <label class="pc-field" data-span="full">Street address<input data-prop-role="pr-addr" type="text" class="build-input" value="${_pmEsc(prof.address)}" /></label>
        <label class="pc-field">Municipality / county<input data-prop-role="pr-muni" type="text" class="build-input" value="${_pmEsc(prof.municipality)}" /></label>
        <label class="pc-field">Parcel / tax ID<input data-prop-role="pr-parcel" type="text" class="build-input" value="${_pmEsc(prof.parcelId)}" /></label>
        <label class="pc-field">Property owners<input data-prop-role="pr-owners" type="text" class="build-input" value="${_pmEsc(prof.owners)}" placeholder="Owner names on deed" /></label>
        <label class="pc-field">Prior owners<input data-prop-role="pr-prior" type="text" class="build-input" value="${_pmEsc(prof.priorOwners)}" /></label>
        <label class="pc-field">Acquisition date<input data-prop-role="pr-acq-date" type="text" class="build-input" value="${_pmEsc(prof.acquiredDate)}" placeholder="YYYY-MM-DD" /></label>
      </div>
      </div>
    </section>

    <section class="pc-set-group">
      <div>
        <h2 class="pc-set-group-title">Land and climate</h2>
        <p class="pc-set-desc">Lot bounds and local design loads used by calculators and the 3D scene.</p>
      </div>
      <div class="pc-set-card">
      <div class="pc-card-form">
        <label class="pc-field">Acreage<input data-prop-role="pr-acres" type="number" step="0.01" class="build-input" value="${prof.acreage}" /></label>
        <label class="pc-field">Lot width (ft)<input data-prop-role="pr-lotw" type="number" class="build-input" value="${prof.lotWidthFt}" /></label>
        <label class="pc-field">Lot depth (ft)<input data-prop-role="pr-lotd" type="number" class="build-input" value="${prof.lotDepthFt}" /></label>
        <label class="pc-field">Site latitude (°N)<input data-prop-role="pr-lat" type="number" step="0.01" class="build-input" value="${prof.latitudeDeg}" /></label>
        <label class="pc-field">Design ground snow (psf)<input data-prop-role="pr-snow" type="number" class="build-input" value="${prof.climateSnowPsf}" /></label>
        <label class="pc-field"><span>Frost depth (in)<span class="pc-hint-dot" tabindex="0" title="How deep the ground freezes in winter—tells you how deep footings and buried water pipes must go.">?</span></span><input data-prop-role="pr-frost" type="number" class="build-input" value="${prof.climateFrostIn}" /></label>
        <label class="pc-field">Frost-free start month (1–12)<input data-prop-role="pr-ffstart" type="number" min="1" max="12" class="build-input" value="${prof.frostFreeStartMonth}" /></label>
        <label class="pc-field" data-span="full">Elevation benchmark label<input data-prop-role="pr-datum" type="text" class="build-input" value="${_pmEsc(prof.datumLabel)}" /></label>
      </div>
      </div>
    </section>

    <section class="pc-set-group">
      <div>
        <h2 class="pc-set-group-title">Utility services</h2>
        <p class="pc-set-desc">Electric, fuel, water, well, septic, and internet service notes.</p>
      </div>
      <div class="pc-set-card">
      <div class="pc-card-form">
        <label class="pc-field">Electric utility<input data-prop-role="pr-elec" type="text" class="build-input" value="${_pmEsc(prof.utilityElectric)}" /></label>
        <label class="pc-field">Fuel / gas utility<input data-prop-role="pr-fuel" type="text" class="build-input" value="${_pmEsc(prof.utilityFuel)}" /></label>
        <label class="pc-field">Water / well / septic summary<input data-prop-role="pr-water" type="text" class="build-input" value="${_pmEsc(prof.utilityWater)}" /></label>
        <label class="pc-field">Well specs (depth / nitrate)<input data-prop-role="pr-well" type="text" class="build-input" value="${_pmEsc(prof.wellSpecs)}" /></label>
        <label class="pc-field">Septic tank &amp; drainfield specs<input data-prop-role="pr-septic" type="text" class="build-input" value="${_pmEsc(prof.septicSpecs)}" /></label>
        <label class="pc-field">Fuel / LP storage tanks<input data-prop-role="pr-fuel-sp" type="text" class="build-input" value="${_pmEsc(prof.fuelSpecs)}" /></label>
        <label class="pc-field">Internet / telecom providers<input data-prop-role="pr-telecom" type="text" class="build-input" value="${_pmEsc(prof.telecomProviders)}" /></label>
        <label class="pc-field" data-span="full">Access, driveways, culverts &amp; frontage notes<input data-prop-role="pr-access" type="text" class="build-input" value="${_pmEsc(prof.accessDrivewayNotes)}" /></label>
      </div>
      </div>
    </section>

    <section class="pc-set-group">
      <div>
        <h2 class="pc-set-group-title">Soil and legal</h2>
        <p class="pc-set-desc">Survey descriptions, soil types, building setbacks, and easements.</p>
      </div>
      <div class="pc-set-card">
      <div class="pc-card-form">
        <label class="pc-field">Primary soil classification<input data-prop-role="pr-soil-pri" type="text" class="build-input" value="${_pmEsc(prof.soilPrimary)}" placeholder="e.g., Sandy Loam A 0-6%" /></label>
        <label class="pc-field">Secondary soil classification<input data-prop-role="pr-soil-sec" type="text" class="build-input" value="${_pmEsc(prof.soilSecondary)}" placeholder="e.g., Loam Slope / Clay Till" /></label>
        <label class="pc-field">Soil bearing &amp; aquifer notes<input data-prop-role="pr-soil-notes" type="text" class="build-input" value="${_pmEsc(prof.soilNotes)}" /></label>
        <label class="pc-field">Setbacks &amp; right-of-way<input data-prop-role="pr-setbacks" type="text" class="build-input" value="${_pmEsc(prof.legalSetbacks)}" placeholder="e.g., 50ft Front / 25ft Side" /></label>
        <label class="pc-field">Deed / legal description<input data-prop-role="pr-legal-desc" type="text" class="build-input" value="${_pmEsc(prof.legalDescription)}" /></label>
        <label class="pc-field">Survey section legal (PLSS)<input data-prop-role="pr-plss" type="text" class="build-input" value="${_pmEsc(prof.plssLegal)}" placeholder="e.g., Sec 8, T29N R6W" /></label>
      </div>
      </div>
    </section>

    <section class="pc-set-group">
      <div>
        <h2 class="pc-set-group-title">Costs, leases, and safety</h2>
        <p class="pc-set-desc">Annual carrying costs, mineral or lease notes, and critical advisories shown in your Property Report.</p>
      </div>
      <div class="pc-set-card">
      <div class="pc-card-form">
        <label class="pc-field">Annual property tax ($)<input data-prop-role="pr-tax" type="number" step="10" class="build-input" value="${Number.isFinite(Number(prof.propertyTaxEst)) ? Number(prof.propertyTaxEst) : 0}" /></label>
        <label class="pc-field">Insurance carrier<input data-prop-role="pr-ins" type="text" class="build-input" value="${_pmEsc(prof.insuranceCarrier)}" /></label>
        <label class="pc-field">Mineral rights fraction<input data-prop-role="pr-min-frac" type="text" class="build-input" value="${_pmEsc(prof.mineralRightsFraction)}" placeholder="e.g., 1/2" /></label>
        <label class="pc-field">Royalty / lease operator<input data-prop-role="pr-roy-op" type="text" class="build-input" value="${_pmEsc(prof.royaltyOperator)}" /></label>
        <label class="pc-field">Royalty owner ID / RI<input data-prop-role="pr-roy-ri" type="text" class="build-input" value="${_pmEsc(prof.royaltyInterest)}" placeholder="e.g., RI 0.0003776" /></label>
        <label class="pc-field">Royalty monthly est ($)<input data-prop-role="pr-roy-mo" type="number" step="1" class="build-input" value="${Number.isFinite(Number(prof.royaltyMonthlyEst)) ? Number(prof.royaltyMonthlyEst) : 0}" /></label>
        <label class="pc-field" data-span="full">Easements / mineral leases<input data-prop-role="pr-mineral" type="text" class="build-input" value="${_pmEsc(prof.mineralLeaseNotes)}" /></label>
        <label class="pc-field" data-span="full">Safety &amp; critical advisories (appears in property report)<input data-prop-role="pr-safety" type="text" class="build-input" value="${_pmEsc(prof.safetyNotes)}" /></label>
      </div>
      </div>
    </section>

    <div class="pc-set-savebar">
      <span id="prop-details-save-note" class="pc-set-savebar-note" role="status" aria-live="polite">Changes apply after you save</span>
      <button type="button" class="btn-primary" onclick="submitSavePropertyProfile()">Save changes</button>
    </div>

    <section id="prop-history-section" class="pc-set-group">
      ${typeof renderPropertyHistorySectionHtml === "function" ? renderPropertyHistorySectionHtml() : ""}
    </section>
  </div>`;
}

function _renderPropRoomsTab(body, prof, structs) {
  const rooms = getPropertyRoomsList();
  const roomsModeBarHtml = `<div class="seg-bar" role="group" aria-label="Rooms view">
    <button type="button" class="seg-btn" data-active="${_propRoomsMode !== "sketch"}" onclick="setPropRoomsModeUI('list')">Room list (${rooms.length})</button>
    <button type="button" class="seg-btn" data-active="${_propRoomsMode === "sketch"}" onclick="setPropRoomsModeUI('sketch')">2D sketch</button>
  </div>`;

  if (_propRoomsMode === "sketch") {
    body.innerHTML = `<div class="pc-container-wide pc-stack">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">2D room sketcher</h2>
          <p class="pc-set-desc">Draw interior rooms and place doors, windows, outlets, and plumbing fixtures on a snapped grid.</p>
        </div>
        <div class="pc-group-actions">${roomsModeBarHtml}</div>
      </div>
      <div id="prop-dock-host"></div>
    </div>`;
    const host = body.querySelector("#prop-dock-host");
    if (typeof prepareFloorplanSketcherForDock === "function") prepareFloorplanSketcherForDock();
    if (typeof dockModalIntoHost === "function") dockModalIntoHost("floorplan-modal", host);
    return;
  }

  const structOpts = (structs.length ? structs : DEFAULT_SAMPLE_STRUCTURES)
    .map((s) => `<option value="${_pmEsc(s.id)}">${_pmEsc(s.name)}</option>`)
    .join("");

  const floorNameMap = { L1: "Main floor", L2: "Upper floor", B1: "Basement", ATTIC: "Attic", GARAGE: "Garage / bay" };
  const roomsHtml = rooms.length === 0
    ? `<div class="pc-sheet-empty">No rooms yet. Add one with the form below, or switch to <strong>2D sketch</strong> to draw rooms on a grid.</div>`
    : rooms.map((r) => {
      const bldgMatch = (structs || []).find((st) => st.id === r.structId);
      const bldgLabel = bldgMatch ? bldgMatch.name : "Main residence";
      const floorLbl = floorNameMap[r.level] || r.level || "Main floor";
      return `
      <div class="pc-item-row">
        <div class="pc-item-row-main">
          <div class="pc-item-row-name"><span>${_pmEsc(r.name)}</span><span class="pc-status-tag">${_pmEsc(bldgLabel)} · ${_pmEsc(floorLbl)}</span></div>
          <div class="equip-meta pc-num">${Number(r.widthFt || 0)}' × ${Number(r.lengthFt || 0)}' · ceiling ${Number(r.ceilingFt || 8)}' · ${_pmEsc(r.floorType || "Finished")}</div>
          ${r.notes ? `<div class="equip-meta">${_pmEsc(r.notes)}</div>` : ""}
        </div>
        <div class="pc-item-row-actions">
          <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deletePropertyRoomUI('${_pmEsc(r.id)}')" aria-label="Delete ${_pmEsc(r.name)}">Delete</button>
        </div>
      </div>`;
    }).join("");

  body.innerHTML = `<div class="pc-container pc-stack">
    <section class="pc-set-group" aria-labelledby="prop-rooms-title">
      <div class="pc-group-head">
        <div>
          <h2 id="prop-rooms-title" class="pc-set-group-title">Rooms <span class="pc-sheet-count">${rooms.length}</span></h2>
          <p class="pc-set-desc">Room sizes, ceiling heights, finishes, and notes about outlets or plumbing.</p>
        </div>
        <div class="pc-group-actions">${roomsModeBarHtml}</div>
      </div>
      <div class="pc-set-card">${roomsHtml}</div>
    </section>

    <section class="pc-set-group" aria-labelledby="prop-room-add-title">
      <h2 id="prop-room-add-title" class="pc-set-group-title">Add a room</h2>
      <div class="pc-set-card">
        <div class="pc-card-form pc-card-form-3">
          <label class="pc-field">Building<select data-prop-role="rm-struct" class="build-select">${structOpts}</select></label>
          <label class="pc-field">Level<select data-prop-role="rm-level" class="build-select"><option value="L1">Main floor</option><option value="L2">Upper floor</option><option value="B1">Basement</option><option value="ATTIC">Attic</option><option value="GARAGE">Garage / bay</option></select></label>
          <label class="pc-field">Room name<input data-prop-role="rm-name" type="text" class="build-input" placeholder="e.g., Mudroom" /></label>
          <label class="pc-field">Width (ft)<input data-prop-role="rm-w" type="number" class="build-input" value="12" /></label>
          <label class="pc-field">Length (ft)<input data-prop-role="rm-l" type="number" class="build-input" value="14" /></label>
          <label class="pc-field">Ceiling (ft)<input data-prop-role="rm-clg" type="number" step="0.5" class="build-input" value="8" /></label>
          <label class="pc-field">Finish<input data-prop-role="rm-floor" type="text" class="build-input" value="Hardwood / Concrete" /></label>
          <label class="pc-field" data-span="2">Room notes (outlets, plumbing, etc.)<input data-prop-role="rm-notes" type="text" class="build-input" placeholder="Floor drain, sub-panel, egress…" /></label>
        </div>
        <div class="pc-card-foot">
          <button type="button" class="btn-primary" onclick="submitAddPropertyRoomUI()">Save room</button>
        </div>
      </div>
    </section>
  </div>`;
}

function _renderPropLandTab(body, prof, structs) {
  const features = getPropertySiteFeaturesList();
  const landModeBarHtml = `<div class="seg-bar" role="group" aria-label="Land view">
    <button type="button" class="seg-btn" data-active="${_propLandMode !== "satcal"}" onclick="setPropLandModeUI('features')">Boundary and features (${features.length})</button>
    <button type="button" class="seg-btn" data-active="${_propLandMode === "satcal"}" onclick="setPropLandModeUI('satcal')">Satellite scale</button>
  </div>`;

  if (_propLandMode === "satcal") {
    body.innerHTML = `<div class="pc-container-wide pc-stack">
      <div class="pc-group-head">
        <div>
          <h2 class="pc-set-group-title">Satellite map scale</h2>
          <p class="pc-set-desc">Click two points along a known measurement on an aerial image to scale your parcel automatically.</p>
        </div>
        <div class="pc-group-actions">${landModeBarHtml}</div>
      </div>
      <div id="prop-dock-host"></div>
    </div>`;
    const host = body.querySelector("#prop-dock-host");
    if (typeof prepareSatCalibratorForDock === "function") prepareSatCalibratorForDock();
    if (typeof dockModalIntoHost === "function") dockModalIntoHost("sat-cal-modal", host);
    return;
  }

  const kindOpts = ["Paddock / Fence", "Driveway / Culvert", "Forestry / Trees", "Well / Septic / Tank", "Soil / Legal / GIS", "Photo Lens"]
    .map((k) => `<option value="${k}">${k}</option>`)
    .join("");
  const featHtml = features.length === 0
    ? `<div class="pc-sheet-empty">No land features yet. Draw a line in the 3D view, or add one with the form below.</div>`
    : features.map((f) => {
      const apwa = typeof inferApwa811FromFeature === "function" ? inferApwa811FromFeature(f) : null;
      const apwaTag = apwa && typeof renderApwa811BadgeHtml === "function" ? renderApwa811BadgeHtml(apwa.key) : "";
      const qlTag = f.qualityLevel ? `<span class="pc-status-tag">${_pmEsc(f.qualityLevel)}</span>` : "";
      return `
      <div class="pc-item-row">
        <div class="pc-item-row-main">
          <div class="pc-item-row-name"><span>${_pmEsc(f.name)}</span><span class="pc-status-tag">${_pmEsc(f.kind || "Site")}</span>${apwaTag}${qlTag}</div>
          <div class="equip-meta">${[f.dimsOrQty, f.location, f.status].filter(Boolean).map(_pmEsc).join(" · ")}</div>
          ${f.notes ? `<div class="equip-meta">${_pmEsc(f.notes)}</div>` : ""}
        </div>
        <div class="pc-item-row-actions">
          <button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deletePropertySiteFeatureUI('${_pmEsc(f.id)}')" aria-label="Delete ${_pmEsc(f.name)}">Delete</button>
        </div>
      </div>`;
    }).join("");

  const apwaKeyHtml = typeof renderApwa811AndAsceKeyHtml === "function" ? renderApwa811AndAsceKeyHtml() : "";
  const gisRoundTripHtml = typeof renderGisRoundTripExportCardHtml === "function" ? renderGisRoundTripExportCardHtml(prof) : "";

  body.innerHTML = `<div class="pc-container pc-stack">
    <section class="pc-set-group" aria-labelledby="prop-land-title">
      <div class="pc-group-head">
        <div>
          <h2 id="prop-land-title" class="pc-set-group-title">Land features <span class="pc-sheet-count">${features.length}</span></h2>
          <p class="pc-set-desc">Driveways, fences, wells, septic areas, and buried utility runs.</p>
        </div>
        <div class="pc-group-actions">${landModeBarHtml}</div>
      </div>
      <div class="pc-set-card">
        ${featHtml}
        <div class="pc-set-row pc-set-row-stack pc-row-divider">
          <div class="pc-set-text">
            <div class="pc-set-label">Draw lines on your land</div>
            <p class="pc-set-desc">Pick a type, then click points across your property in the 3D view.</p>
          </div>
          <div class="pc-set-control pc-set-control-start">
            <button type="button" class="btn-secondary" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('driveway')">Driveway</button>
            <button type="button" class="btn-secondary" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('fence')">Fence</button>
            <button type="button" class="btn-secondary" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('water')">Water line</button>
            <button type="button" class="btn-secondary" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('electric')">Electric line</button>
            <button type="button" class="btn-secondary" onclick="if(typeof startPathDrawMode==='function') startPathDrawMode('propane')">Propane line</button>
          </div>
        </div>
      </div>
      ${apwaKeyHtml}
      <details class="pc-form-card prop-feat-add-form">
        <summary class="pc-form-summary"><span id="prop-feat-add-title">Add a land feature</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
        <div class="pc-form-body">
          <div class="pc-card-form pc-card-form-3" style="padding:0;">
            <label class="pc-field">Feature type<select data-prop-role="sf-kind" class="build-select">${kindOpts}</select></label>
            <label class="pc-field">Feature name<input data-prop-role="sf-name" type="text" class="build-input" placeholder="e.g., North paddock fence" /></label>
            <label class="pc-field">Dimensions / qty<input data-prop-role="sf-dims" type="text" class="build-input" placeholder="e.g., 600 LF" /></label>
            <label class="pc-field">Status<input data-prop-role="sf-status" type="text" class="build-input" value="Verified" /></label>
            <label class="pc-field">Position west (ft)<input data-prop-role="sf-x" type="number" class="build-input" placeholder="0" /></label>
            <label class="pc-field">Position north (ft)<input data-prop-role="sf-y" type="number" class="build-input" placeholder="0" /></label>
            <label class="pc-field">Width (ft)<input data-prop-role="sf-w" type="number" class="build-input" placeholder="Width" /></label>
            <label class="pc-field">Length or radius (ft)<input data-prop-role="sf-l" type="number" class="build-input" placeholder="Length or radius" /></label>
            <label class="pc-field" data-span="full">Details / notes<input data-prop-role="sf-notes" type="text" class="build-input" placeholder="Material, setback rule, valve location…" /></label>
          </div>
          <div class="pc-form-actions">
            <button type="button" class="btn-secondary" onclick="startPlaceSiteFeatureFromFormUI()">Place in 3D view</button>
            <button type="button" class="btn-primary" onclick="submitAddSiteFeatureUI()">Add feature</button>
          </div>
        </div>
      </details>
    </section>

    <section class="pc-set-group" aria-labelledby="prop-bnd-title">
      <div>
        <h2 id="prop-bnd-title" class="pc-set-group-title">Legal deed boundary</h2>
        <p class="pc-set-desc">Your boundary sets the lot outline in 3D, setback checks, and the permit site plan.</p>
      </div>
      ${typeof renderDeedImporterCardHtml === "function" ? renderDeedImporterCardHtml(prof) : ""}
    </section>

    <section class="pc-set-group" aria-labelledby="prop-loc-title">
      <h2 id="prop-loc-title" class="pc-set-group-title">Location lookup and GPS map sharing</h2>
      ${typeof renderGisOnboardingCardHtml === "function" ? renderGisOnboardingCardHtml(prof) : ""}
      ${gisRoundTripHtml}
    </section>
  </div>`;
}

function submitCreateNewProperty() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  const name = String(body.querySelector("[data-prop-role='new-name']")?.value || "").trim() || "New Property";
  const code = String(body.querySelector("[data-prop-role='new-code']")?.value || "").trim() || "PROP-01";
  const address = String(body.querySelector("[data-prop-role='new-addr']")?.value || "").trim();
  const wsPath = String(body.querySelector("[data-prop-role='new-ws']")?.value || "").trim();
  const lotW = Number(body.querySelector("[data-prop-role='new-w']")?.value || 240) || 240;
  const lotD = Number(body.querySelector("[data-prop-role='new-d']")?.value || 240) || 240;
  const snow = Number(body.querySelector("[data-prop-role='new-snow']")?.value || 35) || 35;
  const frost = Number(body.querySelector("[data-prop-role='new-frost']")?.value || 36) || 36;
  const seed = !!body.querySelector("[data-prop-role='new-starter']")?.checked;

  const prof = {
    ...DEFAULT_PROPERTY_PROFILE,
    name,
    code,
    address,
    lotWidthFt: lotW,
    lotDepthFt: lotD,
    acreage: Number(((lotW * lotD) / 43560).toFixed(2)),
    climateSnowPsf: snow,
    climateFrostIn: frost
  };
  const structs = seed ? JSON.parse(JSON.stringify(DEFAULT_SAMPLE_STRUCTURES)) : [];
  const root = _pmRoot();
  root.__parcelCraftActiveRichPack = null;

  if (typeof root.__createPropertyWorkspace === "function" && (wsPath || isCloudWebRuntime())) {
    root.__createPropertyWorkspace(wsPath, prof, structs);
  } else {
    purgePropertyBrowserCache();
    resetAllInMemoryPropertyState();
    setPropertyStructuresList(structs);
    setActivePropertyProfile(prof, false);
    if (typeof showDesktopToast === "function") {
      showDesktopToast("Property Created", `${name} (${snow} psf / ${frost}" frost)`, { hideFileActions: true });
    }
  }
  _propSwitchSubView = null;
  closePropertyHubModal();
}

function submitOpenExistingProperty() {
  const body = document.getElementById("prop-body");
  const wsPath = String(body?.querySelector("[data-prop-role='open-ws']")?.value || "").trim();
  if (!wsPath) return;
  const root = _pmRoot();
  if (typeof root.__openExistingPropertyFolder === "function") {
    root.__openExistingPropertyFolder(wsPath);
    closePropertyHubModal();
  }
}

async function browseAndOpenPropertyFolderUI() {
  const root = _pmRoot();
  if (typeof root.__pickWorkspaceFolderNative !== "function") {
    if (typeof showDesktopToast === "function") {
      showDesktopToast("Folder Picker", "Paste a folder path or use Import Property File (.json) in browser mode.", { hideFileActions: true });
    }
    return null;
  }
  try {
    const picked = await root.__pickWorkspaceFolderNative();
    if (!picked) return null;
    const inp = document.querySelector("#prop-body [data-prop-role='open-ws']");
    if (inp) inp.value = picked;
    if (typeof root.__openExistingPropertyFolder === "function") {
      await root.__openExistingPropertyFolder(picked);
      closePropertyHubModal();
    }
    return picked;
  } catch (err) {
    if (typeof showDesktopToast === "function") {
      showDesktopToast("Browse Error", String(err || "Unable to pick folder"), { hideFileActions: true });
    }
    return null;
  }
}

function triggerPropertySeedFilePicker(btnEl) {
  const wrap = btnEl ? btnEl.parentElement : null;
  const inp = wrap?.querySelector?.("[data-prop-role='seed-file']") || document.querySelector("[data-prop-role='seed-file']");
  if (!inp) return false;
  inp.value = "";
  inp.click();
  return true;
}

function switchRegisteredProperty(id) {
  const root = _pmRoot();
  if (typeof root.__switchActiveProperty === "function") {
    root.__switchActiveProperty(id);
  }
}

function unregisterPropertyEntry(id) {
  const root = _pmRoot();
  if (typeof root.__removePropertyRegistration === "function") {
    root.__removePropertyRegistration(id);
  }
}

function selectStructureForEdit(id) {
  _propBuildingView = "form";
  _editingStructId = id;
  renderPropertyHubModal();
}

function submitPropertyStructureUI() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  const name = String(body.querySelector("[data-prop-role='st-name']")?.value || "").trim();
  if (!name) return;
  const cur = getPropertyStructuresList().slice();
  const existingIdx = _editingStructId ? cur.findIndex((s) => s.id === _editingStructId) : -1;
  const existing = existingIdx >= 0 ? cur[existingIdx] : null;
  const rawCode = String(body.querySelector("[data-prop-role='st-code']")?.value || "").trim();
  const fallbackCode = existing ? existing.code : `STR-${String(cur.length + 1).padStart(2, "0")}`;
  const newCode = rawCode || fallbackCode;
  const rawBnum = body.querySelector("[data-prop-role='st-bnum']")?.value;
  const newBuildingNumber = rawBnum !== undefined && rawBnum !== "" && Number.isFinite(Number(rawBnum))
    ? Math.max(0, Math.round(Number(rawBnum)))
    : (existing ? existing.buildingNumber : null);

  const floorType = String(body.querySelector("[data-prop-role='st-floor']")?.value || "slab").trim();
  const metaObj = {
    constructionType: String(body.querySelector("[data-prop-role='st-const']")?.value || "IRC Light-Frame").trim(),
    yearBuilt: String(body.querySelector("[data-prop-role='st-year']")?.value || "").trim(),
    grossSqFt: Number(body.querySelector("[data-prop-role='st-sqft']")?.value || 0) || 0,
    siding: String(body.querySelector("[data-prop-role='st-siding']")?.value || "").trim(),
    roofMaterial: String(body.querySelector("[data-prop-role='st-roofmat']")?.value || "").trim(),
    confidence: String(body.querySelector("[data-prop-role='st-conf']")?.value || "VERIFIED").trim(),
    parentStructId: String(body.querySelector("[data-prop-role='st-parent']")?.value || "").trim()
  };
  const root = _pmRoot();
  const item = {
    id: existing ? existing.id : (_editingStructId || `STR-${Date.now().toString(36).toUpperCase()}`),
    uuid: existing && existing.uuid ? existing.uuid : (typeof root.generateStructureUuid === "function" ? root.generateStructureUuid(name) : undefined),
    code: existing ? existing.code : newCode,
    buildingNumber: existing ? existing.buildingNumber : newBuildingNumber,
    formerCodes: existing && Array.isArray(existing.formerCodes) ? existing.formerCodes.slice() : [],
    name,
    category: String(body.querySelector("[data-prop-role='st-cat']")?.value || "Outbuildings"),
    roofType: String(body.querySelector("[data-prop-role='st-roof']")?.value || "gable"),
    widthFt: Number(body.querySelector("[data-prop-role='st-w']")?.value || 32) || 32,
    lengthFt: Number(body.querySelector("[data-prop-role='st-l']")?.value || 40) || 40,
    xFt: Number(body.querySelector("[data-prop-role='st-x']")?.value || 100) || 100,
    yFt: Number(body.querySelector("[data-prop-role='st-y']")?.value || 100) || 100,
    zFt: 0,
    eaveFt: Number(body.querySelector("[data-prop-role='st-eave']")?.value || 10) || 10,
    ridgeFt: Number(body.querySelector("[data-prop-role='st-ridge']")?.value || 16) || 16,
    rotDeg: Number(body.querySelector("[data-prop-role='st-rot']")?.value || 0) || 0,
    hasBasement: !!body.querySelector("[data-prop-role='st-bsmt']")?.checked,
    basementDepthFt: 8,
    wallColor: String(body.querySelector("[data-prop-role='st-wcol']")?.value || "#cbd5e1").trim(),
    roofColor: String(body.querySelector("[data-prop-role='st-rcol']")?.value || "#334155").trim(),
    floorType,
    notes: String(body.querySelector("[data-prop-role='st-notes']")?.value || "").trim(),
    metaJson: JSON.stringify(metaObj)
  };

  if (existingIdx >= 0) cur[existingIdx] = item;
  else cur.push(item);

  _propBuildingView = "list";
  _editingStructId = null;
  const savedList = setPropertyStructuresList(cur);
  const savedItem = savedList.find((s) => s.id === item.id) || item;
  if (existing && (existing.code !== newCode || existing.buildingNumber !== newBuildingNumber) && typeof root.cascadeStructureRenumbering === "function") {
    root.cascadeStructureRenumbering([{
      uuid: savedItem.uuid,
      newCode,
      newBuildingNumber
    }]);
  } else if (typeof root.__savePropertyStructureRemote === "function") {
    root.__savePropertyStructureRemote(savedItem);
  }
  renderPropertyHubModal();
}

function deletePropertyStructureUI(id) {
  const root = _pmRoot();
  const prev = getPropertyStructuresList().find((s) => s && s.id === id);
  if (typeof root.createAutoSafetyBackup === "function") {
    root.createAutoSafetyBackup("pre-delete");
  }
  setPropertyStructuresList(getPropertyStructuresList().filter((s) => s.id !== id));
  if (typeof root.__deletePropertyStructureRemote === "function") {
    root.__deletePropertyStructureRemote(id);
  }
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.name || "Building",
      undo: () => {
        const list = getPropertyStructuresList().slice();
        if (!list.some((s) => s && s.id === snap.id)) list.push(snap);
        setPropertyStructuresList(list);
        if (typeof root.__savePropertyStructureRemote === "function") root.__savePropertyStructureRemote(snap);
        renderPropertyHubModal();
      },
      redo: () => {
        setPropertyStructuresList(getPropertyStructuresList().filter((s) => s.id !== snap.id));
        if (typeof root.__deletePropertyStructureRemote === "function") root.__deletePropertyStructureRemote(snap.id);
        renderPropertyHubModal();
      }
    });
  }
  renderPropertyHubModal();
}

function onPropAerialFileSelected(inp) {
  const file = inp && inp.files && inp.files[0];
  if (!file || typeof FileReader === "undefined") return;
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    const b64 = dataUrl.includes(";base64,") ? dataUrl.split(";base64,")[1] : dataUrl;
    const p = { ...getActivePropertyProfile(), aerialB64: b64 };
    setActivePropertyProfile(p, true);
    const root = _pmRoot();
    root.GROUND_JPG_B64 = b64;
    if (typeof loadBaseOrthoTexture === "function") {
      loadBaseOrthoTexture(b64, (t) => { if (typeof groundGisTex !== "undefined") groundGisTex = t; requestRender?.(); });
    }
  };
  reader.readAsDataURL(file);
}

function exportAllStructuresAndRebuild() {
  syncParametricPropertyRegistries(getActivePropertyProfile(), getPropertyStructuresList());
  if (typeof sceneDirty !== "undefined") { sceneDirty = true; requestRender?.(); }
}

function submitSavePropertyProfile() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  const cur = getActivePropertyProfile();
  const next = {
    ...cur,
    name: String(body.querySelector("[data-prop-role='pr-name']")?.value || cur.name).trim(),
    code: String(body.querySelector("[data-prop-role='pr-code']")?.value || cur.code).trim(),
    parcelId: String(body.querySelector("[data-prop-role='pr-parcel']")?.value || "").trim(),
    address: String(body.querySelector("[data-prop-role='pr-addr']")?.value || "").trim(),
    municipality: String(body.querySelector("[data-prop-role='pr-muni']")?.value || "").trim(),
    acreage: Number(body.querySelector("[data-prop-role='pr-acres']")?.value || cur.acreage) || cur.acreage,
    lotWidthFt: Number(body.querySelector("[data-prop-role='pr-lotw']")?.value || cur.lotWidthFt) || cur.lotWidthFt,
    lotDepthFt: Number(body.querySelector("[data-prop-role='pr-lotd']")?.value || cur.lotDepthFt) || cur.lotDepthFt,
    latitudeDeg: Number(body.querySelector("[data-prop-role='pr-lat']")?.value || cur.latitudeDeg) || cur.latitudeDeg,
    climateSnowPsf: Number(body.querySelector("[data-prop-role='pr-snow']")?.value || cur.climateSnowPsf) || 35,
    climateFrostIn: Number(body.querySelector("[data-prop-role='pr-frost']")?.value || cur.climateFrostIn) || 36,
    datumLabel: String(body.querySelector("[data-prop-role='pr-datum']")?.value || cur.datumLabel).trim(),
    frostFreeStartMonth: Number(body.querySelector("[data-prop-role='pr-ffstart']")?.value || 4) || 4,
    utilityElectric: String(body.querySelector("[data-prop-role='pr-elec']")?.value || "").trim(),
    utilityFuel: String(body.querySelector("[data-prop-role='pr-fuel']")?.value || "").trim(),
    utilityWater: String(body.querySelector("[data-prop-role='pr-water']")?.value || "").trim(),
    soilPrimary: String(body.querySelector("[data-prop-role='pr-soil-pri']")?.value || "").trim(),
    soilSecondary: String(body.querySelector("[data-prop-role='pr-soil-sec']")?.value || "").trim(),
    soilNotes: String(body.querySelector("[data-prop-role='pr-soil-notes']")?.value || "").trim(),
    legalSetbacks: String(body.querySelector("[data-prop-role='pr-setbacks']")?.value || "").trim(),
    legalDescription: String(body.querySelector("[data-prop-role='pr-legal-desc']")?.value || "").trim(),
    mineralLeaseNotes: String(body.querySelector("[data-prop-role='pr-mineral']")?.value || "").trim(),
    wellSpecs: String(body.querySelector("[data-prop-role='pr-well']")?.value || "").trim(),
    septicSpecs: String(body.querySelector("[data-prop-role='pr-septic']")?.value || "").trim(),
    fuelSpecs: String(body.querySelector("[data-prop-role='pr-fuel-sp']")?.value || "").trim(),
    accessDrivewayNotes: String(body.querySelector("[data-prop-role='pr-access']")?.value || "").trim(),
    owners: String(body.querySelector("[data-prop-role='pr-owners']")?.value || "").trim(),
    acquiredDate: String(body.querySelector("[data-prop-role='pr-acq-date']")?.value || "").trim(),
    priorOwners: String(body.querySelector("[data-prop-role='pr-prior']")?.value || "").trim(),
    plssLegal: String(body.querySelector("[data-prop-role='pr-plss']")?.value || "").trim(),
    mineralRightsFraction: String(body.querySelector("[data-prop-role='pr-min-frac']")?.value || "").trim(),
    royaltyOperator: String(body.querySelector("[data-prop-role='pr-roy-op']")?.value || "").trim(),
    royaltyInterest: String(body.querySelector("[data-prop-role='pr-roy-ri']")?.value || "").trim(),
    royaltyMonthlyEst: Number(body.querySelector("[data-prop-role='pr-roy-mo']")?.value || 0) || 0,
    propertyTaxEst: Number(body.querySelector("[data-prop-role='pr-tax']")?.value || 0) || 0,
    insuranceCarrier: String(body.querySelector("[data-prop-role='pr-ins']")?.value || "").trim(),
    telecomProviders: String(body.querySelector("[data-prop-role='pr-telecom']")?.value || "").trim(),
    safetyNotes: String(body.querySelector("[data-prop-role='pr-safety']")?.value || "").trim()
  };
  setActivePropertyProfile(next, true);
  renderPropertyHubModal();
  const note = document.querySelector("#prop-body #prop-details-save-note");
  if (note) {
    const t = new Date();
    note.textContent = `Saved at ${t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    note.setAttribute("data-state", "saved");
  }
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Property details saved", `${next.name} · ${next.climateSnowPsf} psf snow · ${next.climateFrostIn}" frost`, { hideFileActions: true });
  }
}

function markPropertyDetailsDirty(isDirty) {
  const note = document.querySelector("#prop-body #prop-details-save-note");
  if (!note) return;
  note.textContent = isDirty ? "You have unsaved changes" : "Changes apply after you save";
  note.setAttribute("data-state", isDirty ? "dirty" : "idle");
}
if (typeof window !== "undefined") window.markPropertyDetailsDirty = markPropertyDetailsDirty;

function submitAddPropertyRoomUI() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  const name = String(body.querySelector("[data-prop-role='rm-name']")?.value || "").trim();
  if (!name) return;
  const rm = {
    id: `RM-${Date.now().toString(36).toUpperCase()}`,
    structId: String(body.querySelector("[data-prop-role='rm-struct']")?.value || "STR-01").trim(),
    level: String(body.querySelector("[data-prop-role='rm-level']")?.value || "L1").trim(),
    name,
    widthFt: Number(body.querySelector("[data-prop-role='rm-w']")?.value || 12) || 12,
    lengthFt: Number(body.querySelector("[data-prop-role='rm-l']")?.value || 14) || 14,
    ceilingFt: Number(body.querySelector("[data-prop-role='rm-clg']")?.value || 8) || 8,
    floorType: String(body.querySelector("[data-prop-role='rm-floor']")?.value || "Finished").trim(),
    notes: String(body.querySelector("[data-prop-role='rm-notes']")?.value || "").trim()
  };
  const next = getPropertyRoomsList().slice();
  next.push(rm);
  savePropertyRoomsList(next, true);
  renderPropertyHubModal();
}

function deletePropertyRoomUI(roomId) {
  const prev = getPropertyRoomsList().find((r) => r && r.id === roomId);
  savePropertyRoomsList(getPropertyRoomsList().filter((r) => r.id !== roomId), true);
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.name || "Room",
      undo: () => {
        const list = getPropertyRoomsList().slice();
        if (!list.some((r) => r && r.id === snap.id)) list.push(snap);
        savePropertyRoomsList(list, true);
        renderPropertyHubModal();
      },
      redo: () => {
        savePropertyRoomsList(getPropertyRoomsList().filter((r) => r.id !== snap.id), true);
        renderPropertyHubModal();
      }
    });
  }
  renderPropertyHubModal();
}

function submitAddSiteFeatureUI() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  const name = String(body.querySelector("[data-prop-role='sf-name']")?.value || "").trim();
  if (!name) return;
  const feat = {
    id: `SF-${Date.now().toString(36).toUpperCase()}`,
    kind: String(body.querySelector("[data-prop-role='sf-kind']")?.value || "Site").trim(),
    name,
    dimsOrQty: String(body.querySelector("[data-prop-role='sf-dims']")?.value || "").trim(),
    location: "",
    status: String(body.querySelector("[data-prop-role='sf-status']")?.value || "Verified").trim(),
    notes: String(body.querySelector("[data-prop-role='sf-notes']")?.value || "").trim(),
    xFt: Number(body.querySelector("[data-prop-role='sf-x']")?.value || 0) || 0,
    yFt: Number(body.querySelector("[data-prop-role='sf-y']")?.value || 0) || 0,
    widthFt: Number(body.querySelector("[data-prop-role='sf-w']")?.value || 0) || 0,
    lengthFt: Number(body.querySelector("[data-prop-role='sf-l']")?.value || 0) || 0
  };
  const next = getPropertySiteFeaturesList().slice();
  next.push(feat);
  savePropertySiteFeaturesList(next, true);
  if (typeof sceneDirty !== "undefined") { sceneDirty = true; requestRender?.(); }
  renderPropertyHubModal();
}

function deletePropertySiteFeatureUI(featId) {
  const prev = getPropertySiteFeaturesList().find((f) => f && f.id === featId);
  savePropertySiteFeaturesList(getPropertySiteFeaturesList().filter((f) => f.id !== featId), true);
  if (typeof sceneDirty !== "undefined") { sceneDirty = true; requestRender?.(); }
  if (prev && typeof pushGlobalUndo === "function") {
    const snap = JSON.parse(JSON.stringify(prev));
    pushGlobalUndo({
      label: snap.name || "Yard Feature",
      undo: () => {
        const list = getPropertySiteFeaturesList().slice();
        if (!list.some((f) => f && f.id === snap.id)) list.push(snap);
        savePropertySiteFeaturesList(list, true);
        if (typeof sceneDirty !== "undefined") { sceneDirty = true; requestRender?.(); }
        renderPropertyHubModal();
      },
      redo: () => {
        savePropertySiteFeaturesList(getPropertySiteFeaturesList().filter((f) => f.id !== snap.id), true);
        if (typeof sceneDirty !== "undefined") { sceneDirty = true; requestRender?.(); }
        renderPropertyHubModal();
      }
    });
  }
  renderPropertyHubModal();
}

function startPlaceStructureFromFormUI() {
  const body = document.getElementById("prop-body");
  if (!body || typeof startMapPlacementMode !== "function") return;
  const name = String(body.querySelector("[data-prop-role='st-name']")?.value || "").trim() || "New Building";
  const category = String(body.querySelector("[data-prop-role='st-cat']")?.value || "Outbuildings");
  const roofType = String(body.querySelector("[data-prop-role='st-roof']")?.value || "gable");
  const constructionType = String(body.querySelector("[data-prop-role='st-const']")?.value || "IRC Light-Frame");
  const widthFt = Number(body.querySelector("[data-prop-role='st-w']")?.value || 32) || 32;
  const lengthFt = Number(body.querySelector("[data-prop-role='st-l']")?.value || 40) || 40;
  const eaveFt = Number(body.querySelector("[data-prop-role='st-eave']")?.value || 10) || 10;
  const ridgeFt = Number(body.querySelector("[data-prop-role='st-ridge']")?.value || 16) || 16;
  const rotDeg = Number(body.querySelector("[data-prop-role='st-rot']")?.value || 0) || 0;
  const floorType = String(body.querySelector("[data-prop-role='st-floor']")?.value || "slab");
  const hasBasement = !!body.querySelector("[data-prop-role='st-bsmt']")?.checked;
  const wallColor = String(body.querySelector("[data-prop-role='st-wcol']")?.value || "#cbd5e1");
  const roofColor = String(body.querySelector("[data-prop-role='st-rcol']")?.value || "#334155");
  const notes = String(body.querySelector("[data-prop-role='st-notes']")?.value || "");
  startMapPlacementMode({
    kind: "structure",
    template: {
      id: _editingStructId || "",
      name, category, roofType, constructionType,
      widthFt, lengthFt, eaveFt, ridgeFt, rotDeg,
      floorType, hasBasement, wallColor, roofColor, notes
    }
  });
}

function quickPlaceBuildingPresetUI(presetKey) {
  if (typeof startMapPlacementMode !== "function") return;
  const tpls = typeof STARTER_BUILDING_TEMPLATES !== "undefined" ? STARTER_BUILDING_TEMPLATES : {};
  const t = tpls[presetKey] || { name: "Outbuilding", category: "Outbuildings", widthFt: 24, lengthFt: 32, eaveFt: 10, ridgeFt: 15, constructionType: "Pole Barn" };
  startMapPlacementMode({
    kind: "structure",
    template: { ...t, id: "", code: "" }
  });
}

function startPlaceSiteFeatureFromFormUI() {
  const body = document.getElementById("prop-body");
  if (!body || typeof startMapPlacementMode !== "function") return;
  const kind = String(body.querySelector("[data-prop-role='sf-kind']")?.value || "Paddock / Fence");
  const name = String(body.querySelector("[data-prop-role='sf-name']")?.value || "").trim() || kind;
  const dimsOrQty = String(body.querySelector("[data-prop-role='sf-dims']")?.value || "").trim();
  const notes = String(body.querySelector("[data-prop-role='sf-notes']")?.value || "").trim();
  const status = String(body.querySelector("[data-prop-role='sf-status']")?.value || "Verified").trim();
  const w = Number(body.querySelector("[data-prop-role='sf-w']")?.value || 20) || 20;
  const l = Number(body.querySelector("[data-prop-role='sf-l']")?.value || 20) || 20;
  const isRing = kind.includes("GIS") || dimsOrQty.toLowerCase().includes("radius");
  startMapPlacementMode({
    kind: "siteFeature",
    template: {
      kind, name, dimsOrQty, notes, status,
      widthFt: w,
      lengthFt: l,
      radiusFt: isRing ? Math.max(w, l) : 0
    }
  });
}

function applyPropertySeedBundle(seedObj, persistRemote = true) {
  if (!seedObj || typeof seedObj !== "object") return false;
  const rootPre = _pmRoot();
  if (persistRemote && typeof rootPre.createAutoSafetyBackup === "function") {
    rootPre.createAutoSafetyBackup("pre-import");
  }
  const root = _pmRoot();
  root.__parcelCraftActiveRichPack = null;

  if (Array.isArray(seedObj.structures)) {
    setPropertyStructuresList(seedObj.structures);
    if (persistRemote && typeof root.__savePropertyStructureRemote === "function") {
      seedObj.structures.forEach((s) => root.__savePropertyStructureRemote(s));
    }
  }
  if (Array.isArray(seedObj.rooms)) {
    savePropertyRoomsList(seedObj.rooms, persistRemote);
  }
  if (Array.isArray(seedObj.siteFeatures)) {
    savePropertySiteFeaturesList(seedObj.siteFeatures, persistRemote);
  }
  if (Array.isArray(seedObj.equipment)) {
    root.__activePropertyEquipment = seedObj.equipment.slice();
    if (isLocalPropertyCacheAllowed()) {
      try { if (typeof localStorage !== "undefined") localStorage.setItem("parcelcraft_equipment_v1", JSON.stringify(root.__activePropertyEquipment)); } catch (e) {}
    }
    if (persistRemote && typeof root.__persistPropertyEquipment === "function") {
      root.__persistPropertyEquipment(root.__activePropertyEquipment);
    }
  }
  if (Array.isArray(seedObj.customGaps) && typeof saveCustomGapsList === "function") {
    saveCustomGapsList(seedObj.customGaps, persistRemote);
  }
  if (Array.isArray(seedObj.accounts) && typeof savePropertyAccountsList === "function") {
    savePropertyAccountsList(seedObj.accounts, persistRemote);
  }
  if (Array.isArray(seedObj.labTests) && typeof savePropertyLabTestsList === "function") {
    savePropertyLabTestsList(seedObj.labTests, persistRemote);
  }
  if (Array.isArray(seedObj.expenses) && typeof savePropertyExpensesList === "function") {
    savePropertyExpensesList(seedObj.expenses, persistRemote);
  }
  if (Array.isArray(seedObj.history) && typeof savePropertyHistoryList === "function") {
    savePropertyHistoryList(seedObj.history, persistRemote);
  }
  if (seedObj.wbsPlan && Array.isArray(seedObj.wbsPlan.work_packages) && typeof saveWbsPlanData === "function") {
    saveWbsPlanData(seedObj.wbsPlan, persistRemote);
  }
  if (Array.isArray(seedObj.panelsRows) && typeof saveEditablePanelsRows === "function") {
    saveEditablePanelsRows(seedObj.panelsRows, persistRemote);
  }
  if (Array.isArray(seedObj.waterRows) && typeof saveEditableWaterRows === "function") {
    saveEditableWaterRows(seedObj.waterRows, persistRemote);
  }
  if (Array.isArray(seedObj.scenarios) && typeof saveScenariosToStorage === "function" && typeof SCEN_STATE !== "undefined") {
    SCEN_STATE.scenarios = seedObj.scenarios;
    saveScenariosToStorage();
  }
  if (Array.isArray(seedObj.maintenanceTasks) && typeof saveMaintenanceTasksList === "function") {
    saveMaintenanceTasksList(seedObj.maintenanceTasks, persistRemote);
  }
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem("parcelcraft_onboarding_done_v1", "1");
  } catch (e) {}
  if (typeof closeOnboardingWizard === "function") {
    const om = document.getElementById("onboarding-modal");
    if (om) om.style.display = "none";
  }
  if (typeof renderSetupChecklistUI === "function") renderSetupChecklistUI();

  let savedProf = getActivePropertyProfile();
  if (seedObj.profile && typeof seedObj.profile === "object") {
    const cleanProf = { ...DEFAULT_PROPERTY_PROFILE, ...seedObj.profile, sceneMode: "parametric" };
    savedProf = setActivePropertyProfile(cleanProf, persistRemote);
  }
  if (typeof state !== "undefined" && state && state.target && savedProf) {
    const lw = Number(savedProf.lotWidthFt || 240);
    const ld = Number(savedProf.lotDepthFt || 240);
    state.target.x = -lw * 0.42;
    state.target.y = ld * 0.48;
    state.dist = Math.max(180, Math.max(lw, ld) * 0.92);
  }
  if (typeof syncParametricPropertyRegistries === "function") {
    syncParametricPropertyRegistries(savedProf, getPropertyStructuresList());
  }
  if (typeof applyPropertyClimateToCalculators === "function") {
    applyPropertyClimateToCalculators(savedProf);
  }
  syncPropertyHeaderBranding();
  if (typeof populatePresetSelect === "function") populatePresetSelect();
  if (typeof sceneDirty !== "undefined") { sceneDirty = true; }
  if (typeof shadowDirty !== "undefined") { shadowDirty = true; }
  if (typeof requestRender === "function") requestRender();
  return true;
}

function onPropertySeedFileSelected(inp) {
  const file = inp && inp.files && inp.files[0];
  if (!file || typeof FileReader === "undefined") return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      if (applyPropertySeedBundle(parsed, true)) {
        const root = _pmRoot();
        if (typeof root.__registerImportedSeedProperty === "function") {
          Promise.resolve(root.__registerImportedSeedProperty(parsed)).catch(() => {});
        }
        closePropertyHubModal();
        if (typeof closeOnboardingWizard === "function") closeOnboardingWizard(true);
        const sCnt = Array.isArray(parsed.structures) ? parsed.structures.length : 0;
        const rCnt = Array.isArray(parsed.rooms) ? parsed.rooms.length : 0;
        const wCnt = parsed.wbsPlan && Array.isArray(parsed.wbsPlan.work_packages) ? parsed.wbsPlan.work_packages.length : 0;
        const summaryParts = [`${sCnt} Buildings`, `${rCnt} Rooms`];
        if (wCnt > 0) summaryParts.push(`${wCnt} Plans`);
        if (typeof showDesktopToast === "function") {
          showDesktopToast("Property Loaded", `${(parsed.profile && parsed.profile.name) || file.name} (${summaryParts.join(" · ")})`, { hideFileActions: true });
        }
      }
    } catch (err) {
      if (typeof showDesktopToast === "function") {
        showDesktopToast("Seed Parse Error", String(err || "Invalid JSON"), { hideFileActions: true });
      }
    }
    inp.value = "";
  };
  reader.readAsText(file);
}

function buildFullPropertyExportBundle() {
  const root = _pmRoot();
  const prof = getActivePropertyProfile();
  return {
    $schema: "https://parcelcraft.app/schemas/parcelcraft-property-bundle-2026-12.schema.json",
    schema_version: "2026-12-25-v7.6.0",
    exported_at: new Date().toISOString(),
    profile: prof,
    structures: getPropertyStructuresList(),
    rooms: getPropertyRoomsList(),
    siteFeatures: getPropertySiteFeaturesList(),
    equipment: Array.isArray(root.__activePropertyEquipment) ? root.__activePropertyEquipment : [],
    customGaps: typeof getCustomGapsList === "function" ? getCustomGapsList() : [],
    accounts: typeof getPropertyAccountsList === "function" ? getPropertyAccountsList() : [],
    labTests: typeof getPropertyLabTestsList === "function" ? getPropertyLabTestsList() : [],
    expenses: typeof getPropertyExpensesList === "function" ? getPropertyExpensesList() : [],
    history: typeof getPropertyHistoryList === "function" ? getPropertyHistoryList() : [],
    wbsPlan: typeof getWbsPlanData === "function" ? getWbsPlanData().plan : null,
    panelsRows: typeof getEditablePanelsRows === "function" ? getEditablePanelsRows() : [],
    waterRows: typeof getEditableWaterRows === "function" ? getEditableWaterRows() : [],
    contractorQuotes: Array.isArray(root.__contractorQuotes) ? root.__contractorQuotes : [],
    scenarios: typeof getState === "function" ? (getState()?.scenarios || []) : [],
    maintenanceTasks: typeof getMaintenanceTasksList === "function" ? getMaintenanceTasksList() : []
  };
}

function exportFullPropertyBundleUI() {
  const bundle = buildFullPropertyExportBundle();
  const slug = getActivePropertySlug();
  const today = new Date().toISOString().slice(0, 10);
  if (typeof triggerTextDownload === "function") {
    triggerTextDownload(`${slug}_Full_Property_Bundle_${today}.json`, JSON.stringify(bundle, null, 2), "application/json", "PropertyBundle");
  }
  return bundle;
}

if (typeof window !== "undefined") {
  const _privacyExports = {
    isDesktopTauriRuntime,
    isCloudWebRuntime,
    isLocalPropertyCacheAllowed,
    PROPERTY_LOCAL_STORAGE_KEYS,
    APP_PREF_LOCAL_STORAGE_KEYS,
    purgePropertyBrowserCache,
    purgeAllAppBrowserCache,
    resetAllInMemoryPropertyState
  };
  window.__pcPrivacyApi = Object.assign({}, window.__pcPrivacyApi || {}, _privacyExports);
  window.__pcPropertyApi = {
    ..._privacyExports,
    DEFAULT_PROPERTY_PROFILE,
    DEFAULT_SAMPLE_STRUCTURES,
    getActivePropertyProfile,
    setActivePropertyProfile,
    getPropertyStructuresList,
    setPropertyStructuresList,
    getPropertyRoomsList,
    savePropertyRoomsList,
    getPropertySiteFeaturesList,
    savePropertySiteFeaturesList,
    getActivePropertySlug,
    getActivePropertyDisplayTitle,
    syncPropertyHeaderBranding,
    openPropertyHubModal,
    closePropertyHubModal,
    setPropertyHubTab,
    setPropRoomsModeUI,
    setPropLandModeUI,
    stepBackPropertySubView,
    renderPropertyHubModal,
    applyPropertySeedBundle,
    onPropertySeedFileSelected,
    triggerPropertySeedFilePicker,
    browseAndOpenPropertyFolderUI,
    buildFullPropertyExportBundle,
    exportFullPropertyBundleUI
  };
  window.__parcelCraftPropertyApi = window.__pcPropertyApi;
  if (typeof globalThis !== "undefined") {
    globalThis.stepBackPropertySubView = stepBackPropertySubView;
    globalThis.setPropRoomsModeUI = setPropRoomsModeUI;
    globalThis.setPropLandModeUI = setPropLandModeUI;
    globalThis.isCloudWebRuntime = isCloudWebRuntime;
    globalThis.isLocalPropertyCacheAllowed = isLocalPropertyCacheAllowed;
  }
  window.stepBackPropertySubView = stepBackPropertySubView;
  window.setPropRoomsModeUI = setPropRoomsModeUI;
  window.setPropLandModeUI = setPropLandModeUI;
  window.isCloudWebRuntime = isCloudWebRuntime;
  window.isLocalPropertyCacheAllowed = isLocalPropertyCacheAllowed;
  if (!isDesktopTauriRuntime() && typeof setTimeout === "function") {
    setTimeout(() => {
      try {
        const prof = getActivePropertyProfile();
        const structs = getPropertyStructuresList();
        syncPropertyHeaderBranding();
        if (typeof state !== "undefined" && state && state.target && prof) {
          const lw = Number(prof.lotWidthFt || 240);
          const ld = Number(prof.lotDepthFt || 240);
          if (lw > 240 || ld > 240) {
            state.target.x = -lw * 0.42;
            state.target.y = ld * 0.48;
            state.dist = Math.max(180, Math.max(lw, ld) * 0.92);
          }
        }
        if (typeof syncParametricPropertyRegistries === "function") {
          syncParametricPropertyRegistries(prof, structs);
        }
        if (typeof applyPropertyClimateToCalculators === "function") {
          applyPropertyClimateToCalculators(prof);
        }
        if (typeof populatePresetSelect === "function") populatePresetSelect();
        if (typeof sceneDirty !== "undefined") sceneDirty = true;
        if (typeof shadowDirty !== "undefined") shadowDirty = true;
        if (typeof requestRender === "function") requestRender();
      } catch (e) {}
    }, 60);
  }
}
