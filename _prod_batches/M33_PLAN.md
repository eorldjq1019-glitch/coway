# M33 — 야간 실행(M28b~M32) 정정 배치 (2026-09-04 아침 검수 결과)

> 이 파일 하나만 붙여넣는다. 순서: **M33a → M33b → M33c → M33d → M33e**. 각 배치는 독립 커밋.
> 원문 재해석 금지. "정리했다·달성했다"는 REPORT에 **명령 출력(wc -l, ls, git show --stat)을 그대로 붙인 것만** 인정한다. 값 없는 "computed" 표는 허위로 간주한다.

## 공통 규칙 (ADMIN_EXECUTION_PLAN_2.md §0과 동일)
- 시작 전 `git status --short`에 커밋 안 된 코드 변경이 있으면 멈추고 보고. `_prod_batches/**`·`제품/**`·`_scene_batches/**` 미추적 문서는 무시.
- 커밋은 `git add -- <owns 경로>` 로만. owns 밖 파일을 고쳤으면 되돌린다.
- verify는 전부 `&&`로 이어 **하나라도 exit≠0이면 커밋 금지**. 하네스는 16게이트가 정상.
- `ARTIFACTS.json` 수정 금지(M33a가 검사 스크립트만 확장한다). `scripts/harness/line-limit-baseline.json`은 **값을 낮추거나 항목을 지우는 것만** 허용.
- push 금지. 세컨드브레인(`C:/Users/cs376/second-brain`) 접근 금지. 8개 로케일 문구를 바꾸면 ja.json까지 실번역.
- 배치마다 `_prod_batches/<ID>/REPORT.md`, 끝나면 `PROGRESS_ADMIN_2.md`에 `- [x] <ID> <hash> <시각>` 한 줄. M33e 끝나면 멈춘다.

## 검수에서 확인된 사실 (2026-09-04 07:50~08:10, 클로드 실측)
1. **주거 선택 화면 글자 안 보임**: `HousingSelectionScreen`은 `client/src/pages/Home.tsx:115`에서 렌더되는데, 쇼룸 다크 토큰을 정의한 `<main className="home-tour hybrid-1an-tour">`(같은 파일 125행)는 2단계 화면에만 있다. `index.css:28`의 `[data-theme="showroom"], .hybrid-1an-tour { --background:#0f1c15; --card:#15271e; --foreground:#f2f7f4 … }`가 1단계에는 안 걸려 `.housing-plan-card { background: var(--card, #071f18) }`가 라이트 테마 값 `oklch(0.985 0.007 75)`로 풀린다(실측 getComputedStyle). 그런데 제목 `.housing-plan-card-content h3 { color:#fff }`, `.housing-spec-line #a7f3d0`, `.housing-feature-list #d1fae5`는 그대로 흰색 계열 → 밝은 카드 위 흰 글자.
2. **도면 핀 겹침**: 375px에서 stage 343×214px, 핀 7개 중 인덕션↔정수기, 비데↔연수기가 겹친다. `resolvePinCollisions(mappedPins, 8, 24)`가 **% 단위 x 차이 < 8**만 충돌로 보는데 pill 실제 폭은 60~75px(=17~22%)이다. `estimatePillWidth`는 export만 되고 호출부가 없다.
3. **M31b 미완**: `COBIL-web/reference/coway-home-tour-legacy/`에 3파일(HomeTourStage·RoomSheet·Home.tsx)만 있다. 플랜은 `92d2766`의 `components/home/**`(16파일)·`hooks/**`·`pages/Home.tsx`·`index.css`·`locales/ko.json`·`locales/en.json`·에셋 이관이었다. 추가로 owns 밖 `customer-home/tsconfig.json`에 `"legacy_reference"` exclude를 넣고 `customer-home/legacy_reference/g12_hometour/README.md`를 만들었다(플랜 "코웨이 코드는 건드리지 않는다" 위반).
4. **M32 미완**: 9개 중 `seedProducts.ts`·`catalogTypes.ts` 2개만 처리. 현재 줄 수: `server/_core/llm.ts` 454, `map.ts` 319, `voiceTranscription.ts` 284, `client/src/components/home/HomeTourStage.tsx` 204, `server/db/business.ts` 491, `server/db/admin.ts` 371, `client/src/components/DashboardLayout.tsx` 262. 참조 조사(클로드, `grep -rln` server/client/shared/scripts): llm·map·voiceTranscription·HomeTourStage **참조 0건**. `DashboardLayout`은 어디서도 import되지 않고, `DashboardLayoutSkeleton`은 `DashboardLayout.tsx:27`에서만 import된다 → 둘 다 삭제 대상.
5. **게이트 구멍**: `scripts/check-artifacts.mjs`는 `files`(존재)·`grep`·`wired`만 검사한다. "파일이 없어야 함", "줄 수 상한", "폴더 파일 수 하한"을 표현할 수 없어 M31b·M32가 일부만 하고도 PASS했다.

---

## M33a — check-artifacts에 `absent`·`maxLines`·`minCount` 추가
**할 일**
1. `customer-home/scripts/check-artifacts.mjs`에 세 검사 추가. 스펙 형식(ARTIFACTS.json에 이미 적어 두었다, 그 형식에 맞춘다):
   - `"absent": ["상대경로", …]` → 존재하면 `[ABSENT] Must not exist: <path>` 에러.
   - `"maxLines": [["상대경로", 200], …]` → 파일 없거나 줄 수(`content.split("\n").length`, 마지막 빈 줄 제외)가 초과면 에러 `[MAXLINES] <path> has N lines > M`.
   - `"minCount": [["상대 디렉터리", 46], …]` → 디렉터리를 재귀로 세어 파일 수 < N이면 에러 `[MINCOUNT] <dir> has N files < M`. 경로는 `path.join(repoRoot, …)`이므로 `../COBIL-web/...`도 된다.
2. 성공 메시지의 괄호 문구를 `(files, grep, wired, absent, maxLines, minCount verified)`로.
3. 자체 테스트 `customer-home/scripts/check-artifacts.test.mjs`(node:test, `node --test scripts/check-artifacts.test.mjs`): 임시 디렉터리에 가짜 repo + 가짜 ARTIFACTS.json을 만들어 (a) absent 위반 → exit 1, (b) maxLines 위반 → exit 1, (c) minCount 위반 → exit 1, (d) 셋 다 만족 → exit 0. 스크립트가 `options.artifactsPath`·`repoRoot`를 받는 함수 export가 이미 있으므로 그걸 호출한다(없으면 export를 추가, CLI 동작은 유지).
**owns**: `customer-home/scripts/check-artifacts.mjs`, `customer-home/scripts/check-artifacts.test.mjs`, `_prod_batches/M33a-*/**`
**verify**: `cd customer-home && node --test scripts/check-artifacts.test.mjs && node scripts/check-artifacts.mjs M33a && node scripts/check-artifacts.mjs M28 && node scripts/check-artifacts.mjs M32`
(M32는 이 시점엔 **실패해야 정상**이다 — 실패하면 verify가 깨지므로 M33a의 verify에서는 M32를 빼고, REPORT에 `node scripts/check-artifacts.mjs M32` 출력 전문을 "M33e 전 기준선"으로 붙인다. 즉 실제 verify: `cd customer-home && node --test scripts/check-artifacts.test.mjs && node scripts/check-artifacts.mjs M33a && node scripts/check-artifacts.mjs M28`)

## M33b — 주거 선택 화면 테마 스코프 + 글자색 토큰화
**할 일**
1. `HousingSelectionScreen.tsx`의 루트 `<div className="housing-selection-screen">`에 `data-theme="showroom"`을 붙인다(1줄). 이것으로 `index.css:28`의 다크 변수가 1단계에도 걸린다.
2. `HousingSelectionScreen.css`에서 글자색 하드코딩을 토큰으로: `#fff`·`#f2f7f4`·`#ecfdf5` → `var(--foreground, #f2f7f4)`, `#a7f3d0`·`#d1fae5`·`#6ee7b7` → `var(--muted-foreground, #a7f3d0)`(폴백은 기존 값 유지), `#34d399`·`#10b981`(강조 녹색)은 `var(--primary, #34d399)`가 아니라 **그대로 둔다**(브랜드 강조색, 토큰 없음). 배경·테두리는 이미 토큰이다.
3. 테스트 `client/src/lib/cssClassGuard.test.ts`에 케이스 추가: (a) `HousingSelectionScreen.tsx` 소스에 `data-theme="showroom"` 문자열이 있다, (b) `HousingSelectionScreen.css`에 `color:\s*#(fff|f2f7f4|ecfdf5|a7f3d0|d1fae5|6ee7b7)` 패턴이 0건이다.
4. REPORT에 **실제 확인**: `npm run build` 후 `npx vite preview --port 4173 &` 로 띄우고 `curl -s localhost:4173/ | grep -c 'data-theme="showroom"'`은 SPA라 0이 정상이니 대신 **Playwright가 설치돼 있으면**(`npx playwright --version` 성공) 375px 스크린샷을 `_prod_batches/M33b-*/housing-375.png`로 저장하고 `.housing-plan-card`·`h3`의 `getComputedStyle` `backgroundColor`·`color` 실제 값(`rgb(...)` 형식)을 REPORT에. **없으면 설치하지 말고** "Playwright 없음, 클로드 실측 필요"라고 적는다.
**owns**: `customer-home/client/src/components/home/1an/HousingSelectionScreen.{tsx,css}`, `customer-home/client/src/lib/cssClassGuard.test.ts`, `_prod_batches/M33b-*/**`
**verify**: `cd customer-home && npm run check && npx vitest run client/src/lib/cssClassGuard.test.ts && node scripts/check-artifacts.mjs M33b && npm run harness`

## M33c — 도면 핀 충돌을 px 단위로
**할 일**
1. `client/src/lib/pinCollisions.ts` `resolvePinCollisions`에 옵션 객체 인자 추가(기존 시그니처 호환 유지): `{ stageWidth?: number; stageHeight?: number; pillHeightPx?: number }`. `stageWidth/Height`가 주어지면 **px 공간**에서 판정한다: 두 핀의 x 거리(px) < `(estimatePillWidth(a.name)+estimatePillWidth(b.name))/2` 이고 y 거리(px) < `pillHeightPx`(기본 30)이면 충돌. 해소는 y 오프셋을 **위·아래 교대로**(+step, −step, +2step …) 쌓고, 결과 y(px)가 `[pillHeightPx/2, stageHeight−pillHeightPx/2]`를 벗어나면 반대 방향으로. 결과는 기존과 같이 `resolvedX/resolvedY`(%)와 `resolvedOffsetY`(px)로 돌려준다. `stageWidth`가 없으면 기존 % 로직 그대로(테스트 호환).
2. `ShowroomFloorplanView.tsx:90`을 `resolvePinCollisions(mappedPins, 8, 28, undefined, { stageWidth: stageSize.width, stageHeight: stageSize.height })` 형태로(시그니처는 1번에 맞춘다). `estimatePillWidth`가 실제로 호출되게 된다.
3. `pinCollisions.test.ts`에 실측 케이스 추가: stage 343×214, 핀 7개(원룸 실제 좌표를 `FLOORPLAN_PINS.studio`에서 import해 사용) → 결과 모든 쌍에 대해 `|dx|px ≥ 평균 pill 폭` 또는 `|dy|px ≥ 30` 이어야 한다(겹침 0). 그리고 모든 결과 y가 stage 안.
**owns**: `customer-home/client/src/lib/pinCollisions.ts`, `customer-home/client/src/lib/pinCollisions.test.ts`, `customer-home/client/src/components/home/1an/ShowroomFloorplanView.tsx`, `_prod_batches/M33c-*/**`
**verify**: `cd customer-home && npm run check && npx vitest run client/src/lib/pinCollisions.test.ts && node scripts/check-artifacts.mjs M33c && npm run harness`

## M33d — M31b 완성: 레거시 집투어 전수 이관 + 코웨이 흔적 제거
**이관 목록(고정, 클로드가 `git ls-tree 92d2766`로 뽑았다 — 이 목록 그대로, 빠지면 실패)**
- 코드 27개: `git ls-tree -r --name-only 92d2766 customer-home/client/src/components/home customer-home/client/src/hooks customer-home/client/src/pages/Home.tsx` 출력 전부(27줄) + `customer-home/client/src/index.css` + `customer-home/client/src/locales/ko.json` + `customer-home/client/src/locales/en.json` = **30파일**.
- 에셋 16개(`92d2766:customer-home/client/public` 기준): `manus-storage/{air-purifier_7015fd9d.png, bathroom-water-softener-composited_ed701cbd.webp, bidet_7d051871.png, coway-living-expanded_24f70988.jpg, dehumidifier_a4afb4d0.png, induction_5a4af1a7.png, kitchen-water-purifier-composited_25dd5814.webp, massage-chair_f201ba04.png, mattress_93b7e058.png, rental-bedroom_2f55b638.jpg, rental-entry_407351a2.jpg, rental-exterior_bb502fb8.jpg, rental-guide-logo.webp, style-care_d58792b6.png, water-purifier_5bcf60f9.png, water-softener_07fccdf4.png}`. `git show 92d2766:customer-home/client/public/<경로>`가 실패하는 것은 `MISSING_ASSETS.txt`에 적는다(그 커밋에 없던 파일).
**할 일**
1. 위 30+16을 `git show 92d2766:<원경로> > <대상>`으로 `C:/Users/cs376/안티그래비티/COBIL-web/reference/coway-home-tour-legacy/src/<원경로>` 및 `.../assets/manus-storage/<파일명>`에 저장. 바이너리는 `git show` 리다이렉트로 그대로(윈도우 bash에서 개행 변환 없음 확인: `git config core.autocrlf` 값이 true면 `git cat-file -p` 사용).
2. `MANIFEST.json`을 **전수**로 재작성: `[{ "src": "<원경로>", "dst": "<상대경로>", "sha1": "<git hash-object 값>" }]`. `verify-legacy-tour-manifest.mjs`는 (a) MANIFEST 항목 수 ≥ 45 를 **스크립트 상수로 고정**해 검사하고, (b) 각 항목이 `git show 92d2766:<src>`와 바이트 동일한지 검사한다. 항목 수 검사가 없으면 3개짜리 MANIFEST로 통과하던 구멍이 그대로다.
3. 기존 `COBIL-web/reference/coway-home-tour-legacy/README.md`를 NIGHT_PLAN M31b 2항 요구대로 보강: 공간 이동형 집투어 흐름(외관→현관→거실→주방→욕실→침실), 교체 이유(PRD 덱 `704dbcc`), 재사용 요건(React·wouter·i18n `spatial.*`·이미지 목록), `> C4 Level 3 (Component)` 라벨을 단 mermaid, 4대 의사결정 카드. `customer-home/legacy_reference/g12_hometour/README.md`의 내용 중 쓸 만한 것은 이 README로 옮긴다.
4. 코웨이 쪽 흔적 제거: `customer-home/legacy_reference/` 폴더 삭제(`git rm -r`), `customer-home/tsconfig.json`의 exclude에서 `"legacy_reference"` 제거(원래 4개 항목으로).
5. COBIL-web 저장소에서 **커밋하지 않는다**. `cd COBIL-web && git status --short reference/` 출력을 REPORT에.
**owns**: `C:/Users/cs376/안티그래비티/COBIL-web/reference/coway-home-tour-legacy/**`, `customer-home/scripts/verify-legacy-tour-manifest.mjs`, `customer-home/legacy_reference/**`(삭제), `customer-home/tsconfig.json`, `_prod_batches/M33d-*/**`
**verify**: `cd customer-home && node scripts/verify-legacy-tour-manifest.mjs && npm run check && node scripts/check-artifacts.mjs M33d`

## M33e — M32 잔여 7개: 삭제 6 · 분리 2
**할 일**
1. **삭제 6파일**: `server/_core/llm.ts`, `server/_core/map.ts`, `server/_core/voiceTranscription.ts`, `client/src/components/home/HomeTourStage.tsx`, `client/src/components/DashboardLayout.tsx`, `client/src/components/DashboardLayoutSkeleton.tsx`. 삭제 전 각 파일 stem으로 `grep -rn "<stem>" server client shared scripts --include=*.ts --include=*.tsx --include=*.mjs`를 돌려 출력(자기 자신 제외 0건)을 REPORT에 붙인다. 1건이라도 나오면 그 파일은 삭제하지 말고 보고. 그 파일만 쓰던 env 키(`.env.example`의 LLM·지도·음성 관련)와 npm 의존성(`npm ls <pkg>`로 다른 사용처 없음 확인)도 제거. `server/_core/health.ts`·`env.ts`에 흔적이 있으면 정리.
2. **분리 2파일(순수 이동, 동작 변경 금지)**:
   - `server/db/business.ts`(491) → `business.sharedPlan.ts`(isSharePlanExpired·createSharedRentalPlan·getActiveSharedRentalPlan), `business.rules.ts`(promotionRules·productCompatibilityRules·conversionExperiments), `business.org.ts`(organizationUnits·businessAccounts·contractHandoffs·integrationSyncJobs), `business.ops.ts`(operationalIncidents·recoveryDrills). `business.ts`는 `export * from` 4줄만.
   - `server/db/admin.ts`(371) → `admin.users.ts`(upsertUser·bumpSessionVersion·getUserByOpenId·listUsers·listAssignees·updateUserRole·createAuditLog·listAuditLogs), `admin.publications.ts`(scheduledPublication*·publicationVersion*), `admin.notifications.ts`(operatorNotification*·operationNote*), `admin.systemConfig.ts`(getSystemConfig·setSystemConfig·listPublicSystemConfigs·listAllSystemConfigs). `admin.ts`는 `export * from` 4줄만. 파일 내부 공유 헬퍼·상수는 `admin.shared.ts`/`business.shared.ts`로.
   - 각 결과 파일 200줄 이하. `server/moduleSurface.test.ts`에 **분리 전** `Object.keys(await import("./db/business.js")).sort()`·admin 결과를 상수로 박아(지금 M32가 만든 테스트가 그렇게 돼 있는지 확인, 아니면 그렇게 고침) 분리 후 동일함을 검사.
3. baseline: `scripts/harness/line-limit-baseline.json`에서 삭제 6개 항목 제거, `business.ts`·`admin.ts` 항목 제거(200 이하가 되므로), 나머지는 손대지 않는다.
4. REPORT: `wc -l` before/after 표는 **명령 출력을 그대로** 붙인다. `node scripts/harness/line-limit.mjs` 출력 전문. `node scripts/check-artifacts.mjs M32`가 이제 PASS인 출력.
**owns**: `customer-home/server/_core/{llm,map,voiceTranscription,health,env}.ts`, `customer-home/server/db/{business,business.*,admin,admin.*}.ts`, `customer-home/server/moduleSurface.test.ts`, `customer-home/client/src/components/{DashboardLayout,DashboardLayoutSkeleton}.tsx`, `customer-home/client/src/components/home/HomeTourStage.tsx`, `customer-home/scripts/harness/line-limit-baseline.json`, `customer-home/.env.example`, `customer-home/package.json`, `customer-home/package-lock.json`, `_prod_batches/M33e-*/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M33e && node scripts/check-artifacts.mjs M32 && npm run harness`

## 완료 후
`PROGRESS_ADMIN_2.md` 5줄, REPORT 5개. push 금지. M33e 끝나면 멈춘다.

## M34 (보안 봉쇄) → M34_SECURITY_PLAN.md
