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

### Surfaces, Text & Borders

| Token | Dark (`:root`) | Light (`html.light`) | High-Contrast (`html.high-contrast`) | Use |
| --- | --- | --- | --- | --- |
| `--background` | `#0b1120` | `#f8fafc` | `#000000` | Viewport / base canvas backdrop |
| `--surface-page` | `#0d1117` | `#f6f8fa` | `#000000` | Nested workspace page background |
| `--card` / `--surface-card` | `#111827` / `#161b22` | `#ffffff` / `#ffffff` | `#0a0f1c` / `#0a0f1c` | Cards, panels, tables |
| `--surface-subtle` | `#1c2128` | `#f1f5f9` | `#111827` | Subtle header bars, filter strips, insets |
| `--surface-hover` | `rgba(148,163,184,0.10)` | `rgba(15,23,42,0.05)` | `rgba(250,204,21,0.16)` | Interactive hover tint |
| `--foreground` | `#f8fafc` | `#0f172a` | `#ffffff` | Primary readable text |
| `--muted-foreground` | `#cbd5e1` | `#475569` | `#f1f5f9` | Secondary labels, helper copy, metadata |
| `--border` | `#334155` | `#cbd5e1` | `#facc15` | Control borders, dividers |
| `--border-subtle` | `#30363d` | `#d8dee4` | `#facc15` | Quiet card/row separators |
| `--shadow-card` | `0 1px 2px rgba(0,0,0,0.28)` | `0 1px 2px rgba(15,23,42,0.05)` | `none` | Subtle card elevation |

### Fill-vs-Text Accent Tokens (Mandatory Contrast Rule)

> **Fill-vs-Text Rule:** Never use `--primary` directly as foreground text on cards, subtle rows, or page backgrounds. It is a **filled-surface** token and fails WCAG AA contrast on both Dark and Light cards. Always pair fill tokens with their matching foreground token, and use `--primary-text` for text, icons, and active tab labels on light/dark surfaces.

| Token | Dark (`:root`) | Light (`html.light`) | High-Contrast (`html.high-contrast`) | Use |
| --- | --- | --- | --- | --- |
| `--primary` | `#2563eb` | `#2563eb` | `#38bdf8` | Filled primary buttons, active step pills, progress fills |
| `--primary-foreground` | `#ffffff` | `#ffffff` | `#000000` | Text/icons on `--primary` filled backgrounds |
| `--primary-text` | `#60a5fa` | `#1d4ed8` | `#7dd3fc` | Links, active rail/tab text, icons on cards/pages |
| `--primary-soft` | `rgba(56,189,248,0.14)` | `rgba(37,99,235,0.10)` | `rgba(56,189,248,0.22)` | Soft selected row/tab background |
| `--accent-sky` | `#38bdf8` | `#0369a1` | `#38bdf8` | Informational metrics, dimensions, highlights |
| `--accent-green` | `#34d399` | `#047857` | `#4ade80` | Verified, passed, savings, completed |
| `--on-accent-green` | `#022c22` | `#ffffff` | `#000000` | Text/icons placed on a filled `--accent-green` badge |
| `--accent-amber` | `#fbbf24` | `#b45309` | `#facc15` | Warnings, pending checks, repairs |
| `--accent-red` | `#f87171` | `#b91c1c` | `#f87171` | Errors, blockers, destructive text actions |
| `--danger` | `#dc2626` | `#b91c1c` | `#f87171` | Filled destructive buttons (Delete, Confirm Restore) |
| `--danger-foreground` | `#ffffff` | `#ffffff` | `#000000` | Text/icons on `--danger` filled backgrounds |
| `--pc-focus-ring` | `#38bdf8` | `#1d4ed8` | `#facc15` | Keyboard `:focus-visible` outline color |

### Spacing & Motion Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--pc-space-1` | `4px` | Tight icon/chip gaps |
| `--pc-space-2` | `8px` | Compact control grouping |
| `--pc-space-3` | `12px` | Card internal gaps, filter bars |
| `--pc-space-4` | `16px` | Standard panel padding |
| `--pc-space-5` | `20px` | Section separation |
| `--pc-space-6` | `24px` | Page horizontal/vertical rhythm |
| `--pc-space-8` | `32px` | Major layout breaks / empty states |
| `--pc-dur-fast` | `0.12s` | Micro color/border transitions |
| `--pc-dur-med` | `0.16s` | Drawer, popover, and panel transitions |

Every text/background pair above must maintain **>= 4.5:1** WCAG 2.1 contrast across all 3 themes. Test 131 in `scripts/test-frontend.mjs` mathematically enforces this gate on every build.

---

## 3. Reusable UI Primitives & Recipes

### Nested Workspace Page Shell

```html
<div id="example-modal" class="cmd-backdrop ws-page" role="dialog" aria-modal="true" aria-label="Example Workspace">
  <div class="equip-box">
    <div class="equip-hdr">
      <div>
        <div class="ws-title">Page Title</div>
        <div class="ws-sub">Short plain-English summary of what you can do here.</div>
      </div>
      <button type="button" class="pc-back-link" onclick="closeExampleModal()">&larr; Back</button>
    </div>
    <div class="equip-tools">
      <button type="button" class="seg-btn" data-active="true">Overview</button>
      <button type="button" class="seg-btn">History</button>
    </div>
    <div class="equip-list">
      <div class="pc-container">
        <!-- Page content -->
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

### Stat Grid

```html
<div class="pc-stat-grid">
  <div class="insp-card">
    <div class="insp-label">Completed</div>
    <div class="pc-kpi-val" style="color:var(--accent-green);">12</div>
  </div>
  <div class="insp-card">
    <div class="insp-label">Remaining</div>
    <div class="pc-kpi-val">4</div>
  </div>
</div>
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
- **Top Bar Contract:** Exact `30px` tall single-line buttons, custom `.tb-dd-*` popovers (no native OS tooltips on menus), right edge `<= 1024px` at `1024×768` across all 4 combinations (`Simple/Pro × Standard/Large`).
- **Left Navigation Rail:** Maintains **exactly 8 buttons** separated cleanly by `.rail-sep`.
- **Single-Purpose Tabs:** No combined `&` labels in workspace tabs.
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
