import dotenv from "dotenv";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, FieldPath, FieldValue } from "firebase-admin/firestore";
import {
  planScrub,
  FIRESTORE_COLLECTIONS,
  USAGE,
  parseCliArgs,
  loadCredentials,
} from "../server/db/tokenLogScrubPlan.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

function initFirestore(project?: string) {
  const { sa, projectId } = loadCredentials(project);
  const appName = "scrubTokenLogsApp";
  const existing = getApps().find((a) => a.name === appName);
  const hasCreds = Boolean(sa?.client_email && sa?.private_key);
  let pk = sa?.private_key as string | undefined;
  if (typeof pk === "string" && pk.includes("\\n")) pk = pk.replace(/\\n/g, "\n");
  const credential = hasCreds ? cert({ ...sa, private_key: pk }) : undefined;
  const app = existing ?? initializeApp({ credential, projectId }, appName);
  return getFirestore(app);
}

async function scanFirestoreCollection(db: any, colName: string, update: boolean) {
  let lastDoc: any;
  let targets = 0;
  let changed = 0;
  const ids: string[] = [];
  let batch = db.batch();
  let ops = 0;
  let hasError = false;

  try {
    while (true) {
      let q = db.collection(colName).orderBy(FieldPath.documentId()).limit(500);
      if (lastDoc) q = q.startAfter(lastDoc);
      const snap = await q.get();
      if (snap.empty) break;
      lastDoc = snap.docs[snap.docs.length - 1];

      for (const doc of snap.docs) {
        const plan = planScrub(colName, doc.data());
        if (plan.change) {
          targets++;
          if (ids.length < 3) ids.push(doc.id);
          if (update) {
            const payload: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(plan.update)) {
              payload[k] = v === "__DELETE__" ? FieldValue.delete() : v;
            }
            batch.update(doc.ref, payload);
            changed++;
            if (++ops >= 500) {
              await batch.commit();
              batch = db.batch();
              ops = 0;
            }
          }
        }
      }
      if (snap.docs.length < 500) break;
    }
    if (update && ops > 0) await batch.commit();
  } catch (err) {
    console.error(`[Firestore: ${colName}] 쓰기/조회 오류:`, err);
    hasError = true;
  }
  return { targets, changed, ids, error: hasError };
}

async function runFirestore(isApply: boolean, project: string | undefined, targetCol: string): Promise<boolean> {
  const db = initFirestore(project);
  const cols = targetCol === "all" ? FIRESTORE_COLLECTIONS : FIRESTORE_COLLECTIONS.filter((c) => c === targetCol);
  if (!cols.length) {
    console.log(`[Firestore] 해당 컬렉션 없음 (${targetCol}) — 건너뜀`);
    return false;
  }
  let failed = false;
  console.log(`[Firestore] 조회 시작 (모드: ${isApply ? "APPLY" : "DRY-RUN"})`);
  for (const colName of cols) {
    console.log(`--- [Firestore: ${colName}] ---`);
    const { targets, changed, ids, error } = await scanFirestoreCollection(db, colName, isApply);
    if (error) failed = true;
    let remaining = targets;
    if (isApply) {
      const rescanned = await scanFirestoreCollection(db, colName, false);
      if (rescanned.error || rescanned.targets > 0) failed = true;
      remaining = rescanned.targets;
    }
    console.log(`[Firestore: ${colName}] 대상 문서: ${targets}건 | 예시: ${ids.join(", ") || "없음"} | 변경: ${changed}건 | 재조회: ${remaining}건`);
  }
  return failed;
}

async function scanSupabase(url: string, key: string, update: boolean) {
  let lastId: string | undefined;
  let targets = 0;
  let changed = 0;
  const ids: string[] = [];
  let hasError = false;

  try {
    while (true) {
      const cursor = lastId !== undefined ? `&id=gt.${encodeURIComponent(lastId)}` : "";
      const qUrl = `${url}/rest/v1/analytics_events?select=id,name&order=id.asc${cursor}&limit=500`;
      const resp = await fetch(qUrl, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
      if (!resp.ok) {
        console.error(`[Supabase] 조회 실패: ${resp.status}`);
        hasError = true;
        break;
      }
      const rows = (await resp.json()) as Array<{ id: string | number; name: string }>;
      if (!rows?.length) break;

      for (const r of rows) {
        lastId = String(r.id);
        const plan = planScrub("analytics_events", { name: r.name });
        if (plan.change) {
          targets++;
          if (ids.length < 3) ids.push(String(r.id));
          if (update) {
            const pUrl = `${url}/rest/v1/analytics_events?id=eq.${r.id}`;
            const pResp = await fetch(pUrl, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                apikey: key,
                Authorization: `Bearer ${key}`,
                Prefer: "return=minimal",
              },
              body: JSON.stringify({ name: plan.update.name }),
            });
            if (pResp.ok) changed++;
            else {
              console.error(`[Supabase] PATCH 실패: ${pResp.status} (id: ${r.id})`);
              hasError = true;
            }
          }
        }
      }
      if (rows.length < 500) break;
    }
  } catch (err) {
    console.error(`[Supabase] 예외 발생:`, err);
    hasError = true;
  }
  return { targets, changed, ids, error: hasError };
}

async function runSupabase(isApply: boolean, targetCol: string): Promise<boolean> {
  if (targetCol !== "all" && targetCol !== "analytics_events") return false;
  const url = process.env.SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    console.log("[Supabase] Supabase 설정 없음 — 건너뜀");
    return false;
  }
  console.log(`[Supabase] 조회 시작 (모드: ${isApply ? "APPLY" : "DRY-RUN"})`);
  const { targets, changed, ids, error } = await scanSupabase(url, key, isApply);
  let failed = error;
  let remaining = targets;
  if (isApply) {
    const rescanned = await scanSupabase(url, key, false);
    if (rescanned.error || rescanned.targets > 0) failed = true;
    remaining = rescanned.targets;
  }
  console.log(`[Supabase] 대상 행: ${targets}건 | 예시: ${ids.join(", ") || "없음"} | 변경: ${changed}건 | 재조회: ${remaining}건`);
  return failed;
}

async function main() {
  const { isApply, store, project, collection } = parseCliArgs(process.argv.slice(2));
  console.log(`[SCRUB-TOKEN] 모드: ${isApply ? "APPLY" : "DRY-RUN"} | 대상: ${store} | 컬렉션: ${collection}`);
  let hasFailure = false;
  if (store === "firestore" || store === "both") {
    if (await runFirestore(isApply, project, collection)) hasFailure = true;
  }
  if (store === "supabase" || store === "both") {
    if (await runSupabase(isApply, collection)) hasFailure = true;
  }
  console.log(`[SCRUB-TOKEN] 스크립트 실행 완료 (결과: ${hasFailure ? "FAIL" : "SUCCESS"})`);
  if (hasFailure) process.exit(1);
}

main().catch((err) => {
  console.error("[치명적 오류]", err);
  process.exit(1);
});
