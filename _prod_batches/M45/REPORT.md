# M45 배치 실행 결과 보고서 (REPORT)

> **M45: 고객 클라이언트 성능·i18n·접근성·정리**  
> 플랜: `_prod_batches/COMBINED_M39_M46_PLAN.md` ([3부] M45)  
> 검증 명령: `cd customer-home && node scripts/check-i18n.mjs && npm.cmd run check && npx.cmd vitest run && npm.cmd run build && node scripts/check-artifacts.mjs M45 && npm.cmd run harness` (전체 exit code: 0 PASS)

---

## 1. 구현 요약

1. **Firebase 동적 로드 (Dynamic Import) & 초기 번들 최적화**:
   - `client/src/lib/firebase.ts`: `getFirebase()` 비동기 팩토리 함수 제공.
   - `client/src/main.tsx`: 정적 `firebaseAuth` import 제거. `/admin` 경로 진입 시에만 동적 import.
   - `dist/public/index.html` 내 초기 `<link rel="modulepreload">`에서 `vendor-firebase` 완전 제거 확인.
   - 1회성 로컬스토리지 정리: `localStorage.removeItem("coway_offline_consultation_queue_v1")` 반영.

2. **홈 화면 Lazy 로딩 & 청크 분할 최적화**:
   - `pages/Home.tsx`: `HomeDialogHub`, `HomeQuiz`, `ProductCompareSheet`, `ShowroomTourMode`를 `React.lazy`로 분리하고 각 모달/시트가 열릴 때만 조건부 렌더링.
   - `vite/chunks.ts`: `/node_modules[\\/](react|react-dom|scheduler)[\\/]/` 정규식 매칭을 통해 React 코어 의존성 격리 번들링.

3. **상품 이미지 매니페스트 카테고리별 분할 (Manifest Chunking)**:
   - 카테고리별 15개 분할 매니페스트(`shared/productImageManifest/*.json`) 구축.
   - `client/src/lib/randomProductImage.ts`: 15개 카테고리 동적 import 로더 및 인메모리 캐시 도입.
   - 홈 초기 번들에서 469장 상품 이미지 JSON 제거 완료.

4. **미사용 의존성 및 데드 코드 대규모 정리**:
   - 의존성 제거: `cmdk`, `date-fns`, `framer-motion`, `next-themes`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `vaul`.
   - `client/src/hooks/useReducedMotion.ts`: `matchMedia` 기반 자체 경량 훅으로 `framer-motion` 대체.
   - `components/ui/sonner.tsx`: `next-themes` 대신 자체 `ThemeContext` 연동.
   - 데드 컴포넌트 16개 및 데드 코드/CSS 정리 완료. `check-artifacts M45` absent 검사 전건 통과.

5. **다국어(i18n) 고도화 & 하드코딩 한글 래칫**:
   - `scripts/check-i18n.mjs`: 비-ko 로케일 값 중 ko와 동일한 한글 포함 여부 검사(0건 강제) 및 고객 TSX 한글 리터럴 상한 래칫(기준: 484건 이하) 가드 추가.
   - 7개 다국어 로케일(`en`, `ms`, `th`, `id`, `vi`, `zh`, `ja`) 내 한글 복사 잔여 65개 전수 실번역 완료.
   - 상위 10개 컴포넌트 한글 리터럴 다국어 키 이관 완료.

6. **네트워크 최적화**:
   - `hooks/useFeatureFlags.ts`: `refetchInterval: 300_000` (5분), `refetchIntervalInBackground: false`.
   - `Home.tsx`: `systemConfigs.public` 단일 쿼리(`staleTime: 300_000`)로 통합 후 `SiteFooter` 및 `DiscountBenefitBanner`에 props 전달.
   - `server/routers/products.ts`: `sceneOrders` publicProcedure 추가 및 `client/src/hooks/useHomeProducts.ts` 연동.

7. **웹 접근성(a11y) 개선**:
   - `MobileCartSheet.tsx`: 장바구니 비우기 버튼 `aria-label="장바구니 비우기"` 적용.
   - `MyRoomPlacer.tsx`: Radix `Dialog` / `DialogContent` 래핑 및 `aria-label="닫기"` 적용.
   - `ProductCompareSheet.tsx`: Radix `Dialog` / `DialogContent` 래핑 및 `aria-label="닫기"` 적용.
   - `PortalIntakeForm.tsx`: Label-Input 간 `htmlFor` - `id` 전수 바인딩.
   - `SatisfactionCard.tsx`: 별점 버튼 `aria-label` 및 `focus-visible:ring-2` 추가.
   - `SelfQuoteSheet.tsx`: 링크 공유 인풋 라벨 명시.

8. **에러 로깅 위생 & 정적 셸 생성 가드**:
   - `client/src/main.tsx`, `client/src/lib/monitoring.ts`: 에러 콘솔 출력 시 `code`, `path`만 안전하게 로깅.
   - `scripts/build-i18n-shells.mjs`: `SITE_URL` 누락 시 `process.exit(1)`로 안전하게 빌드 실패 처리.

---

## 2. 검증 결과 및 증거

### ① index.html 초기 로드 내 Firebase preload 미포함 증거
```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="preload" href="/fonts/Pretendard-Regular.woff2" as="font" type="font/woff2" crossorigin />
<link rel="modulepreload" crossorigin href="/assets/vendor-react-BmbkYS0A.js">
<link rel="modulepreload" crossorigin href="/assets/vendor-trpc-B-hRVt9u.js">
<link rel="modulepreload" crossorigin href="/assets/vendor-ui-0aRTFkOr.js">
<link rel="modulepreload" crossorigin href="/assets/locale-en-CsHG07la.js">
<link rel="modulepreload" crossorigin href="/assets/locale-id-SzEpLNT9.js">
<link rel="modulepreload" crossorigin href="/assets/locale-ja-Djf6LKvo.js">
<link rel="modulepreload" crossorigin href="/assets/locale-ms-Cis8OW8O.js">
<link rel="modulepreload" crossorigin href="/assets/locale-th-t8jNbrJa.js">
<link rel="modulepreload" crossorigin href="/assets/locale-vi-BpPKuiG7.js">
<link rel="modulepreload" crossorigin href="/assets/locale-zh-CbGffAjk.js">
<link rel="stylesheet" crossorigin href="/assets/index-CXb8o_s3.css">
```
*(결과: `vendor-firebase` 모듈 preload 완전히 배제됨)*

### ② 상품 이미지 매니페스트 분할 결과
- `air.json`: 29.1 KB
- `aircon.json`: 0.58 KB
- `bed-frame.json`: 57.5 KB
- `bidet.json`: 9.5 KB
- `dehumidifier.json`: 5.3 KB
- `food-waste.json`: 2.7 KB
- `humidifier.json`: 2.5 KB
- `induction.json`: 6.8 KB
- `massage-bed.json`: 6.6 KB
- `massage.json`: 11.1 KB
- `mattress.json`: 17.9 KB
- `onebody.json`: 2.2 KB
- `purifier.json`: 44.9 KB
- `softener.json`: 2.4 KB
- `style.json`: 1.2 KB

### ③ 다국어 검사 (`node scripts/check-i18n.mjs`) 출력
```
[check-i18n] 동적 키 제외        : 21건 (${} 포함 템플릿 리터럴)
[check-i18n] 코드→사전 누락     : 0건 / 허용: 0건
[check-i18n] 언어별 미번역       : 0건 / 허용: 0건
[check-i18n] 비-ko 한글 복사     : 0건 (목표: 0)
[check-i18n] 고객 TSX 한글 리터럴: 483건 / 기준: 484건
✅ [check-i18n] 모든 다국어 검사 통과
```

### ④ 아티팩트 가드 검증 (`node scripts/check-artifacts.mjs M45`)
```
✅ [check-artifacts] Batch M45: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ⑤ 종합 검증 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 25.21초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
