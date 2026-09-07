# C6-C: 실사 뷰 원본 화질(full.webp) 실제 적용 및 thumb placeholder 언마운트 리포트

- **일자**: 2026-09-08
- **배치**: C6-C
- **상태**: 100% PASS (모든 게이트 통과, exit 0)

---

## 1. 개요 및 변경 파일 대조 (`owns` 확인)

`_prod_batches/C6-C/PLAN.md`에 명시된 `owns` 범위 내 파일만 외과적으로 수정 및 생성되었습니다.

| 파일 경로 | 작업 내용 | 라인 수 (≤ 200) | `owns` 대조 |
|---|---|---|---|
| `customer-home/server/routers/products.ts` | `products.published` variants에 `imageUrl`(full) 필드 포함 | 197줄 | 일치 |
| `customer-home/server/products.published.test.ts` | variants `imageUrl` 포함 여부 및 원본 URL 보존 검증 테스트 갱신 | 157줄 | 일치 |
| `customer-home/client/src/lib/productImageUrl.ts` | 절대 URL(`http://`, `https://`) 포함 모든 입력에 대해 `.thumb.webp` ↔ `.full.webp` 규격 치환 로직 적용 | 49줄 | 일치 |
| `customer-home/client/src/lib/productImageUrl.test.ts` | `imageUrl(raw, "full")` 3개 케이스(절대 URL 치환, 상대 경로 치환, 기 full 경로 불변) 단위 테스트 신규 작성 | 26줄 | 일치 |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` | full 로드 완료 후 thumb placeholder DOM 완전 언마운트, `<img>`는 `src=full`만 바인딩 (`srcSet` 제거), `imgRef.complete` 동기화 | 200줄 | 일치 |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.c6.test.tsx` | 원본 고화질 `src` 바인딩 및 `srcSet` 배제 검증 테스트 갱신 | 109줄 | 일치 |
| `_prod_batches/C6-C/check_full_image.py` | vite preview + Playwright chrome(375 DPR3 / 1280) 실사 뷰 4초 후 `.realscene-product-img` 1개, `.full.webp`, `naturalWidth ≥ 700` 게이트 | 184줄 | 일치 |
| `_prod_batches/C6-C/shots/` | 375 DPR3 및 1280 뷰포트 실사 뷰 스크린샷 2장 보관 | - | 일치 |
| `_prod_batches/C6-C/REPORT.md` | 본 최종 검증 보고서 | - | 일치 |

---

## 2. 상세 작업 내역

### 1) `products.published` variants `imageUrl` 포함
- C4-D 경량화 시 누락되었던 `imageUrl`(full) 필드를 published 응답 variants 객체(`{ id, modelCode, colorName, thumbUrl, imageUrl }`)에 복원하여 제공.
- `server/products.published.test.ts`에 `imageUrl` 반환 및 보존 검증 assertion 추가.

### 2) `productImageUrl.ts` R2 매니페스트 규격 치환
- 기존 로직에서 절대 URL(`http://`, `https://`)에 대해 즉시 리턴하여 size 치환이 무시되던 문제 해결.
- `key`가 프로토콜을 포함하더라도 `size === "full"`인 경우 `.thumb.webp`를 `.full.webp`로 교체, `size === "thumb"`인 경우 `.full.webp`를 `.thumb.webp`로 치환한 뒤 반환.
- `client/src/lib/productImageUrl.test.ts`에 3개 핵심 케이스(절대 URL 치환, 상대 경로 치환, 기 full 경로 유지) 단위 테스트 작성 완료 (3 passed).

### 3) `ShowroomRealsceneView.tsx` 실사 뷰 원본 화질 단독 로드
- 브라우저가 화면 DPR 및 뷰포트에 따라 400w(thumb)를 임의 선택하지 못하도록 제품 `<img>`의 `srcSet` 및 `sizes` 속성 제거. `src={fullSrc}`만 단독 바인딩.
- full 이미지 로드 완료 시(`onLoad` 또는 `imgRef.current?.complete`) thumb placeholder 레이어를 DOM에서 완전히 제거(unmount).
- 가전바 및 모델 선택 시트는 기존 thumb 유지.
- 200줄 단일 책임 원칙 준수 (정확히 200줄 유지).

### 4) `check_full_image.py` Playwright 실사 게이트 및 스크린샷 2장
- Vite preview 환경에서 프로덕션 published 응답 규격을 mock하여 주거형 선택 및 실사 뷰 진입.
- 375(DPR3) 모바일 및 1280 데스크톱 뷰포트에서 4초 경과 후:
  - `.realscene-product-img` 엘리먼트 개수: 정확히 1개 (placeholder 언마운트 확인)
  - `currentSrc`: `.full.webp` 확인
  - `naturalWidth`: 1600 (≥ 700 규격 통과)
- 스크린샷 2장(`realscene_375.png`, `realscene_1280.png`) 저장 완료.

---

## 3. 검증 결과

- `node scripts/check-artifacts.mjs C6-C`: **PASS**
- `npx vitest run`: **ALL PASS** (229 files, 982 passed)
- `npm run check` (`tsc --noEmit`): **PASS (0 errors)**
- `npm run build`: **PASS (exit 0)**
- `npm run harness`: **24/24 ALL PASS (0 failures)**
- `python ../_prod_batches/C6-C/check_full_image.py`: **ALL GATES PASS (exit 0)**
