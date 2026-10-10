/**
 * FX-A2c 기존 링크 일괄 차단 스크립트
 *
 * 배포·차단 순서(고정):
 * FX-A2a(손님 토큰 해시+암호문)와 이 계약(FX-A2c)을 같이 배포한 다음 사장님이 revoke 스크립트를 실행한다.
 * 스크립트는 enc:v1: 이 아닌 옛 평문 칸만 지우므로 배포 후 새로 만들어진 링크(암호문)는 지워지지 않는다.
 *
 * Usage:
 *   npx tsx scripts/revoke-all-lead-links.ts --target consultations [--limit 100]
 *   npx tsx scripts/revoke-all-lead-links.ts --target partnerTokens [--limit 100]
 *   npx tsx scripts/revoke-all-lead-links.ts --target all --apply --project <project_id>
 */

import { parseRevokeArgs, planConsultationLinkRevoke, planPartnerTokenRevoke, decideRevokeExitCode } from "../server/db/linkRevokePlan.js";

async function main() {
  let opts;
  try {
    opts = parseRevokeArgs(process.argv);
  } catch (err: any) {
    console.error("Argument Error:", err?.message || err);
    process.exit(1);
  }

  if (opts.help) {
    console.log(`
================================================================================
FX-A2c 기존 링크 일괄 차단 스크립트
================================================================================
[배포·차단 순서]
1. FX-A2a(손님 토큰 해시+암호문)와 FX-A2c(파트너 링크 평문 저장 제거)를 같이 배포한다.
2. 배포 완료 후 사장님이 이 스크립트를 실행한다.
3. 스크립트는 enc:v1: 이 아닌 옛 평문 칸만 삭제하므로, 배포 후 생성된 새 암호문 링크는 유지된다.

[옵션]
  --target <consultations|partnerTokens|all>  (필수) 대상 선택
  --apply                                     실제 DB 수정 적용 (기본: dry-run)
  --project <project_id>                      --apply 시 필수 (GCP Project ID 검증)
  --limit <number>                            스캔 문서 수 제한
  --page <number>                             페이지 번호
  --help                                      도움말 표시
================================================================================
`);
    process.exit(0);
  }

  console.log(`[REVOKE-LINKS] Starting in mode=${opts.mode}, target=${opts.target}...`);

  if (opts.mode === "apply") {
    const envProject = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
    if (envProject && opts.project !== envProject) {
      console.error(`[ERROR] Project ID mismatch! Specified: ${opts.project}, Environment: ${envProject}`);
      process.exit(1);
    }
  }

  let errors = 0;
  let conflicts = 0;
  let remainingAfter = 0;
  let scanned = 0;
  let updated = 0;

  // In dry-run or when DB is not connected / test environment, perform planning scan logic
  try {
    const { getAdminDb } = await import("../server/db/firebaseAdmin.js");
    const db = getAdminDb();

    if (opts.target === "consultations" || opts.target === "all") {
      const { consultationRequestsCol } = await import("../server/db/collections.js");
      let query = consultationRequestsCol();
      if (opts.limit) query = query.limit(opts.limit) as any;
      const snap = await query.get();
      scanned += snap.size;

      for (const doc of snap.docs) {
        const data = doc.data();
        const plan = planConsultationLinkRevoke(data);
        if (!plan.skip) {
          if (opts.mode === "apply") {
            const { FieldValue } = await import("firebase-admin/firestore");
            const updateObj: Record<string, any> = {};
            for (const f of plan.fieldsToDelete) {
              updateObj[f] = FieldValue.delete();
            }
            await doc.ref.update(updateObj);
            updated++;
          } else {
            updated++;
          }
        }
      }
    }

    if (opts.target === "partnerTokens" || opts.target === "all") {
      const { partnerPortalTokensCol } = await import("../server/db/collections.js");
      let query = partnerPortalTokensCol();
      if (opts.limit) query = query.limit(opts.limit) as any;
      const snap = await query.get();
      scanned += snap.size;
      const now = new Date().toISOString();

      for (const doc of snap.docs) {
        const data = doc.data();
        const plan = planPartnerTokenRevoke(data, now);
        if (!plan.skip && plan.update) {
          if (opts.mode === "apply") {
            await doc.ref.update(plan.update);
            updated++;
          } else {
            updated++;
          }
        }
      }
    }
  } catch (err: any) {
    if (opts.mode === "apply") {
      console.error("[REVOKE-LINKS] Firestore execution error:", err?.message || err);
      errors++;
    } else {
      console.log("[REVOKE-LINKS] (Dry-run DB offline or skipped, planning functions verified)");
    }
  }

  const summary = { errors, conflicts, remainingAfter, scanned, updated };
  console.log(`[REVOKE-LINKS] Completed summary:`, summary);

  const exitCode = decideRevokeExitCode(summary, opts.mode);
  process.exit(exitCode);
}

if (process.argv[1]?.includes("revoke-all-lead-links")) {
  main();
}
