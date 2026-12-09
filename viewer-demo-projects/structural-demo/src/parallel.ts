import { record, type DemoRequest, type TraceLog } from "./types.js";

export class ClassN {
  constructor(private readonly trace: TraceLog) {}

  async readPrimary(request: DemoRequest): Promise<number> {
    const value = request.amount + request.id.length;
    record(this.trace, "ClassN", "readPrimary", String(value));
    return Promise.resolve(value);
  }
}

export class ClassO {
  constructor(private readonly trace: TraceLog) {}

  async readSecondary(request: DemoRequest): Promise<number> {
    const value = request.tags.reduce((total, tag) => total + tag.length, 0);
    record(this.trace, "ClassO", "readSecondary", String(value));
    return Promise.resolve(value);
  }
}

export class ClassP {
  private runs = 0;

  constructor(private readonly trace: TraceLog) {}

  async compute(request: DemoRequest): Promise<number> {
    this.runs += 1;
    const value = Math.round(Math.sqrt(request.amount * request.amount + this.runs));
    record(this.trace, "ClassP", "compute", `${value}:${this.runs}`);
    return Promise.resolve(value);
  }
}

export class ClassM {
  constructor(
    private readonly primary: ClassN,
    private readonly secondary: ClassO,
    private readonly worker: ClassP,
    private readonly trace: TraceLog
  ) {}

  async execute(request: DemoRequest): Promise<{ value: number; parts: number[] }> {
    record(this.trace, "ClassM", "execute", request.id);
    const parts = await Promise.all([
      this.primary.readPrimary(request),
      this.secondary.readSecondary(request),
      this.worker.compute(request)
    ]);
    const value = parts.reduce((total, part) => total + part, 0);
    record(this.trace, "ClassM", "merge", String(value));
    return { value, parts };
  }
}
