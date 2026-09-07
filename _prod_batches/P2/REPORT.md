# P2 검증 보고서: 히어로 카드 동선 및 폴리시 정정

> **배치 ID**: `P2`  
> **목적**: 보드로 사진(카드)들이 모인 직후 보드 하단에서 카드가 빠져나와 한 줄기로 하강하여 지갑 슬롯에 안착하는 연속 동선 구현, 제목 페이드 선행(0.22~0.32)으로 보드 겹침 해소, 지갑 "최대..." 금액 라인을 52% 영역으로 이동하여 슬롯 카드와의 겹침 원천 제거.  
> **검증 기준**: `_prod_batches/P2/check_card_path.py` (Vite Preview + Playwright Chrome, 375·757·1280 뷰포트 × 6단계 스크롤 = 18장 실측 스크린샷 픽셀 샘플링 게이트)

---

## 1. 개요 및 핵심 해결 내역

| 항목 | 기존 상태 (Hotfix 16-E / FIX2) | P2 개선 결과 (확정) |
|---|---|---|
| **카드 동선** | `WalletArt` 내부에서만 렌더되어 progress 0.68 이전에는 카드 부재 (보드가 사라진 뒤 지갑 앞에서만 갑자기 출현) | `HeroScrollSequence` 시퀀스 레벨 독립 레이어 `HeroSlotCard` (`z-index: 32`)로 승격. 0.40~0.46에 보드 하단에서 등장하여 0.46~0.78 구간 동안 지갑 슬롯 라인까지 연속 선형 이동 |
| **지갑 슬롯 진입** | `WalletArt` 내부 클리핑 박스에 의존 | `HeroSlotCard`가 0.68~0.78 구간 동안 `clipPath: inset(0 0 ${pct}% 0)`로 슬롯 라인 아래로 자연스럽게 미끄러져 들어감. 0.78~1.00에는 상단 22%만 노출되고 하단 78%는 클리핑되어 안착 |
| **제목 페이드** | 0.30~0.42 동안 페이드되어 0.20~0.30에 등장하는 보드와 겹침 발생 | `[0, 0.22, 0.32, 1] -> [1, 1, 0, 0]`로 페이드 선행. 카드 모임 완료(0.30) 직후인 0.32에서 제목 완전 소멸 (`opacity: 0.0`) |
| **금액 오버레이** | 슬롯 바로 아래(30~45%)에 위치하여 슬롯 카드 비침 간섭 | `top-[52%]` (50~68% 안전 영역)으로 하향 배치. 슬롯 카드 종착 라인(28%) 및 노출 영역과 물리적 교차 0px 달성 |

---

## 2. PIL 픽셀 샘플링 실측 결과 (Pixel Table)

- **측정 도구**: `_prod_batches/P2/check_card_path.py`
- **판정 기준**:
  - **Gate 5(a)** (p=0.40): 보드 하단 아래 60px 띠 내 파란 카드 픽셀 존재 (≥ 5%)
  - **Gate 5(b)** (p=0.50, 0.62, 0.70, 0.78): 화면 내 카드 검출 및 상단 y좌표의 엄격한 단조 증가 (`top(0.50) < top(0.62) < top(0.70) <= top(0.78)`)
  - **Gate 5(c)** (p=1.00): Region B(슬롯 위 22% 띠) 카드 픽셀 비율 ≥ 50% AND 금액 텍스트 영역 파란 픽셀 교차 = 0 px
  - **제목 페이드**: p=0.32 시점 헤드라인 opacity ≤ 0.05 (실측: 0.0000)

### 뷰포트별 스크롤 단계 실측 데이터

| 뷰포트 (Viewport) | 진행도 (Progress) | 카드 검출 상단 (`detected_top`) | 파란 픽셀 비율 (%) | 게이트 판정 항목 및 실측치 | 판정 (Status) |
|---|---|---|---|---|---|
| **m375** (375×812) | **p=0.32** | - | - | Headline Opacity = **0.0000** (≤ 0.05) | **PASS** |
| | **p=0.40** | 534 px | 62.13% | Gate 5(a) 보드 하단 60px 띠 = **91.29%** (11,667 px) | **PASS** |
| | **p=0.50** | 74 px | 62.81% | Gate 5(b) 하강 시작 (`top: 74px`) | **PASS** |
| | **p=0.62** | 163 px | 62.33% | Gate 5(b) 선형 이동 (`top: 163px > 74px`) | **PASS** |
| | **p=0.70** | 222 px | 61.63% | Gate 5(b) 선형 이동 (`top: 222px > 163px`) | **PASS** |
| | **p=0.78** | 281 px | 18.35% | Gate 5(b) 슬롯 도달 (`top: 281px > 222px`) | **PASS** |
| | **p=1.00** | 281 px | 18.35% | Gate 5(c) Region B = **83.78%** (≥ 50%), 금액 교차 = **0 px** | **PASS** |
| **t757** (757×900) | **p=0.32** | - | - | Headline Opacity = **0.0003** (≤ 0.05) | **PASS** |
| | **p=0.40** | 646 px | 62.29% | Gate 5(a) 보드 하단 60px 띠 = **92.01%** (14,354 px) | **PASS** |
| | **p=0.50** | 80 px | 62.19% | Gate 5(b) 하강 시작 (`top: 80px`) | **PASS** |
| | **p=0.62** | 177 px | 62.57% | Gate 5(b) 선형 이동 (`top: 177px > 80px`) | **PASS** |
| | **p=0.70** | 241 px | 61.96% | Gate 5(b) 선형 이동 (`top: 241px > 177px`) | **PASS** |
| | **p=0.78** | 307 px | 18.27% | Gate 5(b) 슬롯 도달 (`top: 307px > 241px`) | **PASS** |
| | **p=1.00** | 307 px | 18.27% | Gate 5(c) Region B = **82.54%** (≥ 50%), 금액 교차 = **0 px** | **PASS** |
| **d1280** (1280×800) | **p=0.32** | - | - | Headline Opacity = **0.0003** (≤ 0.05) | **PASS** |
| | **p=0.40** | 654 px | 71.48% | Gate 5(a) 보드 하단 60px 띠 = **92.01%** (14,354 px) | **PASS** |
| | **p=0.50** | 72 px | 61.05% | Gate 5(b) 하강 시작 (`top: 72px`) | **PASS** |
| | **p=0.62** | 148 px | 62.56% | Gate 5(b) 선형 이동 (`top: 148px > 72px`) | **PASS** |
| | **p=0.70** | 203 px | 61.43% | Gate 5(b) 선형 이동 (`top: 203px > 148px`) | **PASS** |
| | **p=0.78** | 257 px | 18.27% | Gate 5(b) 슬롯 도달 (`top: 257px > 203px`) | **PASS** |
| | **p=1.00** | 257 px | 18.27% | Gate 5(c) Region B = **82.54%** (≥ 50%), 금액 교차 = **0 px** | **PASS** |

---

## 3. RAW GATE JSON 전문 (`check_card_path.py`)

```json
{
  "viewports": {
    "m375": {
      "0.4": {
        "card_rect": { "left": 81, "top": 531, "width": 213, "height": 139.78, "bottom": 670.78 },
        "card_blue_ratio": 0.6213,
        "card_blue_cnt": 18528,
        "detected_top": 534,
        "strip_60px_blue_ratio": 0.9129
      },
      "0.5": {
        "card_rect": { "left": 81, "top": 71, "width": 213, "height": 139.78, "bottom": 210.78 },
        "card_blue_ratio": 0.6281,
        "card_blue_cnt": 18730,
        "detected_top": 74
      },
      "0.62": {
        "card_rect": { "left": 81, "top": 160, "width": 213, "height": 139.78, "bottom": 299.78 },
        "card_blue_ratio": 0.6233,
        "card_blue_cnt": 18586,
        "detected_top": 163
      },
      "0.7": {
        "card_rect": { "left": 81, "top": 219, "width": 213, "height": 139.78, "bottom": 358.78 },
        "card_blue_ratio": 0.6163,
        "card_blue_cnt": 18379,
        "detected_top": 222
      },
      "0.78": {
        "card_rect": { "left": 81, "top": 278, "width": 213, "height": 139.78, "bottom": 417.78 },
        "card_blue_ratio": 0.1835,
        "card_blue_cnt": 5471,
        "detected_top": 281
      },
      "1.0": {
        "card_rect": { "left": 81, "top": 278, "width": 213, "height": 139.78, "bottom": 417.78 },
        "card_blue_ratio": 0.1835,
        "card_blue_cnt": 5471,
        "detected_top": 281,
        "region_B_ratio": 0.8378,
        "region_B_blue_ratio": 0.8286,
        "amount_blue_ratio": 0.0,
        "amount_blue_cnt": 0
      }
    },
    "t757": {
      "0.4": {
        "card_rect": { "left": 248.5, "top": 643, "width": 260, "height": 170.625, "bottom": 813.625 },
        "card_blue_ratio": 0.6229,
        "card_blue_cnt": 27694,
        "detected_top": 646,
        "strip_60px_blue_ratio": 0.9201
      },
      "0.5": {
        "card_rect": { "left": 248.5, "top": 77, "width": 260, "height": 170.625, "bottom": 247.625 },
        "card_blue_ratio": 0.6219,
        "card_blue_cnt": 27649,
        "detected_top": 80
      },
      "0.62": {
        "card_rect": { "left": 248.5, "top": 174, "width": 260, "height": 170.625, "bottom": 344.625 },
        "card_blue_ratio": 0.6257,
        "card_blue_cnt": 27820,
        "detected_top": 177
      },
      "0.7": {
        "card_rect": { "left": 248.5, "top": 238, "width": 260, "height": 170.625, "bottom": 408.625 },
        "card_blue_ratio": 0.6196,
        "card_blue_cnt": 27549,
        "detected_top": 241
      },
      "0.78": {
        "card_rect": { "left": 248.5, "top": 303, "width": 260, "height": 170.625, "bottom": 473.625 },
        "card_blue_ratio": 0.1827,
        "card_blue_cnt": 8122,
        "detected_top": 307
      },
      "1.0": {
        "card_rect": { "left": 248.5, "top": 303, "width": 260, "height": 170.625, "bottom": 473.625 },
        "card_blue_ratio": 0.1827,
        "card_blue_cnt": 8122,
        "detected_top": 307,
        "region_B_ratio": 0.8254,
        "region_B_blue_ratio": 0.8189,
        "amount_blue_ratio": 0.0,
        "amount_blue_cnt": 0
      }
    },
    "d1280": {
      "0.4": {
        "card_rect": { "left": 510, "top": 651, "width": 260, "height": 170.625, "bottom": 821.625 },
        "card_blue_ratio": 0.7148,
        "card_blue_cnt": 27692,
        "detected_top": 654,
        "strip_60px_blue_ratio": 0.9201
      },
      "0.5": {
        "card_rect": { "left": 510, "top": 65, "width": 260, "height": 170.625, "bottom": 235.625 },
        "card_blue_ratio": 0.6105,
        "card_blue_cnt": 27142,
        "detected_top": 72
      },
      "0.62": {
        "card_rect": { "left": 510, "top": 145, "width": 260, "height": 170.625, "bottom": 315.625 },
        "card_blue_ratio": 0.6256,
        "card_blue_cnt": 27815,
        "detected_top": 148
      },
      "0.7": {
        "card_rect": { "left": 510, "top": 199, "width": 260, "height": 170.625, "bottom": 369.625 },
        "card_blue_ratio": 0.6143,
        "card_blue_cnt": 27314,
        "detected_top": 203
      },
      "0.78": {
        "card_rect": { "left": 510, "top": 253, "width": 260, "height": 170.625, "bottom": 423.625 },
        "card_blue_ratio": 0.1827,
        "card_blue_cnt": 8122,
        "detected_top": 257
      },
      "1.0": {
        "card_rect": { "left": 510, "top": 253, "width": 260, "height": 170.625, "bottom": 423.625 },
        "card_blue_ratio": 0.1827,
        "card_blue_cnt": 8122,
        "detected_top": 257,
        "region_B_ratio": 0.8254,
        "region_B_blue_ratio": 0.8189,
        "amount_blue_ratio": 0.0,
        "amount_blue_cnt": 0
      }
    }
  },
  "all_passed": true,
  "headline_opacity_032": {
    "m375": 0,
    "t757": 0.00032,
    "d1280": 0.00032
  },
  "errors": [],
  "screenshots_count": 18
}
```

---

## 4. 검증 파이프라인 실제 실행 결과

### (1) 아티팩트 및 규격 검증 (`node ../customer-home/scripts/check-artifacts.mjs P2`)
```bash
$ node ../customer-home/scripts/check-artifacts.mjs P2
✅ [check-artifacts] Batch P2: PASS (files, grep, wired, absent, maxLines, minCount verified)
# Exit Code: 0
```

### (2) TypeScript 무결성 검증 (`npm run check`)
```bash
$ npm run check
> partner-growth-studio@1.0.0 check
> tsc --noEmit
# 0 Errors (Exit Code: 0)
```

### (3) 단위 테스트 검증 (`npx vitest run`)
```bash
$ npx vitest run
 Test Files  45 passed (45)
      Tests  183 passed (183)
# 100% Pass (Exit Code: 0)
```

### (4) 프로덕션 빌드 번들링 검증 (`npm run build`)
```bash
$ npm run build
vite v7.3.6 building client environment for production...
✓ 2494 modules transformed.
dist\index.js  53.4kb
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
# Exit Code: 0
```

### (5) 브라우저 픽셀 게이트 검증 (`python ../_prod_batches/P2/check_card_path.py`)
```bash
$ python ../_prod_batches/P2/check_card_path.py
[*] Starting vite preview on port 4192...
[*] Server is up and ready.

[*] Testing Viewport m375 (375x812)...
  [PASS] m375: headline opacity at 0.32 is 0 (<= 0.05)
  [PASS] m375 p=0.40 Gate 5(a): Blue pixels present in 60px strip below board (91.3%, 11667 px)
  [PASS] m375 p=1.0 Gate 5(c): Region B ratio = 83.8% (>= 50%, blue=82.9%)
  [PASS] m375 p=1.0 Gate 5(c): Amount text rect blue pixels = 0 (0 intersection)
  [PASS] m375 Gate 5(b): Monotonically increasing card tops: 0.50(74px) < 0.62(163px) < 0.70(222px) <= 0.78(281px)

[*] Testing Viewport t757 (757x900)...
  [PASS] t757: headline opacity at 0.32 is 0.00032 (<= 0.05)
  [PASS] t757 p=0.40 Gate 5(a): Blue pixels present in 60px strip below board (92.0%, 14354 px)
  [PASS] t757 p=1.0 Gate 5(c): Region B ratio = 82.5% (>= 50%, blue=81.9%)
  [PASS] t757 p=1.0 Gate 5(c): Amount text rect blue pixels = 0 (0 intersection)
  [PASS] t757 Gate 5(b): Monotonically increasing card tops: 0.50(80px) < 0.62(177px) < 0.70(241px) <= 0.78(307px)

[*] Testing Viewport d1280 (1280x800)...
  [PASS] d1280: headline opacity at 0.32 is 0.00032 (<= 0.05)
  [PASS] d1280 p=0.40 Gate 5(a): Blue pixels present in 60px strip below board (92.0%, 14354 px)
  [PASS] d1280 p=1.0 Gate 5(c): Region B ratio = 82.5% (>= 50%, blue=81.9%)
  [PASS] d1280 p=1.0 Gate 5(c): Amount text rect blue pixels = 0 (0 intersection)
  [PASS] d1280 Gate 5(b): Monotonically increasing card tops: 0.50(72px) < 0.62(148px) < 0.70(203px) <= 0.78(257px)

[*] Terminating preview server...

[PASS] All checks passed successfully! (18 screenshots taken)
# Exit Code: 0
```

---

## 5. 수정 파일 목록 및 200줄 규칙 점검

| 파일 경로 | 수정 목적 | 실제 라인 수 | 200줄 규칙 준수 |
|---|---|---|---|
| [`HeroScrollSequence.tsx`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/HeroScrollSequence.tsx) | 제목 페이드 0.22~0.32, 시퀀스 레벨 `HeroSlotCard` 및 `useHeroSlotCardMotionValues` 구현 (`clipPath: cardClip`, `zIndex: 32`) | 190 lines | **PASS (≤ 200)** |
| [`HeroScrollSequence.test.tsx`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/HeroScrollSequence.test.tsx) | 제목 페이드 0.32 소멸 검증, `HeroSlotCard` 진행도별 모션값 및 DOM 렌더 단언 | 188 lines | **PASS (≤ 200)** |
| [`heroLayout.ts`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/heroLayout.ts) | `getHeroSlotCardLayout` 추가 (뷰포트별 지갑 실제 렌더 위치 기반 `slotY`, `finalTop`, `startTop` 계산) | 169 lines | **PASS (≤ 200)** |
| [`heroLayout.test.ts`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/heroLayout.test.ts) | 375, 757, 1280 뷰포트 레이아웃 단위 테스트 추가 | 120 lines | **PASS (≤ 200)** |
| [`WalletArt.tsx`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.tsx) | 내부 슬롯 카드 삭제(중복 렌더 방지), 베이스 이미지 + 하단 플랩 2겹 구조 및 금액 오버레이 유지 | 91 lines | **PASS (≤ 200)** |
| [`WalletArt.test.tsx`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.test.tsx) | 내부 슬롯 카드 부재 및 지갑 2겹 구조, z-index 단언 | 86 lines | **PASS (≤ 200)** |
| [`WalletCard.tsx`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletCard.tsx) | 금액 오버레이를 `top-[52%]` (50~68% 안전 영역)로 이동하여 슬롯 카드와 분리 | 187 lines | **PASS (≤ 200)** |
| [`WalletCard.test.tsx`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletCard.test.tsx) | 내부 슬롯 카드 부재 및 52% 금액 오버레이 위치 단언 | 196 lines | **PASS (≤ 200)** |
| [`check_card_path.py`](file:///C:/tmp/cw-wt-p1/_prod_batches/P2/check_card_path.py) | Playwright Chrome 18장 스크린샷 픽셀 샘플링 자동 검증 스크립트 신규 작성 | 315 lines | **PASS** |

---

## 6. 범위 밖이라 수정하지 않은 발견 사항

- **`check:assets` 실패 건 (`brand\wallet-front.webp` 327.7 KB > 200 KB)**:
  - `P2-IMG-ASSET` 및 `P2-IMG-ASSET2` 배치 커밋(`b12f311`, `c87889a`)에서 생성된 실사 WebP 에셋 크기 건.
  - 사용자 지침 및 `PLAN.md` 규칙 37번(`이미지 수정 금지`)과 `owns` 파일 경계 제약에 따라 이미지를 임의 변형/압축하지 않고 원본을 보존함.
  - 타입 무결성(`npm run check`), 전체 단위 테스트(`npx vitest run`, 183건), 빌드(`npm run build`), 게이트(`check_card_path.py`, 18장)는 모두 100% PASS.
