---
intent: 사장님 규칙(재확인 2026-09-08) — 실사 뷰·라인업·가전바의 제품 누끼는 고객 화면에서 **균일한 크기**로 보여야 한다(너무 크거나 작으면 안 됨). 지금은 CSS max-height/max-width만 있어, 누끼 PNG마다 투명 여백이 달라(예: 정수기 누끼는 여백 5%, 인덕션은 40%) 같은 규칙으로도 보이는 크기가 2배까지 차이 난다. 각 이미지의 실제 내용 영역(알파 bbox)을 기준으로 스케일해 카테고리별 목표 크기에 맞춘다
risk: medium
owns:
  - customer-home/scripts/build-product-bbox.mjs
  - customer-home/shared/productImageBBox.json
  - customer-home/shared/productImageBBox.ts
  - customer-home/shared/productImageBBox.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - customer-home/client/src/components/home/1an/MobileProductModelSheet*.tsx
  - customer-home/client/src/components/home/1an/ShowroomBottomApplianceBar.tsx
  - customer-home/client/src/components/home/1an/ShowroomBottomApplianceBar.css
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/scripts/harness/baseline.json
  - _prod_batches/C4-C/**
verify: cd customer-home && node scripts/check-artifacts.mjs C4-C && node scripts/build-product-bbox.mjs --check && npx vitest run && npm run build && npm run harness && python ../_prod_batches/C4-C/check_uniform.py
attempt: 1
prior_failure:
  - 20-B가 "누끼 60vh 안" 같은 상한만 두어 크기가 제각각이었다. 상한이 아니라 **내용 영역 기준 목표 크기**로 맞춘다
open:
  - none
---
# C4-C — 누끼 균일 크기 (2026-09-08)

## 사실(클로드 확인)
- R2 매니페스트 391 누끼(`_bg` 제외)는 크기·여백이 제각각(예: `AP-1522C_c-f0960a.thumb.webp` 내용 영역이 캔버스의 ~90%, 인덕션 `CUP-30KS` ~60%). `ShowroomRealsceneView.css:105-126`은 `max-height: min(55vh, …)`·`max-width` 상한만 있어 여백이 큰 이미지는 작게, 작은 이미지는 크게 보인다.
- 가전바(`ShowroomBottomApplianceBar`)·라인업 시트 썸네일도 같은 문제.

## 할 일
1. **bbox 사전 계산** `scripts/build-product-bbox.mjs`: 매니페스트의 모든 cutout `thumb`(391)을 R2에서 받아(캐시 폴더 `.cache/thumbs/`, 재실행 시 sha1 일치면 건너뜀) 알파 bbox를 계산해 `shared/productImageBBox.json`에 `{ "<full 경로>": { x, y, w, h, iw, ih } }`(비율 0~1 + 원본 px)로 저장. Node 내장 + `sharp`(이미 devDependency인지 확인, 없으면 `pngjs`/`@resvg` 대신 **Pillow 파이썬 스크립트**로 대체해 JSON만 생성 — npm 의존 추가 금지). `--check`는 JSON 항목 수 == 매니페스트 cutout 수, 모든 bbox w·h > 0 검사(exit 1).
2. **표시 규칙** `shared/productImageBBox.ts`: `getUniformScale(imageKey, targetBoxPx, shape)` — bbox 기준으로 이미지 스케일 계산. 실사 뷰 목표 크기: **세로형(정수기·공기청정기·연수기·의류청정기·제습기·가습기·음식물처리기) = 무대 높이의 48%**, **가로형(인덕션·매트리스·침대프레임·안마베드) = 무대 폭의 62%**, **비데·안마의자 = 높이 40%**, 에어컨 = 폭 45%. 카테고리 안에서는 전부 동일 목표(실치수 무시 — 사장님 규칙). bbox 정보가 없으면 캔버스 전체를 bbox로 간주(폴백 아님, 계산 경로 동일).
3. 실사 뷰: `<img>`를 래퍼 안에 `transform: scale(s) translate(-cx,-cy)`로 bbox 중심을 접지점에 맞춰 배치(floorLine 기준은 bbox 하단). 핀치 줌은 이 스케일 위에 곱.
4. 가전바 아이콘: 썸네일을 `object-fit` 대신 bbox 기준으로 32px 박스에 맞춤(`getUniformScale`). 라인업 시트 카드 썸네일 96px 박스 동일.
5. 게이트 `check_uniform.py`(vite preview + Playwright chrome, 375·683·1280): 각 카테고리 8종에서 실사 뷰 누끼의 **보이는 내용 영역 높이**(bbox 적용 후 rect × bbox.h)가 목표 ±6% 안, 같은 카테고리 내 모델 3개를 화살표로 돌려도 편차 ≤6%, 가전바 아이콘 8개 내용 높이 편차 ≤15%. 스크린샷 9장.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. npm 의존 추가 금지. 이미지 파일 수정·R2 업로드 금지(읽기만). 검증 포그라운드. 커밋 1개 `C4-C: 누끼 알파 bbox 기반 균일 크기(실사 뷰·가전바·라인업)`. REPORT 원문(카테고리별 측정표 포함).
