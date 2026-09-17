# REPORT: COWAY_TONE_BW_CH — customer-home 화이트 앤 블랙 2모드

## 1. 작업 개요
- **목적**: customer-home 고객 화면 톤을 화이트 앤 블랙 2모드로 전면 개편.
  - 초록 primary (`#2e7d52`), 쇼룸 짙은 초록 무대 (`#0f1c15`), 글라스모피즘 (`backdrop-filter`), 과도한 알약형 radius (`999px`), 장식용 아이콘, 체크원 목록을 제거.
  - 다크/라이트 모드 전환을 위한 `ThemeToggle` 컴포넌트 추가 및 i18n 8개 로케일 적용.
  - 앰버 (`--accent-orange`, `#ea580c`)는 '선택된 렌탈 항목' 강조 1색으로만 엄격 유지.
  - 비즈니스/데이터/라우트/API/테스트 로직 변경 0건.

---

## 2. 수정 및 생성 파일 목록 (`owns` 준수 & 200줄 규칙)

| 파일 경로 | 작업 내용 | 줄 수 (≤200 제한) |
|---|---|---|
| `client/src/index.css` | `:root` 흑백 토큰, `.dark` 블록 신설, 쇼룸 무대 중립화, `backdrop-filter` 전면 제거, 알약 radius `var(--radius-md)` 변경, 토큰 정의부 lines 1-85 압축 | 344줄 (스타일시트) |
| `client/src/App.tsx` | `<ThemeProvider>`의 `switchable` 속성 활성화 | 148줄 |
| `client/src/components/common/ThemeToggle.tsx` | (신규) 다크/라이트 모드 토글 텍스트 버튼 (`aria-pressed`, `data-theme-toggle`, i18n 연동) | 34줄 (≤40줄) |
| `client/src/components/home/HomeQuiz.tsx` | `rounded-2xl shadow-2xl` → `rounded-xl shadow-sm`, `backdrop-blur-sm` 제거 | 165줄 |
| `client/src/components/home/1an/InstallCheck.tsx` | 장식용 lucide 아이콘 제거, `CheckCircle2` 목록 → `·` 불릿 텍스트, 배지 `bg-muted text-foreground`로 통일 | 149줄 |
| `client/src/pages/CustomerPortal.tsx` | `PackageCheck`, `CalendarClock`, `ClipboardList`, `MessageCircle`, `Clock3` 등 장식 아이콘 제거, 상태 기호 `·`로 단순화 | 193줄 |
| `client/src/components/home/ReferralBanner.tsx` | 그라데이션 및 블러 제거 (`bg-muted border-b border-border text-foreground`) | 80줄 |
| `client/src/components/home/SiteFooter.tsx` | 개인정보처리방침/이용약관 링크 옆에 `<ThemeToggle />` 배치, `ShieldCheck` 색상 중립화 | 91줄 |
| `client/src/pages/NotFound.tsx` | 그라데이션 배경 제거 (`bg-background`), 카드 `bg-card border shadow-sm` 및 텍스트 흑백화 | 54줄 |
| `client/src/locales/ko.json` | `themeToggle.dark` ("다크 모드"), `themeToggle.light` ("라이트 모드") 추가 | - |
| `client/src/locales/en.json` | `themeToggle.dark` ("Dark mode"), `themeToggle.light` ("Light mode") 추가 | - |
| `client/src/locales/ja.json` | `themeToggle.dark` ("ダークモード"), `themeToggle.light` ("ライトモード") 추가 | - |
| `client/src/locales/zh.json` | `themeToggle.dark` ("深色模式"), `themeToggle.light` ("浅色模式") 추가 | - |
| `client/src/locales/id.json` | `themeToggle.dark` ("Mode gelap"), `themeToggle.light` ("Mode terang") 추가 | - |
| `client/src/locales/ms.json` | `themeToggle.dark` ("Mod gelap"), `themeToggle.light` ("Mod cerah") 추가 | - |
| `client/src/locales/th.json` | `themeToggle.dark` ("โหมดมืด"), `themeToggle.light` ("โหมดสว่าง") 추가 | - |
| `client/src/locales/vi.json` | `themeToggle.dark` ("Chế độ tối"), `themeToggle.light` ("Chế độ sáng") 추가 | - |

---

## 3. 검증 결과

### (1) 하네스 검증 (`npm run harness`)
- **실행 결과**: 총 35개 게이트 중 35개 통과 / 0개 실패 (Exit Code: 0)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12240개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 70.08초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (2) 초록색 Hex Grep 검증
- **명령**: `git grep -n -E "#2e7d52|#10b981|#34d399|#0f1c15" <owns 파일들>`
- **결과**: 0건 매칭 (Exit Code: 1, 출력 없음)

### (3) 실제 브라우저 렌더링 스크린샷 캡처
Playwright를 통해 프로덕션 빌드물(`dist/public`) 기반 실서버에서 캡처 완료:
- `_prod_batches/screenshots/screenshot_ch_light.png`: 라이트 모드 홈 화면 및 쇼룸 무대
- `_prod_batches/screenshots/screenshot_ch_footer_light.png`: 라이트 모드 푸터 ("다크 모드" 토글 버튼 렌더링)
- `_prod_batches/screenshots/screenshot_ch_footer_dark.png`: 다크 모드 전환 후 푸터 ("라이트 모드" 토글 버튼 렌더링)
- `_prod_batches/screenshots/screenshot_ch_dark.png`: 다크 모드 홈 화면
- `_prod_batches/screenshots/screenshot_ch_notfound.png`: 404 Not Found 화면 (순수 흑백 카드 및 텍스트)

---

## 4. 미처리 항목 및 범위 외 사항
- 미처리 항목: 없음 (100% 완료)
- 범위 외:
  - `client/src/pages/Admin*` 및 `components/admin/**`: 관리자 화면 및 대비 기준선 보존
  - `shared/sceneAssets.generated.json`: 이전 미커밋 변경 보존 (작업 제외)
