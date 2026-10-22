---
intent: PL-W1A — 공개 신청·포털 노출 차단(마스터 플랜 v2 A1 + A8 공개 API 부분). 파트너스 공개 신청 API 가 기존 상담 재요청에 고객 포털·확인·완료·고객 토큰 원문을 돌려주고(신규 응답에도 직원 assignedToUserId·이름·전화가 섞임), 고객 앱 중복 신청 응답이 기존 상담 id 를 노출하며, 파트너 포털 inbox 가 상담 문서 id 를 보여준다. 공개 campaign 응답에 광고비가 섞이고 몇몇 공개 조회에 상한·레이트리밋이 없다.
risk: high
owns:
  - customer-home/server/routers/consultations.ts
  - customer-home/server/consultations.dedupe.test.ts
  - customer-home/server/resendSms.rateKey.test.ts
  - customer-home/server/consultations.existingLeak.test.ts
  - customer-home/server/db/partnerPortal.ts
  - customer-home/shared/partnerPortalTypes.ts
  - customer-home/server/partnerPortal.test.ts
  - customer-home/server/partner.portal.isolation.test.ts
  - customer-home/server/partnerPortal.applicantFilter.test.ts
  - customer-home/server/routers/portalMessages.ts
  - customer-home/server/portalMessages.test.ts
  - customer-home/server/routers/sharePlan.ts
  - customer-home/server/sharePlan.router.test.ts
  - customer-home/client/src/components/home/ConsultSentView.tsx
  - customer-home/client/src/components/home/ConsultSentView.test.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/ms.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/zh.json
  - customer-home/docs/design/dual-store/public-writes.json
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/publicMappers.ts
  - partners-recruiting/server/publicMappers.test.ts
  - partners-recruiting/server/leadFlow.idempotent.test.ts
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.tsx
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.test.tsx
  - _prod_batches/REPORT_PL-W1A.md
owns_source: 클로드 확인(10-22·23 서브에이전트 조사 + opus 계약 검수 파일:줄) — 응답을 바꾸는 위치를 **라우터 마지막 단계 한 곳**으로 고정해 core·db 함수와 그 시험을 건드리지 않는다. 근거: customer failoverReplay.ts:145-146 이 createConsultationCore 반환 id 에 의존(core 에서 id 를 비우면 빈 상담 문서 생성), partners consultationCore.firestore.test.ts:58-60·131-132 가 core 반환 토큰을 단언. 라우터 응답 모양을 단언하는 시험: partners leadFlow.idempotent.test.ts:163-166, customer consultations.dedupe.test.ts(100·115-200 전체), resendSms.rateKey.test.ts, partner.portal.isolation.test.ts:155-156, partnerPortal.applicantFilter.test.ts:99-100. partners errorFormat.test.ts:12-16·cmsStatus.test.ts:15-18 이 `../db.js` 를 고정 목록으로 목킹 → publicMappers.ts 는 db 모듈을 **타입으로만** import. ConsultDialog.tsx:89-90 이 ConsultSentView 에 consultationId·phone 을 넘긴다(owns 밖 — props 인터페이스 유지). admin-qa(external-portal.mjs:83, journeyHelpers.mjs:208-237, write-safe-misc.mjs:91-105)는 새 응답에서도 통과(opus 확인). 레인에서 `grep -rln "isDuplicate\|resendSms\|getPartnerPortalInbox\|getCampaign\|listContent\|submitConsultation" customer-home partners-recruiting` 로 재확인.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과(facts)에 의존하는 게이트 6개만 건너뛰는 확립된 레인 모드다. 그 6개는 묶음 배포 때 클로드가 실주행 후 전체 하네스로 확인한다. 나머지 게이트는 i18n 포함 전부 exit 0.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm run check && npm run harness && npm test && npm run build && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 ../customer-home/server/routers/consultations.ts ../customer-home/client/src/components/home/ConsultSentView.tsx server/routers.ts server/publicMappers.ts client/src/pages/Apply.tsx client/src/pages/ApplyComplete.tsx
attempt: 1
open:
  - none
---

# PL-W1A — 공개 신청·포털 노출 차단

## 공통 규칙 (그대로 지킨다)
1. 재해석 금지. 선택지는 '결정'에 확정돼 있다.
2. owns 밖 수정 금지 — 특히 `customer-home/shared/consultationCore.ts`·partners `server/db/*.ts`·`failoverReplay.ts`·admin-qa·firestore.indexes.json. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만.
3. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에), 그다음 구현.
4. DS 원장 public-writes.json 은 손으로 고치지 말고 게이트 FAIL 시 `cd customer-home && node scripts/ds/scan-public-writes.mjs --write` 로만 재생성해 커밋에 포함.
5. 200줄 이하(현재 consultations.ts 183·partners routers.ts 179·Apply.tsx 198 — 늘어나는 로직은 새 파일로).
6. 커밋은 항목 1~5 각각 독립(`fix(coway): PL-W1A-<번호> …`), 마지막 REPORT. REPORT 에 verify 출력 원문 끝 30줄·시험 FAIL→PASS 출력·항목별 판정.

## 사실 (main 8deebfe)
- **resendSms 경로로는 문자가 나가지 않는다**: 이 분기가 부르는 queueLeadAutomations 는 두 앱 모두 no-op(10-11 사장님 결정 — customer server/db/partnerMessaging.ts:85-88, partners server/db/messaging.ts:104-107). 즉 고객 화면의 '안내 문자 다시 받기'는 문자 없이 성공만 표시한다. (상담원 확인 문자 agentIntake.ts:116 sendAgentConfirmSms 는 별개로 실제 발송 — 이 계약과 무관.)
- customer consultations.ts: 중복 신청 85-89 가 `{id: 기존 id, isDuplicate:true}`, ALREADY_EXISTS 95-113, resendSms 분기 164-177(스키마 155-158, consultationId `min(1)`), IP 리밋 179-180 이 분기 뒤라 resendSms 에 미적용, 라우터 `create` 반환 181 근처.
- partners routers.ts submitConsultation 80-105: 104 에서 db createConsultation 결과 전체 반환 — 기존 건이면 토큰 원문 4개, 신규여도 assignedToUserId·이름·전화 원문(core.ts:145-148). 클라이언트는 completionToken·customerToken 만 쓴다(Apply.tsx:83).
- partners createLeadNewNotification 은 `lead_new_${id}` create 라 멱등이지만 ALREADY_EXISTS 외 예외는 던진다(leadNotification.ts:32-34). Apply.tsx:82 는 성공 시에만 멱등키를 새로 만든다.
- ConsultSentView: ConsultDialog.tsx:89-90 이 consultationId·phone 을 props 로 넘긴다. 기존 문구 `dialog.sent.duplicateDesc`(ko.json:394) = "기존 안내 문자를 다시 보내드릴까요?".
- 파트너 포털 inbox 는 상담 문서 id 를 그대로 반환(db/partnerPortal.ts:160), 클라이언트는 React key 로만 사용(PartnerPortal.tsx:20,26,128,133).
- 공유 견적 만드는 화면은 연결돼 있다(SelfQuoteSheet.tsx:28,58 ← ConsultDialog.tsx:135,155). 상한만 넣고 재계산은 하지 않는다(상품 id 형식·기간 문자열 변환 문제 — 후속).

## 결정 (클로드 확정)
- **파트너스 공개 응답은 라우터에서만 바꾼다**: 새 파일 `server/publicMappers.ts` 의 `toPublicSubmitResult(created)` 가 판별 유니온을 만든다 — 신규 `{ isExisting: false, id, createdAt, completionToken, customerToken }`, 기존 `{ isExisting: true, createdAt }`(토큰·id·assignedToUserId·이름·전화 없음). 허니팟 응답(83-85)은 기존 모양 유지. db `createConsultation`·shared `existingResult` 는 **건드리지 않는다**.
- 파트너스 기존 건: `queueLeadAutomations` 만 생략, **createLeadNewNotification 은 그대로 호출**(멱등 — 첫 시도 알림 실패 후 같은 키 재시도로 복구되는 현재 동작 유지).
- 파트너스 클라이언트: `isExisting:true` 면 `/apply/complete?state=existing` 으로 이동(유니온으로 좁혀서). 완료 화면은 `state=existing` 이면 "이미 접수된 신청입니다. 담당자가 확인 후 연락드립니다."(completion 조회 안 함, 새로고침해도 같은 문구, "새 상담 신청하기" 버튼 숨김). 토큰도 state 도 없으면 기존 문구 그대로.
- 고객 중복 신청: **`createConsultationCore` 반환은 그대로 두고** `consultationsRouter.create` 의 마지막 반환(181 근처)에서 isDuplicate 면 `{ id: "", isDuplicate: true }` 로 바꾼다(failoverReplay 경로 보호). onDuplicateConsultation·recordReapplyActivity 는 그대로.
- 고객 ALREADY_EXISTS(같은 키 재시도, 전화 일치 시 토큰) — 유지.
- 고객 resendSms: 스키마 consultationId 를 `z.string().max(128)`(빈 문자열 허용 — 핸들러가 받아서 같은 응답), IP 레이트리밋 `resend-sms-ip:${ip}` 10회/15분을 **분기 맨 앞**에, 응답은 입력과 무관하게 항상 `{ id: "", isDuplicate: true, success: true }`(NOT_FOUND·BAD_REQUEST·CONFLICT·Firestore 경로 예외는 내부 로그만). 유효한 경우의 활동 기록은 그대로.
- 고객 완료 화면(ConsultSentView): props 인터페이스는 유지하고 구조분해에서 consultationId·phone·onResendSms 를 쓰지 않는다. 재발송 버튼·resendMut·handleResend·관련 상태 삭제. 중복이면 `dialog.sent.duplicateDesc` 문구만 — **이 키의 값만 8개 locale 에서 직접 수정**("이미 접수된 상담이 있습니다. 담당자가 곧 연락드립니다." 의 실번역, 새 키 금지, 다른 키 수정 금지). 포털 링크 버튼(138-146)은 portalToken 이 있을 때만 — 기존 그대로.
- 파트너 포털 inbox id: `hashLeadToken(id)` 앞 16자로. 타입 주석 갱신.
- partners public.campaign: `{ slug, headline, subheadline, referralCode, utmCampaign }` 허용목록. public.content: **응답만** 최대 100건(읽기 쿼리는 그대로) + IP 레이트리밋 60회/분. 매퍼·상한은 publicMappers.ts — db 모듈은 **타입으로만** import(값 import 금지).
- customer portalMessages.list: IP 레이트리밋 `portal-msg-list:${ip}` 60회/분.
- customer sharePlan.create: `items` 최대 50, `monthlyTotal` 최대 10,000,000.

## 할 일과 시험 (각 항목 실패하는 시험 먼저)
1. **파트너스 신청 응답**(routers.ts·publicMappers.ts): 라우터 호출 시험 — 같은 멱등키 재요청 → 응답 `JSON.stringify` 에 원문 토큰 4개·assignedToUserId·전화 0, `isExisting:true`, queueLeadAutomations 0회, 알림 문서 1건 유지 / 첫 시도에서 알림 create 가 예외(ALREADY_EXISTS 아님) → 같은 키 재시도 후 알림 1건 / create 경합(ALREADY_EXISTS) 경로 라우터 호출 → 기존 응답 모양 / 신규 → 허용목록 5키만. `leadFlow.idempotent.test.ts:163-166` 단언은 새 모양으로 고치고 REPORT 에 이유.
2. **파트너스 완료 화면**(Apply.tsx·ApplyComplete.tsx): isExisting → `/apply/complete?state=existing` / state=existing → 문구·completion 조회 0회·"새 상담 신청하기" 없음 / 파라미터 없음 → 기존 "확인할 수 없어요" / quality.static.test.ts 금지어 통과.
3. **고객 중복·재발송**(consultations.ts·ConsultSentView.tsx·locales): 새 `consultations.existingLeak.test.ts`(라우터 호출) — 같은 번호 재신청 응답 id "" / resendSms 에 없는 id·빈 문자열·`"a/b"`·129자·다른 번호·4회째 → 같은 응답 모양(129자는 zod BAD_REQUEST — 이건 형식 오류라 허용) / IP 11회째 → 429 / 병렬 2회 → 예외 없음 / failoverReplay 가 쓰는 createConsultationCore 반환 id 는 기존 그대로(직접 호출 시험). `consultations.dedupe.test.ts` 전체·`resendSms.rateKey.test.ts` 를 새 응답에 맞게 고치고 이유를 REPORT 에. ConsultSentView 시험 — 중복 시 재발송 버튼 없음·duplicateDesc 문구.
4. **파트너 포털 inbox id**(db/partnerPortal.ts·partnerPortalTypes.ts): 반환 id ≠ 문서 id·16자·같은 입력 같은 값 / maskedName 같은 두 건 id 다름. `partner.portal.isolation.test.ts:155-156`·`partnerPortal.applicantFilter.test.ts:99-100` 단언 갱신.
5. **공개 조회 최소 노출**(partners routers.ts·publicMappers.ts, customer portalMessages.ts·sharePlan.ts): campaign 응답 키가 허용목록과 정확히 일치·비활성/없는 slug → null / content 150건 → 응답 100건, 61회째 429 / portalMessages.list 61회째 429 / sharePlan items 51개 → 400, monthlyTotal 10,000,001 → 400, admin-qa 와 같은 입력(productIds ["p1"], monthlyTotal 33000) → 성공.

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: consultationCore.ts·partners db·failoverReplay 수정, 새 공개 프로시저, 문자 발송 활성화, partners 에서 customer-home 모듈 새 import, publicMappers 의 db 값 import, 새 i18n 키, admin-qa·firestore.indexes.json 수정, push.
- 해도 된다: owns 시험의 기존 단언을 새 정책에 맞게 수정(REPORT 에 이유), 새 파일 분리, public-writes.json 재생성 명령, duplicateDesc 값 8개 locale 수정.
