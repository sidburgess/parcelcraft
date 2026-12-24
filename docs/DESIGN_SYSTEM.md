# ParcelCraft Design System

> Single source of truth for visual tokens, reusable UI primitives, nested-page layouts, typography, accessibility, and automated quality gates across ParcelCraft.

---

## 1. Core Principles

1. **Nested Full-Pane Pages (No Cramped Floating Pop-Ups):** Primary workspaces and secondary views open inside the main window pane with a clear header, breadcrumb trail, and single-purpose tabs. Only transient lightboxes, right-click menus, and confirmation dialogs float above content.
2. **Light Mode Default with 3-Theme Parity:** `<html lang="en" class="light">` renders first paint cleanly. Every surface, text color, border, badge, and focus ring must work across **Light**, **Dark**, and **High-Contrast** themes with zero hardcoded one-theme hex colors.
3. **Plain Everyday English First:** Simple Mode is the default experience. Avoid developer/engineering acronyms in labels, search results, empty states, and toasts; reserve specialized terms for Pro Mode.
4. **Deterministic Geometry First:** Never let AI guess bearings, dimensions, or engineering math. AI may transcribe or summarize text; deterministic parsers and calculators generate geometry, plans, and takeoffs.
5. **Zero Hardcoded Property Data:** Never commit personal names, street addresses, counties, parcel IDs, vendor names, or legacy building identifiers into source files, scripts, built output, or documentation.

---

## 2. Three-Theme Semantic Token Reference

All tokens live in `scripts/build-web.mjs` (`offlineVars`), injected into `:root` (Dark), `html.light` (Light default), and `html.high-contrast` (High-Contrast).

### Surfaces, Text & Borders (Architectural Enterprise Palette)

| Token | Dark (`:root`) | Light (`html.light`) | High-Contrast (`html.high-contrast`) | Use |
| --- | --- | --- | --- | --- |
| `--background` / `--surface-page` | `#0c0e12` | `#f5f6f8` | `#000000` | Quiet canvas & nested workspace page backdrop |
| `--card` / `--surface-card` | `#13161c` | `#ffffff` | `#0a0f1c` | Flat sheets, panels, tables |
| `--surface-subtle` | `#1a1e26` | `#eff1f4` | `#111827` | Sheet headers, table headers, subtle insets |
| `--surface-sidebar` | `#0f1116` | `#f8f9fb` | `#000000` | Left navigation rail background |
| `--sidebar-active` | `#1d222c` | `#eaedf2` | `#172554` | Quiet active rail/sub-nav pill |
| `--surface-hover` | `rgba(255,255,255,0.055)` | `rgba(16,24,40,0.045)` | `rgba(250,204,21,0.16)` | Interactive hover tint |
| `--foreground` | `#f2f4f7` | `#101828` | `#ffffff` | Primary readable ink & KPI figures |
| `--muted-foreground` | `#98a2b3` | `#475467` | `#f1f5f9` | Secondary labels, helper copy, metadata |
| `--border` | `#2c323d` | `#d0d5dd` | `#facc15` | Control borders, dividers |
| `--border-subtle` | `#222730` | `#e4e7ec` | `#facc15` | Quiet hairline sheet/row separators |
| `--shadow-card` | `none` | `none` | `none` | Flat architectural sheets (hairlines define depth) |
| `--shadow-popover` | `0 10px 28px rgba(0,0,0,0.48)` | `0 8px 24px rgba(16,24,40,0.12)` | `none` | Menus & floating popovers only |

### Fill-vs-Text Accent Tokens (Mandatory Contrast Rule)

> **Fill-vs-Text & Restraint Rule:** Primary actions use calm near-black charcoal on Light (`#182230` + `#ffffff`) and crisp light slate on Dark (`#f2f4f7` + `#101828`) instead of saturated electric-blue pills. Never use `--primary` directly as text on cards; use `--primary-text` for links/focus indicators. Reserve `--status-*-{bg,bd,fg}` soft tinted badges strictly for status values (Active, Maintenance, Safety, Draft).

| Token | Dark (`:root`) | Light (`html.light`) | High-Contrast (`html.high-contrast`) | Use |
| --- | --- | --- | --- | --- |
| `--primary` | `#f2f4f7` | `#182230` | `#38bdf8` | Single filled primary button per view, subtle progress fills |
| `--primary-foreground` | `#101828` | `#ffffff` | `#000000` | Text/icons on `--primary` filled backgrounds |
| `--primary-text` | `#60a5fa` | `#1d4ed8` | `#7dd3fc` | Text links, interactive emphasis |
| `--primary-soft` | `rgba(96,165,250,0.12)` | `rgba(29,78,216,0.08)` | `rgba(56,189,248,0.22)` | Soft selection tint |
| `--accent-sky` | `#38bdf8` | `#0369a1` | `#38bdf8` | Semantic info indicator |
| `--accent-green` | `#34d399` | `#047857` | `#4ade80` | Verified, passed, saved dot indicator |
| `--on-accent-green` | `#022c22` | `#ffffff` | `#000000` | Text/icons placed on a filled `--accent-green` badge |
| `--accent-amber` | `#fbbf24` | `#b45309` | `#facc15` | Warnings, pending checks, saving indicator |
| `--accent-red` | `#f87171` | `#b91c1c` | `#f87171` | Critical errors, blockers, safety alerts |
| `--danger` | `#dc2626` | `#b91c1c` | `#f87171` | Filled destructive buttons (Delete, Confirm Wipe) |
| `--danger-foreground` | `#ffffff` | `#ffffff` | `#000000` | Text/icons on `--danger` filled backgrounds |
| `--pc-focus-ring` | `#38bdf8` | `#1d4ed8` | `#facc15` | Keyboard `:focus-visible` outline color |

### Soft Status Pill Tokens

- **OK / Active:** `--status-ok-bg`, `--status-ok-bd`, `--status-ok-fg`
- **Warning / Maintenance:** `--status-warn-bg`, `--status-warn-bd`, `--status-warn-fg`
- **Error / Safety:** `--status-err-bg`, `--status-err-bd`, `--status-err-fg`
- **Muted / Draft:** `--status-muted-bg`, `--status-muted-bd`, `--status-muted-fg`

### Spacing & Motion Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--pc-space-1` | `4px` | Tight icon/chip gaps |
| `--pc-space-2` | `8px` | Compact control grouping |
| `--pc-space-3` | `12px` | Sheet header gaps, filter bars |
| `--pc-space-4` | `16px` | Standard sheet padding |
| `--pc-space-5` | `20px` | Section separation |
| `--pc-space-6` | `24px` | Page horizontal/vertical rhythm |
| `--pc-space-8` | `32px` | Major layout breaks / empty states |
| `--pc-dur-fast` | `0.12s` | Micro color/border transitions |
| `--pc-dur-med` | `0.16s` | Drawer, popover, and panel transitions |

Every text/background pair above must maintain **>= 4.5:1** WCAG 2.1 contrast across all 3 themes. Test 131 in `scripts/test-frontend.mjs` mathematically enforces this gate on every build.

---

## 3. Reusable UI Primitives & Enterprise Composition Rules

### Flat Enterprise Sheet, Flush Rows & Metric Strip

Avoid stacking thick rainbow-bordered floating cards. Group related data inside a single hairline `.pc-sheet` with a `.pc-sheet-hdr` header bar and flush `.pc-list-row` or `.pc-ledger-row` rows separated by `1px` `--border-subtle` dividers:

- **`.pc-sheet` / `.pc-sheet-hdr` / `.pc-sheet-title` / `.pc-sheet-count`:** Primary container with crisp `6px` radius and zero drop shadow.
- **`.pc-list-row` / `.pc-ledger-row` (`.is-total`):** Flush horizontal rows with `@media (hover: hover)` subtle tinting and `tabular-nums` figures.
- **`.pc-metric-strip` / `.pc-metric-cell` / `.pc-metric-lbl` / `.pc-metric-val` / `.pc-metric-sub`:** Single unified strip divided by vertical hairlines — neutral foreground numerals (no rainbow KPI numbers).
- **`.pc-dot` (`.pc-dot-ok`, `.pc-dot-warn`, `.pc-dot-err`, `.pc-dot-muted`):** Quiet `6px` status indicator dot used inside `.equip-badge::before`, `.save-pill::before`, and checklist states.
- **`.pc-subnav-layout` / `.pc-subnav-rail` / `.pc-subnav-btn`:** Vertical left sub-navigation inside multi-tool workspaces (replaces stacked horizontal tab strips).
- **`.pc-btn-ghost`:** Quiet inline row action button (`Edit`, `Delete`, `Show in 3D`) that reduces box clutter.
- **`.pc-action-item`:** Monochrome SVG quick-action row/grid item on Home.

### Zero-Emoji & Single-Primary-CTA Rules

1. **Zero Cartoon Emojis:** Never render decorative emojis (`⚡`, `📍`, `✨`, `📸`, `🧾`, `🧪`, `🚀`, `⚠`, `🏡`, `🧭`, `📂`, `✏️`, `📥`) inside buttons, tabs, banners, or workspace headers. Use crisp `currentColor` monochrome SVGs or clean text labels.
2. **One Primary Button Per Header:** Keep at most one solid `--primary` button per workspace header. Collapse secondary exports and tools into a custom `.tb-dd-*` **Actions** menu (with Escape + outside-click dismissal).
3. **Calm Neutral Save Indicator (`Local Draft`):** Never display a red `Save Error` badge merely because no property file is open yet (e.g., right after a clean wipe). Show `"Local Draft"` in the muted neutral state and reserve red `"Save Error"` strictly for genuine write failures.
4. **No Redundant Monospace Tags:** `.gap-chip` uses `font-family: inherit` so metadata chips read like modern enterprise UI instead of debug tags.

### Nested Workspace Page Shell

```html
<div id="example-modal" class="cmd-backdrop ws-page" role="dialog" aria-modal="true" aria-label="Example Workspace">
  <div class="equip-box">
    <div class="equip-hdr">
      <div>
        <div class="ws-title">Page Title</div>
        <div class="ws-sub">Short plain-English summary of what you can do here.</div>
      </div>
      <button type="button" class="btn-primary">Add Item</button>
    </div>
    <div class="equip-tools">
      <button type="button" class="seg-btn" data-active="true">Overview</button>
      <button type="button" class="seg-btn">History</button>
    </div>
    <div class="equip-list">
      <div class="pc-container">
        <div class="pc-sheet">
          <div class="pc-sheet-hdr"><span class="pc-sheet-title">Items</span></div>
          <div class="pc-list-row">Flush enterprise row</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

### Breadcrumb Updates

Update the top-bar breadcrumb whenever entering a nested tab or sub-form:

```js
setWorkspaceBreadcrumb([
  { label: "Section", onClick: () => openSectionList() },
  { label: "Item Details" }
]);
```

### Stacked Form Field

Always stack `<label>` above full-width controls (`.build-input` / `.build-select`) with symmetric vertical padding — never combine fixed `height` with `padding: 0`. Use direct `<input type="number">` fields for budgets and currencies instead of clamped sliders.

```html
<label class="pc-field">Monthly Budget ($)
  <input type="number" min="1" step="1" class="build-input" aria-label="Monthly budget in US dollars" />
</label>
```

### Status Banners

Use semantic banners for inline guidance, warnings, confirmations, or error states:

```html
<div class="pc-banner pc-banner-info">Plain-English status update here.</div>
<div class="pc-banner pc-banner-success">Backup saved and verified.</div>
<div class="pc-banner pc-banner-warn">Check measurements before ordering materials.</div>
<div class="pc-banner pc-banner-danger">Could not read the selected file.</div>
```

### Category Badges & File Paths

- **Category Badges (`.pc-badge`):** Short 1–2 word pills (`Page`, `Action`, `Building`, `Plan`, `View`).
- **File Paths (`.pc-mono-path`):** Apply `.pc-mono-path` **only** to actual filesystem paths or technical codes. Never force monospace or `word-break: break-all` on plain-English prose or toast messages.

### Empty States & Destructive Confirmations

- Empty states (`.pc-empty-state`) explain what belongs here in plain English and provide one clear next action button.
- Destructive buttons use `.btn-danger` (`--danger` / `--danger-foreground`) and require explicit confirmation for irreversible data removal (never silently delete on one accidental click).

---

## 4. Typography, Layout & Viewport Budgets

- **Root Type Scales:** Standard (`15px`) and Large (`17px` via `html.text-large`).
- **Minimum Font Floor:** Keep all UI copy at `>= 12px` (`12.5px+` preferred for form labels and metadata). Never introduce `10px` or `11px` UI text.
- **Top Bar Contract:** `48px` height bar (`30px` tall single-line buttons), custom `.tb-dd-*` popovers (no native OS tooltips on menus), right edge `<= 1024px` at `1024×768` across all 4 combinations (`Simple/Pro × Standard/Large`).
- **Left Navigation Rail:** Maintains **exactly 8 buttons** separated cleanly by `.rail-sep` (`220px` expanded, `60px` collapsed).
- **Single-Purpose Tabs:** Flat underline tabs (foreground ink active indicator), no combined `&` labels.
- **Horizontal Scroll Budget:** `scrollWidth <= clientWidth` at `1024×768` on every workspace page.

---

## 5. Accessibility & Keyboard Contract

- **Landmarks & Skip Link:** Primary workspace content lives inside `<main id="main-workspace-region" tabindex="-1">` with a `.pc-skip-link` target at the start of `.app-shell`.
- **Background Isolation:** When any full-page workspace replaces the 3D view, `syncWorkspaceChrome` sets `inert` and `aria-hidden="true"` on `#viewport-wrap`, `#left-drawer`, and `#right-drawer`.
- **Active Page & Window Title:** Active sidebar button carries `aria-current="page"`; `document.title` updates to `{Workspace} — {Property} · ParcelCraft`.
- **Native Controls & Labels:** Prefer `<button type="button">` for actions. Every icon/symbol-only button (`×`, `↻`, `◎`, `?`, `+`, `−`) and every input/select without a visible `<label>` requires an explicit `aria-label`. Any clickable non-button container requires `role="button"` (or `role="option"`), `tabindex="0"`, and `Enter`/`Space` handling.
- **Focus & System Preferences:** Never remove outlines without a `:focus-visible` ring using `var(--pc-focus-ring)`. Respect `@media (prefers-reduced-motion: reduce)` and `@media (forced-colors: active)`.
- **Global Keyboard Shortcuts:**
  - `Ctrl+K` or `/` — Global Search (checks actual visible DOM state so switching tabs never leaves stale state).
  - `Alt+1` to `Alt+6` — Home, 3D View, Properties, Projects, Utilities, Library; `Alt+,` — Settings.
  - `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` — Undo / Redo across all workspaces (never trapped behind page early-returns).
  - `Escape` — Dismisses transient popups/lightboxes first, steps back from nested sub-forms (`Add/Edit Building`, `New Property`, `Add/Edit Project`), then returns from the page.
  - `SELECT` controls are treated as typing contexts so arrow keys never hijack the 3D camera.

---

## 6. New Feature Definition of Done

Before committing any UI or feature change:

1. Use semantic tokens from Section 2 (`--primary-text` for text on surfaces, `--on-accent-green` on green pills, `--danger`/`--danger-foreground` on destructive fills).
2. Build nested sub-pages inside `.ws-page` rather than adding floating pop-up dialogs.
3. Verify plain-English copy in Simple Mode and zero hardcoded property/personal data.
4. Keep every visible font `>= 12px`, every button `type="button"`, and every symbol-only button or standalone input labeled with `aria-label`.
5. Run all three automated checks:
   - `npm run build:web` (0 missing DOM IDs, 0 hardcoded property hits)
   - `npm test` (all groups pass, including Design System and WCAG AA math gates)
   - `cargo test --manifest-path src-tauri/Cargo.toml --quiet`
6. Smoke-check in Light, Dark, and High-Contrast at both `1440×900` and `1024×768` (including Large Text mode) with zero console errors, zero overflow, and zero contrast failures.
