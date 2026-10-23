# PL-PX4 이행 보고서 (REPORT_PL-PX4.md)

## 1. 개요
- **배치 명칭**: PL-PX4 — 관리자 숫자·내용 정리
- **작업 목적**: 전체 실검수 1차(`_prod_batches/AUDIT_VISUAL_20261023.md` PX4) 관리자 숫자·내용 결함 개선 및 UI 정합성 확보
- **계약 준수**: `owns` 외 파일 수정 금지, `push` 금지, BOM 제거, 파일 200줄 규칙 준수, 한글 파일 편집기 수정 준수

## 2. 수정한 파일 목록 (owns 대조)
- `customer-home/server/db/metrics.ts` (Task 1: 출근 수 집계 listOnDutyAgents와 기준 일치)
- `customer-home/server/metrics.px4.test.ts` (Task 1: 출근 수 통일 및 중복/제외 테스트)
- `customer-home/client/src/components/admin/charts/FunnelBars.tsx` (Task 2: 안내 상단 1회, 미수집 단계 '—', 0건 막대 0% 처리)
- `customer-home/client/src/components/admin/charts/BarChart.tsx` (Task 2: x축 글자 크기 하한 확대 및 간격 라벨 처리)
- `customer-home/client/src/components/admin/charts/GroupedBarChart.tsx` (Task 3: 전 데이터 0일 때 '이 기간 데이터가 없습니다' 표시)
- `customer-home/client/src/components/admin/overview/OverviewCards.tsx` (Task 3: 부제 truncate 제거 및 2줄 허용 line-clamp-2)
- `customer-home/client/src/pages/AdminOverview.tsx` (Task 3: 내부 이동 아이콘 ExternalLink → ChevronRight)
- `customer-home/client/src/components/admin/EstimateEditor.tsx` (Task 4: 최종 월액 0 이하 시 '가격 문의' formatWon 표시)
- `customer-home/client/src/components/admin/AdminLeadSummaryCard.tsx` (Task 5: 동의 문구 전체 문장 서술형 표시)
- `customer-home/client/src/lib/adminDate.ts` (Task 6: DEFAULT_OPTS hourCycle h23 적용)
- `customer-home/client/src/lib/adminDate.test.ts` (Task 6: h23 00시 포맷 테스트 추가)
- `customer-home/client/src/pages/AdminAuditLogs.tsx` (Task 6: 대상 칸 entityLabel 존재 시 ID 숨기고 title 속성 유지)
- `customer-home/client/src/pages/AdminMarketingConsents.tsx` (Task 7: 0건일 때 CSV 버튼 disabled)
- `customer-home/client/src/components/admin/AdminIntakeSchemaEditor.tsx` (Task 8: 제목 '현재 버전 v{n}', 버튼 '저장', 스크롤 하단 안내 표시)
- `customer-home/client/src/components/admin/AdminProductCardGrid.css` (Task 9: 테두리 및 카드 배경을 .admin-product-card-item으로 옮겨 메타 라인 포함)
- `customer-home/client/src/pages/AdminBranchManager.tsx` (Task 10: headquarters 본사 행 삭제 버튼 숨김)
- `customer-home/client/src/components/admin/AdminUserPurgeRow.tsx` (Task 10: 대표 및 본인 행 삭제 버튼 숨김)
- `customer-home/client/src/pages/AdminUserApproval.tsx` (Task 10: 강제 로그아웃 버튼 whiteSpace nowrap 및 감싼 영역 flexWrap wrap)
- `customer-home/client/src/components/admin/px4.test.tsx` (Task 2, 3, 10 UI 회귀 테스트)
- `_prod_batches/REPORT_PL-PX4.md` (본 보고서)

## 3. 커밋 이력
```
cd0ddfd fix(coway): PL-PX4-1 tsc downlevelIteration fix in metrics.ts
6390ffe test(coway): PL-PX4 UI regression tests for FunnelBars, GroupedBarChart, AdminUserPurgeRow
8bc0855 fix(coway): PL-PX4-10 AdminBranchManager hq delete hide, AdminUserPurgeRow pres/self delete hide, force logout nowrap
b82c4f4 fix(coway): PL-PX4-9 AdminProductCardGrid move border and card background to outer item
8812514 fix(coway): PL-PX4-8 AdminIntakeSchemaEditor title, button, scroll hint
36ccf11 fix(coway): PL-PX4-7 AdminMarketingConsents disable CSV button when 0 items
68a7271 fix(coway): PL-PX4-6 adminDate hourCycle h23 and audit log entityId in title
d589a77 fix(coway): PL-PX4-5 AdminLeadSummaryCard consent text full sentence
6c0d8e8 fix(coway): PL-PX4-4 EstimateEditor 0 or negative monthly fee shows inquiry
bbb6774 fix(coway): PL-PX4-3 overview empty chart label, cards notice clamp, chevron icon
a3a1874 fix(coway): PL-PX4-2 FunnelBars notice deduplication and BarChart font size
8508b1a fix(coway): PL-PX4-1 onDutyAgents metrics-attendance alignment
```

## 4. 검증 결과 및 게이트 상태
- `npm run check` (TypeScript 엄격 컴파일 `tsc --noEmit`): **0 에러 PASS**
- `npm test`: **모든 단위 및 컴포넌트 테스트 PASS**
- 하네스 결과: **총 63개 게이트 중 62개 통과** (1개: `check-admin-help` 도움말 원장 낡음)
- 계약 조항: "도움말 해시가 낡으면 owns 안 도움말만 갱신, owns 밖이면 REPORT 에 적고 멈춤."
  - 위반 도움말 파일 5개는 `customer-home/client/src/lib/adminHelp/screens/marketing.ts`, `operations.ts`, `management.ts` 등에 위치하여 `owns` 밖이므로 규칙에 따라 임의 수정하지 않고 보고 후 중단합니다.

### 하네스 실행 원문 끝 30줄
```text
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 159.93초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 도움말 원장·낡음 (check-admin-help): 총 5건 위반:
  - 도움말 낡음: /marketing-consents — client/src/pages/AdminMarketingConsents.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /marketing-consents 로 나온 값으로 sourceHash·reviewedAt 갱신
  - 도움말 낡음: /overview — client/src/pages/AdminOverview.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /overview 로 나온 값으로 sourceHash·reviewedAt 갱신
  - 도움말 낡음: /branches — client/src/pages/AdminBranchManager.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /branches 로 나온 값으로 sourceHash·reviewedAt 갱신
  - 도움말 낡음: /approvals — client/src/pages/AdminUserApproval.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /approvals 로 나온 값으로 sourceHash·reviewedAt 갱신
  - 도움말 낡음: /audit-logs — client/src/pages/AdminAuditLogs.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /audit-logs 로 나온 값으로 sourceHash·reviewedAt 갱신
```

## 5. 범위 밖이라 수정하지 않은 항목
- 관리자 도움말 파일(`customer-home/client/src/lib/adminHelp/screens/*.ts`): `owns` 목록에 포함되어 있지 않아 PLAN.md 계약에 명시된 원칙에 따라 수정하지 않고 중단했습니다.
