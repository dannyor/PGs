# Codebase Viewer Work Plan

## Slice 1 — Browse one Codex-curated C++ presentation

**Status:** under review

**Central promise:** A developer receiving a valid Codex-authored presentation
can browse the codebase by block or by scenario and move between the two views
without losing the selected subject.

### Scenarios

#### 1.1 Follow a block into its behavior

Given a presentation containing a C++ block that participates in scenarios,
when the developer views that block and follows one of its scenario links,
then the Scenarios view opens at the selected behavior and shows the block's
participation role.

#### 1.2 Follow a scenario into its participants

Given a presentation containing a behavioral scenario with participating C++
blocks, when the developer follows a participant link, then the Blocks view
opens at the selected block and retains links to its involved scenarios.

### Boundary and state

Codex owns the descriptor and supplies it as JSON. The viewer validates and
renders that declared presentation; it does not discover repository content.
The standalone HTML owns only transient UI state: active view and target.

### Coverage cases

- **1.1-a:** reject a scenario participant that references an unknown block.
- **1.2-a:** reject duplicate stable IDs that would make navigation ambiguous.
- **1.2-b:** escape Codex-authored text before inserting it into HTML.

### Non-goals

- Repository parsing, indexing, or automatic discovery.
- Applying the tracked human-correction overlay.
- Editor integration, source-file opening, or persisted review progress.
- Languages other than C++.

### Proof

- `test/presentation.spec.test.ts` is the reader-first executable
  specification for scenarios 1.1 and 1.2.
- `test/presentation.coverage.test.ts` contains the linked validation and
  escaping coverage cases.
- `npm test` passes all five tests and builds the TypeScript project.
- Rendering `examples/reservation.json` through `dist/cli/render.js` produces
  non-empty HTML containing both panels and all bidirectional targets.
- The primary `examples/structural-demo-cpp.json` presentation validates and
  renders 20 classes, 22 functions, and 4 specification-backed scenarios from
  the sibling C++ demo. Functions remain grouped beneath their owning class in
  both views.

### Product-boundary correction

This slice proved the descriptor and navigation model, but its standalone HTML
delivery did not satisfy the product boundary. The viewer must be a live
code-server/VS Code extension reached through a persistent local server, and
source selections must show real code in the editor. Slice 2 establishes that
missing boundary; standalone HTML is retained only as a renderer harness.

## Slice 2 — Load a live code presentation

**Status:** current

**Central promise:** A Codex session can send a curated presentation to the
active workspace and the developer can open its declared source evidence as
real code in the editor.

### Scenarios

#### 2.1 Codex replaces the active presentation

Given the local server and workspace extension are connected, when a Codex
client sends a valid descriptor for that workspace, then the extension adopts
it and refreshes the Blocks and Scenarios view.

#### 2.2 A presentation location opens as code

Given a loaded presentation points at a workspace-relative C++ location, when
the developer selects that source location, then the extension opens the file
at the declared line and column in the editor.

### Boundary and state

The local Unix-socket server routes request/response messages between Codex
clients and the extension registered for an absolute workspace ID. The
extension owns the active descriptor and editor interaction. The server owns
only connections and in-flight request correlation.

### Non-goals

- Automatic repository discovery or descriptor authoring.
- MCP packaging; the command-line client is the first skill-facing adapter.
- Human correction overlays and persisted review state.

### Proof

- `test/live-presentation.spec.test.ts` proves descriptor routing and the
  presentation boundary.
- Existing descriptor, renderer, and structural-demo tests remain green.

## Later slices

3. Apply a tracked human-correction overlay without mutating Codex output.
4. Preserve presentation and navigation state across refreshes.
