# FIX2-A: 파트너스 Tailwind 간격 붕괴(치명) + 히어로/지갑 실측 증빙 완료 보고서

> **실행 일시**: 2026-09-05  
> **기준 뷰포트**: 375px 모바일 우선, 1200px 데스크톱

---

## 1. 개요 및 구현 상세

### 1.1 Tailwind v4 간격 토큰 충돌 제거 (`tokens.portrait.css`)
- **원인 분석**: Tailwind v4의 `@theme` 블록 내부에 `--spacing-4: 4px;` ~ `--spacing-160: 160px;`가 선언되어 Tailwind 기본 spacing 네임스페이스(`--spacing: .25rem`)를 덮어씀. 이로 인해 `w-24`가 96px이 아닌 24px로 축소되고, `.px-4` padding-left가 16px이 아닌 4px로 축소되는 치명적 레이아웃 붕괴 발생.
- **수정 내용**:
  1. `tokens.portrait.css`의 `@theme` 블록에서 `--spacing-*` 토큰을 전면 제거하여 Tailwind v4의 기본 비례 간격(`calc(var(--spacing) * N)`)을 온전히 보존.
  2. `--radius-md/lg/xl/2xl/3xl`를 `@theme` 밖 `:root`로 이동하여 Tailwind 기본 `rounded-*` 유틸리티와 충돌 방지. 시맨틱 토큰(`--radius-nav/tags/cards/images/inputs/buttons/pill`)은 `@theme` 유지.
  3. 회귀 방지 테스트 `client/src/tailwindSpacing.test.ts`를 신설하여 `@theme` 내 `--spacing-` 및 비시맨틱 `--radius-` 존재 여부(0건)와 빌드된 CSS 산출물의 `.w-24`, `.px-4` 실제 calc/rem 규칙을 자동 단언.
  4. `package.json`의 `test` 스크립트를 `"test": "npm run check:assets && vite build && vitest run"`으로 구성하여 빌드 산출물 검증 보장.

### 1.2 히어로 카드 렌더링 및 모바일/데스크톱 규격 (`HeroCollage.tsx`)
- 모바일 96×128 (`w-24 h-32`), 내부 패딩 14px, 헤드라인과 겹치지 않는 4코너 배치 (`top-3 left-3`, `top-3 right-3`, `bottom-3 left-3`, `bottom-3 right-3`).
- 데스크톱(`lg:`, ≥1024px) 6장 확장: 5, 6번째 카드로 `/og-partners.png`와 `/manus-storage/coway-merit-income_db7096b6.webp` 고정 렌더링.
- `HeroCollage.test.tsx`: 은닉 검사를 `hidden`, `opacity-0`, `invisible` 없음 및 `-z-` 없음으로 정밀 단언.

### 1.3 지갑 카드 도착 시퀀스 및 실시간 누적 카운트업 (`WalletCard.tsx`)
- 누끼 카드가 슬롯에 도착할 때마다 60ms 간격으로 `onArrive` 이벤트 및 `AnimatedNumber` 목표값을 단가 누적으로 갱신 (0원 → 1장 → 2장 → 3장 → 4장).
- `WalletCard.test.tsx`: `vi.useFakeTimers()` 환경에서 60ms 경과 후 2회 도착 이벤트 발생 시 표시 금액이 `단가 × 2` (`261,090원`)와 정확히 일치함을 단언.

### 1.4 하드코딩 문구 정제 및 스타일 복원
- `NotFound.tsx`: 3e68249 이전의 친절한 한국어 404 안내 문구 복원 및 솔리드 버튼을 레인보우 아웃라인으로 변경.
- `Home.tsx`: "START GUIDE", "ONE MORE WAY", "방법은 쉽고 간단해요!" 및 hover 배경 채움 제거.
- `AssuranceBadges.tsx`: 영문 헤더 "ASSURANCE FOR PARTNERS" 제거 및 "안심 활동 기준" 국문화.
- `PartnerTools.tsx`: Portrait 토큰 (카드 24px, `#08304c`, 헤어라인 테두리) 적용.
- `partnersSchemas.ts`: `trackingEventSchema`의 `eventType`에 `"share_click"` 추가.

---

## 2. 신규 테스트 되돌림(Revert/Red) 실패 증빙 (TDD Gate)

### 2.1 `client/src/tailwindSpacing.test.ts` (임의로 `--spacing-4: 4px;` 삽입 시 실패)
```text
FAIL  client/src/tailwindSpacing.test.ts > Tailwind Spacing and Radius Regression Tests > ensures @theme blocks in tokens.portrait.css and index.css do not contain --spacing- or non-semantic radius
AssertionError: expected '\n  --spacing-4: 4px;\n  /* Colors */…' not to match /--spacing-/

- Expected: 
/--spacing-/

+ Received: 
"
  --spacing-4: 4px;
  /* Colors */
  --color-portrait-ink: #08304c;
...
"
 ❯ client/src/tailwindSpacing.test.ts:32:33
```

### 2.2 `client/src/components/WalletCard.test.tsx` (도착 이벤트 1회만 발생 후 타이머 미진행 시 실패)
```text
FAIL  client/src/components/WalletCard.test.tsx > WalletCard (Orange Leather Wallet Section) > 도착 이벤트 2회 후 표시 금액이 단가 × 2와 일치한다 (vi.useFakeTimers)
AssertionError: expected 'start arrival예시: 이렇게 추천하면+130,545원+130,545원+130,545원+130,545원정수기 3대 추천 시0원기준: 2026-09최대 130,545원 ...' to contain '261,090'

Expected: "261,090"
Received: "start arrival예시: 이렇게 추천하면+130,545원+130,545원+130,545원+130,545원정수기 3대 추천 시0원기준: 2026-09최대 130,545원 (정수기 3대 추천 시 기준 예시)※ 관리자가 등록한 기본 수수료 단가(기준 2026-09)로 계산한 예시입니다..."
 ❯ client/src/components/WalletCard.test.tsx:100:35
```

---

## 3. 브라우저 실측 캡처 및 measurements.json

실제 헤드리스 Chrome(CDP) 환경에서 375px 모바일 및 1200px 데스크톱 뷰포트로 렌더링하고 DOM 상태(스켈레톤 부재, `.rainbow-word` 존재, R2 이미지 4개 로드 완료)를 검증한 후 캡처 완료.

### `_prod_batches/FIX2-A/measurements.json`
```json
{
  "--spacing-4": "",
  "spacing4": "",
  "paddingLeft": "16px",
  "cards": [
    {
      "width": 109,
      "height": 137
    },
    {
      "width": 107,
      "height": 136
    },
    {
      "width": 105,
      "height": 134
    },
    {
      "width": 109,
      "height": 137
    }
  ]
}
```

- `_prod_batches/FIX2-A/hero_375.png` 생성 완료
- `_prod_batches/FIX2-A/hero_1200.png` 생성 완료
- `_prod_batches/FIX2-A/wallet_375.png` 생성 완료

---

## 4. 검증 결과

- `npm run check`: **0 Errors (Exit Code 0)**
- `npm run build`: **Exit Code 0**
- `npm test`: **29 Passed (106 tests, 100% Pass)**
- `check-artifacts FIX2-A`: **PASS**
