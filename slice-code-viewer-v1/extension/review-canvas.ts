import { randomBytes } from "node:crypto";

import * as vscode from "vscode";

import type { ReviewItem, ReviewProgress, SequenceStep, SourceLocation, StructureEntity } from "../protocol/types.js";
import { buildReviewOutline } from "./review-outline.js";

interface ReviewCanvasActions {
  open(item: ReviewItem): Promise<void>;
  openLocation(location: SourceLocation): Promise<void>;
  markUnderstood(itemId: string): Promise<void>;
  skip(itemId: string): Promise<void>;
  ask(itemId: string, text: string): Promise<void>;
}

type CanvasMessage =
  | { action: "open" | "understood" | "skip"; itemId: string }
  | { action: "ask"; itemId: string; text: string }
  | { action: "openLocation"; path: string; line: number; column: number };

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function itemCard(item: ReviewItem & { status: string; current: boolean }): string {
  const status = item.current ? "current" : item.status;
  const controls = item.current
    ? `<div class="controls">
        <button data-action="understood" data-item="${escapeHtml(item.id)}">Understood</button>
        <button class="secondary" data-action="skip" data-item="${escapeHtml(item.id)}">Skip</button>
        <form data-question="${escapeHtml(item.id)}">
          <input aria-label="Question or challenge" placeholder="Question or challenge…" required>
          <button class="secondary" type="submit">Send</button>
        </form>
      </div>`
    : "";
  return `<article class="review-item ${escapeHtml(status)}">
    <div class="item-heading">
      <span class="status-dot" aria-hidden="true"></span>
      <span class="status-label">${escapeHtml(status)}</span>
    </div>
    <p class="intent">${escapeHtml(item.intent)}</p>
    <p class="meta">${escapeHtml(item.title)} · ${escapeHtml(item.kind)}</p>
    <button class="source" data-action="open" data-item="${escapeHtml(item.id)}">${escapeHtml(item.location.path)}:${item.location.line}</button>
    ${controls}
  </article>`;
}

function locationButton(location: SourceLocation, label: string): string {
  return `<button class="source" data-action="open-location" data-path="${escapeHtml(location.path)}" data-line="${location.line}" data-column="${location.column}">${escapeHtml(label)}</button>`;
}

function structureBranch(entities: StructureEntity[], parentId?: string, depth = 0): string {
  return entities
    .filter((entity) => entity.parentId === parentId)
    .map((entity) => {
      const children = structureBranch(entities, entity.id, depth + 1);
      const methods = entity.methods.map((method) => `<li class="method ${method.complexity}">
        <div><strong>${escapeHtml(method.name)}()</strong><span class="complexity">${escapeHtml(method.complexity)}</span></div>
        <p>${escapeHtml(method.intent)}</p>
        ${locationButton(method.location, `${method.location.path}:${method.location.line}`)}
      </li>`).join("");
      return `<details class="entity depth-${Math.min(depth, 3)}" ${depth < 2 ? "open" : ""}>
        <summary><span><strong>${escapeHtml(entity.name)}</strong> — ${escapeHtml(entity.role)}</span><span>${entity.methods.length} methods</span></summary>
        ${locationButton(entity.location, `${entity.location.path}:${entity.location.line}`)}
        <ul class="methods">${methods}</ul>
        ${children === "" ? "" : `<div class="children">${children}</div>`}
      </details>`;
    }).join("");
}

function sequenceSteps(steps: SequenceStep[], entities: Map<string, StructureEntity>): string {
  return `<div class="sequence-steps">${steps.map((step) => {
    if (step.type === "call") {
      const target = entities.get(step.to);
      const method = target?.methods.find((candidate) => candidate.id === step.methodId);
      return `<div class="sequence-step call-step">
        <div class="call-line"><span>${escapeHtml(step.from)}</span><span class="arrow">→</span><strong>${escapeHtml(step.to)}.${escapeHtml(method?.name ?? step.methodId)}()</strong></div>
        <p>${escapeHtml(step.label)}</p>
        ${method === undefined ? "" : locationButton(method.location, `${method.location.path}:${method.location.line}`)}
        ${step.children === undefined ? "" : sequenceSteps(step.children, entities)}
      </div>`;
    }
    if (step.type === "parallel") {
      return `<div class="sequence-step parallel-step">
        <div class="parallel-title">⇉ ${escapeHtml(step.label)}</div>
        <div class="parallel-branches">${step.branches.map((branch) => `<section><h3>${escapeHtml(branch.label)}</h3>${sequenceSteps(branch.steps, entities)}</section>`).join("")}</div>
      </div>`;
    }
    return `<div class="sequence-step effect-step ${step.type}"><strong>${step.type === "io" ? "I/O" : "STATE"} · ${escapeHtml(step.owner)}</strong><span>${escapeHtml(step.label)}</span></div>`;
  }).join("")}</div>`;
}

export function renderReviewCanvas(progress: ReviewProgress | undefined, cspSource: string, nonce: string): string {
  const content = progress === undefined
    ? `<main class="empty"><h1>No active slice</h1><p>Load a review descriptor from Codex to begin.</p></main>`
    : (() => {
        const outline = buildReviewOutline(progress);
        const scenarios = outline.scenarioGroups.map(({ scenario, testItems, mainItems }) => {
          const containsCurrent = [...testItems, ...mainItems].some((item) => item.current);
          return `<details class="scenario" ${containsCurrent ? "open" : ""}>
            <summary>
              <span><strong>${escapeHtml(scenario.id)}</strong> ${escapeHtml(scenario.title)}</span>
              <span class="counts">${testItems.length} test · ${mainItems.length} main</span>
            </summary>
            <p class="behavior">${escapeHtml(scenario.behavior)}</p>
            <div class="role-grid">
              <section class="role test-role">
                <h2>Test code</h2>
                ${testItems.map(itemCard).join("")}
              </section>
              <section class="role main-role">
                <h2>Main code</h2>
                ${mainItems.map(itemCard).join("")}
              </section>
            </div>
          </details>`;
        }).join("");
        const questions = outline.questions.length === 0
          ? ""
          : `<section class="questions"><h2>Pending questions</h2>${outline.questions.map((question) =>
              `<p><strong>${escapeHtml(question.itemId)}</strong> — ${escapeHtml(question.text)}</p>`).join("")}</section>`;
        const entities = progress.descriptor.entities ?? [];
        const entityMap = new Map(entities.map((entity) => [entity.id, entity]));
        const structure = entities.length === 0
          ? `<p class="empty-mode">This descriptor does not define a structural model.</p>`
          : `<section class="structure-tree">${structureBranch(entities)}</section>`;
        const sequence = outline.scenarios.some((scenario) => (scenario.sequence?.length ?? 0) > 0)
          ? `<section class="sequence-scenarios">${outline.scenarios.map((scenario, index) => `<details class="sequence-scenario" ${index === 0 ? "open" : ""}>
              <summary><span><strong>${escapeHtml(scenario.id)}</strong> ${escapeHtml(scenario.title)}</span><span class="complexity-badge">${escapeHtml(scenario.complexity ?? "scenario")}</span></summary>
              <p class="behavior">${escapeHtml(scenario.behavior)}</p>
              ${sequenceSteps(scenario.sequence ?? [], entityMap)}
            </details>`).join("")}</section>`
          : `<p class="empty-mode">This descriptor does not define scenario sequences.</p>`;
        return `<main>
          <header>
            <p class="eyebrow">Active slice</p>
            <h1>${escapeHtml(outline.title)}</h1>
            <p class="promise">${escapeHtml(outline.promise)}</p>
            <p class="progress">${outline.progress.understood} understood · ${outline.progress.skipped} skipped · ${outline.progress.total} total</p>
          </header>
          <nav class="mode-tabs" aria-label="Review canvas modes">
            <button class="mode-tab active" data-view="review">Review</button>
            <button class="mode-tab" data-view="structure">Structure</button>
            <button class="mode-tab" data-view="sequence">Sequence</button>
          </nav>
          <section class="mode-panel active" data-panel="review"><section class="scenarios">${scenarios}</section>${questions}</section>
          <section class="mode-panel" data-panel="structure" hidden>${structure}</section>
          <section class="mode-panel" data-panel="sequence" hidden>${sequence}</section>
        </main>`;
      })();

  return `<!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
    <style nonce="${nonce}">
      * { box-sizing: border-box; }
      body { margin: 0; color: var(--vscode-foreground); background: var(--vscode-sideBar-background); font-family: var(--vscode-font-family); }
      main { padding: 14px; }
      .empty { color: var(--vscode-descriptionForeground); }
      header { padding: 2px 2px 14px; border-bottom: 1px solid var(--vscode-panel-border); }
      .eyebrow { margin: 0 0 4px; color: var(--vscode-descriptionForeground); font-size: 11px; text-transform: uppercase; letter-spacing: .12em; }
      h1 { margin: 0; font-size: 20px; line-height: 1.2; }
      .promise { margin: 8px 0; line-height: 1.45; }
      .progress { margin: 0; color: var(--vscode-descriptionForeground); font-size: 12px; }
      .mode-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin: 12px 0 2px; padding: 3px; border-radius: 6px; background: var(--vscode-editor-background); }
      .mode-tab { color: var(--vscode-button-secondaryForeground); background: transparent; }
      .mode-tab.active { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
      .mode-panel { padding-top: 2px; }
      .mode-panel[hidden] { display: none; }
      .empty-mode { padding: 14px; color: var(--vscode-descriptionForeground); border: 1px dashed var(--vscode-panel-border); border-radius: 6px; }
      .scenarios { display: grid; gap: 12px; padding-top: 14px; }
      .scenario { border: 1px solid var(--vscode-panel-border); border-radius: 7px; background: var(--vscode-editor-background); overflow: hidden; }
      summary { display: flex; justify-content: space-between; gap: 12px; padding: 12px; cursor: pointer; background: var(--vscode-sideBarSectionHeader-background); }
      .counts { flex: none; color: var(--vscode-descriptionForeground); font-size: 11px; }
      .behavior { margin: 0; padding: 12px; color: var(--vscode-descriptionForeground); line-height: 1.4; border-top: 1px solid var(--vscode-panel-border); }
      .role-grid { display: grid; gap: 12px; padding: 0 12px 12px; }
      .role { min-width: 0; }
      .role h2, .questions h2 { margin: 10px 0 7px; font-size: 11px; text-transform: uppercase; letter-spacing: .1em; }
      .test-role h2 { color: var(--vscode-testing-iconPassed); }
      .main-role h2 { color: var(--vscode-symbolIcon-classForeground); }
      .review-item { margin-top: 8px; padding: 11px; border: 1px solid var(--vscode-panel-border); border-radius: 6px; background: var(--vscode-input-background); }
      .review-item.current { border-color: var(--vscode-focusBorder); box-shadow: 0 0 0 1px var(--vscode-focusBorder); }
      .review-item.understood { opacity: .72; }
      .review-item.skipped { opacity: .58; }
      .item-heading { display: flex; align-items: center; gap: 6px; color: var(--vscode-descriptionForeground); font-size: 10px; text-transform: uppercase; }
      .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--vscode-descriptionForeground); }
      .current .status-dot { background: var(--vscode-focusBorder); }
      .understood .status-dot { background: var(--vscode-testing-iconPassed); }
      .intent { margin: 7px 0; line-height: 1.4; font-weight: 600; }
      .meta { margin: 0 0 7px; color: var(--vscode-descriptionForeground); font-size: 11px; }
      button, input { font: inherit; }
      button { border: 1px solid transparent; border-radius: 3px; padding: 5px 9px; color: var(--vscode-button-foreground); background: var(--vscode-button-background); cursor: pointer; }
      button:hover { background: var(--vscode-button-hoverBackground); }
      button.secondary, button.source { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
      button.source { width: 100%; overflow: hidden; text-align: left; text-overflow: ellipsis; white-space: nowrap; }
      .controls { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
      form { display: flex; flex: 1 1 100%; gap: 6px; }
      input { min-width: 0; flex: 1; padding: 6px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border); }
      .questions { margin-top: 14px; padding-top: 8px; border-top: 1px solid var(--vscode-panel-border); }
      .questions p { padding: 8px; background: var(--vscode-input-background); border-radius: 5px; }
      .structure-tree, .sequence-scenarios { display: grid; gap: 9px; padding-top: 12px; }
      .entity { border-left: 2px solid var(--vscode-tree-indentGuidesStroke); background: var(--vscode-editor-background); }
      .entity > summary { padding: 9px; }
      .entity > .source { margin: 7px 9px 0; width: calc(100% - 18px); }
      .children { display: grid; gap: 7px; margin: 8px 0 8px 12px; }
      .methods { display: grid; gap: 6px; margin: 8px; padding: 0; list-style: none; }
      .method { padding: 8px; border-radius: 5px; background: var(--vscode-input-background); }
      .method > div { display: flex; justify-content: space-between; gap: 8px; }
      .method p { margin: 5px 0 7px; color: var(--vscode-descriptionForeground); line-height: 1.35; }
      .complexity, .complexity-badge { color: var(--vscode-descriptionForeground); font-size: 10px; text-transform: uppercase; letter-spacing: .08em; }
      .sequence-scenario { border: 1px solid var(--vscode-panel-border); border-radius: 7px; overflow: hidden; }
      .sequence-steps { display: grid; gap: 7px; margin: 8px 10px 10px; }
      .sequence-step { padding: 8px; border-left: 2px solid var(--vscode-focusBorder); border-radius: 4px; background: var(--vscode-input-background); }
      .sequence-step .sequence-steps { margin: 8px 0 0 12px; }
      .call-line { display: flex; align-items: center; gap: 6px; font-size: 12px; }
      .call-line .arrow { color: var(--vscode-focusBorder); font-weight: 700; }
      .call-step p { margin: 5px 0 7px; color: var(--vscode-descriptionForeground); }
      .parallel-step { border-left-color: var(--vscode-symbolIcon-eventForeground); }
      .parallel-title { font-weight: 700; margin-bottom: 8px; }
      .parallel-branches { display: grid; gap: 8px; }
      .parallel-branches > section { padding: 7px; border: 1px dashed var(--vscode-panel-border); border-radius: 5px; }
      .parallel-branches h3 { margin: 0 0 6px; color: var(--vscode-descriptionForeground); font-size: 10px; text-transform: uppercase; }
      .effect-step { display: flex; gap: 8px; align-items: baseline; border-left-color: var(--vscode-testing-iconPassed); }
      .effect-step.io { border-left-color: var(--vscode-symbolIcon-fileForeground); }
      @media (min-width: 620px) { .role-grid { grid-template-columns: 1fr 1fr; } }
      @media (min-width: 760px) { .parallel-branches { grid-template-columns: repeat(3, 1fr); } }
    </style>
  </head>
  <body>
    ${content}
    <script nonce="${nonce}">
      const vscode = acquireVsCodeApi();
      document.addEventListener('click', (event) => {
        const tab = event.target.closest('button[data-view]');
        if (tab) {
          document.querySelectorAll('.mode-tab').forEach((candidate) => candidate.classList.toggle('active', candidate === tab));
          document.querySelectorAll('.mode-panel').forEach((panel) => {
            const active = panel.dataset.panel === tab.dataset.view;
            panel.classList.toggle('active', active);
            panel.hidden = !active;
          });
          return;
        }
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        if (button.dataset.action === 'open-location') {
          vscode.postMessage({
            action: 'openLocation',
            path: button.dataset.path,
            line: Number(button.dataset.line),
            column: Number(button.dataset.column)
          });
          return;
        }
        vscode.postMessage({ action: button.dataset.action, itemId: button.dataset.item });
      });
      document.addEventListener('submit', (event) => {
        const form = event.target.closest('form[data-question]');
        if (!form) return;
        event.preventDefault();
        const input = form.querySelector('input');
        const text = input.value.trim();
        if (!text) return;
        vscode.postMessage({ action: 'ask', itemId: form.dataset.question, text });
        input.value = '';
      });
    </script>
  </body>
  </html>`;
}

export class ReviewCanvasProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly getProgress: () => ReviewProgress | undefined,
    private readonly actions: ReviewCanvasActions
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, localResourceRoots: [] };
    view.webview.onDidReceiveMessage((message: CanvasMessage) => void this.handleMessage(message));
    this.refresh();
  }

  refresh(): void {
    if (this.view === undefined) return;
    this.view.webview.html = renderReviewCanvas(
      this.getProgress(),
      this.view.webview.cspSource,
      randomBytes(16).toString("hex")
    );
  }

  private async handleMessage(message: CanvasMessage): Promise<void> {
    if (message.action === "openLocation") {
      if (message.path !== "" && Number.isInteger(message.line) && Number.isInteger(message.column)) {
        await this.actions.openLocation({ path: message.path, line: message.line, column: message.column });
      }
      return;
    }
    const progress = this.getProgress();
    const item = progress?.descriptor.items.find((candidate) => candidate.id === message.itemId);
    if (item === undefined) return;
    if (message.action === "open") await this.actions.open(item);
    if (message.action === "understood") await this.actions.markUnderstood(item.id);
    if (message.action === "skip") await this.actions.skip(item.id);
    if (message.action === "ask" && message.text.trim() !== "") await this.actions.ask(item.id, message.text);
  }
}
