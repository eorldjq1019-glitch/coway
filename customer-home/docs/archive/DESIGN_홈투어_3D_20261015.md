# Coway Customer-Home 디자인 시스템 (Design Tokens & Specification)

> 원본: 고객용 홈투어 쇼룸 및 관리자(Admin) 콘솔 실제 구현 코드 (`client/src/index.css`, `client/src/pages/AdminShell.css` 등).
> 적용 대상: 코웨이 고객용 렌탈 홈투어 쇼룸 및 지점 관리자 콘솔 (`customer-home`)
> 화면군 구성: 2개의 독립된 디자인 토큰 체계 — (A) 지점 관리자 콘솔 테마 (그린 3모드), (B) 고객용 홈투어 테마 (웜 에디토리얼 & 페이퍼 텍스처).

---

## 1. Tokens (디자인 토큰)

### 1.A 관리자(Admin) 테마 (`client/src/pages/AdminShell.css`)
3가지 모드: 라이트(기본) / 다크(뉴트럴) / 다크(에메랄드, `.admin-shell.admin-shell-green` 및 `.admin-shell-dark` 변형). 공통 accent는 그린 계열 `#10b981`.

#### 1.A.1 라이트 모드 (기본)
- **배경 / 카드 / 보더**:
  - `--admin-bg`: `#f6f7f5`
  - `--admin-card`: `#ffffff`
  - `--admin-card-border`: `#e3e6e2`
- **악센트 (Accent)**:
  - `--admin-accent`: `#10b981`
  - `--admin-accent-glow`: `rgba(16, 185, 129, 0.2)`
  - `--admin-accent-text`: `#047857` (white bg에서 7.0:1, #f6f7f5에서 6.6:1, WCAG AA ✓)
  - `--admin-on-accent`: `#071f18` (accent 배경 위 고대비 텍스트, 6.80:1 on #10b981)
- **텍스트 (Text)**:
  - `--admin-text-main`: `#1c2a22`
  - `--admin-text-muted`: `#5b6b60`
- **상태 색상 (Status Colors)**:
  - Danger: `--admin-danger: #dc2626; --admin-danger-text: #b91c1c; --admin-danger-soft: #fef2f2; --admin-danger-border: #fecaca;`
  - Warning: `--admin-warning: #d97706; --admin-warning-text: #92400e; --admin-warning-soft: #fffbeb; --admin-warning-border: #fde68a;`
  - Success: `--admin-success: #059669; --admin-success-text: #047857; --admin-success-soft: #ecfdf5; --admin-success-border: #a7f3d0;`

#### 1.A.2 다크 모드 (뉴트럴, `.admin-shell.admin-shell-dark`)
초록기 없는 중성 검정(표·로그를 오래 볼 때 눈의 피로도 최소화).
- **배경 / 카드 / 보더**:
  - `--admin-bg`: `#0b0d0c`
  - `--admin-card`: `#171a19`
  - `--admin-card-border`: `rgba(255, 255, 255, 0.12)`
- **악센트 (Accent)**:
  - `--admin-accent`: `#10b981`
  - `--admin-accent-glow`: `rgba(16, 185, 129, 0.18)`
  - `--admin-accent-text`: `#6ee7b7` (#0b0d0c에서 10.6:1, WCAG AA ✓)
  - `--admin-on-accent`: `#0b0d0c` (7.69:1 on #10b981)
- **텍스트 (Text)**:
  - `--admin-text-main`: `#eceeed`
  - `--admin-text-muted`: `#a6adaa`
- **상태 색상 (Status Colors)**:
  - Danger: `--admin-danger: #f87171; --admin-danger-text: #fca5a5; --admin-danger-soft: rgba(248,113,113,0.12); --admin-danger-border: rgba(248,113,113,0.35);`
  - Warning: `--admin-warning: #fbbf24; --admin-warning-text: #fcd34d; --admin-warning-soft: rgba(251,191,36,0.12); --admin-warning-border: rgba(251,191,36,0.35);`
  - Success: `--admin-success: #34d399; --admin-success-text: #6ee7b7; --admin-success-soft: rgba(52,211,153,0.12); --admin-success-border: rgba(52,211,153,0.35);`

#### 1.A.3 다크 모드 (에메랄드/그린, `.admin-shell.admin-shell-green`)
브랜드 색을 살린 짙은 초록 톤.
- **배경 / 카드 / 보더**:
  - `--admin-bg`: `#04150f`
  - `--admin-card`: `#071f18`
  - `--admin-card-border`: `rgba(52, 211, 153, 0.12)`
- **악센트 (Accent)**:
  - `--admin-accent`: `#10b981`
  - `--admin-accent-glow`: `rgba(16, 185, 129, 0.2)`
  - `--admin-accent-text`: `#6ee7b7` (#04150f에서 9.5:1, WCAG AA ✓)
  - `--admin-on-accent`: `#04150f` (7.40:1 on #10b981)
- **텍스트 (Text)**:
  - `--admin-text-main`: `#f0fdf4`
  - `--admin-text-muted`: `#94a3b8`
- **상태 색상 (Status Colors)**:
  - Danger/Warning/Success는 다크 뉴트럴과 동일 토큰값 사용

#### 1.A.4 크기 / 라운드 / 폰트 스케일
- **크기 스케일**:
  - `--admin-fs-xs`: `11px` (최소 폰트 크기, minFontGuard 게이트 기준)
  - `--admin-fs-sm`: `12px`
  - `--admin-fs-md`: `13px`
  - `--admin-fs-lg`: `15px`
  - `--admin-fs-xl`: `20px`
- **라운드 스케일**:
  - `--admin-radius-sm`: `4px`
  - `--admin-radius`: `8px`
  - `--admin-radius-lg`: `12px`
  - `--admin-radius-pill`: `999px`
- **폰트**:
  - `font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif);` (AdminShell.css:20)
- **그림자 갭 (현재 없음 — 신규 화면 권장 제안)**:
  - 현재 관리자 코드베이스에는 통일된 `--admin-shadow-*` 토큰이 없다(각 컴포넌트가 인라인 `boxShadow`를 제각각 사용 중, 예: `AdminReferralSettlementCard.tsx`).
  - 권장 기본값 제안: `--admin-shadow-sm: 0 1px 2px rgba(0,0,0,0.06);`, `--admin-shadow-md: 0 4px 12px rgba(0,0,0,0.08);`
  - *비고: 상기 그림자 토큰은 현재 코드에 정의되어 있지 않은 **미채택 제안 상태**이며, 기구현된 토큰이 아님을 명시함.

---

### 1.B 고객용 홈투어(Customer Home Tour) 테마 (`client/src/index.css`)
컨셉 주석 원문: *"'문턱 너머의 하루': warm editorial architecture and paper texture. Threshold Amber(#D46F3A)는 임대 가능·선택된 렌탈 아이템에만 엄격히 예약."*

#### 1.B.1 라이트 모드 (기본)
- `--background`: `#ffffff`
- `--foreground`: `#111111`
- `--card`: `#ffffff`
- `--card-foreground`: `#111111`
- `--primary`: `#111111`
- `--primary-foreground`: `#ffffff`
- `--muted`: `#f4f4f4`
- `--muted-foreground`: `#6b6b6b`
- `--accent`: `#f0f0f0`
- `--accent-foreground`: `#111111`
- `--border`: `#e5e5e5`
- `--input`: `#e5e5e5`
- `--accent-orange`: `#ea580c` (코드 실값: `#ea580c`, 컨셉 의도값: `#D46F3A`. 상세 불일치는 아래 고지 참조)

#### 1.B.2 다크 모드
- `--background`: `#0a0a0a`
- `--foreground`: `#f5f5f5`
- `--card`: `#141414`
- `--card-foreground`: `#f5f5f5`
- `--primary`: `#ffffff`
- `--primary-foreground`: `#0a0a0a`
- `--muted`: `#171717`
- `--muted-foreground`: `#a3a3a3`
- `--accent`: `#1f1f1f`
- `--accent-foreground`: `#f5f5f5`
- `--border`: `#262626`
- `--input`: `#262626`
- `--accent-orange`: `#f97316`

#### 1.B.3 폰트 / 라운드 / 포커스 / 질감
- **폰트 (Typography)**:
  - UI 전체 본문: `Pretendard`, `'Plus Jakarta Sans'`, `ui-sans-serif, sans-serif` (`--font-sans`)
  - 한글 디스플레이 / 헤딩: `Gowun Batang` (세리프, `--font-serif`, 700 weight only)
  - 다국어 보조 (태국어): `Noto Serif Thai` (600 weight)
- **라운드 체계**:
  - `--radius-sm`: `6px`
  - `--radius-md`: `10px`
  - `--radius-lg`: `14px`
  - `--radius-full`: `999px`
  - `--radius`: `0.75rem` (12px)
- **포커스 링**:
  - `button:focus-visible, input:focus-visible { outline: 2px solid #d46f3a; outline-offset: 3px; }` (index.css:36)
- **종이 질감 (.paper-noise)**:
  - SVG fractalNoise 필터 기반 종이 질감 오버레이
  - `opacity: .15; mix-blend-mode: soft-light; pointer-events: none;`

#### 1.B.4 [Open 항목] Threshold Amber 색상 불일치 3종 고지 (정리 필요)
현재 코드베이스에는 Threshold Amber 관련하여 3가지 상이한 hex 값이 혼재되어 있습니다:
1. **코드 실값 토큰** (`client/src/index.css:23`): `--accent-orange: #ea580c;`
2. **컨셉 주석 원문 의도값** (`client/src/index.css:3`): `#D46F3A`
3. **포커스 링 및 CSS 인라인 실값** (`client/src/index.css:36`): `#d46f3a`
- *원칙*: 이번 배치는 현행 구현을 그대로 기록하는 문서화 배치이므로 값을 임의로 통일하지 않습니다. 1차 참조 기준은 코드 실값(`--accent-orange: #ea580c;`)을 따르며, 통일 작업은 별도의 배치(`open` 항목)로 처리합니다.

---

## 2. Components (핵심 컴포넌트 규격)

### 2.1 공통 개발 원칙 (전 화면 공통)
- **200줄 단일 책임 원칙 (200-Line Rule)**: 모든 신규 및 수정 컴포넌트, 유틸 파일은 200줄 이하를 엄격히 유지합니다. 초과 시 Custom Hook, 하위 컴포넌트로 분리합니다.
- **TypeScript Strict Mode & Anti-!**: Non-null assertion(`!`) 사용을 전면 금지하며, 옵셔널 체이닝(`?.`) 및 타입 가드를 통해 런타임 Null-Safety를 확보합니다.
- **i18n 다국어 자동 적용**: 신규 UI 컴포넌트 및 메시지는 다국어 키 체계(`public/locales/**`)를 즉시 적용합니다.
- **리소스 클린업**: 인터랙션 리스너 및 타이머 등록 시 `useEffect` unmount cleanup 함수를 필수로 작성합니다.

### 2.2 관리자(Admin) 핵심 컴포넌트
1. **AdminShell (전체 레이아웃 셸)**:
   - 좌측 고정 사이드바: `width: 248px; position: sticky; top: 0; background: #071f18; border-right: 1px solid rgba(52, 211, 153, 0.12); height: 100vh; overflow-y: auto;`
   - 상단 고정 탑바: `height: 64px; position: sticky; top: 0; z-index: 20; backdrop-filter: blur(16px); border-bottom: 1px solid var(--admin-card-border);`
   - 본문 컨테이너: `max-width: 1440px; width: 100%; margin: 0 auto; padding: 24px clamp(16px, 3vw, 40px) 40px;`
   - 반응형 모바일 전환: 900px 미만에서 햄버거 메뉴 및 슬라이드아웃 드로어(`width: 84vw; max-width: 280px;`)로 자동 전환. 768px 미만에서 탑바 요소 가로 스크롤 대응.
2. **AdminNavAccordion (좌측 내비게이션 아코디언)**:
   - `NAV_GROUPS` 데이터 구조 기반 렌더링 (`showroom`, `crm`, `partners`, `operations` 4개 그룹).
   - 역할 기반 4단계 접근 제어 (`agent`, `manager`, `president`, `super_admin`).
   - 활성 메뉴 강조 및 실시간 라이브 표시 닷 (`live: true` 인디케이터).
3. **공통 폼 & 입력 그리드 패턴 (`AdminPartnerFrontend.css`)**:
   - `.form-row`: 세로 스택형 라벨/인풋 래퍼 (`display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px;`).
   - `.form-grid-2`: 2열 반응형 그리드 (`grid-template-columns: 1fr 1fr; gap: 12px;`, 375px 이하에서 단일 열 전환).
   - `.image-input-group`: 이미지 URL 입력창과 업로드 버튼 flex 정렬 패턴.
4. **AdminProductListPager (목록 페이지네이션 페이저)**:
   - 대량 리스트(예: 137개 제품 전건)를 한 번에 렌더링하는 것을 방지하는 표준 페이저 컴포넌트.
   - 좌측 현재 페이지 표시 (`currentPage / totalPages 페이지`) + 우측 이전/다음 버튼(`ChevronLeft`, `ChevronRight`).
5. **카드 / 칩 / 탭 패턴 (`AdminShell.css`)**:
   - `.product-category-tabs`: 카테고리 칩 래퍼 (`display: flex; flex-wrap: wrap; gap: 6px;`).
   - `.product-category-tab`: 999px 필 버튼, 호버 시 accent 테두리, 활성화 시 `.is-active` (`background: var(--admin-accent); color: var(--admin-on-accent);`).
   - `.admin-chip-accent`: 공용 악센트 배지/칩 (`background: var(--admin-accent); color: var(--admin-on-accent);`).

### 2.3 고객용 홈투어(Home Tour) 핵심 컴포넌트
1. **home-tour (전체 쇼룸 뷰포트 컨테이너)**:
   - `position: relative; min-height: 100dvh; overflow: hidden; background: var(--background); color: var(--foreground); isolation: isolate;`
   - 스크롤 기반이 아닌 3D/인터랙티브 씬 전환 상태 기반 뷰포트.
2. **tour-header (상단 플로팅 헤더)**:
   - `position: fixed; z-index: 20; top: 0; right: 0; left: 0; display: flex; align-items: center; justify-content: space-between; padding: 24px 30px;`
   - `.brand-lockup`: 좌측 2px solid `var(--accent-orange)` 라인이 적용된 브랜드 심볼/워드마크 록업.
3. **home-minimap (공간 이동 미니맵)**:
   - `position: relative; display: grid; grid-template-columns: 48px 14px 48px 14px 48px; grid-template-rows: 48px 14px 48px 14px 48px 14px 48px;`
   - 각 방 셀(`.home-minimap-room`) 클릭으로 해당 공간 즉시 이동.
   - 현재 위치 방은 `.is-active` 클래스로 `background: var(--accent-orange)` 및 4px 글로우 하이라이트.
   - 렌탈 담기 건수 뱃지(`.home-minimap-badge`), 방문 완료 인디케이터(`.home-minimap-visited-dot`).
4. **paper-noise (종이 질감 오버레이)**:
   - `position: absolute; z-index: 30; inset: 0; pointer-events: none; opacity: .15; mix-blend-mode: soft-light;`
   - SVG fractalNoise 필터를 주입하여 따뜻한 에디토리얼 아키텍처 질감 표현.
5. **rental-panel (우측 플로팅 렌탈 플래너 바스켓)**:
   - `position: fixed; z-index: 22; top: 86px; right: 24px; bottom: 106px; width: var(--panel-width, 312px);`
   - 탐색 중 선택한 제품의 렌탈 조건, 약정 기간, 등록비/할인 혜택을 실시간 집계하는 인터랙티브 패널.
6. **appliance-stage & appliance-card (공간 내 가전 제품 오브젝트)**:
   - 씬 내부 절대 좌표 배치 (`position: absolute; transform: translate(-50%, -50%);`).
   - 호버 시 제품 브리핑 툴팁(`.product-tooltip`) 노출 및 오렌지 원형 마커(`.appliance-marker`) 인터랙션.

---

## 3. Do & Don't (설계 및 구현 원칙)

### ✅ Do
- **Do** 새 관리자 폼 필드를 만들 때는 `AdminPartnerFrontend.css`의 `.form-row`/`.form-grid-2`/`.image-input-group` 패턴을 재사용합니다 (bare `<label>텍스트<input/></label>`로 감싸지 않는다 — 실제로 CSS 클래스 없이 방치돼 화면이 깨진 사례가 있었습니다).
- **Do** 관리자 화면 텍스트는 전부 한글로 작성합니다 (다른 화면과 달리 영어로 통째로 남아있던 화면이 실제로 존재했습니다).
- **Do** 375px 모바일 뷰포트에서도 레이아웃이 깨지지 않도록 반응형 그리드 및 오버플로우 처리를 적용합니다 (`.admin-shell-topbar`의 모바일 가로 스크롤 대응, `.form-grid-2`의 1열 축소).
- **Do** 모든 수익 및 렌탈료 표기 시 산출 근거, 기준 시점(`asOf`), 부가세/원천징수 관련 필수 면책 문구를 명시합니다.
- **Do** 컴포넌트 분리 시 단일 책임 원칙(200줄)을 철저히 준수합니다.

### ❌ Don't
- **Don't** 페이지네이션 없이 대량 리스트를 통째로 렌더링하지 마세요 (제품 137개를 한 번에 그리던 사례가 실제로 발견되었으며, `AdminProductListPager` 패턴을 필히 재사용해야 합니다).
- **Don't** 새 admin 화면을 만들 때 `AdminNavAccordion.tsx`의 `NAV_GROUPS`에 등록하는 걸 빠뜨리지 마세요 (라우트만 만들고 사이드바 등록을 빠뜨린 화면 6개가 실제로 방치된 사례가 있었습니다).
- **Don't** 관리자 화면과 고객용 홈투어 화면 간에 토큰 변수를 혼용하지 마세요 (`--admin-*` 토큰은 관리자 영역에만, `--background`/`--accent-orange` 등은 고객용 영역에만 사용).
- **Don't** Threshold Amber 색상 불일치 3종(`#ea580c`, `#D46F3A`, `#d46f3a`)을 임의로 변경하거나 통일하지 마세요 (별도 통일 배치 전까지 현재 상태 유지).
- **Don't** 컴파일 에러 회피를 위한 Non-null assertion(`!`)을 사용하지 마세요.

---

## 4. Surfaces (표면 및 질감)

### 4.1 관리자(Admin) 표면
- **라이트 표면**:
  - 기본 캔버스 배경: `#f6f7f5` (`--admin-bg`)
  - 카드 및 패널 배경: `#ffffff` (`--admin-card`)
  - 카드 및 모듈 테두리: `#e3e6e2` (`--admin-card-border`)
- **다크 뉴트럴 표면**:
  - 중성 캔버스 배경: `#0b0d0c`
  - 카드 및 패널 배경: `#171a19`
  - 테두리: `rgba(255, 255, 255, 0.12)`
- **다크 에메랄드 표면**:
  - 딥 에메랄드 캔버스: `#04150f`
  - 카드 및 패널 배경: `#071f18`
  - 테두리: `rgba(52, 211, 153, 0.12)`
- **사이드바 표면**:
  - 고정 딥 그린: `#071f18` 배경 + `rgba(52, 211, 153, 0.12)` 우측 보더 경계.

### 4.2 고객용 홈투어(Customer Home Tour) 표면
- **기본 캔버스**: 순백색 `#ffffff` (라이트) / 딥 블랙 `#0a0a0a` (다크).
- **종이 질감 (.paper-noise)**:
  - SVG fractalNoise 필터 오버레이 (`opacity: .15; mix-blend-mode: soft-light; pointer-events: none;`).
- **씬 워시 (Scene Wash)**:
  - 공간 몰입감을 극대화하기 위한 다중 선형 그라디언트 (`linear-gradient(90deg, color-mix(in srgb, black 65%, transparent) 0%, ...)`).
- **반투명 블러 백드롭**:
  - 미니맵 및 안내 팝오버: `color-mix(in srgb, black 86%, transparent)` + `backdrop-filter: blur()`.

---

## 5. Elevation (그림자 및 깊이감)

### 5.1 관리자(Admin) 콘솔 깊이감
- **현재 구현 상태**: 공통 `--admin-shadow-*` 변수는 미정의 상태(각 화면 및 컴포넌트 인라인 스타일 혼용).
- **권장 제안 (미채택 제안)**:
  - `--admin-shadow-sm`: `0 1px 2px rgba(0, 0, 0, 0.06)` (카드, 입력 필드)
  - `--admin-shadow-md`: `0 4px 12px rgba(0, 0, 0, 0.08)` (드롭다운, 모달, 플로팅 요소)
- **실제 코드에 구현된 특수 깊이감**:
  - 관리자 악센트 글로우: `--admin-accent-glow: rgba(16, 185, 129, 0.2)`
  - 시스템 헬스 닷 글로우: `box-shadow: 0 0 8px rgba(16, 185, 129, 0.8);`
  - 모바일 사이드바 드로어: `box-shadow: 12px 0 40px rgba(0, 0, 0, 0.8);`

### 5.2 고객용 홈투어 깊이감
- **미니맵 팝오버**: `box-shadow: 0 24px 60px color-mix(in srgb, black 35%, transparent);`
- **렌탈 플래너 패널**: `box-shadow: 0 18px 55px color-mix(in srgb, black 18%, transparent), inset 0 1px 0 color-mix(in srgb, white 40%, transparent);`
- **어라이벌 힌트 (Arrival Hint)**: `box-shadow: 0 10px 24px color-mix(in srgb, black 13%, transparent);`
- **가전 누끼 드롭섀도우**: `filter: drop-shadow(0 18px 14px color-mix(in srgb, black 23%, transparent))` (호버 시 `drop-shadow(0 20px 20px color-mix(in srgb, black 36%, transparent))`로 확장).
- **가전 마커 글로우**: `box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent-orange) 20%, transparent), 0 6px 16px color-mix(in srgb, var(--foreground) 40%, transparent);`

---

## 6. Layout (레이아웃 및 리듬)

### 6.1 관리자(Admin) 콘솔 레이아웃
- **사이드바**: 고정 너비 `248px` (스티키 고정, 뷰포트 100vh 스크롤 격리).
- **탑바 헤더**: 고정 높이 `64px` (스티키 고정, 블러 투명도 적용).
- **본문 최대 너비**: `max-width: 1440px; margin: 0 auto;`.
- **내부 패딩 리듬**: `padding: 24px clamp(16px, 3vw, 40px) 40px;`.
- **반응형 브레이크포인트**:
  - `900px 미만`: 사이드바가 슬라이드 드로어(`width: 84vw; max-width: 280px;`)로 축소되고 모바일 햄버거 토글 등장.
  - `768px 미만`: 상단 탑바 요소 가로 스크롤 허용 (`overflow-x: auto`), 본문 패딩 `14px 12px 32px`로 축소.
  - `375px 미만`: 2열 폼 그리드(`.form-grid-2`) 단일 열 전환.

### 6.2 고객용 홈투어 레이아웃
- **뷰포트 규격**: `100dvh` 전체 화면 고정, 외곽 스크롤 차단(`overflow: hidden;`).
- **헤더 여백**: 상단 고정, `padding: 24px 30px;`.
- **씬 타이틀 카피 위치**: `top: 50%; left: clamp(72px, 10vw, 160px); transform: translateY(-47%);`.
- **우측 렌탈 패널 위치**: `top: 86px; right: 24px; bottom: 106px; width: var(--panel-width, 312px);`.
- **공간 미니맵 그리드**: `48px 14px 48px 14px 48px` (정밀 5x7 그리드 구조).

---

## 7. Agent Prompt Guide (에이전트 구현 가이드)

향후 AI 에이전트가 `customer-home` 프로젝트의 화면이나 컴포넌트를 추가/수정할 때는 다음 가이드를 필히 준수합니다:

1. **디자인 토큰 격리 원칙**:
   - 관리자 화면은 `--admin-*` 토큰(라이트/다크뉴트럴/다크에메랄드 3테마 호환)만 사용하며, 임의의 하드코딩 색상 삽입을 금지합니다.
   - 고객용 홈투어 화면은 `--background`, `--foreground`, `--accent-orange` 등 웜 에디토리얼 토큰 체계를 엄격히 준수합니다.
2. **관리자 폼 & 그리드 재사용**:
   - 신규 관리자 폼 추가 시 반드시 `AdminPartnerFrontend.css`의 `.form-row`, `.form-grid-2`, `.image-input-group` 클래스를 재사용하며 인라인 레이아웃을 남발하지 않습니다.
3. **대량 리스트 페이징 강제**:
   - 관리자 테이블/목록 작성 시 대량 데이터를 한 번에 렌더링하지 않고 `AdminProductListPager` 컴포넌트를 반드시 연동합니다.
4. **AdminNavAccordion 등록 누락 금지**:
   - 신규 관리자 페이지를 추가할 경우, `AdminNavAccordion.tsx`의 `NAV_GROUPS`에 해당 라우트와 권한(`minRole`), 아이콘을 즉시 등록합니다.
5. **텍스트 한글화 & 다국어 표준**:
   - 관리자 화면 내 모든 텍스트는 영문 방치 없이 한글로 작성합니다.
   - 고객용 신규 UI는 다국어 번역 키(`useTranslation`)를 기본 적용합니다.
6. **200줄 원칙 및 타입 무결성**:
   - 신규 컴포넌트는 반드시 200줄 이하를 유지하며, 초과 시 하위 컴포넌트나 커스텀 훅으로 분리합니다.
   - Anti-! 규칙을 준수하여 단언 연산자(`!`) 없이 엄격한 타입 가드를 구성합니다.

---

## 8. 화면 품질 규칙 (2026-10-12 추가)

관리자 전 화면의 시각적 완성도와 접근성을 위해 아래 7가지 규칙을 필히 준수합니다:

1. **바탕과 글자는 같은 체계**: 바탕이 `--admin-*` 토큰이면 글자도 토큰이어야 하며, 채움색 바탕이면 `--admin-on-accent` 등 on-색을 사용합니다. 고정 색 바탕에 테마 글자를 조합하거나 그 반대로 작성하는 것을 금지합니다.
2. **배경용 옅은 색 글자 사용 금지 및 고정 글자 금지**: 배경용 옅은 색(`--admin-*-soft`)을 글자에 쓰지 않으며, `#fff` 고정 글자 사용을 금지합니다 (정적 검사: `scripts/check-admin-color-tokens.mjs`).
3. **공통 버튼 테마 준수**: 공통 버튼(`components/ui/button.tsx`)은 `--btn-*` 변수로 테마를 따르며, 개별 화면에서 버튼 글자색만 임의로 덮어쓰지 않습니다.
4. **시각에는 날짜 맥락 필수 부여**: 시각 정보에는 날짜 맥락을 필수로 붙여 표기합니다 — `fmtRelativeKst` 활용 (예: 오늘 18:34 / 어제 09:13 / 10월 9일 11:52 / 내일 09:00). 날짜 없는 "오후 6:34" 식의 단독 표기를 금지합니다.
5. **관리자 화면 문구 한글화**: 관리자 화면 내 모든 노출 문구는 한글을 원칙으로 하며, 분류 코드 값은 화면 표시 시 반드시 한글 이름으로 변환합니다.
6. **모바일 뷰포트(375px) 잘림 방지**: 휴대폰 375 너비에서 잘리는 줄은 `flex-wrap` 또는 1열 배치를 적용하고, 표·차트는 자체 컨테이너 안에서 가로 스크롤되도록 격리하며, CSS 그리드 열은 `minmax(0, 1fr)`을 적용합니다.
7. **하네스 품질 점검 기준**: 관리자 점검 레인 `--ux` (3테마 × 2화면 크기 × 열린 상태 전수 점검)에서 결함 0건이 하네스 통과 기준입니다.
