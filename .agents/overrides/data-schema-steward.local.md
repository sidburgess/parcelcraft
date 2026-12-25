# Local Override — Data & Schema Steward (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **SQLite Registry & Per-Property Portable DB:** Persist workspace state through `src-tauri/src/db.rs` with WAL/integrity health checks (`get_property_db_health`), automated daily backups (`maybe_run_daily_auto_backup`), retention pruning, and pre-restore diff inspection (`inspect_property_db_backup_diff`).
- **Deterministic Geometry First:** Never let AI invent bearings, parcel coordinates, setbacks, or NEC/structural engineering math. AI may only transcribe verbatim text from deed photos or scanned PDFs; deterministic survey parsers and engineering calculators compute all geometry.

## ParcelCraft Schema, Determinism & Backup Nuances
- **Deterministic Geometry & Engineering Math:** Never allow LLMs/AI to invent bearings, parcel dimensions, NEC load calculations, or URAR appraisal adjustments. AI may only transcribe raw text from photos/PDFs into undoable draft cards; deterministic parsers compute all geometry and math.
- **Immutable Structure UUIDs (`ST-0005`):** Every structure maintains an immutable internal UUID decoupled from human-editable building numbers (`STR-01`, `HSE-01`), cascading renumbering non-destructively across rooms, breaker panels, water lines, and work packages while preserving searchable `Formerly` aliases.
- **Schema Blueprints & Open Standards:**
  - Cloud Firestore entities (`users`, `properties`, `property_backups`) are specified in `firebase-blueprint.json` and enforced identically in `firestore.rules` and `server.js` (with immutable `ownerId` and `createdAt`).
  - Portable property exports publish JSON Schema Draft 2020-12 (`ST-0010`), SQLite read-only relational views, and industry-standard `.kml`, `.gpx`, `.geojson`, `.glb`, `.obj`, `.dxf`, and `.ics` interchange files.
- **Backup & Rollback Guarantees:** Pre-restore and daily safety snapshots run automatically on both Desktop SQLite (with external/cloud folder mirroring in `ST-0014` and 50-year self-contained `.zip` archives) and Cloud Run (`/api/backups` + `pre-restore` snapshot before `/api/backups/restore`).
