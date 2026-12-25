use std::collections::BTreeMap;

const LOCAL_FILE_HEADER_SIG: u32 = 0x0403_4b50;
const CENTRAL_DIR_HEADER_SIG: u32 = 0x0201_4b50;
const END_OF_CENTRAL_DIR_SIG: u32 = 0x0605_4b50;

pub fn crc32_ieee(data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            if (crc & 1) != 0 {
                crc = (crc >> 1) ^ 0xEDB8_8320;
            } else {
                crc >>= 1;
            }
        }
    }
    !crc
}

pub fn sanitize_zip_entry_name(raw: &str) -> Result<String, String> {
    let norm = raw.trim().replace('\\', "/");
    let trimmed = norm.trim_start_matches('/');
    if trimmed.is_empty() {
        return Err("Empty archive entry path".to_string());
    }
    if trimmed.contains(':') {
        return Err(format!("Forbidden drive prefix in archive entry: {raw}"));
    }
    for seg in trimmed.split('/') {
        if seg.is_empty() || seg == "." || seg == ".." {
            return Err(format!("Unsafe archive entry path: {raw}"));
        }
    }
    Ok(trimmed.to_string())
}

pub fn build_store_zip(entries: &[(&str, &[u8])]) -> Result<Vec<u8>, String> {
    if entries.len() > u16::MAX as usize {
        return Err("Archive exceeds 65,535 entry limit".to_string());
    }
    let mut out: Vec<u8> = Vec::new();
    let mut central: Vec<u8> = Vec::new();

    for &(raw_name, data) in entries {
        let name = sanitize_zip_entry_name(raw_name)?;
        let name_bytes = name.as_bytes();
        if data.len() > u32::MAX as usize {
            return Err(format!("Entry {name} exceeds 4 GB ZIP limit"));
        }
        let size = data.len() as u32;
        let crc = crc32_ieee(data);
        let local_offset = out.len() as u32;

        // Local file header (30 bytes + filename)
        out.extend_from_slice(&LOCAL_FILE_HEADER_SIG.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes()); // version needed: 2.0
        out.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 filename flag
        out.extend_from_slice(&0u16.to_le_bytes()); // compression: STORE (0)
        out.extend_from_slice(&0u16.to_le_bytes()); // mod time
        out.extend_from_slice(&0x5999u16.to_le_bytes()); // mod date (valid DOS date)
        out.extend_from_slice(&crc.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes()); // compressed size
        out.extend_from_slice(&size.to_le_bytes()); // uncompressed size
        out.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // extra len
        out.extend_from_slice(name_bytes);
        out.extend_from_slice(data);

        // Central directory file header (46 bytes + filename)
        central.extend_from_slice(&CENTRAL_DIR_HEADER_SIG.to_le_bytes());
        central.extend_from_slice(&20u16.to_le_bytes()); // version made by
        central.extend_from_slice(&20u16.to_le_bytes()); // version needed
        central.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 flag
        central.extend_from_slice(&0u16.to_le_bytes()); // method: STORE
        central.extend_from_slice(&0u16.to_le_bytes()); // mod time
        central.extend_from_slice(&0x5999u16.to_le_bytes()); // mod date
        central.extend_from_slice(&crc.to_le_bytes());
        central.extend_from_slice(&size.to_le_bytes());
        central.extend_from_slice(&size.to_le_bytes());
        central.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes()); // extra len
        central.extend_from_slice(&0u16.to_le_bytes()); // comment len
        central.extend_from_slice(&0u16.to_le_bytes()); // disk number
        central.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
        central.extend_from_slice(&0u32.to_le_bytes()); // external attrs
        central.extend_from_slice(&local_offset.to_le_bytes());
        central.extend_from_slice(name_bytes);
    }

    let cd_offset = out.len() as u32;
    let cd_size = central.len() as u32;
    let count = entries.len() as u16;
    out.extend_from_slice(&central);

    // End of central directory record (22 bytes)
    out.extend_from_slice(&END_OF_CENTRAL_DIR_SIG.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes()); // disk num
    out.extend_from_slice(&0u16.to_le_bytes()); // cd start disk
    out.extend_from_slice(&count.to_le_bytes());
    out.extend_from_slice(&count.to_le_bytes());
    out.extend_from_slice(&cd_size.to_le_bytes());
    out.extend_from_slice(&cd_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes()); // comment len

    Ok(out)
}

fn read_u16_le(buf: &[u8], off: usize) -> Result<u16, String> {
    if off + 2 > buf.len() {
        return Err("Truncated ZIP header (u16)".to_string());
    }
    Ok(u16::from_le_bytes([buf[off], buf[off + 1]]))
}

fn read_u32_le(buf: &[u8], off: usize) -> Result<u32, String> {
    if off + 4 > buf.len() {
        return Err("Truncated ZIP header (u32)".to_string());
    }
    Ok(u32::from_le_bytes([buf[off], buf[off + 1], buf[off + 2], buf[off + 3]]))
}

pub fn parse_store_zip(bytes: &[u8]) -> Result<BTreeMap<String, Vec<u8>>, String> {
    if bytes.len() < 22 {
        return Err("Invalid ZIP archive (too short)".to_string());
    }
    // Locate End of Central Directory (scan backward up to 65557 bytes)
    let min_eocd = bytes.len().saturating_sub(65557);
    let mut eocd_pos: Option<usize> = None;
    for pos in (min_eocd..=bytes.len() - 22).rev() {
        if read_u32_le(bytes, pos)? == END_OF_CENTRAL_DIR_SIG {
            eocd_pos = Some(pos);
            break;
        }
    }
    let eocd = eocd_pos.ok_or_else(|| "Invalid ZIP archive (missing EOCD signature)".to_string())?;
    let total_entries = read_u16_le(bytes, eocd + 10)? as usize;
    let cd_offset = read_u32_le(bytes, eocd + 16)? as usize;

    let mut cursor = cd_offset;
    let mut out = BTreeMap::new();
    for _ in 0..total_entries {
        if read_u32_le(bytes, cursor)? != CENTRAL_DIR_HEADER_SIG {
            return Err("Corrupt ZIP central directory header".to_string());
        }
        let method = read_u16_le(bytes, cursor + 10)?;
        let expected_crc = read_u32_le(bytes, cursor + 16)?;
        let comp_size = read_u32_le(bytes, cursor + 20)? as usize;
        let uncomp_size = read_u32_le(bytes, cursor + 24)? as usize;
        let name_len = read_u16_le(bytes, cursor + 28)? as usize;
        let extra_len = read_u16_le(bytes, cursor + 30)? as usize;
        let comment_len = read_u16_le(bytes, cursor + 32)? as usize;
        let local_off = read_u32_le(bytes, cursor + 42)? as usize;

        if cursor + 46 + name_len + extra_len + comment_len > bytes.len() {
            return Err("Truncated ZIP central directory entry".to_string());
        }
        let raw_name = std::str::from_utf8(&bytes[cursor + 46..cursor + 46 + name_len])
            .map_err(|_| "Invalid UTF-8 filename in ZIP archive".to_string())?;
        cursor += 46 + name_len + extra_len + comment_len;

        if raw_name.ends_with('/') {
            continue;
        }
        let safe_name = sanitize_zip_entry_name(raw_name)?;
        if method != 0 {
            return Err(format!(
                "Unsupported ZIP compression method ({method}) on {safe_name}; ParcelCraft archives use uncompressed STORE (0) for 50-year archival portability."
            ));
        }
        if comp_size != uncomp_size {
            return Err(format!("Mismatched STORE sizes in ZIP entry {safe_name}"));
        }
        if read_u32_le(bytes, local_off)? != LOCAL_FILE_HEADER_SIG {
            return Err(format!("Corrupt local file header for {safe_name}"));
        }
        let lf_name_len = read_u16_le(bytes, local_off + 26)? as usize;
        let lf_extra_len = read_u16_le(bytes, local_off + 28)? as usize;
        let data_start = local_off + 30 + lf_name_len + lf_extra_len;
        let data_end = data_start.saturating_add(comp_size);
        if data_end > bytes.len() {
            return Err(format!("Truncated payload in ZIP entry {safe_name}"));
        }
        let slice = &bytes[data_start..data_end];
        let actual_crc = crc32_ieee(slice);
        if actual_crc != expected_crc {
            return Err(format!("CRC-32 integrity check failed on {safe_name}"));
        }
        out.insert(safe_name, slice.to_vec());
    }
    Ok(out)
}
