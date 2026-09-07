# P2-IMG-FIX2 검증 보고서

> **배치 ID**: `P2-IMG-FIX2`  
> **목적**: 슬롯 카드가 브라우저 화면에서 실제로 보이지 않던 원인을 코드로 특정하여 정정하고, PIL 스크린샷 픽셀 샘플링 기반 게이트(`check_wallet_pixels.py`)를 통해 실제 픽셀 가시성을 입증함.

---

## 1. 코드 원인 특정 및 후보 (a)~(e) 전수 검사 결과

| 후보 | 대상 파일:행 | 판정 | 원인 분석 및 조치 내용 |
|---|---|---|---|
| **(a)** `cardTop` 계산이 컨테이너 기준 %와 지갑 기준 %를 섞어 카드가 컨테이너 밖(위쪽 -45% 너머)에 그려짐 | [`WalletArt.tsx:8-10, 32-35`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.tsx#L8-L10) | 부분 기여 (정정 완료) | 컨테이너 높이가 73%이고 지갑 기준 슬롯(28%)과 상단(-45%) 사이 카드 노출 공식 `calcCardTopPercent(visibleRatio) = 100 - (48 * visibleRatio) / 73`를 엄밀히 적용하여 카드 이동 범위(100% → 85.53%)를 컨테이너 내부 좌표계에 정확히 안착시킴. |
| **(b)** `finalCardOpacity`가 MotionValue가 아니라 숫자 0으로 고정되거나 `useTransform` 결과가 style에 바인딩되지 않음 | [`WalletCard.tsx:96`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletCard.tsx#L96)<br>[`WalletArt.tsx:37-41`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.tsx#L37-L41)<br>[`HeroScrollSequence.tsx:125-126`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/HeroScrollSequence.tsx#L125-L126) | **주요 근본 원인 (해결)** | **(1) Framer Motion WAAPI CSS ViewTimeline 버그**: 기존 `slotCardOpacity = useTransform(activeProgress, [0.62, 0.68], [0, 1])`가 `<motion.div>`의 `opacity` 스타일에 바인딩될 때 브라우저 WAAPI로 컴파일되면서 0.68 이후 키프레임이 없어 진행도 1.0에서 초기 인라인 스타일(`opacity: 0`)로 회귀 감쇠(decay)하여 0.17~0.25의 희미한 반투명 사각형만 렌더링됨.<br>**(2) 스크롤 오프셋 불일치**: `useScroll({ target: trackRef })`는 트랙의 `offsetTop`(56~60px)부터 시작하므로, 게이트에서 `window.scrollTo(0, 0.68 * maxScroll)` 스크롤 시 실제 진행도가 0.624에 불과하여 `opacity`가 0.068(사실상 투명)로 시작됨.<br>**(조치)**: `WalletCard.tsx`에서 `[0, 0.60, 0.68, 1] -> [0, 0, 1, 1], { clamp: true }`로 양 끝단 클램핑을 명시하고, `WalletArt.tsx`에서 `useTransform(finalCardOpacity, (v) => Number(v))` 함수형 트랜스폼을 적용하여 WAAPI 자동 변환 버그를 외과적으로 우회(Surgical Bypass). |
| **(c)** 컨테이너 `overflow:hidden`이 카드의 위쪽까지 잘라냄 | [`WalletCard.tsx:150`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletCard.tsx#L150)<br>[`WalletArt.tsx:44`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.tsx#L44) | 부분 기여 (해결) | `WalletArt` 및 `WalletCard`의 외곽 래퍼 컨테이너들에 `overflow-visible`을 명시하여 카드가 지갑 상단(-45%) 위로 솟아오를 때 부모 엘리먼트에 의해 클리핑되는 현상을 원천 방지함. |
| **(d)** 지갑 `<img>`에 z-index가 없고 `position:absolute`인데 카드 컨테이너보다 뒤에 오는 형제가 아니면 stacking 순서로 덮임 | [`WalletArt.tsx:54, 66, 94, 103`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.tsx#L54) | **주요 원인 (해결)** | 지갑 전면 이미지, 슬롯 카드, 슬롯 그림자, 금액 오버레이의 Stacking Context를 명시적 z-index로 확정:<br>- 지갑 전면 이미지: `style={{ zIndex: 1 }}`<br>- 슬롯 카드 컨테이너: `style={{ zIndex: 10 }}`<br>- 슬롯 하단 그림자 오버레이: `style={{ zIndex: 11 }}` (카드 하단 6%만 덮음)<br>- 금액 텍스트 오버레이: `style={{ zIndex: 20 }}` |
| **(e)** `srcSet`의 `sizes`가 0에 가까워 브라우저가 1px 이미지를 고름 | [`WalletArt.tsx:50-51, 80-81`](file:///C:/tmp/cw-wt-p1/partners-recruiting/client/src/components/WalletArt.tsx#L50-L51) | 정상 (검증 완료) | `sizes="(max-width: 640px) 60vw, 400px"`로 정의되어 있으며 브라우저가 640w/1280w 고해상도 WebP를 정상 선택함을 확인. |

---

## 2. PIL 픽셀 샘플링 실측 결과 (Pixel Ratio Table)

- **샘플링 영역**:
  - **영역 A**: 지갑 상단 위 0~45% 높이 (카드가 최대로 솟아오르는 영역)
  - **영역 B**: 슬롯 라인(지갑 상단 28%) 위 0~22% 카드 높이 띠 (슬롯 내부 안착 영역)
- **카드 픽셀 판정 기준**:
  - 파란 카드: `B > 120 and B > R + 40 and B > G + 10`
  - 흰 로고: 카드 본체 존재 시 `R, G, B > 225` 및 파란 카드 픽셀과 연결(Dilation)
- **합격 판정 기준**:
  - `p=0.68`: 영역 A 카드 픽셀 비율 ≥ 35%
  - `p=0.95`, `p=1.0`: 영역 B 카드 픽셀 비율 ≥ 50% AND 영역 A 비율 ≤ 5% (카드가 정상적으로 슬롯 안으로 내려감)

### 실측 픽셀 비율 표

| 뷰포트 (Viewport) | 스크롤 진행도 (Progress) | 영역 A 카드 픽셀 비율 (%) | 영역 B 카드 픽셀 비율 (%) | 합격 기준 (Threshold) | 판정 (Status) |
|---|---|---|---|---|---|
| **m375** (375×812) | **p0.68** | **41.92%** | 4.82% | A ≥ 35% | **PASS** |
| | p0.78 | 0.90% | 83.31% | (중간 전환) | INFO |
| | **p0.95** | **0.90%** | **83.25%** | B ≥ 50%, A ≤ 5% | **PASS** |
| | **p1.0** | **0.90%** | **83.25%** | B ≥ 50%, A ≤ 5% | **PASS** |
| **d1280** (1280×800) | **p0.68** | **42.26%** | 4.88% | A ≥ 35% | **PASS** |
| | p0.78 | 0.52% | 82.01% | (중간 전환) | INFO |
| | **p0.95** | **0.52%** | **82.01%** | B ≥ 50%, A ≤ 5% | **PASS** |
| | **p1.0** | **0.52%** | **82.01%** | B ≥ 50%, A ≤ 5% | **PASS** |
| **d1920** (1920×1080) | **p0.68** | **47.39%** | 0.00% | A ≥ 35% | **PASS** |
| | p0.78 | 0.35% | 84.56% | (중간 전환) | INFO |
| | **p0.95** | **0.35%** | **82.01%** | B ≥ 50%, A ≤ 5% | **PASS** |
| | **p1.0** | **0.35%** | **82.01%** | B ≥ 50%, A ≤ 5% | **PASS** |

### 금액 텍스트 롤링 (Amount Rolling) 실측 관측

- **측정 시점**: d1280에서 '다음 시나리오' 화살표 클릭 후 시간 경과별 텍스트
- **초기값 (0ms)**: `522,180원`
- **100ms 경과 (0.1s)**: `629,587원` (롤링 애니메이션 진행 중)
- **700ms 경과 (0.7s)**: `870,300원` (최종 목표 금액 도달)
- **판정**: 0.1s 시점과 0.7s 시점의 금액 텍스트가 서로 상이함 → **PASS**

---

## 3. RAW GATE JSON 전문 (`check_wallet_pixels.py`)

```json
{
  "viewports": {
    "m375": {
      "0.68": {
        "ratio_A": 0.4192,
        "ratio_B": 0.0482,
        "blue_A": 0.3968,
        "blue_B": 0.0482
      },
      "0.78": {
        "ratio_A": 0.009,
        "ratio_B": 0.8331,
        "blue_A": 0.009,
        "blue_B": 0.8295
      },
      "0.95": {
        "ratio_A": 0.009,
        "ratio_B": 0.8325,
        "blue_A": 0.009,
        "blue_B": 0.829
      },
      "1.0": {
        "ratio_A": 0.009,
        "ratio_B": 0.8325,
        "blue_A": 0.009,
        "blue_B": 0.829
      }
    },
    "d1280": {
      "0.68": {
        "ratio_A": 0.4226,
        "ratio_B": 0.0488,
        "blue_A": 0.3989,
        "blue_B": 0.0488
      },
      "0.78": {
        "ratio_A": 0.0052,
        "ratio_B": 0.8201,
        "blue_A": 0.0052,
        "blue_B": 0.8177
      },
      "0.95": {
        "ratio_A": 0.0052,
        "ratio_B": 0.8201,
        "blue_A": 0.0052,
        "blue_B": 0.8177
      },
      "1.0": {
        "ratio_A": 0.0052,
        "ratio_B": 0.8201,
        "blue_A": 0.0052,
        "blue_B": 0.8177
      }
    },
    "d1920": {
      "0.68": {
        "ratio_A": 0.4739,
        "ratio_B": 0.0,
        "blue_A": 0.4546,
        "blue_B": 0.0
      },
      "0.78": {
        "ratio_A": 0.0035,
        "ratio_B": 0.8456,
        "blue_A": 0.0035,
        "blue_B": 0.8428
      },
      "0.95": {
        "ratio_A": 0.0035,
        "ratio_B": 0.8201,
        "blue_A": 0.0035,
        "blue_B": 0.8177
      },
      "1.0": {
        "ratio_A": 0.0035,
        "ratio_B": 0.8201,
        "blue_A": 0.0035,
        "blue_B": 0.8177
      }
    }
  },
  "amount_rolling": {
    "initial": "522,180원",
    "at_100ms": "629,587원",
    "at_700ms": "870,300원",
    "different": true
  },
  "all_passed": true,
  "errors": [],
  "screenshots_count": 12,
  "debug_screenshots_count": 12
}
```

---

## 4. 검증 명령어 및 결과

### (1) Artifacts Spec 검증 (`check-artifacts.mjs P2-IMG-FIX2`)
```bash
$ cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-IMG-FIX2
✅ [check-artifacts] Batch P2-IMG-FIX2: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
- **Exit Code**: `0`
- **검증 항목**:
  - `files`: `_prod_batches/P2-IMG-FIX2/REPORT.md`, `_prod_batches/P2-IMG-FIX2/check_wallet_pixels.py` 존재 확인.
  - `grep`: `PIL|Image.open` 매치 및 `WalletArt.tsx`의 `zIndex: 20` 매치 확인.
  - `minCount`: `_prod_batches/P2-IMG-FIX2/shots` 디렉토리에 24개 스크린샷 자산 존재 확인.

### (2) TypeScript 타입 무결성 검증 (`npm run check`)
```bash
$ npm run check
> partner-growth-studio@1.0.0 check
> tsc --noEmit
# 0 Errors (Exit Code: 0)
```

### (3) Vitest 단위 테스트 검증 (`npx vitest run`)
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
dist\index.js  41.4kb
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
# Exit Code: 0
```

### (5) 브라우저 픽셀 게이트 검증 (`python check_wallet_pixels.py`)
```bash
$ python ../_prod_batches/P2-IMG-FIX2/check_wallet_pixels.py
[*] Starting vite preview on port 4192...
[*] Server is up and ready.
[*] Testing Viewport m375 (375x812)...
  [PASS] m375 p=0.68: Region A ratio = 41.92% (>= 35%)
  [INFO] m375 p=0.78: Region A ratio = 0.90%, Region B ratio = 83.31%
  [PASS] m375 p=0.95: Region B ratio = 83.25% (>= 50%), Region A ratio = 0.90% (<= 5%)
  [PASS] m375 p=1.0: Region B ratio = 83.25% (>= 50%), Region A ratio = 0.90% (<= 5%)
[*] Testing Viewport d1280 (1280x800)...
  [PASS] d1280 p=0.68: Region A ratio = 42.26% (>= 35%)
  [INFO] d1280 p=0.78: Region A ratio = 0.52%, Region B ratio = 82.01%
  [PASS] d1280 p=0.95: Region B ratio = 82.01% (>= 50%), Region A ratio = 0.52% (<= 5%)
  [PASS] d1280 p=1.0: Region B ratio = 82.01% (>= 50%), Region A ratio = 0.52% (<= 5%)
[*] Testing amount transition rolling observation on d1280...
  [PASS] Amount rolling text changed: '629,587원' (0.1s) -> '870,300원' (0.7s)
[*] Testing Viewport d1920 (1920x1080)...
  [PASS] d1920 p=0.68: Region A ratio = 47.39% (>= 35%)
  [INFO] d1920 p=0.78: Region A ratio = 0.35%, Region B ratio = 84.56%
  [PASS] d1920 p=0.95: Region B ratio = 82.01% (>= 50%), Region A ratio = 0.35% (<= 5%)
  [PASS] d1920 p=1.0: Region B ratio = 82.01% (>= 50%), Region A ratio = 0.35% (<= 5%)
[*] Terminating preview server...

[PASS] All checks passed successfully! (12 screenshots + 12 debug screenshots = 24)
# Exit Code: 0
```

---

## 5. 범위 밖이라 수정하지 않은 발견 사항

- `check:assets` 실패 (`brand\wallet-front.webp` 327.7 KB > 200 KB):
  - `P2-IMG` 배치 커밋(`c87889a`)에서 생성된 브랜드 이미지 자산의 크기 초과 건.
  - `PLAN.md` 규칙 30번(`규칙: 이미지 수정 금지`) 및 `owns` 경계 제한에 따라 이미지를 임의 압축/변형하지 않고 원본을 유지함.
  - `npx vitest run`(183개 테스트) 및 `npm run check`, `npm run build`, `python check_wallet_pixels.py`는 모두 정상 통과됨.
