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
  "parcelcraft_property_manager.js",
  "parcelcraft_gis_import.js",
  "parcelcraft_deed_parser.js",
  "parcelcraft_land_studio.js",
  "parcelcraft_ai_assistant.js",
  "parcelcraft_parametric_world.js",
  "parcelcraft_planner_scenarios.js",
  "parcelcraft_guides_coach.js",
  "parcelcraft_onboarding_ux.js",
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
  "parcelcraft_scenario_ui.js",
  "parcelcraft_viewport_input.js",
  "parcelcraft_object_tree.js",
  "parcelcraft_clash_verify.js",
  "parcelcraft_equipment_search.js",
  "parcelcraft_scenario_tools.js",
  "tauri_desktop_bridge.js"
];

const shell = fs.readFileSync(path.join(srcDir, "shell_template.html"), "utf8");
const fullJs = jsOrder
  .map((f) => fs.readFileSync(path.join(srcDir, f), "utf8"))
  .join("\n");

const themeBtn = `<button type="button" onclick="if(window.openDriveWorkspaceFolder){window.openDriveWorkspaceFolder();}" class="hdr-btn hide-md" title="Open Active Property Workspace Folder">Folder</button><button id="btn-theme-toggle" type="button" onclick="if(window.toggleDesktopTheme){window.toggleDesktopTheme();}else{const isL=document.documentElement.classList.toggle('light');this.textContent=isL?'Dark':'Light';sceneDirty=true;requestRender();}" class="hdr-btn hide-sm" title="Switch between Light and Dark theme">Dark</button>`;

const idMatches = [...fullJs.matchAll(/getElementById\("([a-zA-Z0-9_-]+)"\)/g)].map((m) => m[1]);
const shellPlusInjected = shell.replace("__THEME_BTN__", themeBtn);
const missingIds = idMatches.filter((id) => !shellPlusInjected.includes(`id="${id}"`));
if (missingIds.length > 0) {
  throw new Error(`Missing HTML IDs referenced in JS: ${[...new Set(missingIds)].join(", ")}`);
}

const offlineVars = `<style>
  :root {
    color-scheme: dark;
    --background: #0b1120; --foreground: #f8fafc; --card: #111827;
    --border: #334155; --muted-foreground: #cbd5e1; --primary: #2563eb; --primary-foreground: #ffffff;
    --primary-text: #60a5fa; --on-accent-green: #022c22; --pc-focus-ring: #38bdf8;
    --danger: #dc2626; --danger-foreground: #ffffff;
    --accent-sky: #38bdf8; --accent-green: #34d399; --accent-amber: #fbbf24; --accent-red: #f87171;
    --surface-page: #0d1117; --surface-card: #161b22; --surface-subtle: #1c2128;
    --surface-hover: rgba(148, 163, 184, 0.10); --border-subtle: #30363d;
    --primary-soft: rgba(56, 189, 248, 0.14); --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.28);
    --pc-space-1: 4px; --pc-space-2: 8px; --pc-space-3: 12px; --pc-space-4: 16px;
    --pc-space-5: 20px; --pc-space-6: 24px; --pc-space-8: 32px;
    --pc-dur-fast: 0.12s; --pc-dur-med: 0.16s;
  }
  html.light {
    color-scheme: light;
    --background: #f8fafc; --foreground: #0f172a; --card: #ffffff;
    --border: #cbd5e1; --muted-foreground: #475569; --primary: #2563eb; --primary-foreground: #ffffff;
    --primary-text: #1d4ed8; --on-accent-green: #ffffff; --pc-focus-ring: #1d4ed8;
    --danger: #b91c1c; --danger-foreground: #ffffff;
    --accent-sky: #0369a1; --accent-green: #047857; --accent-amber: #b45309; --accent-red: #b91c1c;
    --surface-page: #f6f8fa; --surface-card: #ffffff; --surface-subtle: #f1f5f9;
    --surface-hover: rgba(15, 23, 42, 0.05); --border-subtle: #d8dee4;
    --primary-soft: rgba(37, 99, 235, 0.10); --shadow-card: 0 1px 2px rgba(15, 23, 42, 0.05);
  }
  html.high-contrast {
    color-scheme: dark;
    --background: #000000; --foreground: #ffffff; --card: #0a0f1c;
    --border: #facc15; --muted-foreground: #f1f5f9; --primary: #38bdf8; --primary-foreground: #000000;
    --primary-text: #7dd3fc; --on-accent-green: #000000; --pc-focus-ring: #facc15;
    --danger: #f87171; --danger-foreground: #000000;
    --accent-sky: #38bdf8; --accent-green: #4ade80; --accent-amber: #facc15; --accent-red: #f87171;
    --surface-page: #000000; --surface-card: #0a0f1c; --surface-subtle: #111827;
    --surface-hover: rgba(250, 204, 21, 0.16); --border-subtle: #facc15;
    --primary-soft: rgba(56, 189, 248, 0.22); --shadow-card: none;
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
fs.writeFileSync(path.join(distDir, "index.html"), outHtml, "utf8");
console.log(`Built desktop frontend dist/index.html (${(Buffer.byteLength(outHtml, "utf8") / 1024).toFixed(1)} KB, ${idMatches.length} DOM ID refs checked, 0 hardcoded property hits)`);
