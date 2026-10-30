# Portrait-Korean 디자인 시스템 (Design Tokens & Specification)

## 0. 랜딩 v2 (2026-10-30, 홈 `/` 적용)

세컨드잡 홈(`/`)의 새로운 랜딩 디자인 셸 규격. 원본 소스(`landing_v2_src.zip`)의 `:root` 토큰 체계와 컴포넌트 규격을 기반으로 한다.

### 0.1 Tokens (원본 :13 `:root` 토큰 표)
| 토큰명 | 값 / 설명 | 용도 |
|---|---|---|
| `--primary-main` | `#4154FF` | 주요 CTA·선택·포커스 전용 |
| `--primary-press` | `#2432AD` | 호버 및 클릭(눌림) 상태 |
| `--primary-weak` | `#F5F6FF` | 연한 브랜드 배경 |
| `--primary-weak1` | `#DFE2FF` | 보조 연한 배경 1 |
| `--primary-weak2` | `#B2BAFF` | 보조 연한 배경 2 |
| `--accent-main` | `#E5000F` | 가격·혜택 긴박감 강조 전용 |
| `--accent-weak` | `#FEF5F5` | 연한 액센트 배경 |
| `--platinum` | `#008161` | '무료' 류 안심 텍스트 |
| `--neutral-main` | `#1B1C1F` | 주요 텍스트 잉크 |
| `--neutral-sub` | `#6E6F73` | 부가 설명 문구 |
| `--neutral-medium`| `#8B8D92` | 중간 대비 문구 / 테두리 |
| `--neutral-weak4` | `#B6B7BB` | 보조 구분선 4 |
| `--neutral-weak3` | `#DADBDF` | 보조 구분선 3 |
| `--neutral-weak2` | `#E9EAEF` | 보조 구분선 2 |
| `--neutral-weak1` | `#F2F3F7` | 카드/박스 배경 1 |
| `--neutral-weak` | `#F7F8FB` | 섹션/컨테이너 배경 |
| `--white` / `--black` | `#FFFFFF` / `#000000` | 순백 / 순흑 |
| `--scrim` | `rgb(0 0 0 / .5)` | 모달/시트 딤 배경 |
| `--o-black-60` | `rgb(0 0 0 / .6)` | 60% 블랙 오버레이 |
| `--o-black-10` | `rgb(0 0 0 / .1)` | 10% 블랙 오버레이 |
| `--o-black-5` | `rgb(0 0 0 / .05)` | 5% 블랙 오버레이 |
| `--shadow-2` | `0 0 8px rgb(0 0 0 / .1)` | 기본 플로팅 그림자 |
| `--shadow-3` | `0 0 6px rgb(0 0 0 / .2)` | 고대비 그림자 |
| `--r6` ~ `--r28` | `6px`, `12px`, `16px`, `20px`, `24px`, `28px`, `9999px` | 라운드 반경 |
| `--brand-border` | `linear-gradient(90deg, #4AB0F9 0%, #6181EA 33%, #3549FF 66%, #8249D8 100%)` | 그라디언트 테두리 |
| `--ease-nol` | `cubic-bezier(.33, 1, .68, 1)` | 이징 곡선 |
| `--frame` / `--gutter` | `1320px` / `16px` (데스크톱 `>=1024px`은 `40px`) | 프레임 및 거터 |
| `--col` | `820px` | 에디토리얼 칼럼 폭 (`.ed`) |

### 0.2 Typography (글꼴)
- 자체 호스팅된 `Pretendard Variable` (`client/public/fonts/PretendardVariable.woff2`) 사용.
- 외부 CDN 글꼴 및 `@import` 로드 금지.

### 0.3 Core Components (핵심 컴포넌트)
- **`.btn--primary` / `.btn--line`**: 솔리드 브랜드 블루 CTA 및 라인 아웃라인 버튼.
- **`.ch`**: 에디토리얼 2열 섹션 (좌측 타이틀 + 형광펜 `.mark` 밑줄, 우측 카드 스택).
- **`.bar`**: 하단 고정 플로팅 바 (전체 클릭 영역, safe-area 자동 여백, 상단 맨 위로 버튼 `.top` 연동).
- **`.sheet`**: 바텀시트 레이아웃 (`.sheet-dim` 딤 배경, 상단 드래그 핸들, 헤더, 스크롤 바디, 고정 푸터).

### 0.4 Scoping & Safety Rules (범위 및 제약 규칙)
- 모든 랜딩 v2 스타일은 반드시 `.lp` 선택자 하위로 스코프 고정 (`styles/landing.css`).
- `.lp { color-scheme: light; }` 로 라이트 모드 고정.
- 스크롤 잠금의 유일한 전역 규칙: `html.lp-lock, html.lp-lock body { overflow: hidden; }`.
- 금지 사항: 외부 CDN 글꼴, 인라인 `<script>`, dangerouslySetInnerHTML, `gsap` 및 `lenis` 외부 의존성 추가 금지 (패럴랙스는 Framer Motion 기반으로 자체 구현).

---

## 1. Tokens (디자인 토큰)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다

### 1.1 Ink & Colors (색상 체계)
- **Portrait Ink (단일 잉크)**: `#08304c` — 텍스트, 헤딩, 주요 아웃라인, 아이콘 전반에 사용하는 단일 잉크 톤.
- **Body Text**: `#2c2c2c` (파스텔 워시 위 본문), `#08304c` (일반 본문)
- **Secondary / Muted Text**: `#797979` — 설명 문구, 메타 정보, 각주.
- **Hairline Border**: `oklab(0 0 0 / 0.06) 0 0 0 1px` (`#e9e9e9` / `#dedede` 경계선)
- **Pure White Canvas**: `#ffffff` — 회색 바탕이나 섹션 배경 띠 전면 폐기, 순백 캔버스 유지.
- **Pastel Washes**:
  - Sky: `#e8f1ff` (내비 활성 탭, 칩, 입력 포커스 배경)
  - Mint: `#d7ffe2` (완료 칩, 성공 아이콘 배경)
  - Peach: `#ffebd6` (안심 배지, 보조 카드 배경)
  - Lavender Radial: `rgba(142, 81, 255, 0.12)`
- **Rainbow Spectrum (정확히 3개 용도만 허용)**:
  - `linear-gradient(90deg, #26c0ff, #e600c2 20%, #ff4940 40%, #ffa130 60%, #ffc837 80%, #00cc3d)`
  - 용도 ①: 주 CTA 버튼 1.5px 아웃라인 (`.rainbow-outline`, 화면당 최대 1개)
  - 용도 ②: 히어로 헤드라인 이탤릭 1단어 필 (`.rainbow-word`)
  - 용도 ③: 내비 워드마크 좌측 10px 정사각 심볼 (`.rainbow-mark`)
- **Leather Orange (지갑 카드 전용)**:
  - `#e8893a` / `#c9641d` — 오렌지 가죽 지갑 카드 컴포넌트(`WalletCard`) 내부에서만 한정 사용.

### 1.2 Typography (타이포그래피)
- **Primary Font**: `Pretendard Variable` (UI 전체, 본문, 한글 디스플레이 400~700)
- **Display Accent Font**: `Plus Jakarta Sans 600` (디스플레이 31px 이상의 라틴 알파벳 및 숫자, `unicode-range: U+0000-00FF`)
- **Letter Spacing (한글 최적화 자간)**:
  - Display (31px~): `-0.03em`
  - Heading (28px~44px): `-0.025em`
  - Heading-sm (24px~31px): `-0.015em`
  - Body (14px~18px): `0`
  - Uppercase Chip: Latin `0.14em`, 한글 `0.06em`
- **Type Scale (Clamp 기반 반응형)**:
  - `Display`: clamp(40px, 7vw, 76px) / line-height 1.1
  - `Heading`: clamp(28px, 5vw, 44px) / line-height 1.2
  - `Heading-sm`: clamp(24px, 4vw, 31px) / line-height 1.25
  - `Body-lg`: 18px / line-height 1.45
  - `Body`: 16px / line-height 1.5
  - `Caption / Kicker`: 10px ~ 12px / font-weight 700~800

### 1.3 Corner Radii (라운드 체계)
- **Card**:
  - 콘텐츠 카드(홈 처리 절차·시작 가이드·FAQ 등 Tailwind `rounded-xl`): **12px** (`--radius-xl`), 테두리 `1px` 검정 약 10% (`oklab(0 0 0 / 0.10)`)
  - 폼·폴라로이드류: `.consult-form` 및 `.tool-grid`는 실제 `12px` 사용. `.polaroid` 반경은 클래스에 정의 없음(히어로 스크롤 카드는 16px/20px 사용, `--radius-cards` 는 12px 로 통일(2026-10-05), 콘텐츠 카드는 rounded-xl)
- **Button / Nav Pill**: `28px` (주요 CTA, 플로팅 헤더, 플로팅 하단 바)
- **Input / Field**: `16px` (입력창, 선택 드롭다운)
- **Chip / Badge**: `9999px` (상태 칩, 카테고리 태그)

---

## 2. Components (핵심 컴포넌트 규격)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다

1. **SiteHeader (플로팅 필 내비)**:
   - 상단 12px 여백을 둔 56px 높이의 순백색 플로팅 필, 28px 라운드, `--shadow-md`.
   - 좌측: 10px 정사각 레인보우 마크 + 워드마크 ("코웨이 파트너스").
   - 중앙: 탭 칩 ("파트너스란", "특장점"), 활성 탭은 `#e8f1ff` 워시 배경.
   - 우측: `TextSizeControl` + 고스트 잉크 링크 "신청하기".
2. **HeroCollage (히어로 콜라주)**:
   - 배경 3색 파스텔 라디얼 워시 (라벤더, 스카이, 피치).
   - 중앙 스택: 파스텔 칩 눈썹문구 → Display 2줄 헤드라인 (`RainbowWord` 1단어 포함) → 18px 서브텍스트 → 주 CTA (화면 유일의 `.rainbow-outline`).
   - 가장자리: R2 제품 누끼 썸네일을 담은 24px 라운드 폴라로이드 카드 산포 (모바일 4장, 데스크톱 6장).
3. **WalletCard (오렌지 가죽 지갑 카드)**:
   - 히어로 바로 아래 배치, 5:3 비율, 28px 라운드, 가죽 스티치 인셋 점선.
   - 중앙 대형 화이트 금액 (Plus Jakarta Sans 600) + "이번 달 예상 수입".
   - 3개 시나리오 순환 (건당 기본 18만원 기본 단가 연동) + "우리 집 가전부터 바꾸면" 4번째 시나리오.
   - 스크롤 트리거로 히어로의 누끼 제품 카드가 지갑 슬롯으로 날아오며 수수료가 누적 카운트업되는 인터랙션.
4. **ConsultBar (하단 플로팅 바)**:
   - 28px 라운드, 16px 하단 여백의 플로팅 흰색 필 (`--shadow-md`).
   - 히어로 메인 CTA가 뷰포트에 머무르는 동안에는 화면 깔끔함을 위해 숨김 처리.
5. **IncomeSimulator (상세 시뮬레이터)**:
   - 지갑 섹션 하단에 위치하여 카테고리별 정밀 스텝퍼 및 실시간 계산 제공.
6. **Form & Controls (Apply, LeadSurvey)**:
   - 16px 라운드 흰색 인풋, 헤어라인 보더, 포커스 시 `#08304c` 링 2px.
   - 제출 버튼은 해당 폼 화면의 유일한 `.rainbow-outline` 버튼으로 강조.

---

## 3. Do & Don't (설계 및 구현 원칙)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다

### ✅ Do
- **Do** 375px 모바일 뷰포트를 절대 기준으로 삼아, 가로 스크롤이나 텍스트 줄바꿈 깨짐이 없도록 설계합니다.
- **Do** 모든 수익 수치 및 렌탈료 표기 시 기본 단가 및 기준 시점(`asOf: 2026-09`), 3.3% 원천징수 면책 문구를 명시합니다.
- **Do** 레인보우 스펙트럼은 주 CTA 아웃라인, 헤드라인 이탤릭 1단어, 내비 10px 마크의 정확히 3곳에만 사용합니다.
- **Do** 본문과 헤딩 텍스트는 단일 잉크 `#08304c`를 일관되게 적용합니다.
- **Do** `prefers-reduced-motion` 미디어 쿼리를 감지하여 애니메이션과 카운트업을 즉시 완료 상태로 대체합니다.

### ❌ Don't
- **Don't** 과거의 시안 블루 팔레트나 임의의 파란색 계열을 사용하지 마세요.
- **Don't** 한 화면에 2개 이상의 `.rainbow-outline` 버튼을 배치하지 마세요.
- **Don't** 8%를 초과하는 단일 레이어의 강한 그림자를 사용하지 마세요.
- **Don't** 배경 띠 색상으로 섹션을 나누지 마세요 (순백 캔버스 + 80px 수직 리듬 준수).
- **Don't** 허가되지 않은 외부 웹폰트나 비공식 폰트 패키지를 로드하지 마세요.

---

## 4. Surfaces (표면 및 질감)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다
- **Primary Canvas**: 순백색 `#ffffff`.
- **Card Surface**: `#ffffff` 배경 + `oklab(0 0 0 / 0.06)` 1px 헤어라인.
- **Interactive Washes**:
  - Sky Wash (`#e8f1ff`): 정보 블록, 활성 탭, 안내 상자.
  - Mint Wash (`#d7ffe2`): 성공 완료 화면 배지, 신청 완료 상태 칩.
  - Peach Wash (`#ffebd6`): 주요 혜택 및 안심 정보 강조 카드.
- **Leather Surface**: `#e8893a`~`#c9641d` 그라디언트 + 점선 스티치 (지갑 카드 한정).

---

## 5. Elevation (그림자 및 깊이감)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다
- **--shadow-subtle**: `oklab(0 0 0 / 0.08) 0px 0px 0px 1px, rgba(0, 0, 0, 0.03) 0px 16px 16px -8px, rgba(0, 0, 0, 0.03) 0px 10px 10px -5px, rgba(0, 0, 0, 0.03) 0px 5px 5px -2.5px, rgba(0, 0, 0, 0.03) 0px 3px 3px -1.5px, rgba(0, 0, 0, 0.03) 0px 2px 2px -1px, rgba(0, 0, 0, 0.03) 0px 1px 1px -0.5px` (일반 카드, 인풋, 폼, 스킵링크)
- **--shadow-md**: `rgba(0, 0, 0, 0.03) 0px 16px 16px -8px, rgba(0, 0, 0, 0.03) 0px 10px 10px -5px, rgba(0, 0, 0, 0.03) 0px 5px 5px -2.5px, rgba(0, 0, 0, 0.03) 0px 3px 3px -1.5px, rgba(0, 0, 0, 0.03) 0px 2px 2px -1px, rgba(0, 0, 0, 0.03) 0px 1px 1px -0.5px` (플로팅 내비, 플로팅 바, 모달/다이얼로그)
- **--shadow-subtle-2**: `oklab(0 0 0 / 0.04) 0px 0px 0px 1px, rgba(0, 0, 0, 0.03) 0px 16px 16px -8px, rgba(0, 0, 0, 0.03) 0px 10px 10px -5px, rgba(0, 0, 0, 0.03) 0px 5px 5px -2.5px, rgba(0, 0, 0, 0.03) 0px 3px 3px -1.5px, rgba(0, 0, 0, 0.03) 0px 2px 2px -1px, rgba(0, 0, 0, 0.03) 0px 1px 1px -0.5px` (저대비 1px 링 + 다층 그림자)
- **--shadow-subtle-3**: `oklab(0 0 0 / 0.06) 0px 0px 0px 1px, rgba(0, 0, 0, 0.07) 0px 20px 20px -10px, rgba(0, 0, 0, 0.04) 0px 10px 10px -5px, rgba(0, 0, 0, 0.03) 0px 5px 5px -2.5px, rgba(0, 0, 0, 0.03) 0px 3px 3px -1.5px, rgba(0, 0, 0, 0.03) 0px 2px 2px -1px, rgba(0, 0, 0, 0.03) 0px 1px 1px -0.5px` (강조 카드)
- **--shadow-subtle-4**: `oklab(0 0 0 / 0.1) 0px 0px 0px 1px, rgba(0, 0, 0, 0.04) 10px 16px 14px 0px` (방향성 오프셋 그림자)
- **--shadow-subtle-5**: `oklab(0 0 0 / 0.1) 0px 0px 0px 1px` (1px 링 단독 그림자)
- 1px 외곽 링(oklab 4%~10%)과 검정 다층 저투명도(3%~7%) 그림자 조합을 사용하며, 8% 이상의 단일 강한 그림자는 원천 배제합니다.

---

## 6. Layout (레이아웃 및 리듬)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다
- **모바일 기준**: 375px (iPhone safe-area 패딩 포함).
- **데스크톱 컨테이너**: 최대 `1200px` 중앙 정렬 (`.page`).
- **섹션 간 여백**: 모바일 `56px`, 데스크톱 `80px`.
- **내부 패딩**: 모바일 `16px`, 태블릿/데스크톱 `24px` (`.section-pad`).

---

## 7. Agent Prompt Guide (에이전트 구현 가이드)
> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다

향후 AI 에이전트가 `partners-recruiting` 프로젝트의 화면이나 컴포넌트를 추가/수정할 때는 다음 수칙을 반드시 따릅니다:

1. **토큰 준수**: 색상은 반드시 `#08304c` 잉크와 지정된 파스텔 워시 3종만 사용합니다.
2. **단일 주 CTA**: 신규 페이지 작성 시 `.rainbow-outline` 버튼은 페이지 전체에서 단 1개만 허용됩니다.
3. **타이포그래피**: 텍스트는 `Pretendard Variable`을 기본으로 사용하며, 디스플레이 라틴/숫자에만 `Plus Jakarta Sans`를 결합합니다.
4. **200줄 원칙**: 컴포넌트가 200줄을 넘어가면 즉시 하위 컴포넌트 또는 훅으로 분리합니다.
5. **법적 고지**: 수익 예시나 추천 단가 언급 시 `commissionDefaults.ts`의 단가를 참조하고 기본 수수료 기준 예시 각주를 함께 렌더링합니다.
