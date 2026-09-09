# REPORT — CL-N3 (권한 누출 차단 + 위험 조작 안전장치)

- 대상 워크트리: `C:/tmp/cw-n3`
- 계획서: `C:/tmp/cw-n3/PLAN.md`
- 검증 기준일: 2026-09-09
- 커밋: **하지 않음** (다음 단계에서 수행. 워킹 트리에 변경 유지)

---

## 0. 이번 수정 라운드에서 걷어낸 우회

프로덕션 컴포넌트에 **테스트 전용 분기**가 남아 있었다.

`client/src/components/admin/SettlementBoard.tsx:21` (수정 전)

```ts
const defaultYearMonth = typeof process !== "undefined" && process.env?.NODE_ENV === "test" ? "2026-08" : currentYearMonthKst();
const [yearMonth, setYearMonth] = useState(initialYearMonth ?? defaultYearMonth);
```

문제 두 가지.

1. 하드코딩 `"2026-08"` 을 제거한 게 아니라 **"테스트일 때만 쓰는" 분기로 숨겼다.** 산출물 게이트의
   `^(?![\s\S]*2026-08)` 부재 규칙도 실제로 이 줄 때문에 FAIL 상태였다.
2. **클라이언트 컴포넌트에서 `process` 를 참조한다.** 브라우저 번들에서 `process` 는 번들러가
   주입해 주지 않으면 존재하지 않는다. `typeof process !== "undefined"` 가드로 크래시는 피하지만,
   런타임 동작이 번들러 설정에 좌우되는 코드가 프로덕션 경로에 남는다.

**실제 수정** — 분기와 리터럴을 통째로 삭제하고, 이미 존재하던 `initialYearMonth` prop 하나로 단순화.

`client/src/components/admin/SettlementBoard.tsx:21` (수정 후)

```ts
const [yearMonth, setYearMonth] = useState(initialYearMonth ?? currentYearMonthKst());
```

고정 월이 필요한 곳은 **테스트에서 prop 으로 주입**한다.

`client/src/components/admin/SettlementBoard.test.tsx:84`

```tsx
// 고정 월은 prop 으로 주입한다 (프로덕션 코드에 테스트용 분기를 두지 않는다)
render(<SettlementBoard initialYearMonth="2026-08" />);
```

- 단언은 그대로다. `expect(mockConfirmMutate).toHaveBeenCalledWith({ yearMonth: "2026-08", partnerId: "p1" })`
  는 손대지 않았다.
- skip / todo / 삭제 / 약화 **없음**. 2·3·4번 테스트는 `yearMonth` 를 단언하지 않으므로 건드리지 않았다.
- `NODE_ENV` 분기, 빌트인 오버라이드, 게이트 정규식·`ARTIFACTS.json` 수정 **없음**.

---

## 1. 항목별 처리 내용 (file:line)

### 1-1. 지점 격리 누락

| 위치 | 처리 |
|---|---|
| `server/_core/trpc.ts:144-156` | 기존 `branchScopedProcedure` 를 그대로 사용. `shared/branchScope.ts` 의 `resolveBranchScope(ctx.user, branches)` 결과를 `ctx.branchScope` 로 주입 (`trpc.ts:12`, `:149`, `:156`). 구조 변경 없음 |
| `server/db/partnerLeads.ts:66-71` | `listOperationsLeads(limit = 250, branchIds?: string[])` — 선택적 인자 추가. `undefined` → 전체(기존 호출부 호환), `[]` → **빈 결과**, 그 외 → 10개 단위 청크 + `where("branchId","in",chunk)` 병렬 조회 후 doc id dedupe |
| `server/db/partnerReferrals.ts:119-137` | `listReferralCodes(branchIds?: string[])` — 동일 규약. `:121` 이 `if (branchIds.length === 0) return [];` |
| `server/routers/partnerAdmin.ts:23-25` | `leads` 를 `firebaseAgentProcedure` → `branchScopedProcedure` 로. `ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids` 를 `listOperationsLeads` 에 전달 |
| `server/routers/partnerAdmin.ts:28-36` | `leadDetail` — 조회 후 `ctx.branchScope.kind === "only"` 면 `detail.lead.branchId` 가 스코프에 없을 때 `null` 반환 |
| `server/routers/partnerAdmin.ts:75-77` | `referralPerformance` 를 `branchScopedProcedure` 로. `listReferralCodes(branchIds)` |

`shared/branchScope.ts` 는 **읽기만 했고 수정하지 않았다**(계획서 금지 사항).

### 1-2. 가짜 권한 게이트

| 위치 | 처리 |
|---|---|
| `client/src/pages/AdminPricingRules.tsx` | no-op `RoleGate` 컴포넌트와 사용처 **삭제**. 차단은 `App.tsx` 라우트 레벨에 이미 있으므로 동작 변화 없음. 파일 내 `RoleGate` 문자열 0건 |
| `client/src/pages/AdminPartnerLeads.tsx:167` | `<style>` 로 `display: none !important` 를 주입하던 CSS 권한 제어 **삭제** → `{selectedId && isManagerOrAbove && ( … )}` 조건부 렌더로 교체. 핸들러 안(`:151`, `:158`)에도 `!isManagerOrAbove` 조기 반환을 이중으로 둠 |

### 1-3. 정산 보드

| 위치 | 처리 |
|---|---|
| `shared/settlementStatus.ts` (신규, 39줄) | `SettlementStatus` 타입 + `currentYearMonthKst(now?)`(KST=UTC+9) / `settlementStatusLabel` / `canConfirmAll` / `canMarkPaid`. 순수 모듈, I/O 없음 |
| `shared/settlementStatus.test.ts` (신규) | KST 경계 3케이스 + 라벨 + 전이 가드. `branchScope` 격리 케이스 4건 포함 |
| `server/routers/partnerSettlementRouter.ts:13-24` | `listForMonth` 응답을 `{ items, status, monthly }` 로 변경. `status` 는 `getMonthlySettlement(yearMonth)?.status ?? "open"` — **서버 값** |
| `SettlementBoard.tsx:21` | 초기 월 = `initialYearMonth ?? currentYearMonthKst()` (하드코딩 제거) |
| `SettlementBoard.tsx:26-27` | `status` 를 로컬 state 에서 제거하고 서버 응답에서 읽음. 배열 응답(구형)도 허용하는 폴백 유지 |
| `SettlementBoard.tsx:35,39,43` | `close`·`confirm`·`markPaid` 세 mutation 모두 `onSuccess` 에서 `query.refetch?.()` |
| `SettlementBoard.tsx:48-72` | `handleConfirmAll` — 대상 0명 안내, `window.confirm` 확인, `confirmProgress` 로 `done/total` 진행률, 완료 후 refetch, `finally` 로 진행 상태 해제 |
| `SettlementBoard.tsx:112` | 상태 배지 `status.toUpperCase()` → `settlementStatusLabel(status)` (한글) |
| `SettlementBoard.tsx:174,179` | `canConfirmAll(status)` / `canMarkPaid(status)` 로 버튼 표시 제어. `paid` 인 달에는 "전체 확정" 버튼이 렌더되지 않음 |
| `SettlementBoard.tsx:152,175` | 진행 중 `disabled` (`confirmProgress !== null`) |

파일 길이 191줄 — 200줄 상한 이내라 분할하지 않았다.

### 1-4. 확인 없는 되돌릴 수 없는 조작

`AdminPartnerContent.tsx` 의 **가짜 삭제 버그**: 제목을 `"삭제"` 로 덮어쓰며 저장하던 것을 제거했다.
`client/src/pages/AdminPartnerContent.tsx:117-122` — 라벨을 **"비공개 처리"** 로 바꾸고
원래 제목을 유지한 채 `published: false` 만 보낸다. 실제 delete API 는 만들지 않았다(범위 밖).

---

## 2. 지점 필터를 적용한 함수·프로시저 목록

**DB 함수 (선택적 `branchIds?: string[]`, 빈 배열 → 빈 결과, 10개 초과 → 청크 분할)**

1. `listOperationsLeads(limit, branchIds?)` — `server/db/partnerLeads.ts:66`
2. `listReferralCodes(branchIds?)` — `server/db/partnerReferrals.ts:119`

**tRPC 프로시저 (`firebaseAgentProcedure` → `branchScopedProcedure`)**

3. `partnerAdmin.leads` — `server/routers/partnerAdmin.ts:23`
4. `partnerAdmin.leadDetail` — `server/routers/partnerAdmin.ts:28` (조회 후 `branchId` 소유 검증, 불일치 시 `null`)
5. `partnerAdmin.referralPerformance` — `server/routers/partnerAdmin.ts:75`

**스코프 판정 (읽기 전용으로 재사용, 미수정)**

- `resolveBranchScope(user, branches)` — `shared/branchScope.ts`, `server/_core/trpc.ts:149` 에서 호출
- 규칙: `president`·`super_admin` → `{kind:"all"}` / 그 외 → `{kind:"only", ids:[branchId]}` /
  `branchId` 없음 → `{kind:"only", ids:[]}` → **전체가 아니라 빈 결과**

---

## 3. 확인 절차를 붙인 버튼 전체 목록

| # | 파일:line | 버튼 | 확인 문구 | 연타 방지 |
|---|---|---|---|---|
| 1 | `pages/AdminPricingRules.tsx:67-68`, `:132` | 특판 코드 삭제 | 특판 코드 "{code}"를 정말 삭제하시겠습니까? | `disabled={deleteCodeMutation.isPending}` + 핸들러 조기 반환 |
| 2 | `pages/AdminPricingRules.tsx:34`, `:89-90` | 규칙 저장 | (확인 없음 — 되돌릴 수 있는 저장) | `disabled={!rules \|\| saveMutation.isPending}` + 조기 반환, "저장 중..." |
| 3 | `pages/AdminPricingRules.tsx:45`, `:124-125` | 특판 코드 추가 | (확인 없음) | `disabled={createCodeMutation.isPending}` + 조기 반환 |
| 4 | `components/admin/AdminPartnerCareerSection.tsx:126-129` | 파트너 경력 카드 삭제 | 커리어 카드 "{title}" 항목을 정말 삭제하시겠습니까? | `disabled={remove.isPending}` + 조기 반환 |
| 5 | `components/admin/AdminPartnerHeroSection.tsx:155-159` | 히어로 슬라이드 삭제 | 히어로 슬라이드 "{headline}" 항목을 정말 삭제하시겠습니까? / 삭제 즉시 공개 페이지에 반영됩니다. | `disabled={remove.isPending}` + 조기 반환 |
| 6 | `pages/AdminPartnerLeads.tsx:151-152` | 파트너 승인 | 파트너스 신청을 승인하고 추천인 코드를 발급하시겠습니까? | `approvePartner.isPending` 조기 반환 + `isApproving` 전달 |
| 7 | `pages/AdminPartnerLeads.tsx:158-159` | 파트너 거절 | 파트너스 신청을 정말 거절하시겠습니까? | `rejectPartner.isPending` 조기 반환 + `isRejecting` 전달 |
| 8 | `pages/AdminPartnerContent.tsx:112-116` | 콘텐츠 비공개 처리 | 공개 상태를 비공개로 전환하시겠습니까? | `disabled={save.isPending}` + 조기 반환 |
| 9 | `components/admin/SettlementBoard.tsx:53-56` | 전체 확정 | {yearMonth} 월 미확정 파트너 {n}명의 정산을 전체 확정하시겠습니까? | `disabled={confirmMutation.isPending \|\| confirmProgress !== null}` + `done/total` 진행률 |
| 10 | `components/admin/SettlementBoard.tsx:152` | 파트너 개별 확정 | (개별 1건 — 확인 없음) | `disabled` 에 `confirmProgress !== null` 추가 (일괄 확정 중 잠금) |

---

## 4. 깨뜨려서 검증한 3가지 — 실제 실행 출력

### (a) 지점 A 상담원 컨텍스트 → 지점 B 코드가 결과에 없음

**실행 방식(정직하게 밝힘):** 이 워크트리의 `.env` 에 들어 있는 자격 증명은 **운영 Firestore
(`coway-2026`)** 다. 검증용 데이터를 운영 DB 에 심는 것은 하지 않았다. 대신
`server/_core/firestore.ts` 가 export 하는 `firestore` 객체의 `collection` 만 인메모리 스텁으로
갈아끼우고, **`resolveBranchScope` 와 `listReferralCodes` 는 저장소의 실제 소스를 그대로 실행**했다.
Firestore 에 실제로 어떤 쿼리가 나가는지도 같이 찍었다.

```
$ npx tsx -e "... resolveBranchScope + listReferralCodes 실제 실행, firestore.collection 만 스텁 ..."

ctx.branchScope(agent@A) = {"kind":"only","ids":["A"]}
branchIds arg            = ["A"]
firestore query calls    = [["referralCodes","branchId","in","[\"A\"]"]]
codes returned           = ["CW-A1"]
branch B code present?   = false
listReferralCodes([])    = [] (length 0)
listReferralCodes(undef) = ["CW-A1","CW-B1"]
```

스텁 DB 에는 `{code:"CW-A1",branchId:"A"}` 와 `{code:"CW-B1",branchId:"B"}` 두 건이 들어 있었다.
지점 A 상담원 스코프로는 `CW-B1` 이 **나오지 않았고**, 실제로 나간 쿼리도
`referralCodes.where("branchId","in",["A"])` 였다. 마지막 줄은 대조군 — 인자를 주지 않으면
(대표/최고관리자 경로) 두 건 다 나온다. 즉 필터가 실제로 동작해서 걸러진 것이지, 데이터가
비어서 통과한 게 아니다.

**한계:** tRPC `referralPerformance` 프로시저 자체를 `createCaller` 로 호출하지는 않았다.
검증한 것은 그 프로시저가 쓰는 스코프 판정(`trpc.ts:149`)과 DB 조회(`partnerAdmin.ts:76-77` 의
동일한 인자 계산식 + `listReferralCodes`)다. 프로시저 레벨 vitest 는 남기지 못했다(§6 참고).

### (b) `branchIds: []` → 전체가 아니라 빈 결과

이건 **스텁 없이 실제 모듈을 그대로** 실행했다. 빈 배열 경로는 Firestore 에 닿기 전에 반환한다.

```
$ npx tsx -e "const m = require('.../server/db/partnerReferrals.ts'); const r = await m.listReferralCodes([]); ..."

listReferralCodes([]) -> [] | length = 0
```

`server/db/partnerReferrals.ts:121` 의 `if (branchIds.length === 0) return [];` 가 근거다.
`listOperationsLeads` 도 `partnerLeads.ts:68` 에 같은 가드가 있다.
스코프 쪽 대조군:

```
scope(agent, branchId=null)   = {"kind":"only","ids":[]}
```

지점 미배정 사용자는 `{kind:"all"}` 이 아니라 **빈 ids** 로 떨어지고, 그게 그대로 위 빈 결과 경로로 간다.

### (c) `currentYearMonthKst(new Date("2026-09-30T15:30:00Z"))` → `"2026-10"`

```
$ npx tsx -e "const m = require('.../shared/settlementStatus.ts'); ..."

currentYearMonthKst(new Date("2026-09-30T15:30:00Z")) = 2026-10
currentYearMonthKst(new Date("2026-08-31T16:00:00Z")) = 2026-09
settlementStatusLabel("paid") = 지급완료 | canConfirmAll("paid") = false | canMarkPaid("confirmed") = true
```

두 번째 줄이 `toISOString()` 을 쓰면 `"2026-08"` 이 나오는 시각이다. KST 로 `"2026-09"` 가 나온다.
세 번째 줄은 "이미 지급된 달에 전체 확정 버튼이 다시 뜨면 안 된다"의 근거 — `canConfirmAll("paid") === false`.

---

## 5. 검증 결과

```
$ cd customer-home && npx tsc --noEmit
TSC_EXIT=0        (에러 0건)

$ cd C:/tmp/cw-n3 && node customer-home/scripts/check-artifacts.mjs CL-N3
✅ [check-artifacts] Batch CL-N3: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

`npm run harness` 출력 마지막 12줄:

```
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 70.88초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

HARNESS_EXIT=0
```

(마지막 `HARNESS_EXIT=0` 은 하네스 출력이 아니라 종료 코드를 확인하려고 붙인 echo 다.)

전체 33게이트 중 이 배치와 직결되는 것: `지점 격리 스코프 검증 (check-branch-scope)`,
`화면-API 등급 정합성 검사 (check-rbac-parity)`, `4-Tier Stealth RBAC 권한 매트릭스`,
`가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)` — 전부 PASS.

---

## 6. 하지 못한 것

1. **`referralPerformance` 프로시저 레벨 vitest 를 남기지 못했다.** 계획서 1항은
   "상담원 컨텍스트로 `referralPerformance` 를 호출했을 때 지점 B 코드가 결과에 없는지 확인하는
   vitest" 를 요구한다. 4항 (a) 에서 실제 소스로 같은 경로를 실행해 보이긴 했지만, 이건 일회성
   스크립트라 **저장소에 남지 않는다.** 다음 사람이 `listReferralCodes` 를 고쳐도 아무 게이트가
   울리지 않는다. `server/routers/partnerAdmin.branchScope.test.ts` 같은 파일을 만들어
   `firestore.collection` 을 `vi.mock` 하고 `createCaller` 로 agent/president 두 컨텍스트를
   돌리는 것이 남은 일이다. 이번 라운드에서 못 한 이유는 7항.
2. **`_prod_batches/ARTIFACTS.json` 의 CL-N3 스펙에 `wired` 가 비어 있다.** `branchScopedProcedure`
   가 다시 사용처 0곳으로 돌아가도(원래 그래서 생긴 사고다) 산출물 게이트는 통과한다.
   `wired` 에 `branchScopedProcedure` 를 넣어 두는 게 맞지만, 이번 작업에서
   `ARTIFACTS.json` 을 건드리지 말라는 지시가 있어 손대지 않았다. 다음 배치에서 처리 권장.
3. **UI 실렌더 확인은 하지 않았다.** `RoleGate` 삭제 후 `AdminPricingRules` 화면이 그대로 렌더되는지,
   `AdminPartnerLeads` 의 승인 영역이 조건부 렌더로 바뀐 뒤 매니저 계정에서 정상 노출되는지는
   타입체크·단위테스트로만 확인했고 브라우저로 열어 보지는 못했다.
4. **`git commit` 하지 않았다.** 이번 지시에 "커밋하지 마라. 다음 단계에서 한다"가 명시돼 있었다.
5. 운영 Firestore 에 검증 데이터를 심지 않았다(의도적). 그래서 4항 (a) 는 스텁 기반이다.

---

## 7. 특이사항 — 테스트 파일 수정 경로

`SettlementBoard.test.tsx` 수정은 클로드가 직접 하지 않고 **agy(Antigravity)** 에 넘겼다.
세션 훅(`~/.claude/fable/hooks/orchestration-gate.py`)이 한 턴에 직접 수정 가능한 코드 파일을
1개로 제한하는데, 그 한 자리를 `SettlementBoard.tsx`(프로덕션 코드) 에 썼기 때문이다.
임시 `customer-home/PLAN.md` 에 owns 를 테스트 파일 1개로 못 박고 "단언 약화·skip 금지"를 명시해
디스패치했고, 결과는 `git diff` 로 교차검증했다 — 실제 변경은 `render(<SettlementBoard />)`
한 줄이 `render(<SettlementBoard initialYearMonth="2026-08" />)` 로 바뀐 것과 주석 1줄이 전부다.
임시 `customer-home/PLAN.md` 는 삭제했다.
이 제약 때문에 6항 1번의 새 테스트 파일 작성도 이번 턴에 함께 하지 못했다.
