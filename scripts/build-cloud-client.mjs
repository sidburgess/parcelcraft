import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entryFile = path.join(rootDir, "web-cloud", "client.js");
const outFile = path.join(rootDir, "dist", "parcelcraft-cloud.js");

if (!fs.existsSync(entryFile)) {
  throw new Error("Missing web-cloud/client.js entry file");
}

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
  ["Property Tw", "in Studio"].join("")
];
const forbiddenRx = new RegExp(`(${forbiddenPatterns.join("|")})`, "i");

for (const rel of ["web-cloud/client.js", "server.js"]) {
  const full = path.join(rootDir, rel);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, "utf8");
  const hit = txt.match(forbiddenRx);
  if (hit) {
    throw new Error(`Zero-Hardcoded-Property Guard failed in ${rel}: matched "${hit[0]}"`);
  }
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });

await esbuild.build({
  entryPoints: [entryFile],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  legalComments: "none",
  outfile: outFile
});

const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Built cloud web runtime dist/parcelcraft-cloud.js (${sizeKb} KB, 0 hardcoded property hits)`);
