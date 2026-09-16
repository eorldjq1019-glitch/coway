# REPORT_COWAY_LEFTOVER_B3.md

## 1. 개요 및 작업 요약
- **목적**: B Leaf 잔여물 3차 정정 (sol 3차 검수 P1 1건 해결 — `isServerSecretKey` 우선순위를 '강한 비밀어 > 접미 예외 > 약한 비밀어'로 조정하여 `webhook_url`, `dsn_url` 등 URL-비밀 키 누출 차단)
- **작업 내용**:
  1. `server/db/admin.systemConfig.ts:20-38`:
     - 상수 3종 분리: `STRONG_SECRET_WORDS` (20개 단어), `WEAK_SECRET_WORDS` (api, sms, kakao), `NON_SECRET_SUFFIXES` (10개 접미사, `_url` 유지).
     - `isServerSecretKey` 우선순위:
       ① `inputIsSecret === 1` → true
       ② `k.startsWith("llm.")` → true
       ③ `STRONG_SECRET_WORDS.some((w) => k.includes(w))` → true
       ④ `NON_SECRET_SUFFIXES.some((s) => k.endsWith(s))` → false
       ⑤ `WEAK_SECRET_WORDS.some((w) => k.includes(w))` → true
       ⑥ false
     - 콜백 화살표 함수 강제 적용 (`(w) => k.includes(w)`, `(s) => k.endsWith(s)`).
  2. `server/routers/systemConfig.test.ts`:
     - 기존 판정 단언 중 유일하게 뒤집히는 `:177` `notification_token_label` 교체:
       ```typescript
       // 교체 전: expect(isServerSecretKey("notification_token_label")).toBe(false);
       // 교체 후: token 은 STRONG_SECRET_WORDS 에 속하므로 접미 예외(_label)보다 우선하여 true
       expect(isServerSecretKey("notification_token_label")).toBe(true);
       ```
     - 15종 변형 단언 추가 (`webhook_url` true, `slack_webhook_url` true, `dsn_url` true, `sentry_dsn` true, `redis_url` true, `smtp_pass` true, `aws_access_key` true, `pg_connection_string` true, `api_base_url` false, `sms_daily_limit` false, `kakao_channel_name` false, `homepage_banner_title` false, `JWT_SIGNING_KEY` true, `("foo_label", 1)` true, `llm.gemini_label` true).
     - 스텁 차단용 동적 단언 추가: `["a","b","c"].map((p) => p + "_webhook_url")` all true, `["a","b","c"].map((p) => p + "_banner_title")` all false.
     - `listPublicSystemConfigs` 변형 단언 추가: `slack_webhook_url` 제외, `api_base_url` 포함, `site_title` 포함.

---

## 2. owns 수정 파일 목록 대조
계약된 `owns` 4개 파일 외 수정 0건 확인:
- [x] `server/db/admin.systemConfig.ts` (수정: 89줄 ≤ 200줄)
- [x] `server/routers/systemConfig.test.ts` (수정: :177 교체 및 신규 변형/동적 단언 3개 it 블록 추가)
- [x] `PROGRESS_B3.md` (신규 생성)
- [x] `REPORT_COWAY_LEFTOVER_B3.md` (신규 생성)

---

## 3. 200줄 원칙 검증 (`wc -l`)
```
89 server/db/admin.systemConfig.ts
```
-> 89줄 ≤ 200줄 완벽 준수.

---

## 4. 검증 게이트 실행 결과

### (1) TypeScript 컴파일 (`npx tsc --noEmit -p .`)
- Exit code: 0 (에러 0건)

### (2) 타겟 테스트 스위트 (4개 파일)
- 명령어: `npx vitest run server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts server/moduleSurface.test.ts server/admin.approval.test.ts`
- 결과:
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

### (3) 전체 검증 하네스 (`npm run harness`)
- 명령어: `npm run harness`
- 결과: **35 / 35 통과 (100% PASS)**
```
------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 60.92초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (4) Git 상태
- `git status --short`:
```
 M server/db/admin.systemConfig.ts
 M server/routers/systemConfig.test.ts
?? PROGRESS_B3.md
?? REPORT_COWAY_LEFTOVER_B3.md
```
- `git log --oneline -1`:
```
8e6f1da 가격 운영 C Leaf 잔여 — 요금 정수·0~99,999,999 범위 검증(pricingBulk·productPricingSchema·products), CSV 파서 RFC4180(따옴표 안 쉼표·"" 이스케이프·미닫힘 행 거부), 테스트 기대값·변형 추가 (COWAY-FIX-C §6/C_2 커밋 누락분 + LEFTOVER-BC-FIX 항목 4 + LEFTOVER-BC-TESTS; sol 검수 승인 09-17)
```
- 커밋 0회 (PLAN.md 계약 명시 준수: `커밋 금지`, `push 금지`, `git log --oneline -1 = 8e6f1da`).

---

## 5. 미완료 항목 및 발견 사항
- 처리하지 못한 항목: **0건** (PLAN.md 2대 항목 전건 완결)
- 범위 밖이라 안 고친 사항: **없음**
- Git 커밋 및 푸시: PLAN.md 및 sol 검수 지침에 따라 커밋을 수행하지 않고 uncommitted working tree 상태로 대기.
