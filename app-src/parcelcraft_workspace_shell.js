// =========================================================================
// PARCELCRAFT v4.0.0 — UNIFIED WORKSPACE SHELL & NAVIGATION CONTROLLER
// Standardizes 5 Primary Workspaces (Home, 3D View, Projects, Utilities,
// Library) + Properties across a consistent docked app shell.
// =========================================================================

(function () {
  "use strict";

  const WORKSPACES = {
    home: {
      id: "home",
      label: "Home",
      title: "Property Home",
      modalId: "dashboard-modal",
      railBtnId: "tab-btn-dashboard",
      renderFnName: "renderDashboardModal"
    },
    "3d": {
      id: "3d",
      label: "3D View",
      title: "3D Property View",
      modalId: null,
      railBtnId: "ws-btn-3d",
      renderFnName: null
    },
    projects: {
      id: "projects",
      label: "Projects",
      title: "Projects & Estimates",
      modalId: "wbs-modal",
      railBtnId: "tab-btn-portfolio",
      renderFnName: "renderWbsPortfolioModal"
    },
    utilities: {
      id: "utilities",
      label: "Utilities",
      title: "Systems & Utilities",
      modalId: "utilities-modal",
      railBtnId: "tab-btn-utilities",
      renderFnName: "renderUtilitiesModal"
    },
    library: {
      id: "library",
      label: "Library",
      title: "Property Library",
      modalId: "field-docs-modal",
      railBtnId: "tab-btn-gaps",
      renderFnName: "renderFieldDocsModal"
    },
    properties: {
      id: "properties",
      label: "Properties",
      title: "Properties & Setup",
      modalId: "property-modal",
      railBtnId: "tab-btn-property",
      renderFnName: "renderPropertyHubModal"
    }
  };

  let activeWorkspaceId = "3d";
  const _dockedPanels = new Map();
  const _focusTrapStack = [];
  let _trapListenerInstalled = false;

  function _isVisibleFocusable(el) {
    if (!el || el.disabled) return false;
    if (el.getAttribute && el.getAttribute("aria-hidden") === "true") return false;
    if (el.style && el.style.display === "none") return false;
    if (typeof el.offsetParent !== "undefined" && el.offsetParent === null && (!el.style || el.style.position !== "fixed")) {
      // Allow nodes in headless DOM sandboxes where offsetParent is undefined
      return false;
    }
    return true;
  }

  function getFocusableElements(container) {
    if (!container || typeof container.querySelectorAll !== "function") return [];
    const selector = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const nodes = Array.from(container.querySelectorAll(selector));
    return nodes.filter(_isVisibleFocusable);
  }

  function _onFocusTrapKeydown(e) {
    if (!e || e.key !== "Tab" || _focusTrapStack.length === 0) return;
    const top = _focusTrapStack[_focusTrapStack.length - 1];
    if (!top || !top.modalEl) return;
    if (top.modalEl.style && top.modalEl.style.display === "none") return;
    const focusables = getFocusableElements(top.modalEl);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = typeof document !== "undefined" ? document.activeElement : null;
    if (e.shiftKey) {
      if (!active || active === first || (typeof top.modalEl.contains === "function" && !top.modalEl.contains(active))) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (typeof last.focus === "function") last.focus();
      }
    } else if (!active || active === last || (typeof top.modalEl.contains === "function" && !top.modalEl.contains(active))) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      if (typeof first.focus === "function") first.focus();
    }
  }

  function ensureFocusTrapListener() {
    if (_trapListenerInstalled || typeof document === "undefined" || typeof document.addEventListener !== "function") return;
    document.addEventListener("keydown", _onFocusTrapKeydown, true);
    _trapListenerInstalled = true;
  }

  function activateModalFocusTrap(modalEl) {
    if (!modalEl) return null;
    ensureFocusTrapListener();
    const existingIdx = _focusTrapStack.findIndex((entry) => entry.modalEl === modalEl);
    if (existingIdx >= 0) return _focusTrapStack[existingIdx];
    const openerEl = (typeof document !== "undefined" && document.activeElement) ? document.activeElement : null;
    const entry = { modalEl, openerEl };
    _focusTrapStack.push(entry);
    const focusables = getFocusableElements(modalEl);
    if (focusables.length > 0 && typeof focusables[0].focus === "function") {
      try { focusables[0].focus(); } catch (_) {}
    } else if (typeof modalEl.focus === "function") {
      if (typeof modalEl.setAttribute === "function" && !modalEl.getAttribute("tabindex")) {
        modalEl.setAttribute("tabindex", "-1");
      }
      try { modalEl.focus(); } catch (_) {}
    }
    return entry;
  }

  function releaseModalFocusTrap(modalEl) {
    if (!_focusTrapStack.length) return;
    const idx = modalEl
      ? _focusTrapStack.findIndex((entry) => entry.modalEl === modalEl)
      : _focusTrapStack.length - 1;
    if (idx < 0) return;
    const [entry] = _focusTrapStack.splice(idx, 1);
    const opener = entry && entry.openerEl;
    if (opener && typeof opener.focus === "function" && (typeof opener.isConnected === "undefined" || opener.isConnected)) {
      try { opener.focus(); } catch (_) {}
    }
  }

  function announceStatus(message, urgent) {
    if (typeof document === "undefined") return "";
    const text = String(message || "").trim();
    if (!text) return "";
    const targetId = urgent ? "a11y-alert-region" : "a11y-live-region";
    const el = document.getElementById(targetId);
    if (!el) return text;
    el.textContent = "";
    if (typeof setTimeout === "function") {
      setTimeout(() => { el.textContent = text; }, 10);
    } else {
      el.textContent = text;
    }
    return text;
  }

  function restoreDockedPanels(exceptModalId) {
    const keys = Array.from(_dockedPanels.keys());
    keys.forEach((modalId) => {
      if (exceptModalId && modalId === exceptModalId) return;
      const rec = _dockedPanels.get(modalId);
      if (!rec) return;
      try {
        if (rec.boxEl && rec.boxEl.classList && typeof rec.boxEl.classList.remove === "function") {
          rec.boxEl.classList.remove("pc-docked-panel");
        }
        if (rec.originalParent && rec.boxEl && typeof rec.originalParent.appendChild === "function") {
          rec.originalParent.appendChild(rec.boxEl);
        }
      } catch (_) {}
      _dockedPanels.delete(modalId);
    });
  }

  function dockModalIntoHost(modalId, hostEl) {
    if (typeof document === "undefined" || !modalId || !hostEl) return false;
    const modalEl = document.getElementById(modalId);
    if (!modalEl) return false;
    const boxEl = (typeof modalEl.querySelector === "function" && modalEl.querySelector(".equip-box")) || modalEl.firstElementChild || null;
    if (!boxEl) return false;
    restoreDockedPanels(modalId);
    if (!_dockedPanels.has(modalId)) {
      _dockedPanels.set(modalId, { modalEl, boxEl, originalParent: boxEl.parentNode || modalEl });
    }
    modalEl.style.display = "none";
    if (boxEl.classList && typeof boxEl.classList.add === "function") {
      boxEl.classList.add("pc-docked-panel");
    }
    if (typeof hostEl.appendChild === "function") {
      hostEl.appendChild(boxEl);
    }
    return true;
  }

  function isModalDocked(modalId) {
    return _dockedPanels.has(modalId);
  }

  function setupOverlayFocusTrapObservers() {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const overlays = document.querySelectorAll(".cmd-backdrop:not(.ws-page)");
    overlays.forEach((modalEl) => {
      if (modalEl.__pcFocusObs) return;
      const obs = new MutationObserver(() => {
        const disp = modalEl.style ? modalEl.style.display : "";
        const isOpen = disp && disp !== "none";
        if (isOpen) {
          activateModalFocusTrap(modalEl);
        } else {
          releaseModalFocusTrap(modalEl);
        }
      });
      obs.observe(modalEl, { attributes: true, attributeFilter: ["style"] });
      modalEl.__pcFocusObs = obs;
    });
  }

  function getActiveWorkspace() {
    return activeWorkspaceId;
  }

  function syncWorkspaceChrome(ws) {
    if (typeof document === "undefined") return;
    const isNot3d = ws.id !== "3d";
    if (document.body && document.body.classList && typeof document.body.classList.toggle === "function") {
      document.body.classList.toggle("ws-not-3d", isNot3d);
    }
    const crumb = document.getElementById("ws-breadcrumb");
    if (crumb) {
      crumb.textContent = ws.title;
    }
    const panelsBtn = document.getElementById("btn-3d-panels");
    if (panelsBtn) {
      panelsBtn.style.display = isNot3d ? "none" : "inline-flex";
    }
    Object.keys(WORKSPACES).forEach((key) => {
      const item = WORKSPACES[key];
      const btn = document.getElementById(item.railBtnId);
      if (btn && typeof btn.setAttribute === "function") {
        btn.setAttribute("data-active", item.id === ws.id ? "true" : "false");
      }
    });
  }

  function setActiveWorkspace(wsId, opts) {
    const targetId = WORKSPACES[wsId] ? wsId : "3d";
    const ws = WORKSPACES[targetId];
    activeWorkspaceId = targetId;
    const options = opts || {};

    restoreDockedPanels();

    if (typeof document !== "undefined") {
      Object.keys(WORKSPACES).forEach((key) => {
        const item = WORKSPACES[key];
        if (!item.modalId || item.id === targetId) return;
        const m = document.getElementById(item.modalId);
        if (m) m.style.display = "none";
      });

      if (ws.modalId) {
        const targetModal = document.getElementById(ws.modalId);
        if (targetModal) targetModal.style.display = "flex";
        if (targetId !== "3d" && typeof setLeftTab === "function" && typeof state !== "undefined" && state.leftTab) {
          setLeftTab(null);
        }
      }
    }

    syncWorkspaceChrome(ws);

    if (!options.silent && ws.renderFnName && typeof globalThis[ws.renderFnName] === "function") {
      try {
        globalThis[ws.renderFnName]();
      } catch (err) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn("Workspace render warning:", ws.id, err);
        }
      }
    }

    if (!options.silent && targetId === "3d" && typeof requestRender === "function") {
      requestRender();
    }

    if (!options.silent) {
      announceStatus(`Switched to ${ws.title}`);
    }

    return targetId;
  }

  function toggle3dPanelDrawer(tab) {
    if (activeWorkspaceId !== "3d") {
      setActiveWorkspace("3d");
    }
    if (typeof setLeftTab !== "function") return;
    if (tab) {
      setLeftTab(tab);
      return;
    }
    const currentTab = (typeof state !== "undefined" && state.leftTab) ? state.leftTab : null;
    setLeftTab(currentTab ? currentTab : "explorer");
  }

  function resolve3dTargetId(targetId) {
    const items = (typeof ITEMS !== "undefined" && ITEMS) ? ITEMS : (globalThis.ITEMS || (typeof window !== "undefined" && window.ITEMS) || {});
    if (targetId && items[targetId]) return targetId;
    const structs = typeof getPropertyStructuresList === "function" ? (getPropertyStructuresList() || []) : [];
    const want = String(targetId || "").toLowerCase();
    if (want) {
      const byStructId = structs.find((s) => s && String(s.id || "").toLowerCase() === want);
      if (byStructId && items[byStructId.id]) return byStructId.id;
      const isGar = /gar|shop|barn|outbldg/i.test(want);
      const isRes = /res|house|main|home|basement|kitchen|bath/i.test(want);
      if (isGar) {
        const g = structs.find((s) => s && /gar|shop|barn/i.test(`${s.name || ""} ${s.category || ""}`));
        if (g && items[g.id]) return g.id;
      }
      if (isRes) {
        const r = structs.find((s) => s && /res|house|main|home/i.test(`${s.name || ""} ${s.category || ""}`));
        if (r && items[r.id]) return r.id;
      }
      const byName = Object.keys(items).find((k) => {
        const it = items[k];
        return it && String(it.name || "").toLowerCase().includes(want);
      });
      if (byName) return byName;
    }
    const firstStruct = structs.find((s) => s && s.id && items[s.id]);
    if (firstStruct) return firstStruct.id;
    const keys = Object.keys(items);
    return keys.length ? keys[0] : (targetId || null);
  }

  function focusItemIn3DWorkspace(targetId, opts) {
    const options = opts || {};
    setActiveWorkspace("3d");

    if (options.enableGroundXray && typeof toggleLayer === "function") {
      toggleLayer("xrayGround", true);
      if (typeof document !== "undefined") {
        const chk = document.getElementById("chk-xray-ground");
        if (chk) chk.checked = true;
      }
    }
    if (options.enableXray && typeof toggleLayer === "function") {
      toggleLayer("mepXray", true);
      if (typeof document !== "undefined") {
        const chk = document.getElementById("chk-mep-xray");
        if (chk) chk.checked = true;
      }
    }

    const resolvedId = resolve3dTargetId(targetId);
    const items = (typeof ITEMS !== "undefined" && ITEMS) ? ITEMS : (globalThis.ITEMS || (typeof window !== "undefined" && window.ITEMS) || {});

    if (resolvedId && typeof selectItem === "function") {
      selectItem(resolvedId, !options.camera);
    }
    if (options.camera && typeof startFlight === "function") {
      startFlight(options.camera, 420);
    }
    if (options.openInspector !== false && typeof toggleInspector === "function") {
      toggleInspector(true);
    }
    const inspTab = options.inspectorTab || "specs";
    if (typeof setInspectorTab === "function") {
      setInspectorTab(inspTab);
    }
    const displayLabel = options.label || (resolvedId && items[resolvedId] && items[resolvedId].name) || resolvedId || "Property View";
    if (typeof showDesktopToast === "function") {
      showDesktopToast("Focused in 3D View", displayLabel, { hideFileActions: true });
    }
    return { workspace: "3d", resolvedId, inspectorTab: inspTab };
  }

  const workspaceApi = {
    WORKSPACES,
    getActiveWorkspace,
    setActiveWorkspace,
    toggle3dPanelDrawer,
    focusItemIn3DWorkspace,
    dockModalIntoHost,
    restoreDockedPanels,
    isModalDocked,
    announceStatus,
    getFocusableElements,
    activateModalFocusTrap,
    releaseModalFocusTrap
  };

  if (typeof globalThis !== "undefined") {
    globalThis.WORKSPACES = WORKSPACES;
    globalThis.getActiveWorkspace = getActiveWorkspace;
    globalThis.setActiveWorkspace = setActiveWorkspace;
    globalThis.toggle3dPanelDrawer = toggle3dPanelDrawer;
    globalThis.focusItemIn3DWorkspace = focusItemIn3DWorkspace;
    globalThis.dockModalIntoHost = dockModalIntoHost;
    globalThis.restoreDockedPanels = restoreDockedPanels;
    globalThis.isModalDocked = isModalDocked;
    globalThis.announceStatus = announceStatus;
    globalThis.getFocusableElements = getFocusableElements;
    globalThis.activateModalFocusTrap = activateModalFocusTrap;
    globalThis.releaseModalFocusTrap = releaseModalFocusTrap;
    globalThis.__pcWorkspaceApi = workspaceApi;
  }
  if (typeof window !== "undefined") {
    window.WORKSPACES = WORKSPACES;
    window.getActiveWorkspace = getActiveWorkspace;
    window.setActiveWorkspace = setActiveWorkspace;
    window.toggle3dPanelDrawer = toggle3dPanelDrawer;
    window.focusItemIn3DWorkspace = focusItemIn3DWorkspace;
    window.dockModalIntoHost = dockModalIntoHost;
    window.restoreDockedPanels = restoreDockedPanels;
    window.isModalDocked = isModalDocked;
    window.announceStatus = announceStatus;
    window.getFocusableElements = getFocusableElements;
    window.activateModalFocusTrap = activateModalFocusTrap;
    window.releaseModalFocusTrap = releaseModalFocusTrap;
    window.__pcWorkspaceApi = workspaceApi;
  }

  if (typeof document !== "undefined") {
    syncWorkspaceChrome(WORKSPACES["3d"]);
    if (document.readyState === "loading" && typeof document.addEventListener === "function") {
      document.addEventListener("DOMContentLoaded", setupOverlayFocusTrapObservers);
    } else {
      setupOverlayFocusTrapObservers();
    }
  }
})();
