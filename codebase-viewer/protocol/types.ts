export const schemaVersion = 1 as const;

export interface SourceLocation {
  path: string;
  line: number;
  column: number;
}

export type BlockKind = "class" | "struct" | "function";

export interface CodeBlock {
  id: string;
  kind: BlockKind;
  name: string;
  role: string;
  location: SourceLocation;
  parentId?: string;
}

export type EvidenceKind = "specification" | "coverage" | "main" | "documentation";

export interface ScenarioEvidence {
  kind: EvidenceKind;
  label: string;
  location: SourceLocation;
}

export interface ScenarioParticipant {
  blockId: string;
  role: string;
}

export interface CodeScenario {
  id: string;
  title: string;
  actor: string;
  startingState: string;
  action: string;
  result: string;
  participants: ScenarioParticipant[];
  evidence: ScenarioEvidence[];
}

export interface PresentationDescriptor {
  schemaVersion: typeof schemaVersion;
  id: string;
  title: string;
  workspaceRoot: string;
  blocks: CodeBlock[];
  scenarios: CodeScenario[];
}

export type RpcErrorCode =
  | "extension-unavailable"
  | "stale-connection"
  | "invalid-request"
  | "invalid-descriptor"
  | "outside-workspace"
  | "missing-file"
  | "invalid-location"
  | "incompatible-schema"
  | "internal-error";

export interface RpcRequest {
  kind: "request";
  id: string;
  workspaceId: string;
  method: string;
  params?: unknown;
}

export type RpcResponse =
  | { kind: "response"; id: string; result: unknown }
  | { kind: "response"; id: string; error: { code: RpcErrorCode; message: string } };

export interface ExtensionRegistration {
  kind: "register";
  role: "extension";
  workspaceId: string;
  connectionId: string;
  schemaVersion: typeof schemaVersion;
}

export interface ClientRegistration {
  kind: "register";
  role: "client";
}

export type WireMessage = ExtensionRegistration | ClientRegistration | RpcRequest | RpcResponse;

export interface WorkspaceSnapshot {
  workspaceId: string;
  connectionId: string;
  schemaVersion: typeof schemaVersion;
  activeFile?: string;
  selection?: { startLine: number; startColumn: number; endLine: number; endColumn: number };
  visibleEditors: string[];
}
