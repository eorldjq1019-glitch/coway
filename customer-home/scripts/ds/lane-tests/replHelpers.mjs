import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import pg from "pg";
import { laneEnv } from "../lane/client.mjs";
import { DS_PROD_PROJECT_ID } from "../lib/project.mjs";
import { generateFsSchema } from "../../db/gen-fs-schema.mjs";
import { toReadResult } from "../../../server/ds/repl/readDoc.js";
import dsPolicy from "../../db/ds-policy.json";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPL_SQL_PATH = path.resolve(__dirname, "../../../server/ds/repl/repl.sql");

export const DEFAULT_CONTROL = {
  n: 1,
  primary: "firestore",
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
};

export async function createPgClient() {
  const { pgDirectUrl } = laneEnv();
  const client = new pg.Client({ connectionString: pgDirectUrl });
  await client.connect();
  return client;
}

export async function setupReplLane() {
  const { fsDirect, pgDirectUrl } = laneEnv();
  process.env.FIRESTORE_EMULATOR_HOST = fsDirect;

  const appName = `lane-repl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const app = initializeApp({ projectId: DS_PROD_PROJECT_ID }, appName);
  const db = getFirestore(app);

  const pgClient = new pg.Client({ connectionString: pgDirectUrl });
  await pgClient.connect();

  await pgClient.query(generateFsSchema());
  const replSql = fs.readFileSync(REPL_SQL_PATH, "utf8");
  await pgClient.query(replSql);

  await setControl(pgClient, DEFAULT_CONTROL);
  await cleanupRepl(pgClient);

  return { app, db, pgClient };
}

export async function teardownReplLane({ app, pgClient }) {
  try {
    if (pgClient) {
      await setControl(pgClient, DEFAULT_CONTROL);
      await cleanupRepl(pgClient);
      await pgClient.end().catch(() => {});
    }
  } finally {
    if (app) {
      await deleteApp(app).catch(() => {});
    }
  }
}

export async function setControl(pgClient, ctrl) {
  await pgClient.query(
    "INSERT INTO fs.meta (key, value) VALUES ('control', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;",
    [JSON.stringify(ctrl)]
  );
}

export async function setPrimary(pgClient, primary, n = 1) {
  await setControl(pgClient, { ...DEFAULT_CONTROL, primary, n });
}

export async function cleanupRepl(pgClient) {
  await pgClient.query("TRUNCATE fs.docs, ds.tombstones, ds.conflicts, ds.violations;");
}

export async function snapshotOf(db, docPath, excludeFields = []) {
  const snap = await db.doc(docPath).get();
  return toReadResult(snap, { excludeFields });
}

export function getLanePolicy() {
  return dsPolicy;
}
