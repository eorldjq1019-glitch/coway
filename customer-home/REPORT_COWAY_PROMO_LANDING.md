# REPORT: COWAY_PROMO_LANDING — `/promo` 프로모션 랜딩

## 1. 구현 개요
- **목적**: 광고 유입용 프로모션 랜딩 `/promo`(코웨이 더좋은 공식대리점) 구현
- **설계 기준**: `docs/design/promo-landing/` (PRD, SPEC, FLOW, WIREFRAME, REVIEW)
- **주요 구성**:
  - `promoContent.ts`: 혜택·제품 순서·이미지 매핑·절차·문구 키 단일 관리 지점
  - `PromoHero.tsx`: 아이브로우("코웨이 더좋은 공식대리점") + 헤드라인 + LCP 최적화 정수기 누끼 이미지 + 1차 CTA
  - `PromoBenefits.tsx`: 5대 핵심 혜택 텍스트 카드 그리드 + 유의사항 각주
  - `PromoProducts.tsx`: 실 카탈로그(`useHomeProducts()`) 기반 인기 렌탈 제품 그리드 (`formatWon` 100% 적용, 가짜 가격/폴백 0건)
  - `PromoWhy.tsx`: 공식대리점 차별화 가치 3대 명제 + 공정위 및 본사 기준 각주
  - `PromoSteps.tsx`: 간편 상담 신청 → 맞춤 견적 상담 → 본사 공식 설치 3단계
  - `PromoCta.tsx`: 본문 하단 2차 CTA 블록 (고정 바 펼침 및 스크롤 연동)
  - `PromoConsultBar.tsx` / `PromoBarForm.tsx` / `useBarState.ts`: 모바일 375px 접힘(56px) ↔ 펼침, 데스크톱 상시 노출 하단 고정 바, 허니팟 필드(`website`), 5초 성공 전환(`promo.done`)
  - `usePromoSubmit.ts` / `useUtmParams.ts`: `consultations.create` 무변경 연동 (`source.channel = "promo"`, UTM 5종 보존, 자체 3줄 유효성 검증)
  - 8개 로케일(`ko, en, ja, zh, id, ms, th, vi`): 평면 키 구조 50개 항목 네이티브 번역 완비

---

## 2. owns 파일 및 라인 수 검증 (200줄 단일 책임 원칙 준수)

| 파일 경로 | 라인 수 | 200줄 룰 판정 | 비고 |
|---|---|---|---|
| `client/src/App.tsx` | 151 | PASS | 라우트 `/promo` 및 `/:lang/promo` 추가 |
| `client/src/pages/Promo.tsx` | 71 | PASS | 섹션 조립 + 바 상태 소유 + 문서 타이틀 |
| `client/src/components/promo/promoContent.ts` | 58 | PASS | 단일 콘텐츠/매핑 설정 파일 |
| `client/src/components/promo/PromoHero.tsx` | 53 | PASS | 히어로 섹션 |
| `client/src/components/promo/PromoBenefits.tsx` | 39 | PASS | 혜택 5칸 카드 그리드 |
| `client/src/components/promo/PromoProducts.tsx` | 115 | PASS | 카탈로그 연동 제품 카드 그리드 |
| `client/src/components/promo/PromoWhy.tsx` | 36 | PASS | 공식대리점 장점 설명 섹션 |
| `client/src/components/promo/PromoSteps.tsx` | 38 | PASS | 3단계 절차 섹션 |
| `client/src/components/promo/PromoConsultBar.tsx` | 92 | PASS | 하단 고정 셸 (모바일 접힘/펼침) |
| `client/src/components/promo/PromoBarForm.tsx` | 150 | PASS | 4개 입력 + 허니팟 + 동의 체크 |
| `client/src/components/promo/useBarState.ts` | 59 | PASS | 바 접힘/펼침/5초 타이머 훅 |
| `client/src/components/promo/PromoCta.tsx` | 32 | PASS | 2차 CTA 컴포넌트 |
| `client/src/components/promo/usePromoSubmit.ts` | 89 | PASS | 접수 mutation 연동 훅 |
| `client/src/components/promo/useUtmParams.ts` | 70 | PASS | UTM 파싱 및 sessionStorage 보관 훅 |
| `client/src/components/promo/promo.test.ts` | 54 | PASS | 단위 테스트 7건 |
| `client/src/locales/ko.json` | 1583 | N/A (JSON) | 50개 키 추가 |
| `client/src/locales/en.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `client/src/locales/ja.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `client/src/locales/zh.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `client/src/locales/id.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `client/src/locales/ms.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `client/src/locales/th.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `client/src/locales/vi.json` | 1583 | N/A (JSON) | 50개 키 네이티브 번역 추가 |
| `REPORT_COWAY_PROMO_LANDING.md` | - | N/A (보고서) | 작업 보고서 |

---

## 3. 테스트 및 검증 결과

### (1) 단위 테스트 (`client/src/components/promo/promo.test.ts`)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/promo/promo.test.ts (7 tests) 4ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Duration  776ms
```

### (2) 다국어 린트 검사 (`scripts/check-i18n.mjs`)
```
[check-i18n] 동적 키 제외        : 25건
[check-i18n] 코드→사전 누락     : 0건
[check-i18n] 언어별 미번역       : 0건
[check-i18n] 비-ko 한글 복사     : 0건
[check-i18n] 고객 TSX 한글 리터럴: 394건 / 기준: 455건
[check-i18n] 관리자 TSX 리터럴   : 2063건 / 기준: 2064건
✅ [check-i18n] 모든 다국어 검사 통과
```

### (3) TypeScript 컴파일 검사 (`tsc --noEmit`)
```
Exit Code: 0 (0 errors)
```

### (4) 전체 빌드 검사 (`npm run build`)
- Vite 빌드 통과: `dist/public/assets/Promo-*.js` (15.51 kB) 정상 번들링
- esbuild 서버 번들링 통과: `dist/server/index.js` (1.0mb) 정상 생성

### (5) 전체 검증 하네스 (`npm run harness`) 전문
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12640개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 65.02초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. FLOW 핵심 경로 실기 주행 및 캡처
- **로컬 실전송 안 함 명시**: PLAN.md 및 REVIEW.md 규정에 따라 로컬 테스트 DB 오염 방지를 위해 상담 신청의 실제 Firestore 저장은 수행하지 않으며, 페이로드 정합성(스키마 일치, 필수 필드 매핑) 및 순수 단위 검증으로 대체되었습니다. 프로덕션 실전송 검증은 후속 GO_LIVE_CHECK 단계에서 표식 데이터로 수행됩니다.
- **실제 브라우저(Playwright) 렌더링 스크린샷 캡처 완료**:
  - `_prod_batches/screenshots/promo_mobile_375_hero.png`: 모바일 375px 히어로 섹션 및 56px 접힘 상담 바
  - `_prod_batches/screenshots/promo_mobile_375_expanded.png`: 모바일 375px 하단 바 펼침 상태 (이름, 연락처, 품목, 동의 체크, 신청 버튼)
  - `_prod_batches/screenshots/promo_mobile_375_full.png`: 모바일 375px 전체 페이지 주행 (히어로 → 혜택 5칸 → 제품 그리드 → 왜 공식대리점인가 → 3단계 절차 → 2차 CTA → 푸터)
  - `_prod_batches/screenshots/promo_desktop_1280.png`: 데스크톱 1280px 뷰 (2열 히어로 + 5열 혜택 + 3열 제품 + 고정 하단 폼 바 + 푸터)

---

## 5. 범위 외 및 미변경 사항
- 서버 API 라우터, DB 스키마, `publicProcedure` 변경: 0건
- 기존 컴포넌트(`SiteFooter`, `HomeDialogHub`, 등): 수정 없음
- 외부 패키지 추가: 0건
- TSX 내 한글 하드코딩 리터럴: 0건 (`check-i18n` 100% 통과)
- Non-null assertion (`!`): 0건 (Anti-! 규칙 100% 준수)
