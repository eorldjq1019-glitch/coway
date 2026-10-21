import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();
dotenv.config({ path: ".env.local" });

export function isSystemUser(data) {
  if (!data) return false;
  if (data.systemAccount === true) return true;
  if (typeof data.email === "string" && /@[^@\s]+\.local$/i.test(data.email.trim())) return true;
  return false;
}

export async function findSystemAccountOpenIds(firestore) {
  const usersSnap = await firestore.collection("users").get();
  const sysIds = new Set();
  for (const doc of usersSnap.docs) {
    const d = doc.data();
    if (isSystemUser(d)) {
      if (doc.id) sysIds.add(doc.id);
      if (d.openId) sysIds.add(d.openId);
      if (d.id) sysIds.add(d.id);
    }
  }
  return sysIds;
}

export async function planUnassign(firestore, log = console.log) {
  const systemAccountIds = await findSystemAccountOpenIds(firestore);
  const consultSnap = await firestore.collection("consultationRequests").get();
  const candidates = [];

  for (const doc of consultSnap.docs) {
    const data = doc.data() || {};
    const aid = data.assigneeId || data.assignedToUserId;
    if (aid && systemAccountIds.has(aid)) {
      const assignedAt = data.assignedAt || data.createdAt || null;
      candidates.push({
        id: doc.id,
        assigneeId: data.assigneeId ?? null,
        assignedToUserId: data.assignedToUserId ?? null,
        assignedAt,
      });
    }
  }

  log(`[점검 계정 배정 해제 미리보기] 점검 계정에 배정된 상담 수: ${candidates.length}건`);
  for (const c of candidates) {
    const dateStr = c.assignedAt?.toDate ? c.assignedAt.toDate().toISOString() : c.assignedAt ? new Date(c.assignedAt).toISOString() : "미상";
    log(`  - 상담 ID: ${c.id.slice(0, 6)}... | 배정일: ${dateStr}`);
  }
  return { candidates, systemAccountIds: Array.from(systemAccountIds) };
}

export async function executeUnassign(firestore, argv = process.argv, log = console.log) {
  const isApply = argv.includes("--apply");
  const confirmIdx = argv.indexOf("--confirm");
  const confirmArg = confirmIdx !== -1 ? argv[confirmIdx + 1] : null;

  const { candidates } = await planUnassign(firestore, log);
  const targetCount = candidates.length;

  if (!isApply) {
    log(`[안내] dry-run 모드입니다. 쓰기 작업은 0회 실행되었습니다.`);
    log(`실제 적용하려면 '--apply --confirm ${targetCount}' 옵션을 모두 지정해야 합니다.`);
    return { mode: "preview", targetCount, writesCount: 0 };
  }

  if (confirmArg === null || confirmArg === undefined) {
    log(`[거부] --apply 옵션에는 --confirm <건수> 가 필수입니다. (현재 대상: ${targetCount}건)`);
    return { mode: "rejected", reason: "confirm_missing", targetCount, writesCount: 0 };
  }

  const parsedConfirm = parseInt(confirmArg, 10);
  if (isNaN(parsedConfirm) || parsedConfirm !== targetCount) {
    log(`[거부] --confirm 건수(${confirmArg})가 실제 대상 건수(${targetCount})와 일치하지 않아 종료합니다.`);
    return { mode: "rejected", reason: "confirm_mismatch", targetCount, writesCount: 0 };
  }

  let writesCount = 0;
  const now = new Date();
  for (let i = 0; i < candidates.length; i += 200) {
    const chunk = candidates.slice(i, i + 200);
    const batch = firestore.batch();
    for (const item of chunk) {
      const ref = firestore.collection("consultationRequests").doc(item.id);
      batch.update(ref, {
        assigneeId: null,
        assigneeName: null,
        assignedToUserId: null,
        updatedAt: now,
      });
      const auditRef = firestore.collection("auditLogs").doc();
      batch.set(auditRef, {
        actorId: "system-unassign-script",
        action: "consultation.unassign_system_account",
        entityType: "consultation",
        entityId: item.id,
        beforeJson: { assigneeId: item.assigneeId, assignedToUserId: item.assignedToUserId },
        afterJson: { assigneeId: null, assigneeName: null, assignedToUserId: null },
        createdAt: now,
      });
      writesCount++;
    }
    await batch.commit();
  }

  log(`[완료] 점검 계정 배정 해제 완료: ${writesCount}건 반영됨.`);
  return { mode: "apply", targetCount, writesCount };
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
  const res = await executeUnassign(firestore, process.argv);
  if (res.mode === "rejected") process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
