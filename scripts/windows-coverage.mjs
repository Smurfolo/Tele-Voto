// Writes each package's coverage before `pnpm crap` reads it, on Windows only. crap-typescript runs
// this same command for a package that has no report yet, but it cannot start pnpm there
// (see child-processes.mjs).
import { spawnSync } from "node:child_process";
import { pnpmCommand } from "./child-processes.mjs";

const COVERAGE = ["exec", "vitest", "run", "--coverage.enabled=true", "--coverage.reporter=json", "--coverage.reporter=text", "--coverage.reportsDirectory=coverage"];

if (process.platform === "win32") {
  const { status } = spawnSync(...pnpmCommand(["--recursive", "--workspace-concurrency=1", ...COVERAGE]), { stdio: "inherit" });
  process.exitCode = status ?? 1;
}
