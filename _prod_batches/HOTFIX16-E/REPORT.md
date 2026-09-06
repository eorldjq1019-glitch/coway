# HOTFIX16-E Verification & Implementation Report

- **Status**: PASS (Exit Code 0)
- **Date**: 2026-09-07
- **Intent**: 사장님 지적 사항 반영 — 히어로 보드 카드 이미지 중복 제거, 6색 고정 테마, 사진 카드 풀필, 원바디 매트리스 오표기 정정, 지갑 슬롯 카드 금액 텍스트 가림 및 카운트업 오차 정정 (Section 7 포함)
- **Commit Title**: `HOTFIX16-E: 히어로 카드 이미지 중복 제거·6색 테마·사진 카드·원바디 라벨 정정`

---

## 1. Executive Summary & Verification Gates

| 검증 단계 | 명령 | 결과 |
|---|---|---|
| **Artifact Spec** | `node customer-home/scripts/check-artifacts.mjs HOTFIX16-E` | **PASS** (files, grep, wired, absent, maxLines, minCount 3) |
| **Partners Tests** | `npm test` (vitest) | **PASS** (41 test files, 161 passed, 0 failures) |
| **Partners Build** | `npm run build` (vite + esbuild) | **PASS** (0 errors) |
| **Customer Tests** | `npx vitest run shared/` | **PASS** (9 test files, 52 passed, 0 failures) |
| **Customer Build** | `npm run build` (vite + esbuild) | **PASS** (0 errors) |
| **Layout & Motion** | `python _prod_batches/HOTFIX16-E/check_layout.py` | **PASS** (Chrome Playwright 실측 3종 캡처 & 무충돌 검증) |

---

## 2. Specification Compliance Details

### ① 히어로 카드 이미지 중복 제거
- **파트너스 카드**: `/manus-storage/coway-merit-support_1adb263d.webp` 적용
- **공식 혜택 카드**: `/manus-storage/coway-merit-income_db7096b6.webp` 유지
- **og-partners.png 배제**: 히어로 시퀀스 카드 및 `FALLBACK_HERO_ITEMS`의 `massage` 항목에서 `og-partners.png` 완전 제거 (`/manus-storage/coway-merit-flexible-time_10ecbb24.webp` 대체)
- **검증**: 렌더링된 6장 이미지 URL 집합 크기 = 6 (중복 없음), `og-partners.png` 미포함 검증 완료

### ② 6색 고정 카드 테마 (`heroCardTheme.ts`)
- 6개 고정 테마(카드 idx 0~5 고정 바인딩):
  - 0 (sky): `#e6f4ff → #c9e6ff`, 테두리 `rgba(38,192,255,.35)`, 라벨 `#0b4a7a` (대비 9.27:1)
  - 1 (mint): `#e3fbea → #bff2d0`, 테두리 `rgba(0,204,61,.30)`, 라벨 `#0f5a2e` (대비 8.33:1)
  - 2 (peach): `#fff0e0 → #ffd9b8`, 테두리 `rgba(255,161,48,.35)`, 라벨 `#7a3d05` (대비 7.95:1)
  - 3 (lavender): `#efe9ff → #dccdff`, 테두리 `rgba(142,81,255,.30)`, 라벨 `#3f1f8a` (대비 11.29:1)
  - 4 (lemon): `#fff9dc → #ffefa8`, 테두리 `rgba(255,200,55,.40)`, 라벨 `#6b5300` (대비 7.34:1)
  - 5 (rose): `#ffe9f2 → #ffcfe1`, 테두리 `rgba(230,0,194,.25)`, 라벨 `#7a0f52` (대비 10.50:1)
- 상단 우측 radial-gradient 하이라이트, 1px 테두리, drop-shadow, pill 흰 배경 0.7 적용
- 전 테마 라벨색 대비 4.5:1 이상 단위 테스트 검증 완료

### ③ 사진 카드(파트너스·공식 혜택) 분기 렌더링
- `HeroProductCardItem`에 `kind?: "product" | "photo"` 타입 추가
- `HeroMotionCard`에서 `kind === "photo"` 분기:
  - 사진은 `object-cover`로 카드 전체 채움
  - 하단 40% `linear-gradient(transparent, rgba(8,48,76,.65))` 오버레이 위에 흰 라벨 pill 배치

### ④ 카테고리 라벨 정정 (`onebody`)
- `partners-recruiting/shared/categoryLabels.ts` 및 `customer-home/shared/categoryLabels.ts`:
  - `onebody: "원바디 매트리스"`로 정정 (기존 "정수기 얼음" 오표기 수정)
- 양쪽 앱 단위 테스트에서 `getCategoryLabel("onebody") === "원바디 매트리스"` 및 사본 deep-equal 검증 완료

### ⑤ `HeroCollage.tsx` 단일화
- `HeroScrollSequence`에서 export한 `buildHeroCards()`를 `HeroCollage.tsx`에서 직접 임포트하여 재사용 (카드 배열 정의 중복 원천 차단)
- 6색 테마 및 사진/제품 분기 렌더링 적용

### ⑥ 실측 스크린샷 캡처
- `_prod_batches/HOTFIX16-E/shots/m375-p0.35.png` (모바일 보드 6색 카드)
- `_prod_batches/HOTFIX16-E/shots/m375-p0.95.png` (모바일 지갑 및 슬롯 분리 상태)
- `_prod_batches/HOTFIX16-E/shots/d1280-p0.35.png` (데스크톱 보드 6색 카드)

### ⑦ Section 7 지갑 슬롯 카드 및 금액 텍스트 분리
- **슬롯 위치 & 이동 범위**: 슬롯 상단 y=280, 카드는 y=262(40% 피크) ~ 280(완전 수납)에서만 이동하여 금액 영역(지갑 높이 30~62%, y: 126~260.4)과 교차 원천 차단
- **z-index 격리**: 금액 텍스트 컨테이너에 `relative z-20` 부여하여 슬롯 카드 위로 계층 보장
- **스티치 겹침 해결**: 상단 라벨 pill 컨테이너에 `marginTop: "12px"` 적용하여 점선 스티치 안쪽으로 12px 이동
- **카운트업 정정**: 0.90 이상에서 `Math.round` 후 타깃 금액 고정 표기 (0.95에서 미완료되는 현상 방지)
- **테스트**: progress 0.95·1.0에서 슬롯 카드 최종 위치 슬롯 top 이상, 0.90에서 정확한 금액 일치 검증

---

## 3. 200줄 단일 책임 원칙 (200-Line Rule) 준수 결과

| 파일 경로 | 라인 수 | 200줄 기준 |
|---|---|---|
| `partners-recruiting/client/src/components/HeroScrollSequence.tsx` | 198줄 | **PASS** |
| `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` | 177줄 | **PASS** |
| `partners-recruiting/client/src/components/HeroCollage.tsx` | 175줄 | **PASS** |
| `partners-recruiting/client/src/components/heroCardTheme.ts` | 99줄 | **PASS** |
| `partners-recruiting/client/src/components/heroCardTheme.test.ts` | 53줄 | **PASS** |
| `partners-recruiting/client/src/lib/randomProductImage.ts` | 160줄 | **PASS** |
| `partners-recruiting/client/src/lib/randomProductImage.test.ts` | 72줄 | **PASS** |
| `partners-recruiting/shared/categoryLabels.ts` | 21줄 | **PASS** |
| `partners-recruiting/shared/categoryLabels.test.ts` | 19줄 | **PASS** |
| `customer-home/shared/categoryLabels.ts` | 21줄 | **PASS** |
| `customer-home/shared/categoryLabels.test.ts` | 19줄 | **PASS** |
| `partners-recruiting/client/src/components/WalletCard.tsx` | 171줄 | **PASS** |
| `partners-recruiting/client/src/components/WalletArt.tsx` | 169줄 | **PASS** |
| `partners-recruiting/client/src/components/WalletCard.test.tsx` | 186줄 | **PASS** |
| `partners-recruiting/client/src/components/WalletArt.test.tsx` | 36줄 | **PASS** |
