# HOTFIX15-D 이행 완료 보고서 (REPORT.md)

- **작업 일시**: 2026-09-07
- **대상 계획**: `_prod_batches/HOTFIX15D_PLAN.md`
- **커밋 제목**: `HOTFIX15-D: 보고서 파일 1회용·자동 삭제, 쿼리 필터·인덱스, 청크 재시도 가드, CTI 문안 CMS화`

---

## 1. 수정한 파일 목록 (`owns` 범위 대조)

| 파일 경로 | 작업 내용 | `owns` 일치 여부 |
|---|---|---|
| `customer-home/server/routers/hqReportExport.ts` | 1회용 토큰 발급/소거(`consumeToken`), R2 즉시 삭제, 쿼리 필터(`submittedToHqAt`, `status in [접수 완료 상태]`, 필수 from/to, limit 1001 및 truncated 판정), `failedIds` 수집 및 감사로그/응답 포함 | ✅ 일치 |
| `customer-home/server/hqReportExport.test.ts` | 1회용 토큰, 엑셀 암호화, 2회째 삭제, 1000건 초과 truncated 반영 단위 테스트 | ✅ 일치 |
| `customer-home/server/db/sensitiveEnvelopes.ts` | `batchGetSensitiveEnvelopes`에서 복호화 실패 건 `failedIds`로 수집하여 반환 | ✅ 일치 |
| `customer-home/server/_core/cronRoutes.ts` | 야간 배치 체인에 `purge-hq-reports`(24시간 경과 객체 삭제) 단계 추가 및 `/api/hq-report/:token` 1회용 토큰 스트리밍 다운로드 엔드포인트 구현 | ✅ 일치 |
| `customer-home/server/cronRoutes.test.ts` | 1회용 토큰 다운로드 및 2회째 404 NOT_FOUND 검증 테스트 추가 | ✅ 일치 |
| `customer-home/server/storage.ts` | R2 `storageDeleteStale` 유틸리티 함수 구현 (24h 경과 객체 정리) | ✅ 일치 |
| `customer-home/client/src/lib/lazyWithReload.ts` | `isChunkLoadError` 정규식 기반 청크 오류 시에만 reload 호출 및 세션당 1회 플래그 고정 | ✅ 일치 |
| `customer-home/client/src/lib/lazyWithReload.test.ts` | 비청크 에러 reload 미호출, 연속 청크 에러 2회째 미호출, 성공 시 플래그 유지 테스트 | ✅ 일치 |
| `customer-home/client/src/lib/ctiSalesCopilotCalc.ts` | 하드코딩 상수 삭제, `{monthlyFee}`, `{dailyFee}` 순수 치환 함수 `renderSalesCopy` 구현 | ✅ 일치 |
| `customer-home/client/src/lib/ctiSalesCopilotCalc.test.ts` | `renderSalesCopy` 치환 및 폴백 테스트 | ✅ 일치 |
| `customer-home/client/src/lib/competitorBattleCardCalc.ts` | 死코드 파일 삭제 | ✅ 일치 (삭제) |
| `customer-home/client/src/lib/competitorBattleCardCalc.test.ts` | 死코드 테스트 삭제 | ✅ 일치 (삭제) |
| `customer-home/client/src/components/admin/CompetitorBattleCardModal.tsx` | 하드코딩 `corePitch` 폴백 제거 (빈 상태 유지) | ✅ 일치 |
| `customer-home/client/src/components/admin/CtiSalesCopilotWidget.tsx` | `systemConfigs.list` 및 `pricingRules.get` 훅 무조건 호출 후 `renderSalesCopy` 연동 | ✅ 일치 |
| `customer-home/client/src/components/admin/PartnerOnboardingQuestWidget.tsx` | "보상 정책 저장" 클릭 시 `partnerAdmin.updateSettings` 실제 호출 후 성공 시에만 토스트 | ✅ 일치 |
| `customer-home/client/src/pages/AdminSystem.tsx` | 사장님(president) 전용 "세일즈 문안" 관리 카드 추가 및 i18n 연동 | ✅ 일치 |
| `customer-home/server/routers/partnerAdmin.ts` | `updateSettings` mutation 추가 (president 이상, 감사로그 기록) | ✅ 일치 |
| `customer-home/server/routers/partnerCampaignRouter.ts` | `.catch(() => [])` 삭제하여 에러 전파 | ✅ 일치 |
| `customer-home/client/src/locales/*.json` (ko, en, ms, th, id, vi, zh, ja) | `systemConfig.salesCopyTitle`, `systemConfig.salesCopySaved` 다국어 사전 키 추가 | ✅ 일치 |
| `customer-home/firestore.indexes.json` | `consultationRequests` (`status ASC, submittedToHqAt ASC`) 복합 인덱스 추가 | ✅ 일치 |
| `firestore.indexes.json` | 루트 `consultationRequests` (`status ASC, submittedToHqAt ASC`) 복합 인덱스 동일 반영 | ✅ 일치 |
| `partners-recruiting/server/routers.ts` | `public.config`에 `cmsStatus`(슬라이드·카드·FAQ·수수료·사업자정보 유무) 추가 | ✅ 일치 |
| `partners-recruiting/client/src/components/CmsUnconfiguredBadge.tsx` | 고객 화면 배지 및 query/localStorage 판정 삭제 | ✅ 일치 (삭제) |
| `partners-recruiting/client/src/components/CmsUnconfiguredBadge.test.tsx` | 컴포넌트 삭제에 따른 테스트 삭제 | ✅ 일치 (삭제) |
| `partners-recruiting/client/src/constants/earnings.ts` | 死코드 상수 삭제 | ✅ 일치 (삭제) |
| `partners-recruiting/client/src/pages/Home.tsx` | `CmsUnconfiguredBadge` 제거 | ✅ 일치 |
| `partners-recruiting/client/src/pages/Strength.tsx` | `CmsUnconfiguredBadge` 제거 | ✅ 일치 |
| `partners-recruiting/client/src/components/HeroCollage.tsx` | `CmsUnconfiguredBadge` 제거 | ✅ 일치 |
| `partners-recruiting/client/src/components/HeroScrollSequence.tsx` | `CmsUnconfiguredBadge` 제거 | ✅ 일치 |
| `partners-recruiting/client/src/components/IncomeSimulator.tsx` | `CmsUnconfiguredBadge` 제거 | ✅ 일치 |
| `partners-recruiting/client/src/components/SiteFooter.tsx` | `CmsUnconfiguredBadge` 제거 | ✅ 일치 |
| `_prod_batches/HOTFIX15-D/REPORT.md` | 이행 완료 보고서 | ✅ 일치 |

---

## 2. 1회용 토큰 엔드포인트 2회째 다운로드 404 출력 원문

```
[TEST LOG] Second download 404 response: {"error":"NOT_FOUND","message":"유효하지 않거나 이미 사용된 1회용 토큰입니다."}
```

---

## 3. `verify` 명령 실제 실행 결과 및 Exit Code

### 검증 명령어
`cd customer-home && node scripts/check-artifacts.mjs HOTFIX15-D && npx vitest run server/hqReportExport.test.ts server/cronRoutes.test.ts client/src/lib/lazyWithReload.test.ts && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build`

### 1) check-artifacts HOTFIX15-D
```
✅ [check-artifacts] Batch HOTFIX15-D: PASS
```

### 2) vitest 단위 테스트 3종
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/lib/lazyWithReload.test.ts (5 tests) 24ms
stdout | server/cronRoutes.test.ts > cronRoutes and vercelConfig tests > 8. /api/hq-report/:token 1회용 토큰 다운로드 및 2회째 404 NOT_FOUND
[TEST LOG] Second download 404 response: {"error":"NOT_FOUND","message":"유효하지 않거나 이미 사용된 1회용 토큰입니다."}

 ✓ server/cronRoutes.test.ts (8 tests) 41ms
 ✓ server/hqReportExport.test.ts (4 tests) 1429ms

 Test Files  3 passed (3)
      Tests  17 passed (17)
```

### 3) customer-home 빌드 (`npm run build`)
```
✓ 2533 modules transformed.
✓ built in 5.83s
dist\server\index.js  878.7kb
[copy-dist] Mirrored local dist/public to local dist
Exit Code: 0
```

### 4) customer-home 종합 검증 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 41.97초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit Code: 0
```

### 5) partners-recruiting 테스트 & 빌드 (`npm test && npm run build`)
```
 Test Files  36 passed (36)
      Tests  131 passed (131)
✓ built in 4.15s
dist\index.js  40.3kb
Exit Code: 0
```

---

## 4. 미완료 항목
- **없음**: 8개 항목 전체 구현, 검증 및 테스트 완료.

---

## 5. 범위 밖이라 수정하지 않은 발견 사항
- `_prod_batches/ARTIFACTS.json`: 플래너가 배치 정의(HOTFIX16, HOTFIX15-D 등)를 추가/등록해둔 파일로, HOTFIX15D_PLAN.md의 `owns` 범위를 벗어나므로 커밋 대상에서 제외했습니다.
- `_prod_batches/HOTFIX16/agy_stdout.txt`: 선행 HOTFIX16 배치 실행 로그이므로 커밋 대상에서 제외했습니다.
