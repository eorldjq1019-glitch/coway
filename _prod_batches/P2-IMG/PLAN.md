---
intent: 사장님이 Antigravity IDE로 생성한 지갑·카드·사진 자산(클로드가 워터마크 제거·그린 키잉·webp 변환 완료, `partners-recruiting/client/public/brand/`)을 파트너스 히어로에 연결한다 — SVG 지갑(WalletArt)을 실사 지갑 이미지로, 슬롯 카드를 파란 멤버십 카드 이미지로, 히어로 사진 카드 2장을 새 사진으로. 이미지 파일은 클로드가 커밋한다(agy는 코드만)
risk: low
owns:
  - partners-recruiting/client/src/components/WalletArt.tsx
  - partners-recruiting/client/src/components/WalletArt.test.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/lib/randomProductImage.ts
  - partners-recruiting/client/src/lib/randomProductImage.test.ts
  - _prod_batches/P2-IMG/REPORT.md
  - _prod_batches/P2-IMG/shots/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-IMG && npm run check && npm test && npm run build && python ../_prod_batches/HOTFIX16-C/check_layout.py
attempt: 1
prior_failure:
  - 16-D에서 클로드가 만든 자산을 git add 하지 않아 프로덕션 404. 이번엔 자산은 이미 커밋 대상에 올려 두었고(클로드 책임), agy는 경로 존재를 `fs.existsSync`로 테스트에서 단언한다
open:
  - none
---
# P2-IMG — 히어로 지갑·카드·사진 실사 자산 연결 (2026-09-07)

## 자산(존재, 수정·재생성 금지) — `partners-recruiting/client/public/brand/`
| 파일 | 크기(px) | 용도 |
|---|---|---|
| `wallet-front.webp`(1280w) / `wallet-front-1x.webp`(640w) / `wallet-front.png`(원본 1156×973, 알파) | 가로 1156 : 세로 973 | 지갑 정면. **카드 슬롯은 상단 ~28% 높이**(y≈ 전체의 0.27~0.30)에 가로로 나 있음, 스냅 버튼 우하단 |
| `wallet-slot-card.webp`(1280w) / `-1x`(640w) / `.png`(1817×1193, 알파) | 1817 : 1193 | 슬롯에 들어가는 파란 멤버십 카드 |
| `hero-card-photo-partner.webp`(900×1200) / `-1x`(450×600) | 3:4 | 히어로 "파트너스" 카드 사진 |
| `hero-card-photo-benefit.webp`(900×1200) / `-1x`(450×600) | 3:4 | 히어로 "공식 혜택" 카드 사진 |
`raw/` 폴더는 원본·중간물이며 커밋 대상 아님(읽기만).

## 할 일
1. **WalletArt를 이미지 기반으로**: SVG 몸체를 `<img src="/brand/wallet-front.webp" srcSet="…-1x.webp 640w, …webp 1280w" sizes="(max-width: 640px) 92vw, 640px">`로 교체(래퍼 `position: relative; aspect-ratio: 1156/973`). 슬롯 카드는 `<img src="/brand/wallet-slot-card.webp">`를 지갑 폭의 **62%** 너비로, 슬롯 위치(지갑 높이의 **28%** 지점)를 기준으로 `clip-path: inset(0 0 X 0)`/래퍼 `overflow:hidden`으로 **슬롯 아래는 가려지고 위쪽만 보이게**. `slotCardY`는 기존 MotionValue 그대로: 진행 0.68→0.78에서 카드가 슬롯 위 24%높이 → 슬롯 안(상단 8%만 보임)으로 내려감. `WALLET_SLOT_TOP`·`WALLET_CARD_HEIGHT` 상수는 **퍼센트 기준**으로 재정의하고 export 이름 유지(호출부 변경 최소화). 금액 텍스트 오버레이(HTML)는 지갑 중앙 하단(지갑 높이 45~70% 영역), z-index는 슬롯 카드보다 위(16-E §7 유지), 흰 텍스트 + `text-shadow`. `prefers-reduced-motion`: 카드가 슬롯에 들어간 최종 상태 정적.
2. **히어로 사진 카드**: `HeroScrollSequence.tsx:18-19`·`HeroCollage.tsx`·`randomProductImage.ts`의 `coway-merit-support`→`/brand/hero-card-photo-partner.webp`, `coway-merit-income`→`/brand/hero-card-photo-benefit.webp`(srcSet 1x 포함). `kind:"photo"` 그대로. 다른 카드(제품 누끼)는 변경 금지.
3. 테스트: (a) `WalletArt` 렌더에 `img[src*="wallet-front"]`·`img[src*="wallet-slot-card"]` 존재, SVG 몸체 없음 (b) 자산 4종 파일 실존 `fs.existsSync(path.join(process.cwd(),"client/public/brand/…"))` (c) 히어로 6장 imageUrl 집합에 새 사진 2개 포함·`coway-merit-support/income` 0건 (d) 16-E의 슬롯 카드 ∩ 금액 텍스트 검증 유지.
4. 스크린샷: `check_layout.py` 재사용해 375 progress 0·0.75·0.95, 1280 0.75 → `_prod_batches/P2-IMG/shots/`. 0.95에서 지갑 실사·카드가 슬롯에 들어간 상태·금액이 가려지지 않아야 함.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지(갱신 허용). 이미지 파일 생성·수정·삭제 금지(brand/ 읽기만). 목업 스크린샷 금지. 검증은 포그라운드 실행. 커밋 1개 `P2-IMG: 히어로 지갑·슬롯 카드·사진 카드 실사 자산 연결`(`git add`는 owns의 코드·테스트·REPORT·shots만). REPORT 원문.
