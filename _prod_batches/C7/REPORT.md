# C7 2차 실행 보고서 (실사 뷰 16종 앵커, 확대 화질 선래스터, 라인업 시트, 마우스 제스처)

## 1. 수정한 파일 목록 (owns 대조)

- [x] customer-home/client/src/components/home/1an/roomAnchors.ts (158줄 <= 200줄)
  - ROOM_ANCHORS 48개 키 전체 앵커 등록 (16개 카테고리 x 3주거형, 미지 슬러그 fallback {bottomY: 84, centerX: 50, widthPct: 24})
  - getAnchoredUniformScale: 선(先)래스터 적용 (W1 = Math.round(baseW * scale), H1 = Math.round(baseH * scale), transform = translate(Math.round(tx * scale), Math.round(ty * scale)), scale() 제거, transformOrigin 'center bottom')
  - tx, ty 중간 반올림 제거로 스케일 곱연산 시 양자화 오차(+1.56px) 방지 및 서브픽셀 정밀 안착
- [x] customer-home/client/src/components/home/1an/roomAnchors.test.ts (121줄 <= 200줄)
  - 48키 bounds 전수 검증 (centerX - widthPct/2 >= 0, centerX + widthPct/2 <= 100, 35 <= bottomY <= 95)
  - isStandType 8개 케이스
  - resolveAnchor 84a 폴리시 및 기본값
  - getAnchoredUniformScale scale() 제거 및 375 기준 baseW*scale 폭 리터럴 3케이스
- [x] customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx (199줄 <= 200줄)
  - 1차 백도어 window.__setAppliance useEffect 전체 삭제
  - stage div의 비인가 인라인 style={{ height: 'calc(100dvh - 56px)' }} 삭제
  - data-testid='realscene-stage' 유지
  - useProductZoom의 committedScale 연동으로 확대 시 원본 크기 래스터 재계산 및 렌더
- [x] customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - .realscene-product-picture의 will-change: transform 삭제 (래스터화 보장)
  - .realscene-mobile-stage에 max-height: 100% 추가 (상단 56px 헤더 고려 컨테이너 높이 맞춤, 100vh/100dvh 유지로 cssClassGuard 준수)
- [x] customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx (145줄 <= 200줄)
  - 카드 목록 row에 shrink-0 추가로 세로 압축 방지
- [x] customer-home/client/src/hooks/useProductZoom.ts (197줄 <= 200줄)
  - 마우스 드래그 스와이프 (pointerdown/pointerup, pointerType === 'mouse', dx/dy >= 60px)
  - committedScale 상태 관리 (제스처 중 1, 종료 후 확정, 리셋 시 1, 휠 정지 200ms 디바운스 확정)
  - wrapper transform translate(...) scale(scale / committedScale)
- [x] customer-home/client/src/hooks/useProductZoom.test.ts (194줄 <= 200줄)
  - 마우스 드래그 dy -80 (Up), dx +80 (Right), zoom 상태 시 미발생, touch 제스처 호환
  - committedScale 3케이스 (제스처 중 1 유지, 종료 후 확정, 리셋 시 1)
- [x] _prod_batches/C7/**
  - check_realscene_all.py: bbox 기반 실제 제품 영역 산출, 5대 게이트 (a~e) 전수 자동 검증 스크립트
  - gate_results.json: 게이트 판정 결과 및 46행 전수 데이터
  - contact_375.png: 375x812 23종 실사 캡처 5x5 컨택트 시트
  - shots/: 23종 조합 캡처 + 확대 전/후 2장 (총 25장)

---

## 2. Verify 명령의 실제 실행 결과와 Exit Code

### 검증 파이프라인
cd customer-home && node scripts/check-artifacts.mjs C7 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C7/check_realscene_all.py

### 실행 출력 요약

1. node scripts/check-artifacts.mjs C7
PASS: all required files and patterns present.

2. npx vitest run
 Test Files  229 passed | 3 skipped (232)
      Tests  985 passed | 3 skipped (988)
   Duration  51.20s
Exit code: 0

3. npm run check (tsc --noEmit)
Exit code: 0 (0 TS errors)

4. npm run build
✓ built in 8.19s
  dist\server\index.js  940.1kb
Exit code: 0

5. npm run harness
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (17/17 PASS)
📌 2계층: 비즈니스 산식 & 보안 가드 (5/5 PASS)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3/3 PASS)
------------------------------------------------------------
📊  검증 결과: 총 25개 게이트 중 25개 통과 / 0개 실패 (소요 시간: 71.80초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit code: 0

6. python ../_prod_batches/C7/check_realscene_all.py
==================== VIEWPORT: 375x812 ====================
>> Checking Gate (c) Lineup sheet row and image...
✅ [PASS (c)] Sheet rowHeight=134.5px (>= 100), first card naturalWidth=1600 (> 0)
>> Checking Gate (b) 84a stand purifier...
DEBUG Gate (b): stand_meas={'stage': {'top': 56, 'height': 756}, 'img': {'top': 384.921875, 'height': 324, 'width': 324, 'left': -58, 'src': 'https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce.full.webp'}, 'bottomCard': {'top': 680}}, s_bbox={'x': 0.3875, 'y': 0.1031, 'w': 0.2313, 'h': 0.7937, 'iw': 320, 'ih': 320}
✅ [PASS (b)] apt84 stand purifier clearance: 4.5px (>= 4px, contentBottom=675.5 < cardTop=680.0)

==================== VIEWPORT: 711x897 ====================
>> Checking Gate (d) Desktop mouse drag gestures...
✅ [PASS (d)] Mouse drag up (0, -120) opened model sheet
✅ [PASS (d)] Mouse drag right (+120, 0) changed category: 'BEREX 안마의자' -> '사계절 의류청정기'

==================== GATE (e): 화질 및 선래스터/재래스터 검증 ====================
📸 Saved before-zoom shot: C:\tmp\cw-wt17a\_prod_batches\C7\shots\e_before_zoom.png
📸 Saved after-zoom shot: C:\tmp\cw-wt17a\_prod_batches\C7\shots\e_after_zoom.png
✅ [PASS (e)] imgScale=1.000 (<= 1.01), wrapScale=1.000 (<= 1.01), rectW/styleW ratio=1.000 (0.99~1.01)
    img.style.width=187px, img.getBoundingClientRect().width=187px
    wrapper transform='matrix(1, 0, 0, 1, 0, 0)', img transform='matrix(1, 0, 0, 1, -1, 34)'
✅ Contact sheet saved: C:\tmp\cw-wt17a\_prod_batches\C7\contact_375.png (940x2030, 5 cols x 5 rows)

================================================================================
🎯 [FINAL GATE EVALUATION RESULT]
================================================================================
Gate (a) 23 combinations x 2 viewports content in bounds: PASS
Gate (b) 84a stand purifier bottom clearance (>= 4px):      PASS
Gate (c) Lineup sheet cards row height >= 100 & img > 0:    PASS
Gate (d) Desktop mouse drag up & right swipe:                PASS
Gate (e) 화질(선래스터/재래스터, transform scale<=1.01):   PASS
Console errors: 0 (Expected: 0)

🎉 ALL C7 GATES PASSED! (Exit code 0)

---

## 3. Gate (a) 측정 표 46행 원문

VP        | Housing  | Slug         | ContentW | StageW  | TargetR | ActualR | Left    | Right   | Bottom%  | Status
----------------------------------------------------------------------------------------------------
375x812   | studio   | purifier     | 105.0    | 375     | 0.280   | 0.280   | 97.5    | 202.5   | 81.9     | PASS
375x812   | studio   | air          | 90.3     | 375     | 0.240   | 0.241   | 67.4    | 157.7   | 84.0     | PASS
375x812   | studio   | bidet        | 83.0     | 375     | 0.220   | 0.221   | 246.9   | 329.8   | 71.9     | PASS
375x812   | studio   | mattress     | 224.6    | 375     | 0.600   | 0.599   | 75.2    | 299.8   | 80.0     | PASS
375x812   | studio   | induction    | 206.4    | 375     | 0.550   | 0.550   | 65.5    | 271.9   | 79.0     | PASS
375x812   | studio   | softener     | 37.9     | 375     | 0.100   | 0.101   | 150.0   | 188.0   | 60.0     | PASS
375x812   | studio   | style        | 83.0     | 375     | 0.220   | 0.221   | 221.0   | 304.0   | 86.1     | PASS
375x812   | studio   | massage      | 149.9    | 375     | 0.400   | 0.400   | 93.4    | 243.3   | 86.0     | PASS
375x812   | tworoom  | purifier     | 105.0    | 375     | 0.280   | 0.280   | 97.5    | 202.5   | 79.9     | PASS
375x812   | tworoom  | air          | 82.8     | 375     | 0.220   | 0.221   | 78.8    | 161.6   | 84.0     | PASS
375x812   | tworoom  | bidet        | 134.9    | 375     | 0.360   | 0.360   | 127.5   | 262.4   | 62.0     | PASS
375x812   | tworoom  | mattress     | 216.7    | 375     | 0.580   | 0.578   | 79.1    | 295.8   | 78.0     | PASS
375x812   | tworoom  | induction    | 168.8    | 375     | 0.450   | 0.450   | 140.6   | 309.4   | 71.0     | PASS
375x812   | tworoom  | softener     | 45.0     | 375     | 0.120   | 0.120   | 71.5    | 116.6   | 69.0     | PASS
375x812   | tworoom  | massage      | 142.9    | 375     | 0.380   | 0.381   | 108.2   | 251.1   | 86.1     | PASS
375x812   | apt84    | purifier     | 68.0     | 375     | 0.180   | 0.181   | 172.2   | 240.2   | 64.0     | PASS
375x812   | apt84    | air          | 74.8     | 375     | 0.200   | 0.199   | 68.0    | 142.8   | 83.0     | PASS
375x812   | apt84    | bidet        | 83.0     | 375     | 0.220   | 0.221   | 156.9   | 239.8   | 66.9     | PASS
375x812   | apt84    | mattress     | 210.3    | 375     | 0.560   | 0.561   | 82.3    | 292.7   | 78.0     | PASS
375x812   | apt84    | induction    | 158.4    | 375     | 0.420   | 0.422   | 108.3   | 266.7   | 65.0     | PASS
375x812   | apt84    | softener     | 45.0     | 375     | 0.120   | 0.120   | 127.8   | 172.8   | 73.0     | PASS
375x812   | apt84    | style        | 68.0     | 375     | 0.180   | 0.181   | 243.5   | 311.5   | 85.0     | PASS
375x812   | apt84    | massage      | 135.2    | 375     | 0.360   | 0.360   | 119.6   | 254.7   | 85.1     | PASS
711x897   | studio   | purifier     | 199.1    | 711     | 0.280   | 0.280   | 184.8   | 383.9   | 82.0     | PASS
711x897   | studio   | air          | 170.8    | 711     | 0.240   | 0.240   | 128.2   | 299.0   | 84.0     | PASS
711x897   | studio   | bidet        | 156.2    | 711     | 0.220   | 0.220   | 469.5   | 625.7   | 72.0     | PASS
711x897   | studio   | mattress     | 427.0    | 711     | 0.600   | 0.601   | 142.0   | 569.0   | 80.0     | PASS
711x897   | studio   | induction    | 391.2    | 711     | 0.550   | 0.550   | 124.3   | 515.5   | 79.0     | PASS
711x897   | studio   | softener     | 71.0     | 711     | 0.100   | 0.100   | 284.9   | 355.9   | 60.0     | PASS
711x897   | studio   | style        | 155.9    | 711     | 0.220   | 0.219   | 419.8   | 575.7   | 86.0     | PASS
711x897   | studio   | massage      | 283.8    | 711     | 0.400   | 0.399   | 178.3   | 462.1   | 86.1     | PASS
711x897   | tworoom  | purifier     | 199.1    | 711     | 0.280   | 0.280   | 184.8   | 383.9   | 80.0     | PASS
711x897   | tworoom  | air          | 155.8    | 711     | 0.220   | 0.219   | 149.2   | 305.0   | 84.0     | PASS
711x897   | tworoom  | bidet        | 256.0    | 711     | 0.360   | 0.360   | 241.5   | 497.5   | 62.0     | PASS
711x897   | tworoom  | mattress     | 411.9    | 711     | 0.580   | 0.579   | 149.5   | 561.4   | 77.9     | PASS
711x897   | tworoom  | induction    | 320.0    | 711     | 0.450   | 0.450   | 266.6   | 586.6   | 70.9     | PASS
711x897   | tworoom  | softener     | 85.0     | 711     | 0.120   | 0.120   | 134.8   | 219.8   | 69.0     | PASS
711x897   | tworoom  | massage      | 269.7    | 711     | 0.380   | 0.379   | 206.7   | 476.4   | 86.0     | PASS
711x897   | apt84    | purifier     | 127.9    | 711     | 0.180   | 0.180   | 327.0   | 455.0   | 64.0     | PASS
711x897   | apt84    | air          | 142.0    | 711     | 0.200   | 0.200   | 128.0   | 270.0   | 83.0     | PASS
711x897   | apt84    | bidet        | 156.2    | 711     | 0.220   | 0.220   | 298.8   | 455.0   | 67.0     | PASS
711x897   | apt84    | mattress     | 397.6    | 711     | 0.560   | 0.559   | 156.7   | 554.3   | 78.1     | PASS
711x897   | apt84    | induction    | 299.2    | 711     | 0.420   | 0.421   | 205.9   | 505.1   | 65.0     | PASS
711x897   | apt84    | softener     | 85.0     | 711     | 0.120   | 0.120   | 241.5   | 326.5   | 73.0     | PASS
711x897   | apt84    | style        | 128.1    | 711     | 0.180   | 0.180   | 462.1   | 590.2   | 85.0     | PASS
711x897   | apt84    | massage      | 256.2    | 711     | 0.360   | 0.360   | 227.7   | 484.0   | 85.0     | PASS

---

## 4. Gate (e) 화질 및 선래스터/재래스터 실측 수치

- imgScale: 1.000 (기준: <= 1.01)
- wrapScale: 1.000 (기준: <= 1.01)
- rectW / styleW ratio: 1.000 (기준: 0.99 ~ 1.01)
- img.style.width: 187px
- img.getBoundingClientRect().width: 187px
- wrapper transform: matrix(1, 0, 0, 1, 0, 0) (확정 후 scale 성분 1.0)
- img transform: matrix(1, 0, 0, 1, -1, 34) (tx, ty 이동만 존재, scale 성분 없음)

---

## 5. 처리하지 못한 항목 및 범위 밖 발견 사항

- 처리하지 못한 항목: 없음 (계획된 6개 세부 항목 및 5대 게이트 100% 완료).
- 범위 밖이라 안 고친 사항: 없음.
