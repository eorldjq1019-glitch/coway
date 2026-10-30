---
intent: PL-FX2 — 배포 전 깨끗한 폴더 QA 실주행(dep1031d, main fbd15cc)에서 관리자 게이트 실패 2건, 둘 다 PL-LT2(관리자 "홈 화면 문구" 편집 화면)에서 나옴. ① 화면 겹침 128건 — 편집기가 접힌 섹션(details)의 입력칸도 DOM 에 남겨, 접힌 섹션들의 입력칸이 같은 자리에서 겹친다(예 "렌탈 소개 부업이란?" 입력 × "주변에 필요한 집" 입력) ② QA 시나리오 4건 실패(partnerAdmin upsert·delete HeroSlide·CareerCard) — 옛 히어로 슬라이드·커리어 카드 편집을 "예전 홈 자료" 접힘 안으로 넣어 시나리오가 버튼을 못 찾는다.
bundle: 같은 QA 실주행에서 나온 같은 화면(LT2)의 실패 2건을 묶었다.
risk: low
owns:
  - customer-home/client/src/components/admin/AdminLandingTextsEditor.tsx
  - customer-home/client/src/components/admin/lt2.landingTextsEditor.test.tsx
  - customer-home/client/src/pages/AdminPartnerFrontend.tsx
  - customer-home/scripts/admin-qa/scenarios/write-safe-partnerFrontend.mjs
  - customer-home/scripts/admin-qa/selectors.mjs
  - _prod_batches/REPORT_PL-FX2.md
owns_source: 클로드 확인 — QA facts ux 키 pc 라이트 /partner-hub#홈 화면 문구·/partner-frontend 의 overlap 목록(input.w-full 끼리·textarea 와 겹침), check-admin-qa 출력 "scenario partnerAdmin.deleteHeroSlide failed" 외 3건·"겹침 128". AdminLandingTextsEditor.tsx:117-163 섹션마다 details open={idx===0} 안에 입력칸 전부 렌더. AdminPartnerFrontend.tsx:17-55 details "예전 홈 자료" 안에 히어로·커리어 편집. 시나리오 write-safe-partnerFrontend.mjs:34-70 /admin/partner-frontend 로 가서 바로 슬라이드 입력칸·저장 버튼·article 을 찾는다. 선택자 selectors.mjs:111 "/admin/partner-frontend".
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-FX2 — 홈 화면 문구 편집기 겹침·QA 시나리오

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test·QA 레인을 돌리지 마라, 백그라운드 실행 금지** — 아래 단독 시험만 포그라운드로. 전체 검증·QA 실주행은 클로드가 한다. 커밋 `fix(coway): PL-FX2 홈 화면 문구 편집기 접힌 섹션 미렌더·QA 시나리오 예전 홈 자료 펼침` + REPORT.

## 할 일
1. AdminLandingTextsEditor.tsx: 섹션마다 열림 상태를 React 상태로 들고(`details` 의 onToggle 로 동기화하거나 버튼+aria-expanded 로 바꿔도 된다), **닫힌 섹션은 입력칸을 렌더하지 않는다**(제목 줄만). 첫 섹션은 처음부터 열림. 입력값·바뀐 칸 추적(patch)은 섹션을 닫았다 열어도 유지(상위 상태에 있으니 그대로 두면 된다 — 확인만). 저장 동작·patch 계산은 바꾸지 마라. 200줄 이하.
2. AdminPartnerFrontend.tsx: "예전 홈 자료" 도 같은 방식 — 닫혀 있으면 히어로·커리어 편집기를 렌더하지 않는다. 열면 지금과 같이 보인다.
3. QA 시나리오 write-safe-partnerFrontend.mjs: `/admin/partner-frontend` 진입 직후 "예전 홈 자료" 펼침(제목 클릭 — 텍스트로 찾기)을 한 번 하고 나서 기존 단계 그대로. 펼침 선택자가 필요하면 selectors.mjs 의 "/admin/partner-frontend" 에 `legacyToggle` 추가.
4. lt2.landingTextsEditor.test.tsx 에 단언 추가: 처음엔 첫 섹션 입력칸만 DOM 에 있고 둘째 섹션 입력칸은 없다, 둘째 섹션을 열면 생긴다, 닫았다 열어도 입력한 값이 남아 있다. 기존 단언 삭제 금지.
5. 단독 시험 포그라운드: `npx vitest run client/src/components/admin/lt2.landingTextsEditor.test.tsx --testTimeout=20000`(+ AdminPartnerFrontend 관련 시험이 있으면 git ls-files 로 찾아 함께) 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 저장 로직·서버·글자 목록 변경, QA 도구(ux-sweep·check-admin-qa) 수정·완화, 하네스 실행.
- 해도 된다: 접힌 섹션 미렌더, 시나리오에 펼침 한 단계, 선택자 1개, 시험 단언 추가.
