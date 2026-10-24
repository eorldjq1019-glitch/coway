---
intent: PL-EC1 — 사장님 10-23 "전자계약은 외주로 만들어 올 거야. 나중에 링크로 보내서 받고 DB 관리까지 돼야 돼." 서명 화면·증빙은 외주 시스템 몫, 우리는 ① 승인된 세컨드잡 회원에게 계약 링크 보내기(관리자) ② 외주 시스템이 보내는 서명 결과 받기(웹훅) ③ 회원별 계약 상태·서명본 위치 DB 보관·조회(관리자·포털·엑셀). 외주 형식이 아직 없으므로 받는 형식은 우리가 정하고 외주에 건넨다(명세: _prod_batches/PARTNER_CONTRACT_WEBHOOK_SPEC.md — 클로드 작성). 설계: _prod_batches/PRD_PARTNER_CONTRACT_DOCS_20261023.md 하단 "사장님 결정(10-23 밤)". 사장님 추가 결정: 초기 영업은 코웨이 앱 경유라 "서명 전 추천 링크 숨김"은 하지 않는다.
risk: medium
owns:
  - customer-home/server/db/partnerContract.ts
  - customer-home/server/partnerContract.ec1.test.ts
  - customer-home/server/partnerContract/contractWebhook.ts
  - customer-home/server/partnerContract/contractWebhook.test.ts
  - customer-home/server/_core/cronPublicRoutes.ts
  - customer-home/server/_core/app.ts
  - customer-home/server/_core/env.ts
  - customer-home/server/_core/maintenanceGate.ts
  - customer-home/server/_core/menuGate.ts
  - customer-home/shared/menuProcedureMap.ts
  - customer-home/server/_core/menuProcedureMap.test.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/db/partnerLeads.ts
  - customer-home/server/db/partnerPortal.ts
  - customer-home/server/routers/partnerPortal.ts
  - customer-home/shared/partnerPortalTypes.ts
  - customer-home/shared/partnerContract.ts
  - customer-home/server/routers/consultationsExport.ts
  - customer-home/server/consultationsExport.sj1.test.ts
  - customer-home/server/consultationsExport.test.ts
  - customer-home/server/consultationsExport.bk1.test.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerContractAdminCard.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerContractAdminCard.test.tsx
  - customer-home/client/src/components/partner/PartnerContractCard.tsx
  - customer-home/client/src/components/partner/PartnerContractCard.test.tsx
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/scripts/check-branch-scope.mjs
  - customer-home/scripts/harness/public-procedures.json
  - customer-home/.env.example
  - _prod_batches/REPORT_PL-EC1.md
owns_source: 클로드 확인(main a5c76fb + 서브 조사) — 지원자 문서 = consultationRequests(server/db/collections.ts:3), 승인 server/db/partnerReferrals.ts:31·73(partnerApprovalStatus "approved"), 승인 프로시저 server/routers/partnerAdmin.ts approvePartner(branchScopedProcedure + MANAGER_PLUS + assertLeadAccessById + 지점 검사), bankAccountView 같은 패턴 / 관리자 서랍 client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx(:20~ DetailData.lead 타입, :108 PartnerBankAccountAdminCard 렌더 — approved && isManagerOrAbove 블록), 서버 상세 server/db/partnerLeads.ts:96 getOperationsLead / 웹훅 선례 server/capacity/vercelSpendWebhook.ts(:11~ rawBody 캡처 verify, :24 assertRateLimit, :36-39 HMAC + timingSafeEqual, env 미설정 503, :60 중복 처리) 등록 server/_core/cronPublicRoutes.ts:10, rawBody 캡처 server/_core/app.ts:109 `express.json({ limit: "1mb", verify: verifyVercelSpendRawBody })`(URL 접두사 조건), 실제 진입점 api/index.ts:3 → createApp, env 이름 server/_core/env.ts:49 / 포털 client/src/pages/PartnerPortal.tsx:18 partnerPortal.summary, :145-157 카드들, 서버 server/routers/partnerPortal.ts:76 → server/db/partnerPortal.ts:99 getPartnerPortalSummary, 타입 shared/partnerPortalTypes.ts:27 / 감사 로그 server/db/auditLogs.ts:17 createAuditLog / 엑셀 server/routers/consultationsExport.ts 파트너 헤더(PL-SJ1: `신청일,…,마케팅동의,동의일`) / 새 프로시저 등록 선례 PL-PT1b(fae1099): docs/design/dual-store/public-writes.json, scripts/check-branch-scope.mjs, scripts/harness/public-procedures.json, 메뉴 매핑 server/_core/menuGate.ts·menuProcedureMap.test.ts, 점검 모드 목록 server/_core/maintenanceGate.ts:20.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 80분 제한 시간에 걸려 커밋·REPORT 없이 끊겼다(파일 16개 미커밋으로 남음) — 이번엔 항목 하나 끝날 때마다 바로 커밋하라
  - 웹훅 처리기가 트랜잭션 예외를 잡지 않아, Firestore 오류 시 응답 없이 요청이 매달린다(라우트가 void 로 호출)
  - 순서가 뒤바뀐 알림(서명 완료 뒤 늦게 온 contract.sent)이 status 를 signed → sent 로 되돌린다
open:
  - none
---

## 2차 이어서 하기(클로드 검토 반영 — 먼저 읽을 것)
- 레인에 1차가 남긴 변경이 있다(server/partnerContract/contractWebhook.ts·server/db/partnerContract.ts·shared/partnerContract.ts·카드 2개·시험들·배선). **되돌리지 말고 이어서** 완성하라. shared/menuProcedureMap.ts 수정은 메뉴 매핑 등록이라 허용(owns 에 추가됨).
- 추가 수정 ① contractWebhook.ts 의 서명 검증 이후 처리 전체(본문 파싱~감사 로그)를 try/catch 로 감싸 예외 시 `captureServerError` 후 500 `{ error: "INTERNAL" }`(내부 메시지 노출 금지), 응답은 정확히 1회. 시험: runTransaction 이 throw → 500.
- 추가 수정 ② 트랜잭션 안에서 현재 status 가 "signed" 인데 들어온 type 이 contract.sent 면 status·sentAt 은 그대로 두고 eventId 만 기록. 시험: signed 상태에 sent 도착 → status signed 유지.
- 할 일 1~7 중 남은 것 마저(포털 카드 배치·엑셀 열·도움말 해시·REPORT 확인).

# PL-EC1 — 세컨드잡 전자계약 연결부(외주 연동 대비)

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-EC1-<번호> …` + REPORT(verify 원문 끝 40줄). 새 컬렉션 만들지 마라(지원자 문서에 필드 추가). Firestore 색인 추가 금지. 시크릿 값을 코드·시험·로그·REPORT 에 쓰지 마라(시험은 시험 안에서 만든 임의 문자열).

## 데이터(shared/partnerContract.ts — 서버·화면 공용)
- `PARTNER_CONTRACT_STATUSES = ["none","sent","signed","declined","expired"]`, 라벨 `{ none:"계약 전", sent:"서명 대기", signed:"서명 완료", declined:"거절", expired:"만료" }`.
- 지원자 문서 필드 `contract`: `{ status, url|null, sentAt|null, signedAt|null, externalId|null, version|null, documentUrl|null, eventIds: string[](최근 50개), updatedAt, updatedBy }`. 없으면 status "none" 으로 읽는다.
- `isHttpsUrl(s)` — `new URL` 파싱 성공 + protocol "https:" 만 true(javascript:·http:·data: 거부).

## 할 일
1. **서버 저장(server/db/partnerContract.ts)**: `getPartnerContract(id)`, `setPartnerContractByAdmin({ id, status, url?, externalId?, documentUrl?, version? }, actor)` — 승인 완료(partnerApprovalStatus "approved") 지원자만, url·documentUrl 은 isHttpsUrl 아니면 거부, status "sent" 로 바꿀 때 url 필수·sentAt 기록, "signed" 로 바꿀 때 signedAt 기록. 트랜잭션으로 읽고 쓴다. createAuditLog(action "partner.contract_update", before/after 에 url 은 남기되 documentUrl 은 남기지 않음).
2. **관리자 프로시저(partnerAdmin.ts)**: `contractView`(query) · `setContract`(mutation) — approvePartner·bankAccountView 와 같은 권한(branchScopedProcedure + MANAGER_PLUS + assertLeadAccessById + 지점 검사). 하네스가 요구하는 등록(메뉴 매핑·점검 모드 목록·check-branch-scope·public-writes 원장)을 같이 한다. 거부 시험에는 **쓰기 0회** 단언.
3. **받는 주소(contractWebhook.ts)**: `POST /api/webhooks/partner-contract` 를 cronPublicRoutes.ts 에 등록. app.ts:109 의 rawBody 캡처가 이 경로에도 동작하게(기존 vercel-spend 동작 유지). 처리 순서: ① env `PARTNER_CONTRACT_WEBHOOK_SECRET` 없으면 503 ② assertRateLimit ③ 헤더 `x-cobil-signature: sha256=<hex>` 를 rawBody 의 HMAC-SHA256 과 timingSafeEqual 비교(길이 다르면 401, 헤더 없으면 401) ④ zod 본문 `{ eventId: string 1~100, type: "contract.sent"|"contract.signed"|"contract.declined"|"contract.expired", partnerId: string, externalId?: string ≤200, occurredAt: ISO 문자열, documentUrl?: https URL, url?: https URL, version?: string ≤50 }` 실패 400 ⑤ 트랜잭션: 문서 없음·지원자 아님·승인 아님 → 404(쓰기 0회), `contract.eventIds` 에 eventId 있으면 200 `{ ok:true, duplicate:true }`(쓰기 0회), 아니면 type 에 맞춰 status·시각·externalId·documentUrl 반영 + eventIds 앞에 추가(50개 유지) ⑥ createAuditLog(actorId "contract-webhook"). 응답 본문에 내부 오류 문구를 싣지 마라. env.ts 에 이름 추가, .env.example 에 빈 값 한 줄.
   - 시험(contractWebhook.test.ts): 시크릿 없음 503 / 서명 없음 401 / 서명 틀림 401(쓰기 0회) / 본문 형식 틀림 400 / 미승인 404(쓰기 0회) / 정상 signed → status signed·signedAt / 같은 eventId 재전송 → duplicate·쓰기 0회 / documentUrl 이 http: 면 400. 진입점 배선 시험: createApp() 에 등록돼 있는지(서명 없이 POST → 401 또는 503, 404 아님).
4. **관리자 카드(PartnerContractAdminCard.tsx)**: PartnerLeadDetailPanel 의 계좌 카드 바로 아래(같은 approved && 매니저 이상 조건). 상태 배지(라벨), 링크 입력칸 + "링크 저장(발송 표시)" → setContract(status "sent"), 저장된 링크 "복사" 버튼, 상태 선택(수동 변경 — 외주 연동 전 대비) + 저장, 서명본 링크 있으면 "서명본 열기"(target _blank, rel noopener noreferrer), 발송일·서명일 표시(KST). 시험: 미승인이면 카드 없음, http 링크 저장 시 오류 문구, signed 면 "서명 완료"와 서명일.
5. **회원 포털**: getPartnerPortalSummary 에 `contract: { status, url, signedAt }` 추가(타입 포함, documentUrl·eventIds 는 보내지 않음). PartnerContractCard: status "sent" 이고 url 이 https 면 "계약서 서명하기" 버튼(외부 링크), "signed" 면 "계약 완료 · {서명일}", "none" 이면 카드 숨김, declined/expired 면 "계약 진행이 멈췄어요. 담당자에게 문의해 주세요." PartnerPortal.tsx 에 PartnerReviewStatusCard 다음에 배치. 시험 PartnerContractCard.test.tsx.
6. **지원자 엑셀**: 파트너 헤더 끝(동의일 뒤)에 `계약 상태,서명일` 추가(라벨·KST 날짜). 고객 헤더 그대로. 기존 파트너 헤더 기대값만 갱신.
7. **도움말**: partners.ts /partner-leads 에 계약 카드 한 줄 + 해시 갱신(`MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /partner-leads`). (PL-SJ3 와 같은 파일을 고칠 수 있다 — 합칠 때 클로드가 처리. 이 계약에서는 이 화면 항목만.)

## 하지 마라 / 해도 된다
- 하지 마라: 추천 링크 숨김·정산 차단(사장님 결정으로 제외), 새 컬렉션·색인, 문자 자동 발송, 외주 시스템 호출 코드, 승인·거절 로직 변경, 고객 화면·고객 엑셀 변경, 시크릿 값 기록.
- 해도 된다: 새 파일·시험, 하네스가 요구하는 원장·목록 등록, 파트너 헤더 기대값 갱신(단언 삭제 금지).
