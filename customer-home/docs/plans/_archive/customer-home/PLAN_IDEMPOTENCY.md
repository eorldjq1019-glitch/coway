# 상담 신청(consultations.create)에 멱등성 적용

## 배경
`server/routers.ts`의 `consultations.create` → `server/db/crm.ts`의
`createConsultationRequest`가 멱등성 키 없이 매번 새 Firestore 문서를 생성한다.
클라이언트 제출 버튼은 pending 중 비활성화되지만, 네트워크 타임아웃 후 사용자가
수동으로 다시 누르면 중복 상담 신청이 생성된다. `approveConsultationAsPartner`
(partners-recruiting, "이미 승인+코드발급됨 → 기존 값 그대로 반환")와 동일한
"먼저 확인, 있으면 기존 것 반환" 패턴을 적용한다.

## 작업

### 1. `server/db/crm.ts`
- `InsertConsultationRequest` 타입에 `idempotencyKey?: string` 필드 추가.
- 신규 함수 `getConsultationRequestByIdempotencyKey(key: string): Promise<ConsultationRequest | null>`
  — `consultationRequests` 컬렉션에서 `idempotencyKey` 필드로 조회(단일 필드
  equality라 복합 인덱스 불필요).
- `createConsultationRequest`는 그대로 두되(내부 로직 변경 없이), 저장 시
  `idempotencyKey: input.idempotencyKey ?? null`도 함께 저장하도록 `toFirestoreDoc`
  호출부에 필드 추가.

### 2. `server/routers.ts`의 `consultations.create`
- Zod 입력 스키마에 `idempotencyKey: z.string().uuid().optional()` 추가.
- mutation 핸들러 맨 앞, rate limit 체크 직후에: `input.idempotencyKey`가 있으면
  `getConsultationRequestByIdempotencyKey(input.idempotencyKey)`로 먼저 조회하고,
  이미 존재하면 **새로 생성하지 않고** 기존 문서 기준으로 지금과 동일한 응답
  형태(`{ id, portalToken, ... }` — 기존 반환 형태 그대로 확인 후 맞출 것)를
  반환하고 종료.
- 없으면 기존 로직대로 새로 생성.

### 3. `client/src/hooks/useHomeDialogs.ts`
- `createConsultation` mutation을 호출하는 지점에서, 다이얼로그가 열릴 때(또는
  컴포넌트 마운트 시) `crypto.randomUUID()`로 idempotencyKey를 한 번 생성해서
  state로 유지하고, 제출 시 mutate 입력에 포함시킬 것. **제출 성공 후에만
  키를 새로 갱신**(재시도 시 같은 키를 유지해야 멱등성이 의미 있음 — 실패해도
  키를 바꾸면 안 됨, 다이얼로그를 닫았다 다시 열 때만 새 키 발급).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 신규 vitest: 같은 idempotencyKey로 두 번 호출 시 Firestore 문서가 1개만
  생성되는지(모킹으로 검증 — 기존 테스트 파일들의 Firestore 모킹 패턴 참고)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
