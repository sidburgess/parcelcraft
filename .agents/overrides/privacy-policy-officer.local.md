# Local Override — Privacy & Policy Officer (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Zero Hardcoded Property Data:** Enforce `scripts/build-web.mjs` and `scripts/test-frontend.mjs` guards preventing any personal names, street addresses, counties, parcel IDs, vendor names, or legacy alias strings from entering `app-src/`, `src-tauri/`, `scripts/`, or `dist/`.
- **Private Admin Hub Isolation:** Keep `.agents/rules/local-admin-path.md` gitignored and never copy raw Enhancement Requests or private backlog files into this public repository.
- **Zero Cloud Telemetry:** ParcelCraft operates 100% offline by default (optional user-triggered OpenStreetMap Nominatim lookup and GitHub Release updater check only) with full self-service property registration removal and portable JSON/SQLite export.

## ParcelCraft Privacy & Data-Minimization Nuances
- **Per-Parcel Isolation:** Each property workspace lives in its own isolated SQLite file on Desktop and its own owner-scoped Firestore document (`properties/{propertyId}`) on Cloud Run Web, preventing cross-property PII or record bleed.
- **Self-Service Wipe & Account Deletion:**
  - In-app `Settings → Privacy` provides a verified personal-data wipe flow with an itemized completion receipt (`ST-0013`) that clears workspace databases, temporary caches, and browser storage.
  - Cloud Run `server.js` exposes `DELETE /api/account` (verified via Firebase ID token) to permanently purge all caller-owned `properties`, `property_backups`, and `users/{uid}` records.
- **Contractor Bid Packet Privacy Guard:** Printable contractor scope-of-work packets automatically redact private owner budget ceilings and appraisal figures unless explicitly opted in.
- **Zero Third-Party Ad/Tracking SDKs:** ParcelCraft bundles its `Inter` variable font and 3D `.webp` renderings offline with zero third-party analytics trackers.
