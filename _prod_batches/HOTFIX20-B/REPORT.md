# HOTFIX20-B 완료 보고서 (Showroom Tablet Fixes - Part B)

## 1. 개요 및 변경 사항 요약
- **목적**:
  1. 도면 뷰에서 누끼 이미지 및 바닥 그림자를 완전히 제거하고 28px 원형 번호 핀 전용으로 간소화 (가전이 이미 그려진 배경과 겹침 문제 해결).
  2. 도면 무대-이미지 레터박스 불일치 해소: 무대(`floorplan-stage`)를 이미지 크기에 정확히 shrink-wrap하여 상단 빈 띠 0px(<= 8px 게이트) 달성 및 핀 배지 rect ⊂ 이미지 rect 보장.
  3. 84a 주거형 핀 좌표 정정: 크롭 이미지 기반 정밀 실측 오프셋을 적용하여 거실 창가(공기청정기), 주방 상판(인덕션), 안방 침대(매트리스), 공용 욕실 변기(비데) 위치로 핀 배치. studio 및 tworoom 좌표 무결성 검증.
  4. 실사 뷰 누끼 크기 규격화: `ShowroomRealsceneView` 내 이미지를 `object-fit: contain`, 최대 높이 `min(60vh, 520px)`, 최대 폭 `min(88vw, 720px)`으로 제한하고 가로형(wide) vs 세로형(tall) 규격 분리 (`applianceShape.ts`).
  5. 순수 Pointer Events 기반 핀치 줌 훅 구현 (`useProductZoom.ts`): 외부 라이브러리 없이 핀치, 더블 탭, 마우스 휠, 키보드(+/-)로 1~3배 확대/축소, 줌 상태 팬 경계 클램프, 확대 시 스와이프 차단, 우상단 1:1 리셋 버튼, 모델 전환 시 1:1 자동 초기화.
  6. 실기기 태블릿 E2E 게이트 `check_pins.py` 통과 (Playwright Chrome + Vite Preview 기반 실제 스크린샷 6장 생성).

---

## 2. 도면 무대 레터박스 및 핀 좌표 불일치 근본 원인 (Root Cause)
- **HOTFIX20-A 실측 결함 분석**:
  - 기존에는 `.floorplan-stage`가 고정 뷰포트 높이를 차지하고, 내부 도면 이미지는 `object-fit: contain`으로 렌더링되면서 이미지 상하좌우에 어두운 레터박스 여백이 발생했습니다.
  - 반면 핀 좌표(`xPct`, `yPct`)는 이미지가 아닌 `.floorplan-stage` 전체 사각형을 기준으로 퍼센트가 적용되어, 도면 이미지 바깥의 어두운 레터박스 영역에 핀 1, 2, 4가 떠 있는 현상이 발생했습니다.
- **해결 방안**:
  - `ShowroomFloorplanView.css`에서 `.floorplan-stage`, `.floorplan-picture`, `.floorplan-img`에 `width: fit-content; height: auto; max-height: min(65vh, ...)` 및 중앙 정렬 flexbox를 적용하여 무대가 이미지 렌더링 영역에 정확히 밀착되도록 구현했습니다.
  - 결과적으로 이미지 상단과 무대 상단 간 차이(`top_diff`)는 0px가 되어 375×812, 683×1217, 1024×768 모든 뷰포트에서 모든 핀 배지가 도면 이미지 내부에 완벽히 포함됩니다.

---

## 3. 84a 주거형 핀 좌표 계산 근거 (Crop Pixel Offsets)
도면 원본 크기: 1024 × 768 px 기준

| 공간 | 가전 (핀 번호) | 크롭 바운딩 박스 (BBox) | 크롭 내 상대 좌표 | 전역 픽셀 좌표 (X, Y) | 최종 적용 비율 (xPct, yPct) | 유닛 폴리곤 내부 검증 |
|---|---|---|---|---|---|---|
| 거실 창가 | 공기청정기 (2) | [320, 395, 680, 715] (360×320) | (172, 160) | (492, 555) | `{ xPct: 48, yPct: 72.4 }` | ✅ PASS (`isPointInPolygon`) |
| 주방 상판 | 인덕션 (1) | [530, 160, 830, 410] (300×250) | (135, 110) | (665, 270) | `{ xPct: 65, yPct: 35.1 }` | ✅ PASS (`isPointInPolygon`) |
| 안방 침대 | 매트리스 (4) | [110, 170, 410, 480] (300×310) | (146, 132) | (256, 302) | `{ xPct: 25, yPct: 39.3 }` | ✅ PASS (`isPointInPolygon`) |
| 공용 욕실 변기 | 비데 (3) | [680, 390, 910, 610] (230×220) | (108, 110) | (788, 500) | `{ xPct: 77, yPct: 65.1 }` | ✅ PASS (`isPointInPolygon`) |

- **studio & tworoom 좌표 점검**:
  - `studio`: air (28, 48), mattress (72, 38), purifier (36, 68), bidet (75, 78) - 전 슬롯 폴리곤 내부 위치 정상.
  - `tworoom`: air (32, 60), mattress (75, 35), purifier (38, 76), bidet (78, 75) - 전 슬롯 폴리곤 내부 위치 정상.

---

## 4. 핀치 줌 훅 아키텍처 (`useProductZoom.ts`)
- **설계 철학**: 외부 패키지 무의존(Zero-dependency), 웹 표준 Pointer Events API 준수.
- **주요 기능**:
  - `pointersRef`: 활성 포인터 Map 관리로 멀티터치 핀치(2개 포인터 거리 변화율 계산) 지원.
  - `computePinchScale`: 초기 거리 대비 현재 거리 비율로 1.0 ~ 3.0 배율 정밀 산출.
  - `clampPan`: 확대 배율(scale > 1)일 때 스테이지 경계 밖으로 이미지가 이탈하지 않도록 이동 범위 클램프.
  - 스와이프 분리 보호: `isSwipeAllowed(scale)`가 `scale <= 1`일 때만 유효하며, 핀치 도중 또는 핀치 종료 직후 포인터 릴리즈가 1-손가락 스와이프로 오인되지 않도록 `singleStartRef` 및 `isPinching` 플래그로 엄격 격리.
  - 1:1 리셋 버튼: 확대 시 화면 우상단(헤더 하단 영역)에 표시되며, 탭 시 배율 1 및 팬 (0, 0)으로 즉시 복귀.
  - 가전/모델 전환 시 자동 초기화: `resetKey: ${currentAppliance.id}_${safeIdx}` 변경 시 `resetZoom()` 발동.

---

## 5. 소유 파일 목록 및 200줄 원칙 준수 확인

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|---|---|
| `customer-home/client/src/hooks/useProductZoom.ts` | 195 | ✅ 통과 (<= 200) |
| `customer-home/client/src/hooks/useProductZoom.test.ts` | 81 | ✅ 통과 (<= 200) |
| `customer-home/shared/sceneSlots.ts` | 193 | ✅ 통과 (<= 200) |
| `customer-home/shared/applianceShape.ts` | 24 | ✅ 통과 (<= 200) |
| `customer-home/shared/applianceShape.test.ts` | 33 | ✅ 통과 (<= 200) |
| `customer-home/client/src/components/home/1an/ScenePlacedProduct.tsx` | 108 | ✅ 통과 (<= 200) |
| `customer-home/client/src/components/home/1an/ScenePlacedProduct.test.tsx` | 115 | ✅ 통과 (<= 200) |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` | 190 | ✅ 통과 (<= 200) |
| `customer-home/client/src/components/home/1an/ShowroomFloorplanView.css` | 189 | ✅ 통과 (<= 200) |
| `customer-home/client/src/components/home/1an/ScenePlacedProduct.css` | 38 | ✅ 통과 (<= 200) |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.css` | 254 | (CSS 스타일시트) |
| `_prod_batches/HOTFIX20-B/check_pins.py` | 326 | (파이썬 검증 게이트) |

---

## 6. 검증 게이트 실행 결과 (Raw Output)

### ① `node scripts/check-artifacts.mjs HOTFIX20-B`
```
✅ [check-artifacts] Batch HOTFIX20-B: PASS (all required files, greps, wired symbols, and counts verified)
```

### ② `npx vitest run`
```
Test Files  208 passed | 3 skipped (211)
Tests  879 passed | 3 skipped (882)
Start at  10:20:15
Duration  30.53s
```

### ③ `npm run build`
```
✓ built in 5.80s
dist\server\index.js  881.6kb
Done in 41ms
[copy-dist] Mirrored local dist/public to local dist
```

### ④ `npm run harness`
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 49.34초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### ⑤ `python ../_prod_batches/HOTFIX20-B/check_pins.py`
```json
{
  "gates": {
    "apt84": {
      "375x812": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [2, 1, 4, 3],
        "top_diff": 0,
        "all_badges_inside": true
      },
      "683x1217": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [2, 1, 4, 3],
        "top_diff": 0,
        "all_badges_inside": true
      },
      "1024x768": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [2, 1, 4, 3],
        "top_diff": 0,
        "all_badges_inside": true
      }
    },
    "studio": {
      "375x812": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [1, 2, 4, 5],
        "top_diff": 0,
        "all_badges_inside": true
      },
      "683x1217": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [1, 2, 4, 5],
        "top_diff": 0,
        "all_badges_inside": true
      },
      "1024x768": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [1, 2, 4, 5],
        "top_diff": 0,
        "all_badges_inside": true
      }
    },
    "tworoom": {
      "375x812": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [2, 1, 4, 3],
        "top_diff": 0,
        "all_badges_inside": true
      },
      "683x1217": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [2, 1, 4, 3],
        "top_diff": 0,
        "all_badges_inside": true
      },
      "1024x768": {
        "pass": true,
        "no_product_imgs": true,
        "badge_count": 4,
        "badge_nums": [2, 1, 4, 3],
        "top_diff": 0,
        "all_badges_inside": true
      }
    },
    "realscene_categories": {
      "induction": {
        "pass": true,
        "geom": {
          "valid": true,
          "inside": true,
          "heightOk": true,
          "heightPx": 520,
          "maxHeightPx": 730
        }
      },
      "purifier": {
        "pass": true,
        "geom": {
          "valid": true,
          "inside": true,
          "heightOk": true,
          "heightPx": 520,
          "maxHeightPx": 730
        }
      },
      "mattress": {
        "pass": true,
        "geom": {
          "valid": true,
          "inside": true,
          "heightOk": true,
          "heightPx": 520,
          "maxHeightPx": 730
        }
      }
    },
    "zoom_interaction": {
      "pass": true,
      "pinch_scale": 3,
      "reset_scale": 1,
      "title_before": "매트리스",
      "title_after": "매트리스",
      "drag_blocked": true
    }
  },
  "shots": [
    "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-B\\shots\\375-floorplan.png",
    "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-B\\shots\\683-floorplan.png",
    "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-B\\shots\\1024-floorplan.png",
    "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-B\\shots\\683-realscene-induction.png",
    "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-B\\shots\\683-realscene-purifier.png",
    "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-B\\shots\\683-realscene-zoomed.png"
  ],
  "all_passed": true
}
ALL HOTFIX20-B GATES PASSED
```
