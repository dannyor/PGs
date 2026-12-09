import { access, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createStructuralDescriptor } from "../structural-demo/create-descriptor.mjs";

const [, , workspaceId, outputPath] = process.argv;
if (!workspaceId || !outputPath) throw new Error("usage: node create-descriptor.mjs <workspace-id> <output-path>");

const candidates = [
  { probe: "include/structural_demo", root: "." },
  { probe: "structural-demo-cpp/include/structural_demo", root: "structural-demo-cpp" },
  { probe: "viewer-demo-projects/structural-demo-cpp/include/structural_demo", root: "viewer-demo-projects/structural-demo-cpp" }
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
if (root === undefined) throw new Error("C++ structural demo is not inside the supplied workspace");

const base = await createStructuralDescriptor(workspaceId);
const location = (path, line) => ({ path: `${root}/${path}`, line, column: 1 });
const entityLocations = {
  ClassA: ["include/structural_demo/core.h", 45], ClassB: ["include/structural_demo/core.h", 13],
  ClassC: ["include/structural_demo/core.h", 22], ClassD: ["include/structural_demo/core.h", 31],
  ClassE: ["include/structural_demo/simple.h", 35], ClassF: ["include/structural_demo/simple.h", 15],
  ClassG: ["include/structural_demo/simple.h", 24], ClassH: ["include/structural_demo/nested.h", 57],
  ClassI: ["include/structural_demo/nested.h", 14], ClassJ: ["include/structural_demo/nested.h", 23],
  ClassK: ["include/structural_demo/nested.h", 32], ClassL: ["include/structural_demo/nested.h", 41],
  ClassM: ["include/structural_demo/parallel.h", 42], ClassN: ["include/structural_demo/parallel.h", 9],
  ClassO: ["include/structural_demo/parallel.h", 18], ClassP: ["include/structural_demo/parallel.h", 27],
  ClassQ: ["include/structural_demo/durable.h", 47], ClassR: ["include/structural_demo/durable.h", 16],
  ClassS: ["include/structural_demo/durable.h", 27], ClassT: ["include/structural_demo/durable.h", 37]
};
const methodLocations = {
  "ClassA.run": ["run", "src/core.cpp", 66], "ClassB.accept": ["accept", "src/core.cpp", 29],
  "ClassC.parse": ["parse", "src/core.cpp", 38], "ClassD.route": ["route", "src/core.cpp", 46],
  "ClassE.execute": ["execute", "src/simple.cpp", 28], "ClassF.evaluate": ["evaluate", "src/simple.cpp", 8],
  "ClassG.apply": ["apply", "src/simple.cpp", 16], "ClassG.read": ["read", "src/simple.cpp", 23],
  "ClassH.execute": ["execute", "src/nested.cpp", 49], "ClassI.authorize": ["authorize", "src/nested.cpp", 9],
  "ClassJ.enrich": ["enrich", "src/nested.cpp", 15], "ClassK.calculate": ["calculate", "src/nested.cpp", 29],
  "ClassL.recordAudit": ["record_audit", "src/nested.cpp", 43], "ClassM.execute": ["execute", "src/parallel.cpp", 29],
  "ClassN.readPrimary": ["read_primary", "src/parallel.cpp", 9], "ClassO.readSecondary": ["read_secondary", "src/parallel.cpp", 15],
  "ClassP.compute": ["compute", "src/parallel.cpp", 22], "ClassQ.execute": ["execute", "src/durable.cpp", 29],
  "ClassR.load": ["load", "src/durable.cpp", 7], "ClassR.save": ["save", "src/durable.cpp", 14],
  "ClassS.append": ["append", "src/durable.cpp", 19], "ClassT.notify": ["notify", "src/durable.cpp", 24]
};
const testLines = { Scenario1: 23, Scenario2: 34, Scenario3: 45, Scenario4: 57 };

base.entities = base.entities.map((entity) => {
  const [entityPath, entityLine] = entityLocations[entity.id];
  return {
    ...entity,
    location: location(entityPath, entityLine),
    methods: entity.methods.map((method) => {
      const [name, methodPath, methodLine] = methodLocations[method.id];
      return { ...method, name, location: location(methodPath, methodLine) };
    })
  };
});
base.items = base.items.map((item) => item.codeRole === "test"
  ? { ...item, location: location("test/structural_spec.cpp", testLines[item.scenarioIds[0]]) }
  : { ...item, title: `${item.title} (C++)`, location: base.entities.find((entity) => `main-${entity.id}` === item.id).location });
base.id = "structural-outline-demo-cpp";
base.title = "Structural outline demo — C++";
base.promise = "Make a twenty-class C++ system understandable through hierarchy, method detail, and nested/parallel scenario sequences.";
base.workspaceId = workspaceId;

await writeFile(outputPath, `${JSON.stringify(base, null, 2)}\n`);
