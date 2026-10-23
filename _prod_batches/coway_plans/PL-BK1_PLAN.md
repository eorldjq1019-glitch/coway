---
intent: PL-BK1 — 사장님 10-23 "세컨드잡 계좌 정보를 등록해도 이런 곳(세컨드잡 리드 상세)에서 확인 가능해야지, 실적 CSV 다운할 때 같이 떠야 이체를 하지" + "세컨드잡 회원이 이게(담당 및 진행) 왜 필요해?". 조사(서브) 결과: 정산 CSV 2종은 계좌를 같은 키로 찾아 넣지만 **예금주가 없다**, 세컨드잡 리드 CSV 에는 계좌 칸이 없다, 관리자 화면에서 계좌를 볼 곳이 없다(서버 revealBankAccount 는 있으나 화면 호출 0건). 승인 완료 회원의 상세에서 '담당 및 진행' 대신 '정산 계좌' 를 보여주고, CSV 3종에 은행·계좌번호·예금주를 싣는다.
risk: high
owns:
  - customer-home/server/db/partnerBankAccounts.ts
  - customer-home/server/partnerBankAccounts.test.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/partnerAdmin.bankMasked.bk1.test.ts
  - customer-home/server/db/partnerSettlementRows.ts
  - customer-home/server/db/partnerSettlementRows.test.ts
  - customer-home/server/db/partnerSettlementExport.ts
  - customer-home/server/db/partnerSettlementRangeExport.ts
  - customer-home/server/db/partnerSettlementRangeExport.test.ts
  - customer-home/server/routers/consultationsExport.ts
  - customer-home/server/consultationsExport.bk1.test.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailSections.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - _prod_batches/REPORT_PL-BK1.md
owns_source: 클로드 확인(main 5250607, 서브 조사) — 계좌 저장 키 = 세컨드잡 지원서 consultationRequests 문서 id(server/routers/partnerPortal.ts:187 `savePartnerBankAccount(payload.partnerId, bankName, accountNumber, accountHolder)`, partnerBankAccounts.ts:24-50 에 accountHolder 저장 :43) / `getPartnerBankAccountMasked(partnerId)` partnerBankAccounts.ts:55-67 → `{ isRegistered, bankName, maskedAccount, last4 }`(예금주 없음, 포털 전용 — partnerPortal.ts:165 만 호출) / `revealPartnerBankAccount` :69-98(평문 + 감사 `partner.reveal_bank_account`), 관리자 프로시저 partnerAdmin.ts:162-164 `revealBankAccount`(presidentProcedure, 화면 호출 0건) / `getDecryptedBankAccountForExport` :100-115 → `{ bankName, accountNumber }`(예금주 없음, 예외는 null) / 정산 CSV ① partnerSettlementExport.ts:36 헤더 `지급연월,추천인코드,파트너스명,정산계좌,…`, 행 `csvCell(\`${r.bankName} ${r.accountNumber}\`)`, ② partnerSettlementRangeExport.ts:38 헤더 `지급월,세컨드잡 이름,코드,정산 계좌,…`, :62 행 — 둘 다 partnerSettlementRows.ts:54 buildMonthSettlementRows 공유, 계좌 채움 :96-100 / 세컨드잡 리드 CSV consultationsExport.ts(184줄) :108-110 파트너 모드 헤더(계좌 없음), presidentProcedure + flagGuard / 상세 서랍 PartnerLeadDetailPanel.tsx(148줄) :109-127 섹션 순서, '담당 및 진행' PartnerLeadDetailSections.tsx:131-168(PartnerLeadControlsSection), 승인 상태는 lead.partnerApprovalStatus.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-BK1 — 세컨드잡 정산 계좌 보기 + CSV 계좌·예금주

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-BK1-<번호> …` + REPORT(verify 원문 끝 40줄). 계좌 평문을 로그·console·오류 메시지에 남기지 마라.

## 할 일
1. **서버 — 마스킹 조회**: partnerBankAccounts.ts 에 `getPartnerBankAccountAdminView(partnerId)` → `{ isRegistered, bankName?, last4?, maskedAccount?, accountHolderMasked? }`(예금주는 첫 글자만 남기고 나머지 `*` — 예 "홍길동" → "홍**", 1글자면 그대로) 추가. `getDecryptedBankAccountForExport` 반환에 `accountHolder`(평문, 없으면 "") 추가(기존 호출부는 그대로 동작). partnerAdmin.ts 에 `bankAccountView`(branchScopedProcedure — 같은 지점 또는 본사만, 지원서 접근 검사는 기존 leadDetail 과 같은 함수로) 추가. 시험(partnerAdmin.bankMasked.bk1.test.ts): 등록 계좌 → 은행·끝4자리·예금주 마스킹, 평문 계좌번호가 응답 어디에도 없음(JSON 문자열 검사) / 미등록 → isRegistered false / 다른 지점 팀장 → FORBIDDEN / 상담원(agent) → 지금 leadDetail 권한과 같은 결과.
2. **화면 — 정산 계좌 카드** PartnerBankAccountAdminCard.tsx(새 파일, 시험 먼저): `partnerApprovalStatus === "approved"` 인 회원 상세에서만, '세컨드잡 활동 승인' 바로 아래에 렌더. 미등록이면 "아직 정산 계좌를 등록하지 않았습니다 — 파트너 포털에서 등록합니다" 안내. 등록이면 "국민은행 ****1234 · 예금주 홍**" + 대표·개발자에게만 '계좌 보기' 버튼 → `partnerAdmin.revealBankAccount` 호출(누르면 확인창 "열람 기록이 남습니다"), 받은 평문은 화면 상태에만 두고 서랍 닫으면 버린다(캐시·저장 금지). 시험: 승인 전 회원 → 카드 없음 / 미등록 안내 / 팀장에게 '계좌 보기' 버튼 없음 / 대표 → 확인 후 reveal 1회 호출·평문 표시 / 확인 취소 → 호출 0회.
3. **'담당 및 진행' 숨김**: PartnerLeadDetailPanel.tsx 에서 `partnerApprovalStatus === "approved"` 면 PartnerLeadControlsSection 을 렌더하지 않는다(승인 전·거절은 그대로). 시험 추가.
4. **정산 CSV 2종**: partnerSettlementRows.ts 행에 `accountHolder` 를 채우고(스냅샷 p.bankName 을 쓰는 경우엔 스냅샷에 예금주가 없으므로 라이브 조회 결과의 예금주를 쓰되 없으면 ""), 두 CSV 헤더의 계좌 칸 바로 뒤에 `예금주` 열 추가, 행에도 추가(csvCell). 기존 열 순서·이름은 그대로. 시험: 두 CSV 헤더·행에 예금주 / 미등록 → "계좌 미등록"·예금주 빈칸.
5. **세컨드잡 리드 CSV**(consultationsExport.ts 파트너 모드만): 헤더 `발급추천코드` 뒤에 `정산은행,계좌번호,예금주` 3열 추가, 각 행은 그 지원서 id 로 `getDecryptedBankAccountForExport` (없으면 "계좌 미등록","","") — 1000건 한도 안에서 동시 10개씩 묶어 조회(Promise 를 한꺼번에 1000개 띄우지 마라). 고객 모드 헤더·행은 그대로. 감사 로그(기존 export 감사)에 `includesBankAccount: true` 필드 추가. 시험(consultationsExport.bk1.test.ts): 파트너 모드 헤더 3열·값 / 고객 모드엔 없음 / 대표 외 호출 FORBIDDEN(기존 규칙 유지).

## 하지 마라 / 해도 된다
- 하지 마라: 포털 쪽 계좌 등록 로직 변경, 평문 계좌를 Firestore 에 새로 저장, reveal 권한을 대표 아래로 내리기, 고객 상담 CSV 변경.
- 해도 된다: 새 파일, 기존 시험의 CSV 헤더 기대값을 새 헤더로 갱신(단언 삭제 금지).
