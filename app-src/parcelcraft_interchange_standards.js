// =========================================================================
// PARCELCRAFT v7.6.0 — INTERCHANGE, SAFETY & ARCHIVAL STANDARDS ENGINE
// Implements:
//   ST-0005: Immutable Structure UUIDs, Cascading Renames, Legacy Aliases &
//            1-Click Directional Building Numbering (S->N, N->S, W->E, E->W)
//   ST-0006: WGS84 Ellipsoidal Local-Tangent-Plane Projection & Round-Trip
//            GeoJSON (RFC 7946) / OGC KML 2.2 / GPX 1.1 Exports
//   ST-0007: APWA 811 Uniform Utility Color Code & ASCE 38-22 Quality Levels
//   ST-0008: Khronos glTF 2.0 (.glb), Wavefront (.obj) & Full-Site NCS (.dxf)
//   ST-0009: RFC 5545 iCalendar (.ics), CSI MasterFormat Trade Tags &
//            Guided Two-Way CSV Import Assistant (Expenses, Equipment, Bids)
//   ST-0010: JSON Schema (2020-12) Reference & Portable .zip Archive Fallback
// =========================================================================

(function () {
  "use strict";

  const PARCELCRAFT_BUNDLE_SCHEMA_URI = "https://parcelcraft.app/schemas/parcelcraft-property-bundle-2026-12.schema.json";

  function _isRoot() {
    if (typeof window !== "undefined" && typeof globalThis !== "undefined" && window !== globalThis && typeof Proxy === "function") {
      return new Proxy(window, {
        get(target, prop) {
          return prop in target ? target[prop] : globalThis[prop];
        },
        set(target, prop, val) {
          target[prop] = val;
          globalThis[prop] = val;
          return true;
        }
      });
    }
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function _isEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  function _xmlEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;"
    }[ch]));
  }

  function _uint8ToBase64(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if (typeof Buffer !== "undefined" && typeof Buffer.from === "function") {
      return Buffer.from(u8).toString("base64");
    }
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + chunk)));
    }
    return typeof btoa === "function" ? btoa(bin) : "";
  }

  function _base64ToUint8(b64) {
    const raw = String(b64 || "").includes(";base64,") ? String(b64).split(";base64,")[1] : String(b64 || "");
    const clean = raw.replace(/\s+/g, "");
    if (typeof Buffer !== "undefined" && typeof Buffer.from === "function") {
      return new Uint8Array(Buffer.from(clean, "base64"));
    }
    if (typeof atob === "function") {
      const bin = atob(clean);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(0);
  }

  function triggerBinaryDownload(filename, uint8Bytes, mimeType, subfolder) {
    const root = _isRoot();
    const u8 = uint8Bytes instanceof Uint8Array ? uint8Bytes : new Uint8Array(uint8Bytes || []);
    if (typeof root.__desktopExportBinary === "function") {
      return root.__desktopExportBinary(filename, _uint8ToBase64(u8), subfolder || "Exports");
    }
    if (typeof Blob !== "undefined" && typeof URL !== "undefined" && typeof document !== "undefined" && document.body) {
      const blob = new Blob([u8], { type: mimeType || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1000);
    }
    return Promise.resolve({ relPath: filename, bytes: u8.length });
  }

  // =========================================================================
  // 1. ST-0005: STRUCTURE UUIDs, CASCADING RENAMES & DIRECTIONAL RENUMBERING
  // =========================================================================
  let _uuidSeq = 0;
  function generateStructureUuid(seedHint) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" && !seedHint) {
      return crypto.randomUUID();
    }
    const seedStr = `${String(seedHint || "struct")}-${Date.now()}-${++_uuidSeq}`;
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x01000193 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      const c = seedStr.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i * 17), 0x85ebca6b) >>> 0;
    }
    const hex = (n, len) => (n >>> 0).toString(16).padStart(len, "0").slice(0, len);
    const t = Date.now() >>> 0;
    return `${hex(h1, 8)}-${hex(t, 4)}-4${hex(h2, 3)}-a${hex(h1 ^ h2, 3)}-${hex(t ^ h1, 6)}${hex(h2 ^ _uuidSeq, 6)}`;
  }

  function deterministicUuidFromLegacyId(idStr) {
    const s = String(idStr || "STR-DEFAULT");
    let a = 0x9e3779b9 >>> 0;
    let b = 0x85ebca6b >>> 0;
    let c = 0xc2b2ae35 >>> 0;
    let d = 0x27d4eb2f >>> 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      a = Math.imul(a ^ ch, 0x01000193) >>> 0;
      b = Math.imul(b ^ (ch + i), 0x85ebca6b) >>> 0;
      c = Math.imul(c ^ (ch * 31), 0xc2b2ae35) >>> 0;
      d = Math.imul(d ^ (ch + 97), 0x27d4eb2f) >>> 0;
    }
    const hx = (n, l) => (n >>> 0).toString(16).padStart(l, "0").slice(0, l);
    return `${hx(a, 8)}-${hx(b, 4)}-4${hx(c, 3)}-9${hx(d, 3)}-${hx(a ^ c, 6)}${hx(b ^ d, 6)}`;
  }

  function ensureStructureRecordUuid(st, idx = 0) {
    if (!st || typeof st !== "object") return st;
    const id = String(st.id || `STR-${idx + 1}`).trim();
    const existingUuid = String(st.uuid || "").trim();
    const uuid = existingUuid.length >= 16 ? existingUuid : deterministicUuidFromLegacyId(id);
    const code = String(st.code || id).trim() || id;
    const bNumRaw = st.buildingNumber !== undefined && st.buildingNumber !== null && st.buildingNumber !== ""
      ? Number(st.buildingNumber)
      : null;
    const buildingNumber = Number.isFinite(bNumRaw) && bNumRaw >= 0 ? Math.round(bNumRaw) : null;
    const formerCodes = Array.isArray(st.formerCodes)
      ? Array.from(new Set(st.formerCodes.map((x) => String(x || "").trim()).filter((x) => x && x.toUpperCase() !== code.toUpperCase())))
      : [];
    return {
      ...st,
      id,
      uuid,
      code,
      buildingNumber,
      formerCodes
    };
  }

  function normalizeStructuresWithUuids(list) {
    if (!Array.isArray(list)) return [];
    return list.map((s, idx) => ensureStructureRecordUuid(s, idx));
  }

  function resolveStructureByRef(ref, structuresInput) {
    const q = String(ref || "").trim();
    if (!q) return null;
    const qu = q.toUpperCase();
    const root = _isRoot();
    const list = normalizeStructuresWithUuids(
      Array.isArray(structuresInput)
        ? structuresInput
        : (typeof root.getPropertyStructuresList === "function" ? root.getPropertyStructuresList() : [])
    );
    return (
      list.find((s) => s.uuid.toUpperCase() === qu) ||
      list.find((s) => s.id.toUpperCase() === qu) ||
      list.find((s) => s.code.toUpperCase() === qu) ||
      list.find((s) => Array.isArray(s.formerCodes) && s.formerCodes.some((fc) => fc.toUpperCase() === qu)) ||
      null
    );
  }

  function _replaceTokenExact(str, oldCode, newCode) {
    if (!str || !oldCode || !newCode || oldCode === newCode) return str;
    const escaped = String(oldCode).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(^|[^A-Za-z0-9_-])${escaped}(?=$|[^A-Za-z0-9_-])`, "gi");
    return String(str).replace(rx, (_, pre) => `${pre}${newCode}`);
  }

  function _isPrimaryResidenceStructure(s) {
    if (!s) return false;
    const cat = String(s.category || "").toLowerCase();
    const nm = String(s.name || "").toLowerCase();
    const cd = String(s.code || "").toUpperCase();
    return cat === "residence" || /\b(main\s+house|main\s+residence|primary\s+residence|farmhouse|homestead\s+house)\b/i.test(nm) || cd === "MAIN" || cd === "HSE-01" || cd === "STR-00";
  }

  function previewDirectionalBuildingRenumber(structuresInput, opts = {}) {
    const list = normalizeStructuresWithUuids(structuresInput || []);
    const direction = ["S2N", "N2S", "W2E", "E2W"].includes(opts.direction) ? opts.direction : "S2N";
    const residenceMode = ["HSE-01", "STR-00", "INCLUDE"].includes(opts.residenceMode) ? opts.residenceMode : "HSE-01";

    let primary = null;
    if (residenceMode !== "INCLUDE") {
      primary = list.find((s) => opts.residenceId ? s.id === opts.residenceId : _isPrimaryResidenceStructure(s)) || null;
    }

    const sortable = list.filter((s) => !primary || s.uuid !== primary.uuid).slice();
    sortable.sort((a, b) => {
      const ax = Number(a.xFt || 0);
      const bx = Number(b.xFt || 0);
      const ay = Number(a.yFt || 0);
      const by = Number(b.yFt || 0);
      if (direction === "S2N") return (ay - by) || (bx - ax) || a.name.localeCompare(b.name);
      if (direction === "N2S") return (by - ay) || (bx - ax) || a.name.localeCompare(b.name);
      // ParcelCraft local coords: xFt is Westing from East edge (larger xFt = further West)
      if (direction === "W2E") return (bx - ax) || (ay - by) || a.name.localeCompare(b.name);
      return (ax - bx) || (ay - by) || a.name.localeCompare(b.name);
    });

    const planByUuid = new Map();
    if (primary) {
      const resCode = residenceMode === "STR-00" ? "STR-00" : "HSE-01";
      planByUuid.set(primary.uuid, { newCode: resCode, newBuildingNumber: 0, isPrimaryResidence: true });
    }
    sortable.forEach((s, i) => {
      const num = i + 1;
      const padNum = String(num).padStart(2, "0");
      planByUuid.set(s.uuid, { newCode: `STR-${padNum}`, newBuildingNumber: num, isPrimaryResidence: false });
    });

    const rows = [];
    const orderedForPreview = primary ? [primary, ...sortable] : sortable;
    orderedForPreview.forEach((s) => {
      const target = planByUuid.get(s.uuid);
      const oldCode = String(s.code || s.id);
      const newCode = target.newCode;
      const oldBldgNum = s.buildingNumber;
      const newBldgNum = target.newBuildingNumber;
      const codeChanged = oldCode.toUpperCase() !== newCode.toUpperCase();
      const numChanged = oldBldgNum !== newBldgNum;
      const nextFormer = s.formerCodes.slice();
      if (codeChanged && oldCode && !nextFormer.some((x) => x.toUpperCase() === oldCode.toUpperCase())) {
        nextFormer.push(oldCode);
      }
      rows.push({
        id: s.id,
        uuid: s.uuid,
        name: s.name,
        category: s.category || "Outbuildings",
        xFt: Number(s.xFt || 0),
        yFt: Number(s.yFt || 0),
        oldCode,
        newCode,
        oldBuildingNumber: oldBldgNum,
        newBuildingNumber: newBldgNum,
        isPrimaryResidence: target.isPrimaryResidence,
        changed: codeChanged || numChanged,
        codeChanged,
        formerCodesAfter: nextFormer.filter((x) => x.toUpperCase() !== newCode.toUpperCase())
      });
    });

    return {
      direction,
      residenceMode,
      rows,
      changedCount: rows.filter((r) => r.changed).length
    };
  }

  let _renumberUiState = {
    open: false,
    direction: "S2N",
    residenceMode: "HSE-01",
    lastUndoFn: null
  };

  function _captureCascadeSnapshot() {
    const r = _isRoot();
    const clone = (v) => JSON.parse(JSON.stringify(v == null ? null : v));
    return {
      structures: clone(typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : []),
      rooms: clone(typeof r.getPropertyRoomsList === "function" ? r.getPropertyRoomsList() : []),
      panelsRows: clone(typeof r.getEditablePanelsRows === "function" ? r.getEditablePanelsRows() : []),
      waterRows: clone(typeof r.getEditableWaterRows === "function" ? r.getEditableWaterRows() : []),
      equipment: clone(typeof r.getEquipmentRegisterList === "function" ? r.getEquipmentRegisterList() : []),
      wbsPlan: clone(typeof r.getWbsPlanData === "function" ? r.getWbsPlanData()?.plan : null),
      fieldNotes: clone(Array.isArray(r.__fieldCaptureNotes) ? r.__fieldCaptureNotes : []),
      scenarios: clone(typeof SCEN_STATE !== "undefined" && SCEN_STATE ? SCEN_STATE.scenarios : [])
    };
  }

  function _restoreCascadeSnapshot(snap) {
    if (!snap) return;
    const r = _isRoot();
    if (typeof r.setPropertyStructuresList === "function") {
      r.setPropertyStructuresList(snap.structures || []);
      if (typeof r.__savePropertyStructureRemote === "function") {
        (snap.structures || []).forEach((s) => r.__savePropertyStructureRemote(s));
      }
    }
    if (typeof r.savePropertyRoomsList === "function") r.savePropertyRoomsList(snap.rooms || [], true);
    if (typeof r.saveEditablePanelsRows === "function") r.saveEditablePanelsRows(snap.panelsRows || [], true);
    if (typeof r.saveEditableWaterRows === "function") r.saveEditableWaterRows(snap.waterRows || [], true);
    if (typeof r.persistEquipmentRegisterList === "function") r.persistEquipmentRegisterList(snap.equipment || []);
    if (snap.wbsPlan && typeof r.saveWbsPlanData === "function") r.saveWbsPlanData(snap.wbsPlan, true);
    if (Array.isArray(snap.fieldNotes)) r.__fieldCaptureNotes = snap.fieldNotes.slice();
    if (Array.isArray(snap.scenarios) && typeof SCEN_STATE !== "undefined" && SCEN_STATE) {
      SCEN_STATE.scenarios = JSON.parse(JSON.stringify(snap.scenarios));
      if (typeof r.saveScenariosToStorage === "function") r.saveScenariosToStorage();
    }
    if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
    if (typeof r.sceneDirty !== "undefined") r.sceneDirty = true;
    if (typeof r.requestRender === "function") r.requestRender();
  }

  function cascadeStructureRenumbering(renameSpecs, opts = {}) {
    const r = _isRoot();
    const specs = Array.isArray(renameSpecs) ? renameSpecs : [];
    if (!specs.length) return { updatedStructures: 0, cascadedLinks: 0 };

    const beforeSnap = opts.skipUndo ? null : _captureCascadeSnapshot();
    const curStructs = normalizeStructuresWithUuids(
      typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : []
    );

    const byUuid = new Map();
    const codeMap = new Map(); // UPPER oldCode -> { newCode, uuid, structId }
    specs.forEach((sp) => {
      if (!sp || !sp.uuid) return;
      byUuid.set(sp.uuid, sp);
    });

    let updatedStructures = 0;
    const nextStructs = curStructs.map((s) => {
      const sp = byUuid.get(s.uuid);
      if (!sp) return s;
      const oldCode = String(s.code || s.id).trim();
      const newCode = String(sp.newCode || oldCode).trim() || oldCode;
      const newBldgNum = sp.newBuildingNumber !== undefined ? sp.newBuildingNumber : s.buildingNumber;
      const nextFormer = Array.isArray(s.formerCodes) ? s.formerCodes.slice() : [];
      if (oldCode && oldCode.toUpperCase() !== newCode.toUpperCase()) {
        if (!nextFormer.some((fc) => fc.toUpperCase() === oldCode.toUpperCase())) {
          nextFormer.push(oldCode);
        }
        codeMap.set(oldCode.toUpperCase(), { oldCode, newCode, uuid: s.uuid, structId: s.id });
      }
      if (s.id.toUpperCase() === oldCode.toUpperCase() && oldCode.toUpperCase() !== newCode.toUpperCase()) {
        codeMap.set(s.id.toUpperCase(), { oldCode: s.id, newCode, uuid: s.uuid, structId: s.id });
      }
      const cleanedFormer = nextFormer.filter((fc) => fc.toUpperCase() !== newCode.toUpperCase());
      if (oldCode !== newCode || s.buildingNumber !== newBldgNum) updatedStructures++;
      return {
        ...s,
        code: newCode,
        buildingNumber: newBldgNum,
        formerCodes: cleanedFormer
      };
    });

    let cascadedLinks = 0;
    const matchEntryFor = (refVal) => {
      const k = String(refVal || "").trim().toUpperCase();
      if (!k) return null;
      if (codeMap.has(k)) return codeMap.get(k);
      const st = nextStructs.find((s) => s.id.toUpperCase() === k || s.uuid.toUpperCase() === k || s.code.toUpperCase() === k || (s.formerCodes || []).some((fc) => fc.toUpperCase() === k));
      return st ? { oldCode: String(refVal), newCode: st.code, uuid: st.uuid, structId: st.id } : null;
    };

    const rewriteTextTokens = (txt) => {
      let out = String(txt == null ? "" : txt);
      codeMap.forEach(({ oldCode, newCode }) => {
        const rep = _replaceTokenExact(out, oldCode, newCode);
        if (rep !== out) {
          cascadedLinks++;
          out = rep;
        }
      });
      return out;
    };

    // 1. Cascade Rooms
    if (typeof r.getPropertyRoomsList === "function" && typeof r.savePropertyRoomsList === "function") {
      const rooms = r.getPropertyRoomsList().map((rm) => {
        if (!rm) return rm;
        const m = matchEntryFor(rm.structureUuid || rm.structId || rm.buildingCode);
        if (!m) return rm;
        const nextRm = { ...rm, structureUuid: m.uuid, structId: m.structId, buildingCode: m.newCode };
        if (rm.buildingCode !== m.newCode || rm.structureUuid !== m.uuid) cascadedLinks++;
        return nextRm;
      });
      r.savePropertyRoomsList(rooms, true);
    }

    // 2. Cascade Electrical Panels
    if (typeof r.getEditablePanelsRows === "function" && typeof r.saveEditablePanelsRows === "function") {
      const pRows = r.getEditablePanelsRows().map((row) => {
        if (!row) return row;
        const m = matchEntryFor(row.structureUuid || row.building_id);
        const nextLoc = rewriteTextTokens(row.panel_location || "");
        const nextDesc = rewriteTextTokens(row.load_description || "");
        if (!m) return { ...row, panel_location: nextLoc, load_description: nextDesc };
        const wasCodeRef = codeMap.has(String(row.building_id || "").trim().toUpperCase());
        const nextBid = wasCodeRef ? m.newCode : (row.building_id || m.structId);
        if (nextBid !== row.building_id || row.building_code !== m.newCode) cascadedLinks++;
        return {
          ...row,
          structureUuid: m.uuid,
          building_id: nextBid,
          building_code: m.newCode,
          panel_location: nextLoc,
          load_description: nextDesc
        };
      });
      r.saveEditablePanelsRows(pRows, true);
    }

    // 3. Cascade Water / Utility Runs
    if (typeof r.getEditableWaterRows === "function" && typeof r.saveEditableWaterRows === "function") {
      const wRows = r.getEditableWaterRows().map((row) => {
        if (!row) return row;
        return {
          ...row,
          from_node: rewriteTextTokens(row.from_node || ""),
          to_node: rewriteTextTokens(row.to_node || ""),
          zone: rewriteTextTokens(row.zone || ""),
          notes: rewriteTextTokens(row.notes || "")
        };
      });
      r.saveEditableWaterRows(wRows, true);
    }

    // 4. Cascade Equipment Register
    if (typeof r.getEquipmentRegisterList === "function" && typeof r.persistEquipmentRegisterList === "function") {
      const eqs = r.getEquipmentRegisterList().map((eq) => {
        if (!eq) return eq;
        const m = matchEntryFor(eq.structureUuid || eq.itemId || eq.structId);
        const nextLoc = rewriteTextTokens(eq.location || "");
        if (!m) return { ...eq, location: nextLoc };
        const wasCode = codeMap.has(String(eq.itemId || "").trim().toUpperCase());
        const nextItemId = wasCode ? m.newCode : (eq.itemId || m.structId);
        if (nextItemId !== eq.itemId) cascadedLinks++;
        return { ...eq, structureUuid: m.uuid, itemId: nextItemId, buildingCode: m.newCode, location: nextLoc };
      });
      r.persistEquipmentRegisterList(eqs);
    }

    // 5. Cascade WBS Work Packages
    if (typeof r.getWbsPlanData === "function" && typeof r.saveWbsPlanData === "function") {
      const wData = r.getWbsPlanData();
      if (wData && wData.plan && Array.isArray(wData.plan.work_packages)) {
        let wbsTouched = false;
        const nextWps = wData.plan.work_packages.map((wp) => {
          if (!wp) return wp;
          const m = matchEntryFor(wp.structure_uuid || wp.structure_id || wp.building_code);
          const nextZone = rewriteTextTokens(wp.zone_or_room || "");
          if (nextZone !== (wp.zone_or_room || "")) wbsTouched = true;
          if (!m) return { ...wp, zone_or_room: nextZone };
          const wasCode = codeMap.has(String(wp.structure_id || "").trim().toUpperCase());
          const nextSid = wasCode ? m.newCode : (wp.structure_id || m.structId);
          if (nextSid !== wp.structure_id || wp.building_code !== m.newCode || wp.structure_uuid !== m.uuid) {
            wbsTouched = true;
            cascadedLinks++;
          }
          return {
            ...wp,
            structure_uuid: m.uuid,
            structure_id: nextSid,
            building_code: m.newCode,
            zone_or_room: nextZone
          };
        });
        if (wbsTouched) {
          r.saveWbsPlanData({ ...wData.plan, work_packages: nextWps }, true);
        }
      }
    }

    // 6. Save updated structures & sync 3D labels
    if (typeof r.setPropertyStructuresList === "function") {
      r.setPropertyStructuresList(nextStructs);
    } else {
      r.__activePropertyStructures = nextStructs;
    }
    if (typeof r.__savePropertyStructureRemote === "function") {
      nextStructs.forEach((s) => r.__savePropertyStructureRemote(s));
    }

    if (beforeSnap) {
      const afterSnap = _captureCascadeSnapshot();
      const undoFn = () => {
        _restoreCascadeSnapshot(beforeSnap);
        _renumberUiState.lastUndoFn = null;
        if (typeof r.showDesktopToast === "function") {
          r.showDesktopToast("Building Numbering Restored", "Reverted building codes and linked references.", { hideFileActions: true });
        }
      };
      _renumberUiState.lastUndoFn = undoFn;
      if (typeof r.pushGlobalUndo === "function") {
        r.pushGlobalUndo({
          label: "Building renumbering",
          undo: () => _restoreCascadeSnapshot(beforeSnap),
          redo: () => _restoreCascadeSnapshot(afterSnap)
        });
      }
    }

    if (typeof r.sceneDirty !== "undefined") r.sceneDirty = true;
    if (typeof r.requestRender === "function") r.requestRender();
    return { updatedStructures, cascadedLinks, structures: nextStructs };
  }

  function toggleBuildingRenumberDialogUI(forceOpen) {
    _renumberUiState.open = forceOpen !== undefined ? Boolean(forceOpen) : !_renumberUiState.open;
    const r = _isRoot();
    if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
  }

  function updateBuildingRenumberOptionUI(field, val) {
    if (field === "direction" && ["S2N", "N2S", "W2E", "E2W"].includes(val)) {
      _renumberUiState.direction = val;
    } else if (field === "residenceMode" && ["HSE-01", "STR-00", "INCLUDE"].includes(val)) {
      _renumberUiState.residenceMode = val;
    }
    const r = _isRoot();
    if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
  }

  function applyDirectionalBuildingRenumberUI() {
    const r = _isRoot();
    const structs = typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [];
    const preview = previewDirectionalBuildingRenumber(structs, {
      direction: _renumberUiState.direction,
      residenceMode: _renumberUiState.residenceMode
    });
    if (!preview.changedCount) {
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Already Aligned", "Building codes already match the selected geographic order.", { hideFileActions: true });
      }
      return preview;
    }
    const res = cascadeStructureRenumbering(preview.rows);
    if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(
        "Buildings Renumbered",
        `Updated ${res.updatedStructures} building code(s) and cascaded ${res.cascadedLinks} linked reference(s).`,
        { hideFileActions: true, onUndo: _renumberUiState.lastUndoFn || undefined }
      );
    }
    return { ...preview, ...res };
  }

  function undoLastBuildingRenumberUI() {
    if (typeof _renumberUiState.lastUndoFn === "function") {
      _renumberUiState.lastUndoFn();
      return true;
    }
    const r = _isRoot();
    if (typeof r.triggerGlobalUndo === "function") {
      r.triggerGlobalUndo();
      return true;
    }
    return false;
  }

  function renderBuildingRenumberPanelHtml(structuresInput) {
    const structs = normalizeStructuresWithUuids(structuresInput || []);
    if (structs.length === 0) return "";
    if (!_renumberUiState.open) return "";
    const preview = previewDirectionalBuildingRenumber(structs, {
      direction: _renumberUiState.direction,
      residenceMode: _renumberUiState.residenceMode
    });
    const rowsHtml = preview.rows.map((row) => {
      const bldgLbl = row.newBuildingNumber === 0
        ? "Main House"
        : `Building ${row.newBuildingNumber}`;
      const aliasNote = row.formerCodesAfter.length
        ? `<span class="equip-meta">Formerly: ${_isEsc(row.formerCodesAfter.join(", "))}</span>`
        : "";
      return `<tr>
        <td><span style="font-weight:600;">${_isEsc(row.name)}</span><div class="equip-meta">${Math.round(row.yFt)}' N · ${Math.round(row.xFt)}' W</div></td>
        <td class="pc-num">${_isEsc(row.oldCode)}</td>
        <td class="pc-num"><span class="pc-status-tag">${_isEsc(row.newCode)}</span> <span class="equip-meta">(${_isEsc(bldgLbl)})</span></td>
        <td>${row.changed ? `<span class="pc-state" data-tone="ready">Will update</span>` : `<span class="equip-meta">Unchanged</span>`} ${aliasNote}</td>
      </tr>`;
    }).join("");

    return `
      <div class="pc-set-card" style="margin-bottom:12px;">
        <div class="pc-card-head">
          <div>
            <h3 class="pc-card-title">Renumber buildings by direction</h3>
            <p class="pc-set-desc">Orders your buildings geographically and updates linked panels, rooms, water lines, projects, and 3D labels automatically while keeping prior codes searchable.</p>
          </div>
          <button type="button" class="pc-btn-ghost" onclick="toggleBuildingRenumberDialogUI(false)">Close</button>
        </div>
        <div class="pc-card-form">
          <label class="pc-field">Geographic order
            <select class="build-select" onchange="updateBuildingRenumberOptionUI('direction', this.value)">
              <option value="S2N" ${_renumberUiState.direction === "S2N" ? "selected" : ""}>South to North</option>
              <option value="N2S" ${_renumberUiState.direction === "N2S" ? "selected" : ""}>North to South</option>
              <option value="W2E" ${_renumberUiState.direction === "W2E" ? "selected" : ""}>West to East</option>
              <option value="E2W" ${_renumberUiState.direction === "E2W" ? "selected" : ""}>East to West</option>
            </select>
          </label>
          <label class="pc-field">Primary residence code
            <select class="build-select" onchange="updateBuildingRenumberOptionUI('residenceMode', this.value)">
              <option value="HSE-01" ${_renumberUiState.residenceMode === "HSE-01" ? "selected" : ""}>HSE-01 (Outbuildings 1..N)</option>
              <option value="STR-00" ${_renumberUiState.residenceMode === "STR-00" ? "selected" : ""}>STR-00 (Outbuildings 1..N)</option>
              <option value="INCLUDE" ${_renumberUiState.residenceMode === "INCLUDE" ? "selected" : ""}>Include in STR-01..N</option>
            </select>
          </label>
        </div>
        <div style="padding:0 16px 12px; overflow-x:auto;">
          <table class="cmp-table">
            <thead><tr><th>Building &amp; lot position</th><th>Current code</th><th>New code</th><th>Status &amp; search alias</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="pc-card-foot" style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div>
            ${_renumberUiState.lastUndoFn ? `<button type="button" class="btn-secondary" onclick="undoLastBuildingRenumberUI()">Undo last renumber</button>` : `<span class="equip-meta">Internal building UUIDs never change, so links stay intact.</span>`}
          </div>
          <button type="button" class="btn-primary" onclick="applyDirectionalBuildingRenumberUI()">Apply numbering (${preview.changedCount} change${preview.changedCount === 1 ? "" : "s"})</button>
        </div>
      </div>`;
  }

  // =========================================================================
  // 2. ST-0006: ELLIPSOIDAL WGS84 LOCAL-TANGENT-PLANE & GIS ROUND-TRIP EXPORT
  // =========================================================================
  const WGS84_A_M = 6378137.0;
  const WGS84_F = 1.0 / 298.257223563;
  const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F; // 0.0066943799901413165
  const METERS_PER_FOOT = 0.3048;
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  function wgs84RadiiMeters(latDeg) {
    const phi = Number(latDeg || 0) * DEG_TO_RAD;
    const sinPhi = Math.sin(phi);
    const denom = Math.max(1e-12, 1.0 - WGS84_E2 * sinPhi * sinPhi);
    const sqrtDenom = Math.sqrt(denom);
    const N = WGS84_A_M / sqrtDenom;
    const M = (WGS84_A_M * (1.0 - WGS84_E2)) / (denom * sqrtDenom);
    return { M, N, cosPhi: Math.max(1e-9, Math.cos(phi)) };
  }

  function hasValidWgs84Anchor(prof) {
    if (!prof || typeof prof !== "object") return false;
    if (prof.originLat === null || prof.originLat === "" || prof.originLon === null || prof.originLon === "") return false;
    const la = Number(prof.originLat);
    const lo = Number(prof.originLon);
    return Number.isFinite(la) && Number.isFinite(lo) && la >= -90 && la <= 90 && lo >= -180 && lo <= 180;
  }

  function wgs84ToLocalFeet(lat, lon, anchor) {
    const lat0 = Number(anchor && anchor.originLat);
    const lon0 = Number(anchor && anchor.originLon);
    const declRad = Number((anchor && anchor.northDeclinationDeg) || 0) * DEG_TO_RAD;
    const dLatRad = (Number(lat) - lat0) * DEG_TO_RAD;
    const dLonRad = (Number(lon) - lon0) * DEG_TO_RAD;
    const midLat = 0.5 * (lat0 + Number(lat));
    const { M, N, cosPhi } = wgs84RadiiMeters(midLat);
    const dNorthTrueFt = (dLatRad * M) / METERS_PER_FOOT;
    const dEastTrueFt = (dLonRad * N * cosPhi) / METERS_PER_FOOT;
    const cosD = Math.cos(declRad);
    const sinD = Math.sin(declRad);
    const dEastLocal = dEastTrueFt * cosD - dNorthTrueFt * sinD;
    const dNorthLocal = dEastTrueFt * sinD + dNorthTrueFt * cosD;
    // ParcelCraft local grid: w = Westing (ft West of East origin), n = Northing (ft North of South origin)
    return {
      w: -dEastLocal,
      n: dNorthLocal
    };
  }

  function localFeetToWgs84(wFt, nFt, anchor) {
    const lat0 = Number(anchor && anchor.originLat);
    const lon0 = Number(anchor && anchor.originLon);
    const declRad = Number((anchor && anchor.northDeclinationDeg) || 0) * DEG_TO_RAD;
    const dEastLocal = -Number(wFt || 0);
    const dNorthLocal = Number(nFt || 0);
    const cosD = Math.cos(declRad);
    const sinD = Math.sin(declRad);
    const dEastTrueFt = dEastLocal * cosD + dNorthLocal * sinD;
    const dNorthTrueFt = -dEastLocal * sinD + dNorthLocal * cosD;

    const r0 = wgs84RadiiMeters(lat0);
    const estLat1 = lat0 + ((dNorthTrueFt * METERS_PER_FOOT) / r0.M) * RAD_TO_DEG;
    const rm = wgs84RadiiMeters(0.5 * (lat0 + estLat1));
    const lat = lat0 + ((dNorthTrueFt * METERS_PER_FOOT) / rm.M) * RAD_TO_DEG;
    const rm2 = wgs84RadiiMeters(0.5 * (lat0 + lat));
    const finalLat = lat0 + ((dNorthTrueFt * METERS_PER_FOOT) / rm2.M) * RAD_TO_DEG;
    const lon = lon0 + ((dEastTrueFt * METERS_PER_FOOT) / (rm2.N * rm2.cosPhi)) * RAD_TO_DEG;
    return {
      lat: Number(finalLat.toFixed(9)),
      lon: Number(lon.toFixed(9))
    };
  }

  function computeAnchorFromBoundingBoxWgs84(minLat, maxLon, padFt = 15, northDeclinationDeg = 0) {
    // Anchor (w=0, n=0) sits padFt East of maxLon and padFt South of minLat
    return localFeetToWgs84(-Number(padFt || 0), -Number(padFt || 0), {
      originLat: minLat,
      originLon: maxLon,
      northDeclinationDeg
    });
  }

  function _buildingFootprintLocalRing(s) {
    const cx = Number(s.xFt || 0);
    const cy = Number(s.yFt || 0);
    const hw = Math.max(2, Number(s.widthFt || 20)) * 0.5;
    const hl = Math.max(2, Number(s.lengthFt || 20)) * 0.5;
    const rad = (Number(s.rotDeg || 0) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const corners = [
      [-hw, -hl],
      [hw, -hl],
      [hw, hl],
      [-hw, hl],
      [-hw, -hl]
    ];
    return corners.map(([dx, dy]) => ({
      w: cx + dx * cosR - dy * sinR,
      n: cy + dx * sinR + dy * cosR
    }));
  }

  function _parcelBoundaryLocalRing(prof, structs, siteFeatures) {
    const r = _isRoot();
    if (typeof r.evaluateSetbackAndBufferConflicts === "function") {
      const ev = r.evaluateSetbackAndBufferConflicts(prof, structs, siteFeatures);
      if (ev && ev.hasCustomPolygon && Array.isArray(ev.parcelPolygon) && ev.parcelPolygon.length >= 3) {
        const ring = ev.parcelPolygon.map(([gx, gy]) => ({ w: -Number(gx || 0), n: Number(gy || 0) }));
        ring.push({ ...ring[0] });
        return ring;
      }
    }
    const lotW = Math.max(40, Number((prof && prof.lotWidthFt) || 200));
    const lotD = Math.max(40, Number((prof && prof.lotDepthFt) || 200));
    return [
      { w: 0, n: 0 },
      { w: lotW, n: 0 },
      { w: lotW, n: lotD },
      { w: 0, n: lotD },
      { w: 0, n: 0 }
    ];
  }

  function _getEffectiveExportAnchor(prof) {
    if (hasValidWgs84Anchor(prof)) {
      return {
        originLat: Number(prof.originLat),
        originLon: Number(prof.originLon),
        northDeclinationDeg: Number(prof.northDeclinationDeg || 0),
        crsEpsg: String(prof.crsEpsg || "EPSG:4326"),
        isExplicitAnchor: true
      };
    }
    return {
      originLat: Number((prof && prof.latitudeDeg) || 40.0),
      originLon: -85.0,
      northDeclinationDeg: Number((prof && prof.northDeclinationDeg) || 0),
      crsEpsg: "EPSG:4326",
      isExplicitAnchor: false
    };
  }

  function buildPropertyGeoJsonExport(profInput, structsInput, siteFeatsInput, optsInput) {
    const r = _isRoot();
    const o = optsInput && typeof optsInput === "object" ? optsInput : {};
    const redactGps = Boolean(o.redactGpsCoords);
    const redactIdent = Boolean(o.redactOwnerContact || o.redactParcelIdentifiers);
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const structs = normalizeStructuresWithUuids(
      structsInput || (typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [])
    );
    const feats = siteFeatsInput || (typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : []);
    const anchor = redactGps
      ? { originLat: null, originLon: null, northDeclinationDeg: Number((prof && prof.northDeclinationDeg) || 0), crsEpsg: "LOCAL_FEET", mode: "local_feet_redacted" }
      : _getEffectiveExportAnchor(prof);
    const toLonLat = (pt) => {
      if (redactGps) return [Number(Number(pt.w || 0).toFixed(3)), Number(Number(pt.n || 0).toFixed(3))];
      const g = localFeetToWgs84(pt.w, pt.n, anchor);
      return [g.lon, g.lat];
    };

    const features = [];
    const parcelRing = _parcelBoundaryLocalRing(prof, structs, feats).map(toLonLat);
    features.push({
      type: "Feature",
      properties: {
        featureClass: "parcel_boundary",
        name: `${prof.name || "Property"} Parcel Boundary`,
        parcelId: redactIdent ? "" : (prof.parcelId || ""),
        acreage: Number(prof.acreage || 0),
        crsEpsg: anchor.crsEpsg
      },
      geometry: {
        type: "Polygon",
        coordinates: [parcelRing]
      }
    });

    structs.forEach((s) => {
      const ring = _buildingFootprintLocalRing(s).map(toLonLat);
      features.push({
        type: "Feature",
        id: s.uuid,
        properties: {
          featureClass: "structure",
          structureUuid: s.uuid,
          code: s.code,
          buildingNumber: s.buildingNumber,
          formerCodes: s.formerCodes || [],
          name: s.name,
          category: s.category || "Building",
          widthFt: Number(s.widthFt || 0),
          lengthFt: Number(s.lengthFt || 0),
          eaveFt: Number(s.eaveFt || 0),
          ridgeFt: Number(s.ridgeFt || 0)
        },
        geometry: {
          type: "Polygon",
          coordinates: [ring]
        }
      });
    });

    feats.forEach((f) => {
      if (!f) return;
      const uInfo = inferApwa811FromFeature(f);
      const qlInfo = normalizeAsceQualityLevel(f.qualityLevel || f.status);
      const pts = Array.isArray(f.points) && f.points.length
        ? f.points.map((p) => (Array.isArray(p) ? { w: Number(p[0] || 0), n: Number(p[1] || 0) } : { w: Number(p.w || 0), n: Number(p.n || 0) }))
        : [{ w: Number(f.xFt || 0), n: Number(f.yFt || 0) }];
      if (pts.length >= 3 && /parcel|paddock|polygon/i.test(`${f.kind || ""} ${f.dimsOrQty || ""}`)) {
        const coords = pts.map(toLonLat);
        const first = coords[0];
        const last = coords[coords.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) coords.push(first);
        features.push({
          type: "Feature",
          properties: {
            featureClass: "site_feature",
            id: f.id,
            name: f.name,
            kind: f.kind || "",
            utilityType: uInfo ? uInfo.key : "",
            apwa811Color: uInfo ? uInfo.colorName : "",
            qualityLevel: qlInfo.code
          },
          geometry: { type: "Polygon", coordinates: [coords] }
        });
      } else if (pts.length >= 2) {
        features.push({
          type: "Feature",
          properties: {
            featureClass: "site_feature",
            id: f.id,
            name: f.name,
            kind: f.kind || "",
            utilityType: uInfo ? uInfo.key : "",
            apwa811Color: uInfo ? uInfo.colorName : "",
            qualityLevel: qlInfo.code
          },
          geometry: { type: "LineString", coordinates: pts.map(toLonLat) }
        });
      } else {
        features.push({
          type: "Feature",
          properties: {
            featureClass: "site_feature",
            id: f.id,
            name: f.name,
            kind: f.kind || "",
            utilityType: uInfo ? uInfo.key : "",
            apwa811Color: uInfo ? uInfo.colorName : "",
            qualityLevel: qlInfo.code
          },
          geometry: { type: "Point", coordinates: toLonLat(pts[0]) }
        });
      }
    });

    return JSON.stringify({
      type: "FeatureCollection",
      name: prof.name || "ParcelCraft Property",
      parcelcraftGeoreference: anchor,
      features
    }, null, 2);
  }

  function _hexToKmlAbgr(hex, alphaHex = "ff") {
    const clean = String(hex || "#0284c7").replace("#", "").padEnd(6, "0");
    const rr = clean.slice(0, 2);
    const gg = clean.slice(2, 4);
    const bb = clean.slice(4, 6);
    return `${alphaHex}${bb}${gg}${rr}`.toLowerCase();
  }

  function buildPropertyKmlExport(profInput, structsInput, siteFeatsInput, optsInput) {
    const r = _isRoot();
    const o = optsInput && typeof optsInput === "object" ? optsInput : {};
    const redactGps = Boolean(o.redactGpsCoords);
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const structs = normalizeStructuresWithUuids(
      structsInput || (typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [])
    );
    const feats = siteFeatsInput || (typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : []);
    const anchor = redactGps ? null : _getEffectiveExportAnchor(prof);
    const fmtKmlPt = (pt, altM = 0) => {
      if (redactGps) return `${Number(pt.w || 0).toFixed(2)},${Number(pt.n || 0).toFixed(2)},${(altM / METERS_PER_FOOT).toFixed(2)}`;
      const g = localFeetToWgs84(pt.w, pt.n, anchor);
      return `${g.lon},${g.lat},${altM.toFixed(2)}`;
    };

    const parcelCoords = _parcelBoundaryLocalRing(prof, structs, feats).map((p) => fmtKmlPt(p, 0)).join(" ");
    const structPlacemarks = structs.map((s) => {
      const altM = Math.max(2, Number(s.ridgeFt || s.eaveFt || 10)) * METERS_PER_FOOT;
      const ringCoords = _buildingFootprintLocalRing(s).map((p) => fmtKmlPt(p, altM)).join(" ");
      const title = s.code ? `${s.code} — ${s.name}` : s.name;
      return `    <Placemark id="${_xmlEsc(s.uuid)}">
      <name>${_xmlEsc(title)}</name>
      <description>${_xmlEsc(`${s.category || "Building"} · ${s.widthFt}' x ${s.lengthFt}' · UUID ${s.uuid}`)}</description>
      <Style><LineStyle><color>ff1e293b</color><width>2</width></LineStyle><PolyStyle><color>aacbd5e1</color></PolyStyle></Style>
      <Polygon>
        <extrude>1</extrude>
        <altitudeMode>relativeToGround</altitudeMode>
        <outerBoundaryIs><LinearRing><coordinates>${ringCoords}</coordinates></LinearRing></outerBoundaryIs>
      </Polygon>
    </Placemark>`;
    }).join("\n");

    const featPlacemarks = feats.map((f) => {
      if (!f) return "";
      const uInfo = inferApwa811FromFeature(f);
      const lineAbgr = _hexToKmlAbgr(uInfo ? uInfo.hexLine : "#0284c7", "ff");
      const pts = Array.isArray(f.points) && f.points.length
        ? f.points.map((p) => (Array.isArray(p) ? { w: Number(p[0] || 0), n: Number(p[1] || 0) } : { w: Number(p.w || 0), n: Number(p.n || 0) }))
        : [{ w: Number(f.xFt || 0), n: Number(f.yFt || 0) }];
      const geomXml = pts.length >= 2
        ? `<LineString><tessellate>1</tessellate><coordinates>${pts.map((p) => fmtKmlPt(p, 0)).join(" ")}</coordinates></LineString>`
        : `<Point><coordinates>${fmtKmlPt(pts[0], 0)}</coordinates></Point>`;
      return `    <Placemark>
      <name>${_xmlEsc(f.name || "Site Feature")}</name>
      <description>${_xmlEsc([f.kind, f.dimsOrQty, uInfo ? uInfo.flagLabel : ""].filter(Boolean).join(" · "))}</description>
      <Style><LineStyle><color>${lineAbgr}</color><width>3</width></LineStyle></Style>
      ${geomXml}
    </Placemark>`;
    }).filter(Boolean).join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${_xmlEsc(prof.name || "ParcelCraft Property")}</name>${redactGps ? `\n    <description>Local-foot coordinates (real-world WGS84 GPS redacted)</description>` : ""}
    <Placemark>
      <name>${_xmlEsc(`${prof.name || "Property"} Parcel Boundary`)}</name>
      <Style><LineStyle><color>ff0c58ea</color><width>3</width></LineStyle><PolyStyle><color>140c58ea</color></PolyStyle></Style>
      <Polygon><outerBoundaryIs><LinearRing><coordinates>${parcelCoords}</coordinates></LinearRing></outerBoundaryIs></Polygon>
    </Placemark>
${structPlacemarks}
${featPlacemarks}
  </Document>
</kml>`;
  }

  function buildPropertyGpxExport(profInput, structsInput, siteFeatsInput, optsInput) {
    const r = _isRoot();
    const o = optsInput && typeof optsInput === "object" ? optsInput : {};
    const redactGps = Boolean(o.redactGpsCoords);
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const structs = normalizeStructuresWithUuids(
      structsInput || (typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [])
    );
    const feats = siteFeatsInput || (typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : []);
    const anchor = redactGps ? null : _getEffectiveExportAnchor(prof);
    const toGpxPt = (w, n) => {
      if (redactGps) {
        return { lat: Number((Number(n || 0) / 364000).toFixed(7)), lon: Number((Number(w || 0) / 364000).toFixed(7)) };
      }
      return localFeetToWgs84(w, n, anchor);
    };

    const wpts = [];
    structs.forEach((s) => {
      const g = toGpxPt(Number(s.xFt || 0), Number(s.yFt || 0));
      const label = s.code ? `${s.code} ${s.name}` : s.name;
      wpts.push(`  <wpt lat="${g.lat}" lon="${g.lon}"><name>${_xmlEsc(label)}</name><desc>${_xmlEsc(`${s.widthFt}' x ${s.lengthFt}' · UUID ${s.uuid}`)}</desc></wpt>`);
    });

    const trks = [];
    const parcelPts = _parcelBoundaryLocalRing(prof, structs, feats).map((p) => {
      const g = toGpxPt(p.w, p.n);
      return `      <trkpt lat="${g.lat}" lon="${g.lon}"></trkpt>`;
    }).join("\n");
    trks.push(`  <trk>\n    <name>${_xmlEsc(`${prof.name || "Property"} Boundary`)}</name>\n    <trkseg>\n${parcelPts}\n    </trkseg>\n  </trk>`);

    feats.forEach((f) => {
      if (!f) return;
      const pts = Array.isArray(f.points) && f.points.length
        ? f.points.map((p) => (Array.isArray(p) ? { w: Number(p[0] || 0), n: Number(p[1] || 0) } : { w: Number(p.w || 0), n: Number(p.n || 0) }))
        : [{ w: Number(f.xFt || 0), n: Number(f.yFt || 0) }];
      if (pts.length >= 2) {
        const seg = pts.map((p) => {
          const g = toGpxPt(p.w, p.n);
          return `      <trkpt lat="${g.lat}" lon="${g.lon}"></trkpt>`;
        }).join("\n");
        trks.push(`  <trk>\n    <name>${_xmlEsc(f.name || "Land Feature")}</name>\n    <trkseg>\n${seg}\n    </trkseg>\n  </trk>`);
      } else {
        const g = toGpxPt(pts[0].w, pts[0].n);
        wpts.push(`  <wpt lat="${g.lat}" lon="${g.lon}"><name>${_xmlEsc(f.name || "Waypoint")}</name><desc>${_xmlEsc(f.kind || "")}</desc></wpt>`);
      }
    });

    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="ParcelCraft" xmlns="http://www.topografix.com/GPX/1/1">${redactGps ? `\n  <metadata><desc>Local-foot offsets from (0,0) — home WGS84 GPS redacted</desc></metadata>` : ""}
${wpts.join("\n")}
${trks.join("\n")}
</gpx>`;
  }

  function saveQuickWgs84AnchorUI() {
    const r = _isRoot();
    if (typeof document === "undefined" || typeof document.querySelector !== "function") return false;
    const rawPair = String(document.querySelector('[data-gis-role="anchor-latlon"]')?.value || "").trim();
    const declVal = Number(document.querySelector('[data-gis-role="anchor-decl"]')?.value || 0) || 0;
    const parsed = typeof r.parseLatLonInput === "function" ? r.parseLatLonInput(rawPair) : null;
    if (!parsed) {
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Enter Decimal Coordinates", "Paste latitude, longitude from a phone map pin (for example: 44.7631, -85.6206).", { hideFileActions: true, urgent: true });
      }
      return false;
    }
    const cur = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {};
    const next = {
      ...cur,
      originLat: Number(parsed.lat.toFixed(7)),
      originLon: Number(parsed.lon.toFixed(7)),
      latitudeDeg: Number(parsed.lat.toFixed(5)),
      northDeclinationDeg: Number(Math.max(-45, Math.min(45, declVal)).toFixed(2)),
      crsEpsg: "EPSG:4326"
    };
    if (typeof r.setActivePropertyProfile === "function") r.setActivePropertyProfile(next, true);
    if (typeof r.renderPropertyHubModal === "function") r.renderPropertyHubModal();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("GPS Anchor Saved", `Anchored Southeast lot origin to ${next.originLat.toFixed(5)}°, ${next.originLon.toFixed(5)}° (EPSG:4326).`, { hideFileActions: true });
    }
    return true;
  }

  function exportPropertyGisFormatUI(format, opts) {
    const r = _isRoot();
    const o = opts && typeof opts === "object" ? { ...opts } : {};
    if (o.redactGpsCoords === undefined && typeof document !== "undefined" && typeof document.querySelector === "function") {
      const inlineRed = document.querySelector('[data-gis-role="redact-gps"]');
      if (inlineRed) o.redactGpsCoords = Boolean(inlineRed.checked);
    }
    const fmt = String(format || "geojson").toLowerCase();
    if (!o.skipPrivacyDialog && typeof document !== "undefined" && document.getElementById("export-privacy-modal") && typeof r.openExportPrivacyDialog === "function") {
      r.openExportPrivacyDialog(`gis_${fmt}`, o);
      return null;
    }
    const prof = typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {};
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    let fname = `${slug}_Map_${today}.geojson`;
    let content = "";
    let mime = "application/geo+json";
    if (fmt === "kml") {
      fname = `${slug}_Google_Earth_${today}.kml`;
      content = buildPropertyKmlExport(prof, null, null, o);
      mime = "application/vnd.google-earth.kml+xml";
    } else if (fmt === "gpx") {
      fname = `${slug}_Field_GPS_${today}.gpx`;
      content = buildPropertyGpxExport(prof, null, null, o);
      mime = "application/gpx+xml";
    } else {
      content = buildPropertyGeoJsonExport(prof, null, null, o);
    }
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, content, mime, "GIS");
    }
    if (o.redactGpsCoords && typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Exported with Local Coordinates", `Saved ${fname} without real-world WGS84 GPS coordinates.`, { hideFileActions: true });
    } else if (!hasValidWgs84Anchor(prof) && typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Exported with Approximate Anchor", `Saved ${fname}. Set your GPS corner pin below for exact real-world placement.`, { hideFileActions: true });
    }
    return { filename: fname, content };
  }

  function renderGisRoundTripExportCardHtml(profInput) {
    const r = _isRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const anchored = hasValidWgs84Anchor(prof);
    const coordStr = anchored ? `${Number(prof.originLat).toFixed(5)}, ${Number(prof.originLon).toFixed(5)}` : "";
    const decl = Number(prof.northDeclinationDeg || 0);
    const anchorBanner = anchored
      ? `<div class="pc-state" data-tone="ready">GPS anchor active (${_isEsc(coordStr)} · rotation ${decl}°)</div>`
      : `<div class="pc-set-desc" style="padding:10px 12px; border-radius:8px; background:var(--status-warn-bg); border:1px solid var(--status-warn-bd); color:var(--status-warn-fg);">
          No real-world GPS corner pin is saved yet. Set one in 10 seconds: right-click your Southeast lot corner in Google Maps or Apple Maps, copy the latitude and longitude numbers, and paste them below. Importing any GeoJSON, KML, or GPX file also sets this automatically.
        </div>`;

    return `
      <div class="pc-set-card">
        <div class="pc-set-row pc-set-row-stack">
          <div class="pc-set-text">
            <div class="pc-set-label">Export map to Google Earth, phone GPS, or GIS</div>
            <p class="pc-set-desc">Exports your parcel boundary, buildings, fences, driveways, and buried utility lines using ellipsoidal WGS84 coordinates so you can walk your property with a phone GPS or share with surveyors.</p>
          </div>
          ${anchorBanner}
          <div class="pc-card-form">
            <label class="pc-field">Southeast corner GPS pin (lat, lon)
              <input data-gis-role="anchor-latlon" type="text" class="build-input" value="${_isEsc(coordStr)}" placeholder="e.g., 44.76310, -85.62060" />
            </label>
            <label class="pc-field">Grid north rotation (deg)
              <input data-gis-role="anchor-decl" type="number" step="0.1" class="build-input" value="${decl}" />
            </label>
          </div>
          <label style="display:inline-flex; align-items:center; gap:8px; cursor:pointer; font-size:var(--pc-fs-sm);">
            <input data-gis-role="redact-gps" type="checkbox" class="pc-check" onchange="window.__gisRedactGpsDefault=Boolean(this.checked)" />
            <span>Use local-foot coordinates only (hide real-world GPS location)</span>
          </label>
          <div class="pc-set-control pc-set-control-start" style="flex-wrap:wrap;">
            <button type="button" class="btn-secondary" onclick="saveQuickWgs84AnchorUI()">Save GPS pin</button>
            <button type="button" class="btn-primary" onclick="exportPropertyGisFormatUI('kml')">Google Earth (.kml)</button>
            <button type="button" class="btn-secondary" onclick="exportPropertyGisFormatUI('gpx')">Phone / Field GPS App (.gpx)</button>
            <button type="button" class="btn-secondary" onclick="exportPropertyGisFormatUI('geojson')">GIS Software (.geojson)</button>
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // 3. ST-0007: APWA 811 UNIFORM COLOR CODE & ASCE 38-22 QUALITY LEVELS
  // =========================================================================
  const APWA_811_UTILITY_TYPES = {
    electric: {
      key: "electric",
      colorName: "Red",
      label: "Electric Power",
      flagLabel: "811 Red — Electric",
      shortSelect: "Red — Electric",
      hexLine: "#dc2626",
      rgb3d: [0.86, 0.15, 0.15],
      lightBg: "#fef2f2",
      lightFg: "#991b1b",
      lightBd: "#fecaca"
    },
    gas: {
      key: "gas",
      colorName: "Yellow",
      label: "Gas, Propane, or Oil",
      flagLabel: "811 Yellow — Gas / Propane",
      shortSelect: "Yellow — Gas / LP",
      hexLine: "#ca8a04",
      rgb3d: [0.85, 0.62, 0.04],
      lightBg: "#fefce8",
      lightFg: "#854d0e",
      lightBd: "#fde047"
    },
    telecom: {
      key: "telecom",
      colorName: "Orange",
      label: "Telecom, Cable, or Fiber",
      flagLabel: "811 Orange — Telecom / Fiber",
      shortSelect: "Orange — Telecom",
      hexLine: "#ea580c",
      rgb3d: [0.92, 0.35, 0.05],
      lightBg: "#fff7ed",
      lightFg: "#9a3412",
      lightBd: "#fdba74"
    },
    water_potable: {
      key: "water_potable",
      colorName: "Blue",
      label: "Potable Drinking Water",
      flagLabel: "811 Blue — Potable Water",
      shortSelect: "Blue — Potable Water",
      hexLine: "#0284c7",
      rgb3d: [0.02, 0.52, 0.78],
      lightBg: "#f0f9ff",
      lightFg: "#075985",
      lightBd: "#7dd3fc"
    },
    water_nonpotable: {
      key: "water_nonpotable",
      colorName: "Purple",
      label: "Irrigation / Seasonal Non-Potable Water",
      flagLabel: "811 Purple — Seasonal / Irrigation",
      shortSelect: "Purple — Irrigation",
      hexLine: "#7c3aed",
      rgb3d: [0.55, 0.24, 0.93],
      lightBg: "#f5f3ff",
      lightFg: "#5b21b6",
      lightBd: "#c4b5fd"
    },
    sewer: {
      key: "sewer",
      colorName: "Green",
      label: "Sewer, Septic, or Storm Drain",
      flagLabel: "811 Green — Sewer / Septic",
      shortSelect: "Green — Sewer / Septic",
      hexLine: "#16a34a",
      rgb3d: [0.09, 0.64, 0.29],
      lightBg: "#f0fdf4",
      lightFg: "#166534",
      lightBd: "#86efac"
    }
  };

  const ASCE_38_QUALITY_LEVELS = {
    "QL-A": {
      code: "QL-A",
      label: "Verified Exact Depth — Dug / Potholed (QL-A)",
      shortSelect: "Verified depth (QL-A)",
      digGuidance: "Exact horizontal line and burial depth physically verified by potholing or open trench."
    },
    "QL-B": {
      code: "QL-B",
      label: "811 / Locator Flagged (QL-B)",
      shortSelect: "811 flagged (QL-B)",
      digGuidance: "Surface route marked with electronic locate flags; hand-dig within 24 in to confirm depth."
    },
    "QL-C": {
      code: "QL-C",
      label: "Estimated from Surface Risers / Hydrants (QL-C)",
      shortSelect: "Surface risers (QL-C)",
      digGuidance: "Straight-line estimate between visible wellheads, hydrants, or meters; call 811 before digging."
    },
    "QL-D": {
      code: "QL-D",
      label: "Rough Sketch / Memory Only — Hand-Dig Caution (QL-D)",
      shortSelect: "Rough sketch (QL-D)",
      digGuidance: "Approximate path from owner memory or old sketches — call 811 and hand-dig with extreme caution."
    }
  };

  function normalizeAsceQualityLevel(rawVal) {
    const s = String(rawVal || "").trim().toUpperCase();
    if (s === "QL-A" || /POTHOLE|DUG|EXPOSED|EXACT\s*DEPTH/.test(s)) return ASCE_38_QUALITY_LEVELS["QL-A"];
    if (s === "QL-B" || /811|LOCAT|FLAGGED|TRACED/.test(s)) return ASCE_38_QUALITY_LEVELS["QL-B"];
    if (s === "QL-C" || /RISER|HYDRANT|VERIFIED|USER-DB/.test(s)) return ASCE_38_QUALITY_LEVELS["QL-C"];
    if (s === "QL-D" || /MEMORY|ROUGH|SKETCH|UNKNOWN|GUESS|SAMPLE/.test(s)) return ASCE_38_QUALITY_LEVELS["QL-D"];
    return ASCE_38_QUALITY_LEVELS["QL-C"];
  }

  function normalizeWaterRun811AndAsce(row) {
    if (!row || typeof row !== "object") return row;
    const explicitType = String(row.utilityType || row.utility_type || "").trim().toLowerCase();
    const rawColor = String(row.network_color || row.networkColor || "").trim();
    const hay = `${row.zone || ""} ${row.outlet_type || ""} ${row.notes || ""} ${rawColor}`.toLowerCase();

    let utilKey = "water_potable";
    if (APWA_811_UTILITY_TYPES[explicitType]) {
      utilKey = explicitType;
    } else if (/septic|sewer|drain|effluent/.test(hay)) {
      utilKey = "sewer";
    } else if (/electric|power|feeder|ser\b/.test(hay)) {
      utilKey = "electric";
    } else if (/propane|gas\b|\blp\b|fuel/.test(hay)) {
      utilKey = "gas";
    } else if (/fiber|telecom|internet|coax|cat6/.test(hay)) {
      utilKey = "telecom";
    } else if (/purple|seasonal|irrigat|paddock|garden|trough|non-potable|red/i.test(rawColor) || /seasonal|irrigat|garden|paddock|pasture|shallow/.test(hay)) {
      // Non-destructively migrate legacy "Red" seasonal water lines to APWA 811 Purple!
      utilKey = "water_nonpotable";
    }

    const apwa = APWA_811_UTILITY_TYPES[utilKey] || APWA_811_UTILITY_TYPES.water_potable;
    const ql = normalizeAsceQualityLevel(row.qualityLevel || row.quality_level || row.confidence);
    return {
      ...row,
      utilityType: apwa.key,
      apwaColor: apwa.colorName,
      apwaLabel: apwa.label,
      apwaFlagLabel: apwa.flagLabel,
      apwaHex: apwa.hexLine,
      legacyNetworkColor: rawColor || apwa.colorName,
      network_color: apwa.colorName,
      qualityLevel: ql.code,
      qualityLabel: ql.label,
      digGuidance: ql.digGuidance
    };
  }

  function inferApwa811FromFeature(feat) {
    if (!feat || typeof feat !== "object") return null;
    const explicit = String(feat.utilityType || "").trim().toLowerCase();
    if (APWA_811_UTILITY_TYPES[explicit]) return APWA_811_UTILITY_TYPES[explicit];
    const hay = `${feat.kind || ""} ${feat.name || ""} ${feat.notes || ""}`.toLowerCase();
    if (/electric|power|sub-panel|feeder/.test(hay)) return APWA_811_UTILITY_TYPES.electric;
    if (/propane|\blp\b|gas\b|fuel/.test(hay)) return APWA_811_UTILITY_TYPES.gas;
    if (/fiber|telecom|internet|cable/.test(hay)) return APWA_811_UTILITY_TYPES.telecom;
    if (/septic|sewer|drainfield|culvert/.test(hay)) return APWA_811_UTILITY_TYPES.sewer;
    if (/seasonal|irrigat|hydrant|trough|garden\s+water/.test(hay)) return APWA_811_UTILITY_TYPES.water_nonpotable;
    if (/well|water/.test(hay)) return APWA_811_UTILITY_TYPES.water_potable;
    return null;
  }

  function renderApwa811BadgeHtml(utilKeyOrName) {
    const k = String(utilKeyOrName || "").trim().toLowerCase();
    const byColor = Object.values(APWA_811_UTILITY_TYPES).find((u) => u.colorName.toLowerCase() === k);
    const info = APWA_811_UTILITY_TYPES[k] || byColor || APWA_811_UTILITY_TYPES.water_potable;
    const style = `background:var(--surface-subtle); color:var(--foreground); border:1.5px solid ${info.hexLine};`;
    const dot = `<span aria-hidden="true" style="display:inline-block; width:8px; height:8px; border-radius:999px; background:${info.hexLine}; flex-shrink:0;"></span>`;
    return `<span class="pc-status-tag" style="display:inline-flex; align-items:center; gap:5px; ${style}">${dot}<span>${_isEsc(info.flagLabel)}</span></span>`;
  }

  function renderApwa811AndAsceKeyHtml(opts = {}) {
    const forPrint = Boolean(opts.forPrint);
    if (forPrint) {
      const swatches = Object.values(APWA_811_UTILITY_TYPES).map((u) =>
        `<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 7px; border-radius:4px; background:${u.lightBg}; color:${u.lightFg}; border:1px solid ${u.lightBd}; font-size:12px; font-weight:600;"><span style="width:8px; height:8px; border-radius:50%; background:${u.hexLine}; display:inline-block;"></span>${_isEsc(u.colorName)} = ${_isEsc(u.label)}</span>`
      ).join(" ");
      const qlRows = Object.values(ASCE_38_QUALITY_LEVELS).map((q) =>
        `<div><strong>${_isEsc(q.code)}:</strong> ${_isEsc(q.label)} — ${_isEsc(q.digGuidance)}</div>`
      ).join("");
      return `<div style="margin-top:10px; border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px; font-size:12px; background:#f8fafc;">
        <div style="font-weight:600; margin-bottom:5px;">APWA 811 Uniform Utility Color Key &amp; Subsurface Confidence (Call 811 Before You Dig)</div>
        <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:6px;">${swatches}</div>
        <div style="display:grid; gap:2px; color:#334155;">${qlRows}</div>
      </div>`;
    }

    const pills = Object.values(APWA_811_UTILITY_TYPES).map((u) => renderApwa811BadgeHtml(u.key)).join(" ");
    const qlItems = Object.values(ASCE_38_QUALITY_LEVELS).map((q) =>
      `<div style="padding:6px 0; border-top:1px solid var(--border-subtle);">
        <div style="font-weight:600; font-size:var(--text-xs);">${_isEsc(q.label)}</div>
        <div class="equip-meta">${_isEsc(q.digGuidance)}</div>
      </div>`
    ).join("");

    return `
      <details class="pc-form-card">
        <summary class="pc-form-summary"><span>811 utility flag color key and digging confidence guide</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
        <div class="pc-form-body">
          <p class="pc-set-desc" style="margin-top:0;">Utility colors match physical 811 locate flags in your yard (seasonal non-potable water uses Purple so Red stays reserved strictly for Electric Power).</p>
          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">${pills}</div>
          <div>${qlItems}</div>
        </div>
      </details>`;
  }

  // =========================================================================
  // 4. ST-0008: 3D glTF 2.0 (.glb) / WAVEFRONT .obj & FULL-SITE NCS .dxf
  // =========================================================================
  function _pushBoxMesh(positions, normals, indices, cx, cy, czBottom, w, l, h, rotDeg) {
    const hw = Math.max(0.2, w) * 0.5;
    const hl = Math.max(0.2, l) * 0.5;
    const z0 = czBottom;
    const z1 = czBottom + Math.max(0.2, h);
    const rad = (Number(rotDeg || 0) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    // glTF Y-up convention in real-world units: X = East (-w), Y = Up (z), Z = South (-n)
    const tx = (lx, ly, lz) => {
      const wx = cx + lx * cosR - ly * sinR;
      const ny = cy + lx * sinR + ly * cosR;
      return [-wx, lz, -ny];
    };
    const faces = [
      { n: [0, 0, 1], v: [[-hw, -hl, z0], [hw, -hl, z0], [hw, -hl, z1], [-hw, -hl, z1]] },
      { n: [0, 0, -1], v: [[hw, hl, z0], [-hw, hl, z0], [-hw, hl, z1], [hw, hl, z1]] },
      { n: [-1, 0, 0], v: [[hw, -hl, z0], [hw, hl, z0], [hw, hl, z1], [hw, -hl, z1]] },
      { n: [1, 0, 0], v: [[-hw, hl, z0], [-hw, -hl, z0], [-hw, -hl, z1], [-hw, hl, z1]] },
      { n: [0, 1, 0], v: [[-hw, -hl, z1], [hw, -hl, z1], [hw, hl, z1], [-hw, hl, z1]] },
      { n: [0, -1, 0], v: [[-hw, hl, z0], [hw, hl, z0], [hw, -hl, z0], [-hw, -hl, z0]] }
    ];
    faces.forEach((f) => {
      const base = positions.length / 3;
      f.v.forEach(([lx, ly, lz]) => {
        const [X, Y, Z] = tx(lx, ly, lz);
        positions.push(X, Y, Z);
        normals.push(f.n[0], f.n[1], f.n[2]);
      });
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
  }

  function _pushGableRoofMesh(positions, normals, indices, cx, cy, eaveZ, ridgeZ, w, l, rotDeg) {
    const hw = Math.max(0.2, w) * 0.5;
    const hl = Math.max(0.2, l) * 0.5;
    const zE = eaveZ;
    const zR = Math.max(eaveZ + 0.2, ridgeZ);
    const rad = (Number(rotDeg || 0) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const tx = (lx, ly, lz) => {
      const wx = cx + lx * cosR - ly * sinR;
      const ny = cy + lx * sinR + ly * cosR;
      return [-wx, lz, -ny];
    };
    const addTri = (a, b, c) => {
      const A = tx(a[0], a[1], a[2]);
      const B = tx(b[0], b[1], b[2]);
      const C = tx(c[0], c[1], c[2]);
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
      const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const base = positions.length / 3;
      positions.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
      normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      indices.push(base, base + 1, base + 2);
    };
    // West & East roof slopes + South & North gable triangles
    addTri([-hw, -hl, zE], [0, -hl, zR], [0, hl, zR]);
    addTri([-hw, -hl, zE], [0, hl, zR], [-hw, hl, zE]);
    addTri([0, -hl, zR], [hw, -hl, zE], [hw, hl, zE]);
    addTri([0, -hl, zR], [hw, hl, zE], [0, hl, zR]);
    addTri([-hw, -hl, zE], [hw, -hl, zE], [0, -hl, zR]);
    addTri([hw, hl, zE], [-hw, hl, zE], [0, hl, zR]);
  }

  function _hexToRgba01(hex, alpha = 1.0) {
    const clean = String(hex || "#cbd5e1").replace("#", "").padEnd(6, "0");
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [
      Number.isFinite(r) ? Number((r / 255).toFixed(4)) : 0.8,
      Number.isFinite(g) ? Number((g / 255).toFixed(4)) : 0.83,
      Number.isFinite(b) ? Number((b / 255).toFixed(4)) : 0.88,
      alpha
    ];
  }

  function collectProperty3dSceneNodes(profInput, structsInput, activeScenarioInput, unitScale = 1.0) {
    const r = _isRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const structs = normalizeStructuresWithUuids(
      structsInput || (typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [])
    );
    const sc = activeScenarioInput || (typeof r.getActiveScenario === "function" ? r.getActiveScenario() : { id: "as-built", name: "As-Built", elements: [] });
    const lotW = Math.max(40, Number(prof.lotWidthFt || 200));
    const lotD = Math.max(40, Number(prof.lotDepthFt || 200));
    const nodes = [];

    // 1. Terrain Ground Mesh (8x8 subdivided grid sampling terrainElevAt when present)
    {
      const pos = [], nrm = [], idx = [];
      const steps = 8;
      for (let iy = 0; iy <= steps; iy++) {
        for (let ix = 0; ix <= steps; ix++) {
          const wFt = (ix / steps) * lotW;
          const nFt = (iy / steps) * lotD;
          const zFt = typeof r.terrainElevAt === "function" ? Number(r.terrainElevAt(-wFt, nFt) || 0) : 0;
          pos.push(-wFt * unitScale, zFt * unitScale, -nFt * unitScale);
          nrm.push(0, 1, 0);
        }
      }
      for (let iy = 0; iy < steps; iy++) {
        for (let ix = 0; ix < steps; ix++) {
          const a = iy * (steps + 1) + ix;
          const b = a + 1;
          const c = a + (steps + 1);
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      nodes.push({
        name: `${prof.name || "Property"} Terrain`,
        uuid: "terrain-ground-mesh",
        color: [0.44, 0.56, 0.38, 1.0],
        extras: { nodeType: "terrain", lotWidthFt: lotW, lotDepthFt: lotD },
        positions: pos,
        normals: nrm,
        indices: idx
      });
    }

    // 2. Parametric Structures (keyed on stable UUID + clean display name)
    structs.forEach((s) => {
      const pos = [], nrm = [], idx = [];
      const eave = Math.max(6, Number(s.eaveFt || 10));
      const ridge = Math.max(eave, Number(s.ridgeFt || eave + 4));
      const zBase = Number(s.zFt || 0);
      _pushBoxMesh(pos, nrm, idx, Number(s.xFt || 0) * unitScale, Number(s.yFt || 0) * unitScale, zBase * unitScale, Number(s.widthFt || 24) * unitScale, Number(s.lengthFt || 24) * unitScale, eave * unitScale, Number(s.rotDeg || 0));
      if (String(s.roofType || "gable").toLowerCase() !== "flat" && ridge > eave + 0.1) {
        _pushGableRoofMesh(pos, nrm, idx, Number(s.xFt || 0) * unitScale, Number(s.yFt || 0) * unitScale, (zBase + eave) * unitScale, (zBase + ridge) * unitScale, Number(s.widthFt || 24) * unitScale, Number(s.lengthFt || 24) * unitScale, Number(s.rotDeg || 0));
      }
      const cleanDisplay = s.code ? `${s.code} — ${s.name}` : s.name;
      nodes.push({
        name: cleanDisplay,
        uuid: s.uuid,
        color: _hexToRgba01(s.wallColor || "#cbd5e1", 1.0),
        extras: {
          nodeType: "structure",
          structureUuid: s.uuid,
          structureId: s.id,
          code: s.code,
          buildingNumber: s.buildingNumber,
          formerCodes: s.formerCodes || [],
          category: s.category || "Building"
        },
        positions: pos,
        normals: nrm,
        indices: idx
      });
    });

    // 3. Active Scenario Elements
    const scenEls = Array.isArray(sc && sc.elements) ? sc.elements : [];
    scenEls.forEach((el, i) => {
      if (!el) return;
      const pos = [], nrm = [], idx = [];
      const x1 = Number(el.x1 ?? el.w1 ?? el.xFt ?? 20);
      const y1 = Number(el.y1 ?? el.n1 ?? el.yFt ?? 20);
      const x2 = Number(el.x2 ?? el.w2 ?? (x1 + Number(el.widthFt || 10)));
      const y2 = Number(el.y2 ?? el.n2 ?? y1);
      const cx = 0.5 * (Math.abs(x1) + Math.abs(x2));
      const cy = 0.5 * (y1 + y2);
      const segLen = Math.max(2, Math.hypot(x2 - x1, y2 - y1));
      const segRot = (Math.atan2(y2 - y1, Math.abs(x2) - Math.abs(x1)) * 180) / Math.PI;
      const hFt = Math.max(1, Number(el.heightFt || 8));
      const thkFt = Math.max(0.5, Number(el.thickFt || el.widthFt || 1));
      _pushBoxMesh(pos, nrm, idx, cx * unitScale, cy * unitScale, Number(el.zFt || 0) * unitScale, segLen * unitScale, thkFt * unitScale, hFt * unitScale, segRot);
      nodes.push({
        name: `Scenario: ${el.label || el.kind || `Element ${i + 1}`}`,
        uuid: String(el.id || `scen-el-${i + 1}`),
        color: [0.22, 0.58, 0.88, 1.0],
        extras: { nodeType: "scenario_element", scenarioId: sc.id, discipline: el.discipline || "structure" },
        positions: pos,
        normals: nrm,
        indices: idx
      });
    });

    return nodes;
  }

  function buildPropertyGlbBinary(profInput, structsInput, activeScenarioInput) {
    // Khronos glTF 2.0 specification requires meters (1 ft = 0.3048 m)
    const nodesData = collectProperty3dSceneNodes(profInput, structsInput, activeScenarioInput, METERS_PER_FOOT);
    const bufferViews = [];
    const accessors = [];
    const materials = [];
    const meshes = [];
    const gltfNodes = [];
    const binChunks = [];
    let byteOffset = 0;

    const appendAligned = (typedArr) => {
      const u8 = new Uint8Array(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
      const start = byteOffset;
      binChunks.push(u8);
      byteOffset += u8.byteLength;
      const pad = (4 - (byteOffset % 4)) % 4;
      if (pad > 0) {
        binChunks.push(new Uint8Array(pad));
        byteOffset += pad;
      }
      return { byteOffset: start, byteLength: u8.byteLength };
    };

    nodesData.forEach((nd, i) => {
      const posF32 = new Float32Array(nd.positions);
      const nrmF32 = new Float32Array(nd.normals);
      const idxU32 = new Uint32Array(nd.indices);

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let k = 0; k < posF32.length; k += 3) {
        const x = posF32[k], y = posF32[k + 1], z = posF32[k + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }

      const bvPos = appendAligned(posF32);
      const bvPosIdx = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset: bvPos.byteOffset, byteLength: bvPos.byteLength, target: 34962 });
      const accPosIdx = accessors.length;
      accessors.push({
        bufferView: bvPosIdx,
        componentType: 5126,
        count: posF32.length / 3,
        type: "VEC3",
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ]
      });

      const bvNrm = appendAligned(nrmF32);
      const bvNrmIdx = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset: bvNrm.byteOffset, byteLength: bvNrm.byteLength, target: 34962 });
      const accNrmIdx = accessors.length;
      accessors.push({
        bufferView: bvNrmIdx,
        componentType: 5126,
        count: nrmF32.length / 3,
        type: "VEC3"
      });

      const bvIdx = appendAligned(idxU32);
      const bvIdxIdx = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset: bvIdx.byteOffset, byteLength: bvIdx.byteLength, target: 34963 });
      const accIdxIdx = accessors.length;
      accessors.push({
        bufferView: bvIdxIdx,
        componentType: 5125,
        count: idxU32.length,
        type: "SCALAR"
      });

      materials.push({
        name: `Mat_${i}`,
        doubleSided: true,
        pbrMetallicRoughness: {
          baseColorFactor: nd.color,
          metallicFactor: 0.05,
          roughnessFactor: 0.85
        }
      });

      meshes.push({
        name: nd.name,
        primitives: [{
          attributes: { POSITION: accPosIdx, NORMAL: accNrmIdx },
          indices: accIdxIdx,
          material: i
        }]
      });

      gltfNodes.push({
        name: nd.name,
        mesh: i,
        extras: nd.extras
      });
    });

    const gltfJson = {
      asset: {
        version: "2.0",
        generator: "ParcelCraft 3D Studio (Units: meters, 1 ft = 0.3048 m)"
      },
      scene: 0,
      scenes: [{
        name: "ParcelCraft Property Scene",
        nodes: gltfNodes.map((_, i) => i)
      }],
      nodes: gltfNodes,
      meshes,
      materials,
      accessors,
      bufferViews,
      buffers: [{ byteLength: byteOffset }]
    };

    const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
    const jsonRawStr = JSON.stringify(gltfJson);
    const jsonBytesUnpadded = encoder
      ? encoder.encode(jsonRawStr)
      : Uint8Array.from(Array.from(jsonRawStr).map((c) => c.charCodeAt(0) & 0xff));
    const jsonPad = (4 - (jsonBytesUnpadded.byteLength % 4)) % 4;
    const jsonChunkLen = jsonBytesUnpadded.byteLength + jsonPad;
    const totalLen = 12 + 8 + jsonChunkLen + 8 + byteOffset;

    const out = new Uint8Array(totalLen);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546c67, true); // "glTF"
    dv.setUint32(4, 2, true);          // version 2
    dv.setUint32(8, totalLen, true);
    dv.setUint32(12, jsonChunkLen, true);
    dv.setUint32(16, 0x4e4f534a, true); // "JSON"
    out.set(jsonBytesUnpadded, 20);
    for (let p = 0; p < jsonPad; p++) out[20 + jsonBytesUnpadded.byteLength + p] = 0x20;

    const binHeaderOff = 20 + jsonChunkLen;
    dv.setUint32(binHeaderOff, byteOffset, true);
    dv.setUint32(binHeaderOff + 4, 0x004e4942, true); // "BIN\0"
    let cursor = binHeaderOff + 8;
    binChunks.forEach((ch) => {
      out.set(ch, cursor);
      cursor += ch.byteLength;
    });
    return out;
  }

  function buildPropertyWavefrontObj(profInput, structsInput, activeScenarioInput) {
    // Real-world decimal feet (1.0 unit = 1.0 ft)
    const nodesData = collectProperty3dSceneNodes(profInput, structsInput, activeScenarioInput, 1.0);
    const lines = [
      "# ParcelCraft 3D Property Model (.obj)",
      "# Units: Decimal Feet (1.0 = 1.0 ft)",
      ""
    ];
    let vOffset = 1;
    nodesData.forEach((nd) => {
      const safeName = String(nd.name || "Object").replace(/[^A-Za-z0-9_-]+/g, "_");
      lines.push(`# UUID: ${nd.uuid}`);
      lines.push(`o ${safeName}_${String(nd.uuid).slice(0, 8)}`);
      for (let i = 0; i < nd.positions.length; i += 3) {
        lines.push(`v ${nd.positions[i].toFixed(3)} ${nd.positions[i + 1].toFixed(3)} ${nd.positions[i + 2].toFixed(3)}`);
      }
      for (let i = 0; i < nd.normals.length; i += 3) {
        lines.push(`vn ${nd.normals[i].toFixed(4)} ${nd.normals[i + 1].toFixed(4)} ${nd.normals[i + 2].toFixed(4)}`);
      }
      for (let i = 0; i < nd.indices.length; i += 3) {
        const a = vOffset + nd.indices[i];
        const b = vOffset + nd.indices[i + 1];
        const c = vOffset + nd.indices[i + 2];
        lines.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);
      }
      vOffset += nd.positions.length / 3;
      lines.push("");
    });
    return lines.join("\n");
  }

  function buildFullPropertyNcsDxf(profInput, structsInput, siteFeatsInput, waterRowsInput, roomsInput, activeScenarioInput) {
    const r = _isRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const structs = normalizeStructuresWithUuids(
      structsInput || (typeof r.getPropertyStructuresList === "function" ? r.getPropertyStructuresList() : [])
    );
    const feats = siteFeatsInput || (typeof r.getPropertySiteFeaturesList === "function" ? r.getPropertySiteFeaturesList() : []);
    const waterRows = waterRowsInput || (typeof r.getEditableWaterRows === "function" ? r.getEditableWaterRows() : []);
    const rooms = roomsInput || (typeof r.getPropertyRoomsList === "function" ? r.getPropertyRoomsList() : []);
    const sc = activeScenarioInput || (typeof r.getActiveScenario === "function" ? r.getActiveScenario() : { elements: [] });

    // US National CAD Standard (AIA NCS) Layers + AutoCAD Color Index (ACI)
    const ncsLayers = [
      ["C-PROP", 30], // Orange: Parcel Boundary & Setbacks
      ["C-TOPO", 8],  // Gray: Topography / Elevation Grid
      ["C-BLDG", 7],  // White/Black: Building Footprints
      ["C-UTIL", 5],  // Blue: Site Utilities, Water, Septic, Driveways
      ["A-WALL", 2],  // Yellow: Interior Room & Scenario Walls
      ["E-ELEC", 1],  // Red: Electrical Panels & Feeders
      ["P-PLUM", 4],  // Cyan: Plumbing & Hydrants
      ["M-HVAC", 3]   // Green: Mechanical & HVAC
    ];

    const out = [
      "0", "SECTION",
      "2", "HEADER",
      "9", "$INSUNITS",
      "70", "2", // 2 = Feet
      "0", "ENDSEC",
      "0", "SECTION",
      "2", "TABLES",
      "0", "TABLE",
      "2", "LAYER",
      "70", String(ncsLayers.length)
    ];
    ncsLayers.forEach(([lname, aci]) => {
      out.push("0", "LAYER", "2", lname, "70", "0", "62", String(aci), "6", "CONTINUOUS");
    });
    out.push("0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES");

    // DXF coordinate convention: East = -w (so North is +Y and East is +X, standard survey CAD orientation)
    const toCadXY = (wFt, nFt) => [Number((-Number(wFt || 0)).toFixed(3)), Number(Number(nFt || 0).toFixed(3))];

    const emitLwPolyline = (layer, pts, closed = true) => {
      const cleanPts = pts.slice();
      if (closed && cleanPts.length >= 2) {
        const first = cleanPts[0];
        const last = cleanPts[cleanPts.length - 1];
        if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-4) {
          cleanPts.pop();
        }
      }
      if (cleanPts.length < 2) return;
      out.push(
        "0", "LWPOLYLINE",
        "8", layer,
        "90", String(cleanPts.length),
        "70", closed ? "1" : "0"
      );
      cleanPts.forEach(([x, y]) => {
        out.push("10", String(x), "20", String(y));
      });
    };

    const emitText = (layer, x, y, heightFt, text) => {
      const cleanTxt = String(text || "").replace(/[\r\n]+/g, " ").trim();
      if (!cleanTxt) return;
      out.push(
        "0", "TEXT",
        "8", layer,
        "10", String(Number(x.toFixed(3))),
        "20", String(Number(y.toFixed(3))),
        "30", "0.0",
        "40", String(heightFt),
        "1", cleanTxt
      );
    };

    // 1. C-PROP: Closed Parcel Boundary
    const parcelLocal = _parcelBoundaryLocalRing(prof, structs, feats);
    emitLwPolyline("C-PROP", parcelLocal.map((p) => toCadXY(p.w, p.n)), true);

    // 2. C-TOPO: Reference Elevation Contours / Lot Datum Grid
    const lotW = Math.max(40, Number(prof.lotWidthFt || 200));
    const lotD = Math.max(40, Number(prof.lotDepthFt || 200));
    for (let step = 1; step <= 3; step++) {
      const nFt = (lotD * step) / 4;
      emitLwPolyline("C-TOPO", [toCadXY(0, nFt), toCadXY(lotW, nFt)], false);
    }

    // 3. C-BLDG: Closed Building Footprints + UUID/Code Labels
    structs.forEach((s) => {
      const ring = _buildingFootprintLocalRing(s).map((p) => toCadXY(p.w, p.n));
      emitLwPolyline("C-BLDG", ring, true);
      const [lx, ly] = toCadXY(s.xFt, s.yFt);
      emitText("C-BLDG", lx, ly, 2.5, `${s.code ? s.code + " " : ""}${s.name} (${s.widthFt}'x${s.lengthFt}')`);
    });

    // 4. A-WALL: Interior Rooms (nested inside parent structures)
    rooms.forEach((rm, idx) => {
      const parent = resolveStructureByRef(rm.structureUuid || rm.structId, structs) || structs[0];
      const baseX = parent ? Number(parent.xFt || 0) : 40;
      const baseY = parent ? Number(parent.yFt || 0) : 40;
      const rw = Math.max(4, Number(rm.widthFt || 12));
      const rl = Math.max(4, Number(rm.lengthFt || 12));
      const ox = baseX + ((idx % 3) - 1) * (rw * 0.4);
      const oy = baseY + (Math.floor(idx / 3) - 0.5) * (rl * 0.4);
      const rPts = [
        toCadXY(ox - rw * 0.5, oy - rl * 0.5),
        toCadXY(ox + rw * 0.5, oy - rl * 0.5),
        toCadXY(ox + rw * 0.5, oy + rl * 0.5),
        toCadXY(ox - rw * 0.5, oy + rl * 0.5)
      ];
      emitLwPolyline("A-WALL", rPts, true);
    });

    // 5. C-UTIL / E-ELEC / P-PLUM / M-HVAC: Site Features, Water Runs & Active Scenario
    feats.forEach((f) => {
      if (!f) return;
      const uInfo = inferApwa811FromFeature(f);
      const layer = uInfo && uInfo.key === "electric"
        ? "E-ELEC"
        : (uInfo && (uInfo.key === "water_potable" || uInfo.key === "water_nonpotable") ? "P-PLUM" : "C-UTIL");
      if (Array.isArray(f.points) && f.points.length >= 2) {
        const pts = f.points.map((p) => (Array.isArray(p) ? toCadXY(p[0], p[1]) : toCadXY(p.w, p.n)));
        const isClosed = pts.length >= 3 && /paddock|parcel|polygon/i.test(`${f.kind || ""} ${f.dimsOrQty || ""}`);
        emitLwPolyline(layer, pts, isClosed);
      } else {
        const fw = Math.max(4, Number(f.widthFt || 8));
        const fl = Math.max(4, Number(f.lengthFt || 8));
        const cx = Number(f.xFt || 20);
        const cy = Number(f.yFt || 20);
        emitLwPolyline(layer, [
          toCadXY(cx - fw * 0.5, cy - fl * 0.5),
          toCadXY(cx + fw * 0.5, cy - fl * 0.5),
          toCadXY(cx + fw * 0.5, cy + fl * 0.5),
          toCadXY(cx - fw * 0.5, cy + fl * 0.5)
        ], true);
      }
    });

    waterRows.forEach((wr, idx) => {
      const norm = normalizeWaterRun811AndAsce(wr);
      const s0 = structs[0] || { xFt: 60, yFt: 60 };
      const sN = structs[(idx + 1) % Math.max(1, structs.length)] || { xFt: 100 + idx * 15, yFt: 90 + idx * 15 };
      emitLwPolyline("P-PLUM", [toCadXY(s0.xFt, s0.yFt), toCadXY(sN.xFt + idx * 6, sN.yFt + idx * 6)], false);
      const [tx, ty] = toCadXY(sN.xFt + idx * 6, sN.yFt + idx * 6);
      emitText("C-UTIL", tx, ty, 1.8, `${norm.run_id || "RUN"} (${norm.apwaColor} / ${norm.qualityLevel})`);
    });

    // Ensure E-ELEC and M-HVAC always carry clean reference annotation or scenario geometry
    const mainStruct = structs[0] || { xFt: 50, yFt: 50 };
    const [mx, my] = toCadXY(mainStruct.xFt, mainStruct.yFt);
    emitLwPolyline("E-ELEC", [[mx - 2, my - 2], [mx + 2, my - 2], [mx + 2, my + 2], [mx - 2, my + 2]], true);
    emitLwPolyline("M-HVAC", [[mx + 3, my - 2], [mx + 7, my - 2], [mx + 7, my + 2], [mx + 3, my + 2]], true);

    (Array.isArray(sc && sc.elements) ? sc.elements : []).forEach((el) => {
      if (!el) return;
      const disc = String(el.discipline || "").toLowerCase();
      const layer = disc === "electrical" ? "E-ELEC" : (disc === "plumbing" ? "P-PLUM" : (disc === "hvac" ? "M-HVAC" : (disc === "site" ? "C-UTIL" : "A-WALL")));
      const x1 = Math.abs(Number(el.x1 ?? el.w1 ?? 20));
      const y1 = Number(el.y1 ?? el.n1 ?? 20);
      const x2 = Math.abs(Number(el.x2 ?? el.w2 ?? (x1 + 10)));
      const y2 = Number(el.y2 ?? el.n2 ?? y1);
      emitLwPolyline(layer, [toCadXY(x1, y1), toCadXY(x2, y2)], false);
    });

    out.push("0", "ENDSEC", "0", "EOF", "");
    return out.join("\n");
  }

  function exportProperty3dGlbUI() {
    const r = _isRoot();
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_3D_Model_${today}.glb`;
    const bytes = buildPropertyGlbBinary();
    triggerBinaryDownload(fname, bytes, "model/gltf-binary", "3D");
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("3D glTF (.glb) Exported", `${fname} · Scaled in meters (1 ft = 0.3048 m)`, { hideFileActions: true });
    }
    return { filename: fname, bytes };
  }

  function exportProperty3dObjUI() {
    const r = _isRoot();
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_3D_Model_${today}.obj`;
    const objTxt = buildPropertyWavefrontObj();
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, objTxt, "text/plain", "3D");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("3D Wavefront (.obj) Exported", `${fname} · Scaled in decimal feet`, { hideFileActions: true });
    }
    return { filename: fname, content: objTxt };
  }

  function exportFullPropertyNcsDxfUI() {
    const r = _isRoot();
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Full_Property_Site_Plan_${today}.dxf`;
    const dxf = buildFullPropertyNcsDxf();
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, dxf, "application/dxf", "CAD");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Full-Property DXF Exported", `${fname} · National CAD Standard layers (decimal feet)`, { hideFileActions: true });
    }
    return { filename: fname, content: dxf };
  }

  function renderCad3dExportGuideCardHtml() {
    return `
      <div class="pc-set-card">
        <div class="pc-set-row pc-set-row-stack">
          <div class="pc-set-text">
            <div class="pc-set-label">Share 3D model and full-site CAD drawings</div>
            <p class="pc-set-desc">Choose the standard format that matches your contractor, architect, or 3D viewer:</p>
          </div>
          <dl class="pc-facts">
            <div><dt>3D Model (.glb)</dt><dd>Best for phone 3D viewers, Blender, SketchUp, and Revit (standard glTF 2.0 scale: meters, 1 ft = 0.3048 m).</dd></div>
            <div><dt>Wavefront 3D (.obj)</dt><dd>Best for FreeCAD, Rhino, and general mesh editors (scale units: decimal feet, 1.0 = 1 ft).</dd></div>
            <div><dt>Full-Property Site Plan (.dxf)</dt><dd>Best for architects, surveyors, and excavators — closed polylines on US National CAD Standard layers in decimal feet.</dd></div>
          </dl>
          <div class="pc-set-control pc-set-control-start" style="flex-wrap:wrap;">
            <button type="button" class="btn-primary" onclick="exportFullPropertyNcsDxfUI()">Full-Property Site Plan (.dxf)</button>
            <button type="button" class="btn-secondary" onclick="exportProperty3dGlbUI()">3D Model (.glb)</button>
            <button type="button" class="btn-secondary" onclick="exportProperty3dObjUI()">3D Mesh (.obj)</button>
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // 5. ST-0009: iCALENDAR (.ics), CSI MASTERFORMAT TAGS & GUIDED CSV IMPORT
  // =========================================================================
  const CSI_MASTERFORMAT_TRADES = [
    { trade: "General Requirements", division: "Division 01", label: "General Requirements — Division 01", shortLabel: "General (Div 01)" },
    { trade: "Demolition & Abatement", division: "Division 02", label: "Demolition & Abatement — Division 02", shortLabel: "Demolition (Div 02)" },
    { trade: "Concrete & Foundations", division: "Division 03", label: "Concrete & Foundations — Division 03", shortLabel: "Concrete (Div 03)" },
    { trade: "Masonry & Stone", division: "Division 04", label: "Masonry & Stone — Division 04", shortLabel: "Masonry (Div 04)" },
    { trade: "Metals & Structural Steel", division: "Division 05", label: "Metals & Structural Steel — Division 05", shortLabel: "Metals (Div 05)" },
    { trade: "Framing & Carpentry", division: "Division 06", label: "Framing & Carpentry — Division 06", shortLabel: "Carpentry (Div 06)" },
    { trade: "Roofing, Siding & Insulation", division: "Division 07", label: "Roofing, Siding & Insulation — Division 07", shortLabel: "Roof & Siding (Div 07)" },
    { trade: "Doors & Windows", division: "Division 08", label: "Doors & Windows — Division 08", shortLabel: "Doors & Windows (Div 08)" },
    { trade: "Drywall, Flooring & Paint", division: "Division 09", label: "Drywall, Flooring & Paint — Division 09", shortLabel: "Finishes (Div 09)" },
    { trade: "Equipment & Appliances", division: "Division 11", label: "Equipment & Appliances — Division 11", shortLabel: "Appliances (Div 11)" },
    { trade: "Plumbing", division: "Division 22", label: "Plumbing — Division 22", shortLabel: "Plumbing (Div 22)" },
    { trade: "Heating, Cooling & Ventilation", division: "Division 23", label: "Heating, Cooling & Ventilation — Division 23", shortLabel: "HVAC (Div 23)" },
    { trade: "Electrical", division: "Division 26", label: "Electrical — Division 26", shortLabel: "Electrical (Div 26)" },
    { trade: "Communications & Internet", division: "Division 27", label: "Communications & Internet — Division 27", shortLabel: "Telecom (Div 27)" },
    { trade: "Earthwork & Trenching", division: "Division 31", label: "Earthwork & Trenching — Division 31", shortLabel: "Earthwork (Div 31)" },
    { trade: "Driveways, Fencing & Landscaping", division: "Division 32", label: "Driveways, Fencing & Landscaping — Division 32", shortLabel: "Site & Fence (Div 32)" },
    { trade: "Wells, Septic & Site Utilities", division: "Division 33", label: "Wells, Septic & Site Utilities — Division 33", shortLabel: "Site Utilities (Div 33)" }
  ];

  function resolveCsiMasterFormatTrade(rawTrade) {
    const s = String(rawTrade || "").trim();
    if (!s) return CSI_MASTERFORMAT_TRADES[5];
    const exact = CSI_MASTERFORMAT_TRADES.find((t) =>
      t.label.toLowerCase() === s.toLowerCase() ||
      t.trade.toLowerCase() === s.toLowerCase() ||
      t.division.toLowerCase() === s.toLowerCase()
    );
    if (exact) return exact;
    const low = s.toLowerCase();
    if (/elec|panel|breaker|service|26/.test(low)) return CSI_MASTERFORMAT_TRADES[12];
    if (/plumb|pipe|pex|water\s+heater|fixture|22/.test(low)) return CSI_MASTERFORMAT_TRADES[10];
    if (/hvac|furnace|heat|cool|duct|vent|boiler|23/.test(low)) return CSI_MASTERFORMAT_TRADES[11];
    if (/earth|trench|excavat|grad|31/.test(low)) return CSI_MASTERFORMAT_TRADES[14];
    if (/well|septic|drainfield|culvert|utility|33/.test(low)) return CSI_MASTERFORMAT_TRADES[16];
    if (/drive|fence|paddock|landscap|pave|32/.test(low)) return CSI_MASTERFORMAT_TRADES[15];
    if (/roof|siding|insulat|weather|gutter|07/.test(low)) return CSI_MASTERFORMAT_TRADES[6];
    if (/door|window|glaz|08/.test(low)) return CSI_MASTERFORMAT_TRADES[7];
    if (/drywall|paint|floor|tile|trim|finish|09/.test(low)) return CSI_MASTERFORMAT_TRADES[8];
    if (/conc|footing|slab|foundation|03/.test(low)) return CSI_MASTERFORMAT_TRADES[2];
    if (/demo|abat|remov|02/.test(low)) return CSI_MASTERFORMAT_TRADES[1];
    if (/mason|brick|stone|block|04/.test(low)) return CSI_MASTERFORMAT_TRADES[3];
    if (/steel|metal|weld|05/.test(low)) return CSI_MASTERFORMAT_TRADES[4];
    if (/fiber|telecom|internet|cat6|27/.test(low)) return CSI_MASTERFORMAT_TRADES[13];
    if (/fram|lumber|carpent|deck|barn|06/.test(low)) return CSI_MASTERFORMAT_TRADES[5];
    return { trade: s, division: "Division 01", label: `${s} — Division 01`, shortLabel: s };
  }

  function _icsEscText(val) {
    return String(val == null ? "" : val)
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  function _foldIcsLine(line) {
    if (line.length <= 74) return line;
    const parts = [];
    let rest = line;
    parts.push(rest.slice(0, 74));
    rest = rest.slice(74);
    while (rest.length > 0) {
      parts.push(" " + rest.slice(0, 73));
      rest = rest.slice(73);
    }
    return parts.join("\r\n");
  }

  function _isoToIcsDate(isoStr) {
    const m = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}${m[2]}${m[3]}`;
    const d = new Date();
    return d.toISOString().slice(0, 10).replace(/-/g, "");
  }

  function _nextDayIcsDate(isoStr) {
    const m = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    const base = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : new Date();
    base.setUTCDate(base.getUTCDate() + 1);
    return base.toISOString().slice(0, 10).replace(/-/g, "");
  }

  function buildPropertyMaintenanceIcs(profInput, tasksInput, waterRunsInput, wbsPlanInput) {
    const r = _isRoot();
    const prof = profInput || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {});
    const tasks = Array.isArray(tasksInput)
      ? tasksInput
      : (typeof r.getMaintenanceTasksList === "function" ? r.getMaintenanceTasksList() : []);
    const waterRuns = Array.isArray(waterRunsInput)
      ? waterRunsInput
      : (typeof r.getEditableWaterRows === "function" ? r.getEditableWaterRows() : []);
    const wbsPlan = wbsPlanInput !== undefined
      ? wbsPlanInput
      : (typeof r.getWbsPlanData === "function" ? r.getWbsPlanData()?.plan : null);

    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const propName = prof.name || "My Property";
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//ParcelCraft//Property Maintenance and Project Schedule//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      `X-WR-CALNAME:${_icsEscText(propName)} — Maintenance & Projects`
    ];

    // 1. Recurring Maintenance Tasks
    tasks.forEach((t, idx) => {
      if (!t || !t.title) return;
      const dueIso = t.nextDueDate || new Date().toISOString().slice(0, 10);
      const dtStart = _isoToIcsDate(dueIso);
      const dtEnd = _nextDayIcsDate(dueIso);
      const interval = Math.max(1, Math.round(Number(t.intervalMonths || 12)));
      lines.push(
        "BEGIN:VEVENT",
        `UID:maint-${_icsEscText(t.id || idx)}@parcelcraft.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `RRULE:FREQ=MONTHLY;INTERVAL=${interval}`,
        `SUMMARY:${_icsEscText(`[${propName}] ${t.title}`)}`,
        `DESCRIPTION:${_icsEscText([t.category || "Maintenance", t.notes || ""].filter(Boolean).join(" — "))}`,
        "END:VEVENT"
      );
    });

    // 2. Annual Fall Winterization Deadline for Shallow / Seasonal Water Lines
    const seasonalRuns = waterRuns.map(normalizeWaterRun811AndAsce).filter((w) =>
      w && (w.utilityType === "water_nonpotable" || parseFloat(w.depth_ft_est || "4.5") <= 3.5)
    );
    if (seasonalRuns.length > 0) {
      const yr = new Date().getUTCFullYear();
      const frostEndMo = Math.max(1, Math.min(12, Math.round(Number(prof.frostFreeEndMonth || 10))));
      const winIso = `${yr}-${String(frostEndMo).padStart(2, "0")}-15`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:winterize-water-${yr}@parcelcraft.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${_isoToIcsDate(winIso)}`,
        `DTEND;VALUE=DATE:${_nextDayIcsDate(winIso)}`,
        "RRULE:FREQ=YEARLY",
        `SUMMARY:${_icsEscText(`[${propName}] Winterize & Blow Out ${seasonalRuns.length} Seasonal Water Line(s)`)}`,
        `DESCRIPTION:${_icsEscText(`Lines requiring fall air blowout before freeze: ${seasonalRuns.map((x) => x.run_id || x.to_node).join(", ")}`)}`,
        "END:VEVENT"
      );
    }

    // 3. Scheduled Project Milestones from WBS Plan
    const wps = Array.isArray(wbsPlan && wbsPlan.work_packages) ? wbsPlan.work_packages : [];
    const baseDate = new Date();
    wps.slice(0, 20).forEach((wp, idx) => {
      if (!wp || !wp.project_title) return;
      const msDate = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), 1 + idx * 14));
      const iso = msDate.toISOString().slice(0, 10);
      const csi = resolveCsiMasterFormatTrade(wp.csiDivision || wp.trade_discipline);
      lines.push(
        "BEGIN:VEVENT",
        `UID:wp-${_icsEscText(wp.project_code || idx)}@parcelcraft.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${_isoToIcsDate(iso)}`,
        `DTEND;VALUE=DATE:${_nextDayIcsDate(iso)}`,
        `SUMMARY:${_icsEscText(`[${propName}] Project Milestone: ${wp.project_title}`)}`,
        `DESCRIPTION:${_icsEscText(`${wp.project_code || ""} · ${csi.label} · ${wp.zone_or_room || ""}`)}`,
        "END:VEVENT"
      );
    });

    lines.push("END:VCALENDAR");
    return lines.map(_foldIcsLine).join("\r\n") + "\r\n";
  }

  function exportPropertyCalendarIcsUI() {
    const r = _isRoot();
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Maintenance_Calendar_${today}.ics`;
    const ics = buildPropertyMaintenanceIcs();
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, ics, "text/calendar", "Calendar");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Calendar (.ics) Exported", `Open ${fname} to add reminders to Google, Apple, or Outlook Calendar.`, { hideFileActions: true });
    }
    return { filename: fname, content: ics };
  }

  // ---- Guided Two-Way CSV Import Assistant (RFC 4180) ----
  const CSV_IMPORT_SCHEMAS = {
    expenses: {
      title: "Import expenses from CSV",
      templateFilename: "ParcelCraft_Expenses_Template.csv",
      templateCsv: "Date,Vendor,Description,Amount_USD,Category,Tax_Basis,CSI_Division,Project_Code,Structure_ID\r\n2026-09-15,County Building Supply,200A Copper Bus Main Panel,685.50,Electrical,CAPITAL_BASIS,Electrical — Division 26,WP-01,HSE-01\r\n",
      fields: [
        { key: "date", label: "Date", aliases: ["date", "invoice_date", "purchase_date", "day"] },
        { key: "vendor", label: "Vendor", aliases: ["vendor", "store", "payee", "supplier", "merchant"] },
        { key: "description", label: "Description", required: true, aliases: ["description", "item", "memo", "notes", "summary", "detail"] },
        { key: "amountUsd", label: "Amount ($)", required: true, aliases: ["amount_usd", "amount", "cost", "total", "price", "usd"] },
        { key: "category", label: "Category", aliases: ["category", "trade", "type"] },
        { key: "basisType", label: "Tax basis", aliases: ["tax_basis", "tax_basis_class", "basis", "basistype"] },
        { key: "csiDivision", label: "CSI trade", aliases: ["csi_division", "csi", "division", "masterformat"] },
        { key: "projectCode", label: "Project code", aliases: ["project_code", "wp_code", "wpcode", "project"] },
        { key: "structureId", label: "Building", aliases: ["structure_id", "building_id", "building", "structid"] }
      ]
    },
    equipment: {
      title: "Import equipment from CSV",
      templateFilename: "ParcelCraft_Equipment_Template.csv",
      templateCsv: "Code,Name,Priority,Location,Make_Model,Utility_Feed,Notes\r\nEQ-WELL-02,Constant-Pressure Well Controller,ACTIVE,Main House Utility Room,Variable-Speed Pump Drive,Main Panel 20A 2-Pole,Installed with surge arrestor\r\n",
      fields: [
        { key: "code", label: "Code", aliases: ["code", "equip_id", "id", "tag", "asset_id"] },
        { key: "name", label: "Equipment name", required: true, aliases: ["name", "equipment", "item", "title", "appliance"] },
        { key: "priority", label: "Status", aliases: ["priority", "status", "condition"] },
        { key: "location", label: "Location", aliases: ["location", "building", "room", "zone"] },
        { key: "makeModel", label: "Make & model", aliases: ["make_model", "makemodel", "model", "manufacturer", "spec"] },
        { key: "feed", label: "Utility feed", aliases: ["utility_feed", "feed", "circuit", "breaker", "power"] },
        { key: "notes", label: "Notes", aliases: ["notes", "serial", "comments", "description"] }
      ]
    },
    quotes: {
      title: "Import contractor bids from CSV",
      templateFilename: "ParcelCraft_Contractor_Bids_Template.csv",
      templateCsv: "Project_Code,Contractor,Bid_Amount_USD,Duration_Days,CSI_Division,Scope_Notes\r\nWP-01,Regional Electric LLC,3450.00,2,Electrical — Division 26,Includes permit and utility meter pull\r\n",
      fields: [
        { key: "wpCode", label: "Project code", required: true, aliases: ["project_code", "wp_code", "wpcode", "project", "work_package"] },
        { key: "vendor", label: "Contractor", required: true, aliases: ["contractor", "vendor", "company", "bidder", "firm"] },
        { key: "amountUsd", label: "Bid amount ($)", required: true, aliases: ["bid_amount_usd", "amount_usd", "amount", "bid", "quote", "price", "total"] },
        { key: "timelineDays", label: "Days", aliases: ["duration_days", "days", "timeline", "lead_time"] },
        { key: "csiDivision", label: "CSI trade", aliases: ["csi_division", "csi", "trade", "division"] },
        { key: "notes", label: "Scope notes", aliases: ["scope_notes", "notes", "inclusions", "description", "scope"] }
      ]
    }
  };

  function parseRfc4180Csv(text) {
    const raw = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let curRow = [];
    let curCell = "";
    let inQuotes = false;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (inQuotes) {
        if (ch === "\"") {
          if (raw[i + 1] === "\"") {
            curCell += "\"";
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          curCell += ch;
        }
      } else if (ch === "\"") {
        inQuotes = true;
      } else if (ch === ",") {
        curRow.push(curCell.trim());
        curCell = "";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && raw[i + 1] === "\n") i++;
        curRow.push(curCell.trim());
        if (curRow.some((c) => c !== "")) rows.push(curRow);
        curRow = [];
        curCell = "";
      } else {
        curCell += ch;
      }
    }
    curRow.push(curCell.trim());
    if (curRow.some((c) => c !== "")) rows.push(curRow);
    if (!rows.length) return { headers: [], rows: [] };
    return { headers: rows[0], rows: rows.slice(1) };
  }

  function autoMatchCsvColumns(targetKind, headers) {
    const schema = CSV_IMPORT_SCHEMAS[targetKind];
    if (!schema) return {};
    const norm = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    const normHeaders = (headers || []).map(norm);
    const mapping = {};
    schema.fields.forEach((f) => {
      let idx = -1;
      for (const al of [norm(f.key), ...f.aliases.map(norm)]) {
        const hit = normHeaders.findIndex((h) => h === al || h.includes(al));
        if (hit >= 0) { idx = hit; break; }
      }
      mapping[f.key] = idx;
    });
    return mapping;
  }

  const _csvImportSessions = {};

  function previewGuidedCsvImport(targetKind, csvText, customMapping) {
    const schema = CSV_IMPORT_SCHEMAS[targetKind];
    if (!schema) return null;
    const parsed = parseRfc4180Csv(csvText);
    const mapping = customMapping || autoMatchCsvColumns(targetKind, parsed.headers);
    const r = _isRoot();

    const existingKeys = new Set();
    if (targetKind === "expenses") {
      const ex = typeof r.getPropertyExpensesList === "function" ? r.getPropertyExpensesList() : [];
      ex.forEach((e) => existingKeys.add(`${String(e.date || "").toLowerCase()}|${String(e.vendor || "").toLowerCase()}|${Number(e.amountUsd || 0).toFixed(2)}|${String(e.description || "").toLowerCase()}`));
    } else if (targetKind === "equipment") {
      const eq = typeof r.getEquipmentRegisterList === "function" ? r.getEquipmentRegisterList() : [];
      eq.forEach((e) => existingKeys.add(`${String(e.code || "").toLowerCase()}|${String(e.name || "").toLowerCase()}`));
    } else if (targetKind === "quotes") {
      const qt = Array.isArray(r.__contractorQuotes) ? r.__contractorQuotes : [];
      qt.forEach((q) => existingKeys.add(`${String(q.wpCode || "").toLowerCase()}|${String(q.vendor || "").toLowerCase()}|${Number(q.amountUsd || 0).toFixed(2)}`));
    }

    const mappedRows = [];
    let duplicateCount = 0;
    parsed.rows.forEach((cells, rIdx) => {
      const getVal = (k) => {
        const cIdx = mapping[k];
        return cIdx !== undefined && cIdx >= 0 && cIdx < cells.length ? String(cells[cIdx] || "").trim() : "";
      };
      if (targetKind === "expenses") {
        const desc = getVal("description") || getVal("vendor");
        const amt = parseFloat(getVal("amountUsd").replace(/[$,]/g, ""));
        if (!desc && !Number.isFinite(amt)) return;
        const date = getVal("date") || new Date().toISOString().slice(0, 10);
        const vendor = getVal("vendor") || "Supplier";
        const amountUsd = Number.isFinite(amt) ? Number(amt.toFixed(2)) : 0;
        const csiInfo = resolveCsiMasterFormatTrade(getVal("csiDivision") || getVal("category"));
        const sig = `${date.toLowerCase()}|${vendor.toLowerCase()}|${amountUsd.toFixed(2)}|${desc.toLowerCase()}`;
        const isDup = existingKeys.has(sig);
        if (isDup) duplicateCount++;
        mappedRows.push({
          isDuplicate: isDup,
          record: {
            id: `EXP-CSV-${Date.now().toString(36).toUpperCase()}-${rIdx + 1}`,
            date,
            vendor,
            description: desc || "Imported expense",
            amountUsd,
            category: getVal("category") || csiInfo.trade,
            csiDivision: csiInfo.label,
            basisType: /repair|opex|maint/i.test(getVal("basisType")) ? "REPAIR_OPEX" : "CAPITAL_BASIS",
            projectCode: getVal("projectCode"),
            structureId: getVal("structureId")
          }
        });
      } else if (targetKind === "equipment") {
        const name = getVal("name");
        if (!name) return;
        const code = getVal("code") || `EQ-CSV-${rIdx + 1}`;
        const sig = `${code.toLowerCase()}|${name.toLowerCase()}`;
        const isDup = existingKeys.has(sig);
        if (isDup) duplicateCount++;
        const priRaw = getVal("priority").toUpperCase();
        const priority = ["SAFETY", "MAINTENANCE", "ACTIVE", "RETIRED"].includes(priRaw) ? priRaw : "ACTIVE";
        mappedRows.push({
          isDuplicate: isDup,
          record: {
            priority,
            code,
            name,
            location: getVal("location") || "General / Utility",
            makeModel: getVal("makeModel") || "Standard Specification",
            feed: getVal("feed") || "Unassigned utility feed",
            notes: getVal("notes"),
            itemId: "STR-01",
            partId: ""
          }
        });
      } else if (targetKind === "quotes") {
        const vendor = getVal("vendor");
        const amt = parseFloat(getVal("amountUsd").replace(/[$,]/g, ""));
        if (!vendor || !Number.isFinite(amt)) return;
        const wpCode = getVal("wpCode") || "WP-01";
        const amountUsd = Number(amt.toFixed(2));
        const sig = `${wpCode.toLowerCase()}|${vendor.toLowerCase()}|${amountUsd.toFixed(2)}`;
        const isDup = existingKeys.has(sig);
        if (isDup) duplicateCount++;
        const csi = getVal("csiDivision") ? resolveCsiMasterFormatTrade(getVal("csiDivision")).label : "";
        mappedRows.push({
          isDuplicate: isDup,
          record: {
            id: `QT-CSV-${Date.now().toString(36).toUpperCase()}-${rIdx + 1}`,
            wpCode,
            vendor,
            amountUsd,
            timelineDays: parseInt(getVal("timelineDays") || "0", 10) || 0,
            csiDivision: csi,
            notes: getVal("notes"),
            status: "Pending"
          }
        });
      }
    });

    const session = {
      targetKind,
      csvText,
      headers: parsed.headers,
      mapping,
      mappedRows,
      duplicateCount,
      importableCount: mappedRows.filter((x) => !x.isDuplicate).length
    };
    _csvImportSessions[targetKind] = session;
    return session;
  }

  function commitGuidedCsvImport(targetKind) {
    const r = _isRoot();
    const session = _csvImportSessions[targetKind];
    if (!session) return { importedCount: 0, skippedDuplicates: 0 };
    const toAdd = session.mappedRows.filter((x) => !x.isDuplicate).map((x) => x.record);
    const skippedDuplicates = session.duplicateCount;

    if (targetKind === "expenses" && typeof r.getPropertyExpensesList === "function" && typeof r.savePropertyExpensesList === "function") {
      const prev = r.getPropertyExpensesList().slice();
      r.savePropertyExpensesList([...toAdd, ...prev], true);
      if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
    } else if (targetKind === "equipment" && typeof r.getEquipmentRegisterList === "function" && typeof r.persistEquipmentRegisterList === "function") {
      const prev = r.getEquipmentRegisterList().slice();
      r.persistEquipmentRegisterList([...toAdd, ...prev]);
      if (typeof r.renderEquipmentRegister === "function") r.renderEquipmentRegister();
    } else if (targetKind === "quotes") {
      const cur = Array.isArray(r.__contractorQuotes) ? r.__contractorQuotes.slice() : [];
      const next = [...toAdd, ...cur];
      r.__contractorQuotes = next;
      if (typeof r.saveContractorQuotesList === "function") r.saveContractorQuotesList(next);
      else if (typeof r.__persistContractorQuotes === "function") r.__persistContractorQuotes(next);
      if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
    }

    delete _csvImportSessions[targetKind];
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(
        "CSV Rows Imported",
        `Imported ${toAdd.length} row(s)${skippedDuplicates ? ` (${skippedDuplicates} duplicate(s) safely skipped)` : ""}.`,
        { hideFileActions: true }
      );
    }
    return { importedCount: toAdd.length, skippedDuplicates };
  }

  function downloadCsvTemplateUI(targetKind) {
    const r = _isRoot();
    const schema = CSV_IMPORT_SCHEMAS[targetKind];
    if (!schema) return;
    if (typeof r.triggerCsvDownload === "function") {
      r.triggerCsvDownload(schema.templateFilename, schema.templateCsv, "Templates");
    }
    return schema.templateCsv;
  }

  function onGuidedCsvFileSelectedUI(targetKind, inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || typeof FileReader === "undefined") return;
    const reader = new FileReader();
    reader.onload = () => {
      previewGuidedCsvImport(targetKind, String(reader.result || ""));
      if (inputEl) inputEl.value = "";
      const r = _isRoot();
      if (targetKind === "equipment" && typeof r.renderEquipmentRegister === "function") r.renderEquipmentRegister();
      else if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
    };
    reader.readAsText(file);
  }

  function updateGuidedCsvColumnMapUI(targetKind, fieldKey, colIdxStr) {
    const session = _csvImportSessions[targetKind];
    if (!session) return;
    const nextMap = { ...session.mapping, [fieldKey]: parseInt(colIdxStr, 10) };
    previewGuidedCsvImport(targetKind, session.csvText, nextMap);
    const r = _isRoot();
    if (targetKind === "equipment" && typeof r.renderEquipmentRegister === "function") r.renderEquipmentRegister();
    else if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
  }

  function cancelGuidedCsvImportUI(targetKind) {
    delete _csvImportSessions[targetKind];
    const r = _isRoot();
    if (targetKind === "equipment" && typeof r.renderEquipmentRegister === "function") r.renderEquipmentRegister();
    else if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
  }

  function renderGuidedCsvImportCardHtml(targetKind) {
    const schema = CSV_IMPORT_SCHEMAS[targetKind];
    if (!schema) return "";
    const session = _csvImportSessions[targetKind];
    let previewHtml = "";
    if (session) {
      const colOpts = (selIdx) =>
        `<option value="-1" ${selIdx < 0 ? "selected" : ""}>Ignore</option>` +
        session.headers.map((h, idx) => `<option value="${idx}" ${selIdx === idx ? "selected" : ""}>${_isEsc(String(h || `Col ${idx + 1}`).slice(0, 22))}</option>`).join("");
      const mappers = schema.fields.map((f) =>
        `<label class="pc-field">${_isEsc(f.label)}<select class="build-select" onchange="updateGuidedCsvColumnMapUI('${targetKind}', '${f.key}', this.value)">${colOpts(session.mapping[f.key] ?? -1)}</select></label>`
      ).join("");
      const sampleRows = session.mappedRows.slice(0, 5).map((item) => {
        const vals = schema.fields.slice(0, 4).map((f) => `<td>${_isEsc(item.record[f.key] ?? "")}</td>`).join("");
        return `<tr>${vals}<td>${item.isDuplicate ? `<span class="pc-status-tag">Duplicate (skip)</span>` : `<span class="pc-state" data-tone="ready">Ready</span>`}</td></tr>`;
      }).join("");
      const hdrs = schema.fields.slice(0, 4).map((f) => `<th>${_isEsc(f.label)}</th>`).join("");
      previewHtml = `
        <div class="pc-card-form pc-card-form-3" style="padding:10px 0;">${mappers}</div>
        <div style="overflow-x:auto; margin-bottom:10px;">
          <table class="cmp-table">
            <thead><tr>${hdrs}<th>Import status</th></tr></thead>
            <tbody>${sampleRows || `<tr><td colspan="5">No valid data rows detected. Adjust column matching above.</td></tr>`}</tbody>
          </table>
        </div>
        <div class="pc-form-actions">
          <button type="button" class="btn-secondary" onclick="cancelGuidedCsvImportUI('${targetKind}')">Cancel</button>
          <button type="button" class="btn-primary" onclick="commitGuidedCsvImport('${targetKind}')">Import ${session.importableCount} row${session.importableCount === 1 ? "" : "s"}${session.duplicateCount ? ` (skip ${session.duplicateCount} duplicate)` : ""}</button>
        </div>`;
    }

    return `
      <details class="pc-form-card" ${session ? "open" : ""}>
        <summary class="pc-form-summary"><span>${_isEsc(schema.title)}</span><span class="pc-summary-chev" aria-hidden="true"></span></summary>
        <div class="pc-form-body">
          <p class="pc-set-desc" style="margin-top:0;">Upload a spreadsheet (.csv) to preview columns, auto-match headers, and skip duplicates safely before importing.</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-secondary" onclick="this.nextElementSibling.click()">Choose CSV file</button>
            <input type="file" accept=".csv,text/csv" style="display:none;" aria-label="${_isEsc(schema.title)}" onchange="onGuidedCsvFileSelectedUI('${targetKind}', this)" />
            <button type="button" class="pc-btn-ghost" onclick="downloadCsvTemplateUI('${targetKind}')">Download example template (.csv)</button>
          </div>
          ${previewHtml}
        </div>
      </details>`;
  }

  // =========================================================================
  // 6. ST-0010: PURE-JS PKZIP STORE BUILDER/PARSER (PORTABLE .zip FALLBACK)
  // =========================================================================
  function crc32Js(u8) {
    let crc = 0xffffffff >>> 0;
    for (let i = 0; i < u8.length; i++) {
      crc ^= u8[i];
      for (let b = 0; b < 8; b++) {
        crc = (crc & 1) ? ((crc >>> 1) ^ 0xedb88320) >>> 0 : (crc >>> 1) >>> 0;
      }
    }
    return (~crc) >>> 0;
  }

  function buildStoreZipJs(entries) {
    const enc = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
    const toU8 = (v) => {
      if (v instanceof Uint8Array) return v;
      const s = String(v == null ? "" : v);
      return enc ? enc.encode(s) : Uint8Array.from(Array.from(s).map((c) => c.charCodeAt(0) & 0xff));
    };

    const localParts = [];
    const centralParts = [];
    let localOffset = 0;

    (entries || []).forEach((entry) => {
      const rawName = Array.isArray(entry) ? entry[0] : (entry && entry.name);
      const rawContent = Array.isArray(entry) ? entry[1] : (entry && (entry.data !== undefined ? entry.data : entry.content));
      const cleanName = String(rawName || "").replace(/\\/g, "/").replace(/^\/+/, "");
      if (!cleanName || cleanName.includes("..")) return;
      const nameBytes = toU8(cleanName);
      const dataBytes = toU8(rawContent);
      const crc = crc32Js(dataBytes);
      const size = dataBytes.byteLength;

      const lh = new Uint8Array(30 + nameBytes.byteLength);
      const ldv = new DataView(lh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true);
      ldv.setUint16(8, 0, true);
      ldv.setUint16(10, 0, true);
      ldv.setUint16(12, 0x5999, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, size, true);
      ldv.setUint32(22, size, true);
      ldv.setUint16(26, nameBytes.byteLength, true);
      ldv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      localParts.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.byteLength);
      const cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint16(12, 0, true);
      cdv.setUint16(14, 0x5999, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, size, true);
      cdv.setUint32(24, size, true);
      cdv.setUint16(28, nameBytes.byteLength, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, localOffset, true);
      ch.set(nameBytes, 46);
      centralParts.push(ch);

      localOffset += lh.byteLength + size;
    });

    const cdSize = centralParts.reduce((s, p) => s + p.byteLength, 0);
    const count = centralParts.length;
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, count, true);
    edv.setUint16(10, count, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, localOffset, true);

    const out = new Uint8Array(localOffset + cdSize + 22);
    let pos = 0;
    [...localParts, ...centralParts, eocd].forEach((part) => {
      out.set(part, pos);
      pos += part.byteLength;
    });
    return out;
  }

  function parseStoreZipJs(uint8Bytes) {
    const u8 = uint8Bytes instanceof Uint8Array ? uint8Bytes : new Uint8Array(uint8Bytes || []);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const dec = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8") : null;
    const files = {};
    let pos = 0;
    while (pos + 4 <= u8.byteLength) {
      const sig = dv.getUint32(pos, true);
      if (sig !== 0x04034b50) break;
      const method = dv.getUint16(pos + 8, true);
      if (method !== 0) throw new Error(`Unsupported ZIP compression method ${method}`);
      const crcExpected = dv.getUint32(pos + 14, true);
      const compSize = dv.getUint32(pos + 18, true);
      const nameLen = dv.getUint16(pos + 26, true);
      const extraLen = dv.getUint16(pos + 28, true);
      const nameStart = pos + 30;
      const dataStart = nameStart + nameLen + extraLen;
      const dataEnd = dataStart + compSize;
      if (dataEnd > u8.byteLength) throw new Error("Truncated ZIP entry");
      const nameSlice = u8.subarray(nameStart, nameStart + nameLen);
      const name = dec ? dec.decode(nameSlice) : String.fromCharCode.apply(null, Array.from(nameSlice));
      if (name.includes("..") || name.startsWith("/")) throw new Error(`Unsafe ZIP entry path: ${name}`);
      const payload = u8.slice(dataStart, dataEnd);
      if (crc32Js(payload) !== crcExpected) throw new Error(`ZIP CRC32 mismatch on ${name}`);
      files[name] = {
        bytes: payload,
        text: () => (dec ? dec.decode(payload) : String.fromCharCode.apply(null, Array.from(payload)))
      };
      pos = dataEnd;
    }
    return files;
  }

  function validateBundleAgainstPublishedSchemaShape(bundle) {
    if (!bundle || typeof bundle !== "object") return { valid: false, errors: ["Bundle must be an object"] };
    const errors = [];
    if (bundle.$schema !== PARCELCRAFT_BUNDLE_SCHEMA_URI) errors.push("Missing or invalid $schema URI");
    if (!bundle.schema_version || typeof bundle.schema_version !== "string") errors.push("Missing schema_version");
    if (!bundle.exported_at || typeof bundle.exported_at !== "string") errors.push("Missing exported_at");
    if (!bundle.profile || typeof bundle.profile !== "object" || !bundle.profile.name) errors.push("Missing profile.name");
    if (!Array.isArray(bundle.structures)) {
      errors.push("structures must be an array");
    } else {
      bundle.structures.forEach((s, idx) => {
        if (!s || !s.id || !s.name || !s.uuid || String(s.uuid).length < 16) {
          errors.push(`structures[${idx}] missing immutable uuid, id, or name`);
        }
      });
    }
    return { valid: errors.length === 0, errors };
  }

  const api = {
    PARCELCRAFT_BUNDLE_SCHEMA_URI,
    _uint8ToBase64,
    _base64ToUint8,
    triggerBinaryDownload,
    // ST-0005
    generateStructureUuid,
    deterministicUuidFromLegacyId,
    ensureStructureRecordUuid,
    normalizeStructuresWithUuids,
    resolveStructureByRef,
    previewDirectionalBuildingRenumber,
    cascadeStructureRenumbering,
    toggleBuildingRenumberDialogUI,
    updateBuildingRenumberOptionUI,
    applyDirectionalBuildingRenumberUI,
    undoLastBuildingRenumberUI,
    renderBuildingRenumberPanelHtml,
    // ST-0006
    wgs84RadiiMeters,
    hasValidWgs84Anchor,
    wgs84ToLocalFeet,
    localFeetToWgs84,
    computeAnchorFromBoundingBoxWgs84,
    buildPropertyGeoJsonExport,
    buildPropertyKmlExport,
    buildPropertyGpxExport,
    saveQuickWgs84AnchorUI,
    exportPropertyGisFormatUI,
    renderGisRoundTripExportCardHtml,
    // ST-0007
    APWA_811_UTILITY_TYPES,
    ASCE_38_QUALITY_LEVELS,
    normalizeAsceQualityLevel,
    normalizeWaterRun811AndAsce,
    inferApwa811FromFeature,
    renderApwa811BadgeHtml,
    renderApwa811AndAsceKeyHtml,
    // ST-0008
    collectProperty3dSceneNodes,
    buildPropertyGlbBinary,
    buildPropertyWavefrontObj,
    buildFullPropertyNcsDxf,
    exportProperty3dGlbUI,
    exportProperty3dObjUI,
    exportFullPropertyNcsDxfUI,
    renderCad3dExportGuideCardHtml,
    // ST-0009
    CSI_MASTERFORMAT_TRADES,
    resolveCsiMasterFormatTrade,
    buildPropertyMaintenanceIcs,
    exportPropertyCalendarIcsUI,
    CSV_IMPORT_SCHEMAS,
    parseRfc4180Csv,
    autoMatchCsvColumns,
    previewGuidedCsvImport,
    commitGuidedCsvImport,
    downloadCsvTemplateUI,
    onGuidedCsvFileSelectedUI,
    updateGuidedCsvColumnMapUI,
    cancelGuidedCsvImportUI,
    renderGuidedCsvImportCardHtml,
    // ST-0010
    crc32Js,
    buildStoreZipJs,
    parseStoreZipJs,
    validateBundleAgainstPublishedSchemaShape
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcInterchangeApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcInterchangeApi = api;
  }
})();
