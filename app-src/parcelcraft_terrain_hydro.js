// =========================================================================
// PARCELCRAFT v5.5.0 — 3D TERRAIN MESH, CONTOURS, HYDROLOGY & SETBACK RINGS
// Real subdivided 3D elevation mesh, marching-squares 2ft contours, downhill
// rainwater runoff arrows, parcel setbacks, and well/septic buffer rings.
// =========================================================================

(function () {
  "use strict";

  function _thRoot() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function parseSetbackConfig(prof) {
    const raw = String((prof && prof.legalSetbacks) || "");
    const pick = (re, def) => {
      const m = raw.match(re);
      const v = m ? Number(m[1]) : NaN;
      return Number.isFinite(v) && v >= 0 && v <= 500 ? v : def;
    };
    return {
      frontFt: pick(/front[^0-9]{0,12}(\d+(?:\.\d+)?)/i, 30),
      sideFt: pick(/side[^0-9]{0,12}(\d+(?:\.\d+)?)/i, 15),
      rearFt: pick(/rear|back[^0-9]{0,12}(\d+(?:\.\d+)?)/i, 15),
      wellSepticFt: 50,
      wellAdvisoryFt: 100,
      septicStructFt: 20
    };
  }

  function _buildingPadBlend(x, y, structs) {
    if (!Array.isArray(structs) || !structs.length) return 1.0;
    let factor = 1.0;
    for (let i = 0; i < structs.length; i++) {
      const s = structs[i];
      if (!s) continue;
      // Structures store West (xFt) & North (yFt); GL X = -xFt, GL Y = yFt
      const sx = -Number(s.xFt !== undefined ? s.xFt : (s.x || 0));
      const sy = Number(s.yFt !== undefined ? s.yFt : (s.y || 0));
      const hw = Math.max(4, Number(s.widthFt || 24) * 0.5) + 4;
      const hl = Math.max(4, Number(s.lengthFt || 24) * 0.5) + 4;
      const dx = Math.max(0, Math.abs(x - sx) - hw);
      const dy = Math.max(0, Math.abs(y - sy) - hl);
      const dist = Math.hypot(dx, dy);
      if (dist <= 0.001) return 0.0;
      if (dist < 14) {
        const t = dist / 14;
        const smooth = t * t * (3 - 2 * t);
        if (smooth < factor) factor = smooth;
      }
    }
    return factor;
  }

  function evaluateTerrainElevationFt(x, y, prof, structs) {
    const px = Number(x) || 0;
    const py = Number(y) || 0;
    const pts = prof && Array.isArray(prof.elevationPoints) ? prof.elevationPoints : null;
    if (pts && pts.length >= 2) {
      let num = 0;
      let den = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!p || !Number.isFinite(Number(p.zFt))) continue;
        const d2 = (px - Number(p.x || 0)) ** 2 + (py - Number(p.y || 0)) ** 2;
        if (d2 < 0.01) return Number(p.zFt);
        const w = 1 / d2;
        num += w * Number(p.zFt);
        den += w;
      }
      if (den > 0) return num / den;
    }

    const lotW = Math.max(60, Number((prof && prof.lotWidthFt) || 200));
    const lotD = Math.max(60, Number((prof && prof.lotDepthFt) || 200));
    // Parcel spans GL X in [-lotW, 0] and GL Y in [0, lotD]
    const cx = -lotW * 0.5;
    const cy = lotD * 0.5;
    const nx = (px - cx) / (lotW * 0.5);
    const ny = (py - cy) / (lotD * 0.5);

    // Deterministic gentle rolling lot with a natural drainage swale sloping SE.
    const macroSlope = 2.8 + 1.9 * ny - 1.15 * nx;
    const gentleRoll = 1.15 * Math.sin(nx * 2.15 + 0.4) * Math.cos(ny * 1.85 - 0.3);
    const swaleDist = Math.abs(ny + 0.38 * nx - 0.12);
    const swaleCut = -1.45 * Math.exp(-(swaleDist * swaleDist) / 0.08);
    const rawZ = Math.max(0, macroSlope + gentleRoll + swaleCut);
    const blend = _buildingPadBlend(px, py, structs);
    return rawZ * blend;
  }

  function evaluateTerrainSlope(x, y, prof, structs) {
    const h = 2.0;
    const zFt = evaluateTerrainElevationFt(x, y, prof, structs);
    const zx1 = evaluateTerrainElevationFt(x + h, y, prof, structs);
    const zx0 = evaluateTerrainElevationFt(x - h, y, prof, structs);
    const zy1 = evaluateTerrainElevationFt(x, y + h, prof, structs);
    const zy0 = evaluateTerrainElevationFt(x, y - h, prof, structs);
    const gx = (zx1 - zx0) / (2 * h);
    const gy = (zy1 - zy0) / (2 * h);
    const mag = Math.hypot(gx, gy);
    const slopePct = mag * 100;
    const downX = mag > 1e-6 ? -gx / mag : 0;
    const downY = mag > 1e-6 ? -gy / mag : -1;
    return { zFt, gx, gy, slopePct, downX, downY };
  }

  function computeTerrainStats(prof, structs) {
    const lotW = Math.max(40, Number((prof && prof.lotWidthFt) || 200));
    const lotD = Math.max(40, Number((prof && prof.lotDepthFt) || 200));
    const gridN = 13;
    let minFt = Infinity;
    let maxFt = -Infinity;
    let maxSlopePct = 0;
    let sumSlope = 0;
    let highSlopeCells = 0;
    let count = 0;
    for (let iy = 0; iy < gridN; iy++) {
      const y = (iy / (gridN - 1)) * lotD;
      for (let ix = 0; ix < gridN; ix++) {
        const x = -lotW + (ix / (gridN - 1)) * lotW;
        const sl = evaluateTerrainSlope(x, y, prof, structs);
        if (sl.zFt < minFt) minFt = sl.zFt;
        if (sl.zFt > maxFt) maxFt = sl.zFt;
        if (sl.slopePct > maxSlopePct) maxSlopePct = sl.slopePct;
        if (sl.slopePct >= 10) highSlopeCells++;
        sumSlope += sl.slopePct;
        count++;
      }
    }
    if (!Number.isFinite(minFt)) minFt = 0;
    if (!Number.isFinite(maxFt)) maxFt = 0;
    return {
      minFt: Number(minFt.toFixed(2)),
      maxFt: Number(maxFt.toFixed(2)),
      reliefFt: Number((maxFt - minFt).toFixed(2)),
      maxSlopePct: Number(maxSlopePct.toFixed(1)),
      avgSlopePct: Number((count ? sumSlope / count : 0).toFixed(1)),
      highSlopeCells
    };
  }

  function buildSubdividedGroundMesh(xMin, xMax, yMin, yMax, prof, structs, enabled, gridN = 24) {
    if (!enabled) {
      const zFlat = -0.05;
      return {
        positions: new Float32Array([
          -xMin, yMin, zFlat, -xMax, yMin, zFlat, -xMax, yMax, zFlat,
          -xMin, yMin, zFlat, -xMax, yMax, zFlat, -xMin, yMax, zFlat
        ]),
        uvs: new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]),
        vertexCount: 6
      };
    }
    const n = Math.max(4, Math.min(48, Math.floor(gridN || 24)));
    const vertCount = n * n * 6;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const dx = xMax - xMin;
    const dy = yMax - yMin;

    const elevAt = (wx, wy) => evaluateTerrainElevationFt(-wx, wy, prof, structs) - 0.05;
    let pOff = 0;
    let uOff = 0;
    const emit = (wx, wy, u, v) => {
      positions[pOff++] = -wx;
      positions[pOff++] = wy;
      positions[pOff++] = elevAt(wx, wy);
      uvs[uOff++] = u;
      uvs[uOff++] = v;
    };

    for (let j = 0; j < n; j++) {
      const v0 = j / n;
      const v1 = (j + 1) / n;
      const y0 = yMin + v0 * dy;
      const y1 = yMin + v1 * dy;
      for (let i = 0; i < n; i++) {
        const u0 = i / n;
        const u1 = (i + 1) / n;
        const x0 = xMin + u0 * dx;
        const x1 = xMin + u1 * dx;
        emit(x0, y0, u0, 1 - v0);
        emit(x1, y0, u1, 1 - v0);
        emit(x1, y1, u1, 1 - v1);
        emit(x0, y0, u0, 1 - v0);
        emit(x1, y1, u1, 1 - v1);
        emit(x0, y1, u0, 1 - v1);
      }
    }
    return { positions, uvs, vertexCount: vertCount };
  }

  function extractContourSegments(xMin, xMax, yMin, yMax, prof, structs, intervalFt = 2.0, gridN = 18) {
    const n = Math.max(6, Math.min(36, Math.floor(gridN || 18)));
    const step = Math.max(0.5, Number(intervalFt) || 2.0);
    const grid = [];
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let j = 0; j <= n; j++) {
      const row = [];
      const y = yMin + (j / n) * (yMax - yMin);
      for (let i = 0; i <= n; i++) {
        const x = xMin + (i / n) * (xMax - xMin);
        const z = evaluateTerrainElevationFt(x, y, prof, structs);
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
        row.push({ x, y, z });
      }
      grid.push(row);
    }
    const startLvl = Math.ceil(minZ / step) * step;
    const endLvl = Math.floor(maxZ / step) * step;
    const segs = [];
    const interp = (a, b, lvl) => {
      const d = b.z - a.z;
      const t = Math.abs(d) > 1e-6 ? (lvl - a.z) / d : 0.5;
      return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: lvl };
    };
    for (let lvl = startLvl; lvl <= endLvl + 1e-6; lvl += step) {
      if (lvl <= 0.1) continue;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const p0 = grid[j][i];
          const p1 = grid[j][i + 1];
          const p2 = grid[j + 1][i + 1];
          const p3 = grid[j + 1][i];
          const edges = [];
          const check = (a, b) => {
            if ((a.z < lvl && b.z >= lvl) || (a.z >= lvl && b.z < lvl)) {
              edges.push(interp(a, b, lvl));
            }
          };
          check(p0, p1);
          check(p1, p2);
          check(p2, p3);
          check(p3, p0);
          if (edges.length >= 2) {
            segs.push({
              elevFt: Number(lvl.toFixed(1)),
              x1: edges[0].x, y1: edges[0].y, z1: edges[0].z,
              x2: edges[1].x, y2: edges[1].y, z2: edges[1].z
            });
          }
          if (edges.length === 4) {
            segs.push({
              elevFt: Number(lvl.toFixed(1)),
              x1: edges[2].x, y1: edges[2].y, z1: edges[2].z,
              x2: edges[3].x, y2: edges[3].y, z2: edges[3].z
            });
          }
        }
      }
    }
    return segs;
  }

  function _resolveFeatureXY(f) {
    if (!f) return null;
    if (Number.isFinite(Number(f.xFt)) && Number.isFinite(Number(f.yFt))) {
      return { x: -Number(f.xFt), y: Number(f.yFt) };
    }
    if (Number.isFinite(Number(f.x)) && Number.isFinite(Number(f.y))) {
      return { x: -Number(f.x), y: Number(f.y) };
    }
    return null;
  }

  function _toGLPair(pt) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const w = Number(pt[0]);
      const n = Number(pt[1]);
      return Number.isFinite(w) && Number.isFinite(n) ? [-w, n] : null;
    }
    if (pt && typeof pt === "object") {
      if (pt.w !== undefined || pt.n !== undefined) {
        const w = Number(pt.w || 0);
        const n = Number(pt.n || 0);
        return Number.isFinite(w) && Number.isFinite(n) ? [-w, n] : null;
      }
      if (pt.westFt !== undefined || pt.northFt !== undefined) {
        const w = Number(pt.westFt || 0);
        const n = Number(pt.northFt || 0);
        return Number.isFinite(w) && Number.isFinite(n) ? [-w, n] : null;
      }
      if (pt.x !== undefined && pt.y !== undefined) {
        const gx = Number(pt.x);
        const gy = Number(pt.y);
        return Number.isFinite(gx) && Number.isFinite(gy) ? [gx, gy] : null;
      }
    }
    return null;
  }

  function polygonSignedAreaGL(ring) {
    if (!Array.isArray(ring) || ring.length < 3) return 0;
    let sum2 = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      sum2 += a[0] * b[1] - b[0] * a[1];
    }
    return 0.5 * sum2;
  }

  function _cleanPolygonRingGL(rawPts) {
    if (!Array.isArray(rawPts)) return [];
    const dedup = [];
    for (let i = 0; i < rawPts.length; i++) {
      const p = _toGLPair(rawPts[i]);
      if (!p) continue;
      if (!dedup.length || Math.hypot(p[0] - dedup[dedup.length - 1][0], p[1] - dedup[dedup.length - 1][1]) >= 0.05) {
        dedup.push(p);
      }
    }
    while (dedup.length > 1 && Math.hypot(dedup[dedup.length - 1][0] - dedup[0][0], dedup[dedup.length - 1][1] - dedup[0][1]) < 0.05) {
      dedup.pop();
    }
    if (dedup.length < 3) return [];

    // Collapse strictly collinear consecutive segments so offset normals never divide by zero
    const cleaned = [];
    const n = dedup.length;
    for (let i = 0; i < n; i++) {
      const prev = dedup[(i - 1 + n) % n];
      const cur = dedup[i];
      const next = dedup[(i + 1) % n];
      const ux = cur[0] - prev[0], uy = cur[1] - prev[1];
      const vx = next[0] - cur[0], vy = next[1] - cur[1];
      const l1 = Math.hypot(ux, uy), l2 = Math.hypot(vx, vy);
      if (l1 < 0.05 || l2 < 0.05) continue;
      const cross = ux * vy - uy * vx;
      const dot = ux * vx + uy * vy;
      if (Math.abs(cross) <= 1e-4 * l1 * l2 && dot > 0) continue;
      cleaned.push(cur);
    }
    if (cleaned.length < 3) return [];
    if (polygonSignedAreaGL(cleaned) < 0) cleaned.reverse();
    return cleaned;
  }

  function resolveParcelPolygonGL(prof, siteFeats) {
    const lotW = Math.max(40, Number((prof && prof.lotWidthFt) || 200));
    const lotD = Math.max(40, Number((prof && prof.lotDepthFt) || 200));
    const listFeats = Array.isArray(siteFeats) ? siteFeats : [];

    let chosenRaw = null;
    const deedMain = listFeats.find((f) => f && f.id === "DEED-BOUNDARY-MAIN" && Array.isArray(f.points) && f.points.length >= 3);
    if (deedMain) {
      chosenRaw = deedMain.points;
    } else {
      let bestArea = 0;
      listFeats.forEach((f) => {
        if (!f || !Array.isArray(f.points) || f.points.length < 3) return;
        const label = `${f.kind || ""} ${f.name || ""}`;
        if (!/boundary|parcel|deed|legal|\blot\b/i.test(label)) return;
        const cand = _cleanPolygonRingGL(f.points);
        const area = Math.abs(polygonSignedAreaGL(cand));
        if (cand.length >= 3 && area > bestArea) {
          bestArea = area;
          chosenRaw = f.points;
        }
      });
    }
    if (!chosenRaw && prof && Array.isArray(prof.parcelPolygon) && prof.parcelPolygon.length >= 3) {
      chosenRaw = prof.parcelPolygon;
    }

    if (chosenRaw) {
      const cleaned = _cleanPolygonRingGL(chosenRaw);
      const area = Math.abs(polygonSignedAreaGL(cleaned));
      if (cleaned.length >= 3 && area >= 25) {
        return { polygon: cleaned, hasCustomPolygon: true, areaSqFt: area };
      }
    }

    const rect = [[-lotW, 0], [0, 0], [0, lotD], [-lotW, lotD]];
    return { polygon: rect, hasCustomPolygon: false, areaSqFt: lotW * lotD };
  }

  function computeInsetSetbackPolygonGL(parcelPolygon, cfg) {
    const raw = Array.isArray(parcelPolygon) ? parcelPolygon.slice() : [];
    if (raw.length < 3) return { polygon: [], edgeSpecs: [], areaSqFt: 0 };
    const ring = polygonSignedAreaGL(raw) < 0 ? raw.slice().reverse() : raw.slice();
    const frontFt = Math.max(0, Number((cfg && cfg.frontFt) !== undefined ? cfg.frontFt : 30));
    const sideFt = Math.max(0, Number((cfg && cfg.sideFt) !== undefined ? cfg.sideFt : 15));
    const rearFt = Math.max(0, Number((cfg && cfg.rearFt) !== undefined ? cfg.rearFt : 15));

    const edgeSpecs = [];
    for (let i = 0; i < ring.length; i++) {
      const p0 = ring[i];
      const p1 = ring[(i + 1) % ring.length];
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      const tx = dx / len;
      const ty = dy / len;
      const outX = ty;
      const outY = -tx;
      const inX = -ty;
      const inY = tx;
      let role = "side";
      let setbackFt = sideFt;
      if (outY >= Math.abs(outX) - 1e-6) {
        role = "front";
        setbackFt = frontFt;
      } else if (outY <= -Math.abs(outX) + 1e-6) {
        role = "rear";
        setbackFt = rearFt;
      }
      edgeSpecs.push({
        p0,
        p1,
        tx,
        ty,
        inX,
        inY,
        outX,
        outY,
        role,
        setbackFt,
        qx: p0[0] + setbackFt * inX,
        qy: p0[1] + setbackFt * inY,
        qEndX: p1[0] + setbackFt * inX,
        qEndY: p1[1] + setbackFt * inY
      });
    }
    if (edgeSpecs.length < 3) return { polygon: [], edgeSpecs, areaSqFt: 0 };

    let isConvex = true;
    for (let i = 0; i < edgeSpecs.length; i++) {
      const ePrev = edgeSpecs[(i - 1 + edgeSpecs.length) % edgeSpecs.length];
      const eCur = edgeSpecs[i];
      if (ePrev.tx * eCur.ty - ePrev.ty * eCur.tx < -1e-4) {
        isConvex = false;
        break;
      }
    }

    const dedupTiny = (pts) => {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= 0.03) {
          out.push([Number(p[0].toFixed(4)), Number(p[1].toFixed(4))]);
        }
      }
      while (out.length > 1 && Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < 0.03) {
        out.pop();
      }
      return out;
    };

    if (isConvex) {
      let clipped = ring.slice();
      for (let i = 0; i < edgeSpecs.length && clipped.length >= 3; i++) {
        const e = edgeSpecs[i];
        const next = [];
        const dist = (p) => (p[0] - e.qx) * e.inX + (p[1] - e.qy) * e.inY;
        for (let j = 0; j < clipped.length; j++) {
          const cur = clipped[j];
          const prev = clipped[(j - 1 + clipped.length) % clipped.length];
          const dCur = dist(cur);
          const dPrev = dist(prev);
          const curIn = dCur >= -1e-7;
          const prevIn = dPrev >= -1e-7;
          if (curIn !== prevIn) {
            const denom = dPrev - dCur;
            const t = Math.abs(denom) > 1e-12 ? dPrev / denom : 0.5;
            next.push([prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])]);
          }
          if (curIn) next.push(cur);
        }
        clipped = dedupTiny(next);
      }
      const area = polygonSignedAreaGL(clipped);
      if (clipped.length < 3 || area <= 1) return { polygon: [], edgeSpecs, areaSqFt: 0 };
      return { polygon: clipped, edgeSpecs, areaSqFt: area };
    }

    // Non-convex (L-shape / flag parcel) offset line intersection with collapsed-edge pruning
    let active = edgeSpecs.slice();
    let insetPts = [];
    for (let pass = 0; pass < edgeSpecs.length; pass++) {
      if (active.length < 3) { insetPts = []; break; }
      const m = active.length;
      const cand = [];
      for (let i = 0; i < m; i++) {
        const ePrev = active[(i - 1 + m) % m];
        const eCur = active[i];
        const cross = ePrev.tx * eCur.ty - ePrev.ty * eCur.tx;
        let ix, iy;
        if (Math.abs(cross) < 1e-5) {
          ix = 0.5 * (ePrev.qEndX + eCur.qx);
          iy = 0.5 * (ePrev.qEndY + eCur.qy);
        } else {
          const s = ((eCur.qx - ePrev.qx) * eCur.ty - (eCur.qy - ePrev.qy) * eCur.tx) / cross;
          ix = ePrev.qx + s * ePrev.tx;
          iy = ePrev.qy + s * ePrev.ty;
          const vx = eCur.p0[0], vy = eCur.p0[1];
          const maxMiter = 3.0 * Math.max(1, ePrev.setbackFt, eCur.setbackFt);
          const md = Math.hypot(ix - vx, iy - vy);
          if (cross > 0 && md > maxMiter) {
            const k = maxMiter / md;
            ix = vx + (ix - vx) * k;
            iy = vy + (iy - vy) * k;
          }
        }
        cand.push([ix, iy]);
      }
      let worstIdx = -1;
      let worstDot = -0.25;
      if (m > 3) {
        for (let i = 0; i < m; i++) {
          const a = cand[i];
          const b = cand[(i + 1) % m];
          const eCur = active[i];
          const proj = (b[0] - a[0]) * eCur.tx + (b[1] - a[1]) * eCur.ty;
          if (proj < worstDot) {
            worstDot = proj;
            worstIdx = i;
          }
        }
      }
      if (worstIdx >= 0) {
        active.splice(worstIdx, 1);
      } else {
        insetPts = dedupTiny(cand);
        break;
      }
    }
    const area = polygonSignedAreaGL(insetPts);
    if (insetPts.length < 3 || area <= 1) return { polygon: [], edgeSpecs, areaSqFt: 0 };
    return { polygon: insetPts, edgeSpecs, areaSqFt: area };
  }

  function _pointToSegmentDistGL(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-10) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function isPointInOrOnPolygonGL(pt, poly, tol = 0.08) {
    if (!pt || !Array.isArray(poly) || poly.length < 3) return false;
    const px = pt[0], py = pt[1];
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      if (_pointToSegmentDistGL(px, py, xj, yj, xi, yi) <= tol) return true;
      const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function _segmentsProperlyCrossGL(a1, a2, b1, b2) {
    const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const o1 = orient(a1, a2, b1);
    const o2 = orient(a1, a2, b2);
    const o3 = orient(b1, b2, a1);
    const o4 = orient(b1, b2, a2);
    const eps = 1e-4;
    return ((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
           ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps));
  }

  function getStructureFootprintCornersGL(s) {
    const wxCenter = Number(s && s.xFt !== undefined ? s.xFt : ((s && s.x) || 0));
    const nyCenter = Number(s && s.yFt !== undefined ? s.yFt : ((s && s.y) || 0));
    const hw = Math.max(2, Number((s && s.widthFt) || 24) * 0.5);
    const hl = Math.max(2, Number((s && s.lengthFt) || 24) * 0.5);
    const rad = (Number((s && s.rotDeg) || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const xf = (lx, ly) => [
      -(wxCenter + lx * cos - ly * sin),
      nyCenter + lx * sin + ly * cos
    ];
    return [xf(-hw, -hl), xf(hw, -hl), xf(hw, hl), xf(-hw, hl)];
  }

  function _isFootprintInsideSetbackPolygonGL(corners, centerPt, setbackPoly) {
    if (!Array.isArray(setbackPoly) || setbackPoly.length < 3) return false;
    if (!isPointInOrOnPolygonGL(centerPt, setbackPoly, 0.08)) return false;
    for (let i = 0; i < corners.length; i++) {
      if (!isPointInOrOnPolygonGL(corners[i], setbackPoly, 0.08)) return false;
    }
    for (let i = 0; i < corners.length; i++) {
      const a1 = corners[i];
      const a2 = corners[(i + 1) % corners.length];
      for (let j = 0; j < setbackPoly.length; j++) {
        const b1 = setbackPoly[j];
        const b2 = setbackPoly[(j + 1) % setbackPoly.length];
        if (_segmentsProperlyCrossGL(a1, a2, b1, b2)) return false;
      }
    }
    return true;
  }

  function evaluateSetbackAndBufferConflicts(prof, structs, siteFeats) {
    const cfg = parseSetbackConfig(prof);
    const parcelInfo = resolveParcelPolygonGL(prof, siteFeats);
    const parcelPolygon = parcelInfo.polygon;
    const insetInfo = computeInsetSetbackPolygonGL(parcelPolygon, cfg);
    const setbackPolygon = insetInfo.polygon;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    setbackPolygon.forEach(([gx, gy]) => {
      if (gx < minX) minX = gx;
      if (gx > maxX) maxX = gx;
      if (gy < minY) minY = gy;
      if (gy > maxY) maxY = gy;
    });
    if (!Number.isFinite(minX)) {
      const lotW = Math.max(40, Number((prof && prof.lotWidthFt) || 200));
      const lotD = Math.max(40, Number((prof && prof.lotDepthFt) || 200));
      minX = -lotW + cfg.sideFt;
      maxX = -cfg.sideFt;
      minY = cfg.rearFt;
      maxY = lotD - cfg.frontFt;
    }
    const setbackBox = { minX, maxX, minY, maxY };

    const listFeats = Array.isArray(siteFeats) ? siteFeats : [];
    const wells = [];
    const septics = [];
    listFeats.forEach((f) => {
      const nm = String((f && f.name) || "").toLowerCase();
      const kd = String((f && f.kind) || "").toLowerCase();
      const pt = _resolveFeatureXY(f);
      if (!pt) return;
      const isWell = /\bwell\b|wellhead/.test(nm) || (!/septic|leach|drainfield/.test(nm) && /\bwell\b/.test(kd) && !/septic/.test(kd));
      const isSeptic = /septic|leach|drainfield/.test(nm) || (!/\bwell\b|wellhead/.test(nm) && /septic|leach|drainfield/.test(kd) && !/\bwell\b/.test(kd));
      if (isWell) wells.push({ name: f.name || "Well", x: pt.x, y: pt.y });
      if (isSeptic) septics.push({ name: f.name || "Septic", x: pt.x, y: pt.y });
    });

    const conflicts = [];
    const listStructs = Array.isArray(structs) ? structs : [];
    listStructs.forEach((s) => {
      if (!s) return;
      const sx = -Number(s.xFt !== undefined ? s.xFt : (s.x || 0));
      const sy = Number(s.yFt !== undefined ? s.yFt : (s.y || 0));
      const sw = Math.max(4, Number(s.widthFt || 24) * 0.5);
      const sl = Math.max(4, Number(s.lengthFt || 24) * 0.5);
      const corners = getStructureFootprintCornersGL(s);
      if (!_isFootprintInsideSetbackPolygonGL(corners, [sx, sy], setbackPolygon)) {
        conflicts.push({
          severity: "WARN",
          kind: "setback",
          message: `${s.name || "Building"} crosses property setback`,
          x: sx,
          y: sy
        });
      }
      septics.forEach((sp) => {
        const edgeDx = Math.max(0, Math.abs(sp.x - sx) - sw);
        const edgeDy = Math.max(0, Math.abs(sp.y - sy) - sl);
        const d = Math.hypot(edgeDx, edgeDy);
        if (d < cfg.septicStructFt) {
          conflicts.push({
            severity: "WARN",
            kind: "septic-structure",
            message: `${s.name || "Building"} is ${d.toFixed(0)}' from ${sp.name} (min ${cfg.septicStructFt}')`,
            x: sp.x,
            y: sp.y
          });
        }
      });
    });

    wells.forEach((w) => {
      septics.forEach((sp) => {
        const d = Math.hypot(w.x - sp.x, w.y - sp.y);
        if (d < cfg.wellSepticFt) {
          conflicts.push({
            severity: "ERROR",
            kind: "well-septic",
            message: `${w.name} is ${d.toFixed(0)}' from ${sp.name} (min ${cfg.wellSepticFt}')`,
            x: 0.5 * (w.x + sp.x),
            y: 0.5 * (w.y + sp.y)
          });
        }
      });
    });

    return {
      conflicts,
      setbackBox,
      parcelPolygon,
      setbackPolygon,
      hasCustomPolygon: parcelInfo.hasCustomPolygon,
      parcelAreaSqFt: parcelInfo.areaSqFt,
      buildableAreaSqFt: insetInfo.areaSqFt,
      edgeSpecs: insetInfo.edgeSpecs,
      cfg,
      wells,
      septics
    };
  }

  function _drawProjectedRing(ctx, projectPt2D, cx, cy, radius, color, dash, prof, structs, elevEnabled) {
    const segs = 32;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const wx = cx + Math.cos(a) * radius;
      const wy = cy + Math.sin(a) * radius;
      const z = elevEnabled ? evaluateTerrainElevationFt(wx, wy, prof, structs) + 0.25 : 0.25;
      const p = projectPt2D(wx, wy, z);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
    }
    if (started) ctx.stroke();
    ctx.restore();
  }

  function refreshTerrainHydroSummaryUI() {
    if (typeof document === "undefined") return;
    const el = document.getElementById("terrain-hydro-summary");
    if (!el) return;
    const r = _thRoot();
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : null;
    const structs = Array.isArray(r.__activePropertyStructures) ? r.__activePropertyStructures : [];
    const feats = Array.isArray(r.__activePropertySiteFeatures) ? r.__activePropertySiteFeatures : [];
    const stats = computeTerrainStats(prof, structs);
    const sb = evaluateSetbackAndBufferConflicts(prof, structs, feats);
    const cTxt = sb.conflicts.length === 0 ? "0 setback alerts" : `${sb.conflicts.length} setback alert${sb.conflicts.length === 1 ? "" : "s"}`;
    el.textContent = `Relief: ${stats.reliefFt}' · Max slope: ${stats.maxSlopePct}% · ${sb.wells.length} well / ${sb.septics.length} septic · ${cTxt}`;
  }

  function drawTerrainAndSetbacksHUD(ctx, projectPt2D, prof, structs, siteFeats, st, W, H) {
    if (!ctx || typeof projectPt2D !== "function" || !st) return 0;
    const layers = st.layers || {};
    const wantContours = Boolean(st.terrain3D || st.gisLens === "topo" || layers.contours);
    const wantRunoff = Boolean(st.layers && (st.layers.runoff || st.gisLens === "topo"));
    const wantSetbacks = Boolean(layers.setbacks);
    if (!wantContours && !wantRunoff && !wantSetbacks) return 0;

    const lotW = Math.max(40, Number((prof && prof.lotWidthFt) || 200));
    const lotD = Math.max(40, Number((prof && prof.lotDepthFt) || 200));
    const elevOn = Boolean(st.terrain3D);
    let drawn = 0;

    if (wantContours) {
      const segs = extractContourSegments(-lotW, 0, 0, lotD, prof, structs, 2.0, 16);
      ctx.save();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.65)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      const labeled = new Set();
      segs.forEach((sg) => {
        const z1 = elevOn ? sg.z1 + 0.18 : 0.18;
        const z2 = elevOn ? sg.z2 + 0.18 : 0.18;
        const p1 = projectPt2D(sg.x1, sg.y1, z1);
        const p2 = projectPt2D(sg.x2, sg.y2, z2);
        if (!p1 || !p2) return;
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        drawn++;
      });
      ctx.stroke();

      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      segs.forEach((sg) => {
        if (labeled.has(sg.elevFt)) return;
        const p = projectPt2D(0.5 * (sg.x1 + sg.x2), 0.5 * (sg.y1 + sg.y2), elevOn ? sg.z1 + 0.25 : 0.25);
        if (!p || p.x < 30 || p.x > W - 30 || p.y < 30 || p.y > H - 30) return;
        labeled.add(sg.elevFt);
        const lbl = `+${sg.elevFt}'`;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(p.x - 16, p.y - 8, 32, 15);
        ctx.fillStyle = "#5eead4";
        ctx.fillText(lbl, p.x, p.y);
      });
      ctx.restore();
    }

    if (wantRunoff) {
      const gn = 9;
      ctx.save();
      ctx.lineWidth = 1.6;
      for (let j = 1; j < gn; j++) {
        const y = (j / gn) * lotD;
        for (let i = 1; i < gn; i++) {
          const x = -lotW + (i / gn) * lotW;
          const sl = evaluateTerrainSlope(x, y, prof, structs);
          if (sl.slopePct < 0.8) continue;
          const len = Math.min(14, 5 + sl.slopePct * 0.65);
          const z0 = elevOn ? sl.zFt + 0.28 : 0.28;
          const x2 = x + sl.downX * len;
          const y2 = y + sl.downY * len;
          const z2 = elevOn ? evaluateTerrainElevationFt(x2, y2, prof, structs) + 0.28 : 0.28;
          const p0 = projectPt2D(x, y, z0);
          const p1 = projectPt2D(x2, y2, z2);
          if (!p0 || !p1) continue;
          const steep = sl.slopePct >= 10;
          ctx.strokeStyle = steep ? "rgba(251, 146, 60, 0.9)" : "rgba(56, 189, 248, 0.8)";
          ctx.fillStyle = steep ? "#fb923c" : "#38bdf8";
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p1.x - 6 * Math.cos(ang - 0.5), p1.y - 6 * Math.sin(ang - 0.5));
          ctx.lineTo(p1.x - 6 * Math.cos(ang + 0.5), p1.y - 6 * Math.sin(ang + 0.5));
          ctx.closePath();
          ctx.fill();
          drawn++;
        }
      }
      ctx.restore();
    }

    if (wantSetbacks) {
      const sb = evaluateSetbackAndBufferConflicts(prof, structs, siteFeats);
      const poly = Array.isArray(sb.setbackPolygon) ? sb.setbackPolygon : [];
      if (poly.length >= 3) {
        const sampleEdgePts = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i];
          const b = poly[(i + 1) % poly.length];
          const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const steps = elevOn ? Math.max(1, Math.min(16, Math.ceil(segLen / 24))) : 1;
          for (let k = 0; k < steps; k++) {
            const t = k / steps;
            sampleEdgePts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          }
        }
        const pts = sampleEdgePts.map(([cx, cy]) => projectPt2D(cx, cy, elevOn ? evaluateTerrainElevationFt(cx, cy, prof, structs) + 0.25 : 0.25));
        if (pts.filter(Boolean).length >= 3) {
          ctx.save();
          ctx.strokeStyle = "rgba(250, 204, 21, 0.9)";
          ctx.lineWidth = 1.75;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          let started = false;
          pts.forEach((p) => {
            if (!p) return;
            if (!started) { ctx.moveTo(p.x, p.y); started = true; }
            else ctx.lineTo(p.x, p.y);
          });
          if (started) {
            ctx.closePath();
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.restore();
          drawn++;
        }
      }
      sb.wells.forEach((w) => {
        _drawProjectedRing(ctx, projectPt2D, w.x, w.y, sb.cfg.wellSepticFt, "rgba(239, 68, 68, 0.85)", [6, 4], prof, structs, elevOn);
        _drawProjectedRing(ctx, projectPt2D, w.x, w.y, sb.cfg.wellAdvisoryFt, "rgba(56, 189, 248, 0.55)", [4, 6], prof, structs, elevOn);
        drawn += 2;
      });
      sb.septics.forEach((sp) => {
        _drawProjectedRing(ctx, projectPt2D, sp.x, sp.y, sb.cfg.wellSepticFt, "rgba(16, 185, 129, 0.8)", [6, 4], prof, structs, elevOn);
        drawn++;
      });
      sb.conflicts.forEach((c) => {
        const z = elevOn ? evaluateTerrainElevationFt(c.x, c.y, prof, structs) + 2.5 : 2.5;
        const p = projectPt2D(c.x, c.y, z);
        if (!p || p.x < 24 || p.x > W - 24 || p.y < 24 || p.y > H - 24) return;
        ctx.save();
        ctx.font = "700 10px system-ui, sans-serif";
        const tw = ctx.measureText(c.message).width + 12;
        ctx.fillStyle = c.severity === "ERROR" ? "rgba(185, 28, 28, 0.92)" : "rgba(180, 83, 9, 0.92)";
        ctx.fillRect(p.x - tw * 0.5, p.y - 10, tw, 18);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.message, p.x, p.y - 1);
        ctx.restore();
      });
    }
    return drawn;
  }

  const api = {
    parseSetbackConfig,
    polygonSignedAreaGL,
    resolveParcelPolygonGL,
    computeInsetSetbackPolygonGL,
    isPointInOrOnPolygonGL,
    getStructureFootprintCornersGL,
    evaluateTerrainElevationFt,
    evaluateTerrainSlope,
    computeTerrainStats,
    buildSubdividedGroundMesh,
    extractContourSegments,
    evaluateSetbackAndBufferConflicts,
    refreshTerrainHydroSummaryUI,
    drawTerrainAndSetbacksHUD
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcTerrainHydroApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcTerrainHydroApi = api;
  }
})();
