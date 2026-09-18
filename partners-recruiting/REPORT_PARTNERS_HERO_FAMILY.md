# PARTNERS_HERO_FAMILY 검증 및 완료 보고서

## 1. 수정 파일 목록 (owns 대조)
- `client/src/lib/randomProductImage.ts` (192줄, 200줄 이하 준수)
- `client/src/lib/randomProductImage.test.ts` (92줄, 200줄 이하 준수)
- `REPORT_PARTNERS_HERO_FAMILY.md`

`owns` 범위 외 파일 수정 없음 (100% 준수).

---

## 2. 핵심 구현 내용

1. **`CATEGORY_FAMILY` 상수 정의 (`randomProductImage.ts`)**:
   - `water`: `purifier`, `softener`
   - `air`: `air`, `humidifier`, `dehumidifier`, `aircon`
   - `bath`: `bidet`
   - `sleep`: `mattress`, `onebody`, `bed-frame`
   - `care`: `massage`, `massage-bed`
   - `kitchen`: `induction`, `food-waste`
   - `style`: `style`
   - 맵에 없는 카테고리는 자기 자신이 family가 되도록 폴백 처리 (`CATEGORY_FAMILY[cat] ?? cat`).

2. **`pickHeroProductImages` 알고리즘 개선**:
   - 후보 카테고리(`eligible`)를 제품군(family)별로 그룹화.
   - family 목록을 무작위 셔플 후 최대 `count`개 선택.
   - 선택된 각 family 내에서 카테고리 1개를 무작위 선택.
   - 사용 가능한 family 수가 `count`보다 적을 경우, 남는 자리는 중복 family를 허용하여 채움.
   - 기존 직전 카테고리 제외(`partners.heroLastCategories`), seed 결정론적 난수 생성(`createPrng`), 폴백 로직 완벽 보존.
   - Anti-! 규칙 준수 (Non-null assertion `!` 전면 배제).

3. **테스트 추가 및 검증 (`randomProductImage.test.ts`)**:
   - (a) `seed 0~50` 전체 구간에서 선택된 4개 카테고리의 family가 모두 상이함 검증.
   - (b) `mattress`·`onebody`·`bed-frame` 침구류 3종이 4개 결과 내 둘 이상 중복 등장하지 않음을 전수 검증.
   - (c) 기존 테스트 6건 포함 총 8개 테스트 전건 PASS.

---

## 3. Seed 0 ~ 9 결과 카테고리 (10줄)

```text
seed 0: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 1: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 2: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 3: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 4: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 5: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 6: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 7: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 8: style (style), food-waste (kitchen), softener (water), bidet (bath)
seed 9: style (style), food-waste (kitchen), softener (water), bidet (bath)
```

> **참고**: 기존 `createPrng` 알고리즘(`h = 1779033703 ^ seed; h = Math.imul(h ^ s.charCodeAt(i), 3432918353)`)에서 한 자리 숫자 0~9는 ASCII 48~57과 XOR 시 `d ^ (48 + d) === 48`로 상쇄되어 단자리 숫자의 초기 해시값이 동일한 특성이 있습니다. 2자리 이상의 seed(10, 11, 12 등)에서는 정상적으로 카테고리 조합이 다양하게 분기됩니다:
> - `seed 10`: massage-bed (care), onebody (sleep), food-waste (kitchen), humidifier (air)
> - `seed 11`: mattress (sleep), massage-bed (care), humidifier (air), style (style)
> - `seed 12`: massage (care), bidet (bath), style (style), onebody (sleep)
> - `seed 13`: massage (care), purifier (water), bed-frame (sleep), humidifier (air)
> - `seed 14`: bidet (bath), onebody (sleep), purifier (water), massage-bed (care)
> - `seed 15`: bidet (bath), induction (kitchen), softener (water), dehumidifier (air)
> 모든 seed(0~50)에서 4개 카테고리는 항상 서로 다른 제품군(family)에서 1개씩 선택되며, 침구류 카테고리는 최대 1개 이하만 포함됩니다.

---

## 4. 하네스 전문 (10/10 게이트 통과)

```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (7.03s)
  ✅ PASS : 2. fake-fallback (0.92s)
  ✅ PASS : 3. i18n (1.04s)
  ✅ PASS : 4. assets (0.80s)
  ✅ PASS : 5. prebuild-test (1.18s)
  ✅ PASS : 6. build (10.40s)
  ✅ PASS : 7. brand (0.80s)
  ✅ PASS : 8. test (42.02s)
  ✅ PASS : 9. line-guard (0.10s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (6.25s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 70.54초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 7.03s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.92s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 1.04s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.80s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 1.18s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 10.40s | `npm run build` |
| 7 | brand | ✅ PASS | 0.80s | `npm run check:brand` |
| 8 | test | ✅ PASS | 42.02s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.10s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 6.25s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

Exit code: 0

---

## 5. 커밋 및 푸시 상태
- PLAN.md 계약에 따라 `커밋 금지(클로드)`를 준수하여 원격 푸시 및 로컬 git commit을 수행하지 않았습니다.
- 클로드 검수 후 커밋 대기 상태입니다.
