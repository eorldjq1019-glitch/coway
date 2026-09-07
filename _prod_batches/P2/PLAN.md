---
intent: 사장님 지적(2026-09-08, 757px) — 히어로 시퀀스에서 "사진(카드)이 보드로 모이면 바로 그 밑에서부터 카드가 내려와야" 하는데, 지금은 보드가 사라진 뒤 지갑 앞에서만 카드가 나타난다. 레퍼런스(렌탈.mp4): 보드 하단에서 카드가 빠져나와 한 줄기로 내려가 지갑 슬롯에 들어간다. 함께 16-E 폴리시 잔여 2건(제목 페이드가 보드와 겹치는 순간, 지갑 "최대…" 줄 뒤로 슬롯 카드 비침)
risk: medium
owns:
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - partners-recruiting/client/src/components/WalletArt.tsx
  - partners-recruiting/client/src/components/WalletArt.test.tsx
  - partners-recruiting/client/src/components/heroLayout.ts
  - partners-recruiting/client/src/components/heroLayout.test.ts
  - _prod_batches/P2/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2 && npm run check && npm test && npm run build && python ../_prod_batches/P2/check_card_path.py
attempt: 1
prior_failure:
  - 16-C~FIX2는 카드를 지갑 컴포넌트 안에서만 다뤄 보드→지갑 구간에 카드가 없었다. 카드는 **시퀀스 레벨**(HeroScrollSequence)의 독립 레이어로 두고 보드·지갑 위치를 progress로 잇는다
open:
  - none
---
# P2 — 카드 동선(보드 하단 → 지갑 슬롯) + 폴리시 2건

## 사실(클로드 확인, 사장님 757px 스크린샷·16-E/FIX2 실측)
- 현재 슬롯 카드는 `WalletArt` 내부 클리핑 컨테이너(지갑 위 45%~슬롯)에서만 렌더 → progress 0.68 이전에는 존재하지 않음. 보드(0.45~0.62 위로 퇴장)와 지갑(0.50~0.68 상승) 사이 화면에 카드가 없다.
- 제목 페이드 0.30~0.42 동안 보드(0.20~0.30 등장)와 겹침. 지갑 "최대 …원" 줄이 슬롯 카드 위치와 겹침(16-E §7 부분 해결).

## 설계(클로드 확정)
1. **시퀀스 레벨 카드 레이어** `HeroSlotCard`(HeroScrollSequence 안, z-index: 보드(20) < 카드(25) < 지갑 몸체(30) < 금액 텍스트(40)). 위치는 `useTransform(progress)`로:
   - 0.40~0.46: 보드 하단 중앙에서 카드 상단이 나타남(카드 top = 보드 rect bottom − 8%카드높이, opacity 0→1, scale .92→1).
   - 0.46~0.78: 카드 top이 **보드 하단 → 지갑 슬롯 라인**으로 선형 이동(보드는 위로 빠지고 지갑은 아래에서 올라오므로 두 rect를 매 프레임 측정하지 않고, **보드 최종 위치(−75vh)·지갑 최종 위치(0)** 기준 고정 좌표로 보간). x는 무대 중앙 고정. 카드 폭 = 지갑 폭 × 0.62(기존).
   - 0.78~1.0: 카드 top = 슬롯 라인 − 22%카드높이(기존 FIX2 종착 상태). 슬롯 아래 부분은 지갑 몸체(z30)가 덮으므로 클리핑 컨테이너 불필요 → `WalletArt`의 내부 슬롯 카드·클리핑 컨테이너 **삭제**(중복 렌더 금지), `WalletArt`는 지갑 이미지 + 슬롯 그림자 + 금액 오버레이만.
   - 지갑 이미지의 슬롯 위쪽 부분(상단 28%)은 카드가 **뒤**로 들어가야 하므로 지갑 이미지를 두 겹으로 자른다: 아래 겹(전체, z30) 위에 카드(z25)가 오면 카드가 지갑 위로 보이는 문제 → 대신 **지갑 상단 28%만 별도 `<img>`(clip-path inset(0 0 72% 0), z35)**로 얹어 카드가 그 뒤로 들어가게. 이렇게 하면 카드가 슬롯 라인 아래로 내려간 부분은 지갑 상단 겹에 가려진다.
2. **제목 페이드**: 0.30~0.42 → **0.22~0.32**(보드 배경 등장 0.20~0.30과 맞물림, 카드 모임 완료 0.30 직후 제목 완전 소멸). 카드 6장 모임 구간 0→0.30 유지.
3. **"최대 …" 줄**: 금액 오버레이를 지갑 높이 50~68% 영역으로 내리고, 슬롯 카드 종착 위치(슬롯 라인 위 22%카드높이 ≈ 지갑 높이 28%−15%)와 겹치지 않음을 게이트로.
4. 테스트: progress 0.40/0.46/0.62/0.78/1.0에서 HeroSlotCard opacity·top 목표값(MotionValue set), WalletArt에 슬롯 카드 없음, 제목 opacity 0.32에서 0.
5. 게이트 `check_card_path.py`(vite preview + Playwright chrome, 375·757·1280): 진행 0.40·0.50·0.62·0.70·0.78·1.0에서 **카드 파란 픽셀**(FIX2 판정식)이 (a) 0.40~0.46 보드 하단 아래 60px 띠에 존재, (b) 0.50·0.62·0.70에서 화면에 존재하며 top이 단조 증가, (c) 1.0에서 슬롯 위 22% 띠에만 존재하고 금액 텍스트 rect와 교차 0. 제목 opacity 0.32에서 0. 스크린샷 18장.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 이미지 수정 금지. 검증 포그라운드. 커밋 1개 `P2: 히어로 카드 동선(보드 하단→지갑 슬롯 연속), 제목 페이드 선행, 금액 줄 겹침 제거`. REPORT 원문(픽셀 표 포함).
