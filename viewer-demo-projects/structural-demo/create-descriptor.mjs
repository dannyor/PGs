import { access, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export async function createStructuralDescriptor(workspaceId) {
const candidates = [
  { probe: "src", root: "." },
  { probe: "structural-demo/src", root: "structural-demo" },
  { probe: "viewer-demo-projects/structural-demo/src", root: "viewer-demo-projects/structural-demo" },
  { probe: "examples/structural-demo/src", root: "examples/structural-demo" },
  { probe: "slice-code-viewer-v1/examples/structural-demo/src", root: "slice-code-viewer-v1/examples/structural-demo" }
];
let root;
for (const candidate of candidates) {
  try {
    await access(join(workspaceId, candidate.probe));
    root = candidate.root;
    break;
  } catch {
    // Try the next supported workspace layout.
  }
}
if (root === undefined) throw new Error("structural demo is not inside the supplied workspace");

const location = (path, line) => ({ path: `${root}/${path}`, line, column: 1 });
const method = (owner, name, intent, complexity, path, line) => ({
  id: `${owner}.${name}`,
  name,
  intent,
  complexity,
  location: location(path, line)
});
const entity = (id, role, parentId, path, line, methods) => ({
  id,
  name: id,
  role,
  ...(parentId ? { parentId } : {}),
  location: location(path, line),
  methods
});

const entities = [
  entity("ClassA", "Main component", undefined, "src/core.ts", 66, [method("ClassA", "run", "Own the end-to-end request lifecycle and completion boundary.", "complex", "src/core.ts", 74)]),
  entity("ClassB", "Input gateway", "ClassA", "src/core.ts", 7, [method("ClassB", "accept", "Reject empty input and normalize the external request boundary.", "simple", "src/core.ts", 10)]),
  entity("ClassC", "Request parser", "ClassA", "src/core.ts", 18, [method("ClassC", "parse", "Convert serialized input into a validated domain request.", "moderate", "src/core.ts", 21)]),
  entity("ClassD", "Scenario router", "ClassA", "src/core.ts", 32, [method("ClassD", "route", "Dispatch the request to the selected complexity path and normalize its result.", "complex", "src/core.ts", 41)]),
  entity("ClassE", "Simple coordinator", "ClassD", "src/simple.ts", 32, [method("ClassE", "execute", "Coordinate a rule decision and one local state mutation.", "moderate", "src/simple.ts", 39)]),
  entity("ClassF", "Rule engine", "ClassE", "src/simple.ts", 3, [method("ClassF", "evaluate", "Compute an adjusted value and acceptance decision from request content.", "moderate", "src/simple.ts", 6)]),
  entity("ClassG", "State mutator", "ClassE", "src/simple.ts", 15, [
    method("ClassG", "apply", "Persist a local account total and return the new state.", "moderate", "src/simple.ts", 20),
    method("ClassG", "read", "Read current local state without mutation.", "simple", "src/simple.ts", 27)
  ]),
  entity("ClassH", "Nested coordinator", "ClassD", "src/nested.ts", 51, [method("ClassH", "execute", "Advance authorization, enrichment, calculation, and audit as one nested flow.", "complex", "src/nested.ts", 60)]),
  entity("ClassI", "Authorization service", "ClassH", "src/nested.ts", 3, [method("ClassI", "authorize", "Decide whether an account and amount may enter the nested flow.", "simple", "src/nested.ts", 6)]),
  entity("ClassJ", "Enrichment service", "ClassH", "src/nested.ts", 13, [method("ClassJ", "enrich", "Normalize, deduplicate, and order request tags.", "moderate", "src/nested.ts", 16)]),
  entity("ClassK", "Pricing service", "ClassH", "src/nested.ts", 23, [method("ClassK", "calculate", "Apply multiple tag-dependent price transformations and bounds.", "complex", "src/nested.ts", 26)]),
  entity("ClassL", "Audit service", "ClassH", "src/nested.ts", 39, [method("ClassL", "recordAudit", "Append an audit entry and expose its revision.", "moderate", "src/nested.ts", 44)]),
  entity("ClassM", "Parallel coordinator", "ClassD", "src/parallel.ts", 36, [method("ClassM", "execute", "Fan out three independent operations and merge their values.", "complex", "src/parallel.ts", 44)]),
  entity("ClassN", "Primary reader", "ClassM", "src/parallel.ts", 3, [method("ClassN", "readPrimary", "Read and derive the primary asynchronous value.", "simple", "src/parallel.ts", 6)]),
  entity("ClassO", "Secondary reader", "ClassM", "src/parallel.ts", 13, [method("ClassO", "readSecondary", "Read a secondary value derived from request metadata.", "moderate", "src/parallel.ts", 16)]),
  entity("ClassP", "Compute worker", "ClassM", "src/parallel.ts", 23, [method("ClassP", "compute", "Perform stateful numeric work in an independent branch.", "moderate", "src/parallel.ts", 28)]),
  entity("ClassQ", "Durable coordinator", "ClassD", "src/durable.ts", 47, [method("ClassQ", "execute", "Load durable state, calculate the next revision, and commit three side effects in parallel.", "complex", "src/durable.ts", 55)]),
  entity("ClassR", "Repository", "ClassQ", "src/durable.ts", 8, [
    method("ClassR", "load", "Load a durable record or create its empty state.", "moderate", "src/durable.ts", 13),
    method("ClassR", "save", "Persist the next record revision.", "moderate", "src/durable.ts", 19)
  ]),
  entity("ClassS", "Journal", "ClassQ", "src/durable.ts", 25, [method("ClassS", "append", "Append an immutable journal representation of the committed state.", "moderate", "src/durable.ts", 30)]),
  entity("ClassT", "Notification gateway", "ClassQ", "src/durable.ts", 36, [method("ClassT", "notify", "Deliver an asynchronous completion notification and track deliveries.", "moderate", "src/durable.ts", 41)])
];

const call = (id, from, to, methodId, label, children) => ({ type: "call", id, from, to, methodId, label, ...(children ? { children } : {}) });
const state = (id, owner, label) => ({ type: "state", id, owner, label });
const io = (id, owner, label) => ({ type: "io", id, owner, label });
const parallel = (id, label, branches) => ({ type: "parallel", id, label, branches });

const sharedPrefix = (prefix) => [
  call(`${prefix}-accept`, "ClassA", "ClassB", "ClassB.accept", "accept serialized input"),
  call(`${prefix}-parse`, "ClassA", "ClassC", "ClassC.parse", "parse domain request")
];

const scenarios = [
  {
    id: "Scenario1",
    title: "Simple pipeline",
    behavior: "Validate and parse one request, evaluate a rule, and mutate local account state.",
    complexity: "simple",
    sequence: [...sharedPrefix("s1"), call("s1-route", "ClassA", "ClassD", "ClassD.route", "route simple scenario", [
      call("s1-execute", "ClassD", "ClassE", "ClassE.execute", "run simple coordinator", [
        call("s1-rule", "ClassE", "ClassF", "ClassF.evaluate", "evaluate acceptance rule"),
        call("s1-state-call", "ClassE", "ClassG", "ClassG.apply", "apply account delta", [
          state("s1-state", "ClassG", "account total changes")
        ])
      ])
    ])]
  },
  {
    id: "Scenario2",
    title: "Nested business flow",
    behavior: "Authorize, enrich, calculate a derived value, and append an audit revision through nested services.",
    complexity: "nested",
    sequence: [...sharedPrefix("s2"), call("s2-route", "ClassA", "ClassD", "ClassD.route", "route nested scenario", [
      call("s2-execute", "ClassD", "ClassH", "ClassH.execute", "run nested coordinator", [
        call("s2-authorize", "ClassH", "ClassI", "ClassI.authorize", "authorize account"),
        call("s2-enrich", "ClassH", "ClassJ", "ClassJ.enrich", "normalize request tags", [
          call("s2-price", "ClassH", "ClassK", "ClassK.calculate", "apply tag-dependent pricing"),
          call("s2-audit", "ClassH", "ClassL", "ClassL.recordAudit", "append audit revision", [
            state("s2-audit-state", "ClassL", "audit list grows")
          ])
        ])
      ])
    ])]
  },
  {
    id: "Scenario3",
    title: "Parallel aggregation",
    behavior: "Run two reads and one stateful computation concurrently, then merge the three results.",
    complexity: "parallel",
    sequence: [...sharedPrefix("s3"), call("s3-route", "ClassA", "ClassD", "ClassD.route", "route parallel scenario", [
      call("s3-execute", "ClassD", "ClassM", "ClassM.execute", "run parallel coordinator", [
        parallel("s3-fanout", "three concurrent branches", [
          { label: "primary", steps: [call("s3-primary", "ClassM", "ClassN", "ClassN.readPrimary", "read primary value")] },
          { label: "secondary", steps: [call("s3-secondary", "ClassM", "ClassO", "ClassO.readSecondary", "read secondary value")] },
          { label: "compute", steps: [call("s3-compute", "ClassM", "ClassP", "ClassP.compute", "compute stateful score", [state("s3-worker-state", "ClassP", "run counter increments")])] }
        ]),
        state("s3-merge", "ClassM", "branch values merge")
      ])
    ])]
  },
  {
    id: "Scenario4",
    title: "Durable completion",
    behavior: "Load existing state, calculate the next revision, then save, journal, and notify concurrently.",
    complexity: "durable",
    sequence: [...sharedPrefix("s4"), call("s4-route", "ClassA", "ClassD", "ClassD.route", "route durable scenario", [
      call("s4-execute", "ClassD", "ClassQ", "ClassQ.execute", "run durable coordinator", [
        call("s4-load", "ClassQ", "ClassR", "ClassR.load", "load existing record", [io("s4-load-io", "ClassR", "repository read")]),
        state("s4-next", "ClassQ", "next revision calculated"),
        parallel("s4-commit", "commit side effects concurrently", [
          { label: "save", steps: [call("s4-save", "ClassQ", "ClassR", "ClassR.save", "persist next revision", [io("s4-save-io", "ClassR", "repository write")])] },
          { label: "journal", steps: [call("s4-journal", "ClassQ", "ClassS", "ClassS.append", "append journal entry", [io("s4-journal-io", "ClassS", "journal append")])] },
          { label: "notify", steps: [call("s4-notify", "ClassQ", "ClassT", "ClassT.notify", "deliver completion notice", [io("s4-notify-io", "ClassT", "notification delivery")])] }
        ])
      ])
    ])]
  }
];

const scenarioClasses = {
  Scenario1: ["ClassA", "ClassB", "ClassC", "ClassD", "ClassE", "ClassF", "ClassG"],
  Scenario2: ["ClassA", "ClassB", "ClassC", "ClassD", "ClassH", "ClassI", "ClassJ", "ClassK", "ClassL"],
  Scenario3: ["ClassA", "ClassB", "ClassC", "ClassD", "ClassM", "ClassN", "ClassO", "ClassP"],
  Scenario4: ["ClassA", "ClassB", "ClassC", "ClassD", "ClassQ", "ClassR", "ClassS", "ClassT"]
};
const testLines = { Scenario1: 14, Scenario2: 29, Scenario3: 39, Scenario4: 53 };
const items = [
  ...scenarios.map((scenario) => ({
    id: `test-${scenario.id}`,
    title: `${scenario.id} specification`,
    kind: "specification",
    codeRole: "test",
    intent: `Prove the ${scenario.title.toLowerCase()} behavior and its observable result.`,
    scenarioIds: [scenario.id],
    location: location("test/structural.spec.test.ts", testLines[scenario.id])
  })),
  ...entities.map((entry) => ({
    id: `main-${entry.id}`,
    title: `${entry.name} ${entry.role}`,
    kind: entry.id === "ClassA" || entry.id === "ClassD" ? "boundary" : "implementation",
    codeRole: "main",
    intent: entry.methods[0].intent,
    scenarioIds: Object.entries(scenarioClasses).filter(([, classes]) => classes.includes(entry.id)).map(([scenarioId]) => scenarioId),
    location: entry.location
  }))
];

const descriptor = {
  schemaVersion: 1,
  id: "structural-outline-demo",
  title: "Structural outline demo",
  promise: "Make a twenty-class system understandable through hierarchy, method detail, and scenario sequences of increasing complexity.",
  workspaceId,
  scenarios,
  items,
  entities
};

return descriptor;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , workspaceId, outputPath] = process.argv;
  if (!workspaceId || !outputPath) throw new Error("usage: node create-descriptor.mjs <workspace-id> <output-path>");
  await writeFile(outputPath, `${JSON.stringify(await createStructuralDescriptor(workspaceId), null, 2)}\n`);
}
