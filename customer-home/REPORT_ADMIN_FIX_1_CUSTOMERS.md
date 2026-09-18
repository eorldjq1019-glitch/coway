# REPORT_ADMIN_FIX_1_CUSTOMERS — 검색바·일괄작업 바 배선 완료 보고

## 1. 개요 및 작업 목적
- 대상: 관리자 고객 DB (`/admin/customers`)
- 문제점:
  1. 상단 `LeadSearchBar`(검색어·상태 필터)가 `AdminCustomerTable`에 연결되지 않고, 표 내부 자체 검색 입력창과 단계 드롭다운이 중복 존재함.
  2. `BulkActionBar`가 선택 경로가 없어 영구 미표시 상태였음.
- 해결:
  1. `AdminCustomerTable`: props(`query`, `stages`, `selectedIds`, `onToggleSelect`) 수신 및 내부 자체 검색 input/state 제거, 헤더 전체선택 및 행별 체크박스 배선.
  2. `AdminCustomers`: `LeadSearchBar`의 `searchQuery`/`searchStatus`를 표의 `query`/`stages`로 전달하고, `selectedLeadIds` 및 선택 토글 핸들러를 표에 연결하여 `BulkActionBar`와 실시간 연동.
  3. `AdminCustomerTable.test.tsx`: (a) 이름 검색 필터링 (b) 단계(stages) 필터링 (c) 행 체크박스 클릭 시 `onToggleSelect(id, true)` 호출 검증 테스트 작성.

---

## 2. 수정 및 생성 파일 목록 (owns 계약 100% 준수)
- `client/src/pages/AdminCustomers.tsx` (150줄, <= 200줄 원칙 준수)
- `client/src/components/admin/AdminCustomerTable.tsx` (190줄, <= 200줄 원칙 준수)
- `client/src/components/admin/AdminCustomerTable.test.tsx` (103줄, 신규 작성)
- `REPORT_ADMIN_FIX_1_CUSTOMERS.md` (본 보고서)

---

## 3. 단위 테스트 결과 (Vitest)
명령: `npx vitest run client/src/components/admin/AdminCustomerTable.test.tsx`
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/AdminCustomerTable.test.tsx (3 tests) 114ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  16:25:39
   Duration  2.66s (transform 91ms, setup 19ms, collect 406ms, tests 114ms, environment 1.44s, prepare 185ms)
```

---

## 4. 하네스 전체 검증 결과 (harness.mjs)
명령: `npm run harness` (종료 코드: 0)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 174개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 914건)
[check-locale-script] 8개 로케일 파일, 총 12712개 키 검사 완료 (위반 0건)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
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
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)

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
📊  검증 결과: 총 36개 게이트 중 36개 통과 / 0개 실패 (소요 시간: 89.19초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
