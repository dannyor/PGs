import { record, type DemoRequest, type TraceLog } from "./types.js";

export class ClassF {
  constructor(private readonly trace: TraceLog) {}

  evaluate(request: DemoRequest): { accepted: boolean; adjusted: number } {
    const taggedAdjustment = request.tags.includes("priority") ? 5 : 0;
    const adjusted = Math.max(0, Math.round(request.amount * 1.1) + taggedAdjustment);
    const accepted = adjusted <= 100;
    record(this.trace, "ClassF", "evaluate", `${adjusted}:${accepted}`);
    return { accepted, adjusted };
  }
}

export class ClassG {
  private readonly totals = new Map<string, number>();

  constructor(private readonly trace: TraceLog) {}

  apply(account: string, delta: number): number {
    const next = (this.totals.get(account) ?? 0) + delta;
    this.totals.set(account, next);
    record(this.trace, "ClassG", "apply", `${account}:${next}`);
    return next;
  }

  read(account: string): number {
    return this.totals.get(account) ?? 0;
  }
}

export class ClassE {
  constructor(
    private readonly rules: ClassF,
    private readonly state: ClassG,
    private readonly trace: TraceLog
  ) {}

  execute(request: DemoRequest): { accepted: boolean; value: number } {
    record(this.trace, "ClassE", "execute", request.id);
    const decision = this.rules.evaluate(request);
    if (!decision.accepted) return { accepted: false, value: this.state.read(request.account) };
    return { accepted: true, value: this.state.apply(request.account, decision.adjusted) };
  }
}
