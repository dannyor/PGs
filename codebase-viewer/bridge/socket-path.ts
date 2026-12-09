import { tmpdir } from "node:os";
import { join } from "node:path";

export function defaultSocketPath(): string {
  return process.env.CODEX_CODEBASE_VIEWER_SOCKET
    ?? join(tmpdir(), `codex-codebase-viewer-${process.getuid?.() ?? "user"}`, "bridge.sock");
}
