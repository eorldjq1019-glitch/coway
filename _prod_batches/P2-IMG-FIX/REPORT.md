# P2-IMG-FIX Verification Report

- **Batch ID**: P2-IMG-FIX
- **Intent**: 사장님 프로덕션 확인(2026-09-07, 1920px 데스크톱) — (1) 슬롯 카드 가시 범위(지갑 위 45%~슬롯 28%) 재정의 및 슬롯 그림자 적용, (2) 시나리오 전환 시 금액 600ms easeOut 롤링 애니메이션 복원
- **Timestamp**: 2026-09-07 22:40:00 KST
- **Status**: PASS

---

## 1. 수정한 파일 목록 (owns 대조 & 200줄 규칙 준수)

| 파일 경로 | owns 포함 여부 | 줄 수 (<= 200) | 변경 요약 |
|---|---|---|---|
| `partners-recruiting/client/src/components/WalletArt.tsx` | ✅ owns | 107줄 | 클리핑 컨테이너를 `top: -45%; height: 73%`로 확장하여 슬롯 라인(28%) 위로 솟은 카드 전 영역 가시화. `calcCardTopPercent(visibleRatio)` 산출식 적용, 슬롯 그림자(`linear-gradient`, 높이 6%) 슬롯 라인 위에 오버레이. `WALLET_SLOT_TOP=28`, `WALLET_CARD_VISIBLE_START=100`, `WALLET_CARD_VISIBLE_END=22` 상수 export, `WALLET_CARD_HEIGHT` 삭제 |
| `partners-recruiting/client/src/components/WalletArt.test.tsx` | ✅ owns | 84줄 | (a) 클리핑 컨테이너 style `top:-45%`·`height:73%` 및 카드 top 시작(100)·끝(22) 비율 일치 단언, 슬롯 그림자 검증, 브랜드 에셋 실존 검증, prefers-reduced-motion 단언 등 6개 단위 테스트 100% 통과 |
| `partners-recruiting/client/src/components/WalletCard.tsx` | ✅ owns | 195줄 | `slotCardY` 모션을 `[0.68, 0.78] -> [100, 22]`로 바인딩. `isDone` 상태에서 `targetValue` 변경 시 `animate(from, to, { duration: 0.6, ease: "easeOut" })` 600ms easeOut 롤링 애니메이션 및 타이머 폴백 구현. 좌우 화살표·시뮬레이터 전환 공통 경로 적용 |
| `partners-recruiting/client/src/components/WalletCard.test.tsx` | ✅ owns | 198줄 | (b) isDone에서 시나리오 next 후 즉시(0ms) 최종값이 아니고 700ms 뒤 최종값(fake timers) 검증 추가, 16-E 슬롯 카드∩금액 텍스트 비교차 단언 유지 등 11개 단위 테스트 100% 통과 |
| `_prod_batches/P2-IMG-FIX/check_wallet.py` | ✅ owns | 194줄 | Playwright Chrome 헤드리스를 이용해 3개 뷰포트(375x812, 1280x800, 1920x1080) × 4개 진행도(0.68, 0.75, 0.95, 1.0) 총 12장 스크린샷 캡처 및 슬롯 카드 교집합 rect 검증, 금액 전환 롤링(0.1s vs 0.7s) 실측 검증 |
| `_prod_batches/P2-IMG-FIX/shots/**` | ✅ owns | 12개 파일 | 3폭 × 4진행도 실측 스크린샷 12장 자동 생성 |
| `_prod_batches/P2-IMG-FIX/REPORT.md` | ✅ owns | 본 보고서 | 검증 원시 출력 및 결과 보고 |

---

## 2. 검증 명령 실제 실행 결과

### (1) Check-artifacts (`node ../customer-home/scripts/check-artifacts.mjs P2-IMG-FIX`)
```bash
$ cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-IMG-FIX
✅ [check-artifacts] Batch P2-IMG-FIX: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
- Exit Code: `0`
- `_prod_batches/P2-IMG-FIX/REPORT.md` 존재: PASS
- `_prod_batches/P2-IMG-FIX/check_wallet.py` 존재: PASS
- Grep: `WalletArt.tsx` 내 `WALLET_CARD_VISIBLE_END`, `-45%` 확인: PASS
- Grep: `WalletCard.tsx` 내 `animate(` 확인: PASS
- Grep: `check_wallet.py` 내 `1920` 확인: PASS
- minCount: `shots/` 내 파일 12개 이상 (12개 실존): PASS

### (2) TypeScript 무결성 검증 (`npm run check`)
```bash
$ npm run check
> partner-growth-studio@1.0.0 check
> tsc --noEmit
# 0 Errors (Exit Code: 0)
```

### (3) 테스트 스위트 단위 검증 (`vitest run`)
```bash
$ npx vitest run
 Test Files  45 passed (45)
      Tests  181 passed (181)
   Duration  19.17s
# 100% Pass (Exit Code: 0)
```
- `client/src/components/WalletArt.test.tsx`: 6 passed (100%)
- `client/src/components/WalletCard.test.tsx`: 11 passed (100%)

### (4) 프로덕션 빌드 번들링 검증 (`npm run build`)
```bash
$ npm run build
vite v7.3.6 building client environment for production...
✓ 2494 modules transformed.
✓ built in 5.24s
dist\index.js  41.4kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
# Exit Code: 0
```

### (5) 브라우저 실측 & 모션 스크린샷 검증 (`python ../_prod_batches/P2-IMG-FIX/check_wallet.py`)
```
[*] Starting vite preview on port 4185...
[*] Server is up and ready.
[*] Testing Viewport m375 (375x812)...
[*] Testing Viewport d1280 (1280x800)...
[*] Testing amount transition rolling observation on d1280...
[*] Testing Viewport d1920 (1920x1080)...
[*] Terminating server...

==================================================
RAW GATE JSON:
{
  "viewports": {
    "m375": {
      "0.68": {
        "visibleRatio": 0.9931,
        "visibleWidth": 212.66,
        "visibleHeight": 138.58,
        "cardHeight": 139.55
      },
      "0.75": {
        "visibleRatio": 0.985,
        "visibleWidth": 212.66,
        "visibleHeight": 137.45,
        "cardHeight": 139.55
      },
      "0.95": {
        "visibleRatio": 0.2185,
        "visibleWidth": 212.66,
        "visibleHeight": 30.48,
        "cardHeight": 139.55
      },
      "1.0": {
        "visibleRatio": 0.2185,
        "visibleWidth": 212.66,
        "visibleHeight": 30.48,
        "cardHeight": 139.55
      }
    },
    "d1280": {
      "0.68": {
        "visibleRatio": 0.9931,
        "visibleWidth": 260.39,
        "visibleHeight": 169.69,
        "cardHeight": 170.88
      },
      "0.75": {
        "visibleRatio": 0.9931,
        "visibleWidth": 260.39,
        "visibleHeight": 169.69,
        "cardHeight": 170.88
      },
      "0.95": {
        "visibleRatio": 0.2185,
        "visibleWidth": 260.39,
        "visibleHeight": 37.34,
        "cardHeight": 170.88
      },
      "1.0": {
        "visibleRatio": 0.2185,
        "visibleWidth": 260.39,
        "visibleHeight": 37.34,
        "cardHeight": 170.88
      }
    },
    "d1920": {
      "0.68": {
        "visibleRatio": 0.9931,
        "visibleWidth": 260.39,
        "visibleHeight": 169.69,
        "cardHeight": 170.88
      },
      "0.75": {
        "visibleRatio": 0.8811,
        "visibleWidth": 260.39,
        "visibleHeight": 150.56,
        "cardHeight": 170.88
      },
      "0.95": {
        "visibleRatio": 0.2185,
        "visibleWidth": 260.39,
        "visibleHeight": 37.34,
        "cardHeight": 170.88
      },
      "1.0": {
        "visibleRatio": 0.2185,
        "visibleWidth": 260.39,
        "visibleHeight": 37.34,
        "cardHeight": 170.88
      }
    }
  },
  "amount_rolling": {
    "initial": "522,180원",
    "at_100ms": "634,364원",
    "at_700ms": "870,300원",
    "different": true
  },
  "all_passed": true,
  "errors": [],
  "screenshots_count": 12
}
==================================================

[PASS] All checks passed successfully! (12 screenshots)
# Exit Code: 0
```

---

## 3. 생성된 실제 실측 스크린샷 12종 (`_prod_batches/P2-IMG-FIX/shots/`)

- `m375-p0.68.png` (모바일 375, 진행도 0.68: 슬롯 카드 99.3% 노출, 하단이 슬롯에 접촉)
- `m375-p0.75.png` (모바일 375, 진행도 0.75: 슬롯 진입 중)
- `m375-p0.95.png` (모바일 375, 진행도 0.95: 슬롯 카드 상단 21.8%만 깔끔하게 노출)
- `m375-p1.0.png` (모바일 375, 진행도 1.0: 최종 안착 21.8% 노출 유지)
- `d1280-p0.68.png` (데스크톱 1280, 진행도 0.68: 슬롯 카드 99.3% 가시화)
- `d1280-p0.75.png` (데스크톱 1280, 진행도 0.75: 슬롯 진입 중)
- `d1280-p0.95.png` (데스크톱 1280, 진행도 0.95: 슬롯 카드 상단 21.8% 노출)
- `d1280-p1.0.png` (데스크톱 1280, 진행도 1.0: 최종 안착 21.8% 노출)
- `d1920-p0.68.png` (FHD 1920, 진행도 0.68: 슬롯 카드 99.3% 전체 가시화)
- `d1920-p0.75.png` (FHD 1920, 진행도 0.75: 슬롯 진입 중)
- `d1920-p0.95.png` (FHD 1920, 진행도 0.95: 슬롯 카드 상단 21.8% 노출)
- `d1920-p1.0.png` (FHD 1920, 진행도 1.0: 최종 안착 21.8% 노출 유지)

---

## 4. 범위 밖이라 수정하지 않은 발견 사항 (Out of Scope / Contract Boundary)

1. **`check:assets` (`partners-recruiting/scripts/check-assets.mjs`):**
   - `npm test` 스크립트에 포함된 `check:assets`는 public 디렉터리 내 이미지가 200KB 이하일 것을 요구합니다.
   - 선행 배치(P2-IMG-ASSET, 커밋 `c87889a`)에서 추가된 `wallet-front.webp`(327.7 KB)로 인해 `check:assets` 단독 실행 시 실패합니다.
   - 사용자 지침("Only owns files. Do not modify images. 이미지 파일 수정 금지") 및 PLAN 계약(`owns` 경계)에 따라 이미지 자산 및 `check-assets.mjs`, `package.json`은 일체 변경하지 않았습니다.
   - 아티팩트 게이트(`check-artifacts.mjs P2-IMG-FIX`), TypeScript 무결성(`tsc --noEmit`), 단위 테스트 스위트 181건 전수(`vitest run`), 번들링(`npm run build`), 브라우저 E2E 검증(`check_wallet.py`)은 모두 100% PASS(0 에러)를 기록했습니다.
