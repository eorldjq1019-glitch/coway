import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import dotenv from "dotenv";
import {
  parseBackfillArgs,
  resolveTargetProject,
  runConsentTimeBackfill,
} from "../server/db/consentTimeBackfillPlan.js";

dotenv.config({ quiet: true });
dotenv.config({ path: ".env.local", quiet: true });

const USAGE = `사용법: npx tsx scripts/backfill-consent-timestamps.ts [--apply --project <ID> --confirm <N>] [--limit N] [--page N(1~400, 기본 200)] [--help]
먼저 dry-run 으로 planned 건수를 확인하고 그 숫자를 --confirm 에 넣는다.`;

function loadCredentials(): { saProjectId: string } {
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
  return { saProjectId: typeof sa.project_id === "string" ? sa.project_id : "" };
}

async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(USAGE);
    process.exit(0);
  }

  const parsed = parseBackfillArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(`[오류] ${parsed.error}\n${USAGE}`);
    process.exit(2);
  }
  const { args } = parsed;
  if (args.help) {
    console.log(USAGE);
    process.exit(0);
  }

  console.log(args.apply ? "APPLY" : "DRY-RUN");

  const { saProjectId } = loadCredentials();
  const envProjectId = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const projRes = resolveTargetProject({
    cli: args.project,
    saProjectId,
    envProjectId,
    apply: args.apply,
  });

  if (!projRes.ok) {
    console.error(`[오류] ${projRes.error}`);
    process.exit(2);
  }

  console.log(`[대상 프로젝트] ${projRes.projectId}`);

  const { firestore: db } = await import("../server/_core/firestore.js");
  const result = await runConsentTimeBackfill(db, {
    apply: args.apply,
    confirm: args.confirm,
    limit: args.limit,
    page: args.page,
    log: (s) => console.log(s),
  });

  const reportPath = path.join(
    os.tmpdir(),
    `consent-time-backfill-${projRes.projectId}-${args.apply ? "apply" : "dry-run"}.json`,
  );
  fs.writeFileSync(reportPath, JSON.stringify(result, null, 2), "utf8");
  console.log(`[완료] 보고서 파일 저장: ${reportPath}`);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err: unknown) => {
  console.error("실행 실패:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
