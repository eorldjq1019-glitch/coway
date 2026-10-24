---
intent: PL-DOC1b — 10-24 배포 전 관리자 QA 실주행(main f042887)에서 연동 시험 1건 실패. server/adminMutations.partner.integration.test.ts "partnerPortal.uploadDoc 유효한 포털 토큰으로 신분증 서류를 정상 업로드…" 가 `TRPCError: 서류 저장소 준비 중입니다.` 로 실패 — PL-DOC1 이 uploadDoc 을 비공개 저장소(storagePrivate.privatePut)로 바꿨고, 실주행 환경에는 비공개 버킷 설정이 없어(설계대로) 예외가 난다. 이 연동 시험은 하네스 단위 게이트가 아니라 QA 레인에서만 돌아 DOC1 레인에서 걸리지 않았다.
risk: low
owns:
  - customer-home/server/adminMutations.partner.integration.test.ts
  - _prod_batches/REPORT_PL-DOC1b.md
owns_source: 클로드 확인(main f042887) — c:/tmp/dep1024 QA 레인 `facts-full.integration.json` 실패 1건(위 시험, partnerPortal.ts:154 TRPCError). 같은 파일 :137-196 describe("partnerPortal.uploadDoc") 가 성공 경로(:157-175, fileKey `^partner-docs\/`·fileUrl "" 단언)와 거부 경로(:177-) 두 개. `grep -rlE "uploadDoc|partnerDocsView|reviewPartnerDoc|setContract|contractView|partner-contract" --include=*.integration.test.ts server` → 이 파일 하나. 비공개 저장소 모듈은 server/storagePrivate.ts(privatePut·privateSignedUrl·privateDelete).
verify: firebase emulators:exec --only firestore --project coway-2026 "cd customer-home && npx vitest run --config vitest.integration.config.ts server/adminMutations.partner.integration.test.ts" && cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-DOC1b — 서류 업로드 연동 시험을 비공개 저장소 기준으로

이 레인에서 실행. owns 밖 수정 금지(특히 server/storagePrivate.ts·partnerPortal.ts 동작 변경 금지), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. verify 첫 명령은 저장소 루트(이 레인 최상위)에서 실행한다 — QA 레인(scripts/admin-qa/lane.mjs:114)과 같은 방식으로 Firestore 에뮬레이터 안에서 연동 시험을 돌린다(운영 DB 접속 없음, integration.setup 이 127.0.0.1 만 허용). 에뮬레이터가 안 뜨면 원문을 REPORT 에 적고 하네스만 돌려라 — 연동 시험은 클로드가 QA 레인으로 다시 확인한다. 커밋 `test(coway): PL-DOC1b 서류 업로드 연동 시험 비공개 저장소 목` + REPORT(verify 원문 끝 40줄).

## 할 일
1. 이 시험 파일 맨 위에 `vi.mock("./storagePrivate.js", …)` 를 추가해 `privatePut` 이 실제 R2 에 접속하지 않고 `{ key: <받은 키> }` 를 돌려주게 한다(`privateSignedUrl`·`privateDelete` 도 목). `vi` 를 vitest import 에 추가.
2. 성공 경로 시험에 단언 추가: privatePut 이 1회 호출됐고 첫 인자가 `partner-docs/partner-upload-doc-test/` 로 시작. 거부 경로(잘못된 토큰) 시험에 단언 추가: privatePut 0회, `partner_documents` 에 partnerId 가 이 시험의 것인 문서 0건.
3. 기존 `expect(` 줄은 지우거나 약하게 바꾸지 마라.

## 하지 마라 / 해도 된다
- 하지 마라: 소스 코드 수정, 비공개 버킷 설정값(가짜 포함)을 env 로 주입해 통과시키기, 다른 시험 파일 수정.
- 해도 된다: 이 파일 안 다른 describe 에 영향이 없도록 목을 `beforeEach` 에서 초기화(vi.mocked(...).mockClear()).
