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
      const mx = (sx(e0) + sx(e1)) * 0.5;
      const my = (sy(n0) + sy(n1)) * 0.5;
      edgeLabels.push(`<text x="${mx.toFixed(1)}" y="${(my - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--foreground)">${Math.round(len)}'</text>`);
    }

    const lastPt = traverse.vertices[traverse.vertices.length - 1];
    const gapLine = traverse.closureErrorFt > 1.0
      ? `<line x1="${sx(lastPt[0]).toFixed(1)}" y1="${sy(lastPt[1]).toFixed(1)}" x2="${sx(0).toFixed(1)}" y2="${sy(0).toFixed(1)}" stroke="#dc2626" stroke-width="2" stroke-dasharray="5,3"/>`
      : "";

    const dots = corners.slice(0, -1).map(([e, n], idx) => (
      `<circle cx="${sx(e).toFixed(1)}" cy="${sy(n).toFixed(1)}" r="${idx === 0 ? 4.5 : 3}" fill="${idx === 0 ? "#16a34a" : "#f97316"}" stroke="#ffffff" stroke-width="1"/>`
    )).join("");

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" style="display:block; background:var(--background); border:1px solid var(--border); border-radius:8px;">
      <g transform="translate(${width - 26}, 24)">
        <polygon points="0,-12 5,4 0,1 -5,4" fill="#0f172a" stroke="var(--foreground)" stroke-width="0.6"/>
        <text y="-14" text-anchor="middle" font-size="8.5" font-weight="700" fill="var(--foreground)">N</text>
      </g>
      <polygon points="${polyPts}" fill="rgba(249,115,22,0.16)" stroke="#f97316" stroke-width="2.2" stroke-linejoin="round"/>
      ${gapLine}
      ${dots}
      <text x="${(sx(0) + 7).toFixed(1)}" y="${(sy(0) + 4).toFixed(1)}" font-size="9.5" font-weight="700" fill="#15803d">POB</text>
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
      return `<span class="gap-chip">No closed polygon yet</span>`;
    }
    const cLabel = trav.closureStatus === "closed"
      ? `Closed (${trav.closureErrorFt.toFixed(2)}')`
      : (trav.closureStatus === "minor_gap" ? `Minor Gap (${trav.closureErrorFt.toFixed(2)}')` : `Check Calls (${trav.closureErrorFt.toFixed(2)}' gap)`);
    const cCol = trav.closureStatus === "closed" ? "#15803d" : (trav.closureStatus === "minor_gap" ? "#b45309" : "#dc2626");
    return `
      <span class="gap-chip"><strong>Area:</strong> ${trav.acreage.toFixed(2)} ac (${trav.areaSqFt.toLocaleString()} sq ft)</span>
      <span class="gap-chip"><strong>Span:</strong> ${Math.round(trav.spanWFt).toLocaleString()}' × ${Math.round(trav.spanNFt).toLocaleString()}'</span>
      <span class="gap-chip"><strong>Perim:</strong> ${Math.round(trav.perimeterFt).toLocaleString()}'</span>
      <span class="gap-chip" style="border-color:${cCol}; color:${cCol}; font-weight:700;">${cLabel}</span>`;
  }

  function _renderDeedCallRowsHtml(calls) {
    const list = Array.isArray(calls) ? calls : [];
    if (!list.length) {
      return `<tr><td colspan="4" class="equip-meta" style="padding:8px; text-align:center;">No survey calls yet. Paste a deed, load a sample, or click <strong>+ Add Call</strong>.</td></tr>`;
    }
    return list.map((c, idx) => `
      <tr>
        <td style="padding:4px;"><input type="text" class="build-input" style="min-height:30px; padding:4px 7px; font-size:12px;" value="${_dpEsc(c.bearing)}" onchange="updateDeedCallRowUI(${idx}, 'bearing', this.value)" /></td>
        <td style="padding:4px; width:82px;"><input type="number" step="0.01" class="build-input" style="min-height:30px; padding:4px 7px; font-size:12px;" value="${_dpEsc(c.distance)}" onchange="updateDeedCallRowUI(${idx}, 'distance', this.value)" /></td>
        <td style="padding:4px; width:82px;">
          <select class="build-select" style="min-height:30px; padding:4px 6px; font-size:12px;" onchange="updateDeedCallRowUI(${idx}, 'unit', this.value)">
            ${["ft", "rods", "chains", "links", "m", "yd"].map((u) => `<option value="${u}" ${_canonicalUnitSelectValue(c.unit) === u ? "selected" : ""}>${u}</option>`).join("")}
          </select>
        </td>
        <td style="padding:4px; width:28px; text-align:center;"><button type="button" class="ot-chip" style="padding:2px 6px;" title="Remove call" onclick="deleteDeedCallRowUI(${idx})">&times;</button></td>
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

  async function scanDeedPhotoUI(inputEl) {
    const r = _dpRoot();
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || typeof FileReader === "undefined") return null;
    _deedState.scanImageName = file.name || "deed-photo.jpg";
    _deedState.scanStatus = `Reading ${_deedState.scanImageName}…`;
    _refreshDeedCardInPlace();

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result || "");
        _deedState.scanImageDataUrl = dataUrl;
        const hasTauri = Boolean(r.__TAURI__ && r.__TAURI__.core && typeof r.__TAURI__.core.invoke === "function");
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
              _deedState.rawText = extracted;
              _deedState.manualCalls = null;
              _deedState.parsed = parseLegalDescriptionText(extracted);
              _deedState.scanStatus = `Extracted legal description from ${_deedState.scanImageName}. Verify the preview & call table before applying.`;
              const ta = typeof document !== "undefined" ? document.querySelector("#deed-text-input") : null;
              if (ta) ta.value = extracted;
              _refreshDeedCardInPlace();
              if (inputEl) inputEl.value = "";
              resolve({ ok: true, extracted });
              return;
            }
          } catch (err) {
            _deedState.scanStatus = `Photo loaded (${_deedState.scanImageName}), but local AI vision returned an error. Paste or type the calls below.`;
            _refreshDeedCardInPlace();
            if (inputEl) inputEl.value = "";
            resolve({ ok: false, error: String(err) });
            return;
          }
        }
        _deedState.scanStatus = `Loaded ${_deedState.scanImageName}. Connect a local Vision model in Settings → Local AI to auto-transcribe photos offline, or type/paste the deed text below.`;
        _refreshDeedCardInPlace();
        if (inputEl) inputEl.value = "";
        resolve({ ok: false, reason: "offline_no_vision" });
      };
      reader.readAsDataURL(file);
    });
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
      <div class="insp-card" style="margin:0; padding:12px; border-color:rgba(249,115,22,0.45); display:flex; flex-direction:column; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
          <div>
            <strong style="font-size:13.5px;">Legal Description to Base Parcel Map</strong>
            <div class="equip-meta">Paste a Metes &amp; Bounds deed, a PLSS aliquot description (e.g., S 1/2 of NE 1/4), or scan a photo of your deed to generate your 3D parcel boundary.</div>
          </div>
          <span class="gap-chip">Survey Math</span>
        </div>

        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <label class="ot-chip" data-active="true" style="cursor:pointer;">Scan Deed Photo<input id="deed-photo-input" type="file" accept="image/*" style="display:none;" onchange="scanDeedPhotoUI(this)" /></label>
          <button type="button" class="ot-chip" onclick="loadSampleDeedUI('metes')">Sample Metes &amp; Bounds</button>
          <button type="button" class="ot-chip" onclick="loadSampleDeedUI('plss')">Sample PLSS (20 ac)</button>
          <button type="button" class="ot-chip" onclick="loadSampleDeedUI('clear')">Clear</button>
        </div>

        <div id="deed-scan-status" class="equip-meta" style="min-height:14px;">${_dpEsc(_deedState.scanStatus || "")}</div>

        <label class="pc-field">Deed / Legal Description Text
          <textarea id="deed-text-input" class="build-input" rows="4" style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12px; resize:vertical;" placeholder="Example: Commencing at ... Point of Beginning; thence N 89° 45' 12&quot; E, 660 ft; thence S 00° 14' 48&quot; E, 330 ft..." oninput="onDeedTextInputChangeUI(this.value)">${_dpEsc(_deedState.rawText)}</textarea>
        </label>

        <div id="deed-parse-status" class="equip-meta" style="font-weight:600; color:var(--foreground);">${_dpEsc(res.summary)}</div>

        <div id="deed-lotblock-box" style="display:${res.kind === "lot_and_block" ? "flex" : "none"}; gap:8px; flex-wrap:wrap; align-items:center; padding:8px 10px; border-radius:7px; border:1px solid #f59e0b; background:rgba(245,158,11,0.12);">
          <span style="font-size:12px;">Subdivision Lot &amp; Block deeds don't list corner lengths. Trace your lot over aerial imagery or import your county parcel GIS file:</span>
          <button type="button" class="ot-chip" data-active="true" onclick="openSatCalibratorModal()">Trace Over Satellite</button>
          <button type="button" class="ot-chip" onclick="setPropertyHubTab('switch')">Import GeoJSON / KML</button>
        </div>

        <div style="display:grid; grid-template-columns:minmax(260px, 1fr) minmax(280px, 1.15fr); gap:10px; align-items:start;">
          <div style="display:flex; flex-direction:column; gap:6px;">
            <div id="deed-preview-box">${buildDeedPreviewSvg(res.traverse)}</div>
            <div id="deed-metrics-row" style="display:flex; flex-wrap:wrap; gap:5px;">${_renderDeedMetricsHtml(res.traverse)}</div>
          </div>

          <div style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:12px;">Parsed Survey Calls (Editable)</strong>
              <button type="button" class="ot-chip" onclick="addDeedCallRowUI()">+ Add Call</button>
            </div>
            <div style="max-height:210px; overflow-y:auto; border:1px solid var(--border); border-radius:7px;">
              <table class="cmp-table" style="margin-top:0;">
                <thead><tr><th>Bearing</th><th>Distance</th><th>Unit</th><th></th></tr></thead>
                <tbody id="deed-call-tbody">${_renderDeedCallRowsHtml(res.calls)}</tbody>
              </table>
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:8px; padding-top:4px; border-top:1px solid var(--border);">
          <button id="btn-deed-apply" type="button" class="btn-primary" ${canApply ? "" : "disabled"} onclick="applyDeedToActivePropertyUI()">Generate Base Parcel Map</button>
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
