---
intent: 사장님 지적(2026-09-07 스크린샷 2장) — 히어로 보드 카드에서 "파트너스"와 "공식 혜택"이 같은 스톡 사진을 쓰고, 카드 배경이 3색 파스텔 반복이라 단조롭다. 또 "정수기 얼음" 라벨에 매트리스 사진이 나온다(shared/categoryLabels의 onebody 오표기 — 실제는 BEREX 원바디 매트리스)
risk: low
owns:
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/heroCardTheme.ts
  - partners-recruiting/client/src/components/heroCardTheme.test.ts
  - partners-recruiting/client/src/lib/randomProductImage.ts
  - partners-recruiting/client/src/lib/randomProductImage.test.ts
  - partners-recruiting/shared/categoryLabels.ts
  - partners-recruiting/shared/categoryLabels.test.ts
  - customer-home/shared/categoryLabels.ts
  - customer-home/shared/categoryLabels.test.ts
  - _prod_batches/HOTFIX16-E/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX16-E && npm test && npm run build && cd ../customer-home && npx vitest run shared/ && npm run build
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX16-E — 히어로 카드 이미지 중복·색·라벨 정정 (2026-09-07)

## 사실(클로드 확인)
- `HeroScrollSequence.tsx:106-107`·`HeroCollage.tsx:42,51`: "파트너스" `/og-partners.png`, "공식 혜택" `/manus-storage/coway-merit-income_db7096b6.webp` — **두 파일 모두 같은 사진**(두 여성이 태블릿 보는 컷).
- 배경 `BG_CYCLE = [#e8f1ff, #d7ffe2, #ffebd6]` 3색 반복(단색 플랫).
- `shared/categoryLabels.ts:8` `onebody: "정수기 얼음"` — 매니페스트의 onebody는 "BEREX 원바디 2 매트리스". 두 앱의 파일이 동일 사본이므로 **둘 다** 고친다.
- 사용 가능한 사람 사진(중복 없음): `coway-merit-support`(여성·휴대폰·거실), `coway-merit-performance`(여성·수첩·책상), `coway-merit-flexible-time`(남성·휴대폰·창가), `coway-merit-income`(두 여성·태블릿).

## 할 일
1. **이미지 중복 제거**: "파트너스" 카드 → `/manus-storage/coway-merit-support_1adb263d.webp`, "공식 혜택" 카드 → `/manus-storage/coway-merit-income_db7096b6.webp` 유지. `og-partners.png`는 히어로 카드에서 제거(OG 메타용으로만). `FALLBACK_HERO_ITEMS`의 `massage`도 `og-partners.png` → `coway-merit-flexible-time` 로. 테스트: 렌더된 6장 `imageUrl` 집합 크기 = 6, `og-partners.png` 미포함.
2. **카드 테마(`heroCardTheme.ts`)**: 6개 고정 테마(카드 idx 기준, 순환 아님).
   | idx | 이름 | 배경 그라디언트(135°) | 테두리 | 라벨색 |
   |---|---|---|---|---|
   | 0 | sky | `#e6f4ff → #c9e6ff` | `rgba(38,192,255,.35)` | `#0b4a7a` |
   | 1 | mint | `#e3fbea → #bff2d0` | `rgba(0,204,61,.30)` | `#0f5a2e` |
   | 2 | peach | `#fff0e0 → #ffd9b8` | `rgba(255,161,48,.35)` | `#7a3d05` |
   | 3 | lavender | `#efe9ff → #dccdff` | `rgba(142,81,255,.30)` | `#3f1f8a` |
   | 4 | lemon | `#fff9dc → #ffefa8` | `rgba(255,200,55,.40)` | `#6b5300` |
   | 5 | rose | `#ffe9f2 → #ffcfe1` | `rgba(230,0,194,.25)` | `#7a0f52` |
   각 카드: 상단 우측 `radial-gradient(circle at 80% 15%, rgba(255,255,255,.75), transparent 45%)` 하이라이트, 1px 테두리, `box-shadow: 0 8px 20px -12px rgba(8,48,76,.25)`, 제품 이미지에 `drop-shadow(0 10px 12px rgba(8,48,76,.18))`. 라벨은 카드 하단 pill(흰 배경 .7, 11px/700, 라벨색). 대비 4.5:1 이상(테스트에서 계산).
3. **사진 카드(파트너스·공식 혜택)**: 제품 누끼와 달리 사진은 **카드 전체를 채움**(`object-cover`, 카드 라운드 그대로), 하단 40% `linear-gradient(transparent, rgba(8,48,76,.65))` 오버레이 위에 흰 라벨 pill. 제품 카드와 사진 카드를 `HeroMotionCard`가 `item.kind === "photo"`로 분기(`HeroProductCardItem`에 `kind?: "product"|"photo"` 추가, 기본 product).
4. **라벨 정정**: 두 앱 `shared/categoryLabels.ts` `onebody: "원바디 매트리스"`. 테스트(양쪽): `getCategoryLabel("onebody") === "원바디 매트리스"`, 두 파일 export 객체 deep-equal(사본 동일성).
5. `HeroCollage.tsx`(reduced-motion 정적 경로)도 같은 테마·이미지 사용(카드 정의를 `HeroScrollSequence`에서 export한 `buildHeroCards()`로 단일화, 복사 금지).
6. 스크린샷 375·1280 progress 0.35(보드 상태) 각 1장 → `_prod_batches/HOTFIX16-E/shots/`(16-C의 `check_layout.py`를 재사용해 캡처만, 게이트 재실행 포함).

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 새 이미지 생성·다운로드 금지(위 4장만 사용). 16-C·16-D가 만든 레이아웃·구간·헤더 로직 변경 금지. 커밋 1개 `HOTFIX16-E: 히어로 카드 이미지 중복 제거·6색 테마·사진 카드·원바디 라벨 정정`. REPORT 원문.

## 7. (16-C 검수 추가, 클로드 확인 `_prod_batches/HOTFIX16-C/shots/m375-p0.95.png`) 지갑 슬롯 카드가 금액 텍스트를 가린다
- progress 0.95에서 흰 슬롯 카드가 지갑 중앙 "276,381원"·"최대 …" 줄 위를 지나가며 텍스트를 덮는다. 카운트업도 0.95에 미완(스펙은 0.90 완료).
- 정정: 슬롯 카드는 지갑 **하단 슬롯 안**(y 범위: 슬롯 상단 −40%카드높이 ~ 슬롯 상단)에서만 움직이고 금액 영역(지갑 높이 30~62%)과 교차 금지. 금액 텍스트 컨테이너는 z-index를 슬롯 카드보다 위로. 카운트업 구간 `[0.72, 0.90]` 그대로, `Math.round` 후 0.90 이상이면 target 고정 표기.
- 지갑 몸체: 상단 라벨 pill("정수기 3대 추천 시")이 스티치 점선과 겹치지 않게 pill을 스티치 안쪽으로 12px 내림. 스냅 버튼은 우하단 그대로.
- 테스트: progress 0.95·1.0에서 슬롯 카드 rect ∩ 금액 텍스트 rect = ∅(jsdom에서는 style 값으로: `slotCardY` 최종값이 슬롯 top 이상), 0.90에서 countUpText == target.toLocaleString().
- owns 추가: `partners-recruiting/client/src/components/WalletCard.tsx`, `WalletArt.tsx`, `WalletCard.test.tsx`, `WalletArt.test.tsx`. 스크린샷에 375 progress 0.95 1장 추가(`check_layout.py` 재사용).
