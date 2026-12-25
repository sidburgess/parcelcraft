# Local Override — Data & Schema Steward (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **SQLite Registry & Per-Property Portable DB:** Persist workspace state through `src-tauri/src/db.rs` with WAL/integrity health checks (`get_property_db_health`), automated daily backups (`maybe_run_daily_auto_backup`), retention pruning, and pre-restore diff inspection (`inspect_property_db_backup_diff`).
- **Deterministic Geometry First:** Never let AI invent bearings, parcel coordinates, setbacks, or NEC/structural engineering math. AI may only transcribe verbatim text from deed photos or scanned PDFs; deterministic survey parsers and engineering calculators compute all geometry.
