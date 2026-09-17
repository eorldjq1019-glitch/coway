# PARTNERS_TONE_BW 검증 보고서

## 1. 개요 및 목적
- **작업명**: PARTNERS_TONE_BW — 파트너스 화이트 앤 블랙 2모드 (라이트/다크)
- **목적**: 파트너스 고객 화면 톤을 화이트 앤 블랙 2모드로 전환. 남색 primary(`#08304c`), 다색 그라데이션, 글라스모피즘 헤더, 과도한 라운드, 장식 아이콘을 걷어내고 다크모드 토글을 활성화.
- **원칙**: 기능, 데이터, 라우트, API 코드는 100% 무변경 유지. `owns` 지정 파일만 외과적 최소 수정.

---

## 2. 작업 파일 목록 및 라인 수 검증 (`owns` 10개 파일)

| 파일 경로 | 작업 내용 | 라인 수 |
|---|---|---|
| `client/src/index.css` | 흑백 CSS 변수 토큰 및 `.dark` 블록 정의, 헤더 글라스 제거 및 솔리드 보더 적용, 영웅 스크롤 무채색 오버라이드 | 216줄 |
| `client/src/App.tsx` | `ThemeProvider`에 `switchable` 속성 활성화 | 68줄 |
| `client/src/components/SiteHeader.tsx` | 헤더 우측 `ThemeToggle` 마운트, 글라스/레인보우 점 제거, 무채색 그림자 토큰 적용 | 81줄 |
| `client/src/components/ThemeToggle.tsx` | [신규] 텍스트 기반 다크/라이트 모드 토글 (아이콘 없음, 27줄) | 27줄 |
| `client/src/components/HeroCollage.tsx` | 다색 `bgGrad` 제거, 카드 `rounded-xl` 및 미세 그림자, 흑백 회색 3단계 단색 매핑 | 168줄 |
| `client/src/pages/PartnerTools.tsx` | 장식 lucide 아이콘 8종 제거(`ChevronRight`만 유지), 불릿 텍스트화, 카드 흑백 테마화 | 196줄 |
| `client/src/pages/Home.tsx` | 장식 lucide 아이콘 제거, 카드 및 입력창 `rounded-xl` / 테마 토큰 적용 | 408줄 (기존 baseline) |
| `client/src/components/AssuranceBadges.tsx` | 장식 아이콘(방패 등) 및 컬러 칩 제거, `rounded-xl` 무채색 카드화 | 56줄 |
| `client/src/components/PartnerContractModal.tsx` | 슬레이트/시안 테마 및 장식 아이콘 제거, 모노크롬 토큰 적용 | 144줄 |
| `REPORT_PARTNERS_TONE_BW.md` | 본 최종 검증 보고서 | - |

---

## 3. 검증 결과

### 3.1 하네스 전체 검증 (`npm run harness`)
- **실행 명령**: `npm run harness`
- **종료 코드 (Exit Code)**: 0
- **전체 통과 현황**: 10개 게이트 중 10개 전체 PASS (100% 무결점 통과)

```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (4.44s)
  ✅ PASS : 2. fake-fallback (0.83s)
  ✅ PASS : 3. i18n (0.90s)
  ✅ PASS : 4. assets (0.72s)
  ✅ PASS : 5. prebuild-test (1.14s)
  ✅ PASS : 6. build (8.54s)
  ✅ PASS : 7. brand (0.69s)
  ✅ PASS : 8. test (14.20s)
  ✅ PASS : 9. line-guard (0.06s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (2.29s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 33.82초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 4.44s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.83s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.90s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.72s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 1.14s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 8.54s | `npm run build` |
| 7 | brand | ✅ PASS | 0.69s | `npm run check:brand` |
| 8 | test | ✅ PASS | 14.20s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.06s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 2.29s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

### 3.2 유채색 잔존 검사 (Chromatic Grep)
- **명령**: `git grep -n -E "#08304c|#26c0ff|rgba\(142,81,255" <owns_9개_코드파일>`
- **결과**: **0건 발견 (Exit Code 1)**
- `owns`에 속한 모든 컴포넌트와 CSS에서 남색(`#08304c`), 시안(`#26c0ff`), 보라 그라데이션(`rgba(142,81,255...`)이 완벽히 제거되었습니다.

#### [참고] `owns` 외부 잔존 파일 (수정 금지 대상)
계약 범위(`owns`) 밖의 파일들(`Strength.tsx`, `LegalPage.tsx`, `HeroDiagOverlay.tsx`, `tokens.portrait.css`, `quality.css`)에는 기존 유채색 코드가 남아 있으나, `owns` 격리 규칙을 준수하여 수정하지 않았습니다. 대신 `index.css`를 통해 메인 뷰포트에서 노출되는 유채색 요소를 무채색으로 덮어씌웠습니다.

---

## 4. 실제 브라우저 렌더링 스크린샷

Playwright를 구동하여 1280x900 뷰포트에서 캡처한 실제 스크린샷 아티팩트입니다.

1. **라이트 모드 홈 화면**
   - 아티팩트: `screenshot_light_home.png`
   - 순백 배경(`#ffffff`)과 다크 그레이 텍스트(`#111111`), 1px 솔리드 보더 헤더, 다크 모드 전환 버튼 배치.
2. **다크 모드 홈 화면**
   - 아티팩트: `screenshot_dark_home.png`
   - 딥 블랙 배경(`#0a0a0a`)과 화이트 텍스트(`#f5f5f5`), 다색 그라데이션 없는 미니멀 흑백 헤드라인.
3. **다크 모드 파트너스 도구 화면 (`/tools`)**
   - 아티팩트: `screenshot_dark_tools.png`
   - 장식 아이콘이 제거된 정돈된 불릿 텍스트, 다크 배경 및 1px 경계선 카드 디자인.
4. **라이트 모드 파트너스 도구 화면 (`/tools`)**
   - 아티팩트: `screenshot_light_tools.png`
   - 불필요한 색채와 섀도우를 배제한 클린 모노크롬 카드 그리드.
