import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
const runtimePath = join(homedir(), ".codex", "run", "code-viewer.json");
export async function readRuntimeState() {
    try {
        const value = JSON.parse(await readFile(runtimePath, "utf8"));
        if (!Number.isInteger(value.pid) || !validPort(value.port))
            return undefined;
        return value;
    }
    catch {
        return undefined;
    }
}
export async function writeRuntimeState(port) {
    await mkdir(dirname(runtimePath), { recursive: true });
    await writeFile(runtimePath, `${JSON.stringify({ pid: process.pid, port }, null, 2)}\n`, { mode: 0o600 });
}
function validPort(value) {
    return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 65_535;
}
//# sourceMappingURL=runtime-state.js.map