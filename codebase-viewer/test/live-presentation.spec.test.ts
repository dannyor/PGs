import assert from "node:assert/strict";
import test from "node:test";

import { BridgeRouter } from "../bridge/router.js";
import { handlePresentationRequest } from "../extension/presentation-boundary.js";
import { schemaVersion, type RpcRequest, type WireMessage } from "../protocol/types.js";
import { descriptor } from "./fixtures.js";

class FakeSocket {
  readonly messages: WireMessage[] = [];
  destroyed = false;
  write(value: string): boolean {
    this.messages.push(JSON.parse(value) as WireMessage);
    return true;
  }
  end(): void { this.destroyed = true; }
  destroy(): void { this.destroyed = true; }
}

test("2.1 — Codex sends a presentation through the server to the workspace", () => {
  const router = new BridgeRouter();
  const extension = new FakeSocket();
  const client = new FakeSocket();
  const request: RpcRequest = {
    kind: "request",
    id: "load-1",
    workspaceId: "/workspace/reservation",
    method: "presentation.load",
    params: descriptor()
  };

  router.handle(extension as never, {
    kind: "register",
    role: "extension",
    workspaceId: request.workspaceId,
    connectionId: "connection-1",
    schemaVersion
  });
  router.handle(client as never, request);

  assert.deepEqual(extension.messages.at(-1), request);
  router.handle(extension as never, { kind: "response", id: request.id, result: { loaded: true } });
  assert.deepEqual(client.messages.at(-1), { kind: "response", id: request.id, result: { loaded: true } });
});

test("2.2 — the extension accepts a workspace presentation", async () => {
  let loaded = "";
  const request: RpcRequest = {
    kind: "request",
    id: "load-2",
    workspaceId: "/workspace/reservation",
    method: "presentation.load",
    params: descriptor()
  };

  const response = await handlePresentationRequest(request, {
    workspaceId: request.workspaceId,
    load: async (presentation) => { loaded = presentation.id; }
  });

  assert.deepEqual(response, { kind: "response", id: request.id, result: { loaded: true, presentationId: "reservation-presentation" } });
  assert.equal(loaded, "reservation-presentation");
});
