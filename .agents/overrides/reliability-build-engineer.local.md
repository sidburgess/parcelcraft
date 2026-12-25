# Local Override — Reliability & Build Engineer (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Mandatory Pre-Release Gate:** Every change must pass `npm.cmd run build:web` (500+ DOM ID checks + 0 hardcoded property hits), `npm.cmd test` (`121+` frontend test groups), and `cargo test --manifest-path src-tauri\Cargo.toml --quiet` (`34+` Rust unit tests).
- **Version Parity & Smoke Verification:** Keep `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and fallback version in `app-src/tauri_desktop_bridge.js` identical, and verify `parcelcraft.exe` survives the 6-second launch smoke test (`Smoke6sAlive=True`) before tagging a release.
