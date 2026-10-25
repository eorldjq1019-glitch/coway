---
intent: PL-STG1 — 세컨드잡 지원자 목록에서 승인된 지원자 행에 "승인 완료" 표시와 진행 상태 선택칸("신규 지원" 등)이 함께 보여 어긋나 보인다(10-25 QA 실테스트). 사장님 10-25 확인 — 승인되면 선택칸을 숨기고 "승인 완료"만 보인다. 자동 '종료' 전환은 하지 않는다('종료' 라벨이 "종료(보류·탈락)"라 승인자를 탈락처럼 보이게 한다). 저장 데이터·서버는 바꾸지 않는다.
risk: low
owns:
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/stg1.approvedRow.test.tsx
  - _prod_batches/REPORT_PL-STG1.md
owns_source: 클로드 확인(main dfb11c5) — PartnerLeadRow.tsx(129줄) :103-107 승인 시 `partner-tag approved` "승인 완료" 표시, 바로 뒤 :108-125 `<select value={lead.status} … aria-label={`${lead.name} 신청 상태`}>` 가 승인 여부와 상관없이 늘 렌더된다. 이 행을 쓰는 곳은 pages/AdminPartnerLeads.tsx:110 하나와 시험 sj3.test.tsx(대기 지원자만 렌더)·PartnerLeadRow.statusChoices.test.ts(ROW_LEAD_STATUSES 만 import). 도움말 해시(adminHelp/screens/partners.ts `/partner-leads`)의 sourceFiles 는 pages/AdminPartnerLeads.tsx 뿐이라 해시 갱신 불필요. scripts/admin-qa 에 이 선택칸을 조작하는 시나리오 없음(grep "신청 상태"·selectOption 확인).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-STG1 — 승인된 지원자 행은 진행 상태 선택칸 숨김

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `fix(coway): PL-STG1 승인된 세컨드잡 지원자 행에서 진행 상태 선택칸 숨김` + REPORT.

## 할 일 (순서대로)
1. 새 시험 `stg1.approvedRow.test.tsx`(jsdom, sj3.test.tsx 의 mockLead 모양을 복사해 파일 안에 둔다)를 먼저 쓰고 단일 vitest 로 실패를 확인한다:
   (a) `partnerApprovalStatus: "approved"`, `status: "new"` → `getByLabelText` 로 "김철수 신청 상태" 선택칸이 **없다**(`queryByLabelText` null), "승인 완료" 글자는 있다.
   (b) `partnerApprovalStatus: "pending"`, `status: "new"` → 선택칸이 있고 option 이 5개(ROW_LEAD_STATUSES 길이)다.
   (c) `partnerApprovalStatus: "rejected"`, `status: "closed"` → 선택칸이 있다(보류·탈락자는 다시 연락 상태로 돌릴 수 있어야 한다).
2. PartnerLeadRow.tsx :108 의 `<select …>…</select>` 를 `{lead.partnerApprovalStatus !== "approved" && ( … )}` 로 감싼다. select 안쪽 속성·옵션·aria-label·"승인 완료" 표시 블록은 한 글자도 바꾸지 마라. 줄 수 200 이하.
3. 단일 vitest(stg1.approvedRow.test.tsx + sj3.test.tsx + PartnerLeadRow.statusChoices.test.ts) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 3개 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 승인 시 status 를 서버·화면에서 바꾸는 코드 추가, PARTNER_LEAD_STATUS_LABELS·ROW_LEAD_STATUSES 수정, pages/AdminPartnerLeads.tsx·상세 패널 수정, "포털 링크 미발송" 경고 수정, 기존 시험 수정, scripts/admin-qa·하네스 스크립트 수정.
- 해도 된다: 위 조건부 렌더 한 겹, 새 시험 파일 하나.
