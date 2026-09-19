---
intent: "관리자 전수 검증 Q4 — C 계층(비가역·파괴·민감정보) 40건과 D 계층(외부 시스템 경유) 18건 중 화면이 있는 mutation 을 에뮬레이터 레인에서 실제 클릭해 사후 상태·부수효과 0회·폴백 경로를 단언하는 시나리오. 에뮬레이터라 눌러도 된다"
risk: medium
owns_source: 'ls scripts/admin-qa/selectors.mjs scripts/admin-qa/assert.mjs'
owns:
  - scripts/admin-qa/scenarios/destructive-*.mjs
  - scripts/admin-qa/scenarios/external-*.mjs
  - scripts/admin-qa/selectors.mjs
  - scripts/admin-qa/assert.mjs
  - scripts/admin-qa/trpc-client.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q4.json
  - _prod_batches/REPORT_Q4.md
verify: node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios destructive,external --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q4.json && npm run harness && node scripts/check-artifacts.mjs Q4
attempt: 7
prior_failure:
  - 6차(4.9분): trpcCallNode 반영, revokePortalToken PASS. 클로드 실행: **57/58**. 마지막 1건 `intake.updateSensitiveRetentionDays` 의 원인은 셀렉터다(destructive-intakeApi.mjs:96-99): `page.locator("div").filter({ has: input }).first()` 는 그 input 을 **포함하는 모든 div 중 문서 순서 첫 번째 = 최상위 컨테이너**를 잡는다 → `card.locator("button").first()` 가 페이지의 **첫 버튼(사이드바 등)** 을 클릭해 요청이 안 나간다(콘솔·http 0건이 그 증거). attempt 7 의 할 일(이것만): 카드 루트는 `AdminRetentionCard.tsx:38` 의 `div.rounded-xl` 이므로 `page.locator("div.rounded-xl", { has: page.locator("input[type='number'][min='30'][max='90']") }).first()` 로, 저장 버튼은 그 카드 안 `button[type='button']` (isPresident 일 때만 렌더, :57) 의 `.first()`. 나머지 흐름(정상 45 → 거부 20)은 유지. 그 다음 verify(`--scenarios routes-all,destructive,external`) **실제 실행** → REPORT append → **커밋**.
  - 5차(6.3분): 거부 경로 재작성 반영. verify 미실행·미커밋. 클로드 실행: **56/58**, 같은 2건이 다른 이유로 실패:
    ① `partnerAdmin.revokePortalToken`: 정상 경로 200·문서 단언 PASS, 거부 경로(잘못된 jti → 404) 도 의도대로 동작했으나 **그 404 가 브라우저 콘솔 "Failed to load resource 404" 로 남아 drive 의 콘솔 오류 규칙에 걸려 FAIL**. 해결: `trpc-client.mjs` 에 **Node 측 호출** `trpcCallNode(page, ep, body)` 를 추가(`getAuthToken(page)` 로 Bearer 토큰만 얻고 Node `fetch` 로 `http://localhost:<port>/api/trpc/<ep>` 호출 — 브라우저 콘솔에 남지 않는다; base 는 run 인자 `base` 사용). 거부 경로 호출은 전부 `trpcCallNode` 로(이 시나리오뿐 아니라 destructive/external 의 거부 경로 API 호출 전부 점검 — 콘솔 4xx 노이즈 제거).
    ② `intake.updateSensitiveRetentionDays`: 거부 경로(20 입력 → 토스트) 뒤 정상 경로(45 입력 → 저장)에서 `waitForResponse` 15s 타임아웃, httpErrors 0. 4차에서는 정상 경로만 있을 때 200 이었다 → 거부 경로 뒤 상태가 남는다(`saving` 잠김·입력 커밋 안 됨·같은 버튼 disabled). 해결: **정상 경로를 먼저**, 거부 경로를 뒤에(문서 값이 45 로 유지됨을 마지막에 단언). 그리고 45 입력은 `fill` 뒤 `input.press("Tab")` 또는 `dispatchEvent("change")` 로 커밋, 저장 버튼은 `toBeEnabled` 대기 후 클릭. 실패 시 버튼 `disabled` 상태·입력값을 error 문자열에 포함.
    그 다음 verify(`--scenarios routes-all,destructive,external`) **실제 실행** → REPORT append → **커밋**.
  - 4차(9.2분): 2건 UI 전환 반영, 정상 경로는 200. verify 미실행·미커밋. 클로드 실행: **56/58**, 실패 2건은 **거부 경로 단언이 화면 동작을 잘못 가정**한 것(결함 아님):
    ① `intake.updateSensitiveRetentionDays`: "30 미만 입력 시 저장 버튼 활성 유지" 를 실패로 봤다. 실제 화면(AdminRetentionCard.tsx:25)은 버튼을 비활성화하지 않고 클릭 시 `toast.error(t("systemConfig.retentionRangeError"))` 로 막고 요청을 보내지 않는다(서버도 zod `min(30).max(90)` intake.ts:153). 거부 경로 단언을 **토스트 문구 노출 + `waitForResponse` 없이(요청 0건: page.on("request") 카운트) + 문서 값 불변**으로 바꾼다.
    ② `partnerAdmin.revokePortalToken`: "confirm 취소 후에도 폐기" — drive.mjs 가 모든 dialog 를 **accept** 하는 단일 핸들러라 시나리오가 취소를 만들 수 없다(시나리오 결함). 거부 경로를 dialog 취소가 아니라 **API 로 잘못된 jti 호출 → 4xx(NOT_FOUND/BAD_REQUEST) + 기존 토큰 문서 불변**으로 바꾼다(trpc-client 로 호출, 오류를 잡아 단언). 정상 경로(실클릭 + 200 + revokedAt/부재 단언)는 그대로.
    그 다음 verify(`--scenarios routes-all,destructive,external`) **실제 실행** → REPORT_Q4.md 하단 append → **커밋**.
  - 3차(9.7분): 5건 정정 반영. verify 미실행·미커밋. 클로드 실행(routes-all 포함): **routes 31/0, scenarios 58/58** 이지만 judge FAIL 2건 — `intake.updateSensitiveRetentionDays`·`partnerAdmin.revokePortalToken` 이 **uiRequired 인데 mode:api**(둘 다 any 캐스트 호출처 F16 — AdminSystem.tsx:107·PartnerTokenIssuer.tsx:59 — 그래서 UI 필수). 클로드가 expected.json 에서 두 id 를 `uiRequiredDestructive` 로 옮겼다(총 16). attempt 4 의 할 일(이것만): 이 2건 시나리오를 **UI 모드**로 다시 쓴다 — `/admin/system` 의 민감정보 보존일수 카드(AdminRetentionCard.tsx / AdminSystem.tsx:105-115: 입력 후 저장 버튼) 와 `/admin/partner-…` 의 PartnerTokenIssuer(발급된 토큰 행의 "회수/폐기" 버튼, :50-65) 를 소스에서 읽어 실제 클릭 + `waitForResponse(includes("intake.updateSensitiveRetentionDays"))` / `includes("partnerAdmin.revokePortalToken")` 200 + 문서 단언(`siteSettings`/`systemConfigs` 의 보존일수 필드, 포털 토큰 문서 `revokedAt` 또는 부재). revokePortalToken 은 setup 에서 `partnerPortal.issueToken` 으로 토큰을 먼저 발급. **응답이 안 오면 FAIL 로 둔다**(any 캐스트가 실제로 안 붙어 있다는 뜻 — 결함으로 REPORT). 그 다음 verify(`--scenarios routes-all,destructive,external` 로 실행 — judge 가 routes 31 을 항상 요구) **실제 실행**, REPORT_Q4.md 하단에 원문 append(본문은 클로드가 써 두었다), **커밋**.
  - 2차(30.9분): ㉠~㉣ 반영. verify 미실행·미커밋. 클로드 실행: **53/58 pass, fail 5**(resendApproval·exportSettlementCsv 는 setup 문제였고 이제 pass — 결함 아님). 남은 5건, attempt 3 의 할 일(이것만):
    ① `consultationLocks.forceUnlockConsultation`(UI): 응답 200 인데 단언 exp=__absent__ act=__present__. `server/routers/consultationLocks.ts:100-130` forceUnlock 이 `lockedBy` 를 `FieldValue.delete()` 로 지우는지 `null` 로 두는지 읽고 **그에 맞게** 단언(null 이면 `expected: null`). 단언 문서 id 가 실제 잠근 상담 id 인지도 확인.
    ② `leadInbox.processDeletion`(UI): `div.flex.flex-col` 추측 셀렉터 타임아웃. `LeadInboxPanel.tsx:36-60` 의 버튼(삭제 처리)이 어떤 조건(`deletionRequestedAt` 있는 리드, 특정 탭)에서 렌더되는지 읽고, setup 에서 그 조건을 갖춘 리드를 만들고 해당 탭으로 이동한 뒤 role/name 으로 버튼을 찾는다.
    ③ `partnerAdmin.rejectPartner`(UI): `waitForResponse` 15s 타임아웃(httpErrors 0 = 요청 없음). `AdminPartnerLeads.tsx:150-170` 의 거절 버튼 조건(`isManagerOrAbove`, 상태가 pending 인 행, confirm) 을 읽고 setup 리드 상태를 맞춘다. 응답 필터는 `includes("partnerAdmin.rejectPartner")`, 등록은 click 전.
    ④ `adminAssets.upload`(API): "URL 폴백 형식 오류: "(빈 URL). `server/routers/adminAssets.ts:60-80` 응답은 `{ original: { ...asset, url }, processed }` — `res.original.url` 을 읽어 `/assets/` 접두어 단언(현재 `res.url` 을 읽는 듯).
    ⑤ `systemConfigs.exportStaticSnapshot`(API): 응답이 `{ updatedAt, organization, faq, priceRanges:[…] }` 로 정상 — 시나리오의 성공 판정 키가 틀렸다. `priceRanges.length > 0` 과 `updatedAt` 존재로 단언.
    그 다음 verify 를 **포그라운드로 실제 실행**, REPORT_Q4.md(58건 표, 거부 경로 id 목록 ≥10, 외부 도달 미검증 표, allowedSkips 3건 사유), **커밋**.
  - 1차(23.5분): 시나리오 13파일·58 id·UI 14/API 44·judge 확장 완료. verify 미실행·미커밋. 클로드 실행: **31/58 pass, fail 27**(facts-q4.json 에 error·httpErrors·consoleErrors 있음 — 먼저 읽어라). 분류와 attempt 2 의 할 일:
    ㉠ **권한 3건**(featureFlags.toggle·llmOps.testConnection 403 developer, auditLogs.exportCsv 403 super_admin): 클로드가 `expected.json.allowedSkips` 에 넣었다(super_admin 계정을 만들려면 Auth 쓰기라 금지). 시나리오는 **`skipped: true, reason`** 을 돌려주고 mutation 을 호출하지 않는다(drive/assert 가 allowedSkips 를 인정). 다른 id 를 skip 하면 FAIL.
    ㉡ **UI 셀렉터 9건**(purgeUser·mergeDuplicateUsers·purgeLeadPii·bulkUpdateTags·unmaskConsultationPhone·forceUnlockConsultation·processDeletion·approvePartner·rejectPartner): 추측 셀렉터(`div:has-text('계정 파기…')`, `main input[type=…]`, `.admin-bulk-tag-car…`, `div.flex.flex-col`)가 타임아웃. 각 화면 소스(AdminUserPurgeModal/AdminUserPurgeMergeModal/AdminLeadDetailDrawer/AdminBulkTagManager/LeadInboxPanel/AdminPartnerLeads.tsx)를 **열어** 실제 버튼 텍스트·aria·role 로. 드로어는 먼저 목록에서 대상 행을 클릭해 열어야 한다. approvePartner/rejectPartner 는 `waitForResponse` 필터를 `includes("partnerAdmin.approvePartner")` 로(배치 URL).
    ㉢ **단언·입력 오류 12건**: `partnerSettlement.markPaid` exp=paying act=paid → **기대값이 틀렸다**(markPaid 뒤는 `paid`). `adminOps.runDuePublications` exp=completed act=running → 실행 직후 상태는 running 이므로 `running|completed` 둘 다 허용하거나 완료까지 polling(최대 10s). `updateCommissionTable`·`systemConfigs.save` `__absent__` → 쓰기 좌표를 `server/db/partnerSettings.ts`(`siteSettings/…`)·`server/db/systemConfigs*.ts` 에서 확인. `intake.revealSensitive` 복호화 '' → 시나리오가 먼저 `intake.storeSensitive` 로 봉투를 저장한 뒤 reveal(같은 consultationId·같은 필드). `partnerPortal.saveBankAccount` 401 링크 만료 → setup 에서 `partnerPortal.issueToken`(branchScoped, QA 계정으로 호출 가능) 으로 **새 토큰**을 발급해 쓴다. `adminAssets.upload` 400 크기 검증 → `server/routers/adminAssets.ts` 의 크기 규칙(최소/최대 바이트·mime)에 맞는 PNG 를 base64 로. `partnerAdmin.uploadImage`·`appointments.issueCalendarToken` "형식 오류" → 실제 응답 형태(`server/storage.ts:56-58` `/assets/<key>`, calendar URL 은 `server/routers/appointments.ts:104`)에 맞춰 단언. `consultationsExport/hqReportExport/marketingConsents.exportCsv` "헤더 형식 오류" → 실제 응답(`{csv}`·`{content}`·base64 등) 형태를 라우터에서 읽고 단언. `systemConfigs.exportStaticSnapshot` 실패 → 응답 원문을 error 에 포함시켜 원인 기록.
    ㉣ **결함 후보 2건 — 고치지 말고 REPORT "발견 결함"에**: `admin.resendApproval` 500 `5 NOT_FOUND: no entity to update`(server/routers/admin.ts:169 — 존재하지 않는 문서를 update → 실제 결함 가능. 재현 입력과 함께 기록, 시나리오는 자기 승인요청 문서를 먼저 만들어 정상 경로를 검증하고 별도로 "문서 없음 → 500" 케이스를 `error` 로 기록) / `partnerAdmin.exportSettlementCsv` 500 "스냅샷이 존재하지 않아…"(정산 스냅샷 없음이 500 으로 노출 — NOT_FOUND 여야 함, #10 과 같은 부류. 시나리오는 setup 에서 스냅샷을 만들거나 `partnerSettlement.close` 뒤에 호출).
    그 다음 verify 를 **포그라운드로 실제 실행**(약 20분), facts summary·남은 실패 표를 REPORT_Q4.md 에, **커밋**(부분 통과여도).
  - Q2a 1차: `networkidle` 대기가 끝나지 않았다. 시나리오에서 networkidle 금지
open:
  - none
---

# Q4: destructive 40 + external 18

**먼저 읽어라**: `PLAN_MASTER.md` §0·F2·F3·F16·F18·§4-Q4, `expected.json`(`groups.destructive` 40 / `groups.external` 18 — 수정 금지, `excluded.mfa` 4건은 **절대 시나리오에 넣지 않는다**), `MUTATION_TIERS.md`, Q2a 의 `drive.mjs`·`assert.mjs`·`selectors.mjs`, Q2b 의 `scenarios/write-safe-*.mjs`(작성 예시·selectors 사용법).

## 절대 규칙
- 포그라운드만. 레인은 lane.mjs 만. 시작 시 하네스 금지, 마지막 1회. 셸 env 프리픽스·`bash -c`·백그라운드·`networkidle` 금지.
- 프로덕션 쓰기 0. **TOTP 계산·MFA 화면 통과·MFA 시크릿 복호화 금지**(expected 가 MFA 4건을 제외했다. 목록에 나타나면 계약 오류 → `open`). Auth 쓰기 금지.
- `data-testid` 소스 추가·소스 수정 금지. UI 로 못 일으키면 skip 이 아니라 `open` 보고(REPORT 미달성 표).
- 시나리오는 **자기 대상 문서를 먼저 만들고** 파괴한다. Q1 시드 문서(consultationRequests 10 등)를 지우거나 purge 하지 않는다 — 다음 시나리오가 쓴다.
- 파일 200줄 이하(라우터별 분할), 새 의존성 금지. 끝에 `git add <owns> && git commit -m "Q4: destructive 40 + external 18 시나리오"`.

## 0. 혼합 모드 (사장님 결정 2026-09-19, Q2b 와 동일)
- 모든 시나리오에 `mode: "ui" | "api"` 필수. `expected.json.uiRequiredDestructive` **14건은 반드시 UI 실클릭**(확인 다이얼로그 포함, `page.evaluate` 로 tRPC 호출 금지, `page.waitForResponse` 로 해당 프로시저 응답을 잡는다). 나머지 destructive 26 + external 18 은 API 모드 허용(1차 Q2b 방식: 페이지 컨텍스트에서 Bearer 토큰으로 tRPC 호출) — facts 에 `mode:"api"` 로 정직하게 기록.
- judge 는 `uiRequiredDestructive` 의 `mode === "ui"` 를 강제한다(Q2b attempt 2 가 assert.mjs 에 `uiRequired` 강제를 넣었다 — 같은 방식으로 `uiRequiredDestructive` 도 읽도록 **assert.mjs 를 owns 에 추가**해 확장. 다른 로직 수정 금지).
- 거부 경로(부수효과 0회) 10건 이상은 UI 모드 중에서 고른다(낮은 권한 계정으로 버튼이 안 보이거나 눌러도 거부되는지).

## 1. destructive (40)
- 각 id: 대상 생성 → 화면에서 실제 버튼(확인 다이얼로그 포함) → **사후 상태 단언**: 삭제·purge 는 `doc.expected: "__absent__"`, 권한 변경은 role 값, flag 는 flag 값, 정산은 status 값, 언마스킹·reveal 은 응답에 원문 필드가 있고 `auditLogs` 에 해당 action 문서가 생겼는지(감사로그 단언은 `doc` 로 `auditLogs` 의 새 문서 필드 확인).
- **거부 경로 최소 10건**(권한 낮은 계정 또는 잘못된 입력으로 같은 버튼): `TRPC` 오류 토스트/메시지 확인 + **부수효과 0회** — 실행 전후 대상 컬렉션 문서 수와 대상 문서 `updatedAt` 동일을 `doc` 단언 2개로. 거부 경로를 건 id 목록을 REPORT 에.
- 로그인은 시드 QA 계정(president). super_admin 전용 화면(developer-console 의 `featureFlags.toggle` 등)의 mutation 은 시드 super_admin 계정(있으면)으로 `relogin` — 없으면 `open`.
- F18 세션 3건 중 destructive 에 있는 것은 drive 가 마지막으로 정렬(sessionLast) — 시나리오 안에서 재로그인 금지.

## 2. external (18)
- 자격증명이 비어 있다(run-inside 가 R2·Supabase·Upstash 를 빈 문자열로). 각 id: 화면에서 실행 → 서버가 **던지지 않고 폴백**하는지 단언: 업로드 → 응답 URL 이 `/assets/` 로 시작(가짜 URL), Supabase 동기화 → `sync_failures` 문서 생성 또는 skip 로그, CSV export → 응답 본문 첫 줄이 헤더, 본사 전송 → 상태 필드 전이. facts 의 각 항목에 `unverified: "external"` 을 붙인다(assert.mjs 가 필드를 그대로 보존하는지 확인, 없으면 `ui` 문자열에 포함).
- 실제 외부 도달은 검증 대상이 아니다. REPORT 에 "외부 도달 미검증" 표.

## 3. F16 any 캐스트 4곳
- destructive/external 에 해당 id 가 있으면 `page.waitForResponse` 로 tRPC 응답 200 + 문서 변화 둘 다. 응답이 없으면 FAIL.

## 4. 완료 조건
- facts-q4 `summary.scenarios` = `{ total: 58, pass: 58, fail: 0, skipped: 0 }`, id 집합 == expected destructive ∪ external. 미달성이 있으면 exit 1 인 채로 REPORT 미달성 표 + 부분 커밋.

## 5. REPORT_Q4.md
- verify 3단계 출력·exit. facts summary 원문. 58건 표(id | 누른 것 | 사후 단언 expected/actual | pass). 거부 경로 id 목록(≥10). 외부 도달 미검증 표. 미달성 표. 하네스 전문.
