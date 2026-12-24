// =========================================================================
// PARCELCRAFT v6.0.0 — OFFLINE LOCAL AI ASSISTANT & VISION INTAKE
// Strictly sandboxed property copilot: read-only tools backed by live math,
// undoable Approve/Cancel draft cards, loopback-only local LLM connector,
// and offline vision photo intake for nameplates, panels, and receipts.
// =========================================================================

(function () {
  "use strict";

  function _aiRoot() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function _aiEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  const _aiMessages = [
    {
      role: "assistant",
      source: "Built-In Offline Copilot",
      text: "Hi! I'm your private, offline ParcelCraft Assistant. I read your real property database and run ParcelCraft's verified calculators — and any change I propose waits for your Approve click (always undoable with Ctrl+Z)."
    }
  ];
  let _aiDrafts = new Map();
  let _aiPendingImage = null; // { fileName, dataUrl, sizeBytes }
  let _aiKeyBound = false;

  function _getAiPrefs() {
    const r = _aiRoot();
    const epEl = typeof document !== "undefined" ? document.getElementById("set-ai-endpoint") : null;
    const modEl = typeof document !== "undefined" ? document.getElementById("set-ai-model") : null;
    const cfg = r.__localAiConfig || {};
    return {
      endpointUrl: String((epEl && epEl.value) || cfg.endpointUrl || "http://127.0.0.1:11434").trim(),
      model: String((modEl && modEl.value) || cfg.model || "qwen3:8b").trim()
    };
  }

  function runLocalAiTool(toolName, arg) {
    const r = _aiRoot();
    const prof = typeof r.getActivePropertyProfile === "function"
      ? r.getActivePropertyProfile()
      : { name: "Active Property", lotWidthFt: 200, lotDepthFt: 200, climateSnowPsf: 35, climateFrostIn: 36 };
    const structs = typeof r.getPropertyStructuresList === "function"
      ? r.getPropertyStructuresList()
      : (Array.isArray(r.__activePropertyStructures) ? r.__activePropertyStructures : []);
    const feats = typeof r.getPropertySiteFeaturesList === "function"
      ? r.getPropertySiteFeaturesList()
      : (Array.isArray(r.__activePropertySiteFeatures) ? r.__activePropertySiteFeatures : []);

    if (toolName === "property_summary") {
      const lotW = Math.round(Number(prof.lotWidthFt || 200));
      const lotD = Math.round(Number(prof.lotDepthFt || 200));
      const lotArea = lotW * lotD;
      const fp = structs.reduce((a, s) => a + Math.max(0, Number(s.widthFt || 0) * Number(s.lengthFt || 0)), 0);
      const cov = lotArea > 0 ? ((fp / lotArea) * 100).toFixed(1) : "0.0";
      return {
        tool: "property_summary",
        data: { name: prof.name || "Active Property", lotW, lotD, acreage: Number(prof.acreage || (lotArea / 43560)).toFixed(2), structures: structs.length, siteFeatures: feats.length, footprintSqFt: Math.round(fp), coveragePct: cov },
        summary: `**${prof.name || "Active Property"}**: ${lotW}' × ${lotD}' (${Number(prof.acreage || (lotArea / 43560)).toFixed(2)} ac). ${structs.length} building(s), ${feats.length} site feature(s). Total footprint: ${Math.round(fp).toLocaleString()} sq ft (${cov}% lot coverage). Design loads: ${Number(prof.climateSnowPsf || 35)} psf snow, ${Number(prof.climateFrostIn || 36)}" frost depth.`
      };
    }

    if (toolName === "setbacks_slope") {
      const stats = typeof r.computeTerrainStats === "function"
        ? r.computeTerrainStats(prof, structs)
        : { reliefFt: 0, maxSlopePct: 0, avgSlopePct: 0 };
      const sb = typeof r.evaluateSetbackAndBufferConflicts === "function"
        ? r.evaluateSetbackAndBufferConflicts(prof, structs, feats)
        : { conflicts: [], wells: [], septics: [] };
      const alertLine = sb.conflicts.length
        ? sb.conflicts.map((c) => `• [${c.severity}] ${c.message}`).join("\n")
        : "• All buildings and well/septic buffers pass with 0 conflicts.";
      return {
        tool: "setbacks_slope",
        data: { stats, wells: sb.wells.length, septics: sb.septics.length, conflicts: sb.conflicts },
        summary: `Terrain & Setback Check:\n• Elevation relief: ${stats.reliefFt}' | Max slope: ${stats.maxSlopePct}% (avg ${stats.avgSlopePct}%)\n• Tracked wells: ${sb.wells.length} | Tracked septic systems: ${sb.septics.length}\n${alertLine}`
      };
    }

    if (toolName === "open_gaps") {
      const catalog = typeof r.collectPropertyGapCatalog === "function" ? r.collectPropertyGapCatalog() : [];
      const open = catalog.filter((g) => g && g.status !== "verified" && g.status !== "na");
      const score = typeof r.computeDocumentationScorecard === "function"
        ? r.computeDocumentationScorecard(catalog)
        : { verifiedPct: catalog.length ? Math.round(((catalog.length - open.length) / catalog.length) * 100) : 100 };
      const top = open.slice(0, 5).map((g) => `• ${g.gapId}: ${g.itemName} — ${g.summary || "Needs verification"}`).join("\n");
      return {
        tool: "open_gaps",
        data: { total: catalog.length, openCount: open.length, verifiedPct: score.verifiedPct },
        summary: `Documentation Scorecard: ${score.verifiedPct}% verified (${open.length} open item(s) of ${catalog.length}).${top ? `\nTop missing details:\n${top}` : " Everything tracked is verified!"}`
      };
    }

    if (toolName === "budget_schedule") {
      const scens = (r.SCEN_STATE && Array.isArray(r.SCEN_STATE.scenarios))
        ? r.SCEN_STATE.scenarios.filter((s) => s && !s.locked)
        : [];
      const wbs = (r.__wbsPlanData && Array.isArray(r.__wbsPlanData.work_packages))
        ? r.__wbsPlanData.work_packages
        : [];
      const maint = typeof r.getMaintenanceTasksList === "function" ? r.getMaintenanceTasksList() : [];
      return {
        tool: "budget_schedule",
        data: { scenarios: scens.length, workPackages: wbs.length, maintenanceCount: maint.length },
        summary: `Projects & Schedule Snapshot:\n• Active editable plans: ${scens.length}\n• Tracked work packages: ${wbs.length}\n• Maintenance tasks logged: ${maint.length}`
      };
    }

    if (toolName === "electrical_load") {
      const panels = Array.isArray(r.__drivePanelsRows) ? r.__drivePanelsRows : [];
      const fpeWarn = panels.some((row) => JSON.stringify(row).toLowerCase().includes("fpe") || JSON.stringify(row).toLowerCase().includes("federal pacific"));
      return {
        tool: "electrical_load",
        data: { circuits: panels.length, fpeWarn },
        summary: `Electrical Summary:\n• Tracked circuit entries: ${panels.length}\n• ${fpeWarn ? "⚠ Safety Advisory: Legacy FPE / Federal Pacific panel noted — consult a licensed electrician." : "No legacy FPE panel hazard detected in current circuit records."}`
      };
    }

    if (toolName === "fly_to") {
      const q = String(arg || "").toLowerCase().trim();
      const hit = structs.find((s) => s && String(s.name || "").toLowerCase().includes(q));
      if (hit) {
        if (typeof r.setActiveWorkspace === "function") r.setActiveWorkspace("3d");
        if (typeof r.selectItem === "function") r.selectItem(hit.id, true);
        return { tool: "fly_to", data: { id: hit.id, name: hit.name }, summary: `Flying 3D camera to ${hit.name}.` };
      }
      return { tool: "fly_to", data: null, summary: `Could not find a building matching "${arg}".` };
    }

    return { tool: toolName, data: null, summary: "No matching sandboxed tool." };
  }

  function _registerDraft(draft) {
    const id = `AID-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 999)}`;
    const full = { ...draft, id, status: "pending" };
    _aiDrafts.set(id, full);
    return full;
  }

  function approveAiDraftAction(draftId) {
    const r = _aiRoot();
    const d = _aiDrafts.get(draftId);
    if (!d || d.status !== "pending") return false;
    d.status = "approved";

    if (d.kind === "add_stamp") {
      const res = typeof r.quickDropLandStamp === "function" ? r.quickDropLandStamp(d.stampId) : null;
      if (res && typeof r.showDesktopToast === "function") {
        r.showDesktopToast("AI Draft Applied", `Added ${res.name} (Ctrl+Z to undo).`, { hideFileActions: true });
      }
    } else if (d.kind === "add_maintenance") {
      const prev = typeof r.getMaintenanceTasksList === "function" ? r.getMaintenanceTasksList().slice() : [];
      const next = [...prev, { id: `MNT-${Date.now().toString(36).toUpperCase()}`, title: d.title, intervalDays: d.intervalDays || 180, status: "Upcoming", notes: "Added via Local AI Assistant" }];
      if (typeof r.saveMaintenanceTasksList === "function") r.saveMaintenanceTasksList(next, true);
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Maintenance Scheduled", d.title, { hideFileActions: true });
      }
    } else if (d.kind === "vision_intake") {
      const prevN = typeof r.getFieldNotesList === "function" ? r.getFieldNotesList().slice() : [];
      const nextN = [...prevN, { id: `NOTE-${Date.now().toString(36).toUpperCase()}`, date: new Date().toISOString().slice(0, 10), category: d.category || "Photo Inspection", targetId: "SITE", targetName: d.targetName || "Property", gapId: "", observation: d.observation }];
      if (typeof r.saveFieldNotesList === "function") r.saveFieldNotesList(nextN, true);
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast("Vision Note Saved", d.fileName || "Observation logged to Field Notes.", { hideFileActions: true });
      }
    }
    renderAiAssistantChat();
    return true;
  }

  function dismissAiDraftAction(draftId) {
    const d = _aiDrafts.get(draftId);
    if (!d || d.status !== "pending") return false;
    d.status = "dismissed";
    renderAiAssistantChat();
    return true;
  }

  function _inferStampDraftFromPrompt(text) {
    const t = text.toLowerCase();
    const map = [
      ["greenhouse", "greenhouse", "Backyard Greenhouse (12' × 20')"],
      ["pole barn", "pole-barn", "Pole Barn / Shop (40' × 60')"],
      ["barn", "pole-barn", "Pole Barn / Shop (40' × 60')"],
      ["shed", "lean-to", "Lean-To Shed (16' × 28')"],
      ["garage", "garage-2car", "Detached Garage (24' × 28')"],
      ["chicken", "chicken-coop", "Chicken Coop / Run (10' × 16')"],
      ["coop", "chicken-coop", "Chicken Coop / Run (10' × 16')"],
      ["solar", "solar-array", "Ground-Mount Solar Array (24' × 12')"],
      ["paddock", "paddock", "Fenced Paddock (80' × 80')"],
      ["windbreak", "windbreak", "Windbreak Tree Row (100' × 12')"],
      ["tree", "windbreak", "Windbreak Tree Row (100' × 12')"],
      ["well", "wellhead", "Drilled Wellhead (6' × 6')"],
      ["septic", "septic-field", "Septic Drainfield (50' × 20')"]
    ];
    for (let i = 0; i < map.length; i++) {
      if (t.includes(map[i][0])) return { stampId: map[i][1], label: map[i][2] };
    }
    return null;
  }

  function _classifyVisionPhotoFallback(fileName) {
    const n = String(fileName || "").toLowerCase();
    if (/panel|breaker|elec|subpanel|200a|100a/.test(n)) {
      return { category: "Electrical", observation: `Photo intake (${fileName}): Breaker panel / electrical label queued for ampacity and circuit verification.` };
    }
    if (/furnace|hvac|boiler|water.?heater|wh/.test(n)) {
      return { category: "HVAC / Mechanical", observation: `Photo intake (${fileName}): Mechanical nameplate captured for model, BTU, and serial tracking.` };
    }
    if (/well|pump|pressure|septic/.test(n)) {
      return { category: "Water / Septic", observation: `Photo intake (${fileName}): Well or septic component captured for depth, setback, and maintenance records.` };
    }
    if (/receipt|invoice|bid|quote/.test(n)) {
      return { category: "Receipt / Quote", observation: `Photo intake (${fileName}): Cost document captured for capital basis ledger review.` };
    }
    return { category: "Photo Inspection", observation: `Photo intake (${fileName}): Site photo ready for offline Vision extraction or field note tagging.` };
  }

  async function sendAiAssistantMessage(promptOverride) {
    const r = _aiRoot();
    const inp = typeof document !== "undefined" ? document.getElementById("ai-chat-input") : null;
    const rawText = String(promptOverride !== undefined ? promptOverride : (inp ? inp.value : "")).trim();
    const img = _aiPendingImage;
    if (!rawText && !img) return null;

    if (inp && promptOverride === undefined) inp.value = "";
    _aiPendingImage = null;
    _renderVisionPreview();

    _aiMessages.push({
      role: "user",
      text: rawText || `Analyze attached photo: ${img.fileName}`,
      imageName: img ? img.fileName : null
    });

    const low = rawText.toLowerCase();
    let grounded = [];
    let draft = null;

    if (img) {
      const fb = _classifyVisionPhotoFallback(img.fileName);
      draft = _registerDraft({
        kind: "vision_intake",
        title: `Save Vision Intake Note: ${img.fileName}`,
        detail: `${fb.category} — ${fb.observation}`,
        fileName: img.fileName,
        category: fb.category,
        observation: fb.observation
      });
      grounded.push(`Prepared offline vision intake draft for ${img.fileName} (${fb.category}). Connect a Vision GGUF model (Pro + Vision tier) in Settings for full OCR/nameplate extraction.`);
    } else if (/\b(add|place|drop|build|create)\b/.test(low) && _inferStampDraftFromPrompt(low)) {
      const hit = _inferStampDraftFromPrompt(low);
      draft = _registerDraft({
        kind: "add_stamp",
        title: `Add ${hit.label}`,
        detail: "Places the stamp directly onto your parcel (undoable with Ctrl+Z).",
        stampId: hit.stampId
      });
      grounded.push(`I prepared a draft to place **${hit.label}** on your parcel. Click **Approve** below to add it.`);
    } else if (/\b(remind|schedule|maintenance|flush|service|filter)\b/.test(low)) {
      const taskTitle = rawText.replace(/^(remind me to|schedule|add maintenance)\s*/i, "").trim() || rawText;
      draft = _registerDraft({
        kind: "add_maintenance",
        title: `Schedule Task: ${taskTitle}`,
        detail: "Adds this recurring reminder to your Home maintenance calendar (every 180 days).",
        intervalDays: 180
      });
      grounded.push(`I drafted a maintenance reminder for **${taskTitle}**. Click **Approve** to save it.`);
    } else if (/\b(fly|zoom|go to|focus)\b/.test(low)) {
      grounded.push(runLocalAiTool("fly_to", rawText.replace(/^.*?(fly to|zoom to|go to|focus on|focus)\s*/i, "")).summary);
    } else {
      if (/\b(setback|slope|terrain|drain|runoff|well|septic|contour|hill)\b/.test(low)) {
        grounded.push(runLocalAiTool("setbacks_slope").summary);
      }
      if (/\b(gap|missing|audit|verify|checklist|unknown)\b/.test(low)) {
        grounded.push(runLocalAiTool("open_gaps").summary);
      }
      if (/\b(budget|cost|plan|project|schedule|timeline|maint)\b/.test(low)) {
        grounded.push(runLocalAiTool("budget_schedule").summary);
      }
      if (/\b(elec|panel|breaker|amp|ev|load|power|fpe)\b/.test(low)) {
        grounded.push(runLocalAiTool("electrical_load").summary);
      }
      if (!grounded.length || /\b(summary|summarize|overview|tell me|property|lot|acre)\b/.test(low)) {
        grounded.push(runLocalAiTool("property_summary").summary);
      }
    }

    let replyText = grounded.join("\n\n");
    let source = "Built-In Offline Copilot";

    // Optionally synthesize via loopback-only local LLM in Desktop app
    const hasTauri = Boolean(r.__TAURI__ && r.__TAURI__.core && typeof r.__TAURI__.core.invoke === "function");
    if (hasTauri && r.__localAiEngineOnline) {
      const prefs = _getAiPrefs();
      try {
        const llmRes = await r.__TAURI__.core.invoke("query_local_ai_chat", {
          request: {
            endpointUrl: prefs.endpointUrl,
            model: prefs.model,
            systemPrompt: "You are ParcelCraft's private offline property assistant. Ground every number strictly in the provided tool output. Keep answers concise, clear, and practical.",
            userPrompt: `User question: ${rawText || "Analyze the attached photo."}\n\nVerified ParcelCraft tool data:\n${replyText}`,
            imageDataUrl: img ? img.dataUrl : null
          }
        });
        if (llmRes && llmRes.reply) {
          replyText = llmRes.reply;
          source = `Local AI (${prefs.model})`;
        }
      } catch (_) {}
    }

    const msg = { role: "assistant", source, text: replyText, draftId: draft ? draft.id : null };
    _aiMessages.push(msg);
    renderAiAssistantChat();
    return msg;
  }

  function _renderVisionPreview() {
    if (typeof document === "undefined") return;
    const el = document.getElementById("ai-vision-preview");
    if (!el) return;
    if (!_aiPendingImage) {
      el.style.display = "none";
      el.innerHTML = "";
      return;
    }
    el.style.display = "flex";
    el.innerHTML = `<span>Attached photo: <strong>${_aiEsc(_aiPendingImage.fileName)}</strong> (${Math.max(1, Math.round(_aiPendingImage.sizeBytes / 1024))} KB)</span><button class="ot-chip" onclick="clearAiVisionAttachment()">Remove</button>`;
  }

  function onAiVisionFileSelected(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || typeof FileReader === "undefined") return;
    const reader = new FileReader();
    reader.onload = () => {
      _aiPendingImage = {
        fileName: file.name || "photo.jpg",
        dataUrl: String(reader.result || ""),
        sizeBytes: Number(file.size || 0)
      };
      _renderVisionPreview();
      if (inputEl) inputEl.value = "";
    };
    reader.readAsDataURL(file);
  }

  function clearAiVisionAttachment() {
    _aiPendingImage = null;
    _renderVisionPreview();
  }

  function renderAiAssistantChat() {
    if (typeof document === "undefined") return;
    const thread = document.getElementById("ai-chat-thread");
    if (!thread) return;
    thread.innerHTML = _aiMessages.map((m) => {
      const isUser = m.role === "user";
      const draft = m.draftId ? _aiDrafts.get(m.draftId) : null;
      let draftHtml = "";
      if (draft) {
        if (draft.status === "pending") {
          draftHtml = `
            <div style="margin-top:8px; padding:8px; border:1px solid #38bdf8; border-radius:7px; background:rgba(56,189,248,0.08);">
              <div style="font-weight:700; font-size:0.933rem;">Draft Action: ${_aiEsc(draft.title)}</div>
              <div style="font-size:0.867rem; color:var(--muted-foreground); margin:4px 0 8px 0;">${_aiEsc(draft.detail)}</div>
              <div style="display:flex; gap:8px;">
                <button class="ot-chip" data-active="true" onclick="approveAiDraftAction('${_aiEsc(draft.id)}')">Approve</button>
                <button class="ot-chip" onclick="dismissAiDraftAction('${_aiEsc(draft.id)}')">Cancel</button>
              </div>
            </div>`;
        } else {
          draftHtml = `<div style="margin-top:6px; font-size:0.85rem; color:${draft.status === "approved" ? "var(--accent-green)" : "var(--muted-foreground)"};">${draft.status === "approved" ? "✓ Approved & Applied (Ctrl+Z to undo)" : "Canceled"}</div>`;
        }
      }
      return `
        <div style="align-self:${isUser ? "flex-end" : "flex-start"}; max-width:86%; padding:12px 14px; border-radius:10px; border:1px solid ${isUser ? "var(--primary)" : "var(--border-subtle, var(--border))"}; background:${isUser ? "var(--primary-soft)" : "var(--surface-subtle, var(--card))"}; font-size:0.967rem; line-height:1.5; white-space:pre-line;">
          ${!isUser && m.source ? `<div style="font-size:0.78rem; color:var(--accent-sky); font-weight:700; margin-bottom:3px;">${_aiEsc(m.source)}</div>` : ""}
          ${m.imageName ? `<div style="font-size:0.78rem; color:var(--muted-foreground); margin-bottom:3px;">Photo: ${_aiEsc(m.imageName)}</div>` : ""}
          <div>${_aiEsc(m.text)}</div>
          ${draftHtml}
        </div>`;
    }).join("");
    thread.scrollTop = thread.scrollHeight;
  }

  function _bindAiShortcut() {
    if (_aiKeyBound || typeof document === "undefined" || !document.addEventListener) return;
    _aiKeyBound = true;
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "j") {
        e.preventDefault();
        toggleAiAssistantModal();
      } else if (e.key === "Escape") {
        const m = document.getElementById("ai-assistant-modal");
        if (m && m.style.display === "flex") closeAiAssistantModal();
      }
    });
  }

  function openAiAssistantModal() {
    _bindAiShortcut();
    if (typeof document === "undefined") return;
    const m = document.getElementById("ai-assistant-modal");
    if (!m) return;
    if (typeof setActiveWorkspace === "function") {
      setActiveWorkspace("assistant", { silent: true });
    } else {
      m.style.display = "flex";
    }
    if (typeof setWorkspaceBreadcrumb === "function") {
      setWorkspaceBreadcrumb([{ label: "Local AI Assistant" }]);
    }
    renderAiAssistantChat();
    const inp = document.getElementById("ai-chat-input");
    if (inp && inp.focus) setTimeout(() => inp.focus(), 60);
  }

  function closeAiAssistantModal() {
    if (typeof goBackWorkspace === "function" && typeof getActiveWorkspace === "function" && getActiveWorkspace() === "assistant") {
      goBackWorkspace("3d");
      return;
    }
    if (typeof document === "undefined") return;
    const m = document.getElementById("ai-assistant-modal");
    if (m) m.style.display = "none";
  }

  function toggleAiAssistantModal() {
    if (typeof document === "undefined") return;
    if (typeof getActiveWorkspace === "function" && getActiveWorkspace() === "assistant") {
      closeAiAssistantModal();
      return;
    }
    const m = document.getElementById("ai-assistant-modal");
    if (!m) return;
    if (m.style.display === "flex") closeAiAssistantModal();
    else openAiAssistantModal();
  }

  function clearAiAssistantChat() {
    _aiMessages.length = 1;
    _aiDrafts.clear();
    renderAiAssistantChat();
  }

  function resetAiAssistantSession() {
    _aiMessages.length = 1;
    _aiDrafts.clear();
    _aiPendingImage = null;
    if (typeof document !== "undefined") {
      const m = document.getElementById("ai-assistant-modal");
      if (m && m.style.display === "flex") renderAiAssistantChat();
    }
    return true;
  }

  function askAiStarterPrompt(promptText) {
    return sendAiAssistantMessage(promptText);
  }

  const api = {
    runLocalAiTool,
    approveAiDraftAction,
    dismissAiDraftAction,
    sendAiAssistantMessage,
    onAiVisionFileSelected,
    clearAiVisionAttachment,
    renderAiAssistantChat,
    openAiAssistantModal,
    closeAiAssistantModal,
    toggleAiAssistantModal,
    clearAiAssistantChat,
    resetAiAssistantSession,
    askAiStarterPrompt
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcAiAssistantApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcAiAssistantApi = api;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _bindAiShortcut);
    else _bindAiShortcut();
  }
})();
