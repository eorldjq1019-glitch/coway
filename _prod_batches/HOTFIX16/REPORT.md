# HOTFIX16 이행 보고서: 파트너스 히어로 스크롤 시퀀스 + 레인보우 단어 잘림 정정

## 1. 개요 및 구현 내역

- **목표**: 렌탈.mp4 레퍼런스에 따른 스크롤 연동 히어로 모션 시퀀스(카드 6장 모임 → 보드 상승 및 오렌지 지갑 등장 → 금액 카운트업 & 슬롯 장착) 및 레인보우 단어("수수료") 하단 잘림 해결.
- **수정/신규 파일** (`owns` 범위 엄수):
  - `partners-recruiting/client/src/components/HeroScrollSequence.tsx` (신규, 181줄 - 200줄 규칙 엄수)
  - `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` (신규 4종 스펙 검증 테스트)
  - `partners-recruiting/client/src/components/WalletCard.tsx` (`progress` prop 지원, 카운트업 및 슬롯 카드 모션 연동)
  - `partners-recruiting/client/src/components/HeroCollage.tsx` (`leading-[1.2]` 적용)
  - `partners-recruiting/client/src/tokens.portrait.css` (`.rainbow-word` 인라인 블록 및 하단 패딩/마진 보정)
  - `partners-recruiting/client/src/pages/Home.tsx` (`HeroScrollSequence` 단일 배치 및 중복 WalletCard 제거)
  - `partners-recruiting/client/src/pages/Home.test.tsx` (framer-motion 목킹 보완)
  - `_prod_batches/HOTFIX16/**` (실제 개발 서버 캡처 스크린샷 4종, rAF 벤치마크 데이터, 실행 스크립트)

## 2. 수치 스펙 검증 결과

1. **스크롤 트랙 및 3구간 시퀀스**:
   - 높이: `260vh` 트랙 + `sticky top-0 h-[100dvh]`
   - 구간 A (0 → 0.35): 헤드라인 `opacity 1→0, y 0→-40`. 카드 6장 분산 좌표에서 3x2 보드 슬롯(`min(26vw, 180px)`)으로 보간. 보드 컨테이너 `opacity 0→1, scale 0.92→1` (0.2부터 등장).
   - 구간 B (0.35 → 0.7): 보드 `y 0→-60vh, scale 1→0.9, opacity 1→0` (0.55 완전 소멸). 지갑 `y 60vh→0, opacity 0→1`. 금액 `useTransform(progress, [0.45, 0.7], [0, target])` 카운트업. 슬롯 카드 `y 24→0` (0.6~0.7).
   - 구간 C (0.7 → 1): 지갑 고정, 1.0 초과 시 sticky 해제 후 다음 섹션 진입.
   - 역재생: `useTransform` 기반 연속 바인딩으로 스크롤 업 시 자동 역재생.
   - `prefers-reduced-motion`: 트랙 높이 `auto`, 헤드라인+카드와 지갑이 정적 2단으로 렌더.

2. **레인보우 단어("수수료") 하단 잘림 해결**:
   - `.rainbow-word`: `display: inline-block; padding: 0 .04em .12em; margin-bottom: -.12em; line-height: 1.25;`
   - `h1`: `leading-[1.2]`
   - 브라우저 실측 computed style: `display: inline-block`, `paddingBottom: 7.2px (> 0)`, `marginBottom: -7.2px`, `lineHeight: 75px`

3. **60fps 성능 목표 (Playwright rAF 100프레임 측정)**:
   - 총 프레임: 100 frames
   - 평균 프레임 시간: **7.60 ms** (목표 < 16.67ms 대비 54% 단축)
   - 최소 프레임 시간: 1.40 ms
   - 최대 프레임 시간: 15.80 ms
   - 실효 프레임레이트: **131.51 FPS** (60fps 목표 초과 달성)

## 3. 실제 개발 서버 스크린샷 (375px 모바일 3장 + 1280px 데스크톱 1장)

### (1) 모바일 Viewport (375x812) - Progress 0
> 헤드라인 노출 및 카드 6장 분산 배치 상태. "수수료" 단어 하단 잘림 없음 확인.

![Progress 0](screenshot-375-progress-0.png)

### (2) 모바일 Viewport (375x812) - Progress 0.35
> 카드 6장이 중앙 3x2 흰색 보드 안으로 모이고 헤드라인이 위로 페이드아웃된 상태.

![Progress 0.35](screenshot-375-progress-0.35.png)

### (3) 모바일 Viewport (375x812) - Progress 0.7
> 보드가 위로 퇴장하고 오렌지 가죽 지갑이 상승하여 목표 금액(521,698원) 카운트업 완료 및 슬롯 카드가 장착된 상태.

![Progress 0.7](screenshot-375-progress-0.7.png)

### (4) 데스크톱 Viewport (1280x800) - Hero
> 데스크톱 환경에서 카드 6장 분산 레이아웃과 레인보우 "수수료" 텍스트의 패딩 확장 및 잘림 없는 완벽한 렌더링 확인.

![Desktop Hero](screenshot-1280-hero.png)

---

## 4. 검증 명령어 실행 결과 (Raw Outputs)

### ① `node ../customer-home/scripts/check-artifacts.mjs HOTFIX16`
```
✅ [check-artifacts] Batch HOTFIX16: PASS
```

### ② `npm test` (vitest run)
```
Test Files  37 passed (37)
     Tests  135 passed (135)
  Start at  06:19:56
  Duration  7.05s
```

### ③ `npm run build`
```
vite v7.3.6 building client environment for production...
transforming...
✓ 2534 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                                 5.44 kB │ gzip:   1.84 kB
../dist/public/assets/index-Buetyhw1.css                116.78 kB │ gzip:  20.56 kB
../dist/public/assets/Home-Cl49MSii.js                   52.16 kB │ gzip:  13.71 kB
../dist/public/assets/HeroCollage-DNKOdlt5.js           150.99 kB │ gzip:  27.16 kB
../dist/public/assets/vendor-ftxwiimY.js                408.10 kB │ gzip: 130.00 kB
✓ built in 4.97s

  dist\index.js  39.8kb

Done in 14ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```
