# ParcelCraft Design System

> Single source of truth for visual tokens, reusable UI primitives, nested-page layouts, editorial casing, typography, accessibility, and automated quality gates across ParcelCraft.

---

## 1. Core Principles

1. **Nested Full-Pane Pages (No Cramped Floating Pop-Ups):** Primary workspaces and secondary views open inside the main window pane with a clear header, breadcrumb trail, and single-purpose tabs. Only transient lightboxes, right-click menus, and confirmation dialogs float above content.
2. **Light Mode Default with 3-Theme Parity:** `<html lang="en" class="light">` renders first paint cleanly. Every surface, text color, border, badge, focus ring, and 2D SVG/canvas sheet must work across **Light**, **Dark**, and **High-Contrast** themes with zero hardcoded one-theme hex colors.
3. **Plain Everyday English & Sentence Case:** Simple Mode is the default experience. Write headings, tabs, buttons, form labels, and empty states in natural **Sentence case** (capitalizing only the first word, proper nouns, and standard acronyms such as `3D`, `CSV`, `DXF`, `SVG`, `PDF`, `GPS`, `GIS`, `PLSS`, `GFCI`, `HVAC`, `EV`, `AI`, `PSI`, `GPM`, `BTU`). Hide internal codes (`WP-*`, `GAP-*`, `STR-*`, `RUN-*`) in Simple Mode and reserve specialized engineering identifiers for Pro Mode.
4. **Deterministic Geometry First:** Never let AI guess bearings, dimensions, or engineering math. AI may transcribe or summarize text; deterministic parsers and calculators generate geometry, plans, and takeoffs.
5. **Zero Hardcoded Property Data:** Never commit personal names, street addresses, counties, parcel IDs, vendor names, regional code prefixes, or legacy building identifiers into source files, scripts, built output, or documentation.
6. **Human Product Intent & Intentional Pixel Placement:** Have strong, human confidence about *why* a person is on a screen and what they actually came there to do. Match visual weight and placement to real-world frequency of use — never stamp reflexive utility buttons (such as `Export CSV`) into primary headers on screens where people are reading, comparing, or entering notes rather than exporting, and never bury everyday controls just to look minimal. Show every action in the exact place and moment a real person naturally expects to find it.

---

## 2. Three-Theme Semantic Token Reference

All tokens live in `scripts/build-web.mjs` (`offlineVars`), injected into `:root` (Dark), `html.light` (Light default), and `html.high-contrast` (High-Contrast).

### Surfaces, Text & Borders (Architectural Enterprise Palette)

| Token | Dark (`:root`) | Light (`html.light`) | High-Contrast (`html.high-contrast`) | Use |
| --- | --- | --- | --- | --- |
| `--background` / `--surface-page` | `#0c0e12` | `#f5f6f8` | `#000000` | Quiet canvas & nested workspace page backdrop |
| `--card` / `--surface-card` | `#13161c` | `#ffffff` | `#0a0f1c` | Flat sheets, grouped cards, panels, tables |
| `--surface-subtle` | `#1a1e26` | `#eff1f4` | `#111827` | Sheet headers, table headers, subtle insets |
| `--surface-sidebar` | `#0f1116` | `#f8f9fb` | `#000000` | Left navigation rail background |
| `--sidebar-active` | `#1d222c` | `#eaedf2` | `#172554` | Quiet active rail/sub-nav pill |
| `--surface-hover` | `rgba(255,255,255,0.055)` | `rgba(16,24,40,0.045)` | `rgba(250,204,21,0.16)` | Interactive hover tint |
| `--foreground` | `#f2f4f7` | `#101828` | `#ffffff` | Primary readable ink & KPI figures |
| `--muted-foreground` | `#98a2b3` | `#475467` | `#f1f5f9` | Secondary labels, helper copy, metadata |
| `--border` | `#2c323d` | `#d0d5dd` | `#facc15` | Control borders, card outlines, dividers |
| `--border-subtle` | `#222730` | `#e4e7ec` | `#facc15` | Quiet hairline sheet/row separators |
| `--shadow-card` | `none` | `none` | `none` | Flat architectural sheets (hairlines define depth) |
| `--shadow-popover` | `0 10px 28px rgba(0,0,0,0.48)` | `0 8px 24px rgba(16,24,40,0.12)` | `none` | Menus & floating popovers only |

### Fill-vs-Text Accent Tokens (Mandatory Contrast Rule)

> **Fill-vs-Text & Restraint Rule:** Primary actions use calm near-black charcoal on Light (`#182230` + `#ffffff`) and crisp light slate on Dark (`#f2f4f7` + `#101828`) instead of saturated electric-blue pills. Never use `--primary` directly as text on cards; use `--primary-text` for links/focus indicators. Reserve status dots and alerts strictly for real state values (Ready, Waiting, Safety concern, Needs service, Local Draft).

| Token | Dark (`:root`) | Light (`html.light`) | High-Contrast (`html.high-contrast`) | Use |
| --- | --- | --- | --- | --- |
| `--primary` | `#f2f4f7` | `#182230` | `#38bdf8` | Single filled primary button per view, progress fills |
| `--primary-foreground` | `#101828` | `#ffffff` | `#000000` | Text/icons on `--primary` filled backgrounds |
| `--primary-text` | `#60a5fa` | `#1d4ed8` | `#7dd3fc` | Text links, interactive emphasis |
| `--primary-soft` | `rgba(96,165,250,0.12)` | `rgba(29,78,216,0.08)` | `rgba(56,189,248,0.22)` | Soft selection tint |
| `--accent-sky` | `#38bdf8` | `#0369a1` | `#38bdf8` | Semantic info indicator |
| `--accent-green` | `#34d399` | `#047857` | `#4ade80` | Verified, passed, saved dot indicator |
| `--on-accent-green` | `#022c22` | `#ffffff` | `#000000` | Text/icons placed on a filled `--accent-green` badge |
| `--accent-amber` | `#fbbf24` | `#b45309` | `#facc15` | Warnings, pending checks, saving indicator |
| `--accent-red` | `#f87171` | `#b91c1c` | `#f87171` | Critical errors, blockers, safety alerts |
| `--danger` | `#dc2626` | `#b91c1c` | `#f87171` | Filled destructive buttons (Delete, Confirm wipe) |
| `--danger-foreground` | `#ffffff` | `#ffffff` | `#000000` | Text/icons on `--danger` filled backgrounds |
| `--pc-focus-ring` | `#38bdf8` | `#1d4ed8` | `#facc15` | Global `:focus-visible` outline color across buttons, inputs, selects, textareas |

### Page Frame, Spacing & Motion Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--pc-page-max` | `1280px` | Centered max width for standard workspace containers (`.pc-container`) |
| `--pc-gutter` | `32px` | Horizontal page padding inside workspace scroll containers |
| `--pc-list-pad-b` | `56px` | Bottom breathing room at the end of scrollable workspace pages |
| `--pc-space-1` .. `--pc-space-8` | `4px` .. `32px` | Modular 4px spacing scale |
| `--pc-dur-fast` / `--pc-dur-med` | `0.12s` / `0.16s` | Micro color/border & drawer/popover transitions |

Every text/background pair above must maintain **>= 4.5:1** WCAG 2.1 contrast across all 3 themes. Test 131 in `scripts/test-frontend.mjs` mathematically enforces this gate on every build.

---

## 3. Shell Architecture & Reusable Primitives

### Top Bar & Left Navigation Rail

- **Top Bar (`48px` height, `30px` controls):**
  - **Left Zone:** Sidebar collapse toggle, active Property switcher (`.brand-pill`), and dynamic `.ws-crumb` breadcrumb trail.
  - **Right Zone:** 3D viewport controls (`.only-3d`, hidden automatically on non-3D workspace pages), followed by global controls anchored consistently at the far right (`#btn-search`, `#btn-ux-mode`, `#save-state-pill`).
- **Left Navigation Rail (`220px` expanded / `60px` collapsed, exact 8 `.rail-btn` buttons):**
  - Top primary group (6 OOUX domain nouns): `Home`, `3D View`, `Property`, `Projects`, `Utilities`, `Library`.
  - Bottom utility group (pushed to the bottom via `.rail-sep` `margin-top: auto`): `Help`, `Settings`.

### Five Governing Information Architecture Laws (v7.2+)

1. **Object-Oriented UX (One Real-World Noun = One Canonical Home):**
   - `Home` — Today's property pulse, proportional building footprints, due maintenance, and ready projects (0 sub-tabs).
   - `3D View` — Pure spatial 3D/2D viewport and live in-canvas palettes.
   - `Property` — Physical place & structures (`Details` including Property History, `Land` including Satellite Scale, `Buildings`, `Rooms` including 2D Room Sketcher, `Properties`).
   - `Projects` — Renovation lifecycle in chronological order (`Projects` with `Group by: List | Stage | Building | Trade`, `Schedule`, `Designs` with `Roadmap | Compare | 2D sheets | Checks`, `Bids`, `Shopping` with `Shopping list | Price book`, `Budget` uniting planned savings + actual `Receipts`).
   - `Utilities` — Building systems & sizing (`Electrical` uniting Breaker Panels + NEC Capacity, `Water`, `Equipment`, `Calculators`, `Bills`, `Testing`).
   - `Library` — True in-page home records & binder (`Photos` with `Gallery | Timeline | Compare`, `Documents`, `Notes`, `Checklist`, `Report`).
2. **Strict 2-Level Navigation Depth Ceiling:** Left Rail (Level 1) → max 5–6 single-purpose horizontal tabs (Level 2). Switching lenses or groupings on the same dataset uses a lightweight inline `.seg-bar` or filter pill bar — never 3rd- or 4th-level nested vertical sub-rails inside tabbed workspaces (`Settings` uses its single `.pc-subnav-rail` because it has zero horizontal tabs).
3. **Contextual Action Truth:** Every workspace header's primary CTA (`#btn-prop-primary`, `#btn-wbs-new-top`, `#btn-util-equip`, `#btn-fdoc-primary`) dynamically matches the active tab's noun (`Add building`, `Add room`, `Add project`, `Print bid packet`, `Add receipt`, `Add panel`, `Add equipment`, `Add photos`, `Export printable report`), with zero duplicate primary "Add" buttons directly below it.
4. **1-to-1 Vocabulary Disambiguation:** Never overload the word `"Plan"` across unrelated concepts:
   - Camera projection: `Orbit | Walk | Top view`
   - 3D renovation scenario: `Option: Existing property` (`Design options`)
   - Interior room layout editor: `Room sketch` (`2D sketch`)
   - Architectural CAD/DXF export: `2D sheets` (`2D drawing sheet`)
5. **Spatial Canvas Purity:** The `3D View` left drawer (`.drawer-tabs`) contains strictly 5 in-canvas spatial palettes (`Items`, `Build`, `Layers`, `Views` inline camera bookmarks, `Pins` 3D-pinned photos) that never yank the user out of the 3D canvas into a full-screen 2D page.

### Flat Enterprise Sheets, Grouped Sections & Rows

Avoid thick rainbow-bordered floating cards or nested scrollboxes. Compose pages with `.pc-stack` inside `.pc-container`:

- **`.pc-group-head` / `.pc-set-group-title` / `.pc-set-desc` / `.pc-group-actions`:** Section header pairing a sentence-case title, count pill, one-line description, and right-aligned `.btn-secondary` / `.btn-primary` actions.
- **`.pc-sheet` / `.pc-sheet-hdr` / `.pc-sheet-title` / `.pc-sheet-count` / `.pc-sheet-empty`:** Hairline `6px`-radius container with flush rows and calm empty states.
- **`.pc-item-row` (`.pc-item-main`, `.pc-item-title-row`, `.pc-item-meta`, `.pc-item-actions`) & `.pc-list-row` / `.pc-ledger-row` (`.is-total`):** Flush horizontal record rows separated by `1px` `--border-subtle` hairlines with `tabular-nums` figures.
- **`.pc-set-card` / `.pc-set-row` / `.pc-card-head` / `.pc-card-title` / `.pc-card-form` / `.pc-card-foot`:** Structured form and settings cards (two-column label/control rows in Settings; stacked `.pc-field` grids with right-aligned `.pc-card-foot` save bars in data-entry cards).
- **`.pc-metric-strip` / `.pc-metric-cell` / `.pc-metric-lbl` / `.pc-metric-val` / `.pc-metric-sub`:** Unified KPI bar with `--foreground` numerals (never rainbow-colored numbers; hide global KPI bars on secondary tabs where they do not apply).
- **`dl.pc-facts` (`.pc-facts-wide`):** Clean key-value specification grids where each `<div><dt>Label</dt><dd>Value</dd></div>` cell renders label-above-value across summaries, climate baselines, and inspection facts.
- **`.pc-meter` / `.pc-meter-fill`:** Quiet `6px` progress track for budgets, setup completion, and power capacity.
- **`.pc-input-affix`:** Inline prefix/suffix wrapper for currency or unit inputs (`$ [input] per month`).
- **`.pc-check-row`:** Accessible checkbox row with `.pc-check-title` and `.pc-check-sub`.
- **`.pc-subnav-layout` / `.pc-subnav-rail` / `.pc-subnav-btn`:** Left vertical sub-navigation inside multi-section pages (e.g., Settings and Planning tools).
- **`.pc-icon-btn` (`.pc-icon-btn-outline`, `.pc-icon-btn-danger`) & `[data-tip]`:** Crisp `32×32px` (`30×30px` in top bar) `1.75px`-stroke SVG utility actions with instant custom tooltips (`[data-tip]`) and `aria-label`s. Use purposeful iconography for universal secondary utilities (export/download, copy, print, 3D locate, split-pane toggles `[◧]` / `[◨]`, row edit/delete) instead of repeating loud text buttons across headers and list rows.
- **Domain-Crafted Spatial & Tactile Surfaces (Never Flatten Everything into Generic CRUD Forms):**
  - **`.pc-bldg-strip` / `.pc-bldg-card` / `.pc-bldg-plan`:** Proportional architectural SVG footprint cards on `Home` that fly directly to that structure in 3D, paired with a compact `54px` `+` add-building icon tile.
  - **`.pc-task-row` / `.pc-task-check`:** Direct-manipulation check circles on maintenance tasks (click circle to complete; hover-revealed `.pc-row-quiet-actions` trash icon on trailing edge — never columns of repeated `"Mark done"` and red `"Delete"` text).
  - **`.pc-proj-item` / `.pc-proj-summary-bar` / `.pc-proj-tray`:** Linear-grade scannable single-sweep project rows that expand an inset configuration tray only for the active row rather than rendering form dropdowns across every row at once.
  - **`.pc-bus-panel` / `.pc-bus-pair` / `.pc-bus-spine` / `.pc-brk-switch`:** Physical two-column `120/240V` center-busbar electrical panel schedule with odd/even breaker toggles, 2-pole `240V` amber switches, and clickable open knockouts.
- **`.pc-btn-ghost` & `.pc-btn-ghost-danger`:** Quiet inline text actions where text is clearer than an icon.
- **`.pc-action-item`:** Monochrome SVG studio-shortcut grid button on Home.

### Status, Metadata & Alert Grammar

1. **`.pc-state` (`data-tone="ready"|"waiting"|"danger"|"active"|"done"|"neutral"`) & `.equip-badge::before`:** Quiet `7px` semantic dot + plain-English status label without loud colored backgrounds.
2. **`.pc-status-tag` & `.gap-chip` (`font-family: inherit`):** Neutral metadata tags (`Sample data`, `Electrical`, `Improvement`, `Page`) in `--surface-subtle` without competing with interactive buttons.
3. **`.pc-alert` (`data-tone="info"|"warning"|"danger"`):** Structured callout banner with `.pc-alert-title` and `.pc-alert-body` for actionable safety or freeze warnings.
4. **Explicit Dirty State & Save Feedback:** Forms with explicit save buttons (`Settings`, `Property details`) track unsaved edits (`#settings-save-note`, `markPropertyDetailsDirty`) and keep `"Local Draft"` calm and neutral in `#save-state-pill` when no property file is open.

### Editorial Hygiene Rules

1. **Zero Decorative Emojis:** Never render decorative emojis anywhere in `app-src/*.js` or `app-src/shell_template.html`. Use crisp `currentColor` stroke SVGs (`1.75px` stroke) or clean text labels.
2. **Zero `+ ` Prefixes on Action Buttons:** Label buttons with clear verbs or nouns (`Add building`, `Add reminder`, `Door`, `Window`, `Save backup`) — never `+ Add Building` or `+ Door`.
3. **Single-Purpose Tabs Only:** Never combine two concepts with `&` in workspace tabs or section navigation (`General`, `Appearance`, `Estimates`, `Backups`, `Local AI`, `Privacy`, `Updates`).
4. **One Primary CTA Per Header:** Collapse secondary exports into a `.tb-dd-*` **Export** / **Actions** menu.

---

## 4. Typography, Layout & Viewport Budgets

- **Bundled Offline Variable Typeface (`Inter 4.0 Variable`):** ParcelCraft bundles `assets/fonts/InterVariable-latin.woff2` (`dist/InterVariable-latin.woff2`) via `@font-face` (`font-display: block`, `font-weight: 100 900`, `opsz` + `wght` axes) with `font-optical-sizing: auto` and OpenType disambiguation (`"cv02" 1, "cv03" 1, "cv04" 1, "cv11" 1`). Zero network requests are ever made; Windows, macOS, and Linux render identical optical letterforms and native `500` Medium / `600` SemiBold weights.
- **Root Type Scales & 6-Step `rem` Role Ladder:** Standard (`15px`) and Large (`17px` via `html.text-large`). All workspace copy resolves to 6 disciplined `rem` steps:
  - `--pc-fs-xs: 0.8rem` (`12px` / `13.6px`) — Badges, metadata captions, compact 3D drawer controls, uppercase section labels (`letter-spacing: 0.05em`).
  - `--pc-fs-sm: 0.8667rem` (`13px` / `14.7px`) — Buttons, tabs, sidebar labels, descriptions, table cells, form inputs inside `.ws-page`.
  - `--pc-fs-base: 0.9333rem` (`14px` / `15.9px`) — Primary record names, sheet headers, Settings group titles, workspace subtitles.
  - `--pc-fs-md: 1.0667rem` (`16px` / `18.1px`) — Card and subpage section titles (`letter-spacing: -0.01em`).
  - `--pc-fs-lg: 1.3333rem` (`20px` / `22.7px`) — KPI metric numerals (`.pc-metric-val`, `.pc-kpi-val`) and modal titles (`letter-spacing: -0.02em`).
  - `--pc-fs-xl: 1.5333rem` (`23px` / `26.1px`) — Full-page workspace `<h1>` titles (`.ws-page .ws-title`, `letter-spacing: -0.02em`).
- **3-Weight Hierarchy (`400 / 500 / 600` — Zero `700` Bold Soup):**
  - `400` Regular for body prose, descriptions, metadata, and input values.
  - `500` Medium for buttons, tabs, form labels (`.pc-field`), table headers, and status indicators.
  - `600` SemiBold for headings, primary record titles, active tabs, KPI numerals, and `strong, b` inline emphasis.
- **Proportional `tabular-nums` Over Monospace:** Numbers, prices, percentages, dimensions, and 3D HUD coordinate readouts (`#cursor-coords`, `.pc-num`, `.pc-metric-val`, `.ot-stat`, `.ot-qty`, `.datum-val`) use `var(--font-sans)` with `font-variant-numeric: tabular-nums`. Reserve `var(--font-mono)` strictly for `<kbd>` shortcut chips, filesystem paths (`.pc-mono-path`, `.pc-item-row-path`), `<code>`, and raw metes-and-bounds survey textareas.
- **Measure Caps, Rag Control & Copyable Text:** Cap multi-line prose/descriptions at `66ch–72ch` with `text-wrap: pretty` (eliminating 1-word orphan lines) and apply `text-wrap: balance` to headings and centered empty states. Keep `user-select: text` across all workspace pages, inspector cards, and tables (`user-select: none` is scoped strictly to `.top-bar, .icon-rail, #viewport, canvas`).
- **Minimum Font Floor:** Keep all UI copy at `>= 12px`. Never introduce `10px` or `11px` DOM UI text.
- **Stacked Form Controls:** Always stack `<label class="pc-field">` above full-width `.build-input` / `.build-select` / `textarea` controls with symmetric vertical padding — never combine fixed `height` with `padding: 0`, and always use direct `<input type="number">` fields for budgets/currencies rather than clamped sliders.
- **Top Bar & Horizontal Scroll Budget at `1024×768`:** Top-bar right edge `<= 1024px`, top-bar buttons `30px` tall single-line, and `document.documentElement.scrollWidth <= 1024` across all 4 combinations (`Simple/Pro × Standard/Large`) on every workspace page.

---

## 5. Accessibility & Keyboard Contract

- **Landmarks & Skip Link:** Primary workspace content lives inside `<main id="main-workspace-region" tabindex="-1">` with `.pc-skip-link` at the start of `.app-shell`.
- **Background Isolation:** When any full-page workspace replaces the 3D view, `syncWorkspaceChrome` sets `inert` and `aria-hidden="true"` on `#viewport-wrap`, `#left-drawer`, and `#right-drawer`.
- **Active Page & Window Title:** Active sidebar button carries `aria-current="page"`; `document.title` updates to `{Workspace} — {Property} · ParcelCraft`.
- **Focus Rings & System Preferences:** Every interactive control (`button`, `.build-input`, `.build-select`, `textarea`, `.cmd-input`, `[role="button"]`) renders a high-contrast `2px solid var(--pc-focus-ring)` focus ring (never raw browser default `#0000ff`). Respect `@media (prefers-reduced-motion: reduce)` and `@media (forced-colors: active)`.
- **Global Keyboard Shortcuts:**
  - `Ctrl+K` or `/` — Global Search.
  - `Alt+1` to `Alt+6` — Home, 3D View, Property, Projects, Utilities, Library; `Alt+,` — Settings.
  - `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` — Undo / Redo across all workspaces.
  - `Escape` — Dismisses transient popovers/lightboxes first, steps back from nested sub-forms, then returns from the page.
  - `SELECT` controls count as typing contexts so arrow keys never hijack the 3D camera.

---

## 6. New Feature Definition of Done

Before committing any UI or feature change:

1. Use semantic tokens from Section 2 (`--primary-text` for text on surfaces, `--on-accent-green` on green pills, `--danger`/`--danger-foreground` on destructive fills, `--pc-focus-ring` on focus states).
2. Compose screens inside `.ws-page` using `.pc-container`, `.pc-group-head`, `.pc-sheet`, `.pc-item-row`, and `.pc-set-card` rather than floating pop-ups or bespoke inline box styles, and obey the 5 Governing IA Laws (max 2-level navigation depth, single canonical home per noun, contextual header CTA).
3. Verify sentence-case plain-English copy in Simple Mode, zero `&` tabs, zero `+ ` button prefixes, zero emojis, and zero hardcoded property/personal/regional data.
4. Keep every visible font `>= 12px`, every button `type="button"`, and every symbol-only button or standalone input labeled with `aria-label`.
5. Run all three automated checks:
   - `npm run build:web` (0 missing DOM IDs, 0 hardcoded property hits)
   - `npm test` (all 134 test groups pass, including Design System, OOUX 2-level IA, emoji/casing hygiene, and WCAG AA math gates)
   - `cargo test --manifest-path src-tauri/Cargo.toml --quiet`
6. Smoke-check in Light, Dark, and High-Contrast at both `1366×840` and `1024×768` (including Large Text mode) with zero console errors, zero overflow, and zero contrast failures.

### Frontend Module Size Guardrails

Keep `app-src/` modules focused and maintainable so features land in dedicated sub-modules rather than growing monoliths:
- `parcelcraft_ux_controller.js`: **< 90 KB** (enforced by automated test 101; houses datum/section/camera/layer controllers).
- Extracted UI sub-modules (such as `parcelcraft_inspector.js`, `parcelcraft_scenario_ui.js`, `parcelcraft_viewport_input.js`, `parcelcraft_object_tree.js`, `parcelcraft_clash_verify.js`, `parcelcraft_equipment_search.js`, `parcelcraft_scenario_tools.js`): **< 90 KB** each; split into a new registered module in `scripts/build-web.mjs` whenever a controller approaches its budget.
