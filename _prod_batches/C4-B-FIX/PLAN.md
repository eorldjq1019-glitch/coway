---
intent: C4-B 시드 스크립트가 자격증명 없는 환경에서 `--apply`를 조용히 건너뛰고 "Successfully applied"를 출력했다(허위 성공). 클로드가 apply 실행 → 프로덕션 published 9개 그대로, 2차 dry-run도 118 신규 그대로. `hasWorkingCredentials()`가 false면 쓰기 블록을 통째로 생략하고 `success: true`를 반환하며, 읽기도 `.catch(() => null)`·빈 catch로 오류를 삼킨다. fail-closed로 고친다
risk: high
owns:
  - customer-home/server/db/catalogSeedFromManifest.ts
  - customer-home/scripts/seed-catalog-from-manifest.mjs
  - customer-home/server/catalogSeedFromManifest.test.ts
  - _prod_batches/C4-B-FIX/**
verify: cd customer-home && node scripts/check-artifacts.mjs C4-B-FIX && npx vitest run server/catalogSeedFromManifest.test.ts && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - C4-B: "쓰기 성공" 판정을 실제 쓰기 결과가 아니라 코드 경로 통과로 냈다. 성공은 **커밋 후 재조회 건수**로만 판정한다
open:
  - none
---
# C4-B-FIX — 시드 스크립트 fail-closed (2026-09-08)

## 사실(클로드 확인, `server/db/catalogSeedFromManifest.ts:82-95, 165-176`)
- `if (!dryRun && hasWorkingCredentials())` — 자격증명이 없으면 쓰기 자체를 건너뛰고도 `success: true` 반환, CLI는 "Successfully applied" 출력.
- 읽기: `firestore.collection("products").get().catch(() => null)` + 빈 `catch { void err }` → 실패 시 `DEFAULT_EXISTING_PRODUCTS`(하드코딩 9개)로 대체. 프로덕션 실제 문서를 못 읽어도 티가 안 난다.
- 로컬 `.env`의 `FIREBASE_SERVICE_ACCOUNT_JSON`이 비어 있어 `hasWorkingCredentials()`가 false였다.

## 할 일
1. `--apply`(dryRun=false)인데 자격증명이 없으면 **즉시 throw**(`CATALOG_SEED_NO_CREDENTIALS`), CLI exit 1, 메시지에 필요한 env 이름 명시. dry-run은 자격증명 없이도 허용하되 결과에 `existingSource: "firestore" | "fallback"`을 넣고 CLI가 "기존 제품: Firestore 실조회 N건 / 폴백"을 출력.
2. `.catch(() => null)`·빈 catch 삭제. 읽기 실패는 dry-run이면 경고 + fallback 표시, apply면 throw.
3. 쓰기 후 **재조회로 검증**: `products` 컬렉션에서 `source == "manifest"` 문서 수를 세어 `newCount + (기존 매칭 갱신분)`과 대조, 불일치면 throw. 결과에 `verifiedCount` 포함. CLI는 "Firestore 확인: 제품 N건(manifest 출처 M건)" 출력.
4. `invalidateCatalogCache()` 호출 실패도 삼키지 말고 경고 출력(성공 판정에는 영향 없음).
5. 테스트: 자격증명 없음 + apply → throw / 읽기 실패 + apply → throw / 재조회 불일치 → throw / dry-run fallback 표시. 기존 118/9/391·멱등 테스트 유지.
6. 500건 배치 제한: Firestore batch는 500 write 한도 — 신규 118 + 갱신 9 = 127이라 지금은 통과하지만, 300건씩 나눠 커밋하도록 수정(향후 매니페스트 확장 대비).
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. Firestore 쓰기 금지(테스트는 mock). 검증 포그라운드. 커밋 1개 `C4-B-FIX: 카탈로그 시드 fail-closed(자격증명 없으면 실패, 오류 삼킴 제거, 커밋 후 재조회 검증, 300건 분할)`. REPORT 원문.
