# 통합 실행 플랜 2 — M39 → M43 → M44 → M45 → M46 (2026-09-04)

> **M42b 커밋(211c326)이 HEAD 이전에 있는지 확인 후 시작.** 순서 고정: **M39 → M43 → M44 → M45 → M46**. 5개 배치 전부 독립 커밋. 하나가 verify를 통과하지 못하면 그 배치에서 멈추고 다음으로 넘어가지 않는다. 끝나면 멈춘다(push 금지).
> 공통: 재해석 금지, owns 밖 금지, 미커밋 변경 원복 금지(`git checkout -- .`·`stash`·`restore`), ARTIFACTS.json 수정 금지, 세컨드브레인 접근 금지, 8개 로케일 실번역, 375px 모바일 기준. 각 배치 시작 시 해당 절을 다시 읽는다.
> **M44는 Vercel env `CRON_SECRET` 1개 추가가 선행돼야 배포된다** — REPORT 상단에 굵게 적는다(push는 클로드 검수 후).
> 완료 후 `PROGRESS_ADMIN_2.md` 5줄, REPORT 5개, 마지막에 `git log --oneline -7`·하네스 마지막 6줄·partners `npm test` 마지막 3줄.

---

# [1부] M39

# M39 — 도면 뷰 정리: 핀 번호점 + 여백 없는 도면 + 푸터 침범 + 하단 바 썸네일 (customer-home, 단일 배치)

> 실행 순서: M42 이후 아무 때나(M43과 파일 겹침 없음). 재해석 금지, 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지. 375px 모바일 기준.

## 사실 (2026-09-04 프로덕션 211c326 실측 + 코드)
1. 375px에서 도면 stage 343×214px, 핀 7~8개의 라벨 pill(60~75px)이 5쌍 이상 겹친다. M33c의 px 충돌 계산으로도 공간 자체가 부족해 못 푼다.
2. 도면 이미지는 `plan_{studio,tworoom,84a}_padded.jpg`(2496×1392)를 쓴다. 이 파일은 원본 주변을 **가장자리 늘리기로 채운 여백**이라 원룸 도면 바깥이 "무한히 이어지는 방"처럼 보인다(사장님 스크린샷). **여백 없는 원본 `plan_{studio,tworoom,84a}.jpg`(1920×1071)가 같은 폴더에 있다.** `ShowroomFloorplanView.tsx:91-96`에서 padded를 선택.
3. 쇼룸 컨테이너 3개가 `height: 100vh`(`HybridShowroom1An.css:4`, `ShowroomFloorplanView.css:4`, `ShowroomRealsceneView.css:4`). `Home.tsx:184`가 쇼룸 `<main>` 뒤에 `<SiteFooter />`를 렌더한다. 모바일 브라우저는 주소창 때문에 `100vh > 실제 보이는 높이`라 페이지가 스크롤 가능해지고, 터치·스크롤 앵커링으로 **스크롤하지 않았는데 푸터가 올라와 도면 상단이 잘리는** 현상(사장님 스크린샷 1).
4. 하단 가전 바(`ShowroomBottomApplianceBar`)의 M40b 랜덤 썸네일이 다크 배경에서 거의 보이지 않는다(투명 배경 제품 사진이 작고 어두운 배경에 얹힘).

## 할 일
1. **여백 없는 도면 사용**: `ShowroomFloorplanView.tsx:91-96`의 `_padded` 3개를 원본 `plan_studio.jpg`·`plan_tworoom.jpg`·`plan_84a.jpg`로 교체. 핀 좌표(`FLOORPLAN_PINS`, 이미지 % 기준)는 padded 좌표계로 찍혀 있으므로 **좌표 변환**이 필요하다: padded 2496×1392 안에서 원본 1920×1071이 차지하는 오프셋·스케일을 `shared/floorplanGeometry.ts`에 상수로 두고(`(x_p - offX)/scaleX` 형태), 변환 함수 `paddedToOriginalPercent()`를 만들어 렌더 직전에 적용. 오프셋은 두 이미지를 실제로 비교해 산출하고(스크립트 `scripts/measure-floorplan-offset.mjs`: sharp로 padded 중앙 영역과 원본의 픽셀 차이가 최소인 오프셋 탐색), 결과 숫자를 REPORT에. 변환 후 핀이 도면 안에 있는지 테스트(모든 핀 0~100%).
   - `_padded.jpg` 3개는 삭제하지 않는다(다른 참조 grep 후 0건이면 다음 배치에서 삭제).
2. **모바일 핀 = 번호 점**: 폭 480px 미만에서 라벨 pill 대신 지름 24px 원 + 숫자(1~N, 핀 순서). 점을 누르면 현재처럼 실사 뷰로 이동하되, **길게 누르거나 첫 탭에서는 이름 툴팁 1.2초 표시** 후 두 번째 탭에 이동(오탭 방지). 480px 이상은 기존 pill 유지. `resolvePinCollisions`는 점 크기(24px)로 계산하도록 `pillHeightPx`·폭 추정을 점 모드에서 24로.
3. **하단 바 = 범례**: `ShowroomBottomApplianceBar`의 각 칩에 핀과 같은 번호 배지(좌상단 16px 원). 점 탭 → 해당 칩 하이라이트(`is-linked` 1.5초), 칩 탭 → 도면의 점이 튕김(scale 1.3 → 1, 400ms). 번호 매핑은 `FLOORPLAN_PINS` 순서 = 칩 순서로 단일 소스(`shared/floorplanPins.ts`로 이동, 둘 다 import).
4. **썸네일 가독성**: 칩 썸네일에 흰색 원형 배경(28px, `background: #fff`, 1px 헤어라인) 위에 이미지 `object-fit: contain` 22px. 다크 배경에서 제품 실루엣이 보인다.
5. **푸터 침범 제거**: 쇼룸 3개 컨테이너 `100vh` → `100dvh`(폴백 `100vh` 먼저 선언). `Home.tsx`에서 쇼룸 단계(2·3단계)에는 `SiteFooter`를 **렌더하지 않고**, 대신 쇼룸 헤더 메뉴(`ShowroomHeader`)에 "약관·개인정보" 작은 링크 2개를 넣는다(법적 링크 접근성 유지). 1단계(주거 선택)에는 푸터 유지. `.hybrid-1an-tour`에 `overscroll-behavior: none; overflow: hidden`으로 바깥 스크롤 차단. 테스트: `cssClassGuard.test.ts`에 "쇼룸 CSS 3개에 `100vh` 단독 선언 없음(100dvh 동반)" 케이스.
6. 테스트: `client/src/lib/floorplanGeometry.test.ts`(변환 왕복, 핀 범위), `pinCollisions.test.ts`에 점 모드(24px) 케이스 — 375px stage에서 8핀 겹침 0.
7. REPORT: 375px 스크린샷 대신 DOM 실측 JSON(핀 8개 bounding rect 쌍별 겹침 0, stage 크기, 푸터 미렌더)을 붙인다. 클로드가 프로덕션에서 스크린샷 재확인.

**owns**: `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomBottomApplianceBar,ShowroomHeader,HybridShowroom1An}.tsx`, `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomBottomApplianceBar,ShowroomHeader,HybridShowroom1An,ShowroomRealsceneView}.css`, `customer-home/client/src/pages/Home.tsx`, `customer-home/shared/{floorplanGeometry,floorplanPins}.ts`, `customer-home/client/src/lib/{floorplanGeometry.test,pinCollisions,pinCollisions.test,cssClassGuard.test}.ts`, `customer-home/scripts/measure-floorplan-offset.mjs`, `customer-home/client/src/locales/*.json`, `_prod_batches/M39/**`
**verify**: `cd customer-home && node scripts/measure-floorplan-offset.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M39 && npm run harness`


---

# [2부] M43~M46

# M43~M46 — 코드 감사(CODE_AUDIT_20260904) 정정 (customer-home 중심, partners 일부)

> 사장님 결정(2026-09-04, 권고안 채택): ① 파트너 포털은 **customer-home 한 곳**(파트너스 앱 목업 4화면 삭제) ② 오프라인 접수 큐 **삭제** ③ Supabase 리드 미러 **유지 + 재시도 워커**.
> 재해석 금지, 배치별 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지. 근거 file:line은 `CODE_AUDIT_20260904.md`와 아래에 있다. 8개 로케일 문구 변경 시 실번역.

---

## M43 — 파트너 포털 단일화 (customer-home + partners-recruiting)
**사실**: 파트너스 앱 `/partner/p/:token` 4화면(`client/src/pages/partner/{PartnerHome,PartnerInbox,PartnerDocs,PartnerSettlement}.tsx` + `PartnerLayout.tsx`)이 전부 하드코딩 목업(`COWAY-PARTNER-777`, 928,320원). customer-home `client/src/pages/PartnerPortal.tsx`는 실데이터(HMAC 토큰)인데 `App.tsx`에 라우트 없음. 관리자 링크 발급 `PartnerTokenIssuer.tsx:27`이 `origin.replace("5173","3000")/partner/p/<token>` → 목업으로 보냄. 서버 `db/partnerPortal.ts:107-140` summary가 실패 시 조작값 폴백(방문자=리드×4, 수수료 12만원 상수, "2026-08" 고정 정산행). 클라·서버 필드명 불일치(`customerNameMasked`/`maskedName`, `createdAtFormatted`/`createdAt`, `stage`/`status`), 수수료 단가 클라 50,000 vs 서버 120,000.
**할 일**
1. customer-home `App.tsx`에 `/partner/p/:token` 라우트 등록(`PartnerPortal` lazy). `PartnerTokenIssuer.tsx:27`의 URL을 `${window.location.origin}/partner/p/${token}`으로(포트 치환 삭제).
2. 파트너스 앱: `pages/partner/**` 5파일과 `App.tsx:44-47` 라우트 4개 삭제. 대신 `/partner/p/:token` → customer-home 포털로 **301 리다이렉트**(`server/index.ts`에 `VITE_CUSTOMER_SITE_URL` 기반 redirect 1줄). 기존 발송된 링크 호환용.
3. 서버 `db/partnerPortal.ts`: 조작값 폴백 전부 제거 — 실패는 `TRPCError INTERNAL` + `captureServerError`. `monthlySettlements`는 `db/partnerSettlements.ts`의 실제 월별 집계로. 예상 수수료 단가는 `pricingRules`(또는 `systemConfigs` `partnerCommissionPerUnit`) **단일 소스**로 서버가 계산, 클라 `PartnerPortal.tsx:100`의 `contracts*50000` 삭제.
4. 필드명 정렬: 서버 응답 타입 `PartnerPortalInboxItem { maskedName, createdAt, status }`를 `shared/partnerPortalTypes.ts`로 export하고 클라가 그 타입을 import(하드코딩 필드명 제거). 인박스 `try/catch { return [] }` 제거.
5. 토큰 노출 최소화: `client/index.html`에 `<meta name="referrer" content="strict-origin-when-cross-origin">`, 포털 화면 외부 링크 `rel="noreferrer"`. `saveBankAccount`에 감사로그(`createAuditLog`, 계좌 뒷 4자리만) + IP 리밋 5회/시간 + 예금주명 필드(필수, 2~20자). `uploadDoc` base64 `.max(1_400_000)`(≈1MB) + 일일 5건.
6. 테스트: `server/partnerPortal.summary.test.ts`(실패 시 throw, 폴백값 없음), `client/src/pages/PartnerPortal.test.tsx`(인박스 필드 렌더), partners `server/redirect.test.ts`(301). 완료 조건: `grep -rn "COWAY-PARTNER-777\|928,320\|demo-token" partners-recruiting customer-home --include=*.ts --include=*.tsx` 0건.
**owns**: `customer-home/client/src/App.tsx`, `customer-home/client/src/pages/PartnerPortal.tsx`, `customer-home/client/src/pages/PartnerPortal.test.tsx`, `customer-home/client/src/components/partner/**`, `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx`, `customer-home/client/index.html`, `customer-home/server/db/{partnerPortal,partnerBankAccounts,partnerSettlements}.ts`, `customer-home/server/routers/partnerPortal.ts`, `customer-home/shared/partnerPortalTypes.ts`, `customer-home/server/partnerPortal.summary.test.ts`, `customer-home/client/src/locales/*.json`, `partners-recruiting/client/src/pages/partner/**`, `partners-recruiting/client/src/App.tsx`, `partners-recruiting/server/index.ts`, `partners-recruiting/server/redirect.test.ts`, `_prod_batches/M43/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M43 && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build`

## M44 — 서버 비용·정합성·크론
**할 일**
1. **풀스캔 제한**: `db/partnerAnalytics.ts:49,108-110`(3컬렉션 전량 → 기간 `where createdAt >= 90일` + `limit(5000)` + 집계는 `count()`), `db/specialCodeStats.ts:29,56`(기간 30일 기본, limit 5000), `db/partnerPortal.ts:110`(`limit(500)`), `db/admin.users.ts:107`(상담 생성마다 `listUsers` 전량 → `where("role","in",[...agent roles]).limit(200)` + 60초 메모리 캐시).
2. **N+1**: `db/autoAssign.ts:111-130`(근태를 `where("date","==",todayKst)` 1회 조회 후 메모리 매칭), `:148-161`(에이전트별 당일 리드 수 → `assigneeId in` 10개 청크 `count()`), `db/partnerLeads.ts:39-43,116-120`(`firestore.getAll`), `db/pricingSchedule.ts:95-110`(`collectionGroup("pendingPricing")` 1회 + `batch()`).
3. **트랜잭션**: `db/partnerReferrals.ts:36-82`(코드 docId=code로 `create()` + lead update를 `runTransaction`), `db/partnerSettlements.ts:57-133`(closeMonth 상태 가드 `draft→closed`만, confirm/markPaid CAS + 멱등키 `idempotencyKey` 입력 추가), `_core/scheduledTick.ts:60-70`(`scheduled→running` 트랜잭션 CAS), `db/adminQuotes.ts:80-82`(견적 번호 채번 → `db/counters.ts` 트랜잭션 재사용), `db/intakePackets.ts:62`(트랜잭션).
4. **KST 잔여 7곳**: `autoAssign.ts:109,144`, `attendance.ts:21`, `metrics.ts:96`, `securityAlerts.ts:64`, `services/filterAutoDeliveryDispatcher.ts:33`, `routers/analytics.ts:68` → `shared/kst.ts`(`ymdKst`·`monthKeyKst`·`hourKst`) 사용. 가드 테스트 `server/kstGuard.test.ts`: `server/**` 소스에서 `toISOString().slice(0,10)|toISOString().split("T")|getHours()|setHours(0` 패턴 0건(shared/kst 제외). `_core/scheduledTick.ts:50-58` `publishAt` 정규화 함수 `toDate(raw)`(Timestamp/Date/string → Date, 실패 시 skip+로그).
5. **무음 catch**: 쓰기 실패를 삼키는 곳 우선 — `db/intakePackets.ts:58,144,168,171,194`, `db/autoAssign.ts:129,141,161,177,186`, `db/timeline.ts:66,140`, `db/sensitiveEnvelopes.ts:49,68`, `db/portalMessages.ts:66`, `db/rateGuard.ts:70`, `db/crmDispatcher.ts:145`, `routers/consultations.ts:167` → 최소 `captureServerError(e, {stage})` 호출. 봉투 삭제 실패(`intakePackets.ts:171`)는 **throw**(무음 금지). 가드 테스트: `server/**`에 `catch\s*\{\s*\}` 및 `.catch(() => {})` 0건(테스트 제외).
6. **크론**: `customer-home/vercel.json`에 `crons` 4개 — `/api/cron/retention-purge`(매일 03:30 KST=18:30 UTC), `/api/cron/run-publications`(매 10분), `/api/cron/purge-envelopes`(매일 04:00 KST), `/api/cron/filter-delivery`(매일 09:00 KST). 라우트는 `server/_core/app.ts`에 `CRON_SECRET` 헤더(`Authorization: Bearer`) 상수시간 비교, 미설정 시 503. `retention.ts:32` `limit(100)`을 다 지울 때까지 반복(최대 20회/실행). `CRON_SECRET`을 `env.ts` 프로덕션 필수에 추가(**Vercel env 1개 추가 필요 — REPORT 상단 굵게**).
7. **라우터 위생**: `z.any()` 4곳 스키마화 — `systemConfigs.ts:74`(값 타입별 union), `pricingRules.ts:30`(`GlobalPricingRulesSchema` from `shared/pricing.ts`), `sharePlan.ts:34`(`items: z.array(z.object({productId, variantId?, term?}))`, `.max(20)`), `intake.ts:63`(허용 키 목록 `INTAKE_FIELDS` + 값 `z.string().max(200)`; `intakePackets.ts:74-86`에서 `phone`·`contractorName` 등 자동 병합 필드는 **고객 입력이 덮어쓰지 못하게** 우선순위 역전). raw 스프레드 3곳(`adminQuotes.ts:85`, `pricingRules.ts:47`, `leadSearch.ts:162`) 화이트리스트. `portalMessages.ts:17`의 `sender`·`senderName` 입력 제거 → 토큰 경로는 서버가 `customer` 고정.
8. **Supabase 미러 재시도**: `server/db/syncFailures.ts`에 `retrySyncFailures(limit 50)` — `stage==="supabaseSync"` 실패건을 지수 백오프(1h·4h·24h, 최대 5회)로 재전송, 성공 시 문서 삭제. 크론 `/api/cron/retry-sync`(매시). `recordSyncFailure` 자체의 `.catch(()=>{})` 제거(실패는 captureServerError).
9. **env 단일화**: `_core/env.ts` 밖 `process.env.X` 53건을 `ENV.x`로(테스트용 `NODE_ENV`·`VITEST` 분기는 `_core/env.ts`의 `isTest()` 하나로). 가드 테스트 `server/envGuard.test.ts`: `server/**`(env.ts·테스트 제외)에 `process.env.` 0건.
**owns**: `customer-home/server/**`, `customer-home/shared/{kst,pricing}.ts`, `customer-home/vercel.json`, `customer-home/.env.example`, `_prod_batches/M44/**` (client 수정 금지)
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/harness/check-indexes.mjs && node scripts/check-artifacts.mjs M44 && npm run harness`

## M45 — 고객 클라이언트 성능·i18n·접근성·정리
**할 일**
1. **firebase 동적 로드**: `client/src/lib/firebase.ts`를 `getFirebase()` 비동기 팩토리로, `lib/trpc.ts` 헤더에서 `currentUser`가 없으면 import 자체를 하지 않음(고객은 토큰 없음). 관리자 경로(`/admin/*`)에서만 즉시 로드. 측정: `dist/public/assets/vendor-firebase-*.js`가 홈 초기 `<script modulepreload>`에 없어야 함(REPORT에 `dist/public/index.html` 관련 줄).
2. **홈 lazy**: `pages/Home.tsx:7-24`의 `HomeDialogHub`(모달 6종)·`HomeQuiz`·`ProductCompareSheet`·`ShowroomTourMode`를 `React.lazy` + 열릴 때 마운트. `vite/chunks.ts:3` `id.includes("react")` → 정확 매칭(`/node_modules/(react|react-dom|scheduler)/`).
3. **매니페스트 분할**: `shared/productImageManifest.json`을 카테고리별 `shared/productImageManifest/<appliance>.json`으로 M40a 스크립트가 생성(원본 통합 파일 유지), `randomProductImage.ts`가 필요한 카테고리만 동적 import. 홈 초기 청크에서 469장 목록 제거(REPORT에 `productImageUrl-*.js` 크기 전후).
4. **의존성 정리**: `date-fns`·`@hookform/resolvers`·`next-themes` 제거(`ui/sonner.tsx`는 `ThemeContext` 사용), `framer-motion` → `useReducedMotion`을 `matchMedia` 훅으로 대체 후 제거, shadcn 껍데기 `ui/{command,drawer,calendar,resizable,form}.tsx` + `cmdk`·`vaul`·`react-day-picker`·`react-resizable-panels`·`react-hook-form` 제거(사용처 0건 grep을 REPORT에). `npm ls` 후 lockfile 갱신.
5. **죽은 코드 삭제**(참조 0건 grep 증거 필수, `ARTIFACTS.json`의 files/grep 대상은 **삭제 금지** — `KitchenSpaceScaleWidget.tsx`는 M22 대상이므로 유지): `PlanSummaryDialog`, `PlannerBar`, `ProductDetailPanel`, `AllProductsDialog`, `HomeMinimap`, `TextSizeControl`(home), `HomeConsultModal`, `ShowroomHudCard(+css)`, `DailyPriceBadge`, `FilterHealthGauge`, `FeatureGate`, `ManusDialog`, `hooks/useWishlist`, `lib/siteUrl`, `_core/hooks/useAuth`, `MarkerCropAlignment.css`, **`lib/offlineSyncManager.ts`(사장님 결정: 삭제)** + localStorage 키 `coway_offline_consultation_queue_v1` 정리 코드 1회 실행(`main.tsx`에서 `localStorage.removeItem`).
6. **i18n**: `scripts/check-i18n.mjs`에 "비-ko 로케일 값이 ko와 동일하고 한글 포함" 검사 추가(현재 65키 → 실번역 후 0), TSX 하드코딩 상위 10파일(`HomeQuiz` 31, `ShowroomFloorplanView` 26, `PortalQuoteCard` 25, `BudgetSlider` 23, `PortalPenaltyCalculator` 20, `ProductCompareSheet` 20, `SharedPlanPage` 19, `InstallCheck` 18, `ShowroomTourMode` 16, `MobileProductModelSheetDetail` 15) 키 이관, `App.tsx:47` 로딩 문구, `Home.tsx:44,48` 토스트, `MobileProductModelSheet.tsx:120`. 가드: `scripts/check-i18n.mjs`에 고객 TSX 한글 리터럴 상한 래칫(baseline 현재값, 늘면 FAIL).
7. **네트워크**: `hooks/useFeatureFlags.ts:5` `refetchInterval` 30초 → 5분 + `refetchIntervalInBackground:false`; `SiteFooter`·`DiscountBenefitBanner`의 `systemConfigs.public` 중복 → 상위에서 1회; `useHomeProducts.ts:44` `adminOps.sceneOrders` → `products.sceneOrders`(public, 서버에 이동).
8. **접근성**: `MobileCartSheet.tsx:70,77`·`MyRoomPlacer.tsx:129` `aria-label`, 두 자체 모달을 Radix `Dialog`로(포커스 트랩·ESC), `PortalIntakeForm.tsx:116-133` `htmlFor`/`id`, `SatisfactionCard.tsx:74` `focus-visible` 링, `SelfQuoteSheet.tsx:131` 라벨.
9. **에러·SEO**: `main.tsx:32,40`·`lib/monitoring.ts:18` 콘솔 덤프를 `code`·`path`만으로. `scripts/build-i18n-shells.mjs:75` SITE_URL 없으면 **빌드 실패**(리터럴 노출 방지).
**owns**: `customer-home/client/**`(admin 폴더 제외), `customer-home/shared/productImageManifest/**`, `customer-home/scripts/{r2-upload-products.mjs,check-i18n.mjs,build-i18n-shells.mjs}`, `customer-home/vite/chunks.ts`, `customer-home/package.json`, `customer-home/package-lock.json`, `customer-home/server/routers/products.ts`(sceneOrders 이동만), `_prod_batches/M45/**`
**verify**: `cd customer-home && node scripts/check-i18n.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M45 && npm run harness`

## M46 — 고객 포털 정합
**할 일**
1. **재발급 전달**: `routers/consultationPortal.ts:88-137` reissueLink가 새 토큰을 만든 뒤 상담 문서에 `reissueRequestedAt`·`newPortalToken`을 기록하고, 관리자 인박스/드로어에 **"재발급 요청" 배지 + 새 링크 복사 버튼**(상담원이 문자 수동 발송 — 사장님 결정). 기존 토큰은 **상담원이 복사한 시점에 무효화**(즉시 무효화 금지 — 고객이 옛 링크로 대기 화면을 볼 수 있게). 8개 로케일.
2. **위약금 계산기**: `components/portal/PortalPenaltyCalculator.tsx:21-31` 하드코딩 산식 삭제 → `shared/rentalQuote.ts` `penaltyAt` 사용. `CustomerPortal.tsx:160-164`의 기본값 `termMonths 60`·`monthlyFee 33900` 삭제 → 견적 스냅샷 없으면 계산기 미렌더 + "견적 확정 후 계산할 수 있어요" 안내.
3. **멱등**: `db/satisfaction.ts:22` `add()` → `doc(consultationId).set(..., {merge:true})`; `routers/appointments.ts:134-141` 기존 응답 있으면 갱신. `consultationPortal.recordEvent`가 `consultationId` 직접 수용 → `portalToken` 경로로.
4. **메시지**: 리밋을 `portal_msg:${consultationId}` 단위(15분 20건)로 추가(IP 리밋 유지). 만료/미존재 구분 메시지 2종(`portal.expired` / `portal.notFound`, 8개 로케일), 네트워크 오류는 별도 문구.
5. 테스트: `server/portal.reissue.test.ts`(즉시 무효화 안 됨·복사 후 무효화), `client/src/lib/penaltyCalc.test.ts`(computed vs `penaltyAt` 일치), `server/satisfaction.idempotent.test.ts`.
**owns**: `customer-home/server/routers/{consultationPortal,appointments,portalMessages}.ts`, `customer-home/server/db/{satisfaction,crm}.ts`, `customer-home/server/{portal.reissue,satisfaction.idempotent}.test.ts`, `customer-home/client/src/pages/CustomerPortal.tsx`, `customer-home/client/src/components/portal/**`, `customer-home/client/src/components/admin/{AdminLeadDetailDrawer,LeadMessagesPanel}.tsx`, `customer-home/client/src/pages/AdminInbox.tsx`, `customer-home/client/src/lib/penaltyCalc.test.ts`, `customer-home/client/src/locales/*.json`, `_prod_batches/M46/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M46 && npm run harness`
