---
intent: **프로덕션 장애** — 상담 신청이 실패한다. 사장님 단말 화면에 Firestore 오류 노출: `Value for argument "data" is not a valid Firestore document. Cannot use "undefined" as a Firestore value (found in field 'quoteSnapshot')`. 원인: `server/routers/consultations.ts:54,59`가 특판코드가 무효하거나 조회가 실패하면 `finalSnapshot = { ...finalSnapshot, channel: "general", specialCode: undefined }`로 **undefined 값을 명시적으로 넣는다**. Firestore는 undefined를 거부한다. 파트너스 추천 링크로 들어온 코드가 `special_codes`에 없으면 무조건 이 경로를 탄다 → 상담 접수 전면 실패
risk: high
owns:
  - customer-home/server/routers/consultations.ts
  - customer-home/server/routers/consultations.test.ts
  - customer-home/shared/consultationCore.ts
  - customer-home/shared/consultationCore.test.ts
  - customer-home/shared/stripUndefined.ts
  - customer-home/shared/stripUndefined.test.ts
  - customer-home/scripts/check-firestore-undefined.mjs
  - customer-home/scripts/harness.mjs
  - _prod_batches/HOTFIX22/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX22 && npx vitest run && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---
# HOTFIX22 — 상담 신청 Firestore undefined 장애 정정

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 검증 포그라운드(백그라운드 대기 금지). 커밋 1개 `HOTFIX22: 상담 신청 Firestore undefined 정정(stripUndefined 공통화 + 게이트)`. REPORT는 명령 출력 원문.

## 사실(클로드 확인)
- `server/routers/consultations.ts:54` `if (finalSnapshot) finalSnapshot = { ...finalSnapshot, channel: "general", specialCode: undefined };` — 같은 문장이 `:59`(catch 절)에도 있다.
- `shared/consultationCore.ts:114` `quoteSnapshot: input.quoteSnapshot, specialCode: input.specialCode`로 그대로 docData에 실리고 `:122` `options.createConsultationRequest(docData)`가 Firestore에 쓴다.
- 클라이언트(`client/src/hooks/useHomeDialogs.ts:151-155`)의 `quoteSnapshot.items[].monthlyFee`는 `p.monthlyFee`인데, R2 시드 이후 가격 없는 제품이 127건이라 이 값이 `undefined`가 될 수 있다(별도 위험).
- Firestore 초기화에 `ignoreUndefinedProperties` 설정은 없다(검색 0건).

## 할 일(순서대로)
1. `shared/stripUndefined.ts` 신설: `export function stripUndefined<T>(value: T): T` — 객체·배열을 재귀 순회하며 값이 `undefined`인 **키를 제거**한다(null은 보존, Date·Timestamp·Buffer 등 클래스 인스턴스는 그대로 반환, 순환 참조는 방문 집합으로 방어). 순수 함수.
2. `consultations.ts:54,59`: `specialCode: undefined`를 넣지 말고 **키를 빼서** 새 객체를 만든다(`const { specialCode: _drop, ...rest } = finalSnapshot; finalSnapshot = { ...rest, channel: "general" };`). 두 곳 모두.
3. `shared/consultationCore.ts`: Firestore에 넘기기 직전 `docData`에 `stripUndefined`를 적용한다(`options.createConsultationRequest(stripUndefined(docData))`). 이것이 모든 호출자를 덮는 **뿌리 방어**다.
4. **게이트** `scripts/check-firestore-undefined.mjs`: `server/**`·`shared/**`(테스트 제외)에서 객체 리터럴에 `키: undefined`를 직접 쓰는 패턴(`/\b[\w"']+\s*:\s*undefined\s*[,}]/`)을 찾아, **Firestore 쓰기 경로 파일**(`consultationCore.ts`, `routers/consultations.ts`, `db/**`)에 있으면 FAIL. 단 `?.toDate ? ... : undefined`처럼 **읽기 변환**에 쓰이는 삼항 결과는 허용(정규식에 `:\s*undefined` 앞이 `?`가 아닌 경우만). 하네스 1계층에 27번째 게이트로 등록. **깨뜨려 확인**: `consultations.ts`에 임시로 `foo: undefined,`를 넣어 FAIL 출력 후 되돌리고, 그 출력을 REPORT에 붙인다.
5. 테스트:
   - `shared/stripUndefined.test.ts`: 중첩 객체·배열·null 보존·Date 보존·빈 객체 5케이스.
   - `shared/consultationCore.test.ts`: `quoteSnapshot.specialCode`가 undefined인 입력을 넣어 `createConsultationRequest`가 받은 인자에 `undefined` 값이 **하나도 없음**을 재귀 검사로 단언(JSON.stringify로 지우지 말고 직접 순회할 것).
   - `server/routers/consultations.test.ts`: 존재하지 않는 특판코드로 상담 생성 → 성공하고, 저장된 payload에 `specialCode` 키가 없으며 `channel === "general"`.
6. 클라이언트 위험(별도 방어): `client/src/hooks/useHomeDialogs.ts`는 이번 owns에 **없다**. 대신 3번의 뿌리 방어가 이 경우도 막는다. REPORT에 "클라이언트에서 monthlyFee undefined가 올라올 수 있으나 서버 stripUndefined가 제거함"을 근거(테스트 이름)와 함께 적어라.

## 금지·허용
- Firestore 초기화에 `ignoreUndefinedProperties: true`를 켜지 말 것(전역으로 켜면 오타 필드가 조용히 사라진다). 명시적 제거만 한다.
- 클라이언트 코드·다른 라우터 수정 금지. 단 4번 게이트가 파일을 읽는 것은 허용.
- 기존 테스트 삭제 금지.
