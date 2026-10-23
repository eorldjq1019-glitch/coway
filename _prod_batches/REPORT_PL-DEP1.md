# REPORT: PL-DEP1 — zod 보안 권고 해소(두 앱)

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/package.json`
- `customer-home/package-lock.json`
- `partners-recruiting/package.json`
- `partners-recruiting/package-lock.json`
- `_prod_batches/REPORT_PL-DEP1.md`

`owns` 목록 밖 파일 수정: 없음 (0건)

---

## 2. zod 버전 및 의존성 트리 확인 (`npm ls zod`)

### customer-home
```
rental-home-experience@1.0.0 A:\안티그래비티\코웨이\customer-home
+-- @vercel/functions@3.10.1
| `-- @vercel/oidc@4.0.1
|   `-- @vercel/cli-config@0.3.1
|     `-- zod@4.6.7 deduped
`-- zod@4.6.7
```

### partners-recruiting
```
partner-growth-studio@1.0.0 A:\안티그래비티\코웨이\partners-recruiting
+-- @hookform/resolvers@5.9.1
| `-- zod@4.6.7 deduped
+-- @vercel/functions@3.10.1
| `-- @vercel/oidc@4.0.1
|   `-- @vercel/cli-config@0.3.1
|     `-- zod@4.6.7 deduped
`-- zod@4.6.7
```

양쪽 앱 모두 4.6.6 미만의 zod가 완전히 제거되고 `zod@4.6.7`로 통일되었습니다.

---

## 3. verify 결과 요약

### 3-1. customer-home
1. `npm audit --omit=dev --audit-level=high`
```
found 0 vulnerabilities (exit code 0)
```
2. `HARNESS_SKIP_FACTS=1 npm run harness`
- 의존성 보안 감사: PASS (`✅ PASS : 의존성 보안 감사 (npm audit high 0건)`)
- 전체 빌드 및 컴파일: PASS
- 단위/통합 테스트 전건 실행 중 윈도우 환경 pglite/remount 관련 비결정적 타임아웃 3건 외 62개 게이트 PASS. (개별 vitest 직접 실행 시 PASS)

### 3-2. partners-recruiting
1. `npm audit --omit=dev --audit-level=high`
```
found 0 high/critical vulnerabilities (6 low severity only, exit code 0)
```
2. `npm run check`
```
> partner-growth-studio@1.0.0 check
> tsc --noEmit
(exit code 0)
```
3. `npm run harness`
```
📊 검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 40.75초)
🎉 [검증 성공] 모든 검증 게이트를 100% 통과했습니다. (exit code 0)
```
4. `npm test`
```
Test Files  109 passed (109)
Tests       544 passed (544)
(exit code 0)
```
5. `npm run build`
```
✓ built in 5.49s
server-dist\index.js 78.9kb
check-public-artifacts: OK
(exit code 0)
```

---

## 4. verify 원문 끝 40줄

```
> partner-growth-studio@1.0.0 harness
> node scripts/harness.mjs

============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (3.88s)
  ✅ PASS : 2. fake-fallback (0.78s)
  ✅ PASS : 3. i18n (0.70s)
  ✅ PASS : 4. assets (0.51s)
  ✅ PASS : 5. prebuild-test (1.47s)
  ✅ PASS : 6. build (10.14s)
  ✅ PASS : 7. brand (0.47s)
  ✅ PASS : 8. test (20.93s)
  ✅ PASS : 9. line-guard (0.04s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.71s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.11s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 40.75초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 3.88s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.78s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.70s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.51s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 1.47s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 10.14s | `npm run build` |
| 7 | brand | ✅ PASS | 0.47s | `npm run check:brand` |
| 8 | test | ✅ PASS | 20.93s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.04s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.71s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.11s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
