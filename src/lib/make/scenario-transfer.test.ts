import assert from "node:assert/strict";
import test from "node:test";
import { scenarioFromExport, serializeScenario } from "./scenario-transfer.ts";
import type { Scenario } from "./types.ts";

const sample: Scenario = {
  id: "scn_1",
  name: "Lead router",
  description: "Route new leads",
  folderId: "fld_sales",
  status: "on",
  scheduling: { type: "daily", hour: 9 },
  modules: [
    {
      id: "m1",
      appId: "webhooks",
      moduleId: "custom",
      x: 0,
      y: 0,
      params: {},
    },
    {
      id: "m2",
      appId: "slack",
      moduleId: "send",
      x: 200,
      y: 0,
      params: { text: "hi" },
    },
  ],
  edges: [{ id: "e1", from: "m1", to: "m2" }],
  notes: [{ id: "n1", x: 10, y: 10, text: "start" }],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  operations: 12,
};

test("export drops run stats and import remaps ids, forces off", () => {
  const raw = serializeScenario(sample);
  assert.equal(raw.includes("operations"), false);
  assert.equal(raw.includes("scn_1"), false);
  const next = scenarioFromExport(raw);
  assert.equal(next.name, "Lead router (imported)");
  assert.equal(next.status, "off");
  assert.equal(next.operations, 0);
  assert.equal(next.modules.length, 2);
  assert.notEqual(next.modules[0].id, "m1");
  assert.equal(next.edges[0].from, next.modules[0].id);
  assert.equal(next.edges[0].to, next.modules[1].id);
  assert.equal(next.scheduling.type, "daily");
});

test("rejects a random JSON file", () => {
  assert.throws(() => scenarioFromExport('{"hello":1}'), /not a scenario export/);
});
