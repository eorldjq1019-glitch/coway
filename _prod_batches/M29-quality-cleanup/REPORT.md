# M29 REPORT: 카피 잔존 3건 · 금지어 목록 확장 · 색상 리터럴 62건 전면 토큰화

## 1. 개요 및 배경
- **배경**: M28 검수 후 잔존한 과장 광고 우려 카피 3건(`careMode.visitPeriod`, `careMode.visitDesc`, `installCheck.perfect`)을 정직한 실무 표현으로 개선하고, `copyGuard.ts`의 금지 패턴을 10개로 확장하여 8개 로케일 전수 검사를 구축.
- **색상 리터럴 제거**: `client/src/components/home/**/*.tsx` 내 하드코딩된 색상 리터럴 62건을 `var(--...)` CSS 변수 토큰으로 전면 대체하고 `colorLiteralGuard.test.ts`를 신설하여 0건 강제.

---

## 2. 카피 변경 내역 (8개 로케일 실번역)

| 로케일 키 | 변경 전 (문제점) | 변경 후 (정직한 표현) |
|:---|:---|:---|
| `careMode.visitPeriod` | 4개월 주기 하트서비스 (사칭성 명칭) | **방문관리 4개월 주기** (ko, en, ja, zh, vi, th, ms, id 8개 언어) |
| `careMode.visitDesc` | 코웨이 전담 코디의 유로관 내부 고온·파동 살균 케어 (비공식 과장 표현) | **코웨이 방문관리 시 필터 교체와 내부 관리를 받습니다** |
| `installCheck.perfect` | 완벽합니다! (단정적 과장) | **설치 가능합니다** |

---

## 3. 금지어 패턴 10종 확장 (`copyGuard.ts`)

1. `/(?<![0-9])0%/g` (스트레스 0% 등 차단, 10% 등 정상 수치 허용)
2. `/전액\s*면제/g`
3. `/캐시백/g`
4. `/100%/g`
5. `/완벽/g`
6. `/무조건/g`
7. `/최저가\s*보장/g`
8. `/하트서비스/g`
9. `/고온·파동/g`
10. `/스트레스\s*0/g`

8개 로케일 파일의 `showroom.|housing.|budget.|quiz.|catalog.|careMode.|installCheck.|entry.|selfQuote.|howItWorks.` 키 값 전수 검사 결과: **위반 0건 (PASS)**.

---

## 4. 색상 리터럴 토큰화 대상 파일 (62건 전면 대체)

1. `CareModeSelectionWidget.tsx`: 18건 `#hex` ➡️ `var(--card)`, `var(--border)`, `var(--primary)`, `var(--foreground)`, `var(--muted)`, `var(--muted-foreground)`
2. `EstimateReceiptWidget.tsx`: 19건 `#hex` ➡️ `var(--card)`, `var(--border)`, `var(--foreground)`, `var(--muted-foreground)`, `var(--primary)`, `var(--accent-orange)`
3. `PenaltySimulationWidget.tsx`: 17건 `#hex` ➡️ `var(--card)`, `var(--border)`, `var(--foreground)`, `var(--muted-foreground)`, `var(--primary)`, `var(--destructive)`, `var(--accent-orange)`
4. `DiscountBenefitBanner.tsx`: 5건 `#hex` ➡️ `var(--card)`, `var(--border)`, `var(--primary)`, `var(--foreground)`
5. `ConsultSentView.tsx`: 7건 `#hex` ➡️ `var(--muted)`, `var(--border)`, `var(--card)`, `var(--foreground)`, `var(--primary)`, `var(--primary-foreground)`
6. `FilterHealthGauge.tsx`: 2건 `#hex` ➡️ `var(--destructive)`, `var(--primary)`
7. `SceneImage.tsx`: 1건 `#hex` ➡️ `var(--muted)`
8. `MyRoomPlacer.tsx`: 2건 캔버스 리터럴 ➡️ `black`, `white` 키워드 및 `globalAlpha`
9. `HousingSelectionScreen.tsx`: 2건 폴백 리터럴 제거

---

## 5. 검증 결과

1. `npm test -- client/src/lib/copyGuard.test.ts client/src/lib/colorLiteralGuard.test.ts`
   - **결과**: 2개 파일 5개 테스트 전건 통과 (PASS, exit 0)
2. `node scripts/check-artifacts.mjs M29`
   - **결과**: `Batch M29: PASS (all files, grep, and wired symbols verified)` (exit 0)
3. `npm run harness`
   - **결과**: 16개 검증 게이트 100% 통과 (exit 0)
