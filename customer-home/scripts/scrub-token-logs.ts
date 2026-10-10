import dotenv from "dotenv";
import { planScrub } from "../server/db/tokenLogScrubPlan.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

const USAGE = `사용법: npx tsx scripts/scrub-token-logs.ts [--apply] [--store firestore|supabase|both] [--project <프로젝트ID>] [--collection <이름>|all]`;

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

type TargetStore = "firestore" | "supabase" | "both";

interface CliArgs {
  isApply: boolean;
  store: TargetStore;
  project?: string;
  collection: string;
}

const FIRESTORE_COLLECTIONS = [
  "analytics_events",
  "clientErrors",
  "cspReports",
  "serverErrors",
  "auditLogs",
] as const;

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let isApply = false;
  let store: TargetStore = "both";
  let project: string | undefined;
  let collection = "all";

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--apply") isApply = true;
    else if (a === "--store") {
      const v = args[++i];
      if (v === "firestore" || v === "supabase" || v === "both") store = v;
      else { console.error(`[오류] 잘못된 --store 값: ${v}\n${USAGE}`); process.exit(2); }
    } else if (a.startsWith("--store=")) {
      const v = a.slice(8);
      if (v === "firestore" || v === "supabase" || v === "both") store = v as TargetStore;
      else { console.error(`[오류] 잘못된 --store 값: ${v}\n${USAGE}`); process.exit(2); }
    } else if (a === "--project") project = args[++i];
    else if (a.startsWith("--project=")) project = a.slice(10);
    else if (a === "--collection") collection = args[++i];
    else if (a.startsWith("--collection=")) collection = a.slice(13);
    else { console.error(`[오류] 알 수 없는 인자: ${a}\n${USAGE}`); process.exit(2); }
  }

  if (isApply && (store === "firestore" || store === "both") && !project) {
    console.error(`[오류] Firestore --apply 시 --project <프로젝트ID> 옵션이 필수입니다.\n${USAGE}`);
    process.exit(1);
  }
  return { isApply, store, project, collection };
}

async function scanFirestoreCollection(
  db: any,
  FieldPath: any,
  FieldValue: any,
  colName: string,
  update: boolean
) {
  let lastDoc: any;
  let targets = 0;
  let changed = 0;
  const ids: string[] = [];
  let batch = db.batch();
  let ops = 0;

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
          const updatePayload: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(plan.update)) {
            updatePayload[k] = v === "__DELETE__" ? FieldValue.delete() : v;
          }
          batch.update(doc.ref, updatePayload);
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
  return { targets, changed, ids };
}

async function runFirestore(isApply: boolean, targetCol: string) {
  const { firestore: db } = await import("../server/_core/firestore.js");
  const { FieldPath, FieldValue } = await import("firebase-admin/firestore");

  const colsToScan =
    targetCol === "all"
      ? FIRESTORE_COLLECTIONS
      : FIRESTORE_COLLECTIONS.filter((c) => c === targetCol);

  if (colsToScan.length === 0) {
    console.log(`[Firestore] 해당 컬렉션 없음 (${targetCol}) — 건너뜀`);
    return;
  }

  console.log(`[Firestore] 조회 시작 (모드: ${isApply ? "APPLY" : "DRY-RUN"})`);
  for (const colName of colsToScan) {
    console.log(`--- [Firestore: ${colName}] ---`);
    const { targets, changed, ids } = await scanFirestoreCollection(
      db,
      FieldPath,
      FieldValue,
      colName,
      isApply
    );
    const remaining = isApply
      ? (await scanFirestoreCollection(db, FieldPath, FieldValue, colName, false)).targets
      : targets;
    console.log(`[Firestore: ${colName}] 대상 문서 수: ${targets}건`);
    console.log(`[Firestore: ${colName}] 예시 문서 ID: ${ids.length ? ids.join(", ") : "없음"}`);
    console.log(`[Firestore: ${colName}] 변경 건수: ${changed}건`);
    console.log(`[Firestore: ${colName}] 재조회 건수: ${remaining}건`);
  }
}

async function scanSupabase(url: string, key: string, update: boolean) {
  let lastId: string | undefined;
  let targets = 0;
  let changed = 0;
  const ids: string[] = [];

  while (true) {
    const cursor = lastId !== undefined ? `&id=gt.${encodeURIComponent(lastId)}` : "";
    const qUrl = `${url}/rest/v1/analytics_events?select=id,name&order=id.asc${cursor}&limit=500`;
    const resp = await fetch(qUrl, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!resp.ok) {
      console.error(`[Supabase] 조회 실패: ${resp.status}`);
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
        }
      }
    }
    if (rows.length < 500) break;
  }
  return { targets, changed, ids };
}

async function runSupabase(isApply: boolean, targetCol: string) {
  if (targetCol !== "all" && targetCol !== "analytics_events") {
    return;
  }
  const url = process.env.SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    console.log("[Supabase] Supabase 설정 없음 — 건너뜀");
    return;
  }
  console.log(`[Supabase] 조회 시작 (모드: ${isApply ? "APPLY" : "DRY-RUN"})`);
  const { targets, changed, ids } = await scanSupabase(url, key, isApply);
  const remaining = isApply ? (await scanSupabase(url, key, false)).targets : targets;
  console.log(`[Supabase] 대상 행 수: ${targets}건`);
  console.log(`[Supabase] 예시 행 ID: ${ids.length ? ids.join(", ") : "없음"}`);
  console.log(`[Supabase] 변경 건수: ${changed}건`);
  console.log(`[Supabase] 재조회 건수: ${remaining}건`);
}

async function main() {
  const { isApply, store, collection } = parseArgs();
  console.log(
    `[SCRUB-TOKEN] 모드: ${isApply ? "APPLY" : "DRY-RUN"} | 대상 저장소: ${store} | 대상 컬렉션: ${collection}`
  );

  if (store === "firestore" || store === "both") {
    await runFirestore(isApply, collection);
  }
  if (store === "supabase" || store === "both") {
    await runSupabase(isApply, collection);
  }
  console.log("[SCRUB-TOKEN] 스크립트 실행 완료");
}

main().catch((err) => {
  console.error("[치명적 오류]", err);
  process.exit(1);
});
