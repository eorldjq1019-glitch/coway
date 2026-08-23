# Gates: customer-home 터치 타겟 보정

OWNS: customer-home/client/src/index.css
TIER: Tier 1 (Light/Boilerplate)
Scope: 모바일 폭(max-width:700px)에서 `.minimap-trigger`/`.all-products-trigger`를
44px, `.text-size-control button`/`.all-products-wishlist-toggle`를 36px로
키우는 오버라이드 미디어쿼리를 `customer-home/client/src/index.css`에 추가한다.
정확히 아래 블록을 파일 끝에 추가할 것(값을 임의로 바꾸지 말 것):
```css
@media (max-width: 700px) {
  .minimap-trigger, .all-products-trigger { width: 44px; height: 44px; }
  .text-size-control button { width: 36px; height: 36px; }
  .all-products-wishlist-toggle { width: 36px; height: 36px; }
}
```

- [x] G1: 모바일 터치 타겟 오버라이드 블록이 실제로 추가됨
  CHECK: grep -Fq ".minimap-trigger, .all-products-trigger { width: 44px; height: 44px; }" customer-home/client/src/index.css && echo TOUCH_TARGET_OK
  EXPECT: TOUCH_TARGET_OK
  CWD: .
  EVIDENCE: exit=0; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\cs376\안티그래비티\코웨이; path=8f43df7dca4a/57 entries; output=TOUCH_TARGET_OK

- [x] G2: 나머지 두 컨트롤(36px)도 정확히 반영됨
  CHECK: grep -Fq ".text-size-control button { width: 36px; height: 36px; }" customer-home/client/src/index.css && grep -Fq ".all-products-wishlist-toggle { width: 36px; height: 36px; }" customer-home/client/src/index.css && echo TOUCH_TARGET_SECONDARY_OK
  EXPECT: TOUCH_TARGET_SECONDARY_OK
  CWD: .
  EVIDENCE: exit=0; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\cs376\안티그래비티\코웨이; path=8f43df7dca4a/57 entries; output=TOUCH_TARGET_SECONDARY_OK

- [x] G3: 기존 데스크톱(700px 초과) 크기값은 그대로 유지됨(회귀 없음) — 수동 확인
  EVIDENCE: grep 확인 — .minimap-trigger/.all-products-trigger 30px, .text-size-control button 18px, .all-products-wishlist-toggle 22px 기본 규칙 미변경, @media(max-width:700px) 블록만 파일 끝에 추가됨
