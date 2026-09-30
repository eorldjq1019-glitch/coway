# PH3b — onError 기록 정책 정정(4xx만 건너뜀) + fail-open 테스트 보강 보고서

## 1. 개요 및 요약
- **목적**: tRPC `onError` 가 `INTERNAL_SERVER_ERROR` 만 기록하여 `SERVICE_UNAVAILABLE`, `BAD_GATEWAY` 등 5xx 장애가 누락되던 문제를 해결. 14개 4xx 클라이언트 에러 코드만 건너뛰고 5xx 및 알 수 없는 에러 코드는 전건 서버 에러로 기록하도록 정책 정정.
- **Fail-open 테스트 보강**: `customer-home` 및 `partners-recruiting` 의 `track.ratelimit.test.ts` 에서 `assertRateLimit` spy 호출 여부(`expect(spy).toHaveBeenCalled()`)를 검증하여 mock 가로챔 무결성 확보.
- **제약 준수**:
  - `@trpc/server/http` import 배제 (로컬 node_modules 손상 방지, 14개 4xx 코드 직접 선언).
  - `customer-home/server/_core/app.ts` 200줄 이하 엄격 준수 (정확히 200줄).
  - TS Strict Mode 및 Anti-! 규칙 준수.
  - 커밋, push, 세컨드브레인 쓰기 미실행.

---

## 2. 파일 변경 내역 및 줄 수

### 생성 파일
1. `customer-home/server/_core/trpcErrorPolicy.ts` (21줄)
2. `customer-home/server/_core/trpcErrorPolicy.test.ts` (36줄)
3. `partners-recruiting/server/_core/trpcErrorPolicy.ts` (22줄)
4. `partners-recruiting/server/_core/trpcErrorPolicy.test.ts` (36줄)
5. `_prod_batches/PH3b-errorpolicy/PROGRESS.md`

### 수정 파일
1. `customer-home/server/_core/app.ts` (정확히 200줄, check-artifacts 및 node 줄 수 검증 완료)
2. `customer-home/server/track.ratelimit.test.ts`
3. `partners-recruiting/api/index.ts`
4. `partners-recruiting/server/_core/index.ts`
5. `partners-recruiting/server/track.ratelimit.test.ts`

### `git diff --stat`
```text
 customer-home/server/_core/app.ts                  | 3 ++-
 customer-home/server/track.ratelimit.test.ts       | 1 +
 partners-recruiting/api/index.ts                   | 3 ++-
 partners-recruiting/server/_core/index.ts          | 3 ++-
 partners-recruiting/server/track.ratelimit.test.ts | 3 ++-
 5 files changed, 9 insertions(+), 4 deletions(-)
```

---

## 3. verify 3회 연속 실행 결과 원문 (exit code 0)

실행 명령:
`cmd.exe /c "cd customer-home && npx vitest run server/_core/trpcErrorPolicy.test.ts server/track.ratelimit.test.ts && cd ../partners-recruiting && npx vitest run server/_core/trpcErrorPolicy.test.ts server/track.ratelimit.test.ts"`

### [Run 1]
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/_core/trpcErrorPolicy.test.ts (22 tests) 5ms
stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 21ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  15:25:52
   Duration  1.49s (transform 136ms, setup 31ms, collect 891ms, tests 26ms, environment 0ms, prepare 499ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/_core/trpcErrorPolicy.test.ts (22 tests) 4ms
stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 23ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  15:25:56
   Duration  783ms (transform 91ms, setup 38ms, collect 161ms, tests 27ms, environment 1ms, prepare 545ms)
```

### [Run 2]
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/_core/trpcErrorPolicy.test.ts (22 tests) 3ms
stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 20ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  15:26:03
   Duration  1.33s (transform 124ms, setup 32ms, collect 784ms, tests 23ms, environment 0ms, prepare 475ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/_core/trpcErrorPolicy.test.ts (22 tests) 4ms
stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 21ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  15:26:06
   Duration  761ms (transform 97ms, setup 35ms, collect 154ms, tests 25ms, environment 0ms, prepare 534ms)
```

### [Run 3]
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/_core/trpcErrorPolicy.test.ts (22 tests) 4ms
stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 24ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  15:26:14
   Duration  1.77s (transform 142ms, setup 45ms, collect 870ms, tests 28ms, environment 1ms, prepare 557ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/_core/trpcErrorPolicy.test.ts (22 tests) 6ms
stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/track.ratelimit.test.ts (3 tests) 33ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  15:26:18
   Duration  1.07s (transform 138ms, setup 56ms, collect 297ms, tests 39ms, environment 1ms, prepare 732ms)
```
