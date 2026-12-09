import { ClassA, ClassB, ClassC, ClassD } from "./core.js";
import { ClassQ, ClassR, ClassS, ClassT } from "./durable.js";
import { ClassH, ClassI, ClassJ, ClassK, ClassL } from "./nested.js";
import { ClassM, ClassN, ClassO, ClassP } from "./parallel.js";
import { ClassE, ClassF, ClassG } from "./simple.js";
import type { TraceLog } from "./types.js";

export function createStructuralSystem(trace: TraceLog): ClassA {
  const simple = new ClassE(new ClassF(trace), new ClassG(trace), trace);
  const nested = new ClassH(new ClassI(trace), new ClassJ(trace), new ClassK(trace), new ClassL(trace), trace);
  const parallel = new ClassM(new ClassN(trace), new ClassO(trace), new ClassP(trace), trace);
  const durable = new ClassQ(new ClassR(trace), new ClassS(trace), new ClassT(trace), trace);
  return new ClassA(new ClassB(trace), new ClassC(trace), new ClassD(simple, nested, parallel, durable, trace), trace);
}
