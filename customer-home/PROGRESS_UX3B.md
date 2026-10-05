# UX3b — 관리자 색 통일 2차(마무리) 진행 보고서

## 1. 파일별 바꾼 수 및 남은 수

| 구분 | 파일 경로 | 변경 전 색상 수 | 바꾼 수 | 남은 수 (이유) |
|---|---|---|---|---|
| TSX | `client/src/components/admin/AdminBentoKpiGrid.tsx` | 인라인 6 | 6 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/AdminInboxFilterChips.tsx` | 20 | 20 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/AdminProductForm.tsx` | 3 | 3 | 0 (경고 박스 토큰화) |
| TSX | `client/src/components/admin/AdminProductFormBasic.tsx` | 인라인 2 | 2 | 0 (AI 스튜디오 버튼 토큰화) |
| TSX | `client/src/components/admin/AdminProductPriceTableTab.tsx` | 3 | 3 | 0 (예약 배지 토큰화) |
| TSX | `client/src/components/admin/AdminProductSceneImagesTab.tsx` | 3 | 3 | 0 (미배정 안내 배너 토큰화) |
| TSX | `client/src/components/admin/AdminProductVariantsTab.tsx` | 3 | 3 | 0 (품절/단종/정상 인디케이터 토큰화) |
| TSX | `client/src/components/admin/AdminRetentionCard.tsx` | 12 | 12 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/ApplicantKanban.tsx` | 26 | 26 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/AppointmentCalendar.tsx` | 22 | 22 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/AttributionDisputes.tsx` | 22 | 22 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/BulkActionBar.tsx` | 25 | 25 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/ComplianceFlags.tsx` | 26 | 26 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/FunnelChart.tsx` | 15 | 15 | 0 (무지개 그라데이션 제거 및 전체 토큰화) |
| TSX | `client/src/components/admin/HqSettlementUpload.tsx` | 26 | 26 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/LeadQuoteSimulator.tsx` | 1 | 1 | 0 (할인 경고 토큰화) |
| TSX | `client/src/components/admin/MetricCard.tsx` | 25 | 25 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/MfaRecoveryPanel.tsx` | 22 | 22 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/MySessionsPanel.tsx` | 3 | 3 | 0 (디바이스 아이콘 토큰화) |
| TSX | `client/src/components/admin/OnboardingChecklist.tsx` | 인라인 10 | 10 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/ScaleThresholdsCard.tsx` | 12 | 12 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/SecurityAlerts.tsx` | 12 | 12 | 0 (전체 토큰화) |
| TSX | `client/src/components/admin/VariantDetailEditor.tsx` | 1 | 1 | 0 (기본 옵션 텍스트 토큰화) |
| TSX | `client/src/pages/AdminDashboard.tsx` | 8 | 8 | 0 (자동 폴링 및 버튼 토큰화) |
| TSX | `client/src/pages/AdminMarketingConsents.tsx` | 19 | 19 | 0 (전체 토큰화) |
| CSS | `client/src/components/admin/AdminAgentRadarBoard.css` | 11 | 11 | 0 (그라데이션 및 상태 배지 토큰화) |
| CSS | `client/src/components/admin/AdminHandoverNotes.css` | 10 | 10 | 0 (카드 및 우선순위 띠 토큰화) |
| CSS | `client/src/pages/AdminAuth.css` | 8 | 8 | 0 (배경 radial 및 에러/상태 띠 토큰화) |
| CSS | `client/src/pages/AdminBranchManager.css` | 3 | 3 | 0 (depth 4px 장식용 좌측 띠 제거) |
| CSS | `client/src/pages/AdminCustomers.css` | 1 | 1 | 0 (연체 상태 띠 1px 토큰화) |
| CSS | `client/src/pages/AdminDashboard.css` | 2 | 2 | 0 (stat-primary 그라데이션 2곳 단색화) |
| CSS | `client/src/pages/AdminMarketingConsents.css` | 15 | 15 | 0 (라이트 전용 hex 전수 토큰화) |
| CSS | `client/src/pages/AdminPartnerStyles.css` | 12 | 12 | 0 (5색 4px 장식 띠 제거 및 배지 토큰화) |

- **TSX 색상 정규식 잔여 검사 결과**: `TOTAL MATCHES: 0` (25개 파일 전수 0건 달성)

---

## 2. 띠 및 그라데이션 처리 근거

1. **지표 카드 5색 좌측 띠 및 장식 띠 제거**:
   - `AdminPartnerStyles.css:55-59` (`.metric-card.blue/cyan/navy/green/coral`): 장식 목적의 4px 좌측 컬러 띠 삭제. 카드는 일관된 1px `var(--admin-card-border)` 테두리로 정돈.
   - `AdminBranchManager.css:126-135` (`.branch-tree-node.depth-0/1/2`): 트리 뎁스 장식 4px 좌측 띠 삭제. 들여쓰기(`margin-left`)로 계층 구조가 명확하므로 불필요한 색 띠 제거.

2. **상태 알림 띠(1px 상태 토큰 축소 유지)**:
   - `AdminHandoverNotes.css:36,40`: `.priority-urgent`, `.priority-important`는 업무 중요도/긴급도 상태 표시이므로 4px 하드코딩 색에서 `1px solid var(--admin-danger)` 및 `1px solid var(--admin-warning)`로 축소 유지.
   - `AdminAuth.css:127,136`: `.admin-auth-error`, `.admin-auth-status`는 오류/성공 상태 피드백이므로 `1px solid var(--admin-danger)` 및 `1px solid var(--admin-success)`로 축소 유지.
   - `AdminCustomers.css:40`: `.crm-lead-card.is-overdue`는 연체 알림 상태이므로 `1px solid var(--admin-danger)`로 축소 유지.

3. **그라데이션 8곳 단색 토큰화**:
   - `AdminDashboard.css:86` -> `var(--admin-card)`
   - `AdminDashboard.css:107` -> `var(--admin-card)`
   - `AdminAuth.css:7` (로그인 배경 radial) -> `var(--admin-bg)`
   - `AdminAgentRadarBoard.css:100` -> `var(--admin-warning)`
   - `AdminBentoKpiGrid.tsx:48` -> `var(--admin-warning-soft)` (테두리: `var(--admin-warning-border)`)
   - `OnboardingChecklist.tsx:49` -> `var(--admin-card)` (글자: `var(--admin-text-main)`, 테두리: `var(--admin-card-border)`)
   - `AdminProductFormBasic.tsx:153` -> `var(--admin-success)` (글자: `var(--admin-on-accent)`)
   - `FunnelChart.tsx:84`: 무지개 `bg-gradient-to-r ${color}`를 제거하고 단색 `bg-[var(--admin-accent)]` 막대로 통일, 단계 구분은 `opacity` (1, 0.85, 0.7, 0.55, 0.4)로 적용.

---

## 3. verify 실행 결과 (끝 10줄)

```
 Test Files  37 passed (37)
      Tests  138 passed (138)
   Start at  01:22:49
   Duration  22.98s (transform 22.32s, setup 1.00s, import 153.75s, tests 26.76s, environment 84.72s)

[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 171개 파일
[check-admin-contrast] 총 위반 98건 (신규 0건, 베이스라인 63건, 이관 71건, 건너뜀 882건)
✅ [check-admin-contrast] PASS: 관리자 색 대비 검사를 통과했습니다.
[check-i18n] 동적 키 제외        : 26건
[check-i18n] 코드→사전 누락     : 0건
[check-i18n] 언어별 미번역       : 0건
[check-i18n] 비-ko 한글 복사     : 0건
[check-i18n] 고객 TSX 한글 리터럴: 391건 / 기준: 455건
[check-i18n] 관리자 TSX 리터럴   : 2068건 / 기준: 2073건
✅ [check-i18n] 모든 다국어 검사 통과
```
