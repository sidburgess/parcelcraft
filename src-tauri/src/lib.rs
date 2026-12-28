pub mod db;
pub mod local_ai;
pub mod zip_archive;

use db::{
    backup_property_db_snapshot, delete_structure_db, get_active_property_db, get_kv_blob_db,
    get_pref_db, get_profile_db, get_property_db_health, inspect_property_db_backup_diff,
    list_properties_db, list_property_db_backups, list_structures_db, load_collection_records_db,
    load_scenarios_db, maybe_run_daily_auto_backup, open_property_db, open_registry_db,
    prune_old_db_backups, put_kv_blob_db, register_property_db,
    registry_db_path_default, remove_property_db, restore_property_db_snapshot,
    save_collection_records_db, save_profile_db, save_structure_db, set_active_property_db,
    set_pref_db, sync_scenarios_db, wipe_registry_personal_data_db, BackupDiffSummary,
    BackupSnapshotInfo, DbHealthReport, PropertyProfile, PropertyStructure, RegisteredProperty,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::time::UNIX_EPOCH;

const MAX_PHOTO_BYTES: u64 = 25 * 1024 * 1024;
const MAX_EXPORT_PNG_BYTES: usize = 30 * 1024 * 1024;
const MAX_EXPORT_BINARY_BYTES: usize = 250 * 1024 * 1024;
const MAX_EXPORT_TEXT_BYTES: usize = 20 * 1024 * 1024;

pub fn is_safe_open_file_ext(path: &Path) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    matches!(
        ext.to_ascii_lowercase().as_str(),
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp" | "pdf" | "txt" | "md"
            | "csv" | "json" | "svg" | "dxf" | "html" | "htm" | "docx" | "xlsx" | "pptx"
            | "geojson" | "kml" | "gpx" | "ics" | "glb" | "gltf" | "obj" | "zip"
    )
}

pub fn is_forbidden_export_ext(filename: &str) -> bool {
    let Some(ext) = Path::new(filename.trim()).extension().and_then(|e| e.to_str()) else {
        return false;
    };
    matches!(
        ext.to_ascii_lowercase().as_str(),
        "exe" | "bat" | "cmd" | "ps1" | "vbs" | "vbe" | "js" | "jse" | "msi"
            | "msp" | "lnk" | "scr" | "com" | "pif" | "dll" | "sys" | "hta" | "reg"
    )
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceStatus {
    pub workspace_path: String,
    pub property_id: String,
    pub db_path: String,
    pub exists: bool,
    pub photo_count: usize,
    pub scenario_file_count: usize,
    pub total_photo_count: usize,
    pub exports_dir: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspacePhoto {
    pub rel_path: String,
    pub file_name: String,
    pub folder: String,
    pub category: String,
    pub struct_tag: String,
    pub size_bytes: u64,
    pub modified_secs: u64,
    #[serde(default)]
    pub date_taken: Option<String>,
    #[serde(default)]
    pub gps_lat: Option<f64>,
    #[serde(default)]
    pub gps_lon: Option<f64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDocument {
    pub rel_path: String,
    pub file_name: String,
    pub ext: String,
    pub folder: String,
    pub category: String,
    pub size_bytes: u64,
    pub modified_secs: u64,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ExportFileResult {
    pub saved_path: String,
    pub rel_path: String,
    pub bytes: usize,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default)]
    pub workspace_path: String,
    #[serde(default = "default_theme_str")]
    pub theme: String,
    #[serde(default = "default_contingency")]
    pub contingency_pct: f64,
    #[serde(default = "default_auto_watch")]
    pub auto_watch_drive: bool,
    #[serde(default)]
    pub owner_name: String,
    #[serde(default)]
    pub owner_email: String,
    #[serde(default)]
    pub owner_phone: String,
    #[serde(default)]
    pub default_properties_dir: String,
    #[serde(default)]
    pub backup_destination_dir: String,
    #[serde(default)]
    pub default_labor_rate: f64,
    #[serde(default = "default_units_str")]
    pub preferred_units: String,
    #[serde(default = "default_backup_retention")]
    pub backup_retention: usize,
    #[serde(default)]
    pub show_startup_overview: bool,
    #[serde(default)]
    pub startup_overview_completed: bool,
    #[serde(default)]
    pub last_seen_whats_new_version: String,
}

fn default_theme_str() -> String { "light".to_string() }
fn default_contingency() -> f64 { 15.0 }
fn default_auto_watch() -> bool { true }
fn default_units_str() -> String { "imperial".to_string() }
fn default_backup_retention() -> usize { 20 }

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AutoBackupResult {
    pub created: bool,
    pub rel_path: Option<String>,
    pub pruned_count: usize,
    #[serde(default)]
    pub mirror_path: Option<String>,
    #[serde(default)]
    pub mirror_warning: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            workspace_path: String::new(),
            theme: default_theme_str(),
            contingency_pct: default_contingency(),
            auto_watch_drive: default_auto_watch(),
            owner_name: String::new(),
            owner_email: String::new(),
            owner_phone: String::new(),
            default_properties_dir: String::new(),
            backup_destination_dir: String::new(),
            default_labor_rate: 0.0,
            preferred_units: default_units_str(),
            backup_retention: default_backup_retention(),
            show_startup_overview: false,
            startup_overview_completed: false,
            last_seen_whats_new_version: String::new(),
        }
    }
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDigest {
    pub photo_count: usize,
    pub scenario_count: usize,
    pub scenario_sig: u64,
    pub pins_sig: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CostBookData {
    #[serde(default)]
    pub diy_hourly_rate: f64,
    #[serde(default)]
    pub overrides: BTreeMap<String, f64>,
}

impl Default for CostBookData {
    fn default() -> Self {
        Self {
            diy_hourly_rate: 0.0,
            overrides: BTreeMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupResult {
    pub backup_dir: String,
    pub rel_path: String,
    pub file_count: usize,
    pub total_bytes: u64,
    #[serde(default)]
    pub mirror_path: Option<String>,
    #[serde(default)]
    pub mirror_warning: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PropertyArchiveEstimate {
    pub db_bytes: u64,
    pub media_file_count: usize,
    pub media_bytes: u64,
    pub estimated_zip_bytes_core: u64,
    pub estimated_zip_bytes_with_media: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestorePropertyArchiveResult {
    pub pre_restore_backup_path: String,
    pub pre_restore_rel_path: String,
    pub restored_db: bool,
    pub restored_media_files: usize,
    pub bundle_json: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LegacyImportResult {
    pub scenarios_imported: usize,
    pub collections_imported: usize,
    pub csv_rows_imported: usize,
    pub has_rich_pack: bool,
}

pub fn sanitize_cost_book(mut cb: CostBookData) -> CostBookData {
    cb.diy_hourly_rate = if cb.diy_hourly_rate.is_finite() {
        cb.diy_hourly_rate.clamp(0.0, 500.0)
    } else {
        0.0
    };
    let clean_overrides = cb
        .overrides
        .into_iter()
        .filter_map(|(k, v)| {
            let trimmed = k.trim();
            if trimmed.is_empty() || !v.is_finite() || v <= 0.0 {
                None
            } else {
                Some((trimmed.to_string(), v.clamp(0.01, 100000.0)))
            }
        })
        .collect();
    cb.overrides = clean_overrides;
    cb
}

pub fn sanitize_app_settings(mut s: AppSettings) -> AppSettings {
    s.workspace_path = s.workspace_path.trim().to_string();
    s.theme = if s.theme.trim().eq_ignore_ascii_case("dark") {
        "dark".to_string()
    } else if s.theme.trim().eq_ignore_ascii_case("high-contrast") {
        "high-contrast".to_string()
    } else {
        "light".to_string()
    };
    s.contingency_pct = if s.contingency_pct.is_finite() {
        s.contingency_pct.clamp(0.0, 100.0)
    } else {
        15.0
    };
    s.owner_name = s.owner_name.trim().to_string();
    s.owner_email = s.owner_email.trim().to_string();
    s.owner_phone = s.owner_phone.trim().to_string();
    s.default_properties_dir = s.default_properties_dir.trim().to_string();
    s.backup_destination_dir = s.backup_destination_dir.trim().to_string();
    s.default_labor_rate = if s.default_labor_rate.is_finite() {
        s.default_labor_rate.clamp(0.0, 500.0)
    } else {
        0.0
    };
    s.preferred_units = if s.preferred_units.trim().eq_ignore_ascii_case("metric") {
        "metric".to_string()
    } else {
        "imperial".to_string()
    };
    s.backup_retention = s.backup_retention.clamp(3, 200);
    s.last_seen_whats_new_version = s.last_seen_whats_new_version.trim().to_string();
    s
}

pub fn load_app_settings_from_registry(reg_path: &Path) -> AppSettings {
    let Ok(conn) = open_registry_db(reg_path) else {
        return AppSettings::default();
    };
    let active_ws = get_active_property_db(reg_path)
        .ok()
        .flatten()
        .map(|p| p.workspace_path)
        .unwrap_or_default();
    let theme = get_pref_db(&conn, "theme")
        .ok()
        .flatten()
        .unwrap_or_else(|| "light".to_string());
    let contingency_pct = get_pref_db(&conn, "contingency_pct")
        .ok()
        .flatten()
        .and_then(|v| v.parse::<f64>().ok())
        .unwrap_or(15.0);
    let auto_watch_drive = get_pref_db(&conn, "auto_watch_drive")
        .ok()
        .flatten()
        .map(|v| v != "false")
        .unwrap_or(true);
    let owner_name = get_pref_db(&conn, "owner_name").ok().flatten().unwrap_or_default();
    let owner_email = get_pref_db(&conn, "owner_email").ok().flatten().unwrap_or_default();
    let owner_phone = get_pref_db(&conn, "owner_phone").ok().flatten().unwrap_or_default();
    let default_properties_dir = get_pref_db(&conn, "default_properties_dir").ok().flatten().unwrap_or_default();
    let backup_destination_dir = get_pref_db(&conn, "backup_destination_dir").ok().flatten().unwrap_or_default();
    let default_labor_rate = get_pref_db(&conn, "default_labor_rate")
        .ok()
        .flatten()
        .and_then(|v| v.parse::<f64>().ok())
        .unwrap_or(0.0);
    let preferred_units = get_pref_db(&conn, "preferred_units")
        .ok()
        .flatten()
        .unwrap_or_else(|| "imperial".to_string());
    let backup_retention = get_pref_db(&conn, "backup_retention")
        .ok()
        .flatten()
        .and_then(|v| v.parse::<usize>().ok())
        .unwrap_or_else(default_backup_retention);
    let show_startup_overview = get_pref_db(&conn, "show_startup_overview")
        .ok()
        .flatten()
        .map(|v| v == "true")
        .unwrap_or(false);
    let startup_overview_completed = get_pref_db(&conn, "startup_overview_completed")
        .ok()
        .flatten()
        .map(|v| v == "true")
        .unwrap_or(false);
    let last_seen_whats_new_version = get_pref_db(&conn, "last_seen_whats_new_version")
        .ok()
        .flatten()
        .unwrap_or_default();
    sanitize_app_settings(AppSettings {
        workspace_path: active_ws,
        theme,
        contingency_pct,
        auto_watch_drive,
        owner_name,
        owner_email,
        owner_phone,
        default_properties_dir,
        backup_destination_dir,
        default_labor_rate,
        preferred_units,
        backup_retention,
        show_startup_overview,
        startup_overview_completed,
        last_seen_whats_new_version,
    })
}

pub fn save_app_settings_to_registry(reg_path: &Path, settings: &AppSettings) -> Result<AppSettings, String> {
    let mut clean = sanitize_app_settings(settings.clone());
    let conn = open_registry_db(reg_path)?;
    set_pref_db(&conn, "theme", &clean.theme)?;
    set_pref_db(&conn, "contingency_pct", &format!("{:.2}", clean.contingency_pct))?;
    set_pref_db(
        &conn,
        "auto_watch_drive",
        if clean.auto_watch_drive { "true" } else { "false" },
    )?;
    set_pref_db(&conn, "owner_name", &clean.owner_name)?;
    set_pref_db(&conn, "owner_email", &clean.owner_email)?;
    set_pref_db(&conn, "owner_phone", &clean.owner_phone)?;
    set_pref_db(&conn, "default_properties_dir", &clean.default_properties_dir)?;
    set_pref_db(&conn, "backup_destination_dir", &clean.backup_destination_dir)?;
    set_pref_db(&conn, "default_labor_rate", &format!("{:.2}", clean.default_labor_rate))?;
    set_pref_db(&conn, "preferred_units", &clean.preferred_units)?;
    set_pref_db(&conn, "backup_retention", &clean.backup_retention.to_string())?;
    set_pref_db(
        &conn,
        "show_startup_overview",
        if clean.show_startup_overview { "true" } else { "false" },
    )?;
    set_pref_db(
        &conn,
        "startup_overview_completed",
        if clean.startup_overview_completed { "true" } else { "false" },
    )?;
    set_pref_db(&conn, "last_seen_whats_new_version", &clean.last_seen_whats_new_version)?;
    if !clean.workspace_path.is_empty() {
        let ws = PathBuf::from(&clean.workspace_path);
        let prop = register_property_db(reg_path, &ws, "", "", "", true)?;
        clean.workspace_path = prop.workspace_path;
    }
    Ok(clean)
}

fn resolve_active_property_context() -> Option<(RegisteredProperty, PathBuf, PathBuf)> {
    let reg = registry_db_path_default();
    if let Ok(custom) = std::env::var("PARCELCRAFT_WORKSPACE") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            let ws = PathBuf::from(trimmed);
            if let Ok(prop) = register_property_db(&reg, &ws, "", "", "", false) {
                let dbp = PathBuf::from(&prop.db_path);
                return Some((prop, ws, dbp));
            }
        }
    }
    let prop = get_active_property_db(&reg).ok().flatten()?;
    let ws = PathBuf::from(&prop.workspace_path);
    let dbp = PathBuf::from(&prop.db_path);
    Some((prop, ws, dbp))
}

fn resolve_active_workspace_and_db() -> Result<(PathBuf, PathBuf), String> {
    let (_, ws, dbp) = resolve_active_property_context()
        .ok_or_else(|| "No active property selected. Create or open a property workspace first.".to_string())?;
    Ok((ws, dbp))
}

fn exports_dir_for(root: &Path) -> PathBuf {
    let legacy = root.join("07 - 3D Model & Plans");
    if legacy.is_dir() {
        legacy.join("Exports")
    } else {
        root.join("Exports")
    }
}

fn backups_dir_for(root: &Path) -> PathBuf {
    let legacy = root.join("07 - 3D Model & Plans");
    if legacy.is_dir() {
        legacy.join("Backups")
    } else {
        root.join("Backups")
    }
}

fn field_log_md_path_for(root: &Path) -> PathBuf {
    let legacy = root.join("00 - Overview & Master Index");
    if legacy.is_dir() {
        legacy.join("Field_Capture_Log.md")
    } else {
        root.join("Field_Capture_Log.md")
    }
}

pub fn find_rich_pack_file(root: &Path) -> Option<PathBuf> {
    let candidates = [
        root.join("parcelcraft-rich-pack.json"),
        root.join("07 - 3D Model & Plans").join("parcelcraft-rich-pack.json"),
        root.join("parcelcraft-rich-pack.js"),
        root.join("07 - 3D Model & Plans").join("parcelcraft-rich-pack.js"),
    ];
    candidates.into_iter().find(|p| p.is_file())
}

pub fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 { TABLE[((triple >> 6) & 0x3f) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[(triple & 0x3f) as usize] as char } else { '=' });
    }
    out
}

pub fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let clean: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();
    if clean.is_empty() {
        return Ok(Vec::new());
    }
    if clean.len() % 4 != 0 {
        return Err("Invalid base64 length".to_string());
    }
    let val_of = |b: u8| -> Result<u8, String> {
        match b {
            b'A'..=b'Z' => Ok(b - b'A'),
            b'a'..=b'z' => Ok(b - b'a' + 26),
            b'0'..=b'9' => Ok(b - b'0' + 52),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err("Invalid base64 character".to_string()),
        }
    };
    let mut out = Vec::with_capacity((clean.len() / 4) * 3);
    for chunk in clean.chunks(4) {
        let a = val_of(chunk[0])?;
        let b = val_of(chunk[1])?;
        let pad_c = chunk[2] == b'=';
        let pad_d = chunk[3] == b'=';
        let c = if pad_c { 0 } else { val_of(chunk[2])? };
        let d = if pad_d { 0 } else { val_of(chunk[3])? };
        let triple = ((a as u32) << 18) | ((b as u32) << 12) | ((c as u32) << 6) | (d as u32);
        out.push(((triple >> 16) & 0xff) as u8);
        if !pad_c {
            out.push(((triple >> 8) & 0xff) as u8);
        }
        if !pad_d {
            out.push((triple & 0xff) as u8);
        }
    }
    Ok(out)
}

pub fn resolve_safe_workspace_file(root: &Path, rel_path: &str) -> Result<PathBuf, String> {
    let trimmed = rel_path.trim();
    if trimmed.is_empty() {
        return Err("Empty path".to_string());
    }
    let rel = Path::new(trimmed);
    if rel.is_absolute() {
        return Err("Absolute path not allowed".to_string());
    }
    let mut clean = PathBuf::new();
    for comp in rel.components() {
        match comp {
            Component::Normal(part) => clean.push(part),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err("Invalid path traversal".to_string());
            }
        }
    }
    if clean.as_os_str().is_empty() {
        return Err("Empty resolved path".to_string());
    }
    let joined = root.join(&clean);
    let canon_root = fs::canonicalize(root).map_err(|e| format!("Invalid workspace root: {e}"))?;
    let canon_target = fs::canonicalize(&joined).map_err(|e| format!("File not found: {e}"))?;
    if !canon_target.starts_with(&canon_root) {
        return Err("Path escapes workspace".to_string());
    }
    Ok(canon_target)
}

fn infer_photo_category_and_tag(rel_path: &str) -> (String, String) {
    let lower = rel_path.to_ascii_lowercase();
    let mut tag = String::new();
    if let Some(pos) = lower.find("str-") {
        let code: String = lower[pos..].chars().take(6).collect();
        if code.len() == 6 {
            tag = code.to_ascii_uppercase();
        }
    } else if ["site", "pasture", "survey", "listing", "aerial", "lot", "yard"]
        .iter()
        .any(|kw| lower.contains(kw))
    {
        tag = "SITE".to_string();
    }

    let category = if lower.contains("inbox") {
        "Inbox"
    } else if lower.contains("historical") || lower.contains("archive") {
        "Historical"
    } else if lower.contains("project") {
        "Projects"
    } else if lower.contains("site") || lower.contains("survey") || lower.contains("aerial") {
        "Site & Surveys"
    } else if lower.contains("str-01") || lower.contains("house") {
        "Main House"
    } else if lower.contains("structure") || lower.contains("barn") || lower.contains("garage") || lower.contains("str-") {
        "Structures"
    } else {
        "Photos"
    };
    (category.to_string(), tag)
}

fn infer_doc_category(rel_path: &str) -> String {
    let lower = rel_path.to_ascii_lowercase();
    if lower.contains("export") {
        "Exports"
    } else if lower.contains("warrant") {
        "Warranties"
    } else if lower.contains("receipt") || lower.contains("invoice") {
        "Receipts"
    } else if lower.contains("manual") {
        "Manuals"
    } else if lower.contains("project") {
        "Projects"
    } else if lower.contains("acquisition") || lower.contains("legal") || lower.contains("title") || lower.contains("deed") {
        "Legal & Title"
    } else if lower.contains("site") || lower.contains("utilit") || lower.contains("survey") {
        "Site & Utilities"
    } else {
        "Other"
    }
    .to_string()
}

struct WalkedFile {
    rel_path: String,
    file_name: String,
    ext_lower: String,
    folder: String,
    size_bytes: u64,
    modified_secs: u64,
}

fn walk_workspace_files(root: &Path, skip_dirs: &[&str], exts: &[&str]) -> Vec<WalkedFile> {
    if !root.exists() {
        return Vec::new();
    }
    let mut stack = vec![root.to_path_buf()];
    let mut out = Vec::new();
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                let name = p.file_name().and_then(|s| s.to_str()).unwrap_or("");
                let lower = name.to_ascii_lowercase();
                if name.starts_with('.') || skip_dirs.iter().any(|d| *d == lower) {
                    continue;
                }
                stack.push(p);
                continue;
            }
            if !p.is_file() {
                continue;
            }
            let ext_lower = p
                .extension()
                .and_then(|s| s.to_str())
                .map(|s| s.to_ascii_lowercase())
                .unwrap_or_default();
            if !exts.iter().any(|allowed| *allowed == ext_lower) {
                continue;
            }
            let Ok(rel) = p.strip_prefix(root) else {
                continue;
            };
            let rel_path = rel.to_string_lossy().replace('\\', "/");
            let file_name = p
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let folder = p
                .parent()
                .and_then(|par| par.file_name())
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let (size_bytes, modified_secs) = p
                .metadata()
                .map(|m| {
                    let secs = m
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_secs())
                        .unwrap_or(0);
                    (m.len(), secs)
                })
                .unwrap_or((0, 0));
            out.push(WalkedFile {
                rel_path,
                file_name,
                ext_lower,
                folder,
                size_bytes,
                modified_secs,
            });
        }
    }
    out.sort_by(|a, b| {
        b.modified_secs
            .cmp(&a.modified_secs)
            .then_with(|| a.file_name.cmp(&b.file_name))
    });
    out
}

pub fn extract_jpeg_exif_date_taken(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 21 || bytes[0] != 0xFF || bytes[1] != 0xD8 {
        return None;
    }
    let slice = &bytes[..bytes.len().min(65536)];
    for i in 0..slice.len().saturating_sub(18) {
        let w = &slice[i..i + 19];
        // Match ASCII "YYYY:MM:DD HH:MM:SS"
        if (w[0] == b'1' || w[0] == b'2')
            && w[1].is_ascii_digit()
            && w[2].is_ascii_digit()
            && w[3].is_ascii_digit()
            && w[4] == b':'
            && w[5].is_ascii_digit()
            && w[6].is_ascii_digit()
            && w[7] == b':'
            && w[8].is_ascii_digit()
            && w[9].is_ascii_digit()
            && w[10] == b' '
            && w[11].is_ascii_digit()
            && w[12].is_ascii_digit()
            && w[13] == b':'
            && w[14].is_ascii_digit()
            && w[15].is_ascii_digit()
            && w[16] == b':'
            && w[17].is_ascii_digit()
            && w[18].is_ascii_digit()
        {
            if let Ok(s) = std::str::from_utf8(&w[..10]) {
                return Some(s.replace(':', "-"));
            }
        }
    }
    None
}

pub fn extract_jpeg_exif_gps(bytes: &[u8]) -> Option<(f64, f64)> {
    if bytes.len() < 16 || bytes[0] != 0xFF || bytes[1] != 0xD8 {
        return None;
    }
    // Locate APP1 (0xFF 0xE1) EXIF segment
    let mut pos = 2usize;
    let mut app1_range: Option<(usize, usize)> = None;
    while pos + 4 <= bytes.len() {
        if bytes[pos] != 0xFF {
            break;
        }
        while pos < bytes.len() && bytes[pos] == 0xFF {
            pos += 1;
        }
        if pos >= bytes.len() {
            break;
        }
        let marker = bytes[pos];
        pos += 1;
        if marker == 0xDA || marker == 0xD9 {
            break;
        }
        if marker == 0x01 || (0xD0..=0xD7).contains(&marker) {
            continue;
        }
        if pos + 2 > bytes.len() {
            break;
        }
        let seg_len = u16::from_be_bytes([bytes[pos], bytes[pos + 1]]) as usize;
        if seg_len < 2 || pos + seg_len > bytes.len() {
            break;
        }
        let payload_start = pos + 2;
        let payload_end = pos + seg_len;
        if marker == 0xE1
            && payload_end.saturating_sub(payload_start) >= 14
            && &bytes[payload_start..payload_start + 6] == b"Exif\0\0"
        {
            app1_range = Some((payload_start + 6, payload_end));
            break;
        }
        pos = payload_end;
    }

    let (tiff_start, app1_end) = app1_range?;
    if tiff_start + 8 > app1_end {
        return None;
    }
    let little = match &bytes[tiff_start..tiff_start + 2] {
        b"II" => true,
        b"MM" => false,
        _ => return None,
    };
    let read_u16 = |rel: usize| -> Option<u16> {
        let s = tiff_start.checked_add(rel)?;
        let e = s.checked_add(2)?;
        if e > app1_end {
            return None;
        }
        Some(if little {
            u16::from_le_bytes([bytes[s], bytes[s + 1]])
        } else {
            u16::from_be_bytes([bytes[s], bytes[s + 1]])
        })
    };
    let read_u32 = |rel: usize| -> Option<u32> {
        let s = tiff_start.checked_add(rel)?;
        let e = s.checked_add(4)?;
        if e > app1_end {
            return None;
        }
        Some(if little {
            u32::from_le_bytes([bytes[s], bytes[s + 1], bytes[s + 2], bytes[s + 3]])
        } else {
            u32::from_be_bytes([bytes[s], bytes[s + 1], bytes[s + 2], bytes[s + 3]])
        })
    };
    let read_dms = |rel: usize| -> Option<f64> {
        let mut vals = [0.0f64; 3];
        for (i, slot) in vals.iter_mut().enumerate() {
            let num = read_u32(rel.checked_add(i * 8)?)?;
            let den = read_u32(rel.checked_add(i * 8 + 4)?)?;
            if den == 0 {
                return None;
            }
            *slot = (num as f64) / (den as f64);
        }
        Some(vals[0] + vals[1] / 60.0 + vals[2] / 3600.0)
    };

    if read_u16(2)? != 42 {
        return None;
    }
    let ifd0_off = read_u32(4)? as usize;
    let ifd0_count = read_u16(ifd0_off)? as usize;
    let mut gps_ifd_off: Option<usize> = None;
    for i in 0..ifd0_count {
        let entry = ifd0_off.checked_add(2)?.checked_add(i.checked_mul(12)?)?;
        if read_u16(entry)? == 0x8825 {
            gps_ifd_off = Some(read_u32(entry + 8)? as usize);
            break;
        }
    }
    let gps_off = gps_ifd_off?;
    let gps_count = read_u16(gps_off)? as usize;
    let mut lat_ref: Option<char> = None;
    let mut lon_ref: Option<char> = None;
    let mut lat_dms: Option<f64> = None;
    let mut lon_dms: Option<f64> = None;
    for i in 0..gps_count {
        let entry = gps_off.checked_add(2)?.checked_add(i.checked_mul(12)?)?;
        let tag = read_u16(entry)?;
        let count = read_u32(entry + 4)?;
        match tag {
            0x0001 => {
                let b = *bytes.get(tiff_start.checked_add(entry + 8)?)?;
                let ch = (b as char).to_ascii_uppercase();
                if ch == 'N' || ch == 'S' {
                    lat_ref = Some(ch);
                }
            }
            0x0002 if count >= 3 => {
                let val_off = read_u32(entry + 8)? as usize;
                lat_dms = read_dms(val_off);
            }
            0x0003 => {
                let b = *bytes.get(tiff_start.checked_add(entry + 8)?)?;
                let ch = (b as char).to_ascii_uppercase();
                if ch == 'E' || ch == 'W' {
                    lon_ref = Some(ch);
                }
            }
            0x0004 if count >= 3 => {
                let val_off = read_u32(entry + 8)? as usize;
                lon_dms = read_dms(val_off);
            }
            _ => {}
        }
    }
    let mut lat = lat_dms?;
    let mut lon = lon_dms?;
    if lat_ref == Some('S') {
        lat = -lat;
    }
    if lon_ref == Some('W') {
        lon = -lon;
    }
    if !lat.is_finite() || !lon.is_finite() || !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return None;
    }
    Some((lat, lon))
}

/// Losslessly strips EXIF/GPS (APP1 Exif/XMP), IPTC (APP13), and COM metadata
/// segments from JPEG byte streams while preserving image pixels and color profiles.
pub fn strip_jpeg_exif_metadata(bytes: &[u8]) -> Vec<u8> {
    if bytes.len() < 4 || bytes[0] != 0xFF || bytes[1] != 0xD8 {
        return bytes.to_vec();
    }
    let mut out = Vec::with_capacity(bytes.len());
    out.extend_from_slice(&[0xFF, 0xD8]);
    let mut pos = 2usize;
    while pos < bytes.len() {
        if bytes[pos] != 0xFF {
            out.extend_from_slice(&bytes[pos..]);
            break;
        }
        let ff_start = pos;
        while pos < bytes.len() && bytes[pos] == 0xFF {
            pos += 1;
        }
        if pos >= bytes.len() {
            out.extend_from_slice(&bytes[ff_start..]);
            break;
        }
        let marker = bytes[pos];
        pos += 1;
        if marker == 0xDA || marker == 0xD9 {
            out.extend_from_slice(&bytes[ff_start..]);
            break;
        }
        if marker == 0x00 || marker == 0x01 || (0xD0..=0xD7).contains(&marker) {
            out.extend_from_slice(&[0xFF, marker]);
            continue;
        }
        if pos + 2 > bytes.len() {
            out.extend_from_slice(&bytes[ff_start..]);
            break;
        }
        let seg_len = u16::from_be_bytes([bytes[pos], bytes[pos + 1]]) as usize;
        if seg_len < 2 || pos + seg_len > bytes.len() {
            out.extend_from_slice(&bytes[ff_start..]);
            break;
        }
        let payload = &bytes[pos + 2..pos + seg_len];
        let is_metadata_seg = (marker == 0xE1
            && (payload.starts_with(b"Exif\0\0")
                || payload.starts_with(b"http://ns.adobe.com/xap/")
                || payload.starts_with(b"http://ns.adobe.com/xmp/")))
            || marker == 0xED
            || marker == 0xFE;
        if !is_metadata_seg {
            out.push(0xFF);
            out.push(marker);
            out.extend_from_slice(&bytes[pos..pos + seg_len]);
        }
        pos += seg_len;
    }
    out
}

fn read_jpeg_exif_from_path(path: &Path) -> (Option<String>, Option<f64>, Option<f64>) {
    let ext = match path.extension().and_then(|e| e.to_str()) {
        Some(e) => e.to_ascii_lowercase(),
        None => return (None, None, None),
    };
    if ext != "jpg" && ext != "jpeg" {
        return (None, None, None);
    }
    use std::io::Read;
    let mut f = match fs::File::open(path) {
        Ok(f) => f,
        Err(_) => return (None, None, None),
    };
    let mut buf = vec![0u8; 65536];
    let n = match f.read(&mut buf) {
        Ok(n) => n,
        Err(_) => return (None, None, None),
    };
    buf.truncate(n);
    let dt = extract_jpeg_exif_date_taken(&buf);
    let (gps_lat, gps_lon) = match extract_jpeg_exif_gps(&buf) {
        Some((la, lo)) => (Some(la), Some(lo)),
        None => (None, None),
    };
    (dt, gps_lat, gps_lon)
}

pub fn index_photos_in_dir(root: &Path) -> Result<Vec<WorkspacePhoto>, String> {
    let files = walk_workspace_files(
        root,
        &["node_modules", "target", "scenarios", "exports", "backups"],
        &["jpg", "jpeg", "png", "webp"],
    );
    Ok(files
        .into_iter()
        .map(|f| {
            let (category, struct_tag) = infer_photo_category_and_tag(&f.rel_path);
            let (date_taken, gps_lat, gps_lon) = read_jpeg_exif_from_path(&root.join(&f.rel_path));
            WorkspacePhoto {
                rel_path: f.rel_path,
                file_name: f.file_name,
                folder: f.folder,
                category,
                struct_tag,
                size_bytes: f.size_bytes,
                modified_secs: f.modified_secs,
                date_taken,
                gps_lat,
                gps_lon,
            }
        })
        .collect())
}

pub fn index_documents_in_dir(root: &Path) -> Result<Vec<WorkspaceDocument>, String> {
    let files = walk_workspace_files(
        root,
        &["node_modules", "target", "scenarios", "backups"],
        &["pdf", "md", "csv", "xlsx", "xls", "docx", "doc", "txt", "html", "dxf", "svg"],
    );
    Ok(files
        .into_iter()
        .map(|f| {
            let category = infer_doc_category(&f.rel_path);
            WorkspaceDocument {
                rel_path: f.rel_path,
                file_name: f.file_name,
                ext: f.ext_lower.to_ascii_uppercase(),
                folder: f.folder,
                category,
                size_bytes: f.size_bytes,
                modified_secs: f.modified_secs,
            }
        })
        .collect())
}

pub fn read_photo_data_url_in_dir(root: &Path, rel_path: &str) -> Result<String, String> {
    let target = resolve_safe_workspace_file(root, rel_path)?;
    let ext = target
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        _ => return Err("Unsupported photo extension".to_string()),
    };
    let meta = fs::metadata(&target).map_err(|e| format!("Failed reading metadata: {e}"))?;
    if meta.len() > MAX_PHOTO_BYTES {
        return Err(format!("Photo exceeds 25 MB limit ({} bytes)", meta.len()));
    }
    let bytes = fs::read(&target).map_err(|e| format!("Failed reading photo: {e}"))?;
    Ok(format!("data:{mime};base64,{}", encode_base64(&bytes)))
}

fn write_export_bytes_in_dir(
    root: &Path,
    filename: &str,
    bytes: &[u8],
    allowed_exts: &[&str],
    subfolder: Option<&str>,
) -> Result<ExportFileResult, String> {
    let leaf = filename.rsplit(['/', '\\']).next().unwrap_or(filename);
    let filtered: String = leaf
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(*c, '-' | '_' | '.' | ' '))
        .collect();
    let clean_name = filtered.trim_start_matches(['.', ' ']).trim();
    let Some((stem, ext)) = clean_name.rsplit_once('.') else {
        return Err("Export filename must include a valid extension".to_string());
    };
    let clean_stem = stem.trim_matches(['.', ' ']);
    let ext_lower = ext.to_ascii_lowercase();
    if clean_stem.is_empty() || !allowed_exts.iter().any(|allowed| *allowed == ext_lower) {
        return Err("Invalid export filename or unsupported extension".to_string());
    }
    let final_name = format!("{clean_stem}.{ext_lower}");

    let mut dir = exports_dir_for(root);
    if let Some(sub) = subfolder {
        let sub_clean: String = sub
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || matches!(*c, '-' | '_' | ' '))
            .collect();
        let sub_trimmed = sub_clean.trim();
        if !sub_trimmed.is_empty() {
            dir = dir.join(sub_trimmed);
        }
    }
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating exports dir {}: {e}", dir.display()))?;
    let target = dir.join(&final_name);
    fs::write(&target, bytes).map_err(|e| format!("Failed writing export {}: {e}", target.display()))?;
    let rel_path = target
        .strip_prefix(root)
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_else(|_| final_name.clone());
    Ok(ExportFileResult {
        saved_path: target.to_string_lossy().into_owned(),
        rel_path,
        bytes: bytes.len(),
    })
}

pub fn export_file_in_dir(
    root: &Path,
    filename: &str,
    content: &str,
    subfolder: Option<&str>,
) -> Result<ExportFileResult, String> {
    if content.len() > MAX_EXPORT_TEXT_BYTES {
        return Err(format!("Export exceeds 20 MB limit ({} bytes)", content.len()));
    }
    if is_forbidden_export_ext(filename) {
        return Err("Blocked exporting executable or script file type.".to_string());
    }
    write_export_bytes_in_dir(
        root,
        filename,
        content.as_bytes(),
        &[
            "csv", "json", "md", "html", "txt", "dxf", "svg",
            "geojson", "kml", "gpx", "ics", "gltf", "obj",
        ],
        subfolder,
    )
}

pub fn export_binary_in_dir(
    root: &Path,
    filename: &str,
    bytes: &[u8],
    subfolder: Option<&str>,
) -> Result<ExportFileResult, String> {
    if bytes.len() > MAX_EXPORT_BINARY_BYTES {
        return Err(format!("Binary export exceeds 250 MB limit ({} bytes)", bytes.len()));
    }
    if is_forbidden_export_ext(filename) {
        return Err("Blocked exporting executable or script file type.".to_string());
    }
    write_export_bytes_in_dir(
        root,
        filename,
        bytes,
        &["png", "jpg", "jpeg", "webp", "pdf", "glb", "zip"],
        subfolder,
    )
}

pub fn write_chosen_save_as_file(
    target_path: &Path,
    content: Option<&str>,
    base64_payload: Option<&str>,
) -> Result<ExportFileResult, String> {
    let fname = target_path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("");
    if fname.is_empty() {
        return Err("Destination filename is required".to_string());
    }
    if is_forbidden_export_ext(fname) {
        return Err("Blocked saving executable or script file type.".to_string());
    }
    let bytes: Vec<u8> = if let Some(b64) = base64_payload {
        let payload = b64
            .split_once(";base64,")
            .map(|(_, rest)| rest)
            .unwrap_or(b64);
        let decoded = decode_base64(payload)?;
        if decoded.len() > MAX_EXPORT_BINARY_BYTES {
            return Err(format!("Export exceeds 250 MB limit ({} bytes)", decoded.len()));
        }
        decoded
    } else if let Some(txt) = content {
        if txt.len() > MAX_EXPORT_TEXT_BYTES {
            return Err(format!("Export exceeds 20 MB limit ({} bytes)", txt.len()));
        }
        txt.as_bytes().to_vec()
    } else {
        return Err("No export content provided".to_string());
    };
    if let Some(parent) = target_path.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Destination folder '{}' is unavailable: {e}", parent.display()))?;
        }
    }
    fs::write(target_path, &bytes)
        .map_err(|e| format!("Failed saving file to '{}': {e}", target_path.display()))?;
    Ok(ExportFileResult {
        saved_path: target_path.to_string_lossy().into_owned(),
        rel_path: fname.to_string(),
        bytes: bytes.len(),
    })
}

pub fn append_field_capture_note_in_dir(root: &Path, note_md: &str) -> Result<ExportFileResult, String> {
    let trimmed = note_md.trim();
    if trimmed.is_empty() {
        return Err("Field note markdown cannot be empty".to_string());
    }
    let path = field_log_md_path_for(root);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating {}: {e}", parent.display()))?;
    }
    let is_new = !path.exists()
        || fs::metadata(&path).map(|m| m.len() == 0).unwrap_or(true);
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|e| format!("Failed opening {}: {e}", path.display()))?;
    if is_new {
        file.write_all(b"# Property Field Capture Notes Log\n\n")
            .map_err(|e| format!("Failed writing header to {}: {e}", path.display()))?;
    }
    let chunk = format!("{trimmed}\n\n");
    file.write_all(chunk.as_bytes())
        .map_err(|e| format!("Failed appending note to {}: {e}", path.display()))?;
    file.flush()
        .map_err(|e| format!("Failed flushing {}: {e}", path.display()))?;
    let bytes = fs::metadata(&path)
        .map(|m| m.len() as usize)
        .unwrap_or(chunk.len());
    let rel_path = path
        .strip_prefix(root)
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_else(|_| path.to_string_lossy().replace('\\', "/"));
    Ok(ExportFileResult {
        saved_path: path.to_string_lossy().into_owned(),
        rel_path,
        bytes,
    })
}

pub fn parse_csv_line(line: &str) -> Vec<String> {
    let mut cols = Vec::new();
    let mut cur = String::new();
    let mut chars = line.chars().peekable();
    let mut in_quotes = false;
    while let Some(c) = chars.next() {
        if in_quotes {
            if c == '"' {
                if chars.peek() == Some(&'"') {
                    chars.next();
                    cur.push('"');
                } else {
                    in_quotes = false;
                }
            } else {
                cur.push(c);
            }
        } else if c == '"' {
            in_quotes = true;
        } else if c == ',' {
            cols.push(cur.trim().to_string());
            cur.clear();
        } else {
            cur.push(c);
        }
    }
    cols.push(cur.trim().to_string());
    cols
}

pub fn parse_csv_rows(raw: &str) -> Vec<BTreeMap<String, String>> {
    let mut lines = raw
        .lines()
        .map(|l| l.trim_end_matches('\r'))
        .filter(|l| !l.trim().is_empty());
    let Some(header_line) = lines.next() else {
        return Vec::new();
    };
    let headers: Vec<String> = parse_csv_line(header_line)
        .into_iter()
        .map(|h| h.trim_start_matches('\u{feff}').to_string())
        .collect();
    let mut rows = Vec::new();
    for line in lines {
        let vals = parse_csv_line(line);
        let mut map = BTreeMap::new();
        for (idx, h) in headers.iter().enumerate() {
            if !h.is_empty() {
                map.insert(h.clone(), vals.get(idx).cloned().unwrap_or_default());
            }
        }
        rows.push(map);
    }
    rows
}

pub fn load_csv_table_from_file(path: &Path) -> Result<Vec<BTreeMap<String, String>>, String> {
    if !path.is_file() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("Failed reading CSV {}: {e}", path.display()))?;
    Ok(parse_csv_rows(&raw))
}

fn find_first_matching_file_recursive(root: &Path, filename_match: impl Fn(&str) -> bool) -> Option<PathBuf> {
    if !root.exists() {
        return None;
    }
    let mut stack = vec![root.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                let name = p.file_name().and_then(|s| s.to_str()).unwrap_or("");
                let lower = name.to_ascii_lowercase();
                if !name.starts_with('.') && lower != "backups" && lower != "node_modules" && lower != "target" {
                    stack.push(p);
                }
            } else if p.is_file() {
                if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                    if filename_match(&name.to_ascii_lowercase()) {
                        return Some(p);
                    }
                }
            }
        }
    }
    None
}

pub fn import_legacy_folder_into_db(root: &Path, db_path: &Path) -> Result<LegacyImportResult, String> {
    let _ = open_property_db(db_path)?;
    let mut scenarios_imported = 0usize;
    let mut collections_imported = 0usize;
    let mut csv_rows_imported = 0usize;

    let plans_dir = root.join("07 - 3D Model & Plans");
    let scen_dir = plans_dir.join("Scenarios");
    if scen_dir.is_dir() && load_scenarios_db(db_path)?.is_empty() {
        let mut scens = Vec::new();
        if let Ok(entries) = fs::read_dir(&scen_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_file() && p.extension().and_then(|e| e.to_str()).map(|s| s.eq_ignore_ascii_case("json")).unwrap_or(false) {
                    if let Ok(raw) = fs::read_to_string(&p) {
                        if let Ok(v) = serde_json::from_str::<Value>(&raw) {
                            scens.push(v);
                        }
                    }
                }
            }
        }
        if !scens.is_empty() {
            scenarios_imported = sync_scenarios_db(db_path, &scens)?;
        }
    }

    let import_arr_if_empty = |ns: &str, rel_file: &str, req: &[&str]| -> usize {
        if !load_collection_records_db(db_path, ns).unwrap_or_default().is_empty() {
            return 0;
        }
        let candidate = plans_dir.join(rel_file);
        if !candidate.is_file() {
            return 0;
        }
        let Ok(raw) = fs::read_to_string(&candidate) else { return 0; };
        let Ok(Value::Array(arr)) = serde_json::from_str::<Value>(&raw) else { return 0; };
        save_collection_records_db(db_path, ns, &arr, req).unwrap_or(0)
    };

    collections_imported += import_arr_if_empty("photo_pins", "PhotoPins.json", &["id", "relPath"]);
    collections_imported += import_arr_if_empty("bookmarks", "Bookmarks.json", &["id", "label"]);
    collections_imported += import_arr_if_empty("maintenance_log", "MaintenanceLog.json", &["id", "code", "date"]);
    collections_imported += import_arr_if_empty("shopping_checklist", "ShoppingChecklist.json", &["id", "skuKey"]);
    collections_imported += import_arr_if_empty("inspection_checklists", "InspectionChecklists.json", &["id", "scenarioId", "stepKey"]);
    collections_imported += import_arr_if_empty("panel_edits", "PanelCircuitEdits.json", &["id", "panelId"]);
    collections_imported += import_arr_if_empty("water_state", "WaterWinterization.json", &["id", "runId"]);
    collections_imported += import_arr_if_empty("data_gaps", "DataGapsState.json", &["id", "gapId"]);
    collections_imported += import_arr_if_empty("field_notes", "FieldCaptureNotes.json", &["id", "targetId", "category"]);
    collections_imported += import_arr_if_empty("contractor_quotes", "ContractorQuotes.json", &["id", "wpCode", "vendor"]);

    if get_kv_blob_db(db_path, "cost_book", "default")?.is_none() {
        let cb_path = plans_dir.join("CostBook.json");
        if cb_path.is_file() {
            if let Ok(raw) = fs::read_to_string(&cb_path) {
                if let Ok(cb) = serde_json::from_str::<Value>(&raw) {
                    let _ = put_kv_blob_db(db_path, "cost_book", "default", &cb);
                    collections_imported += 1;
                }
            }
        }
    }

    if get_kv_blob_db(db_path, "wbs_state", "default")?.is_none() {
        let ws_path = plans_dir.join("WbsPortfolioState.json");
        if ws_path.is_file() {
            if let Ok(raw) = fs::read_to_string(&ws_path) {
                if let Ok(val) = serde_json::from_str::<Value>(&raw) {
                    let _ = put_kv_blob_db(db_path, "wbs_state", "default", &val);
                    collections_imported += 1;
                }
            }
        }
    }

    if get_kv_blob_db(db_path, "wbs_plan", "default")?.is_none() {
        if let Some(plan_file) = find_first_matching_file_recursive(root, |l| l.starts_with("property-projects-plan") && l.ends_with(".json")) {
            if let Ok(raw) = fs::read_to_string(&plan_file) {
                if let Ok(val) = serde_json::from_str::<Value>(&raw) {
                    if val.get("work_packages").and_then(|x| x.as_array()).is_some() {
                        let _ = put_kv_blob_db(db_path, "wbs_plan", "default", &val);
                        collections_imported += 1;
                    }
                }
            }
        }
    }

    if load_collection_records_db(db_path, "panel_circuits")?.is_empty() {
        if let Some(p_csv) = find_first_matching_file_recursive(root, |l| l == "panels-circuits.csv") {
            let rows = load_csv_table_from_file(&p_csv)?;
            let wrapped: Vec<Value> = rows
                .into_iter()
                .enumerate()
                .map(|(i, mut m)| {
                    m.insert("id".to_string(), format!("CSV-P-{i}"));
                    serde_json::to_value(m).unwrap_or(Value::Null)
                })
                .collect();
            csv_rows_imported += save_collection_records_db(db_path, "panel_circuits", &wrapped, &["id"])?;
        }
    }

    if load_collection_records_db(db_path, "water_runs")?.is_empty() {
        if let Some(w_csv) = find_first_matching_file_recursive(root, |l| l == "buried-water-runs.csv") {
            let rows = load_csv_table_from_file(&w_csv)?;
            let wrapped: Vec<Value> = rows
                .into_iter()
                .enumerate()
                .map(|(i, mut m)| {
                    m.insert("id".to_string(), format!("CSV-W-{i}"));
                    serde_json::to_value(m).unwrap_or(Value::Null)
                })
                .collect();
            csv_rows_imported += save_collection_records_db(db_path, "water_runs", &wrapped, &["id"])?;
        }
    }

    // Import structured property-seed.json if present (profile, structures, rooms, site_features, equipment, custom_gaps)
    let seed_candidate = [plans_dir.join("property-seed.json"), root.join("property-seed.json")]
        .into_iter()
        .find(|p| p.is_file());
    if let Some(seed_path) = seed_candidate {
        if let Ok(raw) = fs::read_to_string(&seed_path) {
            if let Ok(seed_val) = serde_json::from_str::<Value>(&raw) {
                if let Some(p_val) = seed_val.get("profile") {
                    if let Ok(seed_prof) = serde_json::from_value::<PropertyProfile>(p_val.clone()) {
                        let cur_prof = get_profile_db(db_path)?;
                        if cur_prof.updated_at == 0 || cur_prof.name == "New Property" {
                            let _ = save_profile_db(db_path, &seed_prof);
                            collections_imported += 1;
                        }
                    }
                }
                if list_structures_db(db_path)?.is_empty() {
                    if let Some(arr) = seed_val.get("structures").and_then(|x| x.as_array()) {
                        for sv in arr {
                            if let Ok(st) = serde_json::from_value::<PropertyStructure>(sv.clone()) {
                                let _ = save_structure_db(db_path, &st);
                                collections_imported += 1;
                            }
                        }
                    }
                }
                for (ns, key, req) in [
                    ("rooms", "rooms", &["id", "name"][..]),
                    ("site_features", "siteFeatures", &["id", "name"][..]),
                    ("equipment", "equipment", &["code", "name"][..]),
                    ("custom_gaps", "customGaps", &["id", "gapId"][..]),
                    ("utility_accounts", "accounts", &["id", "provider"][..]),
                    ("lab_tests", "labTests", &["id", "testType"][..]),
                    ("expenses_ledger", "expenses", &["id", "description"][..]),
                    ("property_history", "history", &["id", "title"][..]),
                    ("maintenance_tasks", "maintenanceTasks", &["id", "title"][..]),
                ] {
                    if load_collection_records_db(db_path, ns).unwrap_or_default().is_empty() {
                        let arr_opt = seed_val.get(key).or_else(|| seed_val.get(ns)).and_then(|x| x.as_array());
                        if let Some(arr) = arr_opt {
                            collections_imported += save_collection_records_db(db_path, ns, arr, req).unwrap_or(0);
                        }
                    }
                }
                if get_kv_blob_db(db_path, "wbs_plan", "default")?.is_none() {
                    if let Some(wbs_val) = seed_val.get("wbsPlan") {
                        if wbs_val.get("work_packages").and_then(|x| x.as_array()).is_some() {
                            let _ = put_kv_blob_db(db_path, "wbs_plan", "default", wbs_val);
                            collections_imported += 1;
                        }
                    }
                }
            }
        }
    }

    if load_collection_records_db(db_path, "equipment")?.is_empty() {
        if let Some(eq_csv) = find_first_matching_file_recursive(root, |l| l == "equipment-inventory.csv") {
            let rows = load_csv_table_from_file(&eq_csv)?;
            let wrapped: Vec<Value> = rows
                .into_iter()
                .enumerate()
                .map(|(i, m)| {
                    let code = m.get("code").or_else(|| m.get("equip_id")).cloned().unwrap_or_else(|| format!("EQ-{i}"));
                    let name = m.get("name").or_else(|| m.get("equipment")).or_else(|| m.get("item")).cloned().unwrap_or_else(|| code.clone());
                    let location = m.get("location").or_else(|| m.get("building")).cloned().unwrap_or_default();
                    let priority = m.get("priority").cloned().unwrap_or_else(|| "ACTIVE".to_string());
                    let make_model = m.get("make_model").or_else(|| m.get("makeModel")).cloned().unwrap_or_default();
                    let feed = m.get("feed").cloned().unwrap_or_default();
                    let notes = m.get("notes").cloned().unwrap_or_default();
                    serde_json::json!({
                        "priority": priority,
                        "code": code,
                        "name": name,
                        "location": location,
                        "makeModel": make_model,
                        "feed": feed,
                        "notes": notes,
                        "itemId": m.get("building_id").cloned().unwrap_or_else(|| "STR-01".to_string())
                    })
                })
                .collect();
            csv_rows_imported += save_collection_records_db(db_path, "equipment", &wrapped, &["code", "name"])?;
        }
    }

    Ok(LegacyImportResult {
        scenarios_imported,
        collections_imported,
        csv_rows_imported,
        has_rich_pack: find_rich_pack_file(root).is_some(),
    })
}

pub fn prune_mirrored_backups_only(dest_dir: &Path, keep_latest: usize) -> usize {
    if !dest_dir.is_dir() {
        return 0;
    }
    let keep = keep_latest.clamp(3, 200);
    let Ok(entries) = fs::read_dir(dest_dir) else {
        return 0;
    };
    let mut snapshots: Vec<(u64, String, PathBuf)> = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let Some(name) = p.file_name().and_then(|s| s.to_str()) else {
            continue;
        };
        let lower = name.to_ascii_lowercase();
        // Strictly touch ONLY parcelcraft_*.db backup snapshots; leave unrelated files untouched.
        if !lower.starts_with("parcelcraft_") || !lower.ends_with(".db") {
            continue;
        }
        let modified_secs = p
            .metadata()
            .ok()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        snapshots.push((modified_secs, name.to_string(), p));
    }
    // Sort newest first (by timestamp, then reverse filename so higher epoch suffix wins ties)
    snapshots.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
    if snapshots.len() <= keep {
        return 0;
    }
    let mut removed = 0usize;
    for (_, _, path) in &snapshots[keep..] {
        if fs::remove_file(path).is_ok() {
            removed += 1;
        }
    }
    removed
}

pub fn mirror_snapshot_to_external_dir(
    snapshot_path: &Path,
    dest_dir_str: &str,
    keep_latest: usize,
) -> (Option<String>, Option<String>) {
    let trimmed = dest_dir_str.trim();
    if trimmed.is_empty() {
        return (None, None);
    }
    let dest_dir = PathBuf::from(trimmed);
    if !dest_dir.is_dir() {
        // Only auto-create leaf folder if parent drive/mount is actually online
        let parent_online = dest_dir.parent().map(|p| p.is_dir()).unwrap_or(false);
        if !parent_online || fs::create_dir_all(&dest_dir).is_err() {
            return (
                None,
                Some(format!(
                    "Local backup saved, but external backup folder '{}' is currently offline or unreachable.",
                    dest_dir.display()
                )),
            );
        }
    }
    let Some(fname) = snapshot_path.file_name() else {
        return (None, None);
    };
    let target = dest_dir.join(fname);
    if let Err(e) = fs::copy(snapshot_path, &target) {
        return (
            None,
            Some(format!(
                "Local backup saved, but could not copy to '{}': {e}",
                dest_dir.display()
            )),
        );
    }
    let _ = prune_mirrored_backups_only(&dest_dir, keep_latest);
    (Some(target.to_string_lossy().into_owned()), None)
}

pub fn backup_workspace_metadata_with_mirror(
    root: &Path,
    db_path: &Path,
    dest_dir_str: &str,
    keep_latest: usize,
) -> Result<BackupResult, String> {
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    let backup_dir = backups_dir_for(root);
    let (snap_path, total_bytes) = backup_property_db_snapshot(db_path, &backup_dir)?;
    let _ = prune_old_db_backups(&backup_dir, keep_latest);
    let (mirror_path, mirror_warning) =
        mirror_snapshot_to_external_dir(&snap_path, dest_dir_str, keep_latest);
    let rel_path = snap_path
        .strip_prefix(root)
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_else(|_| snap_path.to_string_lossy().replace('\\', "/"));
    Ok(BackupResult {
        backup_dir: snap_path.to_string_lossy().into_owned(),
        rel_path,
        file_count: 1,
        total_bytes,
        mirror_path,
        mirror_warning,
    })
}

pub fn backup_workspace_metadata_in_dir(root: &Path, db_path: &Path) -> Result<BackupResult, String> {
    backup_workspace_metadata_with_mirror(root, db_path, "", default_backup_retention())
}

pub fn ensure_daily_auto_backup_with_mirror(
    root: &Path,
    db_path: &Path,
    dest_dir_str: &str,
    keep_latest: usize,
    min_age_secs: u64,
) -> Result<AutoBackupResult, String> {
    let (created_path, pruned_count) =
        maybe_run_daily_auto_backup(db_path, &backups_dir_for(root), keep_latest, min_age_secs)?;
    let (mirror_path, mirror_warning) = if let Some(ref snap) = created_path {
        mirror_snapshot_to_external_dir(snap, dest_dir_str, keep_latest)
    } else {
        (None, None)
    };
    let rel_path = created_path.map(|p| {
        p.strip_prefix(root)
            .map(|r| r.to_string_lossy().replace('\\', "/"))
            .unwrap_or_else(|_| p.to_string_lossy().replace('\\', "/"))
    });
    Ok(AutoBackupResult {
        created: rel_path.is_some(),
        rel_path,
        pruned_count,
        mirror_path,
        mirror_warning,
    })
}

fn collect_archivable_media_files(root: &Path) -> Vec<WalkedFile> {
    walk_workspace_files(
        root,
        &["node_modules", "target", "backups", "exports"],
        &[
            "jpg", "jpeg", "png", "webp", "pdf", "md", "csv", "txt",
            "dxf", "svg", "geojson", "kml", "gpx",
        ],
    )
}

pub fn estimate_property_zip_in_dir(root: &Path, db_path: &Path) -> PropertyArchiveEstimate {
    let db_bytes = fs::metadata(db_path).map(|m| m.len()).unwrap_or(0);
    let files = collect_archivable_media_files(root);
    let media_file_count = files.len();
    let media_bytes: u64 = files.iter().map(|f| f.size_bytes).sum();
    let overhead: u64 = 65_536;
    PropertyArchiveEstimate {
        db_bytes,
        media_file_count,
        media_bytes,
        estimated_zip_bytes_core: db_bytes.saturating_add(overhead),
        estimated_zip_bytes_with_media: db_bytes
            .saturating_add(media_bytes)
            .saturating_add(overhead)
            .saturating_add((media_file_count as u64) * 128),
    }
}

pub fn build_property_zip_bytes_in_dir(
    root: &Path,
    db_path: &Path,
    bundle_json: &str,
    boundary_geojson: Option<&str>,
    include_media: bool,
) -> Result<Vec<u8>, String> {
    build_property_zip_bytes_with_options_in_dir(
        root,
        db_path,
        bundle_json,
        boundary_geojson,
        include_media,
        false,
    )
}

pub fn build_property_zip_bytes_with_options_in_dir(
    root: &Path,
    db_path: &Path,
    bundle_json: &str,
    boundary_geojson: Option<&str>,
    include_media: bool,
    strip_photo_exif: bool,
) -> Result<Vec<u8>, String> {
    let mut entries: Vec<(String, Vec<u8>)> = Vec::new();
    let readme = concat!(
        "ParcelCraft Portable Property Archive (.zip)\n",
        "============================================\n\n",
        "Contents:\n",
        "- parcelcraft.db : Self-contained SQLite 3 database with relational tables and read-only views\n",
        "                   (v_rooms, v_site_features, v_equipment, v_expenses, v_utility_accounts).\n",
        "- Full_Property_Bundle.json : Human-readable JSON bundle validated against JSON Schema 2020-12.\n",
        "- Parcel_Boundary.geojson : WGS84 (EPSG:4326) GeoJSON boundary and site features (when georeferenced).\n",
        "- media/ : Original property photos, PDFs, deeds, and survey documents (when included; EXIF GPS/camera metadata stripped when requested).\n"
    );
    entries.push(("README_ARCHIVE.txt".to_string(), readme.as_bytes().to_vec()));
    entries.push((
        "Full_Property_Bundle.json".to_string(),
        bundle_json.as_bytes().to_vec(),
    ));
    if let Some(gj) = boundary_geojson {
        if !gj.trim().is_empty() {
            entries.push(("Parcel_Boundary.geojson".to_string(), gj.as_bytes().to_vec()));
        }
    }
    if db_path.is_file() {
        let now_ns = std::time::SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let tmp_snap = std::env::temp_dir().join(format!(
            "parcelcraft_zip_snap_{}_{now_ns}.db",
            std::process::id()
        ));
        let _ = fs::remove_file(&tmp_snap);
        let conn = open_property_db(db_path)?;
        conn.execute(
            "VACUUM INTO ?1",
            rusqlite::params![tmp_snap.to_string_lossy().as_ref()],
        )
        .map_err(|e| format!("Archive SQLite snapshot failed: {e}"))?;
        let db_bytes =
            fs::read(&tmp_snap).map_err(|e| format!("Failed reading SQLite snapshot: {e}"))?;
        let _ = fs::remove_file(&tmp_snap);
        entries.push(("parcelcraft.db".to_string(), db_bytes));
    }
    if include_media {
        for wf in collect_archivable_media_files(root) {
            let full = root.join(&wf.rel_path);
            if let Ok(raw_bytes) = fs::read(&full) {
                let ext = full
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.to_ascii_lowercase())
                    .unwrap_or_default();
                let bytes = if strip_photo_exif && (ext == "jpg" || ext == "jpeg") {
                    strip_jpeg_exif_metadata(&raw_bytes)
                } else {
                    raw_bytes
                };
                let entry_name = format!("media/{}", wf.rel_path.trim_start_matches('/'));
                entries.push((entry_name, bytes));
            }
        }
    }
    let refs: Vec<(&str, &[u8])> = entries
        .iter()
        .map(|(n, d)| (n.as_str(), d.as_slice()))
        .collect();
    zip_archive::build_store_zip(&refs)
}

pub fn build_sanitized_photos_zip_in_dir(
    root: &Path,
    strip_photo_exif: bool,
) -> Result<(Vec<u8>, usize), String> {
    let mut entries: Vec<(String, Vec<u8>)> = Vec::new();
    let mut photo_count = 0usize;
    for wf in collect_archivable_media_files(root) {
        let ext = Path::new(&wf.rel_path)
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .unwrap_or_default();
        if ext != "jpg" && ext != "jpeg" && ext != "png" && ext != "webp" {
            continue;
        }
        let full = root.join(&wf.rel_path);
        if let Ok(raw_bytes) = fs::read(&full) {
            let bytes = if strip_photo_exif && (ext == "jpg" || ext == "jpeg") {
                strip_jpeg_exif_metadata(&raw_bytes)
            } else {
                raw_bytes
            };
            let entry_name = format!("photos/{}", wf.rel_path.trim_start_matches('/'));
            entries.push((entry_name, bytes));
            photo_count += 1;
        }
    }
    let readme = format!(
        "ParcelCraft Shared Workspace Photos (.zip)\n===========================================\nPhotos included: {photo_count}\nEXIF GPS & camera metadata stripped: {strip_photo_exif}\n"
    );
    entries.insert(0, ("README_PHOTOS.txt".to_string(), readme.into_bytes()));
    let refs: Vec<(&str, &[u8])> = entries
        .iter()
        .map(|(n, d)| (n.as_str(), d.as_slice()))
        .collect();
    let bytes = zip_archive::build_store_zip(&refs)?;
    Ok((bytes, photo_count))
}

pub fn restore_property_zip_bytes_in_dir(
    root: &Path,
    db_path: &Path,
    zip_bytes: &[u8],
) -> Result<RestorePropertyArchiveResult, String> {
    let entries = zip_archive::parse_store_zip(zip_bytes)?;
    let db_entry = entries.get("parcelcraft.db");
    let bundle_entry = entries.get("Full_Property_Bundle.json");
    if db_entry.is_none() && bundle_entry.is_none() {
        return Err(
            "Archive does not contain parcelcraft.db or Full_Property_Bundle.json.".to_string(),
        );
    }

    fs::create_dir_all(root)
        .map_err(|e| format!("Failed creating property folder {}: {e}", root.display()))?;
    let backup_dir = backups_dir_for(root);
    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("Failed creating backup folder {}: {e}", backup_dir.display()))?;

    // Always capture an automatic pre-restore safety backup when an existing DB is present
    let mut pre_restore_backup_path = String::new();
    let mut pre_restore_rel_path = String::new();
    if db_path.is_file() {
        let ts = std::time::SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let pre_path = backup_dir.join(format!("parcelcraft_pre_restore_{ts}.db"));
        if pre_path.exists() {
            let _ = fs::remove_file(&pre_path);
        }
        let conn = open_property_db(db_path)?;
        conn.execute(
            "VACUUM INTO ?1",
            rusqlite::params![pre_path.to_string_lossy().as_ref()],
        )
        .map_err(|e| format!("Failed creating pre-restore safety backup: {e}"))?;
        pre_restore_rel_path = pre_path
            .strip_prefix(root)
            .map(|p| p.to_string_lossy().replace('\\', "/"))
            .unwrap_or_else(|_| pre_path.to_string_lossy().replace('\\', "/"));
        pre_restore_backup_path = pre_path.to_string_lossy().into_owned();
    }

    let mut restored_db = false;
    if let Some(dbe_bytes) = db_entry {
        let now_ns = std::time::SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let tmp_db = std::env::temp_dir().join(format!(
            "parcelcraft_zip_restore_{}_{now_ns}.db",
            std::process::id()
        ));
        fs::write(&tmp_db, dbe_bytes)
            .map_err(|e| format!("Failed staging restored database: {e}"))?;
        {
            let check_conn = open_property_db(&tmp_db)?;
            let check: String = check_conn
                .query_row("PRAGMA quick_check;", [], |r| r.get(0))
                .map_err(|e| format!("Restored database integrity check failed: {e}"))?;
            if !check.eq_ignore_ascii_case("ok") {
                let _ = fs::remove_file(&tmp_db);
                return Err(format!("Archive database failed integrity check: {check}"));
            }
        }
        if let Some(parent) = db_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed creating DB parent folder: {e}"))?;
        }
        let wal = PathBuf::from(format!("{}-wal", db_path.display()));
        let shm = PathBuf::from(format!("{}-shm", db_path.display()));
        let _ = fs::remove_file(&wal);
        let _ = fs::remove_file(&shm);
        fs::copy(&tmp_db, db_path)
            .map_err(|e| format!("Failed installing restored database: {e}"))?;
        let _ = fs::remove_file(&tmp_db);
        let _ = open_property_db(db_path)?;
        restored_db = true;
    }

    let mut restored_media_files = 0usize;
    for (entry_name, entry_data) in &entries {
        let Some(rel_media) = entry_name.strip_prefix("media/") else {
            continue;
        };
        let safe_rel = zip_archive::sanitize_zip_entry_name(rel_media)?;
        if is_forbidden_export_ext(&safe_rel) {
            continue;
        }
        let dest = root.join(&safe_rel);
        if let Some(parent) = dest.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if fs::write(&dest, entry_data).is_ok() {
            restored_media_files += 1;
        }
    }

    let bundle_json = bundle_entry
        .and_then(|b| std::str::from_utf8(b).ok())
        .map(|s| s.to_string());

    Ok(RestorePropertyArchiveResult {
        pre_restore_backup_path,
        pre_restore_rel_path,
        restored_db,
        restored_media_files,
        bundle_json,
    })
}

fn spawn_detached(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let _ = cmd;
}

fn hash_fnv1a(bytes: &[u8]) -> u64 {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in bytes {
        h ^= *b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    h
}

pub fn compute_workspace_digest(root: &Path, db_path: &Path) -> WorkspaceDigest {
    let photo_count = index_photos_in_dir(root).map(|v| v.len()).unwrap_or(0);
    let scens = load_scenarios_db(db_path).unwrap_or_default();
    let scenario_sig = serde_json::to_vec(&scens)
        .map(|b| hash_fnv1a(&b))
        .unwrap_or(0);
    let pins = load_collection_records_db(db_path, "photo_pins").unwrap_or_default();
    let pins_sig = serde_json::to_vec(&pins)
        .map(|b| hash_fnv1a(&b))
        .unwrap_or(0);
    WorkspaceDigest {
        photo_count,
        scenario_count: scens.len(),
        scenario_sig,
        pins_sig,
    }
}

#[tauri::command]
fn get_workspace_status() -> WorkspaceStatus {
    let Some((prop, root, db_path)) = resolve_active_property_context() else {
        return WorkspaceStatus {
            workspace_path: String::new(),
            property_id: String::new(),
            db_path: String::new(),
            exists: false,
            photo_count: 0,
            scenario_file_count: 0,
            total_photo_count: 0,
            exports_dir: String::new(),
        };
    };
    let exists = root.exists();
    let total_photo_count = if exists {
        index_photos_in_dir(&root).map(|v| v.len()).unwrap_or(0)
    } else {
        0
    };
    let scenario_file_count = load_scenarios_db(&db_path).map(|v| v.len()).unwrap_or(0);
    WorkspaceStatus {
        workspace_path: root.to_string_lossy().into_owned(),
        property_id: prop.id,
        db_path: db_path.to_string_lossy().into_owned(),
        exists,
        photo_count: total_photo_count,
        scenario_file_count,
        total_photo_count,
        exports_dir: exports_dir_for(&root).to_string_lossy().into_owned(),
    }
}

#[tauri::command]
fn list_registered_properties() -> Result<Vec<RegisteredProperty>, String> {
    list_properties_db(&registry_db_path_default())
}

#[tauri::command]
fn create_new_property(
    workspace_path: String,
    profile: PropertyProfile,
    starter_structures: Vec<PropertyStructure>,
) -> Result<RegisteredProperty, String> {
    let ws = PathBuf::from(workspace_path.trim());
    if ws.as_os_str().is_empty() {
        return Err("Workspace folder path is required".to_string());
    }
    let reg = registry_db_path_default();
    let prop = register_property_db(&reg, &ws, &profile.code, &profile.name, &profile.address, true)?;
    let db_path = PathBuf::from(&prop.db_path);
    save_profile_db(&db_path, &profile)?;
    if list_structures_db(&db_path)?.is_empty() {
        for st in starter_structures {
            save_structure_db(&db_path, &st)?;
        }
    }
    let _ = import_legacy_folder_into_db(&ws, &db_path);
    Ok(prop)
}

#[tauri::command]
fn open_existing_property_folder(workspace_path: String, name: Option<String>) -> Result<RegisteredProperty, String> {
    let ws = PathBuf::from(workspace_path.trim());
    if !ws.is_dir() {
        return Err(format!("Folder not found: {}", ws.display()));
    }
    let reg = registry_db_path_default();
    let prop = register_property_db(
        &reg,
        &ws,
        "",
        name.as_deref().unwrap_or(""),
        "",
        true,
    )?;
    let db_path = PathBuf::from(&prop.db_path);
    let _ = import_legacy_folder_into_db(&ws, &db_path);
    Ok(prop)
}

fn register_imported_seed_in_dir(
    base_dir: &Path,
    reg_path: &Path,
    seed: &Value,
) -> Result<RegisteredProperty, String> {
    let prof = seed.get("profile").and_then(|v| v.as_object());
    let name = prof
        .and_then(|m| m.get("name"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Imported Property");
    let code = prof
        .and_then(|m| m.get("code"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("SEED-01");
    let addr = prof
        .and_then(|m| m.get("address"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .unwrap_or("");
    let slug: String = format!("{code}_{name}")
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect();
    let folder_name = if slug.trim_matches('_').is_empty() { "ImportedProperty" } else { slug.trim_matches('_') };
    let ws = base_dir.join(folder_name);
    fs::create_dir_all(&ws).map_err(|e| format!("Failed creating property workspace: {e}"))?;
    let seed_file = ws.join("property-seed.json");
    let serialized = serde_json::to_string_pretty(seed).map_err(|e| format!("Seed serialize error: {e}"))?;
    fs::write(&seed_file, serialized).map_err(|e| format!("Failed saving seed JSON: {e}"))?;
    let prop = register_property_db(reg_path, &ws, code, name, addr, true)?;
    let db_path = PathBuf::from(&prop.db_path);
    let _ = import_legacy_folder_into_db(&ws, &db_path);
    Ok(prop)
}

#[tauri::command]
async fn pick_workspace_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let (tx, rx) = std::sync::mpsc::channel();
    app.dialog()
        .file()
        .set_title("Select Property Workspace Folder")
        .pick_folder(move |folder| {
            let path = folder
                .and_then(|f| f.into_path().ok())
                .map(|p| p.to_string_lossy().into_owned());
            let _ = tx.send(path);
        });
    tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(None))
        .await
        .map_err(|e| format!("Folder dialog error: {e}"))
}

#[tauri::command]
fn register_imported_seed_property(seed: Value) -> Result<RegisteredProperty, String> {
    let reg = registry_db_path_default();
    let cfg = load_app_settings_from_registry(&reg);
    let base = if !cfg.default_properties_dir.trim().is_empty() {
        PathBuf::from(cfg.default_properties_dir.trim())
    } else {
        reg.parent().unwrap_or_else(|| Path::new(".")).join("Properties")
    };
    register_imported_seed_in_dir(&base, &reg, &seed)
}

#[tauri::command]
fn switch_active_property(property_id: String) -> Result<Option<RegisteredProperty>, String> {
    set_active_property_db(&registry_db_path_default(), &property_id)
}

#[tauri::command]
fn remove_property_registration(property_id: String) -> Result<(), String> {
    remove_property_db(&registry_db_path_default(), &property_id)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WipePersonalDataResult {
    pub properties_disconnected: usize,
    pub preferences_cleared: usize,
    pub browsing_data_cleared: bool,
    pub managed_properties_removed: bool,
    pub vacuumed: bool,
}

pub fn wipe_local_personal_data_in_dir(
    reg_path: &Path,
    include_managed_properties: bool,
) -> Result<WipePersonalDataResult, String> {
    let summary = wipe_registry_personal_data_db(reg_path)?;
    let mut managed_properties_removed = false;
    if include_managed_properties {
        if let Some(parent) = reg_path.parent() {
            let managed_dir = parent.join("Properties");
            if managed_dir.is_dir()
                && managed_dir.file_name() == Some(std::ffi::OsStr::new("Properties"))
            {
                fs::remove_dir_all(&managed_dir)
                    .map_err(|e| format!("Failed removing app-managed Properties folder: {e}"))?;
                managed_properties_removed = true;
            }
        }
    }
    Ok(WipePersonalDataResult {
        properties_disconnected: summary.properties_removed,
        preferences_cleared: summary.preferences_removed,
        browsing_data_cleared: false,
        managed_properties_removed,
        vacuumed: summary.vacuumed,
    })
}

#[tauri::command]
fn clear_webview_temp_cache(window: tauri::WebviewWindow) -> Result<bool, String> {
    window
        .clear_all_browsing_data()
        .map_err(|e| format!("Failed clearing temporary browser cache: {e}"))?;
    Ok(true)
}

#[tauri::command]
fn wipe_local_personal_data(
    window: tauri::WebviewWindow,
    include_managed_properties: Option<bool>,
) -> Result<WipePersonalDataResult, String> {
    let mut res = wipe_local_personal_data_in_dir(
        &registry_db_path_default(),
        include_managed_properties.unwrap_or(false),
    )?;
    window
        .clear_all_browsing_data()
        .map_err(|e| format!("Registry wiped, but failed clearing Windows temporary cache: {e}"))?;
    res.browsing_data_cleared = true;
    Ok(res)
}

#[tauri::command]
fn get_property_profile() -> Result<PropertyProfile, String> {
    let Some((_, _, db_path)) = resolve_active_property_context() else {
        return Ok(PropertyProfile::default());
    };
    get_profile_db(&db_path)
}

#[tauri::command]
fn save_property_profile(profile: PropertyProfile) -> Result<PropertyProfile, String> {
    let (_, db_path) = resolve_active_workspace_and_db()?;
    let saved = save_profile_db(&db_path, &profile)?;
    if let Some((prop, ws, _)) = resolve_active_property_context() {
        let _ = register_property_db(
            &registry_db_path_default(),
            &ws,
            &saved.code,
            &saved.name,
            &saved.address,
            true,
        );
        let _ = prop;
    }
    Ok(saved)
}

#[tauri::command]
fn list_property_structures() -> Result<Vec<PropertyStructure>, String> {
    let Some((_, _, db_path)) = resolve_active_property_context() else {
        return Ok(Vec::new());
    };
    list_structures_db(&db_path)
}

#[tauri::command]
fn save_property_structure(structure: PropertyStructure) -> Result<PropertyStructure, String> {
    let (_, db_path) = resolve_active_workspace_and_db()?;
    save_structure_db(&db_path, &structure)
}

#[tauri::command]
fn delete_property_structure(structure_id: String) -> Result<(), String> {
    let (_, db_path) = resolve_active_workspace_and_db()?;
    delete_structure_db(&db_path, &structure_id)
}

#[tauri::command]
fn load_property_rich_pack() -> Result<Option<String>, String> {
    let Some((_, root, _)) = resolve_active_property_context() else {
        return Ok(None);
    };
    let Some(pack) = find_rich_pack_file(&root) else {
        return Ok(None);
    };
    let is_legacy_js = pack
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("js"))
        .unwrap_or(false);
    if is_legacy_js {
        return Ok(Some(
            serde_json::json!({
                "__parcelCraftLegacyScriptPack": true,
                "fileName": pack.file_name().and_then(|s| s.to_str()).unwrap_or("parcelcraft-rich-pack.js")
            })
            .to_string(),
        ));
    }
    fs::read_to_string(&pack)
        .map(Some)
        .map_err(|e| format!("Failed reading rich pack {}: {e}", pack.display()))
}

#[tauri::command]
fn import_legacy_workspace_data() -> Result<LegacyImportResult, String> {
    let (root, db_path) = resolve_active_workspace_and_db()?;
    import_legacy_folder_into_db(&root, &db_path)
}

#[tauri::command]
fn load_workspace_scenarios() -> Result<Vec<Value>, String> {
    let Some((_, _, db_path)) = resolve_active_property_context() else {
        return Ok(Vec::new());
    };
    load_scenarios_db(&db_path)
}

#[tauri::command]
fn sync_workspace_scenarios(scenarios: Vec<Value>) -> Result<usize, String> {
    let (_, db_path) = resolve_active_workspace_and_db()?;
    sync_scenarios_db(&db_path, &scenarios)
}

#[tauri::command]
fn list_workspace_photos() -> Result<Vec<String>, String> {
    let Some((_, root, _)) = resolve_active_property_context() else {
        return Ok(Vec::new());
    };
    Ok(index_photos_in_dir(&root)?.into_iter().map(|p| p.file_name).collect())
}

#[tauri::command]
fn open_workspace_folder() -> Result<(), String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    if !root.exists() {
        return Err(format!("Workspace folder not found: {}", root.display()));
    }
    let mut cmd = Command::new("explorer");
    cmd.arg(&root);
    spawn_detached(&mut cmd);
    cmd.spawn().map_err(|e| format!("Failed opening Explorer: {e}"))?;
    Ok(())
}

#[tauri::command]
fn list_workspace_photos_index() -> Result<Vec<WorkspacePhoto>, String> {
    let Some((_, root, _)) = resolve_active_property_context() else {
        return Ok(Vec::new());
    };
    index_photos_in_dir(&root)
}

#[tauri::command]
fn read_workspace_photo(rel_path: String) -> Result<String, String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    read_photo_data_url_in_dir(&root, &rel_path)
}

#[tauri::command]
fn export_workspace_file(
    filename: String,
    content: String,
    subfolder: Option<String>,
) -> Result<ExportFileResult, String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    export_file_in_dir(&root, &filename, &content, subfolder.as_deref())
}

#[tauri::command]
fn export_workspace_png(
    filename: String,
    data_url: String,
    subfolder: Option<String>,
) -> Result<ExportFileResult, String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    let b64_payload = data_url
        .split_once(";base64,")
        .map(|(_, rest)| rest)
        .unwrap_or(data_url.as_str());
    let bytes = decode_base64(b64_payload)?;
    if bytes.is_empty() {
        return Err("Empty image payload".to_string());
    }
    if bytes.len() > MAX_EXPORT_PNG_BYTES {
        return Err(format!("Image exceeds 30 MB limit ({} bytes)", bytes.len()));
    }
    export_binary_in_dir(&root, &filename, &bytes, subfolder.as_deref())
}

#[tauri::command]
fn open_workspace_file(rel_path: String) -> Result<(), String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    let target = resolve_safe_workspace_file(&root, &rel_path)?;
    if !is_safe_open_file_ext(&target) {
        return Err("Blocked opening unsupported or executable file type.".to_string());
    }
    let mut cmd = Command::new("explorer");
    cmd.arg(&target);
    spawn_detached(&mut cmd);
    cmd.spawn().map_err(|e| format!("Failed opening file: {e}"))?;
    Ok(())
}

#[tauri::command]
fn reveal_workspace_file(rel_path: String) -> Result<(), String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    let target = resolve_safe_workspace_file(&root, &rel_path)?;
    let arg = format!("/select,{}", target.display());
    let mut cmd = Command::new("explorer");
    cmd.arg(arg);
    spawn_detached(&mut cmd);
    cmd.spawn().map_err(|e| format!("Failed opening Explorer: {e}"))?;
    Ok(())
}

#[tauri::command]
fn get_workspace_digest() -> WorkspaceDigest {
    let Some((_, root, db_path)) = resolve_active_property_context() else {
        return WorkspaceDigest {
            photo_count: 0,
            scenario_count: 0,
            scenario_sig: 0,
            pins_sig: 0,
        };
    };
    compute_workspace_digest(&root, &db_path)
}

#[tauri::command]
fn get_app_settings() -> AppSettings {
    load_app_settings_from_registry(&registry_db_path_default())
}

#[tauri::command]
fn save_app_settings(settings: AppSettings) -> Result<AppSettings, String> {
    save_app_settings_to_registry(&registry_db_path_default(), &settings)
}

#[tauri::command]
fn list_workspace_documents_index() -> Result<Vec<WorkspaceDocument>, String> {
    let Some((_, root, _)) = resolve_active_property_context() else {
        return Ok(Vec::new());
    };
    index_documents_in_dir(&root)
}

#[tauri::command]
fn load_workspace_photo_pins() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "photo_pins")
}

#[tauri::command]
fn save_workspace_photo_pins(pins: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "photo_pins", &pins, &["id", "relPath"])
}

#[tauri::command]
fn load_workspace_photo_tags() -> Result<Option<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(None); };
    get_kv_blob_db(&db, "photo_tags", "default")
}

#[tauri::command]
fn save_workspace_photo_tags(tags: Value) -> Result<(), String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    put_kv_blob_db(&db, "photo_tags", "default", &tags)
}

#[tauri::command]
fn load_workspace_bookmarks() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "bookmarks")
}

#[tauri::command]
fn save_workspace_bookmarks(bookmarks: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "bookmarks", &bookmarks, &["id", "label"])
}

#[tauri::command]
fn load_property_equipment() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "equipment")
}

#[tauri::command]
fn save_property_equipment(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "equipment", &items, &["code", "name"])
}

#[tauri::command]
fn load_workspace_maintenance_log() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "maintenance_log")
}

#[tauri::command]
fn save_workspace_maintenance_log(entries: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "maintenance_log", &entries, &["id", "code", "date"])
}

#[tauri::command]
fn load_workspace_shopping_checklist() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "shopping_checklist")
}

#[tauri::command]
fn save_workspace_shopping_checklist(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "shopping_checklist", &items, &["id", "skuKey"])
}

#[tauri::command]
fn load_workspace_inspection_checklists() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "inspection_checklists")
}

#[tauri::command]
fn save_workspace_inspection_checklists(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "inspection_checklists", &items, &["id", "scenarioId", "stepKey"])
}

#[tauri::command]
fn load_workspace_cost_book() -> CostBookData {
    let Some((_, _, db)) = resolve_active_property_context() else {
        return CostBookData::default();
    };
    let Ok(Some(val)) = get_kv_blob_db(&db, "cost_book", "default") else {
        return CostBookData::default();
    };
    serde_json::from_value::<CostBookData>(val)
        .map(sanitize_cost_book)
        .unwrap_or_default()
}

#[tauri::command]
fn save_workspace_cost_book(cost_book: CostBookData) -> Result<CostBookData, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    let clean = sanitize_cost_book(cost_book);
    let val = serde_json::to_value(&clean).map_err(|e| format!("Serialize cost book error: {e}"))?;
    put_kv_blob_db(&db, "cost_book", "default", &val)?;
    Ok(clean)
}

#[tauri::command]
fn backup_workspace_metadata() -> Result<BackupResult, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    let cfg = load_app_settings_from_registry(&registry_db_path_default());
    backup_workspace_metadata_with_mirror(
        &root,
        &db,
        &cfg.backup_destination_dir,
        cfg.backup_retention,
    )
}

#[tauri::command]
fn list_workspace_backups() -> Result<Vec<BackupSnapshotInfo>, String> {
    let (root, _db) = resolve_active_workspace_and_db()?;
    list_property_db_backups(&root, &backups_dir_for(&root))
}

#[tauri::command]
fn preview_workspace_backup_diff(filename: String) -> Result<BackupDiffSummary, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    inspect_property_db_backup_diff(&db, &backups_dir_for(&root), &filename)
}

#[tauri::command]
fn restore_workspace_backup(filename: String) -> Result<BackupResult, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    let (pre_restore_path, restored_bytes) =
        restore_property_db_snapshot(&db, &backups_dir_for(&root), &filename)?;
    let rel_path = pre_restore_path
        .strip_prefix(&root)
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_else(|_| pre_restore_path.to_string_lossy().replace('\\', "/"));
    Ok(BackupResult {
        backup_dir: pre_restore_path.to_string_lossy().into_owned(),
        rel_path,
        file_count: 1,
        total_bytes: restored_bytes,
        mirror_path: None,
        mirror_warning: None,
    })
}

#[tauri::command]
fn get_workspace_health() -> Result<DbHealthReport, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    get_property_db_health(&db, &backups_dir_for(&root))
}

#[tauri::command]
fn ensure_daily_auto_backup(keep_latest: Option<usize>) -> Result<AutoBackupResult, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    let cfg = load_app_settings_from_registry(&registry_db_path_default());
    let keep = keep_latest.unwrap_or(cfg.backup_retention);
    ensure_daily_auto_backup_with_mirror(&root, &db, &cfg.backup_destination_dir, keep, 86400)
}

#[tauri::command]
fn prune_workspace_backups(keep_latest: Option<usize>) -> Result<usize, String> {
    let (root, _db) = resolve_active_workspace_and_db()?;
    let keep = keep_latest.unwrap_or_else(|| {
        load_app_settings_from_registry(&registry_db_path_default()).backup_retention
    });
    prune_old_db_backups(&backups_dir_for(&root), keep)
}

#[tauri::command]
fn export_workspace_binary(
    filename: String,
    base64_payload: String,
    subfolder: Option<String>,
) -> Result<ExportFileResult, String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    let b64 = base64_payload
        .split_once(";base64,")
        .map(|(_, rest)| rest)
        .unwrap_or(base64_payload.as_str());
    let bytes = decode_base64(b64)?;
    if bytes.is_empty() {
        return Err("Empty binary export payload".to_string());
    }
    export_binary_in_dir(&root, &filename, &bytes, subfolder.as_deref())
}

#[tauri::command]
async fn pick_backup_destination_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let (tx, rx) = std::sync::mpsc::channel();
    app.dialog()
        .file()
        .set_title("Select Backup & Export Destination Folder")
        .pick_folder(move |folder| {
            let path = folder
                .and_then(|f| f.into_path().ok())
                .map(|p| p.to_string_lossy().into_owned());
            let _ = tx.send(path);
        });
    tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(None))
        .await
        .map_err(|e| format!("Folder dialog error: {e}"))
}

#[tauri::command]
async fn save_export_file_as(
    app: tauri::AppHandle,
    default_filename: String,
    content: Option<String>,
    base64_payload: Option<String>,
    default_dir: Option<String>,
) -> Result<Option<ExportFileResult>, String> {
    use tauri_plugin_dialog::DialogExt;
    if is_forbidden_export_ext(&default_filename) {
        return Err("Blocked saving executable or script file type.".to_string());
    }
    let cfg = load_app_settings_from_registry(&registry_db_path_default());
    let initial_dir = default_dir
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            if !cfg.backup_destination_dir.trim().is_empty() {
                Some(cfg.backup_destination_dir.clone())
            } else {
                None
            }
        });

    let (tx, rx) = std::sync::mpsc::channel();
    let mut dlg = app
        .dialog()
        .file()
        .set_title("Save Export / Backup File As")
        .set_file_name(default_filename.trim());
    if let Some(dir_str) = initial_dir {
        let dir_path = PathBuf::from(dir_str.trim());
        if dir_path.is_dir() {
            dlg = dlg.set_directory(dir_path);
        }
    }
    dlg.save_file(move |chosen| {
        let path = chosen.and_then(|f| f.into_path().ok());
        let _ = tx.send(path);
    });
    let chosen_path = tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(None))
        .await
        .map_err(|e| format!("Save As dialog error: {e}"))?;
    let Some(target) = chosen_path else {
        return Ok(None);
    };
    let saved = write_chosen_save_as_file(&target, content.as_deref(), base64_payload.as_deref())?;
    Ok(Some(saved))
}

#[tauri::command]
fn estimate_property_zip_archive() -> Result<PropertyArchiveEstimate, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    Ok(estimate_property_zip_in_dir(&root, &db))
}

#[tauri::command]
async fn export_property_zip_archive(
    app: tauri::AppHandle,
    filename: String,
    bundle_json: String,
    boundary_geojson: Option<String>,
    include_media: bool,
    use_save_as: Option<bool>,
    strip_photo_exif: Option<bool>,
) -> Result<Option<ExportFileResult>, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    let zip_bytes = build_property_zip_bytes_with_options_in_dir(
        &root,
        &db,
        &bundle_json,
        boundary_geojson.as_deref(),
        include_media,
        strip_photo_exif.unwrap_or(false),
    )?;
    let cfg = load_app_settings_from_registry(&registry_db_path_default());

    if use_save_as.unwrap_or(false) {
        use tauri_plugin_dialog::DialogExt;
        let (tx, rx) = std::sync::mpsc::channel();
        let mut dlg = app
            .dialog()
            .file()
            .set_title("Save Full Property Archive (.zip)")
            .set_file_name(filename.trim());
        if !cfg.backup_destination_dir.trim().is_empty() {
            let dp = PathBuf::from(cfg.backup_destination_dir.trim());
            if dp.is_dir() {
                dlg = dlg.set_directory(dp);
            }
        }
        dlg.save_file(move |chosen| {
            let path = chosen.and_then(|f| f.into_path().ok());
            let _ = tx.send(path);
        });
        let chosen_path = tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(None))
            .await
            .map_err(|e| format!("Save As dialog error: {e}"))?;
        let Some(target) = chosen_path else {
            return Ok(None);
        };
        if is_forbidden_export_ext(&target.to_string_lossy()) {
            return Err("Blocked saving executable or script file type.".to_string());
        }
        fs::write(&target, &zip_bytes)
            .map_err(|e| format!("Failed saving archive '{}': {e}", target.display()))?;
        let rel = target
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("archive.zip")
            .to_string();
        return Ok(Some(ExportFileResult {
            saved_path: target.to_string_lossy().into_owned(),
            rel_path: rel,
            bytes: zip_bytes.len(),
        }));
    }

    let local_saved = export_binary_in_dir(&root, &filename, &zip_bytes, Some("Backups"))?;
    if !cfg.backup_destination_dir.trim().is_empty() {
        let ext_dir = PathBuf::from(cfg.backup_destination_dir.trim());
        if ext_dir.is_dir() {
            if let Some(leaf) = Path::new(&local_saved.saved_path).file_name() {
                let ext_target = ext_dir.join(leaf);
                if fs::write(&ext_target, &zip_bytes).is_ok() {
                    return Ok(Some(ExportFileResult {
                        saved_path: ext_target.to_string_lossy().into_owned(),
                        rel_path: local_saved.rel_path,
                        bytes: zip_bytes.len(),
                    }));
                }
            }
        }
    }
    Ok(Some(local_saved))
}

#[tauri::command]
async fn export_sanitized_photos_zip(
    app: tauri::AppHandle,
    filename: String,
    strip_photo_exif: Option<bool>,
    use_save_as: Option<bool>,
) -> Result<Option<ExportFileResult>, String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    let (zip_bytes, _) =
        build_sanitized_photos_zip_in_dir(&root, strip_photo_exif.unwrap_or(true))?;
    if use_save_as.unwrap_or(true) {
        use tauri_plugin_dialog::DialogExt;
        let (tx, rx) = std::sync::mpsc::channel();
        app.dialog()
            .file()
            .set_title("Share Property Photos (.zip)")
            .set_file_name(filename.trim())
            .save_file(move |chosen| {
                let path = chosen.and_then(|f| f.into_path().ok());
                let _ = tx.send(path);
            });
        let chosen_path = tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(None))
            .await
            .map_err(|e| format!("Save As dialog error: {e}"))?;
        let Some(target) = chosen_path else {
            return Ok(None);
        };
        if is_forbidden_export_ext(&target.to_string_lossy()) {
            return Err("Blocked saving executable or script file type.".to_string());
        }
        fs::write(&target, &zip_bytes)
            .map_err(|e| format!("Failed saving photo archive '{}': {e}", target.display()))?;
        let rel = target
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("photos.zip")
            .to_string();
        return Ok(Some(ExportFileResult {
            saved_path: target.to_string_lossy().into_owned(),
            rel_path: rel,
            bytes: zip_bytes.len(),
        }));
    }
    let saved = export_binary_in_dir(&root, &filename, &zip_bytes, Some("Exports"))?;
    Ok(Some(saved))
}

#[tauri::command]
async fn restore_property_zip_archive(
    app: tauri::AppHandle,
    zip_base64: Option<String>,
) -> Result<Option<RestorePropertyArchiveResult>, String> {
    let (root, db) = resolve_active_workspace_and_db()?;
    let zip_bytes: Vec<u8> = if let Some(b64) = zip_base64 {
        let payload = b64
            .split_once(";base64,")
            .map(|(_, rest)| rest)
            .unwrap_or(b64.as_str());
        decode_base64(payload)?
    } else {
        use tauri_plugin_dialog::DialogExt;
        let cfg = load_app_settings_from_registry(&registry_db_path_default());
        let (tx, rx) = std::sync::mpsc::channel();
        let mut dlg = app
            .dialog()
            .file()
            .set_title("Select Property Archive (.zip) to Restore")
            .add_filter("ParcelCraft Property Archive", &["zip"]);
        if !cfg.backup_destination_dir.trim().is_empty() {
            let dp = PathBuf::from(cfg.backup_destination_dir.trim());
            if dp.is_dir() {
                dlg = dlg.set_directory(dp);
            }
        }
        dlg.pick_file(move |chosen| {
            let path = chosen.and_then(|f| f.into_path().ok());
            let _ = tx.send(path);
        });
        let chosen_path = tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(None))
            .await
            .map_err(|e| format!("File picker error: {e}"))?;
        let Some(src) = chosen_path else {
            return Ok(None);
        };
        fs::read(&src).map_err(|e| format!("Failed reading archive '{}': {e}", src.display()))?
    };

    let restored = restore_property_zip_bytes_in_dir(&root, &db, &zip_bytes)?;
    Ok(Some(restored))
}

#[tauri::command]
fn load_workspace_wbs_plan() -> Result<Option<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(None); };
    get_kv_blob_db(&db, "wbs_plan", "default")
}

#[tauri::command]
fn save_workspace_wbs_plan(plan: Value) -> Result<(), String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    put_kv_blob_db(&db, "wbs_plan", "default", &plan)
}

#[tauri::command]
fn load_workspace_wbs_state() -> Value {
    let Some((_, _, db)) = resolve_active_property_context() else {
        return serde_json::json!({ "monthlyBudgetUsd": 2500, "workPackages": {} });
    };
    get_kv_blob_db(&db, "wbs_state", "default")
        .ok()
        .flatten()
        .unwrap_or_else(|| serde_json::json!({ "monthlyBudgetUsd": 2500, "workPackages": {} }))
}

#[tauri::command]
fn save_workspace_wbs_state(wbs_state: Value) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    put_kv_blob_db(&db, "wbs_state", "default", &wbs_state)?;
    let cnt = wbs_state
        .get("workPackages")
        .and_then(|v| v.as_object())
        .map(|m| m.len())
        .unwrap_or(0);
    Ok(cnt)
}

#[tauri::command]
fn load_workspace_panels_csv() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "panel_circuits")
}

#[tauri::command]
fn save_workspace_panels_rows(rows: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "panel_circuits", &rows, &["panel_id"])
}

#[tauri::command]
fn load_workspace_panel_edits() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "panel_edits")
}

#[tauri::command]
fn save_workspace_panel_edits(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "panel_edits", &items, &["id", "panelId"])
}

#[tauri::command]
fn load_workspace_water_runs_csv() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "water_runs")
}

#[tauri::command]
fn save_workspace_water_rows(rows: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "water_runs", &rows, &["run_id"])
}

#[tauri::command]
fn load_workspace_water_state() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "water_state")
}

#[tauri::command]
fn save_workspace_water_state(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "water_state", &items, &["id", "runId"])
}

#[tauri::command]
fn load_workspace_gap_state() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "data_gaps")
}

#[tauri::command]
fn save_workspace_gap_state(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "data_gaps", &items, &["id", "gapId"])
}

#[tauri::command]
fn load_workspace_field_notes() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "field_notes")
}

#[tauri::command]
fn save_workspace_field_notes(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "field_notes", &items, &["id", "targetId", "category"])
}

#[tauri::command]
fn append_field_capture_note_md(note_md: String) -> Result<ExportFileResult, String> {
    let (root, _) = resolve_active_workspace_and_db()?;
    append_field_capture_note_in_dir(&root, &note_md)
}

#[tauri::command]
fn load_workspace_contractor_quotes() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "contractor_quotes")
}

#[tauri::command]
fn save_workspace_contractor_quotes(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "contractor_quotes", &items, &["id", "wpCode", "vendor"])
}

#[tauri::command]
fn load_property_rooms() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "rooms")
}

#[tauri::command]
fn save_property_rooms(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "rooms", &items, &["id", "name"])
}

#[tauri::command]
fn load_property_site_features() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "site_features")
}

#[tauri::command]
fn save_property_site_features(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "site_features", &items, &["id", "name"])
}

#[tauri::command]
fn load_property_custom_gaps() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "custom_gaps")
}

#[tauri::command]
fn save_property_custom_gaps(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "custom_gaps", &items, &["id", "gapId"])
}

#[tauri::command]
fn load_property_accounts() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "utility_accounts")
}

#[tauri::command]
fn save_property_accounts(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "utility_accounts", &items, &["id", "provider"])
}

#[tauri::command]
fn load_property_lab_tests() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "lab_tests")
}

#[tauri::command]
fn save_property_lab_tests(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "lab_tests", &items, &["id", "testType"])
}

#[tauri::command]
fn load_property_expenses() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "expenses_ledger")
}

#[tauri::command]
fn save_property_expenses(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "expenses_ledger", &items, &["id", "description"])
}

#[tauri::command]
fn load_property_history() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "property_history")
}

#[tauri::command]
fn save_property_history(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "property_history", &items, &["id", "title"])
}

#[tauri::command]
fn load_maintenance_tasks() -> Result<Vec<Value>, String> {
    let Some((_, _, db)) = resolve_active_property_context() else { return Ok(Vec::new()); };
    load_collection_records_db(&db, "maintenance_tasks")
}

#[tauri::command]
fn save_maintenance_tasks(items: Vec<Value>) -> Result<usize, String> {
    let (_, db) = resolve_active_workspace_and_db()?;
    save_collection_records_db(&db, "maintenance_tasks", &items, &["id", "title"])
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateCheckResult {
    current_version: String,
    available: bool,
    latest_version: String,
    notes: String,
    pub_date: String,
    message: String,
}

#[tauri::command]
fn get_local_ai_status() -> local_ai::LocalAiStatusReport {
    local_ai::get_local_ai_status_in_dir(&local_ai::models_dir_default())
}

#[tauri::command]
fn query_local_ai_chat(request: local_ai::LocalChatRequest) -> Result<local_ai::LocalChatResponse, String> {
    local_ai::post_loopback_openai_chat(&request)
}

#[tauri::command]
fn extract_pdf_deed_text(pdf_base64: String) -> Result<local_ai::PdfExtractReport, String> {
    let raw = decode_base64(&pdf_base64)?;
    local_ai::extract_pdf_text_from_bytes(&raw)
}

#[tauri::command]
fn delete_local_ai_model(filename: String) -> Result<(), String> {
    local_ai::delete_model_file_in_dir(&local_ai::models_dir_default(), &filename)
}

#[tauri::command]
fn open_local_ai_models_folder() -> Result<String, String> {
    let dir = local_ai::models_dir_default();
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create models folder: {e}"))?;
    let dir_str = dir.to_string_lossy().into_owned();
    let _ = Command::new("explorer.exe").arg(&dir_str).spawn();
    Ok(dir_str)
}

#[tauri::command]
fn get_app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
async fn check_app_update(app: tauri::AppHandle) -> Result<UpdateCheckResult, String> {
    use tauri_plugin_updater::UpdaterExt;
    let current_version = app.package_info().version.to_string();
    let updater = match app.updater() {
        Ok(u) => u,
        Err(e) => {
            return Ok(UpdateCheckResult {
                current_version,
                available: false,
                latest_version: String::new(),
                notes: String::new(),
                pub_date: String::new(),
                message: format!("Updater unavailable ({e})"),
            });
        }
    };
    match updater.check().await {
        Ok(Some(update)) => Ok(UpdateCheckResult {
            current_version,
            available: true,
            latest_version: update.version.clone(),
            notes: update.body.clone().unwrap_or_default(),
            pub_date: update.date.map(|d| d.to_string()).unwrap_or_default(),
            message: format!("Update v{} is ready to install", update.version),
        }),
        Ok(None) => Ok(UpdateCheckResult {
            current_version: current_version.clone(),
            available: false,
            latest_version: current_version,
            notes: String::new(),
            pub_date: String::new(),
            message: "Up to date".to_string(),
        }),
        Err(e) => Ok(UpdateCheckResult {
            current_version,
            available: false,
            latest_version: String::new(),
            notes: String::new(),
            pub_date: String::new(),
            message: format!("No published update found ({e})"),
        }),
    }
}

#[tauri::command]
#[allow(unreachable_code)]
async fn install_app_update(app: tauri::AppHandle) -> Result<String, String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(|e| format!("Updater init failed: {e}"))?;
    let Some(update) = updater.check().await.map_err(|e| format!("Update check failed: {e}"))? else {
        return Ok("Already up to date".to_string());
    };
    let ver = update.version.clone();
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|e| format!("Failed to download/verify update v{ver}: {e}"))?;
    app.restart();
    Ok(format!("Updated to v{ver}, restarting"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_workspace_status,
            list_registered_properties,
            create_new_property,
            open_existing_property_folder,
            pick_workspace_folder,
            register_imported_seed_property,
            switch_active_property,
            remove_property_registration,
            clear_webview_temp_cache,
            wipe_local_personal_data,
            get_property_profile,
            save_property_profile,
            list_property_structures,
            save_property_structure,
            delete_property_structure,
            load_property_rich_pack,
            import_legacy_workspace_data,
            load_workspace_scenarios,
            sync_workspace_scenarios,
            list_workspace_photos,
            open_workspace_folder,
            list_workspace_photos_index,
            read_workspace_photo,
            export_workspace_file,
            open_workspace_file,
            reveal_workspace_file,
            export_workspace_png,
            load_workspace_photo_pins,
            save_workspace_photo_pins,
            load_workspace_photo_tags,
            save_workspace_photo_tags,
            get_workspace_digest,
            get_app_settings,
            save_app_settings,
            list_workspace_documents_index,
            load_workspace_bookmarks,
            save_workspace_bookmarks,
            load_property_equipment,
            save_property_equipment,
            load_workspace_maintenance_log,
            save_workspace_maintenance_log,
            load_workspace_shopping_checklist,
            save_workspace_shopping_checklist,
            load_workspace_inspection_checklists,
            save_workspace_inspection_checklists,
            load_workspace_cost_book,
            save_workspace_cost_book,
            backup_workspace_metadata,
            list_workspace_backups,
            preview_workspace_backup_diff,
            restore_workspace_backup,
            get_workspace_health,
            ensure_daily_auto_backup,
            prune_workspace_backups,
            export_workspace_binary,
            pick_backup_destination_folder,
            save_export_file_as,
            estimate_property_zip_archive,
            export_property_zip_archive,
            export_sanitized_photos_zip,
            restore_property_zip_archive,
            load_workspace_wbs_plan,
            save_workspace_wbs_plan,
            load_workspace_wbs_state,
            save_workspace_wbs_state,
            load_workspace_panels_csv,
            save_workspace_panels_rows,
            load_workspace_panel_edits,
            save_workspace_panel_edits,
            load_workspace_water_runs_csv,
            save_workspace_water_rows,
            load_workspace_water_state,
            save_workspace_water_state,
            load_workspace_gap_state,
            save_workspace_gap_state,
            load_workspace_field_notes,
            save_workspace_field_notes,
            append_field_capture_note_md,
            load_workspace_contractor_quotes,
            save_workspace_contractor_quotes,
            load_property_rooms,
            save_property_rooms,
            load_property_site_features,
            save_property_site_features,
            load_property_custom_gaps,
            save_property_custom_gaps,
            load_property_accounts,
            save_property_accounts,
            load_property_lab_tests,
            save_property_lab_tests,
            load_property_expenses,
            save_property_expenses,
            load_property_history,
            save_property_history,
            load_maintenance_tasks,
            save_maintenance_tasks,
            get_local_ai_status,
            query_local_ai_chat,
            extract_pdf_deed_text,
            delete_local_ai_model,
            open_local_ai_models_folder,
            get_app_version,
            check_app_update,
            install_app_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running ParcelCraft");
}

#[cfg(test)]
mod tests {
    use super::*;
    use db::resolve_property_db_path;

    #[test]
    fn base64_round_trip_and_invalid_input() {
        let orig = b"ParcelCraft SQLite binary PNG/JPG bridge";
        let enc = encode_base64(orig);
        assert_eq!(decode_base64(&enc).unwrap(), orig);
        assert!(decode_base64("abc").is_err());
        assert!(decode_base64("ab$d").is_err());
    }

    #[test]
    fn sanitize_settings_clamps_contingency_and_theme() {
        let dirty = AppSettings {
            workspace_path: "  C:\\Temp\\OakLot  ".to_string(),
            theme: "Light".to_string(),
            contingency_pct: f64::NAN,
            auto_watch_drive: false,
            ..AppSettings::default()
        };
        let clean = sanitize_app_settings(dirty);
        assert_eq!(clean.workspace_path, "C:\\Temp\\OakLot");
        assert_eq!(clean.theme, "light");
        assert_eq!(clean.contingency_pct, 15.0);

        let hc = sanitize_app_settings(AppSettings {
            theme: "High-Contrast".to_string(),
            ..AppSettings::default()
        });
        assert_eq!(hc.theme, "high-contrast");
    }

    #[test]
    fn app_settings_round_trip_via_registry_sqlite() {
        let tmp = std::env::temp_dir().join(format!("pc_reg_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let reg = tmp.join("registry.db");
        let ws = tmp.join("SampleLot");
        let saved = save_app_settings_to_registry(
            &reg,
            &AppSettings {
                workspace_path: ws.to_string_lossy().into_owned(),
                theme: "light".to_string(),
                contingency_pct: 22.5,
                auto_watch_drive: false,
                show_startup_overview: true,
                startup_overview_completed: true,
                last_seen_whats_new_version: "7.7.0".to_string(),
                ..AppSettings::default()
            },
        )
        .unwrap();
        assert_eq!(saved.theme, "light");
        let reloaded = load_app_settings_from_registry(&reg);
        assert_eq!(reloaded.theme, "light");
        assert_eq!(reloaded.contingency_pct, 22.5);
        assert_eq!(reloaded.auto_watch_drive, false);
        assert_eq!(reloaded.show_startup_overview, true);
        assert_eq!(reloaded.startup_overview_completed, true);
        assert_eq!(reloaded.last_seen_whats_new_version, "7.7.0");
        assert!(reloaded.workspace_path.ends_with("SampleLot"));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn resolve_safe_workspace_file_blocks_escape() {
        let tmp = std::env::temp_dir().join(format!("pc_safe_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        let good = tmp.join("ok.jpg");
        fs::write(&good, b"jpg").unwrap();

        assert!(resolve_safe_workspace_file(&tmp, "ok.jpg").is_ok());
        assert!(resolve_safe_workspace_file(&tmp, "../outside.jpg").is_err());
        assert!(resolve_safe_workspace_file(&tmp, r"C:\Windows\System32\drivers\etc\hosts").is_err());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn export_file_allows_dxf_svg_csv_and_blocks_exe() {
        let tmp = std::env::temp_dir().join(format!("pc_exp_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let dxf = export_file_in_dir(&tmp, "plan.dxf", "0\nEOF\n", Some("CAD")).unwrap();
        assert_eq!(dxf.rel_path, "Exports/CAD/plan.dxf");
        let svg = export_file_in_dir(&tmp, "plan.svg", "<svg></svg>", Some("CAD")).unwrap();
        assert_eq!(svg.rel_path, "Exports/CAD/plan.svg");
        assert!(export_file_in_dir(&tmp, "bad.exe", "x", None).is_err());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn csv_parser_handles_quoted_commas() {
        let csv = "\u{feff}run_id,notes\r\nR1,\"Shutoff, 45 PSI, \"\"main\"\"\"\r\n";
        let rows = parse_csv_rows(csv);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].get("run_id").map(String::as_str), Some("R1"));
        assert_eq!(rows[0].get("notes").map(String::as_str), Some("Shutoff, 45 PSI, \"main\""));
    }

    #[test]
    fn legacy_importer_ingests_scenarios_csvs_and_jsons_into_sqlite() {
        let tmp = std::env::temp_dir().join(format!("pc_legacy_imp_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let plans = tmp.join("07 - 3D Model & Plans");
        let scens = plans.join("Scenarios");
        let utils = tmp.join("Utils");
        fs::create_dir_all(&scens).unwrap();
        fs::create_dir_all(&utils).unwrap();

        fs::write(
            scens.join("SCEN-1.json"),
            r#"{"id":"SCEN-1","name":"Shop Rewire","elements":[]}"#,
        )
        .unwrap();
        fs::write(
            plans.join("Bookmarks.json"),
            r#"[{"id":"BM-1","label":"Front View"}]"#,
        )
        .unwrap();
        fs::write(
            utils.join("panels-circuits.csv"),
            "panel_id,breaker_slot,circuit_amps,load_description\nPNL-1,1,20,Lights\n",
        )
        .unwrap();

        let db = resolve_property_db_path(&tmp);
        let res = import_legacy_folder_into_db(&tmp, &db).unwrap();
        assert_eq!(res.scenarios_imported, 1);
        assert_eq!(res.collections_imported, 1);
        assert_eq!(res.csv_rows_imported, 1);

        assert_eq!(load_scenarios_db(&db).unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "bookmarks").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "panel_circuits").unwrap().len(), 1);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn walk_workspace_skips_backups_and_reads_photos() {
        let tmp = std::env::temp_dir().join(format!("pc_walk_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let bk = backups_dir_for(&tmp);
        let st = tmp.join("Structures").join("STR-01");
        fs::create_dir_all(&bk).unwrap();
        fs::create_dir_all(&st).unwrap();

        fs::write(bk.join("old.jpg"), b"x").unwrap();
        fs::write(st.join("roof.png"), b"\x89PNG").unwrap();
        fs::write(st.join("manual.pdf"), b"pdf").unwrap();

        let photos = index_photos_in_dir(&tmp).unwrap();
        assert_eq!(photos.len(), 1);
        assert_eq!(photos[0].struct_tag, "STR-01");
        let url = read_photo_data_url_in_dir(&tmp, &photos[0].rel_path).unwrap();
        assert!(url.starts_with("data:image/png;base64,"));

        let docs = index_documents_in_dir(&tmp).unwrap();
        assert_eq!(docs.len(), 1);
        assert_eq!(docs[0].file_name, "manual.pdf");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn append_field_capture_note_creates_and_appends() {
        let tmp = std::env::temp_dir().join(format!("pc_flog_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let r1 = append_field_capture_note_in_dir(&tmp, "## Check 1").unwrap();
        assert_eq!(r1.rel_path, "Field_Capture_Log.md");
        let r2 = append_field_capture_note_in_dir(&tmp, "## Check 2").unwrap();
        assert!(r2.bytes > r1.bytes);

        let txt = fs::read_to_string(&r2.saved_path).unwrap();
        assert!(txt.contains("# Property Field Capture Notes Log"));
        assert!(txt.contains("## Check 1"));
        assert!(txt.contains("## Check 2"));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn sanitize_cost_book_clamps_invalid_values() {
        let mut ov = BTreeMap::new();
        ov.insert("wall::2x4".to_string(), 14.5);
        ov.insert("bad".to_string(), -5.0);
        let cb = sanitize_cost_book(CostBookData {
            diy_hourly_rate: 999.0,
            overrides: ov,
        });
        assert_eq!(cb.diy_hourly_rate, 500.0);
        assert_eq!(cb.overrides.len(), 1);
    }

    #[test]
    fn extended_settings_and_profile_fields_round_trip() {
        let tmp = std::env::temp_dir().join(format!("pc_ext_prof_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        let reg = tmp.join("registry.db");
        let saved_cfg = save_app_settings_to_registry(
            &reg,
            &AppSettings {
                workspace_path: tmp.to_string_lossy().into_owned(),
                theme: "light".to_string(),
                contingency_pct: 20.0,
                auto_watch_drive: false,
                owner_name: "Alex Rivera".to_string(),
                owner_email: "alex@example.com".to_string(),
                owner_phone: "555-0100".to_string(),
                default_properties_dir: "C:\\Properties".to_string(),
                backup_destination_dir: "D:\\CloudSync\\ParcelCraftBackups".to_string(),
                default_labor_rate: 75.0,
                preferred_units: "metric".to_string(),
                backup_retention: 12,
                ..AppSettings::default()
            },
        )
        .unwrap();
        assert_eq!(saved_cfg.owner_name, "Alex Rivera");
        let loaded_cfg = load_app_settings_from_registry(&reg);
        assert_eq!(loaded_cfg.owner_email, "alex@example.com");
        assert_eq!(loaded_cfg.backup_destination_dir, "D:\\CloudSync\\ParcelCraftBackups");
        assert_eq!(loaded_cfg.default_labor_rate, 75.0);
        assert_eq!(loaded_cfg.preferred_units, "metric");
        assert_eq!(loaded_cfg.backup_retention, 12);

        let db = resolve_property_db_path(&tmp);
        let mut prof = PropertyProfile::default();
        prof.name = "Oak Creek".to_string();
        prof.soil_primary = "Sandy Loam A".to_string();
        prof.legal_setbacks = "50ft Front / 25ft Side".to_string();
        prof.well_specs = "220ft Drilled".to_string();
        prof.septic_specs = "1500-gal Concrete".to_string();
        prof.fuel_specs = "500-gal LP Owned".to_string();
        save_profile_db(&db, &prof).unwrap();

        let got = get_profile_db(&db).unwrap();
        assert_eq!(got.soil_primary, "Sandy Loam A");
        assert_eq!(got.legal_setbacks, "50ft Front / 25ft Side");
        assert_eq!(got.well_specs, "220ft Drilled");
        assert_eq!(got.septic_specs, "1500-gal Concrete");
        assert_eq!(got.fuel_specs, "500-gal LP Owned");
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn legacy_importer_ingests_property_seed_json() {
        let tmp = std::env::temp_dir().join(format!("pc_seed_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let plans = tmp.join("07 - 3D Model & Plans");
        fs::create_dir_all(&plans).unwrap();
        fs::write(
            plans.join("property-seed.json"),
            r#"{
              "profile": { "code": "SEED-01", "name": "Seeded Farm", "soilPrimary": "Loam", "wellSpecs": "180ft Well" },
              "structures": [{ "id": "STR-01", "name": "Main House", "widthFt": 40, "lengthFt": 30 }],
              "rooms": [{ "id": "RM-01", "name": "Kitchen", "structId": "STR-01", "level": "L1" }],
              "siteFeatures": [{ "id": "SF-01", "kind": "Paddock / Fence", "name": "South Pasture" }],
              "equipment": [{ "code": "EQ-1", "name": "Well Pump", "priority": "ACTIVE" }],
              "customGaps": [{ "id": "CG-1", "gapId": "GAP-501", "targetName": "Well", "summary": "Verify HP" }]
            }"#,
        )
        .unwrap();

        let db = resolve_property_db_path(&tmp);
        let res = import_legacy_folder_into_db(&tmp, &db).unwrap();
        assert!(res.collections_imported >= 5);
        let prof = get_profile_db(&db).unwrap();
        assert_eq!(prof.name, "Seeded Farm");
        assert_eq!(prof.soil_primary, "Loam");
        assert_eq!(list_structures_db(&db).unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "rooms").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "site_features").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "equipment").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "custom_gaps").unwrap().len(), 1);
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn extended_ownership_royalty_telecom_profile_round_trip() {
        let tmp = std::env::temp_dir().join(format!("pc_own_prof_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        let db = resolve_property_db_path(&tmp);

        let mut prof = PropertyProfile::default();
        prof.name = "Pine Ranch".to_string();
        prof.owners = "Owner One & Owner Two".to_string();
        prof.acquired_date = "2026-05-05".to_string();
        prof.prior_owners = "Prior Estate".to_string();
        prof.plss_legal = "Sec 8 T29N R6W".to_string();
        prof.mineral_rights_fraction = "1/2".to_string();
        prof.royalty_operator = "Energy Co".to_string();
        prof.royalty_owner_id = "#35771".to_string();
        prof.royalty_interest = "0.0003776".to_string();
        prof.royalty_monthly_est = 43.0;
        prof.property_tax_est = 2850.0;
        prof.insurance_carrier = "Farm Mutual".to_string();
        prof.telecom_providers = "Starlink + Fiber".to_string();
        save_profile_db(&db, &prof).unwrap();

        let got = get_profile_db(&db).unwrap();
        assert_eq!(got.owners, "Owner One & Owner Two");
        assert_eq!(got.plss_legal, "Sec 8 T29N R6W");
        assert_eq!(got.royalty_monthly_est, 43.0);
        assert_eq!(got.telecom_providers, "Starlink + Fiber");
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn seed_importer_loads_accounts_labs_expenses_and_history() {
        let tmp = std::env::temp_dir().join(format!("pc_ext_seed_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let plans = tmp.join("07 - 3D Model & Plans");
        fs::create_dir_all(&plans).unwrap();
        fs::write(
            plans.join("property-seed.json"),
            r#"{
              "accounts": [{ "id": "ACC-1", "provider": "Regional Electric", "accountNumber": "1001" }],
              "labTests": [{ "id": "LAB-1", "testType": "Well Water", "status": "PASS" }],
              "expenses": [{ "id": "EXP-1", "description": "Burner upgrade", "amountUsd": 650, "category": "Capital Improvement" }],
              "history": [{ "id": "HIST-1", "year": "1960", "title": "Original core built" }]
            }"#,
        )
        .unwrap();

        let db = resolve_property_db_path(&tmp);
        let res = import_legacy_folder_into_db(&tmp, &db).unwrap();
        assert_eq!(res.collections_imported, 4);
        assert_eq!(load_collection_records_db(&db, "utility_accounts").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "lab_tests").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "expenses_ledger").unwrap().len(), 1);
        assert_eq!(load_collection_records_db(&db, "property_history").unwrap().len(), 1);
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn seed_importer_ingests_wbs_plan() {
        let tmp = std::env::temp_dir().join(format!("pc_wbs_seed_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let plans = tmp.join("07 - 3D Model & Plans");
        fs::create_dir_all(&plans).unwrap();
        fs::write(
            plans.join("property-seed.json"),
            r#"{
              "wbsPlan": {
                "schema_version": "2026-12-17-v1",
                "work_packages": [{ "project_code": "WP-10-01", "project_title": "Upgrade Main Service" }]
              }
            }"#,
        )
        .unwrap();

        let db = resolve_property_db_path(&tmp);
        let res = import_legacy_folder_into_db(&tmp, &db).unwrap();
        assert_eq!(res.collections_imported, 1);
        let saved = get_kv_blob_db(&db, "wbs_plan", "default").unwrap().expect("wbs_plan stored");
        assert_eq!(saved["work_packages"][0]["project_code"], "WP-10-01");
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn seed_importer_ingests_maintenance_tasks() {
        let tmp = std::env::temp_dir().join(format!("pc_mnt_seed_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let plans = tmp.join("07 - 3D Model & Plans");
        fs::create_dir_all(&plans).unwrap();
        fs::write(
            plans.join("property-seed.json"),
            r#"{
              "maintenanceTasks": [
                { "id": "MNT-1", "title": "Winterize Yard Hydrants", "intervalMonths": 12 }
              ]
            }"#,
        )
        .unwrap();

        let db = resolve_property_db_path(&tmp);
        let res = import_legacy_folder_into_db(&tmp, &db).unwrap();
        assert_eq!(res.collections_imported, 1);
        let tasks = load_collection_records_db(&db, "maintenance_tasks").unwrap();
        assert_eq!(tasks.len(), 1);
        assert_eq!(tasks[0]["id"], "MNT-1");
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn update_check_result_serializes_cleanly() {
        let res = UpdateCheckResult {
            current_version: "3.5.0".to_string(),
            available: true,
            latest_version: "3.6.0".to_string(),
            notes: "Performance improvements".to_string(),
            pub_date: "2026-12-17T00:00:00Z".to_string(),
            message: "Update v3.6.0 ready".to_string(),
        };
        let j = serde_json::to_value(&res).unwrap();
        assert_eq!(j["currentVersion"], "3.5.0");
        assert_eq!(j["available"], true);
        assert_eq!(j["latestVersion"], "3.6.0");
    }

    #[test]
    fn register_imported_seed_creates_sqlite_workspace() {
        let tmp = std::env::temp_dir().join(format!("pc_reg_seed_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        let reg = tmp.join("registry.db");
        let base = tmp.join("Properties");
        let seed = serde_json::json!({
            "profile": { "code": "CEDAR-01", "name": "Cedar Hollow Farm", "address": "100 Cedar Rd" },
            "structures": [{ "id": "STR-01", "name": "Main House", "widthFt": 44, "lengthFt": 30 }]
        });
        let prop = register_imported_seed_in_dir(&base, &reg, &seed).unwrap();
        assert_eq!(prop.name, "Cedar Hollow Farm");
        assert_eq!(prop.code, "CEDAR-01");
        let list = list_properties_db(&reg).unwrap();
        assert_eq!(list.len(), 1);
        let db = PathBuf::from(&prop.db_path);
        assert_eq!(list_structures_db(&db).unwrap().len(), 1);
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn security_guards_block_executables_on_open_and_export() {
        assert!(is_safe_open_file_ext(Path::new("photo.jpg")));
        assert!(is_safe_open_file_ext(Path::new("dossier.HTML")));
        assert!(is_safe_open_file_ext(Path::new("plan.dxf")));
        assert!(!is_safe_open_file_ext(Path::new("payload.exe")));
        assert!(!is_safe_open_file_ext(Path::new("script.ps1")));
        assert!(!is_safe_open_file_ext(Path::new("shortcut.lnk")));
        assert!(!is_safe_open_file_ext(Path::new("noext")));

        assert!(is_forbidden_export_ext("run.bat"));
        assert!(is_forbidden_export_ext("script.PS1"));
        assert!(is_forbidden_export_ext("lib.dll"));
        assert!(!is_forbidden_export_ext("report.csv"));

        let tmp = std::env::temp_dir().join(format!("pc_sec_export_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        assert!(export_file_in_dir(&tmp, "payload.bat", "echo hi", None).is_err());
        assert!(export_file_in_dir(&tmp, "script.ps1", "Write-Output 1", None).is_err());
        assert!(export_file_in_dir(&tmp, "report.csv", "a,b\n1,2\n", None).is_ok());
        assert!(export_file_in_dir(&tmp, "plan.html", "<h1>Plan</h1>", None).is_ok());
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn extract_jpeg_exif_date_taken_parses_valid_header() {
        let mut fake_jpg = vec![0xFFu8, 0xD8, 0xFF, 0xE1, 0x00, 0x20];
        fake_jpg.extend_from_slice(b"Exif\0\02026:07:14 10:22:05\0");
        assert_eq!(extract_jpeg_exif_date_taken(&fake_jpg), Some("2026-07-14".to_string()));
        assert_eq!(extract_jpeg_exif_date_taken(b"NOT_A_JPEG_2026:07:14 10:22:05"), None);
    }

    #[test]
    fn desktop_e2e_backup_restore_exif_and_health_integration() {
        let tmp = std::env::temp_dir().join(format!("pc_e2e_v51_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let ws = tmp.join("MeadowHomestead");
        let photos_dir = ws.join("Photos");
        fs::create_dir_all(&photos_dir).unwrap();
        let reg = tmp.join("registry.db");
        let prop = register_property_db(&reg, &ws, "MEAD-1", "Meadow Homestead", "10 Meadow Ln", true).unwrap();
        let db = PathBuf::from(&prop.db_path);
        let backups = backups_dir_for(&ws);

        let records: Vec<Value> = (0..30)
            .map(|i| serde_json::json!({ "id": format!("EXP-{i:02}"), "amountUsd": 100 + i }))
            .collect();
        save_collection_records_db(&db, "expenses", &records, &["id"]).unwrap();
        let mut prof0 = get_profile_db(&db).unwrap();
        prof0.name = "Meadow Homestead".to_string();
        save_profile_db(&db, &prof0).unwrap();

        let (snap_path, _) = backup_property_db_snapshot(&db, &backups).unwrap();
        let snap_name = snap_path.file_name().unwrap().to_string_lossy().to_string();

        // Mutate profile & restore
        let mut prof = get_profile_db(&db).unwrap();
        prof.name = "Changed".to_string();
        save_profile_db(&db, &prof).unwrap();
        restore_property_db_snapshot(&db, &backups, &snap_name).unwrap();
        assert_eq!(get_profile_db(&db).unwrap().name, "Meadow Homestead");

        let health = get_property_db_health(&db, &backups).unwrap();
        assert!(health.integrity_ok);
        assert_eq!(health.journal_mode, "wal");
        assert_eq!(health.collection_record_count, 30);
        assert!(health.backup_count >= 2);
        assert!(health.db_size_bytes > 0);

        // Write synthetic JPEG with EXIF timestamp and verify indexer reads date_taken
        let mut jpg = vec![0xFFu8, 0xD8, 0xFF, 0xE1, 0x00, 0x20];
        jpg.extend_from_slice(b"Exif\0\02026:08:19 14:30:00\0");
        fs::write(photos_dir.join("barn_south.jpg"), &jpg).unwrap();
        let photos = index_photos_in_dir(&ws).unwrap();
        assert_eq!(photos.len(), 1);
        assert_eq!(photos[0].date_taken, Some("2026-08-19".to_string()));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn jpeg_exif_gps_parser_extracts_dms_coordinates() {
        assert_eq!(extract_jpeg_exif_gps(b"not a jpeg"), None);
        // Build little-endian TIFF/EXIF payload inside JPEG APP1 segment
        // Encoding: 42° 21' 36.0" N (42.36), 83° 7' 12.0" W (-83.12)
        let mut tiff = Vec::<u8>::new();
        // Header (8 bytes)
        tiff.extend_from_slice(b"II");
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes()); // IFD0 offset = 8
        // IFD0 at offset 8: 1 entry (2 + 12 + 4 = 18 bytes -> ends at 26)
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x8825u16.to_le_bytes()); // GPSInfoIFDPointer
        tiff.extend_from_slice(&4u16.to_le_bytes());      // LONG
        tiff.extend_from_slice(&1u32.to_le_bytes());      // count
        tiff.extend_from_slice(&26u32.to_le_bytes());     // GPS IFD offset = 26
        tiff.extend_from_slice(&0u32.to_le_bytes());      // next IFD = 0
        // GPS IFD at offset 26: 4 entries (2 + 4*12 + 4 = 54 bytes -> ends at 80)
        tiff.extend_from_slice(&4u16.to_le_bytes());
        // Entry 1: GPSLatitudeRef = 'N'
        tiff.extend_from_slice(&0x0001u16.to_le_bytes());
        tiff.extend_from_slice(&2u16.to_le_bytes());
        tiff.extend_from_slice(&2u32.to_le_bytes());
        tiff.extend_from_slice(&[b'N', 0, 0, 0]);
        // Entry 2: GPSLatitude (3 rationals at offset 80)
        tiff.extend_from_slice(&0x0002u16.to_le_bytes());
        tiff.extend_from_slice(&5u16.to_le_bytes());
        tiff.extend_from_slice(&3u32.to_le_bytes());
        tiff.extend_from_slice(&80u32.to_le_bytes());
        // Entry 3: GPSLongitudeRef = 'W'
        tiff.extend_from_slice(&0x0003u16.to_le_bytes());
        tiff.extend_from_slice(&2u16.to_le_bytes());
        tiff.extend_from_slice(&2u32.to_le_bytes());
        tiff.extend_from_slice(&[b'W', 0, 0, 0]);
        // Entry 4: GPSLongitude (3 rationals at offset 104)
        tiff.extend_from_slice(&0x0004u16.to_le_bytes());
        tiff.extend_from_slice(&5u16.to_le_bytes());
        tiff.extend_from_slice(&3u32.to_le_bytes());
        tiff.extend_from_slice(&104u32.to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes()); // next IFD = 0
        // Latitude DMS at offset 80: 42/1, 21/1, 36/1
        for (n, d) in [(42u32, 1u32), (21, 1), (36, 1)] {
            tiff.extend_from_slice(&n.to_le_bytes());
            tiff.extend_from_slice(&d.to_le_bytes());
        }
        // Longitude DMS at offset 104: 83/1, 7/1, 12/1
        for (n, d) in [(83u32, 1u32), (7, 1), (12, 1)] {
            tiff.extend_from_slice(&n.to_le_bytes());
            tiff.extend_from_slice(&d.to_le_bytes());
        }

        let mut app1 = Vec::new();
        app1.extend_from_slice(b"Exif\0\0");
        app1.extend_from_slice(&tiff);
        let seg_len = (app1.len() + 2) as u16;
        let mut jpg = vec![0xFFu8, 0xD8, 0xFF, 0xE1];
        jpg.extend_from_slice(&seg_len.to_be_bytes());
        jpg.extend_from_slice(&app1);
        jpg.extend_from_slice(&[0xFF, 0xD9]);

        let (lat, lon) = extract_jpeg_exif_gps(&jpg).expect("expected GPS tuple");
        assert!((lat - 42.36).abs() < 1e-4, "lat was {lat}");
        assert!((lon + 83.12).abs() < 1e-4, "lon was {lon}");
    }

    #[test]
    fn wipe_local_personal_data_preserves_external_folders_and_clears_registry() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_wipe_keep_ext_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let app_dir = tmp.join("AppData");
        let reg = app_dir.join("registry.db");
        let managed_dir = app_dir.join("Properties");
        let managed_prop = managed_dir.join("LOCAL_PROP");
        let external_dir = tmp.join("ExternalDriveProperty");

        fs::create_dir_all(&managed_prop).unwrap();
        fs::create_dir_all(&external_dir).unwrap();
        fs::write(managed_prop.join("parcelcraft.db"), b"managed").unwrap();
        fs::write(external_dir.join("keep_me.txt"), b"external user file").unwrap();

        register_property_db(&reg, &external_dir, "EXT-1", "External Farm", "99 River Rd", true).unwrap();
        {
            let conn = open_registry_db(&reg).unwrap();
            set_pref_db(&conn, "owner_name", "Taylor External").unwrap();
        }

        let res = wipe_local_personal_data_in_dir(&reg, false).unwrap();
        assert_eq!(res.properties_disconnected, 1);
        assert!(res.preferences_cleared >= 1);
        assert!(!res.managed_properties_removed);
        assert!(res.vacuumed);
        assert!(list_properties_db(&reg).unwrap().is_empty());
        assert!(managed_prop.join("parcelcraft.db").is_file(), "managed folder must remain when unchecked");
        assert!(external_dir.join("keep_me.txt").is_file(), "external folder must never be deleted");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn wipe_local_personal_data_optionally_removes_managed_properties_only() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_wipe_managed_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let app_dir = tmp.join("AppData");
        let reg = app_dir.join("registry.db");
        let managed_dir = app_dir.join("Properties");
        let managed_prop = managed_dir.join("SEED_COPY");
        let external_dir = tmp.join("GoogleDriveProperty");

        fs::create_dir_all(&managed_prop).unwrap();
        fs::create_dir_all(&external_dir).unwrap();
        fs::write(managed_prop.join("property-seed.json"), b"{}").unwrap();
        fs::write(external_dir.join("keep_drive.txt"), b"do not delete").unwrap();

        register_property_db(&reg, &managed_prop, "SEED-1", "Managed Copy", "", true).unwrap();
        register_property_db(&reg, &external_dir, "DRV-1", "Drive Copy", "", false).unwrap();

        let res = wipe_local_personal_data_in_dir(&reg, true).unwrap();
        assert_eq!(res.properties_disconnected, 2);
        assert!(res.managed_properties_removed);
        assert!(res.vacuumed);
        assert!(list_properties_db(&reg).unwrap().is_empty());
        assert!(!managed_dir.exists(), "app-managed Properties folder should be removed when checked");
        assert!(external_dir.join("keep_drive.txt").is_file(), "external folder must never be deleted");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn gis_3d_ical_and_zip_export_extensions_allowed_while_scripts_blocked() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_std_exports_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        for (fname, body, sub) in [
            ("parcel.geojson", r#"{"type":"FeatureCollection","features":[]}"#, Some("GIS")),
            ("parcel.kml", "<kml></kml>", Some("GIS")),
            ("walk.gpx", "<gpx></gpx>", Some("GIS")),
            ("maintenance.ics", "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n", Some("Calendar")),
            ("model.obj", "v 0 0 0\n", Some("3D")),
            ("model.gltf", r#"{"asset":{"version":"2.0"}}"#, Some("3D")),
        ] {
            let saved = export_file_in_dir(&tmp, fname, body, sub).unwrap();
            assert!(Path::new(&saved.saved_path).is_file());
        }
        let glb = export_binary_in_dir(&tmp, "scene.glb", b"glTF\x02\x00\x00\x00", Some("3D")).unwrap();
        assert!(Path::new(&glb.saved_path).is_file());
        let zip_res = export_binary_in_dir(&tmp, "archive.zip", b"PK\x05\x06", Some("Backups")).unwrap();
        assert!(Path::new(&zip_res.saved_path).is_file());

        // Save As writer works on chosen path and blocks executables
        let custom_out = tmp.join("CloudFolder").join("Portable_Backup.json");
        let saved_as = write_chosen_save_as_file(&custom_out, Some(r#"{"ok":true}"#), None).unwrap();
        assert_eq!(saved_as.rel_path, "Portable_Backup.json");
        assert!(custom_out.is_file());
        assert!(write_chosen_save_as_file(&tmp.join("evil.bat"), Some("echo 1"), None).is_err());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn external_backup_mirror_prunes_only_parcelcraft_snapshots_and_handles_offline_drive() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_mirror_bk_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let ws = tmp.join("LocalProperty");
        let ext_cloud = tmp.join("ExternalCloudSync");
        fs::create_dir_all(&ws).unwrap();
        fs::create_dir_all(&ext_cloud).unwrap();

        let db = resolve_property_db_path(&ws);
        let mut prof = PropertyProfile::default();
        prof.name = "River Bend".to_string();
        save_profile_db(&db, &prof).unwrap();

        // Seed unrelated user files in the external cloud folder — they must NEVER be touched
        fs::write(ext_cloud.join("family_taxes.pdf"), b"unrelated pdf").unwrap();
        fs::write(ext_cloud.join("other_project.db"), b"unrelated sqlite").unwrap();
        for idx in 0..5 {
            fs::write(
                ext_cloud.join(format!("parcelcraft_auto_100{idx}.db")),
                b"old snapshot",
            )
            .unwrap();
        }

        let res = backup_workspace_metadata_with_mirror(
            &ws,
            &db,
            &ext_cloud.to_string_lossy(),
            3,
        )
        .unwrap();
        assert!(res.mirror_path.is_some(), "expected mirrored snapshot path");
        assert!(res.mirror_warning.is_none());
        assert!(ext_cloud.join("family_taxes.pdf").is_file(), "unrelated PDF must be untouched");
        assert!(ext_cloud.join("other_project.db").is_file(), "non-parcelcraft .db must be untouched");

        let mirrored_pc_dbs: Vec<_> = fs::read_dir(&ext_cloud)
            .unwrap()
            .flatten()
            .filter(|e| {
                let n = e.file_name().to_string_lossy().to_ascii_lowercase();
                n.starts_with("parcelcraft_") && n.ends_with(".db")
            })
            .collect();
        assert_eq!(mirrored_pc_dbs.len(), 3, "retention limit 3 must prune only parcelcraft_*.db");

        // Offline / disconnected external mount: local backup succeeds and returns plain-English warning
        let offline_mount = tmp.join("UnpluggedUSBDrive").join("SubFolder").join("Backups");
        let res_offline = backup_workspace_metadata_with_mirror(
            &ws,
            &db,
            &offline_mount.to_string_lossy(),
            3,
        )
        .unwrap();
        assert!(Path::new(&res_offline.backup_dir).is_file(), "local backup must still succeed");
        assert!(res_offline.mirror_path.is_none());
        let warn = res_offline.mirror_warning.expect("expected offline warning");
        assert!(warn.contains("Local backup saved"));
        assert!(warn.contains("UnpluggedUSBDrive"));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn portable_property_zip_archive_round_trips_db_media_and_creates_pre_restore_safety_backup() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_zip_e2e_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let ws = tmp.join("SourceHomestead");
        fs::create_dir_all(ws.join("Photos")).unwrap();
        fs::create_dir_all(ws.join("Legal")).unwrap();
        fs::write(ws.join("Photos").join("south_barn.jpg"), b"\xFF\xD8\xFF\xD9").unwrap();
        fs::write(ws.join("Legal").join("warranty_deed.pdf"), b"%PDF-1.4 sample").unwrap();

        let db = resolve_property_db_path(&ws);
        let mut prof = PropertyProfile::default();
        prof.name = "Birch Hollow".to_string();
        prof.acreage = 24.5;
        save_profile_db(&db, &prof).unwrap();

        let est = estimate_property_zip_in_dir(&ws, &db);
        assert!(est.db_bytes > 0);
        assert_eq!(est.media_file_count, 2);
        assert!(est.estimated_zip_bytes_with_media > est.estimated_zip_bytes_core);

        let bundle_json = r#"{"$schema":"https://parcelcraft.app/schemas/property-bundle-2026-12.schema.json","profile":{"name":"Birch Hollow"}}"#;
        let geojson = r#"{"type":"FeatureCollection","features":[]}"#;
        let zip_bytes = build_property_zip_bytes_in_dir(&ws, &db, bundle_json, Some(geojson), true).unwrap();
        assert!(zip_bytes.len() > 200);

        // Mutate live workspace to verify restore brings back original DB + media and saves pre-restore snapshot
        prof.name = "Accidental Edit".to_string();
        save_profile_db(&db, &prof).unwrap();
        let _ = fs::remove_file(ws.join("Photos").join("south_barn.jpg"));

        let restored = restore_property_zip_bytes_in_dir(&ws, &db, &zip_bytes).unwrap();
        assert!(restored.restored_db);
        assert_eq!(restored.restored_media_files, 2);
        assert!(!restored.pre_restore_backup_path.is_empty());
        assert!(Path::new(&restored.pre_restore_backup_path).is_file());
        assert!(restored.bundle_json.unwrap().contains("property-bundle-2026-12.schema.json"));
        assert_eq!(get_profile_db(&db).unwrap().name, "Birch Hollow");
        assert!(ws.join("Photos").join("south_barn.jpg").is_file());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn strip_jpeg_exif_metadata_removes_gps_and_camera_app1_while_preserving_pixels() {
        let mut tiff = Vec::new();
        tiff.extend_from_slice(b"II");
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x8825u16.to_le_bytes());
        tiff.extend_from_slice(&4u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&26u32.to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes());
        tiff.extend_from_slice(&4u16.to_le_bytes());
        let write_entry = |buf: &mut Vec<u8>, tag: u16, typ: u16, cnt: u32, val: u32| {
            buf.extend_from_slice(&tag.to_le_bytes());
            buf.extend_from_slice(&typ.to_le_bytes());
            buf.extend_from_slice(&cnt.to_le_bytes());
            buf.extend_from_slice(&val.to_le_bytes());
        };
        let gps_data_off = 26u32 + 2 + 4 * 12 + 4;
        write_entry(&mut tiff, 0x0001, 2, 2, u32::from_le_bytes(*b"N\0\0\0"));
        write_entry(&mut tiff, 0x0002, 5, 3, gps_data_off);
        write_entry(&mut tiff, 0x0003, 2, 2, u32::from_le_bytes(*b"W\0\0\0"));
        write_entry(&mut tiff, 0x0004, 5, 3, gps_data_off + 24);
        tiff.extend_from_slice(&0u32.to_le_bytes());
        for (n, d) in [(42u32, 1u32), (21, 1), (36, 1), (83, 1), (7, 1), (12, 1)] {
            tiff.extend_from_slice(&n.to_le_bytes());
            tiff.extend_from_slice(&d.to_le_bytes());
        }
        let mut app1 = b"Exif\0\0".to_vec();
        app1.extend_from_slice(&tiff);
        let seg_len = (app1.len() + 2) as u16;
        let mut jpg = vec![0xFFu8, 0xD8, 0xFF, 0xE0, 0x00, 0x06, b'J', b'F', b'I', b'F', 0xFF, 0xE1];
        jpg.extend_from_slice(&seg_len.to_be_bytes());
        jpg.extend_from_slice(&app1);
        jpg.extend_from_slice(&[0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0xAA, 0xBB, 0xFF, 0xD9]);

        assert!(extract_jpeg_exif_gps(&jpg).is_some(), "expected GPS before stripping");
        let stripped = strip_jpeg_exif_metadata(&jpg);
        assert!(extract_jpeg_exif_gps(&stripped).is_none(), "GPS must be stripped from APP1");
        assert!(extract_jpeg_exif_date_taken(&stripped).is_none(), "EXIF date must be stripped");
        assert_eq!(&stripped[0..2], &[0xFF, 0xD8]);
        assert_eq!(&stripped[2..10], &[0xFF, 0xE0, 0x00, 0x06, b'J', b'F', b'I', b'F'], "APP0 JFIF must remain intact");
        assert!(stripped.ends_with(&[0xAA, 0xBB, 0xFF, 0xD9]), "SOS scan payload and EOI must remain intact");

        // Also verify ZIP builder strips JPEG EXIF when strip_photo_exif = true while leaving disk photo untouched
        let tmp = std::env::temp_dir().join(format!("parcelcraft_zip_strip_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(tmp.join("Photos")).unwrap();
        let photo_path = tmp.join("Photos").join("front.jpg");
        fs::write(&photo_path, &jpg).unwrap();
        let db = resolve_property_db_path(&tmp);
        save_profile_db(&db, &PropertyProfile::default()).unwrap();

        let zip_bytes = build_property_zip_bytes_with_options_in_dir(&tmp, &db, r#"{"profile":{}}"#, None, true, true).unwrap();
        let entries = zip_archive::parse_store_zip(&zip_bytes).unwrap();
        let archived_jpg = entries.get("media/Photos/front.jpg").expect("archived JPEG present");
        assert!(extract_jpeg_exif_gps(archived_jpg).is_none(), "archived JPEG must have EXIF GPS stripped");
        let disk_jpg = fs::read(&photo_path).unwrap();
        assert!(extract_jpeg_exif_gps(&disk_jpg).is_some(), "original photo on disk must remain 100% untouched");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn find_rich_pack_prefers_declarative_json_over_legacy_script() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_richpack_pref_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        fs::write(tmp.join("parcelcraft-rich-pack.js"), b"window.__parcelCraftActiveRichPack={};").unwrap();
        assert_eq!(
            find_rich_pack_file(&tmp).unwrap().file_name().unwrap().to_str().unwrap(),
            "parcelcraft-rich-pack.js"
        );
        fs::write(tmp.join("parcelcraft-rich-pack.json"), b"{\"schemaVersion\":\"1.0\",\"structures\":[]}").unwrap();
        assert_eq!(
            find_rich_pack_file(&tmp).unwrap().file_name().unwrap().to_str().unwrap(),
            "parcelcraft-rich-pack.json"
        );
        let _ = fs::remove_dir_all(&tmp);
    }
}
