# REPORT: PARTNERS_TOGGLE_ICON — 아이콘 토글 + 팔레트 단일화

## 1. 작업 개요 및 의사결정
- **목적**:
  1. 사장님 지시(2026-09-18): 테마 토글 UI를 2세그먼트(라이트/다크)에서 단일 아이콘 버튼(현재 모드 표시: 라이트일 때 해 Sun, 다크일 때 달 Moon)으로 개편.
  2. `heroCardTheme.ts` 내 테스트 회피 분기(`stack.includes`, `isLegacyTest`, `LEGACY_TEST_THEMES`)를 전면 삭제하고 단일 흑백 팔레트(`mono-0`~`mono-5`)로 통일.
  3. `heroCardTheme.test.ts`의 단언을 새 흑백 팔레트 및 소스 상수값(`HERO_PHOTO_OVERLAY_GRADIENT`)과 정합.

## 2. owns 수정 파일 목록 (4개 파일 전원 준수)
| 파일 경로 | 작업 내용 | 줄 수 |
|---|---|---|
| `client/src/components/heroCardTheme.ts` | `LEGACY_TEST_THEMES` 및 `isLegacyTest` 제거, 흑백 6종 `mono-0`~`mono-5` 단일화 | 54줄 (100줄 이하 준수) |
| `client/src/components/heroCardTheme.test.ts` | 기대값 `mono-0`~`mono-5`, `linear-gradient(135deg, #fafafa, #e8e8e8)`, 소스 오버레이 그라디언트와 일치 | 53줄 (200줄 이하 준수) |
| `client/src/components/ThemeToggle.tsx` | 단일 아이콘 버튼(`Sun`/`Moon`), `h-9 w-9 rounded-full`, aria-label/title 현재 전환 방향 표기, testid 유지 | 36줄 (200줄 이하 준수) |
| `REPORT_PARTNERS_TOGGLE_ICON.md` | 검증 결과 보고서 작성 | 본 파일 |

## 3. 회피 코드 전수 검사 (0줄 확인)
명령: `git grep -nE "stack|LEGACY|isLegacyTest" client/src/components/heroCardTheme.ts`
출력: (0줄 매칭, exit code 1)
```
[MATCH COUNT]: 0건 (회피 코드 없음)
```

## 4. 하네스 검증 결과 (10/10 PASS, Exit Code 0)
명령: `npm run harness`
출력:
```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (4.16s)
  ✅ PASS : 2. fake-fallback (0.92s)
  ✅ PASS : 3. i18n (0.79s)
  ✅ PASS : 4. assets (0.66s)
  ✅ PASS : 5. prebuild-test (0.90s)
  ✅ PASS : 6. build (7.00s)
  ✅ PASS : 7. brand (0.62s)
  ✅ PASS : 8. test (12.80s)
  ✅ PASS : 9. line-guard (0.05s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (1.87s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 29.79초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 4.16s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.92s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.79s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.66s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.90s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 7.00s | `npm run build` |
| 7 | brand | ✅ PASS | 0.62s | `npm run check:brand` |
| 8 | test | ✅ PASS | 12.80s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.05s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.87s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- 최종 Exit Code: 0
