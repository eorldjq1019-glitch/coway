# REPORT_REF2_ISSUED_CODE

## 1. 개요 및 구현 요약
- **목적**: 파트너스 승인 시 `customer-home`이 지원자 문서의 유입 추천인 코드(`referralCode`)를 새로 발급한 본인 코드로 덮어써 유입 귀속이 유실되던 문제를 외과적으로 해결.
- **핵심 수정**:
  1. `partnerReferrals.ts`: 승인 시 트랜잭션 업데이트에서 `referralCode` 덮어쓰기 제거, `issuedReferralCode: code`만 갱신. 재승인 멱등 검사 시 `issuedReferralCode` 우선 조회. `changeReferralCode`에서 발급 코드 마이그레이션 호출 추가.
  2. `partnerIssuedCodeMigration.ts`: 신규 파일(13줄). 추천 코드 변경 시 `consultationRequests` 컬렉션의 `issuedReferralCode`도 함께 새 코드로 배치 이전.
  3. `AdminPartnerLeads.tsx`: 파트너 토큰 발급 모달 전달 코드에서 `issuedReferralCode` 우선 참조.
  4. `leadFilterUtils.ts`: `LeadFilterInput`에 `issuedReferralCode` 필드 추가 및 `filterLeads` 검색 필드에 반영.
  5. 신규 단위 테스트 3개 작성 (`partnerReferrals.approve.test.ts`, `partnerIssuedCodeMigration.test.ts`, `leadFilterUtils.issued.test.ts`). 기존 테스트 파일은 일체 수정하지 않음.

## 2. 파일 줄 수 검증 (모두 ≤ 200, partnerReferrals.ts ≤ 199)
```
  199 customer-home/server/db/partnerReferrals.ts
   13 customer-home/server/db/partnerIssuedCodeMigration.ts
  140 customer-home/server/db/partnerReferrals.approve.test.ts
   74 customer-home/server/db/partnerIssuedCodeMigration.test.ts
   35 customer-home/client/src/components/admin/partner-leads/leadFilterUtils.issued.test.ts
  193 customer-home/client/src/pages/AdminPartnerLeads.tsx
   47 customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
```

## 3. verify 실행 결과 (1회 포그라운드 실행, Exit Code 0)
명령어:
`cd customer-home && npx tsc --noEmit && npx vitest run server/db/partnerReferrals.approve.test.ts server/db/partnerIssuedCodeMigration.test.ts server/db/partnerReferrals.test.ts server/moduleSurface.test.ts server/partner.auto-code.test.ts client/src/components/admin/partner-leads`

실행 결과:
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/partner-leads/leadFilterUtils.issued.test.ts (4 tests) 5ms
 ✓ server/db/partnerIssuedCodeMigration.test.ts (3 tests) 4ms
 ✓ server/db/partnerReferrals.approve.test.ts (3 tests) 6ms
 ✓ server/db/partnerReferrals.test.ts (2 tests) 6ms
 ✓ server/moduleSurface.test.ts (8 tests) 8ms
stderr | server/partner.auto-code.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/partner.auto-code.test.ts (3 tests) 23ms

 Test Files  6 passed (6)
      Tests  23 passed (23)
   Start at  09:47:55
   Duration  5.06s (transform 2.19s, setup 115ms, collect 8.14s, tests 52ms, environment 2ms, prepare 2.55s)

Exit Code: 0
```

## 4. Git Diff Stat
```
 .../src/components/admin/partner-leads/leadFilterUtils.ts      |  3 ++-
 customer-home/client/src/pages/AdminPartnerLeads.tsx           |  2 +-
 customer-home/server/db/partnerReferrals.ts                    | 10 ++++++----
 3 files changed, 9 insertions(+), 6 deletions(-)
```

## 5. 프로덕션 수정 파일 전체 Git Diff (3개 파일)
```diff
diff --git a/customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts b/customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
index ac481a2..749f7ed 100644
--- a/customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
+++ b/customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
@@ -20,6 +20,7 @@ export type LeadFilterInput = {
   priority: string;
   assigneeName?: string | null;
   referralCode?: string | null;
+  issuedReferralCode?: string | null;
 };
 
 export function filterLeads<T extends LeadFilterInput>(
@@ -32,7 +33,7 @@ export function filterLeads<T extends LeadFilterInput>(
   return leads.filter((lead) => {
     const matchesQuery =
       !normalizedQuery ||
-      [lead.name, lead.phone, lead.assigneeName, lead.referralCode]
+      [lead.name, lead.phone, lead.assigneeName, lead.referralCode, lead.issuedReferralCode]
         .filter(Boolean)
         .join(" ")
         .toLowerCase()
diff --git a/customer-home/client/src/pages/AdminPartnerLeads.tsx b/customer-home/client/src/pages/AdminPartnerLeads.tsx
index 5ef864c..bd8ce4e 100644
--- a/customer-home/client/src/pages/AdminPartnerLeads.tsx
+++ b/customer-home/client/src/pages/AdminPartnerLeads.tsx
@@ -178,7 +178,7 @@ function PartnerLeadsContent() {
               initialPortalLinkSentAt={(detail.data as any)?.lead?.portalLinkSentAt}
               onSentChanged={refresh}
               branchId={(detail.data as any)?.lead?.branchId || (detail.data as any)?.branchId || "main"}
-              code={(detail.data as any)?.lead?.referralCode || (detail.data as any)?.referralCode || "COWAY-PARTNER"}
+              code={(detail.data as any)?.lead?.issuedReferralCode || (detail.data as any)?.lead?.referralCode || (detail.data as any)?.referralCode || "COWAY-PARTNER"}
               partnerName={(detail.data as any)?.lead?.name || (detail.data as any)?.name}
             />
           </div>
diff --git a/customer-home/server/db/partnerReferrals.ts b/customer-home/server/db/partnerReferrals.ts
index ee6d858..d8617d9 100644
--- a/customer-home/server/db/partnerReferrals.ts
+++ b/customer-home/server/db/partnerReferrals.ts
@@ -5,6 +5,7 @@ import { consultationDoc } from "./collections.js";
 import { fromFirestoreDoc, toFirestoreDoc, type ReferralCode } from "./partnerTypes.js";
 import { getCommissionTiers } from "./partnerSettings.js";
 import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
+import { migrateIssuedReferralCode } from "./partnerIssuedCodeMigration.js";
 
 export type { ReferralCode };
 
@@ -33,8 +34,8 @@ export async function approveConsultationAsPartner(consultationId: string): Prom
   const rawOwnerName = typeof consultData.name === "string" ? consultData.name : (typeof consultData.customerName === "string" ? consultData.customerName : "");
   const decryptedName = decryptLeadField(rawOwnerName, false);
   const ownerName = decryptedName ? maskDisplayName(decryptedName) : "";
-  if (consultData.partnerApprovalStatus === "approved" && (consultData.referralCode || consultData.issuedReferralCode)) {
-    const existingCode = String(consultData.referralCode || consultData.issuedReferralCode);
+  if (consultData.partnerApprovalStatus === "approved" && (consultData.issuedReferralCode || consultData.referralCode)) {
+    const existingCode = String(consultData.issuedReferralCode || consultData.referralCode);
     return { success: true, referralCode: existingCode, code: existingCode, branchId: (consultData.branchId as string) || "main", partnerName: ownerName || "파트너" };
   }
 
@@ -53,7 +54,7 @@ export async function approveConsultationAsPartner(consultationId: string): Prom
     const curSnap = await tx.get(consultRef);
     if (!curSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
     const curData = curSnap.data() ?? {};
-    if (curData.partnerApprovalStatus === "approved" && (curData.referralCode || curData.issuedReferralCode)) return;
+    if (curData.partnerApprovalStatus === "approved" && (curData.issuedReferralCode || curData.referralCode)) return;
     const codeSnap = await tx.get(codeRef);
     if (codeSnap.exists) throw new Error("이미 존재하는 추천인 코드입니다.");
 
@@ -63,7 +64,7 @@ export async function approveConsultationAsPartner(consultationId: string): Prom
       partnerName: ownerName || "파트너스", commissionRate, ownerConsultationId: consultationId,
       enabled: true, createdAt: now, branchId,
     }));
-    tx.update(consultRef, { partnerApprovalStatus: "approved", referralCode: code, issuedReferralCode: code, updatedAt: Timestamp.fromDate(now) });
+    tx.update(consultRef, { partnerApprovalStatus: "approved", issuedReferralCode: code, updatedAt: Timestamp.fromDate(now) });
   });
 
   await firestore.collection("consultationEvents").add(toFirestoreDoc({ consultationId, eventType: "partner_approved", detail: `파트너스 승인 완료 (추천인 코드: ${code})`, createdAt: now }));
@@ -148,6 +149,7 @@ export async function changeReferralCode(oldCode: string, newCode: string): Prom
   const batch = firestore.batch();
   for (const doc of usagesSnap.docs) batch.update(doc.ref, { referralCode: trimmedNew });
   for (const doc of consultsSnap.docs) batch.update(doc.ref, { referralCode: trimmedNew });
+  await migrateIssuedReferralCode(batch, trimmedOld, trimmedNew);
 
   if (oldDocRef.id === trimmedOld) {
     batch.set(firestore.collection("referralCodes").doc(trimmedNew), { ...oldDocData, code: trimmedNew });
```
