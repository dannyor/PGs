# Codebase Viewer

Codebase Viewer is a code-server/VS Code extension through which a Codex
session shows and explains an existing codebase to a developer. Its starting
point is a directory, not a prepared development slice. Codex inspects that
directory, decides what is relevant, and sends a presentation through a local
server to two complementary views:

- **Blocks** answers: **What concrete entities are present or participate?**
- **Scenarios** answers: **What behavior occurs, and what observable result
  does it produce?**

The views are two projections of one code model. From a block, the developer
can ask which scenarios involve it. From a scenario, the developer can ask
which blocks participate in it. Navigation must preserve this relationship in
both directions.

## Product intent

The viewer is a meeting surface between a Codex session and a human developer.
Codex is the curator: it chooses and arranges the codebase "merchandise" it
wants to show. The viewer renders that presentation, makes it navigable, and
keeps the source code close at hand. It is not an autonomous codebase analyzer
or discovery product. The viewer should distinguish source facts from Codex
inferences and link claims back to source or test evidence.

The Blocks and Scenarios surface is navigation around the code, not a
replacement for it. Every declared source location is an editor action: when
selected, the extension opens the actual workspace file at the declared line
and column.

## Runtime architecture

```text
Codex session or skill
        │
        │ CLI / future MCP adapter
        ▼
local Unix-socket server
        │
        │ correlated JSON request/response
        ▼
code-server / VS Code extension
        ├── Blocks & Scenarios webview
        └── real source editor
```

The server is persistent and routes by absolute workspace ID. Codex may replace
the active presentation at any time without restarting the viewer.

The sibling project
[`../slice-code-viewer-v1`](../slice-code-viewer-v1) is an architectural and
interaction reference. This project branches from its ideas, but not from its
slice-centered information model.

## View 1: Blocks

Blocks presents an **entity tree or map** of tangible code participants. A
tangible entity is initially understood as either:

- a concrete implementation type; or
- a type that can be instantiated.

Examples include concrete classes, structs, services, handlers, repositories,
adapters, and executable entry points. C++ free functions are also blocks, but
they should normally be collapsed or presented as part of their owning or
related entity so a large function inventory does not overwhelm the view.
Abstract bases, interfaces, templates, modules, scripts, processes, and
data-only types may be shown as supporting context when they clarify a tangible
entity, but they are not automatically first-class tree nodes.

The tree is a navigation structure, not necessarily an inheritance tree.
Containment, construction, ownership, collaboration, and inheritance are
different relationships and should remain distinguishable. Hierarchy details
may be shown on an entity without forcing the entire navigation tree to use
that hierarchy.

Selecting a block should reveal at least:

- its role and source locations;
- relevant members or operations;
- important relationships to other blocks;
- the scenarios in which it participates; and
- the evidence and confidence behind inferred relationships.

## View 2: Scenarios

Scenarios presents observable behavior in domain language. Following the
dSlice behavioral model, a scenario should identify:

- the actor or caller;
- the relevant starting state;
- the action or stimulus; and
- the observable result.

Scenarios are not slices in this project. They may be discovered across the
whole codebase, may cross several architectural areas, and need not belong to a
current development plan.

Tests are strong scenario evidence, especially when they were written as
reader-first specification tests using a TDD workflow. The viewer should keep
the distinction between:

- **specification evidence**, which directly teaches a primary behavior; and
- **coverage evidence**, which proves boundaries, permutations, defensive
  cases, regressions, or completeness around that behavior.

Tests are not the only possible evidence. Public entry points, call paths,
runtime wiring, documentation, and explicit Codex analysis may contribute when
tests are absent or incomplete. The UI should not present an inferred scenario
with the same authority as an explicitly specified and tested one.

Selecting a scenario should reveal at least:

- its behavioral statement;
- participating blocks and their roles in the behavior;
- specification and coverage evidence;
- relevant main-code locations; and
- uncertainty, conflicts, or missing proof.

## Shared relationship model

Blocks and scenarios form a many-to-many graph:

```text
Block ── participates in ──> Scenario
  ^                            │
  └──── has participant ──────┘
```

Participation should carry a role rather than being a bare link. For example,
a block may initiate, coordinate, validate, persist, adapt, or observe a
scenario. This allows either view to explain not only that a relationship
exists, but why the participant matters.

To prepare a presentation, Codex should provide:

1. a source inventory and language/build-system boundaries;
2. a tangible-entity map with typed relationships;
3. candidate scenarios and their evidence;
4. block-to-scenario participation links; and
5. diagnostics for ambiguity, missing evidence, and unsupported claims.

The output should be persisted in a deterministic, inspectable descriptor so a
Codex session can author it, the viewer can validate it, and the human can
challenge or refine it. The descriptor expresses Codex's chosen presentation;
the project does not independently scan the directory to discover its content.

## Initial interaction contract

- Open a project directory and load a descriptor authored by Codex.
- Switch between Blocks and Scenarios without losing the selected subject.
- Navigate from a block to its scenarios and back to the same block context.
- Navigate from a scenario to each participant and back to the same scenario.
- Reveal precise main-code and test-code locations in the editor.
- Show whether each claim is explicit, derived, or inferred, with its evidence.
- Allow Codex to refresh analysis without silently discarding human decisions.

## Design principles

- **Directory-first:** analysis begins with the supplied project directory.
- **Behavior and structure are peers:** neither view is subordinate to the
  other.
- **Evidence before confidence:** every important claim should be traceable.
- **Concrete before exhaustive:** prioritize understandable runtime
  participants over a complete symbol dump.
- **Stable identity:** blocks and scenarios need stable IDs so links and human
  review state survive regeneration.
- **C++ first, language-neutral model:** the first presentation contract serves
  C++ code, while its concepts leave room for other languages in the future.
- **Human-correctable analysis:** Codex-generated structure is a proposal the
  developer can inspect and correct. Corrections live in a separate tracked
  overlay so regenerated analysis remains reproducible.

## Initial product decisions

- Build this as a separate project rather than extending
  `slice-code-viewer-v1`; reuse ideas deliberately rather than inheriting its
  slice-centered model.
- Present C++ first and leave explicit extension points for other languages.
- Treat functions as blocks, but collapse them or present them within a
  relevant entity by default. Do not promote scripts, processes, or modules to
  blocks.
- Store human corrections in a separate tracked overlay rather than modifying
  generated analysis.

- Codex alone inspects the codebase and authors the presentation descriptor.
  The viewer does not contain a parser/indexer that independently discovers
  blocks, scenarios, or relationships.

## Project workflow

This project uses dNotes continuously. See [`AGENTS.md`](AGENTS.md) for the
project-local instruction and notes location.

## Current prototype

Slice 1 implements a standalone, Codex-authored C++ presentation descriptor
and an HTML renderer with linked Blocks and Scenarios views. Functions appear
collapsed within their owning entity, and following a scenario participant
opens that group when needed.

Use Node 24 to build and test:

```bash
npm install
npm test
```

Start the persistent server:

```bash
node dist/bridge/server.js
```

After loading the extension in code-server with `structural-demo-cpp` as the
workspace, a Codex session can replace the active presentation with:

```bash
node dist/bridge/cli.js \
  /Users/danorr01/projex/playgrounds/PGs/viewer-demo-projects/structural-demo-cpp \
  load examples/structural-demo-cpp.json
```

The same client exposes `snapshot` and `reveal <path> <line> <column>` for a
skill or future MCP adapter. `dist/cli/render.js` remains only a standalone
renderer harness for tests and visual debugging.

The renderer validates stable IDs, block/scenario references, C++ block kinds,
workspace-relative source locations, and HTML escaping before producing the
presentation. See [`docs/work-plan.md`](docs/work-plan.md) for the scenario
contract, proof, non-goals, and later slices.

