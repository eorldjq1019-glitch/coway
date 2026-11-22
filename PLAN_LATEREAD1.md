---
intent: LATEREAD1 — 공개 읽기 캐시(cachedPublicRead)가 잠금을 잡은 뒤 Redis 를 다시 보지 않고 바로 loader 를 불러, 앞 요청이 적재·잠금 해제를 끝낸 뒤 늦게 도착한 요청(Supabase 확인이 늦게 끝난 요청)이 Firestore 를 또 읽는다. 시험 sup5b3 1번이 실제 네트워크 응답 간격에 따라 cprCalls 2·3 으로 흔들려 하네스가 실패한다. 시험 흉내로 늦은 도착을 고정해 실패를 재현하고, 잠금 안에서 Redis 를 한 번 다시 읽어 고친다
risk: medium
bundle: "배포 직전 하네스를 막는 기존 결함(운영 14d9a5e 에서도 실패) 하나의 구현 한 곳과 그 재현 시험이라 단독 처리"
owns:
  - "customer-home/server/db/publicReadCache.ts"
  - "customer-home/server/sup5b3.test.ts"
tests_checked: "클로드·서브에이전트가 11-22 레인 HEAD ad61e38 에서 확인: 실패 단언은 sup5b3.test.ts 92줄 expect(cprCalls).toBe(1) 하나(노트북 로그 10건 모두 92:22, 75·77줄 실패 0건). 시험 1의 cachedPublicRead 구간은 fetch 를 흉내 내지 않아 checkSupabaseSnapshot(server/db/loadLock.ts 133줄)이 https://mock.supabase.co 로 실제 요청을 보내고 응답 간격이 환경마다 달라진다. publicReadCache.ts 106줄 Supabase 확인 뒤 115줄 inFlight 중복 제거, 141-149줄 withLoadLock 적재 함수가 144줄에서 Redis 재확인 없이 loader 를 부른다. 앞 호출이 loadLock.ts 55줄 dataKey 쓰기 → 66줄 잠금 DEL → publicReadCache.ts 167줄 inFlight 삭제까지 끝낸 뒤 도착한 호출은 빈 잠금을 다시 잡아 loader 를 또 부른다. cachedPublicRead 를 쓰는 시험 20개(server/*.test.ts, 아래 verify 목록) 중 잠금 시점에 Redis 키가 있는데 재적재를 기대하는 시험은 grep 상 없다. 10-16 이후 세 파일 변경 없음 — 회귀 커밋 없이 처음부터 시간 의존 시험."
owns_source: "클로드가 직접 읽음: publicReadCache.ts 74줄 cachedPublicRead 시작, 89줄 const redis = getRedis(), 90-103줄 Redis 확인(92줄 redis.get 제네릭으로 `pub:v1:${key}` 를 읽는 형식), 105-111줄 Supabase 확인, 114-170줄 inFlight·withLoadLock(142줄 key, 143줄 적재 화살표 함수 여는 줄, 144줄 const freshData = await loader();). sup5b3.test.ts 44-66줄(45줄 originalFetch, 47-61줄 beforeEach, 62-65줄 afterEach 가 fetch 를 되돌림), 67-94줄 시험 1(84줄 빈 줄, 85줄 let cprCalls = 0;, 86줄 cprLoader, 87-93줄 Promise.all 과 단언)."
verify: cd customer-home && npx vitest run server/sup5b3.test.ts server/publicReadCache.test.ts server/sup5b.hidden-reviews.test.ts server/sup5b.invalidate.test.ts server/sup5b.read-order.test.ts server/sup5b.refresh-cron.test.ts server/sup5b2.test.ts server/sup5b4.test.ts server/firestoreBreaker.test.ts server/b6e.settings.test.ts server/final3.test.ts server/fx1.test.ts server/fx1b.test.ts server/fx2a.test.ts server/homeLayout.published.test.ts server/prc2.test.ts server/pricingRules.b4b.test.ts server/pricingRules.failure.test.ts server/rd2.ruleEdit.test.ts server/store.product.test.ts server/sup5b5.test.ts server/supabaseSnapshots.test.ts server/supc.test.ts server/supc2.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# LATEREAD1 — 공개 읽기 캐시: 잠금 안에서 Redis 재확인

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 이 두 파일 말고는 고치지 마라.

## 할 일 (순서대로)

### 1. 실패하는 시험 먼저 — `server/sup5b3.test.ts` 시험 1 (67줄 `it("1. 서버 3개 흉내: ...`)

85줄 `    let cprCalls = 0;` 바로 위(84줄 빈 줄 자리)에 아래 5줄을 넣는다. 늦게 도착하는 Supabase 확인 응답을 0·80·160ms 로 고정하고 실제 네트워크를 쓰지 않게 한다. fetch 는 afterEach(63줄)가 되돌린다.

```ts
    let snapSeq = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("public_snapshots")) await new Promise((r) => setTimeout(r, [0, 80, 160][snapSeq++] ?? 0));
      return { ok: false };
    }) as unknown as typeof fetch;
```

이 상태로 `npx vitest run server/sup5b3.test.ts` 를 돌려 92줄 `expect(cprCalls).toBe(1)` 이 `expected 3 to be 1` 로 실패하는 것을 확인한다(2단계 전). 시험 1의 다른 단언(75·76·77·82·83·92·93줄)과 시험 이름은 그대로 둔다.

### 2. 구현 — `server/db/publicReadCache.ts` 143-144줄

withLoadLock 에 넘기는 적재 함수 안, 143줄 `            async () => {` 와 144줄 `              const freshData = await loader();` 사이에 아래를 넣는다. `redis` 는 89줄의 `const redis = getRedis();` 변수다. 189줄의 다른 `getRedis()` 는 건드리지 마라.

```ts
              if (redis) {
                try {
                  const ready = await redis.get<string | T>(`pub:v1:${key}`);
                  if (ready !== null && ready !== undefined) return typeof ready === "string" ? JSON.parse(ready) : ready;
                } catch {
                  // 재확인 실패는 적재로 진행
                }
              }
```

잠금 보유자는 loadLock.ts 55줄에서 데이터 키를 쓴 뒤 66줄에서 잠금을 풀므로, 늦게 잠금을 잡은 요청은 이 재확인에서 앞 요청의 결과를 받는다. 재확인으로 돌려준 값은 145-147줄(차단기 닫기·primePublicRead)을 타지 않는 것이 의도다.

### 3. verify 의 24개 시험 파일을 모두 돌려 통과를 확인한다.

## 허용

- 위 두 파일의 지정한 자리만 고친다.
- 끝나면 커밋한다:

git commit -m "fix(cache): LATEREAD1 공개 읽기 캐시 잠금 안 Redis 재확인 — 늦게 온 요청의 중복 적재 차단, sup5b3 늦은 도착 고정"

## 금지

- 92줄 단언 `toBe(1)` 을 바꾸거나 시험 1을 skip·삭제하지 마라.
- server/db/loadLock.ts 에 재확인을 넣지 마라(catalogLoad.ts 98줄 잠금 보유자가 옛 `pub:v1:catalog` 를 돌려주게 되고 scripts/flush-public-cache.mjs 37줄이 그 키를 지우지 않는다).
- inFlight 위치(115줄)를 옮기거나 Supabase 확인(106줄)·Redis 확인(90-103줄) 순서를 바꾸지 마라.
- fetch 흉내를 즉시 응답(지연 없음)으로만 넣어 결함을 가리지 마라 — 1단계의 0·80·160ms 지연 그대로.
- 다른 시험 파일을 고치지 마라. 고칠 자리는 publicReadCache.ts:143 과 sup5b3.test.ts:85 두 곳뿐이다.
