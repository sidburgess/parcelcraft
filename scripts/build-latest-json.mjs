import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const conf = JSON.parse(fs.readFileSync(path.join(rootDir, "src-tauri", "tauri.conf.json"), "utf8"));
const version = String(conf.version || "3.5.0");
const nsisDir = path.join(rootDir, "src-tauri", "target", "release", "bundle", "nsis");
const installerName = `ParcelCraft_${version}_x64-setup.exe`;
const sigPath = path.join(nsisDir, `${installerName}.sig`);
if (!fs.existsSync(sigPath)) {
  throw new Error(`Missing updater signature file: ${sigPath}`);
}

const signature = fs.readFileSync(sigPath, "utf8").trim();
const endpointUrl = String(conf?.plugins?.updater?.endpoints?.[0] || "");
const downloadBase = endpointUrl.replace(/\/latest\.json$/, "");
const downloadUrl = `${downloadBase}/${installerName}`;

const manifest = {
  version,
  notes: `ParcelCraft v${version} signed Windows release`,
  pub_date: new Date().toISOString(),
  platforms: {
    "windows-x86_64": {
      signature,
      url: downloadUrl
    }
  }
};

const outPath = path.join(nsisDir, "latest.json");
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2), "utf8");
console.log(`Wrote signed updater manifest ${outPath} (v${version} -> ${downloadUrl})`);
