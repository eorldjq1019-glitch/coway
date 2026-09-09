---
intent: 관리자 3테마에서 글자가 안 보이는 곳을 고치고, 이걸 못 잡았던 대비 게이트를 실제로 검사하는 게이트로 바꾼다
risk: medium
owns:
  - customer-home/scripts/check-admin-contrast.mjs
  - customer-home/scripts/check-admin-contrast.test.mjs
  - customer-home/client/src/pages/AdminShell.css
  - customer-home/client/src/pages/AdminDashboard.css
  - customer-home/client/src/pages/AdminDeveloperConsole.css
  - customer-home/client/src/pages/AdminProductCatalog.css
  - customer-home/client/src/pages/AdminSceneEditor.css
  - customer-home/client/src/pages/AdminTagManager.css
  - customer-home/client/src/pages/AdminReferralPerformance.css
  - customer-home/client/src/pages/AdminAssetsGallery.css
  - customer-home/client/src/pages/AdminPartnerContent.css
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - customer-home/client/src/pages/AdminPartnerCampaigns.css
  - customer-home/client/src/pages/AdminBranchManager.css
  - customer-home/client/src/pages/AdminButtons.css
  - customer-home/client/src/pages/AdminAuth.css
  - customer-home/client/src/pages/AdminUserApproval.css
  - customer-home/client/src/components/admin/AdminLeadTimeline.css
  - customer-home/client/src/components/admin/AdminHandoverNotes.css
  - customer-home/client/src/components/admin/AdminSceneAnchorEditor.css
  - customer-home/client/src/components/admin/AdminYearMonthArchiveBar.css
  - customer-home/client/src/components/admin/AdminAgentRadarBoard.css
  - customer-home/client/src/components/admin/AdminPartnerCodeIssuer.css
  - customer-home/client/src/components/admin/studio/AdminImageStudioModal.css
  - customer-home/client/src/pages/AdminCallCenter.tsx
  - customer-home/_prod_batches/REPORT_CL-T1.md
verify: cd customer-home && npm run harness
attempt: 1
open:
  - none
---

# CL-T1 — 관리자 3테마 글자 가시성 + 대비 게이트 실효화

## 배경 — 지금 게이트는 아무것도 못 잡는다

하네스의 `check-admin-contrast` 는 33/33 PASS 인데, 실제로는 글자가 안 보이는 곳이
**85곳**(CSS 규칙 68 + TSX 인라인 17) 있다.

이유: 현재 게이트는 `AdminShell.css` 안의 **CSS 변수 6종 × 배경 2종 = 12쌍**만 계산한다
(`FG_KEYS`·`BG_KEYS` 상수). **다른 CSS 파일도, 하드코딩된 hex 색도, 인라인 style 도 안 본다.**
게이트가 PASS 한다는 사실이 아무 의미가 없었다.

테마 구조(먼저 이해하고 시작해라):
- `AdminShell.tsx` 가 `theme === "green"` 일 때 `admin-shell` + `admin-shell-dark` + `admin-shell-green`
  **세 클래스를 함께** 붙인다. **다크 오버라이드는 그린에도 적용된다.**
- 변수 정의는 `AdminShell.css` 의 `.admin-shell` / `.admin-shell.admin-shell-dark` /
  `.admin-shell.admin-shell-green` 세 블록.

---

## 1. 게이트를 먼저 고쳐라 (이게 이 배치의 핵심 산출물이다)

`scripts/check-admin-contrast.mjs` 를 다시 쓴다. **기존 export 는 유지해라**
(`hexToRgb`, `getLuminance`, `calculateContrastRatio`, `parseThemeVars`, `evaluateContrast`,
`checkAdminContrast`) — 하네스와 기존 테스트가 이 이름들을 쓴다.

새로 해야 하는 것:

**a. 스캔 범위를 넓혀라**
- `client/src/pages/Admin*.css` 와 `client/src/components/admin/**/*.css` **전부**를 읽는다.
- 각 CSS 규칙에서 `color` 와 `background`/`background-color` 를 뽑는다.
- 값이 `var(--admin-*)` 면 3테마 각각의 실제 값으로 치환한다. hex 면 그대로 쓴다.
- 배경이 그 규칙에 없으면 **가장 가까운 조상 규칙의 배경**을 찾는다.
  조상을 못 찾으면 테마의 `--admin-card` 와 `--admin-bg` **양쪽 모두**로 계산한다.
  (둘 중 하나라도 4.5 미만이면 위반 후보로 올린다.)
- **판정 불가한 것은 위반이 아니라 `skipped` 로 분류하고 개수를 출력해라.**
  `rgba()` 반투명 배경, 배경 이미지 위, `color: inherit`, 런타임 인라인 매칭 셀렉터가 그것이다.
  **skipped 를 0건으로 만들려고 억지 가정을 하지 마라.** 몇 건을 왜 건너뛰었는지 출력한다.

**b. 인라인 style 도 봐라**
- `client/src/pages/Admin*.tsx` 와 `client/src/components/admin/**/*.tsx` 에서
  `style={{ ... color: ..., background: ... }}` 를 뽑아 같은 방식으로 계산한다.
- 한 객체 안에 `color` 와 `background` 가 둘 다 있는 경우만 판정한다.
  하나만 있으면 `skipped`.

**c. 기준**
- 일반 텍스트 **4.5:1**, 큰 글씨(18.66px 이상 또는 14px 이상 && `font-weight >= 700`) **3.0:1**.
  폰트 크기·굵기를 같은 규칙에서 읽어 판정한다. 못 읽으면 **4.5 기준을 적용**한다(엄격하게).
- 비텍스트(아이콘 컨테이너 등)는 이 게이트 범위 밖이다.

**d. 래칫**
- 이번 배치에서 **전부 고칠 수는 없다**. 남는 것은 `baselineViolations` 에 넣어
  **더 나빠지는 것만 막는다**. 기존 `evaluateContrast(themes, baselineViolations)` 시그니처가
  이미 베이스라인을 받으니 그 구조를 살려라.
- 베이스라인 목록은 게이트 파일 안이 아니라 **`scripts/admin-contrast-baseline.json`** 에 둔다
  (이 파일은 `owns` 밖이지만 **이 배치가 새로 만드는 파일이므로 만들어도 된다**).
- **베이스라인에 넣어도 되는 것은 대비 3.0 이상인 것만이다.**
  **3.0 미만(= 사실상 안 보임)은 반드시 이번에 고쳐라.** 베이스라인으로 덮지 마라.

**e. 게이트를 깨뜨려서 검증해라**
`scripts/check-admin-contrast.test.mjs` 에 vitest 를 쓴다. 최소:
1. 검정 글씨 + 검정 배경 → 위반으로 잡힌다
2. `var(--admin-text-main)` 글씨 + 하드코딩 밝은 배경 → **다크 테마에서** 위반으로 잡힌다
   (이게 이번에 놓쳤던 바로 그 패턴이다)
3. 인라인 `style={{color:"#fff", background:"#6ee7b7"}}` → 위반으로 잡힌다
4. 4.5 를 넘는 정상 조합 → 통과
5. `rgba()` 배경 → 위반이 아니라 `skipped`

**REPORT 에 "일부러 위반을 심었을 때 게이트가 FAIL 하는" 실제 출력을 붙여라.**

---

## 2. 실제로 고칠 것 — 패턴이 5개다. 85곳을 하나씩 보지 마라

### 패턴 A: 배경만 하드코딩하고 글씨는 테마 변수 (가장 많고 가장 심각)
같은 규칙 안에서 `background` 는 고정 밝은색인데 `color` 는 `var(--admin-text-main)` 상속.
다크/그린에서 **흰 종이에 흰 글씨**가 된다.
- `AdminSceneEditor.css` — `.admin-scene-sidebar`, `.admin-product-panel`(`#faf7f1`),
  `.admin-editor-header`, `.admin-canvas-column`(`#ebe4da`), `.admin-schedule-bar`,
  `.admin-history-popover>div`, `.admin-product-form input`(`#fffaf5`)
- `AdminLeadTimeline.css` — `.admin-timeline-note`(`#faf8f5`)
- `AdminProductCatalog.css` — `.product-list-search-wrap input`, `.product-list-filters select`(`#fffdf9`)

**고치는 법: 하드코딩 배경을 `var(--admin-card)` / `var(--admin-bg)` 로 바꾼다.**
색을 새로 고르지 마라. 기존 변수를 쓴다.

### 패턴 B: 글씨만 하드코딩하고 다크 오버라이드 없음
- `AdminProductCatalog.css` — `.product-form-header h3`(`#2b2420`), `.product-fee-col strong`,
  `.form-section label`(`#5a4b41`), `.form-section h4`(`#8a4822`), `.product-spec-chip`
- `AdminDeveloperConsole.css` — `.admin-shell .dev-console-shell span, div { color:#1c2a22 }`
  **특이도 (0,2,1) 이라 아래의 다크 오버라이드를 전부 이긴다.** 이게 개발자 콘솔 전체를 먹통으로 만든다.

**고치는 법: 하드코딩 글씨색을 `var(--admin-text-main)` / `var(--admin-text-muted)` 로 바꾼다.**

### 패턴 C: 라이트 테마용이 아닌 값을 라이트에 고정
- `AdminDashboard.css` — `.admin-dashboard-shell { color:#f0fdf4 }`
  거의 흰 글씨를 고정해 놔서 **라이트 테마에서 흰 바탕에 흰 글씨**다(1.03).
  `.admin-panel-title h2` 도 같이 무너진다.

**고치는 법: `var(--admin-text-main)` 으로.**

### 패턴 D: 글씨용 토큰을 배경으로 씀
`--admin-accent-text` 는 **글씨용** 토큰이라 다크·그린에서 밝은 민트(`#6ee7b7`)가 된다.
이걸 버튼 **배경**으로 쓰고 그 위에 `#fff` 글씨를 올린 곳이 CSS 8곳 + TSX 인라인 17곳(총 25곳).
다크/그린에서 대비 **1.52** — 형광 민트에 흰 글씨다.

**고치는 법: 배경을 `var(--admin-accent)` 로 바꾼다.** 그래도 흰 글씨 기준 2.54 라 부족하니
**글씨색을 `#fff` 대신 `var(--admin-on-accent)` 로 하고, `AdminShell.css` 에 그 변수를 추가한다**
(라이트/다크/그린 각각에서 `--admin-accent` 배경 위 4.5:1 을 넘는 값으로).
값은 네가 계산해서 정하고, **REPORT 에 3테마 각각의 실측 대비를 적어라.**

TSX 인라인 17곳은 `owns` 에 없는 파일이 대부분이다.
**`owns` 밖 파일은 고치지 마라.** 대신 `AdminShell.css` 에 공용 클래스
(`.admin-chip-accent` 같은 것)를 만들어 두고, **REPORT 에 "이 17곳은 다음 배치에서
이 클래스로 교체" 라고 파일:줄 목록을 남겨라.**

### 패턴 E: 배경 토큰을 글씨색에 씀
- `AdminCallCenter.tsx` — 인라인 배너에 `color: "var(--admin-bg)"`.
  **배경색 토큰을 글씨색 자리에 썼다.** 3테마 전부 안 보인다(1.11 / 1.33 / 1.31).

**고치는 법: `var(--admin-text-main)` 으로.** 이 파일은 `owns` 안이다.

### 그 외 (3.0~4.5, 고칠 수 있으면 고치고 아니면 베이스라인)
`AdminButtons.css` 의 `.admin-btn-approve` 계열은 `background: var(--admin-success, #059669); color:#fff`
인데 다크/그린에서 `--admin-success` 가 밝은 `#34d399` 로 뒤집혀 **1.92** 가 된다.
→ **3.0 미만이므로 반드시 고쳐라.** 패턴 D 와 같은 방식(`--admin-on-accent` 계열)으로.

---

## 절대 하지 마라

- **디자인을 바꾸지 마라.** 색상 팔레트를 새로 만들지 말고 **기존 CSS 변수로 치환**하는 것이 원칙이다.
  새 변수는 `--admin-on-accent` 하나만 허용한다.
- **`owns` 밖 파일을 고치지 마라.** 특히 TSX 인라인 17곳.
- **레이아웃·간격·폰트 크기를 건드리지 마라.** 이 배치는 **색만** 다룬다.
- 사이드바(`.admin-shell-sidebar`)는 3테마 공통 고정 배경이고 이미 전부 통과한다(8.18~14.18).
  **손대지 마라.**
- **게이트 임계값을 낮춰서 통과시키지 마라.** 못 고치는 것은 베이스라인에 넣고 REPORT 에 적는다.
  단 3.0 미만은 베이스라인 금지.
- 200줄 상한. 게이트 스크립트가 길어지면 `scripts/adminContrast/` 아래로 쪼개라
  (**이 배치가 새로 만드는 파일이므로 허용**).

## 완료 조건

1. `cd customer-home && npm run harness` **exit 0**
2. **게이트를 깨뜨린 실제 출력**을 REPORT 에 붙일 것(위 1-e)
3. **반드시 `git add -A && git commit` 까지 할 것.**
4. `customer-home/_prod_batches/REPORT_CL-T1.md` 에:
   - 게이트가 새로 검사하는 범위(파일 수, 규칙 수, skipped 수와 사유)
   - **고친 곳 전체 목록** — `file:규칙 | 테마 | 고치기 전 대비 → 고친 후 대비`
   - **베이스라인에 넣은 것 전체 목록**과 각각의 대비값(전부 3.0 이상이어야 함)
   - `--admin-on-accent` 의 3테마 값과 각각의 실측 대비
   - TSX 인라인 17곳의 file:line 목록 (다음 배치용)
   - `npm run harness` 실제 출력 마지막 10줄
