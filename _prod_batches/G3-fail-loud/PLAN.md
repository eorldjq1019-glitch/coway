---
intent: 설정이 없으면 "되는 척"하는 폴백 5곳을 제거한다 — R2 없으면 업로드 없이 성공 URL 반환, Redis 없으면 인메모리 레이트리밋(서버리스에서 무력), 서비스계정 파싱 실패 시 자격증명 없이 기동, 카탈로그 실패 시 하드코딩 상품·가격 노출, 실패를 삼키는 catch{} 4곳. 상담 멱등성은 check-then-add 레이스를 문서ID create()로 바꾼다
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/storage.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/rateLimit.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/firestore.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/supabase.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/catalog.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/catalogErrors.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/catalogFallback.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/crm.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/syncFailures.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/consultations.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/products.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/failloud.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/consultations.idempotency.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomeProducts.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/CatalogUnavailable.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/Home.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && npm test -- server/failloud.test.ts server/consultations.idempotency.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G3 — 조용한 폴백 제거(fail-loud) + 멱등성

> **실행 순서: G2 완료 후.** `routers/consultations.ts`·`products.ts`·`locales/*.json`을 G2가 먼저 건드린다. 시작 전 `git log -1 -- server/_core/trpc.ts`로 G2 커밋이 있는지 확인하고 보고에 적는다.

## 사실(파일:줄, 직접 확인함)
- `server/storage.ts:70-71` R2 없으면 업로드 없이 `{ url: "/assets/<key>" }` 반환.
- `server/rateLimit.ts:37-47` Upstash 없으면 인메모리 Map 폴백, 경고 없음.
- `server/_core/firestore.ts:44-51` `cert(sa)` 실패 시 warn 후 `projectId`만으로 초기화(로컬에서 실제 발생 중), 기본값 `"coway-8b64e"` 하드코딩(:31 부근).
- `server/db/catalog.ts:94` `getPublishedProducts`가 실패·0건이면 `DEFAULT_FALLBACK_PRODUCTS`(:107-111) 반환. `listAllAdminProducts`(:114-131)도 같은 폴백 사용. catalog.ts는 **이미 212줄**.
- `client/src/hooks/useHomeProducts.ts:67-68` DB 응답 비면 localStorage → `defaultProducts`.
- `server/routers/consultations.ts:91,109,124,144` `catch { /* ignore */ }`. `:21` `idempotencyKey: z.string().uuid().optional()`, `:44-53` 조회 후 `add()`. 클라이언트 `useHomeDialogs.ts:55,61`은 `crypto.randomUUID()`를 항상 보낸다.

## 할 일
공통: 프로덕션 판정은 `ENV` 싱글톤이 아니라 **호출 시점의 `process.env.NODE_ENV === "production"`** 을 읽는 작은 헬퍼 `isProd()`로(테스트에서 env 조작이 반영되도록). 각 모듈 안에 두거나 `server/_core/supabase.ts`처럼 이미 있는 유틸을 쓴다(env.ts 수정 금지).

1. **`storage.ts`**: `getR2Client()`가 null이고 `isProd()`면 `throw new Error("STORAGE_NOT_CONFIGURED: R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY missing")`. 개발에서만 기존 `/assets/` 폴백 + `console.warn` 1줄("R2 미설정: 실제 업로드 안 됨"). `storageGet`·`storageGetSignedUrl`도 동일 기준.
2. **`rateLimit.ts`**: Redis 미설정 + `isProd()`이면 `assertRateLimit`이 `TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "RATE_LIMIT_NOT_CONFIGURED" })`로 fail-closed. 개발은 인메모리 유지 + 모듈 로드 시 경고 1줄.
3. **`firestore.ts`**: `isProd()`에서 서비스계정 파싱·`cert()` 실패 시 throw. 개발만 projectId 폴백 + 경고. 하드코딩 `"coway-8b64e"` → `process.env.VITE_FIREBASE_PROJECT_ID ?? sa.project_id ?? ""`, 빈 값이면 throw.
4. **카탈로그 폴백 제거(서버)**: `server/db/catalogErrors.ts` 신설 — `export class CatalogUnavailableError extends Error { code = "CATALOG_UNAVAILABLE" }`. `catalog.ts`의 `getPublishedProducts`·`listAllAdminProducts` 모두: Firestore 실패 시 `CatalogUnavailableError` throw, **0건은 빈 배열 정상 반환**. `catalogFallback.ts`와 `DEFAULT_FALLBACK_PRODUCTS` 참조를 전부 제거하고 파일 삭제(다른 참조가 있으면 grep 결과와 함께 보고 후 제거). `routers/products.ts`(및 이 두 함수를 쓰는 다른 라우터)에서 `CatalogUnavailableError`를 잡아 `TRPCError({ code: "SERVICE_UNAVAILABLE", message: "CATALOG_UNAVAILABLE" })`로 변환. DB 계층은 tRPC를 import하지 않는다. 폴백 제거로 catalog.ts는 **200줄 이하**가 되어야 한다(안 되면 admin 목록 함수를 `catalogAdmin.ts`로 분리).
5. **카탈로그 폴백 제거(클라이언트)**: `useHomeProducts.ts`에서 `defaultProducts` 폴백과 **비관리자 경로의 localStorage 폴백**을 제거. 반환에 `status: "loading" | "ready" | "empty" | "error"`와 `refetch` 추가. 관리자 프리뷰의 localStorage 우선은 유지. `Home.tsx`는 **화면을 통째로 바꾸지 않고**, `status==="error"`일 때 상단에 `CatalogUnavailable.tsx` 배너(문구 "상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요" + 재시도 버튼, 8개 locale 키 `home.catalogUnavailable.*`)를 얹는다. 나머지 UI(주거 선택·내비게이션)는 그대로 동작. `defaultProducts`가 테스트·타입에서 쓰이면 그 참조는 유지하고 폴백 사용만 끊는다.
6. **삼킨 예외**: `server/db/syncFailures.ts` 신설 — `export async function recordSyncFailure(input: { stage: string; consultationId: string; message: string }): Promise<void>` → `sync_failures` 컬렉션에 `{ ...input, createdAt: new Date() }` 기록, 기록 실패는 `captureServerError`만. `consultations.ts`의 4개 `catch {}` → `catch (e) { captureServerError(e, { stage, consultationId: id }); await recordSyncFailure({ stage, consultationId: id, message: e instanceof Error ? e.message : String(e) }); }`. stage 이름: `leadAutomations`·`operatorNotify`·`referral`·`supabaseSync`(각 위치에 맞게). 상담 생성 자체는 계속 성공 처리.
7. **`supabase.ts`**: `export function isSupabaseConfigured(): boolean` 추가. `consultations.ts`의 Supabase 동기화는 미설정이면 건너뛰고 `isProd()`일 때만 `recordSyncFailure({ stage: "supabaseSync", ..., message: "not configured" })`.
8. **멱등성**: `consultations.ts:21` `idempotencyKey: z.string().uuid()` **필수**로. `crm.ts` `createConsultationRequest`는 문서 ID를 `idempotencyKey`로 고정하고 `docRef.create(...)` 사용(`runTransaction` 불필요 — `create()`는 문서가 있으면 실패하는 원자 연산). `ALREADY_EXISTS`(gRPC code 6 / `err.code === 6` 또는 메시지 포함)면 `getConsultationRequestById(key)`로 기존 문서를 읽어 라우터가 `{ id, portalToken, portalExpiresAt }`를 반환. 기존 `getConsultationRequestByIdempotencyKey`·사전 조회 블록은 삭제(문서 ID가 곧 키). crm.ts가 200줄을 넘으면 `syncFailures.ts`처럼 분리.
9. **테스트**: `failloud.test.ts` — `vi.stubEnv("NODE_ENV","production")`으로 (a) R2 env 없음 → `storagePut` reject, (b) Upstash 없음 → `assertRateLimit` reject, (c) `vi.stubEnv("NODE_ENV","development")`에서는 둘 다 통과(`vi.unstubAllEnvs` 정리). `consultations.idempotency.test.ts`는 기존 방식(`vi.mock("./db")`)을 유지하고 — `createConsultationRequest` 목이 2번째 호출에서 `{ code: 6 }` 에러를 던지게, `getConsultationRequestById` 목이 기존 문서를 돌려주게 해서 같은 키 2회 → 같은 id·portalToken 반환을 검증. `idempotencyKey` 누락 시 zod 오류도 검증.

## 하지 말 것
- `env.ts`·`index.ts`·`app.ts`(G1), `trpc.ts`·`sdk.ts`·`cookies.ts`(G2) 수정 금지. `monitoring.ts`는 import만.
- **파일 200줄 초과 금지**(코빌 규정). 신규 로직은 신규 파일(`catalogErrors.ts`, `syncFailures.ts`)로.
- 개발 환경(`NODE_ENV !== "production"`)의 기존 동작을 깨지 않는다(폴백 유지 + 경고).

## 보고
diff 요약 / 하네스 마지막 6줄 / 두 테스트 출력 / `DEFAULT_FALLBACK_PRODUCTS`·`catalogFallback`·`defaultProducts` 잔여 참조 grep / catalog.ts·crm.ts 최종 줄 수 / G2 선행 커밋 확인 결과
