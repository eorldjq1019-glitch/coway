---
intent: C6 실측(클로드, 실제 R2 이미지) 잔여 — 다가구 정수기에서 스탠드형 모델이 아일랜드 바 앵커(탁상형용, 폭 18%)에 놓여 바닥에서 떠 보인다. 스탠드형은 주거형과 무관하게 바닥 앵커를 써야 한다. 또 C5-C `operations.ts`의 `scaleAlerts` 조회에 `.catch(() => null)` 오류 위장이 남았다
risk: low
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/server/routers/operations.ts
  - customer-home/server/**/*.test.ts
  - _prod_batches/C6-B/**
verify: cd customer-home && node scripts/check-artifacts.mjs C6-B && npx vitest run && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - C6는 tworoom에만 purifier-stand 앵커를 두고 stand 판정을 주거형별로 했다. 판정은 모델 기준(매니페스트 subtype/이름 "스탠드")으로 전 주거형에 적용
open:
  - none
---
# C6-B — 스탠드형 정수기 바닥 앵커 + 오류 위장 제거
1. `roomAnchors.ts`: `isStandType(model)` = 매니페스트 `subtype`이 "스탠드형"이거나 이름에 "스탠드"/"stand" 포함. 스탠드형이면 어느 주거형이든 `{ bottomY: 88, centerX: 35, widthPct: 24 }`(studio·apt84는 각 사진 바닥 기준: studio 86/35/24, apt84 90/30/22 — 클로드 격자 실측). 탁상형만 기존 상판 앵커.
2. 같은 규칙을 공기청정기 탁상형(있으면)에는 적용하지 않음(전부 바닥).
3. `operations.ts` `scaleAlerts.list`: `.catch(() => null)` 삭제, 실패는 TRPCError로 전파(화면은 기존 오류 표시).
4. 테스트: 스탠드 판정 3케이스, 주거형별 앵커, scaleAlerts 실패 시 throw.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 검증 포그라운드. 커밋 1개 `C6-B: 스탠드형 정수기 바닥 앵커 전 주거형 적용, scaleAlerts 오류 위장 제거`. REPORT 원문.

## 5. 하네스 200줄 래칫 FAIL 정정(클린 워크트리 ee3d06e 실측)
- `client/src/components/home/1an/MobileProductModelSheet.tsx`가 C4-D 병합으로 153→155줄(래칫 기준선 153). 색상 칩·가격 표시 블록을 `MobileProductModelSheetDetail.tsx` 또는 신규 `MobileProductModelSheetPrice.tsx`로 옮겨 **150줄 이하**로. `scripts/harness/baseline.json` 수치는 낮추는 방향으로만 갱신.
- owns 추가: `customer-home/client/src/components/home/1an/MobileProductModelSheet*.tsx`, `customer-home/scripts/harness/baseline.json`.
