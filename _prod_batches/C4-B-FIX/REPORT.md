# C4-B-FIX 프로덕션 구현 및 검증 리포트 (REPORT.md)

**작업 일시**: 2026-09-08  
**작업 브랜치**: main  
**커밋 제목**: `C4-B-FIX: 카탈로그 시드 fail-closed(자격증명 없으면 실패, 오류 삼킴 제거, 커밋 후 재조회 검증, 300건 분할)`

---

## 1. 수정 파일 목록 (`owns` 계약 대조)

| 파일 경로 | 작업 구분 | owns 허용 여부 | 설명 |
|---|---|---|---|
| `customer-home/server/db/catalogSeedFromManifest.ts` | 수정 | 일치 (`owns[0]`) | 자격증명 없을 시 fail-closed throw(`CATALOG_SEED_NO_CREDENTIALS`), `.catch(() => null)` 및 빈 catch 제거, 300건 분할 커밋, 커밋 후 `source == "manifest"` 재조회 일치 검증 (`verifiedCount`), `existingSource` 필드 (196줄 $\le 200$) |
| `customer-home/scripts/seed-catalog-from-manifest.mjs` | 수정 | 일치 (`owns[1]`) | `--apply` 시 자격증명 부재 시 exit 1, "기존 제품: Firestore 실조회 N건 / 폴백" 및 "Firestore 확인: 제품 N건(manifest 출처 M건)" 출력 (58줄 $\le 200$) |
| `customer-home/server/catalogSeedFromManifest.test.ts` | 수정 | 일치 (`owns[2]`) | 7개 단위 테스트(기존 1~3 유지 + 자격증명 부재 throw, 읽기 실패 throw, 재조회 불일치 throw, 정상 apply 모의 검증) 100% PASS (165줄 $\le 200$) |
| `_prod_batches/C4-B-FIX/REPORT.md` | 신규 | 일치 (`owns[3]`) | 배치 완료 검증 리포트 및 실제 실행 원문 기록 |

---

## 2. 할 일 (Items 1-6) 이행 내역

1. **`--apply`(dryRun=false) 자격증명 부재 시 fail-closed**: `hasWorkingCredentials()`가 false일 경우 `CATALOG_SEED_NO_CREDENTIALS` 예외를 즉시 throw하며, 필요한 환경변수명(`FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_SERVICE_ACCOUNT_KEY`)을 명시. CLI는 exit 1로 안전 종료. dry-run에서는 자격증명이 없어도 fallback으로 진행하며 `existingSource: "firestore" | "fallback"`을 반환.
2. **오류 삼킴 제거**: `.catch(() => null)` 및 빈 catch 블록 전면 삭제. 읽기 실패 시 dry-run은 경고 출력 후 fallback 처리, apply 모드에서는 에러를 즉시 throw하여 비정상 상태 은폐 방지.
3. **쓰기 후 재조회로 검증**: 배치 커밋 후 Firestore `products` 컬렉션을 재조회하여 `source == "manifest"` 문서 수를 `expectedCount`(`newCount + 기존 매칭 갱신분`)와 대조. 불일치 시 throw. 결과에 `verifiedCount` 포함 및 CLI 출력 반영.
4. **캐시 무효화 실패 경고**: `invalidateCatalogCache()` 실패 시 오류를 삼키지 않고 `console.warn` 경고 출력(성공 판정에는 영향 없음).
5. **테스트 스위트 확장**: 자격증명 없음 + apply → throw, 읽기 실패 + apply → throw, 재조회 불일치 → throw, dry-run fallback 표시 등 7개 테스트 케이스 전수 PASS. Firestore 실제 쓰기 없이 mock으로 격리.
6. **300건 분할 배치 커밋**: Firestore 500 write 한도 대비 300건 단위로 chunk 분할하여 `batch.commit()` 수행.

---

## 3. CLI 실행 테스트 원문 (Raw Output)

### 1) Dry-Run 실행 (자격증명 없이 fallback 동작 확인)
```bash
node scripts/seed-catalog-from-manifest.mjs --dry-run --project coway-2026
```
```
[seed-catalog-from-manifest] Running in DRY-RUN mode (project: coway-2026)...
[seed-catalog-from-manifest] Summary:
  Total products in manifest: 127
  New products: 118
  Updated existing products: 9
  Skipped (unchanged) products: 0
  Total variants processed (_bg excluded): 391
  기존 제품: 폴백
[seed-catalog-from-manifest] Dry-run completed. No changes written to Firestore.
```

### 2) Apply 모드 실행 (자격증명 부재 시 즉시 fail-closed 확인)
```bash
node scripts/seed-catalog-from-manifest.mjs --apply --project coway-2026
```
```
[seed-catalog-from-manifest] Running in APPLY mode (project: coway-2026)...
[seed-catalog-from-manifest] Execution failed: CATALOG_SEED_NO_CREDENTIALS: FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_KEY is required for --apply mode.
```
*(exit code: 1)*

---

## 4. `verify` 종합 검증 원문 (Raw Output)

실행 명령:
```bash
cd customer-home && node scripts/check-artifacts.mjs C4-B-FIX && npx vitest run server/catalogSeedFromManifest.test.ts && npm run check && npm run build && npm run harness
```

실행 결과 (Exit Code: 0):
```
✅ [check-artifacts] Batch C4-B-FIX: PASS (files, grep, wired, absent, maxLines, minCount verified)

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/catalogSeedFromManifest.test.ts > C4-B-FIX: catalogSeedFromManifest fail-closed 테스트 > 5. 읽기 실패 + apply → throw (dry-run은 경고 후 fallback)
[catalogSeedFromManifest] Firestore read failed in dry-run, falling back to default: Error: Firestore read timeout
    at Object.get (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\catalogSeedFromManifest.test.ts:73:34)
    at Module.seedCatalogFromManifest (C:\Users\cs376\안티그래비티\코웨이\customer-home\server\db\catalogSeedFromManifest.ts:83:58)

 ✓ server/catalogSeedFromManifest.test.ts (7 tests) 463ms
   ✓ C4-B-FIX: catalogSeedFromManifest fail-closed 테스트 > 6. 재조회 불일치 + apply → throw 355ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  00:30:28
   Duration  1.12s (transform 75ms, setup 13ms, collect 81ms, tests 463ms, environment 0ms, prepare 113ms)

> rental-home-experience@1.0.0 check
> tsc --noEmit

> rental-home-experience@1.0.0 prebuild
> node scripts/build-scene-assets.mjs

✅ [build-scene-assets] Found 0 empty asset(s) -> C:\Users\cs376\안티그래비티\코웨이\customer-home\shared\sceneAssets.generated.json

> rental-home-experience@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server && node copy-dist.cjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs

✓ built in 7.08s
  dist\server\index.js  913.8kb
Done in 47ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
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
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)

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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 53.60초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
