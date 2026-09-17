# REPORT: COWAY_TOGGLE_ICON — 아이콘 토글 1개

## 1. 작업 개요 및 의사결정
- **목적**:
  - 사장님 지시(2026-09-18): 테마 토글 UI를 2세그먼트(라이트/다크)에서 단일 아이콘 버튼 1개(현재 모드 표시: 라이트일 때 해 Sun, 다크일 때 달 Moon)로 개편.
  - `33eba30`의 세그먼트 버튼을 단일 원형 버튼으로 교체.
- **구현 상세**:
  - `ThemeToggle.tsx`: `role="group"` 세그먼트 래퍼 제거 및 단일 `<button type="button">`으로 개편.
  - `lucide-react`의 `Sun`(라이트일 때, 현재 모드)/`Moon`(다크일 때, 현재 모드) 아이콘 단독(`size={16}`), 텍스트 없음.
  - 클래스: `h-9 w-9 rounded-full border border-border bg-background text-foreground hover:bg-muted inline-flex items-center justify-center transition-colors`.
  - 속성: `aria-label` 및 `title`에 전환 목표(`isDark ? t("themeToggle.light") : t("themeToggle.dark")`) 적용, `aria-pressed={isDark}`, `data-theme-toggle="true"`.
  - 클릭 이벤트: `onClick={() => toggleTheme()}`.
  - `useTheme` try/catch 안전 폴백 유지, TSX 한글 리터럴 0건, 기존 8개 로케일 `themeToggle.light`/`themeToggle.dark` 100% 재사용.

---

## 2. owns 수정 파일 목록 (2개 파일 전원 준수)
| 파일 경로 | 작업 내용 | 줄 수 (≤200 제한) |
|---|---|---|
| `client/src/components/common/ThemeToggle.tsx` | 단일 아이콘 버튼(`Sun`/`Moon`), `h-9 w-9 rounded-full`, i18n 연동, 텍스트 제거 | 38줄 (PASS) |
| `REPORT_COWAY_TOGGLE_ICON.md` | 하네스 검증 결과 및 완료 보고서 | 본 파일 |

---

## 3. 검증 결과

### 3-1. TypeScript 컴파일 (`npm run check`)
- 결과: **0 Errors / Exit Code: 0**

### 3-2. 하네스 검증 결과 (35/35 PASS, Exit Code: 0)
명령: `npm run harness`
출력 전문:
```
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 65.59초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

- 하네스 최종 종료 코드: **exit code 0**
