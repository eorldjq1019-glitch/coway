# 거실 공기청정기·제습기 모바일 마커 표시 안 됨 — 최종 수정

## 배경
사용자가 실기기(모바일)에서 직접 확인: 거실(living) 장면에서 공기청정기·제습기
마커("+")가 안 보임(안마의자는 정상 표시). 조사 결과 원인 2가지:

1. `client/src/index.css`에 `.scene-living .appliance-dehumidifier { display: none; }`
   규칙이 `@media (max-width: 700px)` 블록 안에 있어서 제습기 마커가 완전히
   숨겨져 있음(701~203줄 근처, 이전 세션에 주방/욕실의 비슷한 규칙만 지우고
   이건 놓쳤음).
2. `client/src/components/home/types.ts`의 공기청정기(air-purifier) 제품 데이터
   `mobileLeft: "10%"`가 잘못된 값임. 같은 파일 137줄 근처 주석에
   `/* Tablet (777×477 user reference): purifier body centre = 35% / 63%; right-hand
   dehumidifier body centre = 85% / 64%. */`라고 실측 기준값이 남아있는데, 이
   기준으로 보면 공기청정기는 `mobileLeft: "35%"`가 맞고(현재 "10%"는 오류),
   제습기는 현재 `mobileLeft: "88%", mobileTop: "68%"`인데 실측 기준
   `85%/64%`와 약간 다름.

## 작업

### 1. `client/src/index.css`
`.scene-living .appliance-dehumidifier { display: none; }` 규칙 삭제
(`@media (max-width: 700px)` 블록 안, 200번째 줄 근처 —
`.scene-living .appliance-category-tag, .scene-living .mobile-gesture-hint { display: none; }`
바로 다음 줄).

### 2. `client/src/components/home/types.ts`
거실(living) 제품 데이터에서:
- 공기청정기(air-purifier) `position`의 `mobileLeft`를 `"10%"`에서 `"35%"`로 수정
  (`mobileTop: "63%"`는 이미 실측값과 일치하므로 그대로 둘 것).
- 제습기(dehumidifier) `position`의 `mobileLeft`/`mobileTop`을 `"88%"/"68%"`에서
  `"85%"/"64%"`로 수정(실측 기준값에 맞춤).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 수정 후 `client/src/components/home/types.ts`에서 해당 두 제품의 `position` 값을
  다시 읽어서 정확히 반영됐는지 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
