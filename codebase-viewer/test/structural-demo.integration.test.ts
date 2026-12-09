import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import { parseDescriptor } from "../protocol/validation.js";
import { renderPresentation } from "../viewer/presentation.js";

test("the structural C++ demo exercises the full presentation", async () => {
  const json = await readFile(join(process.cwd(), "examples/structural-demo-cpp.json"), "utf8");
  const descriptor = parseDescriptor(JSON.parse(json) as unknown);

  assert.equal(descriptor.blocks.filter((block) => block.kind === "class").length, 20);
  assert.equal(descriptor.blocks.filter((block) => block.kind === "function").length, 22);
  assert.equal(descriptor.scenarios.length, 4);

  const html = renderPresentation(descriptor);
  assert.match(html, /id="scenario-Scenario4"/);
  assert.match(html, /participating function/);
  assert.match(html, /href="#block-ClassT.notify"/);
});
