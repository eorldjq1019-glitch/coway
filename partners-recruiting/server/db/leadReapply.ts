// 전환·파기 한계:
// ⓐ 이 배포 전 파트너 리드는 guard 가 없어 배포 후 30일 동안 병합되지 않는다(옛 리드 조회 쿼리 추가 금지)
// ⓑ 병합된 리드는 목록(customer-home/server/db/partnerLeads.ts:88 createdAt desc 250)에서 위로 올라오지 않는다 — 재신청 알림·이벤트로 알린다
// ⓒ guard·alias 에 consultationId 를 남기지만 고객앱 파기(customer-home/server/db/retentionScope.ts:149-153)는 아직 이 두 컬렉션을 지우지 않는다 — 후속 계약 대상.

import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { toFirestoreDoc } from "./core.js";
import {
  CONSULTATIONS,
  CONSULTATION_EVENTS,
  PARTNER_LEAD_GUARDS,
  PARTNER_LEAD_ALIASES,
} from "../../shared/collections.js";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TWO_MINUTES_MS = 2 * 60 * 1000;

export async function resolvePartnerReapply(
  firestore: Firestore,
  input: {
    idempotencyKey: string;
    phoneHash: string | null;
    referralCode: string | null;
    now: Date;
  }
): Promise<{ leadId: string | null; reapplied: boolean; branchId: string | null }> {
  const aliasDoc = await firestore.collection(PARTNER_LEAD_ALIASES).doc(input.idempotencyKey).get();
  if (aliasDoc.exists) {
    const aliasData = aliasDoc.data() as any;
    return {
      leadId: aliasData?.leadId ?? null,
      reapplied: true,
      branchId: aliasData?.branchId ?? null,
    };
  }

  if (!input.phoneHash) {
    return { leadId: null, reapplied: false, branchId: null };
  }

  const phoneHash = input.phoneHash;
  return await firestore.runTransaction(async (tx) => {
    const aliasRef = firestore.collection(PARTNER_LEAD_ALIASES).doc(input.idempotencyKey);
    const guardRef = firestore.collection(PARTNER_LEAD_GUARDS).doc(phoneHash);

    const txAliasSnap = await tx.get(aliasRef);
    if (txAliasSnap.exists) {
      const data = txAliasSnap.data() as any;
      return { leadId: data?.leadId ?? null, reapplied: true, branchId: data?.branchId ?? null };
    }

    const guardSnap = await tx.get(guardRef);
    if (!guardSnap.exists) {
      tx.create(guardRef, toFirestoreDoc({
        leadId: input.idempotencyKey,
        consultationId: input.idempotencyKey,
        createdAt: input.now,
      }));
      return { leadId: null, reapplied: false, branchId: null };
    }

    const guardData = guardSnap.data() as any;
    if (guardData?.leadId === input.idempotencyKey) {
      return { leadId: null, reapplied: false, branchId: null };
    }

    const guardAgeMs = input.now.getTime() - guardData.createdAt.toMillis();
    if (guardAgeMs < THIRTY_DAYS_MS) {
      const leadRef = firestore.collection(CONSULTATIONS).doc(guardData.leadId);
      const leadSnap = await tx.get(leadRef);
      if (leadSnap.exists) {
        const leadData = leadSnap.data() as any;
        if (leadData?.source === "partner_application" && leadData?.phoneHash === input.phoneHash) {
          const leadId = guardData.leadId;
          tx.update(leadRef, {
            reopenedAt: input.now,
            lastReappliedAt: input.now,
            reopenCount: FieldValue.increment(1),
            reapplyCount: FieldValue.increment(1),
          });
          tx.create(aliasRef, toFirestoreDoc({
            leadId,
            consultationId: leadId,
            branchId: leadData.branchId ?? null,
            referralCode: input.referralCode,
            createdAt: input.now,
          }));
          const eventRef = firestore.collection(CONSULTATION_EVENTS).doc();
          tx.create(eventRef, toFirestoreDoc({
            consultationId: leadId,
            eventType: "reapplied",
            detail: "같은 연락처로 30일 안에 다시 지원했습니다.",
            createdAt: input.now,
          }));
          return { leadId, reapplied: true, branchId: leadData.branchId ?? null };
        }
      } else if (guardAgeMs < TWO_MINUTES_MS) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "같은 연락처의 신청을 처리하는 중입니다. 잠시 후 다시 시도해 주세요.",
        });
      }
    }

    tx.set(guardRef, toFirestoreDoc({
      leadId: input.idempotencyKey,
      consultationId: input.idempotencyKey,
      createdAt: input.now,
    }));
    return { leadId: null, reapplied: false, branchId: null };
  });
}
