# M34 — 코웨이 보안 구멍 봉쇄 (2026-09-04 실측 기준, 배치 M34a~M34g)

> 이 파일 하나만 붙여넣는다. 순서: **M34a → M34b → M34c → M34d → M34e → M34f → M34g**. 각 배치 독립 커밋. 끝나면 멈춘다(push 금지).
> 판정 기준은 `customer-home/.agents/rules/common-security.md`(전사 공통 보안 규칙). REPORT에는 **"깨뜨려서 확인"** 결과를 붙인다: 인증 없이 호출 → 401/403 실제 응답 JSON, 서명 틀린 토큰 → 거부 응답. 값 없는 "확인했다"는 허위로 간주한다.

## 공통 규칙
- `git status --short`에 미커밋 변경이 있어도 **되돌리지 마라**(`git checkout -- .`·`git stash`·`git restore` 금지). 이번 아침 M33 실행 중 클로드가 작업 트리에 넣어둔 `customer-home/AGENTS.md`·`partners-recruiting/AGENTS.md` 변경이 사라졋다. owns 밖 파일은 손대지 않는 것이지 원복하는 것이 아니다.
- 커밋은 `git add -- <owns 경로>`. verify 전부 `&&`, 하나라도 exit≠0이면 커밋 금지. 하네스 16게이트 정상(M34a에서 17로 늘어난다).
- `ARTIFACTS.json` 수정 금지. 8개 로케일 문구 변경 시 실번역. 세컨드브레인 접근 금지.
- 각 배치 `_prod_batches/<ID>/REPORT.md` + `PROGRESS_ADMIN_2.md` 한 줄.

## 실측 사실 (클로드, 2026-09-04 08:50, 코드 직접 확인)
1. **IDOR(타인 상담 데이터 열람·변조)**: `consultationId`(Firestore 자동 ID)만 알면 되는 `publicProcedure`가 있다. `server/routers/intake.ts:35 getPacket`(계약자 인테이크 전체) `:45 updatePacket`(변조) `:61 storeSensitive`(민감정보 저장), `portalMessages.ts:11 send` `:26 list`(상담 대화 전문) `:32 markRead`, `adminQuotes.ts:41 getLatest`(견적 문서 통째로 spread), `appointments.ts:87 getLatestEstimate` `:94 submitSatisfaction` `:113 getSatisfaction`. 반면 `consultationPortal.ts`는 `token`(portalToken, 24~48자)으로 조회하고 `db/crm.ts:59 getConsultationRequestByPortalToken`이 이미 있다 → 같은 방식으로 통일하면 된다.
2. **파트너 포털 HMAC 시크릿 폴백**: `server/db/partnerPortal.ts:5` `PORTAL_SECRET = env.PARTNER_PORTAL_SECRET || env.JWT_SECRET || "coway-partner-portal-secret-key-32b"`. 토큰 페이로드의 partnerId를 그대로 신뢰(`partnerPortal.ts:52,67,87,105`) → 시크릿이 폴백이면 임의 파트너 사칭.
3. **fail-closed 대상 2개뿐**: `server/_core/env.ts` 프로덕션 검사는 JWT_SECRET(32자)·FIREBASE_SERVICE_ACCOUNT_JSON만. PARTNER_PORTAL_SECRET·SENSITIVE_ENVELOPE_KEY·UPSTASH_REDIS_REST_URL/TOKEN은 검사 없음.
4. **레이트리밋**: `server/rateLimit.ts` Redis 없으면 인메모리 Map(서버리스에서 무력). 프로덕션 `/api/health`가 `redis: missing`, `rateLimitBackend: memory`를 그대로 보여준다.
5. **partners-recruiting**: `vercel.json`에 `headers` 블록 없음(보안 헤더 0), `api/index.ts:8`·`server/_core/index.ts:35` `express.json({limit:"50mb"})`.
6. **감사로그 미기록**: `partnerSettlementRouter.ts`(정산 close/confirm/markPaid/updateTiers) 0건, `pricingRules.ts`(가격표 save/import/applyScheduled) 0건, `intake.ts:98 updateHqStage` 0건. `createAuditLog`는 다른 11개 라우터에서 쓰고 있다.
7. **`/api/health` 무인증 구성 노출**: `server/_core/health.ts:51-64`가 r2/redis/sensitiveEnvelope/csp/bodyLimit 상태를 누구에게나 준다.
8. **CSP Report-Only + `script-src 'unsafe-inline'`**: `server/_core/app.ts:56-64`(helmet) + `customer-home/vercel.json`. 실효 XSS 차단 없음.
9. **MFA 면제**: `server/_core/trpc.ts:109-111` developer·super_admin은 mfaEnabled여도 통과.
10. **업로드 매직바이트 미검증**: `adminAssets.ts:11-33`(mimeType enum·8MB만), `partnerAdmin.ts:119 uploadImage`(5MB, fileName 정규식 없음).
11. **`partnerPortal.ts:31 issueToken`이 agentProcedure**: 상담원 누구나 임의 partnerId로 30일 포털 토큰 발급.
12. **`ProductJsonLd.tsx:44`** `dangerouslySetInnerHTML`에 `JSON.stringify` 결과를 `</script>` 이스케이프 없이 삽입.
13. `npm audit`: customer-home critical 1·high 1·moderate 14, partners critical 1·high 1·moderate 11.
14. 정상 확인된 것(건드리지 않는다): `firestore.rules` deny-all, 클라이언트 Firestore SDK 미사용, 모든 뮤테이션 zod, 쿠키 httpOnly/secure, OAuth state nonce, 허니팟+전화 rateGuard, `miniMarkdown` 이스케이프, 소스 내 다른 하드코딩 키 없음.

---

## M34a — 무인증 프로시저 스캐너 게이트 + IDOR 봉쇄 (사실 1·11)
**할 일**
1. `customer-home/scripts/harness/public-procedures.json` 신설: **의도된** publicProcedure 목록을 `라우터.프로시저` 형식으로 고정. 초기값(클로드 확정, 이 밖은 전부 위반): `consultations.create`, `consultationPortal.get`, `consultationPortal.recordEvent`, `consultationPortal.reschedule`, `sharePlan.create`, `sharePlan.resolve`, `sharePlan.vote`, `sharePlan.getVotes`, `partnerPortal.summary`, `partnerPortal.inbox`, `partnerPortal.uploadDoc`, `partnerPortal.docs`, `pricingRules.validateSpecialCode`, `products.validateReferralCode`, `misc.logout`, `misc.markerClick`, `adminOps.createPrivacyRequest`, `intake.getPacket`, `intake.updatePacket`, `intake.storeSensitive`, `portalMessages.send`, `portalMessages.list`, `portalMessages.markRead`, `adminQuotes.getLatest`, `appointments.getLatestEstimate`, `appointments.submitSatisfaction`, `appointments.getSatisfaction`, 그리고 products·catalog·systemConfigs·legal·featureFlags의 **읽기 전용 public query**(스캐너 첫 실행 출력으로 채우되, mutation은 위 목록 밖이면 전부 위반).
2. `customer-home/scripts/harness/scan-public-procedures.mjs`: `server/routers/*.ts`를 파싱해 `<name>: publicProcedure` 항목을 전부 추출, 목록 밖이면 exit 1 + 목록 출력. `scripts/harness.mjs`에 17번째 게이트 "공개 프로시저 허용목록"으로 등록.
3. **IDOR 봉쇄**: 사실 1의 9개 프로시저 입력을 `consultationId` → `portalToken: z.string().min(24).max(48)`으로 바꾸고, 핸들러 첫 줄에서 `getConsultationRequestByPortalToken(token)`으로 상담을 찾아(없거나 `portalExpiresAt` 지났으면 `NOT_FOUND`) 그 `id`를 사용한다. 클라이언트 호출부(`client/src/**`에서 `intake.`, `portalMessages.`, `adminQuotes.getLatest`, `appointments.getLatestEstimate|submitSatisfaction|getSatisfaction` 사용처)를 전수 grep해 portal 토큰을 넘기도록 수정. 상담원용 조회가 필요한 것(`adminQuotes.getLatest`를 관리자 화면에서 쓰는 경우)은 **별도 `agentProcedure` 프로시저**(`getLatestByConsultationId`)로 분리한다. 응답은 spread 금지, 화이트리스트 필드만.
4. `partnerPortal.issueToken`을 `managerProcedure`로 올리고 `createAuditLog` 기록.
5. 테스트 `server/idor.test.ts`: (a) 존재하는 consultationId를 `portalToken`으로 넘기면 NOT_FOUND, (b) 올바른 portalToken이면 성공, (c) 만료 토큰 NOT_FOUND, (d) agent 권한으로 issueToken 호출 → FORBIDDEN. 실제 tRPC caller로.
**owns**: `customer-home/scripts/harness/{scan-public-procedures.mjs,public-procedures.json}`, `customer-home/scripts/harness.mjs`, `customer-home/server/routers/{intake,portalMessages,adminQuotes,appointments,partnerPortal}.ts`, `customer-home/server/db/{intake,portalMessages,adminQuotes,appointments,crm}.ts`(조회 함수 추가만), `customer-home/server/idor.test.ts`, `customer-home/client/src/**`(위 프로시저 호출부만), `_prod_batches/M34a/**`
**verify**: `cd customer-home && node scripts/harness/scan-public-procedures.mjs && npm run check && npx vitest run && node scripts/check-artifacts.mjs M34a && npm run harness`

## M34b — 시크릿 fail-closed + 파트너 포털 시크릿 (사실 2·3)
**할 일**
1. `server/db/partnerPortal.ts:5` 폴백 제거: `PARTNER_PORTAL_SECRET` 없으면 모듈 로드 시 `throw`(프로덕션) / 개발에서는 `dev-only-` 접두 고정값 + 경고. JWT_SECRET 재사용도 제거(용도 분리).
2. `server/_core/env.ts` 프로덕션 필수 목록에 추가: `PARTNER_PORTAL_SECRET`(32자↑), `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`(둘 다), `SENSITIVE_ENVELOPE_KEY`(base64 32바이트). 누락 시 기동 실패 메시지에 변수명. **주의: 이 배치가 push되면 Vercel env에 값이 없으면 배포가 죽는다** → REPORT 맨 위에 "배포 전 Vercel env 4개 설정 필요"를 굵게 적고, `.env.example`에 4개 추가.
3. 기존 파트너 포털 토큰은 시크릿이 바뀌면 전부 무효가 된다 → `partnerPortal.summary/inbox/docs`에서 검증 실패 시 에러 메시지 "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요"(8개 로케일 키 `partnerPortal.linkExpired`).
4. `scripts/harness/secret-scan.mjs`: 소스(`server client shared scripts`, 테스트 제외)에서 `process\.env\.[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD)[A-Z_]*\s*\|\|\s*["']` 패턴(시크릿 폴백 리터럴)과 `AIza|sk_live|BEGIN PRIVATE|eyJ[A-Za-z0-9_-]{40,}` 리터럴을 잡아 exit 1. 하네스 18번째 게이트.
5. 테스트 `server/env.test.ts`: NODE_ENV=production + 변수 누락 → throw, 메시지에 변수명 포함.
**owns**: `customer-home/server/db/partnerPortal.ts`, `customer-home/server/_core/env.ts`, `customer-home/server/env.test.ts`, `customer-home/scripts/harness/secret-scan.mjs`, `customer-home/scripts/harness.mjs`, `customer-home/.env.example`, `customer-home/client/src/locales/*.json`, `customer-home/client/src/pages/PartnerPortal*.tsx`(에러 문구만), `_prod_batches/M34b/**`
**verify**: `cd customer-home && node scripts/harness/secret-scan.mjs && npm run check && npx vitest run && node scripts/check-artifacts.mjs M34b && npm run harness`

## M34c — 레이트리밋 실효화 + health 최소화 + body 한도 (사실 4·5·7)
**할 일**
1. `server/rateLimit.ts`: 프로덕션에서 Redis 미설정이면 **기동 실패**(M34b의 env 검사와 중복이지만 모듈 자체도 방어). 인메모리 폴백은 `NODE_ENV!=="production"`에서만.
2. `/api/health`: 무인증 응답은 `{ ok, service, timestamp }`만. 상세 `checks`는 `?verbose=1` + `x-health-token` 헤더가 `HEALTH_TOKEN` env와 상수시간 일치할 때만(없으면 상세 비활성). SystemStatusWidget(관리자 화면)이 상세를 쓰고 있으면 tRPC `systemConfigs.health`(managerProcedure)로 옮긴다.
3. partners-recruiting: `api/index.ts`·`server/_core/index.ts` `express.json` 한도 `1mb`(업로드 라우트가 있으면 그 라우트만 10mb). `vercel.json`에 customer-home과 동일한 `headers` 블록(HSTS·nosniff·X-Frame DENY·Referrer·Permissions·CSP Report-Only). 테스트 `server/bodyLimit.test.ts`(2MB 본문 → 413).
**owns**: `customer-home/server/rateLimit.ts`, `customer-home/server/_core/health.ts`, `customer-home/server/routers/systemConfigs.ts`, `customer-home/client/src/components/admin/SystemStatusWidget.tsx`, `customer-home/server/health.test.ts`, `partners-recruiting/api/index.ts`, `partners-recruiting/server/_core/index.ts`, `partners-recruiting/vercel.json`, `partners-recruiting/server/bodyLimit.test.ts`, `_prod_batches/M34c/**`
**verify**: `cd customer-home && npm run check && npx vitest run && node scripts/check-artifacts.mjs M34c && npm run harness && cd ../partners-recruiting && npm run check && npm test`

## M34d — 감사로그 공백 + MFA 면제 제거 (사실 6·9)
**할 일**
1. `partnerSettlementRouter.ts`의 close/confirm/markPaid/updateTiers, `pricingRules.ts`의 save/importPriceTables/applyScheduled, `intake.ts updateHqStage` 각 뮤테이션 끝에 `createAuditLog({ action, actorId, targetId, before, after })`. before/after는 금액·상태 필드만(PII 제외).
2. `trpc.ts:109-111` developer·super_admin MFA 면제 삭제. `MFA_ENFORCE`는 프로덕션에서 `"false"` 불가(env.ts 검사 추가).
3. 테스트 `server/auditCoverage.test.ts`: `server/routers/*.ts`를 읽어 `.mutation(`을 가진 프로시저 중 `createAuditLog`가 같은 파일에 없는 라우터를 나열, 허용 목록(`consultations.create`, `misc.*`, `sharePlan.*`, `consultationPortal.*`, `portalMessages.*`, `appointments.submitSatisfaction`, `intake.updatePacket|storeSensitive` — 고객 행동)에 없으면 실패.
**owns**: `customer-home/server/routers/{partnerSettlementRouter,pricingRules,intake}.ts`, `customer-home/server/_core/{trpc,env}.ts`, `customer-home/server/auditCoverage.test.ts`, `_prod_batches/M34d/**`
**verify**: `cd customer-home && npm run check && npx vitest run && node scripts/check-artifacts.mjs M34d && npm run harness`

## M34e — 업로드 매직바이트 + JSON-LD 이스케이프 (사실 10·12)
**할 일**
1. `shared/fileSignature.ts`: base64 앞 12바이트로 `image/png`(89 50 4E 47) `image/jpeg`(FF D8 FF) `image/webp`(RIFF....WEBP) `application/pdf`(%PDF) 판별. 선언 mimeType과 불일치면 `BAD_REQUEST`. `adminAssets.ts`·`partnerAdmin.ts uploadImage`·`partnerPortal.ts uploadDoc` 3곳 적용. `fileName`은 `/^[\w.-]{1,120}$/` + 확장자는 판별된 타입에서 서버가 정한다.
2. `client/src/components/ProductJsonLd.tsx:44`: `JSON.stringify(...).replace(/</g, "\\u003c")`.
3. 테스트 `shared/fileSignature.test.ts`(타입 4종 정·오 8케이스), `client/src/components/ProductJsonLd.test.tsx`(`</script>` 포함 상품명 → 출력에 `</script>` 없음).
**owns**: `customer-home/shared/fileSignature.ts`, `customer-home/shared/fileSignature.test.ts`, `customer-home/server/routers/{adminAssets,partnerAdmin,partnerPortal}.ts`, `customer-home/client/src/components/ProductJsonLd.tsx`, `customer-home/client/src/components/ProductJsonLd.test.tsx`, `_prod_batches/M34e/**`
**verify**: `cd customer-home && npm run check && npx vitest run && node scripts/check-artifacts.mjs M34e && npm run harness`

## M34f — CSP 강화 준비 (사실 8)
**할 일**
1. `script-src`에서 `'unsafe-inline'` 제거하고 인라인 스크립트를 전부 외부 파일 또는 nonce로. 현재 인라인이 있는 곳: `client/index.html`(있다면), `ProductJsonLd`(type=application/ld+json은 CSP script-src 대상이 아니므로 그대로 둠), GA/Sentry 로더. 서버(`app.ts` helmet)와 `vercel.json` 두 곳 값을 **한 상수**(`shared/csp.ts`)에서 생성해 `scripts/check-csp.mjs`가 두 값 동일성을 검사(이미 있는 스크립트 확장).
2. 여전히 **Report-Only 유지**. `report-uri`/`report-to`를 `/api/csp-report`(무인증 POST, 본문 16kb, 레이트리밋, `cspReports` 컬렉션에 7일 TTL 저장)로 받아 관리자 SystemStatusWidget에 최근 위반 수 표시. enforce 전환은 리포트 1주 확인 후 사장님 결정(별도 배치).
**owns**: `customer-home/shared/csp.ts`, `customer-home/server/_core/app.ts`, `customer-home/vercel.json`, `customer-home/scripts/check-csp.mjs`, `customer-home/server/csp.test.ts`, `customer-home/server/routers/systemConfigs.ts`, `customer-home/server/db/cspReports.ts`, `customer-home/client/index.html`, `customer-home/client/src/components/admin/SystemStatusWidget.tsx`, `_prod_batches/M34f/**`
**verify**: `cd customer-home && node scripts/check-csp.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M34f && npm run harness`

## M34g — 의존성 취약점 (사실 13)
**할 일**
1. 양쪽 앱 `npm audit --json` 출력 전문을 REPORT에. critical·high는 `npm audit fix`(non-breaking) → 남으면 해당 패키지 메이저 업그레이드 가능 여부를 `npm view` 로 확인해 **가능한 것만** 올리고, 불가능한 것은 패키지명·이유·대체안을 REPORT에(추측 금지).
2. `scripts/harness/audit-ratchet` baseline이 있으면 실제 값으로 낮춘다. 없으면 `npm audit --audit-level=high` exit 0을 하네스 게이트로 추가(customer-home 19번째).
**owns**: `customer-home/package.json`, `customer-home/package-lock.json`, `partners-recruiting/package.json`, `partners-recruiting/package-lock.json`, `customer-home/scripts/harness.mjs`, `_prod_batches/M34g/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build`

## 완료 후
`PROGRESS_ADMIN_2.md` 7줄, REPORT 7개. **push 금지**(M34b 때문에 Vercel env 4개를 먼저 넣어야 한다 — 클로드 검수 보고에 목록 포함). REPORT 각각에 `common-security.md` §10 표(항목→파일:행→PASS/FAIL/N/A)를 붙인다.
