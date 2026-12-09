import assert from "node:assert/strict";
import test from "node:test";

import { renderPresentation } from "../viewer/presentation.js";
import { descriptor } from "./fixtures.js";

/*
 * SPECIFICATION TESTS
 *
 * These tests are an executable specification of bidirectional codebase
 * navigation. Keep them scenario-focused and readable. Put malformed input,
 * escaping, and exhaustive variations in the coverage tests.
 */

test("1.1 — a block leads to each behavior in which it participates", () => {
  const html = renderPresentation(descriptor());

  assert.match(html, /id="block-reservation-service"/);
  assert.match(
    html,
    /data-target-view="scenarios"[^>]*href="#scenario-reserve-available-item"[^>]*>Reserve an available item/
  );
  assert.match(html, />Reserve an available item<\/a><span>coordinates the request<\/span>/);
});

test("1.2 — a scenario leads back to each participating block", () => {
  const html = renderPresentation(descriptor());

  assert.match(html, /id="scenario-reserve-available-item"/);
  assert.match(
    html,
    /data-target-view="blocks"[^>]*href="#block-inventory-ledger"[^>]*>InventoryLedger/
  );
  assert.match(html, />InventoryLedger<\/a><span>records the inventory change<\/span>/);
});
