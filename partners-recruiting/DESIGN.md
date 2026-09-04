# 코웨이 파트너스 리크루팅 디자인 시스템 (Design Tokens & Specification)

> **기준 시점**: 2026-09-04 (P-E2 배치 기준 확정)
> **브랜드 아이덴티티**: 시안 블루 계열의 신뢰감 높은 파트너십 플랫폼. 고객용 사이트(그린)와 독립된 전용 브랜드 유지.
> **기본 뷰포트**: 375px 모바일 우선 반응형, 최대 너비 760px 중앙 정렬 캔버스.

---

## 1. 디자인 토큰 (Design Tokens)

### 1.1 색상 (Color Palette)
- **Primary Brand**: `#26a9e0` (코웨이 파트너스 시안 블루)
- **Primary Hover/Active**: `#1fa5dd` / `#139ed8`
- **Surface Wash**: `#e6f7fd` (스카이 파스텔 워시 — 잔액 및 강조 배경)
- **Neutral Background**: `#ffffff` (기본 카드/섹션), `#f7fcff` (히어로 및 특장점 배경), `#eeeeee` (전체 바깥 배경)
- **Text & Ink**:
  - Headings & Primary: `#151515` (순수 블랙 대신 깊은 잉크 톤)
  - Secondary / Body: `#4a5568` / `#555555`
  - Footnote / Caption: `#8d8d8d` / `#94a3b8`
- **Borders & Dividers**: `#e9e9e9` (1px 헤어라인), `#dfeef5` (소프트 블루)

### 1.2 타이포그래피 (Typography)
- **Font Family**: `'ChosunGu', 'Noto Sans KR', sans-serif`
- **Headline**: 24px ~ 28px (Bold 800, line-height 1.32, letter-spacing -0.5px)
- **Subhead / Eyebrow**: 11px ~ 13px (ExtraBold 800, letter-spacing 1.2px, uppercase/kicker)
- **Body**: 14px ~ 16px (Regular 400 ~ Medium 500, line-height 1.6)
- **Caption & Notes**: 10px ~ 12px (Regular 400, line-height 1.5)

### 1.3 간격 및 레이아웃 (Spacing & Layout)
- **Container Max-Width**: `760px` (고정 폭 캔버스, 모바일 `100%`)
- **Section Spacing**: `80px` 마진/패딩 리듬 (모바일 `48px ~ 56px`)
- **Component Padding**: 카드 내부 `24px ~ 32px`

### 1.4 라운드 체계 (Corner Radii - 4단)
- **XS (Subtle)**: `4px` (인풋, 체크박스)
- **MD (Card)**: `24px` (지갑 카드, 콘텐츠 패널)
- **LG (Button / Pill)**: `28px` (주요 CTA 버튼)
- **Full (Pill/Chip)**: `9999px` (상태 배지, 태그 칩)

### 1.5 그림자 체계 (Elevation & Shadows - 3단, 3% 이하 다층)
- **Level 1 (Card)**: `0 2px 8px rgba(0, 0, 0, 0.02), 0 8px 24px rgba(38, 169, 224, 0.04)`
- **Level 2 (Floating CTA)**: `0 -4px 15px rgba(40, 130, 170, 0.12)`
- **Level 3 (Modal/Drawer)**: `0 20px 40px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04)`

---

## 2. 디자인 원칙 (Do & Don't)

### ✅ Do
- **Do** 모든 화면 요소는 375px 모바일 뷰포트에서 잘림 없이 자연스럽게 읽히도록 설계합니다.
- **Do** 헤드라인 강조 시 문장 전체가 아닌 핵심 1개 단어에만 이탤릭 또는 시안 포인트 컬러를 적용합니다.
- **Do** 수수료/지원금 등 모든 금전 숫자는 산출 근거와 기준 시점(`asOf`) 각주를 함께 제공합니다.
- **Do** 배경 띠로 섹션을 구분하지 않고, 흰 캔버스 위에서 여백(80px)과 1px 헤어라인 카드로 단계를 표현합니다.
- **Do** CTA 버튼은 28px 라운드와 시안 1.5px 아웃라인 필 스타일로 시각적 위계를 확립합니다.

### ❌ Don't
- **Don't** 고객용 사이트의 초록색 테마를 파트너스 리크루팅 화면에 혼용하지 마세요 (시안 블루 단일 브랜드).
- **Don't** 다크모드나 강렬한 레인보우 그라데이션을 사용하지 마세요.
- **Don't** 300만원 등 확인되지 않은 수치를 코드에 하드코딩하지 마세요.
- **Don't** 카드 모서리를 뾰족하게(0px) 두지 마세요 (최소 24px의 부드러운 라운드 적용).
- **Don't** `body { user-select: none }` 등 사용자 텍스트 복사를 인위적으로 차단하지 마세요.

---

## 3. 핵심 컴포넌트 프롬프트 규격 (5선)

1. **지갑 카드 (IncomeSimulator)**:
   - 상단 스카이 워시(`#e6f7fd`) 영역에 이번 달 실수령 예상액을 대형 숫자로 카운트업 노출.
   - 제품군별 스텝퍼(0~10대)와 하단 12개월 누적 막대 그래프, 3.3% 원천징수 각주 상시 고정.
2. **안심 배지 (AssuranceBadges)**:
   - 3개 안심 기준(회사 통보 없음, 4대보험 영향 없음, 자유로운 활동)을 카드형 칩으로 배치하고 FAQ 앵커 스크롤 제공.
3. **공용 푸터 (SiteFooter)**:
   - 법정 링크(개인정보/약관) 및 사업자 정보 조건부 노출, 본사 오인 방지 저작권 표기.
4. **히어로 스와이퍼 (HomeHeroSwiper)**:
   - 760px 고화질 파트너 캠페인 비주얼과 선명한 슬로건 텍스트의 부드러운 전환.
5. **후기 카드 (TestimonialCards)**:
   - 동의가 확인된 파트너의 실제 활동 사례를 깔끔한 인용구 카드로 표현 (가짜 후기 렌더 금지).
