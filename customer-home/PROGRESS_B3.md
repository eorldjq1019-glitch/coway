# PROGRESS_B3.md — COWAY-LEFTOVER-B3 진행 및 완료 보고

## 0. 200줄 게이트 원문 (시작 전 & 완료 후)

### 시작 전
```
   86 server/db/admin.systemConfig.ts
```

### 완료 후
```
   89 server/db/admin.systemConfig.ts
```
-> 89줄 ≤ 200줄 100% 준수 완료.

---

## 1. 항목별 붉음 / 초록 진행 원문

### 항목 1: `server/db/admin.systemConfig.ts:20-38` — 상수 분리 및 우선순위 조정
- **붉음 (원문)**:
  - `review_leftoverB3.txt` P1: `isServerSecretKey("webhook_url")`이 `_url` 예외 때문에 `false`. `webhook_url`·`dsn_url` 같은 URL-비밀 키가 누출 위험.
- **초록 (원문)**:
  - `STRONG_SECRET_WORDS = ["secret", "token", "jwt", "signing", "password", "passwd", "private", "bearer", "credential", "webhook", "dsn", "service_account", "service_json", "access_key", "connection_string", "upstash", "redis", "smtp", "oauth", "gateway_key"]`
  - `WEAK_SECRET_WORDS = ["api", "sms", "kakao"]`
  - `NON_SECRET_SUFFIXES = ["_label", "_title", "_name", "_desc", "_description", "_url", "_enabled", "_count", "_limit", "_days"]`
  - 우선순위:
    ① `inputIsSecret === 1` → true
    ② `k.startsWith("llm.")` → true
    ③ `STRONG_SECRET_WORDS.some((w) => k.includes(w))` → true
    ④ `NON_SECRET_SUFFIXES.some((s) => k.endsWith(s))` → false
    ⑤ `WEAK_SECRET_WORDS.some((w) => k.includes(w))` → true
    ⑥ false
  - 화살표 함수 콜백 적용 (`(w) => k.includes(w)`, `(s) => k.endsWith(s)`).

### 항목 2: `server/routers/systemConfig.test.ts` — 단언 수정 및 변형/동적 단언 추가
- **붉음 (원문)**:
  - `:177` `notification_token_label` 기대값(false)이 새 우선순위(token이 강한 비밀어)에서 true로 뒤집힘.
  - 변형 15종 및 동적 단언, `listPublicSystemConfigs` 변형 부재.
- **초록 (원문)**:
  - `:177` `expect(isServerSecretKey("notification_token_label")).toBe(true);` 단언 교체 완료.
  - 15종 변형 단언 추가 통과:
    `webhook_url` true, `slack_webhook_url` true, `dsn_url` true, `sentry_dsn` true, `redis_url` true, `smtp_pass` true, `aws_access_key` true, `pg_connection_string` true, `api_base_url` false, `sms_daily_limit` false, `kakao_channel_name` false, `homepage_banner_title` false, `JWT_SIGNING_KEY` true, `("foo_label", 1)` true, `llm.gemini_label` true.
  - 스텁 차단용 동적 단언 1개 통과:
    `["a","b","c"].map((p) => p + "_webhook_url")` 전부 true, `["a","b","c"].map((p) => p + "_banner_title")` 전부 false.
  - `listPublicSystemConfigs` 변형 단언 추가 통과:
    `{ id:"slack_webhook_url", key:"slack_webhook_url", isSecret:0, valueJson:"https://hooks.slack.com/services/T/B/xxx" }` → 제외
    `{ id:"api_base_url", key:"api_base_url", isSecret:0, valueJson:"https://api.coway.test" }` → 포함
    `{ id:"site_title", …, valueJson:"코웨이" }` → 포함.
  - 테스트 결과:
    ```
    ✓ server/routers/systemConfig.test.ts (12 tests) 15ms
    ```

---

## 2. 완료 조건 검증 결과 (원문)

### (1) `npx tsc --noEmit -p .`
```
exit 0 (0 errors)
```

### (2) `wc -l server/db/admin.systemConfig.ts`
```
89 server/db/admin.systemConfig.ts
```
-> ≤200줄 통과.

### (3) `npx vitest run server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts server/moduleSurface.test.ts server/admin.approval.test.ts`
```
 ✓ server/routers/systemConfig.test.ts (12 tests) 15ms
 ✓ server/moduleSurface.test.ts (8 tests) 11ms
 ✓ server/routers/systemConfigs.test.ts (5 tests) 8ms
stderr | server/admin.approval.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/admin.approval.test.ts (9 tests) 13ms

 Test Files  4 passed (4)
      Tests  34 passed (34)
   Start at  07:45:50
   Duration  3.80s (transform 1.70s, setup 62ms, collect 7.15s, tests 47ms, environment 1ms, prepare 720ms)
```

### (4) `npm run harness` 35/35 전체 통과 (요약 행 원문)
```
------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 60.92초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (5) `git status --short` 원문 (owns 범위 대조)
```
 M server/db/admin.systemConfig.ts
 M server/routers/systemConfig.test.ts
?? PROGRESS_B3.md
?? REPORT_COWAY_LEFTOVER_B3.md
```
-> owns 4개 파일 외 수정 0건.

### (6) `git log --oneline -1`
```
8e6f1da 가격 운영 C Leaf 잔여 — 요금 정수·0~99,999,999 범위 검증(pricingBulk·productPricingSchema·products), CSV 파서 RFC4180(따옴표 안 쉼표·"" 이스케이프·미닫힘 행 거부), 테스트 기대값·변형 추가 (COWAY-FIX-C §6/C_2 커밋 누락분 + LEFTOVER-BC-FIX 항목 4 + LEFTOVER-BC-TESTS; sol 검수 승인 09-17)
```
-> 커밋 0회 (PLAN.md 계약 준수: `커밋 금지`, `push 금지`).
