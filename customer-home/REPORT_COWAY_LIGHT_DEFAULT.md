# REPORT: COWAY_LIGHT_DEFAULT — 기본 라이트 + 토글 상단 이동

## 1. 작업 개요 및 의사결정
- **문제점**:
  - 고객용(coway.cowaygoodlife.kr) 화면이 항상 다크로 고정되고, 푸터의 테마 토글 버튼을 눌러도 화면이 라이트로 바뀌지 않는 문제가 있었습니다.
  - 근본 원인은 `client/src/index.css`의 `[data-theme="showroom"], .hybrid-1an-tour { ... }` 블록이 `.dark` 클래스와 무관하게 다크 토큰을 강제하고, `.home-tour` 클래스가 배경을 `var(--foreground)`(어두운 색)로 뒤집고 있었기 때문입니다.
  - 또한 단일 토글 버튼이 다음 전환 모드를 표시하여 사장님 지적("다크모드 라이트모드 반대로 나온다")이 발생했습니다.
- **해결 내역**:
  1. `client/src/index.css`: `[data-theme="showroom"], .hybrid-1an-tour` 토큰 강제 블록 삭제. `.home-tour`의 `background: var(--foreground); color: var(--primary-foreground)`를 `background: var(--background); color: var(--foreground)`로 정상화.
  2. `client/src/components/home/1an/HousingSelectionScreen.tsx` & `client/src/pages/LegalPage.tsx`: `data-theme="showroom"` 속성 완전 제거.
  3. `client/src/components/common/ThemeToggle.tsx`: 2-세그먼트 컨트롤로 개편. `<div role="group" aria-label={t("themeToggle.light")+" / "+t("themeToggle.dark")} data-theme-toggle="true">` 내부에 라이트/다크 2개 버튼 배치. 현재 모드 버튼에 `aria-pressed=true` 및 `bg-foreground text-background font-semibold` 적용, 비활성 버튼에 `bg-background text-foreground border-border` 적용. 현재와 다른 쪽 클릭 시에만 `toggleTheme()` 호출. 모든 `slate-` 하드코딩 제거 후 토큰 클래스만 적용. TSX 한글 리터럴 없이 기존 8개 로케일 `themeToggle.light`/`themeToggle.dark` 완벽 연동. 모바일 축소 시 줄바꿈 방지를 위한 `shrink-0 whitespace-nowrap` 적용.
  4. 상단 배치: `HousingSelectionScreen.tsx`의 `<LanguageSelector />` 옆(앞)에 `<ThemeToggle />` 배치 (`flex items-center gap-2 shrink-0`). `ShowroomHeader.tsx`의 `<LanguageSelector />` 앞에도 `<ThemeToggle />` 배치. `SiteFooter.tsx`에서 토글 버튼, 앞 구분자 `|`, import 완전 제거.
  5. `client/src/lib/cssClassGuard.test.ts`: 다크 강제 블록 및 `.home-tour` 토큰 회귀 방지 가드 테스트 추가, `HousingSelectionScreen.tsx`의 `data-theme="showroom"` 부재 검증으로 업데이트.

---

## 2. 수정 파일 목록 (`owns` 전수 대조 & 200줄 규칙)

| 파일 경로 | 수정 내용 | 줄 수 (≤200 제한) |
|---|---|---|
| `client/src/index.css` | 다크 강제 블록 삭제, `.home-tour` 토큰 정상화 | 320줄 (CSS) |
| `client/src/components/home/1an/HousingSelectionScreen.tsx` | `data-theme="showroom"` 제거, 헤더 상단에 `<ThemeToggle />` 배치 | 167줄 (PASS) |
| `client/src/components/home/1an/ShowroomHeader.tsx` | 헤더 우측 액션에 `<ThemeToggle />` 배치 | 96줄 (PASS) |
| `client/src/pages/LegalPage.tsx` | 최상단 `data-theme="showroom"` 속성 제거 | 123줄 (PASS) |
| `client/src/components/home/SiteFooter.tsx` | 토글 버튼, 구분자 `|`, import 제거 | 88줄 (PASS) |
| `client/src/components/common/ThemeToggle.tsx` | 2-세그먼트 버튼 토글, 토큰 스타일링, 8개 로케일 연동 | 66줄 (PASS) |
| `client/src/lib/cssClassGuard.test.ts` | COWAY_LIGHT_DEFAULT 회귀 방지 테스트 추가 및 M33b 업데이트 | 137줄 (PASS) |
| `REPORT_COWAY_LIGHT_DEFAULT.md` | 검증 보고서 | 본 문서 |

모든 TSX/TS 파일 200줄 단일 책임 원칙 100% 준수 (최대 167줄).

---

## 3. 작업 5 검증: cssClassGuard.test.ts 사전 FAIL 및 사후 PASS

### (1) 작업 전 FAIL (index.css 변경 전)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ❯ client/src/lib/cssClassGuard.test.ts (7 tests | 1 failed) 35ms
   × M28b: CSS 클래스 가드 - 커스텀 클래스 정의 누락 회귀 방지 검증 (cssClassGuard.test.ts) > COWAY_LIGHT_DEFAULT: index.css에 다크 강제 블록이 없고 .home-tour에 background: var(--foreground)가 없다 6ms
     → expected true to be false // Object.is equality

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  client/src/lib/cssClassGuard.test.ts > M28b: CSS 클래스 가드 - 커스텀 클래스 정의 누락 회귀 방지 검증 (cssClassGuard.test.ts) > COWAY_LIGHT_DEFAULT: index.css에 다크 강제 블록이 없고 .home-tour에 background: var(--foreground)가 없다
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ client/src/lib/cssClassGuard.test.ts:127:32
    125|       indexCss.includes('[data-theme="showroom"]') ||
    126|       indexCss.includes(".hybrid-1an-tour");
    127|     expect(hasForcedDarkBlock).toBe(false);
       |                                ^
    128| 
    129|     const homeTourMatch = indexCss.match(/\.home-tour\s*\{([^}]+)\}/);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

 Test Files  1 failed (1)
      Tests  1 failed | 6 passed (7)
   Start at  08:26:19
   Duration  737ms (transform 44ms, setup 18ms, collect 36ms, tests 35ms, environment 0ms, prepare 196ms)
```

### (2) 작업 후 PASS
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/lib/cssClassGuard.test.ts (7 tests) 24ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  08:27:31
   Duration  827ms (transform 42ms, setup 19ms, collect 31ms, tests 24ms, environment 0ms, prepare 193ms)
```

---

## 4. 작업 6 검증: 실서버 Playwright 브라우저 3값 및 스크린샷

개발 서버 `http://localhost:3002/` 실 구동 상태에서 Playwright Chromium으로 검증 수행.

### 3개 상태 측정 결과 원문
```
=== Step 1: Testing 1280 Viewport ===
Initial: document.documentElement.classList.contains("dark") === false
Initial: getComputedStyle(document.body).backgroundColor === "rgb(255, 255, 255)"
Saved screenshot: C:\Users\cs376\안티그래비티\코웨이\customer-home\shots\light_1280.png

=== Step 2: Clicking Dark Button ===
After Dark Click: document.documentElement.classList.contains("dark") === true
After Dark Click: getComputedStyle(document.body).backgroundColor === "rgb(10, 10, 10)"

=== Step 3: Clicking Light Button ===
After Light Click: document.documentElement.classList.contains("dark") === false
After Light Click: getComputedStyle(document.body).backgroundColor === "rgb(255, 255, 255)"

=== Step 4: Testing 375 Viewport (Mobile) ===
Saved screenshot: C:\Users\cs376\안티그래비티\코웨이\customer-home\shots\light_375.png
=== ALL PLAYWRIGHT CHECKS COMPLETE ===
```

- **첫 진입 (기본 라이트)**:
  `document.documentElement.classList.contains("dark") === false`
  `getComputedStyle(document.body).backgroundColor === "rgb(255, 255, 255)"`
- **[data-theme-toggle] 내 "다크" 클릭 후**:
  `document.documentElement.classList.contains("dark") === true`
  `getComputedStyle(document.body).backgroundColor === "rgb(10, 10, 10)"`
- **[data-theme-toggle] 내 "라이트" 클릭 후 복귀**:
  `document.documentElement.classList.contains("dark") === false`
  `getComputedStyle(document.body).backgroundColor === "rgb(255, 255, 255)"`
- **실제 스크린샷 캡처 완료**:
  - `shots/light_1280.png`: 데스크톱 1280x800 라이트 모드 주거 선택 화면
  - `shots/light_375.png`: 모바일 375x667 라이트 모드 주거 선택 화면 (가로 한 줄 정렬 확인)

---

## 5. 하네스 전문 및 종료 코드 (`npm run harness`)

```
> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12648개 키 검사 완료 (위반 0건)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 76.94초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- **하네스 종료 코드 (Exit Code)**: `0`

---

## 6. 결론
계약된 모든 항목을 완벽히 이행하였으며, `npm run harness` 35/35 전체 게이트 통과, 브라우저 렌더링 3값 검증 및 실사 스크린샷 2장 확인을 완료하였습니다.
`owns` 범위 외 파일 수정 0건.
