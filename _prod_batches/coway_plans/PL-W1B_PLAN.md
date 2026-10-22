---
intent: PL-W1B — 권한·오류 노출·캘린더(마스터 플랜 v2 AS[A3·A5·A7] + A4). 팀장이 추천 분쟁을 임의 코드로 해결하고 본사 대사 행을 덮어쓰며, 오류 응답에 내부 원문·환경변수 이름이 나가고, 본사 리포트 다운로드가 MFA 를 안 보고, MFA 응답 본문에 세션 토큰이 실리며, 본사 리포트가 암호문을 출력하고, 캘린더 피드 토큰이 폐기·퇴사를 모른다.
risk: high
owns:
  - customer-home/server/routers/partnerSettlementRouter.ts
  - customer-home/server/routers/partnerSettlementRouter.test.ts
  - customer-home/server/db/attributionResolve.ts
  - customer-home/server/db/attributionResolve.test.ts
  - customer-home/server/partnerReferrals.test.ts
  - customer-home/server/auditCoverage.test.ts
  - customer-home/server/_core/errorFormat.ts
  - customer-home/server/_core/errorFormat.test.ts
  - partners-recruiting/server/_core/errorFormat.ts
  - partners-recruiting/server/_core/errorFormat.test.ts
  - customer-home/server/_core/app.ts
  - customer-home/server/app.factory.test.ts
  - customer-home/server/_core/cronRoutes.ts
  - customer-home/server/_core/hqReportRoute.ts
  - customer-home/server/cronRoutes.test.ts
  - customer-home/server/routers/securityMfa.ts
  - customer-home/server/mfa.router.test.ts
  - customer-home/server/routers/hqReportExport.ts
  - customer-home/server/hqReportExport.test.ts
  - customer-home/client/src/components/admin/HqReportExportButton.tsx
  - customer-home/server/_core/calendarFeedRoute.ts
  - customer-home/server/db/icsEscape.ts
  - customer-home/server/db/appointments.ts
  - customer-home/server/db/calendarTokenPolicy.ts
  - customer-home/server/calendarFeed.test.ts
  - customer-home/server/calendarToken.test.ts
  - customer-home/server/appointments.test.ts
  - _prod_batches/REPORT_PL-W1B.md
owns_source: 클로드가 10-22 서브에이전트 조사(파일:줄)로 확인 — partnerSettlementRouter.ts resolveDispute :96-105(managerProcedure)·matchHq :133-170(managerProcedure, rows 상한 없음)·confirmHq :172-183(이미 presidentProcedure); attributionResolve.ts monkey-patch :24-26, 분쟁 필드 firstCode/lastCode/status(partnerReferrals.ts:191); 두 앱 errorFormat.ts 바이트 동일(34줄, BAD_REQUEST+zod 만 일반화); app.ts:132-136 503 CONFIG 본문에 configError 원문, ICS 핸들러 app.ts:153-177; cronRoutes.ts:166-199 hq-report 는 resolveFirebaseUser(Bearer)만; securityMfa.ts:85·109 응답 sessionToken(클라이언트 사용처 0건); hqReportExport.ts:123-124 복호화 없음; appointments.ts:176-197 generateIcsFeed 이름 미이스케이프, 전화는 이미 maskPhoneNumber(:146, calendarFeed.test.ts:116-135); calendarTokenPolicy.ts:14-80 3분할 토큰. 시험 영향: partnerReferrals.test.ts:109-128(monkey-patch 의존 — 필수 수정), cronRoutes.test.ts:221-250, mfa.router.test.ts:131, app.factory.test.ts:73-101, calendarFeed.test.ts:71-74. 줄 수 app.ts 198·cronRoutes.ts 199·appointments.ts 197·partnerSettlementRouter.ts 197 → 새 로직은 새 파일(hqReportRoute.ts·calendarFeedRoute.ts·icsEscape.ts)로. 클라이언트 HqReportExportButton.tsx:139 는 `<a href>` 이동. admin-qa(destructive-partnerApi.mjs:148-193)는 president 계정·first/last 코드·`2026-0N` 형식이라 새 검증을 통과(owns 아님). 레인에서 디스패치 직전 `grep -rln "resolveDispute\|matchHq\|confirmHq\|formatTrpcError\|hq-report\|calendar.ics\|issueCalendarToken\|sessionToken" customer-home partners-recruiting` 로 재확인.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과(facts)에 의존하는 게이트 6개만 건너뛰는 확립된 레인 모드다(레인은 관리자 QA 실주행을 하지 않는다). 그 6개는 묶음 배포 때 클로드가 실주행 후 환경변수 없는 전체 하네스로 확인한다. 나머지 게이트는 전부 exit 0.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm run check && npm run harness && npm test && cd ../customer-home && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/routers/partnerSettlementRouter.ts server/db/attributionResolve.ts server/_core/app.ts server/_core/cronRoutes.ts server/_core/hqReportRoute.ts server/_core/calendarFeedRoute.ts server/db/appointments.ts server/db/calendarTokenPolicy.ts server/routers/securityMfa.ts server/routers/hqReportExport.ts
attempt: 1
open:
  - none
---

# PL-W1B — 권한·오류 노출·캘린더

## 공통 규칙 (그대로 지킨다)
1. 재해석 금지. 선택지는 '결정'에 확정.
2. owns 밖 수정 금지(admin-qa·locales·DS 원장 포함). 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만.
3. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에), 그다음 구현.
4. 200줄 한도: 위 owns_source 의 파일은 이미 한도 근처 — 로직은 새 파일로 떼고 기존 파일에서는 호출만.
5. 두 앱 errorFormat.ts 는 **바이트 동일하게** 유지(같은 내용으로 둘 다 수정, 마지막에 `cmp` 출력을 REPORT 에).
6. 커밋은 항목 1~5 각각 독립(`fix(coway): PL-W1B-<번호> …`), 마지막 REPORT. REPORT 에 verify 출력 원문 끝 30줄·시험 FAIL→PASS 출력·항목별 판정.

## 결정 (클로드 확정)
- 분쟁 해결: resolveDispute·matchHq 를 `presidentProcedure` 로(화면 목록 listDisputes 는 이미 대표 전용이라 팀장 업무 변화 없음). confirmHq 는 이미 대표 전용 — 형식 검증만.
- 분쟁 해결 감사: resolveDispute 라우터의 **트랜잭션 밖 createAuditLog(partnerSettlementRouter.ts:99-103)를 제거**한다 — 트랜잭션 안 WORM 감사(attributionResolve.ts:89-100)만 남긴다(밖 기록이 실패하면 분쟁은 해결됐는데 응답은 실패하고 재시도는 status≠open 으로 거절되는 반쪽 상태가 된다). `auditCoverage.test.ts`(owns 포함)가 라우터 원문에서 이 호출을 요구하면 그 시험의 기대를 "트랜잭션 안 감사(attributionResolve.ts)"로 옮긴다.
- 오류 문구: **자동으로 감싸진 예외만 일반화**한다. 판정 = `code === "INTERNAL_SERVER_ERROR"` 이고 `error.cause` 가 TRPCError 가 아닌 Error 이며 `error.message === error.cause.message` **그리고** `error.stack === error.cause.stack`(tRPC 11.18 getTRPCErrorFromUnknown 이 일반 예외를 감쌀 때의 모양 — `new TRPCError({code:"INTERNAL_SERVER_ERROR", cause:new Error("X")})` 처럼 코드가 일부러 cause 를 붙인 경우는 stack 이 달라 제외된다. 클로드 확인 근거: codex 계약 검수가 TRPCError.ts:43-60,76-85 를 확인). 이때 message 를 "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." 로, data.stack 제거. 코드가 일부러 던진 `new TRPCError({code:"INTERNAL_SERVER_ERROR", message:"…"})`(cause 없음 — 한국어 안내문 17곳)는 **그대로 둔다**. 개발 모드(NODE_ENV !== "production") 동작은 기존 그대로. 다른 코드(NOT_FOUND 등)는 불변.
- 503 CONFIG: 응답 본문 `{ error: "CONFIG" }` 만(message 제거). 서버 로그·health 는 그대로.
- 본사 리포트 다운로드: 지금은 `<a href>` 이동이라 Bearer 헤더가 안 실린다 — 쿠키 세션 기반 `sdk.authenticateRequest(req)`(sdk.ts:116-168, mfaVerified 계산 포함)로 인증을 바꾸고 role president/super_admin + `mfaVerified === true` 를 요구한다. 10분 1회용 토큰 동작 유지. 핸들러는 새 파일 `_core/hqReportRoute.ts` 로 옮기고 cronRoutes.ts 는 등록만. 클라이언트 버튼은 `<a href>` 그대로 두되 쿠키가 실리도록 같은 출처 이동임을 확인(필요하면 `rel` 만 조정 — 동작 변경 금지).
- MFA 응답: enroll.confirm·challenge.verify 응답 본문에서 sessionToken 제거, 쿠키 세팅은 유지.
- 본사 리포트 이름·전화: `decryptLeadField(value, false)` 로 복호화, 결과가 여전히 `enc:` 로 시작하거나 실패하면 셀에 "확인 불가"(전체 내보내기는 계속).
- 캘린더 토큰: 새 형식 4분할 `subjectB64.expiresAt.sv.sig`(subjectB64 = subject 의 **base64url 인코딩** — openId·지점 id 에 `.` 이 들어가도 분할이 깨지지 않게, sig = HMAC(secret, `${subjectB64}:${expiresAt}:${sv}`)). subject 는 담당자 openId, 대표 전체 피드는 `all~<발급자 openId>`. 매 요청: 대상 사용자(전체 피드는 발급자) 조회 → 없음·역할 resigned/revoked·`sessionVersion !== sv` 면 401. 전체 피드는 발급자가 president/super_admin 이어야 한다. **구형 3분할 토큰은 고정 컷오프 `2026-11-30T00:00:00+09:00` 전까지만** 기존 검증(서명 + 토큰 자체 만료시각)으로 허용, 이후 401 — 구형 토큰 최대 수명이 720시간(calendarTokenPolicy.ts:9)이라 배포 예정(10월 말)+30일 뒤로 잡았다. 컷오프 상수는 calendarFeedRoute.ts 상단. 이름은 RFC 5545 이스케이프(역슬래시·세미콜론·쉼표·개행 → `\\` `\;` `\,` `\n`, CR 제거) — 새 파일 `db/icsEscape.ts`, appointments.ts 는 호출만. ICS 핸들러는 새 파일 `_core/calendarFeedRoute.ts` 로 옮기고 app.ts 는 등록만.

## 할 일과 시험 (각 항목 실패하는 시험 먼저)
1. **분쟁·대사 권한**(partnerSettlementRouter.ts·attributionResolve.ts): resolveDispute·matchHq presidentProcedure, resolveDispute 는 분쟁 문서 status==='open' 아니면 거부·resolvedCode ∈ {firstCode, lastCode} 아니면 BAD_REQUEST, matchHq·confirmHq yearMonth `^\d{4}-(0[1-9]|1[0-2])$`, matchHq rows `.max(500)`, attributionResolve.ts:24-26 monkey-patch 제거. 시험 — manager 가 resolveDispute·matchHq → FORBIDDEN·쓰기 0 / resolved 문서 재해결 → 거부·쓰기 0 / resolvedCode "OTHER" → BAD_REQUEST / yearMonth "2026-13"·"2026-1"·"2026/08"·"" → BAD_REQUEST / rows 501 → BAD_REQUEST, 500 → 통과. `partnerReferrals.test.ts:109-128` 의 분쟁 문서 목에 get(firstCode/lastCode/status:"open")을 주도록 고친다.
2. **오류 노출**(두 앱 errorFormat.ts·app.ts): 시험(두 앱 같은 케이스) — 일반 Error("9 FAILED_PRECONDITION: The query requires an index. https://console.firebase.google.com/...") 를 던지는 프로시저 → 운영 모드 응답 message 에 'FAILED_PRECONDITION'·'https://'·'index' 0, stack 없음 / `new TRPCError({code:"INTERNAL_SERVER_ERROR", message:"예약 겹침 검사 상한"})` → 원문 유지 / `new TRPCError({code:"INTERNAL_SERVER_ERROR", message:"명시 안내", cause:new Error("내부")})` → "명시 안내" 유지 / NOT_FOUND 원문 유지(기존 시험) / 개발 모드 → 원문. 503 CONFIG — configError 있을 때 응답 본문에 'JWT_SECRET' 0, `error:"CONFIG"` 유지.
3. **본사 리포트 다운로드 MFA**(hqReportRoute.ts·cronRoutes.ts): 시험 — 쿠키 세션 없음 → 401 / 대표인데 mfaVerified false(12시간 초과 포함) → 403 / 다른 openId 세션 → 403 / 정상 → 200 + 토큰 1회 소거 유지 / 같은 토큰 2회째 → 404(기존 동작 — cronRoutes.ts:182-184, cronRoutes.test.ts:246-249). `cronRoutes.test.ts:221-250` 은 새 인증 목에 맞게 고친다.
4. **MFA 응답·리포트 복호화**(securityMfa.ts·hqReportExport.ts): 시험 — enroll.confirm·challenge.verify 응답에 sessionToken 키 없음·Set-Cookie 있음(`mfa.router.test.ts:131` 단언 교체) / 리포트 픽스처 name·phone 을 `enc:v1:` 암호문으로 → 평문 출력, 손상된 암호문 → "확인 불가", 나머지 행 정상.
5. **캘린더 피드**(calendarFeedRoute.ts·icsEscape.ts·appointments.ts·calendarTokenPolicy.ts·app.ts): 시험 — 신형 토큰 정상 → 200 / sv 불일치(강제 로그아웃 후) → 401 / 사용자 삭제·resigned → 401 / sig 변조 → 401 / 전체 피드 발급자가 president 아님 → 401 / 구형 3분할 토큰: 컷오프 전(가짜 시각) 200·후 401 / subject 에 `.` 이 든 openId(`agent.kim`)와 `all~pres.ident` 발급→검증 왕복 200 / 이름 "홍\r\n길동;,\\" → 이스케이프된 SUMMARY·DESCRIPTION / 전화 마스킹 기존 단언 유지. 발급 쪽(issueCalendarToken)이 신형을 내는지(`calendarToken.test.ts` — `startsWith("user-branch1.")` 유지 확인).

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: 한국어 안내문을 던지는 17곳의 코드·문구 변경, confirmHq 의 권한 변경, admin-qa·locales·DS 원장 수정, 클라이언트 다운로드 흐름의 동작 변경, 캘린더 발급 화면(AppointmentCalendar.tsx) 수정, push.
- 해도 된다: 새 파일 분리(hqReportRoute.ts·calendarFeedRoute.ts·icsEscape.ts), owns 시험의 기존 단언을 새 정책에 맞게 수정(REPORT 에 이유), sdk.authenticateRequest 재사용.
