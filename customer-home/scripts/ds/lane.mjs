#!/usr/bin/env node
import { executeLane } from "./lane/run.mjs";

if (!process.env.FIREBASE_PROJECT_ID) {
  process.env.FIREBASE_PROJECT_ID = "coway-2026";
}
process.env.FIREBASE_SERVICE_ACCOUNT_JSON = "";
process.env.GOOGLE_APPLICATION_CREDENTIALS = "";

function parseArgs(argv) {
  let filter = "";
  let keep = false;
  let apps = "both";

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-t" || arg === "--test") {
      filter = argv[++i] || "";
    } else if (arg.startsWith("-t=")) {
      filter = arg.slice(3);
    } else if (arg === "--keep") {
      keep = true;
    } else if (arg === "--apps") {
      apps = argv[++i] || "both";
    } else if (arg.startsWith("--apps=")) {
      apps = arg.slice(7);
    }
  }

  return { filter, keep, apps };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const result = await executeLane(opts);
  process.exit(result.exitCode ?? 0);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  main().catch((err) => {
    console.error("[lane.mjs] Fatal error:", err);
    process.exit(1);
  });
}
