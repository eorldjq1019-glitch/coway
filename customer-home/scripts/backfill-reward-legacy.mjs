import path from "node:path";
import { fileURLToPath } from "node:url";

export function parseArgs(argv = []) {
  let isApply = false;
  let confirmCount;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--apply") {
      isApply = true;
    } else if (arg === "--confirm" && i + 1 < argv.length) {
      confirmCount = Number.parseInt(argv[++i], 10);
    }
  }

  return { isApply, confirmCount };
}

export async function queryTargetLeads(firestore) {
  const targets = [];
  const statusCounts = { approved: 0, confirmed: 0, paid: 0 };
  const statuses = ["approved", "confirmed", "paid"];

  for (const status of statuses) {
    const snap = await firestore
      .collection("consultationRequests")
      .where("rewardStatus", "==", status)
      .get();

    for (const doc of snap.docs) {
      const data = doc.data() || {};
      if (!data.rewardPricingMode) {
        statusCounts[status]++;
        targets.push({
          id: doc.id,
          maskedId: doc.id.slice(0, 6) + (doc.id.length > 6 ? "..." : ""),
          rewardStatus: status,
        });
      }
    }
  }

  return { targets, statusCounts, totalCount: targets.length };
}

export async function applyBackfill(firestore, targets, log = console.log) {
  const chunkSize = 400;
  let updatedCount = 0;

  for (let i = 0; i < targets.length; i += chunkSize) {
    const chunk = targets.slice(i, i + chunkSize);
    const batch = firestore.batch();
    for (const item of chunk) {
      const ref = firestore.collection("consultationRequests").doc(item.id);
      batch.update(ref, { rewardPricingMode: "legacy" });
    }
    await batch.commit();
    updatedCount += chunk.length;
    log(`[백필 진행] ${updatedCount}/${targets.length}건 반영 완료`);
  }

  return updatedCount;
}

export async function runBackfill({ firestore, argv = [], log = console.log }) {
  const { isApply, confirmCount } = parseArgs(argv);
  const { targets, statusCounts, totalCount } = await queryTargetLeads(firestore);

  log(`[미리보기] 대상 건수: 총 ${totalCount}건 (approved: ${statusCounts.approved}, confirmed: ${statusCounts.confirmed}, paid: ${statusCounts.paid})`);

  if (!isApply) {
    const sampleIds = targets.slice(0, 10).map((t) => t.maskedId).join(", ");
    log(`대상 목록 샘플 (ID 앞 6자): ${sampleIds}${targets.length > 10 ? "..." : ""}`);
    log("실제 반영하려면 --apply --confirm <건수> 옵션을 사용하세요.");
    return { mode: "preview", statusCounts, totalCount, writes: 0 };
  }

  if (confirmCount === undefined || Number.isNaN(confirmCount) || confirmCount !== totalCount) {
    throw new Error(`확인 건수 불일치: 실제 대상 ${totalCount}건 != 입력 ${confirmCount}건`);
  }

  const updatedCount = await applyBackfill(firestore, targets, log);
  const recheck = await queryTargetLeads(firestore);
  log(`[백필 완료] 쓰기 후 재조회 잔여 건수: ${recheck.totalCount}건`);

  return {
    mode: "apply",
    updatedCount,
    remainingCount: recheck.totalCount,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  console.log("운영 환경 직접 실행이 금지되어 있습니다. 시험 환경에서만 실행하세요.");
  process.exit(1);
}
