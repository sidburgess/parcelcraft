use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream, ToSocketAddrs};
use std::path::{Path, PathBuf};
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HardwareProfile {
    pub ram_gb: u64,
    pub cpu_threads: usize,
    pub recommended_tier: String,
    pub recommended_model_id: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LocalEngineProbe {
    pub id: String,
    pub label: String,
    pub base_url: String,
    pub running: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LocalModelCatalogEntry {
    pub id: String,
    pub name: String,
    pub tier: String,
    pub filename: String,
    pub size_gb: f64,
    pub min_ram_gb: u64,
    pub supports_vision: bool,
    pub download_url: String,
    pub installed: bool,
    pub installed_bytes: u64,
    pub valid_gguf: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LocalAiStatusReport {
    pub hardware: HardwareProfile,
    pub engines: Vec<LocalEngineProbe>,
    pub models_dir: String,
    pub models: Vec<LocalModelCatalogEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalChatRequest {
    pub endpoint_url: String,
    pub model: String,
    pub system_prompt: String,
    pub user_prompt: String,
    #[serde(default)]
    pub image_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LocalChatResponse {
    pub reply: String,
    pub model: String,
    pub endpoint_url: String,
}

#[cfg(windows)]
fn detect_total_ram_gb() -> u64 {
    #[repr(C)]
    struct MemoryStatusEx {
        dw_length: u32,
        dw_memory_load: u32,
        ull_total_phys: u64,
        ull_avail_phys: u64,
        ull_total_page_file: u64,
        ull_avail_page_file: u64,
        ull_total_virtual: u64,
        ull_avail_virtual: u64,
        ull_avail_extended_virtual: u64,
    }
    extern "system" {
        fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    }
    let mut ms = MemoryStatusEx {
        dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
        dw_memory_load: 0,
        ull_total_phys: 0,
        ull_avail_phys: 0,
        ull_total_page_file: 0,
        ull_avail_page_file: 0,
        ull_total_virtual: 0,
        ull_avail_virtual: 0,
        ull_avail_extended_virtual: 0,
    };
    let ok = unsafe { GlobalMemoryStatusEx(&mut ms) };
    if ok != 0 && ms.ull_total_phys > 0 {
        (ms.ull_total_phys as f64 / (1024.0 * 1024.0 * 1024.0)).round() as u64
    } else {
        16
    }
}

#[cfg(not(windows))]
fn detect_total_ram_gb() -> u64 {
    16
}

pub fn recommend_tier_for_ram(ram_gb: u64) -> (&'static str, &'static str) {
    if ram_gb >= 24 {
        ("pro-vision", "gemma3-12b-vision-q4")
    } else if ram_gb >= 12 {
        ("balanced", "qwen3-8b-q4")
    } else {
        ("lite", "qwen3-4b-q4")
    }
}

pub fn detect_hardware_profile() -> HardwareProfile {
    let ram_gb = detect_total_ram_gb();
    let cpu_threads = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(4);
    let (tier, model_id) = recommend_tier_for_ram(ram_gb);
    let summary = format!("{ram_gb} GB RAM · {cpu_threads} CPU threads · Recommended tier: {tier}");
    HardwareProfile {
        ram_gb,
        cpu_threads,
        recommended_tier: tier.to_string(),
        recommended_model_id: model_id.to_string(),
        summary,
    }
}

pub fn is_loopback_endpoint(url: &str) -> bool {
    let s = url.trim().to_ascii_lowercase();
    if s.contains('@') || s.contains('\\') || s.contains("..") {
        return false;
    }
    let rest = if let Some(r) = s.strip_prefix("http://127.0.0.1:") {
        r
    } else if let Some(r) = s.strip_prefix("http://localhost:") {
        r
    } else {
        return false;
    };
    let port_part = rest.split('/').next().unwrap_or("");
    matches!(port_part.parse::<u16>(), Ok(p) if p > 0)
}

fn check_port_open(host_port: &str) -> bool {
    let addrs: Vec<SocketAddr> = match host_port.to_socket_addrs() {
        Ok(iter) => iter.collect(),
        Err(_) => return false,
    };
    for addr in addrs {
        if TcpStream::connect_timeout(&addr, Duration::from_millis(120)).is_ok() {
            return true;
        }
    }
    false
}

pub fn probe_local_engines() -> Vec<LocalEngineProbe> {
    vec![
        LocalEngineProbe {
            id: "ollama".to_string(),
            label: "Ollama".to_string(),
            base_url: "http://127.0.0.1:11434".to_string(),
            running: check_port_open("127.0.0.1:11434"),
        },
        LocalEngineProbe {
            id: "lmstudio".to_string(),
            label: "LM Studio".to_string(),
            base_url: "http://127.0.0.1:1234".to_string(),
            running: check_port_open("127.0.0.1:1234"),
        },
        LocalEngineProbe {
            id: "llamaserver".to_string(),
            label: "llama-server".to_string(),
            base_url: "http://127.0.0.1:8080".to_string(),
            running: check_port_open("127.0.0.1:8080"),
        },
    ]
}

pub fn models_dir_default() -> PathBuf {
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        if !local.trim().is_empty() {
            return PathBuf::from(local).join("ParcelCraft").join("models");
        }
    }
    if let Ok(home) = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")) {
        if !home.trim().is_empty() {
            return PathBuf::from(home).join(".parcelcraft").join("models");
        }
    }
    PathBuf::from(".parcelcraft").join("models")
}

pub fn is_valid_gguf_file(path: &Path) -> bool {
    let mut f = match File::open(path) {
        Ok(f) => f,
        Err(_) => return false,
    };
    let mut magic = [0u8; 4];
    matches!(f.read_exact(&mut magic), Ok(()) if &magic == b"GGUF")
}

pub fn list_model_catalog_in_dir(models_dir: &Path) -> Vec<LocalModelCatalogEntry> {
    let defs = [
        (
            "qwen3-4b-q4",
            "Fast Laptop (Qwen3 4B Q4)",
            "lite",
            "qwen3-4b-instruct-q4_k_m.gguf",
            2.5,
            8u64,
            false,
            "https://huggingface.co/Qwen",
        ),
        (
            "qwen3-8b-q4",
            "Recommended (Qwen3 8B Q4)",
            "balanced",
            "qwen3-8b-instruct-q4_k_m.gguf",
            5.2,
            12u64,
            false,
            "https://huggingface.co/Qwen",
        ),
        (
            "gemma3-12b-vision-q4",
            "Pro + Vision (Gemma 3 12B Q4)",
            "pro-vision",
            "gemma-3-12b-it-q4_k_m.gguf",
            8.5,
            24u64,
            true,
            "https://huggingface.co/google",
        ),
    ];

    defs.iter()
        .map(|(id, name, tier, filename, size_gb, min_ram, vision, url)| {
            let p = models_dir.join(filename);
            let meta = fs::metadata(&p).ok();
            let installed = meta.as_ref().map(|m| m.is_file()).unwrap_or(false);
            let installed_bytes = meta.map(|m| m.len()).unwrap_or(0);
            let valid_gguf = installed && is_valid_gguf_file(&p);
            LocalModelCatalogEntry {
                id: (*id).to_string(),
                name: (*name).to_string(),
                tier: (*tier).to_string(),
                filename: (*filename).to_string(),
                size_gb: *size_gb,
                min_ram_gb: *min_ram,
                supports_vision: *vision,
                download_url: (*url).to_string(),
                installed,
                installed_bytes,
                valid_gguf,
            }
        })
        .collect()
}

pub fn delete_model_file_in_dir(models_dir: &Path, filename: &str) -> Result<(), String> {
    let clean = filename.trim();
    if clean.is_empty()
        || clean.contains('/')
        || clean.contains('\\')
        || clean.contains("..")
        || !clean.to_ascii_lowercase().ends_with(".gguf")
    {
        return Err("Invalid GGUF model filename.".to_string());
    }
    let target = models_dir.join(clean);
    if !target.is_file() {
        return Err(format!("Model file not found: {clean}"));
    }
    fs::remove_file(&target).map_err(|e| format!("Failed deleting model {clean}: {e}"))
}

fn decode_chunked_body(raw: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut idx = 0usize;
    while idx < raw.len() {
        let line_end = match raw[idx..].windows(2).position(|w| w == b"\r\n") {
            Some(p) => idx + p,
            None => break,
        };
        let size_str = std::str::from_utf8(&raw[idx..line_end]).unwrap_or("").trim();
        let size_hex = size_str.split(';').next().unwrap_or("").trim();
        let chunk_len = match usize::from_str_radix(size_hex, 16) {
            Ok(n) => n,
            Err(_) => break,
        };
        idx = line_end + 2;
        if chunk_len == 0 || idx + chunk_len > raw.len() {
            break;
        }
        out.extend_from_slice(&raw[idx..idx + chunk_len]);
        idx += chunk_len + 2;
    }
    out
}

pub fn post_loopback_openai_chat(req: &LocalChatRequest) -> Result<LocalChatResponse, String> {
    let base = req.endpoint_url.trim().trim_end_matches('/');
    if !is_loopback_endpoint(base) {
        return Err("Local AI endpoint must use loopback http://127.0.0.1:<port> or http://localhost:<port>.".to_string());
    }
    let without_scheme = base
        .strip_prefix("http://")
        .ok_or_else(|| "Unsupported scheme; expected http://".to_string())?;
    let host_port = without_scheme
        .split('/')
        .next()
        .ok_or_else(|| "Missing host:port".to_string())?;
    let addr = host_port
        .to_socket_addrs()
        .map_err(|e| format!("Invalid loopback address {host_port}: {e}"))?
        .next()
        .ok_or_else(|| format!("No socket address resolved for {host_port}"))?;

    let user_content: Value = if let Some(img) = req.image_data_url.as_ref().filter(|s| s.starts_with("data:image/")) {
        json!([
            { "type": "text", "text": req.user_prompt },
            { "type": "image_url", "image_url": { "url": img } }
        ])
    } else {
        Value::String(req.user_prompt.clone())
    };

    let body = json!({
        "model": if req.model.trim().is_empty() { "qwen3:8b" } else { req.model.trim() },
        "temperature": 0.2,
        "stream": false,
        "messages": [
            { "role": "system", "content": req.system_prompt },
            { "role": "user", "content": user_content }
        ]
    });
    let payload = serde_json::to_vec(&body).map_err(|e| format!("Serialize chat body failed: {e}"))?;

    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(5))
        .map_err(|e| format!("Could not reach local AI engine at {base}: {e}"))?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(45)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(10)));

    let http_req = format!(
        "POST /v1/chat/completions HTTP/1.1\r\nHost: {host_port}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        payload.len()
    );
    stream
        .write_all(http_req.as_bytes())
        .and_then(|_| stream.write_all(&payload))
        .map_err(|e| format!("Failed sending request to local AI engine: {e}"))?;

    let mut resp_bytes = Vec::new();
    stream
        .read_to_end(&mut resp_bytes)
        .map_err(|e| format!("Failed reading response from local AI engine: {e}"))?;

    let split = resp_bytes
        .windows(4)
        .position(|w| w == b"\r\n\r\n")
        .ok_or_else(|| "Malformed HTTP response from local AI engine.".to_string())?;
    let header_str = String::from_utf8_lossy(&resp_bytes[..split]).to_ascii_lowercase();
    let raw_body = &resp_bytes[split + 4..];
    let body_bytes = if header_str.contains("transfer-encoding: chunked") {
        decode_chunked_body(raw_body)
    } else {
        raw_body.to_vec()
    };

    let status_line = header_str.lines().next().unwrap_or("");
    if !status_line.contains(" 200") && !status_line.contains(" 201") {
        let preview = String::from_utf8_lossy(&body_bytes);
        return Err(format!("Local AI returned error ({status_line}): {preview}"));
    }

    let parsed: Value = serde_json::from_slice(&body_bytes)
        .map_err(|e| format!("Invalid JSON from local AI engine: {e}"))?;
    let reply = parsed["choices"][0]["message"]["content"]
        .as_str()
        .ok_or_else(|| "Local AI response missing choices[0].message.content".to_string())?
        .trim()
        .to_string();

    Ok(LocalChatResponse {
        reply,
        model: req.model.clone(),
        endpoint_url: base.to_string(),
    })
}

pub fn get_local_ai_status_in_dir(models_dir: &Path) -> LocalAiStatusReport {
    LocalAiStatusReport {
        hardware: detect_hardware_profile(),
        engines: probe_local_engines(),
        models_dir: models_dir.to_string_lossy().into_owned(),
        models: list_model_catalog_in_dir(models_dir),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpListener;
    use std::thread;

    #[test]
    fn hardware_tier_recommendation_thresholds() {
        assert_eq!(recommend_tier_for_ram(8), ("lite", "qwen3-4b-q4"));
        assert_eq!(recommend_tier_for_ram(16), ("balanced", "qwen3-8b-q4"));
        assert_eq!(recommend_tier_for_ram(32), ("pro-vision", "gemma3-12b-vision-q4"));
        let hw = detect_hardware_profile();
        assert!(hw.ram_gb > 0 && hw.cpu_threads > 0);
    }

    #[test]
    fn loopback_url_guard_blocks_remote_hosts() {
        assert!(is_loopback_endpoint("http://127.0.0.1:11434"));
        assert!(is_loopback_endpoint("http://localhost:1234"));
        assert!(!is_loopback_endpoint("https://api.openai.com/v1"));
        assert!(!is_loopback_endpoint("http://192.168.1.50:11434"));
        assert!(!is_loopback_endpoint("http://user@127.0.0.1:11434"));
        assert!(!is_loopback_endpoint("file:///C:/secret"));
    }

    #[test]
    fn model_catalog_listing_and_gguf_path_guard() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_ai_cat_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let fake_model = tmp.join("qwen3-4b-instruct-q4_k_m.gguf");
        fs::write(&fake_model, b"GGUFtestweights").unwrap();

        let cat = list_model_catalog_in_dir(&tmp);
        assert_eq!(cat.len(), 3);
        let lite = cat.iter().find(|m| m.id == "qwen3-4b-q4").unwrap();
        assert!(lite.installed && lite.valid_gguf);
        assert!(delete_model_file_in_dir(&tmp, "../evil.gguf").is_err());
        assert!(delete_model_file_in_dir(&tmp, "notes.txt").is_err());
        delete_model_file_in_dir(&tmp, "qwen3-4b-instruct-q4_k_m.gguf").unwrap();
        assert!(!fake_model.exists());

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn gguf_magic_header_validator_checks_signature() {
        let tmp = std::env::temp_dir().join(format!("parcelcraft_ai_magic_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        let good = tmp.join("good.gguf");
        let bad = tmp.join("bad.gguf");
        fs::write(&good, b"GGUF\x03\x00\x00\x00").unwrap();
        fs::write(&bad, b"NOPE\x00\x00\x00\x00").unwrap();
        assert!(is_valid_gguf_file(&good));
        assert!(!is_valid_gguf_file(&bad));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn http_loopback_chat_request_round_trip_with_mock_server() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let srv = thread::spawn(move || {
            let (mut sock, _) = listener.accept().unwrap();
            let _ = sock.set_read_timeout(Some(Duration::from_millis(200)));
            let mut req_buf = [0u8; 4096];
            let _ = sock.read(&mut req_buf);
            let body = r#"{"choices":[{"message":{"content":"All setbacks pass with 0 conflicts."}}]}"#;
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            sock.write_all(resp.as_bytes()).unwrap();
            let _ = sock.flush();
            let _ = sock.shutdown(std::net::Shutdown::Write);
            let _ = sock.read(&mut req_buf);
        });

        let res = post_loopback_openai_chat(&LocalChatRequest {
            endpoint_url: format!("http://127.0.0.1:{port}"),
            model: "qwen3:8b".to_string(),
            system_prompt: "You are ParcelCraft Assistant.".to_string(),
            user_prompt: "Check setbacks".to_string(),
            image_data_url: Some("data:image/jpeg;base64,AA==".to_string()),
        })
        .unwrap();
        assert_eq!(res.reply, "All setbacks pass with 0 conflicts.");
        srv.join().unwrap();
    }
}
