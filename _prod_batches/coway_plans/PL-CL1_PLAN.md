---
intent: PL-CL1 — 사장님 10-31 "숨긴 예전 자료 삭제 승인". ① 어디서도 import 하지 않는 관리자 부품 7개 삭제(AdminDiscountSettings, LegacyShowroomFold, AdminInboxExportDialog, AdminProductTagPicker, HelpHint, store-site/CategoryTree, PartnerOnboardingQuestWidget)와 안 쓰는 LEGACY_SCENE_TEXTS ② 클로드 검수에서 찾은 한글 리터럴 게이트 우회 — String.fromCharCode(숫자…) 로 한글을 숨긴 10곳을 정상 글자 상수로 ③ 그중 "예전 홈 자료(지금 홈에 표시되지 않음)" 라벨은 사실과 다르다(새 랜딩 히어로 useHeroCopy 가 사이트 설정 히어로 문구가 비면 히어로 슬라이드 첫 장 제목을 쓴다) → 문구 정정 ④ 숫자 코드 한글 우회를 막는 정적 시험 추가. 히어로 슬라이드·커리어 카드 편집기는 지우지 않는다.
bundle: 관리자 정리 승인분(안 쓰는 부품 삭제)과 같은 화면의 게이트 우회 정리를 한 계약에 묶었다.
risk: medium
owns:
  - customer-home/client/src/components/admin/AdminDiscountSettings.tsx
  - customer-home/client/src/components/admin/LegacyShowroomFold.tsx
  - customer-home/client/src/components/admin/AdminInboxExportDialog.tsx
  - customer-home/client/src/components/admin/AdminProductTagPicker.tsx
  - customer-home/client/src/components/admin/AdminProductTagPicker.test.tsx
  - customer-home/client/src/components/admin/HelpHint.tsx
  - customer-home/client/src/components/admin/store-site/CategoryTree.tsx
  - customer-home/client/src/components/admin/PartnerOnboardingQuestWidget.tsx
  - customer-home/client/src/components/admin/adminDialog.test.tsx
  - customer-home/client/src/components/admin/won1.amountHint.test.tsx
  - customer-home/client/src/lib/showroomRemnants.test.ts
  - customer-home/client/src/lib/storeSiteTokens.test.ts
  - customer-home/client/src/store/storeQaFixes.test.ts
  - customer-home/scripts/admin-contrast-baseline.json
  - customer-home/scripts/css-classes.baseline.json
  - customer-home/scripts/check-admin-help.mjs
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/components/admin/AdminLandingTextsEditor.tsx
  - customer-home/client/src/pages/AdminPartnerFrontend.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/lib/adminLandingTexts.ts
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/client/src/lib/cl1.noCharCodeKorean.test.ts
  - _prod_batches/REPORT_PL-CL1.md
owns_source: 클로드 확인 — 7개 부품 각각 git grep 결과 client/src·server·shared 의 import 참조 0건(자기 파일·시험 제외). 시험·기준선 참조 adminDialog.test.tsx:6,84 PartnerOnboardingQuestWidget, won1.amountHint.test.tsx:49 AdminDiscountSettings, showroomRemnants.test.ts:8,14 LegacyShowroomFold, storeSiteTokens.test.ts:17 CategoryTree, storeQaFixes.test.ts:38,40 PartnerOnboardingQuestWidget, admin-contrast-baseline.json:80,90, css-classes.baseline.json:51 LegacyShowroomFold, check-admin-help.mjs:37-38 HelpHint.tsx 제외 줄. LEGACY_SCENE_TEXTS 는 adminNavGroups.ts:99 정의만 있고 사용 0건. fromCharCode 한글 10곳 AdminLandingTextsEditor.tsx:17-25(9개, 줄 끝 주석에 원문), AdminPartnerFrontend.tsx:38(예전 홈 자료 라벨), AdminPartnerSiteSettings.tsx:120. 히어로 문구 우선순위 partners-recruiting/client/src/components/heroCopy.ts:40-55(prop, config.heroCopy, slide 첫 장, 기본값), LandingHero.tsx 가 useHeroCopy 사용.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-CL1 — 안 쓰는 관리자 부품 삭제·숫자 코드 한글 우회 정리

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test·QA 레인을 돌리지 마라, 백그라운드 실행 금지.** 한글은 Edit 도구로(셸 리다이렉트 금지). **String.fromCharCode·문자열 쪼개기·이스케이프로 한글을 숨기지 마라** — 관리자 TSX 한글 래칫이 걸리면 글자를 lib 의 texts 상수(.ts)로 옮겨라. 새 시험 200줄 이하. 커밋 `chore(coway): PL-CL1 안 쓰는 관리자 부품 7개 삭제·숫자 코드 한글 우회 정리·예전 홈 자료 라벨 정정` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. 새 시험 cl1.noCharCodeKorean.test.ts: client/src·server 의 .ts/.tsx(시험 파일 제외)에서 `String.fromCharCode(` 뒤 첫 인자가 44032~55203(한글 음절) 인 호출이 0건 — 먼저 실패(10곳) 확인. 같은 시험에 "7개 부품 파일이 없다"와 "LEGACY_SCENE_TEXTS 가 adminNavGroups 에 없다" 단언.
2. 새 lib 파일 adminLandingTexts.ts 에 숫자 코드 10곳의 원문을 상수로(AdminLandingTextsEditor 9개는 줄 끝 주석의 원문, SiteSettings :120 은 숫자를 디코드한 원문 그대로 — node 로 출력해 확인하고 REPORT 에 원문 표). 각 파일은 그 상수를 import 해서 쓴다. 화면 글자는 하나도 바뀌지 않아야 한다 — 단 아래 3번 라벨만 예외.
3. AdminPartnerFrontend.tsx 접힘 제목 상수 값: "예전 홈 자료 — 히어로 슬라이드 첫 장 제목은 사이트 설정의 히어로 문구가 비어 있을 때 홈 첫 화면에 쓰입니다".
4. 7개 부품 파일과 AdminProductTagPicker.test.tsx 삭제(git rm). adminNavGroups.ts 에서 LEGACY_SCENE_TEXTS 삭제.
5. 참조 정리 — 지운 파일을 가리키는 항목만 지운다: adminDialog·won1.amountHint·showroomRemnants·storeSiteTokens·storeQaFixes 시험의 해당 파일 경로·단언(지운 부품을 읽는 단언만, 다른 단언 그대로 — REPORT 에 지운 단언 줄 원문 전부), admin-contrast-baseline.json·css-classes.baseline.json 의 해당 파일 항목, check-admin-help.mjs:37-38 의 HelpHint.tsx 제외 두 줄(파일이 없으니 불필요). 기준선의 다른 항목·수치는 건드리지 마라.
6. 도움말: `node scripts/check-admin-help.mjs` 가 낡음을 보고하면 `node scripts/admin-help-hash.mjs <화면>` 값으로 partners.ts 의 sourceHash·reviewedAt("2026-10-31") 갱신.
7. 포그라운드 확인: `node scripts/check-css-classes.mjs`, `node scripts/check-i18n.mjs`, `node scripts/check-admin-help.mjs`, `node scripts/check-admin-contrast.mjs` 각각 통과, `npx vitest run client/src/lib/cl1.noCharCodeKorean.test.ts client/src/lib/showroomRemnants.test.ts client/src/lib/storeSiteTokens.test.ts client/src/store/storeQaFixes.test.ts client/src/components/admin --testTimeout=20000` 통과, `npx tsc --noEmit -p .` 통과 → owns 파일만 경로 지정 add(삭제는 git rm) → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 히어로 슬라이드·커리어 카드 편집기·서버·데이터 삭제, 게이트 스크립트 완화(check-admin-help 는 HelpHint 두 줄만), 래칫 기준값 수정, 단언 완화, 한글 숨기기.
- 해도 된다: 7개 파일 삭제, 지운 파일 참조만 정리, 글자 상수 파일, 라벨 정정, 새 정적 시험.
