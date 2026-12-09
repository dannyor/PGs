import { randomBytes } from "node:crypto";

import * as vscode from "vscode";

import type { PresentationDescriptor, SourceLocation } from "../protocol/types.js";
import { renderPresentation } from "../viewer/presentation.js";

type CanvasMessage = { action: "openSource"; path: string; line: number; column: number };

export class PresentationCanvasProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly current: () => PresentationDescriptor | undefined,
    private readonly reveal: (location: SourceLocation) => Promise<void>
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, localResourceRoots: [] };
    view.webview.onDidReceiveMessage((message: CanvasMessage) => void this.handleMessage(message));
    this.refresh();
  }

  refresh(): void {
    if (this.view === undefined) return;
    const descriptor = this.current();
    if (descriptor === undefined) {
      this.view.webview.html = "<!doctype html><html><body><p>No presentation loaded. Ask Codex to load one through the local server.</p></body></html>";
      return;
    }
    this.view.webview.html = renderPresentation(descriptor, {
      vscode: true,
      cspSource: this.view.webview.cspSource,
      nonce: randomBytes(16).toString("hex")
    });
  }

  private async handleMessage(message: CanvasMessage): Promise<void> {
    if (message.action !== "openSource") return;
    if (message.path === "" || !Number.isInteger(message.line) || !Number.isInteger(message.column)) return;
    await this.reveal({ path: message.path, line: message.line, column: message.column });
  }
}
