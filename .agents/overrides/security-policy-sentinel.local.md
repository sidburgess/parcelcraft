# Local Override — Security & Policy Sentinel (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Offline-First Local Desktop Trust Boundary:** ParcelCraft is a local Tauri v2 desktop application storing per-property SQLite databases on the user's own filesystem (no multi-tenant cloud database).
- **Loopback-Only Local AI Guard:** `is_loopback_endpoint` in `src-tauri/src/local_ai.rs` strictly restricts AI HTTP requests to `http://127.0.0.1:<port>` or `http://localhost:<port>` and blocks remote hosts, credentials-in-URL, and path traversal.
- **Filesystem & Export Hardening:** Enforce `resolve_safe_workspace_file` canonical path containment, `is_safe_open_file_ext` allowlisting, `is_forbidden_export_ext` executable denylisting (`exe`, `bat`, `cmd`, `ps1`, `msi`, `js`, etc.), and `validateExternalRichPackSource` before evaluating external property packs.
- **Signed Auto-Updater:** All release NSIS installers must be signed with minisign (`$env:USERPROFILE\.parcelcraft\updater.key`, never committed or printed).
