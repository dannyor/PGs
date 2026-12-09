import { record, type DemoRequest, type TraceLog } from "./types.js";

export class ClassI {
  constructor(private readonly trace: TraceLog) {}

  authorize(request: DemoRequest): boolean {
    const authorized = request.account.length >= 3 && request.amount >= 0;
    record(this.trace, "ClassI", "authorize", `${request.account}:${authorized}`);
    return authorized;
  }
}

export class ClassJ {
  constructor(private readonly trace: TraceLog) {}

  enrich(request: DemoRequest): DemoRequest & { normalizedTags: string[] } {
    const normalizedTags = [...new Set(request.tags.map((tag) => tag.trim().toLowerCase()))].sort();
    record(this.trace, "ClassJ", "enrich", normalizedTags.join(","));
    return { ...request, normalizedTags };
  }
}

export class ClassK {
  constructor(private readonly trace: TraceLog) {}

  calculate(request: DemoRequest & { normalizedTags: string[] }): number {
    let value = request.amount;
    for (const tag of request.normalizedTags) {
      if (tag === "priority") value += 12;
      if (tag === "discount") value -= Math.min(10, Math.floor(value * 0.1));
      if (tag.startsWith("weight:")) value += Number(tag.slice(7)) || 0;
    }
    const rounded = Math.max(0, Math.round(value));
    record(this.trace, "ClassK", "calculate", String(rounded));
    return rounded;
  }
}

export class ClassL {
  private readonly entries: string[] = [];

  constructor(private readonly trace: TraceLog) {}

  recordAudit(requestId: string, value: number): number {
    this.entries.push(`${requestId}:${value}`);
    record(this.trace, "ClassL", "recordAudit", String(this.entries.length));
    return this.entries.length;
  }
}

export class ClassH {
  constructor(
    private readonly authorization: ClassI,
    private readonly enrichment: ClassJ,
    private readonly pricing: ClassK,
    private readonly audit: ClassL,
    private readonly trace: TraceLog
  ) {}

  execute(request: DemoRequest): { accepted: boolean; value: number; auditRevision: number } {
    record(this.trace, "ClassH", "execute", request.id);
    if (!this.authorization.authorize(request)) return { accepted: false, value: 0, auditRevision: 0 };
    const enriched = this.enrichment.enrich(request);
    const value = this.pricing.calculate(enriched);
    const auditRevision = this.audit.recordAudit(request.id, value);
    return { accepted: true, value, auditRevision };
  }
}
