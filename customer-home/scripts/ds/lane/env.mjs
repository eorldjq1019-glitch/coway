export const LANE_ENV_KEYS = [
  "DS_LANE_FS_PROXY",
  "DS_LANE_FS_DIRECT",
  "DS_LANE_PG_PROXY_URL",
  "DS_LANE_PG_DIRECT_URL",
  "DS_LANE_CTL",
  "DS_LANE_TOKEN",
  "DS_LANE_CUSTOMER_BASE",
  "DS_LANE_PARTNERS_BASE",
  "DS_LANE_HEALTH_TOKEN",
];

export class LaneEnvError extends Error {
  constructor(message) {
    super(message);
    this.name = "LaneEnvError";
    this.exitCode = 2;
  }
}

function extractHost(val) {
  if (!val || typeof val !== "string") return null;
  try {
    if (val.includes("://")) {
      const u = new URL(val);
      return u.hostname;
    }
  } catch {}
  const match = val.match(/^([^:/]+)(?::\d+)?$/);
  return match ? match[1] : null;
}

export function assertLaneEnv(env = process.env, { throwOnError = false } = {}) {
  const violations = [];

  const projectId = env.FIREBASE_PROJECT_ID;
  if (projectId !== "coway-2026") {
    violations.push(`FIREBASE_PROJECT_ID must be strictly 'coway-2026', got: ${JSON.stringify(projectId)}`);
  }

  const saJson = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (saJson && typeof saJson === "string" && saJson.trim() !== "") {
    violations.push("FIREBASE_SERVICE_ACCOUNT_JSON must be empty in lane environment");
  }

  const hostFields = [
    "FIRESTORE_EMULATOR_HOST",
    "SUPABASE_DB_URL",
    "DS_LANE_FS_PROXY",
    "DS_LANE_FS_DIRECT",
    "DS_LANE_PG_PROXY_URL",
    "DS_LANE_PG_DIRECT_URL",
    "DS_LANE_CTL",
    "DS_LANE_CUSTOMER_BASE",
    "DS_LANE_PARTNERS_BASE",
  ];

  for (const field of hostFields) {
    const val = env[field];
    if (!val || typeof val !== "string") continue;

    if (val.includes("supabase.co") || val.includes("pooler") || val.includes(".googleapis.com")) {
      violations.push(`Production endpoint found in ${field}: ${val}`);
      continue;
    }

    const host = extractHost(val);
    if (host && host !== "127.0.0.1" && host !== "localhost") {
      violations.push(`Non-local host in ${field}: ${host} (value: ${val})`);
    }
  }

  if (violations.length > 0) {
    const msg = `[assertLaneEnv] Violations detected:\n${violations.map((v) => ` - ${v}`).join("\n")}`;
    if (throwOnError) {
      throw new LaneEnvError(msg);
    }
    console.error(msg);
    process.exit(2);
  }
}
