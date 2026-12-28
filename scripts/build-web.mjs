import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkgJson = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const appVersion = String(pkgJson.version || "3.5.0");
const srcDir = path.join(rootDir, "app-src");
const distDir = path.join(rootDir, "dist");

const jsOrder = [
  "parcelcraft_engine_textures.js",
  "parcelcraft_interchange_standards.js",
  "parcelcraft_property_manager.js",
  "parcelcraft_gis_import.js",
  "parcelcraft_deed_parser.js",
  "parcelcraft_land_studio.js",
  "parcelcraft_ai_assistant.js",
  "parcelcraft_parametric_world.js",
  "parcelcraft_planner_scenarios.js",
  "parcelcraft_guides_coach.js",
  "parcelcraft_onboarding_ux.js",
  "parcelcraft_startup_whatsnew.js",
  "parcelcraft_visual_studio.js",
  "parcelcraft_dashboard.js",
  "parcelcraft_workspace_shell.js",
  "parcelcraft_history_undo.js",
  "parcelcraft_wbs_portfolio.js",
  "parcelcraft_utilities_studio.js",
  "parcelcraft_field_docs.js",
  "parcelcraft_media_contractor.js",
  "parcelcraft_engineering_cad.js",
  "parcelcraft_3d_overlays.js",
  "parcelcraft_terrain_hydro.js",
  "parcelcraft_webgl_renderer.js",
  "parcelcraft_ux_controller.js",
  "parcelcraft_inspector.js",
  "parcelcraft_scenario_ui.js",
  "parcelcraft_viewport_input.js",
  "parcelcraft_object_tree.js",
  "parcelcraft_clash_verify.js",
  "parcelcraft_equipment_search.js",
  "parcelcraft_scenario_tools.js",
  "parcelcraft_appraisal_plow.js",
  "tauri_desktop_bridge.js"
];

const shell = fs.readFileSync(path.join(srcDir, "shell_template.html"), "utf8");
const fullJs = jsOrder
  .map((f) => fs.readFileSync(path.join(srcDir, f), "utf8"))
  .join("\n");

const themeBtn = `<button id="btn-open-folder" type="button" onclick="if(window.openDriveWorkspaceFolder){window.openDriveWorkspaceFolder();}" class="hdr-btn hdr-icon-btn hide-md" aria-label="Open property folder" title="Open property folder"><svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button><button id="btn-theme-toggle" type="button" onclick="if(window.toggleDesktopTheme){window.toggleDesktopTheme();}else{document.documentElement.classList.toggle('light');sceneDirty=true;requestRender();}" class="hdr-btn hdr-icon-btn hide-sm" aria-label="Switch to Dark theme" title="Switch between Light and Dark theme"><svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>`;

const idMatches = [...fullJs.matchAll(/getElementById\("([a-zA-Z0-9_-]+)"\)/g)].map((m) => m[1]);
const shellPlusInjected = shell.replace("__THEME_BTN__", themeBtn);
const missingIds = idMatches.filter((id) => !shellPlusInjected.includes(`id="${id}"`));
if (missingIds.length > 0) {
  throw new Error(`Missing HTML IDs referenced in JS: ${[...new Set(missingIds)].join(", ")}`);
}

const offlineVars = `<style>
  @font-face {
    font-family: "Inter";
    src: url("./InterVariable-latin.woff2") format("woff2");
    font-weight: 100 900;
    font-style: normal;
    font-display: block;
  }
  :root {
    color-scheme: dark;
    --font-sans: "Inter", "Segoe UI Variable Text", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    --font-mono: ui-monospace, "Cascadia Mono", SFMono-Regular, Consolas, monospace;
    --background: #0c0e12; --foreground: #f2f4f7; --card: #13161c;
    --border: #2c323d; --muted-foreground: #98a2b3; --primary: #f2f4f7; --primary-foreground: #101828;
    --primary-text: #60a5fa; --on-accent-green: #022c22; --pc-focus-ring: #38bdf8;
    --danger: #dc2626; --danger-foreground: #ffffff;
    --accent-sky: #38bdf8; --accent-green: #34d399; --accent-amber: #fbbf24; --accent-red: #f87171;
    --surface-page: #0c0e12; --surface-card: #13161c; --surface-subtle: #1a1e26;
    --surface-sidebar: #0f1116; --sidebar-active: #222834;
    --surface-hover: rgba(255, 255, 255, 0.06); --border-subtle: #262c36;
    --primary-soft: rgba(96, 165, 250, 0.12); --shadow-card: none; --shadow-popover: 0 10px 28px rgba(0, 0, 0, 0.48);
    --status-ok-bg: rgba(16, 185, 129, 0.12); --status-ok-bd: rgba(52, 211, 153, 0.28); --status-ok-fg: #6ee7b7;
    --status-warn-bg: rgba(245, 158, 11, 0.12); --status-warn-bd: rgba(251, 191, 36, 0.28); --status-warn-fg: #fcd34d;
    --status-err-bg: rgba(239, 68, 68, 0.12); --status-err-bd: rgba(248, 113, 113, 0.28); --status-err-fg: #fca5a5;
    --status-muted-bg: rgba(148, 163, 184, 0.10); --status-muted-bd: rgba(148, 163, 184, 0.24); --status-muted-fg: #cbd5e1;
    --pc-space-1: 4px; --pc-space-2: 8px; --pc-space-3: 12px; --pc-space-4: 16px;
    --pc-space-5: 20px; --pc-space-6: 24px; --pc-space-8: 32px;
    --pc-dur-fast: 0.12s; --pc-dur-med: 0.16s;
  }
  html.light {
    color-scheme: light;
    --background: #f2f4f7; --foreground: #101828; --card: #ffffff;
    --border: #d0d5dd; --muted-foreground: #475467; --primary: #182230; --primary-foreground: #ffffff;
    --primary-text: #1d4ed8; --on-accent-green: #ffffff; --pc-focus-ring: #1d4ed8;
    --danger: #b91c1c; --danger-foreground: #ffffff;
    --accent-sky: #0369a1; --accent-green: #047857; --accent-amber: #b45309; --accent-red: #b91c1c;
    --surface-page: #f2f4f7; --surface-card: #ffffff; --surface-subtle: #eef0f4;
    --surface-sidebar: #f9fafb; --sidebar-active: #e4e8ee;
    --surface-hover: rgba(16, 24, 40, 0.05); --border-subtle: #dde2e8;
    --primary-soft: rgba(29, 78, 216, 0.08); --shadow-card: none; --shadow-popover: 0 8px 24px rgba(16, 24, 40, 0.12);
    --status-ok-bg: #ecfdf3; --status-ok-bd: #abefc6; --status-ok-fg: #065f46;
    --status-warn-bg: #fffbeb; --status-warn-bd: #fde68a; --status-warn-fg: #92400e;
    --status-err-bg: #fef2f2; --status-err-bd: #fecaca; --status-err-fg: #991b1b;
    --status-muted-bg: #f2f4f7; --status-muted-bd: #e4e7ec; --status-muted-fg: #475467;
  }
  html.high-contrast {
    color-scheme: dark;
    --background: #000000; --foreground: #ffffff; --card: #0a0f1c;
    --border: #facc15; --muted-foreground: #f1f5f9; --primary: #38bdf8; --primary-foreground: #000000;
    --primary-text: #7dd3fc; --on-accent-green: #000000; --pc-focus-ring: #facc15;
    --danger: #f87171; --danger-foreground: #000000;
    --accent-sky: #38bdf8; --accent-green: #4ade80; --accent-amber: #facc15; --accent-red: #f87171;
    --surface-page: #000000; --surface-card: #0a0f1c; --surface-subtle: #111827;
    --surface-sidebar: #000000; --sidebar-active: #172554;
    --surface-hover: rgba(250, 204, 21, 0.16); --border-subtle: #facc15;
    --primary-soft: rgba(56, 189, 248, 0.22); --shadow-card: none; --shadow-popover: none;
    --status-ok-bg: #0a0f1c; --status-ok-bd: #4ade80; --status-ok-fg: #4ade80;
    --status-warn-bg: #0a0f1c; --status-warn-bd: #facc15; --status-warn-fg: #facc15;
    --status-err-bg: #0a0f1c; --status-err-bd: #f87171; --status-err-fg: #f87171;
    --status-muted-bg: #0a0f1c; --status-muted-bd: #facc15; --status-muted-fg: #ffffff;
  }
</style>`;

const outHtml = shell
  .replace("__HEAD_EXTRA__", offlineVars + `<script>window.__PARCELCRAFT_BUILD_VERSION=${JSON.stringify(appVersion)};</script>`)
  .replaceAll("__APP_VERSION__", appVersion)
  .replace("__THEME_BTN__", themeBtn)
  .replace("__SCRIPT_BODY__", () => fullJs);

// Zero-Hardcoded-Property Guard: forbid any personal/address/property-specific strings
const forbiddenPatterns = [
  ["72", "14"].join(""),
  ["PRP-", "0011"].join(""),
  ["prp", "0011"].join(""),
  ["M-", "66"].join(""),
  ["Mance", "lona"].join(""),
  ["Ant", "rim"].join(""),
  ["Bur", "gess"].join(""),
  ["Duerk", "sen"].join(""),
  ["sid", "bu"].join(""),
  ["Blarney ", "Castle"].join(""),
  ["Great Lakes ", "Energy"].join(""),
  ["Top ", "Notch"].join(""),
  ["Stab-", "Lok"].join(""),
  ["Bl", "dg 4"].join(""),
  ["Bl", "dg 6"].join(""),
  ["48", "x153"].join(""),
  ["Broo", "der"].join(""),
  ["140' Well ", "Borehole"].join(""),
  ["Property Tw", "in Studio"].join(""),
  ["tw", "in"].join("")
];
const forbiddenRx = new RegExp(`(${forbiddenPatterns.join("|")})|\\b${["HD", "NW"].join("")}\\b`, "i");

for (const file of fs.readdirSync(srcDir)) {
  const txt = fs.readFileSync(path.join(srcDir, file), "utf8");
  const m = txt.match(forbiddenRx);
  if (m) {
    throw new Error(`Zero-Hardcoded-Property Guard failed in app-src/${file}: matched "${m[0]}"`);
  }
}
const distHit = outHtml.match(forbiddenRx);
if (distHit) {
  throw new Error(`Zero-Hardcoded-Property Guard failed in dist/index.html: matched "${distHit[0]}"`);
}

fs.mkdirSync(distDir, { recursive: true });
const fontSrc = path.join(rootDir, "assets", "fonts", "InterVariable-latin.woff2");
const fontLicenseSrc = path.join(rootDir, "assets", "fonts", "LICENSE-Inter.txt");
if (!fs.existsSync(fontSrc)) {
  throw new Error("Missing bundled variable font: assets/fonts/InterVariable-latin.woff2");
}
fs.copyFileSync(fontSrc, path.join(distDir, "InterVariable-latin.woff2"));
if (fs.existsSync(fontLicenseSrc)) {
  fs.copyFileSync(fontLicenseSrc, path.join(distDir, "LICENSE-Inter.txt"));
}

const renderingsSrcDir = path.join(rootDir, "assets", "renderings");
const renderingsDistDir = path.join(distDir, "renderings");
if (!fs.existsSync(renderingsSrcDir)) {
  throw new Error("Missing bundled architectural renderings directory: assets/renderings");
}
fs.mkdirSync(renderingsDistDir, { recursive: true });
const bundledRenderings = fs.readdirSync(renderingsSrcDir).filter((f) => f.endsWith(".webp"));
if (bundledRenderings.length === 0) {
  throw new Error("No .webp architectural renderings found in assets/renderings");
}
for (const file of bundledRenderings) {
  if (forbiddenRx.test(file)) {
    throw new Error(`Zero-Hardcoded-Property Guard failed on rendering filename: ${file}`);
  }
  fs.copyFileSync(path.join(renderingsSrcDir, file), path.join(renderingsDistDir, file));
}
const referencedRenderings = [...new Set([...fullJs.matchAll(/\.\/renderings\/([a-z0-9_-]+\.webp)/g)].map((m) => m[1]))];
const missingRenderings = referencedRenderings.filter((f) => !bundledRenderings.includes(f));
if (missingRenderings.length > 0) {
  throw new Error(`Missing bundled rendering files referenced in JS: ${missingRenderings.join(", ")}`);
}

fs.writeFileSync(path.join(distDir, "index.html"), outHtml, "utf8");
console.log(`Built desktop frontend dist/index.html (${(Buffer.byteLength(outHtml, "utf8") / 1024).toFixed(1)} KB + InterVariable-latin.woff2 + ${bundledRenderings.length} WebP renderings, ${idMatches.length} DOM ID refs checked, 0 hardcoded property hits)`);
