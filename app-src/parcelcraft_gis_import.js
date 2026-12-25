// =========================================================================
// PARCELCRAFT v5.6.0 — ADDRESS / LAT-LON LOOKUP & GEOJSON / KML / GPX IMPORT
// Offline-safe coordinate lookup, latitude-derived climate defaults, Web
// Mercator aerial scale math, and pure GeoJSON / KML / GPX importers.
// =========================================================================

(function () {
  "use strict";

  function _giRoot() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function _giEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  function parseLatLonInput(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    const m = s.match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/);
    if (!m) return null;
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
  }

  function deriveClimateFromLatitude(lat) {
    const a = Math.abs(Number(lat) || 0);
    if (a >= 44) {
      return { snowLoadPsf: 50, frostDepthIn: 42, frostFreeStartMonth: 5, frostFreeEndMonth: 9 };
    }
    if (a >= 38) {
      return { snowLoadPsf: 30, frostDepthIn: 30, frostFreeStartMonth: 4, frostFreeEndMonth: 10 };
    }
    if (a >= 32) {
      return { snowLoadPsf: 15, frostDepthIn: 18, frostFreeStartMonth: 3, frostFreeEndMonth: 11 };
    }
    return { snowLoadPsf: 5, frostDepthIn: 6, frostFreeStartMonth: 2, frostFreeEndMonth: 12 };
  }

  function computeWebMercatorFeetPerPixel(lat, zoom = 18) {
    const rad = (Number(lat || 0) * Math.PI) / 180;
    const mPerPx = (156543.03392 * Math.cos(rad)) / Math.pow(2, Number(zoom || 18));
    return Number((mPerPx * 3.28084).toFixed(4));
  }

  function _cleanCoordPairs(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      if (!Array.isArray(c) || c.length < 2) continue;
      const lon = Number(c[0]);
      const lat = Number(c[1]);
      if (Number.isFinite(lon) && Number.isFinite(lat)) out.push([lon, lat]);
    }
    return out;
  }

  function _extractGeoJsonGeometry(geom, name, out) {
    if (!geom || typeof geom !== "object") return;
    const t = String(geom.type || "");
    if (t === "Point") {
      const c = _cleanCoordPairs([geom.coordinates]);
      if (c.length) out.push({ name: name || "Waypoint", geomType: "point", coords: c });
    } else if (t === "LineString") {
      const c = _cleanCoordPairs(geom.coordinates);
      if (c.length >= 2) out.push({ name: name || "Path / Fence", geomType: "line", coords: c });
    } else if (t === "Polygon" && Array.isArray(geom.coordinates) && geom.coordinates[0]) {
      const c = _cleanCoordPairs(geom.coordinates[0]);
      if (c.length >= 3) out.push({ name: name || "Parcel / Zone", geomType: "polygon", coords: c });
    } else if (t === "MultiPolygon" && Array.isArray(geom.coordinates)) {
      geom.coordinates.forEach((poly, idx) => {
        if (Array.isArray(poly) && poly[0]) {
          const c = _cleanCoordPairs(poly[0]);
          if (c.length >= 3) out.push({ name: `${name || "Parcel"} ${idx + 1}`, geomType: "polygon", coords: c });
        }
      });
    } else if (t === "GeometryCollection" && Array.isArray(geom.geometries)) {
      geom.geometries.forEach((g) => _extractGeoJsonGeometry(g, name, out));
    }
  }

  function _parseKmlCoordsBlock(raw) {
    const out = [];
    String(raw || "").trim().split(/\s+/).forEach((tok) => {
      const parts = tok.split(",");
      if (parts.length < 2) return;
      const lon = Number(parts[0]);
      const lat = Number(parts[1]);
      if (Number.isFinite(lon) && Number.isFinite(lat)) out.push([lon, lat]);
    });
    return out;
  }

  function parseGisTextToFeatures(text, filename = "") {
    const raw = String(text || "").trim();
    const fn = String(filename || "").toLowerCase();
    if (!raw) return { format: "unknown", features: [] };

    if (raw.startsWith("{") || fn.endsWith(".geojson") || fn.endsWith(".json")) {
      let obj;
      try { obj = JSON.parse(raw); } catch (_) { return { format: "geojson", features: [] }; }
      const features = [];
      if (obj.type === "FeatureCollection" && Array.isArray(obj.features)) {
        obj.features.forEach((f, idx) => {
          const nm = (f && f.properties && (f.properties.name || f.properties.title || f.properties.label)) || `Feature ${idx + 1}`;
          _extractGeoJsonGeometry(f && f.geometry, String(nm), features);
        });
      } else if (obj.type === "Feature") {
        const nm = (obj.properties && (obj.properties.name || obj.properties.title)) || "Imported Feature";
        _extractGeoJsonGeometry(obj.geometry, String(nm), features);
      } else {
        _extractGeoJsonGeometry(obj, "Imported Geometry", features);
      }
      return { format: "geojson", features };
    }

    if (raw.includes("<kml") || fn.endsWith(".kml")) {
      const features = [];
      const pmRe = /<Placemark[\s\S]*?<\/Placemark>/gi;
      const blocks = raw.match(pmRe) || [raw];
      blocks.forEach((blk, idx) => {
        const nameM = blk.match(/<name[^>]*>([\s\S]*?)<\/name>/i);
        const nm = nameM ? nameM[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim() : `KML Feature ${idx + 1}`;
        const coordBlocks = [...blk.matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)];
        const geomType = /<Polygon/i.test(blk) ? "polygon" : (/<LineString/i.test(blk) ? "line" : "point");
        coordBlocks.forEach((m) => {
          const coords = _parseKmlCoordsBlock(m[1]);
          if (coords.length) features.push({ name: nm, geomType, coords });
        });
      });
      return { format: "kml", features };
    }

    if (raw.includes("<gpx") || fn.endsWith(".gpx")) {
      const features = [];
      const parsePts = (chunk, tagName) => {
        const pts = [];
        const re = new RegExp(`<${tagName}\\b([^>]*)>`, "gi");
        let m;
        while ((m = re.exec(chunk)) !== null) {
          const attrs = m[1];
          const latM = attrs.match(/\blat=["']([+-]?\d+(?:\.\d+)?)["']/i);
          const lonM = attrs.match(/\blon=["']([+-]?\d+(?:\.\d+)?)["']/i);
          if (latM && lonM) pts.push([Number(lonM[1]), Number(latM[1])]);
        }
        return pts;
      };
      const trkMatches = [...raw.matchAll(/<(trk|rte)\b[\s\S]*?<\/\1>/gi)];
      trkMatches.forEach((tm, idx) => {
        const blk = tm[0];
        const tag = tm[1].toLowerCase() === "rte" ? "rtept" : "trkpt";
        const nameM = blk.match(/<name[^>]*>([\s\S]*?)<\/name>/i);
        const nm = nameM ? nameM[1].trim() : `GPS Track ${idx + 1}`;
        const coords = parsePts(blk, tag);
        if (coords.length >= 2) {
          const first = coords[0];
          const last = coords[coords.length - 1];
          const closed = coords.length >= 4 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.0001;
          features.push({ name: nm, geomType: closed ? "polygon" : "line", coords });
        }
      });
      const wptMatches = [...raw.matchAll(/<wpt\b([^>]*)>([\s\S]*?)<\/wpt>/gi)];
      wptMatches.forEach((wm, idx) => {
        const attrs = wm[1];
        const body = wm[2];
        const latM = attrs.match(/\blat=["']([+-]?\d+(?:\.\d+)?)["']/i);
        const lonM = attrs.match(/\blon=["']([+-]?\d+(?:\.\d+)?)["']/i);
        const nameM = body.match(/<name[^>]*>([\s\S]*?)<\/name>/i);
        if (latM && lonM) {
          features.push({
            name: nameM ? nameM[1].trim() : `Waypoint ${idx + 1}`,
            geomType: "point",
            coords: [[Number(lonM[1]), Number(latM[1])]]
          });
        }
      });
      return { format: "gpx", features };
    }

    return { format: "unknown", features: [] };
  }

  function _ellipsoidalRadiiFtPerRad(latDeg) {
    const phi = (Number(latDeg || 0) * Math.PI) / 180;
    const sinP = Math.sin(phi);
    const e2 = 0.0066943799901413165;
    const a = 6378137.0;
    const denom = Math.max(1e-12, 1.0 - e2 * sinP * sinP);
    const sq = Math.sqrt(denom);
    const N = a / sq;
    const M = (a * (1.0 - e2)) / (denom * sq);
    return {
      ftPerRadLat: M / 0.3048,
      ftPerRadLon: (N * Math.max(1e-9, Math.cos(phi))) / 0.3048
    };
  }

  function projectWgs84FeaturesToLocalFeet(features, options = {}) {
    const r = _giRoot();
    const list = Array.isArray(features) ? features : [];
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
    list.forEach((f) => {
      (f.coords || []).forEach(([lon, lat]) => {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      });
    });
    if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) {
      return { lotWidthFt: 200, lotDepthFt: 200, acreage: 0.92, centerLat: 0, centerLon: 0, originLat: null, originLon: null, crsEpsg: "EPSG:4326", siteFeatures: [] };
    }
    const centerLat = 0.5 * (minLat + maxLat);
    const centerLon = 0.5 * (minLon + maxLon);
    const pad = Number(options.padFt !== undefined ? options.padFt : 15);
    const declDeg = Number(options.northDeclinationDeg || 0);

    let originLat, originLon;
    if (typeof r.computeAnchorFromBoundingBoxWgs84 === "function") {
      const anc = r.computeAnchorFromBoundingBoxWgs84(minLat, maxLon, pad, declDeg);
      originLat = anc.lat;
      originLon = anc.lon;
    } else {
      const rad = _ellipsoidalRadiiFtPerRad(centerLat);
      originLat = Number((minLat - ((pad / rad.ftPerRadLat) * 180) / Math.PI).toFixed(9));
      originLon = Number((maxLon + ((pad / rad.ftPerRadLon) * 180) / Math.PI).toFixed(9));
    }
    const anchor = { originLat, originLon, northDeclinationDeg: declDeg, crsEpsg: "EPSG:4326" };

    const toLocalPt = (lon, lat) => {
      if (typeof r.wgs84ToLocalFeet === "function") {
        const pt = r.wgs84ToLocalFeet(lat, lon, anchor);
        return { w: Number(pt.w.toFixed(3)), n: Number(pt.n.toFixed(3)) };
      }
      const rad = _ellipsoidalRadiiFtPerRad(0.5 * (originLat + lat));
      const dNorth = (((lat - originLat) * Math.PI) / 180) * rad.ftPerRadLat;
      const dEast = (((lon - originLon) * Math.PI) / 180) * rad.ftPerRadLon;
      return { w: Number((-dEast).toFixed(3)), n: Number(dNorth.toFixed(3)) };
    };

    const nwCorner = toLocalPt(minLon, maxLat);
    const rawW = Math.max(40, nwCorner.w - pad);
    const rawD = Math.max(40, nwCorner.n - pad);
    const lotWidthFt = Math.max(80, Math.round(rawW + pad * 2));
    const lotDepthFt = Math.max(80, Math.round(rawD + pad * 2));
    const acreage = Number(((lotWidthFt * lotDepthFt) / 43560).toFixed(2));
    const stamp = Date.now().toString(36).toUpperCase();

    const siteFeatures = list.map((f, idx) => {
      const localPts = (f.coords || []).map(([lon, lat]) => toLocalPt(lon, lat));
      let sumW = 0, sumN = 0, pMinW = Infinity, pMaxW = -Infinity, pMinN = Infinity, pMaxN = -Infinity;
      localPts.forEach((p) => {
        sumW += p.w; sumN += p.n;
        if (p.w < pMinW) pMinW = p.w;
        if (p.w > pMaxW) pMaxW = p.w;
        if (p.n < pMinN) pMinN = p.n;
        if (p.n > pMaxN) pMaxN = p.n;
      });
      const cx = localPts.length ? sumW / localPts.length : lotWidthFt * 0.5;
      const cy = localPts.length ? sumN / localPts.length : lotDepthFt * 0.5;
      const isParcelPoly = f.geomType === "polygon" && /parcel|boundary|deed|\blot\b|property/i.test(String(f.name || ""));
      const kind = /well|septic|tank|lp|fuel/i.test(f.name)
        ? "Well / Septic / Tank"
        : (isParcelPoly ? "Parcel Boundary (GIS)" : (f.geomType === "line" ? "Paddock / Fence" : (f.geomType === "polygon" ? "Paddock / Fence" : "Soil / Legal / GIS")));
      let lenFt = 0;
      for (let i = 1; i < localPts.length; i++) {
        lenFt += Math.hypot(localPts[i].w - localPts[i - 1].w, localPts[i].n - localPts[i - 1].n);
      }
      return {
        id: `GIS-${stamp}-${idx + 1}`,
        name: String(f.name || `GIS Feature ${idx + 1}`),
        kind,
        xFt: Number(cx.toFixed(1)),
        yFt: Number(cy.toFixed(1)),
        widthFt: Number(Math.max(4, pMaxW - pMinW).toFixed(1)),
        lengthFt: Number(Math.max(4, pMaxN - pMinN).toFixed(1)),
        points: localPts,
        dimsOrQty: f.geomType === "point" ? "GPS Waypoint" : `${Math.round(lenFt)} ft (${f.geomType})`,
        location: `${centerLat.toFixed(4)}°, ${centerLon.toFixed(4)}°`,
        status: "Imported GIS"
      };
    });

    return {
      lotWidthFt,
      lotDepthFt,
      acreage,
      centerLat,
      centerLon,
      originLat,
      originLon,
      northDeclinationDeg: declDeg,
      crsEpsg: "EPSG:4326",
      siteFeatures
    };
  }

  function importGisTextToActiveProperty(text, filename = "import.geojson") {
    const r = _giRoot();
    const parsed = parseGisTextToFeatures(text, filename);
    if (!parsed.features.length) {
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Nothing Imported", `No GeoJSON, KML, or GPX features found in ${filename}.`, { hideFileActions: true, urgent: true });
      }
      return { ok: false, format: parsed.format, importedCount: 0 };
    }
    const proj = projectWgs84FeaturesToLocalFeet(parsed.features);
    const prevProf = typeof r.getActivePropertyProfile === "function"
      ? JSON.parse(JSON.stringify(r.getActivePropertyProfile()))
      : null;
    const prevFeats = typeof r.getPropertySiteFeaturesList === "function"
      ? JSON.parse(JSON.stringify(r.getPropertySiteFeaturesList()))
      : [];

    const nextFeats = [...prevFeats, ...proj.siteFeatures];
    if (typeof r.savePropertySiteFeaturesList === "function") {
      r.savePropertySiteFeaturesList(nextFeats, true);
    } else {
      r.__activePropertySiteFeatures = nextFeats;
    }

    if (prevProf && typeof r.setActivePropertyProfile === "function") {
      const clim = deriveClimateFromLatitude(proj.centerLat);
      r.setActivePropertyProfile({
        ...prevProf,
        latitudeDeg: Number(proj.centerLat.toFixed(5)),
        originLat: proj.originLat,
        originLon: proj.originLon,
        northDeclinationDeg: Number(prevProf.northDeclinationDeg || 0),
        crsEpsg: "EPSG:4326",
        lotWidthFt: Math.max(Number(prevProf.lotWidthFt || 0), proj.lotWidthFt),
        lotDepthFt: Math.max(Number(prevProf.lotDepthFt || 0), proj.lotDepthFt),
        acreage: Math.max(Number(prevProf.acreage || 0), proj.acreage),
        climateSnowPsf: prevProf.climateSnowPsf || clim.snowLoadPsf,
        climateFrostIn: prevProf.climateFrostIn || clim.frostDepthIn
      }, true);
    }

    if (typeof r.pushGlobalUndo === "function") {
      r.pushGlobalUndo({
        label: `Imported ${proj.siteFeatures.length} GIS feature(s)`,
        undo: () => {
          if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(prevFeats, true);
          if (prevProf && typeof r.setActivePropertyProfile === "function") r.setActivePropertyProfile(prevProf, true);
          if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
        },
        redo: () => {
          if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(nextFeats, true);
          if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
        }
      });
    }

    if (typeof r.sceneDirty !== "undefined") { r.sceneDirty = true; }
    if (typeof r.requestRender === "function") r.requestRender();
    if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("GIS Imported", `Added ${proj.siteFeatures.length} feature(s) from ${parsed.format.toUpperCase()} · ${proj.lotWidthFt}'×${proj.lotDepthFt}' (${proj.acreage} ac)`, { hideFileActions: true });
    }
    return { ok: true, format: parsed.format, importedCount: proj.siteFeatures.length, lotWidthFt: proj.lotWidthFt, lotDepthFt: proj.lotDepthFt, acreage: proj.acreage, originLat: proj.originLat, originLon: proj.originLon };
  }

  function importSampleGpxWalkUI() {
    const sampleGpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="ParcelCraft">
  <trk><name>Sample Pasture Fence</name><trkseg>
    <trkpt lat="44.7630" lon="-85.6210"></trkpt>
    <trkpt lat="44.7630" lon="-85.6203"></trkpt>
    <trkpt lat="44.7635" lon="-85.6203"></trkpt>
    <trkpt lat="44.7635" lon="-85.6210"></trkpt>
    <trkpt lat="44.7630" lon="-85.6210"></trkpt>
  </trkseg></trk>
  <wpt lat="44.7632" lon="-85.6208"><name>Sample Drilled Well</name></wpt>
  <wpt lat="44.7633" lon="-85.6204"><name>Sample Septic Drainfield</name></wpt>
</gpx>`;
    return importGisTextToActiveProperty(sampleGpx, "sample_pasture_walk.gpx");
  }

  async function lookupAddressOrCoordsUI(queryOverride) {
    const r = _giRoot();
    const inp = typeof document !== "undefined" ? document.querySelector("#gis-addr-input") : null;
    const statusEl = typeof document !== "undefined" ? document.querySelector("#gis-lookup-status") : null;
    const query = String(queryOverride !== undefined ? queryOverride : (inp ? inp.value : "")).trim();
    if (!query) {
      if (statusEl) statusEl.textContent = "Enter a street address or latitude, longitude (e.g., 44.7631, -85.6206).";
      return null;
    }

    let lat = null, lon = null, label = query;
    const direct = parseLatLonInput(query);
    if (direct) {
      lat = direct.lat;
      lon = direct.lon;
      label = `${lat.toFixed(4)}°, ${lon.toFixed(4)}°`;
    } else if (typeof fetch === "function") {
      if (statusEl) statusEl.textContent = "Looking up address…";
      try {
        const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`, {
          headers: { Accept: "application/json" }
        });
        const arr = await resp.json();
        if (Array.isArray(arr) && arr[0]) {
          lat = Number(arr[0].lat);
          lon = Number(arr[0].lon);
          label = String(arr[0].display_name || query).split(",").slice(0, 3).join(",");
        }
      } catch (_) {}
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      const msg = "Could not geocode offline. Try entering decimal coordinates like 44.7631, -85.6206.";
      if (statusEl) statusEl.textContent = msg;
      return null;
    }

    const clim = deriveClimateFromLatitude(lat);
    const ftPerPx18 = computeWebMercatorFeetPerPixel(lat, 18);
    if (typeof r.getActivePropertyProfile === "function" && typeof r.setActivePropertyProfile === "function") {
      const cur = r.getActivePropertyProfile();
      r.setActivePropertyProfile({
        ...cur,
        address: direct ? (cur.address || label) : label,
        latitudeDeg: Number(lat.toFixed(5)),
        originLat: Number(lat.toFixed(7)),
        originLon: Number(lon.toFixed(7)),
        crsEpsg: "EPSG:4326",
        climateSnowPsf: clim.snowLoadPsf,
        climateFrostIn: clim.frostDepthIn,
        frostFreeStartMonth: clim.frostFreeStartMonth,
        frostFreeEndMonth: clim.frostFreeEndMonth
      }, true);
    }
    const msg = `Applied ${label} · Snow ${clim.snowLoadPsf} psf · Frost ${clim.frostDepthIn}" · Aerial scale ${ftPerPx18} ft/px (z18)`;
    if (statusEl) statusEl.textContent = msg;
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Location Applied", msg, { hideFileActions: true });
    }
    return { lat, lon, label, climate: clim, ftPerPx18 };
  }

  function triggerGisFileImportUI(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || typeof FileReader === "undefined") return;
    const reader = new FileReader();
    reader.onload = () => {
      importGisTextToActiveProperty(String(reader.result || ""), file.name || "import.geojson");
      if (inputEl) inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderGisOnboardingCardHtml(prof) {
    const lat = Number((prof && prof.latitudeDeg) || 0);
    const status = lat
      ? `Current latitude ${lat.toFixed(4)}° · map scale at zoom 18: ${computeWebMercatorFeetPerPixel(lat, 18)} ft per pixel`
      : "Works offline with decimal coordinates, for example 44.7631, -85.6206.";
    return `
      <div class="pc-set-card">
        <div class="pc-set-row pc-set-row-stack">
          <div class="pc-set-text">
            <div class="pc-set-label"><label for="gis-addr-input">Look up location</label></div>
            <p class="pc-set-desc">Enter an address or coordinates to fill in snow load and frost depth for your area.</p>
          </div>
          <div class="pc-set-control pc-set-control-full">
            <input id="gis-addr-input" type="text" class="build-input" placeholder="Street address or lat, lon" value="" />
            <button type="button" class="btn-secondary" onclick="lookupAddressOrCoordsUI()">Look up</button>
          </div>
          <div id="gis-lookup-status" class="pc-set-desc" role="status">${status}</div>
        </div>
        <div class="pc-set-row pc-set-row-stack">
          <div class="pc-set-text">
            <div class="pc-set-label">Draw property boundary</div>
            <p class="pc-set-desc">Bring in a boundary from a GPS file (GeoJSON, KML, or GPX), type it from your deed, or trace it over a satellite image.</p>
          </div>
          <div class="pc-set-control pc-set-control-start">
            <button type="button" class="btn-secondary" onclick="this.nextElementSibling.click()">Import GPS file</button><input type="file" accept=".geojson,.json,.kml,.gpx" style="display:none;" aria-label="GPS file to import" onchange="triggerGisFileImportUI(this)" />
            <button type="button" class="btn-secondary" onclick="setPropertyHubTab('land', 'features'); setTimeout(() => { const el = document.querySelector('#deed-text-input'); if (el) { el.scrollIntoView({ block: 'nearest' }); el.focus(); } }, 30);">From legal description</button>
            <button type="button" class="btn-secondary" onclick="openSatCalibratorModal()">Trace over satellite</button>
            <button type="button" class="pc-btn-ghost" onclick="importSampleGpxWalkUI()">Try a sample fence walk</button>
          </div>
        </div>
      </div>`;
  }

  const api = {
    parseLatLonInput,
    deriveClimateFromLatitude,
    computeWebMercatorFeetPerPixel,
    parseGisTextToFeatures,
    projectWgs84FeaturesToLocalFeet,
    importGisTextToActiveProperty,
    importSampleGpxWalkUI,
    lookupAddressOrCoordsUI,
    triggerGisFileImportUI,
    renderGisOnboardingCardHtml
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcGisImportApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcGisImportApi = api;
  }
})();
