// ============================================================================
// PART 4: TAURI DESKTOP BRIDGE (Drive Sync, Exports & Drive Photo Vault)
// ============================================================================
(function initTauriDesktopBridge() {
  const internals = typeof window !== "undefined" ? window.__TAURI_INTERNALS__ : null;
  const hasTauri = Boolean(internals && typeof internals.invoke === "function");
  const invoke = hasTauri
    ? (cmd, args) => internals.invoke(cmd, args || {})
    : () => Promise.reject(new Error("Desktop Tauri runtime required"));

  let _syncTimer = null;
  let _toastTimer = null;

  const _getPrivacyFn = (name) => {
    if (typeof window !== "undefined") {
      if (window.__pcPrivacyApi && typeof window.__pcPrivacyApi[name] === "function") return window.__pcPrivacyApi[name];
      if (typeof window[name] === "function") return window[name];
    }
    return null;
  };

  if (hasTauri) {
    const _purgeBoot = _getPrivacyFn("purgePropertyBrowserCache");
    if (_purgeBoot) {
      try { _purgeBoot(); } catch (e) {}
    }
  }

  const RICH_PACK_ALLOWED_TOP_KEYS = new Set([
    "schemaVersion", "structures", "ITEMS", "items", "EQUIPMENT_REGISTER", "equipmentRegister", "equipment",
    "PHOTO_LENSES", "photoLenses", "VIEW_PRESETS", "viewPresets", "STRUCT_BOUNDS", "structBounds",
    "STRUCT_DATUMS", "structDatums", "textures", "GROUND_JPG_B64", "CLEAN_SAT_JPG_B64", "metadata"
  ]);
  const FORBIDDEN_PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);

  function sanitizePlainJsonValue(val, depth) {
    if (depth > 10) return null;
    if (val === null || typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
      return val;
    }
    if (Array.isArray(val)) {
      return val.map((item) => sanitizePlainJsonValue(item, depth + 1));
    }
    if (typeof val === "object") {
      const clean = {};
      for (const [k, v] of Object.entries(val)) {
        if (FORBIDDEN_PROTO_KEYS.has(k)) continue;
        clean[k] = sanitizePlainJsonValue(v, depth + 1);
      }
      return clean;
    }
    return null;
  }

  function isSafeRichPackImageRef(val) {
    if (typeof val !== "string" || !val.trim()) return false;
    const s = val.trim();
    if (/^[A-Za-z0-9+/=]{16,}$/.test(s)) return true;
    return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(s);
  }

  function validateExternalRichPackSource(src) {
    if (typeof src !== "string") return { ok: false, reason: "not_string" };
    if (src.length === 0 || src.length > 5 * 1024 * 1024) return { ok: false, reason: "size_out_of_bounds" };
    const trimmed = src.trim();
    if (!trimmed.startsWith("{")) {
      const looksLikeScript = /__parcelCraftActiveRichPack|\bfunction\b|\bwindow\.|\beval\s*\(|\bfetch\s*\(/i.test(src);
      return { ok: false, reason: looksLikeScript ? "legacy_script_disabled" : "invalid_json" };
    }
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (_) {
      const looksLikeScript = /__parcelCraftActiveRichPack|\bfunction\b|\bwindow\.|\beval\s*\(|\bfetch\s*\(/i.test(src);
      return { ok: false, reason: looksLikeScript ? "legacy_script_disabled" : "invalid_json" };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, reason: "invalid_schema_root" };
    }
    if (parsed.__parcelCraftLegacyScriptPack === true) {
      return { ok: false, reason: "legacy_script_disabled" };
    }
    const clean = sanitizePlainJsonValue(parsed, 0);
    const hasKnownKey = Object.keys(clean).some((k) => RICH_PACK_ALLOWED_TOP_KEYS.has(k));
    if (!hasKnownKey) {
      return { ok: false, reason: "missing_pack_schema_fields" };
    }
    const pack = {
      schemaVersion: String(clean.schemaVersion || "1.0")
    };
    if (Array.isArray(clean.structures)) pack.structures = clean.structures;
    const rawItems = clean.ITEMS || clean.items;
    if (rawItems && typeof rawItems === "object" && !Array.isArray(rawItems)) pack.ITEMS = rawItems;
    const rawEquip = clean.EQUIPMENT_REGISTER || clean.equipmentRegister || clean.equipment;
    if (Array.isArray(rawEquip)) pack.EQUIPMENT_REGISTER = rawEquip;
    const rawLenses = clean.PHOTO_LENSES || clean.photoLenses;
    if (Array.isArray(rawLenses)) pack.PHOTO_LENSES = rawLenses;
    const rawPresets = clean.VIEW_PRESETS || clean.viewPresets;
    if (Array.isArray(rawPresets)) pack.VIEW_PRESETS = rawPresets;
    const rawBounds = clean.STRUCT_BOUNDS || clean.structBounds;
    if (rawBounds && typeof rawBounds === "object" && !Array.isArray(rawBounds)) pack.STRUCT_BOUNDS = rawBounds;
    const rawDatums = clean.STRUCT_DATUMS || clean.structDatums;
    if (rawDatums && typeof rawDatums === "object" && !Array.isArray(rawDatums)) pack.STRUCT_DATUMS = rawDatums;
    const groundB64 = clean.GROUND_JPG_B64 || (clean.textures && clean.textures.ground);
    if (isSafeRichPackImageRef(groundB64)) pack.GROUND_JPG_B64 = groundB64;
    const cleanB64 = clean.CLEAN_SAT_JPG_B64 || (clean.textures && clean.textures.cleanSat);
    if (isSafeRichPackImageRef(cleanB64)) pack.CLEAN_SAT_JPG_B64 = cleanB64;
    if (clean.metadata && typeof clean.metadata === "object" && !Array.isArray(clean.metadata)) pack.metadata = clean.metadata;
    return { ok: true, reason: "ok", pack };
  }
  window.__validateExternalRichPackSource = validateExternalRichPackSource;

  // --------------------------------------------------------------------------
  // 1. Desktop Toast Notifications & Native File Export
  // --------------------------------------------------------------------------
  function hideDesktopToast() {
    const el = document.getElementById("desktop-toast");
    if (el) el.style.display = "none";
    if (_toastTimer) {
      clearTimeout(_toastTimer);
      _toastTimer = null;
    }
  }

  function setSaveStateIndicator(mode, detail) {
    const pill = document.getElementById("save-state-pill");
    if (!pill) return;
    const state = mode === "saving" ? "saving" : mode === "error" ? "error" : mode === "draft" ? "draft" : "saved";
    pill.setAttribute("data-state", state);
    if (state === "saving") {
      pill.textContent = "Saving…";
      pill.title = detail || "Saving changes to your property folder…";
    } else if (state === "error") {
      pill.textContent = "Save error";
      pill.title = detail || "Could not save last change. Check folder permissions or disk space.";
    } else if (state === "draft") {
      pill.textContent = "Local Draft";
      pill.title = detail || "Create or open a property folder to save changes automatically.";
    } else {
      const ts = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      pill.textContent = "Saved";
      pill.title = detail || `All changes saved locally (${ts})`;
    }
  }
  window.setSaveStateIndicator = setSaveStateIndicator;
  if (!hasTauri) {
    setSaveStateIndicator("draft", "Browser preview — changes save locally in this browser until you open a desktop property folder.");
  }

  function trackedSaveInvoke(cmd, args, fallbackVal) {
    setSaveStateIndicator("saving");
    return invoke(cmd, args)
      .then((res) => {
        setSaveStateIndicator("saved");
        return res;
      })
      .catch((err) => {
        const msg = String(err || `Failed saving via ${cmd}`);
        if (/no active property selected/i.test(msg)) {
          setSaveStateIndicator("draft", "Create or open a property folder to save changes automatically.");
        } else {
          setSaveStateIndicator("error", msg);
        }
        return fallbackVal;
      });
  }

  function showDesktopToast(title, relPath, opts = {}) {
    const el = document.getElementById("desktop-toast");
    const ttl = document.getElementById("desktop-toast-title");
    const pth = document.getElementById("desktop-toast-path");
    const btnOpen = document.getElementById("desktop-toast-open");
    const btnRev = document.getElementById("desktop-toast-reveal");
    const btnUndo = document.getElementById("desktop-toast-undo");
    if (!el || !ttl || !pth) return;

    ttl.textContent = title || "Saved";
    pth.textContent = relPath || "";
    const isFilePath = Boolean(relPath && (opts.isFilePath || (!opts.hideFileActions && (String(relPath).includes("\\") || String(relPath).includes("/")))));
    if (pth.classList && typeof pth.classList.toggle === "function") {
      pth.classList.toggle("pc-mono-path", isFilePath);
    }

    if (typeof window.announceStatus === "function") {
      window.announceStatus(`${title || ""}${relPath ? `: ${relPath}` : ""}`, Boolean(opts && opts.urgent));
    }

    const hasUndo = typeof opts.onUndo === "function";
    if (btnUndo) {
      btnUndo.style.display = hasUndo ? "inline-flex" : "none";
      btnUndo.onclick = hasUndo ? () => {
        const fn = opts.onUndo;
        hideDesktopToast();
        fn();
      } : null;
    }

    const showActions = hasTauri && Boolean(relPath) && !opts.hideFileActions;
    if (btnOpen) {
      btnOpen.style.display = showActions ? "inline-flex" : "none";
      btnOpen.onclick = showActions ? () => invoke("open_workspace_file", { relPath }).catch(() => {}) : null;
    }
    if (btnRev) {
      btnRev.style.display = showActions ? "inline-flex" : "none";
      btnRev.onclick = showActions ? () => invoke("reveal_workspace_file", { relPath }).catch(() => {}) : null;
    }

    el.style.display = "flex";
    if (_toastTimer) clearTimeout(_toastTimer);
    const defaultDur = (hasUndo || showActions) ? 6500 : 3600;
    _toastTimer = setTimeout(hideDesktopToast, opts.durationMs || defaultDur);
  }

  window.showDesktopToast = showDesktopToast;
  window.hideDesktopToast = hideDesktopToast;

  if (hasTauri) {
    const runDesktopExport = (cmd, payload, title) =>
      invoke(cmd, payload)
        .then((res) => {
          if ((cmd === "export_workspace_file" || cmd === "export_workspace_binary") && typeof DV_STATE !== "undefined") {
            DV_STATE.loaded = false;
          }
          showDesktopToast(title, res.savedPath || res.relPath);
          return res;
        })
        .catch((err) => {
          showDesktopToast("Export Failed", String(err || "Unknown error"), { hideFileActions: true });
          throw err;
        });

    window.__desktopExportFile = function (filename, content, subfolder) {
      return runDesktopExport(
        "export_workspace_file",
        { filename, content, subfolder: subfolder || null },
        "Export Saved"
      );
    };

    window.__desktopExportPng = function (filename, dataUrl, subfolder) {
      return runDesktopExport(
        "export_workspace_png",
        { filename, dataUrl, subfolder: subfolder || "Snapshots" },
        "3D Snapshot Saved"
      );
    };

    window.__desktopExportBinary = function (filename, base64Payload, subfolder) {
      return runDesktopExport(
        "export_workspace_binary",
        { filename, base64Payload, subfolder: subfolder || "Exports" },
        "Export Saved"
      );
    };
  }

  if (typeof window !== "undefined" && !Array.isArray(window.__customPhotoPins)) {
    window.__customPhotoPins = [];
  }

  function getPinByRelPath(relPath) {
    return (window.__customPhotoPins || []).find((pin) => pin.relPath === relPath) || null;
  }

  let _lastLocalSaveTs = 0;

  function persistPhotoPins() {
    if (!hasTauri) return Promise.resolve(0);
    _lastLocalSaveTs = Date.now();
    return invoke("save_workspace_photo_pins", { pins: window.__customPhotoPins || [] }).catch(() => 0);
  }

  window.__persistPhotoPins = persistPhotoPins;
  window.__persistPhotoTagOverrides = function (tagMap) {
    if (!hasTauri) return Promise.resolve();
    _lastLocalSaveTs = Date.now();
    return invoke("save_workspace_photo_tags", { tags: tagMap && typeof tagMap === "object" ? tagMap : {} }).catch(() => {});
  };

  // --------------------------------------------------------------------------
  // 2. Drive Photo Vault + Lazy Thumbnail LRU Cache + Lightbox + 3D Overlay
  // --------------------------------------------------------------------------
  const PHOTO_CACHE_LIMIT = 60;
  const PHOTO_PAGE_SIZE = 60;
  const _photoCache = new Map();
  let _thumbObserver = null;

  const PV_STATE = {
    photos: [],
    filtered: [],
    loaded: false,
    loading: false,
    category: "ALL",
    query: "",
    contextFilter: false,
    limit: PHOTO_PAGE_SIZE,
    lightboxIdx: -1
  };

  const CAT_CHIP_IDS = [
    ["ALL", "pv-cat-ALL"],
    ["Inbox", "pv-cat-Inbox"],
    ["House", "pv-cat-House"],
    ["Outbuildings", "pv-cat-Outbuildings"],
    ["Site & Listing", "pv-cat-Site"],
    ["Projects", "pv-cat-Projects"],
    ["Historical", "pv-cat-Historical"],
    ["Pinned", "pv-cat-Pinned"]
  ];

  function cacheGet(key) {
    if (!_photoCache.has(key)) return null;
    const val = _photoCache.get(key);
    _photoCache.delete(key);
    _photoCache.set(key, val);
    return val;
  }

  function cacheSet(key, val) {
    if (_photoCache.has(key)) _photoCache.delete(key);
    while (_photoCache.size >= PHOTO_CACHE_LIMIT) {
      const oldest = _photoCache.keys().next().value;
      _photoCache.delete(oldest);
    }
    _photoCache.set(key, val);
  }

  async function readPhotoDataUrl(relPath) {
    const cached = cacheGet(relPath);
    if (cached) return cached;
    const dataUrl = await invoke("read_workspace_photo", { relPath });
    cacheSet(relPath, dataUrl);
    return dataUrl;
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 KB";
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  function formatDateShort(secs) {
    if (!secs) return "";
    const d = new Date(secs * 1000);
    return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
  }

  function getActiveContextTokens() {
    if (typeof state === "undefined" || !state.selectedId) return [];
    const tokens = [];
    const sid = String(state.selectedId || "").toUpperCase();
    const structMap = {
      HOUSE: "str-01",
      BARN2: "str-02",
      BARN3: "str-03",
      BARN4: "str-04",
      BARN5: "str-05",
      BARN6: "str-06",
      BARN7: "str-07",
      BARN8: "str-08",
      SHELTER: "shelter",
      PLAYHOUSE: "playhouse",
      COURT: "str-10"
    };
    if (sid.startsWith("RM-")) {
      tokens.push("str-01");
    }
    if (structMap[sid]) tokens.push(structMap[sid]);
    if (sid.startsWith("STR-")) tokens.push(sid.toLowerCase());

    if (typeof ITEMS !== "undefined" && ITEMS) {
      const item = Array.isArray(ITEMS) ? ITEMS.find((it) => it.id === state.selectedId) : ITEMS[state.selectedId];
      if (item && item.name) {
        const stop = new Set(["room", "wall", "floor", "area", "zone", "building", "existing", "proposed", "level", "east", "west", "north", "south"]);
        item.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, " ")
          .split(/\s+/)
          .forEach((w) => {
            if (w.length >= 4 && !stop.has(w) && !tokens.includes(w)) {
              tokens.push(w);
            }
          });
      }
    }
    return tokens;
  }

  function applyPhotoVaultFilters() {
    const q = PV_STATE.query.trim().toLowerCase();
    const ctxTokens = PV_STATE.contextFilter ? getActiveContextTokens() : [];
    PV_STATE.filtered = PV_STATE.photos.filter((p) => {
      if (PV_STATE.category === "Pinned") {
        if (!getPinByRelPath(p.relPath)) return false;
      } else if (PV_STATE.category !== "ALL" && p.category !== PV_STATE.category) {
        return false;
      }
      const hay = `${p.fileName} ${p.folder} ${p.relPath} ${p.category} ${p.structTag}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (ctxTokens.length > 0 && !ctxTokens.some((tok) => hay.includes(tok))) return false;
      return true;
    });
  }

  function disconnectThumbObserver() {
    if (_thumbObserver) {
      _thumbObserver.disconnect();
      _thumbObserver = null;
    }
  }

  function appendPinBadgeIfPinned(box, relPath) {
    if (!box || !getPinByRelPath(relPath)) return;
    const badge = document.createElement("span");
    badge.textContent = "Pinned";
    badge.title = "Pinned to 3D View";
    badge.style.cssText = "position:absolute;top:6px;right:6px;background:var(--primary);color:var(--primary-foreground);font-size:12px;font-weight:600;padding:2px 6px;border-radius:4px;";
    box.appendChild(badge);
  }

  function loadCardThumb(cardEl, relPath) {
    const box = cardEl.querySelector(".pv-thumb");
    if (!box || box.dataset.loaded === "1") return;
    box.dataset.loaded = "1";
    readPhotoDataUrl(relPath)
      .then((url) => {
        if (!box.isConnected) return;
        box.innerHTML = "";
        const img = document.createElement("img");
        img.src = url;
        img.alt = relPath;
        box.appendChild(img);
        appendPinBadgeIfPinned(box, relPath);
      })
      .catch(() => {
        if (box.isConnected) box.textContent = "Preview unavailable";
      });
  }

  function renderPhotoVaultGrid() {
    const grid = document.getElementById("photo-vault-grid");
    const stat = document.getElementById("photo-vault-count");
    const clearBtn = document.getElementById("photo-vault-clear");
    const ctxBtn = document.getElementById("btn-pv-context");
    if (!grid || !stat) return;

    if (clearBtn) clearBtn.style.display = PV_STATE.query ? "flex" : "none";
    if (ctxBtn) ctxBtn.setAttribute("data-active", PV_STATE.contextFilter ? "true" : "false");
    CAT_CHIP_IDS.forEach(([catName, elemId]) => {
      const btn = document.getElementById(elemId);
      if (btn) btn.setAttribute("data-active", PV_STATE.category === catName ? "true" : "false");
    });

    disconnectThumbObserver();
    grid.innerHTML = "";

    if (!hasTauri) {
      stat.textContent = "Desktop App Required";
      grid.innerHTML = `<div class="insp-card" style="grid-column:span 2;"><div class="insp-label">Desktop Photo Vault</div><div class="insp-prose">Open <strong>ParcelCraft</strong> Desktop to browse, preview, and overlay all photos stored in your active property workspace folders.</div></div>`;
      return;
    }

    if (PV_STATE.loading) {
      stat.textContent = "Scanning Workspace…";
      grid.innerHTML = `<div style="grid-column:span 2; padding:18px; text-align:center; color:var(--muted-foreground);">Indexing photos in active property workspace…</div>`;
      return;
    }

    applyPhotoVaultFilters();
    const totalAll = PV_STATE.photos.length;
    const totalMatch = PV_STATE.filtered.length;
    stat.textContent = totalMatch === totalAll ? `${totalAll} photos` : `${totalMatch} / ${totalAll} photos`;

    if (totalMatch === 0) {
      grid.innerHTML = `<div class="insp-card" style="grid-column:span 2;"><div class="insp-prose">No matching photos found. Clear the filter or click <strong>Refresh</strong> after adding photos to Drive.</div></div>`;
      return;
    }

    const visibleCount = Math.min(PV_STATE.limit, totalMatch);
    const vp = document.getElementById("photo-vault-viewport");
    const frag = document.createDocumentFragment();

    for (let i = 0; i < visibleCount; i++) {
      const p = PV_STATE.filtered[i];
      const card = document.createElement("div");
      card.className = "pv-card";
      card.title = p.relPath;
      card.onclick = () => openPhotoLightbox(i);

      const thumb = document.createElement("div");
      thumb.className = "pv-thumb";
      thumb.dataset.relPath = p.relPath;
      const cached = cacheGet(p.relPath);
      if (cached) {
        thumb.dataset.loaded = "1";
        const img = document.createElement("img");
        img.src = cached;
        img.alt = p.fileName;
        thumb.appendChild(img);
      } else {
        thumb.textContent = p.structTag || p.category;
      }
      appendPinBadgeIfPinned(thumb, p.relPath);

      const meta = document.createElement("div");
      meta.className = "pv-meta";
      const nm = document.createElement("div");
      nm.className = "pv-name";
      nm.textContent = p.fileName;
      const sub = document.createElement("div");
      sub.className = "pv-sub";
      const tag = document.createElement("span");
      tag.textContent = p.structTag ? `${p.category} · ${p.structTag}` : p.category;
      const sz = document.createElement("span");
      sz.textContent = p.dateTaken ? `${p.dateTaken} · ${formatBytes(p.sizeBytes)}` : formatBytes(p.sizeBytes);
      sub.appendChild(tag);
      sub.appendChild(sz);

      meta.appendChild(nm);
      meta.appendChild(sub);
      card.appendChild(thumb);
      card.appendChild(meta);
      frag.appendChild(card);
    }
    grid.appendChild(frag);

    if (visibleCount < totalMatch) {
      const moreBtn = document.createElement("button");
      moreBtn.className = "hdr-btn";
      moreBtn.style.gridColumn = "span 2";
      moreBtn.style.justifyContent = "center";
      moreBtn.textContent = `Load More Photos (${totalMatch - visibleCount} remaining)`;
      moreBtn.onclick = () => {
        PV_STATE.limit += PHOTO_PAGE_SIZE;
        renderPhotoVaultGrid();
      };
      grid.appendChild(moreBtn);
    }

    if (typeof IntersectionObserver !== "undefined") {
      _thumbObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const cardEl = entry.target;
            const tEl = cardEl.querySelector(".pv-thumb");
            if (tEl && tEl.dataset.relPath && tEl.dataset.loaded !== "1") {
              loadCardThumb(cardEl, tEl.dataset.relPath);
            }
            _thumbObserver.unobserve(cardEl);
          });
        },
        { root: vp || null, rootMargin: "160px" }
      );
      grid.querySelectorAll(".pv-card").forEach((c) => _thumbObserver.observe(c));
    }
  }

  async function refreshPhotoVault(forceRescan = false) {
    if (!hasTauri) {
      renderPhotoVaultGrid();
      return;
    }
    if (PV_STATE.loaded && !forceRescan) {
      renderPhotoVaultGrid();
      return;
    }
    PV_STATE.loading = true;
    renderPhotoVaultGrid();
    try {
      const list = await invoke("list_workspace_photos_index");
      PV_STATE.photos = Array.isArray(list) ? list : [];
      PV_STATE.loaded = true;
      PV_STATE.limit = PHOTO_PAGE_SIZE;
    } catch (err) {
      PV_STATE.photos = [];
      showDesktopToast("Photo Scan Error", String(err || "Unable to list workspace photos"), { hideFileActions: true });
    } finally {
      PV_STATE.loading = false;
      renderPhotoVaultGrid();
      if (typeof window.__refreshLibraryVaultView === "function") window.__refreshLibraryVaultView();
    }
  }

  function openAndRefreshPhotoVault() {
    refreshPhotoVault(false);
  }

  function setPhotoVaultCategory(cat) {
    PV_STATE.category = cat || "ALL";
    PV_STATE.limit = PHOTO_PAGE_SIZE;
    renderPhotoVaultGrid();
  }

  function onPhotoVaultSearch(val) {
    PV_STATE.query = String(val || "");
    PV_STATE.limit = PHOTO_PAGE_SIZE;
    renderPhotoVaultGrid();
  }

  function clearPhotoVaultSearch() {
    PV_STATE.query = "";
    const inp = document.getElementById("photo-vault-search");
    if (inp) inp.value = "";
    PV_STATE.limit = PHOTO_PAGE_SIZE;
    renderPhotoVaultGrid();
  }

  function togglePhotoVaultContextFilter() {
    PV_STATE.contextFilter = !PV_STATE.contextFilter;
    PV_STATE.limit = PHOTO_PAGE_SIZE;
    renderPhotoVaultGrid();
  }

  function openPhotoVaultForSelection(_selId, label) {
    PV_STATE.category = "ALL";
    PV_STATE.contextFilter = true;
    if (label) {
      PV_STATE.query = "";
      const inp = document.getElementById("photo-vault-search");
      if (inp) inp.value = "";
    }
    PV_STATE.limit = PHOTO_PAGE_SIZE;
    if (typeof state !== "undefined" && state.leftTab !== "photos" && typeof setLeftTab === "function") {
      setLeftTab("photos");
    } else {
      refreshPhotoVault(false);
    }
  }

  function openPhotoLightbox(idx) {
    if (idx < 0 || idx >= PV_STATE.filtered.length) return;
    PV_STATE.lightboxIdx = idx;
    const p = PV_STATE.filtered[idx];
    const modal = document.getElementById("photo-lightbox-modal");
    const title = document.getElementById("pv-lb-title");
    const meta = document.getElementById("pv-lb-meta");
    const img = document.getElementById("pv-lb-img");
    const status = document.getElementById("pv-lb-status");
    if (!modal || !title || !meta || !img || !status) return;

    title.textContent = p.fileName;
    const dateStr = formatDateShort(p.modifiedSecs);
    meta.textContent = `${p.relPath} · ${formatBytes(p.sizeBytes)}${dateStr ? " · " + dateStr : ""}`;
    const existingPin = getPinByRelPath(p.relPath);
    const pinBtn = document.getElementById("btn-pv-lb-pin");
    const flyBtn = document.getElementById("btn-pv-lb-fly");
    if (pinBtn) {
      pinBtn.textContent = existingPin ? "Unpin from 3D" : "Pin to 3D View";
      pinBtn.setAttribute("data-active", existingPin ? "true" : "false");
    }
    if (flyBtn) {
      flyBtn.style.display = existingPin ? "inline-flex" : "none";
    }
    img.style.display = "none";
    img.removeAttribute("src");
    status.textContent = "Loading full-resolution image from Google Drive…";
    modal.style.display = "flex";

    readPhotoDataUrl(p.relPath)
      .then((url) => {
        if (PV_STATE.lightboxIdx !== idx) return;
        img.src = url;
        img.style.display = "block";
        status.textContent = `${idx + 1} of ${PV_STATE.filtered.length} matching Drive photos`;
      })
      .catch((err) => {
        if (PV_STATE.lightboxIdx !== idx) return;
        status.textContent = `Unable to load image: ${String(err || "error")}`;
      });
  }

  function closePhotoLightbox() {
    PV_STATE.lightboxIdx = -1;
    const modal = document.getElementById("photo-lightbox-modal");
    if (modal) modal.style.display = "none";
  }

  function stepPhotoLightbox(delta) {
    if (!PV_STATE.filtered.length) return;
    const next = (PV_STATE.lightboxIdx + delta + PV_STATE.filtered.length) % PV_STATE.filtered.length;
    openPhotoLightbox(next);
  }

  async function applyLightboxPhotoAs3dOverlay() {
    if (PV_STATE.lightboxIdx < 0 || PV_STATE.lightboxIdx >= PV_STATE.filtered.length) return;
    const p = PV_STATE.filtered[PV_STATE.lightboxIdx];
    const ghostImg = document.getElementById("lens-ghost-overlay");
    if (!ghostImg) return;
    try {
      const url = await readPhotoDataUrl(p.relPath);
      ghostImg.src = url;
      if (typeof setLensGhostAlpha === "function") {
        setLensGhostAlpha(45);
      } else {
        ghostImg.style.opacity = "0.45";
        ghostImg.style.display = "block";
      }
      closePhotoLightbox();
      showDesktopToast("3D Photo Overlay Active", `Overlaying ${p.fileName} at 45% opacity (press Esc to clear)`, { hideFileActions: true });
    } catch (err) {
      showDesktopToast("Overlay Failed", String(err || "Unable to load photo"), { hideFileActions: true });
    }
  }

  function openActiveLightboxPhoto() {
    if (PV_STATE.lightboxIdx < 0 || PV_STATE.lightboxIdx >= PV_STATE.filtered.length) return;
    const p = PV_STATE.filtered[PV_STATE.lightboxIdx];
    invoke("open_workspace_file", { relPath: p.relPath }).catch(() => {});
  }

  function revealActiveLightboxPhoto() {
    if (PV_STATE.lightboxIdx < 0 || PV_STATE.lightboxIdx >= PV_STATE.filtered.length) return;
    const p = PV_STATE.filtered[PV_STATE.lightboxIdx];
    invoke("reveal_workspace_file", { relPath: p.relPath }).catch(() => {});
  }

  function flyToCustomPhotoPin(pin) {
    if (!pin || typeof state === "undefined") return;
    if (pin.selectedId && typeof selectItem === "function" && typeof ITEMS !== "undefined" && ITEMS[pin.selectedId]) {
      selectItem(pin.selectedId, false);
    }
    if (pin.archLevel && typeof setArchLevel === "function") {
      setArchLevel(pin.archLevel);
    }
    if (pin.target && typeof startFlight === "function") {
      startFlight(
        {
          target: pin.target,
          az: Number(pin.az || state.az),
          el: Number(pin.el || state.el),
          dist: Number(pin.dist || state.dist),
          ortho: Boolean(pin.ortho)
        },
        480
      );
    }
  }

  async function pinActiveLightboxPhotoTo3DView() {
    if (PV_STATE.lightboxIdx < 0 || PV_STATE.lightboxIdx >= PV_STATE.filtered.length) return;
    const p = PV_STATE.filtered[PV_STATE.lightboxIdx];
    const existing = getPinByRelPath(p.relPath);
    if (existing) {
      window.__customPhotoPins = (window.__customPhotoPins || []).filter((x) => x.relPath !== p.relPath);
      await persistPhotoPins();
      openPhotoLightbox(PV_STATE.lightboxIdx);
      renderPhotoVaultGrid();
      if (typeof requestRender === "function") requestRender();
      showDesktopToast("Photo Unpinned", `${p.fileName} removed from 3D pins`, { hideFileActions: true });
      return;
    }
    if (typeof state === "undefined" || !state.target) return;
    const pin = {
      id: "PIN-" + Date.now().toString(36).toUpperCase(),
      relPath: p.relPath,
      fileName: p.fileName,
      label: p.fileName.replace(/\.[^.]+$/, ""),
      w: Number((-state.target.x).toFixed(2)),
      n: Number(state.target.y.toFixed(2)),
      z: Number(state.target.z.toFixed(2)),
      target: { x: state.target.x, y: state.target.y, z: state.target.z },
      az: state.az,
      el: state.el,
      dist: state.dist,
      ortho: Boolean(state.ortho),
      navMode: state.navMode || "orbit",
      eye: state.eye ? { ...state.eye } : null,
      archLevel: state.archLevel || "FULL",
      selectedId: state.selectedId || null
    };
    window.__customPhotoPins = [...(window.__customPhotoPins || []), pin];
    await persistPhotoPins();
    openPhotoLightbox(PV_STATE.lightboxIdx);
    renderPhotoVaultGrid();
    if (typeof requestRender === "function") requestRender();
    showDesktopToast("Pinned to 3D View", `${p.fileName} anchored & saved to Drive PhotoPins.json`, { hideFileActions: true });
  }

  function flyToActiveLightboxPin() {
    if (PV_STATE.lightboxIdx < 0 || PV_STATE.lightboxIdx >= PV_STATE.filtered.length) return;
    const p = PV_STATE.filtered[PV_STATE.lightboxIdx];
    const pin = getPinByRelPath(p.relPath);
    if (!pin) return;
    flyToCustomPhotoPin(pin);
    closePhotoLightbox();
  }

  window.activateCustomPhotoPin = async function (pinId) {
    const pin = (window.__customPhotoPins || []).find((x) => x.id === pinId);
    if (!pin) return;
    flyToCustomPhotoPin(pin);
    await refreshPhotoVault(false);
    PV_STATE.category = "ALL";
    PV_STATE.query = "";
    PV_STATE.contextFilter = false;
    const inp = document.getElementById("photo-vault-search");
    if (inp) inp.value = "";
    applyPhotoVaultFilters();
    const idx = PV_STATE.filtered.findIndex((p) => p.relPath === pin.relPath);
    if (idx >= 0) openPhotoLightbox(idx);
  };

  window.pinActiveLightboxPhotoTo3DView = pinActiveLightboxPhotoTo3DView;
  window.flyToActiveLightboxPin = flyToActiveLightboxPin;

  // --------------------------------------------------------------------------
  // 2B. Persistent Desktop Settings & Theme Controller
  // --------------------------------------------------------------------------
  const DEFAULT_WORKSPACE_PATH = "";
  const APP_SETTINGS_LS_KEY = "parcelcraft_app_settings_v1";
  let _lsAppSettings = {};
  try {
    _lsAppSettings = JSON.parse(localStorage.getItem(APP_SETTINGS_LS_KEY) || "{}") || {};
  } catch (e) {}
  window.__desktopAppSettings = Object.assign(
    {
      workspacePath: DEFAULT_WORKSPACE_PATH,
      theme: "light",
      contingencyPct: 15,
      autoWatchDrive: true,
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      defaultPropertiesDir: "",
      defaultLaborRate: 0,
      preferredUnits: "imperial",
      backupRetention: 20
    },
    _lsAppSettings,
    window.__desktopAppSettings || {}
  );
  applyThemeFromSettings(window.__desktopAppSettings.theme);

  function normalizeThemeName(theme) {
    const t = String(theme || "").trim().toLowerCase();
    if (t === "dark") return "dark";
    if (t === "high-contrast") return "high-contrast";
    return "light";
  }

  function applyThemeFromSettings(theme) {
    const norm = normalizeThemeName(theme);
    document.documentElement.classList.toggle("light", norm === "light");
    document.documentElement.classList.toggle("high-contrast", norm === "high-contrast");
    const tBtn = document.getElementById("btn-theme-toggle");
    if (tBtn) {
      const toDark = norm === "light";
      const moon = '<svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
      const sun = '<svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
      tBtn.innerHTML = toDark ? moon : sun;
      tBtn.setAttribute("aria-label", toDark ? "Switch to Dark theme" : "Switch to Light theme");
      tBtn.title = toDark ? "Switch to Dark theme" : "Switch to Light theme";
    }
    if (typeof sceneDirty !== "undefined") sceneDirty = true;
    if (typeof requestRender === "function") requestRender();
  }

  window.toggleDesktopTheme = function () {
    const cur = normalizeThemeName(
      document.documentElement.classList.contains("high-contrast")
        ? "high-contrast"
        : (document.documentElement.classList.contains("light") ? "light" : "dark")
    );
    const nextTheme = cur === "light" ? "dark" : "light";
    window.__desktopAppSettings.theme = nextTheme;
    try { localStorage.setItem(APP_SETTINGS_LS_KEY, JSON.stringify(window.__desktopAppSettings)); } catch (e) {}
    applyThemeFromSettings(nextTheme);
    if (typeof window.announceStatus === "function") {
      const label = nextTheme === "light" ? "Light Paper" : "Dark Blueprint";
      window.announceStatus(`Theme changed to ${label}`);
    }
    if (hasTauri) {
      invoke("save_app_settings", { settings: window.__desktopAppSettings }).catch(() => {});
    }
  };

  function populateSettingsModalFields() {
    const cfg = window.__desktopAppSettings || {};
    const st = window.__desktopWorkspaceStatus || null;
    const pathEl = document.getElementById("set-workspace-path");
    const statEl = document.getElementById("set-workspace-status");
    const themeEl = document.getElementById("set-theme");
    const contEl = document.getElementById("set-contingency");
    const watchEl = document.getElementById("set-auto-watch");
    const ownerEl = document.getElementById("set-owner-name");
    const emailEl = document.getElementById("set-owner-email");
    const phoneEl = document.getElementById("set-owner-phone");
    const defDirEl = document.getElementById("set-default-props-dir");
    const destDirEl = document.getElementById("set-backup-dest-dir");
    const rateEl = document.getElementById("set-default-labor-rate");
    const unitsEl = document.getElementById("set-units");
    const retEl = document.getElementById("set-backup-retention");
    if (pathEl) pathEl.value = cfg.workspacePath || (st && st.workspacePath) || "";
    if (statEl) {
      if (!hasTauri) statEl.textContent = "Browser Mode";
      else statEl.textContent = st && st.exists ? "Connected" : "Path Missing";
    }
    if (themeEl) themeEl.value = normalizeThemeName(cfg.theme);
    if (contEl) contEl.value = String(cfg.contingencyPct !== undefined ? cfg.contingencyPct : 15);
    if (watchEl) watchEl.checked = cfg.autoWatchDrive !== false;
    if (ownerEl) ownerEl.value = cfg.ownerName || "";
    if (emailEl) emailEl.value = cfg.ownerEmail || "";
    if (phoneEl) phoneEl.value = cfg.ownerPhone || "";
    if (defDirEl) defDirEl.value = cfg.defaultPropertiesDir || "";
    if (destDirEl) destDirEl.value = cfg.backupDestinationDir || "";
    if (rateEl) rateEl.value = String(cfg.defaultLaborRate !== undefined ? cfg.defaultLaborRate : 0);
    if (unitsEl) unitsEl.value = cfg.preferredUnits === "metric" ? "metric" : "imperial";
    if (retEl) retEl.value = String(Math.max(3, Math.min(200, Math.round(Number(cfg.backupRetention) || 20))));
    const tourChkEl = document.getElementById("set-show-startup-tour");
    if (tourChkEl) {
      const tourSt = typeof window.getStartupTourState === "function" ? window.getStartupTourState() : null;
      tourChkEl.checked = Boolean(tourSt ? tourSt.showOnStartup : cfg.showStartupOverview);
    }
    if (typeof window.syncWhatsNewBadgeUI === "function") {
      window.syncWhatsNewBadgeUI();
    }
    const verEl = document.getElementById("set-app-version");
    const localVer = window.__PARCELCRAFT_BUILD_VERSION || "3.5.0";
    if (verEl) verEl.textContent = `v${localVer}`;
    if (hasTauri && verEl) {
      invoke("get_app_version").then((v) => { if (v) verEl.textContent = `v${v}`; }).catch(() => {});
    }
  }

  const SETTINGS_SECTION_TITLES = {
    general: "General",
    appearance: "Appearance",
    estimates: "Estimates",
    backups: "Backups",
    ai: "Local AI",
    privacy: "Privacy",
    updates: "Updates"
  };

  window.markSettingsDirty = function (isDirty) {
    const note = document.getElementById("settings-save-note");
    if (!note) return false;
    const dirty = isDirty !== false;
    note.textContent = dirty ? "You have unsaved changes" : "Changes apply after you save";
    note.setAttribute("data-state", dirty ? "dirty" : "idle");
    return dirty;
  };

  window.setSettingsSection = function (secId) {
    const clean = SETTINGS_SECTION_TITLES[secId] ? secId : "general";
    if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
      document.querySelectorAll("[data-settings-nav]").forEach((btn) => {
        btn.setAttribute("data-active", btn.getAttribute("data-settings-nav") === clean ? "true" : "false");
      });
      document.querySelectorAll("[data-settings-sec]").forEach((sec) => {
        sec.setAttribute("data-active", sec.getAttribute("data-settings-sec") === clean ? "true" : "false");
      });
    }
    if (typeof setWorkspaceBreadcrumb === "function") {
      setWorkspaceBreadcrumb([
        { label: "Settings", onClick: () => window.setSettingsSection("general") },
        { label: SETTINGS_SECTION_TITLES[clean] }
      ]);
    }
    if (clean === "backups") {
      if (typeof window.refreshWorkspaceBackupsUI === "function") window.refreshWorkspaceBackupsUI();
      if (typeof window.refreshPropertyZipEstimateUI === "function") window.refreshPropertyZipEstimateUI();
    }
    if (clean === "updates" && typeof window.refreshWorkspaceHealthUI === "function") {
      window.refreshWorkspaceHealthUI();
    }
    if (clean === "ai" && typeof window.refreshLocalAiSettingsUI === "function") {
      window.refreshLocalAiSettingsUI();
    }
    return clean;
  };

  window.openDesktopSettingsModal = async function (initialSection) {
    const modal = document.getElementById("settings-modal");
    if (!modal) return;
    if (hasTauri) {
      try {
        const cfg = await invoke("get_app_settings");
        if (cfg) window.__desktopAppSettings = cfg;
        const st = await invoke("get_workspace_status");
        window.__desktopWorkspaceStatus = st;
      } catch (e) {}
    }
    const confirmBox = document.getElementById("set-wipe-confirm-box");
    if (confirmBox) confirmBox.style.display = "none";
    const progBox = document.getElementById("set-wipe-progress-box");
    if (progBox) { progBox.style.display = "none"; progBox.innerHTML = ""; }
    const doneRow = document.getElementById("set-wipe-done-row");
    if (doneRow) doneRow.style.display = "none";
    const wipeManaged = document.getElementById("set-wipe-managed-props");
    if (wipeManaged) wipeManaged.checked = false;
    populateSettingsModalFields();
    window.markSettingsDirty(false);
    if (typeof setActiveWorkspace === "function") {
      setActiveWorkspace("settings", { silent: true });
    } else {
      modal.style.display = "flex";
    }
    window.setSettingsSection(initialSection || "general");
    if (typeof window.refreshWorkspaceBackupsUI === "function") {
      window.refreshWorkspaceBackupsUI();
    }
    if (typeof window.refreshPropertyZipEstimateUI === "function") {
      window.refreshPropertyZipEstimateUI();
    }
    if (typeof window.refreshWorkspaceHealthUI === "function") {
      window.refreshWorkspaceHealthUI();
    }
    if (typeof window.refreshLocalAiSettingsUI === "function") {
      window.refreshLocalAiSettingsUI();
    }
  };

  window.closeDesktopSettingsModal = function () {
    const confirmBox = document.getElementById("set-wipe-confirm-box");
    if (confirmBox) confirmBox.style.display = "none";
    if (typeof goBackWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "settings") {
      goBackWorkspace("3d");
      return;
    }
    const modal = document.getElementById("settings-modal");
    if (modal) modal.style.display = "none";
  };

  window.promptWipePersonalDataUI = function (show) {
    const confirmBox = document.getElementById("set-wipe-confirm-box");
    if (!confirmBox) return false;
    if (show) {
      const progBox = document.getElementById("set-wipe-progress-box");
      if (progBox) { progBox.style.display = "none"; progBox.innerHTML = ""; }
      const doneRow = document.getElementById("set-wipe-done-row");
      if (doneRow) doneRow.style.display = "none";
    }
    confirmBox.style.display = show ? "flex" : "none";
    return Boolean(show);
  };

  window.clearTemporaryAppCacheUI = async function () {
    const badgeEl = document.getElementById("set-privacy-status");
    const btnEl = document.getElementById("btn-clear-temp-cache");
    if (btnEl) btnEl.disabled = true;
    try {
      let clearedKeys = 0;
      const purgePropFn = _getPrivacyFn("purgePropertyBrowserCache");
      if (purgePropFn) {
        clearedKeys = purgePropFn();
      }
      if (hasTauri) {
        await invoke("clear_webview_temp_cache");
      }
      if (badgeEl) {
        badgeEl.textContent = "Cache Cleared";
        badgeEl.className = "equip-badge ACTIVE";
      }
      showDesktopToast(
        "Temporary Cache Cleared",
        hasTauri
          ? "Cleared Windows temporary app cache without touching your saved property folders."
          : `Cleared ${clearedKeys} temporary browser cache item(s).`,
        { hideFileActions: true }
      );
      return { ok: true, clearedKeys };
    } catch (err) {
      if (badgeEl) {
        badgeEl.textContent = "Clear Error";
        badgeEl.className = "equip-badge SAFETY";
      }
      showDesktopToast("Cache Clear Error", String(err || "Unable to clear temporary cache"), { hideFileActions: true, urgent: true });
      return { ok: false, error: String(err) };
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  };

  window.finishWipeAndStartFreshUI = function () {
    const progBox = document.getElementById("set-wipe-progress-box");
    if (progBox) { progBox.style.display = "none"; progBox.innerHTML = ""; }
    const doneRow = document.getElementById("set-wipe-done-row");
    if (doneRow) doneRow.style.display = "none";
    window.closeDesktopSettingsModal();
    if (typeof openOnboardingWizard === "function") openOnboardingWizard(0);
    return true;
  };

  window.confirmWipePersonalDataUI = async function () {
    const managedEl = document.getElementById("set-wipe-managed-props");
    const includeManagedProperties = Boolean(managedEl && managedEl.checked);
    const confirmBox = document.getElementById("set-wipe-confirm-box");
    const confirmBtn = document.getElementById("btn-wipe-personal-confirm");
    const badgeEl = document.getElementById("set-privacy-status");
    const progBox = document.getElementById("set-wipe-progress-box");
    const doneRow = document.getElementById("set-wipe-done-row");
    const prevRegList = typeof getPropertyRegistryList === "function" ? getPropertyRegistryList() : [];
    const fallbackDisconnectedCount = Array.isArray(prevRegList) ? prevRegList.length : 0;

    if (confirmBtn) confirmBtn.disabled = true;
    let rustRes = null;
    try {
      if (hasTauri) {
        rustRes = await invoke("wipe_local_personal_data", { includeManagedProperties });
      }

      let clearedBrowserKeys = 0;
      const purgeAllFn = _getPrivacyFn("purgeAllAppBrowserCache");
      if (purgeAllFn) {
        clearedBrowserKeys = Number(purgeAllFn()) || 0;
      } else {
        try {
          if (typeof localStorage !== "undefined") {
            clearedBrowserKeys += Number(localStorage.length || 0);
            if (localStorage.clear) localStorage.clear();
          }
        } catch (e) {}
        try { if (typeof sessionStorage !== "undefined" && sessionStorage.clear) sessionStorage.clear(); } catch (e) {}
      }

      const resetMemFn = _getPrivacyFn("resetAllInMemoryPropertyState");
      if (resetMemFn) {
        resetMemFn({ clearRegistry: true });
      }
      PV_STATE.photos = [];
      PV_STATE.loaded = false;
      DV_STATE.docs = [];
      DV_STATE.loaded = false;
      window.__desktopWorkspaceStatus = null;
      window.__desktopAppSettings = {
        workspacePath: "",
        theme: "light",
        contingencyPct: 15,
        autoWatchDrive: true,
        ownerName: "",
        ownerEmail: "",
        ownerPhone: "",
        defaultPropertiesDir: "",
        backupDestinationDir: "",
        defaultLaborRate: 0,
        preferredUnits: "imperial",
        backupRetention: 20
      };
      window.__parcelCraftUxMode = "simple";
      window.__parcelCraftTextScale = "standard";
      if (typeof applyUxModeToDom === "function") applyUxModeToDom("simple");
      if (typeof applyTextScaleToDom === "function") applyTextScaleToDom("standard");
      applyThemeFromSettings("light");
      if (managedEl) managedEl.checked = false;
      populateSettingsModalFields();
      if (badgeEl) {
        badgeEl.textContent = "Wiped & Reset";
        badgeEl.className = "equip-badge ACTIVE";
      }
      const brandBtn = document.getElementById("brand-property-btn");
      if (brandBtn) {
        brandBtn.textContent = "New Property";
        brandBtn.title = "Switch or edit your active property";
      }
      if (typeof syncPropertyHeaderBranding === "function") syncPropertyHeaderBranding();
      if (typeof populatePresetSelect === "function") populatePresetSelect();
      if (typeof populateScenarioSelect === "function") populateScenarioSelect();
      if (typeof renderSetupChecklistUI === "function") renderSetupChecklistUI();
      if (typeof getActiveWorkspace === "function" && getActiveWorkspace() === "home" && typeof renderDashboardModal === "function") {
        renderDashboardModal();
      }
      if (typeof sceneDirty !== "undefined") { sceneDirty = true; }
      if (typeof shadowDirty !== "undefined") { shadowDirty = true; }
      if (typeof requestRender === "function") requestRender();

      const prefsErasedCount = rustRes && Number.isFinite(Number(rustRes.preferencesCleared))
        ? Number(rustRes.preferencesCleared)
        : clearedBrowserKeys;
      const propsDisconnectedCount = rustRes && Number.isFinite(Number(rustRes.propertiesDisconnected))
        ? Number(rustRes.propertiesDisconnected)
        : fallbackDisconnectedCount;
      const dbVacuumed = Boolean(rustRes && rustRes.vacuumed);
      const webviewCleared = Boolean(rustRes && rustRes.browsingDataCleared);
      const managedDeleted = Boolean(rustRes ? rustRes.managedPropertiesRemoved : includeManagedProperties);

      const stepsDone = [
        `Saved contact details and app preferences erased (${prefsErasedCount} setting${prefsErasedCount === 1 ? "" : "s"} cleared)`,
        `Saved property links disconnected (${propsDisconnectedCount} property link${propsDisconnectedCount === 1 ? "" : "s"} removed)`,
        dbVacuumed
          ? "Internal app database scrubbed and compacted on disk (WAL truncated + VACUUM)"
          : "Internal app records cleared from local workspace memory",
        webviewCleared
          ? `Windows temporary app cache cleared (${clearedBrowserKeys} cached browser item${clearedBrowserKeys === 1 ? "" : "s"} + webview cache erased)`
          : `Temporary app cache cleared (${clearedBrowserKeys} cached item${clearedBrowserKeys === 1 ? "" : "s"} erased)`,
        "Open screens, undo history, setup wizard drafts, and assistant chat reset",
        includeManagedProperties
          ? (managedDeleted
              ? "Local app-folder property copies: Deleted from ParcelCraft's internal Properties folder"
              : "Local app-folder property copies: Checked (no internal copies were present)")
          : "Local app-folder property copies: Kept intact"
      ];
      const externalSafeMsg = "External property folders (such as Google Drive, OneDrive, USB drives, or Documents) were not deleted or modified.";

      if (confirmBox) confirmBox.style.display = "none";
      if (progBox) {
        progBox.style.display = "flex";
        progBox.innerHTML =
          `<div style="font-weight:600; color:var(--foreground); margin-bottom:4px;">Reset complete — verified cleanup receipt</div>` +
          stepsDone.map((label) =>
            `<div class="pc-wipe-step-row"><span class="pc-wipe-step-ok">&#10003;</span><span>${_escBackupHtml(label)}</span></div>`
          ).join("") +
          `<div class="pc-set-desc" style="margin-top:6px; padding:8px 10px; border-radius:6px; background:var(--surface-subtle); border:1px solid var(--border); color:var(--foreground);">${_escBackupHtml(externalSafeMsg)}</div>`;
      }
      if (doneRow) doneRow.style.display = "flex";

      const receipt = {
        timestamp: new Date().toISOString(),
        preferencesCleared: prefsErasedCount,
        propertiesDisconnected: propsDisconnectedCount,
        browserKeysCleared: clearedBrowserKeys,
        databaseVacuumed: dbVacuumed,
        webviewCacheCleared: webviewCleared,
        includeManagedProperties,
        managedPropertiesRemoved: managedDeleted,
        externalFoldersSafe: true,
        externalReassurance: externalSafeMsg,
        awaitingStartFreshClick: true,
        steps: stepsDone.slice(),
        rustResult: rustRes
      };
      window.__pcLastWipeSummary = receipt;
      showDesktopToast(
        "Reset Complete — Review Receipt",
        "Review your cleanup receipt below, then select Done — Start Fresh to open the Welcome Setup Wizard.",
        { hideFileActions: true }
      );
      return { ok: true, receipt, rustResult: rustRes, includeManagedProperties, steps: stepsDone };
    } catch (err) {
      if (badgeEl) {
        badgeEl.textContent = "Wipe Error";
        badgeEl.className = "equip-badge SAFETY";
      }
      showDesktopToast("Reset Error", String(err || "Unable to complete wipe"), { hideFileActions: true, urgent: true });
      return { ok: false, error: String(err) };
    } finally {
      if (confirmBtn) confirmBtn.disabled = false;
    }
  };

  window.__pcPrivacyApi = Object.assign({}, window.__pcPrivacyApi || {}, {
    promptWipePersonalDataUI: window.promptWipePersonalDataUI,
    clearTemporaryAppCacheUI: window.clearTemporaryAppCacheUI,
    confirmWipePersonalDataUI: window.confirmWipePersonalDataUI,
    finishWipeAndStartFreshUI: window.finishWipeAndStartFreshUI
  });

  window.resetWorkspacePathDefault = function () {
    const pathEl = document.getElementById("set-workspace-path");
    if (pathEl) pathEl.value = (window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.workspacePath) || "";
  };

  let _hydrateWorkspaceFn = null;

  window.saveDesktopSettingsUI = async function () {
    const pathEl = document.getElementById("set-workspace-path");
    const themeEl = document.getElementById("set-theme");
    const contEl = document.getElementById("set-contingency");
    const watchEl = document.getElementById("set-auto-watch");
    const ownerEl = document.getElementById("set-owner-name");
    const emailEl = document.getElementById("set-owner-email");
    const phoneEl = document.getElementById("set-owner-phone");
    const defDirEl = document.getElementById("set-default-props-dir");
    const destDirEl = document.getElementById("set-backup-dest-dir");
    const rateEl = document.getElementById("set-default-labor-rate");
    const unitsEl = document.getElementById("set-units");
    const retEl = document.getElementById("set-backup-retention");
    const tourChkEl = document.getElementById("set-show-startup-tour");
    const prevCfg = window.__desktopAppSettings || {};

    const contNum = parseFloat(contEl ? contEl.value : "15");
    const rateNum = parseFloat(rateEl ? rateEl.value : "0");
    const retNum = parseInt(retEl ? retEl.value : "20", 10);
    const showStartupOverview = tourChkEl ? Boolean(tourChkEl.checked) : Boolean(prevCfg.showStartupOverview);
    const nextCfg = {
      workspacePath: (pathEl && pathEl.value.trim()) || "",
      theme: normalizeThemeName(themeEl ? themeEl.value : "light"),
      contingencyPct: Number.isFinite(contNum) ? Math.max(0, Math.min(100, contNum)) : 15,
      autoWatchDrive: watchEl ? Boolean(watchEl.checked) : true,
      ownerName: (ownerEl && ownerEl.value.trim()) || "",
      ownerEmail: (emailEl && emailEl.value.trim()) || "",
      ownerPhone: (phoneEl && phoneEl.value.trim()) || "",
      defaultPropertiesDir: (defDirEl && defDirEl.value.trim()) || "",
      backupDestinationDir: (destDirEl && destDirEl.value.trim()) || "",
      defaultLaborRate: Number.isFinite(rateNum) ? Math.max(0, Math.min(500, rateNum)) : 0,
      preferredUnits: unitsEl && unitsEl.value === "metric" ? "metric" : "imperial",
      backupRetention: Number.isFinite(retNum) ? Math.max(3, Math.min(200, retNum)) : 20,
      showStartupOverview,
      startupOverviewCompleted: Boolean(prevCfg.startupOverviewCompleted || showStartupOverview),
      lastSeenWhatsNewVersion: String(prevCfg.lastSeenWhatsNewVersion || "")
    };
    if (typeof window.onToggleShowStartupTourSettingUI === "function" && tourChkEl) {
      window.onToggleShowStartupTourSettingUI(showStartupOverview);
    }

    try { localStorage.setItem(APP_SETTINGS_LS_KEY, JSON.stringify(nextCfg)); } catch (e) {}

    if (hasTauri) {
      try {
        const saved = await invoke("save_app_settings", { settings: nextCfg });
        window.__desktopAppSettings = saved || nextCfg;
        PV_STATE.loaded = false;
        DV_STATE.loaded = false;
        if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
      } catch (err) {
        showDesktopToast("Settings Error", String(err || "Unable to save settings"), { hideFileActions: true });
        return;
      }
    } else {
      window.__desktopAppSettings = nextCfg;
    }

    applyThemeFromSettings(window.__desktopAppSettings.theme);
    const rmModal = document.getElementById("roadmap-modal");
    if (rmModal && rmModal.style.display === "flex" && typeof renderRoadmapModal === "function") {
      renderRoadmapModal();
    }
    const saveNote = document.getElementById("settings-save-note");
    if (saveNote) {
      const t = new Date();
      saveNote.textContent = `Saved at ${t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
      saveNote.setAttribute("data-state", "saved");
    }
    const destMsg = nextCfg.backupDestinationDir
      ? `Preferences saved. Backups will mirror to ${nextCfg.backupDestinationDir}.`
      : "Your preferences are stored on this computer.";
    showDesktopToast(
      "Settings saved",
      destMsg,
      { hideFileActions: true }
    );
  };

  let _pendingRestoreFilename = null;

  function _formatBackupBytes(bytes) {
    const b = Number(bytes || 0);
    if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    if (b >= 1024) return `${Math.round(b / 1024)} KB`;
    return `${b} B`;
  }

  function _escBackupHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
  }

  window.promptRestoreBackupUI = function (filename) {
    _pendingRestoreFilename = filename || null;
    if (Array.isArray(window.__lastWorkspaceBackups)) {
      _renderWorkspaceBackupsList(window.__lastWorkspaceBackups);
    }
    if (filename) {
      if (typeof window.previewWorkspaceBackupDiffUI === "function") {
        window.previewWorkspaceBackupDiffUI(filename);
      }
    } else if (typeof window.closeBackupDiffPreviewUI === "function") {
      window.closeBackupDiffPreviewUI();
    }
  };

  window.formatBackupDiffSummaryHtml = function (diff) {
    const d = diff || {};
    const fmtDelta = (val) => {
      const n = Number(val || 0);
      if (n > 0) return `<span class="equip-badge ACTIVE">+${n}</span>`;
      if (n < 0) return `<span class="equip-badge MAINTENANCE">${n}</span>`;
      return `<span class="gap-chip">No change</span>`;
    };
    const row = (label, liveVal, bkVal, deltaVal) => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:4px 0; border-top:1px solid var(--border);">
        <span>${_escBackupHtml(label)}</span>
        <span style="display:inline-flex; align-items:center; gap:6px;">
          <span style="color:var(--muted-foreground);">${Number(liveVal || 0)} &rarr; <strong>${Number(bkVal || 0)}</strong></span>
          ${fmtDelta(deltaVal)}
        </span>
      </div>`;
    const renamed = String(d.backupProfileName || "") !== String(d.liveProfileName || "");
    const intOk = Boolean(d.integrityOk);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:5px;">
        <div style="min-width:0;">
          <strong>Preview Diff: ${_escBackupHtml(d.filename || "Snapshot")}</strong>
          <div style="color:var(--muted-foreground);">${_escBackupHtml(_formatBackupBytes(d.backupSizeBytes))} · Property: ${renamed ? `<span>${_escBackupHtml(d.liveProfileName || "")} &rarr; <strong>${_escBackupHtml(d.backupProfileName || "")}</strong></span>` : `<strong>${_escBackupHtml(d.backupProfileName || "")}</strong>`}</div>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <span class="equip-badge ${intOk ? "ACTIVE" : "SAFETY"}">${intOk ? "Integrity OK" : "Check Failed"}</span>
          <button class="ot-chip" onclick="closeBackupDiffPreviewUI()">Close preview</button>
        </div>
      </div>
      ${row("Buildings", d.liveStructures, d.backupStructures, d.deltaStructures)}
      ${row("Plans", d.liveScenarios, d.backupScenarios, d.deltaScenarios)}
      ${row("Rooms", d.liveRooms, d.backupRooms, d.deltaRooms)}
      ${row("Saved Records", d.liveRecords, d.backupRecords, d.deltaRecords)}
      <div style="margin-top:6px; color:var(--muted-foreground);">Restoring automatically saves a Safety Copy of your current database before replacing anything.</div>`;
  };

  window.closeBackupDiffPreviewUI = function () {
    const el = document.getElementById("set-backup-diff-preview");
    if (el) {
      el.style.display = "none";
      el.innerHTML = "";
    }
  };

  window.previewWorkspaceBackupDiffUI = async function (filename) {
    const el = document.getElementById("set-backup-diff-preview");
    if (!el || !filename) return null;
    el.style.display = "block";
    if (!hasTauri) {
      el.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px;"><span>Live SQLite backup diff preview runs in ParcelCraft Desktop.</span><button class="ot-chip" onclick="closeBackupDiffPreviewUI()">Close preview</button></div>`;
      return null;
    }
    el.innerHTML = `<div style="color:var(--muted-foreground);">Inspecting snapshot ${_escBackupHtml(filename)} (read-only)…</div>`;
    try {
      const diff = await invoke("preview_workspace_backup_diff", { filename });
      el.innerHTML = window.formatBackupDiffSummaryHtml(diff);
      return diff;
    } catch (err) {
      el.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px;"><span style="color:var(--accent-red);">Could not inspect backup: ${_escBackupHtml(err)}</span><button type="button" class="ot-chip" onclick="closeBackupDiffPreviewUI()">Close preview</button></div>`;
      return null;
    }
  };

  function _renderWorkspaceBackupsList(items) {
    const listEl = document.getElementById("set-backup-list");
    if (!listEl) return;
    window.__lastWorkspaceBackups = Array.isArray(items) ? items : [];
    if (!window.__lastWorkspaceBackups.length) {
      listEl.innerHTML = `<div style="font-size:12.5px; color:var(--muted-foreground);">No backup snapshots yet. Click <strong>Save Backup Now</strong> to create one.</div>`;
      return;
    }
    listEl.innerHTML = window.__lastWorkspaceBackups.map((bk) => {
      const fn = String(bk.filename || "");
      const dt = bk.createdTs ? new Date(Number(bk.createdTs) * 1000).toLocaleString() : "Saved snapshot";
      const sizeStr = _formatBackupBytes(bk.sizeBytes);
      const isPending = _pendingRestoreFilename === fn;
      const isSafety = fn.startsWith("parcelcraft_pre_restore_");
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:5px 8px; border:1px solid var(--border); border-radius:6px; background:var(--background); font-size:12.5px;">
          <div style="min-width:0;">
            <div style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${_escBackupHtml(fn)}${isSafety ? ' <span class="gap-chip">Safety Copy</span>' : ""}</div>
            <div style="color:var(--muted-foreground);">${_escBackupHtml(dt)} · ${_escBackupHtml(sizeStr)}</div>
          </div>
          <div style="display:flex; gap:4px; flex-shrink:0;">
            <button type="button" class="ot-chip" onclick="previewWorkspaceBackupDiffUI('${_escBackupHtml(fn)}')">Preview diff</button>
            ${isPending
              ? `<button type="button" class="ot-chip" style="background:var(--danger); border-color:var(--danger); color:var(--danger-foreground);" onclick="restoreWorkspaceBackupUI('${_escBackupHtml(fn)}')">Confirm restore</button><button type="button" class="ot-chip" onclick="promptRestoreBackupUI(null)">Cancel</button>`
              : `<button type="button" class="ot-chip" onclick="promptRestoreBackupUI('${_escBackupHtml(fn)}')">Restore</button>`}
          </div>
        </div>`;
    }).join("");
  }

  window.refreshWorkspaceHealthUI = async function () {
    const badgeEl = document.getElementById("set-health-badge");
    const sumEl = document.getElementById("set-health-summary");
    if (!sumEl) return null;
    const diag = typeof window.getParcelCraftDiagnostics === "function"
      ? window.getParcelCraftDiagnostics()
      : { version: "7.8.0", structureCount: 0, roomCount: 0, scenarioCount: 0, lastFrameMs: 0, frameCount: 0, renderErrors: 0 };
    if (!hasTauri) {
      if (badgeEl) {
        badgeEl.textContent = diag.renderErrors === 0 ? "Healthy" : `${diag.renderErrors} Render Warn`;
        badgeEl.className = `equip-badge ${diag.renderErrors === 0 ? "ACTIVE" : "MAINTENANCE"}`;
      }
      sumEl.textContent = `Browser Preview · v${diag.version} · ${diag.structureCount} buildings · ${diag.roomCount} rooms · ${diag.scenarioCount} plans · Last 3D frame: ${diag.lastFrameMs} ms (${diag.frameCount} frames, ${diag.renderErrors} errors)`;
      return diag;
    }
    try {
      const h = await invoke("get_workspace_health");
      const ok = Boolean(h && h.integrityOk) && diag.renderErrors === 0;
      if (badgeEl) {
        badgeEl.textContent = ok ? "Healthy" : "Check Needed";
        badgeEl.className = `equip-badge ${ok ? "ACTIVE" : "SAFETY"}`;
      }
      sumEl.textContent = `SQLite ${h.integrityOk ? "Integrity OK" : "Check Failed"} · ${String(h.journalMode || "wal").toUpperCase()} · ${_formatBackupBytes(h.dbSizeBytes)} · ${h.structureCount} buildings · ${h.scenarioCount} plans · ${h.collectionRecordCount} records · ${h.backupCount} backups · Last 3D frame: ${diag.lastFrameMs} ms`;
      return { ...diag, dbHealth: h };
    } catch (err) {
      if (badgeEl) {
        badgeEl.textContent = "Unavailable";
        badgeEl.className = "equip-badge MAINTENANCE";
      }
      sumEl.textContent = `Health check note: ${String(err || "Desktop database not ready")} · Last 3D frame: ${diag.lastFrameMs} ms`;
      return diag;
    }
  };

  window.__getIndexedWorkspacePhotos = () => (Array.isArray(PV_STATE.photos) ? PV_STATE.photos.slice() : []);
  window.__readWorkspacePhotoDataUrl = readPhotoDataUrl;

  window.refreshLocalAiSettingsUI = async function () {
    const hwEl = document.getElementById("set-ai-hw-summary");
    const stEl = document.getElementById("set-ai-engine-status");
    const badgeEl = document.getElementById("ai-engine-badge");
    const epEl = document.getElementById("set-ai-endpoint");
    const listEl = document.getElementById("set-ai-model-list");
    if (!hwEl || !listEl) return null;

    const renderCatalog = (models, recId) => {
      listEl.innerHTML = `<div class="pc-set-group">
        <h3 class="pc-set-group-title">Suggested local models</h3>
        <div class="pc-set-card">${models.map((m) => {
          const isRec = m.id === recId;
          const statusTxt = m.installed
            ? (m.validGguf ? `Installed (${m.sizeGb} GB)` : "Invalid model file")
            : `${m.sizeGb} GB · requires ${m.minRamGb} GB memory`;
          const delBtn = m.installed && hasTauri
            ? `<button type="button" class="pc-btn-ghost pc-btn-ghost-danger" onclick="deleteLocalAiModelUI('${_escBackupHtml(m.filename)}')">Remove</button>`
            : "";
          return `
            <div class="pc-item-row">
              <div class="pc-item-row-main">
                <div class="pc-item-row-name">
                  <strong>${_escBackupHtml(m.name)}</strong>
                  ${isRec ? '<span class="pc-status-tag">Recommended</span>' : ""}
                  ${m.supportsVision ? '<span class="pc-status-tag">Photo reading</span>' : ""}
                </div>
                <div class="equip-meta">${_escBackupHtml(m.filename)} · ${_escBackupHtml(statusTxt)}</div>
              </div>
              ${delBtn ? `<div class="pc-item-row-actions">${delBtn}</div>` : ""}
            </div>`;
        }).join("")}</div>
      </div>`;
    };

    if (!hasTauri) {
      window.__localAiEngineOnline = false;
      hwEl.textContent = "Using the built-in assistant. Open the desktop app to detect local AI engines and models on this computer.";
      if (stEl) { stEl.textContent = "Built-in assistant"; stEl.className = "equip-badge ACTIVE"; }
      if (badgeEl) badgeEl.textContent = "Built-in assistant";
      renderCatalog([
        { id: "qwen3-4b-q4", name: "Fast Laptop (Qwen3 4B Q4)", filename: "qwen3-4b-instruct-q4_k_m.gguf", sizeGb: 2.5, minRamGb: 8, supportsVision: false, installed: false, validGguf: false },
        { id: "qwen3-8b-q4", name: "Balanced Desktop (Qwen3 8B Q4)", filename: "qwen3-8b-instruct-q4_k_m.gguf", sizeGb: 5.2, minRamGb: 12, supportsVision: false, installed: false, validGguf: false },
        { id: "gemma3-12b-vision-q4", name: "Pro + Vision (Gemma 3 12B Q4)", filename: "gemma-3-12b-it-q4_k_m.gguf", sizeGb: 8.5, minRamGb: 24, supportsVision: true, installed: false, validGguf: false }
      ], "qwen3-8b-q4");
      return null;
    }

    try {
      const rep = await invoke("get_local_ai_status");
      const running = (rep.engines || []).find((e) => e.running);
      window.__localAiEngineOnline = Boolean(running);
      if (running && epEl) epEl.value = running.baseUrl;
      hwEl.textContent = `${rep.hardware.summary} · Models folder: ${rep.modelsDir}`;
      if (stEl) {
        stEl.textContent = running ? `Connected: ${running.label}` : "Built-in assistant";
        stEl.className = `equip-badge ${running ? "ACTIVE" : "MAINTENANCE"}`;
      }
      if (badgeEl) badgeEl.textContent = running ? `Local AI: ${running.label}` : "Built-in assistant";
      renderCatalog(rep.models || [], rep.hardware.recommendedModelId);
      return rep;
    } catch (err) {
      hwEl.textContent = `Local AI status note: ${String(err || "Unavailable")}`;
      return null;
    }
  };

  window.openLocalAiModelsFolderUI = async function () {
    if (!hasTauri) {
      showDesktopToast("Desktop App Only", "Models folder (%LOCALAPPDATA%\\ParcelCraft\\models) opens in ParcelCraft Desktop.", { hideFileActions: true });
      return;
    }
    try {
      const dir = await invoke("open_local_ai_models_folder");
      showDesktopToast("Models Folder Opened", dir, { hideFileActions: true });
    } catch (err) {
      showDesktopToast("Folder Error", String(err || "Could not open models folder"), { hideFileActions: true, urgent: true });
    }
  };

  window.deleteLocalAiModelUI = async function (filename) {
    if (!hasTauri || !filename) return;
    try {
      await invoke("delete_local_ai_model", { filename });
      showDesktopToast("Model Removed", filename, { hideFileActions: true });
      await window.refreshLocalAiSettingsUI();
    } catch (err) {
      showDesktopToast("Delete Error", String(err || "Could not delete model"), { hideFileActions: true, urgent: true });
    }
  };

  window.pruneWorkspaceBackupsUI = async function () {
    const statEl = document.getElementById("set-backup-status");
    const retEl = document.getElementById("set-backup-retention");
    const keepLatest = Math.max(3, Math.min(200, parseInt(retEl ? retEl.value : String((window.__desktopAppSettings && window.__desktopAppSettings.backupRetention) || 20), 10) || 20));
    if (!hasTauri) {
      if (statEl) statEl.textContent = "Desktop App Only";
      showDesktopToast("Cleanup Available in Desktop App", `Keeps your latest ${keepLatest} snapshots automatically.`, { hideFileActions: true });
      return 0;
    }
    try {
      const removed = await invoke("prune_workspace_backups", { keepLatest });
      if (statEl) statEl.textContent = removed > 0 ? `Cleaned ${removed} old` : "All within limit";
      showDesktopToast("Backups Cleaned", removed > 0 ? `Removed ${removed} older backup(s), kept latest ${keepLatest}.` : `No backups exceeded your limit of ${keepLatest}.`, { hideFileActions: true });
      await window.refreshWorkspaceBackupsUI();
      return removed;
    } catch (err) {
      showDesktopToast("Cleanup Error", String(err || "Could not prune backups"), { hideFileActions: true, urgent: true });
      return 0;
    }
  };

  window.refreshWorkspaceBackupsUI = async function () {
    const listEl = document.getElementById("set-backup-list");
    if (!listEl) return [];
    if (!hasTauri) {
      listEl.innerHTML = `<div style="font-size:12.5px; color:var(--muted-foreground);">Backup snapshots and 1-click restore are available in the ParcelCraft desktop app.</div>`;
      return [];
    }
    try {
      const items = await invoke("list_workspace_backups");
      _renderWorkspaceBackupsList(items);
      return items;
    } catch (err) {
      listEl.innerHTML = `<div style="font-size:12.5px; color:var(--accent-red);">Could not load backups: ${_escBackupHtml(err)}</div>`;
      return [];
    }
  };

  window.restoreWorkspaceBackupUI = async function (filename) {
    if (!filename) return;
    _pendingRestoreFilename = null;
    if (!hasTauri) {
      showDesktopToast("Desktop App Required", "Open ParcelCraft desktop to restore database snapshots.", { hideFileActions: true });
      return;
    }
    const statEl = document.getElementById("set-backup-status");
    if (statEl) statEl.textContent = "Restoring…";
    try {
      const res = await invoke("restore_workspace_backup", { filename });
      if (statEl) statEl.textContent = "Restored";
      if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
      await window.refreshWorkspaceBackupsUI();
      showDesktopToast("Backup Restored", `Restored ${filename}. Safety copy saved to ${res.relPath}`, { hideFileActions: true });
    } catch (err) {
      if (statEl) statEl.textContent = "Restore Failed";
      showDesktopToast("Restore Error", String(err || "Could not restore backup"), { hideFileActions: true, urgent: true });
      await window.refreshWorkspaceBackupsUI();
    }
  };

  window.createAutoSafetyBackup = async function (reason) {
    if (!hasTauri) return null;
    try {
      const res = await invoke("backup_workspace_metadata");
      const statEl = document.getElementById("set-backup-status");
      if (statEl) statEl.textContent = `Safety copy saved (${reason || "auto"})`;
      return res;
    } catch (_) {
      return null;
    }
  };

  window.runWorkspaceBackupUI = async function () {
    const statEl = document.getElementById("set-backup-status");
    const btnEl = document.getElementById("btn-backup-now");
    if (!hasTauri) {
      if (statEl) statEl.textContent = "Browser Mode";
      return window.savePropertyBundleAsUI();
    }
    if (btnEl) btnEl.disabled = true;
    if (statEl) statEl.textContent = "Backing up…";
    try {
      const res = await invoke("backup_workspace_metadata");
      if (res && res.mirrorWarning) {
        if (statEl) statEl.textContent = `Local saved · external offline`;
        showDesktopToast("Local Backup Saved — Destination Offline", res.mirrorWarning, { hideFileActions: true, urgent: true });
      } else if (res && res.mirrorPath) {
        if (statEl) statEl.textContent = `Saved + mirrored (${_formatBackupBytes(res.totalBytes)})`;
        showDesktopToast("Backup Saved & Mirrored", `Local: ${res.relPath} · External: ${res.mirrorPath}`, { hideFileActions: true });
      } else {
        if (statEl) statEl.textContent = `Saved (${_formatBackupBytes(res.totalBytes)})`;
        showDesktopToast("Backup Complete", `Saved snapshot -> ${res.backupDir || res.relPath}`, { hideFileActions: true });
      }
      await window.refreshWorkspaceBackupsUI();
      return res;
    } catch (err) {
      if (statEl) statEl.textContent = "Backup Failed";
      showDesktopToast("Backup Error", String(err || "Unable to create backup"), { hideFileActions: true, urgent: true });
      return null;
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  };

  window.browseBackupDestinationFolderUI = async function () {
    const destEl = document.getElementById("set-backup-dest-dir");
    if (!hasTauri) {
      showDesktopToast("Desktop Folder Picker", "Open ParcelCraft Desktop to choose a local cloud or USB backup folder, or use Save archive as to download anywhere.", { hideFileActions: true });
      return null;
    }
    try {
      const chosen = await invoke("pick_backup_destination_folder");
      if (chosen && destEl) {
        destEl.value = chosen;
        if (typeof window.markSettingsDirty === "function") window.markSettingsDirty(true);
        showDesktopToast("Backup Folder Selected", `${chosen} — click Save changes to activate automatic mirroring.`, { hideFileActions: true });
      }
      return chosen || null;
    } catch (err) {
      showDesktopToast("Folder Picker Error", String(err || "Could not open folder picker"), { hideFileActions: true, urgent: true });
      return null;
    }
  };

  window.savePropertyBundleAsUI = async function () {
    const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Full_Property_Bundle_${today}.json`;
    const bundleObj = typeof buildFullPropertyExportBundle === "function"
      ? buildFullPropertyExportBundle()
      : { schema_version: "7.6.0", exported_at: new Date().toISOString(), profile: {} };
    const jsonText = JSON.stringify(bundleObj, null, 2);

    if (hasTauri) {
      try {
        const defaultDir = (document.getElementById("set-backup-dest-dir")?.value || (window.__desktopAppSettings && window.__desktopAppSettings.backupDestinationDir) || "").trim() || null;
        const saved = await invoke("save_export_file_as", {
          defaultFilename: fname,
          content: jsonText,
          base64Payload: null,
          defaultDir
        });
        if (!saved) return null;
        showDesktopToast("Backup Saved", saved.savedPath || saved.relPath, { hideFileActions: true });
        return saved;
      } catch (err) {
        showDesktopToast("Save As Failed", String(err || "Unable to save backup file"), { hideFileActions: true, urgent: true });
        return null;
      }
    }

    if (typeof triggerTextDownload === "function") {
      triggerTextDownload(fname, jsonText, "application/json", "Backups");
    }
    showDesktopToast("Backup Downloaded", `${fname} saved to your browser Downloads folder.`, { hideFileActions: true });
    return { relPath: fname, savedPath: fname, bytes: jsonText.length };
  };

  window.refreshPropertyZipEstimateUI = async function () {
    const estEl = document.getElementById("set-zip-size-est");
    const incMediaEl = document.getElementById("set-zip-include-media");
    const includeMedia = incMediaEl ? Boolean(incMediaEl.checked) : true;
    if (!estEl) return null;
    if (!hasTauri) {
      try {
        const b = typeof buildFullPropertyExportBundle === "function" ? JSON.stringify(buildFullPropertyExportBundle()) : "{}";
        const gj = typeof buildPropertyGeoJsonExport === "function" ? buildPropertyGeoJsonExport() : "{}";
        const approxBytes = b.length + gj.length + 2048;
        estEl.textContent = `~${_formatBackupBytes(approxBytes)} (web bundle)`;
        return { estimatedZipBytesCore: approxBytes, estimatedZipBytesWithMedia: approxBytes, mediaFileCount: 0 };
      } catch (_) {
        estEl.textContent = "Ready";
        return null;
      }
    }
    try {
      const est = await invoke("estimate_property_zip_archive");
      const bytes = includeMedia ? est.estimatedZipBytesWithMedia : est.estimatedZipBytesCore;
      estEl.textContent = includeMedia
        ? `~${_formatBackupBytes(bytes)} (${est.mediaFileCount} media file${est.mediaFileCount === 1 ? "" : "s"})`
        : `~${_formatBackupBytes(bytes)} (DB + JSON + GIS)`;
      return est;
    } catch (_) {
      estEl.textContent = "Ready";
      return null;
    }
  };

  window.exportFullPropertyArchiveZipUI = async function (useSaveAs) {
    const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Property_Archive_${today}.zip`;
    const incMediaEl = document.getElementById("set-zip-include-media");
    const includeMedia = incMediaEl ? Boolean(incMediaEl.checked) : true;
    const stripExifEl = document.getElementById("set-zip-strip-exif");
    const stripPhotoExif = stripExifEl ? Boolean(stripExifEl.checked) : false;
    const bundleObj = typeof buildFullPropertyExportBundle === "function"
      ? buildFullPropertyExportBundle()
      : { schema_version: "7.6.0", exported_at: new Date().toISOString(), profile: { name: "Property" }, structures: [] };
    const bundleJson = JSON.stringify(bundleObj, null, 2);
    const boundaryGeojson = typeof buildPropertyGeoJsonExport === "function" ? buildPropertyGeoJsonExport() : "";

    if (hasTauri) {
      const btnEl = document.getElementById(useSaveAs ? "btn-export-zip-save-as" : "btn-export-zip-archive");
      if (btnEl) btnEl.disabled = true;
      try {
        const res = await invoke("export_property_zip_archive", {
          filename: fname,
          bundleJson,
          boundaryGeojson: boundaryGeojson || null,
          includeMedia,
          useSaveAs: Boolean(useSaveAs),
          stripPhotoExif
        });
        if (!res) return null;
        showDesktopToast(
          "Property Archive Saved",
          `${res.savedPath || res.relPath} (${_formatBackupBytes(res.bytes)})${stripPhotoExif && includeMedia ? " · Photo EXIF GPS stripped" : ""}`,
          { hideFileActions: true }
        );
        return res;
      } catch (err) {
        showDesktopToast("Archive Export Failed", String(err || "Unable to build .zip archive"), { hideFileActions: true, urgent: true });
        return null;
      } finally {
        if (btnEl) btnEl.disabled = false;
      }
    }

    if (typeof buildStoreZipJs === "function") {
      const readme = [
        "ParcelCraft Portable Property Archive (.zip)",
        "============================================",
        "- Full_Property_Bundle.json : Complete property bundle validated against JSON Schema 2020-12",
        "- Parcel_Boundary.geojson   : WGS84 (EPSG:4326) georeferenced parcel boundary and site features"
      ].join("\n");
      const zipBytes = buildStoreZipJs([
        { name: "README_ARCHIVE.txt", data: readme },
        { name: "Full_Property_Bundle.json", data: bundleJson },
        { name: "Parcel_Boundary.geojson", data: boundaryGeojson }
      ]);
      if (typeof triggerBinaryDownload === "function") {
        await triggerBinaryDownload(fname, zipBytes, "application/zip", "Backups");
      }
      showDesktopToast("Property Archive Downloaded", `${fname} (${_formatBackupBytes(zipBytes.byteLength)}) saved to Downloads.`, { hideFileActions: true });
      return { relPath: fname, savedPath: fname, bytes: zipBytes.byteLength };
    }
    return null;
  };

  window.exportSanitizedPhotosZipUI = async function (stripPhotoExif = true) {
    const slug = typeof getActivePropertySlug === "function" ? getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Shared_Photos_${today}.zip`;
    if (hasTauri) {
      try {
        const res = await invoke("export_sanitized_photos_zip", {
          filename: fname,
          stripPhotoExif: Boolean(stripPhotoExif),
          useSaveAs: true
        });
        if (!res) return null;
        showDesktopToast(
          "Shared Photos Archive Saved",
          `${res.savedPath || res.relPath} (${_formatBackupBytes(res.bytes)})${stripPhotoExif ? " · Home GPS & camera metadata stripped" : ""}`,
          { hideFileActions: true }
        );
        return res;
      } catch (err) {
        showDesktopToast("Photo Export Failed", String(err || "Unable to export shared photos .zip"), { hideFileActions: true, urgent: true });
        return null;
      }
    }
    showDesktopToast(
      "Desktop App Required for Photo Disk Archive",
      "Share-safe photo .zip export strips JPEG EXIF GPS tags directly from workspace photos on desktop.",
      { hideFileActions: true }
    );
    return null;
  };

  window.restorePropertyArchiveZipUI = async function () {
    if (!hasTauri) {
      const fileInp = document.getElementById("set-zip-restore-input");
      if (fileInp) {
        fileInp.value = "";
        fileInp.click();
      }
      return null;
    }
    const btnEl = document.getElementById("btn-restore-zip-archive");
    if (btnEl) btnEl.disabled = true;
    try {
      const res = await invoke("restore_property_zip_archive", { zipBase64: null });
      if (!res) return null;
      if (!res.restoredDb && res.bundleJson && typeof importFullPropertyBundleObject === "function") {
        const parsed = JSON.parse(res.bundleJson);
        importFullPropertyBundleObject(parsed);
      } else if (_hydrateWorkspaceFn) {
        await _hydrateWorkspaceFn(true);
      }
      await window.refreshWorkspaceBackupsUI();
      const safetyNote = res.preRestoreRelPath ? ` Pre-restore safety snapshot saved to ${res.preRestoreRelPath}.` : "";
      showDesktopToast(
        "Property Archive Restored",
        `Restored database${res.restoredMediaFiles ? ` and ${res.restoredMediaFiles} media file(s)` : ""}.${safetyNote}`,
        { hideFileActions: true }
      );
      return res;
    } catch (err) {
      showDesktopToast("Archive Restore Failed", String(err || "Unable to restore .zip archive"), { hideFileActions: true, urgent: true });
      return null;
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  };

  window.onRestorePropertyZipFilePickedUI = function (inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || typeof FileReader === "undefined") return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const u8 = new Uint8Array(reader.result);
        const entries = typeof parseStoreZipJs === "function" ? parseStoreZipJs(u8) : null;
        const bundleEntry = entries && entries["Full_Property_Bundle.json"];
        if (!bundleEntry) {
          throw new Error("Archive does not contain Full_Property_Bundle.json.");
        }
        if (typeof buildFullPropertyExportBundle === "function") {
          window.__pcPreRestoreSafetyBundle = buildFullPropertyExportBundle();
        }
        const parsed = JSON.parse(bundleEntry.text());
        if (typeof importFullPropertyBundleObject === "function") {
          importFullPropertyBundleObject(parsed);
        }
        showDesktopToast("Property Archive Restored", `Restored ${file.name} (automatic pre-restore safety snapshot retained in session).`, { hideFileActions: true });
      } catch (err) {
        showDesktopToast("Archive Restore Failed", String(err && err.message ? err.message : err), { hideFileActions: true, urgent: true });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  window.openAndRefreshPhotoVault = openAndRefreshPhotoVault;
  window.refreshPhotoVault = refreshPhotoVault;
  window.setPhotoVaultCategory = setPhotoVaultCategory;
  window.onPhotoVaultSearch = onPhotoVaultSearch;
  window.clearPhotoVaultSearch = clearPhotoVaultSearch;
  window.togglePhotoVaultContextFilter = togglePhotoVaultContextFilter;
  window.openPhotoVaultForSelection = openPhotoVaultForSelection;
  window.openPhotoLightbox = openPhotoLightbox;
  window.closePhotoLightbox = closePhotoLightbox;
  window.stepPhotoLightbox = stepPhotoLightbox;
  window.applyLightboxPhotoAs3dOverlay = applyLightboxPhotoAs3dOverlay;
  window.openActiveLightboxPhoto = openActiveLightboxPhoto;
  window.revealActiveLightboxPhoto = revealActiveLightboxPhoto;

  // --------------------------------------------------------------------------
  // 2C. Drive Docs & Manuals Vault + Bookmarks / Maintenance Log Hooks
  // --------------------------------------------------------------------------
  const DV_STATE = {
    docs: [],
    filtered: [],
    loaded: false,
    loading: false,
    category: "ALL",
    query: ""
  };

  const DOC_CAT_IDS = [
    ["ALL", "dv-cat-ALL"],
    ["Manuals", "dv-cat-Manuals"],
    ["Warranties", "dv-cat-Warranties"],
    ["Projects", "dv-cat-Projects"],
    ["Receipts", "dv-cat-Receipts"],
    ["Legal & Title", "dv-cat-Legal"],
    ["Exports", "dv-cat-Exports"]
  ];

  function applyDocVaultFilters() {
    const q = DV_STATE.query.trim().toLowerCase();
    DV_STATE.filtered = DV_STATE.docs.filter((d) => {
      if (DV_STATE.category !== "ALL" && d.category !== DV_STATE.category) return false;
      if (!q) return true;
      const hay = `${d.fileName} ${d.folder} ${d.relPath} ${d.category} ${d.ext}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderDocVaultList() {
    const listEl = document.getElementById("doc-vault-list");
    const stat = document.getElementById("doc-vault-count");
    const clearBtn = document.getElementById("doc-vault-clear");
    if (!listEl || !stat) return;

    if (clearBtn) clearBtn.style.display = DV_STATE.query ? "flex" : "none";
    DOC_CAT_IDS.forEach(([catName, elemId]) => {
      const btn = document.getElementById(elemId);
      if (btn) btn.setAttribute("data-active", DV_STATE.category === catName ? "true" : "false");
    });

    listEl.innerHTML = "";
    if (!hasTauri) {
      stat.textContent = "Desktop App Required";
      listEl.innerHTML = `<div class="insp-card" style="margin:8px;"><div class="insp-label">Workspace Docs &amp; Manuals Vault</div><div class="insp-prose">Open <strong>ParcelCraft</strong> Desktop to browse PDFs, manuals, warranties, receipts, and exported sheets from your property workspace.</div></div>`;
      return;
    }
    if (DV_STATE.loading) {
      stat.textContent = "Scanning Workspace…";
      listEl.innerHTML = `<div style="padding:18px; text-align:center; color:var(--muted-foreground);">Indexing documents in active property workspace…</div>`;
      return;
    }

    applyDocVaultFilters();
    const totalAll = DV_STATE.docs.length;
    const totalMatch = DV_STATE.filtered.length;
    stat.textContent = totalMatch === totalAll ? `${totalAll} docs` : `${totalMatch} / ${totalAll} docs`;

    if (totalMatch === 0) {
      listEl.innerHTML = `<div class="insp-card" style="margin:8px;"><div class="insp-prose">No matching documents found. Clear the filter or click <strong>Refresh</strong>.</div></div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    DV_STATE.filtered.slice(0, 200).forEach((d) => {
      const row = document.createElement("div");
      row.className = "doc-row";
      row.title = d.relPath;

      const top = document.createElement("div");
      top.style.cssText = "display:flex; align-items:center; justify-content:space-between; gap:6px;";
      const left = document.createElement("div");
      left.style.cssText = "display:flex; align-items:center; gap:6px; min-width:0;";
      const extSpan = document.createElement("span");
      extSpan.className = "doc-ext";
      extSpan.textContent = d.ext;
      const nameSpan = document.createElement("span");
      nameSpan.style.cssText = "font-weight:600; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
      nameSpan.textContent = d.fileName;
      left.appendChild(extSpan);
      left.appendChild(nameSpan);

      const acts = document.createElement("div");
      acts.style.cssText = "display:flex; gap:4px; flex-shrink:0;";
      const openBtn = document.createElement("button");
      openBtn.className = "ot-chip";
      openBtn.textContent = "Open";
      openBtn.onclick = () => window.openWorkspaceDocByPath(d.relPath);
      const revBtn = document.createElement("button");
      revBtn.className = "ot-chip";
      revBtn.textContent = "Folder";
      revBtn.onclick = () => window.revealWorkspaceDocByPath(d.relPath);
      acts.appendChild(openBtn);
      acts.appendChild(revBtn);

      top.appendChild(left);
      top.appendChild(acts);

      const meta = document.createElement("div");
      meta.style.cssText = "font-size:12px; color:var(--muted-foreground); display:flex; justify-content:space-between; gap:6px;";
      const folderEl = document.createElement("span");
      folderEl.style.cssText = "white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
      const dt = formatDateShort(d.modifiedSecs);
      folderEl.textContent = `${d.category} · ${d.folder}${dt ? " · " + dt : ""}`;
      const szEl = document.createElement("span");
      szEl.textContent = formatBytes(d.sizeBytes);
      meta.appendChild(folderEl);
      meta.appendChild(szEl);

      row.appendChild(top);
      row.appendChild(meta);
      frag.appendChild(row);
    });
    listEl.appendChild(frag);
  }

  async function refreshDocVault(forceRescan = false) {
    if (!hasTauri) {
      renderDocVaultList();
      return;
    }
    if (DV_STATE.loaded && !forceRescan) {
      renderDocVaultList();
      return;
    }
    DV_STATE.loading = true;
    renderDocVaultList();
    try {
      const list = await invoke("list_workspace_documents_index");
      DV_STATE.docs = Array.isArray(list) ? list : [];
      DV_STATE.loaded = true;
    } catch (err) {
      DV_STATE.docs = [];
      showDesktopToast("Document Scan Error", String(err || "Unable to list workspace docs"), { hideFileActions: true });
    } finally {
      DV_STATE.loading = false;
      renderDocVaultList();
      if (typeof window.__refreshLibraryVaultView === "function") window.__refreshLibraryVaultView();
    }
  }

  window.openAndRefreshDocVault = () => refreshDocVault(false);
  window.refreshDocVault = refreshDocVault;
  window.setDocVaultCategory = (cat) => {
    DV_STATE.category = cat || "ALL";
    renderDocVaultList();
  };
  window.onDocVaultSearch = (val) => {
    DV_STATE.query = String(val || "");
    renderDocVaultList();
  };
  window.clearDocVaultSearch = () => {
    DV_STATE.query = "";
    const inp = document.getElementById("doc-vault-search");
    if (inp) inp.value = "";
    renderDocVaultList();
  };
  window.openDocVaultSearch = (code, name) => {
    const keywords = ["furnace", "water", "panel", "generator", "well", "garage", "softener", "dryer", "washer", "heater", "dehumidifier", "roof", "septic"];
    const combined = `${code || ""} ${name || ""}`.toLowerCase();
    const hitKw = keywords.find((kw) => combined.includes(kw)) || String(name || code || "").trim().split(/\s+/)[0] || "";
    const targetCat = hitKw ? "ALL" : "Manuals";
    DV_STATE.category = targetCat;
    DV_STATE.query = hitKw;
    const inp = document.getElementById("doc-vault-search");
    if (inp) inp.value = hitKw;
    if (typeof openFieldDocsModal === "function") {
      if (typeof setFdocDocsFilterUI === "function") setFdocDocsFilterUI(targetCat, hitKw);
      openFieldDocsModal("docs");
      return;
    }
    refreshDocVault(false);
  };
  window.openWorkspaceDocByPath = (relPath) => invoke("open_workspace_file", { relPath }).catch(() => {});
  window.revealWorkspaceDocByPath = (relPath) => invoke("reveal_workspace_file", { relPath }).catch(() => {});
  window.__pcMediaVaultBridge = {
    hasTauri,
    getPhotosState: () => PV_STATE,
    getDocsState: () => DV_STATE,
    refreshPhotoVault,
    refreshDocVault,
    openPhotoLightbox,
    readPhotoDataUrl
  };

  const _useLocalPropStorage = !hasTauri && !(typeof window !== "undefined" && window.__PARCELCRAFT_WEB_APP__);
  if (!Array.isArray(window.__customBookmarks)) {
    if (!_useLocalPropStorage) {
      window.__customBookmarks = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem("parcelcraft_bookmarks_v1") || "[]");
        window.__customBookmarks = Array.isArray(saved) ? saved : [];
      } catch (e) {
        window.__customBookmarks = [];
      }
    }
  }
  if (!Array.isArray(window.__maintenanceLog)) {
    if (!_useLocalPropStorage) {
      window.__maintenanceLog = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem("parcelcraft_maint_log_v1") || "[]");
        window.__maintenanceLog = Array.isArray(saved) ? saved : [];
      } catch (e) {
        window.__maintenanceLog = [];
      }
    }
  }
  if (!Array.isArray(window.__shoppingChecklist)) {
    if (!_useLocalPropStorage) {
      window.__shoppingChecklist = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem("parcelcraft_shopping_v1") || "[]");
        window.__shoppingChecklist = Array.isArray(saved) ? saved : [];
      } catch (e) {
        window.__shoppingChecklist = [];
      }
    }
  }
  if (!Array.isArray(window.__inspectionChecklists)) {
    if (!_useLocalPropStorage) {
      window.__inspectionChecklists = [];
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem("parcelcraft_inspections_v1") || "[]");
        window.__inspectionChecklists = Array.isArray(saved) ? saved : [];
      } catch (e) {
        window.__inspectionChecklists = [];
      }
    }
  }
  if (!Array.isArray(window.__activePropertyEquipment) && _useLocalPropStorage) {
    try {
      const saved = JSON.parse(localStorage.getItem("parcelcraft_equipment_v1") || "[]");
      window.__activePropertyEquipment = Array.isArray(saved) ? saved : [];
    } catch (e) {
      window.__activePropertyEquipment = [];
    }
  } else if (!Array.isArray(window.__activePropertyEquipment) && !_useLocalPropStorage) {
    window.__activePropertyEquipment = [];
  }

  if (hasTauri) {
    window.__persistCustomBookmarks = () =>
      trackedSaveInvoke("save_workspace_bookmarks", { bookmarks: window.__customBookmarks || [] }, 0)
        .then((cnt) => {
          showDesktopToast("Camera View Saved", `${cnt} bookmark(s) saved`, { hideFileActions: true });
          return cnt;
        });
    window.__persistMaintenanceLog = () =>
      trackedSaveInvoke("save_workspace_maintenance_log", { entries: window.__maintenanceLog || [] }, 0);
    window.__persistShoppingChecklist = () =>
      trackedSaveInvoke("save_workspace_shopping_checklist", { items: window.__shoppingChecklist || [] }, 0);
    window.__persistInspectionChecklists = () =>
      trackedSaveInvoke("save_workspace_inspection_checklists", { items: window.__inspectionChecklists || [] }, 0);
    window.__persistCostBook = (costBook) =>
      trackedSaveInvoke("save_workspace_cost_book", { costBook: costBook || { diyHourlyRate: 0, overrides: {} } }, null);
    window.__persistWbsState = (wbsState) =>
      trackedSaveInvoke("save_workspace_wbs_state", { wbsState: wbsState || { monthlyBudgetUsd: 2500, workPackages: {} } }, 0);
    window.__persistPanelEdits = (items) =>
      trackedSaveInvoke("save_workspace_panel_edits", { items: items || [] }, 0);
    window.__persistWaterState = (items) =>
      trackedSaveInvoke("save_workspace_water_state", { items: items || [] }, 0);
    window.__persistGapState = (items) =>
      trackedSaveInvoke("save_workspace_gap_state", { items: items || [] }, 0);
    window.__persistFieldNotes = (items) =>
      trackedSaveInvoke("save_workspace_field_notes", { items: items || [] }, 0);
    window.__appendFieldCaptureMd = (noteMd) =>
      invoke("append_field_capture_note_md", { noteMd: String(noteMd || "") }).catch(() => null);
    window.__persistContractorQuotes = (items) =>
      trackedSaveInvoke("save_workspace_contractor_quotes", { items: items || [] }, 0);
    window.__persistPropertyEquipment = (items) =>
      trackedSaveInvoke("save_property_equipment", { items: items || [] }, 0);
    window.__persistPropertyRooms = (items) =>
      trackedSaveInvoke("save_property_rooms", { items: items || [] }, 0);
    window.__persistPropertySiteFeatures = (items) =>
      trackedSaveInvoke("save_property_site_features", { items: items || [] }, 0);
    window.__persistCustomGaps = (items) =>
      trackedSaveInvoke("save_property_custom_gaps", { items: items || [] }, 0);
    window.__persistWbsPlan = (plan) =>
      trackedSaveInvoke("save_workspace_wbs_plan", { plan: plan || { work_packages: [] } }, null);
    window.__persistPanelsRows = (rows) =>
      trackedSaveInvoke("save_workspace_panels_rows", { rows: rows || [] }, 0);
    window.__persistWaterRows = (rows) =>
      trackedSaveInvoke("save_workspace_water_rows", { rows: rows || [] }, 0);
    window.__persistPropertyAccounts = (items) =>
      trackedSaveInvoke("save_property_accounts", { items: items || [] }, 0);
    window.__persistPropertyLabTests = (items) =>
      trackedSaveInvoke("save_property_lab_tests", { items: items || [] }, 0);
    window.__persistPropertyExpenses = (items) =>
      trackedSaveInvoke("save_property_expenses", { items: items || [] }, 0);
    window.__persistPropertyHistory = (items) =>
      trackedSaveInvoke("save_property_history", { items: items || [] }, 0);
    window.__persistMaintenanceTasks = (items) =>
      trackedSaveInvoke("save_maintenance_tasks", { items: items || [] }, 0);

    window.__persistPropertyProfile = async (profile) => {
      try {
        const saved = await invoke("save_property_profile", { profile });
        window.__registeredProperties = await invoke("list_registered_properties").catch(() => window.__registeredProperties || []);
        if (typeof renderPropertyHubModal === "function" && document.getElementById("property-modal")?.style.display === "flex") {
          renderPropertyHubModal();
        }
        return saved;
      } catch (e) {
        return null;
      }
    };
    window.__createPropertyWorkspace = async (workspacePath, profile, starterStructures) => {
      try {
        const prop = await invoke("create_new_property", {
          workspacePath,
          profile,
          starterStructures: starterStructures || []
        });
        PV_STATE.loaded = false;
        DV_STATE.loaded = false;
        if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
        showDesktopToast("Property Created", `${prop.name || profile.name} (${prop.code || profile.code})`, { hideFileActions: true });
        return prop;
      } catch (err) {
        showDesktopToast("Property Error", String(err || "Unable to create property"), { hideFileActions: true });
        return null;
      }
    };
    window.__openExistingPropertyFolder = async (workspacePath, name) => {
      try {
        const prop = await invoke("open_existing_property_folder", { workspacePath, name: name || null });
        PV_STATE.loaded = false;
        DV_STATE.loaded = false;
        if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
        showDesktopToast("Property Folder Opened", `${prop.name} -> ${prop.workspacePath}`, { hideFileActions: true });
        return prop;
      } catch (err) {
        showDesktopToast("Open Folder Error", String(err || "Folder could not be opened"), { hideFileActions: true });
        return null;
      }
    };
    window.__switchActiveProperty = async (propertyId) => {
      try {
        const prop = await invoke("switch_active_property", { propertyId });
        PV_STATE.loaded = false;
        DV_STATE.loaded = false;
        if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
        if (prop) showDesktopToast("Switched Active Property", `${prop.name} (${prop.code})`, { hideFileActions: true });
        return prop;
      } catch (err) {
        showDesktopToast("Switch Error", String(err || "Unable to switch property"), { hideFileActions: true });
        return null;
      }
    };
    window.__removePropertyRegistration = async (propertyId) => {
      try {
        await invoke("remove_property_registration", { propertyId });
        window.__registeredProperties = await invoke("list_registered_properties").catch(() => []);
        if (typeof renderPropertyHubModal === "function") renderPropertyHubModal();
      } catch (e) {}
    };
    window.__savePropertyStructureRemote = (structure) =>
      invoke("save_property_structure", { structure }).catch(() => null);
    window.__deletePropertyStructureRemote = (structureId) =>
      invoke("delete_property_structure", { structureId }).catch(() => null);
    window.__pickWorkspaceFolderNative = () =>
      invoke("pick_workspace_folder");
    window.__registerImportedSeedProperty = async (seedObj) => {
      try {
        const prop = await invoke("register_imported_seed_property", { seed: seedObj });
        PV_STATE.loaded = false;
        DV_STATE.loaded = false;
        if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
        return prop;
      } catch (err) {
        return null;
      }
    };
    window.importLegacyWorkspaceNow = async () => {
      try {
        const res = await invoke("import_legacy_workspace_data");
        if (_hydrateWorkspaceFn) await _hydrateWorkspaceFn(true);
        showDesktopToast("Workspace Rescanned", `Imported ${res.scenariosImported || 0} scenarios, ${res.structuresImported || 0} structures into SQLite`, { hideFileActions: true });
        return res;
      } catch (err) {
        showDesktopToast("Import Error", String(err || "Unable to rescan folder"), { hideFileActions: true });
        return null;
      }
    };
  }

  function _setUpdateUiState(statusText, notesText, isAvailable, badgeClass = "ACTIVE") {
    const stEl = document.getElementById("set-update-status");
    const ntEl = document.getElementById("set-update-notes");
    const instBtn = document.getElementById("btn-install-update");
    if (stEl) {
      stEl.textContent = statusText;
      stEl.className = `equip-badge ${badgeClass}`;
    }
    if (ntEl && notesText) ntEl.textContent = notesText;
    if (instBtn) instBtn.style.display = isAvailable ? "inline-flex" : "none";
  }

  window.dismissUpdateBanner = function () {
    const b = document.getElementById("update-banner");
    if (b) b.style.display = "none";
  };

  window.checkAppUpdateUI = async function (silent = false) {
    const curVer = window.__PARCELCRAFT_BUILD_VERSION || "3.5.0";
    if (!hasTauri) {
      _setUpdateUiState(
        `v${curVer} Web Preview`,
        `Running ParcelCraft v${curVer} in browser mode. Use the installed Windows app for 1-click signed auto-updates.`,
        false,
        "MAINTENANCE"
      );
      return { currentVersion: curVer, available: false, browserMode: true };
    }
    if (!silent) _setUpdateUiState("Checking…", "Contacting release feed for signed updates…", false, "MAINTENANCE");
    try {
      const res = await invoke("check_app_update");
      const verEl = document.getElementById("set-app-version");
      if (verEl && res && res.currentVersion) verEl.textContent = `v${res.currentVersion}`;
      if (res && res.available) {
        _setUpdateUiState(`v${res.latestVersion} Ready`, res.notes || res.message || `ParcelCraft v${res.latestVersion} is ready to install.`, true, "ACTIVE");
        const banner = document.getElementById("update-banner");
        const bTxt = document.getElementById("upd-banner-text");
        if (bTxt) bTxt.textContent = `ParcelCraft v${res.latestVersion} Available`;
        if (banner) banner.style.display = "flex";
        if (!silent) showDesktopToast("Update Available", `ParcelCraft v${res.latestVersion} ready to install`, { hideFileActions: true });
      } else {
        if (!silent) {
          _setUpdateUiState("Up to Date", (res && res.message) || `ParcelCraft v${curVer} is current.`, false, "ACTIVE");
        }
      }
      return res;
    } catch (err) {
      if (!silent) _setUpdateUiState("Offline / Pending", String(err || "Unable to reach release feed"), false, "MAINTENANCE");
      return { currentVersion: curVer, available: false, error: String(err) };
    }
  };

  window.installAppUpdateUI = async function () {
    if (!hasTauri) return false;
    _setUpdateUiState("Downloading…", "Downloading, verifying signature, and preparing in-place update…", false, "MAINTENANCE");
    const chkBtn = document.getElementById("btn-check-update");
    if (chkBtn) chkBtn.disabled = true;
    try {
      await invoke("install_app_update");
      return true;
    } catch (err) {
      _setUpdateUiState("Update Failed", String(err || "Install failed"), false, "SAFETY");
      showDesktopToast("Update Error", String(err || "Update failed"), { hideFileActions: true });
      return false;
    } finally {
      if (chkBtn) chkBtn.disabled = false;
    }
  };

  window.__pcUpdaterApi = {
    checkAppUpdateUI: window.checkAppUpdateUI,
    installAppUpdateUI: window.installAppUpdateUI,
    dismissUpdateBanner: window.dismissUpdateBanner
  };

  if (!hasTauri) return;

  // --------------------------------------------------------------------------
  // 3. Automatic Google Drive Scenario Sync, Hydration & 10s Live Drive Watcher
  // --------------------------------------------------------------------------
  const syncCustomScenariosToDrive = () => {
    if (typeof SCEN_STATE === "undefined") return;
    if (_syncTimer) clearTimeout(_syncTimer);
    _syncTimer = setTimeout(() => {
      _lastLocalSaveTs = Date.now();
      const custom = (SCEN_STATE.scenarios || []).filter((s) => !s.locked);
      invoke("sync_workspace_scenarios", { scenarios: custom }).catch(() => {});
    }, 180);
  };

  if (typeof saveScenariosToStorage === "function") {
    const origSave = saveScenariosToStorage;
    saveScenariosToStorage = function () {
      origSave();
      syncCustomScenariosToDrive();
    };
  }

  window.openDriveWorkspaceFolder = function () {
    return invoke("open_workspace_folder").catch(() => {});
  };

  window.getDesktopWorkspaceStatus = function () {
    return invoke("get_workspace_status");
  };

  window.listDesktopWorkspacePhotos = function () {
    return invoke("list_workspace_photos");
  };

  function updateBrandPillTooltip(status) {
    const brand = document.getElementById("brand-property-btn") || document.querySelector(".brand-pill");
    const prof = (typeof getActivePropertyProfile === "function") ? getActivePropertyProfile() : (window.__activePropertyProfile || {});
    if (brand) {
      const nameTxt = String((prof && prof.name) || (status && status.propertyName) || "My Property").trim() || "My Property";
      brand.textContent = nameTxt.length > 20 ? nameTxt.slice(0, 18) + "…" : nameTxt;
      if (status && status.exists) {
        const photoCnt = status.totalPhotoCount || status.photoCount || 0;
        brand.title = `${nameTxt} · ${status.workspacePath} (${photoCnt} photos) — Click to switch or edit your property`;
      } else {
        brand.title = "Switch, Create, or Configure Active Property";
      }
    }
  }

  function mergeDriveScenariosIntoState(driveScenarios, status, syncIfEmpty) {
    if (typeof SCEN_STATE === "undefined") return;
    const asBuilt = (typeof createBaselineOnlyScenarios === "function" ? createBaselineOnlyScenarios()[0] : null)
      || (SCEN_STATE.scenarios || []).find((s) => s.locked)
      || createDefaultScenarios()[0];
    if (Array.isArray(driveScenarios) && driveScenarios.length > 0) {
      const byId = new Map();
      driveScenarios.forEach((ds) => {
        if (ds && ds.id && ds.id !== AS_BUILT_SCENARIO_ID) {
          byId.set(ds.id, Object.assign({}, ds, { locked: false }));
        }
      });
      SCEN_STATE.scenarios = [asBuilt, ...Array.from(byId.values())];
      if (!SCEN_STATE.scenarios.some((s) => s.id === SCEN_STATE.activeId)) {
        SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
      }
      if (typeof populateScenarioSelect === "function") populateScenarioSelect();
      if (typeof renderPlannerPane === "function") renderPlannerPane();
      if (typeof sceneDirty !== "undefined") {
        sceneDirty = true;
        shadowDirty = true;
      }
      if (typeof requestRender === "function") requestRender();
    } else {
      SCEN_STATE.scenarios = [asBuilt];
      SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
      if (typeof populateScenarioSelect === "function") populateScenarioSelect();
      if (typeof renderPlannerPane === "function") renderPlannerPane();
      if (syncIfEmpty && status && status.exists) {
        syncCustomScenariosToDrive();
      }
    }
  }

  let _lastDigest = null;

  async function hydrateWorkspace(fromSettingsChange = false) {
    try {
      if (!fromSettingsChange) {
        const cfg = await invoke("get_app_settings").catch(() => null);
        if (cfg) {
          window.__desktopAppSettings = cfg;
          applyThemeFromSettings(cfg.theme);
        }
      }
      // Strictly isolate active property state & purge legacy browser cache before hydrating SQLite
      PV_STATE.photos = [];
      PV_STATE.loaded = false;
      DV_STATE.docs = [];
      DV_STATE.loaded = false;
      const _purgeHydrate = _getPrivacyFn("purgePropertyBrowserCache");
      if (_purgeHydrate) {
        _purgeHydrate();
      }
      const _resetHydrate = _getPrivacyFn("resetAllInMemoryPropertyState");
      if (_resetHydrate) {
        _resetHydrate({ clearRegistry: false });
      } else {
        window.__wbsPlanData = typeof createEmptyWbsPlan === "function" ? createEmptyWbsPlan() : { work_packages: [] };
        window.__drivePanelsRows = [];
        window.__driveWaterRows = [];
        window.__activePropertyRooms = [];
        window.__activePropertySiteFeatures = [];
        window.__customDataGaps = [];
        window.__propertyAccounts = [];
        window.__propertyLabTests = [];
        window.__propertyExpenses = [];
        window.__propertyHistory = [];
        window.__photoTagOverrides = {};
        window.__parcelCraftActiveRichPack = null;
        if (typeof SCEN_STATE !== "undefined") {
          SCEN_STATE.scenarios = typeof createBaselineOnlyScenarios === "function" ? createBaselineOnlyScenarios() : [createDefaultScenarios()[0]];
          SCEN_STATE.activeId = AS_BUILT_SCENARIO_ID;
        }
      }

      const regList = await invoke("list_registered_properties").catch(() => []);
      if (Array.isArray(regList)) {
        window.__registeredProperties = regList;
      }

      const status = await invoke("get_workspace_status");
      window.__desktopWorkspaceStatus = status;

      const prof = await invoke("get_property_profile").catch(() => null);
      const structs = await invoke("list_property_structures").catch(() => []);
      const equip = await invoke("load_property_equipment").catch(() => []);
      const rooms = await invoke("load_property_rooms").catch(() => []);
      const siteFeatures = await invoke("load_property_site_features").catch(() => []);
      const customGaps = await invoke("load_property_custom_gaps").catch(() => []);
      const accounts = await invoke("load_property_accounts").catch(() => []);
      const labTests = await invoke("load_property_lab_tests").catch(() => []);
      const expenses = await invoke("load_property_expenses").catch(() => []);
      const history = await invoke("load_property_history").catch(() => []);
      const maintTasks = await invoke("load_maintenance_tasks").catch(() => []);
      if (Array.isArray(structs)) {
        window.__activePropertyStructures = structs;
      }
      if (Array.isArray(equip)) {
        window.__activePropertyEquipment = equip;
      }
      if (Array.isArray(rooms)) {
        window.__activePropertyRooms = rooms;
      }
      if (Array.isArray(siteFeatures)) {
        window.__activePropertySiteFeatures = siteFeatures;
      }
      if (Array.isArray(customGaps)) {
        window.__customDataGaps = customGaps;
      }
      if (Array.isArray(accounts)) {
        window.__propertyAccounts = accounts;
      }
      if (Array.isArray(labTests)) {
        window.__propertyLabTests = labTests;
      }
      if (Array.isArray(expenses)) {
        window.__propertyExpenses = expenses;
      }
      if (Array.isArray(history)) {
        window.__propertyHistory = history;
      }
      if (typeof saveMaintenanceTasksList === "function") {
        saveMaintenanceTasksList(Array.isArray(maintTasks) ? maintTasks : [], false);
      } else {
        window.__maintenanceTasks = Array.isArray(maintTasks) ? maintTasks : [];
      }

      // Check optional external Property Rich Pack (declarative JSON manifest only — zero dynamic script execution)
      const richPackRaw = await invoke("load_property_rich_pack").catch(() => null);
      if (richPackRaw && typeof richPackRaw === "string" && richPackRaw.trim().length > 0) {
        const check = validateExternalRichPackSource(richPackRaw);
        if (!check.ok || !check.pack) {
          console.warn("Blocked external Rich Pack:", check.reason);
          window.__parcelCraftActiveRichPack = null;
          if (check.reason === "legacy_script_disabled") {
            showDesktopToast(
              "Legacy Script Rich Pack Disabled",
              "Script-based parcelcraft-rich-pack.js files are disabled for safety. Convert your pack data to a declarative parcelcraft-rich-pack.json file instead.",
              { hideFileActions: true, urgent: true }
            );
          }
        } else {
          const pack = check.pack;
          window.__parcelCraftActiveRichPack = pack;
          if (pack.ITEMS && typeof ITEMS !== "undefined") ITEMS = pack.ITEMS;
          if (pack.VIEW_PRESETS && typeof VIEW_PRESETS !== "undefined") VIEW_PRESETS = pack.VIEW_PRESETS;
          if (pack.STRUCT_BOUNDS && typeof STRUCT_BOUNDS !== "undefined") STRUCT_BOUNDS = pack.STRUCT_BOUNDS;
          if (pack.STRUCT_DATUMS && typeof STRUCT_DATUMS !== "undefined") STRUCT_DATUMS = pack.STRUCT_DATUMS;
          if (pack.PHOTO_LENSES && typeof PHOTO_LENSES !== "undefined") PHOTO_LENSES = pack.PHOTO_LENSES;
          if (pack.GROUND_JPG_B64) window.GROUND_JPG_B64 = pack.GROUND_JPG_B64;
          if (pack.CLEAN_SAT_JPG_B64) window.CLEAN_SAT_JPG_B64 = pack.CLEAN_SAT_JPG_B64;
          if (typeof window.__syncRichPackTextures === "function") window.__syncRichPackTextures();
        }
      } else {
        window.__parcelCraftActiveRichPack = null;
      }

      if (prof && typeof prof === "object") {
        if (typeof setActivePropertyProfile === "function") {
          setActivePropertyProfile(prof, false);
        } else {
          window.__activePropertyProfile = prof;
        }
      }
      if (!window.__parcelCraftActiveRichPack && typeof syncParametricPropertyRegistries === "function") {
        syncParametricPropertyRegistries(prof, structs);
      }
      if (typeof applyPropertyClimateToCalculators === "function" && prof) {
        applyPropertyClimateToCalculators(prof);
      }
      if (typeof syncPropertyHeaderBranding === "function") {
        syncPropertyHeaderBranding();
      }

      const driveScenarios = await invoke("load_workspace_scenarios");
      const drivePins = await invoke("load_workspace_photo_pins").catch(() => []);
      if (Array.isArray(drivePins)) {
        window.__customPhotoPins = drivePins;
      }
      const drivePhotoTags = await invoke("load_workspace_photo_tags").catch(() => null);
      if (drivePhotoTags && typeof drivePhotoTags === "object" && !Array.isArray(drivePhotoTags)) {
        if (typeof setPhotoTagOverrides === "function") {
          setPhotoTagOverrides(drivePhotoTags, false);
        } else {
          window.__photoTagOverrides = drivePhotoTags;
        }
      }
      const driveBookmarks = await invoke("load_workspace_bookmarks").catch(() => []);
      if (Array.isArray(driveBookmarks)) {
        window.__customBookmarks = driveBookmarks;
        if (typeof populatePresetSelect === "function") populatePresetSelect();
      }
      const driveMaint = await invoke("load_workspace_maintenance_log").catch(() => []);
      if (Array.isArray(driveMaint)) {
        window.__maintenanceLog = driveMaint;
        const eqModal = document.getElementById("equip-modal");
        if (eqModal && eqModal.style.display === "flex" && typeof renderEquipmentRegister === "function") {
          renderEquipmentRegister();
        }
      }
      const driveShop = await invoke("load_workspace_shopping_checklist").catch(() => []);
      if (Array.isArray(driveShop)) {
        window.__shoppingChecklist = driveShop;
        const shModal = document.getElementById("shopping-modal");
        if (shModal && shModal.style.display === "flex" && typeof renderShoppingListModal === "function") {
          renderShoppingListModal();
        }
      }
      const driveChk = await invoke("load_workspace_inspection_checklists").catch(() => []);
      if (Array.isArray(driveChk)) {
        window.__inspectionChecklists = driveChk;
        const chkModal = document.getElementById("checklist-modal");
        if (chkModal && chkModal.style.display === "flex" && typeof renderInspectionChecklistModal === "function") {
          renderInspectionChecklistModal();
        }
      }
      const driveCostBook = await invoke("load_workspace_cost_book").catch(() => null);
      if (driveCostBook && typeof setCostBookData === "function") {
        setCostBookData(driveCostBook, false);
      }
      const driveWbsPlan = await invoke("load_workspace_wbs_plan").catch(() => null);
      if (driveWbsPlan && Array.isArray(driveWbsPlan.work_packages)) {
        window.__wbsPlanData = driveWbsPlan;
      } else {
        window.__wbsPlanData = typeof createEmptyWbsPlan === "function" ? createEmptyWbsPlan() : { work_packages: [] };
      }
      const driveWbsState = await invoke("load_workspace_wbs_state").catch(() => null);
      if (driveWbsState && typeof setWbsState === "function") {
        setWbsState(driveWbsState, false, false);
      }
      const wbsEl = document.getElementById("wbs-modal");
      if (wbsEl && wbsEl.style.display === "flex" && typeof renderWbsPortfolioModal === "function") {
        renderWbsPortfolioModal();
      }
      const drivePanelsCsv = await invoke("load_workspace_panels_csv").catch(() => []);
      window.__drivePanelsRows = Array.isArray(drivePanelsCsv) ? drivePanelsCsv : [];
      const drivePanelEdits = await invoke("load_workspace_panel_edits").catch(() => []);
      if (Array.isArray(drivePanelEdits)) {
        window.__panelCircuitEdits = drivePanelEdits;
      }
      const driveWaterCsv = await invoke("load_workspace_water_runs_csv").catch(() => []);
      window.__driveWaterRows = Array.isArray(driveWaterCsv) ? driveWaterCsv : [];
      const driveWaterSt = await invoke("load_workspace_water_state").catch(() => []);
      if (Array.isArray(driveWaterSt)) {
        window.__waterWinterState = driveWaterSt;
      }
      const utEl = document.getElementById("utilities-modal");
      if (utEl && utEl.style.display === "flex" && typeof renderUtilitiesModal === "function") {
        renderUtilitiesModal();
      }
      const driveGaps = await invoke("load_workspace_gap_state").catch(() => []);
      if (Array.isArray(driveGaps)) {
        window.__dataGapsState = driveGaps;
      }
      const driveNotes = await invoke("load_workspace_field_notes").catch(() => []);
      if (Array.isArray(driveNotes)) {
        window.__fieldCaptureNotes = driveNotes;
      }
      if (typeof state !== "undefined" && state.leftTab === "gaps" && typeof renderGapsPane === "function") {
        renderGapsPane();
      }
      const fdEl = document.getElementById("field-docs-modal");
      if (fdEl && fdEl.style.display === "flex" && typeof renderFieldDocsModal === "function") {
        renderFieldDocsModal();
      }
      const driveQuotes = await invoke("load_workspace_contractor_quotes").catch(() => []);
      if (Array.isArray(driveQuotes)) {
        window.__contractorQuotes = driveQuotes;
      }
      const ecEl = document.getElementById("engcad-modal");
      if (ecEl && ecEl.style.display === "flex" && typeof renderEngCadModal === "function") {
        renderEngCadModal();
      }
      mergeDriveScenariosIntoState(driveScenarios, status, !fromSettingsChange);
      updateBrandPillTooltip(status);
      const propModal = document.getElementById("property-modal");
      if (propModal && propModal.style.display === "flex" && typeof renderPropertyHubModal === "function") {
        renderPropertyHubModal();
      }
      if (typeof getActiveWorkspace === "function" && getActiveWorkspace() === "home" && typeof renderDashboardModal === "function") {
        renderDashboardModal();
      }
      if (typeof state !== "undefined" && state.inspectorOpen && typeof syncInspector === "function") {
        syncInspector();
      }
      if (typeof state !== "undefined" && state.leftTab === "photos") {
        refreshPhotoVault(true);
      }
      if (typeof sceneDirty !== "undefined") { sceneDirty = true; shadowDirty = true; }
      if (typeof requestRender === "function") requestRender();
      _lastDigest = await invoke("get_workspace_digest").catch(() => null);
    } catch (e) {}
  }

  _hydrateWorkspaceFn = hydrateWorkspace;

  let _autoBackupChecked = false;
  setTimeout(() => {
    hydrateWorkspace(false);
    if (hasTauri && !_autoBackupChecked) {
      _autoBackupChecked = true;
      setTimeout(() => {
        const keepLatest = Math.max(3, Math.min(200, Math.round(Number((window.__desktopAppSettings && window.__desktopAppSettings.backupRetention) || 20))));
        invoke("ensure_daily_auto_backup", { keepLatest })
          .then((res) => {
            if (res && res.mirrorWarning) {
              showDesktopToast("Local Backup Saved — Destination Offline", res.mirrorWarning, { hideFileActions: true, urgent: true });
            }
          })
          .catch(() => null);
      }, 2500);
    }
  }, 200);

  if (hasTauri) {
    setTimeout(() => {
      window.checkAppUpdateUI(true).catch(() => {});
    }, 5000);
  }

  setInterval(async () => {
    if (!hasTauri || document.visibilityState !== "visible") return;
    if (!window.__desktopAppSettings || window.__desktopAppSettings.autoWatchDrive === false) return;
    try {
      const next = await invoke("get_workspace_digest");
      if (!_lastDigest) {
        _lastDigest = next;
        return;
      }
      const folderHint = (window.__desktopWorkspaceStatus && window.__desktopWorkspaceStatus.workspacePath)
        ? window.__desktopWorkspaceStatus.workspacePath
        : "active property folder";
      if (next.photoCount !== _lastDigest.photoCount) {
        const prevCount = _lastDigest.photoCount;
        if (window.__desktopWorkspaceStatus) {
          window.__desktopWorkspaceStatus.totalPhotoCount = next.photoCount;
          updateBrandPillTooltip(window.__desktopWorkspaceStatus);
        }
        if (typeof state !== "undefined" && state.leftTab === "photos") {
          refreshPhotoVault(true);
        } else {
          PV_STATE.loaded = false;
        }
        if (next.photoCount > prevCount) {
          showDesktopToast(
            "Folder Sync: New Photos Detected",
            `+${next.photoCount - prevCount} new photo(s) indexed in ${folderHint} (${next.photoCount} total)`,
            { hideFileActions: true }
          );
        }
      }
      const recentLocalWrite = Date.now() - _lastLocalSaveTs <= 2500;
      if (!recentLocalWrite && next.scenarioSig !== _lastDigest.scenarioSig) {
        const driveScenarios = await invoke("load_workspace_scenarios").catch(() => null);
        if (Array.isArray(driveScenarios)) {
          mergeDriveScenariosIntoState(driveScenarios, window.__desktopWorkspaceStatus, false);
          showDesktopToast("Folder Sync: Plans Updated", `Reloaded updated plans from ${folderHint}`, {
            hideFileActions: true
          });
        }
      }
      if (!recentLocalWrite && next.pinsSig !== _lastDigest.pinsSig) {
        const drivePins = await invoke("load_workspace_photo_pins").catch(() => null);
        if (Array.isArray(drivePins)) {
          window.__customPhotoPins = drivePins;
          if (typeof state !== "undefined" && state.leftTab === "photos") renderPhotoVaultGrid();
          if (typeof requestRender === "function") requestRender();
        }
      }
      _lastDigest = next;
    } catch (e) {}
  }, 10000);
})();
