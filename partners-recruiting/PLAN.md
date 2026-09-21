---
intent: 파트너스 수입 계산기(IncomeSimulator)가 관리자(customer-home)가 설정 가능한 15개 제품군 중 5개만 보여줘서, 나머지 10개 제품군은 단가를 설정해도 파트너 화면에 절대 반영되지 않는다. 15개 전부 계산에 포함시키되, 화면이 너무 길어지는 것을 막기 위해 기본 5개만 보이고 나머지 10개는 접었다 펼 수 있게 한다.
risk: medium (실사용 파트너가 보는 핵심 전환 화면 로직 변경, 단 결제·인가·DB 스키마는 건드리지 않음)
owns:
  - client/src/components/IncomeSimulator.tsx
  - client/src/components/IncomeSimulator.test.tsx
  - client/src/components/IncomeSimulatorCategoryRow.tsx
  - client/src/components/incomeSimulatorCategories.ts
owns_source: 클로드가 IncomeSimulator.tsx(189줄) 전체를 읽음 — CATEGORIES(7번 줄)가 5개뿐이고 units 초기값(38-40번 줄)도 5개뿐임을 확인. customer-home/server/partnerSchemas.ts:41-55의 commissionSchema byCategory enum에 15개 제품군이 정의돼 있음을 확인, 순서 그대로 가져옴(정수기·공기청정기·비데·연수기·매트리스·의류청정기·전기레인지·안마의자·가습기·제습기·에어컨·음식물처리기·원바디·안마베드·침대프레임). shared/referralPayout.ts의 computePayout()은 category가 임의 문자열이라 15개로 늘려도 타입 변경 불필요함을 확인. client/src/components/ui/collapsible.tsx에 radix react-collapsible 래퍼가 이미 설치돼 있음을 확인(새 의존성 설치 불필요, 이미 쓰는 패턴 재사용 — ConsentAccordion.tsx가 같은 라이브러리 사용). scripts/harness/line-limit-baseline.json의 maxOver200Files=10을 확인 — IncomeSimulator.tsx는 현재 이 10개 목록에 없으므로, 15개 카테고리 렌더링 로직을 다 넣으면 200줄을 넘겨 래칫을 깨뜨린다. 그래서 카테고리 한 줄(스테퍼) 렌더링을 IncomeSimulatorCategoryRow.tsx로, CATEGORIES 배열 정의를 incomeSimulatorCategories.ts로 분리한다(선택 확정, agy가 다시 고르지 말 것). IncomeSimulator.test.tsx(151줄) 기존 5개 테스트 케이스가 CATEGORIES 첫 5개(정수기·공기청정기·비데·매트리스·연수기)와 정확히 일치하는 걸 확인 — 그래서 기본 접힘 상태에 보이는 5개를 반드시 이 순서 그대로로 고정해서 기존 테스트가 최대한 그대로 통과하게 한다(순서를 바꾸면 안 됨). 또한 customer-home/scripts/check-i18n.mjs 마지막 부분(checkI18n(rootDir) 호출)을 직접 읽어, partners-recruiting에서 npm run check:i18n을 실행해도 실제로는 항상 customer-home/client/src만 스캔함을 확인함(파일 경로 기반이 아니라 스크립트 자체 rootDir 고정) — 이번 배치의 신규 하드코딩 한글 문구 2개는 이 게이트 대상이 아니다.
verify: npx tsc --noEmit && npx vitest run && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# P1 — IncomeSimulator 15개 제품군 전체 반영 + 접기/펼치기 UI

## 배경 (클로드가 코드로 확인)
- `IncomeSimulator.tsx:7` `CATEGORIES`가 5개뿐이라, 관리자가 나머지 10개 제품군(의류청정기·전기레인지·안마의자·가습기·제습기·에어컨·음식물처리기·원바디·안마베드·침대프레임)에 단가를 설정해도 파트너 수입 계산기에는 절대 나타나지 않고 계산에도 포함되지 않는다.
- `computePayout()`(shared/referralPayout.ts)은 카테고리 개수·이름에 제약이 없는 범용 함수라, 호출 쪽만 15개로 늘리면 된다.
- 사장님 지시: "너무 기니까 접었다 폈다 할 수 있게" — 15개를 한 번에 다 펼쳐두지 말고 기본 5개만 보이게, 나머지는 토글로 펼치게 한다.

## 할 일

1. **`client/src/components/incomeSimulatorCategories.ts` (신규 파일)**
   - `export const CATEGORIES = ["정수기","공기청정기","비데","연수기","매트리스","의류청정기","전기레인지","안마의자","가습기","제습기","에어컨","음식물처리기","원바디","안마베드","침대프레임"] as const;` — customer-home `server/partnerSchemas.ts:41-55`와 **완전히 동일한 철자·순서**로 옮겨 적을 것(다르면 관리자 설정 단가가 매칭 안 됨).
   - `export const DEFAULT_VISIBLE_COUNT = 5;` (기본으로 접혀서 보이는 개수 — 반드시 5, 위 배열의 앞 5개가 기존 5개 카테고리와 정확히 일치해야 함: 정수기·공기청정기·비데·연수기·매트리스 — 단 원래 순서가 "정수기, 공기청정기, 비데, 매트리스, 연수기"였던 것을 위 15개 표준 순서(정수기·공기청정기·비데·연수기·매트리스)로 맞추면 순서가 살짝 바뀐다. **이 변경은 의도된 것**이다 — 15개 표준 순서를 전사에서 하나로 통일하는 게 우선이며, `IncomeSimulator.test.tsx`도 이 순서에 맞춰 같이 고친다(아래 3번).

2. **`client/src/components/IncomeSimulatorCategoryRow.tsx` (신규 파일, IncomeSimulator.tsx의 121~159번 줄 스테퍼 UI를 그대로 옮김)**
   - props: `{ category: string; count: number; rate: number | null; onChange: (diff: number) => void }` — **`rate`는 부모가 이미 `rates.byCategory?.[cat] ?? defaultUnitRate`로 병합해서 넘긴 최종값**이다. 이 컴포넌트 안에서는 `byCategory`/`defaultUnitRate`를 다시 참조하지 마라, `rate` 하나로 `isConfigured = rate != null && rate > 0`과 `lineAmount = count * rate`를 계산한다.
   - `-` 버튼 `disabled={!isConfigured || count <= 0}`, `+` 버튼 `disabled={!isConfigured || count >= 10}` — **10대 상한을 반드시 그대로 유지**한다(기존 82~89번 줄 `updateUnits`의 `Math.min(10, ...)`과 짝을 이루는 조건이니 빠뜨리면 UI만 10 이상으로 보이는 버그가 난다).
   - 기존 JSX(카테고리명, 단가 표시, `-`/`+` 버튼, `aria-label` 문구 등)를 **문구·클래스 하나도 바꾸지 말고** 그대로 옮긴다(회귀 테스트가 문구를 그대로 assert하고 있음).

3. **`client/src/components/IncomeSimulator.tsx` 수정**
   - `CATEGORIES`/`units` 초기값을 `incomeSimulatorCategories.ts`에서 가져오도록 변경. `units` 초기값은 `정수기: 1, 공기청정기: 1`만 유지하고 나머지 13개는 0(기존 동작과 동일, 새 10개도 0).
   - `items`/`payout` 계산은 **항상 15개 전체**를 대상으로 한다(펼쳐지지 않은 카테고리도 units=0으로 계산에 포함 — 이미 0이므로 결과 값에는 영향 없음, 단순화를 위해 숨김 여부와 계산 대상을 분리하지 않는다).
   - 펼침 상태는 `const [expanded, setExpanded] = useState(false);` 로 **직접 관리**하고, `Collapsible`에 `open={expanded} onOpenChange={setExpanded}`로 넘긴다(Radix 내부 상태를 몰래 읽지 마라 — 토글 버튼 문구는 이 `expanded` state로 직접 분기: `expanded ? "접기 ▴" : "나머지 10개 제품군 보기 ▾"`). `aria-expanded`는 Radix `CollapsibleTrigger`가 자동으로 붙여주니 따로 설정하지 마라.
   - `wallet-steppers` 목록 렌더링을 `@radix-ui/react-collapsible` 기반 `Collapsible`/`CollapsibleTrigger`/`CollapsibleContent`(client/src/components/ui/collapsible.tsx, 이미 있음, 새로 만들지 마라)로 감싼다:
     - 기본 노출: `CATEGORIES.slice(0, DEFAULT_VISIBLE_COUNT)` 5개를 `IncomeSimulatorCategoryRow`로 항상 렌더링(Collapsible 밖, 접기 대상 아님).
     - `CollapsibleContent` 안에 나머지 10개(`CATEGORIES.slice(DEFAULT_VISIBLE_COUNT)`)를 렌더링.
     - **`CollapsibleContent`가 `open=false`일 때 DOM에서 실제로 완전히 사라지는지, 아니면 `hidden` 속성만 붙고 노드는 남는지는 이 저장소의 Radix 버전으로 실제 테스트를 돌려서 확인해라(추측 금지)** — 후자라면 4번 테스트의 "단가 미설정 개수" assertion은 `within(container.querySelector('[data-state="closed"]'))` 등으로 범위를 좁히거나 `expanded`를 켠 상태에서만 세는 식으로 조정해라.
     - 초기 상태는 **닫힘(collapsed)**, 즉 `expanded` 초기값 `false`.
   - 5개 초과 상태에서도 `IncomeSimulator.tsx` 파일 자체는 200줄 이하를 유지한다(1·2번 분리로 확보).

4. **`client/src/components/IncomeSimulator.test.tsx` 수정 (현재 151줄, 이 파일도 200줄 넘으면 하네스 line-limit 게이트 대상이다 — 새 케이스는 간결하게, 필요하면 반복되는 `commission` mock 객체를 파일 상단 헬퍼 변수로 뽑아서 줄 수를 아껴라)**
   - 기존 5개 테스트에서 `computePayout([...])`을 호출하는 부분은 **반드시 15개 항목 전체**를 배열로 넘겨라(프로덕션 코드가 이제 15개 전체로 계산하므로, 5개만 넘기면 실제 컴포넌트 렌더 결과와 mock 기대값이 어긋난다) — 순서는 표준 15개 순서(정수기·공기청정기·비데·연수기·매트리스·의류청정기·전기레인지·안마의자·가습기·제습기·에어컨·음식물처리기·원바디·안마베드·침대프레임), 새 10개는 전부 `units: 0`.
   - `"disables stepper..."` 테스트: `byCategory: { 정수기: 70000 }`만 설정된 경우 **기본 노출(닫힌 상태) 5개 중 정수기 제외 4개**가 "단가 미설정"으로 보여야 한다 — 실제 렌더링해서 몇 건 나오는지 확인하고 그 실측값을 assertion에 쓴다(3번 항목의 DOM 잔존 여부에 따라 4가 아닐 수 있음, 추측하지 말 것).
   - 새 테스트 최소 2개 추가: (a) 기본(닫힌) 상태에서 나머지 10개 카테고리 이름 중 하나(예: "원바디")가 `screen.queryByText`로 안 잡히다가, 토글 버튼(`getByRole("button", { name: /나머지 10개/ })`) 클릭 후 나타난다. (b) 숨겨진 카테고리에 관리자가 설정한 단가가 있어도(`byCategory: { 원바디: 30000 }`, 초기 units 0) 컴포넌트가 무한 루프 없이 정상 렌더링된다 — 렌더 후 `screen.getByText(/이번 달 예상 수입/)`가 존재하는지만 확인하면 충분하다([[esbuild-runtime-gate-for-pure-modules]]류 무한 리렌더 재발 방지 차원, 굳이 net 금액까지 계산해서 assert하지 마라).

## 검증
`npx tsc --noEmit && npx vitest run && npm run build && npm run harness` 전부 exit 0. `npm run harness`는 파이프로 감싸지 말고 결과를 그대로 REPORT에 붙여라(과거 파이프 마스킹 사고 재발 방지). `line-limit-baseline.json` 게이트가 새로 FAIL 나면(=10개 초과) 안 된다 — `IncomeSimulator.tsx`·`IncomeSimulator.test.tsx` 각각의 최종 줄 수를 REPORT에 적어라.

## 하지 말 것
- `shared/referralPayout.ts`(computePayout)는 건드리지 마라. 이미 15개를 그대로 받을 수 있는 범용 함수다.
- customer-home의 `commissionSchema`(server/partnerSchemas.ts)는 이 배치 범위 밖이다. **읽기만 하고 고치지 마라** — owns 밖이다.
- 새 카테고리 아이콘·이미지를 추가하지 마라(기존 5개도 아이콘 없이 텍스트만 쓰고 있다, 일관성 유지).
- 토글 버튼 문구("나머지 10개 제품군 보기 ▾"/"접기 ▴")는 `t()` i18n 키로 감싸지 않고 하드코딩 그대로 둬도 된다 — `npm run check:i18n`은 이 저장소(`partners-recruiting`)가 아니라 `customer-home/client/src`만 스캔하도록 스크립트에 고정돼 있어(클로드가 `customer-home/scripts/check-i18n.mjs` 끝부분의 `checkI18n(rootDir)` 호출을 직접 읽어 확인함) 이 파일은 애초에 이 게이트 대상이 아니다. 단, 이 사실을 이용해 다른 파일에 새 하드코딩을 마구 추가하지는 마라 — 이번 배치의 신규 문구 2개에 한한 예외다.
- 후기(REAL STORY, TestimonialCards) 관련 작업은 이 배치와 무관하다 — 건드리지 마라(별도 배치 P2로 진행 예정).
- `git push` 금지. 세컨드브레인 금고 접근 금지.
