---
intent: 사장님 지시(2026-09-07 "플랜 합칠 수 있는 건 합쳐놔") — 미투입 배치 6개(17-B·18-A·18-B·19-B·19-C·20-B)를 앱 단위로 3+1로 묶어 agy 왕복을 줄인다. 원문 항목은 각 플랜 파일의 절을 그대로 따르고, 이 문서는 묶음·순서·owns·verify·커밋 제목만 확정한다
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - 15-D·17-A가 20분 타임아웃으로 커밋 전 중단됐다. 묶음이 커진 만큼 각 배치는 항목 순서대로 구현하며 **항목 하나 끝날 때마다 `_prod_batches/<ID>/PROGRESS.md`에 체크**하고, 타임아웃 재투입 시 거기서 이어간다
  - 19-A가 손으로 만든 testbed.html을 "실제 스크린샷"으로 제출했다. 목업 HTML 스크린샷은 계약 위반이다
open:
  - none
---

# 통합 플랜 2026-09-07 — 묶음 3+1

> `status:` 이 문서가 투입 단위의 진실원. `HOTFIX17_18_REMAINING_GAPS_PLAN.md`의 17-B·18-A·18-B, `HOTFIX19_CONSENT_UX_PLAN.md`의 19-B·19-C는 **단독 투입하지 않고** 아래 묶음으로만 투입한다(원문 항목·숫자는 그 파일의 절을 그대로 따른다).

## 공통 규칙(모든 묶음)
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지(갱신은 허용). 리터럴 분할·allowlist·env 분기·`.catch(() => [])` 오류 위장·테스트 편의용 런타임 우회(헤더·쿼리) 금지 — 단, 테스트에서 인증·DB 모듈을 `vi.mock`으로 대체하는 것은 허용. 8로케일 실번역. UI는 375px 기준 + 실제 앱(vite preview + Playwright chrome) 스크린샷만 — 목업 HTML 금지. 200줄 초과 파일은 분리. 항목마다 `PROGRESS.md` 체크. REPORT는 명령 출력 원문 + 공통 보안 체크리스트(common-security.md §1~9) 표.

## 순서
1. **P1**(partners) — 16-E 종료 후 본 트리 → 2. **C1**(customer-home) — 20-A 종료 후 워크트리 → 3. **C2**(customer-home) — C1 뒤 같은 워크트리 → 4. **X1**(양 앱) — P1·C2 종료 후 본 트리(워크트리 커밋 cherry-pick 후).

---
## P1 = HOTFIX19-B + HOTFIX18-B(항목 1·3·4·5) — 파트너스 동의·남용 방지·가짜값·i18n·CMS 알림
항목 원문: `HOTFIX19_CONSENT_UX_PLAN.md` §19-B 전부 / `HOTFIX17_18_REMAINING_GAPS_PLAN.md` §18-B의 1(허니팟·레이트리밋·멱등키 문서ID), 3(check-fake-fallback 공용화 + IncomeSimulator 5만원 폴백·가짜 성장 그래프·asOf 하드코딩·도달 불가 문구·대비), 4(파트너스 i18n 게이트; 고객앱 `/plan/:token` 번역은 C1로), 5(CMS 미입력 야간 알림 — partners 서버 측만; `AdminCallCenter` 데모 메뉴는 C1로).
**허용**: 16-C~16-E가 만든 히어로·지갑 파일은 §18-B-3의 IncomeSimulator·Strength 범위에서만 수정. 사진·이미지 신규 생성 금지.
**owns**: `partners-recruiting/client/src/components/{ConsentAccordion,ConsentAccordion.test,IncomeSimulator,IncomeSimulator.test}.tsx`, `partners-recruiting/client/src/pages/{Apply,LeadSurvey,CampaignLanding,Strength}.tsx`, `partners-recruiting/client/src/pages/*.test.tsx`, `partners-recruiting/client/src/lib/**`, `partners-recruiting/client/src/index.css`, `partners-recruiting/server/**`, `partners-recruiting/shared/**`, `partners-recruiting/package.json`, `customer-home/scripts/check-fake-fallback.mjs`, `customer-home/scripts/check-i18n.mjs`, `_prod_batches/P1/**`
**verify**: `cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P1 && npm test && npm run build && cd ../customer-home && npm run harness`
**커밋 제목**: `P1: 파트너스 동의 아코디언·마케팅/야간 동의, 허니팟·멱등, 가짜값 게이트 공용화, i18n 게이트, CMS 미입력 알림`

## C1 = HOTFIX19-C + HOTFIX18-A + HOTFIX18-B(항목 4 고객앱분·5 데모 메뉴·6) — 고객앱 관리자 마케팅 페이지·노출/헤더/관측·i18n·복원 리허설
항목 원문: `HOTFIX19_CONSENT_UX_PLAN.md` §19-C 전부 / `HOTFIX17_18_REMAINING_GAPS_PLAN.md` §18-A 1~6 전부 / §18-B의 4(`SharedPlanPage`·`PartnerPortal` t() 적용 + check-i18n 고객 경로 분리 래칫), 5(`AdminCallCenter` "(데모)" 피처플래그), 6(백업 복원 리허설 `workflow_dispatch` — 실행 로그 첨부).
**선행 조건(굵게)**: **19-A 커밋(83c3770) 위에서 작업**(워크트리 hotfix19a). `firestore.indexes.json` 사본 삭제(§18-A-5)와 §19-C의 인덱스 추가는 **루트 파일 한 벌**에만 — 삭제 후 추가.
**허용**: `vercel.json` 헤더 추가는 기존 값 유지 + 추가만. Sentry DSN 미설정 시 기동 실패 금지(경고만).
**owns**: `customer-home/server/routers/{marketingConsents}.ts`, `customer-home/server/routers.ts`, `customer-home/server/_core/**`, `customer-home/server/db/retention.ts`, `customer-home/server/firebaseToken.ts`, `customer-home/server/**/*.test.ts`, `customer-home/scripts/{backupFirestore,build-sitemap,check-i18n}.mjs`, `customer-home/scripts/harness/baseline.json`, `customer-home/client/public/robots.txt`, `customer-home/client/src/main.tsx`, `customer-home/client/src/lib/monitoring.ts`, `customer-home/client/src/pages/{AdminMarketingConsents,AdminMarketingConsents.css,CustomerPortal,PartnerPortal,SharedPlanPage,ConfirmIntake}.tsx`, `customer-home/client/src/pages/AdminMarketingConsents.css`, `customer-home/client/src/components/admin/{AdminNavAccordion,HqSettlementUpload,AdminCallCenter}.tsx`, `customer-home/client/src/App.tsx`, `customer-home/client/src/**/*.test.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/shared/csp.ts`, `customer-home/vercel.json`, `partners-recruiting/vercel.json`, `partners-recruiting/client/public/robots.txt`, `firestore.indexes.json`, `customer-home/firestore.indexes.json`(삭제), `customer-home/firebase.json`(삭제), `docs/operations-runbook.md`, `.github/workflows/*.yml`, `_prod_batches/C1/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs C1 && npx vitest run && npm run build && npm run harness && cd ../partners-recruiting && npm run build`
**커밋 제목**: `C1: 관리자 마케팅 수신 동의자 페이지, robots/noindex·HSTS·CSP·Sentry·크론 실패 500·프로젝트ID 폴백 제거·인덱스 사본 정리, 공유 플랜 i18n, 복원 리허설`

## C2 = HOTFIX20-B — 도면 번호 핀·실사 누끼 규격·핀치 줌·84a 핀 좌표
항목 원문: `HOTFIX20_SHOWROOM_TABLET_PLAN.md` §20-B 전부(1·2·2-b·3). **선행 조건**: 20-A 커밋 위에서 작업(같은 워크트리). owns·verify·커밋 제목은 §20-B 그대로.

## X1 = HOTFIX17-B + HOTFIX18-B(항목 2) — 파트너스↔고객앱 흐름·필드 패리티
항목 원문: `HOTFIX17_18_REMAINING_GAPS_PLAN.md` §17-B 1~4 전부 / §18-B의 2(`createConsultationCore`를 `shared/`로 올려 재사용, `leadFlow.parity.test.ts` 필드 집합 단언).
**선행 조건**: P1·C1·C2 커밋이 main에 있어야 한다(HEAD 확인 후 시작, 없으면 "선행 조건 미확인"만 보고).
**owns**: §17-B owns ∪ §18-B-2 owns(`customer-home/shared/consultationCore.ts`, `customer-home/server/routers/consultations.ts`, `partners-recruiting/server/**`, `partners-recruiting/shared/**`) ∪ `_prod_batches/X1/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs X1 && npx vitest run && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build`
**커밋 제목**: `X1: 파트너스 알림 컬렉션 통일·승인 시 포털 토큰 발행·리드 상태 표준·수수료 미설정 차단·상담 생성 코어 공유`
