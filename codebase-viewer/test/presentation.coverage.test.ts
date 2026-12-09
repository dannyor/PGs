import assert from "node:assert/strict";
import test from "node:test";

import { DescriptorValidationError, parseDescriptor } from "../protocol/validation.js";
import { renderPresentation } from "../viewer/presentation.js";
import { descriptor } from "./fixtures.js";

test("1.1-a — an unknown scenario participant is rejected", () => {
  const input = descriptor();
  input.scenarios[0]!.participants[0]!.blockId = "missing-block";

  assert.throws(() => parseDescriptor(input), DescriptorValidationError);
});

test("1.2-a — duplicate stable block IDs are rejected", () => {
  const input = descriptor();
  input.blocks[1]!.id = input.blocks[0]!.id;

  assert.throws(() => parseDescriptor(input), DescriptorValidationError);
});

test("1.2-b — Codex-authored text is escaped", () => {
  const input = descriptor();
  input.title = "<script>alert('no')</script>";

  const html = renderPresentation(input);

  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(&#39;no&#39;\)&lt;\/script&gt;/);
});
