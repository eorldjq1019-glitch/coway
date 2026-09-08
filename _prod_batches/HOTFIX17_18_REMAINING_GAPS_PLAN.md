---
intent: 사장님 요청(2026-09-07 "나머지 보완할 것 검수해서 찾아")으로 HEAD ef27543 전수 재감사에서 나온 잔여 결함 — 17은 실운영 차단급(타인 포털 토큰 취득, 파트너 지원 알림 소실, 승인 통지 부재, leadStage 표준 불일치, 수수료 기본값 정산 반영, 예약일 UTC 오프바이원, 중복 재신청 stage 초기화), 18은 곧필요(색인·헤더·관측·i18n·partners 패리티)
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - HOTFIX15-C가 "1회용·삭제"를 서명 URL로 대체했고, 15-A가 폴백 제거 대신 `.catch(() => [])`로 오류를 빈 상태로 위장했다. 이번엔 "오류는 오류로, 미설정은 실패로" 원칙을 항목별로 명시한다
open:
  - none
---

# HOTFIX17·18 — 재감사 잔여 (2026-09-07, 순서: 16 → 15-D → 17-A → 17-B → 18-A → 18-B)

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 리터럴 분할·allowlist·env 분기·`.catch(() => [])`류 오류 위장 금지. 8로케일 실번역. 배치별 독립 커밋(제목 그대로). REPORT 원문 + "깨뜨려서 확인" 출력(인증 없이 401, 타인 번호로 403 등).

---
## HOTFIX17-A: 리드 무결성·개인정보 차단 3건
**사실**: `server/db/autoAssign.ts:48` 중복 리드 판정 시 기존 리드의 `portalToken`을 익명 신청자에게 반환 → `routers/consultations.ts:74` → `ConsultSentView.tsx:85` 링크·QR 노출(**전화번호만 알면 타인 포털 접근**). `autoAssign.ts:39` 중복 재신청이 `leadStage:"new"`로 무조건 초기화(설치완료 건도). `BookingDialog.tsx:94-95` 희망일 `toISOString().split("T")[0]` → KST 00~09시 전날로 전송. `server/kstGuard.test.ts:21-23` 스캔 대상이 `server/**`만.
1. 중복 리드(같은 전화 24h): 토큰 반환 **금지**. 응답은 `{ status: "duplicate" }`만, 화면은 "이미 접수된 상담이 있습니다 — 기존 링크는 문자로 재발송" 버튼(기존 SMS 재발송 로직 재사용, 레이트리밋 3회/일/전화). 테스트: 중복 제출 응답 JSON에 `portalToken`·`token`·`/my-consultation/` 0건.
2. 중복 재신청 시 `leadStage`가 `installed`/`completed`/`closed*`면 유지, 그 외만 `reopenedAt` 기록(stage 변경 없음). `LeadStageGuard` 통과 경로만 사용. 테스트 2건.
3. `BookingDialog.tsx` 날짜를 `shared/kst.ts`(있으면 재사용, 없으면 신설 `toKstDateString`)로. `kstGuard.test.ts` 스캔 대상에 `client/src` 추가, 현재 위반 수를 baseline으로 등록(낮추기만).
**owns**: `customer-home/server/db/autoAssign.ts`, `customer-home/server/routers/consultations.ts`, `customer-home/client/src/components/home/{ConsultSentView,BookingDialog}.tsx`, `customer-home/shared/kst.ts`, `customer-home/server/kstGuard.test.ts`, `customer-home/scripts/harness/baseline.json`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/**/*.test.tsx`, `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX17-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX17-A && npx vitest run server/ && npm run build && npm run harness`

## HOTFIX17-B: 파트너스 ↔ 고객앱 흐름 단절 4건
**사실**: `partners-recruiting/server/routers.ts:59-60` 지원건 알림을 `appNotifications`에 쓰지만 고객앱 라우터·UI 어디서도 읽지 않음(인박스는 `operatorNotifications`). `partnerAdmin.ts:32-36` 승인 시 코드만 발급, 포털 토큰 미발행·미통지. `partners/server/db/core.ts:118` `leadStage:"접수"`(고객앱 enum 밖), `partnerReferrals.ts:72` `status:"active"`(enum 밖), `:68` 수수료 50,000 하드코딩. `partnerSettings.ts:111-124` CMS 미설정 시 10/12/15% 폴백이 `partnerSettlementExport.ts:55,140` 정산 내보내기까지 흐름.
1. partners 알림을 `operatorNotifications`로 통일(고객앱이 읽는 스키마 그대로, `shared/collections.ts`에 상수). parity 테스트에 컬렉션명·필드 검증.
2. `approvePartner`: `generatePartnerPortalToken` 호출 → 포털 링크를 응답·감사로그·인박스 카드(체크리스트 "포털 링크 발송")에 기록. SMS 템플릿 기존 `smsTemplates.ts` 재사용.
3. partners 생성 문서 `leadStage:"new"`(shared enum import), `partnerApprovalStatus`만 갱신하고 `status`는 건드리지 않음. 50,000 → `getCommissionTiers()` 값 또는 `null`.
4. 수수료 CMS 미설정: `getCommissionTiers`가 **throw**(정산·내보내기 차단) + 관리자 알림(`operatorNotifications`, 1일 1회). 화면 표시용 폴백은 "미설정" 문구만. 테스트: 미설정 상태에서 정산 내보내기 호출 → 503, 알림 1건.
**owns**: `partners-recruiting/server/{routers.ts}`, `partners-recruiting/server/db/core.ts`, `partners-recruiting/shared/**`, `partners-recruiting/server/**/*.test.ts`, `customer-home/server/routers/partnerAdmin.ts`, `customer-home/server/db/{partnerReferrals,partnerSettings,partnerSettlementExport,notifications}.ts`, `customer-home/shared/{collections,leadStage}.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx`, `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX17-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX17-B && npx vitest run server/ && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build`

---
## HOTFIX18-A: 노출·헤더·관측
1. robots: customer `/my-consultation/`, `/partner/p/`, `/plan/`, `/confirm/` Disallow + 해당 페이지 `<meta name="robots" content="noindex">`; partners `robots.txt` 신설(`/customer`, `/survey` Disallow). `build-sitemap.mjs`: `SITE_URL` 설정 시 `Sitemap:` 줄 주입, 프로덕션 빌드에서 미설정이면 exit 1.
2. customer-home `vercel.json`에 HSTS(partners와 동일 값). CSP: `CSP_ENFORCE=1`이면 헤더명 enforce(`shared/csp.ts` 단일 원본), partners CSP에 `report-uri /api/csp-report` 추가.
3. customer-home client Sentry 초기화(`@sentry/react`, DSN은 `VITE_SENTRY_DSN`) + ErrorBoundary 리포트 연결. 서버 `monitoring.ts`: 프로덕션에서 DSN 없으면 health `warnings`에 노출(기동 실패는 아님). health 기본 응답에 비민감 boolean 요약(R2·Redis·봉투암호화·Sentry 설정 유무).
4. `cronRoutes.ts:100-118` 스텝 실패 1개 이상이면 500 반환(GitHub Actions가 실패로 인지). `retention.ts:69` 2,000건 상한 도달 시 결과 `hasMore:true` + 알림.
5. `firebaseToken.ts:5`·`scripts/backupFirestore.mjs:37` 프로젝트 ID 폴백 `"coway-8b64e"` 삭제 → 미설정 throw. `customer-home/firestore.indexes.json`·`firebase.json` 사본 삭제, 런북 경로 정정(루트가 원본).
6. `HqSettlementUpload.tsx:170` 데드링크 `/admin/partners` → `/admin/partner-hub?registerCode=`.
**owns**: `customer-home/client/public/robots.txt`, `partners-recruiting/client/public/robots.txt`, `customer-home/scripts/build-sitemap.mjs`, `customer-home/client/src/pages/{CustomerPortal,PartnerPortal,SharedPlanPage,ConfirmIntake}.tsx`(noindex meta에 한함), `customer-home/vercel.json`, `partners-recruiting/vercel.json`, `customer-home/shared/csp.ts`, `customer-home/server/_core/{app,monitoring,health,cronRoutes}.ts`, `customer-home/server/db/retention.ts`, `customer-home/server/firebaseToken.ts`, `customer-home/scripts/backupFirestore.mjs`, `customer-home/client/src/main.tsx`, `customer-home/client/src/lib/monitoring.ts`, `customer-home/firestore.indexes.json`(삭제), `customer-home/firebase.json`(삭제), `docs/operations-runbook.md`, `customer-home/client/src/components/admin/HqSettlementUpload.tsx`, `customer-home/server/**/*.test.ts`, `_prod_batches/HOTFIX18-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX18-A && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build`

## HOTFIX18-B: partners 패리티·게이트·i18n
1. partners 상담 폼 허니팟 `website` 필드(고객앱과 동일), `submitSurvey`·`onboardingToggle` 레이트리밋, 멱등키 **필수** + 키를 문서 ID로(트랜잭션 없는 read-then-write 제거).
2. partners 생성 문서 필드 패리티: `portalToken`·`confirmationToken`·`slaDueAt`·`contactPreference`·`consultationActivities` — 고객앱 `createConsultationCore`를 `shared/`로 올려 재사용(복사 금지). `leadFlow.parity.test.ts`에 필드 집합 동일성 단언.
3. `check-fake-fallback.mjs`를 공용으로(`TARGET_DIRS`에 partners 포함), partners `package.json` `test`에 연결. `IncomeSimulator.tsx:73,116-119` 5만원 `defaultUnitRate` 폴백 삭제(단가 없는 카테고리 비활성), `:161-163` `month/12*100` 가짜 성장 그래프 삭제, `:72`·`Strength.tsx:58` `asOf "2026-09"` 하드코딩 → CMS 없으면 문구 숨김, `:176` 도달 불가 문구 삭제, `#797979` 11px 대비 → `#08304c` 계열.
4. i18n: `SharedPlanPage.tsx`(한글 19줄) `t()` 적용, `PartnerPortal.tsx` 동일. `check-i18n.mjs` customer 경로 카운터를 admin과 **분리 래칫**(baseline 2개 키). partners에 i18n 게이트(고객앱과 같은 스크립트) 추가.
5. CMS 미입력 야간 검사: 필수 CMS 키(슬라이드·카드·FAQ·수수료·사업자정보·heroTopEarning) 미입력이면 `operatorNotifications` 1일 1회. `AdminCallCenter` "(데모)" 메뉴는 피처플래그 뒤로.
6. 백업 복원 리허설 `workflow_dispatch` 잡(스테이징 프로젝트 import, 문서화만으로 대체 금지 — 실행 로그 첨부).
**owns**: `partners-recruiting/server/**`, `partners-recruiting/shared/**`, `partners-recruiting/client/src/**`, `partners-recruiting/package.json`, `customer-home/shared/consultationCore.ts`, `customer-home/server/routers/consultations.ts`, `customer-home/scripts/{check-fake-fallback,check-i18n}.mjs`, `customer-home/scripts/harness/baseline.json`, `customer-home/client/src/pages/{SharedPlanPage,PartnerPortal}.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/client/src/components/admin/AdminNavAccordion.tsx`, `customer-home/server/_core/cronRoutes.ts`, `.github/workflows/*.yml`, `_prod_batches/HOTFIX18-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX18-B && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build`

> `status:` 대체됨 → MERGED_PLAN_20260907.md — 17-B·18-A·18-B·19-B·19-C는 P1/C1/X1 묶음으로만 투입(2026-09-07). 항목 원문은 이 파일이 진실원.
