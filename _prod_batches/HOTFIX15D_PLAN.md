---
intent: HOTFIX15 검수 잔여 — (High) 본사 보고용 xlsx(주민번호 포함)가 R2에 영구 잔존하고 서명 URL이 10분 내 무제한 재사용, (High) 상담 컬렉션 limit(1000) 무필터 스캔으로 초과분 무음 누락, lazyWithReload 무한 새로고침 가능, CTI 문안 이관 미완·{monthlyFee} 미치환, 퀘스트 저장 가짜 성공, CMS 배지 판정이 URL 쿼리 기반, 死코드 잔존. push 전 필수
risk: high
owns:
  - customer-home/server/routers/hqReportExport.ts
  - customer-home/server/hqReportExport.test.ts
  - customer-home/server/db/sensitiveEnvelopes.ts
  - customer-home/server/_core/cronRoutes.ts
  - customer-home/server/cronRoutes.test.ts
  - customer-home/server/storage.ts
  - customer-home/client/src/lib/lazyWithReload.ts
  - customer-home/client/src/lib/lazyWithReload.test.ts
  - customer-home/client/src/lib/ctiSalesCopilotCalc.ts
  - customer-home/client/src/lib/ctiSalesCopilotCalc.test.ts
  - customer-home/client/src/lib/competitorBattleCardCalc.ts
  - customer-home/client/src/lib/competitorBattleCardCalc.test.ts
  - customer-home/client/src/components/admin/CompetitorBattleCardModal.tsx
  - customer-home/client/src/components/admin/CtiSalesCopilotWidget.tsx
  - customer-home/client/src/components/admin/PartnerOnboardingQuestWidget.tsx
  - customer-home/client/src/components/admin/*.test.tsx
  - customer-home/client/src/pages/AdminSystem.tsx
  - customer-home/server/routers/{systemConfig,partnerAdmin,partnerCampaignRouter}.ts
  - customer-home/client/src/locales/*.json
  - customer-home/firestore.indexes.json
  - firestore.indexes.json
  - partners-recruiting/server/routers.ts
  - partners-recruiting/client/src/components/CmsUnconfiguredBadge.tsx
  - partners-recruiting/client/src/components/CmsUnconfiguredBadge.test.tsx
  - partners-recruiting/client/src/constants/earnings.ts
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/pages/Strength.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/IncomeSimulator.tsx
  - partners-recruiting/client/src/components/SiteFooter.tsx
  - _prod_batches/HOTFIX15-D/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX15-D && npx vitest run server/hqReportExport.test.ts server/cronRoutes.test.ts client/src/lib/lazyWithReload.test.ts && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build
attempt: 1
prior_failure:
  - 15-C가 "1회용 URL·다운로드 후 삭제"를 10분 서명 URL만으로 대체했고 삭제 로직을 넣지 않았다. 주민번호 파일의 수명은 명시적으로 검증한다
open:
  - none
---

# HOTFIX15-D — 15 검수 잔여 (2026-09-07, push 전 필수)

## High
1. **보고서 파일 수명**: `hqReportExport.ts:94-95` R2 업로드 후 삭제 없음. 정정: (a) 다운로드는 서명 URL이 아니라 **1회용 토큰 엔드포인트** `GET /api/hq-report/:token`(presidentProcedure 세션 필수, 토큰은 서버 메모리/Firestore `hqReportTokens`에 10분 TTL, 사용 즉시 소거) → 스트리밍 응답 후 **R2 객체 즉시 삭제**. (b) 야간 체인에 `purge-hq-reports` 단계: `hq-reports/` 접두어 객체 중 생성 24시간 경과분 삭제(잔존 방지 2차). 테스트: 2회째 다운로드 404, 다운로드 후 R2 `deleteObject` 호출, 24h 경과 객체 배치 삭제.
2. **무필터 limit(1000)**: `hqReportExport.ts:43` → `where("submittedToHqAt", ">=", from).where("submittedToHqAt", "<=", to)` + `where("status", "in", [접수 완료 상태들])`을 **Firestore 쿼리**로, `from/to` **필수**(optional 제거, 최대 92일 범위). 결과가 1000을 넘으면 `truncated: true`를 응답·다이얼로그·감사로그에 명시. 복합 인덱스(`status ASC, submittedToHqAt ASC`)를 `firestore.indexes.json` 두 파일에 동일 추가 → **클로드가 배포**.
3. 봉투 복호화 실패 `catch { void err }`(`sensitiveEnvelopes.ts:194`) → 실패 건은 `failedIds`로 수집해 응답·감사로그에 포함, 조용히 누락 금지.

## Medium
4. `lazyWithReload.ts:36-49`: `isChunkLoadError(e)`(메시지 `Failed to fetch dynamically imported module|Importing a module script failed|Expected a JavaScript`) **일 때만** reload, 플래그는 **성공 시에도 유지**(세션당 1회 고정). 테스트: 비청크 오류는 reload 미호출, 연속 청크 오류 2회째 미호출.
5. CTI 문안: `ctiSalesCopilotCalc.ts:9-30` 상수 삭제 → `systemConfigs/salesCopy`에서 읽기(`CompetitorBattleCardModal`과 같은 훅, 조건부 훅 호출 금지 — 항상 호출 후 데이터 유무로 분기). `{monthlyFee}`·`{dailyFee}`는 `pricingRules.get`의 값으로 **치환**하는 순수 함수 `renderSalesCopy(template, pricing)` + 테스트. `AdminSystem.tsx`에 "세일즈 문안" 편집 카드(president 이상). `corePitch` 하드코딩 폴백(`CompetitorBattleCardModal.tsx:103`) 삭제 → 빈 상태. `competitorBattleCardCalc.ts`(死코드, 가짜 가격 문구) + 테스트 삭제.
6. `PartnerOnboardingQuestWidget.tsx:113` "보상 정책 저장" → `partnerAdmin.updateSettings` 실제 호출(없으면 추가, president 이상, 감사로그), 성공 응답 후에만 토스트.
7. `partnerCampaignRouter.ts:41,60` `.catch(() => [])` 삭제 → 오류 전파(클라 빈 상태+오류 표시).
8. 파트너스 `CmsUnconfiguredBadge.tsx:5-15`: `?admin=1`·localStorage 판정 삭제 → **관리자 인증이 파트너스에 없으므로** 배지를 고객 화면에서 제거하고, 대신 `public.config`에 `cmsStatus`(슬라이드·카드·FAQ·수수료·사업자정보 유무)를 넣어 **고객용 앱 관리자(`/admin/partner-frontend`)**에서 표시. `constants/earnings.ts` 삭제.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 리터럴 분할·allowlist·env 분기 금지. 커밋 제목 `HOTFIX15-D: 보고서 파일 1회용·자동 삭제, 쿼리 필터·인덱스, 청크 재시도 가드, CTI 문안 CMS화`. REPORT 원문(2회째 다운로드 404 출력 포함).
