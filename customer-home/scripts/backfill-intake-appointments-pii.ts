import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import dotenv from "dotenv";
import { FieldPath, FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import {
  parseBackfillArgs,
  planIntakePacketBackfill,
  planAppointmentBackfill,
  planSettlementBackfill,
  planReferralUsageBackfill,
  planSatisfactionBackfill,
  planConsultationSatisfactionBackfill,
  decideExitCode,
  shouldStop,
  type BackfillCollection,
} from "../server/db/piiBackfillPlan.js";
import { decryptLeadField } from "../server/db/leadCrypto.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

const USAGE = `사용법: npx tsx scripts/backfill-intake-appointments-pii.ts --collection <intakePackets|appointments|partnerSettlements|referralUsages|satisfactionSurveys|consultationRequests> [--apply --project <프로젝트ID>] [--limit N] [--page N]`;

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

const PLAN_MAP: Record<BackfillCollection, (data: any) => any> = {
  intakePackets: planIntakePacketBackfill,
  appointments: planAppointmentBackfill,
  partnerSettlements: planSettlementBackfill,
  referralUsages: planReferralUsageBackfill,
  satisfactionSurveys: planSatisfactionBackfill,
  consultationRequests: planConsultationSatisfactionBackfill,
};

function loadCredentials(): { sa: Record<string, unknown>; projectId: string } {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 환경변수가 필요합니다.");
    process.exit(2);
  }
  let sa: Record<string, unknown> = {};
  try {
    sa = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as Record<string, unknown>;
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

async function verifyCryptoKey(db: any) {
  const preCheckSnap = await db.collection("consultationRequests").limit(200).get();
  for (const doc of preCheckSnap.docs) {
    const phone = (doc.data() as any)?.phone;
    if (typeof phone === "string" && phone.startsWith("enc:v1:")) {
      try {
        const decrypted = decryptLeadField(phone, true);
        if (decrypted && decrypted.trim().length > 0) {
          console.log(`[키 사전점검 통과] 샘플 문서 ID 앞자리: ${doc.id.slice(0, 8)}`);
          return;
        }
      } catch (err) {
        console.error(`[키 사전점검 실패] 복호화 오류: ${err instanceof Error ? err.message : String(err)}`);
        process.exit(3);
      }
    }
  }
  console.error("[키 사전점검 실패] enc:v1: 형식의 phone 필드를 가진 문서를 200건 내에서 찾지 못했습니다.");
  process.exit(3);
}

async function countRemaining(db: any, collection: BackfillCollection, page: number): Promise<number> {
  let count = 0, lastDoc: DocumentSnapshot | undefined;
  while (true) {
    let q = db.collection(collection).orderBy(FieldPath.documentId()).limit(page);
    if (lastDoc) q = q.startAfter(lastDoc);
    const snap = await q.get();
    if (snap.empty) break;
    for (const doc of snap.docs) {
      const act = PLAN_MAP[collection](doc.data() as any);
      if (act.kind === "update") count++;
    }
    if (snap.docs.length < page) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }
  return count;
}

async function main() {
  const args = parseBackfillArgs(process.argv.slice(2));
  if (!args.collection) {
    console.error(`[오류] --collection 인자가 필요합니다.\n${USAGE}`);
    process.exit(2);
  }
  const { projectId } = loadCredentials();
  if (args.isApply && args.project !== projectId) {
    console.error(`[오류] --project (${args.project ?? ""}) 값이 서비스 계정 project_id (${projectId})와 일치하지 않습니다.`);
    process.exit(2);
  }

  console.log(`[시작] 컬렉션: ${args.collection} | 모드: ${args.mode.toUpperCase()}`);
  console.log(`[프로젝트 ID] ${projectId}`);

  const { firestore: db } = await import("../server/_core/firestore.js");
  await verifyCryptoKey(db);

  const summary = {
    scanned: 0, candidates: 0, written: 0, skipped: 0, conflicts: 0, errors: 0,
    remainingAfter: null as number | null, mode: args.mode, collection: args.collection, projectId,
  };

  let lastDoc: DocumentSnapshot | undefined, hasMore = true;
  while (hasMore) {
    let query = db.collection(args.collection).orderBy(FieldPath.documentId()).limit(args.page);
    if (lastDoc) query = query.startAfter(lastDoc);
    const snap = await query.get();
    if (snap.empty) break;

    for (const doc of snap.docs) {
      summary.scanned++;
      const action = PLAN_MAP[args.collection](doc.data() as any);
      if (action.kind === "skip") {
        summary.skipped++;
      } else {
        summary.candidates++;
        if (args.isApply) {
          try {
            const updatePayload: Record<string, any> = {};
            for (const [k, v] of Object.entries(action.update)) updatePayload[k] = v === "__DELETE__" ? FieldValue.delete() : v;
            await doc.ref.update(updatePayload, { lastUpdateTime: doc.updateTime });
            summary.written++;
          } catch (err: any) {
            const isPrecondition = err?.code === 9 || err?.code === "FAILED_PRECONDITION" || String(err?.message).includes("FAILED_PRECONDITION");
            if (isPrecondition) summary.conflicts++; else summary.errors++;
          }
        }
      }
      if (shouldStop(summary, args.limit, args.mode)) { hasMore = false; break; }
    }
    if (snap.docs.length < args.page) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }

  if (args.isApply) {
    console.log("[후속 점검] 남은 평문 문서 전수 검사 진행...");
    summary.remainingAfter = await countRemaining(db, args.collection, args.page);
  }

  const reportPath = path.join(os.tmpdir(), `${args.collection}-backfill-${summary.mode}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(summary, null, 2), "utf8");
  console.log(`[완료] 보고서 파일 저장: ${reportPath}`);
  console.log(JSON.stringify(summary, null, 2));

  const exitCode = decideExitCode(summary, args.mode);
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}

main().catch((err: unknown) => {
  console.error("실행 실패:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
