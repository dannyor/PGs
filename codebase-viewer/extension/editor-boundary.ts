import { posix, win32 } from "node:path";

import type { RpcRequest, RpcResponse, SourceLocation, WorkspaceSnapshot } from "../protocol/types.js";

export type EditorSnapshot = Pick<WorkspaceSnapshot, "activeFile" | "selection" | "visibleEditors">;

export interface EditorBoundary {
  snapshot(): Promise<EditorSnapshot>;
  reveal(location: SourceLocation): Promise<void>;
}

function parseLocation(value: unknown): SourceLocation {
  if (typeof value !== "object" || value === null) throw new Error("location parameters are required");
  const location = value as Partial<SourceLocation>;
  if (typeof location.path !== "string" || !Number.isInteger(location.line) || !Number.isInteger(location.column)) {
    throw new Error("location requires path, line, and column");
  }
  const segments = location.path.split(/[\\/]/);
  if (location.path.trim() === "" || posix.isAbsolute(location.path) || win32.isAbsolute(location.path) || segments.includes("..")) {
    throw new Error("location must name a file inside the workspace");
  }
  if ((location.line as number) < 1 || (location.column as number) < 1) throw new Error("location must use positive coordinates");
  return location as SourceLocation;
}

export async function handleEditorRequest(
  request: RpcRequest,
  context: { workspaceId: string; connectionId: string; editor: EditorBoundary }
): Promise<RpcResponse | undefined> {
  try {
    if (request.method === "workspace.snapshot") {
      return {
        kind: "response",
        id: request.id,
        result: { workspaceId: context.workspaceId, connectionId: context.connectionId, schemaVersion: 1, ...await context.editor.snapshot() }
      };
    }
    if (request.method === "editor.reveal") {
      await context.editor.reveal(parseLocation(request.params));
      return { kind: "response", id: request.id, result: { revealed: true } };
    }
    return undefined;
  } catch (error) {
    return {
      kind: "response",
      id: request.id,
      error: { code: "invalid-location", message: error instanceof Error ? error.message : String(error) }
    };
  }
}
