---
intent: 사장님 실사용 지적 2건 + 프로덕션 콘솔 오류 정정 — (1) 쇼룸 배경이 이웃 세대까지 보이는 "무한의 방"이고 배치된 누끼가 박힌 가전과 섞여 어디 있는지 모른다 → 중앙 세대만 크롭 + 번호 배지·범례 (2) Firestore 상품 9종 전부가 죽은 `/manus-storage/product-*-real.png`를 가리켜 이미지 500 (3) CSP 보고: zod eval, 구글 폰트 외부 스타일시트 (4) SVG path 오류
risk: medium
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - IMG_EMPTY_BG(빈 방 생성)는 agy CLI에 이미지 생성 도구가 없어 실패했다. 이번엔 생성이 아니라 **결정적 픽셀 크롭(sharp)**만 쓴다
  - M51 슬롯 배치가 하네스 PASS였지만 누끼가 배경의 박힌 가전과 구분되지 않아 사장님이 "어디 있는지 모르겠다"고 했다. 화면 실측 없이 좌표 테스트만으로는 못 잡는다 → 375px 스크린샷 필수
open:
  - SVG `<path d>` 오류("…tc0.2,0,0.4-0.2,0…")의 발생 파일을 클로드가 번들·public·index.html에서 못 찾았다(런타임 생성 추정). agy가 Playwright 콘솔 스택으로 특정한다
---

# HOTFIX8 — 쇼룸 크롭·번호 배지 + 상품 이미지 500 + CSP (2026-09-06, M56 커밋 뒤에 실행)

**선행 조건**: M56-D 커밋이 HEAD에 있어야 한다(`git log --oneline -1`이 `M56-D:`로 시작). **Firestore 데이터는 쓰지 않는다**(사장님 승인 없는 운영 DB 변경 금지). 이미지 자산 원본(`client/public/assets/plan_*.jpg`, `slide3_*.jpg`)은 삭제·덮어쓰기 금지, 크롭본은 새 파일명.

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 배치별 독립 커밋(`HOTFIX8-A: …` 형식). 테스트 삭제·skip 금지, vitest 케이스 수 전후 REPORT. 8로케일 실번역. 운영 컴포넌트에 테스트 전용 prop·DOM 금지. UI 배치는 **375px 스크린샷**(Playwright, `networkidle` + 이미지 로드 대기 후, 스켈레톤 아닌 실제 렌더)을 REPORT에 첨부. REPORT는 명령 출력 원문.
허용: `sharp`(이미 설치돼 있으면 그것, 없으면 `npm i -D sharp` 1개만), 새 이미지 파일 추가, 로케일 키 추가.

---
## HOTFIX8-A — 상품 이미지 500 정정 (서버 정규화 + 프록시 404 + img 폴백)
**사실**: 프로덕션 `products.published` 9건 전부 `image: "/manus-storage/product-<id>-real.png"`(air-purifier·massage-chair·dehumidifier·water-purifier·induction·bidet·water-softener·mattress·style-care). `client/public/manus-storage/`에 해당 파일 없음. `server/_core/storageProxy.ts:33-36` forge 미설정 시 **500** 반환 → 9개 전부 500(클로드 curl 확인). `CartProductList.tsx:51` 등 `<img src={product.image}>` 직접 사용. R2 매니페스트(`shared/productImageManifest.json`, `baseUrl` 포함)에는 카테고리별 누끼가 있고 `ScenePlacedProduct.tsx:51`은 이미 매니페스트에서 고른다(정상 200).
**할 일**
1. `server/db/catalog.ts` `fetchCatalogProducts` 반환 직전에 `normalizeProductImage(product)` 적용(새 함수는 `shared/productImageFallback.ts`에, 클라이언트도 재사용): `image`가 `/manus-storage/`로 시작하고 `client/public/manus-storage/`에 실파일이 없으면 → 매니페스트에서 `getApplianceForCategory(product.category || product.id)` 슬러그의 첫 `_bg` 아닌 `thumb`를 `${manifest.baseUrl}/${thumb}`로 대체. 슬러그 매핑이 없으면 `image`는 그대로 두고 `imageFallback: true`를 붙인다. **DB 쓰기 없음.**
2. `storageProxy.ts`: forge 미설정 시 500 → **404**, 본문 `Not found`. 캐시 헤더 `Cache-Control: no-store`.
3. `<img src={product.image}>`를 쓰는 홈 컴포넌트(`grep -rn "src={product.image}\|src={item.image}\|src={p.image}" client/src/components/home client/src/pages`)에 `onError`로 `data-fallback-applied`가 없을 때 1회 매니페스트 썸네일로 교체(공통 훅 `useProductImageFallback` 하나로, 컴포넌트마다 재구현 금지).
4. 테스트: (a) `shared/productImageFallback.test.ts` — 9개 실제 id·category로 정규화 결과가 `https://…r2.dev/products/<slug>/…thumb.webp` 형식이고 `_bg` 미포함 (b) `storageProxy.test.ts` — forge 미설정 GET → 404 (c) 되돌리면 실패하는 diff 첨부.
5. REPORT에 `curl -s -o /dev/null -w '%{http_code}' http://localhost:<port>/api/trpc/products.published` 후 응답 JSON의 `image` 9개 값 원문(로컬 dev 서버 또는 vitest supertest).
**owns**: `customer-home/server/db/catalog.ts`, `customer-home/server/_core/storageProxy.ts`, `customer-home/server/*.test.ts`, `customer-home/shared/productImageFallback.ts`, `customer-home/shared/productImageFallback.test.ts`, `customer-home/client/src/hooks/useProductImageFallback.ts`, `customer-home/client/src/components/home/**/*.tsx`(img onError 배선에 한함), `customer-home/client/src/pages/*.tsx`(같음), `_prod_batches/HOTFIX8-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX8-A && npm run harness`

---
## HOTFIX8-B — 쇼룸 배경 중앙 세대 크롭 + 번호 배지·범례
**사실**: `ShowroomFloorplanView.tsx:22-31` 빈 방 자산이 없어 `plan_{studio,tworoom,84a}.jpg`(1920×1071) 원본을 그대로 씀 — 이웃 세대 3~4채가 함께 보인다("무한의 방"). 슬롯 좌표 `shared/sceneSlots.ts`는 원본 퍼센트 기준. 누끼는 `ScenePlacedProduct`로 올라가지만 배경의 박힌 가전(정수기·공기청정기·에어컨)과 구분이 안 된다. 사장님 결정: **번호로 표시**(2026-09-06).
**할 일**
1. `scripts/crop-scene-center.mjs`(sharp): 방 3종 각각 중앙 세대의 외벽 바운딩 박스를 **픽셀 좌표로 이 플랜에 고정**한다 — agy가 원본을 열어 측정하고 REPORT에 `{left, top, width, height}`와 크롭 결과 스크린샷을 첨부. 여백은 박스 밖 4%. 출력 `client/public/assets/plan_<key>_center.jpg`(품질 82) + `.webp`. 원본 유지.
2. `shared/sceneSlots.ts`: 슬롯 좌표를 크롭 박스 기준으로 재사상하는 `remapSlotToCrop(slot, cropBox)`를 **빌드 시가 아니라 데이터에** 적용 — 크롭 박스 상수를 `shared/sceneCrops.ts`에 두고 `getSceneSlots()`가 재사상된 좌표를 돌려준다. 테스트: 재사상 후 모든 슬롯 0~100 안, 슬롯 간 최소 거리 8% 유지(기존 테스트 통과).
3. `ShowroomFloorplanView.tsx`: 배경을 `plan_<key>_center.webp`(폴백 jpg)로. `sceneAssets.generated.json`의 `emptyAssets` 분기는 유지(빈 방이 나중에 생기면 그쪽 우선).
4. **번호 배지**: `ScenePlacedProduct`에 `index: number` prop(운영 값, 테스트 전용 아님) → 누끼 좌상단에 지름 24px 원형 배지(배경 `#0B1F3A`, 흰 숫자, 2px 흰 테두리, `box-shadow 0 2px 6px rgba(0,0,0,.35)`), 숫자는 배치 순서 1부터. 누끼 자체에 `outline: 2px solid rgba(255,255,255,.9)` + `drop-shadow` 강화로 배경과 분리.
5. **범례**: 스테이지 바로 아래 가로 스크롤 칩 행 — `① 정수기 · ② 공기청정기 …` 각 칩 탭 시 해당 누끼의 `onClick`과 동일 동작 + 해당 배지 1회 바운스. 칩 라벨은 i18n 카테고리 키 재사용(`grep -n "category\." client/src/locales/ko.json`에서 첫 접두어). "+N 더보기" 버튼은 유지.
6. 테스트: `ShowroomFloorplanView.test.tsx` — 슬롯 4개 배치 시 배지 텍스트 "1".."4" 렌더, 범례 칩 4개, 칩 클릭 → `onEnterRealScene` 해당 아이템으로 호출. 375px 스크린샷 3장(원룸·투룸·84A) — **이웃 세대가 보이지 않고 배지 4개가 식별되는지** 클로드가 판정.
**owns**: `customer-home/scripts/crop-scene-center.mjs`, `customer-home/client/public/assets/plan_*_center.{jpg,webp}`, `customer-home/shared/{sceneSlots,sceneCrops}.ts`, `customer-home/shared/sceneSlots.test.ts`, `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ScenePlacedProduct}.tsx`, `customer-home/client/src/components/home/1an/*.css`, `customer-home/client/src/components/home/1an/*.test.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/package.json`, `customer-home/package-lock.json`, `_prod_batches/HOTFIX8-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX8-B && npm run build && npm run harness`

---
## HOTFIX8-C — CSP 보고 정리 + SVG path 오류
**사실**: 프로덕션 콘솔(Report-Only): (a) `schemas-*.js`(zod 4.4.3 청크)에서 `unsafe-eval` 위반 — zod 4는 `z.config({ jitless: true })`로 `new Function` 경로를 끈다(`node_modules/zod/v4/core/core.d.ts:67`). (b) `client/src/index.css:5` `@import url('https://fonts.googleapis.com/…Noto+Serif+KR…Plus+Jakarta+Sans…')` — `style-src 'self'`에 막힘. 두 폰트는 `--font-serif`·`--font-sans` 폴백 자리에만 있고 Pretendard가 자체 호스팅됨. (c) `Open+Sans` 스타일시트 요청도 있으나 소스에 0건 → 런타임 주입원 특정 필요. (d) `<path d>` "Expected number … tc0.2,0,0.4-0.2,0…" — 번들·public·index.html 전부 0건.
**할 일**
1. 클라이언트 진입(`client/src/main.tsx`)과 서버 진입(`server/_core/index.ts`) 최상단에 `import { z } from "zod"; z.config({ jitless: true });`. 테스트: `server/zodJitless.test.ts` — `z.core.globalConfig.jitless === true`.
2. `index.css:5` `@import` 삭제. `Noto Serif KR`·`Plus Jakarta Sans` 이름은 폴백 목록에 남겨도 된다(요청 발생 안 함). `styles` 테스트에 `fonts.googleapis` 0건 단언 추가(파트너스 `styles.portrait.test.ts:28`과 같은 형식).
3. `Open+Sans` 주입원: `grep -rn "Open+Sans\|Open Sans" node_modules/*/dist 2>/dev/null | head`로 라이브러리 특정 → 해당 라이브러리가 `<link>`를 주입하면 옵션으로 끄고, 불가능하면 REPORT에 라이브러리명·이유만 적고 `vercel.json` CSP `style-src`에 `https://fonts.googleapis.com`, `font-src`에 `https://fonts.gstatic.com` 추가(Report-Only이므로 안전).
4. SVG path: Playwright로 `/`와 쇼룸 진입 후 `page.on("console")`·`page.on("pageerror")`로 오류 스택을 잡아 발생 컴포넌트를 특정하고 수정. `tc0.2` 처럼 명령 문자 앞에 글자가 붙은 형태는 문자열 결합(`"…t" + "c0.2…"`) 또는 잘못된 `d` 템플릿이 원인일 가능성이 높다. 못 찾으면 REPORT에 시도한 URL·스택 원문 첨부.
**owns**: `customer-home/client/src/main.tsx`, `customer-home/server/_core/index.ts`, `customer-home/server/zodJitless.test.ts`, `customer-home/client/src/index.css`, `customer-home/client/src/**/*.test.ts`, `customer-home/vercel.json`, `customer-home/server/vercelConfig.test.ts`, `customer-home/client/src/**/*.tsx`(SVG path 수정 1파일에 한함, REPORT에 경로 명시), `_prod_batches/HOTFIX8-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX8-C && npm run build && npm run harness`

## HOTFIX8-D — M56 검수 잔여 (클로드 검수 665d1da, 2026-09-06)
**사실**: (1) `scripts/check-i18n.mjs:96`이 `/admin/` 경로와 `Admin*` 파일을 검사에서 제외해 `LeadInboxPanel.tsx`·`PartnerTokenIssuer.tsx`가 게이트 밖(M56-C 3번 미이행). (2) `scripts/export-static-snapshot.mjs:55-56` `registrationFee: d.registrationFee ?? 0` — 값이 없어도 0을 채워 `UnitPriceSpecification price 0`("무료")이 항상 출력된다. 생략 분기(`build-i18n-shells.mjs:137`)는 도달 불가. (3) `server/db/notifications.ts:34,56,124` `"developer"` 잔존 — `targetRoles`에 계속 **쓰고** 있다. (4) `client/src/components/ProductJsonLd.test.tsx`가 삭제된 컴포넌트 자리에 남아 `./home/ProductJsonLd`를 크로스 참조하고 `partners-recruiting/node_modules/jsdom`을 상대경로 import. (5) `server/_core/trpc.ts:22,30,38` normalizeRole 중복 3곳(정규화는 `context.ts:21` 한 곳이어야 함).
**할 일**
1. `check-i18n.mjs`: `/admin/` 제외 조건 삭제. 새로 잡히는 위반은 **같은 배치에서 t() 이전**(8로케일). 위반 수가 40건을 넘으면 파일 단위로 나눠 처리하되 이 배치 안에서 끝낸다. 되돌리면 FAIL하는 출력 첨부.
2. `export-static-snapshot.mjs`: `?? 0` 삭제 — 값이 `number`일 때만 키를 넣고, 없으면 키 생략. 테스트: 스냅샷 입력에 등록비 없음 → 산출 JSON에 `registrationFee` 키 부재 → 셸 HTML에 `UnitPriceSpecification` 0건.
3. `notifications.ts`: `"developer"` 3건 → `"super_admin"`. 기존 문서의 `targetRoles`에 `developer`가 남아 있어도 읽히도록 `isTargetRole` 비교 시 `normalizeRole` 적용. 테스트: `targetRoles: ["developer"]` 문서가 super_admin 사용자 목록에 나온다.
4. `ProductJsonLd.test.tsx`를 `client/src/components/home/`로 이동, jsdom import는 vitest 환경 설정(`// @vitest-environment jsdom`)으로 대체. 크로스 프로젝트 상대경로 import 0건(`grep -rn "partners-recruiting/node_modules" client server` 0건).
5. `trpc.ts:22,30,38` normalizeRole 호출 제거(`context.ts`가 이미 정규화). `roles.normalize.test.ts` 통과 유지.
**owns**: `customer-home/scripts/{check-i18n,export-static-snapshot}.mjs`, `customer-home/scripts/*.test.mjs`, `customer-home/client/src/**/*.tsx`(t() 이전에 한함), `customer-home/client/src/locales/*.json`, `customer-home/server/db/notifications.ts`, `customer-home/server/_core/trpc.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/components/ProductJsonLd.test.tsx`, `customer-home/client/src/components/home/ProductJsonLd.test.tsx`, `_prod_batches/HOTFIX8-D/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX8-D && npm run build && npm run harness`

## 완료 후
REPORT 4개(커밋 해시·verify 마지막 20줄·스크린샷 경로·vitest 전후 수). push는 클로드가 검수 후 N2로.
