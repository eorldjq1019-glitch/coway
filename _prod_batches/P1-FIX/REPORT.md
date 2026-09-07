# P1-FIX 보고서 — partners 타입 오류 4건 정정 + test에 tsc 포함

## 1. 수정 파일 목록 (owns 대조)
- `partners-recruiting/server/db/core.ts` (owns 일치, 185줄 <= 200줄)
- `partners-recruiting/server/db/cmsNightCheck.ts` (owns 일치, 107줄 <= 200줄)
- `partners-recruiting/server/db/cmsNightCheck.test.ts` (owns 일치, 137줄 <= 200줄)
- `partners-recruiting/package.json` (owns 일치, 122줄 <= 200줄)
- `_prod_batches/P1-FIX/REPORT.md` (owns 일치)

*owns 외부 파일 수정 없음.*

## 2. 세부 변경 사항
1. `partners-recruiting/server/db/cmsNightCheck.ts`:
   - 미존재 모듈 `./settings.js` 및 잘못된 import 경로 수정
   - `getSetting`은 `./core.js`에서 import
   - `getBusinessInfo`, `getCommissionConfig`는 `./settingsConfig.js`에서 import
   - `listPublicHeroSlides`, `listPublicCareerCards`는 `./frontendContent.js`에서 import
   - `listContent`는 `./content.js`에서 import
   - 새 export 생성 없이 `routers.ts`가 사용 중인 기존 export 100% 재사용
2. `partners-recruiting/server/db/core.ts:68`:
   - `UserRole` 유니온(`"pending" | "rejected" | "agent" | "manager" | "president" | "developer" | "super_admin"`)에 없는 `"admin"` 리터럴을 유니온의 실제 최고 관리자 권한인 `"super_admin"`으로 변경 (타입 단언 `as`, `!`, `any` 미사용)
3. `partners-recruiting/server/db/cmsNightCheck.test.ts`:
   - mock 대상 모듈 경로를 `./core.js`, `./settingsConfig.js`, `./frontendContent.js`, `./content.js`로 갱신하여 4개 테스트 100% 통과 유지 (삭제·약화 없음)
4. `partners-recruiting/package.json`:
   - `test` 스크립트 시작 부분에 `npm run check &&`를 추가하여 향후 테스트 실행 시 TypeScript 컴파일/타입 검사가 반드시 선행되도록 강제

## 3. verify 명령 실제 실행 결과 (exit code: 0)
명령: `cd partners-recruiting && npm run check && npm test && npm run build`

### `npm run check` (tsc --noEmit) 출력 원문
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit
```
(오류 0건, exit code 0)

### `npm test` 결과
```text
 Test Files  44 passed (44)
      Tests  175 passed (175)
   Duration  7.39s
```
(모든 테스트 통과, exit code 0)

### `npm run build` 결과
```text
vite v7.3.6 building client environment for production...
✓ 2494 modules transformed.
✓ built in 4.11s
dist\index.js  41.4kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```
(빌드 성공, exit code 0)

## 4. 미처리 항목
- 없음 (100% 완료)

## 5. 범위 밖이라 수정하지 않은 사항
- `_prod_batches/HOTFIX16-C/agy_stdout.txt` 등 기존 워킹 트리에 남아 있던 미커밋 파일들은 본 배치(`owns`) 대상이 아니므로 변경 및 커밋하지 않음
