# HOTFIX9-0: check-json-imports 게이트 실행 보고서

## 1. 개요
- **목적**: Node ESM 런타임에서 `with { type: "json" }` 속성 없는 JSON import로 인한 500 에러를 사전에 원천 차단하기 위한 하네스 게이트 `check-json-imports.mjs` 신설 및 23번째 게이트 추가.

## 2. 깨뜨려 확인 (Probe Break Test)
`customer-home/shared/_probe.ts`에 `import rawCategoryMap from "./applianceCategoryMap.json";` 삽입 후 `node scripts/check-json-imports.mjs` 실행:

```
❌ [check-json-imports] FAIL: JSON import 속성 누락 발견:
  - shared/_probe.ts:1: import rawCategoryMap from "./applianceCategoryMap.json";
```
(임시 probe 파일 확인 후 즉시 삭제 완료)

## 3. 서버 진입 스모크 (check-server-entry.mjs)
`node --experimental-strip-types`를 사용해 `api/index.ts`를 직접 import 시도한 결과:

```
🔍 [check-server-entry] node --experimental-strip-types 로 api/index.ts import 진입 검사 시도...
❌ [check-server-entry] FAIL: 서버 진입 import 실패 (출력):
node:internal/modules/esm/resolve:271
    throw new ERR_MODULE_NOT_FOUND(
          ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'C:\Users\cs376\안티그래비티\코웨이\customer-home\server\_core\app.js' imported from C:\Users\cs376\안티그래비티\코웨이\customer-home\api\index.ts
    at finalizeResolution (node:internal/modules/esm/resolve:271:11)
    at moduleResolve (node:internal/modules/esm/resolve:865:10)
    at defaultResolve (node:internal/modules/esm/resolve:992:11)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:704:20)
    at #resolveAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:724:38)
    at ModuleLoader.resolveSync (node:internal/modules/esm/loader:762:56)
    at #resolve (node:internal/modules/esm/loader:686:17)
    at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:606:35)
    at ModuleJob.syncLink (node:internal/modules/esm/module_job:163:33)
    at ModuleJob.link (node:internal/modules/esm/module_job:253:17) {
  code: 'ERR_MODULE_NOT_FOUND',
  url: 'file:///C:/Users/cs376/%EC%95%88%ED%8B%B0%EA%B7%B8%EB%9E%98%EB%B9%84%ED%8B%B0/%EC%BD%94%EC%9B%A8%EC%9D%B4/customer-home/server/_core/app.js'
}

Node.js v26.3.0
```
- 플랜 지침에 따라 `.js` -> `.ts` 확장자 해석 제약으로 실패하였으므로 게이트 등록은 포기하고 실패 출력을 첨부함 (게이트 1 check-json-imports가 본질).

## 4. check-json-imports 정상 실행
```
✅ [check-json-imports] PASS: 모든 서버/공유 JSON import에 with { type: "json" } 속성이 준수되었습니다.
```

## 5. 게이트 및 아티팩트 검증
- `node scripts/check-artifacts.mjs HOTFIX9-0`: PASS
- `npm run harness`: 총 23개 게이트 중 23개 통과 (0개 실패)
