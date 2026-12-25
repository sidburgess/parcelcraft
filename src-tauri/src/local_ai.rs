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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PdfExtractReport {
    pub page_count: usize,
    pub pages: Vec<String>,
    pub full_text: String,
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
            "Balanced Desktop (Qwen3 8B Q4)",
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

fn build_huffman_table(lengths: &[u8]) -> (u8, std::collections::HashMap<u32, u16>) {
    let mut bl_count = [0u16; 16];
    let mut max_bits = 0u8;
    for &l in lengths {
        if l > 0 && (l as usize) < 16 {
            bl_count[l as usize] += 1;
            if l > max_bits {
                max_bits = l;
            }
        }
    }
    let mut map = std::collections::HashMap::new();
    if max_bits == 0 {
        return (1, map);
    }
    let mut next_code = [0u32; 16];
    let mut code = 0u32;
    for bits in 1..=15 {
        code = (code + bl_count[bits - 1] as u32) << 1;
        next_code[bits] = code;
    }
    for (sym, &l) in lengths.iter().enumerate() {
        if l > 0 && (l as usize) < 16 {
            let key = ((l as u32) << 16) | next_code[l as usize];
            map.insert(key, sym as u16);
            next_code[l as usize] += 1;
        }
    }
    (max_bits, map)
}

pub fn inflate_raw_deflate(data: &[u8]) -> Result<Vec<u8>, String> {
    const LEN_BASE: [usize; 29] = [
        3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115,
        131, 163, 195, 227, 258,
    ];
    const LEN_EXTRA: [u8; 29] = [
        0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
    ];
    const DIST_BASE: [usize; 30] = [
        1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
        2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
    ];
    const DIST_EXTRA: [u8; 30] = [
        0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12,
        13, 13,
    ];
    const CL_ORDER: [usize; 19] = [
        16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
    ];

    let mut bit_pos = 0usize;
    let mut out = Vec::new();

    let read_bits = |bit_pos: &mut usize, n: u8| -> Result<u32, String> {
        let mut val = 0u32;
        for i in 0..n {
            let b_idx = *bit_pos >> 3;
            if b_idx >= data.len() {
                return Err("EOF in deflate stream".to_string());
            }
            let bit = ((data[b_idx] >> (*bit_pos & 7)) & 1) as u32;
            val |= bit << i;
            *bit_pos += 1;
        }
        Ok(val)
    };

    let decode_sym = |bit_pos: &mut usize, max_bits: u8, map: &std::collections::HashMap<u32, u16>| -> Result<u16, String> {
        let mut code = 0u32;
        for len in 1..=max_bits {
            let b_idx = *bit_pos >> 3;
            if b_idx >= data.len() {
                return Err("EOF in Huffman stream".to_string());
            }
            let bit = ((data[b_idx] >> (*bit_pos & 7)) & 1) as u32;
            *bit_pos += 1;
            code = (code << 1) | bit;
            if let Some(&sym) = map.get(&(((len as u32) << 16) | code)) {
                return Ok(sym);
            }
        }
        Err("Invalid Huffman code".to_string())
    };

    let mut bfinal = 0u32;
    while bfinal == 0 {
        bfinal = read_bits(&mut bit_pos, 1)?;
        let btype = read_bits(&mut bit_pos, 2)?;
        if btype == 0 {
            bit_pos = (bit_pos + 7) & !7;
            let byte_idx = bit_pos >> 3;
            if byte_idx + 4 > data.len() {
                return Err("EOF in stored block header".to_string());
            }
            let len = (data[byte_idx] as usize) | ((data[byte_idx + 1] as usize) << 8);
            bit_pos += 32;
            let start = bit_pos >> 3;
            if start + len > data.len() {
                return Err("EOF in stored block payload".to_string());
            }
            out.extend_from_slice(&data[start..start + len]);
            bit_pos += len * 8;
        } else if btype == 1 || btype == 2 {
            let (lit_max, lit_map, dist_max, dist_map) = if btype == 1 {
                let mut lit_lens = vec![0u8; 288];
                for (i, slot) in lit_lens.iter_mut().enumerate() {
                    *slot = if i <= 143 { 8 } else if i <= 255 { 9 } else if i <= 279 { 7 } else { 8 };
                }
                let dist_lens = vec![5u8; 32];
                let (lm, lmap) = build_huffman_table(&lit_lens);
                let (dm, dmap) = build_huffman_table(&dist_lens);
                (lm, lmap, dm, dmap)
            } else {
                let hlit = read_bits(&mut bit_pos, 5)? as usize + 257;
                let hdist = read_bits(&mut bit_pos, 5)? as usize + 1;
                let hclen = read_bits(&mut bit_pos, 4)? as usize + 4;
                let mut cl_lens = [0u8; 19];
                for i in 0..hclen {
                    cl_lens[CL_ORDER[i]] = read_bits(&mut bit_pos, 3)? as u8;
                }
                let (cl_max, cl_map) = build_huffman_table(&cl_lens);
                let total = hlit + hdist;
                let mut all_lens = Vec::with_capacity(total);
                while all_lens.len() < total {
                    let sym = decode_sym(&mut bit_pos, cl_max, &cl_map)?;
                    if sym <= 15 {
                        all_lens.push(sym as u8);
                    } else if sym == 16 {
                        let rep = read_bits(&mut bit_pos, 2)? as usize + 3;
                        let prev = *all_lens.last().unwrap_or(&0);
                        all_lens.extend(std::iter::repeat(prev).take(rep));
                    } else if sym == 17 {
                        let rep = read_bits(&mut bit_pos, 3)? as usize + 3;
                        all_lens.extend(std::iter::repeat(0).take(rep));
                    } else if sym == 18 {
                        let rep = read_bits(&mut bit_pos, 7)? as usize + 11;
                        all_lens.extend(std::iter::repeat(0).take(rep));
                    }
                }
                all_lens.truncate(total);
                let (lm, lmap) = build_huffman_table(&all_lens[..hlit]);
                let (dm, dmap) = build_huffman_table(&all_lens[hlit..total]);
                (lm, lmap, dm, dmap)
            };

            loop {
                let sym = decode_sym(&mut bit_pos, lit_max, &lit_map)? as usize;
                if sym == 256 {
                    break;
                }
                if sym < 256 {
                    out.push(sym as u8);
                } else {
                    let l_idx = sym.checked_sub(257).ok_or_else(|| "Bad len sym".to_string())?;
                    if l_idx >= LEN_BASE.len() {
                        return Err("Length code out of range".to_string());
                    }
                    let extra_l = if LEN_EXTRA[l_idx] > 0 {
                        read_bits(&mut bit_pos, LEN_EXTRA[l_idx])? as usize
                    } else {
                        0
                    };
                    let length = LEN_BASE[l_idx] + extra_l;
                    let d_sym = decode_sym(&mut bit_pos, dist_max, &dist_map)? as usize;
                    if d_sym >= DIST_BASE.len() {
                        return Err("Dist code out of range".to_string());
                    }
                    let extra_d = if DIST_EXTRA[d_sym] > 0 {
                        read_bits(&mut bit_pos, DIST_EXTRA[d_sym])? as usize
                    } else {
                        0
                    };
                    let dist = DIST_BASE[d_sym] + extra_d;
                    if dist == 0 || dist > out.len() {
                        return Err("Invalid LZ77 distance".to_string());
                    }
                    for _ in 0..length {
                        let b = out[out.len() - dist];
                        out.push(b);
                    }
                }
            }
        } else {
            return Err("Invalid deflate block type".to_string());
        }
    }
    Ok(out)
}

fn decompress_flate_stream(raw: &[u8]) -> Result<Vec<u8>, String> {
    if raw.len() >= 6 && (raw[0] & 0x0f) == 8 && (((raw[0] as u16) << 8 | raw[1] as u16) % 31 == 0) {
        let fdict = if (raw[1] & 0x20) != 0 { 4 } else { 0 };
        if let Ok(v) = inflate_raw_deflate(&raw[2 + fdict..]) {
            return Ok(v);
        }
    }
    inflate_raw_deflate(raw)
}

fn win_ansi_byte_to_char(b: u8) -> char {
    match b {
        0xb0 | 0xba => '°',
        0x91 | 0x92 => '\'',
        0x93 | 0x94 => '"',
        0x96 | 0x97 => '-',
        0x09 | 0x0a | 0x0d => b as char,
        0x20..=0x7e | 0xa0..=0xff => b as char,
        _ => ' ',
    }
}

fn decode_pdf_literal(bytes: &[u8], start: usize) -> (String, usize) {
    let mut depth = 0i32;
    let mut i = start;
    let mut out = String::new();
    while i < bytes.len() {
        let b = bytes[i];
        if b == b'(' {
            if depth > 0 {
                out.push('(');
            }
            depth += 1;
            i += 1;
        } else if b == b')' {
            depth -= 1;
            i += 1;
            if depth <= 0 {
                break;
            }
            out.push(')');
        } else if b == b'\\' {
            i += 1;
            if i >= bytes.len() {
                break;
            }
            let esc = bytes[i];
            if (b'0'..=b'7').contains(&esc) {
                let mut val = (esc - b'0') as u8;
                if i + 1 < bytes.len() && (b'0'..=b'7').contains(&bytes[i + 1]) {
                    i += 1;
                    val = val.wrapping_mul(8).wrapping_add(bytes[i] - b'0');
                }
                if i + 1 < bytes.len() && (b'0'..=b'7').contains(&bytes[i + 1]) {
                    i += 1;
                    val = val.wrapping_mul(8).wrapping_add(bytes[i] - b'0');
                }
                out.push(win_ansi_byte_to_char(val));
                i += 1;
            } else {
                match esc {
                    b'n' => { out.push('\n'); i += 1; }
                    b'r' => { out.push('\r'); i += 1; }
                    b't' => { out.push('\t'); i += 1; }
                    b'\r' => {
                        i += 1;
                        if i < bytes.len() && bytes[i] == b'\n' { i += 1; }
                    }
                    b'\n' => { i += 1; }
                    other => { out.push(win_ansi_byte_to_char(other)); i += 1; }
                }
            }
        } else {
            out.push(win_ansi_byte_to_char(b));
            i += 1;
        }
    }
    (out, i)
}

fn extract_text_from_pdf_content(stream: &[u8]) -> String {
    let latin: String = stream.iter().map(|&b| b as char).collect();
    if latin.contains("begincmap") || latin.contains("%!PS-AdobeFont") {
        return String::new();
    }
    let mut lines: Vec<String> = Vec::new();
    let mut cur_line = String::new();
    let mut pending = String::new();
    let mut i = 0usize;
    while i < stream.len() {
        let b = stream[i];
        if b == b'%' {
            while i < stream.len() && stream[i] != b'\n' && stream[i] != b'\r' {
                i += 1;
            }
            continue;
        }
        if b == b'(' {
            let (txt, next) = decode_pdf_literal(stream, i);
            pending = txt;
            i = next;
            continue;
        }
        if b == b'[' {
            let mut arr = String::new();
            i += 1;
            while i < stream.len() && stream[i] != b']' {
                if stream[i] == b'(' {
                    let (txt, next) = decode_pdf_literal(stream, i);
                    arr.push_str(&txt);
                    i = next;
                } else if stream[i] == b'-' || stream[i].is_ascii_digit() || stream[i] == b'.' {
                    let s = i;
                    while i < stream.len() && (stream[i] == b'-' || stream[i].is_ascii_digit() || stream[i] == b'.') {
                        i += 1;
                    }
                    if let Ok(kern) = std::str::from_utf8(&stream[s..i]).unwrap_or("0").parse::<f64>() {
                        if kern <= -180.0 && !arr.is_empty() && !arr.ends_with(' ') {
                            arr.push(' ');
                        }
                    }
                } else {
                    i += 1;
                }
            }
            if i < stream.len() && stream[i] == b']' {
                i += 1;
            }
            pending = arr;
            continue;
        }
        if b.is_ascii_alphabetic() || b == b'*' || b == b'\'' || b == b'"' {
            let op_start = i;
            if b == b'\'' || b == b'"' {
                i += 1;
            } else {
                while i < stream.len() && (stream[i].is_ascii_alphanumeric() || stream[i] == b'*') {
                    i += 1;
                }
            }
            let op = std::str::from_utf8(&stream[op_start..i]).unwrap_or("");
            match op {
                "Tj" | "TJ" => {
                    cur_line.push_str(&pending);
                    pending.clear();
                }
                "'" | "\"" => {
                    if !cur_line.trim().is_empty() {
                        lines.push(cur_line.trim().to_string());
                    }
                    cur_line = std::mem::take(&mut pending);
                }
                "T*" | "TD" | "Td" => {
                    if !cur_line.trim().is_empty() {
                        lines.push(cur_line.trim().to_string());
                        cur_line.clear();
                    }
                }
                _ => {}
            }
            continue;
        }
        i += 1;
    }
    if !cur_line.trim().is_empty() {
        lines.push(cur_line.trim().to_string());
    }
    lines.join("\n").trim().to_string()
}

pub fn extract_pdf_text_from_bytes(bytes: &[u8]) -> Result<PdfExtractReport, String> {
    if bytes.len() < 16 {
        return Err("PDF file is too short.".to_string());
    }
    let header_window = &bytes[..bytes.len().min(1024)];
    if !header_window.windows(5).any(|w| w == b"%PDF-") {
        return Err("Invalid PDF header (expected %PDF-).".to_string());
    }
    let latin: String = bytes.iter().map(|&b| b as char).collect();

    let mut declared_pages = 0usize;
    let mut p_idx = 0usize;
    while let Some(rel) = latin[p_idx..].find("/Type") {
        let pos = p_idx + rel + 5;
        let rest = latin[pos..].trim_start();
        if let Some(after_page) = rest.strip_prefix("/Page") {
            let next_ch = after_page.chars().next().unwrap_or(' ');
            if !next_ch.is_ascii_alphabetic() {
                declared_pages += 1;
            }
        }
        p_idx = pos;
    }

    let mut pages = Vec::new();
    let mut cursor = 0usize;
    while let Some(rel_stream) = latin[cursor..].find("stream") {
        let stream_kw = cursor + rel_stream;
        if stream_kw > 0 {
            let prev = bytes[stream_kw - 1];
            if prev.is_ascii_alphanumeric() || prev == b'/' {
                cursor = stream_kw + 6;
                continue;
            }
        }
        let Some(dict_end) = latin[..stream_kw].rfind(">>") else {
            cursor = stream_kw + 6;
            continue;
        };
        if stream_kw - dict_end > 32 {
            cursor = stream_kw + 6;
            continue;
        }
        let search_back = dict_end.saturating_sub(4096);
        let dict_start = latin[search_back..=dict_end]
            .rfind("<<")
            .map(|o| search_back + o)
            .unwrap_or(search_back);
        let dict_str = &latin[dict_start..dict_end + 2];

        let mut data_start = stream_kw + 6;
        if data_start + 1 < bytes.len() && bytes[data_start] == b'\r' && bytes[data_start + 1] == b'\n' {
            data_start += 2;
        } else if data_start < bytes.len() && (bytes[data_start] == b'\n' || bytes[data_start] == b'\r') {
            data_start += 1;
        }
        let Some(rel_end) = latin[data_start..].find("endstream") else {
            break;
        };
        let end_kw = data_start + rel_end;
        let mut data_end = end_kw;
        if data_end > data_start && bytes[data_end - 1] == b'\n' {
            data_end -= 1;
            if data_end > data_start && bytes[data_end - 1] == b'\r' {
                data_end -= 1;
            }
        } else if data_end > data_start && bytes[data_end - 1] == b'\r' {
            data_end -= 1;
        }

        let raw_slice = &bytes[data_start..data_end];
        let lower_dict = dict_str.to_ascii_lowercase();
        let is_skip = lower_dict.contains("/subtype /image")
            || lower_dict.contains("/subtype/image")
            || lower_dict.contains("/subtype /xml")
            || lower_dict.contains("/subtype /metadata")
            || lower_dict.contains("/type /xref")
            || lower_dict.contains("/type /objstm")
            || lower_dict.contains("/fontfile")
            || lower_dict.contains("/length1");
        let is_flate = (lower_dict.contains("/flatedecode") || lower_dict.contains("/fl "))
            && !lower_dict.contains("/dctdecode");

        if !is_skip && !raw_slice.is_empty() {
            let decoded_opt = if is_flate {
                decompress_flate_stream(raw_slice).ok()
            } else {
                Some(raw_slice.to_vec())
            };
            if let Some(content) = decoded_opt {
                let txt = extract_text_from_pdf_content(&content);
                if !txt.is_empty() {
                    pages.push(txt);
                }
            }
        }
        cursor = end_kw + 9;
    }

    let full_text = pages.join("\n\n");
    let page_count = declared_pages.max(pages.len()).max(1);
    Ok(PdfExtractReport {
        page_count,
        pages,
        full_text,
    })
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

    #[test]
    fn multi_page_pdf_deed_text_extractor_supports_uncompressed_and_stored_deflate() {
        let p1 = b"BT /F1 11 Tf 72 720 Td (Warranty Deed - Page 1) Tj 0 -16 Td (Commencing at the SE corner of Section 14, T10N, R4W;) Tj ET";
        let p2_plain = b"BT /F1 11 Tf 72 700 Td [(thence N 89\\260 45' 12\" E, ) -220 (660.00 feet;)] TJ ET";
        // Wrap p2_plain in a valid zlib + RFC-1951 stored deflate block (CMF=0x78, FLG=0x01)
        let len = p2_plain.len() as u16;
        let nlen = !len;
        let mut flate_p2 = vec![0x78, 0x01, 0x01];
        flate_p2.extend_from_slice(&len.to_le_bytes());
        flate_p2.extend_from_slice(&nlen.to_le_bytes());
        flate_p2.extend_from_slice(p2_plain);

        let mut pdf = Vec::new();
        pdf.extend_from_slice(b"%PDF-1.4\n1 0 obj << /Type /Pages /Count 2 >> endobj\n");
        pdf.extend_from_slice(b"2 0 obj << /Type /Page /Parent 1 0 R /Contents 3 0 R >> endobj\n");
        pdf.extend_from_slice(format!("3 0 obj << /Length {} >>\nstream\n", p1.len()).as_bytes());
        pdf.extend_from_slice(p1);
        pdf.extend_from_slice(b"\nendstream\nendobj\n");
        pdf.extend_from_slice(b"4 0 obj << /Type /Page /Parent 1 0 R /Contents 5 0 R >> endobj\n");
        pdf.extend_from_slice(format!("5 0 obj << /Filter /FlateDecode /Length {} >>\nstream\n", flate_p2.len()).as_bytes());
        pdf.extend_from_slice(&flate_p2);
        pdf.extend_from_slice(b"\nendstream\nendobj\n%%EOF");

        let rep = extract_pdf_text_from_bytes(&pdf).unwrap();
        assert_eq!(rep.page_count, 2);
        assert_eq!(rep.pages.len(), 2);
        assert!(rep.full_text.contains("Section 14, T10N, R4W"));
        assert!(rep.full_text.contains("N 89° 45' 12\" E, 660.00 feet;"));
    }
}
