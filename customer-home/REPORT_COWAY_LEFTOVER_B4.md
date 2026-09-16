# REPORT_COWAY_LEFTOVER_B4.md

## 1. 개요 및 작업 요약
- **목적**: B Leaf 잔여물 4차 정정 (sol 4차 검수 `review_leftoverB4.txt` 해결)
  - 이름 휴리스틱에만 의존하던 공개 API(`systemConfigs.public` / `listPublicSystemConfigs`)를 **엄격한 허용목록(Allowlist) 방식**으로 전환하여 임의의 미인가 설정 및 비밀 설정의 외부 노출을 원천 차단.
  - 관리자 마스킹용 휴리스틱(`isServerSecretKey`)을 `토글/라벨 접미 예외 → 강한 단어(URL·DB·키 계열) → 약한 단어` 순으로 재정렬하여 `_enabled` 오탐 방지 및 URL·토큰·인증서류 비밀 키를 안전하게 판별.
- **핵심 작업 내용**:
  1. `server/db/admin.systemConfig.ts`:
     - `PUBLIC_CONFIG_KEYS = new Set(["contact", "bundle_discount", "affiliate_card", "business_info"])` 정의 (**export 금지**, 모듈 내부 상수로 관리하여 `moduleSurface.test.ts` 인터페이스 무결성 보존).
     - `listPublicSystemConfigs` 필터:
       `PUBLIC_CONFIG_KEYS.has(item.id) && item.key === item.id && item.isSecret !== 1 && !isServerSecretKey(item.id)`
       (반환 형태 `{ key, valueJson }` 보존).
     - `isServerSecretKey` 우선순위 및 규칙 재정렬:
       ① `inputIsSecret === 1` → true
       ② `k.startsWith("llm.")` → true
       ③ `NON_SECRET_SUFFIXES` (토글/라벨 접미 9종, `_url` 제거) → false
       ④ `STRONG_SECRET_WORDS` (기존 20종 + `_url`, `_uri`, `database`, `mongodb`, `postgres`, `pg_`, `amqp`, `_pat`, `encryption`, `cert`, `pem`) → true
       ⑤ `WEAK_SECRET_WORDS` (`api`, `sms`, `kakao`) → true
       ⑥ false
     - 콜백 화살표 함수 강제: `(s) => k.endsWith(s)`, `(w) => k.includes(w)`.
     - 파일 줄 수: 137줄 (≤ 200줄 규칙 100% 준수).
  2. `server/routers/systemConfig.test.ts`:
     - 판정 단언 갱신: `notification_token_label` → false (`_label` 접미 예외), `api_base_url` → true (`_url` 제거 및 강한 비밀어 분류).
     - 토글 3종 (`webhook_enabled`, `smtp_enabled`, `oauth_enabled`) → false (sol P2 완벽 해소).
     - 신규/강한 단어 7종 (`database_url`, `mongodb_uri`, `amqp_url`, `github_pat`, `encryption_key`, `tls_cert`, `private_pem`) → true (sol P1 완벽 해소).
     - 동적 단언 추가: `["a","b","c"].map((p) => p + "_webhook_url")` all true, `["a","b","c"].map((p) => p + "_feature_enabled")` all false.
     - `listPublicSystemConfigs` 허용목록 변형 단언 추가: `contact`, `business_info` 포함 및 valueJson 보존, `database_url`, `site_title` 제외, `id !== key` 불일치 제외, `isSecret: 1` 제외, 빈 저장소 `[]`, `postgres://` 0건.
     - 기존 단언 중 허용목록 밖 키가 공개된다고 기대하던 행 전부 "제외" 기대로 교체.
  3. `server/routers/systemConfigs.test.ts`:
     - `systemConfigsRouter.public` 프로시저 신규 테스트 1개 추가.
     - `../db.js` 목에서 `listPublicSystemConfigs`를 실제 함수(`actual.listPublicSystemConfigs`)로 연동하고 Firestore 목 연결.
     - Firestore 목에 `contact`와 `database_url`을 주입한 뒤 `caller.public()` 응답에 `contact`만 1건 포함, `database_url` 제외, `postgres://` 0건 단언 완료.

---

## 2. owns 수정 파일 목록 대조
계약된 `owns` 5개 파일 외 수정 0건 확인:
- [x] `server/db/admin.systemConfig.ts` (137줄 ≤ 200줄)
- [x] `server/routers/systemConfig.test.ts` (13개 테스트 전건 PASS)
- [x] `server/routers/systemConfigs.test.ts` (6개 테스트 전건 PASS)
- [x] `PROGRESS_B4.md` (신규 생성)
- [x] `REPORT_COWAY_LEFTOVER_B4.md` (신규 생성)

---

## 3. 기존 단언 교체 내역 대조표 (`-` ↔ `+`)

| 파일:행 | 교체 전 (`-`) | 교체 후 (`+`) | 사유 및 동작 원리 |
|---|---|---|---|
| `systemConfig.test.ts:177` | `expect(isServerSecretKey("notification_token_label")).toBe(true);` | `expect(isServerSecretKey("notification_token_label")).toBe(false);` | `_label` 접미 예외가 강한 비밀어보다 먼저 평가되어 비-비밀 라벨로 정상 판정 |
| `systemConfig.test.ts:178` | `expect(isServerSecretKey("api_base_url")).toBe(false);` | `expect(isServerSecretKey("api_base_url")).toBe(true);` | `_url` 접미 예외 제거 및 `STRONG_SECRET_WORDS`에 `_url` 포함되어 서버 시크릿으로 안전 차단 |
| `systemConfig.test.ts:194` | `expect(keys).toContain("site_title");` | `expect(keys).not.toContain("site_title");` | 허용목록(`PUBLIC_CONFIG_KEYS`) 방식 전환으로 허용목록에 없는 `site_title`은 공개 엔드포인트에서 제외 |
| `systemConfig.test.ts:205` | `expect(siteTitle).toBeDefined();` | `expect(siteTitle).toBeUndefined();` | `site_title` 키가 허용목록 밖이므로 응답 객체에서 미포함 |
| `systemConfig.test.ts:257` | `expect(keys).toContain("api_base_url");` | `expect(keys).not.toContain("api_base_url");` | `api_base_url`은 허용목록 밖이자 서버 시크릿이므로 제외 |
| `systemConfig.test.ts:258` | `expect(keys).toContain("site_title");` | `expect(keys).not.toContain("site_title");` | 허용목록 밖 키이므로 제외 |
| `systemConfig.test.ts:260-261` | `expect(find(...)).toBeDefined();` | `expect(find(...)).toBeUndefined();` | 허용목록 밖 항목 미노출 단언 |

---

## 4. 200줄 원칙 검증 (`wc -l`)
```
137 server/db/admin.systemConfig.ts
```
-> 137줄 ≤ 200줄 완벽 준수.

---

## 5. 검증 게이트 실행 결과

### (1) TypeScript 엄격 컴파일 (`npx tsc --noEmit -p .`)
- Exit code: 0 (에러 0건)

### (2) 타겟 테스트 스위트 (4개 파일 전건 PASS)
- 명령어: `npx vitest run server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts server/moduleSurface.test.ts server/admin.approval.test.ts`
```
 ✓ server/routers/systemConfig.test.ts (13 tests) 17ms
 ✓ server/moduleSurface.test.ts (8 tests) 10ms
 ✓ server/routers/systemConfigs.test.ts (6 tests) 10ms
stderr | server/admin.approval.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/admin.approval.test.ts (9 tests) 17ms

 Test Files  4 passed (4)
      Tests  36 passed (36)
   Start at  08:00:53
   Duration  3.91s (transform 1.72s, setup 109ms, collect 7.18s, tests 54ms, environment 1ms, prepare 788ms)
```

### (3) 전체 검증 하네스 (`npm run harness`)
- 명령어: `npm run harness`
- 결과: **35 / 35 통과 (100% PASS, exit code 0)**
```
------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 62.05초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (4) 전체 단위/통합 테스트 (`npx vitest run`)
- 결과: **전체 붉은 파일 0건 (100% PASS)**
```
Test Files  300 passed | 3 skipped (303)
     Tests  1555 passed | 3 skipped (1558)
```

### (5) Git 상태 (`git status --short` 및 `git log --oneline -1`)
- `git status --short server/db/admin.systemConfig.ts server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts PROGRESS_B4.md REPORT_COWAY_LEFTOVER_B4.md`:
```
 M server/db/admin.systemConfig.ts
 M server/routers/systemConfig.test.ts
 M server/routers/systemConfigs.test.ts
?? PROGRESS_B4.md
?? REPORT_COWAY_LEFTOVER_B4.md
```
- `git log --oneline -1`:
```
8e6f1da 가격 운영 C Leaf 잔여 — 요금 정수·0~99,999,999 범위 검증(pricingBulk·productPricingSchema·products), CSV 파서 RFC4180(따옴표 안 쉼표·"" 이스케이프·미닫힘 행 거부), 테스트 기대값·변형 추가 (COWAY-FIX-C §6/C_2 커밋 누락분 + LEFTOVER-BC-FIX 항목 4 + LEFTOVER-BC-TESTS; sol 검수 승인 09-17)
```
- 커밋 0회 (PLAN.md 계약 명시 준수: `커밋 금지`, `push 금지`, `git log --oneline -1 = 8e6f1da`).

---

## 6. 미완료 항목 및 발견 사항
- 처리하지 못한 항목: **0건** (PLAN.md의 3대 항목 및 완료 조건 전건 100% 완결).
- 범위 밖이라 안 고친 사항: 없음 (`owns` 밖 수정 0건).
- Git 커밋 및 푸시: PLAN.md 지침(`커밋 금지`, `push 금지`, `git log --oneline -1 = 8e6f1da`)에 따라 커밋을 수행하지 않고 uncommitted working tree 상태로 대기.
