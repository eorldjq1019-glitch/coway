import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import dotenv from "dotenv";
import { FieldPath, type DocumentSnapshot } from "firebase-admin/firestore";
import { planAssigneeBackfill, type BackfillActionReason } from "../server/db/assigneeBackfillPlan.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

const USAGE = `사용법: npx tsx scripts/backfill-assignee-openid.ts [--apply --project <프로젝트ID>] [--limit N] [--page N] [--collection consultationRequests]`;

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

interface CliArgs {
  isApply: boolean;
  project?: string;
  collection: string;
  limit: number;
  page: number;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let isApply = false;
  let project: string | undefined;
  let collection = "consultationRequests";
  let limit = Number.POSITIVE_INFINITY;
  let page = 200;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--apply") isApply = true;
    else if (a === "--project") project = args[++i];
    else if (a === "--collection") collection = args[++i] ?? "consultationRequests";
    else if (a === "--limit") {
      limit = Number.parseInt(args[++i] ?? "", 10);
      if (Number.isNaN(limit) || limit <= 0) {
        console.error(`[오류] --limit 값은 양의 정수여야 합니다.\n${USAGE}`);
        process.exit(2);
      }
    } else if (a === "--page") {
      page = Number.parseInt(args[++i] ?? "", 10);
      if (Number.isNaN(page) || page <= 0 || page > 400) {
        console.error(`[오류] --page 값은 1~400 사이의 양의 정수여야 합니다.\n${USAGE}`);
        process.exit(2);
      }
    } else {
      console.error(`[오류] 알 수 없는 인자: ${a}\n${USAGE}`);
      process.exit(2);
    }
  }

  if (isApply && !project) {
    console.error(`[오류] --apply 플래그는 --project <id>와 반드시 함께 지정해야 합니다.\n${USAGE}`);
    process.exit(2);
  }
  return { isApply, project, collection, limit, page };
}

function loadCredentials(): { sa: Record<string, unknown>; projectId: string } {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 환경변수가 필요합니다.");
    process.exit(2);
  }
  let sa: Record<string, unknown> = {};
  try {
    sa = JSON.parse(raw);
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
    } catch (e) {
      console.error(`자격증명 없음: 서비스계정 파싱 실패 - ${e instanceof Error ? e.message : String(e)}`);
      process.exit(2);
    }
  }
  if (!sa.client_email || !sa.private_key) {
    console.error("자격증명 없음: client_email 또는 private_key 누락");
    process.exit(2);
  }
  const projectId = (typeof sa.project_id === "string" ? sa.project_id : "") || process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "";
  if (!projectId) {
    console.error("자격증명 없음: project_id 확인 불가");
    process.exit(2);
  }
  return { sa, projectId };
}

async function main() {
  const { isApply, project, collection, limit, page } = parseArgs();
  const { projectId } = loadCredentials();

  if (isApply && project !== projectId) {
    console.error(`[오류] --project (${project ?? ""}) 값이 서비스 계정 project_id (${projectId})와 일치하지 않습니다.`);
    process.exit(2);
  }

  console.log(`[시작] 모드: ${isApply ? "APPLY (실제 DB 쓰기)" : "DRY-RUN (조회만)"}`);
  console.log(`[프로젝트 ID] ${projectId}`);

  const { firestore: db } = await import("../server/_core/firestore.js");

  const usersSnap = await db.collection("users").limit(500).get();
  const users = usersSnap.docs.map((d) => ({
    id: d.id,
    openId: d.data()?.openId,
  }));

  const summary = {
    scanned: 0,
    convertCandidates: 0,
    written: 0,
    skipped: { unassigned: 0, already_openid: 0, ambiguous: 0, no_openid: 0, unknown_user: 0 } as Record<BackfillActionReason, number>,
    conflicts: 0,
    errors: 0,
    mode: isApply ? "apply" : "dry-run",
    collection,
    projectId,
  };

  let lastDoc: DocumentSnapshot | undefined;
  let hasMore = true;

  while (hasMore) {
    let query = db.collection(collection).orderBy(FieldPath.documentId()).limit(page);
    if (lastDoc) query = query.startAfter(lastDoc);
    const snap = await query.get();
    if (snap.empty) break;

    for (const doc of snap.docs) {
      summary.scanned++;
      const data = doc.data() ?? {};
      const plan = planAssigneeBackfill([{ id: doc.id, assignedToUserId: data.assignedToUserId }], users);
      const action = plan[0];

      if (!action || action.action === "skip") {
        const reason = action?.reason ?? "unassigned";
        summary.skipped[reason] = (summary.skipped[reason] ?? 0) + 1;
      } else {
        summary.convertCandidates++;
        if (isApply) {
          try {
            await doc.ref.update({ assignedToUserId: action.to }, { lastUpdateTime: doc.updateTime });
            summary.written++;
          } catch (err: unknown) {
            const errObj = typeof err === "object" && err !== null ? (err as Record<string, unknown>) : {};
            const code = errObj.code;
            const message = typeof errObj.message === "string" ? errObj.message : "";
            const isPrecondition = code === 9 || code === "FAILED_PRECONDITION" || message.includes("FAILED_PRECONDITION");
            if (isPrecondition) {
              summary.conflicts++;
            } else {
              summary.errors++;
              console.error(`[쓰기 오류] docId: ${doc.id.slice(0, 8)} - ${message || String(err)}`);
            }
          }
        }
      }

      const targetCount = isApply ? summary.written : summary.convertCandidates;
      if (targetCount >= limit) {
        hasMore = false;
        break;
      }
    }

    if (snap.docs.length < page) break;
    const nextLast = snap.docs[snap.docs.length - 1];
    if (!nextLast) break;
    lastDoc = nextLast;
  }

  const reportPath = path.join(os.tmpdir(), `assignee-openid-backfill-${collection}-${summary.mode}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(summary, null, 2), "utf8");
  console.log(`[완료] 보고서 파일 저장: ${reportPath}`);
  console.log(`[요약] 검사 ${summary.scanned} / 변환 대상 ${summary.convertCandidates} / skip(unassigned ${summary.skipped.unassigned}, already_openid ${summary.skipped.already_openid}, ambiguous ${summary.skipped.ambiguous}, no_openid ${summary.skipped.no_openid}, unknown_user ${summary.skipped.unknown_user}) / 적용 ${summary.written}`);
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err: unknown) => {
  console.error("실행 실패:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
