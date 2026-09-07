---
intent: 사장님 프로덕션 확인(2026-09-07, 1920px 데스크톱) — (1) 스크롤 중간에 카드가 내려오는 게 안 보이고, 끝난 뒤에도 슬롯에 카드가 거의 안 보임(얇은 띠만). 원인은 슬롯 카드 클리핑 컨테이너가 지갑 상단 0~28% 안에만 있고 카드 top이 그 안에서 71%로 시작해, 카드가 지갑 밖으로 올라온 상태가 아예 렌더되지 않음. (2) 좌우 화살표로 시나리오를 바꿀 때 금액이 이전 값에서 새 값으로 굴러가는 애니메이션이 P2-IMG에서 빠짐(`countUpText`가 isDone이면 즉시 최종 문자열 반환)
risk: low
owns:
  - partners-recruiting/client/src/components/WalletArt.tsx
  - partners-recruiting/client/src/components/WalletArt.test.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - _prod_batches/P2-IMG-FIX/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-IMG-FIX && npm run check && npm test && npm run build && python ../_prod_batches/P2-IMG-FIX/check_wallet.py
attempt: 1
prior_failure:
  - P2-IMG는 375 스크린샷 한 장(p0.95)만 보고 통과시켰다. 데스크톱(1280·1920)과 중간 진행(0.68·0.72)을 실측하지 않아 카드가 안 보이는 걸 놓쳤다. 이번엔 3폭 × 4진행도 실측 게이트
open:
  - none
---
# P2-IMG-FIX — 슬롯 카드 가시성 + 금액 전환 애니메이션 (2026-09-07)

## 사실(클로드 확인, `WalletArt.tsx:44-73`, `WalletCard.tsx:95-118`)
- 클리핑 컨테이너: `top:0; height:28%`(지갑 높이 기준), 카드 `top = finalCardY/28*100%`. 기본 `finalCardY = 20` → 카드가 컨테이너의 71% 지점부터 시작해 **컨테이너 안에 보이는 부분은 지갑 높이의 8%**뿐. 지갑 위로 솟은 상태는 컨테이너 밖이라 렌더 안 됨 → 스크롤 중간에도 안 보임.
- `wallet-front.png`의 실제 슬롯 위치: 이미지 높이의 **27~30%**(bbox 크롭+24px 패딩 포함 기준).
- `countUpText`: `v >= 0.90 || isDone`이면 즉시 `targetValue` 문자열. 16-B 이전에는 시나리오 전환 시 `AnimatedNumber`로 굴러갔다.

## 할 일
1. **카드 가시성**: 클리핑 컨테이너를 `top: -45%; height: 73%`(지갑 기준, 즉 지갑 위 45%까지 포함해 슬롯 라인 28%에서 끝남)로 바꾼다. 카드 폭 62%, 카드 높이는 이미지 비율(1817:1193 ≈ 0.657)로 **지갑 폭 × 0.62 × 0.657 ≈ 지갑 높이의 48%**. `slotCardY`를 **"슬롯 라인 위로 솟은 비율"**로 재정의: 진행 0.68에서 카드 하단이 슬롯 라인에 닿고 카드 전체가 위로 보임(솟은 비율 100%) → 0.78에서 카드 상단 **22%만** 보임(솟은 비율 22%) → 1.0까지 유지. `WALLET_SLOT_TOP=28`, `WALLET_CARD_HEIGHT`는 삭제하고 `WALLET_CARD_VISIBLE_END=22`·`WALLET_CARD_VISIBLE_START=100` export. 카드가 지갑 위로 솟아 있을 때 지갑 밖(투명 영역)에서도 보여야 하므로 **WalletArt 래퍼의 `overflow`는 visible**, 클리핑은 이 컨테이너만. z-index: 카드 컨테이너(10) < 금액 오버레이(20). 카드 아래쪽 가장자리에 슬롯 그림자(`linear-gradient(transparent, rgba(0,0,0,.35))` 높이 6%)를 슬롯 라인 위에 얹어 "들어가는" 느낌.
   - `prefers-reduced-motion`: 솟은 비율 22% 정적.
2. **금액 전환 애니메이션**: `isDone` 상태에서 `targetValue`가 바뀌면 이전 값 → 새 값으로 **600ms easeOut** 굴림(`framer-motion`의 `animate(from, to, { duration: .6, onUpdate })` 또는 기존 `AnimatedNumber` 재사용 — 있으면 재사용). 스크롤 카운트업(0.72→0.90)은 그대로. 좌우 화살표·시뮬레이터 값 변경 모두 같은 경로.
3. 테스트: (a) `WalletArt` 컨테이너 style `top:-45%`·`height:73%`, 카드 top이 시작·끝 비율에 맞음 (b) `WalletCard` isDone에서 시나리오 next 후 즉시 문자열이 최종값이 아니고 700ms 뒤 최종값(fake timers) (c) 기존 16-E 슬롯 카드∩금액 텍스트 검증 유지.
4. `check_wallet.py`(Playwright chrome, vite preview): 375×812·1280×800·1920×1080 × 진행 0.68·0.75·0.95·1.0 → `img[src*=wallet-slot-card]`의 **보이는 rect**(클리핑 컨테이너와 교집합)가 0.68에 카드 높이의 ≥90%, 0.95·1.0에 18~26%, 항상 폭 > 0. 화살표 클릭 후 0.1s·0.7s에 금액 텍스트 스냅샷 2개가 달라야 함(굴림 관측). 스크린샷 12장 → `shots/`. 실패 시 exit 1.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 이미지 파일 수정 금지. `computePayout`·시나리오·트래킹 변경 금지. 검증 포그라운드. 커밋 1개 `P2-IMG-FIX: 슬롯 카드 가시 범위(지갑 위 45%~슬롯) 재정의, 시나리오 전환 금액 굴림 복원`. REPORT 원문(check_wallet.py JSON 포함).
