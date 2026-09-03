# G4b — 공개 폴더 정리 보고서

- 작업 일시: 2026-09-03
- 대상 프로젝트: `customer-home`
- 정리 요약:
  - 총 점검 파일: 52개
  - 유지 파일: 24개
  - 삭제 파일: 28개 (`client/public/manus-storage/` 19개, `client/public/products/` 9개)
  - 디버그 수집기 제거: `client/public/__manus__/debug-collector.js` 및 `vite.config.ts` dev 미들웨어 주입 제거

---

## 1. 공개 폴더 파일 점검 및 처리 결과 (전체 52개)

| 파일 경로 | 삭제/유지 | 크기 | 근거 |
|---|---|---|---|
| `client/public/manus-storage/air-purifier_7015fd9d.png` | **유지** | 337,676 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/bathroom-water-softener-composited_ed701cbd.webp` | **유지** | 116,984 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`) |
| `client/public/manus-storage/bidet_7d051871.png` | **유지** | 93,970 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/coway-living-expanded_24f70988.jpg` | **유지** | 360,416 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`) |
| `client/public/manus-storage/coway-marquee_96e07e46.svg` | **삭제** | 291 B | 미참조 |
| `client/public/manus-storage/coway-merit-flexible-time_10ecbb24.jpg` | **삭제** | 319,078 B | 미참조 |
| `client/public/manus-storage/coway-merit-income_db7096b6.jpg` | **삭제** | 361,058 B | 미참조 |
| `client/public/manus-storage/coway-merit-performance_432a64a6.jpg` | **삭제** | 1,851 B | 미참조 및 중복 |
| `client/public/manus-storage/coway-merit-support_1adb263d.jpg` | **삭제** | 1,851 B | 미참조 및 중복 |
| `client/public/manus-storage/coway-title-icon-1_d8c32152.svg` | **삭제** | 385 B | 미참조 |
| `client/public/manus-storage/coway-title-icon-5_15dac75c.svg` | **삭제** | 285 B | 미참조 |
| `client/public/manus-storage/dehumidifier_a4afb4d0.png` | **유지** | 100,340 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/ico_sub_bg_02-2dd7faa2da0335ac2a2d4175a506d9f2_753476ef.svg` | **삭제** | 313 B | 미참조 |
| `client/public/manus-storage/img_bg_bt_01-78da86dd7c5b02326b9faa42deee0f55_efd2369d.png` | **삭제** | 1,757 B | 미참조 |
| `client/public/manus-storage/induction_5a4af1a7.png` | **유지** | 64,153 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/kitchen-water-purifier-composited_25dd5814.webp` | **유지** | 131,110 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`) |
| `client/public/manus-storage/massage-chair_f201ba04.png` | **유지** | 301,458 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/mattress_93b7e058.png` | **유지** | 219,939 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/product-air-purifier-real.png` | **삭제** | 337,676 B | 미참조 및 동일 내용 중복 (`air-purifier_7015fd9d.png`, `products/coway_air.png` 유지) |
| `client/public/manus-storage/product-bidet-real.png` | **삭제** | 93,970 B | 미참조 및 동일 내용 중복 (`bidet_7d051871.png`, `products/coway_bidet.png` 유지) |
| `client/public/manus-storage/product-dehumidifier-real.png` | **삭제** | 100,340 B | 미참조 및 동일 내용 중복 (`dehumidifier_a4afb4d0.png`, `products/coway_dehumidifier.png` 유지) |
| `client/public/manus-storage/product-induction-real.png` | **삭제** | 64,153 B | 미참조 및 동일 내용 중복 (`induction_5a4af1a7.png`, `products/coway_induction.png` 유지) |
| `client/public/manus-storage/product-massage-chair-real.png` | **삭제** | 301,458 B | 미참조 및 동일 내용 중복 (`massage-chair_f201ba04.png`, `products/coway_massage.png` 유지) |
| `client/public/manus-storage/product-mattress-real.png` | **삭제** | 219,939 B | 미참조 및 동일 내용 중복 (`mattress_93b7e058.png`, `products/coway_mattress.png` 유지) |
| `client/public/manus-storage/product-style-care-real.png` | **삭제** | 73,578 B | 미참조 및 동일 내용 중복 (`style-care_d58792b6.png`, `products/coway_style.png` 유지) |
| `client/public/manus-storage/product-water-purifier-real.png` | **삭제** | 73,732 B | 미참조 및 동일 내용 중복 (`water-purifier_5bcf60f9.png`, `products/coway_purifier.png` 유지) |
| `client/public/manus-storage/product-water-softener-real.png` | **삭제** | 48,244 B | 미참조 및 동일 내용 중복 (`water-softener_07fccdf4.png`, `products/coway_softener.png` 유지) |
| `client/public/manus-storage/rental-bedroom_2f55b638.jpg` | **유지** | 179,262 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`) |
| `client/public/manus-storage/rental-entry_407351a2.jpg` | **유지** | 141,804 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`) |
| `client/public/manus-storage/rental-exterior_bb502fb8.jpg` | **유지** | 410,368 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/sharePreview.ts`) |
| `client/public/manus-storage/rental-guide-logo.webp` | **삭제** | 319,660 B | 미참조 |
| `client/public/manus-storage/style-care_d58792b6.png` | **유지** | 73,578 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/water-purifier_5bcf60f9.png` | **유지** | 73,732 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/manus-storage/water-softener_07fccdf4.png` | **유지** | 48,244 B | 참조됨 (`client/src/components/home/types.ts`, `client/src/lib/adminCatalog.ts`, `server/seedProducts.ts`) |
| `client/public/products/coway_air.png` | **유지** | 337,676 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/coway_bidet.png` | **유지** | 93,970 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/coway_dehumidifier.png` | **유지** | 100,340 B | 참조됨 (`MobileProductModelSheet.tsx`) |
| `client/public/products/coway_induction.png` | **유지** | 64,153 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/coway_massage.png` | **유지** | 301,458 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/coway_mattress.png` | **유지** | 219,939 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/coway_purifier.png` | **유지** | 73,732 B | 참조됨 (`AdminImageStudioModal.tsx`, `HybridShowroom1An.tsx`, `MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `ShowroomFloorplanView.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/coway_softener.png` | **유지** | 48,244 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`) |
| `client/public/products/coway_style.png` | **유지** | 73,578 B | 참조됨 (`MobileProductModelSheet.tsx`, `ShowroomBottomApplianceBar.tsx`, `server/db/catalogFallback.ts`) |
| `client/public/products/코웨이 메트릭스.png` | **삭제** | 219,939 B | 미참조 및 동일 내용 중복 (`manus-storage/mattress_93b7e058.png`, `products/coway_mattress.png` 유지) |
| `client/public/products/코웨이 비데.png` | **삭제** | 93,970 B | 미참조 및 동일 내용 중복 (`manus-storage/bidet_7d051871.png`, `products/coway_bidet.png` 유지) |
| `client/public/products/코웨이 스타일러.png` | **삭제** | 73,578 B | 미참조 및 동일 내용 중복 (`manus-storage/style-care_d58792b6.png`, `products/coway_style.png` 유지) |
| `client/public/products/코웨이 안마의자.png` | **삭제** | 301,458 B | 미참조 및 동일 내용 중복 (`manus-storage/massage-chair_f201ba04.png`, `products/coway_massage.png` 유지) |
| `client/public/products/코웨이 연수기.png` | **삭제** | 48,244 B | 미참조 및 동일 내용 중복 (`manus-storage/water-softener_07fccdf4.png`, `products/coway_softener.png` 유지) |
| `client/public/products/코웨이 인덕션.png` | **삭제** | 64,153 B | 미참조 및 동일 내용 중복 (`manus-storage/induction_5a4af1a7.png`, `products/coway_induction.png` 유지) |
| `client/public/products/코웨이 정수기.png` | **삭제** | 73,732 B | 미참조 및 동일 내용 중복 (`manus-storage/water-purifier_5bcf60f9.png`, `products/coway_purifier.png` 유지) |
| `client/public/products/코웨이 제습기.png` | **삭제** | 100,340 B | 미참조 및 동일 내용 중복 (`manus-storage/dehumidifier_a4afb4d0.png`, `products/coway_dehumidifier.png` 유지) |
| `client/public/products/코웨이 청정기.png` | **삭제** | 337,676 B | 미참조 및 동일 내용 중복 (`manus-storage/air-purifier_7015fd9d.png`, `products/coway_air.png` 유지) |

---

## 2. Manus 디버그 수집기 정리

- `vite.config.ts`: `vitePluginManusDebugCollector` 플러그인 정의 및 미들웨어(`/ __manus__/logs`) 주입 코드 제거
- `client/public/__manus__/`: 디렉터리 및 내부 `debug-collector.js`(26KB) 파일 완전 삭제 (`git rm -r`)
