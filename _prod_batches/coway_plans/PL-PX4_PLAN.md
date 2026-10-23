---
intent: PL-PX4 — 전체 실검수 1차(_prod_batches/AUDIT_VISUAL_20261023.md PX4) 관리자 숫자·내용 결함. **PL-LV1 합류 뒤 main 에서 디스패치**(AdminUserApproval.tsx 겹침).
risk: medium
owns:
  - customer-home/server/db/metrics.ts
  - customer-home/server/metrics.px4.test.ts
  - customer-home/client/src/components/admin/charts/FunnelBars.tsx
  - customer-home/client/src/components/admin/charts/BarChart.tsx
  - customer-home/client/src/components/admin/charts/GroupedBarChart.tsx
  - customer-home/client/src/components/admin/overview/OverviewCards.tsx
  - customer-home/client/src/pages/AdminOverview.tsx
  - customer-home/client/src/components/admin/EstimateEditor.tsx
  - customer-home/client/src/components/admin/AdminLeadSummaryCard.tsx
  - customer-home/client/src/lib/adminDate.ts
  - customer-home/client/src/lib/adminDate.test.ts
  - customer-home/client/src/pages/AdminAuditLogs.tsx
  - customer-home/client/src/pages/AdminMarketingConsents.tsx
  - customer-home/client/src/components/admin/AdminIntakeSchemaEditor.tsx
  - customer-home/client/src/components/admin/AdminProductCardGrid.css
  - customer-home/client/src/pages/AdminBranchManager.tsx
  - customer-home/client/src/components/admin/AdminUserPurgeRow.tsx
  - customer-home/client/src/pages/AdminUserApproval.tsx
  - customer-home/client/src/components/admin/px4.test.tsx
  - _prod_batches/REPORT_PL-PX4.md
owns_source: 클로드 확인(main, 서브 조사 — 줄 번호는 grep 으로 다시 확인) — ① 출근 수: 카드 AdminDashboard.tsx:87 `metrics?.onDutyAgents` ← server/db/metrics.ts:115-122(agentAttendances 오늘 문서 중 on_duty 수 — 역할·지점·점검 계정·중복 필터 없음) vs 레이더 server/db/attendance.ts:107-137 listOnDutyAgents(users 기준, 현장 역할·시스템 계정·테스트 이메일 제외·중복 병합·지점 필터) ② 운영 대시보드: charts/FunnelBars.tsx:65 단계마다 "방문 통계는 본사 전체 보기에서만 보여요"(시험 AdminOpsDashboard.test.tsx:201-214 는 length>=1 이라 하나로 줄여도 통과), :~82 `Math.max(pct, 2)` 0 값에도 2%, charts/BarChart.tsx:99-103 x축 `fontSize={Math.min(3.5, slotWidth*0.4)}` ③ 전체 현황: charts/GroupedBarChart.tsx:54-66 buckets 0개일 때만 빈 안내(값 전부 0 이면 축만), overview/OverviewCards.tsx:97·103·109 부제 truncate, AdminOverview.tsx:139·157 내부 이동에 ExternalLink 아이콘 ④ 견적: LeadQuoteSimulator 는 0 이하를 "가격 문의"(lib/formatMoney.ts:21-33), EstimateEditor.tsx:161 `{finalMonthly.toLocaleString()}원/월` 은 "0원/월" ⑤ 동의 문구: AdminLeadSummaryCard.tsx:150-155 "광고 수신 동의: × · 야간 ×" ⑥ 감사 로그 시각: lib/adminDate.ts:9-17 DEFAULT_OPTS 에 hourCycle 없음 → "오전 12:40"(정렬은 server/db/auditLogs.ts:44 createdAt desc 로 정상), AdminAuditLogs.tsx:~146-148 대상에 `entityId.slice(0,8)` ⑦ AdminMarketingConsents.tsx:98-104 CSV 버튼 0건에도 활성 ⑧ AdminIntakeSchemaEditor.tsx:102 제목 `(v{schema.version})` vs :113 `저장 (v{schema.version + 1})`, :118 maxHeight 460 스크롤 표시 없음 ⑨ 제품 카드: AdminProductCardGrid.css:94 `.admin-product-card-item` 테두리 없음·:112 안쪽 컨테이너만 테두리 → 아래 줄(ID·수정/삭제, :186)이 테두리 밖 ⑩ 삭제 노출: AdminBranchManager.tsx:162 모든 행(본사 포함), AdminUserPurgeRow.tsx:132-136 대표 행 포함, '강제 로그아웃' AdminUserApproval.tsx:90-98 넘침(시험 AdminUserApproval.test.tsx:168-188 버튼 이름 유지).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PX4 — 관리자 숫자·내용 정리

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**(metrics.px4.test.ts·px4.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-PX4-<번호> …` + REPORT(verify 원문 끝 30줄). 도움말 해시가 낡으면 owns 안 도움말만 갱신, owns 밖이면 REPORT 에 적고 멈춤.

## 할 일
1. **출근 수 통일**: metrics.ts 의 onDutyAgents 를 attendance.ts listOnDutyAgents 와 같은 기준(현장 역할·시스템/점검/테스트 계정 제외·openId 중복 병합·지점 범위)으로 — 가능하면 그 함수를 불러 쓴다. 시험: 같은 입력에서 두 값이 같다 / 시스템 계정·중복 기록은 세지 않는다.
2. **운영 대시보드**: FunnelBars 안내는 표 위 1번만, 해당 단계 값은 "—". 최소 폭 2% 는 값>0 일 때만. BarChart x축 글자 크기 하한을 지금의 약 2배(읽을 수 있게 — 슬롯이 좁으면 라벨을 건너뛰어 표시).
3. **전체 현황**: GroupedBarChart 는 값이 전부 0 이어도 "이 기간 데이터가 없습니다". OverviewCards 부제 truncate 제거(2줄 허용). AdminOverview 내부 이동 아이콘 ExternalLink → ChevronRight.
4. **견적**: EstimateEditor 최종 월액이 0 이하면 "가격 문의"(formatMoney 의 같은 함수 재사용).
5. **동의 문구**: "광고 수신 동의 안 함 · 야간 연락 동의 안 함"(동의면 "광고 수신 동의함 · 야간 연락 동의함") 문장으로.
6. **감사 로그**: adminDate.ts DEFAULT_OPTS 에 `hourCycle: "h23"`(기존 시험 갱신). 대상 칸은 이름(라벨)이 있으면 ID 를 숨기고 title 속성에.
7. **마케팅 동의**: 0건이면 CSV 버튼 disabled.
8. **접수 양식 편집기**: 제목 "현재 버전 v{n}", 버튼 "저장". 목록 아래 "아래로 더 있습니다" 안내(넘칠 때만).
9. **제품 카드**: 테두리·둥근 모서리·배경을 `.admin-product-card-item` 으로 옮겨 아래 줄까지 카드 안에(data-testid 유지).
10. **삭제 노출**: AdminBranchManager 는 본사(tier headquarters) 행에 삭제 버튼 없음. AdminUserPurgeRow 는 대표·본인 행에 삭제 없음. '강제 로그아웃' 은 `whiteSpace: "nowrap"`·감싼 줄 `flexWrap: "wrap"`(버튼 이름 유지).

## 하지 마라 / 해도 된다
- 하지 마라: 감사 로그 정렬·저장 변경, 견적 계산식 변경, 삭제 서버 권한 변경(화면 노출만).
- 해도 된다: 새 시험 파일, 기존 시험 기대값을 새 사실로 갱신.
