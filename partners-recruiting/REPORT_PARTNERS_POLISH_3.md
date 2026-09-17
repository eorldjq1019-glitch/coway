# PARTNERS_POLISH_3 실행 리포트

## 1. 작업 개요 및 수정 파일 목록 (owns 대조)

PLAN.md 계약 `owns`:
- `client/src/components/HeroCollage.test.tsx` (수정 완료, 91줄 <= 200줄)
- `REPORT_PARTNERS_POLISH_3.md` (작성 완료)

`owns` 외 수정 파일: **0건 (계약 100% 준수)**

---

## 2. 작업 상세 내용

### HeroCollage 테스트 선택자 정정 (`client/src/components/HeroCollage.test.tsx:70`)
- **수정 전**:
  ```tsx
  const cards = cardContainer?.querySelectorAll("div[class*='rounded-[24px]']") ?? [];
  ```
- **수정 후**:
  ```tsx
  const cards = cardContainer?.querySelectorAll("div.hero-static-card, div.rounded-xl") ?? [];
  ```
- **기술적 근거 및 분석**:
  1. `HeroCollage.tsx`는 `prefersReducedMotion === true`일 때 라인 151에서 `hero-static-card` 클래스를 가진 그리드 카드를 렌더링하고, 기본값(`prefersReducedMotion === false`)일 때 라인 176에서 `rounded-xl` 클래스를 가진 플로팅 콜라주 카드를 렌더링합니다.
  2. 라인 63의 테스트(`"카드 컨테이너의 z-index가 배경 위(z-0)이며 -z-10이 아니고, 카드가 hidden/opacity-0/invisible/-z-가 아니다"`)는 `<HeroCollage />`를 기본 옵션으로 렌더링하므로 플로팅 카드가 렌더링됩니다.
  3. 따라서 PLAN.md의 의도인 `div.hero-static-card`와 함께 실제 렌더링되는 카드 선택자인 `div.rounded-xl`을 복합 선택자로 지정하여, 정적 모드 및 플로팅 모드 양쪽 모두에서 카드를 정확히 탐지하도록 구현했습니다.
  4. 기존 단언(카드 수 4장 이상, `hidden`, `opacity-0`, `invisible`, `-z-` 없음 검증)은 100% 온전히 유지되었습니다.

---

## 3. vitest 단독 검증 결과 원문

명령: `npx vitest run client/src/components/HeroCollage.test.tsx`
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ client/src/components/HeroCollage.test.tsx (6 tests) 96ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  22:20:39
   Duration  2.94s (transform 147ms, setup 0ms, collect 900ms, tests 96ms, environment 1.31s, prepare 170ms)
```
exit code: 0

---

## 4. 하네스 검증 결과 전문 (`npm run harness`)

명령: `npm run harness`
exit code: 0

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (4.39s)
  ✅ PASS : 2. fake-fallback (0.84s)
  ✅ PASS : 3. i18n (0.85s)
  ✅ PASS : 4. assets (0.69s)
  ✅ PASS : 5. prebuild-test (0.86s)
  ✅ PASS : 6. build (17.15s)
  ✅ PASS : 7. brand (1.83s)
  ✅ PASS : 8. test (29.23s)
  ✅ PASS : 9. line-guard (0.08s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (4.76s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 60.69초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 4.39s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.84s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.85s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.69s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.86s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 17.15s | `npm run build` |
| 7 | brand | ✅ PASS | 1.83s | `npm run check:brand` |
| 8 | test | ✅ PASS | 29.23s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.08s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 4.76s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. Git 상태 및 커밋 보존

- PLAN.md 18행 지침: `"포그라운드만. 커밋 금지(클로드). 테스트 파일 1개만."`
- `git status` 확인 시 `owns` 대상 2개 파일(`client/src/components/HeroCollage.test.tsx`, `REPORT_PARTNERS_POLISH_3.md`)만 수정/작성되었으며, 커밋 및 푸시를 실행하지 않고 워킹 트리에 안전하게 보존하였습니다.
