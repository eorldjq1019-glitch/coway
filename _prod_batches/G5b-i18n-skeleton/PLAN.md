---
intent: 고객 화면에 남은 한글 하드코딩(주거 선택 라벨·토스트·포털 라벨·렌탈 기간 문자열 파싱)을 i18n으로 옮기고, 씬 이미지 로딩 스켈레톤과 이웃 씬 프리페치를 넣는다
risk: low
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/HybridShowroom1An.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/KitchenSpaceScaleWidget.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/CareModeSelectionWidget.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/CareModeSelectionWidget.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/CartBenefitCalculator.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/SceneImage.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/PlanSummaryDialog.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomePlan.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomeDialogs.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/CustomerPortal.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/rentalTerm.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/rentalTerm.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- client/src/lib/rentalTerm.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G5b — 하드코딩 한글 제거 + 씬 스켈레톤·프리페치

> 실행 순서: **G5a 완료 후**(같은 훅 파일). 하네스는 마지막에 한 번만. `PROGRESS.md` 체크포인트.

## 사실(파일:줄, 감사에서 확인)
- `HousingSelectionScreen.tsx:137` "1인 가구"/"2인 가구"/"다가구", `:54` "⌂ 02." — t() 밖. `HybridShowroom1An.tsx:57-58` 폴백 `"정수기"`, `KitchenSpaceScaleWidget.tsx:11` `"아이콘 정수기2"`, `CareModeSelectionWidget.tsx:17` `"1인 가구"`.
- `CartBenefitCalculator.tsx:63` `["3년","5년","6년"]`이 상태값이자 표시값, `PlanSummaryDialog.tsx:55` `term.includes("5년")` 등 한글 문자열 파싱에 로직 의존. `useHomePlan.ts:55-58` `budgetFit.label` 한글.
- `useHomeDialogs.ts:82,92,97,101,113` 공유·토스트 문구 한글 고정. `CustomerPortal.tsx:10,39,51,59,69` stageLabel 8종·채널명·`toLocaleString("ko-KR")`.
- `ShowroomRealsceneView.tsx:123-130` 씬 `<img>`에 width/height 없음, `loading="eager"`, 스켈레톤·prefetch 0건. 씬 JPG 460~855KB.
- `LanguageSelector`는 `HousingSelectionScreen.tsx:55`에만 있어 쇼룸 진입 후 언어 변경 불가.

## 할 일
1. **렌탈 기간 enum**: `client/src/lib/rentalTerm.ts` — `export const RENTAL_TERMS = [36, 60, 72] as const; export type RentalTerm = 36|60|72; formatTerm(term, t)`(표시는 i18n 키 `rental.term.months`). `CartBenefitCalculator`·`PlanSummaryDialog`·`useHomePlan`이 문자열 대신 숫자 enum을 저장·비교. 기존 localStorage에 `"5년"` 같은 값이 있으면 `parseLegacyTerm("5년") → 60`으로 읽기 호환. `rentalTerm.test.ts`: 변환·역변환·레거시 파싱.
2. **하드코딩 문구 → t()**: 위 사실의 모든 문자열을 `locales/*.json` 8개에 키 추가하고 t()로 교체. 날짜 포맷은 현재 언어 로케일(`useI18n`의 언어 코드 → `Intl` 로케일 맵: ko-KR/en-US/ms-MY/th-TH/id-ID/vi-VN/zh-CN/ja-JP).
3. **언어 선택기**: `HybridShowroom1An`(쇼룸 상단 바)에도 `LanguageSelector` 노출(기존 컴포넌트 재사용, 작은 아이콘 버튼).
4. **씬 이미지**: `SceneImage.tsx` 신설 — `width={768} height={1376}`, 로드 전 회색 스켈레톤(CSS만), 로드 후 페이드. 현재 씬은 `loading="eager"`·`fetchpriority="high"`, `ShowroomRealsceneView`가 이전/다음 씬 URL을 `<link rel="prefetch">`(또는 `new Image().src`)로 미리 받는다. 기존 `<img>`를 교체.

## 하지 말 것
- 서버·관리자 수정 금지. 우클릭 차단 유지. 이미지 포맷 변환은 G8. **200줄 초과 금지**.

## 보고
추가한 i18n 키 수 / 교체한 문자열 목록 / 테스트 출력 / 하네스 마지막 6줄
