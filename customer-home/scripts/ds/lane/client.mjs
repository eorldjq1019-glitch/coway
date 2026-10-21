export const CLIENT_ENV_KEYS = [
  "fsProxy",
  "fsDirect",
  "pgProxyUrl",
  "pgDirectUrl",
  "ctl",
  "token",
  "customerBase",
  "partnersBase",
  "healthToken",
];

const ENV_MAP = [
  ["fsProxy", "DS_LANE_FS_PROXY"],
  ["fsDirect", "DS_LANE_FS_DIRECT"],
  ["pgProxyUrl", "DS_LANE_PG_PROXY_URL"],
  ["pgDirectUrl", "DS_LANE_PG_DIRECT_URL"],
  ["ctl", "DS_LANE_CTL"],
  ["token", "DS_LANE_TOKEN"],
  ["customerBase", "DS_LANE_CUSTOMER_BASE"],
  ["partnersBase", "DS_LANE_PARTNERS_BASE"],
  ["healthToken", "DS_LANE_HEALTH_TOKEN"],
];

export function laneEnv() {
  const result = {};
  for (const [clientKey, envKey] of ENV_MAP) {
    const val = process.env[envKey];
    if (!val || typeof val !== "string" || val.trim() === "") {
      throw new Error(`laneEnv() called outside lane or missing ${envKey}`);
    }
    result[clientKey] = val.trim();
  }
  return result;
}

export async function setFault(target, mode) {
  if (target !== "fs" && target !== "pg") {
    throw new Error(`setFault target must be 'fs' or 'pg', got: ${target}`);
  }

  const { ctl, token } = laneEnv();
  const res = await fetch(`${ctl}/fault`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-lane-token": token,
    },
    body: JSON.stringify({ target, mode }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`setFault failed (${res.status}): ${text}`);
  }

  return await res.json();
}
