# REPORT — COWAY_PROMO_SLUG: 랜딩 링크 경로 난수 전환

## 1. 개요 및 의사결정
- **목적**: 랜딩 별개 링크를 서브도메인(`promo.cowaygoodlife.kr`) 기반에서 현재 도메인 + 경로 난수(`coway.cowaygoodlife.kr/p/<난수>`) 방식으로 전환.
- **배경**: 서브도메인 방식의 DNS CNAME 설정 의존 및 호스트 라우팅 분기(`isPromoHost`)를 전면 제거하고, 링크마다 고유 난수가 부여되어 어떤 매체/소재를 통해 들어온 상담인지 DB 접수 문서에 정확히 추적되도록 구성.
- **수행 항목**:
  1. `client/src/components/promo/landingSlug.ts`: `SLUG_RE` 정규식, `normalizeLandingSlug`, `generateLandingSlug`(혼동 문자 제외 31자 난수 생성), `buildPromoSource` 유틸 구현.
  2. `client/src/App.tsx`: `/p/:slug` 및 `/:lang/p/:slug` 라우트 추가, `isPromoHost` 분기 및 import 제거.
  3. `client/src/pages/Promo.tsx`: `useRoute`로 slug 추출 및 정규화, `usePromoSubmit`에 `landingSlug` 전달, canonical 태그를 현재 경로(`${origin}${pathname}`)로 설정, `promoHost` import 제거.
  4. `client/src/components/promo/promoHost.ts`: 의존성 제거 후 파일 완전 삭제.
  5. `client/src/components/promo/usePromoSubmit.ts`: `landingSlug` 파라미터 수신 및 `buildPromoSource(effectiveSlug, utm)` 연동.
  6. `client/src/components/admin/PromoLinkGenerator.tsx`: 난수 링크 생성, UTM 3칸(utm_source·utm_medium·utm_campaign) 파라미터 조합, 클립보드 복사 기능 컴포넌트(100줄, TSX 한글 리터럴 0건, SSR-safe).
  7. `client/src/pages/AdminPartnerCampaigns.tsx`: `<LinkQrGenerator />` 하단에 `<PromoLinkGenerator />` 배치.
  8. 로케일 8개국어(`ko`, `en`, `ja`, `zh`, `id`, `ms`, `th`, `vi`): `adminPromoLink` 5개 키 전 언어 실번역 적용.
  9. `client/src/components/promo/promo.test.ts`: `isPromoHost` 테스트 삭제, `landingSlug` 5개 케이스 추가(20/20 통과).
  10. 설계 문서(`PRD.md`, `SPEC.md`): status 대체 표기, 경로 난수 의사결정 카드 및 source 필드 매핑 표 갱신.

---

## 2. 8번 런타임 실측 검증값 (Playwright at port 3002)

실제 기동 중인 로컬 3002 포트에서 Playwright를 통한 실측 검증 결과:

- **검증 대상 URL**: `http://localhost:3002/p/test1234?utm_source=meta`
- **랜딩 렌더 여부 (`.promo-theme` 존재)**: `true` (원문: `hasPromoTheme: true`)
- **Canonical 태그 href**: `http://localhost:3002/p/test1234` (원문: `canonicalHref: http://localhost:3002/p/test1234`)
- **다국어 라우트 (`/ko/p/test5678`)**: `hasPromoTheme: true`, `canonicalHref: http://localhost:3002/ko/p/test5678`
- **상담 신청 제출**: 규정 준수 (미실시 — 프로덕션 DB 접수 생성 금지)
- **스크린샷 파일**: `_prod_batches/COWAY_PROMO_SLUG/promo_slug_landing.png`

---

## 3. 잔존 참조 검사 (`grep` 0줄 확인)

```bash
$ git grep -E "isPromoHost|promoHost" client/src
# Exit code: 1 (매칭 0건, 0줄)
```

`client/src` 디렉터리 내에 `isPromoHost` 및 `promoHost` 문자열이 0건임을 확인 완료.

---

## 4. 단위 테스트 결과 (`vitest`)

```bash
$ npx vitest run client/src/components/promo/promo.test.ts
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/promo/promo.test.ts (20 tests) 9ms

 Test Files  1 passed (1)
      Tests  20 passed (20)
   Start at  11:07:08
   Duration  878ms
```

---

## 5. 하네스 검증 전문 (36/36 통과, Exit Code 0)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 173개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12688개 키 검사 완료 (위반 0건)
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
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)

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
📊  검증 결과: 총 36개 게이트 중 36개 통과 / 0개 실패 (소요 시간: 71.29초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. 수정 및 생성 파일 목록 (`owns` 대조)
- [x] `client/src/App.tsx` (수정: 라우트 추가 및 promoHost 제거)
- [x] `client/src/pages/Promo.tsx` (수정: useRoute slug 연동 및 canonical 변경)
- [x] `client/src/components/promo/usePromoSubmit.ts` (수정: landingSlug 및 buildPromoSource 연동)
- [x] `client/src/components/promo/promoHost.ts` (삭제: 의존성 제거 후 파일 삭제)
- [x] `client/src/components/promo/landingSlug.ts` (신규: 44줄)
- [x] `client/src/components/promo/promo.test.ts` (수정: landingSlug 테스트 추가)
- [x] `client/src/components/admin/PromoLinkGenerator.tsx` (신규: 123줄, SSR 안전 분리)
- [x] `client/src/pages/AdminPartnerCampaigns.tsx` (수정: PromoLinkGenerator 배치)
- [x] `client/src/locales/ko.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/en.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/ja.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/zh.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/id.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/ms.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/th.json` (수정: adminPromoLink 키 추가)
- [x] `client/src/locales/vi.json` (수정: adminPromoLink 키 추가)
- [x] `docs/design/promo-landing/PRD.md` (수정: 결정 카드 및 status 반영)
- [x] `docs/design/promo-landing/SPEC.md` (수정: slug 규격 및 source 매핑 표 반영)
- [x] `REPORT_COWAY_PROMO_SLUG.md` (신규)

---
*보고서 작성 완료: 2026-09-18*
