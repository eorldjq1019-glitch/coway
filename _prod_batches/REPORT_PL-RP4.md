# PL-RP4 작업 완료 보고서 (REPORT_PL-RP4)

## 1. 항목별 커밋 해시
- `6fa25b9`: `test(coway): PL-RP4-1 rp4.menuExpand, rp4.partnerNotifications, AdminPartnerHub.rp4 test`
- `cc45ede`: `feat(coway): PL-RP4-2 move partnerHub 8 and insights 1 to MENU_EXPAND_PROCEDURES`
- `3524a3c`: `feat(coway): PL-RP4-3 server notifications isolation and router guards`
- `978d3a4`: `feat(coway): PL-RP4-4 update UI gates in AdminApp, AdminPartnerHub, AdminOpsDashboard`

## 2. 1번 시험의 작업 전 실패 건수 및 작업 후 통과
- **작업 전 실패 (15건 FAIL)**:
  - `server/rp4.partnerNotifications.test.ts`: 5건 실패 (지점 격리 부재 및 branchId 미기록)
  - `client/src/pages/AdminPartnerHub.rp4.test.tsx`: 1건 실패 (agent + partnerHub 켬 조건에서 탭 숨김)
  - `server/rp4.menuExpand.test.ts`: 9건 실패 (서버 메뉴 지도 미이동 및 내부 라우터 가드 차단)
- **작업 후 결과 (전건 통과 PASS)**:
  - `server/rp4.partnerNotifications.test.ts`: 6 passed
  - `client/src/pages/AdminPartnerHub.rp4.test.tsx`: 2 passed
  - `server/rp4.menuExpand.test.ts`: 10 passed
  - 관련 전체 단위/통합 테스트: 전건 PASS (37/37 passed)

## 3. 바꾼 기존 단언 목록 (파일:행 이전 → 이후 이유)
- `customer-home/server/_core/menuGate.test.ts:28`:
  `["insights", "opsDashboard.summary", 2, "RESTRICT"]` → `["insights", "opsDashboard.summary", 2, "EXPAND"]`
  (이유: 사장님 C안에 따라 opsDashboard.summary를 MENU_EXPAND_PROCEDURES로 이동)
- `customer-home/server/_core/menuGate.test.ts:34`:
  `["partnerHub", "partnerAdmin.content", 2, "RESTRICT"]` → `["partnerHub", "partnerAdmin.content", 2, "EXPAND"]`
  (이유: 사장님 C안에 따라 partnerAdmin.content를 MENU_EXPAND_PROCEDURES로 이동)
- `customer-home/server/_core/menuProcedureMap.test.ts:42`:
  HELD_BACK 19개 목록에서 옮긴 9개(`opsDashboard.summary`, `partnerAdmin.campaigns`, `partnerAdmin.content`, `partnerAdmin.notifications`, `partnerAdmin.readNotification`, `partnerAdmin.setCampaignEnabled`, `partnerAdmin.upsertCampaign`, `partnerAdmin.upsertContent`, `partnerCampaign.leaderboard`) 및 `partnerAdmin.updateMessageJob`을 제거
  (이유: 9개는 EXPAND로 전진 배치, updateMessageJob은 대표 전용으로 변경되어 지도 제외)
- `customer-home/server/partnerOps.m4.test.ts:77, 79`:
  `expect(h.notif).toHaveBeenLastCalledWith(["agent", "manager", "admin"])` → `expect(h.notif).toHaveBeenLastCalledWith(["agent", "manager", "admin"], { openId: "president-1", role: "president", branchId: "hq" })`
  `expect(h.notif).toHaveBeenLastCalledWith(["agent", "manager"])` → `expect(h.notif).toHaveBeenLastCalledWith(["agent", "manager"], { openId: "manager-1", role: "manager", branchId: "hq" })`
  (이유: listPartnerAppNotifications가 지점 격리를 위해 두 번째 인자로 user 컨텍스트를 받도록 시그니처 확장)
- `customer-home/server/partnerOps.m4.test.ts:84, 87`:
  `await listPartnerAppNotifications(...)` 호출 시 테스트용 user 객체 전달
  (이유: user 지점 컨텍스트가 없으면 "none"으로 판정되어 빈 배열을 반환하므로 테스트 컨텍스트 주입)
- `customer-home/server/promoLinks.test.ts:550-578`:
  `createCaller` 직접 인스턴스화 → `appRouter.createCaller` 호출로 변경
  (이유: promoLinkRouter 내부의 MANAGER_PLUS 가드를 제거하고 branchScopedProcedure의 메뉴 게이트로 일원화함에 따라 trpc 메뉴 게이트 미들웨어가 동작하는 appRouter 호출로 검증)

## 4. 줄 수 (200줄 엄격 준수)
- `customer-home/server/routers/partnerAdmin.ts`: **195줄** (≤ 200 준수)
- `customer-home/server/db/partnerAnalytics.ts`: **192줄** (≤ 200 준수)
- `customer-home/server/db/partnerOnboarding.ts`: **114줄** (≤ 200 준수)
- `customer-home/shared/menuProcedureMap.ts`: **144줄** (≤ 200 준수)

## 5. 서버 메뉴 지도 프로시저 개수 (전후 대조)
- **MENU_EXPAND_PROCEDURES**: 20개 → **29개** (+9개: opsDashboard.summary, partnerAdmin.campaigns, content, notifications, readNotification, setCampaignEnabled, upsertCampaign, upsertContent, partnerCampaign.leaderboard)
- **MENU_RESTRICT_PROCEDURES**: 67개 → **57개** (-10개: EXPAND로 이동한 9개 + 대표 전용으로 변경되어 지도에서 빠진 partnerAdmin.updateMessageJob)

## 6. verify 실제 출력 원문 (하네스 실행 결과)
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 171), server/db/catalogTypes.ts (205 -> 160), server/db/partnerAnalytics.ts (198 -> 192), server/seedProducts.ts (225 -> 33)
[WARN] 언어별 미번역 (1629개) > 0
[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 333개 파일
[check-admin-contrast] 총 위반 26건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1031건)
[check-locale-script] 8개 로케일 파일, 총 13259개 키 검사 완료 (위반 0건)
ℹ️ [check-css-classes] 기존 위반 75개 줄었음(해결됨)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ✅ PASS : 컬렉션 분류(fs-classify)
  ✅ PASS : 단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)
  ✅ PASS : 트랜잭션 원장(tx-ledger)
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
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 QA 실주행 게이트 (check-admin-qa)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 고객 사이트 화면 품질 (check-public-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 파트너스 사이트 화면 품질 (check-partners-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 팀장·상담원 화면 품질 (check-role-ux)
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)
  ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)

📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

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
```

## 7. 범위 밖이라 수정하지 않은 발견 사항
- `customer-home/scripts/check-admin-help.mjs`: `AdminOpsDashboard.tsx` 및 `AdminPartnerHub.tsx`의 내부 변경으로 인한 `sourceHash` 불일치는 대상 파일(`screens/marketing.ts`, `screens/partners.ts`)이 PLAN.md `owns` 경계 밖이므로 손대지 않고 보존했습니다.
- 레인 실주행 및 QA(`scripts/admin-qa/**`) 스크립트 실행은 PLAN.md 지침에 따라 클로드 검수 영역으로 남겨두었습니다.
