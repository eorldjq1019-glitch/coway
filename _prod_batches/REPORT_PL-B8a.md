# REPORT PL-B8a (attempt 1)

## 항목별 판정
| 항목 | 커밋 | 판정 |
|---|---|---|
| 1 CSP frame-src (`shared/csp.ts`, `vercel.json`, `server/_core/app.ts`, `server/csp.test.ts`, `server/vercelConfig.test.ts`) | 2991c22 | 완료 — `csp.test.ts` 및 `vercelConfig.test.ts` 신규 시험 PASS. `check-csp.mjs` PASS |
| 2 희망 시간 미선택 표시 플래그 (`storeConsultLogic.ts`, `usePromoSubmit.ts`, `consultations.ts`, `consultationPortal.ts`, `crmTypes.ts` 및 4개 시험 파일) | 6b1e19c | 완료 — `storeConsultLogic.test.ts`, `usePromoSubmit.test.ts`, `consultations.preferredUnset.test.ts`, `consultationPortal.rescheduleUnset.test.ts` PASS |
| 3 금지어 게이트 (`check-store-forbidden-words.mjs`, `check-store-forbidden-words.test.mjs`) | d21e7b6 | 완료 — "공식 파트너" 공백 변형 5종 FAIL 단언 및 "코웨이 공식대리점" PASS 단언, `check-store-forbidden-words.mjs` 저장소 실검사 PASS |

## 필수 도구 실행 결과

### 1. `node customer-home/scripts/check-csp.mjs`
```
🛡️  [check-csp] CSP 정적 무결성 스캔 시작...
✅ [check-csp] vercel.json ↔ shared/csp.ts 정책 일치 확인
✅ [check-csp] script-src 'unsafe-inline' 완전 제거 및 /api/csp-report 구성 검증 완료
```

### 2. `node customer-home/scripts/check-store-forbidden-words.mjs`
```
✅ [check-store-forbidden-words] PASS (80개 파일 검사 완료, 금지어 0건)
```

## verify 실행 결과
- 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- Exit Code: **0**
- 하네스 출력 원문 끝 30줄:
```
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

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
📊  검증 결과: 총 62개 게이트 중 62개 통과 / 0개 실패 (소요 시간: 214.26초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 수정한 파일 목록 (`owns` 범위 전수 대조)
- `customer-home/shared/csp.ts` (owns 일치)
- `customer-home/vercel.json` (owns 일치)
- `customer-home/server/_core/app.ts` (owns 일치)
- `customer-home/server/csp.test.ts` (owns 일치)
- `customer-home/server/vercelConfig.test.ts` (owns 일치)
- `customer-home/client/src/store/storeConsultLogic.ts` (owns 일치)
- `customer-home/client/src/store/storeConsultLogic.test.ts` (owns 일치)
- `customer-home/client/src/components/promo/usePromoSubmit.ts` (owns 일치)
- `customer-home/client/src/components/promo/usePromoSubmit.test.ts` (owns 일치)
- `customer-home/server/routers/consultations.ts` (owns 일치)
- `customer-home/server/consultations.preferredUnset.test.ts` (owns 일치)
- `customer-home/server/routers/consultationPortal.ts` (owns 일치)
- `customer-home/server/consultationPortal.rescheduleUnset.test.ts` (owns 일치)
- `customer-home/server/db/crmTypes.ts` (owns 일치)
- `customer-home/scripts/check-store-forbidden-words.mjs` (owns 일치)
- `customer-home/scripts/check-store-forbidden-words.test.mjs` (owns 일치)
- `_prod_batches/REPORT_PL-B8a.md` (owns 일치)

## 200줄 규칙 점검
- `customer-home/client/src/store/storeConsultLogic.ts`: 185줄 (<= 200)
- `customer-home/client/src/components/promo/usePromoSubmit.ts`: 172줄 (<= 200)
- `customer-home/server/routers/consultations.ts`: 191줄 (<= 200)
- `customer-home/server/routers/consultationPortal.ts`: 198줄 (<= 200)
- `customer-home/server/db/crmTypes.ts`: 55줄 (<= 200)
- `customer-home/server/consultations.preferredUnset.test.ts`: 108줄 (<= 200)
- `customer-home/server/consultationPortal.rescheduleUnset.test.ts`: 84줄 (<= 200)

## 못 한 항목
- 없음 (전 항목 100% 완료)

## 범위 밖이라 안 고친 발견 사항
- `customer-home/shared/sceneAssets.generated.json`: 하네스의 `npm run build` 과정에서 자동으로 재생성 및 수정되었으나 `owns` 목록에 없으므로 `git checkout`으로 원복하여 커밋에서 제외함.
