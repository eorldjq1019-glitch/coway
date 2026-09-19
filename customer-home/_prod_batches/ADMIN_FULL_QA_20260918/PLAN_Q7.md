---
intent: "Q7 — 관리자 전수 검증이 잡은 서버·화면 결함 5건 정정(DEFECTS_FOUND #2 #3 #4 #5 #8). 견적 저장 함수 프로퍼티 크래시, 일정 생성 선택 필드 undefined 크래시, 제품 폼의 developer 전용 프로시저 호출(403), 저장 필터 삭제 버튼 부재, 미마운트 데드코드 제거. Q5 의 '[결함 고정 Q7]' 테스트를 정상 동작 단언으로 뒤집는다"
risk: medium
owns_source: 'ls server/db/adminQuotes.ts server/routers/appointments.ts client/src/components/admin/AdminProductFormI18n.tsx server/routers/misc.ts client/src/components/admin/LeadSearchBar.tsx'
owns:
  - server/db/adminQuotes.ts
  - server/db/adminQuotes.test.ts
  - server/routers/appointments.ts
  - server/appointments.test.ts
  - client/src/components/admin/AdminProductFormI18n.tsx
  - client/src/components/admin/AdminProductFormI18n.test.tsx
  - server/routers/misc.ts
  - server/routers/misc.test.ts
  - client/src/components/admin/LeadSearchBar.tsx
  - client/src/components/admin/LeadSearchBar.test.tsx
  - client/src/locales/ko.json
  - client/src/locales/en.json
  - client/src/locales/ja.json
  - client/src/locales/zh.json
  - client/src/locales/vi.json
  - client/src/locales/th.json
  - client/src/locales/id.json
  - client/src/locales/ms.json
  - server/adminMutations.lead.integration.test.ts
  - server/adminMutations.timeline.integration.test.ts
  - _prod_batches/ADMIN_FULL_QA_20260918/DEFECTS_FOUND.md
  - _prod_batches/REPORT_Q7.md
verify: npm run harness && node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --integration --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q5.json && node scripts/check-artifacts.mjs Q7
attempt: 1
prior_failure:
  - agy 는 이 주에 verify 를 한 번도 끝까지 돌리지 않았다. 이번엔 하네스 → lane --integration 순서로 **실제 실행**하고 원문을 REPORT 에. 하네스는 레인이 살아 있지 않을 때만(직렬).
open:
  - none
---

# Q7: 실주행이 잡은 결함 정정

**먼저 읽어라**: `_prod_batches/ADMIN_FULL_QA_20260918/DEFECTS_FOUND.md`(#2 #3 #4 #5 #8 의 근거·파일:행), `PLAN_MASTER.md` §0, Q5 통합테스트 중 제목에 `[결함 고정 Q7]` 이 붙은 케이스(`server/adminMutations.lead.integration.test.ts`·`timeline`).

## 절대 규칙
- 포그라운드만. 시작 시 하네스 금지, 마지막 순서: `npm run harness`(36/36) → `lane.mjs --integration`(레인 1개, 끝까지) → check-artifacts. 셸 env 프리픽스·`bash -c`·백그라운드 금지.
- 프로덕션 쓰기 0. 200줄 이하(`appointments.ts` 196줄 — 초과하면 헬퍼를 `server/routers/appointments.helpers.ts` 로 분리, owns 에 추가 필요 시 `open`). `!` 금지. 새 의존성 금지. 8개 로케일 실번역(기계 번역 흔적 없이 자연스러운 문장).
- 끝에 `git add <owns> && git commit -m "Q7: 실주행 결함 5건 정정(견적 저장·일정 생성·제품폼 403·필터 삭제 버튼·데드코드)"`.

## 1. #4 `adminQuotes.save` — 함수 프로퍼티를 Firestore 에 쓴다
- `server/db/adminQuotes.ts:60-95`: `computeRentalQuote` 결과(`quoteResult`)에 함수(예: 위약금 계산 클로저)가 들어 있어 `set()` 이 `Cannot encode value: (monthsUsed) => …` 로 throw. 저장 직전에 **직렬화 가능한 필드만** 골라 담는다: `JSON.parse(JSON.stringify(quoteResult))` 로 함수·undefined 를 제거하거나, 명시 필드 목록(`monthly`, `total`, `term`, … — `shared/` 의 quote 타입에서 읽는다)으로 구성. 위약금 계산이 필요하면 **값**(스케줄 배열)으로 저장.
- `server/db/adminQuotes.test.ts`(있으면 수정, 없으면 신규): mock db 로 `set` 에 전달된 객체를 `JSON.stringify` 해도 throw 하지 않고 함수 키가 없음 1건.

## 2. #5 `appointments.create` — 선택 필드 undefined
- `server/routers/appointments.ts:57-70`: 문서 생성 객체의 선택 필드(`address`, `notes`, `agentName`, 그 외 zod `.optional()` 전부)를 `?? null` 로. Firestore 는 undefined 를 거부한다.
- `server/appointments.test.ts`: 선택 필드 전부 생략한 입력으로 create 가 성공하고 저장 객체에 undefined 가 없음 1건.

## 3. #8 제품 폼의 developer 전용 프로시저 호출
- `client/src/components/admin/AdminProductFormI18n.tsx:19`: `trpc.llmOps.getApiKeysStatus.useQuery()` 를 **무조건** 호출 → developer 미만 role 은 403. 수정: 사용자 role 을 `trpc.auth.me` 결과(기존 패턴 — 다른 관리자 컴포넌트가 role 을 어떻게 얻는지 grep)로 읽어 `enabled: role === "super_admin" || role === "developer"` 로 쿼리를 게이트하고, 권한 없으면 번역 패널에 "번역 기능은 개발자 권한에서만 사용 가능합니다" 안내(로케일 키 `productForm.i18n.developerOnly` 8개 로케일).
- `AdminProductFormI18n.test.tsx`: president 로 렌더 시 `getApiKeysStatus` 가 호출되지 않음(useQuery `enabled:false`) 1건.

## 4. #3 저장 필터 삭제 버튼
- `client/src/components/admin/LeadSearchBar.tsx:29` `deleteFilterMut` 는 있으나 버튼이 없다. 저장 필터 목록(칩/드롭다운) 각 항목에 `Trash2` 아이콘 버튼(`aria-label` = 로케일 키 `leadSearch.deleteFilter`, 8개 로케일)을 달아 확인 후 `deleteFilterMut.mutateAsync({ id })` → 목록 갱신. 200줄 초과 시 목록 부분을 `LeadSavedFilterList.tsx` 로 분리(owns 밖이면 `open`).
- `LeadSearchBar.test.tsx`: 삭제 버튼 클릭 → mutateAsync 가 id 로 호출됨 1건.

## 5. #2 미마운트 데드코드 `analyticsRouter`(misc.ts)
- `server/routers/misc.ts:83-100` 의 `analyticsRouter`(markerClick) 는 `routers.ts` 에 마운트되지 않는다(`analytics` 는 `routers/analytics.ts`). **삭제 전 grep 전건**: `grep -rn "markerClick\|analyticsRouter" server client/src shared` 출력을 REPORT 에 붙이고, `routers/misc.ts` 의 것을 참조하는 곳이 0이면 삭제. 관련 테스트(`misc.test.ts`)가 있으면 그 케이스도 제거. 참조가 있으면 삭제하지 말고 `open`.

## 6. Q5 통합테스트 뒤집기
- `[결함 고정 Q7]` 케이스 2건(adminQuotes.save 항상 throw / appointments.create 선택 필드 생략 throw)을 **정상 동작 단언**으로: 저장 성공 + 재조회 필드값 / 생성 성공 + 문서에 `address: null` 등. 제목에서 접두어 제거.

## 7. DEFECTS_FOUND.md — #2 #3 #4 #5 #8 상태를 "정정 완료(Q7 <커밋>)" 로. #9(products.upsert 500)는 Q2b 7차 결과에 따라 클로드가 갱신.

## 8. REPORT_Q7.md
- 결함별 diff 요약·테스트 출력. 하네스 36/36 원문. `lane.mjs --integration` check-integration 18/18 원문. grep 전건 출력(#2).
