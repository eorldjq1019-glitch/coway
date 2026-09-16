# PROGRESS_BC_FIX (COWAY-LEFTOVER-BC-FIX)

## 시작 전 줄 수 (wc -l)
```
  196 db/admin.users.ts
  198 routers/admin.ts
  198 routers/systemConfigs.ts
  193 db/pricingBulk.ts
   70 db/admin.systemConfig.ts
   97 routers/misc.ts
  952 total
```

## 진행 현황
- [x] 1. 세션 무효화 실패 무음 (`db/admin.users.ts:46-58`, `routers/misc.ts`, `auth.logout.test.ts`)
  - 붉음 원문: `FAIL server/db/admin.users.test.ts > admin.users upsert and duplicate detection > bumpSessionVersion > (a) 없는 사용자 -> rejects.toMatchObject({ code: 'NOT_FOUND' }) 및 update 0회 (AssertionError: promise resolved "+0" instead of rejecting)`
  - 초록 원문: `✓ server/db/admin.users.test.ts (8 tests) 11ms · ✓ server/auth.logout.test.ts (5 tests) 12ms · ✓ server/routers/admin.test.ts (13 tests) 19ms`
- [x] 2. 병합 keep 계정 미검증 (`routers/adminMergeGuard.ts`, `routers/admin.ts`, `routers/adminMergeGuard.test.ts`)
  - 붉음 원문: `FAIL server/routers/adminMergeGuard.test.ts [ server/routers/adminMergeGuard.test.ts ] (Error: Failed to load url ./adminMergeGuard.js (resolved id: ./adminMergeGuard.js) ... Does the file exist?)`
  - 초록 원문: `✓ server/routers/adminMergeGuard.test.ts (6 tests) 4ms · ✓ server/routers/admin.test.ts (13 tests) 17ms`
- [x] 3. 비밀키 판정 (`db/admin.systemConfig.ts`, `routers/systemConfigs.ts`, `routers/systemConfig.test.ts`, `routers/systemConfigs.test.ts`)
  - 붉음 원문: `FAIL server/routers/systemConfig.test.ts > systemConfigRouter — Scale Thresholds Management > isServerSecretKey and listPublicSystemConfigs > 비밀키 및 비-비밀키 판정 검증 (AssertionError: expected false to be true // Object.is equality for "JWT_SIGNING_KEY")`
  - 초록 원문: `✓ server/routers/systemConfig.test.ts (9 tests) 11ms · ✓ server/routers/systemConfigs.test.ts (4 tests) 6ms`
- [x] 4. CSV 파서 (`db/pricingBulk.ts:47-58`, `pricingBulk.csv.test.ts`)
  - 붉음 원문: `FAIL server/pricingBulk.csv.test.ts > pricingBulk.csv — splitCsvLine and unclosed quotes > splitCsvLine 단위 케이스 검증 (AssertionError: expected [ 'a', 'He said hi', 'd' ] to deeply equal [ 'a', 'He said "hi"', 'd' ])`
  - 초록 원문: `✓ server/pricingBulk.csv.test.ts (2 tests) 5ms`

## 완료 후 줄 수 (wc -l)
```
  197 server/db/admin.users.ts
  192 server/routers/admin.ts
   34 server/routers/adminMergeGuard.ts
  193 server/routers/systemConfigs.ts
  199 server/db/pricingBulk.ts
   97 server/routers/misc.ts
   77 server/db/admin.systemConfig.ts
  989 total
```
