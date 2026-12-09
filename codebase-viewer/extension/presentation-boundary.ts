import { parseDescriptor } from "../protocol/validation.js";
import type { PresentationDescriptor, RpcRequest, RpcResponse } from "../protocol/types.js";

export interface PresentationLoader {
  workspaceId: string;
  load(descriptor: PresentationDescriptor): Promise<void>;
}

export async function handlePresentationRequest(
  request: RpcRequest,
  loader: PresentationLoader
): Promise<RpcResponse | undefined> {
  if (request.method !== "presentation.load") return undefined;
  try {
    const descriptor = parseDescriptor(request.params);
    if (request.workspaceId !== loader.workspaceId || descriptor.workspaceRoot !== loader.workspaceId) {
      return {
        kind: "response",
        id: request.id,
        error: { code: "invalid-descriptor", message: "presentation belongs to a different workspace" }
      };
    }
    await loader.load(descriptor);
    return { kind: "response", id: request.id, result: { loaded: true, presentationId: descriptor.id } };
  } catch (error) {
    return {
      kind: "response",
      id: request.id,
      error: { code: "invalid-descriptor", message: error instanceof Error ? error.message : String(error) }
    };
  }
}
