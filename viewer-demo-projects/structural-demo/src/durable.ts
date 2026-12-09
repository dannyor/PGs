import { record, type DemoRequest, type TraceLog } from "./types.js";

interface StoredRecord {
  revision: number;
  value: number;
}

export class ClassR {
  private readonly records = new Map<string, StoredRecord>();

  constructor(private readonly trace: TraceLog) {}

  async load(id: string): Promise<StoredRecord> {
    const recordValue = this.records.get(id) ?? { revision: 0, value: 0 };
    record(this.trace, "ClassR", "load", `${id}:${recordValue.revision}`);
    return Promise.resolve({ ...recordValue });
  }

  async save(id: string, next: StoredRecord): Promise<void> {
    this.records.set(id, { ...next });
    record(this.trace, "ClassR", "save", `${id}:${next.revision}`);
  }
}

export class ClassS {
  private readonly entries: string[] = [];

  constructor(private readonly trace: TraceLog) {}

  async append(id: string, revision: number, value: number): Promise<void> {
    this.entries.push(`${id}:${revision}:${value}`);
    record(this.trace, "ClassS", "append", String(this.entries.length));
  }
}

export class ClassT {
  private delivered = 0;

  constructor(private readonly trace: TraceLog) {}

  async notify(account: string, revision: number): Promise<void> {
    this.delivered += 1;
    record(this.trace, "ClassT", "notify", `${account}:${revision}:${this.delivered}`);
  }
}

export class ClassQ {
  constructor(
    private readonly repository: ClassR,
    private readonly journal: ClassS,
    private readonly notifications: ClassT,
    private readonly trace: TraceLog
  ) {}

  async execute(request: DemoRequest): Promise<{ value: number; revision: number }> {
    record(this.trace, "ClassQ", "execute", request.id);
    const current = await this.repository.load(request.id);
    const next = {
      revision: current.revision + 1,
      value: current.value + request.amount + request.tags.length
    };
    await Promise.all([
      this.repository.save(request.id, next),
      this.journal.append(request.id, next.revision, next.value),
      this.notifications.notify(request.account, next.revision)
    ]);
    record(this.trace, "ClassQ", "commit", `${next.revision}:${next.value}`);
    return next;
  }
}
