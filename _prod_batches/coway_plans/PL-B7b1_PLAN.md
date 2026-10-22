---
intent: PL-B7b1 — 파트너스 신청 흐름 S 묶음(항목별 판정). ① 신청서가 동의 버전을 안 보내 모든 신청의 consentVersion 이 null(동의 입증 불가) ② 화면에 보이는 동의 본문과 서버가 해시하는 본문이 서로 다른 하드코딩 ③ 신규 리드 알림 대상 역할에 없는 역할("admin")이 있고 대표·지점장이 빠짐 ④ 공개 프로시저의 일반 Error 가 500·오류 수집으로 새는 문제.
risk: medium
owns:
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/pages/Apply.consent.test.tsx
  - partners-recruiting/shared/privacyConsent.ts
  - partners-recruiting/shared/privacyConsent.test.ts
  - partners-recruiting/server/db/leadNotification.ts
  - partners-recruiting/server/leadNotification.test.ts
  - partners-recruiting/server/leadFlow.idempotent.test.ts
  - partners-recruiting/server/partnersSchemas.ts
  - partners-recruiting/server/consentVersion.schema.test.ts
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/onboardingToggle.notFound.test.ts
  - _prod_batches/REPORT_PL-B7b1.md
  - partners-recruiting/shared/sharedCopyParity.test.ts
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs
owns_source: 클로드 확인(main 028fcbf) — partners-recruiting/client/src/pages/Apply.tsx:127-139 submit.mutate 에 consentVersion 없음, 서버 스키마 server/partnersSchemas.ts:19 `consentVersion: z.string().max(32).optional()`, routers.ts:89-90 `createConsultation({ ...consultation` 로 그대로 전달, server/db/core.ts:100-104 값이 PRIVACY_CONSENT_VERSION 과 같을 때만 저장(없으면 null), :105 consentTextHash = sha256(JSON.stringify(privacyConsentSections)) / Apply.tsx:30-45 consentItems 의 privacy·marketing 본문이 하드코딩 — shared/privacyConsent.ts:4-11(PRIVACY_CONSENT_VERSION "2026-09-13", sections 4개)과 문구가 다름, shared 본문은 PrivacyConsentDialog.tsx·LegalPage.tsx 도 사용, 고정 해시 시험 shared/privacyConsent.test.ts:9-16 / server/db/leadNotification.ts:23 targetRoles ["manager","admin","agent"](admin 은 역할 아님), 고객앱 기본값 customer-home/server/db/notifications.ts:37 ["agent","manager","branch_manager","president","super_admin"] / server/routers.ts:123 onboardingToggle `throw new Error("유효하지 않은 고객 확인 링크입니다.")`, 같은 파일 :157·169 는 TRPCError 사용. core.ts·operationsSurveys.ts 는 PL-B7a·B7b2 영역이라 제외.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-B7b1 — 파트너스 신청 흐름 보정

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**.
4. 커밋은 항목별(`fix(coway): PL-B7b1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, **shared/privacyConsent.test.ts 의 고정 해시 기대값은 바꾸지 마라**(privacyConsentSections 를 건드리지 않으므로 그대로 통과해야 한다).

## 할 일
1. **동의 버전 전송**: Apply.tsx submit.mutate 에 `consentVersion: PRIVACY_CONSENT_VERSION` 추가(shared/privacyConsent 에서 import).
   - 시험(Apply.test.tsx 또는 새 Apply.consent.test.tsx): 제출 시 mutate 인자의 consentVersion === PRIVACY_CONSENT_VERSION.
   - **서버 스키마**(partnersSchemas.ts:19): `consentVersion` 을 `z.string().trim().max(32).optional()` 로 두고 `.refine(v => v === undefined || v === "" || v === PRIVACY_CONSENT_VERSION, "동의 문구가 갱신되었습니다. 새로고침 후 다시 신청해 주세요.")` — **값이 있는데 현재 버전과 다르면 거부**, 누락·빈 값은 배포 전환기 구버전 화면 때문에 지금처럼 받아 null 저장(core.ts 는 수정 금지). 새 시험 `server/consentVersion.schema.test.ts`: 현재 버전 통과 / "2020-01-01" 거부 / 33자 거부 / 누락 통과 / 공백만 통과(빈 값 취급) / 거부 시 submitConsultation 이 저장 0회(라우터 호출 시험이 무거우면 스키마 parse 단언 + 라우터 1건).
2. **동의 본문 단일 출처**: ① privacy 항목 body 를 `privacyConsentSections.map((s, i) => \`${i + 1}. ${s.title}: ${s.content}\`).join("\n")` 로 만든다(emphasis 는 붙이지 않는다 — content 에 이미 들어 있다). ② marketing 본문은 shared/privacyConsent.ts 에 `export const MARKETING_CONSENT_BODY = "<Apply.tsx:41 의 현재 문자열 그대로>"` 로 옮기고 Apply 는 그것을 쓴다. **privacyConsentSections·PRIVACY_CONSENT_VERSION 은 수정 금지**(해시·버전 유지). label 문구는 그대로. 마케팅 동의 본문은 서버 해시(core.ts:105, privacyConsentSections 만 대상) 범위 밖으로 남긴다 — 이 계약에서 해시·버전 저장을 늘리지 마라.
   - 시험: Apply 가 렌더하는 privacy 본문에 privacyConsentSections 의 각 content 가 모두 포함 / marketing 본문 === MARKETING_CONSENT_BODY / Apply.tsx 원문에 "수집·이용 목적: 코웨이 더좋은" 같은 옛 하드코딩 문장이 없음.
3. **리드 알림 대상 역할**: leadNotification.ts 에 `export const LEAD_NOTIFICATION_ROLES = ["agent", "manager", "branch_manager", "president", "super_admin"] as const` 를 두고 :23 을 `[...LEAD_NOTIFICATION_ROLES]` 로. core.ts:156·cmsNightCheck.ts 는 손대지 마라.
   - 시험(leadNotification.test.ts): 저장 문서 targetRoles 가 정확히 위 5개, "admin" 미포함. leadFlow.idempotent.test.ts:139·148 의 `["manager","admin","agent"]` 기대값과 it 설명을 새 5개 역할로 갱신(단언 삭제 금지).
4. **onboardingToggle NOT_FOUND**: routers.ts:123 을 `throw new TRPCError({ code: "NOT_FOUND", message: "유효하지 않은 고객 확인 링크입니다." })` 로. 다른 줄은 바꾸지 마라.
   - 새 시험 `server/onboardingToggle.notFound.test.ts`: getCustomerPortal 이 null → TRPCError code NOT_FOUND, toggleOnboardingTask 호출 0회(기존 라우터 시험의 목 방식 복사).
5. **사본 동일성 검사의 줄바꿈 무시**(PL-B7a 후속): partners-recruiting/shared/sharedCopyParity.test.ts 와 customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs 가 작업 트리 바이트를 그대로 비교해, 저장소 내용(인덱스)이 같아도 한쪽만 CRLF 로 체크아웃되면 실패한다(main 작업 트리 실측: stripUndefined.ts·phoneNormalize.ts 가 i/lf 로 같은데 w/lf ↔ w/crlf 로 불일치). 두 곳 모두 비교 전에 양쪽 내용의 `\r\n` 을 `\n` 으로 바꾼 뒤 비교한다(그 외 정규화 금지 — 공백·BOM 차이는 여전히 실패). 기존 DS copy-parity.gate.mjs·partners copyParity.test.ts 는 건드리지 마라.
   - 시험: shared-copy-parity.gate.test.mjs 에 임시 폴더 사본이 CRLF·원본 LF(내용 같음) → pass true / 한 글자 다름 → pass false(기존 단언 유지) / BOM 만 다름 → pass false.

## 하지 마라 / 해도 된다
- 하지 마라: core.ts·operationsSurveys.ts 수정, 동의 문구 의미 변경·새 문구 작성, PRIVACY_CONSENT_VERSION 올리기, ConsentAccordion.tsx 수정.
- 해도 된다: 새 시험 파일 생성, shared/privacyConsent.ts 에 상수 하나 추가.
