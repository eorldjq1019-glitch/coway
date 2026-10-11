import { parseArgs } from "node:util";
import dotenv from "dotenv";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../server/_core/firestore.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

function loadCredentials(): { sa: Record<string, unknown>; projectId: string } | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  let sa: Record<string, unknown> = {};
  try {
    sa = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  const projectId = (typeof sa.project_id === "string" ? sa.project_id : "") || process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "";
  return { sa, projectId };
}

async function main() {
  const { values } = parseArgs({
    options: {
      apply: { type: "boolean", default: false },
      project: { type: "string" },
      help: { type: "boolean", default: false },
    },
  });

  if (values.help) {
    console.log(`
사용법: node --import tsx scripts/cancel-auto-message-jobs.ts [--apply] [--project <project-id>]

설명:
  10-11 사장님 결정에 따라 messageJobs 의 자동 3종 템플릿(thank_you, reminder, no_response) 중
  미발송 상태(scheduled, ready, draft) 문서를 status="cancelled" 로 변경합니다.

옵션:
  --apply               실제 Firestore 에 변경사항을 적용합니다. (기본값: dry-run 모드)
  --project <id>        서비스 계정의 project_id 와 일치하는지 엄격 검증합니다.
  --help                도움말을 출력합니다.
`);
    process.exit(0);
  }

  const credentials = loadCredentials();
  if (values.project && credentials?.projectId !== values.project) {
    console.error(
      `[ERROR] 지정한 project_id (${values.project}) 가 서비스 계정 project_id (${credentials?.projectId}) 와 일치하지 않습니다.`
    );
    process.exit(1);
  }

  console.log(`[INFO] project_id: ${credentials?.projectId || "unknown"}`);
  console.log(`[INFO] Mode: ${values.apply ? "APPLY (실제 반영)" : "DRY-RUN (조회만)"}`);

  const autoKeys = ["thank_you", "reminder", "no_response"];
  const targetStatuses = ["scheduled", "ready", "draft"];

  let lastDoc: FirebaseFirestore.QueryDocumentSnapshot | undefined = undefined;
  let totalScanned = 0;
  let totalMatched = 0;
  let totalCancelled = 0;

  const pageSize = 100;

  while (true) {
    let query = firestore
      .collection("messageJobs")
      .orderBy("__name__")
      .limit(pageSize);

    if (lastDoc) {
      query = query.startAfter(lastDoc);
    }

    const snapshot = await query.get();
    if (snapshot.empty) break;

    for (const doc of snapshot.docs) {
      totalScanned++;
      const data = doc.data();
      const templateKey = data.templateKey;
      const status = data.status;

      if (autoKeys.includes(templateKey) && targetStatuses.includes(status)) {
        totalMatched++;
        console.log(
          `[MATCH] JobId: ${doc.id} | templateKey: ${templateKey} | status: ${status}`
        );

        if (values.apply) {
          const docRef = doc.ref;
          const currentSnap = await docRef.get();
          const currentUpdateTime = currentSnap.updateTime;

          if (
            doc.updateTime &&
            currentUpdateTime &&
            !doc.updateTime.isEqual(currentUpdateTime)
          ) {
            console.warn(`[SKIP] JobId ${doc.id} 이 조회 후 변경되어 충돌 방지를 위해 건너땁니다.`);
            continue;
          }

          await docRef.update({
            status: "cancelled",
            lastError: "자동 발송 중단(2026-10-11 결정)",
            updatedAt: Timestamp.fromDate(new Date()),
          });
          totalCancelled++;
        }
      }
    }

    lastDoc = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.docs.length < pageSize) break;
  }

  console.log("----------------------------------------");
  console.log(`[SUMMARY] 전체 스캔: ${totalScanned} 건`);
  console.log(`[SUMMARY] 대상(자동3종 & 미발송): ${totalMatched} 건`);
  console.log(`[SUMMARY] 취소 처리: ${totalCancelled} 건`);
}

main().catch((err) => {
  console.error("[CRITICAL]", err);
  process.exit(1);
});
