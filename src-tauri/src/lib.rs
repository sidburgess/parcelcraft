use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;

use std::time::{SystemTime, UNIX_EPOCH};

const DEFAULT_WORKSPACE: &str = r"c:\Users\sidbu\My Drive\03 - Property\PRP-0011 - 7214 S M-66 Hwy";
const MAX_PHOTO_BYTES: u64 = 25 * 1024 * 1024;
const MAX_EXPORT_PNG_BYTES: usize = 30 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceStatus {
    pub workspace_path: String,
    pub exists: bool,
    pub scenarios_dir: String,
    pub photos_dir: String,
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

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportFileResult {
    pub saved_path: String,
    pub rel_path: String,
    pub bytes: usize,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub workspace_path: String,
    pub theme: String,
    pub contingency_pct: f64,
    pub auto_watch_drive: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            workspace_path: DEFAULT_WORKSPACE.to_string(),
            theme: "dark".to_string(),
            contingency_pct: 15.0,
            auto_watch_drive: true,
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

pub fn load_cost_book_from_file(path: &Path) -> CostBookData {
    let Ok(raw) = fs::read_to_string(path) else {
        return CostBookData::default();
    };
    let parsed: CostBookData = serde_json::from_str(&raw).unwrap_or_default();
    sanitize_cost_book(parsed)
}

pub fn save_cost_book_to_file(path: &Path, data: &CostBookData) -> Result<CostBookData, String> {
    let clean = sanitize_cost_book(data.clone());
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating {}: {e}", parent.display()))?;
    }
    let pretty = serde_json::to_string_pretty(&clean).map_err(|e| format!("Serialize cost book error: {e}"))?;
    fs::write(path, pretty).map_err(|e| format!("Write error {}: {e}", path.display()))?;
    Ok(clean)
}

fn settings_file_path() -> PathBuf {
    let base = std::env::var("APPDATA")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("PropertyTwinStudio").join("settings.json")
}

pub fn sanitize_app_settings(mut s: AppSettings) -> AppSettings {
    let trimmed_ws = s.workspace_path.trim().to_string();
    s.workspace_path = if trimmed_ws.is_empty() {
        DEFAULT_WORKSPACE.to_string()
    } else {
        trimmed_ws
    };
    s.theme = if s.theme.trim().eq_ignore_ascii_case("light") {
        "light".to_string()
    } else {
        "dark".to_string()
    };
    s.contingency_pct = if s.contingency_pct.is_finite() {
        s.contingency_pct.clamp(0.0, 100.0)
    } else {
        15.0
    };
    s
}

pub fn load_settings_from_file(path: &Path) -> AppSettings {
    let Ok(raw) = fs::read_to_string(path) else {
        return AppSettings::default();
    };
    let parsed: AppSettings = serde_json::from_str(&raw).unwrap_or_default();
    sanitize_app_settings(parsed)
}

pub fn save_settings_to_file(path: &Path, settings: &AppSettings) -> Result<AppSettings, String> {
    let clean = sanitize_app_settings(settings.clone());
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating settings dir {}: {e}", parent.display()))?;
    }
    let pretty = serde_json::to_string_pretty(&clean).map_err(|e| format!("Serialize settings error: {e}"))?;
    fs::write(path, pretty).map_err(|e| format!("Failed writing settings {}: {e}", path.display()))?;
    Ok(clean)
}

fn resolve_workspace_root() -> PathBuf {
    if let Ok(custom) = std::env::var("PRP0011_WORKSPACE") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    let saved = load_settings_from_file(&settings_file_path());
    if !saved.workspace_path.trim().is_empty() {
        return PathBuf::from(saved.workspace_path);
    }
    PathBuf::from(DEFAULT_WORKSPACE)
}

fn scenarios_dir_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("Scenarios")
}

fn photos_dir_for(root: &Path) -> PathBuf {
    root.join("00 - Overview & Master Index").join("Phone-Photos-Inbox")
}

fn exports_dir_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("Exports")
}

fn photo_pins_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("PhotoPins.json")
}

fn bookmarks_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("Bookmarks.json")
}

fn maintenance_log_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("MaintenanceLog.json")
}

fn shopping_checklist_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("ShoppingChecklist.json")
}

fn inspection_checklists_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("InspectionChecklists.json")
}

fn cost_book_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("CostBook.json")
}

fn backups_dir_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("Backups")
}

fn projects_root_dir_for(root: &Path) -> PathBuf {
    root.join("06 - Projects, Receipts & Maintenance")
}

fn wbs_state_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("WbsPortfolioState.json")
}

fn panels_csv_path_for(root: &Path) -> PathBuf {
    root.join("04 - Utilities & Infrastructure")
        .join("Electrical")
        .join("panels-circuits.csv")
}

fn water_runs_csv_path_for(root: &Path) -> PathBuf {
    root.join("04 - Utilities & Infrastructure")
        .join("Water, Well & Irrigation")
        .join("buried-water-runs.csv")
}

fn panel_edits_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("PanelCircuitEdits.json")
}

fn water_state_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("WaterWinterization.json")
}

fn gap_state_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("DataGapsState.json")
}

fn field_notes_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("FieldCaptureNotes.json")
}

fn field_log_md_path_for(root: &Path) -> PathBuf {
    root.join("00 - Overview & Master Index").join("Field_Capture_Log.md")
}

fn contractor_quotes_path_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("ContractorQuotes.json")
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
    for (idx, chunk) in clean.chunks_exact(4).enumerate() {
        let is_last = (idx + 1) * 4 == clean.len();
        if chunk[0] == b'=' || chunk[1] == b'=' || (!is_last && (chunk[2] == b'=' || chunk[3] == b'=')) {
            return Err("Invalid base64 padding".to_string());
        }
        let v0 = val_of(chunk[0])? as u32;
        let v1 = val_of(chunk[1])? as u32;
        let pad2 = chunk[2] == b'=';
        let pad3 = chunk[3] == b'=';
        if pad2 && !pad3 {
            return Err("Malformed base64 padding".to_string());
        }
        let v2 = if pad2 { 0 } else { val_of(chunk[2])? as u32 };
        let v3 = if pad3 { 0 } else { val_of(chunk[3])? as u32 };
        let triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
        out.push(((triple >> 16) & 0xff) as u8);
        if !pad2 {
            out.push(((triple >> 8) & 0xff) as u8);
        }
        if !pad3 {
            out.push((triple & 0xff) as u8);
        }
    }
    Ok(out)
}

pub fn resolve_safe_workspace_file(root: &Path, rel_path: &str) -> Result<PathBuf, String> {
    let trimmed = rel_path.trim();
    if trimmed.is_empty()
        || trimmed.starts_with('/')
        || trimmed.starts_with('\\')
        || trimmed.contains(':')
    {
        return Err("Invalid workspace-relative path".to_string());
    }
    let mut candidate = root.to_path_buf();
    for seg in trimmed.split(['/', '\\']) {
        if seg.is_empty() || seg == ".." || seg == "." {
            return Err("Path traversal or empty segment rejected".to_string());
        }
        candidate.push(seg);
    }
    let canon_root = fs::canonicalize(root).map_err(|e| format!("Failed resolving workspace root: {e}"))?;
    let canon_target = fs::canonicalize(&candidate).map_err(|e| format!("Failed resolving file {}: {e}", candidate.display()))?;
    if !canon_target.starts_with(&canon_root) {
        return Err("Path escapes workspace root".to_string());
    }
    if !canon_target.is_file() {
        return Err("Target path is not a file".to_string());
    }
    Ok(canon_target)
}

fn infer_photo_category_and_tag(rel_path: &str) -> (String, String) {
    let lower = rel_path.to_ascii_lowercase();
    let struct_tag = if let Some(tag) = [
        ("str-10", "STR-10"),
        ("str-09", "STR-09"),
        ("str-08", "STR-08"),
        ("str-07", "STR-07"),
        ("str-06", "STR-06"),
        ("str-05", "STR-05"),
        ("str-04", "STR-04"),
        ("str-03", "STR-03"),
        ("str-02", "STR-02"),
        ("str-01", "STR-01"),
    ]
    .iter()
    .find(|(needle, _)| lower.contains(needle))
    .map(|(_, tag)| *tag)
    {
        tag.to_string()
    } else if ["site", "pasture", "survey", "listing", "aerial"]
        .iter()
        .any(|kw| lower.contains(kw))
    {
        "SITE".to_string()
    } else {
        String::new()
    };

    let category = if lower.contains("phone-photos-inbox") {
        "Inbox"
    } else if lower.contains("08 - historical") {
        "Historical"
    } else if lower.contains("06 - projects") {
        "Projects"
    } else if lower.contains("02 - site") {
        "Site & Listing"
    } else if lower.contains("str-01") {
        "House"
    } else if lower.contains("03 - structures") {
        "Outbuildings"
    } else {
        "Inbox"
    };

    (category.to_string(), struct_tag)
}

fn infer_doc_category(rel_path: &str) -> String {
    let lower = rel_path.to_ascii_lowercase();
    if lower.contains("exports") {
        "Exports"
    } else if lower.contains("warrant") {
        "Warranties"
    } else if lower.contains("receipt") {
        "Receipts"
    } else if lower.contains("manual") {
        "Manuals"
    } else if lower.contains("06 - projects") {
        "Projects"
    } else if lower.contains("01 - acquisition") || lower.contains("legal") || lower.contains("title") {
        "Legal & Title"
    } else if lower.contains("02 - site") || lower.contains("04 - utilities") {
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
            WorkspacePhoto {
                rel_path: f.rel_path,
                file_name: f.file_name,
                folder: f.folder,
                category,
                struct_tag,
                size_bytes: f.size_bytes,
                modified_secs: f.modified_secs,
            }
        })
        .collect())
}

pub fn index_documents_in_dir(root: &Path) -> Result<Vec<WorkspaceDocument>, String> {
    let files = walk_workspace_files(
        root,
        &["node_modules", "target", "scenarios", "backups"],
        &["pdf", "md", "csv", "xlsx", "xls", "docx", "doc", "txt", "html"],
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
    write_export_bytes_in_dir(
        root,
        filename,
        content.as_bytes(),
        &["csv", "json", "md", "html", "txt", "dxf", "svg"],
        subfolder,
    )
}

pub fn export_binary_in_dir(
    root: &Path,
    filename: &str,
    bytes: &[u8],
    subfolder: Option<&str>,
) -> Result<ExportFileResult, String> {
    write_export_bytes_in_dir(
        root,
        filename,
        bytes,
        &["png", "jpg", "jpeg", "webp", "pdf"],
        subfolder,
    )
}

fn has_required_strings(v: &Value, keys: &[&str]) -> bool {
    keys.iter().all(|key| {
        v.get(*key)
            .and_then(|x| x.as_str())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false)
    })
}

fn load_json_records_from_file(path: &Path, required_keys: &[&str]) -> Result<Vec<Value>, String> {
    if !path.exists() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(path).map_err(|e| format!("Failed reading {}: {e}", path.display()))?;
    let val: Value = serde_json::from_str(&raw).map_err(|e| format!("Invalid JSON in {}: {e}", path.display()))?;
    let Some(arr) = val.as_array() else {
        return Ok(Vec::new());
    };
    Ok(arr.iter().filter(|v| has_required_strings(v, required_keys)).cloned().collect())
}

fn save_json_records_to_file(path: &Path, records: &[Value], required_keys: &[&str]) -> Result<usize, String> {
    let valid: Vec<Value> = records.iter().filter(|v| has_required_strings(v, required_keys)).cloned().collect();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating {}: {e}", parent.display()))?;
    }
    let pretty = serde_json::to_string_pretty(&valid).map_err(|e| format!("Serialize error: {e}"))?;
    fs::write(path, pretty).map_err(|e| format!("Write error {}: {e}", path.display()))?;
    Ok(valid.len())
}

pub fn load_photo_pins_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "relPath"])
}

pub fn save_photo_pins_to_file(path: &Path, pins: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, pins, &["id", "relPath"])
}

pub fn load_bookmarks_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "label"])
}

pub fn save_bookmarks_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "label"])
}

pub fn load_maintenance_log_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "code", "date"])
}

pub fn save_maintenance_log_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "code", "date"])
}

pub fn load_shopping_checklist_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "skuKey"])
}

pub fn save_shopping_checklist_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "skuKey"])
}

pub fn load_inspection_checklists_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "scenarioId", "stepKey"])
}

pub fn save_inspection_checklists_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "scenarioId", "stepKey"])
}

pub fn backup_workspace_metadata_in_dir(root: &Path) -> Result<BackupResult, String> {
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    let epoch_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let backups_root = backups_dir_for(root);
    let base_name = format!("backup_{epoch_secs}");
    let mut backup_dir = backups_root.join(&base_name);
    let mut suffix = 1usize;
    while backup_dir.exists() {
        backup_dir = backups_root.join(format!("{base_name}_{suffix}"));
        suffix += 1;
    }
    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("Failed creating backup dir {}: {e}", backup_dir.display()))?;

    let mut file_count = 0usize;
    let mut total_bytes = 0u64;

    let src_scen_dir = scenarios_dir_for(root);
    if src_scen_dir.exists() {
        let dst_scen_dir = backup_dir.join("Scenarios");
        fs::create_dir_all(&dst_scen_dir)
            .map_err(|e| format!("Failed creating {}: {e}", dst_scen_dir.display()))?;
        if let Ok(entries) = fs::read_dir(&src_scen_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                let is_json = p
                    .extension()
                    .and_then(|s| s.to_str())
                    .map(|e| e.eq_ignore_ascii_case("json"))
                    .unwrap_or(false);
                if !p.is_file() || !is_json {
                    continue;
                }
                if let Some(name) = p.file_name() {
                    let dst = dst_scen_dir.join(name);
                    let copied = fs::copy(&p, &dst)
                        .map_err(|e| format!("Failed copying scenario {}: {e}", p.display()))?;
                    file_count += 1;
                    total_bytes += copied;
                }
            }
        }
    }

    let root_jsons = [
        "PhotoPins.json",
        "Bookmarks.json",
        "MaintenanceLog.json",
        "ShoppingChecklist.json",
        "InspectionChecklists.json",
        "CostBook.json",
        "WbsPortfolioState.json",
        "PanelCircuitEdits.json",
        "WaterWinterization.json",
        "DataGapsState.json",
        "FieldCaptureNotes.json",
        "ContractorQuotes.json",
    ];
    let plans_dir = root.join("07 - 3D Model & Plans");
    for fname in root_jsons {
        let src = plans_dir.join(fname);
        if src.is_file() {
            let dst = backup_dir.join(fname);
            let copied = fs::copy(&src, &dst)
                .map_err(|e| format!("Failed copying {}: {e}", src.display()))?;
            file_count += 1;
            total_bytes += copied;
        }
    }

    let rel_path = backup_dir
        .strip_prefix(root)
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_else(|_| backup_dir.to_string_lossy().replace('\\', "/"));

    Ok(BackupResult {
        backup_dir: backup_dir.to_string_lossy().into_owned(),
        rel_path,
        file_count,
        total_bytes,
    })
}

pub fn find_wbs_plan_file(root: &Path) -> Option<PathBuf> {
    let dir = projects_root_dir_for(root);
    let entries = fs::read_dir(&dir).ok()?;
    let mut cands: Vec<(u128, String, PathBuf)> = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let Some(name) = p.file_name().and_then(|s| s.to_str()) else {
            continue;
        };
        let lower = name.to_ascii_lowercase();
        if lower.starts_with("property-projects-plan") && lower.ends_with(".json") {
            let mtime = p.metadata().map(|m| file_mtime_nanos(&m)).unwrap_or(0);
            cands.push((mtime, lower, p));
        }
    }
    cands.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
    cands.into_iter().next().map(|(_, _, p)| p)
}

pub fn load_wbs_plan_from_dir(root: &Path) -> Result<Option<Value>, String> {
    let Some(path) = find_wbs_plan_file(root) else {
        return Ok(None);
    };
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Failed reading WBS plan {}: {e}", path.display()))?;
    let val: Value = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid WBS plan JSON {}: {e}", path.display()))?;
    let has_wps = val
        .get("work_packages")
        .and_then(|v| v.as_array())
        .is_some();
    if !val.is_object() || !has_wps {
        return Err(format!("WBS plan {} missing work_packages array", path.display()));
    }
    Ok(Some(val))
}

pub fn default_wbs_state() -> Value {
    serde_json::json!({
        "monthlyBudgetUsd": 2500,
        "workPackages": {}
    })
}

pub fn load_wbs_state_from_file(path: &Path) -> Value {
    let Ok(raw) = fs::read_to_string(path) else {
        return default_wbs_state();
    };
    let Ok(val) = serde_json::from_str::<Value>(&raw) else {
        return default_wbs_state();
    };
    if val.is_object() {
        val
    } else {
        default_wbs_state()
    }
}

pub fn save_wbs_state_to_file(path: &Path, state: &Value) -> Result<usize, String> {
    if !state.is_object() {
        return Err("WBS state must be a JSON object".to_string());
    }
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating {}: {e}", parent.display()))?;
    }
    let pretty = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Serialize WBS state error: {e}"))?;
    fs::write(path, pretty)
        .map_err(|e| format!("Write error {}: {e}", path.display()))?;
    let cnt = state
        .get("workPackages")
        .and_then(|v| v.as_object())
        .map(|m| m.len())
        .unwrap_or(0);
    Ok(cnt)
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
                    cur.push('"');
                    chars.next();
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
    let clean = raw.strip_prefix('\u{feff}').unwrap_or(raw);
    let mut lines = clean.lines().filter(|l| !l.trim().is_empty());
    let Some(hdr_line) = lines.next() else {
        return Vec::new();
    };
    let headers = parse_csv_line(hdr_line);
    let mut rows = Vec::new();
    for line in lines {
        let vals = parse_csv_line(line);
        let mut map = BTreeMap::new();
        for (idx, h) in headers.iter().enumerate() {
            if h.is_empty() {
                continue;
            }
            let v = vals.get(idx).cloned().unwrap_or_default();
            map.insert(h.clone(), v);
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

pub fn load_panel_edits_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "panelId"])
}

pub fn save_panel_edits_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "panelId"])
}

pub fn load_water_state_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "runId"])
}

pub fn save_water_state_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "runId"])
}

pub fn load_gap_state_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "gapId"])
}

pub fn save_gap_state_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "gapId"])
}

pub fn load_field_notes_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "targetId", "category"])
}

pub fn save_field_notes_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "targetId", "category"])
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
        file.write_all(b"# 7214 S M-66 Hwy - Field Capture Notes Log\n\n")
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

pub fn load_contractor_quotes_from_file(path: &Path) -> Result<Vec<Value>, String> {
    load_json_records_from_file(path, &["id", "wpCode", "vendor"])
}

pub fn save_contractor_quotes_to_file(path: &Path, items: &[Value]) -> Result<usize, String> {
    save_json_records_to_file(path, items, &["id", "wpCode", "vendor"])
}

fn spawn_detached(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let _ = cmd;
}

pub fn sanitize_scenario_id(raw: &str) -> Option<String> {
    let clean: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if clean.is_empty() || clean == "as-built" {
        None
    } else {
        Some(clean)
    }
}

fn count_matching_files(dir: &Path, exts: &[&str]) -> usize {
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    entries
        .flatten()
        .filter(|e| {
            let p = e.path();
            p.is_file()
                && p.extension()
                    .and_then(|s| s.to_str())
                    .map(|ext| {
                        let lower = ext.to_ascii_lowercase();
                        exts.iter().any(|allowed| *allowed == lower)
                    })
                    .unwrap_or(false)
        })
        .count()
}

pub fn load_scenarios_from_dir(dir: &Path) -> Result<Vec<Value>, String> {
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let entries = fs::read_dir(dir).map_err(|e| format!("Failed reading scenarios dir: {e}"))?;
    let mut items = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        let is_json = p
            .extension()
            .and_then(|s| s.to_str())
            .map(|e| e.eq_ignore_ascii_case("json"))
            .unwrap_or(false);
        if !p.is_file() || !is_json {
            continue;
        }
        let raw = fs::read_to_string(&p).map_err(|e| format!("Failed reading {}: {e}", p.display()))?;
        if let Ok(val) = serde_json::from_str::<Value>(&raw) {
            if val.get("id").and_then(|v| v.as_str()).is_some() {
                items.push(val);
            }
        }
    }
    items.sort_by(|a, b| {
        let ia = a.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let ib = b.get("id").and_then(|v| v.as_str()).unwrap_or("");
        ia.cmp(ib)
    });
    Ok(items)
}

pub fn sync_scenarios_in_dir(dir: &Path, scenarios: &[Value]) -> Result<usize, String> {
    fs::create_dir_all(dir).map_err(|e| format!("Failed creating {}: {e}", dir.display()))?;
    let mut keep_files = HashSet::new();
    let mut written = 0usize;
    for scen in scenarios {
        let Some(raw_id) = scen.get("id").and_then(|v| v.as_str()) else {
            continue;
        };
        let Some(safe_id) = sanitize_scenario_id(raw_id) else {
            continue;
        };
        let fname = format!("{safe_id}.json");
        let target = dir.join(&fname);
        let pretty = serde_json::to_string_pretty(scen).map_err(|e| format!("Serialize error: {e}"))?;
        fs::write(&target, pretty).map_err(|e| format!("Write error {}: {e}", target.display()))?;
        keep_files.insert(fname);
        written += 1;
    }

    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() {
                continue;
            }
            let Some(name) = p.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if name.to_ascii_lowercase().ends_with(".json") && !keep_files.contains(name) {
                let _ = fs::remove_file(&p);
            }
        }
    }
    Ok(written)
}

fn fnv1a_update(hash: &mut u64, bytes: &[u8]) {
    for &b in bytes {
        *hash ^= b as u64;
        *hash = hash.wrapping_mul(0x100000001b3);
    }
}

fn file_mtime_nanos(meta: &fs::Metadata) -> u128 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos())
        .unwrap_or(0)
}

pub fn compute_workspace_digest(root: &Path) -> WorkspaceDigest {
    let photo_count = index_photos_in_dir(root).map(|v| v.len()).unwrap_or(0);

    let mut scenario_entries: Vec<(String, u64, u128)> = Vec::new();
    let scen_dir = scenarios_dir_for(root);
    if let Ok(entries) = fs::read_dir(&scen_dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() {
                continue;
            }
            let is_json = p
                .extension()
                .and_then(|s| s.to_str())
                .map(|e| e.eq_ignore_ascii_case("json"))
                .unwrap_or(false);
            if !is_json {
                continue;
            }
            let name = p
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let (len, mtime) = p
                .metadata()
                .map(|m| (m.len(), file_mtime_nanos(&m)))
                .unwrap_or((0, 0));
            scenario_entries.push((name, len, mtime));
        }
    }
    scenario_entries.sort_by(|a, b| a.0.cmp(&b.0));

    let scenario_count = scenario_entries.len();
    let mut scenario_sig = if scenario_entries.is_empty() {
        0u64
    } else {
        0xcbf29ce484222325u64
    };
    for (name, len, mtime) in scenario_entries {
        fnv1a_update(&mut scenario_sig, name.as_bytes());
        fnv1a_update(&mut scenario_sig, &len.to_le_bytes());
        fnv1a_update(&mut scenario_sig, &mtime.to_le_bytes());
    }

    let pins_path = photo_pins_path_for(root);
    let pins_sig = match fs::metadata(&pins_path) {
        Ok(m) if m.is_file() => {
            let mut h = 0xcbf29ce484222325u64;
            fnv1a_update(&mut h, &m.len().to_le_bytes());
            fnv1a_update(&mut h, &file_mtime_nanos(&m).to_le_bytes());
            h
        }
        _ => 0u64,
    };

    WorkspaceDigest {
        photo_count,
        scenario_count,
        scenario_sig,
        pins_sig,
    }
}

#[tauri::command]
fn get_workspace_status() -> WorkspaceStatus {
    let root = resolve_workspace_root();
    let scen_dir = scenarios_dir_for(&root);
    let ph_dir = photos_dir_for(&root);
    let exp_dir = exports_dir_for(&root);
    WorkspaceStatus {
        workspace_path: root.to_string_lossy().into_owned(),
        exists: root.exists(),
        scenarios_dir: scen_dir.to_string_lossy().into_owned(),
        photos_dir: ph_dir.to_string_lossy().into_owned(),
        photo_count: count_matching_files(&ph_dir, &["jpg", "jpeg", "png", "webp"]),
        scenario_file_count: count_matching_files(&scen_dir, &["json"]),
        total_photo_count: index_photos_in_dir(&root).map(|v| v.len()).unwrap_or(0),
        exports_dir: exp_dir.to_string_lossy().into_owned(),
    }
}

#[tauri::command]
fn load_workspace_scenarios() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_scenarios_from_dir(&scenarios_dir_for(&root))
}

#[tauri::command]
fn sync_workspace_scenarios(scenarios: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    sync_scenarios_in_dir(&scenarios_dir_for(&root), &scenarios)
}

#[tauri::command]
fn list_workspace_photos() -> Vec<String> {
    let root = resolve_workspace_root();
    let ph_dir = photos_dir_for(&root);
    let Ok(entries) = fs::read_dir(ph_dir) else {
        return Vec::new();
    };
    let mut names: Vec<String> = entries
        .flatten()
        .filter_map(|e| {
            let p = e.path();
            if !p.is_file() {
                return None;
            }
            let ext = p.extension()?.to_str()?.to_ascii_lowercase();
            if matches!(ext.as_str(), "jpg" | "jpeg" | "png" | "webp") {
                p.file_name()?.to_str().map(|s| s.to_string())
            } else {
                None
            }
        })
        .collect();
    names.sort();
    names
}

#[tauri::command]
fn list_workspace_photos_index() -> Result<Vec<WorkspacePhoto>, String> {
    let root = resolve_workspace_root();
    index_photos_in_dir(&root)
}

#[tauri::command]
fn read_workspace_photo(rel_path: String) -> Result<String, String> {
    let root = resolve_workspace_root();
    read_photo_data_url_in_dir(&root, &rel_path)
}

#[tauri::command]
fn export_workspace_file(
    filename: String,
    content: String,
    subfolder: Option<String>,
) -> Result<ExportFileResult, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    export_file_in_dir(&root, &filename, &content, subfolder.as_deref())
}

#[tauri::command]
fn export_workspace_png(
    filename: String,
    data_url: String,
    subfolder: Option<String>,
) -> Result<ExportFileResult, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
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
fn load_workspace_photo_pins() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_photo_pins_from_file(&photo_pins_path_for(&root))
}

#[tauri::command]
fn save_workspace_photo_pins(pins: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_photo_pins_to_file(&photo_pins_path_for(&root), &pins)
}

#[tauri::command]
fn open_workspace_file(rel_path: String) -> Result<(), String> {
    let root = resolve_workspace_root();
    let target = resolve_safe_workspace_file(&root, &rel_path)?;
    let mut cmd = Command::new("cmd");
    cmd.args(["/C", "start", ""]).arg(&target);
    spawn_detached(&mut cmd);
    cmd.spawn().map_err(|e| format!("Failed opening file: {e}"))?;
    Ok(())
}

#[tauri::command]
fn reveal_workspace_file(rel_path: String) -> Result<(), String> {
    let root = resolve_workspace_root();
    let target = resolve_safe_workspace_file(&root, &rel_path)?;
    Command::new("explorer.exe")
        .arg(format!("/select,{}", target.display()))
        .spawn()
        .map_err(|e| format!("Failed revealing file in Explorer: {e}"))?;
    Ok(())
}

#[tauri::command]
fn open_workspace_folder() -> Result<(), String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace folder not found: {}", root.display()));
    }
    Command::new("explorer.exe")
        .arg(&root)
        .spawn()
        .map_err(|e| format!("Failed launching Explorer: {e}"))?;
    Ok(())
}

#[tauri::command]
fn get_workspace_digest() -> WorkspaceDigest {
    let root = resolve_workspace_root();
    compute_workspace_digest(&root)
}

#[tauri::command]
fn get_app_settings() -> AppSettings {
    load_settings_from_file(&settings_file_path())
}

#[tauri::command]
fn save_app_settings(settings: AppSettings) -> Result<AppSettings, String> {
    save_settings_to_file(&settings_file_path(), &settings)
}

#[tauri::command]
fn list_workspace_documents_index() -> Result<Vec<WorkspaceDocument>, String> {
    let root = resolve_workspace_root();
    index_documents_in_dir(&root)
}

#[tauri::command]
fn load_workspace_bookmarks() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_bookmarks_from_file(&bookmarks_path_for(&root))
}

#[tauri::command]
fn save_workspace_bookmarks(bookmarks: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_bookmarks_to_file(&bookmarks_path_for(&root), &bookmarks)
}

#[tauri::command]
fn load_workspace_maintenance_log() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_maintenance_log_from_file(&maintenance_log_path_for(&root))
}

#[tauri::command]
fn save_workspace_maintenance_log(entries: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_maintenance_log_to_file(&maintenance_log_path_for(&root), &entries)
}

#[tauri::command]
fn load_workspace_shopping_checklist() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_shopping_checklist_from_file(&shopping_checklist_path_for(&root))
}

#[tauri::command]
fn save_workspace_shopping_checklist(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_shopping_checklist_to_file(&shopping_checklist_path_for(&root), &items)
}

#[tauri::command]
fn load_workspace_inspection_checklists() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_inspection_checklists_from_file(&inspection_checklists_path_for(&root))
}

#[tauri::command]
fn save_workspace_inspection_checklists(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_inspection_checklists_to_file(&inspection_checklists_path_for(&root), &items)
}

#[tauri::command]
fn load_workspace_cost_book() -> CostBookData {
    let root = resolve_workspace_root();
    load_cost_book_from_file(&cost_book_path_for(&root))
}

#[tauri::command]
fn save_workspace_cost_book(cost_book: CostBookData) -> Result<CostBookData, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_cost_book_to_file(&cost_book_path_for(&root), &cost_book)
}

#[tauri::command]
fn backup_workspace_metadata() -> Result<BackupResult, String> {
    let root = resolve_workspace_root();
    backup_workspace_metadata_in_dir(&root)
}

#[tauri::command]
fn load_workspace_wbs_plan() -> Result<Option<Value>, String> {
    let root = resolve_workspace_root();
    load_wbs_plan_from_dir(&root)
}

#[tauri::command]
fn load_workspace_wbs_state() -> Value {
    let root = resolve_workspace_root();
    load_wbs_state_from_file(&wbs_state_path_for(&root))
}

#[tauri::command]
fn save_workspace_wbs_state(wbs_state: Value) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_wbs_state_to_file(&wbs_state_path_for(&root), &wbs_state)
}

#[tauri::command]
fn load_workspace_panels_csv() -> Result<Vec<BTreeMap<String, String>>, String> {
    let root = resolve_workspace_root();
    load_csv_table_from_file(&panels_csv_path_for(&root))
}

#[tauri::command]
fn load_workspace_panel_edits() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_panel_edits_from_file(&panel_edits_path_for(&root))
}

#[tauri::command]
fn save_workspace_panel_edits(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_panel_edits_to_file(&panel_edits_path_for(&root), &items)
}

#[tauri::command]
fn load_workspace_water_runs_csv() -> Result<Vec<BTreeMap<String, String>>, String> {
    let root = resolve_workspace_root();
    load_csv_table_from_file(&water_runs_csv_path_for(&root))
}

#[tauri::command]
fn load_workspace_water_state() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_water_state_from_file(&water_state_path_for(&root))
}

#[tauri::command]
fn save_workspace_water_state(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_water_state_to_file(&water_state_path_for(&root), &items)
}

#[tauri::command]
fn load_workspace_gap_state() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_gap_state_from_file(&gap_state_path_for(&root))
}

#[tauri::command]
fn save_workspace_gap_state(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_gap_state_to_file(&gap_state_path_for(&root), &items)
}

#[tauri::command]
fn load_workspace_field_notes() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_field_notes_from_file(&field_notes_path_for(&root))
}

#[tauri::command]
fn save_workspace_field_notes(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_field_notes_to_file(&field_notes_path_for(&root), &items)
}

#[tauri::command]
fn append_field_capture_note_md(note_md: String) -> Result<ExportFileResult, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    append_field_capture_note_in_dir(&root, &note_md)
}

#[tauri::command]
fn load_workspace_contractor_quotes() -> Result<Vec<Value>, String> {
    let root = resolve_workspace_root();
    load_contractor_quotes_from_file(&contractor_quotes_path_for(&root))
}

#[tauri::command]
fn save_workspace_contractor_quotes(items: Vec<Value>) -> Result<usize, String> {
    let root = resolve_workspace_root();
    if !root.exists() {
        return Err(format!("Workspace root not found: {}", root.display()));
    }
    save_contractor_quotes_to_file(&contractor_quotes_path_for(&root), &items)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_workspace_status,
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
            get_workspace_digest,
            get_app_settings,
            save_app_settings,
            list_workspace_documents_index,
            load_workspace_bookmarks,
            save_workspace_bookmarks,
            load_workspace_maintenance_log,
            save_workspace_maintenance_log,
            load_workspace_shopping_checklist,
            save_workspace_shopping_checklist,
            load_workspace_inspection_checklists,
            save_workspace_inspection_checklists,
            load_workspace_cost_book,
            save_workspace_cost_book,
            backup_workspace_metadata,
            load_workspace_wbs_plan,
            load_workspace_wbs_state,
            save_workspace_wbs_state,
            load_workspace_panels_csv,
            load_workspace_panel_edits,
            save_workspace_panel_edits,
            load_workspace_water_runs_csv,
            load_workspace_water_state,
            save_workspace_water_state,
            load_workspace_gap_state,
            save_workspace_gap_state,
            load_workspace_field_notes,
            save_workspace_field_notes,
            append_field_capture_note_md,
            load_workspace_contractor_quotes,
            save_workspace_contractor_quotes
        ])
        .run(tauri::generate_context!())
        .expect("error while running Property Twin Studio");
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn sanitize_blocks_traversal_and_as_built() {
        assert_eq!(sanitize_scenario_id("../evil/.."), Some("evil".to_string()));
        assert_eq!(sanitize_scenario_id("as-built"), None);
        assert_eq!(sanitize_scenario_id("///"), None);
        assert_eq!(sanitize_scenario_id("PRJ-2026-06"), Some("PRJ-2026-06".to_string()));
    }

    #[test]
    fn round_trip_sync_and_load_scenarios() {
        let tmp = std::env::temp_dir().join(format!("prp0011_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let scens = vec![
            json!({ "id": "PRJ-2026-06", "name": "Garage", "elements": [] }),
            json!({ "id": "SCEN-TEMP", "name": "Temp", "elements": [] }),
        ];
        let count = sync_scenarios_in_dir(&tmp, &scens).expect("sync should write 2 files");
        assert_eq!(count, 2);

        let loaded = load_scenarios_from_dir(&tmp).expect("load should succeed");
        assert_eq!(loaded.len(), 2);

        let reduced = vec![json!({ "id": "PRJ-2026-06", "name": "Garage Updated", "elements": [] })];
        let count2 = sync_scenarios_in_dir(&tmp, &reduced).expect("sync should prune removed json");
        assert_eq!(count2, 1);
        let loaded2 = load_scenarios_from_dir(&tmp).expect("load after prune should succeed");
        assert_eq!(loaded2.len(), 1);
        assert_eq!(loaded2[0]["name"], "Garage Updated");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn missing_dir_loads_empty_without_error() {
        let missing = std::env::temp_dir().join("prp0011_nonexistent_dir_xyz");
        let res = load_scenarios_from_dir(&missing).expect("missing dir should return empty vec");
        assert!(res.is_empty());
    }

    #[test]
    fn base64_encode_matches_rfc4648() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(b"foobar"), "Zm9vYmFy");
    }

    #[test]
    fn export_workspace_file_writes_and_sanitizes() {
        let tmp = std::env::temp_dir().join(format!("prp0011_export_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let res = export_file_in_dir(&tmp, "takeoff.csv", "a,b\n1,2\n", Some("BOM")).expect("csv export should succeed");
        assert_eq!(res.rel_path, "07 - 3D Model & Plans/Exports/BOM/takeoff.csv");
        assert_eq!(fs::read_to_string(&res.saved_path).unwrap(), "a,b\n1,2\n");

        assert!(export_file_in_dir(&tmp, "malware.exe", "bad", None).is_err());

        let evil = export_file_in_dir(&tmp, "../evil.csv", "safe", Some("../BOM")).expect("traversal in filename sanitized");
        assert_eq!(evil.rel_path, "07 - 3D Model & Plans/Exports/BOM/evil.csv");
        assert!(Path::new(&evil.saved_path).starts_with(exports_dir_for(&tmp)));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn resolve_safe_workspace_file_blocks_escape() {
        let tmp = std::env::temp_dir().join(format!("prp0011_safe_test_{}", std::process::id()));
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
    fn index_photos_discovers_and_categorizes_recursively() {
        let tmp = std::env::temp_dir().join(format!("prp0011_index_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);

        let inbox = tmp.join("00 - Overview & Master Index").join("Phone-Photos-Inbox");
        let house = tmp.join("03 - Structures & Buildings").join("STR-01 - House").join("Rooms");
        let hist = tmp.join("08 - Historical Archive (Duerksen Turkey Farm)");
        let exp = tmp.join("07 - 3D Model & Plans").join("Exports");
        fs::create_dir_all(&inbox).unwrap();
        fs::create_dir_all(&house).unwrap();
        fs::create_dir_all(&hist).unwrap();
        fs::create_dir_all(&exp).unwrap();

        fs::write(inbox.join("STR-02_barn.jpg"), b"a").unwrap();
        fs::write(house.join("Kitchen_01.png"), b"b").unwrap();
        fs::write(hist.join("1985_farm.webp"), b"c").unwrap();
        fs::write(exp.join("should_skip.png"), b"d").unwrap();

        let indexed = index_photos_in_dir(&tmp).expect("index should succeed");
        assert_eq!(indexed.len(), 3);

        let find = |name: &str| indexed.iter().find(|p| p.file_name == name).unwrap();
        assert_eq!(find("STR-02_barn.jpg").category, "Inbox");
        assert_eq!(find("STR-02_barn.jpg").struct_tag, "STR-02");
        assert_eq!(find("Kitchen_01.png").category, "House");
        assert_eq!(find("Kitchen_01.png").struct_tag, "STR-01");
        assert_eq!(find("1985_farm.webp").category, "Historical");
        assert!(indexed.iter().all(|p| p.file_name != "should_skip.png"));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn read_photo_returns_valid_data_url() {
        let tmp = std::env::temp_dir().join(format!("prp0011_read_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        fs::write(tmp.join("test.jpg"), b"foobar").unwrap();

        let url = read_photo_data_url_in_dir(&tmp, "test.jpg").expect("read photo should succeed");
        assert_eq!(url, "data:image/jpeg;base64,Zm9vYmFy");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn base64_round_trip_and_invalid_input() {
        for raw in [b"".as_slice(), b"f", b"fo", b"foo", b"foobar"] {
            let enc = encode_base64(raw);
            let dec = decode_base64(&enc).expect("valid base64 should decode");
            assert_eq!(dec.as_slice(), raw);
        }
        let all_bytes: Vec<u8> = (0u8..=255).collect();
        let enc_all = encode_base64(&all_bytes);
        assert_eq!(decode_base64(&enc_all).unwrap(), all_bytes);
        assert!(decode_base64("!!!").is_err());
    }

    #[test]
    fn export_binary_png_writes_and_rejects_bad_ext() {
        let tmp = std::env::temp_dir().join(format!("prp0011_png_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let png_bytes = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
        let res = export_binary_in_dir(&tmp, "snap_01.png", &png_bytes, Some("Snapshots"))
            .expect("png binary export should succeed");
        assert_eq!(res.rel_path, "07 - 3D Model & Plans/Exports/Snapshots/snap_01.png");
        assert_eq!(res.bytes, png_bytes.len());
        assert_eq!(fs::read(&res.saved_path).unwrap(), png_bytes);

        assert!(export_binary_in_dir(&tmp, "bad.exe", &png_bytes, None).is_err());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn photo_pins_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_pins_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let pins_path = photo_pins_path_for(&tmp);

        let empty = load_photo_pins_from_file(&pins_path).expect("missing pins file should return empty");
        assert!(empty.is_empty());

        let input = vec![
            json!({ "id": "PIN-01", "relPath": "a/b.jpg", "w": 240.0, "n": 640.0 }),
            json!({ "id": "", "relPath": "invalid.jpg" }),
            json!({ "id": "PIN-02", "relPath": "c/d.png", "w": 250.0, "n": 650.0 }),
        ];
        let written = save_photo_pins_to_file(&pins_path, &input).expect("save pins should succeed");
        assert_eq!(written, 2);

        let loaded = load_photo_pins_from_file(&pins_path).expect("reload pins should succeed");
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[0]["id"], "PIN-01");
        assert_eq!(loaded[1]["relPath"], "c/d.png");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn default_settings_are_valid() {
        let d = AppSettings::default();
        assert_eq!(d.theme, "dark");
        assert_eq!(d.contingency_pct, 15.0);
        assert!(d.auto_watch_drive);
        assert!(!d.workspace_path.trim().is_empty());
    }

    #[test]
    fn settings_round_trip_and_clamping() {
        let tmp = std::env::temp_dir().join(format!("prp0011_settings_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let cfg_path = tmp.join("settings.json");

        let dirty = AppSettings {
            workspace_path: "   ".to_string(),
            theme: "neon".to_string(),
            contingency_pct: 250.0,
            auto_watch_drive: false,
        };
        let saved = save_settings_to_file(&cfg_path, &dirty).expect("save settings should succeed");
        assert_eq!(saved.workspace_path, DEFAULT_WORKSPACE);
        assert_eq!(saved.theme, "dark");
        assert_eq!(saved.contingency_pct, 100.0);
        assert!(!saved.auto_watch_drive);

        let reloaded = load_settings_from_file(&cfg_path);
        assert_eq!(reloaded, saved);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn workspace_digest_tracks_photos_scenarios_and_pins() {
        let tmp = std::env::temp_dir().join(format!("prp0011_digest_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let d0 = compute_workspace_digest(&tmp);
        assert_eq!(d0.photo_count, 0);
        assert_eq!(d0.scenario_count, 0);
        assert_eq!(d0.scenario_sig, 0);
        assert_eq!(d0.pins_sig, 0);

        let inbox = photos_dir_for(&tmp);
        fs::create_dir_all(&inbox).unwrap();
        fs::write(inbox.join("shot_01.jpg"), b"abc").unwrap();
        let scens = vec![json!({ "id": "PRJ-2026-06", "name": "Garage", "elements": [] })];
        sync_scenarios_in_dir(&scenarios_dir_for(&tmp), &scens).unwrap();
        let pins = vec![json!({ "id": "PIN-1", "relPath": "shot_01.jpg" })];
        save_photo_pins_to_file(&photo_pins_path_for(&tmp), &pins).unwrap();

        let d1 = compute_workspace_digest(&tmp);
        assert_eq!(d1.photo_count, 1);
        assert_eq!(d1.scenario_count, 1);
        assert_ne!(d1.scenario_sig, 0);
        assert_ne!(d1.pins_sig, 0);

        let scens2 = vec![json!({ "id": "PRJ-2026-06", "name": "Garage Plus Extra", "elements": [1, 2, 3] })];
        sync_scenarios_in_dir(&scenarios_dir_for(&tmp), &scens2).unwrap();
        let d2 = compute_workspace_digest(&tmp);
        assert_ne!(d2.scenario_sig, d1.scenario_sig);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn index_documents_discovers_and_categorizes_recursively() {
        let tmp = std::env::temp_dir().join(format!("prp0011_docs_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);

        let man = tmp.join("05 - Equipment, Manuals & Appliances").join("Manuals");
        let war = tmp.join("05 - Equipment, Manuals & Appliances").join("Warranties");
        let rec = tmp.join("06 - Projects, Receipts & Maintenance").join("Receipts");
        let exp = tmp.join("07 - 3D Model & Plans").join("Exports").join("Sheets");
        let scen = tmp.join("07 - 3D Model & Plans").join("Scenarios");
        fs::create_dir_all(&man).unwrap();
        fs::create_dir_all(&war).unwrap();
        fs::create_dir_all(&rec).unwrap();
        fs::create_dir_all(&exp).unwrap();
        fs::create_dir_all(&scen).unwrap();

        fs::write(man.join("furnace.pdf"), b"pdf").unwrap();
        fs::write(war.join("roof.pdf"), b"pdf").unwrap();
        fs::write(rec.join("menards.csv"), b"a,b").unwrap();
        fs::write(exp.join("plan.html"), b"<html></html>").unwrap();
        fs::write(scen.join("PRJ-1.json"), b"{}").unwrap();
        fs::write(man.join("cover.jpg"), b"img").unwrap();

        let docs = index_documents_in_dir(&tmp).expect("doc index should succeed");
        assert_eq!(docs.len(), 4);
        let find = |name: &str| docs.iter().find(|d| d.file_name == name).unwrap();
        assert_eq!(find("furnace.pdf").category, "Manuals");
        assert_eq!(find("furnace.pdf").ext, "PDF");
        assert_eq!(find("roof.pdf").category, "Warranties");
        assert_eq!(find("menards.csv").category, "Receipts");
        assert_eq!(find("plan.html").category, "Exports");
        assert_eq!(find("plan.html").ext, "HTML");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn bookmarks_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_bm_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = bookmarks_path_for(&tmp);
        assert!(load_bookmarks_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "BM-1", "label": "South Porch" }),
            json!({ "id": "", "label": "Bad" }),
            json!({ "id": "BM-2", "label": "Crawlspace Sump" }),
        ];
        assert_eq!(save_bookmarks_to_file(&path, &items).unwrap(), 2);
        let loaded = load_bookmarks_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[0]["label"], "South Porch");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn maintenance_log_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_maint_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = maintenance_log_path_for(&tmp);
        assert!(load_maintenance_log_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "ML-1", "code": "PNL-STR01-MAIN", "date": "2026-12-15", "notes": "Inspected breakers" }),
            json!({ "id": "ML-BAD", "code": "", "date": "2026-12-15" }),
            json!({ "id": "ML-2", "code": "HVAC-01", "date": "2026-12-10", "notes": "Changed MERV-11 filter" }),
        ];
        assert_eq!(save_maintenance_log_to_file(&path, &items).unwrap(), 2);
        let loaded = load_maintenance_log_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[1]["code"], "HVAC-01");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn shopping_checklist_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_shop_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = shopping_checklist_path_for(&tmp);
        assert!(load_shopping_checklist_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "SH-1", "skuKey": "studs-2x4x8", "checked": true }),
            json!({ "id": "SH-BAD", "skuKey": "" }),
            json!({ "id": "SH-2", "skuKey": "wire-12-2-250", "checked": false }),
        ];
        assert_eq!(save_shopping_checklist_to_file(&path, &items).unwrap(), 2);
        let loaded = load_shopping_checklist_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[0]["skuKey"], "studs-2x4x8");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn sanitize_app_settings_handles_nan_and_negative_contingency() {
        let nan_cfg = sanitize_app_settings(AppSettings {
            workspace_path: "D:\\Custom\\PRP".to_string(),
            theme: "LIGHT".to_string(),
            contingency_pct: f64::NAN,
            auto_watch_drive: true,
        });
        assert_eq!(nan_cfg.theme, "light");
        assert_eq!(nan_cfg.contingency_pct, 15.0);

        let neg_cfg = sanitize_app_settings(AppSettings {
            workspace_path: "D:\\Custom\\PRP".to_string(),
            theme: "dark".to_string(),
            contingency_pct: -5.0,
            auto_watch_drive: false,
        });
        assert_eq!(neg_cfg.contingency_pct, 0.0);
    }

    #[test]
    fn export_file_in_dir_allows_orders_and_sheets_subfolders() {
        let tmp = std::env::temp_dir().join(format!("prp0011_subexp_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let ord = export_file_in_dir(&tmp, "order.csv", "Aisle,Item\n", Some("Orders")).unwrap();
        assert_eq!(ord.rel_path, "07 - 3D Model & Plans/Exports/Orders/order.csv");

        let sh = export_file_in_dir(&tmp, "sheet.html", "<html></html>", Some("Sheets")).unwrap();
        assert_eq!(sh.rel_path, "07 - 3D Model & Plans/Exports/Sheets/sheet.html");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn inspection_checklists_round_trip() {
        let tmp = std::env::temp_dir().join(format!("prp0011_chk_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = inspection_checklists_path_for(&tmp);
        assert!(load_inspection_checklists_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "PRJ-2026-06::elec_rough", "scenarioId": "PRJ-2026-06", "stepKey": "elec_rough", "done": true, "checkedAt": "2026-12-16" }),
            json!({ "id": "BAD", "scenarioId": "", "stepKey": "elec_rough" }),
            json!({ "id": "PRJ-2026-06::final_trim", "scenarioId": "PRJ-2026-06", "stepKey": "final_trim", "done": false }),
        ];
        assert_eq!(save_inspection_checklists_to_file(&path, &items).unwrap(), 2);
        let loaded = load_inspection_checklists_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[0]["stepKey"], "elec_rough");
        assert_eq!(loaded[1]["done"], false);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn cost_book_round_trip_and_sanitization() {
        let tmp = std::env::temp_dir().join(format!("prp0011_cb_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = cost_book_path_for(&tmp);
        assert_eq!(load_cost_book_from_file(&path), CostBookData::default());

        let mut raw_overrides = BTreeMap::new();
        raw_overrides.insert("stud_wall::2x4 @ 16\" O.C.".to_string(), 19.25);
        raw_overrides.insert("   ".to_string(), 50.0);
        raw_overrides.insert("bad::neg".to_string(), -10.0);
        raw_overrides.insert("bad::nan".to_string(), f64::NAN);

        let dirty = CostBookData {
            diy_hourly_rate: 999.0,
            overrides: raw_overrides,
        };
        let saved = save_cost_book_to_file(&path, &dirty).expect("cost book save should succeed");
        assert_eq!(saved.diy_hourly_rate, 500.0);
        assert_eq!(saved.overrides.len(), 1);
        assert_eq!(saved.overrides.get("stud_wall::2x4 @ 16\" O.C."), Some(&19.25));

        let reloaded = load_cost_book_from_file(&path);
        assert_eq!(reloaded, saved);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_workspace_metadata_copies_all_data_and_skips_missing() {
        let tmp = std::env::temp_dir().join(format!("prp0011_bk_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let scens = vec![
            json!({ "id": "PRJ-1", "name": "One", "elements": [] }),
            json!({ "id": "PRJ-2", "name": "Two", "elements": [] }),
        ];
        sync_scenarios_in_dir(&scenarios_dir_for(&tmp), &scens).unwrap();
        save_bookmarks_to_file(&bookmarks_path_for(&tmp), &[json!({ "id": "BM-1", "label": "View" })]).unwrap();
        save_cost_book_to_file(&cost_book_path_for(&tmp), &CostBookData::default()).unwrap();

        let res = backup_workspace_metadata_in_dir(&tmp).expect("backup should succeed");
        assert_eq!(res.file_count, 4);
        assert!(res.total_bytes > 0);
        assert!(res.rel_path.starts_with("07 - 3D Model & Plans/Backups/backup_"));
        let bk = Path::new(&res.backup_dir);
        assert!(bk.join("Scenarios").join("PRJ-1.json").is_file());
        assert!(bk.join("Scenarios").join("PRJ-2.json").is_file());
        assert!(bk.join("Bookmarks.json").is_file());
        assert!(bk.join("CostBook.json").is_file());
        assert!(!bk.join("PhotoPins.json").exists());

        let missing_root = tmp.join("nonexistent_root");
        assert!(backup_workspace_metadata_in_dir(&missing_root).is_err());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn walk_workspace_skips_backups_folder() {
        let tmp = std::env::temp_dir().join(format!("prp0011_skipbk_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);

        let bk_dir = backups_dir_for(&tmp).join("backup_123");
        let real_dir = tmp.join("05 - Equipment, Manuals & Appliances");
        fs::create_dir_all(&bk_dir).unwrap();
        fs::create_dir_all(&real_dir).unwrap();

        fs::write(bk_dir.join("old_shot.jpg"), b"x").unwrap();
        fs::write(bk_dir.join("old_doc.pdf"), b"y").unwrap();
        fs::write(real_dir.join("real_shot.jpg"), b"x").unwrap();
        fs::write(real_dir.join("real_doc.pdf"), b"y").unwrap();

        let photos = index_photos_in_dir(&tmp).unwrap();
        assert_eq!(photos.len(), 1);
        assert_eq!(photos[0].file_name, "real_shot.jpg");

        let docs = index_documents_in_dir(&tmp).unwrap();
        assert_eq!(docs.len(), 1);
        assert_eq!(docs[0].file_name, "real_doc.pdf");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn compute_workspace_digest_ignores_non_json_in_scenarios() {
        let tmp = std::env::temp_dir().join(format!("prp0011_dig_nonjson_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let sc_dir = scenarios_dir_for(&tmp);
        fs::create_dir_all(&sc_dir).unwrap();
        fs::write(sc_dir.join("README.txt"), b"ignore me").unwrap();

        let d0 = compute_workspace_digest(&tmp);
        assert_eq!(d0.scenario_count, 0);
        assert_eq!(d0.scenario_sig, 0);

        fs::write(sc_dir.join("PRJ-1.json"), b"{}").unwrap();
        let d1 = compute_workspace_digest(&tmp);
        assert_eq!(d1.scenario_count, 1);
        assert_ne!(d1.scenario_sig, 0);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn resolve_safe_workspace_file_rejects_dot_and_empty() {
        let tmp = std::env::temp_dir().join(format!("prp0011_dot_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        fs::write(tmp.join("ok.txt"), b"ok").unwrap();

        assert!(resolve_safe_workspace_file(&tmp, "").is_err());
        assert!(resolve_safe_workspace_file(&tmp, "   ").is_err());
        assert!(resolve_safe_workspace_file(&tmp, ".").is_err());
        assert!(resolve_safe_workspace_file(&tmp, "./ok.txt").is_err());
        assert!(resolve_safe_workspace_file(&tmp, "ok.txt").is_ok());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn wbs_plan_discovery_picks_latest_plan_file() {
        let tmp = std::env::temp_dir().join(format!("prp0011_wbs_pick_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let pdir = projects_root_dir_for(&tmp);
        fs::create_dir_all(&pdir).unwrap();

        fs::write(pdir.join("property-projects-plan.json"), r#"{"work_packages":[{"project_code":"WP-OLD"}]}"#).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        fs::write(pdir.join("property-projects-plan (1).json"), r#"{"work_packages":[{"project_code":"WP-NEW"}]}"#).unwrap();

        let loaded = load_wbs_plan_from_dir(&tmp).expect("load should succeed").expect("plan should exist");
        assert_eq!(loaded["work_packages"][0]["project_code"], "WP-NEW");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn wbs_plan_missing_returns_none() {
        let tmp = std::env::temp_dir().join(format!("prp0011_wbs_none_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        assert_eq!(load_wbs_plan_from_dir(&tmp).unwrap(), None);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn wbs_state_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_wbs_st_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = wbs_state_path_for(&tmp);
        assert_eq!(load_wbs_state_from_file(&path)["monthlyBudgetUsd"], 2500);

        let st = json!({
            "monthlyBudgetUsd": 3200,
            "workPackages": {
                "WP-01-01": { "status": "Done", "selectedOptId": "OPT-0101-A", "actualSpendUsd": 910 },
                "WP-04-02": { "status": "In Progress", "selectedOptId": "OPT-0402-B", "actualSpendUsd": 0 }
            }
        });
        assert_eq!(save_wbs_state_to_file(&path, &st).unwrap(), 2);
        let reloaded = load_wbs_state_from_file(&path);
        assert_eq!(reloaded["monthlyBudgetUsd"], 3200);
        assert_eq!(reloaded["workPackages"]["WP-01-01"]["status"], "Done");
        assert_eq!(reloaded["workPackages"]["WP-04-02"]["selectedOptId"], "OPT-0402-B");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_includes_wbs_portfolio_state() {
        let tmp = std::env::temp_dir().join(format!("prp0011_wbs_bk_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let st = json!({ "monthlyBudgetUsd": 2500, "workPackages": { "WP-01-01": { "status": "Done" } } });
        save_wbs_state_to_file(&wbs_state_path_for(&tmp), &st).unwrap();

        let res = backup_workspace_metadata_in_dir(&tmp).expect("backup should succeed");
        assert_eq!(res.file_count, 1);
        assert!(Path::new(&res.backup_dir).join("WbsPortfolioState.json").is_file());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn parse_csv_rows_handles_quotes_commas_and_crlf() {
        let raw = "\u{feff}run_id,notes,depth_ft_est\r\n\"BLD-01\",\"Shutoff, 40-50 PSI, \"\"main\"\" port\",5.0\r\nSP-01,Standard lateral,2.5\r\n";
        let rows = parse_csv_rows(raw);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].get("run_id").map(String::as_str), Some("BLD-01"));
        assert_eq!(rows[0].get("notes").map(String::as_str), Some("Shutoff, 40-50 PSI, \"main\" port"));
        assert_eq!(rows[1].get("depth_ft_est").map(String::as_str), Some("2.5"));
    }

    #[test]
    fn load_panels_and_water_csvs_from_workspace() {
        let tmp = std::env::temp_dir().join(format!("prp0011_util_csv_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let p_csv = panels_csv_path_for(&tmp);
        let w_csv = water_runs_csv_path_for(&tmp);
        fs::create_dir_all(p_csv.parent().unwrap()).unwrap();
        fs::create_dir_all(w_csv.parent().unwrap()).unwrap();

        fs::write(&p_csv, "panel_id,breaker_slot,circuit_amps,load_description\nPNL-STR01-MAIN,4,15,Hall lights\n").unwrap();
        fs::write(&w_csv, "run_id,network_color,depth_ft_est\nBLD-05,Blue,4.5\n").unwrap();

        let panels = load_csv_table_from_file(&p_csv).unwrap();
        assert_eq!(panels.len(), 1);
        assert_eq!(panels[0].get("panel_id").unwrap(), "PNL-STR01-MAIN");

        let water = load_csv_table_from_file(&w_csv).unwrap();
        assert_eq!(water.len(), 1);
        assert_eq!(water[0].get("run_id").unwrap(), "BLD-05");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn panel_edits_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_pedits_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = panel_edits_path_for(&tmp);
        assert!(load_panel_edits_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "PNL-STR01-MAIN::1", "panelId": "PNL-STR01-MAIN", "slot": "1", "amps": "15", "desc": "Basement Sump" }),
            json!({ "id": "BAD", "panelId": "" }),
        ];
        assert_eq!(save_panel_edits_to_file(&path, &items).unwrap(), 1);
        let loaded = load_panel_edits_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0]["desc"], "Basement Sump");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn water_winterization_state_round_trip() {
        let tmp = std::env::temp_dir().join(format!("prp0011_water_st_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = water_state_path_for(&tmp);
        assert!(load_water_state_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "SP-01", "runId": "SP-01", "winterized": true, "date": "2026-11-29", "psi": "45" }),
            json!({ "id": "BAD", "runId": "" }),
        ];
        assert_eq!(save_water_state_to_file(&path, &items).unwrap(), 1);
        let loaded = load_water_state_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0]["winterized"], true);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_includes_utilities_json_files() {
        let tmp = std::env::temp_dir().join(format!("prp0011_util_bk_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        save_panel_edits_to_file(&panel_edits_path_for(&tmp), &[json!({ "id": "E1", "panelId": "PNL-1" })]).unwrap();
        save_water_state_to_file(&water_state_path_for(&tmp), &[json!({ "id": "SP-01", "runId": "SP-01" })]).unwrap();

        let res = backup_workspace_metadata_in_dir(&tmp).expect("backup should succeed");
        assert_eq!(res.file_count, 2);
        assert!(Path::new(&res.backup_dir).join("PanelCircuitEdits.json").is_file());
        assert!(Path::new(&res.backup_dir).join("WaterWinterization.json").is_file());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn gap_state_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_gap_st_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = gap_state_path_for(&tmp);
        assert!(load_gap_state_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "GAP-01::kitchen", "gapId": "GAP-01", "status": "verified", "note": "200A Square D measured" }),
            json!({ "id": "BAD", "gapId": "" }),
        ];
        assert_eq!(save_gap_state_to_file(&path, &items).unwrap(), 1);
        let loaded = load_gap_state_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0]["gapId"], "GAP-01");
        assert_eq!(loaded[0]["status"], "verified");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn field_notes_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_fnotes_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = field_notes_path_for(&tmp);
        assert!(load_field_notes_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "FN-1", "targetId": "str_01", "category": "Measurement", "text": "Ceiling height 7'-11\" in basement" }),
            json!({ "id": "BAD", "targetId": "str_01", "category": "" }),
        ];
        assert_eq!(save_field_notes_to_file(&path, &items).unwrap(), 1);
        let loaded = load_field_notes_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0]["category"], "Measurement");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn append_field_capture_note_appends_without_clobbering() {
        let tmp = std::env::temp_dir().join(format!("prp0011_flog_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        assert!(append_field_capture_note_in_dir(&tmp, "   ").is_err());

        let r1 = append_field_capture_note_in_dir(&tmp, "## Note 1\nMeasured breaker #4.").unwrap();
        assert_eq!(r1.rel_path, "00 - Overview & Master Index/Field_Capture_Log.md");
        let r2 = append_field_capture_note_in_dir(&tmp, "## Note 2\nVerified frost-free hydrant.").unwrap();
        assert!(r2.bytes > r1.bytes);

        let body = fs::read_to_string(&r2.saved_path).unwrap();
        assert!(body.starts_with("# 7214 S M-66 Hwy - Field Capture Notes Log"));
        assert!(body.contains("## Note 1\nMeasured breaker #4."));
        assert!(body.contains("## Note 2\nVerified frost-free hydrant."));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_includes_field_docs_json_files() {
        let tmp = std::env::temp_dir().join(format!("prp0011_fdocs_bk_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        save_gap_state_to_file(&gap_state_path_for(&tmp), &[json!({ "id": "GAP-01", "gapId": "GAP-01" })]).unwrap();
        save_field_notes_to_file(&field_notes_path_for(&tmp), &[json!({ "id": "FN-1", "targetId": "str_01", "category": "Photo" })]).unwrap();

        let res = backup_workspace_metadata_in_dir(&tmp).expect("backup should succeed");
        assert_eq!(res.file_count, 2);
        assert!(Path::new(&res.backup_dir).join("DataGapsState.json").is_file());
        assert!(Path::new(&res.backup_dir).join("FieldCaptureNotes.json").is_file());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn export_file_in_dir_allows_dxf_and_svg_cad_exports() {
        let tmp = std::env::temp_dir().join(format!("prp0011_cad_exp_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let dxf = export_file_in_dir(&tmp, "garage_plan.dxf", "0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n", Some("CAD"))
            .expect("dxf export should succeed");
        assert_eq!(dxf.rel_path, "07 - 3D Model & Plans/Exports/CAD/garage_plan.dxf");
        let svg = export_file_in_dir(&tmp, "garage_plan.svg", "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>", Some("CAD"))
            .expect("svg export should succeed");
        assert_eq!(svg.rel_path, "07 - 3D Model & Plans/Exports/CAD/garage_plan.svg");

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn contractor_quotes_round_trip_save_and_load() {
        let tmp = std::env::temp_dir().join(format!("prp0011_quotes_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let path = contractor_quotes_path_for(&tmp);
        assert!(load_contractor_quotes_from_file(&path).unwrap().is_empty());

        let items = vec![
            json!({ "id": "QT-1", "wpCode": "WP-04-01", "vendor": "Antrim Electric LLC", "amountUsd": 4200, "status": "Shortlisted" }),
            json!({ "id": "BAD", "wpCode": "WP-04-01", "vendor": "" }),
        ];
        assert_eq!(save_contractor_quotes_to_file(&path, &items).unwrap(), 1);
        let loaded = load_contractor_quotes_from_file(&path).unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0]["vendor"], "Antrim Electric LLC");
        assert_eq!(loaded[0]["amountUsd"], 4200);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn backup_includes_contractor_quotes_json() {
        let tmp = std::env::temp_dir().join(format!("prp0011_qt_bk_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        save_contractor_quotes_to_file(
            &contractor_quotes_path_for(&tmp),
            &[json!({ "id": "QT-1", "wpCode": "WP-01-01", "vendor": "Northwood" })],
        )
        .unwrap();

        let res = backup_workspace_metadata_in_dir(&tmp).expect("backup should succeed");
        assert_eq!(res.file_count, 1);
        assert!(Path::new(&res.backup_dir).join("ContractorQuotes.json").is_file());

        let _ = fs::remove_dir_all(&tmp);
    }
}
