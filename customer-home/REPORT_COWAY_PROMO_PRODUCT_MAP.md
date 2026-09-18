# COWAY_PROMO_PRODUCT_MAP 검증 보고서

## 1. 개요 및 목적
- **배경**: 랜딩 페이지(`/p/:slug`) 상담 신청 제출 시 `planJson.productIds`가 항상 빈 배열(`[]`)로 저장되던 문제 해결.
- **근본 원인**: 셀렉트 옵션의 값은 카테고리 slug(`"air"`)인 반면, 카탈로그 제품 DB의 `category`는 한글 라벨(`"공기청정기"`)이어서 `resolveProductIds`의 `p.category === category` 조건이 항상 false가 됨.
- **조치**: `PROMO.categoryMap`을 참조하여 slug를 한글 라벨로 변환(`PROMO.categoryMap[category] ?? category`)하고, `p.category === label || p.category === category`로 매칭. 동일 카테고리 내 이미지가 있는 제품 우선 선택(`pickPromoRepresentative` 기준 부합).
- **테스트 픽스처 정정**: `promo.test.ts`의 상상 픽스처를 실제 DB 카테고리 값(`"공기청정기"`, `"정수기"`)으로 교체하여 전수 검증.

---

## 2. 수정한 파일 목록 (owns 계약 100% 준수)
1. `client/src/components/promo/usePromoSubmit.ts` (143줄, 200줄 규칙 준수)
2. `client/src/components/promo/promo.test.ts` (172줄, 200줄 규칙 준수)
3. `REPORT_COWAY_PROMO_PRODUCT_MAP.md`

---

## 3. Vitest 결과
명령어: `npx vitest run client/src/components/promo/promo.test.ts`
결과: **21 tests passed (21)**, exit code 0

```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/promo/promo.test.ts (21 tests) 9ms

 Test Files  1 passed (1)
      Tests  21 passed (21)
   Start at  11:32:55
   Duration  1.10s (transform 103ms, setup 24ms, collect 242ms, tests 9ms, environment 0ms, prepare 226ms)
```

---

## 4. Playwright 실증 결과 (포트 3002)
- **대상 URL**: `http://localhost:3002/p/maptest1`
- **입력값**:
  - 이름: `GO_LIVE_0918_TEST_MAP`
  - 전화: `010-0000-0918`
  - 품목: `공기청정기` (slug: `"air"`)
  - 동의: 체크
- **클라이언트 전송 Request Payload**:
  ```json
  {
    "0": {
      "json": {
        "idempotencyKey": "f361ce68-e0f7-4415-942a-b60a2fe43c00",
        "name": "GO_LIVE_0918_TEST_MAP",
        "phone": "010-0000-0918",
        "preferredAt": "2026-09-18T03:34:00.126Z",
        "timezone": "Asia/Seoul",
        "planJson": {
          "productIds": [
            "air-purifier"
          ],
          "monthlyTotal": 0
        },
        "preferredChannel": "phone",
        "source": {
          "channel": "promo",
          "landing": "/p/maptest1",
          "landingSlug": "maptest1"
        },
        "marketingConsent": false,
        "consent": true,
        "website": null
      }
    }
  }
  ```
  `planJson.productIds`에 `"air-purifier"`가 정상 바인딩됨 확인 (기존 `[]` 버그 해소).

- **서버 응답 상태코드**: `200 OK`
- **서버 응답 JSON**:
  ```json
  [
    {
      "result": {
        "data": {
          "json": {
            "id": "11bdb618-c617-4ad5-ba33-d7e2e76715b3",
            "isDuplicate": true
          }
        }
      }
    }
  ]
  ```
- **응답 ID**: `11bdb618-c617-4ad5-ba33-d7e2e76715b3`

---

## 5. 하네스 검증 전문 (36/36 PASS, exit code 0)
명령어: `npm run harness`
종료 코드: `0`

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 173개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12696개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 36개 게이트 중 36개 통과 / 0개 실패 (소요 시간: 75.36초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
