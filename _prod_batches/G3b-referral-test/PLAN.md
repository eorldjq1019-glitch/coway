---
intent: G3에서 상담 생성의 idempotencyKey가 필수가 되자, owns 밖이던 server/referralTracking.test.ts가 키 없이 호출해 하네스 vitest 게이트가 깨졌다. 그 테스트 입력에 키를 추가한다
risk: low
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/referralTracking.test.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- server/referralTracking.test.ts server/consultations.idempotency.test.ts server/failloud.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G3b — referralTracking 테스트에 idempotencyKey 보강

## 할 일
1. `server/referralTracking.test.ts`에서 `consultations.create`(또는 상담 생성 mutation)를 호출하는 입력마다 `idempotencyKey: "<고정 UUID v4 문자열>"`을 추가한다(테스트마다 서로 다른 UUID, 예 `"11111111-1111-4111-8111-111111111111"` 형식으로 v4 규격을 만족하게).
2. 목(`vi.mock("./db")`)에 `createConsultationRequest`가 있으면 G3 이후 시그니처(문서 ID = 키)와 맞는지 확인하고, 필요하면 목 반환값만 조정한다(로직 변경 금지).
3. verify 통과.

## 하지 말 것
- 다른 파일 수정 금지. 서버 코드 수정 금지. **200줄 초과 금지**.

## 보고
바꾼 줄 / 테스트 출력 / 하네스 마지막 6줄
