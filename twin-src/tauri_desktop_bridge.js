// ============================================================================
// PART 4: TAURI DESKTOP BRIDGE (Google Drive Scenario & Photo Workspace Sync)
// ============================================================================
(function initTauriDesktopBridge() {
  const internals = typeof window !== "undefined" ? window.__TAURI_INTERNALS__ : null;
  if (!internals || typeof internals.invoke !== "function") return;

  const invoke = (cmd, args) => internals.invoke(cmd, args || {});
  let _syncTimer = null;

  const syncCustomScenariosToDrive = () => {
    if (typeof SCEN_STATE === "undefined") return;
    if (_syncTimer) clearTimeout(_syncTimer);
    _syncTimer = setTimeout(() => {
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

  setTimeout(async () => {
    try {
      const status = await invoke("get_workspace_status");
      window.__desktopWorkspaceStatus = status;
      const driveScenarios = await invoke("load_workspace_scenarios");
      if (Array.isArray(driveScenarios) && driveScenarios.length > 0 && typeof SCEN_STATE !== "undefined") {
        const byId = new Map();
        (SCEN_STATE.scenarios || []).forEach((s) => {
          if (!s.locked) byId.set(s.id, s);
        });
        driveScenarios.forEach((ds) => {
          if (ds && ds.id && ds.id !== AS_BUILT_SCENARIO_ID) {
            byId.set(ds.id, Object.assign({}, ds, { locked: false }));
          }
        });
        const asBuilt = SCEN_STATE.scenarios.find((s) => s.locked) || createDefaultScenarios()[0];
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
      } else if (status && status.exists) {
        syncCustomScenariosToDrive();
      }
      const brand = document.querySelector(".brand-pill");
      if (brand && status && status.exists) {
        brand.title = `Desktop Mode · Connected to ${status.workspacePath} (${status.photoCount} inbox photos)`;
      }
    } catch (e) {}
  }, 200);
})();
