use serde::Serialize;
use serde_json::Value;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const DEFAULT_WORKSPACE: &str = r"c:\Users\sidbu\My Drive\03 - Property\PRP-0011 - 7214 S M-66 Hwy";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceStatus {
    pub workspace_path: String,
    pub exists: bool,
    pub scenarios_dir: String,
    pub photos_dir: String,
    pub photo_count: usize,
    pub scenario_file_count: usize,
}

fn resolve_workspace_root() -> PathBuf {
    if let Ok(custom) = std::env::var("PRP0011_WORKSPACE") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    PathBuf::from(DEFAULT_WORKSPACE)
}

fn scenarios_dir_for(root: &Path) -> PathBuf {
    root.join("07 - 3D Model & Plans").join("Scenarios")
}

fn photos_dir_for(root: &Path) -> PathBuf {
    root.join("00 - Overview & Master Index").join("Phone-Photos-Inbox")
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

#[tauri::command]
fn get_workspace_status() -> WorkspaceStatus {
    let root = resolve_workspace_root();
    let scen_dir = scenarios_dir_for(&root);
    let ph_dir = photos_dir_for(&root);
    WorkspaceStatus {
        workspace_path: root.to_string_lossy().into_owned(),
        exists: root.exists(),
        scenarios_dir: scen_dir.to_string_lossy().into_owned(),
        photos_dir: ph_dir.to_string_lossy().into_owned(),
        photo_count: count_matching_files(&ph_dir, &["jpg", "jpeg", "png", "webp"]),
        scenario_file_count: count_matching_files(&scen_dir, &["json"]),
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_workspace_status,
            load_workspace_scenarios,
            sync_workspace_scenarios,
            list_workspace_photos,
            open_workspace_folder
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
}
