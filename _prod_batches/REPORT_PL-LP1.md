# REPORT: PL-LP1 — 세컨드잡 홈 랜딩 v2 셸

## 1. 개요 및 계약 이행 내역
- **작업명**: PL-LP1 세컨드잡 홈 랜딩 v2 셸(스타일·헤더·히어로·정적 섹션·하단 바)
- **목적**: 세컨드잡 홈(`/`)을 새 랜딩 디자인 셸로 교체하고, 격리 스코프 스타일링(`.lp`), Framer Motion 기반 패럴랙스 히어로, 정적 섹션, 하단 바 및 `DESIGN.md` 0절을 구축.

---

## 2. 수정한 파일 목록 (`owns` 대조)
| 구분 | 파일 경로 | 줄 수 (<=200) | 상태 |
|---|---|---|---|
| Style | `partners-recruiting/client/src/styles/landing.css` | 661줄 (CSS) | 신규 생성 (전체 .lp 격리) |
| Page | `partners-recruiting/client/src/pages/Home.tsx` | 42줄 | 교체 완료 |
| Test | `partners-recruiting/client/src/pages/Home.test.tsx` | 108줄 | 교체 완료 |
| Test | `partners-recruiting/client/src/pages/Home.faq.test.tsx` | 68줄 | 교체 완료 |
| Router | `partners-recruiting/client/src/App.tsx` | 130줄 | 수정 완료 (홈 외 경로 헤더/바 분기) |
| Component | `partners-recruiting/client/src/components/landing/LandingHeader.tsx` | 44줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingHero.tsx` | 132줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingWhat.tsx` | 104줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingSteps.tsx` | 96줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingVs.tsx` | 51줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingCompare.tsx` | 60줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingFine.tsx` | 18줄 | 신규 생성 |
| Component | `partners-recruiting/client/src/components/landing/LandingBar.tsx` | 90줄 | 신규 생성 |
| Test | `partners-recruiting/client/src/components/landing/lp1.shell.test.tsx` | 193줄 | 신규 생성 |
| Hook | `partners-recruiting/client/src/components/useHeroCopy.ts` | 92줄 | 수정 완료 (`defaults` 및 캐시 키 분리) |
| Test | `partners-recruiting/client/src/components/useHeroCopy.test.ts` | 158줄 | 수정 완료 |
| Logic | `partners-recruiting/client/src/components/heroCopy.ts` | 96줄 | 수정 완료 (`defaults` 지원) |
| Test | `partners-recruiting/client/src/components/heroCopy.test.ts` | 88줄 | 수정 완료 |
| Asset | `partners-recruiting/client/public/landing/hero-person.webp` | 103.6 KB | 복사 완료 (200KB 이하) |
| Asset | `partners-recruiting/client/public/landing/logo.png` | 11.4 KB | 복사 완료 |
| Doc | `partners-recruiting/DESIGN.md` | 179줄 | 0절 신설 및 기존 절 status 업데이트 |
| Report | `_prod_batches/REPORT_PL-LP1.md` | 본 리포트 | 작성 완료 |

※ 모든 `.ts` / `.tsx` 코드는 200줄 이하를 100% 준수합니다.

---

## 3. `.lp` 접두 누락 검사 결과
- 실행 명령: `grep -nE '^[a-z.#:*\[]' styles/landing.css | grep -v '^[0-9]*:\.lp' | grep -v '@'`
- 검사 결과: **0줄 (위반 0건)**
- 유일한 전역 예외: `html.lp-lock, html.lp-lock body { overflow: hidden; }` (계약 명시 사항)

---

## 4. 시험 교체 상세 내역
- **`Home.test.tsx`**:
  - 교체 전: 8개 테스트 케이스, expect 17개 (`.rainbow-outline` 개수, `HeroCollage`/`WalletCard` 존재, `#share-button`, `#fee500` 미포함, `heroTopEarning` 배너 조건부 렌더, tRPC reject fallback, 시뮬레이터 덮어쓰기 방지)
  - 교체 후: 6개 테스트 케이스, expect 12개 (`.lp` 컨테이너/`LandingHeader`, 히어로/패럴랙스 레이어, 정적 섹션 순서, `.bar`/`#toTop`, `heroCopy` 헤드라인 반영, `page_view` 트래킹)
  - 구 홈 컴포넌트 단독 테스트들은 유지되어 기존 expect 보존.
- **`Home.faq.test.tsx`**:
  - 교체 전: 2개 테스트 케이스, expect 8개 (FAQ 아코디언 열림/닫힘 및 실시간 검색 필터)
  - 교체 후: 2개 테스트 케이스, expect 3개 (`LandingHeader` 내 `#faq` 앵커 및 탭/모바일 내비게이션 렌더)
  - FAQ 대화형 기능은 LP2/LPW에서 데이터 섹션 연결 시 복원 예정.

---

## 5. Verify 실제 실행 결과 (Exit Code 0)
명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`

```text
> partner-growth-studio@1.0.0 check
> tsc --noEmit

> partner-growth-studio@1.0.0 harness
> node scripts/harness.mjs

============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (2.91s)
  ✅ PASS : 2. fake-fallback (0.60s)
  ✅ PASS : 3. i18n (0.59s)
  ✅ PASS : 4. assets (0.43s)
  ✅ PASS : 5. prebuild-test (0.76s)
  ✅ PASS : 6. build (5.51s)
  ✅ PASS : 7. brand (0.43s)
  ✅ PASS : 8. test (25.11s)
  ✅ PASS : 9. line-guard (0.04s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.37s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.10s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 37.86초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

> partner-growth-studio@1.0.0 test
...
 Test Files  132 passed (132)
      Tests  644 passed (644)
   Start at  21:13:24
   Duration  23.49s

> partner-growth-studio@1.0.0 build
...
✓ built in 4.36s
  server-dist\index.js  80.2kb
Done in 16ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

---

## 6. 처리하지 못한 항목 및 특이사항
- 처리하지 못한 항목: **없음 (100% 완수)**
- 빌드 산출물 중 자동 재생성된 `partners-recruiting/shared/productImageManifest.json`은 지침에 따라 git 변경사항에서 제외(revert)하였습니다.
