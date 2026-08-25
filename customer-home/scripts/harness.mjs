import path from "path";
import { fileURLToPath } from "url";
import { runStaticGuard } from "./harness/01-static-guard.mjs";
import { runBusinessGuard } from "./harness/02-business-guard.mjs";
import { runLifecycleSimulation } from "./harness/03-lifecycle-simulation.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

async function main() {
  console.log("\n============================================================");
  console.log("🛡️  [COWAY PLATFORM] 100점 마스터 검증 하네스 (True 100-Point Harness)");
  console.log("============================================================\n");

  const start = Date.now();
  const tier1 = await runStaticGuard(baseDir);
  const tier2 = await runBusinessGuard();
  const tier3 = await runLifecycleSimulation();

  const totalScore = tier1.score + tier2.score + tier3.score;
  const maxScore = tier1.maxScore + tier2.maxScore + tier3.maxScore;
  const elapsed = ((Date.now() - start) / 1000).toFixed(2);

  const tiers = [tier1, tier2, tier3];

  for (const t of tiers) {
    const isPass = t.score === t.maxScore;
    const badge = isPass ? "✅ PASS" : "❌ FAIL";
    console.log(`[${badge}] ${t.name} : ${t.score} / ${t.maxScore}점`);
    if (t.errors.length > 0) {
      for (const err of t.errors) {
        console.log(`    ⚠️  ${err}`);
      }
    }
  }

  console.log("\n------------------------------------------------------------");
  console.log(`📊  최종 검증 점수: [ ${totalScore} / ${maxScore}점 ] (소요 시간: ${elapsed}초)`);
  console.log("------------------------------------------------------------\n");

  if (totalScore === maxScore) {
    console.log("🏆  [100점 만점 달성] 모든 정적 빌드, 비즈니스 산식, 실무 E2E 시뮬레이션을 100% 통과했습니다.");
    console.log("🚀  Git Commit & Vercel 프로덕션 배포가 안전하게 승인되었습니다.\n");
    process.exit(0);
  } else {
    console.error(`🚨  [배포 차단] 총점 ${totalScore}점으로 100점 만점에 미달했습니다. 오류를 수정한 후 다시 실행하세요.\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("하네스 실행 중 크래시 발생:", err);
  process.exit(1);
});
