/**
 * DS2 Project Guard Module
 * Pinned to DS_PROD_PROJECT_ID = "coway-2026"
 */

export const DS_PROD_PROJECT_ID = "coway-2026";

const ENV_PROJECT_KEYS = [
  "GCLOUD_PROJECT",
  "GOOGLE_CLOUD_PROJECT",
  "FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_PROJECT_ID",
];

function createProjectError(message) {
  const err = new Error(`[project-guard] ${message}`);
  err.exitCode = 2;
  return err;
}

export function pinnedProjectEnv() {
  return {
    FIREBASE_PROJECT_ID: DS_PROD_PROJECT_ID,
    GCLOUD_PROJECT: DS_PROD_PROJECT_ID,
  };
}

export function readProjectEnvViolations(env = {}) {
  const violations = [];
  const targetEnv = env || {};

  const fbVal = targetEnv.FIREBASE_PROJECT_ID;
  if (!fbVal || fbVal !== DS_PROD_PROJECT_ID) {
    violations.push(
      `FIREBASE_PROJECT_ID must be strictly '${DS_PROD_PROJECT_ID}', got: ${JSON.stringify(fbVal)}`
    );
  }

  for (const key of ENV_PROJECT_KEYS) {
    if (key === "FIREBASE_PROJECT_ID") continue;
    const val = targetEnv[key];
    if (val !== undefined && val !== null && val !== "" && val !== DS_PROD_PROJECT_ID) {
      violations.push(
        `${key} must be strictly '${DS_PROD_PROJECT_ID}', got: ${JSON.stringify(val)}`
      );
    }
  }

  return violations;
}

export function assertProdProject({ env = process.env, serviceAccountJson } = {}) {
  if (env && env.FIRESTORE_EMULATOR_HOST) {
    throw createProjectError("FIRESTORE_EMULATOR_HOST is set; emulator is forbidden in prod");
  }

  let saProjectId = null;
  if (serviceAccountJson !== undefined && serviceAccountJson !== null) {
    let parsed = serviceAccountJson;
    if (typeof serviceAccountJson === "string") {
      try {
        parsed = JSON.parse(serviceAccountJson);
      } catch (e) {
        throw createProjectError(`Malformed serviceAccountJson string: ${e.message}`);
      }
    }
    if (!parsed || typeof parsed !== "object" || parsed.project_id !== DS_PROD_PROJECT_ID) {
      throw createProjectError(`serviceAccountJson project_id mismatch: ${parsed?.project_id}`);
    }
    saProjectId = parsed.project_id;
  }

  let foundEnvProject = false;
  if (env) {
    for (const key of ENV_PROJECT_KEYS) {
      const val = env[key];
      if (val !== undefined && val !== null && val !== "") {
        if (val !== DS_PROD_PROJECT_ID) {
          throw createProjectError(`Env ${key} mismatch: expected "${DS_PROD_PROJECT_ID}", got "${val}"`);
        }
        foundEnvProject = true;
      }
    }
  }

  if (!saProjectId && !foundEnvProject) {
    throw createProjectError("No valid project ID found in env or serviceAccountJson");
  }

  return DS_PROD_PROJECT_ID;
}
