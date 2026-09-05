# M51: 쇼룸 배경 제품 누끼 슬롯 배치(핀 대체) 완료 보고서

> **실행 일시**: 2026-09-05  
> **기준 뷰포트**: 375px 모바일 우선 반응형, 1200px 데스크톱 캔버스

---

## 1. 개요 및 구현 내역

1. **쇼룸 슬롯 시스템 구축 (`shared/sceneSlots.ts`)**:
   - 핀 마커 방식 대신 배경 위에 실제 코웨이 R2 제품 누끼를 자연스럽게 올릴 수 있도록 방 3종(원룸 `studio`, 투룸 `tworoom`, 패밀리 `84a`/`apt84`)별로 4개씩의 슬롯 좌표 정의.
   - 각 슬롯은 `xPct`, `yPct`, `heightPct`, `skewDeg` (-6° 등), `floorShadowScale`, `allow` 허용 카테고리를 포함.
   - 카테고리별 높이 비율 가중치(`CATEGORY_HEIGHT_SCALE`: 정수기 1.0, 공기청정기 0.85, 비데 0.45 등) 적용.

2. **제품 누끼 렌더러 구현 (`ScenePlacedProduct.tsx`, `ScenePlacedProduct.css`)**:
   - R2 매니페스트에서 누끼 썸네일을 로드하며, 실사 배경이 포함된 `_bg` 이미지를 엄격히 회피.
   - `useReducedMotion` 훅을 활용해 모션 축소 설정 사용자는 애니메이션을 스킵하고 즉시 표시.
   - CSS `skewY(var(--skew-deg))` 원근 기울기 보정, `sepia(0.08)` 색온도 매칭, 타원형 방사형 접촉 그림자(`radial-gradient`) 적용으로 바닥 착지감 극대화.
   - 44px 이상 터치 타깃 확보 및 탭 시 제품명 툴팁 제공.

3. **도면 뷰 리팩토링 (`ShowroomFloorplanView.tsx`)**:
   - 기존 핀 충돌 연산자 `resolvePinCollisions()` 호출을 제거하고 `ScenePlacedProduct` 컴포넌트로 슬롯형 가전 배치.
   - 배경 이미지 로딩 시 `_empty` 접미사 파일(`plan_*_empty.jpg`) 존재 여부를 확인하고, 없으면 기존 렌더 배경으로 매끄럽게 폴백.
   - 슬롯 수(4개)를 초과하는 가전이 있을 경우 우측 하단에 `+N 더보기` 플로팅 칩 노출.
   - 기존 `FLOORPLAN_PINS` re-export를 유지하여 연관 테스트 호환성 100% 보장.

---

## 2. 검증 결과

### 2.1 check-artifacts M51
```text
✅ [check-artifacts] Batch M51: PASS
(files, grep, wired, absent, maxLines, minCount verified)
```

### 2.2 슬롯 및 누끼 컴포넌트 단위 테스트
```text
 ✓ shared/sceneSlots.test.ts (4 tests) 4ms
 ✓ client/src/components/home/1an/ScenePlacedProduct.test.tsx (3 tests) 10ms
 ✓ client/src/lib/pinCollisions.test.ts (8 tests) 413ms
```

### 2.3 375px 모바일 스크린샷 산출물 (총 3장)
- `_prod_batches/M51/screenshot_studio_375.png` (원룸 375px 누끼 슬롯 배치)
- `_prod_batches/M51/screenshot_tworoom_375.png` (투룸 375px 누끼 슬롯 배치)
- `_prod_batches/M51/screenshot_84a_375.png` (84A 375px 누끼 슬롯 배치)
