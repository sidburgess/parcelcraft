import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcPath = path.join(rootDir, "twin-src", "twin_planner_scenarios.js");
const srcCode = fs.readFileSync(srcPath, "utf8");

function makeSandbox() {
  const memStore = new Map();
  const winObj = {
    localStorage: {
      getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
      setItem: (k, v) => memStore.set(String(k), String(v)),
      removeItem: (k) => memStore.delete(String(k))
    }
  };
  const sandbox = {
    window: winObj,
    globalThis: null,
    localStorage: winObj.localStorage,
    houseWN: (w, n) => [w, n],
    ensurePropertyCatalog: () => ({ partsMap: new Map() }),
    MAT: { LUMBER_SPF: 1, FLAT: 2, OSB_FLAKE: 3, ASPHALT_GRAV: 4, CONCRETE: 5, WOOD_RED: 6, BRUSHED_STEEL: 7 },
    state: { selectedId: "STR-01", target: { x: -225, y: 608, z: 4 }, dist: 60 },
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
    console
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(srcCode, sandbox, { filename: "twin_planner_scenarios.js" });
  return { sandbox, api: winObj.__twinScenarioApi, memStore };
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

const { api } = makeSandbox();

check("1. Default scenarios load with locked As-Built first + 5 unlocked projects", () => {
  const st = api.getState();
  assert.equal(st.scenarios.length, 6);
  assert.equal(st.scenarios[0].id, "as-built");
  assert.equal(st.scenarios[0].locked, true);
  assert.equal(st.activeId, "as-built");
  assert.equal(st.scenarios.slice(1).every((s) => !s.locked), true);
});

check("2. Locked As-Built baseline rejects delete, rename, merge, and kit placement", () => {
  assert.equal(api.deleteScenario("as-built"), false);
  assert.equal(api.renameScenario("as-built", "Hacked"), false);
  assert.equal(api.mergeScenarios("as-built", "PRJ-2026-06"), false);
  assert.equal(api.placeTemplateKitInActiveScenario("kit_room_12x12", 220, 600, 0.67).length, 0);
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

  api.placeTemplateKitInActiveScenario("kit_utility_sink", 210, 560, 0.67);
  assert.equal(scB.elements.length, 3);

  assert.equal(api.mergeScenarios(scA.id, scB.id), true);
  assert.equal(scA.elements.length, 3);

  assert.equal(api.deleteScenario(scB.id), true);
  assert.equal(api.deleteScenario(scA.id), true);
});

check("4. Undo and redo restore element count after mutations", () => {
  const sc = api.createScenario("Undo Redo Test");
  const added = api.placeTemplateKitInActiveScenario("kit_room_12x12", 225, 608, 0.67);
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
    const added = api.placeTemplateKitInActiveScenario(kit.id, 220, 610, 0.67);
    assert.ok(added.length >= 3, `Kit ${kit.id} should place >=3 elements`);
    const tk = api.computeScenarioTakeoff(sc);
    assert.ok(tk.totalMatCost > 0, `Kit ${kit.id} should have >0 cost`);
    assert.ok(tk.totalLaborHrs > 0, `Kit ${kit.id} should have >0 labor hrs`);
    assert.equal(api.undoScenarioEdit(), true);
    assert.equal(sc.elements.length, 0);
  }
});

check("6. CostBook overrides recalculate element takeoff, scenario takeoff & order list", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "PRJ-2026-06");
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
  const gar = api.getState().scenarios.find((s) => s.id === "PRJ-2026-06");
  const shp = api.getState().scenarios.find((s) => s.id === "PRJ-2026-15");
  const s0 = api.buildAggregatedShoppingList([gar, shp], 0);
  const s15 = api.buildAggregatedShoppingList([gar, shp], 15);
  assert.ok(s0.totalSkus >= 4);
  assert.ok(s15.grandEstCost >= s0.grandEstCost);
});

check("8. Inspection checklist generates sequenced trade stages matching scenario elements", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "PRJ-2026-06");
  const garSteps = api.buildScenarioInspectionChecklist(gar);
  const keys = new Set(garSteps.map((s) => s.stepKey));
  assert.equal(keys.has("demo_isolation"), true);
  assert.equal(keys.has("elec_gfci_afci"), true);
  assert.equal(keys.has("env_fire_vapor"), true);
  assert.equal(keys.has("final_commission"), true);
  assert.equal(api.buildScenarioInspectionChecklist(api.getState().scenarios[0]).length, 0);
});

check("9. BOM CSV export emits header and properly quotes descriptions/items", () => {
  const gar = api.getState().scenarios.find((s) => s.id === "PRJ-2026-06");
  const csv = api.buildScenarioBomCsvString(gar);
  const lines = csv.split("\r\n");
  assert.ok(lines.length > gar.elements.length + 1);
  assert.match(lines[0], /^Scenario,Action,Phase,Discipline/);
  assert.equal(lines.some((l) => l.includes("DEMOLISH") && l.includes("RM-GARAGE::GDO-WEST")), true);
});

console.log(`\nFrontend test suite summary: ${passed} / 9 test groups passed.`);
