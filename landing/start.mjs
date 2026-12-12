#!/usr/bin/env node
/**
 * One-command launcher for the Najma Agent API landing page.
 *
 *   node landing/start.mjs
 *   node landing/start.mjs --port 8080 --api-port 9000
 *
 * Starts:
 *   - the static landing page  -> http://127.0.0.1:8080
 *   - a mock agent API         -> http://127.0.0.1:9000  (so the playground has something to call)
 *
 * Press Ctrl+C to stop both.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const out = { port: 8080, apiPort: 9000 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--port" && argv[i + 1]) out.port = Number(argv[++i]);
    else if (arg === "--api-port" && argv[i + 1]) out.apiPort = Number(argv[++i]);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const node = process.execPath;

const children = [
  spawn(node, [path.join(HERE, "serve.mjs"), "--port", String(args.port)], {
    stdio: "inherit",
  }),
  spawn(node, [path.join(HERE, "mock_agent.mjs"), "--port", String(args.apiPort)], {
    stdio: "inherit",
  }),
];

let shuttingDown = false;
function stop() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
}

for (const child of children) {
  child.on("exit", (code) => {
    if (!shuttingDown && code !== 0) stop();
  });
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log("");
console.log("  Landing page : http://127.0.0.1:" + args.port);
console.log("  Mock API     : http://127.0.0.1:" + args.apiPort);
console.log("  Playground endpoint is pre-filled with the mock API. Ctrl+C to stop.");
console.log("");
