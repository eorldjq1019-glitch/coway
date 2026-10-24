---
intent: PL-DOC1 — 세컨드잡 회원 서류(신분증·통장 사본·사업자등록증) 제출을 켠다. 사장님 10-24 비공개 R2 버킷 `coway-private` 생성 + 전용 토큰(그 버킷만) 발급 + Vercel(eorldjq1019-glitch-coway-customer, Production·Preview)에 `R2_PRIVATE_BUCKET_NAME`·`R2_PRIVATE_ACCESS_KEY_ID`·`R2_PRIVATE_SECRET_ACCESS_KEY` 등록(클로드가 화면으로 이름 확인). 지금은 서버 기능만 있고 공개 버킷에 저장하게 돼 있어 기능 플래그로 꺼 둔 상태, 포털 업로드 화면·관리자 원본 보기도 없다. 서류는 **비공개 버킷에만** 저장하고(설정이 없으면 실패 — 공개 버킷으로 절대 넘어가지 않음), 회원은 포털에서 올리고, 관리자는 5분짜리 임시 주소로 원본을 보고 승인/반려한다.
risk: high
owns:
  - customer-home/server/storagePrivate.ts
  - customer-home/server/storagePrivate.test.ts
  - customer-home/server/_core/env.ts
  - customer-home/server/db/partnerDocSign.ts
  - customer-home/server/db/partnerDocs.ts
  - customer-home/server/routers/partnerPortal.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/procedures/partnerDocsAdmin.ts
  - customer-home/server/routers/partnerDocsAdmin.ts
  - customer-home/shared/menuProcedureMap.ts
  - customer-home/client/src/lib/adminAuditActionLabels.ts
  - customer-home/server/repo/tx-ledger.json
  - docs/ENV_VARIABLES.md
  - customer-home/server/partnerDocs.doc1.test.ts
  - customer-home/server/_core/menuGate.ts
  - customer-home/server/_core/menuProcedureMap.test.ts
  - customer-home/server/_core/maintenanceGate.ts
  - customer-home/client/src/components/partner/PartnerDocUploadCard.tsx
  - customer-home/client/src/components/partner/PartnerDocUploadCard.test.tsx
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerDocsAdminCard.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerDocsAdminCard.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx
  - customer-home/client/src/pages/PartnerPortal.test.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.test.tsx
  - customer-home/server/partnerDocs.signed.test.ts
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/scripts/check-branch-scope.mjs
  - customer-home/scripts/harness/public-procedures.json
  - customer-home/.env.example
  - _prod_batches/REPORT_PL-DOC1.md
owns_source: 클로드 확인(main, PL-EC1 합류 전 기준 — 합류 후 줄 번호는 grep 으로. 10-24 보강: EC1 이 owns 밖이라 못 고친 하네스 실패 3건(감사 라벨·ENV 문서·tx-ledger)과 partnerAdmin.ts 199줄을 반영해 owns 에 등록 파일을 추가) — server/storage.ts:16-31 getR2Client(R2_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY·R2_BUCKET_NAME, 공개 버킷 coway), :47-68 storagePut(partner-docs/ 접두사면 url "" 만 비움 — **같은 공개 버킷에 저장**), :83-90 storageGetSignedUrl / server/_core/env.ts:22-26 r2 설정 / server/routers/partnerPortal.ts:122-155 uploadDoc(flagGuard("partner_doc_upload"), 토큰 검증, 하루 5건, validateUploadFile, storagePut(`partner-docs/${partnerId}/…`), savePartnerDoc), :157-163 docs(signPartnerDocs) / server/db/partnerDocs.ts(컬렉션 partner_documents, savePartnerDoc·getPartnerDocs·updatePartnerDocStatus :83, 5년 보관 만료 retentionExpiresAt) / server/db/partnerDocSign.ts:9-41 signPartnerDocs(signer 기본값 storageGetSignedUrl = 공개 버킷 서명) / 플래그 server/db/featureFlagsExtra.ts:22·server/_core/flagGuard.ts:15·shared/featureFlagWiring.ts:6 / 클라이언트에서 uploadDoc·partnerPortal.docs 를 부르는 곳 0건(grep) / 관리자 권한 선례 partnerAdmin.ts bankAccountView(branchScopedProcedure + MANAGER_PLUS + assertLeadAccessById + 지점 검사) / 포털 client/src/pages/PartnerPortal.tsx 카드 배치.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 구현을 끝냈지만 커밋 없이 멈췄다 — 하네스 61/63. 원인은 계약: 새 라우터 파일을 server/routers/ 에 두게 해 "라우터 100% 바인딩" 게이트(routers.ts 미등록)에 걸렸고, 바뀐 화면·서버를 렌더·호출하는 기존 시험 4개(PartnerPortal·AdminPartnerLeads·PartnerLeadDetail 의 trpc 목에 새 프로시저 없음, partnerDocs.signed 의 uploadDoc 이 공개 저장소 목만 있음)가 owns 밖이었다
open:
  - none
---

# PL-DOC1 — 세컨드잡 서류 제출을 비공개 버킷으로 켜기

## 2차 이어서 하기
작업 트리에 1차 구현(커밋 안 됨)이 남아 있다. 되돌리지 말고(checkout·reset·stash 금지) 이어서 한다.
- (가) `git mv` 대신 새 파일 server/procedures/partnerDocsAdmin.ts 로 옮기고 server/routers/partnerDocsAdmin.ts 는 삭제, partnerAdmin.ts 의 import 경로를 `../procedures/partnerDocsAdmin.js` 로. partnerAdmin.ts 는 지금 200줄 — 더 늘리지 마라.
- (나) 시험 4개는 **목(mock) 보강만** 한다: PartnerPortal.test.tsx 의 trpc 목에 `partnerPortal.docs`·`partnerPortal.uploadDoc`, AdminPartnerLeads.test.tsx·PartnerLeadDetail.test.tsx 의 trpc 목에 `partnerAdmin.partnerDocsView`·`partnerAdmin.reviewPartnerDoc`(기존 bankAccountView 목과 같은 형태). partnerDocs.signed.test.ts 는 "Item 2: 업로드 저장·응답" 의 uploadDoc 이 비공개 저장소를 타도록 `./storagePrivate.js` 목을 추가하고, "Item 3" 서명 경로가 privateSignedUrl 을 쓰면 그 목도 맞춘다. **기존 `expect(` 줄은 하나도 지우거나 약하게 바꾸지 마라**(Item 1 의 storage.ts 공개 URL 단언은 storage.ts 동작이 그대로이므로 그대로 통과해야 한다). 단언의 대상 함수만 바뀌어 꼭 고쳐야 하는 줄이 있으면 REPORT 에 원래 줄과 바꾼 줄을 나란히 적어라.
- (라) server/storagePrivate.ts 는 `crypto.randomUUID()` 를 import 없이 전역에 기대고 있다 — 파일 맨 위에 `import crypto from "node:crypto";` 를 추가(다른 동작 변경 금지).
- (다) 하네스 63/63 이 되면 항목별로 나눠 커밋(한 번에 커밋해도 되지만 제목은 `feat(coway): PL-DOC1 …`), REPORT 도 커밋.

(아래는 1차 원문)

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지(@aws-sdk 는 이미 설치돼 있다). 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-DOC1-<번호> …` + REPORT(verify 원문 끝 40줄). **비밀값을 코드·시험·로그·REPORT 에 쓰지 마라**(시험은 시험 안에서 만든 가짜 문자열). 실제 R2 에 접속하는 시험 금지(S3 클라이언트는 목).

## 할 일
1. **비공개 저장소(server/storagePrivate.ts)**: env `R2_PRIVATE_BUCKET_NAME`·`R2_PRIVATE_ACCESS_KEY_ID`·`R2_PRIVATE_SECRET_ACCESS_KEY` + 기존 `R2_ACCOUNT_ID` 로 별도 S3Client. `privatePut(key, buffer, mime)`·`privateSignedUrl(key, expiresIn=300)`·`privateDelete(key)`. 셋 중 하나라도 비면 **예외 `PRIVATE_STORAGE_NOT_CONFIGURED`**(개발 환경에서도 공개 버킷·로컬로 대체하지 않는다). 키는 `partner-docs/` 로 시작해야만 허용. env.ts 에 이름 추가, .env.example 에 빈 값 3줄, docs/ENV_VARIABLES.md 에 3줄(기존 R2_BUCKET_NAME 줄 형식, 비밀 표기, 미설정 시 서류 업로드 실패 — 공개 버킷으로 대체 안 함). 시험: 설정 없음 → 예외·S3 호출 0회 / 접두사 아님 → 거부 / 정상 → Bucket 이 비공개 버킷 이름인지 단언.
2. **업로드·조회 경로 교체**: partnerPortal.ts uploadDoc 의 storagePut → privatePut. partnerDocSign.ts signer 기본값 → privateSignedUrl(5분). **storage.ts(공개 버킷)는 서류에 더 이상 쓰이지 않아야 한다** — grep 으로 partnerPortal·partnerDocSign 에 storagePut·storageGetSignedUrl 호출 0건 확인. 업로드 실패(설정 없음)면 사용자에게 "서류 저장소 준비 중입니다. 담당자에게 문의해 주세요." (내부 오류 문구 노출 금지).
3. **관리자 프로시저(새 파일 server/procedures/partnerDocsAdmin.ts)**: partnerAdmin.ts 는 EC1 합류 후 199줄이라(200줄 규칙) 새 프로시저를 거기에 쓰지 않는다. server/procedures/partnerDocsAdmin.ts 에(server/routers/ 폴더 금지 — 하네스 "tRPC 라우터 100% 바인딩"이 그 폴더 파일을 routers.ts 등록 대상으로 본다, 선례 server/procedures/partnerLookup.ts) `export const partnerDocsAdminProcedures = { partnerDocsView, reviewPartnerDoc }` 를 만들고 partnerAdmin.ts 에는 import 한 줄과 router 객체 안 `...partnerDocsAdminProcedures,` 한 줄만 추가(클라이언트 호출 경로는 trpc.partnerAdmin.partnerDocsView 그대로). partnerAdmin.ts 의 기존 줄을 합치거나 압축하지 마라. `partnerDocsView`(query: partnerId → 서류 목록 + 5분 임시 주소) · `reviewPartnerDoc`(mutation: docId, status approved|rejected, rejectionReason?(반려 시 필수 1~200자)) — 권한은 bankAccountView 와 같게(MANAGER_PLUS + 지점 검사 + assertLeadAccessById). 서류의 partnerId 가 요청 partnerId 와 다르면 거부. 원본 보기·심사 모두 createAuditLog(action "partner.doc_view"/"partner.doc_review", 파일 키·주소는 남기지 않음). 하네스가 요구하는 등록을 같이: shared/menuProcedureMap.ts·server/_core/maintenanceGate.ts(선례: bankAccountView 가 두 곳에 등록돼 있다), adminAuditActionLabels.ts 에 "partner.doc_view": "파트너 서류 원본 열람"·"partner.doc_review": "파트너 서류 심사", check-branch-scope·public-writes·public-procedures 가 요구하면 그 목록, runTransaction 을 새로 쓰면 server/repo/tx-ledger.json(`node scripts/db/tx-ledger-check.mjs` 통과). 거부 시험에 쓰기 0회 단언.
4. **회원 포털 카드(PartnerDocUploadCard.tsx)**: 서류 종류 선택(신분증 / 통장 사본 / 사업자등록증(선택)), 파일 선택(jpg·png·webp·pdf, 1MB 이하 — 넘으면 화면에서 먼저 안내), 업로드 → uploadDoc, 아래에 제출 목록(종류·제출일·상태 "확인 중"/"확인 완료"/"반려: 사유"). 안내 문구 "신분증은 주민등록번호 뒷자리를 가리고 올려 주세요. 제출한 서류는 비공개 저장소에 보관되고 담당자만 볼 수 있어요." 플래그가 꺼져 있으면(서버가 기능 꺼짐 응답) 카드 숨김. PartnerPortal.tsx 에서 계좌 카드 근처에 배치.
5. **관리자 카드(PartnerDocsAdminCard.tsx)**: PartnerLeadDetailPanel 의 계좌 카드 근처(승인 여부와 무관하게 매니저 이상에게 — 심사 전 확인용). 서류별 종류·제출일·상태, "원본 보기"(누를 때 partnerDocsView 로 새 임시 주소를 받아 새 창, rel noopener noreferrer), "확인 완료"/"반려(사유 입력)". 시험: 목록 렌더, 반려 사유 없으면 버튼 비활성.
6. **도움말**: partners.ts /partner-leads 에 서류 카드 한 줄 + 해시 갱신(`MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /partner-leads`).

## 하지 마라 / 해도 된다
- 하지 마라: 공개 버킷(storage.ts) 동작 변경, 서류를 공개 버킷·로컬 디스크로 대체 저장, 기능 플래그 기본값 변경(켜는 것은 배포 후 관리자 화면에서), 5년 자동 파기 작업 추가(별도), 새 Firestore 컬렉션·색인, 비밀값 기록.
- 해도 된다: 새 파일·시험, 하네스가 요구하는 원장·목록 등록.
