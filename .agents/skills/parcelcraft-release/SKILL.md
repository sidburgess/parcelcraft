---
name: parcelcraft-release
description: Use when building, verifying, signing, tagging, or releasing a new ParcelCraft version.
---

# ParcelCraft Release Checklist

## Pre-Release Verification (All Must Pass)
1. **Bump Version:** Update version identically in `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and fallback version in `app-src/tauri_desktop_bridge.js`.
2. **Web Build + Tests:**
   ```powershell
   $env:PATH = "$env:USERPROFILE\.cargo\bin;C:\Program Files\nodejs;C:\Program Files\Git\cmd;" + $env:PATH
   npm.cmd run build:web
   npm.cmd test
   cargo test --manifest-path src-tauri\Cargo.toml --quiet
   ```
   Confirm `0 hardcoded property hits`, all JS groups pass, and all Rust tests pass.
3. **Live Visual Verification:** Serve `dist/` briefly on `127.0.0.1`, inspect affected screens in Light Mode (and `1024×768` if top-bar/layout changed) via browser subagent, visually inspect screenshots via `read_file`, confirm `0` console/page errors, then kill the server and remove scratch scripts.

## Signed Build & Release
4. **Signed NSIS Installer:** Load `$env:USERPROFILE\.parcelcraft\updater.key` into `$env:TAURI_SIGNING_PRIVATE_KEY` (empty password; never print or copy the key) and run `npm.cmd run tauri build`.
5. **6-Second Smoke Test:** Launch `src-tauri\target\release\parcelcraft.exe`, confirm alive after 6 seconds (`Smoke6sAlive=True`), and stop cleanly.
6. **Commit, Tag & Push:** Run `git status --short` (confirm `.agents/rules/local-admin-path.md` is NOT listed!), commit, tag `vX.Y.Z`, and push `origin master` and `origin vX.Y.Z`.
