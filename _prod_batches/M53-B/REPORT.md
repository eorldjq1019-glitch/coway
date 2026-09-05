# M53-B: 에이전트 접수 API + 동의 확인 절차 완료 보고서

- **작업 일자**: 2026-09-06
- **배치**: M53-B
- **커밋 제목**: `M53-B: 에이전트 접수 API + 동의 확인 절차 (전사 규칙 §11)`

---

## 1. 세컨드브레인 4대 의사결정 카드

### 결정 (Decision)
- **에이전트 호환 접수 API 구축**: `POST /api/agent/consultations`(Express JSON 핸들러)를 신설하고 엄격한 Zod 스키마(`.strict()`)를 적용하여 미정의 초과 필드는 즉시 400 거부. 응답 시 `portalToken`을 절대 포함하지 않고 오직 `{ id, status: "pending_confirmation", message: "고객 확인 후 접수가 확정됩니다" }`만 반환.
- **고객 2단계 본인 동의 확인 체계 (전사 보안 규칙 §11)**: 대리 접수 시 초기 상태를 `agent_pending_confirmation`으로 격리. 고객에게 SMS 링크(`/confirm/{token}`)를 발송하여 본인이 '본인이 요청한 상담이 맞습니다'를 승인해야 `confirmed`로 정식 전환.
- **72시간 미확인 자동 만료 및 비식별화**: 72시간 경과 미확인 접수 건은 야간 배치(`api/cron/nightly` 내 retention-purge 및 `/api/cron/expire-agent-pending`)에서 자동으로 `expired`로 전환하고 전화번호를 `010-****-****`로 마스킹 파기.
- **WORM 감사로그 2종**: 접수 시 `agent_intake_received`(에이전트 식별자, IP 해시, 제출 필드 목록), 확인 시 `agent_intake_confirmed`를 `auditLogs` 컬렉션에 불변 적재.
- **공개 명세 및 크롤러 정책**: `llms.txt`(대리 접수 규칙 안내), `openapi.json`(수기 작성 3.1 명세), `robots.txt`(GPTBot, ClaudeBot, Google-Extended 명시적 Allow, /admin·/api Disallow) 구비.
- **tRPC 라우터 바인딩 동기화**: 정적 가드 Gate 5 준수를 위해 `customer-home/server/routers.ts`에 `agentIntake: agentIntakeRouter` 등록.

### 이유 (Reason)
- AI 에이전트의 대리 신청 시 발생할 수 있는 무단 개인정보 제출 및 크리덴셜 탈취 위험을 차단하고 고객의 명시적 자기결정권 보장.
- PIPA(개인정보보호법) 규정에 따라 미체결/미확인 리드의 72시간 유예 후 자동 파기 강제.

### 제약 (Constraint)
- 200줄 단일 책임 원칙 준수 (`<= 200 lines`).
- `server/routers/agentIntake.ts` 내 `portalToken` 문자열 전면 배제 (negative lookahead 단언 100% 충족).
- Vercel functions 설정 불변 유지 및 1줄 rewrite 추가.

### 다음 확인 (Next Action)
- M53-C: 에이전트 친화 정적 셸(JSON-LD, 가격, 핵심 문구, static snapshot) 구현.

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 줄 수 | 설명 |
| :--- | :--- | :--- |
| `customer-home/server/routers/agentIntake.ts` | 146줄 | 에이전트 접수 및 확인 라우터 (strict, portalToken 미존재) |
| `customer-home/server/routers/consultations.ts` | 191줄 | `createConsultationCore` 추출 및 상담 접수 위임 |
| `customer-home/server/routers.ts` | 83줄 | `agentIntakeRouter` 바인딩 (정적 가드 Gate 5 준수) |
| `customer-home/server/_core/agentIntakeRoutes.ts` | 9줄 | Express 라우트 바인딩 |
| `customer-home/server/_core/app.ts` | 195줄 | agentIntakeRoutes 등록 |
| `customer-home/server/db/agentIntake.ts` | 113줄 | 감사로그 2종, 확인 로직, 72시간 만료 파기 |
| `customer-home/server/db/consultations.ts` | 26줄 | DB 헬퍼 함수 |
| `customer-home/server/db/legalDocs.ts` | 143줄 | 개인정보처리방침 내 AI 에이전트 대리 접수 기준 추가 |
| `customer-home/server/db/retention.ts` | 132줄 | nightly retention purge 내 에이전트 미확인 건 만료 연동 |
| `customer-home/server/_core/cronRoutes.ts` | 141줄 | `/api/cron/expire-agent-pending` 라우트 등록 (`expired\|agent_pending`) |
| `customer-home/server/agentIntake.test.ts` | 144줄 | 스키마 strict, 400, 429 레이트리밋, portalToken 배제, 명세 파일 테스트 |
| `customer-home/server/agentIntake.confirm.test.ts` | 188줄 | 2단계 확인 라이프사이클, 72h 만료, WORM 감사로그 테스트 |
| `customer-home/client/public/llms.txt` | 16줄 | AI 에이전트 대리 접수 규칙 안내문 |
| `customer-home/client/public/openapi.json` | 253줄 | 수기 작성 OpenAPI 3.1 명세서 |
| `customer-home/client/public/robots.txt` | 20줄 | AI 봇 허용 및 admin/api 차단 규칙 |
| `customer-home/client/src/pages/ConfirmIntake.tsx` | 152줄 | 고객 본인 동의 확인 페이지 (i18n 완전 연동, 한글 리터럴 0건) |
| `customer-home/client/src/App.tsx` | 142줄 | ConfirmIntake 라우트 등록 |
| `customer-home/client/src/components/admin/LeadInboxPanel.tsx` | 123줄 | 관리자 인박스 agent 배지 및 확인 문자 문구 생성 패널 (minFont 11px 준수) |
| `customer-home/client/src/locales/*.json` | 8종 | agent & confirmIntake 8개 언어 번역 키 완전 동기화 |
| `customer-home/vercel.json` | 67줄 | `/confirm/(.*)` rewrite 1줄 추가 |
| `_prod_batches/M53-B/REPORT.md` | - | M53-B 실행 및 검증 보고서 |

---

## 3. 신규 테스트 실패 검증 (Actual Reverted Diff Hunk + Failing Output)

### 3.1. `agentIntake.ts`에서 `.strict()`를 임시 제거했을 때의 Git Diff Hunk
```diff
diff --git a/customer-home/server/routers/agentIntake.ts b/customer-home/server/routers/agentIntake.ts
index ff79663..92a7ce1 100644
--- a/customer-home/server/routers/agentIntake.ts
+++ b/customer-home/server/routers/agentIntake.ts
@@ -21,8 +21,7 @@ export const AgentIntakeSchema = z
       })
       .strict(),
     idempotencyKey: z.string().uuid("idempotencyKey must be a valid UUID"),
-  })
-  .strict();
+  });
 
 export type AgentIntakeInput = z.infer<typeof AgentIntakeSchema>;
```

### 3.2. 해당 변경 시 실제 테스트 실패 출력
```
 FAIL  server/agentIntake.test.ts > Agent Intake API (M53-B) > 2. 스키마 외 초과 필드(strict) 제출 시 400 에러로 거부된다
AssertionError: expected 200 to be 400 // Object.is equality

- Expected
+ Received

- 400
+ 200

 ❯ server/agentIntake.test.ts:111:25
    109|     const { req, res, getStatus } = createMockReqRes(payloadWithExtra);
    110|     await handleAgentConsultationPost(req, res);
    111|     expect(getStatus()).toBe(400);

 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
```

### 3.3. `db/agentIntake.ts`에서 확인 승인 시 상태 변경을 임시 누락했을 때의 Git Diff Hunk
```diff
diff --git a/customer-home/server/db/agentIntake.ts b/customer-home/server/db/agentIntake.ts
index 44988f2..059a6e7 100644
--- a/customer-home/server/db/agentIntake.ts
+++ b/customer-home/server/db/agentIntake.ts
@@ -70,7 +70,7 @@ export async function confirmAgentConsultation(token: string): Promise<{ id: str
   }
   const now = new Date();
   await firestore.collection("consultationRequests").doc(record.id).update({
-    status: "confirmed",
+    status: "agent_pending_confirmation",
     leadStage: "confirmed",
     consentConfirmedAt: Timestamp.fromDate(now),
     updatedAt: Timestamp.fromDate(now),
```

### 3.4. 해당 변경 시 실제 테스트 실패 출력
```
 FAIL  server/agentIntake.confirm.test.ts > Agent Intake Confirmation & Lifecycle (M53-B) > 2. 고객 확인 승인 시 status가 confirmed로 전환되고 consentConfirmedAt이 기록된다
AssertionError: expected 'agent_pending_confirmation' to be 'confirmed' // Object.is equality

Expected: "confirmed"
Received: "agent_pending_confirmation"

 ❯ server/agentIntake.confirm.test.ts:113:28
    111| 
    112|     const updated = mockDocs["lead-agent-01"];
    113|     expect(updated.status).toBe("confirmed");

 Test Files  1 failed (1)
      Tests  1 failed | 5 passed (6)
```

### 3.5. 코드 복구 후 정상 통과 출력
```
 ✓ server/agentIntake.test.ts (5 tests) 52ms
 ✓ server/agentIntake.confirm.test.ts (6 tests) 6ms

 Test Files  2 passed (2)
      Tests  11 passed (11)
```

---

## 4. 최종 검증 (`verify`)

### 4.1. 명령 실행
```bash
node scripts/check-artifacts.mjs M53-B && npm run harness
```

### 4.2. 실행 결과 출력 (Exit Code 0)
```
✅ [check-artifacts] Batch M53-B: PASS (files, grep, wired, absent, maxLines, minCount verified)

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs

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
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)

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
📊  검증 결과: 총 21개 게이트 중 21개 통과 / 0개 실패 (소요 시간: 50.13초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
