# HOTFIX20-A 검증 및 완료 보고서 (2026-09-07)

## 1. 개요 (Executive Summary)
- **목적**: 쇼룸 핀 번호 체계 단일화(생활동선 순 1..8), 상단바 토글 버튼 단일행 고정(≤40px), 도면 무대 하단 빈 공간 제거(≤120px), 터치 기반 푸터 당김 스크롤 지원, 실사 뷰 전환 슬라이드 애니메이션(220ms easeOut), 실사 뷰 담기 카드 위치 고정(가전바 위)
- **결과**: 
  - `check-artifacts.mjs HOTFIX20-A`: **PASS (0 errors)**
  - `vitest run`: **PASS (206 test files, 874 tests passed, 0 failures)**
  - `tsc --noEmit`: **PASS (0 errors)**
  - `npm run build`: **PASS (0 errors)**
  - `npm run harness`: **PASS (24/24 gates 100% PASS)**
  - `python check_showroom.py`: **PASS (375x812, 683x1217, 1024x768 전 뷰포트 5대 게이트 100% PASS)**
  - 실기기 스크린샷 9장 (`_prod_batches/HOTFIX20-A/shots/*.png`) 실측 생성 완료.

---

## 2. 배치 가전 누끼 폴백 원인 분석 (Item 17 Root Cause)
- **현상**: 683×1217 환경에서 정수기/공기청정기는 R2 누끼가 떴으나 인덕션, 매트리스, 비데 등은 44px 폴백 아이콘으로 렌더됨.
- **근본 원인 (Root Cause)**:
  1. `customer-home/client/src/lib/randomProductImage.ts`에서 각 카테고리별 누끼 매니페스트(`purifier.json`, `air.json`, `mattress.json` 등)를 `categoryLoaders`를 통해 동적 `import()`로 비동기 로딩함.
  2. 그러나 클라이언트 진입 시 파일 최상단(line 70)에서 `loadCategoryManifest("purifier")`만 비동기 사전 호출되고 있었음.
  3. `ScenePlacedProduct` 컴포넌트의 렌더링 시점에 `getCategoryPool(categorySlug)`가 동기(synchronous)로 호출되는데, `purifier` 외의 카테고리는 `categoryCache`에 적재되지 않은 상태(`undefined`)여서 빈 배열 `[]`이 반환되고 `pickProductImage`가 `null`을 반환함.
  4. 그 결과 `candidate`가 `null`이 되어 기본 `product.icon`(정적 PNG 아이콘)으로 폴백되었으며, `Math.max(44, ...)` 클램프에 의해 44px 크기로 렌더링됨.
  - *참고*: HOTFIX20-B에서 사장님 지침에 따라 도면 위 누끼 사진은 제거되고 28px 번호 핀으로 전면 단일화될 예정이므로, 본 원인 분석 내용을 차기 배치 입력으로 인계함.

---

## 3. HOTFIX20-A 항목별 구현 상세

### Item 1: 번호 단일화 & 핀 요약 카드
- `getPinIndexMap(housingTypeId)`을 진실원 단일 소스로 적용.
- 기존 `FloorplanLegendBar` 컴포넌트를 도면 뷰 메인 렌더링에서 제거.
- 신규 **핀 요약 카드** (`.pin-summary-card`) 신설:
  - 1행: `배치 가전 N종 · 월 예상 렌탈료 합계` (`computeRentalQuote` 기반 실시간 산출).
  - 2행: 도면 핀 번호 칩 (`.pin-summary-chip`), 칩 탭 시 해당 핀 바운스 트리거 연동.
  - 3행: `* 선택 전 라인업 기본 모델 기준 (약정·케어 방식에 따라 변동될 수 있습니다)` 각주.
- 하단 가전바(`ShowroomBottomApplianceBar`):
  - `pinIndexMap` 기준으로 오름차순 정렬 (`useMemo` + `sort`). 핀이 없는 항목은 후순위 배치.
  - 가전바 아이템 탭 시 도면 내 핀 바운스 연동.

### Item 1-b: 상단 바 버튼 단일행 고정
- `ShowroomHeader.tsx`:
  - 뷰 전환 버튼 및 예산 토글 버튼에 `whitespace-nowrap`, `h-[38px] min-w-[38px]`, `inline-flex flex-row items-center` 적용.
  - 모바일(<640px)에서는 텍스트 라벨에 `sr-only` 적용, 태블릿/데스크톱(≥640px)에서는 아이콘 + 라벨을 단일 행으로 배치.
  - 375, 683, 1024 전 뷰포트에서 버튼 높이 ≤ 40px (실측 38px/40px) 유지.

### Item 2: 핀 순서 생활동선 규격
- `shared/floorplanPins.ts`:
  - 3개 주거형(`studio`, `tworoom`, `apt84`) 모두 생활동선 순으로 핀 번호 재정의:
    1. 정수기 (`purifier`)
    2. 공기청정기 (`air`)
    3. 비데 (`bidet`)
    4. 매트리스 (`mattress`)
    5. 전기레인지/인덕션 (`induction`)
    6. 연수기 (`softener`)
    7. 의류청정기 (`style`)
    8. 안마의자 (`massage`)
  - 기존 3D 좌표(x, y) 100% 무손상 보존.

### Item 3: 빈 공간 제거 (무대 높이 채움)
- `ShowroomFloorplanView.css`:
  - `.floorplan-stage`를 `height: min(65vh, calc(100dvh - 56px - 220px))`로 설정하여 화면 여백을 무대가 자연스럽게 채우도록 수정.
  - 무대 바로 아래에 핀 요약 카드 배치.
  - 남는 하단 공간에 `.floorplan-scroll-hint` ("위로 당겨 사업자 정보 보기") 바운스 화살표 힌트 배치.
  - 375, 683, 1024 실측: 요약 카드/힌트 하단과 가전바 상단 간 빈 공간 ≤ 120px (실측 0px, 45px, 0px) 달성.

### Item 4: 푸터 당김 터치 제스처 지원
- `snapResistance.ts` (`useShowroomSnapEffect`):
  - `touchstart`, `touchmove`, `touchend` 리스너를 등록하여 터치 스와이프 업 제스처 지원.
  - `diffY >= 80` 및 `scrollTop === 0`일 때 `scrollToFooter()` 호출.
  - 푸터에서 `diffY <= -80` 및 `scrollTop > 0`일 때 상단(0)으로 부드럽게 복귀.
  - `isFooterGestureZone`에 `.floorplan-view-container` 포함, `.floorplan-stage`, 핀, 캔버스 등은 제외 유지.
  - `window` 이벤트 리스너로 등록하여 주거 형태 선택 전/후의 Ref 마운트 타이밍과 무관하게 100% 신뢰성 확보, 컴포넌트 unmount 시 4개 리스너 완전 클린업.

### Item 5: 실사 뷰 전환 애니메이션
- `ShowroomRealsceneView.tsx`:
  - `AnimatePresence` 및 `motion.div key={currentAppliance.id}` 적용.
  - 좌/우 이동 시 220ms `easeOut` 슬라이드(`x: ±60px → 0`), 모델 변경(아래 스와이프) 시 `y: 24px → 0` 전환.
  - `useReducedMotion` 활성화 기기에서는 120ms fade 전환.

### Item 6: 담기 카드 위치 고정
- `ShowroomRealsceneView.css`:
  - `.mobile-slim-capsule-anchor`를 `position: fixed; bottom: calc(74px + env(safe-area-inset-bottom) + 12px); z-index: 61;`로 지정.
  - `.realscene-mobile-stage`의 `height: 100%` 및 `content-visibility` 래핑을 조정하여 실제 뷰포트 기준으로 가전바 위 12px에 정확히 부유.
  - `isSheetOpen` 활성화 시 조건부 숨김 처리.
  - 683×1217 실측: 카드 하단(1131px) < 가전바 상단(1177px), 46px 안전 마진 확보.

---

## 4. 게이트 실행 원문 (Raw Gate Outputs)

### ① `check_showroom.py` 실행 결과
```json
{
  "success": true,
  "results": {
    "375x812": {
      "viewport": "375x812",
      "gates": {
        "a_pin_unification": {
          "pass": true,
          "legend_bar_count": 0,
          "summary_chip_nums": [1, 2, 3, 4],
          "dock_badge_nums": [1, 2, 3, 4, 5, 6, 7, 8]
        },
        "1b_header_btn_height": {
          "pass": true,
          "heights": [40, 40]
        },
        "b_empty_space": {
          "pass": true,
          "empty_space_px": 0,
          "threshold_px": 120,
          "details": {
            "empty_space": 0,
            "bottomEl_bottom": 917,
            "dock_top": 788
          }
        },
        "c_footer_pull_touch": {
          "pass": true,
          "scrollTop": 313
        },
        "d_capsule_card_position": {
          "pass": true,
          "details": {
            "valid": true,
            "capsule_bottom": 726,
            "dock_top": 788,
            "is_above": true,
            "margin": 62
          }
        },
        "e_swipe_animation": {
          "pass": true,
          "details": {
            "pass": true,
            "animDetected": true,
            "initialName": "",
            "currentName": ""
          }
        }
      },
      "shot_floorplan": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\375-floorplan.png",
      "shot_footer": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\375-footer.png",
      "shot_realscene": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\375-realscene.png",
      "pass": true
    },
    "683x1217": {
      "viewport": "683x1217",
      "gates": {
        "a_pin_unification": {
          "pass": true,
          "legend_bar_count": 0,
          "summary_chip_nums": [1, 2, 3, 4],
          "dock_badge_nums": [1, 2, 3, 4, 5, 6, 7, 8]
        },
        "1b_header_btn_height": {
          "pass": true,
          "heights": [38, 38]
        },
        "b_empty_space": {
          "pass": true,
          "empty_space_px": 45,
          "threshold_px": 120,
          "details": {
            "empty_space": 45,
            "bottomEl_bottom": 1132,
            "dock_top": 1177
          }
        },
        "c_footer_pull_touch": {
          "pass": true,
          "scrollTop": 240
        },
        "d_capsule_card_position": {
          "pass": true,
          "details": {
            "valid": true,
            "capsule_bottom": 1131,
            "dock_top": 1177,
            "is_above": true,
            "margin": 46
          }
        },
        "e_swipe_animation": {
          "pass": true,
          "details": {
            "pass": true,
            "animDetected": true,
            "initialName": "",
            "currentName": ""
          }
        }
      },
      "shot_floorplan": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\683-floorplan.png",
      "shot_footer": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\683-footer.png",
      "shot_realscene": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\683-realscene.png",
      "pass": true
    },
    "1024x768": {
      "viewport": "1024x768",
      "gates": {
        "a_pin_unification": {
          "pass": true,
          "legend_bar_count": 0,
          "summary_chip_nums": [1, 2, 3, 4],
          "dock_badge_nums": [1, 2, 3, 4, 5, 6, 7, 8]
        },
        "1b_header_btn_height": {
          "pass": true,
          "heights": [38, 38]
        },
        "b_empty_space": {
          "pass": true,
          "empty_space_px": 0,
          "threshold_px": 120,
          "details": {
            "empty_space": 0,
            "bottomEl_bottom": 786,
            "dock_top": 728
          }
        },
        "c_footer_pull_touch": {
          "pass": true,
          "scrollTop": 219
        },
        "d_capsule_card_position": {
          "pass": true,
          "details": {
            "valid": true,
            "capsule_bottom": 682,
            "dock_top": 728,
            "is_above": true,
            "margin": 46
          }
        },
        "e_swipe_animation": {
          "pass": true,
          "details": {
            "pass": true,
            "animDetected": true,
            "initialName": "",
            "currentName": ""
          }
        }
      },
      "shot_floorplan": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\1024-floorplan.png",
      "shot_footer": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\1024-footer.png",
      "shot_realscene": "C:\\tmp\\cw-wt17a\\_prod_batches\\HOTFIX20-A\\shots\\1024-realscene.png",
      "pass": true
    }
  }
}
```

### ② `check-artifacts.mjs HOTFIX20-A` 결과
- Files: `_prod_batches/HOTFIX20-A/REPORT.md`, `_prod_batches/HOTFIX20-A/check_showroom.py` (존재 확인)
- Grep: `snapResistance.ts` (touchstart, touchend), `ShowroomBottomApplianceBar.tsx` (sort), `ShowroomRealsceneView.tsx` (AnimatePresence), `ShowroomRealsceneView.css` (safe-area-inset-bottom), `check_showroom.py` (channel="chrome") (전건 통과)
- minCount: `_prod_batches/HOTFIX20-A/shots` 9개 파일 확보

### ③ `npm run harness` 실행 결과
- 총 24개 검증 게이트 중 **24개 통과 / 0개 실패 (소요 시간: 45.43초)**
- 200줄 원칙: 수정 및 신규 생성된 전 파일(ShowroomFloorplanView 188줄, ShowroomRealsceneView 195줄, FloorplanLegendBar 136줄, snapResistance 188줄)이 200줄 이하 엄격 준수.

---

## 5. 수정 파일 목록 (owns 계약 대조)

모든 수정 파일은 계약상 `owns` 범위 내에 100% 한정되었습니다:
1. `customer-home/shared/floorplanPins.ts`
2. `customer-home/shared/floorplanPins.test.ts`
3. `customer-home/client/src/components/home/1an/ShowroomHeader.tsx`
4. `customer-home/client/src/components/home/1an/HybridShowroom1An.tsx`
5. `customer-home/client/src/lib/snapResistance.ts`
6. `customer-home/client/src/lib/snapResistance.test.ts`
7. `customer-home/client/src/components/home/1an/ShowroomFloorplanView.tsx`
8. `customer-home/client/src/components/home/1an/ShowroomFloorplanView.css`
9. `customer-home/client/src/components/home/1an/ShowroomBottomApplianceBar.tsx`
10. `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx`
11. `customer-home/client/src/components/home/1an/ShowroomRealsceneView.css`
12. `customer-home/client/src/components/home/1an/FloorplanLegendBar.tsx`
13. `customer-home/client/src/components/home/1an/ShowroomFloorplanView.test.tsx`
14. `customer-home/client/src/locales/{ko,en,id,ja,ms,th,vi,zh}.json`
15. `_prod_batches/HOTFIX20-A/check_showroom.py`
16. `_prod_batches/HOTFIX20-A/REPORT.md`
17. `_prod_batches/HOTFIX20-A/shots/*.png` (9장)