#!/usr/bin/env node
/**
 * replay-degraded-leads.mjs
 *
 * Firestore 하루 읽기 한도 초과 시 degradedLeads 컬렉션에 임시 보관된 상담 신청을
 * 정식 접수 절차(createConsultationCore)로 재처리합니다.
 *
 * 사용법:
 *   node scripts/replay-degraded-leads.mjs --help
 *   node --env-file=.env --env-file=.env.local --import tsx scripts/replay-degraded-leads.mjs --project coway-2026
 *   node --env-file=.env --env-file=.env.local --import tsx scripts/replay-degraded-leads.mjs --project coway-2026 --apply --allow-prod
 */

import { FieldValue } from "firebase-admin/firestore";

const USAGE = `사용법:
  node --env-file=.env --env-file=.env.local --import tsx scripts/replay-degraded-leads.mjs --project <프로젝트ID> [--apply --allow-prod]

옵션:
  --project <id>       필수. 대상 Firebase 프로젝트 ID (예: coway-2026)
  --apply              실제 재처리 및 상태 갱신 실행 (누락 시 미리보기 DRY-RUN)
  --allow-prod         운영 프로젝트에 실제 apply 실행 시 필수 동의 플래그
  -h, --help           사용법 출력
`;

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

function parseArgs() {
  const args = process.argv.slice(2);
  let project;
  let isApply = false;
  let allowProd = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--project") {
      project = args[++i];
    } else if (a === "--apply") {
      isApply = true;
    } else if (a === "--allow-prod") {
      allowProd = true;
    } else {
      console.error(`[오류] 알 수 없는 인자: ${a}\n${USAGE}`);
      process.exit(2);
    }
  }

  if (!project) {
    console.error(`[오류] --project <프로젝트ID>는 필수 인자입니다.\n${USAGE}`);
    process.exit(2);
  }

  if (isApply && !allowProd) {
    console.error(`[오류] --apply 실행 시 안전을 위해 --allow-prod 플래그가 함께 필요합니다.\n${USAGE}`);
    process.exit(2);
  }

  return { project, isApply, allowProd };
}

async function main() {
  const { project, isApply, allowProd } = parseArgs();

  console.log(`[시작] 프로젝트: ${project} | 모드: ${isApply ? "APPLY (실제 재처리)" : "PREVIEW (조회/미리보기만)"}`);

  const { firestore } = await import("../server/_core/firestore.js");
  const { decryptLeadField } = await import("../server/db/leadCrypto.js");
  const { createConsultationCore } = await import("../server/routers/consultations.js");

  const querySnap = await firestore
    .collection("degradedLeads")
    .where("status", "==", "pending")
    .get();

  console.log(`[대기 목록] 대기 중인 임시 보관 신청 건수: ${querySnap.size}`);

  if (querySnap.empty) {
    console.log("[종료] 재처리할 대기 문서가 없습니다.");
    return;
  }

  for (const doc of querySnap.docs) {
    const data = doc.data();
    console.log(` - 문서 ID: ${doc.id} | createdAt: ${data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt || "N/A"}`);
  }

  if (!isApply) {
    console.log(`\n[PREVIEW 종료] 총 ${querySnap.size}건 확인됨. 실제 정식 접수 절차를 밟으려면 --apply --allow-prod 옵션을 추가하십시오.`);
    return;
  }

  console.log(`\n[재처리 시작] 총 ${querySnap.size}건 처리 진행 중...`);

  let successCount = 0;
  let failCount = 0;

  for (const doc of querySnap.docs) {
    const docId = doc.id;
    const data = doc.data();

    try {
      if (!data.payloadEnc) {
        throw new Error("Missing payloadEnc");
      }

      const decryptedJson = decryptLeadField(data.payloadEnc, true);
      const payload = JSON.parse(decryptedJson);

      const replayInput = {
        ...payload,
        idempotencyKey: docId,
        ipHash: data.ipHash ?? payload.ipHash ?? null,
      };

      const result = await createConsultationCore(replayInput);
      const consultationId = result?.id || docId;

      await doc.ref.update({
        status: "replayed",
        replayedAt: FieldValue.serverTimestamp(),
        consultationId: String(consultationId),
      });

      console.log(`[성공] docId: ${docId} -> consultationId: ${consultationId}`);
      successCount++;
    } catch (err) {
      failCount++;
      const rawMsg = err instanceof Error ? err.message : String(err);
      const safeError = rawMsg.slice(0, 200).replace(/[0-9]{3}-?[0-9]{3,4}-?[0-9]{4}/g, "[PHONE_MASKED]");

      console.error(`[실패] docId: ${docId} -> 에러: ${safeError}`);

      await doc.ref.update({
        status: "failed",
        failedAt: FieldValue.serverTimestamp(),
        error: safeError,
      }).catch((uErr) => {
        console.error(`[상태 기록 실패] docId: ${docId}`, uErr);
      });
    }
  }

  console.log(`\n[처리 완료] 성공: ${successCount}건, 실패: ${failCount}건`);
}

main().catch((err) => {
  console.error("[치명적 오류]", err instanceof Error ? err.message : err);
  process.exit(1);
});
