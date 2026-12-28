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
    icon: "",
    short: "Getting started",
    title: "Getting started with ParcelCraft",
    subtitle: "Learn how to set up your property, look inside walls, plan projects safely, and export shopping lists and drawings.",
    steps: [
      {
        id: "tour_1",
        title: "Move around your property and saved views",
        detail: "Drag in 3D View to rotate around your land. Hold Shift+Drag to pan, scroll to zoom, and use the bottom dock (Exterior, Inside, Underground) or 3D View › Views to jump between camera angles.",
        tip: "Click any building, room, switch, or pipe directly in 3D to inspect details on the right.",
        actionLabel: "Open saved views",
        actionKey: "open_bookmarks"
      },
      {
        id: "tour_2",
        title: "See inside walls, attics, and underground",
        detail: "Click Inside or Underground on the bottom 3D dock (or press U) to view interior rooms, wiring, outlets, pipes, and buried lines. Drag Pull layers apart (X) in 3D View › Layers to separate roofs and walls.",
        tip: "Double-click any wire, switch, or pipe while inspecting to focus the camera on it.",
        actionLabel: "See inside rooms",
        actionKey: "cut_l1"
      },
      {
        id: "tour_3",
        title: "Plan changes without touching existing buildings",
        detail: "Your existing property baseline stays read-only so real measurements are never overwritten. Open 3D View › Build (B) or Projects on the left sidebar to start a design option for additions, outlets, plumbing, or walls.",
        tip: "Switch View mode to Changes in 3D View › Build to highlight added and removed items.",
        actionLabel: "Open 3D Build",
        actionKey: "open_planner"
      },
      {
        id: "tour_4",
        title: "Organize photos, documents, and checklist items",
        detail: "Open Library on the left sidebar to browse your full photo gallery, timeline, before/after comparison, manuals, and verification checklist — or press H in 3D View › Pins to inspect 3D-pinned photos.",
        tip: "In 3D View › Pins, use the Overlay slider to compare a real photo directly over the 3D model.",
        actionLabel: "Open photo pins",
        actionKey: "open_photos"
      },
      {
        id: "tour_5",
        title: "Export shopping lists, checklists, and backups",
        detail: "Every 3D design option generates a shopping list with waste allowance, a permit checklist, and printable 2D drawings — all stored locally in your property folder.",
        tip: "Open Settings on the bottom-left sidebar anytime to save an instant backup.",
        actionLabel: "Open shopping list",
        actionKey: "open_shop"
      }
    ]
  },
  {
    id: "doc_room",
    icon: "",
    short: "Document a room",
    title: "Document a room or outbuilding",
    subtitle: "Confirm measurements in Library › Checklist, link property photos to 3D rooms, and record field notes cleanly.",
    steps: [
      {
        id: "doc_1",
        title: "Confirm room details in Library › Checklist",
        detail: "Use the top Jump menu or click Inside on the bottom 3D dock to slice roofs away, then record confirmed measurements in Library › Checklist.",
        tip: "Click any wall, switch, or pipe inside a room to see its recorded dimensions on the right.",
        actionLabel: "Open checklist",
        actionKey: "open_gaps"
      },
      {
        id: "doc_2",
        title: "Check verification coverage in 3D View › Items",
        detail: "Open 3D View › Items › Verify to see which rooms and systems still need confirmed measurements or photos.",
        tip: "Use Search (/) anytime to jump straight to any room, breaker panel, or project.",
        actionLabel: "Open verification tree",
        actionKey: "open_tree_verify"
      },
      {
        id: "doc_3",
        title: "Pin property photos to 3D angles",
        detail: "Open Library › Photos to plot GPS-tagged photos onto 3D land, or press H in 3D View › Pins to pin a photo directly to your current camera angle.",
        tip: "Photos added to your property folder appear automatically when rescanned.",
        actionLabel: "Open photo pins",
        actionKey: "open_photos"
      }
    ]
  },
  {
    id: "xray_explode",
    icon: "",
    short: "See inside walls",
    title: "See inside walls, framing, and utilities",
    subtitle: "Inspect hidden wiring, plumbing lines, vents, and framing layers without altering your saved property.",
    steps: [
      {
        id: "xray_1",
        title: "See through walls and roofs (U)",
        detail: "Press U (or click X-Ray in the top bar) to make siding, drywall, and roofing semi-transparent while keeping studs, breaker panels, outlets, pipes, and vents solid and clickable.",
        tip: "While placing electrical, plumbing, or HVAC items, wall see-through turns on automatically.",
        actionLabel: "Toggle wall see-through",
        actionKey: "toggle_mep"
      },
      {
        id: "xray_2",
        title: "Pull layers apart (X) and trace systems",
        detail: "Press X (or use 3D View › Layers) to separate roofs, siding, trusses, and framing. Switch 3D View › Items › Systems to trace wiring and water runs end to end.",
        tip: "Use Clashes in 3D View › Items to spot outlets or lines passing through doorways or windows.",
        actionLabel: "Open systems tree",
        actionKey: "open_tree_systems"
      }
    ]
  },
  {
    id: "plan_project",
    icon: "",
    short: "Plan a project",
    title: "Plan and price a renovation",
    subtitle: "Start an editable 3D design option, place rooms or utility runs, run safety checks, and build material orders.",
    steps: [
      {
        id: "plan_1",
        title: "Select or copy an editable 3D design option",
        detail: "Open 3D View › Build (B) and choose an editable option (or create a new one) so your Existing property baseline remains untouched. Undo (Ctrl+Z) and Redo (Ctrl+Y) work on every change.",
        tip: "Click Plan in 3D on any work package in Projects to bind a 3D design option directly to that project.",
        actionLabel: "Open starter option",
        actionKey: "clone_garage"
      },
      {
        id: "plan_2",
        title: "Place starter kits or draw runs in 3D",
        detail: "Choose a trade (Framing, Electrical, Plumbing, HVAC, Envelope, or Site) and drop a quick assembly kit or draw walls, slabs, pipes, and circuits point by point.",
        tip: "Corners snap automatically within 1.5 ft; hold Alt while drawing to move freely.",
        actionLabel: "Open build tools",
        actionKey: "open_build_kits"
      },
      {
        id: "plan_3",
        title: "Adjust dimensions and run safety checks",
        detail: "Drag corner handles or use step-nudge buttons in the right inspector to fine-tune walls, pipes, or wires with live material updates.",
        tip: "Open Projects › Designs › Checks anytime to catch doorway clearances, panel heights, and frost depth issues.",
        actionLabel: "Open safety checks",
        actionKey: "open_qa"
      },
      {
        id: "plan_4",
        title: "Review permit checklist and shopping lists",
        detail: "Open Projects › Designs › Checks (Permit checklist) to track sign-offs from site prep through final walkthrough, and open Projects › Shopping to group materials by store department.",
        tip: "Export CSV shopping lists or printable summaries directly to your property folder.",
        actionLabel: "Open permit checklist",
        actionKey: "open_checklist"
      }
    ]
  },
  {
    id: "tape_build",
    icon: "",
    short: "Measure and build",
    title: "Measure distances and build along the tape",
    subtitle: "Measure spans or clearances in 3D, then convert your measured path directly into walls, conduit, piping, or fencing.",
    steps: [
      {
        id: "tape_1",
        title: "Start the tape measure (M) and click points",
        detail: "Press M (or choose Tape in Pro Tools), click a start point on any floor, wall, or ground surface, then click one or more end points to read exact feet and inches.",
        tip: "Hold Shift while measuring to lock along straight horizontal or vertical axes.",
        actionLabel: "Start tape measure",
        actionKey: "start_tape"
      },
      {
        id: "tape_2",
        title: "Convert measurements into 3D runs",
        detail: "When an editable design option is active and two or more tape points are placed, select a wall, wire, pipe, duct, fence, or trench type in the measurement bar and click Build along tape.",
        tip: "Use Ctrl+Z to undo or nudge controls in the right inspector afterward to fine-tune the run.",
        actionLabel: "Open 3D Build",
        actionKey: "open_planner"
      }
    ]
  },
  {
    id: "budget_backup",
    icon: "",
    short: "Prices and backups",
    title: "Price book, design roadmap, and backups",
    subtitle: "Match unit prices to local quotes, combine multiple 3D options into one roadmap, and save local backups.",
    steps: [
      {
        id: "bgt_1",
        title: "Customize material and labor rates",
        detail: "Open Projects › Shopping › Price book to override unit costs for lumber, wire, pipe, concrete, or fixtures, and set your hourly labor rate.",
        tip: "Saving the price book updates every option estimate, comparison, shopping list, and roadmap immediately.",
        actionLabel: "Open price book",
        actionKey: "open_costbook"
      },
      {
        id: "bgt_2",
        title: "Roll up 3D options in Designs › Roadmap",
        detail: "Open Projects › Designs › Roadmap to choose which 3D options are in scope, review totals by stage, and spot overlapping demolition items.",
        tip: "Switch Shopping list scope to Selected roadmap plans to combine materials across all checked options.",
        actionLabel: "Open design roadmap",
        actionKey: "open_roadmap"
      },
      {
        id: "bgt_3",
        title: "Save instant property backups",
        detail: "Open Settings › Backups on the bottom-left sidebar and click Back up now to create a verified snapshot in your property Backups folder.",
        tip: "You can preview record differences against your live property before restoring any backup.",
        actionLabel: "Open settings",
        actionKey: "open_settings"
      }
    ]
  },
  {
    id: "portfolio",
    icon: "",
    short: "Projects and budget",
    title: "Manage projects, budgets, and receipts",
    subtitle: "Track project readiness, compare DIY and contractor options, plan monthly savings, and open any project in 3D.",
    steps: [
      {
        id: "port_1",
        title: "Track project readiness and prerequisites",
        detail: "Open Projects on the left sidebar to review all planned improvements, or group inline by Stage, Building, or Trade. Marking an earlier project Done automatically unlocks dependent work.",
        tip: "Filter by Ready to focus on work that has no remaining prerequisites.",
        actionLabel: "Open projects",
        actionKey: "open_portfolio"
      },
      {
        id: "port_2",
        title: "Plan monthly budgets and track receipts",
        detail: "Open Projects › Budget to enter your monthly savings target, inspect funding by stage, and log actual receipts separated into tax-basis improvements vs. routine repairs.",
        tip: "All statuses, receipts, and budget settings save automatically to your property folder.",
        actionLabel: "Open project budget",
        actionKey: "open_budget"
      },
      {
        id: "port_3",
        title: "Jump from any project straight into 3D",
        detail: "Click Show in 3D on any project row to focus on that building or room, or click Plan in 3D to activate or create its linked 3D design option in 3D View › Build.",
        tip: "Use Actions ▾ in Projects or switch to Projects › Bids to print clean contractor bid packets.",
        actionLabel: "Open projects",
        actionKey: "open_portfolio"
      }
    ]
  },
  {
    id: "utilities",
    icon: "",
    short: "Utilities and water",
    title: "Electrical panels, capacity, water, and calculators",
    subtitle: "Document physical breaker busbars, check NEC service capacity, track seasonal water shutoffs, and run site calculators.",
    steps: [
      {
        id: "util_1",
        title: "Document breaker panels and circuits",
        detail: "Open Utilities › Electrical to view odd and even breaker slots side by side, update circuit labels, or print a framed door directory card.",
        tip: "Hazardous legacy panels include a 1-click button to plan a panel upgrade in Projects.",
        actionLabel: "Open breaker panels",
        actionKey: "open_util_panels"
      },
      {
        id: "util_2",
        title: "Check main electrical service capacity",
        detail: "Toggle Capacity inside Utilities › Electrical to calculate service demand across your home and test large additions such as EV chargers, shop subpanels, or heat pumps.",
        tip: "Enable active 3D option loads to automatically include circuits placed in 3D View › Build.",
        actionLabel: "Check power capacity",
        actionKey: "open_util_nec"
      },
      {
        id: "util_3",
        title: "Track buried water lines and winterizing",
        detail: "Open Utilities › Water to filter seasonal runs, mark lines drained before freezing weather, and view buried runs in 3D.",
        tip: "Lines buried shallower than your Property › Details frost depth are flagged automatically until winterized.",
        actionLabel: "Open water lines",
        actionKey: "open_util_water"
      }
    ]
  },
  {
    id: "field_docs",
    icon: "",
    short: "Property library",
    title: "Photos, documents, notes, checklist, and report",
    subtitle: "Browse photos and manuals in-page, confirm measurements, record field notes with camera angles, and print your master report.",
    steps: [
      {
        id: "fdoc_1",
        title: "Browse property photos, timeline, and manuals",
        detail: "Open Library on the left sidebar to browse your Photo Gallery, inspect chronological EXIF Photo Timelines, compare Before / After renovations, and search deeds, surveys, permits, and appliance manuals.",
        tip: "Photos with GPS coordinates can be plotted directly onto your 3D land with one click.",
        actionLabel: "Open library",
        actionKey: "open_field_docs"
      },
      {
        id: "fdoc_2",
        title: "Record field notes and walkthrough prompts",
        detail: "Switch to Library › Notes to save measurements alongside your current 3D camera angle, or copy a tailored phone walkthrough checklist before heading outside.",
        tip: "Click Show in 3D on any saved note to fly back to that exact building or camera view.",
        actionLabel: "Open field notes",
        actionKey: "open_field_notes"
      },
      {
        id: "fdoc_3",
        title: "Export your printable property report",
        detail: "Switch to Library › Report to export a Letter-formatted document uniting ownership, climate, buildings, panels, water lines, bills, lab tests, receipts, and verified checklist answers.",
        tip: "Ideal for contractor walkthroughs, insurance records, lenders, or home binders.",
        actionLabel: "Open printable report",
        actionKey: "open_field_binder"
      }
    ]
  },
  {
    id: "eng_cad",
    icon: "",
    short: "Drawings and bids",
    title: "2D sheets, site calculators, schedules, and bids",
    subtitle: "Export true-scale 2D DXF and SVG sheets, run snow and footing calculations, review Gantt schedules, and compare contractor bids.",
    steps: [
      {
        id: "eng_1",
        title: "Export 2D DXF and SVG architectural sheets",
        detail: "Open Projects › Designs › 2D sheets to preview your active 3D design option in true scale and export layered AutoCAD DXF or vector SVG drawings.",
        tip: "Enable existing building outlines to include reference footprints when starting a new option.",
        actionLabel: "Open 2D sheets",
        actionKey: "open_eng_cad"
      },
      {
        id: "eng_2",
        title: "Run snow load, concrete, and pump calculators",
        detail: "Open Utilities › Calculators to check rafter clear spans for your snow load, estimate ready-mix concrete or 80-lb bags, and size well pumps.",
        tip: "Climate snow load and frost depth sync automatically from Property › Details.",
        actionLabel: "Open site calculators",
        actionKey: "open_eng_calc"
      },
      {
        id: "eng_3",
        title: "Review the multi-month project schedule",
        detail: "Open Projects › Schedule to see work packages sequenced by prerequisites and seasonal warm-weather windows.",
        tip: "Change the start month to align outdoor concrete and trench work with frost-free months.",
        actionLabel: "Open project schedule",
        actionKey: "open_eng_gantt"
      },
      {
        id: "eng_4",
        title: "Compare contractor quotes side by side",
        detail: "Open Projects › Bids to print a scope-of-work bid packet, log competing contractor quotes, compare variance vs. your estimate, and accept awarded bids to your budget.",
        tip: "Contractor bid packets hide your private budget targets and street address by default so quotes stay competitive. You can also redact contact details, account numbers, and photo GPS metadata before sharing reports, maps, or photo archives.",
        actionLabel: "Open contractor bids",
        actionKey: "open_eng_bids"
      }
    ]
  },
  {
    id: "shortcuts",
    icon: "",
    short: "Keyboard shortcuts",
    title: "Mouse, camera, and keyboard shortcuts",
    subtitle: "Quick reference for 3D navigation, workspace switching, inspection modes, and drawing tools.",
    isShortcuts: true,
    groups: [
      {
        title: "Mouse and 3D camera",
        rows: [
          ["Left Drag", "Orbit camera around target (or look around in Walk mode)"],
          ["Shift + Drag / Right Drag", "Pan across your property"],
          ["Scroll Wheel", "Zoom toward cursor (or move forward in Walk mode)"],
          ["Click / Double-Click", "Select item for details / Focus camera on item"],
          ["W A S D / Q E", "Move horizontally and vertically (Shift faster, Alt finer)"]
        ]
      },
      {
        title: "Workspaces and views",
        rows: [
          ["?", "Open Help guides and keyboard shortcuts"],
          ["/ or Ctrl+K", "Search pages, sections, buildings, rooms, projects, equipment, and actions"],
          ["Alt+1 to Alt+6 / Alt+,", "Switch workspaces (Home, 3D View, Property, Projects, Utilities, Library) or Settings"],
          ["Alt+Left", "Step back to the previous workspace"],
          ["[ / ]", "Toggle left 3D spatial drawer / Toggle right details inspector"],
          ["U / X / P", "Wall X-Ray / Pull layers apart / Realistic sunlight"],
          ["B / H / J", "3D Build drawer / 3D Photo Pins drawer / Library Documents"],
          ["L / R / O", "Height ruler / Cycle floor cutaways / Cycle GIS map overlays"],
          ["M / C / N / I / F", "Tape measure / Snapshot / North-up / Isolate / Fit view"]
        ]
      },
      {
        title: "Drawing and editing",
        rows: [
          ["Drag corner handles", "Stretch wall, beam, slab corner, or pipe/wire endpoint"],
          ["Drag item / Alt+Drag", "Move added item across the snapped workplane"],
          ["Hold Alt (while drawing)", "Temporarily bypass 1.5 ft corner snap"],
          ["Enter / Double-Click", "Finish multi-point pipe, wire, duct, or path"],
          ["Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y", "Undo or redo on any workspace page or in 3D View"],
          ["Esc", "Cancel active tool, step back from a sub-view, or return from a workspace"]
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
    progEl.textContent = `${done} of ${total} tour steps complete`;
    progEl.className = "pc-hdr-meta";
  }

  navEl.innerHTML = STUDIO_GUIDES.map(g => {
    const isAct = g.id === _activeGuideId;
    let subMeta = g.steps ? `${g.steps.length} steps` : "Reference";
    if (g.steps) {
      const gDone = g.steps.filter(s => doneSet.has(s.id)).length;
      if (gDone > 0) subMeta = `${gDone} of ${g.steps.length} done`;
    }
    return `
      <button type="button" class="guide-topic-btn ${isAct ? "active" : ""}" onclick="selectGuideTopic('${escGuide(g.id)}')">
        <span style="min-width:0; flex:1; text-align:left;">
          <div style="font-weight:600; font-size:0.933rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escGuide(g.short)}</div>
          <div style="font-size:0.8rem; color:var(--muted-foreground);">${escGuide(subMeta)}</div>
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
    <div style="margin-bottom:6px; padding-bottom:14px; border-bottom:1px solid var(--border-subtle, var(--border));">
      <h2 style="margin:0; font-size:1.25rem; font-weight:600; letter-spacing:-0.01em; color:var(--foreground);">${escGuide(active.title)}</h2>
      <p style="margin:4px 0 0 0; font-size:var(--pc-fs-sm); color:var(--muted-foreground); line-height:1.5;">${escGuide(active.subtitle)}</p>
    </div>`;

  if (active.isShortcuts && Array.isArray(active.groups)) {
    html += active.groups.map(grp => `
      <div class="guide-step-card">
        <div style="font-weight:600; color:var(--foreground); margin-bottom:10px; font-size:0.95rem;">${escGuide(grp.title)}</div>
        <div class="kbd-grid">
          ${grp.rows.map(([keys, desc]) => `
            <div class="kbd-row">
              <span class="kbd-chip">${escGuide(keys)}</span>
              <span style="color:var(--foreground); font-size:var(--pc-fs-sm);">${escGuide(desc)}</span>
            </div>`).join("")}
        </div>
      </div>`).join("");
  } else if (Array.isArray(active.steps)) {
    html += active.steps.map((st, idx) => {
      const isDone = doneSet.has(st.id);
      return `
        <div class="guide-step-card ${isDone ? "done" : ""}">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; margin-bottom:8px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="guide-step-num">${isDone ? "✓" : idx + 1}</span>
              <strong style="font-size:0.95rem; font-weight:600;">${escGuide(st.title)}</strong>
            </div>
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:var(--pc-fs-xs); color:var(--muted-foreground); cursor:pointer; flex-shrink:0;">
              <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleGuideStepDone('${escGuide(st.id)}')" />
              <span>Done</span>
            </label>
          </div>
          <div style="font-size:var(--pc-fs-sm); line-height:1.55; margin-bottom:10px; color:var(--foreground);">${escGuide(st.detail)}</div>
          <div style="font-size:var(--pc-fs-xs); color:var(--muted-foreground); padding:8px 10px; border-radius:6px; background:var(--surface-subtle); border:1px solid var(--border-subtle); margin-bottom:10px;">
            <strong style="color:var(--foreground);">Tip:</strong> ${escGuide(st.tip)}
          </div>
          ${st.actionKey ? `<button type="button" class="btn-secondary" onclick="runGuideAction('${escGuide(st.actionKey)}')">${escGuide(st.actionLabel || "Open")}</button>` : ""}
        </div>`;
    }).join("");
  }

  bodyEl.innerHTML = html;
}

function runGuideAction(actionKey) {
  closeGuidesModal();
  switch (actionKey) {
    case "open_bookmarks":
      if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("bookmarks");
      else if (typeof openBookmarkModal === "function") openBookmarkModal();
      break;
    case "cut_l1":
      if (typeof setActiveWorkspace === "function") setActiveWorkspace("3d");
      if (typeof setArchLevel === "function") setArchLevel("L1");
      if (typeof state !== "undefined" && state.layers && !state.layers.mepXray && typeof toggleMepXray === "function") toggleMepXray();
      break;
    case "toggle_mep":
      if (typeof setActiveWorkspace === "function") setActiveWorkspace("3d");
      if (typeof toggleMepXray === "function") toggleMepXray();
      break;
    case "open_planner":
      if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner");
      else if (typeof setLeftTab === "function" && state.leftTab !== "planner") setLeftTab("planner");
      if (typeof setPlannerSubTab === "function") setPlannerSubTab("scenarios");
      break;
    case "clone_garage":
      if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("planner");
      else if (typeof setLeftTab === "function" && state.leftTab !== "planner") setLeftTab("planner");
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
      if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("photos");
      else if (typeof setLeftTab === "function" && state.leftTab !== "photos") setLeftTab("photos");
      break;
    case "open_gaps":
      if (typeof openFieldDocsModal === "function") openFieldDocsModal("gaps");
      break;
    case "open_tree_verify":
      if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("explorer");
      else if (typeof setLeftTab === "function" && state.leftTab !== "explorer") setLeftTab("explorer");
      if (typeof setTreeLens === "function") setTreeLens("verify");
      break;
    case "open_tree_systems":
      if (typeof toggle3dPanelDrawer === "function") toggle3dPanelDrawer("explorer");
      else if (typeof setLeftTab === "function" && state.leftTab !== "explorer") setLeftTab("explorer");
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
      if (typeof openWbsPortfolioModal === "function") openWbsPortfolioModal("packages");
      break;
    case "open_budget":
      if (typeof openWbsPortfolioModal === "function") openWbsPortfolioModal("cashflow");
      break;
    case "open_util_panels":
      if (typeof setUtilitiesTab === "function") setUtilitiesTab("panels", "panels");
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
      if (typeof setActiveWorkspace === "function") setActiveWorkspace("3d");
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
        ? "Measurement ready — pick a type and click 'Build along tape' below, or add more points"
        : "Switch to a Design Option to convert this measurement into walls, pipes, or wires",
      keys: ["Continue Clicking", "Reset", "Esc Exit"]
    };
  }

  if (c.plannerOpen && !c.baselineLocked && c.activeTool && c.activeTool !== "select") {
    const tLabel = c.toolLabel || c.activeTool;
    if (c.toolMode === "demo") {
      return { badge: "DEMO", badgeColor: "#b91c1c", text: "Click any existing As-Built wall, panel, or fixture to mark/unmark for demolition", keys: ["Click Item", "Esc Select"] };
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
      text: "Drag cyan V1/V2 dots to stretch · Drag body or use inspector nudge buttons · Ctrl+Z Undo",
      keys: ["Drag V1/V2", "Nudge 1\"–2'", "Ctrl+Z Undo"]
    };
  }

  if (c.navMode === "walk") {
    return { badge: "WALK", badgeColor: "#2563eb", text: "First-person walk mode inside compound & buildings", keys: ["W A S D Move", "Drag Look", "Q/E Height", "Esc Orbit"] };
  }
  if (c.navMode === "plan") {
    return { badge: "TOP VIEW", badgeColor: "#2563eb", text: "Orthographic top-down parcel and building projection", keys: ["Drag Pan", "Scroll Zoom", "Click Inspect", "Orbit Switch 3D"] };
  }
  return {
    badge: "ORBIT",
    badgeColor: "#2563eb",
    text: "Click any part to inspect · Open Build (B) to model renovations",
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
  badgeEl.style.color = ["#10b981", "#f59e0b", "#38bdf8", "#06b6d4", "#fbbf24", "#34d399"].includes(info.badgeColor) ? "#0f172a" : "#ffffff";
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
