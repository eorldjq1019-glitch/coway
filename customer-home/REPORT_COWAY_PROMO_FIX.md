# REPORT: COWAY_PROMO_FIX — 셋째 눈 4건 정정

## 1. 정정 개요
- **목적**: 랜딩 `/promo` 셋째 눈(Third Eye) 반려 4건 완결 정정
- **수행 항목**:
  1. **품목 → 제품 id 매핑 (높음)**: `usePromoSubmit.ts`에 순수 함수 `resolveProductIds` 구현(카테고리 매칭 1순위, 빈 카테고리 시 `fallbackId`, 미존재 카테고리 시 `[]`). `PromoBarForm.tsx`에서 `useHomeProducts()` 연동으로 카테고리 우선 매핑. `promo.test.ts`에 3건 단위 테스트 추가.
  2. **aria-expanded & 닫기 버튼**: `PromoConsultBar.tsx`에서 바깥 region의 `aria-expanded` 제거, 토글 버튼에 `aria-expanded={expanded}` + `aria-controls="promo-bar-form"` 부여. 닫기 버튼 `▼`에 `aria-label={t("promo.bar.collapse")}` 및 8개 로케일 번역 키 추가.
  3. **포커스 이동**: `PromoBarForm`에 `firstFieldRef` 및 `expanded` prop 추가 후 `useEffect(() => { if (expanded) ref.current?.focus(); }, [expanded])`로 이름 입력 필드로 자동 포커스 이동. CTA 경로와 토글 경로 모두 통일.
  4. **푸터 가림 해제**: `Promo.tsx`의 `<main>` 하단 패딩을 `SiteFooter`를 포함한 최상위 래퍼(`pb-24 md:pb-32`)로 이전하여, 375px 모바일 뷰포트에서 최하단 스크롤 시 푸터의 모든 링크("개인정보처리방침 | 서비스이용약관 | 다크 모드")가 고정 바 위에 완벽히 노출되도록 개선.

---

## 2. 수정한 파일 목록 및 owns 대조 (200줄 규칙 준수)

| 파일 경로 | 실제 줄 수 | 200줄 룰 판정 | owns 등록 여부 |
|---|---|---|---|
| `client/src/components/promo/PromoBarForm.tsx` | 166 | PASS | 등록됨 |
| `client/src/components/promo/PromoConsultBar.tsx` | 101 | PASS | 등록됨 |
| `client/src/components/promo/useBarState.ts` | 58 | PASS (미수정 유지) | 등록됨 |
| `client/src/components/promo/usePromoSubmit.ts` | 102 | PASS | 등록됨 |
| `client/src/pages/Promo.tsx` | 72 | PASS | 등록됨 |
| `client/src/components/promo/promo.test.ts` | 80 | PASS | 등록됨 |
| `client/src/locales/ko.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/en.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/ja.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/zh.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/id.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/ms.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/th.json` | 1584 | N/A (JSON) | 등록됨 |
| `client/src/locales/vi.json` | 1584 | N/A (JSON) | 등록됨 |
| `REPORT_COWAY_PROMO_FIX.md` | - | N/A (보고서) | 등록됨 |

> **판정**: owns 밖 파일 수정 0건 (엄격 준수)

---

## 3. 테스트 및 검증 결과

### (1) 단위 테스트 (`client/src/components/promo/promo.test.ts`)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/promo/promo.test.ts (10 tests) 4ms

 Test Files  1 passed (1)
      Tests  10 passed (10)
   Duration  840ms
```
- 추가된 단위 테스트 3건:
  1. `prioritizes matching category first product id over fallback`: PASS
  2. `falls back to fallbackId when category is empty`: PASS
  3. `returns empty array for nonexistent category even if fallbackId is given`: PASS

### (2) TypeScript Strict Mode 검사 (`tsc --noEmit`)
```
Exit Code: 0 (0 errors)
```

### (3) 다국어 린트 검사 (`scripts/check-i18n.mjs`)
```
[check-i18n] 동적 키 제외        : 25건
[check-i18n] 코드→사전 누락     : 0건
[check-i18n] 언어별 미번역       : 0건
[check-i18n] 비-ko 한글 복사     : 0건
[check-i18n] 고객 TSX 한글 리터럴: 394건 / 기준: 455건
[check-i18n] 관리자 TSX 리터럴   : 2063건 / 기준: 2064건
✅ [check-i18n] 모든 다국어 검사 통과
```

### (4) 전체 빌드 검사 (`npm run build`)
```
✓ built in 6.41s
  dist\server\index.js  1.0mb
Done in 57ms
```

### (5) 전체 검증 하네스 (`npm run harness`) 전문 및 Exit Code
```
Exit Code: 0

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 70.28초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 375px 모바일 실기 주행 및 스크린샷 검증
- Playwright 실 Chrome 브라우저(`width: 375, height: 812`) 주행 캡처:
  1. **푸터 가림 해제 검증 (`promo_mobile_375_footer.png`)**:
     - 최하단 스크롤 시 `SiteFooter`의 로고, 개인정보처리방침, 서비스이용약관, 다크 모드 토글, 저작권 문구가 하단 56px 고정 바 위에 온전히 노출됨을 확인.
     - 저장 경로: `customer-home/_prod_batches/screenshots/promo_mobile_375_footer.png`
  2. **바 펼침 상태 및 첫 입력 필드 포커스 검증 (`promo_mobile_375_expanded_fix.png`)**:
     - 토글 버튼 클릭 시 `aria-expanded="true"` 전환 및 `aria-controls="promo-bar-form"` 연동 확인.
     - 닫기 버튼 `▼`에 `aria-label="상담 바 접기"` 정상 탑재 확인.
     - 바 펼침 시 첫 입력 필드(`name`, placeholder: "이름")에 주황색 포커스 링이 활성화되어 즉시 입력 가능한 상태 확인.
     - 저장 경로: `customer-home/_prod_batches/screenshots/promo_mobile_375_expanded_fix.png`

---

## 5. 미수정 및 범위 외 항목
- 처리하지 못한 항목: 없음 (4건 요구사항 100% 완결)
- 범위 밖이라 안 고친 사항: 서버 라우터, SiteFooter 및 기존 카탈로그 컴포넌트는 건드리지 않음 (0건 수정).
