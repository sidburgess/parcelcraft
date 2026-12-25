use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RegisteredProperty {
    pub id: String,
    pub code: String,
    pub name: String,
    pub address: String,
    pub workspace_path: String,
    pub db_path: String,
    pub last_opened_at: u64,
    pub created_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PropertyProfile {
    #[serde(default = "default_profile_code")]
    pub code: String,
    #[serde(default = "default_profile_name")]
    pub name: String,
    #[serde(default)]
    pub address: String,
    #[serde(default)]
    pub municipality: String,
    #[serde(default)]
    pub parcel_id: String,
    #[serde(default = "default_acreage")]
    pub acreage: f64,
    #[serde(default = "default_datum_label")]
    pub datum_label: String,
    #[serde(default)]
    pub datum_elev_ft: f64,
    #[serde(default = "default_latitude")]
    pub latitude_deg: f64,
    #[serde(default = "default_lot_dim")]
    pub lot_width_ft: f64,
    #[serde(default = "default_lot_dim")]
    pub lot_depth_ft: f64,
    #[serde(default = "default_snow")]
    pub climate_snow_psf: f64,
    #[serde(default = "default_frost")]
    pub climate_frost_in: f64,
    #[serde(default = "default_ff_start")]
    pub frost_free_start_month: i64,
    #[serde(default = "default_ff_end")]
    pub frost_free_end_month: i64,
    #[serde(default)]
    pub utility_electric: String,
    #[serde(default)]
    pub utility_fuel: String,
    #[serde(default)]
    pub utility_water: String,
    #[serde(default)]
    pub safety_notes: String,
    #[serde(default = "default_scene_mode")]
    pub scene_mode: String,
    #[serde(default)]
    pub aerial_b64: String,
    #[serde(default)]
    pub soil_primary: String,
    #[serde(default)]
    pub soil_secondary: String,
    #[serde(default)]
    pub soil_notes: String,
    #[serde(default)]
    pub legal_setbacks: String,
    #[serde(default)]
    pub legal_description: String,
    #[serde(default)]
    pub mineral_lease_notes: String,
    #[serde(default)]
    pub well_specs: String,
    #[serde(default)]
    pub septic_specs: String,
    #[serde(default)]
    pub fuel_specs: String,
    #[serde(default)]
    pub access_driveway_notes: String,
    #[serde(default)]
    pub owners: String,
    #[serde(default)]
    pub acquired_date: String,
    #[serde(default)]
    pub prior_owners: String,
    #[serde(default)]
    pub plss_legal: String,
    #[serde(default)]
    pub mineral_rights_fraction: String,
    #[serde(default)]
    pub royalty_operator: String,
    #[serde(default)]
    pub royalty_owner_id: String,
    #[serde(default)]
    pub royalty_interest: String,
    #[serde(default)]
    pub royalty_monthly_est: f64,
    #[serde(default)]
    pub property_tax_est: f64,
    #[serde(default)]
    pub insurance_carrier: String,
    #[serde(default)]
    pub telecom_providers: String,
    #[serde(default)]
    pub origin_lat: Option<f64>,
    #[serde(default)]
    pub origin_lon: Option<f64>,
    #[serde(default)]
    pub north_declination_deg: f64,
    #[serde(default = "default_crs_epsg")]
    pub crs_epsg: String,
    #[serde(default)]
    pub appraisal_json: String,
    #[serde(default)]
    pub plow_marker_json: String,
    #[serde(default)]
    pub updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct PropertyProfileExtra {
    #[serde(default)]
    soil_primary: String,
    #[serde(default)]
    soil_secondary: String,
    #[serde(default)]
    soil_notes: String,
    #[serde(default)]
    legal_setbacks: String,
    #[serde(default)]
    legal_description: String,
    #[serde(default)]
    mineral_lease_notes: String,
    #[serde(default)]
    well_specs: String,
    #[serde(default)]
    septic_specs: String,
    #[serde(default)]
    fuel_specs: String,
    #[serde(default)]
    access_driveway_notes: String,
    #[serde(default)]
    owners: String,
    #[serde(default)]
    acquired_date: String,
    #[serde(default)]
    prior_owners: String,
    #[serde(default)]
    plss_legal: String,
    #[serde(default)]
    mineral_rights_fraction: String,
    #[serde(default)]
    royalty_operator: String,
    #[serde(default)]
    royalty_owner_id: String,
    #[serde(default)]
    royalty_interest: String,
    #[serde(default)]
    royalty_monthly_est: f64,
    #[serde(default)]
    property_tax_est: f64,
    #[serde(default)]
    insurance_carrier: String,
    #[serde(default)]
    telecom_providers: String,
    #[serde(default)]
    origin_lat: Option<f64>,
    #[serde(default)]
    origin_lon: Option<f64>,
    #[serde(default)]
    north_declination_deg: f64,
    #[serde(default = "default_crs_epsg")]
    crs_epsg: String,
    #[serde(default)]
    appraisal_json: String,
    #[serde(default)]
    plow_marker_json: String,
}

fn default_profile_code() -> String { "PROP-01".to_string() }
fn default_profile_name() -> String { "New Property".to_string() }
fn default_acreage() -> f64 { 0.92 }
fn default_datum_label() -> String { "FIN. GR. EL. 0'-0\" = Local Site Benchmark".to_string() }
fn default_latitude() -> f64 { 40.0 }
fn default_lot_dim() -> f64 { 200.0 }
fn default_snow() -> f64 { 35.0 }
fn default_frost() -> f64 { 36.0 }
fn default_ff_start() -> i64 { 4 }
fn default_ff_end() -> i64 { 10 }
fn default_scene_mode() -> String { "parametric".to_string() }
fn default_crs_epsg() -> String { "EPSG:4326".to_string() }

impl Default for PropertyProfile {
    fn default() -> Self {
        Self {
            code: default_profile_code(),
            name: default_profile_name(),
            address: String::new(),
            municipality: String::new(),
            parcel_id: String::new(),
            acreage: default_acreage(),
            datum_label: default_datum_label(),
            datum_elev_ft: 0.0,
            latitude_deg: default_latitude(),
            lot_width_ft: default_lot_dim(),
            lot_depth_ft: default_lot_dim(),
            climate_snow_psf: default_snow(),
            climate_frost_in: default_frost(),
            frost_free_start_month: default_ff_start(),
            frost_free_end_month: default_ff_end(),
            utility_electric: String::new(),
            utility_fuel: String::new(),
            utility_water: String::new(),
            safety_notes: String::new(),
            scene_mode: default_scene_mode(),
            aerial_b64: String::new(),
            soil_primary: String::new(),
            soil_secondary: String::new(),
            soil_notes: String::new(),
            legal_setbacks: String::new(),
            legal_description: String::new(),
            mineral_lease_notes: String::new(),
            well_specs: String::new(),
            septic_specs: String::new(),
            fuel_specs: String::new(),
            access_driveway_notes: String::new(),
            owners: String::new(),
            acquired_date: String::new(),
            prior_owners: String::new(),
            plss_legal: String::new(),
            mineral_rights_fraction: String::new(),
            royalty_operator: String::new(),
            royalty_owner_id: String::new(),
            royalty_interest: String::new(),
            royalty_monthly_est: 0.0,
            property_tax_est: 0.0,
            insurance_carrier: String::new(),
            telecom_providers: String::new(),
            origin_lat: None,
            origin_lon: None,
            north_declination_deg: 0.0,
            crs_epsg: default_crs_epsg(),
            appraisal_json: String::new(),
            plow_marker_json: String::new(),
            updated_at: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PropertyStructure {
    pub id: String,
    #[serde(default)]
    pub uuid: String,
    #[serde(default)]
    pub code: String,
    #[serde(default)]
    pub building_number: Option<i64>,
    #[serde(default)]
    pub former_codes: Vec<String>,
    pub name: String,
    #[serde(default = "default_struct_cat")]
    pub category: String,
    #[serde(default)]
    pub x_ft: f64,
    #[serde(default)]
    pub y_ft: f64,
    #[serde(default)]
    pub z_ft: f64,
    #[serde(default = "default_struct_w")]
    pub width_ft: f64,
    #[serde(default = "default_struct_l")]
    pub length_ft: f64,
    #[serde(default = "default_struct_eave")]
    pub eave_ft: f64,
    #[serde(default = "default_struct_ridge")]
    pub ridge_ft: f64,
    #[serde(default)]
    pub rot_deg: f64,
    #[serde(default = "default_roof_type")]
    pub roof_type: String,
    #[serde(default = "default_wall_color")]
    pub wall_color: String,
    #[serde(default = "default_roof_color")]
    pub roof_color: String,
    #[serde(default = "default_floor_type")]
    pub floor_type: String,
    #[serde(default)]
    pub has_basement: bool,
    #[serde(default = "default_bsmt_depth")]
    pub basement_depth_ft: f64,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub meta_json: String,
}

pub fn generate_structure_uuid(seed_id: &str) -> String {
    let mut h1: u64 = 0xcbf2_9ce4_8422_2325;
    let mut h2: u64 = 0x8422_2325_cbf2_9ce4;
    for (idx, b) in seed_id.as_bytes().iter().enumerate() {
        h1 ^= (*b as u64).wrapping_add(idx as u64);
        h1 = h1.wrapping_mul(0x0000_0100_0000_01b3);
        h2 ^= (*b as u64).rotate_left((idx % 31) as u32);
        h2 = h2.wrapping_mul(0x9e37_79b9_7f4a_7c15);
    }
    let versioned_hi = (h1 & 0xFFFF_FFFF_0FFF_FFFF) | 0x0000_0000_4000_0000;
    let variant_lo = (h2 & 0x3FFF_FFFF_FFFF_FFFF) | 0x8000_0000_0000_0000;
    format!(
        "{:08x}-{:04x}-{:04x}-{:04x}-{:012x}",
        (versioned_hi >> 32) as u32,
        ((versioned_hi >> 16) & 0xFFFF) as u16,
        (versioned_hi & 0xFFFF) as u16,
        (variant_lo >> 48) as u16,
        variant_lo & 0x0000_FFFF_FFFF_FFFF
    )
}

fn default_struct_cat() -> String { "Residence".to_string() }
fn default_struct_w() -> f64 { 28.0 }
fn default_struct_l() -> f64 { 40.0 }
fn default_struct_eave() -> f64 { 9.0 }
fn default_struct_ridge() -> f64 { 15.0 }
fn default_roof_type() -> String { "gable".to_string() }
fn default_wall_color() -> String { "#e2e8f0".to_string() }
fn default_roof_color() -> String { "#334155".to_string() }
fn default_floor_type() -> String { "slab".to_string() }
fn default_bsmt_depth() -> f64 { 8.0 }

pub fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn registry_db_path_default() -> PathBuf {
    let base = std::env::var("APPDATA")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("ParcelCraft").join("registry.db")
}

pub fn resolve_property_db_path(workspace: &Path) -> PathBuf {
    let model_dir = workspace.join("07 - 3D Model & Plans");
    if model_dir.is_dir() {
        model_dir.join("parcelcraft.db")
    } else {
        workspace.join("parcelcraft.db")
    }
}

pub fn open_registry_db(path: &Path) -> Result<Connection, String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating registry dir {}: {e}", parent.display()))?;
    }
    let conn = Connection::open(path)
        .map_err(|e| format!("Failed opening registry db {}: {e}", path.display()))?;
    conn.execute_batch(
        "PRAGMA busy_timeout=5000;
         PRAGMA journal_mode=WAL;
         PRAGMA synchronous=NORMAL;
         PRAGMA temp_store=MEMORY;
         PRAGMA cache_size=-16000;
         PRAGMA foreign_keys=ON;
         CREATE TABLE IF NOT EXISTS app_preferences (
           key TEXT PRIMARY KEY,
           value TEXT NOT NULL
         );
         CREATE TABLE IF NOT EXISTS properties (
           id TEXT PRIMARY KEY,
           code TEXT NOT NULL,
           name TEXT NOT NULL,
           address TEXT NOT NULL DEFAULT '',
           workspace_path TEXT NOT NULL UNIQUE,
           db_path TEXT NOT NULL,
           last_opened_at INTEGER NOT NULL,
           created_at INTEGER NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_properties_last_opened ON properties(last_opened_at DESC);",
    )
    .map_err(|e| format!("Failed initializing registry schema: {e}"))?;
    Ok(conn)
}

pub fn open_property_db(db_path: &Path) -> Result<Connection, String> {
    if let Some(parent) = db_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating property db dir {}: {e}", parent.display()))?;
    }
    let conn = Connection::open(db_path)
        .map_err(|e| format!("Failed opening property db {}: {e}", db_path.display()))?;
    conn.execute_batch(
        "PRAGMA busy_timeout=5000;
         PRAGMA journal_mode=WAL;
         PRAGMA synchronous=NORMAL;
         PRAGMA temp_store=MEMORY;
         PRAGMA cache_size=-16000;
         PRAGMA foreign_keys=ON;
         CREATE TABLE IF NOT EXISTS property_profile (
           id INTEGER PRIMARY KEY CHECK (id = 1),
           code TEXT NOT NULL,
           name TEXT NOT NULL,
           address TEXT NOT NULL DEFAULT '',
           municipality TEXT NOT NULL DEFAULT '',
           parcel_id TEXT NOT NULL DEFAULT '',
           acreage REAL NOT NULL DEFAULT 0.92,
           datum_label TEXT NOT NULL DEFAULT '',
           datum_elev_ft REAL NOT NULL DEFAULT 0.0,
           latitude_deg REAL NOT NULL DEFAULT 40.0,
           lot_width_ft REAL NOT NULL DEFAULT 200.0,
           lot_depth_ft REAL NOT NULL DEFAULT 200.0,
           climate_snow_psf REAL NOT NULL DEFAULT 35.0,
           climate_frost_in REAL NOT NULL DEFAULT 36.0,
           frost_free_start_month INTEGER NOT NULL DEFAULT 4,
           frost_free_end_month INTEGER NOT NULL DEFAULT 10,
           utility_electric TEXT NOT NULL DEFAULT '',
           utility_fuel TEXT NOT NULL DEFAULT '',
           utility_water TEXT NOT NULL DEFAULT '',
           safety_notes TEXT NOT NULL DEFAULT '',
           scene_mode TEXT NOT NULL DEFAULT 'parametric',
           aerial_b64 TEXT NOT NULL DEFAULT '',
           extra_json TEXT NOT NULL DEFAULT '{}',
           updated_at INTEGER NOT NULL DEFAULT 0
         );
         CREATE TABLE IF NOT EXISTS structures (
           id TEXT PRIMARY KEY,
           uuid TEXT NOT NULL DEFAULT '',
           code TEXT NOT NULL DEFAULT '',
           building_number INTEGER,
           former_codes_json TEXT NOT NULL DEFAULT '[]',
           name TEXT NOT NULL,
           category TEXT NOT NULL DEFAULT 'Residence',
           x_ft REAL NOT NULL DEFAULT 0.0,
           y_ft REAL NOT NULL DEFAULT 0.0,
           z_ft REAL NOT NULL DEFAULT 0.0,
           width_ft REAL NOT NULL DEFAULT 28.0,
           length_ft REAL NOT NULL DEFAULT 40.0,
           eave_ft REAL NOT NULL DEFAULT 9.0,
           ridge_ft REAL NOT NULL DEFAULT 15.0,
           rot_deg REAL NOT NULL DEFAULT 0.0,
           roof_type TEXT NOT NULL DEFAULT 'gable',
           wall_color TEXT NOT NULL DEFAULT '#e2e8f0',
           roof_color TEXT NOT NULL DEFAULT '#334155',
           floor_type TEXT NOT NULL DEFAULT 'slab',
           has_basement INTEGER NOT NULL DEFAULT 0,
           basement_depth_ft REAL NOT NULL DEFAULT 8.0,
           notes TEXT NOT NULL DEFAULT '',
           meta_json TEXT NOT NULL DEFAULT '{}'
         );
         CREATE TABLE IF NOT EXISTS scenarios (
           id TEXT PRIMARY KEY,
           name TEXT NOT NULL,
           locked INTEGER NOT NULL DEFAULT 0,
           target_id TEXT NOT NULL DEFAULT '',
           desc TEXT NOT NULL DEFAULT '',
           focus_json TEXT NOT NULL DEFAULT '{}',
           demolished_ids_json TEXT NOT NULL DEFAULT '[]',
           elements_json TEXT NOT NULL DEFAULT '[]',
           updated_at INTEGER NOT NULL DEFAULT 0
         );
         CREATE TABLE IF NOT EXISTS kv_collections (
           ns TEXT NOT NULL,
           record_id TEXT NOT NULL,
           payload_json TEXT NOT NULL,
           updated_at INTEGER NOT NULL DEFAULT 0,
           PRIMARY KEY (ns, record_id)
         );
         CREATE INDEX IF NOT EXISTS idx_kv_collections_ns_updated ON kv_collections(ns, updated_at DESC);
         CREATE INDEX IF NOT EXISTS idx_structures_name ON structures(name);
         CREATE INDEX IF NOT EXISTS idx_scenarios_updated ON scenarios(updated_at DESC);
         DROP VIEW IF EXISTS v_rooms;
         CREATE VIEW v_rooms AS
           SELECT
             record_id,
             json_extract(payload_json, '$.id') AS id,
             json_extract(payload_json, '$.structId') AS struct_id,
             COALESCE(json_extract(payload_json, '$.structureUuid'), '') AS structure_uuid,
             json_extract(payload_json, '$.level') AS level,
             json_extract(payload_json, '$.name') AS name,
             CAST(COALESCE(json_extract(payload_json, '$.widthFt'), 0) AS REAL) AS width_ft,
             CAST(COALESCE(json_extract(payload_json, '$.lengthFt'), 0) AS REAL) AS length_ft,
             CAST(COALESCE(json_extract(payload_json, '$.sqft'), COALESCE(json_extract(payload_json, '$.widthFt'), 0) * COALESCE(json_extract(payload_json, '$.lengthFt'), 0)) AS REAL) AS area_sqft,
             CAST(COALESCE(json_extract(payload_json, '$.ceilingFt'), 0) AS REAL) AS ceiling_ft,
             json_extract(payload_json, '$.floorType') AS floor_type,
             json_extract(payload_json, '$.notes') AS notes,
             updated_at
           FROM kv_collections
           WHERE ns = 'rooms';
         DROP VIEW IF EXISTS v_site_features;
         CREATE VIEW v_site_features AS
           SELECT
             record_id,
             json_extract(payload_json, '$.id') AS id,
             COALESCE(json_extract(payload_json, '$.kind'), json_extract(payload_json, '$.type'), '') AS kind,
             COALESCE(json_extract(payload_json, '$.type'), json_extract(payload_json, '$.kind'), '') AS feature_type,
             json_extract(payload_json, '$.name') AS name,
             COALESCE(json_extract(payload_json, '$.utilityType'), '') AS utility_type,
             COALESCE(json_extract(payload_json, '$.qualityLevel'), '') AS quality_level,
             json_extract(payload_json, '$.dimsOrQty') AS dims_or_qty,
             json_extract(payload_json, '$.status') AS status,
             CAST(COALESCE(json_extract(payload_json, '$.xFt'), 0) AS REAL) AS x_ft,
             CAST(COALESCE(json_extract(payload_json, '$.yFt'), 0) AS REAL) AS y_ft,
             CAST(COALESCE(json_extract(payload_json, '$.widthFt'), 0) AS REAL) AS width_ft,
             CAST(COALESCE(json_extract(payload_json, '$.lengthFt'), 0) AS REAL) AS length_ft,
             json_extract(payload_json, '$.notes') AS notes,
             updated_at
           FROM kv_collections
           WHERE ns = 'site_features';
         DROP VIEW IF EXISTS v_equipment;
         CREATE VIEW v_equipment AS
           SELECT
             record_id,
             COALESCE(json_extract(payload_json, '$.id'), json_extract(payload_json, '$.code')) AS id,
             json_extract(payload_json, '$.code') AS code,
             json_extract(payload_json, '$.name') AS name,
             json_extract(payload_json, '$.category') AS category,
             COALESCE(json_extract(payload_json, '$.structureId'), json_extract(payload_json, '$.structId'), json_extract(payload_json, '$.location')) AS structure_id,
             COALESCE(json_extract(payload_json, '$.structureUuid'), '') AS structure_uuid,
             json_extract(payload_json, '$.status') AS status,
             json_extract(payload_json, '$.manufacturer') AS manufacturer,
             json_extract(payload_json, '$.model') AS model,
             json_extract(payload_json, '$.serial') AS serial,
             updated_at
           FROM kv_collections
           WHERE ns IN ('equipment', 'equipment_register');
         DROP VIEW IF EXISTS v_expenses;
         CREATE VIEW v_expenses AS
           SELECT
             record_id,
             json_extract(payload_json, '$.id') AS id,
             json_extract(payload_json, '$.date') AS date,
             json_extract(payload_json, '$.vendor') AS vendor,
             json_extract(payload_json, '$.category') AS category,
             COALESCE(json_extract(payload_json, '$.csiDivision'), '') AS csi_division,
             json_extract(payload_json, '$.basisType') AS basis_type,
             COALESCE(json_extract(payload_json, '$.projectCode'), json_extract(payload_json, '$.wpCode'), '') AS project_code,
             json_extract(payload_json, '$.structureId') AS structure_id,
             COALESCE(json_extract(payload_json, '$.structureUuid'), '') AS structure_uuid,
             CAST(COALESCE(json_extract(payload_json, '$.amountUsd'), 0) AS REAL) AS amount_usd,
             json_extract(payload_json, '$.description') AS description,
             updated_at
           FROM kv_collections
           WHERE ns IN ('expenses_ledger', 'expenses');
         DROP VIEW IF EXISTS v_utility_accounts;
         CREATE VIEW v_utility_accounts AS
           SELECT
             record_id,
             json_extract(payload_json, '$.id') AS id,
             COALESCE(json_extract(payload_json, '$.serviceType'), json_extract(payload_json, '$.type'), '') AS service_type,
             json_extract(payload_json, '$.provider') AS provider,
             json_extract(payload_json, '$.accountNumber') AS account_number,
             json_extract(payload_json, '$.meterOrId') AS meter_or_id,
             CAST(COALESCE(json_extract(payload_json, '$.monthlyEstUsd'), json_extract(payload_json, '$.monthlyAvgUsd'), 0) AS REAL) AS monthly_est_usd,
             json_extract(payload_json, '$.status') AS status,
             updated_at
           FROM kv_collections
           WHERE ns = 'utility_accounts';",
    )
    .map_err(|e| format!("Failed initializing property schema: {e}"))?;
    let _ = conn.execute(
        "ALTER TABLE property_profile ADD COLUMN extra_json TEXT NOT NULL DEFAULT '{}'",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE structures ADD COLUMN uuid TEXT NOT NULL DEFAULT ''",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE structures ADD COLUMN building_number INTEGER",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE structures ADD COLUMN former_codes_json TEXT NOT NULL DEFAULT '[]'",
        [],
    );
    if let Ok(mut stmt) = conn.prepare("SELECT id FROM structures WHERE uuid = ''") {
        let missing_ids: Vec<String> = stmt
            .query_map([], |r| r.get::<_, String>(0))
            .ok()
            .into_iter()
            .flatten()
            .flatten()
            .collect();
        for sid in missing_ids {
            let gen_uuid = generate_structure_uuid(&sid);
            let _ = conn.execute(
                "UPDATE structures SET uuid = ?1 WHERE id = ?2 AND uuid = ''",
                params![gen_uuid, sid],
            );
        }
    }
    let _ = conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_structures_uuid ON structures(uuid)",
        [],
    );
    Ok(conn)
}

pub fn get_pref_db(conn: &Connection, key: &str) -> Result<Option<String>, String> {
    conn.query_row(
        "SELECT value FROM app_preferences WHERE key = ?1",
        params![key],
        |row| row.get::<_, String>(0),
    )
    .optional()
    .map_err(|e| format!("Read pref {key} failed: {e}"))
}

pub fn set_pref_db(conn: &Connection, key: &str, value: &str) -> Result<(), String> {
    conn.execute(
        "INSERT INTO app_preferences (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )
    .map_err(|e| format!("Write pref {key} failed: {e}"))?;
    Ok(())
}

pub fn list_properties_db(reg_path: &Path) -> Result<Vec<RegisteredProperty>, String> {
    let conn = open_registry_db(reg_path)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, code, name, address, workspace_path, db_path, last_opened_at, created_at
             FROM properties ORDER BY last_opened_at DESC, created_at DESC",
        )
        .map_err(|e| format!("Prepare properties query failed: {e}"))?;
    let rows = stmt
        .query_map([], |row| {
            Ok(RegisteredProperty {
                id: row.get(0)?,
                code: row.get(1)?,
                name: row.get(2)?,
                address: row.get(3)?,
                workspace_path: row.get(4)?,
                db_path: row.get(5)?,
                last_opened_at: row.get::<_, i64>(6)? as u64,
                created_at: row.get::<_, i64>(7)? as u64,
            })
        })
        .map_err(|e| format!("Query properties failed: {e}"))?;
    let mut out = Vec::new();
    for item in rows {
        if let Ok(r) = item {
            out.push(r);
        }
    }
    Ok(out)
}

fn norm_ws_string(p: &Path) -> String {
    p.to_string_lossy().replace('/', "\\")
}

pub fn register_property_db(
    reg_path: &Path,
    workspace_path: &Path,
    code: &str,
    name: &str,
    address: &str,
    set_active: bool,
) -> Result<RegisteredProperty, String> {
    fs::create_dir_all(workspace_path)
        .map_err(|e| format!("Failed creating workspace dir {}: {e}", workspace_path.display()))?;
    let db_path = resolve_property_db_path(workspace_path);
    let _ = open_property_db(&db_path)?;
    let ws_str = norm_ws_string(workspace_path);
    let db_str = norm_ws_string(&db_path);
    let conn = open_registry_db(reg_path)?;
    let ts = now_secs();

    let existing_id: Option<String> = conn
        .query_row(
            "SELECT id FROM properties WHERE lower(workspace_path) = lower(?1)",
            params![ws_str],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Lookup existing property failed: {e}"))?;

    let id = existing_id.unwrap_or_else(|| {
        let nano = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        format!("PROP-{:X}", nano & 0xFFFFFFFFFFFF)
    });

    let clean_code = if code.trim().is_empty() { "PROP-01" } else { code.trim() };
    let clean_name = if name.trim().is_empty() {
        workspace_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("Untitled Property")
    } else {
        name.trim()
    };

    conn.execute(
        "INSERT INTO properties (id, code, name, address, workspace_path, db_path, last_opened_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)
         ON CONFLICT(id) DO UPDATE SET
           code = excluded.code,
           name = excluded.name,
           address = excluded.address,
           db_path = excluded.db_path,
           last_opened_at = excluded.last_opened_at",
        params![id, clean_code, clean_name, address.trim(), ws_str, db_str, ts as i64],
    )
    .map_err(|e| format!("Upsert property registration failed: {e}"))?;

    if set_active {
        set_pref_db(&conn, "active_property_id", &id)?;
    }

    Ok(RegisteredProperty {
        id,
        code: clean_code.to_string(),
        name: clean_name.to_string(),
        address: address.trim().to_string(),
        workspace_path: ws_str,
        db_path: db_str,
        last_opened_at: ts,
        created_at: ts,
    })
}

pub fn set_active_property_db(reg_path: &Path, id: &str) -> Result<Option<RegisteredProperty>, String> {
    let conn = open_registry_db(reg_path)?;
    let ts = now_secs() as i64;
    let found: Option<RegisteredProperty> = conn
        .query_row(
            "SELECT id, code, name, address, workspace_path, db_path, last_opened_at, created_at
             FROM properties WHERE id = ?1",
            params![id],
            |row| {
                Ok(RegisteredProperty {
                    id: row.get(0)?,
                    code: row.get(1)?,
                    name: row.get(2)?,
                    address: row.get(3)?,
                    workspace_path: row.get(4)?,
                    db_path: row.get(5)?,
                    last_opened_at: row.get::<_, i64>(6)? as u64,
                    created_at: row.get::<_, i64>(7)? as u64,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Fetch property {id} failed: {e}"))?;

    if let Some(mut prop) = found {
        conn.execute(
            "UPDATE properties SET last_opened_at = ?1 WHERE id = ?2",
            params![ts, id],
        )
        .map_err(|e| format!("Update last_opened_at failed: {e}"))?;
        set_pref_db(&conn, "active_property_id", &prop.id)?;
        prop.last_opened_at = ts as u64;
        Ok(Some(prop))
    } else {
        Ok(None)
    }
}

pub fn get_active_property_db(reg_path: &Path) -> Result<Option<RegisteredProperty>, String> {
    let conn = open_registry_db(reg_path)?;
    let active_id = get_pref_db(&conn, "active_property_id")?.unwrap_or_default();
    if !active_id.trim().is_empty() {
        let hit: Option<RegisteredProperty> = conn
            .query_row(
                "SELECT id, code, name, address, workspace_path, db_path, last_opened_at, created_at
                 FROM properties WHERE id = ?1",
                params![active_id],
                |row| {
                    Ok(RegisteredProperty {
                        id: row.get(0)?,
                        code: row.get(1)?,
                        name: row.get(2)?,
                        address: row.get(3)?,
                        workspace_path: row.get(4)?,
                        db_path: row.get(5)?,
                        last_opened_at: row.get::<_, i64>(6)? as u64,
                        created_at: row.get::<_, i64>(7)? as u64,
                    })
                },
            )
            .optional()
            .map_err(|e| format!("Load active property failed: {e}"))?;
        if hit.is_some() {
            return Ok(hit);
        }
    }
    let all = list_properties_db(reg_path)?;
    Ok(all.into_iter().next())
}

pub fn remove_property_db(reg_path: &Path, id: &str) -> Result<(), String> {
    let conn = open_registry_db(reg_path)?;
    conn.execute("DELETE FROM properties WHERE id = ?1", params![id])
        .map_err(|e| format!("Delete property registration failed: {e}"))?;
    if get_pref_db(&conn, "active_property_id")?.as_deref() == Some(id) {
        set_pref_db(&conn, "active_property_id", "")?;
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WipeRegistrySummary {
    pub properties_removed: usize,
    pub preferences_removed: usize,
    pub vacuumed: bool,
}

pub fn wipe_registry_personal_data_db(reg_path: &Path) -> Result<WipeRegistrySummary, String> {
    if !reg_path.exists() {
        return Ok(WipeRegistrySummary {
            properties_removed: 0,
            preferences_removed: 0,
            vacuumed: false,
        });
    }
    let conn = open_registry_db(reg_path)?;
    let properties_removed = conn
        .execute("DELETE FROM properties", [])
        .map_err(|e| format!("Failed clearing registered properties: {e}"))?;
    let preferences_removed = conn
        .execute("DELETE FROM app_preferences", [])
        .map_err(|e| format!("Failed clearing app preferences: {e}"))?;
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE); VACUUM;")
        .map_err(|e| format!("Failed compacting wiped registry database: {e}"))?;
    Ok(WipeRegistrySummary {
        properties_removed,
        preferences_removed,
        vacuumed: true,
    })
}

pub fn get_profile_db(db_path: &Path) -> Result<PropertyProfile, String> {
    let conn = open_property_db(db_path)?;
    let row = conn
        .query_row(
            "SELECT code, name, address, municipality, parcel_id, acreage, datum_label, datum_elev_ft,
                    latitude_deg, lot_width_ft, lot_depth_ft, climate_snow_psf, climate_frost_in,
                    frost_free_start_month, frost_free_end_month, utility_electric, utility_fuel,
                    utility_water, safety_notes, scene_mode, aerial_b64, extra_json, updated_at
             FROM property_profile WHERE id = 1",
            [],
            |r| {
                let extra_raw: String = r.get(21)?;
                let extra: PropertyProfileExtra = serde_json::from_str(&extra_raw).unwrap_or_default();
                Ok(PropertyProfile {
                    code: r.get(0)?,
                    name: r.get(1)?,
                    address: r.get(2)?,
                    municipality: r.get(3)?,
                    parcel_id: r.get(4)?,
                    acreage: r.get(5)?,
                    datum_label: r.get(6)?,
                    datum_elev_ft: r.get(7)?,
                    latitude_deg: r.get(8)?,
                    lot_width_ft: r.get(9)?,
                    lot_depth_ft: r.get(10)?,
                    climate_snow_psf: r.get(11)?,
                    climate_frost_in: r.get(12)?,
                    frost_free_start_month: r.get(13)?,
                    frost_free_end_month: r.get(14)?,
                    utility_electric: r.get(15)?,
                    utility_fuel: r.get(16)?,
                    utility_water: r.get(17)?,
                    safety_notes: r.get(18)?,
                    scene_mode: r.get(19)?,
                    aerial_b64: r.get(20)?,
                    soil_primary: extra.soil_primary,
                    soil_secondary: extra.soil_secondary,
                    soil_notes: extra.soil_notes,
                    legal_setbacks: extra.legal_setbacks,
                    legal_description: extra.legal_description,
                    mineral_lease_notes: extra.mineral_lease_notes,
                    well_specs: extra.well_specs,
                    septic_specs: extra.septic_specs,
                    fuel_specs: extra.fuel_specs,
                    access_driveway_notes: extra.access_driveway_notes,
                    owners: extra.owners,
                    acquired_date: extra.acquired_date,
                    prior_owners: extra.prior_owners,
                    plss_legal: extra.plss_legal,
                    mineral_rights_fraction: extra.mineral_rights_fraction,
                    royalty_operator: extra.royalty_operator,
                    royalty_owner_id: extra.royalty_owner_id,
                    royalty_interest: extra.royalty_interest,
                    royalty_monthly_est: extra.royalty_monthly_est,
                    property_tax_est: extra.property_tax_est,
                    insurance_carrier: extra.insurance_carrier,
                    telecom_providers: extra.telecom_providers,
                    origin_lat: extra.origin_lat,
                    origin_lon: extra.origin_lon,
                    north_declination_deg: extra.north_declination_deg,
                    crs_epsg: if extra.crs_epsg.trim().is_empty() { default_crs_epsg() } else { extra.crs_epsg },
                    appraisal_json: extra.appraisal_json,
                    plow_marker_json: extra.plow_marker_json,
                    updated_at: r.get::<_, i64>(22)? as u64,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Read property_profile failed: {e}"))?;
    Ok(row.unwrap_or_default())
}

pub fn save_profile_db(db_path: &Path, profile: &PropertyProfile) -> Result<PropertyProfile, String> {
    let conn = open_property_db(db_path)?;
    let mut clean = profile.clone();
    if clean.code.trim().is_empty() { clean.code = default_profile_code(); }
    if clean.name.trim().is_empty() { clean.name = default_profile_name(); }
    clean.acreage = clean.acreage.clamp(0.01, 100000.0);
    clean.lot_width_ft = clean.lot_width_ft.clamp(20.0, 20000.0);
    clean.lot_depth_ft = clean.lot_depth_ft.clamp(20.0, 20000.0);
    clean.latitude_deg = clean.latitude_deg.clamp(-75.0, 75.0);
    clean.climate_snow_psf = clean.climate_snow_psf.clamp(0.0, 250.0);
    clean.climate_frost_in = clean.climate_frost_in.clamp(0.0, 120.0);
    clean.frost_free_start_month = clean.frost_free_start_month.clamp(1, 12);
    clean.frost_free_end_month = clean.frost_free_end_month.clamp(1, 12);
    if let Some(lat) = clean.origin_lat {
        clean.origin_lat = if lat.is_finite() { Some(lat.clamp(-85.0, 85.0)) } else { None };
    }
    if let Some(lon) = clean.origin_lon {
        clean.origin_lon = if lon.is_finite() { Some(lon.clamp(-180.0, 180.0)) } else { None };
    }
    clean.north_declination_deg = if clean.north_declination_deg.is_finite() {
        clean.north_declination_deg.clamp(-45.0, 45.0)
    } else {
        0.0
    };
    if clean.crs_epsg.trim().is_empty() {
        clean.crs_epsg = default_crs_epsg();
    } else {
        clean.crs_epsg = clean.crs_epsg.trim().to_string();
    }
    clean.updated_at = now_secs();

    let extra = PropertyProfileExtra {
        soil_primary: clean.soil_primary.clone(),
        soil_secondary: clean.soil_secondary.clone(),
        soil_notes: clean.soil_notes.clone(),
        legal_setbacks: clean.legal_setbacks.clone(),
        legal_description: clean.legal_description.clone(),
        mineral_lease_notes: clean.mineral_lease_notes.clone(),
        well_specs: clean.well_specs.clone(),
        septic_specs: clean.septic_specs.clone(),
        fuel_specs: clean.fuel_specs.clone(),
        access_driveway_notes: clean.access_driveway_notes.clone(),
        owners: clean.owners.clone(),
        acquired_date: clean.acquired_date.clone(),
        prior_owners: clean.prior_owners.clone(),
        plss_legal: clean.plss_legal.clone(),
        mineral_rights_fraction: clean.mineral_rights_fraction.clone(),
        royalty_operator: clean.royalty_operator.clone(),
        royalty_owner_id: clean.royalty_owner_id.clone(),
        royalty_interest: clean.royalty_interest.clone(),
        royalty_monthly_est: clean.royalty_monthly_est,
        property_tax_est: clean.property_tax_est,
        insurance_carrier: clean.insurance_carrier.clone(),
        telecom_providers: clean.telecom_providers.clone(),
        origin_lat: clean.origin_lat,
        origin_lon: clean.origin_lon,
        north_declination_deg: clean.north_declination_deg,
        crs_epsg: clean.crs_epsg.clone(),
        appraisal_json: clean.appraisal_json.clone(),
        plow_marker_json: clean.plow_marker_json.clone(),
    };
    let extra_json = serde_json::to_string(&extra).unwrap_or_else(|_| "{}".to_string());

    conn.execute(
        "INSERT INTO property_profile (
           id, code, name, address, municipality, parcel_id, acreage, datum_label, datum_elev_ft,
           latitude_deg, lot_width_ft, lot_depth_ft, climate_snow_psf, climate_frost_in,
           frost_free_start_month, frost_free_end_month, utility_electric, utility_fuel,
           utility_water, safety_notes, scene_mode, aerial_b64, extra_json, updated_at
         ) VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23)
         ON CONFLICT(id) DO UPDATE SET
           code=excluded.code, name=excluded.name, address=excluded.address, municipality=excluded.municipality,
           parcel_id=excluded.parcel_id, acreage=excluded.acreage, datum_label=excluded.datum_label,
           datum_elev_ft=excluded.datum_elev_ft, latitude_deg=excluded.latitude_deg,
           lot_width_ft=excluded.lot_width_ft, lot_depth_ft=excluded.lot_depth_ft,
           climate_snow_psf=excluded.climate_snow_psf, climate_frost_in=excluded.climate_frost_in,
           frost_free_start_month=excluded.frost_free_start_month, frost_free_end_month=excluded.frost_free_end_month,
           utility_electric=excluded.utility_electric, utility_fuel=excluded.utility_fuel,
           utility_water=excluded.utility_water, safety_notes=excluded.safety_notes,
           scene_mode=excluded.scene_mode, aerial_b64=excluded.aerial_b64, extra_json=excluded.extra_json,
           updated_at=excluded.updated_at",
        params![
            clean.code, clean.name, clean.address, clean.municipality, clean.parcel_id,
            clean.acreage, clean.datum_label, clean.datum_elev_ft, clean.latitude_deg,
            clean.lot_width_ft, clean.lot_depth_ft, clean.climate_snow_psf, clean.climate_frost_in,
            clean.frost_free_start_month, clean.frost_free_end_month, clean.utility_electric,
            clean.utility_fuel, clean.utility_water, clean.safety_notes, clean.scene_mode,
            clean.aerial_b64, extra_json, clean.updated_at as i64
        ],
    )
    .map_err(|e| format!("Save property_profile failed: {e}"))?;
    Ok(clean)
}

pub fn list_structures_db(db_path: &Path) -> Result<Vec<PropertyStructure>, String> {
    let conn = open_property_db(db_path)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, uuid, code, building_number, former_codes_json, name, category, x_ft, y_ft, z_ft, width_ft, length_ft,
                    eave_ft, ridge_ft, rot_deg, roof_type, wall_color, roof_color, floor_type,
                    has_basement, basement_depth_ft, notes, meta_json
             FROM structures
             ORDER BY CASE WHEN building_number IS NULL THEN 1 ELSE 0 END, building_number ASC, code ASC, name ASC",
        )
        .map_err(|e| format!("Prepare structures query failed: {e}"))?;
    let rows = stmt
        .query_map([], |r| {
            let id: String = r.get(0)?;
            let raw_uuid: String = r.get(1)?;
            let uuid = if raw_uuid.trim().is_empty() {
                generate_structure_uuid(&id)
            } else {
                raw_uuid
            };
            let former_raw: String = r.get(4)?;
            let former_codes: Vec<String> = serde_json::from_str(&former_raw).unwrap_or_default();
            Ok(PropertyStructure {
                id,
                uuid,
                code: r.get(2)?,
                building_number: r.get(3)?,
                former_codes,
                name: r.get(5)?,
                category: r.get(6)?,
                x_ft: r.get(7)?,
                y_ft: r.get(8)?,
                z_ft: r.get(9)?,
                width_ft: r.get(10)?,
                length_ft: r.get(11)?,
                eave_ft: r.get(12)?,
                ridge_ft: r.get(13)?,
                rot_deg: r.get(14)?,
                roof_type: r.get(15)?,
                wall_color: r.get(16)?,
                roof_color: r.get(17)?,
                floor_type: r.get(18)?,
                has_basement: r.get::<_, i64>(19)? != 0,
                basement_depth_ft: r.get(20)?,
                notes: r.get(21)?,
                meta_json: r.get(22)?,
            })
        })
        .map_err(|e| format!("Query structures failed: {e}"))?;
    let mut out = Vec::new();
    for item in rows {
        if let Ok(s) = item {
            out.push(s);
        }
    }
    Ok(out)
}

pub fn save_structure_db(db_path: &Path, s: &PropertyStructure) -> Result<PropertyStructure, String> {
    if s.id.trim().is_empty() || s.name.trim().is_empty() {
        return Err("Structure id and name are required".to_string());
    }
    let conn = open_property_db(db_path)?;
    let mut clean = s.clone();
    if clean.uuid.trim().is_empty() {
        let existing_uuid: Option<String> = conn
            .query_row(
                "SELECT uuid FROM structures WHERE id = ?1",
                params![clean.id.trim()],
                |r| r.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .filter(|u: &String| !u.trim().is_empty());
        clean.uuid = existing_uuid.unwrap_or_else(|| generate_structure_uuid(clean.id.trim()));
    } else {
        clean.uuid = clean.uuid.trim().to_string();
    }
    // Preserve prior non-empty code in former_codes automatically if code changed on an existing record
    if let Ok(Some(prev_code)) = conn
        .query_row(
            "SELECT code FROM structures WHERE id = ?1",
            params![clean.id.trim()],
            |r| r.get::<_, String>(0),
        )
        .optional()
    {
        let prev_trim = prev_code.trim();
        let next_trim = clean.code.trim();
        if !prev_trim.is_empty()
            && !prev_trim.eq_ignore_ascii_case(next_trim)
            && !clean.former_codes.iter().any(|c| c.eq_ignore_ascii_case(prev_trim))
        {
            clean.former_codes.push(prev_trim.to_string());
        }
    }
    clean.former_codes.retain(|c| !c.trim().is_empty() && !c.trim().eq_ignore_ascii_case(clean.code.trim()));
    let former_json = serde_json::to_string(&clean.former_codes).unwrap_or_else(|_| "[]".to_string());

    clean.width_ft = clean.width_ft.clamp(4.0, 600.0);
    clean.length_ft = clean.length_ft.clamp(4.0, 600.0);
    clean.eave_ft = clean.eave_ft.clamp(4.0, 60.0);
    clean.ridge_ft = clean.ridge_ft.max(clean.eave_ft).clamp(4.0, 80.0);
    conn.execute(
        "INSERT INTO structures (
           id, uuid, code, building_number, former_codes_json, name, category, x_ft, y_ft, z_ft, width_ft, length_ft,
           eave_ft, ridge_ft, rot_deg, roof_type, wall_color, roof_color, floor_type,
           has_basement, basement_depth_ft, notes, meta_json
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23)
         ON CONFLICT(id) DO UPDATE SET
           uuid=CASE WHEN structures.uuid != '' THEN structures.uuid ELSE excluded.uuid END,
           code=excluded.code,
           building_number=excluded.building_number,
           former_codes_json=excluded.former_codes_json,
           name=excluded.name, category=excluded.category,
           x_ft=excluded.x_ft, y_ft=excluded.y_ft, z_ft=excluded.z_ft,
           width_ft=excluded.width_ft, length_ft=excluded.length_ft,
           eave_ft=excluded.eave_ft, ridge_ft=excluded.ridge_ft, rot_deg=excluded.rot_deg,
           roof_type=excluded.roof_type, wall_color=excluded.wall_color, roof_color=excluded.roof_color,
           floor_type=excluded.floor_type, has_basement=excluded.has_basement,
           basement_depth_ft=excluded.basement_depth_ft, notes=excluded.notes, meta_json=excluded.meta_json",
        params![
            clean.id.trim(), clean.uuid.trim(), clean.code.trim(), clean.building_number, former_json,
            clean.name.trim(), clean.category.trim(),
            clean.x_ft, clean.y_ft, clean.z_ft, clean.width_ft, clean.length_ft,
            clean.eave_ft, clean.ridge_ft, clean.rot_deg, clean.roof_type, clean.wall_color,
            clean.roof_color, clean.floor_type, if clean.has_basement { 1 } else { 0 },
            clean.basement_depth_ft, clean.notes,
            if clean.meta_json.trim().is_empty() { "{}" } else { clean.meta_json.as_str() }
        ],
    )
    .map_err(|e| format!("Save structure failed: {e}"))?;
    Ok(clean)
}

pub fn delete_structure_db(db_path: &Path, id: &str) -> Result<(), String> {
    let conn = open_property_db(db_path)?;
    conn.execute("DELETE FROM structures WHERE id = ?1", params![id])
        .map_err(|e| format!("Delete structure failed: {e}"))?;
    Ok(())
}

pub fn load_scenarios_db(db_path: &Path) -> Result<Vec<Value>, String> {
    let conn = open_property_db(db_path)?;
    let mut stmt = conn
        .prepare("SELECT id, name, locked, target_id, desc, focus_json, demolished_ids_json, elements_json FROM scenarios ORDER BY updated_at ASC, id ASC")
        .map_err(|e| format!("Prepare scenarios query failed: {e}"))?;
    let rows = stmt
        .query_map([], |r| {
            let id: String = r.get(0)?;
            let name: String = r.get(1)?;
            let locked: bool = r.get::<_, i64>(2)? != 0;
            let target_id: String = r.get(3)?;
            let desc: String = r.get(4)?;
            let focus: Value = serde_json::from_str(&r.get::<_, String>(5)?).unwrap_or(Value::Null);
            let demo: Value = serde_json::from_str(&r.get::<_, String>(6)?).unwrap_or_else(|_| Value::Array(Vec::new()));
            let elems: Value = serde_json::from_str(&r.get::<_, String>(7)?).unwrap_or_else(|_| Value::Array(Vec::new()));
            Ok(serde_json::json!({
                "id": id,
                "name": name,
                "locked": locked,
                "targetId": target_id,
                "desc": desc,
                "focus": focus,
                "demolishedIds": demo,
                "elements": elems
            }))
        })
        .map_err(|e| format!("Query scenarios failed: {e}"))?;
    let mut out = Vec::new();
    for item in rows {
        if let Ok(v) = item {
            out.push(v);
        }
    }
    Ok(out)
}

pub fn sync_scenarios_db(db_path: &Path, scenarios: &[Value]) -> Result<usize, String> {
    let mut conn = open_property_db(db_path)?;
    let tx = conn.transaction().map_err(|e| format!("Begin scenarios tx failed: {e}"))?;
    tx.execute("DELETE FROM scenarios", [])
        .map_err(|e| format!("Clear scenarios failed: {e}"))?;
    let ts = now_secs() as i64;
    let mut count = 0usize;
    for sc in scenarios {
        let Some(id) = sc.get("id").and_then(|v| v.as_str()).map(|s| s.trim()).filter(|s| !s.is_empty() && *s != "as-built") else {
            continue;
        };
        let name = sc.get("name").and_then(|v| v.as_str()).unwrap_or(id);
        let locked = sc.get("locked").and_then(|v| v.as_bool()).unwrap_or(false);
        let target_id = sc.get("targetId").and_then(|v| v.as_str()).unwrap_or("");
        let desc = sc.get("desc").and_then(|v| v.as_str()).unwrap_or("");
        let focus_json = sc.get("focus").map(|v| v.to_string()).unwrap_or_else(|| "{}".to_string());
        let demo_json = sc.get("demolishedIds").map(|v| v.to_string()).unwrap_or_else(|| "[]".to_string());
        let elems_json = sc.get("elements").map(|v| v.to_string()).unwrap_or_else(|| "[]".to_string());
        tx.execute(
            "INSERT INTO scenarios (id, name, locked, target_id, desc, focus_json, demolished_ids_json, elements_json, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![id, name, if locked { 1 } else { 0 }, target_id, desc, focus_json, demo_json, elems_json, ts],
        )
        .map_err(|e| format!("Insert scenario {id} failed: {e}"))?;
        count += 1;
    }
    tx.commit().map_err(|e| format!("Commit scenarios tx failed: {e}"))?;
    Ok(count)
}

pub fn load_collection_records_db(db_path: &Path, ns: &str) -> Result<Vec<Value>, String> {
    let conn = open_property_db(db_path)?;
    let mut stmt = conn
        .prepare("SELECT payload_json FROM kv_collections WHERE ns = ?1 ORDER BY rowid ASC")
        .map_err(|e| format!("Prepare collection query {ns} failed: {e}"))?;
    let rows = stmt
        .query_map(params![ns], |r| r.get::<_, String>(0))
        .map_err(|e| format!("Query collection {ns} failed: {e}"))?;
    let mut out = Vec::new();
    for raw in rows {
        if let Ok(txt) = raw {
            if let Ok(v) = serde_json::from_str::<Value>(&txt) {
                out.push(v);
            }
        }
    }
    Ok(out)
}

fn has_req_strs(v: &Value, keys: &[&str]) -> bool {
    keys.iter().all(|k| {
        v.get(*k)
            .and_then(|x| x.as_str())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false)
    })
}

pub fn save_collection_records_db(
    db_path: &Path,
    ns: &str,
    items: &[Value],
    required_keys: &[&str],
) -> Result<usize, String> {
    let mut conn = open_property_db(db_path)?;
    let tx = conn.transaction().map_err(|e| format!("Begin collection tx {ns} failed: {e}"))?;
    tx.execute("DELETE FROM kv_collections WHERE ns = ?1", params![ns])
        .map_err(|e| format!("Clear collection {ns} failed: {e}"))?;
    let ts = now_secs() as i64;
    let mut count = 0usize;
    for (idx, item) in items.iter().enumerate() {
        if !has_req_strs(item, required_keys) {
            continue;
        }
        let rec_id = item
            .get("id")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .unwrap_or_else(|| format!("{ns}_{idx}"));
        let json_str = serde_json::to_string(item)
            .map_err(|e| format!("Serialize record in {ns} failed: {e}"))?;
        tx.execute(
            "INSERT INTO kv_collections (ns, record_id, payload_json, updated_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(ns, record_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at",
            params![ns, rec_id, json_str, ts],
        )
        .map_err(|e| format!("Insert collection {ns}/{rec_id} failed: {e}"))?;
        count += 1;
    }
    tx.commit().map_err(|e| format!("Commit collection tx {ns} failed: {e}"))?;
    Ok(count)
}

pub fn get_kv_blob_db(db_path: &Path, ns: &str, record_id: &str) -> Result<Option<Value>, String> {
    let conn = open_property_db(db_path)?;
    let raw: Option<String> = conn
        .query_row(
            "SELECT payload_json FROM kv_collections WHERE ns = ?1 AND record_id = ?2",
            params![ns, record_id],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| format!("Read kv blob {ns}/{record_id} failed: {e}"))?;
    match raw {
        Some(txt) => serde_json::from_str(&txt)
            .map(Some)
            .map_err(|e| format!("Parse kv blob {ns}/{record_id} failed: {e}")),
        None => Ok(None),
    }
}

pub fn put_kv_blob_db(db_path: &Path, ns: &str, record_id: &str, val: &Value) -> Result<(), String> {
    let conn = open_property_db(db_path)?;
    let txt = serde_json::to_string(val)
        .map_err(|e| format!("Serialize kv blob {ns}/{record_id} failed: {e}"))?;
    let ts = now_secs() as i64;
    conn.execute(
        "INSERT INTO kv_collections (ns, record_id, payload_json, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(ns, record_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at",
        params![ns, record_id, txt, ts],
    )
    .map_err(|e| format!("Write kv blob {ns}/{record_id} failed: {e}"))?;
    Ok(())
}

pub fn backup_property_db_snapshot(db_path: &Path, backup_dir: &Path) -> Result<(PathBuf, u64), String> {
    fs::create_dir_all(backup_dir)
        .map_err(|e| format!("Failed creating backup dir {}: {e}", backup_dir.display()))?;
    let dst = backup_dir.join(format!("parcelcraft_backup_{}.db", now_secs()));
    if dst.exists() {
        let _ = fs::remove_file(&dst);
    }
    let conn = open_property_db(db_path)?;
    conn.execute("VACUUM INTO ?1", params![dst.to_string_lossy().as_ref()])
        .map_err(|e| format!("SQLite VACUUM INTO backup failed: {e}"))?;
    let bytes = fs::metadata(&dst).map(|m| m.len()).unwrap_or(0);
    Ok((dst, bytes))
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BackupSnapshotInfo {
    pub filename: String,
    pub rel_path: String,
    pub size_bytes: u64,
    pub created_ts: u64,
}

fn parse_ts_from_backup_name(name: &str) -> u64 {
    let stem = name.strip_suffix(".db").unwrap_or(name);
    stem.rsplit('_')
        .next()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0)
}

pub fn list_property_db_backups(root: &Path, backup_dir: &Path) -> Result<Vec<BackupSnapshotInfo>, String> {
    if !backup_dir.exists() {
        return Ok(Vec::new());
    }
    let entries = fs::read_dir(backup_dir)
        .map_err(|e| format!("Failed reading backup dir {}: {e}", backup_dir.display()))?;
    let mut out = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let is_db = p
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.eq_ignore_ascii_case("db"))
            .unwrap_or(false);
        if !is_db {
            continue;
        }
        let Some(fname) = p.file_name().and_then(|n| n.to_str()).map(|s| s.to_string()) else {
            continue;
        };
        let meta = fs::metadata(&p).ok();
        let size_bytes = meta.as_ref().map(|m| m.len()).unwrap_or(0);
        let created_ts = meta
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or_else(|| parse_ts_from_backup_name(&fname));
        let rel_path = p
            .strip_prefix(root)
            .map(|r| r.to_string_lossy().replace('\\', "/"))
            .unwrap_or_else(|_| fname.clone());
        out.push(BackupSnapshotInfo {
            filename: fname,
            rel_path,
            size_bytes,
            created_ts,
        });
    }
    out.sort_by(|a, b| b.created_ts.cmp(&a.created_ts).then_with(|| b.filename.cmp(&a.filename)));
    Ok(out)
}

pub fn restore_property_db_snapshot(
    db_path: &Path,
    backup_dir: &Path,
    filename: &str,
) -> Result<(PathBuf, u64), String> {
    let trimmed = filename.trim();
    if trimmed.is_empty()
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains("..")
    {
        return Err("Invalid backup filename.".to_string());
    }
    let name_path = Path::new(trimmed);
    if name_path.file_name().and_then(|n| n.to_str()) != Some(trimmed) {
        return Err("Invalid backup filename.".to_string());
    }
    let is_db = name_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("db"))
        .unwrap_or(false);
    if !is_db {
        return Err("Backup file must have a .db extension.".to_string());
    }

    let src = backup_dir.join(trimmed);
    if !src.is_file() {
        return Err(format!("Backup snapshot not found: {trimmed}"));
    }

    // Validate snapshot SQLite integrity in read-only mode before touching live DB.
    {
        let ro_conn = Connection::open_with_flags(&src, OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| format!("Failed opening backup snapshot: {e}"))?;
        let check: String = ro_conn
            .query_row("PRAGMA integrity_check;", [], |r| r.get(0))
            .map_err(|e| format!("Backup integrity check failed: {e}"))?;
        if !check.eq_ignore_ascii_case("ok") {
            return Err(format!("Backup snapshot failed integrity check: {check}"));
        }
    }

    fs::create_dir_all(backup_dir)
        .map_err(|e| format!("Failed creating backup dir {}: {e}", backup_dir.display()))?;

    let pre_restore_path = backup_dir.join(format!("parcelcraft_pre_restore_{}.db", now_secs()));
    if db_path.exists() {
        if pre_restore_path.exists() {
            let _ = fs::remove_file(&pre_restore_path);
        }
        let live_conn = open_property_db(db_path)?;
        live_conn
            .execute("VACUUM INTO ?1", params![pre_restore_path.to_string_lossy().as_ref()])
            .map_err(|e| format!("Pre-restore safety backup failed: {e}"))?;
        drop(live_conn);
    }

    if let Some(parent) = db_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating DB parent dir {}: {e}", parent.display()))?;
    }
    let tmp_restore = db_path.with_extension(format!("restore_{}.tmp", now_secs()));
    if tmp_restore.exists() {
        let _ = fs::remove_file(&tmp_restore);
    }
    {
        let ro_conn = Connection::open_with_flags(&src, OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| format!("Failed reading backup snapshot: {e}"))?;
        ro_conn
            .execute("VACUUM INTO ?1", params![tmp_restore.to_string_lossy().as_ref()])
            .map_err(|e| format!("Materializing restored DB failed: {e}"))?;
    }

    let restored_bytes = fs::metadata(&tmp_restore).map(|m| m.len()).unwrap_or(0);

    // Clear stale WAL/SHM sidecar files before replacing DB file.
    let wal_path = PathBuf::from(format!("{}-wal", db_path.to_string_lossy()));
    let shm_path = PathBuf::from(format!("{}-shm", db_path.to_string_lossy()));
    let _ = fs::remove_file(&wal_path);
    let _ = fs::remove_file(&shm_path);

    if fs::rename(&tmp_restore, db_path).is_err() {
        if db_path.exists() {
            let _ = fs::remove_file(db_path);
        }
        fs::rename(&tmp_restore, db_path)
            .map_err(|e| format!("Failed replacing active database file: {e}"))?;
    }

    Ok((pre_restore_path, restored_bytes))
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DbHealthReport {
    pub db_size_bytes: u64,
    pub integrity_ok: bool,
    pub journal_mode: String,
    pub structure_count: usize,
    pub scenario_count: usize,
    pub collection_record_count: usize,
    pub backup_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BackupDiffSummary {
    pub filename: String,
    pub backup_size_bytes: u64,
    pub integrity_ok: bool,
    pub backup_profile_name: String,
    pub live_profile_name: String,
    pub backup_structures: usize,
    pub live_structures: usize,
    pub delta_structures: i64,
    pub backup_scenarios: usize,
    pub live_scenarios: usize,
    pub delta_scenarios: i64,
    pub backup_rooms: usize,
    pub live_rooms: usize,
    pub delta_rooms: i64,
    pub backup_records: usize,
    pub live_records: usize,
    pub delta_records: i64,
}

fn read_db_counts(conn: &Connection) -> (String, usize, usize, usize, usize) {
    let profile_name: String = conn
        .query_row("SELECT name FROM property_profile WHERE id = 1", [], |r| r.get(0))
        .optional()
        .ok()
        .flatten()
        .filter(|s: &String| !s.trim().is_empty())
        .unwrap_or_else(|| "Unnamed Property".to_string());
    let structures: usize = conn
        .query_row("SELECT COUNT(*) FROM structures;", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    let scenarios: usize = conn
        .query_row("SELECT COUNT(*) FROM scenarios;", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    let rooms: usize = conn
        .query_row("SELECT COUNT(*) FROM kv_collections WHERE ns = 'rooms';", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    let records: usize = conn
        .query_row("SELECT COUNT(*) FROM kv_collections;", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    (profile_name, structures, scenarios, rooms, records)
}

pub fn inspect_property_db_backup_diff(
    db_path: &Path,
    backup_dir: &Path,
    filename: &str,
) -> Result<BackupDiffSummary, String> {
    let clean = filename.trim();
    if clean.is_empty()
        || clean.contains('/')
        || clean.contains('\\')
        || clean.contains("..")
        || !clean.to_ascii_lowercase().ends_with(".db")
    {
        return Err("Invalid backup filename.".to_string());
    }
    let src = backup_dir.join(clean);
    if !src.is_file() {
        return Err(format!("Backup snapshot not found: {clean}"));
    }
    let backup_size_bytes = fs::metadata(&src).map(|m| m.len()).unwrap_or(0);
    let ro_conn = Connection::open_with_flags(&src, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Failed opening backup snapshot read-only: {e}"))?;
    let check: String = ro_conn
        .query_row("PRAGMA quick_check;", [], |r| r.get(0))
        .unwrap_or_else(|_| "error".to_string());
    let integrity_ok = check.eq_ignore_ascii_case("ok");
    let (backup_profile_name, backup_structures, backup_scenarios, backup_rooms, backup_records) =
        read_db_counts(&ro_conn);
    drop(ro_conn);

    let live_conn = open_property_db(db_path)?;
    let (live_profile_name, live_structures, live_scenarios, live_rooms, live_records) =
        read_db_counts(&live_conn);

    Ok(BackupDiffSummary {
        filename: clean.to_string(),
        backup_size_bytes,
        integrity_ok,
        backup_profile_name,
        live_profile_name,
        backup_structures,
        live_structures,
        delta_structures: backup_structures as i64 - live_structures as i64,
        backup_scenarios,
        live_scenarios,
        delta_scenarios: backup_scenarios as i64 - live_scenarios as i64,
        backup_rooms,
        live_rooms,
        delta_rooms: backup_rooms as i64 - live_rooms as i64,
        backup_records,
        live_records,
        delta_records: backup_records as i64 - live_records as i64,
    })
}

pub fn get_property_db_health(db_path: &Path, backup_dir: &Path) -> Result<DbHealthReport, String> {
    let conn = open_property_db(db_path)?;
    let check: String = conn
        .query_row("PRAGMA quick_check;", [], |r| r.get(0))
        .map_err(|e| format!("SQLite quick_check failed: {e}"))?;
    let journal_mode: String = conn
        .query_row("PRAGMA journal_mode;", [], |r| r.get(0))
        .unwrap_or_else(|_| "unknown".to_string());
    let structure_count: usize = conn
        .query_row("SELECT COUNT(*) FROM structures;", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    let scenario_count: usize = conn
        .query_row("SELECT COUNT(*) FROM scenarios;", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    let collection_record_count: usize = conn
        .query_row("SELECT COUNT(*) FROM kv_collections;", [], |r| r.get::<_, i64>(0))
        .unwrap_or(0)
        .max(0) as usize;
    let db_size_bytes = fs::metadata(db_path).map(|m| m.len()).unwrap_or(0);
    let backup_count = list_property_db_backups(db_path.parent().unwrap_or(backup_dir), backup_dir)
        .map(|v| v.len())
        .unwrap_or(0);
    Ok(DbHealthReport {
        db_size_bytes,
        integrity_ok: check.eq_ignore_ascii_case("ok"),
        journal_mode: journal_mode.to_ascii_lowercase(),
        structure_count,
        scenario_count,
        collection_record_count,
        backup_count,
    })
}

pub fn prune_old_db_backups(backup_dir: &Path, keep_latest: usize) -> Result<usize, String> {
    if !backup_dir.exists() {
        return Ok(0);
    }
    let keep = keep_latest.clamp(3, 200);
    let list = list_property_db_backups(backup_dir, backup_dir)?;
    if list.len() <= keep {
        return Ok(0);
    }
    let mut removed = 0usize;
    for entry in &list[keep..] {
        let target = backup_dir.join(&entry.filename);
        if target.is_file() && fs::remove_file(&target).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

pub fn maybe_run_daily_auto_backup(
    db_path: &Path,
    backup_dir: &Path,
    keep_latest: usize,
    min_age_secs: u64,
) -> Result<(Option<PathBuf>, usize), String> {
    if !db_path.exists() {
        return Ok((None, 0));
    }
    fs::create_dir_all(backup_dir)
        .map_err(|e| format!("Failed creating backup dir {}: {e}", backup_dir.display()))?;
    let existing = list_property_db_backups(backup_dir, backup_dir)?;
    let now = now_secs();
    if let Some(newest) = existing.first() {
        if now.saturating_sub(newest.created_ts) < min_age_secs {
            let pruned = prune_old_db_backups(backup_dir, keep_latest)?;
            return Ok((None, pruned));
        }
    }
    let dst = backup_dir.join(format!("parcelcraft_auto_{now}.db"));
    if dst.exists() {
        let _ = fs::remove_file(&dst);
    }
    let conn = open_property_db(db_path)?;
    conn.execute("VACUUM INTO ?1", params![dst.to_string_lossy().as_ref()])
        .map_err(|e| format!("Auto-backup VACUUM INTO failed: {e}"))?;
    let pruned = prune_old_db_backups(backup_dir, keep_latest)?;
    Ok((Some(dst), pruned))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn registry_and_property_db_lifecycle_round_trip() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_db_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let reg = tmp.join("registry.db");
        let ws1 = tmp.join("OakRanch");
        let ws2 = tmp.join("PineCreek");

        let p1 = register_property_db(&reg, &ws1, "PROP-01", "Oak Ranch", "100 Oak Rd", true).unwrap();
        let p2 = register_property_db(&reg, &ws2, "PROP-02", "Pine Creek", "200 Pine Ave", true).unwrap();
        assert_eq!(list_properties_db(&reg).unwrap().len(), 2);
        assert_eq!(get_active_property_db(&reg).unwrap().unwrap().id, p2.id);

        set_active_property_db(&reg, &p1.id).unwrap();
        assert_eq!(get_active_property_db(&reg).unwrap().unwrap().name, "Oak Ranch");

        remove_property_db(&reg, &p1.id).unwrap();
        assert_eq!(list_properties_db(&reg).unwrap().len(), 1);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn profile_and_structures_crud_in_property_db() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_struct_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let db = tmp.join("parcelcraft.db");

        let mut prof = PropertyProfile::default();
        prof.name = "Maple Ridge".to_string();
        prof.climate_snow_psf = 55.0;
        prof.climate_frost_in = 42.0;
        save_profile_db(&db, &prof).unwrap();
        let loaded = get_profile_db(&db).unwrap();
        assert_eq!(loaded.name, "Maple Ridge");
        assert_eq!(loaded.climate_snow_psf, 55.0);

        let st = PropertyStructure {
            id: "STR-MAIN".to_string(),
            uuid: String::new(),
            code: "B1".to_string(),
            building_number: Some(1),
            former_codes: Vec::new(),
            name: "Main Timber Barn".to_string(),
            category: "Barn / Shop".to_string(),
            x_ft: 25.0,
            y_ft: 40.0,
            z_ft: 0.0,
            width_ft: 36.0,
            length_ft: 60.0,
            eave_ft: 12.0,
            ridge_ft: 19.0,
            rot_deg: 0.0,
            roof_type: "gable".to_string(),
            wall_color: "#991b1b".to_string(),
            roof_color: "#f1f5f9".to_string(),
            floor_type: "slab".to_string(),
            has_basement: false,
            basement_depth_ft: 0.0,
            notes: "Clear-span shop".to_string(),
            meta_json: "{}".to_string(),
        };
        save_structure_db(&db, &st).unwrap();
        let all = list_structures_db(&db).unwrap();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].name, "Main Timber Barn");

        delete_structure_db(&db, "STR-MAIN").unwrap();
        assert!(list_structures_db(&db).unwrap().is_empty());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn scenarios_collections_and_snapshot_backup_work() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_col_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let db = tmp.join("parcelcraft.db");

        sync_scenarios_db(
            &db,
            &[
                json!({ "id": "SCEN-1", "name": "Solar Barn Roof", "elements": [{"id":"E1"}] }),
                json!({ "id": "as-built", "name": "Locked" }),
            ],
        )
        .unwrap();
        let scens = load_scenarios_db(&db).unwrap();
        assert_eq!(scens.len(), 1);
        assert_eq!(scens[0]["name"], "Solar Barn Roof");

        save_collection_records_db(
            &db,
            "contractor_quotes",
            &[
                json!({ "id": "QT-1", "wpCode": "WP-01", "vendor": "North Build Co", "amountUsd": 3200 }),
                json!({ "id": "BAD", "wpCode": "WP-01", "vendor": "" }),
            ],
            &["id", "wpCode", "vendor"],
        )
        .unwrap();
        let quotes = load_collection_records_db(&db, "contractor_quotes").unwrap();
        assert_eq!(quotes.len(), 1);
        assert_eq!(quotes[0]["vendor"], "North Build Co");

        let (snap_path, bytes) = backup_property_db_snapshot(&db, &tmp.join("Backups")).unwrap();
        assert!(snap_path.is_file());
        assert!(bytes > 0);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_list_and_restore_round_trip_and_path_guard() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_restore_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let db = tmp.join("parcelcraft.db");
        let backups = tmp.join("Backups");

        let mut prof = PropertyProfile::default();
        prof.name = "Original Homestead".to_string();
        save_profile_db(&db, &prof).unwrap();

        let (snap_path, snap_bytes) = backup_property_db_snapshot(&db, &backups).unwrap();
        assert!(snap_path.is_file());
        assert!(snap_bytes > 0);
        let snap_name = snap_path.file_name().unwrap().to_string_lossy().to_string();

        // Mutate live DB after snapshot
        prof.name = "Mutated Name".to_string();
        save_profile_db(&db, &prof).unwrap();
        assert_eq!(get_profile_db(&db).unwrap().name, "Mutated Name");

        // List backups
        let list = list_property_db_backups(&tmp, &backups).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].filename, snap_name);
        assert_eq!(list[0].rel_path, format!("Backups/{snap_name}"));

        // Path traversal / extension guards
        assert!(restore_property_db_snapshot(&db, &backups, "../evil.db").is_err());
        assert!(restore_property_db_snapshot(&db, &backups, "a/b.db").is_err());
        assert!(restore_property_db_snapshot(&db, &backups, "bad.txt").is_err());

        // Restore snapshot and verify pre-restore safety snapshot was created
        let (pre_restore, restored_bytes) = restore_property_db_snapshot(&db, &backups, &snap_name).unwrap();
        assert!(pre_restore.is_file());
        assert!(pre_restore.file_name().unwrap().to_string_lossy().starts_with("parcelcraft_pre_restore_"));
        assert!(restored_bytes > 0);
        assert_eq!(get_profile_db(&db).unwrap().name, "Original Homestead");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn daily_auto_backup_and_retention_pruning_work() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_autobk_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let db = tmp.join("parcelcraft.db");
        let backups = tmp.join("Backups");

        let mut prof = PropertyProfile::default();
        prof.name = "AutoBackup Lot".to_string();
        save_profile_db(&db, &prof).unwrap();

        let (first, p1) = maybe_run_daily_auto_backup(&db, &backups, 5, 86400).unwrap();
        assert!(first.is_some());
        assert_eq!(p1, 0);
        assert!(first.unwrap().file_name().unwrap().to_string_lossy().starts_with("parcelcraft_auto_"));

        let (second, _) = maybe_run_daily_auto_backup(&db, &backups, 5, 86400).unwrap();
        assert!(second.is_none(), "Expected duplicate backup within 24h to be skipped");

        for i in 0..6 {
            let src = backups.join(format!("parcelcraft_manual_100{i}.db"));
            let conn = open_property_db(&db).unwrap();
            conn.execute("VACUUM INTO ?1", params![src.to_string_lossy().as_ref()]).unwrap();
        }
        let before = list_property_db_backups(&tmp, &backups).unwrap().len();
        assert!(before >= 6);
        let pruned = prune_old_db_backups(&backups, 3).unwrap();
        assert_eq!(before - pruned, 3);
        let after = list_property_db_backups(&tmp, &backups).unwrap().len();
        assert_eq!(after, 3);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_diff_preview_reports_deltas_and_guards_path() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_diff_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let db = tmp.join("parcelcraft.db");
        let backups = tmp.join("Backups");

        let mut prof = PropertyProfile::default();
        prof.name = "Original Lot".to_string();
        save_profile_db(&db, &prof).unwrap();

        let st = PropertyStructure {
            id: "STR-1".to_string(),
            uuid: String::new(),
            code: "B1".to_string(),
            building_number: None,
            former_codes: Vec::new(),
            name: "Main House".to_string(),
            category: "Residence".to_string(),
            x_ft: 0.0,
            y_ft: 0.0,
            z_ft: 0.0,
            width_ft: 40.0,
            length_ft: 30.0,
            eave_ft: 9.0,
            ridge_ft: 16.0,
            rot_deg: 0.0,
            roof_type: "gable".to_string(),
            wall_color: "#e2e8f0".to_string(),
            roof_color: "#334155".to_string(),
            floor_type: "slab".to_string(),
            has_basement: false,
            basement_depth_ft: 0.0,
            notes: "".to_string(),
            meta_json: "{}".to_string(),
        };
        save_structure_db(&db, &st).unwrap();
        sync_scenarios_db(&db, &[json!({ "id": "SCEN-1", "name": "Deck Plan" })]).unwrap();
        save_collection_records_db(
            &db,
            "rooms",
            &[
                json!({ "id": "RM-1", "name": "Kitchen" }),
                json!({ "id": "RM-2", "name": "Living Room" }),
            ],
            &["id", "name"],
        )
        .unwrap();

        let (snap_path, _) = backup_property_db_snapshot(&db, &backups).unwrap();
        let snap_name = snap_path.file_name().unwrap().to_string_lossy().to_string();

        // Mutate live DB after snapshot
        prof.name = "Updated Lot".to_string();
        save_profile_db(&db, &prof).unwrap();
        delete_structure_db(&db, "STR-1").unwrap();
        sync_scenarios_db(
            &db,
            &[
                json!({ "id": "SCEN-1", "name": "Deck Plan" }),
                json!({ "id": "SCEN-2", "name": "Fence Plan" }),
            ],
        )
        .unwrap();
        save_collection_records_db(
            &db,
            "rooms",
            &[json!({ "id": "RM-1", "name": "Kitchen" })],
            &["id", "name"],
        )
        .unwrap();

        // Path guards
        assert!(inspect_property_db_backup_diff(&db, &backups, "../evil.db").is_err());
        assert!(inspect_property_db_backup_diff(&db, &backups, "a/b.db").is_err());
        assert!(inspect_property_db_backup_diff(&db, &backups, "bad.txt").is_err());

        let diff = inspect_property_db_backup_diff(&db, &backups, &snap_name).unwrap();
        assert!(diff.integrity_ok);
        assert_eq!(diff.backup_profile_name, "Original Lot");
        assert_eq!(diff.live_profile_name, "Updated Lot");
        assert_eq!(diff.delta_structures, 1);
        assert_eq!(diff.delta_scenarios, -1);
        assert_eq!(diff.delta_rooms, 1);
        assert_eq!(diff.delta_records, 1);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn wipe_registry_personal_data_clears_all_rows_and_vacuums() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_wipe_reg_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        let reg = tmp.join("registry.db");
        let ws1 = tmp.join("ExtHome");
        let ws2 = tmp.join("ExtCabin");

        register_property_db(&reg, &ws1, "HOME-1", "Home Place", "123 Maple St", true).unwrap();
        register_property_db(&reg, &ws2, "CABIN-2", "Lake Cabin", "456 Pine Rd", true).unwrap();
        {
            let conn = open_registry_db(&reg).unwrap();
            set_pref_db(&conn, "owner_name", "Jordan PrivateOwner").unwrap();
            set_pref_db(&conn, "owner_email", "jordan.unique.wipe@example.com").unwrap();
            set_pref_db(&conn, "owner_phone", "555-867-5309").unwrap();
            set_pref_db(&conn, "default_properties_dir", "C:\\PrivateProperties").unwrap();
        }

        let summary = wipe_registry_personal_data_db(&reg).unwrap();
        assert_eq!(summary.properties_removed, 2);
        assert!(summary.preferences_removed >= 4);
        assert!(summary.vacuumed);
        assert!(list_properties_db(&reg).unwrap().is_empty());
        assert!(get_active_property_db(&reg).unwrap().is_none());

        {
            let conn = open_registry_db(&reg).unwrap();
            assert_eq!(get_pref_db(&conn, "owner_name").unwrap(), None);
            assert_eq!(get_pref_db(&conn, "owner_email").unwrap(), None);
            assert_eq!(get_pref_db(&conn, "owner_phone").unwrap(), None);
            assert_eq!(get_pref_db(&conn, "default_properties_dir").unwrap(), None);
        }

        let raw_bytes = fs::read(&reg).unwrap();
        let needle_email = b"jordan.unique.wipe@example.com";
        let needle_phone = b"555-867-5309";
        let needle_addr = b"123 Maple St";
        assert!(!raw_bytes.windows(needle_email.len()).any(|w| w == needle_email));
        assert!(!raw_bytes.windows(needle_phone.len()).any(|w| w == needle_phone));
        assert!(!raw_bytes.windows(needle_addr.len()).any(|w| w == needle_addr));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn structures_uuid_migration_and_sqlite_relational_views_work() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_uuid_views_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let db = tmp.join("parcelcraft.db");

        // Verify WGS84 georeference, appraisal, and plow marker JSON round-trip on PropertyProfile
        let mut prof = PropertyProfile::default();
        prof.name = "Cedar Creek Acreage".to_string();
        prof.origin_lat = Some(44.2505);
        prof.origin_lon = Some(-85.4012);
        prof.north_declination_deg = -6.5;
        prof.crs_epsg = "EPSG:4326".to_string();
        prof.appraisal_json = r#"{"appraisedValueUsd":425000}"#.to_string();
        prof.plow_marker_json = r#"{"spacingFt":25,"setbackFt":1.0}"#.to_string();
        save_profile_db(&db, &prof).unwrap();
        let loaded_prof = get_profile_db(&db).unwrap();
        assert_eq!(loaded_prof.origin_lat, Some(44.2505));
        assert_eq!(loaded_prof.origin_lon, Some(-85.4012));
        assert_eq!(loaded_prof.north_declination_deg, -6.5);
        assert_eq!(loaded_prof.crs_epsg, "EPSG:4326");
        assert!(loaded_prof.appraisal_json.contains("425000"));
        assert!(loaded_prof.plow_marker_json.contains("spacingFt"));

        // Save structure without explicit UUID -> auto-assigns stable UUID; rename code -> tracks former_codes
        let mut st = PropertyStructure {
            id: "STR-WORKSHOP".to_string(),
            uuid: String::new(),
            code: "STR-03".to_string(),
            building_number: None,
            former_codes: Vec::new(),
            name: "South Workshop".to_string(),
            category: "Barn / Shop".to_string(),
            x_ft: 10.0,
            y_ft: -80.0,
            z_ft: 0.0,
            width_ft: 24.0,
            length_ft: 36.0,
            eave_ft: 10.0,
            ridge_ft: 16.0,
            rot_deg: 0.0,
            roof_type: "gable".to_string(),
            wall_color: "#cbd5e1".to_string(),
            roof_color: "#334155".to_string(),
            floor_type: "slab".to_string(),
            has_basement: false,
            basement_depth_ft: 0.0,
            notes: "".to_string(),
            meta_json: "{}".to_string(),
        };
        save_structure_db(&db, &st).unwrap();
        let list1 = list_structures_db(&db).unwrap();
        assert_eq!(list1.len(), 1);
        let assigned_uuid = list1[0].uuid.clone();
        assert!(assigned_uuid.len() >= 16);

        st.uuid = assigned_uuid.clone();
        st.code = "STR-01".to_string();
        st.building_number = Some(1);
        save_structure_db(&db, &st).unwrap();
        let list2 = list_structures_db(&db).unwrap();
        assert_eq!(list2[0].uuid, assigned_uuid);
        assert_eq!(list2[0].code, "STR-01");
        assert_eq!(list2[0].building_number, Some(1));
        assert!(list2[0].former_codes.contains(&"STR-03".to_string()));

        // Seed kv_collections and query all 5 relational SQLite views
        save_collection_records_db(
            &db,
            "rooms",
            &[json!({
                "id": "RM-01",
                "structId": "STR-01",
                "structureUuid": assigned_uuid,
                "name": "Bench Bay",
                "level": "Main",
                "widthFt": 24,
                "lengthFt": 20,
                "sqft": 480
            })],
            &["id", "name"],
        )
        .unwrap();
        save_collection_records_db(
            &db,
            "site_features",
            &[json!({
                "id": "SF-01",
                "type": "driveway",
                "name": "Gravel Entry Lane",
                "color": "#64748b",
                "utilityType": "water_potable",
                "qualityLevel": "QL-B"
            })],
            &["id", "name"],
        )
        .unwrap();
        save_collection_records_db(
            &db,
            "equipment_register",
            &[json!({
                "id": "EQ-01",
                "name": "Well Pressure Tank",
                "category": "Water",
                "structId": "STR-01",
                "manufacturer": "Amtrol",
                "model": "WX-203"
            })],
            &["id", "name"],
        )
        .unwrap();
        save_collection_records_db(
            &db,
            "expenses",
            &[json!({
                "id": "EXP-01",
                "date": "2026-12-20",
                "wpCode": "WP-01",
                "category": "Materials",
                "csiDivision": "Division 26",
                "vendor": "Local Supply",
                "amountUsd": 640.5
            })],
            &["id"],
        )
        .unwrap();
        save_collection_records_db(
            &db,
            "utility_accounts",
            &[json!({
                "id": "UA-01",
                "type": "Electric",
                "provider": "County Co-op",
                "monthlyAvgUsd": 145.0
            })],
            &["id"],
        )
        .unwrap();

        let conn = open_property_db(&db).unwrap();
        let (rm_name, rm_sqft): (String, f64) = conn
            .query_row("SELECT name, area_sqft FROM v_rooms WHERE id = 'RM-01';", [], |r| {
                Ok((r.get(0)?, r.get(1)?))
            })
            .unwrap();
        assert_eq!(rm_name, "Bench Bay");
        assert_eq!(rm_sqft, 480.0);

        let (sf_type, sf_ql): (String, String) = conn
            .query_row(
                "SELECT feature_type, quality_level FROM v_site_features WHERE id = 'SF-01';",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(sf_type, "driveway");
        assert_eq!(sf_ql, "QL-B");

        let eq_model: String = conn
            .query_row("SELECT model FROM v_equipment WHERE id = 'EQ-01';", [], |r| r.get(0))
            .unwrap();
        assert_eq!(eq_model, "WX-203");

        let (exp_amt, exp_csi): (f64, String) = conn
            .query_row(
                "SELECT amount_usd, csi_division FROM v_expenses WHERE id = 'EXP-01';",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(exp_amt, 640.5);
        assert_eq!(exp_csi, "Division 26");

        let ua_provider: String = conn
            .query_row(
                "SELECT provider FROM v_utility_accounts WHERE id = 'UA-01';",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(ua_provider, "County Co-op");

        let _ = fs::remove_dir_all(&tmp);
    }
}
