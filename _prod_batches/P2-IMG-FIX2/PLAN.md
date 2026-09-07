---
intent: P2-IMG-FIX(75cd7a6)가 rect 기반 게이트는 PASS였지만 실제 1920 스크린샷에서 카드가 보이지 않는다 — p0.68에 카드 없음, p1.0에 슬롯 위로 희미한 반투명 사각형만. rect는 맞고 **픽셀이 틀린** 상태. 이번엔 픽셀 색으로 판정하는 게이트로 고친다
risk: low
owns:
  - partners-recruiting/client/src/components/WalletArt.tsx
  - partners-recruiting/client/src/components/WalletArt.test.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - _prod_batches/P2-IMG-FIX2/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-IMG-FIX2 && npm run check && npm test && npm run build && python ../_prod_batches/P2-IMG-FIX2/check_wallet_pixels.py
attempt: 2
prior_failure:
  - FIX 1차: 게이트가 getBoundingClientRect 교집합만 재서, 카드 요소가 "있지만 안 보이는" 상태(불투명도·겹침·클리핑)를 PASS로 냈다. 게이트는 반드시 스크린샷 픽셀을 샘플링한다
open:
  - none
---
# P2-IMG-FIX2 — 슬롯 카드가 실제로 보이게 (픽셀 게이트)

## 사실(클로드 확인, `_prod_batches/P2-IMG-FIX/shots/d1920-p0.68.png`·`d1920-p1.0.png`)
- p0.68(카드가 지갑 위로 완전히 솟아야 하는 시점): 지갑 위 영역에 카드 픽셀 0. p1.0: 슬롯 라인 위에 폭 60%·높이 약 6%의 **반투명(약 25%) 사각형**만 보임 — 카드 이미지가 거의 투명하거나, 다른 레이어(슬롯 그림자 오버레이 z12, 지갑 img)에 가려짐.
- 코드: `WalletCard.tsx:98-99` `slotCardY=[0.68,0.78]→[100,22]`, `slotCardOpacity=[0.62,0.68]→[0,1]`. `WalletArt.tsx:56-58` 컨테이너 `top:-45%; height:73%; zIndex:10`, 카드 `top: cardTop`, `opacity: finalCardOpacity`, `:84-86` 슬롯 그림자 `height:6%; zIndex:12`.

## 할 일
1. **원인을 코드로 특정해 REPORT에 파일:행으로 적고 고친다.** 확인할 후보(전부 검사): (a) `cardTop` 계산이 컨테이너 기준 %와 지갑 기준 %를 섞어 카드가 컨테이너 밖(위쪽 -45% 너머)에 그려짐 (b) `finalCardOpacity`가 MotionValue가 아니라 숫자 0으로 고정되거나 `useTransform` 결과가 style에 바인딩되지 않음 (c) 컨테이너 `overflow:hidden`이 카드의 **위쪽**까지 잘라냄(컨테이너 top이 지갑 top보다 위에 있어야 하는데 부모 `overflow:hidden`이 있으면 무효) — WalletArt 래퍼와 WalletCard의 `overflow`를 전부 `visible`로 (d) 지갑 `<img>`에 z-index가 없고 `position:absolute`인데 카드 컨테이너보다 뒤에 오는 형제가 아니면 stacking 순서로 덮임 → 지갑 img `zIndex:1`, 카드 컨테이너 `zIndex:10`, 슬롯 그림자 `zIndex:11`(카드 아래 6%만), 금액 오버레이 `zIndex:20` 명시 (e) `srcSet`의 `sizes`가 0에 가까워 브라우저가 1px 이미지를 고름.
2. 카드 이미지에 `opacity` 외에 `visibility`·`display` 조작 없음. 카드 `<img>`는 `width:100%; height:auto; display:block`.
3. 게이트 `check_wallet_pixels.py`(Playwright chrome, vite preview, 375×812·1280×800·1920×1080, 진행 0.68·0.78·0.95·1.0): 스크린샷을 PIL로 열어 **지갑 rect 기준** 두 영역을 샘플링 — A = 지갑 상단 위 0~45% 높이(카드가 솟는 영역), B = 슬롯 라인 위 0~22% 카드 높이 띠. "카드 픽셀" = `B > 120 and B > R+40 and B > G+10`(파란 카드) 또는 `R,G,B > 225`(흰 로고 원). 판정: p0.68에서 A의 카드 픽셀 비율 ≥ 35%; p0.95·1.0에서 B의 카드 픽셀 비율 ≥ 50%이고 A의 비율 ≤ 5%(카드가 내려갔음). 세 폭 모두. 화살표 클릭 후 0.1s·0.7s 금액 텍스트가 다름(굴림). 실패 시 어느 폭·진행·영역·비율인지 출력하고 exit 1. 스크린샷 12장 + 샘플 영역을 빨간 박스로 그린 디버그 이미지 12장 → `shots/`.
4. 테스트 갱신: 컨테이너·z-index 값 단언, opacity MotionValue 바인딩 단언.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 이미지 수정 금지. 검증 포그라운드. 커밋 1개 `P2-IMG-FIX2: 슬롯 카드 실제 가시성 정정(스택 순서·클리핑·불투명도) + 픽셀 게이트`. REPORT 원문(픽셀 비율 표 포함).
