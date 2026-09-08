---
intent: 관리자 화면 묶음 보완(A1 테마 배치를 흡수) — (1) 흰 카드 안 글자가 흰색이라 안 보이고 라이트/다크 전환이 동작하지 않는다, (2) 워터마크가 개인정보 없는 화면에도 진하고 정작 흰 카드에서는 흰색이라 안 보인다, (3) 지점 목록이 가짜다, (4) 사이드바 검색창에 브라우저가 이메일을 자동 입력해 메뉴 전체가 사라진다, (5) 외부 API 키가 시스템 설정에 있다(개발자 센터로 가야 한다), (6) 야간 수신 동의를 없애고 마케팅 동의 하나로 통일(사장님 결정), (7) 서버 미구현 화면(재고·목표관리·보안알림)이 메뉴에 남아 "준비 중"만 보여준다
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
  - customer-home/client/src/components/admin/AdminBranchSelector.tsx
  - customer-home/client/src/components/admin/AdminNavAccordion.tsx
  - customer-home/client/src/components/admin/AdminIntegrationSettings.tsx
  - customer-home/client/src/pages/AdminSystem.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/pages/AdminSystem.css
  - customer-home/client/src/pages/AdminPartnerSiteSettings.css
  - customer-home/client/src/pages/AdminDeveloperConsole.tsx
  - customer-home/client/src/pages/AdminMarketingConsents.tsx
  - customer-home/client/src/pages/AdminPartnerMessages.tsx
  - customer-home/client/src/pages/adminPartner/MessageTemplateCard.tsx
  - customer-home/client/src/pages/adminPartner/MessageJobCard.tsx
  - customer-home/client/src/App.tsx
  - customer-home/client/src/components/home/ConsentAccordion.tsx
  - customer-home/client/src/hooks/useHomeDialogs.ts
  - customer-home/client/src/**/*.test.tsx
  - customer-home/server/routers/marketingConsents.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/server/**/*.test.ts
  - customer-home/shared/consultationCore.ts
  - customer-home/client/src/locales/*.json
  - _prod_batches/A3/**
verify: cd customer-home && node scripts/check-artifacts.mjs A3 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/A3/check_admin_ui.py
attempt: 2
prior_failure:
  - 하네스에 대비(contrast) 검사가 없어 "흰 배경에 흰 글씨"가 여러 배치를 통과했다. 실제 렌더 색을 재는 게이트를 넣는다
  - 1차는 게이트까지 만들었으나 **대비 위반 126건이 남은 채** agy가 검증 대기에서 멈췄고 REPORT.md도 없다. 미커밋 변경은 그대로 두고 **이어서** 위반을 0으로 만들어라. 커밋도 아직 없다
  - 1차 실측 분포(`_prod_batches/A3/gate_results.json`): 다크 80건·라이트 46건, 최소 비율 1.0. 최다 조합은 ① `rgb(240,253,244)` on `rgb(248,250,252)` 60건(거의 흰색 위 거의 흰색), ② `rgb(255,255,255)` on `rgb(246,247,245)` 10건, ③ 초록 계열 `rgb(5,150,105)`·`rgb(16,185,129)` on 밝은 배경 24건, ④ `rgb(138,100,76)` on `rgb(4,21,15)` 6건. 경로별로는 `/admin/partner-settings` 76건, `/admin/marketing-consents` 18건, `/admin/system` 18건
open:
  - none
---
# A3 — 관리자 묶음 보완 (A1 흡수)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. **전면 리디자인 금지** — 읽을 수 없는 것을 읽히게 만드는 최소 변경. 8개 로케일 실번역. 검증 포그라운드. 커밋 1개 `A3: 관리자 테마 근본 수정·워터마크·가짜 지점 제거·메뉴 검색·API 위치·야간 동의 제거·미구현 화면 정리`. REPORT는 명령 출력 원문 + 스크린샷 목록.

## 사실(클로드 확인, 파일:줄)
- `pages/AdminShell.css:2-10` `:root`에 다크 한 벌만 정의(`--admin-bg:#04150f`, `--admin-text-main:#f0fdf4`). `:12-18` `.admin-shell`이 조건 없이 그 색을 적용.
- `pages/AdminShell.tsx:36` `classList.toggle("admin-dark", darkMode)` — `admin-dark`를 쓰는 CSS 규칙이 0개. Tailwind는 `index.css:24`에서 `.dark`를 본다. `App.tsx:133-135` ThemeProvider는 라이트 고정·switchable 주석 처리.
- 글자 소실 지점: `AdminPartnerStyles.css:76-84, 94-98, 116-120, 122-131, 47-58, 150-157, 164-178`, `adminPartner/MessageJobCard.tsx:93-95`, `adminPartner/MessageTemplateCard.tsx:26,45`. 반대(어두운 배경에 어두운 글씨): `AdminPartnerStyles.css:23-28, 30-33, 15-21`.
- 흰 카드를 쓰면서 다크 대응이 없는 CSS 15개(owns에 나열).
- `PiiWatermark.css:32` `color: currentColor` → 흰 카드에서 안 보인다. `:33` `opacity:0.1`. `AdminShell.tsx:40`이 전 화면에 렌더.
- `components/admin/AdminBranchSelector.tsx:10-15` 가짜 지점 4개 하드코딩, `:38` `userBranchName || "강남 본점"`.
- `components/admin/AdminNavAccordion.tsx:129-136` 검색 입력에 자동완성 차단이 없어 브라우저가 이메일을 채우고 `:142` 필터가 전 메뉴를 지운다.
- `pages/AdminSystem.tsx`·`components/admin/AdminIntegrationSettings.tsx:22,41,67`에 외부 연동 키 입력이 있다. 개발자 센터는 `pages/AdminDeveloperConsole.tsx:63`.
- 야간 동의: `shared/consultationCore.ts:113` `nightConsentAt`, `server/routers/marketingConsents.ts:69`(night 필터)·`:88`(nightConsent 응답), 양쪽 앱 동의 UI.
- 미구현 화면: `pages/AdminInventoryScm.tsx:29`, `pages/AdminPlannerMbo.tsx:29`(서버가 `not_implemented` throw), `components/admin/SecurityAlerts.tsx:32,38`.

## 할 일(순서대로)
### A. 테마 축 하나로
1. `AdminShell.css`: `--admin-*` 변수를 **라이트 값**으로 재정의하고(`--admin-bg:#f6f7f5`, `--admin-card:#ffffff`, `--admin-card-border:#e3e6e2`, `--admin-text-main:#1c2a22`, `--admin-text-muted:#5b6b60`), 기존 다크 값 전부를 `.admin-shell-dark` 아래로 옮긴다. 선언 위치는 `:root`가 아니라 `.admin-shell`·`.admin-shell-dark`.
2. `AdminShell.tsx:36`이 `documentElement`에 `dark` 클래스도 함께 토글하게 한다(`admin-dark` 유지 가능). 기본은 라이트, `localStorage["admin-theme"]` 키 유지.
3. 위 "글자 소실 지점" 전부에 색을 명시한다(본문 `var(--admin-text-main)`, 보조 `var(--admin-text-muted)`). `textarea`·버튼은 `color:inherit`이 기본이라 반드시 명시. `.message-badge` 기본형에 배경·글자색 쌍 추가. `.partner-heading` 하드코딩 색을 변수로 교체. `MessageTemplateCard.tsx:26,45`·`MessageJobCard.tsx:93-95` 인라인 style에 `color: "var(--admin-text-main)"` 추가(다른 값 건드리지 말 것).
4. 나머지 14개 CSS는 **카드 컨테이너 단위**로 `color: var(--admin-text-main)` 추가 + `.admin-shell-dark` 대응 추가.

### B. 워터마크
5. `PiiWatermark.css:32`를 `color: var(--admin-text-main)`으로. `PiiWatermark.tsx`에 `intensity`(`"pii" | "ambient"`, 기본 `"ambient"`) 추가 — ambient 0.025, pii 0.1. `AdminShell.tsx:40`은 ambient, 고객 정보가 보이는 화면(마케팅 수신 동의자, 상담 고객 DB, 리드 상세)은 pii. **제거 금지.**

### C. 가짜 지점
6. `AdminBranchSelector.tsx`의 하드코딩 배열·`"강남 본점"` 폴백을 삭제한다. 지점 데이터 원천이 코드에 이미 있으면(먼저 `server/routers`·`server/db` grep) 그것을 쓰고, **없으면 새로 만들지 말고** 선택지를 `전체 지점 통합` 하나만 두고 "지점 데이터가 등록되지 않았습니다" 안내를 표시한다. 어떤 지점 이름도 코드에 적지 말 것.

### D. 사이드바 검색
7. `AdminNavAccordion.tsx` 검색 입력에 `autoComplete="off"`, `name="admin-menu-filter"`, `type="search"`, `data-1p-ignore`, `data-lpignore="true"`, `spellCheck={false}` 추가. 검색 결과 0개면 빈 화면 대신 "검색 결과가 없습니다. 검색어를 지우면 전체 메뉴가 보입니다." + `검색 지우기` 버튼. 검색어에 `@`가 있으면 필터를 적용하지 않고 안내만 띄운다.

### E. API 키 위치
8. 시스템 설정(`AdminSystem.tsx`)과 `AdminIntegrationSettings.tsx`의 외부 연동 키 입력 UI를 **개발자 센터(`AdminDeveloperConsole.tsx`)로 이동**한다. 시스템 설정 자리에는 "외부 API·연동 키는 개발자 기능 제어 센터에서 관리합니다" 안내 + 링크만(권한 없으면 안내만). 서버 라우터·저장 위치는 바꾸지 말 것. 키 마스킹 유지.

### F. 야간 동의 제거(사장님 결정 2026-09-08)
9. 고객앱 동의 UI(`components/home/ConsentAccordion.tsx`, `hooks/useHomeDialogs.ts`)에서 야간 수신 동의 항목을 제거하고 마케팅 동의만 남긴다. 8개 로케일에서 야간 관련 문구 제거.
10. 관리자 마케팅 수신 동의자 화면: `야간 동의` 열을 삭제하고 `마케팅 수신 동의` 열(값 `동의`/`미동의`, X·O 기호 금지)을 둔다. 표 상단에 "이 목록은 마케팅 수신에 동의한 고객만 표시됩니다" 안내 한 줄. `night` 필터 칩 제거.
11. 서버: `marketingConsents.ts`의 `night` 입력·응답 필드를 제거한다. **기존 데이터의 `nightConsentAt` 필드는 지우지 말 것**(과거 기록 보존). `shared/consultationCore.ts:113`은 더 이상 새 값을 쓰지 않도록 입력에서 제거하되, 저장 스키마 호환을 깨지 말 것.

### G. 미구현 화면 정리
12. 서버가 `not_implemented`를 던지는 화면(재고·목표관리)은 **사이드바에서 숨기고 라우트도 내린다**(`App.tsx`에서 제거). 코드는 지우지 말고 라우트 등록만 해제한다. `SecurityAlerts` 위젯은 렌더하지 않는다. 각 조치를 REPORT에 목록으로.

### H. 2차에서 반드시 할 것(1차 잔여)
13. `gate_results.json`의 위반 126건을 **경로별로** 처리한다. `/admin/partner-settings`(76건)가 가장 크다 — 이 화면의 CSS가 아직 흰 글씨를 상속하고 있으니 A절 3·4번을 그 화면까지 적용하라. `AdminPartnerSiteSettings` 관련 CSS·인라인 style이 owns에 없으면 **중단하고 보고**하라(임의로 범위를 넓히지 말 것).
14. 위반 유형별 처방:
   - `rgb(240,253,244)`·`rgb(255,255,255)` 계열이 밝은 배경 위에 있는 것 → 본문색을 `var(--admin-text-main)`으로 교체(가장 많은 60+10건).
   - 초록 계열(`#059669`·`#10b981`)이 밝은 배경 위 → 라이트 테마에서는 더 어두운 초록(예: `#047857`)을 쓰도록 변수 하나(`--admin-accent-text`)를 만들어 교체. 브랜드 초록 자체를 바꾸지 말고 **텍스트용 변수만** 추가한다.
   - `rgb(138,100,76)` on 어두운 배경 → 다크 테마용 밝은 값으로 교체.
   - 빨강(`#dc2626`) on `#fef2f2` → 더 어두운 빨강(`#b91c1c`).
15. `REPORT.md`를 반드시 작성한다(1차에 없었다). 위반 126 → 0 전후 수치, 게이트 8종 결과, 스크린샷 목록을 명령 출력 원문과 함께.
16. **알려진 무관 실패**: `server/clientErrorRoute.test.ts`의 "returns 204" 케이스가 429를 받아 실패한다. 이는 A3와 무관하며 워크트리에서도 재현된다(레이트리밋 상태가 실행 간 누적). **이 테스트를 고치거나 건드리지 말 것.** REPORT에 "무관 실패 1건"으로만 적어라.

## 게이트 `_prod_batches/A3/check_admin_ui.py`
vite preview + Playwright chrome. 인증은 `_prod_batches/C1/take_screenshots.py`의 tRPC 목 방식 재사용. 경로 `/admin`, `/admin/partner-messages`, `/admin/partner-settings`, `/admin/marketing-consents`, `/admin/system`, `/admin/developer-console`(존재하는 것만). 뷰포트 **375×812(주력)** 과 1440×900, 테마 라이트·다크.
- (a) 대비: 보이는 텍스트 리프 요소 전부의 실제 전경/배경 색으로 WCAG 대비비를 계산(배경은 조상에서 불투명 배경 탐색). 일반 4.5:1, 큰 글씨 3:1 미만이 **0개**. 위반 목록을 `gate_results.json`에.
- (b) 테마 전환: 라이트에서 셸 배경 상대휘도 ≥ 0.5, 다크에서 ≤ 0.2.
- (c) 워터마크: `/admin` opacity ≤ 0.03, 마케팅 수신 동의자 화면 ≥ 0.08, 두 경우 모두 DOM에 존재.
- (d) 가짜 지점명 4종(`강남 본점`·`분당 지점`·`수원 지점`·`부산 지점`) 화면 텍스트 0건.
- (e) 사이드바: 검색창에 `admin@example.com`을 입력해도 메뉴 그룹이 0개가 되지 않고 안내 문구가 보인다. 입력의 `autocomplete` 속성이 `off`.
- (f) 시스템 설정 화면에 API 키 입력(`input[type=password]`·`sk-` 플레이스홀더) 0개, 개발자 센터에는 존재.
- (g) 마케팅 수신 동의자 표에 `야간` 문구 0건, `마케팅 수신 동의` 열 머리글 존재.
- (h) 사이드바에 `재고`·`목표관리`(MBO) 메뉴 0건.
- 콘솔 error 0. 스크린샷 24장 이상 `_prod_batches/A3/shots/`, 컨택트 시트 `contact_admin.png`.

## 0단계 — 산출물 명세 등록
아래 `A3` 키를 `_prod_batches/ARTIFACTS.json`에 **그대로** 추가한다(다른 키 유지, BOM 없이 indent 2). 값 완화·삭제 금지. 통과가 어려우면 명세를 고치지 말고 REPORT에 사유를 적고 중단한다.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"A3": {
  "files": ["_prod_batches/A3/REPORT.md", "_prod_batches/A3/check_admin_ui.py", "_prod_batches/A3/gate_results.json", "_prod_batches/A3/contact_admin.png"],
  "grep": [["customer-home/client/src/pages/AdminShell.css", "admin-shell-dark"],
           ["customer-home/client/src/pages/AdminShell.tsx", "\"dark\""],
           ["customer-home/client/src/components/admin/PiiWatermark.tsx", "intensity"],
           ["customer-home/client/src/components/admin/PiiWatermark.css", "^(?![^]*color: currentColor)[^]*$"],
           ["customer-home/client/src/components/admin/AdminBranchSelector.tsx", "^(?![^]*강남 본점)[^]*$"],
           ["customer-home/client/src/components/admin/AdminNavAccordion.tsx", "autoComplete=\"off\""],
           ["customer-home/client/src/pages/AdminMarketingConsents.tsx", "^(?![^]*야간)[^]*$"],
           ["customer-home/client/src/pages/AdminPartnerStyles.css", "--admin-text-main"]],
  "wired": [], "absent": ["_prod_batches/A3/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/A3/shots", 24]]
}
```

## 금지·허용
- 레이아웃·간격·폰트 크기 변경 금지(색과 테마 축만). 단 대비를 위한 색조 조정은 허용.
- 카드 배경을 어둡게 바꿔 회피하지 말 것. 글자색을 명시해 해결한다.
- 워터마크 제거 금지. 개인정보 화면 농도 축소 금지.
- 미구현 화면의 **코드 삭제 금지**(라우트·메뉴 등록만 해제).
- 대비 게이트 위반을 요소 숨김·텍스트 삭제로 통과시키지 말 것.
