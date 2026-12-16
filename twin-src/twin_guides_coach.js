// ============================================================================
// PART 4: INTERACTIVE STUDIO GUIDES & LIVE CONTEXT COACH
//   - 7 task-oriented workflows with real 1-click "Try This Now" live actions
//   - Adaptive viewport Context Coach bar showing current tool steps & hotkeys
// ============================================================================

const GUIDE_PROGRESS_STORAGE_KEY = "prp0011_guide_progress_v1";
const COACH_COLLAPSED_STORAGE_KEY = "prp0011_coach_collapsed_v1";

const STUDIO_GUIDES = [
  {
    id: "tour",
    icon: "🧭",
    short: "Start Here: Tour",
    title: "Start Here: 5-Step Property Twin Tour",
    subtitle: "Learn how to inspect existing conditions, look inside walls, isolate renovations in scenarios, and export contractor deliverables.",
    steps: [
      {
        id: "tour_1",
        title: "Navigate Structures & Saved Views",
        detail: "Drag in the 3D viewport to orbit around 7214 S M-66 Hwy. Hold Shift+Drag to pan, scroll to zoom, and use the top Jump dropdown (or Views ★ on the left rail) to fly smoothly to the House, Barns 1–7, Well Vault, or Pastures.",
        tip: "Click any wall, switch, pipe, or beam directly in 3D to open its specs and provenance in the right Info drawer.",
        actionLabel: "Open Saved Views ★",
        actionKey: "open_bookmarks"
      },
      {
        id: "tour_2",
        title: "See Inside Walls, Attic & Basement",
        detail: "Click ⚡ MEP in the top bar (or press U) to make finished drywall translucent and reveal every mapped wire, outlet, plumbing run, and duct. Use the right-edge Datum Pole to slice down to L1 4' Floor Plan, B1 Basement (-8'), or scrub Explode (X).",
        tip: "Double-click any internal wire, switch, or valve while inspecting to fly smoothly right up to it.",
        actionLabel: "Cut L1 4' Plan + MEP X-Ray",
        actionKey: "cut_l1"
      },
      {
        id: "tour_3",
        title: "Keep As-Built Locked — Plan Safely in Scenarios",
        detail: "As-Built Baseline is strictly read-only so verified existing conditions never get corrupted. Switch to any project in the top scenario menu (or Clone one in Projects) to model walls, panels, fixtures, and demolition markers freely.",
        tip: "Switch View Mode from Proposed to Diff anytime inside Projects to highlight new additions and red demolished baseline parts.",
        actionLabel: "Open Projects Studio",
        actionKey: "open_planner"
      },
      {
        id: "tour_4",
        title: "Connect Real Drive Photos, Manuals & Data Gaps",
        detail: "Open Photos (H) to browse all 340+ field photos in your PRP-0011 Drive folder, pin any photo directly to a 3D camera viewpoint, or check Gaps to see remaining field measurements needed across every room.",
        tip: "In Photo Preview, click 'Overlay on 3D' to superimpose a field photo semi-transparently over the live 3D view for visual alignment.",
        actionLabel: "Open Drive Photo Vault",
        actionKey: "open_photos"
      },
      {
        id: "tour_5",
        title: "Export Order Lists, Checklists & 3-Sheet Plans",
        detail: "Every planned scenario automatically aggregates materials with waste factors into a Store Order List, generates Antrim County inspection steps, and exports a printable 3-Sheet AIA Drawing Package directly to Google Drive.",
        tip: "Need offline backups? Open Settings on the bottom-left rail and click 'Backup Drive Data Now'.",
        actionLabel: "Open Hardware Order List",
        actionKey: "open_shop"
      }
    ]
  },
  {
    id: "doc_room",
    icon: "📸",
    short: "Document a Room",
    title: "How to Document a Room or Outbuilding",
    subtitle: "Capture field reality, trace assembly layers, link Google Drive photos to 3D angles, and close open verification gaps.",
    steps: [
      {
        id: "doc_1",
        title: "Isolate & Cut to the Target Room",
        detail: "Pick the building or room from the top Jump dropdown, cut the storey pole to L1 (4') or B1 (-8'), and toggle Scope -> Bldg on the right-edge Storey Pole so other roofs stay uncut while your target building is sliced.",
        tip: "Click any surface or equipment item inside the room to see [VERIFIED] vs [PREDICTED] tags in the right Inspector.",
        actionLabel: "Inspect Field Data Gaps",
        actionKey: "open_gaps"
      },
      {
        id: "doc_2",
        title: "Audit Provenance in Object Tree -> Verify",
        detail: "Open Objects ([) and switch the top lens pill to Verify (or press V to tint the 3D model by photo-evidence confidence). This instantly highlights which rooms still rely on phase deductions vs verified measurements.",
        tip: "You can right-side Search (/) any GAP-ID (like GAP-027 or GAP-036) to jump straight to that room.",
        actionLabel: "Open Object Verify Lens",
        actionKey: "open_tree_verify"
      },
      {
        id: "doc_3",
        title: "Filter Drive Photos & Pin Angles in 3D",
        detail: "Press H for Drive Photo Vault, enable 'Match Active' to filter photos matching the selected building/room, click any photo to open the lightbox, and click 'Pin to 3D View' to anchor a clickable green camera pin in the 3D world.",
        tip: "New photos dropped into your Google Drive folders are auto-detected within 10 seconds when Auto-Watch is on.",
        actionLabel: "Open Photo Vault (Match Active)",
        actionKey: "open_photos"
      }
    ]
  },
  {
    id: "xray_explode",
    icon: "⚡",
    short: "X-Ray & Explode",
    title: "See Inside Walls, Framing & MEP Systems",
    subtitle: "Inspect hidden wires, plumbing trunks, HVAC ducts, fasteners, and automated clash checks without altering geometry.",
    steps: [
      {
        id: "xray_1",
        title: "Toggle MEP Wall & Ceiling X-Ray (U)",
        detail: "Press U (or click ⚡ MEP) to turn finished siding, gypsum, and roof decking translucent while keeping studs, breaker panels, switches, PEX lines, PVC drains, and ducts crisp and clickable.",
        tip: "In Build Modes, enabling 'MEP X-Ray' automatically activates X-Ray whenever you pick Electrical, Plumbing, or HVAC tools.",
        actionLabel: "Toggle MEP X-Ray Now",
        actionKey: "toggle_mep"
      },
      {
        id: "xray_2",
        title: "Scrub Explode (X) & Pivot Object Tree",
        detail: "Press X (or drag the Explode slider on the Storey Pole) to pull roof panels, siding sheets, trusses, studs, and screws apart along engineering axes. Open Objects -> Systems to trace end-to-end runs from meter to receptacle.",
        tip: "Switch Object Tree -> Clashes to list any existing modeled conduits or switches intersecting openings for targeted verification.",
        actionLabel: "Open Object Tree -> Systems",
        actionKey: "open_tree_systems"
      }
    ]
  },
  {
    id: "plan_project",
    icon: "🛠️",
    short: "Plan a Project",
    title: "Plan & Cost a Renovation End-to-End",
    subtitle: "Clone a starter scenario or create a fresh one, place 1-click kits or custom framing/MEP runs, run QA, and generate store orders.",
    steps: [
      {
        id: "plan_1",
        title: "Pick or Clone an Unlocked Scenario",
        detail: "Open Projects (B), choose a project like 'PRJ-2026-06: Garage Finish & Safety' (or click Clone / + New Scenario) so As-Built remains untouched. Use Undo (Ctrl+Z) / Redo (Ctrl+Y) freely.",
        tip: "Use Phase tags (P1 / P2 / P3) to sequence demolition, rough-in, and finish trim within one scenario.",
        actionLabel: "Clone Garage Scenario",
        actionKey: "clone_garage"
      },
      {
        id: "plan_2",
        title: "Drop a 1-Click Quick Kit or Draw Individually",
        detail: "Switch to Build Modes, pick a trade (Framing, Elec, Plumb, HVAC, Env, Site), and either click a 1-Click Quick Assembly Kit (drops at your current camera focus!) or select an individual tool (1-Click, 2-Pt Wall/Beam, Area Slab, Multi-Pt Pipe/Wire).",
        tip: "Hover near existing scenario corners to magnetically SNAP within 1.5' (hold Alt anytime to disable snapping).",
        actionLabel: "Open Build Modes & Kits",
        actionKey: "open_build_kits"
      },
      {
        id: "plan_3",
        title: "Adjust Elements Directly in 3D",
        detail: "With Select/Edit active (or Alt+Drag anytime), drag cyan V1/V2 corner handles to stretch walls, pipes, or wires live with cost readouts, or drag the body to relocate on the snapped workplane.",
        tip: "Click any proposed item in the Scope list or Info drawer to edit exact Z0/Z1 elevations, Rotation, Material Spec, or Contractor Notes.",
        actionLabel: "Run Code & Clash QA",
        actionKey: "open_qa"
      },
      {
        id: "plan_4",
        title: "Generate Permit Checklists & Hardware Orders",
        detail: "Run 'Code QA' to catch opening clashes, NEC panel heights, and 42\" frost depth issues; open 'Permit Checklist' for Antrim County sign-offs; and open 'Order List' to group SKUs by hardware store aisle with waste allowance.",
        tip: "Use '3-Sheet Plans' in Projects to generate a printable contractor drawing package with 3D view, Ortho Plan, Elevation & BOM.",
        actionLabel: "Open Permit Checklist",
        actionKey: "open_checklist"
      }
    ]
  },
  {
    id: "tape_build",
    icon: "📏",
    short: "Tape -> Build",
    title: "Measure 3D Distances & Convert Tape to Build",
    subtitle: "Survey existing spans or clearances in 3D, then turn your measured polyline directly into walls, conduit, piping, or fencing.",
    steps: [
      {
        id: "tape_1",
        title: "Start Survey Tape (M) & Pick 2+ Points",
        detail: "Press M (or click Tape in the top bar), click point A on any floor, wall, or ground surface, then click point B (or multiple corners). The bottom-right readout shows exact feet-inches, ΔW, ΔN, and ΔEL.",
        tip: "Hold Shift while measuring walls or runs if you want clean orthogonal readings in 3D.",
        actionLabel: "Activate Survey Tape (M)",
        actionKey: "start_tape"
      },
      {
        id: "tape_2",
        title: "Click 'Build Along Tape'",
        detail: "Whenever an unlocked Scenario is active and 2+ tape points are placed, a 'Build Along Tape' control appears right inside the green measurement pill. Pick Stud Wall, Wire/Conduit, PEX, PVC DWV, LP Gas, Duct, Fence, or Trench and click Build Along Tape.",
        tip: "You can still Undo (Ctrl+Z) or drag cyan V1/V2 vertex handles afterward to fine-tune.",
        actionLabel: "Open Projects Studio",
        actionKey: "open_planner"
      }
    ]
  },
  {
    id: "budget_backup",
    icon: "💲",
    short: "Prices & Backups",
    title: "Local Price Book, Roadmap & Drive Backups",
    subtitle: "Calibrate pricing to local Antrim County quotes, track multi-project budgets with contingency, and snapshot Drive data.",
    steps: [
      {
        id: "bgt_1",
        title: "Customize Material Rates & Labor Rate",
        detail: "Open Projects -> Price Book to override default unit costs ($/LF, $/SF, $/ea) for any stud, wire spool, PEX coil, concrete mix, or fixture, and optionally enter your $/hr DIY or contractor labor valuation.",
        tip: "Saving Price Book recalculates every Scenario card, Compare table, Order List, and Roadmap immediately and saves to CostBook.json.",
        actionLabel: "Open Local Price Book",
        actionKey: "open_costbook"
      },
      {
        id: "bgt_2",
        title: "Combine Projects in Master Roadmap",
        detail: "Open Roadmap to check/uncheck which scenarios are in scope, see Phase 1->3 roll-ups, inspect contingency (configured in Settings), and catch overlapping demolition targets across scenarios.",
        tip: "Click 'Order List' inside Roadmap to merge shopping SKUs across ALL checked projects at once.",
        actionLabel: "Open Master Roadmap",
        actionKey: "open_roadmap"
      },
      {
        id: "bgt_3",
        title: "Create Instant Drive Metadata Backups",
        detail: "Open Settings on the bottom-left rail and click 'Backup Drive Data Now' to snapshot every Scenario JSON, Photo Pin, Bookmark, Service Log, Order List, Checklist, and Price Book into 07 - 3D Model & Plans/Backups/.",
        tip: "Backups folders are automatically excluded from Photo Vault and Docs Vault indexes so your libraries stay clutter-free.",
        actionLabel: "Open Desktop Settings",
        actionKey: "open_settings"
      }
    ]
  },
  {
    id: "portfolio",
    icon: "📊",
    short: "61-WP Portfolio",
    title: "Manage the 61-Project Master Property Portfolio",
    subtitle: "Track dependency readiness gates, switch Option A/B/C quotes, simulate monthly self-funding cash flow, and open any work package in 3D.",
    steps: [
      {
        id: "port_1",
        title: "Check Upstream Readiness & Unlock Sequences",
        detail: "Open Portfolio from the left rail to load your live Drive Master Work-Package Plan. Each WP calculates READY vs BLOCKED automatically from upstream prerequisites — marking a prerequisite 'Done' unlocks all downstream projects.",
        tip: "Click any 'Blocked By' or 'Unlocks' WP badge chip to jump straight to that dependency package.",
        actionLabel: "Open Master Portfolio",
        actionKey: "open_portfolio"
      },
      {
        id: "port_2",
        title: "Compare Multi-Option Scopes & Monthly Runway",
        detail: "Switch Option A/B/C dropdowns on multi-option packages, log actual paid spend, and drag the Monthly Budget slider in Cash Flow & Tiers to recalculate funding runway and Capital Basis vs Operating Repair totals.",
        tip: "All Option choices, statuses, actuals, and monthly budget persist in Drive WbsPortfolioState.json.",
        actionLabel: "Open Master Portfolio",
        actionKey: "open_portfolio"
      },
      {
        id: "port_3",
        title: "Launch Any Work Package Directly in 3D Studio",
        detail: "Click '+ Open in 3D Studio' on any Work Package card to fly the 3D camera directly to its target building or room and launch a linked renovation scenario.",
        tip: "Export the full portfolio table to CSV or Cash-Flow brief to Markdown directly to Google Drive.",
        actionLabel: "Open Master Portfolio",
        actionKey: "open_portfolio"
      }
    ]
  },
  {
    id: "utilities",
    icon: "⚡",
    short: "Panels & Water",
    title: "Audit Electrical Panels, NEC Load & Winterize Water",
    subtitle: "Inspect live 2-column breaker boards, simulate NEC Article 220.82 service capacity for EV/shop loads, and track hydrant blowouts.",
    steps: [
      {
        id: "util_1",
        title: "Inspect Breaker Directories & FPE Hazards",
        detail: "Open Utilities on the left rail to switch across PNL-STR01-MAIN (FPE Stab-Lok), PNL-STR01-GAR (Square D QO), PNL-STR01-PRI, and PNL-STR08-MAIN. Log newly traced breakers or print a formatted panel door card.",
        tip: "Saving any traced breaker circuit writes directly to PanelCircuitEdits.json without modifying read-only source CSVs.",
        actionLabel: "Open Electrical Panels",
        actionKey: "open_util_panels"
      },
      {
        id: "util_2",
        title: "Simulate NEC 220.82 Service Utilization",
        detail: "Switch to NEC 220 Load Calc to compare 100A legacy vs 200A upgraded service capacity with optional 50A EV/welder chargers and your active 3D scenario's electrical additions automatically included.",
        tip: "Keep demand utilization below 85% before adding high-draw Building 6 shop loads.",
        actionLabel: "Open NEC 220 Calculator",
        actionKey: "open_util_nec"
      },
      {
        id: "util_3",
        title: "Track Fall Blowout & Shallow Freeze Risk",
        detail: "Open Water & Winterization to filter shallow pasture lines (<=3.0' depth), check off air blowouts with date stamp, and jump directly into 3D Underground Water X-Ray.",
        tip: "Shallow pasture trunks (SP-TRUNK, NP-04) require air blowout prior to hard Michigan freezes.",
        actionLabel: "Open Water Winterization",
        actionKey: "open_util_water"
      }
    ]
  },
  {
    id: "field_docs",
    icon: "📋",
    short: "Field Capture",
    title: "Track Data Gaps, Log Field Notes & Export Property Dossier",
    subtitle: "Burn down unverified property specs, generate tailored Gemini phone prompts while walking the barns, and print a contractor-ready Master Binder.",
    steps: [
      {
        id: "fdoc_1",
        title: "Verify Room & Building Data Gaps",
        detail: "Open Field Gaps on the left rail to see your live Documentation Scorecard, then open the Field Docs Workbench to mark GAP-IDs Verified and record exact measured values or breaker readings.",
        tip: "All gap verifications isolate cleanly into DataGapsState.json and never overwrite your read-only baseline.",
        actionLabel: "Open Data Gaps Workbench",
        actionKey: "open_field_docs"
      },
      {
        id: "fdoc_2",
        title: "Log Measurements & Copy Gemini Phone Prompts",
        detail: "Use Field Notes & Prompts to pin timestamped measurements and current 3D camera viewpoints directly into FieldCaptureNotes.json and append-only Field_Capture_Log.md, or copy a building-specific prompt for Gemini mobile.",
        tip: "When clicking a logged note later, 'Fly Camera' returns straight to the exact angle where you recorded it.",
        actionLabel: "Open Field Notes & Prompts",
        actionKey: "open_field_notes"
      },
      {
        id: "fdoc_3",
        title: "Export Printable Master Property Dossier",
        detail: "Switch to Master Property Binder to export a formatted HTML report compiling Tax Parcel info, Datum schedule, Safety advisories (FPE Stab-Lok), Gap status, and logged field observations.",
        tip: "Opens directly in any browser for clean Print-to-PDF handoffs with contractors, inspectors, or insurers.",
        actionLabel: "Open Master Property Binder",
        actionKey: "open_field_binder"
      }
    ]
  },
  {
    id: "eng_cad",
    icon: "📐",
    short: "CAD, Calc & Bids",
    title: "2D CAD DXF/SVG, Antrim Calculators, Gantt & Contractor Quotes",
    subtitle: "Export true-scale AutoCAD R12 DXF/SVG plans, size rafters for 70 psf Michigan snow & 42-inch frost piers, view topological Gantt schedules, and compare vendor quotes.",
    steps: [
      {
        id: "eng_1",
        title: "Export 2D DXF & Vector SVG Architectural Plans",
        detail: "Open CAD/Eng on the left rail to preview your active scenario as a scaled 2D plan with dimension callouts and North arrow, then download .DXF (layered by A-FRAM, E-ELEC, P-PLUM, M-HVAC) or .SVG to Drive.",
        tip: "Load any starter scenario like Garage Upgrade or Bldg 6 Heated Shop before opening CAD/Eng to generate trade-layered plans immediately.",
        actionLabel: "Open 2D CAD Exporter",
        actionKey: "open_eng_cad"
      },
      {
        id: "eng_2",
        title: "Check 70 psf Snow Load, Frost Concrete & Well/LP Sizing",
        detail: "Switch to Antrim Calculators to validate #2 SPF rafter clear spans under 70 psf ground snow, estimate concrete yards & 80-lb bags with 42-in frost compliance, and calculate propane refill intervals & well pump TDH.",
        tip: "Adjusting any input recalculates PASS/TIGHT/UNDERSIZED badges live.",
        actionLabel: "Open Antrim Calculators",
        actionKey: "open_eng_calc"
      },
      {
        id: "eng_3",
        title: "Review Topological Gantt & Compare Contractor Quotes",
        detail: "Use Gantt Schedule to sequence your 61 work packages respecting upstream dependencies and Michigan April-Oct frost-free windows, then log contractor bids in Contractor Bids against WBS midpoint estimates.",
        tip: "All quotes save cleanly into Drive ContractorQuotes.json.",
        actionLabel: "Open Gantt Scheduler",
        actionKey: "open_eng_gantt"
      },
      {
        id: "eng_4",
        title: "Track Vendor Bids Side-by-Side",
        detail: "Compare Shortlisted, Awarded, and Received contractor quotes per WP-code with automatic Lowest Bid badges and CSV export.",
        tip: "Export Quotes Comparison CSV for lender or partner review.",
        actionLabel: "Open Contractor Bids",
        actionKey: "open_eng_bids"
      }
    ]
  },
  {
    id: "shortcuts",
    icon: "⌨️",
    short: "Controls & Keys",
    title: "Mouse, Camera & Keyboard Cheat Sheet",
    subtitle: "Complete quick-reference for fluid 3D navigation, lens switching, and CAD build shortcuts.",
    isShortcuts: true,
    groups: [
      {
        title: "Mouse & 3D Camera",
        rows: [
          ["Left Drag", "Orbit camera around target (Look around in Walk mode)"],
          ["Shift + Drag / Right Drag", "Pan horizontally & vertically across compound"],
          ["Scroll Wheel", "Zoom to cursor / step forward in Walk mode"],
          ["Click / Double-Click Part", "Inspect component specs / Fly & zoom directly to part"],
          ["W A S D / Q E", "Pan or walk horizontal & vertical (+ Shift Fast, + Alt Fine)"]
        ]
      },
      {
        title: "View Lenses & Panels",
        rows: [
          ["?", "Open Interactive Studio Guides & Workflows"],
          ["/ or Ctrl+K", "Global Search (Rooms, Buildings, Parts, GAP-IDs, Scenarios)"],
          ["[ / ]", "Toggle Left Object Tree / Right Inspector Drawer"],
          ["U / X / P", "MEP Wall X-Ray / Exploded Assembly / Photoreal Sun Lens"],
          ["H / J / B", "Drive Photo Vault / Docs & Manuals Vault / Build Studio"],
          ["L / R / O", "Storey Datum Pole / Cycle Cuts / Cycle GIS Overlays"],
          ["M / C / N / I / F", "Survey Tape / Save 3D PNG Snapshot / North-Up / Isolate / Frame"]
        ]
      },
      {
        title: "Build Mode & Direct 3D Editing",
        rows: [
          ["Drag Cyan V1/V2 Handles", "Stretch wall, beam, slab corner, or pipe/wire endpoint live"],
          ["Drag Proposed / Alt+Drag", "Relocate proposed element on snapped workplane"],
          ["Hold Alt (while drawing)", "Temporarily bypass 1.5' magnetic corner snap"],
          ["Enter / Double-Click", "Finish multi-point polyline pipe, wire, duct, or trench run"],
          ["Ctrl+Z / Ctrl+Y", "Undo / Redo scenario build & demolition edits"],
          ["Esc", "Cancel active draw / Exit tool / Clear isolation / Close modal"]
        ]
      }
    ]
  }
];

let _activeGuideId = "tour";

function loadGuideProgressSet() {
  try {
    if (typeof localStorage !== "undefined") {
      const arr = JSON.parse(localStorage.getItem(GUIDE_PROGRESS_STORAGE_KEY) || "[]");
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch (e) {}
  return new Set();
}

function saveGuideProgressSet(set) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(GUIDE_PROGRESS_STORAGE_KEY, JSON.stringify(Array.from(set)));
    }
  } catch (e) {}
}

function getTourCompletionStats() {
  const tour = STUDIO_GUIDES.find(g => g.id === "tour");
  const doneSet = loadGuideProgressSet();
  const total = tour && Array.isArray(tour.steps) ? tour.steps.length : 0;
  const done = tour && Array.isArray(tour.steps) ? tour.steps.filter(s => doneSet.has(s.id)).length : 0;
  return { done, total, doneSet };
}

function escGuide(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function openGuidesModal(guideId) {
  if (guideId) _activeGuideId = guideId;
  const modal = document.getElementById("guide-modal");
  if (!modal) return;
  modal.style.display = "flex";
  renderGuidesModal();
}

function closeGuidesModal() {
  const modal = document.getElementById("guide-modal");
  if (modal) modal.style.display = "none";
}

function selectGuideTopic(guideId) {
  _activeGuideId = guideId || "tour";
  renderGuidesModal();
}

function toggleGuideStepDone(stepId) {
  const set = loadGuideProgressSet();
  if (set.has(stepId)) set.delete(stepId);
  else set.add(stepId);
  saveGuideProgressSet(set);
  renderGuidesModal();
}

function renderGuidesModal() {
  const navEl = document.getElementById("guide-nav");
  const bodyEl = document.getElementById("guide-content");
  const progEl = document.getElementById("guide-tour-progress");
  if (!navEl || !bodyEl) return;

  const { done, total, doneSet } = getTourCompletionStats();
  if (progEl) {
    progEl.textContent = `Quick Tour: ${done} / ${total} Complete`;
    progEl.className = `equip-badge ${done === total && total > 0 ? "ACTIVE" : "MAINTENANCE"}`;
  }

  navEl.innerHTML = STUDIO_GUIDES.map(g => {
    const isAct = g.id === _activeGuideId;
    let subMeta = g.steps ? `${g.steps.length} steps` : "Reference";
    if (g.steps) {
      const gDone = g.steps.filter(s => doneSet.has(s.id)).length;
      if (gDone > 0) subMeta = `${gDone}/${g.steps.length} done`;
    }
    return `
      <button class="guide-topic-btn ${isAct ? "active" : ""}" onclick="selectGuideTopic('${escGuide(g.id)}')">
        <span style="font-size:15px; flex-shrink:0;">${g.icon}</span>
        <span style="min-width:0; flex:1; text-align:left;">
          <div style="font-weight:700; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escGuide(g.short)}</div>
          <div style="font-size:11px; opacity:0.78;">${escGuide(subMeta)}</div>
        </span>
      </button>`;
  }).join("");

  const active = STUDIO_GUIDES.find(g => g.id === _activeGuideId) || STUDIO_GUIDES[0];
  let html = `
    <div style="margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid var(--border);">
      <div style="font-size:16px; font-weight:700; display:flex; align-items:center; gap:7px;">
        <span>${active.icon}</span>
        <span>${escGuide(active.title)}</span>
      </div>
      <div style="font-size:12px; color:var(--muted-foreground); margin-top:3px; line-height:1.45;">${escGuide(active.subtitle)}</div>
    </div>`;

  if (active.isShortcuts && Array.isArray(active.groups)) {
    html += active.groups.map(grp => `
      <div class="guide-step-card">
        <div style="font-weight:700; color:#38bdf8; margin-bottom:6px;">${escGuide(grp.title)}</div>
        <div class="kbd-grid">
          ${grp.rows.map(([keys, desc]) => `
            <div class="kbd-row">
              <span class="kbd-chip">${escGuide(keys)}</span>
              <span style="color:var(--foreground); font-size:12px;">${escGuide(desc)}</span>
            </div>`).join("")}
        </div>
      </div>`).join("");
  } else if (Array.isArray(active.steps)) {
    html += active.steps.map((st, idx) => {
      const isDone = doneSet.has(st.id);
      return `
        <div class="guide-step-card ${isDone ? "done" : ""}">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px; margin-bottom:5px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="guide-step-num">${isDone ? "✓" : idx + 1}</span>
              <strong style="font-size:13px;">${escGuide(st.title)}</strong>
            </div>
            <label style="display:inline-flex; align-items:center; gap:5px; font-size:11px; color:var(--muted-foreground); cursor:pointer; flex-shrink:0;">
              <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleGuideStepDone('${escGuide(st.id)}')" />
              <span>Done</span>
            </label>
          </div>
          <div style="font-size:12px; line-height:1.5; margin-bottom:6px; color:var(--foreground);">${escGuide(st.detail)}</div>
          <div style="font-size:11px; color:var(--muted-foreground); padding:6px 8px; border-radius:6px; background:var(--card); border:1px solid var(--border); margin-bottom:7px;">
            <strong>Tip:</strong> ${escGuide(st.tip)}
          </div>
          ${st.actionKey ? `<button class="ot-chip" data-active="true" onclick="runGuideAction('${escGuide(st.actionKey)}')">${escGuide(st.actionLabel || "Try This Now")} &rarr;</button>` : ""}
        </div>`;
    }).join("");
  }

  bodyEl.innerHTML = html;
}

function runGuideAction(actionKey) {
  closeGuidesModal();
  switch (actionKey) {
    case "open_bookmarks":
      if (typeof openBookmarkModal === "function") openBookmarkModal();
      break;
    case "cut_l1":
      if (typeof setArchLevel === "function") setArchLevel("L1");
      if (typeof state !== "undefined" && state.layers && !state.layers.mepXray && typeof toggleMepXray === "function") toggleMepXray();
      break;
    case "toggle_mep":
      if (typeof toggleMepXray === "function") toggleMepXray();
      break;
    case "open_planner":
      if (typeof setLeftTab === "function" && state.leftTab !== "planner") setLeftTab("planner");
      if (typeof setPlannerSubTab === "function") setPlannerSubTab("scenarios");
      break;
    case "clone_garage":
      if (typeof setLeftTab === "function" && state.leftTab !== "planner") setLeftTab("planner");
      if (typeof selectScenarioById === "function") selectScenarioById("PRJ-2026-06", true);
      if (typeof setPlannerSubTab === "function") setPlannerSubTab("scenarios");
      break;
    case "open_build_kits":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById("PRJ-2026-06", true);
      }
      if (typeof openBuildStudio === "function") openBuildStudio();
      break;
    case "open_photos":
      if (typeof setLeftTab === "function" && state.leftTab !== "photos") setLeftTab("photos");
      break;
    case "open_gaps":
      if (typeof setLeftTab === "function" && state.leftTab !== "gaps") setLeftTab("gaps");
      break;
    case "open_tree_verify":
      if (typeof setLeftTab === "function" && state.leftTab !== "explorer") setLeftTab("explorer");
      if (typeof setTreeLens === "function") setTreeLens("verify");
      break;
    case "open_tree_systems":
      if (typeof setLeftTab === "function" && state.leftTab !== "explorer") setLeftTab("explorer");
      if (typeof setTreeLens === "function") setTreeLens("systems");
      break;
    case "open_qa":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById("PRJ-2026-06", false);
      }
      if (typeof openPreflightQaModal === "function") openPreflightQaModal();
      break;
    case "open_shop":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById("PRJ-2026-06", false);
      }
      if (typeof openShoppingListModal === "function") openShoppingListModal("active");
      break;
    case "open_checklist":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById("PRJ-2026-06", false);
      }
      if (typeof openInspectionChecklistModal === "function") openInspectionChecklistModal();
      break;
    case "open_costbook":
      if (typeof openCostBookModal === "function") openCostBookModal();
      break;
    case "open_roadmap":
      if (typeof openRoadmapModal === "function") openRoadmapModal();
      break;
    case "open_settings":
      if (typeof openDesktopSettingsModal === "function") openDesktopSettingsModal();
      break;
    case "open_portfolio":
      if (typeof openWbsPortfolioModal === "function") openWbsPortfolioModal();
      break;
    case "open_util_panels":
      if (typeof openUtilitiesModal === "function") openUtilitiesModal("panels");
      break;
    case "open_util_nec":
      if (typeof openUtilitiesModal === "function") openUtilitiesModal("nec");
      break;
    case "open_util_water":
      if (typeof openUtilitiesModal === "function") openUtilitiesModal("water");
      break;
    case "open_field_docs":
      if (typeof openFieldDocsModal === "function") openFieldDocsModal("gaps");
      break;
    case "open_field_notes":
      if (typeof openFieldDocsModal === "function") openFieldDocsModal("notes");
      break;
    case "open_field_binder":
      if (typeof openFieldDocsModal === "function") openFieldDocsModal("binder");
      break;
    case "open_eng_cad":
      if (typeof openEngCadModal === "function") openEngCadModal("cad");
      break;
    case "open_eng_calc":
      if (typeof openEngCadModal === "function") openEngCadModal("calc");
      break;
    case "open_eng_gantt":
      if (typeof openEngCadModal === "function") openEngCadModal("gantt");
      break;
    case "open_eng_bids":
      if (typeof openEngCadModal === "function") openEngCadModal("bids");
      break;
    case "start_tape":
      if (typeof state !== "undefined" && !state.measureMode && typeof toggleMeasure === "function") toggleMeasure();
      break;
    default:
      break;
  }
  if (typeof updateContextCoach === "function") updateContextCoach();
}

// ============================================================================
// Adaptive Live Viewport Context Coach
// ============================================================================
function getContextCoachMessage(ctx) {
  const c = ctx || {};
  if (c.measureMode) {
    const pts = Number(c.measurePtCount || 0);
    if (pts === 0) {
      return { badge: "TAPE", badgeColor: "#10b981", text: "Click Start Point anywhere on floor, wall, or ground", keys: ["Click Point A", "Esc Exit"] };
    }
    if (pts === 1) {
      return { badge: "TAPE", badgeColor: "#10b981", text: "Click End Point (or more corners) to measure distance & elevation delta", keys: ["Click Point B", "Esc Exit"] };
    }
    return {
      badge: "TAPE",
      badgeColor: "#10b981",
      text: c.unlockedScenario
        ? "Measurement ready — pick a type and click 'Build Along Tape' below, or add more points"
        : "Switch to a Scenario to convert this measurement into walls, pipes, or wires",
      keys: ["Continue Clicking", "Reset", "Esc Exit"]
    };
  }

  if (c.plannerOpen && !c.baselineLocked && c.activeTool && c.activeTool !== "select") {
    const tLabel = c.toolLabel || c.activeTool;
    if (c.toolMode === "demo") {
      return { badge: "DEMO", badgeColor: "#ef4444", text: "Click any existing As-Built wall, panel, or fixture to mark/unmark for demolition", keys: ["Click Item", "Esc Select"] };
    }
    if (c.toolMode === "point1") {
      return {
        badge: tLabel.toUpperCase(),
        badgeColor: "#f59e0b",
        text: c.magnetSnapActive ? "SNAP READY: Click once to anchor cleanly to corner vertex" : `Click once in 3D to place ${tLabel} at snapped workplane`,
        keys: ["Click Place", "Alt Free Move", "Esc Exit"]
      };
    }
    if (c.toolMode === "line2" || c.toolMode === "rect2" || c.toolMode === "lineOrRect") {
      const stepNum = Number(c.draftCount || 0) === 0 ? 1 : 2;
      const stepHint = stepNum === 1 ? "Step 1 of 2: Click Start Corner" : "Step 2 of 2: Click End Corner to complete";
      return {
        badge: tLabel.toUpperCase(),
        badgeColor: "#38bdf8",
        text: `${stepHint}${c.magnetSnapActive ? " (Magnetic Corner Snap active)" : ""}`,
        keys: ["Shift Ortho", "Alt No Snap", "Esc Cancel"]
      };
    }
    if (c.toolMode === "poly") {
      const cnt = Number(c.draftCount || 0);
      return {
        badge: tLabel.toUpperCase(),
        badgeColor: "#38bdf8",
        text: cnt < 2 ? `Click corner/waypoint #${cnt + 1} along run` : `${cnt} pts placed — click next corner or press Enter / Double-Click to finish`,
        keys: ["Enter Finish", "Dbl-Click", "Esc Cancel"]
      };
    }
  }

  if (!c.baselineLocked && c.selectedElementId) {
    return {
      badge: "EDIT ELEMENT",
      badgeColor: "#06b6d4",
      text: "Drag cyan V1/V2 dots to stretch · Drag body or Alt+Drag to move · Edit Z0/Z1 in right panel",
      keys: ["Drag V1/V2", "Alt+Drag Move", "Ctrl+Z Undo"]
    };
  }

  if (c.navMode === "walk") {
    return { badge: "WALK", badgeColor: "#2563eb", text: "First-person walk mode inside compound & buildings", keys: ["W A S D Move", "Drag Look", "Q/E Height", "Esc Orbit"] };
  }
  if (c.navMode === "plan") {
    return { badge: "2D PLAN", badgeColor: "#2563eb", text: "Orthographic survey plan projection", keys: ["Drag Pan", "Scroll Zoom", "Click Inspect", "Orbit Switch 3D"] };
  }
  return {
    badge: "ORBIT",
    badgeColor: "#2563eb",
    text: "Click any part to inspect · Open Projects (B) to model renovations",
    keys: ["Drag Orbit", "Shift+Drag Pan", "U X-Ray", "? Guides"]
  };
}

let _lastCoachSig = "";

function updateContextCoach() {
  const bar = document.getElementById("coach-bar");
  const badgeEl = document.getElementById("coach-badge");
  const textEl = document.getElementById("coach-text");
  const keysEl = document.getElementById("coach-keys");
  if (!bar || !badgeEl || !textEl || !keysEl) return;

  const collapsed = loadCoachCollapsedPref();
  bar.classList.toggle("collapsed", collapsed);
  const tgl = document.getElementById("btn-coach-toggle");
  if (tgl) tgl.textContent = collapsed ? "Show Coach" : "Hide";

  const ld = typeof document !== "undefined" ? document.getElementById("left-drawer") : null;
  const dw = (ld && ld.style.display === "flex") ? (ld.offsetWidth || 356) : 0;
  bar.style.left = dw > 0 ? `calc(50% + ${Math.round((dw + 16) * 0.5)}px)` : "50%";
  bar.style.maxWidth = dw > 0 ? `calc(100% - ${dw + 36}px)` : "calc(100% - 24px)";

  const st = typeof state !== "undefined" ? state : {};
  const scState = typeof SCEN_STATE !== "undefined" ? SCEN_STATE : {};
  const toolInfo = (scState.activeTool && typeof getBuildToolInfo === "function") ? getBuildToolInfo(scState.activeTool) : null;
  const baselineLocked = typeof isBaselineScenarioActive === "function" ? isBaselineScenarioActive() : true;

  const info = getContextCoachMessage({
    measureMode: Boolean(st.measureMode),
    measurePtCount: Array.isArray(st.measurePts) ? st.measurePts.length : 0,
    unlockedScenario: !baselineLocked,
    plannerOpen: st.leftTab === "planner" && scState.activeTab === "build",
    baselineLocked,
    activeTool: scState.activeTool || "select",
    toolLabel: toolInfo ? toolInfo.label : "",
    toolMode: toolInfo ? toolInfo.mode : "",
    draftCount: Array.isArray(scState.draftPts) ? scState.draftPts.length : 0,
    magnetSnapActive: Boolean(scState.magnetSnapActive),
    selectedElementId: scState.selectedElementId || null,
    navMode: st.navMode || "orbit"
  });

  const sig = `${info.badge}|${info.text}|${info.keys.join(",")}|${collapsed}`;
  if (sig === _lastCoachSig) return;
  _lastCoachSig = sig;

  badgeEl.textContent = info.badge;
  badgeEl.style.background = info.badgeColor;
  textEl.textContent = info.text;
  keysEl.innerHTML = info.keys.map(k => `<span class="coach-kbd">${escGuide(k)}</span>`).join("");
}

function loadCoachCollapsedPref() {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(COACH_COLLAPSED_STORAGE_KEY) === "1";
    }
  } catch (e) {}
  return false;
}

function toggleContextCoachCollapse() {
  const next = !loadCoachCollapsedPref();
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(COACH_COLLAPSED_STORAGE_KEY, next ? "1" : "0");
    }
  } catch (e) {}
  _lastCoachSig = "";
  updateContextCoach();
}

if (typeof setTimeout !== "undefined") {
  setTimeout(() => {
    if (typeof updateContextCoach === "function") updateContextCoach();
  }, 150);
}

if (typeof setInterval !== "undefined") {
  setInterval(() => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    updateContextCoach();
  }, 600);
}

if (typeof window !== "undefined") {
  window.__twinGuidesApi = {
    STUDIO_GUIDES,
    getContextCoachMessage,
    openGuidesModal,
    closeGuidesModal,
    selectGuideTopic,
    toggleGuideStepDone,
    runGuideAction,
    updateContextCoach,
    toggleContextCoachCollapse
  };
}
