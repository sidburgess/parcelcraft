// ============================================================================
// PART 2: ARCHITECTURAL BIM SCENE BUILDER (FULL VERTICAL ANATOMY: B.O.F. -> T.O.R.)
// ============================================================================
let _lastGroundTerrainKey = null;

function computeExplodeSceneCacheKey() {
  const expAmt = state.explodeAmt || 0.0;
  const expTarget = (expAmt > 0.005 && typeof getExplodeTargetKey === "function") ? getExplodeTargetKey() : "";
  const detTarget = expTarget || state.detailStructKey || "";
  if (!detTarget) return "";
  const l = state.layers;
  return [
    detTarget,
    state.multiDetailKey || "",
    expAmt > 0.005 ? 1 : 0,
    state.hiddenVersion || 0,
    state.isoCacheKey || "",
    state.isolatedPartId || "",
    state.isolatedRelId || "",
    state.highlightCat || "",
    state.barnMode,
    state.treeMode,
    state.gridMode,
    state.gisLens,
    state.terrain3D ? 1 : 0,
    state.roofXray ? 1 : 0,
    state.stripSheathing ? 1 : 0,
    state.cutScope,
    state.cutScope === "bldg" ? (getSelectedStructKey() || "") : "",
    state.cutZ < 0.5 ? 1 : (state.cutZ < 29.0 ? 2 : 0),
    state.secMode > 0 ? 1 : 0,
    state.navMode === "walk" ? 1 : 0,
    state.selectedId === "UTIL-WELL" ? 1 : 0,
    (typeof SCEN_STATE !== "undefined" ? `${SCEN_STATE.activeId}:${SCEN_STATE.viewMode}:${SCEN_STATE.phaseFilter}:${SCEN_STATE.version}` : ""),
    document.documentElement.classList.contains("light") ? 1 : 0,
    l.xrayGround ? 1 : 0, l.fences ? 1 : 0, l.furniture ? 1 : 0,
    l.waterBlue ? 1 : 0, l.waterRed ? 1 : 0, l.septicLp ? 1 : 0,
    l.electrical ? 1 : 0, l.interiorMep ? 1 : 0, l.mepXray ? 1 : 0
  ].join("|");
}

function rebuildScene(catalogPass = false) {
  const savedHudLabels = hudLabels;
  if (catalogPass) {
    hudLabels = [];
  } else {
    sceneDirty = false; // Clear upfront so no runtime exception can ever trigger a 60-FPS rebuild loop!
    pickBoxes = [];
    partPickBoxes = [];
    fastenerGroups = [];
    hudLabels = [];
  }
  const curPickBoxes = catalogPass ? [] : pickBoxes;
  const curPartPicks = catalogPass ? [] : partPickBoxes;
  const curFastGroups = catalogPass ? [] : fastenerGroups;
  const hudSink = catalogPass ? [] : hudLabels;
  let explodeAmt = catalogPass ? 0.0 : (state.explodeAmt || 0.0);
  const explodeTarget = (!catalogPass && explodeAmt > 0.005 && typeof getExplodeTargetKey === "function") ? getExplodeTargetKey() : null;
  const detailTarget = catalogPass ? "ALL" : (explodeTarget || state.detailStructKey || null);
  const isoOpts = catalogPass
    ? { catalogOnly: true }
    : ((typeof buildSceneIsoOpts === "function")
        ? buildSceneIsoOpts(detailTarget)
        : ((detailTarget || state.isolatedPartId || state.highlightCat) ? { isoPartId: state.isolatedPartId, isoRelId: state.isolatedRelId, hlCat: state.highlightCat } : null));
  const mepGhost = !catalogPass && !!(state.layers.mepXray || (!detailTarget && (state.isolatedPartId || (state.highlightCat && state.highlightCat.startsWith("MEP_")))));
  const mb = new MeshBuilder(curPickBoxes, curPartPicks, null, curFastGroups, isoOpts);
  const light = document.documentElement.classList.contains("light");
  const ugAlpha = state.layers.xrayGround ? 0.36 : 1.0;

  // Register a fastener group (returns groupIdx) so every individual screw/nail has full metadata with zero per-screw string allocation!
  let fastGrpCursor = 0;
  const regFastGroup = (parentId, relPanelId, cat, labelPrefix, dims, mat, attach) => {
    if (mb.deltaPass) return fastGrpCursor++;
    curFastGroups.push({ parentId, relPanelId, cat, labelPrefix, dims, mat, attach });
    return curFastGroups.length - 1;
  };
  const emitFastener = (px, py, pz, nx, ny, nz, tx, ty, tz, isScrew = true, grpIdx = 0, seqIdx = 1, parentId = "STR-07", relPanelId = null, headHex = "#cbd5e1") => {
    const cat = isScrew ? "SCREW_10" : "NAIL_8D";
    mb.addFastener3D(grpIdx, seqIdx, parentId, relPanelId, cat, px, py, pz, nx, ny, nz, tx, ty, tz, isScrew, headHex);
  };
  const emitRoofNail = (px, py, pz, nx, ny, nz, tx, ty, tz, grpIdx = 0, seqIdx = 1, parentId = "RM-LIVING", relShingleId = null) => {
    mb.addRoofingNail3D(grpIdx, seqIdx, parentId, relShingleId, px, py, pz, nx, ny, nz, tx, ty, tz);
  };

  // Emit a 3'-0" × 6'-8" Walk/Fire Door Assembly with 3 Photorealistic 4.5"×4.5" 5-Knuckle Butt Hinges & Grade-1 Lever Lockset!
  const emitWalkDoorWithHardware = (parentId, tagPrefix, cw, cn, degCCW, doorW, zBot, zTop, doorHex, outSignV = 1) => {
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const xf = (lu, lv, lz) => [-cw + lu*co - lv*si, cn + lu*si + lv*co, lz];
    const rPart = (meta, lu, lv, su, sv, z1, z2, hex, mId = MAT.FLAT, uvS = 0.25, prio = 10) => {
      const p = xf(lu, lv, 0);
      mb.addRotBoxPartWN(meta, -p[0], p[1], su, sv, z1, z2, degCCW, hex, 1.0, 0.6, mId, uvS, prio);
    };
    const doorId = `${parentId}::${tagPrefix}-LEAF`;
    rPart({
      partId: doorId, parentId, cat: "DOOR", name: `${tagPrefix} Insulated Steel Walk Door Leaf`,
      code: "SDI A250.8 · 18-Ga Commercial Walk Door", dims: `${fmtArchFtIn(doorW,false)} × ${fmtArchFtIn(zTop-zBot,false)} × 1-3/4" (0.146') Thick`,
      mat: "18-Ga Galvanized Steel Skin w/ Polystyrene Core & Sweep", fasteners: "Hung on 3 × 4-1/2\"×4-1/2\" Five-Knuckle Hinges (24 × #12×1-1/4\" Machine/Wood Screws)"
    }, 0, 0, doorW, IN(1.75), zBot, zTop, doorHex, MAT.FLAT, 0.25, 9);

    // 3 Photorealistic 4-1/2" × 4-1/2" Five-Knuckle Ball-Bearing Butt Hinges (7" from top, 11" from bottom, centered mid)
    const hingeZs = [
      ["Top", zTop - IN(7.0)],
      ["Middle", 0.5 * (zBot + IN(11.0) + zTop - IN(7.0))],
      ["Bottom", zBot + IN(11.0)]
    ];
    const hShiftU = -doorW * 0.5 - (0.55 * explodeAmt), hShiftV = outSignV * (0.45 * explodeAmt);
    hingeZs.forEach(([hPos, hz], idx) => {
      const hid = `${parentId}::${tagPrefix}-HINGE-${idx+1}`;
      const hp = xf(hShiftU, hShiftV, 0);
      mb.addButtHinge3D({
        partId: hid, parentId, relId: doorId, cat: "HINGE",
        name: `${tagPrefix} ${hPos} 4-1/2"×4-1/2" Five-Knuckle Ball-Bearing Hinge (#${idx+1} of 3)`,
        code: "ANSI/BHMA A156.1 · 4.5\"×4.5\" Five-Knuckle Ball-Bearing Hinge",
        dims: `4.50" × 4.50" Open Leaf × 0.134" Gauge · 5/8" 5-Knuckle Pin Barrel`,
        mat: "US32D Brushed Satin Stainless Steel", fasteners: "8 × #12-24 × 1/2\" Countersunk Machine Screws (Door) & #12 × 1-1/4\" Wood Screws (Jamb)"
      }, -hp[0], hp[1], hz, degCCW, outSignV, 12);
    });
    // Photorealistic Grade-1 Cylindrical Lever Lockset + Single-Cylinder Deadbolt
    const lp = xf(doorW * 0.5 + 0.55 * explodeAmt, hShiftV * 0.6, 0);
    mb.addLeverLockset3D({
      partId: `${parentId}::${tagPrefix}-LOCK`, parentId, relId: doorId, cat: "HARDWARE",
      name: `${tagPrefix} Grade-1 Cylindrical ADA Lever Lockset & Deadbolt`,
      code: "ANSI/BHMA A156.2 Series 4000 Grade 1 · 2-3/4\" Backset",
      dims: `3-1/2" Circular Rose × 4-3/4" Return Lever @ 36" A.F.F. + Upper Deadbolt`,
      mat: "US26D Brushed Satin Chrome + Solid Brass 6-Pin Cylinder", fasteners: "2 × #10-32 Through-Bolts + 4 × #8 Combo Latch/Strike Screws"
    }, -lp[0], lp[1], zBot + 3.0, degCCW, 12);
  };

  // Emit Full IRC R802 / R905 Light-Frame Roof Stack:
  //   L4: 24" O.C. 3D 2×6 Wood Fink Trusses + 20-Ga Gusset Plates + Simpson H2.5A Hurricane Clips
  //   L5: Staggered 4'×8' × 1/2" APA OSB Roof Deck Sheets + Individual 8d Ring-Shank Nails
  //   L6: 10'-0" Type-D Aluminum Eave/Rake Drip-Edge + 36" Ice & Water Shield Rolls + 36" Synthetic Underlayment Courses
  //   L7: Individual 39-3/8"×7-3/4" Starter Strips + EVERY SINGLE 39-3/8"×13-1/4" Laminated Architectural Shingle
  //       (6" 6-Course Diagonal Stagger + 3D Dragon-Tooth Tabs + 4 Individual 1-1/4" HDG 3/8"-Head Roofing Nails/Shingle!)
  //       + 4'-0" Baffled Ridge Vent + Every Individual 12"×12" Folded Saddle Ridge-Cap Shingle!
  const emitExplodedLightFrameRoof = (parentId, wingTag, cw, cn, lenX, lenY, eaveZ, ridgeZ, ridgeAlongX, degCCW, overhang, dzT, dzOsb, dzClad, isSteelRoof, roofHex) => {
    const effDeg = ridgeAlongX ? degCCW : (degCCW + 90.0);
    const runL = ridgeAlongX ? lenX : lenY, spanW = ridgeAlongX ? lenY : lenX;
    const hU = runL * 0.5, hV = spanW * 0.5;
    const rad = effDeg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn;
    const xf = (u, v, z) => [cx + u*co - v*si, cy + u*si + v*co, z];
    const uPart = (meta, u, v, su, sv, z1, z2, hex, mId = MAT.FLAT, uvS = 0.25, prio = 9) => {
      const p = xf(u, v, 0);
      mb.addRotBoxPartWN(meta, -p[0], p[1], su, sv, z1, z2, effDeg, hex, 1.0, 0.5, mId, uvS, prio);
    };
    const addChord3D = (trId, uT, v0, z0, v1, z1, halfThkU, halfDepth, hex) => {
      const pA = xf(uT, v0, z0), pB = xf(uT, v1, z1);
      const dx = pB[0]-pA[0], dy = pB[1]-pA[1], dz = pB[2]-pA[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.05) return;
      const ax = dx/len, ay = dy/len, az = dz/len;
      const tx = co, ty = si, tz = 0; // U-axis (truss thickness 1.50")
      const bx = ay*tz - az*ty, by = az*tx - ax*tz, bz = ax*ty - ay*tx;
      const ea = mb.effPartAlpha(1.0, trId, "TRUSS");
      mb.addOrientedPrism(pA[0], pA[1], pA[2], ax, ay, az, tx, ty, tz, bx, by, bz, halfThkU, halfDepth, 0, len, 4, hexToRgba(hex, ea), MAT.LUMBER_SPF, 0.35, true, true);
    };

    const m = (ridgeZ - eaveZ) / Math.max(0.5, hV);
    const cosT = 1.0 / Math.hypot(1.0, m), sinT = m * cosT;
    const zDrip = eaveZ - m * overhang;
    const ohU = hU + overhang, ohV = hV + overhang;
    const slopeLen = Math.hypot(ohV, ridgeZ - zDrip);
    const t = explodeAmt;
    const dzUnder = 0.50 * dzOsb + 0.50 * dzClad;

    // 1. Individual 24.0" O.C. 3D Engineered Wood Fink Trusses + 20-Ga Gussets + Simpson H2.5A Hurricane Clips
    const nTruss = Math.max(2, Math.round((runL - 0.5) / STD.TRUSS_IRC_OC));
    for (let i = 0; i <= nTruss; i++) {
      const uT = -(hU - 0.25) + (i / nTruss) * (runL - 0.5);
      const trId = `${parentId}::${wingTag}-TRUSS-${i+1}`;
      const zBotC = eaveZ + dzT;
      const zPk = ridgeZ - ASM.IRC_ROOF_ABOVE_CHORD / cosT + dzT;
      uPart({
        partId: trId, parentId, cat: "TRUSS",
        name: `${wingTag} Engineered 2×6 Wood Fink Truss #${i+1} (of ${nTruss+1})`,
        code: "IRC R802.10 · Metal-Plate-Connected Wood Fink Truss @ 24.0\" O.C.",
        dims: `${fmtArchFtIn(spanW,false)} Span × ${fmtArchFtIn(ridgeZ-eaveZ,false)} Rise · 2×6 Chords (1.50"×5.50") + 2×4 Webs`,
        mat: "No. 2 SPF Kiln-Dried Lumber + 20-Ga G90 Connector Plates",
        fasteners: "6 × 20-Ga Punched-Tooth Gusset Plates + 2 × Simpson H2.5A Hurricane Clips"
      }, uT, 0, STD.LUM_2X6_T, spanW - 0.4, zBotC, zBotC + STD.LUM_2X6_W, "#deb068", MAT.LUMBER_SPF, 0.25, 8);
      // True 3D Sloped 2×6 Top Chords & 2×4 Fink W-Web Struts
      addChord3D(trId, uT, -(hV - 0.15), zBotC + 0.18, 0.0, zPk, STD.LUM_2X6_T*0.5, STD.LUM_2X6_W*0.42, "#d8a45a");
      addChord3D(trId, uT,  (hV - 0.15), zBotC + 0.18, 0.0, zPk, STD.LUM_2X6_T*0.5, STD.LUM_2X6_W*0.42, "#d8a45a");
      addChord3D(trId, uT, -hV*0.33, zBotC + 0.22, -hV*0.52, 0.5*(zBotC + zPk), STD.LUM_2X4_T*0.5, STD.LUM_2X4_W*0.42, "#cfa054");
      addChord3D(trId, uT, -hV*0.33, zBotC + 0.22,  0.0, zPk - 0.25, STD.LUM_2X4_T*0.5, STD.LUM_2X4_W*0.42, "#cfa054");
      addChord3D(trId, uT,  hV*0.33, zBotC + 0.22,  hV*0.52, 0.5*(zBotC + zPk), STD.LUM_2X4_T*0.5, STD.LUM_2X4_W*0.42, "#cfa054");
      addChord3D(trId, uT,  hV*0.33, zBotC + 0.22,  0.0, zPk - 0.25, STD.LUM_2X4_T*0.5, STD.LUM_2X4_W*0.42, "#cfa054");
      // Register pitched top-chord OBBs so clicking anywhere on the upper rafter triangle selects this exact truss!
      const pMidL = xf(uT, -hV*0.48, 0.5*(zBotC + zPk)), pMidR = xf(uT, hV*0.48, 0.5*(zBotC + zPk));
      mb.addPartOBB({
        partId: trId, parentId, cat: "TRUSS",
        name: `${wingTag} Engineered 2×6 Wood Fink Truss #${i+1} (of ${nTruss+1})`,
        code: "IRC R802.10 · Metal-Plate-Connected Wood Fink Truss @ 24.0\" O.C.",
        dims: `${fmtArchFtIn(spanW,false)} Span × ${fmtArchFtIn(ridgeZ-eaveZ,false)} Rise · 2×6 Chords (1.50"×5.50") + 2×4 Webs`,
        mat: "No. 2 SPF Kiln-Dried Lumber + 20-Ga G90 Connector Plates",
        fasteners: "6 × 20-Ga Punched-Tooth Gusset Plates + 2 × Simpson H2.5A Hurricane Clips"
      }, pMidL[0], pMidL[1], pMidL[2], co, si, 0, STD.LUM_2X6_T*0.6, -si*cosT, co*cosT, sinT, slopeLen*0.44, -si*sinT, co*sinT, -cosT, STD.LUM_2X6_W*0.5, 8);
      mb.addPartOBB({
        partId: trId, parentId, cat: "TRUSS",
        name: `${wingTag} Engineered 2×6 Wood Fink Truss #${i+1} (of ${nTruss+1})`,
        code: "IRC R802.10 · Metal-Plate-Connected Wood Fink Truss @ 24.0\" O.C.",
        dims: `${fmtArchFtIn(spanW,false)} Span × ${fmtArchFtIn(ridgeZ-eaveZ,false)} Rise · 2×6 Chords (1.50"×5.50") + 2×4 Webs`,
        mat: "No. 2 SPF Kiln-Dried Lumber + 20-Ga G90 Connector Plates",
        fasteners: "6 × 20-Ga Punched-Tooth Gusset Plates + 2 × Simpson H2.5A Hurricane Clips"
      }, pMidR[0], pMidR[1], pMidR[2], co, si, 0, STD.LUM_2X6_T*0.6, si*cosT, -co*cosT, sinT, slopeLen*0.44, si*sinT, -co*sinT, -cosT, STD.LUM_2X6_W*0.5, 8);

      // Photorealistic Dual-Face 20-Ga Peak Gusset Plate & Simpson H2.5A Twisted Hurricane Clips
      if (i % 2 === 0 || nTruss <= 10) {
        const gp = xf(uT + 0.18*t, 0, 0);
        mb.addGussetPlate3D({
          partId: `${trId}-GUS-PK`, parentId, relId: trId, cat: "GUSSET",
          name: `${wingTag} Truss #${i+1} Peak 20-Ga Connector Plate Pair`,
          code: "TPI 1 · 20-Ga (0.036\") G90 Galvanized Punched-Tooth Plate",
          dims: `8.0" × 6.0" × 0.036" Dual-Face Stamped Tooth Plates`,
          mat: "ASTM A653 G90 Hot-Dip Galvanized Steel", fasteners: "Integral 3/8\" Die-Punched Teeth (8 teeth/sq in)"
        }, -gp[0], gp[1], zPk - IN(3.2), effDeg, IN(8.0), IN(6.0), STD.LUM_2X6_T, 11);
        [-1, 1].forEach(s => {
          const cp = xf(uT, s * (hV - 0.3), 0);
          mb.addHurricaneClip3D({
            partId: `${trId}-CLIP-${s<0?'S':'N'}`, parentId, relId: trId, cat: "CLIP",
            name: `${wingTag} Truss #${i+1} ${s<0?'R':'L'} Simpson H2.5A Hurricane Tie Clip`,
            code: "IRC R802.11 Uplift Connector · 18-Ga G90 Twisted Strap",
            dims: `1-3/8" × 4-3/16" × 0.048" (18-Ga) Uplift Clip`,
            mat: "G90 Galvanized Stamped Sheet Steel", fasteners: "5 × 8d × 1-1/2\" Joist-Hanger Nails into Top Plates + 5 into Truss Rafter"
          }, -cp[0], cp[1], eaveZ + dzT*0.52 + IN(1.5), effDeg, s, 11);
        });
      }
    }

    // 2. Discrete Staggered 4'×8' × 1/2" APA OSB Roof Sheathing Sheets + Individual 8d Ring-Shank Nails!
    const uSpread = 1.0 + 0.11 * t, sGap = 0.24 * t;
    [-1, 1].forEach(s => {
      const sTag = s < 0 ? "A" : "B";
      const nxR = -s * sinT * si, nyR = s * sinT * co, nzR = cosT;
      let courseIdx = 0;
      for (let sp0 = 0; sp0 < slopeLen - 0.15; sp0 += STD.APA_SHEET_W) {
        courseIdx++;
        const sp1 = Math.min(slopeLen, sp0 + STD.APA_SHEET_W) - sGap * 0.6;
        const stagger = (courseIdx % 2 === 0) ? 4.0 : 0.0;
        let colIdx = 0;
        for (let u0 = -ohU - stagger; u0 < ohU - 0.1; u0 += STD.APA_SHEET_L) {
          const ua = Math.max(-ohU, u0), ub = Math.min(ohU, u0 + STD.APA_SHEET_L);
          if (ub - ua < 0.35) continue;
          colIdx++;
          const uMid = 0.5 * (ua + ub) * uSpread, halfW = Math.max(0.15, 0.5 * (ub - ua) - sGap * 0.5);
          const uA = uMid - halfW, uB = uMid + halfW;
          const v0 = s * (ohV - sp0 * cosT + 1.2*t), z0 = zDrip + sp0 * sinT + dzOsb;
          const v1 = s * (ohV - sp1 * cosT + 1.2*t), z1 = zDrip + sp1 * sinT + dzOsb;
          const osbId = `${parentId}::${wingTag}-OSB-${sTag}${courseIdx}-${colIdx}`;
          const osbHex = ((courseIdx + colIdx) % 2 === 0) ? "#d6a55c" : "#ca964b";
          const meta = {
            partId: osbId, parentId, cat: "OSB_SHEET",
            name: `${wingTag} Roof 4'×8' × 1/2" APA OSB Sheet ${sTag}${courseIdx}-${colIdx}`,
            code: "APA Rated Sheathing 32/16 · 1/2\" Exposure 1 OSB + H-Clips",
            dims: `${fmtArchFtIn(ub-ua,false)} × ${fmtArchFtIn(sp1-sp0,false)} × 1/2" (0.50") Thick`,
            mat: "Oriented Strand Board (APA PRP-108)",
            fasteners: "32 × 8d (0.131\"×2-1/2\") Ring-Shank Nails @ 6\" Panel Edges / 12\" Field"
          };
          if (s < 0) mb.addPitchedSheet3D(meta, xf(uA,v0,z0), xf(uB,v0,z0), xf(uB,v1,z1), xf(uA,v1,z1), nxR, nyR, nzR, STD.OSB_ROOF_1_2, 1.0, 1.0, MAT.OSB_FLAKE, osbHex, "#b8863e", 0, 9);
          else mb.addPitchedSheet3D(meta, xf(uB,v0,z0), xf(uA,v0,z0), xf(uA,v1,z1), xf(uB,v1,z1), nxR, nyR, nzR, STD.OSB_ROOF_1_2, 1.0, 1.0, MAT.OSB_FLAKE, osbHex, "#b8863e", 0, 9);

          // Individual Clickable 8d Ring-Shank Nails on this 4'×8' OSB Sheet
          const fGrp = regFastGroup(parentId, osbId, "NAIL_8D", `${wingTag} OSB ${sTag}${courseIdx}-${colIdx} 8d Nail`,
            `0.131" × 2-1/2" (8d) Hot-Dip Galvanized Ring-Shank Sheathing Nail`, "ASTM A153 HDG Steel", `Fastens ${osbId.split('::')[1]} into 2×6 Truss Top Chord (@ 6" Edge / 12" Field)`);
          const rawSheetW = ub - ua;
          let nSeq = 0;
          for (let du = 0.25; du <= rawSheetW - 0.15 + 1e-6; du += STD.TRUSS_IRC_OC) {
            const un = uA + (du / Math.max(0.35, rawSheetW)) * (uB - uA);
            const spMid = 0.5 * (sp0 + sp1);
            for (let kSp = 0; kSp < 3; kSp++) {
              const spN = kSp === 0 ? (sp0 + 0.2) : (kSp === 1 ? spMid : (sp1 - 0.2));
              nSeq++;
              const wn = xf(un, s * (ohV - spN * cosT + 1.5*t), zDrip + spN * sinT + dzOsb + 1.1*t);
              emitFastener(wn[0], wn[1], wn[2], nxR, nyR, nzR, co, si, 0, false, fGrp, nSeq, parentId, osbId);
            }
          }
        }
      }

      // 3. Exterior Roof Cladding: 36" 29-Ga Ribbed Steel Sheets OR Full IRC R905.2 Individual Shingle Anatomy!
      if (isSteelRoof) {
        let pIdx = 0;
        for (let u0 = -ohU; u0 < ohU - 0.05; u0 += STD.STEEL_COV_W) {
          pIdx++;
          const rawW = Math.min(STD.STEEL_COV_W, ohU - u0);
          const uMid = (u0 + rawW*0.5) * (1.0 + 0.14*t), hw = Math.max(0.2, rawW*0.5 - 0.06*t);
          const uA = uMid - hw, uB = uMid + hw;
          const v0 = s * (ohV + 2.6*t), z0 = zDrip + dzClad;
          const v1 = s * (0.12 + 2.6*t), z1 = ridgeZ - m*0.12 + dzClad;
          const pid = `${parentId}::${wingTag}-ROOF-${sTag}${pIdx}`;
          const meta = {
            partId: pid, parentId, cat: "ROOF_PANEL",
            name: `${wingTag} Steel Roof Panel ${sTag}-${pIdx}`,
            code: "29-Ga Ribbed Steel Panel · 36.0\" Net Coverage",
            dims: `${fmtArchFtIn(rawW,false)} Net × ${fmtArchFtIn(slopeLen,false)} × 29-Ga (3/4" Ribs @ 9.0" O.C.)`,
            mat: "29-Ga Grade 80 Painted Steel", fasteners: "#10-14 × 1-1/2\" EPDM Washer Screws @ 9.0\" × 24.0\" Grid"
          };
          const shHex = (pIdx % 2 === 0) ? roofHex : "#e8eef5";
          if (s < 0) mb.addPitchedSheet3D(meta, xf(uA,v0,z0), xf(uB,v0,z0), xf(uB,v1,z1), xf(uA,v1,z1), nxR, nyR, nzR, IN(0.35), (uB-uA)*STD.UV_STEEL_RIB, slopeLen*STD.UV_STEEL_RIB, MAT.STEEL_RIB, shHex, "#cbd5e1", STD.STEEL_RIB_OC, 10);
          else mb.addPitchedSheet3D(meta, xf(uB,v0,z0), xf(uA,v0,z0), xf(uA,v1,z1), xf(uB,v1,z1), nxR, nyR, nzR, IN(0.35), (uB-uA)*STD.UV_STEEL_RIB, slopeLen*STD.UV_STEEL_RIB, MAT.STEEL_RIB, shHex, "#cbd5e1", STD.STEEL_RIB_OC, 10);

          // Individual Photorealistic #10-14 × 1-1/2" EPDM Rubber-Washered Screws @ 9.0" Rib × 24.0" O.C. on Sun Room Steel Roof!
          const sGrp = regFastGroup(parentId, pid, "SCREW_10", `${wingTag} Steel Panel ${sTag}-${pIdx} #10 EPDM Screw`,
            `#10-14 × 1-1/2" Hex-Head Wood-Grip Screw + 1/2" Bonded EPDM Neoprene Washer`, "Galvanized Steel + Vulcanized EPDM", `Fastens ${pid.split('::')[1]} into Roof Deck / Purlin (@ 9" × 24" Grid)`);
          let scSeq = 0;
          const nRibs = Math.max(1, Math.floor((rawW + 0.05) / STD.STEEL_RIB_OC));
          for (let spS = 0.25; spS <= slopeLen - 0.15; spS += STD.PURLIN_OC) {
            for (let r = 0; r < nRibs; r++) {
              const rawOff = IN(1.5) + r * STD.STEEL_RIB_OC;
              if (rawOff > rawW - 0.04) break;
              const us = uA + (rawOff / Math.max(0.3, rawW)) * (uB - uA);
              scSeq++;
              const wp = xf(us, s * (ohV - spS * cosT + 3.1*t), zDrip + spS * sinT + dzClad + 1.4*t);
              emitFastener(wp[0], wp[1], wp[2], nxR, nyR, nzR, co, si, 0, true, sGrp, scSeq, parentId, pid, shHex);
            }
          }
        }
      } else {
        // 3A. Layer L6 (dzUnder): 10'-0" Type-D Aluminum Eave Drip-Edge + 36" Ice & Water Shield (First 2 Courses = 6'-0") + 36" Synthetic Underlayment!
        let deIdx = 0;
        for (let u0 = -ohU; u0 < ohU - 0.05; u0 += STD.DRIP_EDGE_LEN) {
          deIdx++;
          const dw = Math.min(STD.DRIP_EDGE_LEN, ohU - u0);
          const uMid = (u0 + dw*0.5) * (1.0 + 0.12*t);
          uPart({
            partId: `${parentId}::${wingTag}-DRIP-${sTag}${deIdx}`, parentId, cat: "TRIM",
            name: `${wingTag} Slope ${sTag} 10'-0" Type-D Eave Aluminum Drip-Edge Flashing #${deIdx}`,
            code: "IRC R905.2.8.5 · Type-D Pre-Painted Aluminum Drip Edge (4\" Deck Flange × 1-1/2\" Hemmed Skirt)",
            dims: `${fmtArchFtIn(dw,false)} × 4.0" × 0.024" Pre-Finished White Aluminum`,
            mat: "0.024\" Painted Coil Aluminum", fasteners: "1-1/4\" Roofing Nails @ 12.0\" O.C. Under Ice-Barrier Eave Edge"
          }, uMid, s * (ohV + 2.0*t), Math.max(0.25, dw - 0.12*t), IN(4.0), zDrip + dzUnder - IN(0.8), zDrip + dzUnder + IN(0.8), "#f1f5f9", MAT.BRUSHED_STEEL, 0.3, 10);
        }
        let ulIdx = 0;
        const ulAdvance = STD.UNDERLAY_W - IN(4.0); // 36" roll w/ 4" horizontal headlap = 32" net advance
        for (let sp0 = 0; sp0 < slopeLen - 0.2; sp0 += ulAdvance) {
          ulIdx++;
          const isIce = (ulIdx <= 2); // First two 36" courses = 64"–68" Ice & Water Barrier (>24" inside warm wall per IRC R905.1.2!)
          const sp1 = Math.min(slopeLen, sp0 + STD.UNDERLAY_W) - 0.14 * t;
          const uA = -ohU * (1.0 + 0.08*t), uB = ohU * (1.0 + 0.08*t);
          const v0 = s * (ohV - sp0 * cosT + 1.9*t), z0 = zDrip + sp0 * sinT + dzUnder + ulIdx * IN(0.08);
          const v1 = s * (ohV - sp1 * cosT + 1.9*t), z1 = zDrip + sp1 * sinT + dzUnder + ulIdx * IN(0.08);
          const ulId = `${parentId}::${wingTag}-ULAY-${sTag}${ulIdx}`;
          const ulMeta = {
            partId: ulId, parentId, cat: "UNDERLAYMENT",
            name: isIce
              ? `${wingTag} Slope ${sTag} 36" Self-Adhered Ice & Water Barrier Roll Course #${ulIdx}`
              : `${wingTag} Slope ${sTag} 36" Synthetic Breathable Roof Underlayment Course #${ulIdx}`,
            code: isIce
              ? "IRC R905.1.2 / ASTM D1970 · Peel-and-Stick Polymer-Modified Bitumen Ice Dam Membrane (>=24\" Inside Wall)"
              : "IRC R905.1.1 / ASTM D4869 · Tear-Resistant Woven Polypropylene Synthetic Roof Underlayment (4\" Headlap)",
            dims: `${fmtArchFtIn(ohU*2,false)} Run × 36.0" Roll Width (60 mil Self-Sealing Nail Membrane)`,
            mat: isIce ? " Rubberized SBS Modified Bitumen w/ Split-Release Film" : "UV-Stabilized Woven Synthetic Polymer",
            fasteners: isIce ? "Continuous Self-Adhering Bitumen Adhesive to OSB Deck" : "1\" Plastic-Cap Ring-Shank Roof-Deck Nails @ 12\" Grid"
          };
          const ulHex = isIce ? "#1e293b" : "#94a3b8";
          const ulMat = isIce ? MAT.EPDM_RUBBER : MAT.CARPET;
          if (s < 0) mb.addPitchedSheet3D(ulMeta, xf(uA,v0,z0), xf(uB,v0,z0), xf(uB,v1,z1), xf(uA,v1,z1), nxR, nyR, nzR, IN(0.09), 2.0, 1.0, ulMat, ulHex, "#0f172a", 0, 9);
          else mb.addPitchedSheet3D(ulMeta, xf(uB,v0,z0), xf(uA,v0,z0), xf(uA,v1,z1), xf(uB,v1,z1), nxR, nyR, nzR, IN(0.09), 2.0, 1.0, ulMat, ulHex, "#0f172a", 0, 9);
        }

        // 3B. Layer L7 (dzClad): EVERY INDIVIDUAL STARTER SHINGLE + EVERY INDIVIDUAL 39-3/8"×13-1/4" ARCHITECTURAL SHINGLE + 4 NAILS EACH!
        const shW = STD.SHINGLE_W;       // 39-3/8" (3.28125')
        const shH = STD.SHINGLE_H;       // 13-1/4" (1.10417')
        const shExp = STD.SHINGLE_EXP;   // 5-5/8"  (0.46875')
        const nCourses = Math.max(2, Math.ceil((slopeLen - IN(2.0)) / shExp));
        // Cascading slope expansion: at t=0 exact 5-5/8" exposure; at t=1 full 14.7" separation so 100% of every 13-1/4" shingle is exposed!
        // Anchored from the ridge outward (dFromRidge >= 0) so opposite slopes NEVER cross the ridge peak!
        const spAdvance = shExp + (shH - shExp + IN(1.45)) * t;
        const totalSlopeSpan = (nCourses - 1) * spAdvance + shH;
        const ridgeGapV = 0.22 + 2.8 * t;
        const ridgeLiftZ = ridgeZ + dzClad + (totalSlopeSpan - slopeLen) * sinT * 0.42;
        const uExpand = 1.0 + 0.14 * t;
        const uGap = IN(1.55) * t;
        const slpPt = (u, spE, dn) => {
          const dfr = Math.max(0.0, totalSlopeSpan - spE);
          const p = xf(u, s * (ridgeGapV + dfr * cosT), ridgeLiftZ - dfr * sinT);
          return [p[0] + nxR * dn, p[1] + nyR * dn, p[2] + nzR * dn];
        };

        // (i) Individual 39-3/8" × 7-3/4" Eave Starter Strip Shingles (IRC R905.2.8.1 — 6" offset from Course #1!)
        {
          let stIdx = 0;
          const spSt0 = -IN(0.9) * t, spSt1 = spSt0 + STD.STARTER_H;
          const dnSt = -IN(0.24) * (1.0 + 1.8 * t);
          for (let u0 = -ohU - STD.SHINGLE_STAGGER; u0 < ohU - 0.08; u0 += shW) {
            const ua = Math.max(-ohU, u0), ub = Math.min(ohU, u0 + shW);
            const rawW = ub - ua;
            if (rawW < IN(4.0)) continue;
            stIdx++;
            const uMid = 0.5 * (ua + ub) * uExpand;
            const hw = Math.max(IN(1.8), rawW * 0.5 - uGap * 0.5);
            const uA = uMid - hw, uB = uMid + hw;
            const stId = `${parentId}::${wingTag}-STRT-${sTag}${stIdx}`;
            const stMeta = {
              partId: stId, parentId, cat: "STARTER_SHINGLE",
              name: `${wingTag} Slope ${sTag} Eave Starter Strip Shingle #${stIdx}`,
              code: "IRC R905.2.8.1 · Factory Sealant-Edge Starter Shingle (6.0\" Offset from Course #1 Keyways)",
              dims: `${(rawW * 12).toFixed(1)}" ${rawW < shW - 0.05 ? "(Cut Rake) " : ""}× 7.75" × 1/8" Asphalt-Fiberglass Starter`,
              mat: "Fiberglass-Mat Ceramic-Granule Starter w/ Eave Tar Wind-Seal Strip",
              fasteners: "4 × 11-Ga × 1-1/4\" Hot-Dip Galvanized 3/8\"-Head Roofing Nails (3\" Above Eave Drip Edge)"
            };
            const p0 = slpPt(s < 0 ? uA : uB, spSt0, dnSt);
            const p1 = slpPt(s < 0 ? uB : uA, spSt0, dnSt);
            const p2 = slpPt(s < 0 ? uB : uA, spSt1, dnSt);
            const p3 = slpPt(s < 0 ? uA : uB, spSt1, dnSt);
            mb.addSingleArchShingle3D(stMeta, p0, p1, p2, p3, nxR, nyR, nzR, rawW, shW, true, "#334155", stIdx, 10);
          }
        }

        // (ii) Every Single Individual 39-3/8" × 13-1/4" Architectural Laminated Shingle + Its 4 Individual 1-1/4" Roofing Nails!
        const shPalette = [roofHex, "#586778", "#6c7b8e", "#515f70"];
        for (let c = 0; c < nCourses; c++) {
          const spButtE = c * spAdvance;
          const spHeadE = spButtE + shH;
          const dnC = (c + 1) * IN(0.15) * (1.0 + 0.85 * t);
          // Standard 6-course 6.0" diagonal staircase offset so butt joints never align vertically!
          const staggerU = (c % 6) * STD.SHINGLE_STAGGER;
          let shNum = 0;
          for (let u0 = -ohU - staggerU; u0 < ohU - 0.08; u0 += shW) {
            const ua = Math.max(-ohU, u0), ub = Math.min(ohU, u0 + shW);
            const rawW = ub - ua;
            if (rawW < IN(4.0)) continue;
            shNum++;
            const uMid = 0.5 * (ua + ub) * uExpand;
            const hw = Math.max(IN(1.8), rawW * 0.5 - uGap * 0.5);
            const uA = uMid - hw, uB = uMid + hw;
            const shId = `${parentId}::${wingTag}-SHNG-${sTag}C${c+1}-${shNum}`;
            const vHash = (c * 7 + shNum * 3) & 3;
            const shTint = shPalette[vHash];
            const isCut = rawW < shW - 0.06;
            const nCnt = rawW >= IN(30.0) ? 4 : (rawW >= IN(16.0) ? 3 : 2);
            const shMeta = {
              partId: shId, parentId, cat: "SHINGLE",
              name: `${wingTag} Slope ${sTag} — Course #${c+1}, Individual Architectural Shingle #${shNum}${isCut ? " (Cut Rake)" : ""}`,
              code: `ASTM D3462 / IRC R905.2 · Metric Laminated Architectural Shingle (5-5/8" Exposure, 7-5/8" Headlap, ${(c % 6) * 6}" Book Offset)`,
              dims: `${(rawW * 12).toFixed(2)}" Width${isCut ? " (Field-Cut @ Gable Rake)" : " (Full 39-3/8\" / 1,000 mm)"} × 13.25" Height × 1/4" Laminated Butt`,
              mat: "Dual-Layer Fiberglass Mat + Weathering-Grade Asphalt + Ceramic-Fired Mineral Granules & SureNail Strip",
              fasteners: `${nCnt} × 11-Ga (0.120") × 1-1/4" HDG 3/8"-Head Roofing Nails @ 6-1/8" Nail Line + Thermal Asphalt Sealant Strip`
            };
            const p0 = slpPt(s < 0 ? uA : uB, spButtE, dnC);
            const p1 = slpPt(s < 0 ? uB : uA, spButtE, dnC);
            const p2 = slpPt(s < 0 ? uB : uA, spHeadE, dnC);
            const p3 = slpPt(s < 0 ? uA : uB, spHeadE, dnC);
            mb.addSingleArchShingle3D(shMeta, p0, p1, p2, p3, nxR, nyR, nzR, rawW, shW, false, shTint, c + shNum, 10);

            // Emit the 4 (or 2–3 on cut rake pieces) Individual Clickable 1-1/4" Galvanized Roofing Nails along the SureNail Line!
            const nGrp = regFastGroup(
              parentId, shId, "ROOF_NAIL",
              `${wingTag} ${sTag} C${c+1}-S${shNum} Roofing Nail`,
              `11-Ga (0.120" Shank) × 1-1/4" Length · 3/8" (0.375") Flat Clout Head`,
              "ASTM A153 Hot-Dip Galvanized Steel",
              `Fastens Single Shingle ${wingTag} ${sTag} C${c+1}-#${shNum} @ 6-1/8" Nail Zone through Underlayment into 1/2" OSB Deck (IRC R905.2.6)`
            );
            const spNail = spButtE + IN(6.125);
            const dnNail = dnC + IN(0.16) + 0.42 * t;
            const spanU = uB - uA;
            for (let ni = 0; ni < nCnt; ni++) {
              const frac = nCnt === 1 ? 0.5 : (IN(1.0) / Math.max(IN(4.0), rawW)) + (ni / (nCnt - 1)) * Math.max(0.15, 1.0 - (IN(2.0) / Math.max(IN(4.0), rawW)));
              const un = uA + Math.min(0.96, Math.max(0.04, frac)) * spanU;
              const np = slpPt(un, spNail, dnNail);
              emitRoofNail(np[0], np[1], np[2], nxR, nyR, nzR, co, si, 0, nGrp, ni + 1, parentId, shId);
            }
          }
        }
      }
    });

    // 4. Ridge Peak Assembly: 4'-0" Molded Baffled Ridge Vent Sections + Individual 12"×12" Folded Saddle Ridge-Cap Shingles!
    if (isSteelRoof) {
      let rcIdx = 0;
      for (let u0 = -ohU; u0 < ohU - 0.1; u0 += 4.0) {
        rcIdx++;
        const rw = Math.min(4.0, ohU - u0);
        const uMid = (u0 + rw*0.5) * (1.0 + 0.10*t);
        uPart({
          partId: `${parentId}::${wingTag}-RIDGE-${rcIdx}`, parentId, cat: "TRIM",
          name: `${wingTag} Die-Formed 29-Ga Vented Steel Ridge Cap #${rcIdx}`,
          code: "MBMA / NFBA · 14.0\" Girth Profiled Foam-Closured Steel Ridge Cap",
          dims: `${fmtArchFtIn(rw,false)} × 14.0" Girth`,
          mat: "29-Ga Pre-Painted Steel", fasteners: "#12-14 × 1-1/2\" EPDM Stitch Screws @ Every Rib"
        }, uMid, 0, Math.max(0.2, rw - 0.15*t), STD.RIDGE_CAP_LEG*2, ridgeZ + dzClad + 1.8*t, ridgeZ + dzClad + 1.8*t + IN(2.0), roofHex, MAT.FLAT, 0.3, 11);
      }
    } else {
      const shExp = STD.SHINGLE_EXP, shH = STD.SHINGLE_H, shW = STD.SHINGLE_W;
      const nCourses = Math.max(2, Math.ceil((slopeLen - IN(2.0)) / shExp));
      const spAdvance = shExp + (shH - shExp + IN(1.45)) * t;
      const totalSlopeSpan = (nCourses - 1) * spAdvance + shH;
      const ridgeLiftZ = ridgeZ + dzClad + (totalSlopeSpan - slopeLen) * sinT * 0.42 + nCourses * IN(0.15) * (1.0 + 0.85 * t);
      const zVent = ridgeLiftZ + 0.95 * t;
      const zCapPeak = zVent + 1.55 * t;

      // (a) 4'-0" Molded Copolymer External-Baffle Ridge Vent Sections
      let rvIdx = 0;
      for (let u0 = -ohU + 0.5; u0 < ohU - 0.5; u0 += 4.0) {
        rvIdx++;
        const rw = Math.min(4.0, (ohU - 0.5) - u0);
        const uMid = (u0 + rw*0.5) * (1.0 + 0.12*t);
        uPart({
          partId: `${parentId}::${wingTag}-RVENT-${rvIdx}`, parentId, cat: "TRIM",
          name: `${wingTag} 4'-0" Molded Baffled Shingle-Over Ridge Vent Section #${rvIdx}`,
          code: "IRC R806.2 · 18 sq in/LF Net Free Area External-Baffle Ridge Vent",
          dims: `${fmtArchFtIn(rw,false)} × 11.5" Width × 3/4" Louvered Profile`,
          mat: "High-Density Impact-Modified Copolymer w/ Weather Filter",
          fasteners: "Pre-Slotted Nail Bosses @ 12\" O.C."
        }, uMid, 0, Math.max(0.2, rw - 0.14*t), IN(11.5), zVent, zVent + IN(0.85), "#1e293b", MAT.EPDM_RUBBER, 0.4, 11);
      }

      // (b) Every Individual 12.0" × 12.0" (5.0" Exposure) Folded Saddle Hip & Ridge Cap Shingle + 2 Ridge Nails Each!
      const capW = STD.RIDGE_CAP_SHNG_W; // 12.0" (1.0')
      const capExp = STD.RIDGE_CAP_EXP;  // 5.0"  (0.4167')
      const nCaps = Math.max(2, Math.ceil((ohU * 2.0 - capW) / capExp) + 1);
      const capStep = capExp + (capW - capExp + IN(1.2)) * t;
      const totalCapRun = (nCaps - 1) * capStep + capW;
      const halfLegV = IN(6.0) * cosT, legDropZ = IN(6.0) * sinT;
      for (let ci = 0; ci < nCaps; ci++) {
        const uA = -0.5 * totalCapRun + ci * capStep;
        const uB = uA + capW - IN(0.35) * t;
        const zPkC = zCapPeak + (ci % 6) * IN(0.10) * (1.0 - 0.5*t) + ci * IN(0.02);
        const capId = `${parentId}::${wingTag}-RCAP-${ci+1}`;
        const capMeta = {
          partId: capId, parentId, cat: "RIDGE_CAP",
          name: `${wingTag} Individual 12"×12" Folded Hip & Ridge Cap Shingle #${ci+1} (of ${nCaps})`,
          code: "IRC R905.2.8.2 · Pre-Cut Saddle Hip & Ridge Cap Shingle (5.0\" Weather Exposure, 7.0\" Headlap)",
          dims: `12.0" Length × 12.0" Girth (Two 6.0" Pitched Wings) × 1/4" Thick`,
          mat: "High-Profile Laminated Fiberglass-Asphalt Hip & Ridge Shingle w/ Thermal Sealant",
          fasteners: "2 × 11-Ga × 2-1/2\" Ring-Shank HDG Ridge-Vent Nails (@ 5-1/2\" Exposure Line)"
        };
        // Folded Two-Slope Saddle Geometry matching exact roof pitch!
        [-1, 1].forEach(s => {
          const nxC = -s * sinT * si, nyC = s * sinT * co, nzC = cosT;
          const e0 = xf(uA, s * halfLegV, zPkC - legDropZ), e1 = xf(uB, s * halfLegV, zPkC - legDropZ);
          const r0 = xf(uA, 0, zPkC), r1 = xf(uB, 0, zPkC);
          if (s < 0) mb.addSingleArchShingle3D(capMeta, e0, e1, r1, r0, nxC, nyC, nzC, IN(12.0), shW, true, roofHex, ci, 11);
          else mb.addSingleArchShingle3D(capMeta, e1, e0, r0, r1, nxC, nyC, nzC, IN(12.0), shW, true, roofHex, ci + 1, 11);
        });
        const rGrp = regFastGroup(parentId, capId, "ROOF_NAIL", `${wingTag} Ridge Cap #${ci+1} 2-1/2" Nail`,
          `11-Ga × 2-1/2" Hot-Dip Galvanized Ring-Shank Ridge-Vent Nail · 3/8" Head`, "ASTM A153 HDG Steel",
          `Fastens Folded Ridge Cap Shingle #${ci+1} through Baffled Ridge Vent into OSB Deck`);
        [-1, 1].forEach((s, sNi) => {
          const np = xf(uA + IN(5.6), s * halfLegV * 0.68, zPkC - legDropZ * 0.68 + 0.35 * t);
          emitRoofNail(np[0], np[1], np[2], -s*sinT*si, s*sinT*co, cosT, co, si, 0, rGrp, sNi + 1, parentId, capId);
        });
      }
    }
  };

  // Helper: Emit 4 true-thickness rotated perimeter walls around a rectangular footprint (leaves interior open!)
  const addRotPerimeterWallsWN = (cw, cn, lenX, lenY, z0, z1, thick, degCCW, hex, alpha, hitId, prio, matId, uvScale = 0.18) => {
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const xf = (lx, ly) => [-( -cw + lx*co - ly*si ), cn + lx*si + ly*co];
    const hx = lenX * 0.5, hy = lenY * 0.5, ht = thick * 0.5;
    const [sW, sN] = xf(0, -hy + ht);
    const [nW, nN] = xf(0,  hy - ht);
    const [eW, eN] = xf( hx - ht, 0);
    const [wW, wN] = xf(-hx + ht, 0);
    mb.addRotBoxWN(sW, sN, lenX, thick, z0, z1, degCCW, hex, alpha, 0.45, hitId, prio, matId, uvScale);
    mb.addRotBoxWN(nW, nN, lenX, thick, z0, z1, degCCW, hex, alpha, 0.45, hitId, prio, matId, uvScale);
    mb.addRotBoxWN(eW, eN, thick, Math.max(0.2, lenY - thick*2), z0, z1, degCCW, hex, alpha, 0.45, hitId, prio, matId, uvScale);
    mb.addRotBoxWN(wW, wN, thick, Math.max(0.2, lenY - thick*2), z0, z1, degCCW, hex, alpha, 0.45, hitId, prio, matId, uvScale);
  };

  // Helper: Clear Architectural Finished-Grade (EL. 0'-0") Perimeter Crushed-Limestone Drip Apron & Grade Contact Line!
  const emitGradePerimeterApronWN = (cw, cn, lenX, lenY, degCCW, apronW = 2.4) => {
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const xf3 = (lx, ly, lz) => [-cw + lx*co - ly*si, cn + lx*si + ly*co, lz];
    const hx = lenX * 0.5, hy = lenY * 0.5, ha = apronW * 0.5;
    const apHex = state.photoreal ? "#9ca3af" : "#94a3b8";
    const apAl  = state.layers.xrayGround ? 0.28 : 0.88;
    // 4 Crushed-Limestone Perimeter Drip Strips right at EL. 0'-0" (+0.01' .. +0.07')
    const [sW, sN] = [-( -cw - (-hy - ha)*si ), cn + (-hy - ha)*co];
    const [nW, nN] = [-( -cw - ( hy + ha)*si ), cn + ( hy + ha)*co];
    const [eW, eN] = [-( -cw + ( hx + ha)*co ), cn + ( hx + ha)*si];
    const [wW, wN] = [-( -cw + (-hx - ha)*co ), cn + (-hx - ha)*si];
    mb.addRotBoxWN(sW, sN, lenX + apronW*2, apronW, 0.005, 0.065, degCCW, apHex, apAl, 0.25, null, 1, MAT.ASPHALT_GRAV, 0.35);
    mb.addRotBoxWN(nW, nN, lenX + apronW*2, apronW, 0.005, 0.065, degCCW, apHex, apAl, 0.25, null, 1, MAT.ASPHALT_GRAV, 0.35);
    mb.addRotBoxWN(eW, eN, apronW, lenY, 0.005, 0.065, degCCW, apHex, apAl, 0.25, null, 1, MAT.ASPHALT_GRAV, 0.35);
    mb.addRotBoxWN(wW, wN, apronW, lenY, 0.005, 0.065, degCCW, apHex, apAl, 0.25, null, 1, MAT.ASPHALT_GRAV, 0.35);
    // Crisp Ground-to-Wall Intersection Datum Line (EL. 0'-0" FIN. GR.)
    const grCol = state.photoreal ? [0.07, 0.09, 0.12, 0.90] : [0.06, 0.82, 0.58, 0.96];
    const c0 = xf3(-hx-0.05, -hy-0.05, 0.08), c1 = xf3(hx+0.05, -hy-0.05, 0.08);
    const c2 = xf3(hx+0.05,  hy+0.05, 0.08), c3 = xf3(-hx-0.05,  hy+0.05, 0.08);
    mb.addLine(c0, c1, grCol); mb.addLine(c1, c2, grCol);
    mb.addLine(c2, c3, grCol); mb.addLine(c3, c0, grCol);
  };

  // --------------------------------------------------------------------------
  // 1. BASE TERRAIN (WITH BASEMENT EXCAVATION OPENING), S M-66 HWY & DRIVES
  // --------------------------------------------------------------------------
  // House full-basement footprint in geodetic survey (W, N): W = 154.5..179.3, N = 594.0..639.0
  if (state.photoreal && !state.layers.xrayGround) {
    // Surrounding Antrim County countryside apron (split around parcel so basement stays open)
    mb.addBoxWN(-3800, 0, -3200, 4800, -0.60, -0.22, "#46683c", 1.0, 0, null, 0, MAT.CARPET, 0.012);
    mb.addBoxWN(1450, 4800, -3200, 4800, -0.60, -0.22, "#46683c", 1.0, 0, null, 0, MAT.CARPET, 0.012);
    mb.addBoxWN(0, 1450, -3200, 0, -0.60, -0.22, "#46683c", 1.0, 0, null, 0, MAT.CARPET, 0.012);
    mb.addBoxWN(0, 1450, 1350, 4800, -0.60, -0.22, "#46683c", 1.0, 0, null, 0, MAT.CARPET, 0.012);
  }
  if (!state.layers.satGround || !groundTexReady) {
    const grassHex = state.photoreal ? "#5a8248" : (light ? "#c2dfb6" : "#24422c");
    const duffHex  = state.photoreal ? "#3e3023" : (light ? "#9b876e" : "#2d261e");
    mb.addBoxWN(0, 1320, 0, 330, -0.45, -0.10, grassHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.04);
    mb.addBoxWN(0, 1450, 330, 588.0, -0.45, -0.10, grassHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.04);
    mb.addBoxWN(0, 1450, 636.0, 1350, -0.45, -0.10, grassHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.04);
    mb.addBoxWN(0, 145.0, 588.0, 636.0, -0.45, -0.10, grassHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.04);
    mb.addBoxWN(173.5, 1450, 588.0, 636.0, -0.45, -0.10, grassHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.04);
    // Shaded pine-needle duff bed strictly within orthophoto-calibrated Red Pine Plantation
    mb.addBoxWN(902, 1319, 2, 468, -0.12, -0.085, duffHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.08);
    mb.addBoxWN(902, 1264, 468, 704, -0.12, -0.085, duffHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.08);
    mb.addBoxWN(1319, 1365, 330, 468, -0.12, -0.085, duffHex, ugAlpha, 0, null, 1, MAT.CARPET, 0.08);
  }

  // S M-66 State Highway along East Boundary (Centerline W = -33'-0", West MDOT ROW W = 0'-0")
  mb.addRotBoxPartWN({
    partId: "SITE-CIVIL::HWY-M66-SHOULDER", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
    name: "S M-66 State Highway Crushed-Aggregate Roadway Base & Shoulders",
    code: "MDOT Trunkline M-66 · 56'-0\" Graded Aggregate Corridor (West ROW W = 0'-0\")",
    dims: "56'-0\" Wide × 1,720' Frontage Corridor", mat: "MDOT 22A Dense-Graded Aggregate Shoulder", fasteners: "Compacted Subgrade Base"
  }, -34.0, 820.0, 56.0, 1720.0, -0.18, -0.05, 0, "#a8a29e", 0.95, 0, MAT.ASPHALT_GRAV, 0.12, 2);
  const hwyAsphaltMeta = {
    partId: "SITE-CIVIL::HWY-M66-ASPHALT", parentId: "SITE-CIVIL", relId: "SITE-CIVIL::HWY-M66-SHOULDER", cat: "SITE_CIVIL",
    name: "S M-66 Two-Lane State Highway Hot-Mix Asphalt Pavement & Striping",
    code: "MDOT Trunkline M-66 · Centerline W = -33'-0\" · Double-Yellow No-Passing + White Fog Lines",
    dims: "30'-0\" Paved Travel Lanes × 1,720' Frontage", mat: "Hot-Mix Bituminous Asphalt + Reflective Traffic Paint", fasteners: "Tack-Coated over Aggregate Base"
  };
  mb.addRotBoxPartWN(hwyAsphaltMeta, -33.0, 820.0, 30.0, 1720.0, -0.12, -0.02, 0, "#334155", 0.98, 0.15, MAT.ASPHALT_GRAV, 0.15, 2);
  if (!mb.catalogOnly && mb.effPartAlpha(1.0, hwyAsphaltMeta.partId, "SITE_CIVIL", hwyAsphaltMeta.relId, "SITE-CIVIL") > 0.15) {
    mb.addLine([32.6, -40, 0.02], [32.6, 1680, 0.02], [0.96, 0.76, 0.08, 0.92]);
    mb.addLine([33.4, -40, 0.02], [33.4, 1680, 0.02], [0.96, 0.76, 0.08, 0.92]);
    mb.addLine([19.2, -40, 0.02], [19.2, 1680, 0.02], [0.95, 0.97, 1.0, 0.82]);
    mb.addLine([46.8, -40, 0.02], [46.8, 1680, 0.02], [0.95, 0.97, 1.0, 0.82]);
  }
  [[508, "South Residential Drive (N=508')"], [790, "Central Farm Compound Drive (N=790')"], [1026, "North Building 7 Drive (N=1026')"]].forEach(([dn, dName], idx) => {
    const apId = `SITE-CIVIL::M66-APRON-${idx+1}`;
    mb.addRotBoxPartWN({
      partId: apId, parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
      name: `${dName} — M-66 Highway Gravel Approach Apron`,
      code: "MDOT Residential/Farm Commercial Driveway Approach",
      dims: "22'-0\" × 22'-0\" Compacted Gravel Throat", mat: "MDOT 22A/23A Road Gravel", fasteners: "Compacted over Ditch Culvert"
    }, -7.0, dn, 22.0, 22.0, -0.06, 0.01, 0, "#b8b0a4", 0.95, 0.2, MAT.ASPHALT_GRAV, 0.14, 3);
    mb.addRotBoxPartWN({
      partId: `SITE-CIVIL::M66-CULVERT-${idx+1}`, parentId: "SITE-CIVIL", relId: apId, cat: "SITE_CIVIL",
      name: `${dName} — 18" × 26'-0" Corrugated Galvanized Steel Ditch Culvert`,
      code: "MDOT ROW Drainage · 16-Ga Corrugated Metal Pipe (CMP) Storm Culvert",
      dims: "18.0\" Dia × 26'-0\" Length (@ Ditch Invert EL. -1'-2\")", mat: "G90 Hot-Dip Galvanized Corrugated Steel", fasteners: "Banded Coupler + Granular Bedding"
    }, -8.5, dn, 2.0, 26.0, -1.2, -0.15, 0, "#94a3b8", 1.0, 0.5, MAT.CORRUGATED, 0.5, 5);
  });
  // Roadside Mailbox & M-66 Sign
  mb.addRotBoxPartWN({
    partId: "SITE-CIVIL::MAILBOX-POST", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
    name: "Roadside Rural Mail Delivery 4×4 Treated Wood Post (N=496')",
    code: "USPS Domestic Mail Manual · Roadside Post @ 42\" Mailbox Bottom",
    dims: "4\" × 4\" × 3'-7\" Above Grade", mat: "Pressure-Treated Pine", fasteners: "Direct-Embedded in MDOT Shoulder"
  }, -11.0, 496.0, 0.4, 0.4, 0, 3.6, 0, "#78350f", 1, 0.4, MAT.WOOD_RED, 0.25, 6);
  mb.addRotBoxPartWN({
    partId: "SITE-CIVIL::MAILBOX-BOX", parentId: "SITE-CIVIL", relId: "SITE-CIVIL::MAILBOX-POST", cat: "HARDWARE",
    name: "USPS Rural Galvanized Steel Mailbox (#7214 S M-66 Hwy)",
    code: "USPS STD-7B Approved Rural Curbside Mailbox",
    dims: "19.0\" × 12.0\" × 8.5\" Steel Tunnel Box", mat: "Powder-Coated Black Galvanized Steel", fasteners: "4 × #10 Lag Screws to Mounting Board"
  }, -11.0, 496.0, 1.6, 1.0, 3.6, 4.3, 0, "#1e293b", 1, 0.5, MAT.FLAT, 0.25, 8);
  mb.addRotBoxPartWN({
    partId: "SITE-CIVIL::SIGN-7214-POST", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
    name: "Antrim County 911 Reflective Address Sign Steel U-Channel Post (N=730')",
    code: "MDOT / County 911 Emergency Address Marker Support",
    dims: "2.0 lb/ft Galvanized U-Channel Post × 6'-6\" H", mat: "Galvanized Rolled Steel", fasteners: "Driven 3'-0\" into Shoulder"
  }, -12.05, 730.0, 0.3, 0.4, 0, 6.5, 0, "#64748b", 1, 0.4, MAT.FLAT, 0.25, 6);
  mb.addRotBoxPartWN({
    partId: "SITE-CIVIL::SIGN-7214-PLATE", parentId: "SITE-CIVIL", relId: "SITE-CIVIL::SIGN-7214-POST", cat: "HARDWARE",
    name: "Green Reflective '7214' Emergency 911 Address Plaque",
    code: "MUTCD / Antrim County 911 High-Intensity Prismatic Reflective Sign",
    dims: "6.0\" × 28.8\" × 0.080\" Aluminum Blade", mat: " Engineer-Grade Green Reflective Sheeting on Aluminum", fasteners: "2 × 5/16\" Stainless Sign Bolts"
  }, -12.05, 730.0, 0.5, 2.4, 5.2, 6.8, 0, "#15803d", 1, 0.6, MAT.FLAT, 0.25, 8);

  {
    const gravHex = light ? "#d6cfc2" : "#8c8478";
    const gravAlpha = (state.layers.satGround && groundTexReady) ? (state.photoreal ? 0.46 : 0.68) : 0.94;
    const zDrv = (state.layers.satGround && groundTexReady) ? 0.025 : -0.02;
    mb.addRibbonPartWN({
      partId: "SITE-CIVIL::DRIVE-SOUTH", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
      name: "South Residential Driveway (M-66 N=508' -> Attached Garage Apron)",
      code: "Ortho-Calibrated Gravel Residential Approach Drive", dims: "17'-0\" Wide × ~240' Run", mat: "Compacted MDOT 22A/23A Crushed Gravel", fasteners: "Graded over Glacial Outwash Sand"
    }, [[-18,500],[85,508],[148,526],[190,550],[209,567]], 8.5, zDrv, gravHex, gravAlpha, MAT.ASPHALT_GRAV, 0.16, 3);
    mb.addRibbonPartWN({
      partId: "SITE-CIVIL::DRIVE-CENTRAL", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
      name: "Central Compound Main Farm Driveway (M-66 N=790' -> Building 5/6 Shop Yard)",
      code: "Ortho-Calibrated Heavy Truck/Equipment Compound Drive", dims: "18'-0\" Wide × ~205' Run", mat: "Compacted Crushed Limestone/Gravel", fasteners: "Heavy Equipment Subbase"
    }, [[-18,790],[95,795],[152,802],[185,805]], 9.0, zDrv, gravHex, gravAlpha, MAT.ASPHALT_GRAV, 0.16, 3);
    mb.addRibbonPartWN({
      partId: "SITE-CIVIL::DRIVE-NORTH", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
      name: "North Barn 7 Service Driveway (M-66 N=1026' -> Building 7 MTR-02)",
      code: "Ortho-Calibrated North Agricultural Access Drive", dims: "16'-0\" Wide × ~118' Run", mat: "Compacted Road Gravel", fasteners: "Direct Bearing on Sandy Outwash"
    }, [[-18,1026],[55,1026],[98,1038]], 8.0, zDrv, gravHex, gravAlpha, MAT.ASPHALT_GRAV, 0.16, 3);
    mb.addRibbonPartWN({
      partId: "SITE-CIVIL::DRIVE-COMPOUND-LOOP", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
      name: "Interior Compound Connector Loop (Central Shop Yard -> Building 4 -> House)",
      code: "Ortho-Calibrated Internal Compound Circulation Drive", dims: "18'-0\" Wide × ~215' Arc", mat: "Compacted Gravel", fasteners: "Graded Compound Subbase"
    }, [[168,798],[198,764],[226,724],[248,682],[256,645],[254,612]], 9.0, zDrv, gravHex, gravAlpha, MAT.ASPHALT_GRAV, 0.16, 3);
    mb.addRibbonPartWN({
      partId: "SITE-CIVIL::DRIVE-BARN-LANE", parentId: "SITE-CIVIL", cat: "SITE_CIVIL",
      name: "West Barn Yard & Livestock Alley Haul Lane (Building 4 -> Buildings 3, 2 & 1)",
      code: "Ortho-Calibrated Agricultural Implement & Hay Haul Lane", dims: "19'-0\" Wide × ~440' Run", mat: "Compacted Gravel & Native Sand-Gravel", fasteners: "Graded Farm Lane"
    }, [[248,682],[406,656],[422,388]], 9.5, zDrv, gravHex, gravAlpha, MAT.ASPHALT_GRAV, 0.16, 3);
  }

  // Legal 6-Vertex PLSS Parcel Boundary (44.18 Acres)
  const bnd = [[0,0],[0,1350],[1450,1350],[1450,330],[1320,330],[1320,0],[0,0]];
  for (let i = 0; i < bnd.length - 1; i++) {
    mb.addCadLine([-bnd[i][0], bnd[i][1], 0.20], [-bnd[i+1][0], bnd[i+1][1], 0.20], [0.98, 0.22, 0.28, 0.95]);
  }

  // --------------------------------------------------------------------------
  // 2. CALIBRATED SURVEY GRID (EL. 0'-0" Datum Plane)
  // --------------------------------------------------------------------------
  if (state.gridMode !== "off" && !state.photoreal) {
    if (state.gridMode === "10") {
      for (let w = 80; w <= 680; w += 10) {
        if (w % 50 === 0) continue;
        mb.addCadLine([-w, 360, 0.06], [-w, 1230, 0.06], [1.0, 0.92, 0.25, 0.24]);
      }
      for (let n = 360; n <= 1230; n += 10) {
        if (n % 50 === 0) continue;
        mb.addCadLine([-80, n, 0.06], [-680, n, 0.06], [1.0, 0.92, 0.25, 0.24]);
      }
    }
    const step = state.gridMode === "100" ? 100 : 50;
    for (let w = 0; w <= 1450; w += step) {
      const maj = (w % 100 === 0);
      const nMin = w > 1320 ? 330 : 0;
      mb.addCadLine([-w, nMin, 0.09], [-w, 1350, 0.09], maj ? [0.0, 0.90, 1.0, 0.65] : [1.0, 0.90, 0.25, 0.38]);
      if (maj && w > 0 && w <= 1400) {
        hudLabels.push({ id: null, text: "W=" + w + "'", sub: "", x: -w, y: w <= 700 ? 555 : 345, z: 0.5, maxDist: 950, kind: "grid" });
      }
    }
    for (let n = 0; n <= 1350; n += step) {
      const maj = (n % 100 === 0);
      const wMax = n < 330 ? 1320 : 1450;
      mb.addCadLine([0, n, 0.09], [-wMax, n, 0.09], maj ? [0.0, 0.90, 1.0, 0.65] : [1.0, 0.90, 0.25, 0.38]);
      if (maj && n >= 100 && n <= 1300) {
        hudLabels.push({ id: null, text: "N=" + n + "'", sub: "", x: -42, y: n, z: 0.5, maxDist: 1050, kind: "grid" });
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. ORTHO-CALIBRATED ROTATIONAL PADDOCK FENCES & LIVESTOCK TRANSFER ALLEYS
  //    South Block: SP-1..SP-5 + 16' Barn #1 Transfer Alley + Gas-Well Pad Notch
  //    North Block: NP-1..NP-7 (L-Shape) + 18' North Livestock Transfer Alley
  // --------------------------------------------------------------------------
  if (catalogPass || state.layers.fences) {
    const zFenceAt = (!catalogPass && state.terrain3D && typeof sampleLidarDZ === "function") ? ((w, n) => sampleLidarDZ(w, n) - 0.12) : null;
    let fenceSeq = 0, gateSeq = 0;
    const fRun = (wA, nA, wB, nB, gate = false, zoneLbl = "Paddock Fence") => {
      fenceSeq++;
      const L = Math.hypot(wB - wA, nB - nA);
      const fid = `LAND-PINES::FENCE-${String(fenceSeq).padStart(2, "0")}`;
      const nPostsEst = Math.max(2, Math.round(L / 16.0)) + 1;
      const fenceMeta = {
        partId: fid, parentId: "LAND-PINES", cat: "FENCE_RUN",
        name: `${zoneLbl} — Woven-Wire Fence Line #${fenceSeq} (${Math.round(L)}' Run)`,
        code: "Ortho-Calibrated Rotational Livestock Fence · 48\" Woven Sheep/Goat Mesh + Top Hot-Wire",
        dims: `${fmtArchFtIn(L, false)} Span × 4'-6" Post Height (~${nPostsEst} Wood Posts @ 16' O.C. + H-Braces)`,
        mat: "12.5-Ga Galvanized Stay-Tuff Woven Mesh + High-Tensile Electric Offset + Treated Wood Posts",
        fasteners: "1-3/4\" Galvanized Barbed Fence Staples + High-Tensile Crimp Sleeves & Pinlock Insulators"
      };
      let gateMeta = null;
      if (gate !== false && gate !== null && L >= 18.0) {
        gateSeq++;
        gateMeta = {
          partId: `LAND-PINES::GATE-${String(gateSeq).padStart(2, "0")}`,
          parentId: "LAND-PINES", relId: fid, cat: "FARM_GATE",
          name: `12'-0" Galvanized 5-Bar Tubular Livestock Farm Gate #${gateSeq} (${zoneLbl})`,
          code: "Heavy-Duty 16-Ga 1-3/4\" Round Tubular Steel Pasture Gate",
          dims: "12'-0\" Wide × 50\" High · 5 Horizontal Rails + Vertical Z-Brace",
          mat: "Hot-Dip Galvanized Tubular Steel + Chain Snap Latch",
          fasteners: "2 × 3/4\"×12\" Threaded J-Bolt Hinge Pins Through 6\" Treated Gate Post"
        };
      }
      mb.addFenceRunWN(wA, nA, wB, nB, gate, zFenceAt, fenceMeta, gateMeta);
    };

    // --- A. SOUTH PASTURE BLOCK (SP-1..SP-5, W = 55'–836', N = 18'–534') ---
    // South perimeter w/ 158'×42' Gas-Well Pad Notch around Green River B4-8 (W=276'–434', N=18'–60')
    fRun(55,  18, 276, 18, false, "South Pasture SP-1 South Perimeter");
    fRun(276, 18, 276, 60, false, "South Pasture Gas-Well Pad East Notch");
    fRun(276, 60, 434, 61, false, "South Pasture Gas-Well Pad North Notch");
    fRun(434, 61, 434, 24, false, "South Pasture Gas-Well Pad West Notch");
    fRun(434, 24, 524, 26, false, "South Pasture SP-1 West South-Line");
    fRun(524, 26, 625, 28, false, "South Pasture SP-2 South Perimeter");
    fRun(625, 28, 716, 30, false, "South Pasture SP-3 South Perimeter");
    fRun(716, 30, 836, 33, false, "South Pasture SP-4 South Perimeter");

    // East roadside fence & NE Wing perimeter (W = 55'–392', N = 18'–408')
    fRun(55,  18,  55,  372, false, "South Pasture SP-1 East M-66 Setback Line");
    fRun(55,  372, 382, 408, 0.88,  "South Pasture SP-1 North Perimeter");
    fRun(382, 408, 392, 326, false, "South Pasture SP-1 NW Alley Corner");

    // 16-ft South Livestock Transfer Alley along South side of Building 1 (STR-03)
    fRun(392, 326, 500, 336, 0.36,  "South 16' Transfer Alley (SP-1 Entry)");
    fRun(500, 336, 614, 346, 0.50,  "South 16' Transfer Alley (SP-2 Entry)");
    fRun(614, 346, 640, 349, false, "South 16' Transfer Alley West End");
    fRun(441, 331, 441, 355, 0.50,  "South 16' Transfer Alley Cross-Gate");

    // West perimeter & NW L-extension West of Building 1 / SW of Building 2
    fRun(836, 33,  816, 382, false, "South Pasture SP-4 West Pine-Edge Line");
    fRun(816, 382, 805, 534, false, "South Pasture SP-5 West Pine-Edge Line");
    fRun(805, 534, 702, 520, false, "South Pasture SP-5 North Perimeter");
    fRun(702, 520, 604, 506, 0.76,  "South Pasture SP-5 NE Barn-2 Gate Line");
    fRun(604, 506, 612, 420, false, "South Pasture SP-5 East Barn-1 Return");

    // South Pasture interior N/S & E/W paddock dividers (SP-1..SP-5)
    fRun(524, 26,  500, 336, 0.86,  "South Pasture SP-1 / SP-2 N-S Divider");
    fRun(625, 28,  614, 346, 0.86,  "South Pasture SP-2 / SP-3 N-S Divider");
    fRun(716, 30,  708, 372, 0.88,  "South Pasture SP-3 / SP-4 N-S Divider");
    fRun(708, 372, 702, 520, 0.50,  "South Pasture SP-5 East Divider");
    fRun(708, 372, 816, 382, 0.28,  "South Pasture SP-4 / SP-5 E-W Divider");

    // --- B. NORTH PASTURE BLOCK (NP-1..NP-7, W = 266'–946', N = 720'–1,262') ---
    // 18-ft North Livestock Transfer Alley (Outer N = 1,262', Inner N = 1,244' w/ 12' Gate per Paddock!)
    fRun(266, 1262, 946, 1262, false, "North 18' Transfer Alley Outer North Boundary");
    fRun(266, 1244, 364, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-1 Gate");
    fRun(364, 1244, 472, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-2 Gate");
    fRun(472, 1244, 578, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-3 Gate");
    fRun(578, 1244, 682, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-4 Gate");
    fRun(682, 1244, 782, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-5 Gate");
    fRun(782, 1244, 886, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-6 Gate");
    fRun(886, 1244, 946, 1244, 0.50,  "North 18' Transfer Alley — Paddock NP-7 Gate");

    // East Wing perimeter & N/S dividers (NP-1..NP-3: W = 266'–578', N = 1,028'–1,244')
    fRun(266, 1028, 266, 1262, 0.08,  "North Pasture NP-1 East Entry Line");
    fRun(266, 1028, 364, 1030, false, "North Pasture NP-1 South Perimeter");
    fRun(364, 1030, 472, 1032, false, "North Pasture NP-2 South Perimeter");
    fRun(472, 1032, 577, 1034, false, "North Pasture NP-3 South Perimeter");
    fRun(364, 1030, 364, 1244, false, "North Pasture NP-1 / NP-2 N-S Divider");
    fRun(472, 1032, 472, 1244, false, "North Pasture NP-2 / NP-3 N-S Divider");

    // L-Step Spine & Deep West Block N/S dividers + West/South perimeter (NP-4..NP-7)
    fRun(575, 720,  577, 1034, 0.12,  "North Pasture NP-4 East L-Step Spine");
    fRun(577, 1034, 578, 1244, false, "North Pasture NP-3 / NP-4 N-S Divider");
    fRun(678, 724,  682, 1244, false, "North Pasture NP-4 / NP-5 N-S Divider");
    fRun(780, 728,  782, 1244, false, "North Pasture NP-5 / NP-6 N-S Divider");
    fRun(884, 732,  886, 1244, false, "North Pasture NP-6 / NP-7 N-S Divider");
    fRun(944, 735,  946, 1262, false, "North Pasture NP-7 West Woods-Edge Line");
    fRun(575, 720,  678, 724,  0.35,  "North Pasture NP-4 South Shelter Gate Line");
    fRun(678, 724,  780, 728,  false, "North Pasture NP-5 South Perimeter");
    fRun(780, 728,  884, 732,  false, "North Pasture NP-6 South Perimeter");
    fRun(884, 732,  944, 735,  false, "North Pasture NP-7 South Perimeter");
  }

  // --------------------------------------------------------------------------
  // 4. MATURE RED PINE PLANTATION (~6.5 ACRES, ORTHO-LOCKED) & COMPOUND TREES
  //    Calibrated to 1 ft/px USGS/ESRI Orthophoto: W = 902'–1,365', N = 0'–704'
  //    Dense 13.0' N–S rows × 13.6' spacing w/ 18'–22' interlocking mature crowns!
  // --------------------------------------------------------------------------
  if (catalogPass || state.treeMode !== "off") {
    const tAlpha = (!catalogPass && state.treeMode === "ghost") ? 0.26 : 1.0;
    const pinePalettes = [
      ["#143818", "#1b4920", "#225627"],
      ["#123316", "#18421c", "#1e4e22"],
      ["#173e1b", "#1f5023", "#275e2b"],
      ["#153a19", "#1c4a20", "#235728"]
    ];
    const zTreeAt = (w, n) => (!catalogPass && state.terrain3D && typeof sampleLidarDZ === "function") ? (sampleLidarDZ(w, n) - 0.15) : 0.0;

    for (let row = 0; row <= 35; row++) {
      const pwBase = 911.5 + row * 13.0;
      let rowTreeSeq = 0;
      for (let col = 0; col <= 50; col++) {
        const pnBase = 10.0 + col * 13.6 + (row % 2) * 4.2;
        const h1 = ((row * 73 + col * 37) % 100) / 100.0;
        const h2 = ((row * 29 + col * 91) % 100) / 100.0;
        const w = pwBase + (h1 - 0.5) * 2.4;
        const n = pnBase + (h2 - 0.5) * 3.0;

        const wMin = 912.0 - 3.0 * (n / 700.0);
        const nMax = w > 1205.0 ? (695.0 - 0.42 * (w - 1205.0)) : 695.0;
        const wMax = n < 330.0 ? 1311.0 : (n < 468.0 ? 1356.0 : 1254.0);
        if (n < 9.0 || n > nMax || w < wMin || w > wMax) continue;
        // Preserve real N–S two-track woods lane at W ≈ 1,274'
        if (Math.abs(w - 1274.0) < 6.8) continue;

        rowTreeSeq++;
        const edgeDist = Math.min(w - wMin, wMax - w, n - 9.0, nMax - n);
        const isEdge = edgeDist < 14.0;
        const height = (isEdge ? 51.0 : 57.5) + h2 * (isEdge ? 6.5 : 10.5);
        const crownR = 8.8 + h1 * 2.2;
        const rotRad = (row * 1.37 + col * 2.19) % 6.283;
        const pal = pinePalettes[(row * 3 + col * 5) & 3];
        const rStr = String(row + 1).padStart(2, "0"), tStr = String(rowTreeSeq).padStart(2, "0");
        mb.addMatureRedPineWN(w, n, zTreeAt(w, n), height, crownR, rotRad, pal[0], pal[1], pal[2], tAlpha, {
          partId: `LAND-PINES::PINE-R${rStr}-T${tStr}`, parentId: "LAND-PINES", cat: "TREE_PINE",
          name: `Red Pine Plantation Row #${row + 1} — Tree #${rowTreeSeq}`,
          code: "Pinus resinosa · Ortho-Calibrated 13.0' × 13.6' Mature Timber Stand",
          dims: `${height.toFixed(1)}' Height × ${(crownR * 2).toFixed(1)}' Crown (@ W=${Math.round(w)}', N=${Math.round(n)}')`,
          mat: "Mature Self-Pruned Red Pine Sawtimber", fasteners: "Deep Tap & Lateral Root System in Kalkaska Sand"
        });
      }
    }
    // Small mature pine pocket inside SW parcel notch corner (W=1406..1436, N=346..414)
    [[1412,350,56],[1428,358,58],[1410,374,60],[1430,384,57],[1414,400,55],[1432,410,54]].forEach(([sw,sn,sh], i) => {
      const pal = pinePalettes[i & 3];
      mb.addMatureRedPineWN(sw, sn, zTreeAt(sw, sn), sh, 9.4, i * 1.1, pal[0], pal[1], pal[2], tAlpha, {
        partId: `LAND-PINES::PINE-SW-0${i+1}`, parentId: "LAND-PINES", cat: "TREE_PINE",
        name: `SW Parcel Notch Pocket Red Pine #${i+1}`,
        code: "Pinus resinosa · SW Corner Woodlot Pocket",
        dims: `${sh}.0' Height × 18.8' Crown (@ W=${sw}', N=${sn}')`,
        mat: "Mature Red Pine", fasteners: "Root System in SlopingKalkaska Sand"
      });
    });

    if (!catalogPass) {
      const pinePoly = [[902,2],[901,704],[1205,704],[1264,678],[1264,468],[1365,468],[1365,330],[1319,330],[1319,2],[902,2]];
      curPickBoxes.push(
        { id: "LAND-PINES", cx: -1110.5, cy: 235.0, hx: 208.5, hy: 233.0, rad: 0, z0: 0, z1: 64, prio: 1, poly: pinePoly },
        { id: "LAND-PINES", cx: -1083.0, cy: 586.0, hx: 181.0, hy: 118.0, rad: 0, z0: 0, z1: 64, prio: 1, noOutline: true },
        { id: "LAND-PINES", cx: -1342.0, cy: 399.0, hx: 23.0,  hy: 69.0,  rad: 0, z0: 0, z1: 64, prio: 1, noOutline: true }
      );
    }
    hudSink.push({ id: "LAND-PINES", text: "Red Pine Plantation", sub: "~6.5 Acres · Closed Canopy +64'", x: -1095, y: 365, z: 68, minDist: 220, kind: "bldg" });

    const compoundTrees = [
      [348, 668, 52, "pine", "West Building-4 Windbreak Pine #1"],
      [362, 695, 50, "pine", "West Building-4 Windbreak Pine #2"],
      [344, 636, 48, "pine", "Playhouse Grove Shade Pine"],
      [298, 724, 44, "decid", "LP-02/03 North Tank-Shade Hardwood #1"],
      [322, 734, 42, "decid", "LP-02/03 North Tank-Shade Hardwood #2"],
      [96,  768, 38, "decid", "East Central-Drive Lawn Hardwood #1"],
      [120, 780, 36, "decid", "East Central-Drive Lawn Hardwood #2"],
      [82,  602, 34, "decid", "East Front-Lawn Ornamental Shade Tree"],
      [246, 578, 38, "pine", "SW Transformer-Pole Conifer Pine"]
    ];
    compoundTrees.forEach(([tw, tn, th, tk, tName], idx) => mb.addTreeWN(tw, tn, th, tk, tAlpha, zTreeAt(tw, tn), {
      partId: `LAND-PINES::CMPD-TREE-0${idx+1}`, parentId: "LAND-PINES", cat: tk === "pine" ? "TREE_PINE" : "TREE_DECID",
      name: `${tName} (${th}' H)`,
      code: "Ortho-Verified Compound Yard & Windbreak Tree",
      dims: `${th}.0' Height (@ W=${tw}', N=${tn}')`,
      mat: tk === "pine" ? "Mature Conifer Timber" : "Mature Northern Hardwood (Maple / Oak)", fasteners: "Established Yard Root Zone"
    }));
  }

  // --------------------------------------------------------------------------
  // 5. STR-10 OUTDOOR FULL-COURT SPORT COURT (T.O.S. +0'-2", Rim +10'-2")
  //    Geodetically Calibrated to USGS/ESRI 1ft/px Ortho + Listing Drone Aerials:
  //    45'-0" × 82'-0" Paved Court @ (W=152.2', N=710.4'), +37.5° WSW->ENE (~22' Clear Lawn NNE of House!)
  // --------------------------------------------------------------------------
  {
    const cw = 152.2, cn = 710.4, lenX = 82.0, lenY = 45.0, deg = 37.5;
    const rad = deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const xf = (lx, ly, lz) => [-cw + lx*co - ly*si, cn + lx*si + ly*co, lz];
    const slabMeta = {
      partId: "STR-10::COURT-SLAB", parentId: "STR-10", cat: "FLOOR_SLAB",
      name: "Outdoor Full-Court 82'×45' Paved Basketball / Sport Court Slab & Striping",
      code: "Ortho + Drone-Verified Full-Court Athletic Pad (+37.5° WSW–ENE)",
      dims: "82'-0\" × 45'-0\" (3,690 sq ft · T.O.S. EL. +0'-2\")",
      mat: "Paved Concrete / Asphalt Athletic Pad + White Court Markings", fasteners: "Compacted Sand/Gravel Base"
    };
    mb.addRotBoxPartWN(slabMeta, cw, cn, lenX, lenY, 0.02, 0.20, deg, "#64748b", 0.96, 0.55, MAT.CONCRETE, 0.14, 4);

    if (!mb.catalogOnly && mb.effPartAlpha(1.0, slabMeta.partId, slabMeta.cat, null, "STR-10") > 0.15) {
      const cLine = [0.96, 0.98, 1.0, 0.82];
      const poly = (pts) => { for (let i = 0; i < pts.length - 1; i++) mb.addLine(xf(pts[i][0],pts[i][1],0.23), xf(pts[i+1][0],pts[i+1][1],0.23), cLine); };
      poly([[-37,-19],[37,-19],[37,19],[-37,19],[-37,-19]]);
      poly([[0,-19],[0,19]]);
      const ccPts = []; for (let i = 0; i <= 16; i++) { const a = (i/16)*Math.PI*2; ccPts.push([6*Math.cos(a), 6*Math.sin(a)]); }
      poly(ccPts);
      [-1, 1].forEach(side => {
        const bx = side * 37, kx = side * 18;
        poly([[bx, -6], [kx, -6], [kx, 6], [bx, 6]]);
        const arc = [];
        for (let i = 0; i <= 14; i++) {
          const a = -Math.PI*0.42 + (i/14)*Math.PI*0.84;
          arc.push([bx - side * (3.5 + 18.5 * Math.cos(a)), 18.5 * Math.sin(a)]);
        }
        poly(arc);
      });
    }

    // WSW Wood-Post & Galvanized Top-Rail Wire Backstop Fence (Verified in Listing-Aerial-North-Rear-and-Garage.png)
    const bsMainMeta = {
      partId: "STR-10::BACKSTOP-WSW", parentId: "STR-10", cat: "FENCE_RUN",
      name: "Sport Court WSW Baseline 7'-6\" Wire Ball-Backstop Fence (44'-5\" Span)",
      code: "[PHOTO-VERIFIED] Wood-Post & Galvanized Top-Rail Chain-Link/Wire Backstop",
      dims: "44'-5\" Wide × 7'-6\" High (6 Posts @ 8'-10\" O.C.)", mat: "Treated Posts + Galvanized Wire Mesh & Rails", fasteners: "Tension Bands & Post Ties"
    };
    if (!mb.catalogOnly && mb.effPartAlpha(1.0, bsMainMeta.partId, bsMainMeta.cat, null, "STR-10") > 0.05) {
      const fCol = [0.76, 0.78, 0.82, 0.88];
      const fencePosts = [[-43.5,-22.2],[-43.5,-13.3],[-43.5,-4.4],[-43.5,4.4],[-43.5,13.3],[-43.5,22.2],[-34.5,-22.2],[-25.5,-22.2],[-34.5,22.2],[-25.5,22.2]];
      fencePosts.forEach(([px, py]) => mb.addLine(xf(px, py, 0.2), xf(px, py, 7.6), fCol));
      [0.3, 3.9, 7.5].forEach(rz => {
        mb.addLine(xf(-43.5,-22.2,rz), xf(-43.5,22.2,rz), fCol);
        mb.addLine(xf(-43.5,-22.2,rz), xf(-25.5,-22.2,rz), fCol);
        mb.addLine(xf(-43.5, 22.2,rz), xf(-25.5, 22.2,rz), fCol);
      });
    }
    mb.addRotBoxPartWN(bsMainMeta, -(-cw - 43.5*co), cn - 43.5*si, 0.16, 44.4, 0.20, 7.5, deg, "#94a3b8", 0.20, 0.3, MAT.TILE, 1.2, 6);
    const swX = -cw - 34.5*co - (-22.2)*si, swY = cn - 34.5*si + (-22.2)*co;
    mb.addRotBoxPartWN({
      partId: "STR-10::BACKSTOP-SSE", parentId: "STR-10", relId: "STR-10::BACKSTOP-WSW", cat: "FENCE_RUN",
      name: "Sport Court SSE Side Return 7'-6\" Wire Backstop Wing (18'-0\")",
      code: "[PHOTO-VERIFIED] Side Return Ball-Containment Wing", dims: "18'-0\" × 7'-6\" High", mat: "Treated Posts + Galvanized Wire Mesh", fasteners: "Corner Tension Band"
    }, -swX, swY, 18.0, 0.16, 0.20, 7.5, deg, "#94a3b8", 0.20, 0.3, MAT.TILE, 1.2, 6);
    const nwX = -cw - 34.5*co - (22.2)*si, nwY = cn - 34.5*si + (22.2)*co;
    mb.addRotBoxPartWN({
      partId: "STR-10::BACKSTOP-NNW", parentId: "STR-10", relId: "STR-10::BACKSTOP-WSW", cat: "FENCE_RUN",
      name: "Sport Court NNW Side Return 7'-6\" Wire Backstop Wing (18'-0\")",
      code: "[PHOTO-VERIFIED] Side Return Ball-Containment Wing", dims: "18'-0\" × 7'-6\" High", mat: "Treated Posts + Galvanized Wire Mesh", fasteners: "Corner Tension Band"
    }, -nwX, nwY, 18.0, 0.16, 0.20, 7.5, deg, "#94a3b8", 0.20, 0.3, MAT.TILE, 1.2, 6);

    [[-1, "#334155", 5.4, "WSW"], [1, "#0f172a", 5.0, "ENE"]].forEach(([s, pHex, bw, endTag]) => {
      const postId = `STR-10::HOOP-${endTag}-POST`, brdId = `STR-10::HOOP-${endTag}-BOARD`, rimId = `STR-10::HOOP-${endTag}-RIM`;
      const px = -cw + s*39.5*co, py = cn + s*39.5*si;
      mb.addRotBoxPartWN({
        partId: postId, parentId: "STR-10", cat: "POST",
        name: `Sport Court ${endTag} Heavy-Wall Square Steel Basketball Goal Post`,
        code: "NCAA / NFHS · 5\"×5\" Heavy-Wall Tubular Steel In-Ground Goal Mast",
        dims: "5.4\" × 5.4\" × 10'-8\" Above Slab (+ 48\" Concrete Pier)", mat: "Powder-Coated Structural Steel Tube", fasteners: "4 × J-Bolt Pier Base / Direct Concrete Embedment"
      }, -px, py, 0.45, 0.45, 0.20, 10.8, deg, pHex, 1, 0.5, MAT.FLAT, 0.25, 8);
      const bx = -cw + s*37.7*co, by = cn + s*37.7*si;
      mb.addRotBoxPartWN({
        partId: brdId, parentId: "STR-10", relId: postId, cat: "HARDWARE",
        name: `Sport Court ${endTag} ${bw.toFixed(1)}' Tempered Acrylic/Glass Backboard`,
        code: "Regulation Rectangular Basketball Backboard & Extension Arm",
        dims: `${fmtArchFtIn(bw, false)} Wide × 3'-4" High (@ EL. +9'-0"..+12'-4")`, mat: "Tempered Acrylic/Glass + Steel Perimeter Frame", fasteners: "4-Bolt Extension Boom Bracket to Goal Mast"
      }, -bx, by, 0.22, bw, 9.0, 12.3, deg, "#f8fafc", 0.94, 0.8, MAT.FLAT, 0.25, 9);
      const rx = -cw + s*36.4*co, ry = cn + s*36.4*si;
      mb.addRotBoxPartWN({
        partId: rimId, parentId: "STR-10", relId: brdId, cat: "HARDWARE",
        name: `Sport Court ${endTag} 18" Breakaway Steel Rim & Nylon Net (+10'-0" Above Court)`,
        code: "Regulation 18\" I.D. Spring-Loaded Breakaway Goal Ring (EL. +10'-2\")",
        dims: "18.0\" Dia Orange Powder-Coated Steel Ring + 12-Loop Net", mat: "5/8\" Solid Alloy Steel Ring + Nylon Net", fasteners: "4 × 3/8\" Grade-5 Bolts Through Backboard & Goal Arm"
      }, -rx, ry, 1.6, 1.6, 9.95, 10.12, deg, "#ea580c", 1, 0.6, MAT.FLAT, 0.25, 10);
      mb.addRotBoxPartWN({
        partId: rimId, parentId: "STR-10", relId: brdId, cat: "HARDWARE",
        name: `Sport Court ${endTag} 18" Breakaway Steel Rim & Nylon Net (+10'-0" Above Court)`,
        code: "Regulation 18\" I.D. Spring-Loaded Breakaway Goal Ring (EL. +10'-2\")",
        dims: "18.0\" Dia Orange Powder-Coated Steel Ring + 12-Loop Net", mat: "5/8\" Solid Alloy Steel Ring + Nylon Net", fasteners: "4 × 3/8\" Grade-5 Bolts Through Backboard & Goal Arm"
      }, -rx, ry, 1.3, 1.3, 8.7, 9.95, deg, "#ffffff", 0.35, 0.4, MAT.TILE, 2.0, 10);
    });
    hudSink.push({ id: "STR-10", text: "Full-Court Sport Court", sub: "T.O.S. +0'-2\" · Rim +10'-2\"", x: -cw, y: cn, z: 4.5, kind: "bldg" });
  }

  // --------------------------------------------------------------------------
  // 5B. STR-11 ELEVATED STILTED WOOD PLAYHOUSE & GROUND SANDBOX (W=338.5', N=610')
  //     Verified via 2026-12-03 Photos (PXL_20261203_210024959 & 210038539.jpg)
  // --------------------------------------------------------------------------
  const emitPlayhouseSection = () => {
    const pw = 338.5, pn = 610.0, deg = -14.0;
    const rad = deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const xf = (lx, ly, lz) => [-pw + lx*co - ly*si, pn + lx*si + ly*co, lz];
    const rBox = (lx, ly, sx, sy, z1, z2, hex, al = 1.0, mId = MAT.FLAT) => {
      const wx = -pw + lx*co - ly*si, wy = pn + lx*si + ly*co;
      mb.addRotBoxWN(-wx, wy, sx, sy, z1, z2, deg, hex, al, 0.55, "STR-11", 5, mId, 0.25);
    };
    const postX = [-5.4, -1.6, 5.4], postY = [-3.8, 3.8];
    const cabW = -(-pw + 1.85*co), cabN = pn + 1.85*si;
    const isPlayDetail = (detailTarget === "STR-11" || catalogPass || (!explodeTarget && state.multiDetailSet && state.multiDetailSet.has("STR-11")));
    if (isPlayDetail) {
      const t = explodeAmt;
      const rPart = (meta, lx, ly, sx, sy, z1, z2, hex, mId = MAT.FLAT, uvS = 0.25, prio = 9) => {
        const wx = -pw + lx*co - ly*si, wy = pn + lx*si + ly*co;
        mb.addRotBoxPartWN(meta, -wx, wy, sx, sy, z1, z2, deg, hex, 1.0, 0.55, mId, uvS, prio);
      };
      // Layer 0: Exploded 16"×6" Precast Post Frost Pads, 6×6 PT Posts, 1/2"×6" Knee-Brace Hex Bolts, Sandbox & 2×6 Deck Joists/Decking!
      let pIdx = 0;
      postX.forEach(px => postY.forEach(py => {
        pIdx++;
        const postId = `STR-11::POST-${pIdx}`;
        rPart({ partId:`STR-11::PAD-${pIdx}`, parentId:"STR-11", relId:postId, cat:"FOOTING", name:`Playhouse Precast Post Frost Pad #${pIdx}`, code:"IRC R403 · 16\"×6\" Precast Concrete Pier Pad @ -42\" Frost", dims:"16.0\" × 16.0\" × 6.0\" @ EL. -3'-6\"", mat:"4,000 psi Precast Concrete", fasteners:"Gravity Bearing under 6×6 PT Stilt Post" },
          px, py, STD.POST_PAD_R*2, STD.POST_PAD_R*2, -3.5 - STD.POST_PAD_THK - 3.2*t, -3.5 - 3.2*t, "#94a3b8", MAT.CONCRETE, 0.25, 7);
        rPart({ partId:postId, parentId:"STR-11", cat:"POST", name:`Playhouse 6×6 Pressure-Treated Stilt Post #${pIdx}`, code:"AWC NDS · UC4B Ground-Contact 6×6 Column", dims:"5.50\" × 5.50\" × 8'-8\"", mat:"Pressure-Treated Southern Pine", fasteners:"2 × 1/2\"×6\" HDG Hex Through-Bolts at Deck Rim & Diagonal Knee Braces" },
          px, py, STD.POST_6X6, STD.POST_6X6, -3.5 - 1.2*t, 5.17 - 1.2*t, "#7c6a56", MAT.WOOD_RED, 0.25, 8);
        const bp = xf(px, py + (py < 0 ? -0.6*t : 0.6*t), 0);
        mb.addHexThroughBolt3D({ partId:`${postId}-BOLT`, parentId:"STR-11", relId:postId, cat:"BOLT", name:`Playhouse Post #${pIdx} 1/2"×7" Galvanized Deck/Brace Bolt`, code:"ASTM A307 · 1/2\"-13 × 7\" HDG Hex Bolt + Washers", dims:"1/2\" Dia × 7.0\" + Two 2.0\" Flat Washers & Hex Nut", mat:"Hot-Dip Galvanized Steel", fasteners:"Clamps 2×6 Deck Rim Joist & Knee Brace to 6×6 Stilt Post" },
          -bp[0], bp[1], 4.95 - 1.2*t, deg, IN(7.0), 12);
      }));
      rPart({ partId:"STR-11::SANDBOX-CURB", parentId:"STR-11", cat:"STEM_WALL", name:"Ground-Level Treated Timber Sandbox Curb Frame", code:"UC4A Ground-Contact 2×8 Timber Perimeter", dims:"7'-5\" × 7'-7\" × 8\" Curb", mat:"Pressure-Treated Pine", fasteners:"3/8\" × 6\" Timber Landscape Spikes" }, 1.8, 0.0, 7.4, 7.6, 0.02 - 2.2*t, 0.67 - 2.2*t, "#785c44", MAT.WOOD_RED, 0.25, 8);
      rPart({ partId:"STR-11::SANDBOX-SAND", parentId:"STR-11", cat:"SUBBASE", name:"Washed Play Sand Fill Bed", code:"ASTM C33 Washed Silica Play Sand + Geotextile", dims:"6'-8\" × 6'-11\" × 5\" Depth", mat:"Washed Play Sand over Landscape Fabric", fasteners:"Contained by Treated Timber Curb" }, 1.8, 0.0, 6.7, 6.9, 0.05 - 1.4*t, 0.48 - 1.4*t, "#eab308", MAT.ASPHALT_GRAV, 0.35, 8);
      // 2×6 Platform Deck Joists @ 16.0" O.C. + 5/4×6 Treated Decking Sections
      let djIdx = 0;
      for (let jy = -3.9; jy <= 3.95; jy += STD.JOIST_OC) {
        djIdx++;
        rPart({ partId:`STR-11::JOIST-${djIdx}`, parentId:"STR-11", cat:"JOIST", name:`Playhouse Platform 2×6 Deck Joist #${djIdx} (@ 16" O.C.)`, code:"IRC R507.6 · 2×6 Treated Deck Joist", dims:"1.50\" × 5.50\" × 11'-5\"", mat:"UC4A Pressure-Treated SPF/Pine", fasteners:"Simpson LUS26 Galvanized Joist Hangers + 10d HDG Nails" },
          0.0, Math.min(3.9, jy), 11.4, STD.LUM_2X6_T, 4.70 - 0.5*t, 5.16 - 0.5*t, "#c6924b", MAT.LUMBER_SPF, 0.25, 8);
      }
      [[-2.8, "Front Balcony"], [2.8, "Cabin Floor"]].forEach(([dx, dTag], dI) => {
        rPart({ partId:`STR-11::DECK-${dI+1}`, parentId:"STR-11", cat:"FINISH_FLOOR", name:`Playhouse ${dTag} 5/4×6 Treated Decking Bay`, code:"IRC R507.7 · 5/4×6 Radius-Edge Decking (1.00\"×5.50\")", dims:"5'-8\" × 8'-2\" × 1.00\" Thick", mat:"Pressure-Treated Radius-Edge Deck Planks", fasteners:"#8 × 2-1/2\" Coated Exterior Deck Screws (2 per Joist)" },
          dx * (1 + 0.08*t), 0.0, 5.5, 8.2, 5.08 + 0.35*t, 5.18 + 0.35*t, "#8b7d6b", MAT.SHIPLAP_DECK, 0.28, 9);
      });

      const zLiftCab = 1.0 * t;
      // Layer 1: Individual Clickable 2×4 (1.50"×3.50") Studs @ 16.0" O.C. + Plates
      let stNum = 0;
      [[-3.8 + STD.LUM_2X4_W*0.5, "Front"], [3.8 - STD.LUM_2X4_W*0.5, "Rear"]].forEach(([vx, wTag]) => {
        rPart({ partId:`STR-11::PLT-${wTag}-BOT`, parentId:"STR-11", cat:"PLATE", name:`Cabin ${wTag} 2×4 Bottom Plate`, code:"IRC R602.3 · Single Sole Plate", dims:"1.50\" × 3.50\" × 8'-0\"", mat:"Pressure-Treated / SPF No. 2", fasteners:"16d Nails @ 16\" O.C. into Deck Rim" }, 1.85 + vx, 0, STD.LUM_2X4_W, 8.0, 5.17 + zLiftCab, 5.17 + STD.LUM_2X4_T + zLiftCab, "#deb068", MAT.LUMBER_SPF);
        rPart({ partId:`STR-11::PLT-${wTag}-TOP`, parentId:"STR-11", cat:"PLATE", name:`Cabin ${wTag} Double 2×4 Top Plate`, code:"IRC R602.3.2 · Lapped Double Top Plate", dims:"3.00\" × 3.50\" × 8'-0\"", mat:"SPF No. 2 Kiln-Dried", fasteners:"10d Nails @ 24\" O.C. Face-Nailed + End-Nailed Studs" }, 1.85 + vx, 0, STD.LUM_2X4_W, 8.0, 10.17 - STD.LUM_2X4_T*2 + zLiftCab, 10.17 + zLiftCab, "#deb068", MAT.LUMBER_SPF);
        for (let sy = -3.85; sy <= 3.86; sy += STD.STUD_OC) {
          stNum++;
          rPart({ partId:`STR-11::STUD-${stNum}`, parentId:"STR-11", cat:"STUD", name:`Cabin ${wTag} 2×4 Wall Stud #${stNum}`, code:"AWC NDS · 2×4 S4S @ 16.0\" O.C.", dims:"1.50\" × 3.50\" × 4'-7.5\"", mat:"No. 2 SPF Dimensional Lumber", fasteners:"4 × 16d (3-1/2\") End/Toe Nails" }, 1.85 + vx, Math.min(3.85, sy), STD.LUM_2X4_W, STD.LUM_2X4_T, 5.17 + STD.LUM_2X4_T + zLiftCab, 10.17 - STD.LUM_2X4_T*2 + zLiftCab, "#e5b567", MAT.LUMBER_SPF);
        }
      });
      [[-4.0 + STD.LUM_2X4_W*0.5, "South"], [4.0 - STD.LUM_2X4_W*0.5, "North"]].forEach(([vy, wTag]) => {
        rPart({ partId:`STR-11::PLT-${wTag}-BOT`, parentId:"STR-11", cat:"PLATE", name:`Cabin ${wTag} 2×4 Bottom Plate`, code:"IRC R602.3 · Single Sole Plate", dims:"1.50\" × 3.50\" × 7'-7\"", mat:"SPF No. 2", fasteners:"16d Nails @ 16\" O.C." }, 1.85, vy, 7.6, STD.LUM_2X4_W, 5.17 + zLiftCab, 5.17 + STD.LUM_2X4_T + zLiftCab, "#deb068", MAT.LUMBER_SPF);
        rPart({ partId:`STR-11::PLT-${wTag}-TOP`, parentId:"STR-11", cat:"PLATE", name:`Cabin ${wTag} Double 2×4 Top Plate`, code:"IRC R602.3.2 · Double Top Plate", dims:"3.00\" × 3.50\" × 7'-7\"", mat:"SPF No. 2", fasteners:"10d Face Nails + 16d End Nails" }, 1.85, vy, 7.6, STD.LUM_2X4_W, 10.17 - STD.LUM_2X4_T*2 + zLiftCab, 10.17 + zLiftCab, "#deb068", MAT.LUMBER_SPF);
        for (let sx = -3.75; sx <= 3.76; sx += STD.STUD_OC) {
          stNum++;
          rPart({ partId:`STR-11::STUD-${stNum}`, parentId:"STR-11", cat:"STUD", name:`Cabin ${wTag} 2×4 Wall Stud #${stNum}`, code:"AWC NDS · 2×4 S4S @ 16.0\" O.C.", dims:"1.50\" × 3.50\" × 4'-7.5\"", mat:"No. 2 SPF Dimensional Lumber", fasteners:"4 × 16d (3-1/2\") Nails" }, 1.85 + Math.min(3.75, sx), vy, STD.LUM_2X4_T, STD.LUM_2X4_W, 5.17 + STD.LUM_2X4_T + zLiftCab, 10.17 - STD.LUM_2X4_T*2 + zLiftCab, "#e5b567", MAT.LUMBER_SPF);
        }
      });
      // Layer 2: Discrete 4'×8' × 5/8" T1-11 Grooved Plywood Sheets + Individual 8d Nails + Cabin Door w/ 3 5-Knuckle Hinges!
      const dW = 3.8 * t;
      let tIdx = 0;
      [-1, 1].forEach(s => {
        const sLbl = s < 0 ? "South" : "North";
        [-1.9, 1.9].forEach((sh, cI) => {
          tIdx++;
          const pid = `STR-11::T111-${tIdx}`;
          rPart({ partId:pid, parentId:"STR-11", cat:"WALL_PANEL", name:`Cabin ${sLbl} T1-11 Plywood Panel #${cI+1}`, code:"APA 303 Siding · 5/8\" T1-11 (8.0\" Groove O.C.)", dims:"3'-10\" × 5'-0\" × 5/8\" (0.625\") Shiplap Edge", mat:"Exterior-Glue Grooved Fir Plywood", fasteners:"36 × 8d Hot-Dip Galvanized Siding Nails @ 6\" Edge / 12\" Field" },
            1.85 + sh * (1 + 0.14*t), s * (4.0 + dW), 3.65 - 0.12*t, STD.T1_11_5_8, 5.17 + zLiftCab, 10.17 + zLiftCab, (tIdx%2===0)?"#991b1b":"#881616", MAT.PANEL_VERT, STD.UV_T1_11, 10);
          const fGrp = regFastGroup("STR-11", pid, "NAIL_8D", `Cabin T1-11 #${tIdx} 8d Nail`, "0.131\" × 2-1/2\" (8d) HDG Ring-Shank Siding Nail", "Hot-Dip Galvanized Steel", `Fastens ${pid.split('::')[1]} into 2×4 Cabin Studs`);
          let nSeq = 0;
          for (let dzN = 5.35; dzN <= 10.05 + 1e-6; dzN += STD.NAIL_FIELD_OC) {
            const nz = dzN + zLiftCab;
            [-1.5, 0, 1.5].forEach(du => {
              nSeq++;
              const p = xf(1.85 + sh*(1+0.14*t) + du, s * (4.0 + dW + 0.7*t), nz);
              emitFastener(p[0], p[1], p[2], -s*si, s*co, 0, co, si, 0, false, fGrp, nSeq, "STR-11", pid);
            });
          }
        });
        [-2.0, 2.0].forEach((sh, cI) => {
          if (s < 0 && Math.abs(sh) < 2.1 && cI === 0) return;
          tIdx++;
          const pid = `STR-11::T111-${tIdx}`;
          rPart({ partId:pid, parentId:"STR-11", cat:"WALL_PANEL", name:`Cabin ${s<0?'Front':'Rear'} T1-11 Panel #${cI+1}`, code:"APA 303 Siding · 5/8\" T1-11", dims:"4'-0\" × 5'-0\" × 5/8\"", mat:"Grooved Exterior Plywood", fasteners:"36 × 8d HDG Siding Nails" },
            1.85 + s * (3.8 + dW), sh * (1 + 0.14*t), STD.T1_11_5_8, 3.82 - 0.12*t, 5.17 + zLiftCab, 10.17 + zLiftCab, (tIdx%2===0)?"#991b1b":"#881616", MAT.PANEL_VERT, STD.UV_T1_11, 10);
        });
      });
      const dp = xf(-1.98 - (dW + 1.2*t), 0, 0);
      emitWalkDoorWithHardware("STR-11", "CABIN-DOOR", -dp[0], dp[1], deg + 90, 2.3, 5.20 + zLiftCab, 9.20 + zLiftCab, "#7f1d1d", 1);
      emitExplodedLightFrameRoof("STR-11", "CABIN", cabW, cabN, 7.6, 8.0, 10.17 + zLiftCab, 12.50 + zLiftCab, true, deg, 0.55, 3.2*t, 6.8*t, 10.4*t, false, "#475569");
    } else {
      emitGradePerimeterApronWN(pw, pn, 11.6, 8.4, deg, 1.6);
      postX.forEach(px => postY.forEach(py => {
        const wP = -(-pw + px*co - py*si), nP = pn + px*si + py*co;
        mb.addCylinderWN(wP, nP, STD.POST_PAD_R, STD.POST_PAD_R, -3.5 - STD.POST_PAD_THK, -3.5, 8, "#94a3b8", 1.0, MAT.CONCRETE, "STR-11");
        rBox(px, py, STD.POST_6X6, STD.POST_6X6, -3.5, 5.17, "#7c6a56", 1.0, MAT.WOOD_RED);
        mb.addLine(xf(px, py, 3.3), xf(px + (px < 0 ? 1.5 : -1.5), py, 5.05), [0.52, 0.43, 0.34, 0.95]);
        mb.addLine(xf(px, py, 3.3), xf(px, py + (py < 0 ? 1.5 : -1.5), 5.05), [0.52, 0.43, 0.34, 0.95]);
      }));
      rBox(1.8, 0.0, 7.4, 7.6, 0.02, 0.67, "#785c44", 1.0, MAT.WOOD_RED);
      rBox(1.8, 0.0, 6.7, 6.9, 0.05, 0.48, "#eab308", 1.0, MAT.ASPHALT_GRAV);
      rBox(3.4, 0.0, 3.2, 7.5, 0.67, 0.78, "#8c735b", 1.0, MAT.SHIPLAP_DECK);
      mb.addLine(xf(5.6, -1.1, 0.0), xf(5.45, -1.1, 5.3), [0.55, 0.44, 0.34, 0.96]);
      mb.addLine(xf(5.6,  1.1, 0.0), xf(5.45,  1.1, 5.3), [0.55, 0.44, 0.34, 0.96]);
      for (let rz = 0.85; rz <= 4.85; rz += 0.8) mb.addLine(xf(5.52, -1.1, rz), xf(5.52, 1.1, rz), [0.65, 0.52, 0.40, 0.95]);
      rBox(0.0, 0.0, 11.4, 8.2, 4.85, 5.17, "#8b7d6b", 1.0, MAT.SHIPLAP_DECK);
      rBox(-5.55, 0.0, 0.25, 8.2, 7.85, 8.05, "#94a3b8", 1.0, MAT.FLAT);
      rBox(-3.65, -3.98, 3.8, 0.25, 7.85, 8.05, "#94a3b8", 1.0, MAT.FLAT);
      rBox(-3.65,  3.98, 3.8, 0.25, 7.85, 8.05, "#94a3b8", 1.0, MAT.FLAT);
      for (let by = -3.8; by <= 3.81; by += 0.65) mb.addLine(xf(-5.55, by, 5.17), xf(-5.55, by, 7.85), [0.64, 0.68, 0.73, 0.92]);
      for (let bx = -5.4; bx <= -1.9; bx += 0.65) {
        mb.addLine(xf(bx, -3.98, 5.17), xf(bx, -3.98, 7.85), [0.64, 0.68, 0.73, 0.92]);
        mb.addLine(xf(bx,  3.98, 5.17), xf(bx,  3.98, 7.85), [0.64, 0.68, 0.73, 0.92]);
      }
      addRotPerimeterWallsWN(cabW, cabN, 7.6, 8.0, 5.17, 10.17, ASM.WALL_T1_11, deg, "#991b1b", 1.0, "STR-11", 5, MAT.PANEL_VERT, STD.UV_T1_11);
      rBox(-1.98, 0.0, 0.38, 2.3, 5.20, 9.2, "#7f1d1d", 1.0, MAT.PANEL_VERT);
      rBox(1.85, -4.02, 2.2, 0.40, 6.8, 8.9, "#bae6fd", 0.75, MAT.FLAT);
      rBox(1.85,  4.02, 2.2, 0.40, 6.8, 8.9, "#bae6fd", 0.75, MAT.FLAT);
      const showPlayRoof = !(state.stripSheathing && (state.cutScope !== "bldg" || state.selectedId === "STR-11"));
      mb.addRotGableRoofWN(cabW, cabN, 7.6, 8.0, 10.17, 12.50, true, deg, "#475569", "#991b1b", state.roofXray ? 0.30 : 1.0, 0.55, MAT.SHINGLE, MAT.PANEL_VERT, showPlayRoof);
      if (!showPlayRoof || state.roofXray || state.cutZ < 29.0 || state.secMode > 0 || state.navMode === "walk") {
        mb.addTrussArrayWN(cabW, cabN, 7.6, 8.0, 10.17, 12.50, true, deg, STD.TRUSS_IRC_OC, "#d99b52", false);
      }
    }
    hudLabels.push({ id: "STR-11", text: "Stilted Playhouse & Sandbox", sub: "Deck +5'-2\" · T.O.R. +12'-6\"", x: -pw, y: pn, z: 13.8, maxDist: 320, kind: "bldg" });
  };
  if (detailTarget !== "STR-11") emitPlayhouseSection();

  // --------------------------------------------------------------------------
  // 6. STR-01 MAIN HOUSE — COMPLETE 4-STOREY ARCHITECTURAL ANATOMY
  //    B.O.F. (-8'-8") -> B1 (-8'-0") -> L1 (+0'-8" F.F.E.) -> L2 Attic (+8'-10" B.O.T.) -> T.O.R. (+15'-10")
  // --------------------------------------------------------------------------
  const isScopedTo = (key) => {
    if (state.cutScope !== "bldg" || !state.selectedId) return true;
    if (key === "HOUSE") return state.selectedId.startsWith("RM-");
    return state.selectedId === key;
  };
  const emitMainHouseSection = () => {
  const isHouseDetail = (detailTarget === "HOUSE" || catalogPass || (!explodeTarget && state.multiDetailSet && state.multiDetailSet.has("HOUSE")));
  const showHouseSlopes = !(state.stripSheathing && isScopedTo("HOUSE"));
  const roofAlpha = (state.roofXray || mepGhost) ? 0.22 : 1.0;
  const houseHudStart = hudLabels.length;
  // North courtyard deck plan mapping (clash-corrected): upper grey tier HW 213.75..226.0 (abuts Bed 4 west wall), lower blonde tier HW 226.0..241.6 (ends at garage jog)
  const dkW = (w) => (w <= 218.5) ? (213.75 + (w - 203.0) * (12.25 / 15.5)) : (226.0 + (w - 218.5) * (15.6 / 15.3));
  mb.setRigidTransform(HOUSE_XFORM);

  // --- ZONE A: B.O.F. FOOTINGS (-8'-8") & B1 LOWER LEVEL (-8'-0" T.O.S. to -0'-2") ---
  const hSubExp = isHouseDetail ? explodeAmt : 0.0;

  // Exterior Concrete Aprons, North Rear Sidewalk w/ Cast-Iron Trench Drain Grate & Perennial Beds (FIN. GR. 0'-0")
  if (isHouseDetail) {
    // 1. Garage South Concrete Driveway Apron (Translates South -12.0*hSubExp clear of Garage Overhead Doors)
    mb.addRotBoxPartWN({
      partId: "RM-GARAGE::APRON-SOUTH", parentId: "RM-GARAGE", cat: "FLOOR_SLAB",
      name: "Garage South 4\" Broom-Finished Concrete Driveway Apron",
      code: "ACI 302.1R · Exterior Air-Entrained 4,000 PSI Concrete Approach Slab",
      dims: "53'-8\" × 21'-6\" × 4.0\" Thick (@ Grade EL. 0'-0\")",
      mat: "4,000 PSI Air-Entrained Concrete w/ Control Joints", fasteners: "4\" Compacted MDOT 21AA Crushed Limestone Base"
    }, HW(239.35), HN(534.25 - 12.0*hSubExp), 53.7, 21.5, -0.16 - 0.5*hSubExp, 0.18 - 0.5*hSubExp, 0, "#e2e8f0", 0.96, 0.4, MAT.CONCRETE, 0.12, 6);

    // 2. North Rear Garage Sidewalk (3 Saw-Cut 4" Bays) + West Service Pad + Heavy-Duty Slotted Cast-Iron Trench Drain!
    [[233.5, 245.4, 1], [245.5, 257.3, 2], [257.4, 269.2, 3]].forEach(([sw0, sw1, bI]) => {
      mb.addRotBoxPartWN({
        partId: `RM-GARAGE::WALK-NORTH-${bI}`, parentId: "RM-GARAGE", cat: "FLOOR_SLAB",
        name: `North Rear Concrete Sidewalk Saw-Cut Bay #${bI} (of 3)`,
        code: "IRC R401.3 · 4.0\" Broom-Finished Exterior Concrete Walkway (1/4\"/ft Pitch)",
        dims: `${fmtArchFtIn(sw1 - sw0, false)} × 3'-7" × 4.0" Concrete Slab`,
        mat: "4,000 PSI Air-Entrained Concrete", fasteners: "4\" Compacted Sand/Gravel Base"
      }, HW(0.5*(sw0 + sw1)), HN(568.4 + 13.0*hSubExp), (sw1 - sw0) - 0.12*hSubExp, 3.6, -0.15 - 0.5*hSubExp, 0.18 - 0.5*hSubExp, 0, "#e2e8f0", 0.96, 0.35, MAT.CONCRETE, 0.16, 7);
    });
    mb.addRotBoxPartWN({
      partId: "RM-GARAGE::WALK-WEST-PAD", parentId: "RM-GARAGE", cat: "FLOOR_SLAB",
      name: "Garage West Service-Door 4.0\" Concrete Stoop Pad",
      code: "IRC R311.3 · Exterior Service Door Concrete Landing Slab",
      dims: "3'-2\" × 4'-7\" × 4.0\" Stoop Slab",
      mat: "4,000 PSI Air-Entrained Concrete", fasteners: "Compacted Granular Subbase"
    }, HW(267.6 + 12.0*hSubExp), HN(564.3), 3.2, 4.6, -0.15 - 0.5*hSubExp, 0.19 - 0.5*hSubExp, 0, "#e2e8f0", 0.96, 0.4, MAT.CONCRETE, 0.2, 7);
    mb.addRotBoxPartWN({
      partId: "RM-GARAGE::TRENCH-DRAIN-GRATE", parentId: "RM-GARAGE", cat: "MEP_PLUMB",
      name: "North Sidewalk Slotted Cast-Iron Channel Trench Drain & Polymer Trough",
      code: "[PHOTO-VERIFIED] ASME A112.6.3 · 5\" Wide Modular Trench Drain w/ Ductile-Iron Grate",
      dims: "14.4\" × 38.4\" Slotted Cast-Iron Grate + 4\" Storm Outlet",
      mat: "ASTM A536 Ductile Cast Iron Grate + HDPE Channel Body", fasteners: "2 × Stainless Lockdown Toggle Bolts into Channel Frame"
    }, HW(268.4 + 1.5*hSubExp), HN(568.3 + 13.0*hSubExp), 1.2, 3.2, 0.16 + 0.6*hSubExp, 0.24 + 0.6*hSubExp, 0, "#1e293b", 1.0, 0.7, MAT.CORRUGATED, 1.5, 11);

    // 3. East Front Concrete Walkway (Translates East -14.2*hSubExp with Front Porch)
    mb.addRotBoxPartWN({
      partId: "RM-PORCH::WALK-EAST-FRONT", parentId: "RM-PORCH", cat: "FLOOR_SLAB",
      name: "East Front Concrete Entry Walkway Slab",
      code: "ACI 302.1R · 4.0\" Broom-Finished Exterior Concrete Sidewalk",
      dims: "13'-6\" × 5'-8\" × 4.0\" Thick",
      mat: "4,000 PSI Air-Entrained Concrete", fasteners: "4\" Compacted Granular Subbase"
    }, HW(191.25 - 14.2*hSubExp), HN(544.35 - 11.5*hSubExp), 13.5, 5.7, -0.16 - 0.5*hSubExp, 0.16 - 0.5*hSubExp, 0, "#e2e8f0", 0.95, 0.35, MAT.CONCRETE, 0.16, 6);
  } else {
    mb.addBoxWN(HW(212.5), HW(266.2), HN(523.5), HN(545.0), 0.02, 0.18, "#e2e8f0", 0.96, 0.4, "RM-GARAGE", 3, MAT.CONCRETE, 0.12);
    mb.addBoxWN(HW(233.5), HW(269.2), HN(566.6), HN(570.2), 0.02, 0.18, "#e2e8f0", 0.96, 0.35, "RM-GARAGE", 3, MAT.CONCRETE, 0.16);
    mb.addBoxWN(HW(266.0), HW(269.2), HN(562.0), HN(566.6), 0.02, 0.19, "#e2e8f0", 0.96, 0.4, "RM-GARAGE", 4, MAT.CONCRETE, 0.2);
    mb.addBoxWN(HW(267.8), HW(269.0), HN(566.7), HN(569.9), 0.18, 0.21, "#1e293b", 1, 0.7, "RM-GARAGE", 5, MAT.CORRUGATED, 1.5);
    mb.addBoxWN(HW(184.5), HW(198.0), HN(541.5), HN(547.2), 0.02, 0.16, "#e2e8f0", 0.95, 0.35, "RM-PORCH", 3, MAT.CONCRETE, 0.16);
  }
  mb.addRotBoxPartWN({
    partId: "RM-PORCH::FRONT-MULCH-BED", parentId: "RM-PORCH", cat: "SITE_CIVIL",
    name: "East Front Porch Foundation Perennial Mulch Bed",
    code: "Front Entry Foundation Landscaping Bed", dims: "9'-6\" × 10'-6\" Bark Mulch Bed", mat: "Shredded Hardwood Bark Mulch", fasteners: "Edged against Front Walkway & Sun Room"
  }, HW(192.75 - 14.2*hSubExp), HN(539.75 - 11.5*hSubExp), 9.5, 10.5, 0.02, 0.22, 0, "#5c4033", 0.95, 0.4, MAT.ASPHALT_GRAV, 0.3, 4);
  [[190.5,537.5,"SE Front Shrub #1"],[193.8,536.8,"SE Front Shrub #2"],[195.5,540.5,"Sun Room East Shrub"],[186.2,564.2,"Front Entry North Shrub"],[186.2,579.5,"East Bedroom Foundation Shrub"]].forEach(([sw,sn,sName], idx) => {
    mb.addCylinderWN(HW(sw - 14.2*hSubExp), HN(sn), 1.8, 1.1, 0.2, 2.8, 7, "#2d5a27", 0.95, MAT.CARPET, null, {
      partId: `RM-PORCH::SHRUB-0${idx+1}`, parentId: "RM-PORCH", cat: "TREE_PINE",
      name: `House East Foundation Evergreen Shrub — ${sName}`,
      code: "Ornamental Foundation Evergreen (Taxus / Thuja)", dims: "3'-7\" Spread × 2'-8\" Height", mat: "Trimmed Evergreen Foliage", fasteners: "Planted in East Foundation Bed"
    }, 5);
  });
  if (!isHouseDetail) {
    emitGradePerimeterApronWN(HW(200.4), HN(567.5), 25.0, 45.2, 0, 2.0);
    emitGradePerimeterApronWN(HW(193.0), HN(600.0), 19.0, 20.0, 0, 2.0);
    emitGradePerimeterApronWN(HW(227.3), HN(554.6), 29.0, 19.2, 0, 2.0);
    emitGradePerimeterApronWN(HW(253.8), HN(554.9), 24.0, 23.4, 0, 2.0);
    emitGradePerimeterApronWN(HW(205.0), HN(539.05), 15.0, 11.9, 0, 1.8);
    // 1990 West-Addition Crawlspace Bare Sand Floor & 1" Pink XPS Perimeter Stem Insulation ([PHOTO-VERIFIED 2026-12-13])
    mb.addRotBoxPartWN({
      partId: "RM-KITCHEN::CRAWL-SAND-FLOOR", parentId: "RM-KITCHEN", cat: "SUBBASE",
      name: "1990 West-Addition Crawlspace Bare Dry Sand Floor (No Poly Vapor Sheet)",
      code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234354046..234510073.jpg · Bare Dry Sand Surface",
      dims: "28'-0\" E–W × 18'-0\" N–S Crawlspace Dirt/Sand Grade (@ EL. -3'-6\")",
      mat: "Unsealed Loose Dry Michigan Outwash Sand (Zero Ground Poly)",
      fasteners: "Accessible via Garage East 8\" CMU Wall 3-Course Cutout"
    }, HW(227.3), HN(554.6), 27.6, 17.8, -3.85 - 0.6*hSubExp, -3.50 - 0.6*hSubExp, 0, "#c2a988", 1.0, 0.35, MAT.ASPHALT_GRAV, 0.25, 7);
    [
      ["NORTH", "North Exterior CMU Stem Wall", 563.54, 563.62],
      ["SOUTH", "South Exterior CMU Stem Wall", 545.60, 545.68]
    ].forEach(([sTag, sDesc, n1, n2]) => {
      mb.addRotBoxPartWN({
        partId: `RM-KITCHEN::CRAWL-XPS-${sTag}`, parentId: "RM-KITCHEN", cat: "VAPOR_INSUL",
        name: `1990 Crawlspace 1" Pink XPS Rigid Perimeter Foam (${sDesc})`,
        code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234359565 & 234410705.jpg · ASTM C578 Type IV XPS (R-5)",
        dims: "27'-9\" Run × 3'-2\" High × 1.0\" Thick Continuous Foam (Untaped Seams + Vent Cutouts)",
        mat: "1.0\" Pink Extruded Polystyrene (XPS) Rigid Board (Bare Rim Joists Above)",
        fasteners: "Adhered to Interior Face of Exterior 8\" CMU Stem Walls"
      }, HW(227.3), HN(0.5*(n1+n2)), 27.6, IN(1.0), -3.50, -0.35, 0, "#f472b6", 1.0, 0.45, MAT.FLAT, 0.25, 8);
    });
    // NW Underground Well Vault True CMU-Block Annex ([PHOTO + OWNER-VERIFIED 2026-12-14]: 3.5×4.0 CMU Blocks = 4'-8"×5'-4"×5'-5" H)
    mb.addRotBoxPartWN({
      partId: "RM-LL-MECH::WELL-VAULT-SAND", parentId: "RM-LL-MECH", cat: "SUBBASE",
      name: "NW Underground Well Vault Bare Sand Floor (+7.0\" Step-Up Over Basement Slab)",
      code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003223..003242.jpg · 4'-8\" × 5'-4\" Raw Sand Floor",
      dims: "4'-8\" (56.0\" = 3.5 CMU) E–W × 5'-4\" (64.0\" = 4.0 CMU) N–S @ EL. -7'-5\" (+7.0\" Curb)",
      mat: "Unsealed Sand Floor inside 8\" CMU Underground Annex",
      fasteners: "Entered via 31\" W × 52\" H SW Louvered Bifold Crouch-Doorway"
    }, HW(210.46), HN(593.30), 4.67, 5.33, -7.75 - 0.8*hSubExp, -7.42 - 0.8*hSubExp, 0, "#c2a988", 1.0, 0.35, MAT.ASPHALT_GRAV, 0.28, 7);
    mb.addRotBoxPartWN({
      partId: "RM-LL-MECH::WELL-VAULT-LID", parentId: "RM-LL-MECH", cat: "FLOOR_SLAB",
      name: "NW Underground Well Vault Buried Reinforced Concrete Lid Slab (EL. -2'-0\"..-1'-6\")",
      code: "[PHOTO + OWNER-VERIFIED 2026-12-14] 64\"–66\" Clear Floor-to-Lid Height Above Sand Floor",
      dims: "5'-11\" E–W × 6'-7\" N–S × 6.0\" Reinforced Concrete Top Slab (Buried Below N Yard)",
      mat: "Cast-in-Place Reinforced Concrete Lid",
      fasteners: "Bears on 4 Flat Underground 8\" CMU Vault Walls (8.0–8.25 Courses High)"
    }, HW(210.46), HN(593.00), 5.95, 6.60, -2.00 + 0.8*hSubExp, -1.50 + 0.8*hSubExp, 0, "#94a3b8", (!catalogPass && (state.explodeAmt || 0) > 0.005) ? 0.45 : 0.92, 0.45, MAT.CONCRETE, 0.18, 8);

    // Continuous 20"×8" Poured Concrete Strip Footings under Basement Walls (EL. -8'-8" to -8'-0")
    mb.addBoxWN(HW(187.1), HW(213.7), HN(544.2), HN(545.8), -8.67, -8.0, "#94a3b8", 1, 0.4, "RM-LL-MECH", 3, MAT.CONCRETE, 0.2);
    mb.addBoxWN(HW(187.1), HW(213.7), HN(589.2), HN(590.8), -8.67, -8.0, "#94a3b8", 1, 0.4, "RM-LL-FAM",  3, MAT.CONCRETE, 0.2);
    mb.addBoxWN(HW(187.1), HW(188.9), HN(545.8), HN(589.2), -8.67, -8.0, "#94a3b8", 1, 0.4, "RM-LL-FAM",  3, MAT.CONCRETE, 0.2);
    mb.addBoxWN(HW(211.9), HW(213.7), HN(545.8), HN(589.2), -8.67, -8.0, "#94a3b8", 1, 0.4, "RM-LL-MECH", 3, MAT.CONCRETE, 0.2);

    // B1 Concrete Floor Slabs (T.O.S. EL. -8'-0" = 4.0" thick) & 8" Nom CMU Block Foundation Walls (7.625" actual)
    // Photo-Verified Layout (2026-12-05..14):
    //   • East Side (HW 188.2..204.4): SE Bonus/Office (HN 545.2..556.6, dark carpet), Center Stair/Closet Hall (HN 556.6..565.6, brown painted slab), NE Family Room (HN 565.6..589.8, plush beige carpet)
    //   • West Side (HW 204.4..212.6): SW Storage 1 Mech Corridor (HN 545.2..570.5, brown slab), West-Center Storage 2 & NW Vestibule (HN 570.5..589.8, raw concrete slab) -> 31"×52" Crouch Doorway (+7" Curb) into North 4'-8"×5'-4" NW Underground Well Vault!
    mb.addBoxWN(HW(188.2), HW(199.4), HN(545.2), HN(556.6), -8.0 - STD.SLAB_4IN, -8.0, "#475569", 1, 0.35, "RM-LL-FAM",  5, MAT.CARPET, 0.35);
    mb.addBoxWN(HW(199.4), HW(204.4), HN(545.2), HN(565.6), -8.0 - STD.SLAB_4IN, -8.0, "#7c5840", 1, 0.35, "RM-LL-FAM",  5, MAT.CONCRETE, 0.16);
    mb.addBoxWN(HW(188.2), HW(199.4), HN(556.6), HN(565.6), -8.0 - STD.SLAB_4IN, -8.0, "#7c5840", 1, 0.35, "RM-LL-FAM",  5, MAT.CONCRETE, 0.16);
    mb.addBoxWN(HW(188.2), HW(204.4), HN(565.6), HN(589.8), -8.0 - STD.SLAB_4IN, -8.0, "#d6cab8", 1, 0.35, "RM-LL-FAM",  5, MAT.CARPET, 0.35);
    mb.addBoxWN(HW(204.4), HW(212.6), HN(545.2), HN(570.5), -8.0 - STD.SLAB_4IN, -8.0, "#7c5840", 1, 0.35, "RM-LL-MECH", 5, MAT.CONCRETE, 0.14);
    mb.addBoxWN(HW(204.4), HW(212.6), HN(570.5), HN(589.8), -8.0 - STD.SLAB_4IN, -8.0, "#a8a29e", 1, 0.35, "RM-LL-MECH", 5, MAT.CONCRETE, 0.14);
    mb.addArchWall(HW(188.0), HN(545.0), HW(212.8), HN(545.0), -8.0, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(188.0), HN(590.0), HW(212.8), HN(590.0), -8.0, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [{ s0: 22.22, s1: 24.80, zBot: -7.42, zTop: -3.08, doorHex: "#9a6b3b" }], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(188.0), HN(545.0), HW(188.0), HN(590.0), -8.0, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(212.8), HN(545.0), HW(212.8), HN(590.0), -8.0, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    // NW Well Vault 3 Perimeter Underground 8" CMU Walls (Flat to Sand Floor, Zero North Ledge)
    mb.addArchWall(HW(207.49), HN(590.0), HW(207.49), HN(596.60), -7.75, -1.50, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(212.80), HN(590.0), HW(212.80), HN(596.60), -7.75, -1.50, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(207.49), HN(595.97), HW(213.44), HN(595.97), -7.75, -1.50, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);

    // Michigan 48" Frost-Depth Stem Walls & Strip Footings under Primary, Kitchen Crawlspace (w/ Garage East Cutout), Sun Room & Garage
    addRotPerimeterWallsWN(HW(193.0), HN(600.0), 19.0, 20.0, -STD.FROST_MI, 0.42, STD.CMU_8_THK, 0, "#cbd5e1", 1, "RM-PRIMARY", 2, MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(212.8), HN(564.2), HW(241.8), HN(564.2), -STD.FROST_MI, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(212.8), HN(545.0), HW(241.8), HN(545.0), -STD.FROST_MI, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    addRotPerimeterWallsWN(HW(205.0), HN(539.05), 15.0, 11.9, -STD.FROST_MI, 0.42, STD.CMU_8_THK, 0, "#cbd5e1", 1, "RM-PORCH", 2, MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(241.8), HN(543.2), HW(265.8), HN(543.2), -STD.FROST_MI, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(241.8), HN(566.6), HW(265.8), HN(566.6), -STD.FROST_MI, 1.50, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(265.8), HN(543.2), HW(265.8), HN(566.6), -STD.FROST_MI, 1.50, STD.CMU_8_THK, "#cbd5e1", 1, [], MAT.CMU_BLOCK, STD.UV_CMU);
    mb.addArchWall(HW(241.8), HN(543.2), HW(241.8), HN(566.6), -STD.FROST_MI, 0.42, STD.CMU_8_THK, "#cbd5e1", 1, [{ s0: 14.0, s1: 17.2, zBot: -1.65, zTop: -0.35 }], MAT.CMU_BLOCK, STD.UV_CMU);
  } else {
    // EXPLODED HOUSE, SUN ROOM & GARAGE FOUNDATION, STEEL GIRDER, LALLY COLUMNS, 2×10 JOISTS, OSB SUBFLOOR & FLOORING!
    const dSunN = -13.5 * hSubExp;
    const hBoxPart = (meta, w1, w2, n1, n2, z1, z2, hex, mId = MAT.CONCRETE, uvS = 0.18, prio = 8) => {
      mb.addRotBoxPartWN(meta, 0.5*(w1+w2), 0.5*(n1+n2), Math.abs(w2-w1), Math.abs(n2-n1), z1, z2, 0, hex, 1.0, 0.50, mId, uvS, prio);
    };
    // 1990 Crawlspace Sand Floor + 1" Pink XPS Perimeter Insulation + NW Well Vault Annex (Exploded Mode!)
    hBoxPart({
      partId: "RM-KITCHEN::CRAWL-SAND-FLOOR", parentId: "RM-KITCHEN", cat: "SUBBASE",
      name: "1990 West-Addition Crawlspace Bare Dry Sand Floor (No Poly Vapor Sheet)",
      code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234354046..234510073.jpg · Bare Dry Sand Surface",
      dims: "28'-0\" E–W × 18'-0\" N–S Crawlspace Dirt/Sand Grade (@ EL. -3'-6\")",
      mat: "Unsealed Loose Dry Michigan Outwash Sand (Zero Ground Poly)",
      fasteners: "Accessible via Garage East 8\" CMU Wall 3-Course Cutout"
    }, HW(213.5), HW(241.1), HN(545.7), HN(563.5), -3.85 - 0.6*hSubExp, -3.50 - 0.6*hSubExp, "#c2a988", MAT.ASPHALT_GRAV, 0.25, 7);
    [
      ["NORTH", "North Exterior CMU Stem Wall", 563.54, 563.62],
      ["SOUTH", "South Exterior CMU Stem Wall", 545.60, 545.68]
    ].forEach(([sTag, sDesc, n1, n2]) => {
      hBoxPart({
        partId: `RM-KITCHEN::CRAWL-XPS-${sTag}`, parentId: "RM-KITCHEN", cat: "VAPOR_INSUL",
        name: `1990 Crawlspace 1" Pink XPS Rigid Perimeter Foam (${sDesc})`,
        code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234359565 & 234410705.jpg · ASTM C578 Type IV XPS (R-5)",
        dims: "27'-9\" Run × 3'-2\" High × 1.0\" Thick Continuous Foam (Untaped Seams + Vent Cutouts)",
        mat: "1.0\" Pink Extruded Polystyrene (XPS) Rigid Board (Bare Rim Joists Above)",
        fasteners: "Adhered to Interior Face of Exterior 8\" CMU Stem Walls"
      }, HW(213.5), HW(241.1), HN(n1), HN(n2), -3.50 - 1.2*hSubExp, -0.35 - 1.2*hSubExp, "#f472b6", MAT.FLAT, 0.25, 8);
    });
    hBoxPart({
      partId: "RM-LL-MECH::WELL-VAULT-SAND", parentId: "RM-LL-MECH", cat: "SUBBASE",
      name: "NW Underground Well Vault Bare Sand Floor (+7.0\" Step-Up Over Basement Slab)",
      code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003223..003242.jpg · 4'-8\" × 5'-4\" Raw Sand Floor",
      dims: "4'-8\" (56.0\" = 3.5 CMU) E–W × 5'-4\" (64.0\" = 4.0 CMU) N–S @ EL. -7'-5\" (+7.0\" Curb)",
      mat: "Unsealed Sand Floor inside 8\" CMU Underground Annex",
      fasteners: "Entered via 31\" W × 52\" H SW Louvered Bifold Crouch-Doorway"
    }, HW(208.13), HW(212.80), HN(590.64), HN(595.97), -7.75 - 0.8*hSubExp, -7.42 - 0.8*hSubExp, "#c2a988", MAT.ASPHALT_GRAV, 0.28, 7);
    hBoxPart({
      partId: "RM-LL-MECH::WELL-VAULT-LID", parentId: "RM-LL-MECH", cat: "FLOOR_SLAB",
      name: "NW Underground Well Vault Buried Reinforced Concrete Lid Slab (EL. -2'-0\"..-1'-6\")",
      code: "[PHOTO + OWNER-VERIFIED 2026-12-14] 64\"–66\" Clear Floor-to-Lid Height Above Sand Floor",
      dims: "5'-11\" E–W × 6'-7\" N–S × 6.0\" Reinforced Concrete Top Slab (Buried Below N Yard)",
      mat: "Cast-in-Place Reinforced Concrete Lid",
      fasteners: "Bears on 4 Flat Underground 8\" CMU Vault Walls (8.0–8.25 Courses High)"
    }, HW(207.49), HW(213.44), HN(590.00), HN(596.60), -2.00 + 0.8*hSubExp, -1.50 + 0.8*hSubExp, "#94a3b8", MAT.CONCRETE, 0.18, 8);
    // 1. Continuous 20"×8" / 16"×8" Concrete Strip Footings (Exploded Downward -3.6*t) — Including Sun Room, Primary & Kitchen Crawlspace!
    [
      ["South Basement", HW(187.1), HW(213.7), HN(544.2), HN(545.8), -8.67, "RM-LL-MECH"],
      ["North Basement", HW(187.1), HW(213.7), HN(589.2), HN(590.8), -8.67, "RM-LL-FAM"],
      ["East Basement",  HW(187.1), HW(188.9), HN(545.8), HN(589.2), -8.67, "RM-LL-FAM"],
      ["West Basement",  HW(211.9), HW(213.7), HN(545.8), HN(589.2), -8.67, "RM-LL-MECH"],
      ["Primary North Frost", HW(183.0), HW(203.0), HN(609.2), HN(610.8), -4.67, "RM-PRIMARY"],
      ["Primary East Frost",  HW(182.8), HW(184.3), HN(590.0), HN(610.0), -4.67, "RM-PRIMARY"],
      ["Garage South Frost",  HW(241.0), HW(266.6), HN(542.4), HN(544.0), -4.67, "RM-GARAGE"],
      ["Garage North Frost",  HW(241.0), HW(266.6), HN(565.8), HN(567.4), -4.67, "RM-GARAGE"],
      ["Kitchen South Frost", HW(212.8), HW(241.8), HN(544.2), HN(545.8), -4.67, "RM-KITCHEN"],
      ["Kitchen North Frost", HW(212.8), HW(241.8), HN(563.4), HN(565.0), -4.67, "RM-KITCHEN"],
      ["Sun Room South Frost",HW(196.9), HW(213.1), HN(532.4 + dSunN), HN(533.8 + dSunN), -4.67, "RM-PORCH"],
      ["Sun Room East Frost", HW(196.9), HW(198.2), HN(533.1 + dSunN), HN(545.0 + dSunN), -4.67, "RM-PORCH"],
      ["Sun Room West Frost", HW(211.8), HW(213.1), HN(533.1 + dSunN), HN(545.0 + dSunN), -4.67, "RM-PORCH"]
    ].forEach(([fTag, w1, w2, n1, n2, zB, pId], fI) => {
      hBoxPart({ partId:`${pId}::FTG-${fI+1}`, parentId:pId, cat:"FOOTING", name:`${fTag} Concrete Strip Footing`, code:"IRC R403.1 · Continuous Cast-in-Place Frost Footing w/ 2 × #4 Rebar", dims:`${fmtArchFtIn(Math.max(Math.abs(w2-w1),Math.abs(n2-n1)),false)} Run × 18.0" Wide × 8.0" Thick`, mat:"3,500 psi Poured Concrete + #4 Continuous Grade-60 Rebar", fasteners:"1/2\" Vertical Dowel Bars @ 48\" O.C. into CMU Cores" },
        w1, w2, n1, n2, zB - 3.6*hSubExp, zB + IN(8.0) - 3.6*hSubExp, "#94a3b8", MAT.CONCRETE, 0.2, 7);
    });
    // 2. 4" MDOT 21AA Gravel Sub-Base + 10-mil Poly Vapor Retarder + Saw-Cut 4" Basement Concrete Slab Bays
    hBoxPart({ partId:"RM-LL-FAM::SUBBASE", parentId:"RM-LL-FAM", cat:"SUBBASE", name:"Basement 4\" Compacted Crushed Stone Sub-Base & Perimeter Drain Tile", code:"IRC R506.2.2 · 4\" Clean Graded Aggregate Base", dims:"24'-6\" × 44'-8\" × 4.0\" Compacted Bed", mat:"Washed 3/4\" Crushed Stone + 4\" Perforated Drain Tile", fasteners:"Compacted to 95% Modified Proctor" },
      HW(188.2), HW(212.6), HN(545.2), HN(589.8), -8.68 - 2.4*hSubExp, -8.35 - 2.4*hSubExp, "#8c8275", MAT.ASPHALT_GRAV, 0.25, 7);
    hBoxPart({ partId:"RM-LL-FAM::VAPOR", parentId:"RM-LL-FAM", cat:"VAPOR_INSUL", name:"Basement 10-mil Polyethylene Sub-Slab Vapor Retarder", code:"IRC R506.2.3 / ASTM E1745 Class A Vapor Barrier", dims:"24'-6\" × 44'-8\" × 0.010\" (6\" Lapped & Taped Seams)", mat:"Cross-Laminated Virgin Polyethylene Film", fasteners:"Acoustic Sealant + 6\" Pressure-Sensitive Seam Tape" },
      HW(188.3), HW(212.5), HN(545.3), HN(589.7), -8.36 - 1.5*hSubExp, -8.32 - 1.5*hSubExp, "#38bdf8", MAT.FLAT, 0.2, 8);
    [
      ["B1 Family Bay", HW(188.3), HW(204.1), HN(567.5), HN(589.7)],
      ["B1 Office Bay", HW(188.3), HW(204.1), HN(545.3), HN(567.3)],
      ["B1 Mech Bay",   HW(204.3), HW(212.5), HN(545.3), HN(573.4)],
      ["B1 North Bay",  HW(204.3), HW(212.5), HN(573.6), HN(589.7)]
    ].forEach(([sTag, w1, w2, n1, n2], sI) => {
      hBoxPart({ partId:`RM-LL-FAM::SLAB-${sI+1}`, parentId:"RM-LL-FAM", cat:"FLOOR_SLAB", name:`${sTag} 4.0" Poured Concrete Basement Slab Section`, code:"IRC R506.1 / ACI 302.1R · 4.0\" Saw-Cut Concrete Slab", dims:`${fmtArchFtIn(Math.abs(w2-w1),false)} × ${fmtArchFtIn(Math.abs(n2-n1),false)} × 4.0"`, mat:"3,500 psi Concrete + 6×6 W1.4×W1.4 Welded Wire Mesh", fasteners:"1\" Saw-Cut Control Joints + 1/2\" Perimeter Expansion Strip" },
        w1, w2, n1, n2, -8.33 - 0.7*hSubExp, -8.0 - 0.7*hSubExp, "#cbd5e1", MAT.CONCRETE, 0.16, 8);
    });
    // 3. Sectioned 8" CMU Block Foundation Walls + NW Well Vault + 1990 Crawlspace Stem Walls & 1/2"×10" Galvanized J-Bolt Sill Anchors!
    [
      ["East Bsmt CMU Wall", HW(188.0 - 2.2*hSubExp), HW(188.0 + STD.CMU_8_THK - 2.2*hSubExp), HN(545.0), HN(590.0), -8.0, 0.42, "RM-LL-FAM", null],
      ["West Bsmt CMU Wall", HW(212.8 + 2.2*hSubExp), HW(212.8 + STD.CMU_8_THK + 2.2*hSubExp), HN(545.0), HN(590.0), -8.0, 0.42, "RM-LL-MECH", null],
      ["South Bsmt CMU Wall",HW(188.0), HW(212.8), HN(545.0 - 2.2*hSubExp), HN(545.0 + STD.CMU_8_THK - 2.2*hSubExp), -8.0, 0.42, "RM-LL-MECH", null],
      ["North Bsmt CMU Wall (East of Vault Doorway)", HW(188.0), HW(210.22), HN(590.0 + 2.2*hSubExp), HN(590.0 + STD.CMU_8_THK + 2.2*hSubExp), -8.0, 0.42, "RM-LL-FAM", null],
      ["North Bsmt CMU Wall (Vault +7\" Step-Up Curb)", HW(210.22), HW(212.80), HN(590.0 + 2.2*hSubExp), HN(590.0 + STD.CMU_8_THK + 2.2*hSubExp), -8.0, -7.42, "RM-LL-MECH", "[PHOTO + OWNER-VERIFIED 2026-12-14] +7.0\" Concrete Step-Up Curb Below 31\"×52\" Vault Doorway"],
      ["North Bsmt CMU Wall (Lintel Over Vault Doorway)", HW(210.22), HW(212.80), HN(590.0 + 2.2*hSubExp), HN(590.0 + STD.CMU_8_THK + 2.2*hSubExp), -3.08, 0.42, "RM-LL-MECH", "[PHOTO + OWNER-VERIFIED 2026-12-14] Solid CMU Lintel Above 31\"×52\" Louvered Bifold Vault Doorway"],
      ["NW Well Vault East CMU Wall",  HW(207.49 - 1.2*hSubExp), HW(208.13 - 1.2*hSubExp), HN(590.0), HN(596.60), -7.75, -1.50, "RM-LL-MECH", "[PHOTO + OWNER-VERIFIED 2026-12-14] Flat 4.0-Block (5'-4\") East CMU Wall Straight to Sand Floor"],
      ["NW Well Vault West CMU Wall",  HW(212.80 + 1.2*hSubExp), HW(213.44 + 1.2*hSubExp), HN(590.0), HN(596.60), -7.75, -1.50, "RM-LL-MECH", "[PHOTO + OWNER-VERIFIED 2026-12-14] Flat 4.0-Block West CMU Wall (Course-3 Water Main Exit)"],
      ["NW Well Vault North CMU Wall", HW(207.49), HW(213.44), HN(595.97 + 1.6*hSubExp), HN(596.60 + 1.6*hSubExp), -7.75, -1.50, "RM-LL-MECH", "[PHOTO + OWNER-VERIFIED 2026-12-14] Flat 3.5-Block (4'-8\") North CMU Wall (Zero North Ledge)"],
      ["Kitchen North Crawlspace CMU Stem", HW(212.8), HW(241.8), HN(563.56 + 1.8*hSubExp), HN(564.20 + 1.8*hSubExp), -4.0, 0.42, "RM-KITCHEN", "[PHOTO-VERIFIED 2026-12-13] 8\" Hollow CMU Exterior Stem Wall w/ Foundation Vents & 1\" Pink XPS Inside"],
      ["Kitchen South Crawlspace CMU Stem", HW(212.8), HW(241.8), HN(545.0 - 1.8*hSubExp), HN(545.64 - 1.8*hSubExp), -4.0, 0.42, "RM-KITCHEN", "[PHOTO-VERIFIED 2026-12-13] 8\" Hollow CMU Exterior Stem Wall w/ 1\" Pink XPS Inside"],
      ["Garage East Crawlspace CMU (South Solid)", HW(241.16 + 1.4*hSubExp), HW(241.80 + 1.4*hSubExp), HN(545.0), HN(557.2), -4.0, 0.42, "RM-GARAGE", "[PHOTO-VERIFIED 2026-12-13] Interior 8\" CMU Stem Wall w/ Foam-Plugged Drilled Core-Fill Ports (023)"],
      ["Garage East Crawlspace Cutout 2-Course Sill", HW(241.16 + 1.4*hSubExp), HW(241.80 + 1.4*hSubExp), HN(557.2), HN(560.4), -4.0, -1.65, "RM-GARAGE", "[PHOTO-VERIFIED 2026-12-13] 2-Course Hollow-Core CMU Sill Below 3-Course Crawlspace Access Opening (Open Block Cells & Leaning OSB Cover)"],
      ["Garage East Crawlspace CMU (North Solid)", HW(241.16 + 1.4*hSubExp), HW(241.80 + 1.4*hSubExp), HN(560.4), HN(564.2), -4.0, 0.42, "RM-GARAGE", "[PHOTO-VERIFIED 2026-12-13] North Jamb & Rim Header Beside Crawlspace Cutout"],
      ["Garage South Frost Stem", HW(241.8), HW(265.8), HN(543.2 - 2.4*hSubExp), HN(543.2 + STD.CMU_8_THK - 2.4*hSubExp), -4.0, 0.42, "RM-GARAGE", "[PHOTO-VERIFIED 2026-12-12] 8\" Hollow-Core CMU Stem Curb (Perlite Core Fill in Progress) + 2×8 PT Mudsill"],
      ["Garage North Frost Curb", HW(241.8), HW(265.8), HN(566.6 + 2.4*hSubExp), HN(566.6 + STD.CMU_8_THK + 2.4*hSubExp), -4.0, 1.50, "RM-GARAGE", "[PHOTO-VERIFIED 2026-12-12] 2-Course 8\" Hollow-Core CMU Curb (Perlite Core Fill in Progress) + 2×8 PT Mudsill"],
      ["Garage West Frost Curb",  HW(265.8 + 2.4*hSubExp), HW(265.8 + STD.CMU_8_THK + 2.4*hSubExp), HN(543.2), HN(566.6), -4.0, 1.50, "RM-GARAGE", "[PHOTO-VERIFIED 2026-12-12] 2-Course 8\" Hollow-Core CMU Curb (Perlite Core Fill in Progress) + 2×8 PT Mudsill"],
      ["Primary North Frost Stem",HW(183.5), HW(202.5), HN(610.0 + 2.2*hSubExp), HN(610.0 + STD.CMU_8_THK + 2.2*hSubExp), -4.0, 0.42, "RM-PRIMARY", null],
      ["Primary East Frost Stem", HW(183.5 - 2.2*hSubExp), HW(183.5 + STD.CMU_8_THK - 2.2*hSubExp), HN(590.0), HN(610.0), -4.0, 0.42, "RM-PRIMARY", null],
      ["Sun Room South Frost Stem",HW(197.5), HW(212.5), HN(533.1 + dSunN - 2.0*hSubExp), HN(533.1 + STD.CMU_8_THK + dSunN - 2.0*hSubExp), -4.0, 0.42, "RM-PORCH", null],
      ["Sun Room East Frost Stem", HW(197.5 - 2.0*hSubExp), HW(197.5 + STD.CMU_8_THK - 2.0*hSubExp), HN(533.1 + dSunN), HN(545.0 + dSunN), -4.0, 0.42, "RM-PORCH", null],
      ["Sun Room West Frost Stem", HW(212.5 + 2.0*hSubExp), HW(212.5 + STD.CMU_8_THK + 2.0*hSubExp), HN(533.1 + dSunN), HN(545.0 + dSunN), -4.0, 0.42, "RM-PORCH", null]
    ].forEach(([wTag, w1, w2, n1, n2, z0, z1, pId, customCode], wI) => {
      const stId = `${pId}::CMU-${wI+1}`;
      hBoxPart({ partId:stId, parentId:pId, cat:"STEM_WALL", name:wTag, code:customCode || "IRC R404.1.1 / NCMA TEK · 8\"×8\"×16\" Grouted CMU Foundation Wall", dims:`${fmtArchFtIn(Math.max(Math.abs(w2-w1),Math.abs(n2-n1)),false)} × ${fmtArchFtIn(z1-z0,false)} × 7.625" Actual`, mat:customCode ? "8\" Hollow-Core ASTM C90 CMU Block (Perlite / Loose-Fill Core Upgrade Active on Garage Curb)" : "ASTM C90 Normal-Weight CMU + Type S Mortar + Parge/Dampproofing", fasteners:"1/2\" × 10\" HDG J-Bolt Sill Anchors @ 6'-0\" O.C. in Top Course" },
        w1, w2, n1, n2, z0 - 1.4*hSubExp, z1 - 1.4*hSubExp, "#cbd5e1", MAT.CMU_BLOCK, STD.UV_CMU, 8);
      if (z1 < 0.0) return; // Skip J-bolts on sub-sill vault walls/curbs below L1 mudsill
      // Photorealistic 1/2"×10" Galvanized J-Bolt Sill Anchors along top of stem wall!
      const isNS = Math.abs(n2 - n1) > Math.abs(w2 - w1);
      const span = Math.round((isNS ? Math.abs(n2 - n1) : Math.abs(w2 - w1)) * 1000) / 1000;
      const nBolts = Math.max(2, Math.floor((span + 1e-4) / 6.0));
      for (let bI = 0; bI < nBolts; bI++) {
        const f = (bI + 0.5) / nBolts;
        const bw = isNS ? 0.5*(w1+w2) : (Math.min(w1,w2) + f*span);
        const bn = isNS ? (Math.min(n1,n2) + f*span) : 0.5*(n1+n2);
        mb.addAnchorBolt3D({ partId:`${stId}-JBOLT-${bI+1}`, parentId:pId, relId:stId, cat:"ANCHOR_BOLT", name:`${wTag} 1/2"×10" HDG J-Bolt Sill Anchor #${bI+1}`, code:"IRC R403.1.6 · 1/2\" Dia × 10\" Hot-Dip Galvanized J-Bolt (@ 6'-0\" O.C., >=7\" Embedment)", dims:"1/2\"-13 × 10.0\" J-Hook Bolt + 2\"×2\"×3/16\" Plate Washer & Hex Nut", mat:"ASTM A153 Hot-Dip Galvanized Steel", fasteners:"Anchors PT Mudsill to CMU Top Course" },
          bw, bn, z1 - 0.55*hSubExp, isNS ? 90 : 0, 12);
      }
    });
    // 4. Clickable AISC W8×18 Wide-Flange Steel Center Girder & 3.5" O.D. Steel Lally Columns!
    hBoxPart({ partId:"RM-LL-MECH::W8X18", parentId:"RM-LL-MECH", cat:"BEAM", name:"Basement Center Girder — AISC W8×18 Wide-Flange Steel I-Beam", code:"AISC 360 / IRC R502.9 · Rolled W8×18 Structural Steel Beam", dims:"8.14\" Depth × 5.25\" Flange × 33'-1\" Span (18 lb/ft)", mat:"ASTM A992 Structural Steel (50 ksi)", fasteners:"Pocketed on CMU Bearing Pads + Bolted to Lally Column Cap Plates" },
      HW(200.4 - STD.W8X18_BF*0.5), HW(200.4 + STD.W8X18_BF*0.5), HN(556.5), HN(589.6), -0.35 - STD.W8X18_D, -0.35, "#334155", MAT.BRUSHED_STEEL, 0.5, 9);
    [564.0, 578.0].forEach((ln, lI) => {
      hBoxPart({ partId:`RM-LL-MECH::LALLY-${lI+1}`, parentId:"RM-LL-MECH", cat:"POST", name:`Basement 3-1/2" O.D. Concrete-Filled Steel Lally Column #${lI+1}`, code:"IRC R407.3 · Schedule 40 Concrete-Filled Steel Pipe Column", dims:"3.50\" O.D. × 7'-0\" + 6\"×6\"×3/8\" Steel Base/Cap Plates", mat:"ASTM A53 Steel Pipe w/ Grout Core", fasteners:"4 × 1/2\" Wedge Anchors into Footing Pad + 2 × 1/2\" Cap Bolts to W8×18 Flange" },
        HW(200.4 - STD.LALLY_R), HW(200.4 + STD.LALLY_R), HN(ln - STD.LALLY_R), HN(ln + STD.LALLY_R), -8.0 - 0.5*hSubExp, -0.35 - STD.W8X18_D, "#475569", MAT.BRUSHED_STEEL, 0.5, 9);
    });
    // 5. Clickable Individual 2×10 Floor Joists @ 16.0" O.C. across Main Floor!
    let jSeq = 0;
    for (let jn = 545.8; jn <= 589.4; jn += STD.JOIST_OC) {
      jSeq++;
      const zJ0 = (0.42 - STD.LUM_2X10_W) + 0.9*hSubExp, zJ1 = zJ0 + STD.LUM_2X10_W; // Joists bear on W8x18 top (-0.35) & carry subfloor at +0.42
      if (jn >= 548.2 && jn <= 556.6) {
        hBoxPart({ partId:`RM-LL-FAM::JOIST-${jSeq}E`, parentId:"RM-LL-FAM", cat:"JOIST", name:`L1 Floor 2×10 Joist #${jSeq}-East (@ 16.0" O.C., Framed at Stairwell)`, code:"IRC R502.3 · 2×10 S4S Dimensional Joist @ 16.0\" O.C.", dims:"1.50\" × 9.25\" × 12'-1\"", mat:"No. 2 Kiln-Dried SPF / Southern Pine", fasteners:"Simpson LUS210 Double-Shear Hanger at Stair Header + 3 × 16d Toe-Nails at Sill" },
          HW(188.3), HW(200.4), HN(jn - STD.LUM_2X10_T*0.5), HN(jn + STD.LUM_2X10_T*0.5), zJ0, zJ1, "#deb068", MAT.LUMBER_SPF, 0.25, 8);
      } else {
        hBoxPart({ partId:`RM-LL-FAM::JOIST-${jSeq}`, parentId:"RM-LL-FAM", cat:"JOIST", name:`L1 Floor 2×10 Joist #${jSeq} (@ 16.0" O.C. Over W8×18 Beam)`, code:"IRC R502.3 · 2×10 S4S Floor Joist @ 16.0\" O.C.", dims:"1.50\" × 9.25\" × 24'-2\" Lapped over Center Girder", mat:"No. 2 Kiln-Dried SPF / Southern Pine", fasteners:"1×3 Cross-Bridging + 16d Nails @ Sill & Lapped Girder Bearing" },
          HW(188.3), HW(212.5), HN(jn - STD.LUM_2X10_T*0.5), HN(jn + STD.LUM_2X10_T*0.5), zJ0, zJ1, "#deb068", MAT.LUMBER_SPF, 0.25, 8);
      }
    }
    // 5b. 1990 West-Addition Crawlspace Uninsulated 2×10 Floor Joists @ 16.0" O.C. ([PHOTO-VERIFIED 2026-12-13])
    let cjSeq = 0;
    for (let jw = 214.0; jw <= 240.9; jw += STD.JOIST_OC) {
      cjSeq++;
      const zJ0 = (0.42 - STD.LUM_2X10_W) + 0.9*hSubExp, zJ1 = zJ0 + STD.LUM_2X10_W;
      hBoxPart({ partId:`RM-KITCHEN::CRAWL-JOIST-${cjSeq}`, parentId:"RM-KITCHEN", cat:"JOIST", name:`1990 Crawlspace Uninsulated 2×10 Floor Joist #${cjSeq} (@ 16.0" O.C.)`, code:"[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234354046..234403159.jpg · 2×10 @ 16\" O.C. Under 3/4\" APA OSB (NER-124)", dims:"1.50\" × 9.25\" × 18'-0\" (Zero Cavity Insulation)", mat:"No. 2 Dimensional SPF Lumber", fasteners:"Perforated Galvanized Hanger Straps & Rim-Joist Nails" },
        HW(jw - STD.LUM_2X10_T*0.5), HW(jw + STD.LUM_2X10_T*0.5), HN(545.6), HN(563.6), zJ0, zJ1, "#deb068", MAT.LUMBER_SPF, 0.25, 8);
    }
    // 6. Clickable Staggered 4'×8' × 3/4" APA Tongue-and-Groove OSB Subfloor Sheets!
    let sfSeq = 0;
    for (let sw = 188.2; sw < 241.5; sw += 8.0) {
      const wEnd = Math.min(241.6, sw + 7.85);
      const nMax = sw < 213.2 ? 589.8 : 564.1;
      for (let sn = 545.2; sn < nMax - 0.3; sn += 4.0) {
        if (sw >= 199.5 && sw <= 204.2 && sn >= 548.2 && sn <= 556.3) continue;
        sfSeq++;
        const nEnd = Math.min(nMax, sn + 3.85);
        hBoxPart({ partId:`RM-LIVING::SUBFLR-${sfSeq}`, parentId:"RM-LIVING", cat:"SUBFLOOR", name:`L1 4'×8' × 3/4" APA T&G Advantech/OSB Subfloor Sheet #${sfSeq}`, code:"IRC R503.2 / APA Rated Sturd-I-Floor 24 oc · 23/32\" T&G", dims:`${fmtArchFtIn(wEnd-sw,false)} × ${fmtArchFtIn(nEnd-sn,false)} × 23/32" (0.719") Tongue-and-Groove`, mat:"Moisture-Resistant Engineered T&G OSB", fasteners:"ASTM D3498 Subfloor Adhesive + 8d Ring-Shank Nails @ 6\" Edges / 12\" Field" },
          HW(sw), HW(wEnd), HN(sn), HN(nEnd), 0.42 + 2.1*hSubExp, 0.48 + 2.1*hSubExp, (sfSeq%2===0)?"#d6a55c":"#c89448", MAT.OSB_FLAKE, 0.5, 9);
      }
    }
    // 7. Clickable Saw-Cut 4.0" Garage Concrete Floor Slab Bays & Gravel Base!
    hBoxPart({ partId:"RM-GARAGE::SUBBASE", parentId:"RM-GARAGE", cat:"SUBBASE", name:"Attached Garage 4\" Compacted MDOT 21AA Crushed Limestone Base", code:"IRC R309 / R506 · Compacted Granular Fill", dims:"24'-0\" × 23'-5\" × 4.0\" Thick", mat:"MDOT 21AA Dense-Graded Crushed Limestone", fasteners:" vibratory-plate compacted to 95% density" },
      HW(242.0), HW(265.6), HN(543.4), HN(566.4), -0.25 - 1.6*hSubExp, 0.10 - 1.6*hSubExp, "#8c8275", MAT.ASPHALT_GRAV, 0.25, 7);
    [[242.0, 253.6, 543.4, 554.7, "SE Bay"], [253.9, 265.6, 543.4, 554.7, "SW Bay"], [242.0, 253.6, 555.0, 566.4, "NE Bay"], [253.9, 265.6, 555.0, 566.4, "NW Bay"]].forEach(([w1,w2,n1,n2,bLbl], gI) => {
      hBoxPart({ partId:`RM-GARAGE::GSLAB-${gI+1}`, parentId:"RM-GARAGE", cat:"FLOOR_SLAB", name:`Attached Garage ${bLbl} 4.0" Saw-Cut Concrete Slab Quadrant`, code:"IRC R309.1 / ACI 302.1R · 4,000 psi Air-Entrained Garage Slab (Sloped to Door)", dims:"11'-8\" × 11'-4\" × 4.0\" Thick", mat:"4,000 psi Concrete + 6×6 W1.4×W1.4 Mesh", fasteners:"1\" Saw-Cut Control Joint Cross + Smooth Steel-Trowel Finish" },
        HW(w1), HW(w2), HN(n1), HN(n2), 0.12 - 0.5*hSubExp, 0.45 - 0.5*hSubExp, "#cbd5e1", MAT.CONCRETE, 0.16, 9);
    });
    // 8. Clickable Sun Room (Screened Porch) 4" MDOT 21AA Gravel Sub-Base & Saw-Cut 4.0" Concrete Slab Halves!
    hBoxPart({ partId:"RM-PORCH::SUBBASE", parentId:"RM-PORCH", cat:"SUBBASE", name:"Sun Room / Screened Porch 4\" Compacted MDOT 21AA Granular Sub-Base", code:"IRC R506.2.2 · 4\" Compacted Crushed Limestone Fill", dims:"15'-0\" × 11'-11\" × 4.0\" Bed", mat:"MDOT 21AA Crushed Limestone", fasteners:"Compacted Over Frost-Wall Fill" },
      HW(197.7), HW(212.3), HN(533.3 + dSunN), HN(544.9 + dSunN), -0.22 - 1.6*hSubExp, 0.12 - 1.6*hSubExp, "#8c8275", MAT.ASPHALT_GRAV, 0.25, 7);
    [[197.6, 204.9, "East Bay"], [205.1, 212.4, "West Bay"]].forEach(([pw1, pw2, pLbl], pI) => {
      hBoxPart({ partId:`RM-PORCH::SLAB-${pI+1}`, parentId:"RM-PORCH", cat:"FLOOR_SLAB", name:`Sun Room / Screened Porch ${pLbl} 4.0" Broom-Finished Concrete Slab`, code:"IRC R506.1 / ACI 302.1R · 4,000 psi Exterior Air-Entrained Concrete Slab", dims:"7'-4\" × 11'-8\" × 4.0\" Thick (@ T.O.S. +0'-5\")", mat:"4,000 psi Air-Entrained Concrete + 6×6 Welded Wire Mesh", fasteners:"Center Saw-Cut Control Joint + 1/8\"/ft Positive Drainage Pitch" },
        HW(pw1), HW(pw2), HN(533.2 + dSunN), HN(544.9 + dSunN), 0.09 - 0.45*hSubExp, 0.42 - 0.45*hSubExp, "#cbd5e1", MAT.CONCRETE, 0.18, 9);
    });
  }

  // B1 Interior Partitions, Finishes & Stairs ([PHOTO-VERIFIED 2026-12-05] Photos [0..44]):
  {
    const bWallAl = (!catalogPass && mepGhost) ? 0.22 : ((!catalogPass && (state.explodeAmt || 0) > 0.005 && !mb.isoSet && !mb.isoPartId && !mb.hlCat) ? 0.34 : 1.0);
    const b1Wall = (pid, parId, lbl, wA, nA, wB, nB, z0, z1, thk, hex, ops = [], mId = MAT.FLAT, uvS = 0.18) => {
      const L = Math.hypot(wB - wA, nB - nA);
      if (mb.catalogOnly && ops && ops.length) {
        ops.forEach(o => mb.registerOpening({
          kind: o.doorHex ? "DOOR" : (o.glass ? "WINDOW" : (o.sill ? "PASS" : "CASED")),
          roomId: parId, wallDesc: lbl, wallPartId: pid, exterior: false
        }, wA, nA, wB, nB, o.s0, o.s1, o.zBot !== undefined ? o.zBot : z0, o.zTop !== undefined ? o.zTop : z1, thk));
      }
      mb.addArchWallPart({
        partId: pid, parentId: parId, cat: "INT_WALL", name: lbl,
        code: "[PHOTO-VERIFIED 2026-12-05] B1 Lower-Level Interior 2×4 Partition Assembly",
        dims: `${fmtArchFtIn(L, false)} Run × ${fmtArchFtIn(z1 - z0, false)} H × ${(thk*12).toFixed(2)}" Thick`,
        mat: mId === MAT.CMU_BLOCK ? "8\" Concrete Masonry Partition" : "2×4 Wood Studs @ 16\" O.C. + Wood Paneling / Gypsum",
        fasteners: "Powder-Actuated Bottom Plate Pins + Top Joist Nails"
      }, wA, nA, wB, nB, z0, z1, thk, hex, bWallAl, ops, mId, uvS, 7);
    };
    const b1Part = (pid, parId, cat, lbl, codeStr, matStr, w1, w2, n1, n2, z1, z2, hex, mId = MAT.FLAT, uvS = 0.25, relId = null) => {
      mb.addRotBoxPartWN({
        partId: pid, parentId: parId, relId, cat, name: lbl, code: codeStr,
        dims: `${fmtArchFtIn(Math.abs(w2-w1),false)} × ${fmtArchFtIn(Math.abs(n2-n1),false)} × ${fmtArchFtIn(Math.abs(z2-z1),false)}`,
        mat: matStr, fasteners: "Photo-Verified B1 Lower-Level Installation"
      }, 0.5*(w1+w2), 0.5*(n1+n2), Math.abs(w2-w1), Math.abs(n2-n1), z1, z2, 0, hex, 1.0, 0.45, mId, uvS, 7);
    };

    b1Wall("RM-LL-FAM::IWALL-SE-OFFICE-N", "RM-LL-FAM", "B1 SE Office North Partition & Wood Door", HW(188.4), HN(556.6), HW(199.4), HN(556.6), -8.0, -0.35, ASM.WALL_INT_2X4, "#e2e8f0", [{ s0: 7.6, s1: 10.2, zBot: -8.0, zTop: -1.3, doorHex: "#8c6239" }], MAT.PANEL_VERT, STD.UV_T1_11);
    b1Wall("RM-LL-FAM::IWALL-SE-OFFICE-W", "RM-LL-FAM", "B1 SE Office West Stairwell-Enclosure Partition (Behind High-Wall Grille)", HW(199.4), HN(545.4), HW(199.4), HN(556.6), -8.0, -0.35, ASM.WALL_INT_2X4, "#e2e8f0", [], MAT.PANEL_VERT, STD.UV_T1_11);
    b1Wall("RM-LL-FAM::IWALL-COLD-CELLAR-N", "RM-LL-FAM", "B1 SE Cold-Storage Closet North CMU Wall", HW(188.4), HN(549.2), HW(192.2), HN(549.2), -8.0, -0.35, ASM.WALL_INT_2X4, "#cbd5e1", [{ s0: 1.0, s1: 3.1, zBot: -8.0, zTop: -1.4 }], MAT.CMU_BLOCK, STD.UV_CMU);
    b1Wall("RM-LL-FAM::IWALL-COLD-CELLAR-W", "RM-LL-FAM", "B1 SE Cold-Storage Closet West Partition", HW(192.2), HN(545.4), HW(192.2), HN(549.2), -8.0, -0.35, ASM.WALL_INT_2X4, "#e2e8f0", [], MAT.PANEL_VERT, STD.UV_T1_11);
    b1Wall("RM-LL-FAM::IWALL-FAM-SOUTH", "RM-LL-FAM", "B1 Family Room South Country-Blue Partition", HW(188.4), HN(565.6), HW(204.4), HN(565.6), -8.0, -0.35, ASM.WALL_INT_2X4, "#7da0b8", [{ s0: 11.4, s1: 14.2, zBot: -8.0, zTop: -1.3 }]);
    b1Wall("RM-LL-FAM::IWALL-HALL-CLOSET", "RM-LL-FAM", "B1 Center Hall T&G Wood Partition & Bypass Coat Closet", HW(199.4), HN(556.6), HW(199.4), HN(565.6), -8.0, -0.35, ASM.WALL_INT_2X4, "#8b5a2b", [{ s0: 1.8, s1: 6.2, zBot: -8.0, zTop: -1.4, doorHex: "#9a6b3b" }], MAT.SHIPLAP_DECK, 0.28);
    b1Wall("RM-LL-MECH::IWALL-SPINE-MAIN", "RM-LL-MECH", "B1 Central N-S Mechanical/Family Spine Wall & Louvered Well Door", HW(204.4), HN(545.4), HW(204.4), HN(589.6), -8.0, -0.35, ASM.WALL_INT_2X4, "#8b5a2b", [
      { s0: 1.2,  s1: 3.8,  zBot: -8.0, zTop: -1.3 },
      { s0: 27.6, s1: 30.2, zBot: -8.0, zTop: -1.3, doorHex: "#a16207" },
      { s0: 38.2, s1: 41.0, zBot: -8.0, zTop: -1.5, doorHex: "#9a6b3b" }
    ], MAT.PANEL_VERT, STD.UV_T1_11);
    b1Wall("RM-LL-MECH::IWALL-STOR1-2-DIV", "RM-LL-MECH", "B1 Storage 1 / Storage 2 Partition Wall", HW(204.4), HN(570.5), HW(212.4), HN(570.5), -8.0, -0.35, ASM.WALL_INT_2X4, "#cbd5e1");
    b1Wall("RM-LL-MECH::IWALL-WELL-ALCOVE-DIV", "RM-LL-MECH", "B1 Storage 2 North Partition & Well-Vault Passage", HW(204.4), HN(581.3), HW(212.4), HN(581.3), -8.0, -0.35, ASM.WALL_INT_2X4, "#cbd5e1", [{ s0: 4.8, s1: 7.4, zBot: -8.0, zTop: -1.4 }]);

    b1Part("RM-LL-FAM::WAINSCOT-EAST", "RM-LL-FAM", "WALL_PANEL", "B1 Family Room East 1970s Woodgrain Lower Wainscot Liner", "[PHOTO-VERIFIED 2026-12-05] Photos [30..35]", "Prefinished Woodgrain Hardboard Paneling", HW(188.35), HW(188.55), HN(565.8), HN(589.6), -8.0, -4.4, "#8b6946", MAT.PANEL_VERT, 0.35);
    b1Part("RM-LL-FAM::DRYWALL-UPPER-EAST", "RM-LL-FAM", "WALL_PANEL", "B1 Family Room East Country-Blue Upper Drywall Furring", "[PHOTO-VERIFIED 2026-12-05] Photos [30..35]", "1/2\" Painted Gypsum over 1×2 Furring", HW(188.35), HW(188.55), HN(565.8), HN(589.6), -4.4, -0.5, "#8caac0", MAT.FLAT, 0.25);
    b1Part("RM-LL-FAM::POST-BOX-CENTER", "RM-LL-FAM", "POST", "B1 Family Room Wood-Boxed Center Support Column Wrap", "[PHOTO-VERIFIED 2026-12-05] Photo [33]", "Woodgrain Panel Column Enclosure", HW(195.8), HW(196.7), HN(577.3), HN(578.2), -8.0, -0.85, "#8b6946", MAT.PANEL_VERT, 0.4);
    b1Part("RM-LL-FAM::BEAM-SOFFIT-CENTER", "RM-LL-FAM", "CEIL_LINER", "B1 Family Room White Drywall Drop-Beam Ceiling Soffit", "[PHOTO-VERIFIED 2026-12-05] Photo [33]", "1/2\" Painted Gypsum Beam Enclosure", HW(195.6), HW(196.9), HN(565.6), HN(589.6), -1.15, -0.35, "#f1f5f9", MAT.FLAT, 0.25);

    if (!isHouseDetail) {
      mb.addBoxWN(HW(200.4 - STD.W8X18_BF*0.5), HW(200.4 + STD.W8X18_BF*0.5), HN(556.5), HN(589.6), -0.35 - STD.W8X18_D, -0.35, "#334155", 1, 0.6, "RM-LL-MECH", 4);
      [564.0, 578.0].forEach(ln => mb.addCylinderWN(HW(200.4), HN(ln), STD.LALLY_R, STD.LALLY_R, -8.0, -0.35 - STD.W8X18_D, 8, "#475569", 1, MAT.FLAT, "RM-LL-MECH"));
      const joistCol = [0.82, 0.56, 0.28, 0.90];
      for (let jn = 545.8; jn <= 589.4; jn += STD.JOIST_OC) {
        if (jn >= 548.2 && jn <= 556.6) {
          mb.addLine([-HW(188.3), HN(jn), -0.10], [-HW(200.4), HN(jn), -0.10], joistCol);
          mb.addLine([-HW(204.1), HN(jn), -0.10], [-HW(212.5), HN(jn), -0.10], joistCol);
        } else {
          mb.addLine([-HW(188.3), HN(jn), -0.10], [-HW(212.5), HN(jn), -0.10], joistCol);
        }
      }
    }
    // Open Wood Basement Stair Treads Descending North -> South (HN 556.0 -> 548.5) w/ Right-Hand Wood Handrail ([0, 1])
    for (let s = 0; s < 11; s++) {
      const sn1 = 555.6 - (s + 1) * 0.68, sz = 0.45 - (s + 1) * 0.74;
      b1Part(`RM-LL-MECH::BSMT-STAIR-TREAD-${String(s+1).padStart(2,"0")}`, "RM-LL-MECH", "STAIR", `Basement Open-Riser Wood Stair Tread #${s+1} (of 11)`, "[PHOTO-VERIFIED 2026-12-05] Photos [0, 1] · IRC R311.7 Basement Flight", "2×10 Stained Dimensional Pine Stair Tread", HW(200.7), HW(203.8), HN(sn1), HN(sn1 + 0.68), sz - 0.22, sz, "#7c4a24", MAT.LUMBER_SPF, 0.28);
    }
    if (!mb.catalogOnly && mb.effPartAlpha(1.0, "RM-LL-MECH::BSMT-STAIR-TREAD-01", "STAIR", null, "RM-LL-MECH") > 0.1) {
      mb.addLine([-HW(203.85), HN(555.8), 3.4], [-HW(203.85), HN(548.4), -4.8], [0.58, 0.36, 0.18, 0.95]);
    }
    if (catalogPass || state.layers.furniture) {
      b1Part("RM-LL-MECH::APP-05-FREEZER", "RM-LL-MECH", "APPLIANCE", "Conveyed White Chest Freezer (APP-05 — Storage 2)", "[PHOTO-VERIFIED 2026-12-05] Photos [11, 13] · Conveyed Appliance", "Enameled Steel Insulated Chest Freezer", HW(206.0), HW(208.8), HN(576.2), HN(580.8), -8.0, -5.05, "#f8fafc", MAT.FLAT, 0.25);
      [-5.8, -4.2, -2.6].forEach((sz, idx) => {
        b1Part(`RM-LL-MECH::SHELF-STOR2-${idx+1}`, "RM-LL-MECH", "CABINET", `B1 Storage 2 East Wood Utility Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED 2026-12-05] Photos [11..15]", "SPF Lumber Storage Shelving", HW(204.6), HW(206.2), HN(571.0), HN(575.2), sz, sz + 0.12, "#caa06a", MAT.LUMBER_SPF, 0.3);
        b1Part(`RM-LL-MECH::SHELF-STOR1-${idx+1}`, "RM-LL-MECH", "CABINET", `B1 Storage 1 West Wall Wood Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED 2026-12-05] Photos [16..18]", "SPF Lumber Storage Shelving", HW(210.8), HW(212.5), HN(557.5), HN(569.8), sz, sz + 0.12, "#caa06a", MAT.LUMBER_SPF, 0.3);
      });
      b1Part("RM-LL-FAM::CAB-HALL-BASE", "RM-LL-FAM", "CABINET", "B1 Lower Hall Built-In Stained Oak Base Cabinet", "[PHOTO-VERIFIED 2026-12-05] Photo [27]", "Stained Oak Plywood & Face-Frame Millwork", HW(196.2), HW(199.2), HN(563.6), HN(565.4), -8.0, -5.1, "#92400e", MAT.OAK_CAB, 0.35);
      mb.addCylinderWN(HW(190.4), HN(572.5), 0.75, 0.75, -8.0, -5.4, 8, "#dc2626", 1, MAT.FLAT, null, {
        partId: "RM-LL-FAM::EQUIP-COMPRESSOR", parentId: "RM-LL-FAM", cat: "APPLIANCE",
        name: "Portable Red Vertical Pancake/Tank Air Compressor (B1 Family Room)",
        code: "[PHOTO-VERIFIED 2026-12-05] Photo [30]", dims: "18.0\" Dia × 31.0\" Height", mat: "Red Powder-Coated Steel Receiver Tank", fasteners: "Rubber Vibration Feet on Carpet"
      }, 7);
    }
  }
  hudLabels.push(
    { id: "RM-LL-FAM",  text: "B1 Family Room", sub: "EL. -8'-0\" · 16'2\"×24'2\" · 88.0\" (7'-4\") Clear", x: -HW(195.5), y: HN(578.5), z: -3.5, maxDist: 280, kind: "room", lvlZone: "B1" },
    { id: "RM-LL-FAM",  text: "B1 SE Office + Cold Closet", sub: "EL. -8'-0\" · 15'5\"×11'2\" · Dry Slab", x: -HW(194.0), y: HN(551.5), z: -3.5, maxDist: 240, kind: "room", lvlZone: "B1" },
    { id: "RM-LL-MECH", text: "Storage 2: Elec WH #1 + Freezer", sub: "7'9\"×10'10\" · Galv/PVC Bath Stack", x: -HW(208.5), y: HN(576.0), z: -3.2, maxDist: 240, kind: "room", lvlZone: "B1" },
    { id: "RM-LL-MECH", text: "NW Underground Well Vault", sub: "4'-8\"×5'-4\"×5'-5\" CMU · +7\" Curb · 140' Well", x: -HW(210.5), y: HN(593.3), z: -4.2, maxDist: 250, kind: "room", lvlZone: "B1" },
    { id: "RM-KITCHEN", text: "1990 Crawlspace: Amana Furnace #2", sub: "Bare Sand · 1\" Pink XPS · 2×10 Joists · PEX", x: -HW(228.5), y: HN(555.5), z: -2.0, maxDist: 250, kind: "room", lvlZone: "B1" },
    { id: "RM-LL-MECH", text: "Storage 1: LP Furn #1, Wood Furn & FPE", sub: "88.0\" Joist Clear · 2 PSI LP -> 11\" WC", x: -HW(208.5), y: HN(556.5), z: -2.6, maxDist: 280, kind: "room", lvlZone: "B1" }
  );

  // --- ZONE B: L1 FIRST FLOOR (F.F.E. EL. +0'-8" to T.O.P. EL. +8'-10") ---
  {
    const zSub = 0.42, zF = 0.67, zW = 8.83;
    const flLift = 3.2 * hSubExp;
    const addFlr = (id, lbl, fMatStr, w1, w2, n1, n2, z0, z1, hex, mId, uvS) => {
      mb.addRotBoxPartWN({
        partId:`${id}::FLR-${Math.round(w1)}-${Math.round(n1)}`, parentId:id, cat:"FINISH_FLOOR",
        name:`${lbl} Finish Flooring Assembly`, code:"IRC R501 · Architectural Finish Floor Layer",
        dims:`${fmtArchFtIn(Math.abs(w2-w1),false)} × ${fmtArchFtIn(Math.abs(n2-n1),false)}`,
        mat:fMatStr, fasteners:"Installed over 23/32\" T&G OSB Subfloor"
      }, 0.5*(w1+w2), 0.5*(n1+n2), Math.abs(w2-w1), Math.abs(n2-n1), z0 + flLift, z1 + flLift, 0, hex, (!isHouseDetail && mepGhost) ? 0.28 : 1.0, 0.40, mId, uvS, 8);
    };
    // Room Subfloors & Finish Flooring (F.F.E. = +0'-8" = 0.67', except Stairwell Cutout!)
    addFlr("RM-LIVING",  "Living Room",     "Plush Broadloom Carpet + 7/16\" Rebond Pad", HW(188.2), HW(200.5), HN(545.2), HN(562.3), zSub, zF, "#d8cab8", MAT.CARPET, 0.35);
    addFlr("RM-LIVING",  "Entry Alcove",    "Plush Carpet + Pad", HW(188.2), HW(191.7), HN(562.3), HN(565.2), zSub, zF, "#d8cab8", MAT.CARPET, 0.35);
    addFlr("RM-OFFICE1", "East Office",     "Commercial Loop Carpet + Pad", HW(191.7), HW(198.7), HN(562.3), HN(565.2), zSub, zF, "#c4ccd4", MAT.CARPET, 0.4);
    addFlr("RM-OFFICE1", "Office Main",     "Commercial Loop Carpet + Pad", HW(188.2), HW(198.7), HN(565.2), HN(575.7), zSub, zF, "#c4ccd4", MAT.CARPET, 0.4);
    addFlr("RM-BED2",    "Bedroom 2",       "Blush/Rose-Taupe Cut-Pile Carpet + Pad", HW(188.2), HW(198.7), HN(575.7), HN(590.0), zSub, zF, "#cbb5ae", MAT.CARPET, 0.35);
    addFlr("RM-LIVING",  "Center Hallway",  "Broadloom Carpet + Pad", HW(198.7), HW(202.5), HN(562.3), HN(590.0), zSub, zF, "#d8cab8", MAT.CARPET, 0.35);
    addFlr("RM-LIVING",  "Hall Transition", "Broadloom Carpet + Pad", HW(198.7), HW(200.5), HN(560.2), HN(562.3), zSub, zF, "#d8cab8", MAT.CARPET, 0.35);
    addFlr("RM-DINING",  "Dining Room",     "7\" Wide-Plank LVP / Engineered Hardwood", HW(204.0), HW(212.6), HN(545.2), HN(564.4), zSub, zF, "#463b33", MAT.PLANK, 0.26);
    addFlr("RM-DINING",  "Dining South",    "Wide-Plank Hardwood/LVP", HW(200.5), HW(204.0), HN(545.2), HN(548.6), zSub, zF, "#463b33", MAT.PLANK, 0.26);
    addFlr("RM-DINING",  "Dining North",    "Wide-Plank Hardwood/LVP", HW(200.5), HW(204.0), HN(556.3), HN(564.4), zSub, zF, "#463b33", MAT.PLANK, 0.26);

    addFlr("RM-KITCHEN", "Kitchen",         "Waterproof Wood-Grain Luxury Vinyl Plank", HW(212.6), HW(230.4), HN(545.2), HN(564.2), zSub, zF, "#8a8178", MAT.PLANK, 0.26);
    addFlr("RM-UTILITY", "Mudroom / Breezeway", "Waterproof LVP Flooring", HW(230.4), HW(236.2), HN(556.2), HN(564.2), zSub, zF, "#8a8178", MAT.PLANK, 0.26);
    addFlr("RM-UTILITY", "Laundry / Utility","Wood-Look LVP / Sheet Flooring", HW(230.4), HW(241.8), HN(545.2), HN(556.2), zSub, zF, "#9a9188", MAT.PLANK, 0.26);
    addFlr("RM-UTILITY", "Half Bath",       "8\"×8\" Seafoam / Blue-Green Ceramic Tile ([69..72])", HW(236.2), HW(241.8), HN(556.2), HN(564.2), zSub, zF, "#93b5b3", MAT.TILE, 0.65);
    addFlr("RM-BED4",    "Full Hall Bath",  "12\"×12\" Porcelain Tile + Cement Backer", HW(202.5), HW(213.5), HN(564.4), HN(571.6), zSub, zF, "#f5f0e6", MAT.TILE, 0.5);
    addFlr("RM-BED4",    "Bedroom 4",       "Beige Cut-Pile Carpet + Pad ([94..102])", HW(202.5), HW(213.5), HN(571.6), HN(588.5), zSub, zF, "#dfd6c7", MAT.CARPET, 0.35);
    addFlr("RM-PRIMARY", "Primary Suite",   "Plush Warm Beige Carpet + Pad ([118..130])", HW(183.5), HW(202.5), HN(590.0), HN(602.8), zSub, zF, "#dfd4c3", MAT.CARPET, 0.35);
    addFlr("RM-PRIMARY", "Primary Dual Closets","Plush Warm Beige Carpet + Pad ([127..128])", HW(183.5), HW(193.5), HN(602.8), HN(610.0), zSub, zF, "#dfd4c3", MAT.CARPET, 0.35);
    addFlr("RM-PRIMARY", "Primary Bath & WH Closet","Diamond-Pattern Cream/Taupe Sheet Vinyl ([131..136])", HW(193.5), HW(202.5), HN(602.8), HN(610.0), zSub, zF, "#ede8df", MAT.TILE, 0.55);
    if (!isHouseDetail) {
      mb.addBoxWN(HW(241.8), HW(265.8), HN(543.2), HN(566.6), 0.15, 0.42, "#cbd5e1", 1, 0.35, "RM-GARAGE", 6, MAT.CONCRETE, 0.15);
      mb.addBoxWN(HW(197.5), HW(212.5), HN(533.1), HN(545.0), 0.18, 0.42, "#cbd5e1", 1, 0.35, "RM-PORCH", 6, MAT.CONCRETE, 0.18);
    }

    const extHex = "#c8d5df", intHex = "#f8fafc", officeWoodHex = "#d0d7de";
    const hExp = isHouseDetail ? explodeAmt : 0.0;
    const hWallAl = (!catalogPass && mepGhost) ? 0.20 : ((!catalogPass && (state.explodeAmt || 0) > 0.005 && !mb.isoSet && !mb.isoPartId && !mb.hlCat) ? 0.28 : 1.0);

    // ========================================================================
    // EAST FRONT PORCH (6'-2" × 15'-0", HW 181.8..188.0, HN 547.2..562.2, F.F.E. +0'-6")
    // & NORTH TWO-TIER COURTYARD DECK (HW 213.75..241.6, HN 564.2..573.2 — inside courtyard corner)
    // Standards-Based Zero-Shortcut Exploded Anatomy (IRC R507 / R312.1 / R311.7):
    //   Every frost pier, standoff base, 2×8 ledger + lag bolts, 2-ply 2×8 beam,
    //   16" O.C. 2×8 joist, LUS28Z joist hanger, individual 5/4×6 deck plank,
    //   #8 deck screw, 4×4 guard post + 3/8" carriage bolts, individual 2×2 baluster,
    //   cap rail, and notched 2×12 entry stair stringers + treads!
    // ========================================================================
    if (isHouseDetail) {
      // 1. EAST FRONT PORCH — Translates Eastward (-14.2*hExp in W) clear of East Wall & Entry Door (-10.5*hExp)
      const dEastW = -14.2 * hExp;
      // 1a. 3 × 12"×48" Poured Concrete Frost Piers + 3 × ABA44Z Galvanized Post Bases
      [548.0, 554.7, 561.4].forEach((pn, idx) => {
        const pierId = `RM-LIVING::FP-PIER-${idx+1}`;
        mb.addRotBoxPartWN({
          partId: pierId, parentId: "RM-LIVING", cat: "FOOTING",
          name: `Front Porch 12"×48" Poured Concrete Frost Pier #${idx+1} (of 3)`,
          code: "IRC R507.3 · 48\" Michigan Frost-Depth Cylindrical Concrete Pier",
          dims: "12.0\" Dia × 4'-2\" Depth (B.O.F. EL. -4'-0\" to +0'-2\")",
          mat: "3,500 PSI Air-Entrained Ready-Mix Concrete", fasteners: "Cast-In 1/2\" × 8\" HDG J-Bolt Post Anchor"
        }, HW(182.4 + dEastW), HN(pn), 1.0, 1.0, -4.0 - 3.2*hExp, 0.12 - 3.2*hExp, 0, "#94a3b8", 1.0, 0.45, MAT.CONCRETE, 0.25, 7);
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-PBASE-${idx+1}`, parentId: "RM-LIVING", relId: pierId, cat: "CLIP",
          name: `Front Porch Simpson ABA44Z 16-Ga ZMAX Standoff Post Base #${idx+1}`,
          code: "IRC R317.1.4 · 1\" Moisture-Barrier Standoff Post/Beam Base",
          dims: "3-9/16\" × 3-9/16\" × 3-1/8\" G185 ZMAX Galvanized Steel",
          mat: "16-Ga G185 ZMAX Hot-Dip Galvanized Steel", fasteners: "1/2\" Nut/Washer on Pier J-Bolt + 8 × 10d×1-1/2\" HDG Nails"
        }, HW(182.4 + dEastW), HN(pn), IN(4.0), IN(4.0), -0.52 - 2.1*hExp, -0.26 - 2.1*hExp, 0, "#cbd5e1", 1.0, 0.55, MAT.GALV_STAMP, 0.35, 11);
      });

      // 1b. West 2×8 PT House Ledger Board + 12 × 1/2"×4-1/2" Staggered HDG Lag Screws + East 2-Ply 2×8 Drop Girder
      const ldgW = 187.92 + dEastW + 0.9*hExp, jZ0 = -0.10 - 0.65*hExp, jZ1 = jZ0 + STD.LUM_2X8_W;
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::FP-LEDGER", parentId: "RM-LIVING", cat: "BEAM",
        name: "Front Porch 2×8 Pressure-Treated House Ledger Board + 26-Ga Z-Flashing",
        code: "IRC R507.9.1 · Bolted 2×8 UC4A Ledger w/ Continuous Galvanized Drip Flashing",
        dims: "1.50\" × 7.25\" × 15'-0\" Length",
        mat: "UC4A Ground-Contact ACQ Southern Pine + G185 Flashing", fasteners: "12 × 1/2\" × 4-1/2\" HDG Hex Lag Screws Staggered @ 16\" O.C. into Rim Joist"
      }, HW(ldgW), HN(554.7), STD.LUM_2X8_T, 15.0, jZ0, jZ1, 0, "#9a7448", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);
      for (let li = 0; li < 12; li++) {
        const ln = 547.7 + li * 1.27, lz = (li % 2 === 0) ? (jZ0 + IN(2.0)) : (jZ1 - IN(2.0));
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-LAG-${li+1}`, parentId: "RM-LIVING", relId: "RM-LIVING::FP-LEDGER", cat: "BOLT",
          name: `Front Porch Ledger 1/2" × 4-1/2" Hot-Dip Galvanized Hex Lag Screw #${li+1} (of 12)`,
          code: "IRC Table R507.9.1.3(1) · Staggered Structural Ledger Lag Bolt w/ Flat Washer",
          dims: "1/2\" Dia × 4.50\" Shank · 3/4\" Hex Head + 1-3/8\" O.D. HDG Washer",
          mat: "ASTM A307 / A153 Hot-Dip Galvanized Steel", fasteners: "Pre-Drilled 5/16\" Pilot into House 2×10 Band Joist"
        }, HW(ldgW - 0.35*hExp), HN(ln), IN(4.5), IN(1.25), lz - IN(0.625), lz + IN(0.625), 0, "#cbd5e1", 1.0, 0.4, MAT.BRUSHED_STEEL, 0.4, 12);
      }
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::FP-BEAM", parentId: "RM-LIVING", cat: "BEAM",
        name: "Front Porch East 2-Ply 2×8 Pressure-Treated Drop Girder Beam",
        code: "IRC R507.5 · Double 2×8 Built-Up Support Beam over Frost Piers",
        dims: "3.00\" × 7.25\" × 15'-0\" Span",
        mat: "No. 2 UC4A Pressure-Treated Southern Pine", fasteners: "10d HDG Nails @ 16\" O.C. + Simpson H2.5AZ Hurricane Ties to Joists"
      }, HW(182.4 + dEastW), HN(554.7), STD.LUM_2X8_T * 2, 15.0, jZ0 - STD.LUM_2X8_W - 0.85*hExp, jZ0 - 0.85*hExp, 0, "#a67e4e", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);

      // 1c. 12 × Individual 2×8 PT Deck Joists @ 16.0" O.C. + 12 × Simpson LUS28Z Joist Hangers + Outer 2×8 Rim Fascia
      let ejIdx = 0;
      for (let jn = 547.2; jn <= 562.25; jn += STD.JOIST_OC) {
        ejIdx++;
        const nc = Math.min(562.2, jn);
        const jId = `RM-LIVING::FP-JOIST-${ejIdx}`;
        mb.addRotBoxPartWN({
          partId: jId, parentId: "RM-LIVING", cat: "JOIST",
          name: `Front Porch 2×8 Pressure-Treated Floor Joist #${ejIdx} (@ 16.0" O.C.)`,
          code: "IRC R507.6 · 2×8 S4S Pressure-Treated Deck Joist",
          dims: "1.50\" × 7.25\" × 5'-11\" Span",
          mat: "UC4A Ground-Contact ACQ Southern Pine", fasteners: "Simpson LUS28Z Double-Shear Hanger @ Ledger + H2.5AZ Tie @ Beam"
        }, HW(184.9 + dEastW), HN(nc), 5.95, STD.LUM_2X8_T, jZ0, jZ1, 0, "#b88c58", 1.0, 0.45, MAT.LUMBER_SPF, 0.28, 8);
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-HANGER-${ejIdx}`, parentId: "RM-LIVING", relId: jId, cat: "CLIP",
          name: `Front Porch Simpson LUS28Z 18-Ga Galvanized Joist Hanger #${ejIdx}`,
          code: "IRC R507.6.2 · Face-Mount Double-Shear Joist Hanger",
          dims: "1-9/16\" Seat × 6\" Height × 18-Ga G185 ZMAX Steel",
          mat: "18-Ga G185 ZMAX Hot-Dip Galvanized Steel", fasteners: "6 × 10d Common HDG Nails (Header) + 4 × 10d×1-1/2\" Double-Shear Toe Nails"
        }, HW(187.65 + dEastW + 0.45*hExp), HN(nc), IN(2.2), IN(3.2), jZ0, jZ0 + IN(6.0), 0, "#cbd5e1", 1.0, 0.55, MAT.GALV_STAMP, 0.35, 11);
      }
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::FP-RIM-EAST", parentId: "RM-LIVING", cat: "JOIST",
        name: "Front Porch East 2×8 Pressure-Treated Rim / Fascia Band Board",
        code: "IRC R507.6 · Outer Perimeter Rim Joist & Guard-Post Backing",
        dims: "1.50\" × 7.25\" × 15'-0\" Length",
        mat: "Stained Cedar-Tone 2×8 PT Pine", fasteners: "3 × 16d HDG End-Nails into Each 2×8 Joist + Guard Post Thru-Bolts"
      }, HW(181.86 + dEastW - 0.55*hExp), HN(554.7), STD.LUM_2X8_T, 15.0, jZ0, jZ1, 0, "#9c7850", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 9);

      // 1d. 13 × INDIVIDUAL 5/4×6 (1.00" × 5.50" × 15'-0") Radius-Edge PT Deck Planks + Individual #8×2-1/2" Deck Screws!
      const bdPitch = IN(5.72), bdW = IN(5.50), bdZ0 = 0.42 + 1.15*hExp, bdZ1 = 0.50 + 1.15*hExp;
      for (let bIdx = 0; bIdx < 13; bIdx++) {
        const bw = 182.04 + bIdx * bdPitch + dEastW + (bIdx - 6) * IN(0.35) * hExp;
        const dzStag = (bIdx % 2) * IN(0.28) * hExp;
        const pId = `RM-LIVING::FP-PLANK-${bIdx+1}`;
        mb.addRotBoxPartWN({
          partId: pId, parentId: "RM-LIVING", cat: "FINISH_FLOOR",
          name: `Front Porch Individual 5/4×6 PT Deck Plank #${bIdx+1} (of 13)`,
          code: "IRC R507.7 · Single 5/4×6 Radius-Edge Treated Decking Board (1/4\" Drainage Gap)",
          dims: "5.50\" Actual Width × 1.00\" Thick × 15'-0\" Length",
          mat: "Stained Cedar-Tone 5/4×6 UC4A Pressure-Treated Southern Pine",
          fasteners: "24 × #8 × 2-1/2\" Tan Ceramic-Coated Star-Drive Deck Screws (2 per 16.0\" O.C. Joist)"
        }, HW(bw), HN(554.7), bdW, 15.0, bdZ0 + dzStag, bdZ1 + dzStag, 0, (bIdx % 2 === 0) ? "#a68464" : "#9c7b5c", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);

        const fGrp = regFastGroup("RM-LIVING", pId, "SCREW_10", `Front Porch Plank #${bIdx+1} Deck Screw`,
          "#8 × 2-1/2\" Ceramic-Coated T25 Star-Drive Deck Screw", "ACQ-Compatible Coated Hardened Steel", `Fastens ${pId.split('::')[1]} into 2×8 PT Joist @ 16.0" O.C.`);
        let fsSeq = 0;
        for (let jn = 547.2; jn <= 562.25; jn += STD.JOIST_OC) {
          const nc = Math.min(562.1, Math.max(547.3, jn));
          [-IN(1.75), IN(1.75)].forEach(dwOff => {
            fsSeq++;
            emitFastener(-HW(bw + dwOff), HN(nc), bdZ1 + dzStag + 0.55*hExp, 0, 0, 1, 1, 0, 0, true, fGrp, fsSeq, "RM-LIVING", pId, "#785a3c");
          });
        }
      }

      // 1e. 36" IRC R312.1 Guardrail System: 4 × 4×4 Guard Posts + 8 × 3/8"×5" Carriage Bolts + Sub-Rails + 2×6 Cap + 44 Individual 3D 2×2 Balusters!
      const grOffW = -2.3 * hExp, grOffS = -1.9 * hExp, grZ0 = 0.50 + 1.95*hExp, grZ1 = 3.50 + 1.95*hExp;
      [
        ["SE-CORNER", 181.95 + dEastW + grOffW, 547.35 + grOffS],
        ["EAST-MID",  181.95 + dEastW + grOffW, 553.20],
        ["EAST-STEP", 181.95 + dEastW + grOffW, 559.00],
        ["SW-WALL",   187.65 + dEastW,          547.35 + grOffS]
      ].forEach(([gpTag, gpw, gpn], gpIdx) => {
        const gpId = `RM-LIVING::FP-GPOST-${gpIdx+1}`;
        mb.addRotBoxPartWN({
          partId: gpId, parentId: "RM-LIVING", cat: "POST",
          name: `Front Porch ${gpTag} 4×4 Pressure-Treated Guardrail Post (#${gpIdx+1} of 4)`,
          code: "IRC R312.1 / AWC DCA6 · 4×4 Structural Guard Post Resisting 200-lb Concentrated Load",
          dims: "3.50\" × 3.50\" × 3'-6\" Height (Extends Through Rim Joist)",
          mat: "Stained UC4A Pressure-Treated Southern Pine", fasteners: "2 × 3/8\" × 5\" HDG Carriage Bolts + DTT2Z Tension Tie @ Rim"
        }, HW(gpw), HN(gpn), STD.POST_4X4, STD.POST_4X4, grZ0 - 0.58, grZ1 - 0.12, 0, "#8f6f4e", 1.0, 0.48, MAT.LUMBER_SPF, 0.28, 10);
        [grZ0 - 0.42, grZ0 - 0.18].forEach((bz, bI) => {
          mb.addRotBoxPartWN({
            partId: `RM-LIVING::FP-GBOLT-${gpIdx+1}-${bI+1}`, parentId: "RM-LIVING", relId: gpId, cat: "BOLT",
            name: `Front Porch ${gpTag} Post 3/8" × 5" HDG Carriage Thru-Bolt #${bI+1}`,
            code: "AWC DCA6 Guard Post Connection · 3/8\" HDG Thru-Bolt w/ Cut Washer & Nut",
            dims: "3/8\" Dia × 5.0\" Length · Domed Carriage Head",
            mat: "ASTM A153 Hot-Dip Galvanized Steel", fasteners: "Bolted through 4×4 Guard Post & 2×8 Rim Joist + Blocking"
          }, HW(gpw - 0.25*hExp), HN(gpn), IN(5.0), IN(1.0), bz - IN(0.5), bz + IN(0.5), 0, "#cbd5e1", 1.0, 0.4, MAT.BRUSHED_STEEL, 0.4, 12);
        });
      });

      // East Guardrail Top/Bottom 2×4 Sub-Rails, 2×6 Drink Cap Rail & Individual 2×2 (1.50"×1.50") Balusters @ 4.5" O.C. (< 4" Sphere!)
      const eRailW = 181.95 + dEastW + grOffW;
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::FP-CAP-EAST", parentId: "RM-LIVING", cat: "TRIM",
        name: "Front Porch East 2×6 Flat Guardrail Cap Rail (EL. +3'-6\" = 36\" A.F.F.)",
        code: "IRC R312.1.1 · Continuous 36\" Guard Top Cap Rail",
        dims: "5.50\" Wide × 1.50\" Thick × 11'-10\" Length (Leaves 3'-2\" North Stair Opening)",
        mat: "Stained Cedar-Tone 2×6 S4S PT Pine", fasteners: "#8 × 3\" Coated Structural Deck Screws @ 16\" O.C."
      }, HW(eRailW), HN(553.18), STD.LUM_2X6_W, 11.85, grZ1 - STD.LUM_2X6_T, grZ1, 0, "#c2a385", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);
      [["BOT", grZ0 + IN(2.5)], ["TOP", grZ1 - STD.LUM_2X6_T - STD.LUM_2X4_T]].forEach(([rTag, rz]) => {
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-SUBRAIL-E-${rTag}`, parentId: "RM-LIVING", cat: "TRIM",
          name: `Front Porch East 2×4 Guard ${rTag === "BOT" ? "Bottom Sweep" : "Upper"} Sub-Rail`,
          code: "IRC R312.1 · 2×4 Horizontal Baluster Support Rail",
          dims: "1.50\" × 3.50\" × 11'-8\" Length",
          mat: "Stained 2×4 PT Pine", fasteners: "Simpson Fence/Rail Brackets + #8 × 2-1/2\" Deck Screws"
        }, HW(eRailW), HN(553.18), STD.LUM_2X4_W, 11.65, rz, rz + STD.LUM_2X4_T, 0, "#b08e6b", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 9);
      });
      let balIdx = 0;
      for (let bn = 547.65; bn <= 558.70; bn += IN(4.5)) {
        if (Math.abs(bn - 553.20) < 0.22) continue;
        balIdx++;
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-BALUSTER-${balIdx}`, parentId: "RM-LIVING", cat: "TRIM",
          name: `Front Porch East 2×2 Bevel-End Wood Baluster #${balIdx} (@ 4.50" O.C.)`,
          code: "IRC R312.1.3 · 3.00\" Clear Opening (< 4.0\" Sphere Rule)",
          dims: "1.50\" × 1.50\" × 29.5\" Height",
          mat: "Stained S4S Pressure-Treated 2×2 Spindle", fasteners: "2 × #8 × 2-1/2\" Exterior Trim Screws (Top & Bottom Sub-Rails)"
        }, HW(eRailW - 0.35*hExp), HN(bn), IN(1.50), IN(1.50), grZ0 + IN(2.5), grZ1 - STD.LUM_2X6_T, 0, "#caa988", 1.0, 0.45, MAT.LUMBER_SPF, 0.3, 10);
      }

      // South Return Guardrail Cap, Sub-Rails & Individual 2×2 Balusters (HW 181.95..187.65)
      const sRailN = 547.35 + grOffS;
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::FP-CAP-SOUTH", parentId: "RM-LIVING", cat: "TRIM",
        name: "Front Porch South Return 2×6 Flat Guardrail Cap Rail",
        code: "IRC R312.1.1 · 36\" South Return Guard Cap Rail",
        dims: "5.50\" Wide × 1.50\" Thick × 5'-10\" Length",
        mat: "Stained Cedar-Tone 2×6 PT Pine", fasteners: "#8 × 3\" Coated Deck Screws"
      }, HW(184.80 + dEastW + grOffW*0.5), HN(sRailN), 5.85, STD.LUM_2X6_W, grZ1 - STD.LUM_2X6_T, grZ1, 0, "#c2a385", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);
      for (let bw = 182.35; bw <= 187.25; bw += IN(4.5)) {
        balIdx++;
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-BALUSTER-${balIdx}`, parentId: "RM-LIVING", cat: "TRIM",
          name: `Front Porch South Return 2×2 Wood Baluster #${balIdx} (@ 4.50" O.C.)`,
          code: "IRC R312.1.3 · 3.00\" Clear Opening (< 4.0\" Sphere Rule)",
          dims: "1.50\" × 1.50\" × 29.5\" Height",
          mat: "Stained S4S Pressure-Treated 2×2 Spindle", fasteners: "2 × #8 × 2-1/2\" Exterior Trim Screws"
        }, HW(bw + dEastW + grOffW*0.5), HN(sRailN - 0.35*hExp), IN(1.50), IN(1.50), grZ0 + IN(2.5), grZ1 - STD.LUM_2X6_T, 0, "#caa988", 1.0, 0.45, MAT.LUMBER_SPF, 0.3, 10);
      }

      // 1f. East Front Porch Entry Steps (East Side @ North End HN 559.2..562.2): 3 × Notched 2×12 Stringers + 2 × 5/4×6 Treads + Concrete Pad!
      const stW = 180.95 + dEastW - 2.6*hExp;
      [559.35, 560.70, 562.05].forEach((sn, sIdx) => {
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-STRINGER-${sIdx+1}`, parentId: "RM-LIVING", cat: "JOIST",
          name: `Front Porch Entry Step Notched 2×12 PT Stair Stringer #${sIdx+1} (of 3)`,
          code: "IRC R311.7.5 / R507.2 · Cut 2×12 Stair Carriage @ 16\" O.C. (6\" Rise / 11\" Run)",
          dims: "1.50\" × 11.25\" Stock × 22.0\" Run",
          mat: "UC4B Ground-Contact Pressure-Treated Pine", fasteners: "Simpson LSCZ Adjustable Stringer Connector + 10d HDG Nails"
        }, HW(stW), HN(sn), 1.85, STD.LUM_2X12_T, 0.02 - 0.4*hExp, 0.46 - 0.4*hExp, 0, "#9c7446", 1.0, 0.48, MAT.LUMBER_SPF, 0.25, 9);
      });
      [[180.52, "Outer"], [181.02, "Inner"]].forEach(([tw, tPos], tIdx) => {
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::FP-STEP-TREAD-${tIdx+1}`, parentId: "RM-LIVING", cat: "FINISH_FLOOR",
          name: `Front Porch Mid-Rise Entry Step ${tPos} 5/4×6 PT Tread Board (#${tIdx+1} of 2)`,
          code: "IRC R311.7.5.2 · Paired 5/4×6 Tread Boards = 11.25\" Tread Depth w/ 1\" Nosing",
          dims: "5.50\" × 1.00\" × 3'-0\" Tread Width (@ EL. +0'-3\")",
          mat: "Stained Cedar-Tone 5/4×6 PT Pine", fasteners: "6 × #8 × 2-1/2\" Coated Deck Screws into 3 Stringers"
        }, HW(tw + dEastW - 2.6*hExp), HN(560.70), IN(5.50), 3.0, 0.20 + 0.35*hExp, 0.28 + 0.35*hExp, 0, "#a68464", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);
      });
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::FP-STEP-PAD", parentId: "RM-LIVING", cat: "FOOTING",
        name: "Front Porch Entry Step 4\" Poured Concrete Grade Landing Pad",
        code: "IRC R311.7.6 · 3'-0\" × 3'-4\" Exterior Stair Landing @ Grade EL. 0'-0\"",
        dims: "3'-0\" × 3'-4\" × 4.0\" Broom-Finished Concrete Pad",
        mat: "3,500 PSI Air-Entrained Concrete", fasteners: "4\" Compacted Sand/Gravel Base"
      }, HW(179.85 + dEastW - 3.2*hExp), HN(560.70), 3.0, 3.3, -0.28 - 1.4*hExp, 0.04 - 1.4*hExp, 0, "#cbd5e1", 1.0, 0.45, MAT.CONCRETE, 0.25, 8);

      // 2. NORTH BACK COURTYARD TWO-TIER SLATE-GREY DECK — Full Zero-Shortcut IRC R507 / R312.1 Exploded Anatomy!
      const dNorthN = 13.0 * hExp;
      // 2a. 6 × 12"×48" Poured Concrete Frost Piers + 6 × Simpson ABA44Z 16-Ga ZMAX Standoff Post Bases
      [[204.0, 571.2, 0], [211.0, 571.2, 0], [218.0, 571.2, 0], [220.0, 572.6, 1], [226.5, 572.6, 1], [233.0, 572.6, 1]].forEach(([pw, pn, isLow], idx) => {
        const pN = pn + dNorthN + (isLow ? 1.1*hExp : 0);
        const pierId = `RM-KITCHEN::DECK-N-PIER-${idx+1}`;
        mb.addRotBoxPartWN({
          partId: pierId, parentId: "RM-KITCHEN", cat: "FOOTING",
          name: `Back Courtyard Deck 12"×48" Poured Concrete Frost Pier #${idx+1} (of 6)`,
          code: "IRC R507.3 · 48\" Michigan Frost-Depth Cylindrical Concrete Pier",
          dims: "12.0\" Dia × 4'-1\" Depth (B.O.F. EL. -4'-0\")",
          mat: "3,500 PSI Air-Entrained Ready-Mix Concrete", fasteners: "Cast-In 1/2\" × 8\" HDG J-Bolt Anchor"
        }, HW(dkW(pw)), HN(pN), 1.0, 1.0, -4.0 - 3.2*hExp, 0.10 - 3.2*hExp, 0, "#94a3b8", 1.0, 0.45, MAT.CONCRETE, 0.25, 7);
        mb.addRotBoxPartWN({
          partId: `RM-KITCHEN::DECK-N-PBASE-${idx+1}`, parentId: "RM-KITCHEN", relId: pierId, cat: "CLIP",
          name: `Back Courtyard Deck Simpson ABA44Z 16-Ga ZMAX Standoff Base #${idx+1}`,
          code: "IRC R317.1.4 · 1\" Moisture-Barrier Standoff Post/Beam Base",
          dims: "3-9/16\" × 3-9/16\" × 3-1/8\" G185 ZMAX Galvanized Steel",
          mat: "16-Ga G185 ZMAX Hot-Dip Galvanized Steel", fasteners: "1/2\" Nut/Washer on Pier J-Bolt + 8 × 10d×1-1/2\" HDG Nails"
        }, HW(dkW(pw)), HN(pN), IN(4.0), IN(4.0), -0.58 - 2.1*hExp, -0.32 - 2.1*hExp, 0, "#cbd5e1", 1.0, 0.55, MAT.GALV_STAMP, 0.35, 11);
      });

      // 2b. 2×8 PT House Ledger Board + 24 × 1/2"×4-1/2" Staggered HDG Lag Screws + Upper & Lower 2-Ply 2×8 Drop Girder Beams!
      const nLdgN = 564.28 + dNorthN - 0.85*hExp, njZ0U = -0.08 - 0.7*hExp, njZ1U = njZ0U + STD.LUM_2X8_W;
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-LEDGER", parentId: "RM-KITCHEN", cat: "BEAM",
        name: "Back Courtyard Deck 2×8 Pressure-Treated House Ledger Board + 26-Ga Z-Flashing",
        code: "IRC R507.9.1 · Bolted 2×8 UC4A Treated Ledger w/ Continuous Drip Flashing",
        dims: "1.50\" × 7.25\" × 27'-10\" Run",
        mat: "UC4A Ground-Contact ACQ Southern Pine + G185 Flashing", fasteners: "24 × 1/2\" × 4-1/2\" HDG Hex Lag Screws Staggered @ 16\" O.C. into Rim Joist"
      }, HW(227.675), HN(nLdgN), 27.85, STD.LUM_2X8_T, njZ0U, njZ1U, 0, "#9a7448", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);
      for (let li = 0; li < 24; li++) {
        const lw = 203.6 + li * 1.28, lz = (li % 2 === 0) ? (njZ0U + IN(2.0)) : (njZ1U - IN(2.0));
        mb.addRotBoxPartWN({
          partId: `RM-KITCHEN::DECK-N-LAG-${li+1}`, parentId: "RM-KITCHEN", relId: "RM-KITCHEN::DECK-N-LEDGER", cat: "BOLT",
          name: `Back Courtyard Deck Ledger 1/2" × 4-1/2" HDG Hex Lag Screw #${li+1} (of 24)`,
          code: "IRC Table R507.9.1.3(1) · Staggered Structural Ledger Lag Bolt w/ Flat Washer",
          dims: "1/2\" Dia × 4.50\" Shank · 3/4\" Hex Head + 1-3/8\" O.D. HDG Washer",
          mat: "ASTM A307 / A153 Hot-Dip Galvanized Steel", fasteners: "Pre-Drilled 5/16\" Pilot into House Rim Joist"
        }, HW(dkW(lw)), HN(nLdgN + 0.35*hExp), IN(1.25), IN(4.5), lz - IN(0.625), lz + IN(0.625), 0, "#cbd5e1", 1.0, 0.4, MAT.BRUSHED_STEEL, 0.4, 12);
      }
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-BEAM-UP", parentId: "RM-KITCHEN", cat: "BEAM",
        name: "Back Courtyard Deck Upper Tier 2-Ply 2×8 PT Drop Girder Beam",
        code: "IRC R507.5 · Double 2×8 Built-Up Support Girder over Frost Piers #1–3",
        dims: "3.00\" × 7.25\" × 12'-3\" Span",
        mat: "No. 2 UC4A Pressure-Treated Southern Pine", fasteners: "10d HDG Nails @ 16\" O.C. + Simpson H2.5AZ Hurricane Ties"
      }, HW(dkW(210.75)), HN(571.2 + dNorthN), 12.25, STD.LUM_2X8_T * 2, njZ0U - STD.LUM_2X8_W - 0.85*hExp, njZ0U - 0.85*hExp, 0, "#a67e4e", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-BEAM-LOW", parentId: "RM-KITCHEN", cat: "BEAM",
        name: "Back Courtyard Deck Lower Tier 2-Ply 2×8 PT Drop Girder Beam",
        code: "IRC R507.5 · Double 2×8 Built-Up Support Girder over Frost Piers #4–6",
        dims: "3.00\" × 7.25\" × 15'-7\" Span",
        mat: "No. 2 UC4A Pressure-Treated Southern Pine", fasteners: "10d HDG Nails @ 16\" O.C. + Simpson H2.5AZ Hurricane Ties"
      }, HW(dkW(226.15)), HN(572.6 + dNorthN + 1.1*hExp), 15.6, STD.LUM_2X8_T * 2, njZ0U - 0.14 - STD.LUM_2X8_W - 0.85*hExp, njZ0U - 0.14 - 0.85*hExp, 0, "#a67e4e", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);

      // 2c. 24 × Individual 2×8 PT Joists @ 16.0" O.C. + 24 × Simpson LUS28Z Joist Hangers + Perimeter Rim/Step-Down Fascia Boards!
      let njIdx = 0;
      for (let jw = 203.2; jw <= 233.6; jw += STD.JOIST_OC) {
        njIdx++;
        const isUp = jw < 218.5;
        const jLen = isUp ? 7.6 : 9.0, jCy = isUp ? 568.0 : 568.7, jZ0N = (isUp ? -0.08 : -0.22) - 0.7*hExp;
        const jId = `RM-KITCHEN::DECK-N-JOIST-${njIdx}`;
        mb.addRotBoxPartWN({
          partId: jId, parentId: "RM-KITCHEN", cat: "JOIST",
          name: `Back Courtyard Deck ${isUp ? "Upper (+0'-6\")" : "Lower (+0'-3\")"} Tier 2×8 PT Joist #${njIdx} (@ 16.0" O.C.)`,
          code: "IRC R507.6 · 2×8 S4S Pressure-Treated Deck Joist",
          dims: `1.50" × 7.25" × ${fmtArchFtIn(jLen,false)}`,
          mat: "UC4A ACQ Pressure-Treated Pine", fasteners: "Simpson LUS28Z Double-Shear Joist Hanger + H2.5AZ Beam Tie"
        }, HW(dkW(jw)), HN(jCy + dNorthN + (isUp ? 0 : 1.1*hExp)), STD.LUM_2X8_T, jLen, jZ0N, jZ0N + STD.LUM_2X8_W, 0, "#b88c58", 1.0, 0.45, MAT.LUMBER_SPF, 0.28, 8);
        mb.addRotBoxPartWN({
          partId: `RM-KITCHEN::DECK-N-HANGER-${njIdx}`, parentId: "RM-KITCHEN", relId: jId, cat: "CLIP",
          name: `Back Courtyard Deck Simpson LUS28Z 18-Ga Galvanized Joist Hanger #${njIdx}`,
          code: "IRC R507.6.2 · Face-Mount Double-Shear Joist Hanger",
          dims: "1-9/16\" Seat × 6.0\" Height × 18-Ga G185 ZMAX Steel",
          mat: "18-Ga G185 ZMAX Hot-Dip Galvanized Steel", fasteners: "6 × 10d Common HDG Nails (Ledger) + 4 × 10d×1-1/2\" Toe Nails"
        }, HW(dkW(jw)), HN(564.45 + dNorthN - 0.45*hExp), IN(3.2), IN(2.2), jZ0N, jZ0N + IN(6.0), 0, "#cbd5e1", 1.0, 0.55, MAT.GALV_STAMP, 0.35, 11);
      }
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-RIM-UP", parentId: "RM-KITCHEN", cat: "JOIST",
        name: "Back Courtyard Deck Upper Tier North 2×8 Rim / Fascia Band Board",
        code: "IRC R507.6 · Outer Perimeter Rim Joist & Guard-Post Backing",
        dims: "1.50\" × 7.25\" × 12'-3\" Length",
        mat: "Slate-Grey Painted 2×8 PT Pine", fasteners: "3 × 16d HDG End-Nails per Joist + Guard Post Carriage Bolts"
      }, HW(dkW(210.75)), HN(571.82 + dNorthN + 0.5*hExp), 12.25, STD.LUM_2X8_T, njZ0U, njZ1U, 0, "#475569", 1.0, 0.5, MAT.LUMBER_SPF, 0.25, 9);
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-RIM-LOW", parentId: "RM-KITCHEN", cat: "JOIST",
        name: "Back Courtyard Deck Lower Tier North 2×8 Rim / Fascia Band Board",
        code: "IRC R507.6 · Outer Perimeter Rim Joist",
        dims: "1.50\" × 7.25\" × 15'-7\" Length",
        mat: "Slate-Grey Painted 2×8 PT Pine", fasteners: "3 × 16d HDG End-Nails per Joist"
      }, HW(dkW(226.15)), HN(573.22 + dNorthN + 1.65*hExp), 15.6, STD.LUM_2X8_T, njZ0U - 0.14, njZ1U - 0.14, 0, "#526071", 1.0, 0.5, MAT.LUMBER_SPF, 0.25, 9);
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-STEP-RISER", parentId: "RM-KITCHEN", cat: "TRIM",
        name: "Back Courtyard Deck Center 3-5/8\" Step-Down Riser Fascia Board (Upper -> Lower Tier)",
        code: "IRC R311.7.5 · Closed Step-Down Transition Riser Board",
        dims: "1.00\" × 5.50\" × 7'-7\" N–S Step Transition",
        mat: "Slate-Grey Painted 5/4×6 PT Fascia", fasteners: "#8 × 2-1/2\" Coated Deck Screws"
      }, HW(dkW(218.50 + 0.45*hExp)), HN(568.0 + dNorthN), IN(1.0), 7.6, 0.16 + 0.85*hExp, 0.52 + 0.85*hExp, 0, "#475569", 1.0, 0.5, MAT.LUMBER_SPF, 0.25, 9);

      // 2d. 16 Upper + 19 Lower INDIVIDUAL 5/4×6 Slate-Grey Deck Planks + ~840 Individual #8×2-1/2" Deck Screws!
      for (let uIdx = 0; uIdx < 16; uIdx++) {
        const un = 564.44 + uIdx * bdPitch + dNorthN + (uIdx - 7.5) * IN(0.32) * hExp;
        const dzU = (uIdx % 2) * IN(0.26) * hExp;
        const upId = `RM-KITCHEN::DECK-N-UPLANK-${uIdx+1}`;
        mb.addRotBoxPartWN({
          partId: upId, parentId: "RM-KITCHEN", cat: "FINISH_FLOOR",
          name: `Back Courtyard Deck Upper Tier (+0'-6") Individual 5/4×6 Slate Plank #${uIdx+1} (of 16)`,
          code: "IRC R507.7 · Single 5/4×6 Radius-Edge Decking Board (1/4\" Drainage Gap)",
          dims: "5.50\" Actual Width × 1.00\" Thick × 12'-3\" Length",
          mat: "Slate-Grey Weatherproof Stained 5/4×6 UC4A PT Pine",
          fasteners: "24 × #8 × 2-1/2\" Slate-Grey Ceramic-Coated T25 Deck Screws (2 per 16.0\" O.C. Joist)"
        }, HW(dkW(210.75)), HN(un), 12.25, bdW, 0.42 + 1.15*hExp + dzU, 0.52 + 1.15*hExp + dzU, 0, (uIdx % 2 === 0) ? "#526071" : "#4b5868", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);

        const fGrpU = regFastGroup("RM-KITCHEN", upId, "SCREW_10", `Back Deck Upper Plank #${uIdx+1} Screw`,
          "#8 × 2-1/2\" Slate-Grey Ceramic-Coated T25 Star-Drive Deck Screw", "ACQ-Compatible Coated Hardened Steel", `Fastens ${upId.split('::')[1]} into Upper 2×8 Joist @ 16.0" O.C.`);
        let fsU = 0;
        for (let jw = 203.2; jw <= 218.4; jw += STD.JOIST_OC) {
          [-IN(1.75), IN(1.75)].forEach(dnOff => {
            fsU++;
            emitFastener(-HW(dkW(jw)), HN(un + dnOff), 0.52 + 1.70*hExp + dzU, 0, 0, 1, 1, 0, 0, true, fGrpU, fsU, "RM-KITCHEN", upId, "#334155");
          });
        }
      }
      for (let lIdx = 0; lIdx < 19; lIdx++) {
        const ln = 564.44 + lIdx * bdPitch + dNorthN + 1.1*hExp + (lIdx - 9.0) * IN(0.32) * hExp;
        const dzL = (lIdx % 2) * IN(0.26) * hExp;
        const lpId = `RM-KITCHEN::DECK-N-LPLANK-${lIdx+1}`;
        mb.addRotBoxPartWN({
          partId: lpId, parentId: "RM-KITCHEN", cat: "FINISH_FLOOR",
          name: `Back Courtyard Deck Lower Step-Down Tier (+0'-3") 5/4×6 Treated Wood Plank #${lIdx+1} (of 19)`,
          code: "IRC R507.7 · Single 5/4×6 Radius-Edge Natural Treated Decking Board (1/4\" Drainage Gap)",
          dims: "5.50\" Actual Width × 1.00\" Thick × 15'-7\" Length",
          mat: "Natural Blonde UC4A Pressure-Treated Southern Pine (Verified in Listing Rear Aerial)",
          fasteners: "24 × #8 × 2-1/2\" Tan Ceramic-Coated T25 Deck Screws (2 per 16.0\" O.C. Joist)"
        }, HW(dkW(226.15)), HN(ln), 15.6, bdW, 0.20 + 0.75*hExp + dzL, 0.30 + 0.75*hExp + dzL, 0, (lIdx % 2 === 0) ? "#d4b483" : "#caa876", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);

        const fGrpL = regFastGroup("RM-KITCHEN", lpId, "SCREW_10", `Back Deck Lower Plank #${lIdx+1} Screw`,
          "#8 × 2-1/2\" Slate-Grey Ceramic-Coated T25 Star-Drive Deck Screw", "ACQ-Compatible Coated Hardened Steel", `Fastens ${lpId.split('::')[1]} into Lower 2×8 Joist @ 16.0" O.C.`);
        let fsL = 0;
        for (let jw = 219.2; jw <= 233.6; jw += STD.JOIST_OC) {
          [-IN(1.75), IN(1.75)].forEach(dnOff => {
            fsL++;
            emitFastener(-HW(dkW(jw)), HN(ln + dnOff), 0.30 + 1.30*hExp + dzL, 0, 0, 1, 1, 0, 0, true, fGrpL, fsL, "RM-KITCHEN", lpId, "#334155");
          });
        }
      }

      // 2e. North & East Return 36" Guardrail Posts + 3/8"×5" Carriage Bolts + Cap/Sub-Rails + 56 Individual 3/4" Black Aluminum Balusters!
      const erBaseN0 = 564.55 + dNorthN, erBaseN1 = 571.65 + dNorthN;
      const nrN = erBaseN1 + 2.3*hExp, erW = 203.15 - 2.1*hExp, nrZ0 = 0.52 + 1.85*hExp, nrZ1 = 3.52 + 1.85*hExp;
      [
        ["SE-WALL",   erW,   erBaseN0],
        ["NE-CORNER", erW,   nrN],
        ["NORTH-MID", 210.8, nrN],
        ["NW-STEP",   218.35,nrN]
      ].forEach(([gpTag, npw, npn], npIdx) => {
        const gpId = `RM-KITCHEN::DECK-N-GPOST-${npIdx+1}`;
        mb.addRotBoxPartWN({
          partId: gpId, parentId: "RM-KITCHEN", cat: "POST",
          name: `Back Courtyard Deck ${gpTag} 4×4 Guardrail Post (#${npIdx+1} of 4)`,
          code: "IRC R312.1 / AWC DCA6 · 4×4 Structural Guard Post",
          dims: "3.50\" × 3.50\" × 3'-6\" Height",
          mat: "Slate-Grey Painted 4×4 UC4A PT Pine", fasteners: "2 × 3/8\" × 5\" HDG Carriage Thru-Bolts + DTT2Z Tension Tie"
        }, HW(dkW(npw)), HN(npn), STD.POST_4X4, STD.POST_4X4, nrZ0 - 0.55, nrZ1 - 0.14, 0, "#475569", 1.0, 0.5, MAT.LUMBER_SPF, 0.28, 10);
        [nrZ0 - 0.40, nrZ0 - 0.18].forEach((bz, bI) => {
          mb.addRotBoxPartWN({
            partId: `RM-KITCHEN::DECK-N-GBOLT-${npIdx+1}-${bI+1}`, parentId: "RM-KITCHEN", relId: gpId, cat: "BOLT",
            name: `Back Courtyard Deck ${gpTag} Post 3/8" × 5" HDG Carriage Thru-Bolt #${bI+1}`,
            code: "AWC DCA6 · 3/8\" Hot-Dip Galvanized Thru-Bolt w/ Washer & Hex Nut",
            dims: "3/8\" Dia × 5.0\" Length",
            mat: "ASTM A153 Hot-Dip Galvanized Steel", fasteners: "Bolted through 4×4 Guard Post & 2×8 Rim Joist"
          }, HW(dkW(npw)), HN(npn + 0.25*hExp), IN(1.0), IN(5.0), bz - IN(0.5), bz + IN(0.5), 0, "#cbd5e1", 1.0, 0.4, MAT.BRUSHED_STEEL, 0.4, 12);
        });
      });
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-RAIL-NORTH", parentId: "RM-KITCHEN", cat: "TRIM",
        name: "Back Courtyard Deck North 36\" Guardrail 2×6 Top Cap & Sub-Rails",
        code: "IRC R312.1.1 · Continuous 36\" Guardrail Cap Rail",
        dims: "5.50\" × 1.50\" × 12'-2\" Length",
        mat: "Slate-Grey Painted 2×6 PT Pine", fasteners: "#8 × 3\" Coated Structural Deck Screws"
      }, HW(dkW(210.8)), HN(nrN), 12.2, STD.LUM_2X6_W, nrZ1 - STD.LUM_2X6_T, nrZ1, 0, "#64748b", 1.0, 0.55, MAT.LUMBER_SPF, 0.25, 10);
      mb.addRotBoxPartWN({
        partId: "RM-KITCHEN::DECK-N-RAIL-EAST", parentId: "RM-KITCHEN", cat: "TRIM",
        name: "Back Courtyard Deck East Return 36\" Guardrail 2×6 Top Cap & Sub-Rails",
        code: "IRC R312.1.1 · East Perimeter Guardrail Cap Rail",
        dims: "5.50\" × 1.50\" × 7'-1\" Length",
        mat: "Slate-Grey Painted 2×6 PT Pine", fasteners: "#8 × 3\" Coated Structural Deck Screws"
      }, HW(dkW(erW)), HN(0.5*(erBaseN0 + erBaseN1)), STD.LUM_2X6_W, 7.10, nrZ1 - STD.LUM_2X6_T, nrZ1, 0, "#64748b", 1.0, 0.55, MAT.LUMBER_SPF, 0.25, 10);

      let nBalIdx = 0;
      for (let bw = 203.55; bw <= 218.05 + 1e-6; bw += IN(4.25)) {
        if (Math.abs(bw - 210.8) < 0.22) continue;
        nBalIdx++;
        mb.addRotBoxPartWN({
          partId: `RM-KITCHEN::DECK-N-BALUSTER-${nBalIdx}`, parentId: "RM-KITCHEN", cat: "TRIM",
          name: `Back Courtyard Deck North 3/4" Black Powder-Coated Aluminum Baluster #${nBalIdx}`,
          code: "IRC R312.1.3 · 3.50\" Clear Spacing (< 4.0\" Sphere Rule)",
          dims: "0.75\" Dia × 30.0\" Hollow Extruded Aluminum Spindle",
          mat: "Matte Black AAMA 2604 Powder-Coated 6063-T5 Aluminum", fasteners: "Top & Bottom Molded Nylon Baluster Shoe Connectors"
        }, HW(dkW(bw)), HN(nrN + 0.28*hExp), IN(0.85), IN(0.85), nrZ0 + IN(2.0), nrZ1 - STD.LUM_2X6_T, 0, "#1e293b", 1.0, 0.4, MAT.FLAT, 0.25, 10);
      }
      for (let dBn = 564.95; dBn <= 571.30 + 1e-6; dBn += IN(4.25)) {
        const bn = dBn + dNorthN;
        nBalIdx++;
        mb.addRotBoxPartWN({
          partId: `RM-KITCHEN::DECK-N-BALUSTER-${nBalIdx}`, parentId: "RM-KITCHEN", cat: "TRIM",
          name: `Back Courtyard Deck East Return 3/4" Black Powder-Coated Aluminum Baluster #${nBalIdx}`,
          code: "IRC R312.1.3 · 3.50\" Clear Spacing (< 4.0\" Sphere Rule)",
          dims: "0.75\" Dia × 30.0\" Hollow Extruded Aluminum Spindle",
          mat: "Matte Black AAMA 2604 Powder-Coated 6063-T5 Aluminum", fasteners: "Top & Bottom Molded Nylon Baluster Shoe Connectors"
        }, HW(dkW(erW - 0.28*hExp)), HN(bn), IN(0.85), IN(0.85), nrZ0 + IN(2.0), nrZ1 - STD.LUM_2X6_T, 0, "#1e293b", 1.0, 0.4, MAT.FLAT, 0.25, 10);
      }
    } else {
      // Assembled East Front Porch (Decking + 4×4 Guard Posts + Cap/Sub-Rails + 3D Balusters + North-End Entry Step)
      mb.addBoxWN(HW(181.8), HW(188.0), HN(547.2), HN(562.2), 0.15, 0.50, "#a68464", 1, 0.45, "RM-LIVING", 4, MAT.SHIPLAP_DECK, 0.25);
      [[181.98, 547.38], [181.98, 553.20], [181.98, 559.00], [187.65, 547.38]].forEach(([pw, pn]) => {
        mb.addBoxWN(HW(pw - 0.14), HW(pw + 0.14), HN(pn - 0.14), HN(pn + 0.14), 0.15, 3.45, "#8f6f4e", 1, 0.48, "RM-LIVING", 4, MAT.LUMBER_SPF, 0.28);
      });
      mb.addBoxWN(HW(181.82), HW(182.22), HN(547.25), HN(559.15), 3.34, 3.50, "#c2a385", 1, 0.5, "RM-LIVING", 4, MAT.LUMBER_SPF, 0.25);
      mb.addBoxWN(HW(181.82), HW(187.85), HN(547.22), HN(547.62), 3.34, 3.50, "#c2a385", 1, 0.5, "RM-LIVING", 4, MAT.LUMBER_SPF, 0.25);
      for (let fn = 547.75; fn <= 558.75; fn += 0.55) mb.addLine([-HW(182.02), HN(fn), 0.50], [-HW(182.02), HN(fn), 3.34], [0.76,0.64,0.52,0.88]);
      for (let fw = 182.35; fw <= 187.35; fw += 0.55) mb.addLine([-HW(fw), HN(547.42), 0.50], [-HW(fw), HN(547.42), 3.34], [0.76,0.64,0.52,0.88]);
      mb.addBoxWN(HW(180.3), HW(181.8), HN(559.2), HN(562.2), 0.04, 0.28, "#9c7b5c", 1, 0.45, "RM-LIVING", 4, MAT.SHIPLAP_DECK, 0.25);
      mb.addBoxWN(HW(178.5), HW(180.5), HN(559.0), HN(562.3), -0.04, 0.04, "#cbd5e1", 1, 0.4, "RM-LIVING", 3, MAT.CONCRETE, 0.25);

      // Assembled North Two-Tier Courtyard Deck (w/ North & East Return Guardrail + 4×4 Posts)
      mb.addBoxWN(HW(dkW(203.0)), HW(dkW(218.5)), HN(564.2), HN(571.8), 0.18, 0.52, "#526071", 1, 0.45, "RM-KITCHEN", 4, MAT.SHIPLAP_DECK, 0.25);
      [[203.18, 564.55], [203.18, 571.65], [210.8, 571.65], [218.35, 571.65]].forEach(([pw, pn]) => {
        mb.addBoxWN(HW(dkW(pw - 0.14)), HW(dkW(pw + 0.14)), HN(pn - 0.14), HN(pn + 0.14), 0.18, 3.48, "#475569", 1, 0.5, "RM-KITCHEN", 5, MAT.LUMBER_SPF, 0.28);
      });
      mb.addBoxWN(HW(dkW(203.0)), HW(dkW(218.5)), HN(571.48), HN(571.85), 3.35, 3.52, "#64748b", 1, 0.6, "RM-KITCHEN", 5, MAT.LUMBER_SPF, 0.25);
      mb.addBoxWN(HW(dkW(203.0)), HW(dkW(203.38)), HN(564.35), HN(571.85), 3.35, 3.52, "#64748b", 1, 0.6, "RM-KITCHEN", 5, MAT.LUMBER_SPF, 0.25);
      for (let bw = 203.6; bw <= 218.2; bw += 0.65) mb.addLine([-HW(dkW(bw)), HN(571.65), 0.52], [-HW(dkW(bw)), HN(571.65), 3.35], [0.08, 0.10, 0.14, 0.92]);
      for (let bn = 564.8; bn <= 571.3; bn += 0.65) mb.addLine([-HW(dkW(203.18)), HN(bn), 0.52], [-HW(dkW(203.18)), HN(bn), 3.35], [0.08, 0.10, 0.14, 0.92]);
      mb.addBoxWN(HW(dkW(218.5)), HW(dkW(233.8)), HN(564.2), HN(573.2), 0.05, 0.30, "#d4b483", 1, 0.45, "RM-KITCHEN", 4, MAT.SHIPLAP_DECK, 0.25);
    }

    // Exterior IRC 2×4 Walls (Exact ASM.WALL_EXT_2X4 = 4.9375" = 0.4115', 8" Lap UV = STD.UV_LAP)
    // When explodeTarget === "HOUSE", perimeter framing stays in-place while 7/16" OSB & 8" Lap Siding explode outward!
    let hWallIdx = 0;
    const emitHouseExtWall = (wA, nA, wB, nB, z0, z1, thk, hex, openings, matId, uvS, outW, outN, wRoomId = "RM-GARAGE", wDesc = "") => {
      if (mb.catalogOnly && openings && openings.length) {
        openings.forEach(o => mb.registerOpening({
          kind: o.doorHex ? "DOOR" : (o.glass ? "WINDOW" : (o.sill ? "PASS" : "CASED")),
          roomId: wRoomId, wallDesc: wDesc || "House Exterior Wall", exterior: true
        }, wA, nA, wB, nB, o.s0, o.s1, o.zBot !== undefined ? o.zBot : z0, o.zTop !== undefined ? o.zTop : z1, thk));
      }
      if (isHouseDetail) {
        hWallIdx++;
        const xA = -wA, yA = nA, xB = -wB, yB = nB, L = Math.hypot(xB - xA, yB - yA);
        const ux = (xB - xA) / L, uy = (yB - yA) / L;
        const degW = Math.atan2(uy, ux) * 180 / Math.PI;
        const wTag = `W${hWallIdx}`;
        const wLbl = wDesc ? `${wDesc} (${wTag})` : `House Wall ${wTag}`;
        // 1. Individual Clickable 3D 2×4 Studs @ 16.0" O.C. + Plates
        let stSeq = 0;
        for (let s = 0; s <= L + 0.05; s += STD.STUD_OC) {
          const sc = Math.min(L, s), cxS = xA + ux * sc, cyS = yA + uy * sc;
          const op = openings.find(o => sc > o.s0 + 0.08 && sc < o.s1 - 0.08);
          if (!op) {
            stSeq++;
            mb.addRotBoxPartWN({
              partId:`${wRoomId}::${wTag}-STUD-${stSeq}`, parentId:wRoomId, cat:"STUD",
              name:`${wLbl} 2×4 Stud #${stSeq} (@ 16.0" O.C.)`,
              code: wRoomId === "RM-GARAGE" ? "[PHOTO-VERIFIED 2026-12-12] IRC R602.3 · 2×4 S4S Stud + Orange Fireblock Air-Sealing" : "IRC R602.3 · 2×4 S4S Dimensional Stud",
              dims:`1.50" × 3.50" × ${fmtArchFtIn(z1-z0-STD.LUM_2X4_T*3,false)}`,
              mat: wRoomId === "RM-GARAGE" ? "No. 2 Kiln-Dried SPF w/ 2×8 PT Mudsill & Fireblock Foam" : "No. 2 Kiln-Dried SPF",
              fasteners:"2 × 16d End-Nails (Sole Plate) + 2 × 16d End-Nails (Top Plate)"
            }, -cxS, cyS, STD.LUM_2X4_T, STD.LUM_2X4_W, z0 + STD.LUM_2X4_T, z1 - STD.LUM_2X4_T*2, degW, "#e5b567", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);
          }
        }
        // 1b. Active Dec 2026 R-15 Rockwool Comfortbatt Cavity Insulation in Garage Outer Stud Bays ([PHOTO-VERIFIED 2026-12-12])
        if (wRoomId === "RM-GARAGE") {
          const dRock = 2.0 * hExp;
          let rSeq = 0;
          for (let s0 = 0.08; s0 < L - 0.35; s0 += STD.STUD_OC) {
            const bw = Math.min(STD.STUD_OC - STD.LUM_2X4_T - 0.04, L - s0 - 0.08);
            const sMidR = s0 + bw * 0.5;
            if (bw < 0.28 || openings.some(o => sMidR > o.s0 - 0.15 && sMidR < o.s1 + 0.15)) continue;
            rSeq++;
            const cxR = -(wA + outW * dRock) + ux * sMidR, cyR = (nA + outN * dRock) + uy * sMidR;
            mb.addRotBoxPartWN({
              partId:`RM-GARAGE::${wTag}-ROCKWOOL-${rSeq}`, parentId:"RM-GARAGE", cat:"VAPOR_INSUL",
              name:`${wLbl} 3.5" Rockwool R-15 Comfortbatt #${rSeq} (+ Orange Fireblock Seal)`,
              code:"[PHOTO-VERIFIED 2026-12-12] PXL_20261212_204116527.jpg · Active Dec 2026 Garage R-15 Mineral Wool Cavity Insulation",
              dims:`${fmtArchFtIn(bw,false)} × ${fmtArchFtIn(z1-z0-STD.LUM_2X4_T*3,false)} × 3.5" Unfaced Batt`,
              mat:"Unfaced Stone/Mineral Wool Batt (R-15) w/ Orange Fireblock Perimeter Sealant",
              fasteners:"Friction-Fit Between 2×4 Studs @ 16.0\" O.C. over Air-Sealed 7/16\" OSB"
            }, -cxR, cyR, bw, IN(3.4), z0 + STD.LUM_2X4_T + 0.02, z1 - STD.LUM_2X4_T*2 - 0.02, degW, "#9ca38f", 1.0, 0.35, MAT.CARPET, 0.25, 8);
          }
        }
        // 2. Discrete Clickable 4'×8' × 7/16" APA OSB Wall Sheathing Sheets (+4.4*t outward) + Individual 8d Nails!
        const dOsb = 4.4 * hExp, dLap = 9.0 * hExp, dNail = 10.8 * hExp;
        let shSeq = 0;
        for (let s0 = 0; s0 < L - 0.1; s0 += STD.APA_SHEET_W) {
          const rawW = Math.min(STD.APA_SHEET_W, L - s0);
          const sMid = s0 + rawW * 0.5;
          if (openings.some(o => sMid > o.s0 + 0.3 && sMid < o.s1 - 0.3 && (o.zTop - o.zBot) > 5.0)) continue;
          shSeq++;
          const sw = Math.max(0.25, rawW - 0.18 * hExp);
          const cxO = -(wA + outW*dOsb) + ux * sMid, cyO = (nA + outN*dOsb) + uy * sMid;
          const osbId = `${wRoomId}::${wTag}-OSB-${shSeq}`;
          mb.addRotBoxPartWN({
            partId: osbId, parentId:wRoomId, cat:"OSB_SHEET",
            name:`${wLbl} 7/16" APA OSB Sheet #${shSeq}`,
            code:"APA Rated Wall Sheathing · 7/16\" Exposure 1 OSB",
            dims:`${fmtArchFtIn(rawW,false)} × ${fmtArchFtIn(z1-z0,false)} × 7/16" (0.438")`,
            mat:"Oriented Strand Board + Housewrap", fasteners:"36 × 8d (2-1/2\") Ring-Shank Nails @ 6\" Edge / 12\" Field"
          }, -cxO, cyO, sw, STD.OSB_WALL_7_16, z0, z1, degW, (shSeq%2===0)?"#d6a55c":"#c89448", 1.0, 0.55, MAT.OSB_FLAKE, 0.45, 9);
        }
        // 3. Individual Staggered 12'-0" × 8-1/4" (8.0" Exposure) Horizontal Lap Siding Planks (+9.0*t outward) + Individual Siding Nails!
        const plankLen = STD.LAP_PLANK_LEN; // 12'-0"
        const courseH  = STD.LAP_EXPOSURE;  // 8.0" (0.6667')
        const nLapC = Math.max(1, Math.ceil((z1 - z0 - 0.04) / courseH));
        let lapSeq = 0;
        for (let lc = 0; lc < nLapC; lc++) {
          const cz0Raw = z0 + lc * courseH;
          const cz1Raw = Math.min(z1, cz0Raw + IN(8.25));
          if (cz1Raw - cz0Raw < IN(2.0)) continue;
          const dzPlank = (lc - (nLapC - 1) * 0.5) * IN(0.85) * hExp;
          const cz0 = cz0Raw + dzPlank, cz1 = cz1Raw + dzPlank;
          const staggerS = (lc % 3) * 4.0; // 4'-0" (3-stud) butt-joint stagger per course!

          for (let p0 = -staggerS; p0 < L - 0.08; p0 += plankLen) {
            const rawA = Math.max(0.0, p0), rawB = Math.min(L, p0 + plankLen);
            if (rawB - rawA < 0.25) continue;
            // Split plank cleanly around any window or door opening intersecting [cz0Raw, cz1Raw]!
            let segs = [[rawA, rawB]];
            openings.forEach(o => {
              if (cz1Raw > o.zBot + 0.02 && cz0Raw < o.zTop - 0.02) {
                const next = [];
                segs.forEach(([sa, sb]) => {
                  if (sb <= o.s0 || sa >= o.s1) next.push([sa, sb]);
                  else {
                    if (o.s0 - sa >= 0.25) next.push([sa, o.s0]);
                    if (sb - o.s1 >= 0.25) next.push([o.s1, sb]);
                  }
                });
                segs = next;
              }
            });
            segs.forEach(([sa, sb]) => {
              const segW = sb - sa, sMid = 0.5 * (sa + sb);
              lapSeq++;
              const sw = Math.max(0.18, segW - IN(1.4) * hExp);
              const outOff = dLap + (lc % 2) * IN(0.12);
              const cxL = -(wA + outW*outOff) + ux * sMid, cyL = (nA + outN*outOff) + uy * sMid;
              const lapId = `${wRoomId}::${wTag}-LAP-C${lc+1}-${lapSeq}`;
              mb.addRotBoxPartWN({
                partId: lapId, parentId: wRoomId, cat: "WALL_PANEL",
                name: matId === MAT.LAP_WHITE
                  ? `${wLbl} — Course #${lc+1}, Pale Blue-Grey Double-4 Vinyl Siding Panel #${lapSeq}`
                  : `${wLbl} — Course #${lc+1}, Horizontal Lap Plank #${lapSeq}`,
                code: matId === MAT.LAP_WHITE
                  ? "[OWNER + PHOTO-VERIFIED 2026-12-12] IRC R703.11 · Pale Mist Blue-Grey Double-4 (2×4.0\" Exposure) Horizontal Vinyl Siding Panel"
                  : "IRC R703.3 · Individual Horizontal Lap Siding Plank (8.0\" Exposure)",
                dims: `${fmtArchFtIn(segW,false)} Length${segW < plankLen - 0.1 ? " (Cut @ Corner/Opening)" : " (Full 12'-0\" Panel)"} × 8.0" Dual-4" Face × 1/2" Profile`,
                mat: matId === MAT.SHIPLAP_DECK ? "Factory-Finished Shiplap Board Plank" : (matId === MAT.LAP_WHITE ? "0.044\" Extruded Pale Mist Blue-Grey Double-4 Vinyl Lap Siding w/ Matching Corner Posts & White Soffits/Fascia" : "Horizontal Bevel Lap Plank"),
                fasteners: `${Math.max(2, Math.round(segW / STD.STUD_OC))} × Corrosion-Resistant Siding Nails @ 16.0" O.C. Stud Lines (Nailing Hem)`
              }, -cxL, cyL, sw, STD.LAP_SIDING_PROJ, cz0, cz1, degW, hex, 1.0, 0.45, MAT.FLAT, 0.25, 10);

              if (lc % 2 === 0) {
                const fGrp = regFastGroup(wRoomId, lapId, "NAIL_8D", `${wLbl} C${lc+1} Plank #${lapSeq} Siding Nail`,
                  `0.120" × 2" Corrosion-Resistant Siding Nail @ 16.0" O.C. Nailing Hem`, "Hot-Dip Galvanized / Aluminum", `Fastens ${lapId.split('::')[1]} through 7/16" OSB into 2×4 Stud`);
                let fSeq = 0;
                for (let s = sa + 0.55; s <= sb - 0.25; s += STD.STUD_OC) {
                  fSeq++;
                  const px = -(wA + outW*dNail) + ux * s, py = (nA + outN*dNail) + uy * s;
                  emitFastener(px, py, cz1 - IN(0.75), -outW, outN, 0, ux, uy, 0, false, fGrp, fSeq, wRoomId, lapId);
                }
              }
            });
          }
        }
        // 4. Individual Insulated Low-E Vinyl Window Units & Sliding Glass Patio Doors (+10.6*t outward)
        const dWin = 10.6 * hExp;
        let winSeq = 0;
        openings.forEach(o => {
          if (!o.glass) return;
          winSeq++;
          const oW = o.s1 - o.s0, oH = o.zTop - o.zBot, sMidW = 0.5 * (o.s0 + o.s1);
          const cxW = -(wA + outW * dWin) + ux * sMidW, cyW = (nA + outN * dWin) + uy * sMidW;
          const isPatio = (o.zBot < 1.0 && oH > 6.0);
          const winId = `${wRoomId}::${wTag}-WIN-${winSeq}`;
          const wMeta = {
            partId: winId, parentId: wRoomId, cat: "WINDOW",
            name: isPatio ? `${wLbl} 6'-0" × 6'-8" Dual-Pane Low-E Vinyl Sliding Patio Door` : (wRoomId === "RM-GARAGE" ? `${wLbl} Compact Low 1-over-1 Stained-Wood Single-Hung Window #${winSeq}` : `${wLbl} Insulated Dual-Pane Low-E Vinyl Window Unit #${winSeq}`),
            code: wRoomId === "RM-GARAGE" ? "[PHOTO-VERIFIED 2026-12-12] PXL_20261212_204110148 & 204121539.jpg · Compact Low Single-Hung Window (~36\" Sill / ~73\" Head, Foam Sealed)" : "IRC R609 / NFRC 100 · Integral Nailing-Fin Extruded PVC Frame + Dual-Pane Argon IG Unit",
            dims: `${fmtArchFtIn(oW,false)} Width × ${fmtArchFtIn(oH,false)} Height × 3-1/4" Jamb Depth`,
            mat: wRoomId === "RM-GARAGE" ? "Stained Wood Interior Frame + Vinyl Exterior Sash + Low-Expansion Perimeter Foam" : "White Fusion-Welded uPVC Frame + Tempered/Annealed Low-E Glass",
            fasteners: "1-1/2\" Galvanized Roofing Nails @ 8\" O.C. Nailing Fin + Self-Adhered Flashing Tape"
          };
          const fr = IN(2.25), jD = IN(3.25);
          mb.addRotBoxPartWN(wMeta, -cxW, cyW, oW + (o.sill ? IN(2.5) : 0), jD + (o.sill ? IN(1.2) : 0), o.zBot, o.zBot + fr, degW, "#f8fafc", 1.0, 0.4, MAT.FLAT, 0.25, 10);
          mb.addRotBoxPartWN(wMeta, -cxW, cyW, oW, jD, o.zTop - fr, o.zTop, degW, "#f8fafc", 1.0, 0.4, MAT.FLAT, 0.25, 10);
          [-0.5*(oW - fr), 0.5*(oW - fr)].forEach(lu => {
            mb.addRotBoxPartWN(wMeta, -(cxW + ux*lu), cyW + uy*lu, fr, jD, o.zBot + fr, o.zTop - fr, degW, "#f8fafc", 1.0, 0.4, MAT.FLAT, 0.25, 10);
          });
          if (isPatio) {
            mb.addRotBoxPartWN(wMeta, -cxW, cyW, fr, jD * 0.85, o.zBot + fr, o.zTop - fr, degW, "#f8fafc", 1.0, 0.4, MAT.FLAT, 0.25, 10);
          } else {
            const zMeet = 0.5 * (o.zBot + o.zTop);
            mb.addRotBoxPartWN(wMeta, -cxW, cyW, oW - fr*2, jD * 0.85, zMeet - IN(0.75), zMeet + IN(0.75), degW, "#f8fafc", 1.0, 0.4, MAT.FLAT, 0.25, 10);
          }
          mb.addRotBoxPartWN(wMeta, -cxW, cyW, oW - fr*1.8, IN(0.75), o.zBot + fr, o.zTop - fr, degW, "#bae6fd", 0.38, 0.85, MAT.FLAT, 0.25, 11);
        });
      } else {
        mb.addArchWall(wA, nA, wB, nB, z0, z1, thk, hex, hWallAl, openings, matId, uvS);
      }
    };

    emitHouseExtWall(HW(188.0), HN(545.0), HW(188.0), HN(590.0), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 3.2, s1: 12.6, zBot: 2.4, zTop: 7.1, glass: true, sill: true },
      { s0: 14.1, s1: 17.0, zBot: zF, zTop: 7.35 },
      { s0: 23.2, s1: 28.8, zBot: 2.9, zTop: 7.0, glass: true, sill: true },
      { s0: 34.5, s1: 38.8, zBot: 2.9, zTop: 7.0, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, -1, 0, "RM-LIVING", "East Front Main Wall");
    emitHouseExtWall(HW(188.0), HN(590.0), HW(183.5), HN(590.0), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 1.4, s1: 3.1, zBot: 4.2, zTop: 6.4, glass: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, -1, "RM-PRIMARY", "Primary Suite South Jog Wall");
    emitHouseExtWall(HW(183.5), HN(590.0), HW(183.5), HN(610.0), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 3.8, s1: 8.0, zBot: 2.9, zTop: 7.0, glass: true, sill: true },
      { s0: 12.6, s1: 16.4, zBot: 2.9, zTop: 7.0, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, -1, 0, "RM-PRIMARY", "Primary Suite East Wall");
    emitHouseExtWall(HW(183.5), HN(610.0), HW(202.5), HN(610.0), zF, zW, ASM.WALL_EXT_2X4, extHex, [], MAT.LAP_WHITE, STD.UV_LAP, 0, 1, "RM-PRIMARY", "Primary Suite North Wall");
    emitHouseExtWall(HW(202.5), HN(610.0), HW(202.5), HN(588.5), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 3.0, s1: 5.8, zBot: 3.5, zTop: 6.9, glass: true, sill: true },
      { s0: 11.8, s1: 16.5, zBot: 2.9, zTop: 7.0, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 1, 0, "RM-PRIMARY", "Primary Suite West Wall");
    emitHouseExtWall(HW(202.5), HN(588.5), HW(213.5), HN(588.5), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 3.6, s1: 8.0, zBot: 2.9, zTop: 7.0, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, 1, "RM-BED4", "Bedroom 4 North Wall");
    emitHouseExtWall(HW(213.5), HN(588.5), HW(213.5), HN(564.2), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 4.5, s1: 8.8, zBot: 2.9, zTop: 7.0, glass: true, sill: true },
      { s0: 18.0, s1: 20.8, zBot: 3.6, zTop: 6.9, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 1, 0, "RM-BED4", "Bedroom 4 & Hall Bath West Wall");
    emitHouseExtWall(HW(202.5), HN(564.4), HW(212.8), HN(564.4), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 3.0, s1: 6.2, zBot: 2.9, zTop: 6.9, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, 1, "RM-DINING", "Hall Bath Courtyard Jog Wall");
    emitHouseExtWall(HW(188.0), HN(545.0), HW(212.8), HN(545.0), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 13.0, s1: 15.8, zBot: zF, zTop: 7.35, doorHex: "#ffffff" },
      { s0: 17.5, s1: 22.8, zBot: 3.0, zTop: 6.9, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, -1, "RM-LIVING", "Living & Dining South Wall");
    // Exterior White Masonry Chimney Stack rising through Attic to T.O. Flue (+19'-6")
    if (isHouseDetail) {
      const dChimN = -12.0 * hExp;
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::CHIMNEY-FTG", parentId: "RM-LIVING", cat: "FOOTING",
        name: "South Masonry Chimney 12\" Reinforced Concrete Spread Footing",
        code: "IRC R1001.2 · 12\" Thick Concrete Chimney Pad @ 6\" Wider All Sides (EL. -4'-8\")",
        dims: "6'-5\" × 3'-6\" × 12.0\" Poured Footing",
        mat: "3,500 PSI Concrete w/ #4 Rebar Mat @ 12\" O.C. E.W.", fasteners: "Dowels into Grouted CMU Chimney Cells"
      }, HW(194.5), HN(543.75 + dChimN), 6.4, 3.5, -4.67 - 4.0*hExp, -3.67 - 4.0*hExp, 0, "#94a3b8", 1.0, 0.45, MAT.CONCRETE, 0.25, 7);
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::CHIMNEY-STACK", parentId: "RM-LIVING", cat: "STEM_WALL",
        name: "South Exterior Painted Concrete Masonry Chimney Stack (3-Flue Shaft)",
        code: "IRC R1001 / NCMA · Grouted 8\" CMU Masonry Chimney Shaft",
        dims: "5'-5\" × 2'-6\" × 18'-10\" (EL. 0'-0\" to +18'-10\")",
        mat: "Painted 8\" Concrete Masonry Units + Type N Mortar", fasteners: "Galvanized Wall Straps Anchored to L1 Rim & Roof Framing"
      }, HW(194.5), HN(543.75 + dChimN), 5.4, 2.5, 0.0, 18.8, 0, "#f8fafc", 1.0, 0.55, MAT.CMU_BLOCK, STD.UV_CMU, 8);
      mb.addRotBoxPartWN({
        partId: "RM-LIVING::CHIMNEY-CROWN", parentId: "RM-LIVING", cat: "TRIM",
        name: "Precast Sloped Concrete Chimney Wash Crown w/ Drip Kerf",
        code: "IRC R1001.7 · 4\" Sloped Concrete Wash Overhanging Shaft 2\"",
        dims: "5'-9\" × 2'-10\" × 4.0\" Crown Slab",
        mat: "4,000 PSI Air-Entrained Concrete + Bond-Break Sealant @ Flues", fasteners: "Mortar Bed + Flexible Silicone Expansion Joint around Liners"
      }, HW(194.5), HN(543.75 + dChimN), 5.75, 2.85, 18.8 + 1.4*hExp, 19.13 + 1.4*hExp, 0, "#cbd5e1", 1.0, 0.45, MAT.CONCRETE, 0.25, 9);
      [["FP", 193.15, "Wood-Burning Fireplace"], ["FURN", 194.65, "Basement Furnace / Boiler"], ["WH", 196.15, "Atmospheric Water Heater"]].forEach(([fTag, fw, fUse], idx) => {
        mb.addRotBoxPartWN({
          partId: `RM-LIVING::CHIMNEY-FLUE-${fTag}`, parentId: "RM-LIVING", cat: "MEP_HVAC",
          name: `Vitrified Terra-Cotta Clay Flue Liner #${idx+1} (${fUse})`,
          code: "IRC R1003.11 / ASTM C315 · 5/8\"-Wall Modular Clay Flue Tile",
          dims: "8.5\" × 12.5\" Nominal Flue Liner Projecting above Crown",
          mat: "High-Fire Vitrified Terra-Cotta Clay + Refractory Mortar", fasteners: "Medium-Duty ASTM C199 Refractory Mortar Joints"
        }, HW(fw), HN(543.75 + dChimN), 0.9, 0.9, 18.2 + 2.8*hExp, 19.8 + 2.8*hExp, 0, "#c2410c", 1.0, 0.5, MAT.FLAT, 0.25, 10);
      });
    } else {
      mb.addBoxWN(HW(191.8), HW(197.2), HN(542.5), HN(545.0), 0.0, 18.8, "#f8fafc", 1, 0.55, "RM-LIVING", 5, MAT.CMU_BLOCK, STD.UV_CMU);
      [192.7, 194.2, 195.7].forEach(fw => mb.addBoxWN(HW(fw), HW(fw+0.9), HN(543.3), HN(544.2), 18.8, 19.5, "#c2410c", 1, 0.5));
    }

    // ========================================================================
    // SUN ROOM / SCREENED PORCH (RM-PORCH: 15'-0" × 11'-11", HW 197.5..212.5, HN 533.1..545.0)
    // Standards-Based Complete Exploded Anatomy when explodeTarget === "HOUSE":
    //   Translates dSunN = -13.5 * hExp Southward so House South Wall (-9.0*hExp) never collides!
    // ========================================================================
    if (isHouseDetail) {
      const dSunN = -13.5 * hExp;
      const sunPosts = [
        [197.5, 533.1, "SE Corner"], [197.5, 536.8, "East Bay-1"], [197.5, 540.5, "East Door-S Jamb"], [197.5, 544.3, "East Door-N Jamb"],
        [202.5, 533.1, "South Bay-1"], [207.5, 533.1, "South Bay-2"],
        [212.5, 533.1, "SW Corner"], [212.5, 536.8, "West Bay-1"], [212.5, 540.5, "West Door-S Jamb"], [212.5, 544.3, "West Door-N Jamb"]
      ];
      // 1. 10 × Galvanized Standoff Post Bases (ABA44Z) + 10 × 4×4 (3.50"×3.50") PT Structural Posts
      sunPosts.forEach(([pw, pn, pLoc], idx) => {
        const postId = `RM-PORCH::POST-${idx+1}`;
        mb.addRotBoxPartWN({
          partId: `RM-PORCH::POST-BASE-${idx+1}`, parentId: "RM-PORCH", relId: postId, cat: "CLIP",
          name: `Sun Room ${pLoc} 16-Ga ZMAX Galvanized 1" Standoff Post Base (#${idx+1})`,
          code: "IRC R317.1.4 · Simpson ABA44Z Post-Base w/ 1\" Moisture Standoff Plate",
          dims: "3-9/16\" × 3-9/16\" × 3-1/8\" Stamped G185 ZMAX Bracket",
          mat: "16-Ga G185 ZMAX Hot-Dip Galvanized Steel", fasteners: "1 × 1/2\"×4\" Wedge Slab Anchor + 8 × 10d×1-1/2\" HDG Joist-Hanger Nails"
        }, HW(pw), HN(pn + dSunN), IN(4.0), IN(4.0), 0.42 - 0.25*hExp, 0.68 - 0.25*hExp, 0, "#cbd5e1", 1.0, 0.55, MAT.GALV_STAMP, 0.35, 11);

        mb.addRotBoxPartWN({
          partId: postId, parentId: "RM-PORCH", cat: "POST",
          name: `Sun Room ${pLoc} 4×4 Pressure-Treated Structural Post (#${idx+1} of 10)`,
          code: "IRC R507.8 / AWC NDS · 4×4 S4S Dimensional Structural Column",
          dims: "3.50\" × 3.50\" × 7'-9\" (EL. +0'-5\" to +8'-2\")",
          mat: "No. 2 UC4A Pressure-Treated Southern Pine", fasteners: "ABA44Z Post Base + Simpson BCS2-2/4 Post-Cap Tie at Eave Header"
        }, HW(pw), HN(pn + dSunN), STD.POST_4X4, STD.POST_4X4, 0.42, 8.20, 0, "#9a7b56", 1.0, 0.48, MAT.LUMBER_SPF, 0.28, 9);
      });

      // 2. 2-Ply 2×6 Perimeter Eave Headers (East, South, West) + 2×6 North House Ledger Board
      const hz0 = 7.74 + 0.75 * hExp, hz1 = 8.20 + 0.75 * hExp;
      mb.addRotBoxPartWN({
        partId: "RM-PORCH::HDR-SOUTH", parentId: "RM-PORCH", cat: "BEAM",
        name: "Sun Room South Eave 2-Ply 2×6 Built-Up Structural Header",
        code: "IRC R602.7 · Double 2×6 Spaced/Nailed Rim Eave Beam",
        dims: "3.00\" × 5.50\" × 15'-0\" Span",
        mat: "No. 2 Pressure-Treated / Kiln-Dried SPF", fasteners: "16d Common Nails @ 16\" O.C. Staggered + H2.5A Truss Clips"
      }, HW(205.0), HN(533.1 + dSunN), 15.0, STD.LUM_2X6_T * 2, hz0, hz1, 0, "#c89658", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 9);
      [["EAST", 197.5], ["WEST", 212.5]].forEach(([sTag, hwHdr]) => {
        mb.addRotBoxPartWN({
          partId: `RM-PORCH::HDR-${sTag}`, parentId: "RM-PORCH", cat: "BEAM",
          name: `Sun Room ${sTag[0] + sTag.slice(1).toLowerCase()} Eave 2-Ply 2×6 Structural Header & Door Lintel`,
          code: "IRC R602.7 · Double 2×6 Perimeter Header over Screen Bays & Entry Door",
          dims: "3.00\" × 5.50\" × 11'-11\" Run",
          mat: "No. 2 Pressure-Treated / Kiln-Dried SPF", fasteners: "Simpson Post Caps + 16d HDG Nails"
        }, HW(hwHdr), HN(539.05 + dSunN), 11.9, STD.LUM_2X6_T * 2, hz0, hz1, 90, "#c89658", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 9);
      });
      mb.addRotBoxPartWN({
        partId: "RM-PORCH::LEDGER-NORTH", parentId: "RM-PORCH", cat: "BEAM",
        name: "Sun Room North 2×6 Treated House-Attachment Ledger Board + Z-Flashing",
        code: "IRC R507.9 / R703.4 · Bolted 2×6 Ledger w/ Continuous Galvanized Drip Flashing",
        dims: "1.50\" × 5.50\" × 15'-0\" Ledger",
        mat: "UC4A Pressure-Treated Pine + 26-Ga Flashing", fasteners: "1/2\" × 4-1/2\" HDG Lag Screws @ 16\" O.C. Staggered into House Rim"
      }, HW(205.0), HN(544.92 + dSunN), 15.0, STD.LUM_2X6_T, hz0, hz1, 0, "#b88448", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 9);

      // 3. 2×4 Knee-Wall Framing (PT Sole Plates, Sloped Sill Caps & 16.0" O.C. Cripple Studs) + Individual 8" Lap Planks + 8d Nails!
      const emitSunKneeWall = (tag, wA, nA, wB, nB, outW, outN) => {
        const xA = -wA, yA = nA, xB = -wB, yB = nB, rawL = Math.hypot(xB - xA, yB - yA), L = Math.round(rawL * 1000) / 1000;
        const ux = (xB - xA) / rawL, uy = (yB - yA) / rawL;
        const degK = Math.atan2(uy, ux) * 180 / Math.PI;
        const midX = 0.5 * (xA + xB), midY = 0.5 * (yA + yB);
        mb.addRotBoxPartWN({
          partId: `RM-PORCH::KW-SOLE-${tag}`, parentId: "RM-PORCH", cat: "PLATE",
          name: `Sun Room ${tag} Knee-Wall 2×4 Pressure-Treated Sole Plate`,
          code: "IRC R317.1 · Ground/Concrete-Contact Treated Bottom Sill Plate",
          dims: `1.50" × 3.50" × ${fmtArchFtIn(L,false)}`,
          mat: "UC4A ACQ Treated SPF + Sill Foam Sealer", fasteners: "1/2\" Concrete Wedge/J-Bolt Anchors @ 4'-0\" O.C."
        }, -midX, midY, L, STD.LUM_2X4_W, 0.42, 0.42 + STD.LUM_2X4_T, degK, "#8c6d46", 1.0, 0.5, MAT.LUMBER_SPF, 0.25, 8);
        mb.addRotBoxPartWN({
          partId: `RM-PORCH::KW-CAP-${tag}`, parentId: "RM-PORCH", cat: "PLATE",
          name: `Sun Room ${tag} Knee-Wall 2×4 Sloped Window-Sill Cap Plate`,
          code: "IRC R602.3 · 2×4 Continuous Screen-Sill Top Plate (EL. +2'-4\")",
          dims: `1.50" × 3.50" × ${fmtArchFtIn(L,false)}`,
          mat: "Pressure-Treated Kiln-Dried Pine", fasteners: "2 × 16d HDG End-Nails into Each Knee-Wall Cripple Stud"
        }, -midX, midY, L, STD.LUM_2X4_W + IN(0.5), 2.30 - STD.LUM_2X4_T, 2.30, degK, "#a67e4e", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 9);

        let ksIdx = 0;
        for (let s = 0.45; s <= L - 0.35; s += STD.STUD_OC) {
          ksIdx++;
          const cxS = xA + ux * s, cyS = yA + uy * s;
          mb.addRotBoxPartWN({
            partId: `RM-PORCH::KW-STUD-${tag}-${ksIdx}`, parentId: "RM-PORCH", cat: "STUD",
            name: `Sun Room ${tag} Knee-Wall 2×4 Cripple Stud #${ksIdx} (@ 16.0" O.C.)`,
            code: "IRC R602.3 · 2×4 S4S Knee-Wall Stud",
            dims: "1.50\" × 3.50\" × 19-1/2\" Height",
            mat: "Pressure-Treated SPF", fasteners: "4 × 16d HDG End-Nails (Sole & Sill Cap)"
          }, -cxS, cyS, STD.LUM_2X4_T, STD.LUM_2X4_W, 0.42 + STD.LUM_2X4_T, 2.30 - STD.LUM_2X4_T, degK, "#d9a760", 1.0, 0.45, MAT.LUMBER_SPF, 0.28, 8);
        }

        // 3 Individual Courses of 8" Treated Horizontal Knee-Wall Lap Boards + Individual 8d Siding Nails!
        const dKPlank = 3.4 * hExp, dKNail = 4.4 * hExp;
        for (let kc = 0; kc < 3; kc++) {
          const kz0Raw = 0.42 + kc * IN(7.5), kz1Raw = Math.min(2.30, kz0Raw + IN(8.0));
          const dzK = (kc - 1) * IN(0.85) * hExp;
          const kz0 = kz0Raw + dzK, kz1 = kz1Raw + dzK;
          const cxP = -(wA + outW * dKPlank) + ux * (L * 0.5), cyP = (nA + outN * dKPlank) + uy * (L * 0.5);
          const kpId = `RM-PORCH::KW-LAP-${tag}-C${kc+1}`;
          mb.addRotBoxPartWN({
            partId: kpId, parentId: "RM-PORCH", cat: "WALL_PANEL",
            name: `Sun Room ${tag} Knee-Wall — Course #${kc+1} Treated 1×8 Horizontal Lap Board`,
            code: "IRC R703.3 · Stained Cedar/Pine Horizontal Knee-Wall Siding Plank",
            dims: `${fmtArchFtIn(L,false)} Length × 7.50" Exposure × 3/4" Thick`,
            mat: "Stained Cedar-Tone Treated Wood Bevel Plank", fasteners: `${Math.max(2, Math.round(L / STD.STUD_OC))} × 8d Ring-Shank HDG Siding Nails @ 16.0" O.C.`
          }, -cxP, cyP, Math.max(0.4, L - IN(1.2)*hExp), IN(0.75), kz0, kz1, degK, "#7c6a56", 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 10);

          const fGrp = regFastGroup("RM-PORCH", kpId, "NAIL_8D", `Sun Room ${tag} C${kc+1} Knee-Wall Siding Nail`,
            "8d (2-1/2\") Hot-Dip Galvanized Ring-Shank Siding Nail @ 16.0\" O.C.", "ASTM A153 Hot-Dip Galvanized Steel", `Fastens ${kpId.split('::')[1]} into 2×4 Knee-Wall Stud`);
          let fnSeq = 0;
          for (let s = 0.45; s <= L - 0.35; s += STD.STUD_OC) {
            fnSeq++;
            const px = -(wA + outW * dKNail) + ux * s, py = (nA + outN * dKNail) + uy * s;
            emitFastener(px, py, kz1 - IN(1.0), -outW, outN, 0, ux, uy, 0, false, fGrp, fnSeq, "RM-PORCH", kpId);
          }
        }
      };
      emitSunKneeWall("EAST",  HW(197.5), HN(533.1 + dSunN), HW(197.5), HN(540.5 + dSunN), -1,  0);
      emitSunKneeWall("SOUTH", HW(197.5), HN(533.1 + dSunN), HW(212.5), HN(533.1 + dSunN),  0, -1);
      emitSunKneeWall("WEST",  HW(212.5), HN(533.1 + dSunN), HW(212.5), HN(540.5 + dSunN),  1,  0);

      // 4. 7 × Individual Removable Extruded-Aluminum Framed Charcoal Fiberglass Screen Panels (Fanned Outward 5.5*hExp!)
      const dScr = 5.5 * hExp;
      const emitPorchScreenPanel = (scrTag, descLoc, cwS, cnS, degS, panW, zB, zT) => {
        const scrId = `RM-PORCH::SCR-${scrTag}`;
        const meta = {
          partId: scrId, parentId: "RM-PORCH", cat: "SCREEN_PANEL",
          name: `Sun Room ${descLoc} Removable Aluminum-Frame Fiberglass Screen Panel (${scrTag})`,
          code: "SMA 1004 / ASTM D3656 · 1\"×1-1/2\" Extruded Aluminum Frame + 18×16 Charcoal Mesh",
          dims: `${fmtArchFtIn(panW,false)} Width × ${fmtArchFtIn(zT - zB,false)} Height × 1.00" Extruded Frame`,
          mat: "White/Anodized 6063-T5 Extruded Aluminum + .250\" Vinyl Spline + 18×16 Charcoal Fiberglass",
          fasteners: "6 × Die-Cast Aluminum Swivel Turn-Buttons (#8 Stainless Screws into 4×4 Posts)"
        };
        const radS = degS * Math.PI / 180, coS = Math.cos(radS), siS = Math.sin(radS);
        const frW = IN(1.5), frT = IN(1.0), zMid = 0.5 * (zB + zT) - 0.35;
        // Top, Bottom & Mid-Height Spreader Rails
        mb.addRotBoxPartWN(meta, cwS, cnS, panW, frT, zB, zB + frW, degS, "#e2e8f0", 1.0, 0.35, MAT.BRUSHED_STEEL, 0.3, 10);
        mb.addRotBoxPartWN(meta, cwS, cnS, panW, frT, zT - frW, zT, degS, "#e2e8f0", 1.0, 0.35, MAT.BRUSHED_STEEL, 0.3, 10);
        mb.addRotBoxPartWN(meta, cwS, cnS, panW - frW * 2, frT * 0.85, zMid, zMid + IN(1.0), degS, "#e2e8f0", 1.0, 0.35, MAT.BRUSHED_STEEL, 0.3, 10);
        // Left & Right Vertical Stiles
        [-0.5 * (panW - frW), 0.5 * (panW - frW)].forEach(lu => {
          const sx = -cwS + lu * coS, sy = cnS + lu * siS;
          mb.addRotBoxPartWN(meta, -sx, sy, frW, frT, zB + frW, zT - frW, degS, "#e2e8f0", 1.0, 0.35, MAT.BRUSHED_STEEL, 0.3, 10);
        });
        // Translucent 18×16 Fiberglass Screen Mesh (Clickable across the entire panel face!)
        mb.addRotBoxPartWN(meta, cwS, cnS, panW - frW * 1.6, IN(0.18), zB + frW, zT - frW, degS, "#94a3b8", 0.30, 0.65, MAT.FLAT, 0.25, 11);
      };
      emitPorchScreenPanel("E1", "East South-Bay",   HW(197.5 - dScr), HN(534.95 + dSunN), 90, 3.55, 2.30, 7.74);
      emitPorchScreenPanel("E2", "East Mid-Bay",     HW(197.5 - dScr), HN(538.65 + dSunN), 90, 3.55, 2.30, 7.74);
      emitPorchScreenPanel("S1", "South East-Bay",   HW(200.0), HN(533.1 + dSunN - dScr),   0, 4.82, 2.30, 7.74);
      emitPorchScreenPanel("S2", "South Center-Bay", HW(205.0), HN(533.1 + dSunN - dScr),   0, 4.82, 2.30, 7.74);
      emitPorchScreenPanel("S3", "South West-Bay",   HW(210.0), HN(533.1 + dSunN - dScr),   0, 4.82, 2.30, 7.74);
      emitPorchScreenPanel("W1", "West South-Bay",   HW(212.5 + dScr), HN(534.95 + dSunN), 90, 3.55, 2.30, 7.74);
      emitPorchScreenPanel("W2", "West Mid-Bay",     HW(212.5 + dScr), HN(538.65 + dSunN), 90, 3.55, 2.30, 7.74);

      // 5. East & West 2'-10" × 6'-8" Hinged Aluminum Screened Porch Entry Doors + 3 × 4.5" Butt Hinges & Latch!
      [
        ["SUNROOM-DOOR-EAST", "East Yard", HW(197.5 - 5.8 * hExp), HN(542.4 + dSunN), -1],
        ["SUNROOM-DOOR-WEST", "West Patio", HW(212.5 + 5.8 * hExp), HN(542.4 + dSunN), 1]
      ].forEach(([dTag, dSide, dw, dn, outV]) => {
        const doorId = `RM-PORCH::${dTag}-LEAF`;
        const dMeta = {
          partId: doorId, parentId: "RM-PORCH", cat: "DOOR",
          name: `Sun Room ${dSide} 2'-10" × 6'-8" Extruded-Aluminum Screened Entry Door`,
          code: "AAMA/WDMA/CSA 101 · Extruded Aluminum Screen Door w/ 14\" Kickplate & Pneumatic Closer",
          dims: "34.0\" × 80.0\" × 1-1/4\" Aluminum Stiles + 18×16 Charcoal Fiberglass Mesh",
          mat: "White Baked-Enamel 6063-T5 Extruded Aluminum + Tempered Kickplate",
          fasteners: "3 × 4-1/2\" Five-Knuckle Stainless Hinges + Push-Button Latch & Pneumatic Closer"
        };
        const dW = 2.83, zB = 0.42, zT = 7.09, fr = IN(2.25);
        // Kickplate (bottom 14"), top rail, push-bar mid rail, stiles & translucent screen mesh
        mb.addRotBoxPartWN(dMeta, dw, dn, dW, IN(1.25), zB, zB + IN(14.0), 90, "#f1f5f9", 1.0, 0.4, MAT.FLAT, 0.25, 10);
        mb.addRotBoxPartWN(dMeta, dw, dn, dW, IN(1.25), zT - fr, zT, 90, "#f1f5f9", 1.0, 0.4, MAT.FLAT, 0.25, 10);
        mb.addRotBoxPartWN(dMeta, dw, dn, dW - fr*2, IN(1.25), zB + 3.0, zB + 3.0 + IN(2.0), 90, "#f1f5f9", 1.0, 0.4, MAT.FLAT, 0.25, 10);
        [-0.5*(dW - fr), 0.5*(dW - fr)].forEach(lu => {
          mb.addRotBoxPartWN(dMeta, dw, dn + lu, fr, IN(1.25), zB + IN(14.0), zT - fr, 90, "#f1f5f9", 1.0, 0.4, MAT.FLAT, 0.25, 10);
        });
        mb.addRotBoxPartWN(dMeta, dw, dn, dW - fr*1.8, IN(0.20), zB + IN(14.0), zT - fr, 90, "#94a3b8", 0.30, 0.65, MAT.FLAT, 0.25, 11);

        // 3 Photorealistic 4.5"×4.5" Five-Knuckle Hinges + Push-Button Screen Latch
        const hShiftU = -dW * 0.5 - 0.50 * hExp, hShiftW = outV * 0.42 * hExp;
        [["Top", zT - IN(7.0)], ["Middle", 0.5*(zB + zT)], ["Bottom", zB + IN(11.0)]].forEach(([hPos, hz], hIdx) => {
          mb.addButtHinge3D({
            partId: `RM-PORCH::${dTag}-HINGE-${hIdx+1}`, parentId: "RM-PORCH", relId: doorId, cat: "HINGE",
            name: `Sun Room ${dSide} Door ${hPos} Five-Knuckle Stainless Hinge (#${hIdx+1} of 3)`,
            code: "ANSI/BHMA A156.1 · Corrosion-Resistant Exterior Screen Door Hinge",
            dims: "4.50\" × 4.50\" × 0.134\" Satin Stainless Steel",
            mat: "US32D 304 Brushed Stainless Steel", fasteners: "6 × #10 × 1\" Stainless Machine/Wood Screws"
          }, dw + hShiftW, dn + hShiftU, hz, 90, outV, 12);
        });
        mb.addLeverLockset3D({
          partId: `RM-PORCH::${dTag}-LATCH`, parentId: "RM-PORCH", relId: doorId, cat: "HARDWARE",
          name: `Sun Room ${dSide} Door Exterior Push-Button Handle & Interior Locking Latch`,
          code: "AAMA Screen Hardware · 1-3/4\" Hole-Center Storm/Screen Latch",
          dims: "Push-Button Handle @ 36\" A.F.F. + Jamb Strike",
          mat: "Die-Cast Zinc w/ Brushed Satin Finish", fasteners: "2 × #8-32 Through-Screws + 2 × #8 Strike Screws"
        }, dw + hShiftW * 0.6, dn + dW * 0.5 + 0.50 * hExp, zB + 3.05, 90, 12);
      });

      // 6. 4 × Exploded 4'×12' White Vented Vinyl / Beadboard Sun Room Ceiling Soffit Panels (z = 8.15 + 2.8*hExp)
      [199.4, 203.1, 206.9, 210.6].forEach((cwL, idx) => {
        mb.addRotBoxPartWN({
          partId: `RM-PORCH::CEIL-SOFFIT-${idx+1}`, parentId: "RM-PORCH", cat: "LINER_PANEL",
          name: `Sun Room Interior Beadboard / Vented Vinyl Ceiling Panel #${idx+1} (of 4)`,
          code: "IRC R703 / ASTM D4477 · Triple-4\" Vented Vinyl / Beadboard Porch Ceiling Liner",
          dims: "3'-9\" × 11'-8\" × 0.044\" Interlocking Ceiling Panel",
          mat: "Matte White Exterior-Grade PVC Beadboard Soffit", fasteners: "1-1/4\" Aluminum Trim/Furring Nails @ 24.0\" O.C. Truss Bottom Chords"
        }, HW(cwL), HN(539.05 + dSunN), 3.62 - 0.14*hExp, 11.6, 8.12 + 2.8*hExp, 8.17 + 2.8*hExp, 0, "#f8fafc", 1.0, 0.4, MAT.SHIPLAP_DECK, 0.35, 9);
      });
    } else {
      // Assembled Sun Room (4×4 Actual 3.5"×3.5" Treated Posts + 2×4 Knee Wall + Screen Bays + East/West Screen Doors)
      mb.addArchWall(HW(197.5), HN(533.1), HW(197.5), HN(545.0), 0.42, 2.3, STD.LUM_2X4_W, "#7c6a56", 1, [{ s0: 7.6, s1: 10.6, zBot: 0.42, zTop: 2.3 }], MAT.WOOD_RED, 0.3);
      mb.addArchWall(HW(197.5), HN(533.1), HW(212.5), HN(533.1), 0.42, 2.3, STD.LUM_2X4_W, "#7c6a56", 1, [], MAT.WOOD_RED, 0.3);
      mb.addArchWall(HW(212.5), HN(533.1), HW(212.5), HN(545.0), 0.42, 2.3, STD.LUM_2X4_W, "#7c6a56", 1, [{ s0: 7.6, s1: 10.6, zBot: 0.42, zTop: 2.3 }], MAT.WOOD_RED, 0.3);
      [[197.5,533.1],[197.5,536.8],[197.5,540.5],[197.5,544.3],[202.5,533.1],[207.5,533.1],[212.5,533.1],[212.5,536.8],[212.5,540.5],[212.5,544.3]].forEach(([pw,pn]) => {
        const hp = STD.POST_4X4 * 0.5;
        mb.addBoxWN(HW(pw-hp), HW(pw+hp), HN(pn-hp), HN(pn+hp), 0.42, 8.2, "#7c6a56", 1, 0.5, "RM-PORCH", 5, MAT.LUMBER_SPF, 0.28);
      });
      // East & West Hinged Screen Doors in Assembled View (HN 540.7..543.7)
      [197.5, 212.5].forEach(dw => {
        mb.addBoxWN(HW(dw - 0.06), HW(dw + 0.06), HN(540.75), HN(543.65), 0.42, 1.58, "#f1f5f9", 1.0, 0.4, "RM-PORCH", 5);
        mb.addBoxWN(HW(dw - 0.06), HW(dw + 0.06), HN(540.75), HN(543.65), 6.92, 7.12, "#f1f5f9", 1.0, 0.4, "RM-PORCH", 5);
        mb.addBoxWN(HW(dw - 0.04), HW(dw + 0.04), HN(540.90), HN(543.50), 1.58, 6.92, "#cbd5e1", 0.24, 0.3, "RM-PORCH", 4);
      });
      mb.addBoxWN(HW(197.4), HW(197.6), HN(533.3), HN(540.5), 2.3, 8.0, "#cbd5e1", 0.22, 0.3, "RM-PORCH", 4);
      mb.addBoxWN(HW(197.6), HW(212.4), HN(533.0), HN(533.2), 2.3, 8.0, "#cbd5e1", 0.22, 0.3, "RM-PORCH", 4);
      mb.addBoxWN(HW(212.4), HW(212.6), HN(533.3), HN(540.5), 2.3, 8.0, "#cbd5e1", 0.22, 0.3, "RM-PORCH", 4);
    }

    // Kitchen North Shiplap Wall + Breezeway + Cross-Gable Garage (Exact 2×4 Wall Stack-Ups)
    emitHouseExtWall(HW(212.8), HN(564.2), HW(241.8), HN(564.2), zF, zW, ASM.WALL_EXT_2X4, "#f8fafc", [
      { s0: 2.2, s1: 8.2, zBot: zF, zTop: 7.35, glass: true },
      { s0: 25.0, s1: 27.6, zBot: 3.6, zTop: 6.7, glass: true, sill: true }
    ], MAT.SHIPLAP_DECK, 0.22, 0, 1, "RM-KITCHEN", "Kitchen & Half-Bath North Courtyard Wall");
    emitHouseExtWall(HW(212.8), HN(545.0), HW(241.8), HN(545.0), zF, zW, ASM.WALL_EXT_2X4, extHex, [
      { s0: 6.2, s1: 11.2, zBot: 3.5, zTop: 6.9, glass: true, sill: true },
      { s0: 21.5, s1: 25.0, zBot: 3.2, zTop: 6.9, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, -1, "RM-KITCHEN", "Kitchen & Laundry South Wall");
    emitHouseExtWall(HW(241.8), HN(564.2), HW(241.8), HN(566.6), 1.50, zW, ASM.WALL_GAR_2X4, extHex, [], MAT.LAP_WHITE, STD.UV_LAP, -1, 0, "RM-GARAGE", "Garage NE Return Wall");
    emitHouseExtWall(HW(241.8), HN(545.0), HW(241.8), HN(543.2), 1.50, zW, ASM.WALL_GAR_2X4, extHex, [], MAT.LAP_WHITE, STD.UV_LAP, -1, 0, "RM-GARAGE", "Garage SE Return Wall");
    // Garage South Wall — TWO Separate 9'-0" × 7'-0" Insulated Grey/Blue Steel Sectional Doors + Center Pier
    emitHouseExtWall(HW(241.8), HN(543.2), HW(265.8), HN(543.2), 0.42, zW, ASM.WALL_GAR_2X4, extHex, [
      { s0: 2.2,  s1: 11.2, zBot: 0.42, zTop: 7.42, doorHex: "#cbd5e1" },
      { s0: 12.8, s1: 21.8, zBot: 0.42, zTop: 7.42, doorHex: "#cbd5e1" }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, -1, "RM-GARAGE", "Garage South Overhead-Door Wall");
    if (!isHouseDetail) {
      [[244.0, 253.0], [254.6, 263.6]].forEach(([dw0, dw1]) => {
        [2.15, 3.90, 5.65].forEach(gz => mb.addLine([-HW(dw0), HN(542.98), gz], [-HW(dw1), HN(542.98), gz], [0.42, 0.50, 0.60, 0.88]));
        mb.addLine([-HW(dw0 + 0.2), HN(543.5), 7.48], [-HW(dw0 + 0.2), HN(553.5), 7.48], [0.58, 0.64, 0.72, 0.90]);
        mb.addLine([-HW(dw1 - 0.2), HN(543.5), 7.48], [-HW(dw1 - 0.2), HN(553.5), 7.48], [0.58, 0.64, 0.72, 0.90]);
      });
      mb.addLine([-HW(248.5), HN(543.5), 7.95], [-HW(248.5), HN(553.2), 7.95], [0.35, 0.40, 0.48, 0.95]);
      mb.addLine([-HW(259.1), HN(543.5), 7.95], [-HW(259.1), HN(553.2), 7.95], [0.35, 0.40, 0.48, 0.95]);
      mb.addLine([-HW(253.8), HN(553.8), 8.80], [-HW(248.5), HN(553.8), 8.15], [0.82, 0.58, 0.32, 0.92]);
      mb.addLine([-HW(253.8), HN(553.8), 8.80], [-HW(259.1), HN(553.8), 8.15], [0.82, 0.58, 0.32, 0.92]);
      const studCol = [0.83, 0.62, 0.36, 0.85];
      const inOff = ASM.WALL_GAR_2X4 * 0.5 + 0.02;
      // Assembled View: Active Dec 2026 R-15 Rockwool Mineral Wool in Garage North & West Exterior Bays ([PHOTO-VERIFIED 2026-12-12])
      mb.addBoxWN(HW(242.2), HW(246.4), HN(566.6 - inOff - 0.04), HN(566.6 - inOff + 0.08), 1.65, zW - 0.25, "#9ca38f", 1, 0.25, "RM-GARAGE", 4, MAT.CARPET, 0.25);
      mb.addBoxWN(HW(250.2), HW(257.4), HN(566.6 - inOff - 0.04), HN(566.6 - inOff + 0.08), 1.65, zW - 0.25, "#9ca38f", 1, 0.25, "RM-GARAGE", 4, MAT.CARPET, 0.25);
      mb.addBoxWN(HW(261.2), HW(265.4), HN(566.6 - inOff - 0.04), HN(566.6 - inOff + 0.08), 1.65, zW - 0.25, "#9ca38f", 1, 0.25, "RM-GARAGE", 4, MAT.CARPET, 0.25);
      mb.addBoxWN(HW(265.8 - inOff - 0.04), HW(265.8 - inOff + 0.08), HN(543.6), HN(551.8), 1.65, zW - 0.25, "#9ca38f", 1, 0.25, "RM-GARAGE", 4, MAT.CARPET, 0.25);
      mb.addBoxWN(HW(265.8 - inOff - 0.04), HW(265.8 - inOff + 0.08), HN(555.4), HN(561.9), 1.65, zW - 0.25, "#9ca38f", 1, 0.25, "RM-GARAGE", 4, MAT.CARPET, 0.25);
      for (let sw = 242.2; sw <= 265.4; sw += STD.STUD_OC) mb.addLine([-HW(sw), HN(566.6 - inOff), 1.50 + STD.LUM_2X4_T], [-HW(sw), HN(566.6 - inOff), zW - STD.LUM_2X4_T*2], studCol);
      for (let sn = 543.6; sn <= 566.2; sn += STD.STUD_OC) mb.addLine([-HW(265.8 - inOff), HN(sn), 1.50 + STD.LUM_2X4_T], [-HW(265.8 - inOff), HN(sn), zW - STD.LUM_2X4_T*2], studCol);
      [253.2, 254.4].forEach(pw => mb.addLine([-HW(pw), HN(543.2 + inOff), 0.42 + STD.LUM_2X4_T], [-HW(pw), HN(543.2 + inOff), zW - STD.LUM_2X4_T*2], studCol));
    }
    emitHouseExtWall(HW(241.8), HN(566.6), HW(265.8), HN(566.6), 1.50, zW, ASM.WALL_GAR_2X4, extHex, [
      { s0: 4.8, s1: 8.2, zBot: 3.5, zTop: 6.6, glass: true, sill: true },
      { s0: 15.8, s1: 19.2, zBot: 3.5, zTop: 6.6, glass: true, sill: true }
    ], MAT.LAP_WHITE, STD.UV_LAP, 0, 1, "RM-GARAGE", "Garage North Wall");
    emitHouseExtWall(HW(265.8), HN(543.2), HW(265.8), HN(566.6), 1.50, zW, ASM.WALL_GAR_2X4, extHex, [
      { s0: 8.8, s1: 12.0, zBot: 3.6, zTop: 6.6, glass: true, sill: true },
      { s0: 19.0, s1: 22.1, zBot: 1.50, zTop: 7.4, doorHex: "#7f1d1d" }
    ], MAT.LAP_WHITE, STD.UV_LAP, 1, 0, "RM-GARAGE", "Garage West Gable Wall");

    // Interior 2×4 Partitions (Exact ASM.WALL_INT_2X4 = 4.50" = 0.375') & Garage 5/8" Type X Fire-Wall (ASM.WALL_FIRE_2X4 = 4.625")
    const iWall = (pid, parId, lbl, wA, nA, wB, nB, z0, z1, thk, hex, ops = [], mId = MAT.FLAT, uvS = 0.18) => {
      if (mb.catalogOnly && ops && ops.length) {
        ops.forEach(o => mb.registerOpening({
          kind: o.doorHex ? "DOOR" : (o.glass ? "WINDOW" : (o.sill ? "PASS" : "CASED")),
          roomId: parId, wallDesc: lbl, wallPartId: pid, exterior: false
        }, wA, nA, wB, nB, o.s0, o.s1, o.zBot !== undefined ? o.zBot : z0, o.zTop !== undefined ? o.zTop : z1, thk));
      }
      const L = Math.hypot(wB - wA, nB - nA);
      mb.addArchWallPart({
        partId: pid, parentId: parId, cat: "INT_WALL", name: lbl,
        code: thk === ASM.WALL_FIRE_2X4 ? "IRC R302.6 · 5/8\" Type X Fire-Rated Garage Separation Wall (4.625\")" : "IRC R602.3 · Interior 2×4 Stud Partition w/ 1/2\" Drywall / Wood Liner (4.50\")",
        dims: `${fmtArchFtIn(L, false)} Run × ${fmtArchFtIn(z1 - z0, false)} H × ${(thk * 12).toFixed(2)}" Thick`,
        mat: thk === ASM.WALL_FIRE_2X4 ? "2×4 SPF @ 16\" O.C. + 5/8\" Type X Gypsum (Garage) + 1/2\" Gypsum" : (mId === MAT.PANEL_VERT ? "2×4 SPF @ 16\" O.C. + Tongue-and-Groove Knotty Pine / Paneling" : "2×4 SPF @ 16\" O.C. + Dual 1/2\" Painted Gypsum"),
        fasteners: "16d Framing Nails + #6 × 1-1/4\" Bugle-Head Drywall Screws @ 12\" O.C."
      }, wA, nA, wB, nB, z0, z1, thk, hex, hWallAl, ops, mId, uvS, 7);
    };
    const fBox = (pid, parId, cat, lbl, codeStr, matStr, w1, w2, n1, n2, z1, z2, hex, mId = MAT.FLAT, uvS = 0.25, al = 1.0, relId = null) => {
      mb.addRotBoxPartWN({
        partId: pid, parentId: parId, relId, cat, name: lbl, code: codeStr,
        dims: `${fmtArchFtIn(Math.abs(w2-w1),false)} × ${fmtArchFtIn(Math.abs(n2-n1),false)} × ${fmtArchFtIn(Math.abs(z2-z1),false)}`,
        mat: matStr, fasteners: "[PHOTO-VERIFIED] Built-In Millwork / Appliance / Furnishing"
      }, 0.5*(w1+w2), 0.5*(n1+n2), Math.abs(w2-w1), Math.abs(n2-n1), z1, z2, 0, hex, al, 0.50, mId, uvS, 7);
    };

    iWall("RM-LIVING::IWALL-STAIR-EAST", "RM-LIVING", "Living / Basement Stairwell East Pass-Through Wall", HW(200.5), HN(545.3), HW(200.5), HN(556.3), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 2.0, s1: 9.5, zBot: 3.8, zTop: 7.6, sill: true }]);
    iWall("RM-DINING::IWALL-STAIR-WEST", "RM-DINING", "Dining / Basement Stairwell West Half-Height Guard Wall", HW(204.0), HN(548.6), HW(204.0), HN(556.3), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 0.4, s1: 6.8, zBot: 3.8, zTop: 7.6, sill: true }]);
    iWall("RM-DINING::IWALL-STAIR-NORTH", "RM-DINING", "Basement Stairwell North Display Niche Partition", HW(200.5), HN(556.3), HW(204.0), HN(556.3), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 0.5, s1: 3.0, zBot: 3.8, zTop: 7.4 }]);
    [4.4, 5.4, 6.4].forEach((nz, idx) => fBox(`RM-DINING::NICHE-SHELF-${idx+1}`, "RM-DINING", "CABINET", `Stairwell Display Niche Built-In Shelf #${idx+1}`, "Built-In Painted Trim Shelf", "Painted Pine Millwork", HW(200.8), HW(203.7), HN(556.1), HN(556.5), nz, nz+0.12, "#ffffff", MAT.FLAT, 0.25, hWallAl, "RM-DINING::IWALL-STAIR-NORTH"));

    iWall("RM-LIVING::IWALL-FOYER-NORTH", "RM-LIVING", "Front Entry Foyer & Coat Closet South Wall", HW(188.3), HN(562.3), HW(198.7), HN(562.3), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 0.5, s1: 2.9, zBot: zF, zTop: 7.2, doorHex: "#ffffff" }]);
    iWall("RM-OFFICE1::IWALL-CLOSET-DIV", "RM-OFFICE1", "Entry Coat Closet / Office Alcove Divider Wall", HW(191.7), HN(562.3), HW(191.7), HN(565.2), zF, zW, ASM.WALL_INT_2X4, intHex);
    iWall("RM-OFFICE1::IWALL-SOUTH", "RM-OFFICE1", "1st-Floor Office South Partition Wall", HW(188.3), HN(565.2), HW(198.7), HN(565.2), zF, zW, ASM.WALL_INT_2X4, officeWoodHex, [{ s0: 3.7, s1: 9.9, zBot: zF, zTop: 7.35 }], MAT.PANEL_VERT, STD.UV_T1_11);
    iWall("RM-LIVING::DOOR-FOYER-SWING", "RM-LIVING", "Entry Coat Closet Open Swing Door Leaf", HW(188.3), HN(562.0), HW(190.9), HN(561.0), zF, 7.25, IN(1.375), "#ffffff");

    iWall("RM-LIVING::IWALL-HALL-EAST", "RM-LIVING", "Center Hallway East Partition (Office, Bed 2 & Linen Doors)", HW(198.7), HN(562.3), HW(198.7), HN(590.0), zF, zW, ASM.WALL_INT_2X4, officeWoodHex, [
      { s0: 3.3, s1: 6.0, zBot: zF, zTop: 7.35 },
      { s0: 15.2, s1: 18.0, zBot: zF, zTop: 7.35, doorHex: "#f8fafc" },
      { s0: 25.0, s1: 27.3, zBot: zF, zTop: 7.2, doorHex: "#f8fafc" }
    ], MAT.PANEL_VERT, STD.UV_T1_11);
    iWall("RM-BED2::IWALL-SOUTH-PINE", "RM-BED2", "Bedroom 2 / East Office Knotty-Pine Divider Wall", HW(188.3), HN(575.7), HW(198.7), HN(575.7), zF, zW, ASM.WALL_INT_2X4, "#c28848", [], MAT.PANEL_VERT, STD.UV_T1_11);
    fBox("RM-BED2::PINE-LINER-EAST", "RM-BED2", "WALL_PANEL", "Bedroom 2 East Wall Golden Knotty-Pine T&G Liner", "[PHOTO-VERIFIED 2026-12-05] Photos [104..108]", "3/4\" Golden Knotty-Pine Tongue-and-Groove", HW(188.24), HW(188.38), HN(575.8), HN(587.0), zF, zW, "#c28848", MAT.PANEL_VERT, 0.35, hWallAl);
    fBox("RM-BED2::PINE-LINER-WEST", "RM-BED2", "WALL_PANEL", "Bedroom 2 West Wall Golden Knotty-Pine T&G Liner", "[PHOTO-VERIFIED 2026-12-05] Photos [104..108]", "3/4\" Golden Knotty-Pine Tongue-and-Groove", HW(198.42), HW(198.55), HN(578.6), HN(587.0), zF, zW, "#c28848", MAT.PANEL_VERT, 0.35, hWallAl);
    iWall("RM-BED2::IWALL-CLOSET-NORTH", "RM-BED2", "Bedroom 2 North Closet Wall w/ Sliding Birch Doors", HW(188.3), HN(587.1), HW(198.7), HN(587.1), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 1.2, s1: 5.2, zBot: zF, zTop: 7.2, doorHex: "#d6a46c" }]);
    iWall("RM-BED2::IWALL-LINEN-DIV", "RM-BED2", "Bedroom 2 Closet / Primary Hall Linen Closet Divider", HW(194.8), HN(587.1), HW(194.8), HN(590.0), zF, zW, ASM.WALL_INT_2X4, intHex);

    iWall("RM-LIVING::IWALL-HALL-WEST", "RM-LIVING", "Center Hallway West Partition (Full Bath & Bed 4 Doors)", HW(202.5), HN(564.4), HW(202.5), HN(588.5), zF, zW, ASM.WALL_INT_2X4, intHex, [
      { s0: 1.8, s1: 4.4, zBot: zF, zTop: 7.35 },
      { s0: 7.6, s1: 10.2, zBot: zF, zTop: 7.2, doorHex: "#ffffff" },
      { s0: 12.2, s1: 15.0, zBot: zF, zTop: 7.35, doorHex: "#f8fafc" }
    ]);
    iWall("RM-BED4::WAINSCOT-BATH-SOUTH", "RM-BED4", "Full Hall Bath South Beadboard Lower Wainscot Liner", HW(202.7), HN(564.6), HW(213.2), HN(564.6), zF, 3.85, IN(0.75), "#ffffff", [], MAT.PANEL_VERT, 0.45);
    iWall("RM-BED4::WALL-BATH-SOUTH-UPPER", "RM-BED4", "Full Hall Bath South Slate-Blue Upper Wall Liner", HW(202.7), HN(564.6), HW(213.2), HN(564.6), 3.85, zW, IN(0.50), "#475569", [{ s0: 2.8, s1: 6.0, zBot: 3.85, zTop: 6.9 }]);
    iWall("RM-BED4::IWALL-BATH-NORTH", "RM-BED4", "Full Hall Bath / Bedroom 4 Closet Divider Partition", HW(202.5), HN(571.6), HW(213.2), HN(571.6), zF, zW, ASM.WALL_INT_2X4, "#475569");
    iWall("RM-BED4::IWALL-CLOSET-SOUTH", "RM-BED4", "Bedroom 4 South Knotty-Pine Closet Wall & Sliding Doors", HW(202.5), HN(575.3), HW(213.2), HN(575.3), zF, zW, ASM.WALL_INT_2X4, "#9a5b32", [{ s0: 4.2, s1: 8.8, zBot: zF, zTop: 7.1, doorHex: "#a16236" }], MAT.PANEL_VERT, 0.35);
    iWall("RM-BED4::IWALL-CLOSET-DIV", "RM-BED4", "Bedroom 4 Closet / Hall Linen Closet Divider", HW(206.2), HN(571.6), HW(206.2), HN(575.3), zF, zW, ASM.WALL_INT_2X4, "#9a5b32", [], MAT.PANEL_VERT, 0.35);
    fBox("RM-BED4::PINE-LINER-WEST", "RM-BED4", "WALL_PANEL", "Bedroom 4 West Wall Amber Knotty-Pine T&G Liner", "[PHOTO-VERIFIED 2026-12-05] Photos [94..102]", "3/4\" Amber Knotty-Pine Tongue-and-Groove", HW(213.10), HW(213.26), HN(575.4), HN(588.3), zF, zW, "#9a5b32", MAT.PANEL_VERT, 0.35, hWallAl);
    fBox("RM-BED4::PINE-LINER-NORTH", "RM-BED4", "WALL_PANEL", "Bedroom 4 North Wall Amber Knotty-Pine T&G Liner", "[PHOTO-VERIFIED 2026-12-05] Photos [94..102]", "3/4\" Amber Knotty-Pine Tongue-and-Groove", HW(202.68), HW(213.20), HN(588.15), HN(588.32), zF, zW, "#9a5b32", MAT.PANEL_VERT, 0.35, hWallAl);
    fBox("RM-BED4::PINE-LINER-EAST", "RM-BED4", "WALL_PANEL", "Bedroom 4 East Wall Amber Knotty-Pine T&G Liner", "[PHOTO-VERIFIED 2026-12-05] Photos [94..102]", "3/4\" Amber Knotty-Pine Tongue-and-Groove", HW(202.68), HW(202.82), HN(579.6), HN(588.2), zF, zW, "#9a5b32", MAT.PANEL_VERT, 0.35, hWallAl);

    iWall("RM-PRIMARY::IWALL-ENTRY-SOUTH", "RM-PRIMARY", "Primary Suite South Entry Wall & Door", HW(188.0), HN(590.0), HW(202.5), HN(590.0), zF, zW, ASM.WALL_INT_2X4, "#8c9c82", [{ s0: 11.0, s1: 14.0, zBot: zF, zTop: 7.35, doorHex: "#f8fafc" }]);
    iWall("RM-PRIMARY::IWALL-STUDY-HEADBOARD", "RM-PRIMARY", "Primary Suite Headboard / Study-Nook Divider Partition", HW(183.8), HN(594.8), HW(191.2), HN(594.8), zF, zW, ASM.WALL_INT_2X4, "#66755e");
    iWall("RM-PRIMARY::IWALL-DUAL-CLOSETS", "RM-PRIMARY", "Primary Suite North Dual Wardrobe Wall & Bifold Doors", HW(183.8), HN(603.4), HW(193.5), HN(603.4), zF, zW, ASM.WALL_INT_2X4, "#8c9c82", [
      { s0: 0.9, s1: 4.3, zBot: zF, zTop: 7.1, doorHex: "#c89658" },
      { s0: 5.3, s1: 8.7, zBot: zF, zTop: 7.1, doorHex: "#c89658" }
    ]);
    iWall("RM-PRIMARY::IWALL-CLOSET-CENTER", "RM-PRIMARY", "Primary Suite Dual-Closet Center Divider", HW(188.6), HN(603.4), HW(188.6), HN(609.7), zF, zW, ASM.WALL_INT_2X4, intHex);
    iWall("RM-PRIMARY::IWALL-BATH-SOUTH", "RM-PRIMARY", "Primary En-Suite Bath South Entry Partition & Oak Door", HW(193.5), HN(602.8), HW(202.2), HN(602.8), zF, zW, ASM.WALL_INT_2X4, "#8c9c82", [{ s0: 1.2, s1: 3.8, zBot: zF, zTop: 7.2, doorHex: "#b88044" }]);
    iWall("RM-PRIMARY::IWALL-BATH-EAST", "RM-PRIMARY", "Primary En-Suite Bath / Closets East Divider Wall", HW(193.5), HN(600.2), HW(193.5), HN(609.7), zF, zW, ASM.WALL_INT_2X4, "#8c9c82");
    iWall("RM-PRIMARY::IWALL-WH2-SOUTH", "RM-PRIMARY", "Primary Bath LP Water Heater #2 Closet Louvered Door Wall", HW(193.5), HN(606.8), HW(196.8), HN(606.8), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 0.4, s1: 2.8, zBot: zF, zTop: 7.1, doorHex: "#b87a3d" }]);
    iWall("RM-PRIMARY::IWALL-WH2-WEST", "RM-PRIMARY", "Primary Bath LP Water Heater #2 Closet West Partition", HW(196.8), HN(606.8), HW(196.8), HN(609.7), zF, zW, ASM.WALL_INT_2X4, intHex);

    iWall("RM-KITCHEN::IWALL-DINING-DIV", "RM-KITCHEN", "Kitchen / Dining Room Archway & Pass-Through Wall", HW(212.8), HN(545.3), HW(212.8), HN(564.2), zF, zW, ASM.WALL_INT_2X4, intHex, [
      { s0: 2.2, s1: 5.8, zBot: 3.8, zTop: 7.2, sill: true },
      { s0: 11.2, s1: 18.2, zBot: zF, zTop: 7.8 }
    ]);
    iWall("RM-KITCHEN::IWALL-MUDROOM-DIV", "RM-KITCHEN", "Kitchen / Mudroom & Laundry West Partition Wall", HW(230.4), HN(545.3), HW(230.4), HN(564.0), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 11.2, s1: 14.8, zBot: zF, zTop: 7.4 }]);
    iWall("RM-UTILITY::IWALL-PANTRY-HALFBATH-S", "RM-UTILITY", "Pantry & Half-Bath South Corridor Wall", HW(230.4), HN(556.2), HW(241.8), HN(556.2), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 1.8, s1: 4.3, zBot: zF, zTop: 7.2 }, { s0: 7.5, s1: 10.0, zBot: zF, zTop: 7.2 }]);
    iWall("RM-UTILITY::IWALL-PANTRY-HALFBATH-DIV", "RM-UTILITY", "Walk-In Pantry / Half-Bath Divider Partition", HW(236.2), HN(556.2), HW(236.2), HN(564.0), zF, zW, ASM.WALL_INT_2X4, intHex);
    iWall("RM-UTILITY::IWALL-LAUNDRY-NORTH", "RM-UTILITY", "Laundry Room / Mudroom Corridor Partition", HW(230.4), HN(552.2), HW(241.8), HN(552.2), zF, zW, ASM.WALL_INT_2X4, intHex, [{ s0: 4.2, s1: 7.2, zBot: zF, zTop: 7.2 }]);
    iWall("RM-GARAGE::IWALL-FIREWALL-EAST", "RM-GARAGE", "Garage / House 5/8\" Type X Fire-Separation Wall (IRC R302.6)", HW(241.8), HN(545.0), HW(241.8), HN(564.2), zF, zW, ASM.WALL_FIRE_2X4, intHex, [{ s0: 8.5, s1: 11.5, zBot: zF, zTop: 7.35, doorHex: "#334155" }]);

    fBox("RM-GARAGE::STEP-LANDING-TOP", "RM-GARAGE", "STAIR", "Garage Entry Wood Step Landing Platform", "[PHOTO-VERIFIED 2026-12-03] Garage Fire-Door Entry Landing", "Treated/Stained 2×6 Wood Decking", HW(242.0), HW(244.5), HN(553.2), HN(556.8), 0.42, 0.67, "#8b6f4e", MAT.SHIPLAP_DECK, 0.3);
    fBox("RM-GARAGE::STEP-LANDING-S", "RM-GARAGE", "STAIR", "Garage Entry Wood South Step Tread", "[PHOTO-VERIFIED 2026-12-03] Garage Step", "Stained Wood Step", HW(242.2), HW(244.3), HN(551.9), HN(553.2), 0.42, 0.55, "#8b6f4e", MAT.SHIPLAP_DECK, 0.3, 1.0, "RM-GARAGE::STEP-LANDING-TOP");
    fBox("RM-GARAGE::STEP-LANDING-N", "RM-GARAGE", "STAIR", "Garage Entry Wood North Step Tread", "[PHOTO-VERIFIED 2026-12-03] Garage Step", "Stained Wood Step", HW(242.2), HW(244.3), HN(556.8), HN(558.1), 0.42, 0.55, "#8b6f4e", MAT.SHIPLAP_DECK, 0.3, 1.0, "RM-GARAGE::STEP-LANDING-TOP");
    if (!mb.catalogOnly && mb.effPartAlpha(1.0, "RM-GARAGE::STEP-LANDING-TOP", "STAIR", null, "RM-GARAGE") > 0.1) {
      mb.addLine([-HW(242.15), HN(556.6), 3.4], [-HW(242.15), HN(558.2), 2.5], [0.08, 0.10, 0.14, 0.95]);
    }

    // Textured Built-Ins, Cabinetry, Appliances & Furniture
    if (catalogPass || state.layers.furniture) {
      fBox("RM-LIVING::FP-HEARTH-BENCH", "RM-LIVING", "CABINET", "Living Room Raised Cut-Stone Fireplace Hearth Bench", "[PHOTO-VERIFIED] South Wall Full-Width Stone Hearth", "Natural Split-Face Cut Stone Masonry", HW(188.4), HW(199.8), HN(545.3), HN(547.3), zF, 1.55, "#9c8f80", MAT.STONE, 0.45);
      fBox("RM-LIVING::FP-STONE-BREAST", "RM-LIVING", "CABINET", "Living Room Floor-to-Ceiling Stone Fireplace Chimney Breast", "[PHOTO-VERIFIED] Stone Veneer Fireplace Surround", "Natural Cut Stone Masonry", HW(191.6), HW(197.4), HN(545.3), HN(546.7), 1.55, 8.80, "#a89d91", MAT.STONE, 0.45, 1.0, "RM-LIVING::FP-HEARTH-BENCH");
      fBox("RM-LIVING::FP-FIREBOX-INSERT", "RM-LIVING", "APPLIANCE", "Living Room Tempered-Glass & Cast-Iron Fireplace Insert", "[PHOTO-VERIFIED] Wood-Burning Firebox & Glass Doors", "Black Cast Iron & Tempered Ceramic Glass", HW(192.4), HW(196.6), HN(546.5), HN(547.05), 1.55, 4.15, "#18181b", MAT.FLAT, 0.25, 1.0, "RM-LIVING::FP-STONE-BREAST");
      fBox("RM-LIVING::FP-MANTEL-SHELF", "RM-LIVING", "CABINET", "Living Room Espresso Hardwood Fireplace Mantel Shelf", "[PHOTO-VERIFIED] Mantel Beam", "Espresso-Stained Solid Hardwood", HW(191.3), HW(197.7), HN(546.5), HN(547.45), 5.05, 5.32, "#09090b", MAT.FLAT, 0.25, 1.0, "RM-LIVING::FP-STONE-BREAST");
      fBox("RM-LIVING::FURN-WALL-TV", "RM-LIVING", "FURNITURE", "Living Room Wall-Mounted Flat-Panel Television", "[PHOTO-VERIFIED] South Alcove Wall Display", "55\" LED Flat-Panel Display", HW(188.6), HW(191.2), HN(545.5), HN(546.0), 4.3, 6.2, "#09090b");
      fBox("RM-LIVING::FURN-SOFA-EAST", "RM-LIVING", "FURNITURE", "Living Room East Upholstered 3-Seat Sofa", "[PHOTO-VERIFIED] Living Room Seating", "Charcoal Woven Fabric Upholstery", HW(188.6), HW(191.4), HN(548.2), HN(557.8), zF, 2.75, "#6b7280", MAT.CARPET, 0.5);
      fBox("RM-LIVING::FURN-LOVESEAT-WEST", "RM-LIVING", "FURNITURE", "Living Room West Upholstered Loveseat", "[PHOTO-VERIFIED] Living Room Seating", "Charcoal Woven Fabric Upholstery", HW(197.0), HW(199.9), HN(548.8), HN(556.0), zF, 2.75, "#6b7280", MAT.CARPET, 0.5);
      fBox("RM-LIVING::FURN-COFFEE-TABLE", "RM-LIVING", "FURNITURE", "Living Room Honey-Oak Center Coffee Table", "[PHOTO-VERIFIED] Living Room Table", "Solid Oak Hardwood", HW(192.6), HW(195.8), HN(549.6), HN(554.8), zF, 1.75, "#b86b1b", MAT.OAK_CAB, 0.35);
      fBox("RM-LIVING::CAB-COAT-SHELF", "RM-LIVING", "CABINET", "Front Entry Coat Closet Shelf & Hanging Rod", "Built-In Closet Shelf", "Painted Pine Shelf", HW(188.5), HW(191.5), HN(563.4), HN(565.0), 5.4, 5.55, "#ffffff");

      [1.9, 3.3, 4.7, 6.1].forEach((sz, idx) => fBox(`RM-OFFICE1::CAB-BOOKSHELF-${idx+1}`, "RM-OFFICE1", "CABINET", `1st-Floor Office South Alcove Built-In Bookshelf #${idx+1}`, "[PHOTO-VERIFIED] Built-In White Alcove Shelving", "Painted Wood Bookcase Tier", HW(191.9), HW(198.4), HN(562.5), HN(565.0), sz, sz+0.16, "#ffffff"));
      fBox("RM-OFFICE1::FURN-DESK-NORTH", "RM-OFFICE1", "FURNITURE", "1st-Floor Office L-Desk North Return", "[PHOTO-VERIFIED] Office Workstation", "Oak-Veneer Executive Desk", HW(191.6), HW(198.4), HN(573.5), HN(575.4), 2.6, 2.8, "#d9a05b", MAT.OAK_CAB, 0.3);
      fBox("RM-OFFICE1::FURN-DESK-WEST", "RM-OFFICE1", "FURNITURE", "1st-Floor Office L-Desk West Wing", "[PHOTO-VERIFIED] Office Workstation", "Oak-Veneer Executive Desk", HW(196.4), HW(198.4), HN(568.8), HN(573.5), 2.6, 2.8, "#d9a05b", MAT.OAK_CAB, 0.3, 1.0, "RM-OFFICE1::FURN-DESK-NORTH");
      fBox("RM-OFFICE1::FURN-PRINTER", "RM-OFFICE1", "FURNITURE", "1st-Floor Office Laser Printer / Scanner", "[PHOTO-VERIFIED] Desktop Peripheral", "Matte Black Polymer", HW(196.7), HW(198.1), HN(569.1), HN(570.6), 2.8, 3.9, "#18181b", MAT.FLAT, 0.25, 1.0, "RM-OFFICE1::FURN-DESK-WEST");
      fBox("RM-OFFICE1::FURN-MONITOR", "RM-OFFICE1", "FURNITURE", "1st-Floor Office Dual-Screen Workstation Monitor", "[PHOTO-VERIFIED] Desktop Display", "Widescreen LCD Monitor", HW(195.8), HW(198.2), HN(574.1), HN(575.2), 3.1, 4.4, "#09090b", MAT.FLAT, 0.25, 1.0, "RM-OFFICE1::FURN-DESK-NORTH");
      fBox("RM-OFFICE1::FURN-BOOKCASE-NE", "RM-OFFICE1", "FURNITURE", "1st-Floor Office NE Tall Oak Bookcase", "[PHOTO-VERIFIED] Office Storage", "Honey-Oak Bookcase", HW(188.4), HW(189.8), HN(573.8), HN(575.4), zF, 6.6, "#eab676", MAT.OAK_CAB, 0.35);
      fBox("RM-OFFICE1::FURN-DAYBED-EAST", "RM-OFFICE1", "FURNITURE", "1st-Floor Office East Upholstered Settee / Daybed", "[PHOTO-VERIFIED] Office Seating", "Taupe Upholstered Settee", HW(188.5), HW(191.7), HN(565.4), HN(571.2), zF, 2.2, "#78716c", MAT.CARPET, 0.6);

      fBox("RM-DINING::FURN-CHINA-HUTCH", "RM-DINING", "FURNITURE", "Dining Room North Wall Stained-Oak China Hutch", "[PHOTO-VERIFIED] Dining Room China Cabinet", "Stained Oak & Glass Display Hutch", HW(202.6), HW(204.2), HN(560.4), HN(564.1), zF, 5.9, "#92400e", MAT.OAK_CAB, 0.35);
      fBox("RM-DINING::FURN-DINING-TABLE", "RM-DINING", "FURNITURE", "Dining Room Solid Hardwood Dining Table", "[PHOTO-VERIFIED] Dining Table", "Walnut-Stained Solid Hardwood", HW(205.4), HW(210.2), HN(550.2), HN(554.5), 2.95, 3.15, "#78350f", MAT.OAK_CAB, 0.3);

      fBox("RM-KITCHEN::TILE-SPLASH-SOUTH", "RM-KITCHEN", "WALL_PANEL", "Kitchen South Counter Ceramic Tile Backsplash", "[PHOTO-VERIFIED 2026-12-05] Photos [52..54]", "Glazed White Subway/Square Ceramic Tile", HW(215.6), HW(230.0), HN(545.35), HN(545.55), 3.68, 5.35, "#f8fafc", MAT.TILE, 1.2);
      fBox("RM-KITCHEN::TILE-SPLASH-WEST", "RM-KITCHEN", "WALL_PANEL", "Kitchen West Range-Wall Ceramic Tile Backsplash", "[PHOTO-VERIFIED 2026-12-05] Photos [49..51]", "Glazed White Ceramic Tile", HW(229.85), HW(230.05), HN(545.55), HN(555.8), 3.68, 5.35, "#f8fafc", MAT.TILE, 1.2);
      fBox("RM-KITCHEN::CAB-BASE-SOUTH", "RM-KITCHEN", "CABINET", "Kitchen South Run Raised-Panel Honey-Oak Base Cabinets (14'-5\")", "[PHOTO-VERIFIED 2026-12-05] Photos [52..54]", "Solid Honey-Oak Face Frames & Raised-Panel Doors", HW(215.6), HW(230.0), HN(545.4), HN(547.6), zF, 3.5, "#c2711d", MAT.OAK_CAB, 0.36);
      fBox("RM-KITCHEN::COUNTER-SOUTH", "RM-KITCHEN", "CABINET", "Kitchen South Dark Charcoal/Granite-Look Countertop", "[PHOTO-VERIFIED 2026-12-05] Photos [52..54]", "Post-Formed Dark Stone-Pattern Laminate / Granite", HW(215.6), HW(230.0), HN(545.4), HN(547.72), 3.5, 3.68, "#1e293b", MAT.STONE, 0.3, 1.0, "RM-KITCHEN::CAB-BASE-SOUTH");
      fBox("RM-KITCHEN::SINK-RIM-TRIM", "RM-KITCHEN", "CABINET", "Kitchen South Window Sink Cutout Apron Bezel", "[PHOTO-VERIFIED 2026-12-05] Photo [52]", "Stainless Rim Deck", HW(218.5), HW(221.3), HN(545.65), HN(547.4), 3.60, 3.74, "#f8fafc", MAT.FLAT, 0.25, 1.0, "RM-KITCHEN::COUNTER-SOUTH");
      fBox("RM-KITCHEN::APP-03-DISHWASHER", "RM-KITCHEN", "APPLIANCE", "Conveyed Built-In 24\" Undercounter Dishwasher (APP-03)", "[PHOTO-VERIFIED 2026-12-05] Photo [53] · Conveyed Kitchen Appliance", "24\" Built-In Undercounter Dishwasher", HW(221.5), HW(223.8), HN(545.4), HN(547.65), zF, 3.48, "#f1f5f9");
      fBox("RM-KITCHEN::CAB-BASE-WEST", "RM-KITCHEN", "CABINET", "Kitchen West Run Honey-Oak Base Cabinets (8'-2\")", "[PHOTO-VERIFIED 2026-12-05] Photos [49..51]", "Solid Honey-Oak Face Frames & Drawers", HW(227.8), HW(230.0), HN(547.6), HN(555.8), zF, 3.5, "#c2711d", MAT.OAK_CAB, 0.36);
      fBox("RM-KITCHEN::COUNTER-WEST", "RM-KITCHEN", "CABINET", "Kitchen West Run Dark Stone-Pattern Countertop", "[PHOTO-VERIFIED 2026-12-05] Photos [49..51]", "Dark Stone-Pattern Countertop", HW(227.7), HW(230.0), HN(547.6), HN(555.8), 3.5, 3.68, "#1e293b", MAT.STONE, 0.3, 1.0, "RM-KITCHEN::CAB-BASE-WEST");
      fBox("RM-KITCHEN::APP-02-RANGE", "RM-KITCHEN", "APPLIANCE", "Conveyed 30\" Slide-In Electric Range & Oven (APP-02)", "[PHOTO-VERIFIED 2026-12-05] Photo [50] · 240V 40A/50A Range", "Stainless & Black Ceramic-Glass Top Range", HW(227.6), HW(230.1), HN(550.2), HN(552.8), zF, 3.75, "#334155");
      fBox("RM-KITCHEN::APP-04-HOOD", "RM-KITCHEN", "APPLIANCE", "Over-the-Range Stainless Range Hood / Microwave Unit (APP-04)", "[PHOTO-VERIFIED 2026-12-05] Photo [50]", "Brushed Stainless OTR Exhaust Hood", HW(228.0), HW(230.1), HN(550.2), HN(552.8), 5.3, 5.85, "#cbd5e1");
      fBox("RM-KITCHEN::CAB-UPPER-SOUTH", "RM-KITCHEN", "CABINET", "Kitchen South Wall Honey-Oak Upper Wall Cabinets", "[PHOTO-VERIFIED 2026-12-05] Photo [52]", "Honey-Oak Upper Cabinetry", HW(224.2), HW(230.0), HN(545.4), HN(546.7), 5.35, 7.85, "#c2711d", MAT.OAK_CAB, 0.36);
      fBox("RM-KITCHEN::CAB-UPPER-WEST", "RM-KITCHEN", "CABINET", "Kitchen West Wall Honey-Oak Upper Wall Cabinets", "[PHOTO-VERIFIED 2026-12-05] Photo [50]", "Honey-Oak Upper Cabinetry", HW(228.7), HW(230.0), HN(546.7), HN(555.8), 5.35, 7.85, "#c2711d", MAT.OAK_CAB, 0.36);
      fBox("RM-KITCHEN::CAB-PANTRY-SE", "RM-KITCHEN", "CABINET", "Kitchen SE Tall Honey-Oak Pantry Utility Cabinet", "[PHOTO-VERIFIED 2026-12-05] Photo [54]", "Full-Height Honey-Oak Pantry Cabinet", HW(213.0), HW(215.2), HN(545.5), HN(547.8), zF, 7.45, "#c2711d", MAT.OAK_CAB, 0.36);
      fBox("RM-KITCHEN::APP-01-FRIDGE", "RM-KITCHEN", "APPLIANCE", "Conveyed 36\" Stainless French-Door Refrigerator (APP-01)", "[PHOTO-VERIFIED 2026-12-05] Photo [54] · Conveyed Appliance w/ Ice Maker", "Brushed Stainless Steel French-Door Refrigerator", HW(213.0), HW(215.6), HN(548.0), HN(551.2), zF, 6.5, "#94a3b8");
      fBox("RM-KITCHEN::CAB-ISLAND-BASE", "RM-KITCHEN", "CABINET", "Kitchen Center Work Island Honey-Oak Base Cabinetry", "[PHOTO-VERIFIED 2026-12-05] Photo [51]", "4'-7\" × 5'-0\" Honey-Oak Center Island", HW(219.2), HW(223.8), HN(550.8), HN(555.8), zF, 3.5, "#c2711d", MAT.OAK_CAB, 0.36);
      fBox("RM-KITCHEN::COUNTER-ISLAND", "RM-KITCHEN", "CABINET", "Kitchen Center Work Island Overhanging Dark Countertop", "[PHOTO-VERIFIED 2026-12-05] Photo [51]", "5'-2\" × 5'-7\" Breakfast-Bar Island Top", HW(218.9), HW(224.1), HN(550.5), HN(556.1), 3.5, 3.68, "#1e293b", MAT.STONE, 0.3, 1.0, "RM-KITCHEN::CAB-ISLAND-BASE");

      {
        const dDkN = 13.0 * hExp, dDkZ = 2.4 * hExp;
        mb.addRotBoxPartWN({
          partId: "RM-KITCHEN::DECK-N-GRILL", parentId: "RM-KITCHEN", cat: "APPLIANCE",
          name: "Back Courtyard Deck Weber-Style Performer Kettle BBQ Grill & Cart",
          code: "[PHOTO-VERIFIED] Listing-Aerial-North-Rear-and-Garage.png · Outdoor Patio Grill",
          dims: "24.0\" × 15.6\" Steel Cart + 22.5\" Crimson Porcelain-Enamel Kettle Lid",
          mat: "Powder-Coated Steel Cart + Crimson Porcelain-Enameled Bowl/Lid", fasteners: "Locking Caster Wheels on Upper Deck Planks"
        }, HW(dkW(217.2)), HN(570.65 + dDkN), 2.0, 1.3, 0.52 + dDkZ, 2.90 + dDkZ, 0, "#334155", 1.0, 0.5, MAT.FLAT, 0.25, 10);
        mb.addCylinderWN(HW(dkW(216.8)), HN(570.65 + dDkN), 0.85, 0.85, 2.40 + dDkZ, 3.15 + dDkZ, 10, "#991b1b", 1, MAT.FLAT, null, {
          partId: "RM-KITCHEN::DECK-N-GRILL-LID", parentId: "RM-KITCHEN", relId: "RM-KITCHEN::DECK-N-GRILL", cat: "APPLIANCE",
          name: "Kettle BBQ Grill 22.5\" Crimson Porcelain-Enameled Dome Lid",
          code: "[PHOTO-VERIFIED] Weber Performer Crimson Kettle Bowl & Lid", dims: "20.4\" Dia Dome", mat: "Crimson Porcelain-Enameled Steel", fasteners: "Tuck-Away Lid Bale"
        }, 11);
        mb.addRotBoxPartWN({
          partId: "RM-KITCHEN::DECK-N-BENCH", parentId: "RM-KITCHEN", cat: "FURNITURE",
          name: "Back Courtyard Deck Stained Cedar Patio Storage Bench / Coffee Table",
          code: "[PHOTO-VERIFIED] Listing-Aerial-North-Rear-and-Garage.png · Deck Furnishings",
          dims: "3'-4\" × 2'-4\" × 16.0\" Height",
          mat: "Stained Exterior Cedar", fasteners: "Freestanding on Upper Deck Planks"
        }, HW(dkW(210.15)), HN(567.65 + dDkN), 3.3, 2.3, 0.52 + dDkZ, 1.85 + dDkZ, 0, "#6b4423", 1.0, 0.5, MAT.LUMBER_SPF, 0.3, 10);
      }

      [1.6, 2.6, 3.6, 4.6, 5.6, 6.6].forEach((pz, idx) => {
        fBox(`RM-UTILITY::PANTRY-SHELF-W-${idx+1}`, "RM-UTILITY", "CABINET", `Walk-In Pantry West Built-In Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED] Walk-In Pantry Shelving", "Painted Wood Pantry Shelf", HW(234.6), HW(236.0), HN(556.5), HN(563.9), pz, pz+0.12, "#ffffff");
        fBox(`RM-UTILITY::PANTRY-SHELF-N-${idx+1}`, "RM-UTILITY", "CABINET", `Walk-In Pantry North Built-In Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED] Walk-In Pantry Shelving", "Painted Wood Pantry Shelf", HW(230.7), HW(234.6), HN(562.6), HN(563.9), pz, pz+0.12, "#ffffff");
      });
      fBox("RM-UTILITY::APP-06-WASHER", "RM-UTILITY", "APPLIANCE", "Conveyed Graphite Front-Load Clothes Washer (APP-06)", "[PHOTO-VERIFIED 2026-12-05] Photos [59, 60] · Conveyed Laundry Pair", "27\" Graphite Front-Load Washing Machine", HW(231.6), HW(234.0), HN(545.5), HN(548.1), zF, 3.85, "#334155");
      fBox("RM-UTILITY::APP-07-DRYER", "RM-UTILITY", "APPLIANCE", "Conveyed Graphite Front-Load Clothes Dryer (APP-07)", "[PHOTO-VERIFIED 2026-12-05] Photos [59, 60] · Conveyed Laundry Pair", "27\" Graphite Front-Load Dryer", HW(234.3), HW(236.7), HN(545.5), HN(548.1), zF, 3.85, "#334155");
      fBox("RM-UTILITY::CAB-LAUNDRY-BASE", "RM-UTILITY", "CABINET", "Laundry Room White Utility Sink Base Cabinet", "[PHOTO-VERIFIED 2026-12-05] Photos [60, 61]", "White Painted Utility Base Cabinet", HW(237.2), HW(241.5), HN(545.5), HN(547.6), zF, 3.50, "#f8fafc");
      fBox("RM-UTILITY::COUNTER-LAUNDRY", "RM-UTILITY", "CABINET", "Laundry Room Speckled Laminate Utility Folding Counter", "[PHOTO-VERIFIED 2026-12-05] Photos [60, 61]", "Speckled Grey Laminate Countertop", HW(237.1), HW(241.5), HN(545.45), HN(547.7), 3.50, 3.65, "#94a3b8", MAT.STONE, 0.4, 1.0, "RM-UTILITY::CAB-LAUNDRY-BASE");
      fBox("RM-UTILITY::SINK-LAUNDRY-TUB", "RM-UTILITY", "MEP_PLUMB", "Laundry Room Drop-In Grey Composite Utility Scrub Sink", "[PHOTO-VERIFIED 2026-12-05] Photo [61]", "Molded Grey Fiberglass/Composite Laundry Basin", HW(238.0), HW(240.2), HN(545.8), HN(547.3), 3.56, 3.70, "#64748b", MAT.FLAT, 0.25, 1.0, "RM-UTILITY::COUNTER-LAUNDRY");
      fBox("RM-UTILITY::CAB-MUDROOM-HALLTREE", "RM-UTILITY", "CABINET", "Mudroom White Shiplap Coat-Hook Hall Tree & Bench Cubby", "[PHOTO-VERIFIED 2026-12-05] Photo [67]", "Painted White Shiplap Built-In Bench & Cubbies", HW(239.8), HW(241.5), HN(556.6), HN(559.4), zF, 6.6, "#f8fafc", MAT.SHIPLAP_DECK, 0.4);
      mb.addCylinderWN(HW(237.2), HN(560.2), 0.45, 0.35, zF, 3.35, 8, "#ffffff", 1, MAT.FLAT, null, {
        partId: "RM-UTILITY::HALFBATH-PEDESTAL-SINK", parentId: "RM-UTILITY", cat: "MEP_PLUMB",
        name: "Half-Bath White Vitreous-China Fluted Pedestal Lavatory",
        code: "[PHOTO-VERIFIED 2026-12-05] Photos [70, 71]", dims: "21.6\" Dia × 32\" H Pedestal Basin", mat: "White Vitreous China + Chrome Faucet", fasteners: "Wall Hanger Bracket + Floor Anchor"
      }, 8);
      fBox("RM-UTILITY::CAB-HALFBATH-MED", "RM-UTILITY", "CABINET", "Half-Bath Honey-Oak Mirrored Medicine Cabinet", "[PHOTO-VERIFIED 2026-12-05] Photo [71]", "Honey-Oak Frame + Beveled Mirror Door", HW(236.3), HW(236.55), HN(559.4), HN(561.0), 4.2, 6.1, "#b45309", MAT.OAK_CAB);
      fBox("RM-UTILITY::HALFBATH-TOILET-FIX", "RM-UTILITY", "MEP_PLUMB", "Half-Bath White Two-Piece Vitreous-China Toilet", "[PHOTO-VERIFIED 2026-12-05] Photo [70]", "White Vitreous China Water Closet", HW(239.6), HW(241.4), HN(561.6), HN(563.6), zF, 2.9, "#ffffff");

      fBox("RM-GARAGE::FURN-WORKBENCH", "RM-GARAGE", "CABINET", "Attached Garage Center Heavy-Duty Wood Shop Workbench", "[PHOTO-VERIFIED 2026-12-03] Garage Interior", "4'-8\" × 5'-0\" Heavy Timber & Plywood Workbench", HW(251.5), HW(256.2), HN(553.5), HN(558.5), 0.42, 3.25, "#a16207", MAT.OAK_CAB);
      fBox("RM-GARAGE::APP-08-SPARE-DW", "RM-GARAGE", "APPLIANCE", "Boxed New LG Stainless Dishwasher Stored in Garage (APP-08)", "[PHOTO-VERIFIED 2026-12-03] Garage Photo", "Factory-Cartoned 24\" LG Stainless Dishwasher", HW(248.8), HW(251.0), HN(556.0), HN(558.2), 0.42, 3.35, "#94a3b8");

      fBox("RM-BED4::CAB-HALLBATH-VANITY", "RM-BED4", "CABINET", "Full Hall Bath White 2-Door Vanity Base Cabinet", "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg", "White Painted Vanity Base", HW(205.0), HW(208.4), HN(564.6), HN(566.4), zF, 3.4, "#ffffff");
      fBox("RM-BED4::CAB-HALLBATH-MIRROR", "RM-BED4", "CABINET", "Full Hall Bath Frameless Plate-Glass Vanity Mirror", "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg", "1/4\" Silvered Plate Mirror", HW(205.5), HW(207.9), HN(564.55), HN(564.7), 3.9, 6.2, "#bae6fd", MAT.FLAT, 0.25, 0.85, "RM-BED4::CAB-HALLBATH-VANITY");
      fBox("RM-BED4::HALLBATH-TOILET-BODY", "RM-BED4", "MEP_PLUMB", "Full Hall Bath White Toilet Tank & Bowl Envelope", "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg", "White Vitreous China", HW(209.2), HW(211.0), HN(564.6), HN(566.5), zF, 2.9, "#f8fafc");
      fBox("RM-BED4::HALLBATH-TUB-ALCOVE", "RM-BED4", "MEP_PLUMB", "Full Hall Bath 60\" White Molded Alcove Bathtub/Shower", "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg", "60\"×32\" White Acrylic/Enameled Alcove Tub", HW(210.6), HW(213.2), HN(566.8), HN(571.4), zF, 2.3, "#ffffff", MAT.TILE, 1.0);
      [1.7, 2.9, 4.1, 5.3, 6.5].forEach((bz, idx) => fBox(`RM-BED4::CAB-BATH-LINEN-${idx+1}`, "RM-BED4", "CABINET", `Full Hall Bath Built-In Linen Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED] Bath Linen Shelving", "White Painted Shelf", HW(204.2), HW(209.8), HN(570.0), HN(571.4), bz, bz+0.14, "#ffffff"));
      [2.0, 3.4, 4.8, 6.0].forEach((sz, idx) => fBox(`RM-BED4::CAB-CLOSET-SHELF-${idx+1}`, "RM-BED4", "CABINET", `Bedroom 4 Knotty-Pine Closet Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED 2026-12-05] Photos [100..102]", "Solid Pine Closet Shelf", HW(206.4), HW(213.0), HN(571.8), HN(573.4), sz, sz+0.12, "#a16236", MAT.LUMBER_SPF));
      fBox("RM-BED4::FURN-ROLLTOP-DESK", "RM-BED4", "FURNITURE", "Bedroom 4 Antique Stained-Oak Roll-Top Desk", "[PHOTO-VERIFIED 2026-12-05] Photo [98]", "Solid Quarter-Sawn Oak Roll-Top Desk", HW(210.8), HW(213.0), HN(576.0), HN(580.2), zF, 3.9, "#78350f", MAT.OAK_CAB);
      fBox("RM-BED4::FURN-TRUNK-BENCH", "RM-BED4", "FURNITURE", "Bedroom 4 Foot-of-Room Storage Chest / Trunk", "[PHOTO-VERIFIED 2026-12-05] Photo [96]", "Dark Wood Storage Trunk", HW(205.4), HW(208.4), HN(582.5), HN(586.2), zF, 1.8, "#57534e");

      fBox("RM-BED2::FURN-BED", "RM-BED2", "FURNITURE", "Bedroom 2 Full/Queen Bed & Mattress", "[PHOTO-VERIFIED 2026-12-05] Photo [105]", "Wood Bed Frame & Upholstered Bedding", HW(193.2), HW(198.2), HN(582.2), HN(586.8), zF, 2.3, "#334155", MAT.CARPET, 0.5);
      fBox("RM-BED2::FURN-DESK-EAST", "RM-BED2", "FURNITURE", "Bedroom 2 East Window Computer Desk", "[PHOTO-VERIFIED 2026-12-05] Photo [106]", "Dark Laminate Study Desk", HW(188.5), HW(190.6), HN(576.4), HN(580.4), zF, 2.55, "#1e293b");
      [2.2, 3.8, 5.4].forEach((sz, idx) => {
        fBox(`RM-BED2::CAB-WIRE-SHELF-${idx+1}`, "RM-BED2", "CABINET", `Bedroom 2 North Closet Ventilated Wire Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED 2026-12-05] Photos [109..111]", "Epoxy-Coated Steel Wire Closet Shelf", HW(188.5), HW(194.5), HN(588.2), HN(589.8), sz, sz+0.10, "#f8fafc");
        fBox(`RM-PRIMARY::CAB-HALL-LINEN-${idx+1}`, "RM-PRIMARY", "CABINET", `North Hallway Built-In Pine Linen Closet Shelf Tier #${idx+1}`, "[PHOTO-VERIFIED 2026-12-05] Photos [115..117]", "Natural Pine Linen Shelf", HW(195.0), HW(198.5), HN(587.4), HN(589.7), sz, sz+0.12, "#caa06a", MAT.LUMBER_SPF);
      });

      fBox("RM-PRIMARY::FURN-KING-BED", "RM-PRIMARY", "FURNITURE", "Primary Suite Upholstered Queen/King Bed", "[PHOTO-VERIFIED 2026-12-05] Photo [121]", "Sage/Grey Upholstered Bed & Mattress", HW(184.6), HW(190.8), HN(595.1), HN(600.2), zF, 2.45, "#7c8b7a", MAT.CARPET, 0.5);
      fBox("RM-PRIMARY::FURN-HEADBOARD", "RM-PRIMARY", "FURNITURE", "Primary Suite Tufted Wingback Upholstered Headboard", "[PHOTO-VERIFIED 2026-12-05] Photo [121]", "Tufted Linen Wingback Headboard", HW(184.5), HW(190.9), HN(594.9), HN(595.4), 2.45, 4.45, "#9ca3af", MAT.FLAT, 0.25, 1.0, "RM-PRIMARY::FURN-KING-BED");
      fBox("RM-PRIMARY::FURN-STUDY-DESK", "RM-PRIMARY", "FURNITURE", "Primary Suite South Study-Nook Oak Writing Desk", "[PHOTO-VERIFIED 2026-12-05] Photo [123]", "Honey-Oak Writing Desk", HW(184.2), HW(186.4), HN(590.4), HN(594.4), zF, 2.55, "#b45309", MAT.OAK_CAB);
      fBox("RM-PRIMARY::FURN-OAK-HUTCH", "RM-PRIMARY", "FURNITURE", "Primary Suite East Wall Tall Stained-Oak Armoire / Hutch", "[PHOTO-VERIFIED 2026-12-05] Photo [125]", "Stained Solid Oak Hutch", HW(183.8), HW(185.6), HN(600.4), HN(603.1), zF, 6.6, "#92400e", MAT.OAK_CAB);
      fBox("RM-PRIMARY::CAB-DRESSING-VANITY", "RM-PRIMARY", "CABINET", "Primary Suite Split Dressing-Area Honey-Oak Vanity Base", "[PHOTO-VERIFIED 2026-12-05] Photos [129, 130]", "Honey-Oak Vanity Cabinet", HW(193.7), HW(195.6), HN(600.2), HN(602.6), zF, 3.45, "#b45309", MAT.OAK_CAB);
      fBox("RM-PRIMARY::COUNTER-DRESSING-TOP", "RM-PRIMARY", "CABINET", "Primary Suite Dressing Vanity Cultured-Marble Top", "[PHOTO-VERIFIED 2026-12-05] Photos [129, 130]", "White Cultured-Marble Integral Lavatory Top", HW(193.65), HW(195.65), HN(600.15), HN(602.65), 3.45, 3.60, "#f8fafc", MAT.FLAT, 0.25, 1.0, "RM-PRIMARY::CAB-DRESSING-VANITY");
      fBox("RM-PRIMARY::BATH-SHOWER-STALL", "RM-PRIMARY", "MEP_PLUMB", "Primary En-Suite Bath Walk-In Glass & Acrylic Shower Enclosure", "[PHOTO-VERIFIED 2026-12-05] Photos [131, 132]", "Fiberglass Walk-In Shower Surround + Tempered Glass Door", HW(199.4), HW(202.2), HN(606.5), HN(609.7), zF, 7.0, "#cbd5e1", MAT.TILE, 0.8, 0.55);
      fBox("RM-PRIMARY::BATH-TOILET-BODY", "RM-PRIMARY", "MEP_PLUMB", "Primary En-Suite Bath White Two-Piece Toilet", "[PHOTO-VERIFIED 2026-12-05] Photo [133]", "White Vitreous China Water Closet", HW(199.8), HW(202.1), HN(603.4), HN(605.2), zF, 2.95, "#ffffff");
    }

    hudLabels.push(
      { id: "RM-LIVING",  text: "Living Room", sub: "17'2\"×12'1\" · +0'-8\"", x: -HW(194), y: HN(553.5), z: 4.4, maxDist: 175, kind: "room", lvlZone: "L1" },
      { id: "RM-OFFICE1", text: "1st-Fl Office", sub: "10'2\"×10'6\"", x: -HW(193), y: HN(571), z: 4.4, maxDist: 165, kind: "room", lvlZone: "L1" },
      { id: "RM-DINING",  text: "Dining", sub: "19'4\"×9'3\"", x: -HW(206.5), y: HN(553.5), z: 4.4, maxDist: 165, kind: "room", lvlZone: "L1" },
      { id: "RM-PORCH",   text: "Screen Porch", sub: "+0'-5\" T.O.S.", x: -HW(205), y: HN(539), z: 4.2, maxDist: 175, kind: "room", lvlZone: "L1" },
      { id: "RM-KITCHEN", text: "Kitchen", sub: "17'8\"×19'2\"", x: -HW(221.5), y: HN(554.5), z: 4.4, maxDist: 175, kind: "room", lvlZone: "L1" },
      { id: "RM-UTILITY", text: "Pantry / Laundry / ½ Bath", sub: "", x: -HW(236), y: HN(554.5), z: 4.4, maxDist: 150, kind: "room", lvlZone: "L1" },
      { id: "RM-GARAGE",  text: "2.5-Car Garage", sub: "+0'-5\" T.O.S.", x: -HW(254), y: HN(555), z: 4.4, maxDist: 185, kind: "room", lvlZone: "L1" },
      { id: "RM-PRIMARY", text: "Primary Suite", sub: "16'5\"×19'7\"", x: -HW(193), y: HN(599), z: 4.4, maxDist: 175, kind: "room", lvlZone: "L1" },
      { id: "RM-BED2",    text: "Bedroom 2", sub: "11'4\"×10'5\"", x: -HW(193), y: HN(582), z: 4.4, maxDist: 150, kind: "room", lvlZone: "L1" },
      { id: "RM-BED4",    text: "Bed 4 & Hall Bath", sub: "", x: -HW(208), y: HN(578), z: 4.4, maxDist: 160, kind: "room", lvlZone: "L1" }
    );
  }

  // --- ZONE C: L2 ATTIC & ROOF FRAMING (B.O.T. EL. +8'-10" to T.O.R. EL. +15'-10") ---
  {
    const hExp = isHouseDetail ? explodeAmt : 0.0;
    const dzCeil = 2.2 * hExp, dzIns = 3.6 * hExp;
    const cPart = (pid, parId, lbl, matStr, w1, w2, n1, n2, z0, z1, hex, mId = MAT.FLAT, uvS = 0.25) => {
      mb.addRotBoxPartWN({
        partId: pid, parentId: parId, cat: "CEIL_LINER", name: lbl,
        code: "IRC R702.3 · 1/2\" Interior Gypsum / Tongue-and-Groove Wood Ceiling Plane",
        dims: `${fmtArchFtIn(Math.abs(w2-w1),false)} × ${fmtArchFtIn(Math.abs(n2-n1),false)}`,
        mat: matStr, fasteners: "#6 × 1-1/4\" Drywall Screws / Blind Brad Nails @ Truss Bottom Chords"
      }, 0.5*(w1+w2), 0.5*(n1+n2), Math.abs(w2-w1), Math.abs(n2-n1), z0 + dzCeil, z1 + dzCeil, 0, hex, (!catalogPass && (state.explodeAmt || 0) > 0.005 && !mb.isoSet && !mb.isoPartId && !mb.hlCat) ? 0.32 : 1.0, 0.15, mId, uvS, 6);
    };
    if (catalogPass || (!state.roofXray && !mepGhost)) {
      cPart("RM-LIVING::CEIL-MAIN-SOUTH", "RM-LIVING", "Living, Dining & Full Bath Painted 1/2\" Drywall Ceiling", "1/2\" Painted Gypsum Ceiling Board", HW(188.2), HW(213.3), HN(545.2), HN(572.0), 8.81, 8.86, "#f8fafc");
      cPart("RM-LIVING::CEIL-MAIN-NORTH", "RM-LIVING", "North Bedroom Wing 1/2\" Drywall Ceiling Backing", "1/2\" Painted Gypsum Ceiling Board", HW(188.2), HW(213.3), HN(574.5), HN(590.0), 8.81, 8.86, "#f8fafc");
      cPart("RM-OFFICE1::CEIL-SCUTTLE-E", "RM-OFFICE1", "Hall Scuttle East Drywall Ceiling Strip", "1/2\" Painted Gypsum Board", HW(188.2), HW(199.6), HN(572.0), HN(574.5), 8.81, 8.86, "#f8fafc");
      cPart("RM-BED4::CEIL-SCUTTLE-W", "RM-BED4", "Hall Scuttle West Drywall Ceiling Strip", "1/2\" Painted Gypsum Board", HW(201.5), HW(213.3), HN(572.0), HN(574.5), 8.81, 8.86, "#f8fafc");
      cPart("RM-OFFICE1::CEIL-ACOUSTIC", "RM-OFFICE1", "1st-Floor Office Textured Acoustic/Plank Ceiling Liner", "Painted Plank/Tile Ceiling", HW(188.3), HW(198.6), HN(565.3), HN(575.6), 8.78, 8.81, "#d4dce4", MAT.PANEL_VERT, 0.25);
      cPart("RM-BED2::CEIL-KNOTTY-PINE", "RM-BED2", "Bedroom 2 Golden Knotty-Pine Tongue-and-Groove Wood Ceiling", "[PHOTO-VERIFIED 2026-12-05] Photos [104..108] · Knotty-Pine T&G", HW(188.3), HW(198.6), HN(575.8), HN(587.0), 8.77, 8.81, "#c28848", MAT.PANEL_VERT, 0.32);
      cPart("RM-BED4::CEIL-KNOTTY-PINE", "RM-BED4", "Bedroom 4 Amber Knotty-Pine Tongue-and-Groove Wood Ceiling", "[PHOTO-VERIFIED 2026-12-05] Photos [94..102] · Knotty-Pine T&G", HW(202.6), HW(213.2), HN(575.4), HN(588.3), 8.77, 8.81, "#9a5b32", MAT.PANEL_VERT, 0.32);
      cPart("RM-PRIMARY::CEIL-DRYWALL", "RM-PRIMARY", "Primary Suite & En-Suite Bath 1/2\" Drywall Ceiling", "1/2\" Painted Gypsum Ceiling Board", HW(183.6), HW(202.3), HN(590.0), HN(609.8), 8.81, 8.86, "#f8fafc");
      cPart("RM-KITCHEN::CEIL-DRYWALL", "RM-KITCHEN", "Kitchen, Laundry, Pantry & Half-Bath 1/2\" Drywall Ceiling", "1/2\" Painted Gypsum Ceiling Board", HW(212.7), HW(241.7), HN(545.2), HN(564.1), 8.81, 8.86, "#f8fafc");
      cPart("RM-GARAGE::CEIL-DRYWALL-S", "RM-GARAGE", "Attached Garage South Bay Painted Drywall Ceiling", "1/2\"/5/8\" Painted Gypsum Ceiling", HW(241.9), HW(265.6), HN(543.4), HN(553.5), 8.81, 8.86, "#f8fafc");
      cPart("RM-GARAGE::CEIL-DRYWALL-N", "RM-GARAGE", "Attached Garage North Bay Painted Drywall Ceiling", "1/2\"/5/8\" Painted Gypsum Ceiling", HW(241.9), HW(265.6), HN(556.2), HN(566.4), 8.81, 8.86, "#f8fafc");
      cPart("RM-GARAGE::CEIL-DRYWALL-W", "RM-GARAGE", "Attached Garage West Strip Drywall Ceiling (West of Attic Hatch)", "1/2\"/5/8\" Painted Gypsum Ceiling", HW(245.8), HW(265.6), HN(553.5), HN(556.2), 8.81, 8.86, "#f8fafc");
      if (!isHouseDetail) {
        mb.addBoxWN(HW(197.6), HW(212.4), HN(533.2), HN(545.0), 8.12, 8.20, "#f1f5f9", 1, 0, null, 1, MAT.FLAT);
      }
    }
    mb.addRotBoxPartWN({
      partId: "RM-GARAGE::ATTIC-SCUTTLE-CURB", parentId: "RM-GARAGE", cat: "CEIL_LINER",
      name: "Garage 31\"×32\" Framed Attic Access Scuttle Curb & Hatch Trim",
      code: "[PHOTO-VERIFIED 2026-12-03] IRC R807.1 · Framed Garage Attic Access Opening",
      dims: "2'-7\" × 2'-8\" × 6.0\" Framed Curb", mat: "2×6 SPF Curb Framing + Trim", fasteners: "16d Framing Nails Between Truss Chords"
    }, HW(244.5), HN(554.85), 2.6, 2.7, 8.79 + dzCeil, 9.30 + dzCeil, 0, "#d97706", mepGhost ? 0.35 : 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);

    // Attic Insulation ([OWNER-VERIFIED 2026-12-13]: 1960 Core loose-fill cellulose flush w/ 2×8 joists + 2×6 rafters @ 16" O.C.; Additions batts across empty joists)!
    if (catalogPass || !mepGhost) {
      const insAl = (!catalogPass && (state.explodeAmt || 0) > 0.005 && !mb.isoSet && !mb.isoPartId && !mb.hlCat) ? 0.38 : 1.0;
      const iBatt = (pid, parId, lbl, w1, w2, n1, n2, isCore1960 = false) => {
        mb.addRotBoxPartWN({
          partId: pid, parentId: parId, cat: "VAPOR_INSUL", name: lbl,
          code: isCore1960
            ? "[OWNER-VERIFIED 2026-12-13] 1960 Core Attic: 16\" O.C. 2×8 Joists & 2×6 Rafters w/ Flush Loose-Fill Cellulose"
            : "[OWNER-VERIFIED 2026-12-13] Newer Addition Attic: Fiberglass Batts Laid Over Empty Ceiling Joists & Misaligned Baffles",
          dims: `${fmtArchFtIn(Math.abs(w2-w1),false)} × ${fmtArchFtIn(Math.abs(n2-n1),false)} × ${isCore1960 ? "7.25\" Flush Cellulose" : "Batts Over Joists"}`,
          mat: isCore1960 ? "Loose-Fill Cellulose Insulation Flush w/ 2×8 Joists" : "Pink Fiberglass Batts Above Uninsulated Ceiling Joist Cavities",
          fasteners: isCore1960 ? "Blown Between 16\" O.C. 2×8 Ceiling Joists" : "Laid Over Empty Joist Chords"
        }, 0.5*(w1+w2), 0.5*(n1+n2), Math.abs(w2-w1), Math.abs(n2-n1), 8.88 + dzIns, 9.16 + dzIns, 0, isCore1960 ? "#c2b5a3" : "#f7c6d0", insAl, 0.20, MAT.CARPET, 0.25, 5);
      };
      iBatt("RM-LIVING::ATTIC-INSUL-SOUTH", "RM-LIVING", "1960 Core South Attic Loose-Fill Cellulose (Living/Dining/Bath)", HW(188.4), HW(213.1), HN(545.4), HN(572.0), true);
      iBatt("RM-BED2::ATTIC-INSUL-NORTH", "RM-BED2", "1960 Core North Attic Loose-Fill Cellulose (Bed 2 & Bed 4)", HW(188.4), HW(213.1), HN(574.5), HN(589.8), true);
      iBatt("RM-OFFICE1::ATTIC-INSUL-EAST", "RM-OFFICE1", "1960 Core East Office Loose-Fill Cellulose Strip", HW(188.4), HW(199.6), HN(572.0), HN(574.5), true);
      iBatt("RM-BED4::ATTIC-INSUL-WEST", "RM-BED4", "1960 Core Hall Bath / Scuttle West Loose-Fill Cellulose Strip", HW(201.5), HW(213.1), HN(572.0), HN(574.5), true);
      iBatt("RM-PRIMARY::ATTIC-INSUL-SUITE", "RM-PRIMARY", "Primary Addition Attic Fiberglass Batts (Over Empty Joists)", HW(183.8), HW(202.1), HN(590.2), HN(609.6), false);
      iBatt("RM-KITCHEN::ATTIC-INSUL-WING", "RM-KITCHEN", "1990 Kitchen/Laundry Attic Fiberglass Batts (Over Empty Joists)", HW(212.9), HW(241.5), HN(545.4), HN(563.9), false);
    }
    mb.addRotBoxPartWN({
      partId: "RM-BED4::ATTIC-SCUTTLE-CURB", parentId: "RM-BED4", cat: "CEIL_LINER",
      name: "Center Hallway 22\"×30\" Framed Attic Access Scuttle Curb & Insulation Dam",
      code: "[PHOTO-VERIFIED 2026-12-05] IRC R807.1 · Conditioned Hall Attic Scuttle",
      dims: "2'-3\" × 2'-11\" × 6.7\" Framed Curb", mat: "2×8 SPF Insulation Dam Curb + Trim", fasteners: "16d Framing Nails Between Truss Chords"
    }, HW(200.55), HN(573.25), 2.3, 2.9, 8.79 + dzCeil, 9.35 + dzCeil, 0, "#d97706", mepGhost ? 0.35 : 1.0, 0.45, MAT.LUMBER_SPF, 0.25, 8);

    // Full 3D Wood Roof Rafters / Fink Trusses @ Exact IRC 24.0" O.C. (STD.TRUSS_IRC_OC = 2.0') Across All 5 House Roof Wings
    if (isHouseDetail) {
      const dzT = 5.6 * hExp, dzOsb = 11.4 * hExp, dzSh = 21.5 * hExp;
      emitExplodedLightFrameRoof("RM-LIVING",  "MAIN",    HW(200.65), HN(567.55), 25.3, 45.1, 8.90, 15.83, false, 0, 1.2, dzT, dzOsb, dzSh, false, "#64748b");
      emitExplodedLightFrameRoof("RM-PRIMARY", "PRIMARY", HW(192.90), HN(600.05), 18.8, 19.9, 8.90, 14.83, false, 0, 1.2, dzT, dzOsb, dzSh, false, "#64748b");
      emitExplodedLightFrameRoof("RM-KITCHEN", "KITCHEN", HW(227.25), HN(554.60), 29.1, 19.2, 8.90, 14.60, true,  0, 1.0, dzT, dzOsb, dzSh, false, "#64748b");
      emitExplodedLightFrameRoof("RM-GARAGE",  "GARAGE",  HW(253.80), HN(554.90), 24.0, 23.4, 8.90, 15.40, false, 0, 1.2, dzT, dzOsb, dzSh, false, "#64748b");
      emitExplodedLightFrameRoof("RM-PORCH",   "PORCH",   HW(205.00), HN(539.05 - 13.5 * hExp), 15.0, 11.9, 8.20, 10.40, false, 0, 0.6, dzT, dzOsb, dzSh, true,  "#f8fafc");

      // Exploded Garage Twin 9'×7' Sectional Overhead Doors (4 Hinged Panels + 14-Ga Roller Hinges + Torsion Springs!) & Entry/Fire Doors!
      [["EAST-BAY", 248.5], ["WEST-BAY", 259.1]].forEach(([bTag, cwD]) => {
        for (let sec = 0; sec < 4; sec++) {
          const z0 = 0.42 + sec * 1.75 + sec * 0.18 * hExp, z1 = z0 + 1.68;
          const secId = `RM-GARAGE::OHD-${bTag}-S${sec+1}`;
          mb.addRotBoxPartWN({
            partId: secId, parentId:"RM-GARAGE", cat:"DOOR",
            name:`Garage ${bTag} 9'×7' Sectional Door Panel #${sec+1} (of 4)`,
            code:"DASMA 102 · 2\" Insulated Steel Sectional Door Leaf",
            dims:`9'-0" × 21.0" × 2.00" Tongue-and-Groove Section`,
            mat:"25-Ga Embossed Galvanized Steel + Polystyrene Core", fasteners:"4 × 14-Ga Graduated Roller/Center Hinges (#14 × 3/4\" Tek Screws)"
          }, HW(cwD), HN(543.2 - 10.5*hExp), 9.0, IN(2.0), z0, z1, 0, "#cbd5e1", 1.0, 0.6, MAT.FLAT, 0.25, 10);
          if (sec < 3) {
            [-4.2, -1.4, 1.4, 4.2].forEach((du, hI) => {
              const isEnd = Math.abs(du) > 3.5;
              mb.addOverheadRollerHinge3D({
                partId:`RM-GARAGE::OHD-${bTag}-HNG-${sec+1}-${hI+1}`, parentId:"RM-GARAGE", relId:secId, cat:"HINGE",
                name:`Garage ${bTag} ${isEnd ? '14-Ga End Roller Hinge + 2" Nylon 10-Ball Track Roller' : '14-Ga Center Panel Strap Hinge'} (Joint #${sec+1})`,
                code:`DASMA Commercial Hardware · 14-Ga Galvanized Hinge #${sec+1}`,
                dims:`3.0" × 7.25" × 14-Ga Steel${isEnd ? ' + 7/16" Stem & 2.0" Nylon Roller' : ''}`,
                mat:"G90 Galvanized Stamp-Formed Steel + Sealed Nylon Roller", fasteners:"4 × 1/4\"-20 × 3/4\" Serrated Hex-Flange Track Screws"
              }, HW(cwD + du), HN(543.2 - 9.8*hExp), z1, 0, isEnd, du > 0 ? -1 : 1, 1, 12);
            });
          }
        }
        mb.addTorsionSpringShaft3D({
          partId:`RM-GARAGE::OHD-${bTag}-SPRING`, parentId:"RM-GARAGE", cat:"HARDWARE",
          name:`Garage ${bTag} Coiled Oil-Tempered Torsion Springs, Winding Cones & Cable Drums`,
          code:"DASMA 102 · 1\" Solid Tubular Torsion Shaft + Twin 207×2\" Helical Springs",
          dims:`9'-4" Shaft × 2.0" I.D. Springs + Cast Aluminum Lift-Cable Drums`,
          mat:"ASTM A229 Oil-Tempered Wire + Cast Aluminum Drums", fasteners:"Center Bearing Bracket (2 × 3/8\"×2\" Lag Screws into Header Pad)"
        }, HW(cwD), HN(543.2 - 9.2*hExp), 8.0 + 0.6*hExp, 0, 9.3, 12);
      });
      emitWalkDoorWithHardware("RM-GARAGE", "FIRE-DOOR", HW(241.8 + 2.2*hExp), HN(555.0), 90, 3.0, 0.67, 7.35, "#334155", 1);
      emitWalkDoorWithHardware("RM-GARAGE", "GAR-WEST-DOOR", HW(265.8 + 10.6*hExp), HN(563.75), 90, 3.0, 1.50, 7.40, "#7f1d1d", 1);
      emitWalkDoorWithHardware("RM-LIVING", "ENTRY-DOOR", HW(188.0 - 10.5*hExp), HN(560.5), 90, 2.9, 0.67, 7.35, "#ffffff", -1);
      emitWalkDoorWithHardware("RM-DINING", "PORCH-ACCESS-DOOR", HW(202.4), HN(545.0 - 10.2*hExp), 0, 2.8, 0.67, 7.35, "#ffffff", -1);

      hudLabels.push(
        { id: "RM-LIVING", text: "L7: Click Any Single 39-3/8\" Shingle, Ridge Cap, Starter or 1-1/4\" Nail!", sub: "~2,370 Individual Arch. Shingles · 4 Nails Each", x: -HW(200.6), y: HN(567.5), z: 18.2 + dzSh, badgeHex: "#1d4ed8", kind: "bldg", explodeHint: true },
        { id: "RM-LIVING", text: "L6: Click 36\" Ice & Water Shield, Synthetic Felt or 10' Drip Edge!", sub: "IRC R905.1.2 6' Ice Barrier + Underlayment", x: -HW(200.6), y: HN(567.5), z: 16.0 + 0.5*(dzOsb + dzSh), badgeHex: "#334155", kind: "bldg", explodeHint: true },
        { id: "RM-LIVING", text: "L5: Click Any 4'×8' × 1/2\" APA OSB Sheet!", sub: "Staggered Running-Bond + 8d Nails", x: -HW(200.6), y: HN(567.5), z: 15.5 + dzOsb, badgeHex: "#b45309", kind: "bldg", explodeHint: true },
        { id: "RM-LIVING", text: "L4: Click Any 2×6 Truss, Gusset or H2.5A Clip!", sub: "24.0\" O.C. Trusses + Stamped Hardware", x: -HW(200.6), y: HN(567.5), z: 15.2 + dzT, badgeHex: "#92400e", kind: "bldg", explodeHint: true },
        { id: "RM-LIVING", text: "Front Porch: Click Any 5/4×6 Plank, 2×2 Baluster, Hanger, Bolt or Screw!", sub: "6'-2\"×15'-0\" Porch · Frost Piers, Joists & Steps", x: -HW(184.5 - 14.2*hExp), y: HN(554.7), z: 4.8 + 2.0*hExp, badgeHex: "#b45309", kind: "bldg", explodeHint: true },
        { id: "RM-KITCHEN", text: "Back Courtyard Deck: Click Any 5/4×6 Slate Plank, Joist, Hanger, Baluster or Screw!", sub: "2-Tier 27'-10\" Deck · 6 Piers, 35 Planks & ~840 Screws", x: -HW(218.0), y: HN(569.5 + 13.0*hExp), z: 4.8 + 2.0*hExp, badgeHex: "#475569", kind: "bldg", explodeHint: true },
        { id: "RM-KITCHEN", text: "Click Any Wire, Conduit, Switch, GFCI, Panel, Duct, Vent or Pipe!", sub: "[PHOTO-VERIFIED] + [CODE-PREDICTED] MEP", x: -HW(221.5), y: HN(555.0), z: 13.5 + 3.5*hExp, badgeHex: "#7c3aed", kind: "bldg", explodeHint: true },
        { id: "RM-GARAGE", text: "Click Any Door Panel, Roller Hinge or Spring!", sub: "Garage Twin 9'×7' Sectional Doors", x: -HW(253.8), y: HN(542.0 - 10.5*hExp), z: 4.5, badgeHex: "#0f766e", kind: "bldg", explodeHint: true },
        { id: "RM-PORCH", text: "Sun Room: Click Screen Panels, 4×4 Posts, Doors, 36\" Steel Roof or #10 Screws!", sub: "Full Exploded Sun Room + Frost Stem & Slab", x: -HW(205.0), y: HN(538.5 - 13.5*hExp), z: 10.8 + dzSh, badgeHex: "#0284c7", kind: "bldg", explodeHint: true }
      );
    } else {
      if (!showHouseSlopes || state.roofXray || mepGhost || state.cutZ < 29.0 || state.secMode > 0 || (state.navMode === "walk" && state.eye.z > 8.82)) {
        mb.addTrussArrayWN(HW(200.65), HN(567.55), 25.3, 45.1, 8.90, 15.83, false, 0, STD.TRUSS_IRC_OC, "#d99b52", false);
        mb.addTrussArrayWN(HW(192.90), HN(600.05), 18.8, 19.9, 8.90, 14.83, false, 0, STD.TRUSS_IRC_OC, "#d99b52", false);
        mb.addTrussArrayWN(HW(227.25), HN(554.60), 29.1, 19.2, 8.90, 14.60, true,  0, STD.TRUSS_IRC_OC, "#d99b52", false);
        mb.addTrussArrayWN(HW(253.80), HN(554.90), 24.0, 23.4, 8.90, 15.40, false, 0, STD.TRUSS_IRC_OC, "#d99b52", false);
        mb.addTrussArrayWN(HW(205.00), HN(539.05), 15.0, 11.9, 8.20, 10.40, false, 0, STD.TRUSS_IRC_OC, "#b47b38", true);
      }
      mb.addGableRoofWN(HW(188.0), HW(213.3), HN(545.0), HN(590.1), 8.90, 15.83, false, "#64748b", "#c8d5df", roofAlpha, 1.2, MAT.SHINGLE, MAT.LAP_WHITE, showHouseSlopes);
      mb.addGableRoofWN(HW(183.5), HW(202.3), HN(590.1), HN(610.0), 8.90, 14.83, false, "#64748b", "#c8d5df", roofAlpha, 1.2, MAT.SHINGLE, MAT.LAP_WHITE, showHouseSlopes);
      mb.addGableRoofWN(HW(212.7), HW(241.8), HN(545.0), HN(564.2), 8.90, 14.60, true,  "#64748b", "#c8d5df", roofAlpha, 1.0, MAT.SHINGLE, MAT.LAP_WHITE, showHouseSlopes);
      mb.addGableRoofWN(HW(241.8), HW(265.8), HN(543.2), HN(566.6), 8.90, 15.40, false, "#64748b", "#c8d5df", roofAlpha, 1.2, MAT.SHINGLE, MAT.LAP_WHITE, showHouseSlopes);
      mb.addGableRoofWN(HW(197.5), HW(212.5), HN(533.1), HN(545.0), 8.20, 10.40, false, "#f8fafc", "#e2e8f0", roofAlpha, 0.6, MAT.STEEL_RIB, MAT.LAP_WHITE, showHouseSlopes);
    }

    hudLabels.push(
      { id: "RM-BED4",   text: "Hall Attic Scuttle (22\"×30\")", sub: "1960 Core: 16\" O.C. 2×8 Joists & 2×6 Rafters · Cellulose", x: -HW(200.6), y: HN(573.2), z: 10.2, maxDist: 210, badgeHex: "#b45309", kind: "room", lvlZone: "ATTIC" },
      { id: "RM-LIVING", text: "1960 Core Stick-Framed Attic", sub: "T.O.P. +8'-10\" -> T.O.R. +15'-10\" · Flush Cellulose", x: -HW(200.6), y: HN(558.0), z: 14.2, maxDist: 240, kind: "room", lvlZone: "ATTIC" },
      { id: "RM-KITCHEN", text: "Addition Attic: Batts Over Empty Joists", sub: "T.O.P. +8'-10\" -> T.O.R. +14'-7\" · Baffles Open", x: -HW(227.0), y: HN(554.6), z: 13.4, maxDist: 220, kind: "room", lvlZone: "ATTIC" },
      { id: "RM-GARAGE", text: "Cross-Gable Garage Attic", sub: "Uninsulated · T.O.R. +15'-5\"", x: -HW(253.8), y: HN(555.0), z: 13.8, maxDist: 240, kind: "room", lvlZone: "ATTIC" }
    );
  }
  hudLabels.push({ id: "RM-LIVING", text: "STR-01 House", sub: "B1 -8'-0\" · L1 +0'-8\" · T.O.R. +15'-10\"", x: -HW(212), y: HN(568), z: 18, minDist: 185, kind: "bldg" });
  mb.setRigidTransform(null);
  for (let hi = houseHudStart; hi < hudLabels.length; hi++) {
    const [hx, hy] = houseXY(hudLabels[hi].x, hudLabels[hi].y);
    hudLabels[hi].x = hx;
    hudLabels[hi].y = hy;
  }
  };
  if (detailTarget !== "HOUSE") emitMainHouseSection();

  // --------------------------------------------------------------------------
  // 7. OUTBUILDINGS 1–7 — STANDARDS-DRIVEN ANATOMY & MULTI-LAYER EXPLODER!
  //    Assembled (t=0): Exact 7.625" CMU, 5.5"×5.5" Posts @ 8'-0" O.C., 4'-0" O.C.
  //    2×6 Fink Trusses, 36.0" 29-Ga Steel Seams — ZERO Fabricated Offsets!
  //    Exploded (t>0): Separates Foundation -> 6×6 Posts & 2×10 Carriers -> 4' O.C.
  //    Fink Trusses w/ 20-Ga Plates -> 24" O.C. 2×6 Girts & 2×4 Purlins -> Discrete
  //    36.0" Sheet-Metal Panels -> Trim & Every #10-14×1-1/2" EPDM Screw @ 9"×24"!
  // --------------------------------------------------------------------------
  const bMode = (mepGhost && state.barnMode === "solid") ? "xray" : state.barnMode;
  const barns = BARN_SPECS;

  // Exterior Concrete Pads & Aprons
  mb.addRotBoxPartWN({
    partId: "STR-06::APRON-EAST", parentId: "STR-06", cat: "FLOOR_SLAB",
    name: "Building 5 East Yard 43'×38' Exterior Concrete Equipment Apron",
    code: "Ortho-Verified Agricultural Exterior Concrete Yard Slab", dims: "43'-0\" × 38'-0\" × 4\" Thick", mat: "4,000 PSI Air-Entrained Concrete", fasteners: "Compacted Sand-Gravel Base"
  }, 201.6, 805.6, 43.0, 38.0, 0.02, 0.25, -3.2, "#cbd5e1", 0.96, 0.45, MAT.CONCRETE, 0.14, 4);
  mb.addRotBoxPartWN({
    partId: "STR-02::APRON-EAST", parentId: "STR-02", cat: "FLOOR_SLAB",
    name: "Building 4 East Gable 8'-6\"×38' Concrete Overhead-Door Apron",
    code: "Ortho-Verified Exterior Concrete Approach Slab", dims: "8'-6\" × 38'-0\" × 4\" Thick", mat: "4,000 PSI Air-Entrained Concrete", fasteners: "Compacted Sand-Gravel Base"
  }, 275.3, 676.8,  8.5, 38.0, 0.02, 0.20, -3.4, "#cbd5e1", 0.94, 0.4,  MAT.CONCRETE, 0.16, 4);
  mb.addRotBoxPartWN({
    partId: "STR-07::APRON-EAST", parentId: "STR-07", cat: "FLOOR_SLAB",
    name: "Building 6 (Shop) East Gable 8'×22' Concrete Sliding-Door Apron",
    code: "Ortho-Verified Shop Approach Apron Slab", dims: "8'-0\" × 22'-0\" × 4\" Thick", mat: "4,000 PSI Air-Entrained Concrete", fasteners: "Compacted Sand-Gravel Base"
  }, 166.9, 869.0,  8.0, 22.0, 0.02, 0.20, -4.5, "#cbd5e1", 0.94, 0.4,  MAT.CONCRETE, 0.16, 4);

  const bFeat = (b, lx, ly, sx, sy, z1, z2, hex, alpha = 1.0, mId = MAT.FLAT, uvS = 0.22) => {
    const rad = b.deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const wx = -b.cw + lx*co - ly*si, wy = b.cn + lx*si + ly*co;
    mb.addRotBoxWN(-wx, wy, sx, sy, z1, z2, b.deg, hex, alpha, 0.6, b.id, 4, mId, uvS);
  };

  // Full 6-Layer Component-Level Standards Exploder (Every Panel, Member, Hinge, Clip, Bolt & Screw Clickable!)
  const emitExplodedBarnAssembly = (b, t) => {
    const effDeg = b.rx ? b.deg : (b.deg + 90.0);
    const runL = b.rx ? b.lx : b.ly, spanW = b.rx ? b.ly : b.lx;
    const hU = runL * 0.5, hV = spanW * 0.5, overhang = 0.95;
    const stemH = b.skid ? 0.35 : (b.stem === MAT.CMU_BLOCK ? 2.0 : 0.85);
    const rad = effDeg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -b.cw, cy = b.cn;
    const xf = (u, v, z) => [cx + u*co - v*si, cy + u*si + v*co, z];
    const uPart = (meta, u, v, su, sv, z1, z2, hex, mId = MAT.FLAT, uvS = 0.20, ed = 0.50, prio = 8) => {
      const wx = cx + u*co - v*si, wy = cy + u*si + v*co;
      mb.addRotBoxPartWN(meta, -wx, wy, su, sv, z1, z2, effDeg, hex, 1.0, ed, mId, uvS, prio);
    };
    const shadeAlt = (hex, odd) => {
      if (!odd) return hex;
      const n = parseInt(hex.replace("#", ""), 16);
      const adj = c => Math.max(0, Math.min(255, Math.round(c * 0.93)));
      const r = adj((n>>16)&255), g = adj((n>>8)&255), bl = adj(n&255);
      return "#" + ((1<<24)+(r<<16)+(g<<8)+bl).toString(16).slice(1);
    };

    const m = (b.ridge - b.eave) / Math.max(0.5, hV);
    const cosT = 1.0 / Math.hypot(1.0, m), sinT = m * cosT;
    const zDrip = b.eave - m * overhang;
    const isSteelWall = (b.wMat === MAT.STEEL_RIB);

    // Rough Gable Door & Walk Door Schedule in Unified Local Coordinates
    const gableDoors = [];
    const walkDoors = [];
    if (b.id === "STR-02") {
      gableDoors.push({ end: 1, v0: -5.0, v1: 5.0, zTop: 8.33, hex: "#ffffff", kind: "sectional" });
      walkDoors.push({ end: 1, v: -13.0, w: 3.0, zTop: 7.0, hex: "#f8fafc" });
    } else if (b.id === "STR-03") {
      gableDoors.push({ end: 1, v0: -11.0, v1: 3.0, zTop: 10.8, hex: "#f8fafc", kind: "sliding" });
      walkDoors.push({ end: 1, v: 16.5, w: 3.0, zTop: 7.0, hex: "#f8fafc" });
    } else if (b.id === "STR-04") {
      gableDoors.push({ end: 1, v0: -18.75, v1: -8.25, zTop: 10.4, hex: "#f8fafc", kind: "sectional" }, { end: 1, v0: 8.25, v1: 18.75, zTop: 10.4, hex: "#f8fafc", kind: "sectional" });
      walkDoors.push({ end: 1, v: 0.0, w: 3.0, zTop: 7.0, hex: "#f8fafc" });
    } else if (b.id === "STR-05") {
      gableDoors.push({ end: 1, v0: 0.25, v1: 10.75, zTop: 9.4, hex: "#f8fafc", kind: "sliding" });
    } else if (b.id === "STR-06") {
      gableDoors.push(
        { end: 1, v0: -5.0, v1: 5.0, zTop: 10.2, hex: "#cbd5e1", kind: "sliding" },
        { end: -1, v0: -5.0, v1: 5.0, zTop: 10.2, hex: "#cbd5e1", kind: "sliding" }
      );
    } else if (b.id === "STR-07") {
      gableDoors.push({ end: 1, v0: -2.5, v1: 12.5, zTop: 11.6, hex: "#ffffff", kind: "sliding" });
      walkDoors.push({ end: 1, v: -11.0, w: 3.0, zTop: 7.0, hex: "#f8fafc" });
    } else if (b.id === "STR-08") {
      gableDoors.push({ end: -1, v0: -6.0, v1: 6.0, zTop: 11.2, hex: "#ffffff", kind: "sectional" });
      walkDoors.push({ end: -1, v: 14.0, w: 3.0, zTop: 7.0, hex: "#f8fafc" });
    } else if (b.id === "STR-09") {
      gableDoors.push({ end: 1, v0: -4.5, v1: 4.5, zTop: 7.0, hex: "#1e293b", kind: "open" });
    }

    // --- LAYER 0: EXPLODED FOUNDATION, FROST STEM WALLS, J-BOLT ANCHORS, SUB-BASE, VAPOR/XPS & FLOOR SLAB BAYS! ---
    const postInsetV = hV - ASM.BARN_CLAD_GIRT - STD.POST_6X6 * 0.5;
    const postInsetU = hU - ASM.BARN_CLAD_GIRT - STD.POST_6X6 * 0.5;
    const nBays = Math.max(1, Math.round(runL / STD.POST_NFBA_OC));

    if (!b.skid) {
      // 0A. Continuous 16"×8" Cast-in-Place Perimeter Strip Footings @ B.O.F. EL. -4'-0" (Exploded Downward -5.6*t)
      const zFtg0 = -STD.FROST_MI - IN(8.0) - 5.6 * t, zFtg1 = zFtg0 + IN(8.0);
      [[-1, "South"], [1, "North"]].forEach(([s, sWord]) => {
        uPart({
          partId: `${b.id}::FTG-SIDE-${s<0?'S':'N'}`, parentId: b.id, cat: "FOOTING",
          name: `${b.label} ${sWord} 16"×8" Continuous Concrete Frost Strip Footing`,
          code: "IRC R403.1 / ACI 318 · Cast-in-Place Frost Footing @ -48\" MI Frost Line",
          dims: `${fmtArchFtIn(runL + 0.8, false)} Run × 16.0" Wide × 8.0" Thick`,
          mat: "4,000 psi Concrete + 2 × #4 Continuous Grade-60 Rebar", fasteners: "#4 Vertical Dowels @ 48\" O.C. into Frost Stem Wall"
        }, 0, s * (hV - STD.CMU_8_THK*0.5 + 1.8*t), runL + 0.8, IN(16.0), zFtg0, zFtg1, "#94a3b8", MAT.CONCRETE, 0.22, 0.5, 7);
      });
      [[-1, "West"], [1, "East"]].forEach(([end, eWord]) => {
        uPart({
          partId: `${b.id}::FTG-END-${end>0?'E':'W'}`, parentId: b.id, cat: "FOOTING",
          name: `${b.label} ${eWord} Gable 16"×8" Continuous Concrete Frost Strip Footing`,
          code: "IRC R403.1 / ACI 318 · Cast-in-Place Frost Footing @ -48\" MI Frost Line",
          dims: `${fmtArchFtIn(spanW - 1.2, false)} Span × 16.0" Wide × 8.0" Thick`,
          mat: "4,000 psi Concrete + 2 × #4 Continuous Grade-60 Rebar", fasteners: "#4 Vertical Rebar Dowels @ 48\" O.C."
        }, end * (hU - STD.CMU_8_THK*0.5 + 1.8*t), 0, IN(16.0), spanW - 1.2, zFtg0, zFtg1, "#94a3b8", MAT.CONCRETE, 0.22, 0.5, 7);
      });

      // 0B. Sectioned Perimeter 8" CMU Block / Poured Concrete Frost Stem Walls + 1/2"×10" Galvanized J-Bolt Sill Anchors!
      const isCmuStem = (b.stem === MAT.CMU_BLOCK);
      const zStm0 = -STD.FROST_MI - 3.0 * t, zStm1 = stemH - 3.0 * t;
      const stemSegLen = Math.max(12.0, runL / Math.min(6, Math.max(2, Math.round(runL / 24.0))));
      [[-1, "S", "South"], [1, "N", "North"]].forEach(([s, sTag, sWord]) => {
        let segI = 0;
        for (let u0 = -hU; u0 < hU - 0.1; u0 += stemSegLen) {
          segI++;
          const rw = Math.min(stemSegLen, hU - u0), uMid = (u0 + rw*0.5) * (1 + 0.05*t);
          const vW = s * (hV - STD.CMU_8_THK*0.5 + 2.2*t);
          const stId = `${b.id}::STEM-${sTag}-${segI}`;
          uPart({
            partId: stId, parentId: b.id, cat: "STEM_WALL",
            name: `${b.label} ${sWord} ${isCmuStem ? '8"×8"×16" CMU Block Stem Wall' : '8" Poured Concrete Frost Wall'} Section #${segI}`,
            code: isCmuStem ? "NCMA TEK / IRC R404 · 8\" Grouted CMU Frost Stem Wall" : "ACI 318 · 8\" Formed Concrete Frost Stem Curb",
            dims: `${fmtArchFtIn(rw, false)} Length × ${fmtArchFtIn(stemH + STD.FROST_MI, false)} Height × 7.625" Thick`,
            mat: isCmuStem ? "ASTM C90 Normal-Weight CMU + Type S Mortar" : "4,000 psi Formed Poured Concrete w/ #4 Horiz/Vert Rebar",
            fasteners: "1/2\" × 10\" Hot-Dip Galvanized J-Bolt Sill Anchors @ 6'-0\" O.C."
          }, uMid, vW, Math.max(0.4, rw - 0.18*t), STD.CMU_8_THK, zStm0, zStm1, "#cbd5e1", b.stem, STD.UV_CMU, 0.5, 8);
          // Photorealistic 1/2"×10" Galvanized J-Bolts along top of this stem-wall section!
          const nJB = Math.max(1, Math.round(rw / 8.0));
          for (let jb = 0; jb < nJB; jb++) {
            const uj = uMid - rw*0.35 + (nJB > 1 ? (jb / (nJB - 1)) * rw * 0.70 : 0);
            const jp = xf(uj, vW, 0);
            mb.addAnchorBolt3D({
              partId: `${stId}-JBOLT-${jb+1}`, parentId: b.id, relId: stId, cat: "ANCHOR_BOLT",
              name: `${b.label} ${sWord} Stem #${segI} 1/2"×10" HDG J-Bolt Anchor #${jb+1}`,
              code: "IRC R403.1.6 · 1/2\"-13 × 10\" Hot-Dip Galvanized J-Bolt (@ <=6'-0\" O.C.)",
              dims: "1/2\" Dia × 10.0\" Hooked J-Bolt + 2\"×2\"×3/16\" Plate Washer & Hex Nut",
              mat: "ASTM A153 Hot-Dip Galvanized Steel", fasteners: "Embedded >=7.0\" into Concrete / Grouted CMU Top Bond Course"
            }, -jp[0], jp[1], zStm1 + 0.85*t, effDeg, 12);
          }
        }
      });
      [[-1, "W", "West"], [1, "E", "East"]].forEach(([end, eTag, eWord]) => {
        const uW = end * (hU - STD.CMU_8_THK*0.5 + 2.2*t);
        const stId = `${b.id}::STEM-${eTag}`;
        uPart({
          partId: stId, parentId: b.id, cat: "STEM_WALL",
          name: `${b.label} ${eWord} Gable ${isCmuStem ? '8" CMU Block' : '8" Poured Concrete'} Frost Wall & Door Sill`,
          code: isCmuStem ? "NCMA TEK · 8\" CMU Frost Wall w/ Dropped Door Threshold" : "ACI 318 · 8\" Concrete Frost Wall & Threshold",
          dims: `${fmtArchFtIn(spanW - 1.3, false)} Span × ${fmtArchFtIn(stemH + STD.FROST_MI, false)} Total Depth × 7.625" Thick`,
          mat: isCmuStem ? "ASTM C90 CMU + Mortar" : "4,000 psi Poured Concrete",
          fasteners: "1/2\" × 10\" HDG J-Bolts @ 6'-0\" O.C. + Chamfered Door Sill"
        }, uW, 0, STD.CMU_8_THK, spanW - 1.3, zStm0, zStm1, "#cbd5e1", b.stem, STD.UV_CMU, 0.5, 8);
      });
    } else {
      // Skid-Base Pasture Shelter (STR-09): 4 Clickable 6×6 PT Ground Skids + 4 Earth Auger Tie-Down Anchors!
      [[-1, "South", true], [1, "North", true], [-1, "West", false]].forEach(([s, sWord, alongU], skI) => {
        const skId = `${b.id}::SKID-${skI+1}`;
        uPart({
          partId: skId, parentId: b.id, cat: "STEM_WALL",
          name: `${b.label} ${sWord} 6×6 Pressure-Treated Ground Runner Skid`,
          code: "NFBA Portable Skid Foundation · UC4B Heavy-Duty Ground-Contact 6×6",
          dims: `5.50" × 5.50" × ${fmtArchFtIn(alongU ? runL : spanW - 1.0, false)}`,
          mat: "0.60 pcf CCA/ACQ Pressure-Treated Southern Pine", fasteners: "3/8\"×8\" Structural Timber Screws + Helical Earth Tie-Down Anchors"
        }, alongU ? 0 : s*(hU - 0.3), alongU ? s*(hV - 0.3) : 0, alongU ? runL : STD.POST_6X6, alongU ? STD.POST_6X6 : (spanW - 1.0), -1.8*t, stemH - 1.8*t, "#78350f", MAT.WOOD_RED, 0.25, 0.55, 8);
      });
    }

    // 0C. Exploded Sub-Slab Granular Base, 10-mil Vapor Barrier / Rigid XPS Frost Insulation & Control-Jointed Floor Slab Bays!
    const inLenU = runL - STD.CMU_8_THK * 2.2, inSpanV = spanW - STD.CMU_8_THK * 2.2;
    const nFlrU = Math.max(2, Math.min(8, Math.round(inLenU / 16.0)));
    const nFlrV = Math.max(2, Math.min(4, Math.round(inSpanV / 14.0)));
    // Sub-Base Layer (4.0" Compacted MDOT 21AA Crushed Limestone)
    for (let iu = 0; iu < Math.min(4, nFlrU); iu++) {
      const bw = inLenU / Math.min(4, nFlrU);
      const uMid = (-inLenU*0.5 + (iu + 0.5)*bw) * (1 + 0.05*t);
      uPart({
        partId: `${b.id}::SUBBASE-${iu+1}`, parentId: b.id, cat: "SUBBASE",
        name: `${b.label} 4.0" Compacted MDOT 21AA Crushed-Limestone Sub-Base Zone #${iu+1}`,
        code: "ACI 302.1R / MDOT 21AA · Compacted Dense-Graded Granular Base",
        dims: `${fmtArchFtIn(bw, false)} × ${fmtArchFtIn(inSpanV, false)} × 4.0" Compacted Thickness`,
        mat: "MDOT 21AA Crushed Limestone Aggregate (95% Proctor)", fasteners: "Laid over Proof-Rolled Springlake-Kalkaska Outwash Sand Subgrade"
      }, uMid, 0, Math.max(0.5, bw - 0.25*t), inSpanV - 0.3, -0.45 - 3.9*t, -0.10 - 3.9*t, "#8c8275", MAT.ASPHALT_GRAV, 0.22, 0.45, 7);
    }
    // 10-mil Class-A Poly Vapor Barrier + 2" Rigid XPS Perimeter Frost Insulation on Concrete Slabs (STR-02, STR-06, STR-07)
    if (b.concFloor) {
      [-1, 1].forEach((sv, vI) => {
        uPart({
          partId: `${b.id}::VAPOR-${vI+1}`, parentId: b.id, cat: "VAPOR_INSUL",
          name: `${b.label} ${sv<0?'South':'North'} Half — 10-mil Class-A Polyethylene Sub-Slab Vapor Retarder`,
          code: "ASTM E1745 Class A · 10-mil Cross-Laminated Vapor Barrier",
          dims: `${fmtArchFtIn(inLenU, false)} × ${fmtArchFtIn(inSpanV*0.5, false)} × 0.010" Sheet`,
          mat: "Virgin Cross-Laminated Polyethylene Film (6\" Taped Lap)", fasteners: "Sealed to Stem Wall w/ Butyl Tape"
        }, 0, sv * inSpanV * 0.25 * (1 + 0.06*t), inLenU - 0.4, inSpanV*0.48, -0.08 - 2.3*t, -0.03 - 2.3*t, "#38bdf8", MAT.FLAT, 0.2, 0.5, 8);
        uPart({
          partId: `${b.id}::XPS-${vI+1}`, parentId: b.id, cat: "VAPOR_INSUL",
          name: `${b.label} ${sv<0?'South':'North'} Perimeter 2" Rigid XPS Foam Slab-Edge Frost Insulation (R-10)`,
          code: "IECC / ASHRAE 90.1 Climate Zone 6A · ASTM C578 Type IV (25 psi) XPS",
          dims: `2.0" Thick × 24.0" Depth × ${fmtArchFtIn(inLenU, false)} Run`,
          mat: "Closed-Cell Extruded Polystyrene Rigid Board (R-10)", fasteners: "Placed Continuously Inside Frost Stem Wall & Under Slab Edge"
        }, 0, sv * (inSpanV*0.5 - 0.2 + 1.2*t), inLenU - 0.4, IN(2.0), -2.0 - 2.1*t, 0.0 - 2.1*t, "#f472b6", MAT.FLAT, 0.3, 0.55, 8);
      });
    }
    // Control-Jointed 4.0" Poured Concrete Floor Slab Bays (STR-02, STR-06, STR-07) or Owner-Verified Unpaved Dirt/Soil Floors (STR-03, STR-04, STR-05, STR-08)
    let flrBayIdx = 0;
    for (let iu = 0; iu < nFlrU; iu++) {
      for (let iv = 0; iv < nFlrV; iv++) {
        flrBayIdx++;
        const bw = inLenU / nFlrU, bv = inSpanV / nFlrV;
        const uMid = (-inLenU*0.5 + (iu + 0.5)*bw) * (1 + 0.07*t);
        const vMid = (-inSpanV*0.5 + (iv + 0.5)*bv) * (1 + 0.07*t);
        uPart({
          partId: `${b.id}::FLRBAY-${flrBayIdx}`, parentId: b.id, cat: "FLOOR_SLAB",
          name: b.concFloor
            ? `${b.label} 4.0" Saw-Cut Poured Concrete Floor Slab Bay #${flrBayIdx} (Row ${iv+1}, Col ${iu+1})`
            : `${b.label} Unpaved Dirt / Soil Interior Barn Floor Zone #${flrBayIdx} (Row ${iv+1}, Col ${iu+1})`,
          code: b.concFloor
            ? "[PHOTO + OWNER-VERIFIED 2026-12-14] ACI 302.1R · 4,000 psi Poured Concrete Interior Floor Slab"
            : "[OWNER-VERIFIED 2026-12-14] NFBA Agricultural Floor · Unpaved Native Dirt / Soil Interior Surface",
          dims: `${fmtArchFtIn(bw, false)} × ${fmtArchFtIn(bv, false)} × ${b.concFloor ? '4.00" (T.O.S. +0\'-4")' : 'Compacted Dirt / Soil Grade'}`,
          mat: b.concFloor
            ? "4,000 psi Concrete + 6×6 W2.9×W2.9 Welded Wire Reinforcement"
            : "Unpaved Compacted Native Michigan Soil / Earth Floor",
          fasteners: b.concFloor
            ? "1\" Deep Early-Entry Saw-Cut Control Joints + Smooth Power-Trowel Finish"
            : "Natural Unpaved Interior Earth Grade"
        }, uMid, vMid, Math.max(0.4, bw - 0.22*t), Math.max(0.4, bv - 0.22*t), -0.65*t, (b.concFloor ? STD.SLAB_4IN : 0.16) - 0.65*t,
          b.concFloor ? ((iu+iv)%2===0 ? "#cbd5e1" : "#c0cad7") : ((iu+iv)%2===0 ? "#8c7a66" : "#7f6e5b"),
          b.concFloor ? MAT.CONCRETE : MAT.ASPHALT_GRAV, 0.16, 0.5, 8);
      }
    }

    // --- LAYER 1: Clickable 16"×6" Precast Frost Pads + 5.5"×5.5" 6×6 Posts @ 8'-0" O.C. + Photorealistic 1/2"×7.5" Carrier Bolts ---
    for (let i = 0; i <= nBays; i++) {
      const uP = -postInsetU + (i / nBays) * (postInsetU * 2.0);
      [-1, 1].forEach(s => {
        const sTag = s < 0 ? "S" : "N", vP = s * postInsetV;
        const postId = `${b.id}::POST-${sTag}${i+1}`;
        if (!b.skid) {
          uPart({
            partId: `${b.id}::PAD-${sTag}${i+1}`, parentId: b.id, relId: postId, cat: "FOOTING",
            name: `${b.label} Precast Post Frost Footing Pad ${sTag}-${i+1}`,
            code: "NFBA / ACI 318 · 4,000 psi Precast Post Footing @ -48\" MI Frost",
            dims: `16.0" Dia × 6.0" Thick @ B.O.F. EL. -4'-0"`,
            mat: "4,000 psi Air-Entrained Concrete", fasteners: "Gravity Bearing + Post Uplift Cleats"
          }, uP, vP, STD.POST_PAD_R*2, STD.POST_PAD_R*2, -STD.FROST_MI - 4.4*t, -STD.FROST_MI + STD.POST_PAD_THK - 4.4*t, "#94a3b8", MAT.CONCRETE, 0.25, 0.45, 7);
        }
        const zBotP = b.skid ? stemH : (-STD.FROST_MI + STD.POST_PAD_THK);
        uPart({
          partId: postId, parentId: b.id, cat: "POST",
          name: `${b.label} Sidewall 6×6 PT Post ${sTag}-${i+1} (of ${nBays+1})`,
          code: "NFBA Post-Frame · UC4B Ground-Contact 6×6 @ 8'-0\" O.C.",
          dims: `5.50" × 5.50" Actual × ${fmtArchFtIn(b.eave - zBotP, false)} Length`,
          mat: "CCA / ACQ Pressure-Treated No. 1 Southern Pine (0.60 pcf)",
          fasteners: "2 × 1/2\"-13 × 7-1/2\" HDG Carrier Hex Bolts + 16d Ring-Shank Girt Nails"
        }, uP, vP, STD.POST_6X6, STD.POST_6X6, zBotP, b.eave, "#b87e3d", MAT.LUMBER_SPF, 0.25, 0.5, 8);

        // 2 Photorealistic 1/2"-13 × 7-1/2" Hot-Dip Galvanized Structural Hex Bolts + 2" Round Washers & Hex Nuts!
        [0, 1].forEach(bIdx => {
          const bz = b.eave - 0.22 - bIdx * 0.34;
          const bu = uP + (bIdx === 0 ? -0.10 : 0.10);
          const bv = s * (postInsetV + STD.POST_6X6*0.5 + STD.LUM_2X10_T + 0.95*t);
          const bp = xf(bu, bv, 0);
          mb.addHexThroughBolt3D({
            partId: `${postId}-BOLT-${bIdx+1}`, parentId: b.id, relId: postId, cat: "BOLT",
            name: `${b.label} Post ${sTag}-${i+1} Structural Carrier Hex Bolt #${bIdx+1} (1/2"-13 × 7-1/2")`,
            code: "ASTM A307 Grade A · Hot-Dip Galvanized Hex Structural Bolt",
            dims: `1/2"-13 Dia × 7.50" Length + Two 2.0" O.D. Round Washers & Heavy Hex Nut`,
            mat: "ASTM A153 Hot-Dip Galvanized Steel", fasteners: "Clamps 2-Ply 2×10 Truss Carrier (3.00\") through 5.50\" Post"
          }, -bp[0], bp[1], bz, effDeg + (s > 0 ? 0 : 180), IN(7.5), 12);
        });
      });
    }
    // Clickable Gable-End 6×6 Posts
    const nGableBays = Math.max(2, Math.round(spanW / 10.0));
    [-1, 1].forEach(end => {
      const eTag = end > 0 ? "E" : "W";
      for (let j = 1; j < nGableBays; j++) {
        const vG = -postInsetV + (j / nGableBays) * (postInsetV * 2.0);
        const doorHit = gableDoors.find(d => d.end === end && vG > d.v0 + 0.4 && vG < d.v1 - 0.4);
        const zBotG = doorHit ? doorHit.zTop : (b.skid ? stemH : -STD.FROST_MI + STD.POST_PAD_THK);
        const zTopG = Math.max(zBotG + 0.3, b.ridge - m * Math.abs(vG) - ASM.BARN_ROOF_ABOVE_CHORD / cosT);
        uPart({
          partId: `${b.id}::GPOST-${eTag}${j}`, parentId: b.id, cat: "POST",
          name: `${b.label} ${eTag === 'E' ? 'East' : 'West'} Gable 6×6 Post #${j}`,
          code: "NFBA Gable Wind Column · 6×6 PT",
          dims: `5.50" × 5.50" × ${fmtArchFtIn(zTopG - zBotG, false)}`,
          mat: "UC4B Pressure-Treated No. 1 Pine", fasteners: "Bolted to Gable Truss + 16d Girt Nails"
        }, end * postInsetU, vG, STD.POST_6X6, STD.POST_6X6, zBotG, zTopG, "#b87e3d", MAT.LUMBER_SPF, 0.25, 0.5, 8);
      }
    });
    // Clickable Inner & Outer 2×10 Truss Carrier Headers & 2×8 Treated Splash Planks
    [-1, 1].forEach(s => {
      const sTag = s < 0 ? "South" : "North";
      uPart({
        partId: `${b.id}::CARRIER-${s<0?'S':'N'}-OUT`, parentId: b.id, cat: "BEAM",
        name: `${b.label} ${sTag} Outer 2×10 Truss Carrier Header`,
        code: "NFBA Truss Girder · 2×10 S4S Continuous Bearer",
        dims: `1.50" × 9.25" × ${fmtArchFtIn(runL - 0.3, false)}`,
        mat: "No. 1 Southern Pine / MSR 1650f", fasteners: `${(nBays+1)*2} × 1/2"-13 HDG Through-Bolts + 16d Ring-Shank Nails`
      }, 0, s * (postInsetV + STD.POST_6X6*0.5 + STD.LUM_2X10_T*0.5 + 0.35*t), runL - 0.3, STD.LUM_2X10_T, b.eave - STD.LUM_2X10_W, b.eave, "#d99b52", MAT.LUMBER_SPF, 0.25, 0.5, 8);
      uPart({
        partId: `${b.id}::CARRIER-${s<0?'S':'N'}-IN`, parentId: b.id, cat: "BEAM",
        name: `${b.label} ${sTag} Inner 2×10 Truss Carrier Header`,
        code: "NFBA Truss Girder · 2×10 S4S Inner Ply",
        dims: `1.50" × 9.25" × ${fmtArchFtIn(runL - 0.3, false)}`,
        mat: "No. 1 Southern Pine", fasteners: "Through-Bolted to 6×6 Posts + Simpson H2.5A Truss Clips @ 4'-0\" O.C."
      }, 0, s * (postInsetV - STD.POST_6X6*0.5 - STD.LUM_2X10_T*0.5), runL - 0.3, STD.LUM_2X10_T, b.eave - STD.LUM_2X10_W, b.eave, "#d99b52", MAT.LUMBER_SPF, 0.25, 0.5, 8);
      uPart({
        partId: `${b.id}::SKIRT-${s<0?'S':'N'}`, parentId: b.id, cat: "GIRT",
        name: `${b.label} ${sTag} 2×8 Treated Grade Splash Plank`,
        code: "NFBA UC4B Treated Skirt Board",
        dims: `1.50" × 7.25" × ${fmtArchFtIn(runL - 0.2, false)}`,
        mat: "Ground-Contact Treated Pine", fasteners: "20d Hot-Dip Galvanized Ring-Shank Spikes into 6×6 Posts"
      }, 0, s * (postInsetV + STD.POST_6X6*0.5 + STD.LUM_2X8_T*0.5 + 0.5*t), runL - 0.2, STD.LUM_2X8_T, stemH, stemH + STD.LUM_2X8_W, "#7c6a56", MAT.WOOD_RED, 0.25, 0.5, 8);
    });

    // Optional Clickable 36" White Steel Ceiling Liner Panels & Attic Insulation (STR-02 Bldg 4 & STR-05 Bldg 3)
    if (b.linerZ) {
      const dzL = 3.0 * t;
      let lnIdx = 0;
      for (let su = -hU + 0.5; su < hU - 0.2; su += STD.STEEL_COV_W) {
        lnIdx++;
        const rawW = Math.min(STD.STEEL_COV_W, (hU - 0.2) - su);
        const uMid = (su + rawW*0.5) * (1 + 0.08*t);
        uPart({
          partId: `${b.id}::LINER-${lnIdx}`, parentId: b.id, cat: "LINER_PANEL",
          name: `${b.label} Interior Ceiling Liner Panel #${lnIdx}`,
          code: "29-Ga White Liner Steel · 36.0\" Net Coverage",
          dims: `${fmtArchFtIn(rawW,false)} Net × ${fmtArchFtIn(spanW - 1.2,false)}`,
          mat: "29-Ga Polyester-Painted Galvanized Steel", fasteners: "#10 × 1-1/2\" White Hex Washer Screws into Truss Bottom Chords @ 4'-0\" O.C."
        }, uMid, 0, Math.max(0.2, rawW - 0.22*t), spanW - 1.2, b.linerZ + dzL, b.linerZ + dzL + 0.08, (lnIdx%2===0)?"#f8fafc":"#eef2f6", MAT.STEEL_RIB, STD.UV_STEEL_RIB, 0.55, 9);
      }
    }

    // --- LAYER 2: Clickable Clear-Span 2×6 Wood Fink Trusses @ 4'-0" O.C. + 20-Ga Gussets + H2.5A Hurricane Clips! ---
    const dzTruss = 7.0 * t;
    const hSpanT = hV - ASM.BARN_CLAD_GIRT;
    const zPeakTop = b.ridge - (ASM.BARN_ROOF_ABOVE_CHORD / cosT) + dzTruss;
    const zHeelTop = zPeakTop - m * hSpanT;
    const zChordBot = b.eave + dzTruss;
    const nTruss = Math.max(2, Math.round((postInsetU * 2.0) / STD.TRUSS_NFBA_OC));
    for (let i = 0; i <= nTruss; i++) {
      const uT = -postInsetU + (i / nTruss) * (postInsetU * 2.0);
      const trId = `${b.id}::TRUSS-${i+1}`;
      const trAlpha = mb.effPartAlpha(1.0, trId, "TRUSS");
      const webCol = hexToRgba("#e0a354", trAlpha);
      // Clickable Truss Assembly (Bottom Chord + Sloped Top Chords + Webs + Full Truss Span OBB!)
      uPart({
        partId: trId, parentId: b.id, cat: "TRUSS",
        name: `${b.label} Clear-Span ${spanW}'-0" Wood Fink Truss #${i+1} (of ${nTruss+1})`,
        code: "TPI 1 / NFBA · Engineered Clear-Span Wood Fink Truss @ 4'-0\" O.C. (70 psf Ground Snow)",
        dims: `${fmtArchFtIn(spanW,false)} Span × ${fmtArchFtIn(b.ridge - b.eave,false)} Rise · 2×6 Chords (1.50"×5.50") + 2×4 Webs`,
        mat: "MSR 1650f / No. 1 Southern Pine + 20-Ga G90 Connector Plates",
        fasteners: "8 Pairs 20-Ga Punched-Tooth Gussets + 2 × Simpson H2.5A Hurricane Uplift Clips"
      }, uT, 0, STD.LUM_2X6_T, hSpanT * 2.0, zChordBot, zChordBot + STD.LUM_2X6_W, "#deb068", MAT.LUMBER_SPF, 0.25, 0.45, 8);
      // Sloped Top Chords + Pitched Chord OBBs so clicking anywhere on the sloped rafter selects this exact truss!
      [-1, 1].forEach(s => {
        const vA = s * hSpanT, zAt = zHeelTop, zAb = zHeelTop - STD.LUM_2X6_W / cosT;
        const zPt = zPeakTop, zPb = zPeakTop - STD.LUM_2X6_W / cosT;
        const ht = STD.LUM_2X6_T * 0.5;
        mb.addQuad(xf(uT + ht, vA, zAb), xf(uT + ht, 0, zPb), xf(uT + ht, 0, zPt), xf(uT + ht, vA, zAt), webCol, null, MAT.LUMBER_SPF);
        mb.addQuad(xf(uT - ht, 0, zPb), xf(uT - ht, vA, zAb), xf(uT - ht, vA, zAt), xf(uT - ht, 0, zPt), webCol, null, MAT.LUMBER_SPF);
        mb.addQuad(xf(uT - ht, vA, zAt), xf(uT + ht, vA, zAt), xf(uT + ht, 0, zPt), xf(uT - ht, 0, zPt), webCol, null, MAT.LUMBER_SPF);
        // Pitched OBB on each top chord!
        const cChord = xf(uT, s * hSpanT * 0.5, 0.5 * (zAt + zPt) - STD.LUM_2X6_W * 0.5);
        mb.addPartOBB({
          partId: trId, parentId: b.id, cat: "TRUSS",
          name: `${b.label} Clear-Span ${spanW}'-0" Wood Fink Truss #${i+1} (${s<0?'South':'North'} Top Chord)`,
          code: "TPI 1 / NFBA · 2×6 Top Chord @ 4'-0\" O.C.",
          dims: `1.50" × 5.50" × ${fmtArchFtIn(Math.hypot(hSpanT, zPt-zAt),false)}`,
          mat: "MSR 1650f Kiln-Dried Pine", fasteners: "20-Ga Heel, Web & Peak Gusset Plates + 2×4 Purlin 16d Nails @ 24\" O.C."
        }, cChord[0], cChord[1], cChord[2], co, si, 0, STD.LUM_2X6_T*0.5, s*cosT*si, -s*cosT*co, sinT, Math.hypot(hSpanT, zPt-zAt)*0.5, -s*sinT*si, s*sinT*co, cosT, STD.LUM_2X6_W*0.5, 8);

        const zMid = 0.5 * (zHeelTop + zPeakTop) - STD.LUM_2X6_W * 0.5;
        mb.addLine(xf(uT, s * hSpanT * 0.5, zMid), xf(uT, 0, zChordBot + 0.25), [0.88, 0.64, 0.32, 0.96 * trAlpha]);
        mb.addLine(xf(uT, s * hSpanT * 0.5, zMid), xf(uT, s * hSpanT * 0.33, zChordBot + 0.25), [0.88, 0.64, 0.32, 0.96 * trAlpha]);

        // Photorealistic Dual-Face 20-Ga G90 Stamped Heel Gusset Plates!
        const ghp = xf(uT + 0.18*t, s * (hSpanT - 0.45), 0);
        mb.addGussetPlate3D({
          partId: `${trId}-GUS-${s<0?'S':'N'}`, parentId: b.id, relId: trId, cat: "GUSSET",
          name: `${b.label} Truss #${i+1} ${s<0?'South':'North'} Heel 20-Ga Connector Gusset Plate Pair`,
          code: "TPI 1 · MiTek / Alpine 20-Ga G90 Punched-Tooth Connector Plate",
          dims: `6.0" × 10.0" × 0.036" (20-Ga) Dual-Side Stamped Heel Plates`,
          mat: "ASTM A653 Grade 40 G90 Galvanized Steel", fasteners: "Integral 3/8\" Stamped Teeth Pressed Hydraulically into Both Truss Faces"
        }, -ghp[0], ghp[1], zChordBot + IN(3.4), effDeg, IN(10.0), IN(6.5), STD.LUM_2X6_T, 11);

        // Photorealistic Simpson H2.5A 18-Ga Twisted Galvanized Hurricane Uplift Clip!
        const hcp = xf(uT, s * (hSpanT - 0.15), 0);
        mb.addHurricaneClip3D({
          partId: `${trId}-CLIP-${s<0?'S':'N'}`, parentId: b.id, relId: trId, cat: "CLIP",
          name: `${b.label} Truss #${i+1} ${s<0?'South':'North'} Simpson H2.5A Hurricane Uplift Clip`,
          code: "NFBA / Simpson Strong-Tie H2.5A · 18-Ga Twisted Wind Uplift Tie",
          dims: `1-3/8" × 4-3/16" × 18-Ga (0.048") · ~600 lb Uplift Capacity`,
          mat: "G90 Galvanized Stamped Sheet Steel", fasteners: "5 × 8d × 1-1/2\" Nails into 2×10 Carrier + 5 × 8d × 1-1/2\" Nails into Truss Heel"
        }, -hcp[0], hcp[1], b.eave + 3.4*t + IN(2.0), effDeg, s, 11);
      });
      // Photorealistic Peak 20-Ga Ridge Gusset Plate Pair
      const gpk = xf(uT + 0.18*t, 0, 0);
      mb.addGussetPlate3D({
        partId: `${trId}-GUS-PEAK`, parentId: b.id, relId: trId, cat: "GUSSET",
        name: `${b.label} Truss #${i+1} Ridge Peak 20-Ga Connector Gusset Plate Pair`,
        code: "TPI 1 · 20-Ga G90 Punched-Tooth Peak Plate",
        dims: `8.5" × 12.0" × 0.036" (20-Ga) Dual-Side Stamped Peak Plates`,
        mat: "ASTM A653 G90 Galvanized Steel", fasteners: "Hydraulic-Pressed 3/8\" Teeth Joining South/North 2×6 Chords & King Web"
      }, -gpk[0], gpk[1], zPeakTop - IN(4.5), effDeg, IN(12.0), IN(8.5), STD.LUM_2X6_T, 11);
      mb.addLine(xf(uT, 0, zChordBot + STD.LUM_2X6_W), xf(uT, 0, zPeakTop - IN(8.5)), [0.88, 0.64, 0.32, 0.96 * trAlpha]);
    }

    // --- LAYER 3: Clickable 2×6 Wall Girts @ 24.0" O.C. (+5.2*t Out) & Clickable 2×4 Roof Purlins @ 24.0" O.C. (+14.2*t Z) ---
    const dOutSec = 5.2 * t;
    if (isSteelWall) {
      [-1, 1].forEach(s => {
        const sTag = s < 0 ? "S" : "N", sWord = s < 0 ? "South" : "North";
        const vGirt = s * (hV - STD.STEEL_RIB_H - STD.LUM_2X6_T*0.5 + dOutSec);
        let gRow = 0;
        for (let gz = stemH + STD.LUM_2X6_W*0.5; gz <= b.eave + 0.05; gz += STD.GIRT_OC) {
          const zc = Math.min(b.eave - STD.LUM_2X6_W*0.5, gz);
          if (b.curtain && zc > b.curtain[0] + 0.35 && zc < b.curtain[1] - 0.35) continue;
          gRow++;
          uPart({
            partId: `${b.id}::GIRT-${sTag}-${gRow}`, parentId: b.id, cat: "GIRT",
            name: `${b.label} ${sWord} Sidewall 2×6 Girt Row #${gRow} (EL. ${fmtArchFtIn(zc)})`,
            code: "NFBA Exterior Flat Wall Girt · 2×6 @ 24.0\" O.C.",
            dims: `1.50" × 5.50" × ${fmtArchFtIn(runL, false)} Continuous Run`,
            mat: "No. 2 Kiln-Dried SPF / Pine", fasteners: `${(nBays+1)*2} × 16d (3-1/2\") HDG Ring-Shank Nails into 6×6 Posts`
          }, 0, vGirt, runL, STD.LUM_2X6_T, zc - STD.LUM_2X6_W*0.5, zc + STD.LUM_2X6_W*0.5, "#e5b567", MAT.LUMBER_SPF, 0.25, 0.45, 9);
        }
      });
      [-1, 1].forEach(end => {
        const eTag = end > 0 ? "E" : "W", eWord = end > 0 ? "East" : "West";
        const uGirt = end * (hU - STD.STEEL_RIB_H - STD.LUM_2X6_T*0.5 + dOutSec);
        const doorsHere = gableDoors.filter(d => d.end === end);
        let gRow = 0;
        for (let gz = stemH + STD.LUM_2X6_W*0.5; gz < b.ridge - 0.4; gz += STD.GIRT_OC) {
          gRow++;
          const halfW = gz <= b.eave ? hV : Math.max(0.4, (b.ridge - gz) / m);
          let segs = [[-halfW, halfW]];
          doorsHere.forEach(d => {
            if (gz < d.zTop + 0.15) {
              const next = [];
              segs.forEach(([a, b2]) => {
                if (d.v0 > a + 0.1) next.push([a, Math.min(b2, d.v0)]);
                if (d.v1 < b2 - 0.1) next.push([Math.max(a, d.v1), b2]);
              });
              segs = next;
            }
          });
          segs.forEach(([va, vb], sI) => {
            if (vb - va > 0.3) {
              uPart({
                partId: `${b.id}::GGIRT-${eTag}-${gRow}-${sI+1}`, parentId: b.id, cat: "GIRT",
                name: `${b.label} ${eWord} Gable 2×6 Girt Row #${gRow} (EL. ${fmtArchFtIn(gz)})`,
                code: "NFBA Gable Wall Girt · 2×6 @ 24.0\" O.C.",
                dims: `1.50" × 5.50" × ${fmtArchFtIn(vb - va, false)}`,
                mat: "No. 2 SPF Dimensional Lumber", fasteners: "2 × 16d HDG Ring-Shank Nails per Gable Post"
              }, uGirt, 0.5*(va+vb), STD.LUM_2X6_T, vb - va, gz - STD.LUM_2X6_W*0.5, gz + STD.LUM_2X6_W*0.5, "#e5b567", MAT.LUMBER_SPF, 0.25, 0.45, 9);
            }
          });
        }
      });
    } else {
      // Wood-Sided Outbuildings (STR-02, STR-06, STR-09): Individual Clickable 4'×8' × 7/16" APA OSB Wall Sheathing Sheets!
      let osbIdx = 0;
      [-1, 1].forEach(s => {
        for (let su = -hU; su < hU - 0.1; su += STD.APA_SHEET_W) {
          osbIdx++;
          const rawW = Math.min(STD.APA_SHEET_W, hU - su);
          const uMid = (su + rawW*0.5) * (1 + 0.10*t);
          uPart({
            partId: `${b.id}::WOSB-${osbIdx}`, parentId: b.id, cat: "OSB_SHEET",
            name: `${b.label} Sidewall 4'×8' × 7/16" APA OSB Sheet #${osbIdx}`,
            code: "APA Rated Wall Sheathing · 7/16\" Exposure 1 OSB",
            dims: `${fmtArchFtIn(rawW,false)} × ${fmtArchFtIn(b.eave - stemH,false)} × 7/16" (0.438")`,
            mat: "Oriented Strand Board", fasteners: "36 × 8d (2-1/2\") Ring-Shank Nails @ 6\" Edge / 12\" Field"
          }, uMid, s * (hV + dOutSec), Math.max(0.25, rawW - 0.22*t), STD.OSB_WALL_7_16, stemH, b.eave, (osbIdx%2===0)?"#d6a55c":"#c89448", MAT.OSB_FLAKE, 0.45, 0.55, 9);
        }
      });
      [-1, 1].forEach(end => {
        for (let sv = -hV; sv < hV - 0.1; sv += STD.APA_SHEET_W) {
          osbIdx++;
          const rawW = Math.min(STD.APA_SHEET_W, hV - sv);
          const vMid = (sv + rawW*0.5) * (1 + 0.10*t);
          uPart({
            partId: `${b.id}::WOSB-${osbIdx}`, parentId: b.id, cat: "OSB_SHEET",
            name: `${b.label} Gable 4'×8' × 7/16" APA OSB Sheet #${osbIdx}`,
            code: "APA Rated Wall Sheathing · 7/16\" OSB",
            dims: `7/16" × ${fmtArchFtIn(rawW,false)} × ${fmtArchFtIn(b.eave - stemH,false)}`,
            mat: "Oriented Strand Board", fasteners: "8d Ring-Shank Sheathing Nails @ 6\"/12\""
          }, end * (hU + dOutSec), vMid, STD.OSB_WALL_7_16, Math.max(0.25, rawW - 0.22*t), stemH, b.eave, (osbIdx%2===0)?"#d6a55c":"#c89448", MAT.OSB_FLAKE, 0.45, 0.55, 9);
        }
      });
    }

    // Clickable Roof 2×4 Purlins @ Exact 24.0" O.C. up Both Slopes (+14.2*t Z + 1.8*t Outward) + 16d Purlin Nails!
    const dzPurlin = 14.2 * t, dvPurlin = 1.8 * t;
    const ohU = hU + overhang, ohV = hV + overhang;
    const slopeLen = Math.hypot(ohV, b.ridge - zDrip);
    const purlinStations = [];
    for (let sp = 0.0; sp <= slopeLen - 0.15; sp += STD.PURLIN_OC) purlinStations.push(sp);
    if (slopeLen - purlinStations[purlinStations.length - 1] > 0.45) purlinStations.push(slopeLen - 0.22);

    [-1, 1].forEach(s => {
      const sTag = s < 0 ? "S" : "N", sWord = s < 0 ? "South" : "North";
      purlinStations.forEach((sp, pIdx) => {
        const vp = s * (ohV - sp * cosT + dvPurlin);
        const zp = zDrip + sp * sinT - STD.STEEL_RIB_H - STD.LUM_2X4_T + dzPurlin;
        const purId = `${b.id}::PURLIN-${sTag}-${pIdx+1}`;
        uPart({
          partId: purId, parentId: b.id, cat: "PURLIN",
          name: `${b.label} ${sWord} Slope 2×4 Roof Purlin #${pIdx+1} (of ${purlinStations.length})`,
          code: "NFBA Flat Roof Purlin · 2×4 S4S @ 24.0\" O.C.",
          dims: `1.50" × 3.50" × ${fmtArchFtIn(ohU * 2.0, false)} Run (@ ${sp.toFixed(1)}' up slope)`,
          mat: "No. 2 Kiln-Dried SPF / Southern Pine",
          fasteners: `${(nTruss+1)*2} × 16d (3-1/2\") HDG Ring-Shank Nails (2 per 4'-0\" Truss Intersection)`
        }, 0, vp, ohU * 2.0, STD.LUM_2X4_W, zp, zp + STD.LUM_2X4_T, "#e5b567", MAT.LUMBER_SPF, 0.25, 0.45, 9);
      });
    });

    // --- LAYER 4 & LAYER 5: Fanned-Out 3D 36.0" (3'-0") 29-Ga Ribbed Steel Panels + Every Individual #10 EPDM Screw! ---
    const dOutPanel = 11.2 * t, dOutScrew = 13.8 * t;
    const dzPanel = 21.5 * t, dvRoofPanel = 3.8 * t;
    const dzScrew = 24.8 * t, dvRoofScrew = 4.6 * t;
    const uSpread = 1.0 + 0.14 * t; // Opens a crisp ~5.0" clear gap between every single 36.0" metal panel!

    // 4A. Individual 36.0" Net-Coverage 29-Ga Roof Panels (True 3D Ribbed Sheets + Exact Pitched 3D OBBs!)
    const nSheetsPerSlope = Math.ceil((ohU * 2.0) / STD.STEEL_COV_W);
    [-1, 1].forEach(s => {
      const sTag = s < 0 ? "S" : "N", sWord = s < 0 ? "South" : "North";
      const vEaveP = s * (ohV + dvRoofPanel), vRidgeP = s * (0.18 + dvRoofPanel);
      const zEaveP = zDrip + dzPanel, zRidgeP = b.ridge - m * 0.18 + dzPanel;
      const vUV = slopeLen * STD.UV_STEEL_RIB;
      const nxR = -s * sinT * si, nyR = s * sinT * co, nzR = cosT;

      let shIdx = 0;
      for (let u0 = -ohU; u0 < ohU - 0.05; u0 += STD.STEEL_COV_W) {
        shIdx++;
        const rawW = Math.min(STD.STEEL_COV_W, ohU - u0);
        const uMidExp = (u0 + rawW * 0.5) * uSpread;
        const halfSheet = Math.max(0.22, rawW * 0.5 - 0.05 * t);
        const uA = uMidExp - halfSheet, uB = uMidExp + halfSheet;
        const uUV = rawW * STD.UV_STEEL_RIB;
        const pnlId = `${b.id}::ROOF-${sTag}-${shIdx}`;
        const nRibs = Math.max(1, Math.floor((rawW + 0.05) / STD.STEEL_RIB_OC));
        const screwCnt = (purlinStations.length - 2) * nRibs + 2 * (nRibs + 1);
        const pnlMeta = {
          partId: pnlId, parentId: b.id, cat: "ROOF_PANEL",
          name: `${b.label} ${sWord} Roof Sheet-Metal Panel ${sTag}-${shIdx} (of ${nSheetsPerSlope})`,
          code: "MBMA / NFBA 29-Ga Ag-Panel · 36.0\" Net Coverage (37.5\" Raw w/ 1.5\" Anti-Siphon Sidelap)",
          dims: `${fmtArchFtIn(rawW, false)} Net Coverage × ${fmtArchFtIn(slopeLen, false)} Cut Length · 4 Major 3/4" Ribs @ 9.0" O.C.`,
          mat: "29-Ga (0.0142\") Grade 80 Galvalume + Silicone-Modified Polyester Finish",
          fasteners: `${screwCnt} × #10-14 × 1-1/2" Hex EPDM Wood-Grip Screws into ${purlinStations.length} Purlins + ${Math.round(slopeLen/2)} × #12×3/4" Stitch Screws`
        };
        const topHex = shadeAlt(b.roof, shIdx % 2 === 1);
        if (s < 0) {
          mb.addPitchedSheet3D(pnlMeta, xf(uA, vEaveP, zEaveP), xf(uB, vEaveP, zEaveP), xf(uB, vRidgeP, zRidgeP), xf(uA, vRidgeP, zRidgeP),
            nxR, nyR, nzR, IN(0.35), uUV, vUV, MAT.STEEL_RIB, topHex, "#cbd5e1", STD.STEEL_RIB_OC, 10);
        } else {
          mb.addPitchedSheet3D(pnlMeta, xf(uB, vEaveP, zEaveP), xf(uA, vEaveP, zEaveP), xf(uA, vRidgeP, zRidgeP), xf(uB, vRidgeP, zRidgeP),
            nxR, nyR, nzR, IN(0.35), uUV, vUV, MAT.STEEL_RIB, topHex, "#cbd5e1", STD.STEEL_RIB_OC, 10);
        }

        // Register Individual Clickable Photorealistic #10-14 × 1-1/2" EPDM Rubber-Washered Screws on THIS Roof Panel!
        const fGrp = regFastGroup(b.id, pnlId, "SCREW_10",
          `${b.label} Roof Panel ${sTag}-${shIdx} #10×1-1/2" EPDM Screw`,
          `#10-14 (0.190") × 1-1/2" Type-17 Self-Drilling Point · Painted 1/4" Hex Head · Black Vulcanized EPDM Rubber Washer`,
          "Case-Hardened Carbon Steel + Baked-Enamel Hex Cap + Black EPDM Neoprene Gasket",
          `Fastens Roof Panel ${sTag}-${shIdx} (pan adjacent to 9.0" rib) into 2×4 Roof Purlin @ 24.0" O.C.`);
        let sSeq = 0;
        const ribStepR = (runL > 110) ? 2 : 1;
        purlinStations.forEach((sp, pIdx) => {
          const vs = s * (ohV - sp * cosT + dvRoofScrew);
          const zs = zDrip + sp * sinT + dzScrew;
          const isEdgeRow = (pIdx === 0 || pIdx === purlinStations.length - 1);
          const stepHere = isEdgeRow ? 1 : ribStepR;
          for (let r = 0; r < nRibs; r += stepHere) {
            const rawOff = IN(1.25) + r * STD.STEEL_RIB_OC;
            if (rawOff > rawW - 0.04) break;
            const us = uA + (rawOff / rawW) * (uB - uA);
            sSeq++;
            const wp = xf(us, vs, zs);
            emitFastener(wp[0], wp[1], wp[2], nxR, nyR, nzR, co, si, 0, true, fGrp, sSeq, b.id, pnlId, topHex);
          }
          if (isEdgeRow && shIdx < nSheetsPerSlope) {
            sSeq++;
            const wpLap = xf(uB - IN(1.25), vs, zs);
            emitFastener(wpLap[0], wpLap[1], wpLap[2], nxR, nyR, nzR, co, si, 0, true, fGrp, sSeq, b.id, pnlId, topHex);
          }
        });
      }
    });

    // 4B. Individual Sidewall 36.0" 29-Ga Panels (or Discrete 8"-Lap Courses) + Photorealistic EPDM Wall Screws!
    const nSideSheets = Math.ceil(runL / STD.STEEL_COV_W);
    [-1, 1].forEach(s => {
      const sTag = s < 0 ? "S" : "N", sWord = s < 0 ? "South" : "North";
      const vWallP = s * (hV + dOutPanel), vWallS = s * (hV + dOutScrew);
      const nxW = -s * si, nyW = s * co;
      const zPanelTop = b.curtain ? b.curtain[0] : b.eave;
      if (isSteelWall) {
        let wIdx = 0;
        const ribStepW = (runL > 110) ? 2 : 1;
        for (let u0 = -hU; u0 < hU - 0.05; u0 += STD.STEEL_COV_W) {
          wIdx++;
          const rawW = Math.min(STD.STEEL_COV_W, hU - u0);
          const uMidExp = (u0 + rawW * 0.5) * uSpread;
          const halfS = Math.max(0.22, rawW * 0.5 - 0.05 * t);
          const uA = uMidExp - halfS, uB = uMidExp + halfS;
          const wPnlId = `${b.id}::WALL-${sTag}-${wIdx}`;
          const nRibs = Math.max(1, Math.floor((rawW + 0.05) / STD.STEEL_RIB_OC));
          const gRows = Math.floor((zPanelTop - stemH) / STD.GIRT_OC) + 1;
          const wMeta = {
            partId: wPnlId, parentId: b.id, cat: "WALL_PANEL",
            name: `${b.label} ${sWord} Sidewall Sheet-Metal Panel ${sTag}-${wIdx} (of ${nSideSheets})`,
            code: "29-Ga Ag-Panel Vertical Wall Cladding · 36.0\" Net Coverage",
            dims: `${fmtArchFtIn(rawW, false)} Net × ${fmtArchFtIn(zPanelTop - stemH, false)} Height · 4 Major 3/4" Ribs @ 9.0" O.C.`,
            mat: "29-Ga Grade 80 Painted Galvanized Steel",
            fasteners: `${gRows * nRibs} × #10-14 × 1-1/2" EPDM Hex Wood-Grip Screws into 2×6 Wall Girts @ 24.0" O.C.`
          };
          const wHex = shadeAlt(b.wall, wIdx % 2 === 1);
          if (s < 0) {
            mb.addPitchedSheet3D(wMeta, xf(uA, vWallP, stemH), xf(uB, vWallP, stemH), xf(uB, vWallP, zPanelTop), xf(uA, vWallP, zPanelTop),
              nxW, nyW, 0, IN(0.35), rawW * STD.UV_STEEL_RIB, (zPanelTop - stemH) * STD.UV_STEEL_RIB, MAT.STEEL_RIB, wHex, "#cbd5e1", STD.STEEL_RIB_OC, 10);
          } else {
            mb.addPitchedSheet3D(wMeta, xf(uB, vWallP, stemH), xf(uA, vWallP, stemH), xf(uA, vWallP, zPanelTop), xf(uB, vWallP, zPanelTop),
              nxW, nyW, 0, IN(0.35), rawW * STD.UV_STEEL_RIB, (zPanelTop - stemH) * STD.UV_STEEL_RIB, MAT.STEEL_RIB, wHex, "#cbd5e1", STD.STEEL_RIB_OC, 10);
          }

          const fGrp = regFastGroup(b.id, wPnlId, "SCREW_10",
            `${b.label} Wall Panel ${sTag}-${wIdx} #10×1-1/2" EPDM Screw`,
            `#10-14 × 1-1/2" Painted 1/4" Hex-Head Wood-Grip Screw + Black EPDM Rubber Sealing Washer`,
            "Galvanized Carbon Steel + Panel-Matched Baked Enamel Cap + Black EPDM Neoprene Gasket",
            `Fastens Wall Panel ${sTag}-${wIdx} into 2×6 Horizontal Wall Girt @ 24.0" O.C.`);
          let sSeq = 0;
          for (let gz = stemH + STD.LUM_2X6_W*0.5; gz <= zPanelTop + 0.05; gz += STD.GIRT_OC) {
            const zc = Math.min(zPanelTop - 0.15, gz);
            for (let r = 0; r < nRibs; r += ribStepW) {
              const rawOff = IN(1.25) + r * STD.STEEL_RIB_OC;
              if (rawOff > rawW - 0.04) break;
              const us = uA + (rawOff / rawW) * (uB - uA);
              sSeq++;
              const wp = xf(us, vWallS, zc);
              emitFastener(wp[0], wp[1], wp[2], nxW, nyW, 0, co, si, 0, true, fGrp, sSeq, b.id, wPnlId, wHex);
            }
          }
        }
        if (b.curtain) {
          uPart({
            partId: `${b.id}::CURTAIN-${sTag}`, parentId: b.id, cat: "WALL_PANEL",
            name: `${b.label} ${sWord} Insulated Daylight Sidewall Curtain Assembly`,
            code: "Agricultural Roll-Up Ventilation Curtain + Winch Pipe",
            dims: `${fmtArchFtIn(runL - 6.0, false)} × ${fmtArchFtIn(b.curtain[1] - b.curtain[0], false)} Opening`,
            mat: "Heavy-Duty Woven Polyethylene Fabric + Galvanized Conduit Roll-Bar",
            fasteners: "Aluminum Batten Strip @ 24\" O.C. + Hand-Crank Cable Winch"
          }, 0, s * (hV + dOutPanel + 1.5*t), runL - 6.0, 0.14, b.curtain[0], b.curtain[1], "#334155", MAT.CORRUGATED, 0.35, 0.6, 10);
        }
      } else {
        // Wood-Lap Sidewalls (STR-02, STR-06, STR-09): Individual Staggered 12'-0" × 8-1/4" (8.0" Exposure) 1×10 Wood Lap Boards!
        const plankLen = STD.LAP_PLANK_LEN; // 12'-0"
        const courseH  = STD.LAP_EXPOSURE;  // 8.0"
        const nLapC = Math.max(1, Math.ceil((b.eave - stemH - 0.04) / courseH));
        let lapIdx = 0;
        for (let lc = 0; lc < nLapC; lc++) {
          const cz0Raw = stemH + lc * courseH;
          const cz1Raw = Math.min(b.eave, cz0Raw + IN(8.25));
          if (cz1Raw - cz0Raw < IN(2.0)) continue;
          const dzBoard = (lc - (nLapC - 1) * 0.5) * IN(0.95) * t;
          const cz0 = cz0Raw + dzBoard, cz1 = cz1Raw + dzBoard;
          const stagU = (lc % 3) * 4.0;
          for (let u0 = -hU - stagU; u0 < hU - 0.08; u0 += plankLen) {
            const ua = Math.max(-hU, u0), ub = Math.min(hU, u0 + plankLen);
            const rawW = ub - ua;
            if (rawW < 0.35) continue;
            // Skip fan-hood openings on STR-06 South eave if board is fully inside fan box
            lapIdx++;
            const uMidExp = 0.5 * (ua + ub) * (1.0 + 0.08 * t);
            const lapId = `${b.id}::WLAP-${sTag}-C${lc+1}-${lapIdx}`;
            const bHex = shadeAlt(b.wall, (lc + lapIdx) % 2 === 1);
            uPart({
              partId: lapId, parentId: b.id, cat: "WALL_PANEL",
              name: `${b.label} ${sWord} — Course #${lc+1}, Individual 1×10 Wood Lap Siding Board #${lapIdx}`,
              code: "IRC R703.3 / AWC · Individual 1×10 Bevel / Shiplap Wood Siding Board (8.0\" Exposure)",
              dims: `${fmtArchFtIn(rawW, false)} Length${rawW < plankLen - 0.1 ? " (Cut @ Corner)" : " (Full 12'-0\" Board)"} × 9.25" Nom (8.0" Exp) × 3/4"`,
              mat: "Painted Kiln-Dried Pine / Cedar Lap Board", fasteners: `${Math.max(2, Math.round(rawW / STD.STUD_OC))} × 8d (2-1/2\") HDG Ring-Shank Siding Nails @ 16.0\" O.C.`
            }, uMidExp, vWallP + s * (lc % 2) * IN(0.14), Math.max(0.22, rawW - IN(1.5)*t), STD.LAP_SIDING_PROJ, cz0, cz1, bHex, MAT.FLAT, 0.25, 0.50, 10);

            if (lc % 2 === 0) {
              const fGrp = regFastGroup(b.id, lapId, "NAIL_8D", `${b.label} ${sWord} C${lc+1} Board #${lapIdx} 8d Nail`,
                "0.131\" × 2-1/2\" (8d) Hot-Dip Galvanized Ring-Shank Siding Nail", "ASTM A153 HDG Steel", `Fastens Board #${lapIdx} through 7/16\" OSB into Stud/Girt`);
              let nSeq = 0;
              const curLapW = Math.max(0.22, rawW - IN(1.5)*t);
              for (let du = -rawW*0.42; du <= rawW*0.42 + 1e-6; du += STD.STUD_OC * 2) {
                nSeq++;
                const us = uMidExp + (du / rawW) * curLapW;
                const wp = xf(us, vWallS, cz1 - IN(1.0));
                emitFastener(wp[0], wp[1], wp[2], nxW, nyW, 0, co, si, 0, false, fGrp, nSeq, b.id, lapId);
              }
            }
          }
        }
      }
    });

    // 4C. Individual Gable-End Miter-Cut 36.0" Vertical Panels + Complete Door, Hinge, Track & Trolley Hardware!
    const vSpread = 1.0 + 0.12 * t;
    [-1, 1].forEach(end => {
      const eTag = end > 0 ? "E" : "W", eWord = end > 0 ? "East" : "West";
      const uGableP = end * (hU * uSpread + dOutPanel), uGableS = end * (hU * uSpread + dOutScrew);
      const nxG = end * co, nyG = end * si;
      const doorsHere = gableDoors.filter(d => d.end === end);
      const walksHere = walkDoors.filter(w => w.end === end);

      let gShIdx = 0;
      [[-hV, 0], [0, hV]].forEach(([vStart, vEnd]) => {
        for (let va = vStart; va < vEnd - 0.04; va += STD.STEEL_COV_W) {
          const rawW = Math.min(STD.STEEL_COV_W, vEnd - va);
          const vMid = va + rawW * 0.5;
          const dHit = doorsHere.find(d => vMid > d.v0 && vMid < d.v1);
          const wHit = walksHere.find(w => Math.abs(vMid - w.v) < w.w * 0.55);
          const zBotS = dHit ? dHit.zTop : (wHit ? wHit.zTop : stemH);
          const zTopA = b.ridge - m * Math.abs(va), zTopB = b.ridge - m * Math.abs(vbClamped(va, rawW, vEnd));
          function vbClamped(a, rw, ve) { return Math.min(ve, a + rw); }
          if (Math.max(zTopA, zTopB) <= zBotS + 0.15) continue;

          gShIdx++;
          const vMidExp = vMid * vSpread, halfG = Math.max(0.20, rawW * 0.5 - 0.05 * t);
          const vA = vMidExp - halfG, vB = vMidExp + halfG;
          const gPnlId = `${b.id}::GABLE-${eTag}-${gShIdx}`;
          const gMatId = b.gMat === MAT.WOOD_RED ? MAT.WOOD_RED : MAT.STEEL_RIB;
          const gMeta = {
            partId: gPnlId, parentId: b.id, cat: "WALL_PANEL",
            name: `${b.label} ${eWord} Miter-Cut Gable Panel ${eTag}-${gShIdx}`,
            code: isSteelWall ? "29-Ga Ag-Panel · Roof-Pitch Mitered Gable Sheet (36.0\" Net)" : "Gable Cladding Section",
            dims: `${fmtArchFtIn(rawW, false)} Width × ${fmtArchFtIn(Math.max(zTopA, zTopB) - zBotS, false)} Peak Cut`,
            mat: isSteelWall ? "29-Ga Grade 80 Painted Steel" : "Painted Wood / Corrugated Gable Siding",
            fasteners: "#10-14 × 1-1/2\" EPDM Washer Screws @ 9.0\" Rib × 24.0\" Gable Girt"
          };
          const gHex = shadeAlt(b.wall, gShIdx % 2 === 1);
          const zA = Math.max(zBotS, zTopA), zB = Math.max(zBotS, zTopB);
          if (end > 0) {
            mb.addPitchedSheet3D(gMeta, xf(uGableP, vA, zBotS), xf(uGableP, vB, zBotS), xf(uGableP, vB, zB), xf(uGableP, vA, zA),
              nxG, nyG, 0, IN(0.35), rawW * STD.UV_STEEL_RIB, Math.max(zA, zB - zBotS) * STD.UV_STEEL_RIB, gMatId, gHex, "#cbd5e1", isSteelWall ? STD.STEEL_RIB_OC : 0, 10);
          } else {
            mb.addPitchedSheet3D(gMeta, xf(uGableP, vB, zBotS), xf(uGableP, vA, zBotS), xf(uGableP, vA, zA), xf(uGableP, vB, zB),
              nxG, nyG, 0, IN(0.35), rawW * STD.UV_STEEL_RIB, Math.max(zA, zB - zBotS) * STD.UV_STEEL_RIB, gMatId, gHex, "#cbd5e1", isSteelWall ? STD.STEEL_RIB_OC : 0, 10);
          }

          const fGrp = regFastGroup(b.id, gPnlId, isSteelWall ? "SCREW_10" : "NAIL_8D",
            `${b.label} Gable Panel ${eTag}-${gShIdx} Fastener`,
            isSteelWall ? `#10-14 × 1-1/2" EPDM Hex Wood-Grip Screw` : `8d HDG Ring-Shank Siding Nail`,
            "Galvanized Steel + EPDM Sealing Washer", `Fastens Gable Panel ${eTag}-${gShIdx} into 2×6 Gable Girt`);
          let sSeq = 0;
          const nRibs = Math.max(1, Math.floor((rawW + 0.05) / STD.STEEL_RIB_OC));
          for (let r = 0; r < nRibs; r++) {
            const vs = vA + IN(1.25) + r * STD.STEEL_RIB_OC * ((vB - vA) / rawW);
            const zMaxR = b.ridge - m * Math.abs(va + (r + 0.2)*STD.STEEL_RIB_OC) - 0.20;
            for (let gz = stemH + STD.LUM_2X6_W*0.5; gz <= zMaxR; gz += STD.GIRT_OC) {
              if (gz < zBotS + 0.1) continue;
              sSeq++;
              const wp = xf(uGableS, vs, gz);
              emitFastener(wp[0], wp[1], wp[2], nxG, nyG, 0, -si, co, 0, isSteelWall, fGrp, sSeq, b.id, gPnlId, gHex);
            }
          }
        }
      });

      // Clickable Walk Doors + 3 Photorealistic 4.5" 5-Knuckle Butt Hinges & Lever Lockset!
      walksHere.forEach((wd, wI) => {
        const wp = xf(end * (hU * uSpread + dOutPanel + 2.2*t), wd.v * vSpread, 0);
        emitWalkDoorWithHardware(b.id, `WALK-DOOR-${eTag}${wI+1}`, -wp[0], wp[1], effDeg + (end > 0 ? 90 : -90), wd.w, 0.35, wd.zTop, wd.hex, 1);
      });

      // Clickable Overhead Sectional Doors (4 Panels + Photorealistic 14-Ga Roller Hinges + Coiled Torsion Springs!) OR Sliding Barn Doors (Box Track + 4-Wheel Trolleys + Stay Roller!)
      const doorDeg = effDeg + (end > 0 ? 90 : -90);
      doorsHere.forEach((d, dI) => {
        if (d.kind === "open") return;
        const dW = d.v1 - d.v0, dMid = 0.5 * (d.v0 + d.v1) * vSpread;
        const uDoor = end * (hU * uSpread + dOutPanel + 3.2*t);
        if (d.kind === "sectional") {
          const nSec = 4, secH = (d.zTop - 0.35) / nSec;
          for (let sI = 0; sI < nSec; sI++) {
            const z0 = 0.35 + sI * secH + sI * 0.20 * t, z1 = z0 + secH - 0.06;
            const secId = `${b.id}::OHD-${eTag}${dI+1}-S${sI+1}`;
            uPart({
              partId: secId, parentId: b.id, cat: "DOOR",
              name: `${b.label} ${eWord} Overhead Door #${dI+1} Insulated Section #${sI+1} (of ${nSec})`,
              code: "DASMA 102 · Commercial 2\" Insulated Steel Overhead Section",
              dims: `${fmtArchFtIn(dW,false)} × ${fmtArchFtIn(secH,false)} × 2.00"`,
              mat: "24-Ga Ribbed Galvanized Steel + Polyurethane Core", fasteners: "14-Ga Graduated End Roller Hinges & Center Hinges"
            }, uDoor, dMid, IN(2.0), dW, z0, z1, d.hex, MAT.FLAT, 0.25, 0.6, 10);
            if (sI < nSec - 1) {
              [-dW*0.46, -dW*0.16, dW*0.16, dW*0.46].forEach((dv, hI) => {
                const isEnd = Math.abs(dv) > dW * 0.35;
                const hp = xf(uDoor - end * 0.85 * t, dMid + dv, 0);
                mb.addOverheadRollerHinge3D({
                  partId: `${secId}-HNG-${hI+1}`, parentId: b.id, relId: secId, cat: "HINGE",
                  name: `${b.label} Overhead Door ${isEnd ? '14-Ga End Roller Hinge + 2" Nylon 10-Ball Roller' : '14-Ga Center Panel Strap Hinge'} (Joint #${sI+1})`,
                  code: "DASMA Commercial Door Hardware · 14-Ga G90 Galvanized",
                  dims: `3.0" × 7.25" × 14-Ga${isEnd ? ' + 7/16" Stem & 2.0" Nylon Roller' : ''}`,
                  mat: "Galvanized Stamped Steel + Molded Nylon Roller", fasteners: "4 × 1/4\"-20 × 3/4\" Self-Drilling Hex Tek Screws"
                }, -hp[0], hp[1], z1, doorDeg, isEnd, dv > 0 ? 1 : -1, -1, 12);
              });
            }
          }
          const sp = xf(uDoor - end * 0.85 * t, dMid, 0);
          mb.addTorsionSpringShaft3D({
            partId: `${b.id}::OHD-${eTag}${dI+1}-SPRING`, parentId: b.id, cat: "HARDWARE",
            name: `${b.label} ${eWord} Overhead Door Dual Coiled Torsion Springs & Cable Drum Shaft`,
            code: "DASMA Commercial Counterbalance · 1\" Solid Steel Shaft",
            dims: `${fmtArchFtIn(dW + 0.6,false)} Shaft × 2.625" I.D. Coiled Springs + Cable Drums`,
            mat: "ASTM A229 Oil-Tempered Spring Wire + Cast Aluminum Cable Drums", fasteners: "3/8\" × 2-1/2\" Lag Bolts into 2×10 Spring Pad"
          }, -sp[0], sp[1], d.zTop + 0.65 + 0.6*t, doorDeg, dW + 0.5, 12);
        } else {
          // Agricultural Sliding Barn Door + Overhead 16-Ga Box Track + Two Photorealistic 4-Wheel Trolleys + Stay Roller!
          const leafId = `${b.id}::SLIDE-${eTag}${dI+1}-LEAF`;
          uPart({
            partId: leafId, parentId: b.id, cat: "DOOR",
            name: `${b.label} ${eWord} Sliding Barn Door Leaf (${fmtArchFtIn(dW,false)} × ${fmtArchFtIn(d.zTop-0.35,false)})`,
            code: "NFBA Wood/Aluminum-Frame Ribbed Steel Sliding Door",
            dims: `${fmtArchFtIn(dW,false)} Width × ${fmtArchFtIn(d.zTop-0.35,false)} Height × 3.5" Frame`,
            mat: "29-Ga Steel Cladding on 2×4 Horizontal Girt & Aluminum Vertical Stile Frame",
            fasteners: "Suspended on 2 × 4-Wheel Overhead Box-Track Trolley Hangers (600 lb Pair Rating)"
          }, uDoor, dMid, IN(3.5), dW, 0.35, d.zTop, d.hex, MAT.STEEL_RIB, STD.UV_STEEL_RIB, 0.6, 10);
          const trkLen = dW * 1.95, trkMid = dMid - dW * 0.35;
          uPart({
            partId: `${b.id}::SLIDE-${eTag}${dI+1}-TRACK`, parentId: b.id, relId: leafId, cat: "HARDWARE",
            name: `${b.label} ${eWord} 16-Ga Galvanized Enclosed Overhead Box Track`,
            code: "National / CannonBall Round/Box Sliding Door Track",
            dims: `2-1/8" × 1-3/4" × ${fmtArchFtIn(trkLen,false)} (16-Ga G90 Steel)`,
            mat: "G90 Hot-Dip Galvanized Roll-Formed Box Track", fasteners: `Face-Mount Track Brackets @ 24.0\" O.C. (3/8\" × 3\" Lag Bolts into Track Header)`
          }, uDoor + end * 0.7 * t, trkMid, IN(3.0), trkLen, d.zTop + 0.35 + 0.8*t, d.zTop + 0.68 + 0.8*t, "#cbd5e1", MAT.BRUSHED_STEEL, 0.4, 0.7, 11);
          [-dW * 0.34, dW * 0.34].forEach((dv, tI) => {
            const tp = xf(uDoor + end * 0.7 * t, dMid + dv, 0);
            mb.addSlidingTrolley3D({
              partId: `${leafId}-TROLLEY-${tI+1}`, parentId: b.id, relId: leafId, cat: "HINGE",
              name: `${b.label} 4-Wheel Ball-Bearing Sliding Door Trolley Hanger #${tI+1} (of 2)`,
              code: "Heavy-Duty Delrin/Steel 4-Wheel Box-Track Hanger + 1/2\" Threaded Pendant Bolt",
              dims: `8.5" Tandem 4-Wheel Carriage × 1/2"-13 × 9" Adjusting Bolt & Door Strap`,
              mat: "Zinc-Plated Forged Steel + Sealed Precision Bearings", fasteners: "2 × 3/8\" × 4\" Through-Bolts Clamping Top Door Rail"
            }, -tp[0], tp[1], d.zTop + 0.25 + 0.6*t, effDeg, 12);
          });
          uPart({
            partId: `${leafId}-STAY`, parentId: b.id, relId: leafId, cat: "HARDWARE",
            name: `${b.label} Heavy-Duty Adjustable Bottom Door Guide Stay Roller & Cam Latch`,
            code: "Galvanized Post-Mount Stay Roller + Center Cam Action Pull Latch",
            dims: `2-1/2" Hard-Rubber Guide Wheel on 1/4" Steel Bracket`,
            mat: "Hot-Dip Galvanized Steel + EPDM Guide Wheel", fasteners: "3 × 3/8\" × 3\" Lag Screws / Concrete Wedge Anchors"
          }, uDoor + end * 0.8 * t, dMid + dW * 0.48, IN(4.5), IN(5.0), 0.35, 1.05, "#1e293b", MAT.EPDM_RUBBER, 0.5, 0.8, 12);
        }
      });
    });

    // 5. Sectioned 10'-0" Net Die-Formed 29-Ga Ridge Cap, Corner Flashings & Gable Rake Trim!
    let rdgSec = 0;
    for (let u0 = -ohU; u0 < ohU - 0.1; u0 += 10.0) {
      rdgSec++;
      const rw = Math.min(10.0, ohU - u0);
      const uMid = (u0 + rw * 0.5) * uSpread;
      uPart({
        partId: `${b.id}::RIDGE-${rdgSec}`, parentId: b.id, cat: "TRIM",
        name: `${b.label} 14" Die-Formed Vented Steel Ridge Cap Section #${rdgSec} (10'-6" Stock)`,
        code: "29-Ga Universal Vented Ridge Cap + Profile Foam Closure Strips",
        dims: `10'-0" Net Coverage (6" Lap) × 14.0" Girth (7.0" Leg per Slope)`,
        mat: "29-Ga Grade 80 Painted Steel + Cross-Linked Polyethylene Vented Closures",
        fasteners: `28 × #12-14 × 3/4" / #10 × 2" EPDM Stitch Screws through Every 9.0" Major Rib`
      }, uMid, 0, Math.max(0.3, rw - 0.22*t), STD.RIDGE_CAP_LEG * 2.0, b.ridge + 27.6*t, b.ridge + 27.6*t + IN(2.5), shadeAlt(b.roof, rdgSec%2===1), MAT.FLAT, 0.3, 0.7, 11);
    }
    [[-1,-1,"SW"],[1,-1,"SE"],[1,1,"NE"],[-1,1,"NW"]].forEach(([su, sv, cTag]) => {
      const cu = su * (hU * uSpread + 14.8 * t), cv = sv * (hV + 14.8 * t);
      uPart({
        partId: `${b.id}::TRIM-CRN-${cTag}`, parentId: b.id, cat: "TRIM",
        name: `${b.label} ${cTag} Die-Formed 29-Ga Outside Corner Trim`,
        code: "29-Ga Post-Frame Hemmed Corner Flashing",
        dims: `5.50" × 5.50" Hemmed Legs × ${fmtArchFtIn(b.eave - stemH, false)}`,
        mat: "29-Ga Painted Galvanized Steel", fasteners: "#10 × 1-1/2\" Color-Matched EPDM Screws @ 24.0\" O.C. Both Legs"
      }, cu, cv, STD.TRIM_CORNER_LEG, STD.TRIM_CORNER_LEG, stemH, b.eave, "#f8fafc", MAT.FLAT, 0.3, 0.7, 11);
      mb.addCadLine(xf(su * hU, sv * hV, b.eave * 0.5), xf(cu, cv, b.eave * 0.5), [0.15, 0.85, 0.98, 0.75]);
    });
    mb.addCadLine(xf(0, 0, b.ridge), xf(0, 0, b.ridge + 27.6*t), [0.15, 0.85, 0.98, 0.80]);

    if (b.id === "STR-02") {
      uPart({
        partId: "STR-02::HVAC-AMANA", parentId: "STR-02", cat: "MEP",
        name: "Building 4 Amana LP Gas Forced-Air Furnace & B-Vent Flue",
        code: "Verified Top Notch Heating Inv #11776 (2026-09-30)",
        dims: "28\" × 31\" × 57\" Cabinet + 6\" Double-Wall Type-B Gas Vent",
        mat: "Heavy-Gauge Painted Steel Cabinet + Aluminized Heat Exchanger", fasteners: "Sheet-Metal Plenum Screws + Roof Storm Collar Flashing"
      }, 18.2, 16.8, 2.4, 2.6, 0.35, 5.1, "#475569", MAT.FLAT, 0.3, 0.6, 10);
    }

    // Floating 3D Exploded Layer Callout Badges (Suppressed if a single part is isolated so view stays ultra-clean!)
    if (!state.isolatedPartId) {
      const bomInfo = computeStandardAssemblyBOM(b.id);
      const screwRow = bomInfo ? bomInfo.bom.find(r => r[0].includes("#10")) : null;
      hudLabels.push(
        { id: b.id, text: "L5: Click Any 10' Ridge Cap or #10×1-1/2\" EPDM Screw!", sub: screwRow ? screwRow[1] : "@ 9.0\" Rib × 24.0\" Purlin/Girt", x: -b.cw, y: b.cn, z: b.ridge + 29.0*t + 1.2, badgeHex: "#b45309", kind: "bldg", explodeHint: true },
        { id: b.id, text: "L4: Click Any 36.0\" 29-Ga Roof or Wall Sheet!", sub: "3D 3/4\" Ribs @ 9.0\" O.C. · Fanned Out Individually", x: xf(0, -(ohV*0.55 + dvRoofPanel), 0)[0], y: xf(0, -(ohV*0.55 + dvRoofPanel), 0)[1], z: zDrip + (b.ridge-zDrip)*0.45 + dzPanel + 1.4, badgeHex: "#1d4ed8", kind: "bldg", explodeHint: true },
        { id: b.id, text: "L3: Click Any 2×4 Purlin, 2×6 Girt, Hinge or Track!", sub: "24.0\" O.C. Secondary Framing + Door Hardware", x: xf(hU*0.45, -(hV + dOutSec), 0)[0], y: xf(hU*0.45, -(hV + dOutSec), 0)[1], z: b.eave + dzPurlin*0.55, badgeHex: "#0f766e", kind: "bldg", explodeHint: true },
        { id: b.id, text: `L2: Click Any ${spanW}' Fink Truss, 20-Ga Gusset or H2.5A Clip!`, sub: "4'-0\" O.C. Trusses + Stamped Steel Hardware", x: -b.cw, y: b.cn, z: b.eave + dzTruss + 2.2, badgeHex: "#92400e", kind: "bldg", explodeHint: true },
        { id: b.id, text: "L1: Click Any 6×6 Post, 1/2\" Hex Bolt or Frost Pad!", sub: "8'-0\" O.C. Columns + Photorealistic Bolts", x: xf(-hU*0.45, -postInsetV, 0)[0], y: xf(-hU*0.45, -postInsetV, 0)[1], z: b.eave * 0.55, badgeHex: "#475569", kind: "bldg", explodeHint: true },
        { id: b.id, text: "L0: Click Any Floor Slab Bay, Vapor/XPS, Stem Wall, J-Bolt or Footing!", sub: "Saw-Cut Floor Bays + 4\" 21AA Base + -48\" Frost Footings", x: -b.cw, y: b.cn, z: -2.2*t, badgeHex: "#065f46", kind: "bldg", explodeHint: true }
      );
      if (!b.skid) {
        hudLabels.push({ id: b.id, text: "L6: Click Any Sub-Panel, EMT Conduit, Shop GFCI, Light or Hydrant!", sub: "[PHOTO-VERIFIED] + [NEC 547 PREDICTED] MEP", x: -b.cw, y: b.cn, z: b.eave + 11.2*t, badgeHex: "#7c3aed", kind: "bldg", explodeHint: true });
      }
    }
  };

  let explodedBarnSpec = null;
  barns.forEach(b => {
    if (catalogPass) {
      emitExplodedBarnAssembly(b, 0.0);
      return;
    }
    // Defer active exploded/detailed barn to the 2-pass GPU delta section so slider drag is 0 ms pure GPU!
    if (detailTarget === b.id) {
      explodedBarnSpec = b;
      return;
    }
    if (!explodeTarget && state.multiDetailSet && state.multiDetailSet.has(b.id)) {
      emitExplodedBarnAssembly(b, 0.0);
      hudLabels.push({ id: b.id, text: b.label, sub: b.sub, x: -b.cw, y: b.cn, z: b.ridge + 3.2, kind: "bldg" });
      return;
    }

    const stemH = b.skid ? 0.35 : (b.stem === MAT.CMU_BLOCK ? 2.0 : 0.85);
    // Clear Finished-Grade (EL. 0'-0") Crushed-Limestone Perimeter Drip Apron, Grade Line & Door Approach Ramps!
    emitGradePerimeterApronWN(b.cw, b.cn, b.lx, b.ly, b.deg, 2.5);
    if (b.id === "STR-05") bFeat(b, 28.8, 5.5, 6.2, 12.0, 0.01, 0.24, "#b8b0a4", 0.96, MAT.ASPHALT_GRAV, 0.22);
    else if (b.id === "STR-03") bFeat(b, 99.5, -4.0, 6.8, 16.0, 0.01, 0.24, "#b8b0a4", 0.96, MAT.ASPHALT_GRAV, 0.22);
    else if (b.id === "STR-04") [-13.5, 13.5].forEach(by => bFeat(b, 99.5, by, 6.8, 12.0, 0.01, 0.24, "#b8b0a4", 0.96, MAT.ASPHALT_GRAV, 0.22));
    else if (b.id === "STR-08") bFeat(b, 0.0, -(b.ly*0.5 + 3.5), 14.0, 6.8, 0.01, 0.24, "#b8b0a4", 0.96, MAT.ASPHALT_GRAV, 0.22);

    // 1. Subgrade Michigan 48" Frost Footings / 7.625" Actual 8" CMU Stem Wall (B.O.F. EL. -4'-0" to Stem Top)
    if (!b.skid) {
      addRotPerimeterWallsWN(b.cw, b.cn, b.lx, b.ly, -STD.FROST_MI, stemH, STD.CMU_8_THK, b.deg, "#cbd5e1", 1.0, b.id, 3, b.stem, STD.UV_CMU);
    } else {
      addRotPerimeterWallsWN(b.cw, b.cn, b.lx, b.ly, 0.0, stemH, STD.POST_6X6, b.deg, "#78350f", 1.0, b.id, 3, MAT.WOOD_RED, 0.25);
    }
    // 2. Interior Floor Slab (Exact 4.0" = STD.SLAB_4IN Concrete on Bldgs 4, 5 & 6; Dirt/Earth on Bldgs 1, 2, 3 & 7)
    mb.addRotBoxWN(b.cw, b.cn, b.lx - STD.CMU_8_THK*2, b.ly - STD.CMU_8_THK*2, 0.0, b.concFloor ? STD.SLAB_4IN : 0.14, b.deg,
      b.concFloor ? "#cbd5e1" : "#8c7a66", 1.0, 0.3, b.id, 3, b.concFloor ? MAT.CONCRETE : MAT.ASPHALT_GRAV, 0.14);

    // 3. Assembled State: True Standards-Exact Cladding + Girt Shell (ASM.BARN_CLAD_GIRT = 2.25") & Calibrated Rib UV!
    if (bMode !== "none") {
      const ba = bMode === "xray" ? 0.30 : 1.0;
      const barnShowSlopes = !(state.stripSheathing && isScopedTo(b.id)) && (bMode !== "none");
      const wUV = b.wMat === MAT.STEEL_RIB ? STD.UV_STEEL_RIB : STD.UV_LAP;
      const wThk = b.wMat === MAT.STEEL_RIB ? ASM.BARN_CLAD_GIRT : (STD.LUM_2X6_W + STD.OSB_WALL_7_16 + STD.LAP_SIDING_PROJ);
      addRotPerimeterWallsWN(b.cw, b.cn, b.lx, b.ly, stemH, b.eave, wThk, b.deg, b.wall, ba, b.id, 3, b.wMat, wUV);
      // 36.0" (3'-0") Standard Vertical Sheet-Metal Sidelap Seams along Ribbed Steel Sidewalls
      if (b.wMat === MAT.STEEL_RIB && ba > 0.85) {
        const rad = b.deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
        const seamC = [0.08, 0.11, 0.16, 0.30];
        const zS1 = b.curtain ? b.curtain[0] : b.eave;
        for (let sx = -b.lx*0.5 + STD.STEEL_COV_W; sx < b.lx*0.5 - 0.1; sx += STD.STEEL_COV_W) {
          [-b.ly*0.5 - 0.01, b.ly*0.5 + 0.01].forEach(sy => {
            mb.addCadLine([-b.cw + sx*co - sy*si, b.cn + sx*si + sy*co, stemH], [-b.cw + sx*co - sy*si, b.cn + sx*si + sy*co, zS1], seamC);
          });
        }
      }
      mb.addRotGableRoofWN(b.cw, b.cn, b.lx, b.ly, b.eave, b.ridge, b.rx, b.deg, b.roof, b.wall, ba, 0.95, MAT.STEEL_RIB, b.gMat, barnShowSlopes);

      // Enclosed Flat Ceiling Liner & Attic Access Hatch on Heated/Insulated Barns (STR-02 Bldg 4 & STR-05 Bldg 3)
      if (b.linerZ && ba > 0.8) {
        bFeat(b, -3.5, 0, b.lx - 8.2, b.ly - 1.2, b.linerZ, b.linerZ + 0.16, "#f8fafc", 1.0, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
        bFeat(b, b.lx*0.5 - 4.0,  6.5, 6.8, b.ly*0.5 - 7.1, b.linerZ, b.linerZ + 0.16, "#f8fafc", 1.0, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
        bFeat(b, b.lx*0.5 - 4.0, -6.5, 6.8, b.ly*0.5 - 7.1, b.linerZ, b.linerZ + 0.16, "#f8fafc", 1.0, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
        bFeat(b, -3.5, 0, b.lx - 8.4, b.ly - 1.6, b.linerZ + 0.17, b.linerZ + 0.42, "#fde68a", 1.0, MAT.CARPET);
        bFeat(b, b.lx*0.5 - 4.0, 0, 3.2, 4.0, b.linerZ - 0.04, b.linerZ + 0.52, "#b45309", 1.0, MAT.LUMBER_SPF);
      }

      if (b.wall.startsWith("#8") || b.wall.startsWith("#9") || b.wall.startsWith("#a")) {
        [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx,sy]) => {
          bFeat(b, sx*b.lx*0.5, sy*b.ly*0.5, STD.TRIM_CORNER_LEG, STD.TRIM_CORNER_LEG, stemH, b.eave, "#f8fafc", ba);
        });
      }

      if (b.id === "STR-02") {
        bFeat(b, 25.1, -13.0, 0.35, 3.2, 0.35, 7.1, "#f8fafc", ba);
        bFeat(b, 25.2, -13.0, 0.40, 1.8, 4.1, 6.4, "#bae6fd", ba);
        bFeat(b, 25.1,   0.0, 0.35, 10.0, 0.35, 8.33, "#ffffff", ba, MAT.SHIPLAP_DECK);
        bFeat(b, 25.1,  11.5, 0.35, 3.4, 4.2, 7.0, "#bae6fd", ba);
        bFeat(b, 25.35, 11.5, 0.85, 3.1, 2.4, 3.85, "#f1f5f9", ba, MAT.CORRUGATED);
        bFeat(b, 25.1,   0.0, 0.35, 2.6, 13.5, 16.2, "#451a03", ba, MAT.SHIPLAP_DECK);
        bFeat(b, 10.0, -20.1, 3.2, 0.35, 7.6, 9.6, "#1e293b", ba);
        bFeat(b, -8.0, -20.1, 3.2, 0.35, 7.6, 9.6, "#1e293b", ba);
        bFeat(b, 15.5,  11.8, 17.5, ASM.WALL_INT_2X4, 0.35, 11.65, "#f8fafc", ba);
        bFeat(b, 18.2,  16.8, 2.4,  2.6, 0.35, 5.1, "#475569", 1.0);
      } else if (b.id === "STR-03") {
        bFeat(b, 96.1, -4.0, 0.35, 14.0, 0.4, 10.8, "#f8fafc", ba, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
        bFeat(b, 96.3, -11.0, 0.45, 29.0, 10.8, 11.2, "#e2e8f0", ba);
        bFeat(b, 96.1, 16.5, 0.35,  3.4, 0.4,  7.2, "#f8fafc", ba);
        bFeat(b,  0.0, 26.1, 186.0, 0.35, 6.83, 11.5, "#334155", ba, MAT.CORRUGATED);
        bFeat(b,  0.0,-26.1, 186.0, 0.35, 6.83, 11.5, "#334155", ba, MAT.CORRUGATED);
      } else if (b.id === "STR-04") {
        bFeat(b, 96.1,   0.0, 0.35, 3.4, 0.4,  7.2, "#f8fafc", ba);
        [-13.5, 13.5].forEach(by => {
          bFeat(b, 96.1, by, 0.35, 10.5, 0.4,  5.2, "#f8fafc", ba, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
          bFeat(b, 96.1, by, 0.35, 10.5, 5.2, 10.4, "#1e293b", ba, MAT.TILE);
        });
        bFeat(b,  0.0, 26.1, 186.0, 0.35, 6.83, 11.5, "#334155", ba, MAT.CORRUGATED);
        bFeat(b,  0.0,-26.1, 186.0, 0.35, 6.83, 11.5, "#334155", ba, MAT.CORRUGATED);
      } else if (b.id === "STR-05") {
        bFeat(b, 25.6, 5.5, 0.35, 10.5, 0.4, 9.4, "#f8fafc", ba, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
        bFeat(b, 25.8, 0.0, 0.45, 21.0, 9.4, 9.75, "#e2e8f0", ba);
      } else if (b.id === "STR-06") {
        bFeat(b,  31.1, 0.0, 0.35, 10.0, 0.4, 10.2, "#cbd5e1", ba, MAT.CORRUGATED);
        bFeat(b,  31.3, 4.5, 0.45, 19.5, 10.2, 10.55, "#94a3b8", ba);
        bFeat(b, -31.1, 0.0, 0.35, 10.0, 0.4, 10.2, "#cbd5e1", ba, MAT.CORRUGATED);
        bFeat(b, -31.3, 4.5, 0.45, 19.5, 10.2, 10.55, "#94a3b8", ba);
        [-18.0, 0.0, 18.0].forEach(fx => bFeat(b, fx, -18.8, 3.6, 1.8, 5.2, 8.4, "#8f1d1d", ba, MAT.WOOD_RED));
      } else if (b.id === "STR-07") {
        bFeat(b, 76.6,-11.0, 0.35,  3.4, 0.4,  7.2, "#f8fafc", ba);
        bFeat(b, 76.6,  5.0, 0.35, 15.0, 0.4, 11.6, "#ffffff", ba, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
        bFeat(b, 76.8, 11.5, 0.55, 28.0, 11.6, 12.0, "#f1f5f9", ba);
        bFeat(b,  0.0,-24.1, 140.0, 0.35, 8.8, 11.8, "#475569", ba);
      } else if (b.id === "STR-08") {
        bFeat(b, -14.0, -(b.ly*0.5 + 0.1), 3.4, 0.35, 0.4, 7.2, "#f8fafc", ba);
        bFeat(b,   0.0, -(b.ly*0.5 + 0.1), 12.0,0.35, 0.4, 11.2, "#ffffff", ba, MAT.STEEL_RIB, STD.UV_STEEL_RIB);
      } else if (b.id === "STR-09") {
        bFeat(b,  8.1,  0.0, 0.40,  9.0, 0.35, 7.0, "#1e293b", ba);
      }
    }

    // 4. Full Clear-Span Wood Fink Trusses @ Exact 4'-0" O.C. & 6×6 Posts (5.50"×5.50") @ Exact 8'-0" O.C.!
    const showBarnFraming = (bMode !== "solid") || (state.stripSheathing && isScopedTo(b.id)) || state.roofXray || state.cutZ < 29.0 || state.secMode > 0 || state.navMode === "walk";
    if (showBarnFraming) {
      mb.addTrussArrayWN(b.cw, b.cn, b.lx, b.ly, b.eave, b.ridge, b.rx, b.deg, STD.TRUSS_NFBA_OC, "#e09f45", true);
      const rad = b.deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
      const xf = (lx, ly, lz) => [-b.cw + lx*co - ly*si, b.cn + lx*si + ly*co, lz];
      const postCol = [0.85, 0.48, 0.06, 0.92];
      // Post centerline offset from outer rib crest = 0.75" rib + 1.50" girt + 2.75" half-6×6 = 5.00" (0.4167')
      const pCenterOff = ASM.BARN_CLAD_GIRT + STD.POST_6X6 * 0.5;
      const runSpan = (b.rx ? b.lx : b.ly) - pCenterOff * 2.0;
      const nPosts = Math.max(1, Math.round(runSpan / STD.POST_NFBA_OC));
      for (let i = 0; i <= nPosts; i++) {
        const sc = -runSpan * 0.5 + (i / nPosts) * runSpan;
        if (b.rx) {
          mb.addLine(xf(sc, -b.ly*0.5 + pCenterOff, stemH), xf(sc, -b.ly*0.5 + pCenterOff, b.eave), postCol);
          mb.addLine(xf(sc,  b.ly*0.5 - pCenterOff, stemH), xf(sc,  b.ly*0.5 - pCenterOff, b.eave), postCol);
        } else {
          mb.addLine(xf(-b.lx*0.5 + pCenterOff, sc, stemH), xf(-b.lx*0.5 + pCenterOff, sc, b.eave), postCol);
          mb.addLine(xf( b.lx*0.5 - pCenterOff, sc, stemH), xf( b.lx*0.5 - pCenterOff, sc, b.eave), postCol);
        }
      }
    }

    hudLabels.push({ id: b.id, text: b.label, sub: b.sub, x: -b.cw, y: b.cn, z: b.ridge + 3.2, kind: "bldg" });
    if (b.linerZ) {
      hudLabels.push({ id: b.id, text: b.label + " Enclosed Attic", sub: `Liner +${Math.floor(b.linerZ)}'-${Math.round((b.linerZ%1)*12)}" · Fink Trusses @ 4' O.C.`, x: -b.cw, y: b.cn, z: b.linerZ + 2.8, maxDist: 280, badgeHex: "#b45309", kind: "room", lvlZone: "ATTIC" });
    }
  });

  // --------------------------------------------------------------------------
  // 8. SUBSURFACE & OVERHEAD INFRASTRUCTURE (EL. -5'-2" INVERT TO +27'-8" POLES)
  // --------------------------------------------------------------------------
  if (catalogPass || state.layers.waterBlue) {
    const wWell = houseWN(212.8, 592.3), wTee = houseWN(215.5, 592.3);
    const wbPipe = (pid, lbl, dimsStr, pts, r, hex, relId = null) => mb.addPipePath(pts, r, hex, "WATER-BLUE", {
      partId: pid, parentId: "WATER-BLUE", relId, cat: "SITE_UTIL", name: lbl,
      code: "Year-Round Frost-Free Subsurface Poly Water Main (EL. -4'-6\")", dims: dimsStr,
      mat: "160 PSI SIDR-7 High-Density Polyethylene (HDPE) Service Pipe", fasteners: "Stainless Barbed Insert Tees & Dual Worm-Drive Clamps"
    });
    wbPipe("WATER-BLUE::MAIN-WELL-TEE", "Blue Water Main — NW Well Vault Course-3 West Exit to Courtyard Manifold Tee", "1.0\" HDPE @ EL. -5'-10\" -> -4'-6\"", [[wWell[0], wWell[1], -5.85], [wTee[0], wTee[1], -4.5]], 0.32, "#2563eb");
    wbPipe("WATER-BLUE::MAIN-WEST-TRUNK", "Blue Water Main — West Trunk (House -> Building 4 -> Building 3)", "1.0\" HDPE @ EL. -4'-6\" (~295' Run)", [[wTee[0], wTee[1], -4.5], [302,677,-4.5], [437,656,-4.5]], 0.35, "#38bdf8", "WATER-BLUE::MAIN-WELL-TEE");
    wbPipe("WATER-BLUE::MAIN-SOUTH-BARNS", "Blue Water Main — South Barn Branch (Building 4 -> Building 2 -> Building 1)", "1.0\" HDPE @ EL. -4'-6\" (~375' Run)", [[302,677,-4.5], [500,563,-4.5], [530,392,-4.5]], 0.35, "#38bdf8", "WATER-BLUE::MAIN-WEST-TRUNK");
    wbPipe("WATER-BLUE::MAIN-NORTH-TRUNK", "Blue Water Main — North Trunk (House -> Building 5 -> Building 6 Shop -> Building 7)", "1.0\" HDPE @ EL. -4'-6\" (~565' Run)", [[wTee[0], wTee[1], -4.5], [250,807,-4.5], [247,870,-4.5], [98,1108,-4.5]], 0.35, "#38bdf8", "WATER-BLUE::MAIN-WELL-TEE");

    [
      [530,392,"#22c55e","BLD-05","Building 1 (STR-03) — Winterized Nov 29","WATER-BLUE::MAIN-SOUTH-BARNS"],
      [98,1108,"#22c55e","BLD-08","Building 7 (STR-08) — Winterized Nov 29","WATER-BLUE::MAIN-NORTH-TRUNK"],
      [302,677,"#38bdf8","BLD-02","Building 4 (STR-02)","WATER-BLUE::MAIN-WEST-TRUNK"],
      [437,656,"#38bdf8","BLD-03","Building 3 (STR-05)","WATER-BLUE::MAIN-WEST-TRUNK"],
      [500,563,"#38bdf8","BLD-04","Building 2 (STR-04)","WATER-BLUE::MAIN-SOUTH-BARNS"],
      [250,807,"#38bdf8","BLD-06","Building 5 (STR-06)","WATER-BLUE::MAIN-NORTH-TRUNK"],
      [247,870,"#38bdf8","BLD-07","Building 6 Shop (STR-07)","WATER-BLUE::MAIN-NORTH-TRUNK"]
    ].forEach(([w,n,col,hTag,hDesc,mainId]) => {
      const standId = `WATER-BLUE::HYDRANT-${hTag}`;
      mb.addPipePath([[w,n,-4.5],[w,n,3.2]], 0.28, col, "WATER-BLUE", {
        partId: standId, parentId: "WATER-BLUE", relId: mainId, cat: "SITE_UTIL",
        name: `Frost-Free Yard Hydrant ${hTag} Standpipe (${hDesc})`,
        code: "ASSE 1057 Sanitary / Bury-Depth 5'-0\" Frost-Proof Yard Hydrant",
        dims: "1\" Galvanized Standpipe · Drain Valve @ -4'-6\" -> Head @ +3'-4\"",
        mat: "Galvanized Steel Standpipe + Brass Drain Plunger", fasteners: "3/4\" NPT Threaded Bronze Drain Body in Pea-Gravel Sump"
      });
      mb.addRotBoxPartWN({
        partId: `${standId}-HEAD`, parentId: "WATER-BLUE", relId: standId, cat: "HARDWARE",
        name: `Frost-Free Yard Hydrant ${hTag} Cast-Iron Cam-Lever Head & Hose Spout`,
        code: col === "#22c55e" ? "[VERIFIED WINTERIZED] Frost-Free Lever Head" : "[MAP-LOCATED] Frost-Free Lever Head",
        dims: "10.8\" × 6.0\" × 6.6\" Cast-Iron Head + 3/4\" GHT Brass Nozzle", mat: "Painted Ductile Cast Iron", fasteners: "Set-Screw & Pivot Clevis Pin"
      }, w, n, 0.90, 0.50, 3.0, 3.55, 0, col, 1, 0.6, MAT.FLAT, 0.25, 8);
    });
  }

  if (catalogPass || state.layers.waterRed) {
    const wrPipe = (pid, lbl, pts, r, hex, relId = null) => mb.addPipePath(pts, r, hex, "WATER-RED", {
      partId: pid, parentId: "WATER-RED", relId, cat: "SITE_UTIL", name: lbl,
      code: "Seasonal Shallow-Buried Rotational Pasture Water Line (EL. -2'-0\"..-2'-6\")",
      dims: "3/4\"–1\" Black Poly Pipe · Seasonal Compressed-Air Blowout Required",
      mat: "100 PSI Polyethylene Pasture Pipe", fasteners: "Barbed Poly Tees & Stainless Hose Clamps"
    });
    // South Pasture Red Network: E/W trunk in 16' Barn #1 Transfer Alley + N/S fence laterals (SP-01..SP-05)
    wrPipe("WATER-RED::SP-TRUNK-EAST", "South Pasture Red Main — Building 1 Alley Trunk & East M-66 Fence Lateral (SP-1)", [[456,368,-2.5],[456,338,-2.5],[60,330,-2.5],[60,28,-2.5]], 0.28, "#f87171");
    wrPipe("WATER-RED::SP-TRUNK-WEST", "South Pasture Red Main — West Transfer Alley Header (W=456' -> 708')", [[456,338,-2.5],[708,356,-2.5]], 0.28, "#f87171", "WATER-RED::SP-TRUNK-EAST");
    wrPipe("WATER-RED::SP-LAT-01", "South Pasture Red Lateral #1 — Paddock SP-1 Interior Line (W=225')", [[225,334,-2.5],[225,52,-2.5]], 0.26, "#f87171", "WATER-RED::SP-TRUNK-EAST");
    wrPipe("WATER-RED::SP-LAT-02", "South Pasture Red Lateral #2 — Paddock SP-1/SP-2 Fence Line (W=501')", [[501,340,-2.5],[523,34,-2.5]], 0.26, "#f87171", "WATER-RED::SP-TRUNK-WEST");
    wrPipe("WATER-RED::SP-LAT-03", "South Pasture Red Lateral #3 — Paddock SP-2/SP-3 Fence Line (W=614')", [[614,348,-2.5],[624,36,-2.5]], 0.26, "#f87171", "WATER-RED::SP-TRUNK-WEST");
    wrPipe("WATER-RED::SP-LAT-04", "South Pasture Red Lateral #4 — Paddock SP-3/SP-4/SP-5 West Line (W=708')", [[715,38,-2.5],[708,356,-2.5],[703,505,-2.5]], 0.26, "#f87171", "WATER-RED::SP-TRUNK-WEST");

    // North Pasture Red Network (Isolated): SE entry riser @ (266, 1028) -> 18' North Transfer Alley (N=1,253') -> N/S fence laterals
    wrPipe("WATER-RED::NP-TRUNK-ALLEY", "North Pasture Red Main (Isolated) — East Entry & 18' North Transfer Alley Header", [[268,1028,-2.0],[268,1253,-2.0],[886,1253,-2.0]], 0.28, "#fb7185");
    wrPipe("WATER-RED::NP-LAT-01", "North Pasture Red Lateral #1 — Paddock NP-1/NP-2 Divider (W=364')", [[364,1253,-2.0],[364,1036,-2.0]], 0.26, "#fb7185", "WATER-RED::NP-TRUNK-ALLEY");
    wrPipe("WATER-RED::NP-LAT-02", "North Pasture Red Lateral #2 — Paddock NP-3/NP-4 Spine Line (W=577')", [[578,1253,-2.0],[575,732,-2.0]], 0.26, "#fb7185", "WATER-RED::NP-TRUNK-ALLEY");
    wrPipe("WATER-RED::NP-LAT-03", "North Pasture Red Lateral #3 — Paddock NP-5/NP-6 Divider (W=781')", [[782,1253,-2.0],[780,740,-2.0]], 0.26, "#fb7185", "WATER-RED::NP-TRUNK-ALLEY");
    wrPipe("WATER-RED::NP-LAT-04", "North Pasture Red Lateral #4 — Paddock NP-6/NP-7 Divider (W=885')", [[886,1253,-2.0],[884,744,-2.0]], 0.26, "#fb7185", "WATER-RED::NP-TRUNK-ALLEY");
    wrPipe("WATER-RED::NP-RISER-SE-ENTRY", "North Pasture SE Entry Sch 40 PVC Supply Riser & Blowout Port (NP-1)", [[268,1028,-2.0],[268,1028,2.6]], 0.22, "#f8fafc", "WATER-RED::NP-TRUNK-ALLEY");
    mb.addRotBoxPartWN({
      partId: "WATER-RED::NP-RISER-POST", parentId: "WATER-RED", relId: "WATER-RED::NP-RISER-SE-ENTRY", cat: "SITE_UTIL",
      name: "North Pasture NP-1 Green Steel T-Post Riser Support Stake",
      code: "[FIELD-VERIFIED 2026-11-29] Painted Steel T-Post Riser Support", dims: "2'-0\" Guard Zone × 3'-5\" H", mat: "Painted Green Rail-Steel T-Post", fasteners: "UV-Stabilized Ties"
    }, 268.0, 1028.0, 2.0, 0.4, 0, 3.4, 0, "#16a34a", 0.9, 0.5, MAT.FLAT, 0.25, 7);
    wrPipe("WATER-RED::NP-RISER-OPEN-WEST", "North Pasture West Open 1\" Poly Standpipe Riser (Cap Pending — GAP-025)", [[886,1150,-2.0],[886,1150,2.2]], 0.22, "#fb7185", "WATER-RED::NP-LAT-04");
  }

  if (catalogPass || state.layers.septicLp) {
    // 4"×140' Drilled Water Wellhead (Geodetic W=173.1', N=611.0') + Deep EGLE Wellogic Aquifer & Clay Cap Borehole!
    const [ww, wn] = houseWN(214.6, 565.4);
    mb.addCylinderWN(ww, wn, 0.38, 0.38, -4.5, 1.85, 8, "#2563eb", 1, MAT.FLAT, "UTIL-WELL", {
      partId: "UTIL-WELL::WELLHEAD-UPPER", parentId: "UTIL-WELL", cat: "SITE_UTIL",
      name: "4\" Drilled Water Wellhead Sanitary Seal & Upper Steel Casing (+1'-10\" to -4'-6\" Pitless)",
      code: "[HDNW LAB EN26-002141 PASS] MI Well Construction Code · 4\" Steel Casing + Vermin-Proof Cap",
      dims: "4.0\" I.D. Steel Casing · +1'-10\" Cap to -4'-6\" Brass Pitless Adapter",
      mat: "ASTM A53 Grade B Galvanized/Black Steel Well Casing", fasteners: "Cast-Aluminum Sanitary Split-Seal Well Cap + Conduit Hub"
    }, 8);
    const showDeepWell = catalogPass || state.layers.xrayGround || state.cutZ < 0.5 || state.gisLens !== "off" || state.selectedId === "UTIL-WELL" || (state.selectedPart && state.selectedPart.parentId === "UTIL-WELL");
    if (showDeepWell) {
      mb.addCylinderWN(ww, wn, 0.25, 0.25, -136.0, -4.5, 8, "#1e293b", 1, MAT.FLAT, "UTIL-WELL", {
        partId: "UTIL-WELL::CASING-DEEP-136", parentId: "UTIL-WELL", relId: "UTIL-WELL::WELLHEAD-UPPER", cat: "SITE_UTIL",
        name: "4\" Deep Steel Well Casing String (-4'-6\" Pitless -> -136'-0\" Confined Aquifer)",
        code: "MI EGLE Wellogic Regional Borehole · Grouted Through 43' Glacial Clay Cap",
        dims: "4.0\" Nom Steel Casing × 131'-6\" Subsurface String", mat: "ASTM A53 Schedule 40 Steel + Bentonite Annular Grout", fasteners: "Threaded & Coupled Drive-Shoe Joints"
      }, 6);
      mb.addCylinderWN(ww, wn, 0.34, 0.34, -140.0, -136.0, 8, "#38bdf8", 1, MAT.CORRUGATED, "UTIL-WELL", {
        partId: "UTIL-WELL::SCREEN-STAINLESS-4FT", parentId: "UTIL-WELL", relId: "UTIL-WELL::CASING-DEEP-136", cat: "SITE_UTIL",
        name: "4\" × 4'-0\" Continuous-Slot 304 Stainless-Steel Aquifer Well Screen (-136' to -140')",
        code: "MI EGLE Wellogic · Slot #10/#12 Wire-Wound Stainless Screen (~12 GPM, NO3 0.58 mg/L)",
        dims: "4.0\" Nom × 4'-0\" Intake Screen (@ EL. -136' to -140')", mat: "304 Stainless Steel V-Wire Continuous-Slot Screen", fasteners: "Lead/Neoprene K-Packer Seal into Casing"
      }, 7);
      if (typeof WELLOGIC_STRATA !== "undefined") {
        WELLOGIC_STRATA.forEach((st, idx) => {
          mb.addCylinderWN(ww, wn, 4.4, 4.4, st.zBot, st.zTop, 12, st.hex, 0.32, MAT.ASPHALT_GRAV, "UTIL-WELL", {
            partId: `UTIL-WELL::STRATUM-0${idx+1}`, parentId: "UTIL-WELL", cat: "SITE_UTIL",
            name: `EGLE Wellogic Borehole Stratum #${idx+1}: ${st.name || "Pleistocene Glacial Horizon"} (${st.zTop}' to ${st.zBot}')`,
            code: "MI EGLE Wellogic Logs #05000008491 / #05000008029 / #05000006097",
            dims: `${Math.abs(st.zTop - st.zBot)}' Thickness (EL. ${st.zTop}' to ${st.zBot}')`, mat: st.desc || "Glacial Drift / Clay Till / Sand Aquifer", fasteners: "Natural Geologic Stratigraphy"
          }, 3);
        });
      }
      mb.addCylinderWN(ww, wn, 5.2, 5.2, -104.4, -103.8, 12, "#06b6d4", 0.85, MAT.FLAT, "UTIL-WELL", {
        partId: "UTIL-WELL::SWL-RING-104", parentId: "UTIL-WELL", relId: "UTIL-WELL::CASING-DEEP-136", cat: "SITE_UTIL",
        name: "Static Water Level (SWL) Piezometric Aquifer Datum Ring (EL. -104'-0\")",
        code: "MI EGLE Wellogic Piezometric Head · 32' Artesian Head Above Screen!",
        dims: "10'-5\" Dia Datum Collar @ EL. -104'-0\"", mat: "Hydrogeologic Piezometric Datum", fasteners: "Submersible Pump Submergence Zone"
      }, 5);
      hudLabels.push(
        { id: "UTIL-WELL", text: "Confining Glacial Clay Cap", sub: "-90' to -133' (43' Till Seal)", x: -ww, y: wn, z: -111.0, maxDist: 420, badgeHex: "#475569", kind: "util" },
        { id: "UTIL-WELL", text: "Confined Sand Aquifer & Screen", sub: "SWL -104' · TD -140' · NO3 0.58 mg/L", x: -ww, y: wn, z: -138.0, maxDist: 450, badgeHex: "#0284c7", kind: "util" }
      );
    }
    mb.setRigidTransform(HOUSE_XFORM);
    mb.addRotBoxPartWN({
      partId: "UTIL-SEPTIC::TANK-CONCRETE", parentId: "UTIL-SEPTIC", cat: "SITE_UTIL",
      name: "Two-Compartment Precast Concrete Septic Tank (Pumped & Verified 2026)",
      code: "[OWNER-VERIFIED] HDNW File #70787 · Two-Chamber Precast Concrete Septic Tank",
      dims: "12'-0\" × 6'-0\" × 4'-5\" Depth (Invert EL. -5'-2\")", mat: "4,500 PSI Precast Reinforced Concrete + Bituminous Seal", fasteners: "Mastic Tongue-and-Groove Mid-Seam"
    }, HW(223.0), HN(576.5), 12.0, 6.0, -5.2, -0.8, 0, "#10b981", 0.88, 0.6, MAT.CONCRETE, 0.2, 6);
    mb.addRotBoxPartWN({
      partId: "UTIL-SEPTIC::TANK-BAFFLE", parentId: "UTIL-SEPTIC", relId: "UTIL-SEPTIC::TANK-CONCRETE", cat: "SITE_UTIL",
      name: "Septic Tank Internal Primary/Secondary Scum-Retention Concrete Baffle Wall",
      code: "HDNW Sanitary Code · 2/3 Primary Settling / 1/3 Secondary Clarifier Partition",
      dims: "5'-10\" Wide × 4'-2\" High × 5\" Thick", mat: "Precast Concrete Baffle Wall w/ Flow Slot", fasteners: "Monolithic / Grouted Tank Partition"
    }, HW(225.0), HN(576.5), 0.4, 5.8, -5.1, -0.9, 0, "#065f46", 1, 0.5, MAT.CONCRETE, 0.25, 7);
    mb.addCylinderWN(HW(219.9), HN(576.5), 0.95, 0.95, -0.8, 0.22, 10, "#059669", 1, MAT.FLAT, "UTIL-SEPTIC", {
      partId: "UTIL-SEPTIC::RISER-EAST-INLET", parentId: "UTIL-SEPTIC", relId: "UTIL-SEPTIC::TANK-CONCRETE", cat: "SITE_UTIL",
      name: "Septic Tank East Primary-Chamber 24\" HDPE Access Riser & Green Safety Lid",
      code: "[PHOTO/FIELD-VERIFIED] Grade-Level 24\" Ribbed HDPE Septic Cleanout Riser",
      dims: "22.8\" Dia × 12\" Riser (@ Grade EL. +0'-2\")", mat: "Green Ribbed HDPE Riser + Stainless Tamper Screws", fasteners: "Butyl Rope Seal + Cast-In Tank Ring"
    }, 8);
    mb.addCylinderWN(HW(226.8), HN(576.5), 0.95, 0.95, -0.8, 0.22, 10, "#059669", 1, MAT.FLAT, "UTIL-SEPTIC", {
      partId: "UTIL-SEPTIC::RISER-WEST-OUTLET", parentId: "UTIL-SEPTIC", relId: "UTIL-SEPTIC::TANK-CONCRETE", cat: "SITE_UTIL",
      name: "Septic Tank West Effluent-Chamber 24\" HDPE Access Riser & Outlet Filter Lid",
      code: "[PHOTO/FIELD-VERIFIED] Grade-Level 24\" Ribbed HDPE Effluent Riser",
      dims: "22.8\" Dia × 12\" Riser (@ Grade EL. +0'-2\")", mat: "Green Ribbed HDPE Riser + Stainless Tamper Screws", fasteners: "Butyl Rope Seal + Effluent Tee Access"
    }, 8);
    mb.addPipePath([[HW(222),HN(564),-2.5],[HW(222),HN(573.5),-2.5]], 0.26, "#10b981", "UTIL-SEPTIC", {
      partId: "UTIL-SEPTIC::SEWER-BUILDING-INLET", parentId: "UTIL-SEPTIC", cat: "SITE_UTIL",
      name: "4\" Schedule 40 PVC Building Sewer Main (House Foundation -> Septic Inlet Tee)",
      code: "IPC 701 / HDNW · 4\" Solid Sch 40 PVC Gravity Sewer @ 1/4\"/ft Slope",
      dims: "4.0\" Dia × 9'-6\" Run (@ EL. -2'-6\")", mat: "ASTM D1785 Schedule 40 Solid PVC", fasteners: "Solvent-Welded Bell Joints + Rubber Tank Boot"
    });
    mb.setRigidTransform(null);
    const sepOut = houseWN(224.0, 579.5), sepLbl = houseWN(223.0, 576.5), lpHouse = houseWN(212.0, 552.0);
    mb.addPipePath([[sepOut[0], sepOut[1], -2.6], [202.0, 642.0, -2.6]], 0.24, "#10b981", "UTIL-SEPTIC", {
      partId: "UTIL-SEPTIC::EFFLUENT-MAIN-DBOX", parentId: "UTIL-SEPTIC", relId: "UTIL-SEPTIC::TANK-CONCRETE", cat: "SITE_UTIL",
      name: "4\" Solid PVC Gravity Effluent Line (Septic Outlet -> NW Distribution Box)",
      code: "HDNW Sanitary Code · Tight-Line Gravity Effluent Main",
      dims: "4.0\" Sch 40 PVC × ~28' Run (@ EL. -2'-7\")", mat: "Solid Schedule 40 PVC", fasteners: "Solvent-Welded Joints + Watertight D-Box Seal"
    });
    mb.addRotBoxPartWN({
      partId: "UTIL-SEPTIC::DBOX-CONCRETE", parentId: "UTIL-SEPTIC", cat: "SITE_UTIL",
      name: "Precast Concrete 4-Outlet Septic Distribution Box (D-Box) w/ Speed-Levelers",
      code: "HDNW File #70787 · Equal-Flow Gravity Drainfield Header Box",
      dims: "3'-0\" × 3'-0\" × 1'-7\" Precast Box (@ EL. -3'-5\"..-1'-10\")", mat: "Precast Concrete + Polymer Flow Levelers", fasteners: "4 Watertight Elastomeric Outlet Seals"
    }, 202.0, 642.0, 3.0, 3.0, -3.4, -1.8, 0, "#059669", 0.95, 0.6, MAT.CONCRETE, 0.25, 6);
    [200.0, 208.0, 216.0, 224.0].forEach((lw, idx) => {
      const trId = `UTIL-SEPTIC::LEACH-TRENCH-${idx+1}`;
      mb.addRotBoxPartWN({
        partId: trId, parentId: "UTIL-SEPTIC", relId: "UTIL-SEPTIC::DBOX-CONCRETE", cat: "SITE_UTIL",
        name: `NW Septic Drainfield Washed-Stone Absorption Trench #${idx+1} (of 4)`,
        code: "HDNW Sanitary Code · 4'-0\" × 36'-0\" Washed Drain-Stone Bed in Kalkaska Sand",
        dims: "4'-0\" Wide × 36'-0\" Long × 16\" Stone Bed (@ EL. -3'-7\"..-2'-4\")", mat: "MDOT 6A Washed Crushed Stone + Geotextile Filter Fabric", fasteners: "Gravity Infiltration Bed"
      }, lw, 662.5, 4.0, 36.0, -3.6, -2.3, 0, "#34d399", 0.36, 0.25, MAT.ASPHALT_GRAV, 0.25, 4);
      mb.addPipePath([[202.0, 642.0, -2.6], [lw, 644.5, -2.6], [lw, 679.5, -2.8]], 0.20, "#f8fafc", "UTIL-SEPTIC", {
        partId: `UTIL-SEPTIC::LEACH-PIPE-${idx+1}`, parentId: "UTIL-SEPTIC", relId: trId, cat: "SITE_UTIL",
        name: `NW Septic Drainfield 4\" Perforated PVC Distribution Lateral #${idx+1}`,
        code: "ASTM D2729 · 4\" Perforated Triple-Wall PVC Leach Pipe (4:00 & 8:00 Orifices)",
        dims: "4.0\" Dia × 36'-0\" Lateral (@ 2\"/100' Grade)", mat: "Perforated White PVC Drainfield Pipe", fasteners: "Solvent Couplings + End Inspection Cap"
      });
    });

    mb.addHorizTankWN(236.5, 624.0, 9.2, 1.55, 2.1, "#f8fafc", "UTIL-LP", {
      partId: "UTIL-LP::TANK-LP01-HOUSE", parentId: "UTIL-LP", cat: "SITE_UTIL",
      name: "Propane Tank LP-01 (500-Gal ASME Horizontal Steel Tank — Serves STR-01 House)",
      code: "[PHOTO/VENDOR-VERIFIED] NFPA 58 / ASME · Blarney Castle Oil Co. (Mancelona)",
      dims: "37.2\" Dia × 9'-11\" Overall Length (500 Gal WC) on Concrete Saddles", mat: "ASME SA-612 Welded Steel Pressure Vessel + Red First-Stage Regulator Dome", fasteners: "Precast Concrete Support Blocks"
    });
    mb.addHorizTankWN(296.5, 707.0, 9.2, 1.55, 2.1, "#f8fafc", "UTIL-LP", {
      partId: "UTIL-LP::TANK-LP02-BARN4-E", parentId: "UTIL-LP", cat: "SITE_UTIL",
      name: "Propane Tank LP-02 (East Twin 500-Gal ASME Tank — North of Building 4)",
      code: "[VIDEO/VENDOR-VERIFIED] NFPA 58 / ASME · Blarney Castle Twin Manifold East Tank",
      dims: "37.2\" Dia × 9'-11\" Overall Length (500 Gal WC)", mat: "ASME Welded Steel Pressure Vessel + Regulator Dome", fasteners: "Concrete Saddle Blocks + Copper Pigtail Tee"
    });
    mb.addHorizTankWN(307.5, 707.0, 9.2, 1.55, 2.1, "#f8fafc", "UTIL-LP", {
      partId: "UTIL-LP::TANK-LP03-BARN4-W", parentId: "UTIL-LP", cat: "SITE_UTIL",
      name: "Propane Tank LP-03 (West Twin 500-Gal ASME Tank — North of Building 4)",
      code: "[VIDEO/VENDOR-VERIFIED] NFPA 58 / ASME · Blarney Castle Twin Manifold West Tank",
      dims: "37.2\" Dia × 9'-11\" Overall Length (500 Gal WC)", mat: "ASME Welded Steel Pressure Vessel + Regulator Dome", fasteners: "Concrete Saddle Blocks + Copper Pigtail Tee"
    });
    mb.addPipePath([[236.5, 624.0, -1.8], [lpHouse[0], lpHouse[1], -1.8]], 0.16, "#facc15", "UTIL-LP", {
      partId: "UTIL-LP::LINE-LP01-HOUSE", parentId: "UTIL-LP", relId: "UTIL-LP::TANK-LP01-HOUSE", cat: "SITE_UTIL",
      name: "Buried Coated Copper / CTS Poly LP Gas Yard Line (LP-01 -> House Second-Stage Regulator)",
      code: "NFPA 58 / IFGC · 10 PSI First-Stage Buried LP Gas Service @ -1'-10\"",
      dims: "1/2\" CTS Yellow PE / Coated Type-K Copper + Tracer Wire", mat: "ASTM D2513 Yellow Polyethylene / Type-K Copper", fasteners: "Anodeless Riser + Flare Fittings"
    });
    mb.addPipePath([[302.0, 707.0, -1.8], [302.0, 698.5, -1.8]], 0.16, "#facc15", "UTIL-LP", {
      partId: "UTIL-LP::LINE-LP02-03-BARN4", parentId: "UTIL-LP", relId: "UTIL-LP::TANK-LP02-BARN4-E", cat: "SITE_UTIL",
      name: "Buried LP Gas Yard Line (Twin Tanks LP-02/03 -> Building 4 Amana Furnace)",
      code: "[INVOICE-VERIFIED] Top Notch Heating Inv #11776 · NFPA 58 Buried LP Feed",
      dims: "1/2\" CTS Yellow PE / Copper (~10' Run @ -1'-10\")", mat: "Coated Copper / PE Gas Tubing", fasteners: "Twin Tank Manifold Tee + Second-Stage Regulator"
    });

    hudLabels.push(
      { id: "UTIL-WELL",   text: "4\"×140' Wellhead", sub: "HDNW PASS · NO3 0.58 mg/L", x: -ww, y: wn, z: 3.1, maxDist: 230, badgeHex: "#1d4ed8", kind: "util" },
      { id: "UTIL-SEPTIC", text: "Septic Tank (Invert -5'-2\")", sub: "North Edge of Back Deck", x: -sepLbl[0], y: sepLbl[1], z: 2.0, maxDist: 230, badgeHex: "#047857", kind: "util" },
      { id: "UTIL-SEPTIC", text: "NW Leach Field", sub: "4 Laterals · EL. -3'-6\"", x: -212.0, y: 662, z: 1.2, maxDist: 300, badgeHex: "#047857", kind: "util" },
      { id: "UTIL-LP", text: "LP-02 & LP-03", sub: "Blarney Castle · Twin 500g", x: -302.0, y: 707, z: 5.2, maxDist: 240, badgeHex: "#047857", kind: "util" }
    );
  }

  if (catalogPass || state.layers.electrical) {
    const wirePri = [0.98, 0.82, 0.12, 0.92], wireSec = [0.94, 0.74, 0.10, 0.88];
    const m66Poles = [160, 508, 790, 1026, 1295];
    m66Poles.forEach((pn, idx) => {
      const poleId = `UTIL-POWER::M66-POLE-0${idx+1}`;
      mb.addCylinderWN(-6.0, pn, 0.55, 0.42, 0, 29, 6, "#78350f", 1, MAT.WOOD_RED, "UTIL-POWER", {
        partId: poleId, parentId: "UTIL-POWER", cat: "SITE_UTIL",
        name: `Great Lakes Energy M-66 Primary Utility Pole #${idx+1} (N=${pn}')`,
        code: "NESC / ANSI O5.1 · Class-4 CCA-Treated Southern Pine Distribution Pole + Truestream Fiber",
        dims: "35' Total (29'-0\" Above Grade × 13\" Base Dia)", mat: "CCA Pressure-Treated Wood Utility Pole", fasteners: "6'-0\" Direct Earth Embedment"
      }, 6);
      mb.addRotBoxPartWN({
        partId: `${poleId}-XARM`, parentId: "UTIL-POWER", relId: poleId, cat: "SITE_UTIL",
        name: `M-66 Utility Pole #${idx+1} Treated Fir Distribution Crossarm & Porcelain Pin Insulators`,
        code: "NESC Primary 7.2/12.47 kV Crossarm Assembly", dims: "3.75\" × 4.75\" × 6'-5\" Crossarm (@ EL. +27'-6\")", mat: "Pentachlorophenol/CCA Treated Douglas Fir + Steel Braces", fasteners: "5/8\" Galvanized Machine Through-Bolt + Flat Braces"
      }, -6.0, pn, 0.6, 6.4, 27.2, 27.7, 0, "#92400e", 1, 0.5, MAT.WOOD_RED, 0.25, 7);
    });
    for (let i = 0; i < m66Poles.length - 1; i++) {
      mb.addCatenaryWire([6, m66Poles[i] - 2.4, 27.7], [6, m66Poles[i+1] - 2.4, 27.7], 2.2, wirePri, 10, {
        partId: `UTIL-POWER::M66-PRI-SPAN-${i+1}-A`, parentId: "UTIL-POWER", relId: `UTIL-POWER::M66-POLE-0${i+1}`, cat: "SITE_UTIL",
        name: `GLE M-66 7.2 kV Overhead Primary ACSR Conductor Span #${i+1} (Phase/South Pin, N=${m66Poles[i]}'->${m66Poles[i+1]}')`,
        code: "NESC Primary Overhead ACSR Distribution Conductor", dims: `${m66Poles[i+1] - m66Poles[i]}' Span · 2.2' Catenary Sag`, mat: "#2 AWG 6/1 ACSR Bare Aluminum-Steel", fasteners: "Preformed Line Tie on Pin Insulator"
      });
      mb.addCatenaryWire([6, m66Poles[i] + 2.4, 27.7], [6, m66Poles[i+1] + 2.4, 27.7], 2.2, wirePri, 10, {
        partId: `UTIL-POWER::M66-PRI-SPAN-${i+1}-N`, parentId: "UTIL-POWER", relId: `UTIL-POWER::M66-POLE-0${i+1}`, cat: "SITE_UTIL",
        name: `GLE M-66 Multi-Grounded Neutral & Truestream Fiber Messenger Span #${i+1} (N=${m66Poles[i]}'->${m66Poles[i+1]}')`,
        code: "NESC Neutral + Truestream GPON Fiber Optic Aerial Corridor", dims: `${m66Poles[i+1] - m66Poles[i]}' Span · 2.2' Sag`, mat: "ACSR Neutral + Dielectric Fiber Cable", fasteners: "Insulator Spool Clevis & Strand Clamp"
      });
    }
    // Overhead Primary along South Drive -> SW Pine Transformer Pole (W=248', N=594') -> Underground URD Lateral to MTR-01!
    mb.addCylinderWN(118.0, 522.0, 0.50, 0.38, 0, 25.5, 6, "#78350f", 1, MAT.WOOD_RED, "UTIL-POWER", {
      partId: "UTIL-POWER::POLE-SOUTH-MID", parentId: "UTIL-POWER", cat: "SITE_UTIL",
      name: "South Driveway Intermediate Overhead Tap Pole (W=118', N=522')",
      code: "GLE Primary Tap Pole (Acct #609501002 Corridor)", dims: "25'-6\" Above Grade", mat: "CCA-Treated Wood Utility Pole", fasteners: "Direct Earth Setting + Down-Guy"
    }, 6);
    mb.addCylinderWN(248.0, 594.0, 0.52, 0.40, 0, 25.0, 6, "#78350f", 1, MAT.WOOD_RED, "UTIL-POWER", {
      partId: "UTIL-POWER::POLE-SW-XFMR", parentId: "UTIL-POWER", cat: "SITE_UTIL",
      name: "House Compound SW Transformer & Underground Riser Pole (W=248', N=594')",
      code: "[PHOTO-VERIFIED] GLE Acct #609501002 Terminal Pole (Zero Overhead Drop to House!)", dims: "25'-0\" Above Grade", mat: "CCA-Treated Wood Pole", fasteners: "Direct Earth Setting + Copper Pole Ground"
    }, 6);
    mb.addCylinderWN(247.1, 594.0, 0.85, 0.85, 18.8, 22.2, 8, "#94a3b8", 1, MAT.FLAT, "UTIL-POWER", {
      partId: "UTIL-POWER::XFMR-MTR01-25KVA", parentId: "UTIL-POWER", relId: "UTIL-POWER::POLE-SW-XFMR", cat: "SITE_UTIL",
      name: "Shared Pole-Mounted 25 kVA 7200V -> 120/240V Distribution Transformer (Feeds MTR-01 & Bldgs #1–#5 Barn Pole)",
      code: "[OWNER-VERIFIED 2026-12-13] IEEE C57.12.20 · Shared GLE Acct #609501002 Transformer (House MTR-01 + Bldgs #1–#5)", dims: "20.4\" Dia × 41\" Tank (@ EL. +18'-10\"..+22'-2\")", mat: "Painted Steel Tank + Porcelain HV Bushing & Cutout Fuse", fasteners: "2 × 5/8\" Through-Bolts on Pole Cluster Hanger"
    }, 8);
    mb.addCylinderWN(247.5, 593.6, 0.14, 0.14, -2.5, 18.8, 6, "#64748b", 1, MAT.FLAT, "UTIL-POWER", {
      partId: "UTIL-POWER::RISER-URD-MTR01", parentId: "UTIL-POWER", relId: "UTIL-POWER::POLE-SW-XFMR", cat: "SITE_UTIL",
      name: "2\" Schedule 80 PVC Pole URD Service Riser Conduit (SW Transformer -> -2'-6\" Trench)",
      code: "NEC 300.5(D) · Heavy-Wall Sch 80 PVC Mechanical Protection Riser", dims: "2.0\" Dia × 21'-4\" Vertical Drop", mat: "Gray UV-Rated Schedule 80 PVC + Weatherhead", fasteners: "Galvanized Two-Hole Pole Stand-Off Straps"
    }, 7);
    mb.addCatenaryWire([6, 508, 27.5], [-118, 522, 24.8], 2.0, wirePri, 10, {
      partId: "UTIL-POWER::SPAN-SOUTH-TAP-1", parentId: "UTIL-POWER", relId: "UTIL-POWER::POLE-SOUTH-MID", cat: "SITE_UTIL",
      name: "South Driveway Overhead Primary Tap Span #1 (M-66 Pole #2 -> Mid-Drive Pole)",
      code: "NESC 7.2 kV Overhead Primary Lateral", dims: "~125' Span · 2.0' Sag", mat: "#2 ACSR Conductor", fasteners: "Dead-End Strain Insulators"
    });
    mb.addCatenaryWire([-118, 522, 24.8], [-248, 594, 24.2], 2.1, wirePri, 10, {
      partId: "UTIL-POWER::SPAN-SOUTH-TAP-2", parentId: "UTIL-POWER", relId: "UTIL-POWER::POLE-SW-XFMR", cat: "SITE_UTIL",
      name: "South Driveway Overhead Primary Tap Span #2 (Mid-Drive Pole -> SW Transformer Pole)",
      code: "NESC 7.2 kV Overhead Primary Lateral", dims: "~149' Span · 2.1' Sag", mat: "#2 ACSR Conductor", fasteners: "Dead-End Strain Insulators + Fuse Cutout"
    });
    const mtr1WN = houseWN(265.9, 545.2);
    mb.addPipePath([[247.5, 593.6, -2.5], [mtr1WN[0], mtr1WN[1], -2.5]], 0.22, "#f59e0b", "UTIL-POWER", {
      partId: "UTIL-POWER::URD-LATERAL-MTR01", parentId: "UTIL-POWER", relId: "UTIL-POWER::XFMR-MTR01-25KVA", cat: "SITE_UTIL",
      name: "Buried 200A 4/0-4/0-2/0 Aluminum URD Underground Service Lateral (SW Pole -> Garage MTR-01)",
      code: "[PHOTO-VERIFIED] NEC 310.12 · Underground Triplex USE-2 Service Lateral @ -2'-6\"",
      dims: "4/0-4/0-2/0 Al URD in 2\" PVC / Direct-Buried (~35' Trench)", mat: "XLPE Cross-Linked Polyethylene Insulated Aluminum", fasteners: "Compression Lugs at MTR-01 Meter Socket"
    });
    mb.addPipePath([[mtr1WN[0], mtr1WN[1], -2.2], [282.0, 668.0, -2.2], [418.0, 652.0, -2.2]], 0.18, "#d97706", "UTIL-POWER", {
      partId: "UTIL-POWER::FEEDER-BARNS-4-3", parentId: "UTIL-POWER", cat: "SITE_UTIL",
      name: "Direct-Buried Compound Sub-Feeder — West Branch (MTR-01 -> Building 4 -> Building 3)",
      code: "NEC Art. 547 / 300.5 · Underground USE-2 / UF-B Agricultural Sub-Feeder @ -2'-2\"",
      dims: "~255' Buried Trench @ EL. -2'-2\"", mat: "Direct-Buried USE-2 Aluminum / UF-B Copper Feeder", fasteners: "Terminated at MTR-01 Distribution & Barn Sub-Panels"
    });
    mb.addPipePath([[282.0, 668.0, -2.2], [420.0, 560.0, -2.2], [444.0, 386.0, -2.2]], 0.18, "#d97706", "UTIL-POWER", {
      partId: "UTIL-POWER::FEEDER-BARNS-2-1", parentId: "UTIL-POWER", relId: "UTIL-POWER::FEEDER-BARNS-4-3", cat: "SITE_UTIL",
      name: "Direct-Buried Compound Sub-Feeder — South Branch (Building 4 Junction -> Building 2 -> Building 1)",
      code: "NEC Art. 547 / 300.5 · Underground Agricultural Sub-Feeder @ -2'-2\"",
      dims: "~350' Buried Trench @ EL. -2'-2\"", mat: "Direct-Buried USE-2 / UF-B Feeder", fasteners: "Barn Sub-Panel Main Lugs"
    });
    mb.addPipePath([[282.0, 668.0, -2.2], [226.0, 802.0, -2.2]], 0.18, "#d97706", "UTIL-POWER", {
      partId: "UTIL-POWER::FEEDER-BARN-5", parentId: "UTIL-POWER", relId: "UTIL-POWER::FEEDER-BARNS-4-3", cat: "SITE_UTIL",
      name: "Direct-Buried Compound Sub-Feeder — MTR-01 North Branch (Building 4 -> Building 5)",
      code: "[OWNER-VERIFIED 2026-12-13] NEC Art. 547 / 300.5 · MTR-01 Shared-Xfmr Sub-Feeder to Building #5 @ -2'-2\"",
      dims: "~145' Buried Trench @ EL. -2'-2\"", mat: "Direct-Buried USE-2 / UF-B Copper Feeder", fasteners: "Terminates at Building #5 Sub-Panel (Bldgs #6 & #7 Fed by MTR-02)"
    });
    mb.addPipePath([[103.56, 1041.0, -2.2], [174.0, 862.0, -2.2]], 0.18, "#d97706", "STR-08", {
      partId: "STR-08::FEEDER-MTR02-TO-BLDG6", parentId: "STR-08", relId: "STR-08::XFMR-MTR02-15KVA", cat: "SITE_UTIL",
      name: "Direct-Buried MTR-02 Agricultural Sub-Feeder (Building #7 Meter -> Building #6 Shop STR-07)",
      code: "[OWNER-VERIFIED 2026-12-13] NEC Art. 547 / 300.5 · Dedicated MTR-02 Feeder Serving Bldgs #6 & #7 @ -2'-2\"",
      dims: "~192' Buried Trench @ EL. -2'-2\"", mat: "Direct-Buried USE-2 / Sch 40 PVC Conduit Feeder", fasteners: "100A Shop Sub-Panel Main Breaker"
    });

    mb.addCylinderWN(36.0, 1032.0, 0.52, 0.40, 0, 26.0, 6, "#78350f", 1, MAT.WOOD_RED, "STR-08", {
      partId: "STR-08::POLE-MTR02-XFMR", parentId: "STR-08", cat: "SITE_UTIL",
      name: "North Barn 7 Dedicated Transformer Pole (GLE Acct #609501003 — Bldgs #6 & #7 · W=36', N=1032')",
      code: "[OWNER + BILLING-VERIFIED 2026-12-13] Great Lakes Energy Dedicated Meter MTR-02 Pole", dims: "26'-0\" Above Grade", mat: "CCA-Treated Wood Utility Pole", fasteners: "Direct Earth Setting"
    }, 6);
    mb.addCylinderWN(35.1, 1032.0, 0.85, 0.85, 20.0, 23.2, 8, "#94a3b8", 1, MAT.FLAT, "STR-08", {
      partId: "STR-08::XFMR-MTR02-15KVA", parentId: "STR-08", relId: "STR-08::POLE-MTR02-XFMR", cat: "SITE_UTIL",
      name: "North Barn 7 Pole-Mounted 15 kVA Single-Phase Transformer (Feeds MTR-02 -> Bldgs #6 & #7)",
      code: "[OWNER-VERIFIED 2026-12-13] IEEE C57.12.20 · GLE Acct #609501003 Agricultural Transformer", dims: "20.4\" Dia × 38\" Tank (@ EL. +20'-0\"..+23'-2\")", mat: "Painted Steel Tank + HV Cutout", fasteners: "Pole Cluster Bracket"
    }, 8);
    mb.addCatenaryWire([6, 1026, 27.5], [-36, 1032, 25.0], 1.2, wirePri, 10, {
      partId: "STR-08::SPAN-PRI-MTR02", parentId: "STR-08", relId: "STR-08::POLE-MTR02-XFMR", cat: "SITE_UTIL",
      name: "North Barn 7 Overhead 7.2 kV Primary Tap Span (M-66 Pole #4 -> MTR-02 Transformer Pole)",
      code: "NESC Primary Overhead Lateral", dims: "~43' Span · 1.2' Sag", mat: "#2 ACSR Primary Conductor", fasteners: "Dead-End Strain Insulator"
    });
    mb.addCatenaryWire([-36, 1032, 22.0], [-103.56, 1041.0, 15.1], 1.5, wireSec, 10, {
      partId: "STR-08::SPAN-TRIPLEX-MTR02", parentId: "STR-08", relId: "STR-08::XFMR-MTR02-15KVA", cat: "SITE_UTIL",
      name: "North Barn 7 Overhead 120/240V Triplex Service Drop (Transformer -> MTR-02 Weatherhead +15'-2\")",
      code: "NEC 230.24 · Overhead Aluminum Triplex Service Drop", dims: "~68' Span · 1.5' Sag -> Weatherhead EL. +15'-2\"", mat: "#2 AWG Aluminum Triplex w/ ACSR Messenger", fasteners: "Service Wedge Clamps @ Pole & Barn Mast"
    });
  }

  // --------------------------------------------------------------------------
  // 8B. COMPLETE PROPERTY-WIDE 3D BUILDING MEP SYSTEMS (ASSEMBLED MODE)
  //     When detailTarget is active, MEP runs in the Dynamic GPU Delta Section!
  // --------------------------------------------------------------------------
  if (catalogPass) {
    if (typeof emitAllBuildingMEPSystems === "function") {
      emitAllBuildingMEPSystems(mb, { layers: { interiorMep: true } }, null, 0.0);
    }
    hudLabels = savedHudLabels;
    return {
      partsMap: mb.catMap,
      fastGroups: curFastGroups,
      fastCoords: new Float32Array(mb.catFastCoords),
      obbs: mb.catObbs,
      openings: mb.catOpenings
    };
  }
  if (!detailTarget && typeof emitAllBuildingMEPSystems === "function") {
    emitAllBuildingMEPSystems(mb, state, null, 0.0);
  }

  // --------------------------------------------------------------------------
  // 8C. ACTIVE PROJECT SCENARIO GEOMETRY & DIFF OVERLAY (IF NOT AS-BUILT!)
  // --------------------------------------------------------------------------
  if (!catalogPass && typeof emitActiveScenarioGeometry === "function") {
    emitActiveScenarioGeometry(mb, state);
  }

  // --------------------------------------------------------------------------
  // 9. ON-DEMAND GIS & ENGINEERING OVERLAY LENSES (Zero Clutter When Off!)
  // --------------------------------------------------------------------------
  const zSurf = (w, n, lift = 0.35) => (state.terrain3D ? sampleLidarDZ(w, n) : 0.0) + lift;

  if (state.gisLens === "topo" && typeof LIDAR_DEM !== "undefined") {
    // Live Marching-Squares 2-ft Minor & 5-ft Index Contours (NAVD88 Feet) + Storm/Snowmelt Runoff Vectors!
    const C = LIDAR_DEM.cols, R = LIDAR_DEM.rows, bm = LIDAR_DEM.bmNavd88;
    const wAt = c => LIDAR_DEM.wMax - (c / (C - 1)) * (LIDAR_DEM.wMax - LIDAR_DEM.wMin);
    const nAt = r => LIDAR_DEM.nMax - (r / (R - 1)) * (LIDAR_DEM.nMax - LIDAR_DEM.nMin);
    const elAt = (r, c) => bm + LIDAR_DEM.dz[r * C + c];

    for (let lvl = 1114; lvl <= 1144; lvl += 2) {
      const isIdx = (lvl % 10 === 0 || lvl === 1135);
      const col = isIdx ? [0.06, 0.88, 0.72, 0.95] : [0.98, 0.78, 0.18, 0.68];
      let labelPlaced = false;
      for (let r = 0; r < R - 1; r++) {
        const n0 = nAt(r), n1 = nAt(r + 1);
        if (n0 < -5 || n1 > 1365) continue;
        for (let c = 0; c < C - 1; c++) {
          const w0 = wAt(c), w1 = wAt(c + 1);
          if (w1 < -10 || w0 > 1455) continue;
          const v0 = elAt(r, c), v1 = elAt(r, c + 1), v2 = elAt(r + 1, c + 1), v3 = elAt(r + 1, c);
          const idx = (v0 >= lvl ? 8 : 0) | (v1 >= lvl ? 4 : 0) | (v2 >= lvl ? 2 : 0) | (v3 >= lvl ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          const interp = (wa, na, va, wb, nb, vb) => {
            const t = Math.max(0, Math.min(1, (lvl - va) / ((vb - va) || 1e-6)));
            const w = wa + (wb - wa) * t, n = na + (nb - na) * t;
            return [-w, n, (state.terrain3D ? (lvl - bm) : 0.0) + 0.35];
          };
          const eTop = interp(w0, n0, v0, w1, n0, v1);
          const eRt  = interp(w1, n0, v1, w1, n1, v2);
          const eBot = interp(w0, n1, v3, w1, n1, v2);
          const eLt  = interp(w0, n0, v0, w0, n1, v3);
          const emit = (pA, pB) => {
            mb.addLine(pA, pB, col);
            if (isIdx && !labelPlaced && -pA[0] > 120 && -pA[0] < 1250 && pA[1] > 150 && pA[1] < 1220) {
              labelPlaced = true;
              const rel = lvl - bm;
              hudLabels.push({ id: null, text: `${lvl}' NAVD88`, sub: `BM ${rel >= 0 ? '+' : ''}${rel.toFixed(1)}'`, x: pA[0], y: pA[1], z: pA[2] + 1.2, badgeHex: "#0f766e", kind: "util" });
            }
          };
          if (idx === 1 || idx === 14) emit(eLt, eBot);
          else if (idx === 2 || idx === 13) emit(eBot, eRt);
          else if (idx === 3 || idx === 12) emit(eLt, eRt);
          else if (idx === 4 || idx === 11) emit(eTop, eRt);
          else if (idx === 6 || idx === 9)  emit(eTop, eBot);
          else if (idx === 7 || idx === 8)  emit(eLt, eTop);
          else if (idx === 5)  { emit(eLt, eTop); emit(eBot, eRt); }
          else if (idx === 10) { emit(eTop, eRt); emit(eLt, eBot); }
        }
      }
    }
    // Downhill Snowmelt & Stormwater Runoff Gradient Arrows
    const arrowCol = [0.22, 0.68, 0.98, 0.92];
    for (let aw = 140; aw <= 1340; aw += 160) {
      for (let an = 140; an <= 1260; an += 160) {
        if (aw > 1310 && an < 340) continue;
        const dzW = (sampleLidarDZ(aw + 20, an) - sampleLidarDZ(aw - 20, an)) / 40.0;
        const dzN = (sampleLidarDZ(aw, an + 20) - sampleLidarDZ(aw, an - 20)) / 40.0;
        // Downhill direction in (W, N) is (-dzW, -dzN) -> in World (X=-W, Y=N) is (+dzW, -dzN)
        const gx = dzW, gy = -dzN, gMag = Math.hypot(gx, gy);
        if (gMag < 0.004) continue;
        const len = Math.min(48, Math.max(20, gMag * 950));
        const ux = gx / gMag, uy = gy / gMag;
        const x0 = -aw, y0 = an, x1 = x0 + ux * len, y1 = y0 + uy * len;
        const z0 = zSurf(aw, an, 0.6), z1 = zSurf(-x1, y1, 0.6);
        mb.addLine([x0, y0, z0], [x1, y1, z1], arrowCol);
        const px = -uy * 6.5, py = ux * 6.5;
        mb.addLine([x1, y1, z1], [x1 - ux * 10 + px, y1 - uy * 10 + py, z1], arrowCol);
        mb.addLine([x1, y1, z1], [x1 - ux * 10 - px, y1 - uy * 10 - py, z1], arrowCol);
      }
    }
  } else if (state.gisLens === "soil" && typeof USDA_SOILS !== "undefined") {
    // Official USDA NRCS SSURGO Soil Polygons (SrlkaB 0–6% & SrlkaD 6–18% Springlake-Kalkaska Sands)
    USDA_SOILS.forEach(s => {
      const isB = s.sym === "SrlkaB";
      const hex = isB ? "#f59e0b" : "#ea580c";
      const hitId = isB ? "GIS-SOIL-B" : "GIS-SOIL-D";
      const ring = s.poly;
      if (ring.length >= 3) {
        let cw = 0, cn = 0;
        ring.forEach(([pw, pn]) => { cw += pw; cn += pn; });
        cw /= ring.length; cn /= ring.length;
        const fillCol = hexToRgba(hex, 0.28);
        const lineCol = isB ? [0.98, 0.80, 0.15, 0.95] : [0.98, 0.45, 0.12, 0.95];
        for (let i = 0; i < ring.length - 1; i++) {
          const [wA, nA] = ring[i], [wB, nB] = ring[i + 1];
          mb.addTri([-cw, cn, zSurf(cw, cn, 0.28)], [-wA, nA, zSurf(wA, nA, 0.28)], [-wB, nB, zSurf(wB, nB, 0.28)], fillCol, null, MAT.FLAT);
          mb.addLine([-wA, nA, zSurf(wA, nA, 0.45)], [-wB, nB, zSurf(wB, nB, 0.45)], lineCol);
        }
        pickBoxes.push({ id: hitId, cx: -cw, cy: cn, hx: isB ? 420 : 280, hy: 480, rad: 0, z0: -1, z1: 1.2, prio: 1 });
        hudLabels.push({
          id: hitId,
          text: `USDA [${s.sym}] ${isB ? "0–6% Sands (~31.4 ac)" : "6–18% Sands (~12.8 ac)"}`,
          sub: `Hyd Grp ${s.hyd} · Bsmt: ${s.bsmt} · Septic: ${s.septic}`,
          x: -(isB ? 480 : 1140), y: isB ? 760 : 880, z: 4.0, badgeHex: isB ? "#b45309" : "#9a3412", kind: "bldg"
        });
      }
    });
  } else if (state.gisLens === "legal") {
    // 1. Recorded 200-ft Oil & Gas No-Drill Exclusion Rings around House & Buildings 1–7 (Liber 380 P.0945)
    const [hcw, hcn] = houseWN(215.0, 568.0);
    const protectedCenters = [
      [hcw, hcn, "House 200' No-Drill"], [536.0, 392.0, null], [512.0, 564.5, null], [440.5, 656.5, null],
      [304.5, 678.5, null], [254.0, 808.5, null], [247.2, 870.0, null], [97.8, 1113.5, "Bldg 7 200' No-Drill"]
    ];
    protectedCenters.forEach(([cw, cn, lbl]) => {
      const segs = 40, r = 200.0;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
        const w0 = cw + r * Math.cos(a0), n0 = cn + r * Math.sin(a0);
        const w1 = cw + r * Math.cos(a1), n1 = cn + r * Math.sin(a1);
        mb.addLine([-w0, n0, 0.55], [-w1, n1, 0.55], [0.98, 0.65, 0.08, 0.90]);
        if (i % 2 === 0) mb.addTri([-cw, cn, 0.22], [-w0, n0, 0.22], [-w1, n1, 0.22], [0.96, 0.62, 0.05, 0.09], null, MAT.FLAT);
      }
      if (lbl) hudLabels.push({ id: "GIS-MINERAL", text: lbl, sub: "Liber 380 P.0945 Exclusion", x: -cw, y: cn + 195, z: 3.0, badgeHex: "#b45309", kind: "util" });
    });

    // 2. Designated Lease Pipeline / Flowline Corridor (West of Barns -> North to N-S 1/4 Line -> Wetzel Lake Rd)
    const flowPts = [[362.8, -15.6], [705, 115], [705, 1340], [1310, 1340], [1320, 1650]];
    mb.addRibbonWN(flowPts, 10.0, 0.26, "#a855f7", 0.35, MAT.FLAT);
    for (let i = 0; i < flowPts.length - 1; i++) {
      mb.addLine([-flowPts[i][0], flowPts[i][1], 0.65], [-flowPts[i+1][0], flowPts[i+1][1], 0.65], [0.85, 0.45, 0.98, 0.95]);
    }
    hudLabels.push({ id: "GIS-MINERAL", text: "Designated Flowline Corridor", sub: "West of Barns -> 1/4 Line -> Wetzel Rd", x: -705, y: 820, z: 4.0, badgeHex: "#7e22ce", kind: "util" });

    // 3. MDOT S M-66 ROW Band & Mancelona Twp 50' Front / 25' Side-Rear Zoning Setback Envelope
    mb.addBoxWN(-66, 0, 0, 1350, 0.12, 0.24, "#ef4444", 0.22, 0, "GIS-MINERAL", 1);
    const sb = [[50,25],[50,1325],[1425,1325],[1425,355],[1295,355],[1295,25],[50,25]];
    for (let i = 0; i < sb.length - 1; i++) mb.addLine([-sb[i][0], sb[i][1], 0.48], [-sb[i+1][0], sb[i+1][1], 0.48], [0.22, 0.88, 0.98, 0.88]);
    hudLabels.push({ id: "GIS-MINERAL", text: "MDOT S M-66 ROW + 50' Setback", sub: "Twp Zoning Envelope", x: -50, y: 960, z: 3.0, badgeHex: "#0369a1", kind: "util" });

    // 4. Producing Antrim Shale Gas Wellhead Pad: Permit #47073 GREEN RIVER B4-8 (W=362.8', N=-15.6')!
    if (typeof EGLE_GAS_WELLS !== "undefined") {
      EGLE_GAS_WELLS.forEach(gw => {
        mb.addBoxWN(gw.w - 32, gw.w + 32, gw.n - 26, gw.n + 26, 0.02, 0.30, "#d6cfc2", 0.92, 0.5, "GIS-MINERAL", 5, MAT.ASPHALT_GRAV);
        mb.addCylinderWN(gw.w, gw.n, 1.4, 0.9, 0.3, 7.5, 8, "#16a34a", 1.0, MAT.FLAT, "GIS-MINERAL");
        mb.addBoxWN(gw.w - 8, gw.w - 3, gw.n - 3, gw.n + 3, 0.3, 4.8, "#475569", 1.0, 0.6, "GIS-MINERAL", 5);
        hudLabels.push({ id: "GIS-MINERAL", text: `${gw.name} (#${gw.permit})`, sub: `${gw.unit} · RI 0.0003776`, x: -gw.w, y: gw.n, z: 10.5, badgeHex: "#15803d", kind: "bldg" });
      });
      // Access drive off S M-66 to Green River B4-8 well pad
      mb.addRibbonWN([[-18, -15], [362.8, -15.6]], 7.0, 0.05, "#c7bfb0", 0.85, MAT.ASPHALT_GRAV);
    }
  } else if (state.gisLens === "climate") {
    // 1. Prevailing WNW (290°) Lake-Effect Winter Wind Streamlines across Red Pine Windbreak & Compound
    const windCol = [0.38, 0.82, 0.98, 0.90];
    for (let wn = 280; wn <= 1180; wn += 180) {
      const x0 = -1260, y0 = wn + 140, x1 = -140, y1 = wn - 240;
      mb.addLine([x0, y0, 26], [x1, y1, 22], windCol);
      mb.addLine([x1, y1, 22], [x1 - 24, y1 + 18, 22], windCol);
      mb.addLine([x1, y1, 22], [x1 - 28, y1 - 4, 22], windCol);
    }
    hudLabels.push({ id: "LAND-PINES", text: "Prevailing WNW (290°) Lake-Effect Wind", sub: "6.5-Ac Red Pines Shield SW Compound", x: -1085, y: 520, z: 70, badgeHex: "#0284c7", kind: "util" });

    // 2. Leeward 70 psf Antrim County Roof & Gable Snow-Drift Accumulation Zones (East/SE Eaves)
    mb.addRotBoxWN(275.0, 677.0, 9.0, 38.0, 0.2, 3.6, -3.4, "#bae6fd", 0.42, 0.3, "STR-02", 2);
    mb.addRotBoxWN(435.0, 386.0, 12.0, 48.0, 0.2, 4.2, -6.2, "#bae6fd", 0.42, 0.3, "STR-03", 2);
    mb.addRotBoxWN(411.0, 559.0, 12.0, 48.0, 0.2, 4.2, -5.7, "#bae6fd", 0.42, 0.3, "STR-04", 2);
    mb.addRotBoxWN(166.5, 868.0, 11.0, 44.0, 0.2, 4.2, -4.5, "#bae6fd", 0.42, 0.3, "STR-07", 2);
    mb.setRigidTransform(HOUSE_XFORM);
    mb.addBoxWN(HW(242.0), HW(265.0), HN(536.0), HN(543.0), 0.2, 3.2, "#bae6fd", 0.45, 0.3, "RM-GARAGE", 2);
    mb.setRigidTransform(null);
    const garSnowLbl = houseXY(-HW(253.5), HN(538.0));
    hudLabels.push({ id: "RM-GARAGE", text: "70 psf Snow-Drift Zone", sub: "South Garage Dual Bays", x: garSnowLbl[0], y: garSnowLbl[1], z: 4.8, maxDist: 380, badgeHex: "#0369a1", kind: "util" });

    // 3. Mancelona (44.93°N) Summer Solstice (68.5° Alt) & Winter Solstice (21.6° Alt) 3D Solar Arcs
    const cxS = -280, cyS = 660, rS = 250;
    [[23.44, [0.98, 0.75, 0.12, 0.95], "Summer Solstice (68.5° Noon)"], [-23.44, [0.98, 0.45, 0.18, 0.90], "Winter Solstice (21.6° Noon)"]].forEach(([decDeg, sCol, sLbl]) => {
      const latR = 44.93 * Math.PI / 180, decR = decDeg * Math.PI / 180;
      let prev = null;
      for (let h = 5.5; h <= 21.5; h += 0.35) {
        const H = (h - 13.65) * 15 * Math.PI / 180;
        const sinA = Math.sin(latR)*Math.sin(decR) + Math.cos(latR)*Math.cos(decR)*Math.cos(H);
        if (sinA <= 0.01) continue;
        const alt = Math.asin(sinA);
        const sx = -Math.cos(decR) * Math.sin(H), sy = Math.sin(decR)*Math.cos(latR) - Math.cos(decR)*Math.sin(latR)*Math.cos(H);
        const hl = Math.hypot(sx, sy) || 1;
        const pt = [cxS + (sx/hl)*Math.cos(alt)*rS, cyS + (sy/hl)*Math.cos(alt)*rS, Math.sin(alt)*rS];
        if (prev) mb.addLine(prev, pt, sCol);
        prev = pt;
      }
      const noonAlt = (90 - 44.93 + decDeg) * Math.PI / 180;
      hudLabels.push({ id: null, text: sLbl, sub: "44.93° N Solar Path", x: cxS, y: cyS - Math.cos(noonAlt)*rS, z: Math.sin(noonAlt)*rS + 4, badgeHex: "#b45309", kind: "util" });
    });

    // 4. Unshaded South-Slope Rooftop Solar PV Array Envelopes (187 kW DC / ~229 MWh/yr Total!)
    [
      { id:"STR-03", cw:536.0, cn:392.0, lx:182, ly:21, deg:-6.2, zE:12.4, zR:20.3, kw:"62 kW PV · ~76 MWh/yr" },
      { id:"STR-04", cw:512.0, cn:564.5, lx:182, ly:21, deg:-5.7, zE:12.4, zR:20.3, kw:"62 kW PV · ~76 MWh/yr" },
      { id:"STR-02", cw:304.5, cn:678.5, lx:45,  ly:16, deg:-3.4, zE:12.4, zR:18.3, kw:"15 kW PV · ~18 MWh/yr" },
      { id:"STR-07", cw:247.2, cn:870.0, lx:142, ly:20, deg:-4.5, zE:13.4, zR:20.8, kw:"48 kW PV · ~59 MWh/yr" }
    ].forEach(pv => {
      const rad = pv.deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
      const xf = (lx, ly, lz) => [-pv.cw + lx*co - ly*si, pv.cn + lx*si + ly*co, lz];
      const hx = pv.lx * 0.5;
      mb.addQuad(xf(-hx, -pv.ly - 1.5, pv.zE), xf(hx, -pv.ly - 1.5, pv.zE), xf(hx, -1.2, pv.zR), xf(-hx, -1.2, pv.zR), [0.10, 0.25, 0.68, 0.86], [0.55, 0.82, 0.98, 0.95], MAT.TILE, 0.55);
      hudLabels.push({ id: pv.id, text: pv.kw, sub: "Unshaded South Roof Slope", x: -pv.cw, y: pv.cn - 12, z: pv.zR + 3.5, badgeHex: "#1d4ed8", kind: "util" });
    });
  }

  // --------------------------------------------------------------------------
  // 9B. DYNAMIC GPU EXPLODE SECTION (TWO-PASS STREAMING VERTEX DELTA CAPTURE!)
  //     Captures exact per-vertex aDelta = dP/dt for the active exploded
  //     structure + MEP so scrubbing the Explode slider (1%..100%) runs 100%
  //     on the GPU at 60–120 FPS with ZERO CPU geometry rebuilds!
  // --------------------------------------------------------------------------
  let useGpuDelta = false;
  if (detailTarget) {
    const emitDynamicExplodeTarget = (tRun) => {
      explodeAmt = tRun;
      mb.setRigidTransform(null);
      if (detailTarget === "STR-11") emitPlayhouseSection();
      else if (detailTarget === "HOUSE") emitMainHouseSection();
      else if (explodedBarnSpec) {
        emitExplodedBarnAssembly(explodedBarnSpec, tRun);
        hudLabels.push({ id: explodedBarnSpec.id, text: explodedBarnSpec.label, sub: explodedBarnSpec.sub, x: -explodedBarnSpec.cw, y: explodedBarnSpec.cn, z: explodedBarnSpec.ridge + 3.2, kind: "bldg" });
      }
      if (typeof emitAllBuildingMEPSystems === "function") {
        emitAllBuildingMEPSystems(mb, state, detailTarget, tRun);
      }
      mb.setRigidTransform(null);
    };

    const t0 = 0.02, t1 = 1.00;
    const dynFastGrpStart = fastenerGroups.length;
    const dynHudStart = hudLabels.length;
    mb.markDynamicStart(t0);
    emitDynamicExplodeTarget(t0);
    const pass1HudStart = hudLabels.length;
    const dynHudCount = pass1HudStart - dynHudStart;

    fastGrpCursor = dynFastGrpStart;
    mb.beginDeltaPass(t0, t1);
    emitDynamicExplodeTarget(t1);
    useGpuDelta = mb.finishDeltaPass();

    const invDt = 1.0 / (t1 - t0);
    for (let k = 0; k < dynHudCount; k++) {
      const L0 = hudLabels[dynHudStart + k], L1 = hudLabels[pass1HudStart + k];
      if (L0 && L1) {
        L0.dx = (L1.x - L0.x) * invDt; L0.dy = (L1.y - L0.y) * invDt; L0.dz = (L1.z - L0.z) * invDt;
        L0.xBase = L0.x - t0 * L0.dx;  L0.yBase = L0.y - t0 * L0.dy;  L0.zBase = L0.z - t0 * L0.dz;
      }
    }
    hudLabels.length = pass1HudStart;
    explodeAmt = state.explodeAmt || 0.0;
  }

  // --------------------------------------------------------------------------
  // 10. UPDATE GROUND MESH BUFFER (CACHED UNLESS terrain3D CHANGES!)
  // --------------------------------------------------------------------------
  const curGroundKey = state.terrain3D ? "3d" : "flat";
  if (_lastGroundTerrainKey !== curGroundKey) {
    _lastGroundTerrainKey = curGroundKey;
    const gPos = [], gUV = [];
    if (state.terrain3D && typeof LIDAR_DEM !== "undefined") {
      const C = LIDAR_DEM.cols, R = LIDAR_DEM.rows;
      const xAt = c => -(LIDAR_DEM.wMax - (c / (C - 1)) * (LIDAR_DEM.wMax - LIDAR_DEM.wMin));
      const yAt = r => LIDAR_DEM.nMax - (r / (R - 1)) * (LIDAR_DEM.nMax - LIDAR_DEM.nMin);
      const zTerrain = (r, c) => {
        const w = -xAt(c), n = yAt(r);
        let dz = LIDAR_DEM.dz[r * C + c];
        const dHouse = Math.hypot(Math.max(0, 132 - w, w - 234), Math.max(0, 565 - n, n - 656));
        if (dHouse < 85) dz *= (dHouse / 85);
        return dz - 0.12;
      };
      for (let r = 0; r < R - 1; r++) {
        for (let c = 0; c < C - 1; c++) {
          const x0 = xAt(c), x1 = xAt(c + 1), y0 = yAt(r), y1 = yAt(r + 1);
          const z00 = zTerrain(r, c), z10 = zTerrain(r, c + 1), z11 = zTerrain(r + 1, c + 1), z01 = zTerrain(r + 1, c);
          const u0 = c / (C - 1), u1 = (c + 1) / (C - 1), v0 = r / (R - 1), v1 = (r + 1) / (R - 1);
          gPos.push(x0,y1,z01, x1,y1,z11, x1,y0,z10,  x0,y1,z01, x1,y0,z10, x0,y0,z00);
          gUV.push(u0,v1, u1,v1, u1,v0,  u0,v1, u1,v0, u0,v0);
        }
      }
    } else {
      gPos.push(-1460,-20,-0.09, 60,-20,-0.09, 60,1680,-0.09,  -1460,-20,-0.09, 60,1680,-0.09, -1460,1680,-0.09);
      gUV.push(0,1, 1,1, 1,0,  0,1, 1,0, 0,0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundPos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gPos), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.groundUV);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gUV), gl.STATIC_DRAW);
    glBufs.groundCount = gPos.length / 3;
  }

  // Zero-Copy TypedArray Subarray Uploads directly from MESH_ARENA to GPU!
  const op = MESH_ARENA.opaque, tr = MESH_ARENA.trans, cad = MESH_ARENA.cad, phys = MESH_ARENA.phys;
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaquePos);  gl.bufferData(gl.ARRAY_BUFFER, op.P.subarray(0, op.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueNorm); gl.bufferData(gl.ARRAY_BUFFER, op.N.subarray(0, op.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueCol);  gl.bufferData(gl.ARRAY_BUFFER, op.C.subarray(0, op.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueUVM);  gl.bufferData(gl.ARRAY_BUFFER, op.U.subarray(0, op.count * 3), gl.STATIC_DRAW);
  glBufs.opaqueCount = op.count;

  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transPos);   gl.bufferData(gl.ARRAY_BUFFER, tr.P.subarray(0, tr.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transNorm);  gl.bufferData(gl.ARRAY_BUFFER, tr.N.subarray(0, tr.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transCol);   gl.bufferData(gl.ARRAY_BUFFER, tr.C.subarray(0, tr.count * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transUVM);   gl.bufferData(gl.ARRAY_BUFFER, tr.U.subarray(0, tr.count * 3), gl.STATIC_DRAW);
  glBufs.transCount = tr.count;

  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.cadLinePos); gl.bufferData(gl.ARRAY_BUFFER, cad.P.subarray(0, cad.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.cadLineCol); gl.bufferData(gl.ARRAY_BUFFER, cad.C.subarray(0, cad.count * 4), gl.STATIC_DRAW);
  glBufs.cadLineCount = cad.count;

  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.physLinePos); gl.bufferData(gl.ARRAY_BUFFER, phys.P.subarray(0, phys.count * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.physLineCol); gl.bufferData(gl.ARRAY_BUFFER, phys.C.subarray(0, phys.count * 4), gl.STATIC_DRAW);
  glBufs.physLineCount = phys.count;

  glBufs.hasDelta = !!useGpuDelta;
  if (useGpuDelta) {
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueDelta);   gl.bufferData(gl.ARRAY_BUFFER, op.D.subarray(0, op.count * 3), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transDelta);    gl.bufferData(gl.ARRAY_BUFFER, tr.D.subarray(0, tr.count * 3), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.cadLineDelta);  gl.bufferData(gl.ARRAY_BUFFER, cad.D.subarray(0, cad.count * 3), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.physLineDelta); gl.bufferData(gl.ARRAY_BUFFER, phys.D.subarray(0, phys.count * 3), gl.STATIC_DRAW);
  } else if (glBufs.opaqueDelta) {
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.opaqueDelta);   gl.bufferData(gl.ARRAY_BUFFER, 0, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.transDelta);    gl.bufferData(gl.ARRAY_BUFFER, 0, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.cadLineDelta);  gl.bufferData(gl.ARRAY_BUFFER, 0, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBufs.physLineDelta); gl.bufferData(gl.ARRAY_BUFFER, 0, gl.STATIC_DRAW);
  }

  fastenerData = mb.getFastenerSubarray();
  if (typeof finalizeScenePickIndices === "function") {
    finalizeScenePickIndices(useGpuDelta ? computeExplodeSceneCacheKey() : "", state.explodeAmt || 0.0);
  }

  sceneDirty = false;
  shadowDirty = true;
}

function buildFullPropertyCatalog() {
  return rebuildScene(true);
}
