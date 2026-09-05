# M54-B 파트너 포털 정산 유출 차단 + 수수료 실값 연동 완료 보고서

## 1. 개요
- **목적**: 파트너 포털에서 타 파트너 및 지점 전체 정산 데이터 유출 원천 차단, 수수료 50,000원 하드코딩 제거 및 실값/동적 티어 연동.
- **수행 내역**:
  1. `customer-home/server/db/partnerPortal.ts`:
     - 전사 집계 `settlements` 조회 제거.
     - `partnerSettlements` 컬렉션에서 `where("partnerId", "==", partnerId).orderBy("yearMonth", "desc").limit(12)` 쿼리로 격리.
     - `50000`원 및 `* 0.3` 하드코딩 제거 -> `getCommissionTiers()` 및 `DEFAULT_COMMISSION` 상수로 대체.
     - 200줄 단일 책임 원칙 준수 (180줄).
  2. `customer-home/server/db/partnerSettlementExport.ts`:
     - `50000`원 하드코딩 제거 -> `getCommissionTiers()` 및 `DEFAULT_COMMISSION.perUnitKrw` 적용.
  3. `customer-home/shared/commissionDefaults.ts` 신설:
     - `DEFAULT_COMMISSION` (`perUnitKrw: 180000`, `pendingAdvanceRate: 0.3`).
  4. 인덱스 정의:
     - `firestore.indexes.json` 및 `customer-home/firestore.indexes.json`에 `partnerSettlements` 복합 인덱스 (`partnerId` ASC, `yearMonth` DESC) 추가.
  5. UI 정합:
     - `PartnerPortal.tsx` 지점 집계 노출 제거 및 `confirmedAt` 기준 확정 전(추정치) 라벨 적용.

---

## 2. 신규 테스트 되돌림 실패 검증 (Actual Reverted Diff Hunk & Failing Output)

### ① `server/partnerPortal.test.ts` (파트너 정산 격리 및 데이터 유출 차단)
#### Reverted Diff Hunk (partnerId 격리 필터 제거 시):
```diff
diff --git a/customer-home/server/db/partnerPortal.ts b/customer-home/server/db/partnerPortal.ts
--- a/customer-home/server/db/partnerPortal.ts
+++ b/customer-home/server/db/partnerPortal.ts
@@ -108,3 +108,2 @@
     const psSnap = await firestore
       .collection("partnerSettlements")
-      .where("partnerId", "==", partnerId)
       .orderBy("yearMonth", "desc")
```

#### Failing Output:
```text
 FAIL  server/partnerPortal.test.ts > M54-B: Partner Portal isolation and dynamic commission > isolates partner settlements: partner A gets only partner A data with zero leaks from partner B
AssertionError: expected [ { month: '2026-08', …(9) }, …(1) ] to have a length of 1 but got 2

- Expected
+ Received

- 1
+ 2

 ❯ server/partnerPortal.test.ts:92:40
     90| 
     91|     expect(summary.partnerId).toBe("partner_a");
     92|     expect(summary.monthlySettlements).toHaveLength(1);
       |                                        ^
     93|     expect(summary.monthlySettlements[0].month).toBe("2026-08");
     94|     expect(summary.monthlySettlements[0].grossAmount).toBe(180000);
```

---

### ② `server/partnerPortal.test.ts` (동적 수수료 티어 변경 연동)
#### Reverted Diff Hunk (50,000원 하드코딩으로 복귀 시):
```diff
diff --git a/customer-home/server/db/partnerPortal.ts b/customer-home/server/db/partnerPortal.ts
--- a/customer-home/server/db/partnerPortal.ts
+++ b/customer-home/server/db/partnerPortal.ts
@@ -145,3 +145,3 @@
   const matchedTier = sortedTiers.find((t) => contractsCount >= (t.minLeads ?? 0)) ?? sortedTiers[sortedTiers.length - 1];
-  const commissionPerUnit = (matchedTier as { perUnitKrw?: number } | undefined)?.perUnitKrw ?? DEFAULT_COMMISSION.perUnitKrw;
+  const commissionPerUnit = 50000;
```

#### Failing Output:
```text
 FAIL  server/partnerPortal.test.ts > M54-B: Partner Portal isolation and dynamic commission > dynamically recalculates commission when commission tiers change
AssertionError: expected 50000 to be 180000 // Object.is equality

- Expected
+ Received

- 180000
+ 50000

 ❯ server/partnerPortal.test.ts:109:50
    107|   it("dynamically recalculates commission when commission tiers change", async () => {
    108|     const defaultSummary = await getPartnerPortalSummary("partner_a", "CODE_A");
    109|     expect(defaultSummary.stats.commissionTotal).toBe(180000);
       |                                                  ^
    110|     expect(defaultSummary.stats.pendingCommission).toBe(54000);
```

---

### ③ `server/partnerSettlementExport.test.ts` (정산 명세서 동적 수수료 적용)
#### Reverted Diff Hunk:
```diff
diff --git a/customer-home/server/db/partnerSettlementExport.ts b/customer-home/server/db/partnerSettlementExport.ts
--- a/customer-home/server/db/partnerSettlementExport.ts
+++ b/customer-home/server/db/partnerSettlementExport.ts
@@ -58,3 +58,3 @@
-  const defaultCommissionPerUnit = (defaultTier as any)?.perUnitKrw ?? DEFAULT_COMMISSION.perUnitKrw;
+  const defaultCommissionPerUnit = 50000;
```

#### Failing Output:
```text
 FAIL  server/partnerSettlementExport.test.ts > M35b: partnerSettlementExport CSV 정직화 검증 > dynamically adjusts unit commission when commission tiers change
AssertionError: expected '..."CW_PRO","프로파트너","계좌 미등록 계좌 미등록",1,50000\n' to include '250000'
```
