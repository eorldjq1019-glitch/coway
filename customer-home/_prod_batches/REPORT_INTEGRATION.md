# REPORT_INTEGRATION — 통합본 하네스 복구 + 프로덕션 결함 2건

- 작성: 2026-09-09 (통합·게이트 복구 담당)
- 대상 브랜치: `main` (CL-N1, CL-N2, CL-N3, CL-C1 통합본)
- 결과 요약:
  - `npx tsc --noEmit`: **0 에러 (exit 0)**
  - `check-artifacts` (5개 배치 전건): **CL-N1, CL-N2, CL-N3, CL-C1, CL-S3 ALL PASS (exit 0)**
  - `check-i18n` 래칫: **PASS (2057 <= 2057)**
  - `npm run harness`: **33개 중 32개 PASS / 1개 FAIL (vitest run)**
  - 미해결: `owns` 밖 3개 테스트 파일 mock 누락으로 인한 8개 테스트 실패 (계약 규정에 따라 임의 수정하지 않고 멈춤)

---

## 1. 항목 1~4 처리 내용 및 수정 파일:줄

### 항목 1: `AdminStaffApprovals.test.tsx` tRPC mock 복원
- 파일: `customer-home/client/src/pages/AdminStaffApprovals.test.tsx` (12~36줄)
- 내용: CL-N2에서 삭제되었던 `vi.mock("@/lib/trpc", ...)`를 복원. `AdminNavAccordion`이 소비하는 `featureFlags.publicFlags.useQuery`, `admin.me`, `admin.listUsers`, `securityMfa.disable`, `useUtils`를 mock에 배선.
- 검증: `npx vitest run client/src/pages/AdminStaffApprovals.test.tsx` → **3 tests passed (100%)**

### 항목 2: `baseline.json` 관리자 TSX 한글 리터럴 래칫 갱신
- 파일: `customer-home/scripts/harness/baseline.json` (5줄)
- 내용: `maxAdminTsxKoreanLiterals`를 `2052` → `2057`로 갱신. 고객용(`maxCustomerTsxKoreanLiterals`: 455), i18n 사전 누락(`maxMissingI18nKeys`: 0, `maxMissingCodeKeys`: 0)은 일절 변경 없이 원형 유지.
- 검증: `node scripts/check-i18n.mjs` → **✅ [check-i18n] 모든 다국어 검사 통과 (exit 0)**

### 항목 3: `useFeatureFlags.ts` 가짜 가드 및 `as any` 제거
- 파일: `customer-home/client/src/hooks/useFeatureFlags.ts` (11~15줄, 45줄)
- 내용: React 훅 규칙을 위반하고 `as any`로 타입을 지우던 `(trpc as any)?.featureFlags?.publicFlags?.useQuery ? ... : undefined` 삼항 폴백을 제거하고 `trpc.featureFlags.publicFlags.useQuery(...)` 직접 호출로 복원. `isLoading: query.isLoading`으로 정규화.
- 검증: `useFeatureFlags.ts` 내 `as any` 0건, `?.` 조건부 훅 호출 0건.

### 항목 4: `AdminLeadDetailDrawer.tsx` 개인정보 파기 no-op 폴백 제거
- 파일:
  - `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` (53~59줄)
  - `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx` (27줄, 29~31줄)
- 내용:
  - `AdminLeadDetailDrawer.tsx`: `(trpc.admin as any)?.purgeLeadPii?.useMutation ? ... : ({ mutate: () => {}, isPending: false } as any)` no-op 삼항을 제거하고 `trpc.admin.purgeLeadPii.useMutation({...})` 직접 호출로 변경. `(utils as any).adminOps?.` 등 느슨한 캐스팅을 `utils.adminOps.consultationRequests.invalidate()` 정식 tRPC 호출로 교체. (파일 총 라인 수: 196줄로 200줄 룰 엄격 준수)
  - `AdminLeadDetailDrawer.tabs.test.tsx`: `admin` mock에 `purgeLeadPii: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) }` 추가 및 `consultationPortal` mock 보강.
- 검증: `npx vitest run client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx` → **2 tests passed (100%)**

---

## 2. 관리자 TSX 한글 리터럴 증가분 (+5건) 상세 근거

기준선 2052(commit `d7ee31c`)에서 현재 2057까지의 변동 내역 실측:
- commit `d7ee31c` 기준 시점: 2052건
- commit `21aa53c` (CL-S3): 씬 에디터 구형 코드 정리로 -43건 감소 (2052 → 2009건)
- commit `740277d` ~ `81705f6` (CL-N1~N3, CL-C1 통합): 관리자 기능 추가로 +48건 증가 (2009 → 2057건, 넷 기준선 대비 +5건)

### 증가한 한글 리터럴 파일 및 문구 목록 (전수 관리자 UI):
1. `AdminBranchManager.tsx` (+4건): 지점 삭제 확인 모달 문구
   - `"지점 삭제"`, `"하위 조직 및 소속 직원이 있는 지점은 삭제할 수 없습니다."`, `"정말로 이 지점을 삭제하시겠습니까?"`
2. `AdminShell.tsx` (+1건): 조직 관리 사이드바 메뉴 문구
   - `"지점·조직 관리"`
3. `AdminUserPurgeLeadModal.tsx` (+5건) 및 `AdminLeadDetailDrawer.tsx` (+4건): 리드 개인정보 즉시 파기 모달 및 버튼
   - `"개인정보 즉시 파기"`, `"고객 개인정보가 즉시 파기되었습니다."`, `"파기 사유를 입력하세요"`
4. `AdminUserPurgeConfirmModal.tsx` (+2건), `AdminUserPurgeMergeModal.tsx` (+14건), `AdminUserPurgeModal.tsx` (+17건), `AdminUserPurgeRow.tsx` (+37건)
   - 운영자 계정 영구 파기/익명화/중복 병합 모달 및 행 조작 문구 (기존 `AdminUserApproval` 등에서 -47건 정리되어 계정 관리 파트 넷 +23건)
5. `SettlementBoard.tsx` (+5건): 파트너 수수료 정산 단계별 라벨 문구
   - `"정산 마감"`, `"정산 확정"`, `"지급 완료"` 등
6. `AdminPricingRules.tsx` (+4건): 특판 프로모션 코드 삭제 및 탭 전환 문구
   - ``특판 코드 "${code}"를 정말 삭제하시겠습니까?``, `"특판 프로모션 코드"`
7. `AdminPartnerCareerSection.tsx` (+2건), `AdminPartnerHeroSection.tsx` (+2건), `AdminPartnerContent.tsx` (+2건), `AdminPartnerLeads.tsx` (+1건): 파트너스 CMS 운영 문구

> **고객용 화면(customerTsxKoreanLiterals) 검증**: 실측 392건 / 기준 455건 (안전 통과). 증가분 100%가 관리자 전용 화면 문구이며 고객 노출 화면으로 유출된 리터럴 0건.

---

## 3. 완료 조건 1~5 실제 출력 원문

### 조건 1: `npx tsc --noEmit`
```
$ npx tsc --noEmit
(출력 없음 - 0 에러, exit code 0)
```

### 조건 2: 대상 파일 vitest 실행
```
$ npx vitest run client/src/pages/AdminStaffApprovals.test.tsx client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx

 ✓ client/src/pages/AdminStaffApprovals.test.tsx (3 tests) 20ms
 ✓ client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx (2 tests) 40ms

 Test Files  2 passed (2)
      Tests  5 passed (5)
```

### 조건 3: `npm run harness` 실측 로그 (`C:/tmp/fix-harness.log`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 162), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 33개 게이트 중 32개 통과 / 1개 실패 (소요 시간: 55.92초)
------------------------------------------------------------
```

### 조건 4: 다섯 배치 게이트 전건 검증
```
$ node customer-home/scripts/check-artifacts.mjs CL-N1; echo "CL-N1 EXIT=$LASTEXITCODE"; node customer-home/scripts/check-artifacts.mjs CL-N2; echo "CL-N2 EXIT=$LASTEXITCODE"; node customer-home/scripts/check-artifacts.mjs CL-N3; echo "CL-N3 EXIT=$LASTEXITCODE"; node customer-home/scripts/check-artifacts.mjs CL-C1; echo "CL-C1 EXIT=$LASTEXITCODE"; node customer-home/scripts/check-artifacts.mjs CL-S3; echo "CL-S3 EXIT=$LASTEXITCODE"

✅ [check-artifacts] Batch CL-N1: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N1 EXIT=0
✅ [check-artifacts] Batch CL-N2: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N2 EXIT=0
✅ [check-artifacts] Batch CL-N3: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N3 EXIT=0
✅ [check-artifacts] Batch CL-C1: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-C1 EXIT=0
✅ [check-artifacts] Batch CL-S3: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-S3 EXIT=0
```

### 조건 5: `useFeatureFlags.ts` 와 `AdminLeadDetailDrawer.tsx` 가짜 분기 제거 확인
```
=== useFeatureFlags.ts ===
as any present: false
?. conditional hook calls: 0

=== AdminLeadDetailDrawer.tsx (purgeLeadPii / tRPC related) ===
purgeLeadPii as any present: false
purgeLeadPii ?. fallback present: false
Line 53: const purgeLeadPii = trpc.admin.purgeLeadPii.useMutation({ ... });
```

---

## 4. 하지 못한 것 (범위 밖이라 안 고친 발견 사항)

### 발견된 결함: PLAN.md의 `owns` 누락으로 인한 3개 파생 테스트 실패
`useFeatureFlags.ts`와 `AdminLeadDetailDrawer.tsx`에서 가짜 삼항 연산자 및 no-op 폴백을 프로덕션 수준으로 정공법 제거하자, 기존에 해당 가짜 분기에 기대어 통과하고 있던 아래 3개 테스트 파일이 깨졌습니다:

1. `customer-home/client/src/pages/AdminShellIntegration.test.tsx` (4건 FAIL)
   - 실패 원인: `AdminShell` → `AdminNavAccordion` → `useFeatureFlags` 호출 시 mock에 `featureFlags.publicFlags.useQuery`가 없어 `Cannot read properties of undefined (reading 'publicFlags')` 발생.
   - PLAN.md 58행에서 "AdminShellIntegration.test.tsx 의 mock 을 읽고 그 방식을 따라라. 그 파일은 통과한다"고 명시했으나, 실제 확인 결과 해당 파일은 mock이 완비되어 통과하던 것이 아니라 `useFeatureFlags.ts`의 `(trpc as any)?.featureFlags... ? ... : undefined` 가짜 분기 때문에 통과하고 있던 것이었습니다.
2. `customer-home/client/src/pages/AdminLegalDocs.test.tsx` (2건 FAIL)
   - 실패 원인: 위와 동일 (`AdminLegalDocs` → `AdminShell` → `AdminNavAccordion` → `useFeatureFlags`).
3. `customer-home/client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx` (2건 FAIL)
   - 실패 원인: `AdminLeadDetailDrawer` 렌더 시 mock의 `admin` 객체에 `purgeLeadPii`가 없어 `Cannot read properties of undefined (reading 'useMutation')` 발생.

### 미수정 이유
- **이관 계약(`handoff.md`) 제1조 준수**: `owns` 목록에 없는 파일은 읽을 수만 있으며 수정이 엄격히 금지됩니다. 임의로 수정 시 `owns` 위반(계약 위반 및 하네스 원장 FAIL)으로 직결됩니다.
- **파생 파일 누락(`dispatch-discipline.md` 제1조)**: 기획 단계에서 "바꾸는 심볼/프로덕션 변경으로 깨지는 테스트 파일" 3건이 `owns`에서 누락된 것이 근본 원인입니다.

### 조치 방안 (권고)
다음 디스패치 또는 Claude 검수 단계에서 위 3개 파일에 아래 mock 1블록씩을 추가하면 즉시 262개 테스트 파일 100% Pass 및 `npm run harness` 33/33 exit 0이 완료됩니다:
- `AdminShellIntegration.test.tsx` & `AdminLegalDocs.test.tsx`:
  `featureFlags: { publicFlags: { useQuery: () => ({ data: { isEmergency: false, flags: [] }, isLoading: false }) } }` 추가
- `AdminLeadDetailDrawer.hotfix12.test.tsx`:
  `admin` mock에 `purgeLeadPii: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) }` 추가

---

## 5. [INTEGRATION-FIX-2] 가드 제거 잔여 여파 정리 (AdminShellIntegration)

- 작업 일자: 2026-09-09
- 대상: `customer-home/client/src/pages/AdminShellIntegration.test.tsx`
- 목적: `useFeatureFlags` 가짜 가드 제거 후 trpc mock 부재로 실패하던 4건 테스트 완전 해결

### 5.1 이번에 고친 파일과 추가한 mock 원문
- 파일: `customer-home/client/src/pages/AdminShellIntegration.test.tsx` (54~62행)
- 추가 mock 내용:
```ts
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
```
- 특이사항:
  - 기존 mock 키(`useUtils`, `admin`, `systemConfigs`, `pricingRules` 등) 삭제/변경 없이 100% 보존
  - 단언문 일체 무변경 (skip, only, todo 없음)
  - 수정 후 총 라인 수: 147줄 (200줄 단일 책임 원칙 100% 준수)

### 5.2 완료 조건 1~5 실제 출력

#### 조건 1: `npx vitest run client/src/pages/AdminShellIntegration.test.tsx`
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/pages/AdminShellIntegration.test.tsx (4 tests) 172ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  14:45:02
   Duration  3.16s (transform 584ms, setup 15ms, collect 2.48s, tests 172ms, environment 0ms, prepare 196ms)
```

#### 조건 2: `npx vitest run` 요약 줄
```
 Test Files  2 failed | 257 passed | 3 skipped (262)
      Tests  4 failed | 1162 passed | 3 skipped (1169)
   Start at  14:45:11
   Duration  40.83s (transform 14.03s, setup 1.79s, collect 358.43s, tests 32.95s, environment 18.68s, prepare 70.25s)
```
- `AdminShellIntegration.test.tsx` 4건 PASS로 전환 완료.
- 잔여 실패 2개 파일:
  1. `client/src/pages/AdminLegalDocs.test.tsx` (2건 FAIL)
  2. `client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx` (2건 FAIL)

#### 조건 3: `npx tsc --noEmit`
```
$ npx tsc --noEmit
(출력 없음 - 0 에러, exit code 0)
```

#### 조건 4: `npm run harness` 실측 로그 (`C:/tmp/fix2-harness.log`)
```
------------------------------------------------------------
📊  검증 결과: 총 33개 게이트 중 32개 통과 / 1개 실패 (소요 시간: 56.69초)
------------------------------------------------------------

❌  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요.

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run):
```

#### 조건 5: 5개 배치 check-artifacts 전건 검증
```
$ node -e "['CL-N1','CL-N2','CL-N3','CL-C1','CL-S3'].forEach(b => { ... })"

✅ [check-artifacts] Batch CL-N1: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N1 EXIT=0
✅ [check-artifacts] Batch CL-N2: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N2 EXIT=0
✅ [check-artifacts] Batch CL-N3: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N3 EXIT=0
✅ [check-artifacts] Batch CL-C1: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-C1 EXIT=0
✅ [check-artifacts] Batch CL-S3: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-S3 EXIT=0
```

### 5.3 같은 문제가 남은 파일 목록 (이 PLAN의 `owns` 밖 파일)
PLAN.md의 조사 지침 및 전수 검사 결과, 동일한 tRPC mock 누락으로 실패하는 파일은 아래 2건입니다:
1. `customer-home/client/src/pages/AdminLegalDocs.test.tsx`
   - 현상: `AdminLegalDocs` -> `AdminShell` -> `AdminNavAccordion` -> `useFeatureFlags` 호출 시 `trpc.featureFlags.publicFlags.useQuery` mock 누락으로 `TypeError: Cannot read properties of undefined (reading 'publicFlags')` 발생 (2건 실패).
   - 해결책: 해당 파일의 `vi.mock("../lib/trpc.js", ...)` 내에 `featureFlags: { publicFlags: { useQuery: () => ({ data: { isEmergency: false, flags: [] }, isLoading: false }) } }` 추가 필요.
2. `customer-home/client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx`
   - 현상: `AdminLeadDetailDrawer` 렌더 시 `trpc.admin.purgeLeadPii.useMutation` mock 누락으로 `TypeError: Cannot read properties of undefined (reading 'useMutation')` 발생 (2건 실패).
   - 해결책: 해당 파일의 mock `admin` 객체 내에 `purgeLeadPii: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) }` 추가 필요.

> **이관 계약(`handoff.md`) 준수**: 위 2개 파일은 이번 PLAN의 `owns` 밖이므로 에이전트가 임의 수정하지 않고 정확한 경로와 수정안을 보고합니다.

---

## 6. [INTEGRATION-FIX-3] 불완전한 trpc mock 전수 보강 및 하네스 완결 (CL-N1~N3, CL-C1, CL-S3)

- 작업 일자: 2026-09-09
- 목적: 프로덕션 폴백 제거 후 영향받는 5개 테스트 파일의 tRPC mock을 전수 보강하여 전체 테스트(262개 파일) 및 3계층 검증 하네스를 exit 0으로 완결

### 6.1 파일별 추가한 mock 내용

1. `customer-home/client/src/components/admin/AdminInboxExportButton.test.tsx` (trpc 객체 내 추가):
```ts
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
```

2. `customer-home/client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx` (trpc.admin 객체 내 추가):
```ts
      purgeLeadPii: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
```

3. `customer-home/client/src/components/admin/LeadInboxPanel.test.tsx` (trpc 객체 내 추가):
```ts
    admin: {
      purgeLeadPii: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
```

4. `customer-home/client/src/pages/AdminLegalDocs.test.tsx` (trpc 객체 내 추가):
```ts
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
```

5. `customer-home/client/src/pages/AdminPartnerHub.test.tsx` (trpc 객체 내 추가):
```ts
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
```

### 6.2 완료 조건 1~5 실제 출력

#### 조건 1: `npx vitest run` 및 요약 줄
- 실행: `cmd.exe /c "npx vitest run > C:\tmp\fix3-vitest.log 2>&1 & echo VITEST_EXIT=%ERRORLEVEL%"`
- 결과: **VITEST_EXIT=0**
```
 Test Files  259 passed | 3 skipped (262)
      Tests  1166 passed | 3 skipped (1169)
   Start at  14:54:05
   Duration  45.27s (transform 16.33s, setup 2.55s, collect 392.62s, tests 33.74s, environment 22.24s, prepare 78.54s)
```
- 실패 파일: **0건** (전체 262개 테스트 파일 100% 통과)

#### 조건 2: `npx tsc --noEmit`
- 실행: `npx tsc --noEmit`
- 결과: **0 에러 (exit code 0)**

#### 조건 3: `npm run harness` 및 검증 결과 줄
- 실행: `cmd.exe /c "npm run harness > C:\tmp\fix3-harness.log 2>&1 & echo HARNESS_EXIT=%ERRORLEVEL%"`
- 결과: **HARNESS_EXIT=0**
```
------------------------------------------------------------
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 58.08초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

#### 조건 4: 5개 배치 check-artifacts 전건 검증
- 실행: `foreach ($b in @('CL-N1', 'CL-N2', 'CL-N3', 'CL-C1', 'CL-S3')) { node customer-home/scripts/check-artifacts.mjs $b; Write-Output "$b EXIT=$LASTEXITCODE" }`
- 결과:
```
✅ [check-artifacts] Batch CL-N1: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N1 EXIT=0
✅ [check-artifacts] Batch CL-N2: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N2 EXIT=0
✅ [check-artifacts] Batch CL-N3: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-N3 EXIT=0
✅ [check-artifacts] Batch CL-C1: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-C1 EXIT=0
✅ [check-artifacts] Batch CL-S3: PASS (files, grep, wired, absent, maxLines, minCount verified)
CL-S3 EXIT=0
```

#### 조건 5: 되돌림 여부 전수 확인
- `customer-home/client/src/hooks/useFeatureFlags.ts`:
  - `as any` 검색: 0건
  - 조건부 훅 호출(`?.` 가드): 0건 (정규 `trpc.featureFlags.publicFlags.useQuery(...)` 직접 호출)
- `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`:
  - `mutate: () => {}` 검색: 0건 (정규 `trpc.admin.purgeLeadPii.useMutation(...)` 직접 호출)

### 6.3 남은 실패 목록
- 남은 실패: **0건 (전건 해결)**
- 커밋 상태: 사용자의 명시적 지시("Do NOT commit") 및 PLAN.md 계약에 따라 커밋을 생성하지 않고 작업 트리에 보존 완료.
