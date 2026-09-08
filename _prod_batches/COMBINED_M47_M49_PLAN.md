# 통합 실행 플랜 3 — M47 → M48 → M49 (2026-09-05)

> **COMBINED_M39_M46(M39·M43·M44·M45·M46) 커밋이 전부 HEAD 이전에 있는지 `git log --oneline -8`로 확인 후 시작.** 없으면 멈추고 "선행 배치 미완"만 보고. 순서 고정: **M39b(0부) → M46b(0-2부) → M47 → M48 → M49 → M50(3부, 파일 하단)**. 배치별 독립 커밋, 하나가 verify를 통과하지 못하면 그 배치에서 멈춘다. 끝나면 멈춘다(push 금지).
> 공통: 재해석 금지, owns 밖 금지, 미커밋 변경 원복 금지(`git checkout -- .`·`stash`·`restore`), ARTIFACTS.json 수정 금지, 세컨드브레인 접근 금지, 8개 로케일 실번역, 375px 모바일 기준, REPORT는 명령 출력 원문. 각 배치 시작 시 해당 절을 다시 읽는다.
> **선행 env**: M44에서 넣은 `CRON_SECRET`이 로컬 `.env`에 있어야 M48 크론 집계 라우트 테스트가 돈다. M49 8항(원격 URL 토큰 제거·토큰 재발급)은 사장님 수행 — agy는 REPORT에 적기만 한다.
> 완료 후 `PROGRESS_ADMIN_2.md` 3줄, REPORT 3개, 마지막에 `git log --oneline -5`·customer-home 하네스 마지막 6줄·partners `npm test` 마지막 3줄·`npx gitleaks detect --source . --no-git --redact | tail -3`.

---

# [1부] M47 · M48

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


---

# [2부] M49

# M49 — 보안 검사 자동화(CI) + 자격증명 위생 (코웨이 저장소 전체)

> 사장님 지시(2026-09-04): "AI한테 보안 봐줘 맡기지 말고 자동화. gitleaks·npm audit·Semgrep/CodeQL을 CI에, 인증은 검증된 것, 키는 서버 env." 실행 순서: M47·M48과 무관하게 **언제든** 가능(`.github/**`·루트 설정만 건드림). 재해석 금지, 독립 커밋, push 금지.

## 현재 사실 (2026-09-04 클로드 확인)
- CI: `.github/workflows/{customer-home-ci,partners-recruiting-ci,firestore-backup}.yml` 존재. customer-home CI는 push·PR에서 `npm ci → npm audit --omit=dev --audit-level=high → check → test → build`. **gitleaks·Semgrep·CodeQL 없음.** 하네스(`npm run harness`, 20게이트)는 CI에서 돌지 않는다(로컬만).
- 로컬 시크릿 스캔은 자작 `scripts/harness/secret-scan.mjs`(92줄, 패턴 6개) — 커밋 이력은 보지 않는다.
- pre-commit 훅 없음(husky 미설치).
- 인증: 관리자 = Firebase Auth(검증된 IdP) + 서버 ID 토큰 검증 → 이미 "직접 짜지 않음" 원칙 충족. 고객·파트너 = 서버 HMAC 토큰(M34a·M35f 잠금). Supabase RLS는 M35e가 SQL 문서화, **콘솔 적용은 사장님 몫(미완)**.
- 키 위치: 클라이언트 번들에 서버 키 0건(M34 확인). `VITE_*`는 공개값만. R2·Firebase 서비스계정·Supabase service_role·JWT·HMAC 시크릿 전부 서버 env.
- **git 원격 URL에 GitHub 개인 액세스 토큰이 평문으로 박혀 있다**(`git remote get-url origin` → `https://x-access-token:ghp_…@github.com/...`). `_prod_batches/**`·커밋 이력에는 유출 0건(grep 확인). 로컬 `.git/config`에만 있으나, 이 토큰이 `git remote -v` 출력·에이전트 로그·스크린샷에 찍힐 위험이 상시 존재한다.

## 할 일
1. **gitleaks**: 루트 `.gitleaks.toml`(기본 규칙 + 우리 패턴: `PARTNER_PORTAL_SECRET=`, `x-access-token:`, `pub-[0-9a-f]{32}\.r2\.dev`는 공개값이라 allowlist). 워크플로 `security.yml`: `gitleaks/gitleaks-action@v2`로 **전체 이력 스캔**(`fetch-depth: 0`), PR·push·주 1회 스케줄. 로컬: `npx gitleaks protect --staged`를 pre-commit에.
2. **Semgrep**: `security.yml`에 `semgrep/semgrep-action`(무료 규칙셋 `p/typescript`, `p/nodejs`, `p/owasp-top-ten`, `p/react`) — 결과 SARIF 업로드. 우리 규칙 3개를 `.semgrep.yml`에 추가: `process.env.X || "리터럴"` 시크릿 폴백 금지, `z.any()` 금지(공개 라우터), `dangerouslySetInnerHTML` 사용 시 escape 함수 동반 필수.
3. **CodeQL**: `github/codeql-action`(javascript-typescript). **주의**: private 저장소는 GitHub Advanced Security 없이는 CodeQL이 실행되지 않는다 — 워크플로는 넣되 `continue-on-error: true`로 두고, 실행 불가 시 REPORT에 "private repo — CodeQL 미실행, Semgrep이 대체" 명시. 공개 전환/플랜 결정은 사장님.
4. **npm audit 강화**: 현재 CI의 `--omit=dev`는 유지(런타임 위험 기준), 별도 job으로 `npm audit --audit-level=critical`(dev 포함)을 **경고 job**(실패해도 머지 차단 안 함, 결과 코멘트). 로컬 하네스 audit 게이트의 네트워크 SKIP은 CI에서는 **FAIL로**(CI는 네트워크가 있어야 정상).
5. **하네스를 CI에**: customer-home CI에 `npm run harness` 단계 추가(현재 check/test/build만). Firestore 연결이 필요한 게이트가 있으면 CI용 mock env(`FIREBASE_SERVICE_ACCOUNT_JSON` 더미 + `NODE_ENV=test`)로 돌아가는지 확인, 안 되면 그 게이트만 `CI=true`에서 SKIP 표시(조용한 통과 금지).
6. **pre-commit**: `husky` + `lint-staged` 설치 — staged 파일에 `gitleaks protect --staged`, `node scripts/harness/secret-scan.mjs`, `tsc --noEmit`(변경 패키지만). 훅은 30초 이내여야 한다(느리면 개발자가 `--no-verify`를 습관화한다).
7. **브랜치 보호(설정, 사장님)**: GitHub → Settings → Branches → `main`에 "Require status checks"(customer-home-ci, partners-recruiting-ci, security) + "Require PR". 지금은 `git push origin main` 직접 push 구조라 **N2 push 플랜을 PR 기반으로 바꿀지** 결정 필요 — 권고: 당장은 직접 push 유지 + status check만 필수로(push 후 실패 시 알림).
8. **원격 URL 토큰 제거(사장님, 코드 아님)**: `git remote set-url origin https://github.com/eorldjq1019-glitch/coway.git` 후 Git Credential Manager(Windows 기본)로 로그인 1회. 기존 `ghp_…` 토큰은 GitHub → Settings → Developer settings → Tokens에서 **폐기·재발급**. agy가 push할 때도 Credential Manager를 쓰므로 동작에 영향 없음. 이 항목은 REPORT에 "사장님 수행 필요"로만 적고 agy는 건드리지 않는다.
9. **Dependabot**: `.github/dependabot.yml`(npm, 주 1회, customer-home·partners-recruiting 두 디렉터리, 보안 업데이트만 자동 PR).
10. 파트너스 CI에도 1·2·4 동일 적용.
**owns**: `.github/workflows/**`, `.github/dependabot.yml`, `.gitleaks.toml`, `.semgrep.yml`, `.husky/**`, `customer-home/package.json`, `customer-home/package-lock.json`, `partners-recruiting/package.json`, `partners-recruiting/package-lock.json`, `customer-home/scripts/harness.mjs`(CI에서 audit SKIP→FAIL 분기만), `_prod_batches/M49/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M49 && npm run harness`
> `status:` 정정(2026-09-05 17:10) — 원래 verify에 있던 `npx gitleaks detect …`는 **제거**. `npx gitleaks`는 npm 패키지가 아니라 설치 확인 프롬프트("Ok to proceed? (y)")에서 **무한 대기**한다. agy IDE 실행이 이 줄에서 4시간 멈춘 것으로 판단(하네스·check-artifacts는 로컬에서 PASS). gitleaks 검증은 CI(`security.yml`)가 맡고, 로컬에서는 `node customer-home/scripts/harness/secret-scan.mjs`만 돈다. **어떤 verify에도 대화형 프롬프트가 가능한 명령(`npx <미설치 패키지>`, `npm init`, `gh auth`)을 넣지 않는다 — `npx --yes`도 네트워크 대기가 있으므로 금지.**

## 이 플랜이 맡지 않는 것
- "인증/권한을 직접 짜지 말라"는 이미 충족(Firebase Auth). 고객·파트너 토큰은 세션이 아니라 링크 인증이라 Auth.js 대상이 아니다.
- Supabase RLS 적용은 M35e 문서대로 사장님 콘솔 작업.
- 코빌원(MY-DB·COBIL-admin)에 같은 CI를 붙이는 것은 코빌원 S1~S6 백로그에 항목으로 추가한다(이 플랜 완료 후 클로드가 기록).


---

# [0부 — M47보다 먼저] M39b: 쇼룸 푸터 복원 + 스냅 저항 (사장님 지시 2026-09-05)
> 사실: M39(4cef119)가 쇼룸 2·3단계에서 `SiteFooter`를 제거하고 헤더 메뉴 링크로 대체했다(`client/src/pages/Home.tsx:119`는 1단계에만 렌더, `:126` `<main class="hybrid-1an-tour">` 뒤에 푸터 없음). 전자상거래법 표시의무(상호·대표·주소·사업자번호·통신판매업신고·연락처)는 "쉽게 찾을 수 있는 위치"라 헤더 2단계 링크만으로는 약하다. 침범 원인(100vh 오차 스크롤)은 M39가 `100dvh`+`overscroll-behavior`로 잡았다.
1. 쇼룸 `<main>` 아래에 `SiteFooter`를 **스냅 섹션**으로 복원. 컨테이너를 `scroll-snap-type: y mandatory`, 쇼룸 뷰포트(100dvh)와 푸터 섹션 두 스냅 지점.
2. **저항**: 휠·터치 delta를 `overscrollAccumulator`로 누적해 **200(휠 약 2번, 터치 강한 스와이프 1번)** 을 넘을 때만 다음 스냅으로 이동. 첫 휠에서는 바닥에 닿는 짧은 바운스(translateY 8px, 120ms)만 준다. 400ms 안에 반대 방향 입력이 오면 누적 초기화. 코빌원 대시보드의 같은 규칙(임계 200)을 따른다.
3. **제스처 영역 한정(사장님 지시 2026-09-05)**: 씬 캔버스(도면·실사 뷰)는 위아래=줌·패닝, 좌우=씬 전환에 쓰이므로 캔버스 위 세로 입력은 **절대 푸터 스냅을 발동하지 않는다**. 푸터 이동 입력은 **하단 가전 바 영역 + 그 위 얇은 손잡이 띠(높이 20px, `.showroom-footer-handle`)**에서만 받는다. 손잡이 띠 오른쪽에 텍스트 버튼 `사업자 정보 ∨`(로케일 키 `showroom.footerHandle`, 8개 언어) — 클릭 시 저항 없이 푸터로 스크롤(키보드·스크린리더 경로). 푸터에서 위로는 푸터 어디서든 저항 200으로 복귀. 시트·모달이 열려 있으면 스냅 비활성.
4. 헤더의 약관·개인정보 링크는 유지(둘 다 접근 경로).
5. 테스트 `client/src/lib/snapResistance.test.ts`: 누적 150 → 이동 없음, 220 → 이동, 반대 방향 입력 후 초기화, 400ms 초과 후 초기화, **캔버스 영역 입력은 누적 0**(영역 판정 함수 `isFooterGestureZone(target)`). `cssClassGuard.test.ts`에 "쇼룸 main 뒤에 SiteFooter 렌더" 케이스.
**owns**: `customer-home/client/src/pages/Home.tsx`, `customer-home/client/src/components/home/1an/{HybridShowroom1An.tsx,HybridShowroom1An.css,ShowroomBottomApplianceBar.tsx,ShowroomBottomApplianceBar.css}`, `customer-home/client/src/locales/*.json`, `customer-home/client/src/lib/{snapResistance,snapResistance.test,cssClassGuard.test}.ts`, `_prod_batches/M39b/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M39b && npm run harness`
> 순서 정정: **M39b → M47 → M48 → M49**.


---

# [0-2부 — M39b 다음, M47 앞] M46b: M39~M46 검수 잔여 7건 (2026-09-05 검수)
> 순서 정정: **M39b → M46b → M47 → M48 → M49**. 재해석 금지, 독립 커밋, push 금지.
1. **계좌·서류 리밋을 서버리스에서 살아남게**: `server/routers/partnerPortal.ts:22-31`의 인메모리 `Map` 카운터(`checkBankLimit`·`checkDocLimit`)를 `db/rateGuard.ts`(Firestore 기반, 전화 해시 리밋과 같은 모듈)로 교체. 키는 `partner_bank:<partnerId>`(5회/시간)·`partner_doc:<partnerId>`(5회/일). Redis가 있으면 `assertRateLimit`(Upstash) 사용도 허용. 테스트: 6번째 호출 거부.
2. **위약금 폴백 산식 삭제**: `client/src/components/portal/PortalPenaltyCalculator.tsx:35` `Math.floor(remainingMonths * monthlyFee * 0.1)` 제거. `quote.penaltyAt`이 없으면 계산기를 렌더하지 않고 안내 문구(기존 `portal.penaltyNeedsQuote` 키 재사용, 없으면 신설·8개 로케일). `penaltyCalc.test.ts`에 "penaltyAt 없음 → null" 케이스.
3. **트랜잭션 테스트 우회 제거**: `isTest()`일 때 비트랜잭션 shim으로 도는 경로(`db/intakePackets.ts:79-84`, `db/adminQuotes.ts`, 기타 `isTest()` 분기 grep 전수)를 삭제하고, 테스트는 `runTransaction`을 **mock**(콜백에 가짜 tx 전달)으로 실행해 CAS 경로 자체가 테스트되게 한다. `autoAssign.ts:92-105`의 테스트 분기 N+1 루프도 삭제(단일 쿼리 경로만 남김). 완료 조건: `grep -rn "isTest()" server/db server/routers` 0건(env.ts 제외).
4. **portalMessages 입력 정리**: `server/routers/portalMessages.ts:18-19` `sender`·`senderName` 입력 필드 삭제(서버 고정값만). 클라 호출부에서 해당 인자 제거.
5. `customer-home/package.json`에서 `@hookform/resolvers` 제거 + `npm install`로 lockfile 갱신(사용처 0건 grep 출력 REPORT).
6. **무음 catch 가드 테스트** `server/silentCatchGuard.test.ts`: `server/**`(테스트 제외)에서 `catch\s*\{\s*\}`·`\.catch\(\s*\(\)\s*=>\s*\{\s*\}\s*\)` 0건. kstGuard·envGuard와 같은 형식.
7. **쇼룸 헤더 법적 링크 정리**(M39b 푸터 복원 후): `ShowroomHeader.tsx:69-75`의 텍스트 링크 2개는 375px에서 두 줄로 감겨 헤더를 어지럽힌다. 푸터가 돌아오면 헤더 링크는 **아이콘 버튼 1개(ⓘ)** 로 축약해 누르면 푸터로 스크롤(`showroom.footerHandle` 키 재사용). M39b가 끝난 뒤에 수행.
**owns**: `customer-home/server/routers/{partnerPortal,portalMessages}.ts`, `customer-home/server/db/{rateGuard,intakePackets,adminQuotes,autoAssign}.ts`, `customer-home/server/**/*.test.ts`, `customer-home/server/silentCatchGuard.test.ts`, `customer-home/client/src/components/portal/**`, `customer-home/client/src/lib/penaltyCalc.test.ts`, `customer-home/client/src/components/home/1an/ShowroomHeader.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/package.json`, `customer-home/package-lock.json`, `_prod_batches/M46b/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M46b && npm run harness`


---

# [3부 — M49 다음] M50: 회사 답변 반영 (2026-09-05, 근거 `second-brain/1. Projects/Coway/CowayBizHub/02_기획_및_설계/회사_답변_반영_결정_2026-09-05.md`)
> 순서: **… → M49 → M50**. 재해석 금지, 독립 커밋, push 금지. 8개 로케일 실번역.
> 사실(코드 확인): `shared/pricing.ts:41-46` `PromotionKind` = halfPriceMonths·flatDiscountMonths·registrationWaived·installWaived(첫구매·묶음 없음). 정산은 `server/db/partnerSettlementExport.ts:44-58`·`partnerSettlements.ts`가 우리 `referralUsages` 건수로 계산(본사 실적표 개념 없음). "코웨이 공식 판매 파트너" 문구 6곳(`client/src` tsx·json). 본사 접수 패킷(`db/intakePackets.ts`)은 상태 변경 + 필드 저장만, 복사용 출력 없음.
1. **표기**: `코웨이 공식 판매 파트너`·`공식 파트너` → **`코웨이 공식대리점`**(8개 로케일 실번역: en "Coway Authorized Dealer" 등). `SiteFooter` 기본 companyName·`legalDocs.ts` 기본 문서·`AdminLegalDocs` 템플릿·파트너스 `SiteFooter`·OG 설명 포함. 완료 조건: `grep -rn "공식 판매 파트너\|공식 파트너" customer-home/client partners-recruiting/client --include=*.tsx --include=*.json` 0건(테스트 제외).
2. **본사 접수 = 수기 입력용 복사 포맷**: `LeadIntakePanel`에 "본사 홈페이지 입력용 복사" 버튼 — 패킷 필드를 **본사 입력 순서**(`intakeSchema`에 `hqOrder` 정수 필드 추가, 관리자 스키마 편집기에서 조정)로 `라벨: 값` 줄바꿈 텍스트 생성, 항목별 개별 복사 버튼도. 민감정보(계좌 등)는 복사 시 `revealSensitive` 감사로그 경로를 타야 한다(마스킹 해제 없이 복사 금지). 접수 담당자 필드 `hqSubmitter`(agent uid) + 접수 시각 KST. "16시 이전 접수 → 익영업일 설치기사 연락" 안내를 `hqStatus`에 자동 표시(`shared/kst.ts` 기준 16:00, 주말·공휴일은 다음 영업일 — 공휴일 표는 `shared/krHolidays.json` 연도별, 없으면 주말만).
3. **파트너 정산 = 본사 월 실적표 대조** (정정 2026-09-05: 우리가 대리점장이라 판매인 코드를 **우리가 부여**한다 — 파트너 레코드에 `cowaySellerCode`(코웨이 판매인 코드, 관리자 입력)와 `cowayRegisteredAt`(전산 등록 완료 체크) 필드를 추가하고, 실적표 매칭 키는 `cowaySellerCode`로 한다. 우리 `CW` 추천코드는 링크 귀속용으로 유지): 관리자 `AdminReferralSettlementCard` 옆에 "본사 실적표 업로드"(xlsx/csv, 열 매핑 UI: 판매인코드·접수일·모델·상태·정산액 — 열 이름은 회사 샘플 도착 전이므로 **매핑을 저장 가능한 설정**으로). 업로드 → `hqSettlementRows/{yearMonth}`에 저장 → 우리 `referralUsages`와 판매인코드+접수일±3일로 매칭 → `matched/onlyHq/onlyOurs` 3목록 표 → "확정" 시 `partnerSettlements`의 금액을 **실적표 값**으로 기록(우리 계산값은 `estimated`로 보존). 파트너 포털 요약은 확정값 우선, 없으면 "정산 확정 전(추정치)" 라벨. `computeReferralPayout`(3.3%)은 실적표에 정산액이 없을 때만 적용.
4. **프로모션 종류 확장**: `PromotionKindSchema`에 `firstPurchaseDiscount`(첫 구매, 금액·개월)·`bundleDiscount`(묶음, 대상 대수 ≥2, % 또는 금액) 추가. `computeRentalQuote`에 적용 규칙(중복 불가: 기존 결합할인과 택1, 큰 쪽) + 테스트 4케이스. 엑셀 import(`pricingBulk`)에 두 열 대응. 규칙 상세는 회사 답 도착 전이므로 **값은 관리자 입력**, 코드는 구조만.
5. **카드 할인표 대기 문구**: `pricingRules.cards`가 리서치 기본값 상태(관리자가 `verifiedAt` 미설정)면 고객 화면 카드 비교 위젯에 "제휴카드 할인은 상담 시 최신 표로 안내드려요" 배너 + 수치는 회색 처리. `GlobalPricingRules`에 `cardsVerifiedAt?: string` 추가, 관리자 카드표 저장 시 자동 기록.
6. **개인정보처리방침 초안 템플릿**: `server/db/legalDocs.ts` 기본 시드를 우리 사업자 기준 초안으로 교체 — 수집 항목(이름·전화·주소·희망일·견적), 목적(코웨이 렌탈 상담·접수 대행), **제3자 제공: 코웨이(주) — 렌탈 계약 체결·설치·관리 목적**, 처리 위탁(호스팅 Vercel·Cloudflare·Google Firebase·Supabase·문자 발송 업체 자리표시자), 보유 기간(계약 미체결 시 접수 후 N개월 — 자리표시자), 보호책임자(`{{PRIVACY_OFFICER_NAME}}`·`{{PRIVACY_OFFICER_CONTACT}}`), 만 14세 미만 미수집. **`{{…}}` 자리표시자가 남아 있으면 `/privacy` 공개 대신 "준비 중" 표시**(테스트). 관리자 편집기에 자리표시자 잔존 경고.
8. **코웨이 CI 로고 반영**(사장님 제공 2026-09-05, `customer-home/제품/브랜드/coway-logo-circle.webp`, 495×504, 알파 채널 있음·투명 29.8% 확인): `scripts/r2-upload-products.mjs`와 같은 방식으로 `brand/coway-logo-circle.{webp,png}`(원본·96px·48px)를 R2에 업로드하고 `shared/brandAssets.json`에 키 기록. **사용 위치는 두 곳만**: ① 고객 사이트 `SiteFooter`의 "코웨이 공식대리점" 문구 왼쪽 24px, ② 파트너스 앱 헤더 로고(현재 `rental-guide-logo.webp` 자리)를 48px로 교체. 헤더(고객 사이트)·OG 이미지에는 넣지 않는다(본사 직영 오인 방지, 광고 가이드 수령 후 재검토). `.gitignore`에 `customer-home/제품/**` 추가(원본은 저장소 밖, R2가 서빙). 테스트: `SiteFooter.test`에 로고 img alt "코웨이" 존재.
9. 테스트: `server/legalDocs.placeholder.test.ts`, `shared/rentalQuote.promotions.test.ts`(첫구매·묶음), `server/hqSettlement.match.test.ts`(matched/onlyHq/onlyOurs), `client/src/lib/hqIntakeCopy.test.ts`(순서·마스킹).
**owns**: `.gitignore`, `customer-home/shared/brandAssets.json`, `customer-home/scripts/r2-upload-products.mjs`, `partners-recruiting/client/src/pages/{Home,Strength}.tsx`, `partners-recruiting/client/public/**`, `customer-home/shared/{pricing,rentalQuote,kst}.ts`, `customer-home/shared/krHolidays.json`, `customer-home/shared/rentalQuote.promotions.test.ts`, `customer-home/server/db/{legalDocs,intakePackets,intakeSchema,partnerSettlements,partnerSettlementExport,hqSettlement,pricingBulk}.ts`, `customer-home/server/routers/{intake,partnerAdmin,partnerSettlementRouter,pricingRules,legal}.ts`, `customer-home/server/{legalDocs.placeholder,hqSettlement.match}.test.ts`, `customer-home/client/src/components/admin/{LeadIntakePanel,AdminReferralSettlementCard,AdminIntakeSchemaEditor,AdminPricingRules,HqSettlementUpload}.tsx`, `customer-home/client/src/components/portal/PortalHqStatus.tsx`, `customer-home/client/src/components/home/1an/CardCompareWidget.tsx`, `customer-home/client/src/components/home/SiteFooter.tsx`, `customer-home/client/src/pages/{LegalPage,AdminLegalDocs,PartnerPortal}.tsx`, `customer-home/client/src/lib/{hqIntakeCopy,hqIntakeCopy.test}.ts`, `customer-home/client/src/locales/*.json`, `partners-recruiting/client/src/components/SiteFooter.tsx`, `partners-recruiting/client/index.html`, `_prod_batches/M50/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M50 && npm run harness && cd ../partners-recruiting && npm run check && npm test`

## 추가 2026-09-05 (HOTFIX2 배포 후 클로드 확인 사항)
- HOTFIX·HOTFIX2·HOTFIX2B(f58ab1a)가 배포됐다. **미커밋 M48 파일은 그대로 이어서 작업**하고 되돌리지 마라. `vercel.json`에 `crons`를 다시 넣지 마라(Hobby에서 배포가 안 뜬다, 스케줄은 `.github/workflows/cron.yml`).
- M49에 항목 추가: `customer-home/vite.config.ts`의 `vitePluginManusRuntime()`을 제거한다. 이 플러그인이 index.html에 367KB React 번들을 인라인 `<script id="manus-runtime">`로 삽입해 CSP `script-src self` 위반 보고가 로드당 80건 넘게 발생한다. 제거 후 `npm run build` 산출 `dist/public/index.html`에 `manus-runtime`이 없어야 하고(ARTIFACTS absent), 홈·제품·관리자 화면이 로컬에서 정상 렌더되는지 확인한다. 의존성 `vite-plugin-manus-runtime`도 package.json에서 제거.

## M50 추가 항목(2026-09-05 12:45, 사장님 질문 "금액 어디서 수정? 법적 문제?")
- **사실**: 파트너스 수수료 설정은 partners 설정 키 `commission`(JSON, `partnersSchemas.ts:112` `commissionConfigSchema`: perUnitKrw·byCategory·withholdingRate·asOf)에서 읽는데(`server/db/settingsConfig.ts:35`), **관리자 화면에 편집 UI가 없다**. `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx`는 heroTopEarning·heroAvgEarning·heroOfficeWorkerAvg·kakaoChannelUrl만 편집한다. 즉 지금은 DB를 직접 고쳐야만 금액이 바뀐다.
- **할 일 9**: `AdminPartnerSiteSettings.tsx`에 "수수료(수입 예시 계산 기준)" 섹션 추가 — 기본 단가(원/대), 제품군별 단가 표(15 카테고리, 빈칸이면 기본 단가), 원천징수율(기본 3.3%, 읽기전용 표시), 기준월 `asOf`(YYYY-MM 필수), 저장 시 `commissionConfigSchema`로 검증해 설정 키 `commission`에 JSON 저장(기존 `save` 뮤테이션 확장 또는 `partnerAdmin.saveCommission` 신설 — 관리자 권한 `manager` 이상, 감사로그). 같은 화면에 `recruitingClaims`(supportMaxAmount·supportCondition·asOf)도 편집 가능하게. 값 삭제(비우기)도 허용 — 비우면 파트너스 지갑·시뮬레이터가 숨는다.
- **할 일 10 — 소득 표시 법적 안전장치(표시광고법 §3 부당표시·방문판매법 §11 소득 과장 고지 금지 대응)**: 파트너스 화면의 금액은 전부 **"예시 계산"**으로만 표기한다. ① 라벨 "이번 달 예상 수입" → **"예시: 이렇게 추천하면"** / 지갑 아래 캡션 고정 문구 "※ 관리자가 등록한 기본 수수료 단가(기준 {asOf})로 계산한 예시입니다. 실제 지급액은 제품·약정·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다." ② **"최대 ○○만원"·"평균 ○○만원"류 단정 문구는 근거 자료가 저장돼 있을 때만** 노출: `heroTopEarning`·`heroAvgEarning`·`heroOfficeWorkerAvg`에 값이 있어도 `recruitingClaims.evidenceNote`(근거 출처·기간, 신설 필드)가 비어 있으면 화면에서 숨긴다(테스트로 고정). ③ 금액 근처에 항상 `기준: {asOf}` 표기. ④ 지갑 시나리오 이름은 "정수기 3대 추천 시"처럼 **행위 기반**으로(소득 보장처럼 읽히는 "월 100만원 벌기" 금지). 8개 로케일 실번역.
