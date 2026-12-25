// =========================================================================
// PARCELCRAFT v5.0.0 — DRAG-AND-DROP PHOTO INTAKE, BEFORE/AFTER SLIDER,
// CONTRACTOR SCOPE-OF-WORK BID PACKET & QUOTE-TO-BUDGET WORKFLOW
// =========================================================================

(function () {
  "use strict";

  function _makeBaPlaceholderSvg(side, mode) {
    const isBefore = side === "before";
    const bg = mode === "hc" ? (isBefore ? "#050811" : "#0a0f1c") : (mode === "dark" ? (isBefore ? "#141922" : "#1a202c") : (isBefore ? "#f1f5f9" : "#e2e8f0"));
    const dash = mode === "hc" ? "#facc15" : (mode === "dark" ? "#334155" : (isBefore ? "#cbd5e1" : "#94a3b8"));
    const fg = mode === "hc" ? "#ffffff" : (mode === "dark" ? "#f2f4f7" : "#0f172a");
    const sub = mode === "hc" ? "#f1f5f9" : (mode === "dark" ? "#98a2b3" : "#475569");
    const x = isBefore ? 225 : 675;
    const title = isBefore ? "Before photo" : "After photo";
    const hint = isBefore ? "Choose a starting condition photo above" : "Choose a finished photo or 3D snapshot";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="460" viewBox="0 0 900 460"><rect width="900" height="460" fill="${bg}"/><rect x="24" y="24" width="852" height="412" rx="10" fill="none" stroke="${dash}" stroke-width="1.5" stroke-dasharray="6 5"/><text x="${x}" y="218" fill="${fg}" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif" font-size="18" font-weight="600" text-anchor="middle">${title}</text><text x="${x}" y="244" fill="${sub}" font-family="Inter, 'Segoe UI Variable Text', system-ui, sans-serif" font-size="13" text-anchor="middle">${hint}</text></svg>`
    );
  }

  const _beforeSvg = _makeBaPlaceholderSvg("before", "light");
  const _afterSvg = _makeBaPlaceholderSvg("after", "light");

  const _baState = {
    beforeSrc: _beforeSvg,
    afterSrc: _afterSvg,
    beforeLabel: "Before",
    afterLabel: "After",
    splitPct: 50
  };

  function _mcEsc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function _mcRoot() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function setBeforeAfterSplit(val) {
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    _baState.splitPct = num;
    if (typeof document === "undefined") return num;
    const afterWrap = document.querySelector("#ba-after-wrap");
    const divider = document.querySelector("#ba-divider-line");
    const readout = document.querySelector("#ba-split-readout");
    if (afterWrap) afterWrap.style.clipPath = `inset(0 0 0 ${num}%)`;
    if (divider) divider.style.left = `${num}%`;
    if (readout) readout.textContent = `${Math.round(num)}%`;
    return num;
  }

  function onBeforeAfterFileChange(side, inputEl) {
    const f = inputEl && inputEl.files && inputEl.files[0];
    if (!f || typeof FileReader === "undefined") return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || "");
      if (!url) return;
      if (side === "after") {
        _baState.afterSrc = url;
        _baState.afterLabel = f.name || "After";
      } else {
        _baState.beforeSrc = url;
        _baState.beforeLabel = f.name || "Before";
      }
      if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
    };
    reader.readAsDataURL(f);
  }

  function renderBeforeAfterCompareHtml() {
    const pct = _baState.splitPct;
    const cls = (typeof document !== "undefined" && document.documentElement) ? document.documentElement.classList : null;
    const mode = cls ? (cls.contains("high-contrast") ? "hc" : (cls.contains("light") ? "light" : "dark")) : "light";
    const bSrc = _baState.beforeSrc === _beforeSvg ? _makeBaPlaceholderSvg("before", mode) : _baState.beforeSrc;
    const aSrc = _baState.afterSrc === _afterSvg ? _makeBaPlaceholderSvg("after", mode) : _baState.afterSrc;
    return `
      <div class="pc-stack">
        <div class="pc-sheet">
          <div class="pc-sheet-hdr" style="gap:8px;">
            <span class="pc-sheet-title">Side-by-side slider</span>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <label class="btn-secondary" style="cursor:pointer;">Choose before photo<input type="file" accept="image/*" style="display:none;" onchange="onBeforeAfterFileChange('before', this)" /></label>
              <label class="btn-secondary" style="cursor:pointer;">Choose after photo<input type="file" accept="image/*" style="display:none;" onchange="onBeforeAfterFileChange('after', this)" /></label>
            </div>
          </div>
          <div id="ba-stage" style="position:relative; width:100%; height:400px; overflow:hidden; background:var(--surface-subtle);">
            <img id="ba-before-img" src="${bSrc}" alt="Before photo" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; display:block;" />
            <div id="ba-after-wrap" style="position:absolute; inset:0; clip-path:inset(0 0 0 ${pct}%); overflow:hidden;">
              <img id="ba-after-img" src="${aSrc}" alt="After photo" style="width:100%; height:100%; object-fit:cover; display:block;" />
            </div>
            <div id="ba-divider-line" style="position:absolute; top:0; bottom:0; left:${pct}%; width:2px; background:#ffffff; box-shadow:0 0 0 1px rgba(15,23,42,0.72); pointer-events:none;">
              <span style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:28px; height:28px; border-radius:999px; background:#ffffff; border:1.5px solid #0f172a; box-shadow:0 2px 6px rgba(15,23,42,0.32); display:inline-flex; align-items:center; justify-content:center;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 7 4 12 9 17"/><polyline points="15 7 20 12 15 17"/></svg></span>
            </div>
            <span style="position:absolute; top:12px; left:12px; padding:3px 9px; border-radius:6px; background:rgba(15,23,42,0.86); border:1px solid rgba(255,255,255,0.16); color:#f8fafc; font-size:12px; font-weight:600;">${_mcEsc(_baState.beforeLabel)}</span>
            <span style="position:absolute; top:12px; right:12px; padding:3px 9px; border-radius:6px; background:rgba(15,23,42,0.86); border:1px solid rgba(255,255,255,0.16); color:#f8fafc; font-size:12px; font-weight:600;">${_mcEsc(_baState.afterLabel)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:12px; padding:12px 16px; border-top:1px solid var(--border-subtle); background:var(--surface-card);">
            <label for="ba-split-slider" style="font-size:var(--pc-fs-sm); font-weight:500; color:var(--foreground); white-space:nowrap;">Comparison split</label>
            <input id="ba-split-slider" type="range" min="0" max="100" value="${pct}" oninput="setBeforeAfterSplit(this.value)" style="flex:1; accent-color:var(--primary);" aria-label="Before and after comparison position" />
            <span id="ba-split-readout" class="pc-status-tag" style="font-variant-numeric:tabular-nums;">${Math.round(pct)}%</span>
          </div>
        </div>
      </div>`;
  }

  function handleDroppedFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return { handled: 0 };
    const r = _mcRoot();
    const f = files[0];
    const name = String(f.name || "");
    const lower = name.toLowerCase();
    if (/\.(jpg|jpeg|png|webp|gif|bmp)$/.test(lower)) {
      if (typeof r.openIntakeInboxModal === "function") r.openIntakeInboxModal("photo");
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Photo Ready in Quick Add", name, { hideFileActions: true });
      }
      if (typeof FileReader !== "undefined") {
        const reader = new FileReader();
        reader.onload = () => {
          _baState.afterSrc = String(reader.result || _baState.afterSrc);
          _baState.afterLabel = name;
        };
        try { reader.readAsDataURL(f); } catch (_) {}
      }
      return { handled: 1, kind: "photo", fileName: name };
    }
    if (/\.pdf$/.test(lower)) {
      if (typeof r.openIntakeInboxModal === "function") r.openIntakeInboxModal("receipt");
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Document Ready in Quick Add", name, { hideFileActions: true });
      }
      return { handled: 1, kind: "receipt", fileName: name };
    }
    if (/\.json$/.test(lower) && typeof f.text === "function") {
      f.text().then((txt) => {
        try {
          const parsed = JSON.parse(txt);
          if (typeof r.applyPropertySeedBundle === "function") {
            r.applyPropertySeedBundle(parsed, true);
            if (typeof r.__registerImportedSeedProperty === "function") {
              Promise.resolve(r.__registerImportedSeedProperty(parsed)).catch(() => {});
            }
            if (typeof r.showDesktopToast === "function") {
              r.showDesktopToast("Property File Imported", name, { hideFileActions: true });
            }
          }
        } catch (err) {
          if (typeof r.showDesktopToast === "function") {
            r.showDesktopToast("Import Error", String(err || "Invalid JSON file"), { hideFileActions: true, urgent: true });
          }
        }
      }).catch(() => {});
      return { handled: 1, kind: "json", fileName: name };
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Unsupported Drop File", `Drop an image, PDF receipt, or .json property file (${name}).`, { hideFileActions: true });
    }
    return { handled: 0, kind: "unsupported", fileName: name };
  }

  function installWindowDropIntake() {
    if (typeof window === "undefined" || typeof document === "undefined" || window.__pcDropInstalled) return;
    window.__pcDropInstalled = true;
    let depth = 0;
    const overlay = () => document.getElementById("pc-drop-overlay");
    window.addEventListener("dragenter", (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
      e.preventDefault();
      depth++;
      const el = overlay();
      if (el) el.style.display = "flex";
    });
    window.addEventListener("dragover", (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
      e.preventDefault();
    });
    window.addEventListener("dragleave", () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        const el = overlay();
        if (el) el.style.display = "none";
      }
    });
    window.addEventListener("drop", (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      e.preventDefault();
      depth = 0;
      const el = overlay();
      if (el) el.style.display = "none";
      handleDroppedFiles(e.dataTransfer.files);
    });
  }

  function buildContractorBidPacketHtml(opts) {
    const r = _mcRoot();
    const o = opts || {};
    const prof = (o.profile) || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {}) || {};
    const sc = (o.scenario) || (typeof r.getActiveScenario === "function" ? r.getActiveScenario() : null);
    const plan = (o.plan) || (typeof r.getWbsPlanData === "function" ? (r.getWbsPlanData() || {}).plan : null) || { work_packages: [] };
    const wps = Array.isArray(plan.work_packages) ? plan.work_packages : [];
    const elems = (sc && !sc.locked && Array.isArray(sc.elements)) ? sc.elements : [];
    const today = new Date().toISOString().slice(0, 10);
    const title = prof.name || "Active Property";
    const addr = prof.address || "Address on file";
    const snow = Number(prof.climateSnowPsf || 35);
    const frost = Number(prof.climateFrostIn || 36);

    const wpRows = wps.slice(0, 25).map((wp) => {
      const opt = Array.isArray(wp.options) && wp.options[0] ? wp.options[0] : {};
      const csi = typeof r.resolveCsiMasterFormatTrade === "function"
        ? r.resolveCsiMasterFormatTrade(wp.csi_division || wp.csiDivision || wp.trade_discipline)
        : { label: wp.trade_discipline || "General Construction" };
      return `<tr>
        <td><strong>${_mcEsc(wp.project_code)}</strong></td>
        <td>${_mcEsc(wp.project_title)}</td>
        <td>${_mcEsc(wp.building_name || wp.structure_id || "")}</td>
        <td>${_mcEsc(csi.label)}</td>
        <td style="text-align:right;">$${Math.round(Number(opt.total_mid || 0)).toLocaleString()}</td>
      </tr>`;
    }).join("") || `<tr><td colspan="5">Attach or add project items in ParcelCraft to populate scope rows.</td></tr>`;
    const apwaKeyHtml = typeof r.renderApwa811AndAsceKeyHtml === "function"
      ? r.renderApwa811AndAsceKeyHtml({ forPrint: true })
      : "";

    const matRows = elems.map((el) => {
      const tk = typeof r.computeElementTakeoff === "function" ? r.computeElementTakeoff(el) : { summary: "", matCost: 0 };
      return `<tr>
        <td>${_mcEsc(el.name || el.tool)}</td>
        <td>${_mcEsc(el.spec || "")}</td>
        <td>${_mcEsc(tk.summary || "")}</td>
        <td style="text-align:right;">$${Math.round(Number(tk.matCost || 0)).toLocaleString()}</td>
      </tr>`;
    }).join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Contractor Scope-of-Work &amp; Bid Packet — ${_mcEsc(title)}</title>
<style>
  @page { size: letter; margin: 0.6in; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 24px; line-height: 1.45; }
  h1, h2 { margin: 0 0 8px 0; break-after: avoid; }
  .print-hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 16px; }
  .print-btn { padding: 8px 14px; background: #2563eb; color: #fff; border: none; border-radius: 6px; font-weight: 700; cursor: pointer; }
  .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; }
  thead { display: table-header-group; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; }
  tr { break-inside: avoid; }
  .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 20px; break-inside: avoid; }
  .sig-line { border-bottom: 1px solid #334155; height: 28px; margin-bottom: 4px; }
  @media print { .no-print { display: none !important; } body { margin: 0; } }
</style>
</head>
<body>
  <div class="print-hdr">
    <div>
      <h1>Contractor Scope-of-Work &amp; Bid Packet</h1>
      <div>${_mcEsc(title)} &middot; ${_mcEsc(addr)} &middot; Prepared ${today}</div>
    </div>
    <button class="print-btn no-print" onclick="window.print()">Print / save PDF</button>
  </div>
  <div class="meta-grid">
    <div class="card"><strong>Ground Snow Load</strong><div>${snow} lbs/sq ft</div></div>
    <div class="card"><strong>Code Frost Depth</strong><div>${frost} inches</div></div>
    <div class="card"><strong>Active Plan</strong><div>${_mcEsc(sc && !sc.locked ? sc.name : "Full Property Scope")}</div></div>
  </div>
  <h2>1. Project Scope Summary</h2>
  <table>
    <thead><tr><th>Code</th><th>Scope Item</th><th>Location</th><th>Trade (CSI MasterFormat)</th><th style="text-align:right;">Owner Est.</th></tr></thead>
    <tbody>${wpRows}</tbody>
  </table>
  ${matRows ? `<h2>2. Planned 3D Material Quantities</h2>
  <table>
    <thead><tr><th>Item</th><th>Specification</th><th>Quantity Summary</th><th style="text-align:right;">Est. Material</th></tr></thead>
    <tbody>${matRows}</tbody>
  </table>` : ""}
  ${apwaKeyHtml}
  <div class="card" style="margin-top:12px;">
    <h2>${matRows ? "3" : "2"}. Contractor Quote &amp; Signature Block</h2>
    <p style="font-size:12px; color:#334155;">Please include permit fees, disposal, mobilization, materials, labor, and warranty terms in your itemized total below. Verify all field measurements on site prior to ordering materials.</p>
    <div class="sig-grid">
      <div><div class="sig-line"></div><div style="font-size:12px;">Company / Contractor Name &amp; License #</div></div>
      <div><div class="sig-line"></div><div style="font-size:12px;">Total Quoted Price ($) &amp; Valid Until Date</div></div>
      <div><div class="sig-line"></div><div style="font-size:12px;">Estimated Start &amp; Completion Dates</div></div>
      <div><div class="sig-line"></div><div style="font-size:12px;">Contractor Signature &amp; Date</div></div>
    </div>
  </div>
</body>
</html>`;
  }

  function exportContractorBidPacketHtml() {
    const r = _mcRoot();
    const html = buildContractorBidPacketHtml();
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Contractor_Bid_Packet_${today}.html`;
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, html, "text/html", "Bids");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Bid Packet Ready", fname, { hideFileActions: true });
    }
    return fname;
  }

  function acceptContractorQuoteToBudget(quoteId) {
    const r = _mcRoot();
    if (typeof r.getContractorQuotesList !== "function" || typeof r.saveContractorQuotesList !== "function") return false;
    const prevQuotes = r.getContractorQuotesList().slice();
    const q = prevQuotes.find((x) => x && x.id === quoteId);
    if (!q) return false;
    const prevSnap = JSON.parse(JSON.stringify(prevQuotes));
    const nextQuotes = prevQuotes.map((x) => {
      if (!x) return x;
      if (x.id === quoteId) return { ...x, status: "Accepted" };
      if (x.wpCode === q.wpCode && x.status === "Accepted") return { ...x, status: "Received" };
      return x;
    });
    r.saveContractorQuotesList(nextQuotes);
    if (typeof r.pushGlobalUndo === "function") {
      r.pushGlobalUndo({
        label: `Accepted bid from ${q.vendor}`,
        undo: () => {
          r.saveContractorQuotesList(prevSnap);
          if (typeof r.renderEngCadModal === "function") r.renderEngCadModal();
          if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
        },
        redo: () => {
          r.saveContractorQuotesList(nextQuotes);
          if (typeof r.renderEngCadModal === "function") r.renderEngCadModal();
          if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
        }
      });
    }
    if (typeof r.renderEngCadModal === "function") r.renderEngCadModal();
    if (typeof r.renderWbsPortfolioModal === "function") r.renderWbsPortfolioModal();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Bid Accepted", `${q.vendor} ($${Number(q.amountUsd || 0).toLocaleString()}) linked to ${q.wpCode}`, { hideFileActions: true });
    }
    return true;
  }

  const PHOTO_TAG_OVERRIDES_KEY = "parcelcraft_photo_tag_overrides_v1";
  let _ptFilters = { year: "ALL", category: "ALL", query: "" };
  let _ptSelectedKeys = new Set();
  let _ptLightboxItems = [];
  let _ptLightboxIdx = -1;
  let _ptKeyListenerBound = false;

  function _photoKey(p) {
    return String((p && (p.relPath || p.fileName)) || "");
  }

  function getPhotoTagOverrides() {
    const r = _mcRoot();
    const isDesk = typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime();
    if (isDesk) {
      return (r.__photoTagOverrides && typeof r.__photoTagOverrides === "object") ? r.__photoTagOverrides : {};
    }
    if (typeof isLocalPropertyCacheAllowed === "function" ? isLocalPropertyCacheAllowed() : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try {
        if (typeof localStorage !== "undefined" && localStorage.getItem) {
          const raw = localStorage.getItem(PHOTO_TAG_OVERRIDES_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
              r.__photoTagOverrides = parsed;
              return parsed;
            }
          }
        }
      } catch (_) {}
    }
    if (r.__photoTagOverrides && typeof r.__photoTagOverrides === "object") {
      return r.__photoTagOverrides;
    }
    return {};
  }

  function savePhotoTagOverrides(map, persistDesktop = true) {
    const clean = map && typeof map === "object" ? map : {};
    const r = _mcRoot();
    r.__photoTagOverrides = clean;
    if (typeof isLocalPropertyCacheAllowed === "function" ? isLocalPropertyCacheAllowed() : !(typeof isDesktopTauriRuntime === "function" && isDesktopTauriRuntime())) {
      try {
        if (typeof localStorage !== "undefined" && localStorage.setItem) {
          localStorage.setItem(PHOTO_TAG_OVERRIDES_KEY, JSON.stringify(clean));
        }
      } catch (_) {}
    }
    if (persistDesktop !== false && typeof r.__persistPhotoTagOverrides === "function") {
      try { r.__persistPhotoTagOverrides(clean); } catch (_) {}
    }
    return clean;
  }

  function setPhotoTagOverrides(map, persistDesktop = false) {
    const clean = savePhotoTagOverrides(map, persistDesktop);
    if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
    return clean;
  }

  function formatGpsCoordPair(lat, lon) {
    if (lat === null || lat === undefined || lon === null || lon === undefined || lat === "" || lon === "") return "";
    const la = Number(lat);
    const lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) return "";
    const latHem = la >= 0 ? "N" : "S";
    const lonHem = lo >= 0 ? "E" : "W";
    return `${Math.abs(la).toFixed(4)}° ${latHem}, ${Math.abs(lo).toFixed(4)}° ${lonHem}`;
  }

  function _mergePhotoOverride(p, overrides) {
    const key = _photoKey(p);
    const ov = key && overrides ? overrides[key] : null;
    if (!ov || typeof ov !== "object") return { ...p, _photoKey: key };
    return {
      ...p,
      _photoKey: key,
      category: ov.category || p.category || "General",
      structTag: ov.structTag !== undefined ? ov.structTag : (p.structTag || "")
    };
  }

  function _jsArgEsc(s) {
    return _mcEsc(String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
  }

  function groupPhotosByExifMonth(photos, filters) {
    const flt = filters || {};
    const yr = String(flt.year || "ALL");
    const cat = String(flt.category || "ALL");
    const q = String(flt.query || "").trim().toLowerCase();
    const list = (Array.isArray(photos) ? photos : []).map((p) => {
      let isoDate = "";
      if (p && p.dateTaken && /^\d{4}-\d{2}-\d{2}/.test(String(p.dateTaken))) {
        isoDate = String(p.dateTaken).slice(0, 10);
      } else if (p && Number(p.modifiedSecs) > 0) {
        try { isoDate = new Date(Number(p.modifiedSecs) * 1000).toISOString().slice(0, 10); } catch (_) {}
      }
      const monthKey = isoDate ? isoDate.slice(0, 7) : "Undated";
      return { ...p, _photoKey: _photoKey(p), _isoDate: isoDate, _monthKey: monthKey, _year: isoDate ? isoDate.slice(0, 4) : "Undated" };
    }).filter((p) => {
      if (yr !== "ALL" && p._year !== yr) return false;
      if (cat !== "ALL" && String(p.category || "General") !== cat) return false;
      if (q) {
        const hay = `${p.fileName || ""} ${p.folder || ""} ${p.category || ""} ${p.structTag || ""} ${p._isoDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (a._isoDate === b._isoDate) return String(a.fileName || "").localeCompare(String(b.fileName || ""));
      if (!a._isoDate) return 1;
      if (!b._isoDate) return -1;
      return b._isoDate.localeCompare(a._isoDate);
    });

    const map = new Map();
    list.forEach((p) => {
      if (!map.has(p._monthKey)) map.set(p._monthKey, []);
      map.get(p._monthKey).push(p);
    });
    return Array.from(map.entries()).map(([monthKey, items]) => ({ monthKey, items }));
  }

  function _getTimelineSourcePhotos() {
    const r = _mcRoot();
    const overrides = getPhotoTagOverrides();
    const live = typeof r.__getIndexedWorkspacePhotos === "function" ? r.__getIndexedWorkspacePhotos() : [];
    if (Array.isArray(live) && live.length > 0) {
      return { photos: live.map((p) => _mergePhotoOverride(p, overrides)), isSample: false };
    }
    const samples = [
      { fileName: "Sample_Main_House_Front.jpg", folder: "Photos/Exterior", category: "Exterior", structTag: "Main House", dateTaken: "2026-08-19", sizeBytes: 1840000, gpsLat: 42.3601, gpsLon: -83.1204 },
      { fileName: "Sample_Garage_Subpanel.jpg", folder: "Photos/Electrical", category: "Electrical", structTag: "Garage", dateTaken: "2026-08-04", sizeBytes: 1320000, gpsLat: 42.3603, gpsLon: -83.1201 },
      { fileName: "Sample_Yard_Drainage.jpg", folder: "Photos/Site", category: "Site", structTag: "Yard", dateTaken: "2026-07-12", sizeBytes: 2150000 }
    ];
    return {
      isSample: true,
      photos: samples.map((p) => _mergePhotoOverride(p, overrides))
    };
  }

  function _getFlatVisibleTimelinePhotos() {
    const { photos } = _getTimelineSourcePhotos();
    const groups = groupPhotosByExifMonth(photos, _ptFilters);
    const flat = [];
    groups.forEach((g) => g.items.forEach((p) => flat.push(p)));
    return flat;
  }

  function toggleTimelinePhotoSelection(key, checked) {
    const k = String(key || "");
    if (!k) return _ptSelectedKeys.size;
    if (checked === undefined) {
      if (_ptSelectedKeys.has(k)) _ptSelectedKeys.delete(k);
      else _ptSelectedKeys.add(k);
    } else if (checked) {
      _ptSelectedKeys.add(k);
    } else {
      _ptSelectedKeys.delete(k);
    }
    if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
    return _ptSelectedKeys.size;
  }

  function selectAllVisibleTimelinePhotos(selectAll) {
    if (selectAll === false) {
      _ptSelectedKeys.clear();
    } else {
      const visible = _getFlatVisibleTimelinePhotos();
      visible.forEach((p) => {
        const k = _photoKey(p);
        if (k) _ptSelectedKeys.add(k);
      });
    }
    if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
    return _ptSelectedKeys.size;
  }

  function applyTimelineBatchTags(categoryOverride, structTagOverride) {
    const r = _mcRoot();
    if (_ptSelectedKeys.size === 0) {
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Select Photos First", "Check one or more timeline photos before applying tags.", { hideFileActions: true });
      }
      return 0;
    }
    let nextCat = categoryOverride;
    let nextStruct = structTagOverride;
    if (typeof document !== "undefined") {
      if (nextCat === undefined) nextCat = document.querySelector("#pt-batch-cat")?.value || "";
      if (nextStruct === undefined) nextStruct = document.querySelector("#pt-batch-struct")?.value || "";
    }
    const cleanCat = String(nextCat || "").trim();
    const cleanStruct = String(nextStruct || "").trim();
    if (!cleanCat && !cleanStruct) {
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Choose a Tag", "Pick a category or enter a building/room tag to apply.", { hideFileActions: true });
      }
      return 0;
    }
    const prevSnap = JSON.parse(JSON.stringify(getPhotoTagOverrides()));
    const nextMap = JSON.parse(JSON.stringify(prevSnap));
    let count = 0;
    _ptSelectedKeys.forEach((k) => {
      const cur = nextMap[k] && typeof nextMap[k] === "object" ? { ...nextMap[k] } : {};
      if (cleanCat) cur.category = cleanCat;
      if (cleanStruct) cur.structTag = cleanStruct;
      nextMap[k] = cur;
      count++;
    });
    savePhotoTagOverrides(nextMap);
    _ptSelectedKeys.clear();
    if (typeof r.pushGlobalUndo === "function") {
      r.pushGlobalUndo({
        label: `Tagged ${count} timeline photo${count === 1 ? "" : "s"}`,
        undo: () => {
          savePhotoTagOverrides(prevSnap);
          if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
        },
        redo: () => {
          savePhotoTagOverrides(nextMap);
          if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
        }
      });
    }
    if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Tags Updated", `Updated ${count} photo${count === 1 ? "" : "s"}.`, { hideFileActions: true });
    }
    return count;
  }

  function _formatMonthHeading(monthKey) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ""));
    if (!m) return String(monthKey || "Undated");
    const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const idx = Number(m[2]) - 1;
    return names[idx] ? `${names[idx]} ${m[1]}` : String(monthKey);
  }

  function _buildTimelineFallbackSvg(p) {
    const title = _mcEsc(p.fileName || "Photo");
    const cat = _mcEsc(p.category || "General");
    const dt = _mcEsc(p._isoDate || "Undated");
    return `<svg viewBox="0 0 640 240" width="100%" style="max-height:260px; display:block; background:#f1f5f9;" role="img" aria-label="${title}">
      <rect width="640" height="240" fill="#f1f5f9"/>
      <rect x="20" y="20" width="600" height="200" rx="8" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="6 5"/>
      <text x="320" y="114" text-anchor="middle" fill="#0f172a" font-size="15" font-family="Segoe UI, Arial, sans-serif" font-weight="600">${cat} · ${dt}</text>
      <text x="320" y="138" text-anchor="middle" fill="#475569" font-size="12.5" font-family="Segoe UI, Arial, sans-serif">Sample preview — open your property folder in ParcelCraft Desktop for full-resolution photos</text>
    </svg>`;
  }

  function _renderTimelineLightboxActive() {
    if (typeof document === "undefined") return false;
    const modal = document.getElementById("pt-lightbox-modal");
    const titleEl = document.getElementById("pt-lb-title");
    const metaEl = document.getElementById("pt-lb-meta");
    const visEl = document.getElementById("pt-lb-visual");
    const detEl = document.getElementById("pt-lb-details");
    if (!modal || _ptLightboxIdx < 0 || _ptLightboxIdx >= _ptLightboxItems.length) return false;

    const p = _ptLightboxItems[_ptLightboxIdx];
    const activeIdx = _ptLightboxIdx;
    if (titleEl) titleEl.textContent = p.fileName || "Timeline photo";
    if (metaEl) metaEl.textContent = `${activeIdx + 1} of ${_ptLightboxItems.length} · ${p._isoDate || "Undated"} · ${p.category || "General"}`;
    if (detEl) {
      const cells = [
        ["Date taken", p._isoDate || "Undated"],
        ["Category", p.category || "General"],
        ["Building or room", p.structTag || "Untagged"],
        ["GPS coordinates", formatGpsCoordPair(p.gpsLat, p.gpsLon) || "Not recorded"],
        ["File size", `${Math.round(Number(p.sizeBytes || 0) / 1024)} KB`],
        ["Folder", p.folder || "Photos"],
        ["Position", `${activeIdx + 1} of ${_ptLightboxItems.length}`]
      ];
      detEl.innerHTML = cells.map(([k, v]) => `
        <div style="padding:8px 10px; border:1px solid var(--border); border-radius:6px; background:var(--surface-card);">
          <div style="font-size:12px; color:var(--muted-foreground);">${_mcEsc(k)}</div>
          <div style="font-weight:600; font-size:var(--pc-fs-sm); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${_mcEsc(v)}</div>
        </div>`).join("");
    }
    if (visEl) {
      visEl.innerHTML = _buildTimelineFallbackSvg(p);
      const r = _mcRoot();
      if (p.relPath && typeof r.__readWorkspacePhotoDataUrl === "function") {
        r.__readWorkspacePhotoDataUrl(p.relPath)
          .then((url) => {
            if (_ptLightboxIdx !== activeIdx || !url) return;
            visEl.innerHTML = `<img src="${_mcEsc(url)}" alt="${_mcEsc(p.fileName || "Timeline photo")}" class="pv-lightbox-img" />`;
          })
          .catch(() => {});
      }
    }
    modal.style.display = "flex";
    return true;
  }

  function _bindTimelineLightboxKeys() {
    if (_ptKeyListenerBound || typeof document === "undefined" || !document.addEventListener) return;
    _ptKeyListenerBound = true;
    document.addEventListener("keydown", (e) => {
      const modal = document.getElementById("pt-lightbox-modal");
      if (!modal || modal.style.display !== "flex") return;
      const tag = e.target && e.target.tagName ? String(e.target.tagName).toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepPhotoTimelineLightbox(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepPhotoTimelineLightbox(1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closePhotoTimelineLightbox();
      }
    });
  }

  function openPhotoTimelineLightbox(keyOrIndex) {
    _bindTimelineLightboxKeys();
    const flat = _getFlatVisibleTimelinePhotos();
    if (!flat.length) return false;
    _ptLightboxItems = flat;
    let idx = -1;
    if (typeof keyOrIndex === "number" && Number.isFinite(keyOrIndex)) {
      idx = Math.max(0, Math.min(flat.length - 1, Math.floor(keyOrIndex)));
    } else {
      const needle = String(keyOrIndex || "");
      idx = flat.findIndex((p) => _photoKey(p) === needle || String(p.fileName || "") === needle);
      if (idx < 0) idx = 0;
    }
    _ptLightboxIdx = idx;
    _renderTimelineLightboxActive();
    return true;
  }

  function stepPhotoTimelineLightbox(delta) {
    if (!_ptLightboxItems.length) return -1;
    const step = Number(delta || 0);
    _ptLightboxIdx = (_ptLightboxIdx + step + _ptLightboxItems.length) % _ptLightboxItems.length;
    _renderTimelineLightboxActive();
    return _ptLightboxIdx;
  }

  function closePhotoTimelineLightbox() {
    _ptLightboxIdx = -1;
    if (typeof document !== "undefined") {
      const modal = document.getElementById("pt-lightbox-modal");
      if (modal) modal.style.display = "none";
    }
  }

  function sendActiveTimelineLightboxToBeforeAfter(side) {
    if (_ptLightboxIdx < 0 || _ptLightboxIdx >= _ptLightboxItems.length) return false;
    const active = _ptLightboxItems[_ptLightboxIdx];
    sendPhotoToBeforeAfter(side, active.fileName || "Photo");
    closePhotoTimelineLightbox();
    return true;
  }

  function plotActiveTimelinePhotoOn3D() {
    if (_ptLightboxIdx < 0 || _ptLightboxIdx >= _ptLightboxItems.length) return null;
    const p = _ptLightboxItems[_ptLightboxIdx];
    const r = _mcRoot();
    const curTarget = (typeof r.state !== "undefined" && r.state && r.state.target)
      ? { x: Number(r.state.target.x || 0), y: Number(r.state.target.y || 0), z: 4 }
      : { x: 0, y: 0, z: 4 };
    let target = curTarget;
    const gpsStr = formatGpsCoordPair(p.gpsLat, p.gpsLon);
    if (gpsStr) {
      const origin = _ptLightboxItems.find((it) => formatGpsCoordPair(it.gpsLat, it.gpsLon));
      if (origin) {
        const dLatFt = (Number(p.gpsLat) - Number(origin.gpsLat)) * 364000;
        const cosLat = Math.cos((Number(origin.gpsLat) * Math.PI) / 180) || 1;
        const dLonFt = (Number(p.gpsLon) - Number(origin.gpsLon)) * 364000 * cosLat;
        const x = Math.max(-120, Math.min(120, dLonFt));
        const y = Math.max(-120, Math.min(120, dLatFt));
        target = { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), z: 4 };
      }
    }
    const relKey = String(p.relPath || p.fileName || "");
    const existingList = Array.isArray(r.__customPhotoPins) ? r.__customPhotoPins.slice() : [];
    const pin = {
      id: "PIN-" + Date.now().toString(36).toUpperCase(),
      relPath: relKey,
      fileName: p.fileName || "Photo",
      label: String(p.fileName || "Photo").replace(/\.[^.]+$/, ""),
      w: Number((-target.x).toFixed(2)),
      n: Number(target.y.toFixed(2)),
      z: target.z,
      target,
      gpsLat: p.gpsLat !== undefined ? p.gpsLat : null,
      gpsLon: p.gpsLon !== undefined ? p.gpsLon : null,
      az: (r.state && Number.isFinite(r.state.az)) ? r.state.az : 0.6,
      el: (r.state && Number.isFinite(r.state.el)) ? r.state.el : 0.48,
      dist: 75,
      ortho: false,
      archLevel: "FULL"
    };
    const prevIdx = existingList.findIndex((x) => x && x.relPath === relKey);
    if (prevIdx >= 0) existingList[prevIdx] = { ...existingList[prevIdx], ...pin, id: existingList[prevIdx].id || pin.id };
    else existingList.push(pin);
    r.__customPhotoPins = existingList;
    if (typeof r.__persistPhotoPins === "function") {
      try { r.__persistPhotoPins(); } catch (_) {}
    }
    closePhotoTimelineLightbox();
    if (typeof r.setActiveWorkspace === "function") {
      try { r.setActiveWorkspace("3d"); } catch (_) {}
    } else if (typeof r.closeFieldDocsModal === "function") {
      try { r.closeFieldDocsModal(); } catch (_) {}
    }
    if (typeof r.startFlight === "function") {
      try { r.startFlight({ target: pin.target, az: pin.az, el: pin.el, dist: pin.dist, ortho: false }, 420); } catch (_) {}
    }
    if (typeof r.requestRender === "function") {
      try { r.requestRender(); } catch (_) {}
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Plotted on 3D Land", `${pin.fileName}${gpsStr ? ` · ${gpsStr}` : ""}`, { hideFileActions: true });
    }
    return prevIdx >= 0 ? existingList[prevIdx] : pin;
  }

  function resetPhotoTimelineFiltersUI() {
    _ptFilters = { year: "ALL", category: "ALL", query: "" };
    if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
  }

  function onPhotoTimelineFilterChange() {
    if (typeof document === "undefined") return;
    _ptFilters.year = document.querySelector("#pt-flt-year")?.value || "ALL";
    _ptFilters.category = document.querySelector("#pt-flt-cat")?.value || "ALL";
    _ptFilters.query = document.querySelector("#pt-flt-query")?.value || "";
    if (typeof renderFieldDocsModal === "function") renderFieldDocsModal();
  }

  function sendPhotoToBeforeAfter(side, label) {
    const clean = side === "after" ? "after" : "before";
    if (clean === "after") { _baState.afterLabel = label || "After"; }
    else { _baState.beforeLabel = label || "Before"; }
    if (typeof setFieldDocsTab === "function") setFieldDocsTab("compare");
    const r = _mcRoot();
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(`Ready for ${clean === "after" ? "After" : "Before"} Comparison`, label || "Photo selected", { hideFileActions: true });
    }
  }

  function renderPhotoTimelineHtml() {
    const { photos, isSample } = _getTimelineSourcePhotos();
    const years = Array.from(new Set(photos.map((p) => {
      if (p.dateTaken && /^\d{4}/.test(String(p.dateTaken))) return String(p.dateTaken).slice(0, 4);
      if (Number(p.modifiedSecs) > 0) return new Date(Number(p.modifiedSecs) * 1000).toISOString().slice(0, 4);
      return "Undated";
    }))).sort().reverse();
    const baseCats = ["Exterior", "Interior", "Electrical", "Plumbing", "HVAC", "Framing", "Roofing", "Site", "General"];
    const cats = Array.from(new Set([...baseCats, ...photos.map((p) => String(p.category || "General"))])).sort();
    const groups = groupPhotosByExifMonth(photos, _ptFilters);
    const totalShown = groups.reduce((acc, g) => acc + g.items.length, 0);
    const selCount = _ptSelectedKeys.size;

    const groupsHtml = groups.length ? groups.map((g) => `
      <div class="pc-sheet">
        <div class="pc-sheet-hdr">
          <span class="pc-sheet-title">${_mcEsc(_formatMonthHeading(g.monthKey))} <span class="pc-sheet-count">${g.items.length}</span></span>
          <span class="equip-meta">${g.items.length} ${g.items.length === 1 ? "photo" : "photos"}</span>
        </div>
        ${g.items.map((p) => {
          const pk = _photoKey(p);
          const pkArg = _jsArgEsc(pk);
          const fnArg = _jsArgEsc(p.fileName);
          const checked = _ptSelectedKeys.has(pk) ? "checked" : "";
          const gpsStr = formatGpsCoordPair(p.gpsLat, p.gpsLon);
          return `
          <div class="pc-item-row">
            <div class="pc-item-main" style="display:flex; flex-direction:row; align-items:center; gap:10px;">
              <input type="checkbox" ${checked} aria-label="Select ${_mcEsc(p.fileName)}" onchange="toggleTimelinePhotoSelection('${pkArg}', this.checked)" />
              <div style="min-width:0; flex:1;">
                <div class="pc-item-title-row">
                  <button type="button" onclick="openPhotoTimelineLightbox('${pkArg}')" style="background:none; border:none; padding:0; color:var(--foreground); font:inherit; font-weight:600; cursor:pointer; text-align:left;">${_mcEsc(p.fileName)}</button>
                  <span class="pc-status-tag">${_mcEsc(p.category || "General")}</span>
                  ${p.structTag ? `<span class="pc-status-tag">${_mcEsc(p.structTag)}</span>` : ""}
                  ${gpsStr ? `<span class="pc-status-tag" title="${_mcEsc(gpsStr)}">GPS</span>` : ""}
                </div>
                <div class="pc-item-meta">${_mcEsc(p._isoDate || "Undated")} · ${Math.round(Number(p.sizeBytes || 0) / 1024)} KB</div>
              </div>
            </div>
            <div class="pc-item-actions" style="display:flex; gap:6px; flex-shrink:0;">
              <button type="button" class="pc-btn-ghost" onclick="openPhotoTimelineLightbox('${pkArg}')">View</button>
              <button type="button" class="pc-btn-ghost" onclick="sendPhotoToBeforeAfter('before', '${fnArg}')">Set before</button>
              <button type="button" class="pc-btn-ghost" onclick="sendPhotoToBeforeAfter('after', '${fnArg}')">Set after</button>
            </div>
          </div>`;
        }).join("")}
      </div>`).join("") : `<div class="pc-sheet"><div class="pc-sheet-empty">${photos.length > 0 ? `No photos match these timeline filters. <button type="button" class="pc-link-btn" onclick="resetPhotoTimelineFiltersUI()">Show all ${photos.length} photos</button>` : "No photos indexed in this property folder yet."}</div></div>`;

    return `
      <div class="pc-stack">
        <div class="pc-sheet">
          <div style="padding:12px 16px; display:flex; gap:8px; flex-wrap:wrap; align-items:center; border-bottom:1px solid var(--border-subtle);">
            <select id="pt-flt-year" aria-label="Filter photos by year" class="build-select" style="width:128px;" onchange="onPhotoTimelineFilterChange()">
              <option value="ALL">All years</option>
              ${years.map((y) => `<option value="${_mcEsc(y)}" ${_ptFilters.year === y ? "selected" : ""}>${_mcEsc(y)}</option>`).join("")}
            </select>
            <select id="pt-flt-cat" aria-label="Filter photos by category" class="build-select" style="width:158px;" onchange="onPhotoTimelineFilterChange()">
              <option value="ALL">All categories</option>
              ${cats.map((c) => `<option value="${_mcEsc(c)}" ${_ptFilters.category === c ? "selected" : ""}>${_mcEsc(c)}</option>`).join("")}
            </select>
            <input id="pt-flt-query" aria-label="Search timeline photos" type="text" class="build-input" style="flex:1; min-width:180px;" value="${_mcEsc(_ptFilters.query)}" placeholder="Search by filename, building, or date" oninput="onPhotoTimelineFilterChange()" />
            <span class="pc-status-tag">${isSample ? `Sample data · ${photos.length} photos` : `${totalShown} of ${photos.length} indexed`}</span>
          </div>
          <div style="padding:10px 16px; display:flex; gap:8px; flex-wrap:wrap; align-items:center; background:var(--surface-subtle);">
            <button type="button" class="btn-secondary" onclick="selectAllVisibleTimelinePhotos(true)">Select all</button>
            <button type="button" class="btn-secondary" onclick="selectAllVisibleTimelinePhotos(false)">Clear</button>
            <span class="pc-status-tag">${selCount} selected</span>
            <select id="pt-batch-cat" aria-label="Batch category tag" class="build-select" style="width:168px;">
              <option value="">Keep category</option>
              ${baseCats.map((c) => `<option value="${_mcEsc(c)}">${_mcEsc(c)}</option>`).join("")}
            </select>
            <input id="pt-batch-struct" aria-label="Batch building or room tag" type="text" class="build-input" style="flex:1; min-width:160px;" placeholder="Building or room tag (e.g., Garage)" />
            <button type="button" class="btn-secondary" onclick="applyTimelineBatchTags()">Apply tags</button>
          </div>
        </div>
        ${groupsHtml}
      </div>`;
  }

  function renderLibraryPhotoGalleryHtml(catFilter, queryText) {
    const r = _mcRoot();
    const { photos, isSample } = _getTimelineSourcePhotos();
    const pins = Array.isArray(r.__customPhotoPins) ? r.__customPhotoPins : [];
    const pinSet = new Set(pins.map((x) => String((x && (x.relPath || x.fileName)) || "")).filter(Boolean));

    const allGroups = groupPhotosByExifMonth(photos, { year: "ALL", category: "ALL", query: "" });
    const flatAll = [];
    allGroups.forEach((g) => g.items.forEach((p) => flatAll.push(p)));

    const activeCat = String(catFilter || "ALL");
    const q = String(queryText || "").trim().toLowerCase();
    const filtered = flatAll.filter((p) => {
      const pk = _photoKey(p);
      const isPinned = pinSet.has(pk) || (p.relPath && pinSet.has(String(p.relPath))) || (p.fileName && pinSet.has(String(p.fileName)));
      if (activeCat === "Pinned") {
        if (!isPinned) return false;
      } else if (activeCat !== "ALL" && String(p.category || "General") !== activeCat) {
        return false;
      }
      if (q) {
        const hay = `${p.fileName || ""} ${p.folder || ""} ${p.category || ""} ${p.structTag || ""} ${p._isoDate || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const chipCats = ["ALL", "Exterior", "Interior", "Electrical", "Plumbing", "HVAC", "Site", "Pinned"];
    const icoRefresh = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`;

    const cardsHtml = filtered.length === 0
      ? `<div class="pc-sheet-empty">${flatAll.length > 0 ? `No photos match these filters. <button type="button" class="pc-link-btn" onclick="if(typeof resetFdocGalleryFiltersUI==='function')resetFdocGalleryFiltersUI()">Show all ${flatAll.length} photos</button>` : "No photos indexed yet. Select <strong>Add photos</strong> above to get started."}</div>`
      : `<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(244px, 1fr)); gap:14px; padding:16px;">
          ${filtered.map((p) => {
            const pk = _photoKey(p);
            const pkArg = _jsArgEsc(pk);
            const fnArg = _jsArgEsc(p.fileName);
            const gpsStr = formatGpsCoordPair(p.gpsLat, p.gpsLon);
            const isPinned = pinSet.has(pk) || (p.relPath && pinSet.has(String(p.relPath))) || (p.fileName && pinSet.has(String(p.fileName)));
            const sizeKb = Math.max(1, Math.round(Number(p.sizeBytes || 0) / 1024));
            return `
            <article class="pc-set-card" style="overflow:hidden; display:flex; flex-direction:column;">
              <button type="button" onclick="openPhotoTimelineLightbox('${pkArg}')" data-lib-photo-rel="${_mcEsc(p.relPath || "")}" aria-label="Preview ${_mcEsc(p.fileName)}" style="position:relative; width:100%; aspect-ratio:16/10; border:none; border-bottom:1px solid var(--border-subtle); background:var(--surface-subtle); padding:0; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; overflow:hidden; color:var(--muted-foreground);">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="M21 15l-5-5L5 19"/></svg>
                <span style="font-size:12px; font-weight:600; color:var(--foreground); margin-top:6px;">${_mcEsc(p.structTag || p.category || "Property photo")}</span>
                ${isPinned ? `<span class="pc-status-tag" style="position:absolute; top:8px; right:8px; background:var(--primary); color:var(--primary-foreground); border-color:var(--primary);">Pinned in 3D</span>` : ""}
                ${gpsStr ? `<span class="pc-status-tag" style="position:absolute; top:8px; left:8px;" title="${_mcEsc(gpsStr)}">GPS</span>` : ""}
              </button>
              <div style="padding:10px 12px; display:flex; flex-direction:column; gap:6px; flex:1;">
                <div style="font-weight:600; font-size:var(--pc-fs-sm); color:var(--foreground); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${_mcEsc(p.fileName)}">${_mcEsc(p.fileName)}</div>
                <div class="equip-meta pc-num">${_mcEsc(p.category || "General")}${p.structTag ? ` · ${_mcEsc(p.structTag)}` : ""} · ${_mcEsc(p._isoDate || "Undated")} · ${sizeKb} KB</div>
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:auto; padding-top:4px;">
                  <button type="button" class="pc-btn-ghost" onclick="openPhotoTimelineLightbox('${pkArg}')">View</button>
                  <button type="button" class="pc-btn-ghost" onclick="sendPhotoToBeforeAfter('before', '${fnArg}')">Set before</button>
                  <button type="button" class="pc-btn-ghost" onclick="sendPhotoToBeforeAfter('after', '${fnArg}')">Set after</button>
                </div>
              </div>
            </article>`;
          }).join("")}
        </div>`;

    return `
      <div class="pc-stack">
        <div class="pc-sheet">
          <div class="pc-sheet-hdr" style="gap:8px;">
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
              ${chipCats.map((c) => `<button type="button" class="ot-chip" data-active="${activeCat === c ? "true" : "false"}" onclick="if(typeof setFdocGalleryCatUI==='function')setFdocGalleryCatUI('${_jsArgEsc(c)}')">${c === "ALL" ? `All (${flatAll.length})` : _mcEsc(c)}</button>`).join("")}
            </div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <input type="text" aria-label="Search property photos" class="build-input" style="width:210px;" placeholder="Filter photos…" value="${_mcEsc(queryText || "")}" oninput="if(typeof onFdocGalleryQueryInput==='function')onFdocGalleryQueryInput(this.value)" />
              <button type="button" class="pc-icon-btn pc-icon-btn-outline" onclick="if(typeof refreshLibraryPhotosUI==='function')refreshLibraryPhotosUI()" data-tip="Rescan property photos" aria-label="Rescan property photos">${icoRefresh}</button>
              <span class="pc-status-tag">${isSample ? "Sample data" : `${filtered.length} shown`}</span>
            </div>
          </div>
          ${cardsHtml}
        </div>
      </div>`;
  }

  function hydrateLibraryPhotoGalleryThumbs(containerEl) {
    const r = _mcRoot();
    if (!containerEl || typeof containerEl.querySelectorAll !== "function") return 0;
    if (typeof r.__readWorkspacePhotoDataUrl !== "function") return 0;
    let count = 0;
    containerEl.querySelectorAll("[data-lib-photo-rel]").forEach((btn) => {
      const rel = btn.getAttribute("data-lib-photo-rel");
      if (!rel || btn.getAttribute("data-loaded") === "1") return;
      btn.setAttribute("data-loaded", "1");
      count++;
      r.__readWorkspacePhotoDataUrl(rel)
        .then((url) => {
          if (!url || !btn.isConnected) return;
          const img = document.createElement("img");
          img.src = url;
          img.alt = rel;
          img.style.cssText = "width:100%; height:100%; object-fit:cover; display:block;";
          btn.innerHTML = "";
          btn.appendChild(img);
        })
        .catch(() => {});
    });
    return count;
  }

  const api = {
    setBeforeAfterSplit,
    onBeforeAfterFileChange,
    renderBeforeAfterCompareHtml,
    handleDroppedFiles,
    buildContractorBidPacketHtml,
    exportContractorBidPacketHtml,
    acceptContractorQuoteToBudget,
    groupPhotosByExifMonth,
    getPhotoTagOverrides,
    setPhotoTagOverrides,
    formatGpsCoordPair,
    plotActiveTimelinePhotoOn3D,
    toggleTimelinePhotoSelection,
    selectAllVisibleTimelinePhotos,
    applyTimelineBatchTags,
    openPhotoTimelineLightbox,
    stepPhotoTimelineLightbox,
    closePhotoTimelineLightbox,
    sendActiveTimelineLightboxToBeforeAfter,
    onPhotoTimelineFilterChange,
    resetPhotoTimelineFiltersUI,
    sendPhotoToBeforeAfter,
    renderPhotoTimelineHtml,
    renderLibraryPhotoGalleryHtml,
    hydrateLibraryPhotoGalleryThumbs
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcMediaContractorApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcMediaContractorApi = api;
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", installWindowDropIntake);
    } else {
      installWindowDropIntake();
    }
  }
})();
