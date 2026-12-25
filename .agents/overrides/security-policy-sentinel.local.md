# Local Override — Security & Policy Sentinel (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Offline-First Local Desktop Trust Boundary:** ParcelCraft is a local Tauri v2 desktop application storing per-property SQLite databases on the user's own filesystem (no multi-tenant cloud database).
- **Loopback-Only Local AI Guard:** `is_loopback_endpoint` in `src-tauri/src/local_ai.rs` strictly restricts AI HTTP requests to `http://127.0.0.1:<port>` or `http://localhost:<port>` and blocks remote hosts, credentials-in-URL, and path traversal.
- **Filesystem & Export Hardening:** Enforce `resolve_safe_workspace_file` canonical path containment, `is_safe_open_file_ext` allowlisting, `is_forbidden_export_ext` executable denylisting (`exe`, `bat`, `cmd`, `ps1`, `msi`, `js`, etc.), and `validateExternalRichPackSource` before evaluating external property packs.
- **Signed Auto-Updater:** All release NSIS installers must be signed with minisign (`$env:USERPROFILE\.parcelcraft\updater.key`, never committed or printed).

## ParcelCraft Security & Access-Control Nuances
- **Deferred Sign-In Architecture (`deferred-signin`):** The public web shell renders an isolated local sample draft so prospective users can explore the 5-chapter 3D Feature Overview and sample acreage without an auth wall. Every cloud property read, save, backup snapshot, restore, and account deletion requires a cryptographically verified Firebase ID token (`adminAuth.verifyIdToken` in `server.js` + `request.auth.uid == resource.data.ownerId` in `firestore.rules`).
- **Sign-Out & Cross-Property Purge:** Signing out or switching properties immediately tears down active Firestore listeners and invokes `purgePropertyBrowserCache()` so zero property records, room sketches, or utility schedules remain in memory, `localStorage`, or rendered DOM tables.
- **Zero-Hardcoded-Property Guard:** `scripts/build-web.mjs` scans all `app-src/` modules, `dist/index.html`, and bundled asset filenames to block any personal names, street addresses, parcel IDs, counties, or vendor names from ever entering git.
- **SSRF & Native Export Sandbox:** Local AI endpoints in `src-tauri/src/local_ai.rs` strictly allow `127.0.0.1` / `localhost` loopback URLs only, and `src-tauri/src/lib.rs` blocks executable extensions on file open/export commands.
- **Public Release Repo Note:** `sidburgess/parcelcraft` remains public on GitHub because signed Tauri desktop clients poll `https://github.com/sidburgess/parcelcraft/releases/latest/download/latest.json` without GitHub credentials; never commit tokens, `.env*`, signing keys, or private backlog data into this repository.
