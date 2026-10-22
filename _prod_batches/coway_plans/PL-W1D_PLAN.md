---
intent: PL-W1D — 상담 목록 권한·규모 결함(마스터 플랜 v2 A6 + B2a 1단계). 상담원(agent)이 '지점 전체' 목록에서 동료 배정 건을 보고, 목록이 최신 300건만 읽은 뒤 메모리에서 걸러 상한을 넘는 건이 조용히 빠진다. 새 Firestore 인덱스 없이 고칠 수 있는 범위만 한다.
risk: high
owns:
  - customer-home/server/routers/leadInbox.ts
  - customer-home/server/db/leadInboxPage.ts
  - customer-home/server/db/leadInboxPage.test.ts
  - customer-home/server/leadInbox.filter.test.ts
  - customer-home/server/leadInbox.my.test.ts
  - customer-home/server/leadInbox.test.ts
  - customer-home/server/leadInbox.agentScope.test.ts
  - customer-home/client/src/pages/AdminInbox.tsx
  - customer-home/client/src/pages/adminInboxQueries.ts
  - customer-home/client/src/pages/AdminInbox.unassigned.test.tsx
  - customer-home/client/src/pages/AdminInbox.agent.test.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/ms.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/zh.json
  - _prod_batches/REPORT_PL-W1D.md
owns_source: 클로드가 10-22 서브에이전트 조사(파일:줄)로 확인 — list 구현 leadInbox.ts:31-89(분기 unassigned 39-48 / my 49-50 / 기본 51-56, 메모리 필터 57-70, KPI 72-79), 접근 판정 shared/leadAccess.ts:24 canAccessLead·server/leadAccessHelpers.ts:28 checkLeadAccess(이미 leadInbox.ts:12 에서 같은 모듈 import), 클라이언트 adminInboxQueries.ts:30-86·AdminInbox.tsx:22,71-78,170-178. 가짜 Firestore 쿼리 목이 startAfter 를 모르는 시험: leadInbox.filter.test.ts:11-23, leadInbox.my.test.ts:13-26 → owns 포함. listOrder.test.ts(my 범위 정렬 키 고정)·leadSourceQuery.test.ts(where 순서 고정)는 **이 묶음이 my 범위·applyPartnerSourceQuery 를 바꾸지 않으므로** owns 에서 뺐다. locales 8개는 inbox 블록 안에서만 수정(다른 레인과 위치가 달라 병합 충돌 없음). 레인에서 디스패치 직전 `grep -rln "leadInbox\.list\|listMyLeadDocs\|inbox-limit-text" customer-home` 로 재확인.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과(facts·읽기 예산 등)에 의존하는 게이트 6개만 건너뛰는 확립된 레인 모드다(레인은 관리자 QA 실주행을 하지 않는다). 그 6개는 묶음 배포 때 클로드가 실주행 후 환경변수 없는 전체 하네스로 확인한다(읽기 예산 /admin/inbox 재측정 포함). 나머지 게이트는 i18n 포함 전부 exit 0.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/routers/leadInbox.ts server/db/leadInboxPage.ts client/src/pages/AdminInbox.tsx client/src/pages/adminInboxQueries.ts
attempt: 1
open:
  - none
---

# PL-W1D — 상담 목록: 상담원 범위 + 지점 목록 페이징

## 공통 규칙 (그대로 지킨다)
1. 재해석 금지. 선택지는 아래 '결정'에 확정돼 있다.
2. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만.
3. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에), 그다음 구현.
4. **새 Firestore 인덱스가 필요한 쿼리를 만들지 마라.** `firestore.indexes.json` 은 수정 금지. 아래 '사용 가능한 정렬' 만 쓴다.
5. **locales 8개는 `inbox.*` 블록 안에만 키를 추가**한다(ko.json:692-702 의 inbox 블록과 각 언어의 같은 블록, 기존 키 수정·이동 금지 — 다른 레인과 다른 위치라 병합이 충돌하지 않게). 8개 언어 실번역. i18n 게이트 포함 전부 PASS.
6. 커밋은 항목 1·2·3 각각 독립(제목 `fix(coway): PL-W1D-<번호> …`), 마지막 REPORT 커밋.
7. REPORT(`_prod_batches/REPORT_PL-W1D.md`): verify 출력 원문 끝 30줄, 시험 FAIL→PASS 출력, 항목별 판정.

## 사실 (main 8deebfe, customer-home 기준)
- 컬렉션 `consultationRequests`(server/db/collections.ts:3).
- `leadInbox.list` 입력 `{updatedAfter, source, scope(my|branch|all|unassigned), status, marketingConsent}`(31-35), 응답 `{items, timestamp, agentPendingCount}`(80). 커서 없음.
- 비대표는 scope=all/branch 모두 `{only, branchId}`(leadAccessHelpers.ts:106-117) — **상담원도 지점 전체가 내려간다.** adminOps.consultationRequests 는 `canAccessLead` 로 걸러 막는다(adminOps.ts:37-47).
- 기본 분기(51-56): `where branchId==`(대표는 없음) + `applyLeadFilters` + `applyPartnerSourceQuery` + `orderBy(updatedAt desc).limit(300)`. 그 뒤 메모리 필터(57-70): isPurged, status 의미 재필터, source(객체형 정규화 — 쿼리로 못 내림), 숨김(isHiddenFromCustomerLeads — 쿼리로 못 내림), marketingConsent(부등호 — 쿼리로 못 내림).
- KPI `agentPendingCount`: 기본 분기는 count 쿼리(73-79) — 상담원 필터 없음(동료 대기 건까지 셈).
- 클라이언트: AdminInbox.tsx:22 scope 초기값 "my", 71-78 범위 토글(내 배정 / 지점 전체), 170-178 "300+" 표시(`data-testid="inbox-limit-text"`), adminInboxQueries.ts:40-45 `list.useQuery`(refetchInterval false, 새로고침은 latestChange 표식).

## 결정 (클로드 확정)
- **사용 가능한 정렬**: `orderBy("updatedAt","desc").orderBy(FieldPath.documentId(),"desc")` + 커서 `startAfter(updatedAt, docId)`. documentId 를 **desc** 로 둬야 기존 인덱스로 성립한다(asc 금지).
- 이번 묶음의 페이징은 **기본 분기(scope branch/all)만**. my·unassigned 분기는 동작 유지 + 응답에 `truncated` 만 추가(그 분기의 원본 결과가 300건에 닿았으면 true). 그 두 분기의 페이징은 후속 배치(새 인덱스 필요).
- 메모리 필터가 남으므로 **채움 루프**: 한 번에 300건 읽고 걸러서, 결과가 `pageSize`(기본 100)에 못 미치면 커서를 이어 다음 300건을 더 읽는다. **최대 4회(=1,200건)**. 4회 안에 못 채우면 지금까지 모은 것 + `nextCursor` + `hasMore:true` + `scanCapped:true`.
- **커서 규칙(누락 방지)**: 문서를 순서대로 검사하다가 keep=true 인 문서가 pageSize 개가 되는 **그 순간 멈추고, 그 pageSize 번째 문서를 커서**로 삼는다(그 뒤에 읽었지만 반환하지 않은 문서는 다음 호출에서 다시 읽힌다). pageSize 를 못 채우고 원본이 끝났으면 nextCursor null·hasMore false. 4회(1,200건) 상한에 걸리면 마지막으로 **검사한** 문서를 커서로 + `scanCapped:true`(그 문서까지는 모두 걸러졌으므로 누락 없음).
- 상담원 판정: `checkLeadAccess(ctx.user, docData)`(leadAccessHelpers.ts:28) 를 keep 에 넣어 기본 분기에서 **같은 지점 미배정 + 본인 배정만** 남긴다. 대표·manager·branch_manager 는 결과 변화 없음. 상담원 화면의 범위 토글(내 배정 / 지점 전체)은 **그대로 둔다** — '지점 전체'는 상담원에게 '미배정+본인'이 되어 미배정 건을 가져갈 수 있게 한다.
- `agentPendingCount`(대리접수 대기 배지)는 화면 필터·페이지와 무관한 **접근 가능한 전체 대기 건수**: 대표·manager·branch_manager 는 기존 count 쿼리 그대로, 상담원은 `status=="agent_pending_confirmation"` + `branchId==지점` + `assignedToUserId==null` count 와 `assignedToUserId==본인` count 의 합(등호 조건만이라 새 복합 인덱스 불필요 — 실패 시 기존처럼 0 이 아니라 배지 숨김 값 null).
- 클라이언트는 `useInfiniteQuery` 로 바꾸지 마라(목 전면 수정 방지). 화면 상태에 커서와 누적 목록을 들고 "더 보기" 버튼이 다음 페이지를 `utils.leadInbox.list.fetch({...input, cursor})` 로 불러 이어 붙인다. **scope·status·source·marketingConsent 중 하나라도 바뀌거나 새로고침(latestChange)되면 누적 목록·커서·scanCapped 를 즉시 비우고 첫 페이지부터 다시** 받는다.
- 입력 검증: `cursor` 는 `{ updatedAt: z.string().datetime(), id: z.string().trim().min(1).max(200) }`, `pageSize` 는 `z.number().int().min(1).max(100)`.

## 할 일
### 1. 페이지 함수 (새 파일 server/db/leadInboxPage.ts)
- `fetchLeadInboxPage({ baseQuery, cursor, pageSize, keep })` — baseQuery 는 where·orderBy 가 걸린 쿼리, keep 은 메모리 필터 함수. 위 채움 루프·커서 규칙. 반환 `{ docs, nextCursor: {updatedAt: ISO, id} | null, hasMore, scanCapped }`.
- 실패하는 시험 먼저(`server/db/leadInboxPage.test.ts`, 가짜 쿼리에 startAfter 지원): ① 650건(updatedAt 전부 같은 값 포함)을 pageSize 100 으로 끝까지 받으면 합계 650·중복 0·누락 0, 마지막 hasMore=false ② 300번째·301번째 updatedAt 동일 → 경계 중복·누락 0 ③ **한 번에 300건 읽었는데 keep 통과가 250건 → 첫 페이지 100건, 다음 호출이 101~200번째 통과 건을 정확히 이어 받음(읽고 버린 건 영구 누락 0)** ④ 처음 1,300건 중 1,250건이 keep=false → scanCapped=true, 이어 받기로 나머지 통과 건 모두 회수 ⑤ 결과 0건 → nextCursor null·hasMore false ⑥ updatedAt 이 문자열·없음인 문서가 섞여도 예외 없음.

### 2. 서버 list (leadInbox.ts)
- 입력에 `cursor?: {updatedAt: string; id: string}`, `pageSize?: number(1~100, 기본 100)` 추가. 응답에 `nextCursor, hasMore, truncated, scanCapped` 추가(기존 필드 유지).
- 기본 분기를 1번 함수로. 기존 메모리 필터(57-70)는 keep 으로 옮기고 **의미를 바꾸지 마라**. 상담원이면 keep 에 checkLeadAccess 추가.
- my·unassigned 분기: 동작 유지 + `truncated`(원본 300건 도달) 추가, cursor 를 주면 무시하지 말고 400 BAD_REQUEST("이 범위는 더 보기를 지원하지 않습니다")가 아니라 **cursor 없이 같은 결과**를 준다(클라이언트가 이 범위에서 더 보기 버튼을 안 띄우므로).
- 파일 200줄 이하(넘으면 헬퍼를 leadInboxPage.ts 로).
- 실패하는 시험 먼저:
  - `server/leadInbox.agentScope.test.ts`: 같은 지점에 미배정 2 + 본인 2 + 동료 3 → 상담원으로 `list({})`·`list({scope:"branch"})` 결과 4건, 동료 배정 0 / `agentPendingCount`: 동료 대기 1건·본인 대기 1건·미배정 대기 1건 → 2(동료 건 미포함), 그리고 대기 건이 101번째 이후 페이지에 있어도·source 필터가 걸려도 같은 값 / manager 로 같은 호출 → 7건.
  - 입력 검증: cursor `{updatedAt:"x"}`·`{id:" "}`·pageSize 1.5·0·101 → BAD_REQUEST.
  - 기존 `leadInbox.filter.test.ts`·`leadInbox.my.test.ts`·`leadInbox.test.ts` 는 가짜 쿼리에 startAfter 를 보강하고 기존 단언이 모두 PASS(의미 변화 없음 증명).
  - 대량: 기본 분기 450건 시드에서 첫 호출 100건 + hasMore, 커서로 끝까지 받은 합계 450, 중복 0.

### 3. 클라이언트 (AdminInbox.tsx, adminInboxQueries.ts)
- "더 보기" 버튼: 기본 분기 결과에 `hasMore` 가 true 일 때만. 누르면 다음 페이지 이어 붙임(id 중복 제거). `scanCapped` 면 버튼 아래에 안내 문구(키 `inbox.scanCapped` — "필터 결과를 더 찾는 중입니다. 더 보기를 다시 눌러 주세요").
- "300+" 표시(170-178)를 `truncated` 기반 배너로: my·unassigned 범위에서 truncated 면 키 `inbox.truncated`("최근 300건만 표시 중입니다 — 검색이나 필터로 좁혀 주세요"). `data-testid="inbox-limit-text"` 는 유지(기존 시험 호환).
- 범위 토글은 모든 역할에 그대로(상담원의 '지점 전체' 결과는 서버가 미배정+본인으로 거른다). `role: "president"` 문자열 비교를 새로 넣지 마라(adm1.test.ts:61 원문 검사).
- 실패하는 시험 먼저: `AdminInbox.agent.test.tsx`(상담원으로 '지점 전체' 선택 시 서버 응답 그대로 렌더 — 동료 건이 목록에 없는 응답 목으로 단언, 필터 변경 시 누적 목록 초기화·첫 페이지 재요청), `AdminInbox.unassigned.test.tsx` 의 300+ 시험(168-182)을 truncated 기반으로 갱신, 더 보기 클릭 시 두 번째 fetch(cursor 포함)·누적 렌더 단언.
- 375px 에서 버튼·배너가 넘치지 않게(기존 레이아웃 클래스 재사용).

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: 새 인덱스가 필요한 쿼리, firestore.indexes.json 수정, locales 의 inbox 블록 밖 수정, my 범위의 정렬 키 변경(listOrder.test 고정), applyPartnerSourceQuery·leadSourceQuery.ts 변경, 칸반(AdminKanbanCRM)·대시보드 수정(B2b 범위), useInfiniteQuery 도입, push.
- 해도 된다: leadInbox.ts 의 내부 함수 분리, 새 파일 leadInboxPage.ts, owns 시험의 가짜 쿼리 보강, 화면의 기존 버튼·배너 컴포넌트 재사용.
