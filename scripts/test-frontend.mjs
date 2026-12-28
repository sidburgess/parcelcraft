import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const enginePath = path.join(rootDir, "app-src", "parcelcraft_engine_textures.js");
const propMgrPath = path.join(rootDir, "app-src", "parcelcraft_property_manager.js");
const paramWorldPath = path.join(rootDir, "app-src", "parcelcraft_parametric_world.js");
const srcPath = path.join(rootDir, "app-src", "parcelcraft_planner_scenarios.js");
const guidesPath = path.join(rootDir, "app-src", "parcelcraft_guides_coach.js");
const onbPath = path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js");
const startupWnPath = path.join(rootDir, "app-src", "parcelcraft_startup_whatsnew.js");
const visPath = path.join(rootDir, "app-src", "parcelcraft_visual_studio.js");
const dashPath = path.join(rootDir, "app-src", "parcelcraft_dashboard.js");
const wsPath = path.join(rootDir, "app-src", "parcelcraft_workspace_shell.js");
const wbsPath = path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js");
const utilPath = path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js");
const fieldDocsPath = path.join(rootDir, "app-src", "parcelcraft_field_docs.js");
const engCadPath = path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js");
const interchangePath = path.join(rootDir, "app-src", "parcelcraft_interchange_standards.js");
const appraisalPlowPath = path.join(rootDir, "app-src", "parcelcraft_appraisal_plow.js");

const engineCode = fs.readFileSync(enginePath, "utf8");
const interchangeCode = fs.readFileSync(interchangePath, "utf8");
const propMgrCode = fs.readFileSync(propMgrPath, "utf8");
const paramWorldCode = fs.readFileSync(paramWorldPath, "utf8");
const srcCode = fs.readFileSync(srcPath, "utf8");
const guidesCode = fs.readFileSync(guidesPath, "utf8");
const onbCode = fs.readFileSync(onbPath, "utf8");
const startupWnCode = fs.readFileSync(startupWnPath, "utf8");
const visCode = fs.readFileSync(visPath, "utf8");
const dashCode = fs.readFileSync(dashPath, "utf8");
const wsCode = fs.readFileSync(wsPath, "utf8");
const wbsCode = fs.readFileSync(wbsPath, "utf8");
const utilCode = fs.readFileSync(utilPath, "utf8");
const fieldDocsCode = fs.readFileSync(fieldDocsPath, "utf8");
const engCadCode = fs.readFileSync(engCadPath, "utf8");
const appraisalPlowCode = fs.readFileSync(appraisalPlowPath, "utf8");

function makeSandbox() {
  const memStore = new Map();
  const winObj = {
    addEventListener: () => {},
    localStorage: {
      getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
      setItem: (k, v) => memStore.set(String(k), String(v)),
      removeItem: (k) => memStore.delete(String(k))
    }
  };
  const bodyClassSet = new Set();
  const docStub = {
    getElementById: () => null,
    documentElement: { classList: { contains: () => false, toggle: () => {} } },
    body: {
      classList: {
        contains: (c) => bodyClassSet.has(c),
        toggle: (c, force) => {
          const on = force === undefined ? !bodyClassSet.has(c) : !!force;
          if (on) bodyClassSet.add(c);
          else bodyClassSet.delete(c);
          return on;
        }
      }
    }
  };
  const sandbox = {
    window: winObj,
    document: docStub,
    globalThis: null,
    localStorage: winObj.localStorage,
    houseWN: (w, n) => [w, n],
    ensurePropertyCatalog: () => ({ partsMap: new Map() }),
    populatePresetSelect: () => {},
    populatePhotoLensSelect: () => {},
    requestRender: () => {},
    sceneDirty: false,
    shadowDirty: false,
    hudLabels: [],
    pickBoxes: [],
    partPickBoxes: [],
    fastenerGroups: [],
    state: {
      selectedId: "STR-01",
      target: { x: -42, y: 45, z: 4 },
      dist: 120,
      explodeAmt: 0,
      hiddenVersion: 0,
      barnMode: "solid",
      treeMode: "solid",
      gridMode: "50",
      gisLens: "off",
      terrain3D: false,
      roofXray: false,
      stripSheathing: false,
      cutScope: "all",
      cutZ: 32,
      secMode: 0,
      navMode: "orbit",
      layers: {}
    },
    Math,
    Date,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    JSON,
    RegExp,
    Error,
    Promise,
    ArrayBuffer,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    Float32Array,
    DataView,
    TextEncoder,
    TextDecoder,
    Buffer,
    parseInt,
    parseFloat,
    isFinite,
    console
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(engineCode, sandbox, { filename: "parcelcraft_engine_textures.js" });
  vm.runInContext(interchangeCode, sandbox, { filename: "parcelcraft_interchange_standards.js" });
  vm.runInContext(propMgrCode, sandbox, { filename: "parcelcraft_property_manager.js" });
  vm.runInContext(paramWorldCode, sandbox, { filename: "parcelcraft_parametric_world.js" });
  vm.runInContext(srcCode, sandbox, { filename: "parcelcraft_planner_scenarios.js" });
  vm.runInContext(guidesCode, sandbox, { filename: "parcelcraft_guides_coach.js" });
  vm.runInContext(onbCode, sandbox, { filename: "parcelcraft_onboarding_ux.js" });
  vm.runInContext(startupWnCode, sandbox, { filename: "parcelcraft_startup_whatsnew.js" });
  vm.runInContext(visCode, sandbox, { filename: "parcelcraft_visual_studio.js" });
  vm.runInContext(dashCode, sandbox, { filename: "parcelcraft_dashboard.js" });
  vm.runInContext(wsCode, sandbox, { filename: "parcelcraft_workspace_shell.js" });
  vm.runInContext(wbsCode, sandbox, { filename: "parcelcraft_wbs_portfolio.js" });
  vm.runInContext(utilCode, sandbox, { filename: "parcelcraft_utilities_studio.js" });
  vm.runInContext(fieldDocsCode, sandbox, { filename: "parcelcraft_field_docs.js" });
  vm.runInContext(engCadCode, sandbox, { filename: "parcelcraft_engineering_cad.js" });
  vm.runInContext(appraisalPlowCode, sandbox, { filename: "parcelcraft_appraisal_plow.js" });
  return {
    sandbox,
    winObj,
    interchangeApi: winObj.__pcInterchangeApi,
    appraisalPlowApi: winObj.__pcAppraisalPlowApi,
    startupWhatsNewApi: winObj.__pcStartupWhatsNewApi,
    propApi: winObj.__pcPropertyApi,
    api: winObj.__pcScenarioApi,
    guidesApi: winObj.__pcGuidesApi,
    onbApi: winObj.__pcOnboardingApi,
    visApi: winObj.__pcVisualStudioApi,
    dashApi: winObj.__pcDashboardApi,
    wsApi: winObj.__pcWorkspaceApi,
    wbsApi: winObj.__pcWbsApi,
    utilApi: winObj.__pcUtilitiesApi,
    fieldDocsApi: winObj.__pcFieldDocsApi,
    engCadApi: winObj.__pcEngCadApi,
    memStore
  };
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

const { sandbox, propApi, api, guidesApi, onbApi, visApi, dashApi, wsApi, wbsApi, utilApi, fieldDocsApi, engCadApi } = makeSandbox();

check("1. Default scenarios load with locked As-Built first + 2 unlocked starter projects", () => {
  const st = api.getState();
  assert.equal(st.scenarios.length, 3);
  assert.equal(st.scenarios[0].id, "as-built");
  assert.equal(st.scenarios[0].locked, true);
  assert.equal(st.activeId, "as-built");
  assert.equal(st.scenarios.slice(1).every((s) => !s.locked), true);
});

check("2. Locked As-Built baseline rejects delete, rename, merge, and kit placement", () => {
  assert.equal(api.deleteScenario("as-built"), false);
  assert.equal(api.renameScenario("as-built", "Hacked"), false);
  assert.equal(api.mergeScenarios("as-built", "SCN-GARAGE"), false);
  assert.equal(api.placeTemplateKitInActiveScenario("kit_room_12x12", 160, 120, 0.67).length, 0);
  assert.equal(api.getState().scenarios[0].elements.length, 0);
});

check("3. Scenario create, duplicate, rename, merge, and delete round-trip", () => {
  const scA = api.createScenario("Alpha Test", { targetId: "STR-01" });
  assert.ok(scA.id.startsWith("SCEN-"));
  assert.equal(api.renameScenario(scA.id, "Alpha Renamed"), true);
  assert.equal(api.getActive().name, "Alpha Renamed");

  const scB = api.duplicateScenario(scA.id);
  assert.ok(scB && scB.id !== scA.id);
  assert.match(scB.name, /\(Copy\)$/);

  api.placeTemplateKitInActiveScenario("kit_utility_sink", 140, 110, 0.67);
  assert.equal(scB.elements.length, 3);

  assert.equal(api.mergeScenarios(scA.id, scB.id), true);
  assert.equal(scA.elements.length, 3);

  assert.equal(api.deleteScenario(scB.id), true);
  assert.equal(api.deleteScenario(scA.id), true);
});

check("4. Undo and redo restore element count after mutations", () => {
  const sc = api.createScenario("Undo Redo Test");
  const added = api.placeTemplateKitInActiveScenario("kit_room_12x12", 150, 120, 0.67);
  assert.equal(added.length, 5);
  assert.equal(sc.elements.length, 5);

  assert.equal(api.undoScenarioEdit(), true);
  assert.equal(sc.elements.length, 0);

  assert.equal(api.redoScenarioEdit(), true);
  assert.equal(sc.elements.length, 5);
});

check("5. All 9 Quick Assembly Kits span all 6 disciplines with positive takeoff metrics", () => {
  assert.equal(api.BUILD_TEMPLATE_KITS.length, 9);
  const discs = new Set(api.BUILD_TEMPLATE_KITS.map((k) => k.disc));
  for (const req of ["framing", "electrical", "plumbing", "hvac", "envelope", "site"]) {
    assert.equal(discs.has(req), true, `Missing kit discipline ${req}`);
  }
  for (const kit of api.BUILD_TEMPLATE_KITS) {
    const sc = api.createScenario(`Kit ${kit.id}`);
    const added = api.placeTemplateKitInActiveScenario(kit.id, 150, 125, 0.67);
    assert.ok(added.length >= 3, `Kit ${kit.id} should place >=3 elements`);
    const tk = api.computeScenarioTakeoff(sc);
    assert.ok(tk.totalMatCost > 0, `Kit ${kit.id} should have >0 cost`);
    assert.ok(tk.totalLaborHrs > 0, `Kit ${kit.id} should have >0 labor hrs`);
    assert.equal(api.undoScenarioEdit(), true);
    assert.equal(sc.elements.length, 0);
  }
});

check("6. CostBook overrides recalculate element takeoff, scenario takeoff & order list", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "SCN-GARAGE");
  const baseTk = api.computeScenarioTakeoff(gar);
  const baseShop = api.buildAggregatedShoppingList([gar], 0);

  api.setCostBookData({
    diyHourlyRate: 45,
    overrides: {
      "liner_wall::5/8\" Type-X Fire Drywall": 10.0,
      "wire_run::6/3 SER 50A Feeder": 20.0
    }
  });
  assert.equal(api.getCostBookLaborRate(), 45);
  const ovTk = api.computeScenarioTakeoff(gar);
  const ovShop = api.buildAggregatedShoppingList([gar], 0);
  assert.ok(ovTk.totalMatCost > baseTk.totalMatCost, "Cost override should raise totalMatCost");
  assert.ok(ovShop.grandEstCost > baseShop.grandEstCost, "Cost override should raise shopping grandEstCost");

  api.setCostBookData({ diyHourlyRate: 0, overrides: {} });
  const resetTk = api.computeScenarioTakeoff(gar);
  assert.equal(resetTk.totalMatCost, baseTk.totalMatCost);
});

check("7. Order list aggregates SKUs across scenarios and scales by waste %", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "SCN-GARAGE");
  const shp = api.getState().scenarios.find((s) => s.id === "SCN-SHOP");
  const s0 = api.buildAggregatedShoppingList([gar, shp], 0);
  const s15 = api.buildAggregatedShoppingList([gar, shp], 15);
  assert.ok(s0.totalSkus >= 4);
  assert.ok(s15.grandEstCost >= s0.grandEstCost);
});

check("8. Inspection checklist generates sequenced trade stages matching scenario elements", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "SCN-GARAGE");
  const garSteps = api.buildScenarioInspectionChecklist(gar);
  const keys = new Set(garSteps.map((s) => s.stepKey));
  assert.equal(keys.has("demo_isolation"), true);
  assert.equal(keys.has("elec_gfci_afci"), true);
  assert.equal(keys.has("env_fire_vapor"), true);
  assert.equal(keys.has("final_commission"), true);
  assert.equal(api.buildScenarioInspectionChecklist(api.getState().scenarios[0]).length, 0);
});

check("9. BOM CSV export emits header and properly quotes descriptions/items", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "SCN-GARAGE");
  const csv = api.buildScenarioBomCsvString(gar);
  const lines = csv.split("\r\n");
  assert.ok(lines.length > gar.elements.length + 1);
  assert.match(lines[0], /^Scenario,Action,Phase,Discipline/);
  assert.equal(lines.some((l) => l.includes("DEMOLISH") && l.includes("STR-GAR-1::OLD-OPENER")), true);
});

check("10. Interactive Studio Guides cover all 11 topics with valid steps and action keys", () => {
  assert.equal(guidesApi.STUDIO_GUIDES.length, 11);
  const validActions = new Set([
    "open_property_hub", "open_site_editor", "open_bookmarks", "cut_l1", "toggle_mep", "open_planner",
    "clone_garage", "open_build_kits", "open_photos", "open_gaps", "open_tree_verify",
    "open_tree_systems", "open_qa", "open_shop", "open_checklist",
    "open_costbook", "open_roadmap", "open_settings", "open_portfolio",
    "open_util_panels", "open_util_nec", "open_util_water",
    "open_field_docs", "open_field_notes", "open_field_binder",
    "open_eng_cad", "open_eng_calc", "open_eng_gantt", "open_eng_bids", "open_budget", "start_tape"
  ]);
  for (const g of guidesApi.STUDIO_GUIDES) {
    assert.ok(g.id && g.title && g.short);
    if (!g.isShortcuts) {
      assert.ok(Array.isArray(g.steps) && g.steps.length >= 2, `Guide ${g.id} should have steps`);
      for (const st of g.steps) {
        assert.ok(st.id && st.title && st.detail && st.tip);
        assert.equal(validActions.has(st.actionKey), true, `Unknown actionKey ${st.actionKey}`);
      }
    } else {
      assert.ok(Array.isArray(g.groups) && g.groups.length === 3);
    }
  }
});

check("11. Context Coach computes accurate hints across Orbit, Walk, Plan, Tape & Build tools", () => {
  const orbitMsg = guidesApi.getContextCoachMessage({ navMode: "orbit", baselineLocked: true });
  assert.equal(orbitMsg.badge, "ORBIT");
  assert.match(orbitMsg.text, /inspect/i);

  const walkMsg = guidesApi.getContextCoachMessage({ navMode: "walk", baselineLocked: true });
  assert.equal(walkMsg.badge, "WALK");

  const planMsg = guidesApi.getContextCoachMessage({ navMode: "plan", baselineLocked: true });
  assert.equal(planMsg.badge, "TOP VIEW");

  const tape0 = guidesApi.getContextCoachMessage({ measureMode: true, measurePtCount: 0, unlockedScenario: true });
  assert.equal(tape0.badge, "TAPE");
  assert.match(tape0.text, /Start Point/);

  const tape2 = guidesApi.getContextCoachMessage({ measureMode: true, measurePtCount: 2, unlockedScenario: true });
  assert.match(tape2.text, /Build along tape/);

  const wallStep1 = guidesApi.getContextCoachMessage({
    plannerOpen: true, baselineLocked: false, activeTool: "stud_wall", toolLabel: "Stud Wall", toolMode: "line2", draftCount: 0
  });
  assert.match(wallStep1.text, /Step 1 of 2/);

  const wallStep2 = guidesApi.getContextCoachMessage({
    plannerOpen: true, baselineLocked: false, activeTool: "stud_wall", toolLabel: "Stud Wall", toolMode: "line2", draftCount: 1, magnetSnapActive: true
  });
  assert.match(wallStep2.text, /Step 2 of 2/);
  assert.match(wallStep2.text, /Snap/i);

  const wirePoly = guidesApi.getContextCoachMessage({
    plannerOpen: true, baselineLocked: false, activeTool: "wire_run", toolLabel: "Wire / Conduit", toolMode: "poly", draftCount: 3
  });
  assert.match(wirePoly.text, /Enter/);

  const editSel = guidesApi.getContextCoachMessage({ baselineLocked: false, selectedElementId: "EL-1" });
  assert.equal(editSel.badge, "EDIT ELEMENT");
});

check("12. WBS Portfolio dependency engine resolves BLOCKED -> READY transitions accurately", () => {
  const { plan } = wbsApi.getWbsPlanData();
  const baseMetrics = wbsApi.computeWbsPortfolioMetrics(plan, { monthlyBudgetUsd: 2500, workPackages: {} });
  assert.equal(baseMetrics.byCode["WP-01-01"].readiness, "READY");
  assert.equal(baseMetrics.byCode["WP-01-02"].readiness, "BLOCKED");
  assert.equal(baseMetrics.byCode["WP-01-02"].unmetPrereqs.includes("WP-01-01"), true);

  const unlockedMetrics = wbsApi.computeWbsPortfolioMetrics(plan, {
    monthlyBudgetUsd: 2500,
    workPackages: { "WP-01-01": { status: "Done", selectedOptId: "OPT-0101-A", actualSpendUsd: 950 } }
  });
  assert.equal(unlockedMetrics.byCode["WP-01-01"].readiness, "DONE");
  assert.equal(unlockedMetrics.byCode["WP-01-02"].readiness, "READY");
  assert.equal(unlockedMetrics.doneCount, 1);
});

check("13. WBS Option switching & Monthly Budget change portfolio totals & cash-flow runway", () => {
  const { plan } = wbsApi.getWbsPlanData();
  const mA = wbsApi.computeWbsPortfolioMetrics(plan, { monthlyBudgetUsd: 2500, workPackages: {} });
  const mB = wbsApi.computeWbsPortfolioMetrics(plan, {
    monthlyBudgetUsd: 5000,
    workPackages: { "WP-01-02": { status: "Not Started", selectedOptId: "OPT-0102-B", actualSpendUsd: 0 } }
  });
  assert.ok(mB.sumMid > mA.sumMid, "Switching WP-01-02 to Option B should raise sumMid");
  assert.ok(mB.monthsToFund < mA.monthsToFund, "Doubling monthly budget should shorten runway");
});

check("14. WBS filtering & mapWbsToTargetId target correct structures and rooms", () => {
  const { plan } = wbsApi.getWbsPlanData();
  const metrics = wbsApi.computeWbsPortfolioMetrics(plan, { monthlyBudgetUsd: 2500, workPackages: {} });
  const blockedOnly = wbsApi.filterWbsWorkPackages(plan, metrics, { readiness: "BLOCKED" });
  assert.ok(blockedOnly.length >= 1);
  assert.equal(wbsApi.mapWbsToTargetId({ structure_id: "STR-RES-1", zone_or_room: "Attached Garage" }), "RM-GARAGE");
  assert.equal(wbsApi.mapWbsToTargetId({ structure_id: "STR-07", zone_or_room: "Heated Shop Bay" }), "STR-07");
});

check("15. Electrical panel directory merges circuit edits, odd/even bus slots & flags FPE hazard", () => {
  const edits = [{ id: "PNL-MAIN-100::99", panelId: "PNL-MAIN-100", slot: "99", amps: "20", poles: "1", wire: "12/2 NM-B", desc: "Well Room Sump" }];
  const map = utilApi.getMergedPanelCircuits(utilApi.FALLBACK_PANELS_ROWS, edits);
  const main = map.get("PNL-MAIN-100");
  assert.equal(main.isFpeHazard, true);
  assert.ok(main.circuits.some(c => c.slot === "99" && c.desc === "Well Room Sump"));
  const gar = map.get("PNL-GAR-SUB");
  assert.equal(gar.isFpeHazard, false);
  const dirHtml = utilApi.buildPrintablePanelDirectoryHtml(gar);
  assert.match(dirHtml, /PNL-GAR-SUB/);
  assert.match(dirHtml, /Circuit/);
});

check("16. NEC 220.82 Load Calc detects 100A overload w/ EV vs 200A pass & reads active scenario EV load", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "SCN-GARAGE");
  const scenVa = utilApi.estimateActiveScenarioAddedVa(gar);
  assert.ok(scenVa >= 12000, "Garage scenario 50A EV drop should add >=12000 VA");
  const overloaded = utilApi.computeNec220LoadCalc({ serviceAmps: 100, sqft: 3200, extraEvVa: 12000 });
  assert.equal(overloaded.status, "OVERLOAD");
  const upgraded = utilApi.computeNec220LoadCalc({ serviceAmps: 200, sqft: 3200, extraEvVa: 12000 });
  assert.notEqual(upgraded.status, "OVERLOAD");
  assert.ok(upgraded.utilizationPct < overloaded.utilizationPct);
});

check("17. Water winterization merges blowout flags & clears shallow freeze-risk alert", () => {
  const base = utilApi.getMergedWaterRuns(utilApi.FALLBACK_WATER_ROWS, []);
  assert.equal(base.shallowFreezeRiskCount, 2, "W-YD-1 and W-YD-2 at 2.5 ft should flag freeze risk initially");

  const next = utilApi.getMergedWaterRuns(utilApi.FALLBACK_WATER_ROWS, [
    { id: "W-YD-1", runId: "W-YD-1", winterized: true, date: "2026-12-16" },
    { id: "W-YD-2", runId: "W-YD-2", winterized: true, date: "2026-12-16" }
  ]);
  assert.equal(next.shallowFreezeRiskCount, 0);
  assert.equal(next.winterizedCount, base.winterizedCount + 2);
});

check("18. Property documentation scorecard computes verified %, group breakdown & gap updates", () => {
  const baseCatalog = fieldDocsApi.collectPropertyGapCatalog(fieldDocsApi.FALLBACK_GAP_ITEMS, []);
  const s0 = fieldDocsApi.computeDocumentationScorecard(baseCatalog, []);
  assert.ok(s0.totalGaps >= 5);
  assert.equal(s0.pct, 0);

  const first = baseCatalog[0];
  const updatedCatalog = fieldDocsApi.collectPropertyGapCatalog(fieldDocsApi.FALLBACK_GAP_ITEMS, [
    { id: first.id, gapId: first.gapId, status: "verified", capturedValue: "Measured 200A Square D" }
  ]);
  const s1 = fieldDocsApi.computeDocumentationScorecard(updatedCatalog, []);
  assert.equal(s1.verifiedCount, 1);
  assert.ok(s1.pct > 0);
  assert.equal(s1.openCount, s0.openCount - 1);
});

check("19. Gemini phone prompt builder & Master Property Dossier HTML include open GAP-IDs and alerts", () => {
  const catalog = fieldDocsApi.collectPropertyGapCatalog(fieldDocsApi.FALLBACK_GAP_ITEMS, []);
  const promptStr = fieldDocsApi.buildGeminiPhoneCapturePrompt("main_struct", catalog);
  assert.match(promptStr, /GAP-003/);
  assert.match(promptStr, /New Property|100 Countryside Way/i);

  const html = fieldDocsApi.buildPropertyMasterDossierHtml({
    catalog,
    notes: [{ id: "FN-1", createdAt: "2026-12-16", category: "Measurement", targetId: "main_struct", targetName: "Primary Residence", gapId: "GAP-003", text: "100A sub-panel verified" }]
  });
  assert.match(html, /Master Property Dossier/);
  assert.match(html, /100A sub-panel verified/);
});

check("20. Field notes persistence stores clean records & skips malformed entries", () => {
  const saved = fieldDocsApi.saveFieldNotesList([
    { id: "FN-101", targetId: "main_struct", targetName: "Workshop Bay", category: "Measurement", text: "40x60 clear span" },
    { id: "", targetId: "main_struct", category: "Measurement" }
  ]);
  assert.equal(saved.length, 1);
  assert.equal(fieldDocsApi.getFieldNotesList().length, 1);
  assert.equal(fieldDocsApi.getFieldNotesList()[0].id, "FN-101");
});

check("21. True-scale 2D CAD DXF R12 and SVG floor plan exporters generate valid layered geometry", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "SCN-GARAGE");
  const dxf = engCadApi.buildScenarioDxf(gar);
  assert.match(dxf, /^0\nSECTION\n2\nHEADER/);
  assert.match(dxf, /A-ENVL|E-ELEC/);
  assert.match(dxf, /0\nEOF\s*$/);

  const svg = engCadApi.buildScenarioSvgPlan(gar);
  assert.match(svg, /^<svg /);
  assert.match(svg, /PROP-01 2D True-Scale Plan.*Detached Garage/);
  assert.match(svg, /<\/svg>$/);
});

check("22. Parametric snow load, frost concrete & propane/well TDH calculators compute accurately", () => {
  const okSpan = engCadApi.computeSnowLoadAndSpan({ groundSnowPsf: 70, slopeRise: 4, memberSize: "2x10", spacingIn: 16, spanFt: 14 });
  assert.equal(okSpan.status, "PASS");
  const overSpan = engCadApi.computeSnowLoadAndSpan({ groundSnowPsf: 70, slopeRise: 4, memberSize: "2x6", spacingIn: 24, spanFt: 18 });
  assert.equal(overSpan.status, "UNDERSIZED");

  const frostOk = engCadApi.computeConcreteFootingCalc({ mode: "pier", count: 12, diameterIn: 16, depthIn: 48, wastePct: 10 });
  assert.equal(frostOk.frostCompliant, true);
  assert.ok(frostOk.cubicYards > 2 && frostOk.bags80lb > 50);

  const frostBad = engCadApi.computeConcreteFootingCalc({ mode: "pier", count: 4, diameterIn: 12, depthIn: 24 });
  assert.equal(frostBad.frostCompliant, false);

  const util = engCadApi.computePropaneAndWellCalc({ tankGal: 1000, usablePct: 80, btuPerHr: 80000, dutyPct: 35, staticWaterFt: 104, pressurePsi: 50, gpm: 12 });
  assert.ok(util.autonomyDays > 50 && util.tdhFt > 200);
});

check("23. Topological Gantt scheduler sequences upstream prerequisites and frost-free seasons", () => {
  const { plan } = wbsApi.getWbsPlanData();
  const sched = engCadApi.computeWbsGanttSchedule(plan, { monthlyBudgetUsd: 2500, workPackages: {} }, { startCalendarMonth: 4 });
  assert.ok(sched.items.length >= 4);
  const wp1 = sched.items.find((x) => x.code === "WP-01-01");
  const wp2 = sched.items.find((x) => x.code === "WP-01-02");
  assert.ok(wp2.startMonth >= wp1.endMonth, "Dependent WP-01-02 must start on or after prerequisite WP-01-01 finishes");
});

check("24. Contractor Quote comparator pairs WBS estimates, computes variance & marks lowest bid", () => {
  const { plan } = wbsApi.getWbsPlanData();
  const quotes = [
    { id: "QT-1", wpCode: "WP-02-01", vendor: "Alpha Electric", amountUsd: 2950, status: "Shortlisted" },
    { id: "QT-2", wpCode: "WP-02-01", vendor: "Summit Power", amountUsd: 3500, status: "Received" }
  ];
  engCadApi.saveContractorQuotesList(quotes);
  const cmp = engCadApi.compareQuotesForTarget(engCadApi.getContractorQuotesList(), plan);
  assert.equal(cmp.length, 2);
  const low = cmp.find((x) => x.id === "QT-1");
  const high = cmp.find((x) => x.id === "QT-2");
  assert.equal(low.isLowestForWp, true);
  assert.equal(high.isLowestForWp, false);
  assert.ok(low.deltaUsd < 0, "2950 vs 3100 WBS estMid should yield negative deltaUsd");
});

check("25. Parametric structure registries rebuild ITEMS, STRUCT_BOUNDS, VIEW_PRESETS & DATUMS for custom buildings", () => {
  const customProf = {
    code: "OAK-01",
    name: "Oak Creek Ranch",
    lotWidthFt: 300,
    lotDepthFt: 260,
    acreage: 1.79,
    climateSnowPsf: 50,
    climateFrostIn: 36,
    datumLabel: "EL. 0'-0\" = Ranch Pad"
  };
  const customStructs = [
    { id: "STR-MAIN", name: "Main Farmhouse", category: "Residences", roofType: "gable", widthFt: 42, lengthFt: 30, xFt: 120, yFt: 120, eaveFt: 10, ridgeFt: 18, hasBasement: true },
    { id: "STR-TIMBER", name: "Timber Shop", category: "Outbuildings", roofType: "gable", widthFt: 40, lengthFt: 60, xFt: 210, yFt: 150, eaveFt: 14, ridgeFt: 22, hasBasement: false }
  ];
  sandbox.syncParametricPropertyRegistries(customProf, customStructs);
  assert.ok(sandbox.ITEMS["STR-TIMBER"], "ITEMS should contain custom STR-TIMBER");
  assert.match(sandbox.ITEMS["STR-TIMBER"].name, /Timber Shop/);
  assert.ok(sandbox.STRUCT_BOUNDS["STR-TIMBER"], "STRUCT_BOUNDS should contain STR-TIMBER");
  assert.ok(sandbox.VIEW_PRESETS.some(v => v.id === "struct_STR-TIMBER"), "VIEW_PRESETS should include struct_STR-TIMBER");
  assert.ok(sandbox.STRUCT_DATUMS["STR-MAIN"].some(d => /B1/i.test(d.tag)), "Basement datum should emit when hasBasement=true");
});

check("26. Dynamic property climate updates propagate into engineering calculators and Gantt window", () => {
  propApi.setActivePropertyProfile({
    code: "OAK-01",
    name: "Oak Creek Ranch",
    address: "1200 Oak Creek Ln",
    climateSnowPsf: 50,
    climateFrostIn: 36,
    frostFreeStartMonth: 5
  }, false);
  const snap = vm.runInContext("({ snow: _engCalcInputs.groundSnowPsf, depth: _engCalcInputs.depthIn, startMonth: _engGanttOpts.startCalendarMonth })", sandbox);
  assert.equal(snap.snow, 50);
  assert.equal(snap.depth, 36);
  assert.equal(snap.startMonth, 5);
});

check("27. Zero-Hardcoded-Property & Zero-Alias Guard finds 0 forbidden strings across app-src, src-tauri, build script & dist", () => {
  const forbiddenPatterns = [
    ["72", "14"].join(""),
    ["PRP-", "0011"].join(""),
    ["prp", "0011"].join(""),
    ["M-", "66"].join(""),
    ["Mance", "lona"].join(""),
    ["Ant", "rim"].join(""),
    ["Bur", "gess"].join(""),
    ["Duerk", "sen"].join(""),
    ["sid", "bu"].join(""),
    ["Blarney ", "Castle"].join(""),
    ["Great Lakes ", "Energy"].join(""),
    ["Top ", "Notch"].join(""),
    ["Stab-", "Lok"].join(""),
    ["Property Tw", "in Studio"].join(""),
    ["tw", "in"].join("")
  ];
  const rx = new RegExp(`(${forbiddenPatterns.join("|")})|\\b${["HD", "NW"].join("")}\\b`, "i");

  const scanDir = (dir, exts) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name !== "target" && ent.name !== "node_modules") scanDir(full, exts);
      } else if (exts.some(ext => ent.name.endsWith(ext))) {
        const content = fs.readFileSync(full, "utf8");
        const hit = content.match(rx);
        assert.equal(hit, null, `Found forbidden string "${hit && hit[0]}" in ${path.relative(rootDir, full)}`);
      }
    }
  };
  scanDir(path.join(rootDir, "app-src"), [".js", ".html"]);
  scanDir(path.join(rootDir, "src-tauri", "src"), [".rs"]);
  const buildScriptHit = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8").match(rx);
  assert.equal(buildScriptHit, null, `Forbidden string in build-web.mjs: ${buildScriptHit && buildScriptHit[0]}`);
  const distPath = path.join(rootDir, "dist", "index.html");
  if (fs.existsSync(distPath)) {
    const distHit = fs.readFileSync(distPath, "utf8").match(rx);
    assert.equal(distHit, null, `Forbidden string in dist/index.html: ${distHit && distHit[0]}`);
  }
});

check("28. Custom Property Dossier HTML & AI Capture Prompt dynamically render active property metadata", () => {
  propApi.setActivePropertyProfile({
    code: "OAK-01",
    name: "Oak Creek Ranch",
    address: "1200 Oak Creek Ln, Bozeman, MT",
    parcelId: "TAX-99201",
    acreage: 12.5,
    datumLabel: "EL. 0'-0\" = Ranch Survey Marker",
    climateSnowPsf: 50,
    climateFrostIn: 36,
    utilityElectric: "Rural Co-op 200A Underground",
    utilityFuel: "1000-Gal Owned LP Tank",
    utilityWater: "320' Drilled Well + Gravity Septic",
    safetyNotes: "Check auxiliary barn sub-panel grounding before winter."
  }, false);

  const catalog = fieldDocsApi.collectPropertyGapCatalog(fieldDocsApi.FALLBACK_GAP_ITEMS, []);
  const promptStr = fieldDocsApi.buildGeminiPhoneCapturePrompt("ALL_OPEN", catalog);
  assert.match(promptStr, /Oak Creek Ranch/);
  assert.match(promptStr, /1200 Oak Creek Ln/);

  const html = fieldDocsApi.buildPropertyMasterDossierHtml({ catalog, notes: [] });
  assert.match(html, /OAK-01 Master Property Dossier &mdash; Oak Creek Ranch/);
  assert.match(html, /TAX-99201/);
  assert.match(html, /Rural Co-op 200A Underground/);
  assert.match(html, /50 psf snow/);
  assert.match(html, /Check auxiliary barn sub-panel grounding/);
});

check("29. Extended Property Profile (soils/legal/well/septic/fuel) + Rooms & Site Features CRUD", () => {
  const saved = propApi.setActivePropertyProfile({
    code: "CEDAR-1",
    name: "Cedar Ridge",
    soilPrimary: "Glacial Till Loam",
    legalSetbacks: "40ft Front / 20ft Side",
    wellSpecs: "210ft Steel Casing",
    septicSpecs: "1500-gal Two-Chamber",
    fuelSpecs: "500-gal Underground LP"
  }, false);
  assert.equal(saved.soilPrimary, "Glacial Till Loam");
  assert.equal(saved.wellSpecs, "210ft Steel Casing");

  propApi.savePropertyRoomsList([
    { id: "RM-MUD", structId: "STR-RES-1", level: "L1", name: "Mudroom", widthFt: 12, lengthFt: 10, ceilingFt: 8, floorType: "Tile" }
  ], false);
  assert.equal(propApi.getPropertyRoomsList().length, 1);
  assert.equal(propApi.getPropertyRoomsList()[0].name, "Mudroom");

  propApi.savePropertySiteFeaturesList([
    { id: "SF-FEN1", kind: "Paddock / Fence", name: "North Paddock Fence", dimsOrQty: "600 LF", location: "NE Pasture", status: "Verified" }
  ], false);
  assert.equal(propApi.getPropertySiteFeaturesList().length, 1);
  assert.equal(propApi.getPropertySiteFeaturesList()[0].dimsOrQty, "600 LF");
});

check("30. Portfolio Work Package Add/Edit/Delete CRUD round-trips in memory & storage", () => {
  const baseCount = wbsApi.getWbsPlanData().plan.work_packages.length;
  const added = wbsApi.addOrUpdateWbsWorkPackage({
    project_code: "WP-99-01",
    project_title: "Solar Array Prep",
    est_mid_usd: 8500,
    diy_hours_est: 20
  });
  assert.equal(added.project_code, "WP-99-01");
  assert.equal(wbsApi.getWbsPlanData().plan.work_packages.length, baseCount + 1);

  const remCount = wbsApi.deleteWbsWorkPackage("WP-99-01");
  assert.equal(remCount, baseCount);
});

check("31. Utilities Electrical Panel & Water Run Add/Delete CRUD updates merged registries", () => {
  const pRow = utilApi.addOrUpdatePanelHeader({
    panel_id: "PNL-BARN-100",
    meter_id: "MTR-02",
    building_id: "STR-BARN",
    main_amps: "100A",
    load_description: "Barn 100A Sub-Panel"
  });
  assert.equal(pRow.panel_id, "PNL-BARN-100");
  assert.ok(utilApi.getMergedPanelCircuits().has("PNL-BARN-100"));
  utilApi.deletePanelById("PNL-BARN-100");
  assert.equal(utilApi.getMergedPanelCircuits().has("PNL-BARN-100"), false);

  const wRow = utilApi.addOrUpdateWaterRun({
    run_id: "W-BARN-2",
    network_color: "Blue",
    from_node: "Well Manifold",
    to_node: "Barn Hydrant",
    depth_ft_est: "4.5"
  });
  assert.equal(wRow.run_id, "W-BARN-2");
  assert.ok(utilApi.getMergedWaterRuns().runs.some((r) => r.runId === "W-BARN-2"));
  utilApi.deleteWaterRunById("W-BARN-2");
  assert.equal(utilApi.getMergedWaterRuns().runs.some((r) => r.runId === "W-BARN-2"), false);
});

check("32. Custom Data Gap Add/Delete CRUD merges into catalog & Dossier renders Owner contact info", () => {
  const addedGap = fieldDocsApi.addCustomDataGap({
    gapId: "GAP-901",
    targetName: "Workshop Roof",
    group: "Buildings",
    summary: "Measure ridge vent length"
  });
  assert.equal(addedGap.gapId, "GAP-901");
  assert.ok(fieldDocsApi.collectPropertyGapCatalog().some((g) => g.gapId === "GAP-901"));

  sandbox.window.__desktopAppSettings = {
    ownerName: "Alex Rivera",
    ownerEmail: "alex@example.com",
    ownerPhone: "555-0100"
  };
  const html = fieldDocsApi.buildPropertyMasterDossierHtml();
  assert.match(html, /Alex Rivera/);
  assert.match(html, /alex@example\.com/);
  assert.match(html, /Glacial Till Loam/);

  fieldDocsApi.deleteCustomDataGap("GAP-901");
  assert.equal(fieldDocsApi.collectPropertyGapCatalog().some((g) => g.gapId === "GAP-901"), false);
});

check("33. Ownership/Royalty/Telecom Profile & applyPropertySeedBundle full bundle ingestion", () => {
  const ok = propApi.applyPropertySeedBundle({
    profile: {
      code: "PARCEL-99",
      name: "Oak Ridge Homestead",
      owners: "Jordan Taylor & Morgan Taylor",
      acquiredDate: "2024-06-15",
      priorOwners: "Pat & Chris Miller",
      plssLegal: "Sec 12, T14N R3W, Maple County",
      mineralRightsFraction: "50% Reserved",
      royaltyOperator: "Northern Gas Partners",
      royaltyOwnerId: "88412",
      royaltyInterest: "0.001250",
      royaltyMonthlyEst: "$85/mo",
      propertyTaxEst: "$3,400/yr",
      insuranceCarrier: "Heartland Farm Mutual",
      telecomProviders: "Starlink + Metro Fiber",
      soilPrimary: "Glacial Till Loam"
    },
    structures: [
      { id: "STR-A", name: "Main Residence", category: "Residence", xFt: 100, yFt: 200, widthFt: 40, lengthFt: 30, eaveFt: 9, ridgeFt: 16, metaJson: JSON.stringify({ constructionType: "Wood Frame", yearBuilt: "1972", grossSqFt: 2200 }) },
      { id: "STR-B", name: "Playhouse", category: "Outbuildings", xFt: 260, yFt: 220, widthFt: 8, lengthFt: 10, eaveFt: 10, ridgeFt: 13, metaJson: JSON.stringify({ constructionType: "Elevated / Stilted" }) },
      { id: "STR-C", name: "Sport Pad", category: "Outbuildings", xFt: 180, yFt: 320, widthFt: 42, lengthFt: 60, eaveFt: 0.25, ridgeFt: 10, metaJson: JSON.stringify({ constructionType: "Paved Court / Pad" }) }
    ],
    rooms: [{ id: "RM-01", structId: "STR-A", level: "L1", name: "Kitchen", widthFt: 14, lengthFt: 16 }],
    siteFeatures: [{ id: "SF-01", kind: "Soil / Legal / GIS", name: "Well Buffer", xFt: 400, yFt: 500, radiusFt: 200, dimsOrQty: "200 ft" }],
    accounts: [{ id: "AC-1", serviceType: "Electric", provider: "Northern Energy Co-op", accountNumber: "100200", monthlyEstUsd: 140 }],
    labTests: [{ id: "LB-1", sampleType: "Well Water", labName: "County Environmental Lab", reportNumber: "WL-2026-01", sampleDate: "2026-03-10", overallResult: "PASS", analyteSummary: "Nitrate 0.4 mg/L" }],
    expenses: [{ id: "EX-1", date: "2026-04-01", vendor: "Valley Builders", category: "Roof", basisType: "CAPITAL_BASIS", amountUsd: 12500, description: "Standing seam roof" }],
    history: [{ id: "HI-1", eventDate: "1972", eraType: "Construction", structureId: "STR-A", title: "Original frame house built" }]
  }, false);

  assert.equal(ok, true);
  assert.equal(propApi.getPropertyStructuresList().length, 3);
  assert.equal(propApi.getPropertyRoomsList().length, 1);
  assert.equal(propApi.getPropertySiteFeaturesList().length, 1);
  assert.equal(utilApi.getPropertyAccountsList().length, 1);
  assert.equal(utilApi.getPropertyLabTestsList().length, 1);
  assert.equal(wbsApi.getPropertyExpensesList().length, 1);
  assert.equal(wbsApi.getPropertyHistoryList().length, 1);
  assert.equal(propApi.getActivePropertyProfile().owners, "Jordan Taylor & Morgan Taylor");
  assert.equal(propApi.getActivePropertyProfile().royaltyOperator, "Northern Gas Partners");
  assert.equal(propApi.getActivePropertyProfile().telecomProviders, "Starlink + Metro Fiber");
});

check("34. Utilities Accounts/Vendors, Lab Tests CRUD & Accounts tab switch round-trip", () => {
  utilApi.setUtilitiesTab("accounts");
  assert.equal(utilApi.getUtilitiesTab(), "accounts");

  const ac = utilApi.addOrUpdatePropertyAccount({
    id: "AC-LP-9",
    serviceType: "Propane",
    provider: "Lakeside Propane Co.",
    accountNumber: "LP-550",
    monthlyEstUsd: 95
  });
  assert.ok(ac.some((a) => a.id === "AC-LP-9" && a.monthlyEstUsd === 95));
  utilApi.deletePropertyAccount("AC-LP-9");
  assert.equal(utilApi.getPropertyAccountsList().some((a) => a.id === "AC-LP-9"), false);

  const lb = utilApi.addOrUpdateLabTest({
    id: "LB-SOIL-2",
    sampleType: "Soil Test",
    labName: "Ag Extension Lab",
    reportNumber: "SL-99",
    overallResult: "ACTION",
    analyteSummary: "pH 5.6; lime recommended"
  });
  assert.ok(lb.some((l) => l.id === "LB-SOIL-2" && l.overallResult === "ACTION"));
  utilApi.deleteLabTest("LB-SOIL-2");
  assert.equal(utilApi.getPropertyLabTestsList().some((l) => l.id === "LB-SOIL-2"), false);
});

check("35. Portfolio Capital Basis Expenses, History CRUD & Budget+Receipts tab switch round-trip", () => {
  wbsApi.setWbsPortfolioTab("ledger");
  assert.equal(wbsApi.getWbsPortfolioTab(), "cashflow");

  const ex = wbsApi.addPropertyExpense({
    id: "EX-SOLAR-2",
    date: "2026-05-10",
    vendor: "Midwest Solar LLC",
    category: "Electrical",
    basisType: "CAPITAL_BASIS",
    projectCode: "WP-02-01",
    structureId: "STR-A",
    amountUsd: 4200,
    description: "200A service panel upgrade"
  });
  assert.ok(ex.some((e) => e.id === "EX-SOLAR-2" && e.amountUsd === 4200));
  wbsApi.deletePropertyExpense("EX-SOLAR-2");
  assert.equal(wbsApi.getPropertyExpensesList().some((e) => e.id === "EX-SOLAR-2"), false);

  const hi = wbsApi.addPropertyHistoryEvent({
    id: "HI-DEED-2",
    eventDate: "2024-06-15",
    eraType: "Deed Transfer",
    structureId: "PARCEL",
    title: "Warranty Deed Recorded",
    details: "Acquired parcel w/ 50% mineral rights"
  });
  assert.ok(hi.some((h) => h.id === "HI-DEED-2"));
  wbsApi.deletePropertyHistoryEvent("HI-DEED-2");
  assert.equal(wbsApi.getPropertyHistoryList().some((h) => h.id === "HI-DEED-2"), false);
});

check("36. Master Dossier renders Ownership/Royalty/Telecom + Accounts/Labs/Ledger/History Sections", () => {
  const html = fieldDocsApi.buildPropertyMasterDossierHtml();
  assert.match(html, /Jordan Taylor &amp; Morgan Taylor/);
  assert.match(html, /2024-06-15/);
  assert.match(html, /Northern Gas Partners/);
  assert.match(html, /Starlink \+ Metro Fiber/);
  assert.match(html, /4\. Utility Accounts, Fuel Vendors/);
  assert.match(html, /Northern Energy Co-op/);
  assert.match(html, /5\. Water, Soil &amp; Environmental Lab Test Reports/);
  assert.match(html, /WL-2026-01/);
  assert.match(html, /6\. Capital Basis Ledger/);
  assert.match(html, /Standing seam roof/);
  assert.match(html, /Original frame house built/);
  const sf = propApi.getPropertySiteFeaturesList();
  assert.equal(sf[0].xFt, 400);
  assert.equal(sf[0].radiusFt, 200);
});

check("37. Simple vs Pro UX Mode defaults simple and toggles cleanly", () => {
  assert.equal(onbApi.getUxMode(), "simple");
  assert.equal(onbApi.setUxMode("pro"), "pro");
  assert.equal(onbApi.getUxMode(), "pro");
  assert.equal(onbApi.toggleUxModeUI(), "simple");
  assert.equal(onbApi.getUxMode(), "simple");
});

check("38. 4-Step Setup Wizard applies climate/lot presets, starter buildings & checklist progress", () => {
  const created = onbApi.completeOnboardingWizard({
    name: "Birch Hollow Ranch",
    address: "750 Ridge Trail",
    owners: "Taylor Family",
    lotKey: "20ac",
    climateKey: "northern",
    buildings: ["house", "barn"]
  });
  assert.equal(created.profile.name, "Birch Hollow Ranch");
  assert.equal(created.profile.climateSnowPsf, 70);
  assert.equal(created.profile.climateFrostIn, 48);
  assert.equal(created.profile.lotWidthFt, 930);
  assert.equal(created.structures.length, 2);
  assert.equal(onbApi.shouldAutoOpenOnboarding(), false);

  const prog = onbApi.computeOnboardingProgress();
  assert.equal(prog.totalCount, 6);
  assert.ok(prog.doneCount >= 2);
});

check("39. Click-on-Land placement creates structure & siteFeature with snapped coords and rotation", () => {
  const beforeS = propApi.getPropertyStructuresList().length;
  onbApi.startMapPlacementMode({
    kind: "structure",
    template: { name: "Timber Shed", category: "Outbuildings", widthFt: 14, lengthFt: 20, constructionType: "Skid / Shelter" }
  });
  assert.equal(onbApi.rotateMapPlacement(15), 15);
  assert.equal(onbApi.rotateMapPlacement(30), 45);
  const placedStruct = onbApi.commitMapPlacementAt(220, 315);
  assert.equal(placedStruct.xFt, 220);
  assert.equal(placedStruct.yFt, 315);
  assert.equal(placedStruct.rotDeg, 45);
  assert.equal(propApi.getPropertyStructuresList().length, beforeS + 1);

  const beforeSf = propApi.getPropertySiteFeaturesList().length;
  onbApi.startMapPlacementMode({
    kind: "siteFeature",
    template: { kind: "Well / Septic / Tank", name: "Yard Hydrant", widthFt: 6, lengthFt: 6 }
  });
  const placedSf = onbApi.commitMapPlacementAt(185, 290);
  assert.equal(placedSf.xFt, 185);
  assert.equal(placedSf.yFt, 290);
  assert.equal(propApi.getPropertySiteFeaturesList().length, beforeSf + 1);
});

check("40. applyPropertySeedBundle ingests wbsPlan alongside property registries", () => {
  const ok = propApi.applyPropertySeedBundle({
    profile: { code: "MAPLE-01", name: "Maple Meadow", lotWidthFt: 400, lotDepthFt: 400 },
    structures: [{ id: "STR-01", name: "Main House", xFt: 180, yFt: 200, widthFt: 40, lengthFt: 30 }],
    wbsPlan: {
      schema_version: "2026-12-17-v1",
      wbs_zone_workbooks: [{ wbs_id: "WBS-01", structure_id: "STR-01", building_name: "Main House", zone_or_room: "Core" }],
      work_packages: [{
        project_code: "WP-50-01",
        project_title: "Service Panel Replacement",
        wbs_zone: "WBS-01",
        structure_id: "STR-01",
        zone_or_room: "Basement",
        phase_tier: "Tier 1",
        trade_discipline: "Electrical",
        upstream_prerequisites: "NONE",
        options: [{ opt_id: "OPT-A", name: "200A Swap", total_low: 3200, total_mid: 3800, total_high: 4500 }]
      }]
    }
  }, false);
  assert.equal(ok, true);
  assert.equal(wbsApi.getWbsPlanData().plan.work_packages.length, 1);
  assert.equal(wbsApi.getWbsPlanData().plan.work_packages[0].project_code, "WP-50-01");
});

check("41. Direct 3D structure transform + Undo & Full Property Bundle export round-trip", () => {
  const edited = visApi.applyDirectStructureTransform("STR-01", { xFt: 215, yFt: 240, widthFt: 44, lengthFt: 34, rotDeg: 15 }, true);
  assert.equal(edited.xFt, 215);
  assert.equal(edited.widthFt, 44);
  assert.equal(edited.rotDeg, 15);
  assert.equal(visApi.undoDirectStructureTransform(), true);
  const restored = propApi.getPropertyStructuresList().find((s) => s.id === "STR-01");
  assert.equal(restored.xFt, 180);
  assert.equal(restored.widthFt, 40);

  const bundle = propApi.buildFullPropertyExportBundle();
  assert.equal(bundle.profile.name, "Maple Meadow");
  assert.equal(bundle.structures.length, 1);
  assert.equal(bundle.wbsPlan.work_packages.length, 1);
});

check("42. Satellite 2-Point Scale Calibrator computes accurate lot dimensions & acreage", () => {
  const calc = visApi.computeCalibratedLotDimensions(2000, 1500, { x: 200, y: 300 }, { x: 700, y: 300 }, 250);
  assert.equal(calc.pxDist, 500);
  assert.equal(calc.ftPerPx, 0.5);
  assert.equal(calc.lotWidthFt, 1000);
  assert.equal(calc.lotDepthFt, 750);
  assert.equal(calc.acreage, 17.22);
  assert.equal(visApi.computeCalibratedLotDimensions(1000, 1000, { x: 10, y: 10 }, { x: 10, y: 10 }, 50), null);
});

check("43. 2D Interior Floor Plan Sketcher creates, moves & fixtures rooms", () => {
  const before = propApi.getPropertyRoomsList().length;
  const rm = visApi.createRoomFromCanvasRect("STR-01", "L1", "Sunroom Sketch", { xFt: 6, yFt: -4, widthFt: 14, lengthFt: 12 });
  assert.equal(rm.name, "Sunroom Sketch");
  assert.equal(rm.widthFt, 14);
  assert.equal(propApi.getPropertyRoomsList().length, before + 1);

  const moved = visApi.moveRoomInFloorplan(rm.id, 3, 2);
  assert.equal(moved.xFt, 9);
  assert.equal(moved.yFt, -2);

  const withFx = visApi.addFloorplanFixture(rm.id, { kind: "door", label: "Entry Door", rx: 2, ry: -5 });
  assert.equal(withFx.fixtures.length, 1);
  assert.match(withFx.notes, /Entry Door/);
});

check("44. Unified Photo, Receipt & Lab Report Intake Inbox routes records & closes gaps", () => {
  const gapRes = visApi.processIntakeSubmission({
    kind: "photo",
    structureId: "STR-01",
    gapId: "GAP-777",
    closeGap: true,
    attachmentName: "panel_photo.jpg",
    notes: "200A main panel label photographed"
  });
  assert.equal(gapRes.ok, true);
  assert.ok(fieldDocsApi.getFieldNotesList().some((n) => n.gapId === "GAP-777"));
  assert.ok(fieldDocsApi.getGapStateList().some((g) => g.gapId === "GAP-777" && g.status === "verified"));

  const recRes = visApi.processIntakeSubmission({
    kind: "receipt",
    date: "2026-12-10",
    vendor: "Country Supply Co.",
    category: "Plumbing",
    basisType: "CAPITAL_BASIS",
    amountUsd: 485,
    description: "Brass manifold & shutoff valves"
  });
  assert.equal(recRes.ok, true);
  assert.ok(wbsApi.getPropertyExpensesList().some((e) => e.vendor === "Country Supply Co." && e.amountUsd === 485));

  const labRes = visApi.processIntakeSubmission({
    kind: "lab",
    sampleType: "Well Water",
    labName: "County Lab",
    reportNumber: "LAB-88",
    overallResult: "PASS",
    analyteSummary: "Nitrate 0.3 mg/L",
    addTimeline: true
  });
  assert.equal(labRes.ok, true);
  assert.ok(utilApi.getPropertyLabTestsList().some((l) => l.reportNumber === "LAB-88"));
  assert.ok(wbsApi.getPropertyHistoryList().some((h) => /County Lab/.test(h.title)));
});

check("45. Tauri v2 signed auto-updater config, permissions & release workflow are wired cleanly", () => {
  const conf = JSON.parse(fs.readFileSync(path.join(rootDir, "src-tauri", "tauri.conf.json"), "utf8"));
  assert.equal(conf.bundle?.createUpdaterArtifacts, true);
  assert.ok(String(conf.plugins?.updater?.pubkey || "").length > 40);
  const ep = String(conf.plugins?.updater?.endpoints?.[0] || "");
  assert.match(ep, /^https:\/\/github\.com\/[^/]+\/parcelcraft\/releases\/latest\/download\/latest\.json$/);

  const cap = JSON.parse(fs.readFileSync(path.join(rootDir, "src-tauri", "capabilities", "default.json"), "utf8"));
  assert.ok(cap.permissions.includes("updater:default"));
  assert.ok(cap.permissions.includes("process:default"));
  assert.ok(fs.existsSync(path.join(rootDir, ".github", "workflows", "release.yml")));
  assert.ok(fs.existsSync(path.join(rootDir, "scripts", "build-latest-json.mjs")));
});

check("46. Native folder picker dialog capability & WebView2-safe seed picker APIs exist", () => {
  const cap = JSON.parse(fs.readFileSync(path.join(rootDir, "src-tauri", "capabilities", "default.json"), "utf8"));
  assert.ok(cap.permissions.includes("dialog:default"));
  assert.equal(typeof propApi.triggerPropertySeedFilePicker, "function");
  assert.equal(typeof propApi.browseAndOpenPropertyFolderUI, "function");
  assert.equal(typeof propApi.onPropertySeedFileSelected, "function");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.match(bridgeSrc, /window\.showDesktopToast\s*=\s*showDesktopToast/);
});

check("47. 3D architectural detail renders interior walls, windows, fixtures & polyline site features", () => {
  propApi.setPropertyStructuresList([
    {
      id: "STR-RES-9", code: "HOME", name: "Main Residence", category: "Residence",
      xFt: 100, yFt: 100, zFt: 0, widthFt: 48, lengthFt: 32, eaveFt: 10, ridgeFt: 17,
      rotDeg: 0, roofType: "gable", wallColor: "#e2e8f0", roofColor: "#334155",
      hasBasement: false, metaJson: JSON.stringify({ constructionType: "Wood Frame" })
    }
  ]);
  propApi.savePropertyRoomsList([
    {
      id: "RM-KITCH", structId: "STR-RES-9", level: "L1", name: "Kitchen",
      widthFt: 14, lengthFt: 12, xFt: -8, yFt: 0, ceilingFt: 8,
      fixtures: [
        { kind: "door", label: "DOOR", rx: 4, ry: -5 },
        { kind: "outlet", label: "OUTLET", rx: -4, ry: 3 },
        { kind: "plumbing", label: "PLUMBING", rx: 0, ry: 4 }
      ]
    }
  ], false);
  propApi.savePropertySiteFeaturesList([
    { id: "SF-DRV-1", kind: "Driveway / Access", name: "Entry Drive", widthFt: 12, points: [[10, 10], [50, 10], [80, 40]] },
    { id: "SF-FNC-1", kind: "Paddock / Fence", name: "South Fence", points: [[20, 20], [80, 20]] },
    { id: "SF-WAT-1", kind: "Buried Utility - Water", name: "Main Water", depthFt: 4, points: [[40, 40], [100, 100]] }
  ], false);

  const mb = sandbox.rebuildScene(true);
  const catParts = [...mb.catMap.values()];
  const cats = new Set(catParts.map((p) => p.cat));
  assert.ok(cats.has("INT_WALL"), "Expected INT_WALL part picks from 2D rooms");
  assert.ok(cats.has("WINDOW"), "Expected WINDOW part picks on residence exterior");
  assert.ok(cats.has("DOOR"), "Expected DOOR part picks");
  assert.ok(cats.has("ELEC"), "Expected ELEC outlet fixture part pick");
  assert.ok(cats.has("PLUMB"), "Expected PLUMB fixture part pick");
  assert.ok(cats.has("CIVIL"), "Expected CIVIL driveway polyline part pick");
  assert.ok(catParts.some((p) => p.partId === "SF::SF-WAT-1" && p.cat === "MEP"), "Expected buried water MEP pick");
});

check("48. Draw Paths on 3D Land measures LF, undoes vertices & saves polyline to siteFeatures", () => {
  assert.equal(visApi.computePolylineLengthFt([[0, 0], [30, 0], [30, 40]]), 70);
  const beforeCount = propApi.getPropertySiteFeaturesList().length;

  assert.equal(visApi.startPathDrawMode("water", "Barn Water Trench"), true);
  visApi.addPathDrawPoint(10, 10);
  visApi.addPathDrawPoint(40, 10);
  visApi.addPathDrawPoint(99, 99);
  assert.equal(visApi.undoPathDrawPoint(), true);
  visApi.addPathDrawPoint(40, 50);

  const savedFeat = visApi.finishPathDrawMode();
  assert.ok(savedFeat && savedFeat.id.startsWith("SF-PATH-"));
  assert.equal(savedFeat.points.length, 3);
  assert.match(savedFeat.dimsOrQty, /70 ft/);
  assert.equal(savedFeat.depthFt, 4);
  assert.equal(propApi.getPropertySiteFeaturesList().length, beforeCount + 1);

  assert.equal(visApi.startPathDrawMode("fence", "Temp"), true);
  visApi.addPathDrawPoint(0, 0);
  visApi.cancelPathDrawMode();
  assert.equal(visApi.finishPathDrawMode(), null);
});

check("49. Homeowner Command Center & Maintenance Calendar status, roll-forward & cashflow summary", () => {
  assert.equal(dashApi.computeMaintenanceStatus({ intervalMonths: 12, nextDueDate: "2026-10-01" }, "2026-12-01").status, "OVERDUE");
  assert.equal(dashApi.computeMaintenanceStatus({ intervalMonths: 12, nextDueDate: "2026-12-20" }, "2026-12-01").status, "DUE_SOON");
  assert.equal(dashApi.computeMaintenanceStatus({ intervalMonths: 12, nextDueDate: "2027-06-01" }, "2026-12-01").status, "UPCOMING");

  const added = dashApi.addMaintenanceTask({
    id: "MNT-CUSTOM-1",
    title: "Chimney Sweeping",
    category: "Fire Safety",
    intervalMonths: 12,
    lastDoneDate: "2025-11-01",
    nextDueDate: "2026-11-01"
  });
  assert.equal(added.title, "Chimney Sweeping");
  const completed = dashApi.completeMaintenanceTask("MNT-CUSTOM-1", "2026-12-17");
  assert.equal(completed.lastDoneDate, "2026-12-17");
  assert.equal(completed.nextDueDate, "2027-12-17");

  propApi.setActivePropertyProfile({ ...propApi.getActivePropertyProfile(), propertyTaxEst: 2400, royaltyMonthlyEst: 50 }, false);
  utilApi.addOrUpdatePropertyAccount({ serviceType: "Electric", provider: "Co-op Power", monthlyEstUsd: 150 });
  const summary = dashApi.computeHomeownerDashboardSummary("2026-12-17");
  assert.ok(summary.annualUtilityEst >= 1800);
  assert.equal(summary.annualPropertyTaxEst, 2400);
  assert.ok(summary.annualRoyaltyIncomeEst >= 600);
  assert.ok(summary.maintenance.tasks.some((t) => t.id === "MNT-CUSTOM-1"));
});

check("50. CPA Capital Basis CSV export & full bundle round-trip include maintenanceTasks", () => {
  wbsApi.addPropertyExpense({
    id: "EXP-CAP-50", date: "2026-08-12", vendor: "Valley Builders",
    category: "Roofing", basisType: "CAPITAL_BASIS", structureId: "STR-RES-9",
    amountUsd: 12500, description: "Standing seam roof upgrade"
  });
  wbsApi.addPropertyExpense({
    id: "EXP-OPX-50", date: "2026-09-04", vendor: "Local Hardware",
    category: "Repair", basisType: "REPAIR_OPEX", structureId: "STR-RES-9",
    amountUsd: 175, description: "Gate latch replacement"
  });
  const csv = dashApi.buildCpaCapitalBasisCsv();
  assert.match(csv, /CAPITAL_BASIS/);
  assert.match(csv, /REPAIR_OPEX/);
  assert.match(csv, /CAPITAL_BASIS_TOTAL/);
  assert.match(csv, /REPAIR_OPEX_TOTAL/);
  assert.match(csv, /Valley Builders/);

  const bundle = propApi.buildFullPropertyExportBundle();
  assert.equal(bundle.schema_version, "2026-12-25-v7.6.0");
  assert.ok(Array.isArray(bundle.maintenanceTasks) && bundle.maintenanceTasks.some((t) => t.id === "MNT-CUSTOM-1"));

  dashApi.deleteMaintenanceTask("MNT-CUSTOM-1");
  assert.equal(dashApi.getMaintenanceTasksList().some((t) => t.id === "MNT-CUSTOM-1"), false);
  propApi.applyPropertySeedBundle(bundle, false);
  assert.equal(dashApi.getMaintenanceTasksList().some((t) => t.id === "MNT-CUSTOM-1"), true);
});

check("51. Clickable 3D site features register in ITEMS and rebuildScene creates pickBoxes", () => {
  propApi.savePropertySiteFeaturesList([
    { id: "SF-CLICK-FENCE", kind: "Paddock / Fence", name: "East Pasture Fence", dimsOrQty: "80 LF", points: [[20, 20], [100, 20]] },
    { id: "SF-CLICK-WATER", kind: "Buried Utility - Water", name: "Well Trunk", dimsOrQty: "60 LF @ 4' depth", depthFt: 4, points: [[30, 30], [30, 90]] }
  ], false);
  const itemFence = sandbox.window.ITEMS["SF-CLICK-FENCE"];
  const itemWater = sandbox.window.ITEMS["SF-CLICK-WATER"];
  assert.ok(itemFence && itemFence.isSiteFeature === true);
  assert.equal(itemFence.name, "East Pasture Fence");
  assert.ok(itemWater && /Buried 4\.0 ft underground/.test(itemWater.elevations));

  const mb = sandbox.rebuildScene(true);
  const catParts = [...mb.catMap.values()];
  assert.ok(catParts.some((p) => p.partId === "SF::SF-CLICK-WATER"));
});

check("52. 1-Click Quick Cutaway View Presets switch Exterior, Inside & Underground states", () => {
  assert.equal(dashApi.setQuickViewPresetUI("inside"), "inside");
  assert.equal(sandbox.state.barnMode, "xray");
  assert.equal(sandbox.state.layers.xrayGround, false);

  assert.equal(dashApi.setQuickViewPresetUI("underground"), "underground");
  assert.equal(sandbox.state.barnMode, "xray");
  assert.equal(sandbox.state.layers.xrayGround, true);
  assert.equal(sandbox.state.layers.mepXray, true);

  assert.equal(dashApi.setQuickViewPresetUI("exterior"), "exterior");
  assert.equal(sandbox.state.barnMode, "solid");
  assert.equal(sandbox.state.layers.xrayGround, false);
  assert.equal(sandbox.state.layers.mepXray, false);
});

check("53. Homeowner Binder Dossier includes Sections 7 & 8 and SQLite bridge wires maintenanceTasks", () => {
  dashApi.addMaintenanceTask({
    id: "MNT-BINDER-1",
    title: "Fall Spigot Winterization",
    category: "Water & Plumbing",
    intervalMonths: 12,
    lastDoneDate: "2026-10-10",
    nextDueDate: "2027-10-10"
  });
  const html = fieldDocsApi.buildPropertyMasterDossierHtml();
  assert.match(html, /7\. Recurring Maintenance Schedule/);
  assert.match(html, /Fall Spigot Winterization/);
  assert.match(html, /8\. Site Infrastructure, Fences, Driveways &amp; Buried Utilities/);
  assert.match(html, /East Pasture Fence/);

  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.match(bridgeSrc, /save_maintenance_tasks/);
  assert.match(bridgeSrc, /load_maintenance_tasks/);
});

check("54. Plain-English UI & zero raw filename/acronym jargon in primary labels", () => {
  propApi.setPropertyStructuresList([
    { id: "STR-PLAIN-1", name: "Main House", category: "Residence", xFt: 100, yFt: 100, widthFt: 40, lengthFt: 30, eaveFt: 9, ridgeFt: 16, rotDeg: 0, hasBasement: true, basementDepthFt: 8 }
  ]);
  const it = sandbox.window.ITEMS["STR-PLAIN-1"];
  assert.equal(it.confidence, "Saved Building");
  assert.doesNotMatch(it.elevations, /FIN\.GR|T\.O\.R\.|B1/);
  assert.match(it.elevations, /Walls: 9 ft tall/);
  assert.match(it.dims, /40 ft wide × 30 ft deep/);

  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  ["Bookmarks.json", "CostBook.json", "DataGapsState.json", "NEC 220 Load Calc", "WBS Zones", "GC Audit Log", "PARAMETRIC DB"].forEach((jargon) => {
    assert.equal(html.includes(jargon), false, `Found raw technical jargon "${jargon}" in shell_template.html`);
  });
});

check("55. WCAG AA accessibility focus rings, ARIA dialogs & Large Text scale toggle", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /:focus-visible/);
  assert.match(html, /html\.text-large/);
  assert.match(html, /font-size:\s*14px/);
  ["dashboard-modal", "property-modal", "wbs-modal", "utilities-modal", "settings-modal"].forEach((mid) => {
    const rx = new RegExp(`id="${mid}"[^>]*role="dialog"[^>]*aria-modal="true"`);
    assert.match(html, rx, `Missing role="dialog" aria-modal="true" on #${mid}`);
  });
  assert.equal(onbApi.getTextScale(), "standard");
  assert.equal(onbApi.setTextScaleUI("large"), "large");
  assert.equal(onbApi.getTextScale(), "large");
  assert.equal(onbApi.setTextScaleUI("standard"), "standard");
});

check("56. High-contrast CSS tokens & plain-English dashboard/path units", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  assert.match(buildSrc, /--border:\s*#d0d5dd/);
  assert.match(buildSrc, /--border:\s*#2c323d/);
  const dashSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_dashboard.js"), "utf8");
  assert.match(dashSrc, /Yearly running cost/);
  assert.match(dashSrc, /Tracked improvements/);
  assert.doesNotMatch(dashSrc, /Routine OpEx/);
  const visSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_visual_studio.js"), "utf8");
  assert.doesNotMatch(visSrc, /LF/);
});

check("57. Unified 5-workspace shell controller switches workspaces and toggles body.ws-not-3d", () => {
  assert.equal(wsApi.getActiveWorkspace(), "3d");
  assert.equal(sandbox.document.body.classList.contains("ws-not-3d"), false);

  wsApi.setActiveWorkspace("home");
  assert.equal(wsApi.getActiveWorkspace(), "home");
  assert.equal(sandbox.document.body.classList.contains("ws-not-3d"), true);

  ["projects", "utilities", "library", "properties"].forEach((wsId) => {
    wsApi.setActiveWorkspace(wsId);
    assert.equal(wsApi.getActiveWorkspace(), wsId);
    assert.equal(sandbox.document.body.classList.contains("ws-not-3d"), true);
  });

  wsApi.setActiveWorkspace("3d");
  assert.equal(wsApi.getActiveWorkspace(), "3d");
  assert.equal(sandbox.document.body.classList.contains("ws-not-3d"), false);
});

check("58. Full-canvas .ws-page template, unified #viewport-dock, and 3-tier button design tokens", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  ["dashboard-modal", "wbs-modal", "utilities-modal", "field-docs-modal", "property-modal"].forEach((id) => {
    const rx = new RegExp(`id="${id}"[^>]*class="cmd-backdrop ws-page"`);
    assert.match(html, rx, `Expected #${id} to use .ws-page docked layout`);
  });
  assert.match(html, /id="viewport-dock"\s+class="viewport-dock"/);
  assert.match(html, /\.btn-primary/);
  assert.match(html, /\.btn-secondary/);
  assert.match(html, /\.btn-danger/);
  assert.match(html, /body\.ws-not-3d \.only-3d/);
});

check("59. Unified 8-button sidebar rail, #left-drawer .drawer-tabs & plain-English drawer titles", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const navMatch = html.match(/<nav class="icon-rail"[\s\S]*?<\/nav>/);
  assert.ok(navMatch, "Missing <nav class='icon-rail'>");
  const railButtons = navMatch[0].match(/class="rail-btn"/g) || [];
  assert.equal(railButtons.length, 8, `Expected exactly 8 top-level sidebar buttons, found ${railButtons.length}`);
  assert.match(navMatch[0], /class="rail-sep"/);

  const drawerMatch = html.match(/<div class="drawer-tabs"[\s\S]*?<\/div>/);
  assert.ok(drawerMatch, "Missing .drawer-tabs inside #left-drawer");
  ["tab-btn-explorer", "tab-btn-planner", "tab-btn-layers", "tab-btn-bookmarks", "tab-btn-photos"].forEach((id) => {
    assert.match(drawerMatch[0], new RegExp(`id="${id}"`), `Missing drawer tab #${id}`);
  });

  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");
  assert.match(uxSrc, /explorer:\s*"Buildings & Items"/);
  assert.match(uxSrc, /planner:\s*"3D Build Studio"/);
  assert.match(uxSrc, /bookmarks:\s*"Saved Camera Views"/);
  assert.match(uxSrc, /photos:\s*"3D Photo Pins"/);
  assert.match(uxSrc, /layers:\s*"Show \/ Hide Layers"/);
});

check("60. Plain-English Projects workspace labels, building names & live Simple/Pro re-render", () => {
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  assert.match(wbsSrc, /Estimated total/);
  assert.match(wbsSrc, /Left to budget/);
  assert.match(wbsSrc, /Time to save/);
  assert.match(wbsSrc, /Project status/);
  assert.match(wbsSrc, /All buildings/);
  assert.match(wbsSrc, /Show in 3D/);
  assert.match(wbsSrc, /Plan in 3D/);
  assert.doesNotMatch(wbsSrc, /Preview \(\$\{metrics\.totalCount\} Sample WPs\)/);
  assert.doesNotMatch(wbsSrc, /All Structures \(/);

  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");
  assert.match(onbSrc, /ot-lens-assembly/);
  assert.match(onbSrc, /renderWbsPortfolioModal/);
  assert.equal(onbApi.setUxMode("pro"), "pro");
  assert.equal(onbApi.setUxMode("simple"), "simple");
});

check("61. Plain-English Utilities & Library UI with zero raw filenames or internal panel codes", () => {
  const utilSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js"), "utf8");
  assert.match(utilSrc, /Left side \(odd slots\)/);
  assert.match(utilSrc, /Electrical service capacity/);
  assert.match(utilSrc, /Main breaker size/);
  assert.doesNotMatch(utilSrc, /WP-10-01/);
  assert.doesNotMatch(utilSrc, /Est\. FPE Legacy/);
  assert.doesNotMatch(utilSrc, /Property DB Live/);

  const fdocSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  const fdocUiSlice = fdocSrc.slice(fdocSrc.indexOf("function _renderFdocGapsTab"));
  assert.match(fdocUiSlice, /Add item to check/);
  assert.match(fdocUiSlice, /Add a property note or measurement/);
  assert.match(fdocUiSlice, /Saved automatically to your property folder/);
  assert.doesNotMatch(fdocUiSlice, /FieldCaptureNotes\.json/);
  assert.doesNotMatch(fdocUiSlice, /Field_Capture_Log\.md/);
});

check("62. Dynamic property-agnostic buildAssemblyLensRoots & zero hardcoded building lists", () => {
  const uxSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_object_tree.js"), "utf8");
  assert.match(uxSrc, /getPropertyStructuresList/);
  assert.match(uxSrc, /Yard, Fences & Utilities/);
  assert.equal(uxSrc.includes("Bldgs 1–7 & Shelter"), false, "Found legacy Bldgs 1–7 string");
  assert.equal(uxSrc.includes("Building 1 — 48'×192' South Pole Barn"), false, "Found legacy South Pole Barn string");
  assert.equal(uxSrc.includes("STR-01 Main House & Attached Garage"), false, "Found legacy STR-01 string");
});

check("63. Collapsible guided .pc-form-card system across Projects, Utilities & Library", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /\.pc-form-card/);
  assert.match(html, /\.pc-form-summary/);
  assert.match(html, /\.pc-form-grid/);
  assert.match(html, /\.pc-field/);

  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  assert.match(wbsSrc, /<details class="pc-form-card wbs-exp-form">/);
  assert.match(wbsSrc, /<details class="pc-form-card wbs-hist-form">/);

  const utilSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js"), "utf8");
  assert.match(utilSrc, /<details class="pc-form-card util-add-panel-form">/);
  assert.match(utilSrc, /<details class="pc-form-card util-add-water-form">/);
  assert.match(utilSrc, /<details class="pc-form-card util-acct-form">/);
  assert.match(utilSrc, /<details class="pc-form-card util-lab-form">/);

  const fdocSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  assert.match(fdocSrc, /<details class="pc-form-card fdoc-add-gap-form"/);
});

check("64. Plain-English Projects secondary tabs & deduplicated Draw Paths card in Properties", () => {
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  assert.match(wbsSrc, /Monthly savings plan/);
  assert.match(wbsSrc, /Home improvements \(tax basis\)/);
  assert.match(wbsSrc, /setWbsGroupByUI\('building'\)/);
  assert.match(wbsSrc, /Add a receipt/);

  const propSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  const drawPathHits = (propSrc.match(/Draw lines on your land/g) || []).length;
  assert.equal(drawPathHits, 1, `Expected 1 Draw Paths card in Property Manager, found ${drawPathHits}`);
});

check("65. Plain-English 3D Layers/Renovate drawer & Right Inspector labels", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /Buildings &amp; Cutaway/);
  assert.match(html, /Pull Layers Apart/);
  assert.match(html, /Design Option Actions/);
  assert.match(html, /Your Current Property Is Protected/);

  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");
  assert.match(uxSrc, /Pull Building Layers Apart \(X\)/);
  assert.match(uxSrc, /See Through Walls &amp; Layers/);
  assert.match(uxSrc, /Items to Double-Check/);
});

check("66. Cross-workspace focusItemIn3DWorkspace switches to 3D, resolves fallback IDs & wires all pages", () => {
  wsApi.setActiveWorkspace("projects");
  assert.equal(wsApi.getActiveWorkspace(), "projects");

  const res = wsApi.focusItemIn3DWorkspace("STR-RES-1", { inspectorTab: "mep" });
  assert.equal(res.workspace, "3d");
  assert.equal(res.inspectorTab, "mep");
  assert.ok(res.resolvedId, "Expected resolvedId for fallback structure");
  assert.equal(wsApi.getActiveWorkspace(), "3d");
  assert.equal(sandbox.document.body.classList.contains("ws-not-3d"), false);

  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const utilSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js"), "utf8");
  const fdocSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  const propSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  assert.match(wbsSrc, /focusItemIn3DWorkspace/);
  assert.match(utilSrc, /focusItemIn3DWorkspace/);
  assert.match(fdocSrc, /focusItemIn3DWorkspace/);
  assert.match(propSrc, /focusItemIn3DWorkspace/);
  assert.doesNotMatch(propSrc, />Fly 3D</);
});

check("67. Plain-English Help Guides reflect v4.x 5-workspace shell without legacy jargon", () => {
  const gSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_guides_coach.js"), "utf8");
  assert.equal(gSrc.includes("SQLite parcelcraft.db"), false, "Found legacy SQLite parcelcraft.db in guides");
  assert.equal(gSrc.includes("Work-Package Plan"), false, "Found legacy Work-Package Plan in guides");
  assert.equal(gSrc.includes("Google Drive Photo Vault"), false, "Found legacy Drive Photo Vault in guides");
  assert.equal(gSrc.includes("+ Open in 3D Studio"), false, "Found legacy + Open in 3D Studio in guides");
  assert.match(gSrc, /Open projects/);
  assert.match(gSrc, /Open documents|Open library/);
});

check("68. Remaining pop-up tool dialogs use .ws-title and .btn-primary/.btn-secondary hierarchy", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  ["Compare plans", "Project roadmap", "Project checks", "Shopping list", "Inspection checklist"].forEach((title) => {
    assert.match(html, new RegExp(`<div class="ws-title">${title}</div>`), `Expected .ws-title for "${title}"`);
  });
  assert.match(html, /id="btn-save-settings"[^>]*class="btn-primary"/);
});

check("69. Welcome Setup Wizard uses .btn-primary/.btn-secondary, v4.x navigation tips & plain-English buildings", () => {
  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");
  assert.match(onbSrc, /Set up my property/);
  assert.match(onbSrc, /Loads immediately after selecting your saved \.json file/);
  assert.match(onbSrc, /Create property/);
  assert.match(onbSrc, /class="btn-primary"/);
  assert.match(onbSrc, /class="btn-secondary"/);
  assert.equal(onbSrc.includes("Click <strong>My Land</strong> (top left)"), false, "Found legacy My Land tip in wizard");

  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /Set up your property/);
});

check("70. Home Dashboard renders Setup Progress strip, collapsible maintenance form & plain-English cost summary", () => {
  const dashSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_dashboard.js"), "utf8");
  assert.match(dashSrc, /<details class="pc-form-card dash-mnt-form">/);
  assert.match(dashSrc, /Maintenance reminders/);
  assert.match(dashSrc, /Yearly costs and tax summary/);
  assert.match(dashSrc, /computeOnboardingProgress/);
  assert.match(dashSrc, /Show in 3D/);
  assert.doesNotMatch(dashSrc, /Bldgs/);
});

check("71. Compact-window 1024px responsiveness rules protect top-bar & Projects KPI bar", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /@media \(max-width: 1180px\)/);
  assert.match(html, /\.ws-crumb, \.ws-sub(?:, \.save-pill)? \{ display: none !important; \}/);
  assert.match(html, /\.brand-pill \{ max-width: 1(?:06|12)px/);
  assert.match(html, /id="wbs-kpi-bar" style="flex:1 1 360px; min-width:0;"/);
});

check("72. Print-ready @page pagination, header repeat & framed panel card in printable exports", () => {
  const dossierHtml = fieldDocsApi.buildPropertyMasterDossierHtml();
  assert.match(dossierHtml, /@page \{ size: letter; margin: 0\.6in; \}/);
  assert.match(dossierHtml, /display: table-header-group/);
  assert.match(dossierHtml, /class="print-footer"/);
  assert.match(dossierHtml, /Generated by ParcelCraft/);

  const panelMap = utilApi.getMergedPanelCircuits();
  const firstPanel = panelMap.values().next().value;
  const panelHtml = utilApi.buildPrintablePanelDirectoryHtml(firstPanel);
  assert.match(panelHtml, /@page \{ size: letter; margin: 0\.5in; \}/);
  assert.match(panelHtml, /class="panel-card"/);
  assert.match(panelHtml, /Left Breaker/);
  assert.match(panelHtml, /Turn off the main breaker/);
});

check("73. Workspace consolidation docks 7 secondary popups into Projects & Systems tabs", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const wsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_workspace_shell.js"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const utilSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js"), "utf8");
  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");

  assert.match(html, /id="wbs-tab-shopping"/);
  assert.match(html, /id="wbs-tab-tools"/);
  assert.match(html, /id="util-tab-equipment"/);
  assert.match(wsSrc, /function dockModalIntoHost\(/);
  assert.match(wsSrc, /function restoreDockedPanels\(/);
  assert.match(wbsSrc, /restoreDockedPanels\(\)/);
  assert.match(utilSrc, /restoreDockedPanels\(\)/);
  ["shopping-modal", "costbook-modal", "roadmap-modal", "scenario-compare-modal", "preflight-modal", "checklist-modal"].forEach((id) => {
    assert.ok(wbsSrc.includes(`dockModalIntoHost("${id}"`), `Expected ${id} docked in Projects`);
  });
  assert.ok(utilSrc.includes('dockModalIntoHost("equip-modal"'), "Expected equip-modal docked in Systems");
  assert.match(uxSrc, /setUtilitiesTab\("equipment"\)/);
  assert.match(uxSrc, /setWbsPortfolioTab\("shopping", "costbook"\)/);
});

check("74. Plain-language labels, High-Contrast theme, aria-live regions & modal focus trap", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const wsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_workspace_shell.js"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");

  assert.match(html, /id="lens-bim"[^>]*>Structure</);
  assert.match(html, /id="lens-photo"[^>]*>Realistic</);
  assert.match(html, /id="btn-mep-xray"[^>]*>X-Ray</);
  assert.match(html, /id="ot-lens-similar"[^>]*>Parts</);
  assert.match(html, /id="cam-plan"[^>]*>Top view</);
  assert.match(html, /id="tab-btn-planner"[^>]*>Build</);
  assert.match(html, /id="gis-legend-title"[^>]*>Map Overlay</);
  assert.match(html, /value="high-contrast">High contrast</);
  assert.match(html, /id="a11y-live-region"[^>]*role="status" aria-live="polite"/);
  assert.match(html, /id="a11y-alert-region"[^>]*role="alert" aria-live="assertive"/);
  assert.match(html, /id="desktop-toast"[^>]*role="status" aria-live="polite"/);
  assert.match(wsSrc, /function announceStatus\(/);
  assert.match(wsSrc, /function activateModalFocusTrap\(/);
  assert.match(wsSrc, /function releaseModalFocusTrap\(/);
  assert.match(bridgeSrc, /high-contrast/);
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  assert.match(distHtml, /html\.high-contrast\s*\{/);
});

check("75. Backup manager UI, auto-safety snapshots & persistent save-state pill", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const pmSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");

  assert.match(html, /id="save-state-pill"[^>]*data-state="saved"/);
  assert.match(html, /id="set-backup-list"/);
  assert.match(html, /id="btn-refresh-backups"/);
  assert.match(bridgeSrc, /window\.setSaveStateIndicator\s*=/);
  assert.match(bridgeSrc, /window\.refreshWorkspaceBackupsUI\s*=/);
  assert.match(bridgeSrc, /window\.restoreWorkspaceBackupUI\s*=/);
  assert.match(bridgeSrc, /window\.createAutoSafetyBackup\s*=/);
  assert.match(bridgeSrc, /list_workspace_backups/);
  assert.match(bridgeSrc, /restore_workspace_backup/);
  assert.match(pmSrc, /createAutoSafetyBackup\("pre-delete"\)/);
  assert.match(pmSrc, /createAutoSafetyBackup\("pre-import"\)/);
  assert.doesNotMatch(bridgeSrc, /\b(alert|confirm|prompt)\s*\(/);
});

check("76. 3D trade authoring polish: cursor readout pill, plain-English nudge, step picker & rotate", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");

  assert.match(html, /id="build-measure-pill"/);
  assert.match(uxSrc, /function formatBuildCursorMeasurement\(/);
  assert.match(uxSrc, /function setProposedNudgeStepFt\(/);
  assert.match(uxSrc, /function nudgeSelectedProposedByStep\(/);
  assert.match(uxSrc, /function rotateSelectedProposed\(/);
  assert.match(uxSrc, /function startMoveProposedElement3D\(/);
  assert.match(uxSrc, /&larr; Left/);
  assert.match(uxSrc, /&rarr; Right/);
  assert.match(uxSrc, /&#9650; Up/);
  assert.match(uxSrc, /&#9660; Down/);
  assert.match(uxSrc, /&#8634; -90&deg;/);
  assert.match(uxSrc, /Move in 3D/);
  assert.doesNotMatch(uxSrc, /W \+0\.5'/);
  assert.doesNotMatch(uxSrc, /N \+0\.5'/);
  assert.doesNotMatch(uxSrc, /Z \+0\.5'/);

  // Verify cursor measurement formatting directly via vm snippet
  const fnMatch = uxSrc.match(/function formatBuildCursorMeasurement\([\s\S]*?\n\}/);
  assert.ok(fnMatch, "Expected formatBuildCursorMeasurement function body");
  const fmt = new Function(`${fnMatch[0]}; return formatBuildCursorMeasurement;`)();
  assert.equal(fmt({ id: "device", mode: "point1", label: "Outlet" }, [], [10, 20, 4], 4, null), "Outlet · Elev 4.0 ft · Click to place");
  assert.match(fmt({ id: "stud_wall", mode: "line2", label: "Stud Wall" }, [[0, 0, 0]], [10, 0, 0], 0, { unitCostLf: 0 }), /Length 10\.0 ft · Elev 0\.0 ft/);
  assert.match(fmt({ id: "platform", mode: "rect2", label: "Joist Deck" }, [[0, 0, 0]], [10, 12, 0], 0, { unitCostSf: 0 }), /10\.0 ft × 12\.0 ft \(120 sq ft\)/);
});

check("77. 2-level OOUX workspace consolidation routes engcad, floorplan, sat-cal & intake directly to canonical noun tabs", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");
  const pmSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  const fdSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  const vsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_visual_studio.js"), "utf8");
  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");

  assert.match(html, /id="prop-tab-rooms"/);
  assert.match(html, /id="prop-tab-land"/);
  assert.match(html, /id="fdoc-tab-photos"/);
  assert.match(html, /id="fdoc-tab-docs"/);
  assert.match(html, /id="btn-guard-garage" onclick="openFirstEditableScenarioUI\(\)"/);
  assert.doesNotMatch(html, /selectScenarioById\('PRJ-2026-06'\)/);
  assert.match(uxSrc, /function openFirstEditableScenarioUI\(/);
  assert.match(engSrc, /function renderEngCadSection\(/);
  assert.match(wbsSrc, /renderEngCadSection\("cad"/);
  assert.match(wbsSrc, /renderEngCadSection\("gantt"/);
  assert.match(wbsSrc, /renderEngCadSection\("bids"/);
  assert.match(pmSrc, /restoreDockedPanels\(\)/);
  assert.ok(pmSrc.includes('dockModalIntoHost("floorplan-modal"'));
  assert.ok(pmSrc.includes('dockModalIntoHost("sat-cal-modal"'));
  assert.match(fdSrc, /restoreDockedPanels\(\)/);
  assert.match(vsSrc, /setPropertyHubTab\("land", "satcal"\)/);
  assert.match(vsSrc, /setPropertyHubTab\("rooms", "sketch"\)/);
  assert.match(vsSrc, /function prepareFloorplanSketcherForDock\(/);
  assert.match(vsSrc, /function prepareSatCalibratorForDock\(/);
});

check("78. Cohesive visual design tokens & uniform crisp SVG icons on workspace tabs", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /--radius-md:\s*6px/);
  assert.match(html, /\.pc-ico\s*\{/);
  assert.match(html, /\.pc-empty-state\s*\{/);
  ["wbs-tab-packages", "wbs-tab-schedule", "wbs-tab-tools", "wbs-tab-bids", "wbs-tab-shopping", "wbs-tab-cashflow", "util-tab-panels", "util-tab-equipment", "util-tab-calculators", "fdoc-tab-photos", "fdoc-tab-docs", "fdoc-tab-gaps", "prop-tab-profile", "prop-tab-land", "engcad-tab-cad"].forEach((id) => {
    const rx = new RegExp(`id="${id}"[\\s\\S]{0,180}<svg class="pc-ico"`);
    assert.match(html, rx, `Expected crisp SVG icon on tab #${id}`);
  });
});

check("79. Security hardening validates external rich pack (JSON-only, zero new Function) & blocks executable open/export in Rust", () => {
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  assert.doesNotMatch(bridgeSrc, /new\s+Function\s*\(/, "tauri_desktop_bridge.js must never execute dynamic code via new Function()");
  assert.match(bridgeSrc, /function validateExternalRichPackSource\(/);
  const blockStart = bridgeSrc.indexOf("const RICH_PACK_ALLOWED_TOP_KEYS");
  const blockEnd = bridgeSrc.indexOf("window.__validateExternalRichPackSource = validateExternalRichPackSource;");
  assert.ok(blockStart > 0 && blockEnd > blockStart, "Expected JSON-only rich pack validator block");
  const validate = new Function(`${bridgeSrc.slice(blockStart, blockEnd)}; return validateExternalRichPackSource;`)();
  assert.equal(validate('{"schemaVersion":"1.0","structures":[]}').ok, true);
  assert.equal(validate("window.__parcelCraftActiveRichPack = { structures: [] };").ok, false);
  assert.equal(validate("window.__TAURI_INTERNALS__.invoke('x'); __parcelCraftActiveRichPack={};").ok, false);
  assert.equal(validate("fetch('https://evil.test'); __parcelCraftActiveRichPack={};").ok, false);
  assert.equal(validate("eval('1+1'); __parcelCraftActiveRichPack={};").ok, false);
  assert.equal(validate('{"__parcelCraftLegacyScriptPack":true}').reason, "legacy_script_disabled");
  assert.equal(validate("console.log('no marker');").ok, false);

  assert.match(libSrc, /pub fn is_safe_open_file_ext\(/);
  assert.match(libSrc, /pub fn is_forbidden_export_ext\(/);
  assert.match(libSrc, /MAX_EXPORT_TEXT_BYTES/);
  assert.doesNotMatch(libSrc, /Command::new\("cmd"\)\.args\(\["\/C", "start"/);
  assert.match(libSrc, /fn open_workspace_file[\s\S]{0,360}Command::new\("explorer"\)/);
});

check("80. Global Undo/Redo manager & inline toast Undo recovery wired across delete flows", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const undoSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_history_undo.js"), "utf8");
  assert.match(html, /id="desktop-toast-undo"/);
  assert.match(bridgeSrc, /desktop-toast-undo/);
  assert.match(bridgeSrc, /opts\.onUndo/);

  const sandbox = { console, Date };
  vm.runInNewContext(undoSrc, sandbox);
  let val = "saved";
  sandbox.pushGlobalUndo({
    label: "Test Receipt",
    silent: true,
    undo: () => { val = "restored"; },
    redo: () => { val = "deleted"; }
  });
  assert.equal(sandbox.canUndoGlobal(), true);
  assert.equal(sandbox.undoGlobalAction(), true);
  assert.equal(val, "restored");
  assert.equal(sandbox.canRedoGlobal(), true);
  assert.equal(sandbox.redoGlobalAction(), true);
  assert.equal(val, "deleted");

  [
    "parcelcraft_wbs_portfolio.js",
    "parcelcraft_property_manager.js",
    "parcelcraft_dashboard.js",
    "parcelcraft_utilities_studio.js",
    "parcelcraft_field_docs.js",
    "parcelcraft_equipment_search.js"
  ].forEach((f) => {
    const src = fs.readFileSync(path.join(rootDir, "app-src", f), "utf8");
    assert.match(src, /pushGlobalUndo\(/, `Expected pushGlobalUndo in ${f}`);
  });
});

check("81. Plain-language Pro Mode labels & Why-This-Matters micro-hints", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");
  const pmSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  assert.match(onbSrc, /"lens-bim":\s*isSimple\s*\?\s*"Model"\s*:\s*"Structure"/);
  assert.match(onbSrc, /"lens-photo":\s*"Realistic"/);
  assert.match(onbSrc, /"btn-mep-xray":\s*isSimple\s*\?\s*"Pipes & Wires"\s*:\s*"X-Ray"/);
  assert.match(onbSrc, /"btn-inspector-toggle":\s*"Details"/);
  assert.match(html, /\.pc-hint-dot\s*\{/);
  assert.match(html, /for="set-contingency">Contingency \(%\)<\/label><p class="pc-set-desc">/);
  assert.match(html, /for="set-default-labor-rate">Your hourly rate \(\$\/hr\)<\/label><p class="pc-set-desc">/);
  assert.match(pmSrc, /Snow load \(lbs\/sq ft\)<span class="pc-hint-dot"/);
  assert.match(pmSrc, /Frost depth \(in(?:ches)?\)<span class="pc-hint-dot"/);
});

check("82. Interactive on-screen Spotlight Walkthrough targets real DOM IDs & steps cleanly", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const guidesSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_guides_coach.js"), "utf8");
  assert.match(html, /id="pc-spotlight-ring"/);
  assert.match(html, /id="pc-spotlight-card"/);
  assert.match(html, /id="btn-start-spotlight"/);

  const stepsMatch = guidesSrc.match(/const SPOTLIGHT_TOUR_STEPS = \[[\s\S]*?\];/);
  assert.ok(stepsMatch, "Expected SPOTLIGHT_TOUR_STEPS array");
  const steps = new Function(`${stepsMatch[0]}; return SPOTLIGHT_TOUR_STEPS;`)();
  assert.equal(steps.length, 6);
  steps.forEach((st) => {
    assert.ok(html.includes(`id="${st.targetId}"`), `Spotlight target #${st.targetId} missing in shell_template.html`);
  });
});

check("83. 2D Floor Plan Studio upgrade: L2/Attic, window tool, room-edge snap & corner resize", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const vsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_visual_studio.js"), "utf8");
  assert.match(html, /value="L2">Second Floor \(L2\)/);
  assert.match(html, /value="ATTIC">Attic \/ Loft/);
  assert.match(html, /id="fp-tool-window"/);
  assert.match(html, /id="fp-dim-readout"/);
  assert.match(vsSrc, /function snapFloorplanPtToRooms\(/);
  assert.match(vsSrc, /function resizeRoomCornerInFloorplan\(/);
  assert.match(vsSrc, /pushGlobalUndo\(/);

  const snapMatch = vsSrc.match(/function snapFloorplanPtToRooms\([\s\S]*?\n\}/);
  assert.ok(snapMatch, "Expected snapFloorplanPtToRooms function");
  const snapFn = new Function(`${snapMatch[0]}; return snapFloorplanPtToRooms;`)();
  const res = snapFn({ fx: 4.5, fy: 0.3 }, [{ id: "R1", xFt: 0, yFt: 0, widthFt: 10, lengthFt: 10 }], null, 40, 30, 0.75);
  assert.equal(res.snappedX, true);
  assert.equal(res.fx, 5);
});

check("84. 3D magnetic wall-surface snap & live clash warning hints on trade placements", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");
  assert.match(html, /id="bparam-wallsnap"/);
  assert.match(uxSrc, /function snapPointToNearestWallSurface\(/);
  assert.match(uxSrc, /function evaluateLiveProposedClashHint\(/);

  const snapMatch = uxSrc.match(/function snapPointToNearestWallSurface\([\s\S]*?\n\}/);
  assert.ok(snapMatch);
  const snapWall = new Function(`${snapMatch[0]}; return snapPointToNearestWallSurface;`)();
  const ws = snapWall([5, 1.2, 4], { elements: [{ id: "W1", tool: "stud_wall", name: "East Wall", pts: [[0, 0, 0], [10, 0, 0]] }] }, [], 2.0);
  assert.equal(ws.snapped, true);
  assert.equal(ws.pt[0], 5);
  assert.equal(ws.pt[1], 0);
  assert.equal(ws.wallAngleDeg, 0);

  const distMatch = uxSrc.match(/function _distPtToSeg2D\([\s\S]*?\n\}/);
  const clashMatch = uxSrc.match(/function evaluateLiveProposedClashHint\([\s\S]*?\n\}/);
  const checkClash = new Function(`${distMatch[0]}; ${clashMatch[0]}; return evaluateLiveProposedClashHint;`)();
  const sc = { elements: [
    { id: "D1", tool: "opening", pts: [[5, 0, 0]], z0: 0, z1: 7 },
    { id: "P1", tool: "panel", pts: [[12, 0, 4]], z0: 4, z1: 6 }
  ] };
  assert.equal(checkClash("device", [[5.5, 0, 3]], 3, sc).level, "warn");
  assert.equal(checkClash("plumb_fix", [[12.5, 0, 3]], 3, sc).level, "error");
  assert.equal(checkClash("device", [[25, 10, 4]], 4, sc), null);
});

check("85. Right-click 3D context menu exists with Escape dismissal & drag guard", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const uxSrc = [
    "parcelcraft_ux_controller.js",
    "parcelcraft_inspector.js",
    "parcelcraft_scenario_ui.js",
    "parcelcraft_viewport_input.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ].map((f) => fs.readFileSync(path.join(rootDir, "app-src", f), "utf8")).join("\n");
  assert.match(html, /id="ctx-menu-3d"[^>]*role="menu"/);
  assert.match(html, /\.ctx-menu-3d\s*\{/);
  assert.match(uxSrc, /function open3dContextMenu\(/);
  assert.match(uxSrc, /function close3dContextMenu\(/);
  assert.match(uxSrc, /_lastRightDragMoved/);
  assert.match(uxSrc, /if \(e\.key === "Escape"\) close3dContextMenu\(\)/);
});

check("86. Modular 3D overlays: non-overlapping label decluttering & boundary stakes", () => {
  const ovSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_3d_overlays.js"), "utf8");
  const uxSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_webgl_renderer.js"), "utf8");
  const sandbox = {};
  vm.runInNewContext(ovSrc, sandbox);
  const placed = sandbox.placeNonOverlappingLabelRect(100, 100, 80, 22, [{ x: 96, y: 98, w: 80, h: 22 }], false, 720);
  assert.equal(placed.placed, true);
  assert.equal(placed.nudged, true);
  assert.notEqual(placed.y, 100);
  assert.match(uxSrc, /placeNonOverlappingLabelRect\(/);
  assert.match(uxSrc, /drawPropertyBoundaryStakesHUD\(/);
  assert.match(uxSrc, /high-contrast/);
});

check("87. Drag-and-drop photo intake overlay & Before/After comparison slider", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  const fdSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  assert.match(html, /id="pc-drop-overlay"/);
  assert.match(html, /id="fdoc-tab-photos"/);
  assert.match(fdSrc, /setFdocPhotosModeUI\('compare'\)/);
  assert.match(fdSrc, /renderBeforeAfterCompareHtml\(\)/);
  const sandbox = { console, Date, encodeURIComponent };
  vm.runInNewContext(mcSrc, sandbox);
  const baHtml = sandbox.renderBeforeAfterCompareHtml();
  assert.match(baHtml, /id="ba-split-slider"/);
  assert.match(baHtml, /clip-path:inset\(/);
  assert.equal(typeof sandbox.handleDroppedFiles, "function");
});

check("88. Contractor Scope-of-Work Bid Packet HTML & Accept-Bid workflow", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");
  assert.match(html, /id="btn-wbs-bid-packet"/);
  assert.match(engSrc, /acceptContractorQuoteToBudget\(/);
  assert.match(engSrc, /exportContractorBidPacketHtml\(/);

  const sandbox = { console, Date, encodeURIComponent };
  vm.runInNewContext(mcSrc, sandbox);
  const pkt = sandbox.buildContractorBidPacketHtml({
    profile: { name: "Oak Meadow", address: "500 Oak Ln", parcelId: "12-34-56", climateSnowPsf: 45, climateFrostIn: 42 },
    plan: { work_packages: [{ project_code: "WP-01", project_title: "Garage Panel Upgrade", building_name: "Garage", trade_discipline: "Electrical", options: [{ total_mid: 3200 }] }] }
  });
  assert.match(pkt, /@page \{ size: letter; margin: 0\.6in; \}/);
  assert.match(pkt, /Contractor Scope-of-Work/);
  assert.match(pkt, /45 lbs\/sq ft/);
  assert.match(pkt, /42 inches/);
  assert.match(pkt, /Contractor Signature/);
  assert.match(pkt, /no-print/);
  assert.doesNotMatch(pkt, /Owner Est\.|Est\. Material|\$3,200|500 Oak Ln|12-34-56/, "Bid packet must omit private owner budgets and parcel identifiers by default");

  const pktOptIn = sandbox.buildContractorBidPacketHtml({
    includeOwnerBudget: true,
    includeSensitiveParcelInfo: true,
    profile: { name: "Oak Meadow", address: "500 Oak Ln", parcelId: "12-34-56", climateSnowPsf: 45, climateFrostIn: 42 },
    plan: { work_packages: [{ project_code: "WP-01", project_title: "Garage Panel Upgrade", building_name: "Garage", trade_discipline: "Electrical", options: [{ total_mid: 3200 }] }] }
  });
  assert.match(pktOptIn, /Owner Est\./);
  assert.match(pktOptIn, /\$3,200/);
  assert.match(pktOptIn, /500 Oak Ln/);
  assert.match(pktOptIn, /12-34-56/);
});

check("89. Rust EXIF date parser & modular build-web.mjs architecture", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  assert.ok(buildSrc.includes('"parcelcraft_history_undo.js"'));
  assert.ok(buildSrc.includes('"parcelcraft_3d_overlays.js"'));
  assert.ok(buildSrc.includes('"parcelcraft_media_contractor.js"'));
  assert.match(libSrc, /pub fn extract_jpeg_exif_date_taken\(/);
  assert.match(libSrc, /pub date_taken: Option<String>/);
});

check("90. Monolith modularization splits ux_controller into 4 focused modules under 320 KB", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const mods = [
    "parcelcraft_object_tree.js",
    "parcelcraft_clash_verify.js",
    "parcelcraft_equipment_search.js",
    "parcelcraft_scenario_tools.js"
  ];
  mods.forEach((m) => {
    const p = path.join(rootDir, "app-src", m);
    assert.ok(fs.existsSync(p), `Missing extracted module ${m}`);
    assert.ok(buildSrc.includes(`"${m}"`), `build-web.mjs missing ${m}`);
  });
  const uxSizeKb = fs.statSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js")).size / 1024;
  assert.ok(uxSizeKb < 320, `Expected parcelcraft_ux_controller.js < 320 KB, got ${uxSizeKb.toFixed(1)} KB`);
});

check("91. SQLite scalability PRAGMAs, performance indexes & workspace health command", () => {
  const dbSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "db.rs"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  assert.match(dbSrc, /PRAGMA busy_timeout=5000;/);
  assert.match(dbSrc, /PRAGMA synchronous=NORMAL;/);
  assert.match(dbSrc, /PRAGMA cache_size=-16000;/);
  assert.match(dbSrc, /idx_kv_collections_ns_updated/);
  assert.match(dbSrc, /idx_structures_name/);
  assert.match(dbSrc, /idx_scenarios_updated/);
  assert.match(dbSrc, /pub fn get_property_db_health\(/);
  assert.match(libSrc, /fn get_workspace_health\(/);
});

check("92. In-app Database & Performance Health panel and guarded render stats", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const uxSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_webgl_renderer.js"), "utf8");
  assert.match(html, /id="set-health-badge"/);
  assert.match(html, /id="set-health-summary"/);
  assert.match(html, /id="btn-run-health-check"/);
  assert.match(bridgeSrc, /window\.refreshWorkspaceHealthUI\s*=/);
  assert.match(uxSrc, /function getParcelCraftDiagnostics\(/);
  assert.match(uxSrc, /__pcRenderStats\.renderErrors/);
});

check("93. Automated daily backups, retention pruning UI & Rust commands", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const dbSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "db.rs"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  assert.match(html, /id="set-backup-retention"/);
  assert.match(html, /id="btn-prune-backups"/);
  assert.match(bridgeSrc, /window\.pruneWorkspaceBackupsUI\s*=/);
  assert.match(bridgeSrc, /ensure_daily_auto_backup/);
  assert.match(bridgeSrc, /prune_workspace_backups/);
  assert.match(dbSrc, /pub fn prune_old_db_backups\(/);
  assert.match(dbSrc, /pub fn maybe_run_daily_auto_backup\(/);
  assert.match(libSrc, /pub backup_retention: usize/);
  assert.match(libSrc, /fn ensure_daily_auto_backup\(/);
  assert.match(libSrc, /fn prune_workspace_backups\(/);
});

check("94. Chronological EXIF Photo Timeline groups by month & filters cleanly", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  const fdSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  assert.match(html, /id="fdoc-tab-photos"/);
  assert.match(fdSrc, /setFdocPhotosModeUI\('timeline'\)/);
  assert.match(fdSrc, /renderPhotoTimelineHtml\(\)/);
  const sandbox = { console, Date, encodeURIComponent, Map, Set };
  vm.runInNewContext(mcSrc, sandbox);
  const groups = sandbox.groupPhotosByExifMonth([
    { fileName: "july.jpg", category: "Exterior", dateTaken: "2026-07-10" },
    { fileName: "aug.jpg", category: "Exterior", dateTaken: "2026-08-22" },
    { fileName: "nodate.jpg", category: "Interior" }
  ], { year: "ALL", category: "ALL", query: "" });
  assert.equal(groups.length, 3);
  assert.equal(groups[0].monthKey, "2026-08");
  assert.equal(groups[1].monthKey, "2026-07");
  assert.equal(groups[2].monthKey, "Undated");
  const flt = sandbox.groupPhotosByExifMonth([
    { fileName: "july.jpg", category: "Exterior", dateTaken: "2026-07-10" },
    { fileName: "panel.jpg", category: "Electrical", dateTaken: "2026-08-22" }
  ], { year: "2026", category: "Electrical", query: "panel" });
  assert.equal(flt.length, 1);
  assert.equal(flt[0].items[0].fileName, "panel.jpg");
});

check("95. WebGL renderer split keeps ux_controller under 220 KB in strict load order", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const glIdx = buildSrc.indexOf('"parcelcraft_webgl_renderer.js"');
  const uxIdx = buildSrc.indexOf('"parcelcraft_ux_controller.js"');
  assert.ok(glIdx > 0 && uxIdx > glIdx, "Expected parcelcraft_webgl_renderer.js right before parcelcraft_ux_controller.js");
  const uxSizeKb = fs.statSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js")).size / 1024;
  assert.ok(uxSizeKb < 220, `Expected parcelcraft_ux_controller.js < 220 KB, got ${uxSizeKb.toFixed(1)} KB`);
});

check("96. Backup restore preview & diff commands, HTML panel & formatter", () => {
  const dbSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "db.rs"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.match(dbSrc, /pub struct BackupDiffSummary/);
  assert.match(dbSrc, /pub fn inspect_property_db_backup_diff\(/);
  assert.match(libSrc, /fn preview_workspace_backup_diff\(/);
  assert.match(html, /id="set-backup-diff-preview"/);
  assert.match(bridgeSrc, /window\.formatBackupDiffSummaryHtml\s*=/);
  assert.match(bridgeSrc, /window\.previewWorkspaceBackupDiffUI\s*=/);
  assert.match(bridgeSrc, /preview_workspace_backup_diff/);
  const fnMatch = bridgeSrc.match(/window\.formatBackupDiffSummaryHtml\s*=\s*(function\s*\(diff\)\s*\{[\s\S]*?\n  \});/);
  assert.ok(fnMatch, "Expected formatBackupDiffSummaryHtml definition");
  const helper = vm.runInNewContext(
    `const _escBackupHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
     const _formatBackupBytes = (b) => Math.round(Number(b || 0) / 1024) + " KB";
     (${fnMatch[1]})`,
    {}
  );
  const out = helper({
    filename: "parcelcraft_auto_123.db",
    backupSizeBytes: 81920,
    integrityOk: true,
    backupProfileName: "Original Lot",
    liveProfileName: "Updated Lot",
    backupStructures: 3, liveStructures: 2, deltaStructures: 1,
    backupScenarios: 2, liveScenarios: 4, deltaScenarios: -2,
    backupRooms: 5, liveRooms: 5, deltaRooms: 0,
    backupRecords: 12, liveRecords: 10, deltaRecords: 2
  });
  assert.match(out, /Integrity OK/);
  assert.match(out, /Original Lot/);
  assert.match(out, /\+1/);
  assert.match(out, /-2/);
  assert.match(out, /No change/);
  assert.match(out, /Safety Copy/);
});

check("97. Photo Timeline lightbox navigation & batch tagging update filters cleanly", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  assert.match(html, /id="pt-lightbox-modal"/);
  assert.match(html, /id="pt-lb-title"/);
  assert.match(html, /id="pt-lb-visual"/);
  assert.match(html, /id="pt-lb-details"/);

  const els = {
    "pt-lightbox-modal": { style: { display: "none" } },
    "pt-lb-title": { textContent: "" },
    "pt-lb-meta": { textContent: "" },
    "pt-lb-visual": { innerHTML: "" },
    "pt-lb-details": { innerHTML: "" }
  };
  const store = {};
  const sandbox = {
    console, Date, encodeURIComponent, Map, Set, JSON, Number, Math,
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    document: {
      readyState: "loading",
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      addEventListener: () => {}
    },
    renderFieldDocsModal: () => {},
    showDesktopToast: () => {},
    pushGlobalUndo: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(mcSrc, sandbox);

  assert.equal(sandbox.toggleTimelinePhotoSelection("Sample_Main_House_Front.jpg", true), 1);
  assert.equal(sandbox.applyTimelineBatchTags("Electrical", "Pole Barn"), 1);
  const ov = sandbox.getPhotoTagOverrides();
  assert.equal(ov["Sample_Main_House_Front.jpg"].category, "Electrical");
  assert.equal(ov["Sample_Main_House_Front.jpg"].structTag, "Pole Barn");

  assert.equal(sandbox.openPhotoTimelineLightbox(0), true);
  assert.equal(els["pt-lightbox-modal"].style.display, "flex");
  assert.ok(els["pt-lb-title"].textContent.length > 0);
  const nextIdx = sandbox.stepPhotoTimelineLightbox(1);
  assert.equal(nextIdx, 1);
  sandbox.closePhotoTimelineLightbox();
  assert.equal(els["pt-lightbox-modal"].style.display, "none");
});

check("98. Scenario UI split keeps ux_controller under 150 KB right before scenario_ui", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const scPath = path.join(rootDir, "app-src", "parcelcraft_scenario_ui.js");
  assert.ok(fs.existsSync(scPath), "Missing parcelcraft_scenario_ui.js");
  const uxIdx = buildSrc.indexOf('"parcelcraft_ux_controller.js"');
  const scIdx = buildSrc.indexOf('"parcelcraft_scenario_ui.js"');
  assert.ok(uxIdx > 0 && scIdx > uxIdx, "Expected parcelcraft_scenario_ui.js right after parcelcraft_ux_controller.js");
  const uxSizeKb = fs.statSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js")).size / 1024;
  assert.ok(uxSizeKb < 150, `Expected parcelcraft_ux_controller.js < 150 KB, got ${uxSizeKb.toFixed(1)} KB`);
});

check("99. SQLite photo tag overrides sync through Rust commands & desktop bridge", () => {
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  assert.match(libSrc, /fn load_workspace_photo_tags\(/);
  assert.match(libSrc, /fn save_workspace_photo_tags\(/);
  assert.match(bridgeSrc, /window\.__persistPhotoTagOverrides\s*=/);
  assert.match(bridgeSrc, /load_workspace_photo_tags/);

  let persisted = null;
  const store = {};
  const sandbox = {
    console, Date, encodeURIComponent, Map, Set, JSON, Number, Math,
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    document: { readyState: "loading", getElementById: () => null, querySelector: () => null, addEventListener: () => {} },
    __persistPhotoTagOverrides: (m) => { persisted = JSON.parse(JSON.stringify(m)); },
    renderFieldDocsModal: () => {},
    showDesktopToast: () => {},
    pushGlobalUndo: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(mcSrc, sandbox);
  sandbox.setPhotoTagOverrides({ "a.jpg": { category: "Roofing", structTag: "Barn" } }, false);
  assert.equal(persisted, null, "Hydration call must not bounce back to SQLite");
  assert.equal(sandbox.toggleTimelinePhotoSelection("b.jpg", true), 1);
  assert.equal(sandbox.applyTimelineBatchTags("Plumbing", "House"), 1);
  assert.equal(persisted["b.jpg"].category, "Plumbing");
  assert.equal(persisted["b.jpg"].structTag, "House");
});

check("100. EXIF GPS parser & 1-click Plot on 3D Land create anchored pins", () => {
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  assert.match(libSrc, /pub fn extract_jpeg_exif_gps\(/);
  assert.match(libSrc, /pub gps_lat: Option<f64>/);
  assert.match(libSrc, /pub gps_lon: Option<f64>/);
  assert.match(html, /plotActiveTimelinePhotoOn3D\(\)/);

  let pinsSaved = 0;
  let switchedTo = null;
  const els = {
    "pt-lightbox-modal": { style: { display: "none" } },
    "pt-lb-title": { textContent: "" },
    "pt-lb-meta": { textContent: "" },
    "pt-lb-visual": { innerHTML: "" },
    "pt-lb-details": { innerHTML: "" }
  };
  const sandbox = {
    console, Date, encodeURIComponent, Map, Set, JSON, Number, Math,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { readyState: "loading", getElementById: (id) => els[id] || null, querySelector: () => null, addEventListener: () => {} },
    __customPhotoPins: [],
    __persistPhotoPins: () => { pinsSaved++; },
    switchWorkspace: (w) => { switchedTo = w; },
    setActiveWorkspace: (w) => { switchedTo = w; },
    startFlight: () => {},
    requestRender: () => {},
    showDesktopToast: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(mcSrc, sandbox);
  assert.equal(sandbox.formatGpsCoordPair(42.3601, -83.1204), "42.3601° N, 83.1204° W");
  assert.equal(sandbox.formatGpsCoordPair(null, null), "");
  assert.equal(sandbox.openPhotoTimelineLightbox(0), true);
  const pin = sandbox.plotActiveTimelinePhotoOn3D();
  assert.ok(pin && pin.fileName === "Sample_Main_House_Front.jpg");
  assert.equal(sandbox.__customPhotoPins.length, 1);
  assert.equal(pinsSaved, 1);
  assert.equal(switchedTo, "3d");
});

check("101. Viewport input split keeps ux_controller under 90 KB right before viewport_input", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const vpPath = path.join(rootDir, "app-src", "parcelcraft_viewport_input.js");
  assert.ok(fs.existsSync(vpPath), "Missing parcelcraft_viewport_input.js");
  const scIdx = buildSrc.indexOf('"parcelcraft_scenario_ui.js"');
  const vpIdx = buildSrc.indexOf('"parcelcraft_viewport_input.js"');
  assert.ok(scIdx > 0 && vpIdx > scIdx, "Expected parcelcraft_viewport_input.js right after parcelcraft_scenario_ui.js");
  const uxSizeKb = fs.statSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js")).size / 1024;
  assert.ok(uxSizeKb < 90, `Expected parcelcraft_ux_controller.js < 90 KB, got ${uxSizeKb.toFixed(1)} KB`);
});

check("102. 3D terrain mesh subdivides cleanly & IDW elevation points interpolate", () => {
  const thSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_terrain_hydro.js"), "utf8");
  const sandbox = { console, Math, Number, Array, Float32Array, Set };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(thSrc, sandbox);
  const flat = sandbox.buildSubdividedGroundMesh(-100, 100, -100, 100, { lotWidthFt: 200, lotDepthFt: 200 }, [], false, 24);
  assert.equal(flat.vertexCount, 6);
  const mesh3d = sandbox.buildSubdividedGroundMesh(-100, 100, -100, 100, { lotWidthFt: 200, lotDepthFt: 200 }, [], true, 24);
  assert.equal(mesh3d.vertexCount, 24 * 24 * 6);
  const stats = sandbox.computeTerrainStats({ lotWidthFt: 200, lotDepthFt: 200 }, []);
  assert.ok(stats.reliefFt > 0.5, `Expected positive terrain relief, got ${stats.reliefFt}`);
  assert.ok(stats.maxSlopePct > 0.5, `Expected positive max slope, got ${stats.maxSlopePct}`);
  const idwProf = { elevationPoints: [{ x: 0, y: 0, zFt: 10 }, { x: 100, y: 0, zFt: 0 }] };
  assert.equal(sandbox.evaluateTerrainElevationFt(0, 0, idwProf, []), 10);
  const mid = sandbox.evaluateTerrainElevationFt(50, 0, idwProf, []);
  assert.ok(Math.abs(mid - 5) < 0.01, `Expected IDW midpoint ~5, got ${mid}`);
});

check("103. Marching-squares 2ft contours & unit downhill runoff vectors compute accurately", () => {
  const thSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_terrain_hydro.js"), "utf8");
  const sandbox = { console, Math, Number, Array, Float32Array, Set };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(thSrc, sandbox);
  const segs = sandbox.extractContourSegments(-100, 100, -100, 100, { lotWidthFt: 200, lotDepthFt: 200 }, [], 2.0, 16);
  assert.ok(segs.length > 5, `Expected contour segments, got ${segs.length}`);
  const sl = sandbox.evaluateTerrainSlope(20, 30, { lotWidthFt: 200, lotDepthFt: 200 }, []);
  const norm = Math.hypot(sl.downX, sl.downY);
  assert.ok(Math.abs(norm - 1.0) < 1e-4, `Expected unit downhill vector, got ${norm}`);
});

check("104. Setback & well/septic buffer conflict detector + Layers UI wiring", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const thSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_terrain_hydro.js"), "utf8");
  assert.ok(buildSrc.includes('"parcelcraft_terrain_hydro.js"'));
  assert.match(html, /id="chk-layer-contours"/);
  assert.match(html, /id="chk-layer-runoff"/);
  assert.match(html, /id="chk-layer-setbacks"/);
  assert.match(html, /id="terrain-hydro-summary"/);

  const sandbox = { console, Math, Number, Array, Float32Array, Set };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(thSrc, sandbox);
  const bad = sandbox.evaluateSetbackAndBufferConflicts(
    { lotWidthFt: 200, lotDepthFt: 200, legalSetbacks: "Front 30, Side 15, Rear 15" },
    [{ name: "Edge Shed", xFt: 10, yFt: 100, widthFt: 20, lengthFt: 20 }],
    [{ name: "Drilled Well", xFt: 80, yFt: 100 }, { name: "Septic Drainfield", xFt: 110, yFt: 100 }]
  );
  assert.ok(bad.conflicts.some((c) => c.kind === "setback"), "Expected setback conflict");
  assert.ok(bad.conflicts.some((c) => c.kind === "well-septic"), "Expected well-septic conflict");
  const clean = sandbox.evaluateSetbackAndBufferConflicts(
    { lotWidthFt: 200, lotDepthFt: 200 },
    [{ name: "Center House", xFt: 100, yFt: 100, widthFt: 30, lengthFt: 24 }],
    [{ name: "Drilled Well", kind: "Well / Septic / Tank", xFt: 40, yFt: 50 }, { name: "Septic Drainfield", kind: "Well / Septic / Tank", xFt: 160, yFt: 140 }]
  );
  assert.equal(clean.wells.length, 1);
  assert.equal(clean.septics.length, 1);
  assert.equal(clean.conflicts.length, 0);
});

check("105. GeoJSON, KML & GPX parsers project WGS84 features to local parcel feet", () => {
  const giSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_gis_import.js"), "utf8");
  const sandbox = { console, Math, Number, Array, JSON, Date, RegExp };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(giSrc, sandbox);

  const gj = JSON.stringify({
    type: "FeatureCollection",
    features: [{
      type: "Feature",
      properties: { name: "North Parcel" },
      geometry: { type: "Polygon", coordinates: [[[-85.621, 44.763], [-85.620, 44.763], [-85.620, 44.764], [-85.621, 44.764], [-85.621, 44.763]]] }
    }]
  });
  const p1 = sandbox.parseGisTextToFeatures(gj, "parcel.geojson");
  assert.equal(p1.format, "geojson");
  assert.equal(p1.features.length, 1);
  assert.equal(p1.features[0].geomType, "polygon");

  const kml = `<kml><Document><Placemark><name>Driveway</name><LineString><coordinates>-85.621,44.763,0 -85.6205,44.7635,0</coordinates></LineString></Placemark></Document></kml>`;
  const p2 = sandbox.parseGisTextToFeatures(kml, "drive.kml");
  assert.equal(p2.format, "kml");
  assert.equal(p2.features.length, 1);
  assert.equal(p2.features[0].geomType, "line");

  const gpx = `<gpx><trk><name>Fence Loop</name><trkseg><trkpt lat="44.7630" lon="-85.6210"/><trkpt lat="44.7630" lon="-85.6203"/><trkpt lat="44.7635" lon="-85.6203"/><trkpt lat="44.7635" lon="-85.6210"/><trkpt lat="44.7630" lon="-85.6210"/></trkseg></trk><wpt lat="44.7632" lon="-85.6206"><name>Drilled Well</name></wpt></gpx>`;
  const p3 = sandbox.parseGisTextToFeatures(gpx, "walk.gpx");
  assert.equal(p3.format, "gpx");
  assert.equal(p3.features.length, 2);
  const proj = sandbox.projectWgs84FeaturesToLocalFeet(p3.features);
  assert.ok(proj.lotWidthFt > 100 && proj.lotDepthFt > 100 && proj.acreage > 0.3);
  assert.equal(proj.siteFeatures.length, 2);
  assert.equal(proj.siteFeatures[1].kind, "Well / Septic / Tank");
});

check("106. Address/Lat-Lon parser, latitude climate defaults & Web Mercator scale", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const giSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_gis_import.js"), "utf8");
  assert.ok(buildSrc.includes('"parcelcraft_gis_import.js"'));
  const sandbox = { console, Math, Number, Array, JSON, Date, RegExp };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(giSrc, sandbox);
  const ll = sandbox.parseLatLonInput("44.7631, -85.6206");
  assert.ok(ll && Math.abs(ll.lat - 44.7631) < 1e-4 && Math.abs(ll.lon + 85.6206) < 1e-4);
  assert.equal(sandbox.parseLatLonInput("not coords"), null);
  const cNorth = sandbox.deriveClimateFromLatitude(45.0);
  const cSouth = sandbox.deriveClimateFromLatitude(30.0);
  assert.ok(cNorth.snowLoadPsf > cSouth.snowLoadPsf);
  assert.ok(cNorth.frostDepthIn > cSouth.frostDepthIn);
  const fpp = sandbox.computeWebMercatorFeetPerPixel(44.76, 18);
  assert.ok(fpp > 0.5 && fpp < 2.5, `Unexpected z18 ft/px: ${fpp}`);
  const card = sandbox.renderGisOnboardingCardHtml({ latitudeDeg: 44.76 });
  assert.match(card, /gis-addr-input/);
  assert.match(card, /Try a sample fence walk/);
});

check("107. On-canvas 3D direct edit handles include rotation handle & live sq ft callout", () => {
  const vsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_visual_studio.js"), "utf8");
  const uxSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_inspector.js"), "utf8");
  assert.match(vsSrc, /rotHandle:\s*rotPt\(/);
  assert.match(vsSrc, /st\.dragMode\s*=\s*"rotate"/);
  assert.match(vsSrc, /sq ft · Rot/);
  assert.match(uxSrc, /startDirectEditStructure3D\(state\.selectedId\)/);
});

check("108. Land Stamp Library has 10 stamps & drops structures and site features cleanly", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const lsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_land_studio.js"), "utf8");
  assert.ok(buildSrc.includes('"parcelcraft_land_studio.js"'));
  const sandbox = {
    console, Math, Number, Array, JSON, Date,
    __activePropertyStructures: [],
    __activePropertySiteFeatures: [],
    getActivePropertyProfile: () => ({ lotWidthFt: 240, lotDepthFt: 240 }),
    getPropertyStructuresList: function () { return this.__activePropertyStructures; },
    savePropertyStructuresList: function (arr) { this.__activePropertyStructures = arr; },
    getPropertySiteFeaturesList: function () { return this.__activePropertySiteFeatures; },
    savePropertySiteFeaturesList: function (arr) { this.__activePropertySiteFeatures = arr; },
    pushGlobalUndo: () => {},
    requestRender: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(lsSrc, sandbox);
  assert.ok(sandbox.LAND_STAMP_CATALOG.length >= 10);
  const s1 = sandbox.quickDropLandStamp("greenhouse", 80, 90);
  assert.equal(s1.name, "Backyard Greenhouse");
  assert.equal(sandbox.__activePropertyStructures.length, 1);
  const f1 = sandbox.quickDropLandStamp("wellhead", 40, 40);
  assert.equal(f1.name, "Drilled Wellhead");
  assert.equal(sandbox.__activePropertySiteFeatures.length, 1);
  const html = sandbox.renderLandStampLibraryHtml();
  const pmSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  assert.match(pmSrc, /onclick="exportPermitSitePlanHtml\(\)">Export site plan \(PDF\)</);
  assert.match(html, /data-stamp-id="pole-barn"/);
});

check("109. 1-Click Permit Site Plan HTML renders scaled SVG, setbacks, North arrow & coverage %", () => {
  const lsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_land_studio.js"), "utf8");
  const thSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_terrain_hydro.js"), "utf8");
  const sandbox = {
    console, Math, Number, Array, JSON, Date, Set,
    getActivePropertyProfile: () => ({ name: "Oak Ridge Lot", address: "100 Oak Rd", lotWidthFt: 200, lotDepthFt: 200, acreage: 0.92, climateSnowPsf: 45, climateFrostIn: 42 }),
    __activePropertyStructures: [{ name: "Main House", category: "Residence", xFt: 100, yFt: 100, widthFt: 40, lengthFt: 30, ridgeFt: 18, rotDeg: 0 }],
    __activePropertySiteFeatures: [{ name: "Drilled Well", kind: "Well / Septic / Tank", xFt: 40, yFt: 50 }, { name: "Septic Drainfield", kind: "Well / Septic / Tank", xFt: 160, yFt: 140 }]
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(thSrc, sandbox);
  vm.runInNewContext(lsSrc, sandbox);
  const doc = sandbox.buildPermitSitePlanHtml();
  assert.match(doc, /@page\s*\{\s*size:\s*letter landscape/);
  assert.match(doc, /<svg viewBox=/);
  assert.match(doc, /Lot Coverage:/);
  assert.match(doc, /3\.0%/);
  assert.match(doc, /PASS \(No Conflicts\)/);
  assert.match(doc, /Main House/);
  assert.match(doc, /Drilled Well/);
  assert.match(doc, /Septic Drainfield/);
});

check("110. Rust Local AI module enforces loopback URL guard, GGUF catalog & Settings UI", () => {
  const aiRs = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "local_ai.rs"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(aiRs, /pub fn is_loopback_endpoint\(/);
  assert.match(aiRs, /pub fn detect_hardware_profile\(/);
  assert.match(aiRs, /pub fn post_loopback_openai_chat\(/);
  assert.match(aiRs, /pub fn is_valid_gguf_file\(/);
  assert.match(libSrc, /pub mod local_ai;/);
  assert.match(libSrc, /fn get_local_ai_status\(/);
  assert.match(libSrc, /fn query_local_ai_chat\(/);
  assert.match(libSrc, /fn delete_local_ai_model\(/);
  assert.match(html, /id="set-ai-hw-summary"/);
  assert.match(html, /id="set-ai-endpoint"/);
  assert.match(html, /id="set-ai-model-list"/);
});

check("111. Sandboxed AI Assistant tools & undoable draft approval cards work safely", async () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const aiSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_ai_assistant.js"), "utf8");
  const thSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_terrain_hydro.js"), "utf8");
  assert.ok(buildSrc.includes('"parcelcraft_ai_assistant.js"'));

  const added = [];
  const sandbox = {
    console, Math, Number, Array, JSON, Date, Set, Map,
    document: { readyState: "loading", getElementById: () => null, addEventListener: () => {} },
    getActivePropertyProfile: () => ({ name: "Meadow Lot", lotWidthFt: 200, lotDepthFt: 200, acreage: 0.92, climateSnowPsf: 45, climateFrostIn: 42 }),
    getPropertyStructuresList: () => [{ id: "STR-1", name: "Main House", xFt: 100, yFt: 100, widthFt: 40, lengthFt: 30 }],
    getPropertySiteFeaturesList: () => [],
    quickDropLandStamp: (id) => { added.push(id); return { name: "Backyard Greenhouse" }; },
    showDesktopToast: () => {},
    setTimeout: (fn) => fn()
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(thSrc, sandbox);
  vm.runInNewContext(aiSrc, sandbox);

  const sum = sandbox.runLocalAiTool("property_summary");
  assert.equal(sum.data.structures, 1);
  assert.match(sum.summary, /Meadow Lot/);
  const sb = sandbox.runLocalAiTool("setbacks_slope");
  assert.equal(sb.data.conflicts.length, 0);

  const msg = await sandbox.sendAiAssistantMessage("add a greenhouse");
  assert.ok(msg && msg.draftId, "Expected pending draft card");
  assert.equal(added.length, 0, "Draft must NOT mutate before Approve");
  assert.equal(sandbox.approveAiDraftAction(msg.draftId), true);
  assert.deepEqual(added, ["greenhouse"]);
});

check("112. Offline Vision intake UI shell & photo draft card classification", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /id="btn-ai-assistant-fab"/);
  assert.match(html, /id="ai-assistant-modal"/);
  assert.match(html, /id="ai-vision-file"/);
  assert.match(html, /id="ai-chat-thread"/);
  const aiSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_ai_assistant.js"), "utf8");
  assert.match(aiSrc, /vision_intake/);
  assert.match(aiSrc, /Breaker panel \/ electrical label/);
});

check("113. Monthly budget uses direct numeric dollar input accepting values like $499", () => {
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");
  assert.doesNotMatch(wbsSrc, /id="wbs-budget-slider"/);
  assert.match(wbsSrc, /id="wbs-budget-input"\s+type="number"/);
  assert.doesNotMatch(engSrc, /Math\.max\(500,\s*Number\(st\.monthlyBudgetUsd/);
  const { plan } = wbsApi.getWbsPlanData();
  assert.equal(wbsApi.computeWbsPortfolioMetrics(plan, { monthlyBudgetUsd: 499, workPackages: {} }).monthlyBudgetUsd, 499);
  assert.equal(wbsApi.computeWbsPortfolioMetrics(plan, { monthlyBudgetUsd: 50, workPackages: {} }).monthlyBudgetUsd, 50);
  assert.equal(wbsApi.computeWbsPortfolioMetrics(plan, { monthlyBudgetUsd: 50000, workPackages: {} }).monthlyBudgetUsd, 50000);
});

check("114. Workspace tabs are strictly single-purpose with zero combined '&' labels", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const modals = ["wbs-modal", "utilities-modal", "field-docs-modal", "property-modal"];
  modals.forEach((mid) => {
    const start = html.indexOf(`id="${mid}"`);
    assert.ok(start > 0, `Missing #${mid}`);
    const segStart = html.indexOf('<div class="seg-bar"', start);
    const segEnd = html.indexOf("</div>", segStart);
    const segHtml = html.slice(segStart, segEnd);
    const labels = [...segHtml.matchAll(/<button[^>]*class="seg-btn"[^>]*>([\s\S]*?)<\/button>/g)]
      .map((m) => m[1].replace(/<svg[\s\S]*?<\/svg>/g, "").trim());
    assert.ok(labels.length >= 5, `Expected tabs inside #${mid}`);
    labels.forEach((lbl) => {
      assert.ok(!lbl.includes("&amp;") && !lbl.includes("&"), `Combined '&' label forbidden in #${mid} tab: "${lbl}"`);
    });
  });
  assert.match(html, /id="util-tab-labs"/);
  assert.match(html, /id="util-tab-calculators"/);
  assert.match(html, /id="wbs-tab-schedule"/);
  assert.match(html, /id="wbs-tab-bids"/);
  assert.match(html, /id="prop-tab-rooms"/);
  utilApi.setUtilitiesTab("labs");
  assert.equal(utilApi.getUtilitiesTab(), "labs");
  wbsApi.setWbsPortfolioTab("history");
  const wbsSrc2 = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  assert.match(wbsSrc2, /function renderPropertyHistorySectionHtml\(/);
  const pmSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  assert.match(pmSrc, /_propActiveTab === "rooms"/);
  assert.match(pmSrc, /function _renderPropRoomsTab\(/);
});

check("115. Top-bar custom dropdowns, dark/light color-scheme, clean labels & land stamp placement fix", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  [html, distHtml].forEach((doc) => {
    assert.match(doc, /color-scheme:\s*dark/);
    assert.match(doc, /html\.light\s*\{[^}]*color-scheme:\s*light/);
    assert.match(doc, /select option,\s*select optgroup/);
    assert.match(doc, /\.tb-dd-btn\s*\{/);
    assert.match(doc, /\.tb-dd-menu\s*\{/);
    assert.match(doc, /\.brand-pill\s*\{[^}]*height:\s*30px/);
    assert.doesNotMatch(doc, /data:image\/svg\+xml[^"]*M1 1l4 4 4-4/, "No double-arrow SVG hack on native selects");
  });
  ["preset-picker-btn", "scenario-picker-btn", "preset-select", "scenario-select"].forEach((id) => {
    const tag = html.match(new RegExp(`<(button|select)[^>]*id="${id}"[^>]*>`));
    assert.ok(tag && !/\btitle=/.test(tag[0]) && /aria-label=/.test(tag[0]), `#${id} must have aria-label and no native title tooltip`);
  });
  assert.match(html, /id="preset-picker-menu"/);
  assert.match(html, /id="scenario-picker-menu"/);
  const pwSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_parametric_world.js"), "utf8");
  assert.doesNotMatch(pwSrc, /group:\s*"Overview & Survey"/);
  assert.doesNotMatch(pwSrc, /group:\s*"Structures"/);
  assert.match(pwSrc, /group:\s*"Views"/);
  assert.match(pwSrc, /group:\s*"Buildings"/);
  assert.match(pwSrc, /id:\s*"overview"[\s\S]*?label:\s*"Overview"/);
  const lsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_land_studio.js"), "utf8");
  assert.match(lsSrc, /r\.setPropertyStructuresList\(arr\)/);
  assert.match(lsSrc, /r\.startMapPlacementMode\(\{\s*kind:\s*"structure",\s*template:/);
  assert.match(lsSrc, /r\.startMapPlacementMode\(\{\s*kind:\s*"siteFeature",\s*template:/);
});

check("116. System-wide stacked label orientation, centered select padding & Light Mode default", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  [html, distHtml].forEach((doc) => {
    assert.match(doc, /<html lang="en" class="light">/);
    assert.match(doc, /label:has\(>\s*\.build-input,\s*>\s*\.build-select,\s*>\s*\.elev-select/);
    assert.match(doc, /\.pro-tools-menu\s+\.elev-select[\s\S]*?max-width:\s*none/);
    assert.match(doc, /\.build-input,\s*\.build-select\s*\{[^}]*padding:\s*6px 10px/);
    assert.match(doc, /\.elev-select\s*\{[^}]*padding:\s*6px 10px/);
  });
  assert.match(html, />PRO TOOLS<\/div>/);
  assert.match(html, /class="pc-field">Building view/);
  assert.match(html, /class="pc-field">Map overlay/);
  assert.match(html, /id="btn-open-guides"[^>]*grid-column:1 \/ -1/);
  assert.match(html, /<div class="ws-title">Settings<\/div>/);
  assert.match(html, /\.ot-search-input\s*\{[^}]*padding:\s*5px 26px 5px 9px/);
  assert.match(html, /\.filter-input\s*\{[^}]*padding:\s*5px 9px/);
  assert.match(html, /\.cmd-input\s*\{[^}]*padding:\s*10px 14px/);
  const pmSrc116 = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  assert.match(pmSrc116, /\["gable", "Gable"\], \["shed", "Shed"\], \["flat", "Flat"\]/);
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.match(bridgeSrc, /theme:\s*"light"/);
  assert.match(bridgeSrc, /getElementById\("btn-theme-toggle"\)/);
  assert.match(bridgeSrc, /nextTheme = cur === "light" \? "dark" : "light"/);
});

check("117. Legal Description to Base Parcel Map (Metes & Bounds, PLSS, Lot & Block & 3D Apply)", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  assert.match(buildSrc, /"parcelcraft_deed_parser\.js"/);
  const dpSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_deed_parser.js"), "utf8");
  let savedProf = { name: "Test Parcel", lotWidthFt: 200, lotDepthFt: 200, acreage: 0.92, legalDescription: "" };
  let savedFeats = [];
  const undoStack = [];
  const sandbox = {
    console, Math, Number, Array, JSON, Date, Set, Map, RegExp, String, Object, Boolean, Infinity, isFinite,
    document: { getElementById: () => null, querySelector: () => null },
    getActivePropertyProfile: () => savedProf,
    setActivePropertyProfile: (p) => { savedProf = p; },
    getPropertySiteFeaturesList: () => savedFeats,
    savePropertySiteFeaturesList: (f) => { savedFeats = f; },
    pushGlobalUndo: (e) => undoStack.push(e),
    showDesktopToast: () => {},
    requestRender: () => {},
    sceneDirty: false
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(dpSrc, sandbox);

  // Bearing & unit math
  const b1 = sandbox.parseBearingToAzimuthDeg("N 89° 45' 12\" E");
  assert.ok(b1 && Math.abs(b1.azimuthDeg - 89.753333) < 0.01);
  const b2 = sandbox.parseBearingToAzimuthDeg("S 00° 14' 48\" E");
  assert.ok(b2 && Math.abs(b2.azimuthDeg - 179.753333) < 0.01);
  assert.ok(Math.abs(sandbox.parseBearingToAzimuthDeg("Due West").azimuthDeg - 270) < 0.001);
  assert.equal(sandbox.convertSurveyDistanceToFeet(4, "rods"), 66);
  assert.equal(sandbox.convertSurveyDistanceToFeet(10, "chains"), 660);
  assert.ok(Math.abs(sandbox.convertSurveyDistanceToFeet(10, "meters") - 32.8084) < 0.01);

  // Closed Metes & Bounds rectangle w/ Commencing lead-in
  const metesText = "Commencing at SE corner Sec 14; thence N 0° E, 100 ft to the Point of Beginning; thence N 89° 45' 12\" E, 660 ft; thence S 00° 14' 48\" E, 330 ft; thence S 89° 45' 12\" W, 660 ft; thence N 00° 14' 48\" W, 330 ft to the Point of Beginning.";
  const mp = sandbox.parseLegalDescriptionText(metesText);
  assert.equal(mp.kind, "metes_and_bounds");
  assert.equal(mp.calls.length, 4);
  assert.equal(mp.traverse.closureStatus, "closed");
  assert.ok(mp.traverse.closureErrorFt < 0.05);
  assert.ok(Math.abs(mp.traverse.acreage - 5.0) < 0.05);

  // Open traverse warning
  const openP = sandbox.parseLegalDescriptionText("N 90° E, 200 ft; S 0° E, 200 ft; N 90° W, 120 ft;");
  assert.equal(openP.kind, "metes_and_bounds");
  assert.equal(openP.traverse.closureStatus, "open_warning");

  // PLSS aliquot part: S 1/2 of NE 1/4 of NW 1/4 = 1320' x 660' = 20.00 ac
  const plssP = sandbox.parseLegalDescriptionText("The S 1/2 of the NE 1/4 of the NW 1/4 of Section 14, T10N, R4W");
  assert.equal(plssP.kind, "plss");
  assert.equal(plssP.plss.widthFt, 1320);
  assert.equal(plssP.plss.depthFt, 660);
  assert.equal(plssP.plss.acreage, 20);

  // Lot & Block detection
  const lb = sandbox.parseLegalDescriptionText("Lot 14, Block 2, Whispering Pines Subdivision, Liber 12, Page 44");
  assert.equal(lb.kind, "lot_and_block");

  // SVG preview & 1-click apply + Undo
  const svg = sandbox.buildDeedPreviewSvg(mp.traverse);
  assert.match(svg, /<svg/);
  assert.match(svg, /<polygon/);
  assert.match(svg, /POB/);
  sandbox.onDeedTextInputChangeUI(metesText);
  const applied = sandbox.applyDeedToActivePropertyUI();
  assert.equal(applied.ok, true);
  assert.ok(Math.abs(savedProf.acreage - 5.0) < 0.05);
  assert.ok(savedProf.lotWidthFt >= 660);
  assert.ok(savedFeats.some((f) => f.id === "DEED-BOUNDARY-MAIN" && f.points.length >= 4));
  assert.equal(undoStack.length, 1);
  undoStack[0].undo();
  assert.equal(savedFeats.length, 0);
  const pwSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_parametric_world.js"), "utf8");
  assert.match(pwSrc, /kind\.includes\("boundary"\)/);
  assert.match(pwSrc, /#f97316/);
});

check("118. WCAG-AA Light Mode accent tokens, floating UI theming, 2D canvas & clean workspace titles", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  assert.match(distHtml, /html\.light\s*\{[\s\S]*?--accent-sky:\s*#0369a1;[\s\S]*?--accent-green:\s*#047857;[\s\S]*?--accent-amber:\s*#b45309;[\s\S]*?--accent-red:\s*#b91c1c;/);
  [html, distHtml].forEach((doc) => {
    assert.match(doc, /\.ai-fab\s*\{/);
    assert.match(doc, /html\.light\s+\.ai-fab\s*\{/);
    assert.match(doc, /html\.light\s+\.map-place-banner\s*\{/);
    assert.match(doc, /html\.light\s+\[style\*="color:#38bdf8"\]/);
  });
  const wsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_workspace_shell.js"), "utf8");
  assert.match(wsSrc, /projects:\s*\{[\s\S]*?title:\s*"Projects"/);
  assert.match(wsSrc, /utilities:\s*\{[\s\S]*?title:\s*"Utilities"/);
  assert.match(wsSrc, /properties:\s*\{[\s\S]*?title:\s*"Property"/);
  ["Property", "Projects", "Help", "Equipment", "Project roadmap", "Project checks", "Inspection checklist", "Price book", "Floor plan editor"].forEach((t) => {
    assert.ok(html.includes(`>${t}<`), `Expected clean title "${t}" in shell_template.html`);
  });
  const vsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_visual_studio.js"), "utf8");
  assert.match(vsSrc, /const isLight = typeof document !== "undefined" && document\.documentElement\.classList\.contains\("light"\)/);
});

check("119. Deed-shaped 3D polygon setbacks, rotated building footprint checks & Permit Site Plan PDF polygon rings", () => {
  const thSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_terrain_hydro.js"), "utf8");
  const lsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_land_studio.js"), "utf8");
  const pwSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_parametric_world.js"), "utf8");

  // Trapezoidal parcel in [westFt, northFt]: 300' wide South rear edge tapering to 200' wide North front edge at 220' depth
  const trapDeedFeat = {
    id: "DEED-BOUNDARY-MAIN",
    name: "Deed Parcel Boundary",
    kind: "Parcel Boundary (Deed)",
    points: [[300, 0], [0, 0], [50, 220], [250, 220]]
  };
  const prof = {
    name: "Angled Creek Parcel",
    lotWidthFt: 300,
    lotDepthFt: 220,
    acreage: 1.26,
    legalSetbacks: "Front 30, Side 15, Rear 15"
  };

  const sbSandbox = {
    console, Math, Number, Array, Float32Array, Set, Date, JSON, RegExp, String, Object, Boolean, isFinite,
    getActivePropertyProfile: () => prof,
    __activePropertyStructures: [{ name: "Centered Cabin", category: "Residence", xFt: 150, yFt: 100, widthFt: 36, lengthFt: 28, ridgeFt: 17, rotDeg: 0 }],
    __activePropertySiteFeatures: [trapDeedFeat]
  };
  sbSandbox.globalThis = sbSandbox;
  vm.runInNewContext(thSrc, sbSandbox);
  vm.runInNewContext(lsSrc, sbSandbox);

  // 1. Centered building passes against inset trapezoid
  const okEval = sbSandbox.evaluateSetbackAndBufferConflicts(prof, sbSandbox.__activePropertyStructures, [trapDeedFeat]);
  assert.equal(okEval.hasCustomPolygon, true);
  assert.equal(okEval.parcelPolygon.length, 4);
  assert.equal(okEval.setbackPolygon.length, 4);
  assert.equal(okEval.conflicts.length, 0);
  assert.ok(okEval.buildableAreaSqFt > 10000 && okEval.buildableAreaSqFt < okEval.parcelAreaSqFt);
  // Front Y inset = 220 - 30 = 190; Rear Y inset = 15
  const ys = okEval.setbackPolygon.map((p) => p[1]);
  assert.ok(Math.abs(Math.max(...ys) - 190) < 0.1, `Expected front inset Y=190, got ${Math.max(...ys)}`);
  assert.ok(Math.abs(Math.min(...ys) - 15) < 0.1, `Expected rear inset Y=15, got ${Math.min(...ys)}`);

  // 2. Building at xFt=35, yFt=175 would pass a naive 300x220 rectangle check (35-10=25 >= 15, 175+10=185 <= 190),
  //    but violates the angled East deed line (which is already at westFt ~ 40.9 at y=180, plus 15' perpendicular setback!)
  const angledConflict = sbSandbox.evaluateSetbackAndBufferConflicts(
    prof,
    [{ name: "Corner Shop", xFt: 35, yFt: 175, widthFt: 20, lengthFt: 20, rotDeg: 0 }],
    [trapDeedFeat]
  );
  assert.ok(angledConflict.conflicts.some((c) => c.kind === "setback"), "Expected angled deed edge setback conflict");

  // 3. Non-convex L-shaped parcel offsets all 6 edges and rejects building in missing notch
  const lShapeFeat = {
    id: "DEED-BOUNDARY-MAIN",
    name: "L-Shaped Deed",
    kind: "Parcel Boundary (Deed)",
    points: [[200, 0], [0, 0], [0, 100], [100, 100], [100, 200], [200, 200]]
  };
  const lEval = sbSandbox.evaluateSetbackAndBufferConflicts(
    { lotWidthFt: 200, lotDepthFt: 200, legalSetbacks: "Front 20, Side 15, Rear 15" },
    [{ name: "Notch Shed", xFt: 45, yFt: 150, widthFt: 16, lengthFt: 16, rotDeg: 0 }],
    [lShapeFeat]
  );
  assert.equal(lEval.setbackPolygon.length, 6);
  assert.ok(lEval.conflicts.some((c) => c.kind === "setback"), "Expected L-shape notch setback conflict");

  // 4. Permit Site Plan PDF renders both deed polygon and inset setback ring
  const permitHtml = sbSandbox.buildPermitSitePlanHtml();
  assert.match(permitHtml, /class="permit-deed-polygon"/);
  assert.match(permitHtml, /class="permit-setback-polygon"/);
  assert.match(permitHtml, /Buildable Envelope:/);
  assert.match(pwSrc, /sb3d\.setbackPolygon/);
});

check("120. Setup Wizard legal description intake & single/multi-page PDF deed scan with deterministic survey math", () => {
  const dpSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_deed_parser.js"), "utf8");
  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");

  // Build a genuine 2-page PDF: Page 1 uncompressed, Page 2 real zlib.deflateSync dynamic-Huffman stream with octal degree symbol \260
  const page1Stream = Buffer.from(
    "BT /F1 11 Tf 72 720 Td (Warranty Deed - Page 1) Tj 0 -16 Td (Commencing at the SE corner of Section 14, T10N, R4W; thence N 00\\260 00' 00\" E, 330.00 feet to the Point of Beginning (POB);) Tj ET",
    "latin1"
  );
  const page2Plain = Buffer.from(
    "BT /F1 11 Tf 72 700 Td [(thence N 89\\260 45' 12\" E, ) -220 (660.00 feet;)] TJ 0 -16 Td (thence S 00\\260 14' 48\" E, 330.00 feet;) Tj T* (thence S 89\\260 45' 12\" W, 660.00 feet; thence N 00\\260 14' 48\" W, 330.00 feet to the Point of Beginning.) Tj ET",
    "latin1"
  );
  const page2Flate = zlib.deflateSync(page2Plain);
  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.4\n1 0 obj << /Type /Pages /Count 2 >> endobj\n", "latin1"),
    Buffer.from("2 0 obj << /Type /Page /Parent 1 0 R /Contents 3 0 R >> endobj\n", "latin1"),
    Buffer.from(`3 0 obj << /Length ${page1Stream.length} >>\nstream\n`, "latin1"),
    page1Stream,
    Buffer.from("\nendstream\nendobj\n", "latin1"),
    Buffer.from("4 0 obj << /Type /Page /Parent 1 0 R /Contents 5 0 R >> endobj\n", "latin1"),
    Buffer.from(`5 0 obj << /Filter /FlateDecode /Length ${page2Flate.length} >>\nstream\n`, "latin1"),
    page2Flate,
    Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")
  ]);

  let wizProf = { code: "PROP-01", name: "New Property", lotWidthFt: 200, lotDepthFt: 200, acreage: 0.92 };
  let wizStructs = [];
  let wizFeats = [];
  const domNodes = {
    "onboarding-modal": { style: { display: "none" } },
    "onb-step-indicator": { innerHTML: "" },
    "onb-body": { innerHTML: "", querySelector: () => null },
    "onb-footer": { innerHTML: "" }
  };
  const wizSb = {
    console, Math, Number, Array, Uint8Array, ArrayBuffer, Map, Set, JSON, Date, RegExp, String, Object, Boolean, Infinity, isFinite, parseInt,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: {
      documentElement: { classList: { toggle: () => {}, contains: () => true } },
      getElementById: (id) => domNodes[id] || null,
      querySelector: () => null
    },
    getActivePropertyProfile: () => wizProf,
    setActivePropertyProfile: (p) => { wizProf = p; },
    setPropertyStructuresList: (s) => { wizStructs = s; },
    getPropertySiteFeaturesList: () => wizFeats,
    savePropertySiteFeaturesList: (f) => { wizFeats = f; },
    showDesktopToast: () => {},
    requestRender: () => {}
  };
  wizSb.window = wizSb;
  wizSb.globalThis = wizSb;
  vm.runInNewContext(dpSrc, wizSb);
  vm.runInNewContext(onbSrc, wizSb);

  const pdfRes = wizSb.extractPdfDeedContent(new Uint8Array(pdfBuf));
  assert.equal(pdfRes.ok, true);
  assert.equal(pdfRes.isPdf, true);
  assert.equal(pdfRes.pageCount, 2);
  assert.equal(pdfRes.pages.length, 2);
  assert.match(pdfRes.fullText, /N 89° 45' 12" E, 660\.00 feet/);

  // Welcome step offers 'Start from a Legal Description'
  wizSb.openOnboardingWizard(0);
  assert.match(domNodes["onb-body"].innerHTML, /Start from a legal description/);

  // Step 1 offers pasted text, deed photo, or PDF upload + displays calculated acreage and closure status preview
  wizSb.__pcOnboardingApi.startOnbLegalDescriptionSetupUI();
  assert.match(domNodes["onb-body"].innerHTML, /onb-in-deed/);
  assert.match(domNodes["onb-body"].innerHTML, /accept="image\/\*,\.pdf,application\/pdf"/);
  wizSb.__pcOnboardingApi.onOnbDeedTextInputUI(pdfRes.fullText);
  wizSb.setOnboardingStep(1);
  assert.match(domNodes["onb-body"].innerHTML, /5\.00 ac/);
  assert.match(domNodes["onb-body"].innerHTML, /Closed \(0\.00&#39; error\)|Closed \(0\.00' error\)/);

  // Completing onboarding creates deterministic deed boundary & profile acreage
  const created = wizSb.completeOnboardingWizard({
    name: "Creekside Acreage",
    landMode: "deed",
    deedText: pdfRes.fullText,
    buildings: ["house", "barn"]
  });
  assert.ok(Math.abs(created.profile.acreage - 5.0) < 0.05);
  assert.ok(created.profile.lotWidthFt >= 660);
  assert.ok(created.deedBoundary && created.deedBoundary.id === "DEED-BOUNDARY-MAIN");
  assert.ok(wizFeats.some((f) => f.id === "DEED-BOUNDARY-MAIN" && f.points.length >= 4));
  assert.equal(wizStructs.length, 2);
});

check("121. Keyboard arrow-key navigation & focus restoration for top-bar custom dropdowns + v7.8.0 version parity", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const tauriConf = JSON.parse(fs.readFileSync(path.join(rootDir, "src-tauri", "tauri.conf.json"), "utf8"));
  const cargoToml = fs.readFileSync(path.join(rootDir, "src-tauri", "Cargo.toml"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.equal(pkg.version, "7.8.0");
  assert.equal(tauriConf.version, "7.8.0");
  assert.match(cargoToml, /version\s*=\s*"7\.8\.0"/);
  assert.match(bridgeSrc, /version:\s*"7\.8\.0"/);

  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  assert.match(html, /id="preset-picker-wrap"[^>]*onkeydown="handleTopDropdownKeydown\(event, 'preset'\)"/);
  assert.match(html, /id="scenario-picker-wrap"[^>]*onkeydown="handleTopDropdownKeydown\(event, 'scenario'\)"/);
  assert.match(html, /\.tb-dd-item:focus,\s*\.tb-dd-item:focus-visible/);

  const uxSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js"), "utf8");
  // Extract top-bar dropdown controller slice and test full WAI-ARIA keyboard state machine
  const sliceStart = uxSrc.indexOf("function getOpenTopDropdownName()");
  const sliceEnd = uxSrc.indexOf("function populatePresetSelect()");
  assert.ok(sliceStart > 0 && sliceEnd > sliceStart, "Expected top dropdown functions in parcelcraft_ux_controller.js");
  const ddCode = uxSrc.slice(sliceStart, sliceEnd);

  let activeEl = null;
  let appliedPreset = null;
  let selectedScenario = null;
  const makeItem = (val, selected = false) => {
    const attrs = { "data-dd-val": val, "aria-selected": selected ? "true" : "false", tabindex: selected ? "0" : "-1" };
    const item = {
      disabled: false,
      getAttribute: (k) => attrs[k] ?? null,
      setAttribute: (k, v) => { attrs[k] = String(v); },
      focus: () => { activeEl = item; },
      scrollIntoView: () => {},
      querySelector: () => ({ textContent: "" })
    };
    return item;
  };
  const presetItems = [makeItem("overview", true), makeItem("aerial", false), makeItem("house", false)];
  const scenItems = [makeItem("as-built", true), makeItem("SCN-BARN", false)];

  const makeBtn = (id) => {
    const attrs = { "aria-expanded": "false", "data-active": "false" };
    const btn = {
      id,
      getAttribute: (k) => attrs[k] ?? null,
      setAttribute: (k, v) => { attrs[k] = String(v); },
      focus: () => { activeEl = btn; }
    };
    return btn;
  };
  const presetBtn = makeBtn("preset-picker-btn");
  const scenBtn = makeBtn("scenario-picker-btn");
  const presetMenu = { style: { display: "none" }, querySelectorAll: () => presetItems };
  const scenMenu = { style: { display: "none" }, querySelectorAll: () => scenItems };
  const byId = {
    "preset-picker-btn": presetBtn,
    "preset-picker-menu": presetMenu,
    "scenario-picker-btn": scenBtn,
    "scenario-picker-menu": scenMenu
  };
  const ddSb = {
    document: {
      get activeElement() { return activeEl; },
      getElementById: (id) => byId[id] || null,
      addEventListener: () => {}
    },
    applyPreset: (v) => { appliedPreset = v; },
    onScenarioSelectChange: (v) => { selectedScenario = v; }
  };
  vm.runInNewContext(ddCode, ddSb);

  // Open preset dropdown with ArrowDown from trigger button -> focuses active item 0
  activeEl = presetBtn;
  ddSb.handleTopDropdownKeydown({ key: "ArrowDown", target: presetBtn, preventDefault: () => {} }, "preset");
  assert.equal(presetMenu.style.display, "flex");
  assert.equal(presetBtn.getAttribute("aria-expanded"), "true");
  assert.equal(activeEl, presetItems[0]);

  // ArrowDown -> item 1 -> item 2 -> wraps to item 0; End -> item 2; Home -> item 0; ArrowUp -> wraps to item 2
  ddSb.handleTopDropdownKeydown({ key: "ArrowDown", target: activeEl, preventDefault: () => {} }, "preset");
  assert.equal(activeEl, presetItems[1]);
  assert.equal(presetItems[1].getAttribute("tabindex"), "0");
  assert.equal(presetItems[0].getAttribute("tabindex"), "-1");
  ddSb.handleTopDropdownKeydown({ key: "End", target: activeEl, preventDefault: () => {} }, "preset");
  assert.equal(activeEl, presetItems[2]);
  ddSb.handleTopDropdownKeydown({ key: "ArrowDown", target: activeEl, preventDefault: () => {} }, "preset");
  assert.equal(activeEl, presetItems[0]);
  ddSb.handleTopDropdownKeydown({ key: "ArrowUp", target: activeEl, preventDefault: () => {} }, "preset");
  assert.equal(activeEl, presetItems[2]);
  ddSb.handleTopDropdownKeydown({ key: "Home", target: activeEl, preventDefault: () => {} }, "preset");
  assert.equal(activeEl, presetItems[0]);

  // Escape closes menu and restores focus to #preset-picker-btn
  ddSb.handleTopDropdownKeydown({ key: "Escape", target: activeEl, preventDefault: () => {}, stopPropagation: () => {} }, "preset");
  assert.equal(presetMenu.style.display, "none");
  assert.equal(presetBtn.getAttribute("aria-expanded"), "false");
  assert.equal(activeEl, presetBtn);

  // Scenario menu: ArrowDown opens, ArrowDown focuses SCN-BARN, Enter activates and restores focus to #scenario-picker-btn
  activeEl = scenBtn;
  ddSb.handleTopDropdownKeydown({ key: "ArrowDown", target: scenBtn, preventDefault: () => {} }, "scenario");
  assert.equal(scenMenu.style.display, "flex");
  ddSb.handleTopDropdownKeydown({ key: "ArrowDown", target: activeEl, preventDefault: () => {} }, "scenario");
  assert.equal(activeEl, scenItems[1]);
  ddSb.handleTopDropdownKeydown({ key: "Enter", target: activeEl, preventDefault: () => {} }, "scenario");
  assert.equal(selectedScenario, "SCN-BARN");
  assert.equal(scenMenu.style.display, "none");
  assert.equal(activeEl, scenBtn);
  assert.equal(appliedPreset, null);
});

check("122. Desktop strict property isolation blocks localStorage bleed & starts new properties clean", () => {
  const lsMap = new Map();
  let getCalls = 0;
  let setCalls = 0;
  const mockLocalStorage = {
    get length() { return lsMap.size; },
    key: (i) => Array.from(lsMap.keys())[i] ?? null,
    getItem: (k) => { getCalls++; return lsMap.has(k) ? lsMap.get(k) : null; },
    setItem: (k, v) => { setCalls++; lsMap.set(String(k), String(v)); },
    removeItem: (k) => { lsMap.delete(String(k)); },
    clear: () => { lsMap.clear(); }
  };
  // Pre-seed stale legacy data that must NEVER leak into a blank desktop property
  lsMap.set("parcelcraft_wbs_plan_v1", JSON.stringify({
    work_packages: Array.from({ length: 61 }, (_, i) => ({ project_code: `WP-LEAK-${i}`, project_title: `Private Leak ${i}`, options: [] }))
  }));
  lsMap.set("parcelcraft_maintenance_v1", JSON.stringify([{ id: "MNT-LEAK", title: "Leaked Task", nextDueDate: "2020-01-01" }]));
  lsMap.set("parcelcraft_panels_rows_v1", JSON.stringify([{ panel_id: "PNL-LEAK", breaker_slot: "1", load_description: "Private Circuit" }]));
  lsMap.set("parcelcraft_water_rows_v1", JSON.stringify([{ run_id: "W-LEAK", from_node: "Private Well" }]));
  lsMap.set("parcelcraft_expenses_v1", JSON.stringify([{ id: "EXP-LEAK", vendor: "Private Vendor", amountUsd: 9999 }]));
  lsMap.set("parcelcraft_accounts_v1", JSON.stringify([{ id: "ACCT-LEAK", provider: "Private Utility" }]));
  lsMap.set("parcelcraft_photo_tag_overrides_v1", JSON.stringify({ "secret.jpg": { category: "Private" } }));
  lsMap.set("parcelcraft_contractor_quotes_v1", JSON.stringify([{ id: "Q-LEAK", wpCode: "WP-1", vendor: "Private GC" }]));
  lsMap.set("parcelcraft_structures_v1", JSON.stringify([{ id: "STR-LEAK", name: "Private House" }]));
  lsMap.set("parcelcraft_rooms_v1", JSON.stringify([{ id: "RM-LEAK", name: "Private Vault" }]));
  lsMap.set("parcelcraft_site_features_v1", JSON.stringify([{ id: "SF-LEAK", name: "Private Gate" }]));

  const winObj = {
    __TAURI_INTERNALS__: { invoke: async () => null },
    localStorage: mockLocalStorage,
    addEventListener: () => {}
  };
  const sb = {
    window: winObj,
    document: { getElementById: () => null, querySelector: () => null, addEventListener: () => {}, documentElement: { classList: { contains: () => false, toggle: () => {} } } },
    localStorage: mockLocalStorage,
    console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON, RegExp, Error, Promise, parseInt, parseFloat, isFinite,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    syncParametricPropertyRegistries: () => {}, applyPropertyClimateToCalculators: () => {},
    requestRender: () => {}, populatePresetSelect: () => {}
  };
  sb.globalThis = sb;
  const mediaCode = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  vm.runInNewContext([propMgrCode, srcCode, dashCode, wbsCode, utilCode, fieldDocsCode, engCadCode, mediaCode].join("\n"), sb);

  assert.equal(sb.isDesktopTauriRuntime(), true);
  assert.equal(winObj.__pcWbsApi.getWbsPlanData().plan.work_packages.length, 0);
  assert.equal(winObj.__pcDashboardApi.getMaintenanceTasksList().length, 0);
  assert.equal(winObj.__pcUtilitiesApi.getEditablePanelsRows().length, 0);
  assert.equal(winObj.__pcUtilitiesApi.getEditableWaterRows().length, 0);
  assert.equal(winObj.__pcUtilitiesApi.getPropertyAccountsList().length, 0);
  assert.equal(winObj.__pcWbsApi.getPropertyExpensesList().length, 0);
  assert.equal(winObj.__pcPropertyApi.getPropertyStructuresList().length, 0);
  assert.equal(winObj.__pcPropertyApi.getPropertyRoomsList().length, 0);
  assert.equal(winObj.__pcPropertyApi.getPropertySiteFeaturesList().length, 0);
  assert.equal(sb.getContractorQuotesList().length, 0);
  assert.deepEqual(Object.keys(winObj.__pcMediaContractorApi ? winObj.__pcMediaContractorApi.getPhotoTagOverrides() : sb.getPhotoTagOverrides()), []);
  assert.equal(getCalls, 0, "Desktop getters must never read unscoped localStorage");
  assert.equal(setCalls, 0, "Desktop getters must never write unscoped localStorage");

  const starterTasks = winObj.__pcDashboardApi.buildStarterMaintenanceTasks("2026-12-24");
  assert.equal(starterTasks.length, 6);
  starterTasks.forEach((t) => {
    assert.equal(t.lastDoneDate, "");
    const st = winObj.__pcDashboardApi.computeMaintenanceStatus(t, "2026-12-24");
    assert.notEqual(st.status, "OVERDUE", `Starter reminder ${t.id} must not start overdue`);
  });
});

check("123. Cross-property reset & purgePropertyBrowserCache leave zero leftover data behind", () => {
  const lsMap = new Map();
  const mockLs = {
    get length() { return lsMap.size; },
    key: (i) => Array.from(lsMap.keys())[i] ?? null,
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(String(k), String(v)),
    removeItem: (k) => lsMap.delete(String(k)),
    clear: () => lsMap.clear()
  };
  const winObj = { __TAURI_INTERNALS__: { invoke: async () => null }, localStorage: mockLs };
  const sb = {
    window: winObj,
    document: { getElementById: () => null, querySelector: () => null, documentElement: { classList: { contains: () => false, toggle: () => {} } } },
    localStorage: mockLs,
    console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON, RegExp, Error, Promise, parseInt, parseFloat, isFinite,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    syncParametricPropertyRegistries: () => {}, applyPropertyClimateToCalculators: () => {},
    requestRender: () => {}, populatePresetSelect: () => {}
  };
  sb.globalThis = sb;
  const undoCode = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_history_undo.js"), "utf8");
  const aiCode = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_ai_assistant.js"), "utf8");
  vm.runInNewContext([propMgrCode, undoCode, aiCode, srcCode, wbsCode].join("\n"), sb);

  // Seed all 28 property localStorage keys + all in-memory stores
  const privApi = winObj.__pcPrivacyApi;
  privApi.PROPERTY_LOCAL_STORAGE_KEYS.forEach((k) => lsMap.set(k, "stale-value"));
  lsMap.set("parcelcraft_app_settings_v1", "{\"ownerName\":\"KeepForPropertyPurge\"}");
  winObj.__activePropertyProfile = { code: "HOME-9", name: "Private Home", address: "55 Secret Ln", owners: "Alex" };
  winObj.__activePropertyStructures = [{ id: "S1" }];
  winObj.__activePropertyRooms = [{ id: "R1" }];
  winObj.__activePropertySiteFeatures = [{ id: "F1" }];
  winObj.__activePropertyEquipment = [{ code: "EQ1" }];
  winObj.__wbsPlanData = { work_packages: [{ project_code: "WP-1" }] };
  winObj.__wbsState = { monthlyBudgetUsd: 9000, workPackages: { "WP-1": { status: "Done" } } };
  winObj.__drivePanelsRows = [{ panel_id: "P1" }];
  winObj.__panelCircuitEdits = [{ id: "PE1" }];
  winObj.__driveWaterRows = [{ run_id: "W1" }];
  winObj.__waterWinterState = [{ id: "WS1" }];
  winObj.__propertyAccounts = [{ id: "A1" }];
  winObj.__propertyLabTests = [{ id: "L1" }];
  winObj.__propertyExpenses = [{ id: "E1" }];
  winObj.__propertyHistory = [{ id: "H1" }];
  winObj.__maintenanceTasks = [{ id: "M1" }];
  winObj.__maintenanceLog = [{ id: "ML1" }];
  winObj.__customDataGaps = [{ id: "CG1" }];
  winObj.__dataGapsState = [{ id: "GS1" }];
  winObj.__fieldCaptureNotes = [{ id: "FN1" }];
  winObj.__contractorQuotes = [{ id: "Q1" }];
  winObj.__costBook = { diyHourlyRate: 95, overrides: { a: 1 } };
  winObj.__customBookmarks = [{ id: "B1" }];
  winObj.__customPhotoPins = [{ id: "PP1" }];
  winObj.__photoTagOverrides = { "a.jpg": { tag: "x" } };
  winObj.__shoppingChecklist = [{ id: "SH1" }];
  winObj.__inspectionChecklists = [{ id: "IN1" }];
  winObj.__registeredProperties = [{ id: "REG1" }];
  winObj.__parcelCraftActiveRichPack = { loaded: true };
  winObj.GROUND_JPG_B64 = "abc";
  sb.pushGlobalUndo({ label: "Secret Item", silent: true, undo: () => {} });
  assert.equal(sb.getGlobalUndoStackInfo().undoCount, 1);

  const clearedCount = privApi.purgePropertyBrowserCache();
  assert.equal(clearedCount, privApi.PROPERTY_LOCAL_STORAGE_KEYS.length);
  assert.equal(privApi.PROPERTY_LOCAL_STORAGE_KEYS.every((k) => !lsMap.has(k)), true);
  assert.equal(lsMap.has("parcelcraft_app_settings_v1"), true, "Property cache purge keeps app prefs");

  privApi.resetAllInMemoryPropertyState({ clearRegistry: true });
  assert.equal(winObj.__activePropertyProfile.address, "");
  assert.equal(winObj.__activePropertyProfile.owners, "");
  assert.equal(winObj.__activePropertyStructures.length, 0);
  assert.equal(winObj.__activePropertyRooms.length, 0);
  assert.equal(winObj.__activePropertySiteFeatures.length, 0);
  assert.equal(winObj.__activePropertyEquipment.length, 0);
  assert.equal(winObj.__wbsPlanData.work_packages.length, 0);
  assert.equal(Object.keys(winObj.__wbsState.workPackages).length, 0);
  assert.equal(winObj.__drivePanelsRows.length, 0);
  assert.equal(winObj.__panelCircuitEdits.length, 0);
  assert.equal(winObj.__driveWaterRows.length, 0);
  assert.equal(winObj.__waterWinterState.length, 0);
  assert.equal(winObj.__propertyAccounts.length, 0);
  assert.equal(winObj.__propertyLabTests.length, 0);
  assert.equal(winObj.__propertyExpenses.length, 0);
  assert.equal(winObj.__propertyHistory.length, 0);
  assert.equal(winObj.__maintenanceTasks.length, 0);
  assert.equal(winObj.__maintenanceLog.length, 0);
  assert.equal(winObj.__customDataGaps.length, 0);
  assert.equal(winObj.__dataGapsState.length, 0);
  assert.equal(winObj.__fieldCaptureNotes.length, 0);
  assert.equal(winObj.__contractorQuotes.length, 0);
  assert.equal(winObj.__customBookmarks.length, 0);
  assert.equal(winObj.__customPhotoPins.length, 0);
  assert.equal(Object.keys(winObj.__photoTagOverrides).length, 0);
  assert.equal(winObj.__shoppingChecklist.length, 0);
  assert.equal(winObj.__inspectionChecklists.length, 0);
  assert.equal(winObj.__registeredProperties.length, 0);
  assert.equal(winObj.__parcelCraftActiveRichPack, null);
  assert.equal(winObj.GROUND_JPG_B64, "");
  assert.equal(sb.getGlobalUndoStackInfo().undoCount, 0);
  const resetScens = sb.getState ? sb.getState().scenarios : (winObj.__pcScenarioApi ? winObj.__pcScenarioApi.getState().scenarios : []);
  assert.equal(resetScens.length, 1);
  assert.equal(resetScens[0].locked, true);
});

async function checkAsync(name, fn) {
  await fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

await checkAsync("124. Settings Privacy & Wipe Personal Data UI, Rust wipe commands & full wipe round-trip", async () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const dbRs = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "db.rs"), "utf8");
  const libRs = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");

  [
    "set-privacy-status",
    "set-wipe-managed-props",
    "btn-clear-temp-cache",
    "btn-wipe-personal-prompt",
    "set-wipe-confirm-box",
    "btn-wipe-personal-confirm",
    "btn-wipe-personal-cancel"
  ].forEach((id) => assert.ok(html.includes(`id="${id}"`), `Missing Settings privacy element #${id}`));
  assert.match(html, /var\(--accent-red\)/);
  assert.match(dbRs, /pub fn wipe_registry_personal_data_db/);
  assert.match(dbRs, /PRAGMA wal_checkpoint\(TRUNCATE\); VACUUM;/);
  assert.match(libRs, /fn clear_webview_temp_cache/);
  assert.match(libRs, /fn wipe_local_personal_data/);
  assert.match(libRs, /clear_all_browsing_data\(\)/);

  const lsMap = new Map([
    ["parcelcraft_wbs_plan_v1", "{\"work_packages\":[{\"project_code\":\"WP-1\"}]}"],
    ["parcelcraft_app_settings_v1", "{\"ownerName\":\"Private User\"}"],
    ["parcelcraft_onboarding_done_v1", "1"]
  ]);
  const ssMap = new Map([["temp_key", "secret"]]);
  let lsSetAfterWipe = false;
  const mockLs = {
    get length() { return lsMap.size; },
    key: (i) => Array.from(lsMap.keys())[i] ?? null,
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => { lsSetAfterWipe = true; lsMap.set(String(k), String(v)); },
    removeItem: (k) => lsMap.delete(String(k)),
    clear: () => lsMap.clear()
  };
  const mockSs = { clear: () => ssMap.clear() };
  const invoked = [];
  const makeEl = (id) => ({
    id, value: "", checked: false, disabled: false, textContent: "", title: "", className: "",
    style: { display: id === "set-wipe-confirm-box" ? "none" : "block" },
    setAttribute: () => {}, querySelector: () => null, addEventListener: () => {}
  });
  const els = new Map();
  const getEl = (id) => { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); };
  let wizardOpenedStep = null;
  let appliedUx = null;
  let appliedText = null;
  const winObj = {
    __TAURI_INTERNALS__: {
      invoke: async (cmd, args) => {
        invoked.push({ cmd, args });
        if (cmd === "clear_webview_temp_cache") return true;
        if (cmd === "wipe_local_personal_data") return { propertiesDisconnected: 1, preferencesCleared: 4, browsingDataCleared: true, managedPropertiesRemoved: Boolean(args && args.includeManagedProperties), vacuumed: true };
        return null;
      }
    },
    localStorage: mockLs,
    sessionStorage: mockSs
  };
  const sb = {
    window: winObj,
    document: {
      visibilityState: "hidden",
      getElementById: (id) => getEl(id),
      querySelector: () => null,
      addEventListener: () => {},
      documentElement: { classList: { contains: () => false, toggle: () => {} } }
    },
    localStorage: mockLs,
    sessionStorage: mockSs,
    applyUxModeToDom: (m) => { appliedUx = m; },
    applyTextScaleToDom: (t) => { appliedText = t; },
    openOnboardingWizard: (s) => { wizardOpenedStep = s; },
    renderSetupChecklistUI: () => {},
    console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON, RegExp, Error, Promise, parseInt, parseFloat, isFinite,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {}
  };
  sb.globalThis = sb;
  vm.runInNewContext([propMgrCode, bridgeSrc].join("\n"), sb);

  // Confirm startup purged legacy property key automatically
  assert.equal(lsMap.has("parcelcraft_wbs_plan_v1"), false);
  // Seed owner name & test prompt + clear cache + confirm wipe
  getEl("set-owner-name").value = "Private Owner";
  getEl("set-owner-email").value = "private@example.com";
  getEl("set-wipe-managed-props").checked = true;
  assert.equal(winObj.promptWipePersonalDataUI(true), true);
  assert.equal(getEl("set-wipe-confirm-box").style.display, "flex");

  const cacheRes = await winObj.clearTemporaryAppCacheUI();
  assert.equal(cacheRes.ok, true);
  assert.equal(invoked.some((c) => c.cmd === "clear_webview_temp_cache"), true);

  lsSetAfterWipe = false;
  const wipeRes = await winObj.confirmWipePersonalDataUI();
  assert.equal(wipeRes.ok, true);
  const wipeCall = invoked.find((c) => c.cmd === "wipe_local_personal_data");
  assert.ok(wipeCall && wipeCall.args.includeManagedProperties === true);
  assert.equal(lsMap.size, 0, "All localStorage entries must be erased on wipe");
  assert.equal(ssMap.size, 0, "sessionStorage must be erased on wipe");
  assert.equal(lsSetAfterWipe, false, "Wipe must not write preferences back into localStorage");
  assert.equal(getEl("set-owner-name").value, "");
  assert.equal(getEl("set-owner-email").value, "");
  assert.equal(getEl("brand-property-btn").textContent, "New Property");
  assert.equal(appliedUx, "simple");
  assert.equal(appliedText, "standard");
  assert.equal(wizardOpenedStep, null, "Settings Privacy must stay open showing completion receipt until Done — Start Fresh is clicked");
  assert.equal(getEl("set-wipe-progress-box").style.display, "flex");
  assert.equal(getEl("set-wipe-done-row").style.display, "flex");
  assert.match(getEl("set-wipe-progress-box").innerHTML, /4 settings cleared/);
  assert.match(getEl("set-wipe-progress-box").innerHTML, /1 property link removed/);
  winObj.finishWipeAndStartFreshUI();
  assert.equal(wizardOpenedStep, 0);
});

check("125. v7.0.0 nested-page UI overhaul, collapsible sidebar, breadcrumbs, Settings sections, wipe banner & zero mini-scrollboxes", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  const wsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_workspace_shell.js"), "utf8");
  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const dashSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_dashboard.js"), "utf8");
  const propSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  const deedSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_deed_parser.js"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");

  // All 6 secondary workflow modals converted to full-window nested .ws-page views
  ["cmd-modal", "settings-modal", "bookmark-modal", "guide-modal", "onboarding-modal", "ai-assistant-modal"].forEach((mid) => {
    const rx = new RegExp(`id="${mid}"[^>]*class="cmd-backdrop ws-page"`);
    assert.match(html, rx, `Expected #${mid} to use ws-page in shell_template.html`);
    assert.match(distHtml, rx, `Expected #${mid} to use ws-page in dist/index.html`);
  });

  // Typography scale (15px base / 17px large) & Light-Mode border-color blue-text bug fix
  assert.match(html, /font-size:\s*15px/);
  assert.match(html, /font-size:\s*17px/);
  assert.match(html, /:not\(\[style\*="border-color:/);
  assert.match(distHtml, /:not\(\[style\*="border-color:/);

  // Collapsible 224px sidebar & Settings 7-section layout
  assert.match(html, /id="btn-sidebar-toggle"/);
  assert.match(html, /body\.sidebar-collapsed/);
  ["general", "appearance", "estimates", "backups", "ai", "privacy", "updates"].forEach((sec) => {
    assert.ok(html.includes(`data-settings-nav="${sec}"`), `Missing Settings nav button for "${sec}"`);
    assert.ok(html.includes(`data-settings-sec="${sec}"`), `Missing Settings section for "${sec}"`);
  });
  assert.ok(html.includes('id="set-wipe-progress-box"'));
  assert.match(bridgeSrc, /setSettingsSection\s*=/);
  assert.match(bridgeSrc, /__pcLastWipeSummary/);

  // Zero cramped mini-scrollbox traps in Dashboard, Properties, Deed Parser & Engineering CAD
  [
    ["parcelcraft_dashboard.js", dashSrc, /max-height:\s*(195|275)px/],
    ["parcelcraft_property_manager.js", propSrc, /max-height:\s*(360|430)px/],
    ["parcelcraft_deed_parser.js", deedSrc, /max-height:\s*210px/],
    ["parcelcraft_engineering_cad.js", engSrc, /max-height:\s*390px/]
  ].forEach(([name, src, rx]) => {
    assert.doesNotMatch(src, rx, `Found cramped mini-scrollbox trap in ${name}`);
  });

  // Sandbox test for sidebar collapse toggle, breadcrumb & goBackWorkspace history
  const crumbEl = { innerHTML: "", textContent: "" };
  const toggleEl = { setAttribute: () => {} };
  const classes = new Set();
  const ls = new Map();
  const modals = {};
  ["wbs-modal", "utilities-modal", "settings-modal", "dashboard-modal", "field-docs-modal", "property-modal", "guide-modal", "onboarding-modal", "ai-assistant-modal", "bookmark-modal", "cmd-modal"].forEach((id) => {
    modals[id] = { style: { display: "none" }, querySelector: () => null };
  });
  const wsSb = {
    document: {
      readyState: "complete",
      body: { classList: { toggle: (c, f) => (f ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) } },
      getElementById: (id) => (id === "ws-breadcrumb" ? crumbEl : (id === "btn-sidebar-toggle" ? toggleEl : (modals[id] || null))),
      querySelector: () => null,
      addEventListener: () => {}
    },
    localStorage: { getItem: (k) => ls.get(k) || null, setItem: (k, v) => ls.set(k, v) },
    dispatchEvent: () => {},
    Event: function (t) { this.type = t; },
    console, Set, Map, Array, Object, String, Boolean, JSON
  };
  wsSb.window = wsSb;
  wsSb.globalThis = wsSb;
  vm.runInNewContext(wsSrc, wsSb);
  assert.equal(wsSb.isSidebarCollapsed(), false);
  assert.equal(wsSb.toggleSidebarCollapsed(), true);
  assert.equal(classes.has("sidebar-collapsed"), true);
  assert.equal(ls.get("parcelcraft_sidebar_collapsed_v1"), "1");
  assert.equal(wsSb.toggleSidebarCollapsed(false), false);

  wsSb.setActiveWorkspace("projects");
  wsSb.setActiveWorkspace("settings");
  assert.equal(wsSb.getActiveWorkspace(), "settings");
  wsSb.setWorkspaceBreadcrumb([{ label: "Settings", onClick: () => {} }, { label: "Privacy & Reset" }]);
  assert.match(crumbEl.innerHTML, /Privacy &amp; Reset/);
  assert.equal(wsSb.goBackWorkspace("3d"), "projects");

  // Setup Step 0 renders 'Personal Data Wipe Verified' banner when __pcLastWipeSummary is present
  const domNodes = {
    "onboarding-modal": { style: { display: "none" } },
    "onb-step-indicator": { innerHTML: "" },
    "onb-body": { innerHTML: "", querySelector: () => null },
    "onb-footer": { innerHTML: "" }
  };
  const onbSb = {
    console, Math, Number, Array, Map, Set, JSON, Date, RegExp, String, Object, Boolean, Infinity, isFinite,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: {
      documentElement: { classList: { toggle: () => {}, contains: () => true } },
      getElementById: (id) => domNodes[id] || null,
      querySelector: () => null
    },
    __pcLastWipeSummary: { steps: ["Contact details cleared", "Temporary app cache erased"] },
    getActivePropertyProfile: () => ({ code: "PROP-01", name: "New Property", lotWidthFt: 200, lotDepthFt: 200, acreage: 0.92 }),
    setActivePropertyProfile: () => {},
    setPropertyStructuresList: () => {},
    showDesktopToast: () => {},
    requestRender: () => {}
  };
  onbSb.window = onbSb;
  onbSb.globalThis = onbSb;
  vm.runInNewContext(onbSrc, onbSb);
  onbSb.openOnboardingWizard(0);
  assert.match(domNodes["onb-body"].innerHTML, /Personal Data Wipe Verified/);
  assert.match(domNodes["onb-body"].innerHTML, /Temporary app cache erased/);
});

check("126. Zero leaked legacy building footprints & empty-property CAD SVG safety", () => {
  const srcDirPath = path.join(rootDir, "app-src");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  const banned = [
    ["REF_COMPOUND_", "FOOTPRINTS"].join(""),
    ["Bl", "dg 4"].join(""),
    ["Bl", "dg 6"].join(""),
    ["48", "x153"].join(""),
    ["Broo", "der"].join(""),
    ["140' Well ", "Borehole"].join("")
  ];
  const rx = new RegExp(banned.join("|"), "i");
  for (const file of fs.readdirSync(srcDirPath)) {
    const txt = fs.readFileSync(path.join(srcDirPath, file), "utf8");
    const hit = txt.match(rx);
    assert.equal(hit, null, `Legacy footprint leak in app-src/${file}: ${hit && hit[0]}`);
  }
  assert.equal(distHtml.match(rx), null, "Legacy footprint leak found in dist/index.html");

  const engSrc = fs.readFileSync(path.join(srcDirPath, "parcelcraft_engineering_cad.js"), "utf8");
  const sb = {
    console, Math, Number, Array, Map, Set, JSON, Date, RegExp, String, Object, Boolean, Infinity, isFinite,
    document: { getElementById: () => null, querySelector: () => null, createElement: () => ({ style: {} }) },
    getPropertyStructuresList: () => [],
    getActivePropertyProfile: () => ({ code: "PROP-01", name: "Blank Property", lotWidthFt: 200, lotDepthFt: 200 }),
    getActiveScenario: () => ({ id: "SCEN-EMPTY", name: "Baseline", elements: [], demolishedIds: [] }),
    STRUCT_BOUNDS: {},
    ITEMS: {},
    escHtml: (s) => String(s == null ? "" : s)
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(engSrc, sb);
  const svg = sb.buildScenarioSvgPlan({ id: "SCEN-EMPTY", name: "Baseline", elements: [], demolishedIds: [] });
  assert.match(svg, /No buildings or planned changes yet/);
  assert.equal(svg.match(rx), null, "SVG plan leaked legacy building identifier on blank property");
});

check("127. Durable ParcelCraft Design System documentation & 3-theme token contract", () => {
  const dsPath = path.join(rootDir, "docs", "DESIGN_SYSTEM.md");
  assert.ok(fs.existsSync(dsPath), "docs/DESIGN_SYSTEM.md must exist");
  const dsText = fs.readFileSync(dsPath, "utf8");
  ["Fill-vs-Text", "--primary-text", "--pc-focus-ring", "--on-accent-green", "prefers-reduced-motion", "forced-colors", "New Feature Definition of Done"].forEach((term) => {
    assert.ok(dsText.includes(term), `docs/DESIGN_SYSTEM.md missing required section/term: ${term}`);
  });
  const agentsText = fs.readFileSync(path.join(rootDir, "AGENTS.md"), "utf8");
  assert.ok(agentsText.includes("docs/DESIGN_SYSTEM.md"), "AGENTS.md must point to docs/DESIGN_SYSTEM.md");

  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  ["--primary-text", "--on-accent-green", "--pc-focus-ring", "--danger", "--danger-foreground", "--pc-space-4", "prefers-reduced-motion", "forced-colors"].forEach((tok) => {
    assert.ok(distHtml.includes(tok), `dist/index.html missing Design System token/query: ${tok}`);
  });
});

check("128. Accessibility landmarks, shell isolation, aria-current, document.title & labeled controls", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const wsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_workspace_shell.js"), "utf8");
  const eqSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_equipment_search.js"), "utf8");

  assert.match(html, /<main\s+id="main-workspace-region"/);
  assert.match(html, /class="pc-skip-link"/);
  assert.match(wsSrc, /\.inert\s*=\s*isNot3d/);
  assert.match(wsSrc, /aria-hidden/);
  assert.match(wsSrc, /aria-current/);
  assert.match(wsSrc, /document\.title\s*=/);
  assert.match(eqSrc, /role="option"/);

  // Scan shell_template.html for symbol-only buttons missing aria-label
  const btnRx = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
  const symbolOnlyRx = /^(&times;|×|✕|↻|\?|\+|-|−|&minus;|◎|&larr;|&rarr;)$/i;
  const missing = [];
  let m;
  while ((m = btnRx.exec(html)) !== null) {
    const attrs = m[1];
    const inner = m[2].replace(/<[^>]+>/g, "").trim();
    if (symbolOnlyRx.test(inner) && !/aria-label\s*=/.test(attrs)) {
      missing.push(`${inner} (${attrs.slice(0, 60)})`);
    }
  }
  assert.deepEqual(missing, [], `Symbol-only buttons missing aria-label: ${missing.join(", ")}`);
});

check("129. Keyboard dispatcher invariants, global Ctrl+Z, Alt+1..6 & Escape sub-view step-back", () => {
  const inputSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_viewport_input.js"), "utf8");
  const propSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");

  assert.match(inputSrc, /tag === "SELECT"/, "SELECT elements must count as typing contexts");
  assert.match(inputSrc, /getElementById\("cmd-modal"\)/, "Search guard must check live cmd-modal DOM visibility");
  assert.match(inputSrc, /ai-assistant-modal[\s\S]{0,160}closeAiAssistantModal/);
  assert.match(inputSrc, /pt-lightbox-modal[\s\S]{0,160}closePhotoTimelineLightbox/);
  assert.match(inputSrc, /wsMap\s*=\s*\{\s*"1":\s*"home"/);

  const undoIdx = inputSrc.indexOf('e.key.toLowerCase() === "z" && !typing');
  assert.ok(undoIdx > 0, "Global Ctrl+Z handler missing");
  ["dashboard-modal", "property-modal", "wbs-modal", "utilities-modal", "field-docs-modal"].forEach((mid) => {
    const modalIdx = inputSrc.indexOf(`getElementById("${mid}")`, inputSrc.indexOf("window.addEventListener(\"keydown\""));
    assert.ok(modalIdx > undoIdx, `Global Ctrl+Z must execute BEFORE ${mid} early-return guard`);
  });

  assert.match(propSrc, /function stepBackPropertySubView\s*\(/);
  assert.match(wbsSrc, /function stepBackWbsSubView\s*\(/);
  assert.match(inputSrc, /stepBackPropertySubView\(\)/);
  assert.match(inputSrc, /stepBackWbsSubView\(\)/);
});

check("130. Toast wrapping, semantic map subtitle & plain-English Global Search", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const eqSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_equipment_search.js"), "utf8");

  const toastLine = (html.match(/id="desktop-toast-path"[^>]*>/) || [""])[0];
  assert.ok(toastLine.length > 0, "#desktop-toast-path missing");
  assert.doesNotMatch(toastLine, /word-break:\s*break-all/i, "Toast text must not force mid-word breaks");

  const mapSubLine = (html.match(/id="map-place-sub"[^>]*>/) || [""])[0];
  assert.ok(mapSubLine.length > 0, "#map-place-sub missing");
  assert.doesNotMatch(mapSubLine, /#94a3b8/i, "#map-place-sub must use semantic muted token");

  assert.match(eqSrc, /kind:\s*"workspace"/, "Search must include workspace navigation entries");
  assert.match(eqSrc, /setActiveWorkspace\("3d"\)/, "Search must switch to 3D workspace before running 3D actions");
  assert.match(eqSrc, /escHtml\(r\.title\)/, "Search results must escape titles with escHtml");
  assert.doesNotMatch(eqSrc, /BIM Object Tree Outliner/, "Search copy must stay plain English");
});

check("131. Automated WCAG AA contrast math gate across Dark, Light & High-Contrast themes", () => {
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  const parseBlockVars = (selectorRx) => {
    const m = distHtml.match(selectorRx);
    assert.ok(m, `Missing CSS theme block for ${selectorRx}`);
    const vars = {};
    const pairRx = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
    let pm;
    while ((pm = pairRx.exec(m[1])) !== null) vars[pm[1]] = pm[2].trim();
    return vars;
  };
  const hexToRgb = (hex) => {
    const h = String(hex || "").replace(/^#/, "");
    assert.match(h, /^[0-9a-f]{6}$/i, `Expected 6-digit hex color, got "${hex}"`);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const relLum = (hex) => {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const themes = [
    ["Dark (:root)", parseBlockVars(/:root\s*\{([^}]+)\}/)],
    ["Light (html.light)", parseBlockVars(/html\.light\s*\{([^}]+)\}/)],
    ["High-Contrast (html.high-contrast)", parseBlockVars(/html\.high-contrast\s*\{([^}]+)\}/)]
  ];
  const textTokens = ["--foreground", "--muted-foreground", "--primary-text", "--accent-sky", "--accent-green", "--accent-amber", "--accent-red"];
  for (const [label, vars] of themes) {
    for (const bgTok of ["--surface-card", "--surface-page"]) {
      for (const fgTok of textTokens) {
        const cr = contrastRatio(vars[fgTok], vars[bgTok]);
        assert.ok(cr >= 4.5, `${label}: ${fgTok} (${vars[fgTok]}) on ${bgTok} (${vars[bgTok]}) contrast ${cr.toFixed(2)}:1 < 4.5:1`);
      }
    }
    [
      ["--primary-foreground", "--primary"],
      ["--danger-foreground", "--danger"],
      ["--on-accent-green", "--accent-green"]
    ].forEach(([fgTok, bgTok]) => {
      const cr = contrastRatio(vars[fgTok], vars[bgTok]);
      assert.ok(cr >= 4.5, `${label}: ${fgTok} (${vars[fgTok]}) on ${bgTok} (${vars[bgTok]}) contrast ${cr.toFixed(2)}:1 < 4.5:1`);
    });
  }
});

check("132. Enterprise UI standards, zero emojis, flat sheet primitives & draft save state", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  const dashSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_dashboard.js"), "utf8");
  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const dsText = fs.readFileSync(path.join(rootDir, "docs", "DESIGN_SYSTEM.md"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const inputSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_viewport_input.js"), "utf8");

  const emojiRx = /[\u{1F300}-\u{1FAFF}\u{26A0}\u{26A1}\u{270F}\u{2728}]/u;
  assert.doesNotMatch(html, emojiRx, "shell_template.html must not contain decorative cartoon emojis");
  assert.doesNotMatch(dashSrc, emojiRx, "parcelcraft_dashboard.js must not contain decorative cartoon emojis");
  assert.doesNotMatch(onbSrc, emojiRx, "parcelcraft_onboarding_ux.js must not contain decorative cartoon emojis");

  [".pc-sheet", ".pc-list-row", ".pc-metric-strip", ".pc-subnav-layout", ".pc-btn-ghost", ".pc-action-item"].forEach((cls) => {
    assert.ok(distHtml.includes(cls), `dist/index.html missing enterprise primitive ${cls}`);
    assert.ok(dsText.includes(cls), `docs/DESIGN_SYSTEM.md missing enterprise primitive ${cls}`);
  });

  const gapChipMatch = distHtml.match(/\.gap-chip\s*\{([^}]+)\}/);
  assert.ok(gapChipMatch && /font-family\s*:\s*inherit/i.test(gapChipMatch[1]), ".gap-chip must inherit UI sans-serif font");
  assert.match(distHtml, /\.equip-badge::before\s*\{/, ".equip-badge must render quiet dot indicator via ::before");

  assert.match(html, /id="wbs-actions-menu"/, "Projects header must collapse secondary exports into #wbs-actions-menu");
  assert.match(wbsSrc, /function toggleWbsActionsMenu\(/);
  assert.match(inputSrc, /wbs-actions-menu[\s\S]{0,140}toggleWbsActionsMenu\(false\)/);

  assert.match(bridgeSrc, /"Local Draft"/, "Save pill must support calm neutral Local Draft state");
  assert.match(bridgeSrc, /no active property selected/i, "trackedSaveInvoke must map missing active property error to draft state");
});

check("133. v7.1 enterprise UI polish: codebase-wide zero emojis, single-purpose tabs, page primitives, dl.pc-facts cells & zero regional code leaks", () => {
  const srcDirPath = path.join(rootDir, "app-src");
  const html = fs.readFileSync(path.join(srcDirPath, "shell_template.html"), "utf8");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  const dsText = fs.readFileSync(path.join(rootDir, "docs", "DESIGN_SYSTEM.md"), "utf8");

  // 1. Codebase-wide zero decorative emojis across every file in app-src/
  const fullEmojiRx = /[\u{1F300}-\u{1FAFF}\u{26A0}\u{26A1}\u{270F}\u{2728}\u{2B50}\u{2328}]/u;
  for (const file of fs.readdirSync(srcDirPath)) {
    if (!/\.(js|html)$/i.test(file)) continue;
    const txt = fs.readFileSync(path.join(srcDirPath, file), "utf8");
    const hit = txt.match(fullEmojiRx);
    assert.equal(hit, null, `Decorative emoji "${hit && hit[0]}" found in app-src/${file}`);
  }

  // 2. Global search button sits inside .top-right after #btn-inspector-toggle
  const topRightIdx = html.indexOf('<div class="top-right">');
  const inspIdx = html.indexOf('id="btn-inspector-toggle"');
  const searchIdx = html.indexOf('id="btn-search"');
  assert.ok(topRightIdx > 0 && inspIdx > topRightIdx && searchIdx > inspIdx, "#btn-search must be anchored in .top-right after #btn-inspector-toggle");

  // 3. Zero '&' combined labels across workspace tabs and Settings section navigation
  const tabBtnRx = /<button\b[^>]*(?:id="(?:prop|wbs|util|fdoc|engcad)-tab-[^"]+"|data-settings-nav="[^"]+")[^>]*>([\s\S]*?)<\/button>/gi;
  let tm;
  while ((tm = tabBtnRx.exec(html)) !== null) {
    const label = tm[1].replace(/<svg[\s\S]*?<\/svg>/gi, "").replace(/<[^>]+>/g, "").trim();
    assert.ok(label.length > 0, `Empty workspace/settings tab label in: ${tm[0].slice(0, 80)}`);
    assert.doesNotMatch(label, /&amp;|&/, `Combined '&' tab label forbidden in enterprise UI: "${label}"`);
  }

  // 4. Enterprise v7.1 CSS primitives & dirty-state contracts compiled and documented
  [
    "--pc-page-max",
    ".pc-set-card",
    ".pc-set-row",
    ".pc-group-head",
    ".pc-state",
    ".pc-status-tag",
    ".pc-alert",
    ".pc-item-row",
    ".pc-meter",
    ".pc-facts",
    "settings-save-note",
    "markPropertyDetailsDirty"
  ].forEach((tok) => {
    assert.ok(distHtml.includes(tok), `dist/index.html missing v7.1 enterprise primitive/hook: ${tok}`);
    assert.ok(dsText.includes(tok), `docs/DESIGN_SYSTEM.md missing v7.1 enterprise primitive/hook: ${tok}`);
  });

  // 5. Every dl.pc-facts block wraps <dt>/<dd> pairs in <div> cells (no bare <dt> children)
  const bareDtInFactsRx = /<dl\s+class="pc-facts[^"]*">\s*<dt>/;
  for (const file of fs.readdirSync(srcDirPath)) {
    if (!/\.(js|html)$/i.test(file)) continue;
    const txt = fs.readFileSync(path.join(srcDirPath, file), "utf8");
    assert.doesNotMatch(txt, bareDtInFactsRx, `Bare <dt> inside dl.pc-facts (missing <div> cell wrapper) in app-src/${file}`);
  }

  // 6. Zero regional code prefixes & zero '+ ' button prefixes across app-src/
  const regionalRx = /\b(MI\s+OSHA|MISS\s+DIG|MDOT\s+21AA|MI\s+IMC)\b/;
  const plusBtnRx = />\s*\+\s+(?:Door|Window|Add\b)/;
  for (const file of fs.readdirSync(srcDirPath)) {
    if (!/\.(js|html)$/i.test(file)) continue;
    const txt = fs.readFileSync(path.join(srcDirPath, file), "utf8");
    const regHit = txt.match(regionalRx);
    assert.equal(regHit, null, `Regional code prefix "${regHit && regHit[0]}" found in app-src/${file}`);
    const plusHit = txt.match(plusBtnRx);
    assert.equal(plusHit, null, `Redundant "+ " button prefix "${plusHit && plusHit[0]}" found in app-src/${file}`);
  }
});

check("134. v7.2 OOUX & 2-level IA invariants: 6-noun home map, max 2-level depth, contextual header CTAs, vocabulary disambiguation & 5-tab spatial 3D drawer", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const utilSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js"), "utf8");
  const propSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  const fdocSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  const dsText = fs.readFileSync(path.join(rootDir, "docs", "DESIGN_SYSTEM.md"), "utf8");

  // 1. Strict 2-level tab count & exact OOUX tab IDs per workspace (5-6 tabs max)
  const extractWorkspaceTabIds = (modalId) => {
    const start = html.indexOf(`id="${modalId}"`);
    assert.ok(start > 0, `Missing #${modalId}`);
    const segStart = html.indexOf('<div class="seg-bar"', start);
    const segEnd = html.indexOf("</div>", segStart);
    const segSlice = html.slice(segStart, segEnd);
    return [...segSlice.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  };

  assert.deepEqual(
    extractWorkspaceTabIds("property-modal"),
    ["prop-tab-profile", "prop-tab-land", "prop-tab-site", "prop-tab-rooms", "prop-tab-switch"],
    "Property workspace must expose exactly 5 canonical 2-level tabs"
  );
  assert.deepEqual(
    extractWorkspaceTabIds("wbs-modal"),
    ["wbs-tab-packages", "wbs-tab-schedule", "wbs-tab-tools", "wbs-tab-bids", "wbs-tab-shopping", "wbs-tab-cashflow"],
    "Projects workspace must expose exactly 6 chronological 2-level tabs"
  );
  assert.deepEqual(
    extractWorkspaceTabIds("utilities-modal"),
    ["util-tab-panels", "util-tab-water", "util-tab-equipment", "util-tab-calculators", "util-tab-accounts", "util-tab-labs"],
    "Utilities workspace must expose exactly 6 canonical 2-level tabs"
  );
  assert.deepEqual(
    extractWorkspaceTabIds("field-docs-modal"),
    ["fdoc-tab-photos", "fdoc-tab-docs", "fdoc-tab-notes", "fdoc-tab-gaps", "fdoc-tab-binder"],
    "Library workspace must expose exactly 5 in-page 2-level tabs"
  );

  // 2. Zero 3rd/4th-level vertical .pc-subnav-rail sidebars inside tabbed workspaces
  [
    ["parcelcraft_wbs_portfolio.js", wbsSrc],
    ["parcelcraft_utilities_studio.js", utilSrc],
    ["parcelcraft_property_manager.js", propSrc],
    ["parcelcraft_field_docs.js", fdocSrc]
  ].forEach(([fname, src]) => {
    assert.doesNotMatch(src, /pc-subnav-rail/, `${fname} must not render nested 3rd-level .pc-subnav-rail sidebars`);
  });

  // 3. Contextual header primary CTAs exist across all 4 multi-tab workspaces
  ["btn-prop-primary", "btn-wbs-new-top", "btn-util-equip", "btn-fdoc-primary"].forEach((ctaId) => {
    assert.ok(html.includes(`id="${ctaId}"`), `Missing contextual header CTA #${ctaId} in shell_template.html`);
  });
  assert.match(wbsSrc, /function syncWbsContextualHeaderCta\(/);
  assert.match(utilSrc, /function syncUtilitiesContextualHeaderCta\(/);
  assert.match(propSrc, /function syncPropertyContextualHeaderCta\(/);
  assert.match(fdocSrc, /function syncFieldDocsContextualHeaderCta\(/);
  assert.doesNotMatch(html, /id="btn-lib-photos"|id="btn-lib-docs"/, "Library header must not redirect Photos/Documents out to 3D drawer");

  // 4. Vocabulary disambiguation for the 5-way 'Plan' collision
  assert.match(html, /id="cam-plan"[^>]*>Top view</);
  assert.match(html, /id="scenario-picker-btn"[^>]*aria-label="Design option selector"/);
  assert.match(html, /id="btn-dock-floorplan"[^>]*openFloorplanSketcherModal[\s\S]{0,220}<span>Room sketch<\/span>/);
  assert.match(wbsSrc, /2D sheets/);

  // 5. Spatial 3D drawer purity: exact 5 in-canvas tabs, all calling setLeftTab(...)
  const drawerMatch = html.match(/<div class="drawer-tabs"[\s\S]*?<\/div>/);
  assert.ok(drawerMatch, "Missing .drawer-tabs");
  const drawerBtns = [...drawerMatch[0].matchAll(/<button\b[^>]*id="([^"]+)"[^>]*onclick="([^"]+)"[^>]*>([^<]+)<\/button>/g)];
  assert.equal(drawerBtns.length, 5, `Expected exactly 5 spatial tabs in .drawer-tabs, found ${drawerBtns.length}`);
  assert.deepEqual(
    drawerBtns.map((m) => [m[1], m[3].trim()]),
    [
      ["tab-btn-explorer", "Items"],
      ["tab-btn-planner", "Build"],
      ["tab-btn-layers", "Layers"],
      ["tab-btn-bookmarks", "Views"],
      ["tab-btn-photos", "Pins"]
    ]
  );
  drawerBtns.forEach(([full, id, onclickAttr]) => {
    assert.match(onclickAttr, /^setLeftTab\('/, `3D drawer tab #${id} must toggle inline via setLeftTab(...) instead of leaving 3D: ${onclickAttr}`);
  });
  assert.match(html, /id="pane-bookmarks"/, "Expected inline #pane-bookmarks inside 3D drawer");
  assert.match(dsText, /Five Governing Information Architecture Laws/);
});

check("135. v7.3 User Story Governance Matrix, >=12px floor, zero-bleed multi-property switch, 1-click remediation handoffs & WCAG 2.5.7 controls", () => {
  // 1. Governance matrix completeness (120 atomic stories + 12 E2E journeys + 7 gates)
  const matrixPath = path.join(rootDir, "docs", "USER_STORY_AUDIT_MATRIX.md");
  assert.equal(fs.existsSync(matrixPath), true, "Missing docs/USER_STORY_AUDIT_MATRIX.md");
  const matrixMd = fs.readFileSync(matrixPath, "utf8");
  for (let i = 1; i <= 120; i++) {
    const id = `US-${String(i).padStart(3, "0")}`;
    assert.ok(matrixMd.includes(id), `Missing ${id} in docs/USER_STORY_AUDIT_MATRIX.md`);
  }
  for (let i = 1; i <= 12; i++) {
    const eid = `E2E-${String(i).padStart(2, "0")}`;
    assert.ok(matrixMd.includes(eid), `Missing ${eid} in docs/USER_STORY_AUDIT_MATRIX.md`);
  }
  ["G1", "G2", "G3", "G4", "G5", "G6", "G7"].forEach((gid) => {
    assert.ok(matrixMd.includes(`| **${gid}.`), `Missing gate ${gid} in docs/USER_STORY_AUDIT_MATRIX.md`);
  });

  // 2. Gate G7 static CSS & inline style typography floor (>= 12px across app-src)
  const appFiles = fs.readdirSync(path.join(rootDir, "app-src")).filter((f) => f.endsWith(".html") || f.endsWith(".js"));
  for (const fname of appFiles) {
    const content = fs.readFileSync(path.join(rootDir, "app-src", fname), "utf8");
    const subPxMatches = [...content.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/gi)];
    for (const m of subPxMatches) {
      const px = Number(m[1]);
      assert.ok(px >= 12, `Gate G7 violation in app-src/${fname}: font-size ${px}px < 12px (${m[0]})`);
    }
    const subRemMatches = [...content.matchAll(/font-size\s*:\s*(0\.\d+)rem/gi)];
    for (const m of subRemMatches) {
      const rem = Number(m[1]);
      assert.ok(rem >= 0.75, `Gate G7 violation in app-src/${fname}: font-size ${rem}rem < 0.75rem (${m[0]})`);
    }
  }

  // 3. Browser/local submitCreateNewProperty zero-bleed isolation (US-006, E2E-09)
  const iso = makeSandbox();
  const domMap = new Map();
  const makeInput = (val = "") => ({ value: String(val), focus: () => {}, scrollIntoView: () => {} });
  iso.sandbox.document.getElementById = (id) => domMap.get(id) || null;
  iso.propApi.applyPropertySeedBundle({
    profile: { code: "PROP-A", name: "First Private Parcel" },
    structures: [{ id: "STR-01", name: "Main Residence", category: "Residence", xFt: 80, yFt: 90, widthFt: 40, lengthFt: 30, eaveFt: 9, ridgeFt: 16 }],
    rooms: [{ id: "RM-BLEED-1", structId: "STR-01", name: "Secret Vault Room", level: "L1", widthFt: 12, lengthFt: 14 }],
    accounts: [{ id: "AC-BLEED-1", serviceType: "Electric", provider: "Test Power", accountNumber: "9988", monthlyEstUsd: 120 }],
    labTests: [{ id: "LAB-BLEED-1", sampleType: "Well Water", labName: "Test Lab", overallResult: "PASS", analyteSummary: "pH 7.1" }],
    expenses: [{ id: "EXP-BLEED-1", date: "2026-04-01", vendor: "Test Lumber", basisType: "CAPITAL_BASIS", amountUsd: 1200, description: "Framing" }],
    history: [{ id: "HI-BLEED-1", eventDate: "1990", eraType: "Construction", structureId: "STR-01", title: "Built house" }]
  }, false);
  iso.fieldDocsApi.saveFieldNotesList([{ id: "NOTE-BLEED-1", targetId: "STR-01", category: "Measurement", text: "Private Property A note", createdAt: "2026-04-01" }], true);
  iso.fieldDocsApi.addCustomDataGap({ gapId: "GAP-BLEED-1", targetName: "Property A Gap", group: "Buildings", summary: "Private Property A checklist item" });
  assert.equal(iso.propApi.getPropertyRoomsList().length, 1);
  assert.equal(iso.wbsApi.getPropertyExpensesList().length, 1);
  assert.equal(iso.utilApi.getPropertyAccountsList().length, 1);
  assert.equal(iso.utilApi.getPropertyLabTestsList().length, 1);
  assert.equal(iso.wbsApi.getPropertyHistoryList().length, 1);
  assert.equal(iso.fieldDocsApi.getFieldNotesList().length, 1);
  assert.equal(iso.fieldDocsApi.getCustomGapsList().length, 1);

  const newPropFields = {
    "[data-prop-role='new-name']": makeInput("Clean Second Parcel"),
    "[data-prop-role='new-code']": makeInput("CLNP-02"),
    "[data-prop-role='new-addr']": makeInput("200 Clearview Rd")
  };
  domMap.set("prop-body", { innerHTML: "", querySelector: (sel) => newPropFields[sel] || null });
  iso.sandbox.submitCreateNewProperty();

  assert.equal(iso.propApi.getActivePropertyProfile().name, "Clean Second Parcel");
  assert.equal(iso.propApi.getPropertyRoomsList().length, 0, "New property must not inherit rooms from previous property");
  assert.equal(iso.wbsApi.getPropertyExpensesList().length, 0, "New property must not inherit expenses from previous property");
  assert.equal(iso.utilApi.getPropertyAccountsList().length, 0, "New property must not inherit utility accounts from previous property");
  assert.equal(iso.utilApi.getPropertyLabTestsList().length, 0, "New property must not inherit lab tests from previous property");
  assert.equal(iso.wbsApi.getPropertyHistoryList().length, 0, "New property must not inherit history from previous property");
  assert.equal(iso.fieldDocsApi.getFieldNotesList().length, 0, "New property must not inherit field notes from previous property");
  assert.equal(iso.fieldDocsApi.getCustomGapsList().length, 0, "New property must not inherit custom checklist items from previous property");

  // 4. 1-click Utilities -> Projects remediation handoffs & blank Project ID auto-assignment (US-042, US-056, US-062, US-067, US-076, E2E-04)
  const wbsFields = {
    ".wbs-f-code": makeInput(""),
    ".wbs-f-title": makeInput(""),
    ".wbs-f-struct": makeInput("STR-01"),
    ".wbs-f-zone": makeInput("Utility / Panel"),
    ".wbs-f-trade": makeInput("Electrical"),
    ".wbs-f-tier": makeInput("Tier 1 - Safety & Infrastructure"),
    ".wbs-f-prereq": makeInput("NONE"),
    ".wbs-f-season": makeInput("Any Season"),
    ".wbs-f-mid": makeInput("3200"),
    ".wbs-f-hrs": makeInput("4"),
    ".wbs-f-hold": makeInput("")
  };
  const wbsCrudForm = {
    querySelector: (sel) => wbsFields[sel] || null
  };
  domMap.set("wbs-modal", { style: { display: "none" } });
  domMap.set("wbs-kpi-bar", { innerHTML: "", style: {} });
  domMap.set("wbs-body", {
    innerHTML: "",
    querySelector: (sel) => (sel === ".wbs-crud-form" ? wbsCrudForm : (wbsFields[sel] || null))
  });

  const panelPayload = iso.utilApi.planUtilityRemediationProjectUI("panel_hazard", "Legacy Main Panel", "STR-01");
  assert.equal(panelPayload.trade, "Electrical");
  assert.match(panelPayload.title, /Replace Legacy Main Panel with modern 200A breaker panel/);
  assert.match(iso.sandbox.document.getElementById("wbs-body").innerHTML, /Replace Legacy Main Panel with modern 200A breaker panel/);
  wbsFields[".wbs-f-code"].value = ""; // Blank Project ID in Simple mode
  wbsFields[".wbs-f-title"].value = panelPayload.title;
  iso.sandbox.saveWbsWorkPackageFromUI();
  const savedWps = iso.wbsApi.getWbsPlanData().plan.work_packages;
  const createdWp = savedWps.find((w) => /Replace Legacy Main Panel/.test(w.project_title));
  assert.ok(createdWp, "Expected work package saved even when Project ID input is left blank");
  assert.match(createdWp.project_code, /^WP-[A-Z0-9]+$/, "Expected auto-assigned WP-* code when blank");

  const necPayload = iso.utilApi.planUtilityRemediationProjectUI("nec_overload", 200);
  assert.match(necPayload.title, /Upgrade main electrical service from 200A to 400A/);
  const freezePayload = iso.utilApi.planUtilityRemediationProjectUI("water_freeze", 2, 42);
  assert.equal(freezePayload.trade, "Plumbing & Site");
  const labPayload = iso.utilApi.planUtilityRemediationProjectUI("lab_action", "Coliform", "Shock-chlorinate well");
  assert.match(labPayload.title, /Remediation & filtration for Coliform/);

  // 5. Work package <-> 3D Design Option binding & non-toggling explicit drawer open (US-021, US-045, E2E-03)
  let openedDrawerTab = null;
  const leftDrawer = { style: { display: "none", width: "" }, setAttribute: () => {} };
  domMap.set("left-drawer", leftDrawer);
  iso.sandbox.setLeftTab = (t) => {
    iso.sandbox.state.leftTab = iso.sandbox.state.leftTab === t ? null : t;
    leftDrawer.style.display = iso.sandbox.state.leftTab ? "flex" : "none";
    openedDrawerTab = iso.sandbox.state.leftTab;
  };
  iso.onbApi.setUxMode("simple");
  iso.wbsApi.launch3DScenarioFromWp(createdWp.project_code);
  const linkedScen = iso.wbsApi.findLinkedScenarioForWp(createdWp);
  assert.ok(linkedScen, "Expected findLinkedScenarioForWp to locate linked 3D scenario");
  assert.equal(linkedScen.wbsCode, createdWp.project_code);
  assert.doesNotMatch(linkedScen.name, /^WP-/, "Simple-mode 3D design option name should omit raw WP-* code prefix");
  assert.equal(openedDrawerTab, "planner");
  // Calling toggle3dPanelDrawer('planner') again when already on planner must keep drawer open
  iso.wsApi.toggle3dPanelDrawer("planner");
  assert.equal(iso.sandbox.state.leftTab, "planner", "Explicit toggle3dPanelDrawer('planner') must keep Build drawer open");

  // 6. WCAG 2.2 2.5.7 keyboard & numeric precision controls for Room Sketch & Satellite Scale (US-032, US-035, E2E-02)
  const newRm = iso.visApi.addDefaultFpRoomUI();
  assert.ok(newRm && newRm.id, "addDefaultFpRoomUI must create and select a room without pointer drag");
  const startX = Number(newRm.xFt || 0);
  const startY = Number(newRm.yFt || 0);
  const nudged = iso.visApi.nudgeSelectedFpRoomUI(2, -1);
  assert.equal(nudged.xFt, startX + 2);
  assert.equal(nudged.yFt, startY - 1);
  const withDoor = iso.visApi.addFixtureToSelectedFpRoomUI("door");
  assert.equal(withDoor.fixtures.length, 1);
  assert.equal(withDoor.fixtures[0].kind, "door");
  const satPts = iso.visApi.setSatCalDefaultSpanUI();
  assert.equal(Array.isArray(satPts) && satPts.length, 2, "setSatCalDefaultSpanUI must set 2 calibration points without mouse drag");

  // 7. Universal filter recovery, 2-level Global Search indexing, Simple-mode deed chip & Help guide routing
  const eqSearchSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_equipment_search.js"), "utf8");
  const deedSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_deed_parser.js"), "utf8");
  const guidesSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_guides_coach.js"), "utf8");
  const mediaSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");

  assert.doesNotMatch(deedSrc, /class="gap-chip">No closed polygon yet/, "Deed empty polygon pill must not use Pro .gap-chip in Simple mode");
  assert.match(guidesSrc, /case "open_gaps":[\s\S]{0,120}openFieldDocsModal\("gaps"\)/, "Help guide open_gaps must route to Library -> Checklist");
  iso.guidesApi.runGuideAction("open_gaps");
  assert.equal(iso.wsApi.getActiveWorkspace(), "library", "runGuideAction('open_gaps') must switch active workspace to library");
  assert.match(eqSearchSrc, /kind:\s*"subpage"/);
  assert.match(eqSearchSrc, /kind:\s*"wbs_wp"/);
  assert.match(eqSearchSrc, /kind:\s*"prop_room"/);
  assert.match(eqSearchSrc, /kind:\s*"equip_row"/);
  assert.doesNotMatch(eqSearchSrc, /title:\s*"Properties"/, "Global Search must use singular 'Property'");
  assert.match(mediaSrc, /resetPhotoTimelineFiltersUI/);
  assert.match(engSrc, /Show all \$\{compared\.length\} quotes/);
});

check("136. v7.4.0 Principal UI craft audit: scroll-padding, centered search, honest sample draft pill, unclipped selects & zero Simple-mode jargon leaks", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const onbSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_onboarding_ux.js"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const pmSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_property_manager.js"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const utilSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_utilities_studio.js"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");
  const fdSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_field_docs.js"), "utf8");
  const guidesSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_guides_coach.js"), "utf8");
  const scenUiSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_scenario_ui.js"), "utf8");
  const uxCtrlSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js"), "utf8");

  // 1. Sticky scroll breathing room, centered Global Search, balanced 1024px metric hairlines & non-orphaned crumb separator
  assert.match(html, /scroll-padding-block-start:\s*24px/);
  assert.match(html, /#cmd-modal\s+\.pc-container-narrow\s*\{\s*max-width:\s*720px;\s*margin:\s*0\s+auto;\s*\}/);
  assert.match(html, /\.tb-crumb-sep\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.match(html, /\.pc-bus-ckt\s*>\s*strong\s*\{\s*max-width:\s*100%/);
  assert.match(html, /\.ws-page\s+#fp-tool-bar\s+\.seg-btn\[data-active="true"\]/);

  // 2. Non-intrusive Simple/Pro toggle (polite live region, no covering toast) & honest browser sample draft state
  assert.doesNotMatch(onbSrc, /Simple Mode Active/, "Simple/Pro toggle must not cover bottom controls with a mode-switch toast");
  assert.match(bridgeSrc, /setSaveStateIndicator\("draft"/);
  assert.match(bridgeSrc, /pill\.textContent\s*=\s*"Local Draft"/);
  assert.match(pmSrc, /isUnconfiguredBrowserSample\s*\?\s*"Sample Property"/);

  // 3. Plain-English Simple-mode labels for 3D Layers, 3D Build options-first drawer, Electrical panel pills & 2D SVG datum
  assert.match(html, /id="lvl-cut-top"[^>]*>Wall top</);
  assert.match(html, /id="lvl-cut-l1"[^>]*>Main floor</);
  assert.match(html, /id="lvl-cut-b1"[^>]*>Basement</);
  assert.match(html, /id="planner-tab-scenarios"[^>]*>Options</);
  assert.match(html, /id="planner-tab-build"[^>]*>Draw tools</);
  assert.ok(html.indexOf('id="scenario-list"') < html.indexOf('id="btn-scen-compare"'), "Design options list must appear above secondary Projects/export disclosure in 3D Build");
  assert.match(utilSrc, /const _friendlyPanelPillLabel\s*=/);
  assert.match(scenUiSrc, /Read-only/);
  assert.match(engSrc, /Ground level 0'-0\\"/);
  assert.match(engSrc, /\$\{sp\}" spacing/);

  // 4. Projects 1-option select guard, building ID alias unification & accurate 0-project budget payoff copy
  assert.match(wbsSrc, /opts\.length\s*>\s*1\s*\?/);
  assert.match(wbsSrc, /\["STR-01",\s*"STR-RES-1",\s*"STR-HOUSE-1"\]\.forEach/);
  assert.match(wbsSrc, /Add a project to estimate your monthly payoff timeline\./);

  // 5. Property disclosure chevrons, collapsible Add a land feature, honest 0-item Library Report & zero legacy copy leaks
  assert.match(pmSrc, /Open a folder by typing its path<\/span><span class="pc-summary-chev"/);
  assert.match(pmSrc, /<details class="pc-form-card prop-feat-add-form">/);
  assert.match(fdSrc, /hasChecklistItems\s*\?\s*`\$\{score\.pct\}%`\s*:\s*"No items yet"/);
  assert.doesNotMatch(html, /Folders in Google Drive or Documents/);
  assert.doesNotMatch(pmSrc, /Field Docs/);
  assert.doesNotMatch(uxCtrlSrc, /Field Docs/);
  assert.doesNotMatch(guidesSrc, /Panels ›/);
});

check("137. v7.5.0 Typography architecture & 3-pass multi-theme craft gates (bundled Inter Variable, 400/500/600 ladder, scoped user-select, de-collided SVG & Before/After)", () => {
  const fontAsset = path.join(rootDir, "assets", "fonts", "InterVariable-latin.woff2");
  const distFont = path.join(rootDir, "dist", "InterVariable-latin.woff2");
  const distHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const engSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_engineering_cad.js"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  const guidesSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_guides_coach.js"), "utf8");
  const wbsSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_wbs_portfolio.js"), "utf8");
  const deedSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_deed_parser.js"), "utf8");

  // 1. Offline bundled Inter 4.0 Variable font + @font-face + optical sizing + OpenType UI features
  assert.ok(fs.existsSync(fontAsset) && fs.statSync(fontAsset).size > 100000, "Expected assets/fonts/InterVariable-latin.woff2 > 100 KB");
  assert.ok(fs.existsSync(distFont) && fs.statSync(distFont).size > 100000, "Expected dist/InterVariable-latin.woff2 copied during build:web");
  assert.match(distHtml, /@font-face\s*\{\s*font-family:\s*"Inter";\s*src:\s*url\("\.\/InterVariable-latin\.woff2"\)\s*format\("woff2"\);/);
  assert.match(html, /font-optical-sizing:\s*auto/);
  assert.match(html, /"cv02"\s*1,\s*"cv03"\s*1,\s*"cv04"\s*1,\s*"cv11"\s*1/);

  // 2. Scoped user-select, 400/500/600 weight cap on strong/b, text-wrap balance/pretty & proportional tabular-nums on HUD coords
  assert.doesNotMatch(html, /html,\s*body\s*\{[^}]*user-select:\s*none/, "Global html/body user-select: none must not lock page/card copy");
  assert.match(html, /\.top-bar,\s*\.icon-rail,\s*#viewport,\s*canvas\s*\{\s*user-select:\s*none;/);
  assert.match(html, /strong,\s*b\s*\{\s*font-weight:\s*600;\s*\}/);
  assert.match(html, /text-wrap:\s*balance/);
  assert.match(html, /text-wrap:\s*pretty/);
  assert.match(html, /id="cursor-coords"[^>]*font-variant-numeric:\s*tabular-nums/);
  assert.match(html, /\.sidebar-toggle-btn\s*\{[^}]*padding:\s*0;/);

  // 3. Pass 1-3 craft fixes: Before-left/After-right comparator, de-collided 2D SVG & deed labels, WCAG-AA coach badge & human-friendly Add project selects
  assert.match(mcSrc, /clip-path:inset\(0 0 0 \$\{pct\}%\)/);
  assert.match(mcSrc, /compare_before_sample\.webp/);
  assert.match(mcSrc, /compare_after_sample\.webp/);
  assert.match(engSrc, /const placedPtLabels = \[\];/);
  assert.match(engSrc, /paint-order:stroke;/);
  assert.match(deedSrc, /paint-order:stroke;/);
  assert.match(guidesSrc, /badgeEl\.style\.color\s*=/);
  assert.match(wbsSrc, /<select class="build-select wbs-f-struct">/);
  assert.match(wbsSrc, /<select class="build-select wbs-f-prereq">/);
});

check("138. ST-0005 Immutable structure UUIDs, 1-click directional building renumbering, cross-system cascade, undo & Formerly alias lookup", () => {
  const { sandbox: sb, propApi: pApi, utilApi: uApi, wbsApi: wApi, interchangeApi: iApi } = makeSandbox();
  pApi.setPropertyStructuresList([
    { id: "BLDG-HOUSE", code: "MAIN", name: "Primary Farmhouse", category: "Residence", xFt: 80, yFt: 45, widthFt: 36, lengthFt: 48 },
    { id: "BLDG-NORTH", code: "OLD-N", name: "North Hay Barn", category: "Outbuildings", xFt: 120, yFt: 240, widthFt: 40, lengthFt: 60 },
    { id: "BLDG-SOUTH", code: "OLD-S", name: "South Workshop", category: "Outbuildings", xFt: 110, yFt: 95, widthFt: 28, lengthFt: 36 }
  ]);
  const initial = pApi.getPropertyStructuresList();
  assert.equal(initial.length, 3);
  initial.forEach((s) => assert.ok(s.uuid && s.uuid.length >= 30, "Every structure must carry an immutable UUID"));
  const southUuid = initial.find((s) => s.id === "BLDG-SOUTH").uuid;

  // Link panels, water runs, rooms, and work packages to legacy code OLD-S
  uApi.addOrUpdatePanelHeader({ panel_id: "PNL-SHOP", building_id: "OLD-S", panel_location: "OLD-S East Wall", main_amps: "100A" });
  uApi.addOrUpdateWaterRun({ run_id: "W-SHOP", utility_type: "water_potable", from_node: "Well", to_node: "OLD-S Hydrant", notes: "Feeds OLD-S" });
  pApi.savePropertyRoomsList([{ id: "RM-1", structId: "OLD-S", name: "Bench Bay", level: "L1", widthFt: 14, lengthFt: 20 }], false);
  wApi.addOrUpdateWbsWorkPackage({ project_code: "WP-SHOP-1", project_title: "Insulate OLD-S ceiling", structure_id: "OLD-S", est_mid_usd: 1800 });

  // Preview South-to-North directional renumbering with residence = HSE-01
  const prevS2N = iApi.previewDirectionalBuildingRenumber(pApi.getPropertyStructuresList(), { direction: "S2N", residenceMode: "HSE-01" });
  assert.equal(prevS2N.rows[0].newCode, "HSE-01");
  const southPlan = prevS2N.rows.find((r) => r.uuid === southUuid);
  const northPlan = prevS2N.rows.find((r) => r.id === "BLDG-NORTH");
  assert.equal(southPlan.newCode, "STR-01");
  assert.equal(northPlan.newCode, "STR-02");

  // Also verify North-to-South flips STR-01 / STR-02
  const prevN2S = iApi.previewDirectionalBuildingRenumber(pApi.getPropertyStructuresList(), { direction: "N2S", residenceMode: "STR-00" });
  assert.equal(prevN2S.rows[0].newCode, "STR-00");
  assert.equal(prevN2S.rows.find((r) => r.id === "BLDG-NORTH").newCode, "STR-01");
  assert.equal(prevN2S.rows.find((r) => r.uuid === southUuid).newCode, "STR-02");

  // Apply S2N cascade
  const res = iApi.cascadeStructureRenumbering(prevS2N.rows);
  assert.equal(res.updatedStructures, 3);
  assert.ok(res.cascadedLinks >= 3);

  const after = pApi.getPropertyStructuresList();
  const southAfter = after.find((s) => s.uuid === southUuid);
  assert.equal(southAfter.uuid, southUuid, "UUID must never change across renumbering");
  assert.equal(southAfter.code, "STR-01");
  assert.ok(southAfter.formerCodes.includes("OLD-S"), "Former code must be preserved in formerCodes trail");

  // Verify resolveStructureByRef finds building by UUID, new code, AND former code
  assert.equal(iApi.resolveStructureByRef("STR-01").uuid, southUuid);
  assert.equal(iApi.resolveStructureByRef("OLD-S").uuid, southUuid);
  assert.equal(iApi.resolveStructureByRef(southUuid).code, "STR-01");

  // Verify cascaded links across panels, water runs, and WBS packages
  const shopPanel = uApi.getEditablePanelsRows().find((r) => r.panel_id === "PNL-SHOP");
  assert.equal(shopPanel.building_id, "STR-01");
  const shopWater = uApi.getEditableWaterRows().find((r) => r.run_id === "W-SHOP");
  assert.match(shopWater.to_node, /STR-01/);
  const shopWp = wApi.getWbsPlanData().plan.work_packages.find((w) => w.project_code === "WP-SHOP-1");
  assert.equal(shopWp.structure_id, "STR-01");

  // 1-click Undo restores previous codes and links cleanly
  assert.equal(sb.undoLastBuildingRenumberUI(), true);
  assert.equal(pApi.getPropertyStructuresList().find((s) => s.uuid === southUuid).code, "OLD-S");
});

check("139. ST-0006 Ellipsoidal WGS84 local-tangent-plane forward/inverse projection & round-trip GeoJSON / KML / GPX export", () => {
  const { propApi: pApi, interchangeApi: iApi } = makeSandbox();
  const anchor = { originLat: 44.7631, originLon: -85.6206, northDeclinationDeg: 3.5, crsEpsg: "EPSG:4326" };

  for (const pt of [{ w: 0, n: 0 }, { w: 265.4, n: 418.75 }, { w: 660, n: 1320 }]) {
    const gps = iApi.localFeetToWgs84(pt.w, pt.n, anchor);
    const back = iApi.wgs84ToLocalFeet(gps.lat, gps.lon, anchor);
    assert.ok(Math.abs(back.w - pt.w) < 0.005, `Expected sub-millimeter Westing round-trip, got ${back.w} vs ${pt.w}`);
    assert.ok(Math.abs(back.n - pt.n) < 0.005, `Expected sub-millimeter Northing round-trip, got ${back.n} vs ${pt.n}`);
  }

  pApi.setActivePropertyProfile({
    ...pApi.getActivePropertyProfile(),
    name: " Meadow Ridge Acreage ",
    lotWidthFt: 330,
    lotDepthFt: 660,
    ...anchor
  }, false);

  const gj = JSON.parse(iApi.buildPropertyGeoJsonExport());
  assert.equal(gj.type, "FeatureCollection");
  assert.equal(gj.parcelcraftGeoreference.crsEpsg, "EPSG:4326");
  assert.ok(gj.features.some((f) => f.properties.featureClass === "parcel_boundary"));
  assert.ok(gj.features.some((f) => f.properties.featureClass === "structure" && f.properties.structureUuid));

  const kml = iApi.buildPropertyKmlExport();
  assert.match(kml, /<kml xmlns="http:\/\/www\.opengis\.net\/kml\/2\.2">/);
  assert.match(kml, /<extrude>1<\/extrude>/);

  const gpx = iApi.buildPropertyGpxExport();
  assert.match(gpx, /<gpx version="1\.1"/);
  assert.match(gpx, /<trkseg>/);
});

check("140. ST-0007 APWA 811 Uniform Utility Color Code (Purple seasonal water migration) & ASCE 38-22 Quality Levels QL-A..QL-D", () => {
  const { sandbox: sb, utilApi: uApi, interchangeApi: iApi } = makeSandbox();
  // Legacy "Red" seasonal water line must migrate non-destructively to APWA 811 Purple so Red stays reserved for Electric
  const migrated = iApi.normalizeWaterRun811AndAsce({
    run_id: "W-LEGACY-SEASONAL",
    network_color: "Red",
    zone: "Seasonal Yard",
    outlet_type: "Garden Hydrant",
    confidence: "SAMPLE"
  });
  assert.equal(migrated.utilityType, "water_nonpotable");
  assert.equal(migrated.apwaColor, "Purple");
  assert.equal(migrated.legacyNetworkColor, "Red");
  assert.equal(migrated.qualityLevel, "QL-D");

  assert.equal(iApi.APWA_811_UTILITY_TYPES.electric.colorName, "Red");
  assert.equal(iApi.APWA_811_UTILITY_TYPES.gas.colorName, "Yellow");
  assert.equal(iApi.APWA_811_UTILITY_TYPES.telecom.colorName, "Orange");
  assert.equal(iApi.APWA_811_UTILITY_TYPES.water_potable.colorName, "Blue");
  assert.equal(iApi.APWA_811_UTILITY_TYPES.water_nonpotable.colorName, "Purple");
  assert.equal(iApi.APWA_811_UTILITY_TYPES.sewer.colorName, "Green");
  ["QL-A", "QL-B", "QL-C", "QL-D"].forEach((ql) => assert.ok(iApi.ASCE_38_QUALITY_LEVELS[ql].digGuidance.length > 15));

  uApi.addOrUpdateWaterRun({
    run_id: "W-POTHOLD-1",
    utility_type: "water_potable",
    quality_level: "QL-A",
    from_node: "Wellhead",
    to_node: "House Manifold",
    depth_ft_est: "5.5"
  });
  const merged = uApi.getMergedWaterRuns();
  const potholed = merged.runs.find((r) => r.runId === "W-POTHOLD-1");
  assert.equal(potholed.networkColor, "Blue");
  assert.equal(potholed.qualityLevel, "QL-A");

  // Permit Site Plan and Contractor Bid Packet include printable APWA 811 & ASCE 38-22 key
  const landSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_land_studio.js"), "utf8");
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  vm.runInContext(landSrc, sb, { filename: "parcelcraft_land_studio.js" });
  vm.runInContext(mcSrc, sb, { filename: "parcelcraft_media_contractor.js" });
  const permitHtml = sb.buildPermitSitePlanHtml();
  const bidHtml = sb.buildContractorBidPacketHtml();
  assert.match(permitHtml, /APWA 811 Uniform Utility Color Key/);
  assert.match(bidHtml, /APWA 811 Uniform Utility Color Key/);
});

check("141. ST-0008 Binary glTF 2.0 (.glb), Wavefront (.obj) & Full-Property US National CAD Standard (.dxf) export", () => {
  const { interchangeApi: iApi } = makeSandbox();
  const glb = iApi.buildPropertyGlbBinary();
  assert.ok(glb instanceof Uint8Array && glb.byteLength > 200);
  const dv = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  assert.equal(dv.getUint32(0, true), 0x46546c67, "GLB header magic must equal 'glTF' (0x46546C67)");
  assert.equal(dv.getUint32(4, true), 2, "GLB version must be 2");
  assert.equal(dv.getUint32(8, true), glb.byteLength, "GLB declared byte length must match buffer size");
  const jsonChunkLen = dv.getUint32(12, true);
  assert.equal(dv.getUint32(16, true), 0x4e4f534a, "First chunk must be JSON (0x4E4F534A)");
  const gltfJson = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonChunkLen)).trim());
  assert.equal(gltfJson.asset.version, "2.0");
  assert.ok(gltfJson.nodes.some((n) => n.extras && n.extras.structureUuid), "Building nodes must preserve immutable structureUuid in glTF extras");

  const obj = iApi.buildPropertyWavefrontObj();
  assert.match(obj, /o [A-Za-z0-9_-]*Terrain/);
  assert.match(obj, /\nv\s+-?\d+\.\d+\s+-?\d+\.\d+\s+-?\d+\.\d+/);
  assert.match(obj, /\nf\s+\d+\/\/\d+/);

  const dxf = iApi.buildFullPropertyNcsDxf();
  ["C-PROP", "C-TOPO", "C-BLDG", "C-UTIL", "A-WALL", "E-ELEC", "P-PLUM", "M-HVAC"].forEach((layer) => {
    assert.ok(dxf.includes(`\n${layer}\n`), `Expected NCS CAD layer ${layer} in Full-Property DXF`);
  });
  assert.match(dxf, /LWPOLYLINE/);
});

check("142. ST-0009 RFC 5545 iCalendar (.ics), homeowner-friendly CSI MasterFormat tags & Guided Two-Way CSV Import Assistant", () => {
  const { wbsApi: wApi, interchangeApi: iApi } = makeSandbox();
  assert.equal(iApi.resolveCsiMasterFormatTrade("Electrical").label, "Electrical — Division 26");
  assert.equal(iApi.resolveCsiMasterFormatTrade("Plumbing").label, "Plumbing — Division 22");
  assert.equal(iApi.resolveCsiMasterFormatTrade("Trenching").label, "Earthwork & Trenching — Division 31");

  const ics = iApi.buildPropertyMaintenanceIcs();
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /VERSION:2\.0\r\n/);
  assert.match(ics, /BEGIN:VEVENT\r\n/);
  assert.match(ics, /RRULE:FREQ=MONTHLY;INTERVAL=/);
  assert.match(ics, /END:VCALENDAR\r\n$/);

  // Guided CSV Import for Expenses with quoted commas and safe duplicate detection
  wApi.savePropertyExpensesList([
    { id: "EXP-1", date: "2026-10-01", vendor: "Valley Lumber", description: "2x6 Framing Pack", amountUsd: 420.5, category: "Framing", basisType: "CAPITAL_BASIS" }
  ], false);
  const csvText = [
    "Date,Vendor,Description,Amount,Category,Tax Basis",
    "2026-10-01,Valley Lumber,2x6 Framing Pack,420.50,Framing,Capital Improvement",
    "2026-10-09,\"County Supply, Inc.\",\"100A Copper Sub-Panel, NEMA 1\",$685.00,Electrical,Capital Improvement"
  ].join("\r\n");

  const preview = iApi.previewGuidedCsvImport("expenses", csvText);
  assert.equal(preview.mappedRows.length, 2);
  assert.equal(preview.duplicateCount, 1, "Exact matching expense row must be flagged as duplicate");
  assert.equal(preview.importableCount, 1);

  const committed = iApi.commitGuidedCsvImport("expenses");
  assert.equal(committed.importedCount, 1);
  assert.equal(committed.skippedDuplicates, 1);
  const allExp = wApi.getPropertyExpensesList();
  assert.equal(allExp.length, 2);
  assert.equal(allExp[0].vendor, "County Supply, Inc.");
  assert.equal(allExp[0].csiDivision, "Electrical — Division 26");
});

check("143. ST-0010 Published JSON Schema (Draft 2020-12), SQLite read-only relational views & portable .zip archive round-trip", () => {
  const { propApi: pApi, interchangeApi: iApi } = makeSandbox();
  const schemaPath = path.join(rootDir, "docs", "schemas", "parcelcraft-property-bundle-2026-12.schema.json");
  assert.ok(fs.existsSync(schemaPath), "Published JSON Schema file must exist in docs/schemas/");
  const schemaObj = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  assert.equal(schemaObj.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schemaObj.$id, iApi.PARCELCRAFT_BUNDLE_SCHEMA_URI);

  const bundle = pApi.buildFullPropertyExportBundle();
  assert.equal(bundle.$schema, iApi.PARCELCRAFT_BUNDLE_SCHEMA_URI);
  const val = iApi.validateBundleAgainstPublishedSchemaShape(bundle);
  assert.equal(val.valid, true, `Expected valid bundle, got errors: ${val.errors.join("; ")}`);

  const dbRs = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "db.rs"), "utf8");
  ["v_rooms", "v_site_features", "v_equipment", "v_expenses", "v_utility_accounts"].forEach((viewName) => {
    assert.ok(dbRs.includes(`CREATE VIEW ${viewName}`), `Expected SQLite convenience view ${viewName} in db.rs`);
  });

  // Portable .zip store archive builder/parser CRC32 round-trip
  const zipBytes = iApi.buildStoreZipJs([
    { name: "README_ARCHIVE.txt", data: "ParcelCraft Archive" },
    { name: "Full_Property_Bundle.json", data: JSON.stringify(bundle) }
  ]);
  const extracted = iApi.parseStoreZipJs(zipBytes);
  assert.equal(extracted["README_ARCHIVE.txt"].text(), "ParcelCraft Archive");
  const restoredBundle = JSON.parse(extracted["Full_Property_Bundle.json"].text());
  assert.equal(restoredBundle.$schema, iApi.PARCELCRAFT_BUNDLE_SCHEMA_URI);
});

check("144. ST-0011 (ER-0002) URAR Form 1004 appraisal intake, $0 personal property exclusion, DIY vs GC ROI, UAD cohesion & ANSI flags", () => {
  const { propApi: pApi, wbsApi: wApi, appraisalPlowApi: apApi } = makeSandbox();
  pApi.setPropertyStructuresList([
    { id: "STR-HOME", code: "HSE-01", name: "Main Residence", category: "Residence", widthFt: 38, lengthFt: 52 },
    { id: "STR-BARN", code: "STR-01", name: "Equipment Barn", category: "Outbuildings", widthFt: 40, lengthFt: 64 }
  ]);

  const sampleUrarText = [
    "Uniform Residential Appraisal Report (Form 1004)",
    "Indicated Value by Sales Comparison Approach: $445,000",
    "Effective Date of Appraisal: 10/18/2026",
    "Above-Grade Gross Living Area: 2,340 sq ft",
    "Basement & Finished Rooms Below Grade: 1200sf450sfwo",
    "Above-Grade Bedrooms: 3   Above-Grade Baths: 2.0",
    "UAD Condition Rating: C4 ; Quality of Construction: Q4",
    "Opinion of Site Value: $95,000",
    "Outbuildings Adjustment: $48,000",
    "GLA Grid Adjustment: $105 / sq ft   Full Bath Adjustment: $11,000"
  ].join("\n");

  const parsed = apApi.parseForm1004AppraisalText(sampleUrarText);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.baseline.appraisedValueUsd, 445000);
  assert.equal(parsed.baseline.effectiveDate, "2026-10-18");
  assert.equal(parsed.baseline.ansiAboveGradeSqFt, 2340);
  assert.equal(parsed.baseline.belowGradeTotalSqFt, 1200);
  assert.equal(parsed.baseline.belowGradeFinishedSqFt, 450);
  assert.equal(parsed.baseline.uadCondition, "C4");
  assert.equal(parsed.baseline.uadQuality, "Q4");
  assert.equal(parsed.baseline.siteValueUsd, 95000);
  assert.equal(parsed.baseline.outbuildingsValueUsd, 48000);
  assert.equal(parsed.baseline.compWeights.glaPerSqFtUsd, 105);
  apApi.saveForm1004AppraisalBaseline({ ...parsed.baseline, activeStructureId: "STR-HOME" }, false);

  const testPlan = {
    work_packages: [
      {
        project_code: "WP-PANEL",
        project_title: "Replace 100A Legacy Breaker Panel with 200A Service",
        structure_id: "STR-HOME",
        zone_or_room: "Basement Utility",
        trade_discipline: "Electrical",
        diy_hours_est: 6,
        options: [{ opt_id: "OPT-P1", name: "200A Copper Bus Upgrade", total_mid: 2600, hrs: 6 }]
      },
      {
        project_code: "WP-LIV",
        project_title: "Great Room Hardwood Flooring & Trim Millwork",
        structure_id: "STR-HOME",
        zone_or_room: "Great Room",
        trade_discipline: "Carpentry",
        diy_hours_est: 32,
        options: [{ opt_id: "OPT-L1", name: "White Oak Flooring", total_mid: 4800, hrs: 32 }]
      },
      {
        project_code: "WP-SOFA",
        project_title: "Living Room Sectional Sofa & Area Rugs",
        structure_id: "STR-HOME",
        zone_or_room: "Great Room",
        trade_discipline: "Furnishings",
        diy_hours_est: 2,
        options: [{ opt_id: "OPT-S1", name: "Movable Furniture Set", total_mid: 3500, hrs: 2 }]
      },
      {
        project_code: "WP-BSMT-BR",
        project_title: "Finish Walkout Basement Egress Bedroom Suite (320 sq ft)",
        structure_id: "STR-HOME",
        zone_or_room: "Basement",
        trade_discipline: "Framing",
        diy_hours_est: 50,
        options: [{ opt_id: "OPT-B1", name: "Finish Basement Bedroom", total_mid: 6200, hrs: 50 }]
      },
      {
        project_code: "WP-BARN-ROOF",
        project_title: "Barn Standing-Seam Metal Roof",
        structure_id: "STR-BARN",
        zone_or_room: "Barn Roof",
        trade_discipline: "Roofing",
        diy_hours_est: 20,
        options: [{ opt_id: "OPT-BR1", name: "Barn Roof", total_mid: 9000, hrs: 20 }]
      }
    ]
  };
  wApi.saveWbsPlanData(testPlan, false);

  const roi = apApi.evaluatePortfolioAppraisalRoi(null, testPlan, { packages: {} }, "STR-HOME");
  assert.equal(roi.activeStructure.id, "STR-HOME");
  assert.equal(roi.packages.length, 4, "Work packages on STR-BARN must be excluded when scoped to STR-HOME");
  assert.equal(roi.excludedOtherStructuresCount, 1);

  const sofaPkg = roi.packages.find((p) => p.projectCode === "WP-SOFA");
  assert.equal(sofaPkg.selectedEval.basisClass, "PERSONAL_PROPERTY");
  assert.equal(sofaPkg.selectedEval.liftMidUsd, 0, "Movable personal property must receive $0 Form 1004 appraisal lift");
  assert.equal(roi.totals.personalPropertyExcludedUsd, 3500);

  const panelPkg = roi.packages.find((p) => p.projectCode === "WP-PANEL");
  assert.equal(panelPkg.selectedEval.mechanicCode, "RISK_FINANCING_CURE");
  assert.ok(panelPkg.selectedEval.diyCashRoiPct > panelPkg.selectedEval.turnkeyRoiPct);

  // Unrenovated Kitchen & Primary Bath on C4/Q4 baseline must trigger UAD cohesion cap alert
  assert.equal(roi.cohesionFlags.length, 1);
  assert.equal(roi.cohesionFlags[0].code, "UAD_COHESION_CAP");

  // Basement bedroom must trigger ANSI Z765 below-grade bedroom classification alert
  assert.equal(roi.ansiFlags.length, 1);
  assert.equal(roi.ansiFlags[0].code, "ANSI_BELOW_GRADE_BEDROOM");
});

check("145. ST-0012 (ER-0003) Driveway snow-plow marker estimator, deterministic arc-length subdivision & 3D/2D stake placement", () => {
  const { appraisalPlowApi: apApi } = makeSandbox();
  // 110-ft Northbound driveway (12' wide) -> target 25' spacing => round(110/25)=4 intervals => exact 27.50' even spacing (5 stations: 0, 27.5, 55, 82.5, 110)
  const feats = [
    { id: "DRV-MAIN", name: "Main Driveway", kind: "Gravel Driveway", widthFt: 12, points: [[30, 0], [30, 110]] }
  ];

  const bothPlan = apApi.computeDrivewayPlowMarkerPlan(feats, { targetSpacingFt: 25, setbackFt: 1.0, pattern: "BOTH", spareCount: 4 });
  assert.equal(bothPlan.totalLinearFt, 110);
  assert.equal(bothPlan.driveways[0].exactIntervalFt, 27.5, "Arc-length subdivision must space evenly without short remainders");
  assert.equal(bothPlan.baseMarkersCount, 10, "5 stations x 2 edges = 10 placed stakes");
  assert.equal(bothPlan.totalMarkersRequired, 14, "10 placed + 4 spares = 14 total");
  // Outward offset = 12/2 + 1.0 = 7.0 ft -> Left stake at w = 30 + 7 = 37, Right stake at w = 30 - 7 = 23
  const st0Left = bothPlan.stakes.find((s) => s.stationIndex === 0 && s.side === "Left");
  const st0Right = bothPlan.stakes.find((s) => s.stationIndex === 0 && s.side === "Right");
  assert.equal(st0Left.w, 37);
  assert.equal(st0Right.w, 23);

  const leftOnly = apApi.computeDrivewayPlowMarkerPlan(feats, { targetSpacingFt: 25, setbackFt: 1.0, pattern: "LEFT", spareCount: 0 });
  assert.equal(leftOnly.baseMarkersCount, 5);
  assert.ok(leftOnly.stakes.every((s) => s.side === "Left"));

  const staggered = apApi.computeDrivewayPlowMarkerPlan(feats, { targetSpacingFt: 25, setbackFt: 1.0, pattern: "STAGGERED", spareCount: 2 });
  assert.equal(staggered.baseMarkersCount, 5);
  assert.equal(staggered.stakes[0].side, "Left");
  assert.equal(staggered.stakes[1].side, "Right");
  assert.equal(staggered.totalMarkersRequired, 7);

  // Manual fallback when no driveway site feature exists
  const fallbackPlan = apApi.computeDrivewayPlowMarkerPlan([], { manualLengthFt: 200, manualWidthFt: 14, targetSpacingFt: 25, setbackFt: 1.5, pattern: "BOTH", spareCount: 0 });
  assert.equal(fallbackPlan.usedManualFallback, true);
  assert.equal(fallbackPlan.baseMarkersCount, 18); // 200/25 = 8 intervals -> 9 stations * 2 = 18

  // 3D stake emitter emits orange shaft + reflective top boxes per stake
  let boxCalls = 0;
  const mockMb = { addRotBoxWN: () => { boxCalls++; } };
  const hud = [];
  const emitted = apApi.emit3dDrivewayPlowMarkers.call(null, mockMb, hud);
  assert.equal(emitted, 0, "Empty default site features should not emit phantom 3D stakes");
  assert.match(apApi.buildPrintablePlowMarkerScheduleHtml(bothPlan), /Station 27\.5'/);
});

await checkAsync("146. ST-0013 (ER-0004) Wipe completion receipt keeps Settings Privacy open with verified counts until Done — Start Fresh", async () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.ok(html.includes('id="set-wipe-done-row"'));
  assert.ok(html.includes('id="btn-wipe-done-start-fresh"'));
  assert.match(html, /Done — Start Fresh/);
  assert.match(bridgeSrc, /window\.finishWipeAndStartFreshUI\s*=/);
  assert.match(bridgeSrc, /awaitingStartFreshClick:\s*true/);
  assert.match(bridgeSrc, /External property folders/);
});

await checkAsync("147. ST-0014 (ER-0005) Cloud & external backup destination folder, offline local-first fallback warning & Save As dialog", async () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  const libRs = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");

  ["set-backup-dest-dir", "btn-browse-backup-dest", "btn-save-backup-as", "btn-export-zip-archive", "btn-export-zip-save-as", "btn-restore-zip-archive"].forEach((id) => {
    assert.ok(html.includes(`id="${id}"`), `Expected #${id} in Settings -> Backups`);
  });
  assert.match(libRs, /pub backup_destination_dir:\s*String/);
  assert.match(libRs, /fn pick_backup_destination_folder/);
  assert.match(libRs, /fn save_export_file_as/);
  assert.match(libRs, /fn mirror_snapshot_to_external_dir/);

  // Simulate offline external destination warning during manual backup in tauri_desktop_bridge.js
  const els = new Map();
  const getEl = (id) => {
    if (!els.has(id)) {
      els.set(id, { id, value: "", checked: true, disabled: false, textContent: "", innerHTML: "", style: { display: "none" }, setAttribute: () => {}, addEventListener: () => {} });
    }
    return els.get(id);
  };
  const toasts = [];
  const winObj = {
    __TAURI_INTERNALS__: {
      invoke: async (cmd) => {
        if (cmd === "backup_workspace_metadata") {
          return {
            backupDir: "C:/LocalProp/Backups/parcelcraft_1.db",
            relPath: "Backups/parcelcraft_1.db",
            fileCount: 1,
            totalBytes: 65536,
            mirrorPath: null,
            mirrorWarning: "Local backup saved, but external backup folder 'E:/USB_Backups' is currently offline or unreachable."
          };
        }
        if (cmd === "list_workspace_backups") return [];
        if (cmd === "pick_backup_destination_folder") return "D:/CloudSync/ParcelCraftBackups";
        if (cmd === "save_export_file_as") return { savedPath: "D:/CloudSync/ParcelCraftBackups/Bundle.json", relPath: "Bundle.json", bytes: 1024 };
        return null;
      }
    },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} },
    sessionStorage: { clear: () => {} }
  };
  const sb = {
    window: winObj,
    document: {
      visibilityState: "hidden",
      getElementById: (id) => getEl(id),
      querySelector: () => null,
      addEventListener: () => {},
      documentElement: { classList: { contains: () => true, toggle: () => {} } }
    },
    localStorage: winObj.localStorage,
    sessionStorage: winObj.sessionStorage,
    console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON, RegExp, Error, Promise, parseInt, parseFloat, isFinite,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {}
  };
  sb.globalThis = sb;
  vm.runInNewContext([interchangeCode, propMgrCode, bridgeSrc].join("\n"), sb);
  const origToast = winObj.showDesktopToast;
  winObj.showDesktopToast = (title, msg, opts) => {
    toasts.push({ title, msg, opts });
    if (origToast) origToast(title, msg, opts);
  };

  const picked = await winObj.browseBackupDestinationFolderUI();
  assert.equal(picked, "D:/CloudSync/ParcelCraftBackups");
  assert.equal(getEl("set-backup-dest-dir").value, "D:/CloudSync/ParcelCraftBackups");

  const bkRes = await winObj.runWorkspaceBackupUI();
  assert.ok(bkRes && bkRes.mirrorWarning);
  assert.match(getEl("set-backup-status").textContent, /Local saved/);

  const savedAs = await winObj.savePropertyBundleAsUI();
  assert.equal(savedAs.savedPath, "D:/CloudSync/ParcelCraftBackups/Bundle.json");
});

check("148. v7.8.0 Pre-setup Startup Feature Overview Wizard: 5 3D architectural chapters, skip, smart auto-hide after first visit, repeat toggle & Settings trigger", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  ["startup-tour-modal", "stour-steps-bar", "stour-body", "stour-footer", "btn-stour-skip-top", "btn-settings-feature-tour", "set-show-startup-tour", "btn-help-feature-overview"].forEach((id) => {
    assert.ok(html.includes(`id="${id}"`), `Expected #${id} in shell_template.html`);
  });

  const sb = makeSandbox();
  const domMap = new Map();
  const getEl = (id) => {
    if (!domMap.has(id)) {
      domMap.set(id, { id, innerHTML: "", textContent: "", checked: false, disabled: false, style: { display: "none" }, setAttribute: () => {}, getAttribute: () => null });
    }
    return domMap.get(id);
  };
  sb.sandbox.document.getElementById = (id) => getEl(id);
  const swApi = sb.startupWhatsNewApi;
  assert.equal(swApi.STARTUP_TOUR_STEPS.length, 5);

  // Fresh unconfigured profile auto-opens Startup Feature Overview before Property Setup
  sb.propApi.setActivePropertyProfile({ code: "PROP-01", name: "New Property" }, true);
  assert.equal(swApi.shouldAutoOpenStartupTour(), true);

  assert.equal(swApi.openStartupFeatureTour(0, { manual: false }), true);
  assert.match(getEl("stour-body").innerHTML, /class="pc-render-plate"/);
  assert.match(getEl("stour-body").innerHTML, /Model your exact parcel, buildings, and interior rooms/);
  assert.match(getEl("stour-footer").innerHTML, /Explore sample property/);

  // Step through all 5 chapters and verify each renders a distinct bundled 1120x630 WebP 3D architectural plate
  const tourPlates = new Set();
  for (let i = 0; i < 5; i++) {
    swApi.setStartupTourStepUI(i);
    const bodyHtml = getEl("stour-body").innerHTML;
    const m = bodyHtml.match(/src="\.\/renderings\/([a-z0-9_-]+\.webp)"/);
    assert.ok(m, `Chapter ${i + 1} missing bundled WebP architectural plate`);
    tourPlates.add(m[1]);
    const distPlate = path.join(rootDir, "dist", "renderings", m[1]);
    assert.ok(fs.existsSync(distPlate), `Missing dist/renderings/${m[1]}`);
    assert.ok(fs.statSync(distPlate).size > 30000, `Expected high-DPI WebP > 30KB for ${m[1]}`);
  }
  assert.equal(tourPlates.size, 5, "All 5 Startup Overview chapters must use 5 distinct 3D renderings");
  assert.match(getEl("stour-footer").innerHTML, /Set up my property/);

  // Skipping on first run marks overview completed -> smart auto-hide on future launches, and transitions to Setup Wizard
  let setupOpenedAt = null;
  sb.winObj.openOnboardingWizard = (s) => { setupOpenedAt = s; };
  const dest = swApi.skipStartupTourToSetupUI();
  assert.equal(dest, "setup");
  assert.equal(setupOpenedAt, 0);
  assert.equal(swApi.shouldAutoOpenStartupTour(), false, "Startup overview must auto-hide on future opens once seen/skipped");

  // Enabling 'Show feature overview on startup' in Settings re-enables startup auto-open
  swApi.onToggleShowStartupTourSettingUI(true);
  assert.equal(swApi.shouldAutoOpenStartupTour(), true);
  assert.equal(getEl("set-show-startup-tour").checked, true);

  // Manual relaunch from Settings/Help closes back to workspace rather than forcing Setup Wizard
  setupOpenedAt = null;
  swApi.openStartupFeatureTour(2, { manual: true });
  assert.equal(getEl("btn-stour-skip-top").textContent, "Close overview");
  assert.equal(swApi.skipStartupTourToSetupUI(), "workspace");
  assert.equal(setupOpenedAt, null);

  // Turning off repeat toggle hides it again on future launches
  swApi.onToggleStartupTourRepeatUI(false);
  assert.equal(swApi.shouldAutoOpenStartupTour(), false);
});

check("149. v7.8.0 3D-Rendered What's New Notification Center & Before/After Compare: top-bar unread bell dot, 8 unique 3D plates, category filter, deep links & mark-all-read", () => {
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  ["btn-whats-new", "whats-new-unread-dot", "whats-new-modal", "wn-filter-bar", "whats-new-body", "wn-unread-summary", "btn-wn-mark-all", "btn-settings-whats-new", "set-whats-new-badge"].forEach((id) => {
    assert.ok(html.includes(`id="${id}"`), `Expected #${id} in shell_template.html`);
  });

  const sb = makeSandbox();
  const attrs = new Map();
  const domMap = new Map();
  const getEl = (id) => {
    if (!domMap.has(id)) {
      domMap.set(id, {
        id,
        innerHTML: "",
        textContent: "",
        className: "",
        disabled: false,
        style: { display: "none" },
        setAttribute: (k, v) => attrs.set(`${id}:${k}`, String(v)),
        getAttribute: (k) => attrs.get(`${id}:${k}`) || null
      });
    }
    return domMap.get(id);
  };
  sb.sandbox.document.getElementById = (id) => getEl(id);
  const swApi = sb.startupWhatsNewApi;

  const totalItems = swApi.WHATS_NEW_RELEASES.length;
  assert.equal(totalItems, 8);
  const unreadInit = swApi.syncWhatsNewBadgeUI();
  assert.equal(unreadInit, totalItems);
  assert.equal(getEl("whats-new-unread-dot").style.display, "block");
  assert.match(attrs.get("btn-whats-new:aria-label") || "", /unread updates/);

  // Home dashboard callout renders when unread updates exist, and renders 8 unique 3D WebP plates inside #whats-new-modal
  assert.match(swApi.renderHomeWhatsNewCalloutHtml(), /See what&#39;s new/);
  swApi.openWhatsNewModal("All");
  const plateMatches = [...getEl("whats-new-body").innerHTML.matchAll(/src="\.\/renderings\/([a-z0-9_-]+\.webp)"/g)].map((m) => m[1]);
  assert.equal(plateMatches.length, totalItems, "Every What's New feature card must include a 3D WebP rendering");
  assert.equal(new Set(plateMatches).size, totalItems, "Every What's New card in the gallery must have its own unique 3D plate");
  plateMatches.forEach((file) => {
    const p = path.join(rootDir, "dist", "renderings", file);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 30000, `Expected bundled high-DPI WebP for ${file}`);
  });

  // Also verify Before/After Compare matched sample plates exist in dist/renderings/
  ["compare_before_sample.webp", "compare_after_sample.webp"].forEach((file) => {
    const p = path.join(rootDir, "dist", "renderings", file);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 50000, `Expected bundled Compare sample WebP for ${file}`);
  });

  // Filter by Utilities category
  swApi.setWhatsNewFilterUI("Utilities");
  assert.match(getEl("whats-new-body").innerHTML, /APWA 811 uniform utility colors/);

  // Launching a feature marks it read and routes to its canonical workspace
  const routed = swApi.launchWhatsNewFeatureUI("wn-v760-apwa-811");
  assert.equal(routed, "open_water");
  assert.equal(sb.wsApi.getActiveWorkspace(), "utilities");
  assert.equal(swApi.getWhatsNewUnreadCount(), totalItems - 1);

  // Mark all as read clears unread count, hides top-bar dot, and suppresses Home release banner
  assert.equal(swApi.markAllWhatsNewReadUI(), 0);
  assert.equal(swApi.getWhatsNewUnreadCount(), 0);
  assert.equal(getEl("whats-new-unread-dot").style.display, "none");
  assert.equal(attrs.get("btn-whats-new:aria-label"), "What's new");
  assert.equal(swApi.renderHomeWhatsNewCalloutHtml(), "");
});

check("150. ST-0017 Modularized parcelcraft_inspector.js keeps ux_controller under 90 KB with size guardrails", () => {
  const buildSrc = fs.readFileSync(path.join(rootDir, "scripts", "build-web.mjs"), "utf8");
  const dsSrc = fs.readFileSync(path.join(rootDir, "docs", "DESIGN_SYSTEM.md"), "utf8");
  const inspPath = path.join(rootDir, "app-src", "parcelcraft_inspector.js");
  assert.ok(fs.existsSync(inspPath), "Missing parcelcraft_inspector.js");
  const uxIdx = buildSrc.indexOf('"parcelcraft_ux_controller.js"');
  const inspIdx = buildSrc.indexOf('"parcelcraft_inspector.js"');
  const scIdx = buildSrc.indexOf('"parcelcraft_scenario_ui.js"');
  assert.ok(uxIdx > 0 && inspIdx > uxIdx && scIdx > inspIdx, "Expected parcelcraft_inspector.js between ux_controller and scenario_ui");
  const uxSizeKb = fs.statSync(path.join(rootDir, "app-src", "parcelcraft_ux_controller.js")).size / 1024;
  const inspSizeKb = fs.statSync(inspPath).size / 1024;
  assert.ok(uxSizeKb < 90, `Expected parcelcraft_ux_controller.js < 90 KB, got ${uxSizeKb.toFixed(1)} KB`);
  assert.ok(inspSizeKb < 64, `Expected parcelcraft_inspector.js < 64 KB, got ${inspSizeKb.toFixed(1)} KB`);
  assert.match(dsSrc, /Frontend Module Size Guardrails/);
});

check("151. ST-0018 3D Inspector XSS escaping (including single quotes) & declarative JSON Rich-Pack schema", () => {
  const inspSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_inspector.js"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(rootDir, "app-src", "tauri_desktop_bridge.js"), "utf8");
  assert.doesNotMatch(inspSrc, /onclick="selectPartById\(/, "syncInspector must use delegated data-insp-part-id rather than inline onclick string interpolation");
  assert.doesNotMatch(bridgeSrc, /new\s+Function\s*\(/, "Rich pack loader must never evaluate dynamic JS via new Function");

  let clickedPid = null;
  let clickListener = null;
  const makeEl = () => ({ style: {}, textContent: "", innerHTML: "", setAttribute: () => {}, getBoundingClientRect: () => ({ width: 316 }) });
  const bodyEl = {
    innerHTML: "",
    addEventListener: (ev, fn) => { if (ev === "click") clickListener = fn; }
  };
  const els = {
    "right-drawer": makeEl(),
    "btn-inspector-toggle": makeEl(),
    "storey-pole": makeEl(),
    "insp-group": makeEl(),
    "insp-title": makeEl(),
    "insp-badge": makeEl(),
    "inspector-body": bodyEl
  };
  const sb = {
    console, Map, Set, Array, Object, Number, String, Boolean, Math,
    document: { getElementById: (id) => els[id] || null },
    window: {},
    state: {
      inspectorOpen: true,
      selectedId: "STR-XSS",
      inspectorTab: "specs",
      explodeAmt: 0,
      layers: { mepXray: false }
    },
    ITEMS: {
      "STR-XSS": {
        id: "STR-XSS",
        group: "Buildings",
        name: "Test Bldg",
        confidence: "Saved",
        elevations: `10'<img src=x onerror="alert(1)">`,
        dims: `20'x30' ' onclick='alert(2)`,
        notes: `<script>evil()</script> & "quote" 'single'`,
        mep: `<svg onload=alert(3)>`,
        materials: `<img src=x onerror=alert(4)>`,
        gapIds: [`GAP-1<img onerror=alert(5)>`],
        gapsSummary: `Check <img onerror=alert(6)>`,
        sources: `Deed <a href="javascript:alert(7)">click</a>`
      }
    },
    partPickBoxes: [
      { meta: { partId: `P'"><img src=x onerror=alert(8)>`, parentId: "STR-XSS", cat: "MEP_PANEL", name: `Panel <img onerror=alert(9)>`, code: "VERIFIED" } }
    ],
    partBoxesById: new Map(),
    partCatCounts: new Map(),
    fastCatCounts: new Map(),
    partChildCounts: new Map(),
    PART_CAT_LABELS: {},
    getSelectedStructKey: () => "STR-XSS",
    getUxMode: () => "pro",
    computeStandardAssemblyBOM: () => null,
    syncStoreyPoleUI: () => {},
    renderExplorerTree: () => {},
    requestRender: () => {},
    ensurePropertyCatalog: () => ({ partsMap: new Map([["P-DELEGATED-1", { partId: "P-DELEGATED-1", cat: "MEP_PANEL", name: "Subpanel" }]]), fastByRelPanel: new Map() }),
    selectPart: (p) => { clickedPid = p && p.partId; }
  };
  sb.globalThis = sb;
  vm.runInNewContext(inspSrc, sb);
  sb.selectPart = (p) => { clickedPid = p && p.partId; };

  assert.equal(sb.escHtml(`'a&b"<c>`), "&#39;a&amp;b&quot;&lt;c&gt;");

  sb.state.inspectorTab = "specs";
  sb.syncInspector();
  assert.doesNotMatch(bodyEl.innerHTML, /<img |<script>/i);
  assert.match(bodyEl.innerHTML, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.match(bodyEl.innerHTML, /&#39; onclick=&#39;alert\(2\)/);

  sb.state.inspectorTab = "mep";
  sb.syncInspector();
  assert.doesNotMatch(bodyEl.innerHTML, /<svg |<img /i);
  assert.match(bodyEl.innerHTML, /data-insp-part-id="/);
  assert.ok(typeof clickListener === "function", "Expected delegated click listener on #inspector-body");
  clickListener({ target: { closest: () => ({ getAttribute: () => "P-DELEGATED-1" }) } });
  assert.equal(clickedPid, "P-DELEGATED-1");

  sb.state.inspectorTab = "gaps";
  sb.syncInspector();
  assert.doesNotMatch(bodyEl.innerHTML, /<img |<a href=/i);
  assert.match(bodyEl.innerHTML, /&lt;img onerror=alert\(5\)&gt;/);

  // Verify declarative JSON rich pack validator migrates legacy keys and rejects arbitrary JS
  const blockStart = bridgeSrc.indexOf("const RICH_PACK_ALLOWED_TOP_KEYS");
  const blockEnd = bridgeSrc.indexOf("window.__validateExternalRichPackSource = validateExternalRichPackSource;");
  const validate = new Function(`${bridgeSrc.slice(blockStart, blockEnd)}; return validateExternalRichPackSource;`)();
  const migrated = validate(JSON.stringify({ items: { "STR-01": { name: "Shop" } }, equipment: [{ code: "EQ-1" }] }));
  assert.equal(migrated.ok, true);
  assert.equal(migrated.pack.ITEMS["STR-01"].name, "Shop");
  assert.equal(migrated.pack.EQUIPMENT_REGISTER[0].code, "EQ-1");
  let sideEffect = false;
  const jsAttempt = validate("(() => { sideEffect = true; })(); window.__parcelCraftActiveRichPack = {};");
  assert.equal(jsAttempt.ok, false);
  assert.equal(sideEffect, false);
});

check("152. ST-0019 Default Bid Packet redaction, Pre-Export Privacy Dialog, Dossier/Permit/GIS redactions & EXIF-GPS stripping", () => {
  const { sandbox: sb, fieldDocsApi: fdApi, interchangeApi: iApi, propApi: pApi, utilApi: uApi, wbsApi } = makeSandbox();
  const mcSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_media_contractor.js"), "utf8");
  const landSrc = fs.readFileSync(path.join(rootDir, "app-src", "parcelcraft_land_studio.js"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "app-src", "shell_template.html"), "utf8");
  const libSrc = fs.readFileSync(path.join(rootDir, "src-tauri", "src", "lib.rs"), "utf8");

  vm.runInContext(mcSrc, sb, { filename: "parcelcraft_media_contractor.js" });
  vm.runInContext(landSrc, sb, { filename: "parcelcraft_land_studio.js" });

  // 1. Property Dossier redaction toggles preserve stored data while redacting HTML output
  pApi.setActivePropertyProfile({
    ...pApi.getActivePropertyProfile(),
    name: "Pine Hollow",
    address: "987 Private Ridge Rd",
    parcelId: "99-88-77",
    owners: "Alex Homeowner",
    propertyTaxEst: "$4,200/yr",
    insuranceCarrier: "Mutual Shield",
    plssLegal: "NE 1/4 Sec 14",
    originLat: 44.7631,
    originLon: -85.6206
  }, false);
  uApi.addOrUpdatePropertyAccount({ id: "ACT-1", serviceType: "Electric", provider: "Co-op Power", accountNumber: "ACCT-998811", monthlyEstUsd: 165, contact: "555-0199" });
  wbsApi.addPropertyExpense({ id: "EXP-1", date: "2026-06-01", vendor: "Roof Supply", basisType: "CAPITAL_BASIS", amountUsd: 5400, description: "Metal roof" });
  const fullDossier = fdApi.buildPropertyMasterDossierHtml();
  assert.match(fullDossier, /Alex Homeowner/);
  assert.match(fullDossier, /ACCT-998811/);
  assert.match(fullDossier, /987 Private Ridge Rd/);

  const redactedDossier = fdApi.buildPropertyMasterDossierHtml({
    redactOwnerContact: true,
    redactFinancialAndAccounts: true,
    redactGpsCoords: true
  });
  assert.doesNotMatch(redactedDossier, /Alex Homeowner|987 Private Ridge Rd|99-88-77|555-0199/);
  assert.doesNotMatch(redactedDossier, /ACCT-998811|\$4,200\/yr|Mutual Shield|\$5,400|NE 1\/4 Sec 14/);
  assert.match(redactedDossier, /Real-world GPS coordinates omitted/);

  // 2. Permit Site Plan redaction
  const redactedPermit = sb.buildPermitSitePlanHtml({ redactOwnerContact: true });
  assert.doesNotMatch(redactedPermit, /987 Private Ridge Rd|99-88-77/);
  assert.match(redactedPermit, /Address redacted/);

  // 3. GIS GeoJSON / KML / GPX GPS coordinate redaction falls back cleanly to local-foot coords
  const redGj = JSON.parse(iApi.buildPropertyGeoJsonExport(null, null, null, { redactGpsCoords: true, redactOwnerContact: true }));
  assert.equal(redGj.parcelcraftGeoreference.crsEpsg, "LOCAL_FEET");
  assert.equal(redGj.parcelcraftGeoreference.originLat, null);
  assert.equal(redGj.features[0].properties.parcelId, "");
  const redKml = iApi.buildPropertyKmlExport(null, null, null, { redactGpsCoords: true });
  assert.match(redKml, /real-world WGS84 GPS redacted/);
  const redGpx = iApi.buildPropertyGpxExport(null, null, null, { redactGpsCoords: true });
  assert.match(redGpx, /home WGS84 GPS redacted/);

  // 4. Pre-Export Privacy Dialog & EXIF GPS stripper controls exist in HTML & Rust
  assert.match(html, /id="export-privacy-modal"/);
  assert.match(html, /id="set-zip-strip-exif"/);
  assert.match(libSrc, /pub fn strip_jpeg_exif_metadata\(/);
  assert.match(libSrc, /fn export_sanitized_photos_zip\(/);
  const cfg = sb.getExportPrivacyConfig("bid_packet");
  assert.equal(cfg.controls.every((c) => c.defaultChecked === false), true, "Bid packet sensitive opt-ins must default false");
  const photoCfg = sb.getExportPrivacyConfig("share_photos");
  assert.equal(photoCfg.controls[0].defaultChecked, true, "Share photos EXIF-GPS stripping must default true");
});

console.log(`\nFrontend test suite summary: ${passed} / 152 test groups passed.`);



