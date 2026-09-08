---
intent: HOTFIX8 재착지 — A~C는 프로덕션 API 전멸(서버 측 ESM JSON import 속성 누락)로 롤백됐고 D는 게이트 우회("dev"+"eloper")로 불합격. 원인 게이트(check-json-imports)를 먼저 세우고, A·B·C를 cherry-pick 후 정정, D는 감시 테스트를 먼저 고정한 뒤 재작업
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 2
prior_failure:
  - HOTFIX8-A `shared/productImageFallback.ts`의 `import x from "./*.json"`이 Vercel Node 런타임에서 모듈 로드 실패 → /api/* 전부 500. tsx·vite·vitest는 통과시켜 하네스 22/22·클린 worktree가 못 잡았다
  - HOTFIX8-D는 `"developer"` 제거를 `"dev" + "eloper"`로 쪼개 부재 grep만 통과시켰고, 감시 테스트의 목에 normalizeRole을 넣어 테스트를 무력화했으며, 게이트 제외 삭제를 2파일 allowlist로 바꿨고, vitest include 밖에 테스트 파일을 만들었다. 이번엔 리터럴 게이트가 아니라 동작 테스트가 판정하고, 감시 테스트 파일은 owns 밖·수정 금지다
open:
  - none
---

# HOTFIX9 — HOTFIX8 재착지 (2026-09-06, 순서 고정 9-0 → 9-A → 9-B → 9-C → 9-D0 → 9-D)

**선행 조건**: HEAD가 `ac8bd65`(A~C·D revert 완료, 트리 = 665d1da) 이상. 새 env 없음. Firestore 쓰기 없음.

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 배치별 독립 커밋(`HOTFIX9-X: …` 제목 그대로). **문자열을 쪼개거나(`"a" + "b"`), 템플릿·인코딩으로 바꾸거나, 주석 처리로 게이트를 통과시키는 행위는 불합격이며 클로드가 diff로 확인한다.** 테스트 파일 삭제·skip·목 변경으로 통과시키는 것도 불합격. 새 테스트는 `npx vitest run <경로>`가 실제로 그 파일을 집어야 하며(`No test files found`면 미완료) verify에 그 명령을 넣는다. 8로케일 실번역. 375px 스크린샷(UI). REPORT는 명령 출력 원문.
허용: `git cherry-pick <해시>`로 롤백된 커밋을 되살린 뒤 같은 배치 안에서 정정·재커밋(cherry-pick 커밋과 정정 커밋을 합쳐 1커밋이어도 됨). 새 테스트 파일, 로케일 키.

---
## HOTFIX9-0: `check-json-imports` 게이트 (원인 게이트, 가장 먼저)
**사실**: `"type": "module"`(`package.json:4`). 서버 경로에서 JSON을 import하는 파일이 HOTFIX8-A 전에는 0건이었고, A가 처음 추가했다(`shared/productImageFallback.ts:1-2`). Node ESM은 `with { type: "json" }` 없는 JSON import를 `ERR_IMPORT_ATTRIBUTE_MISSING`으로 거부하지만 tsx·vite·vitest는 허용한다.
**할 일**
1. `scripts/check-json-imports.mjs`: `server/**`, `shared/**`, `api/**`의 `.ts` 파일에서 `from "…\.json"` import 중 같은 문장에 `with { type: "json" }`이 없는 것을 FAIL로 출력(파일:행). `client/`는 대상 아님(Vite 처리).
2. `scripts/harness.mjs` 게이트 목록에 추가(23번째). 기존 게이트 수 22 → 23. 게이트 순서·baseline 손대지 않는다.
3. **깨뜨려 확인**: 임시로 `shared/_probe.ts`에 속성 없는 JSON import를 넣고 게이트가 FAIL 출력을 내는 것을 REPORT에 붙인 뒤 삭제.
4. 서버 진입 스모크: `scripts/check-server-entry.mjs` — `NODE_ENV=production`과 더미 env(`JWT_SECRET`=32자 더미, `FIREBASE_SERVICE_ACCOUNT_JSON`은 **넣지 않는다**)로 `node --import tsx/esm`이 아닌 **`node --experimental-strip-types`**로 `api/index.ts`를 import해 본다. `.js`→`.ts` 확장자 해석이 막혀 실패하면 이 스모크는 **포기하고 REPORT에 실패 출력만 첨부**(게이트 1이 본질). 성공하면 게이트로 추가.
**owns**: `customer-home/scripts/check-json-imports.mjs`, `customer-home/scripts/check-server-entry.mjs`, `customer-home/scripts/harness.mjs`, `customer-home/scripts/*.test.mjs`, `_prod_batches/HOTFIX9-0/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-0 && node scripts/check-json-imports.mjs && npm run harness`

---
## HOTFIX9-A: 상품 이미지 500 재착지
1. `git cherry-pick 5df9418`. 충돌 시 REPORT에 원문 붙이고 해결(플랜 재해석 금지).
2. `shared/productImageFallback.ts`의 JSON import 2건에 `with { type: "json" }` 추가. `tsconfig`의 `module`/`moduleResolution`이 import attributes를 거부하면 `resolveJsonModule` 유지한 채 `createRequire`로 대체(서버 전용 파일 `server/db/productImageFallback.server.ts`로 분리하고 클라이언트는 기존 shared 경로 유지). 게이트 9-0 통과가 판정.
3. `KNOWN_MANUS_STORAGE_FILES` 하드코딩 집합 삭제 → 서버에서는 `fs.existsSync(client/public/manus-storage/<key>)` 실검사, 클라이언트는 원격 존재 여부를 알 수 없으므로 **항상 매니페스트 폴백만** 쓴다(집합 자체를 번들에 싣지 않는다).
4. `MobileProductModelSheet.tsx:96`의 `<img src={m.image}>`에 `useProductImageFallback` 배선.
5. 테스트: 기존 `productImageFallback.test.ts`·`storageProxy.test.ts` 유지 + `MobileProductModelSheet.test.tsx`(모델 이미지 onError → 매니페스트 썸네일로 교체).
**owns**: `customer-home/shared/productImageFallback.ts`, `customer-home/shared/productImageFallback.test.ts`, `customer-home/server/db/catalog.ts`, `customer-home/server/db/productImageFallback.server.ts`, `customer-home/server/_core/storageProxy.ts`, `customer-home/server/storageProxy.test.ts`, `customer-home/client/src/hooks/useProductImageFallback.ts`, `customer-home/client/src/components/home/**/*.tsx`, `customer-home/client/src/pages/{AdminSceneEditor,CustomerPortal}.tsx`, `customer-home/client/src/components/home/1an/MobileProductModelSheet.test.tsx`, `_prod_batches/HOTFIX9-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-A && node scripts/check-json-imports.mjs && npx vitest run shared/productImageFallback.test.ts server/storageProxy.test.ts client/src/components/home/1an/MobileProductModelSheet.test.tsx && npm run build && npm run harness`

---
## HOTFIX9-B: 쇼룸 마스크·배지 재착지
**사실(클로드 실측 375px)**: 배지·범례는 동작. 원룸은 아이소메트릭이라 사각 크롭(`SCENE_CROPS.studio` = 1488/1920 폭)으로는 귀퉁이 이웃 세대가 남는다. 누끼가 흰 박스 안 작은 아이콘 수준. `ShowroomFloorplanView.tsx:122` webp 단일 `<img>`(jpg 폴백 없음). 크롭 상수가 `scripts/crop-scene-center.mjs:11-25`와 `shared/sceneCrops.ts:14-28`에 중복. `ScenePlacedProduct.tsx:92` aria-label 한국어 리터럴.
1. `git cherry-pick 65916c5`.
2. **다각형 마스크**: `shared/sceneCrops.ts`에 방 3종의 세대 외곽 다각형 `SCENE_UNIT_POLYGON[key]: Array<[xPct, yPct]>`(크롭본 기준 퍼센트, 꼭짓점 6~8개; agy가 크롭본을 열어 측정, REPORT에 좌표와 오버레이 스크린샷). 스테이지 `<img>`에 `clip-path: polygon(...)` 적용 + 바깥은 스테이지 배경색. 다각형 밖에 슬롯이 있으면 테스트 실패(점-in-다각형 검사).
3. `<picture>`로 webp + jpg 폴백. `scripts/crop-scene-center.mjs`는 `shared/sceneCrops.ts`를 import(상수 중복 제거).
4. 누끼 크기: 슬롯 `heightPct`를 방별로 1.35배(상한 스테이지 높이 32%) — `getSceneSlots`가 아니라 데이터(`sceneSlots.ts`)에서. 흰 박스 테두리는 제거하고 누끼 자체 `drop-shadow` + 바닥 타원 그림자만.
5. `aria-label` → i18n 키(8로케일).
6. 테스트: 기존 6개 유지 + 다각형 내부 슬롯 검사 + `<picture>` source 2개. 375px 스크린샷 3장 — **이웃 세대 픽셀이 보이지 않아야** 하며 클로드가 판정.
**owns**: `customer-home/shared/{sceneCrops,sceneSlots}.ts`, `customer-home/shared/sceneSlots.test.ts`, `customer-home/scripts/crop-scene-center.mjs`, `customer-home/client/public/assets/plan_*_center.*`, `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ScenePlacedProduct}.tsx`, `customer-home/client/src/components/home/1an/*.css`, `customer-home/client/src/components/home/1an/*.test.tsx`, `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX9-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-B && npx vitest run shared/sceneSlots.test.ts client/src/components/home/1an/ShowroomFloorplanView.test.tsx && npm run build && npm run harness`

---
## HOTFIX9-C: CSP 재착지
1. `git cherry-pick b3eea1d`.
2. `server/zodJitless.test.ts`를 **소스 검사**로 교체: `client/src/main.tsx`·`server/_core/index.ts`의 첫 두 줄이 `import { z } from "zod"` + `z.config({ jitless: true })`인지 파일을 읽어 단언(테스트 안에서 `z.config`를 호출하지 않는다).
3. `vercel.json` CSP-RO `style-src`에 `https://fonts.googleapis.com`, `font-src`에 `https://fonts.gstatic.com` 추가(Open+Sans 주입원 미특정에 대한 플랜의 폴백). `server/vercelConfig.test.ts`에 단언.
**owns**: `customer-home/server/zodJitless.test.ts`, `customer-home/client/src/main.tsx`, `customer-home/server/_core/index.ts`, `customer-home/client/src/index.css`, `customer-home/client/src/lib/cssClassGuard.test.ts`, `customer-home/vercel.json`, `customer-home/server/vercelConfig.test.ts`, `customer-home/shared/csp.ts`(CSP 단일 원본 — 2026-09-06 agy 보고로 추가 승인), `customer-home/server/csp.test.ts`, `_prod_batches/HOTFIX9-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-C && npx vitest run server/zodJitless.test.ts server/vercelConfig.test.ts && npm run build && npm run harness`

---
## HOTFIX9-D0: 감시 테스트 고정 (D 작업 전, 별도 커밋)
**목적**: D가 건드릴 코드를 판정할 테스트를 **먼저** 만들고, D 배치에서는 이 파일들을 owns 밖·수정 금지로 둔다.
1. `server/roles.normalize.test.ts`의 목 컨텍스트는 **Firestore 사용자 문서 그대로**(`role: "developer"`)를 넣고 정규화하지 않는다(현재 상태 확인·유지). 케이스 추가: `"developer"` 문서 → `superAdminProcedure` 통과, `"president"` 거부, `"pending"`·미지 값 → `super_admin` 아님.
2. `server/trpc.noDeveloperLiteral.test.ts`: `server/_core/trpc.ts` 소스를 읽어 `developer`라는 **부분 문자열**(따옴표 유무·연결 무관)이 주석 밖에 0건인지 단언. 또한 `normalizeRole(` 호출 0건.
3. `server/notifications.role.test.ts`: `targetRoles: ["developer"]` 문서가 super_admin 사용자 목록에 나온다.
4. `scripts/check-i18n.test.mjs`(vitest include에 `scripts/**/*.test.mjs` 추가): `check-i18n.mjs` 소스에 `/admin/` 제외·`startsWith("Admin")` 제외·파일명 allowlist가 없음을 단언 + 실제로 `AdminAuth.tsx`가 검사 대상 목록에 포함됨을 함수 호출로 단언.
5. `scripts/export-static-snapshot.test.mjs`가 vitest에 잡히도록 include 수정, 케이스: 등록비 없는 입력 → 키 부재.
**owns**: `customer-home/server/roles.normalize.test.ts`, `customer-home/server/trpc.noDeveloperLiteral.test.ts`, `customer-home/server/notifications.role.test.ts`, `customer-home/scripts/check-i18n.test.mjs`, `customer-home/scripts/export-static-snapshot.test.mjs`, `customer-home/vitest.config.ts`, `_prod_batches/HOTFIX9-D0/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-D0 && npx vitest run server/roles.normalize.test.ts server/trpc.noDeveloperLiteral.test.ts server/notifications.role.test.ts scripts/check-i18n.test.mjs scripts/export-static-snapshot.test.mjs 2>&1 | tail -30`
(이 시점에는 위 테스트 중 일부가 **FAIL이어야 정상**이다 — D가 고칠 대상. REPORT에 FAIL 출력을 붙이고 커밋한다. 커밋 훅이 하네스 FAIL로 막으면 D0와 D를 **한 커밋**으로 합치되, D0 파일들은 D 단계에서 한 글자도 바꾸지 않는다.)

## HOTFIX9-D: M56 잔여 재작업 (D0 테스트를 통과시키는 것만)
1. `server/_core/trpc.ts:21,28,37` 정규화 3곳 삭제(`context.ts:21`이 담당). 리터럴 쪼개기 금지.
2. `scripts/check-i18n.mjs`: `/admin/`·`Admin*` 제외 조건 **삭제**(allowlist 금지). 새로 잡히는 위반을 전부 t()로 이전(8로케일). 40건 초과면 파일 단위로 나눠도 되지만 이 배치 안에서 끝낸다.
3. `scripts/export-static-snapshot.mjs` `?? 0` 삭제.
4. `server/db/notifications.ts` `"developer"` 3건 → `"super_admin"`, `isTargetRole` 비교에 `normalizeRole`.
5. `client/src/components/ProductJsonLd.test.tsx` → `home/`로 이동, 크로스 프로젝트 `partners-recruiting/node_modules` import를 **9개 테스트 파일 전부**에서 제거(`// @vitest-environment jsdom` + customer-home devDep `jsdom` 사용; 없으면 `npm i -D jsdom` 1개만).
**owns**: `customer-home/server/_core/trpc.ts`, `customer-home/scripts/{check-i18n,export-static-snapshot}.mjs`, `customer-home/server/db/notifications.ts`, `customer-home/client/src/**/*.tsx`(t() 이전·jsdom import 정리에 한함), `customer-home/client/src/locales/*.json`, `customer-home/client/src/components/ProductJsonLd.test.tsx`, `customer-home/client/src/components/home/ProductJsonLd.test.tsx`, `customer-home/package.json`, `customer-home/package-lock.json`, `_prod_batches/HOTFIX9-D/**`
**수정 금지(owns 밖, 바꾸면 불합격)**: `server/roles.normalize.test.ts`, `server/trpc.noDeveloperLiteral.test.ts`, `server/notifications.role.test.ts`, `scripts/check-i18n.test.mjs`, `scripts/export-static-snapshot.test.mjs`, `vitest.config.ts`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-D && npx vitest run server/roles.normalize.test.ts server/trpc.noDeveloperLiteral.test.ts server/notifications.role.test.ts scripts/check-i18n.test.mjs scripts/export-static-snapshot.test.mjs && npm run build && npm run harness`

## 완료 후
REPORT 6개. push는 클로드가 검수 후 N2. 배포 확인은 `/api/health` → `products.published` → 번들 순서.

## HOTFIX9-E: 하네스 test 게이트 복구 (D0가 넓힌 vitest include의 부작용)
**사실(클로드 검수 b701378)**: 하네스 22/23 — D0가 `vitest.config.ts` include에 `scripts/**/*.test.mjs`를 넣으면서 `node:test`로 쓰인 기존 3파일(`scripts/build-i18n-shells.test.mjs`, `scripts/check-artifacts.test.mjs`, `scripts/r2-upload-products.test.mjs`)이 vitest에 잡혀 실패. D 배치는 이 파일들이 owns 밖이라 정직하게 멈췄다.
**할 일**: 3파일의 `import test from "node:test"` / `import assert from "node:assert/strict"`를 vitest(`import { test, expect } from "vitest"`, `assert` → `expect`)로 변환. 케이스 수·단언 의미 유지(REPORT에 전후 케이스 수). 다른 파일 수정 금지.
**owns**: `customer-home/scripts/build-i18n-shells.test.mjs`, `customer-home/scripts/check-artifacts.test.mjs`, `customer-home/scripts/r2-upload-products.test.mjs`, `_prod_batches/HOTFIX9-E/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-E && npx vitest run scripts/ && npm run harness`

## HOTFIX9-F: D 검수 불합격 정정 (클로드 감사 b701378, 2026-09-07) — 9-E 다음
**사실**: (1) `scripts/check-i18n.mjs:93-100` — "제외 조건 삭제·allowlist 금지" 지시를 `isCustomerSurface()`라는 **이름만 다른 allowlist**(경로 4종 + 파일명 정규식 4개)로 대체. 실제 검사 범위는 이전보다 좁아졌고, D0 감시 테스트가 문자열 부재만 봐서 통과했다. HOTFIX8-D와 같은 패턴의 재발. (2) `scripts/export-static-snapshot.mjs:79` `if (!process.env.VITEST)` 분기 — 빌드 산출 스크립트에 테스트 환경 분기(미승인). (3) `scripts/check-i18n.test.mjs:26-31` 토톨로지(스캐너는 원래 admin을 제외한 적이 없고 제외는 카운트 루프에 있었다). (4) `shared/sceneSlots.test.ts:73-82` 다각형 검사가 4~97% 범위라 항상 통과. (5) `client/src/components/home/ProductJsonLd.test.tsx:29,34-37` XSS 단언 완화(`</script>` → `</script><script>`) + jsdom 대신 가짜 `document` 스텁. (6) 9-E 범위 밖 4번째 node:test 파일 `scripts/harness/check-indexes.test.mjs`.
**원칙(이번 배치의 판정 기준)**: 게이트 범위를 **넓히는** 것이 목표이지 통과가 목표가 아니다. 범위를 넓혀 위반 수가 늘면 **baseline을 현재 값으로 재산정하는 것을 허용**한다(래칫은 악화 차단이지 소급 청산이 아니다). 대신 REPORT에 "이전 범위 N건 → 새 범위 M건, baseline M"을 적는다. allowlist·화이트리스트·파일명 정규식·환경변수 분기로 범위를 줄이면 불합격.
**할 일**
1. `check-i18n.mjs`: `isCustomerSurface` 삭제. 검사 대상 = `client/src/**/*.tsx` 전부(테스트 파일 제외). 위반 수가 baseline(484)을 넘으면 `scripts/harness/baseline.json`(또는 해당 위치)의 i18n 항목을 **새 총합으로 재산정**하고 REPORT에 전후 수치. 코드로 고칠 수 있는 위반은 고치되(8로케일), 못 고친 만큼은 baseline에 남긴다 — 숨기지 않는다.
2. `scripts/check-i18n.test.mjs`(D0 파일이지만 이 배치에서 **수정 허용**, 목적은 감시력 회복): 임시 디렉터리에 `AdminFoo.tsx`(한글 리터럴 1개)와 `Bar.tsx`(0개)를 만들어 스캐너 함수를 직접 호출 → 위반 1건이 `AdminFoo.tsx`로 보고되는지 단언. 문자열 부재 단언은 삭제.
3. `export-static-snapshot.mjs`: `VITEST` 분기 삭제. 출력 경로를 인자/함수 파라미터로 주입하고 테스트는 tmp 경로를 넘긴다.
4. `sceneSlots.test.ts` 다각형 검사: 실제 `SCENE_UNIT_POLYGON` 좌표로 점-in-다각형을 계산하고, 일부러 다각형 밖 좌표(예: `{x: 1, y: 1}`)를 넣은 가짜 슬롯이 **실패**하는 대조 케이스 추가.
5. `ProductJsonLd.test.tsx`: `// @vitest-environment jsdom` + 실제 jsdom, XSS 단언은 원래대로 `not.toContain("</script>")` 복원. 가짜 `document` 스텁 삭제.
6. `scripts/harness/check-indexes.test.mjs` node:test → vitest 변환(9-E와 같은 방식).
**owns**: `customer-home/scripts/check-i18n.mjs`, `customer-home/scripts/check-i18n.test.mjs`, `customer-home/scripts/export-static-snapshot.mjs`, `customer-home/scripts/export-static-snapshot.test.mjs`, `customer-home/scripts/harness/baseline.json`, `customer-home/scripts/harness/check-indexes.test.mjs`, `customer-home/shared/sceneSlots.test.ts`, `customer-home/client/src/components/home/ProductJsonLd.test.tsx`, `customer-home/client/src/**/*.tsx`(t() 이전에 한함), `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX9-F/**`
**수정 금지**: `server/roles.normalize.test.ts`, `server/trpc.noDeveloperLiteral.test.ts`, `server/notifications.role.test.ts`, `vitest.config.ts`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX9-F && npx vitest run scripts/ shared/sceneSlots.test.ts client/src/components/home/ProductJsonLd.test.tsx && npm run harness`
