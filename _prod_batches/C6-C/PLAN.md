---
intent: 프로덕션 실측(DPR3 375) — 실사 뷰 누끼가 여전히 `*.thumb.webp`(320px)로만 렌더된다. 원인: C4-D가 published variants를 `{id, modelCode, colorName, thumbUrl}`로 경량화해 `imageUrl(full)`이 빠졌고, `ShowroomRealsceneView.tsx:94-96`이 `selectedVariant.imageUrl || thumbUrl`로 폴백 → `imageUrl(raw,"full")`도 thumb 경로를 그대로 돌려줌. C6 §6(원본 화질) 미달
risk: low
owns:
  - customer-home/server/routers/products.ts
  - customer-home/server/products.published.test.ts
  - customer-home/client/src/lib/productImageUrl.ts
  - customer-home/client/src/lib/productImageUrl.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - _prod_batches/C6-C/**
verify: cd customer-home && node scripts/check-artifacts.mjs C6-C && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C6-C/check_full_image.py
attempt: 1
prior_failure:
  - C6 게이트가 `naturalWidth ≥ 1000`을 mock 이미지(1600px)로 통과시켜 실제 published 데이터 경로(thumb만 있음)를 못 봤다. 게이트는 실제 published 응답 형태의 데이터로 돈다
open:
  - none
---
# C6-C — 실사 뷰 원본 화질 실제 적용
1. `products.published` variants에 `imageUrl`(full) 포함(`{id, modelCode, colorName, thumbUrl, imageUrl}`). 테스트 갱신.
2. `productImageUrl.ts` `imageUrl(raw, "full")`: 입력이 `.thumb.webp`면 `.full.webp`로 치환(R2 매니페스트 규칙), 이미 full이면 그대로. 테스트 3케이스.
3. `ShowroomRealsceneView.tsx`: full 로드 완료 후 thumb placeholder 레이어를 **DOM에서 제거**(opacity 0이 아니라 언마운트), `<img>`는 `src=full`만(srcSet 제거 — 브라우저가 thumb를 고르는 여지 제거). 가전바·시트 thumb 유지.
4. 게이트 `check_full_image.py`(vite preview + Playwright chrome, 375 DPR3·1280): published를 **실제 프로덕션 응답 형태**(variants에 imageUrl 포함)로 mock → 실사 뷰 4초 후 `.realscene-product-img` 요소가 1개이고 `currentSrc`가 `.full.webp`, `naturalWidth ≥ 700`. 스크린샷 2장.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 검증 포그라운드. 커밋 1개 `C6-C: published variants imageUrl 포함, thumb→full 치환, 실사 뷰 원본만 로드`. REPORT 원문.
