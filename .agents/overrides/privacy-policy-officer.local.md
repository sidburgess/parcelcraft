# Local Override — Privacy & Policy Officer (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Zero Hardcoded Property Data:** Enforce `scripts/build-web.mjs` and `scripts/test-frontend.mjs` guards preventing any personal names, street addresses, counties, parcel IDs, vendor names, or legacy alias strings from entering `app-src/`, `src-tauri/`, `scripts/`, or `dist/`.
- **Private Admin Hub Isolation:** Keep `.agents/rules/local-admin-path.md` gitignored and never copy raw Enhancement Requests or private backlog files into this public repository.
- **Zero Cloud Telemetry:** ParcelCraft operates 100% offline by default (optional user-triggered OpenStreetMap Nominatim lookup and GitHub Release updater check only) with full self-service property registration removal and portable JSON/SQLite export.
