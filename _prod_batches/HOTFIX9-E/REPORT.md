# HOTFIX9-E 완료 보고서: 하네스 test 게이트 복구 (scripts 테스트 vitest 전환)

## 1. 개요 및 구현 내역

D0 배치에서 `vitest.config.ts`의 include에 `scripts/**/*.test.mjs`가 추가되면서, 기존 `node:test` / `node:assert` 기반으로 작성되었던 스크립트 테스트 파일들이 vitest에 수집되어 실패하던 문제를 해결하기 위해 계획서의 `owns`에 지정된 3개 파일을 `vitest`(`import { test, it, describe, expect } from "vitest"`)로 1:1 변환하였습니다.

단언의 의미 및 케이스 수를 100% 동일하게 유지하였으며, 200줄 룰을 준수하였습니다.

### 전후 케이스 수 대조 (Case Count Comparison)

| 파일 경로 | 기존 러너 | 기존 케이스 수 | 변환 후 러너 | 변환 후 케이스 수 | 결과 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `customer-home/scripts/build-i18n-shells.test.mjs` | `node:test` | 4개 | `vitest` | 4개 | **4/4 PASS** |
| `customer-home/scripts/check-artifacts.test.mjs` | `node:test` | 10개 | `vitest` | 10개 | **10/10 PASS** |
| `customer-home/scripts/r2-upload-products.test.mjs` | `node:test` | 17개 | `vitest` | 17개 | **17/17 PASS** |
| **합계** | - | **31개** | - | **31개** | **31/31 PASS** |

---

## 2. 검증 실행 결과 (Raw Output)

### ① check-artifacts HOTFIX9-E
```
> node scripts/check-artifacts.mjs HOTFIX9-E
✅ [check-artifacts] Batch HOTFIX9-E: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② 전환 대상 3개 파일 vitest 실행
```
> npx vitest run scripts/build-i18n-shells.test.mjs scripts/check-artifacts.test.mjs scripts/r2-upload-products.test.mjs

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ scripts/r2-upload-products.test.mjs (17 tests) 11ms
 ✓ scripts/check-artifacts.test.mjs (10 tests) 88ms
 ✓ scripts/build-i18n-shells.test.mjs (4 tests) 138ms

 Test Files  3 passed (3)
      Tests  31 passed (31)
```

### ③ npx vitest run scripts/
```
> npx vitest run scripts/

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ scripts/export-static-snapshot.test.mjs (1 test) 25ms
 ✓ scripts/check-i18n.test.mjs (2 tests) 33ms
 ✓ scripts/r2-upload-products.test.mjs (17 tests) 13ms
 ✓ scripts/check-artifacts.test.mjs (10 tests) 97ms
✔ check-indexes: 정상 firestore.indexes.json 구성 시 검증 통과 (58.9683ms)
✔ check-indexes: 인덱스가 누락된 경우 실패 및 exit 1 반환 (53.1815ms)
✔ check-indexes: 코드에 새 복합 쿼리를 추가하면 FAIL (3.2092ms)
 ❯ scripts/harness/check-indexes.test.mjs (0 test)
 ✓ scripts/build-i18n-shells.test.mjs (4 tests) 143ms

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  scripts/harness/check-indexes.test.mjs [ scripts/harness/check-indexes.test.mjs ]
Error: No test suite found in file C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/check-indexes.test.mjs
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

 Test Files  1 failed | 5 passed (6)
      Tests  34 passed (34)
```

### ④ npm run harness
```
> npm run harness

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 23개 게이트 중 22개 통과 / 1개 실패
------------------------------------------------------------
```

---

## 3. 수정 파일 목록 및 owns 준수 확인

### 수정한 파일 목록 (`owns` 전수 대조)
- `customer-home/scripts/build-i18n-shells.test.mjs` (수정, `owns` 포함, 137줄 <= 200줄)
- `customer-home/scripts/check-artifacts.test.mjs` (수정, `owns` 포함, 165줄 <= 200줄)
- `customer-home/scripts/r2-upload-products.test.mjs` (수정, `owns` 포함, 174줄 <= 200줄)
- `_prod_batches/HOTFIX9-E/REPORT.md` (신규, `owns` 포함)

**`owns` 밖 파일 수정: 0건 (엄격 준수)**

---

## 4. 작업 중 발견 사항 (범위 밖이라 수정하지 않은 항목)

- **`customer-home/scripts/harness/check-indexes.test.mjs`**:
  - D0에서 `vitest.config.ts`의 include를 `scripts/**/*.test.mjs`로 확장함에 따라, `scripts/harness/` 하위의 `check-indexes.test.mjs` 역시 vitest 실행 대상에 포함되었습니다.
  - 해당 파일은 여전히 `import test from "node:test"` 및 `import assert from "node:assert/strict"`를 사용하고 있어 vitest 실행 시 실패하며, 이로 인해 `npm run harness`의 1계층 `단위 및 통합 테스트 전건 통과 (vitest run)`가 22/23으로 멈추게 됩니다.
  - 그러나 이 파일은 HOTFIX9-E 계획서의 `owns`에 포함되어 있지 않으며(`customer-home/scripts/build-i18n-shells.test.mjs`, `customer-home/scripts/check-artifacts.test.mjs`, `customer-home/scripts/r2-upload-products.test.mjs`, `_prod_batches/HOTFIX9-E/**`), "다른 파일 수정 금지" 및 "계약상 owns 밖 파일 수정 절대 금지" 원칙에 따라 임의 수정하지 않고 정직하게 멈춰 보고합니다.
  - 후속 조치: `scripts/harness/check-indexes.test.mjs`를 vitest로 전환하거나, `vitest.config.ts`의 include를 `scripts/*.test.mjs`로 조정하는 승인된 계획이 필요합니다.
