#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { renderPresentation } from "../viewer/presentation.js";

async function main(): Promise<void> {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (inputPath === undefined || outputPath === undefined) {
    throw new Error("usage: codex-codebase-viewer <descriptor.json> <presentation.html>");
  }
  const input = JSON.parse(await readFile(resolve(inputPath), "utf8")) as unknown;
  await writeFile(resolve(outputPath), renderPresentation(input), "utf8");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
