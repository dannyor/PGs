import { parseDescriptor } from "../protocol/validation.js";
import type { CodeBlock, CodeScenario, PresentationDescriptor, SourceLocation } from "../protocol/types.js";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface PresentationRenderOptions {
  vscode?: boolean;
  cspSource?: string;
  nonce?: string;
}

function source(location: SourceLocation): string {
  return `<button class="source" data-action="open-source" data-path="${escapeHtml(location.path)}" data-line="${location.line}" data-column="${location.column}">${escapeHtml(location.path)}:${location.line}</button>`;
}

function scenarioLink(scenario: CodeScenario, role: string): string {
  return `<li><a data-target-view="scenarios" href="#scenario-${scenario.id}">${escapeHtml(scenario.title)}</a><span>${escapeHtml(role)}</span></li>`;
}

function blockScenarioLinks(block: CodeBlock, scenarios: CodeScenario[]): string {
  const involved = scenarios.flatMap((scenario) => {
    const participant = scenario.participants.find((candidate) => candidate.blockId === block.id);
    return participant === undefined ? [] : [scenarioLink(scenario, participant.role)];
  });
  return involved.length === 0
    ? `<p class="muted">No scenarios declared for this block.</p>`
    : `<h3>Scenarios</h3><ul class="relationships">${involved.join("")}</ul>`;
}

function blockCard(block: CodeBlock, scenarios: CodeScenario[], children: CodeBlock[]): string {
  const functions = children.length === 0
    ? ""
    : `<details class="functions"><summary>${children.length} function${children.length === 1 ? "" : "s"}</summary>${children.map((child) =>
        blockCard(child, scenarios, [])).join("")}</details>`;
  return `<article class="block-card ${block.kind}" id="block-${block.id}">
    <div class="card-heading"><div><span class="kind">${escapeHtml(block.kind)}</span><h2>${escapeHtml(block.name)}</h2></div>${source(block.location)}</div>
    <p>${escapeHtml(block.role)}</p>
    ${blockScenarioLinks(block, scenarios)}
    ${functions}
  </article>`;
}

function participantList(scenario: CodeScenario, blocks: Map<string, CodeBlock>): string {
  const participants = new Map(scenario.participants.map((participant) => [participant.blockId, participant]));
  const visible = scenario.participants.filter((participant) => blocks.get(participant.blockId)!.parentId === undefined);
  return `<ul class="participants">${visible.map((participant) => {
    const block = blocks.get(participant.blockId)!;
    const functions = [...blocks.values()].filter((candidate) =>
      candidate.parentId === block.id && participants.has(candidate.id));
    const functionGroup = functions.length === 0
      ? ""
      : `<details class="participant-functions"><summary>${functions.length} participating function${functions.length === 1 ? "" : "s"}</summary><ul>${functions.map((candidate) => {
          const functionParticipant = participants.get(candidate.id)!;
          return `<li><a data-target-view="blocks" href="#block-${candidate.id}">${escapeHtml(candidate.name)}</a><span>${escapeHtml(functionParticipant.role)}</span></li>`;
        }).join("")}</ul></details>`;
    return `<li><div class="participant-main"><a data-target-view="blocks" href="#block-${block.id}">${escapeHtml(block.name)}</a><span>${escapeHtml(participant.role)}</span></div>${functionGroup}</li>`;
  }).join("")}</ul>`;
}

function scenarioCard(scenario: CodeScenario, blocks: Map<string, CodeBlock>): string {
  const evidence = scenario.evidence.map((item) => `<li><span class="evidence-kind">${escapeHtml(item.kind)}</span><strong>${escapeHtml(item.label)}</strong>${source(item.location)}</li>`).join("");
  return `<article class="scenario-card" id="scenario-${scenario.id}">
    <div class="card-heading"><div><span class="kind">scenario</span><h2>${escapeHtml(scenario.title)}</h2></div></div>
    <dl class="behavior">
      <dt>Actor</dt><dd>${escapeHtml(scenario.actor)}</dd>
      <dt>Starting state</dt><dd>${escapeHtml(scenario.startingState)}</dd>
      <dt>Action</dt><dd>${escapeHtml(scenario.action)}</dd>
      <dt>Result</dt><dd>${escapeHtml(scenario.result)}</dd>
    </dl>
    <h3>Participating blocks</h3>${participantList(scenario, blocks)}
    <h3>Evidence</h3><ul class="evidence">${evidence}</ul>
  </article>`;
}

export function renderPresentation(value: unknown, options: PresentationRenderOptions = {}): string {
  const descriptor = parseDescriptor(value);
  const blocks = new Map(descriptor.blocks.map((block) => [block.id, block]));
  const topLevelBlocks = descriptor.blocks.filter((block) => block.parentId === undefined);
  const blockCards = topLevelBlocks.map((block) => blockCard(
    block,
    descriptor.scenarios,
    descriptor.blocks.filter((candidate) => candidate.parentId === block.id)
  )).join("");
  const scenarioCards = descriptor.scenarios.map((scenario) => scenarioCard(scenario, blocks)).join("");

  const nonce = options.nonce ?? "";
  const csp = options.cspSource === undefined
    ? ""
    : `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${options.cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';">`;
  const vscodeSetup = options.vscode === true ? "const vscode = acquireVsCodeApi();" : "";
  const sourceAction = options.vscode === true
    ? `const source = event.target.closest('[data-action="open-source"]');
      if (source) {
        vscode.postMessage({ action: 'openSource', path: source.dataset.path, line: Number(source.dataset.line), column: Number(source.dataset.column) });
        return;
      }`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${csp}
  <title>${escapeHtml(descriptor.title)}</title>
  <style${nonce === "" ? "" : ` nonce="${nonce}"`}>
    :root { color-scheme: light dark; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #dfe6ee; background: #10151b; }
    header { padding: 24px clamp(18px, 4vw, 52px) 18px; border-bottom: 1px solid #2b3744; background: #151c24; }
    h1 { margin: 0; font-size: clamp(24px, 4vw, 38px); }
    header p { margin: 7px 0 0; color: #91a0af; }
    nav { display: flex; gap: 8px; padding: 12px clamp(18px, 4vw, 52px); position: sticky; top: 0; z-index: 3; background: #10151be8; backdrop-filter: blur(10px); }
    button { padding: 9px 18px; border: 1px solid #3a4959; border-radius: 999px; color: #c7d2df; background: #19222c; cursor: pointer; }
    button.active { color: #071119; background: #68d4c7; border-color: #68d4c7; font-weight: 700; }
    main { padding: 10px clamp(18px, 4vw, 52px) 48px; }
    .panel[hidden] { display: none; }
    .panel { display: grid; gap: 14px; max-width: 1100px; }
    article { scroll-margin-top: 80px; padding: 18px; border: 1px solid #2b3744; border-radius: 12px; background: #151c24; }
    article:target { border-color: #68d4c7; box-shadow: 0 0 0 2px #68d4c733; }
    .card-heading { display: flex; justify-content: space-between; gap: 18px; align-items: start; }
    h2 { margin: 3px 0 0; font-size: 20px; }
    h3 { margin: 18px 0 8px; color: #91a0af; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; }
    .kind, .evidence-kind { color: #68d4c7; font-size: 11px; letter-spacing: .09em; text-transform: uppercase; }
    .source { padding: 0; border: 0; border-radius: 0; color: #82b8ff; background: transparent; font-family: ui-monospace, monospace; font-size: 12px; text-align: left; }
    ul { margin: 0; padding: 0; list-style: none; }
    .relationships li, .participant-main, .participant-functions li { display: grid; grid-template-columns: minmax(180px, .7fr) 1fr; gap: 12px; padding: 8px 0; border-top: 1px solid #26313d; }
    a { color: #82b8ff; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .functions { margin-top: 16px; padding: 10px; border: 1px solid #2b3744; border-radius: 8px; }
    .functions > summary { cursor: pointer; color: #91a0af; }
    .functions article { margin-top: 10px; background: #10151b; }
    .participant-functions { margin: 0 0 6px 18px; color: #91a0af; }
    .participant-functions > summary { cursor: pointer; font-size: 12px; }
    .participant-functions ul { color: #dfe6ee; }
    .behavior { display: grid; grid-template-columns: 130px 1fr; gap: 7px 14px; }
    dt { color: #91a0af; }
    dd { margin: 0; }
    .evidence li { display: grid; grid-template-columns: 100px 1fr auto; gap: 10px; padding: 8px 0; border-top: 1px solid #26313d; }
    .muted { color: #91a0af; }
    @media (max-width: 620px) {
      .card-heading, .relationships li, .participant-main, .participant-functions li, .evidence li { display: block; }
      .source { display: block; margin-top: 5px; }
      .behavior { grid-template-columns: 1fr; }
      dd { margin-bottom: 8px; }
    }
  </style>
</head>
<body>
  <header><h1>${escapeHtml(descriptor.title)}</h1><p>Curated by Codex from ${escapeHtml(descriptor.workspaceRoot)}</p></header>
  <nav aria-label="Presentation views">
    <button class="active" data-view="blocks">Blocks</button>
    <button data-view="scenarios">Scenarios</button>
  </nav>
  <main>
    <section class="panel" data-panel="blocks">${blockCards}</section>
    <section class="panel" data-panel="scenarios" hidden>${scenarioCards}</section>
  </main>
  <script${nonce === "" ? "" : ` nonce="${nonce}"`}>
    ${vscodeSetup}
    const show = (view) => {
      document.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== view; });
      document.querySelectorAll('button[data-view]').forEach((button) => { button.classList.toggle('active', button.dataset.view === view); });
    };
    document.addEventListener('click', (event) => {
      ${sourceAction}
      const control = event.target.closest('[data-view], [data-target-view]');
      if (!control) return;
      show(control.dataset.view || control.dataset.targetView);
      const target = control.getAttribute('href');
      if (target) document.querySelector(target)?.closest('details')?.setAttribute('open', '');
    });
    if (location.hash.startsWith('#scenario-')) show('scenarios');
  </script>
</body>
</html>`;
}

export function renderDescriptor(descriptor: PresentationDescriptor): string {
  return renderPresentation(descriptor);
}
