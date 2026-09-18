# COWAY_PROMO_MARKETING — 랜딩 바에 [선택] 광고성 수신 동의 작업 보고서

## 1. 개요 및 작업 요약
- **목적**: 프로모션 랜딩(`/promo`, `/p/:slug`) 하단 상담 바에 `[선택] 광고성 정보 수신 동의` 체크박스를 추가하고, 기존 개인정보 수집 및 이용 동의에는 `[필수]` 접두어를 부여하여 홈 상담 폼과의 정책 일관성을 확보.
- **제출 연동**: `usePromoSubmit`의 `marketingConsent`를 `false` 고정에서 `values.marketing === true`로 변경하여 선택 동의 상태를 Firestore 상담 신청 페이로드에 정확히 전달.
- **다국어 지원**: 한국어, 영어, 일본어, 중국어, 인도네시아어, 말레이어, 태국어, 베트남어 등 8개 언어 로케일에 `promo.bar.required`, `promo.bar.marketing` 키를 전수 동기화.
- **모바일 대응**: 375px 뷰포트에서 두 체크박스가 겹치지 않도록 세로(`space-y-1.5`) 배치 및 `gap-2`, `shrink-0` 적용.
- **품질 규격 준수**:
  - TSX 한글 리터럴 0건 (`t()` 다국어 함수 100% 적용)
  - 200줄 원칙 준수 (`PromoBarForm.tsx`: 186줄, `usePromoSubmit.ts`: 172줄, `promo.test.ts`: 180줄)
  - TypeScript strict 0 에러 (`tsc --noEmit` exit 0)
  - Vitest 단위 테스트 통과 (`promo.test.ts` 22/22 PASS, 전체 1586/1586 PASS)
  - 하네스 36/36 게이트 전수 통과 (`scripts/harness.mjs` exit 0)
  - PLAN.md 계약에 따라 커밋하지 않음 (`커밋 금지(클로드)`)

---

## 2. 수정 파일 목록 (owns 계약 100% 일치)
| 파일 경로 | 작업 내용 | 줄 수 (<=200) |
|---|---|---|
| `client/src/components/promo/PromoBarForm.tsx` | `#promo-marketing` 체크박스 추가, 필수/선택 세로 배치, submit 연동 | 186줄 |
| `client/src/components/promo/usePromoSubmit.ts` | `PromoSubmitValues.marketing` 추가, `buildPromoPayload` 순수 함수 추출 및 `marketingConsent: values.marketing === true` 연동 | 172줄 |
| `client/src/components/promo/promo.test.ts` | `buildPromoPayload` 테스트 1건(true -> true, unassigned/false -> false) 추가 | 180줄 |
| `client/src/locales/ko.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/en.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/ja.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/zh.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/id.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/ms.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/th.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `client/src/locales/vi.json` | `promo.bar.required`, `promo.bar.marketing` 키 추가 | - |
| `REPORT_COWAY_PROMO_MARKETING.md` | 작업 완료 및 검증 결과 보고서 | - |

---

## 3. 스크린샷 검증 증빙
- **파일 경로**: `shots/promo_marketing_375.png`
- **검증 환경**: 375px 모바일 뷰포트, 포트 3002 `/promo` 경로, 하단 상담 바 펼침 상태
- **검증 결과**:
  - 1행: `[필수] 개인정보 수집 및 이용 동의` (`#promo-consent`) 및 `[내용보기]` 링크
  - 2행: `[선택] 광고성 정보 수신 동의` (`#promo-marketing`)
  - 두 체크박스가 상하로 깔끔하게 배치되어 375px 폭에서도 텍스트 겹침이나 깨짐이 전혀 없음 확인 완료.

---

## 4. Vitest 테스트 결과 전문

### 4-1. `client/src/components/promo/promo.test.ts`
```
$ npx vitest run client/src/components/promo/promo.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/promo/promo.test.ts (22 tests) 8ms

 Test Files  1 passed (1)
      Tests  22 passed (22)
   Start at  13:32:49
   Duration  967ms (transform 82ms, setup 18ms, collect 225ms, tests 8ms, environment 0ms, prepare 169ms)
```

### 4-2. 전체 Vitest 결과 요약
```
 Test Files  302 passed | 3 skipped (305)
      Tests  1586 passed | 3 skipped (1589)
   Start at  13:33:35
   Duration  63.80s
```

---

## 5. 하네스 검증 전문 (36/36 전수 통과, Exit Code: 0)

```
$ npm run harness

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 173개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12712개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 36개 게이트 중 36개 통과 / 0개 실패 (소요 시간: 83.59초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- **Exit Code**: `0`
