# PROGRESS_B2.md — COWAY-LEFTOVER-B2 진행 및 완료 보고

## 0. 200줄 게이트 원문 (시작 전 & 완료 후)

### 시작 전
```
  192 server/routers/admin.ts
   77 server/db/admin.systemConfig.ts
  193 server/routers/systemConfigs.ts
  462 total
```

### 완료 후
```
  192 server/routers/admin.ts
   85 server/db/admin.systemConfig.ts
  193 server/routers/systemConfigs.ts
  470 total
```
-> 3파일 모두 ≤ 200줄 100% 준수 완료.

---

## 1. 항목별 붉음 / 초록 진행 원문

### 항목 1: 헬퍼 이동 (`server/routers/adminMergeGuard.ts` -> `server/_core/adminMergeGuard.ts`)
- **붉음 (원문)**:
  `{ name: 'tRPC 라우터 100% 바인딩', pass: false, error: 'routers.ts에 미등록된 라우터 발견: adminMergeGuard.ts' }`
- **초록 (원문)**:
  `{ name: 'tRPC 라우터 100% 바인딩', pass: true }`
  - `ls server/routers/adminMergeGuard*` -> 0건 확인 완료.
  - `server/routers/admin.ts:10` import 경로 `../_core/adminMergeGuard.js`로 정상 변경.

### 항목 2: 병합 가드 규칙 보강 (`server/_core/adminMergeGuard.ts`)
- **붉음 (원문)**:
  - 동급 keep 허용 결함: president A가 president B keep 허용됨
  - branchId 없는 비-super_admin 지점 검사 누락 결함
- **초록 (원문)**:
  `✓ server/_core/adminMergeGuard.test.ts (10 tests) 6ms`
  `✓ server/routers/admin.test.ts (13 tests) 19ms`
  - (a) `keepRank === callerRank && keepUser.openId !== caller?.openId` -> FORBIDDEN "동급 타인 계정으로는 병합할 수 없습니다." 적용 완료.
  - (b) `callerRole !== "super_admin" && !caller?.branchId` -> FORBIDDEN "소속 지점이 없는 계정은 병합할 수 없습니다." 적용 완료.

### 항목 3: 문서 ID 우회 차단 (`db/admin.systemConfig.ts`, `routers/systemConfigs.ts`)
- **붉음 (원문)**:
  - `listPublicSystemConfigs` 및 `list`에서 `doc.id` 검사 누락으로 문서 ID `llm.gemini` + `key: site_title` 노출 결함
- **초록 (원문)**:
  `✓ server/routers/systemConfigs.test.ts (5 tests) 7ms`
  `✓ server/routers/systemConfig.test.ts (10 tests) 11ms`
  - `listPublicSystemConfigs`: `!(item.isSecret === 1 || isServerSecretKey(item.id) || isServerSecretKey(item.key))` 적용 완료.
  - `systemConfigsRouter.list`: `cfg.isSecret === 1 || isServerSecretKey(cfg.key) || isServerSecretKey(cfg.id ?? "")` 적용 완료.

### 항목 4: 오탐 완화 (`isServerSecretKey`)
- **붉음 (원문)**:
  - `notification_token_label`, `api_base_url`, `sms_daily_limit` 등 `_label`, `_url`, `_limit` 접미사 키가 SECRET_SUBSTRINGS 매칭으로 비밀 판정되는 오탐 결함
- **초록 (원문)**:
  `✓ server/routers/systemConfig.test.ts (10 tests) 11ms`
  - 우선순위 ① isSecret=1 -> ② llm.* -> ③ 접미사(_label, _title, _name, _desc, _description, _url, _enabled, _count, _limit, _days) 제외 -> ④ 부분문자열 일치 -> ⑤ false 적용 완료.

---

## 2. 완료 조건 검증 결과 (원문)

### (1) `npx tsc --noEmit -p .`
```
exit 0 (에러 0건)
```

### (2) `ls server/routers/adminMergeGuard*`
```
0건 (파일 정상 삭제 및 _core/ 로 이동 완료)
```

### (3) `node scripts/harness/01-static-guard.mjs` (바인딩 게이트 원문)
```
{ name: 'tRPC 라우터 100% 바인딩', pass: true }
```

### (4) `wc -l` 3파일
```
  192 server/routers/admin.ts
   85 server/db/admin.systemConfig.ts
  193 server/routers/systemConfigs.ts
  470 total
```

### (5) `npx vitest run ...` 9개 타겟 테스트 스위트
```
 Test Files  9 passed (9)
      Tests  77 passed (77)
   Start at  07:32:39
   Duration  4.19s (transform 2.33s, setup 122ms, collect 21.56s, tests 129ms, environment 2ms, prepare 1.94s)
```

### (6) `npm run harness` 35/35 전체 통과
```
------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 71.72초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (7) Git 커밋 상태
```
8e6f1da 가격 운영 C Leaf 잔여 — 요금 정수·0~99,999,999 범위 검증(pricingBulk·productPricingSchema·products), CSV 파서 RFC4180(따옴표 안 쉼표·"" 이스케이프·미닫힘 행 거부), 테스트 기대값·변형 추가 (COWAY-FIX-C §6/C_2 커밋 누락분 + LEFTOVER-BC-FIX 항목 4 + LEFTOVER-BC-TESTS; sol 검수 승인 09-17)
```
- 커밋 0회 (계약 명시 준수: `커밋 금지`, `push 금지`).
