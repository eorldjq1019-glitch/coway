# PL-RP2 — 직급별 메뉴 권한 2단계(서버 tRPC 차단·허용) 완료 보고

## 1. 수정한 파일 목록 (`owns` 대조)
모든 변경 파일은 PLAN.md 의 `owns` 목록 내에 엄격히 위치하며, 목록 외 파일 수정은 0건입니다.

- `customer-home/shared/menuProcedureMap.ts` (신규, 지도 부록 A 원문 반영)
- `customer-home/server/_core/menuGate.ts` (신규, 게이트 함수 구현)
- `customer-home/server/_core/menuGate.test.ts` (신규, 게이트 단위 테스트)
- `customer-home/server/_core/menuProcedureMap.test.ts` (신규, 지도 무결성/드리프트/기본동등 테스트)
- `customer-home/server/menuGate.router.test.ts` (신규, appRouter 배선 검증 테스트)
- `customer-home/server/_core/trpc.ts` (빌더 4개에 enforceRole 연동)
- `customer-home/shared/roleMenuPerms.ts` (partnerReferrals manager 변경, PRESIDENT_ONLY_MENUS 잠금)
- `customer-home/shared/roleMenuPerms.test.ts` (기본값 및 대표 전용 8메뉴 테스트)
- `customer-home/server/db/roleMenuPerms.test.ts` (기본 권한 및 감사로그 검증)
- `customer-home/server/routers/roleMenuPermsRouter.ts` (대표 전용 8메뉴 save 차단)
- `customer-home/server/routers/roleMenuPermsRouter.test.ts` (BAD_REQUEST 검증 및 get 정규화)
- `customer-home/client/src/pages/AdminRoleMenuPerms.tsx` (대표 전용 8메뉴 잠금 표시 및 비활성화)
- `customer-home/client/src/pages/AdminRoleMenuPerms.test.tsx` (UI 스위치 24개 disabled 및 저장 payload 검증)
- `customer-home/client/src/locales/ko.json` (다국어 키 추가)
- `customer-home/client/src/lib/adminNavGroups.ts` (partnerReferrals manager 변경)
- `customer-home/client/src/lib/adminNavGroups.test.ts` (네비게이션 그룹 순서 및 역할 테스트)
- `customer-home/scripts/check-rbac-parity.mjs` (화면-API 정합성 매핑 갱신)
- `customer-home/client/src/lib/adminHelp/screens/operations.ts` (도움말 소스 해시 및 유의사항 갱신)
- `customer-home/server/admin.approval.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/authMe.infraError.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.routers.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.routers2.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.routers3.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.routers4.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.routers5.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.routers6.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/branch.isolation.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/catalog.concurrency.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/crm.chubby.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/crmList.branch.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/idor.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/leadListMask.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/leadSearch.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/partner.auto-code.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/partner.portal.isolation.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/rbac.tier.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/sec2.branchLeak.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/staffAccountGuards.test.ts` (roleMenuPerms mock 추가)
- `customer-home/server/timeline.test.ts` (roleMenuPerms mock 추가)
- `_prod_batches/REPORT_PL-RP2.md` (본 보고서)

## 2. 지도 개수 및 검토본 현황
- **EXPAND 지도**: 20개
- **RESTRICT 지도**: 104개
- **겹침**: 0개 (시험 1-3 및 시험 1-7 통과)
- **코덱스 r1 에서 제외된 프로시저**:
  - (가) 대표 전용 8메뉴 프로시저 25개 (지도 미포함, 빌더 판정 유지)
  - (나) 지점 검사 없이 지점 데이터를 다루는 3개 (`partnerAdmin.notifications`, `partnerAdmin.readNotification`, `partnerAdmin.updateMessageJob` -> RESTRICT `partnerHub`)
  - (다) 화면 안 직급 가드로 상담원 사용 불가 16개 (RESTRICT 에만 배치)
  - (라) 상담원 등급 68개 (RESTRICT 에 배치)
- **기본값 변화 8개 (`DEFAULT_CHANGE`)**:
  - 사장님 10-23 결정에 따른 추천인 잠금: `partnerAdmin.referralCodes`, `partnerAdmin.referralPerformance`
  - 세컨드잡 운영 전용: `partnerAdmin.leads`, `partnerAdmin.analytics`, `partnerAdmin.advancedAnalytics`, `promoLink.counts`, `promoLink.create`, `promoLink.list`
  - 실제 라우터 수준 신규 차단: `referralCodes`, `referralPerformance`, `leads` 3개 (나머지 5개는 기존 프로시저 내부 가드로 이미 차단되어 있었음)

## 3. 대표 전용 8메뉴 잠금 (A안)
- `overview`, `branches`, `approvals`, `system`, `pricingRules`, `legal`, `marketingConsents`, `auditLogs`
- 현장 3직급에게 설정 불가 (저장 시 BAD_REQUEST 거부 및 쓰기 0회 방어).
- DB에 직접 true로 세팅되어 있더라도 `normalizeGrants` 및 `canAccessMenu`에서 false로 정규화.
- UI: 스위치 24개 `disabled`, "대표 전용" 라벨 8개 및 안내문 표시.

## 4. 운영 시 주의사항
- **반영 지연**: 서버 메모리 인스턴스마다 60초 캐시(저장 처리 인스턴스는 즉시 반영, 타 인스턴스는 최대 1분 내 반영). 열려 있는 클라이언트 화면은 새로고침 필요.
- **화면 안 가드 문제 (RP3 후보)**: 운영 대시보드와 세컨드잡 운영은 화면 컴포넌트 내부에서 팀장 이상(`minRole="manager"`)으로 고정되어 있어 상담원에게 켜도 아직 UI가 열리지 않음 (서버 권한과 일치 상태).
- **드리프트 방지**: 향후 신규 관리자 프로시저 호출 추가 시 `menuProcedureMap.ts` 또는 `menuProcedureMap.test.ts`의 `REVIEWED_UNMAPPED`에 명시해야 드리프트 시험 통과.
- **배포 전 레인 facts 재실행 필요**: 상담원 기본 열람 메뉴가 5개에서 4개로 줄어들었으므로 `check-role-ux` 등 레인 사전 검증 필요.

## 5. Verify 하네스 실행 결과 (`npm run harness`)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 171), server/db/catalogTypes.ts (205 -> 160), server/db/partnerAnalytics.ts (198 -> 174), server/seedProducts.ts (225 -> 33)
[WARN] 언어별 미번역 (1566개) > 0
[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 323개 파일
[check-admin-contrast] 총 위반 26건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1029건)
[check-locale-script] 8개 로케일 파일, 총 13250개 키 검사 완료 (위반 0건)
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
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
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

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 196.07초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- **Exit Code**: 0
