import dotenv from "dotenv";
import { planLegacyDelete } from "../server/db/legacyConsultationDeletePlan.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

const USAGE = `사용법: npx tsx scripts/delete-legacy-consultations.ts [--apply --project <프로젝트ID>]`;

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

interface CliArgs {
  isApply: boolean;
  project?: string;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let isApply = false;
  let project: string | undefined;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--apply") {
      isApply = true;
    } else if (a === "--project") {
      project = args[++i];
    } else {
      console.error(`[오류] 알 수 없는 인자: ${a}\n${USAGE}`);
      process.exit(2);
    }
  }

  if (isApply && !project) {
    console.error(`[오류] --apply 플래그는 --project <id>와 반드시 함께 지정해야 합니다.\n${USAGE}`);
    process.exit(2);
  }
  return { isApply, project };
}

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

async function main() {
  const { isApply, project } = parseArgs();
  const { projectId } = loadCredentials();

  if (isApply) {
    if (project !== "coway-2026") {
      console.error(`[오류] --project 값이 'coway-2026'이 아닙니다: ${project ?? ""}`);
      process.exit(2);
    }
    if (project !== projectId) {
      console.error(`[오류] --project (${project}) 값이 서비스 계정 project_id (${projectId})와 일치하지 않습니다.`);
      process.exit(2);
    }
  }

  console.log(`[시작] 모드: ${isApply ? "APPLY (실제 삭제 실행)" : "DRY-RUN (조회만)"}`);
  console.log(`[프로젝트 ID] ${projectId}`);

  const { firestore: db } = await import("../server/_core/firestore.js");
  const targetCollection = "consultations";
  const snap = await db.collection(targetCollection).get();

  console.log(`[조회 완료] 대상 컬렉션 '${targetCollection}' 문서 수: ${snap.size}`);

  const docsInfo = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      createdAt: data.createdAt ? String(data.createdAt) : "N/A",
    };
  });

  for (const doc of docsInfo) {
    console.log(` - ID: ${doc.id} | createdAt: ${doc.createdAt}`);
  }

  if (!isApply) {
    console.log("[DRY-RUN 종료] 실제 삭제를 진행하려면 --apply --project coway-2026 옵션을 사용하십시오.");
    return;
  }

  const ids = snap.docs.map((d) => d.id);
  const plan = planLegacyDelete(ids, 10);
  if (!plan.ok) {
    console.error(`[오류] 삭제 계획 실패: reason=${plan.reason}, count=${plan.count}`);
    process.exit(2);
  }

  console.log(`[삭제 시작] ${plan.ids.length}개 문서 일괄 삭제 중...`);
  const batch = db.batch();
  for (const id of plan.ids) {
    batch.delete(db.collection(targetCollection).doc(id));
  }
  await batch.commit();

  const afterSnap = await db.collection(targetCollection).get();
  console.log(`[완료] 삭제 후 남은 ${targetCollection} 문서 수: ${afterSnap.size}`);
}

main().catch((err) => {
  console.error("[치명적 오류]", err);
  process.exit(1);
});
