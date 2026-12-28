// Starting pnpm and stopping a process tree, for the scripts and suites that do either. Both work
// differently on Windows: its pnpm is a .cmd file, which Node does not start without a shell, and
// it has no process groups to signal.
import { spawnSync } from "node:child_process";

const WINDOWS = process.platform === "win32";

/** Elsewhere a child that will be stopped leads a process group; on Windows it would only get a console window. */
export const OWN_GROUP = !WINDOWS;

/**
 * The command and arguments that run pnpm with `args`, for spawn without a shell. On Windows that is
 * the pnpm that started this script, which it names in npm_execpath.
 * @param {string[]} args
 * @returns {[string, string[]]}
 */
export function pnpmCommand(args) {
  if (!WINDOWS) return ["pnpm", args];
  const pnpm = process.env.npm_execpath;
  if (!pnpm?.includes("pnpm")) throw new Error("On Windows, start this through a package script, such as `pnpm e2e:browser`.");
  return pnpm.endsWith(".exe") ? [pnpm, args] : [process.execPath, [pnpm, ...args]];
}

/**
 * Signals a child started with `detached: OWN_GROUP` and everything it started. Windows has no
 * SIGTERM to send, so there any signal ends the tree at once.
 * @param {number} pid
 * @param {"SIGTERM" | "SIGKILL"} signal
 */
export function signalTree(pid, signal) {
  if (WINDOWS) {
    spawnSync("taskkill", ["/pid", String(pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  try {
    process.kill(-pid, signal);
  } catch {
    // Already gone.
  }
}
