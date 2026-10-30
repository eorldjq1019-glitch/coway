---
intent: PL-LT2 — 사장님 10-31 "가져온 프론트에 맞춰 글자만 바꿀 수 있게"의 관리자 편집 화면 + 남은 소형 항목 묶음(사장님 "한 줄짜리 수정은 묶어서"). §1 LT1 서버 JSON import 한 줄(배포 전 필수) §2 관리자 저장 경로(전용 프로시저·키 단위 병합 트랜잭션) §3 편집 화면("세컨드잡 홈 화면" 탭 → "홈 화면 문구") §4 새 홈에 안 쓰이는 관리자 칸에 "현재 홈에 표시되지 않음" 표시 §5 카탈로그 사본·동일성 게이트. 설계 _prod_batches/landing_v2/LANDING_V2_DESIGN.md 5절(T1~T7, 코덱스 검수 반영본).
risk: medium
owns:
  - partners-recruiting/shared/landingTexts.ts
  - customer-home/shared/landingTextFields.json
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs
  - customer-home/server/db/landingTexts.ts
  - customer-home/server/db/landingTexts.test.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/client/src/pages/AdminPartnerFrontend.tsx
  - customer-home/client/src/components/admin/AdminLandingTextsEditor.tsx
  - customer-home/client/src/components/admin/lt2.landingTextsEditor.test.tsx
  - customer-home/client/src/pages/AdminPartnerHub.tsx
  - customer-home/client/src/pages/AdminPartnerHub.test.tsx
  - customer-home/client/src/pages/AdminPartnerHub.rp4.test.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/scripts/admin-qa/uxTabTargets.mjs
  - _prod_batches/REPORT_PL-LT2.md
owns_source: 클로드 확인(main = LT1·LP8A 합류본). §1 partners-recruiting/shared/landingTexts.ts:1 `import fieldsData from "./landingTextFields.json";` — 세컨드잡 API 는 Vercel 이 api/index.ts → server/routers.ts → shared/landingTexts.ts 를 번들 없이 ESM 으로 실행하므로 import 속성이 없으면 API 전체가 죽는다(고객 앱 선례: customer-home/shared/productImageFallback.ts:1 `with { type: "json" }`). §2 기존 저장 customer-home/server/db/partnerSettings.ts(197줄 — 손대지 마라)는 보내지 않은 칸(카카오 URL 등)까지 덮어써서 쓸 수 없다 → 새 파일 server/db/landingTexts.ts. 라우터 server/routers/partnerAdmin.ts(194줄) :99 settings·updateSettings 가 presidentProcedure — 같은 파일에 import 1줄 + 프로시저 2개(200줄 이하). 트랜잭션은 tx-ledger 게이트(scripts/db/tx-ledger-check.mjs)가 server/repo/tx-ledger.json 등록을 요구한다(기존 항목 형식: site·line·domain·newFn·invariant·reads·guarantee·raceTest). 저장 문서 siteSettings/landingTexts {settingKey, settingValue(JSON 문자열), updatedAt} — partnerUpsertSetting 과 같은 모양. §3 탭 AdminPartnerHub.tsx:19 `{ id: "frontend", label: "세컨드잡 홈 화면", … minRole: "president" }`, 내용 AdminPartnerFrontend.tsx(50줄, 탭 hero/career → AdminPartnerHeroSection·AdminPartnerCareerSection). 탭 이름을 단언하는 곳 AdminPartnerHub.test.tsx:159·165, rp4.test.tsx:119·132, scripts/admin-qa/uxTabTargets.mjs:8, 도움말 partners.ts:63(AdminPartnerHub 가 해시 원천 — `node scripts/admin-help-hash.mjs` 갱신). §4 AdminPartnerSiteSettings.tsx(186줄) 수익 수치 3칸·본인 렌탈·메시지 제공자 — 새 홈이 읽지 않는다(서브 조사). §5 동일성 게이트 customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs PAIRS(customer-home/shared ↔ partners-recruiting/shared 바이트 동일).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LT2 — 관리자 "홈 화면 문구" 편집 + 남은 소형 묶음

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(커밋 전 diff 에 "??" 없는지). 모든 .ts/.tsx 200줄 이하. 빌드가 다시 만든 productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. `typeof … === "function"` 류 목 맞춤 분기·runTransaction 대체 경로 금지. 커밋 `feat(coway): PL-LT2 관리자 홈 화면 문구 편집·저장 병합·안 쓰는 칸 표시` + REPORT(§별 완료 여부).

## §1 JSON import (배포 전 필수)
`partners-recruiting/shared/landingTexts.ts:1` → `import fieldsData from "./landingTextFields.json" with { type: "json" };`. 세컨드잡 typecheck·시험·빌드가 통과해야 한다(안 되면 원문을 REPORT 에 적고 멈춰라 — 다른 방식으로 우회하지 마라).

## §2 저장 경로
- `customer-home/shared/landingTextFields.json` = partners 정본의 **바이트 동일 복사**(cp). `shared-copy-parity.gate.mjs` PAIRS 에 `"landingTextFields.json"` 추가.
- 새 `server/db/landingTexts.ts`: `getLandingTexts(): Promise<Record<string,string>>`(문서 없음·깨짐 → {}), `mergeLandingTexts(patch: Record<string, string | null>)` — `firestore.runTransaction` 안에서 siteSettings/landingTexts 를 읽고, patch 의 키마다 string 이면 trim 해서 덮어쓰고(빈 문자열이면 삭제), null 이면 삭제, 결과를 JSON 으로 그 문서 하나에만 set. **다른 siteSettings 문서는 읽기·쓰기 0회.** 입력 검증: 키는 카탈로그(customer-home/shared/landingTextFields.json)에 있는 것만, 값은 string|null, string 은 trim 후 그 키의 max 이하 — 어기면 TRPCError BAD_REQUEST(쓰기 0회). tx-ledger.json 에 이 트랜잭션 1건 등록(raceTest 는 아래 시험 이름).
- `partnerAdmin.ts`: `landingTexts: presidentProcedure.query(() => getLandingTexts())`, `updateLandingTexts: presidentProcedure.input(z.object({ patch: z.record(z.string(), z.string().nullable()) })).mutation(({ input }) => mergeLandingTexts(input.patch))`. 200줄 이하.
- 새 `server/db/landingTexts.test.ts`(기존 runTransaction 목 방식 — server/db/admin.userDocs.test.ts 참고): ① 기존 `{a:"1"}` 에 patch `{b:"2"}` → `{a:"1",b:"2"}`(병합, 덮어쓰기 아님) ② patch `{a:null}` → a 삭제 ③ 카탈로그 밖 키·max 초과·숫자 값 → BAD_REQUEST + set 0회 ④ 트랜잭션 밖 다른 siteSettings 문서 접근 0회 ⑤ 빈 문자열 → 삭제.

## §3 편집 화면
- `AdminPartnerHub.tsx:19` 탭 이름 → `홈 화면 문구`(id·권한 그대로). 탭 이름 단언(Hub.test·rp4.test·uxTabTargets.mjs)은 기대 문자열만 교체. 도움말 partners.ts:63 → "홈 화면 문구 — 세컨드잡 홈의 섹션별 글자를 바꿉니다. 비우면 원본 문구가 나옵니다. 디자인·사진·순서는 바뀌지 않습니다." + 해시 갱신(`node scripts/admin-help-hash.mjs` 로 AdminPartnerHub 를 원천으로 하는 화면), `node scripts/check-admin-help.mjs` exit 0.
- `AdminPartnerFrontend.tsx`: 위에 새 `AdminLandingTextsEditor`, 맨 아래 `<details>` "예전 홈 자료(지금 홈에 표시되지 않음)" 안에 기존 hero/career 탭 그대로(지우지 마라).
- 새 `AdminLandingTextsEditor.tsx`: 카탈로그를 section 별 `<details>` 로 묶고(첫 섹션만 펼침), 칸마다 라벨·입력(multiline 이면 textarea)·`글자 수 / max`·아래 작은 글씨 "비우면 기본 문구: {default 의 \n 은 공백으로}"(placeholder 도 default). `**강조**` 안내 한 줄("**로 감싼 부분은 원본과 같은 강조색으로 보입니다"). 로드는 `landingTexts` 쿼리, 저장 버튼은 **바뀐 칸만** patch(지운 칸은 null)로 `updateLandingTexts`, 저장 중 버튼 비활성, 성공·실패 안내. 200줄 넘으면 섹션 렌더를 같은 폴더 새 파일로 나누되 그 파일도 owns 로 본다(`customer-home/client/src/components/admin/AdminLandingTextsSection.tsx`).
- 새 `lt2.landingTextsEditor.test.tsx`: 섹션 제목들이 보인다, 한 칸만 바꾸고 저장 → mutate 1회·patch 에 그 키 하나, 칸을 지우고 저장 → 그 키 null, max 초과 입력 불가(maxLength), "비우면 기본 문구" 표시.
- 강조색 위 글자는 `var(--admin-on-accent)`(흰색 하드코딩 금지).

## §4 안 쓰는 칸 표시 (`AdminPartnerSiteSettings.tsx`)
수익 수치 섹션 제목 옆·본인 렌탈 칸·메시지 제공자 칸 옆에 작은 회색 글씨 `현재 홈에 표시되지 않음`(값·저장 동작은 그대로). 186줄 → 200 이하.

## §5 마무리
단일 vitest(바뀐·새 시험) → verify 포그라운드 끝까지 exit 0(두 앱) → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 §별 결과, 바뀐 줄, verify 끝 30줄(두 앱).

## 하지 마라 / 해도 된다
- 하지 마라: partnerSettings.ts·기존 updateSettings 수정, 히어로 슬라이드·커리어 카드 편집기 삭제, 세컨드잡 랜딩 컴포넌트 수정(§1 한 줄 외), 새 Firestore 컬렉션, 권한 변경.
- 해도 된다: 위 owns 의 새 파일·교체, 시험 기대 문자열 교체, 도움말 문구·해시.
