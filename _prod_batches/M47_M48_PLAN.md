# M47~M48 — 잔여 정정(M36·M37·M38·테스트) + 서버 아키텍처·쿼리 최적화

> 실행 순서: **COMBINED_M39_M46 완료·검수 후** M47 → M48. 재해석 금지, 배치별 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지. 8개 로케일 실번역.
> 근거: `READINESS_AUDIT_20260904.md` §M36·M37·M38, `CODE_AUDIT_20260904.md` 테스트 절, 그리고 아래 "아키텍처 사실"(2026-09-04 클로드 확인).

## 아키텍처 사실 (현재 상태)
- 서버: Express + tRPC(라우터 34개, 프로시저 302개) → Vercel 서버리스 함수 1개(`dist/server/index.js` 478KB). `vercel.json`에 `regions`·`functions.maxDuration/memory` 지정 없음 → 기본 리전(미국 iad1)에서 Firestore(서울/아시아 추정)로 매 요청 왕복.
- **서버 캐시 0**: `db/catalog.ts:66-70` `fetchCatalogProducts`가 호출마다 `products`·`productRentalPlans`·`productPositions` 3컬렉션 전량 read. 홈 진입마다, 관리자 저장마다 반복. Redis(Upstash)는 레이트리밋에만 사용.
- **클라 캐시 기본값**: `client/src/main.tsx:15` `new QueryClient()` 기본(`staleTime: 0`) → 창 포커스·마운트마다 재요청. 일부 컴포넌트만 개별 `staleTime`.
- 응답 압축·`Cache-Control`·ETag 없음(`_core/app.ts`). 공개 읽기(카탈로그·시스템설정·법적문서)도 매번 함수 실행.
- 두 앱 `users` 컬렉션 공유하나 role 어휘가 다름(`user|agent|manager|admin` vs `pending…super_admin`), 문서 ID 규칙 충돌은 M35c에서 정리.
- 컬렉션 87개. 상태 머신 `_core/stateMachine.ts`는 死코드, `leadStage`는 자유 문자열, 리드 화면 3개(인박스·칸반·파트너 리드)가 각자 다른 쿼리.

---

## M47 — M36·M37·M38 잔여 + 테스트 정직화
1. **role 어휘 통일(M36)**: `shared/roles.ts`(customer-home) 하나를 partners가 `../customer-home/shared/roles.ts`로 import(빌드 경로 확인, 안 되면 `partners-recruiting/shared/roles.ts`에 복사 + `check-rules`식 동일성 테스트). partners `server/db/core.ts:6` `user|agent|manager|admin` → 공용 enum, 라운드로빈 `where("role","in",[...])`에 `president`·`developer` 포함. 마이그레이션 스크립트 `scripts/migrate-user-roles.mjs`(dry-run 기본, `admin`→`super_admin`, `user`→`pending`).
2. **상태 머신 부활(M36)**: `_core/stateMachine.ts` 삭제 → `shared/leadStage.ts`에 13종 enum + 허용 전이표. `db/timeline.ts:46`·`db/metrics.ts:56-66`·`leadInbox`·`crm`의 stage 쓰기 전부 `assertTransition(from,to)` 경유. 없는 상태(`contract_ready`·`contact_attempt`·`lead_received`·`cancelled`) 정리(enum에 넣거나 코드 제거, 결정은 실데이터 `distinct leadStage` 조회 결과로 — 스크립트 출력 REPORT).
3. **리드 화면 데이터 소스 통합(M36)**: `AdminInbox`·`AdminKanbanCRM`·`AdminPartnerLeads`가 `leadInbox.list`(델타 폴링) 하나를 공유하도록 `hooks/useLeadInbox.ts`로 수렴. 파트너 리드는 같은 훅에 `source: "partner"` 필터. 나머지 두 쿼리(`adminOps.consultationRequests`, `partnerAdmin.leads`)는 UI 호출 제거(라우터는 남기고 주석).
4. **MFA 공통단(M37)**: `_core/trpc.ts` MFA 검사를 `firebaseAuthedProcedure` 미들웨어로 올리고, `manager` 이상 역할은 `mfaEnabled` **강제**(미설정 시 `FORBIDDEN` + 설정 유도 코드 `MFA_SETUP_REQUIRED`). OWNER 자동 승격(`trpc.ts:44-62`)은 승격 시 감사로그 + 첫 로그인에 MFA 설정 강제. 레거시 쿠키 `adminProcedure`(`trpc.ts:168-185`) 삭제, 사용처 `firebaseAdminProcedure`로.
5. **파트너 토큰 폐기(M37)**: `db/partnerPortal.ts` 토큰 페이로드에 `jti` 추가, `partnerPortalTokens/{jti}` 저장, 검증 시 존재·`revokedAt` 확인. 관리자 `partnerAdmin.revokePortalToken`(managerProcedure, 감사로그). 계약 해지 시 자동 폐기 훅.
6. **관리자 톤(M38)**: 관리자 CSS/TSX의 `ChosunGu`·`serif` 헤딩 → `--font-sans` 통일(관리자는 세리프 없음), 9~10px 배지 → 11px, off-brand 색 리터럴 상위 10파일(`SystemStatusWidget` 31, `AdminLegalDocs` 30, `AdminReports` 29, `AdminInbox` 27, `SystemConfigForm` 27, `AgentPerformanceTable` 24, `PartnerLeaderboard` 23, `SettlementBoard` 20, `MetricCard` 19, `FunnelChart` 17)를 관리자 토큰(`--admin-bg/--admin-card/--admin-accent`, `AdminShell.css`에 정의)으로. `minFontGuard.allow.json`에서 해당 파일 제거. 고객 CTA 클래스 27종 → `client/src/components/home/ui/PrimaryCta.tsx` 1개로 통합(쇼룸 내 CTA 전수 치환, 클래스 수 REPORT 전후).
7. **테스트 정직화**: `scripts/harness/03-lifecycle-simulation.ts:9-21,73-88`·`02-business-guard.ts:42-52`의 소스 문자열 검사를 **실제 함수 호출**로 교체(Firestore mock으로 `consultationLocks` 동시 acquire → 1 성공, 15분 stale 해제, 강제 해제 감사로그 write 호출 검증, RBAC은 실제 `trpc` 미들웨어 호출로 4역할×3프로시저 매트릭스). `partner.portal.isolation.test.ts` mock에 실데이터 3건 넣어 필터링 검증. `PrivacyConsentDialog.test.tsx` 동의 미체크 → 제출 차단 단언. `firebase.*.test.ts` 3종은 env 없으면 **skip 표시를 하네스 출력에 노출**(조용한 통과 금지). 테스트 없는 핵심 모듈 중 금전·PII 10개 우선 추가: `satisfaction`, `partnerLeads`, `partnerMessaging`, `legalDocs`, `featureFlags`, `timeline`, `crmDispatcher`, `partnerBankAccounts`(암복호화 왕복), `intakePackets`(병합 우선순위), `counters`.
**owns**: `customer-home/shared/{roles,leadStage}.ts`, `customer-home/server/**`, `customer-home/scripts/{migrate-user-roles.mjs,harness/**}`, `customer-home/client/src/components/admin/**`, `customer-home/client/src/pages/Admin*.{tsx,css}`, `customer-home/client/src/hooks/useLeadInbox.ts`, `customer-home/client/src/components/home/**`(CTA 치환만), `customer-home/client/src/components/home/ui/PrimaryCta.tsx`, `customer-home/client/src/lib/minFontGuard.allow.json`, `customer-home/client/src/locales/*.json`, `partners-recruiting/server/**`, `partners-recruiting/shared/**`, `partners-recruiting/client/src/components/PrivacyConsentDialog.test.tsx`, `_prod_batches/M47/**`
**verify**: `cd customer-home && node scripts/migrate-user-roles.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M47 && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build`

## M48 — 서버 아키텍처·쿼리 최적화
1. **리전**: `customer-home/vercel.json`에 `"regions": ["icn1"]`(서울). Firestore 리전은 사장님이 콘솔에서 확인해 REPORT에 적는다(코드로 알 수 없음). `functions` 항목에 `maxDuration: 30`, `memory: 1024` 명시.
2. **카탈로그 서버 캐시**: `db/catalog.ts fetchCatalogProducts`에 Redis 캐시(`catalog:v{version}`, TTL 300초) + 메모리 1차 캐시(인스턴스 내 60초). 무효화: `products.upsert/reorder/delete`·가격표 저장·씬 저장 시 `catalog:*` 삭제(`db/catalogMutations.ts`에 `invalidateCatalogCache()` 1곳). Redis 없으면(개발) 메모리 캐시만. 테스트: 두 번째 호출이 Firestore를 안 부르는지(mock 카운트).
3. **공개 읽기 캐시 헤더**: tRPC 응답 미들웨어 — `products.published`·`systemConfigs.public`·`legal.get`·`featureFlags.publicFlags`·`pricingRules.get`(public)에는 `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`(Vercel CDN이 함수 실행을 흡수). 인증 프로시저는 `no-store`. 테스트: 헤더 존재 2케이스.
4. **클라 QueryClient 기본값**: `main.tsx:15` `new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, gcTime: 5*60_000, refetchOnWindowFocus: false, retry: 1 } } })`. 실시간이 필요한 곳(인박스 델타·포털 메시지)만 개별 `staleTime: 0`으로 명시. tRPC 클라이언트 `httpBatchLink` 사용 여부 확인 후 미사용이면 전환(홈 6요청 → 1~2요청).
5. **압축·ETag**: Express에 `compression`(이미 Vercel이 gzip/br을 하므로 **정적은 제외**, JSON 응답만) — Vercel 함수 응답이 자동 압축되는지 먼저 확인(`curl -H "Accept-Encoding: br" -I`), 자동이면 건너뛰고 REPORT에 근거.
6. **집계 사전계산**: 대시보드·파트너 분석·특판 통계는 실시간 풀스캔 대신 **일별 집계 문서**(`dailyStats/{yyyy-mm-dd}`)를 크론(`/api/cron/aggregate-daily`, M44 크론 인프라 재사용)이 KST 00:10에 채우고, 화면은 집계 문서만 읽는다. 오늘 분은 `count()` 쿼리로 보정. 대상: `partnerAnalytics.getPartnerAdvancedAnalytics`, `specialCodeStats`, `metrics`(일일 지표), `catalogStats`.
7. **콜드 스타트**: `dist/server/index.js` 478KB — 서버 진입에서 `sharp`·`@aws-sdk` 등 무거운 모듈을 **사용 라우트에서만 동적 import**(`adminAssets`·업로드·R2). 번들 크기 전후 REPORT.
8. **인덱스·비용 가드**: `scripts/harness/check-indexes.mjs`는 유지, 추가로 `scripts/harness/check-unbounded-queries.mjs` — `server/**`에서 `.get()` 앞에 `.limit(` 또는 `.count()`가 없는 컬렉션 쿼리를 나열, 허용 목록(`allowUnbounded.json`: 소형 고정 컬렉션 `systemConfigs`·`featureFlags`·`legalDocs` 등) 밖이면 FAIL. 하네스 게이트 등록(21번째).
**owns**: `customer-home/vercel.json`, `customer-home/server/**`, `customer-home/client/src/main.tsx`, `customer-home/client/src/lib/trpc.ts`, `customer-home/scripts/harness/**`, `customer-home/package.json`, `customer-home/package-lock.json`, `_prod_batches/M48/**`
**verify**: `cd customer-home && node scripts/harness/check-unbounded-queries.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M48 && npm run harness`
