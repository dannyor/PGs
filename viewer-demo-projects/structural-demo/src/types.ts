export type ScenarioName = "Scenario1" | "Scenario2" | "Scenario3" | "Scenario4";

export interface DemoRequest {
  id: string;
  account: string;
  amount: number;
  tags: string[];
}

export interface DemoResult {
  scenario: ScenarioName;
  status: "accepted" | "rejected";
  value: number;
  revision: number;
  details: string[];
}

export interface TraceEvent {
  owner: string;
  operation: string;
  detail: string;
}

export type TraceLog = TraceEvent[];

export function record(trace: TraceLog, owner: string, operation: string, detail: string): void {
  trace.push({ owner, operation, detail });
}
