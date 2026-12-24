// ============================================================================
// PART 4: INTERACTIVE STUDIO GUIDES & LIVE CONTEXT COACH
//   - 7 task-oriented workflows with real 1-click "Try This Now" live actions
//   - Adaptive viewport Context Coach bar showing current tool steps & hotkeys
// ============================================================================

const GUIDE_PROGRESS_STORAGE_KEY = "parcelcraft_guide_progress_v1";
const COACH_COLLAPSED_STORAGE_KEY = "parcelcraft_coach_collapsed_v1";

function _firstUnlockedScenarioId() {
  if (typeof SCEN_STATE !== "undefined" && Array.isArray(SCEN_STATE.scenarios)) {
    const unlocked = SCEN_STATE.scenarios.find((s) => s && !s.locked);
    if (unlocked) return unlocked.id;
  }
  return "SCN-GARAGE";
}

const STUDIO_GUIDES = [
  {
    id: "tour",
    icon: "🧭",
    short: "Start Here: Tour",
    title: "Start Here: 5-Step ParcelCraft Tour",
    subtitle: "Learn how to set up your property, look inside walls, plan projects safely, and export contractor shopping lists and plans.",
    steps: [
      {
        id: "tour_1",
        title: "Move Around Your Property & Saved Views",
        detail: "Drag in 3D View to rotate around your yard. Hold Shift+Drag to pan, scroll to zoom, and use the bottom Dock (Exterior / Inside / Underground) or Panels -> Views to jump cleanly between angles.",
        tip: "Click any building, room, switch, or pipe directly in 3D to see details on the right.",
        actionLabel: "Open Saved Views ★",
        actionKey: "open_bookmarks"
      },
      {
        id: "tour_2",
        title: "See Inside Walls, Attic & Underground",
        detail: "Click Inside or Underground on the bottom 3D dock (or press U for See-Through Walls) to view interior rooms, wires, outlets, pipes, and buried utilities. Drag Pull Layers Apart (X) in Panels -> Layers to separate walls and roof.",
        tip: "Double-click any internal wire, switch, or pipe while inspecting to zoom right to it.",
        actionLabel: "See Inside Rooms Now",
        actionKey: "cut_l1"
      },
      {
        id: "tour_3",
        title: "Protect Existing Buildings — Plan Safely in Projects",
        detail: "Your existing property baseline stays read-only so real measurements are never overwritten. Open Panels -> Renovate or Projects on the left sidebar to copy or start a project plan for additions, outlets, plumbing, or walls.",
        tip: "Switch View Mode to Compare Differences in Panels -> Renovate to highlight new and removed items.",
        actionLabel: "Open Renovation Panel",
        actionKey: "open_planner"
      },
      {
        id: "tour_4",
        title: "Manage Property Photos, Manuals & Checklist",
        detail: "Open Panels -> Photos (H) to browse property photos and pin them to 3D angles, or click Library on the left sidebar to verify remaining property details and add room notes.",
        tip: "In Photo Preview, click 'Overlay on 3D' to compare a real photo directly against the 3D view.",
        actionLabel: "Open Photos Panel",
        actionKey: "open_photos"
      },
      {
        id: "tour_5",
        title: "Export Shopping Lists, Checklists & Backups",
        detail: "Every project plan builds a Hardware Store Shopping List with waste allowance, a permit inspection checklist, and printable drawings — all saved locally to your property folder.",
        tip: "Open Settings on the bottom-left sidebar anytime to create an instant property backup.",
        actionLabel: "Open Shopping List",
        actionKey: "open_shop"
      }
    ]
  },
  {
    id: "doc_room",
    icon: "📸",
    short: "Document a Room",
    title: "How to Document a Room or Outbuilding",
    subtitle: "Check off missing details, link property photos to 3D rooms, and verify measurements cleanly.",
    steps: [
      {
        id: "doc_1",
        title: "Focus on the Room in 3D",
        detail: "Use the top Jump selector or click Inside on the bottom dock to slice roofs away and inspect rooms inside any building.",
        tip: "Click any wall, switch, or pipe inside a room to see whether it is Confirmed or Estimated on the right.",
        actionLabel: "Open Property Library",
        actionKey: "open_gaps"
      },
      {
        id: "doc_2",
        title: "Check Evidence Levels in Panels -> Items",
        detail: "Click Panels -> Items -> Photos/Verify to see which rooms still need real measurements or photos.",
        tip: "Use Search (/) anytime to jump straight to any room, breaker panel, or project.",
        actionLabel: "Open Photo Coverage Lens",
        actionKey: "open_tree_verify"
      },
      {
        id: "doc_3",
        title: "Filter Property Photos & Pin 3D Angles",
        detail: "Press H for Photos, enable 'Match Active' to show photos for the selected building or room, click any photo, and click 'Pin to 3D View' to place a clickable camera pin.",
        tip: "Any photos added to your property folder appear automatically on rescan.",
        actionLabel: "Open Photos Panel (Match Active)",
        actionKey: "open_photos"
      }
    ]
  },
  {
    id: "xray_explode",
    icon: "⚡",
    short: "See Inside Walls",
    title: "See Inside Walls, Framing & Utilities",
    subtitle: "Inspect hidden wires, plumbing lines, vents, and construction layers without changing your saved property.",
    steps: [
      {
        id: "xray_1",
        title: "See Through Walls & Roofs (U)",
        detail: "Press U (or switch to Pro Mode and click See-Through Walls) to make siding, drywall, and roofing semi-transparent while keeping studs, breaker panels, switches, pipes, and vents solid and clickable.",
        tip: "While planning electrical, plumbing, or HVAC additions, Wall See-Through turns on automatically.",
        actionLabel: "Toggle Wall See-Through Now",
        actionKey: "toggle_mep"
      },
      {
        id: "xray_2",
        title: "Pull Layers Apart (X) & Browse Utilities",
        detail: "Press X (or drag Pull Layers Apart in Panels -> Layers) to separate roofs, siding, trusses, and framing. Switch Panels -> Items -> Systems to follow wiring and water lines end to end.",
        tip: "Use Checks in Panels -> Items to catch switches or wires passing through doorways or windows.",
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
        detail: "Open Projects (B), choose a starter scenario like 'Garage Finish & EV Drop' (or click Clone / + New Scenario) so As-Built remains untouched. Use Undo (Ctrl+Z) / Redo (Ctrl+Y) freely.",
        tip: "Use Phase tags (P1 / P2 / P3) to sequence demolition, rough-in, and finish trim within one scenario.",
        actionLabel: "Open Starter Scenario",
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
        detail: "Run 'Code QA' to catch opening clashes, NEC panel heights, and frost depth issues; open 'Permit Checklist' for local inspector sign-offs; and open 'Order List' to group SKUs by hardware store aisle with waste allowance.",
        tip: "Use 'Plans' in Projects to generate a printable contractor drawing package with 3D view, Ortho Plan, Elevation & BOM.",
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
    title: "Local Price Book, Roadmap & SQLite Snapshots",
    subtitle: "Calibrate pricing to local supplier quotes, track multi-project budgets with contingency, and snapshot your property database.",
    steps: [
      {
        id: "bgt_1",
        title: "Customize Material Rates & Labor Rate",
        detail: "Open Projects -> Price Book to override default unit costs ($/LF, $/SF, $/ea) for any stud, wire spool, PEX coil, concrete mix, or fixture, and optionally enter your $/hr DIY or contractor labor valuation.",
        tip: "Saving Price Book recalculates every Scenario card, Compare table, Order List, and Roadmap immediately inside SQLite.",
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
        title: "Create Instant Property DB Backups",
        detail: "Open Settings on the bottom-left rail and click 'Backup Property DB Snapshot' to write an atomic SQLite snapshot into your workspace Backups/ folder.",
        tip: "Backups folders are automatically excluded from Photo Vault and Docs Vault indexes so your libraries stay clutter-free.",
        actionLabel: "Open Desktop Settings",
        actionKey: "open_settings"
      }
    ]
  },
  {
    id: "portfolio",
    icon: "📊",
    short: "Projects & Budget",
    title: "Manage Home Projects, Budgets & Savings",
    subtitle: "Track project readiness, compare contractor vs DIY options, simulate monthly savings timelines, and launch any project in 3D.",
    steps: [
      {
        id: "port_1",
        title: "Track Readiness & Step Order",
        detail: "Open Projects on the left sidebar to see all planned improvements. Each project updates Ready vs Waiting automatically — marking an earlier step Done unlocks the projects after it.",
        tip: "Click any Waiting On or Enables Next button inside a card to jump right to the linked project.",
        actionLabel: "Open Projects Workspace",
        actionKey: "open_portfolio"
      },
      {
        id: "port_2",
        title: "Compare Options & Monthly Savings Timeline",
        detail: "Pick DIY vs Contractor options on any card, enter Paid $ amounts, and drag the monthly budget slider in Budget & Timeline to recalculate time to save and improvement vs repair totals.",
        tip: "All choices, statuses, receipts, and budget settings save automatically in your property database.",
        actionLabel: "Open Projects Workspace",
        actionKey: "open_portfolio"
      },
      {
        id: "port_3",
        title: "Open Any Project Directly in 3D",
        detail: "Click 'Show in 3D' to zoom straight to that building or room, or click 'Plan in 3D' to open its renovation plan in the 3D builder.",
        tip: "Export projects to CSV or print a Summary anytime from the Projects header.",
        actionLabel: "Open Projects Workspace",
        actionKey: "open_portfolio"
      }
    ]
  },
  {
    id: "utilities",
    icon: "⚡",
    short: "Utilities & Water",
    title: "Check Breaker Panels, Power Capacity & Water Lines",
    subtitle: "View breaker boards, test main panel room for EVs or shop tools, and track outdoor water line winterizing.",
    steps: [
      {
        id: "util_1",
        title: "Browse Breaker Panels & Circuits",
        detail: "Open Utilities on the left sidebar to view every main and sub-panel side by side, log traced breakers, or print a panel directory card for the breaker box door.",
        tip: "Click 'Show in 3D' on any panel to highlight that building and open its utilities list.",
        actionLabel: "Open Breaker Panels",
        actionKey: "open_util_panels"
      },
      {
        id: "util_2",
        title: "Check Home Power Capacity",
        detail: "Open Power Capacity to compare 100A vs 200A main service with optional 50A EV chargers or shop tools, including any loads added in your active 3D project plan.",
        tip: "Keep estimated utilization under 85% before adding large continuous loads.",
        actionLabel: "Check Power Capacity",
        actionKey: "open_util_nec"
      },
      {
        id: "util_3",
        title: "Track Winter Water Shutoffs & Freeze Risk",
        detail: "Open Water & Winterizing to filter seasonal lines, mark drains/blowouts with dates, and click 'Show Pipe in 3D' to see buried lines underground.",
        tip: "Always drain or blow out shallow outdoor lines before the first hard freeze.",
        actionLabel: "Open Water & Winterizing",
        actionKey: "open_util_water"
      }
    ]
  },
  {
    id: "field_docs",
    icon: "📋",
    short: "Property Library",
    title: "Property Checklist, Notes & Printable Report",
    subtitle: "Check off missing property details, copy phone photo prompts, log notes, and export a printable property binder.",
    steps: [
      {
        id: "fdoc_1",
        title: "Check Off Missing Building & Room Details",
        detail: "Open Library on the left sidebar to see your completion progress, add measurements to any item, and mark items Verified as you confirm them.",
        tip: "All updates save automatically to your property folder.",
        actionLabel: "Open Property Library",
        actionKey: "open_field_docs"
      },
      {
        id: "fdoc_2",
        title: "Save Notes & Copy Phone Walkthrough Prompts",
        detail: "Switch to Notes & Photo List to record measurements with a 3D camera angle, or copy the phone walkthrough prompt while taking photos on-site.",
        tip: "Clicking 'Show in 3D' on a saved note jumps right back to that room or saved angle.",
        actionLabel: "Open Notes & Photo List",
        actionKey: "open_field_notes"
      },
      {
        id: "fdoc_3",
        title: "Print Your Property Summary Binder",
        detail: "Switch to Printable Report to open a formatted HTML property binder covering buildings, equipment, utilities, projects, maintenance, and notes.",
        tip: "Great for contractors, insurance renewals, or selling your home.",
        actionLabel: "Open Printable Report",
        actionKey: "open_field_binder"
      }
    ]
  },
  {
    id: "eng_cad",
    icon: "📐",
    short: "CAD, Calc & Bids",
    title: "2D CAD DXF/SVG, Engineering Calculators, Gantt & Quotes",
    subtitle: "Export true-scale CAD DXF/SVG plans, size rafters for local snow loads & frost footings, view Gantt schedules, and compare vendor quotes.",
    steps: [
      {
        id: "eng_1",
        title: "Export 2D DXF & Vector SVG Architectural Plans",
        detail: "Switch to Pro Mode and open Panels -> CAD/Eng to preview your active plan in 2D with dimensions and export layered .DXF or .SVG.",
        tip: "Select any project plan before opening CAD/Eng to generate trade-layered drawings immediately.",
        actionLabel: "Open 2D CAD Exporter",
        actionKey: "open_eng_cad"
      },
      {
        id: "eng_2",
        title: "Check Local Snow Load, Frost Concrete & Well/LP Sizing",
        detail: "Switch to Calculators to validate rafter spans for your local snow load, estimate concrete with frost footing depth, and check propane/well sizing.",
        tip: "Update local snow load & frost depth anytime inside Properties -> Profile & Climate.",
        actionLabel: "Open Engineering Calculators",
        actionKey: "open_eng_calc"
      },
      {
        id: "eng_3",
        title: "Review Schedule & Compare Contractor Quotes",
        detail: "Use Gantt Schedule to sequence projects by prerequisites and warm-ground seasons, then record bids in Contractor Bids against project estimates.",
        tip: "All contractor bids save automatically in your property database.",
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
          ["/ or Ctrl+K", "Global Search (Pages, Buildings, Parts, Plans & Actions)"],
          ["Alt+1 to Alt+6 / Alt+,", "Switch workspaces (Home, 3D, Properties, Projects, Utilities, Library) / Settings"],
          ["[ / ]", "Toggle Left Buildings & Items Tree / Right Inspector Drawer"],
          ["U / X / P", "Wall X-Ray / Exploded Building / Photoreal Sun Lens"],
          ["H / J / B", "Photo Vault / Docs & Manuals Vault / Build Studio"],
          ["L / R / O", "Floor Level Pole / Cycle Cuts / Cycle Map Layers"],
          ["M / C / N / I / F", "Measure Tape / Save 3D Snapshot / North-Up / Isolate / Frame"]
        ]
      },
      {
        title: "Build Mode & Direct 3D Editing",
        rows: [
          ["Drag Cyan V1/V2 Handles", "Stretch wall, beam, slab corner, or pipe/wire endpoint live"],
          ["Drag Proposed / Alt+Drag", "Relocate proposed element on snapped workplane"],
          ["Hold Alt (while drawing)", "Temporarily bypass 1.5' magnetic corner snap"],
          ["Enter / Double-Click", "Finish multi-point polyline pipe, wire, duct, or trench run"],
          ["Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y", "Undo / Redo on any screen (Home, Properties, Projects, Utilities, Library, or 3D)"],
          ["Esc", "Cancel active draw / Step back from sub-form / Close active view"]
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
  if (typeof setActiveWorkspace === "function") {
    setActiveWorkspace("help", { silent: true });
  } else {
    modal.style.display = "flex";
  }
  renderGuidesModal();
}

function closeGuidesModal() {
  if (typeof goBackWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "help") {
    goBackWorkspace("3d");
    return;
  }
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
        <span style="font-size:17px; flex-shrink:0;">${g.icon}</span>
        <span style="min-width:0; flex:1; text-align:left;">
          <div style="font-weight:600; font-size:0.933rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escGuide(g.short)}</div>
          <div style="font-size:0.8rem; opacity:0.8;">${escGuide(subMeta)}</div>
        </span>
      </button>`;
  }).join("");

  const active = STUDIO_GUIDES.find(g => g.id === _activeGuideId) || STUDIO_GUIDES[0];
  if (typeof setWorkspaceBreadcrumb === "function" && active) {
    setWorkspaceBreadcrumb([
      { label: "Help", onClick: () => selectGuideTopic("tour") },
      { label: active.short || active.title }
    ]);
  }
  let html = `
    <div style="margin-bottom:8px; padding-bottom:12px; border-bottom:1px solid var(--border-subtle, var(--border));">
      <div style="font-size:1.35rem; font-weight:700; display:flex; align-items:center; gap:9px; letter-spacing:-0.01em;">
        <span>${active.icon}</span>
        <span>${escGuide(active.title)}</span>
      </div>
      <div style="font-size:0.95rem; color:var(--muted-foreground); margin-top:4px; line-height:1.5;">${escGuide(active.subtitle)}</div>
    </div>`;

  if (active.isShortcuts && Array.isArray(active.groups)) {
    html += active.groups.map(grp => `
      <div class="guide-step-card">
        <div style="font-weight:700; color:var(--accent-sky); margin-bottom:8px; font-size:1rem;">${escGuide(grp.title)}</div>
        <div class="kbd-grid">
          ${grp.rows.map(([keys, desc]) => `
            <div class="kbd-row">
              <span class="kbd-chip">${escGuide(keys)}</span>
              <span style="color:var(--foreground); font-size:0.933rem;">${escGuide(desc)}</span>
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
      if (typeof selectScenarioById === "function") selectScenarioById(_firstUnlockedScenarioId(), true);
      if (typeof setPlannerSubTab === "function") setPlannerSubTab("scenarios");
      break;
    case "open_build_kits":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById(_firstUnlockedScenarioId(), true);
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
        selectScenarioById(_firstUnlockedScenarioId(), false);
      }
      if (typeof openPreflightQaModal === "function") openPreflightQaModal();
      break;
    case "open_shop":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById(_firstUnlockedScenarioId(), false);
      }
      if (typeof openShoppingListModal === "function") openShoppingListModal("active");
      break;
    case "open_checklist":
      if (typeof isBaselineScenarioActive === "function" && isBaselineScenarioActive() && typeof selectScenarioById === "function") {
        selectScenarioById(_firstUnlockedScenarioId(), false);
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

// =========================================================================
// Interactive On-Screen Spotlight Walkthrough Tour (v4.8.0)
// =========================================================================
const SPOTLIGHT_TOUR_STEPS = [
  {
    targetId: "brand-property-btn",
    workspace: "3d",
    title: "Your Active Property",
    body: "Click here anytime to switch between properties, create a new property folder, or adjust your buildings and lot details."
  },
  {
    targetId: "tab-btn-dashboard",
    workspace: "3d",
    title: "Home Overview & Schedule",
    body: "See your upcoming maintenance tasks, seasonal reminders, setup progress, and total estimated project budget at a glance."
  },
  {
    targetId: "ws-btn-3d",
    workspace: "3d",
    title: "Interactive 3D View",
    body: "Orbit around your property, walk at eye level, turn on X-Ray to see inside walls, and plan renovations right on your buildings."
  },
  {
    targetId: "btn-3d-panels",
    workspace: "3d",
    title: "3D Tools & Renovation Planner",
    body: "Open the left drawer to browse every item and room, draw framing/electrical/plumbing plans, toggle layers, or view photos and files."
  },
  {
    targetId: "tab-btn-portfolio",
    workspace: "3d",
    title: "Projects, Budget & Shopping",
    body: "Track improvement projects, receipts, shopping lists, material prices, schedules, and 2D floor-plan exports all in one place."
  },
  {
    targetId: "tab-btn-utilities",
    workspace: "3d",
    title: "Systems, Panels & Equipment",
    body: "Document breaker panels, power capacity, water shutoffs, winterizing steps, utility bills, water tests, and major equipment."
  }
];

let _spotlightIdx = -1;

function getSpotlightState() {
  return {
    active: _spotlightIdx >= 0 && _spotlightIdx < SPOTLIGHT_TOUR_STEPS.length,
    index: _spotlightIdx,
    total: SPOTLIGHT_TOUR_STEPS.length,
    step: (_spotlightIdx >= 0 && _spotlightIdx < SPOTLIGHT_TOUR_STEPS.length) ? SPOTLIGHT_TOUR_STEPS[_spotlightIdx] : null
  };
}

function renderSpotlightStep() {
  if (typeof document === "undefined") return;
  const ring = document.getElementById("pc-spotlight-ring");
  const card = document.getElementById("pc-spotlight-card");
  if (!ring || !card) return;
  if (_spotlightIdx < 0 || _spotlightIdx >= SPOTLIGHT_TOUR_STEPS.length) {
    ring.style.display = "none";
    card.style.display = "none";
    return;
  }
  const st = SPOTLIGHT_TOUR_STEPS[_spotlightIdx];
  if (st.workspace && typeof setActiveWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() !== st.workspace) {
    setActiveWorkspace(st.workspace);
  }
  const stepEl = document.getElementById("pc-spot-step");
  const titleEl = document.getElementById("pc-spot-title");
  const bodyEl = document.getElementById("pc-spot-body");
  const prevBtn = document.getElementById("pc-spot-prev");
  const nextBtn = document.getElementById("pc-spot-next");
  if (stepEl) stepEl.textContent = `Step ${_spotlightIdx + 1} of ${SPOTLIGHT_TOUR_STEPS.length}`;
  if (titleEl) titleEl.textContent = st.title;
  if (bodyEl) bodyEl.textContent = st.body;
  if (prevBtn) prevBtn.disabled = _spotlightIdx === 0;
  if (nextBtn) nextBtn.textContent = _spotlightIdx === SPOTLIGHT_TOUR_STEPS.length - 1 ? "Finish Tour" : "Next →";

  const target = document.getElementById(st.targetId);
  const vw = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
  const vh = typeof window !== "undefined" ? (window.innerHeight || 720) : 720;
  if (target && typeof target.getBoundingClientRect === "function") {
    const r = target.getBoundingClientRect();
    const pad = 5;
    ring.style.left = Math.max(0, r.left - pad) + "px";
    ring.style.top = Math.max(0, r.top - pad) + "px";
    ring.style.width = Math.max(24, r.width + pad * 2) + "px";
    ring.style.height = Math.max(24, r.height + pad * 2) + "px";
    ring.style.display = "block";
    let cx = r.right + 14;
    let cy = r.top;
    if (cx + 330 > vw) cx = Math.max(12, r.left);
    if (r.top < 60) {
      cx = Math.max(12, Math.min(vw - 332, r.left));
      cy = r.bottom + 14;
    }
    cy = Math.max(12, Math.min(vh - 190, cy));
    card.style.left = cx + "px";
    card.style.top = cy + "px";
  } else {
    ring.style.display = "none";
    card.style.left = Math.max(12, (vw - 320) * 0.5) + "px";
    card.style.top = "120px";
  }
  card.style.display = "block";
  if (typeof announceStatus === "function") {
    announceStatus(`Tour step ${_spotlightIdx + 1} of ${SPOTLIGHT_TOUR_STEPS.length}: ${st.title}`);
  }
}

function startSpotlightTour(stepIdx = 0) {
  if (typeof closeGuidesModal === "function") closeGuidesModal();
  const n = Number(stepIdx);
  _spotlightIdx = Number.isFinite(n) && n >= 0 && n < SPOTLIGHT_TOUR_STEPS.length ? n : 0;
  renderSpotlightStep();
  return getSpotlightState();
}

function stepSpotlightTour(delta) {
  if (_spotlightIdx < 0) return getSpotlightState();
  const next = _spotlightIdx + (Number(delta) || 0);
  if (next < 0) {
    _spotlightIdx = 0;
    renderSpotlightStep();
  } else if (next >= SPOTLIGHT_TOUR_STEPS.length) {
    closeSpotlightTour();
  } else {
    _spotlightIdx = next;
    renderSpotlightStep();
  }
  return getSpotlightState();
}

function closeSpotlightTour() {
  _spotlightIdx = -1;
  renderSpotlightStep();
  return getSpotlightState();
}

if (typeof window !== "undefined") {
  window.SPOTLIGHT_TOUR_STEPS = SPOTLIGHT_TOUR_STEPS;
  window.startSpotlightTour = startSpotlightTour;
  window.stepSpotlightTour = stepSpotlightTour;
  window.closeSpotlightTour = closeSpotlightTour;
  window.getSpotlightState = getSpotlightState;
  window.__pcGuidesApi = {
    STUDIO_GUIDES,
    SPOTLIGHT_TOUR_STEPS,
    getContextCoachMessage,
    openGuidesModal,
    closeGuidesModal,
    selectGuideTopic,
    toggleGuideStepDone,
    runGuideAction,
    updateContextCoach,
    toggleContextCoachCollapse,
    startSpotlightTour,
    stepSpotlightTour,
    closeSpotlightTour,
    getSpotlightState
  };
}
