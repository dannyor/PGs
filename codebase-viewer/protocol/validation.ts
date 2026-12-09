import { isAbsolute, posix } from "node:path";

import {
  schemaVersion,
  type BlockKind,
  type CodeBlock,
  type CodeScenario,
  type EvidenceKind,
  type PresentationDescriptor,
  type SourceLocation
} from "./types.js";

export class DescriptorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DescriptorValidationError";
  }
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new DescriptorValidationError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function string(recordValue: Record<string, unknown>, key: string, label = key): string {
  const value = recordValue[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new DescriptorValidationError(`${label} must be a non-empty string`);
  }
  return value;
}

function id(recordValue: Record<string, unknown>, label: string): string {
  const value = string(recordValue, "id", `${label} id`);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value)) {
    throw new DescriptorValidationError(`${label} id contains unsupported characters`);
  }
  return value;
}

function location(value: unknown, label: string): SourceLocation {
  const input = record(value, `${label} location`);
  const path = string(input, "path", `${label} path`);
  if (posix.isAbsolute(path) || path.split("/").includes("..")) {
    throw new DescriptorValidationError(`${label} path must stay within the workspace`);
  }
  const line = input.line;
  const column = input.column;
  if (!Number.isInteger(line) || (line as number) < 1 || !Number.isInteger(column) || (column as number) < 1) {
    throw new DescriptorValidationError(`${label} location must use positive one-based coordinates`);
  }
  return { path, line: line as number, column: column as number };
}

function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new DescriptorValidationError(`${label} must be a non-empty array`);
  }
  return value;
}

function uniqueId(candidate: string, seen: Set<string>, label: string): void {
  if (seen.has(candidate)) throw new DescriptorValidationError(`duplicate ${label} id ${candidate}`);
  seen.add(candidate);
}

export function parseDescriptor(value: unknown): PresentationDescriptor {
  const input = record(value, "descriptor");
  if (input.schemaVersion !== schemaVersion) {
    throw new DescriptorValidationError(`unsupported schema version ${String(input.schemaVersion)}`);
  }

  const workspaceRoot = string(input, "workspaceRoot");
  if (!isAbsolute(workspaceRoot)) throw new DescriptorValidationError("workspaceRoot must be absolute");

  const blockIds = new Set<string>();
  const blockKinds = new Set<BlockKind>(["class", "struct", "function"]);
  const blocks = array(input.blocks, "blocks").map((value, index): CodeBlock => {
    const block = record(value, `block ${index + 1}`);
    const blockId = id(block, "block");
    uniqueId(blockId, blockIds, "block");
    const kind = string(block, "kind");
    if (!blockKinds.has(kind as BlockKind)) {
      throw new DescriptorValidationError(`block ${blockId} has unsupported kind ${kind}`);
    }
    const parentId = block.parentId === undefined ? undefined : string(block, "parentId");
    return {
      id: blockId,
      kind: kind as BlockKind,
      name: string(block, "name"),
      role: string(block, "role"),
      location: location(block.location, `block ${blockId}`),
      ...(parentId === undefined ? {} : { parentId })
    };
  });

  for (const block of blocks) {
    if (block.parentId !== undefined && !blockIds.has(block.parentId)) {
      throw new DescriptorValidationError(`block ${block.id} references unknown parent ${block.parentId}`);
    }
    if (block.parentId !== undefined && block.kind !== "function") {
      throw new DescriptorValidationError(`only function blocks may be nested`);
    }
  }

  const scenarioIds = new Set<string>();
  const evidenceKinds = new Set<EvidenceKind>(["specification", "coverage", "main", "documentation"]);
  const scenarios = array(input.scenarios, "scenarios").map((value, index): CodeScenario => {
    const scenario = record(value, `scenario ${index + 1}`);
    const scenarioId = id(scenario, "scenario");
    uniqueId(scenarioId, scenarioIds, "scenario");
    const participantBlockIds = new Set<string>();
    const participants = array(scenario.participants, `scenario ${scenarioId} participants`).map((value) => {
      const participant = record(value, `participant in scenario ${scenarioId}`);
      const blockId = string(participant, "blockId");
      if (!blockIds.has(blockId)) {
        throw new DescriptorValidationError(`scenario ${scenarioId} references unknown block ${blockId}`);
      }
      if (participantBlockIds.has(blockId)) {
        throw new DescriptorValidationError(`scenario ${scenarioId} repeats block ${blockId}`);
      }
      participantBlockIds.add(blockId);
      return { blockId, role: string(participant, "role") };
    });
    const evidence = array(scenario.evidence, `scenario ${scenarioId} evidence`).map((value) => {
      const item = record(value, `evidence in scenario ${scenarioId}`);
      const kind = string(item, "kind");
      if (!evidenceKinds.has(kind as EvidenceKind)) {
        throw new DescriptorValidationError(`scenario ${scenarioId} has unsupported evidence kind ${kind}`);
      }
      return {
        kind: kind as EvidenceKind,
        label: string(item, "label"),
        location: location(item.location, `scenario ${scenarioId} evidence`)
      };
    });
    return {
      id: scenarioId,
      title: string(scenario, "title"),
      actor: string(scenario, "actor"),
      startingState: string(scenario, "startingState"),
      action: string(scenario, "action"),
      result: string(scenario, "result"),
      participants,
      evidence
    };
  });

  return {
    schemaVersion,
    id: id(input, "descriptor"),
    title: string(input, "title"),
    workspaceRoot,
    blocks,
    scenarios
  };
}
