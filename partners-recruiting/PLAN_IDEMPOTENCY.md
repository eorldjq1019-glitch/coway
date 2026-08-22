# 상담 신청(public.submitConsultation)에 멱등성 적용

## 배경
`server/routers.ts`의 `public.submitConsultation` → `server/db/core.ts`의
`createConsultation`이 멱등성 키 없이 매번 새 문서를 생성한다. 이 앱은 특히
**라운드로빈 담당자 자동배정**까지 걸려있어서, 중복 제출되면 같은 고객이
서로 다른 상담원 2명에게 배정되는 실무 문제까지 생긴다. `approveConsultationAsPartner`
(`server/db/referrals.ts`, "이미 승인+코드발급됨 → 기존 값 그대로 반환")와
동일한 패턴을 적용한다.

## 작업

### 1. `server/partnersSchemas.ts`
- `consultationInputSchema`에 `idempotencyKey: z.string().uuid().optional()` 추가.

### 2. `server/db/core.ts`
- 신규 함수 `getConsultationByIdempotencyKey(key: string)`: `consultations`
  컬렉션에서 `idempotencyKey` 필드로 조회(단일 필드 equality, 인덱스 불필요).
- `createConsultation` 함수 시작 부분에서: `input.idempotencyKey`가 있으면
  `getConsultationByIdempotencyKey`로 먼저 조회하고, 이미 존재하면
  **라운드로빈 배정도 다시 하지 말고 새 문서도 만들지 말고** 기존 문서 기준으로
  지금과 동일한 반환 형태(`{ id, createdAt, completionToken, customerToken, assignedToUserId }`)를
  그대로 반환하고 종료. 없으면 기존 로직(라운드로빈 배정 포함) 그대로 진행하되
  저장 시 `idempotencyKey: input.idempotencyKey ?? null`도 함께 저장.

### 3. `client/src/pages/Apply.tsx`
- 폼이 마운트될 때(또는 처음 필드 입력 시작 시) `crypto.randomUUID()`로
  idempotencyKey를 한 번 생성해서 state로 유지하고, `submit.mutate(...)` 호출 시
  입력에 포함시킬 것. **제출 성공 후에만** 키를 새로 갱신 — 실패해도 키를
  바꾸지 말 것(재시도 시 같은 키 유지가 멱등성의 핵심).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 신규 vitest: 같은 idempotencyKey로 두 번 호출 시 문서가 1개만 생성되고
  라운드로빈 배정도 한 번만 일어나는지 확인(기존 테스트 파일들의 Firestore
  모킹 패턴 참고 — `server/operations.test.ts` 등)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
