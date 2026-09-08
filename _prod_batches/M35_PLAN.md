# M35 — 실사용 차단 요소 제거 (READINESS_AUDIT_20260904 §M35·M36 일부·M38 핵심)

> 이 파일 하나만 붙여넣는다. 순서: **M35a → M35b → M35c → M35d → M35e**. 각 배치 독립 커밋, 끝나면 멈춘다(push 금지).
> 사장님 결정(2026-09-04): ① 문자·알림은 당분간 상담원이 **수동** 발송(자동 연동은 나중) ② 라이트 테마도 **초록**으로 통일, 크림+주황은 옛 모델 ③ **파트너스 앱은 별개 브랜드, 건드리지 않음** ④ 백엔드 3개(Firestore·Supabase·R2) 유지, 대신 Supabase도 잠근다 ⑤ 법정 기재(사업자·보호책임자)는 후순위.
> 근거 문서: `_prod_batches/READINESS_AUDIT_20260904.md`. 각 항목의 file:line은 그 문서와 이 파일에 적힌 것을 **먼저 읽고** 구현한다. 재해석 금지.

## 공통 규칙
- 미커밋 변경 되돌리기 금지(`git checkout -- .`·`stash`·`restore`). owns 밖은 손대지 않는다.
- 커밋은 `git add -- <owns>`. verify 전부 `&&`, 하나라도 exit≠0이면 커밋 금지. 하네스 19게이트 정상.
- `ARTIFACTS.json` 수정 금지. 8개 로케일 문구 변경 시 실번역(ja.json 포함). 세컨드브레인 접근 금지.
- 각 배치 `_prod_batches/<ID>/REPORT.md` + `PROGRESS_ADMIN_2.md` 한 줄. REPORT에는 명령 출력 원문만 인정.

---

## M35a — 거짓 성공 제거 + calendar.ics 차단
**사실**
1. `client/src/components/home/ConsultDialog.tsx:150-151` `onSelectCall={() => {}} onSelectNoCall={() => {}}` — 선택이 어디에도 저장되지 않는다. 서버는 이미 `contactPreference {mode, channels}`를 받고(`server/routers/consultations.ts:60-62`) `mode==="no-call"`이면 비전화 채널로 처리한다(`:121-133`).
2. `client/src/hooks/useHomeDialogs.ts:143-157` payload에 `quoteSnapshot`·`installCheck`·`email`·`contactPreference`가 없고 `preferredChannel:"phone"` 고정. 서버 스키마는 전부 optional로 받을 준비가 돼 있다(`consultations.ts:43,52,54,59,60`).
3. `server/db/crmDispatcher.ts:63-99` `sendQuickSmsTemplate`은 문자를 보내지 않고 활동로그만 남기며 성공 문구를 반환. 호출부 `server/routers/crmDispatcherRouter.ts:31`.
4. `server/db/intakePackets.ts:118-149` `submitIntakeToHq`는 상태를 `submitted-to-hq`로 바꾸고 "코웨이 본사 전산 접수 완료"를 기록한 뒤 **민감정보 봉투를 즉시 삭제**(`:147`). 실제 전송은 없다.
5. `server/_core/app.ts:139-150` `/api/calendar.ics?token=`은 토큰 존재만 확인. `server/db/appointments.ts:135 generateIcsFeed(token)`은 token을 쓰지 않고 전체 예약(이름·전화·주소)을 반환. 클라 `client/src/components/admin/AppointmentCalendar.tsx:24`가 고정 문자열 토큰 사용.
6. `client/src/components/home/SiteFooter.tsx:15-20` businessInfo 미입력 시 `101-86-00000`, `2026-서울강남-0000` 등 가짜 값 노출.
7. "월 0원": `ShowroomRealsceneView.tsx:146` `?? "0"`, `MobileProductModelSheet.tsx:113`, `BudgetSlider.tsx:138`, `PortalQuoteCard.tsx:27`. 게시 시 셀 검증 없음 `server/routers/products.ts:109`.
8. `ShowroomRealsceneView.tsx:110` `categoryProducts[0] ?? products[0]` — 카테고리 상품 없으면 무관 상품 담김.
9. 포털 링크 재발급 경로 없음. `ko.json:506` "받은 안내 메시지의 링크" — 존재하지 않는 메시지 지칭.
**할 일**
1. `ConsultDialog`에 `contactMode` 상태(`"call" | "no-call" | null`)를 두고 `ConsultEntryChooser`의 두 콜백이 그 값을 세팅. `useHomeDialogs` 제출 payload에 `contactPreference: { mode, channels: mode==="no-call" ? ["sms","portal"] : ["phone"] }`, `preferredChannel: mode==="no-call" ? "sms" : "phone"`, `quoteSnapshot`(현재 계산된 견적 객체 — `CartBenefitCalculator`/`computeRentalQuote` 결과를 `QuoteSnapshotSchema` 형태로), `installCheck`(있으면), `email`(입력 필드 있으면) 전달. 모드 미선택 시 기존 동작(전화).
2. 문자: `crmDispatcherRouter.sendQuickSms`를 **`prepareSmsTemplate`**로 개명. 반환은 `{ text, phoneMasked }`. 활동로그 body는 "문자 문구 생성(수동 발송)". 관리자 UI 버튼 "문자 발송" → "문자 문구 복사"(클립보드 복사 + 토스트 "복사됨. 상담원 휴대폰으로 발송하세요"). 8개 로케일 키 갱신. 옛 `sendQuickSms` 이름은 남기지 않는다(호출부 전수 grep).
3. 본사 접수: `submitIntakeToHq`의 로그 문구를 "본사 접수 준비 완료(수동 이관 대기)"로. 봉투 삭제는 **새 mutation `intake.confirmHqTransferred`**(firebaseAgentProcedure, 감사로그)로 분리해 상담원이 본사 전산 입력을 끝내고 눌렀을 때만 삭제. 관리자 UI에 그 버튼 추가(`LeadIntakePanel.tsx`). 상태값 `submitted-to-hq`는 유지, 새 상태 `hq-transferred` 추가.
4. calendar.ics: 라우트를 `managerProcedure` 수준으로 잠근다. 구현: `CALENDAR_FEED_SECRET` env(32자↑, 프로덕션 필수 — `env.ts` 필수 목록에 추가, `.env.example`에 추가)로 `HMAC(assigneeId|expiresAt)` 서명 토큰을 tRPC `appointments.issueCalendarToken`(managerProcedure)이 발급. 라우트는 서명·만료 검증 후 **그 assigneeId의 예약만** 반환, 본문의 전화는 마스킹(`maskPhoneNumber`), 주소는 시/구까지만. `AppointmentCalendar.tsx`는 발급 API로 URL을 받는다. 고정 문자열 토큰 제거.
5. 푸터: 값이 없는 항목은 **줄 자체를 렌더하지 않는다.** 폴백 문자열 전부 삭제. `companyName`만 없으면 "코웨이 공식 판매 파트너" 유지 가능.
6. "월 0원": 공용 헬퍼 `client/src/lib/priceLabel.ts` `formatMonthlyOrInquiry(amount|null)` → 금액 없으면 로케일 키 `price.inquiry`("가격 문의") 반환. 4곳 치환. 서버 `products.upsert`에 `status==="active"`면 `priceTable.cells` 1개 이상 필수(zod refine, 메시지 "게시 상품은 가격 셀이 1개 이상 필요합니다").
7. 장바구니: `matchedProduct`가 없으면 담기 버튼 `disabled` + 툴팁 키 `realscene.noProductForCategory`.
8. 재발급: publicProcedure `consultationPortal.reissueLink`(입력 `phone`, IP 리밋 3회/시간 + 전화 해시 리밋). 30일 내 그 전화의 최신 상담이 있으면 **새 portalToken 발급(구 토큰 무효화)** 후 `{ ok: true }`만 반환(토큰은 반환하지 않는다 — 상담원이 CRM에서 새 링크를 보고 수동 전달). 존재 유무와 무관하게 동일 응답(열거 방지). 고객 화면 `ko.json:506` 문구를 "링크를 잃으셨나요? 전화번호를 입력하면 상담원이 다시 보내드립니다"로 + 입력 UI. 8개 로케일. `public-procedures.json`에 `consultationPortal.reissueLink` 추가(이 배치의 owns에 포함).
9. 테스트: `server/consultations.contactPreference.test.ts`(no-call 제출 → 저장된 `preferredChannel!=="phone"`), `server/calendarFeed.test.ts`(잘못된 서명 401, 만료 401, 다른 assignee 예약 미포함, 전화 마스킹), `client/src/lib/priceLabel.test.ts`, `server/intake.hqTransfer.test.ts`(submit 후 봉투 존재, confirm 후 부재).
**owns**: `customer-home/client/src/components/home/{ConsultDialog,ConsultEntryChooser,SiteFooter}.tsx`, `customer-home/client/src/hooks/useHomeDialogs.ts`, `customer-home/client/src/components/home/1an/{ShowroomRealsceneView,MobileProductModelSheet}.tsx`, `customer-home/client/src/components/home/BudgetSlider.tsx`, `customer-home/client/src/components/portal/**`, `customer-home/client/src/components/admin/{AppointmentCalendar,LeadIntakePanel,LeadMessagesPanel}.tsx`, `customer-home/client/src/lib/priceLabel.ts`, `customer-home/client/src/lib/priceLabel.test.ts`, `customer-home/client/src/locales/*.json`, `customer-home/server/routers/{consultations,consultationPortal,crmDispatcherRouter,intake,appointments,products}.ts`, `customer-home/server/db/{crmDispatcher,intakePackets,appointments,crm}.ts`, `customer-home/server/_core/{app,env}.ts`, `customer-home/.env.example`, `customer-home/scripts/harness/public-procedures.json`, `customer-home/server/{consultations.contactPreference,calendarFeed,intake.hqTransfer}.test.ts`, `_prod_batches/M35a/**`
**verify**: `cd customer-home && npm run check && npx vitest run && node scripts/harness/scan-public-procedures.mjs && node scripts/check-artifacts.mjs M35a && npm run harness`

## M35b — 정산 CSV 정직화
**사실**: `server/db/partnerSettlementExport.ts:44` 전체 usages 합산(year/month 미사용), `:52-53,127-128` 은행·계좌 하드코딩. 계좌 수집 필드 없음. 민감정보 봉투(`SENSITIVE_ENVELOPE_KEY`)는 이제 프로덕션 필수라 사용 가능.
**할 일**
1. 파트너 계좌: `partnerPortal.saveBankAccount`(publicProcedure, 포털 토큰 필수, 은행명 enum + 계좌번호 숫자·하이픈 8~20자) → 봉투 암호화 저장(`sensitiveEnvelope` 기존 모듈 사용, 컬렉션 `partnerBankAccounts/{partnerId}`). 포털 화면에 입력 폼(마스킹 표시 `***-1234`). 관리자 `partnerAdmin.revealBankAccount`(presidentProcedure, 감사로그).
2. export: `year/month`로 usages 필터(KST 월 경계 — `shared/kst.ts`에 `monthKeyKst(date)`·`ymdKst(date)` 신설, 이 배치에서 export와 `partnerAdmin.ts:171` 기본 yearMonth에만 적용. 나머지 KST 누수는 M36). 계좌는 봉투에서 복호화(president만 export 가능하도록 라우터 절차 상향), 없는 파트너는 `계좌 미등록`으로 표기하고 REPORT 상단에 "미등록 N명" 요약 반환.
3. 테스트: `server/partnerSettlementExport.test.ts`(다른 달 usage 제외, 계좌 미등록 표기, 하드코딩 문자열 `123-****-5678` 부재), `shared/kst.test.ts`(KST 1일 00:30 = 해당 월, UTC 기준 전월 케이스).
**owns**: `customer-home/server/db/{partnerSettlementExport,partnerBankAccounts}.ts`, `customer-home/server/routers/{partnerPortal,partnerAdmin,partnerSettlementRouter}.ts`, `customer-home/shared/kst.ts`, `customer-home/shared/kst.test.ts`, `customer-home/server/partnerSettlementExport.test.ts`, `customer-home/client/src/pages/PartnerPortal*.tsx`, `customer-home/client/src/components/partner/**`, `customer-home/client/src/locales/*.json`, `customer-home/scripts/harness/public-procedures.json`, `_prod_batches/M35b/**`
**verify**: `cd customer-home && npm run check && npx vitest run && node scripts/harness/scan-public-procedures.mjs && node scripts/check-artifacts.mjs M35b && npm run harness`

## M35c — 배포 직후 터지는 것 (인덱스·근태·트랜잭션·sitemap)
**사실**: `firestore.indexes.json` 없음(`firebase.json`에 rules만). 근태 쓰기 `agentAttendances`/`openId`(`db/attendance.ts:30,48`) vs 읽기 `attendance`/`userId`(`db/autoAssign.ts:118`, `db/metrics.ts:127`). `db/attendance.ts:48,59`가 `users.doc(openId).set()`으로 유령 문서 생성(정규는 `admin.users.ts:34` 자동ID). 락 `db/consultationLocks.ts:11-30` 무트랜잭션(같은 로직의 트랜잭션 구현이 `db/leadInbox.ts:89`에 있음). 중복 리드 `db/autoAssign.ts:51-64` 읽고-쓰기. `dist/sitemap.xml`이 `rental-guide.example.com`(`scripts/build-sitemap.mjs`는 `SITE_URL` 없으면 스킵해야 하는데 예시 도메인이 산출됨 — 원인 확인).
**할 일**
1. `firestore.indexes.json` 작성: `server/**/*.ts`의 `.where(` 2개 이상 또는 `.where(`+`.orderBy(` 조합을 전수 grep해 표로 REPORT에 붙이고, 각 조합을 인덱스로 정의. `firebase.json`에 `"indexes": "firestore.indexes.json"` 추가. **배포는 하지 않는다**(사장님이 `firebase deploy --only firestore:indexes`). 검증 스크립트 `scripts/harness/check-indexes.mjs`: 코드의 복합 쿼리 조합이 indexes.json에 전부 있는지 비교 → 하네스 20번째 게이트.
2. 근태: 컬렉션 `agentAttendances`·필드 `openId`로 읽기 쪽을 맞춘다(쓰기 쪽이 실데이터). `attendance.ts:48,59`의 `users.doc(openId).set()` 제거 → `upsertUser`(기존 함수) 사용.
3. 락: `consultationLocks.ts`를 `leadInbox.ts:89`의 트랜잭션 구현을 호출하도록 교체(중복 구현 삭제). 중복 리드 `reapplyCount`는 `FieldValue.increment(1)`, 병합 시 새 희망일시·플랜을 활동로그로 남긴다(현재는 폐기).
4. sitemap: `build-sitemap.mjs`에서 `SITE_URL`과 `VERCEL_PROJECT_PRODUCTION_URL` 둘 다 없으면 **생성 스킵 + 기존 dist/sitemap.xml 삭제**. `example.com`이 산출물에 있으면 빌드 실패시키는 검사를 `scripts/check-artifacts.mjs`가 아니라 `build-sitemap.mjs` 끝에 넣는다. `client/public/robots.txt`에 `Sitemap:` 줄은 SITE_URL 있을 때만 주입.
5. 테스트: `server/attendance.test.ts`(기록 후 onlyOnDuty 후보에 포함), `server/consultationLocks.test.ts`(동시 2회 acquire → 1개만 성공, 기존 leadInbox 테스트 재사용 가능), `scripts/harness/check-indexes.test.mjs`(누락 조합 → exit 1).
**owns**: `firestore.indexes.json`, `firebase.json`, `customer-home/scripts/harness/{check-indexes.mjs,check-indexes.test.mjs}`, `customer-home/scripts/harness.mjs`, `customer-home/scripts/build-sitemap.mjs`, `customer-home/client/public/robots.txt`, `customer-home/server/db/{attendance,autoAssign,metrics,consultationLocks,leadInbox}.ts`, `customer-home/server/{attendance,consultationLocks}.test.ts`, `_prod_batches/M35c/**`
**verify**: `cd customer-home && node scripts/harness/check-indexes.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M35c && npm run harness`

## M35d — 초록 브랜드 통일 (customer-home만, 파트너스 제외)
**사실**: `client/src/index.css:27` `:root --primary: oklch(0.61 0.142 42)`(주황), `--ring` 동일. 다크 쇼룸 `:28` `--primary:#2e7d52`. 오프브랜드: cyan `BundleUpsellChip.tsx:59-76`, `ReferralBanner.tsx:60-70`, `SiteFooter.tsx:29-50`, `FilterHealthGauge.tsx:31`; rose `LegalPage.tsx:51`, `FamilyVotes.tsx:41,58`, `SharedPlanPage.tsx:123`; blue `NotFound.tsx:43`; slate 다크 `LegalPage.tsx:24`. 색 리터럴 `HomeUx.css` 173·`index.css` 115·`MobileCartSheet.css` 75·`MobileProductModelSheet.css` 50·`HousingSelectionScreen.css` 35·`ShowroomRealsceneView.css` 30. 폰트 `index.css:29,80,87`(Pretendard + Noto Serif KR), `CustomerPortal.css` h1 Georgia. 8~10px 텍스트: `CustomerPortal.css` 8건, `HomeUx.css` 17건, `index.css` 22건, `text-[10px]` `InstallCheck.tsx` 11·`BudgetSlider.tsx` 10.
**할 일**
1. `:root` 라이트 토큰을 초록 계열로 재정의(값은 클로드 확정): `--primary: #2e7d52; --primary-foreground: #ffffff; --ring: #2e7d52; --accent: #e3eee3; --accent-foreground: #1f4d35; --success: #326746; --success-foreground: #e3eee3;` 배경·카드는 크림 유지하되 채도 낮춤 `--background: #f6f7f4; --card: #ffffff; --muted: #eef1ec; --border: #d9e1da;` 텍스트 `--foreground: #1c2a22; --muted-foreground: #5b6b62;`. `--accent-orange: #ea580c`는 **경고·강조 1색으로만** 유지(`:root`에도 정의).
2. 오프브랜드 클래스 치환: `cyan-*` → `text-primary`/`bg-primary`/`border-primary`, `rose-*` → `text-destructive`, `bg-blue-600` → `bg-primary`, `LegalPage`는 `slate-*` 전부 제거하고 루트에 `data-theme="showroom"`.
3. 색 리터럴: 위 6개 CSS 파일의 `#hex`·`rgb(`·`oklch(` 리터럴을 토큰으로 치환. 브랜드 초록 `#34d399`·`#10b981`·`#2e7d52`는 `--brand-green-300/500/600` 토큰으로 정의 후 치환(리터럴 0건 목표). `client/src/lib/colorLiteralGuard.test.ts` 범위를 `.css`까지 확장, 허용 파일은 `index.css`(토큰 정의부)만.
4. 폰트: 세리프는 Noto Serif KR 1종. `CustomerPortal.css` Georgia 제거. `--font-sans`·`--font-serif` 토큰 정의.
5. 고객 화면 최소 폰트 12px, 캡션 11px: `font-size: 8px|9px|10px`·`text-[8px|9px|10px]` 전수 치환. 가드 테스트 `client/src/lib/minFontGuard.test.ts`(client/src/**에서 위 패턴 0건, `components/ui/*` 제외).
6. radius 토큰 4단(`--radius-sm 6px / --radius-md 10px / --radius-lg 14px / --radius-full 999px`)으로 위 6개 CSS의 리터럴 radius 치환.
7. REPORT: 치환 전후 `grep -c` 수치 표(파일별 리터럴 수), 스크린샷은 클로드가 실측.
**owns**: `customer-home/client/src/index.css`, `customer-home/client/src/pages/{HomeUx,CustomerPortal}.css`, `customer-home/client/src/pages/{LegalPage,NotFound,SharedPlanPage}.tsx`, `customer-home/client/src/components/home/**/*.{tsx,css}`(`components/ui/**` 제외), `customer-home/client/src/components/portal/**`, `customer-home/client/src/lib/{colorLiteralGuard,minFontGuard}.test.ts`, `_prod_batches/M35d/**`
**verify**: `cd customer-home && npm run check && npx vitest run client/src/lib && npm run build && node scripts/check-artifacts.mjs M35d && npm run harness`

## M35e — Supabase 잠금 + 관측성 배선
**사실**: `server/_core/supabase.ts:17,116-118` service_role 없으면 anon 키로 조용히 강등. RLS 여부는 코드로 알 수 없음. `client/src/components/ErrorBoundary.tsx:19` `componentDidCatch` 없어 Sentry 미보고. `server/_core/monitoring.ts:6-9` `beforeSend` 없음(상담 예외에 PII 포함 가능). `server/_core/track.ts:22` `hashIp` 고정 salt, `:37,63` 에러 원문 반환.
**할 일**
1. Supabase: 프로덕션에서 `SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY` 없으면 **미러 기능을 명시적으로 비활성**(`supabaseMirrorEnabled=false`, health verbose에 `supabase: "disabled"`)하고 anon 폴백 코드 삭제. 동기화 실패는 기존 `sync_failures`에. `docs/SUPABASE_RLS.md`에 필요한 RLS 정책 SQL(leads·sync_failures: service_role만 read/write) — **적용은 사장님이 Supabase 콘솔에서**, REPORT에 그 사실 명시.
2. Sentry: `ErrorBoundary`에 `componentDidCatch` → `captureClientError`. 서버 `beforeSend`에서 `phone|email|name|address` 키 마스킹(공용 `maskPii` 함수 `shared/pii.ts` 신설, ICS·로그에도 사용).
3. `hashIp`: `HMAC-SHA256(ip, IP_HASH_SECRET + ymdKst())`. `IP_HASH_SECRET` 프로덕션 필수(env.ts, .env.example). 에러 응답은 `{ error: "BAD_REQUEST" }` 코드만.
4. 테스트: `shared/pii.test.ts`, `server/track.test.ts`(다른 날 다른 해시, 에러 본문에 zod 구조 없음).
**owns**: `customer-home/server/_core/{supabase,monitoring,track,env,health}.ts`, `customer-home/client/src/components/ErrorBoundary.tsx`, `customer-home/client/src/lib/monitoring.ts`, `customer-home/shared/pii.ts`, `customer-home/shared/pii.test.ts`, `customer-home/server/track.test.ts`, `customer-home/docs/SUPABASE_RLS.md`, `customer-home/.env.example`, `_prod_batches/M35e/**`
**verify**: `cd customer-home && npm run check && npx vitest run && node scripts/check-artifacts.mjs M35e && npm run harness`

## 완료 후
`PROGRESS_ADMIN_2.md` 5줄, REPORT 5개. push 금지. **M35a·M35e가 프로덕션 필수 env를 2개 추가한다: `CALENDAR_FEED_SECRET`, `IP_HASH_SECRET`** — REPORT 맨 위에 굵게. 클로드 검수 후 사장님이 Vercel에 넣고 push.
