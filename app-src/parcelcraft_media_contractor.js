// =========================================================================
// PARCELCRAFT v5.0.0 — DRAG-AND-DROP PHOTO INTAKE, BEFORE/AFTER SLIDER,
// CONTRACTOR SCOPE-OF-WORK BID PACKET & QUOTE-TO-BUDGET WORKFLOW
// =========================================================================

(function () {
  "use strict";

  const _beforeSampleSrc = "./renderings/compare_before_sample.webp";
  const _afterSampleSrc = "./renderings/compare_after_sample.webp";

  const _baState = {
    beforeSrc: _beforeSampleSrc,
    afterSrc: _afterSampleSrc,
    beforeLabel: "Before · Raw framing (sample)",
    afterLabel: "After · Insulated shop (sample)",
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
    const bSrc = _baState.beforeSrc || _beforeSampleSrc;
    const aSrc = _baState.afterSrc || _afterSampleSrc;
    const showingSample = bSrc === _beforeSampleSrc && aSrc === _afterSampleSrc;
    return `
      <div class="pc-stack">
        <div class="pc-sheet">
          <div class="pc-sheet-hdr" style="gap:8px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="pc-sheet-title">Side-by-side slider</span>
              ${showingSample ? `<span class="pc-status-tag">Sample workshop preview</span>` : ""}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <label class="btn-secondary" style="cursor:pointer;">Choose before photo<input type="file" accept="image/*" style="display:none;" onchange="onBeforeAfterFileChange('before', this)" /></label>
              <label class="btn-secondary" style="cursor:pointer;">Choose after photo<input type="file" accept="image/*" style="display:none;" onchange="onBeforeAfterFileChange('after', this)" /></label>
            </div>
          </div>
          <div id="ba-stage" style="position:relative; width:100%; height:400px; overflow:hidden; background:#141820;">
            <img id="ba-before-img" src="${_mcEsc(bSrc)}" alt="Before photo" decoding="async" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; display:block;" />
            <div id="ba-after-wrap" style="position:absolute; inset:0; clip-path:inset(0 0 0 ${pct}%); overflow:hidden;">
              <img id="ba-after-img" src="${_mcEsc(aSrc)}" alt="After photo" decoding="async" style="width:100%; height:100%; object-fit:cover; display:block;" />
            </div>
            <div id="ba-divider-line" style="position:absolute; top:0; bottom:0; left:${pct}%; width:2px; background:#ffffff; box-shadow:0 0 0 1px rgba(15,23,42,0.72); pointer-events:none;">
              <span style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:28px; height:28px; border-radius:999px; background:#ffffff; border:1.5px solid #0f172a; box-shadow:0 2px 6px rgba(15,23,42,0.32); display:inline-flex; align-items:center; justify-content:center;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 7 4 12 9 17"/><polyline points="15 7 20 12 15 17"/></svg></span>
            </div>
            <span class="pc-render-pill" style="position:absolute; top:12px; left:12px;">${_mcEsc(_baState.beforeLabel)}</span>
            <span class="pc-render-pill" style="position:absolute; top:12px; right:12px;">${_mcEsc(_baState.afterLabel)}</span>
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
    const includeOwnerBudget = Boolean(o.includeOwnerBudget);
    const includeSensitiveParcelInfo = Boolean(o.includeSensitiveParcelInfo);
    const prof = (o.profile) || (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {}) || {};
    const sc = (o.scenario) || (typeof r.getActiveScenario === "function" ? r.getActiveScenario() : null);
    const plan = (o.plan) || (typeof r.getWbsPlanData === "function" ? (r.getWbsPlanData() || {}).plan : null) || { work_packages: [] };
    const wps = Array.isArray(plan.work_packages) ? plan.work_packages : [];
    const elems = (sc && !sc.locked && Array.isArray(sc.elements)) ? sc.elements : [];
    const today = new Date().toISOString().slice(0, 10);
    const title = prof.name || "Active Property";
    const locParts = includeSensitiveParcelInfo
      ? [prof.address || "Address on file", prof.parcelId ? `Parcel ID: ${prof.parcelId}` : ""].filter(Boolean)
      : [prof.municipality || "Street address & parcel ID withheld until shortlist / award"];
    const locText = locParts.join(" · ");
    const snow = Number(prof.climateSnowPsf || 35);
    const frost = Number(prof.climateFrostIn || 36);

    const wpRows = wps.slice(0, 25).map((wp) => {
      const opt = Array.isArray(wp.options) && wp.options[0] ? wp.options[0] : {};
      const csi = typeof r.resolveCsiMasterFormatTrade === "function"
        ? r.resolveCsiMasterFormatTrade(wp.csi_division || wp.csiDivision || wp.trade_discipline)
        : { label: wp.trade_discipline || "General Construction" };
      const budgetCell = includeOwnerBudget
        ? `<td style="text-align:right;">$${Math.round(Number(opt.total_mid || 0)).toLocaleString()}</td>`
        : "";
      return `<tr>
        <td><strong>${_mcEsc(wp.project_code)}</strong></td>
        <td>${_mcEsc(wp.project_title)}</td>
        <td>${_mcEsc(wp.building_name || wp.structure_id || "")}</td>
        <td>${_mcEsc(csi.label)}</td>
        ${budgetCell}
      </tr>`;
    }).join("") || `<tr><td colspan="${includeOwnerBudget ? 5 : 4}">Attach or add project items in ParcelCraft to populate scope rows.</td></tr>`;
    const apwaKeyHtml = typeof r.renderApwa811AndAsceKeyHtml === "function"
      ? r.renderApwa811AndAsceKeyHtml({ forPrint: true })
      : "";

    const matRows = elems.map((el) => {
      const tk = typeof r.computeElementTakeoff === "function" ? r.computeElementTakeoff(el) : { summary: "", matCost: 0 };
      const matCell = includeOwnerBudget
        ? `<td style="text-align:right;">$${Math.round(Number(tk.matCost || 0)).toLocaleString()}</td>`
        : "";
      return `<tr>
        <td>${_mcEsc(el.name || el.tool)}</td>
        <td>${_mcEsc(el.spec || "")}</td>
        <td>${_mcEsc(tk.summary || "")}</td>
        ${matCell}
      </tr>`;
    }).join("");

    const privacyBanner = !includeOwnerBudget
      ? `<div class="card" style="margin-bottom:14px; background:#f8fafc; font-size:12px; color:#334155;">Private owner budget estimates are omitted by default so contractors can quote independently.</div>`
      : "";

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
      <div>${_mcEsc(title)} &middot; ${_mcEsc(locText)} &middot; Prepared ${today}</div>
    </div>
    <button class="print-btn no-print" onclick="window.print()">Print / save PDF</button>
  </div>
  ${privacyBanner}
  <div class="meta-grid">
    <div class="card"><strong>Ground Snow Load</strong><div>${snow} lbs/sq ft</div></div>
    <div class="card"><strong>Code Frost Depth</strong><div>${frost} inches</div></div>
    <div class="card"><strong>Active Plan</strong><div>${_mcEsc(sc && !sc.locked ? sc.name : "Full Property Scope")}</div></div>
  </div>
  <h2>1. Project Scope Summary</h2>
  <table>
    <thead><tr><th>Code</th><th>Scope Item</th><th>Location</th><th>Trade (CSI MasterFormat)</th>${includeOwnerBudget ? `<th style="text-align:right;">Owner Est.</th>` : ""}</tr></thead>
    <tbody>${wpRows}</tbody>
  </table>
  ${matRows ? `<h2>2. Planned 3D Material Quantities</h2>
  <table>
    <thead><tr><th>Item</th><th>Specification</th><th>Quantity Summary</th>${includeOwnerBudget ? `<th style="text-align:right;">Est. Material</th>` : ""}</tr></thead>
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

  let _activeExportPrivacyCtx = null;

  function getExportPrivacyConfig(kind) {
    const k = String(kind || "bid_packet");
    const r = _mcRoot();
    const prof = (typeof r.getActivePropertyProfile === "function" ? r.getActivePropertyProfile() : {}) || {};
    const cfg = (r.__desktopAppSettings && typeof r.__desktopAppSettings === "object") ? r.__desktopAppSettings : {};
    const hasOwnerContact = Boolean(prof.owners || cfg.ownerName || cfg.ownerEmail || cfg.ownerPhone);
    const hasParcelIdent = Boolean(prof.address || prof.parcelId);
    const hasGpsAnchor = Boolean(prof.originLat != null && prof.originLon != null && Math.abs(Number(prof.originLat)) > 0.001);

    if (k === "bid_packet") {
      return {
        kind: k,
        title: "Contractor bid packet privacy",
        sub: "Your private budgets and exact street address are hidden by default so contractors provide unbiased quotes.",
        confirmLabel: "Export bid packet",
        includedSummary: [
          "Included: Property name, climate snow/frost design loads, project scope items, CSI trade tags, and APWA 811 color key.",
          hasParcelIdent ? "Hidden by default: Street address and parcel ID." : "",
          "Hidden by default: Owner Est. and Est. Material target budget columns."
        ].filter(Boolean),
        controls: [
          {
            key: "includeOwnerBudget",
            label: "Include my private budget estimates (Owner Est. & Est. Material)",
            help: "Keep unchecked when requesting competitive bids so contractors do not anchor quotes to your internal estimate.",
            defaultChecked: false
          },
          {
            key: "includeSensitiveParcelInfo",
            label: "Include street address & parcel ID",
            help: "Keep unchecked for initial pricing; check once you have selected a contractor for a site walkthrough.",
            defaultChecked: false
          }
        ]
      };
    }
    if (k === "permit_plan") {
      return {
        kind: k,
        title: "Permit site plan privacy",
        sub: "Review identifying parcel fields before saving your printable site plan.",
        confirmLabel: "Export site plan",
        includedSummary: [
          "Included: Scaled parcel polygon, setback envelope, building footprints, lot coverage %, and climate criteria.",
          hasParcelIdent ? `Currently included: ${[prof.address ? "Street address" : "", prof.parcelId ? "Parcel ID" : ""].filter(Boolean).join(" & ")}.` : "No street address or parcel ID on file."
        ],
        controls: [
          {
            key: "redactOwnerContact",
            label: "Redact street address & parcel ID",
            help: "Replaces street address and parcel ID with generic placeholders for public or early review.",
            defaultChecked: false
          }
        ]
      };
    }
    if (k === "property_dossier") {
      return {
        kind: k,
        title: "Property dossier privacy",
        sub: "Select which personal, financial, or location details to redact from this exported report. Saved records stay intact.",
        confirmLabel: "Export property dossier",
        includedSummary: [
          "Included: Building dimensions, verified specs, field notes, checklist status, and maintenance schedule.",
          hasOwnerContact ? "Owner contact info is on file and included unless redacted below." : "No owner contact details entered.",
          "Utility account numbers, tax/insurance values, and capital basis receipts are included unless redacted below."
        ],
        controls: [
          {
            key: "redactOwnerContact",
            label: "Redact owner contact info & street address",
            help: "Hides owner names, email, phone, prior owners, and street address from the generated HTML/PDF.",
            defaultChecked: false
          },
          {
            key: "redactFinancialAndAccounts",
            label: "Redact financial, tax & utility account numbers",
            help: "Masks account/meter numbers, tax & insurance figures, royalty shares, and capital basis receipt amounts.",
            defaultChecked: false
          },
          {
            key: "redactGpsCoords",
            label: "Redact real-world GPS / legal coordinate references",
            help: "Omits latitude/longitude and PLSS coordinate lines from the report header.",
            defaultChecked: false
          }
        ]
      };
    }
    if (k === "share_photos") {
      return {
        kind: k,
        title: "Share workspace photos (.zip)",
        sub: "Package workspace photos into a shareable .zip archive with optional GPS & camera metadata removal.",
        confirmLabel: "Export photos (.zip)",
        includedSummary: [
          "Packages your workspace photos (.jpg, .png, .webp) into one .zip file.",
          "Stored photos inside your property folder are never modified."
        ],
        controls: [
          {
            key: "stripPhotoExif",
            label: "Strip home GPS location & camera metadata from photos",
            help: "Recommended when sending photos to contractors or lenders so embedded phone GPS coordinates are removed.",
            defaultChecked: true
          }
        ]
      };
    }
    const fmtName = k.replace("gis_", "").toUpperCase();
    return {
      kind: k,
      title: `${fmtName} map export privacy`,
      sub: "Control whether real-world GPS coordinates and parcel IDs are included in this map file.",
      confirmLabel: `Export ${fmtName}`,
      includedSummary: [
        "Included: Parcel boundary, building footprints, fences, driveways, and buried utility lines.",
        hasGpsAnchor
          ? `Real-world WGS84 GPS anchor (${Number(prof.originLat).toFixed(4)}°, ${Number(prof.originLon).toFixed(4)}°) will be embedded unless redacted below.`
          : "No custom GPS corner pin is set; export uses approximate or local-foot coordinates."
      ],
      controls: [
        {
          key: "redactGpsCoords",
          label: "Redact real-world WGS84 GPS coordinates (use local-foot coordinates)",
          help: "Exports relative local-foot geometry instead of your home's real-world latitude and longitude.",
          defaultChecked: Boolean(r.__gisRedactGpsDefault)
        },
        {
          key: "redactOwnerContact",
          label: "Redact parcel / tax ID from map metadata",
          help: "Omits parcelId from GeoJSON/KML feature properties.",
          defaultChecked: false
        }
      ]
    };
  }

  function openExportPrivacyDialog(kind, initialOpts) {
    if (typeof document === "undefined") return false;
    const modal = document.getElementById("export-privacy-modal");
    const titleEl = document.getElementById("export-privacy-title");
    const subEl = document.getElementById("export-privacy-sub");
    const sumEl = document.getElementById("export-privacy-summary");
    const ctrlEl = document.getElementById("export-privacy-controls");
    const btnConfirm = document.getElementById("btn-export-privacy-confirm");
    if (!modal || !sumEl || !ctrlEl) return false;

    const cfg = getExportPrivacyConfig(kind);
    _activeExportPrivacyCtx = {
      kind: cfg.kind,
      initialOpts: initialOpts || {},
      opener: document.activeElement || null
    };
    if (titleEl) titleEl.textContent = cfg.title;
    if (subEl) subEl.textContent = cfg.sub;
    if (btnConfirm) btnConfirm.textContent = cfg.confirmLabel;

    sumEl.innerHTML = `<div class="pc-set-label" style="margin-bottom:6px;">What this file includes</div>` +
      cfg.includedSummary.map((line) => `<div style="font-size:var(--pc-fs-xs); color:var(--muted-foreground); margin-bottom:4px;">&bull; ${_mcEsc(line)}</div>`).join("");

    ctrlEl.innerHTML = cfg.controls.map((c) => {
      const checked = (initialOpts && initialOpts[c.key] !== undefined) ? Boolean(initialOpts[c.key]) : Boolean(c.defaultChecked);
      return `<label class="pc-check-row" style="display:flex; align-items:flex-start; gap:10px; cursor:pointer;">
        <input type="checkbox" class="pc-check" data-privacy-key="${_mcEsc(c.key)}" ${checked ? "checked" : ""} />
        <span>
          <span class="pc-check-title" style="display:block; font-weight:500;">${_mcEsc(c.label)}</span>
          <span class="pc-check-sub" style="display:block; font-size:var(--pc-fs-xs); color:var(--muted-foreground); margin-top:2px;">${_mcEsc(c.help)}</span>
        </span>
      </label>`;
    }).join("");

    modal.style.display = "flex";
    const r = _mcRoot();
    if (typeof r.activateModalFocusTrap === "function") r.activateModalFocusTrap(modal);
    const firstInput = ctrlEl.querySelector("input[type='checkbox']") || btnConfirm;
    if (firstInput && typeof firstInput.focus === "function") setTimeout(() => firstInput.focus(), 20);
    return true;
  }

  function closeExportPrivacyDialog() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("export-privacy-modal");
    if (modal) modal.style.display = "none";
    const r = _mcRoot();
    if (typeof r.releaseModalFocusTrap === "function") r.releaseModalFocusTrap();
    const opener = _activeExportPrivacyCtx && _activeExportPrivacyCtx.opener;
    _activeExportPrivacyCtx = null;
    if (opener && typeof opener.focus === "function") {
      try { opener.focus(); } catch (_) {}
    }
  }

  function confirmExportPrivacyDialog() {
    const ctx = _activeExportPrivacyCtx;
    if (!ctx) return;
    const ctrlEl = document.getElementById("export-privacy-controls");
    const chosen = { ...(ctx.initialOpts || {}), skipPrivacyDialog: true };
    if (ctrlEl && typeof ctrlEl.querySelectorAll === "function") {
      ctrlEl.querySelectorAll("input[data-privacy-key]").forEach((inp) => {
        const key = inp.getAttribute("data-privacy-key");
        if (key) chosen[key] = Boolean(inp.checked);
      });
    }
    const kind = ctx.kind;
    closeExportPrivacyDialog();
    const r = _mcRoot();
    if (kind === "bid_packet") {
      exportContractorBidPacketHtml(chosen);
    } else if (kind === "permit_plan" && typeof r.exportPermitSitePlanHtml === "function") {
      r.exportPermitSitePlanHtml(chosen);
    } else if (kind === "property_dossier" && typeof r.exportPropertyDossierHtml === "function") {
      r.exportPropertyDossierHtml(chosen);
    } else if (kind === "share_photos" && typeof r.exportSanitizedPhotosZipUI === "function") {
      r.exportSanitizedPhotosZipUI(chosen.stripPhotoExif !== false);
    } else if (kind.startsWith("gis_") && typeof r.exportPropertyGisFormatUI === "function") {
      r.exportPropertyGisFormatUI(kind.slice(4), chosen);
    }
  }

  function exportShareSafePhotosZipUI(opts) {
    const o = opts || {};
    if (!o.skipPrivacyDialog && typeof document !== "undefined" && document.getElementById("export-privacy-modal")) {
      openExportPrivacyDialog("share_photos", o);
      return null;
    }
    const r = _mcRoot();
    if (typeof r.exportSanitizedPhotosZipUI === "function") {
      return r.exportSanitizedPhotosZipUI(o.stripPhotoExif !== false);
    }
    return null;
  }

  function exportContractorBidPacketHtml(opts) {
    const o = opts || {};
    if (!o.skipPrivacyDialog && typeof document !== "undefined" && document.getElementById("export-privacy-modal")) {
      openExportPrivacyDialog("bid_packet", o);
      return null;
    }
    const r = _mcRoot();
    const html = buildContractorBidPacketHtml(o);
    const slug = typeof r.getActivePropertySlug === "function" ? r.getActivePropertySlug() : "Parcel";
    const today = new Date().toISOString().slice(0, 10);
    const fname = `${slug}_Contractor_Bid_Packet_${today}.html`;
    if (typeof r.triggerTextDownload === "function") {
      r.triggerTextDownload(fname, html, "text/html", "Bids");
    }
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast("Bid Packet Ready", `${fname}${o.includeOwnerBudget ? " (includes owner budget estimates)" : " (owner budgets redacted)"}`, { hideFileActions: true });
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
    const rawCat = String(p.category || "General");
    const cat = _mcEsc(rawCat);
    const dt = _mcEsc(p._isoDate || "Undated");
    const slug = /util|elect|plumb|water|septic/i.test(rawCat)
      ? "utilities_811_section"
      : (/inter|room|shop|framing|renov/i.test(rawCat) ? "compare_after_sample" : "parcel_3d_cutaway");
    return `<figure class="pc-render-plate" style="max-height:280px; border-radius:8px; border:1px solid var(--border);">
      <img class="pc-render-img" src="./renderings/${slug}.webp" alt="${title}" decoding="async" />
      <figcaption class="pc-render-badges">
        <span class="pc-render-pill">${cat} &middot; ${dt}</span>
        <span class="pc-render-pill">Sample preview</span>
      </figcaption>
    </figure>`;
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
    getExportPrivacyConfig,
    openExportPrivacyDialog,
    closeExportPrivacyDialog,
    confirmExportPrivacyDialog,
    exportShareSafePhotosZipUI,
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
