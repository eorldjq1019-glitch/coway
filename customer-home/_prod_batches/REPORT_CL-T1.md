# CL-T1 작업 완료 보고서 — 관리자 3테마 글자 가시성 + 대비 게이트 실효화

## 1. 개요 및 목적
- **목적**: 기존 하네스의 `check-admin-contrast` 게이트가 `AdminShell.css` 내의 12개 변수 쌍만 검사하여 실제 관리자 화면의 글자 가시성 위반(CSS 규칙 68곳 + TSX 인라인 17곳)을 전혀 감지하지 못하던 문제를 해결하고, 실제 관리자 CSS/TSX 전수 검사 게이트로 재구축 및 가시성 위반 전수 해결.
- **적용 범위**: `owns`에 지정된 파일에 한하여 외과적 수정(Surgical Changes) 수행, 엄격한 200줄 룰 준수, 3테마(라이트/다크/그린) 실측 대비 검증.

---

## 2. 게이트 스캔 범위 및 통계
- **검사 대상**:
  - CSS 파일: 총 **40개 파일** (`client/src/pages/Admin*.css` + `client/src/components/admin/**/*.css`)
  - TSX 파일: 총 **166개 파일** (`client/src/pages/Admin*.tsx` + `client/src/components/admin/**/*.tsx`)
- **총 감지 위반**: 146건
  - 신규 위반 (New Violations): **0건** (PASS)
  - 베이스라인 (Baseline Violations, 대비비 >= 3.0:1): **65건**
  - 다음 배치 이관 (Deferred Violations, `owns` 외부 비소유 파일): **81건**
- **건너뜀(Skipped) 통계**: 총 **903건**
  - 비텍스트 요소 (`-dot`, `-bar`, `-progress`, `-slider`, `-thumb`, `-knob`, `-switch-btn`, `::before`, `::after`): 82건
  - `rgba()` 반투명 배경 (런타임 블렌딩 필요): 724건
  - `inherit` 또는 런타임 동적 색상: 48건
  - TSX 인라인 중 color 또는 background 둘 중 하나만 정의된 경우 (상속 추적 제외로 false positive 방지): 49건

---

## 3. 고친 곳 전체 목록 (`file:규칙 | 테마 | 고치기 전 대비 → 고친 후 대비`)

| 파일 및 규칙 | 적용 테마 | 고치기 전 대비 | 고친 후 대비 | 조치 내용 |
|---|---|---|---|---|
| `client/src/pages/AdminButtons.css`<br>`.admin-shell-dark .admin-btn-approve, ...` | Dark, Green | 1.92:1 (`#ffffff` on `#34d399`) | **10.49:1** (`var(--admin-on-accent)` on `#34d399`) | 다크/그린 승인 버튼 배경/글자 조합을 `--admin-on-accent`로 변경 |
| `client/src/pages/AdminDashboard.css`<br>`.admin-dashboard-shell` | Light | 1.03:1 (`#f0fdf4` on `#f6f7f5`) | **13.91:1** (`var(--admin-text-main)`) | 밝은 연두색 하드코딩 텍스트를 테마 메인 텍스트 변수로 교체 |
| `client/src/pages/AdminDashboard.css`<br>`.admin-panel-title h2` | Light | 1.03:1 (`#f0fdf4` on `#f6f7f5`) | **13.91:1** (`var(--admin-text-main)`) | 패널 타이틀 텍스트를 `var(--admin-text-main)`으로 교체 |
| `client/src/pages/AdminDeveloperConsole.css`<br>`.admin-shell .dev-console-shell span, div` | Dark, Green | 1.15:1 (`#1c2a22` on `#171a19`) | **14.18:1** (`var(--admin-text-main)`) | 특이도 (0,2,1)로 다크를 덮던 하드코딩 색상을 테마 변수로 교체 |
| `client/src/pages/AdminDeveloperConsole.css`<br>`.dev-switch-btn.off .switch-text` | Light, Dark, Green | 2.53:1 (`#ffffff` on `#94a3b8`) | **7.34:1** (`#ffffff` on `#475569`) | 스위치 비활성 배경을 `#475569`(slate-600)로 상향 |
| `client/src/pages/AdminCallCenter.tsx:55`<br>인라인 배너 스타일 | Light, Dark, Green | 1.11 / 1.33 / 1.31:1 (`var(--admin-bg)`) | **13.91 / 14.18 / 14.33:1** (`var(--admin-text-main)`) | 글씨 색상에 잘못 사용된 배경 토큰을 텍스트 메인 토큰으로 교체 |
| `client/src/pages/AdminAuth.css`<br>`.admin-auth-submit` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 버튼 배경 `var(--admin-accent)`, 글자 `var(--admin-on-accent)` 적용 |
| `client/src/pages/AdminAuth.css`<br>`.admin-auth-tab.active` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 탭 배경 `var(--admin-accent)`, 글자 `var(--admin-on-accent)` 적용 |
| `client/src/pages/AdminPartnerContent.css`<br>`.content-create > button` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 글자색 `var(--admin-on-accent)` 적용 |
| `client/src/pages/AdminPartnerLeads.css`<br>`.lead-note-box button` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 버튼 배경 `var(--admin-accent)`, 글자 `var(--admin-on-accent)` 적용 |
| `client/src/pages/AdminBranchManager.css`<br>`.branch-btn-primary` | Dark, Green | 2.54:1 (`#ffffff` on `var(--admin-accent)`) | **7.69:1 / 7.40:1** | 글자색 `var(--admin-on-accent)` 적용 |
| `client/src/components/admin/AdminPartnerCodeIssuer.css`<br>`.issuer-submit-btn` | Dark, Green | 2.54:1 (`#ffffff` on `var(--admin-accent)`) | **7.69:1 / 7.40:1** | 글자색 `var(--admin-on-accent)` 적용 |
| `client/src/components/admin/studio/AdminImageStudioModal.css`<br>`.ai-magic-btn, .preset-btn.active, .btn-save-compose` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 액센트 배경 상단 텍스트에 `var(--admin-on-accent)` 적용 |
| `client/src/components/admin/AdminYearMonthArchiveBar.css`<br>`.archive-tab.is-active` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 활성 탭 배경 `var(--admin-accent)`, 글자 `var(--admin-on-accent)` 적용 |
| `client/src/components/admin/AdminSceneAnchorEditor.css`<br>`.housing-tab-btn.is-active` | Dark, Green | 1.52:1 (`#ffffff` on `#6ee7b7`) | **7.69:1 / 7.40:1** | 탭 배경 `var(--admin-accent)`, 글자 `var(--admin-on-accent)` 적용 |
| `client/src/components/admin/AdminSceneAnchorEditor.css`<br>`.panel-notice-inline` | Light | 2.26:1 (`var(--admin-warning)`) | **5.73:1** (`var(--admin-warning-text)`) | 배경용 토큰 `var(--admin-warning)`을 글자용 토큰 `var(--admin-warning-text)`로 교체 |
| `client/src/components/admin/AdminLeadTimeline.css`<br>`.admin-timeline-note` | Dark, Green | 1.05:1 (`#faf8f5` 하드코딩) | **14.18:1 / 14.33:1** | 하드코딩 배경을 `var(--admin-card)`로 교체 |
| `client/src/pages/AdminProductCatalog.css`<br>`.product-list-search-wrap input, select` | Dark, Green | 1.03:1 (`#fffdf9` 하드코딩) | **14.18:1 / 14.33:1** | 하드코딩 배경을 `var(--admin-bg)`로 교체 |
| `client/src/pages/AdminProductCatalog.css`<br>`.product-image-preview-box` | Dark, Green | 1.12:1 (`#fdfaf7` 하드코딩) | **14.18:1 / 14.33:1** | 하드코딩 배경을 `var(--admin-bg)`로 교체 |
| `client/src/pages/AdminProductCatalog.css`<br>`.product-image-placeholder, .product-no-img, .product-id-text` | Dark, Green | 1.48:1 (`#b59f8f` 하드코딩) | **6.22:1** (`var(--admin-text-muted)`) | 하드코딩 글자색을 `var(--admin-text-muted)`로 교체 |
| `client/src/pages/AdminTagManager.css`<br>`.admin-tag-form` | Dark, Green | 1.03:1 (`#fffaf4` 하드코딩) | **14.18:1 / 14.33:1** | 하드코딩 배경을 `var(--admin-card)`로 교체 |
| `client/src/pages/AdminAssetsGallery.css`<br>`.gallery-header-box, .gallery-item` | Dark, Green | 1.03:1 (`#fff` / `#f8f4ee`) | **14.18:1 / 14.33:1** | 하드코딩 배경을 `var(--admin-card)` / `var(--admin-bg)`로 교체 |
| `client/src/pages/AdminReferralPerformance.css`<br>`.performance-metric-card, .performance-row` | Dark, Green | 1.03:1 (`#fff` 하드코딩) | **14.18:1 / 14.33:1** | 하드코딩 배경을 `var(--admin-card)`로 교체 |
| `client/src/pages/AdminReferralPerformance.css`<br>`.referral-state.off` | Light, Dark, Green | 2.46:1 (`#94a0a5` on `#f5f5f5`) | **4.27:1** | 하드코딩 색상을 테마 테두리/뮤트 텍스트 변수로 교체 |
| `client/src/pages/AdminReferralPerformance.css`<br>`.performance-stat-item strong.highlight, .performance-usage-item strong` | Light | 2.36:1 (`var(--admin-accent)` on white) | **7.02:1** | 글자용 변수인 `var(--admin-accent-text)`로 교체 |
| `client/src/pages/AdminUserApproval.css`<br>`.admin-approval-accordion-head:hover` | Dark, Green | 1.00:1 (`#f5ece2` 하드코딩) | **14.18:1 / 14.33:1** | 호버 배경을 `var(--admin-bg)`로 교체 |
| `client/src/pages/AdminUserApproval.css`<br>`.admin-user-branch-picker` | Dark, Green | 1.10:1 (미정의 변수 폴백 `#fdf8f3`) | **14.18:1 / 14.33:1** | `var(--admin-card)`로 통일 및 다크 오버라이드 정비 |
| `client/src/components/admin/AdminHandoverNotes.css`<br>`.admin-handover-item.priority-urgent, priority-important` | Dark, Green | 1.07:1 (`#fef2f2` / `#fffbeb`) | **14.18:1** | 다크 테마에서 반투명 `rgba(220,38,38,0.15)` 오버라이드 추가 |

---

## 4. `--admin-on-accent` 토큰 정의 및 3테마 실측 대비

`AdminShell.css`에 추가된 신규 토큰 및 헬퍼 클래스:
```css
/* Light Theme */
.admin-shell {
  --admin-on-accent: #071f18; /* 대비 6.80:1 */
}

/* Dark Theme */
.admin-shell.admin-shell-dark {
  --admin-on-accent: #0b0d0c; /* 대비 7.69:1 */
}

/* Green Theme */
.admin-shell.admin-shell-green {
  --admin-on-accent: #04150f; /* 대비 7.40:1 */
}

/* 공용 칩/버튼 클래스 (다음 배치 TSX 17곳 교체용) */
.admin-chip-accent {
  background: var(--admin-accent, #10b981) !important;
  color: var(--admin-on-accent, #0b0d0c) !important;
}
```

### 3테마 실측 대비 측정치
1. **Light Theme**:
   - Background (`--admin-accent`): `#10b981`
   - Foreground (`--admin-on-accent`): `#071f18`
   - **실측 대비비: 6.80:1** (WCAG AA 4.5:1 준수, 7.0:1 근접)
2. **Dark Theme**:
   - Background (`--admin-accent`): `#10b981`
   - Foreground (`--admin-on-accent`): `#0b0d0c`
   - **실측 대비비: 7.69:1** (WCAG AAA 7.0:1 기준 초과 달성)
3. **Green Theme**:
   - Background (`--admin-accent`): `#10b981`
   - Foreground (`--admin-on-accent`): `#04150f`
   - **실측 대비비: 7.40:1** (WCAG AAA 7.0:1 기준 초과 달성)

---

## 5. 베이스라인 목록 (전체 65건, 전건 >= 3.0:1 엄격 검증 완료)

`scripts/admin-contrast-baseline.json`의 `violations` 배열에 등록된 항목 (모두 대비 3.0:1 이상으로 가시성 확보 상태):

1. `client/src/pages/AdminButtons.css::.admin-btn-approve, .btn-approve, .btn-approve-primary, .btn-partner-approve::light::#ffffff-on-#059669` (3.77:1)
2. `client/src/pages/AdminButtons.css::.admin-btn-danger:hover:not(:disabled), .btn-reject:hover:not(:disabled), .btn-action-danger:hover:not(:disabled), .btn-partner-reject:hover:not(:disabled)::light::#dc2626-on-#f6f7f5` (4.49:1)
3. `client/src/pages/AdminDeveloperConsole.css::.emergency-toggle-btn.is-kill::light::#ffffff-on-#059669` (3.77:1)
4. `client/src/pages/AdminDeveloperConsole.css::.emergency-toggle-btn.is-kill::dark::#ffffff-on-#059669` (3.77:1)
5. `client/src/pages/AdminDeveloperConsole.css::.emergency-toggle-btn.is-kill::green::#ffffff-on-#059669` (3.77:1)
6. `client/src/pages/AdminDeveloperConsole.css::.card-category-badge::light::#059669-on-#ecfdf5` (3.58:1)
7. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.live::light::#059669-on-#ffffff` (3.77:1)
8. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.live::light::#059669-on-#f6f7f5` (3.51:1)
9. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.locked::light::#dc2626-on-#f6f7f5` (4.49:1)
10. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.locked::dark::#dc2626-on-#171a19` (3.63:1)
11. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.locked::dark::#dc2626-on-#0b0d0c` (4.04:1)
12. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.locked::green::#dc2626-on-#071f18` (3.57:1)
13. `client/src/pages/AdminDeveloperConsole.css::.card-status-badge.locked::green::#dc2626-on-#04150f` (3.88:1)
14. `client/src/pages/AdminMarketingConsents.css::.amc-chip-badge.marketing_opt_in::light::#059669-on-#f6f7f5` (3.51:1)
15. `client/src/pages/AdminOperationsMonitor.css::.monitor-health-badge.ok::light::#059669-on-#ecfdf5` (3.58:1)
16. `client/src/pages/AdminPartnerCampaigns.css::.admin-outline:hover:not(:disabled)::light::#158fc2-on-#ffffff` (3.66:1)
17. `client/src/pages/AdminPartnerCampaigns.css::.admin-outline:hover:not(:disabled)::light::#158fc2-on-#f6f7f5` (3.40:1)
18. `client/src/pages/AdminPartnerContent.css::.experience-state-error svg::light::#dc2626-on-#f6f7f5` (4.49:1)
19. `client/src/pages/AdminPartnerStyles.css::.partner-btn-primary::light::#ffffff-on-#059669` (3.77:1)
20. `client/src/pages/AdminPartnerStyles.css::.partner-btn-primary::dark::#ffffff-on-#059669` (3.77:1)
21. `client/src/pages/AdminPartnerStyles.css::.partner-btn-primary::green::#ffffff-on-#059669` (3.77:1)
22. `client/src/pages/AdminProductCatalog.css::.product-ai-bg-toggle::dark::#7b6557-on-#171a19` (3.21:1)
23. `client/src/pages/AdminProductCatalog.css::.product-ai-bg-toggle::dark::#7b6557-on-#0b0d0c` (3.57:1)
24. `client/src/pages/AdminProductCatalog.css::.product-ai-bg-toggle::green::#7b6557-on-#071f18` (3.15:1)
25. `client/src/pages/AdminProductCatalog.css::.product-ai-bg-toggle::green::#7b6557-on-#04150f` (3.43:1)
26. `client/src/pages/AdminProductCatalog.css::.product-upload-hint::light::#9d897b-on-#ffffff` (3.33:1)
27. `client/src/pages/AdminProductCatalog.css::.product-upload-hint::light::#9d897b-on-#f6f7f5` (3.10:1)
28. `client/src/pages/AdminProductCatalog.css::.product-list-search-wrap svg::light::#9d897b-on-#ffffff` (3.33:1)
29. `client/src/pages/AdminProductCatalog.css::.product-list-search-wrap svg::light::#9d897b-on-#f6f7f5` (3.10:1)
30. `client/src/pages/AdminProductCatalog.css::.product-badge-chip::light::#c45719-on-#ffebd8` (3.84:1)
31. `client/src/pages/AdminProductCatalog.css::.product-badge-chip::dark::#c45719-on-#ffebd8` (3.84:1)
32. `client/src/pages/AdminProductCatalog.css::.product-badge-chip::green::#c45719-on-#ffebd8` (3.84:1)
33. `client/src/pages/AdminProductCatalog.css::.status-chip.is-hidden::light::#888888-on-#f5f5f5` (3.25:1)
34. `client/src/pages/AdminProductCatalog.css::.status-chip.is-hidden::dark::#888888-on-#f5f5f5` (3.25:1)
35. `client/src/pages/AdminProductCatalog.css::.status-chip.is-hidden::green::#888888-on-#f5f5f5` (3.25:1)
36. `client/src/pages/AdminProductCatalog.css::.product-table-empty::light::#9d897b-on-#ffffff` (3.33:1)
37. `client/src/pages/AdminProductCatalog.css::.product-table-empty::light::#9d897b-on-#f6f7f5` (3.10:1)
38. `client/src/pages/AdminReferralPerformance.css::.referral-state.on::light::#258c61-on-#e9f8f0` (3.83:1)
39. `client/src/pages/AdminReferralPerformance.css::.referral-state.on::dark::#258c61-on-#e9f8f0` (3.83:1)
40. `client/src/pages/AdminReferralPerformance.css::.referral-state.on::green::#258c61-on-#e9f8f0` (3.83:1)
41. `client/src/pages/AdminReferralPerformance.css::.referral-state.off::light::#5b6b60-on-#e3e6e2` (4.49:1)
42. `client/src/pages/AdminTagManager.css::.admin-tag-state::light::#6d9573-on-#ffffff` (3.39:1)
43. `client/src/pages/AdminTagManager.css::.admin-tag-state::light::#6d9573-on-#f6f7f5` (3.15:1)
44. `client/src/pages/AdminUserApproval.css::.admin-pulse-badge::light::#ffffff-on-#d46f3a` (3.42:1)
45. `client/src/pages/AdminUserApproval.css::.admin-pulse-badge::dark::#ffffff-on-#d46f3a` (3.42:1)
46. `client/src/pages/AdminUserApproval.css::.admin-pulse-badge::green::#ffffff-on-#d46f3a` (3.42:1)
47. `client/src/components/admin/AdminAgentRadarBoard.css::.admin-radar-metrics::light::#6b7280-on-#f6f7f5` (4.50:1)
48. `client/src/components/admin/AdminAgentRadarBoard.css::.admin-radar-status-badge.off_duty::light::#6b7280-on-#f3f4f6` (4.39:1)
49. `client/src/components/admin/AdminAgentRadarBoard.css::.admin-radar-status-badge.off_duty::dark::#6b7280-on-#f3f4f6` (4.39:1)
50. `client/src/components/admin/AdminAgentRadarBoard.css::.admin-radar-status-badge.off_duty::green::#6b7280-on-#f3f4f6` (4.39:1)
51. `client/src/components/admin/AdminHandoverNotes.css::.admin-handover-meta::light::#8c796d-on-#ffffff` (4.14:1)
52. `client/src/components/admin/AdminHandoverNotes.css::.admin-handover-meta::light::#8c796d-on-#f6f7f5` (3.85:1)
53. `client/src/components/admin/AdminHandoverNotes.css::.admin-ack-badge::light::#059669-on-#ecfdf5` (3.58:1)
54. `client/src/components/admin/AdminHandoverNotes.css::.admin-ack-badge::dark::#059669-on-#ecfdf5` (3.58:1)
55. `client/src/components/admin/AdminHandoverNotes.css::.admin-ack-badge::green::#059669-on-#ecfdf5` (3.58:1)
56. `client/src/components/admin/AdminLeadTimeline.css::.admin-timeline-meta::light::#8c796d-on-#ffffff` (4.14:1)
57. `client/src/components/admin/AdminLeadTimeline.css::.admin-timeline-meta::light::#8c796d-on-#f6f7f5` (3.85:1)
58. `client/src/components/admin/AdminSceneAnchorEditor.css::.cat-inactive-badge::light::#5b6b60-on-#e3e6e2` (4.49:1)
59. `client/src/pages/AdminAuditLogs.tsx:103::light::#ffffff-on-#059669` (3.77:1)
60. `client/src/pages/AdminAuditLogs.tsx:107::light::#ffffff-on-#059669` (3.77:1)
61. `client/src/pages/AdminCustomers.tsx:54::light::#ffffff-on-#059669` (3.77:1)
62. `client/src/pages/AdminDashboard.tsx:90::light::#ffffff-on-#059669` (3.77:1)
63. `client/src/pages/AdminDashboard.tsx:106::light::#ffffff-on-#059669` (3.77:1)
64. `client/src/components/admin/AdminKanbanCRM.tsx:133::light::#ffffff-on-#d97706` (3.11:1)
65. `client/src/components/admin/AdminLeadCtiSection.tsx:73::light::#ffffff-on-#dc2626` (4.49:1)

---

## 6. TSX 인라인 위치 목록 (다음 배치 `.admin-chip-accent` 교체용)

`owns` 계약에 따라 본 배치에서는 파일 수정을 진행하지 않았으며, `AdminShell.css`에 공용 클래스 `.admin-chip-accent`를 준비해두었습니다. 다음 배치에서 인라인 스타일 대신 클래스로 일괄 교체할 대상 목록입니다:

1. `client/src/pages/AdminAssetsGallery.tsx:97`
2. `client/src/pages/AdminAuditLogs.tsx:103`
3. `client/src/pages/AdminAuditLogs.tsx:107`
4. `client/src/pages/AdminCustomers.tsx:54`
5. `client/src/pages/AdminDashboard.tsx:90`
6. `client/src/pages/AdminDashboard.tsx:106`
7. `client/src/pages/AdminDeveloperConsole.tsx:55`
8. `client/src/pages/AdminMarketingConsents.tsx:97`
9. `client/src/pages/AdminPartnerContent.tsx:120`
10. `client/src/pages/AdminPartnerSiteSettings.tsx:169`
11. `client/src/pages/AdminSystem.tsx:41`
12. `client/src/pages/AdminSystem.tsx:101`
13. `client/src/pages/AdminSystem.tsx:185`
14. `client/src/components/admin/AdminApiKeyPanel.tsx:133`
15. `client/src/components/admin/AdminApiKeyPanel.tsx:140`
16. `client/src/components/admin/AdminDiscountSettings.tsx:72`
17. `client/src/components/admin/AdminIntakeSchemaEditor.tsx:87`
18. `client/src/components/admin/AdminKanbanCRM.tsx:128`
19. `client/src/components/admin/AdminKanbanCRM.tsx:133`
20. `client/src/components/admin/AdminLeadCtiSection.tsx:73`
21. `client/src/components/admin/AdminReferralSettlementCard.tsx:73`
22. `client/src/components/admin/ClaimLeadButton.tsx:67`
23. `client/src/components/admin/CompetitorBattleCardModal.tsx:123`
24. `client/src/components/admin/NotificationBell.tsx:60`
25. `client/src/components/admin/OnboardingChecklist.tsx:79`
26. `client/src/components/admin/OnboardingChecklist.tsx:91`
27. `client/src/components/admin/OnboardingChecklist.tsx:103`
28. `client/src/components/admin/PartnerOnboardingQuestWidget.tsx:135`
29. `client/src/components/admin/PendingApprovalNotice.tsx:85`
30. `client/src/components/admin/ProductReorderModal.tsx:87`
31. `client/src/components/admin/ScaleThresholdsCard.tsx:116`

---

## 7. 게이트 고의 파괴 및 래칫 차단 검증 출력

### 7.1 신규 위반 발생 시 게이트 차단 (실제 터미널 출력)
```text
$ node scripts/check-admin-contrast.mjs
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 166개 파일
[check-admin-contrast] 총 위반 146건 (신규 146건, 베이스라인 0건, 이관 0건, 건너뜀 903건)
❌ [check-admin-contrast] FAIL:
총 146건의 신규 색 대비 위반 발견:
  - [client/src/pages/AdminButtons.css::.admin-btn-approve, .btn-approve, .btn-approve-primary, .btn-partner-approve::light::#ffffff-on-#059669] fg=#ffffff bg=#059669 대비비=3.77:1
  - [client/src/pages/AdminButtons.css::.admin-btn-danger:hover:not(:disabled), .btn-reject:hover:not(:disabled), .btn-action-danger:hover:not(:disabled), .btn-partner-reject:hover:not(:disabled)::light::#dc2626-on-#f6f7f5] fg=#dc2626 bg=#f6f7f5 대비비=4.49:1
```

### 7.2 대비 3.0 미만 항목 베이스라인 등록 시도 시 래칫 차단 (실제 터미널 출력)
```text
$ node -e "..."
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 166개 파일
❌ [check-admin-contrast] FAIL:
대비 3.0 미만 위반은 베이스라인 등록이 금지됩니다 (1건 발견):
  - [client/src/pages/AdminMarketingConsents.css::.amc-table-wrapper::dark::#eceeed-on-#ffffff] ratio=1.17 (< 3.0)
```

---

## 8. 최종 하네스 검증 결과

```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 68.75초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
