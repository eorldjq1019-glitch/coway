#!/usr/bin/env node
/**
 * replay-degraded-leads.mjs
 * Firestore / Supabase failover_leads 임시 보관 상담 신청 재처리
 */
import { FieldValue } from "firebase-admin/firestore";

const USAGE = `사용법:
  node --env-file=.env --env-file=.env.local --import tsx scripts/replay-degraded-leads.mjs --project <프로젝트ID> [--apply --allow-prod]

옵션:
  --project <id>       필수. 대상 Firebase 프로젝트 ID (예: coway-2026)
  --apply              실제 재처리 및 상태 갱신 실행 (누락 시 미리보기 DRY-RUN)
  --allow-prod         운영 프로젝트에 실제 apply 실행 시 필수 동의 플래그
  -h, --help           사용법 출력`;

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

function parseArgs() {
  const args = process.argv.slice(2);
  let project, isApply = false, allowProd = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--project") project = args[++i];
    else if (a === "--apply") isApply = true;
    else if (a === "--allow-prod") allowProd = true;
    else {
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
  const { project, isApply } = parseArgs();
  console.log(`[시작] 프로젝트: ${project} | 모드: ${isApply ? "APPLY (실제 재처리)" : "PREVIEW (조회/미리보기만)"}`);

  const { firestore } = await import("../server/_core/firestore.js");
  const { isSupabaseConfigured, getSupabaseClient } = await import("../server/_core/supabase.js");
  const { decryptLeadField } = await import("../server/db/leadCrypto.js");
  const { createConsultationCore } = await import("../server/routers/consultations.js");

  const querySnap = await firestore.collection("degradedLeads").where("status", "==", "pending").get();
  const itemsMap = new Map();

  for (const doc of querySnap.docs) {
    const d = doc.data();
    itemsMap.set(doc.id, {
      id: doc.id, payloadEnc: d.payloadEnc, ipHash: d.ipHash, source: d.source,
      inFirestore: true, inSupabase: false, docRef: doc.ref,
    });
  }

  let sbPendingCount = 0;
  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb.from("failover_leads").select("*");
      if (!error && Array.isArray(data)) {
        const pendingRows = data.filter((r) => r.status === "pending").slice(0, 200);
        sbPendingCount = pendingRows.length;
        for (const row of pendingRows) {
          const rowId = String(row.id);
          const existing = itemsMap.get(rowId);
          if (existing) existing.inSupabase = true;
          else {
            itemsMap.set(rowId, {
              id: rowId, payloadEnc: row.payload_enc, ipHash: row.ip_hash, source: row.source,
              inFirestore: false, inSupabase: true, docRef: null,
            });
          }
        }
      }
    } catch (sbErr) {
      console.warn("[경고] Supabase 조회 실패:", sbErr instanceof Error ? sbErr.message : sbErr);
    }
  }

  const items = Array.from(itemsMap.values());
  console.log(`[대기 목록] Firestore pending: ${querySnap.size}건, Supabase pending: ${sbPendingCount}건, 총 고유: ${items.length}건`);
  if (items.length === 0) {
    console.log("[종료] 재처리할 대기 문서가 없습니다.");
    return;
  }
  for (const item of items) {
    const src = item.inFirestore && item.inSupabase ? "Firestore+Supabase" : item.inFirestore ? "Firestore" : "Supabase";
    console.log(` - ID: ${item.id} | 출처: ${src}`);
  }
  if (!isApply) {
    console.log(`\n[PREVIEW 종료] 총 ${items.length}건. 실제 실행 시 --apply --allow-prod 옵션 추가 필요.`);
    return;
  }

  console.log(`\n[재처리 시작] 총 ${items.length}건 처리 진행 중...`);
  let successCount = 0, failCount = 0;

  for (const item of items) {
    const docId = item.id;
    try {
      if (!item.payloadEnc) throw new Error("Missing payloadEnc");
      const decryptedJson = decryptLeadField(item.payloadEnc, true);
      const payload = JSON.parse(decryptedJson);
      const replayInput = { ...payload, idempotencyKey: docId, ipHash: item.ipHash ?? payload.ipHash ?? null };
      const result = await createConsultationCore(replayInput);
      const consultationId = result?.id || docId;

      if (item.docRef) {
        await item.docRef.update({
          status: "replayed", replayedAt: FieldValue.serverTimestamp(), consultationId: String(consultationId),
        });
      }
      if (item.inSupabase && isSupabaseConfigured()) {
        try {
          const sb = getSupabaseClient();
          await sb.from("failover_leads").update(
            { status: "replayed", replayed_at: new Date().toISOString(), consultation_id: String(consultationId) },
            { column: "id", value: docId }
          );
        } catch (e) {
          console.error(`[Supabase 갱신 실패] ${docId}:`, e);
        }
      }
      console.log(`[성공] docId: ${docId} -> consultationId: ${consultationId}`);
      successCount++;
    } catch (err) {
      failCount++;
      const rawMsg = err instanceof Error ? err.message : String(err);
      const safeError = rawMsg.slice(0, 200).replace(/[0-9]{3}-?[0-9]{3,4}-?[0-9]{4}/g, "[PHONE_MASKED]");
      console.error(`[실패] docId: ${docId} -> 에러: ${safeError}`);

      if (item.docRef) {
        await item.docRef.update({
          status: "failed", failedAt: FieldValue.serverTimestamp(), error: safeError,
        }).catch((uErr) => console.error(`[상태 기록 실패] docId: ${docId}`, uErr));
      }
      if (item.inSupabase && isSupabaseConfigured()) {
        try {
          const sb = getSupabaseClient();
          await sb.from("failover_leads").update({ status: "failed", error: safeError }, { column: "id", value: docId });
        } catch (e) {
          console.error(`[Supabase 상태 기록 실패] docId: ${docId}`, e);
        }
      }
    }
  }
  console.log(`\n[처리 완료] 성공: ${successCount}건, 실패: ${failCount}건`);
}

main().catch((err) => {
  console.error("[치명적 오류]", err instanceof Error ? err.message : err);
  process.exit(1);
});
