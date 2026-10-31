---
intent: PL-PV1 — 사장님 10-31 "우리나라 개인정보 민감한 거 알지, 파기 신청 때 백엔드까지 삭제가 잘 되나". 운영 확인(테스트 3건)은 깨끗했지만, 코드 확인에서 즉시 파기(purgeLeadRelated)가 놓치는 개인정보 3군데를 찾았다. ① 상담 활동 기록(consultationActivities)의 body(직원 메모 복사본, 고객 취소 사유)·metadataJson.reasonDetail 을 안 지운다(지금은 metadataJson.actorIp 만) ② 상담 원본의 statusHistory 배열 note(직원 메모)와 하위 컬렉션 statusHistory 의 note 를 안 지운다 ③ 승인된 장팀장렌탈 파트너의 계좌(partnerBankAccounts/{id}), 신분증·통장 사본(partner_documents 기록과 저장소 파일), 추천 코드의 ownerName·partnerName, 파트너 포털 토큰을 전혀 안 건드린다.
bundle: 같은 파기 함수의 누락 3곳을 한 계약으로 묶었다.
risk: high
owns:
  - customer-home/server/db/retentionScope.ts
  - customer-home/server/db/retentionScopeFields.ts
  - customer-home/server/db/retentionPartnerScope.ts
  - customer-home/server/retentionScope.test.ts
  - customer-home/server/retentionScope.rt1.test.ts
  - customer-home/server/retentionScope.pv1.test.ts
  - customer-home/server/retentionPartnerScope.pv1.test.ts
  - _prod_batches/REPORT_PL-PV1.md
owns_source: 클로드 확인 — retentionScope.ts:53 purgeLeadRelated(cId, opts.legalHold), :115-117 consultationActivities 는 FieldPath metadataJson.actorIp 삭제만. 활동 body 출처 server/db/crm.ts:118-121 단계 변경 시 body 에 메모 원문 포함, server/db/consultations.ts:78-86 고객 취소 사유 body 와 metadataJson.reasonDetail. statusHistory 출처 server/db/statusHistory.ts:13-46 원본 문서 statusHistory 배열에 note, 실패 시 하위 컬렉션 statusHistory. retentionScopeFields.ts:3 LEAD_DOC_DELETE_FIELDS 에 statusHistory 없음. 파트너: server/db/partnerBankAccounts.ts:40 partnerBankAccounts 문서 id 가 partnerId, server/db/partnerDocs.ts:35-48 partner_documents 에 partnerId·fileName·fileUrl·fileKey, server/storage.ts:104 storageDelete(relKey), server/db/partnerReferrals.ts:51,69 referralCodes 문서에 partnerId 가 consultationId·ownerName·partnerName·label·enabled, server/db/partnerPortal.ts:42,54 partnerPortalTokens 에 partnerId·revokedAt·revocationReason, 정산 partnerSettlements(partnerId). 호출부 retention.ts:186 purgeLeadImmediately, retention.ts:78,117 정기 파기, scripts/purge-related-for-purged-leads.ts:3 보정 스크립트.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PV1 — 즉시 파기 누락 3곳(활동 메모·상태 이력 메모·파트너 계좌·서류)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test·QA 레인을 돌리지 마라, 백그라운드 실행 금지, 운영 DB·Supabase·저장소 실접속 금지(시험은 목으로만).** 한글은 Edit 도구로. 새 시험은 200줄 이하 주제별 파일, 새 소스 파일 200줄 이하. 커밋 `fix(coway): PL-PV1 즉시 파기 누락 — 활동 메모·상태 이력 메모·파트너 계좌·서류·추천 코드 이름` + REPORT.

## 할 일 (실패하는 시험 먼저 — 변형 입력 전부)
1. 새 시험 retentionScope.pv1.test.ts(먼저 실패 확인, 기존 retentionScope.test.ts 의 firestore 목 방식을 따라라):
   - consultationActivities 3건(단계 변경 body "상태가 … (메모: 김철수 010-1234-5678)", 고객 취소 body "…요청했습니다: 이사" + metadataJson.reasonDetail "서울시 …", 접수 템플릿 body) → 3건 모두 body 가 "***" 로 바뀌고 metadataJson.reasonDetail·metadataJson.actorIp 삭제, type·createdAt·consultationId 는 그대로. 다른 상담(c2)의 활동은 그대로.
   - 원본 문서 statusHistory 배열 2개 항목(note 있음/없음) → 배열은 남고 각 항목의 note 가 null, fromStage·toStage·changedAt·actorId 그대로. statusHistory 필드가 없으면 업데이트에 statusHistory 를 넣지 않는다.
   - 하위 컬렉션 statusHistory 문서 2개 → note 삭제.
   - legalHold true 여도 위 세 가지(메모)는 지운다(메모는 법정 보관 대상이 아니다). 기존 legalHold 보존 대상(intakePackets 등)은 기존 동작 그대로.
   - 위 단계 중 하나가 예외면 counts.errors 에 이름이 들어가고 나머지 단계는 계속(기존 규약).
2. 새 시험 retentionPartnerScope.pv1.test.ts(먼저 실패 확인):
   - 정산 기록(partnerSettlements where partnerId == cId) 0건: partnerBankAccounts/{cId} 문서 삭제, partner_documents(partnerId == cId) 2건 → 각 fileKey 로 storageDelete 호출 후 문서 삭제(fileKey 없으면 storageDelete 생략·문서 삭제), referralCodes(partnerId == cId 또는 ownerConsultationId == cId) → ownerName·partnerName 삭제, label "삭제된 회원", enabled false, partnerPortalTokens(partnerId == cId) → revokedAt 지금·revocationReason "purged".
   - 정산 기록 1건 이상(세금 신고용 법정 보관): 계좌 문서는 지우지 않고 retentionLegalHold true 만 표시, 신분증·통장 사본(partner_documents·저장소 파일)은 그래도 삭제, 추천 코드·포털 토큰 처리는 동일.
   - storageDelete 가 false 또는 예외 → 그 문서는 지우지 않고 counts.errors 에 "partnerDocsStorage", 다른 문서는 계속.
   - 파트너가 아닌 일반 상담(해당 컬렉션 0건) → 읽기만 하고 쓰기 0회.
3. retentionPartnerScope.ts 새 파일: `export async function purgePartnerData(cId: string, counts)` — 위 규칙. storageDelete 는 `../storage.js` 에서 import.
4. retentionScope.ts: consultationActivities 단계를 body "***"·metadataJson.reasonDetail·metadataJson.actorIp 삭제로 교체(FieldPath 사용), 원본 문서 단계(a)에서 statusHistory 배열이 있으면 note 를 null 로 바꾼 배열로 덮어쓰기, 하위 statusHistory 컬렉션 note 삭제 단계 추가, 마지막에 purgePartnerData 호출. RelatedPurgeCounts 에 statusHistory·partnerBankAccounts·partnerDocuments·referralCodes·partnerPortalTokens 카운트 추가(기존 카운트 이름 유지).
5. 기존 retentionScope.test.ts·retentionScope.rt1.test.ts 가 새 컬렉션 조회 때문에 목이 모자라 깨지면 목에 빈 컬렉션 응답만 추가하라(단언 삭제·완화 금지).
6. 포그라운드 확인: `npx vitest run server/retentionScope.test.ts server/retentionScope.rt1.test.ts server/retentionScope.pv1.test.ts server/retentionPartnerScope.pv1.test.ts server/leadJunk.test.ts server/final3.test.ts server/idm3.test.ts server/messageJobRetention.test.ts --testTimeout=20000`, `npx tsc --noEmit -p .`, `wc -l` 로 새 파일·retentionScope.ts 200 이하(retentionScope.ts 가 이미 200 넘으면 늘어난 줄만큼 새 파일로 빼라) → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT(시험 이름 목록과 출력 원문).

## 하지 마라 / 해도 된다
- 하지 마라: 정산 기록(partnerSettlements) 삭제·수정, 감사 기록(auditLogs) 수정, 운영 데이터 접속, 보정 스크립트 실행, 파기 대상 축소, 시험 단언 삭제, typeof 로 SDK 메서드 대체 경로 넣기.
- 해도 된다: 새 파트너 파기 파일, 파기 단계 추가, 카운트 필드 추가, 기존 시험 목 보강.
