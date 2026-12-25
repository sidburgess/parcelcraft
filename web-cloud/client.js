import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
};

function initParcelCraftCloudClient() {
  if (typeof window === "undefined") return;

  // Normalize numeric loopback 127.0.0.1 -> localhost before Firebase Auth popup OAuth
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === "127.0.0.1") {
    standaloneUrl.hostname = "localhost";
    window.location.replace(standaloneUrl.toString());
    return;
  }

  window.__PARCELCRAFT_WEB_APP__ = true;

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  const auth = getAuth(app);

  function handleFirestoreError(error, operationType, path) {
    const u = auth.currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path,
      authInfo: {
        userId: u ? u.uid : null,
        email: u ? u.email : null,
        emailVerified: u ? u.emailVerified : null,
        isAnonymous: u ? u.isAnonymous : null,
        tenantId: u ? u.tenantId : null,
        providerInfo: u && Array.isArray(u.providerData)
          ? u.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
          : []
      }
    };
    console.error("Firestore Error: ", JSON.stringify(errInfo));
    if (typeof window.setSaveStateIndicator === "function") {
      window.setSaveStateIndicator("error", errInfo.error);
    }
    if (typeof window.showDesktopToast === "function") {
      window.showDesktopToast("Save permission error", errInfo.error, { hideFileActions: true, urgent: true });
    }
    throw new Error(JSON.stringify(errInfo));
  }

  let _unsubProperties = null;
  let _unsubMedia = null;
  let _saveDebounceTimer = null;
  let _isHydratingSnapshot = false;
  let _signInPromise = null;
  let _pendingActionAfterAuth = null;
  let _connectivityCheckedUid = null;

  const _propertyDocsMap = new Map(); // propertyId -> docData
  const _mediaDocsMap = new Map(); // mediaId -> docData
  let _activePropertyId = "";
  let _lastSavedSig = "";

  function sanitizeDocId(raw, prefix = "prop") {
    const cleaned = String(raw || "")
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48);
    if (cleaned.length >= 3) return cleaned;
    return `${prefix}_${Date.now().toString(36)}`;
  }

  function newEntityId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return sanitizeDocId(`${prefix}_${Date.now().toString(36)}_${rand}`, prefix);
  }

  function showStandaloneSignInBanner(reasonMsg) {
    let bar = document.getElementById("pc-cloud-auth-alert");
    const appShell = document.querySelector(".app-shell");
    const topBar = document.querySelector(".top-bar");
    if (!bar && appShell && topBar) {
      bar = document.createElement("div");
      bar.id = "pc-cloud-auth-alert";
      bar.setAttribute("role", "alert");
      bar.style.cssText =
        "display:flex; align-items:center; justify-content:space-between; gap:12px; padding:7px 14px; " +
        "background:var(--status-warn-bg); color:var(--status-warn-fg); border-bottom:1px solid var(--status-warn-bd); " +
        "font-size:var(--pc-fs-sm); z-index:29;";
      topBar.insertAdjacentElement("afterend", bar);
    }
    if (!bar) return;
    const href = new URL(window.location.href).toString();
    bar.innerHTML = "";
    const msgSpan = document.createElement("span");
    msgSpan.textContent = reasonMsg || "Sign-in popup cannot open inside an embedded preview frame.";
    const rightWrap = document.createElement("div");
    rightWrap.style.cssText = "display:inline-flex; align-items:center; gap:10px; flex-shrink:0;";
    const openLink = document.createElement("a");
    openLink.href = href;
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.textContent = "Open in Browser to Sign In";
    openLink.style.cssText =
      "font-weight:600; color:var(--foreground); text-decoration:underline; white-space:nowrap;";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "close-btn";
    closeBtn.setAttribute("aria-label", "Dismiss sign-in notice");
    closeBtn.textContent = "×";
    closeBtn.onclick = () => {
      bar.style.display = "none";
    };
    rightWrap.appendChild(openLink);
    rightWrap.appendChild(closeBtn);
    bar.appendChild(msgSpan);
    bar.appendChild(rightWrap);
    bar.style.display = "flex";
  }

  function hideStandaloneSignInBanner() {
    const bar = document.getElementById("pc-cloud-auth-alert");
    if (bar) bar.style.display = "none";
  }

  function setCloudSavePill(mode, detail) {
    const pill = document.getElementById("save-state-pill");
    if (!pill) return;
    if (mode === "signin") {
      pill.setAttribute("data-state", "draft");
      pill.textContent = "Sign in to save";
      pill.title = detail || "Sign in with Google to save your property workspace across devices.";
      pill.style.cursor = "pointer";
      pill.onclick = () => {
        promptGoogleSignIn().catch(() => {});
      };
      return;
    }
    pill.style.cursor = "";
    pill.onclick = null;
    if (typeof window.setSaveStateIndicator === "function") {
      window.setSaveStateIndicator(mode, detail);
    }
  }

  async function promptGoogleSignIn() {
    if (auth.currentUser) return auth.currentUser;
    if (window.self !== window.top) {
      showStandaloneSignInBanner("Open ParcelCraft in its own browser tab to sign in with Google.");
    }
    if (_signInPromise) return _signInPromise;
    const provider = new GoogleAuthProvider();
    _signInPromise = signInWithPopup(auth, provider)
      .then((cred) => {
        hideStandaloneSignInBanner();
        return cred.user;
      })
      .catch((err) => {
        const code = String((err && err.code) || "");
        if (
          code === "auth/popup-blocked" ||
          code === "auth/popup-closed-by-user" ||
          code === "auth/cancelled-popup-request" ||
          code === "auth/unauthorized-domain" ||
          window.self !== window.top
        ) {
          const msg = code === "auth/unauthorized-domain"
            ? "Sign-in domain is still activating (takes up to 60 seconds). Reload or open directly in a new tab."
            : "Sign-in popup was closed or blocked. Open in a standalone browser tab to sign in with Google.";
          showStandaloneSignInBanner(msg);
        } else if (typeof window.showDesktopToast === "function") {
          window.showDesktopToast("Sign-in error", String((err && err.message) || err), { hideFileActions: true, urgent: true });
        }
        setCloudSavePill("signin", "Sign in with Google to save changes.");
        return null;
      })
      .finally(() => {
        _signInPromise = null;
      });
    return _signInPromise;
  }

  function closeAccountMenu() {
    const menu = document.getElementById("cloud-acct-menu");
    const btn = document.getElementById("btn-cloud-account");
    if (menu) menu.style.display = "none";
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function mountCloudAccountControl() {
    const openFolderBtn = document.getElementById("btn-open-folder");
    if (openFolderBtn) {
      openFolderBtn.style.display = "none";
    }
    let wrap = document.getElementById("cloud-acct-wrap");
    const themeBtn = document.getElementById("btn-theme-toggle");
    const topRight = document.querySelector(".top-right");
    if (!wrap && topRight) {
      wrap = document.createElement("div");
      wrap.id = "cloud-acct-wrap";
      wrap.className = "tb-dd-wrap";
      if (themeBtn && themeBtn.parentElement === topRight) {
        topRight.insertBefore(wrap, themeBtn);
      } else {
        topRight.appendChild(wrap);
      }
      document.addEventListener("click", (ev) => {
        if (wrap && !wrap.contains(ev.target)) {
          closeAccountMenu();
        }
      });
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") closeAccountMenu();
      });
    }
    renderCloudAccountControl();
  }

  function renderCloudAccountControl() {
    const wrap = document.getElementById("cloud-acct-wrap");
    if (!wrap) return;
    const user = auth.currentUser;
    const userIcon = `<svg class="pc-ico" viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    if (!user) {
      wrap.innerHTML = `<button id="btn-cloud-account" type="button" class="hdr-btn" style="height:30px; padding:0 9px; gap:5px;" aria-label="Sign in with Google">${userIcon}<span class="hide-md">Sign in</span></button>`;
      const btn = document.getElementById("btn-cloud-account");
      if (btn) {
        btn.onclick = () => {
          promptGoogleSignIn().catch(() => {});
        };
      }
      return;
    }

    const labelRaw = String(user.displayName || (user.email ? user.email.split("@")[0] : "Account")).trim() || "Account";
    const shortLabel = labelRaw.split(/\s+/)[0].slice(0, 12);
    wrap.innerHTML = `
      <button id="btn-cloud-account" type="button" class="hdr-btn tb-dd-btn" style="height:30px; max-width:116px; padding:0 8px; gap:5px;" aria-haspopup="menu" aria-expanded="false" aria-label="Account menu for ${escapeAttr(user.email || shortLabel)}">
        ${userIcon}
        <span class="tb-dd-lbl hide-md">${escapeHtml(shortLabel)}</span>
        <span class="tb-dd-caret" aria-hidden="true">&#9662;</span>
      </button>
      <div id="cloud-acct-menu" class="tb-dd-menu" role="menu" style="right:0; left:auto; min-width:220px;">
        <div class="tb-dd-group" style="text-transform:none; letter-spacing:0; font-weight:500;">${escapeHtml(user.email || labelRaw)}</div>
        <button type="button" class="tb-dd-item" role="menuitem" data-acct-act="properties">Saved properties (${_propertyDocsMap.size})</button>
        <button type="button" class="tb-dd-item" role="menuitem" data-acct-act="backup">Create backup snapshot</button>
        <button type="button" class="tb-dd-item" role="menuitem" data-acct-act="export">Download backup file (.json)</button>
        <button type="button" class="tb-dd-item" role="menuitem" data-acct-act="signout">Sign out</button>
      </div>
    `;
    const btn = document.getElementById("btn-cloud-account");
    const menu = document.getElementById("cloud-acct-menu");
    if (btn && menu) {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const isOpen = menu.style.display === "flex";
        if (typeof window.closeAllTopDropdowns === "function") window.closeAllTopDropdowns();
        menu.style.display = isOpen ? "none" : "flex";
        btn.setAttribute("aria-expanded", isOpen ? "false" : "true");
      };
      menu.querySelectorAll("[data-acct-act]").forEach((item) => {
        item.addEventListener("click", async () => {
          const act = item.getAttribute("data-acct-act");
          closeAccountMenu();
          if (act === "properties" && typeof window.openPropertyHubModal === "function") {
            window.openPropertyHubModal("switch");
          } else if (act === "backup" && typeof window.runWorkspaceBackupUI === "function") {
            await window.runWorkspaceBackupUI();
          } else if (act === "export" && typeof window.__pcPropertyApi?.exportFullPropertyBundleUI === "function") {
            window.__pcPropertyApi.exportFullPropertyBundleUI();
          } else if (act === "signout") {
            await signOut(auth);
            if (typeof window.showDesktopToast === "function") {
              window.showDesktopToast("Signed out", "Sign in anytime to access your saved properties.", { hideFileActions: true });
            }
          }
        });
      });
    }
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, "&#39;");
  }

  function collectFullWorkspaceSnapshot() {
    const prof = typeof window.getActivePropertyProfile === "function"
      ? window.getActivePropertyProfile()
      : (window.__activePropertyProfile || {});
    const structures = typeof window.getPropertyStructuresList === "function"
      ? window.getPropertyStructuresList()
      : (window.__activePropertyStructures || []);
    const rooms = typeof window.getPropertyRoomsList === "function"
      ? window.getPropertyRoomsList()
      : (window.__activePropertyRooms || []);
    const siteFeatures = typeof window.getPropertySiteFeaturesList === "function"
      ? window.getPropertySiteFeaturesList()
      : (window.__activePropertySiteFeatures || []);
    const wbsPlan = typeof window.getWbsPlanData === "function"
      ? window.getWbsPlanData().plan
      : (window.__wbsPlanData || { work_packages: [] });
    const wbsState = typeof window.getWbsState === "function"
      ? window.getWbsState()
      : (window.__wbsState || { monthlyBudgetUsd: 2500, workPackages: {} });
    const costBook = typeof window.getCostBookData === "function"
      ? window.getCostBookData()
      : (window.__costBook || { diyHourlyRate: 0, overrides: {} });
    const panelsRows = typeof window.getEditablePanelsRows === "function"
      ? window.getEditablePanelsRows()
      : (window.__drivePanelsRows || []);
    const panelEdits = typeof window.getPanelEditsList === "function"
      ? window.getPanelEditsList()
      : (window.__panelCircuitEdits || []);
    const waterRows = typeof window.getEditableWaterRows === "function"
      ? window.getEditableWaterRows()
      : (window.__driveWaterRows || []);
    const waterState = typeof window.getWaterWinterStateList === "function"
      ? window.getWaterWinterStateList()
      : (window.__waterWinterState || []);
    const accounts = typeof window.getPropertyAccountsList === "function"
      ? window.getPropertyAccountsList()
      : (window.__propertyAccounts || []);
    const labTests = typeof window.getPropertyLabTestsList === "function"
      ? window.getPropertyLabTestsList()
      : (window.__propertyLabTests || []);
    const expenses = typeof window.getPropertyExpensesList === "function"
      ? window.getPropertyExpensesList()
      : (window.__propertyExpenses || []);
    const history = typeof window.getPropertyHistoryList === "function"
      ? window.getPropertyHistoryList()
      : (window.__propertyHistory || []);
    const maintenanceTasks = typeof window.getMaintenanceTasksList === "function"
      ? window.getMaintenanceTasksList()
      : (window.__maintenanceTasks || []);
    const customGaps = typeof window.getCustomGapsList === "function"
      ? window.getCustomGapsList()
      : (window.__customDataGaps || []);
    const gapState = typeof window.getGapStateList === "function"
      ? window.getGapStateList()
      : (window.__dataGapsState || []);
    const fieldNotes = typeof window.getFieldNotesList === "function"
      ? window.getFieldNotesList()
      : (window.__fieldCaptureNotes || []);
    const contractorQuotes = typeof window.getContractorQuotesList === "function"
      ? window.getContractorQuotesList()
      : (window.__contractorQuotes || []);
    const scenarios = typeof window.getState === "function" && window.getState()
      ? (window.getState().scenarios || []).filter((s) => s && !s.locked)
      : [];

    // Strip huge inline base64 aerial image if it would exceed Firestore's 900KB payloadJson cap
    const safeProf = { ...prof };
    if (typeof safeProf.aerialB64 === "string" && safeProf.aerialB64.length > 350000) {
      safeProf.aerialB64 = "";
    }

    return {
      schema_version: "2026-12-25-cloud-v1",
      profile: safeProf,
      structures,
      rooms,
      siteFeatures,
      equipment: Array.isArray(window.__activePropertyEquipment) ? window.__activePropertyEquipment : [],
      wbsPlan,
      wbsState,
      costBook,
      panelsRows,
      panelEdits,
      waterRows,
      waterState,
      accounts,
      labTests,
      expenses,
      history,
      maintenanceTasks,
      maintenanceLog: Array.isArray(window.__maintenanceLog) ? window.__maintenanceLog : [],
      shoppingChecklist: Array.isArray(window.__shoppingChecklist) ? window.__shoppingChecklist : [],
      inspectionChecklists: Array.isArray(window.__inspectionChecklists) ? window.__inspectionChecklists : [],
      customGaps,
      gapState,
      fieldNotes,
      contractorQuotes,
      scenarios,
      bookmarks: Array.isArray(window.__customBookmarks) ? window.__customBookmarks : [],
      photoPins: Array.isArray(window.__customPhotoPins) ? window.__customPhotoPins : [],
      photoTagOverrides: window.__photoTagOverrides && typeof window.__photoTagOverrides === "object" ? window.__photoTagOverrides : {}
    };
  }

  function applyWorkspaceSnapshotToRuntime(docData) {
    if (!docData || !docData.payloadJson) return;
    let snap = null;
    try {
      snap = JSON.parse(docData.payloadJson);
    } catch (e) {
      return;
    }
    if (!snap || typeof snap !== "object") return;

    _isHydratingSnapshot = true;
    try {
      _activePropertyId = docData.propertyId;
      window.__activeCloudPropertyId = _activePropertyId;
      _lastSavedSig = docData.payloadJson;

      window.__activePropertyEquipment = Array.isArray(snap.equipment) ? snap.equipment : [];
      window.__wbsPlanData = snap.wbsPlan && Array.isArray(snap.wbsPlan.work_packages)
        ? snap.wbsPlan
        : (typeof window.createEmptyWbsPlan === "function" ? window.createEmptyWbsPlan() : { work_packages: [] });
      if (snap.wbsState && typeof window.setWbsState === "function") {
        window.setWbsState(snap.wbsState, false, false);
      } else if (snap.wbsState) {
        window.__wbsState = snap.wbsState;
      }
      if (snap.costBook && typeof window.setCostBookData === "function") {
        window.setCostBookData(snap.costBook, false);
      } else if (snap.costBook) {
        window.__costBook = snap.costBook;
      }

      window.__drivePanelsRows = Array.isArray(snap.panelsRows) ? snap.panelsRows : [];
      window.__panelCircuitEdits = Array.isArray(snap.panelEdits) ? snap.panelEdits : [];
      window.__driveWaterRows = Array.isArray(snap.waterRows) ? snap.waterRows : [];
      window.__waterWinterState = Array.isArray(snap.waterState) ? snap.waterState : [];
      window.__propertyAccounts = Array.isArray(snap.accounts) ? snap.accounts : [];
      window.__propertyLabTests = Array.isArray(snap.labTests) ? snap.labTests : [];
      window.__propertyExpenses = Array.isArray(snap.expenses) ? snap.expenses : [];
      window.__propertyHistory = Array.isArray(snap.history) ? snap.history : [];
      if (typeof window.saveMaintenanceTasksList === "function") {
        window.saveMaintenanceTasksList(Array.isArray(snap.maintenanceTasks) ? snap.maintenanceTasks : [], false);
      } else {
        window.__maintenanceTasks = Array.isArray(snap.maintenanceTasks) ? snap.maintenanceTasks : [];
      }
      window.__maintenanceLog = Array.isArray(snap.maintenanceLog) ? snap.maintenanceLog : [];
      window.__shoppingChecklist = Array.isArray(snap.shoppingChecklist) ? snap.shoppingChecklist : [];
      window.__inspectionChecklists = Array.isArray(snap.inspectionChecklists) ? snap.inspectionChecklists : [];
      window.__customDataGaps = Array.isArray(snap.customGaps) ? snap.customGaps : [];
      window.__dataGapsState = Array.isArray(snap.gapState) ? snap.gapState : [];
      window.__fieldCaptureNotes = Array.isArray(snap.fieldNotes) ? snap.fieldNotes : [];
      window.__contractorQuotes = Array.isArray(snap.contractorQuotes) ? snap.contractorQuotes : [];
      window.__customBookmarks = Array.isArray(snap.bookmarks) ? snap.bookmarks : [];
      window.__customPhotoPins = Array.isArray(snap.photoPins) ? snap.photoPins : [];
      window.__photoTagOverrides = snap.photoTagOverrides && typeof snap.photoTagOverrides === "object" ? snap.photoTagOverrides : {};

      if (typeof window.savePropertyRoomsList === "function") {
        window.savePropertyRoomsList(Array.isArray(snap.rooms) ? snap.rooms : [], false);
      } else {
        window.__activePropertyRooms = Array.isArray(snap.rooms) ? snap.rooms : [];
      }
      if (typeof window.savePropertySiteFeaturesList === "function") {
        window.savePropertySiteFeaturesList(Array.isArray(snap.siteFeatures) ? snap.siteFeatures : [], false);
      } else {
        window.__activePropertySiteFeatures = Array.isArray(snap.siteFeatures) ? snap.siteFeatures : [];
      }
      if (typeof window.setPropertyStructuresList === "function") {
        window.setPropertyStructuresList(Array.isArray(snap.structures) ? snap.structures : [], false);
      } else {
        window.__activePropertyStructures = Array.isArray(snap.structures) ? snap.structures : [];
      }
      if (snap.profile && typeof window.setActivePropertyProfile === "function") {
        window.setActivePropertyProfile(snap.profile, false);
      } else if (snap.profile) {
        window.__activePropertyProfile = snap.profile;
      }

      if (typeof window.getState === "function" && window.getState()) {
        const scenState = window.getState();
        const baseline = typeof window.createBaselineOnlyScenarios === "function"
          ? window.createBaselineOnlyScenarios()[0]
          : (scenState.scenarios || []).find((s) => s && s.locked);
        const unlocked = Array.isArray(snap.scenarios)
          ? snap.scenarios.map((s) => ({ ...s, locked: false }))
          : [];
        if (baseline) {
          scenState.scenarios = [baseline, ...unlocked];
          if (!scenState.scenarios.some((s) => s && s.id === scenState.activeId)) {
            scenState.activeId = baseline.id;
          }
        }
      }

      refreshActiveUiSurfaces();
      setCloudSavePill("saved", `Saved (${docData.name || "Property"})`);
    } finally {
      _isHydratingSnapshot = false;
    }
  }

  function refreshActiveUiSurfaces() {
    if (typeof window.syncPropertyHeaderBranding === "function") window.syncPropertyHeaderBranding();
    if (typeof window.populatePresetSelect === "function") window.populatePresetSelect();
    if (typeof window.populateScenarioSelect === "function") window.populateScenarioSelect();
    if (typeof window.renderPlannerPane === "function") window.renderPlannerPane();
    if (typeof window.renderSetupChecklistUI === "function") window.renderSetupChecklistUI();

    const ws = typeof window.getActiveWorkspace === "function" ? window.getActiveWorkspace() : "3d";
    if (ws === "home" && typeof window.renderDashboardModal === "function") window.renderDashboardModal();
    if (ws === "properties" && typeof window.renderPropertyHubModal === "function") window.renderPropertyHubModal();
    if (ws === "projects" && typeof window.renderWbsPortfolioModal === "function") window.renderWbsPortfolioModal();
    if (ws === "utilities" && typeof window.renderUtilitiesModal === "function") window.renderUtilitiesModal();
    if (ws === "library" && typeof window.renderFieldDocsModal === "function") window.renderFieldDocsModal();
    if (typeof window.requestRender === "function") window.requestRender();
  }

  function syncRegisteredPropertiesListFromMap() {
    const entries = Array.from(_propertyDocsMap.values())
      .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
      .map((d) => ({
        id: d.propertyId,
        code: d.code || "PROP",
        name: d.name || "My Property",
        address: d.address || "",
        workspacePath: ""
      }));
    window.__registeredProperties = entries;
    renderCloudAccountControl();
    if (typeof window.getActiveWorkspace === "function" && window.getActiveWorkspace() === "properties") {
      if (typeof window.renderPropertyHubModal === "function") window.renderPropertyHubModal();
    }
  }

  async function writePropertyWorkspaceToFirestore(targetPropId, forceActive = true) {
    const user = auth.currentUser;
    if (!user) return null;
    const propId = sanitizeDocId(targetPropId || _activePropertyId || newEntityId("prop"), "prop");
    _activePropertyId = propId;
    window.__activeCloudPropertyId = propId;

    const snap = collectFullWorkspaceSnapshot();
    let payloadJson = JSON.stringify(snap);
    if (payloadJson.length > 900000) {
      throw new Error("Property workspace exceeds maximum document size (900 KB). Export large attachments separately.");
    }

    const existing = _propertyDocsMap.get(propId);
    const nowIso = new Date().toISOString();
    const prof = snap.profile || {};
    const rawName = String(prof.name || "My Property").trim();
    const cleanName = (rawName === "New Property" && _propertyDocsMap.size === 0 ? "My Property" : rawName).slice(0, 120) || "My Property";
    const cleanCode = String(prof.code || "PROP-01").trim().slice(0, 32);
    const cleanAddr = String(prof.address || "").trim().slice(0, 240);

    const record = {
      ownerId: user.uid,
      propertyId: propId,
      name: cleanName,
      code: cleanCode,
      address: cleanAddr,
      isActive: Boolean(forceActive),
      payloadJson,
      createdAt: existing && typeof existing.createdAt === "string" ? existing.createdAt : nowIso,
      updatedAt: nowIso
    };

    _lastSavedSig = payloadJson;
    setCloudSavePill("saving", "Saving changes…");
    const path = `properties/${propId}`;
    try {
      await setDoc(doc(db, "properties", propId), record);
      _propertyDocsMap.set(propId, record);
      syncRegisteredPropertiesListFromMap();
      setCloudSavePill("saved", `All changes saved (${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })})`);
      return record;
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  }

  function scheduleCloudPropertySave(immediate = false) {
    if (_isHydratingSnapshot) return Promise.resolve(null);
    if (_saveDebounceTimer) {
      clearTimeout(_saveDebounceTimer);
      _saveDebounceTimer = null;
    }

    const runSave = async () => {
      if (!auth.currentUser) {
        const snapshotReady = true;
        _pendingActionAfterAuth = snapshotReady;
        const signedInUser = await promptGoogleSignIn();
        if (!signedInUser) {
          _pendingActionAfterAuth = null;
          return null;
        }
      }
      _pendingActionAfterAuth = null;
      return writePropertyWorkspaceToFirestore(_activePropertyId || newEntityId("prop"), true);
    };

    if (immediate || !auth.currentUser) {
      return runSave();
    }

    setCloudSavePill("saving", "Saving changes…");
    return new Promise((resolve) => {
      _saveDebounceTimer = setTimeout(() => {
        _saveDebounceTimer = null;
        runSave().then(resolve).catch(() => resolve(null));
      }, 240);
    });
  }

  // Register all ParcelCraft persistence hooks for Cloud Web Mode
  const persistHook = () => scheduleCloudPropertySave(false);
  window.__persistPropertyProfile = () => scheduleCloudPropertySave(false);
  window.__persistPropertyStructures = () => scheduleCloudPropertySave(false);
  window.__savePropertyStructureRemote = () => scheduleCloudPropertySave(false);
  window.__deletePropertyStructureRemote = () => scheduleCloudPropertySave(false);
  window.__persistPropertyRooms = persistHook;
  window.__persistPropertySiteFeatures = persistHook;
  window.__persistPropertyEquipment = persistHook;
  window.__persistWbsPlan = persistHook;
  window.__persistWbsState = persistHook;
  window.__persistCostBook = persistHook;
  window.__persistPanelsRows = persistHook;
  window.__persistPanelEdits = persistHook;
  window.__persistWaterRows = persistHook;
  window.__persistWaterState = persistHook;
  window.__persistPropertyAccounts = persistHook;
  window.__persistPropertyLabTests = persistHook;
  window.__persistPropertyExpenses = persistHook;
  window.__persistPropertyHistory = persistHook;
  window.__persistMaintenanceTasks = persistHook;
  window.__persistMaintenanceLog = persistHook;
  window.__persistShoppingChecklist = persistHook;
  window.__persistInspectionChecklists = persistHook;
  window.__persistGapState = persistHook;
  window.__persistCustomGaps = persistHook;
  window.__persistFieldNotes = persistHook;
  window.__persistContractorQuotes = persistHook;
  window.__persistCustomBookmarks = () =>
    scheduleCloudPropertySave(false).then(() => {
      const cnt = Array.isArray(window.__customBookmarks) ? window.__customBookmarks.length : 0;
      if (auth.currentUser && typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Camera View Saved", `${cnt} saved view(s)`, { hideFileActions: true });
      }
      return cnt;
    });
  window.__persistPhotoPins = persistHook;
  window.__persistPhotoTagOverrides = persistHook;
  window.__persistScenarios = persistHook;

  window.__createPropertyWorkspace = async (_wsPath, profile, starterStructures) => {
    const user = await promptGoogleSignIn();
    if (!user) return null;
    const prevId = _activePropertyId;
    const nextId = newEntityId("prop");
    if (prevId && _propertyDocsMap.has(prevId)) {
      const oldDoc = _propertyDocsMap.get(prevId);
      await setDoc(doc(db, "properties", prevId), { ...oldDoc, isActive: false, updatedAt: new Date().toISOString() }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `properties/${prevId}`)
      );
    }

    _isHydratingSnapshot = true;
    try {
      if (typeof window.resetAllInMemoryPropertyState === "function") {
        window.resetAllInMemoryPropertyState({ clearRegistry: false });
      }
      if (typeof window.setPropertyStructuresList === "function") {
        window.setPropertyStructuresList(Array.isArray(starterStructures) ? starterStructures : [], false);
      }
      if (typeof window.setActivePropertyProfile === "function") {
        window.setActivePropertyProfile(profile, false);
      }
    } finally {
      _isHydratingSnapshot = false;
    }

    _activePropertyId = nextId;
    window.__activeCloudPropertyId = nextId;
    const saved = await writePropertyWorkspaceToFirestore(nextId, true);
    refreshActiveUiSurfaces();
    if (typeof window.showDesktopToast === "function") {
      window.showDesktopToast("Property Created", `${profile.name} (${profile.code || "PROP"})`, { hideFileActions: true });
    }
    return saved;
  };

  window.__switchActiveProperty = async (propertyId) => {
    const user = await promptGoogleSignIn();
    if (!user) return null;
    const target = _propertyDocsMap.get(propertyId);
    if (!target) return null;

    const prevId = _activePropertyId;
    if (prevId && prevId !== propertyId && _propertyDocsMap.has(prevId)) {
      const prevDoc = _propertyDocsMap.get(prevId);
      await setDoc(doc(db, "properties", prevId), { ...prevDoc, isActive: false, updatedAt: new Date().toISOString() }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `properties/${prevId}`)
      );
    }
    const updatedTarget = { ...target, isActive: true, updatedAt: new Date().toISOString() };
    await setDoc(doc(db, "properties", propertyId), updatedTarget).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, `properties/${propertyId}`)
    );
    _propertyDocsMap.set(propertyId, updatedTarget);
    applyWorkspaceSnapshotToRuntime(updatedTarget);
    syncRegisteredPropertiesListFromMap();
    if (typeof window.showDesktopToast === "function") {
      window.showDesktopToast("Switched Active Property", `${updatedTarget.name}`, { hideFileActions: true });
    }
    return updatedTarget;
  };

  window.__removePropertyRegistration = async (propertyId) => {
    const user = await promptGoogleSignIn();
    if (!user || !propertyId) return;
    try {
      await deleteDoc(doc(db, "properties", propertyId));
      _propertyDocsMap.delete(propertyId);
      for (const [mId, mDoc] of _mediaDocsMap.entries()) {
        if (mDoc.propertyId === propertyId) {
          await deleteDoc(doc(db, "property_media", mId)).catch(() => {});
          _mediaDocsMap.delete(mId);
        }
      }
      if (_activePropertyId === propertyId) {
        const remaining = Array.from(_propertyDocsMap.values()).sort((a, b) =>
          String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
        );
        if (remaining.length > 0) {
          await window.__switchActiveProperty(remaining[0].propertyId);
        } else {
          _activePropertyId = "";
          window.__activeCloudPropertyId = "";
        }
      }
      syncRegisteredPropertiesListFromMap();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `properties/${propertyId}`);
    }
  };

  window.__registerImportedSeedProperty = async () => {
    const user = await promptGoogleSignIn();
    if (!user) return null;
    const nextId = newEntityId("prop");
    const prevId = _activePropertyId;
    if (prevId && _propertyDocsMap.has(prevId)) {
      const prevDoc = _propertyDocsMap.get(prevId);
      await setDoc(doc(db, "properties", prevId), { ...prevDoc, isActive: false, updatedAt: new Date().toISOString() }).catch(() => {});
    }
    _activePropertyId = nextId;
    window.__activeCloudPropertyId = nextId;
    return writePropertyWorkspaceToFirestore(nextId, true);
  };

  // --------------------------------------------------------------------------
  // Cloud Photo & Document Upload / Gallery / Vault Integration (property_media)
  // --------------------------------------------------------------------------
  function inferPhotoCategory(fileName) {
    const low = String(fileName || "").toLowerCase();
    if (/panel|breaker|subpanel|outlet|wire|meter|elec/.test(low)) return "Electrical";
    if (/pipe|pex|well|pump|valve|water|septic|drain|plumb/.test(low)) return "Plumbing";
    if (/furnace|boiler|hvac|duct|mini|heat/.test(low)) return "HVAC";
    if (/room|kitchen|bath|basement|attic|bedroom|interior/.test(low)) return "Interior";
    if (/yard|fence|drive|lot|tree|site|grading/.test(low)) return "Site";
    return "Exterior";
  }

  function inferDocCategory(fileName) {
    const low = String(fileName || "").toLowerCase();
    if (/manual|spec|guide|install/.test(low)) return "Manuals";
    if (/warrant/.test(low)) return "Warranties";
    if (/receipt|invoice|order|quote/.test(low)) return "Receipts";
    if (/deed|survey|parcel|title|permit|legal|tax/.test(low)) return "Legal & Title";
    if (/report|dossier|sheet|export/.test(low)) return "Exports";
    return "Projects";
  }

  function compressImageFileToJpeg(file, maxEdge = 1360, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image format"));
        img.onload = () => {
          const w0 = img.naturalWidth || img.width || 800;
          const h0 = img.naturalHeight || img.height || 600;
          const scale = Math.min(1, maxEdge / Math.max(w0, h0));
          const w = Math.max(1, Math.round(w0 * scale));
          const h = Math.max(1, Math.round(h0 * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          let dataUrl = canvas.toDataURL("image/jpeg", quality);
          if (dataUrl.length > 720000) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.58);
          }
          const approxBytes = Math.round((dataUrl.length * 3) / 4);
          resolve({ dataUrl, width: w, height: h, sizeBytes: Math.min(749000, approxBytes) });
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  }

  function readFileAsDataUrlLimited(file, maxBytes = 680000) {
    return new Promise((resolve, reject) => {
      if (file.size > maxBytes) {
        reject(new Error(`${file.name} exceeds the 660 KB web attachment limit.`));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
      reader.onload = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(file);
    });
  }

  async function ensureActiveCloudPropertyExists() {
    const user = await promptGoogleSignIn();
    if (!user) return null;
    if (!_activePropertyId || !_propertyDocsMap.has(_activePropertyId)) {
      await writePropertyWorkspaceToFirestore(_activePropertyId || newEntityId("prop"), true);
    }
    return user;
  }

  window.__pcCloudUploadPhotos = async function (files) {
    const list = Array.isArray(files) ? files : [];
    if (!list.length) return 0;
    const user = await ensureActiveCloudPropertyExists();
    if (!user) return 0;

    let uploaded = 0;
    for (const file of list) {
      try {
        const compressed = await compressImageFileToJpeg(file);
        if (compressed.dataUrl.length > 900000) {
          if (typeof window.showDesktopToast === "function") {
            window.showDesktopToast("Photo too large", `${file.name} could not be compressed below limit.`, { hideFileActions: true, urgent: true });
          }
          continue;
        }
        const mediaId = newEntityId("med");
        const cleanFileName = String(file.name || "Photo.jpg").slice(0, 180);
        const ext = (cleanFileName.split(".").pop() || "JPG").toUpperCase().slice(0, 16);
        const rec = {
          ownerId: user.uid,
          mediaId,
          propertyId: _activePropertyId,
          kind: "photo",
          fileName: cleanFileName,
          category: inferPhotoCategory(cleanFileName).slice(0, 60),
          mimeType: "image/jpeg",
          ext,
          sizeBytes: compressed.sizeBytes,
          width: compressed.width,
          height: compressed.height,
          dataUrl: compressed.dataUrl,
          createdAt: new Date().toISOString()
        };
        await setDoc(doc(db, "property_media", mediaId), rec);
        _mediaDocsMap.set(mediaId, rec);
        uploaded++;
      } catch (err) {
        if (String(err).includes("Missing or insufficient permissions")) {
          handleFirestoreError(err, OperationType.CREATE, "property_media");
        } else if (typeof window.showDesktopToast === "function") {
          window.showDesktopToast("Photo upload error", String((err && err.message) || err), { hideFileActions: true, urgent: true });
        }
      }
    }
    if (uploaded > 0) {
      if (typeof window.renderFieldDocsModal === "function") window.renderFieldDocsModal();
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Photos Saved", `Added ${uploaded} photo(s) to this property`, { hideFileActions: true });
      }
    }
    return uploaded;
  };

  window.__pcCloudUploadDocuments = async function (files) {
    const list = Array.isArray(files) ? files : [];
    if (!list.length) return 0;
    const user = await ensureActiveCloudPropertyExists();
    if (!user) return 0;

    let uploaded = 0;
    for (const file of list) {
      try {
        let dataUrl = "";
        let sizeBytes = Math.min(749000, Number(file.size || 0));
        let width = 0;
        let height = 0;
        let mimeType = String(file.type || "application/octet-stream").slice(0, 100);
        if (mimeType.startsWith("image/")) {
          const comp = await compressImageFileToJpeg(file);
          dataUrl = comp.dataUrl;
          sizeBytes = comp.sizeBytes;
          width = comp.width;
          height = comp.height;
          mimeType = "image/jpeg";
        } else {
          dataUrl = await readFileAsDataUrlLimited(file, 680000);
          if (dataUrl.length > 915000) {
            throw new Error(`${file.name} exceeds 660 KB attachment limit.`);
          }
        }
        const mediaId = newEntityId("doc");
        const cleanFileName = String(file.name || "Document.pdf").slice(0, 180);
        const ext = (cleanFileName.split(".").pop() || "DOC").toUpperCase().slice(0, 16);
        const rec = {
          ownerId: user.uid,
          mediaId,
          propertyId: _activePropertyId,
          kind: "document",
          fileName: cleanFileName,
          category: inferDocCategory(cleanFileName).slice(0, 60),
          mimeType,
          ext,
          sizeBytes,
          width,
          height,
          dataUrl,
          createdAt: new Date().toISOString()
        };
        await setDoc(doc(db, "property_media", mediaId), rec);
        _mediaDocsMap.set(mediaId, rec);
        uploaded++;
      } catch (err) {
        if (String(err).includes("Missing or insufficient permissions")) {
          handleFirestoreError(err, OperationType.CREATE, "property_media");
        } else if (typeof window.showDesktopToast === "function") {
          window.showDesktopToast("Document upload notice", String((err && err.message) || err), { hideFileActions: true, urgent: true });
        }
      }
    }
    if (uploaded > 0) {
      if (typeof window.renderFieldDocsModal === "function") window.renderFieldDocsModal();
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Document Saved", `Attached ${uploaded} document(s) to this property`, { hideFileActions: true });
      }
    }
    return uploaded;
  };

  window.__getIndexedWorkspacePhotos = function () {
    if (!_activePropertyId) return [];
    const list = [];
    for (const m of _mediaDocsMap.values()) {
      if (m.kind === "photo" && m.propertyId === _activePropertyId) {
        list.push({
          relPath: `cloud://${m.mediaId}`,
          fileName: m.fileName,
          folder: `Photos/${m.category || "General"}`,
          category: m.category || "Exterior",
          structTag: "",
          dateTaken: String(m.createdAt || "").slice(0, 10),
          sizeBytes: m.sizeBytes || 0,
          width: m.width || 0,
          height: m.height || 0
        });
      }
    }
    return list;
  };

  window.__readWorkspacePhotoDataUrl = async function (relOrName) {
    const key = String(relOrName || "");
    if (key.startsWith("cloud://")) {
      const mId = key.slice("cloud://".length);
      const found = _mediaDocsMap.get(mId);
      return found ? found.dataUrl : "";
    }
    for (const m of _mediaDocsMap.values()) {
      if (m.kind === "photo" && m.propertyId === _activePropertyId && (m.fileName === key || `cloud://${m.mediaId}` === key)) {
        return m.dataUrl;
      }
    }
    return "";
  };

  window.__pcCloudListDocs = function () {
    if (!_activePropertyId) return [];
    const docs = [];
    for (const m of _mediaDocsMap.values()) {
      if (m.kind === "document" && m.propertyId === _activePropertyId) {
        const secs = m.createdAt ? Math.floor(new Date(m.createdAt).getTime() / 1000) : 0;
        docs.push({
          mediaId: m.mediaId,
          relPath: `cloud://${m.mediaId}`,
          fileName: m.fileName,
          category: m.category || "Projects",
          folder: `Documents/${m.category || "Projects"}`,
          ext: m.ext || "DOC",
          sizeBytes: m.sizeBytes || 0,
          modifiedSecs: Number.isFinite(secs) ? secs : 0
        });
      }
    }
    return docs.sort((a, b) => (b.modifiedSecs || 0) - (a.modifiedSecs || 0));
  };

  window.__pcCloudOpenDoc = function (mediaId) {
    const found = _mediaDocsMap.get(mediaId);
    if (!found || !found.dataUrl) return;
    const a = document.createElement("a");
    a.href = found.dataUrl;
    a.download = found.fileName || "Document";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  window.__pcCloudDeleteDoc = async function (mediaId) {
    const user = await promptGoogleSignIn();
    if (!user || !mediaId) return;
    try {
      await deleteDoc(doc(db, "property_media", mediaId));
      _mediaDocsMap.delete(mediaId);
      if (typeof window.renderFieldDocsModal === "function") window.renderFieldDocsModal();
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Document Removed", "Removed attachment from this property", { hideFileActions: true });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `property_media/${mediaId}`);
    }
  };

  // --------------------------------------------------------------------------
  // Authenticated Backend Backup API (server.js + Firebase Admin verifyIdToken)
  // --------------------------------------------------------------------------
  async function callAuthenticatedBackupApi(method, urlPath, bodyObj) {
    const user = await ensureActiveCloudPropertyExists();
    if (!user) throw new Error("Sign in with Google to manage property snapshot backups.");
    const token = await user.getIdToken();
    const res = await fetch(urlPath, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: bodyObj ? JSON.stringify(bodyObj) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function formatBytesShort(bytes) {
    const b = Number(bytes || 0);
    if (b >= 1048576) return `${(b / 1048576).toFixed(1)} MB`;
    if (b >= 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
    return `${b} B`;
  }

  function renderCloudBackupsList(items) {
    const listEl = document.getElementById("set-backup-list");
    if (!listEl) return;
    if (!auth.currentUser) {
      listEl.innerHTML = `<div style="font-size:var(--pc-fs-sm); color:var(--muted-foreground);">Sign in with Google to view and restore point-in-time property snapshots.</div>`;
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      listEl.innerHTML = `<div style="font-size:var(--pc-fs-sm); color:var(--muted-foreground);">No snapshot backups saved yet. Click <strong>Back up now</strong> to capture a restore point.</div>`;
      return;
    }
    listEl.innerHTML = `<div class="pc-set-card">${items
      .map((item) => {
        const dt = item.createdAt ? new Date(item.createdAt).toLocaleString() : "";
        return `
        <div class="pc-item-row">
          <div class="pc-item-row-main">
            <div class="pc-item-row-name">
              <strong>${escapeHtml(item.propertyName || "Property Snapshot")}</strong>
              <span class="pc-status-tag">${escapeHtml(item.reason || "manual")}</span>
            </div>
            <div class="equip-meta pc-num">${escapeHtml(dt)} · ${formatBytesShort(item.sizeBytes)}</div>
          </div>
          <div class="pc-item-row-actions">
            <button type="button" class="btn-secondary" data-restore-bkp="${escapeAttr(item.backupId)}">Restore</button>
          </div>
        </div>`;
      })
      .join("")}</div>`;
    listEl.querySelectorAll("[data-restore-bkp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bkpId = btn.getAttribute("data-restore-bkp");
        if (bkpId) window.restoreWorkspaceBackupUI(bkpId);
      });
    });
  }

  window.refreshWorkspaceBackupsUI = async function () {
    const listEl = document.getElementById("set-backup-list");
    if (!listEl) return [];
    if (!auth.currentUser) {
      renderCloudBackupsList([]);
      return [];
    }
    try {
      const qs = _activePropertyId ? `?propertyId=${encodeURIComponent(_activePropertyId)}` : "";
      const data = await callAuthenticatedBackupApi("GET", `/api/backups${qs}`);
      const items = Array.isArray(data.backups) ? data.backups : [];
      renderCloudBackupsList(items);
      return items;
    } catch (err) {
      listEl.innerHTML = `<div style="font-size:var(--pc-fs-sm); color:var(--accent-red);">Could not load backups: ${escapeHtml(err.message || err)}</div>`;
      return [];
    }
  };

  window.runWorkspaceBackupUI = async function () {
    const statEl = document.getElementById("set-backup-status");
    const btnEl = document.getElementById("btn-backup-now");
    if (btnEl) btnEl.disabled = true;
    if (statEl) statEl.textContent = "Backing up…";
    try {
      await ensureActiveCloudPropertyExists();
      await writePropertyWorkspaceToFirestore(_activePropertyId, true);
      const res = await callAuthenticatedBackupApi("POST", "/api/backups", {
        propertyId: _activePropertyId,
        reason: "manual"
      });
      if (statEl) statEl.textContent = `Saved (${formatBytesShort(res.sizeBytes)})`;
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Snapshot Saved", `${res.propertyName || "Property"} (${formatBytesShort(res.sizeBytes)})`, { hideFileActions: true });
      }
      await window.refreshWorkspaceBackupsUI();
    } catch (err) {
      if (statEl) statEl.textContent = "Backup error";
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Backup Error", String((err && err.message) || err), { hideFileActions: true, urgent: true });
      }
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  };

  window.createAutoSafetyBackup = async function (reason) {
    if (!auth.currentUser || !_activePropertyId || !_propertyDocsMap.has(_activePropertyId)) return null;
    try {
      return await callAuthenticatedBackupApi("POST", "/api/backups", {
        propertyId: _activePropertyId,
        reason: String(reason || "auto").slice(0, 40)
      });
    } catch (_) {
      return null;
    }
  };

  window.restoreWorkspaceBackupUI = async function (backupId) {
    if (!backupId) return;
    const statEl = document.getElementById("set-backup-status");
    if (statEl) statEl.textContent = "Restoring…";
    try {
      const res = await callAuthenticatedBackupApi("POST", "/api/backups/restore", { backupId });
      if (statEl) statEl.textContent = "Restored";
      await window.refreshWorkspaceBackupsUI();
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Snapshot Restored", `Restored ${res.propertyName || "property"} snapshot.`, { hideFileActions: true });
      }
    } catch (err) {
      if (statEl) statEl.textContent = "Restore error";
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Restore Error", String((err && err.message) || err), { hideFileActions: true, urgent: true });
      }
    }
  };

  window.pruneWorkspaceBackupsUI = async function () {
    const statEl = document.getElementById("set-backup-status");
    const retEl = document.getElementById("set-backup-retention");
    const keepLatest = Math.max(3, Math.min(200, parseInt(retEl ? retEl.value : "20", 10) || 20));
    try {
      const res = await callAuthenticatedBackupApi("POST", "/api/backups/prune", {
        propertyId: _activePropertyId || "",
        keepLatest
      });
      const removed = Number(res.removed || 0);
      if (statEl) statEl.textContent = removed > 0 ? `Cleaned ${removed} old` : "All within limit";
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast(
          "Backups Cleaned",
          removed > 0 ? `Removed ${removed} older snapshot(s), kept latest ${keepLatest}.` : `No snapshots exceeded limit of ${keepLatest}.`,
          { hideFileActions: true }
        );
      }
      await window.refreshWorkspaceBackupsUI();
      return removed;
    } catch (err) {
      if (typeof window.showDesktopToast === "function") {
        window.showDesktopToast("Cleanup Error", String((err && err.message) || err), { hideFileActions: true, urgent: true });
      }
      return 0;
    }
  };

  // --------------------------------------------------------------------------
  // Auth Lifecycle & Scoped Firestore Listeners (never query when signed out)
  // --------------------------------------------------------------------------
  function cleanupListeners() {
    if (_unsubProperties) {
      _unsubProperties();
      _unsubProperties = null;
    }
    if (_unsubMedia) {
      _unsubMedia();
      _unsubMedia = null;
    }
  }

  onAuthStateChanged(auth, (user) => {
    cleanupListeners();
    _propertyDocsMap.clear();
    _mediaDocsMap.clear();

    if (!user) {
      _activePropertyId = "";
      window.__activeCloudPropertyId = "";
      window.__registeredProperties = [];
      renderCloudAccountControl();
      setCloudSavePill("signin", "Sign in with Google to save your property workspace.");
      if (window.self !== window.top) {
        showStandaloneSignInBanner("Preview mode — open ParcelCraft in a browser tab when you are ready to sign in and save.");
      }
      return;
    }

    hideStandaloneSignInBanner();
    renderCloudAccountControl();

    const propsQuery = query(collection(db, "properties"), where("ownerId", "==", user.uid));
    let initialPropsLoaded = false;

    _unsubProperties = onSnapshot(
      propsQuery,
      (snapshot) => {
        _propertyDocsMap.clear();
        snapshot.forEach((d) => {
          const data = d.data();
          if (data && data.propertyId) {
            _propertyDocsMap.set(data.propertyId, data);
          }
        });
        syncRegisteredPropertiesListFromMap();

        if (!initialPropsLoaded) {
          initialPropsLoaded = true;
          if (_pendingActionAfterAuth) {
            return;
          }
          if (_propertyDocsMap.size > 0) {
            const docs = Array.from(_propertyDocsMap.values()).sort((a, b) =>
              String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
            );
            const chosen = docs.find((x) => x.isActive) || docs[0];
            applyWorkspaceSnapshotToRuntime(chosen);
          } else {
            setCloudSavePill("draft", "Edit any detail or click Save to store your first property.");
          }
          return;
        }

        if (_activePropertyId && _propertyDocsMap.has(_activePropertyId)) {
          const latest = _propertyDocsMap.get(_activePropertyId);
          if (latest.payloadJson && latest.payloadJson !== _lastSavedSig) {
            applyWorkspaceSnapshotToRuntime(latest);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "properties")
    );

    const mediaQuery = query(collection(db, "property_media"), where("ownerId", "==", user.uid));
    _unsubMedia = onSnapshot(
      mediaQuery,
      (snapshot) => {
        _mediaDocsMap.clear();
        snapshot.forEach((d) => {
          const data = d.data();
          if (data && data.mediaId) {
            _mediaDocsMap.set(data.mediaId, data);
          }
        });
        if (typeof window.getActiveWorkspace === "function" && window.getActiveWorkspace() === "library") {
          if (typeof window.renderFieldDocsModal === "function") window.renderFieldDocsModal();
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "property_media")
    );
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      mountCloudAccountControl();
      setCloudSavePill("signin", "Sign in with Google to save your property workspace.");
    });
  } else {
    mountCloudAccountControl();
    setCloudSavePill("signin", "Sign in with Google to save your property workspace.");
  }
}

initParcelCraftCloudClient();
