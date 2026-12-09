#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { connect } from "node:net";

import type { RpcRequest, RpcResponse } from "../protocol/types.js";
import { defaultSocketPath } from "./socket-path.js";
import { readMessages, sendMessage } from "./wire.js";

function usage(): never {
  throw new Error("usage: codex-codebase-viewer <workspace-id> <load|snapshot|reveal> [arguments]");
}

const [, , workspaceId, command, ...args] = process.argv;
if (workspaceId === undefined || command === undefined) usage();

async function requestForCommand(): Promise<RpcRequest> {
  const base = { kind: "request" as const, id: randomUUID(), workspaceId };
  if (command === "snapshot") return { ...base, method: "workspace.snapshot" };
  if (command === "load") {
    const [descriptorPath] = args;
    if (descriptorPath === undefined) usage();
    return { ...base, method: "presentation.load", params: JSON.parse(await readFile(descriptorPath, "utf8")) as unknown };
  }
  if (command === "reveal") {
    const [path, line = "1", column = "1"] = args;
    if (path === undefined) usage();
    return { ...base, method: "editor.reveal", params: { path, line: Number(line), column: Number(column) } };
  }
  return usage();
}

const request = await requestForCommand();
const socket = connect(defaultSocketPath());
socket.on("connect", () => {
  sendMessage(socket, { kind: "register", role: "client" });
  sendMessage(socket, request);
});
readMessages(socket, (message) => {
  if (message.kind !== "response" || message.id !== request.id) return;
  process.stdout.write(`${JSON.stringify(message as RpcResponse, null, 2)}\n`);
  socket.end();
  process.exitCode = "error" in message ? 1 : 0;
});
socket.on("error", (error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
