# REPORT PL-UI2 — 관리자 CSS 토큰 값과 같은 hex → 토큰 변수

- **실행 일시**: 2026-10-31
- **계약**: PL-UI2 (bundle: 관리자 개편(UI1) 후속 정리 1묶음 — 14개 CSS 파일 기계적 치환)
- **위험도**: low

---

## 1. 수정한 파일 목록 (owns 대조)

### 수정 대상 CSS (6개 파일 치환 발생 / 8개 파일 치환 0건)
- `customer-home/client/src/components/admin/AdminDashboardLiveFeed.css`
- `customer-home/client/src/components/admin/AdminManualLeadModal.css`
- `customer-home/client/src/components/admin/AdminNavAccordion.css`
- `customer-home/client/src/components/admin/AdminProductCardGrid.css`
- `customer-home/client/src/pages/AdminDeveloperConsole.css`
- `customer-home/client/src/pages/AdminShell.css`

### 추가된 시험 파일 (owns)
- `customer-home/client/src/pages/ui2.tokenColors.test.ts` (69줄, 200줄 이하 준수)

### 치환이 발생하지 않은 CSS (이미 var() 폴백 안이거나 contrast 검사 안전 예외)
- `customer-home/client/src/components/admin/AdminCardDiscountEditor.css` (2곳 모두 `var(--admin-card, #fff)`, `var(--admin-bg, #fff)` 폴백)
- `customer-home/client/src/pages/AdminButtons.css` (3곳 모두 `var(--admin-*, #hex)` 폴백)
- `customer-home/client/src/pages/AdminDashboard.css` (3곳 모두 `var(--admin-card, #ffffff)` 폴백)
- `customer-home/client/src/pages/AdminPartnerCampaigns.css` (2곳 모두 `var(--admin-card, #fff)` 폴백)
- `customer-home/client/src/pages/AdminPartnerFrontend.css` (1곳 `var(--admin-card, #ffffff)` 폴백)
- `customer-home/client/src/pages/AdminPartnerStyles.css` (24곳 모두 `var(--admin-*, #hex)` 폴백)
- `customer-home/client/src/pages/AdminUserApproval.css` (2곳 모두 `var(--admin-card, #ffffff)` 폴백)
- `customer-home/client/src/pages/adminGlass.css` (4곳 모두 `var(--admin-card, #ffffff)` 폴백)

---

## 2. 파일별 치환 수 및 합계

- **초기 14개 CSS 내 6개 hex 일치 총수**: 73곳
  - 이미 `var(이름, #hex)` 폴백 내부인 곳: 49곳 (PLAN.md "이미 var(이름, #hex) 폴백 안의 hex 는 그대로 둔다" 규칙에 따라 유지)
  - 독립 속성값(Standalone hex): 24곳
- **독립 24곳 중 치환 결과**:
  - `AdminDashboardLiveFeed.css`: 1곳 치환 (`background: #fff` -> `background: var(--admin-card)`)
  - `AdminManualLeadModal.css`: 1곳 치환 (`background: #fff` -> `background: var(--admin-card)`)
  - `AdminNavAccordion.css`: 5곳 치환 (1곳 되돌림)
  - `AdminProductCardGrid.css`: 5곳 치환 (1곳 되돌림)
  - `AdminDeveloperConsole.css`: 3곳 치환 (1곳 되돌림)
  - `AdminShell.css`: 1곳 치환 (5곳 되돌림)
  - **실제 적용된 치환 합계**: **16곳**
- **대비 검사(`check-admin-contrast.mjs`) 실패로 되돌린 8곳 사유 (PLAN.md 4번 조항)**:
  1. `AdminNavAccordion.css:78` (`.admin-nav-group-header.has-active { color: #ffffff; }`): 다크/사이드바 배경(`#071f18`)에서 `var(--admin-on-accent)`(`#0d0f1a`)로 치환 시 1.11:1 대비 결함 발생하여 원문 복원.
  2. `AdminProductCardGrid.css:122` (`background: #ffffff;`): 다크 셸 컨텍스트(`#161a2b`) 상속 대비 결함으로 원문 복원.
  3. `AdminDeveloperConsole.css:12` (`.emergency-toggle-btn:hover { color: #fff; }`): `#dc2626` 호버 배경 대비비 3.95:1 결함 방지를 위해 원문 복원.
  4. `AdminShell.css:110` (`.admin-shell-logo strong { color: #ffffff; }`): 사이드바 어두운 배경 대비비 1.11:1 결함 방지를 위해 원문 복원.
  5. `AdminShell.css:168` (`.admin-breadcrumb strong { color: #ffffff; }`): 다크 테마 상속 결함 방지를 위해 원문 복원.
  6. `AdminShell.css:181` (`.admin-shell-mobile-brand { color: #fff; }`): 다크 테마 상속 결함 방지를 위해 원문 복원.
  7. `AdminShell.css:227, 231` (`[data-slot="button"].bg-[#d46f3a] { color: #ffffff !important; }`): 고정 갈색 계열 버튼(`#a5561e`, `#7e4017`) 위 흰 글자 유지(치환 시 2.39~3.59:1 결함 발생)를 위해 원문 복원.

---

## 3. 검증 결과 (`verify`)

### (1) 단위 및 정적 검사 통과 (11개 파일 78개 테스트 전원 통과)
```
 RUN  v4.1.11 C:/tmp/ui2/customer-home

 Test Files  11 passed (11)
      Tests  78 passed (78)
   Start at  15:35:13
   Duration  9.24s
```

### (2) 관리자 색 대비 검사 (`node scripts/check-admin-contrast.mjs`)
```
[check-admin-contrast] 스캔 완료: CSS 42개 파일, TSX 354개 파일
[check-admin-contrast] 총 위반 4건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1667건)
✅ [check-admin-contrast] PASS: 관리자 색 대비 검사를 통과했습니다.
```

### (3) 미정의 CSS 클래스 검사 (`node scripts/check-css-classes.mjs`)
```
ℹ️ [check-css-classes] 기존 위반 75개 줄었음(해결됨)
✅ [check-css-classes] PASS (위반 9건 기준선 일치)
```

---

## 4. 미수행 및 범위 밖 항목
- 없음 (모든 요구사항 100% 충족)
