# PARTNERS_HEX_SWEEP 검증 보고서

## 1. 개요 및 목적
- **작업명**: PARTNERS_HEX_SWEEP — 남색 hex 잔존 0 + 다크 콜라주 대비
- **목적**: 파트너스 톤 배치 후 남은 남색 hex `#08304c`(12파일 86건)를 흑백 토큰(`var(--color-foreground)`, `text-foreground`, `border-border` 등)으로 치환하고, 다크모드에서 히어로 콜라주 카드 회색을 한 단계 밝혀(`#262626 / #333333 / #404040` + `dark:border-white/15`) `#0a0a0a` 배경과 구분되도록 개선.
- **원칙**: 문구·로직 변경 0, 색채 토큰화만 외과적 적용. `owns` 지정 파일만 엄격 준수.

---

## 2. 수정한 파일 목록 (`owns` 대조)

`owns` 계약에 포함된 14개 파일(13개 코드/스타일 파일 + 1개 보고서) 전수 대조:

| # | 파일 경로 | 변경 내용 | 라인 수 | `owns` 일치 |
|---|---|---|---|---|
| 1 | `client/src/quality.css` | `#08304c` 34건 → `var(--color-foreground)` 치환 | 95줄 | ✅ PASS |
| 2 | `client/src/pages/Strength.tsx` | `text-[#08304c]` 8건 → `text-foreground` 치환 | 172줄 | ✅ PASS |
| 3 | `client/src/pages/LegalPage.tsx` | `text-[#08304c]` 6건 → `text-foreground` 치환 | 72줄 | ✅ PASS |
| 4 | `client/src/pages/LeadSurvey.tsx` | `text-[#08304c]` 5건, `focus:border-[#08304c]` 1건 → `text-foreground`, `focus:border-border` | 79줄 | ✅ PASS |
| 5 | `client/src/pages/CampaignLanding.tsx` | `text-[#08304c]` 6건 → `text-foreground` 치환 | 69줄 | ✅ PASS |
| 6 | `client/src/components/TestimonialCards.tsx` | `text-[#08304c]` 6건 → `text-foreground` 치환 | 69줄 | ✅ PASS |
| 7 | `client/src/pages/CustomerPortal.tsx` | `text-[#08304c]` 5건 → `text-foreground` 치환 | 54줄 | ✅ PASS |
| 8 | `client/src/components/TextSizeControl.tsx` | `text-[#08304c]` 4건, `rgba(8,48,76,0.08)` 1건 → `text-foreground`, `border-border` | 85줄 | ✅ PASS |
| 9 | `client/src/components/HeroScrollSequence.tsx` | `text-[#08304c]` 4건 → `text-foreground` 치환 | 197줄 | ✅ PASS |
| 10 | `client/src/pages/NotFound.tsx` | `text-[#08304c]` 3건 → `text-foreground` 치환 | 40줄 | ✅ PASS |
| 11 | `client/src/tokens.portrait.css` | `#08304c` 2건 → `var(--color-foreground)` 치환 | 162줄 | ✅ PASS |
| 12 | `client/src/pages/ApplyComplete.tsx` | `text-[#08304c]` 2건 → `text-foreground` 치환 | 35줄 | ✅ PASS |
| 13 | `client/src/components/HeroCollage.tsx` | 다크 카드 배경 회색 `#262626/#333333/#404040` 조정 및 `dark:border-white/15` 카드 테두리 추가 | 192줄 | ✅ PASS |
| 14 | `REPORT_PARTNERS_HEX_SWEEP.md` | 본 최종 검증 보고서 | - | ✅ PASS |

모든 수정 파일이 200줄 이하(200-line rule 준수)이며 `owns` 목록과 100% 일치합니다.

---

## 3. 검증 명령 (`verify: npm run harness`) 실제 실행 전문 및 종료 코드

- **명령**: `npm run harness`
- **종료 코드 (Exit Code)**: `0`

```text
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (4.84s)
  ✅ PASS : 2. fake-fallback (0.78s)
  ✅ PASS : 3. i18n (0.81s)
  ✅ PASS : 4. assets (0.61s)
  ✅ PASS : 5. prebuild-test (0.80s)
  ✅ PASS : 6. build (7.36s)
  ✅ PASS : 7. brand (0.64s)
  ✅ PASS : 8. test (12.50s)
  ✅ PASS : 9. line-guard (0.04s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (1.84s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 30.22초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 4.84s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.78s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.81s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.61s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.80s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 7.36s | `npm run build` |
| 7 | brand | ✅ PASS | 0.64s | `npm run check:brand` |
| 8 | test | ✅ PASS | 12.50s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.04s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.84s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. `#08304c` 잔존 검증 (Grep 결과)

### 4.1 `owns` 대상 12개 파일 전수 검증 결과
```text
client/src/quality.css: 0
client/src/pages/Strength.tsx: 0
client/src/pages/LegalPage.tsx: 0
client/src/pages/LeadSurvey.tsx: 0
client/src/pages/CampaignLanding.tsx: 0
client/src/components/TestimonialCards.tsx: 0
client/src/pages/CustomerPortal.tsx: 0
client/src/components/TextSizeControl.tsx: 0
client/src/components/HeroScrollSequence.tsx: 0
client/src/pages/NotFound.tsx: 0
client/src/tokens.portrait.css: 0
client/src/pages/ApplyComplete.tsx: 0
client/src/components/HeroCollage.tsx: 0
```
`owns`에 명시된 모든 파일에서 `#08304c`가 **0건**으로 완벽히 제거되었습니다.

---

## 5. 범위 밖이라 안 고친 발견 사항 (Omitted from `owns`)

PLAN.md의 intent 본문에는 `12파일 90건`으로 명시되었으나, 실제 파일별 집계는 다음과 같습니다:
- `owns`에 포함된 12개 파일: **86건** (전부 0으로 치환 완료)
- `owns`에 포함되지 않은 파일 2건:
  1. `client/src/components/ConsultBar.tsx` (2건: line 39, line 45)
  2. `client/src/components/WalletCard.tsx` (2건: line 152, line 181)
  - 합계: 86 + 4 = **90건**

**조치**: `ConsultBar.tsx`와 `WalletCard.tsx`는 PLAN.md의 `owns` 목록에 포함되어 있지 않으므로, Handoff 규칙(owns 밖 파일 수정 금지)에 따라 일체 수정하지 않고 보존하였습니다.

---

## 6. 브라우저 실측 스크린샷 캡처
Playwright를 통해 렌더링 검증 완료:
1. `screenshot_light_hero.png` (43,942 bytes): 라이트 모드 히어로 콜라주 및 흑백 UI
2. `screenshot_dark_hero.png` (42,825 bytes): 다크 모드 카드 배경 `#262626/#333333/#404040` 및 `dark:border-white/15` 카드 테두리 시각적 대비 확보
3. `screenshot_customer_portal.png` (56,231 bytes): 고객 포털 흑백 토큰 렌더링
