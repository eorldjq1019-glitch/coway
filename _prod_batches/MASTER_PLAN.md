# 코웨이 customer-home 실사용 전환 마스터 플랜 (2026-09-03)

> 근거: 코드 감사 4종(보안·인증·데이터 / 프론트·UX·성능·i18n / 배포·운영·위생 / PRD 대비 고도화). 핵심 주장은 클로드가 파일을 직접 열어 재확인함.
> 원칙: **수정(결함)과 고도화(기능)를 같은 파일·같은 층을 건드리는 것끼리 묶는다.** 묶음 안은 한 PLAN, 묶음 간은 `owns`가 겹치지 않게 잡아 agy 3개 병렬.
> 백엔드 사실: **R2 + Firebase(Firestore·Auth) + Supabase**. Drizzle 없음(규칙 문서가 틀림 → G10에서 정정).

## 웨이브 1 — 이 상태로는 공개 불가 (3개 병렬)

### G1. 배포 진입점·환경 검증 통일 (Vercel)
- 결함: `api/index.ts`가 `server/_core/index.ts`와 다른 앱 — OAuth 라우트·스토리지 프록시·`/api/scheduled/publishScene`·request-id·`trust proxy`·`validateCoreEnv()` 전부 누락. 시크릿 없이 조용히 기동.
- 수정: 공통 `createApp()` 팩토리(server/_core/app.ts)로 라우트 구성을 한 곳에 두고 `index.ts`(로컬)와 `api/index.ts`(서버리스)가 같이 쓴다. 서버리스에서도 `validateCoreEnv()` 호출(실패 시 500 + 명확한 메시지). `.env.example`에 누락 키 추가(OAUTH_SERVER_URL, VITE_APP_ID, OWNER_OPEN_ID, BUILT_IN_FORGE_*, VITE_FIREBASE_* 전부).
- 고도화: `/api/health`가 Firestore ping·env 존재를 검사해 `{ok, checks:{firestore, r2, redis}}` 반환. `/r/:token` OG 태그 주입을 서버리스 경로에도.
- owns: `customer-home/api/**`, `customer-home/server/_core/{index,app,env,vite}.ts`, `customer-home/.env.example`
- verify: `npm run harness` + `node -e` 로 `api/index.ts` import 후 라우트 목록에 oauth/storage/scheduled 존재 확인

### G2. 권한·인증 잠금
- 결함: 신규 가입자 `role: "agent"` 자동 부여(trpc.ts:51) → 승인 게이트 무력. `firebaseAdminProcedure = agentProcedure`(:100) → "admin" 프로시저 96개가 최하위 등급에 개방. 소유자 이메일 하드코딩 + `email_verified` 미검증(:44). `superAdminProcedure = presidentProcedure`(:136). 쿠키 `sameSite:"none"`, 세션 1년, 폐기 수단 없음. dev 폴백 시크릿(sdk.ts:157)이 NODE_ENV 미설정 배포에서 살아남. `set-super-admin.mjs` 인자 없이 실행 시 무조건 권한 부여.
- 수정: 신규 가입 = `pending`, `pending`은 `admin.me`만 허용. 96개 프로시저를 표로 검토해 최소 `manager`, PII 조회는 `manager`, 설정·업로드는 `manager`, 사용자 역할 변경은 `super_admin`만. 소유자는 `OWNER_EMAILS` env + `email_verified===true`. 쿠키 `sameSite:"lax"`·`secure` 강제(프로덕션). 세션 30일로 통일 + `sessionVersion` 필드로 강제 로그아웃. Bearer 폴백 제거. 시크릿 폴백은 `NODE_ENV==="development"`일 때만. `set-super-admin.mjs`는 삭제하거나 `--confirm <email>` 필수.
- 고도화: 관리자 가입 승인 대기 화면에 "승인 대기 중" 안내 + 최고관리자에게 인앱 알림.
- owns: `customer-home/server/_core/{trpc,cookies,sdk,oauth}.ts`, `customer-home/server/routers/admin.ts`, `customer-home/client/src/pages/AdminAuth.tsx`, `customer-home/set-super-admin.mjs`, `customer-home/scripts/set-super-admin.mjs`
- verify: `npm run harness` + 신규 테스트: pending 사용자가 admin 프로시저 호출 시 FORBIDDEN(기존 RBAC 게이트 확장)

### G3. 조용한 폴백 제거 (fail-loud)
- 결함: R2 없으면 업로드 없이 `/assets/<key>` 성공 반환(storage.ts:70). Redis 없으면 인메모리 레이트리밋(서버리스에서 무력). 서비스계정 파싱 실패 시 projectId만으로 기동(firestore.ts:51). 카탈로그 조회 실패·0건이면 하드코딩 상품·가격 노출(catalog.ts:107, useHomeProducts.ts:67). `catch {}` 4곳(consultations.ts:91,109,124,144). `uncaughtException`을 warn으로 삼킴. 상담 멱등성이 check-then-add 레이스 + `idempotencyKey` optional.
- 수정: 프로덕션에서 R2/Redis/서비스계정 미설정은 `validateCoreEnv()`에서 즉시 실패. 개발에서만 폴백 + 콘솔 경고 1줄. 카탈로그 폴백은 제거하고 클라이언트에 "잠시 후 다시 시도" 빈 상태 표시(하드코딩 가격 노출 금지). localStorage 카탈로그는 관리자 프리뷰 플래그가 켜진 때만. `catch {}` → `captureServerError` + 재시도 큐 기록. 전역 예외 → Sentry 캡처 후 종료. 멱등성: `idempotencyKey` 필수 + Firestore 트랜잭션(문서 ID = key).
- 고도화: Supabase 이중동기화 실패를 `sync_failures` 컬렉션에 남기고 관리자 운영 모니터에 카운트 표시.
- owns: `customer-home/server/{storage,rateLimit}.ts`, `customer-home/server/_core/{firestore,monitoring,supabase}.ts`, `customer-home/server/db/{catalog,catalogFallback,crm}.ts`, `customer-home/server/routers/consultations.ts`, `customer-home/client/src/hooks/useHomeProducts.ts`
- verify: `npm run harness` + 테스트: R2 미설정 + NODE_ENV=production → storagePut throw / 동일 idempotencyKey 2회 → 문서 1개

## 웨이브 2 — 첫 고객이 바로 부딪히는 것 (3개 병렬)

### G4. 공개 산출물·SEO 위생
- 결함: 서버 번들 `dist/index.js`가 정적 공개. `prd-3d-showroom-x7k9m2v4.html`(내부 제안서)·`__manus__/debug-collector.js`·`manus-storage`(중복 4.9MB)·`products`(중복 2.6MB)가 공개 배포. `og:url`·`hreflang` 전부 `https://coway.co.kr/`(본사 도메인), `og:image` 상대경로, canonical 없음, robots/sitemap/favicon/manifest 없음. ja 메타에 한글 조사 혼입(seoMeta.ts:39).
- 수정: esbuild `--outdir=dist/server`(정적 루트 밖). 위 4개 경로 삭제(제안서는 `docs/`로 이동, 비공개). **실 도메인**으로 og/hreflang/canonical/og:image 절대경로 치환(빌드 시 `SITE_URL` env로 주입, 언어 셸도 각자 URL). robots.txt(`/admin` 차단)·sitemap.xml(8언어 × 홈)·favicon·manifest 추가. ja 오타 수정.
- 고도화: JSON-LD(Organization + Product 목록), 언어별 og:locale.
- owns: `customer-home/package.json`(build 스크립트만), `customer-home/copy-dist.cjs`, `customer-home/client/index.html`, `customer-home/client/public/{robots.txt,sitemap.xml,favicon.ico,manifest.json}`, `customer-home/client/public/{__manus__,manus-storage,products,prd-3d-showroom-x7k9m2v4.html}`(삭제), `customer-home/scripts/build-i18n-shells.mjs`, `customer-home/client/src/lib/i18n/seoMeta.ts`
- 사장님 결정 필요: **실 배포 도메인**
- verify: `npm run build` 후 `dist/`에 index.js·prd·__manus__ 부재, `grep coway.co.kr dist -r` 0건

### G5. 고객 여정 결함 + 전환 UI 고도화
- 결함: `/r/:token` 공유 플랜이 복원되지 않음(Home.tsx:18 `undefined`, `sharePlan.resolve` 호출 0건). `/:lang/my-consultation/:token`은 CustomerPortal이 `/my-consultation/:token`만 매칭해 영구 로딩. 전화번호 무검증(`min(7).max(40)`). 날짜·시간 비면 `submitConsultation`이 조용히 return. ErrorBoundary가 영문 + 스택트레이스 노출. NotFound 영문. 씬 로딩 스켈레톤·preload 없음. 한글 하드코딩(HousingSelectionScreen "1인 가구" 등, useHomeDialogs 토스트, CustomerPortal 라벨, `"5년".includes` 로직).
- 수정: 공유 토큰 → `sharePlan.resolve` 배선 + 실패 토스트. 포털 라우트 lang 접두 매칭. 전화번호 클라이언트 마스킹 입력 + 서버 정규식(KR 010/지역번호/국제). 필수값 누락 시 인라인 오류. ErrorBoundary i18n + 스택 숨김 + "다시 시도". 씬 이미지 스켈레톤 + 다음 씬 prefetch. 하드코딩 문자열 t() 이관, 렌탈 기간은 enum 값(36/60/72)으로 저장하고 표시만 번역.
- 고도화(PRD 부분 구현분): PC 우측 상시 견적·상담 패널, 전화·카카오채널 상시 CTA 버튼(번호·채널 URL은 사장님 제공), 접수 완료 화면에 포털 링크·예상 연락 시각.
- owns: `customer-home/client/src/pages/{Home,CustomerPortal,NotFound}.tsx`, `customer-home/client/src/hooks/{useHomePlan,useHomeDialogs}.ts`, `customer-home/client/src/components/ErrorBoundary.tsx`, `customer-home/client/src/components/home/**`, `customer-home/client/src/locales/*.json`, `customer-home/server/routers/{sharePlan,consultations}.ts`(스키마 줄만 — G3와 충돌하므로 **G3 완료 후** 실행)
- 사장님 결정 필요: 대표 전화번호, 카카오채널 URL
- verify: `npm run harness` + 테스트: 전화 "abcdefg" → BAD_REQUEST, `/r/<token>` 렌더 시 resolve 호출

### G9. 운영 자동화·의존성
- 결함: 백업 스크립트 수동만(자동 트리거 0). 예약 게시가 외부 Forge에 의존, `vercel.json`에 crons 없음. Firestore rules 배포 경로 없음. 락파일 2개(Vercel=npm, CI=pnpm). CI `npm audit` continue-on-error. `xlsx` high 취약점(사용처 `adminAnalyticsExport.ts`는 import 0건). Sentry DSN 없으면 서버·클라이언트 모두 무동작.
- 수정: GitHub Actions 스케줄로 `backup:firestore` 매일 03:00 KST(서비스계정은 Actions secret). 예약 게시는 Vercel Cron(`vercel.json` crons) + `CRON_SECRET` 검증으로 교체. `firebase deploy --only firestore:rules` 워크플로. 락파일 npm 하나로 통일(`pnpm-lock.yaml`·`patches/` 제거, wouter 패치는 `patch-package`로 이관 또는 상위 버전 확인). CI audit `--audit-level=high` 차단. `xlsx`+`adminAnalyticsExport.ts`+미사용 shadcn 래퍼(chart/carousel/input-otp/AIChatBox·streamdown) 제거.
- 고도화: Sentry 실제 DSN 투입(사장님 계정) + 릴리스 태깅, 배포 후 헬스체크 스모크(`post-deploy-canary`).
- owns: `.github/workflows/**`, `customer-home/vercel.json`, `customer-home/package.json`(deps), `customer-home/pnpm-lock.yaml`·`patches/`(삭제), `customer-home/client/src/lib/adminAnalyticsExport.ts`(삭제), `customer-home/client/src/components/ui/{chart,carousel,input-otp}.tsx`·`AIChatBox.tsx`(삭제), `customer-home/server/_core/heartbeat.ts`, `customer-home/server/routers/adminOps.ts`
- 사장님 결정 필요: Vercel 플랜(Hobby는 크론 1일 1회 제한), Sentry 계정
- verify: `npm run harness` + `npm audit --omit=dev --audit-level=high` exit 0

## 웨이브 3 — 품질·법무·고도화 (3개 병렬)

### G8. 성능·접근성
- 결함: 8개 로케일 JSON 전부 정적 import(285KB), 진입 청크 507KB, manualChunks 없음. 씬 JPG 460~855KB 74개 30MB, WebP 없음, `<img>` width/height·loading 없음. 외부 폰트 CDN 2곳 렌더 블로킹. `maximum-scale=1`(줌 차단). 바텀시트 2종 `role="dialog"`·포커스 트랩·ESC 없음. 좌우 화살표 36px. reduced-motion 미적용(1안 쇼룸). 전역 우클릭 차단.
- 수정: 로케일 동적 import(현재 언어만). `manualChunks`(vendor/react, trpc, admin). 씬 이미지 WebP 변환 + `<picture>` + width/height + 현재 씬 eager·이웃 씬 prefetch. 폰트 self-host + `preload` + `font-display: swap`. `maximum-scale` 제거. 바텀시트를 Radix Dialog/Sheet로 교체(이미 shadcn 설치됨). 화살표 44px. `prefers-reduced-motion`에서 스와이프 애니메이션 즉시 전환. 우클릭 차단은 **사장님 이전 결정(PLAN_DISABLE_RIGHTCLICK_SELECT)** 이라 유지, 대신 이미지 롱프레스 저장만 허용할지 결정 요청.
- 고도화: Lighthouse 모바일 성능 ≥ 85 목표, 게이트로 `perf-regression-check`.
- owns: `customer-home/vite.config.ts`, `customer-home/client/src/lib/i18n/useI18n.ts`, `customer-home/client/index.html`(viewport·font 줄 — G4 완료 후), `customer-home/client/src/components/home/1an/**`(G5 완료 후), `customer-home/client/public/assets/**`(WebP 추가), `customer-home/scripts/convert-webp.mjs`
- verify: `npm run build` 후 진입 청크 < 250KB, 로케일 청크 분리 확인

### G7. 법무·신뢰 페이지
- 없음: 개인정보처리방침·이용약관 페이지, 동의문 링크, 하단 **사업자 정보 표기**(전자상거래법: 상호·대표자·사업자등록번호·통신판매업신고·주소·연락처), 쿠키/추적 동의 배너(GA 켤 경우).
- 수정·고도화: `/privacy`, `/terms` 라우트(i18n 키, 마크다운 렌더), 상담 동의 체크박스에 링크, 공통 푸터에 사업자 정보, 분석 동의 배너(G6/GA 도입 시).
- owns: `customer-home/client/src/pages/{Privacy,Terms}.tsx`, `customer-home/client/src/components/SiteFooter.tsx`, `customer-home/client/src/App.tsx`(라우트 2줄), `customer-home/client/src/locales/*.json`(legal 네임스페이스)
- 사장님 결정 필요: 사업자 정보 원문, 방침·약관 초안(없으면 표준 초안을 만들어 검토 요청)

### G6. 리드 알림 파이프라인 (고도화)
- 현재: 상담 접수 시 인앱 알림만. `crmDispatcher.ts:77`은 활동·감사 로그만 남기고 실제 SMS/알림톡/이메일/슬랙 발송 0건. 고객 접수 확인 발송 없음.
- 고도화: 디스패처에 게이트웨이 1개 인터페이스(`sendSms`, `sendKakao`, `sendSlack`, `sendEmail`) + 벤더 어댑터, 접수 즉시 운영자 슬랙/이메일 + 고객 접수 확인(포털 링크 포함), 실패 재시도 큐, 멱등키. 발송 로그 관리자 화면.
- owns: `customer-home/server/db/crmDispatcher.ts`, `customer-home/server/_core/notify/**`, `customer-home/server/routers/consultations.ts`(발송 호출 1곳 — G3·G5 완료 후), `customer-home/.env.example`
- 사장님 결정 필요: SMS/알림톡 벤더(솔라피·알리고 등)와 계정, 슬랙 웹훅, 발신 이메일 도메인

### G10. 저장소·규칙 위생
- 결함: PLAN_*.md 114개 git 추적. 중복 파일(copy-dist.js, set-super-admin.mjs ×2, generate_gemini_room_composites.mjs ×2), 참조 0건 스캐폴딩(config.json 83KB, template.json, SKILL.md). `.agents/rules/security-architecture.md`가 Drizzle을 진실원이라 기술(실제 Firestore+Supabase+R2). 200줄 게이트가 `ui/`·`_core/`를 제외하고 일부 경로만 검사(실제 초과 25개, sidebar.tsx 734줄 등). vitest include가 `client/src/lib/**`만.
- 수정: PLAN 문서는 `docs/plans/_archive/`로 이동(내용 보존, 루트 정리). 중복·스캐폴딩 삭제. 규칙 문서를 실제 스택으로 재작성. 200줄 게이트는 **래칫**(현재 25개 목록을 baseline으로 두고 신규 초과만 FAIL). vitest include를 `client/src/**`·`server/**`로 확장.
- owns: `PLAN_*.md`(루트·customer-home), `customer-home/docs/plans/**`, `customer-home/{copy-dist.js,config.json,template.json,SKILL.md,generate_gemini_room_composites.mjs}`, `customer-home/.agents/rules/*.md`, `customer-home/AGENTS.md`, `customer-home/scripts/harness/01-static-guard.mjs`, `customer-home/vitest.config.ts`
- verify: `npm run harness` + `node "C:/Users/cs376/안티그래비티/_tools/check-rules.mjs"`

## 웨이브 4 — 보류 (사장님 지시 "사진은 나중에")
### G11. 씬 에셋 커밋·잔여 배선
- 20장 에셋 커밋(범위 결정 대기), 84A 잔여 씬, 정수기 탁상형 다가구.

### G12. 구 렌탈 페이지 → 코빌웹 데이터 이관 (사장님 지시 2026-09-03)
- 예전에 쓰던 렌탈 페이지(위치 확인 필요: 코웨이 저장소 구 화면인지 별도 사이트인지)의 제품·요금·문구를 코빌웹(COBIL-web)에서 데이터로 재활용. 코빌웹 작업 순서(코웨이 다음)에 맞춰 착수. 먼저 원본 위치와 데이터 형식을 조사한다.

## 실행 규칙
- **agy 5분 한계**: 한 PLAN은 파일 3~4개·5분 안에 끝나는 크기로 자른다(G2·G4 통합본이 타임아웃으로 실패한 뒤 3분할). 체인은 `_prod_batches/run-chains.sh`로 분리 실행(PowerShell Start-Process로 셸 타임아웃과 무관하게).
- 각 G는 `_prod_batches/G<n>-…/PLAN.md` 계약으로 agy에 넘긴다(`gemini-3.8-flash-low`, 실패 시 sonnet). 디스패치 전 `check-handoff --snapshot --roots "<customer-home>"`, 후 `check-handoff` + 클로드가 `git diff` 직접 검수.
- 동시 3개까지. 같은 파일을 만지는 묶음은 표기된 순서(G3→G5→G6, G4→G8)로.
- 각 G 완료 후 `npm run harness` exit 0 + 해당 G의 추가 테스트 PASS가 완료 조건. **하네스 14게이트 PASS는 출발점일 뿐**(이번 감사 항목을 하나도 못 잡았다).
- 커밋은 G 단위, push는 사장님 승인 후 agy.

## 사장님 결정 대기 목록
1. 실 배포 도메인 (G4)
2. 대표 전화·카카오채널 URL (G5)
3. Vercel 플랜·Sentry 계정 (G9)
4. 사업자 정보 원문·방침/약관 초안 유무 (G7)
5. SMS/알림톡 벤더·슬랙 웹훅·발신 이메일 (G6)
6. 우클릭 차단 유지 여부 (G8)
