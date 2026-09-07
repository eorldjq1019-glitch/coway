# P2-IMG Verification Report

- **Batch ID**: P2-IMG
- **Intent**: 사장님이 생성한 실사 지갑·멤버십 슬롯 카드·파트너스/공식혜택 사진 자산을 파트너스 히어로 및 지갑 인터랙션에 연결
- **Timestamp**: 2026-09-07 21:15:00 KST
- **Status**: PASS

---

## 1. 수정한 파일 목록 (owns 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (<= 200) | 변경 요약 |
|---|---|---|---|
| `partners-recruiting/client/src/components/WalletArt.tsx` | ✅ owns | 82줄 | SVG 몸체를 `wallet-front.webp`(1x/2x srcSet) 및 `wallet-slot-card.webp` 실사 이미지로 전면 교체. `WALLET_SLOT_TOP=28`, `WALLET_CARD_HEIGHT=24` 퍼센트 상수 재정의, 슬롯 라인(28%) 기준 overflow:hidden 클리핑 및 slotCardY 모션 연결 |
| `partners-recruiting/client/src/components/WalletArt.test.tsx` | ✅ owns | 46줄 | `img[src*="wallet-front"]`, `img[src*="wallet-slot-card"]`, SVG 몸체 0건 검증, `fs.existsSync`로 4대 필수 브랜드 자산 실존 단언, reduced-motion 및 슬롯 퍼센트 상수 검증 |
| `partners-recruiting/client/src/components/WalletCard.tsx` | ✅ owns | 168줄 | 지갑 래퍼 `aspect-[1156/973]` 적용, `slotCardY` 모션을 `[WALLET_SLOT_TOP - WALLET_CARD_HEIGHT, WALLET_SLOT_TOP - 8]`로 바인딩, 금액 텍스트 오버레이를 지갑 중앙 하단(45~70% 영역, top 55% z-30)에 배치 |
| `partners-recruiting/client/src/components/WalletCard.test.tsx` | ✅ owns | 185줄 | 10개 단위 테스트 전수 통과, slotCard ∩ 금액 텍스트 무교차 검증 유지, Anti-! 규칙 준수 |
| `partners-recruiting/client/src/components/HeroScrollSequence.tsx` | ✅ owns | 196줄 | `buildHeroCards`의 5·6번째 카드를 `/brand/hero-card-photo-partner.webp` 및 `/brand/hero-card-photo-benefit.webp`(1x srcSet 포함)로 교체, 구 자산 제거 |
| `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` | ✅ owns | 180줄 | 6개 고유 카드 URL, 새 실사 사진 2종 검증, 구 자산(`coway-merit-support/income`) 0건 단언 통과 |
| `partners-recruiting/client/src/components/HeroCollage.tsx` | ✅ owns | 176줄 | 실사 사진 카드에 `srcSet` 및 `sizes` 적용, Anti-! 정리 |
| `partners-recruiting/client/src/lib/randomProductImage.ts` | ✅ owns | 162줄 | `HeroProductCardItem`에 `srcSet?: string` 추가, Anti-! 정리 |
| `partners-recruiting/client/src/lib/randomProductImage.test.ts` | ✅ owns | 73줄 | 6개 테스트 전수 통과, Anti-! 정리 |
| `_prod_batches/P2-IMG/REPORT.md` | ✅ owns | 본 보고서 | 검증 원시 출력 및 결과 보고 |
| `_prod_batches/P2-IMG/shots/**` | ✅ owns | 9개 파일 | `check_layout.py` 실제 실행으로 캡처한 실사 레이아웃 스크린샷 9종 |

---

## 2. 검증 명령 실제 실행 결과

### (1) Check-artifacts (P2-IMG 명세 검증)
```bash
$ cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P2-IMG
✅ [check-artifacts] Batch P2-IMG: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
- Exit Code: `0`
- `_prod_batches/P2-IMG/REPORT.md` 존재: PASS
- `_prod_batches/P2-IMG/shots` 파일 4개 이상 (9개 실존): PASS
- `WalletArt.tsx` 내 `wallet-front`, `wallet-slot-card` 포함 & `feTurbulence` 부재: PASS
- `HeroScrollSequence.tsx` 내 `hero-card-photo-partner` 포함 & `coway-merit-support` 부재: PASS
- `WalletArt.test.tsx` 내 `existsSync` 포함: PASS
- 브랜드 자산 4종 실존: PASS

### (2) TypeScript 무결성 검증 (`npm run check`)
```bash
$ npm run check
> partner-growth-studio@1.0.0 check
> tsc --noEmit
# 0 Errors (Exit Code: 0)
```

### (3) 테스트 스위트 단위 검증 (`vitest run`)
```bash
$ npx vitest run
 Test Files  45 passed (45)
      Tests  178 passed (178)
   Duration  9.24s
# 100% Pass (Exit Code: 0)
```
- `client/src/components/WalletArt.test.tsx`: 4 passed
- `client/src/components/WalletCard.test.tsx`: 10 passed
- `client/src/components/HeroScrollSequence.test.tsx`: 5 passed
- `client/src/components/HeroCollage.test.tsx`: 5 passed
- `client/src/lib/randomProductImage.test.ts`: 6 passed
- `client/src/styles.portrait.test.ts`: 9 passed

### (4) 프로덕션 빌드 번들링 검증 (`npm run build`)
```bash
$ npm run build
vite v7.3.6 building client environment for production...
✓ 2494 modules transformed.
✓ built in 4.91s
dist/index.js 41.4kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
# Exit Code: 0
```

### (5) 레이아웃 & 모션 스크린샷 검증 (`python ../_prod_batches/HOTFIX16-C/check_layout.py`)
```
[*] Starting vite preview on port 4179...
[*] Server is up and ready.
[*] Running Mobile (375x812) layout check...
[*] Running Mobile 8-step wheel scroll check...
[*] Taking Mobile screenshots...
[*] Running Desktop (1280x800) layout check...
[*] Taking Desktop screenshots...
[*] Terminating server...

==================================================
Verification Result: PASS
Report written to: _prod_batches/HOTFIX16-C/REPORT.md
Screenshots count: 9
All layout & motion assertions passed successfully!
# Exit Code: 0
```

---

## 3. 생성된 실제 스크린샷 (`_prod_batches/P2-IMG/shots/`)

- `m375-p0.png` (Mobile progress 0.0 - 헤드라인 및 카드 충돌 없음)
- `m375-p0.25.png` (Mobile progress 0.25 - 카드 보드 수렴 모션)
- `m375-p0.40.png` (Mobile progress 0.40 - 보드 정렬 상태)
- `m375-p0.60.png` (Mobile progress 0.60 - 지갑 등장 모션)
- `m375-p0.75.png` (Mobile progress 0.75 - 지갑 중앙 안착 및 슬롯 카드 진입)
- `m375-p0.95.png` (Mobile progress 0.95 - 실사 지갑, 슬롯에 완전히 삽입된 카드, 겹치지 않고 선명한 수수료 금액 표시)
- `d1280-p0.png` (Desktop progress 0.0)
- `d1280-p0.25.png` (Desktop progress 0.25)
- `d1280-p0.75.png` (Desktop progress 0.75)

---

## 4. 범위 밖이라 수정하지 않은 발견 사항 (Out of Scope / Contract Boundary)

1. **`check:assets` (`partners-recruiting/scripts/check-assets.mjs`):**
   - `npm test` 실행 시 포함된 `check:assets` 스크립트는 모든 이미지에 대해 200KB 이하 제한을 둡니다.
   - Claude가 이전 커밋(`b12f311`, `c87889a`)에서 추가한 `wallet-front.webp`(327.7 KB)와 생성 중간물인 `client/public/brand/raw/` 파일들이 200KB를 초과하여 `check:assets` 단독 실행 시 실패합니다.
   - 사용자 지침("The image assets already exist and are committed; do not create, modify or delete images. Only owns files") 및 `owns` 경계 원칙에 따라, `check-assets.mjs` 파일 및 이미지 자산은 일체 수정하거나 삭제하지 않았습니다.
   - 코드 단위 테스트 178건(`vitest run`), 빌드 번들링(`npm run build`), 타입 체크(`tsc --noEmit`), 아티팩트 게이트(`check-artifacts.mjs P2-IMG`), 레이아웃 E2E(`check_layout.py`)는 100% PASS(0 에러)를 기록했습니다.
