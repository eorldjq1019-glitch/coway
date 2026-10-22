---
intent: PL-B8a — 고객 사이트 서버·설정·게이트. 홈 영상이 CSP 에 막히는 문제(frame-src 없음), 고객이 고르지 않은 희망 시간을 '지금+1시간'으로 꾸며 저장하는 문제(표시용 플래그만 추가), 금지어 게이트가 "공식 파트너"를 못 잡는 문제.
risk: medium
owns:
  - customer-home/shared/csp.ts
  - customer-home/vercel.json
  - customer-home/server/_core/app.ts
  - customer-home/server/csp.test.ts
  - customer-home/server/vercelConfig.test.ts
  - customer-home/client/src/store/storeConsultLogic.ts
  - customer-home/client/src/store/storeConsultLogic.test.ts
  - customer-home/client/src/components/promo/usePromoSubmit.ts
  - customer-home/client/src/components/promo/usePromoSubmit.test.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/server/consultations.preferredUnset.test.ts
  - customer-home/server/routers/consultationPortal.ts
  - customer-home/server/consultationPortal.rescheduleUnset.test.ts
  - customer-home/server/db/crmTypes.ts
  - customer-home/scripts/check-store-forbidden-words.mjs
  - customer-home/scripts/check-store-forbidden-words.test.mjs
  - _prod_batches/REPORT_PL-B8a.md
owns_source: 클로드 확인(main 028fcbf) — shared/csp.ts:7-23 CSP_DIRECTIVES·:25-38 buildCspHeaderString 에 frame-src 없음(default-src 'self' 가 iframe 차단), vercel.json:40-41 강제 CSP 문자열, server/_core/app.ts:70-74 helmet 디렉티브 나열(frameSrc 없음), 홈 영상 client/src/store/sections/HomeVideoSection.tsx:42-43 은 이미 https://www.youtube-nocookie.com/embed 사용(수정 불필요) / server/csp.test.ts:30-41 vercel.json === CSP_HEADER_VALUE 드리프트 가드, scripts/check-csp.mjs 도 일치 검사 / client/src/store/storeConsultLogic.ts:141 `preferredAt: new Date(Date.now() + 60*60*1000)`, client/src/components/promo/usePromoSubmit.ts:76-77 같은 +1h / server/routers/consultations.ts:148 planJson 이 z.object(정의 밖 키는 버려짐), 포털 응답 server/routers/consultationPortal.ts:39 가 planJson 을 그대로 내려줌 / scripts/check-store-forbidden-words.mjs:9 `/(파트너스)/g`, 시험 check-store-forbidden-words.test.mjs:53-66 이 "코웨이 공식 파트너 → PASS" 를 단언. usePromoSubmit.test.ts 는 레인에서 `ls` 로 실존 확인 — 없으면 새로 만든다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B8a — 고객 사이트 서버·설정·게이트

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**: 각 항목은 시험을 먼저 추가·수정해 실패를 확인한 뒤 구현.
4. 커밋은 항목별(`fix(coway): PL-B8a-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(바뀌는 기대값은 고치되 REPORT 에 전후 표기), 문자열 쪼개기 금지. 200줄 규칙(consultations.ts 가 넘으면 스키마를 같은 파일 안에서 줄이지 말고 REPORT 에 줄 수를 적고 멈춰라).

## 할 일
1. **CSP frame-src**: `frameSrc: ["https://www.youtube-nocookie.com"]` 를 CSP_DIRECTIVES 에, `"frame-src https://www.youtube-nocookie.com"` 를 buildCspHeaderString 에(connect-src 다음), helmet 디렉티브(app.ts:70-74)에 `frameSrc: [...CSP_DIRECTIVES.frameSrc]`, vercel.json:41 문자열을 CSP_HEADER_VALUE 와 **바이트 동일**하게. youtube.com(쿠키 있는 도메인)은 넣지 마라.
   - 시험: csp.test.ts 에 CSP_HEADER_VALUE 의 frame-src 가 정확히 `https://www.youtube-nocookie.com` 하나인지, vercelConfig.test.ts 에 vercel.json CSP 값에 같은 frame-src 가 있는지. `node scripts/check-csp.mjs` 통과 출력을 REPORT 에.
2. **희망 시간 미선택 표시 플래그**: 시간은 지금처럼 보내되(서버 스키마가 preferredAt 필수 — 바꾸지 마라) `planJson.preferredTimeUnset: true` 를 함께 보낸다 — storeConsultLogic.ts:141 경로는 항상, usePromoSubmit.ts:76-77 경로는 **preferredAt 인자가 없어 +1h 대체를 쓸 때만**(인자가 있으면 키를 넣지 마라). 서버 consultations.ts:148 planJson z.object 에 `preferredTimeUnset: z.boolean().optional()` 한 필드만 추가(다른 필드 변경 금지). 타입 server/db/crmTypes.ts:8 의 planJson 에 `preferredTimeUnset?: boolean` 추가(PL-B8b 포털 표시가 이 타입을 쓴다). **고객이 포털에서 시간을 다시 고르면 플래그 제거**: server/routers/consultationPortal.ts reschedule 의 트랜잭션 `tx.update` 에 `"planJson.preferredTimeUnset": FieldValue.delete()` 한 줄 추가(파일 198줄 — 상단에 `import { FieldValue } from "firebase-admin/firestore";` 한 줄을 새로 추가하면 정확히 200줄, 그 이상 늘리지 마라). 표시(포털·관리자 화면)는 이 계약 범위 밖 — 손대지 마라(PL-B8b).
   - 시험: storeConsultLogic.test.ts 에 payload.planJson.preferredTimeUnset === true / usePromoSubmit 쪽 같은 단언(시험 파일이 없으면 새로 만들되 훅을 렌더하기 어려우면 payload 를 만드는 순수 함수만 같은 파일 안에서 export 해 시험) / 새 `server/consultations.preferredUnset.test.ts`: LeadInputSchema 가 export 되어 있지 않으면 export 하지 말고 consultations 라우터 create 를 기존 시험(예: consultations*.test.ts 중 create 를 부르는 것)의 목 방식으로 호출해, planJson.preferredTimeUnset:true 가 저장 문서 planJson 에 **남는지**(zod 가 버리지 않는지)와 미전송 시 키가 없는지 2건 / 새 `server/consultationPortal.rescheduleUnset.test.ts`(consultationPortal.cancellation.test.ts 의 목 방식 복사): reschedule 성공 시 tx.update 인자에 `"planJson.preferredTimeUnset"` 삭제 표식 포함, 상태 거부(CONFLICT) 시 update 0회.
3. **금지어 게이트**: check-store-forbidden-words.mjs:9 정규식을 `/(파트너스|공식[\s　]*파트너)/g` 로(2칸·탭·전각 공백 변형까지). 검사 범위(:28-55)는 바꾸지 마라. check-store-forbidden-words.test.mjs:53-66 의 "코웨이 공식 파트너 → PASS" 케이스를 FAIL 기대로 뒤집고, "공식파트너"·"공식 파트너"·"공식  파트너"(2칸)·"공식\t파트너"·"공식　파트너" FAIL, "코웨이 공식대리점" PASS 케이스 추가. `node scripts/check-store-forbidden-words.mjs` 가 현재 저장소에서 PASS 하는지 출력(검사 범위 안에 "공식 파트너" 가 있으면 고치지 말고 파일:줄을 REPORT 에 적고 멈춰라 — 문구는 PL-B8b 범위).

## 하지 마라 / 해도 된다
- 하지 마라: 화면 문구·로케일·포털 화면(CustomerPortal.tsx)·관리자 화면 수정, consultationCore.ts·autoAssign.ts 수정, consultationPortal.ts 의 reschedule 한 줄 외 수정, preferredAt 필수 해제, CSP 다른 지시어 변경.
- 해도 된다: 위 시험 파일 생성·수정, usePromoSubmit.ts 안 순수 함수 export.
