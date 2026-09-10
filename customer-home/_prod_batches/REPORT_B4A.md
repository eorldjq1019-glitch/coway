# 배치 B4a 실행 보고서 (B4a Completion Report)

> **계약 준수 확인**:
> - `owns` 범위 내 파일만 수정/생성:
>   - `customer-home/client/src/pages/AdminPartnerHub.tsx`
>   - `customer-home/client/src/pages/AdminReferralPerformance.tsx`
>   - `customer-home/client/src/pages/AdminPartnerLeads.tsx`
>   - `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx`
>   - `customer-home/client/src/pages/AdminPartnerHub.test.tsx`
>   - `customer-home/client/src/pages/AdminPartnerLeads.test.tsx`
>   - `customer-home/client/src/pages/AdminReferralPerformance.test.tsx`
>   - `customer-home/_prod_batches/REPORT_B4A.md`
> - `cd customer-home && npm run harness` 실행: **33개 게이트 전건 통과 (Exit Code 0)**
> - "커밋하지 마라" 지침 준수: `git commit` 미실행 (클로드 검수 대기)
> - "push·배포하지 마라" 준수
> - 세컨드브레인 금고 미접근 준수

---

## 1. 수정 및 신규 파일 목록 (`owns` 대조)

| 파일 경로 | 작업 구분 | 주요 수정 내용 및 라인 번호 | 줄 수 (≤200) |
|---|---|---|---|
| `customer-home/client/src/pages/AdminPartnerLeads.tsx` | 수정 | L5 `ROLE_RANK` import, L71 문자열 나열 대신 `ROLE_RANK` 비교(`>= ROLE_RANK.manager(2)`), L167 `isManagerOrAbove` prop 전달 (+1줄) | 195줄 |
| `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx` | 수정 | L30 `isManagerOrAbove?: boolean` prop 추가, L103~L107 승인/거절 버튼 블록 미표시 조건부 래핑 | 155줄 |
| `customer-home/client/src/pages/AdminReferralPerformance.tsx` | 수정 | L5 `ROLE_RANK` import, L20 `trpc.admin.me` 조회 및 `isPresidentOrAbove`(`>= ROLE_RANK.president(4)`), L115~L122 코드 변경 버튼 미표시 래핑 | 193줄 |
| `customer-home/client/src/pages/AdminPartnerHub.tsx` | 수정 | L13~L20 `TABS` 각 항목에 `minRole` 추가, L25 `visibleTabs` 필터링 및 `activeTab` 첫 번째 탭 폴백 / 빈 화면 방지 빈 상태 처리 | 96줄 |
| `customer-home/client/src/pages/AdminPartnerHub.test.tsx` | 수정 | L43 `mockRole` 및 `trpc.admin.me` mock 추가, L139~L163 M4 manager/president 양방향 및 폴백 테스트 추가 | 165줄 |
| `customer-home/client/src/pages/AdminPartnerLeads.test.tsx` | 신규 생성 | M6 agent(미표시), branch_manager(표시), manager(표시) 3개 등급 양방향 테스트 및 마운트 검증 | 167줄 |
| `customer-home/client/src/pages/AdminReferralPerformance.test.tsx` | 신규 생성 | M5 manager(미표시), president(표시), super_admin(표시) 양방향 테스트 | 102줄 |
| `customer-home/_prod_batches/REPORT_B4A.md` | 신규 생성 | B4a 완료 보고서 | - |

---

## 2. 하네스 검증 결과 (Exit Code 0, 33/33 PASS)

실행 명령: `cd customer-home && npm run harness`

```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 162), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 168개 파일
[check-admin-contrast] 총 위반 146건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 906건)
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
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 69.15초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 완료 조건 1~7 출력 원문

### 조건 1. 문자열 나열이 사라졌는가 (0건 검증)

실행 명령:
`git grep -n "userRole === " client/src/pages/AdminPartnerLeads.tsx client/src/pages/AdminReferralPerformance.tsx`

출력:
```text
(exit code 1, 출력 없음 — 0건 확인)
```

Node.js 파일 전수 정밀 카운트:
```text
client/src/pages/AdminPartnerLeads.tsx 0건
client/src/pages/AdminReferralPerformance.tsx 0건
```

`ROLE_RANK` import 및 랭크 비교 줄 인용:
- `client/src/pages/AdminPartnerLeads.tsx`:
  - L5: `import { ROLE_RANK } from "@shared/roles";`
  - L71: `const isManagerOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.manager ?? 2);`
- `client/src/pages/AdminReferralPerformance.tsx`:
  - L5: `import { ROLE_RANK } from "@shared/roles";`
  - L22: `const isPresidentOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.president ?? 4);`
- `client/src/pages/AdminPartnerHub.tsx`:
  - L4: `import { ROLE_RANK } from "@shared/roles";`
  - L26: `const visibleTabs = useMemo(() => TABS.filter((tab) => userRank >= (ROLE_RANK[tab.minRole] ?? 0)), [userRank]);`

---

### 조건 2. M6 양방향 테스트 (agent 미표시 / branch_manager 표시 / manager 표시)

테스트 실행 명령:
`npx vitest run client/src/pages/AdminPartnerLeads.test.tsx --reporter=verbose`

출력 원문:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/pages/AdminPartnerLeads.test.tsx > AdminPartnerLeads & PartnerLeadDetailPanel M6 Permission Tests > 1. M6 agent: 승인/거절 버튼 미표시 (rank 1 < 2)
 ✓ client/src/pages/AdminPartnerLeads.test.tsx > AdminPartnerLeads & PartnerLeadDetailPanel M6 Permission Tests > 2. M6 branch_manager: 승인/거절 버튼 표시 (rank 3 >= 2)
 ✓ client/src/pages/AdminPartnerLeads.test.tsx > AdminPartnerLeads & PartnerLeadDetailPanel M6 Permission Tests > 3. M6 manager: 승인/거절 버튼 표시 (rank 2 >= 2)
 ✓ client/src/pages/AdminPartnerLeads.test.tsx > AdminPartnerLeads & PartnerLeadDetailPanel M6 Permission Tests > 4. AdminPartnerLeads 페이지 정상 마운트 검증

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

---

### 조건 3. M5 양방향 테스트 (manager 미표시 / president 표시)

테스트 실행 명령:
`npx vitest run client/src/pages/AdminReferralPerformance.test.tsx --reporter=verbose`

출력 원문:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/pages/AdminReferralPerformance.test.tsx > AdminReferralPerformance M5 Permission Tests > 1. M5 manager: 추천인 코드 변경 버튼 미표시 (rank 2 < 4)
 ✓ client/src/pages/AdminReferralPerformance.test.tsx > AdminReferralPerformance M5 Permission Tests > 2. M5 president: 추천인 코드 변경 버튼 표시 (rank 4 >= 4)
 ✓ client/src/pages/AdminReferralPerformance.test.tsx > AdminReferralPerformance M5 Permission Tests > 3. M5 super_admin: 추천인 코드 변경 버튼 표시 (rank 5 >= 4)

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

---

### 조건 4. M4 양방향 + 폴백 테스트

테스트 실행 명령:
`npx vitest run client/src/pages/AdminPartnerHub.test.tsx --reporter=verbose`

출력 원문:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/pages/AdminPartnerHub.test.tsx > AdminPartnerHub Shell Mount Test > 1. AdminPartnerHub 렌더 시 AdminShell이 정확히 1회만 마운트된다 (이중 렌더 없음)
 ✓ client/src/pages/AdminPartnerHub.test.tsx > AdminPartnerHub Shell Mount Test > 2. 6개 파트너 Content 컴포넌트는 단독 렌더 시 AdminShell을 0회 렌더한다
 ✓ client/src/pages/AdminPartnerHub.test.tsx > AdminPartnerHub Shell Mount Test > 3. 6개 파트너 Page 컴포넌트는 독립 라우트용으로 AdminShell을 각 1회 렌더한다
 ✓ client/src/pages/AdminPartnerHub.test.tsx > AdminPartnerHub Shell Mount Test > 4. M4: manager 등급은 대표 전용 탭(frontend, settings) 미표시, president는 전 탭 표시
 ✓ client/src/pages/AdminPartnerHub.test.tsx > AdminPartnerHub Shell Mount Test > 5. M4 폴백: 접근 가능한 탭이 없는 경우 빈 화면이 아닌 안내 문구 표시

 Test Files  1 passed (1)
      Tests  5 passed (5)
```

---

### 조건 5. 서버 무변경 검증

실행 명령: `git diff --stat -- customer-home/server/`

출력 원문:
```text
(exit code 0, 변경 파일 0개 — 서버 코드 일체 무변경)
```

---

### 조건 6. 수정한 파일 최종 줄 수 검증 (전부 ≤ 200)

```text
client/src/pages/AdminPartnerHub.tsx: 96 lines (≤200)
client/src/pages/AdminReferralPerformance.tsx: 193 lines (≤200)
client/src/pages/AdminPartnerLeads.tsx: 195 lines (≤200)
client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx: 155 lines (≤200)
client/src/pages/AdminPartnerHub.test.tsx: 165 lines (≤200)
client/src/pages/AdminPartnerLeads.test.tsx: 167 lines (≤200)
client/src/pages/AdminReferralPerformance.test.tsx: 102 lines (≤200)
```

---

### 조건 7. 탭별 등급 표 (6개 탭 전수)

| 탭 id | 라벨 | 부르는 프로시저 (`partnerAdmin.ts`) | 서버 프로시저 요구 등급 | 화면에 건 등급 (`minRole`) | 일치 여부 |
|---|---|---|---|---|---|
| `analytics` | 유입 분석 | `analytics`, `advancedAnalytics` | `firebaseAdminProcedure` (manager 2 이상) | `manager` | 일치 |
| `content` | 콘텐츠 관리 | `content`, `upsertContent` | `firebaseAdminProcedure` (manager 2 이상) | `manager` | 일치 (확인됨) |
| `frontend` | 프론트 편집 | `heroSlides`, `careerCards`, `upsertHeroSlide` 등 | `presidentProcedure` (president 4 이상) | `president` | 일치 |
| `campaigns` | 캠페인 | `campaigns`, `upsertCampaign` | `firebaseAdminProcedure` (manager 2 이상) | `manager` | 일치 (확인됨) |
| `messages` | 자동 발송 | `templates`, `upsertTemplate`, `messageQueue`, `updateMessageJob` | `firebaseAdminProcedure` (manager 2 이상) | `manager` | 일치 (확인됨) |
| `settings` | 채널 설정 | `settings`, `updateSettings` | `presidentProcedure` (president 4 이상) | `president` | 일치 |

- **`setReferralCodeEnabled`(`partnerAdmin.ts:89`, superAdminProcedure) 확인 결과**:
  `AdminReferralPerformance.tsx` 및 프론트엔드 내 **호출 없음 (호출 부재 확인 완료)**.

---

## 4. 추가 보고 및 범위 밖 발견 사항

1. **`AdminPartnerSiteSettings.tsx:103` 오류 문구 미조치**:
   - 403 권한 거절을 네트워크 오류로 안내하는 문구가 `AdminPartnerSiteSettings.tsx:103`에 남아 있습니다.
   - 해당 파일은 `owns` 밖이며 줄 수(193줄) 래칫 위험이 있어 고치지 않았습니다. `AdminPartnerHub`에서 탭 자체를 숨겼으므로 부적격 등급 사용자는 해당 화면에 접근하지 않습니다.
2. **`AdminAuth.tsx` `minRole` 유니온 타입에 `branch_manager` 부재**:
   - `AdminAuth.tsx:69`의 `minRole` 타입이 `"agent" | "manager" | "president" | "super_admin"`으로 정의되어 있어 `branch_manager`가 유니온에 없습니다.
   - `AdminAuth.tsx`는 `owns` 밖이므로 수정하지 않고 사실로 보고합니다.
3. **하지 못한 것**:
   - 없음 (계획서의 모든 요구사항 M6, M5, M4, 단위/통합 테스트 전건 구현 및 하네스 100% 통과 완수).
