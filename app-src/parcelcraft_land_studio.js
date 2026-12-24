// =========================================================================
// PARCELCRAFT v5.7.0 — LAND STAMP LIBRARY & PERMIT SITE PLAN PDF EXPORTER
// Ready-made 1-click land stamps (barns, sheds, greenhouses, solar, fences,
// wells, septic) and true-scale printable County Permit Site Plan sheets.
// =========================================================================

(function () {
  "use strict";

  function _lsRoot() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function _lsEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  const LAND_STAMP_CATALOG = [
    { id: "pole-barn", type: "structure", name: "Pole Barn / Shop", category: "Barn", widthFt: 40, lengthFt: 60, eaveFt: 14, ridgeFt: 21, roofType: "gable", wallColor: "#991b1b", roofColor: "#cbd5e1", badge: "Building" },
    { id: "lean-to", type: "structure", name: "Lean-To Shed", category: "Shed", widthFt: 16, lengthFt: 28, eaveFt: 10, ridgeFt: 13, roofType: "shed", wallColor: "#475569", roofColor: "#334155", badge: "Building" },
    { id: "greenhouse", type: "structure", name: "Backyard Greenhouse", category: "Grounds", widthFt: 12, lengthFt: 20, eaveFt: 7, ridgeFt: 11, roofType: "gable", wallColor: "#0ea5e9", roofColor: "#e0f2fe", badge: "Building" },
    { id: "garage-2car", type: "structure", name: "Detached Garage", category: "Outbuildings", widthFt: 24, lengthFt: 28, eaveFt: 9, ridgeFt: 15, roofType: "gable", wallColor: "#cbd5e1", roofColor: "#334155", badge: "Building" },
    { id: "chicken-coop", type: "structure", name: "Chicken Coop / Run", category: "Outbuildings", widthFt: 10, lengthFt: 16, eaveFt: 6, ridgeFt: 8, roofType: "shed", wallColor: "#b45309", roofColor: "#1e293b", badge: "Building" },
    { id: "solar-array", type: "feature", name: "Ground-Mount Solar Array", kind: "Soil / Legal / GIS", widthFt: 24, lengthFt: 12, dimsOrQty: "24' × 12' · ~9.6 kW", badge: "Energy" },
    { id: "paddock", type: "feature", name: "Fenced Paddock", kind: "Paddock / Fence", widthFt: 80, lengthFt: 80, dimsOrQty: "80' × 80' · 320 LF fence", badge: "Fence" },
    { id: "windbreak", type: "feature", name: "Windbreak Tree Row", kind: "Forestry / Trees", widthFt: 100, lengthFt: 12, dimsOrQty: "100' evergreen row", badge: "Trees" },
    { id: "wellhead", type: "feature", name: "Drilled Wellhead", kind: "Well / Septic / Tank", widthFt: 6, lengthFt: 6, dimsOrQty: "6' × 6' · 50'/100' buffers", badge: "Water" },
    { id: "septic-field", type: "feature", name: "Septic Drainfield", kind: "Well / Septic / Tank", widthFt: 50, lengthFt: 20, dimsOrQty: "50' × 20' drainfield", badge: "Septic" }
  ];

  function quickDropLandStamp(stampId, xFt, yFt) {
    const r = _lsRoot();
    const stamp = LAND_STAMP_CATALOG.find((s) => s.id === stampId);
    if (!stamp) return null;
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : { lotWidthFt: 200, lotDepthFt: 200 };
    const cx = Number.isFinite(Number(xFt)) ? Number(xFt) : Math.round((prof.lotWidthFt || 200) * 0.5);
    const cy = Number.isFinite(Number(yFt)) ? Number(yFt) : Math.round((prof.lotDepthFt || 200) * 0.5);
    const uid = Date.now().toString(36).toUpperCase();

    if (stamp.type === "structure") {
      const prev = typeof r.getPropertyStructuresList === "function"
        ? JSON.parse(JSON.stringify(r.getPropertyStructuresList()))
        : (Array.isArray(r.__activePropertyStructures) ? r.__activePropertyStructures.slice() : []);
      const rec = {
        id: `STR-${uid}`,
        code: stamp.id.slice(0, 4).toUpperCase(),
        name: stamp.name,
        category: stamp.category,
        xFt: cx,
        yFt: cy,
        zFt: 0,
        widthFt: stamp.widthFt,
        lengthFt: stamp.lengthFt,
        eaveFt: stamp.eaveFt,
        ridgeFt: stamp.ridgeFt,
        rotDeg: 0,
        roofType: stamp.roofType,
        wallColor: stamp.wallColor,
        roofColor: stamp.roofColor,
        floorType: "slab",
        hasBasement: false,
        basementDepthFt: 0,
        notes: "Added from Land Stamp Library",
        metaJson: JSON.stringify({ grossSqFt: stamp.widthFt * stamp.lengthFt, confidence: "PLANNED" })
      };
      const next = [...prev, rec];
      const applyStructs = (arr) => {
        if (typeof r.setPropertyStructuresList === "function") r.setPropertyStructuresList(arr);
        else if (typeof r.savePropertyStructuresList === "function") r.savePropertyStructuresList(arr, true);
        else {
          r.__activePropertyStructures = arr;
          if (typeof r.syncParametricPropertyRegistries === "function" && typeof r.getActivePropertyProfile === "function") {
            r.syncParametricPropertyRegistries(r.getActivePropertyProfile(), arr);
          }
        }
        if (typeof r.persistActivePropertyStructures === "function") r.persistActivePropertyStructures(arr);
      };
      applyStructs(next);
      if (typeof r.pushGlobalUndo === "function") {
        r.pushGlobalUndo({
          label: `Added ${stamp.name}`,
          undo: () => { applyStructs(prev); },
          redo: () => { applyStructs(next); }
        });
      }
      if (typeof r.sceneDirty !== "undefined") r.sceneDirty = true;
      if (typeof r.requestRender === "function") r.requestRender();
      return rec;
    }

    const prevF = typeof r.getPropertySiteFeaturesList === "function"
      ? JSON.parse(JSON.stringify(r.getPropertySiteFeaturesList()))
      : (Array.isArray(r.__activePropertySiteFeatures) ? r.__activePropertySiteFeatures.slice() : []);
    const feat = {
      id: `SF-${uid}`,
      name: stamp.name,
      kind: stamp.kind,
      xFt: cx,
      yFt: cy,
      widthFt: stamp.widthFt,
      lengthFt: stamp.lengthFt,
      dimsOrQty: stamp.dimsOrQty,
      location: `${cx}' W, ${cy}' N`,
      status: "Planned"
    };
    const nextF = [...prevF, feat];
    if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(nextF, true);
    else r.__activePropertySiteFeatures = nextF;
    if (typeof r.pushGlobalUndo === "function") {
      r.pushGlobalUndo({
        label: `Added ${stamp.name}`,
        undo: () => { if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(prevF, true); },
        redo: () => { if (typeof r.savePropertySiteFeaturesList === "function") r.savePropertySiteFeaturesList(nextF, true); }
      });
    }
    if (typeof r.sceneDirty !== "undefined") r.sceneDirty = true;
    if (typeof r.requestRender === "function") r.requestRender();
    return feat;
  }

  function placeLandStampOn3D(stampId) {
    const r = _lsRoot();
    const stamp = LAND_STAMP_CATALOG.find((s) => s.id === stampId);
    if (!stamp) return false;
    if (typeof r.setActiveWorkspace === "function") r.setActiveWorkspace("3d");
    else if (typeof r.closePropertyHubModal === "function") r.closePropertyHubModal();
    if (typeof r.startMapPlacementMode === "function") {
      if (stamp.type === "structure") {
        r.startMapPlacementMode({
          kind: "structure",
          template: {
            id: "",
            code: "",
            name: stamp.name,
            category: stamp.category,
            widthFt: stamp.widthFt,
            lengthFt: stamp.lengthFt,
            eaveFt: stamp.eaveFt,
            ridgeFt: stamp.ridgeFt,
            roofType: stamp.roofType,
            wallColor: stamp.wallColor,
            roofColor: stamp.roofColor
          }
        });
      } else {
        r.startMapPlacementMode({
          kind: "siteFeature",
          template: {
            id: "",
            name: stamp.name,
            kind: stamp.kind,
            widthFt: stamp.widthFt,
            lengthFt: stamp.lengthFt,
            dimsOrQty: stamp.dimsOrQty
          }
        });
      }
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Click 3D Land to Place", `${stamp.name} (${stamp.widthFt}' × ${stamp.lengthFt}') — press R to rotate, Esc to cancel.`, { hideFileActions: true });
      }
      return true;
    }
    const created = quickDropLandStamp(stampId);
    if (typeof r.showDesktopToast === "function" && created) {
      r.showDesktopToast("Stamp Added", `${stamp.name} placed on parcel.`, { hideFileActions: true });
    }
    return Boolean(created);
  }

  function buildPermitSitePlanHtml() {
    const r = _lsRoot();
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : { name: "My Property", lotWidthFt: 200, lotDepthFt: 200 };
    const structs = typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : (Array.isArray(r.__activePropertyStructures) ? r.__activePropertyStructures : []);
    const feats = typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : (Array.isArray(r.__activePropertySiteFeatures) ? r.__activePropertySiteFeatures : []);
    const lotW = Math.max(40, Number(prof.lotWidthFt || 200));
    const lotD = Math.max(40, Number(prof.lotDepthFt || 200));
    const sbCfg = typeof r.parseSetbackConfig === "function" ? r.parseSetbackConfig(prof) : { frontFt: 30, sideFt: 15, rearFt: 15, wellSepticFt: 50, wellAdvisoryFt: 100 };
    const sbEval = typeof r.evaluateSetbackAndBufferConflicts === "function"
      ? r.evaluateSetbackAndBufferConflicts(prof, structs, feats)
      : { conflicts: [], wells: [], septics: [], parcelPolygon: [], setbackPolygon: [], hasCustomPolygon: false };
    const lotArea = Math.round(Number(sbEval.parcelAreaSqFt) > 0 ? Number(sbEval.parcelAreaSqFt) : (lotW * lotD));
    const buildableArea = Math.round(Number(sbEval.buildableAreaSqFt) > 0
      ? Number(sbEval.buildableAreaSqFt)
      : (Math.max(0, lotW - sbCfg.sideFt * 2) * Math.max(0, lotD - sbCfg.frontFt - sbCfg.rearFt)));

    const svgW = 680, svgH = 420, pad = 42;
    const scale = Math.min((svgW - pad * 2) / lotW, (svgH - pad * 2) / lotD);
    const ox = (svgW - lotW * scale) * 0.5;
    const oy = (svgH - lotD * scale) * 0.5;
    // West = lotW (left) -> 0 (right); North = lotD (top) -> 0 (bottom)
    const sx = (westFt) => ox + (lotW - westFt) * scale;
    const sy = (northFt) => oy + (lotD - northFt) * scale;

    const totalFootprint = structs.reduce((acc, s) => acc + Math.max(0, Number(s.widthFt || 0) * Number(s.lengthFt || 0)), 0);
    const coveragePct = lotArea > 0 ? ((totalFootprint / lotArea) * 100).toFixed(1) : "0.0";
    const scaleBarFt = lotW >= 400 ? 100 : (lotW >= 160 ? 50 : 25);

    const bldgSvg = structs.map((s) => {
      const wPx = Math.max(8, Number(s.widthFt || 24) * scale);
      const lPx = Math.max(8, Number(s.lengthFt || 24) * scale);
      const cx = sx(Number(s.xFt || 0));
      const cy = sy(Number(s.yFt || 0));
      const rot = Number(s.rotDeg || 0);
      return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot})">
        <rect x="${(-wPx / 2).toFixed(1)}" y="${(-lPx / 2).toFixed(1)}" width="${wPx.toFixed(1)}" height="${lPx.toFixed(1)}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.6"/>
        <text y="-2" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${_lsEsc(s.name || "Building")}</text>
        <text y="9" text-anchor="middle" font-size="8" fill="#334155">${Math.round(s.widthFt || 0)}' × ${Math.round(s.lengthFt || 0)}'</text>
      </g>`;
    }).join("");

    const ringSvg = [
      ...(sbEval.wells || []).map((w) => {
        const cx = sx(-w.x), cy = sy(w.y);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(sbCfg.wellSepticFt * scale).toFixed(1)}" fill="none" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="5,3"/>
                <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(sbCfg.wellAdvisoryFt * scale).toFixed(1)}" fill="none" stroke="#0284c7" stroke-width="1" stroke-dasharray="4,5"/>
                <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#0284c7"/>
                <text x="${cx.toFixed(1)}" y="${(cy - 7).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#0369a1">${_lsEsc(w.name)}</text>`;
      }),
      ...(sbEval.septics || []).map((sp) => {
        const cx = sx(-sp.x), cy = sy(sp.y);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(sbCfg.wellSepticFt * scale).toFixed(1)}" fill="none" stroke="#059669" stroke-width="1.3" stroke-dasharray="5,3"/>
                <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#059669"/>
                <text x="${cx.toFixed(1)}" y="${(cy - 7).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#047857">${_lsEsc(sp.name)}</text>`;
      })
    ].join("");

    const sbX = ox + sbCfg.sideFt * scale;
    const sbY = oy + sbCfg.frontFt * scale;
    const sbW = Math.max(0, (lotW - sbCfg.sideFt * 2) * scale);
    const sbH = Math.max(0, (lotD - sbCfg.frontFt - sbCfg.rearFt) * scale);
    const hasPoly = Boolean(sbEval.hasCustomPolygon && Array.isArray(sbEval.parcelPolygon) && sbEval.parcelPolygon.length >= 3);
    const glToSvgPt = ([gx, gy]) => `${sx(-gx).toFixed(1)},${sy(gy).toFixed(1)}`;
    const deedPolySvg = hasPoly
      ? (() => {
          const ptsAttr = sbEval.parcelPolygon.map(glToSvgPt).join(" ");
          const edgeLbls = sbEval.parcelPolygon.map((p0, idx) => {
            const p1 = sbEval.parcelPolygon[(idx + 1) % sbEval.parcelPolygon.length];
            const lenFt = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            if (lenFt < 12) return "";
            const mx = (sx(-p0[0]) + sx(-p1[0])) * 0.5;
            const my = (sy(p0[1]) + sy(p1[1])) * 0.5;
            return `<text x="${mx.toFixed(1)}" y="${(my - 4).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#334155">${Math.round(lenFt)}'</text>`;
          }).join("");
          const pins = sbEval.parcelPolygon.map(([gx, gy], idx) => (
            `<circle cx="${sx(-gx).toFixed(1)}" cy="${sy(gy).toFixed(1)}" r="${idx === 0 ? "3.8" : "2.8"}" fill="${idx === 0 ? "#16a34a" : "#ea580c"}" stroke="#ffffff" stroke-width="0.9"/>`
          )).join("");
          return `<polygon class="permit-deed-polygon" points="${ptsAttr}" fill="#ffffff" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/>${pins}${edgeLbls}`;
        })()
      : `<rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${(lotW * scale).toFixed(1)}" height="${(lotD * scale).toFixed(1)}" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>`;
    const setbackPolySvg = hasPoly
      ? (Array.isArray(sbEval.setbackPolygon) && sbEval.setbackPolygon.length >= 3
          ? `<polygon class="permit-setback-polygon" points="${sbEval.setbackPolygon.map(glToSvgPt).join(" ")}" fill="rgba(217,119,6,0.06)" stroke="#d97706" stroke-width="1.5" stroke-dasharray="6,4" stroke-linejoin="round"/>`
          : "")
      : `<rect x="${sbX.toFixed(1)}" y="${sbY.toFixed(1)}" width="${sbW.toFixed(1)}" height="${sbH.toFixed(1)}" fill="none" stroke="#d97706" stroke-width="1.4" stroke-dasharray="6,4"/>`;
    const cornerLabelsSvg = hasPoly
      ? `<text x="${(sx(-sbEval.parcelPolygon[0][0]) + 6).toFixed(1)}" y="${(sy(sbEval.parcelPolygon[0][1]) - 5).toFixed(1)}" font-size="9" font-weight="700" fill="#15803d">POB</text>`
      : `<text x="${(ox + 6).toFixed(1)}" y="${(oy + 12).toFixed(1)}" font-size="9" font-weight="700" fill="#ea580c">NW</text>
        <text x="${(ox + lotW * scale - 20).toFixed(1)}" y="${(oy + 12).toFixed(1)}" font-size="9" font-weight="700" fill="#ea580c">NE</text>
        <text x="${(ox + 6).toFixed(1)}" y="${(oy + lotD * scale - 5).toFixed(1)}" font-size="9" font-weight="700" fill="#ea580c">SW</text>
        <text x="${(ox + lotW * scale - 20).toFixed(1)}" y="${(oy + lotD * scale - 5).toFixed(1)}" font-size="9" font-weight="700" fill="#ea580c">SE</text>`;
    const today = new Date().toISOString().slice(0, 10);

    const rows = structs.map((s) => `<tr><td>${_lsEsc(s.name)}</td><td>${_lsEsc(s.category || "Building")}</td><td>${Math.round(s.widthFt || 0)}' × ${Math.round(s.lengthFt || 0)}'</td><td style="text-align:right;">${Math.round((s.widthFt || 0) * (s.lengthFt || 0)).toLocaleString()} sq ft</td><td>${Math.round(s.ridgeFt || 0)}'</td></tr>`).join("");

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Permit Site Plan — ${_lsEsc(prof.name || "Property")}</title>
<style>
  @page { size: letter landscape; margin: 0.4in; }
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; margin: 0; padding: 18px; }
  .hdr { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #0f172a; padding-bottom:8px; margin-bottom:10px; }
  .grid { display:grid; grid-template-columns: 1fr 270px; gap:14px; align-items:start; }
  .card { border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px; margin-bottom:8px; font-size:11px; }
  table { width:100%; border-collapse:collapse; font-size:11px; margin-top:6px; }
  th, td { border:1px solid #cbd5e1; padding:4px 6px; text-align:left; }
  th { background:#f1f5f9; }
  @media print { .no-print { display:none !important; } body { padding:0; } }
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1 style="margin:0; font-size:18px;">PRELIMINARY PERMIT SITE PLAN — ${_lsEsc(prof.name || "Property")}</h1>
      <div style="font-size:11px; color:#334155;">${_lsEsc(prof.address || "Address on file")} · Parcel ID: ${_lsEsc(prof.parcelId || "TBD")} · Lot: ${Math.round(lotW)}' × ${Math.round(lotD)}' (${Number(prof.acreage || (lotArea / 43560)).toFixed(2)} ac) · Date: ${today}</div>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:7px 12px; font-weight:700; cursor:pointer;">Print / Save PDF</button>
  </div>
  <div class="grid">
    <div style="border:1.5px solid #0f172a; border-radius:6px; background:#f8fafc; padding:6px;">
      <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" role="img" aria-label="Scaled Site Plan">
        ${deedPolySvg}
        ${setbackPolySvg}
        ${ringSvg}
        ${bldgSvg}
        ${cornerLabelsSvg}
        <!-- North Arrow -->
        <g transform="translate(${svgW - 34}, 38)">
          <polygon points="0,-16 6,6 0,2 -6,6" fill="#0f172a"/>
          <text y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#0f172a">N</text>
        </g>
        <!-- Scale Bar -->
        <g transform="translate(24, ${svgH - 18})">
          <line x1="0" y1="0" x2="${(scaleBarFt * scale).toFixed(1)}" y2="0" stroke="#0f172a" stroke-width="2.5"/>
          <line x1="0" y1="-4" x2="0" y2="4" stroke="#0f172a" stroke-width="1.8"/>
          <line x1="${(scaleBarFt * scale).toFixed(1)}" y1="-4" x2="${(scaleBarFt * scale).toFixed(1)}" y2="4" stroke="#0f172a" stroke-width="1.8"/>
          <text x="${(scaleBarFt * scale * 0.5).toFixed(1)}" y="-7" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${scaleBarFt} ft</text>
        </g>
      </svg>
    </div>
    <div>
      <div class="card">
        <strong>Lot Coverage &amp; Zoning Check</strong>
        <div style="margin-top:4px;">Lot Area: <strong>${lotArea.toLocaleString()} sq ft</strong></div>
        <div>Buildable Envelope: <strong>${buildableArea.toLocaleString()} sq ft</strong></div>
        <div>Building Footprint: <strong>${Math.round(totalFootprint).toLocaleString()} sq ft</strong></div>
        <div>Lot Coverage: <strong>${coveragePct}%</strong></div>
        <div>Setbacks: Front ${sbCfg.frontFt}' / Side ${sbCfg.sideFt}' / Rear ${sbCfg.rearFt}'</div>
        <div>Status: <strong style="color:${sbEval.conflicts.length ? "#b91c1c" : "#047857"};">${sbEval.conflicts.length ? `${sbEval.conflicts.length} Conflict Alert(s)` : "PASS (No Conflicts)"}</strong></div>
      </div>
      <div class="card">
        <strong>Design &amp; Climate Criteria</strong>
        <div style="margin-top:4px;">Ground Snow Load: <strong>${Number(prof.climateSnowPsf || 35)} psf</strong></div>
        <div>Frost Depth: <strong>${Number(prof.climateFrostIn || 36)}"</strong></div>
        <div>Well / Septic Isolation: <strong>50' min (100' advisory)</strong></div>
      </div>
      <div class="card">
        <strong>Legend</strong>
        <div style="margin-top:3px;">&#9644; Solid Black: Property Boundary</div>
        <div>&#9634; Dashed Amber: Buildable Setback Envelope</div>
        <div>&#9711; Red / Blue Rings: Well 50' / 100' Buffers</div>
        <div>&#9711; Emerald Ring: Septic 50' Isolation</div>
      </div>
    </div>
  </div>
  <table>
    <thead><tr><th>Structure</th><th>Category</th><th>Dimensions</th><th style="text-align:right;">Footprint</th><th>Peak Height</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="5">No buildings recorded.</td></tr>`}</tbody>
  </table>
  <div style="margin-top:10px; font-size:10px; color:#475569;">Preliminary planning drawing generated by ParcelCraft. Verify all boundary monuments, utility locates, and setback rules with a licensed surveyor and local building department prior to construction.</div>
</body>
</html>`;
  }

  function exportPermitSitePlanHtml() {
    const r = _lsRoot();
    const html = buildPermitSitePlanHtml();
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Permit_Site_Plan_${today}.html`;
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, html, "text/html", "Permits");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Permit Site Plan Ready", fname, { hideFileActions: true });
    }
    return fname;
  }

  function renderLandStampLibraryHtml() {
    return `
      <div class="insp-card pc-card-accent-green" style="display:flex; flex-direction:column; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <strong style="font-size:13px;">Land Stamp Library (1-Click Place in 3D)</strong>
            <div class="equip-meta">Pick a ready-made building, fence, solar array, tree row, well, or septic field and click anywhere on your 3D land.</div>
          </div>
          <button class="ot-chip" data-active="true" onclick="exportPermitSitePlanHtml()">Permit Site Plan (PDF)</button>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:6px;">
          ${LAND_STAMP_CATALOG.map((st) => `
            <button type="button" class="ot-chip" data-stamp-id="${_lsEsc(st.id)}" onclick="placeLandStampOn3D('${_lsEsc(st.id)}')" style="display:flex; flex-direction:column; align-items:flex-start; gap:2px; padding:7px 9px; text-align:left;">
              <strong style="font-size:11px;">${_lsEsc(st.name)}</strong>
              <span style="font-size:10px; color:var(--muted-foreground);">${_lsEsc(st.badge)} · ${st.widthFt}' × ${st.lengthFt}'</span>
            </button>`).join("")}
        </div>
      </div>`;
  }

  const api = {
    LAND_STAMP_CATALOG,
    quickDropLandStamp,
    placeLandStampOn3D,
    buildPermitSitePlanHtml,
    exportPermitSitePlanHtml,
    renderLandStampLibraryHtml
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcLandStudioApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcLandStudioApi = api;
  }
})();
