---
intent: PL-DOC1b — 10-24 배포 전 관리자 QA 실주행(main f042887)에서 나온 2건. (A) 연동 시험 1건 실패. server/adminMutations.partner.integration.test.ts "partnerPortal.uploadDoc 유효한 포털 토큰으로 신분증 서류를 정상 업로드…" 가 `TRPCError: 서류 저장소 준비 중입니다.` 로 실패 — PL-DOC1 이 uploadDoc 을 비공개 저장소(storagePrivate.privatePut)로 바꿨고, 실주행 환경에는 비공개 버킷 설정이 없어(설계대로) 예외가 난다. 이 연동 시험은 하네스 단위 게이트가 아니라 QA 레인에서만 돌아 DOC1 레인에서 걸리지 않았다. (B) 화면 품질 점검 콘솔 오류 24건(/admin/partner-leads, React "Encountered two children with the same key") — 담당자 필터 option key 가 `s.openId || s.id` 라 같은 openId 를 가진 직원 문서 둘(문서 id≠openId 인 옛 문서 + doc(openId) 문서)이면 겹친다. 클로드 서브에이전트가 에뮬레이터에서 재현·확정(대조군 0건, 재현군 key=점검 계정 uid 1건).
risk: low
owns:
  - customer-home/server/adminMutations.partner.integration.test.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.dupkey.test.tsx
  - _prod_batches/REPORT_PL-DOC1b.md
owns_source: 클로드 확인(main f042887) — c:/tmp/dep1024 QA 레인 `facts-full.integration.json` 실패 1건(위 시험, partnerPortal.ts:154 TRPCError). 같은 파일 :137-196 describe("partnerPortal.uploadDoc") 가 성공 경로(:157-175, fileKey `^partner-docs\/`·fileUrl "" 단언)와 거부 경로(:177-) 두 개. `grep -rlE "uploadDoc|partnerDocsView|reviewPartnerDoc|setContract|contractView|partner-contract" --include=*.integration.test.ts server` → 이 파일 하나. 비공개 저장소 모듈은 server/storagePrivate.ts(privatePut·privateSignedUrl·privateDelete). (B) PartnerLeadFilterChips.tsx:79 `<option key={s.openId || s.id} value={s.openId || s.id}>`(PLD1 2dbb9fb 추가), staffList 는 server/db/partnerLeads.ts:19 listStaffUsers 가 `{id: 문서id, openId: data.openId 또는 문서id}` 로 준다. 선례 PartnerLeadDetailSections.tsx:143 은 이미 `key={s.id}`. 기존 시험 PartnerLeadFilterChips.test.tsx 는 건드리지 않는다.
verify: firebase emulators:exec --only firestore --project coway-2026 "cd customer-home && npx vitest run --config vitest.integration.config.ts server/adminMutations.partner.integration.test.ts" && cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차 거부 경로 단언 `partner_documents where partnerId == 이 시험 partnerId` 의 size 0 은, 같은 describe 의 성공 시험이 먼저 같은 partnerId 로 문서를 저장하고 integration.setup 이 시험 사이에 DB 를 비우지 않아 항상 실패한다 — 레인에 시드가 없어 연동 시험이 돌지 않아 못 잡았다
open:
  - none
---

# PL-DOC1b — 서류 업로드 연동 시험을 비공개 저장소 기준으로

## 2차 이어서 하기
커밋 7e82408·2032e18 은 그대로 둔다. 거부 경로 시험(잘못된 토큰)만 고친다: 호출 **전에** `partner_documents where partnerId == partnerId` 건수를 세고, 거부된 뒤 다시 세어 **같은지** 단언한다(`expect(after).toBe(before)`). `privatePut` 0회 단언은 그대로. 다른 줄은 바꾸지 마라. 연동 시험은 시드가 있어야 돈다 — 이번에도 에뮬레이터 실행은 하지 말고 하네스만 돌려라(클로드가 QA 레인으로 확인). 커밋 `test(coway): PL-DOC1b 거부 경로 단언을 전후 건수 비교로` + REPORT_PL-DOC1b.md 도 커밋.

(아래는 1차 원문)

이 레인에서 실행. owns 밖 수정 금지(특히 server/storagePrivate.ts·partnerPortal.ts 동작 변경 금지), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. verify 첫 명령은 저장소 루트(이 레인 최상위)에서 실행한다 — QA 레인(scripts/admin-qa/lane.mjs:114)과 같은 방식으로 Firestore 에뮬레이터 안에서 연동 시험을 돌린다(운영 DB 접속 없음, integration.setup 이 127.0.0.1 만 허용). 에뮬레이터가 안 뜨면 원문을 REPORT 에 적고 하네스만 돌려라 — 연동 시험은 클로드가 QA 레인으로 다시 확인한다. 커밋 `test(coway): PL-DOC1b 서류 업로드 연동 시험 비공개 저장소 목` + REPORT(verify 원문 끝 40줄).

## 할 일
1. 이 시험 파일 맨 위에 `vi.mock("./storagePrivate.js", …)` 를 추가해 `privatePut` 이 실제 R2 에 접속하지 않고 `{ key: <받은 키> }` 를 돌려주게 한다(`privateSignedUrl`·`privateDelete` 도 목). `vi` 를 vitest import 에 추가.
2. 성공 경로 시험에 단언 추가: privatePut 이 1회 호출됐고 첫 인자가 `partner-docs/partner-upload-doc-test/` 로 시작. 거부 경로(잘못된 토큰) 시험에 단언 추가: privatePut 0회, `partner_documents` 에 partnerId 가 이 시험의 것인 문서 0건.
3. 기존 `expect(` 줄은 지우거나 약하게 바꾸지 마라.
4. (B) PartnerLeadFilterChips.tsx:79 의 `key={s.openId || s.id}` 를 `key={s.id}` 로(value 는 그대로). **실패하는 시험 먼저**: 새 파일 PartnerLeadFilterChips.dupkey.test.tsx — staffList 에 `{id:"docA", openId:"same"}`·`{id:"same", openId:"same"}` 두 명을 넣어 렌더하고 `console.error` 스파이에 "same key" 경고 0회 단언, option 이 두 개 렌더되는지 단언. 수정 전에 실패하는 것을 확인한 뒤 고친다. 커밋 `fix(coway): PL-DOC1b 담당자 필터 option key 를 문서 id 로`.

## 하지 마라 / 해도 된다
- 하지 마라: 4번 한 줄 외 소스 코드 수정, 비공개 버킷 설정값(가짜 포함)을 env 로 주입해 통과시키기, 다른 시험 파일 수정.
- 해도 된다: 이 파일 안 다른 describe 에 영향이 없도록 목을 `beforeEach` 에서 초기화(vi.mocked(...).mockClear()).
