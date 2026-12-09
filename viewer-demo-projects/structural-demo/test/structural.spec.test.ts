import assert from "node:assert/strict";
import test from "node:test";

import { createStructuralSystem } from "../src/factory.js";
import type { DemoRequest, TraceLog } from "../src/types.js";

const request: DemoRequest = {
  id: "req-1",
  account: "acct",
  amount: 20,
  tags: ["priority", "discount"]
};

test("Scenario1 simple pipeline validates, evaluates, and mutates local state", async () => {
  const trace: TraceLog = [];

  const result = await createStructuralSystem(trace).run("Scenario1", request);

  assert.deepEqual(result, {
    scenario: "Scenario1",
    status: "accepted",
    value: 27,
    revision: 0,
    details: []
  });
  assert.deepEqual(trace.map((event) => event.owner), ["ClassA", "ClassB", "ClassC", "ClassD", "ClassE", "ClassF", "ClassG", "ClassA"]);
});

test("Scenario2 nested flow authorizes, enriches, calculates, and audits", async () => {
  const trace: TraceLog = [];

  const result = await createStructuralSystem(trace).run("Scenario2", request);

  assert.equal(result.value, 30);
  assert.equal(result.revision, 1);
  assert.deepEqual(trace.map((event) => event.owner).slice(4, 9), ["ClassH", "ClassI", "ClassJ", "ClassK", "ClassL"]);
});

test("Scenario3 parallel aggregation joins three independent branches", async () => {
  const trace: TraceLog = [];

  const result = await createStructuralSystem(trace).run("Scenario3", request);

  assert.equal(result.value, 61);
  assert.deepEqual(result.details, ["25", "16", "20"]);
  assert.deepEqual(trace.filter((event) => ["ClassN", "ClassO", "ClassP"].includes(event.owner)).map((event) => event.owner), [
    "ClassN",
    "ClassO",
    "ClassP"
  ]);
});

test("Scenario4 durable completion restores state and persists three side effects in parallel", async () => {
  const trace: TraceLog = [];
  const system = createStructuralSystem(trace);

  const first = await system.run("Scenario4", request);
  const second = await system.run("Scenario4", request);

  assert.deepEqual(first, { scenario: "Scenario4", status: "accepted", value: 22, revision: 1, details: ["persisted"] });
  assert.deepEqual(second, { scenario: "Scenario4", status: "accepted", value: 44, revision: 2, details: ["persisted"] });
  assert.deepEqual(trace.filter((event) => ["save", "append", "notify"].includes(event.operation)).map((event) => event.owner), [
    "ClassR", "ClassS", "ClassT", "ClassR", "ClassS", "ClassT"
  ]);
});
