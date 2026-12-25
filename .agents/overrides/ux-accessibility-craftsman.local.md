# Local Override — UX & Accessibility Craftsman (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Light Mode Default & WCAG-AA Semantic Tokens:** Default `<html lang="en" class="light">` on first paint and use `--background`, `--card`, `--foreground`, `--border`, `--accent-sky`, `--accent-green`, `--accent-amber`, and `--accent-red`.
- **Clean Layout & WAI-ARIA Controls:** Single-purpose tabs (never combined `&` titles), direct numeric currency inputs (no clamped sliders), stacked `<label>` above symmetric-padded controls, 8 left-rail buttons, and `30px` top-bar `.tb-dd-*` listbox popovers with full `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Escape` keyboard navigation fitting `<= 1024px` at `1024×768`.

## ParcelCraft Design System & WCAG 2.2 Invariants (`docs/DESIGN_SYSTEM.md`)
- **3-Theme Semantic Contract (`html.light` Default):** First paint is always Light Mode (`<html lang="en" class="light">`), with full WCAG AA (>= 4.5:1) contrast verified programmatically across Light, Dark, and High-Contrast themes.
- **Typography Architecture:** Self-hosted `Inter` variable font, strict `>= 12px` DOM font-size floor, weights restricted to `400 / 500 / 600` (never `700`/`bold`), and `tabular-nums` on measurements, coordinates, and currency figures.
- **Spatial & Navigation Discipline:**
  - Maximum 2-level OOUX workspace hierarchy across an exact 8-button left navigation rail (`Home`, `3D View`, `Property`, `Projects`, `Utilities`, `Library`, `Help`, `Settings`).
  - Top-bar controls remain exact `30px` tall with `<= 1024px` right edge at `1024×768` across Standard and Large text scales.
  - Single-purpose workspace tabs (zero `&` labels), stacked `<label>` above full-width controls, direct numeric dollar inputs, and zero decorative emojis or `+ ` button prefixes.
- **Onboarding & Visual Craft:** Pre-setup 5-chapter Startup Feature Overview and top-bar What's New Notification Center use studio `16:9` 3D architectural `.webp` plates paired with theme-native `Inter` `.pc-render-pill` badges, skippable anytime and re-launchable from `Settings → General`.
