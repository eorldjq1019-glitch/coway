# C4-B Progress: R2 매니페스트 → 카탈로그 전량 시드

- [x] 1. catalogSeedFromManifest.ts 및 seed-catalog-from-manifest.mjs 구현 (dry-run/apply, 매니페스트 127제품 파싱, _bg 제외 391 variants, 9개 기존 모델 매칭, sha1 변경 감지)
- [x] 2. 관리자 카탈로그 R2 전량 동기화 버튼 (CatalogSeedButton.tsx, president 권한, 사유 입력 모달, catalog.seed_manifest 감사로그 연동)
- [x] 3. products.published 카테고리별 정렬 (정수기·공기청정기·비데·매트리스·인덕션·연수기·의류청정기·안마의자) 및 variants 경량화 (id, modelCode, colorName, thumbUrl), variantDetail 프로시저
- [x] 4. useApplianceModels 15개 카테고리 매핑 및 MobileProductModelSheet 목록 30개 초과 시 검색창 지원
- [x] 5. 단위/통합 테스트 (신규 118, 갱신 9, _bg 제외 391 variants, 멱등 2회, 15개 카테고리 0 미매핑)
- [x] 6. Foreground 전체 검증 (check-artifacts, vitest, build, harness, dry-run) 및 REPORT.md 작성
