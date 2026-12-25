# Local Override — Reliability & Build Engineer (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Mandatory Pre-Release Gate:** Every change must pass `npm.cmd run build:web` (500+ DOM ID checks + 0 hardcoded property hits), `npm.cmd test` (`121+` frontend test groups), and `cargo test --manifest-path src-tauri\Cargo.toml --quiet` (`34+` Rust unit tests).
- **Version Parity & Smoke Verification:** Keep `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and fallback version in `app-src/tauri_desktop_bridge.js` identical, and verify `parcelcraft.exe` survives the 6-second launch smoke test (`Smoke6sAlive=True`) before tagging a release.

## ParcelCraft Build, Test & Release Pipeline
- **Build-Time Invariant Checks (`scripts/build-web.mjs`):** Fails fast at build time if any `getElementById("...")` is missing from `app-src/shell_template.html`, if any `./renderings/*.webp` asset is missing from `assets/renderings/`, or if the Zero-Hardcoded-Property Guard matches any forbidden token.
- **5 Mandatory Release Gates (`.agents/skills/parcelcraft-release/SKILL.md`):**
  1. `npm run build` (`dist/index.html`, `dist/parcelcraft-cloud.js`, `dist/InterVariable-latin.woff2`, and 11 `dist/renderings/*.webp` plates).
  2. `npm test` (`149 / 149` Node frontend & standards test groups).
  3. `cargo test --manifest-path src-tauri/Cargo.toml --quiet` (`41 / 41` Rust SQLite, backup, EXIF, and loopback AI tests).
  4. `python3 scripts/audit-user-stories.py` (`45 / 45` canonical views against 8 Governance Gates + `13 / 13` headless Chromium E2E journeys).
  5. Live `GET /api/health` probe on Cloud Run (`{"ok":true,"service":"parcelcraft-web","version":"..."}`) + signed GitHub Actions Windows NSIS release (`ParcelCraft_<ver>_x64-setup.exe`, `.sig`, `latest.json`).
