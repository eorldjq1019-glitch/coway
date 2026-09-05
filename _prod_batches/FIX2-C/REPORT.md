# FIX2-C Implementation & Verification Report

## 1. Summary of Changes
- **`shared/legalPlaceholders.ts` & Legal Docs**:
  - Centralized `hasLegalDocPlaceholders` into single module `shared/legalPlaceholders.ts` and imported it in `customer-home/client/src/pages/LegalPage.tsx`, `customer-home/client/src/pages/AdminLegalDocs.tsx`, and `customer-home/server/db/legalDocs.ts`.
  - Added test suite `LegalPage.test.tsx` verifying placeholder presence triggers "준비 중" notice and `<meta name="robots" content="noindex">`.
  - Added test suite `AdminLegalDocs.test.tsx` verifying placeholder presence triggers warning badge and disables the publish button.
  - Verified `server/legalDocs.placeholder.test.ts`.
- **`db/partnerPortal.ts` & `db/partnerSettlements.ts`**:
  - Included `confirmedAt` in `stats` in `getPartnerPortalSummary` by querying per-partner settlement doc `partnerSettlements/{yearMonth}_{partnerId}` or monthly settlement doc.
  - Added test in `customer-home/server/partnerPortal.test.ts` verifying `stats.confirmedAt` is returned.
  - In `partnerSettlements.confirm`, writes inside transaction (`tx.set`) and supports per-partner settlement document creation.
  - In `partnerSettlementRouter.ts`, added `partnerId` to `confirm` mutation input schema.
- **`db/hqSettlement.ts` & `HqSettlementUpload.tsx`**:
  - `MatchHqSettlementResult` in `hqSettlement.ts` now includes `unmapped: HqSettlementRow[]`.
  - In `HqSettlementUpload.tsx`, added `unmapped` tab with a link to `/admin/partners?registerCode=...` for unmapped partner seller codes. Kept file strictly under 200 lines (188 lines).
- **`pricingRules.ts` & `CardCompareWidget.tsx`**:
  - In `pricingRules.ts`, `cardsVerifiedAt` is only bumped when the `cards` array has actually changed compared to the database. Kept file under 200 lines (197 lines).
  - In `CardCompareWidget.tsx`, removed `pointer-events-none` so cards can be selected even if verification notice is shown.
- **`hqIntakeCopy.ts` & `hqStatus.test.ts`**:
  - In `getNextBusinessDay`, fixed cutoff calculation to advance to the next business day (+1 day with weekend/holiday rollover) without adding an erroneous double day.
  - In `server/hqStatus.test.ts`, updated test 2 to assert Thursday 16:00 maps to Friday (`2026-09-04`).
- **`partners-recruiting/client/src/pages/Home.test.tsx`**:
  - Added tests asserting that without `recruitingClaims.evidenceNote`, `data-testid="hero-earnings-banner"` is not rendered; with `evidenceNote`, the banner renders with the note and earnings amount.

---

## 2. Modified Files Checklist (owns check)
- `customer-home/server/db/partnerPortal.ts` (owns: YES, lines: 199 <= 200)
- `customer-home/server/db/partnerSettlements.ts` (owns: YES, lines: 195 <= 200)
- `customer-home/server/db/hqSettlement.ts` (owns: YES, lines: 111 <= 200)
- `customer-home/server/routers/partnerSettlementRouter.ts` (owns: YES, lines: 164 <= 200)
- `customer-home/server/routers/pricingRules.ts` (owns: YES, lines: 197 <= 200)
- `customer-home/server/routers/legal.ts` (owns: YES)
- `customer-home/shared/legalPlaceholders.ts` (owns: YES)
- `customer-home/server/db/legalDocs.ts` (owns: YES)
- `customer-home/client/src/lib/hqIntakeCopy.ts` (owns: YES)
- `customer-home/server/hqStatus.test.ts` (owns: YES)
- `customer-home/server/partnerPortal.test.ts` (owns: YES, lines: 130 <= 200)
- `customer-home/server/legalDocs.placeholder.test.ts` (owns: YES)
- `customer-home/client/src/pages/LegalPage.tsx` (owns: YES)
- `customer-home/client/src/pages/AdminLegalDocs.tsx` (owns: YES)
- `customer-home/client/src/pages/PartnerPortal.tsx` (owns: YES)
- `customer-home/client/src/pages/LegalPage.test.tsx` (owns: YES)
- `customer-home/client/src/pages/AdminLegalDocs.test.tsx` (owns: YES)
- `customer-home/client/src/components/admin/HqSettlementUpload.tsx` (owns: YES, lines: 188 <= 200)
- `customer-home/client/src/components/home/1an/CardCompareWidget.tsx` (owns: YES)
- `partners-recruiting/client/src/pages/Home.test.tsx` (owns: YES)
- `_prod_batches/FIX2-C/REPORT.md` (owns: YES)

---

## 3. TDD Failing Test Outputs (Revert / Red state verification)

### Test 1: `LegalPage.test.tsx` & `AdminLegalDocs.test.tsx`
When `hasLegalDocPlaceholders` in `shared/legalPlaceholders.ts` is temporarily forced to `return false`:
```
 FAIL  client/src/pages/AdminLegalDocs.test.tsx > AdminLegalDocs - Placeholder Guard > 문서에 자리표시자가 존재할 경우 경고 배지가 표시되고 발행 버튼이 비활성화된다
AssertionError: expected '<div data-theme="showroom" class="min…' to contain '자리표시자 잔존'

- Expected: 
"자리표시자 잔존"

+ Received: 
"<div data-theme=\"showroom\" class=\"min-h-screen bg-slate-900 text-slate-100 p-8\"...

 ❯ client/src/pages/AdminLegalDocs.test.tsx:57:18
     55| 
     56|     // 경고 배지 확인
     57|     expect(html).toContain("자리표시자 잔존");
       |                  ^
     58|     expect(html).toContain("공개 시 준비 중 표시 및 개정 불가");

 FAIL  client/src/pages/LegalPage.test.tsx > LegalPage Component - Placeholder Guard > 문서에 자리표시자({{...}})가 존재하면 '준비 중' 안내 및 noindex 메타 태그가 렌더링된다
AssertionError: expected '<div data-theme="showroom" class="min…' to contain '약관 문서를 준비 중입니다.'

 ❯ client/src/pages/LegalPage.test.tsx:54:18
     52| 
     53|     // '준비 중' 문구 표시
     54|     expect(html).toContain("약관 문서를 준비 중입니다.");
       |                  ^
```

### Test 2: `partnerPortal.test.ts` (test 6: `stats.confirmedAt`)
When `confirmedAt` check in `server/db/partnerPortal.ts` is temporarily disabled:
```
 FAIL  server/partnerPortal.test.ts > M11: Partner Portal Token & Security Tests > 6. 정산 확정 문서가 존재할 경우 stats.confirmedAt을 정상 반환
AssertionError: expected undefined to be '2026-09-01T10:00:00.000Z' // Object.is equality

- Expected: 
"2026-09-01T10:00:00.000Z"

+ Received: 
undefined

 ❯ server/partnerPortal.test.ts:126:39
    124| 
    125|     const summary = await getPartnerPortalSummary("partner-test-conf", ...);
    126|     expect(summary.stats.confirmedAt).toBe(confirmedIso);
       |                                       ^
```

### Test 3: `Home.test.tsx` in `partners-recruiting` (`evidenceNote` gating)
When `showEarnings` in `partners-recruiting/client/src/pages/Home.tsx` is temporarily forced to `false`:
```
 FAIL  client/src/pages/Home.test.tsx > Home Page (Portrait Reskin) > recruitingClaims.evidenceNote가 존재하면 heroTopEarning 배너가 정상 렌더링된다
AssertionError: expected null not to be null
 ❯ client/src/pages/Home.test.tsx:107:24
    105|     render(<Home />);
    106|     const banner = document.querySelector('[data-testid="hero-earnings-banner"]');
    107|     expect(banner).not.toBeNull();
       |                        ^
```

### Test 4: `hqStatus.test.ts` (test 2: 16:00 cutoff next business day)
When `getNextBusinessDay` in `client/src/lib/hqIntakeCopy.ts` has the old double-day advance:
```
 FAIL  server/hqStatus.test.ts > server/hqStatus: KST 16시 경계 및 익영업일/공휴일 롤오버 검증 > 2. KST 16:00 경계값 접수 건은 다음 영업일(금요일)로 기산
AssertionError: expected '2026-09-07' to be '2026-09-04' // Object.is equality

Expected: "2026-09-04"
Received: "2026-09-07"

 ❯ server/hqStatus.test.ts:17:29
     15|     const thuAtCutoff = new Date("2026-09-03T07:00:00.000Z");
     16|     const nextDay = getNextBusinessDay(thuAtCutoff);
     17|     expect(ymdKst(nextDay)).toBe("2026-09-04");
       |                             ^
```

---

## 4. Verification Execution
- `node scripts/check-artifacts.mjs FIX2-C`: PASS
- `npm run harness`: PASS (21/21 gates PASS)
- `partners-recruiting`: `npm run check && npm test`: PASS
