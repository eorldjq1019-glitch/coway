# 관리자 페이지 전체 폰트를 COBIL-ONE의 ChosunGu로 교체

## 배경
사용자가 코빌원(COBIL-ONE)에서 쓰는 폰트로 코웨이 관리자 페이지 폰트를 전부
바꾸고 싶다고 요청. 확인 결과 코빌원의 `MY-DB` 프로젝트
(`C:\Users\cs376\안티그래비티\코빌원\MY-DB`)가 쓰는 폰트는 **ChosunGu**
(`next/font/local`로 로드, `MY-DB/tailwind.config.js` 11~12번째 줄
`fontFamily: { sans: ['var(--font-chosungu)', 'Inter', 'sans-serif'] }`로
Tailwind의 기본 `font-sans`를 이 폰트로 지정해 앱 전반의 기본 UI 폰트로 씀).
원본 파일: `C:\Users\cs376\안티그래비티\코빌원\MY-DB\public\fonts\ChosunGu\ChosunGu.ttf`

코웨이 관리자 UI는 두 가지 폰트 지정 방식이 섞여 있다:
1. **CSS 변수 방식** — `client/src/pages/AdminShell.css`,
   `AdminSceneEditor.css`, `AdminDashboard.css`의 각 페이지 최상위 컨테이너
   (`.admin-shell`, `.admin-editor-shell`, `.admin-dashboard-shell`)가
   `font-family: var(--font-sans, ui-sans-serif, sans-serif)`로 되어 있는데
   `--font-sans` 변수가 지금 어디서도 정의돼 있지 않아 항상 폴백
   (`ui-sans-serif`)로 렌더링되고 있었다. `--font-sans`는 코웨이 프로젝트
   전체에서 오직 이 관리자 최상위 컨테이너 3곳에서만 쓰인다(grep으로 확인 —
   고객용 투어 화면(`Home.tsx` 등)은 이 변수를 전혀 참조하지 않고 자체
   `"Plus Jakarta Sans", "Noto Sans KR"`를 직접 하드코딩하므로 영향 없음).
2. **하드코딩 Georgia 헤딩** — 아래 13개 관리자 CSS 파일에 총 17곳(일부
   파일은 헤딩이 여러 개라 한 파일에 2~3곳)
   `Georgia,serif` 또는 `Georgia, serif`가 h1/h2/통계 숫자 등에 하드코딩돼
   있다(모두 한 줄로 압축된 CSS이므로 파일당 매치가 1로 잡히지만 실제
   토큰 수는 다름):
   `AdminAuditLog.css`, `AdminBulkEditPanel.css`, `AdminAuth.css`,
   `AdminEnterpriseCenter.css`, `AdminOperationsMonitor.css`,
   `AdminImageEditor.css`, `AdminCustomers.css`, `AdminGrowthStudio.css`,
   `AdminDashboard.css`, `AdminProductCatalog.css`, `AdminSceneEditor.css`(3곳),
   `AdminTagManager.css`, `AdminUserApproval.css`(3곳)

사용자가 "헤딩 Georgia도 모두 ChosunGu로 교체"를 명시적으로 선택함 — 즉 기본
UI 폰트뿐 아니라 이 Georgia 헤딩들도 전부 ChosunGu로 바꾼다.

## 작업

### 1. 폰트 파일 복사
`C:\Users\cs376\안티그래비티\코빌원\MY-DB\public\fonts\ChosunGu\ChosunGu.ttf`를
`customer-home/client/public/fonts/ChosunGu/ChosunGu.ttf`로 복사(바이너리
그대로, 변환 없이).

### 2. `@font-face` 선언 추가 (`client/src/index.css`, 최상단 `@import` 구문들
바로 다음 줄)
```css
@font-face {
  font-family: 'ChosunGu';
  src: url('/fonts/ChosunGu/ChosunGu.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}
```

### 3. `--font-sans` 변수 정의 (`client/src/index.css`, `@layer base` 블록 안,
기존 `body { ... font-family: "Plus Jakarta Sans", ... }` 규칙이 있는 그
`@layer base {}` 블록 맨 앞에 `:root { --font-sans: 'ChosunGu', ui-sans-serif,
sans-serif; }`를 추가)
이렇게 하면 `.admin-shell`/`.admin-editor-shell`/`.admin-dashboard-shell`이
자동으로 ChosunGu를 쓰게 된다. **`body`의 기존
`font-family: "Plus Jakarta Sans", "Noto Sans KR", sans-serif;`는 절대 건드리지
말 것** — 이건 고객용 투어 화면 전용이고 이번 요청 범위(관리자 페이지)가
아니다.

### 4. Georgia 헤딩 13개 파일 전부 교체
아래 13개 파일 각각에서, 파일 안의 **모든** `Georgia,serif` 및
`Georgia, serif` 문자열(공백 유무 두 형태 다) 출현을 전부
`'ChosunGu',Georgia,serif`로 바꿀 것(기존 `font: 600 23px Georgia,serif` 같은
축약 선언의 `Georgia,serif` 부분만 그 자리에서 `'ChosunGu',Georgia,serif`로
치환 — 폰트 크기/굵기 등 나머지 값은 그대로 유지, Georgia는 ChosunGu 로드
실패 시 폴백으로 남겨둠):
- `client/src/pages/AdminAuditLog.css`
- `client/src/pages/AdminBulkEditPanel.css`
- `client/src/pages/AdminAuth.css`
- `client/src/pages/AdminEnterpriseCenter.css`
- `client/src/pages/AdminOperationsMonitor.css`
- `client/src/pages/AdminImageEditor.css`
- `client/src/pages/AdminCustomers.css`
- `client/src/pages/AdminGrowthStudio.css`
- `client/src/pages/AdminDashboard.css`
- `client/src/pages/AdminProductCatalog.css`
- `client/src/pages/AdminSceneEditor.css` (이 파일엔 3곳 있으므로 3곳 다 확인)
- `client/src/pages/AdminTagManager.css`
- `client/src/pages/AdminUserApproval.css` (이 파일도 3곳 있으므로 3곳 다 확인)

작업 완료 후 `grep -rn "Georgia" customer-home/client/src/pages/Admin*.css`로
남은 `Georgia`가 전부 `'ChosunGu',Georgia,serif` 형태(ChosunGu가 앞에 붙은
채)로만 존재하는지, 즉 `Georgia`가 첫 번째 폰트로 단독으로 남은 곳이 없는지
확인할 것.

## 범위 밖 (건드리지 말 것)
- 고객용 투어 화면(`Home.tsx` 및 관련 컴포넌트/CSS)의 폰트는 이번 요청
  대상이 아님 — `"Plus Jakarta Sans"`/`"Noto Serif KR"` 그대로 유지.
- `AdminPartnerStyles.css`는 grep 결과 Georgia가 없었으므로(이미 다른 폰트
  체계) 손대지 말 것 — 혹시 자체적으로 다른 하드코딩 폰트가 있다면 이번
  작업 범위에 포함하지 말고 그대로 둘 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 관리자 페이지 여러 곳(`/admin`, `/admin/scenes`,
  `/admin/dashboard` 등 최소 3곳)을 열어서 폰트가 실제로 바뀌어 렌더링되는지
  (개발자 도구 Computed 탭에서 `font-family`가 ChosunGu로 잡히는지) 확인,
  고객용 화면(`/`)은 폰트가 그대로인지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
