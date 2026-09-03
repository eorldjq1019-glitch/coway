# M33d 배치 실행 결과 리포트

- **배치 ID**: M33d
- **작업 내용**: M31b 완성: 레거시 집투어 전수 이관 (코드 30개, 에셋 16개, MANIFEST 46개 전수) + 코웨이 흔적 제거 (`legacy_reference` 디렉터리 삭제 및 `tsconfig.json` exclude 원복) + COBIL-web 레거시 README 보강

---

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/scripts/verify-legacy-tour-manifest.mjs` (상수 45 검사 및 sha1/바이트 검증)
- `customer-home/tsconfig.json` (`"legacy_reference"` 제거)
- `customer-home/legacy_reference/g12_hometour/README.md` (삭제: `git rm -r`)
- `C:/Users/cs376/안티그래비티/COBIL-web/reference/coway-home-tour-legacy/README.md` (공간이동 흐름, PRD 덱 `704dbcc`, C4 Level 3 mermaid, 4대 의사결정 카드 보강)
- `C:/Users/cs376/안티그래비티/COBIL-web/reference/coway-home-tour-legacy/MANIFEST.json` (46개 전수 매니페스트)
- `_prod_batches/M33d/REPORT.md`

---

## 2. 검증 명령 실제 실행 출력

### ① verify-legacy-tour-manifest.mjs
```
$ node scripts/verify-legacy-tour-manifest.mjs
🔍 [verify-legacy-tour-manifest] 코빌웹 이관 매니페스트 검증 시작...
📌 매니페스트 항목 수: 46 (최소 기준 45개 충족)
🎉 [verify-legacy-tour-manifest] 46개 항목 전수 검증 통과 (기준 커밋 92d2766 대조 완료)
Exit Code: 0
```

### ② npm run check
```
$ npm.cmd run check
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit Code: 0
```

### ③ check-artifacts M33d
```
$ node scripts/check-artifacts.mjs M33d
✅ [check-artifacts] Batch M33d: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0
```

---

## 3. COBIL-web 저장소 상태 (커밋 미수행 확인)
```
$ cd C:/Users/cs376/안티그래비티/COBIL-web && git status --short reference/
?? reference/
```

상세 파일 내역 (`git status --short -u reference/`):
```
?? reference/coway-home-tour-legacy/MANIFEST.json
?? reference/coway-home-tour-legacy/README.md
?? reference/coway-home-tour-legacy/assets/manus-storage/air-purifier_7015fd9d.png
?? reference/coway-home-tour-legacy/assets/manus-storage/bathroom-water-softener-composited_ed701cbd.webp
?? reference/coway-home-tour-legacy/assets/manus-storage/bidet_7d051871.png
?? reference/coway-home-tour-legacy/assets/manus-storage/coway-living-expanded_24f70988.jpg
?? reference/coway-home-tour-legacy/assets/manus-storage/dehumidifier_a4afb4d0.png
?? reference/coway-home-tour-legacy/assets/manus-storage/induction_5a4af1a7.png
?? reference/coway-home-tour-legacy/assets/manus-storage/kitchen-water-purifier-composited_25dd5814.webp
?? reference/coway-home-tour-legacy/assets/manus-storage/massage-chair_f201ba04.png
?? reference/coway-home-tour-legacy/assets/manus-storage/mattress_93b7e058.png
?? reference/coway-home-tour-legacy/assets/manus-storage/rental-bedroom_2f55b638.jpg
?? reference/coway-home-tour-legacy/assets/manus-storage/rental-entry_407351a2.jpg
?? reference/coway-home-tour-legacy/assets/manus-storage/rental-exterior_bb502fb8.jpg
?? reference/coway-home-tour-legacy/assets/manus-storage/rental-guide-logo.webp
?? reference/coway-home-tour-legacy/assets/manus-storage/style-care_d58792b6.png
?? reference/coway-home-tour-legacy/assets/manus-storage/water-purifier_5bcf60f9.png
?? reference/coway-home-tour-legacy/assets/manus-storage/water-softener_07fccdf4.png
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/AllProductsDialog.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/BookingDialog.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/ConsultDialog.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/ConsultSentView.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/DiscountBenefitBanner.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/HomeDialogHub.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/HomeMinimap.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/HomeTourStage.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/OtherHomeModals.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/PlanShareDialog.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/PlanSummaryDialog.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/PlannerBar.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/ProductDetailPanel.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/RoomSheet.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/TextSizeControl.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/components/home/types.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useComposition.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useHomeDialogs.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useHomeNavigation.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useHomePlan.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useHomeProducts.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useMobile.tsx
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/usePersistFn.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useReferralAttribution.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useTextScale.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/hooks/useWishlist.ts
?? reference/coway-home-tour-legacy/src/customer-home/client/src/index.css
?? reference/coway-home-tour-legacy/src/customer-home/client/src/locales/en.json
?? reference/coway-home-tour-legacy/src/customer-home/client/src/locales/ko.json
?? reference/coway-home-tour-legacy/src/customer-home/client/src/pages/Home.tsx
```

---

## 4. 코웨이 저장소 흔적 제거 결과
- `customer-home/legacy_reference` 폴더 및 내부 파일 전면 삭제 완료 (`git rm -r`)
- `customer-home/tsconfig.json`의 exclude에서 `"legacy_reference"` 제거하여 원래 4개 요소(`node_modules`, `build`, `dist`, `**/*.test.ts`)로 환원.
