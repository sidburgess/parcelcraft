# ParcelCraft — 3D Land, Utility & Renovation Studio

ParcelCraft is an offline-first, cross-property 3D land modeling, subsurface utility mapping, and renovation planning studio built for rural acreage owners, builders, and stewards. It runs both as a native Windows desktop studio (**Tauri v2 + Rust + SQLite**) and as a cloud-synced web studio (**Node.js 22 + Firebase Auth + Cloud Firestore + Google Cloud Run**).

## Architecture Overview

- **`app-src/`** — Modular frontend JS/HTML sources bundled in deterministic load order into `dist/index.html` by `scripts/build-web.mjs`.
- **`assets/`** — Self-hosted `InterVariable-latin.woff2` variable font and 11 Retina `1120×630` 3D architectural `.webp` plates (`assets/renderings/`).
- **`src-tauri/`** — Rust desktop backend managing isolated per-property SQLite workspaces, external/cloud folder backup mirroring, portable `.zip` archives, EXIF GPS/date parsing, loopback-only local AI (`127.0.0.1`), and Ed25519-signed NSIS desktop updates.
- **`server.js` & `web-cloud/`** — Cloud Run web server and Firebase client bridge enforcing deferred Google Sign-In (`deferred-signin`), cryptographic ID token verification, owner-scoped `firestore.rules`, `firebase-blueprint.json`, per-IP `/api/*` rate limits, and `DELETE /api/account` self-service account/data purge.
- **`docs/DESIGN_SYSTEM.md`** — 3-theme WCAG AA semantic token specification (`Light` default, `Dark`, `High-Contrast`), `Inter` typography rules, and keyboard navigation invariants.

## Build & Verification Runbook

```bash
# 1. Bundle web + cloud runtime (checks all DOM IDs, WebP assets, and Zero-Hardcoded-Property Guard)
npm run build

# 2. Run 149 frontend & open-standards test groups
npm test

# 3. Run 41 Rust SQLite, backup, EXIF, and loopback-AI unit tests
cargo test --manifest-path src-tauri/Cargo.toml --quiet

# 4. Run 45-view 8-Gate Governance Audit & 13 headless Chromium E2E journeys
python3 scripts/audit-user-stories.py

# 5. Probe live or local health endpoint
curl -fsS http://localhost:8080/api/health
```

## Backup, Export & Rollback Plan

1. **Isolated Per-Property Databases & Automatic Safety Snapshots:** Every property is stored in its own isolated SQLite database on Desktop and owner-scoped Firestore document (`properties/{propertyId}`) on Web. Pre-restore and daily backup snapshots are recorded automatically before destructive operations or schema migrations.
2. **External/Cloud Folder Mirroring & 50-Year Portable `.zip` Archives:** `Settings → Backups` mirrors snapshots to a dedicated Google Drive, OneDrive, or USB folder and exports self-contained `.zip` archives bundling SQLite relational views, JSON Schema Draft 2020-12 (`schemaVersion`), GeoJSON boundaries, and media attachments.
3. **Open GIS / 3D / CAD Interchange:** One-click lossless exports to Google Earth (`.kml`), field GPS (`.gpx`), GIS (`.geojson`), 3D viewers (`.glb`, `.obj`), layered US National CAD Standard site plans (`.dxf`), and RFC 5545 calendars (`.ics`).
4. **Self-Service Wipe & Rollback:** `Settings → Privacy` provides a verified wipe completion receipt on Desktop/Web, and `DELETE /api/account` purges all authenticated cloud records on request.

## Foundry HQ Governance (`pull-only-private-lens`)

ParcelCraft pulls versioned persona skills, HQ doctrine, and Golden Modules from **Foundry HQ** while protecting app-specific nuances inside `.agents/overrides/*.local.md` and `.agents/rules/parcelcraft-studio.md`:

```bash
# Pull upstream HQ standards (preserves .agents/overrides/*.local.md)
node .agents/bin/foundry-sync.mjs pull --target . --app parcelcraft

# Emit a source-code-free QA check-in receipt for Foundry HQ Role QA & Audits
node .agents/bin/foundry-sync.mjs checkin --target . --app parcelcraft
```
