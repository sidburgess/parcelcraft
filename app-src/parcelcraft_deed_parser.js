// =========================================================================
// PARCELCRAFT v6.3.0 — LEGAL DESCRIPTION TO BASE PARCEL MAP GENERATOR
// Deterministic survey math for Metes & Bounds (bearings, distances, units,
// curves), PLSS aliquot-part subdivisions, Lot & Block detection, optional
// offline Local AI Vision deed photo transcription, interactive call editor,
// live 2D SVG preview with closure-error check, and 1-click 3D parcel apply.
// =========================================================================

(function () {
  "use strict";

  const _DEED_UNIT_TO_FT = {
    ft: 1.0,
    feet: 1.0,
    foot: 1.0,
    "'": 1.0,
    m: 3.280839895,
    meter: 3.280839895,
    meters: 3.280839895,
    yd: 3.0,
    yard: 3.0,
    yards: 3.0,
    rod: 16.5,
    rods: 16.5,
    pole: 16.5,
    poles: 16.5,
    perch: 16.5,
    chain: 66.0,
    chains: 66.0,
    ch: 66.0,
    link: 0.66,
    links: 0.66,
    lk: 0.66,
    mi: 5280.0,
    mile: 5280.0,
    miles: 5280.0
  };

  const _SAMPLE_METES_TEXT = [
    "Commencing at the Southeast corner of Section 14, T10N, R4W; thence N 00° 00' 00\" E, 330.00 feet to the Point of Beginning (POB);",
    "thence N 89° 45' 12\" E, 660.00 feet;",
    "thence S 00° 14' 48\" E, 330.00 feet;",
    "thence S 89° 45' 12\" W, 660.00 feet;",
    "thence N 00° 14' 48\" W, 330.00 feet to the Point of Beginning.",
    "Containing 5.00 acres, more or less."
  ].join("\n");

  const _SAMPLE_PLSS_TEXT = "The South 1/2 of the Northeast 1/4 of the Northwest 1/4 of Section 14, T10N, R4W, containing 20.00 acres, more or less.";

  let _deedState = {
    rawText: "",
    initializedFromProfile: false,
    parsed: null,
    manualCalls: null,
    scanStatus: "",
    scanImageName: "",
    scanImageDataUrl: ""
  };

  function _dpRoot() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function _dpEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  function _normalizeUnitKey(unit) {
    const u = String(unit || "ft").trim().toLowerCase().replace(/\.$/, "");
    if (_DEED_UNIT_TO_FT[u] !== undefined) return u;
    if (u.startsWith("ft") || u.startsWith("foot") || u.startsWith("feet")) return "ft";
    if (u.startsWith("chain") || u === "ch") return "chains";
    if (u.startsWith("rod") || u.startsWith("pole") || u.startsWith("perch")) return "rods";
    if (u.startsWith("link") || u === "lk") return "links";
    if (u.startsWith("meter") || u === "m") return "m";
    if (u.startsWith("yard") || u === "yd") return "yd";
    if (u.startsWith("mile") || u === "mi") return "mi";
    return "ft";
  }

  function _canonicalUnitSelectValue(unit) {
    const k = _normalizeUnitKey(unit);
    if (k === "ft" || k === "feet" || k === "foot" || k === "'") return "ft";
    if (k === "rod" || k === "rods" || k === "pole" || k === "poles" || k === "perch") return "rods";
    if (k === "chain" || k === "chains" || k === "ch") return "chains";
    if (k === "link" || k === "links" || k === "lk") return "links";
    if (k === "m" || k === "meter" || k === "meters") return "m";
    if (k === "yd" || k === "yard" || k === "yards") return "yd";
    if (k === "mi" || k === "mile" || k === "miles") return "mi";
    return "ft";
  }

  // ---------- Pure Offline Single/Multi-Page PDF Deed Extractor (RFC-1951 FlateDecode + BT/ET + Scanned JPEGs) ----------
  const _LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const _LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const _DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const _DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const _CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function _buildHuffmanTable(lengths) {
    const blCount = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let maxBits = 0;
    for (let i = 0; i < lengths.length; i++) {
      const l = lengths[i] | 0;
      if (l > 0) {
        blCount[l]++;
        if (l > maxBits) maxBits = l;
      }
    }
    if (maxBits === 0) return { maxBits: 1, map: new Map() };
    const nextCode = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let code = 0;
    for (let bits = 1; bits <= 15; bits++) {
      code = (code + blCount[bits - 1]) << 1;
      nextCode[bits] = code;
    }
    const map = new Map();
    for (let sym = 0; sym < lengths.length; sym++) {
      const l = lengths[sym] | 0;
      if (l > 0) {
        map.set((l << 16) | nextCode[l], sym);
        nextCode[l]++;
      }
    }
    return { maxBits, map };
  }

  function _inflateRawDeflate(data) {
    let bitPos = 0;
    const out = [];
    const readBits = (n) => {
      let val = 0;
      for (let i = 0; i < n; i++) {
        const bIdx = bitPos >> 3;
        if (bIdx >= data.length) throw new Error("EOF in deflate");
        val |= ((data[bIdx] >> (bitPos & 7)) & 1) << i;
        bitPos++;
      }
      return val;
    };
    const decodeSym = (tbl) => {
      let code = 0;
      for (let len = 1; len <= tbl.maxBits; len++) {
        const bIdx = bitPos >> 3;
        if (bIdx >= data.length) throw new Error("EOF in Huffman");
        const bit = (data[bIdx] >> (bitPos & 7)) & 1;
        bitPos++;
        code = (code << 1) | bit;
        const sym = tbl.map.get((len << 16) | code);
        if (sym !== undefined) return sym;
      }
      throw new Error("Invalid Huffman code");
    };

    let bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      const btype = readBits(2);
      if (btype === 0) {
        bitPos = (bitPos + 7) & ~7;
        const byteIdx = bitPos >> 3;
        if (byteIdx + 4 > data.length) throw new Error("EOF in stored block");
        const len = data[byteIdx] | (data[byteIdx + 1] << 8);
        bitPos += 32;
        const start = bitPos >> 3;
        if (start + len > data.length) throw new Error("EOF in stored payload");
        for (let i = 0; i < len; i++) out.push(data[start + i]);
        bitPos += len * 8;
      } else if (btype === 1 || btype === 2) {
        let litTbl, distTbl;
        if (btype === 1) {
          const litLens = [];
          for (let i = 0; i <= 287; i++) {
            litLens.push(i <= 143 ? 8 : (i <= 255 ? 9 : (i <= 279 ? 7 : 8)));
          }
          const distLens = [];
          for (let i = 0; i < 32; i++) distLens.push(5);
          litTbl = _buildHuffmanTable(litLens);
          distTbl = _buildHuffmanTable(distLens);
        } else {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          const clLens = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
          for (let i = 0; i < hclen; i++) clLens[_CL_ORDER[i]] = readBits(3);
          const clTbl = _buildHuffmanTable(clLens);
          const allLens = [];
          const total = hlit + hdist;
          while (allLens.length < total) {
            const sym = decodeSym(clTbl);
            if (sym <= 15) {
              allLens.push(sym);
            } else if (sym === 16) {
              const rep = readBits(2) + 3;
              const prev = allLens.length ? allLens[allLens.length - 1] : 0;
              for (let r = 0; r < rep; r++) allLens.push(prev);
            } else if (sym === 17) {
              const rep = readBits(3) + 3;
              for (let r = 0; r < rep; r++) allLens.push(0);
            } else if (sym === 18) {
              const rep = readBits(7) + 11;
              for (let r = 0; r < rep; r++) allLens.push(0);
            }
          }
          litTbl = _buildHuffmanTable(allLens.slice(0, hlit));
          distTbl = _buildHuffmanTable(allLens.slice(hlit, total));
        }

        while (true) {
          const sym = decodeSym(litTbl);
          if (sym === 256) break;
          if (sym < 256) {
            out.push(sym);
          } else {
            const lIdx = sym - 257;
            if (lIdx < 0 || lIdx >= _LEN_BASE.length) throw new Error("Invalid length code");
            const length = _LEN_BASE[lIdx] + (_LEN_EXTRA[lIdx] ? readBits(_LEN_EXTRA[lIdx]) : 0);
            const dSym = decodeSym(distTbl);
            if (dSym < 0 || dSym >= _DIST_BASE.length) throw new Error("Invalid dist code");
            const dist = _DIST_BASE[dSym] + (_DIST_EXTRA[dSym] ? readBits(_DIST_EXTRA[dSym]) : 0);
            if (dist > out.length) throw new Error("Back-reference before start");
            for (let k = 0; k < length; k++) {
              out.push(out[out.length - dist]);
            }
          }
        }
      } else {
        throw new Error("Invalid deflate block type");
      }
    }
    return typeof Uint8Array !== "undefined" ? new Uint8Array(out) : out;
  }

  function _decompressFlateStream(rawBytes) {
    if (!rawBytes || !rawBytes.length) return rawBytes;
    const len = rawBytes.length;
    if (len >= 6 && (rawBytes[0] & 0x0f) === 8 && (((rawBytes[0] << 8) | rawBytes[1]) % 31 === 0)) {
      const fdict = (rawBytes[1] & 0x20) ? 4 : 0;
      try {
        const sub = typeof rawBytes.subarray === "function" ? rawBytes.subarray(2 + fdict) : rawBytes.slice(2 + fdict);
        return _inflateRawDeflate(sub);
      } catch (_) {}
    }
    return _inflateRawDeflate(rawBytes);
  }

  function _winAnsiByteToChar(b) {
    const code = b & 0xff;
    if (code === 0xb0 || code === 0xba) return "°";
    if (code === 0x91 || code === 0x92) return "'";
    if (code === 0x93 || code === 0x94) return "\"";
    if (code === 0x96 || code === 0x97) return "-";
    if (code === 0x0a || code === 0x0d || code === 0x09) return String.fromCharCode(code);
    if (code >= 0x20 && code <= 0x7e) return String.fromCharCode(code);
    if (code >= 0xa0) return String.fromCharCode(code);
    return " ";
  }

  function _bytesToLatin1(bytes) {
    let s = "";
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
      const end = Math.min(bytes.length, i + chunk);
      let part = "";
      for (let j = i; j < end; j++) part += String.fromCharCode(bytes[j] & 0xff);
      s += part;
    }
    return s;
  }

  function _bytesToBase64(bytes) {
    const tbl = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i] & 0xff;
      const b1 = i + 1 < bytes.length ? (bytes[i + 1] & 0xff) : 0;
      const b2 = i + 2 < bytes.length ? (bytes[i + 2] & 0xff) : 0;
      const trip = (b0 << 16) | (b1 << 8) | b2;
      out += tbl[(trip >> 18) & 0x3f];
      out += tbl[(trip >> 12) & 0x3f];
      out += i + 1 < bytes.length ? tbl[(trip >> 6) & 0x3f] : "=";
      out += i + 2 < bytes.length ? tbl[trip & 0x3f] : "=";
    }
    return out;
  }

  function _decodePdfLiteralAt(str, startParenIdx) {
    let depth = 0;
    let i = startParenIdx;
    let out = "";
    while (i < str.length) {
      const ch = str[i];
      if (ch === "(") {
        if (depth > 0) out += "(";
        depth++;
        i++;
      } else if (ch === ")") {
        depth--;
        i++;
        if (depth <= 0) break;
        out += ")";
      } else if (ch === "\\") {
        i++;
        if (i >= str.length) break;
        const esc = str[i];
        if (esc >= "0" && esc <= "7") {
          let oct = esc;
          if (i + 1 < str.length && str[i + 1] >= "0" && str[i + 1] <= "7") { oct += str[++i]; }
          if (i + 1 < str.length && str[i + 1] >= "0" && str[i + 1] <= "7") { oct += str[++i]; }
          out += _winAnsiByteToChar(parseInt(oct, 8));
          i++;
        } else if (esc === "n") { out += "\n"; i++; }
        else if (esc === "r") { out += "\r"; i++; }
        else if (esc === "t") { out += "\t"; i++; }
        else if (esc === "b" || esc === "f") { out += " "; i++; }
        else if (esc === "\r") { i++; if (str[i] === "\n") i++; }
        else if (esc === "\n") { i++; }
        else { out += _winAnsiByteToChar(esc.charCodeAt(0)); i++; }
      } else {
        out += _winAnsiByteToChar(ch.charCodeAt(0));
        i++;
      }
    }
    return { text: out, nextIdx: i };
  }

  function _decodePdfHexString(hexRaw) {
    const hex = String(hexRaw || "").replace(/\s+/g, "");
    if (!hex) return "";
    const padded = hex.length % 2 === 1 ? hex + "0" : hex;
    if (/^feff/i.test(padded) && padded.length >= 8) {
      let uOut = "";
      for (let i = 4; i + 3 < padded.length; i += 4) {
        const code = parseInt(padded.slice(i, i + 4), 16);
        if (code === 0x2032) uOut += "'";
        else if (code === 0x2033) uOut += "\"";
        else if (code >= 0x20 || code === 0x0a || code === 0x09) uOut += String.fromCharCode(code);
      }
      return uOut;
    }
    let out = "";
    for (let i = 0; i + 1 < padded.length; i += 2) {
      out += _winAnsiByteToChar(parseInt(padded.slice(i, i + 2), 16));
    }
    return out;
  }

  function _extractTextFromPdfContentStream(contentStr) {
    if (!contentStr || /begincmap|%!(?:PS-AdobeFont|FontType1)/i.test(contentStr)) return "";
    const blocks = [];
    const btRe = /\bBT\b([\s\S]*?)\bET\b/g;
    let m;
    while ((m = btRe.exec(contentStr)) !== null) {
      blocks.push(m[1]);
    }
    const targets = blocks.length ? blocks : [contentStr];
    const lines = [];

    for (let b = 0; b < targets.length; b++) {
      const src = targets[b];
      let curLine = "";
      let i = 0;
      let lastPendingStr = "";

      while (i < src.length) {
        const ch = src[i];
        if (ch === "%") {
          while (i < src.length && src[i] !== "\n" && src[i] !== "\r") i++;
          continue;
        }
        if (ch === "(") {
          const lit = _decodePdfLiteralAt(src, i);
          lastPendingStr = lit.text;
          i = lit.nextIdx;
          continue;
        }
        if (ch === "<" && src[i + 1] !== "<") {
          const closeIdx = src.indexOf(">", i + 1);
          if (closeIdx > i) {
            lastPendingStr = _decodePdfHexString(src.slice(i + 1, closeIdx));
            i = closeIdx + 1;
            continue;
          }
        }
        if (ch === "[") {
          let arrText = "";
          i++;
          while (i < src.length && src[i] !== "]") {
            if (src[i] === "(") {
              const lit = _decodePdfLiteralAt(src, i);
              arrText += lit.text;
              i = lit.nextIdx;
            } else if (src[i] === "<" && src[i + 1] !== "<") {
              const cIdx = src.indexOf(">", i + 1);
              if (cIdx > i) {
                arrText += _decodePdfHexString(src.slice(i + 1, cIdx));
                i = cIdx + 1;
              } else i++;
            } else if (src[i] === "-" || (src[i] >= "0" && src[i] <= "9") || src[i] === ".") {
              let numS = "";
              while (i < src.length && /[-0-9.]/.test(src[i])) numS += src[i++];
              const kern = Number(numS);
              if (Number.isFinite(kern) && kern <= -180 && arrText && !/\s$/.test(arrText)) {
                arrText += " ";
              }
            } else {
              i++;
            }
          }
          if (src[i] === "]") i++;
          lastPendingStr = arrText;
          continue;
        }
        if (/[A-Za-z*'"']/.test(ch)) {
          let op = "";
          if (ch === "'" || ch === "\"") {
            op = ch;
            i++;
          } else {
            while (i < src.length && /[A-Za-z0-9*']/.test(src[i])) op += src[i++];
          }
          if (op === "Tj" || op === "TJ") {
            curLine += lastPendingStr;
            lastPendingStr = "";
          } else if (op === "'" || op === "\"") {
            if (curLine.trim()) lines.push(curLine.trim());
            curLine = lastPendingStr;
            lastPendingStr = "";
          } else if (op === "T*" || op === "TD" || op === "Td") {
            if (curLine.trim()) {
              lines.push(curLine.trim());
              curLine = "";
            }
          }
          continue;
        }
        i++;
      }
      if (curLine.trim()) lines.push(curLine.trim());
    }
    return lines.join("\n").replace(/[ \t]{2,}/g, " ").trim();
  }

  function _normalizeInputToBytes(input) {
    if (!input) return new Uint8Array(0);
    if (typeof Uint8Array !== "undefined" && input instanceof Uint8Array) return input;
    if (typeof ArrayBuffer !== "undefined" && input instanceof ArrayBuffer) return new Uint8Array(input);
    if (Array.isArray(input)) return typeof Uint8Array !== "undefined" ? new Uint8Array(input) : input;
    if (typeof input === "string") {
      const b64M = input.match(/^data:[^;]+;base64,([\s\S]+)$/i);
      if (b64M) {
        const clean = b64M[1].replace(/\s+/g, "");
        const tbl = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const out = [];
        for (let i = 0; i + 3 < clean.length; i += 4) {
          const a = tbl.indexOf(clean[i]);
          const b = tbl.indexOf(clean[i + 1]);
          const padC = clean[i + 2] === "=";
          const padD = clean[i + 3] === "=";
          const c = padC ? 0 : tbl.indexOf(clean[i + 2]);
          const d = padD ? 0 : tbl.indexOf(clean[i + 3]);
          if (a < 0 || b < 0 || c < 0 || d < 0) continue;
          const trip = (a << 18) | (b << 12) | (c << 6) | d;
          out.push((trip >> 16) & 0xff);
          if (!padC) out.push((trip >> 8) & 0xff);
          if (!padD) out.push(trip & 0xff);
        }
        return typeof Uint8Array !== "undefined" ? new Uint8Array(out) : out;
      }
      const arr = typeof Uint8Array !== "undefined" ? new Uint8Array(input.length) : [];
      for (let i = 0; i < input.length; i++) arr[i] = input.charCodeAt(i) & 0xff;
      return arr;
    }
    return new Uint8Array(0);
  }

  function extractPdfDeedContent(pdfInput) {
    const bytes = _normalizeInputToBytes(pdfInput);
    if (!bytes || bytes.length < 16) {
      return { ok: false, isPdf: false, pageCount: 0, pages: [], fullText: "", embeddedJpegDataUrls: [] };
    }
    const latin = _bytesToLatin1(bytes);
    const hdrPos = latin.slice(0, 1024).indexOf("%PDF-");
    if (hdrPos < 0) {
      return { ok: false, isPdf: false, pageCount: 0, pages: [], fullText: "", embeddedJpegDataUrls: [] };
    }

    const pageMatches = latin.match(/\/Type\s*\/Page\b(?!s)/g);
    const declaredPages = pageMatches ? pageMatches.length : 1;
    const pages = [];
    const embeddedJpegDataUrls = [];

    let cursor = hdrPos;
    while (cursor < latin.length) {
      const streamKw = latin.indexOf("stream", cursor);
      if (streamKw < 0) break;
      const beforeChar = streamKw > 0 ? latin[streamKw - 1] : " ";
      if (/[A-Za-z0-9\/]/.test(beforeChar)) {
        cursor = streamKw + 6;
        continue;
      }
      const dictEnd = latin.lastIndexOf(">>", streamKw);
      if (dictEnd < 0 || streamKw - dictEnd > 32) {
        cursor = streamKw + 6;
        continue;
      }
      let dictStart = dictEnd;
      let depth = 0;
      for (let p = dictEnd; p >= Math.max(0, dictEnd - 4096); p--) {
        if (latin[p] === ">" && latin[p + 1] === ">") depth++;
        else if (latin[p] === "<" && latin[p + 1] === "<") {
          depth--;
          if (depth <= 0) { dictStart = p; break; }
        }
      }
      const dictStr = latin.slice(dictStart, dictEnd + 2);

      let dataStart = streamKw + 6;
      if (bytes[dataStart] === 13 && bytes[dataStart + 1] === 10) dataStart += 2;
      else if (bytes[dataStart] === 10 || bytes[dataStart] === 13) dataStart += 1;

      const endKw = latin.indexOf("endstream", dataStart);
      if (endKw < 0) break;
      let dataEnd = endKw;
      if (dataEnd > dataStart && bytes[dataEnd - 1] === 10) {
        dataEnd--;
        if (dataEnd > dataStart && bytes[dataEnd - 1] === 13) dataEnd--;
      } else if (dataEnd > dataStart && bytes[dataEnd - 1] === 13) {
        dataEnd--;
      }

      const rawSlice = typeof bytes.subarray === "function" ? bytes.subarray(dataStart, dataEnd) : bytes.slice(dataStart, dataEnd);
      const isImage = /\/Subtype\s*\/Image\b/i.test(dictStr);
      const isDct = /\/DCTDecode\b/i.test(dictStr);
      const isSkipBinary = /\/Subtype\s*\/(?:XML|Metadata)\b|\/Type\s*\/(?:XRef|ObjStm)\b|\/FontFile\d*\b|\/Length1\b/i.test(dictStr);
      const isFlate = /\/FlateDecode\b|\/Fl\b/i.test(dictStr) && !isDct && !/\/JPXDecode\b|\/LZWDecode\b/i.test(dictStr);

      if (isImage && isDct && rawSlice.length > 16 && embeddedJpegDataUrls.length < 6) {
        if (rawSlice[0] === 0xff && rawSlice[1] === 0xd8) {
          embeddedJpegDataUrls.push(`data:image/jpeg;base64,${_bytesToBase64(rawSlice)}`);
        }
      } else if (!isImage && !isSkipBinary && rawSlice.length > 0) {
        let contentBytes = rawSlice;
        let decodedOk = true;
        if (isFlate) {
          try {
            contentBytes = _decompressFlateStream(rawSlice);
          } catch (_) {
            decodedOk = false;
          }
        }
        if (decodedOk && contentBytes && contentBytes.length > 0) {
          const contentLatin = _bytesToLatin1(contentBytes);
          const extracted = _extractTextFromPdfContentStream(contentLatin);
          if (extracted) {
            pages.push(extracted);
          }
        }
      }

      cursor = endKw + 9;
    }

    const fullText = pages.join("\n\n").trim();
    const pageCount = Math.max(declaredPages, pages.length, embeddedJpegDataUrls.length, 1);
    return {
      ok: fullText.length > 0,
      isPdf: true,
      pageCount,
      pages,
      fullText,
      embeddedJpegDataUrls
    };
  }

  function convertSurveyDistanceToFeet(value, unit = "ft") {
    const v = Number(value);
    if (!Number.isFinite(v) || v < 0) return 0;
    const key = _normalizeUnitKey(unit);
    return Number((v * (_DEED_UNIT_TO_FT[key] || 1.0)).toFixed(4));
  }

  function _formatDms(degFloat) {
    const clamped = Math.max(0, Math.min(90, Math.abs(Number(degFloat) || 0)));
    let d = Math.floor(clamped);
    let mFloat = (clamped - d) * 60;
    let m = Math.floor(mFloat);
    let s = Math.round((mFloat - m) * 60);
    if (s >= 60) { s -= 60; m += 1; }
    if (m >= 60) { m -= 60; d += 1; }
    return `${String(d).padStart(2, "0")}° ${String(m).padStart(2, "0")}' ${String(s).padStart(2, "0")}"`;
  }

  function parseBearingToAzimuthDeg(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;

    // 1. Azimuth form: "Az 125° 30' 00"" or "azimuth 45.5"
    const azM = s.match(/^(?:az(?:imuth)?)\s*[:.]?\s*(\d{1,3}(?:\.\d+)?)(?:\s*(?:°|deg(?:rees?)?|d)\s*(\d{1,2}(?:\.\d+)?)?\s*(?:'|′|min(?:utes?)?|m)?\s*(\d{1,2}(?:\.\d+)?)?\s*(?:"|″|sec(?:onds?)?|s)?)?$/i);
    if (azM) {
      const deg = Number(azM[1] || 0);
      const min = Number(azM[2] || 0);
      const sec = Number(azM[3] || 0);
      const az = (((deg + min / 60 + sec / 3600) % 360) + 360) % 360;
      return { azimuthDeg: Number(az.toFixed(6)), normalized: `Az ${az.toFixed(2)}°` };
    }

    // 2. Quadrant bearing: "N 89° 45' 12" E", "S45d30mW", "North 12 degrees 15 minutes East"
    const quadM = s.match(/^(north|south|n|s)\s*(\d{1,2}(?:\.\d+)?)\s*(?:°|º|deg(?:rees?)?|d)?\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:'|′|’|min(?:utes?)?|m))?\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|″|”|sec(?:onds?)?|s))?\s*(east|west|e|w)$/i);
    if (quadM) {
      const ns = quadM[1][0].toUpperCase();
      const ew = quadM[5][0].toUpperCase();
      const deg = Number(quadM[2] || 0);
      const min = Number(quadM[3] || 0);
      const sec = Number(quadM[4] || 0);
      const ang = deg + min / 60 + sec / 3600;
      if (!Number.isFinite(ang) || ang < 0 || ang > 90.001) return null;
      let az = 0;
      if (ns === "N" && ew === "E") az = ang;
      else if (ns === "S" && ew === "E") az = 180 - ang;
      else if (ns === "S" && ew === "W") az = 180 + ang;
      else if (ns === "N" && ew === "W") az = (360 - ang) % 360;
      return {
        azimuthDeg: Number(az.toFixed(6)),
        normalized: `${ns} ${_formatDms(ang)} ${ew}`
      };
    }

    // 3. Pure cardinal / intercardinal ("Due North", "North", "SW", "East")
    const cleaned = s.toLowerCase().replace(/\bdue\b/g, "").replace(/[^a-z]/g, "");
    const cardMap = {
      n: [0, "N 00° 00' 00\" E"],
      north: [0, "N 00° 00' 00\" E"],
      ne: [45, "N 45° 00' 00\" E"],
      northeast: [45, "N 45° 00' 00\" E"],
      e: [90, "N 90° 00' 00\" E"],
      east: [90, "N 90° 00' 00\" E"],
      se: [135, "S 45° 00' 00\" E"],
      southeast: [135, "S 45° 00' 00\" E"],
      s: [180, "S 00° 00' 00\" E"],
      south: [180, "S 00° 00' 00\" E"],
      sw: [225, "S 45° 00' 00\" W"],
      southwest: [225, "S 45° 00' 00\" W"],
      w: [270, "N 90° 00' 00\" W"],
      west: [270, "N 90° 00' 00\" W"],
      nw: [315, "N 45° 00' 00\" W"],
      northwest: [315, "N 45° 00' 00\" W"]
    };
    if (cardMap[cleaned]) {
      return { azimuthDeg: cardMap[cleaned][0], normalized: cardMap[cleaned][1] };
    }

    return null;
  }

  function _extractCallFromClause(clause) {
    const text = String(clause || "").trim();
    if (!text) return null;

    // Curve call detection: "curve to the right ... radius 100 ft ... arc length 50 ft ... chord bearing N 45° E ... 48 ft"
    if (/\bcurve\b/i.test(text)) {
      const dir = /\bleft\b/i.test(text) ? "left" : "right";
      const radM = text.match(/\bradius\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(feet|foot|ft|'|meters?|m|rods?|chains?|yards?|yd)?/i);
      const arcM = text.match(/\b(?:arc\s*)?length\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(feet|foot|ft|'|meters?|m|rods?|chains?|yards?|yd)?/i);
      const chordBM = text.match(/\bchord(?:\s+bearing)?\s*(?:of\s*)?((?:north|south|n|s)\s*\d{1,2}(?:\.\d+)?\s*(?:°|º|deg(?:rees?)?|d)?(?:\s*\d{1,2}(?:\.\d+)?\s*(?:'|′|’|min(?:utes?)?|m))?(?:\s*\d{1,2}(?:\.\d+)?\s*(?:"|″|”|sec(?:onds?)?|s))?\s*(?:east|west|e|w))/i);
      const chordDM = text.match(/\bchord(?:\s+bearing)?[^0-9]{0,35}(?:distance\s*(?:of\s*)?)?(\d+(?:\.\d+)?)\s*(feet|foot|ft|'|meters?|m|rods?|chains?|yards?|yd)\b/i);
      const radiusFt = radM ? convertSurveyDistanceToFeet(Number(radM[1]), radM[2] || "ft") : 0;
      const arcFt = arcM ? convertSurveyDistanceToFeet(Number(arcM[1]), arcM[2] || "ft") : 0;
      const bearingInfo = chordBM ? parseBearingToAzimuthDeg(chordBM[1]) : null;
      const chordDist = chordDM ? Number(chordDM[1]) : 0;
      const chordUnit = chordDM ? _canonicalUnitSelectValue(chordDM[2]) : "ft";
      const distVal = chordDist > 0 ? chordDist : (arcM ? Number(arcM[1]) : 0);
      const distUnit = chordDist > 0 ? chordUnit : (arcM ? _canonicalUnitSelectValue(arcM[2] || "ft") : "ft");
      if (bearingInfo && distVal > 0) {
        return {
          type: "curve",
          bearing: bearingInfo.normalized,
          azimuthDeg: bearingInfo.azimuthDeg,
          distance: distVal,
          unit: distUnit,
          distanceFt: convertSurveyDistanceToFeet(distVal, distUnit),
          curveDir: dir,
          radiusFt,
          arcFt
        };
      }
    }

    // Straight call: quadrant bearing
    const bRegex = /((?:north|south|n|s)\s*\d{1,2}(?:\.\d+)?\s*(?:°|º|deg(?:rees?)?|d)(?:\s*\d{1,2}(?:\.\d+)?\s*(?:'|′|’|min(?:utes?)?|m))?(?:\s*\d{1,2}(?:\.\d+)?\s*(?:"|″|”|sec(?:onds?)?|s))?\s*(?:east|west|e|w))/i;
    const bm = text.match(bRegex);
    let bearingInfo = bm ? parseBearingToAzimuthDeg(bm[1]) : null;
    let afterBearing = bm ? text.slice(bm.index + bm[0].length) : text;

    // Straight call fallback: "due north", "east", "southwest"
    if (!bearingInfo) {
      const cardRe = /\b(?:due\s+)?(northeast|northwest|southeast|southwest|north|south|east|west)\b/i;
      const cm = text.match(cardRe);
      if (cm) {
        bearingInfo = parseBearingToAzimuthDeg(cm[1]);
        afterBearing = text.slice(cm.index + cm[0].length);
      }
    }
    if (!bearingInfo) return null;

    // Distance right after bearing
    const dm = afterBearing.match(/(\d+(?:,\d{3})*(?:\.\d+)?)\s*(feet|foot|ft|'|meters?|m|yards?|yd|rods?|poles?|perch|chains?|ch|links?|lk|miles?|mi)\b/i)
      || afterBearing.match(/(?:a\s+distance\s+of\s+)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*(')?/i);
    if (!dm) return null;
    const rawNum = Number(String(dm[1]).replace(/,/g, ""));
    if (!Number.isFinite(rawNum) || rawNum <= 0) return null;
    const unit = _canonicalUnitSelectValue(dm[2] || "ft");
    return {
      type: "line",
      bearing: bearingInfo.normalized,
      azimuthDeg: bearingInfo.azimuthDeg,
      distance: rawNum,
      unit,
      distanceFt: convertSurveyDistanceToFeet(rawNum, unit)
    };
  }

  function parseMetesAndBoundsCalls(rawText) {
    let text = String(rawText || "").replace(/[–—]/g, "-").trim();
    if (!text) return [];

    // Strip "Commencing at ... to the Point of Beginning (POB)" lead-in if traverse follows
    const pobRe = /\b(?:point\s+of\s+beginning|true\s+point\s+of\s+beginning|p\.?\s*o\.?\s*b\.?)\b/i;
    const pobMatch = pobRe.exec(text);
    let bodyText = text;
    if (pobMatch) {
      const afterPob = text.slice(pobMatch.index + pobMatch[0].length);
      // Only slice past POB when meaningful call text follows it (not just at the very end)
      if (afterPob.replace(/[^a-z0-9]/gi, "").length > 15 && /\b(thence|north|south|east|west|n\s*\d|s\s*\d)\b/i.test(afterPob)) {
        bodyText = afterPob;
      }
    }

    const clauses = bodyText
      .split(/(?:\bthence\b|;|\r?\n)+/i)
      .map((c) => c.replace(/^\s*(?:\d+[.)]\s*|and\s+|,\s*|\(pob\)\s*)/i, "").trim())
      .filter(Boolean);

    const calls = [];
    for (let i = 0; i < clauses.length; i++) {
      const call = _extractCallFromClause(clauses[i]);
      if (call) calls.push(call);
    }
    return calls;
  }

  function parsePlssAliquotDescription(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return null;

    // Extract optional Section, Township, Range
    const secM = text.match(/\b(?:sec(?:tion)?\.?)\s*(\d{1,2})\b/i);
    const twpM = text.match(/\b(?:t(?:ownship)?\.?\s*)(\d{1,2})\s*([ns])\b/i);
    const rngM = text.match(/\b(?:r(?:ange)?\.?\s*)(\d{1,2})\s*([ew])\b/i);

    // Match aliquot parts like "S 1/2", "South 1/2", "NE 1/4", "Northeast 1/4", "NW1/4"
    const aliRe = /\b(northeast|northwest|southeast|southwest|north|south|east|west|ne|nw|se|sw|n|s|e|w)\s*(?:1\/2|half|1\/4|quarter)\b/gi;
    const tokens = [];
    let m;
    while ((m = aliRe.exec(text)) !== null) {
      const dirRaw = m[1].toLowerCase();
      const fracRaw = m[0].toLowerCase();
      const isHalf = fracRaw.includes("1/2") || fracRaw.includes("half");
      let code = dirRaw;
      if (dirRaw === "northeast") code = "NE";
      else if (dirRaw === "northwest") code = "NW";
      else if (dirRaw === "southeast") code = "SE";
      else if (dirRaw === "southwest") code = "SW";
      else if (dirRaw === "north") code = "N";
      else if (dirRaw === "south") code = "S";
      else if (dirRaw === "east") code = "E";
      else if (dirRaw === "west") code = "W";
      else code = dirRaw.toUpperCase();

      if (isHalf && ["N", "S", "E", "W"].includes(code)) {
        tokens.push({ code, fraction: "1/2" });
      } else if (!isHalf && ["NE", "NW", "SE", "SW"].includes(code)) {
        tokens.push({ code, fraction: "1/4" });
      }
    }

    if (tokens.length === 0) return null;

    // Subdivide a standard 5280' × 5280' (640-acre) section right-to-left (outermost first)
    let x0 = 0, x1 = 5280, y0 = 0, y1 = 5280;
    for (let i = tokens.length - 1; i >= 0; i--) {
      const tk = tokens[i];
      const xm = (x0 + x1) * 0.5;
      const ym = (y0 + y1) * 0.5;
      if (tk.fraction === "1/2") {
        if (tk.code === "N") y0 = ym;
        else if (tk.code === "S") y1 = ym;
        else if (tk.code === "E") x0 = xm;
        else if (tk.code === "W") x1 = xm;
      } else {
        if (tk.code === "NE") { x0 = xm; y0 = ym; }
        else if (tk.code === "NW") { x1 = xm; y0 = ym; }
        else if (tk.code === "SE") { x0 = xm; y1 = ym; }
        else if (tk.code === "SW") { x1 = xm; y1 = ym; }
      }
    }

    const widthFt = Number((x1 - x0).toFixed(2));
    const depthFt = Number((y1 - y0).toFixed(2));
    const acreage = Number(((widthFt * depthFt) / 43560).toFixed(2));
    const secLabel = secM ? `Sec ${secM[1]}` : "Standard Section (5,280' × 5,280')";
    const twpLabel = twpM ? `T${twpM[1]}${twpM[2].toUpperCase()}` : "";
    const rngLabel = rngM ? `R${rngM[1]}${rngM[2].toUpperCase()}` : "";
    const plssLabel = [
      tokens.map((t) => `${t.code} ${t.fraction}`).join(" of "),
      [secLabel, twpLabel, rngLabel].filter(Boolean).join(", ")
    ].filter(Boolean).join(" — ");

    const calls = [
      { type: "line", bearing: "N 90° 00' 00\" E", azimuthDeg: 90, distance: widthFt, unit: "ft", distanceFt: widthFt },
      { type: "line", bearing: "S 00° 00' 00\" E", azimuthDeg: 180, distance: depthFt, unit: "ft", distanceFt: depthFt },
      { type: "line", bearing: "N 90° 00' 00\" W", azimuthDeg: 270, distance: widthFt, unit: "ft", distanceFt: widthFt },
      { type: "line", bearing: "N 00° 00' 00\" E", azimuthDeg: 0, distance: depthFt, unit: "ft", distanceFt: depthFt }
    ];

    return {
      tokens,
      section: secM ? Number(secM[1]) : null,
      township: twpLabel,
      range: rngLabel,
      offsetFromSwFt: { x0, y0, x1, y1 },
      widthFt,
      depthFt,
      acreage,
      label: plssLabel,
      calls
    };
  }

  function detectLotAndBlockDescription(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return null;
    const hasLot = /\blot\s+\d+/i.test(text);
    const hasSub = /\b(subdivision|plat|addition|estates|block\s+\d+|liber|page\s+\d+|recorded)\b/i.test(text);
    if (!hasLot && !hasSub) return null;
    const lotM = text.match(/\blot\s+(\w+)/i);
    const blkM = text.match(/\bblock\s+(\w+)/i);
    return {
      lot: lotM ? lotM[1] : "",
      block: blkM ? blkM[1] : "",
      excerpt: text.slice(0, 140)
    };
  }

  function _sampleCurvePoints(x0, y0, x1, y1, radiusFt, curveDir) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const chord = Math.hypot(dx, dy);
    if (!Number.isFinite(radiusFt) || radiusFt <= chord * 0.5 || chord < 0.01) {
      return [[x1, y1]];
    }
    const h = Math.sqrt(Math.max(0, radiusFt * radiusFt - (chord * 0.5) * (chord * 0.5)));
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    // Perpendicular unit vector pointing right of chord vector (dx, dy)
    const sign = curveDir === "left" ? -1 : 1;
    const cx = mx + sign * (dy / chord) * h;
    const cy = my - sign * (dx / chord) * h;
    const a0 = Math.atan2(y0 - cy, x0 - cx);
    const a1 = Math.atan2(y1 - cy, x1 - cx);
    let da = a1 - a0;
    if (curveDir === "right" && da > 0) da -= Math.PI * 2;
    if (curveDir === "left" && da < 0) da += Math.PI * 2;
    const segs = 10;
    const pts = [];
    for (let s = 1; s <= segs; s++) {
      const a = a0 + (da * s) / segs;
      pts.push([cx + radiusFt * Math.cos(a), cy + radiusFt * Math.sin(a)]);
    }
    return pts;
  }

  function computeTraverseFromCalls(calls, options = {}) {
    const list = Array.isArray(calls) ? calls.filter((c) => c && Number(c.distance) > 0) : [];
    const padFt = Number(options.padFt !== undefined ? options.padFt : 12);
    if (!list.length) {
      return {
        vertices: [[0, 0]],
        cornerVertices: [[0, 0]],
        localPoints: [],
        perimeterFt: 0,
        closureErrorFt: 0,
        closureRatio: "N/A",
        closureStatus: "empty",
        areaSqFt: 0,
        acreage: 0,
        spanWFt: 0,
        spanNFt: 0,
        lotWidthFt: 0,
        lotDepthFt: 0,
        padFt
      };
    }

    const vertices = [[0, 0]];
    const cornerVertices = [[0, 0]];
    let curE = 0, curN = 0, perimeterFt = 0;

    list.forEach((c) => {
      const azInfo = typeof c.azimuthDeg === "number" && Number.isFinite(c.azimuthDeg)
        ? { azimuthDeg: c.azimuthDeg }
        : parseBearingToAzimuthDeg(c.bearing || "N 0° E");
      const azDeg = azInfo ? azInfo.azimuthDeg : 0;
      const distFt = convertSurveyDistanceToFeet(c.distance, c.unit || "ft");
      const rad = (azDeg * Math.PI) / 180;
      const nextE = curE + distFt * Math.sin(rad);
      const nextN = curN + distFt * Math.cos(rad);
      if (c.type === "curve" && Number(c.radiusFt) > 0) {
        const arcPts = _sampleCurvePoints(curE, curN, nextE, nextN, Number(c.radiusFt), c.curveDir || "right");
        arcPts.forEach((pt) => vertices.push(pt));
        perimeterFt += Number(c.arcFt) > 0 ? Number(c.arcFt) : distFt;
      } else {
        vertices.push([nextE, nextN]);
        perimeterFt += distFt;
      }
      cornerVertices.push([nextE, nextN]);
      curE = nextE;
      curN = nextN;
    });

    const closureErrorFt = Math.hypot(curE, curN);
    const closureRatio = closureErrorFt < 0.01 ? "Exact (1:∞)" : `1:${Math.round(perimeterFt / Math.max(0.001, closureErrorFt)).toLocaleString()}`;
    const closureStatus = closureErrorFt <= 1.0
      ? "closed"
      : (closureErrorFt <= Math.max(5.0, perimeterFt * 0.02) ? "minor_gap" : "open_warning");

    // Shoelace formula closing last vertex back to (0, 0)
    let sum2 = 0;
    for (let i = 0; i < vertices.length; i++) {
      const [x1, y1] = vertices[i];
      const [x2, y2] = vertices[(i + 1) % vertices.length];
      sum2 += x1 * y2 - x2 * y1;
    }
    const areaSqFt = Math.abs(sum2) * 0.5;
    const acreage = Number((areaSqFt / 43560).toFixed(2));

    let minE = Infinity, maxE = -Infinity, minN = Infinity, maxN = -Infinity;
    vertices.forEach(([e, n]) => {
      if (e < minE) minE = e;
      if (e > maxE) maxE = e;
      if (n < minN) minN = n;
      if (n > maxN) maxN = n;
    });
    const spanWFt = Number((maxE - minE).toFixed(1));
    const spanNFt = Number((maxN - minN).toFixed(1));
    const lotWidthFt = Math.max(40, Math.round(spanWFt + padFt * 2));
    const lotDepthFt = Math.max(40, Math.round(spanNFt + padFt * 2));

    // Convert surveyor (east, north) to ParcelCraft local [westFt, northFt] with exact compass orientation
    const localPoints = vertices.map(([e, n]) => [
      Number(((maxE - e) + padFt).toFixed(2)),
      Number(((n - minN) + padFt).toFixed(2))
    ]);

    return {
      vertices,
      cornerVertices,
      localPoints,
      perimeterFt: Number(perimeterFt.toFixed(1)),
      closureErrorFt: Number(closureErrorFt.toFixed(2)),
      closureRatio,
      closureStatus,
      areaSqFt: Math.round(areaSqFt),
      acreage,
      spanWFt,
      spanNFt,
      lotWidthFt,
      lotDepthFt,
      padFt
    };
  }

  function parseLegalDescriptionText(rawText) {
    const text = String(rawText || "").trim();
    if (!text) {
      return { kind: "empty", calls: [], plss: null, lotBlock: null, traverse: computeTraverseFromCalls([]), summary: "Paste a legal description or scan a photo of your deed to preview your parcel boundary." };
    }

    const metesCalls = parseMetesAndBoundsCalls(text);
    if (metesCalls.length >= 2) {
      const traverse = computeTraverseFromCalls(metesCalls);
      return {
        kind: "metes_and_bounds",
        calls: metesCalls,
        plss: null,
        lotBlock: null,
        traverse,
        summary: `Parsed ${metesCalls.length} Metes & Bounds call(s) · ${traverse.acreage.toFixed(2)} acres · Closure error ${traverse.closureErrorFt.toFixed(2)} ft.`
      };
    }

    const plss = parsePlssAliquotDescription(text);
    if (plss) {
      const traverse = computeTraverseFromCalls(plss.calls);
      return {
        kind: "plss",
        calls: plss.calls,
        plss,
        lotBlock: null,
        traverse,
        summary: `Parsed PLSS Parcel (${plss.label}) · ${plss.widthFt.toLocaleString()}' × ${plss.depthFt.toLocaleString()}' (${plss.acreage.toFixed(2)} acres).`
      };
    }

    const lotBlock = detectLotAndBlockDescription(text);
    if (lotBlock) {
      return {
        kind: "lot_and_block",
        calls: [],
        plss: null,
        lotBlock,
        traverse: computeTraverseFromCalls([]),
        summary: "Detected a Lot & Block subdivision deed. Those deeds reference a recorded plat map instead of corner bearings — use Trace Over Satellite or import your county GeoJSON / KML parcel."
      };
    }

    return {
      kind: "unrecognized",
      calls: metesCalls,
      plss: null,
      lotBlock: null,
      traverse: computeTraverseFromCalls(metesCalls),
      summary: "No complete bearings/distances or PLSS aliquot fractions detected yet. Try adding calls like \"N 89° 45' 12\" E, 660 ft\" or load a sample below."
    };
  }

  function buildDeedPreviewSvg(traverse, width = 340, height = 220) {
    if (!traverse || !Array.isArray(traverse.vertices) || traverse.vertices.length < 2) {
      return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" style="background:var(--background); border:1px solid var(--border); border-radius:8px;">
        <text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">Enter deed calls to preview boundary</text>
      </svg>`;
    }

    const pad = 28;
    let minE = Infinity, maxE = -Infinity, minN = Infinity, maxN = -Infinity;
    traverse.vertices.forEach(([e, n]) => {
      if (e < minE) minE = e;
      if (e > maxE) maxE = e;
      if (n < minN) minN = n;
      if (n > maxN) maxN = n;
    });
    const spanE = Math.max(1, maxE - minE);
    const spanN = Math.max(1, maxN - minN);
    const scale = Math.min((width - pad * 2) / spanE, (height - pad * 2) / spanN);
    const ox = (width - spanE * scale) * 0.5;
    const oy = (height - spanN * scale) * 0.5;
    const sx = (e) => ox + (e - minE) * scale;
    const sy = (n) => oy + (maxN - n) * scale;

    const polyPts = traverse.vertices.map(([e, n]) => `${sx(e).toFixed(1)},${sy(n).toFixed(1)}`).join(" ");
    const corners = traverse.cornerVertices || traverse.vertices;
    const edgeLabels = [];
    for (let i = 0; i < corners.length - 1; i++) {
      const [e0, n0] = corners[i];
      const [e1, n1] = corners[i + 1];
      const len = Math.hypot(e1 - e0, n1 - n0);
      if (len < 1) continue;
      const x0p = sx(e0), y0p = sy(n0), x1p = sx(e1), y1p = sy(n1);
      const mx = (x0p + x1p) * 0.5;
      const my = (y0p + y1p) * 0.5;
      const isVert = Math.abs(y1p - y0p) > Math.abs(x1p - x0p) * 1.3;
      const lx = isVert ? (mx < width * 0.5 ? mx - 6 : mx + 6) : mx;
      const ly = isVert ? my + 3 : (my < height * 0.5 ? my - 5 : my + 11);
      const lAnchor = isVert ? (mx < width * 0.5 ? "end" : "start") : "middle";
      edgeLabels.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${lAnchor}" font-size="10" font-weight="600" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif" style="paint-order:stroke; stroke:var(--background); stroke-width:3px; stroke-linejoin:round;" fill="var(--foreground)">${Math.round(len)}'</text>`);
    }

    const lastPt = traverse.vertices[traverse.vertices.length - 1];
    const gapLine = traverse.closureErrorFt > 1.0
      ? `<line x1="${sx(lastPt[0]).toFixed(1)}" y1="${sy(lastPt[1]).toFixed(1)}" x2="${sx(0).toFixed(1)}" y2="${sy(0).toFixed(1)}" stroke="var(--accent-red)" stroke-width="2" stroke-dasharray="5,3"/>`
      : "";

    const dots = corners.slice(0, -1).map(([e, n], idx) => (
      `<circle cx="${sx(e).toFixed(1)}" cy="${sy(n).toFixed(1)}" r="${idx === 0 ? 4.5 : 3}" fill="${idx === 0 ? "#16a34a" : "#f97316"}" stroke="#ffffff" stroke-width="1"/>`
    )).join("");

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" style="display:block; background:var(--background); border:1px solid var(--border); border-radius:8px;">
      <g transform="translate(${width - 26}, 24)">
        <polygon points="0,-12 5,4 0,1 -5,4" fill="#dc2626" stroke="var(--foreground)" stroke-width="0.5"/>
        <text y="-14" text-anchor="middle" font-size="9" font-weight="600" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif" fill="var(--foreground)">N</text>
      </g>
      <polygon points="${polyPts}" fill="rgba(249,115,22,0.16)" stroke="#f97316" stroke-width="2.2" stroke-linejoin="round"/>
      ${gapLine}
      ${dots}
      <text x="${(sx(0) + 7).toFixed(1)}" y="${(sy(0) + 4).toFixed(1)}" font-size="10" font-weight="600" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif" style="paint-order:stroke; stroke:var(--background); stroke-width:3px; stroke-linejoin:round;" fill="var(--accent-green)">POB</text>
      ${edgeLabels.join("")}
    </svg>`;
  }

  function _ensureDeedState(prof) {
    if (!_deedState.initializedFromProfile) {
      _deedState.initializedFromProfile = true;
      _deedState.rawText = String((prof && prof.legalDescription) || "");
      _deedState.parsed = parseLegalDescriptionText(_deedState.rawText);
      _deedState.manualCalls = null;
    }
    if (!_deedState.parsed) {
      _deedState.parsed = parseLegalDescriptionText(_deedState.rawText);
    }
  }

  function _getActiveDeedResult() {
    if (_deedState.manualCalls) {
      const trav = computeTraverseFromCalls(_deedState.manualCalls);
      return {
        kind: "metes_and_bounds",
        calls: _deedState.manualCalls,
        plss: null,
        lotBlock: null,
        traverse: trav,
        summary: `Edited ${ _deedState.manualCalls.length } call(s) · ${trav.acreage.toFixed(2)} acres · Closure error ${trav.closureErrorFt.toFixed(2)} ft.`
      };
    }
    return _deedState.parsed || parseLegalDescriptionText(_deedState.rawText);
  }

  function _refreshDeedCardInPlace() {
    const res = _getActiveDeedResult();
    const previewEl = typeof document !== "undefined" ? document.querySelector("#deed-preview-box") : null;
    const statusEl = typeof document !== "undefined" ? document.querySelector("#deed-parse-status") : null;
    const badgesEl = typeof document !== "undefined" ? document.querySelector("#deed-metrics-row") : null;
    const tbodyEl = typeof document !== "undefined" ? document.querySelector("#deed-call-tbody") : null;
    const applyBtn = typeof document !== "undefined" ? document.querySelector("#btn-deed-apply") : null;
    const lotBox = typeof document !== "undefined" ? document.querySelector("#deed-lotblock-box") : null;
    const scanEl = typeof document !== "undefined" ? document.querySelector("#deed-scan-status") : null;

    if (!previewEl && typeof _dpRoot().renderPropertyHubModal === "function") {
      _dpRoot().renderPropertyHubModal();
      return;
    }
    if (previewEl) previewEl.innerHTML = buildDeedPreviewSvg(res.traverse);
    if (statusEl) statusEl.textContent = res.summary;
    if (scanEl) scanEl.textContent = _deedState.scanStatus || "";
    if (badgesEl) badgesEl.innerHTML = _renderDeedMetricsHtml(res.traverse);
    if (tbodyEl) tbodyEl.innerHTML = _renderDeedCallRowsHtml(res.calls);
    if (applyBtn) applyBtn.disabled = !(res.traverse && res.traverse.localPoints.length >= 3);
    if (lotBox) lotBox.style.display = res.kind === "lot_and_block" ? "flex" : "none";
  }

  function _renderDeedMetricsHtml(trav) {
    if (!trav || !trav.localPoints || trav.localPoints.length < 3) {
      return `<span class="pc-status-tag">No closed polygon yet</span>`;
    }
    const cLabel = trav.closureStatus === "closed"
      ? `Closed (${trav.closureErrorFt.toFixed(2)}')`
      : (trav.closureStatus === "minor_gap" ? `Minor Gap (${trav.closureErrorFt.toFixed(2)}')` : `Check Calls (${trav.closureErrorFt.toFixed(2)}' gap)`);
    const cCol = trav.closureStatus === "closed" ? "var(--accent-green)" : (trav.closureStatus === "minor_gap" ? "var(--accent-amber)" : "var(--accent-red)");
    return `
      <span class="gap-chip"><strong>Area:</strong> ${trav.acreage.toFixed(2)} ac (${trav.areaSqFt.toLocaleString()} sq ft)</span>
      <span class="gap-chip"><strong>Span:</strong> ${Math.round(trav.spanWFt).toLocaleString()}' × ${Math.round(trav.spanNFt).toLocaleString()}'</span>
      <span class="gap-chip"><strong>Perim:</strong> ${Math.round(trav.perimeterFt).toLocaleString()}'</span>
      <span class="gap-chip" style="border-color:${cCol}; color:${cCol}; font-weight:600;">${cLabel}</span>`;
  }

  function _renderDeedCallRowsHtml(calls) {
    const list = Array.isArray(calls) ? calls : [];
    if (!list.length) {
      return `<tr><td colspan="4" class="equip-meta" style="padding:8px; text-align:center;">No survey calls yet. Paste a deed, load a sample, or click <strong>Add call</strong>.</td></tr>`;
    }
    return list.map((c, idx) => `
      <tr>
        <td style="padding:4px;"><input type="text" aria-label="Deed leg ${idx + 1} bearing" class="build-input" style="min-height:30px; padding:4px 7px; font-size:12px;" value="${_dpEsc(c.bearing)}" onchange="updateDeedCallRowUI(${idx}, 'bearing', this.value)" /></td>
        <td style="padding:4px; width:82px;"><input type="number" step="0.01" aria-label="Deed leg ${idx + 1} distance" class="build-input" style="min-height:30px; padding:4px 7px; font-size:12px;" value="${_dpEsc(c.distance)}" onchange="updateDeedCallRowUI(${idx}, 'distance', this.value)" /></td>
        <td style="padding:4px; width:82px;">
          <select aria-label="Deed leg ${idx + 1} unit" class="build-select" style="min-height:30px; padding:4px 6px; font-size:12px;" onchange="updateDeedCallRowUI(${idx}, 'unit', this.value)">
            ${["ft", "rods", "chains", "links", "m", "yd"].map((u) => `<option value="${u}" ${_canonicalUnitSelectValue(c.unit) === u ? "selected" : ""}>${u}</option>`).join("")}
          </select>
        </td>
        <td style="padding:4px; width:28px; text-align:center;"><button type="button" class="ot-chip" style="padding:2px 6px;" title="Remove call" aria-label="Remove deed leg" onclick="deleteDeedCallRowUI(${idx})">&times;</button></td>
      </tr>`).join("");
  }

  function onDeedTextInputChangeUI(val) {
    _deedState.rawText = String(val || "");
    _deedState.manualCalls = null;
    _deedState.parsed = parseLegalDescriptionText(_deedState.rawText);
    _refreshDeedCardInPlace();
  }

  function loadSampleDeedUI(mode) {
    if (mode === "metes") _deedState.rawText = _SAMPLE_METES_TEXT;
    else if (mode === "plss") _deedState.rawText = _SAMPLE_PLSS_TEXT;
    else { _deedState.rawText = ""; _deedState.scanStatus = ""; }
    _deedState.manualCalls = null;
    _deedState.parsed = parseLegalDescriptionText(_deedState.rawText);
    const ta = typeof document !== "undefined" ? document.querySelector("#deed-text-input") : null;
    if (ta) ta.value = _deedState.rawText;
    _refreshDeedCardInPlace();
  }

  function updateDeedCallRowUI(idx, field, value) {
    const res = _getActiveDeedResult();
    const list = (res.calls || []).map((c) => ({ ...c }));
    if (!list[idx]) return;
    if (field === "bearing") {
      const bi = parseBearingToAzimuthDeg(value);
      list[idx].bearing = bi ? bi.normalized : String(value || "").trim();
      list[idx].azimuthDeg = bi ? bi.azimuthDeg : list[idx].azimuthDeg;
    } else if (field === "distance") {
      list[idx].distance = Math.max(0, Number(value) || 0);
    } else if (field === "unit") {
      list[idx].unit = _canonicalUnitSelectValue(value);
    }
    list[idx].distanceFt = convertSurveyDistanceToFeet(list[idx].distance, list[idx].unit || "ft");
    _deedState.manualCalls = list;
    _refreshDeedCardInPlace();
  }

  function addDeedCallRowUI() {
    const res = _getActiveDeedResult();
    const list = (res.calls || []).map((c) => ({ ...c }));
    list.push({ type: "line", bearing: "N 00° 00' 00\" E", azimuthDeg: 0, distance: 100, unit: "ft", distanceFt: 100 });
    _deedState.manualCalls = list;
    _refreshDeedCardInPlace();
  }

  function deleteDeedCallRowUI(idx) {
    const res = _getActiveDeedResult();
    const list = (res.calls || []).map((c) => ({ ...c }));
    if (idx < 0 || idx >= list.length) return;
    list.splice(idx, 1);
    _deedState.manualCalls = list;
    _refreshDeedCardInPlace();
  }

  async function extractDeedTextFromFile(file) {
    const r = _dpRoot();
    if (!file) return { ok: false, reason: "no_file", fileName: "", pageCount: 0, extracted: "" };
    const fileName = String(file.name || "deed-upload");
    const mime = String(file.type || "").toLowerCase();
    const isPdf = mime === "application/pdf" || /\.pdf$/i.test(fileName);
    const hasTauri = Boolean(r.__TAURI__ && r.__TAURI__.core && typeof r.__TAURI__.core.invoke === "function");

    const readAsBuffer = () => new Promise((resolve) => {
      if (typeof file.arrayBuffer === "function") {
        file.arrayBuffer().then((ab) => resolve(new Uint8Array(ab))).catch(() => resolve(new Uint8Array(0)));
        return;
      }
      if (typeof FileReader !== "undefined") {
        const fr = new FileReader();
        fr.onload = () => resolve(_normalizeInputToBytes(fr.result));
        fr.onerror = () => resolve(new Uint8Array(0));
        fr.readAsArrayBuffer(file);
        return;
      }
      resolve(new Uint8Array(0));
    });

    const readAsDataUrl = () => new Promise((resolve) => {
      if (typeof FileReader !== "undefined") {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ""));
        fr.onerror = () => resolve("");
        fr.readAsDataURL(file);
        return;
      }
      resolve("");
    });

    if (isPdf) {
      const pdfBytes = await readAsBuffer();
      const pdfInfo = extractPdfDeedContent(pdfBytes);
      let extracted = String(pdfInfo.fullText || "").trim();
      let pageCount = Math.max(1, Number(pdfInfo.pageCount || 1));

      if (!extracted && hasTauri) {
        try {
          const rustPdf = await r.__TAURI__.core.invoke("extract_pdf_deed_text", {
            pdfBase64: _bytesToBase64(pdfBytes)
          });
          if (rustPdf && rustPdf.fullText) {
            extracted = String(rustPdf.fullText).trim();
            pageCount = Math.max(pageCount, Number(rustPdf.pageCount || 1));
          }
        } catch (_) {}
      }

      if (extracted) {
        return {
          ok: true,
          kind: "pdf_text",
          fileName,
          pageCount,
          extracted,
          message: `Extracted legal description from ${pageCount}-page PDF (${fileName}). Verify preview & closure status before applying.`
        };
      }

      // Scanned image-only PDF: run loopback Local AI Vision across embedded page JPEGs when online
      if (pdfInfo.embeddedJpegDataUrls.length > 0 && hasTauri && r.__localAiEngineOnline) {
        try {
          const prefs = (r.__desktopAppSettings && r.__desktopAppSettings.localAi) || {
            endpointUrl: "http://127.0.0.1:11434",
            model: "qwen2.5vl:7b"
          };
          const pageTexts = [];
          for (let p = 0; p < pdfInfo.embeddedJpegDataUrls.length; p++) {
            const llmRes = await r.__TAURI__.core.invoke("query_local_ai_chat", {
              request: {
                endpointUrl: prefs.endpointUrl || "http://127.0.0.1:11434",
                model: prefs.model || "qwen2.5vl:7b",
                systemPrompt: "Transcribe ONLY the verbatim property legal description text from this scanned deed page. Preserve all bearings, degrees, minutes, seconds, distances, units, sections, townships, and ranges exactly. Do not add commentary.",
                userPrompt: `Extract the legal description verbatim from page ${p + 1}.`,
                imageDataUrl: pdfInfo.embeddedJpegDataUrls[p]
              }
            });
            const chunk = String((llmRes && (llmRes.reply || llmRes.text)) || "").trim();
            if (chunk) pageTexts.push(chunk);
          }
          const combined = pageTexts.join("\n\n").trim();
          if (combined) {
            return {
              ok: true,
              kind: "pdf_vision",
              fileName,
              pageCount,
              extracted: combined,
              message: `Transcribed ${pageTexts.length} scanned page(s) from ${fileName} via Local AI Vision. Verify preview & closure status before applying.`
            };
          }
        } catch (err) {
          return {
            ok: false,
            reason: "pdf_vision_error",
            fileName,
            pageCount,
            extracted: "",
            error: String(err),
            message: `Loaded ${pageCount}-page scanned PDF (${fileName}), but Local AI Vision returned an error. Paste or type the calls below.`
          };
        }
      }

      return {
        ok: false,
        reason: "pdf_no_text_layer",
        fileName,
        pageCount,
        extracted: "",
        message: `Loaded ${pageCount}-page scanned PDF (${fileName}) — no embedded text layer found. Connect a local Vision model in Settings → Local AI to transcribe image PDFs offline, or paste the deed text below.`
      };
    }

    // Image / photo deed scan
    const dataUrl = await readAsDataUrl();
    if (!dataUrl) {
      return { ok: false, reason: "read_failed", fileName, pageCount: 0, extracted: "", message: `Could not read ${fileName}.` };
    }
    if (hasTauri && r.__localAiEngineOnline) {
      try {
        const prefs = (r.__desktopAppSettings && r.__desktopAppSettings.localAi) || {
          endpointUrl: "http://127.0.0.1:11434",
          model: "qwen2.5vl:7b"
        };
        const llmRes = await r.__TAURI__.core.invoke("query_local_ai_chat", {
          request: {
            endpointUrl: prefs.endpointUrl || "http://127.0.0.1:11434",
            model: prefs.model || "qwen2.5vl:7b",
            systemPrompt: "Transcribe ONLY the verbatim property legal description text from this deed or survey image. Preserve all bearings, degrees, minutes, seconds, distances, units, sections, townships, and ranges exactly. Do not add commentary.",
            userPrompt: "Extract the legal description verbatim.",
            imageDataUrl: dataUrl
          }
        });
        const extracted = String((llmRes && (llmRes.reply || llmRes.text)) || "").trim();
        if (extracted) {
          return {
            ok: true,
            kind: "image_vision",
            fileName,
            pageCount: 1,
            extracted,
            dataUrl,
            message: `Extracted legal description from ${fileName}. Verify the preview & call table before applying.`
          };
        }
      } catch (err) {
        return {
          ok: false,
          reason: "vision_error",
          fileName,
          pageCount: 1,
          extracted: "",
          dataUrl,
          error: String(err),
          message: `Photo loaded (${fileName}), but local AI vision returned an error. Paste or type the calls below.`
        };
      }
    }
    return {
      ok: false,
      reason: "offline_no_vision",
      fileName,
      pageCount: 1,
      extracted: "",
      dataUrl,
      message: `Loaded ${fileName}. Connect a local Vision model in Settings → Local AI to auto-transcribe photos offline, or type/paste the deed text below.`
    };
  }

  async function scanDeedPhotoUI(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return null;
    _deedState.scanImageName = file.name || "deed-document";
    _deedState.scanStatus = `Reading ${_deedState.scanImageName}…`;
    _refreshDeedCardInPlace();

    const outcome = await extractDeedTextFromFile(file);
    if (outcome.dataUrl) _deedState.scanImageDataUrl = outcome.dataUrl;
    _deedState.scanStatus = outcome.message || "";
    if (outcome.ok && outcome.extracted) {
      _deedState.rawText = outcome.extracted;
      _deedState.manualCalls = null;
      _deedState.parsed = parseLegalDescriptionText(outcome.extracted);
      const ta = typeof document !== "undefined" ? document.querySelector("#deed-text-input") : null;
      if (ta) ta.value = outcome.extracted;
    }
    _refreshDeedCardInPlace();
    if (inputEl) inputEl.value = "";
    return outcome;
  }

  function applyDeedToActivePropertyUI() {
    const r = _dpRoot();
    const res = _getActiveDeedResult();
    const trav = res && res.traverse;
    if (!trav || !Array.isArray(trav.localPoints) || trav.localPoints.length < 3) {
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Incomplete Boundary", "Need at least 3 survey calls (or a valid PLSS description) to generate a parcel map.", { hideFileActions: true, urgent: true });
      }
      return { ok: false };
    }

    const prevProf = typeof r.getActivePropertyProfile === "function"
      ? JSON.parse(JSON.stringify(r.getActivePropertyProfile()))
      : null;
    const prevFeats = typeof r.getPropertySiteFeaturesList === "function"
      ? JSON.parse(JSON.stringify(r.getPropertySiteFeaturesList()))
      : [];

    const deedFeat = {
      id: "DEED-BOUNDARY-MAIN",
      name: "Deed Parcel Boundary",
      kind: "Parcel Boundary (Deed)",
      xFt: Number((trav.lotWidthFt * 0.5).toFixed(1)),
      yFt: Number((trav.lotDepthFt * 0.5).toFixed(1)),
      widthFt: Number(trav.spanWFt.toFixed(1)),
      lengthFt: Number(trav.spanNFt.toFixed(1)),
      points: trav.localPoints,
      dimsOrQty: `${trav.acreage.toFixed(2)} ac · ${Math.round(trav.perimeterFt)}' perim`,
      location: `${Math.round(trav.spanWFt)}' × ${Math.round(trav.spanNFt)}'`,
      status: trav.closureStatus === "closed" ? "Deed Closed" : "Needs Review",
      notes: res.summary
    };

    const nextFeats = [
      ...prevFeats.filter((f) => f && f.id !== "DEED-BOUNDARY-MAIN"),
      deedFeat
    ];

    const nextProf = prevProf
      ? {
          ...prevProf,
          lotWidthFt: trav.lotWidthFt,
          lotDepthFt: trav.lotDepthFt,
          acreage: trav.acreage,
          legalDescription: _deedState.rawText.trim() || prevProf.legalDescription || ""
        }
      : null;

    if (nextProf && typeof r.setActivePropertyProfile === "function") {
      r.setActivePropertyProfile(nextProf, true);
    }
    if (typeof r.savePropertySiteFeaturesList === "function") {
      r.savePropertySiteFeaturesList(nextFeats, true);
    } else {
      r.__activePropertySiteFeatures = nextFeats;
    }

    if (typeof r.pushGlobalUndo === "function") {
      r.pushGlobalUndo({
        label: "Generated Base Parcel from Deed",
        undo: () => {
          if (prevProf && typeof r.setActivePropertyProfile === "function") r.setActivePropertyProfile(prevProf, true);
          if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(prevFeats, true);
          if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
        },
        redo: () => {
          if (nextProf && typeof r.setActivePropertyProfile === "function") r.setActivePropertyProfile(nextProf, true);
          if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(nextFeats, true);
          if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
        }
      });
    }

    if (typeof r.sceneDirty !== "undefined") r.sceneDirty = true;
    if (typeof r.requestRender === "function") r.requestRender();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(
        "Base Parcel Map Generated",
        `Created ${trav.acreage.toFixed(2)} ac parcel (${trav.lotWidthFt}' × ${trav.lotDepthFt}' lot) with orange survey boundary in 3D.`,
        { hideFileActions: true }
      );
    }
    return {
      ok: true,
      lotWidthFt: trav.lotWidthFt,
      lotDepthFt: trav.lotDepthFt,
      acreage: trav.acreage,
      closureErrorFt: trav.closureErrorFt,
      featureId: deedFeat.id
    };
  }

  function renderDeedImporterCardHtml(prof) {
    _ensureDeedState(prof);
    const res = _getActiveDeedResult();
    const canApply = res.traverse && res.traverse.localPoints.length >= 3;
    return `
      <div class="pc-set-card">
        <div class="pc-card-body">
        <div class="pc-set-row-head">
          <div class="pc-set-text">
            <div class="pc-set-label">Draw from your deed</div>
            <p class="pc-set-desc">Paste the legal description from your deed (metes and bounds, or a section description such as S 1/2 of NE 1/4), or scan a photo or PDF of it. The boundary is calculated from the survey calls, never guessed.</p>
          </div>
        </div>

        <div class="pc-group-actions">
          <button type="button" class="btn-secondary" onclick="document.getElementById('deed-photo-input').click()">Scan deed photo or PDF</button><input id="deed-photo-input" type="file" accept="image/*,.pdf,application/pdf" style="display:none;" aria-label="Deed photo or PDF to scan" onchange="scanDeedPhotoUI(this)" />
          <button type="button" class="pc-btn-ghost" onclick="loadSampleDeedUI('metes')">Try sample: metes and bounds</button>
          <button type="button" class="pc-btn-ghost" onclick="loadSampleDeedUI('plss')">Try sample: 20-acre section</button>
          <button type="button" class="pc-btn-ghost" onclick="loadSampleDeedUI('clear')">Clear</button>
        </div>

        <div id="deed-scan-status" class="equip-meta" style="min-height:14px;">${_dpEsc(_deedState.scanStatus || "")}</div>

        <label class="pc-field">Deed / legal description text
          <textarea id="deed-text-input" class="build-input" rows="4" style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12px; resize:vertical;" placeholder="Example: Commencing at ... Point of Beginning; thence N 89° 45' 12&quot; E, 660 ft; thence S 00° 14' 48&quot; E, 330 ft..." oninput="onDeedTextInputChangeUI(this.value)">${_dpEsc(_deedState.rawText)}</textarea>
        </label>

        <div id="deed-parse-status" class="equip-meta" style="font-weight:600; color:var(--foreground);">${_dpEsc(res.summary)}</div>

        <div id="deed-lotblock-box" class="pc-set-callout" style="display:${res.kind === "lot_and_block" ? "flex" : "none"}; gap:8px; flex-wrap:wrap; align-items:center;">
          <span>Subdivision lot-and-block deeds don't list corner lengths. Trace your lot over an aerial image or import a parcel GPS file instead.</span>
          <button type="button" class="btn-secondary" onclick="openSatCalibratorModal()">Trace over satellite</button>
          <button type="button" class="btn-secondary" onclick="const inp=document.querySelector('input[onchange*=&quot;triggerGisFileImportUI&quot;]'); if(inp) inp.click(); else setPropertyHubTab('land', 'features');">Import GPS file</button>
        </div>

        <div style="display:grid; grid-template-columns:minmax(260px, 1fr) minmax(280px, 1.15fr); gap:10px; align-items:start;">
          <div style="display:flex; flex-direction:column; gap:6px;">
            <div id="deed-preview-box">${buildDeedPreviewSvg(res.traverse)}</div>
            <div id="deed-metrics-row" style="display:flex; flex-wrap:wrap; gap:5px;">${_renderDeedMetricsHtml(res.traverse)}</div>
          </div>

          <div style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:var(--pc-fs-sm);">Survey calls (editable)</strong>
              <button type="button" class="pc-btn-ghost" onclick="addDeedCallRowUI()">Add call</button>
            </div>
            <div style="border:1px solid var(--border); border-radius:7px; overflow-x:auto;">
              <table class="cmp-table" style="margin-top:0;">
                <thead><tr><th>Bearing</th><th>Distance</th><th>Unit</th><th></th></tr></thead>
                <tbody id="deed-call-tbody">${_renderDeedCallRowsHtml(res.calls)}</tbody>
              </table>
            </div>
          </div>
        </div>

        </div>
        <div class="pc-card-foot">
          <button id="btn-deed-apply" type="button" class="btn-primary" ${canApply ? "" : "disabled"} onclick="applyDeedToActivePropertyUI()">Apply boundary to land</button>
        </div>
      </div>`;
  }

  const api = {
    convertSurveyDistanceToFeet,
    parseBearingToAzimuthDeg,
    parseMetesAndBoundsCalls,
    parsePlssAliquotDescription,
    detectLotAndBlockDescription,
    computeTraverseFromCalls,
    parseLegalDescriptionText,
    buildDeedPreviewSvg,
    extractPdfDeedContent,
    extractDeedTextFromFile,
    renderDeedImporterCardHtml,
    onDeedTextInputChangeUI,
    loadSampleDeedUI,
    updateDeedCallRowUI,
    addDeedCallRowUI,
    deleteDeedCallRowUI,
    scanDeedPhotoUI,
    applyDeedToActivePropertyUI
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcDeedParserApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcDeedParserApi = api;
  }
})();
