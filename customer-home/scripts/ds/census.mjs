import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertProdProject, DS_PROD_PROJECT_ID } from "./lib/project.mjs";
import { getPlan } from "./census/plan.mjs";
import { runCensus } from "./census/run.mjs";
import { calculateCosts } from "./census/cost.mjs";

// NOTE: 한 컬렉션 그룹(collectionGroup) 개수에는 같은 이름의 최상위 컬렉션이 섞일 수 있음

export function getTodayKst() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export async function executeCensusCli({
  argv = process.argv.slice(2),
  env = process.env,
  baseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
} = {}) {
  const isRun = argv.includes("--run");
  const isDry = argv.includes("--dry") || !isRun;

  if (isRun) {
    assertProdProject({ env });
    const today = getTodayKst();
    const ack = env.DS_CENSUS_OWNER_ACK;
    if (ack !== today) {
      const err = new Error(
        `[census] Operation rejected: DS_CENSUS_OWNER_ACK must be today's KST date (${today}), got "${ack}"`
      );
      err.exitCode = 2;
      throw err;
    }
    // Execution path requires real db which is only executed with owner approval
    const { firestore } = await import("../_core/firestore.js");
    const plan = getPlan({ baseDir });
    const results = await runCensus({ db: firestore, plan });
    const cost = calculateCosts({ plan, censusResults: results, baseDir });
    return { plan, results, cost, isDry: false };
  }

  // Dry run mode: zero db calls
  const plan = getPlan({ baseDir });
  const dryResults = plan.map((p) => ({
    key: p.key,
    collectionName: p.collectionName,
    isGroup: p.isGroup,
    grade: p.grade,
    copy: p.copy,
    totalDocs: 0,
    changedDocs7d: null,
    error: null,
  }));
  const cost = calculateCosts({ plan, censusResults: dryResults, baseDir });

  const gradeCounts = { A: 0, B: 0, C: 0 };
  for (const p of plan) {
    if (gradeCounts[p.grade] !== undefined) gradeCounts[p.grade]++;
  }

  console.log("\n============================================================");
  console.log("📊 [DS2 CENSUS] Dry-Run Plan Summary");
  console.log("============================================================");
  console.log(`Project ID: ${DS_PROD_PROJECT_ID} (Pinned)`);
  console.log(`Total Collections: ${plan.length}`);
  console.log(`Grade Breakdown: A=${gradeCounts.A}, B=${gradeCounts.B}, C=${gradeCounts.C}`);
  console.log(`Unknown Rows: ${cost.unknownRows}`);
  console.log(`Cost Status: ${cost.costSummary}`);
  console.log("============================================================\n");

  return { plan, results: dryResults, cost, isDry: true };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  executeCensusCli().catch((err) => {
    console.error(err.message || err);
    process.exit(err.exitCode || 1);
  });
}
