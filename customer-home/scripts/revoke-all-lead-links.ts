/**
 * FX-A2c — 기존 링크 일괄 차단 스크립트
 *
 * 배포·차단 순서(고정):
 * FX-A2a(손님 토큰 해시+암호문)와 FX-A2c 계약을 같이 배포한 다음 사장님이 revoke 스크립트를 실행한다.
 * 스크립트는 enc:v1: 이 아닌 옛 평문 칸만 지우므로 배포 후 새로 만들어진 링크(암호문)는 지워지지 않는다.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import dotenv from "dotenv";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { parseRevokeArgs, decideRevokeExitCode } from "../server/db/linkRevokePlan.js";
import { runLinkRevoke } from "../server/db/linkRevokeRunner.js";

dotenv.config();
dotenv.config({ path: ".env.local" });

const USAGE = `사용법: npx tsx scripts/revoke-all-lead-links.ts --target <consultations|partnerTokens|all> [--apply --project <프로젝트ID>] [--limit N] [--page N]

배포·차단 순서(고정):
FX-A2a(손님 토큰 해시+암호문)와 FX-A2c 계약을 같이 배포한 다음 사장님이 revoke 스크립트를 실행한다.
스크립트는 enc:v1: 이 아닌 옛 평문 칸만 지우므로 배포 후 새로 만들어진 링크(암호문)는 지워지지 않는다.`;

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
  const projectId =
    (typeof sa.project_id === "string" ? sa.project_id : "") ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    "";
  if (!projectId) {
    console.error("자격증명 없음: project_id 확인 불가");
    process.exit(2);
  }
  return { sa, projectId };
}

async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(USAGE);
    process.exit(0);
  }

  const opts = parseRevokeArgs(process.argv);
  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }

  const { projectId } = loadCredentials();
  if (opts.mode === "apply" && opts.project !== projectId) {
    console.error(`[오류] --project (${opts.project ?? ""}) 값이 서비스 계정 project_id (${projectId})와 일치하지 않습니다.`);
    process.exit(2);
  }

  console.log(`[시작] 대상: ${opts.target} | 모드: ${opts.mode.toUpperCase()} | 프로젝트 ID: ${projectId}`);

  const { firestore: db } = await import("../server/_core/firestore.js");

  const summary = await runLinkRevoke(db, opts, { FieldValue, FieldPath });

  const reportPath = path.join(os.tmpdir(), `revoke-lead-links-${opts.mode}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(summary, null, 2), "utf8");
  console.log(`[완료] 보고서 파일 저장: ${reportPath}`);
  console.log(JSON.stringify(summary, null, 2));

  const exitCode = decideRevokeExitCode(summary, opts.mode);
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}

main().catch((err) => {
  console.error("치명적 오류 발생:", err);
  process.exit(1);
});
