// ============================================================================
// PART 2B: COMPLETE PROPERTY-WIDE 3D MEP (MECHANICAL, ELECTRICAL, PLUMBING &
//          CONTROLS) ENGINE — ASSEMBLED + EXPLODED + CLICKABLE PER-ELEMENT!
// ============================================================================
// Zero Shortcuts Rule:
//   1. Every wire, conduit, switch, outlet, GFCI, breaker panel, meter, light
//      fixture, opener, photo-eye, thermostat, smoke/CO alarm, register, return
//      grille, exhaust fan, furnace, duct, gas line, water supply, drain, roof
//      vent stack, and hydrant visible in property photos is modeled at its
//      exact location and tagged [PHOTO-VERIFIED].
//   2. Every unphotographed room, wall, attic, basement, and outbuilding
//      (STR-01 through STR-08) includes complete code-standard predicted MEP
//      (NEC 210.52 / 210.8 / Art. 547, IRC M1502 / R314, IPC Ch. 6–9, ACCA
//      Manual D) tagged [CODE-PREDICTED] for iterative photo refinement.
//   3. ALL MEP elements render in BOTH Primary Assembled View (explode = 0%)
//      AND Exploded View (explode > 0%), with 100% 3D per-object raycasting!
// ============================================================================

function emitAllBuildingMEPSystems(mb, state, explodeTarget, explodeAmt) {
  if (state.layers.interiorMep === false) return;
  mb.setRigidTransform(HOUSE_XFORM);

  const IN = inches => inches / 12.0;

  // Helper: Emit a 3D oriented box part in BOTH Assembled and Exploded views
  const addMepBox = (meta, cw, cn, sx, sy, z0, z1, deg, hex, alpha, matId, uvS, prio, expKey, dW, dN, dZ) => {
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    mb.addRotBoxPartWN(
      meta,
      cw + dW * t,
      cn + dN * t,
      sx, sy,
      z0 + dZ * t,
      z1 + dZ * t,
      deg, hex, alpha, 0.55, matId, uvS, prio
    );
  };

  // Helper: Emit a 3D multi-segment cylindrical wire, conduit, PEX/copper water, PVC DWV, or black-iron gas run!
  const addMepRun3D = (meta, ptsWNZ, radiusFt, hex, matId, expKey, dW, dN, dZ, prio = 11) => {
    if (!ptsWNZ || ptsWNZ.length < 2) return;
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    const ea = mb.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!mb.catalogOnly && ea <= 0.002) return;
    const rgba = hexToRgba(hex, ea);
    const r = Math.max(IN(0.18), radiusFt);

    for (let i = 0; i < ptsWNZ.length - 1; i++) {
      const w0 = ptsWNZ[i][0] + dW * t,   n0 = ptsWNZ[i][1] + dN * t,   z0 = ptsWNZ[i][2] + dZ * t;
      const w1 = ptsWNZ[i+1][0] + dW * t, n1 = ptsWNZ[i+1][1] + dN * t, z1 = ptsWNZ[i+1][2] + dZ * t;
      const x0 = -w0, y0 = n0, x1 = -w1, y1 = n1;
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.02) continue;
      const ax = dx / len, ay = dy / len, az = dz / len;
      // Construct orthonormal radial basis (T, B) perpendicular to A
      let tx = -ay, ty = ax, tz = 0.0;
      let tl = Math.hypot(tx, ty, tz);
      if (tl < 1e-4) { tx = 1.0; ty = 0.0; tz = 0.0; tl = 1.0; }
      tx /= tl; ty /= tl; tz /= tl;
      const bx = ay*tz - az*ty, by = az*tx - ax*tz, bz = ax*ty - ay*tx;

      if (!mb.catalogOnly) mb.addOrientedPrism(x0, y0, z0, ax, ay, az, tx, ty, tz, bx, by, bz, r, r, -r*0.4, len + r*0.4, 6, rgba, matId, Math.max(0.5, len * 0.5), i === ptsWNZ.length - 2, i === 0);
      const cx = 0.5 * (x0 + x1), cy = 0.5 * (y0 + y1), cz = 0.5 * (z0 + z1);
      const hitR = Math.max(0.08, r * 1.6);
      mb.addPartOBB(meta, cx, cy, cz, ax, ay, az, len * 0.5, tx, ty, tz, hitR, bx, by, bz, hitR, prio);
    }
  };

  // Helper: Emit a multi-branch tree of orthogonal MEP runs sharing one clickable partId (zero cross-room jump segments!)
  const addMepBranches3D = (meta, branchesWNZ, radiusFt, hex, matId, expKey, dW, dN, dZ, prio = 11) => {
    if (!branchesWNZ) return;
    for (let b = 0; b < branchesWNZ.length; b++) {
      addMepRun3D(meta, branchesWNZ[b], radiusFt, hex, matId, expKey, dW, dN, dZ, prio);
    }
  };

  // Helper: Photorealistic 3D Wall / Ceiling Device (Switch, 2-Gang Switch, Duplex Outlet, Ceiling Outlet, GFCI, 240V, WP-GFCI, Thermostat, Opener Console)
  // normDeg: outward room-facing normal in World (X=-W, Y=N): 0 = +X (East), 90 = +Y (North), 180 = -X (West), -90 = -Y (South)
  const addWallDevice3D = (meta, wSurf, nSurf, zCtr, normDeg, kind, plateHex, expKey, dW, dN, dZ) => {
    const ea = mb.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!mb.catalogOnly && ea <= 0.002) return;
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    const rad = normDeg * Math.PI / 180, nx = Math.cos(rad), ny = Math.sin(rad);
    const w = wSurf + dW * t, n = nSurf + dN * t, z = zCtr + dZ * t;
    if (kind === "ceil_outlet") {
      // Flush ceiling-mounted receptacle w/ recessed junction box above drywall inside attic joist bay
      mb.addRotBoxPartWN(meta, w, n, IN(2.35), IN(3.85), z + IN(0.15), z + IN(2.40), normDeg, "#2563eb", 0.92, 0.45, MAT.FLAT, 0.25, 12);
      mb.addRotBoxPartWN(meta, w, n, IN(2.75), IN(4.50), z - IN(0.22), z + IN(0.05), normDeg, plateHex || "#1e293b", 1.0, 0.65, MAT.FLAT, 0.25, 13);
      if (!mb.catalogOnly && ea >= 0.16) {
        [-IN(0.88), IN(0.88)].forEach(du => {
          mb.addRotBoxWN(w + du, n, IN(0.95), IN(1.15), z - IN(0.28), z - IN(0.18), normDeg, "#0f172a", ea, 0.7, null, 3, MAT.FLAT);
        });
      }
      return;
    }
    // Convert World normal (nx, ny) -> Survey delta: dW_from_nx = -nx, dN_from_ny = +ny
    const sh = (dNorm, dLat = 0) => [w - nx*dNorm + ny*dLat, n + ny*dNorm + nx*dLat];
    const boxRot = normDeg - 90;

    let pw = IN(2.75), ph = IN(4.50), pd = IN(0.28);
    if (kind === "switch2" || kind === "outlet240") pw = IN(4.56);
    else if (kind === "thermostat_rect") { pw = IN(5.10); ph = IN(3.80); pd = IN(0.85); }
    else if (kind === "thermostat_round") { pw = IN(3.40); ph = IN(3.40); pd = IN(0.95); }
    else if (kind === "wp_gfci") { pw = IN(3.40); ph = IN(5.10); pd = IN(2.10); }
    else if (kind === "gdo_btn") { pw = IN(2.20); ph = IN(4.80); pd = IN(0.75); }

    // 1. Recessed 1-gang / 2-gang PVC or galvanized device junction box inside stud bay (visible in Garage, X-Ray & Explode!)
    if (kind !== "thermostat_rect" && kind !== "thermostat_round" && kind !== "gdo_btn" && kind !== "wp_gfci") {
      const [bw, bn] = sh(-IN(1.35), 0);
      mb.addRotBoxPartWN(meta, bw, bn, pw - IN(0.55), IN(2.50), z - ph*0.42, z + ph*0.42, boxRot, "#2563eb", 0.92, 0.45, MAT.FLAT, 0.25, 12);
    }

    // 2. Faceplate / Device Housing
    const [fw, fn] = sh(pd * 0.5, 0);
    mb.addRotBoxPartWN(meta, fw, fn, pw, pd, z - ph*0.5, z + ph*0.5, boxRot, plateHex || "#f8fafc", 1.0, 0.65, MAT.FLAT, 0.25, 13);

    // 3. Crisp Photorealistic Actuator / Receptacle / Screen Sub-Details
    if (mb.catalogOnly || ea < 0.16) return;
    if (kind === "switch1" || kind === "switch2") {
      const offs = kind === "switch2" ? [-IN(0.92), IN(0.92)] : [0.0];
      offs.forEach(lat => {
        const [tw, tn] = sh(pd + IN(0.22), lat);
        mb.addRotBoxWN(tw, tn, IN(0.42), IN(0.48), z - IN(0.45), z + IN(0.45), boxRot, plateHex === "#1e293b" ? "#334155" : "#e2e8f0", ea, 0.7, null, 3, MAT.FLAT);
      });
    } else if (kind === "outlet") {
      [-IN(0.88), IN(0.88)].forEach(dz => {
        const [ow, on] = sh(pd + IN(0.05), 0);
        mb.addRotBoxWN(ow, on, IN(1.15), IN(0.10), z + dz - IN(0.48), z + dz + IN(0.48), boxRot, "#1e293b", ea, 0.7, null, 3, MAT.FLAT);
      });
    } else if (kind === "gfci") {
      const [ow, on] = sh(pd + IN(0.06), 0);
      mb.addRotBoxWN(ow, on, IN(1.30), IN(0.12), z - IN(1.45), z + IN(1.45), boxRot, "#334155", ea, 0.6, null, 3, MAT.FLAT);
      const [rw, rn] = sh(pd + IN(0.12), -IN(0.22));
      const [tsw, tsn] = sh(pd + IN(0.12), IN(0.22));
      mb.addRotBoxWN(rw, rn, IN(0.34), IN(0.12), z - IN(0.22), z + IN(0.22), boxRot, "#dc2626", ea, 0.5, null, 3, MAT.FLAT);
      mb.addRotBoxWN(tsw, tsn, IN(0.34), IN(0.12), z - IN(0.22), z + IN(0.22), boxRot, "#0f172a", ea, 0.5, null, 3, MAT.FLAT);
    } else if (kind === "outlet240") {
      const [ow, on] = sh(pd + IN(0.10), 0);
      mb.addRotBoxWN(ow, on, IN(2.15), IN(0.20), z - IN(1.08), z + IN(1.08), boxRot, "#0f172a", ea, 0.8, null, 3, MAT.FLAT);
    } else if (kind === "thermostat_rect") {
      const [sw2, sn2] = sh(pd + IN(0.06), 0);
      mb.addRotBoxWN(sw2, sn2, IN(3.40), IN(0.10), z - IN(1.05), z + IN(1.15), boxRot, "#bae6fd", ea, 0.6, null, 3, MAT.FLAT);
    } else if (kind === "thermostat_round") {
      const [dw2, dn2] = sh(pd + IN(0.18), 0);
      mb.addRotBoxWN(dw2, dn2, IN(2.20), IN(0.32), z - IN(1.10), z + IN(1.10), boxRot, "#d97706", ea, 0.6, null, 3, MAT.BRUSHED_STEEL);
    } else if (kind === "gdo_btn") {
      const [bw2, bn2] = sh(pd + IN(0.14), 0);
      mb.addRotBoxWN(bw2, bn2, IN(1.50), IN(0.24), z - IN(1.20), z + IN(0.40), boxRot, "#ffffff", ea, 0.7, null, 3, MAT.FLAT);
      mb.addRotBoxWN(bw2, bn2, IN(0.35), IN(0.26), z + IN(1.10), z + IN(1.45), boxRot, "#ef4444", ea, 0.5, null, 3, MAT.FLAT);
    }
  };

  // Helper: Photorealistic 3D Electrical Panel / Load Center / Utility Meter Socket
  const addPanelOrMeter3D = (meta, wSurf, nSurf, zBot, zTop, widthFt, depthFt, normDeg, hex, isMeter, expKey, dW, dN, dZ) => {
    const ea = mb.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!mb.catalogOnly && ea <= 0.002) return;
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    const rad = normDeg * Math.PI / 180, nx = Math.cos(rad), ny = Math.sin(rad);
    const w = wSurf + dW * t, n = nSurf + dN * t, zb = zBot + dZ * t, zt = zTop + dZ * t;
    const sh = (dNorm, dLat = 0) => [w - nx*dNorm + ny*dLat, n + ny*dNorm + nx*dLat];
    const boxRot = normDeg - 90;

    const [cw, cn] = sh(depthFt * 0.35, 0);
    mb.addRotBoxPartWN(meta, cw, cn, widthFt, depthFt, zb, zt, boxRot, hex || "#64748b", 1.0, 0.75, MAT.BRUSHED_STEEL, 0.25, 12);
    if (mb.catalogOnly || ea < 0.16) return;
    if (isMeter) {
      // Clear glass kWh meter cylinder dome + digital dial face
      const [mw, mn] = sh(depthFt * 0.85 + IN(1.8), 0);
      const zMid = 0.5 * (zb + zt);
      mb.addOrientedPrism(-mw, mn, zMid, nx, ny, 0, -ny, nx, 0, 0, 0, 1, IN(3.1), IN(2.9), -IN(1.8), IN(2.2), 8, [0.78, 0.90, 0.98, 0.72 * ea], MAT.BRUSHED_STEEL, 0.5, true, false);
      mb.addRotBoxWN(mw, mn, IN(3.6), IN(0.4), zMid - IN(1.2), zMid + IN(1.2), boxRot, "#0f172a", ea, 0.5, null, 4, MAT.FLAT);
    } else {
      // Deadfront breaker door trim + chrome latch
      const [dw, dn] = sh(depthFt * 0.85 + IN(0.20), 0);
      mb.addRotBoxWN(dw, dn, widthFt - IN(2.2), IN(0.28), zb + IN(1.8), zt - IN(1.8), boxRot, "#475569", ea, 0.75, null, 4, MAT.BRUSHED_STEEL);
      const [lw, ln] = sh(depthFt * 0.85 + IN(0.42), widthFt * 0.30);
      mb.addRotBoxWN(lw, ln, IN(0.8), IN(0.35), 0.5*(zb+zt) - IN(1.2), 0.5*(zb+zt) + IN(1.2), boxRot, "#e2e8f0", ea, 0.8, null, 4, MAT.BRUSHED_STEEL);
    }
  };

  // Helper: Photorealistic 3D Light Fixture, Smoke/CO Detector, Exhaust Fan, or Photo-Eye
  const addFixture3D = (meta, w, n, zRef, kind, deg, expKey, dW, dN, dZ) => {
    const ea = mb.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!mb.catalogOnly && ea <= 0.002) return;
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    const cw = w + dW * t, cn = n + dN * t, cz = zRef + dZ * t;
    const drawSub = !mb.catalogOnly && ea > 0.16;

    if (kind === "can6") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(7.2), IN(7.2), cz - IN(0.45), cz + IN(7.0), deg, "#94a3b8", 1.0, 0.55, MAT.GALV_STAMP, 0.4, 12);
      if (drawSub) {
        mb.addCylinderWN(cw, cn, IN(3.6), IN(3.6), cz - IN(0.55), cz - IN(0.15), 8, "#ffffff", ea, MAT.FLAT);
        mb.addCylinderWN(cw, cn, IN(2.6), IN(2.6), cz - IN(0.62), cz - IN(0.50), 8, "#fef3c7", ea, MAT.FLAT);
      }
    } else if (kind === "dome" || kind === "globe") {
      const rCol = kind === "globe" ? IN(3.8) : IN(6.5);
      const drop = kind === "globe" ? IN(6.5) : IN(4.2);
      mb.addRotBoxPartWN(meta, cw, cn, rCol * 2.0, rCol * 2.0, cz - drop, cz + IN(3.5), deg, "#fefce8", 1.0, 0.5, MAT.FLAT, 0.3, 12);
      if (drawSub) {
        mb.addCylinderWN(cw, cn, rCol + IN(0.6), rCol + IN(0.6), cz - IN(1.2), cz, 8, "#94a3b8", ea, MAT.BRUSHED_STEEL);
        mb.addCylinderWN(cw, cn, rCol, rCol * 0.65, cz - drop, cz - IN(1.1), 8, "#fef9c3", ea, MAT.FLAT);
      }
    } else if (kind === "pendant") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(8.8), IN(8.8), cz - 2.35, cz + IN(3.2), deg, "#18181b", 1.0, 0.7, MAT.FLAT, 0.3, 12);
      if (drawSub) {
        mb.addCylinderWN(cw, cn, IN(2.5), IN(2.5), cz - IN(1.0), cz, 8, "#18181b", ea, MAT.FLAT);
        mb.addCylinderWN(cw, cn, IN(0.25), IN(0.25), cz - 1.85, cz - IN(1.0), 6, "#09090b", ea, MAT.FLAT);
        mb.addCylinderWN(cw, cn, IN(4.4), IN(2.0), cz - 2.35, cz - 1.85, 6, "#18181b", ea * 0.85, MAT.BRUSHED_STEEL);
        mb.addCylinderWN(cw, cn, IN(1.3), IN(1.1), cz - 2.25, cz - 1.90, 6, "#fde047", ea, MAT.FLAT);
      }
    } else if (kind === "wrap4") {
      mb.addRotBoxPartWN(meta, cw, cn, 4.0, IN(10.5), cz - IN(2.8), cz + IN(0.2), deg, "#f8fafc", 1.0, 0.6, MAT.FLAT, 0.3, 12);
      if (drawSub) mb.addRotBoxWN(cw, cn, 3.85, IN(9.2), cz - IN(3.0), cz - IN(2.7), deg, "#fffbeb", ea, 0.4, null, 4, MAT.FLAT);
    } else if (kind === "keyless") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(5.0), IN(5.0), cz - IN(4.8), cz + IN(3.5), deg, "#ffffff", 1.0, 0.55, MAT.FLAT, 0.3, 12);
      if (drawSub) {
        mb.addCylinderWN(cw, cn, IN(2.3), IN(2.3), cz - IN(1.4), cz, 8, "#f8fafc", ea, MAT.FLAT);
        mb.addCylinderWN(cw, cn, IN(1.4), IN(1.0), cz - IN(4.6), cz - IN(1.4), 8, "#fef08a", ea, MAT.FLAT);
      }
    } else if (kind === "smoke") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(5.4), IN(5.4), cz - IN(1.8), cz + IN(0.2), deg, "#f8fafc", 1.0, 0.55, MAT.FLAT, 0.3, 12);
      if (drawSub) {
        mb.addCylinderWN(cw, cn, IN(2.7), IN(2.5), cz - IN(1.7), cz, 8, "#ffffff", ea, MAT.FLAT);
        mb.addRotBoxWN(cw + IN(1.2), cn, IN(0.35), IN(0.35), cz - IN(1.85), cz - IN(1.65), 0, "#22c55e", ea, 0.4, null, 4, MAT.FLAT);
      }
    } else if (kind === "bath_fan") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(9.5), IN(9.5), cz - IN(0.6), cz + IN(7.2), deg, "#94a3b8", 1.0, 0.6, MAT.GALV_STAMP, 0.35, 12);
      if (drawSub) mb.addRotBoxWN(cw, cn, IN(10.5), IN(10.5), cz - IN(0.75), cz - IN(0.35), deg, "#f8fafc", ea, 0.65, null, 4, MAT.CORRUGATED, 2.0);
    } else if (kind === "vanity3") {
      mb.addRotBoxPartWN(meta, cw, cn, 2.1, IN(7.5), cz - IN(4.5), cz + IN(4.5), deg, "#1e293b", 1.0, 0.7, MAT.BRUSHED_STEEL, 0.3, 12);
      if (drawSub) {
        [-0.72, 0.0, 0.72].forEach(dx => {
          const rad = deg * Math.PI / 180;
          const lw = cw - dx * Math.cos(rad), ln = cn + dx * Math.sin(rad);
          mb.addCylinderWN(lw, ln + IN(3.0), IN(2.4), IN(1.6), cz - IN(4.2), cz + IN(0.5), 8, "#e2e8f0", 0.68 * ea, MAT.FLAT);
          mb.addCylinderWN(lw, ln + IN(3.0), IN(1.0), IN(0.8), cz - IN(3.2), cz - IN(0.5), 6, "#fde68a", ea, MAT.FLAT);
        });
      }
    } else if (kind === "sconce") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(6.5), IN(7.5), cz - IN(6.0), cz + IN(6.0), deg, "#0f172a", 1.0, 0.75, MAT.BRUSHED_STEEL, 0.3, 12);
      if (drawSub) mb.addRotBoxWN(cw, cn, IN(4.6), IN(5.2), cz - IN(3.8), cz + IN(2.4), deg, "#fef08a", 0.85 * ea, 0.5, null, 4, MAT.FLAT);
    } else if (kind === "flood2") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(13.0), IN(7.5), cz - IN(4.5), cz + IN(4.5), deg, "#e2e8f0", 1.0, 0.7, MAT.BRUSHED_STEEL, 0.3, 12);
      if (drawSub) {
        [-IN(3.6), IN(3.6)].forEach(dx => {
          const rad = deg * Math.PI / 180;
          mb.addCylinderWN(cw - dx*Math.cos(rad), cn + dx*Math.sin(rad), IN(2.4), IN(1.5), cz - IN(3.2), cz + IN(1.2), 8, "#fef08a", ea, MAT.FLAT);
        });
      }
    } else if (kind === "shop8" || kind === "vaportight") {
      const fl = kind === "shop8" ? 8.0 : 4.2;
      mb.addRotBoxPartWN(meta, cw, cn, fl, IN(7.0), cz - IN(3.4), cz, deg, "#e2e8f0", 1.0, 0.65, MAT.BRUSHED_STEEL, 0.3, 12);
      if (drawSub) mb.addRotBoxWN(cw, cn, fl - 0.15, IN(5.6), cz - IN(3.7), cz - IN(3.2), deg, "#fefce8", ea, 0.4, null, 4, MAT.FLAT);
    } else if (kind === "photoeye") {
      mb.addRotBoxPartWN(meta, cw, cn, IN(3.5), IN(4.2), cz - IN(1.6), cz + IN(1.6), deg, "#0f172a", 1.0, 0.75, MAT.FLAT, 0.3, 13);
      if (drawSub) mb.addRotBoxWN(cw, cn, IN(0.8), IN(0.8), cz - IN(0.4), cz + IN(0.4), deg, "#22c55e", ea, 0.4, null, 4, MAT.FLAT);
    }
  };

  // Helper: 3D Roof Plumbing Vent Stack, Galvanized B-Vent Furnace Flue, or Slant-Back Attic Vent
  const addRoofPenetration3D = (meta, w, n, zRoof, heightFt, kind, expKey, dZ) => {
    const ea = mb.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!mb.catalogOnly && ea <= 0.002) return;
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    const z0 = zRoof + dZ * t;
    if (kind === "turtle") {
      mb.addRotBoxPartWN(meta, w, n, 1.25, 1.25, z0, z0 + IN(5.2), 0, "#334155", 1.0, 0.7, MAT.BRUSHED_STEEL, 0.3, 12);
      return;
    }
    const rad = kind === "bvent" ? IN(2.75) : IN(1.85);
    const col = kind === "bvent" ? "#cbd5e1" : (kind === "dwv_white" ? "#f8fafc" : "#1e293b");
    mb.addRotBoxPartWN(meta, w, n, rad * 2.8, rad * 2.8, z0 - IN(1.0), z0 + heightFt, 0, col, 0.01, 0.0, MAT.FLAT, 0.3, 12);
    if (!mb.catalogOnly && ea > 0.14) {
      // Neoprene / Lead Roof Flashing Boot + Era-Accurate Stack (Black 1960 Cast-Iron/ABS vs White 1990 Sch 40 PVC) + Cap
      mb.addCylinderWN(w, n, rad * 2.1, rad * 1.25, z0 - IN(0.5), z0 + IN(4.5), 8, "#18181b", ea, MAT.EPDM_RUBBER);
      mb.addCylinderWN(w, n, rad, rad, z0 - 2.2, z0 + heightFt, 8, col, ea, kind === "bvent" ? MAT.BRUSHED_STEEL : MAT.FLAT);
      if (kind === "bvent") {
        mb.addCylinderWN(w, n, rad * 1.65, rad * 0.9, z0 + heightFt - IN(1.5), z0 + heightFt + IN(3.2), 8, "#94a3b8", ea, MAT.GALV_STAMP);
      }
    }
  };

  // Helper: 3D Floor Supply Register or Wall Supply / Return Air Grille
  const addHvacGrille3D = (meta, w, n, zCtr, widthFt, heightFt, normDeg, isFloor, hex, expKey, dW, dN, dZ) => {
    const t = (explodeTarget === expKey && explodeAmt > 0.005) ? explodeAmt : 0.0;
    const cw = w + dW * t, cn = n + dN * t, cz = zCtr + dZ * t;
    if (isFloor) {
      mb.addRotBoxPartWN(meta, cw, cn, widthFt, heightFt, cz - IN(6.0), cz + IN(0.35), normDeg, hex || "#78716c", 1.0, 0.7, MAT.CORRUGATED, 1.8, 12);
    } else {
      const rad = normDeg * Math.PI / 180, nx = Math.cos(rad), ny = Math.sin(rad);
      const boxRot = normDeg - 90;
      mb.addRotBoxPartWN(meta, cw - nx*IN(0.3), cn + ny*IN(0.3), widthFt, IN(0.75), cz - heightFt*0.5, cz + heightFt*0.5, boxRot, hex || "#f8fafc", 1.0, 0.7, MAT.CORRUGATED, 1.8, 12);
    }
  };

  // ==========================================================================
  // SECTION 1: STR-01 MAIN HOUSE & ATTACHED GARAGE — COMPLETE MEP ANATOMY
  //   Explode Strata (when explodeTarget === "HOUSE"):
  //     • Basement Furnaces, Plenums, Trunks, Water Heater & Well Tank: dZ = -1.8..-0.8
  //     • Wall Switches, Outlets, GFCIs, Thermostats & In-Wall Risers:  fan outward w/ walls
  //     • Ceiling Lights, Cans, Pendants, Openers, Bell-Wire & Attic:   dZ = +3.8..+9.5
  //     • Roof Plumbing DWV Stacks, B-Vent Flues & Turtle Vents:        dZ = +21.5
  // ==========================================================================
  const zF = 0.67, zW = 8.83;

  // --- 1A. ELECTRICAL SERVICE ENTRANCE (MTR-01 UNDERGROUND URD), MAIN PANEL & GARAGE SUB-PANEL ---
  // [PHOTO-VERIFIED] SW Garage Exterior Meter Socket MTR-01 & Underground PVC Service Riser (forensic_aerial_north.png — ZERO overhead roof mast!)
  addPanelOrMeter3D({
    partId: "RM-GARAGE::MTR-01", parentId: "RM-GARAGE", cat: "MEP_PANEL",
    name: "MTR-01 Underground-Fed Utility Meter & Compound Disconnect (Acct #609501002)",
    code: "[PHOTO-VERIFIED] Listing-Aerial-North-Rear-and-Garage.png · Underground URD Service (Zero Overhead Roof Mast!)",
    dims: "12.0\" × 18.0\" × 5.0\" NEMA 3R Bottom-Fed Meter/Disconnect @ EL. +3'-10\"..+5'-4\"",
    mat: "Powder-Coated Galvanized Steel + Glass kWh Meter + 2\" Sch 80 PVC Underground Riser",
    fasteners: "5/16\" Lag Screws + Expansion Coupling for Frost Heave + #4 Bare Cu Ground Rod"
  }, HW(265.9), HN(545.2), 3.85, 5.35, 1.05, IN(5.0), 180, "#94a3b8", true, "HOUSE", 8.5, -2.5, 0.0);

  addMepBranches3D({
    partId: "RM-GARAGE::MTR-01-URD-RISER", parentId: "RM-GARAGE", relId: "RM-GARAGE::MTR-01", cat: "MEP_WIRE",
    name: "MTR-01 2.0\" Schedule 80 PVC Underground Service Lateral Riser & Crawlspace 200A Feeder",
    code: "[PHOTO-VERIFIED + DEDUCED] 1990 Underground 4/0-4/0-2/0 AL URD Service + 200A SER Crawlspace Feeder to 1960 Basement",
    dims: "2.0\" Sch 80 PVC Riser (EL. -2'-6\" -> +3'-10\") + 4/0 SER Feeder across Crawlspace to PNL-STR01-MAIN & PNL-STR01-GAR",
    mat: "Sunlight-Resistant Schedule 80 Grey PVC + XHHW-2 / SER Conductors",
    fasteners: "Slip-Joint Frost Expansion Coupling + 2-Hole Straps + Joist Clamps"
  }, [
    [[HW(266.12), HN(545.2), -2.5], [HW(266.12), HN(545.2), 3.85], [HW(265.75), HN(545.2), 3.85], [HW(265.75), HN(545.2), -0.32], [HW(241.80), HN(545.2), -0.32], [HW(241.80), HN(552.5), -0.32], [HW(212.45), HN(552.5), -0.32], [HW(212.45), HN(562.5), -0.32], [HW(212.45), HN(562.5), -1.6]],
    [[HW(241.80), HN(552.5), -0.32], [HW(241.80), HN(559.15), -0.32], [HW(241.80), HN(559.15), 4.22]]
  ], IN(1.05), "#64748b", MAT.FLAT, "HOUSE", 4.5, -1.2, -0.4);

  // [PHOTO-VERIFIED 2026-12-05] Square D QO 24-Space Load Center PNL-STR01-GAR (Cat. No. QOC24U — Feeds ENTIRE 1990 West Addition!)
  addPanelOrMeter3D({
    partId: "RM-GARAGE::PNL-GAR", parentId: "RM-GARAGE", cat: "MEP_PANEL",
    name: "PNL-STR01-GAR Square D QO 24-Space West-Addition Load Center (Cat. QOC24U)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003430945 & 003438728.jpg · 19 Populated QO Visi-Trip Breakers (Kitchen, Utility, Half Bath, Furnace #2, Dryer, Washer & Garage!)",
    dims: "14.25\" Wide × 22.0\" High × 3.875\" Flush Type 1 Enclosure @ EL. +4'-3\"..+6'-1\"",
    mat: "Grey Baked-Enamel Cold-Rolled Steel + Copper Bus + Square D QO 10kA Breakers",
    fasteners: "Ckts: 1/3/5 Lights(1-22), 2 Gar Doors/Lts, 4 Gar Rec, 6/12/14 Kit Rec(1-17), 7 Furnace #2, 8 Micro, 9/11 Rec(24-34), 10 Disp/DW, 13-15 2P20A, 16/18 Util Rec(18-23), 17-19 2P30A Dryer, 20 Washer"
  }, HW(242.02), HN(559.15), 4.22, 6.08, 1.18, IN(4.0), 180, "#64748b", false, "HOUSE", 3.5, 0.0, 0.5);

  // [PHOTO-VERIFIED 2026-12-05] Vintage 1960 Federal Pacific Electric (FPE) STAB-LOK 24-Space Main Panel PNL-STR01-MAIN (Storage 1 West CMU Wall)
  addPanelOrMeter3D({
    partId: "RM-LL-MECH::PNL-MAIN", parentId: "RM-LL-MECH", cat: "MEP_PANEL",
    name: "PNL-STR01-MAIN Vintage Federal Pacific Electric (FPE) STAB-LOK 24-Space Main Panel [SAFETY UPGRADE PRIORITY]",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003029202 & 003042733.jpg · Red/Orange-Tip Stab-Lok Breakers (Known Non-Trip Hazard + Open Bus Slots 17-23!)",
    dims: "14.25\" × 28.0\" × 4.0\" Surface Gray Steel Panel Mounted High on Plywood Backer over CMU Wall",
    mat: "Federal Pacific Newark NJ Steel Enclosure + Stab-Lok NC/NA Breakers",
    fasteners: "Directory: Ckt 4 'lights basement', Ckt 5 'Gas furnace', Ckts 7-9 2P40A (Sub), Ckt 10 'wood furnace', Ckts 11-13 2P30A ('Sub / Water Well'), Ckts 20-24 2P50A"
  }, HW(212.45), HN(562.5), -4.2, -1.6, 1.20, IN(4.2), 0, "#475569", false, "HOUSE", 3.2, 0.0, -0.8);

  // [PHOTO-VERIFIED 2026-12-05] Westinghouse Flush 5-Circuit Sub-Panel PNL-STR01-PRI Inside Primary Suite Entry Hall Linen Closet ([116, 117])!
  addPanelOrMeter3D({
    partId: "RM-PRIMARY::PNL-PRI-SUB", parentId: "RM-PRIMARY", cat: "MEP_PANEL",
    name: "PNL-STR01-PRI Westinghouse Flush 5-Circuit NE Addition Sub-Panel (Primary Hall Linen Closet)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003619069 & 003624395.jpg · Stamp '676 15' (~Late-1970s Primary Wing Addition!)",
    dims: "12.0\" × 14.5\" × 3.5\" Grey Flush Enclosure Mounted Above 'Top Sheets' Linen Shelf @ EL. +4'-6\"..+5'-8\"",
    mat: "Westinghouse Type 1 Steel Cabinet + 5 Red-Handle Bryant/Westinghouse Type BR Poles",
    fasteners: "Fed from PNL-STR01-MAIN 2P40A Stab-Lok (Slots 7-9) via 8/3 Copper Feeder"
  }, HW(196.8), HN(589.82), 4.55, 5.75, 1.0, IN(3.5), -90, "#64748b", false, "HOUSE", -1.5, 3.5, 0.5);

  addMepRun3D({
    partId: "RM-PRIMARY::FEEDER-PRI-SUB", parentId: "RM-PRIMARY", relId: "RM-PRIMARY::PNL-PRI-SUB", cat: "MEP_WIRE",
    name: "40A 120/240V Feeder Cable (Basement FPE PNL-STR01-MAIN Slots 7/9 -> Primary Closet Westinghouse Sub-Panel)",
    code: "[PHOTO-VERIFIED PANELS + DEDUCED] Explains Late-1970s Primary Suite Addition Power Architecture!",
    dims: "8/3 WG Copper NM Feeder along Basement 2×10 Joists -> Vertical Stud Riser in Primary Hall Linen Closet Wall",
    mat: "Insulated Copper Feeder Conductors", fasteners: "Stapled along Basement 2×10 Joists & Stud Cavity"
  }, [
    [HW(212.45), HN(562.5), -1.6], [HW(212.45), HN(562.5), -0.28],
    [HW(196.80), HN(562.5), -0.28], [HW(196.80), HN(590.0), -0.28], [HW(196.80), HN(590.0), 4.55]
  ], IN(0.36), "#94a3b8", MAT.FLAT, "HOUSE", 0.5, 1.5, -0.4);

  // --- 1B. ATTACHED GARAGE PHOTO-VERIFIED OPENERS, WIRING, SWITCHES, OUTLETS & LIGHTS ---
  // [PHOTO-VERIFIED] 2 Keyless Porcelain Ceiling Bulbs + 2 Ceiling Opener Outlets (PXL_20261203_210224383 & 210234118.jpg)
  addFixture3D({
    partId: "RM-GARAGE::LIGHT-EAST", parentId: "RM-GARAGE", cat: "MEP_LIGHT",
    name: "Garage East Ceiling Keyless Porcelain Lamp Holder & A19 LED Bulb",
    code: "[PHOTO-VERIFIED 2026-12-03] NEC 410 · 4.5\" Porcelain Keyless Lampholder on 4\" Octagon Box",
    dims: "4.5\" Dia Porcelain Base + 1,600-Lumen Daylight LED Bulb @ EL. +8'-9\"",
    mat: "Glazed White Porcelain + Polycarbonate LED Lamp", fasteners: "2 × #8-32 × 1-1/2\" Machine Screws into Ceiling Octagon Box"
  }, HW(248.4), HN(559.6), 8.78, "keyless", 0, "HOUSE", 2.0, 1.5, 3.8);

  addFixture3D({
    partId: "RM-GARAGE::LIGHT-WEST", parentId: "RM-GARAGE", cat: "MEP_LIGHT",
    name: "Garage West Ceiling Keyless Porcelain Lamp Holder & A19 LED Bulb",
    code: "[PHOTO-VERIFIED 2026-12-03] NEC 410 · 4.5\" Porcelain Keyless Lampholder on 4\" Octagon Box",
    dims: "4.5\" Dia Porcelain Base + 1,600-Lumen Daylight LED Bulb @ EL. +8'-9\"",
    mat: "Glazed White Porcelain + Polycarbonate LED Lamp", fasteners: "2 × #8-32 Machine Screws into Ceiling Octagon Box"
  }, HW(258.8), HN(559.4), 8.78, "keyless", 0, "HOUSE", 3.2, 1.5, 3.8);

  // [PHOTO-VERIFIED] Post-1993 Chamberlain (East, w/ UL-325 Photo-Eyes) vs Vintage ~1990 Genie (West, Pre-1993 = Zero Photo-Eyes!)
  [
    ["EAST", "Chamberlain 1/2 HP Chain-Drive Opener (Post-1993 Replacement)", 248.5, "#e2e8f0", 244.2, 252.8, true],
    ["WEST", "Genie 1/2 HP Screw/Chain Opener (~1990 Original · Pre-UL325)",  259.1, "#d6b87c", 254.8, 263.4, false]
  ].forEach(([bay, opName, cwOp, opHex, jwE, jwW, hasEyes], bIdx) => {
    const opId = `RM-GARAGE::GDO-${bay}`;
    addMepBox({
      partId: opId, parentId: "RM-GARAGE", cat: "MEP_LIGHT",
      name: `Garage ${bay} Bay — ${opName}`,
      code: hasEyes ? "[PHOTO-VERIFIED 2026-12-03] UL 325 Replacement Operator on Slotted Steel Angle" : "[PHOTO-VERIFIED 2026-12-03] ~1990 Original Genie on X-Braced 2×4 Drop Frame (Pre-1993 · No Photo-Eyes)",
      dims: "16\" × 10\" × 8\" Motor Unit @ EL. +7'-10\" + 10'-0\" T-Rail",
      mat: hasEyes ? "Painted Steel + 14-Ga Punched Angle Iron" : "Tan/Black 1990 Steel Chassis + 2×4 Wood Hanger",
      fasteners: "Lag Screws into Ceiling Joists"
    }, HW(cwOp), HN(553.9), 1.5, 1.2, 7.80, 8.42, 0, opHex, 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", 2.0 + bIdx*1.5, -1.5, 3.6);

    addWallDevice3D({
      partId: `${opId}-CEIL-OUT`, parentId: "RM-GARAGE", relId: opId, cat: "MEP_DEVICE",
      name: `Garage ${bay} Ceiling Opener Duplex Receptacle (1990 Non-GFCI Dedicated Box)`,
      code: "[PHOTO-VERIFIED 2026-12-03] 1990 Era Dedicated Ceiling Receptacle @ EL. +8'-10\"",
      dims: "1-Gang Flush Ceiling Box + Dark/Ivory Duplex Outlet",
      mat: "Thermoplastic Receptacle + Nail-On Ceiling Box", fasteners: "14/2 White 1990 NM-B Overhead Feed"
    }, HW(cwOp - 0.9), HN(554.6), 8.81, 0, "ceil_outlet", "#1e293b", "HOUSE", 2.0 + bIdx*1.5, -1.2, 4.0);

    addMepRun3D({
      partId: `${opId}-CORD`, parentId: "RM-GARAGE", relId: opId, cat: "MEP_WIRE",
      name: `Garage ${bay} Opener Black 16/3 SJT Power Cord`,
      code: "[PHOTO-VERIFIED 2026-12-03] UL 62 16/3 SJT Flexible Power Cord",
      dims: "30\" Molded 3-Conductor Black Cord", mat: "PVC-Jacketed Stranded Copper", fasteners: "Plugged into Ceiling Outlet"
    }, [[HW(cwOp - 0.85), HN(554.6), 8.76], [HW(cwOp - 0.4), HN(554.2), 8.35], [HW(cwOp), HN(553.9), 8.32]], IN(0.24), "#0f172a", MAT.EPDM_RUBBER, "HOUSE", 2.0 + bIdx*1.5, -1.4, 3.8);

    // Only the post-1993 East Chamberlain replacement has UL 325 IR Photo-Eyes!
    if (hasEyes) {
      [[jwE, "Left"], [jwW, "Right"]].forEach(([jw, sideLbl]) => {
        const peId = `${opId}-EYE-${sideLbl.toUpperCase()}`;
        addFixture3D({
          partId: peId, parentId: "RM-GARAGE", relId: opId, cat: "MEP_LIGHT",
          name: `Garage ${bay} Bay ${sideLbl} UL 325 Safety Reversing IR Photo-Eye Sensor`,
          code: "[PHOTO-VERIFIED / POST-1993 CHAMBERLAIN] Infrared Entrapment Beam Sensor @ 6.0\" A.F.F.",
          dims: "3.5\" × 4.2\" Galvanized Clip Bracket + IR Transceiver Lens",
          mat: "ABS Sensor + G90 Galvanized Track Clip", fasteners: "Clip-Locked to East Door Track + White 22/2 Bell Wire"
        }, HW(jw), HN(543.55), 0.92, "photoeye", 0, "HOUSE", 2.0, -3.5, 0.8);

        addMepRun3D({
          partId: `${peId}-LVWIRE`, parentId: "RM-GARAGE", relId: opId, cat: "MEP_WIRE",
          name: `Garage ${bay} ${sideLbl} 22/2 White Stapled Safety Sensor Bell Wire`,
          code: "[PHOTO-VERIFIED 2026-12-03] Visible Twisted Down Chamberlain Angle Hanger in forensic_gar_02.png",
          dims: "22 AWG 2-Conductor White PVC Bell Wire", mat: "Solid Copper Class 2 Wire", fasteners: "Insulated Wire Staples along Jamb & Drywall Ceiling"
        }, [[HW(jw), HN(543.55), 1.05], [HW(jw), HN(543.55), 8.76], [HW(cwOp), HN(543.55), 8.76], [HW(cwOp), HN(553.9), 8.40]], IN(0.18), "#f1f5f9", MAT.FLAT, "HOUSE", 2.0, -2.2, 3.9);
      });
    }
  });

  // [PHOTO-VERIFIED] Dual Garage Door Wall Console Buttons, East Fire-Wall Outlet, Exposed Stud Romex & NW Walk-Door Switch/Sconce!
  addWallDevice3D({
    partId: "RM-GARAGE::GDO-WALL-BTN1", parentId: "RM-GARAGE", cat: "MEP_LIGHT",
    name: "Garage East Fire-Wall Lighted Opener Push-Button Console #1 (East Bay)",
    code: "[PHOTO-VERIFIED 2026-12-03] UL 325 Wall-Mounted Door Control @ EL. +5'-3\"",
    dims: "2.2\" × 4.8\" × 0.75\" Illuminated Push Bar", mat: "Black/White Polycarbonate", fasteners: "2 × #6 Drywall Screws + Stapled 22/2 Bell Wire to Ceiling"
  }, HW(242.04), HN(556.95), 5.35, 180, "gdo_btn", "#1e293b", "HOUSE", 3.4, 0.0, 0.6);

  addWallDevice3D({
    partId: "RM-GARAGE::GDO-WALL-BTN2", parentId: "RM-GARAGE", cat: "MEP_LIGHT",
    name: "Garage East Fire-Wall Lighted Opener Push-Button Console #2 (West Bay)",
    code: "[PHOTO-VERIFIED 2026-12-03] UL 325 Wall-Mounted Door Control @ EL. +4'-9\"",
    dims: "2.2\" × 4.8\" × 0.75\" Illuminated Push Bar", mat: "Black/White Polycarbonate", fasteners: "2 × #6 Screws + Stapled 22/2 Bell Wire"
  }, HW(242.04), HN(556.95), 4.80, 180, "gdo_btn", "#1e293b", "HOUSE", 3.4, 0.0, 0.4);

  addMepBranches3D({
    partId: "RM-GARAGE::GDO-BTN-WIRE", parentId: "RM-GARAGE", cat: "MEP_WIRE",
    name: "Garage East Fire-Wall Stapled 22/2 Opener Control Wire Run",
    code: "[PHOTO-VERIFIED 2026-12-03] NEC Art. 725 Class 2 Control Run",
    dims: "Dual 22/2 White Control Pairs up Fire-Wall & orthogonally along Ceiling Joists to Openers",
    mat: "22 AWG Copper Bell Wire", fasteners: "Insulated Low-Voltage Staples"
  }, [
    [[HW(242.02), HN(556.95), 4.80], [HW(242.02), HN(556.95), 8.79], [HW(248.5), HN(556.95), 8.79], [HW(248.5), HN(553.9), 8.79], [HW(248.5), HN(553.9), 8.40]],
    [[HW(248.5), HN(556.95), 8.79], [HW(259.1), HN(556.95), 8.79], [HW(259.1), HN(553.9), 8.79], [HW(259.1), HN(553.9), 8.40]]
  ], IN(0.18), "#e2e8f0", MAT.FLAT, "HOUSE", 3.0, 0.0, 4.0);

  addWallDevice3D({
    partId: "RM-GARAGE::OUT-EAST-FW", parentId: "RM-GARAGE", cat: "MEP_DEVICE",
    name: "Garage East Fire-Wall 20A Duplex Receptacle (Left of Entry Door)",
    code: "[PHOTO-VERIFIED 2026-12-03] NEC 210.52(G)(1) · 20A 120V Garage Circuit",
    dims: "1-Gang Dark Faceplate + Flush Box @ EL. +3'-6\"", mat: "High-Impact Nylon + Steel Box", fasteners: "Fed via 12/2 NM-B from PNL-STR01-GAR"
  }, HW(242.00), HN(551.2), 3.65, 180, "outlet", "#1e293b", "HOUSE", 3.4, 0.0, 0.5);

  addWallDevice3D({
    partId: "RM-GARAGE::SW-NW-DOOR", parentId: "RM-GARAGE", cat: "MEP_DEVICE",
    name: "Garage NW Walk-Door 1990 Dark 1-Gang Toggle Switch (Overhead Drop — Zero Horizontal Stud Bores!)",
    code: "[PHOTO-VERIFIED 2026-12-03] forensic_gar_02.png · Dark Bakelite/Phenolic 1-Gang Box Left of Walk Door",
    dims: "2.75\" × 4.50\" Dark Brown Plate on 2×4 King Stud @ EL. +4'-2\"", mat: "Phenolic Nail-On Box + 15A Toggle Switch", fasteners: "Single Vertical 1990 White 14/2 NM-B Drop from Attic Top Plate"
  }, HW(265.60), HN(561.4), 4.15, 0, "switch1", "#1e293b", "HOUSE", 6.2, 0.0, 0.6);

  addWallDevice3D({
    partId: "RM-GARAGE::OUT-WEST-BENCH1", parentId: "RM-GARAGE", cat: "MEP_DEVICE",
    name: "Garage West Stud-Wall 1990 Duplex Receptacle (Left of Window — Overhead Stud-Bay Drop!)",
    code: "[PHOTO-VERIFIED 2026-12-03] forensic_gar_02.png · Pre-2001 White 12/2 NM-B Vertical Drop from Attic",
    dims: "1-Gang Dark Nail-On Stud Box @ EL. +3'-10\"", mat: "1990 Duplex Receptacle + Phenolic Stud Box", fasteners: "Single Vertical 1990 White 12/2 NM-B Stapled inside Stud Bay"
  }, HW(265.60), HN(551.2), 3.85, 0, "outlet", "#1e293b", "HOUSE", 6.2, 0.0, 0.6);

  // [PHOTO-VERIFIED] 1990 Era Pre-2001 WHITE-Sheathed 12/2 & 14/2 NM-B Routed OVERHEAD in Garage Attic w/ Single Vertical Stud Drops!
  addMepBranches3D({
    partId: "RM-GARAGE::ROMEX-1990-OVERHEAD-20A", parentId: "RM-GARAGE", relId: "RM-GARAGE::PNL-GAR", cat: "MEP_WIRE",
    name: "Garage 1990 20A Branch Circuit — Pre-2001 White 12/2 NM-B Overhead Attic Run & Vertical Stud Drops",
    code: "[PHOTO-VERIFIED 2026-12-03] forensic_gar_02.png (Zero horizontal stud bores; pre-2001 12/2 had WHITE sheath!)",
    dims: "12 AWG 2-Conductor + Ground White 1990 NM-B over Ceiling Joists + Vertical Drops",
    mat: "1990 White PVC-Sheathed Solid Copper NM-B", fasteners: "Stapled along Attic Truss Chords & Vertical King Studs"
  }, [
    [[HW(241.85), HN(559.15), 6.08], [HW(241.85), HN(559.15), 8.98], [HW(241.85), HN(551.2), 8.98], [HW(241.85), HN(551.2), 3.65]],
    [[HW(241.85), HN(551.2), 8.98], [HW(264.60), HN(551.2), 8.98], [HW(265.72), HN(551.2), 8.70], [HW(265.72), HN(551.2), 3.85]],
    [[HW(241.85), HN(559.15), 8.98], [HW(247.60), HN(559.15), 8.98], [HW(247.60), HN(554.6), 8.98], [HW(247.60), HN(554.6), 8.84]],
    [[HW(247.60), HN(559.15), 8.98], [HW(258.20), HN(559.15), 8.98], [HW(258.20), HN(554.6), 8.98], [HW(258.20), HN(554.6), 8.84]]
  ], IN(0.27), "#f1f5f9", MAT.FLAT, "HOUSE", 5.2, 0.5, 4.1);

  addMepBranches3D({
    partId: "RM-GARAGE::ROMEX-14-2-LIGHT", parentId: "RM-GARAGE", relId: "RM-GARAGE::PNL-GAR", cat: "MEP_WIRE",
    name: "Garage 1990 15A Lighting Circuit — White 14/2 NM-B (Ceiling Keyless Bulbs, NW Switch & Exterior Sconce)",
    code: "[PHOTO-VERIFIED 2026-12-03] forensic_gar_02.png · Overhead Attic Lighting Harness",
    dims: "14 AWG 2-Conductor + Ground White NM-B",
    mat: "Solid Copper 1990 White NM-B", fasteners: "Stapled along Attic Ceiling Joists & NW Door King Stud"
  }, [
    [[HW(241.85), HN(559.4), 6.08], [HW(241.85), HN(559.6), 9.02], [HW(248.4), HN(559.6), 9.02], [HW(258.8), HN(559.6), 9.02], [HW(264.6), HN(559.6), 9.02], [HW(264.6), HN(561.4), 9.02], [HW(265.72), HN(561.4), 8.70], [HW(265.72), HN(561.4), 4.15]],
    [[HW(248.4), HN(559.6), 9.02], [HW(248.4), HN(559.6), 8.82]],
    [[HW(258.8), HN(559.6), 9.02], [HW(258.8), HN(559.4), 8.82]],
    [[HW(265.72), HN(561.4), 4.15], [HW(265.72), HN(561.45), 6.0], [HW(266.05), HN(561.45), 6.0]]
  ], IN(0.24), "#f8fafc", MAT.FLAT, "HOUSE", 5.4, 1.2, 4.3);

  // [PHOTO-VERIFIED 2026-12-13] Furnace #2 (Horizontal Amana 90%+ Condensing LP in 1990 Crawlspace, Garage QO Ckt 7) 2" White Sch 40 PVC Direct-Vent Flue -> Garage Fire-Wall -> North Gable Cap!
  addMepRun3D({
    partId: "RM-GARAGE::CEIL-PVC-FURN2-FLUE", parentId: "RM-GARAGE", relId: "RM-KITCHEN::FURN-CRAWL-AMANA", cat: "MEP_HVAC",
    name: "Crawlspace Amana Furnace #2 Direct-Vent 2.0\" White Schedule 40 PVC Flue (Crawlspace -> Garage Ceiling -> North Gable Cap!)",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234505670 & 234510073.jpg + North Gable Cap!",
    dims: "2.375\" O.D. White Rigid PVC Rising from Horizontal Amana Furnace #2 -> Garage Fire-Wall Riser -> Ceiling T-Hangers -> EL. +9'-1\" North Gable Cap",
    mat: "ASTM D1785 Schedule 40 Solid-Core PVC + Solvent Weld", fasteners: "Black Steel T-Bar Ceiling Hangers"
  }, [
    [HW(234.2), HN(560.6), -1.75], [HW(234.2), HN(562.5), -1.75], [HW(242.15), HN(562.5), -1.75],
    [HW(242.15), HN(562.5), 8.42], [HW(245.8), HN(562.5), 8.42], [HW(245.8), HN(566.6), 8.55],
    [HW(245.8), HN(566.6), 9.10], [HW(245.8), HN(566.85), 9.10]
  ], IN(1.18), "#f8fafc", MAT.FLAT, "HOUSE", 3.5, 0.8, 3.4);

  addMepBox({
    partId: "RM-GARAGE::NORTH-GABLE-PVC-CAP", parentId: "RM-GARAGE", relId: "RM-GARAGE::CEIL-PVC-FURN2-FLUE", cat: "MEP_HVAC",
    name: "Garage North Gable Exterior White PVC Concentric / Sidewall Flue Termination Cap",
    code: "[PHOTO-VERIFIED] Visible on Garage North Wall above Left Window in Listing-Aerial-North-Rear-and-Garage.png!",
    dims: "6.5\" × 6.5\" White Weather Escutcheon + Concentric Vent Cone @ EL. +9'-1\"",
    mat: "UV-Stabilized White PVC", fasteners: "4 × Stainless Screws + Silicone Siding Seal"
  }, HW(245.8), HN(566.85), IN(6.5), IN(6.0), 8.85, 9.40, 0, "#ffffff", 1.0, MAT.FLAT, 0.3, 13, "HOUSE", 0.0, 9.2, 0.8);

  // [PHOTO-VERIFIED] Exterior Coach Lantern Sconces (Garage NW Door, Kitchen N Slider, Living E Door, Porch) + Satellite Dish!
  addFixture3D({
    partId: "RM-GARAGE::EXT-SCONCE-NW", parentId: "RM-GARAGE", cat: "MEP_LIGHT",
    name: "Garage NW Walk-Door Exterior Black Coach Lantern Wall Sconce",
    code: "[PHOTO-VERIFIED 2026-12-03] UL Wet-Location Exterior Entry Luminaire (GarageExterior_01.jpg)",
    dims: "6.5\" × 12.0\" Matte-Black Cast Aluminum Lantern on Vinyl Siding Mounting Block @ EL. +6'-0\"",
    mat: "Powder-Coated Cast Aluminum + Beveled Clear Glass", fasteners: "4\" Round Pancake Box + Silicone Perimeter Seal"
  }, HW(266.12), HN(561.45), 6.0, "sconce", 90, "HOUSE", 8.8, 0.0, 0.5);

  addFixture3D({
    partId: "RM-KITCHEN::EXT-SCONCE-DECK", parentId: "RM-KITCHEN", cat: "MEP_LIGHT",
    name: "Kitchen North Courtyard Deck Exterior Wall Sconce",
    code: "[PHOTO-VERIFIED] UL Wet-Location Deck Entry Sconce (GarageExterior_01.jpg & Drone Aerial)",
    dims: "6.5\" × 11.0\" Exterior Coach Sconce beside 6' Sliding Patio Door @ EL. +6'-4\"",
    mat: "Cast Aluminum + Warm LED Lamp", fasteners: "Flush Exterior Box in North Shiplap Wall"
  }, HW(214.3), HN(564.48), 6.35, "sconce", 0, "HOUSE", 0.0, 8.2, 0.5);

  addFixture3D({
    partId: "RM-LIVING::EXT-SCONCE-FRONT", parentId: "RM-LIVING", cat: "MEP_LIGHT",
    name: "East Front Entry Deck Exterior Wall Lantern",
    code: "[PHOTO-VERIFIED / NEC 210.70(A)(2)] Exterior Front Door Sconce @ EL. +6'-2\"",
    dims: "6.5\" × 12.0\" Exterior Lantern South of 3-Lite Entry Door",
    mat: "Weather-Resistant Cast Metal + Glass", fasteners: "Controlled by Living Room 2-Gang Entry Switch"
  }, HW(187.72), HN(558.4), 6.15, "sconce", 90, "HOUSE", -8.2, 0.0, 0.5);

  addMepBox({
    partId: "RM-PRIMARY::EXT-SAT-DISH", parentId: "RM-PRIMARY", cat: "MEP_LIGHT",
    name: "East Facade Satellite / Starlink Dish & RG-6 Coax Feed-Through",
    code: "[PHOTO-VERIFIED] Listing-Aerial-East-Front-and-Porch.png · NEC Art. 810 Grounded Dish Mast",
    dims: "20\" × 18\" Dark Parabolic Dish + Tubular J-Arm Bracket @ EL. +4'-2\"",
    mat: "Stamped Powder-Coated Steel + RG-6 Quad-Shield Coax w/ Grounding Block", fasteners: "4 × 5/16\" Lag Bolts into Corner Stud"
  }, HW(187.4), HN(589.6), 1.4, 1.1, 3.6, 5.0, -25, "#1e293b", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", -8.5, 0.0, 0.6);

  // --- 1C. LIVING ROOM, DINING ROOM & EAST OFFICE — PHOTO-VERIFIED + NEC PREDICTED MEP ---
  // Living Room [PHOTO-VERIFIED]: Dome Light, 2-Gang Entry Switch, Hearth Blower Vent, E Floor Register, N 24x8 Return, 4 Outlets
  addFixture3D({
    partId: "RM-LIVING::CEIL-DOME", parentId: "RM-LIVING", cat: "MEP_LIGHT",
    name: "Living Room Central 13\" Flush-Mount Frosted Glass Dome Light",
    code: "[PHOTO-VERIFIED 2026-12-03] LivingRoom_02..12.jpg · Switched from East Entry 2-Gang",
    dims: "13.0\" Dia × 4.2\" Drop Brushed-Nickel & Frosted Glass Dome @ EL. +8'-9\"",
    mat: "Spun Steel Collar + Frosted Opal Glass", fasteners: "Ceiling 4\" Octagon Box on Attic Joist"
  }, HW(194.2), HN(553.8), 8.80, "dome", 0, "HOUSE", -1.5, 0.0, 4.2);

  addWallDevice3D({
    partId: "RM-LIVING::SW-ENTRY-2G", parentId: "RM-LIVING", cat: "MEP_DEVICE",
    name: "Living Room Front Entry 2-Gang Toggle Switch (Living Dome & Exterior Front Sconce)",
    code: "[PHOTO-VERIFIED 2026-12-03] LivingRoom_03..05.jpg · NEC 210.70(A)(1) @ 48\" A.F.F.",
    dims: "4.56\" × 4.50\" White 2-Gang Toggle Plate @ EL. +4'-8\"", mat: "Thermoplastic Plate + 2 × 15A Quiet Switches", fasteners: "14/2 & 14/3 White NM-B Switch Leg"
  }, HW(188.24), HN(558.2), 4.67, 180, "switch2", "#f8fafc", "HOUSE", -5.5, 0.0, 0.5);

  addHvacGrille3D({
    partId: "RM-LIVING::REG-EAST-WIN", parentId: "RM-LIVING", cat: "MEP_HVAC",
    name: "Living Room East Picture-Window Baseboard/Floor HVAC Supply Register",
    code: "[PHOTO-VERIFIED 2026-12-03] LivingRoom_12.jpg · ACCA Manual D Perimeter Heat Supply",
    dims: "12.0\" × 6.0\" White Louvered Baseboard Supply Diffuser", mat: "Painted Stamped Steel + Damper", fasteners: "Fed by 6\" Galvanized Basement Takeoff #1"
  }, HW(188.26), HN(553.0), 1.05, 1.0, 0.5, 180, false, "#f8fafc", "HOUSE", -5.2, 0.0, 0.3);

  addHvacGrille3D({
    partId: "RM-LIVING::RET-NORTH-24X8", parentId: "RM-LIVING", cat: "MEP_HVAC",
    name: "Living Room North Wall 24\"×8\" Cold-Air Return Grille",
    code: "[PHOTO-VERIFIED 2026-12-03] LivingRoom_06..07.jpg · Central Return Pan into Basement Trunk",
    dims: "24.0\" × 8.0\" Stamped White Steel Louvered Return Grille @ EL. +1'-1\"", mat: "Powder-Coated Stamped Steel", fasteners: "Stud-Bay Return Panned Cavity down to Furnace #1 Return Drop"
  }, HW(195.8), HN(562.10), 1.12, 2.0, IN(8.0), -90, false, "#f8fafc", "HOUSE", -1.0, 1.2, 0.3);

  addHvacGrille3D({
    partId: "RM-LIVING::HEARTH-BLOWER-VENT", parentId: "RM-LIVING", cat: "MEP_HVAC",
    name: "Fireplace Raised Stone Hearth Lower-Left Louvered Convection/Intake Grille",
    code: "[PHOTO-VERIFIED 2026-12-03] LivingRoom_01, 12.jpg · Wood-Insert Circulation Grille",
    dims: "14.0\" × 8.0\" Dark Bronze Louvered Masonry Grille @ EL. +1'-1\"", mat: "Heavy-Gauge Painted Steel", fasteners: "Mortared into Raised Stone Hearth Face"
  }, HW(190.0), HN(547.32), 1.12, 1.17, IN(8.0), 90, false, "#44403c", "HOUSE", -1.5, -2.5, 0.3);

  [
    ["OUT-TV-HIGH", "Living SE High-Wall Flat-Screen TV Duplex Outlet (Retrofitted)", 189.6, 545.28, 4.95, 90, "PHOTO-VERIFIED (LivingRoom_12.jpg)"],
    ["OUT-EAST-SE", "Living East Wall SE Duplex Outlet (AV & Portable AC)",           188.24, 547.8, 1.85, 180,"PHOTO-VERIFIED (LivingRoom_12.jpg)"],
    ["OUT-NORTH",   "Living North Wall 1960 Duplex Receptacle (East of Return Grille)",193.6, 562.10, 1.85,-90,"PHOTO-VERIFIED (LivingRoom_06.jpg)"],
    ["OUT-WEST-HALF","Living Pass-Through Half-Wall North Base Duplex Outlet",        200.28, 554.8, 1.45, 0,  "PHOTO-VERIFIED (LivingRoom_PassThrough_13.jpg)"]
  ].forEach(([tag, nm, ow, on, oz, ndeg, prov]) => {
    addWallDevice3D({
      partId: `RM-LIVING::${tag}`, parentId: "RM-LIVING", cat: "MEP_DEVICE",
      name: nm, code: `[${prov}] 1960 Core 15A 120V Receptacle in Galvanized Steel Box`,
      dims: "2.75\" × 4.50\" Plate + 2\"×3\" Bevel-Corner Steel Box", mat: "Thermoplastic + 1960 Copper Branch", fasteners: "Silver/White 14/2 NM from Basement Splice J-Box"
    }, HW(ow), HN(on), oz, ndeg, "outlet", tag === "OUT-WEST-HALF" ? "#1e293b" : "#f8fafc", "HOUSE", -2.5, 0.0, 0.4);
  });

  // Dining Room [PHOTO-VERIFIED]: 2 Ceiling Domes, South 2-Gang + 1-Gang Switches, Baseboard Outlets & Floor Supply Register
  [[206.5, 551.0, "SOUTH"], [206.5, 560.5, "NORTH"]].forEach(([dw, dn, tag]) => {
    addFixture3D({
      partId: `RM-DINING::DOME-${tag}`, parentId: "RM-DINING", cat: "MEP_LIGHT",
      name: `Dining Room ${tag} Flush-Mount Ceiling Dome Light`,
      code: "[PHOTO-VERIFIED 2026-12-03] DiningRoom_01.jpg & PXL_20260530_150349400.jpg",
      dims: "12.0\" Dia Flush Glass Dome @ EL. +8'-9\"", mat: "Brushed Nickel + Frosted Glass", fasteners: "4\" Ceiling Octagon Box + 14/2 NM-B"
    }, HW(dw), HN(dn), 8.80, "dome", 0, "HOUSE", 0.0, -1.0, 4.2);
  });

  addWallDevice3D({
    partId: "RM-DINING::SW-PORCH-2G", parentId: "RM-DINING", cat: "MEP_DEVICE",
    name: "Dining South Wall 2-Gang Switch (Dining Domes & Screened Porch Light)",
    code: "[PHOTO-VERIFIED 2026-12-03] Visible through Pass-Through in LivingRoom_12.jpg",
    dims: "4.56\" × 4.50\" White 2-Gang Plate @ EL. +4'-8\"", mat: "Thermoplastic + 15A Switches", fasteners: "14/2 & 14/3 White NM-B"
  }, HW(204.6), HN(545.26), 4.67, 90, "switch2", "#f8fafc", "HOUSE", 0.0, -4.5, 0.5);

  addWallDevice3D({
    partId: "RM-DINING::OUT-WEST", parentId: "RM-DINING", cat: "MEP_DEVICE",
    name: "Dining West Wall Baseboard Duplex Receptacle",
    code: "[PHOTO-VERIFIED 2026-12-03] DiningRoom_01.jpg · 1960/1990 Transition Wall",
    dims: "1-Gang Duplex Outlet @ EL. +1'-10\"", mat: "White Nylon + Steel Box", fasteners: "14/2 Copper Branch"
  }, HW(212.60), HN(549.5), 1.85, 0, "outlet", "#f8fafc", "HOUSE", 0.5, -1.5, 0.4);

  addWallDevice3D({
    partId: "RM-DINING::SW-BSMT-STAIR-3WAY", parentId: "RM-DINING", cat: "MEP_DEVICE",
    name: "Basement Stairway Head-of-Stairs 3-Way Light Switch (Inside Dining Stair Doorway)",
    code: "[PHOTO-VERIFIED DOORWAY + DEDUCED 1960 STAIRWAY] DiningRoom_01.jpg · Paired w/ Bottom-of-Stairs Switch",
    dims: "1-Gang White 3-Way Toggle Switch @ EL. +4'-6\"", mat: "1960 Galvanized Box + 3-Way Toggle", fasteners: "14/3 Traveler down Basement Stairwell"
  }, HW(204.19), HN(555.85), 4.55, 180, "switch1", "#f8fafc", "HOUSE", 0.0, -0.8, 0.4);

  addHvacGrille3D({
    partId: "RM-DINING::REG-SOUTH-FLR", parentId: "RM-DINING", cat: "MEP_HVAC",
    name: "Dining South Window 4\"×10\" Floor HVAC Supply Register",
    code: "[CODE-PREDICTED · ACCA Manual D] Perimeter Floor Supply Boot under South Window",
    dims: "4.0\" × 10.0\" Stamped Steel Floor Diffuser @ F.F.E. +0'-8\"", mat: "Powder-Coated Steel + Damper", fasteners: "6\" Galvanized Basement Takeoff"
  }, HW(208.2), HN(546.45), zF, IN(10.0), IN(4.0), 0, true, "#57534e", "HOUSE", 0.0, -2.0, 0.2);

  addWallDevice3D({
    partId: "RM-PORCH::OUT-WP-GFCI", parentId: "RM-PORCH", cat: "MEP_DEVICE",
    name: "Sun Room / Screened Porch Weatherproof 20A GFCI Receptacle",
    code: "[CODE-PREDICTED · NEC 210.52(E) & 210.8(A)(3)] Weather-Resistant GFCI w/ In-Use Cover",
    dims: "3.4\" × 5.1\" Die-Cast Grey Weatherproof Box @ EL. +2'-2\" (House Wall, 1'-7\" East of Dining Door Casing)", mat: "Die-Cast Aluminum NEMA 3R + WR-GFCI", fasteners: "12/2 UF-B / NM-B Feed"
  }, HW(199.4), HN(544.72), 2.15, -90, "wp_gfci", "#94a3b8", "HOUSE", 0.0, -9.6, 0.4);

  addFixture3D({
    partId: "RM-PORCH::LIGHT-CEIL-DOME", parentId: "RM-PORCH", cat: "MEP_LIGHT",
    name: "Sun Room / Screened Porch Damp-Rated Enclosed Ceiling Dome Fixture",
    code: "[CODE-PREDICTED · NEC 410.10(A)] Damp-Location Enclosed Porch Ceiling Luminaire",
    dims: "11.0\" Dia × 4.5\" Frosted Glass/Polycarbonate Damp-Rated Dome @ EL. +8'-1\"",
    mat: "Powder-Coated White Cast Aluminum + Frosted Diffuser", fasteners: "4\" Octagon Ceiling Box on Porch Truss Bottom Chord (Switched from Dining 2-Gang)"
  }, HW(205.0), HN(539.05), 8.10, "dome", 0, "HOUSE", 0.0, -13.5, 2.7);

  addMepRun3D({
    partId: "RM-PORCH::WIRE-PORCH-LT", parentId: "RM-PORCH", relId: "RM-PORCH::LIGHT-CEIL-DOME", cat: "MEP_WIRE",
    name: "Sun Room Ceiling Light 14/2 White NM-B Switch-Leg Cable Run",
    code: "[CODE-PREDICTED · NEC 334] 14/2 Cu NM-B Switch Leg from Dining 2-Gang Switch",
    dims: "14 AWG 2-Conductor w/ Ground Flat White Sheath",
    mat: "PVC-Jacketed Annealed Copper NM-B", fasteners: "Insulated Cable Staples @ <= 4'-6\" O.C. along Stud & Porch Rafter Tie"
  }, [
    [HW(204.6), HN(545.0), 4.67], [HW(204.6), HN(545.0), 8.26],
    [HW(205.0), HN(545.0), 8.26], [HW(205.0), HN(539.05), 8.26], [HW(205.0), HN(539.05), 8.12]
  ], IN(0.24), "#f8fafc", MAT.FLAT, "HOUSE", 0.0, -13.5, 3.3);

  // 1st-Floor East Office [PHOTO-VERIFIED]: 4' Wrap LED, Door Switch, High-Wall Supply Register & 3 Outlets!
  addFixture3D({
    partId: "RM-OFFICE1::LIGHT-WRAP4", parentId: "RM-OFFICE1", cat: "MEP_LIGHT",
    name: "1st-Floor Office Centered 4'-0\" Prismatic Wrap-Around LED Ceiling Fixture",
    code: "[PHOTO-VERIFIED 2026-12-03] Office_CeilingLight_11.jpg & Doorway_09.jpg",
    dims: "48.0\" × 10.5\" × 2.8\" Surface-Mount White Wrap-Around LED @ EL. +8'-9\"",
    mat: "White Baked-Enamel Steel Housing + Prismatic Acrylic Diffuser", fasteners: "Toggle Bolts / Screws into T1-11 Wood Ceiling & Joists"
  }, HW(193.5), HN(570.4), 8.78, "wrap4", 90, "HOUSE", -2.0, 0.5, 4.2);

  addWallDevice3D({
    partId: "RM-OFFICE1::SW-DOOR", parentId: "RM-OFFICE1", cat: "MEP_DEVICE",
    name: "1st-Floor Office Entry 1-Gang Toggle Light Switch",
    code: "[PHOTO-VERIFIED 2026-12-03] Office_05..06.jpg · Right of SW Entry Door @ 48\" A.F.F.",
    dims: "2.75\" × 4.50\" White Toggle Switch Plate @ EL. +4'-7\"", mat: "White Thermoplastic + 15A Switch", fasteners: "14/2 White NM-B to Wrap LED"
  }, HW(198.48), HN(568.7), 4.60, 0, "switch1", "#f8fafc", "HOUSE", -1.2, 0.5, 0.5);

  addHvacGrille3D({
    partId: "RM-OFFICE1::REG-HIGH-WALL", parentId: "RM-OFFICE1", cat: "MEP_HVAC",
    name: "1st-Floor Office High-Wall White Louvered HVAC Supply Register",
    code: "[PHOTO-VERIFIED 2026-12-03] Office_05..06.jpg · High-Wall Stud-Bay Riser Stack @ EL. +7'-2\"",
    dims: "14.0\" × 6.0\" White Dual-Deflection Wall Supply Grille", mat: "Painted Stamped Steel", fasteners: "3.25\"×10\" Galvanized Wall Stack Riser from Basement Trunk"
  }, HW(198.48), HN(571.6), 7.20, 1.17, 0.50, 0, false, "#f8fafc", "HOUSE", -1.2, 0.5, 0.6);

  [
    ["OUT-WEST-DESK",  "Office West Wall Duplex Outlet (Printer & Standing Desk)", 198.48, 570.0, 1.85, 0,   "PHOTO-VERIFIED (Office_05.jpg)"],
    ["OUT-NORTH-DESK", "Office North Wall Duplex Outlet (Monitors & Floor Lamp)",  194.5,  575.48,1.85, -90, "PHOTO-VERIFIED (Office_03, 11.jpg)"],
    ["OUT-EAST-WIN",   "Office East Window Wall Duplex Outlet (Dehumidifier)",     188.24, 572.5, 1.85, 180, "PHOTO-VERIFIED (Office_11.jpg)"]
  ].forEach(([tag, nm, ow, on, oz, ndeg, prov]) => {
    addWallDevice3D({
      partId: `RM-OFFICE1::${tag}`, parentId: "RM-OFFICE1", cat: "MEP_DEVICE",
      name: nm, code: `[${prov}] 15A 120V Grounded Duplex Receptacle`,
      dims: "2.75\" × 4.50\" White Plate", mat: "Thermoplastic + Box in Grooved Wood Paneling", fasteners: "14/2 White NM-B Branch"
    }, HW(ow), HN(on), oz, ndeg, "outlet", "#f8fafc", "HOUSE", -3.0, 0.5, 0.4);
  });

  // [PHOTO-VERIFIED] Vertical White Surface Cord-Channel Raceway on Office North Grooved Paneling (Office_CeilingLight_11.jpg)
  addMepRun3D({
    partId: "RM-OFFICE1::WIRE-MOLD-NORTH", parentId: "RM-OFFICE1", cat: "MEP_WIRE",
    name: "1st-Floor Office Surface-Mount White PVC Cord-Channel Raceway (Behind Standing Desk)",
    code: "[PHOTO-VERIFIED 2026-12-03] Office_CeilingLight_11.jpg · Adhesive Wiremold Channel over 1960 Wood Paneling",
    dims: "1.0\" × 0.5\" × 5'-4\" Vertical White PVC Surface Raceway", mat: "Painted/White Extruded PVC", fasteners: "Foam-Tape & Screw Backing on Grooved Paneling"
  }, [[HW(195.8), HN(575.44), 2.1], [HW(195.8), HN(575.44), 7.4]], IN(0.32), "#ffffff", MAT.FLAT, "HOUSE", -2.5, 0.8, 0.5);
  // North Hallway [PHOTO-VERIFIED]: Globe Light, Ceiling Smoke/CO Detector, Round Thermostat, Outlet & Switch (Hallway_01.jpg)
  addFixture3D({
    partId: "RM-BED4::HALL-GLOBE", parentId: "RM-BED4", cat: "MEP_LIGHT",
    name: "North Bedroom Hallway Round Opal Glass Globe Ceiling Fixture",
    code: "[PHOTO-VERIFIED 2026-12-03] Hallway_01.jpg · 3-Way Switched Hallway Luminaire",
    dims: "8.0\" Dia White Glass Globe @ EL. +8'-9\" South of Attic Hatch", mat: "Opal Glass + White Collar", fasteners: "4\" Ceiling Octagon Box + 14/3 NM-B 3-Way"
  }, HW(200.6), HN(571.0), 8.80, "globe", 0, "HOUSE", 0.0, 1.0, 4.2);

  addFixture3D({
    partId: "RM-BED4::HALL-SMOKE-CO", parentId: "RM-BED4", cat: "MEP_LIGHT",
    name: "North Hallway Hardwired Interconnected Smoke & Carbon Monoxide Alarm",
    code: "[PHOTO-VERIFIED 2026-12-03] Hallway_01.jpg · IRC R314 / R315 Sleeping-Area Alarm",
    dims: "5.4\" Dia × 1.8\" Combo Photoelectric Smoke / Electrochemical CO Unit", mat: "UL 217 / UL 2034 Flame-Retardant ABS", fasteners: "Ceiling Box + 14/3 WG Interconnect Whip"
  }, HW(200.2), HN(571.8), 8.80, "smoke", 0, "HOUSE", 0.0, 1.0, 4.4);

  addWallDevice3D({
    partId: "RM-BED4::HALL-TSTAT-ROUND", parentId: "RM-BED4", cat: "MEP_LIGHT",
    name: "North Hallway Round Dial Zone Thermostat (Furnace #1 Sleeping Wing)",
    code: "[PHOTO-VERIFIED 2026-12-03] Hallway_01.jpg & Office_Doorway_09.jpg · 24VAC 18/5 Thermostat Wire",
    dims: "3.4\" Dia Classic Round Dial Thermostat @ EL. +5'-1\"", mat: "Brushed Gold/White Dial + Bimetallic/Electronic Sensor", fasteners: "18/5 Brown Thermostat Cable down to Furnace #1"
  }, HW(198.92), HN(569.2), 5.10, 180, "thermostat_round", "#f8fafc", "HOUSE", -0.8, 1.0, 0.5);

  addWallDevice3D({
    partId: "RM-BED4::HALL-OUTLET", parentId: "RM-BED4", cat: "MEP_DEVICE",
    name: "North Hallway Baseboard Duplex Receptacle (Below Round Thermostat)",
    code: "[PHOTO-VERIFIED 2026-12-03] Hallway_01.jpg · NEC 210.52(H) Hallway >=10' Outlet",
    dims: "1-Gang White Duplex Plate @ EL. +1'-9\"", mat: "Thermoplastic + 15A Outlet", fasteners: "14/2 White NM-B"
  }, HW(198.92), HN(569.2), 1.80, 180, "outlet", "#f8fafc", "HOUSE", -0.8, 1.0, 0.4);

  addWallDevice3D({
    partId: "RM-BED4::HALL-SW-3WAY", parentId: "RM-BED4", cat: "MEP_DEVICE",
    name: "North Hallway 3-Way Light Switch (Outside Bedroom 2 / Primary)",
    code: "[PHOTO-VERIFIED 2026-12-03] Hallway_01.jpg · NEC 210.70(A)(1)",
    dims: "1-Gang White Switch @ EL. +4'-7\"", mat: "15A 3-Way Toggle Switch", fasteners: "14/3 White NM-B Traveler"
  }, HW(198.92), HN(580.8), 4.60, 180, "switch1", "#f8fafc", "HOUSE", -0.8, 1.5, 0.5);

  // Full Hall Bath [PHOTO-VERIFIED]: 3-Light Vanity Bar, Ceiling Exhaust Fan, Floor Register, GFCI, Switch, Plumbing & Roof Stack!
  addFixture3D({
    partId: "RM-BED4::BATH-VANITY-LIGHT", parentId: "RM-BED4", cat: "MEP_LIGHT",
    name: "Full Hall Bath 3-Light Black Gooseneck Seeded-Glass Vanity Fixture",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · Damp-Rated Vanity Luminaire",
    dims: "25.0\" Wide × 9.0\" High Matte-Black Bar w/ 3 Seeded-Glass Shades @ EL. +6'-8\"",
    mat: "Powder-Coated Steel + Clear Seeded Glass + LED Edison Lamps", fasteners: "4\" Round Wall Junction Box above Mirror"
  }, HW(207.2), HN(564.85), 6.75, "vanity3", 0, "HOUSE", 0.5, 0.5, 0.7);

  addFixture3D({
    partId: "RM-BED4::BATH-EXHAUST-FAN", parentId: "RM-BED4", cat: "MEP_HVAC",
    name: "Full Hall Bath Ceiling Exhaust Fan (80 CFM) & 4\" Attic Vent Duct",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · IRC M1507 Mechanical Bath Exhaust",
    dims: "9.5\" × 9.5\" White Grille + Galvanized Blower Housing @ EL. +8'-10\"",
    mat: "Galvanized Steel Housing + Polymer Grille", fasteners: "Joist Hanger Bars + 4\" Insulated Duct to Roof Vent"
  }, HW(210.2), HN(567.8), 8.82, "bath_fan", 0, "HOUSE", 1.2, 1.0, 4.5);

  addHvacGrille3D({
    partId: "RM-BED4::BATH-FLOOR-REG", parentId: "RM-BED4", cat: "MEP_HVAC",
    name: "Full Hall Bath 4\"×10\" Ceramic-Tile Floor HVAC Supply Register",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · Between Toilet & Tub Alcove",
    dims: "4.0\" × 10.0\" Louvered Floor Diffuser @ F.F.E. +0'-8\"", mat: "Stamped Steel", fasteners: "6\" Galvanized Basement Duct Takeoff"
  }, HW(212.1), HN(566.9), zF, IN(4.0), IN(10.0), 0, true, "#a8a29e", "HOUSE", 1.2, 0.5, 0.2);

  addWallDevice3D({
    partId: "RM-BED4::BATH-GFCI", parentId: "RM-BED4", cat: "MEP_DEVICE",
    name: "Full Hall Bath 20A Decorator GFCI Receptacle (Above Beadboard Cap)",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · NEC 210.8(A)(1) & 210.11(C)(3) 20A Bath Circuit",
    dims: "2.75\" × 4.50\" White GFCI @ EL. +4'-4\" Right of Vanity", mat: "UL 943 Self-Testing 20A GFCI", fasteners: "Dedicated 12/2 Yellow NM-B Circuit"
  }, HW(209.0), HN(564.65), 4.35, 90, "gfci", "#f8fafc", "HOUSE", 0.8, 0.5, 0.5);

  addWallDevice3D({
    partId: "RM-BED4::BATH-SW", parentId: "RM-BED4", cat: "MEP_DEVICE",
    name: "Full Hall Bath Vanity Light & Exhaust Fan Switch",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · Stub Partition Wall @ EL. +4'-6\"",
    dims: "1-Gang Dual/Toggle Switch @ EL. +4'-6\"", mat: "White Thermoplastic", fasteners: "14/2 & 14/3 NM-B"
  }, HW(206.0), HN(571.40), 4.55, -90, "switch1", "#f8fafc", "HOUSE", 0.5, 0.8, 0.5);

  // [PHOTO-VERIFIED 2026-12-05] 1960 Knotty-Pine Bedrooms (Bed 2 & Bed 4) + Late-1970s Primary Suite, Split Dressing Vanity & En-Suite Gas WH #2 Closet!
  [
    ["RM-BED2", "Bedroom 2 (1960 Golden Knotty-Pine)",  193.5, 581.4, 198.41, 580.8, 0,   188.39, 578.8, 180, -2.2, 2.0, [[191.5, 575.90, 90], [188.39, 581.8, 180]]],
    ["RM-BED4", "Bedroom 4 (1960 Reddish Knotty-Pine)", 208.0, 581.8, 202.83, 580.0, 180, 213.09, 582.5, 0,    2.2, 2.0, [[204.5, 575.50, 90], [213.09, 585.5, 0]]]
  ].forEach(([rId, rLbl, lw, ln, sww, swn, swDeg, regW, regN, regDeg, dxE, dyE, outList]) => {
    addFixture3D({
      partId: `${rId}::CEIL-DOME`, parentId: rId, cat: "MEP_LIGHT",
      name: `${rLbl} Ceiling Flush Light Fixture`,
      code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003520..003552.jpg ([96, 104]) · Mounted on Knotty-Pine T&G Ceiling",
      dims: "11.5\" Dia Brass/White Flush Ceiling Luminaire @ EL. +8'-9\"", mat: "Brass/White Collar + Glass Shade", fasteners: "4\" Steel Octagon Box"
    }, HW(lw), HN(ln), 8.78, "dome", 0, "HOUSE", dxE, dyE, 4.2);

    addWallDevice3D({
      partId: `${rId}::SW-ENTRY`, parentId: rId, cat: "MEP_DEVICE",
      name: `${rLbl} Entry Door 1-Gang Toggle Switch`,
      code: "[PHOTO-VERIFIED 2026-12-05] 1960 Core 15A Toggle in Knotty-Pine Wall",
      dims: "2.75\" × 4.50\" Ivory Toggle Switch @ EL. +4'-6\"", mat: "Thermoplastic + Galvanized Steel Box", fasteners: "14/2 Copper Branch"
    }, HW(sww), HN(swn), 4.55, swDeg, "switch1", "#fefce8", "HOUSE", dxE, dyE, 0.5);

    addHvacGrille3D({
      partId: `${rId}::REG-SUPPLY`, parentId: rId, cat: "MEP_HVAC",
      name: `${rLbl} Original 1960 Brown Metal Perimeter Baseboard Supply Diffuser (Under Window)`,
      code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003538903 ([101]) & 003556419 ([106]) · Classic 1960 Baseboard Heat Diffuser!",
      dims: "18.0\" Wide × 4.5\" High Brown Painted Stamped-Steel Baseboard Diffuser", mat: "1960 Heavy Stamped Steel", fasteners: "6\" Galvanized Basement Takeoff"
    }, HW(regW), HN(regN), 0.92, 1.50, IN(4.5), regDeg, false, "#78553a", "HOUSE", dxE, dyE, 0.2);

    outList.forEach(([ow, on, odeg], oI) => {
      addWallDevice3D({
        partId: `${rId}::OUT-${oI+1}`, parentId: rId, cat: "MEP_DEVICE",
        name: `${rLbl} Wall Duplex Receptacle #${oI+1} (1960 Knotty-Pine Wall)`,
        code: "[PHOTO-VERIFIED 2026-12-05] [99, 107] · 1960 Core 15A Receptacle",
        dims: "2.75\" × 4.50\" Ivory/White Plate @ EL. +1'-8\"", mat: "Thermoplastic", fasteners: "14/2 Copper Branch"
      }, HW(ow), HN(on), 1.75, odeg, "outlet", "#fefce8", "HOUSE", dxE, dyE, 0.4);
    });
  });

  // [PHOTO-VERIFIED 2026-12-05] Bedroom 4 High-Wall Brown Return/Transfer Grille Above Entry Door ([99])!
  addHvacGrille3D({
    partId: "RM-BED4::RET-HIGH-DOOR", parentId: "RM-BED4", cat: "MEP_HVAC",
    name: "Bedroom 4 High-Wall Brown Louvered Return/Transfer Air Grille (Above Entry Door)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003531790.jpg ([99])",
    dims: "14.0\" × 6.0\" Brown Stamped-Steel Grille @ EL. +7'-9\" (Above Door Head Casing)", mat: "Painted Steel", fasteners: "Stud-Bay Transfer/Return Opening"
  }, HW(202.72), HN(577.2), 7.75, 1.17, 0.50, 180, false, "#6b4423", "HOUSE", 1.8, 2.0, 0.6);

  // [PHOTO-VERIFIED 2026-12-05] Primary Suite Entry Corridor Switches ([112, 114]), Ceiling Fan + 2 Domes ([120, 128, 134]), Study Sconces ([123]), Dual-Closet Floor Register ([127, 128]) & Outlets!
  addWallDevice3D({
    partId: "RM-PRIMARY::HALL-SW-PRI", parentId: "RM-PRIMARY", cat: "MEP_DEVICE",
    name: "Primary Entry Corridor East Wall Light Switches (Outside Linen Closet)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003609877 & 003612863.jpg ([112, 114])",
    dims: "Two White 1-Gang Plates @ EL. +4'-6\"", mat: "White Thermoplastic", fasteners: "Fed from PNL-STR01-PRI Westinghouse Sub-Panel"
  }, HW(198.90), HN(586.7), 4.55, 180, "switch2", "#f8fafc", "HOUSE", -1.0, 3.0, 0.5);

  addMepBox({
    partId: "RM-PRIMARY::CEIL-FAN-5BLADE", parentId: "RM-PRIMARY", cat: "MEP_LIGHT",
    name: "Primary Suite 52\" 5-Blade Oak & Brass Ceiling Fan w/ Center Light Kit",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003638057 & 003641783.jpg ([120, 121])",
    dims: "52.0\" Sweep 5 Oak Blades + Frosted Center Bowl @ EL. +7'-10\"..+8'-9\"",
    mat: "Polished Brass Motor Housing + Stained Oak Blades", fasteners: "Ceiling Box on Attic Truss Chord"
  }, HW(191.0), HN(598.0), 4.2, 4.2, 7.95, 8.80, 22, "#92400e", 1.0, MAT.OAK_CAB, 0.3, 12, "HOUSE", -1.5, 4.5, 4.2);

  [[192.2, 602.2, "NORTH-DRESSING"], [198.2, 592.2, "SOUTH-ENTRY"]].forEach(([dw, dn, dTag]) => {
    addFixture3D({
      partId: `RM-PRIMARY::DOME-${dTag}`, parentId: "RM-PRIMARY", cat: "MEP_LIGHT",
      name: `Primary Bedroom ${dTag} Flush-Mount Glass Ceiling Dome`,
      code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003702721 ([128]) & 003734477 ([134])",
      dims: "11.5\" Dia Brushed Collar + Frosted Glass Dome @ EL. +8'-9\"", mat: "Steel + Opal Glass", fasteners: "4\" Ceiling Box"
    }, HW(dw), HN(dn), 8.80, "dome", 0, "HOUSE", -1.2, 4.5, 4.2);
  });

  addHvacGrille3D({
    partId: "RM-PRIMARY::REG-CLOSETS-FLR", parentId: "RM-PRIMARY", cat: "MEP_HVAC",
    name: "Primary Suite Brown 4\"×10\" Floor HVAC Supply Register (Between Dual NE Closets)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003658541 & 003702721.jpg ([127, 128])",
    dims: "4.0\" × 10.0\" Brown Stamped-Steel Floor Diffuser @ F.F.E. +0'-8\"", mat: "Painted Stamped Steel", fasteners: "6\" Insulated Crawlspace Duct Takeoff"
  }, HW(188.6), HN(602.9), zF, IN(10.0), IN(4.0), 0, true, "#6b4423", "HOUSE", -1.5, 5.0, 0.2);

  [
    ["OUT-ENTRY-SW", "Primary Entry Wall Switch & Outlet", 198.4, 590.20, 4.5, 90, "switch1"],
    ["OUT-EAST-HUTCH","Primary East Window Wall Duplex Outlet (Under Window [125])", 183.72, 598.2, 1.75, 180, "outlet"],
    ["OUT-NORTH-CL",  "Primary Closet Pier Wall Switch/Outlet ([130])",              193.00, 603.20, 4.5, -90, "switch1"],
    ["OUT-BATH-DOOR", "Primary Bedroom Wall Duplex Outlet Outside Bath Door ([134])",193.30, 600.8, 1.75, 0,   "outlet"]
  ].forEach(([tag, nm, ow, on, oz, odeg, kd]) => {
    addWallDevice3D({
      partId: `RM-PRIMARY::${tag}`, parentId: "RM-PRIMARY", cat: "MEP_DEVICE",
      name: nm, code: "[PHOTO-VERIFIED 2026-12-05] Primary Suite Westinghouse Sub-Panel Branch Device",
      dims: "2.75\" × 4.50\" Ivory/White Plate", mat: "Thermoplastic", fasteners: "14/2 Copper Branch from PNL-STR01-PRI"
    }, HW(ow), HN(on), oz, odeg, kd, "#fefce8", "HOUSE", -1.5, 4.5, 0.4);
  });

  // [PHOTO-VERIFIED 2026-12-05] Split Dressing Vanity Sconces & GFCI ([129, 130]) + En-Suite Bath Exhaust Fan, Switches & Dedicated Bradford White LP Gas Water Heater #2 ([131..136])!
  addFixture3D({
    partId: "RM-PRIMARY::PBATH-LIGHT", parentId: "RM-PRIMARY", cat: "MEP_LIGHT",
    name: "Primary Split Dressing Vanity Twin Chrome 3-Light Frosted-Glass Sconce Bars",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003707536 & 003711245.jpg ([129, 130]) · Flanking Vanity Mirror Outside Bath Door!",
    dims: "Dual 18\" Chrome & Frosted-Bell Vanity Bars @ EL. +6'-6\"", mat: "Chrome Steel + Frosted Glass Shades", fasteners: "Wall Junction Boxes"
  }, HW(193.75), HN(601.4), 6.55, "vanity3", 90, "HOUSE", -1.0, 5.2, 0.7);

  addFixture3D({
    partId: "RM-PRIMARY::PBATH-FAN", parentId: "RM-PRIMARY", cat: "MEP_HVAC",
    name: "Primary En-Suite Bath Ceiling Exhaust Fan",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003716100.jpg ([131]) · White Square Grille Above Shower/Toilet",
    dims: "9.5\" × 9.5\" Grille + Attic Blower Box @ EL. +8'-10\"", mat: "Galvanized Steel + Polymer Grille", fasteners: "4\" Insulated Attic Exhaust Duct"
  }, HW(198.8), HN(606.2), 8.82, "bath_fan", 0, "HOUSE", 0.0, 5.5, 4.5);

  addWallDevice3D({
    partId: "RM-PRIMARY::PBATH-GFCI", parentId: "RM-PRIMARY", cat: "MEP_DEVICE",
    name: "Primary Split Dressing Vanity 20A Receptacle & En-Suite Bath Toggle Switch",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003711245 & 003742655.jpg ([130, 135])",
    dims: "2.75\" × 4.50\" Ivory/White Plate @ EL. +4'-2\"", mat: "Thermoplastic", fasteners: "Fed from PNL-STR01-PRI"
  }, HW(197.80), HN(602.99), 4.25, 90, "gfci", "#f8fafc", "HOUSE", 0.0, 5.5, 0.5);

  // [PHOTO-VERIFIED 2026-12-05] WATER HEATER #2 — Bradford White Propane Gas Atmospheric-Vent Water Heater Inside Primary Bath Louvered Closet ([136])!
  addMepBox({
    partId: "RM-PRIMARY::WH-2-LP-BRADFORD", parentId: "RM-PRIMARY", cat: "MEP_PLUMB",
    name: "Water Heater #2 — Bradford White 'Energy Saver' Propane Gas Atmospheric-Vent Tank (Primary Bath Louvered Closet!)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003745074.jpg ([136]) · SOLVES NE Galvanized Roof B-Vent Stack!",
    dims: "18.0\" Dia × 57.0\" Tall Grey/Blue Jacketed LP Gas Tank + Draft Hood + Copper T&P Relief @ F.F.E. +0'-8\"..+5'-5\"",
    mat: "Vitraglas-Lined Steel Tank + Robertshaw Millivolt LP Gas Control + Yellow CSST Gas Whip + Blue-Wheel Gate Valve",
    fasteners: "3/4\" Sweat Copper Hot/Cold Risers + 3\"/4\" Galvanized Flue Straight Through Ceiling to ROOF-GALV-NE!"
  }, HW(195.1), HN(608.3), 1.55, 1.55, zF, zF + 4.75, 0, "#cbd5e1", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", -0.8, 5.8, 0.8);

  addMepRun3D({
    partId: "RM-PRIMARY::WH2-BVENT-FLUE", parentId: "RM-PRIMARY", relId: "RM-PRIMARY::WH-2-LP-BRADFORD", cat: "MEP_HVAC",
    name: "Water Heater #2 4.0\" Galvanized B-Vent Flue Pipe (Primary Bath Closet Draft Hood -> Attic Offset -> NE Galvanized Roof Stack!)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003745074.jpg ([136]) + Listing-Aerial-North-Rear-and-Garage.png!",
    dims: "4.0\" Galvanized Flue Rising Vertically Through Closet Ceiling into Attic -> 45° Attic Offset to NE Roof Termination",
    mat: "26-Ga Galvanized Steel / Type-B Gas Vent", fasteners: "Draft-Hood Screws + Attic Firestop Ceiling Support"
  }, [[HW(195.1), HN(608.3), 5.42], [HW(195.1), HN(608.3), 9.25], [HW(186.2), HN(606.2), 10.65], [HW(186.2), HN(606.2), 11.0]], IN(2.0), "#cbd5e1", MAT.BRUSHED_STEEL, "HOUSE", -0.8, 5.8, 4.2);

  addMepRun3D({
    partId: "RM-PRIMARY::WH2-LP-GAS-LINE", parentId: "RM-PRIMARY", relId: "RM-PRIMARY::WH-2-LP-BRADFORD", cat: "MEP_PLUMB",
    name: "Primary Suite Crawlspace 1/2\" Black-Iron / Copper LP Gas Branch & Yellow CSST Appliance Connector (Feeds WH #2)",
    code: "[PHOTO-VERIFIED 2026-12-05] Yellow Coated Gas Flex + Blue Quarter-Turn Brass Gas Cock Visible at Base of WH #2 in [136]!",
    dims: "1/2\" LP Branch Orthogonally along Joists & Crawlspace -> Primary Bath Closet Vertical Stub-Up @ EL. +1'-4\"",
    mat: "Schedule 40 Black Iron + Yellow Coated Brass/SS Appliance Whip", fasteners: "Joist Hangers + Flare Shutoff Valve"
  }, [[HW(206.8), HN(589.6), -0.32], [HW(195.1), HN(589.6), -0.32], [HW(195.1), HN(608.8), -0.32], [HW(195.1), HN(608.8), 1.35]], IN(0.40), "#eab308", MAT.BRUSHED_STEEL, "HOUSE", -0.5, 2.5, -0.5);

  // --- 1E. KITCHEN, BREAKFAST, PANTRY, LAUNDRY MUDROOM & HALF BATH ---
  // [PHOTO-VERIFIED] 7 Recessed 6" LED Cans + 1 Breakfast Flush Dome + 3 Black Wire-Cage Island Pendants (PXL_20260530_113515280.jpg)
  [
    [215.5, 548.2, "SE-SINK"], [220.5, 547.8, "SW-SINK"], [226.8, 547.8, "SW-CORNER"],
    [227.8, 553.5, "WEST-RANGE"], [215.2, 558.5, "NE-FRIDGE"], [229.0, 558.2, "NW-HALL"], [221.0, 562.2, "N-SLIDER"]
  ].forEach(([cw, cn, cTag], cIdx) => {
    addFixture3D({
      partId: `RM-KITCHEN::CAN6-${cIdx+1}`, parentId: "RM-KITCHEN", cat: "MEP_LIGHT",
      name: `Kitchen 6" IC-AT Recessed LED Downlight #${cIdx+1} (${cTag})`,
      code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113515280.jpg · IC Airtight LED Retrofit Trim",
      dims: "6.0\" Aperture Baffle + 7.2\" IC Housing Can @ EL. +8'-10\"",
      mat: "Galvanized IC Can + White Spun Aluminum Trim (2700K/3000K LED)", fasteners: "Adjustable Joist Bar Hangers + 14/2 NM-B Daisy-Chain"
    }, HW(cw), HN(cn), 8.82, "can6", 0, "HOUSE", 1.0, -0.8, 4.2);
  });

  addFixture3D({
    partId: "RM-KITCHEN::DOME-BREAKFAST", parentId: "RM-KITCHEN", cat: "MEP_LIGHT",
    name: "Kitchen / Breakfast Area Brushed-Nickel Flush-Mount Ceiling Dome",
    code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113515280.jpg",
    dims: "13.0\" Dia Brushed-Nickel & Frosted Glass Dome @ EL. +8'-9\"", mat: "Brushed Steel + Frosted Glass", fasteners: "4\" Ceiling Octagon Box"
  }, HW(223.8), HN(559.2), 8.80, "dome", 0, "HOUSE", 1.0, 0.8, 4.2);

  [551.4, 553.8, 556.2].forEach((pn, pIdx) => {
    addFixture3D({
      partId: `RM-KITCHEN::PENDANT-${pIdx+1}`, parentId: "RM-KITCHEN", cat: "MEP_LIGHT",
      name: `Kitchen Island Black Wire-Cage Industrial Pendant Light #${pIdx+1}`,
      code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113456311.jpg · 3-Pendant Island Row",
      dims: "8.8\" Geometric Matte-Black Cage + Cord Canopy (Drop EL. +8'-10\" -> +6'-5\")",
      mat: "Powder-Coated Steel Wire Cage + Vintage LED Filament Lamp", fasteners: "4\" Ceiling Box + Strain-Relief Cord Grip"
    }, HW(221.2), HN(pn), 8.80, "pendant", 0, "HOUSE", 1.0, 0.0, 3.8);
  });

  // [PHOTO-VERIFIED] Stainless Under-Cabinet Exhaust Range Hood + 240V 50A Range Outlet + 5 Countertop 20A GFCI Outlets!
  addMepBox({
    partId: "RM-KITCHEN::RANGE-HOOD", parentId: "RM-KITCHEN", cat: "MEP_HVAC",
    name: "Kitchen 30\" Stainless-Steel Under-Cabinet Range Exhaust Hood & Duct",
    code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113456311.jpg · IRC M1503 Range Hood",
    dims: "30.0\" × 18.5\" × 6.0\" Stainless Canopy @ EL. +5'-2\" + 3.25\"×10\" Exhaust Duct",
    mat: "430 Brushed Stainless Steel + Aluminum Mesh Grease Filter", fasteners: "4 × #10 Cabinet Screws + Hardwired 120V Whip"
  }, HW(229.2), HN(552.0), 1.55, 2.50, 5.15, 5.65, 0, "#cbd5e1", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", 2.8, 0.0, 1.2);

  addWallDevice3D({
    partId: "RM-KITCHEN::OUT-240V-RANGE", parentId: "RM-KITCHEN", cat: "MEP_DEVICE",
    name: "Kitchen 240V 50A NEMA 14-50 Electric Range Receptacle (Behind GE Range)",
    code: "[CODE-PREDICTED · NEC 210.19(A)(3)] Dedicated 50A 120/240V Range Branch Circuit",
    dims: "4.56\" × 4.50\" Flush 50A 4-Wire Receptacle @ EL. +1'-4\"", mat: "Heavy-Duty Thermoplastic + 6/3 WG SER/NM-B", fasteners: "2-Gang Deep Box"
  }, HW(230.20), HN(552.0), 1.35, 0, "outlet240", "#1e293b", "HOUSE", 2.8, 0.0, 0.3);

  [
    ["GFCI-SINK-E",  "Kitchen Backsplash 20A GFCI Outlet #1 (East of Sink)",  217.5,  545.22, 90],
    ["GFCI-SINK-W",  "Kitchen Backsplash 20A GFCI Outlet #2 (West of Sink)",  224.6,  545.22, 90],
    ["GFCI-SW-CRN",  "Kitchen Backsplash 20A Small-Appliance Outlet #3 (SW Microwave)", 228.0, 545.22, 90],
    ["GFCI-RANGE-S", "Kitchen West Backsplash 20A GFCI Outlet #4 (South of Range)", 230.20, 549.2, 0],
    ["GFCI-RANGE-N", "Kitchen West Backsplash 20A GFCI Outlet #5 (North of Range)", 230.20, 554.6, 0]
  ].forEach(([tag, nm, gw, gn, gdeg]) => {
    addWallDevice3D({
      partId: `RM-KITCHEN::${tag}`, parentId: "RM-KITCHEN", cat: "MEP_DEVICE",
      name: nm, code: "[PHOTO-VERIFIED 2026-05-30] NEC 210.52(C) & 210.8(A)(6) · Two 20A Small-Appliance GFCI Circuits",
      dims: "2.75\" × 4.50\" White GFCI in Subway-Tile Backsplash @ EL. +4'-1\" (5\" Above Counter)",
      mat: "20A Tamper-Resistant GFCI", fasteners: "12/2 Yellow NM-B Small-Appliance Circuits #1 & #2"
    }, HW(gw), HN(gn), 4.12, gdeg, "gfci", "#f8fafc", "HOUSE", 1.8, -1.2, 0.5);
  });

  // [PHOTO-VERIFIED] Breakfast / Pantry Wall: Digital Thermostat, 2-Gang Switch, Baseboard Outlet & 24"×8" Return Air Grille!
  addWallDevice3D({
    partId: "RM-KITCHEN::TSTAT-DIGITAL", parentId: "RM-KITCHEN", cat: "MEP_LIGHT",
    name: "Kitchen / Rear-Hall Digital Programmable Zone Thermostat (Furnace #2 West Wing)",
    code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113515280.jpg · 24VAC Programmable Thermostat",
    dims: "5.1\" × 3.8\" White Digital LCD Thermostat @ EL. +5'-2\"", mat: "ABS + Backlit LCD + 18/5 Thermostat Wire", fasteners: "Wall Plate + 18/5 Cable to Furnace #2"
  }, HW(230.20), HN(561.2), 5.20, 0, "thermostat_rect", "#ffffff", "HOUSE", 1.8, 1.0, 0.6);

  addWallDevice3D({
    partId: "RM-KITCHEN::SW-2G-REAR", parentId: "RM-KITCHEN", cat: "MEP_DEVICE",
    name: "Kitchen / Breakfast 2-Gang Light Switch (Recessed Cans & Island Pendants)",
    code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113515280.jpg · Below-Right of Thermostat @ EL. +4'-5\"",
    dims: "4.56\" × 4.50\" White 2-Gang Switch Plate", mat: "Thermoplastic + Dimmer/Toggle Switches", fasteners: "14/2 & 14/3 White NM-B"
  }, HW(230.20), HN(560.5), 4.45, 0, "switch2", "#ffffff", "HOUSE", 1.8, 1.0, 0.5);

  addWallDevice3D({
    partId: "RM-KITCHEN::OUT-REAR-RET", parentId: "RM-KITCHEN", cat: "MEP_DEVICE",
    name: "Kitchen North-West Wall Baseboard Duplex Outlet (Left of Return Grille)",
    code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113515280.jpg",
    dims: "1-Gang White Duplex Outlet @ EL. +1'-9\"", mat: "20A Nylon Receptacle", fasteners: "12/2 Yellow NM-B"
  }, HW(230.20), HN(560.7), 1.80, 0, "outlet", "#ffffff", "HOUSE", 1.8, 1.0, 0.4);

  addHvacGrille3D({
    partId: "RM-KITCHEN::RET-WEST-24X8", parentId: "RM-KITCHEN", cat: "MEP_HVAC",
    name: "Kitchen / Pantry Wall 24\"×8\" Louvered Cold-Air Return Grille",
    code: "[PHOTO-VERIFIED 2026-05-30] PXL_20260530_113515280.jpg · Return Air to Furnace #2",
    dims: "24.0\" × 8.0\" Stamped White Steel Return Grille @ EL. +1'-1\"", mat: "Powder-Coated Steel", fasteners: "Panned Stud Cavity to Basement Return Trunk"
  }, HW(230.20), HN(562.4), 1.12, 2.0, IN(8.0), 0, false, "#ffffff", "HOUSE", 1.8, 1.0, 0.3);

  // Walk-In Pantry [PHOTO-VERIFIED]: Ceiling Dome & Inside Right Wall Cream Toggle Switch (Pantry_01..02.jpg)
  addFixture3D({
    partId: "RM-UTILITY::PANTRY-DOME", parentId: "RM-UTILITY", cat: "MEP_LIGHT",
    name: "Walk-In Pantry Ceiling Round Flush Dome Light",
    code: "[PHOTO-VERIFIED 2026-12-03] Pantry_01..02.jpg · NEC 410.16 Closet/Pantry Luminaire Clearance",
    dims: "9.5\" Dia Enclosed Glass Dome @ EL. +8'-9\"", mat: "Enclosed Glass + Brushed Collar", fasteners: "4\" Ceiling Box + 14/2 NM-B"
  }, HW(233.3), HN(560.2), 8.80, "dome", 0, "HOUSE", 2.2, 1.8, 4.2);

  addWallDevice3D({
    partId: "RM-UTILITY::PANTRY-SW", parentId: "RM-UTILITY", cat: "MEP_DEVICE",
    name: "Walk-In Pantry Interior 1-Gang Toggle Light Switch",
    code: "[PHOTO-VERIFIED 2026-12-03] Pantry_02.jpg · Inside Right Wall @ EL. +4'-6\"",
    dims: "2.75\" × 4.50\" Ivory/Cream Toggle Switch Plate", mat: "Thermoplastic + 15A Switch", fasteners: "14/2 White NM-B"
  }, HW(230.59), HN(560.6), 4.55, 180, "switch1", "#fef3c7", "HOUSE", 2.2, 1.5, 0.5);

  // Laundry, Rear Mudroom & Half Bath [PHOTO-VERIFIED 2026-12-05 ([57..73]) + Square D QO Directory!]:
  addWallDevice3D({
    partId: "RM-UTILITY::OUT-240V-DRYER", parentId: "RM-UTILITY", cat: "MEP_DEVICE",
    name: "Laundry 240V 30A Electric Clothes Dryer Receptacle (Square D QO Ckts 17/19)",
    code: "[PHOTO-VERIFIED PANEL + DRYER 2026-12-05] PNL-STR01-GAR Ckt 17-19 'Dryer' behind Graphite Front-Load Dryer ([59, 60])",
    dims: "4.56\" × 4.50\" Flush 30A Receptacle @ EL. +2'-8\"", mat: "Heavy-Duty Nylon + 10/3 Copper NM-B", fasteners: "2-Gang Deep Box"
  }, HW(235.6), HN(545.28), 2.70, 90, "outlet240", "#1e293b", "HOUSE", 2.5, -2.5, 0.4);

  addWallDevice3D({
    partId: "RM-UTILITY::OUT-WASHER-DED", parentId: "RM-UTILITY", cat: "MEP_DEVICE",
    name: "Laundry Dedicated Washing Machine Receptacle (Square D QO Ckt 20 'Washer')",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003321942.jpg ([59]) + QO Directory Ckt 20!",
    dims: "1-Gang Receptacle beside Recessed Washer Box @ EL. +3'-10\"", mat: "20A Nylon Receptacle", fasteners: "12/2 White 1990 NM-B from Garage QO Panel"
  }, HW(232.8), HN(545.28), 3.85, 90, "outlet", "#f8fafc", "HOUSE", 2.5, -2.5, 0.5);

  addWallDevice3D({
    partId: "RM-UTILITY::OUT-20A-LAUNDRY", parentId: "RM-UTILITY", cat: "MEP_DEVICE",
    name: "Laundry Built-In Sink Countertop 20A GFCI Receptacle (Square D QO Ckt 16 'Utility Recepts 18-21')",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003326133.jpg ([60, 61]) · Above Speckled Laminate Utility Sink Counter!",
    dims: "2.75\" × 4.50\" White 20A GFCI @ EL. +4'-2\"", mat: "UL 943 20A GFCI", fasteners: "12/2 White 1990 NM-B from PNL-STR01-GAR"
  }, HW(239.2), HN(545.28), 4.15, 90, "gfci", "#f8fafc", "HOUSE", 2.5, -2.5, 0.5);

  addMepRun3D({
    partId: "RM-UTILITY::DRYER-VENT-4IN", parentId: "RM-UTILITY", cat: "MEP_HVAC",
    name: "Laundry 4.0\" Rigid Metal Clothes Dryer Exhaust Duct & Exterior Hood",
    code: "[PHOTO-VERIFIED DRYER 2026-12-05] IRC M1502 · 4.0\" Smooth-Wall 26-Ga Metal Exhaust",
    dims: "4.0\" Dia Rigid Metal Exhaust + Backdraft Exterior Hood @ South Rim/Wall",
    mat: "26-Ga Galvanized/Aluminum Pipe + UL 181B Foil Tape", fasteners: "Foil-Taped Joints + Exterior Hood Flap"
  }, [[HW(235.6), HN(546.2), 1.5], [HW(235.6), HN(544.75), 1.5]], IN(2.0), "#cbd5e1", MAT.BRUSHED_STEEL, "HOUSE", 2.5, -4.5, 0.2);

  addFixture3D({
    partId: "RM-UTILITY::LAUNDRY-DOME", parentId: "RM-UTILITY", cat: "MEP_LIGHT",
    name: "Laundry Room Ceiling Bright Flush LED Dome Light (Square D QO Ckt 5)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003326133.jpg ([60, 61])",
    dims: "12.0\" Dia Flush LED Dome @ EL. +8'-9\"", mat: "White Trim + Acrylic Lens", fasteners: "Ceiling Box + Entry Switch"
  }, HW(236.5), HN(549.0), 8.80, "dome", 0, "HOUSE", 2.5, -1.0, 4.2);

  addFixture3D({
    partId: "RM-UTILITY::MUDROOM-GLOBE", parentId: "RM-UTILITY", cat: "MEP_LIGHT",
    name: "Rear Mudroom Hallway Ceiling Flush Globe Light (Square D QO Ckt 5)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003319260.jpg ([57])",
    dims: "8.5\" Dia Opal Globe @ EL. +8'-9\"", mat: "White Collar + Glass Globe", fasteners: "4\" Ceiling Box"
  }, HW(238.5), HN(554.6), 8.80, "globe", 0, "HOUSE", 2.6, 0.0, 4.2);

  addHvacGrille3D({
    partId: "RM-UTILITY::MUDROOM-FLR-REG", parentId: "RM-UTILITY", cat: "MEP_HVAC",
    name: "Rear Mudroom Black 4\"×10\" Floor HVAC Supply Register (Beside Garage Fire Door)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003344061.jpg ([68])",
    dims: "4.0\" × 10.0\" Matte-Black Stamped Steel Floor Diffuser @ F.F.E. +0'-8\"", mat: "Painted Steel", fasteners: "Crawlspace Supply Takeoff"
  }, HW(241.1), HN(557.2), zF, IN(4.0), IN(10.0), 0, true, "#18181b", "HOUSE", 2.8, 0.5, 0.2);

  addFixture3D({
    partId: "RM-UTILITY::HALFBATH-FAN", parentId: "RM-UTILITY", cat: "MEP_HVAC",
    name: "Half Bath Ceiling Exhaust Fan & Light (Square D QO Ckt 5 'BRM Fan')",
    code: "[PHOTO-VERIFIED 2026-12-05] QO Directory Ckt 5 + Half Bath Photos ([69..72])",
    dims: "9.0\" × 9.0\" Ceiling Exhaust Fan @ EL. +8'-10\"", mat: "Galvanized Housing + White Grille", fasteners: "4\" Insulated Attic Exhaust Duct"
  }, HW(239.0), HN(560.5), 8.82, "bath_fan", 0, "HOUSE", 2.8, 1.8, 4.5);

  addWallDevice3D({
    partId: "RM-UTILITY::HALFBATH-SW-2G", parentId: "RM-UTILITY", cat: "MEP_DEVICE",
    name: "Half Bath 2-Gang Ivory Toggle Switch (Light & Exhaust Fan)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003354032.jpg ([72])",
    dims: "4.56\" × 4.50\" Ivory 2-Gang Toggle Plate @ EL. +4'-5\"", mat: "Ivory Thermoplastic", fasteners: "14/2 & 14/3 White 1990 NM-B"
  }, HW(237.30), HN(556.39), 4.45, 90, "switch2", "#fefce8", "HOUSE", 2.6, 1.5, 0.5);

  addWallDevice3D({
    partId: "RM-UTILITY::HALFBATH-GFCI", parentId: "RM-UTILITY", cat: "MEP_DEVICE",
    name: "Half Bath Basin Wall Receptacle (Below Honey-Oak Mirrored Medicine Cabinet)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003351074.jpg ([71])",
    dims: "2.75\" × 4.50\" Ivory Plate @ EL. +3'-10\"", mat: "Thermoplastic", fasteners: "12/2 White 1990 NM-B"
  }, HW(236.39), HN(560.2), 3.85, 180, "gfci", "#fefce8", "HOUSE", 2.6, 1.8, 0.5);

  addHvacGrille3D({
    partId: "RM-UTILITY::HALFBATH-FLR-REG", parentId: "RM-UTILITY", cat: "MEP_HVAC",
    name: "Half Bath Brushed-Steel Floor HVAC Supply Register (Beside Pedestal Sink)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003349059 & 003351074.jpg ([70, 71])",
    dims: "4.0\" × 10.0\" Brushed-Steel Floor Diffuser in Seafoam Tile Floor", mat: "Brushed Steel", fasteners: "Crawlspace Duct Boot"
  }, HW(236.9), HN(558.8), zF, IN(4.0), IN(10.0), 0, true, "#cbd5e1", "HOUSE", 2.6, 1.8, 0.2);

  // --- 1E-2. EXPLODABLE 3D SANITARY PLUMBING FIXTURES, FAUCETS, SHUTOFF STOPS, P-TRAPS & APPLIANCE HOOKUPS ---
  // Kitchen [PHOTO-VERIFIED 2026-12-05 ([52, 53])]: Double-Bowl Stainless Sink + Chrome Faucet + P-Trap/Stops, Dishwasher Hookup & Fridge Ice-Maker Box!
  addMepBox({
    partId: "RM-KITCHEN::SINK-BASIN-FAUCET", parentId: "RM-KITCHEN", cat: "MEP_PLUMB",
    name: "Kitchen 33\"×22\" Brushed Stainless-Steel Double-Basin Drop-In Sink & Chrome Gooseneck Faucet",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003305024 & 003308048.jpg ([52, 53]) · Stainless Double Basin Under South Window",
    dims: "33.0\" × 22.0\" × 9.0\" 18-Ga 304 Stainless Double Basin + Chrome High-Arc Faucet",
    mat: "304 Brushed Stainless Steel + Chrome Brass Faucet", fasteners: "Under-Counter Clips + Silicone Bead + 3/8\" Braided Risers"
  }, HW(220.4), HN(546.3), 1.85, 2.75, 2.35, 4.15, 90, "#cbd5e1", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", 1.2, -2.2, 0.8);

  addMepBranches3D({
    partId: "RM-KITCHEN::SINK-PTRAP-DW-WHIP", parentId: "RM-KITCHEN", relId: "RM-KITCHEN::SINK-BASIN-FAUCET", cat: "MEP_PLUMB",
    name: "Kitchen Sink 1-1/2\" Tubular PVC P-Trap, Continuous Waste, Quarter-Turn Stops & Dishwasher High-Loop Hose",
    code: "[PHOTO-VERIFIED SINK/DW + DEDUCED] Dual Quarter-Turn Brass Ball Stops + 3/8\" Braided Hot Whip to Dishwasher",
    dims: "1-1/2\" Slip-Joint PVC Trap + 3/8\" Braided SS Supply Lines + Corrugated High-Loop DW Drain (Inside Base Cabinet)",
    mat: "Polypropylene Tubular Trap + Braided 304 Stainless", fasteners: "Compression Nuts & Stainless Hose Clamp"
  }, [
    [[HW(220.4), HN(546.3), 2.35], [HW(220.4), HN(546.3), 1.55], [HW(220.4), HN(545.0), 1.55]],
    [[HW(220.4), HN(545.8), 1.75], [HW(221.4), HN(545.8), 3.10], [HW(222.6), HN(545.8), 1.35]]
  ], IN(0.65), "#f8fafc", MAT.FLAT, "HOUSE", 1.2, -2.0, 0.5);

  addWallDevice3D({
    partId: "RM-KITCHEN::FRIDGE-ICEMAKER-BOX", parentId: "RM-KITCHEN", cat: "MEP_PLUMB",
    name: "Refrigerator Recessed 1/4\" Brass Ice-Maker Shutoff Box & Dedicated 120V Receptacle",
    code: "[PHOTO-VERIFIED FRIDGE + DEDUCED] Recessed in 2×4 Wall Cavity Directly Behind Stainless French-Door Fridge (APP-01)",
    dims: "5.5\" × 5.5\" Recessed Polystyrene Ice-Maker Box + 1/4\" Braided Line + 1-Gang Outlet @ EL. +2'-8\"",
    mat: "High-Impact ABS Box + Lead-Free Brass Quarter-Turn Valve", fasteners: "Stud Flange Nails"
  }, HW(212.99), HN(549.6), 2.65, 180, "outlet", "#f8fafc", "HOUSE", 0.8, 0.5, 0.4);

  // Full Hall Bath [PHOTO-VERIFIED]: Cultured-Marble Vanity Basin/Faucet/Trap, Elongated Toilet & Tub/Shower Valve!
  addMepBox({
    partId: "RM-BED4::BATH-VANITY-BASIN", parentId: "RM-BED4", cat: "MEP_PLUMB",
    name: "Full Hall Bath Molded Cultured-Marble Vanity Top, Chrome Faucet, Stops & 1-1/4\" P-Trap",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · White Integral Basin + Chrome Centerset Faucet",
    dims: "31.0\" × 19.0\" Basin @ EL. +3'-4\" + 1-1/4\" Trap & Dual Brass Stops",
    mat: "Cultured Marble + Chrome-Plated Brass", fasteners: "Silicone Set on White Cabinet + 1/2\" Copper/PEX Risers"
  }, HW(207.2), HN(565.65), 2.55, 1.55, 2.15, 3.85, 0, "#f8fafc", 1.0, MAT.FLAT, 0.3, 12, "HOUSE", 0.6, 0.5, 0.6);

  addMepBox({
    partId: "RM-BED4::BATH-TOILET", parentId: "RM-BED4", cat: "MEP_PLUMB",
    name: "Full Hall Bath Two-Piece White Vitreous-China Elongated Toilet, Wax Ring & Braided Tank Supply",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · 1.28/1.6 GPF Gravity-Flush Water Closet",
    dims: "28.0\" Deep × 17.5\" Wide × 30.0\" High @ F.F.E. +0'-8\"",
    mat: "Glazed Vitreous China + Brass Closet Bolts + 3/8\" Braided Supply", fasteners: "2 × 5/16\" Brass Closet Bolts on 4\" Closet Flange"
  }, HW(210.4), HN(565.9), 1.45, 2.30, zF, zF + 2.50, 0, "#ffffff", 1.0, MAT.FLAT, 0.3, 12, "HOUSE", 1.0, 0.5, 0.5);

  addMepBox({
    partId: "RM-BED4::BATH-TUB-VALVE", parentId: "RM-BED4", cat: "MEP_PLUMB",
    name: "Full Hall Bath 60\" Alcove Tub/Shower Mixing Valve, Diverter Spout & Showerhead",
    code: "[PHOTO-VERIFIED 2026-12-03] FullHallBath_01.jpg · Behind Patterned Shower Curtain on West/North Alcove",
    dims: "Pressure-Balance Brass Rough-In Valve @ EL. +3'-10\" + 1/2\" Copper Shower Riser to +6'-10\"",
    mat: "Forged Brass Valve Body + Chrome Trim + 1-1/2\" Bath Waste & Overflow", fasteners: "Stringer-Mounted between 2×4 Wet-Wall Studs"
  }, HW(212.8), HN(569.2), 0.75, 1.20, 2.1, 6.85, 0, "#cbd5e1", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", 1.4, 0.8, 0.6);

  // [PHOTO-VERIFIED 2026-12-05] Primary Split Dressing Vanity Basin ([129, 130]) + En-Suite Walk-In Shower & Toilet ([131, 133]), Half-Bath Pedestal Sink & Toilet ([70..72]), & Laundry Drop-In Utility Sink + Recessed Washer Box ([59..61])!
  addMepBox({
    partId: "RM-PRIMARY::PBATH-VANITY-OVAL", parentId: "RM-PRIMARY", cat: "MEP_PLUMB",
    name: "Primary Suite Split Dressing Vanity Oak Base, Oval Drop-In Basin, Chrome Faucet & 1-1/4\" P-Trap",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003707536 & 003711245.jpg ([129, 130]) · Located in Bedroom Dressing Alcove Outside Bath!",
    dims: "48\" Oak Kneehole Dressing Vanity + 19\" Oval White Basin @ EL. +3'-5\"",
    mat: "Vitreous China + Solid Oak Cabinet + Chrome Faucet", fasteners: "Fed by Bradford White LP Water Heater #2 (10 ft away!)"
  }, HW(194.6), HN(601.4), 1.7, 2.3, 2.1, 3.85, 0, "#f8fafc", 1.0, MAT.FLAT, 0.3, 12, "HOUSE", -0.8, 5.2, 0.6);

  addMepBox({
    partId: "RM-PRIMARY::PBATH-FIXTURES", parentId: "RM-PRIMARY", cat: "MEP_PLUMB",
    name: "Primary En-Suite Walk-In Glass-Door Shower Stall Mixing Valve & Elongated White Toilet",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003716100 & 003728038.jpg ([131, 133])",
    dims: "Fiberglass/Acrylic Walk-In Shower w/ Sliding Obscure-Glass Doors + Two-Piece White Toilet",
    mat: "Glazed Vitreous China + Anodized Aluminum / Tempered Glass + Brass Shower Valve", fasteners: "Tied to White 3\" PVC Stack #2"
  }, HW(200.6), HN(605.8), 2.6, 4.8, zF, zF + 3.2, 0, "#f8fafc", 1.0, MAT.FLAT, 0.3, 11, "HOUSE", 0.5, 5.5, 0.5);

  addMepBox({
    partId: "RM-UTILITY::HALFBATH-FIXTURES", parentId: "RM-UTILITY", cat: "MEP_PLUMB",
    name: "1990 Half-Bath White Vitreous-China Pedestal Sink, Chrome Faucet & Two-Piece Toilet",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003349059..003354032.jpg ([70..72])",
    dims: "22\" White Pedestal Lavatory + Chrome Centerset Faucet + Two-Piece White Toilet on Seafoam Tile",
    mat: "Glazed Vitreous China + Chrome Brass", fasteners: "Tied to 1990 North-Slope White PVC Stack #4"
  }, HW(238.6), HN(561.2), 3.4, 2.8, zF, zF + 3.1, 0, "#ffffff", 1.0, MAT.FLAT, 0.3, 11, "HOUSE", 2.8, 1.8, 0.5);

  addMepBox({
    partId: "RM-UTILITY::LAUNDRY-TUB-WASHERBOX", parentId: "RM-UTILITY", cat: "MEP_PLUMB",
    name: "Laundry Built-In Grey Composite Drop-In Utility Sink, Pull-Down Gooseneck Faucet & Recessed 1990 Dual-Valve Washer Box",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003321942..003332908.jpg ([59..63])",
    dims: "22\"×20\" Grey Composite Drop-In Basin in Speckled Counter + Recessed 2\" Standpipe Box behind Washer @ EL. +3'-8\"",
    mat: "Molded Quartz/Composite Basin + Chrome Pull-Down Faucet + ABS Washer Box", fasteners: "Countertop Clips + 1-1/2\" & 2\" PVC Traps"
  }, HW(238.8), HN(546.5), 2.4, 1.9, 2.2, 4.2, 0, "#64748b", 1.0, MAT.FLAT, 0.3, 12, "HOUSE", 2.5, -2.2, 0.5);

  // --- 1F. BASEMENT (B1) MECHANICAL CORRIDOR (STORAGE 1), 1990 CRAWLSPACE AMANA FURNACE #2 & NW UNDERGROUND WELL VAULT! ---
  // 1. Storage 1 (Under/Behind Open Stairs, [23, 25]): 1960 Core 90%+ Condensing LP Upflow Furnace #1 (FPE Ckt 5) + Decommissioned Brown Wood Furnace ('wood furnace' Ckt 10)!
  addMepBox({
    partId: "RM-LL-MECH::FURN-2", parentId: "RM-LL-MECH", cat: "MEP_HVAC",
    name: "Furnace #1 (1960 Core Basement) — 90%+ AFUE Condensing LP Gas Upflow Furnace & Return Drop",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003102898 & 003116984.jpg ([23, 25]) + Top Notch Inv #11776/#12598 (FPE Ckt 5)",
    dims: "21.0\" × 28.5\" × 54.0\" Grey Steel Cabinet + Left Galvanized Return Drop + Side Handy-Box Switch",
    mat: "Painted Heavy-Gauge Steel + Stainless-Steel Burners + 24-Ga Galvanized Plenum/Return",
    fasteners: "Powered from Basement FPE Panel Ckt 5 ('Gas furnace') · Serves 1960 Core & Primary Suite"
  }, HW(205.8), HN(555.5), 2.85, 2.10, -7.85, -1.45, 0, "#64748b", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", 2.0, 0.0, -1.2);

  addMepBox({
    partId: "RM-LL-MECH::FURN-1", parentId: "RM-LL-MECH", cat: "MEP_HVAC",
    name: "Decommissioned Add-On Forced-Air Wood-Burning Furnace ('wood furnace' on FPE Ckt 10 — Flue Disconnected!)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003116984.jpg ([25]) · External Honeywell Fan-Limit & 24V Boxes + Uncoupled Open 6\" Galv Elbow!",
    dims: "26.0\" × 34.0\" × 46.0\" Tan/Brown Heavy Steel Lowboy Cabinet @ EL. -8'-0\"..-4'-2\"",
    mat: "Heavy Plate-Steel Firebox + Tan Sheet-Metal Jacket + Honeywell Limit Control",
    fasteners: "6\" Galvanized Flue Elbow Physically Uncoupled from South Chimney Breech for Insurance/Safety Compliance!"
  }, HW(209.8), HN(551.2), 2.35, 2.80, -8.0, -4.15, 0, "#926c4c", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", 2.4, -0.5, -1.2);

  // Main Galvanized Rectangular Supply Trunk in 1960 Basement
  addMepBox({
    partId: "RM-LL-MECH::DUCT-MAIN-NS", parentId: "RM-LL-MECH", cat: "MEP_HVAC",
    name: "Basement Main N–S 18\"×8\" Galvanized Sheet-Metal Supply Trunk Duct",
    code: "[PHOTO-VERIFIED 2026-12-05] Visible Between 2×10 X-Bridged Joists in Storage 1 & Storage 2 ([11, 14, 25])!",
    dims: "40'-0\" N–S Run × 18.0\" × 8.0\" Hung Below 2×10 Joists @ EL. -1'-4\"..-0'-8\"",
    mat: "26-Ga Galvanized Sheet Steel w/ S-Slip & Drive Cleats", fasteners: "1\" Galvanized Duct Hanger Straps @ 4'-0\" O.C."
  }, HW(205.8), HN(568.5), 1.50, 41.0, -1.35, -0.68, 0, "#94a3b8", 1.0, MAT.GALV_STAMP, 0.25, 10, "HOUSE", 1.0, 0.0, -1.0);

  // [PHOTO-VERIFIED 2026-12-13] 1990 West-Addition Crawlspace Horizontal Amana Condensing LP Furnace #2, Sheet-Metal Plenum & UL 181 Insulated Flex Ducts!
  addMepBox({
    partId: "RM-KITCHEN::FURN-CRAWL-AMANA", parentId: "RM-KITCHEN", cat: "MEP_HVAC",
    name: "Furnace #2 (1990 Crawlspace) — Horizontal Amana 90%+ Condensing LP Gas Furnace (QO Ckt 7)",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234505670 & 234510073.jpg · Active Horizontal Amana Furnace in 1990 West-Addition Crawlspace!",
    dims: "50.0\" × 22.0\" × 18.0\" Dark-Grey Amana Horizontal Cabinet @ EL. -2'-10\"..-1'-4\" on Unistrut Trapeze & CMU Blocks",
    mat: "Painted Heavy-Gauge Steel + Red/Orange Amana Badge + White PVC Condensate/Flue",
    fasteners: "Suspended from 2×10 Joists via 3/8\" Galvanized Threaded-Rod & Unistrut Hangers; Powered by Garage QO Ckt 7"
  }, HW(232.0), HN(560.6), 4.20, 1.85, -2.85, -1.35, 0, "#475569", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", 1.5, -0.6, -1.0);

  addMepBox({
    partId: "RM-KITCHEN::CRAWL-PLENUM", parentId: "RM-KITCHEN", relId: "RM-KITCHEN::FURN-CRAWL-AMANA", cat: "MEP_HVAC",
    name: "1990 Crawlspace Horizontal Amana Furnace Sheet-Metal Supply Plenum (Beside 1\" Pink XPS)",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234410705 & 234505670.jpg · Galvanized Supply Plenum w/ Flex Collars",
    dims: "26.0\" × 22.0\" × 15.0\" 26-Ga Galvanized Plenum Hung Below 2×10 Joists Beside North Pink XPS",
    mat: "26-Ga Galvanized Sheet Steel + Pink Fiberglass Collar Wrap", fasteners: "3/8\" Threaded Rod + Unistrut Channel Trapeze"
  }, HW(235.8), HN(561.8), 2.20, 1.85, -2.65, -1.40, 0, "#94a3b8", 1.0, MAT.GALV_STAMP, 0.25, 11, "HOUSE", 1.5, -0.6, -1.0);

  addMepBranches3D({
    partId: "RM-KITCHEN::CRAWL-FLEX-DUCTS", parentId: "RM-KITCHEN", relId: "RM-KITCHEN::CRAWL-PLENUM", cat: "MEP_HVAC",
    name: "1990 Crawlspace UL 181 Scrim-Foil Insulated Flexible Supply & Return Ductwork",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234403159 & 234505670.jpg · UL Greenguard Gold Insulated Flex Ducts",
    dims: "6\"–8\" Dia Scrim-Foil Jacketed Fiberglass Insulated Flex Branches Below 2×10 Crawlspace Joists",
    mat: "UL 181 Aluminum Scrim-Foil Vapor Jacket + Pink Fiberglass Core + Inner Wire Helix",
    fasteners: "Hanging Nylon Straps & Zip Ties to Crawlspace 2×10 Joists"
  }, [
    [[HW(235.8), HN(561.8), -1.85], [HW(236.9), HN(558.8), -1.85], [HW(236.9), HN(558.8), -0.50]],
    [[HW(235.8), HN(561.8), -1.85], [HW(240.0), HN(561.8), -1.85], [HW(240.0), HN(557.2), -1.85], [HW(241.0), HN(557.2), -0.50]],
    [[HW(235.8), HN(561.8), -1.85], [HW(221.3), HN(561.8), -1.85], [HW(221.3), HN(554.0), -1.85], [HW(221.3), HN(554.0), -0.55]]
  ], IN(3.5), "#64748b", MAT.FLAT, "HOUSE", 1.8, -0.8, -0.9);

  // 6" Round Galvanized Joist-Bay Branch Ducts + 3.25"×10" In-Wall Stack Risers to 1st-Floor Supply Registers
  [
    // Joist-aware routing: branches cross under the W8×18 girder (B.O. -1'-0") at -1'-4", run perpendicular to joists only below them (-0'-7"), and rise into a clear joist bay
    ["BR-LIVING",  [[205.8,557.2,-1.0], [201.0,557.2,-1.30], [199.6,557.2,-1.30], [199.4,557.2,-0.60], [199.4,553.0,-0.60], [198.8,553.0,-0.30], [188.05,553.0,-0.30]], [[188.05,553.0,-0.30], [188.05,553.0,1.02]], "Living East Window Register"],
    ["BR-DINING",  [[205.8,550.0,-1.0], [207.6,550.0,-0.62], [207.6,546.45,-0.62], [208.2,546.45,-0.62], [208.2,546.45,0.58]],  null, "Dining South Window Register"],
    ["BR-OFFICE",  [[205.8,571.6,-1.0], [201.0,571.6,-1.30], [199.6,571.6,-1.30], [199.4,571.6,-0.32], [198.70,571.6,-0.32]], [[198.70,571.6,-0.32], [198.70,571.6,7.15]], "Office High-Wall 3.25\"×10\" Stud-Bay Riser Stack"],
    ["BR-BATH",    [[205.8,566.9,-1.0], [212.1,566.9,-0.32], [212.1,566.9,0.58]],  null, "Full Hall Bath Floor Register"],
    ["BR-BED2",    [[205.8,578.8,-1.0], [201.0,578.8,-1.30], [199.6,578.8,-1.30], [199.4,578.8,-0.30], [188.05,578.8,-0.30]], [[188.05,578.8,-0.30], [188.05,578.8,0.88]], "Bedroom 2 1960 Baseboard Diffuser"],
    ["BR-BED4",    [[205.8,582.5,-1.0], [213.45,582.5,-0.30]], [[213.45,582.5,-0.30], [213.45,582.5,0.88]], "Bedroom 4 1960 Baseboard Diffuser"],
    ["BR-PRIM",    [[205.8,587.8,-1.0], [201.0,587.8,-1.30], [199.6,587.8,-1.30], [199.4,587.8,-0.62], [195.5,587.8,-0.62], [195.5,602.9,-0.62], [188.6,602.9,-0.62], [188.6,602.9,0.58]], null, "Primary Dual-Closet Floor Register"],
    ["BR-WEST-UTIL",[[236.9,558.8,-0.50], [236.9,558.8,0.58]], [[241.0,557.2,-0.50], [241.0,557.2,0.58]], "Mudroom & Half-Bath Register Boots"]
  ].forEach(([bTag, ptsJoist, ptsBoot, destLbl]) => {
    const bMeta = {
      partId: `RM-LL-MECH::${bTag}`, parentId: "RM-LL-MECH", relId: "RM-LL-MECH::DUCT-MAIN-NS", cat: "MEP_HVAC",
      name: `6.0" Galvanized Round HVAC Supply Branch Takeoff -> ${destLbl}`,
      code: "[PHOTO-VERIFIED JOIST RUNS + DEDUCED] 30-Ga Snap-Lock 6\" Round Joist Pipe + 3.25\"×10\" Stud-Bay Stack Boot",
      dims: "6.0\" Dia Joist Takeoff + Concealed In-Wall/Subfloor Register Boot",
      mat: "G60 Galvanized Sheet Steel", fasteners: "3 × #8 Zip Screws per Joint"
    };
    addMepRun3D(bMeta, ptsJoist.map(([pw,pn,pz]) => [HW(pw), HN(pn), pz]), IN(2.8), "#cbd5e1", MAT.GALV_STAMP, "HOUSE", 0.5, 0.0, -0.8);
    if (ptsBoot) {
      addMepRun3D(bMeta, ptsBoot.map(([pw,pn,pz]) => [HW(pw), HN(pn), pz]), IN(1.45), "#cbd5e1", MAT.GALV_STAMP, "HOUSE", 0.5, 0.0, -0.8);
    }
  });

  // 2. Storage 2 ([11..15], HW 204.4..212.6, HN 570.5..581.3): Electric Water Heater #1 + 1960 Galv-to-PVC Bath Stack!
  addMepBox({
    partId: "RM-LL-MECH::WH-50GAL", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Water Heater #1 — 240V Dual-Element Electric Domestic Water Heater (Storage 2 SW Corner!)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002942780 & 002955887.jpg ([11, 15]) · Serves Core Bath, Kitchen & Laundry!",
    dims: "20.0\" Dia × 48.0\" Tall White Jacketed Electric Tank w/ Side Copper T&P Tube (EL. -8'-0\"..-4'-0\")",
    mat: "Glass-Lined Steel Tank + 3/4\" Sweat Copper Risers + Blue-Wheel Gate Valve + Red PEX Crawlspace Loop",
    fasteners: "Top-Fed 10/2 WG Whip from Basement FPE Panel"
  }, HW(210.8), HN(572.4), 1.70, 1.70, -8.0, -4.0, 0, "#e2e8f0", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", 2.4, 0.0, -1.2);

  // 3. NW Underground Well Vault True 3.5×4.0 CMU Annex ([PHOTO + OWNER-VERIFIED 2026-12-14] — 4'-8"×5'-4"×5'-5" H, +7" Curb!):
  addMepBox({
    partId: "RM-LL-MECH::INDOOR-WELLHEAD-4IN", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Indoor 4.0\" Steel Deep-Well Casing & Sanitary Well Seal (140' Wellogic Submersible Well — Vault NE Corner)",
    code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003236821.jpg ([43]) · Vault NE Corner!",
    dims: "4.5\" O.D. Vertical Steel Well Casing Rising 18\" Above Vault Sand Floor (EL. -7'-5\"..-5'-11\") + Sanitary Seal",
    mat: "Schedule 40 Driven/Drilled Steel Casing + Split-Plate Rubber Compression Seal",
    fasteners: "1\" Galvanized Discharge South Along East Vault Wall + 3-Wire Submersible Pump Cable to Franklin Control Box"
  }, HW(208.55), HN(595.15), 0.55, 0.55, -7.60, -5.90, 0, "#78716c", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "HOUSE", 2.6, 1.5, -1.2);

  addPanelOrMeter3D({
    partId: "RM-LL-MECH::FRANKLIN-CTRL-BOX", parentId: "RM-LL-MECH", cat: "MEP_PANEL",
    name: "Franklin Electric 240V Submersible Well Pump Starting Capacitor / Control Box (Vault Upper East CMU Wall)",
    code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003236821 & 003242084.jpg ([43, 44]) · Mounted Inside Vault Upper East CMU Wall",
    dims: "6.5\" × 9.5\" × 4.0\" Grey NEMA 1/3R Enclosure @ EL. -3'-10\"..-3'-0\"",
    mat: "Painted Galvanized Steel + Start Capacitor & Relay", fasteners: "Fed from FPE Panel Ckts 11/13 ('Water Well')"
  }, HW(208.15), HN(593.50), -3.85, -3.00, 0.58, IN(4.0), 180, "#94a3b8", false, "HOUSE", 2.0, 2.0, -0.8);

  addMepBox({
    partId: "RM-LL-MECH::RETIRED-JET-PUMP", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Retired Vintage 1960 Belt-Driven Reciprocating Piston Shallow-Well Pump (Vault NW Corner)",
    code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003226477 & 003236821.jpg ([41, 43]) · Disconnected in Vault NW Corner!",
    dims: "16.0\" × 22.0\" × 20.0\" Vintage Cast-Iron Piston Pump in NW Corner of Vault",
    mat: "Teal-Painted Heavy Cast Iron + Steel Flywheel", fasteners: "Legacy 1960 Shallow-Well Era Artifact (Superseded by 140' Submersible Well)"
  }, HW(211.75), HN(594.85), 1.35, 1.75, -7.42, -5.75, 0, "#2dd4bf", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", 2.2, 1.5, -1.2);

  addMepBox({
    partId: "RM-LL-MECH::WELL-TANK-MANIFOLD", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Amtrol Well-X-Trol Captive-Air Diaphragm Pressure Tank & Square D 40/60 Pressure Switch (Vault Center-East)",
    code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003236821 & 003242084.jpg ([43, 44])",
    dims: "22.0\" Dia × 47.0\" Tall Blue Amtrol Well-X-Trol Tank + Base Square D FSG2 Switch & Tank Tee",
    mat: "Blue Baked-Enamel Heavy Steel Shell + Butyl Diaphragm + Polypropylene Liner", fasteners: "1\" Galvanized/Brass Tank Tee"
  }, HW(209.30), HN(592.60), 1.83, 1.83, -7.42, -3.50, 0, "#2563eb", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", 2.0, 1.2, -1.2);

  addMepRun3D({
    partId: "RM-LL-MECH::DCVA-BLOWOUT-HEADER", parentId: "RM-LL-MECH", relId: "RM-LL-MECH::WELL-TANK-MANIFOLD", cat: "MEP_PLUMB",
    name: "Bronze DCVA Backflow Preventer, 1\" Green Shutoff, 1/2\" Air Blowout & Twin Valved Course-3 Barn Trunks (BLD-06 North & BLD-02 West)",
    code: "[PHOTO + OWNER-VERIFIED 2026-12-14] PXL_20261205_003223714..003231011.jpg · West Vault Course-3 Penetrations!",
    dims: "1\" Galv Well Discharge -> Tank Tee -> 1\" Green Shutoff -> Cast-Bronze DCVA -> 1/2\" Blowout Tee -> Twin Red Ball-Valve Branches Exiting Vault West CMU Course 3 (@ 19\" Above Sand Floor)",
    mat: "Oxidized Cast Bronze DCVA (4 Test Cocks) + Brass Ball Valves + Galvanized Nipples",
    fasteners: "Exits Vault West CMU Wall Course 3 (~20\" N of South Wall, EL. -5'-10\") -> BLD-06 North & BLD-02 West Trunks"
  }, [
    [HW(208.55), HN(595.15), -6.10], [HW(208.30), HN(592.60), -7.05], [HW(209.30), HN(592.60), -7.05],
    [HW(210.80), HN(592.30), -6.50], [HW(212.80), HN(592.30), -5.85]
  ], IN(0.85), "#14b8a6", MAT.BRUSHED_STEEL, "HOUSE", 2.4, 1.2, -1.1);

  // Phased Domestic Water Distribution: Original 1960 Soldered Type-L Copper Header -> 1990/2018 PEX/Copper Additions (100% Joist-Bay & In-Wall Routed!)
  // Phased Domestic Water Distribution: Original 1960 Soldered Type-L Copper Header + 1990 Crawlspace Copper/PEX Manifold ([PHOTO-VERIFIED 2026-12-13/14]!)
  addMepBranches3D({
    partId: "RM-LL-MECH::COPPER-1960-COLD-MAIN", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "1960 Core 3/4\" & 1/2\" Soldered Type-L Copper Main (Vault Tee -> SW Door Jamb Riser -> Storage 2 WH #1 -> Full Bath & East Sillcock)",
    code: "[PHOTO + OWNER-VERIFIED 2026-12-14] Vault Floor Gate Valve -> SW Doorway Jamb Riser -> Basement Joist Header ([11, 15, 41])!",
    dims: "3/4\" Copper Tank Drop -> Floor Gate Valve -> Vertical SW Jamb Riser -> Joist-Bay Trunk + In-Wall Risers",
    mat: "ASTM B88 Hard-Drawn Copper + Multi-Turn Wheel Gate Valve + Soldered Elbows", fasteners: "Copper Bell/Talon Straps on CMU & 2×10 Joists"
  }, [
    [[HW(209.30), HN(592.60), -7.05], [HW(211.75), HN(592.60), -7.05], [HW(211.75), HN(590.30), -7.05], [HW(211.75), HN(590.30), -3.30], [HW(210.80), HN(585.80), -3.30], [HW(210.80), HN(585.80), -0.28], [HW(210.80), HN(572.40), -0.28], [HW(210.80), HN(572.40), -4.0]],
    [[HW(210.8), HN(572.4), -0.28], [HW(210.8), HN(564.4), -0.28], [HW(207.6), HN(564.4), -0.28], [HW(207.6), HN(564.4), 2.0]],
    [[HW(210.8), HN(569.2), -0.28], [HW(213.5), HN(569.2), -0.28], [HW(213.5), HN(569.2), 2.4]],
    [[HW(207.6), HN(564.4), -0.28], [HW(207.6), HN(557.0), -0.28], [HW(188.0), HN(557.0), -0.28], [HW(188.0), HN(547.2), -0.28], [HW(188.0), HN(547.2), 1.65]]
  ], IN(0.45), "#b45309", MAT.BRUSHED_STEEL, "HOUSE", 1.5, 0.0, -0.6);

  // [PHOTO-VERIFIED 2026-12-13] 1990 West-Addition Crawlspace Rigid Copper Supply w/ Legend Valve -> Blue PEX Multi-Tee Manifold Over Amana Furnace!
  addMepRun3D({
    partId: "RM-KITCHEN::CRAWL-COPPER-NORTH", parentId: "RM-KITCHEN", relId: "RM-KITCHEN::CRAWL-PEX-MANIFOLD", cat: "MEP_PLUMB",
    name: "1990 Crawlspace Rigid 1/2\"–3/4\" Copper Supply & Red-Handle Legend Ball Valve (Along North Rim Joist)",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234359565.jpg · Rigid Copper w/ Legend Quarter-Turn Ball Valve & Brass Coupling Above 1\" Pink XPS!",
    dims: "3/4\" Type-L Rigid Copper Tube Parallel to North Rim Joist @ EL. -0'-6\" -> Transitions to Crawlspace PEX Manifold",
    mat: "Type-L Rigid Copper + Brass Compression Coupling + Red-Handle Legend Ball Valve", fasteners: "Clamped Under 2×10 Floor Joists Above 1\" Pink XPS"
  }, [
    [HW(224.0), HN(563.1), -0.48], [HW(232.0), HN(563.1), -0.48], [HW(238.5), HN(563.1), -0.48]
  ], IN(0.45), "#b45309", MAT.BRUSHED_STEEL, "HOUSE", 1.5, -0.6, -0.6);

  addMepBox({
    partId: "RM-KITCHEN::CRAWL-PEX-MANIFOLD", parentId: "RM-KITCHEN", cat: "MEP_PLUMB",
    name: "1990 Crawlspace Blue PEX Multi-Tee Branch Manifold & Quarter-Turn Shutoff Valves (Over Amana Furnace #2)",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234510073.jpg · Copper-to-Blue-PEX Manifold Along 2×10 Joists Above Horizontal Furnace!",
    dims: "26.0\" Brass/PEX Multi-Tee Header w/ Crimp Rings & Blue Quarter-Turn Shutoff Valves @ EL. -0'-7\"",
    mat: "Cross-Linked Polyethylene (Blue PEX-B) + Brass Crimp Tees + Quarter-Turn Ball Valves", fasteners: "PEX J-Clamps Along 2×10 Floor Joists Directly Above Amana Furnace #2"
  }, HW(232.0), HN(560.2), 2.20, 0.35, -0.68, -0.44, 0, "#2563eb", 1.0, MAT.FLAT, 0.25, 11, "HOUSE", 1.5, -0.6, -0.6);

  addMepBranches3D({
    partId: "RM-LL-MECH::PEX-1990-COLD-ADDITIONS", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "1990 / Addition 3/4\" & 1/2\" Cold Water Branches (Primary Bath/WH #2, Kitchen, Ice-Maker, Laundry, Half Bath & Courtyard Sillcock)",
    code: "[PHOTO-VERIFIED PENETRATIONS + DEDUCED] Orthogonal Crawlspace Joist-Bay Trunk + Plumb Stud-Wall Risers",
    dims: "3/4\" Crawlspace Header + 1/2\" In-Wall Risers w/ Quarter-Turn Stops",
    mat: "Copper / Blue PEX + Brass Fittings", fasteners: "Suspension J-Clamps @ 32\" O.C. along Floor Joists"
  }, [
    [[HW(210.8), HN(585.8), -0.28], [HW(195.1), HN(585.8), -0.28], [HW(195.1), HN(608.3), -0.28], [HW(195.1), HN(608.3), 5.45]],
    [[HW(195.1), HN(601.4), -0.28], [HW(193.5), HN(601.4), -0.28], [HW(193.5), HN(601.4), 2.0]],
    [[HW(195.1), HN(605.8), -0.28], [HW(202.5), HN(605.8), -0.28], [HW(202.5), HN(605.8), 3.5]],
    [[HW(210.8), HN(572.4), -0.28], [HW(212.8), HN(572.4), -0.28], [HW(212.8), HN(545.0), -0.28], [HW(238.8), HN(545.0), -0.28], [HW(238.8), HN(545.0), 2.1]],
    [[HW(220.4), HN(545.0), -0.28], [HW(220.4), HN(545.0), 2.1]],
    [[HW(233.5), HN(545.0), -0.28], [HW(233.5), HN(545.0), 3.6]],
    [[HW(212.8), HN(549.6), -0.28], [HW(212.8), HN(549.6), 2.65]],
    [[HW(212.8), HN(549.6), -0.28], [HW(213.2), HN(549.6), -0.28], [HW(213.2), HN(564.2), -0.28], [HW(213.2), HN(564.2), 1.65]],
    [[HW(236.2), HN(545.0), -0.28], [HW(236.2), HN(560.2), -0.28], [HW(236.2), HN(560.2), 2.0]]
  ], IN(0.45), "#2563eb", MAT.FLAT, "HOUSE", 1.5, 0.0, -0.6);

  addMepBranches3D({
    partId: "RM-LL-MECH::HOT-COPPER-PEX-HYBRID", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Dual-Zone Domestic Hot Water: WH #1 (Storage 2 Copper + Red PEX Loop -> Core/West) & WH #2 (Primary Closet -> En-Suite/Vanity)",
    code: "[PHOTO-VERIFIED 2026-12-05] Red PEX Through-CMU Loop in Storage 2 ([11, 15]) + Bradford White Copper Risers in Primary ([136])!",
    dims: "3/4\" Sweat Copper & Red PEX Hot Branches Routed Orthogonally in Joist Bays & Stud Walls",
    mat: "Type-L Copper + Red PEX", fasteners: "Insulated Joist Clamps"
  }, [
    [[HW(210.8), HN(572.4), -4.0], [HW(210.8), HN(572.4), -0.34], [HW(213.1), HN(572.4), -0.34], [HW(213.1), HN(545.0), -0.34], [HW(239.1), HN(545.0), -0.34], [HW(239.1), HN(545.0), 2.1]],
    [[HW(220.1), HN(545.0), -0.34], [HW(220.1), HN(545.0), 2.1]],
    [[HW(233.2), HN(545.0), -0.34], [HW(233.2), HN(545.0), 3.6]],
    [[HW(236.2), HN(545.0), -0.34], [HW(236.2), HN(560.0), -0.34], [HW(236.2), HN(560.0), 2.0]],
    [[HW(210.8), HN(572.4), -0.34], [HW(210.8), HN(564.4), -0.34], [HW(207.0), HN(564.4), -0.34], [HW(207.0), HN(564.4), 2.0]],
    [[HW(210.8), HN(568.9), -0.34], [HW(213.5), HN(568.9), -0.34], [HW(213.5), HN(568.9), 2.4]],
    [[HW(195.1), HN(608.3), 5.45], [HW(195.1), HN(608.3), 9.02], [HW(193.5), HN(608.3), 9.02], [HW(193.5), HN(608.3), -0.34], [HW(193.5), HN(601.1), -0.34], [HW(193.5), HN(601.1), 2.0]],
    [[HW(193.5), HN(606.5), -0.34], [HW(202.5), HN(606.5), -0.34], [HW(202.5), HN(606.5), 3.5]]
  ], IN(0.45), "#dc2626", MAT.FLAT, "HOUSE", 1.8, 0.0, -0.7);

  // [PHOTO-VERIFIED 2026-12-05] Storage 2 Overhead 1960 Threaded Galvanized Bath Drain -> 3"/4" White Sch 40 PVC Stack w/ Cleanout Wye Exiting West CMU Wall ([11, 14, 15])!
  addMepBranches3D({
    partId: "RM-LL-MECH::DWV-1960-CAST-STACK", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Storage 2 Overhead 1960 Threaded Galvanized Bath Drain -> 3\"/4\" White PVC In-Wall Vertical Stack & West CMU Septic Exit",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002942780 ([11]) · Vertical Wet-Wall Stack + Attic Vent Offset + 45° PVC Wye Exiting Under Hopper Window!",
    dims: "1-1/2\" Threaded Galvanized Tub/Lav Arm + 3.0\" Wet-Wall Soil Stack -> 4.0\" White PVC West Foundation Exit (-4'-7\") -> Septic Tank",
    mat: "1960 Galvanized Malleable Iron + Black/Cast Roof Stack + Repaired White Sch 40 PVC Lower Stack", fasteners: "Joist Hangers + Cleanout Plug"
  }, [
    [[HW(205.80), HN(567.80), 11.80], [HW(206.20), HN(571.60), 9.25], [HW(206.20), HN(571.60), -0.65], [HW(211.00), HN(571.60), -0.75], [HW(211.00), HN(573.50), -0.80], [HW(211.00), HN(573.50), -4.50], [HW(213.20), HN(573.50), -4.60], [HW(222.00), HN(573.50), -4.75], [HW(222.00), HN(565.50), -4.85]],
    [[HW(210.40), HN(565.90), 0.38], [HW(210.40), HN(565.90), -0.55], [HW(206.20), HN(565.90), -0.60], [HW(206.20), HN(571.60), -0.65]]
  ], IN(1.42), "#f1f5f9", MAT.BRUSHED_STEEL, "HOUSE", 1.0, 0.4, -0.5);

  addMepBranches3D({
    partId: "RM-LL-MECH::DWV-1990-PVC-BRANCHES", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Addition 3.0\" & 2.0\" White Schedule 40 PVC Drain/Vent Branches (Primary Bath, Kitchen, Laundry & Half Bath — 100% In-Wall & Attic Routed)",
    code: "[PHOTO-VERIFIED WHITE ROOF STACKS + IPC Ch. 9] Plumb 2×4 Wet-Wall Vent Risers + Attic Rafter Offsets + Crawlspace Drains",
    dims: "3.0\" Primary/Half-Bath Drains + 2.0\" Kitchen/Laundry Drains & In-Wall White PVC Roof Vent Risers",
    mat: "ASTM D2665 White Schedule 40 PVC", fasteners: "Galvanized J-Hooks @ 4'-0\" O.C. along Crawlspace Joists"
  }, [
    // Stack #2: Primary Bath South 2×4 Wet-Wall Riser (N=602.8) + Attic Offset -> ROOF-DWV-PBATH
    [[HW(198.50), HN(599.20), 11.80], [HW(198.50), HN(602.80), 9.25], [HW(198.50), HN(602.80), -1.80], [HW(214.50), HN(602.80), -2.10], [HW(214.50), HN(573.50), -4.60]],
    [[HW(200.60), HN(605.80), 0.38], [HW(200.60), HN(605.80), -1.20], [HW(198.50), HN(602.80), -1.50]],
    // Stack #3: Kitchen South 2×4 Wall Riser (N=545.0, W=224.3 West of Sink Window) + Attic Rafter Offset -> ROOF-DWV-1990-SOUTH
    [[HW(223.00), HN(549.20), 11.80], [HW(223.00), HN(549.20), 11.25], [HW(224.30), HN(545.35), 8.98], [HW(224.30), HN(545.00), 8.76], [HW(224.30), HN(545.00), -2.00], [HW(224.30), HN(565.50), -2.40], [HW(222.00), HN(565.50), -4.85]],
    [[HW(220.40), HN(545.00), 1.55], [HW(224.30), HN(545.00), 1.50]],
    // Stack #4: Pantry / Half-Bath 2×4 Divider Wall Riser -> Crawlspace 3"/2" PVC Wye & Cleanout on Sand Floor Exiting Low Through North CMU Wall ([PHOTO-VERIFIED 2026-12-13]!)
    [[HW(228.50), HN(558.80), 11.90], [HW(228.50), HN(558.80), 11.35], [HW(236.20), HN(558.80), 9.25], [HW(236.20), HN(558.80), -3.35], [HW(236.20), HN(564.40), -3.35]],
    [[HW(238.60), HN(561.20), 0.38], [HW(238.60), HN(561.20), -1.40], [HW(236.20), HN(558.80), -1.80]],
    [[HW(233.50), HN(545.00), 3.40], [HW(233.50), HN(545.00), -2.20], [HW(236.20), HN(545.00), -2.20], [HW(236.20), HN(558.80), -2.40]],
    [[HW(238.80), HN(545.00), 1.55], [HW(238.80), HN(545.00), -2.20], [HW(236.20), HN(545.00), -2.20]]
  ], IN(1.38), "#f8fafc", MAT.FLAT, "HOUSE", 1.4, 0.5, -0.5);

  // [PHOTO-VERIFIED 2026-12-05] South CMU Wall 6.0" Galvanized Chimney Breech Pipe ([23, 25] — Uncoupled Inches Behind Retired Wood Furnace!)
  addMepRun3D({
    partId: "RM-LL-MECH::FURN1-CHIMNEY-BREACH", parentId: "RM-LL-MECH", relId: "RM-LL-MECH::FURN-1", cat: "MEP_HVAC",
    name: "Storage 1 South CMU Wall 6.0\" Galvanized Chimney Breech Pipe (Uncoupled Behind Retired Wood Furnace!)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003102898 & 003116984.jpg ([23, 25]) · Runs East Along South CMU Wall to 3-Flue Chimney!",
    dims: "6.0\" 26-Ga Galvanized Smoke Pipe Rising Along South CMU Wall into Masonry Chimney Thimble",
    mat: "26-Ga Galvanized Steel + Masonry Thimble", fasteners: "Uncoupled at Lower Elbow When Wood Furnace Was Retired"
  }, [
    [HW(209.2), HN(549.5), -3.8], [HW(206.0), HN(545.6), -1.6], [HW(194.2), HN(545.0), -1.05]
  ], IN(2.8), "#cbd5e1", MAT.GALV_STAMP, "HOUSE", 1.2, -1.5, -0.8);

  // 1960 Original Galvanized Steel 4"×4" Basement Joist Splice Junction Boxes!
  [[199.6, 553.65, "SOUTH-1960"], [203.0, 572.32, "NORTH-1960"]].forEach(([jw, jn, jTag]) => {
    addMepBox({
      partId: `RM-LL-MECH::JBOX-${jTag}`, parentId: "RM-LL-MECH", cat: "MEP_DEVICE",
      name: `1960 Basement Joist 4"×4" Galvanized Steel Splice Junction Box (${jTag})`,
      code: "[PHOTO-VERIFIED JOIST WIRING] Classic 1960 Drawn Steel J-Box Splicing Panel Home-Runs",
      dims: "4.0\" × 4.0\" × 1.5\" Drawn Galvanized Box + Raised Blank Steel Cover @ EL. -0'-4\"",
      mat: "G90 Stamped Steel + Wire-Nut Splices", fasteners: "Nailed to Side of 2×10 Floor Joist"
    }, HW(jw), HN(jn), IN(4.2), IN(4.2), -0.45, -0.28, 0, "#94a3b8", 1.0, MAT.GALV_STAMP, 0.4, 12, "HOUSE", 0.5, 0.0, -0.5);
  });

  // Schedule 40 Black-Iron 2 PSI Interior LP Gas Manifold Stepping Down to 11" W.C. at Appliance Regulators (Feeding Basement Furnace #1, Crawlspace Amana Furnace #2 & WH #2!)
  addMepBranches3D({
    partId: "RM-LL-MECH::GAS-BLACK-IRON", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "House 2 PSI Interior Black-Iron LP Manifold -> 11\" W.C. Regulators (Basement Furnace #1, Crawlspace Amana #2 & WH #2)",
    code: "[OWNER + INVOICE + PHOTO VERIFIED 2026-12-13] IFGC Ch. 4 · Elevated 2 PSI Interior LP Gas Stepping Down to 11\" W.C.",
    dims: "3/4\" & 1/2\" Black Malleable Iron Header (2 PSI) + Local Line Regulators -> 11\" W.C. Drops w/ Sediment Traps",
    mat: "ASTM A53 Schedule 40 Black Steel Pipe + Die-Cast 2 PSI-to-11\" W.C. Regulators", fasteners: "Split-Ring Iron Pipe Hangers"
  }, [
    [[HW(212.8), HN(554.0), -0.50], [HW(206.8), HN(554.0), -0.50], [HW(206.8), HN(555.5), -0.50], [HW(206.8), HN(555.5), -5.20]],
    [[HW(206.8), HN(555.5), -0.50], [HW(206.8), HN(589.6), -0.50]],
    [[HW(212.8), HN(554.0), -0.50], [HW(232.0), HN(554.0), -0.50], [HW(232.0), HN(560.6), -0.50], [HW(232.0), HN(560.6), -1.40]]
  ], IN(0.52), "#1e293b", MAT.BRUSHED_STEEL, "HOUSE", 2.8, 0.0, -1.0);

  // [PHOTO-VERIFIED DIRECTORY + CRAWLSPACE CONDUIT] 1990 West Addition Home-Run Bundle from Garage Square D QOC24U Panel (PNL-STR01-GAR)!
  addMepBranches3D({
    partId: "RM-GARAGE::FEEDER-WEST-ADDITION", parentId: "RM-GARAGE", relId: "RM-GARAGE::PNL-GAR", cat: "MEP_WIRE",
    name: "1990 West Addition Home-Run Bundle from Square D QO Panel (Dryer Ckt 17/19, Washer Ckt 20, Kitchen Ckts 6–14 & Crawlspace Amana Furnace #2 Ckt 7!)",
    code: "[PHOTO-VERIFIED 2026-12-05 & 2026-12-13] Transcribed Directly from Square D QOC24U Directory + Crawlspace Feeders",
    dims: "10/3 Dryer + Five 12/2 Kitchen/Utility + 14/2 Crawlspace Amana Furnace #2 Home-Runs Across Crawlspace Joists",
    mat: "1990 Copper NM-B Bundle", fasteners: "Stapled along Crawlspace Joists & Stud Cavities"
  }, [
    [[HW(241.80), HN(559.15), 4.22], [HW(241.80), HN(559.15), -0.45], [HW(235.60), HN(559.15), -0.45], [HW(235.60), HN(545.00), -0.45], [HW(235.60), HN(545.00), 2.70]],
    [[HW(235.60), HN(545.00), -0.45], [HW(239.20), HN(545.00), -0.45], [HW(239.20), HN(545.00), 4.15]],
    [[HW(235.60), HN(545.00), -0.45], [HW(232.80), HN(545.00), -0.45], [HW(232.80), HN(545.00), 3.85]],
    [[HW(235.60), HN(559.15), -0.45], [HW(232.00), HN(559.15), -0.45], [HW(232.00), HN(560.60), -1.35]]
  ], IN(0.42), "#fb923c", MAT.FLAT, "HOUSE", 2.5, -0.4, -0.4);

  addMepRun3D({
    partId: "RM-KITCHEN::CRAWL-PVC-CONDUIT", parentId: "RM-KITCHEN", relId: "RM-GARAGE::PNL-GAR", cat: "MEP_WIRE",
    name: "1990 Crawlspace Vertical Grey PVC Electrical Conduit Riser Turning 90° Through Garage CMU Wall",
    code: "[PHOTO-VERIFIED 2026-12-13] PXL_20261213_234355866 & 234410705.jpg · Sch 40 Grey PVC Conduit Near Garage Cutout Corner",
    dims: "1.0\" Schedule 40 Grey PVC Conduit Rising From Crawlspace Sand Floor -> 90° Elbow Through Garage East CMU Wall",
    mat: "Schedule 40 UV-Stabilized Grey Rigid PVC Conduit", fasteners: "CMU Sleeve & Corner Mounting Strap"
  }, [
    [HW(240.90), HN(562.40), -3.55], [HW(240.90), HN(562.40), -1.85], [HW(242.10), HN(562.40), -1.85]
  ], IN(0.65), "#64748b", MAT.FLAT, "HOUSE", 1.5, -0.4, -0.5);

  addMepBranches3D({
    partId: "RM-LL-MECH::ORANGE-10-2-WH1-WELL", parentId: "RM-LL-MECH", relId: "RM-LL-MECH::PNL-MAIN", cat: "MEP_WIRE",
    name: "240V 30A Circuits from FPE Stab-Lok Panel (Storage 2 Electric Water Heater #1 & NW Well Vault Franklin Control Box)",
    code: "[PHOTO-VERIFIED 2026-12-05 & 2026-12-14] FPE Directory Ckts 11/13 ('Sub | Water Well') + Storage 2 WH Whip",
    dims: "10/2 WG Copper NM to Storage 2 WH #1 + 10/2/12/2 Through Vault Doorway to East-Wall Franklin Control Box",
    mat: "Copper NM Branch Cables", fasteners: "Stapled along 2×10 Joists"
  }, [
    [[HW(212.45), HN(562.50), -1.60], [HW(212.45), HN(562.50), -0.26], [HW(210.80), HN(562.50), -0.26], [HW(210.80), HN(572.40), -0.26], [HW(210.80), HN(572.40), -4.00]],
    [[HW(210.80), HN(572.40), -0.26], [HW(210.80), HN(589.80), -0.26], [HW(210.50), HN(589.80), -3.30], [HW(210.50), HN(593.50), -3.30], [HW(208.15), HN(593.50), -3.30]]
  ], IN(0.32), "#facc15", MAT.FLAT, "HOUSE", 2.2, 0.5, -0.5);

  // --- 1F-2. FINISHED BASEMENT [PHOTO-VERIFIED 2026-12-05 ([0..9, 26..39] — ZERO Family Room Wood Stove!)] ---
  // Family Room: 2 Recessed Square Ceiling Light Boxes ([31, 36, 38]) + 2 Ceiling Supply Registers ([34, 35]); SE Office: Grid Light + High-Wall Grilles ([5, 6]); Hall: Globe Light ([10]) + Closet Bulb ([2])!
  [[194.2, 572.5, "FAM-SOUTH"], [194.2, 583.5, "FAM-NORTH"]].forEach(([bw, bn, bTag]) => {
    addFixture3D({
      partId: `RM-LL-FAM::B1-RECESSED-${bTag}`, parentId: "RM-LL-FAM", cat: "MEP_LIGHT",
      name: `Basement Family Room (${bTag}) Recessed Square Ceiling Box Luminaire`,
      code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003152..003216.jpg ([31, 36, 38]) · Zero Wood Stove in Family Room!",
      dims: "11.0\" × 11.0\" Recessed Joist-Bay Ceiling Light @ EL. -0'-4\"", mat: "Painted Trim + Frosted Diffuser", fasteners: "Between 2×10 Joists"
    }, HW(bw), HN(bn), -0.38, "can6", 0, "HOUSE", -1.0, 0.0, -0.6);

    addHvacGrille3D({
      partId: `RM-LL-FAM::B1-CEIL-REG-${bTag}`, parentId: "RM-LL-FAM", cat: "MEP_HVAC",
      name: `Basement Family Room (${bTag}) White Ceiling HVAC Supply Diffuser`,
      code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003203 & 003206.jpg ([34, 35])",
      dims: "10.0\" × 4.0\" White Ceiling Register @ EL. -0'-4\"", mat: "Stamped White Steel", fasteners: "Connected to Main Supply Trunk"
    }, HW(bw + 4.2), HN(bn), -0.38, IN(10.0), IN(4.0), 0, true, "#f8fafc", "HOUSE", -0.5, 0.0, -0.6);
  });

  addFixture3D({
    partId: "RM-LL-FAM::B1-WRAP-LL-OFFICE", parentId: "RM-LL-FAM", cat: "MEP_LIGHT",
    name: "Basement SE Office 2'×2' Suspended Acoustic-Grid Ceiling Luminaire",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002909..002935.jpg ([5..9])",
    dims: "24.0\" × 24.0\" Acoustic Grid Ceiling Zone @ EL. -0'-8\"", mat: "White Tee-Grid + LED Fixture", fasteners: "Suspended Below 2×10 Joists"
  }, HW(193.8), HN(551.5), -0.55, "wrap4", 90, "HOUSE", -1.0, 0.0, -0.6);

  addHvacGrille3D({
    partId: "RM-LL-FAM::B1-OFF-HIGH-GRILLE", parentId: "RM-LL-FAM", cat: "MEP_HVAC",
    name: "Basement SE Office High-Wall White Louvered HVAC Supply/Return Grille",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002914 & 002918.jpg ([5, 6])",
    dims: "14.0\" × 6.0\" White Grille @ EL. -1'-6\"", mat: "Painted Stamped Steel", fasteners: "Trunk Wall Boot"
  }, HW(199.2), HN(552.5), -1.5, 1.17, 0.50, 0, false, "#f8fafc", "HOUSE", -0.5, 0.0, -0.6);

  addFixture3D({
    partId: "RM-LL-FAM::B1-HALL-GLOBE", parentId: "RM-LL-FAM", cat: "MEP_LIGHT",
    name: "Basement Central Hallway Ceiling Opal Glass Globe & Hall Coat-Closet Keyless Bulb",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002857 ([2]) & 002940 ([10]) · FPE Ckt 4 'lights basement'",
    dims: "8.0\" Dia Opal Glass Globe @ EL. -0'-5\"", mat: "White Collar + Frosted Globe", fasteners: "Switched at Stairs"
  }, HW(201.8), HN(561.5), -0.42, "globe", 0, "HOUSE", 0.0, 0.0, -0.6);

  addFixture3D({
    partId: "RM-LL-MECH::B1-LIGHT-MECH", parentId: "RM-LL-MECH", cat: "MEP_LIGHT",
    name: "Storage 1 & Storage 2 Pull-Chain Porcelain Keyless Joist Lamps",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002946 ([12]) & 003005 ([16]) · FPE Ckt 4 'lights basement'",
    dims: "4.5\" Porcelain Pull-Chain Base + Bare LED Bulb @ EL. -0'-4\"", mat: "Glazed Porcelain", fasteners: "4\" Octagon Box on 2×10 Joist"
  }, HW(208.5), HN(564.5), -0.32, "keyless", 0, "HOUSE", 1.5, 0.0, -0.6);

  addFixture3D({
    partId: "RM-LL-MECH::B1-LIGHT-STOR2", parentId: "RM-LL-MECH", cat: "MEP_LIGHT",
    name: "Storage 2 Pull-Chain Keyless Joist Lamp (Above Chest Freezer & Electric WH #1)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002946778.jpg ([12])",
    dims: "4.5\" White Keyless Lampholder w/ Pull Cord @ EL. -0'-4\"", mat: "Porcelain/Thermoplastic", fasteners: "Mounted to 2×10 Joist"
  }, HW(208.2), HN(575.8), -0.32, "keyless", 0, "HOUSE", 1.5, 0.5, -0.6);

  [
    ["SW-STAIR-BOT",  "Basement Bottom-of-Stairs 3-Way Light Switch",                    204.21, 549.6, -3.5, 0,   "switch1", "#fefce8"],
    ["OUT-HALL-CAB",  "Basement Hall Built-In Wood Cabinet Black Duplex Outlet ([27])",  197.80, 565.41,-4.4, -90, "outlet",  "#1e293b"],
    ["OUT-FAM-EAST1", "Basement Family Room East Woodgrain Wainscot Duplex Outlet #1",   188.65, 571.5, -6.2, 180, "outlet",  "#fefce8"],
    ["OUT-FAM-EAST2", "Basement Family Room East Woodgrain Wainscot Duplex Outlet #2",   188.65, 583.0, -6.2, 180, "outlet",  "#fefce8"],
    ["OUT-LL-OFF",    "Basement SE Office Paneling Wall White Duplex Outlet ([6])",      194.50, 556.41,-6.2, -90, "outlet",  "#f8fafc"]
  ].forEach(([tag, nm, ow, on, oz, ndeg, kd, pHex]) => {
    addWallDevice3D({
      partId: `RM-LL-FAM::${tag}`, parentId: "RM-LL-FAM", cat: "MEP_DEVICE",
      name: nm, code: "[PHOTO-VERIFIED 2026-12-05] Finished Basement Furred-Wall Device",
      dims: "2.75\" × 4.50\" Plate", mat: "Thermoplastic + Steel Box", fasteners: "14/2 Copper Branch"
    }, HW(ow), HN(on), oz, ndeg, kd, pHex, "HOUSE", -1.5, 0.0, -0.8);
  });

  addWallDevice3D({
    partId: "RM-LL-MECH::OUT-GFCI-FREEZER", parentId: "RM-LL-MECH", cat: "MEP_DEVICE",
    name: "Storage 2 Wall Receptacle Powering Conveyed White Chest Freezer (APP-05)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_002942..002950.jpg ([11, 13])",
    dims: "Surface/Flush Steel Box @ EL. -4'-4\" Behind Chest Freezer", mat: "Galvanized Box + Receptacle", fasteners: "12/2 / 14/2 Branch"
  }, HW(207.4), HN(581.11), -4.4, -90, "outlet", "#cbd5e1", "HOUSE", 1.2, 0.5, -0.8);

  // Submersible Basement Sump Pit, 1/3 HP Cast-Iron Pump & 1-1/2" Sch 40 PVC Check-Valve Discharge!
  addMepBox({
    partId: "RM-LL-MECH::SUMP-PIT-PUMP", parentId: "RM-LL-MECH", cat: "MEP_PLUMB",
    name: "Basement Mechanical Room 18\" Perforated Sump Basin & 1/3 HP Submersible Cast-Iron Sump Pump",
    code: "[DEDUCED · MI FULL BASEMENT DRAINAGE] Perimeter Weeping-Tile Crock + Float-Switched Submersible Pump",
    dims: "18.0\" Dia × 22.0\" Deep Poly Basin (EL. -9'-10\"..-8'-0\") + Sealed Radon/Splash Lid",
    mat: "HDPE Sump Liner + Cast-Iron Impeller Pump", fasteners: "Set in Washed Stone Sump + Dedicated 15A Single Outlet"
  }, HW(211.2), HN(576.8), 1.55, 1.55, -9.8, -7.92, 0, "#1e293b", 1.0, MAT.EPDM_RUBBER, 0.3, 11, "HOUSE", 2.4, 0.8, -1.6);

  addMepRun3D({
    partId: "RM-LL-MECH::SUMP-PVC-DISCHARGE", parentId: "RM-LL-MECH", relId: "RM-LL-MECH::SUMP-PIT-PUMP", cat: "MEP_PLUMB",
    name: "Sump Pump 1-1/2\" White Schedule 40 PVC Discharge Riser, Check Valve & Rim-Joist Storm Outlet",
    code: "[DEDUCED] 1-1/2\" Sch 40 PVC + EPDM Swing Check Valve -> NW Lawn Daylight Discharge (Never into Septic!)",
    dims: "1.90\" O.D. White PVC Riser (EL. -8'-6\" -> +0'-2\" Rim Joist -> Exterior Splash Block)",
    mat: "Schedule 40 PVC + Stainless Banded Check Valve", fasteners: "Pipe Clamps on West CMU Wall"
  }, [[HW(211.2), HN(576.8), -8.5], [HW(211.2), HN(576.8), 0.16], [HW(214.4), HN(576.8), 0.12]], IN(0.95), "#f8fafc", MAT.FLAT, "HOUSE", 2.4, 0.8, -1.0);

  // --- 1G. ATTIC ROMEX HARNESS & PHOTO-VERIFIED ROOF PLUMBING STACKS, B-VENTS & TURTLE VENTS! ---
  // (Verified directly in Listing-Aerial-North-Rear-and-Garage.png & Listing-Aerial-East-Front-and-Porch.png!)
  addMepBranches3D({
    partId: "RM-LIVING::ATTIC-ROMEX-SPINE", parentId: "RM-LIVING", cat: "MEP_WIRE",
    name: "Attic L2 14/2 & 14/3 White NM-B Lighting & Smoke-Alarm Interconnect Spine",
    code: "[CODE-PREDICTED · NEC 334.23] Orthogonal Attic Ceiling-Joist Guard-Strip Lighting & Interconnect Harness",
    dims: "14/2 & 14/3 WG White NM-B @ EL. +9'-0.5\" across Ceiling Joists (Clear of Sloped Roof Rafters)",
    mat: "14 AWG Solid Copper NM-B", fasteners: "Stapled along Attic Ceiling Joists (>7' from Scuttle Guarded)"
  }, [
    [[HW(200.60), HN(553.80), 9.04], [HW(200.60), HN(598.00), 9.04]],
    [[HW(200.60), HN(553.80), 9.04], [HW(194.20), HN(553.80), 9.04], [HW(194.20), HN(553.80), 8.84]],
    [[HW(200.60), HN(570.40), 9.04], [HW(193.50), HN(570.40), 9.04], [HW(193.50), HN(570.40), 8.84]],
    [[HW(200.60), HN(581.40), 9.04], [HW(193.50), HN(581.40), 9.04], [HW(193.50), HN(581.40), 8.84]],
    [[HW(200.60), HN(581.80), 9.04], [HW(208.00), HN(581.80), 9.04], [HW(208.00), HN(581.80), 8.84]],
    [[HW(200.60), HN(598.00), 9.04], [HW(191.00), HN(598.00), 9.04], [HW(191.00), HN(598.00), 8.84]],
    [[HW(200.60), HN(553.80), 9.04], [HW(236.50), HN(553.80), 9.04]],
    [[HW(206.50), HN(553.80), 9.04], [HW(206.50), HN(560.50), 9.04], [HW(206.50), HN(560.50), 8.84]],
    [[HW(223.80), HN(553.80), 9.04], [HW(223.80), HN(559.20), 9.04], [HW(223.80), HN(559.20), 8.84]],
    [[HW(233.30), HN(553.80), 9.04], [HW(233.30), HN(560.20), 9.04], [HW(233.30), HN(560.20), 8.84]]
  ], IN(0.26), "#f8fafc", MAT.FLAT, "HOUSE", 0.0, 0.0, 4.8);

  addMepBranches3D({
    partId: "RM-BED4::ATTIC-EXHAUST-DUCTS", parentId: "RM-BED4", cat: "MEP_HVAC",
    name: "Attic 4.0\" R-6 Insulated Bath Exhaust Fan Ducts to Roof/Soffit Caps",
    code: "[PHOTO-VERIFIED FAN + IRC M1507.2] 3 Dedicated Insulated Exhaust Ducts Confined to Attic Truss Space",
    dims: "4.0\" Core (6.5\" O.D. Insulated) Individual Ducts from Full Bath, Primary Bath & Half Bath",
    mat: "Metallized Polyester Core + R-6 Fiberglass Jacket", fasteners: "Stainless Worm-Gear Clamps + Backdraft Damper Caps"
  }, [
    [[HW(210.20), HN(567.80), 8.92], [HW(210.20), HN(567.80), 9.45], [HW(208.50), HN(569.50), 11.15]],
    [[HW(198.80), HN(606.20), 8.92], [HW(198.80), HN(606.20), 9.45], [HW(197.50), HN(605.50), 11.55]],
    [[HW(239.00), HN(560.50), 8.92], [HW(239.00), HN(560.50), 9.45], [HW(237.50), HN(559.50), 11.25]]
  ], IN(2.4), "#94a3b8", MAT.GALV_STAMP, "HOUSE", 0.8, 0.8, 5.2);

  // [PHOTO-VERIFIED] Exact 5 Roof Penetrations from Drone Aerials (Zero box/turtle vents — 2018 reroof uses clean ridge ventilation!):
  //   #1: NE Primary Wing Tall Galvanized Vent Pipe
  //   #2: Primary Bath White Sch 40 PVC Stack (1990 Addition = White PVC!)
  //   #3: Full Hall Bath Original 1960 Matte-Black Cast-Iron / ABS Soil Stack (1960 Core = Black!)
  //   #4: Kitchen / Half-Bath North-Slope White Sch 40 PVC Stack (1990 Addition = White PVC!)
  //   #5: Kitchen Sink / Laundry South-Slope White Sch 40 PVC Stack (1990 Addition = White PVC!)
  addRoofPenetration3D({
    partId: "RM-PRIMARY::ROOF-GALV-NE", parentId: "RM-PRIMARY", cat: "MEP_HVAC",
    name: "Primary Wing NE Galvanized B-Vent Roof Stack w/ Rain Cap (Exhausts Bradford White LP Gas Water Heater #2!)",
    code: "[PHOTO-VERIFIED 2026-12-05] PXL_20261205_003745074.jpg ([136]) + Listing-Aerial-North-Rear-and-Garage.png",
    dims: "4.5\" O.D. × 32\" Tall Galvanized Type-B Gas Vent + Storm Cap near NE Primary Eave", mat: "G90 Galvanized Steel + EPDM Flashing Boot", fasteners: "Connected to WH #2 Draft Hood"
  }, HW(186.2), HN(606.2), 11.0, 2.7, "bvent", "HOUSE", 28.5);

  addRoofPenetration3D({
    partId: "RM-PRIMARY::ROOF-DWV-PBATH", parentId: "RM-PRIMARY", cat: "MEP_PLUMB",
    name: "1990 Primary En-Suite Bath 2.0\" White Schedule 40 PVC Roof Vent Stack",
    code: "[PHOTO-VERIFIED · 1990 ADDITION] Listing-Aerial-North-Rear-and-Garage.png (White PVC Stack)",
    dims: "2.375\" O.D. White Schedule 40 PVC + Black EPDM Boot", mat: "ASTM D2665 White PVC + EPDM Flashing", fasteners: "Shingle-Lapped Boot"
  }, HW(198.5), HN(599.2), 11.9, 1.45, "dwv_white", "HOUSE", 28.5);

  addRoofPenetration3D({
    partId: "RM-BED4::ROOF-DWV-1960-MAIN", parentId: "RM-BED4", cat: "MEP_PLUMB",
    name: "1960 Core Full Hall Bath Original 3.0\" Matte-Black Cast-Iron / ABS Soil Vent Stack",
    code: "[PHOTO-VERIFIED · 1960 CORE] Listing-Aerial-North-Rear-and-Garage.png (Distinctive Black Soil Stack NE of L-Valley!)",
    dims: "3.5\" O.D. Matte-Black Soil Stack + Lead/EPDM Roof Flashing", mat: "1960 Cast-Iron / Black ABS Soil Pipe", fasteners: "Original Wet-Wall Main Stack"
  }, HW(205.8), HN(567.8), 11.8, 1.55, "dwv_black", "HOUSE", 29.5);

  addRoofPenetration3D({
    partId: "RM-UTILITY::ROOF-DWV-1990-NORTH", parentId: "RM-UTILITY", cat: "MEP_PLUMB",
    name: "1990 Half-Bath / Laundry North-Slope 2.0\" White Schedule 40 PVC Roof Vent Stack",
    code: "[PHOTO-VERIFIED · 1990 ADDITION] Listing-Aerial-North-Rear-and-Garage.png (White PVC Stack on North Slope)",
    dims: "2.375\" O.D. White Schedule 40 PVC + EPDM Boot", mat: "Schedule 40 White PVC", fasteners: "Shingle-Lapped EPDM Boot"
  }, HW(228.5), HN(558.8), 11.9, 1.45, "dwv_white", "HOUSE", 28.5);

  addRoofPenetration3D({
    partId: "RM-KITCHEN::ROOF-DWV-1990-SOUTH", parentId: "RM-KITCHEN", cat: "MEP_PLUMB",
    name: "1990 Kitchen Sink / Island Loop South-Slope 2.0\" White Schedule 40 PVC Roof Vent Stack",
    code: "[PHOTO-VERIFIED · 1990 ADDITION] Listing-Aerial-East-Front-and-Porch.png (White PVC Stack on South Kitchen Slope)",
    dims: "2.375\" O.D. White Schedule 40 PVC + EPDM Boot", mat: "Schedule 40 White PVC", fasteners: "Shingle-Lapped EPDM Boot"
  }, HW(223.0), HN(549.2), 11.8, 1.45, "dwv_white", "HOUSE", 28.5);

  // [PHOTO-VERIFIED] White 5" K-Style Aluminum Eave Gutters & 2"×3" Downspouts (Feeding Trench Drain & Splash Blocks!)
  addMepBox({
    partId: "RM-LIVING::GUTTER-EAST-MAIN", parentId: "RM-LIVING", cat: "MEP_PLUMB",
    name: "1960 Core East Front 5\" K-Style White Aluminum Gutter (45'-0\" Run)",
    code: "[PHOTO-VERIFIED] Listing-Aerial-East-Front-and-Porch.png (1960 Eave has Gutter; 1990 Primary Eave has Fascia Only!)",
    dims: "5.0\" × 3.75\" × 45'-4\" Seamless White Baked-Enamel Aluminum Gutter @ EL. +8'-10\"",
    mat: "0.027\" Seamless Painted Aluminum", fasteners: "Hidden Fascia Hanger Brackets @ 24\" O.C."
  }, HW(187.05), HN(567.5), IN(5.0), 45.4, 8.65, 8.95, 0, "#f8fafc", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", -9.5, 0.0, 2.5);

  addMepRun3D({
    partId: "RM-LIVING::DOWNSPOUT-SE", parentId: "RM-LIVING", relId: "RM-LIVING::GUTTER-EAST-MAIN", cat: "MEP_PLUMB",
    name: "East Front SE Corner 2\"×3\" White Corrugated Aluminum Downspout & Kickout Elbow",
    code: "[PHOTO-VERIFIED] Listing-Aerial-East-Front-and-Porch.png (Right beside '7214' House Numbers)",
    dims: "2.0\" × 3.0\" Corrugated Aluminum Drop + A-Style Kickout Elbow onto Front Walk",
    mat: "Painted White Aluminum", fasteners: "Aluminum Downspout Bands @ 4'-0\" O.C."
  }, [[HW(187.1), HN(545.2), 8.65], [HW(187.7), HN(545.2), 8.2], [HW(187.7), HN(545.2), 0.35], [HW(186.4), HN(545.2), 0.12]], IN(1.4), "#f8fafc", MAT.FLAT, "HOUSE", -9.6, -1.0, 0.5);

  addMepRun3D({
    partId: "RM-PRIMARY::DOWNSPOUT-NE-VALLEY", parentId: "RM-PRIMARY", relId: "RM-LIVING::GUTTER-EAST-MAIN", cat: "MEP_PLUMB",
    name: "East Front NE Step-Out Corner 2\"×3\" White Aluminum Downspout",
    code: "[PHOTO-VERIFIED] Listing-Aerial-East-Front-and-Porch.png (At 1960/1990 Step-Out Corner below Octagon Window)",
    dims: "2.0\" × 3.0\" White Aluminum Drop + Splash Elbow into Mulch Bed",
    mat: "Painted White Aluminum", fasteners: "Aluminum Straps into Corner Trim"
  }, [[HW(187.1), HN(589.6), 8.65], [HW(187.6), HN(589.6), 8.2], [HW(187.6), HN(589.6), 0.35], [HW(186.5), HN(589.6), 0.12]], IN(1.4), "#f8fafc", MAT.FLAT, "HOUSE", -9.6, 1.0, 0.5);

  addMepBox({
    partId: "RM-KITCHEN::GUTTER-NORTH-COURTYARD", parentId: "RM-KITCHEN", cat: "MEP_PLUMB",
    name: "North Kitchen / Courtyard 5\" K-Style White Aluminum Eave Gutter (27'-6\" Run)",
    code: "[PHOTO-VERIFIED] Listing-Aerial-North-Rear-and-Garage.png & GarageExterior_01.jpg",
    dims: "5.0\" × 3.75\" × 27'-6\" White Seamless Gutter above Back Deck Slider",
    mat: "0.027\" Seamless White Aluminum", fasteners: "Hidden Screw Hangers @ 24\" O.C."
  }, HW(227.5), HN(564.95), 27.6, IN(5.0), 8.65, 8.95, 0, "#f8fafc", 1.0, MAT.BRUSHED_STEEL, 0.3, 11, "HOUSE", 0.0, 9.5, 2.5);

  addMepRun3D({
    partId: "RM-KITCHEN::DOWNSPOUT-NW-TRENCH", parentId: "RM-KITCHEN", relId: "RM-KITCHEN::GUTTER-NORTH-COURTYARD", cat: "MEP_PLUMB",
    name: "Courtyard NW Corner 2\"×3\" White Downspout Discharging to Sidewalk Cast-Iron Trench Drain",
    code: "[PHOTO-VERIFIED] GarageExterior_01.jpg & Drone Aerial — Ties Roof Runoff into Sidewalk Trench Grate!",
    dims: "2.0\" × 3.0\" White Aluminum Drop @ Garage/Laundry Inside Corner -> Trench Drain",
    mat: "Painted White Aluminum", fasteners: "Aluminum Downspout Straps"
  }, [[HW(241.0), HN(564.95), 8.65], [HW(241.0), HN(564.55), 8.2], [HW(241.0), HN(564.55), 0.25], [HW(242.6), HN(565.5), 0.08]], IN(1.4), "#f8fafc", MAT.FLAT, "HOUSE", 2.0, 9.8, 0.5);

  // --- 1H. COMPLETE IN-WALL NM-B ROMEX & 24VAC THERMOSTAT HARNESSES + EXTERIOR HOSE BIBBS / WP-GFCIs! ---
  // (100% Enclosed Inside 2×4 Stud Cavities & 2×10 Joist Bays — Revealed in MEP Wall X-Ray Mode [U] & Exploded View [X]!)
  addMepBranches3D({
    partId: "RM-KITCHEN::ROMEX-12-2-SABC1", parentId: "RM-KITCHEN", relId: "RM-GARAGE::PNL-GAR", cat: "MEP_WIRE",
    name: "Kitchen 20A Small-Appliance Branch Circuit #1 & #2 — Yellow 12/2 NM-B Countertop GFCI Loop (Square D QO Ckts 6/12/14)",
    code: "[PHOTO-VERIFIED OUTLETS + NEC 210.11(C)(1)] Bored Through Cripple Studs Below Window Sill (EL. +2'-5\") w/ Vertical Stud Risers",
    dims: "12 AWG Solid Copper Yellow NM-B Inside N=545.0 & W=230.4 2×4 Stud Cavities",
    mat: "12/2 WG Yellow PVC-Sheathed Copper NM-B", fasteners: "NM Staples within 8\" of GFCI Boxes + 16-Ga Steel Nail Plates @ Stud Bores"
  }, [
    [[HW(241.80), HN(559.15), -0.24], [HW(217.50), HN(559.15), -0.24], [HW(217.50), HN(545.00), -0.24], [HW(217.50), HN(545.00), 2.40], [HW(230.40), HN(545.00), 2.40], [HW(230.40), HN(554.60), 2.40], [HW(230.40), HN(554.60), 4.12]],
    [[HW(217.50), HN(545.00), 2.40], [HW(217.50), HN(545.00), 4.12]],
    [[HW(224.60), HN(545.00), 2.40], [HW(224.60), HN(545.00), 4.12]],
    [[HW(228.00), HN(545.00), 2.40], [HW(228.00), HN(545.00), 4.12]],
    [[HW(230.40), HN(549.20), 2.40], [HW(230.40), HN(549.20), 4.12]]
  ], IN(0.28), "#facc15", MAT.FLAT, "HOUSE", 1.8, -1.2, 0.5);

  addMepRun3D({
    partId: "RM-KITCHEN::SER-6-3-RANGE", parentId: "RM-KITCHEN", relId: "RM-LL-MECH::PNL-MAIN", cat: "MEP_WIRE",
    name: "Kitchen 50A 240V Electric Range Home-Run — Black 6/3 WG NM-B / SER Cable",
    code: "[CODE-PREDICTED · NEC 210.19(A)(3)] Dedicated 50A 240V 4-Wire Range Feeder",
    dims: "6 AWG 3-Conductor + Ground Black NM-B (PNL-STR01-MAIN -> Crawlspace -> NEMA 14-50 in W=230.4 Wall)",
    mat: "Stranded Copper 6/3 WG NM-B", fasteners: "Heavy Cable Staples along Crawlspace Joists"
  }, [[HW(212.45), HN(562.50), -1.60], [HW(212.45), HN(562.50), -0.32], [HW(212.45), HN(552.00), -0.32], [HW(230.40), HN(552.00), -0.32], [HW(230.40), HN(552.00), 1.35]], IN(0.40), "#0f172a", MAT.FLAT, "HOUSE", 2.6, 0.0, -0.2);

  addMepBranches3D({
    partId: "RM-BED4::ROMEX-12-2-BATHS", parentId: "RM-BED4", relId: "RM-LL-MECH::PNL-MAIN", cat: "MEP_WIRE",
    name: "Bathroom 20A GFCI Branch Circuit — Yellow 12/2 NM-B (Full Bath, Primary Bath & Half Bath)",
    code: "[PHOTO-VERIFIED GFCI + NEC 210.11(C)(3)] Dedicated 20A Bathroom Receptacle Circuit (Joist-Bay Trunk + Plumb Wet-Wall Risers)",
    dims: "12/2 WG Yellow NM-B Joist Home-Run + Vertical Stud-Cavity Risers",
    mat: "12 AWG Solid Copper Yellow NM-B", fasteners: "Stapled @ Joists & Studs"
  }, [
    [[HW(212.45), HN(562.50), -1.60], [HW(212.45), HN(562.50), -0.25], [HW(209.00), HN(562.50), -0.25], [HW(209.00), HN(564.40), -0.25], [HW(209.00), HN(564.40), 4.35]],
    [[HW(209.00), HN(564.40), -0.25], [HW(197.80), HN(564.40), -0.25], [HW(197.80), HN(602.80), -0.25], [HW(197.80), HN(602.80), 4.25]],
    [[HW(212.45), HN(560.20), -0.25], [HW(236.20), HN(560.20), -0.25], [HW(236.20), HN(560.20), 3.85]]
  ], IN(0.28), "#facc15", MAT.FLAT, "HOUSE", 0.8, 0.8, 0.2);

  addMepBranches3D({
    partId: "RM-LIVING::ROMEX-14-2-EAST-WALLS", parentId: "RM-LIVING", relId: "RM-LL-MECH::PNL-MAIN", cat: "MEP_WIRE",
    name: "Living, Office & Bedroom 15A Wall-Receptacle & Switch Loops — White 14/2 NM-B",
    code: "[PHOTO-VERIFIED DEVICES + NEC Art. 334] Orthogonal 2×10 Joist-Bay Home-Runs & Plumb 2×4 Stud-Cavity Switch Legs",
    dims: "14/2 WG White NM-B Joist-Bay Trunk & Vertical Stud Risers (Zero Window/Door Crossings)",
    mat: "14 AWG Solid Copper White NM-B", fasteners: "NM Staples <=8\" from Device Boxes"
  }, [
    [[HW(212.45), HN(562.50), -1.60], [HW(212.45), HN(558.20), -0.22], [HW(188.00), HN(558.20), -0.22]],
    [[HW(188.00), HN(558.20), -0.22], [HW(188.00), HN(558.20), 8.75], [HW(189.00), HN(558.20), 9.04], [HW(194.20), HN(558.20), 9.04], [HW(194.20), HN(553.80), 9.04]],
    [[HW(188.00), HN(558.20), -0.22], [HW(188.00), HN(547.80), -0.22], [HW(188.00), HN(547.80), 1.85]],
    [[HW(188.00), HN(558.20), -0.22], [HW(188.00), HN(572.50), -0.22], [HW(188.00), HN(572.50), 1.85]],
    [[HW(198.70), HN(558.20), -0.22], [HW(198.70), HN(568.70), -0.22], [HW(198.70), HN(568.70), 9.04], [HW(193.50), HN(568.70), 9.04], [HW(193.50), HN(570.40), 9.04]]
  ], IN(0.25), "#f8fafc", MAT.FLAT, "HOUSE", -3.2, 0.0, 0.4);

  addMepBranches3D({
    partId: "RM-LL-MECH::LV-18-5-TSTAT-WIRES", parentId: "RM-LL-MECH", cat: "MEP_WIRE",
    name: "Dual 24VAC 18/5 Brown Thermostat Control Cables (Hallway Round & Kitchen Digital -> Furnaces #1 & #2)",
    code: "[PHOTO-VERIFIED THERMOSTATS] NEC Art. 725 Class 2 · 18/5 Solid Copper (R, W, Y, G, C)",
    dims: "18 AWG 5-Conductor Brown PVC Jacketed Thermostat Wire (Joist-Bay Trunk + In-Wall Risers)",
    mat: "Solid Copper Class 2 Control Wire", fasteners: "Low-Voltage Insulated Staples"
  }, [
    [[HW(205.80), HN(555.50), -2.50], [HW(205.80), HN(555.50), -0.20], [HW(205.80), HN(569.20), -0.20], [HW(198.70), HN(569.20), -0.20], [HW(198.70), HN(569.20), 5.10]],
    [[HW(205.80), HN(555.50), -0.20], [HW(205.80), HN(561.20), -0.20], [HW(230.40), HN(561.20), -0.20], [HW(230.40), HN(561.20), 5.20]]
  ], IN(0.20), "#92400e", MAT.FLAT, "HOUSE", 1.2, 0.5, 0.2);

  // Exterior Frost-Free Anti-Siphon Sillcocks (Hose Bibbs) & Exterior Weatherproof Deck GFCI Receptacles!
  [
    ["BIBB-NORTH-COURTYARD", "North Courtyard Frost-Free Anti-Siphon Hose Bibb", 213.2, 564.45, 1.65, "RM-KITCHEN", 0.0, 9.4],
    ["BIBB-EAST-GARDEN",     "East Front Perennial-Bed Frost-Free Anti-Siphon Hose Bibb", 187.75, 547.2, 1.65, "RM-LIVING", -9.4, 0.0]
  ].forEach(([bTag, bNm, bw, bn, bz, pId, dxE, dyE]) => {
    addMepBox({
      partId: `${pId}::${bTag}`, parentId: pId, cat: "MEP_PLUMB",
      name: bNm, code: "[CODE-PREDICTED · IPC 608.15.4.2] 12\" Frost-Proof Vacuum-Breaker Wall Hydrant",
      dims: "12\" Chrome Brass Stem + ASSE 1019 Anti-Siphon Sillcock @ EL. +1'-8\"",
      mat: "Chrome-Plated Lead-Free Brass + Handwheel", fasteners: "2 × #10 Stainless Flange Screws + Interior Shutoff"
    }, HW(bw), HN(bn), IN(4.5), IN(4.5), bz - IN(2.2), bz + IN(2.2), 0, "#cbd5e1", 1.0, MAT.BRUSHED_STEEL, 0.4, 13, "HOUSE", dxE, dyE, 0.3);
  });

  [
    ["EXT-GFCI-DECK",  "North Two-Tier Grey Deck Exterior 20A WR-GFCI w/ In-Use Cover", 221.8, 564.42, 90,  "RM-KITCHEN", 0.0, 9.5],
    ["EXT-GFCI-FRONT", "East Front Entry Deck Exterior 20A WR-GFCI w/ In-Use Cover",    187.78,556.8,  0,   "RM-LIVING", -9.5, 0.0]
  ].forEach(([gTag, gNm, gw, gn, gDeg, pId, dxE, dyE]) => {
    addWallDevice3D({
      partId: `${pId}::${gTag}`, parentId: pId, cat: "MEP_DEVICE",
      name: gNm, code: "[CODE-PREDICTED · NEC 210.52(E)(1) & 406.9(B)(1)] Front & Back Grade/Deck Extra-Duty Weatherproof GFCI",
      dims: "3.4\" × 5.1\" Die-Cast Extra-Duty In-Use Cover @ EL. +2'-0\"",
      mat: "Die-Cast Aluminum + 20A Weather-Resistant GFCI", fasteners: "12/2 WG NM-B Exterior Branch"
    }, HW(gw), HN(gn), 2.0, gDeg, "wp_gfci", "#94a3b8", "HOUSE", dxE, dyE, 0.4);
  });

  // ==========================================================================
  // SECTION 2: OUTBUILDINGS 1–7 (STR-02..STR-08) — PHOTO-VERIFIED & NEC 547
  //            AGRICULTURAL / SHOP MEP IN BOTH ASSEMBLED & EXPLODED VIEWS!
  // ==========================================================================
  mb.setRigidTransform(null);
  BARN_SPECS.forEach(b => {
    if (b.skid) return; // STR-09 12×16 Pasture Shelter is confirmed unpowered / unplumbed
    const rad = b.deg * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    // Convert local barn (lx, ly) -> Survey (W, N) where +lx = East gable (or East eave on STR-08)
    const bWN = (lx, ly) => [-( -b.cw + lx*co - ly*si ), b.cn + lx*si + ly*co];
    const stemH = b.stem === MAT.CMU_BLOCK ? 2.0 : 0.85;
    const hX = b.lx * 0.5, hY = b.ly * 0.5;
    const isEW = b.rx; // true on STR-02..07 (lx = E–W run); false on STR-08 (ly = N–S run)

    // 1. Sub-Panel / Main Panel inside Walk Door of Every Powered Barn!
    const isB7 = (b.id === "STR-08");
    // Wall-mount plane = inner face of 2×6 girts (outer rib + girt = ASM.BARN_CLAD_GIRT) so panels & switch boxes sit tight to the wall framing
    const wallInset = ASM.BARN_CLAD_GIRT + 0.02;
    const [pw, pn] = isB7 ? bWN(-10.5, -hY + wallInset) : bWN(hX - wallInset, b.id === "STR-02" ? -9.5 : (b.id === "STR-07" ? -7.5 : (b.id === "STR-04" ? 4.4 : 11.5)));
    const pNorm = isB7 ? (b.deg + 90) : (b.deg + 180);
    addPanelOrMeter3D({
      partId: `${b.id}::PANEL`, parentId: b.id, cat: "MEP_PANEL",
      name: isB7 ? "PNL-STR08-MAIN Dedicated Barn #7 Main Breaker Panel (Fed by MTR-02)" : `${b.label} 1980s Interior Electrical Sub-Panel (${b.id === "STR-02" ? "PNL-STR02" : (b.id === "STR-07" ? "PNL-STR07-SHOP" : "60A–100A Barn Panel")})`,
      code: isB7 ? "[PHOTO-VERIFIED METER DROP] Great Lakes Energy Acct #609501003" : "[DEDUCED · 1980s TURKEY FARM ERA] Fed Underground via Direct-Buried USE-2 / UF-B from MTR-01 (#609501002)",
      dims: "14.25\" × 24.0\" × 4.2\" NEMA 3R / NEMA 1 Steel Enclosure @ EL. +4'-6\"",
      mat: "Galvanized Baked-Enamel Steel Load Center", fasteners: "Mounted on Treated 3/4\" Plywood Backboard @ 6×6 Post"
    }, pw, pn, 3.8, 5.8, 1.2, IN(4.5), pNorm, "#64748b", false, b.id, isB7 ? 0.0 : -7.5*co, isB7 ? -7.5 : -7.5*si, 2.5);

    if (!isB7) {
      addMepRun3D({
        partId: `${b.id}::URD-FEEDER-RISER`, parentId: b.id, relId: `${b.id}::PANEL`, cat: "MEP_WIRE",
        name: `${b.label} 1-1/2" Schedule 80 PVC Underground Sub-Feeder Riser (From MTR-01 Compound Trench)`,
        code: "[DEDUCED · ACCT #609501002 COMPOUND BILL] 1980s Direct-Buried AL USE-2 / Cu UF-B Feeder Sleeve (-2'-2\" -> Panel)",
        dims: "1.90\" O.D. Grey Sch 80 PVC Riser Sleeve (EL. -2'-2\" -> +3'-10\" Bottom of Sub-Panel)",
        mat: "Schedule 80 Grey PVC + Direct-Buried USE-2 Conductors", fasteners: "2-Hole Galvanized Post Straps"
      }, [[pw, pn, -2.2], [pw, pn, 3.8]], IN(0.95), "#d97706", MAT.FLAT, b.id, -7.5*co, -7.5*si, -1.0);
    }

    // 2. Entry Wall Lighting Switch Bank + 120V 20A GFCI Receptacles + Overhead EMT Conduit & Truss Luminaires!
    // STR-04 east gable has twin 10'-6" overhead doors at ly = ±13.5 (8.25'..18.75'), so its panel & switch sit on solid wall just north of the center walk door
    const [swW, swN] = isB7 ? bWN(-12.2, -hY + wallInset) : bWN(hX - wallInset, b.id === "STR-02" ? -11.2 : (b.id === "STR-07" ? -9.2 : (b.id === "STR-04" ? 2.5 : 14.0)));
    addWallDevice3D({
      partId: `${b.id}::SW-MAIN`, parentId: b.id, cat: "MEP_DEVICE",
      name: `${b.label} Entry 2-Gang Weatherproof Lighting & Fan Switch Box`,
      code: "[CODE-PREDICTED · NEC 547.5(C)] Dust/Watertight Metal FS Box + Toggle Cover @ 48\" A.F.F.",
      dims: "4.5\" × 4.5\" Cast Bell Box + Lever Switch Cover", mat: "Die-Cast Aluminum + 20A Spec-Grade Switches", fasteners: "1/2\" EMT Conduit Stub-Up to Truss Chord"
    }, swW, swN, 4.35, pNorm, "switch2", "#cbd5e1", b.id, isB7 ? 0.0 : -7.5*co, isB7 ? -7.5 : -7.5*si, 2.0);

    // Overhead EMT Conduit Lighting Spine + High-Bay / Vapor-Tight LED Fixtures, each clipped directly under a truss bottom chord (or liner)!
    const zChordBase = (b.linerZ ? b.linerZ : b.eave);
    const zFix = zChordBase - 0.20;
    const runLen = isEW ? b.lx : b.ly;
    const stepL = runLen > 100 ? 24.0 : 14.0;
    // Exact truss stations from the barn framing (matches emitExplodedBarnAssembly) so every fixture hangs from a real chord
    const trussInsetU = runLen * 0.5 - ASM.BARN_CLAD_GIRT - STD.POST_6X6 * 0.5;
    const nTrussSt = Math.max(2, Math.round((trussInsetU * 2.0) / STD.TRUSS_NFBA_OC));
    const snapToTruss = (u) => {
      if (b.linerZ) return u;
      const k = Math.round(((u + trussInsetU) / (trussInsetU * 2.0)) * nTrussSt);
      return -trussInsetU + (Math.max(0, Math.min(nTrussSt, k)) / nTrussSt) * (trussInsetU * 2.0);
    };
    const rowsV = (b.id === "STR-07" || b.id === "STR-03" || b.id === "STR-04") ? [-11.0, 11.0] : [0.0];
    let fixIdx = 0;
    rowsV.forEach((rv, rI) => {
      const spinePts = [];
      for (let u0 = -runLen*0.5 + 10.0; u0 <= runLen*0.5 - 8.0; u0 += stepL) {
        const u = snapToTruss(u0);
        fixIdx++;
        const [fw, fn] = isEW ? bWN(u, rv) : bWN(rv, u);
        spinePts.push([fw, fn, zChordBase - 0.05]);
        addFixture3D({
          partId: `${b.id}::LIGHT-${fixIdx}`, parentId: b.id, cat: "MEP_LIGHT",
          name: `${b.label} Overhead ${b.id === "STR-07" ? "8'-0\" High-Output Shop LED Strip" : "4'-0\" Sealed Agricultural Vapor-Tight LED"} #${fixIdx}`,
          code: b.id === "STR-07" ? "[CODE-PREDICTED · IES Shop Standard] 8' 9,000-Lumen 5000K LED Strip @ B.O.T." : "[CODE-PREDICTED · NEC 547.5(C)] IP65 Dust/Moisture-Tight Barn Luminaire",
          dims: `${b.id === "STR-07" ? "96.0\"" : "50.0\""} × 7.0\" × 3.4\" @ EL. ${fmtArchFtIn(zFix)}`,
          mat: "Gasketed Fiberglass/Steel Housing + Shatterproof Polycarbonate Lens", fasteners: "Stainless Truss-Chord Clips + 1/2\" EMT Hub"
        }, fw, fn, zFix, b.id === "STR-07" ? "shop8" : "vaportight", isEW ? b.deg : (b.deg + 90), b.id, 0.0, 0.0, 10.5);
      }
      if (spinePts.length >= 2) {
        addMepRun3D({
          partId: `${b.id}::EMT-LIGHT-ROW-${rI+1}`, parentId: b.id, relId: `${b.id}::PANEL`, cat: "MEP_WIRE",
          name: `${b.label} Row #${rI+1} Overhead 1/2" EMT Galvanized Conduit & #12 THWN-2 Lighting Circuit`,
          code: "[CODE-PREDICTED · NEC 358 / 547] 1/2\" Thinwall EMT Steel Conduit along Truss Bottom Chords",
          dims: `0.706" O.D. Galvanized EMT × ${fmtArchFtIn(runLen - 18.0, false)} Run`,
          mat: "Galvanized Steel EMT + Rain-Tight Compression Couplings + 12 AWG Copper THWN-2", fasteners: "1-Hole EMT Straps on Truss Chords @ 4'-0\" O.C."
        }, [[pw, pn, 5.8], [pw, pn, zFix + 0.12], [spinePts[0][0], spinePts[0][1], zFix + 0.12], ...spinePts], IN(0.38), "#cbd5e1", MAT.BRUSHED_STEEL, b.id, 0.0, 0.0, 10.8);
      }
    });

    // 3. Building-Specific Photo-Verified & Shop-Predicted Power, HVAC, Plumbing & Exhaust Systems!
    if (b.id === "STR-02") {
      // BUILDING 4 (40×50): [PHOTO-VERIFIED] Twin Peak Floodlights, NE Window AC + White PVC Conduit/Disconnect, NE LP Regulator & Amana Furnace Duct/Flue!
      const [flW, flN] = bWN(hX + 0.25, 0.0);
      addFixture3D({
        partId: "STR-02::EXT-FLOOD-PEAK", parentId: "STR-02", cat: "MEP_LIGHT",
        name: "Building 4 East Gable Peak Twin PAR38 Dusk-to-Dawn Floodlight",
        code: "[PHOTO-VERIFIED] PXL_20260526_001342191.jpg · Centered Above Gable Louver Vent @ EL. +16'-8\"",
        dims: "13.0\" Wide Twin-Head Die-Cast Floodlight", mat: "Weatherproof Cast Aluminum + Dual LED PAR38 Lamps", fasteners: "Round Weatherproof Box on East Gable"
      }, flW, flN, 16.65, "flood2", b.deg + 90, "STR-02", -8.5*co, -8.5*si, 6.0);

      const [wp1W, wp1N] = bWN(hX + 0.15, -16.8);
      addWallDevice3D({
        partId: "STR-02::EXT-WP-SOUTH", parentId: "STR-02", cat: "MEP_DEVICE",
        name: "Building 4 East Gable South-Side Exterior Weatherproof Outlet & Conduit",
        code: "[PHOTO-VERIFIED] PXL_20260526_001342191.jpg · Left of White Walk Door",
        dims: "3.4\" × 5.1\" NEMA 3R Box + Vertical Conduit Drop", mat: "Die-Cast Grey Aluminum + PVC Conduit", fasteners: "Stainless Wood Screws into Red Lap Siding"
      }, wp1W, wp1N, 4.5, b.deg, "wp_gfci", "#94a3b8", "STR-02", -8.5*co, -8.5*si, 1.0);

      const [acDiscW, acDiscN] = bWN(hX + 0.15, 8.8);
      addWallDevice3D({
        partId: "STR-02::EXT-AC-DISCONNECT", parentId: "STR-02", cat: "MEP_DEVICE",
        name: "Building 4 NE Through-Wall AC Exterior Weatherproof Box & White Sch 40 PVC Conduit",
        code: "[PHOTO-VERIFIED] PXL_20260526_001342191.jpg · Left of Through-Wall AC Grille",
        dims: "NEMA 3R Box @ EL. +2'-9\" + 3/4\" White PVC Conduit Run", mat: "Schedule 40 PVC + Weatherproof Box", fasteners: "PVC Conduit Clamps"
      }, acDiscW, acDiscN, 2.75, b.deg, "wp_gfci", "#f8fafc", "STR-02", -8.5*co, -8.5*si, 1.0);

      const [acW1, acN1] = bWN(hX + 0.22, 8.8), [acW2, acN2] = bWN(hX + 0.22, 13.5);
      addMepRun3D({
        partId: "STR-02::EXT-AC-PVC-COND", parentId: "STR-02", relId: "STR-02::EXT-AC-DISCONNECT", cat: "MEP_WIRE",
        name: "Building 4 East Wall Exterior 3/4\" PVC Electrical Conduit Run",
        code: "[PHOTO-VERIFIED] PXL_20260526_001342191.jpg",
        dims: "1.05\" O.D. Rigid PVC Conduit below NE Window", mat: "Schedule 40 Sunlight-Resistant PVC", fasteners: "2-Hole PVC Straps"
      }, [[acW1, acN1, 2.75], [acW1, acN1, 0.65], [acW2, acN2, 0.65]], IN(0.52), "#f8fafc", MAT.FLAT, "STR-02", -8.8*co, -8.8*si, 1.0);

      const [regGasW, regGasN] = bWN(hX + 0.20, 17.6);
      addMepBox({
        partId: "STR-02::EXT-LP-REGULATOR", parentId: "STR-02", cat: "MEP_PLUMB",
        name: "Building 4 NE Exterior Second-Stage LP Gas Regulator & Black-Iron Furnace Penetration",
        code: "[PHOTO-VERIFIED] PXL_20260526_001342191.jpg · Fed by Twin 500g Tanks LP-02 & LP-03",
        dims: "Second-Stage 11\" W.C. Regulator + 3/4\" Riser & Dusk Area Fixture", mat: "Die-Cast Aluminum Regulator + Schedule 40 Black Steel", fasteners: "Pipe Straps + Sleeved Wall Penetration to Amana Furnace"
      }, regGasW, regGasN, 0.6, 1.8, 0.1, 4.4, b.deg, "#64748b", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "STR-02", -8.5*co, -8.5*si, 1.0);

      // Interior Amana Furnace Sheet-Metal Supply Trunk, 6" B-Vent Roof Flue, Floor Drains & 20A GFCI Wall Conduit!
      const [amW, amN] = bWN(15.0, 15.5);
      addMepBox({
        partId: "STR-02::AMANA-DUCT-PLENUM", parentId: "STR-02", cat: "MEP_HVAC",
        name: "Building 4 Amana LP Furnace Supply Plenum & Overhead Conditioned-Zone Duct",
        code: "[INVOICE-VERIFIED + CODE-PREDICTED] Top Notch Inv #11776 · Sheet-Metal Supply Trunk",
        dims: "18\" × 14\" Plenum + 22'-0\" Overhead Galvanized Supply Duct @ EL. +10'-4\"",
        mat: "26-Ga Galvanized Sheet Steel", fasteners: "Sheet-Metal Zip Screws + Ceiling Hanger Straps"
      }, amW, amN, 18.0, 1.35, 9.8, 10.9, b.deg, "#94a3b8", 1.0, MAT.GALV_STAMP, 0.3, 11, "STR-02", 0.0, 3.0, 6.5);

      const [flue4W, flue4N] = bWN(18.2, 16.8);
      addRoofPenetration3D({
        partId: "STR-02::ROOF-BVENT-AMANA", parentId: "STR-02", cat: "MEP_HVAC",
        name: "Building 4 Amana LP Furnace 6\" Double-Wall Type-B Roof Vent & Storm Collar",
        code: "[INVOICE-VERIFIED] Top Notch Inv #11776 · UL 441 Type-B Gas Flue",
        dims: "6.5\" O.D. Galvanized B-Vent (EL. +5'-1\" Furnace -> +19'-8\" Rain Cap)", mat: "Galvanized / Aluminum Double-Wall Flue", fasteners: "Roof Flashing Cone + Storm Collar"
      }, flue4W, flue4N, 13.8, 3.2, "bvent", "STR-02", 26.0);

      [-8.0, 8.0].forEach((dxDr, dI) => {
        const [drW, drN] = bWN(dxDr, 0.0);
        addMepBox({
          partId: `STR-02::FLOOR-DRAIN-${dI+1}`, parentId: "STR-02", cat: "MEP_PLUMB",
          name: `Building 4 Poured-Concrete Processing Floor Cast-Iron Drain #${dI+1} & 4" Trap`,
          code: "[REPORTED / SPEC] IPC 412 · 8\" Cast-Iron Strainer Grate + Deep-Seal P-Trap",
          dims: "8.0\" × 8.0\" Slotted Strainer @ Slab T.O.S. +0'-4\" + 4\" PVC Sub-Slab Drain",
          mat: "Cast-Iron Strainer + Schedule 40 PVC", fasteners: "Cast-in-Slab Hub"
        }, drW, drN, 0.75, 0.75, -1.2, 0.36, b.deg, "#1e293b", 1.0, MAT.CORRUGATED, 1.5, 12, "STR-02", 0.0, 0.0, -1.8);
      });
    } else if (b.id === "STR-03") {
      // BUILDING 1 (52×192): [VERIFIED 2026-11-29] Overhead White PVC Poultry Drinker Pipe along Trusses + Isolated East Galvanized Pressure Manifold!
      const [pvcA_W, pvcA_N] = bWN(-86.0, 0.0), [pvcB_W, pvcB_N] = bWN(86.0, 0.0), [hydW, hydN] = bWN(-4.0, 0.0);
      addMepRun3D({
        partId: "STR-03::OVERHEAD-PVC-WATER", parentId: "STR-03", cat: "MEP_PLUMB",
        name: "Building 1 Overhead 3/4\" White Schedule 40 PVC Rafter Watering Line (Winterized 2026-11-29)",
        code: "[FIELD-VERIFIED 2026-11-29] Fed by BLD-05 Center-Post Frost-Free Hydrant",
        dims: "1.05\" O.D. White PVC × 172'-0\" Run Hung Below Fink Trusses @ EL. +11'-8\"",
        mat: "Schedule 40 PVC + Hose-Adapter Riser", fasteners: "Truss Bottom-Chord Pipe Hooks @ 8'-0\" O.C."
      }, [[hydW, hydN, 3.2], [hydW, hydN, 11.7], [pvcA_W, pvcA_N, 11.7], [pvcB_W, pvcB_N, 11.7]], IN(0.55), "#ffffff", MAT.FLAT, "STR-03", 0.0, 0.0, 9.5);

      const [manW, manN] = bWN(hX - 0.85, 8.5);
      addMepBox({
        partId: "STR-03::EAST-GALV-MANIFOLD", parentId: "STR-03", cat: "MEP_PLUMB",
        name: "Building 1 Legacy East-Wall Galvanized Water Manifold, PRV, 0–100 PSI Gauge & Filter (ISOLATED)",
        code: "[FIELD-VERIFIED 2026-11-29] GAP-024 · Confirmed Disconnected/Isolated During Air Blowout",
        dims: "28\" × 22\" Galvanized Manifold + Brass PRV + 0–100 PSI Dial Gauge + Grey/Red Filter Housing",
        mat: "Galvanized Iron Pipe + Brass PRV + Polymer Filter Sump", fasteners: "Pipe Straps on East Gable Interior Wall"
      }, manW, manN, 0.8, 2.2, 2.6, 4.5, b.deg, "#94a3b8", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, "STR-03", -7.5*co, -7.5*si, 1.5);
    } else if (b.id === "STR-06") {
      // BUILDING 5 (36×62 + RV Pad): [PHOTO-VERIFIED] 3 Motorized South-Eave Exhaust Fans + Conduit + [CODE-PREDICTED] 50A/30A RV Shore-Power Pedestal!
      [-18.0, 0.0, 18.0].forEach((fx, fI) => {
        const [fanW, fanN] = bWN(fx, -hY + 0.35);
        addMepBox({
          partId: `STR-06::EXH-FAN-${fI+1}`, parentId: "STR-06", cat: "MEP_HVAC",
          name: `Building 5 South-Eave 24" Agricultural Belt/Direct-Drive Exhaust Fan & Motorized Shutter #${fI+1}`,
          code: "[PHOTO-VERIFIED] Archive Winter Photo · 24\" Poultry Ventilation Exhaust Fan inside Red Wood Hood",
          dims: "28\" × 28\" Aluminum Louver Shutter + 1/2 HP Fan Motor @ EL. +5'-4\"..+8'-2\"",
          mat: "Galvanized Fan Orifice + Extruded Aluminum Louvers + Totally-Enclosed Farm-Duty Motor",
          fasteners: "Framed Wall Curbs + Dedicated 1/2\" EMT Fan Circuit"
        }, fanW, fanN, 2.4, 0.75, 5.4, 8.2, b.deg, "#475569", 1.0, MAT.CORRUGATED, 1.4, 12, "STR-06", 5.5*si, -5.5*co, 2.0);
      });

      const [rvPedW, rvPedN] = bWN(hX + 3.5, -14.5);
      addPanelOrMeter3D({
        partId: "STR-06::RV-PEDESTAL-50A", parentId: "STR-06", cat: "MEP_PANEL",
        name: "East Concrete RV Pad 50A / 30A / 20A GFCI Weatherproof Shore-Power Pedestal",
        code: "[CODE-PREDICTED · NEC Art. 551.71] NEMA 14-50R (50A) + TT-30R (30A) + 20A WR-GFCI RV Power Outlet",
        dims: "10.0\" × 18.0\" × 5.5\" NEMA 3R Pad/Wall RV Power Box @ EL. +3'-0\"",
        mat: "Powder-Coated Galvanized Steel NEMA 3R Enclosure", fasteners: "Verify Existing Shore-Power Outlet on Next Walk (GAP-047)"
      }, rvPedW, rvPedN, 2.2, 3.8, 0.85, IN(5.5), b.deg, "#475569", false, "STR-06", -8.0*co, -8.0*si, 1.0);
    } else if (b.id === "STR-07") {
      // BUILDING 6 (48×153 CONCRETE SHOP): [CODE-PREDICTED] Perimeter 3/4" EMT Conduit Loop, 120V 20A Shop Quad GFCIs @ 16' O.C. & Two 240V 50A Welder/Compressor Outlets!
      [-1, 1].forEach(side => {
        const sWord = side < 0 ? "South" : "North";
        const [cA_W, cA_N] = bWN(-68.0, side * (hY - 0.72)), [cB_W, cB_N] = bWN(72.0, side * (hY - 0.72));
        addMepRun3D({
          partId: `STR-07::SHOP-EMT-${sWord.toUpperCase()}`, parentId: "STR-07", relId: "STR-07::PANEL", cat: "MEP_WIRE",
          name: `Shop ${sWord} Wall 3/4" EMT Surface Conduit Receptacle Raceway (@ 48" A.F.F.)`,
          code: "[CODE-PREDICTED · NEC 358 / Shop Standard] 3/4\" EMT Steel Conduit w/ #12 THHN 20A Multi-Circuit Run",
          dims: "0.922\" O.D. Galvanized EMT × 140'-0\" Continuous Wall Run",
          mat: "Galvanized Steel EMT + 4\"×4\" Drawn Steel Quad Boxes", fasteners: "1-Hole Straps on 6×6 Posts & 2×6 Girts"
        }, [[cA_W, cA_N, 4.0], [cB_W, cB_N, 4.0]], IN(0.46), "#94a3b8", MAT.BRUSHED_STEEL, "STR-07", -side*6.0*si, side*6.0*co, 1.8);

        const shopPostP = hX - ASM.BARN_CLAD_GIRT - STD.POST_6X6 * 0.5;
        const shopBays = Math.max(1, Math.round(b.lx / STD.POST_NFBA_OC));
        for (let ux0 = -64.0; ux0 <= 64.0; ux0 += 32.0) {
          // Snap each quad box onto the inside face of the nearest 6×6 sidewall post (it is post-mounted)
          const kP = Math.round(((ux0 + shopPostP) / (shopPostP * 2.0)) * shopBays);
          const ux = -shopPostP + (Math.max(0, Math.min(shopBays, kP)) / shopBays) * (shopPostP * 2.0);
          const [qw, qn] = bWN(ux, side * (hY - 0.66));
          addWallDevice3D({
            partId: `STR-07::SHOP-GFCI-${sWord[0]}-${Math.round(ux0+70)}`, parentId: "STR-07", cat: "MEP_DEVICE",
            name: `Shop ${sWord} Wall 20A 120V Industrial GFCI Quad Receptacle (Bay X=${ux0 > 0 ? '+' : ''}${ux0}')`,
            code: "[CODE-PREDICTED · NEC 210.8(B)] 20A GFCI-Protected Metal 4\"×4\" Industrial Cover @ 48\" A.F.F.",
            dims: "4.0\" × 4.0\" × 2.1\" Galvanized Raised Industrial Box", mat: "Galvanized Steel + 20A Spec-Grade GFCI", fasteners: "Mounted to 6×6 Structural Post"
          }, qw, qn, 4.0, b.deg + (side < 0 ? 90 : -90), "gfci", "#cbd5e1", "STR-07", -side*6.2*si, side*6.2*co, 1.8);
        }
      });

      // Two Dedicated 240V 50A Shop Circuits (Welder by East Overhead Door + Air Compressor / Vehicle Lift Mid-Shop!)
      [[62.0, -hY + 0.52, "East Bay 240V 50A NEMA 6-50 Welder / Plasma Receptacle"], [4.0, hY - 0.52, "Center Bay 240V 50A Air Compressor / 2-Post Lift Circuit"]].forEach(([wx, wy, wLbl], wI) => {
        const [w240, n240] = bWN(wx, wy);
        addWallDevice3D({
          partId: `STR-07::SHOP-240V-${wI+1}`, parentId: "STR-07", cat: "MEP_DEVICE",
          name: `Building 6 Shop — ${wLbl}`,
          code: "[CODE-PREDICTED · NEC Art. 630 / 430] Dedicated 50A 240V #6 Cu THHN in 3/4\" EMT",
          dims: "4-11/16\" Square Deep Steel Box + 50A 240V Receptacle @ EL. +4'-2\"",
          mat: "Galvanized Steel Box + Heavy-Duty 50A Receptacle", fasteners: "Dedicated 2-Pole 50A Breaker in PNL-STR07-SHOP"
        }, w240, n240, 4.15, b.deg + (wy < 0 ? 90 : -90), "outlet240", "#ea580c", "STR-07", 0.0, wy < 0 ? -6.2 : 6.2, 2.0);
      });
    } else if (b.id === "STR-08") {
      // BUILDING 7 (40×144): [PHOTO-VERIFIED] MTR-02 Exterior Meter Socket, 2" RMC Mast, Weatherhead & Ground Rod on SE Gable!
      const [m2W, m2N] = bWN(-10.5, -hY - 0.20);
      addPanelOrMeter3D({
        partId: "STR-08::MTR-02", parentId: "STR-08", cat: "MEP_PANEL",
        name: "MTR-02 Utility Meter Socket (Great Lakes Energy Acct #609501003 · ~$102/mo)",
        code: "[PHOTO-VERIFIED] Listing-Barn6-Silo-and-Electric-Meter-Drop.png · Left of South Gable Walk Door",
        dims: "12.0\" × 16.0\" × 5.0\" NEMA 3R Meter Socket @ EL. +4'-9\" + LB Conduit Body",
        mat: "Galvanized Utility Meter Socket + Glass kWh Meter", fasteners: "2\" Rigid Galvanized Mast + #6 Cu Ground Rod Wire"
      }, m2W, m2N, 4.2, 5.6, 1.0, IN(5.0), b.deg - 90, "#94a3b8", true, "STR-08", 0.0, -8.8, 2.0);

      addMepRun3D({
        partId: "STR-08::MTR-02-MAST-GND", parentId: "STR-08", relId: "STR-08::MTR-02", cat: "MEP_WIRE",
        name: "MTR-02 2.0\" Rigid Conduit Service Mast (+15'-2\" Weatherhead) & Driven Ground Rod",
        code: "[PHOTO-VERIFIED] Listing-Barn6-Silo-and-Electric-Meter-Drop.png · NEC Art. 230 & 250",
        dims: "2.0\" RMC Service Entrance Mast + 8'-0\" Copper-Clad Ground Rod @ Grade",
        mat: "Hot-Dip Galvanized Rigid Steel Conduit + #6 Bare Copper Ground", fasteners: "Heavy 2-Hole Mast Straps into South Gable Framing"
      }, [[m2W, m2N - 0.15, -0.5], [m2W, m2N - 0.15, 15.2]], IN(1.15), "#94a3b8", MAT.BRUSHED_STEEL, "STR-08", 0.0, -9.0, 2.0);
    }

    // 4. Explodable Interior Frost-Free Yard Hydrant Standpipe (BLD-02..BLD-08) Inside/At Each Barn!
    const [hyW, hyN] = isB7 ? bWN(0.0, -6.0) : bWN(b.id === "STR-02" ? -2.5 : -6.0, 0.0);
    addMepBox({
      partId: `${b.id}::HYDRANT-BLD`, parentId: b.id, cat: "MEP_PLUMB",
      name: `${b.label} Frost-Free Sanitary Yard Hydrant${b.id === "STR-03" || b.id === "STR-08" ? " (WINTERIZED 2026-11-29)" : " (Pending Blowout Check)"}${b.id === "STR-08" ? " w/ Brass Y-Splitter" : ""}`,
      code: (b.id === "STR-03" || b.id === "STR-08") ? "[FIELD-VERIFIED 2026-11-29] Deep-Buried -4'-6\" Drain-Back Plunger Hydrant" : "[MAP-VERIFIED · Underground Water Lines.pdf] -4'-6\" Frost-Free Barn Hydrant",
      dims: "1\" Galvanized Standpipe (-4'-6\" Bury -> +3'-4\" Cast-Iron Lever Head & 3/4\" Hose Thread)",
      mat: "Cast-Iron Lever Head + Galvanized Riser + Brass Drain-Back Plunger Valve",
      fasteners: "Pea-Gravel Drain Sump @ EL. -4'-6\" + Post Strap"
    }, hyW, hyN, 0.85, 0.65, -4.5, 3.4, b.deg, (b.id === "STR-03" || b.id === "STR-08") ? "#22c55e" : "#38bdf8", 1.0, MAT.BRUSHED_STEEL, 0.3, 12, b.id, 0.0, 0.0, -2.0);
  });
}
