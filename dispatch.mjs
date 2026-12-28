#!/usr/bin/env node
// Dispatches work orders to the local model (OpenCode). Shared by Claude Code and Codex.
//   node dispatch.mjs 001        run .orders/001.md
//   node dispatch.mjs 001 fix1   rework in the same session, as described in .orders/001-fix1.md
// The full log goes to .orders/001.log; only the end is printed, to save the dispatcher's quota.
import { spawnSync } from "node:child_process";
import { existsSync, openSync, closeSync, readFileSync, writeFileSync } from "node:fs";

const [id, fix, ...rest] = process.argv.slice(2);
const ok = (s) => /^[A-Za-z0-9_-]+$/.test(s);
if (!id || !ok(id) || (fix && !ok(fix)) || rest.length) {
  console.error("Usage: node dispatch.mjs <order-id> [fix-name]");
  process.exit(2);
}

const order = `.orders/${id}${fix ? `-${fix}` : ""}.md`;
const log = `.orders/${id}.log`;
const sessionFile = `.orders/${id}.session`;
if (!existsSync(order)) {
  console.error(`Cannot find ${order}`);
  process.exit(2);
}
if (fix && !existsSync(sessionFile)) {
  console.error(`Order ${id} has not been dispatched yet, so it cannot be reworked`);
  process.exit(2);
}

// First dispatch starts a new session; rework reuses the original one to keep its context
const session = fix ? readFileSync(sessionFile, "utf8").trim() : `ses_order${id}t${Date.now()}`;
if (!fix) writeFileSync(sessionFile, session);

const message = fix ? "Fix_the_issues_in_the_attached_file." : "Execute_the_attached_work_order.";
const out = openSync(log, fix ? "a" : "w");
const run = spawnSync(
  "opencode",
  ["run", "--auto", "--session", session, "--file", order, message],
  // On Windows opencode is a .cmd, so it needs a shell; none of the arguments above contain spaces or special characters
  { stdio: ["ignore", out, out], shell: process.platform === "win32" },
);
closeSync(out);
if (run.error) {
  console.error(`Could not start opencode: ${run.error.message}`);
  process.exit(1);
}

const text = readFileSync(log, "utf8").replace(/\x1b\[[0-9;]*m/g, "").trimEnd();
console.log(text.split("\n").slice(-30).join("\n").slice(-4000));
console.log(`\n--- exit code ${run.status}, full log ${log} ---`);
const git = spawnSync("git", ["status", "--short"], { encoding: "utf8" });
if (git.stdout) console.log(git.stdout.trimEnd());
process.exit(run.status ?? 1);
