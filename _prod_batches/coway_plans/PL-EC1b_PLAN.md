---
intent: PL-EC1b — PL-EC1(전자계약 연결부) 클로드 검수 후속 3건 + EC1 이 owns 밖이라 남긴 하네스 실패 3건. ① 관리자 계약 저장 실패가 전부 "서버 오류"로 보인다(db 가 일반 Error 를 던져 formatTrpcError 가 운영에서 INTERNAL_ERR_MSG 로 바꾼다, 메시지도 영어). ② 서명 완료 뒤 늦게 온 contract.expired·contract.declined 가 status 를 signed 에서 덮어쓴다(EC1 은 contract.sent 만 막았다). ③ 웹훅 partnerId 가 빈 문자열이어도 스키마를 통과해 500 으로 끝난다.
risk: medium
owns:
  - customer-home/server/db/partnerContract.ts
  - customer-home/server/partnerContract/contractWebhook.ts
  - customer-home/server/partnerContract/contractWebhook.test.ts
  - customer-home/shared/partnerContract.ts
  - customer-home/server/partnerContract.ec1.test.ts
  - customer-home/server/partnerContract.ec1b.test.ts
  - customer-home/client/src/lib/adminAuditActionLabels.ts
  - customer-home/server/repo/tx-ledger.json
  - docs/ENV_VARIABLES.md
  - _prod_batches/REPORT_PL-EC1b.md
owns_source: 클로드 확인(레인 /c/tmp/plec1, EC1 커밋 1b89ea6..a1698aa) — server/db/partnerContract.ts setPartnerContractByAdmin 이 `throw new Error("url must be a valid https URL")`·`"documentUrl must be a valid https URL"`·`"Consultation not found"`·`"Only approved partners can have contracts updated"`·`"Valid https url is required when status is sent"` 를 던진다. server/_core/errorFormat.ts formatTrpcError 는 isAutoWrappedInternalError(일반 Error 가 감싸진 것)를 운영에서 INTERNAL_ERR_MSG 로 바꾼다. 관리자 카드 PartnerContractAdminCard.tsx:47 onError 는 err.message 를 그대로 보여 준다. server/db/admin.users.ts 등 db 계층이 이미 TRPCError 를 던지는 선례다. contractWebhook.ts 의 상태 계산은 `isLateSentWhenSigned = current.status === "signed" && payload.type === "contract.sent"` 한 경우만 막는다. shared/partnerContract.ts WebhookPayloadSchema `partnerId: z.string()`(최소 길이 없음). server/routers/partnerAdmin.ts 는 199줄(200줄 규칙) — 이번 계약에서 손대지 않는다. EC1 종료 보고의 남은 하네스 실패: client/src/lib/adminAuditActionLabels.test.ts(감사 코드 partner.contract_update 의 한글 라벨 없음, 선례 adminAuditActionLabels.ts:62 "partner.portal_link_sent") / check-env-doc(PARTNER_CONTRACT_WEBHOOK_SECRET 미기재, 선례 docs/ENV_VARIABLES.md:96 VERCEL_SPEND_WEBHOOK_SECRET 줄) / tx-ledger(`node scripts/db/tx-ledger-check.mjs` → 누락 server/db/partnerContract.ts#setPartnerContractByAdmin#1, server/partnerContract/contractWebhook.ts#handlePartnerContractWebhook#1 — 선례 server/repo/tx-ledger.json 의 vercelSpendWebhook 항목, domain "manual").
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-EC1b — 전자계약 연결부 검수 후속

이 레인(/c/tmp/plec1)에서 실행. owns 밖 수정 금지(특히 partnerAdmin.ts·관리자 카드는 건드리지 않는다), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 기존 시험의 `expect(` 를 지우거나 약하게 바꾸지 마라 — 새 시험은 새 파일 server/partnerContract.ec1b.test.ts 에. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-EC1b-<번호> …` + REPORT(verify 원문 끝 40줄, 하네스 전체 게이트 표).

참고: 하네스 audit 게이트가 undici(개발 의존성) 권고로 실패하면 그것은 main 에서 PL-DEP3 가 따로 고치는 중이다. audit 하나만 실패하면 REPORT 에 원문을 적고 나머지 게이트 결과로 마무리하라(의존성·잠금 파일 수정 금지).

## 할 일
1. **관리자 저장 오류를 한국어 입력 오류로**: server/db/partnerContract.ts 의 `throw new Error(...)` 를 전부 `TRPCError` 로 바꾼다.
   - url·documentUrl 이 https 가 아님 → `BAD_REQUEST` "계약 주소는 https:// 로 시작해야 합니다." / "서명본 주소는 https:// 로 시작해야 합니다."
   - 상담 문서 없음 → `NOT_FOUND` "존재하지 않는 회원입니다."
   - 승인 전 회원 → `BAD_REQUEST` "승인된 회원만 계약을 등록할 수 있습니다."
   - status sent 인데 주소 없음 → `BAD_REQUEST` "서명 대기로 바꾸려면 계약 주소가 필요합니다."
   - 트랜잭션 안에서 던진 TRPCError 가 그대로 밖으로 나가는지 시험으로 확인(code·message 단언). 거부 시험마다 tx.update 0회·createAuditLog 0회 단언.
2. **서명 완료는 웹훅으로 되돌리지 않는다**: contractWebhook.ts 에서 현재 status 가 signed 이면 contract.sent·contract.expired·contract.declined 모두 status·sentAt·signedAt 을 그대로 두고 eventIds 에만 기록한다(응답 200 ok). contract.signed 가 다시 오면(다른 eventId) signedAt 은 처음 값을 유지한다. 관리자 setContract 는 이 제한을 받지 않는다(관리자가 직접 고칠 수 있어야 한다). 시험: signed 상태에 expired·declined·sent 각각 → status signed 유지·eventIds 에 추가 / signed 에 signed(새 eventId) → signedAt 불변 / sent 상태에 expired → expired 로 바뀜(정상 전환이 막히지 않았는지).
3. **partnerId 빈 값 거부**: shared/partnerContract.ts WebhookPayloadSchema `partnerId: z.string().min(1).max(200)`. 시험: partnerId "" → 400, Firestore 트랜잭션 0회.
4. **EC1 이 남긴 하네스 실패 3건**: (가) adminAuditActionLabels.ts 에 `"partner.contract_update": "파트너 계약 정보 변경"` / (나) docs/ENV_VARIABLES.md 에 VERCEL_SPEND_WEBHOOK_SECRET 줄과 같은 형식으로 `PARTNER_CONTRACT_WEBHOOK_SECRET`(customer, 선택(비밀), 외주 전자계약 웹훅 서명 검증 시크릿, 미설정 시 웹훅 수신 503, customer-home/server/_core/env.ts 의 실제 줄 번호) / (다) tx-ledger.json 에 누락 2건을 선례와 같은 형식(domain "manual", line 은 실제 줄)으로 추가 → `node scripts/db/tx-ledger-check.mjs` 통과 확인. 1~3번 작업으로 줄 번호가 바뀌면 마지막에 다시 맞춘다.

## 하지 마라 / 해도 된다
- 하지 마라: 웹훅 서명 검증·중복 처리·응답 코드 체계 변경, partnerAdmin.ts·클라이언트 파일 수정, 새 컬렉션.
- 해도 된다: 위 owns 안의 시험 목(mock) 보강, 상태 계산을 contractWebhook.ts 안의 작은 순수 함수로 떼어 내 시험하는 것.
