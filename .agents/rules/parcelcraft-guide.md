---
trigger: always_on
description: ParcelCraft architecture map, non-negotiable UI/geometry/privacy standards, standard commands, and workspace skills.
---
# ParcelCraft — Architecture & Domain Standards

ParcelCraft is an offline-first, cross-property 3D land modeling, utility mapping, and renovation planning desktop studio (Tauri v2 + Rust + SQLite + single-file WebGL frontend).

## Architecture Map
- `app-src/`: Modular frontend JS/HTML sources (strict load order in `scripts/build-web.mjs`).
- `scripts/build-web.mjs`: Bundles `dist/index.html`, validates every `getElementById("...")` against `shell_template.html`, and enforces the **Zero-Hardcoded-Property Guard**.
- `scripts/test-frontend.mjs`: Automated Node test suite (`121+` groups).
- `src-tauri/`: Rust backend (SQLite workspace DB, backups, EXIF parser, loopback-only local AI client, native PDF deed text extractor, signed Tauri updater).

## Non-Negotiable Quality Standards
1. **Zero Hardcoded Property Data:** Never commit personal names, street addresses, counties, parcel IDs, vendor names, or legacy alias wording into `app-src/`, `src-tauri/`, `scripts/`, or `dist/`.
2. **Light Mode Default & WCAG-AA Contrast:** `<html lang="en" class="light">` is the default first paint. Always use semantic CSS variables (`--background`, `--card`, `--foreground`, `--border`, `--accent-sky`, `--accent-green`, `--accent-amber`, `--accent-red`).
3. **Clean UI & Orientation Rules:**
   - Single-purpose workspace tabs (no combined `&` labels).
   - Direct numeric inputs for budgets/currencies (no clamped sliders).
   - Stacked `<label>` above full-width controls; symmetric vertical padding on `<select>` / `<input>` (never fixed `height` + `padding: 0`).
   - Top-bar controls stay exact `30px` tall, single-line, custom `.tb-dd-*` dropdown popovers with keyboard arrow/Escape navigation (no native OS tooltips on menus), and `<= 1024px` right edge at `1024×768`.
   - Left navigation rail maintains exactly 8 buttons.
4. **Deterministic Geometry First:** Never let AI guess bearings, dimensions, or engineering math. AI may transcribe text from photos/scans; deterministic parsers/calculators generate the geometry.
5. **Durable Design System:** Follow [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) for all 3-theme tokens (`--primary-text` vs `--primary`, `--pc-focus-ring`, `--on-accent-green`, `--danger`/`--danger-foreground`), nested-page primitives, typography floors (`>= 12px`), keyboard invariants, and automated WCAG AA contrast checks.
6. **Human Product Intent & Pixel Purpose:** Every pixel must earn its place based on real human workflow and frequency of use. Put primary focus on the screen's actual job-to-be-done; never reflexively stamp low-frequency utility buttons (like `Export`) into primary headers where users rarely export, and never hide high-frequency tools just to hide things — place controls where people naturally expect them.

## Standard Commands (Windows PowerShell 5.1)
```powershell
$env:PATH = "$env:USERPROFILE\.cargo\bin;C:\Program Files\nodejs;C:\Program Files\Git\cmd;" + $env:PATH
npm.cmd run build:web
npm.cmd test
cargo test --manifest-path src-tauri\Cargo.toml --quiet
```

## Relevant Workspace Skills
- `.agents/skills/parcelcraft-scrum/SKILL.md`: Pull/triage private ERs & sprint stories (when local admin path is configured).
- `.agents/skills/parcelcraft-release/SKILL.md`: End-to-end verification, signed Windows installer build, smoke test, and GitHub release push.
- `.agents/skills/foundry-hq-sync/SKILL.md`: Sync upstream Foundry HQ standards and emit `foundry-hq-checkin-v1` QA receipts.
