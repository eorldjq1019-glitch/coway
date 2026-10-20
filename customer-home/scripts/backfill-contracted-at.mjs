#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();
dotenv.config({ path: ".env.local" });

export const WON_STAGES = [
  "won",
  "contract_ready",
  "submitted-to-hq",
  "hq-review",
  "contract-sent",
  "install-scheduled",
  "installed",
];

export function isCandidateLead(data) {
  if (!data) return false;
  const stage = data.leadStage || data.status;
  if (!stage || !WON_STAGES.includes(stage)) return false;
  if (data.contractedAt != null && data.contractedAt !== "") return false;
  return true;
}

export async function determineContractedAtValue(leadId, data, firestore) {
  if (data.wonAt) {
    return { value: data.wonAt, reason: "wonAt" };
  }
  if (data.submittedToHqAt) {
    return { value: data.submittedToHqAt, reason: "submittedToHqAt" };
  }
  if (data.hqTransferredAt) {
    return { value: data.hqTransferredAt, reason: "hqTransferredAt" };
  }

  // auditLogs 확인: entityId == leadId, action == "lead.stage_change", afterJson.stage in WON_STAGES
  try {
    const snap = await firestore
      .collection("auditLogs")
      .where("entityId", "==", leadId)
      .where("action", "==", "lead.stage_change")
      .get();

    const matches = [];
    for (const doc of snap.docs) {
      const d = doc.data();
      const stage = d?.afterJson?.stage;
      if (stage && WON_STAGES.includes(stage)) {
        const ts = d.createdAt || d.timestamp;
        if (ts) {
          const date = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
          matches.push({ date, ts });
        }
      }
    }
    if (matches.length > 0) {
      matches.sort((a, b) => a.date.getTime() - b.date.getTime());
      return { value: matches[0].ts, reason: "auditLog" };
    }
  } catch {
    // 감사로그 조회 실패 시 updatedAt 폴백
  }

  const fallback = data.updatedAt || data.createdAt || new Date();
  return { value: fallback, reason: "updatedAt" };
}

export async function planBackfill(firestore, log = console.log) {
  const snap = await firestore.collection("consultationRequests").get();
  const candidates = [];
  const reasonCounts = { wonAt: 0, submittedToHqAt: 0, hqTransferredAt: 0, auditLog: 0, updatedAt: 0 };

  for (const doc of snap.docs) {
    const data = doc.data();
    if (!isCandidateLead(data)) continue;
    const { value, reason } = await determineContractedAtValue(doc.id, data, firestore);
    candidates.push({ id: doc.id, value, reason });
    reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
  }

  log(`[D1A 백필 미리보기] 계약 단계 중 contractedAt 미보유 상담 수: ${candidates.length}건`);
  log(`[근거별 집계] wonAt: ${reasonCounts.wonAt}건, submittedToHqAt: ${reasonCounts.submittedToHqAt}건, hqTransferredAt: ${reasonCounts.hqTransferredAt}건, auditLog: ${reasonCounts.auditLog}건, updatedAt: ${reasonCounts.updatedAt}건`);
  for (const c of candidates.slice(0, 10)) {
    log(`  - 대상: ${c.id.slice(0, 6)}... (근거: ${c.reason})`);
  }
  return { candidates, reasonCounts };
}

export async function executeBackfill(firestore, argv = process.argv, log = console.log) {
  const isApply = argv.includes("--apply");
  const confirmIdx = argv.indexOf("--confirm");
  const confirmArg = confirmIdx !== -1 ? argv[confirmIdx + 1] : null;

  const { candidates, reasonCounts } = await planBackfill(firestore, log);
  const targetCount = candidates.length;

  if (!isApply) {
    log(`[안내] 미리보기 모드입니다. 쓰기 작업은 0회 실행되었습니다.`);
    log(`실제 적용하려면 '--apply --confirm ${targetCount}' 옵션을 모두 지정해야 합니다.`);
    return { mode: "preview", targetCount, reasonCounts, writesCount: 0 };
  }

  if (confirmArg === null || confirmArg === undefined) {
    log(`[거부] --apply 옵션에는 --confirm <건수> 가 필수입니다. (현재 대상: ${targetCount}건)`);
    return { mode: "rejected", reason: "confirm_missing", targetCount, writesCount: 0 };
  }

  const parsedConfirm = parseInt(confirmArg, 10);
  if (isNaN(parsedConfirm) || parsedConfirm !== targetCount) {
    log(`[거부] --confirm 건수(${confirmArg})가 실제 대상 건수(${targetCount})와 일치하지 않아 실행을 거부합니다.`);
    return { mode: "rejected", reason: "confirm_mismatch", targetCount, writesCount: 0 };
  }

  let writesCount = 0;
  for (let i = 0; i < candidates.length; i += 400) {
    const chunk = candidates.slice(i, i + 400);
    const batch = firestore.batch();
    for (const item of chunk) {
      const ref = firestore.collection("consultationRequests").doc(item.id);
      batch.update(ref, { contractedAt: item.value });
      writesCount++;
    }
    await batch.commit();
  }

  const reSnap = await firestore.collection("consultationRequests").get();
  const remaining = reSnap.docs.filter((d) => isCandidateLead(d.data())).length;
  log(`[완료] 백필 쓰기 완료: ${writesCount}건 반영됨. 재조회 미반영 잔여: ${remaining}건`);

  return { mode: "apply", targetCount, reasonCounts, writesCount, remainingCount: remaining };
}

async function main() {
  const { initializeApp, cert, getApps } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawSa) {
    console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 환경변수가 필요합니다.");
    process.exit(1);
  }
  let sa = JSON.parse(rawSa.startsWith("{") ? rawSa : Buffer.from(rawSa, "base64").toString("utf8"));
  if (sa.private_key?.includes("\\n")) sa.private_key = sa.private_key.replace(/\\n/g, "\n");
  if (!getApps().length) initializeApp({ credential: cert(sa) });
  const firestore = getFirestore();
  const res = await executeBackfill(firestore, process.argv);
  if (res.mode === "rejected") process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
