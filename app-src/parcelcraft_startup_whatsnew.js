// ============================================================================
// PARCELCRAFT v7.8.0 — GUIDED STARTUP FEATURE OVERVIEW & ILLUSTRATED WHAT'S NEW
//   1. Pre-Setup Feature Overview ("Welcome to ParcelCraft") with high-DPI 3D
//      architectural cutaway renderings, immediate skip, smart auto-hide after
//      first launch, "Show on future startups" toggle, and Settings launcher.
//   2. In-App What's New Notification Center (#whats-new-modal + #btn-whats-new)
//      with studio 3D renderings, plain-English explanations, unread badge
//      tracking, category filters, and 1-click "Open feature" deep links.
// ============================================================================

const STARTUP_TOUR_STORAGE_KEY = "parcelcraft_onboarding_intro_v1";
const WHATS_NEW_STORAGE_KEY = "parcelcraft_guide_whats_new_v1";

function _swRoot() {
  if (typeof window !== "undefined" && typeof globalThis !== "undefined" && window !== globalThis) {
    if (!window.__pcSwSplitProxy) {
      window.__pcSwSplitProxy = new Proxy(window, {
        get(target, prop) {
          if (prop in target) return target[prop];
          return globalThis[prop];
        },
        set(target, prop, value) {
          target[prop] = value;
          globalThis[prop] = value;
          return true;
        }
      });
    }
    return window.__pcSwSplitProxy;
  }
  if (typeof window !== "undefined") return window;
  if (typeof globalThis !== "undefined") return globalThis;
  return {};
}

function _swEsc(val) {
  return String(val == null ? "" : val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _swCurrentAppVersion() {
  const root = _swRoot();
  return String(root.__PARCELCRAFT_BUILD_VERSION || "7.8.0");
}

// ----------------------------------------------------------------------------
// A. High-DPI 3D Architectural Render Plates + Theme-Native Inter Spec Pills
//    Bundled offline in dist/renderings/*.webp (1120x630 16:9) for instant
//    local & web rendering, paired with live DOM Inter legend pills for WCAG
//    AAA contrast across Light, Dark, and High-Contrast themes.
// ----------------------------------------------------------------------------

function _buildArchitecturalPlate(opts) {
  const src = `./renderings/${opts.slug}.webp`;
  const dotColor = opts.dotColor || "var(--accent-sky)";
  const leftLabel = _swEsc(opts.leftPill || "");
  const rightLabel = _swEsc(opts.rightPill || "");
  return `<figure class="pc-render-plate">
    <img class="pc-render-img" src="${_swEsc(src)}" alt="${_swEsc(opts.alt)}" width="1120" height="630" decoding="async" />
    <figcaption class="pc-render-badges">
      <span class="pc-render-pill"><span class="pc-render-dot" style="background:${dotColor};" aria-hidden="true"></span>${leftLabel}</span>
      ${rightLabel ? `<span class="pc-render-pill pc-num">${rightLabel}</span>` : ""}
    </figcaption>
  </figure>`;
}

function _buildPlateParcel3dCutaway() {
  return _buildArchitecturalPlate({
    slug: "parcel_3d_cutaway",
    alt: "3D architectural parcel cutaway showing glowing deed boundary, dashed setback line, exposed timber roof rafters, interior rooms, and workshop barn",
    dotColor: "var(--accent-amber)",
    leftPill: "Deed boundary & room cutaway",
    rightPill: "True-scale 3D"
  });
}

function _buildPlateUtilities811Section() {
  return _buildArchitecturalPlate({
    slug: "utilities_811_section",
    alt: "3D subterranean cross-section showing foundation electrical conduit, APWA 811 red power, yellow gas, frost horizon, blue water main, and locate flags",
    dotColor: "var(--accent-red)",
    leftPill: "APWA 811 buried lines",
    rightPill: "48 in frost check"
  });
}

function _buildPlateRenovationRoi() {
  return _buildArchitecturalPlate({
    slug: "renovation_appraisal_roi",
    alt: "3D architectural renovation comparison joining an existing white-clapboard house to a glowing framed timber addition and deck",
    dotColor: "var(--accent-green)",
    leftPill: "Read-only baseline + 3D option",
    rightPill: "URAR 1004 ROI"
  });
}

function _buildPlateDrivewayPlowStakes() {
  return _buildArchitecturalPlate({
    slug: "driveway_plow_stakes",
    alt: "3D winter-dusk curved driveway lined evenly along both shoulders with reflective orange snow-plow marker stakes",
    dotColor: "var(--accent-amber)",
    leftPill: "25 ft snow-plow stake spacing",
    rightPill: "1.0 ft setback"
  });
}

function _buildPlateBackupsOpenExports() {
  return _buildArchitecturalPlate({
    slug: "backups_open_exports",
    alt: "Exploded 3D architectural strata showing contoured terrain base, translucent cyan CAD blueprint layer, and 3D building massing",
    dotColor: "var(--accent-sky)",
    leftPill: "SQLite .zip + Cloud mirror",
    rightPill: ".kml · .glb · .dxf"
  });
}

function _buildPlateBuildingRenumber() {
  return _buildArchitecturalPlate({
    slug: "building_renumber_site",
    alt: "3D multi-building rural acreage maquette showing main residence, garage, workshop, and barn aligned along a South-to-North axis",
    dotColor: "var(--accent-sky)",
    leftPill: "South-to-North directional axis",
    rightPill: "UUID cascade"
  });
}

function _buildPlateGisEarthCad() {
  return _buildArchitecturalPlate({
    slug: "gis_earth_cad_export",
    alt: "3D geospatial terrain parcel with glowing amber GPS survey corner monuments, topographic contours, and 3D building massing",
    dotColor: "var(--accent-amber)",
    leftPill: "WGS84 GPS corner monuments",
    rightPill: ".kml · .gpx · .dxf"
  });
}

function _buildPlateDeedFloorplan() {
  return _buildArchitecturalPlate({
    slug: "deed_floorplan_draft",
    alt: "3D extruded residential interior floor plan showing hardwood rooms, kitchen island, bathrooms, and doorway thresholds over a survey parcel grid",
    dotColor: "var(--accent-sky)",
    leftPill: "Metes-and-bounds + 2D/3D rooms",
    rightPill: "Closure verified"
  });
}

function _buildPlateStudioOverviewHero() {
  return _buildArchitecturalPlate({
    slug: "studio_overview_hero",
    alt: "3D architectural homestead maquette combining roof framing cutaway, contoured acreage terrain, driveway, and underground 811 utility conduits",
    dotColor: "var(--accent-sky)",
    leftPill: "5-chapter 3D feature tour",
    rightPill: "Top-bar updates"
  });
}

// ----------------------------------------------------------------------------
// B. 5-Chapter Pre-Setup Startup Feature Overview Data
// ----------------------------------------------------------------------------

const STARTUP_TOUR_STEPS = [
  {
    id: "land_3d",
    stepNum: 1,
    pill: "1. 3D land & rooms",
    areaTag: "3D View · Property",
    title: "Model your exact parcel, buildings, and interior rooms",
    summary: "Start from a quick acreage preset, paste a deed legal description, or upload a multi-page PDF deed scan. ParcelCraft builds a true-scale 3D parcel with setback envelopes, proportional buildings, and a 2D interior room sketcher.",
    caption: "Deed boundaries, setback rings, and interior room cutaways stay synchronized in real feet and inches.",
    highlights: [
      { title: "Deterministic deed geometry", body: "Metes-and-bounds and PLSS descriptions calculate exact acreage and closure error without AI guessing." },
      { title: "See inside walls and roofs", body: "Switch between Exterior, Inside floor cutaways, and see-through X-Ray mode to inspect framing, wiring, and pipes." },
      { title: "Flexible building numbering", body: "Renumber outbuildings South-to-North or West-to-East anytime without breaking linked rooms or panels." }
    ],
    tryLabel: "Explore 3D View",
    tryAction: "3d",
    renderVisual: _buildPlateParcel3dCutaway
  },
  {
    id: "utilities_811",
    stepNum: 2,
    pill: "2. Utilities & 811 safety",
    areaTag: "Utilities",
    title: "Know where every breaker, shutoff, and buried line runs",
    summary: "Document physical 120/240V breaker panels, check NEC electrical service headroom before adding shop tools or an EV charger, and map underground pipes using official APWA 811 locate flag colors.",
    caption: "Subterranean APWA 811 utility corridors, frost-depth horizon checks, and NEC two-column breaker schedules.",
    highlights: [
      { title: "Interactive breaker panels", body: "Record 1-pole 120V and 2-pole 240V circuits, spot legacy hazard panels, and print clean panel door directories." },
      { title: "811 colors and dig confidence", body: "Every buried water, electric, gas, telecom, and septic run carries plain-English ASCE 38-22 depth confidence (QL-A to QL-D)." },
      { title: "1-click remediation handoff", body: "Turn a shallow freeze-risk water line or overloaded service directly into a scoped project in one click." }
    ],
    tryLabel: "Open Utilities",
    tryAction: "utilities",
    renderVisual: _buildPlateUtilities811Section
  },
  {
    id: "projects_roi",
    stepNum: 3,
    pill: "3. Projects & appraisal ROI",
    areaTag: "Projects",
    title: "Plan renovations safely and compare DIY cash vs. appraisal lift",
    summary: "Your existing property stays read-only so real measurements are never overwritten. Test additions and remodels in separate 3D design options, generate store shopping lists, and model URAR Form 1004 appraisal value impact.",
    caption: "Non-destructive 3D framing options feed automatic material takeoffs, contractor bid packets, and Form 1004 ROI.",
    highlights: [
      { title: "Read-only baseline protection", body: "Clone or compare multiple 3D renovation options side by side with instant material and cost deltas." },
      { title: "URAR Form 1004 appraisal engine", body: "Import an existing residential appraisal PDF to compare DIY sweat-equity ROI against turnkey contractor pricing." },
      { title: "Bids, price book, and receipts", body: "Group work by stage, building, or CSI trade division, compare quotes apples-to-apples, and track tax-basis receipts." }
    ],
    tryLabel: "Open Projects",
    tryAction: "projects",
    renderVisual: _buildPlateRenovationRoi
  },
  {
    id: "seasonal_field",
    stepNum: 4,
    pill: "4. Seasonal & field tools",
    areaTag: "Home · Library",
    title: "Stay ahead of winterizing, driveway staking, and field records",
    summary: "Run a multi-building property through every season with evenly spaced 3D/2D driveway snow-plow stake schedules, phone-ready maintenance calendars, GPS photo pins, and well or soil lab test logs.",
    caption: "Arc-length driveway plow marker spacing, 1-click calendar reminders, and 3D-pinned field photos.",
    highlights: [
      { title: "Driveway snow-plow marker planner", body: "Subdivide curved driveways evenly (default 25 ft spacing, 1 ft blade setback), preview stakes in 3D, and print a walking table." },
      { title: "Phone and desktop calendar sync", body: "Export seasonal winterization tasks and project milestones as a standard .ics calendar file for Apple, Google, or Outlook." },
      { title: "Photos, manuals, and checklist", body: "Pin photos directly to 3D camera viewpoints, compare before/after progress, and track missing measurements." }
    ],
    tryLabel: "Open Library",
    tryAction: "library",
    renderVisual: _buildPlateDrivewayPlowStakes
  },
  {
    id: "backups_exports",
    stepNum: 5,
    pill: "5. Backups & open exports",
    areaTag: "Settings · Exports",
    title: "Own your records forever with zero lock-in",
    summary: "Every property is isolated in its own database so records never bleed across parcels. Mirror automatic snapshots to a cloud drive or USB folder, archive everything in a 50-year .zip bundle, or export industry-standard GIS, 3D, and CAD files.",
    caption: "Self-contained SQLite + JSON Schema .zip archives, cloud folder mirroring, and open GIS/3D/CAD strata.",
    highlights: [
      { title: "Automatic cloud & USB mirroring", body: "Keep your active workspace fast on local disk while mirroring daily and manual backups to Google Drive, OneDrive, or USB." },
      { title: "Share with earthworks, GPS, or architects", body: "Export Google Earth (.kml), phone walking GPS (.gpx), 3D viewers (.glb / .obj), and layered site plans (.dxf)." },
      { title: "Simple or Pro mode anytime", body: "Start in plain-English Simple mode and switch to Pro mode whenever you want engineering tools, shortcuts, or raw codes." }
    ],
    tryLabel: "Open Backups",
    tryAction: "backups",
    renderVisual: _buildPlateBackupsOpenExports
  }
];

// ----------------------------------------------------------------------------
// C. Illustrated What's New Release Feed Data
// ----------------------------------------------------------------------------

const WHATS_NEW_RELEASES = [
  {
    id: "wn-v780-startup-whatsnew",
    version: "v7.8.0",
    date: "2026-12-25",
    category: "Workspace",
    title: "Guided startup feature overview and 3D-rendered What's New center",
    summary: "Newcomers now get a clear, skippable 3D architectural tour of ParcelCraft before entering property details — and every feature rollout arrives with studio renderings and 1-click links in the top-bar notification center.",
    bullets: [
      "Skippable 5-chapter startup overview automatically hides after your first session, with an option to show on future startups or relaunch anytime from Settings → General.",
      "Top-bar notification bell tracks unread feature rollouts with high-DPI 3D architectural renderings and direct deep links."
    ],
    ctaLabel: "Open feature overview",
    actionKind: "open_tour",
    renderVisual: _buildPlateStudioOverviewHero
  },
  {
    id: "wn-v760-urar-appraisal",
    version: "v7.6.0",
    date: "2026-12-25",
    category: "Projects",
    title: "URAR Form 1004 appraisal intake and renovation ROI engine",
    summary: "Import an existing residential appraisal (PDF or text) to decompose baseline value across land, above-grade living area, below-grade space, and outbuildings — then see realistic value lift for every planned project.",
    bullets: [
      "Compares DIY out-of-pocket cash ROI (plus implied equity earned per DIY hour) against turnkey contractor pricing for the active building.",
      "Automatically separates movable furnishings ($0 real-estate appraisal lift) and flags UAD C1–C6 / Q1–Q6 kitchen and bath cohesion caps."
    ],
    ctaLabel: "Open Appraisal ROI",
    actionKind: "open_appraisal",
    renderVisual: _buildPlateRenovationRoi
  },
  {
    id: "wn-v760-plow-markers",
    version: "v7.6.0",
    date: "2026-12-25",
    category: "Land",
    title: "Driveway snow-plow marker estimator and 3D/2D placement planner",
    summary: "Calculate exact reflective stake counts from your drawn driveway centerlines (or a manual length) using even arc-length subdivision so snowplows stay clear of turf, culverts, and ditches.",
    bullets: [
      "Supports Both edges, Left only, Right only, and Staggered patterns with adjustable target spacing (default 25 ft) and blade setback (default 1.0 ft).",
      "Toggle 3D reflective plow stakes in 3D View › Layers and print a field walking table with exact station distances."
    ],
    ctaLabel: "Open Plow Planner",
    actionKind: "open_plow",
    renderVisual: _buildPlateDrivewayPlowStakes
  },
  {
    id: "wn-v760-apwa-811",
    version: "v7.6.0",
    date: "2026-12-25",
    category: "Utilities",
    title: "APWA 811 uniform utility colors and ASCE 38-22 digging confidence",
    summary: "Underground lines and utility tables now match real-world 811 locate flags in your yard and pair every depth estimate with plain-English excavation guidance.",
    bullets: [
      "Standardizes Red (electric), Yellow (gas/propane), Orange (telecom), Blue (potable water), Purple (seasonal/irrigation water), and Green (sewer/septic).",
      "Labels every buried line from Verified exact depth — potholed (QL-A) down to Rough memory — hand-dig caution (QL-D) across 3D, Permit Plans, and Bid Packets."
    ],
    ctaLabel: "Open Water utilities",
    actionKind: "open_water",
    renderVisual: _buildPlateUtilities811Section
  },
  {
    id: "wn-v760-gis-3d-cad",
    version: "v7.6.0",
    date: "2026-12-25",
    category: "Exports",
    title: "Google Earth (.kml), phone GPS (.gpx), 3D (.glb / .obj), and site CAD (.dxf)",
    summary: "Anchor your parcel to real-world WGS84 GPS coordinates for lossless round-trip mapping, or hand contractors and architects mainstream 3D models and layered CAD site plans.",
    bullets: [
      "Walk property lines and buried pipes on your phone (.gpx) or fly over buildings and fences in Google Earth (.kml) and GIS tools (.geojson).",
      "Export binary glTF 2.0 (.glb) and Wavefront (.obj) 3D models plus Full-Property Site Plan (.dxf) files on US National CAD Standard layers."
    ],
    ctaLabel: "Open Land exports",
    actionKind: "open_land",
    renderVisual: _buildPlateGisEarthCad
  },
  {
    id: "wn-v760-building-renumber",
    version: "v7.6.0",
    date: "2026-12-25",
    category: "Land",
    title: "1-click directional building renumbering with permanent UUID links",
    summary: "Number outbuildings geographically (South to North, North to South, West to East, or East to West) whenever you like — linked breaker panels, rooms, water runs, and projects update automatically.",
    bullets: [
      "Preview every before-and-after code change prior to applying, keep your main residence as Home / HSE-01 so Building 1 matches your first outbuilding, and undo in one click.",
      "Preserves searchable Formerly tags so older notes or photos referencing earlier building numbers still appear instantly in Search."
    ],
    ctaLabel: "Open Buildings",
    actionKind: "open_buildings",
    renderVisual: _buildPlateBuildingRenumber
  },
  {
    id: "wn-v760-archive-sync",
    version: "v7.6.0",
    date: "2026-12-25",
    category: "Exports",
    title: "Portable .zip property archives, cloud backup mirroring, and calendar sync",
    summary: "Mirror daily snapshots automatically to a separate Google Drive, OneDrive, or USB folder, bundle your entire property into one archival .zip file, and sync maintenance schedules to your calendar.",
    bullets: [
      "Settings → Backups exports a self-contained .zip with SQLite relational views, JSON Schema 2020-12 bundle, GeoJSON boundary, and optional photos/PDFs.",
      "Includes 1-click iCalendar (.ics) schedule export, CSI MasterFormat trade divisions, guided two-way CSV import, and a verified Privacy wipe completion receipt."
    ],
    ctaLabel: "Open Backups",
    actionKind: "open_backups",
    renderVisual: _buildPlateBackupsOpenExports
  },
  {
    id: "wn-v750-deed-sketch",
    version: "v7.5.0",
    date: "2026-12-25",
    category: "Land",
    title: "Deed legal-description parcel generator and 2D room sketcher",
    summary: "Convert metes-and-bounds or PLSS aliquot legal descriptions from text, photos, or multi-page PDFs into closed 3D parcel boundaries with true polygon setbacks, and sketch interior rooms in 2D.",
    bullets: [
      "Displays calculated acreage and traverse closure accuracy before creating or updating your parcel map.",
      "Place doors, windows, electrical outlets, and plumbing fixtures in 2D with full keyboard nudging and sync directly to the 3D model."
    ],
    ctaLabel: "Open Room sketcher",
    actionKind: "open_rooms",
    renderVisual: _buildPlateDeedFloorplan
  }
];

// ----------------------------------------------------------------------------
// D. Persistence & Smart First-Run State Helpers
// ----------------------------------------------------------------------------

let _stourStep = 0;
let _stourManualLaunch = false;
let _stourMemState = null;

let _wnActiveFilter = "All";
let _wnMemState = null;

function _readStartupTourPrefs() {
  const root = _swRoot();
  const appCfg = root.__desktopAppSettings || {};
  let stored = _stourMemState || {};
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(STARTUP_TOUR_STORAGE_KEY);
      if (raw) stored = Object.assign({}, stored, JSON.parse(raw) || {});
    }
  } catch (e) {}
  const completed = Boolean(
    stored.completed ||
    appCfg.startupOverviewCompleted
  );
  const showOnStartup = Boolean(
    stored.showOnStartup !== undefined
      ? stored.showOnStartup
      : appCfg.showStartupOverview
  );
  return {
    completed,
    showOnStartup
  };
}

function _writeStartupTourPrefs(patch) {
  const root = _swRoot();
  const prev = _readStartupTourPrefs();
  const next = {
    completed: patch.completed !== undefined ? Boolean(patch.completed) : prev.completed,
    showOnStartup: patch.showOnStartup !== undefined ? Boolean(patch.showOnStartup) : prev.showOnStartup,
    updatedAt: new Date().toISOString()
  };
  _stourMemState = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STARTUP_TOUR_STORAGE_KEY, JSON.stringify(next));
    }
  } catch (e) {}

  if (!root.__desktopAppSettings || typeof root.__desktopAppSettings !== "object") {
    root.__desktopAppSettings = {};
  }
  root.__desktopAppSettings.startupOverviewCompleted = next.completed;
  root.__desktopAppSettings.showStartupOverview = next.showOnStartup;
  try {
    if (typeof localStorage !== "undefined") {
      const existingApp = JSON.parse(localStorage.getItem("parcelcraft_app_settings_v1") || "{}") || {};
      existingApp.startupOverviewCompleted = next.completed;
      existingApp.showStartupOverview = next.showOnStartup;
      localStorage.setItem("parcelcraft_app_settings_v1", JSON.stringify(existingApp));
    }
  } catch (e) {}

  const setChk = typeof document !== "undefined" ? document.getElementById("set-show-startup-tour") : null;
  if (setChk) setChk.checked = next.showOnStartup;

  if (root.__TAURI__ && root.__TAURI__.core && typeof root.__TAURI__.core.invoke === "function") {
    root.__TAURI__.core.invoke("save_app_settings", { settings: root.__desktopAppSettings }).catch(() => {});
  }
  return next;
}

function getStartupTourState() {
  const prefs = _readStartupTourPrefs();
  return {
    step: _stourStep,
    totalSteps: STARTUP_TOUR_STEPS.length,
    completed: prefs.completed,
    showOnStartup: prefs.showOnStartup,
    manualLaunch: _stourManualLaunch
  };
}

function _isPropertyUnconfiguredForFirstRun() {
  const root = _swRoot();
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem("parcelcraft_onboarding_done_v1") === "1") {
      return false;
    }
  } catch (e) {}
  const prof = typeof root.getActivePropertyProfile === "function" ? root.getActivePropertyProfile() : null;
  if (!prof) return true;
  const code = String(prof.code || "");
  const name = String(prof.name || "");
  return (code === "PROP-01" && (name === "New Property" || name === "Sample Property" || !name));
}

function shouldAutoOpenStartupTour() {
  const prefs = _readStartupTourPrefs();
  if (prefs.showOnStartup) return true;
  if (prefs.completed) return false;
  return _isPropertyUnconfiguredForFirstRun();
}

// ----------------------------------------------------------------------------
// E. Startup Feature Overview Wizard UI & Navigation
// ----------------------------------------------------------------------------

function openStartupFeatureTour(stepIdx = 0, opts = {}) {
  const root = _swRoot();
  const modal = typeof document !== "undefined" ? document.getElementById("startup-tour-modal") : null;
  if (!modal) return false;
  _stourStep = Math.max(0, Math.min(STARTUP_TOUR_STEPS.length - 1, Number(stepIdx) || 0));
  _stourManualLaunch = Boolean(opts && opts.manual);

  if (typeof root.setActiveWorkspace === "function") {
    root.setActiveWorkspace("welcome", { silent: true });
  } else {
    modal.style.display = "flex";
  }
  renderStartupFeatureTour();
  return true;
}

function renderStartupFeatureTour() {
  if (typeof document === "undefined") return;
  const stepsEl = document.getElementById("stour-steps-bar");
  const bodyEl = document.getElementById("stour-body");
  const footEl = document.getElementById("stour-footer");
  const skipBtn = document.getElementById("btn-stour-skip-top");
  if (!stepsEl || !bodyEl || !footEl) return;

  const root = _swRoot();
  const cur = STARTUP_TOUR_STEPS[_stourStep] || STARTUP_TOUR_STEPS[0];
  const prefs = _readStartupTourPrefs();
  const needsSetup = !_stourManualLaunch && _isPropertyUnconfiguredForFirstRun();

  if (skipBtn) {
    skipBtn.textContent = _stourManualLaunch ? "Close overview" : "Skip overview";
  }

  if (typeof root.setWorkspaceBreadcrumb === "function") {
    root.setWorkspaceBreadcrumb([
      { label: "Feature overview", onClick: () => setStartupTourStepUI(0) },
      { label: cur.pill }
    ]);
  }

  stepsEl.innerHTML = STARTUP_TOUR_STEPS.map((s, idx) => {
    const isAct = idx === _stourStep;
    const isDone = idx < _stourStep;
    return `<button type="button" class="seg-btn stour-chapter-btn" role="tab" aria-selected="${isAct ? "true" : "false"}" data-active="${isAct ? "true" : "false"}" data-done="${isDone ? "true" : "false"}" onclick="setStartupTourStepUI(${idx})">${_swEsc(s.pill)}</button>`;
  }).join("");

  const highlightsHtml = cur.highlights.map((h) => `
    <div class="pc-stour-point">
      <span class="pc-stour-point-dot" aria-hidden="true"></span>
      <div>
        <div class="pc-stour-point-title">${_swEsc(h.title)}</div>
        <div class="pc-stour-point-desc">${_swEsc(h.body)}</div>
      </div>
    </div>`).join("");

  bodyEl.innerHTML = `
    <div class="pc-stour-stage">
      <div class="pc-stour-visual">
        <div class="pc-stour-svg-frame">${cur.renderVisual()}</div>
        <div class="pc-stour-caption">${_swEsc(cur.caption)}</div>
      </div>
      <div class="pc-stour-copy">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <span class="pc-status-tag">${_swEsc(cur.areaTag)}</span>
          <span class="equip-meta pc-num">Step ${_stourStep + 1} of ${STARTUP_TOUR_STEPS.length}</span>
        </div>
        <h2 class="pc-stour-heading">${_swEsc(cur.title)}</h2>
        <p class="pc-stour-lead">${_swEsc(cur.summary)}</p>
        <div class="pc-stour-points">${highlightsHtml}</div>
        <div style="margin-top:auto; padding-top:6px;">
          <button type="button" class="pc-btn-ghost" onclick="tryStartupTourAreaUI('${_swEsc(cur.tryAction)}')">${_swEsc(cur.tryLabel)} &rarr;</button>
        </div>
      </div>
    </div>`;

  const isFirst = _stourStep === 0;
  const isLast = _stourStep === STARTUP_TOUR_STEPS.length - 1;

  let primaryBtnHtml = "";
  if (!isLast) {
    primaryBtnHtml = `<button id="btn-stour-next" type="button" class="btn-primary" onclick="stepStartupTourUI(1)">Next</button>`;
  } else if (needsSetup) {
    primaryBtnHtml = `<button id="btn-stour-finish-setup" type="button" class="btn-primary" onclick="finishStartupTourAndSetupUI()">Set up my property</button>`;
  } else {
    primaryBtnHtml = `<button id="btn-stour-finish-close" type="button" class="btn-primary" onclick="closeStartupFeatureTour({ returnToPrevious: true })">Done</button>`;
  }

  const sampleBtnHtml = needsSetup
    ? `<button id="btn-stour-explore-sample" type="button" class="btn-secondary" onclick="finishStartupTourExploreSampleUI()">Explore sample property</button>`
    : "";

  const backBtnHtml = !isFirst
    ? `<button id="btn-stour-prev" type="button" class="btn-secondary" onclick="stepStartupTourUI(-1)">Back</button>`
    : "";

  footEl.innerHTML = `
    <div class="pc-stour-pref-wrap">
      <label class="pc-stour-pref-label" for="stour-show-startup-chk">
        <input id="stour-show-startup-chk" type="checkbox" class="pc-check" ${prefs.showOnStartup ? "checked" : ""} onchange="onToggleStartupTourRepeatUI(this.checked)" />
        <span>Show feature overview on future startups</span>
      </label>
      <span class="pc-stour-pref-hint">Shown once on first visit &middot; Available anytime in Settings &rarr; General</span>
    </div>
    <div class="pc-stour-actions">
      ${backBtnHtml}
      ${sampleBtnHtml}
      ${primaryBtnHtml}
    </div>`;
}

function setStartupTourStepUI(stepIdx) {
  _stourStep = Math.max(0, Math.min(STARTUP_TOUR_STEPS.length - 1, Number(stepIdx) || 0));
  renderStartupFeatureTour();
  return _stourStep;
}

function stepStartupTourUI(delta) {
  return setStartupTourStepUI(_stourStep + (Number(delta) || 0));
}

function onToggleStartupTourRepeatUI(checked) {
  const next = _writeStartupTourPrefs({
    completed: true,
    showOnStartup: Boolean(checked)
  });
  const root = _swRoot();
  if (typeof root.announceStatus === "function") {
    root.announceStatus(
      next.showOnStartup
        ? "Feature overview will open on future startups"
        : "Feature overview hidden on future startups"
    );
  }
  return next;
}

function onToggleShowStartupTourSettingUI(checked) {
  const next = _writeStartupTourPrefs({
    completed: true,
    showOnStartup: Boolean(checked)
  });
  const root = _swRoot();
  if (typeof root.markSettingsDirty === "function") {
    root.markSettingsDirty(false);
  }
  if (typeof root.announceStatus === "function") {
    root.announceStatus(
      next.showOnStartup
        ? "Feature overview enabled on startup"
        : "Feature overview disabled on startup"
    );
  }
  return next;
}

function closeStartupFeatureTour(opts = {}) {
  const root = _swRoot();
  if (!opts || opts.markSeen !== false) {
    _writeStartupTourPrefs({ completed: true });
  }
  const modal = typeof document !== "undefined" ? document.getElementById("startup-tour-modal") : null;
  if (modal) modal.style.display = "none";

  const activeWs = typeof root.getActiveWorkspace === "function" ? root.getActiveWorkspace() : "";
  if (opts && opts.returnToPrevious) {
    if (activeWs === "welcome" && typeof root.goBackWorkspace === "function") {
      root.goBackWorkspace("3d");
    }
  }
  return true;
}

function skipStartupTourToSetupUI() {
  const root = _swRoot();
  const wasManual = _stourManualLaunch;
  _writeStartupTourPrefs({ completed: true });
  const modal = typeof document !== "undefined" ? document.getElementById("startup-tour-modal") : null;
  if (modal) modal.style.display = "none";

  if (!wasManual && _isPropertyUnconfiguredForFirstRun() && typeof root.openOnboardingWizard === "function") {
    root.openOnboardingWizard(0);
    return "setup";
  }
  if (typeof root.goBackWorkspace === "function" && typeof root.getActiveWorkspace === "function" && root.getActiveWorkspace() === "welcome") {
    root.goBackWorkspace("3d");
  }
  return "workspace";
}

function finishStartupTourAndSetupUI() {
  const root = _swRoot();
  _writeStartupTourPrefs({ completed: true });
  const modal = typeof document !== "undefined" ? document.getElementById("startup-tour-modal") : null;
  if (modal) modal.style.display = "none";
  if (typeof root.openOnboardingWizard === "function") {
    root.openOnboardingWizard(0);
    return true;
  }
  return false;
}

function finishStartupTourExploreSampleUI() {
  const root = _swRoot();
  _writeStartupTourPrefs({ completed: true });
  const modal = typeof document !== "undefined" ? document.getElementById("startup-tour-modal") : null;
  if (modal) modal.style.display = "none";
  if (typeof root.exploreSamplePropertyUI === "function") {
    root.exploreSamplePropertyUI();
    return true;
  }
  if (typeof root.setActiveWorkspace === "function") {
    root.setActiveWorkspace("3d");
  }
  return true;
}

function tryStartupTourAreaUI(areaKey) {
  const root = _swRoot();
  _writeStartupTourPrefs({ completed: true });
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem("parcelcraft_onboarding_done_v1", "1");
  } catch (e) {}
  const modal = typeof document !== "undefined" ? document.getElementById("startup-tour-modal") : null;
  if (modal) modal.style.display = "none";

  if (areaKey === "backups" && typeof root.openDesktopSettingsModal === "function") {
    root.openDesktopSettingsModal("backups");
    return areaKey;
  }
  if (typeof root.setActiveWorkspace === "function") {
    root.setActiveWorkspace(areaKey || "3d");
  }
  return areaKey;
}

// ----------------------------------------------------------------------------
// F. What's New Notification Center State, Badge & Navigation
// ----------------------------------------------------------------------------

function _readWhatsNewState() {
  const root = _swRoot();
  const appCfg = root.__desktopAppSettings || {};
  let stored = _wnMemState || {};
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(WHATS_NEW_STORAGE_KEY);
      if (raw) stored = Object.assign({}, stored, JSON.parse(raw) || {});
    }
  } catch (e) {}
  const seenIds = new Set(Array.isArray(stored.seenIds) ? stored.seenIds : []);
  const lastSeenVer = String(stored.lastSeenVersion || appCfg.lastSeenWhatsNewVersion || "");
  if (lastSeenVer && lastSeenVer === _swCurrentAppVersion() && seenIds.size === 0) {
    WHATS_NEW_RELEASES.forEach((item) => seenIds.add(item.id));
  }
  return {
    seenIds,
    lastSeenVersion: lastSeenVer,
    homeBannerDismissedVersion: String(stored.homeBannerDismissedVersion || "")
  };
}

function _writeWhatsNewState(nextObj) {
  const root = _swRoot();
  const prev = _readWhatsNewState();
  const seenArr = nextObj.seenIds ? Array.from(nextObj.seenIds) : Array.from(prev.seenIds);
  const clean = {
    seenIds: seenArr,
    lastSeenVersion: nextObj.lastSeenVersion !== undefined ? String(nextObj.lastSeenVersion) : prev.lastSeenVersion,
    homeBannerDismissedVersion:
      nextObj.homeBannerDismissedVersion !== undefined
        ? String(nextObj.homeBannerDismissedVersion)
        : prev.homeBannerDismissedVersion,
    updatedAt: new Date().toISOString()
  };
  _wnMemState = clean;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(WHATS_NEW_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch (e) {}

  if (!root.__desktopAppSettings || typeof root.__desktopAppSettings !== "object") {
    root.__desktopAppSettings = {};
  }
  if (clean.lastSeenVersion) {
    root.__desktopAppSettings.lastSeenWhatsNewVersion = clean.lastSeenVersion;
    try {
      if (typeof localStorage !== "undefined") {
        const existingApp = JSON.parse(localStorage.getItem("parcelcraft_app_settings_v1") || "{}") || {};
        existingApp.lastSeenWhatsNewVersion = clean.lastSeenVersion;
        localStorage.setItem("parcelcraft_app_settings_v1", JSON.stringify(existingApp));
      }
    } catch (e) {}
    if (root.__TAURI__ && root.__TAURI__.core && typeof root.__TAURI__.core.invoke === "function") {
      root.__TAURI__.core.invoke("save_app_settings", { settings: root.__desktopAppSettings }).catch(() => {});
    }
  }
  return clean;
}

function getWhatsNewFeedItems() {
  const st = _readWhatsNewState();
  return WHATS_NEW_RELEASES.map((item) => ({
    ...item,
    unread: !st.seenIds.has(item.id)
  }));
}

function getWhatsNewUnreadCount() {
  return getWhatsNewFeedItems().filter((item) => item.unread).length;
}

function syncWhatsNewBadgeUI() {
  if (typeof document === "undefined") return 0;
  const unread = getWhatsNewUnreadCount();
  const btn = document.getElementById("btn-whats-new");
  const dot = document.getElementById("whats-new-unread-dot");
  if (dot) {
    dot.style.display = unread > 0 ? "block" : "none";
  }
  if (btn) {
    const label = unread > 0
      ? `What's new (${unread} unread ${unread === 1 ? "update" : "updates"})`
      : "What's new";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("data-tip", label);
    btn.setAttribute("data-unread", unread > 0 ? "true" : "false");
  }
  const setBadge = document.getElementById("set-whats-new-badge");
  if (setBadge) {
    setBadge.textContent = unread > 0 ? `${unread} new` : `v${_swCurrentAppVersion()}`;
  }
  return unread;
}

function openWhatsNewModal(filterCat) {
  const root = _swRoot();
  const modal = typeof document !== "undefined" ? document.getElementById("whats-new-modal") : null;
  if (!modal) return false;
  if (filterCat) _wnActiveFilter = String(filterCat);
  if (typeof root.setActiveWorkspace === "function") {
    root.setActiveWorkspace("whatsnew", { silent: true });
  } else {
    modal.style.display = "flex";
  }
  renderWhatsNewModal();
  syncWhatsNewBadgeUI();
  return true;
}

function closeWhatsNewModal() {
  const root = _swRoot();
  if (typeof root.goBackWorkspace === "function" && typeof root.getActiveWorkspace === "function" && root.getActiveWorkspace() === "whatsnew") {
    root.goBackWorkspace("3d");
    return true;
  }
  const modal = typeof document !== "undefined" ? document.getElementById("whats-new-modal") : null;
  if (modal) modal.style.display = "none";
  return true;
}

function setWhatsNewFilterUI(cat) {
  _wnActiveFilter = String(cat || "All");
  renderWhatsNewModal();
  return _wnActiveFilter;
}

function markWhatsNewItemReadUI(itemId) {
  const st = _readWhatsNewState();
  if (itemId) st.seenIds.add(String(itemId));
  const allRead = WHATS_NEW_RELEASES.every((it) => st.seenIds.has(it.id));
  _writeWhatsNewState({
    seenIds: st.seenIds,
    lastSeenVersion: allRead ? _swCurrentAppVersion() : st.lastSeenVersion
  });
  syncWhatsNewBadgeUI();
  renderWhatsNewModal();
  return getWhatsNewUnreadCount();
}

function markAllWhatsNewReadUI() {
  const allIds = new Set(WHATS_NEW_RELEASES.map((it) => it.id));
  _writeWhatsNewState({
    seenIds: allIds,
    lastSeenVersion: _swCurrentAppVersion(),
    homeBannerDismissedVersion: _swCurrentAppVersion()
  });
  syncWhatsNewBadgeUI();
  renderWhatsNewModal();
  const root = _swRoot();
  if (typeof root.getActiveWorkspace === "function" && root.getActiveWorkspace() === "home" && typeof root.renderDashboardModal === "function") {
    root.renderDashboardModal();
  }
  if (typeof root.announceStatus === "function") {
    root.announceStatus("All feature updates marked as read");
  }
  return 0;
}

function launchWhatsNewFeatureUI(itemId) {
  const root = _swRoot();
  const item = WHATS_NEW_RELEASES.find((it) => it.id === itemId);
  if (!item) return false;

  const st = _readWhatsNewState();
  st.seenIds.add(item.id);
  const allRead = WHATS_NEW_RELEASES.every((it) => st.seenIds.has(it.id));
  _writeWhatsNewState({
    seenIds: st.seenIds,
    lastSeenVersion: allRead ? _swCurrentAppVersion() : st.lastSeenVersion
  });
  syncWhatsNewBadgeUI();

  const modal = typeof document !== "undefined" ? document.getElementById("whats-new-modal") : null;
  if (modal) modal.style.display = "none";

  switch (item.actionKind) {
    case "open_tour":
      openStartupFeatureTour(0, { manual: true });
      break;
    case "open_appraisal":
      if (typeof root.setWbsPortfolioTab === "function") root.setWbsPortfolioTab("appraisal");
      if (typeof root.setActiveWorkspace === "function") root.setActiveWorkspace("projects");
      break;
    case "open_plow":
    case "open_land":
      if (typeof root.setPropertyHubTab === "function") root.setPropertyHubTab("land");
      if (typeof root.setPropLandModeUI === "function") root.setPropLandModeUI("boundary");
      if (typeof root.setActiveWorkspace === "function") root.setActiveWorkspace("properties");
      break;
    case "open_water":
      if (typeof root.setUtilitiesTab === "function") root.setUtilitiesTab("water");
      if (typeof root.setActiveWorkspace === "function") root.setActiveWorkspace("utilities");
      break;
    case "open_buildings":
      if (typeof root.setPropertyHubTab === "function") root.setPropertyHubTab("site", "list");
      if (typeof root.setActiveWorkspace === "function") root.setActiveWorkspace("properties");
      break;
    case "open_backups":
      if (typeof root.openDesktopSettingsModal === "function") root.openDesktopSettingsModal("backups");
      break;
    case "open_rooms":
      if (typeof root.setPropertyHubTab === "function") root.setPropertyHubTab("rooms", "sketch");
      if (typeof root.setActiveWorkspace === "function") root.setActiveWorkspace("properties");
      break;
    default:
      if (typeof root.setActiveWorkspace === "function") root.setActiveWorkspace("3d");
      break;
  }
  return item.actionKind;
}

function renderWhatsNewModal() {
  if (typeof document === "undefined") return;
  const filterBar = document.getElementById("wn-filter-bar");
  const bodyEl = document.getElementById("whats-new-body");
  const summaryEl = document.getElementById("wn-unread-summary");
  const markAllBtn = document.getElementById("btn-wn-mark-all");
  if (!bodyEl) return;

  const root = _swRoot();
  const items = getWhatsNewFeedItems();
  const unreadTotal = items.filter((it) => it.unread).length;

  if (typeof root.setWorkspaceBreadcrumb === "function") {
    root.setWorkspaceBreadcrumb([
      { label: "What's new", onClick: () => setWhatsNewFilterUI("All") },
      { label: _wnActiveFilter === "All" ? `v${_swCurrentAppVersion()}` : _wnActiveFilter }
    ]);
  }

  if (summaryEl) {
    summaryEl.textContent = unreadTotal > 0
      ? `${unreadTotal} unread ${unreadTotal === 1 ? "update" : "updates"}`
      : `All caught up · v${_swCurrentAppVersion()}`;
  }
  if (markAllBtn) {
    markAllBtn.disabled = unreadTotal === 0;
    markAllBtn.className = unreadTotal > 0 ? "btn-primary" : "btn-secondary";
  }

  const categories = ["All", "Unread", "Land", "Projects", "Utilities", "Exports", "Workspace"];
  if (filterBar) {
    filterBar.innerHTML = categories.map((cat) => {
      const count = cat === "All"
        ? items.length
        : (cat === "Unread" ? unreadTotal : items.filter((it) => it.category === cat).length);
      const active = _wnActiveFilter === cat;
      return `<button type="button" class="seg-btn" data-active="${active ? "true" : "false"}" onclick="setWhatsNewFilterUI('${cat}')">${_swEsc(cat)} (${count})</button>`;
    }).join("");
  }

  const filtered = items.filter((it) => {
    if (_wnActiveFilter === "All") return true;
    if (_wnActiveFilter === "Unread") return it.unread;
    return it.category === _wnActiveFilter;
  });

  if (!filtered.length) {
    bodyEl.innerHTML = `
      <div class="pc-sheet">
        <div class="pc-sheet-empty">
          <p style="font-weight:600; color:var(--foreground); margin:0 0 4px 0;">No unread updates in ${_swEsc(_wnActiveFilter)}</p>
          <p style="margin:0 0 12px 0;">You are caught up on every feature in this filter.</p>
          <button type="button" class="btn-secondary" onclick="setWhatsNewFilterUI('All')">Show all updates</button>
        </div>
      </div>`;
    return;
  }

  bodyEl.innerHTML = `<div class="pc-wn-grid">${filtered.map((item) => {
    const bulletsHtml = item.bullets.map((b) => `<li>${_swEsc(b)}</li>`).join("");
    const stateHtml = item.unread
      ? `<span class="pc-state" data-tone="active">New</span>`
      : `<span class="equip-meta">Viewed</span>`;
    const markBtnHtml = item.unread
      ? `<button type="button" class="pc-btn-ghost" onclick="markWhatsNewItemReadUI('${_swEsc(item.id)}')">Mark as read</button>`
      : "";
    return `
      <article class="pc-wn-card" data-unread="${item.unread ? "true" : "false"}">
        <div class="pc-wn-figure">${item.renderVisual()}</div>
        <div class="pc-wn-body">
          <div class="pc-wn-meta">
            <div style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span class="pc-status-tag">${_swEsc(item.version)}</span>
              <span class="pc-status-tag">${_swEsc(item.category)}</span>
            </div>
            ${stateHtml}
          </div>
          <h3 class="pc-wn-title">${_swEsc(item.title)}</h3>
          <p class="pc-wn-desc">${_swEsc(item.summary)}</p>
          <ul class="pc-wn-points">${bulletsHtml}</ul>
        </div>
        <div class="pc-wn-foot">
          <button type="button" class="btn-secondary" onclick="launchWhatsNewFeatureUI('${_swEsc(item.id)}')">${_swEsc(item.ctaLabel)} &rarr;</button>
          ${markBtnHtml}
        </div>
      </article>`;
  }).join("")}</div>`;
}

function dismissHomeWhatsNewCalloutUI() {
  _writeWhatsNewState({
    homeBannerDismissedVersion: _swCurrentAppVersion()
  });
  const root = _swRoot();
  if (typeof root.renderDashboardModal === "function") {
    root.renderDashboardModal();
  }
  return true;
}

function renderHomeWhatsNewCalloutHtml() {
  const unread = getWhatsNewUnreadCount();
  if (unread <= 0) return "";
  const st = _readWhatsNewState();
  const ver = _swCurrentAppVersion();
  if (st.homeBannerDismissedVersion === ver) return "";
  return `
    <div class="pc-set-callout" role="status" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding:10px 14px;">
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; min-width:0;">
        <span class="pc-state" data-tone="active">New in v${_swEsc(ver)}</span>
        <span style="font-size:var(--pc-fs-sm); color:var(--foreground);">Explore ${unread} illustrated feature ${unread === 1 ? "update" : "updates"}, including URAR appraisal ROI, 3D snow-plow stake spacing, and 811 utility locate colors.</span>
      </div>
      <div style="display:inline-flex; gap:8px; align-items:center; flex-wrap:wrap;">
        <button type="button" class="btn-secondary" onclick="openWhatsNewModal()">See what&#39;s new</button>
        <button type="button" class="pc-btn-ghost" onclick="dismissHomeWhatsNewCalloutUI()">Dismiss</button>
      </div>
    </div>`;
}

function resetStartupAndWhatsNewInMemoryState() {
  _stourMemState = null;
  _wnMemState = null;
  _stourStep = 0;
  _stourManualLaunch = false;
  _wnActiveFilter = "All";
  syncWhatsNewBadgeUI();
  return true;
}

if (typeof window !== "undefined") {
  window.openStartupFeatureTour = openStartupFeatureTour;
  window.closeStartupFeatureTour = closeStartupFeatureTour;
  window.setStartupTourStepUI = setStartupTourStepUI;
  window.stepStartupTourUI = stepStartupTourUI;
  window.onToggleStartupTourRepeatUI = onToggleStartupTourRepeatUI;
  window.onToggleShowStartupTourSettingUI = onToggleShowStartupTourSettingUI;
  window.skipStartupTourToSetupUI = skipStartupTourToSetupUI;
  window.finishStartupTourAndSetupUI = finishStartupTourAndSetupUI;
  window.finishStartupTourExploreSampleUI = finishStartupTourExploreSampleUI;
  window.tryStartupTourAreaUI = tryStartupTourAreaUI;
  window.shouldAutoOpenStartupTour = shouldAutoOpenStartupTour;
  window.getStartupTourState = getStartupTourState;

  window.openWhatsNewModal = openWhatsNewModal;
  window.closeWhatsNewModal = closeWhatsNewModal;
  window.setWhatsNewFilterUI = setWhatsNewFilterUI;
  window.markWhatsNewItemReadUI = markWhatsNewItemReadUI;
  window.markAllWhatsNewReadUI = markAllWhatsNewReadUI;
  window.launchWhatsNewFeatureUI = launchWhatsNewFeatureUI;
  window.getWhatsNewUnreadCount = getWhatsNewUnreadCount;
  window.getWhatsNewFeedItems = getWhatsNewFeedItems;
  window.syncWhatsNewBadgeUI = syncWhatsNewBadgeUI;
  window.dismissHomeWhatsNewCalloutUI = dismissHomeWhatsNewCalloutUI;
  window.renderHomeWhatsNewCalloutHtml = renderHomeWhatsNewCalloutHtml;
  window.resetStartupAndWhatsNewInMemoryState = resetStartupAndWhatsNewInMemoryState;

  window.__pcStartupWhatsNewApi = {
    STARTUP_TOUR_STEPS,
    WHATS_NEW_RELEASES,
    openStartupFeatureTour,
    closeStartupFeatureTour,
    setStartupTourStepUI,
    stepStartupTourUI,
    onToggleStartupTourRepeatUI,
    onToggleShowStartupTourSettingUI,
    skipStartupTourToSetupUI,
    finishStartupTourAndSetupUI,
    finishStartupTourExploreSampleUI,
    tryStartupTourAreaUI,
    shouldAutoOpenStartupTour,
    getStartupTourState,
    openWhatsNewModal,
    closeWhatsNewModal,
    setWhatsNewFilterUI,
    markWhatsNewItemReadUI,
    markAllWhatsNewReadUI,
    launchWhatsNewFeatureUI,
    getWhatsNewUnreadCount,
    getWhatsNewFeedItems,
    syncWhatsNewBadgeUI,
    dismissHomeWhatsNewCalloutUI,
    renderHomeWhatsNewCalloutHtml,
    resetStartupAndWhatsNewInMemoryState
  };
}
