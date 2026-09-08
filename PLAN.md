---
intent: 거짓 성공을 반환하는 발주 API·가짜 전화번호 DB 저장·도달 불가 죽은 화면과 템플릿 잔재를 제거한다
risk: high
owns:
  - customer-home/server/routers.ts
  - customer-home/server/routers/inventoryScmRouter.ts
  - customer-home/server/routers/plannerMboRouter.ts
  - customer-home/server/db/inventoryScm.ts
  - customer-home/server/db/plannerMbo.ts
  - customer-home/server/db/syncFailures.ts
  - customer-home/server/_core/dataApi.ts
  - customer-home/shared/syncPayload.ts
  - customer-home/shared/syncPayload.test.ts
  - customer-home/client/src/pages/AdminInventoryScm.tsx
  - customer-home/client/src/pages/AdminInventoryScm.css
  - customer-home/client/src/pages/AdminPlannerMbo.tsx
  - customer-home/client/src/pages/AdminPlannerMbo.css
  - customer-home/client/src/components/Map.tsx
  - partners-recruiting/server/_core/llm.ts
  - partners-recruiting/server/_core/map.ts
  - partners-recruiting/server/_core/voiceTranscription.ts
  - partners-recruiting/server/_core/heartbeat.ts
  - partners-recruiting/server/_core/imageGeneration.ts
  - partners-recruiting/server/_core/notification.ts
  - partners-recruiting/server/_core/dataApi.ts
  - partners-recruiting/shared/roles.ts
  - partners-recruiting/server/db.ts
verify: cd customer-home && npm run check && npx vitest run && npm run harness && npm run build
attempt: 1
open:
  - none
---

# A1 — 죽은 화면·템플릿 잔재 삭제 + 가짜 개인정보 저장 차단

## 공통 규칙

- 계획을 **재해석하지 마라.** 애매하면 `open`으로 보고하고 그 부분만 멈춘다.
- 미커밋 변경을 원복하지 마라. `owns` 밖 파일은 **읽어도 되지만 고치지 마라.**
- **push 금지.** 커밋까지만. **세컨드브레인 접근 금지.**
- REPORT에는 명령 **출력 원문**을 붙인다. "통과했습니다" 문장만 있으면 인정하지 않는다.

## 사실 (클로드가 코드로 확인한 것)

1. `customer-home/server/routers/inventoryScmRouter.ts:21-26`
   ```ts
   .mutation(async ({ input }) => {
     return { success: true, message: `${input.productId} 제품 ${input.quantity}대 본사 긴급 입고 요청이 완료되었습니다.` };
   });
   ```
   **아무 부작용 없이 항상 성공을 반환한다.** 화면엔 완료 토스트가 뜨는데 실제 발주는 없다.

2. `customer-home/server/db/inventoryScm.ts:29` 와 `customer-home/server/db/plannerMbo.ts:42`
   — 둘 다 `TRPCError` `not_implemented` 를 무조건 throw 한다.

3. `customer-home/client/src/pages/AdminInventoryScm.tsx` 와 `AdminPlannerMbo.tsx`
   — `App.tsx` 에 `<Route>` 없음, `AdminNavAccordion.tsx` 메뉴에도 없음(둘 다 grep 0건).
   **화면으로는 도달할 수 없다.** 다만 `server/routers.ts:70-71` 에 tRPC 라우터는 마운트돼 있어
   API로는 호출 가능하다.

4. `customer-home/server/db/syncFailures.ts:88-89`
   ```ts
   name: consult.name || "***",
   phone: consult.phone || "010-0000-0000",
   ```
   재시도 경로가 **가짜 번호를 Supabase `consultation_leads` 에 실제로 저장한다.**

5. 템플릿 잔재(참조 0건, 파일명 grep 교차확인 완료):
   `customer-home/server/_core/dataApi.ts`(64줄),
   `customer-home/client/src/components/Map.tsx`(좌표가 뉴욕인 Google Maps 템플릿),
   `partners-recruiting/server/_core/` 의 `llm.ts`(454) `map.ts`(319) `voiceTranscription.ts`(284)
   `heartbeat.ts`(213) `imageGeneration.ts`(161) `notification.ts`(114) `dataApi.ts`(64),
   `partners-recruiting/shared/roles.ts`(36줄 — 이 앱엔 인증이 없다).

## 할 일

### 1. SCM·MBO 제거
- `customer-home/server/routers.ts` 에서 `plannerMbo` / `inventoryScm` **등록 줄과 import 줄을 지운다.**
- 아래 8개 파일을 삭제한다:
  `server/routers/inventoryScmRouter.ts` `server/routers/plannerMboRouter.ts`
  `server/db/inventoryScm.ts` `server/db/plannerMbo.ts`
  `client/src/pages/AdminInventoryScm.tsx` `client/src/pages/AdminInventoryScm.css`
  `client/src/pages/AdminPlannerMbo.tsx` `client/src/pages/AdminPlannerMbo.css`
- **삭제 전** 각 경로에 `git log --oneline -- <경로>` 를 돌려 이력이 남아 있는지 확인하고
  그 출력을 REPORT에 붙여라. (파일이 작업 트리에 없다고 유실이 아니다.)

### 2. 가짜 개인정보 저장 차단
`customer-home/shared/syncPayload.ts` 를 새로 만든다:

```ts
export interface SyncPayloadOk { ok: true; payload: Record<string, unknown>; }
export interface SyncPayloadFail { ok: false; reason: string; }

export function buildConsultationSyncPayload(
  consultationId: string,
  consult: Record<string, any>,
): SyncPayloadOk | SyncPayloadFail
```

규칙:
- `consult.name` 이 비었으면 `{ ok:false, reason:"missing_required_field" }`
- `consult.phone` 이 비었으면 `{ ok:false, reason:"missing_required_field" }`
- 통과하면 기존 `syncFailures.ts:86-100` 이 만들던 것과 **같은 필드 구성**의 payload를 돌려준다.
  (`id, name, phone, email, preferred_at, monthly_total, term, product_count, channel` 등
  현재 코드에 있는 필드를 그대로 옮겨라. 필드를 임의로 추가·삭제하지 마라.)
- **`"***"` 이나 `"010-0000-0000"` 같은 대체값을 절대 쓰지 마라.**

`syncFailures.ts` 는 이 함수를 쓰도록 고친다:
- `ok:false` 면 Supabase upsert를 **건너뛰고**, 해당 `sync_failures` 문서에
  실패 사유 `"missing_required_field"` 를 기록한 뒤 다음 건으로 넘어간다.
  (성공 카운트에 넣지 마라.)

`customer-home/shared/syncPayload.test.ts` 에 최소 3개 `it(...)`:
- 이름 없음 → `ok:false`
- 번호 없음 → `ok:false`
- 정상 입력 → `ok:true` 이고 `JSON.stringify(payload)` 에
  `"010-0000-0000"` 과 `"***"` 이 **포함되지 않음**을 단언

### 3. 템플릿 잔재 삭제
위 사실 5번의 파일들을 삭제한다.
삭제로 `partners-recruiting/server/db.ts` 의 `export *` 배럴이 깨지면 그 줄을 정리한다.

## 하지 마라 / 단, 이건 해도 된다

- **하지 마라**: SCM·MBO 기능을 새로 구현하는 것. 이번엔 삭제만 한다.
- **하지 마라**: 아래는 **지우지 마라.** 기능 누락일 가능성이 있어 사장님 판단이 필요하다.
  `EstimateReceiptWidget` `PenaltySimulationWidget` `DiscountBenefitBanner` `BundleUpsellChip`
  `pricingSchedule.ts` `raiseSettlementDispute` `dispatchLeadPostCreation`
  `createSlaAlertNotification` `isPortalTokenRevoked`
  → **참조 0건 목록만 REPORT에 정리**하고 코드는 그대로 둔다.
- **단, 해도 된다**: 삭제 때문에 깨지는 import·타입·배럴 export를 고치는 것.
- **단, 해도 된다**: `syncFailures.ts` 안에서 payload를 만들던 인라인 코드를 지우는 것
  (그게 이 작업의 목적이다).

## 완료 조건

`cd customer-home && npm run check && npx vitest run && npm run harness && npm run build`
가 **exit 0**. 그 출력을 REPORT에 그대로 붙여라.

추가로 `node scripts/check-artifacts.mjs CL-A1` 이 exit 0 이어야 한다.
