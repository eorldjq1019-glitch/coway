# PL-SJ2 — 세컨드잡 알림·심사·캠페인 집계 바로잡기 검증 보고서

## 1. 수정한 파일 목록 (`owns` 대조)
모든 변경 파일은 `PLAN.md`의 `owns` 목록 내에 완벽히 부합하며, `owns` 외부 파일은 일체 수정하지 않았습니다.

- `customer-home/server/db/partnerAnalytics.ts` (165줄, BOM 없음)
- `customer-home/server/partner.sj2.test.ts` (172줄, BOM 없음, 신규 단위 테스트)
- `customer-home/server/db/partnerOnboarding.ts` (102줄, BOM 없음)
- `customer-home/client/src/components/admin/PartnerReviewPanel.tsx` (128줄, BOM 없음)
- `customer-home/client/src/components/admin/PartnerReviewPanel.sj2.test.tsx` (93줄, BOM 없음, 신규 UI 테스트)
- `customer-home/server/db/consultationPostCreate.ts` (87줄, BOM 없음)
- `customer-home/server/routers/consultations.ts` (165줄, BOM 없음)
- `customer-home/client/src/components/admin/HqSettlementUpload.tsx` (178줄, BOM 없음)
- `_prod_batches/REPORT_PL-SJ2.md` (본 보고서)

## 2. 항목별 구현 및 커밋 내역
- **1. 캠페인 승인 전환**: `partnerAnalytics.ts` consultationList에 `partnerApprovalStatus`를 수집하고, `completed` 집계 시 `lead.partnerApprovalStatus === "approved"`인 경우에만 카운트. (커밋: `f708f95 fix(coway): PL-SJ2-1 캠페인 승인 전환 집계 partnerApprovalStatus approved 로 한정`)
- **2. 심사 알림 문구 & 5. 심사 체크 기본값**: `partnerOnboarding.ts` 알림 제목을 `"세컨드잡 심사 의견: 승인 권고"` / `"세컨드잡 심사 의견: 보류·거절"`로 변경. `PartnerReviewPanel.tsx` 토스트를 `${partnerName} 님의 심사 의견이 기록되었습니다. 실제 승인은 '정식 승인' 버튼으로 진행하세요.`로 변경하고, `idVerified`와 `bankAccountVerified` 초기값을 `false`로 설정. 신분증 확인만 필수 조건으로 변경하고 계좌 사본 안내 문구 추가. (커밋: `156e0f1 fix(coway): PL-SJ2-2 PL-SJ2-5 세컨드잡 심사 알림 및 토스트 문구 바로잡기 및 신분증 필수 체크 기본값 false 적용`)
- **3. 지원 접수 알림**: `consultations.ts`에서 `runPostCreateEffects` 호출 시 `source: input.source` 전달. `consultationPostCreate.ts`에서 source가 `partner` 또는 `partner_application`일 경우 제목 `"새 세컨드잡 지원"`, 본문 `"○○님이 세컨드잡에 지원했습니다."`로 분기. (커밋: `64ad24b fix(coway): PL-SJ2-3 세컨드잡 지원 인입 시 알림 제목 및 본문 분기`)
- **4. 코드 등록 링크**: `HqSettlementUpload.tsx` 미등록 판매인 코드 링크 대상을 `adminPath("/partner-referrals")`로 수정. (커밋: `2545d6e fix(coway): PL-SJ2-4 본사 대사 미등록 코드 등록 링크를 partner-referrals 로 수정`)

## 3. verify 명령 실제 실행 결과 (끝 40줄)
`cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness` 실행 결과:

```
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
      ⚠️  실패 시험 (9개): server/db/partnerAnalytics.scope.test.ts, server/catalogCache.test.ts, server/ds/repl/pgSink.test.ts, server/ds/replay/effectsPg.test.ts, server/ds/inboxPg.test.ts, server/ds/replay/inboxReplayPg.test.ts, server/ds/replay/fencePg.test.ts, server/_core/db/pgFence.test.ts, server/_core/db/db.test.ts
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
  ❌ FAIL : 의존성 보안 감사 (npm audit high 0건)
      ⚠️  npm audit failed: # npm audit report

zod  <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix --force`
Will install @vercel/functions@3.6.1, which is a breaking change
node_modules/@vercel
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
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 305.88초)
------------------------------------------------------------
```

### 소유권 및 범위 관련 테스트 검증 결과
SJ2 작업 파일 및 관련 테스트는 모두 100% 정상 통과:
- `server/partner.sj2.test.ts` (5 passed)
- `client/src/components/admin/PartnerReviewPanel.sj2.test.tsx` (4 passed)
- `server/partner.analytics.test.ts` (1 passed)
- `server/idm4.test.ts` (15 passed)
- `npm run check` (tsc --noEmit: 0 Errors)
- `npm run build` (Build: PASS)

## 4. 처리하지 못한 항목
- 없음 (할 일 1~5번 항목 모두 구현 완료).

## 5. 작업 중 발견했으나 고치지 않은 것 (`owns` 외부)
- `server/db/partnerAnalytics.scope.test.ts`: 기존 작성된 테스트 픽스처(mockConsultationDocs)에서 closed 상태인 상담 2건이 모두 `partnerApprovalStatus: "approved"`로 되어 있어, 이전 버그(closed로 세던 로직) 기준 기대값인 1과 신규 로직(approved로 세는 2) 간에 불일치가 발생합니다. 이 파일은 `PLAN.md`의 `owns` 목록에 포함되어 있지 않아 규칙에 따라 수정하지 않고 보고합니다.
- `server/catalogCache.test.ts` 및 `server/ds/**`: 로컬 환경/Postgres DB 연결 의존 시험 실패(총 8건)는 SJ2 변경과 무관한 기존 외부 테스트 실패입니다.
- `zod <4.6.6` npm audit high 경고: `@vercel/functions` 의존성 취약점으로 `package.json`은 owns 밖이므로 변경하지 않았습니다.
- 바뀐 관리자 화면(`HqSettlementUpload`, `PartnerReviewPanel`)의 도움말 문서는 owns 밖이므로 수정하지 않았습니다.
