# UX6 — 관리자 흐림·그림자·모서리 규격화 진행 보고서

- 작업 규격: `DESIGN.md` §1.A (라운드 4/8/12px, 알약 999px, 그림자 규격화)
- 대상 파일: `owns` 43개 파일 + `PROGRESS_UX6.md`

## 1. 파일별 수정 내역 (흐림 n, 그림자 n, 모서리 n)

| 파일 경로 | 흐림 (제거/불투명화) | 그림자 (축소/glow제거) | 모서리 (12px 규격화) |
|---|:---:|:---:|:---:|
| `customer-home/client/src/components/admin/AdminInboxExportButton.tsx` | 1 | 1 | 0 |
| `customer-home/client/src/components/admin/AdminLeadDetailDrawer.css` | 1 | 1 | 0 |
| `customer-home/client/src/components/admin/AdminManualLeadModal.css` | 1 | 1 | 0 |
| `customer-home/client/src/components/admin/AdminSceneAnchorEditor.css` | 0 | 1 | 0 |
| `customer-home/client/src/components/admin/AdminYearMonthArchiveBar.css` | 1 | 1 | 1 |
| `customer-home/client/src/components/admin/AgentPerformanceTable.tsx` | 2 | 0 | 2 |
| `customer-home/client/src/components/admin/AgentStatusBar.css` | 0 | 1 | 1 |
| `customer-home/client/src/components/admin/ApplicantKanban.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/AppointmentCalendar.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/AttributionDisputes.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/BulkActionBar.tsx` | 1 | 1 | 1 |
| `customer-home/client/src/components/admin/ClientErrorsPanel.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/ComplianceFlags.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/EstimateEditor.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/FunnelChart.tsx` | 2 | 0 | 2 |
| `customer-home/client/src/components/admin/HqReportExportButton.tsx` | 1 | 1 | 0 |
| `customer-home/client/src/components/admin/HqSettlementUpload.tsx` | 0 | 1 | 0 |
| `customer-home/client/src/components/admin/LeadInboxPanel.tsx` | 1 | 1 | 1 |
| `customer-home/client/src/components/admin/LeadSearchBar.tsx` | 1 | 1 | 2 |
| `customer-home/client/src/components/admin/LinkQrGenerator.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/MetricCard.tsx` | 2 | 0 | 2 |
| `customer-home/client/src/components/admin/MfaChallenge.tsx` | 2 | 2 | 2 |
| `customer-home/client/src/components/admin/MfaRecoveryPanel.tsx` | 1 | 1 | 1 |
| `customer-home/client/src/components/admin/MfaSetup.tsx` | 1 | 1 | 1 |
| `customer-home/client/src/components/admin/PartnerLeaderboard.tsx` | 2 | 0 | 2 |
| `customer-home/client/src/components/admin/PartnerReviewPanel.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/PiiWatermark.css` | 1 | 1 | 0 |
| `customer-home/client/src/components/admin/PromoLinkGenerator.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/SecurityAlerts.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/components/admin/SettlementBoard.tsx` | 1 | 0 | 2 |
| `customer-home/client/src/components/admin/SystemStatusWidget.tsx` | 1 | 0 | 1 |
| `customer-home/client/src/pages/AdminAssetsGallery.css` | 0 | 1 | 0 |
| `customer-home/client/src/pages/AdminDashboard.css` | 2 | 2 | 2 |
| `customer-home/client/src/pages/AdminDeveloperConsole.css` | 0 | 4 | 2 |
| `customer-home/client/src/pages/AdminInbox.tsx` | 0 | 1 | 0 |
| `customer-home/client/src/pages/AdminLegalDocs.tsx` | 1 | 1 | 1 |
| `customer-home/client/src/pages/AdminMarketingConsents.css` | 0 | 1 | 0 |
| `customer-home/client/src/pages/AdminOperationsMonitor.css` | 0 | 2 | 0 |
| `customer-home/client/src/pages/AdminPartnerContent.css` | 0 | 0 | 1 |
| `customer-home/client/src/pages/AdminPartnerLeads.css` | 0 | 2 | 2 |
| `customer-home/client/src/pages/AdminReferralPerformance.css` | 0 | 2 | 1 |
| `customer-home/client/src/pages/AdminReports.tsx` | 0 | 0 | 5 |
| `customer-home/client/src/pages/AdminShell.css` | 2 | 2 | 0 |
| **합계** | **37** | **32** | **45** |

## 2. 떠 있는 요소 예외 목록 (Floating Elements with shadow-md)

모달 본체, 드로어, 팝오버, 토스트, 고정 하단 바 등 떠 있는 요소는 `shadow-md` / `0 4px 12px rgba(0, 0, 0, 0.08)` 한 단계만 적용했습니다.

1. `AdminInboxExportButton.tsx`: CSV 추출 모달 본체 (`shadow-md`)
2. `AdminLeadDetailDrawer.css`: 리드 상세 우측 슬라이딩 드로어 패널 (`box-shadow: -4px 0 12px rgba(0, 0, 0, 0.08)`)
3. `AdminManualLeadModal.css`: 수동 리드 등록 모달 본체 (`box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08)`)
4. `AdminSceneAnchorEditor.css`: 카테고리 설정 모달 본체 (`box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08)`)
5. `BulkActionBar.tsx`: 화면 하단 중앙 고정 플로팅 액션 바 (`shadow-md`)
6. `HqReportExportButton.tsx`: 본사 보고서 추출 모달 본체 (`shadow-md`)
7. `HqSettlementUpload.tsx`: 본사 정산서 업로드 모달 본체 (`shadow-md`)
8. `LeadInboxPanel.tsx`: SMS 발송 확인 모달 본체 (`shadow-md`)
9. `LeadSearchBar.tsx`: 검색 필터 저장 모달 본체 (`shadow-md`)
10. `MfaRecoveryPanel.tsx`: MFA 복구 다이얼로그 본체 (`shadow-md`)
11. `AdminLegalDocs.tsx`: 약관 버전 증가 확인 모달 본체 (`shadow-md`)
12. `AdminMarketingConsents.css`: 마케팅 동의 이력 상세 모달 본체 (`box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08)`)
13. `AdminOperationsMonitor.css`: 화면 우하단 고정 알림 토스트 (`box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08)`)
14. `AdminShell.css`: 모바일 반응형 사이드바 드로어 (`box-shadow: 4px 0 12px rgba(0, 0, 0, 0.08)`)

## 3. 사후 검증 결과 (Grep Check)
- `grep -cE "backdrop-blur|backdrop-filter"` in owns: **0**
- `grep -cE "shadow-(xl|2xl)|rounded-(2xl|3xl)"` in owns: **0**

## 4. Verify 실행 결과 (끝 10줄)

```
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneUX3/customer-home


 Test Files  38 passed (38)
      Tests  141 passed (141)
   Start at  02:05:54
   Duration  14.60s (transform 14.99s, setup 641ms, import 100.00s, tests 17.45s, environment 55.93s)

[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 171개 파일
[check-admin-contrast] 총 위반 98건 (신규 0건, 베이스라인 63건, 이관 71건, 건너뜀 861건)
✅ [check-admin-contrast] PASS: 관리자 색 대비 검사를 통과했습니다.
```
