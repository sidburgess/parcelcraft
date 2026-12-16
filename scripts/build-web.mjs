import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(rootDir, "twin-src");
const distDir = path.join(rootDir, "dist");

const jsOrder = [
  "photo_lenses.js",
  "gis_data_constants.js",
  "twin_engine_textures.js",
  "twin_mep_systems.js",
  "twin_scene_builder.js",
  "twin_planner_scenarios.js",
  "twin_ux_controller.js",
  "twin_guides_coach.js",
  "twin_wbs_portfolio.js",
  "twin_utilities_studio.js",
  "twin_field_docs.js",
  "twin_engineering_cad.js",
  "tauri_desktop_bridge.js"
];

const b64 = fs.readFileSync(path.join(srcDir, "ground_b64.txt"), "utf8").trim();
const shell = fs.readFileSync(path.join(srcDir, "twin_shell_template.html"), "utf8");
const fullJs = jsOrder
  .map((f) => fs.readFileSync(path.join(srcDir, f), "utf8"))
  .join("\n")
  .replace("__GROUND_B64__", b64);

const idMatches = [...fullJs.matchAll(/getElementById\("([a-zA-Z0-9_-]+)"\)/g)].map((m) => m[1]);
const missingIds = idMatches.filter((id) => !shell.includes(`id="${id}"`));
if (missingIds.length > 0) {
  throw new Error(`Missing HTML IDs referenced in JS: ${[...new Set(missingIds)].join(", ")}`);
}

const offlineVars = `<style>
  :root {
    --background: #0b1120; --foreground: #f8fafc; --card: #111827;
    --border: #334155; --muted-foreground: #94a3b8; --primary: #2563eb; --primary-foreground: #ffffff;
  }
  html.light {
    --background: #f1f5f9; --foreground: #0f172a; --card: #ffffff;
    --border: #cbd5e1; --muted-foreground: #475569; --primary: #2563eb; --primary-foreground: #ffffff;
  }
</style>`;

const themeBtn = `<button onclick="if(window.openDriveWorkspaceFolder){window.openDriveWorkspaceFolder();}" class="hdr-btn hide-md" title="Open PRP-0011 Google Drive Folder">Drive</button><button onclick="if(window.toggleDesktopTheme){window.toggleDesktopTheme();}else{document.documentElement.classList.toggle('light');sceneDirty=true;requestRender();}" class="hdr-btn hide-sm" title="Switch Light / Dark Theme">Theme</button>`;

const outHtml = shell
  .replace("__HEAD_EXTRA__", offlineVars)
  .replace("__THEME_BTN__", themeBtn)
  .replace("__SCRIPT_BODY__", () => fullJs);

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(path.join(distDir, "index.html"), outHtml, "utf8");
console.log(`Built desktop frontend dist/index.html (${(Buffer.byteLength(outHtml, "utf8") / 1024).toFixed(1)} KB, ${idMatches.length} DOM ID refs checked)`);
