# P-E1 배치 실행 결과 보고서 (REPORT)

> **P-E1: 법·신뢰 정정 (푸터 통일·활동지원금 출처 고지)**
> 플랜: `_prod_batches/COMBINED_PE_M40_PLAN.md` §P-E1
> 검증 명령: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E1` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **공용 푸터 컴포넌트 신설 (`client/src/components/SiteFooter.tsx`, 45줄)**:
   - `개인정보처리방침`(`/privacy`), `이용약관`(`/terms`) 링크 제공 (`VITE_CUSTOMER_SITE_URL` 연동, `Apply.tsx`와 동일).
   - 사업자 표기: `public.config`의 `businessInfo`(`companyName`, `bizNumber`, `address`, `csPhone`) 값이 존재할 때만 사업자 정보 행을 렌더 (`data-testid="footer-biz-info"`).
   - 저작권 표기: `© {companyName || "코웨이 파트너스 지점 운영"}` 적용. 오인 소지가 있는 `"Coway Co.Ltd"` 본사 저작권 문자열 완전 제거.
   - 푸터 장착: `Home.tsx`, `Strength.tsx`, `Apply.tsx`, `PartnerTools.tsx`, `CustomerPortal.tsx` 5개 화면에 공용 `<SiteFooter />` 적용 및 기존 중복 푸터/개별 인라인 링크 제거.

2. **`public.config` 및 스키마 확장**:
   - `server/partnersSchemas.ts`: `recruitingClaimsSchema`(`supportMaxAmount`, `supportCondition`, `asOf`), `businessInfoSchema`(`companyName`, `bizNumber`, `address`, `csPhone`) 선언 및 export.
   - `server/db/settingsConfig.ts`: `getRecruitingClaims()`, `getBusinessInfo()` 도메인 파서 및 헬퍼 함수 구현 (32줄, 200줄 엄격 준수).
   - `server/routers.ts`: `public.config` 프로시저에서 `recruitingClaims`, `businessInfo` 동시 조회 및 응답 확장.

3. **`Strength.tsx` 활동지원금 하드코딩 제거 및 출처 고지**:
   - 4번 특장점 블록에서 하드코딩된 `"300만원"` 문자열 완전 삭제.
   - `recruitingClaims.supportMaxAmount`가 있을 때만 동적 수치 계산(`{(supportMaxAmount / 10000).toLocaleString()}만원의 활동지원금`) 노출.
   - 각주에 `supportCondition`과 `기준: {asOf}`를 항상 표기.
   - `recruitingClaims`가 null/미설정일 경우 `"활동지원금 제도 운영(세부 기준은 상담 시 안내)"` 문구로 자동 폴백.

4. **FAQ 법령·보험 문구 각주 추가 (`Home.tsx`)**:
   - 특수형태근로종사자 산재/고용보험 FAQ(id: `insurance`) 답변 하단에 `"※ 관련 법령 및 코웨이 파트너스 운영 기준에 따름(기준: {asOf})"` 각주 추가.

5. **`index.css` 접근성 복구**:
   - `body { user-select: none; -webkit-user-select: none; }` 및 `input, textarea { user-select: text; }` 규칙을 삭제하여 텍스트 복사/접근성 회복.
   - `.coway-footer` 링크, 구분선, 사업자 정보, 저작권 전용 CSS 스타일 보강.

6. **단위 테스트 추가 및 전건 통과**:
   - `client/src/components/SiteFooter.test.tsx`:
     - `businessInfo` 없을 때 사업자 줄 미렌더 검증.
     - `"Coway Co"` 및 `"Coway Co.Ltd"` 문자열 완전 부재 검증.
     - `businessInfo` 값 제공 시 상호, 사업자번호, 주소 등 행 정상 렌더 및 저작권 상호 반영 검증.
   - `client/src/pages/Strength.test.tsx`:
     - `recruitingClaims`가 null일 때 `"300"` 문자열 완전 부재 검증.
     - `claims` 제공 시 지원금 금액, 지급 조건 및 기준 시점 노출 검증.

---

## 2. 200줄 단일 책임 원칙 준수 확인

- `partners-recruiting/client/src/components/SiteFooter.tsx`: 45줄 (<= 200)
- `partners-recruiting/server/db/settingsConfig.ts`: 32줄 (<= 200)
- `partners-recruiting/client/src/pages/Home.tsx`: 182줄 (<= 200)
- `partners-recruiting/client/src/pages/Strength.tsx`: 135줄 (<= 200)
- `partners-recruiting/client/src/pages/Apply.tsx`: 121줄 (<= 200)
- `partners-recruiting/client/src/pages/PartnerTools.tsx`: 61줄 (<= 200)
- `partners-recruiting/client/src/pages/CustomerPortal.tsx`: 22줄 (<= 200)

---

## 3. 검증 결과 요약

- TypeScript Check (`tsc --noEmit`): 0 Errors (Exit code 0)
- Vitest (`vitest run`): 18 test files passed (60 tests passed, 0 failed)
- Production Build (`vite build && esbuild ...`): 정상 번들링 완료 (dist 생성 확인)
- Artifacts Check (`node scripts/check-artifacts.mjs P-E1`):
  `✅ [check-artifacts] Batch P-E1: PASS (files, grep, wired, absent, maxLines, minCount verified)`
