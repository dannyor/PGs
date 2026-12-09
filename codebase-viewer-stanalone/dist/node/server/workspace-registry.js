import { createHash } from "node:crypto";
import { mkdir, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import chokidar from "chokidar";
import { ChunkStore } from "./chunk-store.js";
export class WorkspaceSession {
    id;
    workspace;
    clients = new Set();
    descriptorPath;
    store;
    error;
    #watcher;
    constructor(id, workspace, schema) {
        this.id = id;
        this.workspace = workspace;
        this.descriptorPath = join(workspace, ".codex/code-viewer/presentation.json");
        this.store = new ChunkStore(workspace, schema);
    }
    async start() {
        await mkdir(dirname(this.descriptorPath), { recursive: true });
        await this.reloadIfPresent();
        this.#watcher = chokidar.watch(this.descriptorPath, { ignoreInitial: true });
        this.#watcher.on("add", () => void this.reload()).on("change", () => void this.reload());
    }
    async reload() {
        try {
            await this.store.load(this.descriptorPath);
            this.error = undefined;
            this.broadcast("presentation");
        }
        catch (error) {
            this.error = error instanceof Error ? error.message : String(error);
            this.broadcast("error");
            console.error(`[${this.id}] Descriptor load failed: ${this.error}`);
        }
    }
    async reloadIfPresent() {
        try {
            await stat(this.descriptorPath);
            await this.reload();
        }
        catch (error) {
            if (error.code !== "ENOENT")
                throw error;
        }
    }
    broadcast(event) {
        for (const client of this.clients)
            client.write(`event: ${event}\ndata: {}\n\n`);
    }
}
export class WorkspaceRegistry {
    schema;
    #sessions = new Map();
    #workspaceIds = new Map();
    #pending = new Map();
    constructor(schema) {
        this.schema = schema;
    }
    async register(workspacePath) {
        const workspace = resolve(workspacePath);
        const existingId = this.#workspaceIds.get(workspace);
        if (existingId)
            return this.#sessions.get(existingId);
        const pending = this.#pending.get(workspace);
        if (pending)
            return pending;
        const registration = this.createSession(workspace).finally(() => this.#pending.delete(workspace));
        this.#pending.set(workspace, registration);
        return registration;
    }
    get(id) {
        return this.#sessions.get(id);
    }
    list() {
        return [...this.#sessions.values()];
    }
    async createSession(workspace) {
        if (!(await stat(workspace)).isDirectory())
            throw new Error(`Workspace is not a directory: ${workspace}`);
        const id = workspaceId(workspace);
        const session = new WorkspaceSession(id, workspace, this.schema);
        await session.start();
        this.#sessions.set(id, session);
        this.#workspaceIds.set(workspace, id);
        return session;
    }
}
function workspaceId(workspace) {
    const name = basename(workspace).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "workspace";
    const digest = createHash("sha256").update(workspace).digest("hex").slice(0, 8);
    return `${name}-${digest}`;
}
//# sourceMappingURL=workspace-registry.js.map