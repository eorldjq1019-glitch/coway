# REPORT_PH3D_TRACKIP

**작업 일시**: 2026-09-30  
**Attempt**: 1  
**Risk**: low

---

## 1. 수정 파일 목록 (owns 대조)

| 파일 | owns 포함 | 변경 내용 |
|------|-----------|-----------|
| `partners-recruiting/server/track.ts` | ✅ | IP 추출 로직 교체 |
| `partners-recruiting/server/track.ratelimit.test.ts` | ✅ | createMockReq ip 속성 추가 + 테스트 (d) 추가 |
| `_prod_batches/PH3d-trackip/PROGRESS.md` | ✅ | 진행 기록 |
| `REPORT_PH3D_TRACKIP.md` | ✅ | 본 보고서 |

owns 밖 파일 수정: **없음**

---

## 2. 변경 내용 요약

### track.ts — IP 추출 방식 통일

**Before (3줄, x-forwarded-for 직접 파싱):**
```ts
const xff = req.headers["x-forwarded-for"];
const rawIp = typeof xff === "string" ? xff.split(",")[0].trim() : (Array.isArray(xff) ? xff[0].split(",")[0].trim() : req.socket.remoteAddress);
const ip = rawIp || "127.0.0.1";
```

**After (1줄, req.ip 사용):**
```ts
const ip = (req.ip || "unknown").split(",")[0].trim();
```

`api/index.ts` 에 `app.set("trust proxy", 1)` 이 설정되어 있으므로 Express가 `req.ip` 에 신뢰 프록시 체인의 첫 번째 실제 클라이언트 IP를 세팅한다. tRPC 미들웨어(`server/routers.ts`)도 동일한 방식을 쓰며 프로덕션에서 429를 정상 발급한다(실측).

### track.ratelimit.test.ts — Mock 수정 + 4번째 테스트 추가

- `createMockReq`에 `ip` 속성 추가 → `req.ip` 읽는 수정된 프로덕션 코드와 일치
- 테스트 (d) 추가: 동일한 `x-forwarded-for` 값이어도 `req.ip`가 다르면 버킷이 독립됨을 검증  
  ipA 60회(200) → ipA 61회째(429), ipB는 여전히 200

---

## 3. git diff — partners-recruiting/server/track.ts

```diff
diff --git a/partners-recruiting/server/track.ts b/partners-recruiting/server/track.ts
index 4fffc7b..ea2b350 100644
--- a/partners-recruiting/server/track.ts
+++ b/partners-recruiting/server/track.ts
@@ -25,9 +25,7 @@ export function classifyUserAgent(ua: string | undefined): "mobile" | "desktop"
 }
 
 export async function handlePartnersTrack(req: Request, res: Response): Promise<void> {
-  const xff = req.headers["x-forwarded-for"];
-  const rawIp = typeof xff === "string" ? xff.split(",")[0].trim() : (Array.isArray(xff) ? xff[0].split(",")[0].trim() : req.socket.remoteAddress);
-  const ip = rawIp || "127.0.0.1";
+  const ip = (req.ip || "unknown").split(",")[0].trim();
   try {
     await assertRateLimit(`track:${ip}`, { maxRequests: 60, windowMs: 60_000 });
   } catch (err: any) {
```

---

## 4. verify 실행 결과 (exit 0)

```
명령: cd partners-recruiting && npx vitest run server/track.ratelimit.test.ts server/rateLimit.trpc.test.ts server/rateLimit.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

stderr | server/rateLimit.trpc.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/rateLimit.trpc.test.ts (1 test) 2ms
stderr | server/rateLimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/track.ratelimit.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/rateLimit.test.ts (4 tests) 6ms
 ✓ server/track.ratelimit.test.ts (4 tests) 29ms

 Test Files  3 passed (3)
      Tests  9 passed (9)
   Start at  16:20:00
   Duration  1.00s (transform 156ms, setup 71ms, collect 342ms, tests 37ms, environment 1ms, prepare 888ms)

Exit code: 0
```

---

## 5. 처리하지 못한 항목

없음. 계획 5개 항목 전부 완료.

---

## 6. 범위 밖에서 발견한 사항

- `track.ts` L60: 기존 코드에 `const clientIp = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";` 가 여전히 존재 — 이 변수는 `ipHash` 계산에만 쓰이며, 레이트리밋과 무관한 해시값 생성 목적이다. PLAN.md가 이 줄을 건드리지 말라고 명시하지 않았고 429·한도·fail-open 동작에 영향 없으므로 그대로 두었다(범위 밖). 주의: 이 `clientIp` 도 `req.ip` 로 통일하면 IP 해시 일관성이 높아지지만, owns 계약 확인 후 별도 배치로 처리 권장.

---

## 7. open 항목 상태

> 이 수정 뒤에도 프로덕션 api track 에 429 가 나오지 않으면 다른 원인이 있는 것이므로 클로드가 프로덕션에서 다시 조사한다

→ 프로덕션 배포 후 클로드가 재조사 예정. 현재 코드 수정은 완료.
