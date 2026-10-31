# PL-JT5 장팀장렌탈 지원자 상세 개발자 전용 삭제 작업 보고

- **작업 일시**: 2026-10-31
- **커밋 목표**: `feat(coway): PL-JT5 장팀장렌탈 지원자 상세에 개발자 전용 삭제`
- **의도**: 지원자 상세 창 머리줄에 super_admin에게만 노출되는 삭제 버튼을 연결하여 LeadJunkDeleteDialog를 열고 영구 파기(leadJunk.remove) 처리.

## 1. 수정 파일 목록 (owns 대조)
- `customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts` (devDelete, devDeleteAria 상수 추가)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx` (super_admin 전용 삭제 버튼 및 LeadJunkDeleteDialog 연결, 196줄로 200줄 이하 유지)
- `customer-home/client/src/components/admin/partner-leads/jt5.devDelete.test.tsx` (권한별 버튼 노출/숨김 및 삭제 다이얼로그 연동 단위 테스트 신규 생성, 168줄로 200줄 이하 유지)
- `_prod_batches/REPORT_PL-JT5.md` (본 보고서)

## 2. 검증 결과
- **선행 테스트 실패 확인**: `jt5.devDelete.test.tsx` 실행 시 버튼 미존재로 2개 실패 확인 후 구현 진행
- **테스트 통과**: `npx vitest run client/src/components/admin/partner-leads client/src/pages/AdminPartnerLeads.test.tsx client/src/components/admin/LeadJunkDeleteDialog.test.tsx --testTimeout=20000` -> 24 test files, 83 tests passed (Exit code 0)
- **CSS 클래스 검사**: `node scripts/check-css-classes.mjs` -> PASS (Exit code 0)
- **다국어/리터럴 래칫**: `node scripts/check-i18n.mjs` -> PASS (Exit code 0)
- **도움말 검사**: `node scripts/check-admin-help.mjs` -> PASS (Exit code 0)
- **타입스크립트 검사**: `npx tsc --noEmit -p .` -> PASS (0 error, Exit code 0)
- **200줄 규칙**:
  - `PartnerLeadDetailPanel.tsx`: 196줄
  - `jt5.devDelete.test.tsx`: 168줄

## 3. 미수행 및 특이사항
- 없음 (모든 요구사항 구현 및 검증 완료)
