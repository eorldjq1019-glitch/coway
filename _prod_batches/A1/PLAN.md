---
intent: **관리자 화면 글자가 안 보인다** — 사장님이 여러 화면에서 확인(/admin/partner-messages, /admin/partner-settings). 원인은 하나다: `pages/AdminShell.css:12-18`이 `.admin-shell`에 `color:#f0fdf4`(흰색)를 무조건 적용하는데, 페이지 CSS는 흰 카드(`background:#fff`)를 쓰고 카드 안 텍스트 상당수가 색을 명시하지 않아 **흰 배경에 흰 글씨**가 된다. 반대로 카드 밖 제목은 `color:#1a1a1a`라 어두운 배경에 묻힌다. 또 테마 토글이 Tailwind가 보는 `.dark`가 아니라 `admin-dark`를 토글해 `dark:` 변형이 하나도 발동하지 않는다
risk: high
owns:
  - customer-home/client/src/pages/AdminShell.css
  - customer-home/client/src/pages/AdminShell.tsx
  - customer-home/client/src/pages/AdminPartnerStyles.css
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - customer-home/client/src/pages/AdminUserApproval.css
  - customer-home/client/src/pages/AdminMarketingConsents.css
  - customer-home/client/src/pages/AdminAssetsGallery.css
  - customer-home/client/src/pages/AdminReferralPerformance.css
  - customer-home/client/src/pages/AdminDeveloperConsole.css
  - customer-home/client/src/components/admin/AdminBulkTagManager.css
  - customer-home/client/src/components/admin/AdminManualLeadModal.css
  - customer-home/client/src/components/admin/AdminHandoverNotes.css
  - customer-home/client/src/components/admin/AdminAgentRadarBoard.css
  - customer-home/client/src/components/admin/AdminDashboardLiveFeed.css
  - customer-home/client/src/components/admin/AdminLeadTimeline.css
  - customer-home/client/src/components/admin/AgentGoalTracker.css
  - customer-home/client/src/components/admin/AgentStatusBar.css
  - customer-home/client/src/components/admin/PiiWatermark.tsx
  - customer-home/client/src/components/admin/PiiWatermark.css
  - customer-home/client/src/components/admin/PiiWatermark.test.tsx
  - customer-home/client/src/pages/adminPartner/MessageTemplateCard.tsx
  - customer-home/client/src/pages/adminPartner/MessageJobCard.tsx
  - customer-home/client/src/pages/AdminPartnerMessages.tsx
  - customer-home/client/src/**/*.test.tsx
  - _prod_batches/A1/**
verify: cd customer-home && node scripts/check-artifacts.mjs A1 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/A1/check_admin_ui.py
attempt: 1
prior_failure:
  - 하네스에 대비(contrast) 검사가 없어 "흰 배경에 흰 글씨"가 여러 배치를 통과했다. 이번에 실제 렌더 색을 재는 게이트를 넣는다
open:
  - none
---
# A1 — 관리자 대비·테마 근본 수정 + 워터마크 가시성

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. **전면 리디자인 금지** — 읽을 수 없는 것을 읽히게 만드는 최소 변경. 검증 포그라운드. 커밋 1개 `A1: 관리자 테마 근본 수정(라이트/다크 분리·상속 색 정리) + 워터마크 가시성`. REPORT는 명령 출력 원문 + 스크린샷 목록.

## 사실(클로드 확인, 파일:줄)
- `pages/AdminShell.css:2-10` `:root`에 `--admin-bg:#04150f`, `--admin-text-main:#f0fdf4` 등 **다크 한 벌만** 정의. 라이트 대응 없음.
- `pages/AdminShell.css:12-18` `.admin-shell{background:var(--admin-bg); color:var(--admin-text-main)}` 무조건 적용. `:112-116` `.admin-shell-main`도 동일 배경.
- `pages/AdminShell.tsx:36` `classList.toggle("admin-dark", darkMode)` — 그런데 `admin-dark`를 쓰는 CSS 규칙이 **0개**. Tailwind는 `index.css:24` `@custom-variant dark (&:is(.dark *))`로 `.dark`를 본다. `App.tsx:133-135` ThemeProvider는 `defaultTheme="light"`로 고정되고 switchable이 주석 처리돼 있다.
- 흰 카드 + 색 미지정으로 **텍스트가 소실되는 곳**: `AdminPartnerStyles.css:76-84`(`.partner-section`), `:94-98`(`.partner-section-heading h2`), `:116-120`(`.template-card-header`), `:122-131`(`.template-card textarea`), `:47-58`(`.partner-btn-outline`), `:150-157`(`.message-badge` 기본형), `:164-178`(`.metric-card`), `pages/adminPartner/MessageJobCard.tsx:93-95`(인라인 style에 색 없음), `pages/adminPartner/MessageTemplateCard.tsx:26,45`(동일).
- 반대 케이스(어두운 배경에 어두운 글씨): `AdminPartnerStyles.css:23-28`(`.partner-heading h1{color:#1a1a1a}`), `:30-33`(`span{color:#666}`), `:15-21`(`p{color:#8a644c}`).
- 흰 카드를 정의하면서 `.admin-shell-dark` 대응이 없는 CSS 15개: `AdminPartnerStyles`, `AdminPartnerLeads`, `AdminUserApproval`, `AdminMarketingConsents`, `AdminAssetsGallery`, `AdminReferralPerformance`, `AdminDeveloperConsole`, `AdminBulkTagManager`, `AdminManualLeadModal`, `AdminHandoverNotes`, `AdminAgentRadarBoard`, `AdminDashboardLiveFeed`, `AdminLeadTimeline`, `AgentGoalTracker`, `AgentStatusBar`.
- `PiiWatermark.css:32` `color: currentColor` → 셸의 흰색을 상속. **흰 카드 위에서는 워터마크가 사실상 안 보인다**(고객 정보가 실제로 표시되는 영역에서 무효). `:33` `opacity:0.1`, `PiiWatermark.tsx:40`에서 `pages/AdminShell.tsx:40`이 전 화면에 렌더.

## 할 일(순서대로)
1. **테마 축을 하나로**: `AdminShell.css`
   - `:root`(`:2-10`)의 `--admin-*`를 **라이트 값**으로 바꾼다: `--admin-bg:#f6f7f5`, `--admin-card:#ffffff`, `--admin-card-border:#e3e6e2`, `--admin-text-main:#1c2a22`, `--admin-text-muted:#5b6b60`, `--admin-accent`·`--admin-accent-glow`는 기존 색조 유지(대비 기준을 만족하는 값으로).
   - 기존 다크 값 전부를 `.admin-shell-dark` 셀렉터(또는 `:root.admin-dark`) 아래로 옮긴다. 즉 **다크는 옵트인**이 된다.
   - `:root` 오염 방지: `--admin-*` 선언을 `:root`가 아니라 `.admin-shell`·`.admin-shell-dark`에 둔다.
2. **토글 통일**: `AdminShell.tsx:36`이 `documentElement`에 `dark` 클래스도 함께 토글하도록 한다(`admin-dark`는 유지해도 됨). 이렇게 해야 `dark:` 변형이 살아난다. `localStorage["admin-theme"]` 키·기본값은 유지하되 **기본은 라이트**.
3. **상속 색 정리**(핵심): 위 "사실"에 나열한 소실 지점 전부에 색을 명시한다.
   - 카드 안 텍스트는 `color: var(--admin-text-main)`, 보조 텍스트는 `var(--admin-text-muted)`.
   - `.template-card textarea`, `.partner-btn-outline`에 `color: var(--admin-text-main)` 명시(폼 요소는 `color:inherit`이 기본이라 반드시 필요).
   - `.message-badge` 기본형에 배경·글자색 쌍을 준다(`draft`·`cancelled`도 보이게).
   - `.partner-heading h1/span/p`의 하드코딩 색(`#1a1a1a`·`#666`·`#8a644c`)을 변수로 교체.
   - `MessageTemplateCard.tsx:26,45`, `MessageJobCard.tsx:93-95`의 인라인 style에 `color: "var(--admin-text-main)"`을 추가(다른 스타일 값은 건드리지 말 것).
4. **나머지 14개 CSS**: 흰 카드를 정의한 규칙마다 같은 블록에 `color: var(--admin-text-main)`을 추가하고, `.admin-shell-dark` 아래 다크 대응(카드 배경·테두리·글자)을 추가한다. 개별 요소를 일일이 손대지 말고 **카드 컨테이너 단위**로 처리한다.
5. **워터마크 가시성**: `PiiWatermark.css:32` `color: currentColor`를 `color: var(--admin-text-main)`으로 바꾸고, `mix-blend-mode: difference`는 쓰지 말 것(성능·가독성). `PiiWatermark.tsx`에 `intensity` 프로퍼티(`"pii" | "ambient"`, 기본 `"ambient"`) 추가 — `ambient` 0.025, `pii` 0.1. `AdminShell.tsx:40`의 전역 인스턴스는 `ambient`, `AdminLeadDetailDrawer.tsx`(owns 밖이면 손대지 말고 REPORT에 적어라)와 고객 정보 표가 있는 화면은 `pii`. **워터마크 제거 금지.**
6. **게이트** `_prod_batches/A1/check_admin_ui.py`: vite preview + Playwright chrome. 인증은 `_prod_batches/C1/take_screenshots.py`의 방식(tRPC `auth.me`·`admin.me` 목 + `getIdToken` 스텁)을 재사용한다. 경로 `/admin`, `/admin/partner-messages`, `/admin/partner-settings`, `/admin/marketing-consents`, `/admin/approvals`(존재하는 것만), 뷰포트 1440×900·375×812, 테마 라이트·다크 두 상태:
   - (a) **대비 측정**: 보이는 텍스트 리프 요소 전부의 전경/배경 색을 실제로 계산해 WCAG 대비비를 구한다(배경은 조상을 거슬러 불투명 배경을 찾는다). 일반 텍스트 4.5:1, 큰 텍스트(18.66px 이상 또는 24px) 3:1 미만이 **0개**여야 한다. 위반 목록(선택자·텍스트 앞 30자·비율·전경·배경)을 `gate_results.json`에.
   - (b) 라이트에서 `.admin-shell` 배경이 밝은 색(상대휘도 ≥ 0.5), 다크에서 어두운 색(≤ 0.2)임을 확인 — 토글이 실제로 동작하는지.
   - (c) 워터마크: `/admin` 기본 화면 opacity ≤ 0.03, 고객 정보 화면 ≥ 0.08, 두 경우 모두 요소가 DOM에 존재.
   - (d) 콘솔 error 0.
   - 스크린샷 20장 이상 `_prod_batches/A1/shots/`(경로×뷰포트×테마), 컨택트 시트 `contact_admin.png`.
7. **하네스 게이트는 이번 배치에서 만들지 않는다**(다음 배치 A3에서 정적 규칙으로 추가). 대신 6번 게이트를 `verify`에 넣어 이번 배치가 스스로를 검증하게 한다.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"A1": {
  "files": ["_prod_batches/A1/REPORT.md", "_prod_batches/A1/check_admin_ui.py", "_prod_batches/A1/gate_results.json", "_prod_batches/A1/contact_admin.png"],
  "grep": [["customer-home/client/src/pages/AdminShell.css", "admin-shell-dark"],
           ["customer-home/client/src/pages/AdminShell.tsx", "\"dark\""],
           ["customer-home/client/src/components/admin/PiiWatermark.tsx", "intensity"],
           ["customer-home/client/src/components/admin/PiiWatermark.css", "^(?![^]*color: currentColor)[^]*$"],
           ["customer-home/client/src/pages/AdminPartnerStyles.css", "--admin-text-main"]],
  "wired": [], "absent": ["_prod_batches/A1/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/A1/shots", 20]]
}
```

## 금지·허용
- 레이아웃·간격·폰트 크기 변경 금지. **색과 테마 축만** 고친다. 단 대비를 맞추기 위한 색조 조정은 허용.
- 카드 배경을 어둡게 바꿔 문제를 회피하지 말 것(라이트 테마에서는 흰 카드가 맞다). 글자색을 명시하는 방향으로 고친다.
- `index.css`의 전역 변수(`--background` 등)는 건드리지 말 것.
- 대비 게이트에서 위반이 남으면 그 요소를 숨기거나 텍스트를 지워서 통과시키지 말 것. 색을 고쳐서 통과시켜라.
