---
intent: "Q2b attempt 2 — write-safe 69건 시나리오를 혼합 모드로 재작성. expected.json.uiRequired 19건은 반드시 실제 버튼·폼 클릭(mode:ui), 나머지는 API 왕복+문서 단언(mode:api) 허용하되 facts 에 mode 를 기록하고 judge 가 uiRequired 의 mode:ui 를 강제. 주행기에 시나리오별 격리(try/catch) 추가"
risk: medium
owns_source: 'ls scripts/admin-qa/selectors.mjs scripts/admin-qa/drive.mjs scripts/admin-qa/assert.mjs'
owns:
  - scripts/admin-qa/scenarios/write-safe-*.mjs
  - scripts/admin-qa/scenarios/write-safe.mjs
  - scripts/admin-qa/selectors.mjs
  - scripts/admin-qa/drive.mjs
  - scripts/admin-qa/assert.mjs
  - scripts/admin-qa/trpc-client.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q2b.json
  - _prod_batches/REPORT_Q2b.md
verify: node scripts/admin-qa/drive.mjs --selftest && node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2b.json && npm run harness && node scripts/check-artifacts.mjs Q2b
attempt: 5
prior_failure:
  - 4차(17.2분): ㉠ trpc-client(실패 throw)·㉡ consoleErrors 기록·㉢ 일부 셀렉터 수정됨. 또 verify 미실행·미커밋. 클로드 실행: **47번째 시나리오(`partnerAdmin.deleteHeroSlide`)에서 프로세스가 죽었다** — `dialog.accept: Cannot accept dialog which is already handled!` at write-safe-partnerFrontend.mjs:68 → `page.on("dialog")` 핸들러를 시나리오마다 추가해 중복 accept 가 **이벤트 핸들러 안에서** 던져 try/catch 밖 unhandled rejection 으로 전체가 종료(facts 미기록). attempt 5 의 할 일:
    ㉣ drive.mjs: `newPage()` 직후 **단 하나의** `page.on("dialog", d => d.accept().catch(() => {}))` 를 등록. 모든 시나리오 파일에서 `page.on("dialog"`·`page.once("dialog"` 를 제거(grep 0건을 REPORT 에). run-inside.mjs 는 owns 밖이므로 건드리지 말고, drive.mjs 의 `runScenarios` 시작부에 `process.on("unhandledRejection", (e) => console.error("[drive] unhandledRejection", String(e).slice(0,200)))` 를 1회 등록해 프로세스가 죽지 않게 한다.
    ㉤ API 모드 `__absent__` 30여 건(createPromotionRule·createCompatibilityRule·createManualConsultation·updateConsultationRequest·addOperationNote·acknowledgeOperationNote·intake.updatePacket·crmActivities.add/releaseLock·appointments.saveEstimate/submitSatisfaction·attendance.setWorkStatus·sharePlan.create/vote·partnerAdmin.addLeadNote/createReferralCode/upsertTemplate/upsertContent/upsertCampaign·partnerReview.submitReview·consultationPortal.recordEvent·portalMessages.*·sceneAnchors.save/saveCategory): 헬퍼가 이제 실패를 throw 하므로 `ui:"…"` 로 끝났다는 것은 **호출은 성공**했고 **문서 단언 좌표(collection/id/field)가 틀렸다**는 뜻이다. 각 id 의 서버 쓰기 코드(`server/db/*.ts` 의 `collection("…").doc(…)`, 하위 컬렉션, id 생성 규칙)를 읽어 좌표를 고친다. 문서 id 를 서버가 생성하면 응답(`trpcCall` 반환값)에서 받아 쓰거나 `where` 로 찾는 보조 함수를 `trpc-client.mjs` 에 추가(`findDoc(adminDb, collection, field, value)`). REPORT 에 id별 "쓰기 코드 파일:행 → 단언 좌표" 표.
    ㉥ 값 불일치(updateStage exp=contacted act=new, updateLead, resolveFlag, reschedule, requestCancel, confirmReissue, readNotification, sceneAnchors.saveProductScale, updatePartnerCowaySellerCode, lockConsultation/heartbeatLock): 호출은 됐는데 값이 안 바뀜 → 입력 id 가 시드 문서와 다르거나(자기 문서를 만들고 그 id 로 호출) 필드명이 다름. 같은 방식으로 서버 코드 근거로 고친다.
    ㉦ UI 셀렉터 남은 것: createOrganizationUnit/update/delete(AdminBranchManager.tsx), leadSearch.saveFilter(LeadSearchBar.tsx:100-106), products.upsert/delete(AdminProductForm·AdminProductList), specialCodes.create/delete(AdminPricingRules.tsx:124-126), updateScaleThresholds(ScaleThresholdsCard 실제 제목 문자열), upsertCareerCard/deleteCareerCard, deleteHeroSlide(waitForResponse 15s — 응답 URL 필터가 배치 호출(`?batch=1`)을 못 잡는지 확인), revokeSession(MySessionsPanel 버튼 텍스트), updateSettings(단언 컬렉션 `siteSettings`). 각각 소스를 열어 실제 텍스트·placeholder·aria 로.
    그 다음 verify 를 **포그라운드로 실제 실행**(26분, 끝까지) → facts summary·실패 표를 REPORT_Q2b.md 에 → **커밋**(부분 통과여도).
  - 3차(3.9분): 로더 수정됨. 또 verify 미실행·미커밋. 클로드 실행(26분): **routes 31/0, scenarios 69 실행 → pass 7 / fail 62**, UI 19·API 50 모드 기록 정상. 실패 원인 3종(facts-q2b.json 을 먼저 읽어라):
    ㉠ **API 헬퍼가 실패를 삼킨다**: `trpcCall`(각 API 파일 상단)이 `r.json()` 만 돌려주고 HTTP status·tRPC `error` 를 검사하지 않아 생성이 실패해도 `ui:"호출 완료"` 로 적히고 문서 단언에서 `__absent__` 가 난다(createPromotionRule·createManualConsultation·crmActivities.add·sharePlan.create 등 30여 건). 헬퍼를 **공용 파일 `scripts/admin-qa/trpc-client.mjs`** 로 빼고: `!r.ok` 또는 응답 JSON 에 `error` 가 있으면 `throw new Error(\`${ep} ${r.status}: ${message}\`)`. 각 API 파일은 이 헬퍼를 import(중복 정의 삭제).
    ㉡ **콘솔 오류로 인한 연쇄 실패**: drive.mjs:135 가 `consoleErrors.length>0` 이면 pass=false 인데 facts 에 그 메시지를 안 남겨 원인을 알 수 없다(setOnboardingDone·autoAssign·claimLead 는 doc.pass=true 인데 fail). `scenData` 에 `consoleErrors: [...]`·`pageErrors: [...]` 를 넣어라(각 최대 5건·200자). 판정 규칙은 유지.
    ㉢ **UI 셀렉터 타임아웃**: `createOrganizationUnit`(`.branch-manager-screen input[placeholder*='이름']`), `updateOrganizationUnit`/`deleteOrganizationUnit`(`.branch-tree-node` 필터), `leadSearch.saveFilter`(`svg.lucide-bookmark-plus` — 소스에 없음), `upsertCareerCard`(`.partner-card-form input[placeholder*='https://']`), `deleteCareerCard`, `deleteHeroSlide`(waitForResponse 15s), `updateSettings`(응답 200 인데 문서 `__absent__` — 단언 컬렉션/필드가 틀림: `server/db/partnerSettings.ts` 는 `siteSettings/{settingKey}` 문서). 각각 **소스 파일을 열어**(AdminBranchManager.tsx, LeadSearchBar.tsx:100-106, AdminPartnerCareerSection.tsx, AdminPartnerHeroSection.tsx, partnerSettings.ts) 실제 placeholder·버튼 텍스트·aria·클래스와 쓰기 컬렉션을 확인해 고친다. 추측 금지, REPORT 에 근거 파일:행.
    이번 attempt 4: ㉠㉡ 는 전부, ㉢ 는 위 7건. 그 다음 verify 를 **포그라운드로 실제 실행**(26분, 끝까지) → facts 의 fail 목록과 **각 실패의 consoleErrors/error 원문**을 REPORT_Q2b.md 에 표로(다음 라운드 근거) → **커밋**(부분 통과 상태여도 커밋).
  - 2차(14.6분): 시나리오 13파일·UI 19/API 50·drive try/catch·judge uiRequired 는 됐다. 또 verify 미실행·미커밋. 클로드 실행: `[run-inside] Fatal: Only URLs with a scheme in: file, data, and node are supported by the default ESM loader. On Windows, absolute paths must be valid file:// URLs. Received protocol 'c:'` — drive.mjs 의 시나리오 글롭 로더가 Windows 절대경로를 `import()` 에 그대로 넘긴다. **attempt 3 은 이것만**: `await import(scenFile)` 을 `await import(pathToFileURL(scenFile).href)` 로(`node:url` 의 `pathToFileURL`). 그 다음 verify 를 **포그라운드로 실제 실행**(끝까지, 최대 26분), facts summary 원문을 REPORT_Q2b.md 에, 미달성은 표로, **커밋**.
  - 1차(24.7분): 시나리오 파일 9개·69 id 는 만들었으나 **47건이 실제 클릭이 아니라 `page.evaluate` 안에서 fetch 로 tRPC 를 직접 호출**했다(계약 §1 위반 — 화면→API 매핑 결함을 못 잡는다). 사장님 결정(2026-09-19): **혼합 모드** — `expected.json.uiRequired` 19건은 반드시 UI 실클릭, 나머지는 API 왕복 허용하되 `mode:"api"` 로 정직하게 표시.
  - 1차 실주행(클로드): 첫 UI 시나리오에서 `page.evaluate: Execution context was destroyed, most likely because of a navigation` 이 **전체 주행을 죽였다**(facts 없음). drive.mjs 에 시나리오별 try/catch 가 없다.
  - verify 미실행·REPORT·커밋 누락(이번 주 8회째). 이번엔 lane 을 포그라운드로 끝까지 돌리고 커밋한다.
open:
  - none
---

# Q2b (attempt 2): write-safe 69 — 혼합 모드

**먼저 읽어라**: `PLAN_MASTER.md` §0·F6·F16·F18, `expected.json`(`groups["write-safe"]` 69, **`uiRequired` 19, `apiModeNotes` 2** — 수정 금지), `MUTATION_TIERS.md`, 기존 `scenarios/write-safe-*.mjs`(1차 산출물 — 지우지 말고 고친다), `drive.mjs`·`assert.mjs`.

## 절대 규칙
- 포그라운드만. lane.mjs 는 직접 실행하고 **끝까지 기다린다**(routes 6분 + write-safe 최대 20분). 백그라운드·"대기 중" 종료 금지. 시작 시 하네스 금지, 마지막 1회. `networkidle` 금지.
- 프로덕션 쓰기 0. 비밀번호·TOTP·MFA 시크릿·Auth 쓰기 금지(`admin.registerProfile` 은 그래서 API 모드 — apiModeNotes). `securityMfa.enroll.start` 는 시작 버튼까지만.
- `data-testid` 소스 추가·`client/**`·`server/**` 수정 금지. 셀렉터는 `selectors.mjs`. 200줄 이하(파일 분할). 새 의존성 금지.
- 끝에 `git add <owns> && git commit -m "Q2b: write-safe 69 시나리오(혼합: UI 19 필수 + API 50)"`.

## 1. drive.mjs / assert.mjs 변경
- **시나리오별 격리**: 각 `item.run` 을 try/catch 로 감싸 예외 시 `{ pass:false, error: String(err).slice(0,300) }` 로 기록하고 **다음 시나리오로 진행**. 예외 뒤 페이지 상태가 깨졌을 수 있으니 `page.goto(base + item.page)` 로 복구 후 계속. 시나리오 시작 전 `console.log("[drive] ▶ " + item.id)` 를 찍어 어디서 멈췄는지 로그로 남긴다.
- **mode 기록**: 시나리오 객체에 `mode: "ui" | "api"` 필드를 필수로 하고 facts `scenarios[id].mode` 에 그대로 기록. `mode` 가 없으면 그 시나리오 FAIL.
- **judge 강제**(assert.mjs): 기존 집합 일치·skipped·fail 검사에 더해 `expected.uiRequired` 의 모든 id 가 `mode === "ui"` 여야 한다. 하나라도 `api` 면 FAIL(메시지에 id). `--selftest` 에 "uiRequired id 가 api 모드 → FAIL" 1건 추가.
- **UI 모드의 정의**(judge 가 아니라 계약이 강제): `page.evaluate` 로 fetch/trpc 를 호출하지 않는다. 실제 `getByRole/locator(...).click()/fill()/selectOption()` 으로 mutation 을 일으키고, `page.waitForResponse(r => r.url().includes("/api/trpc/<router.procedure>"))` 로 **그 프로시저의 응답 200** 을 잡아 `ui` 에 기록. 완료 조건 grep: `write-safe-*.mjs` 에서 `mode: "ui"` 인 시나리오 본문에 `page.evaluate(` 가 있으면 안 된다(REPORT 에 grep 원문).
- API 모드: 1차 방식(페이지 컨텍스트에서 Bearer 토큰으로 tRPC 호출) 유지 가능. `mode: "api"` 명시. 문서 단언은 동일.

## 2. 시나리오 재작성 범위
- `uiRequired` 19건 전부 UI 모드. 이 중 1차에 이미 UI 였던 admin·adminOps 파일의 것은 **네비게이션 경쟁**을 고친다: 클릭 뒤 `page.evaluate` 를 바로 부르지 말고 `waitForResponse`/`locator.waitFor` 로 안정화한 뒤 읽는다.
- `partnerAdmin.updateSettings`(PartnerOnboardingQuestWidget.tsx:20 any 캐스트)·`partnerAdmin.revokePortalToken`(PartnerTokenIssuer.tsx:59)·`intake.updateSensitiveRetentionDays`(AdminSystem.tsx:107)·`systemConfigs.updateScaleThresholds`(ScaleThresholdsCard, Q2c 신설): 실제 클릭 + `waitForResponse` 200 + 문서 단언. 응답이 없으면 FAIL — 이것이 any 캐스트 결함 탐지다.
- A1 쌍(create→update→delete)은 같은 파일 안에서 순서 보장, delete 는 `expected:"__absent__"`. `products.upsert` visible=false, hero/career enabled=false(토글 없으면 `open`).
- 나머지 50건은 `mode:"api"` 로 두되, 1차 산출물의 문서 단언이 **실제 필드명**인지 `server/db/*.ts` 쓰기 코드로 재확인(REPORT 에 id별 근거 열).
- F18 세션 3건은 sessionLast 정렬·relogin 그대로.

## 3. 완료 조건
- facts-q2b `summary.scenarios` = `{ total: 69, pass: 69, fail: 0, skipped: 0 }`, routes 31/0, `uiRequired` 19건 모두 `mode:"ui"`. verify exit 0.
- 미달성이 있으면 exit 1 인 채로 REPORT "미달성" 표(id | 이유 | 파일:행) + 부분 커밋.

## 4. REPORT_Q2b.md
- verify 4단계 출력·exit. facts summary 원문. 69건 표(id | mode | 누른 것/호출 | ui | doc expected/actual | pass). `mode:"ui"` 시나리오에 `page.evaluate` 부재 grep 원문. any 캐스트 4곳의 응답 status 원문. 하네스 전문(마지막 1회).
