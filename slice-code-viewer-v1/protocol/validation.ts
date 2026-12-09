import { posix } from "node:path";

import {
  type ReviewDescriptor,
  type ReviewItem,
  type SequenceStep,
  type StructureEntity,
  schemaVersion
} from "./types.js";

export class DescriptorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DescriptorValidationError";
  }
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new DescriptorValidationError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new DescriptorValidationError(`${key} must be a non-empty string`);
  }
  return value;
}

function validateLocation(value: unknown, itemId: string): ReviewItem["location"] {
  const location = requireRecord(value, `location for ${itemId}`);
  const path = requireString(location, "path");
  if (posix.isAbsolute(path) || path.split("/").includes("..")) {
    throw new DescriptorValidationError(`item ${itemId} path must stay within the workspace`);
  }
  const line = location.line;
  const column = location.column;
  if (!Number.isInteger(line) || (line as number) < 1 || !Number.isInteger(column) || (column as number) < 1) {
    throw new DescriptorValidationError(`item ${itemId} location must use positive one-based coordinates`);
  }
  return { path, line: line as number, column: column as number };
}

function parseSequenceSteps(
  value: unknown,
  scenarioId: string,
  entityIds: Set<string>,
  methodIds: Set<string>,
  stepIds: Set<string>
): SequenceStep[] {
  if (!Array.isArray(value)) throw new DescriptorValidationError(`scenario ${scenarioId} sequence must be an array`);
  return value.map((rawStep, index): SequenceStep => {
    const step = requireRecord(rawStep, `sequence step ${index + 1} in ${scenarioId}`);
    const id = requireString(step, "id");
    if (stepIds.has(id)) throw new DescriptorValidationError(`duplicate sequence step id ${id}`);
    stepIds.add(id);
    const type = requireString(step, "type");
    const label = requireString(step, "label");
    if (type === "call") {
      const from = requireString(step, "from");
      const to = requireString(step, "to");
      const methodId = requireString(step, "methodId");
      if (!entityIds.has(from) || !entityIds.has(to)) throw new DescriptorValidationError(`call ${id} references an unknown entity`);
      if (!methodIds.has(methodId)) throw new DescriptorValidationError(`call ${id} references unknown method ${methodId}`);
      const children = step.children === undefined
        ? undefined
        : parseSequenceSteps(step.children, scenarioId, entityIds, methodIds, stepIds);
      return { type, id, from, to, methodId, label, ...(children === undefined ? {} : { children }) };
    }
    if (type === "parallel") {
      if (!Array.isArray(step.branches) || step.branches.length < 2) {
        throw new DescriptorValidationError(`parallel step ${id} requires at least two branches`);
      }
      const branches = step.branches.map((rawBranch, branchIndex) => {
        const branch = requireRecord(rawBranch, `parallel branch ${branchIndex + 1} in ${id}`);
        return {
          label: requireString(branch, "label"),
          steps: parseSequenceSteps(branch.steps, scenarioId, entityIds, methodIds, stepIds)
        };
      });
      return { type, id, label, branches };
    }
    if (type === "state" || type === "io") {
      const owner = requireString(step, "owner");
      if (!entityIds.has(owner)) throw new DescriptorValidationError(`${type} step ${id} references unknown owner ${owner}`);
      return { type, id, owner, label };
    }
    throw new DescriptorValidationError(`sequence step ${id} has invalid type ${type}`);
  });
}

export function parseReviewDescriptor(value: unknown, expectedWorkspaceId?: string): ReviewDescriptor {
  const descriptor = requireRecord(value, "descriptor");
  if (descriptor.schemaVersion !== schemaVersion) {
    throw new DescriptorValidationError(`unsupported schema version ${String(descriptor.schemaVersion)}`);
  }

  const id = requireString(descriptor, "id");
  const title = requireString(descriptor, "title");
  const promise = requireString(descriptor, "promise");
  const workspaceId = requireString(descriptor, "workspaceId");
  if (expectedWorkspaceId !== undefined && workspaceId !== expectedWorkspaceId) {
    throw new DescriptorValidationError("descriptor belongs to a different workspace");
  }

  if (!Array.isArray(descriptor.scenarios) || descriptor.scenarios.length === 0) {
    throw new DescriptorValidationError("scenarios must be a non-empty array");
  }
  const scenarioIds = new Set<string>();
  const scenarioRecords = descriptor.scenarios.map((value, index) => {
    const scenario = requireRecord(value, `scenario ${index + 1}`);
    const scenarioId = requireString(scenario, "id");
    if (scenarioIds.has(scenarioId)) throw new DescriptorValidationError(`duplicate scenario id ${scenarioId}`);
    scenarioIds.add(scenarioId);
    return scenario;
  });

  let entities: StructureEntity[] | undefined;
  const entityIds = new Set<string>();
  const methodIds = new Set<string>();
  if (descriptor.entities !== undefined) {
    if (!Array.isArray(descriptor.entities) || descriptor.entities.length === 0) {
      throw new DescriptorValidationError("entities must be a non-empty array when provided");
    }
    entities = descriptor.entities.map((rawEntity, index): StructureEntity => {
      const entity = requireRecord(rawEntity, `entity ${index + 1}`);
      const entityId = requireString(entity, "id");
      if (entityIds.has(entityId)) throw new DescriptorValidationError(`duplicate entity id ${entityId}`);
      entityIds.add(entityId);
      if (!Array.isArray(entity.methods) || entity.methods.length === 0) {
        throw new DescriptorValidationError(`entity ${entityId} must define methods`);
      }
      const methods = entity.methods.map((rawMethod, methodIndex) => {
        const method = requireRecord(rawMethod, `method ${methodIndex + 1} in ${entityId}`);
        const methodId = requireString(method, "id");
        if (methodIds.has(methodId)) throw new DescriptorValidationError(`duplicate method id ${methodId}`);
        methodIds.add(methodId);
        const complexity = requireString(method, "complexity");
        if (complexity !== "simple" && complexity !== "moderate" && complexity !== "complex") {
          throw new DescriptorValidationError(`method ${methodId} has invalid complexity`);
        }
        return {
          id: methodId,
          name: requireString(method, "name"),
          intent: requireString(method, "intent"),
          complexity: complexity as "simple" | "moderate" | "complex",
          location: validateLocation(method.location, methodId)
        };
      });
      return {
        id: entityId,
        name: requireString(entity, "name"),
        role: requireString(entity, "role"),
        ...(entity.parentId === undefined ? {} : { parentId: String(entity.parentId) }),
        location: validateLocation(entity.location, entityId),
        methods
      };
    });
    for (const entity of entities) {
      if (entity.parentId !== undefined && !entityIds.has(entity.parentId)) {
        throw new DescriptorValidationError(`entity ${entity.id} references unknown parent ${entity.parentId}`);
      }
    }
  }

  const validScenarioComplexities = new Set(["simple", "nested", "parallel", "durable"]);
  const scenarios = scenarioRecords.map((scenario) => {
    const scenarioId = requireString(scenario, "id");
    const complexity = scenario.complexity;
    if (complexity !== undefined && (typeof complexity !== "string" || !validScenarioComplexities.has(complexity))) {
      throw new DescriptorValidationError(`scenario ${scenarioId} has invalid complexity`);
    }
    if (scenario.sequence !== undefined && entities === undefined) {
      throw new DescriptorValidationError(`scenario ${scenarioId} sequence requires entities`);
    }
    const sequence = scenario.sequence === undefined
      ? undefined
      : parseSequenceSteps(scenario.sequence, scenarioId, entityIds, methodIds, new Set<string>());
    return {
      id: scenarioId,
      title: requireString(scenario, "title"),
      behavior: requireString(scenario, "behavior"),
      ...(complexity === undefined ? {} : { complexity: complexity as "simple" | "nested" | "parallel" | "durable" }),
      ...(sequence === undefined ? {} : { sequence })
    };
  });

  if (!Array.isArray(descriptor.items) || descriptor.items.length === 0) {
    throw new DescriptorValidationError("items must be a non-empty array");
  }
  const itemIds = new Set<string>();
  const validKinds = new Set(["specification", "implementation", "boundary", "context"]);
  const validCodeRoles = new Set(["main", "test"]);
  const items = descriptor.items.map((value, index): ReviewItem => {
    const item = requireRecord(value, `item ${index + 1}`);
    const itemId = requireString(item, "id");
    if (itemIds.has(itemId)) throw new DescriptorValidationError(`duplicate item id ${itemId}`);
    itemIds.add(itemId);
    if (typeof item.kind !== "string" || !validKinds.has(item.kind)) {
      throw new DescriptorValidationError(`item ${itemId} has an invalid kind`);
    }
    if (typeof item.codeRole !== "string" || !validCodeRoles.has(item.codeRole)) {
      throw new DescriptorValidationError(`item ${itemId} has an invalid code role`);
    }
    if (!Array.isArray(item.scenarioIds) || item.scenarioIds.length === 0) {
      throw new DescriptorValidationError(`item ${itemId} must reference a scenario`);
    }
    const referencedScenarios = item.scenarioIds.map(String);
    const missing = referencedScenarios.find((scenarioId) => !scenarioIds.has(scenarioId));
    if (missing !== undefined) throw new DescriptorValidationError(`item ${itemId} references unknown scenario ${missing}`);
    return {
      id: itemId,
      title: requireString(item, "title"),
      kind: item.kind as ReviewItem["kind"],
      codeRole: item.codeRole as ReviewItem["codeRole"],
      intent: requireString(item, "intent"),
      scenarioIds: referencedScenarios,
      location: validateLocation(item.location, itemId)
    };
  });

  for (const scenario of scenarios) {
    const scenarioItems = items.filter((item) => item.scenarioIds.includes(scenario.id));
    if (!scenarioItems.some((item) => item.codeRole === "test")) {
      throw new DescriptorValidationError(`scenario ${scenario.id} must reference test code`);
    }
    if (!scenarioItems.some((item) => item.codeRole === "main")) {
      throw new DescriptorValidationError(`scenario ${scenario.id} must reference main code`);
    }
  }

  return { schemaVersion, id, title, promise, workspaceId, scenarios, items, ...(entities === undefined ? {} : { entities }) };
}
