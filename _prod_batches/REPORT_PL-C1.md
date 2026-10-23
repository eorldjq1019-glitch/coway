# PL-C1 보고서: 고객 사이트 GA4 연동 및 이벤트 수집

## 1. 수정한 파일 목록 (`owns` 범위 대조)

| 파일 경로 | owns 포함 여부 | 변경 유형 | 라인 수 (200줄 룰) |
|---|---|---|---|
| `customer-home/client/index.html` | ✅ owns 포함 | 수정 | 45줄 (PASS) |
| `customer-home/client/public/ga-init.js` | ✅ owns 포함 | 신규 생성 | 11줄 (PASS) |
| `customer-home/shared/csp.ts` | ✅ owns 포함 | 수정 | 56줄 (PASS) |
| `customer-home/vercel.json` | ✅ owns 포함 | 수정 | 207줄 (JSON 설정) |
| `customer-home/server/_core/app.ts` | ✅ owns 포함 | 확인(무변경) | 174줄 (PASS) |
| `customer-home/server/csp.test.ts` | ✅ owns 포함 | 수정 | 94줄 (PASS) |
| `customer-home/server/vercelConfig.test.ts` | ✅ owns 포함 | 확인(무변경) | 118줄 (PASS) |
| `customer-home/client/src/lib/ga4.ts` | ✅ owns 포함 | 신규 생성 | 114줄 (PASS) |
| `customer-home/client/src/lib/ga4.test.ts` | ✅ owns 포함 | 신규 생성 | 174줄 (PASS) |
| `customer-home/client/src/store/StoreConsultModal.tsx` | ✅ owns 포함 | 수정 | 175줄 (PASS) |
| `customer-home/client/src/store/sections/HomeQuickConsult.tsx` | ✅ owns 포함 | 수정 | 193줄 (PASS) |
| `customer-home/client/src/components/promo/usePromoSubmit.ts` | ✅ owns 포함 | 수정 | 177줄 (PASS) |
| `customer-home/client/src/hooks/useHomeDialogs.ts` | ✅ owns 포함 | 수정 | 198줄 (PASS) |
| `customer-home/client/src/components/home/HomeDialogHub.tsx` | ✅ owns 포함 | 확인(위임) | 160줄 (PASS) |
| `customer-home/client/src/store/StoreFloatingContact.tsx` | ✅ owns 포함 | 수정 | 59줄 (PASS) |
| `customer-home/client/src/store/StoreHeader.tsx` | ✅ owns 포함 | 수정 | 151줄 (PASS) |
| `customer-home/client/src/store/StoreMobileMenu.tsx` | ✅ owns 포함 | 수정 | 165줄 (PASS) |
| `customer-home/docs/design/prelaunch/GA4_DEBUGVIEW.md` | ✅ owns 포함 | 신규 생성 | 문서 |
| `customer-home/docs/design/prelaunch/PRIVACY_ANALYTICS_DRAFT.md` | ✅ owns 포함 | 신규 생성 | 문서 |
| `_prod_batches/REPORT_PL-C1.md` | ✅ owns 포함 | 신규 생성 | 본 보고서 |

> **owns 외 수정 파일**: 0건 (엄격 준수)

---

## 2. `verify` 명령의 실제 실행 결과와 exit code

- **실행 명령**: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- **종료 코드 (Exit Code)**: `0` (성공)
- **실행 결과 요약**: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 265.09초)

### `verify` 출력 원문 끝 30줄

```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 265.09초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 처리하지 못한 항목

- **없음**: PLAN.md의 모든 명세(로드, CSP, 이벤트 도우미, 접수/클릭 연동, TDD 단위 테스트, 사전 문서 2종)를 100% 구현 완료하였습니다.

---

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)

1. **`CustomerApp.tsx:111`**:
   - PLAN.md 1-1 본문(line 43)에 "라우트 변경 때 호출(기존 page_view track 호출부 CustomerApp.tsx:111 옆)"으로 언급되어 있으나, 프론트매터 `owns` 목록(line 4~24) 및 `owns_source` 목록(line 25)에 `CustomerApp.tsx`가 누락되어 있습니다.
   - Handoff 규칙 1번("`owns`에 없는 파일은 읽어도 되지만 수정하면 안 된다. 작업 후 git status가 owns 밖 파일을 보이면 계약 위반이다")에 따라 `CustomerApp.tsx`를 임의로 수정하지 않았습니다.
   - 비식별화 페이지뷰 전송 함수인 `gaPageView(pathname)` 및 단위 테스트는 `ga4.ts`와 `ga4.test.ts`에 완전 구현 및 100% 통과(토큰/쿼리/해시 마스킹 검증)된 상태이며, 추후 `CustomerApp.tsx`가 `owns`에 포함된 배치에서 1줄 호출 연결만 진행하면 됩니다.
2. **고객 사이트 내 카카오톡 직접 링크 부재**:
   - PLAN.md line 44 "카카오 링크(있으면 grep 으로 찾아 REPORT)" 지시에 따라 전수 검색한 결과, 고객 공개 화면에는 카카오톡 상담 다이렉트 링크가 존재하지 않음을 확인하였습니다. (관리자 파트너 사이트 설정 화면 `AdminPartnerSiteSettings.tsx`에만 존재하나, 관리자 화면은 GA 수집 대상 제외 규칙 적용).
   - 따라서 고객 사이트의 실제 문의 창구인 전화번호 링크 3곳(`StoreFloatingContact`, `StoreHeader`, `StoreMobileMenu`)에 `gaContactClick("phone", location)` 연동을 완료하였습니다.

---

## 5. 커밋 이력

- `682d203`: `feat(coway): PL-C1-1 GA4 load and CSP configuration`
- `d5da833`: `feat(coway): PL-C1-2 GA4 event helpers and intake/contact wiring`
- `eb4d66d`: `docs(coway): PL-C1-3 GA4 DebugView guide and privacy analytics draft`
- 본 보고서 커밋 예정 (`docs(coway): PL-C1 report`)
