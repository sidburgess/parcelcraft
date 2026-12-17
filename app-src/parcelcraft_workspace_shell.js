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

  const workspaceApi = {
    WORKSPACES,
    getActiveWorkspace,
    setActiveWorkspace,
    toggle3dPanelDrawer
  };

  if (typeof globalThis !== "undefined") {
    globalThis.WORKSPACES = WORKSPACES;
    globalThis.getActiveWorkspace = getActiveWorkspace;
    globalThis.setActiveWorkspace = setActiveWorkspace;
    globalThis.toggle3dPanelDrawer = toggle3dPanelDrawer;
    globalThis.__pcWorkspaceApi = workspaceApi;
  }
  if (typeof window !== "undefined") {
    window.WORKSPACES = WORKSPACES;
    window.getActiveWorkspace = getActiveWorkspace;
    window.setActiveWorkspace = setActiveWorkspace;
    window.toggle3dPanelDrawer = toggle3dPanelDrawer;
    window.__pcWorkspaceApi = workspaceApi;
  }

  if (typeof document !== "undefined") {
    syncWorkspaceChrome(WORKSPACES["3d"]);
  }
})();
