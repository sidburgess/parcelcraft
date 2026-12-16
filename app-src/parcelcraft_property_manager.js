// ============================================================================
// PART 9: MULTI-PROPERTY HUB, NEW PROPERTY WIZARD, PARAMETRIC SITE &
//   BUILDINGS EDITOR, AERIAL UPLOADER & DYNAMIC PROPERTY PROFILE API
// ============================================================================

const PROP_PROFILE_KEY = "parcelcraft_profile_v1";
const PROP_STRUCTS_KEY = "parcelcraft_structures_v1";
const PROP_REG_KEY = "parcelcraft_registry_v1";
const PROP_ROOMS_KEY = "parcelcraft_rooms_v1";
const PROP_SITE_FEAT_KEY = "parcelcraft_site_features_v1";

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
  safetyNotes: "Log breaker hazards, frost valves, and structural notes in Equipment & Field Docs.",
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
  accessDrivewayNotes: ""
};

const DEFAULT_SAMPLE_STRUCTURES = [
  {
    id: "STR-RES-1",
    code: "MAIN",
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
    code: "GAR",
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

let _propActiveTab = "switch"; // "switch" | "site" | "profile"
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

function getActivePropertyProfile() {
  const root = _pmRoot();
  if (!root.__activePropertyProfile) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_PROFILE_KEY) || "null") : null;
      root.__activePropertyProfile = saved && typeof saved === "object"
        ? { ...DEFAULT_PROPERTY_PROFILE, ...saved }
        : { ...DEFAULT_PROPERTY_PROFILE };
    } catch (e) {
      root.__activePropertyProfile = { ...DEFAULT_PROPERTY_PROFILE };
    }
  }
  return root.__activePropertyProfile;
}

function setActivePropertyProfile(prof, persistRemote = true) {
  const clean = { ...DEFAULT_PROPERTY_PROFILE, ...(prof || {}) };
  const root = _pmRoot();
  root.__activePropertyProfile = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PROP_PROFILE_KEY, JSON.stringify(clean));
  } catch (e) {}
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
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_STRUCTS_KEY) || "null") : null;
      root.__activePropertyStructures = Array.isArray(saved)
        ? saved
        : JSON.parse(JSON.stringify(DEFAULT_SAMPLE_STRUCTURES));
    } catch (e) {
      root.__activePropertyStructures = JSON.parse(JSON.stringify(DEFAULT_SAMPLE_STRUCTURES));
    }
  }
  return root.__activePropertyStructures;
}

function setPropertyStructuresList(list) {
  const clean = Array.isArray(list) ? list : [];
  const root = _pmRoot();
  root.__activePropertyStructures = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PROP_STRUCTS_KEY, JSON.stringify(clean));
  } catch (e) {}
  if (typeof syncParametricPropertyRegistries === "function") {
    syncParametricPropertyRegistries(getActivePropertyProfile(), clean);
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
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_ROOMS_KEY) || "[]") : [];
      root.__activePropertyRooms = Array.isArray(saved) ? saved : [];
    } catch (e) {
      root.__activePropertyRooms = [];
    }
  }
  return root.__activePropertyRooms;
}

function savePropertyRoomsList(list, persistRemote = true) {
  const clean = Array.isArray(list) ? list : [];
  const root = _pmRoot();
  root.__activePropertyRooms = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PROP_ROOMS_KEY, JSON.stringify(clean));
  } catch (e) {}
  if (persistRemote && typeof root.__persistPropertyRooms === "function") {
    root.__persistPropertyRooms(clean);
  }
  return clean;
}

function getPropertySiteFeaturesList() {
  const root = _pmRoot();
  if (!Array.isArray(root.__activePropertySiteFeatures)) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_SITE_FEAT_KEY) || "[]") : [];
      root.__activePropertySiteFeatures = Array.isArray(saved) ? saved : [];
    } catch (e) {
      root.__activePropertySiteFeatures = [];
    }
  }
  return root.__activePropertySiteFeatures;
}

function savePropertySiteFeaturesList(list, persistRemote = true) {
  const clean = Array.isArray(list) ? list : [];
  const root = _pmRoot();
  root.__activePropertySiteFeatures = clean;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PROP_SITE_FEAT_KEY, JSON.stringify(clean));
  } catch (e) {}
  if (persistRemote && typeof root.__persistPropertySiteFeatures === "function") {
    root.__persistPropertySiteFeatures(clean);
  }
  return clean;
}

function getRegisteredPropertiesList() {
  const root = _pmRoot();
  if (!Array.isArray(root.__registeredProperties)) {
    try {
      const saved = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(PROP_REG_KEY) || "[]") : [];
      root.__registeredProperties = Array.isArray(saved) ? saved : [];
    } catch (e) {
      root.__registeredProperties = [];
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

function syncPropertyHeaderBranding() {
  const p = getActivePropertyProfile();
  const pill = document.getElementById("brand-property-btn");
  if (pill) {
    pill.textContent = p.code || "PARCELCRAFT";
    pill.title = `${getActivePropertyDisplayTitle()} — Click to Switch, Create or Edit Property DB`;
  }
  if (typeof document !== "undefined" && document.title) {
    document.title = `ParcelCraft — ${p.name || "3D Property & Project Studio"}`;
  }
}

function openPropertyHubModal(tab) {
  if (tab) _propActiveTab = tab;
  const m = document.getElementById("property-modal");
  if (!m) return;
  m.style.display = "flex";
  renderPropertyHubModal();
}

function closePropertyHubModal() {
  const m = document.getElementById("property-modal");
  if (m) m.style.display = "none";
}

function setPropertyHubTab(tab) {
  _propActiveTab = tab || "switch";
  renderPropertyHubModal();
}

function renderPropertyHubModal() {
  const body = document.getElementById("prop-body");
  if (!body) return;

  [["switch", "prop-tab-switch"], ["site", "prop-tab-site"], ["profile", "prop-tab-profile"], ["land", "prop-tab-land"]].forEach(([t, id]) => {
    const b = document.getElementById(id);
    if (b) b.setAttribute("data-active", _propActiveTab === t ? "true" : "false");
  });

  const p = getActivePropertyProfile();
  const structs = getPropertyStructuresList();
  const badge = document.getElementById("prop-active-badge");
  if (badge) {
    badge.className = "equip-badge ACTIVE";
    badge.textContent = `${p.code} · ${p.name} (${structs.length} Structures · ${getPropertyRoomsList().length} Rooms)`;
  }

  if (_propActiveTab === "switch") {
    _renderPropSwitchTab(body, p);
  } else if (_propActiveTab === "site") {
    _renderPropSiteTab(body, p);
  } else if (_propActiveTab === "land") {
    _renderPropLandTab(body, p, structs);
  } else {
    _renderPropProfileTab(body, p);
  }
}

function _renderPropSwitchTab(body, prof) {
  const regList = getRegisteredPropertiesList();
  const cardsHtml = regList.length === 0
    ? `<div class="insp-card"><div class="insp-prose">Using local browser profile <strong>${_pmEsc(prof.name)}</strong>. In ParcelCraft Desktop, each property stores its own portable <code>parcelcraft.db</code> inside its workspace folder and appears below for 1-click switching.</div></div>`
    : regList.map((r) => `
      <div class="equip-row">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <strong>${_pmEsc(r.name)}</strong>
            <span class="gap-chip" style="margin-left:6px;">${_pmEsc(r.code)}</span>
            ${r.address ? `<span style="font-size:11px; color:var(--muted-foreground);"> &middot; ${_pmEsc(r.address)}</span>` : ""}
          </div>
          <div style="display:inline-flex; gap:5px;">
            <button class="ot-chip" data-active="true" onclick="switchRegisteredProperty('${_pmEsc(r.id)}')">Switch</button>
            <button class="ot-chip" onclick="unregisterPropertyEntry('${_pmEsc(r.id)}')">Remove</button>
          </div>
        </div>
        <div style="font-size:11px; font-family:ui-monospace,Consolas,monospace; color:var(--muted-foreground);">${_pmEsc(r.workspacePath)}</div>
      </div>
    `).join("");

  body.innerHTML = `
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
      <div class="insp-card" style="margin:0; padding:10px;">
        <div style="font-weight:700; font-size:12px; margin-bottom:6px;">+ Create New Property Workspace (SQLite DB)</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
          <input data-prop-role="new-name" type="text" class="build-input" placeholder="Property Name (e.g., Oak Creek Ranch)" />
          <input data-prop-role="new-code" type="text" class="build-input" placeholder="Code (e.g., OAK-01)" />
          <input data-prop-role="new-addr" type="text" class="build-input" style="grid-column:span 2;" placeholder="Street Address, City, State" />
          <input data-prop-role="new-ws" type="text" class="build-input" style="grid-column:span 2;" placeholder="Desktop Folder Path (optional in web mode)" />
          <label style="font-size:11px;">Lot Width (ft)<input data-prop-role="new-w" type="number" class="build-input" value="240" /></label>
          <label style="font-size:11px;">Lot Depth (ft)<input data-prop-role="new-d" type="number" class="build-input" value="240" /></label>
          <label style="font-size:11px;">Design Snow (psf)<input data-prop-role="new-snow" type="number" class="build-input" value="35" /></label>
          <label style="font-size:11px;">Frost Depth (in)<input data-prop-role="new-frost" type="number" class="build-input" value="36" /></label>
        </div>
        <label style="display:flex; align-items:center; gap:6px; font-size:11px; margin:8px 0;">
          <input data-prop-role="new-starter" type="checkbox" checked />
          <span>Seed 2 sample parametric buildings (Main Residence + Garage)</span>
        </label>
        <button class="ot-chip" data-active="true" onclick="submitCreateNewProperty()">Create &amp; Switch Property</button>
      </div>

      <div class="insp-card" style="margin:0; padding:10px;">
        <div style="font-weight:700; font-size:12px; margin-bottom:6px;">Open Existing Property Folder / Import Legacy Data</div>
        <div class="insp-prose" style="margin-bottom:8px;">Open any folder containing a portable <code>parcelcraft.db</code>, or a legacy property folder with CSVs, Scenarios JSONs, or an external <code>parcelcraft-rich-pack.js</code>.</div>
        <input data-prop-role="open-ws" type="text" class="build-input" style="width:100%; margin-bottom:6px;" placeholder="e.g., D:\\Properties\\MyHomestead" />
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
          <button class="ot-chip" data-active="true" onclick="submitOpenExistingProperty()">Open &amp; Import Folder</button>
          <button class="ot-chip" onclick="if(typeof window.importLegacyWorkspaceNow==='function'){window.importLegacyWorkspaceNow();}">Re-Scan Active Folder</button>
        </div>
        <div style="font-weight:700; font-size:12px; margin-bottom:4px;">Registered Properties (${regList.length})</div>
        <div style="display:flex; flex-direction:column; gap:6px; max-height:220px; overflow-y:auto;">${cardsHtml}</div>
      </div>
    </div>
  `;
}

function _renderPropSiteTab(body, prof) {
  const structs = getPropertyStructuresList();
  const editObj = _editingStructId ? structs.find((s) => s.id === _editingStructId) : null;

  const listHtml = structs.length === 0
    ? `<div class="insp-card"><div class="insp-prose">No 3D structures on this parcel yet. Use the builder on the left to add buildings to your 3D scene.</div></div>`
    : structs.map((s) => `
      <div class="equip-row">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <strong>${_pmEsc(s.name)}</strong>
            <span class="gap-chip" style="margin-left:6px;">${_pmEsc(s.category || "Building")}</span>
            <span style="font-size:11px; color:var(--muted-foreground);"> &middot; ${s.widthFt}'x${s.lengthFt}' · Eave ${s.eaveFt}' · Ridge ${s.ridgeFt}'</span>
          </div>
          <div style="display:inline-flex; gap:5px;">
            <button class="ot-chip" onclick="selectStructureForEdit('${_pmEsc(s.id)}')">Edit</button>
            <button class="ot-chip" onclick="closePropertyHubModal(); if(typeof selectItem==='function') selectItem('${_pmEsc(s.id)}', true);">Fly 3D</button>
            <button class="ot-chip" onclick="deletePropertyStructureUI('${_pmEsc(s.id)}')">Delete</button>
          </div>
        </div>
      </div>
    `).join("");

  body.innerHTML = `
    <div style="display:grid; grid-template-columns:360px 1fr; gap:10px;">
      <div class="insp-card" style="margin:0; padding:10px;">
        <div style="font-weight:700; font-size:12px; margin-bottom:6px;">${editObj ? "Edit 3D Structure" : "+ Add Parametric 3D Structure"}</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:11px;">
          <label style="grid-column:span 2;">Building Name<input data-prop-role="st-name" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.name : "")}" placeholder="e.g., Timber Shop / Barn" /></label>
          <label>Category<select data-prop-role="st-cat" class="build-select">
            ${["Residence", "Outbuildings", "Workshop", "Barn", "Shed", "Utility"].map((c) => `<option value="${c}" ${editObj && editObj.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select></label>
          <label>Roof Style<select data-prop-role="st-roof" class="build-select">
            ${["gable", "shed", "flat"].map((r) => `<option value="${r}" ${editObj && editObj.roofType === r ? "selected" : ""}>${r}</option>`).join("")}
          </select></label>
          <label>Width X (ft)<input data-prop-role="st-w" type="number" class="build-input" value="${editObj ? editObj.widthFt : 32}" /></label>
          <label>Length Y (ft)<input data-prop-role="st-l" type="number" class="build-input" value="${editObj ? editObj.lengthFt : 40}" /></label>
          <label>Center X (ft)<input data-prop-role="st-x" type="number" class="build-input" value="${editObj ? editObj.xFt : Math.round((prof.lotWidthFt || 200) * 0.5)}" /></label>
          <label>Center Y (ft)<input data-prop-role="st-y" type="number" class="build-input" value="${editObj ? editObj.yFt : Math.round((prof.lotDepthFt || 200) * 0.5)}" /></label>
          <label>Eave (ft)<input data-prop-role="st-eave" type="number" class="build-input" value="${editObj ? editObj.eaveFt : 10}" /></label>
          <label>Ridge (ft)<input data-prop-role="st-ridge" type="number" class="build-input" value="${editObj ? editObj.ridgeFt : 16}" /></label>
          <label>Rot (deg)<input data-prop-role="st-rot" type="number" class="build-input" value="${editObj ? editObj.rotDeg : 0}" /></label>
          <label style="display:flex; align-items:center; gap:5px; padding-top:14px;">
            <input data-prop-role="st-bsmt" type="checkbox" ${editObj && editObj.hasBasement ? "checked" : ""} />
            <span>Basement</span>
          </label>
          <label>Wall Hex<input data-prop-role="st-wcol" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.wallColor : "#cbd5e1")}" /></label>
          <label>Roof Hex<input data-prop-role="st-rcol" type="text" class="build-input" value="${_pmEsc(editObj ? editObj.roofColor : "#334155")}" /></label>
        </div>
        <div style="display:flex; gap:6px; margin-top:8px;">
          <button class="ot-chip" data-active="true" onclick="submitPropertyStructureUI()">${editObj ? "Update 3D Structure" : "+ Add to 3D Scene"}</button>
          ${editObj ? `<button class="ot-chip" onclick="_editingStructId=null; renderPropertyHubModal();">Cancel</button>` : ""}
        </div>
      </div>

      <div style="display:flex; flex-direction:column; gap:8px;">
        <div class="equip-row" style="background:var(--muted);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong>Parcel Aerial Ortho &amp; Buildings (${structs.length})</strong>
            <div style="display:inline-flex; gap:6px;">
              <label class="ot-chip" style="cursor:pointer;">Upload Aerial (.png/.jpg)<input type="file" accept="image/*" style="display:none;" onchange="onPropAerialFileSelected(this)" /></label>
              <button class="ot-chip" onclick="exportAllStructuresAndRebuild()">Sync 3D Scene</button>
            </div>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; max-height:360px; overflow-y:auto;">${listHtml}</div>
      </div>
    </div>
  `;
}

function _renderPropProfileTab(body, prof) {
  body.innerHTML = `
    <div class="insp-card" style="margin:0; padding:12px;">
      <div style="font-weight:700; font-size:12px; margin-bottom:8px;">Property Identity, Geodetic Datum &amp; Engineering Climate Codes (Stored in SQLite)</div>
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; font-size:11px;">
        <label>Property Name<input data-prop-role="pr-name" type="text" class="build-input" value="${_pmEsc(prof.name)}" /></label>
        <label>Property Code<input data-prop-role="pr-code" type="text" class="build-input" value="${_pmEsc(prof.code)}" /></label>
        <label>Parcel / Tax ID<input data-prop-role="pr-parcel" type="text" class="build-input" value="${_pmEsc(prof.parcelId)}" /></label>
        <label style="grid-column:span 2;">Address<input data-prop-role="pr-addr" type="text" class="build-input" value="${_pmEsc(prof.address)}" /></label>
        <label>Municipality / County<input data-prop-role="pr-muni" type="text" class="build-input" value="${_pmEsc(prof.municipality)}" /></label>
        <label>Acreage<input data-prop-role="pr-acres" type="number" step="0.01" class="build-input" value="${prof.acreage}" /></label>
        <label>Lot Width (ft)<input data-prop-role="pr-lotw" type="number" class="build-input" value="${prof.lotWidthFt}" /></label>
        <label>Lot Depth (ft)<input data-prop-role="pr-lotd" type="number" class="build-input" value="${prof.lotDepthFt}" /></label>
        <label>Site Latitude (°N)<input data-prop-role="pr-lat" type="number" step="0.01" class="build-input" value="${prof.latitudeDeg}" /></label>
        <label>Design Ground Snow (psf)<input data-prop-role="pr-snow" type="number" class="build-input" value="${prof.climateSnowPsf}" /></label>
        <label>Code Frost Depth (in)<input data-prop-role="pr-frost" type="number" class="build-input" value="${prof.climateFrostIn}" /></label>
        <label style="grid-column:span 2;">Datum Label<input data-prop-role="pr-datum" type="text" class="build-input" value="${_pmEsc(prof.datumLabel)}" /></label>
        <label>Frost-Free Start Month (1-12)<input data-prop-role="pr-ffstart" type="number" min="1" max="12" class="build-input" value="${prof.frostFreeStartMonth}" /></label>
        <label>Electric Utility<input data-prop-role="pr-elec" type="text" class="build-input" value="${_pmEsc(prof.utilityElectric)}" /></label>
        <label>Fuel / Gas Utility<input data-prop-role="pr-fuel" type="text" class="build-input" value="${_pmEsc(prof.utilityFuel)}" /></label>
        <label>Water / Well / Septic<input data-prop-role="pr-water" type="text" class="build-input" value="${_pmEsc(prof.utilityWater)}" /></label>
        <label>Primary Soil Classification<input data-prop-role="pr-soil-pri" type="text" class="build-input" value="${_pmEsc(prof.soilPrimary)}" placeholder="e.g., Sandy Loam A 0-6%" /></label>
        <label>Secondary Soil Classification<input data-prop-role="pr-soil-sec" type="text" class="build-input" value="${_pmEsc(prof.soilSecondary)}" placeholder="e.g., Loam Slope / Clay Till" /></label>
        <label>Soil Bearing &amp; Aquifer Notes<input data-prop-role="pr-soil-notes" type="text" class="build-input" value="${_pmEsc(prof.soilNotes)}" /></label>
        <label>Setbacks &amp; Right-of-Way<input data-prop-role="pr-setbacks" type="text" class="build-input" value="${_pmEsc(prof.legalSetbacks)}" placeholder="e.g., 50ft Front / 25ft Side" /></label>
        <label>Deed / Legal Description<input data-prop-role="pr-legal-desc" type="text" class="build-input" value="${_pmEsc(prof.legalDescription)}" /></label>
        <label>Easements / Mineral Leases<input data-prop-role="pr-mineral" type="text" class="build-input" value="${_pmEsc(prof.mineralLeaseNotes)}" /></label>
        <label>Well Specs (Depth / Nitrate)<input data-prop-role="pr-well" type="text" class="build-input" value="${_pmEsc(prof.wellSpecs)}" /></label>
        <label>Septic Tank &amp; Drainfield Specs<input data-prop-role="pr-septic" type="text" class="build-input" value="${_pmEsc(prof.septicSpecs)}" /></label>
        <label>Fuel / LP Storage Tanks<input data-prop-role="pr-fuel-sp" type="text" class="build-input" value="${_pmEsc(prof.fuelSpecs)}" /></label>
        <label style="grid-column:span 3;">Access, Driveways, Culverts &amp; Frontage Notes<input data-prop-role="pr-access" type="text" class="build-input" value="${_pmEsc(prof.accessDrivewayNotes)}" /></label>
        <label style="grid-column:span 3;">Safety &amp; Critical Advisories (appears in Property Dossier)<input data-prop-role="pr-safety" type="text" class="build-input" value="${_pmEsc(prof.safetyNotes)}" /></label>
      </div>
      <div style="margin-top:10px; display:flex; gap:8px;">
        <button class="ot-chip" data-active="true" onclick="submitSavePropertyProfile()">Save Property Profile to DB</button>
      </div>
    </div>
  `;
}

function _renderPropLandTab(body, prof, structs) {
  const rooms = getPropertyRoomsList();
  const features = getPropertySiteFeaturesList();
  const structOpts = (structs.length ? structs : DEFAULT_SAMPLE_STRUCTURES)
    .map((s) => `<option value="${_pmEsc(s.id)}">${_pmEsc(s.id + " — " + s.name)}</option>`)
    .join("");
  const kindOpts = ["Paddock / Fence", "Driveway / Culvert", "Forestry / Trees", "Well / Septic / Tank", "Soil / Legal / GIS", "Photo Lens"]
    .map((k) => `<option value="${k}">${k}</option>`)
    .join("");

  const roomsHtml = rooms.length === 0
    ? `<div class="equip-meta">No rooms recorded yet. Add interior rooms/zones above.</div>`
    : rooms.map((r) => `
      <div class="equip-row" style="padding:7px 9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <div>
            <span class="gap-chip">${_pmEsc(r.structId || "STR-01")} · ${_pmEsc(r.level || "L1")}</span>
            <strong>${_pmEsc(r.name)}</strong>
            <span class="equip-meta"> · ${Number(r.widthFt || 0)}' &times; ${Number(r.lengthFt || 0)}' · Clg ${Number(r.ceilingFt || 8)}' · ${_pmEsc(r.floorType || "Finished")}</span>
          </div>
          <button class="ot-chip" onclick="deletePropertyRoomUI('${_pmEsc(r.id)}')">Delete</button>
        </div>
        ${r.notes ? `<div class="equip-meta">${_pmEsc(r.notes)}</div>` : ""}
      </div>`).join("");

  const featHtml = features.length === 0
    ? `<div class="equip-meta">No site features recorded yet. Add paddocks, fences, driveways, wells, forestry blocks, or GIS zones above.</div>`
    : features.map((f) => `
      <div class="equip-row" style="padding:7px 9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <div>
            <span class="equip-badge ACTIVE">${_pmEsc(f.kind || "Site")}</span>
            <strong>${_pmEsc(f.name)}</strong>
            ${f.dimsOrQty ? `<span class="equip-meta"> · ${_pmEsc(f.dimsOrQty)}</span>` : ""}
          </div>
          <button class="ot-chip" onclick="deletePropertySiteFeatureUI('${_pmEsc(f.id)}')">Delete</button>
        </div>
        <div class="equip-meta">${f.location ? `<strong>Loc:</strong> ${_pmEsc(f.location)} · ` : ""}${f.status ? `<strong>Status:</strong> ${_pmEsc(f.status)}` : ""}</div>
        ${f.notes ? `<div class="equip-meta">${_pmEsc(f.notes)}</div>` : ""}
      </div>`).join("");

  body.innerHTML = `
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
      <div style="display:flex; flex-direction:column; gap:8px;">
        <div class="insp-card" style="margin:0; padding:10px;">
          <div style="font-weight:700; font-size:12px; margin-bottom:6px;">Rooms &amp; Interior Zones (${rooms.length})</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:11px;">
            <label>Building<select data-prop-role="rm-struct" class="build-select">${structOpts}</select></label>
            <label>Level<select data-prop-role="rm-level" class="build-select"><option value="L1">L1 Main</option><option value="L2">L2 Upper</option><option value="B1">B1 Basement</option><option value="ATTIC">Attic</option><option value="GARAGE">Garage / Bay</option></select></label>
            <label style="grid-column:span 2;">Room Name<input data-prop-role="rm-name" type="text" class="build-input" placeholder="e.g., Mudroom / Mechanical Room" /></label>
            <label>Width (ft)<input data-prop-role="rm-w" type="number" class="build-input" value="12" /></label>
            <label>Length (ft)<input data-prop-role="rm-l" type="number" class="build-input" value="14" /></label>
            <label>Ceiling (ft)<input data-prop-role="rm-clg" type="number" step="0.5" class="build-input" value="8" /></label>
            <label>Finish<input data-prop-role="rm-floor" type="text" class="build-input" value="Hardwood / Concrete" /></label>
            <label style="grid-column:span 2;">Room Notes / MEP<input data-prop-role="rm-notes" type="text" class="build-input" placeholder="Floor drain, sub-panel, egress…" /></label>
          </div>
          <div style="margin-top:8px;">
            <button class="ot-chip" data-active="true" onclick="submitAddPropertyRoomUI()">+ Add Room</button>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:5px; max-height:240px; overflow-y:auto;">${roomsHtml}</div>
      </div>

      <div style="display:flex; flex-direction:column; gap:8px;">
        <div class="insp-card" style="margin:0; padding:10px;">
          <div style="font-weight:700; font-size:12px; margin-bottom:6px;">Land, Paddocks, Drives, Utilities &amp; GIS (${features.length})</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:11px;">
            <label>Feature Type<select data-prop-role="sf-kind" class="build-select">${kindOpts}</select></label>
            <label>Dimensions / Qty<input data-prop-role="sf-dims" type="text" class="build-input" placeholder="e.g., 600 LF · 200' Radius" /></label>
            <label style="grid-column:span 2;">Feature Name<input data-prop-role="sf-name" type="text" class="build-input" placeholder="e.g., North Paddock Fence" /></label>
            <label>Location / Quadrant<input data-prop-role="sf-loc" type="text" class="build-input" placeholder="e.g., NE Pasture / Frontage" /></label>
            <label>Status<input data-prop-role="sf-status" type="text" class="build-input" value="Verified" /></label>
            <label style="grid-column:span 2;">Details / Notes<input data-prop-role="sf-notes" type="text" class="build-input" placeholder="Material, setback rule, valve location…" /></label>
          </div>
          <div style="margin-top:8px;">
            <button class="ot-chip" data-active="true" onclick="submitAddSiteFeatureUI()">+ Add Site Feature</button>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:5px; max-height:240px; overflow-y:auto;">${featHtml}</div>
      </div>
    </div>
  `;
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

  if (typeof root.__createPropertyWorkspace === "function" && wsPath) {
    root.__createPropertyWorkspace(wsPath, prof, structs);
  } else {
    setPropertyStructuresList(structs);
    setActivePropertyProfile(prof, false);
    if (typeof showDesktopToast === "function") {
      showDesktopToast("Property Created", `${name} (${snow} psf / ${frost}" frost)`, { hideFileActions: true });
    }
  }
  renderPropertyHubModal();
}

function submitOpenExistingProperty() {
  const body = document.getElementById("prop-body");
  const wsPath = String(body?.querySelector("[data-prop-role='open-ws']")?.value || "").trim();
  if (!wsPath) return;
  const root = _pmRoot();
  if (typeof root.__openExistingPropertyFolder === "function") {
    root.__openExistingPropertyFolder(wsPath);
  }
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
  _editingStructId = id;
  renderPropertyHubModal();
}

function submitPropertyStructureUI() {
  const body = document.getElementById("prop-body");
  if (!body) return;
  const name = String(body.querySelector("[data-prop-role='st-name']")?.value || "").trim();
  if (!name) return;
  const item = {
    id: _editingStructId || `STR-${Date.now().toString(36).toUpperCase()}`,
    code: name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, ""),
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
    floorType: "slab",
    notes: "",
    metaJson: "{}"
  };

  const cur = getPropertyStructuresList().slice();
  const idx = cur.findIndex((s) => s.id === item.id);
  if (idx >= 0) cur[idx] = item;
  else cur.push(item);

  _editingStructId = null;
  setPropertyStructuresList(cur);
  const root = _pmRoot();
  if (typeof root.__savePropertyStructureRemote === "function") {
    root.__savePropertyStructureRemote(item);
  }
  renderPropertyHubModal();
}

function deletePropertyStructureUI(id) {
  setPropertyStructuresList(getPropertyStructuresList().filter((s) => s.id !== id));
  const root = _pmRoot();
  if (typeof root.__deletePropertyStructureRemote === "function") {
    root.__deletePropertyStructureRemote(id);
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
    safetyNotes: String(body.querySelector("[data-prop-role='pr-safety']")?.value || "").trim()
  };
  setActivePropertyProfile(next, true);
  renderPropertyHubModal();
  if (typeof showDesktopToast === "function") {
    showDesktopToast("Property Profile Saved", `${next.name} (${next.climateSnowPsf} psf / ${next.climateFrostIn}" frost)`, { hideFileActions: true });
  }
}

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
  savePropertyRoomsList(getPropertyRoomsList().filter((r) => r.id !== roomId), true);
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
    location: String(body.querySelector("[data-prop-role='sf-loc']")?.value || "").trim(),
    status: String(body.querySelector("[data-prop-role='sf-status']")?.value || "Verified").trim(),
    notes: String(body.querySelector("[data-prop-role='sf-notes']")?.value || "").trim()
  };
  const next = getPropertySiteFeaturesList().slice();
  next.push(feat);
  savePropertySiteFeaturesList(next, true);
  renderPropertyHubModal();
}

function deletePropertySiteFeatureUI(featId) {
  savePropertySiteFeaturesList(getPropertySiteFeaturesList().filter((f) => f.id !== featId), true);
  renderPropertyHubModal();
}

if (typeof window !== "undefined") {
  window.__pcPropertyApi = {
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
    renderPropertyHubModal
  };
  window.__parcelCraftPropertyApi = window.__pcPropertyApi;
}
