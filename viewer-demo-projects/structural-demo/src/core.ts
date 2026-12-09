import { ClassQ } from "./durable.js";
import { ClassH } from "./nested.js";
import { ClassM } from "./parallel.js";
import { ClassE } from "./simple.js";
import { record, type DemoRequest, type DemoResult, type ScenarioName, type TraceLog } from "./types.js";

export class ClassB {
  constructor(private readonly trace: TraceLog) {}

  accept(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.length === 0) throw new Error("request must not be empty");
    record(this.trace, "ClassB", "accept", String(trimmed.length));
    return trimmed;
  }
}

export class ClassC {
  constructor(private readonly trace: TraceLog) {}

  parse(raw: string): DemoRequest {
    const value = JSON.parse(raw) as Partial<DemoRequest>;
    if (typeof value.id !== "string" || typeof value.account !== "string" || typeof value.amount !== "number") {
      throw new Error("request shape is invalid");
    }
    const request = { id: value.id, account: value.account, amount: value.amount, tags: value.tags ?? [] };
    record(this.trace, "ClassC", "parse", request.id);
    return request;
  }
}

export class ClassD {
  constructor(
    private readonly simple: ClassE,
    private readonly nested: ClassH,
    private readonly parallel: ClassM,
    private readonly durable: ClassQ,
    private readonly trace: TraceLog
  ) {}

  async route(scenario: ScenarioName, request: DemoRequest): Promise<DemoResult> {
    record(this.trace, "ClassD", "route", scenario);
    if (scenario === "Scenario1") {
      const result = this.simple.execute(request);
      return { scenario, status: result.accepted ? "accepted" : "rejected", value: result.value, revision: 0, details: [] };
    }
    if (scenario === "Scenario2") {
      const result = this.nested.execute(request);
      return {
        scenario,
        status: result.accepted ? "accepted" : "rejected",
        value: result.value,
        revision: result.auditRevision,
        details: ["nested"]
      };
    }
    if (scenario === "Scenario3") {
      const result = await this.parallel.execute(request);
      return { scenario, status: "accepted", value: result.value, revision: 0, details: result.parts.map(String) };
    }
    const result = await this.durable.execute(request);
    return { scenario, status: "accepted", value: result.value, revision: result.revision, details: ["persisted"] };
  }
}

export class ClassA {
  constructor(
    private readonly gateway: ClassB,
    private readonly parser: ClassC,
    private readonly router: ClassD,
    private readonly trace: TraceLog
  ) {}

  async run(scenario: ScenarioName, input: DemoRequest): Promise<DemoResult> {
    record(this.trace, "ClassA", "run", `${scenario}:${input.id}`);
    const raw = this.gateway.accept(JSON.stringify(input));
    const request = this.parser.parse(raw);
    const result = await this.router.route(scenario, request);
    record(this.trace, "ClassA", "complete", `${result.status}:${result.value}`);
    return result;
  }
}
