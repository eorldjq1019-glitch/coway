# REPORT: PL-B7a 파트너스 ↔ 고객앱 의존 분리

## 1. 수정한 파일 목록 (owns 대조)

| 파일 경로 | 작업 내용 | owns 포함 여부 |
|---|---|---|
| `partners-recruiting/shared/consultationCore.ts` | customer-home 원본 바이트 동일 복사 | ✅ owns |
| `partners-recruiting/shared/tokenHash.ts` | customer-home 원본 바이트 동일 복사 | ✅ owns |
| `partners-recruiting/shared/phoneHash.ts` | customer-home 원본 바이트 동일 복사 | ✅ owns |
| `partners-recruiting/shared/stripUndefined.ts` | customer-home 원본 바이트 동일 복사 | ✅ owns |
| `partners-recruiting/shared/phoneNormalize.ts` | customer-home 원본 바이트 동일 복사 | ✅ owns |
| `partners-recruiting/server/db/core.ts` | customer-home 런타임 import 3건 로컬 shared로 교체 | ✅ owns |
| `partners-recruiting/server/db/operationsSurveys.ts` | customer-home 런타임 import 1건 로컬 shared로 교체 | ✅ owns |
| `partners-recruiting/server/leadFlow.idempotent.test.ts` | 중복 목 제거 (it: 2, expect: 15 동일) | ✅ owns |
| `partners-recruiting/server/leadFlow.parity.test.ts` | 두 앱 정합 시험 유지 (it: 2, expect: 34 동일) | ✅ owns |
| `partners-recruiting/server/publicMappers.content.test.ts` | 중복 목 제거 (it: 2, expect: 4 동일) | ✅ owns |
| `partners-recruiting/server/publicMappers.test.ts` | 중복 목 제거 (it: 2, expect: 15 동일) | ✅ owns |
| `partners-recruiting/server/tokenAtRest.reRequest.test.ts` | 중복 목 제거 (it: 2, expect: 4 동일) | ✅ owns |
| `partners-recruiting/server/tokenAtRest.test.ts` | 중복 목 제거 및 tokenHash import 교체 (it: 2, expect: 15 동일) | ✅ owns |
| `partners-recruiting/shared/sharedCopyParity.test.ts` | 5개 복사본 바이트 동일성 테스트 신설 | ✅ owns |
| `customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs` | shared 복사본 바이트 동일성 하네스 게이트 신설 | ✅ owns |
| `customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs` | 게이트 단위 테스트 신설 | ✅ owns |
| `_prod_batches/REPORT_PL-B7a.md` | 작업 완료 보고서 | ✅ owns |

## 2. 항목별 판정

- **할 일 1 (복사본 5개)**: **PASS**
  - `consultationCore.ts`: 11540 bytes IDENTICAL
  - `tokenHash.ts`: 437 bytes IDENTICAL
  - `phoneHash.ts`: 712 bytes IDENTICAL
  - `stripUndefined.ts`: 1289 bytes IDENTICAL
  - `phoneNormalize.ts`: 802 bytes IDENTICAL
  - 커밋: `05fb425 chore(coway): PL-B7a-1 copy 5 shared files to partners-recruiting`
- **할 일 2 (import 교체)**: **PASS**
  - `partners-recruiting/server/db/core.ts:7,10,11` 교체 완료
  - `partners-recruiting/server/db/operationsSurveys.ts:7` 교체 완료
  - 커밋: `db94019 chore(coway): PL-B7a-2 switch server db imports to local shared copies`
- **할 일 3 (시험 목 경로)**: **PASS**
  - `leadFlow.idempotent.test.ts`: it=2, expect=15 전후 동일
  - `leadFlow.parity.test.ts`: it=2, expect=34 전후 동일 (정합 시험 유지)
  - `publicMappers.content.test.ts`: it=2, expect=4 전후 동일
  - `publicMappers.test.ts`: it=2, expect=15 전후 동일
  - `tokenAtRest.reRequest.test.ts`: it=2, expect=4 전후 동일
  - `tokenAtRest.test.ts`: it=2, expect=15 전후 동일
  - 6개 시험 실행 결과: 6 passed (10 tests passed)
  - 커밋: `315b672 chore(coway): PL-B7a-3 update mock and import paths in partners-recruiting tests`
- **할 일 4 (동일성 검사 양쪽)**: **PASS**
  - `partners-recruiting/shared/sharedCopyParity.test.ts`: 5 passed
  - `customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs`: 4 passed
  - customer-home 하네스 출력 확인:
    ```
    ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)
    ```
  - 커밋: `578f022 chore(coway): PL-B7a-4 add shared copy parity test and harness gate`
- **할 일 5 (범위 밖 유지)**: **PASS** (package.json:17-18, harness.mjs:69 변경 없음)
- **할 일 6 (비시험 런타임 import 검사)**: **PASS (0줄)**
  - 실행 명령:
    ```
    grep -rnE 'from [''"][^''"]*customer-home|import\([^)]*customer-home' partners-recruiting/server partners-recruiting/api --include=*.ts | grep -v '\.test\.ts'
    ```
  - 출력: 0줄 (exit code 1, 일치 항목 없음)

## 3. verify 명령 실행 결과

### (1) 개별 검증 명령
- `cd partners-recruiting && npm run check`: **exit 0** (0 errors)
- `cd partners-recruiting && npm test`: **exit 0** (97 test files, 474 passed)
- `cd partners-recruiting && npm run build`: **exit 0** (client & server bundle success)
- `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`: **exit 0** (63/63 PASS, `shared-copy-parity` PASS)

### (2) 전체 `verify` 파이프라인
명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
종료 코드: **1** (`partners-recruiting/scripts/harness.mjs`의 게이트 10 audit)

#### `npm run harness` (partners-recruiting) 출력 끝 30줄:
```
------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 10개 통과 / 1개 실패 (소요 시간: 27.55초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 2.93s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.63s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.57s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.42s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.70s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 5.73s | `npm run build` |
| 7 | brand | ✅ PASS | 0.53s | `npm run check:brand` |
| 8 | test | ✅ PASS | 14.33s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.03s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ❌ FAIL | 1.56s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.10s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다.

  - [audit] high+critical 취약점 1건(high 0, critical 1)이 baseline(0건)을 초과했습니다.
```

## 4. 범위 밖이라 안 고친 발견 사항

- `partners-recruiting` 하네스의 10번 게이트 `audit` 실패:
  - 원인: `partners-recruiting/package.json`의 의존성 `streamdown@1.6.11` -> `mermaid@11.17.2`가 의존하는 `dompurify@3.4.16`에 대해 최근 공개된 Critical 취약점(GHSA-cg2g-xh64-v4q7 / GHSA-mrv2-3pqr-j5jr)이 보고됨.
  - `partners-recruiting/scripts/harness/audit-baseline.json`의 기준선(`totalHighCritical: 0`)을 1건 초과함.
  - `audit-baseline.json` 및 `package.json`은 본 계약의 `owns` 범위 밖이며, "npm install 금지", "게이트를 빼거나 임계값을 낮춰 통과시키지 않는다" 규정에 따라 수정하지 않고 보고함.
