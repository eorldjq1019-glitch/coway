---
intent: PL-JT5 — 사장님 10-31 "삭제 버튼이 안 보인다, 테스트용 제거해야 되는데 개발자는 삭제 가능하게 해 달라 했지 않나". 개발자 전용 접수 삭제(DEL1 — leadJunk.remove, LeadJunkDeleteDialog)는 있으나 상담 관리의 여러 건 선택 막대(BulkActionBar)에만 붙어 있다. 장팀장렌탈 지원자 상세 창 머리줄에 개발자만 보이는 삭제 버튼을 붙여 같은 대화상자를 연다(새 서버 기능 없음).
bundle: 사장님이 운영 테스트 문의를 지우려는 즉시 필요 1건이고, 기존 대화상자 재사용이라 서버 변경이 없다.
risk: low
owns:
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.test.tsx
  - customer-home/client/src/components/admin/partner-leads/jt5.devDelete.test.tsx
  - _prod_batches/REPORT_PL-JT5.md
owns_source: 클로드 확인 — server/routers/leadJunk.ts:22 remove 는 developerProcedure, 입력 ids 1~50·reason test/spam/duplicate, 계약 건은 contract_kept 로 거부, purgeLeadImmediately 로 파기(isPurged true) 후 junkReason·감사 기록. 지원자 목록 판정 server/db/partnerLeads.ts:70-72 isLeadPartner 가 isPurged 를 제외하므로 지운 건은 목록에서 빠진다. 대화상자 client/src/components/admin/LeadJunkDeleteDialog.tsx:15-20 props open·onOpenChange·selectedIds·onDeleted, :59-66 성공 시 leadInbox 등 무효화 후 onDeleted. BulkActionBar.tsx:31-32 trpc.admin.me 로 role 이 super_admin 일 때만 :126 삭제 버튼. 상세 창 PartnerLeadDetailPanel.tsx:95-107 머리줄(제목·닫기 버튼 :105), :57 props 에 selectedId·onClose·onRefetch. 지원자 화면 목록은 AdminPartnerLeads.tsx:35 leadInbox 를 쓴다. 상세 창을 렌더하는 시험 PartnerLeadDetail.test·PartnerBankAccountAdminCard.test·AdminPartnerLeads.test.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-JT5 — 지원자 상세 창에 개발자 전용 삭제 버튼

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test 를 돌리지 마라, 백그라운드 실행 금지.** 한글은 Edit 도구로, TSX 에 한글 리터럴을 직접 쓰지 말고 partnerLeadTexts.ts 상수로(관리자 한글 래칫). 새 className 을 만들면 CSS 선언이 필요하니 기존 클래스·Button 컴포넌트만 써라. 새 시험은 200줄 이하. 커밋 `feat(coway): PL-JT5 장팀장렌탈 지원자 상세에 개발자 전용 삭제` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. 새 시험 jt5.devDelete.test.tsx(먼저 실패 확인, 200줄 이하): trpc.admin.me 가 role "super_admin" 이면 상세 창 머리줄에 삭제 버튼(data-testid="partner-lead-dev-delete") 이 보이고, 누르면 LeadJunkDeleteDialog 가 selectedIds [선택한 id] 로 열린다. role 이 "president"·"manager"·"agent" 이거나 me 가 아직 없으면 버튼이 없다(3가지 + 로딩). 대화상자의 onDeleted 가 불리면 onClose 1회·onRefetch 1회. 선택 id 가 없으면 버튼 없음.
2. partnerLeadTexts.ts 에 `devDelete: "삭제"`, `devDeleteAria: "테스트·스팸·중복 접수 삭제(개발자 전용)"` 추가.
3. PartnerLeadDetailPanel.tsx: `trpc.admin.me.useQuery(undefined, { retry: false })` 로 role 확인(BulkActionBar.tsx:31-32 와 같은 방식), super_admin 이고 selectedId 가 있으면 닫기 버튼 왼쪽에 `<Button variant="ghost" size="sm" data-testid="partner-lead-dev-delete" aria-label={PARTNER_LEAD_TEXTS.devDeleteAria}><Trash2 size={16} /> {PARTNER_LEAD_TEXTS.devDelete}</Button>`. 누르면 상태 true → `<LeadJunkDeleteDialog open onOpenChange selectedIds={[selectedId]} onDeleted={() => { onRefetch?.(); onClose?.(); }} />`. 대화상자는 오버레이 클릭으로 창이 닫히지 않게 머리줄 안이 아니라 창 루트 밖(같은 Fragment)에서 렌더해도 된다 — 대화상자 안 클릭이 admin-drawer-overlay 의 onClick 으로 새지 않는지 시험에서 확인. 파일 200줄 이하 유지.
4. 기존 시험(PartnerLeadDetail·PartnerBankAccountAdminCard·AdminPartnerLeads)이 trpc 목에 admin.me·leadJunk 가 없어 깨지면 목에 추가만 하라(단언 삭제·완화 금지).
5. 도움말: `node scripts/check-admin-help.mjs` 가 낡음을 보고하면 `node scripts/admin-help-hash.mjs /partner-leads` 값으로 partners.ts 갱신 — 단 partners.ts 는 owns 밖이므로 낡음이 나오면 고치지 말고 REPORT 에 적어라(원천은 AdminPartnerLeads.tsx 라 나오지 않을 것이다).
6. 포그라운드 확인: `node scripts/check-css-classes.mjs`, `node scripts/check-i18n.mjs`, `node scripts/check-admin-help.mjs` 통과, `npx vitest run client/src/components/admin/partner-leads client/src/pages/AdminPartnerLeads.test.tsx client/src/components/admin/LeadJunkDeleteDialog.test.tsx --testTimeout=20000` 통과, `npx tsc --noEmit -p .` 통과, `wc -l` 로 PartnerLeadDetailPanel.tsx·새 시험 200 이하 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 서버·leadJunk·LeadJunkDeleteDialog·BulkActionBar 수정, 권한 조건 완화(super_admin 외 노출 금지), 시험 단언 삭제, 새 CSS.
- 해도 된다: 상세 창에 버튼·대화상자 연결, 글자 상수 2개, 기존 시험 목 보강.
