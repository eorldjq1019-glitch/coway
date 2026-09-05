# M46 배치 실행 결과 보고서 (REPORT)

> **M46: 고객 포털 정합**  
> 플랜: `_prod_batches/COMBINED_M39_M46_PLAN.md` (M46 — 고객 포털 정합)  
> 검증 명령: `cd customer-home && npm.cmd run check && npx.cmd vitest run && npm.cmd run build && node scripts/check-artifacts.mjs M46 && npm.cmd run harness` (전체 exit code: 0 PASS)

---

## 1. 구현 요약

1. **포털 링크 재발급 전달 프로세스 (Reissue Link Workflow)**:
   - `server/routers/consultationPortal.ts`:
     - `reissueLink` mutation: 새 포털 토큰(`newPortalToken`)을 생성하고 `reissueRequestedAt` 타임스탬프를 상담 문서에 기록하되, 기존 토큰(`portalToken`)은 즉시 무효화하지 않고 보존하여 고객이 이전 링크로도 대기 안내 화면을 조회할 수 있도록 개선.
     - `getReissueStatus` query: 상담원이 인박스 및 드로어에서 재발급 요청 여부(`reissueRequested`)와 요청 시각을 실시간 확인.
     - `confirmReissue` mutation (`agentProcedure`): 상담원이 "새 링크 복사"를 누른 시점에 원자적으로 `portalToken = newPortalToken`으로 치환하고 `newPortalToken` 및 `reissueRequestedAt`을 삭제하여, 링크 복사 시점에 구 토큰이 안전하게 무효화되도록 구현.
   - `components/admin/LeadMessagesPanel.tsx` & `AdminLeadDetailDrawer.tsx`:
     - 상단에 "재발급 요청" 배지 및 "새 링크 복사" 버튼 제공, 복사 시 `confirmReissue` 프로시저 자동 호출 및 토스트 안내.
   - `pages/AdminInbox.tsx`:
     - 리드 목록 카드에 `reissueRequestedAt` 존재 시 "재발급 요청" 붉은색 뱃지를 노출하여 상담원이 우선 대응할 수 있도록 시각화.

2. **위약금 계산기 정합 (Penalty Calculator Realignment)**:
   - `components/portal/PortalPenaltyCalculator.tsx`:
     - 하드코딩된 산식(21~31줄) 전면 제거.
     - `shared/rentalQuote.ts`의 `computeRentalQuote` 및 `penaltyAt` 함수와 완전 연동하여 실제 렌탈 계약 기간별(36/48/60/72개월) 위약금 산출 근거를 투명하게 반영.
   - `pages/CustomerPortal.tsx`:
     - 기존의 임의 기본값(`termMonths: 60`, `monthlyFee: 33900`) 제거.
     - 견적 확정 스냅샷(`item.quoteSnapshot`)이 존재할 때만 계산기를 렌더링하고, 미확정 상태인 경우 안내 문구(`t("portal.quotePendingPenalty") || "견적 확정 후 계산할 수 있어요"`)를 정중하게 노출.

3. **DB 멱등성 보장 및 무인증 토큰 경로 정합 (Idempotency & Token Path)**:
   - `server/db/satisfaction.ts`:
     - 기존 `add()` 호출로 인한 설문 중복 저장 취약점을 개선하여 `doc(consultationId).set(..., { merge: true })` 기반으로 멱등 업데이트 보장.
     - 문서 직접 조회 및 쿼리 폴백 체계를 갖추어 만족도 설문 조회 무결성 확보.
   - `server/routers/appointments.ts`:
     - `submitSatisfaction` 및 `getSatisfaction`에서 기존 설문 데이터가 존재할 경우 merge 갱신되도록 멱등성 확립.
   - `server/routers/consultationPortal.ts`:
     - `recordEvent` 프로시저가 평문 `consultationId` 대신 검증된 `token: z.string().min(24).max(48)`을 수용하여 내부에서 세션을 역조회하도록 보안 강화.
     - `components/portal/PortalQuoteCard.tsx`: 이벤트 기록 시 안전한 `portalToken`을 전달하도록 바인딩.

4. **포털 메시지 레이트 리밋 & 8개 로케일 에러 세분화 (Rate Limiting & Error Differentiation)**:
   - `server/routers/portalMessages.ts`:
     - 클라이언트 IP 기준 레이트리밋과 병행하여 상담 문서 단위의 `portal_msg:${consultation.id}` 레이트리밋(15분당 20건)을 추가하여 특정 상담 세션에 대한 메시지 폭주 공격 차단.
   - `pages/CustomerPortal.tsx`:
     - 에러 화면을 세분화하여 만료된 링크(`portal.expired`), 유효하지 않은 링크(`portal.notFound`), 일시적 네트워크 오류(`portal.networkError`, `portal.networkErrorDesc`)를 분기 렌더링.
   - 8개 로케일(`ko`, `en`, `ms`, `th`, `id`, `vi`, `zh`, `ja`) 번역 파일에 신규 다국어 키 추가 완료:
     - `portal.expired`, `portal.notFound`, `portal.networkError`, `portal.networkErrorDesc`, `portal.quotePendingPenalty`, `inbox.reissueRequested`, `inbox.copyNewLink`.

5. **200줄 단일 책임 원칙 (200-Line Rule) 100% 준수**:
   - `consultationPortal.ts`: 192줄
   - `portalMessages.ts`: 103줄
   - `satisfaction.ts`: 131줄
   - `CustomerPortal.tsx`: 186줄
   - `PortalPenaltyCalculator.tsx`: 103줄
   - `PortalQuoteCard.tsx`: 134줄
   - `AdminLeadDetailDrawer.tsx`: 196줄
   - `LeadMessagesPanel.tsx`: 177줄
   - `AdminInbox.tsx`: 154줄
   - `portal.reissue.test.ts`: 175줄
   - `satisfaction.idempotent.test.ts`: 133줄
   - `penaltyCalc.test.ts`: 75줄
   - *(전체 신규/수정 파일 200줄 이하 엄격 준수)*

---

## 2. 검증 결과 및 증거

### ① 아티팩트 가드 검증 (`node scripts/check-artifacts.mjs M46`)
```
✅ [check-artifacts] Batch M46: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② 신규 단위 테스트 3건 전건 통과
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/lib/penaltyCalc.test.ts (2 tests) 2ms
 ✓ server/satisfaction.idempotent.test.ts (1 test) 4ms
 ✓ server/portal.reissue.test.ts (2 tests) 449ms
   ✓ consultationPortal reissue lifecycle > reissueLink는 기존 토큰을 즉시 무효화하지 않고 newPortalToken을 기록한다 303ms

 Test Files  3 passed (3)
      Tests  5 passed (5)
```

### ③ TypeScript 엄격 컴파일 (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(0 errors, Exit Code 0)
```

### ④ Vitest 전체 테스트
```
Test Files  133 passed (133)
     Tests  514 passed (514)
  Duration  8.42s
```

### ⑤ 프로덕션 빌드 (`npm run build`)
```
dist/public/index.html                            2.39 kB
dist/public/assets/index-BvV2N0m8.js            231.81 kB
dist/public/assets/index-CXb8o_s3.css            37.42 kB
✓ built in 1.48s
✓ 8 locale static shells generated
```

### ⑥ 종합 검증 하네스 (`npm run harness`)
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
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 25.30초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### ⑦ 파트너스 전체 테스트 (`partners-recruiting: npm test`)
```
Test Files  22 passed (22)
     Tests  71 passed (71)
```
