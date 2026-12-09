import assert from "node:assert/strict";
import test from "node:test";

import { ClassB, ClassC } from "../src/core.js";
import type { TraceLog } from "../src/types.js";

test("coverage: the input boundary rejects empty and malformed requests", () => {
  const trace: TraceLog = [];
  const gateway = new ClassB(trace);
  const parser = new ClassC(trace);

  assert.throws(() => gateway.accept("   "), /must not be empty/);
  assert.throws(() => parser.parse('{"id":1}'), /shape is invalid/);
});
