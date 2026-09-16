# PROGRESS_B4.md — COWAY-LEFTOVER-B4 진행 및 완료 보고

## 0. 200줄 게이트 원문 (시작 전 & 완료 후)

### 시작 전
```
90 server/db/admin.systemConfig.ts
```

### 완료 후
```
137 server/db/admin.systemConfig.ts
```
-> 137줄 ≤ 200줄 100% 준수 완료.

---

## 1. 항목별 붉음 / 초록 진행 원문

### 항목 1: `server/db/admin.systemConfig.ts` — 공개 허용목록 및 휴리스틱 재정렬
- **붉음 (원문)**:
  - sol 4차 검수 (`review_leftoverB4.txt`):
    - P1: 이름 휴리스틱만으로는 공개 API 유출을 못 막음 (`_url` 예외로 인해 `api_base_url`, `database_url`, `mongodb_uri`, `amqp_url` 누출, `github_pat`, `encryption_key` 누락).
    - P2: `webhook_enabled`, `smtp_enabled`, `oauth_enabled` 같은 일반 설정 토글을 비밀로 오탐.
- **초록 (원문)**:
  - `PUBLIC_CONFIG_KEYS = new Set(["contact", "bundle_discount", "affiliate_card", "business_info"])` 정의 (export 금지, 모듈 내부 상수 유지).
  - `listPublicSystemConfigs` 필터:
    `PUBLIC_CONFIG_KEYS.has(item.id) && item.key === item.id && item.isSecret !== 1 && !isServerSecretKey(item.id)`
    반환 형태 `{ key, valueJson }` 보존.
  - `isServerSecretKey(key, inputIsSecret)` 재정렬:
    ① `inputIsSecret === 1` → true
    ② `k.startsWith("llm.")` → true
    ③ `NON_SECRET_SUFFIXES = ["_enabled", "_count", "_limit", "_days", "_label", "_title", "_name", "_desc", "_description"]` (`_url` 제거) → false
    ④ `STRONG_SECRET_WORDS` (기존 20종 + `_url`, `_uri`, `database`, `mongodb`, `postgres`, `pg_`, `amqp`, `_pat`, `encryption`, `cert`, `pem`) → true
    ⑤ `WEAK_SECRET_WORDS` (`["api", "sms", "kakao"]`) → true
    ⑥ false
  - 화살표 함수 콜백 강제 적용: `(s) => k.endsWith(s)`, `(w) => k.includes(w)`.

### 항목 2: `server/routers/systemConfig.test.ts` — 단언 갱신 및 허용목록 테스트
- **붉음 (원문)**:
  - 기존 단언이 `api_base_url` false, `notification_token_label` true, `site_title` 포함을 단언하고 있어 B4 사양과 불일치.
- **초록 (원문)**:
  - `:177` `notification_token_label` → false (`_label` 접미 예외 적용).
  - `:178`·`:217` `api_base_url` → true (`_url` 제거 및 강한 비밀어 분류).
  - 토글 3종 (`webhook_enabled`, `smtp_enabled`, `oauth_enabled`) → false.
  - 신규 및 강한 단어 7종 (`database_url`, `mongodb_uri`, `amqp_url`, `github_pat`, `encryption_key`, `tls_cert`, `private_pem`) → true.
  - 동적 단언: `["a","b","c"].map((p) => p + "_webhook_url")` all true, `["a","b","c"].map((p) => p + "_feature_enabled")` all false.
  - 허용목록 변형 단언: `contact`, `business_info` 포함 및 valueJson 보존, `database_url`, `site_title` 제외, `id !== key` 불일치 제외, `isSecret: 1` 제외, 빈 저장소 `[]`, `postgres://` 0건 검증 완료.
  - 기존 단언 중 허용목록 밖 키(`site_title` 등) 공개 기대 행 전부 "제외" 기대로 교체 완료.

### 항목 3: `server/routers/systemConfigs.test.ts` — public 프로시저 신규 테스트
- **붉음 (원문)**:
  - `systemConfigs.test.ts`에 `systemConfigsRouter.public` 프로시저 테스트 부재 (mock이 `listPublicSystemConfigs: vi.fn(async () => [])`로 덮여 있음).
- **초록 (원문)**:
  - `../db.js` 목에서 `listPublicSystemConfigs: actual.listPublicSystemConfigs`로 실제 함수 배선.
  - Firestore 컬렉션 목 구성 (`mockConfigStore` 연동).
  - `contact` 및 `database_url` 문서 주입 후 `caller.public()` 응답에 `contact`만 1건 포함, `database_url` 제외, `postgres://` 0건 단언 통과.

---

## 2. 완료 조건 검증 결과 (원문)

### (1) `npx tsc --noEmit -p .`
```
exit 0 (0 errors)
```

### (2) `wc -l server/db/admin.systemConfig.ts` & `export const PUBLIC_CONFIG_KEYS` 0행 검증
```
137 server/db/admin.systemConfig.ts (≤ 200줄 준수)
grep -n "export const PUBLIC_CONFIG_KEYS" server/db/admin.systemConfig.ts -> 0행 (비수출 확인)
```

### (3) 타겟 테스트 스위트 전건 PASS
명령어: `npx vitest run server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts server/moduleSurface.test.ts server/admin.approval.test.ts`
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

### (4) 전체 검증 하네스 (`npm run harness`) 35/35 전체 통과 (요약 행 원문)
```
------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 62.05초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (5) 전체 Vitest 실행 결과 (전체 붉은 파일 0)
```
Test Files  300 passed | 3 skipped (303)
     Tests  1555 passed | 3 skipped (1558)
```

### (6) `git status --short` (owns 범위 대조)
```
 M server/db/admin.systemConfig.ts
 M server/routers/systemConfig.test.ts
 M server/routers/systemConfigs.test.ts
?? PROGRESS_B4.md
?? REPORT_COWAY_LEFTOVER_B4.md
```
-> owns 5개 파일 완벽 일치, 밖의 파일 수정 0건.

### (7) `git log --oneline -1`
```
8e6f1da 가격 운영 C Leaf 잔여 — 요금 정수·0~99,999,999 범위 검증(pricingBulk·productPricingSchema·products), CSV 파서 RFC4180(따옴표 안 쉼표·"" 이스케이프·미닫힘 행 거부), 테스트 기대값·변형 추가 (COWAY-FIX-C §6/C_2 커밋 누락분 + LEFTOVER-BC-FIX 항목 4 + LEFTOVER-BC-TESTS; sol 검수 승인 09-17)
```
-> 커밋 0회 (PLAN.md 계약 준수: `커밋 금지`, `push 금지`).
