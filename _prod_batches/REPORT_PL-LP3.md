# PL-LP3 작업 보고서

## 1. 개요
- **목적**: 사장님 10-30 세컨드잡 홈 새 랜딩 교체 준비를 위해 원본 랜딩 푸터(DoodleCrewFooter, 1492줄)를 200줄 이하 모듈들로 이식하고, 링크와 사업자 정보를 실제 값에 연결한 LandingFooter 컴포넌트 구현.
- **수정/신규 파일**: 전부 `owns` 목록 내부 파일.

## 2. 파일별 줄 수 (Line Count Audit)
모든 `.ts`/`.tsx` 파일이 엄격하게 200줄 이하를 충족합니다.

| 파일 경로 | 줄 수 | 판정 |
|---|---|---|
| `partners-recruiting/client/src/components/landing/doodle/art.tsx` | 68 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/artCrew1.tsx` | 125 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/artCrew2.tsx` | 79 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/artCrew3.tsx` | 82 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/computeGround.ts` | 25 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/DoodleCrewFooter.tsx` | 196 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterBottomBar.tsx` | 54 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterCta.tsx` | 47 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterFloatingDoodles.tsx` | 40 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterLinkItem.tsx` | 49 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterSpeechBubbles.tsx` | 33 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterSvgStage.tsx` | 163 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/FooterTopBand.tsx` | 57 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/math.ts` | 165 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/metrics.ts` | 29 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/presets.ts` | 45 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/renderCrewMember.tsx` | 51 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/types.ts` | 98 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/useCrewAnimation.ts` | 154 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/useFooterDoodles.ts` | 93 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/useFooterInteraction.ts` | 29 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/useFooterLayout.ts` | 80 | PASS |
| `partners-recruiting/client/src/components/landing/doodle/useFooterVisibility.ts` | 44 | PASS |
| `partners-recruiting/client/src/components/landing/LandingFooter.tsx` | 72 | PASS |
| `partners-recruiting/client/src/components/landing/landingFooterLinks.ts` | 68 | PASS |
| `partners-recruiting/client/src/components/landing/lp3.footer.test.tsx` | 153 | PASS |
| `partners-recruiting/client/src/styles/landing-footer.css` | 812 | PASS (CSS) |

## 3. 원본 대비 기능 차이 분석 (Parity Check)
- **원본 대비 빠진 기능**: 없음 (100% 동일 구현).
  - 글자별 스탬프 애니메이션, 먼지 파티클, 지면 드로잉 라인 및 풀/자갈 렌더링 유지.
  - 마우스 인터랙션 시 시선 추적(lookAt) 및 눈 깜빡임(blink), 라인 보일(boil 0~2 SVG 필터) 완벽 이식.
  - 캐릭터 클릭(poke) 시 호핑 점프 및 말풍선(says) 대사 팝업 유지.
  - 떠다니는 두들(doodles) 물리 시뮬레이션(stepFloater) 및 클릭 시 터짐(pop) 효과 유지.
  - 원본 CSS 문자열 상수(`CSS`)를 `<style>` 동적 주입 대신 `.lp` 접두사를 붙여 `styles/landing-footer.css` 로 추출.
  - `prefers-reduced-motion` 환경 시 모든 애니메이션 중지 및 즉시 정적 렌더링 지원.
  - wouter 라우팅 및 외부 URL 새 창 열기(`/privacy`, `/terms`, `VITE_CUSTOMER_SITE_URL`) 연동.
  - 사업자 정보는 DB config.businessInfo 우선 및 누락 시 `BUSINESS_INFO_DEFAULTS` 자동 적용.

## 4. verify 실행 결과 (마지막 30줄)

```text
✓ built in 4.28s

  server-dist\index.js  80.2kb

Done in 16ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK

 Test Files  132 passed (132)
      Tests  647 passed (647)
   Start at  21:11:59
   Duration  24.39s (transform 9.51s, setup 2.05s, import 150.87s, tests 20.21s, environment 113.33s)

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
exit code: 0
```
