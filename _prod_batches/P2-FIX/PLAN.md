---
intent: P2(9bd2717) 검수 불합격 — 375 p0.50 샷에서 카드가 보드 **위쪽**(헤더 근처)에 나타난다. 원인(코드 확정): `useHeroSlotCardMotionValues`의 cardTop이 p≤0.46에서 startTop(보드 하단 ≈ 541px@375)이고 p>0.46에서 tStart(≈40px)로 **불연속 점프**한 뒤 내려온다. 또 zIndex 32로 보드(z20) 위에 그려져 "보드 밑에서 빠져나오는" 느낌이 없다. P2 플랜의 "보드 최종 위치(−75vh) 고정 좌표 보간" 지시 자체가 잘못이었다(보드는 0.45~0.62에 이동 중이므로 고정 좌표를 쓰면 점프한다)
risk: medium
owns:
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/heroLayout.ts
  - partners-recruiting/client/src/components/heroLayout.test.ts
  - _prod_batches/P2-FIX/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-FIX && npm run check && npm test && npm run build && python ../_prod_batches/P2-FIX/check_card_path.py
attempt: 1
prior_failure:
  - P2는 보드의 최종 위치 기준 고정 좌표로 보간해 0.46에서 카드가 화면 하단→상단으로 점프했다. 카드 위치는 **매 progress에서 실제 보드 위치**(boardY(p) 픽셀 환산)를 따라 연속으로 계산한다
open:
  - none
---
# P2-FIX — 카드 동선 연속화(보드에 붙어 올라가다 → 떨어져 슬롯으로)

## 사실(클로드 확인, wt-p1 9bd2717)
- `HeroScrollSequence.tsx:65-70`: `startTop = boardBottom − 0.08cardH`, `tStart = max(30, finalTop×0.15)`, `p≤0.46 → startTop`, `0.46<p<0.78 → tStart→finalTop 선형`. 375×812 기준 startTop≈541, tStart≈40, finalTop≈270 → 0.46에서 약 500px 점프. 샷 m375-p0.50: 카드가 보드 첫 줄 위에 겹침.
- `boardY = useTransform(progress, [0,0.45,0.62,1], ["0vh","0vh","-75vh","-75vh"])` → 보드 하단 실제 y(px) = `boardBottom − 0.75·vh·clamp((p−0.45)/0.17, 0, 1)`.
- 카드 zIndex 32(보드 z20 위). 지갑 몸체 z30, 상단 28% 오버레이 z35, 금액 z40.
- 기존 게이트 `_prod_batches/P2/check_card_path.py`는 6개 progress에서 top 단조증가만 봐서 점프를 못 잡았다.

## 설계(클로드 확정 — 재해석 금지)
`heroLayout.ts`에 순수 함수 추가(테스트 대상):
```ts
export function boardBottomAt(p: number, layout: HeroSlotCardLayout, vh: number): number
  // boardBottom − 0.75*vh*clamp((p−0.45)/0.17, 0, 1)
export function slotCardTopAt(p: number, layout: HeroSlotCardLayout, vh: number): number
  // attachTop(p) = boardBottomAt(p) − 0.08*cardH
  // 분리점 pDetach = clamp(0.45 + 0.17 * (attachTop(0.45) − (finalTop − 0.5*cardH)) / (0.75*vh), 0.46, 0.60)
  //   (= 카드 상단이 finalTop보다 카드높이 절반 위에 도달하는 progress)
  // p ≤ pDetach → attachTop(p)                        [보드에 붙어 함께 올라감]
  // pDetach < p < 0.78 → attachTop(pDetach) → finalTop 선형   [떨어져 내려와 슬롯으로]
  // p ≥ 0.78 → finalTop
```
`useHeroSlotCardMotionValues`: `cardTop = useTransform(progress, p => slotCardTopAt(p, layout, dims.vh))`. `startTop/tStart` 삭제. zIndex는 `useTransform(progress, p => p < 0.62 ? 18 : 32)`(보드 뒤에서 나오다 보드 소멸 후 지갑 위로). opacity 0.36~0.40, scale, clip(0.68~0.78) 유지.

**성질(테스트·게이트가 확인)**: 375×812·757×1024·1280×800 각각에서 (1) p∈[0.40,1.0] 0.01 간격으로 |top(p+0.01)−top(p)| ≤ 0.06·vh (연속), (2) p≤pDetach 구간 top 단조 감소(보드와 함께 상승), pDetach≤p≤0.78 단조 증가(하강), (3) top(0.40) = boardBottom − 0.08cardH ± 1, top(0.78..1) = finalTop.

## 테스트
- `heroLayout.test.ts`: 위 (1)(2)(3)을 세 뷰포트에서 단언. 기존 P2 테스트 (c)의 0.46/0.62 top 기대값을 새 함수 값으로 갱신(기대값을 함수로 계산하지 말고 **숫자 리터럴**로 적어 회귀 고정 — 375 기준 값 3개 이상).
- `HeroScrollSequence.test.tsx`: 기존 테스트 삭제 금지. (c)에서 zIndex 0.50→18, 0.70→32 단언 추가.

## 게이트 `_prod_batches/P2-FIX/check_card_path.py`
`_prod_batches/P2/check_card_path.py`를 복사해 확장(vite preview + Playwright chrome, 375·757·1280). progress 0.40·0.44·0.48·0.52·0.56·0.60·0.64·0.70·0.78·1.0(10점) 카드 파란 픽셀 판정(FIX2 판정식 그대로):
- (a) 0.40·0.44에서 파란 픽셀 bbox 상단이 **보드 요소 rect bottom − 0.1·cardH 이상**(즉 보드 하단 근처에서만 보임), 화면 상단 25% 영역에 파란 픽셀 0.
- (b) 인접 progress 간 파란 bbox top 변화 ≤ 0.08·vh(점프 없음). 0.64→0.70→0.78 top 단조 증가.
- (c) 1.0에서 슬롯 위 22% 띠에만 존재, 금액 텍스트 rect와 교차 0(기존 유지).
- 샷 30장 `_prod_batches/P2-FIX/shots/{m375,t757,d1280}-p{..}.png`. 픽셀 표를 REPORT에.

규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 이미지·WalletArt·WalletCard 수정 금지. `_prod_batches/P2/**` 수정 금지. 검증 포그라운드(백그라운드 대기 금지). 커밋 1개 `P2-FIX: 카드 동선 연속화(보드 실제 위치 추종 → 분리 → 슬롯), 보드 뒤 z-index`. REPORT 원문(픽셀 표 포함).
