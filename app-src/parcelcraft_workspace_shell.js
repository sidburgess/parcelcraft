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
    focusItemIn3DWorkspace
  };

  if (typeof globalThis !== "undefined") {
    globalThis.WORKSPACES = WORKSPACES;
    globalThis.getActiveWorkspace = getActiveWorkspace;
    globalThis.setActiveWorkspace = setActiveWorkspace;
    globalThis.toggle3dPanelDrawer = toggle3dPanelDrawer;
    globalThis.focusItemIn3DWorkspace = focusItemIn3DWorkspace;
    globalThis.__pcWorkspaceApi = workspaceApi;
  }
  if (typeof window !== "undefined") {
    window.WORKSPACES = WORKSPACES;
    window.getActiveWorkspace = getActiveWorkspace;
    window.setActiveWorkspace = setActiveWorkspace;
    window.toggle3dPanelDrawer = toggle3dPanelDrawer;
    window.focusItemIn3DWorkspace = focusItemIn3DWorkspace;
    window.__pcWorkspaceApi = workspaceApi;
  }

  if (typeof document !== "undefined") {
    syncWorkspaceChrome(WORKSPACES["3d"]);
  }
})();
