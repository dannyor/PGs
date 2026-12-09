import { randomUUID } from "node:crypto";
import { relative, resolve, sep } from "node:path";

import * as vscode from "vscode";

import type { PresentationDescriptor, RpcRequest, RpcResponse, SourceLocation } from "../protocol/types.js";
import { ExtensionBridgeClient } from "./bridge-client.js";
import { handleEditorRequest, type EditorBoundary } from "./editor-boundary.js";
import { PresentationCanvasProvider } from "./presentation-canvas.js";
import { handlePresentationRequest } from "./presentation-boundary.js";

function rpcError(request: RpcRequest, message: string): RpcResponse {
  return { kind: "response", id: request.id, error: { code: "invalid-request", message } };
}

export function activate(context: vscode.ExtensionContext): void {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (root === undefined) throw new Error("Codebase Viewer requires one local workspace folder");
  if (root.scheme !== "file") throw new Error("Codebase Viewer requires one local workspace folder");
  const workspaceId = root.fsPath;
  const connectionId = randomUUID();
  const output = vscode.window.createOutputChannel("Codex Codebase Viewer");
  let current: PresentationDescriptor | undefined;

  async function reveal(location: SourceLocation): Promise<void> {
    const target = resolve(workspaceId, location.path);
    const fromRoot = relative(workspaceId, target);
    if (fromRoot === "" || fromRoot === ".." || fromRoot.startsWith(`..${sep}`)) {
      throw new Error("location must name a file inside the workspace");
    }
    const uri = vscode.Uri.file(target);
    await vscode.workspace.fs.stat(uri);
    const document = await vscode.workspace.openTextDocument(uri);
    if (location.line < 1 || location.line > document.lineCount || location.column < 1) {
      throw new Error("location is outside the document");
    }
    const line = document.lineAt(location.line - 1);
    if (location.column > line.text.length + 1) throw new Error("location is outside the document");
    const position = new vscode.Position(location.line - 1, location.column - 1);
    const editor = await vscode.window.showTextDocument(document, { preview: false });
    editor.selection = new vscode.Selection(position, position);
    editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  const canvas = new PresentationCanvasProvider(() => current, reveal);
  const registration = vscode.window.registerWebviewViewProvider(
    "codexCodebaseViewer.canvas",
    canvas,
    { webviewOptions: { retainContextWhenHidden: true } }
  );

  const editor: EditorBoundary = {
    snapshot: async () => {
      const active = vscode.window.activeTextEditor;
      return {
        activeFile: active === undefined ? undefined : relative(workspaceId, active.document.uri.fsPath),
        selection: active === undefined ? undefined : {
          startLine: active.selection.start.line + 1,
          startColumn: active.selection.start.character + 1,
          endLine: active.selection.end.line + 1,
          endColumn: active.selection.end.character + 1
        },
        visibleEditors: vscode.window.visibleTextEditors.map((value) => relative(workspaceId, value.document.uri.fsPath))
      };
    },
    reveal
  };

  async function handleRequest(request: RpcRequest): Promise<RpcResponse> {
    const presentation = await handlePresentationRequest(request, {
      workspaceId,
      load: async (descriptor) => {
        current = descriptor;
        canvas.refresh();
      }
    });
    if (presentation !== undefined) return presentation;
    const editorResponse = await handleEditorRequest(request, { workspaceId, connectionId, editor });
    if (editorResponse !== undefined) return editorResponse;
    return rpcError(request, `unknown method ${request.method}`);
  }

  const bridge = new ExtensionBridgeClient(workspaceId, connectionId, handleRequest, (message) => output.appendLine(message));
  bridge.start();
  context.subscriptions.push(output, registration, bridge);
}

export function deactivate(): void {}
