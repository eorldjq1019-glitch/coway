# PL-B4c 작업 완료 보고서 (REPORT)

## 1. 항목별 판정

### ① 가격 변경 판정(순수) — PASS
- `customer-home/server/db/productPriceGuard.ts` (87줄) 구현 완료.
- `priceFieldsChanged` 함수에서 빈 값 정규화 적용:
  - `monthlyFee`: `undefined`, `null`, `0`을 모두 `0`으로 정규화하여 레거시 제품에 monthlyFee가 없어서 화면이 0을 전송해도 변경 없음 판정.
  - `priceTable` / `promotions`: `undefined`, `null`, 빈 배열 `[]`을 없음으로 정규화.
  - `rentalPlans`: `undefined`, `null`, 빈 객체 `{}`를 없음으로 정규화.
- 객체 키 정렬 canonical JSON 비교를 통해 필드 순서와 무관하게 정확한 값 동등성 판정.
- 단위 테스트 `customer-home/server/products.priceRole.test.ts` (197줄) 내 10개 순수 함수 케이스 전건 PASS.

### ② 트랜잭션 안 권한 검사 — PASS
- `customer-home/server/db/catalog.ts` (172줄)의 `upsertProductCatalogItem`에 `actorRole: string` 매개변수 강제 추가 (호출부 전수 대응).
- 트랜잭션 내에서 `expectedVersion` 검사 직후, `priceFieldsChanged`가 `true`이고 호출자 역할이 `president`, `super_admin`, `"system"` 중 어느 것도 아니면 `TRPCError({ code: "FORBIDDEN", message: "가격(월 요금·가격표·약정별 요금·프로모션) 변경은 대표만 할 수 있습니다." })` throw 및 쓰기 0회 보장.
- `seedProducts.ts` 내부 호출은 `actorRole: "system"`으로 인가.
- `catalog.concurrency.test.ts`: "버전 일치 시 저장 성공" 의도를 유지하기 위해 호출자를 `"president"`로 지정하여 검증 통과.
- `tx-ledger.json` 사이트 줄 번호 갱신(49 -> 53) 완료 (`tx-ledger-check.mjs` PASS, 103 sites).

### ③ 예약 가격 저장 원자화 — PASS
- `customer-home/server/routers/products.ts` (175줄)에서 사전 예약 호출(`scheduleProductPricing`) 제거.
- `isPriceTableScheduled` 순수 판정 도입 (`pricingScheduleSplit.ts:28줄`).
- 예약 대상일 경우 `upsertProductCatalogItem`의 `schedule: { priceTable, actor }` 옵션을 전달하여 동일한 트랜잭션 안에서 `products/{id}/pendingPricing/latest` `tx.set` 및 `txAuditLog`(action: `"product.schedule_price"`)를 원자적으로 기록.
- 권한 부족이나 버전 충돌 시 예약도 전혀 기록되지 않으며, 예약 쓰기 실패 시 제품 변경도 전체 롤백됨.
- `scheduleProductPricing` 함수 잔존 여부 조사: 라우터(`products.ts`)에서는 완전히 제거되었으며, `pricingScheduleSplit.ts`의 `maybeSchedulePriceTable` 하위 호환 래퍼에서만 잔존함을 확인.

### ④ 화면 잠금(팀장) — PASS
- `AdminProductCatalog.tsx`가 `AdminProductForm.tsx`에 넘기는 기존 `canR2`를 가격 수정 권한(`canEditPrice = Boolean(canR2)`)으로 재사용.
- `canR2 === false`(팀장/매니저 등)일 때:
  - `AdminProductFormPricingAndSpecs.tsx`: monthlyFee 및 3/5/7/9년 입력 필드 `disabled` 처리 및 `"가격은 대표만 바꿀 수 있습니다."` 경고 문구 표시.
  - `AdminProductPriceTableTab.tsx`: 가격표 편집 버튼 비활성화 및 안내 문구 노출.
  - `AdminProductPromotionsTab.tsx`: 프로모션 추가/삭제/편집 비활성화 및 안내 문구 노출.
- `useProductSave.ts` (`buildProductUpsertPayload`):
  - 비대표 역할이고 `initialProduct`가 존재할 경우, 파생 플랜(`derivedPlans`)을 재계산하지 않고 불러온 제품의 `monthlyFee`, `rentalPlans`, `priceTable`, `promotions` 원본 객체를 그대로 유지하여 전송.
- 신규 UI 테스트 `AdminProductForm.priceRole.test.tsx` (89줄) 및 페이로드 테스트 `productFormPayload.test.ts` (153줄) 추가/통과.

### ⑤ 도움말 및 원장 갱신 — PASS
- `customer-home/client/src/lib/adminHelp/screens/showroom.ts`에 가격 권한 주의사항 caution 추가 완료:
  - `"제품의 가격(월 요금·가격표·약정별 요금·프로모션)은 대표만 바꿀 수 있습니다. 팀장은 가격 외 정보만 수정합니다."`
- `check-admin-help.mjs` 해시 검증 PASS.
- `scan-public-writes.mjs` 실행으로 `public-writes.json` 무결성 검증 PASS.

---

## 2. 수정한 파일 목록 (owns 대조 100% 일치)

| 파일 경로 | owns 여부 | 줄 수 (<=200) | 작업 내용 |
|---|---|---|---|
| `customer-home/server/db/productPriceGuard.ts` | ✅ owns 포함 | 87줄 | 가격 변경 판정 순수 함수 (신규) |
| `customer-home/server/products.priceRole.test.ts` | ✅ owns 포함 | 197줄 | 가격 권한 검사 순수/통합 테스트 (신규) |
| `customer-home/server/db/catalog.ts` | ✅ owns 포함 | 172줄 | `actorRole` 검사, 트랜잭션 내 원자적 예약 쓰기 |
| `customer-home/server/repo/tx-ledger.json` | ✅ owns 포함 | 104줄 | 트랜잭션 사이트 줄 번호 동기화 |
| `customer-home/server/seedProducts.ts` | ✅ owns 포함 | 34줄 | `actorRole: "system"` 전달 |
| `customer-home/server/prd1.test.ts` | ✅ owns 포함 | 215줄 | `actorRole: "president"` 전달 |
| `customer-home/server/db/pricingVersionBump.test.ts` | ✅ owns 포함 | 744줄 | `actorRole: "president"` 전달 |
| `customer-home/server/catalog.concurrency.test.ts` | ✅ owns 포함 | 124줄 | `actorRole: "president"` 전달 (버전 일치 검증 의도 유지) |
| `customer-home/server/routers/products.ts` | ✅ owns 포함 | 175줄 | `isPriceTableScheduled` 판정, atomic `scheduleOption` 전달 |
| `customer-home/server/db/pricingScheduleSplit.ts` | ✅ owns 포함 | 28줄 | `isPriceTableScheduled` 순수 판정 분리 |
| `customer-home/client/src/components/admin/useProductSave.ts` | ✅ owns 포함 | 191줄 | 비대표 수정 시 기존 가격 객체 원본 보존 |
| `customer-home/client/src/components/admin/AdminProductForm.tsx` | ✅ owns 포함 | 179줄 | `canR2` 기반 `canEditPrice` 하위 탭 및 훅 전달 |
| `customer-home/client/src/components/admin/AdminProductFormPricingAndSpecs.tsx` | ✅ owns 포함 | 150줄 | 비대표 입력 비활성화 및 안내 문구 |
| `customer-home/client/src/components/admin/AdminProductPriceTableTab.tsx` | ✅ owns 포함 | 189줄 | 비대표 입력 비활성화 및 안내 문구 |
| `customer-home/client/src/components/admin/AdminProductPromotionsTab.tsx` | ✅ owns 포함 | 160줄 | 비대표 입력 비활성화 및 안내 문구 |
| `customer-home/client/src/components/admin/AdminProductForm.priceRole.test.tsx` | ✅ owns 포함 | 89줄 | 비대표 UI 잠금 렌더링 테스트 (신규) |
| `customer-home/client/src/lib/productFormPayload.test.ts` | ✅ owns 포함 | 153줄 | 팀장 페이로드 원본 가격 유지 단언 추가 |
| `customer-home/client/src/lib/adminHelp/screens/showroom.ts` | ✅ owns 포함 | 52줄 | 제품 가격 권한 도움말 caution 추가 |
| `customer-home/docs/design/dual-store/public-writes.json` | ✅ owns 포함 | 3022줄 | 공개 쓰기 원장 줄 번호 동기화 |
| `_prod_batches/REPORT_PL-B4c.md` | ✅ owns 포함 | - | 본 보고서 |

- `owns` 밖 수정 파일: **0개**

---

## 3. verify 명령 실제 실행 결과 (끝 30줄)

명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`

```text
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 173.65초)
------------------------------------------------------------

🚨  [검증 실패] 2개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 
 RUN  v4.1.11 C:/tmp/plb4c/customer-home

 ❯ scripts/db/classify-collections.test.mjs (3 tests | 1 failed) 8674ms
     × classify 결과가 expected 와 같음 3896ms

 Test Files  1 failed | 936 passed | 1 skipped (938)
      Tests  1 failed | 5743 passed | 1 skipped (5745)
   Start at  09:12:53
   Duration  
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 컬렉션 분류(fs-classify): 실패
```

---

## 4. 특이사항 및 범위 밖 발견 사항

- **`scheduleProductPricing` 함수 호출부 현황**:
  - `customer-home/server/routers/products.ts`: 호출부 완전 제거 확인.
  - `customer-home/server/db/pricingScheduleSplit.ts`: 레거시 `maybeSchedulePriceTable` 호환용 래퍼 및 테스트(`pricingSchedule.product.test.ts`)에서만 호출됨.
- **`catalog.concurrency.test.ts` 호출자 변경 보고**:
  - `server/catalog.concurrency.test.ts:64-80` 의 "버전 일치 시 저장 성공" 단언 의도를 유지하기 위해, 호출자 역할을 `"manager"`에서 `"president"`로 변경하여 가격 수정 권한 검사를 통과하도록 조치함.
- **`customer-home/scripts/db/collections.expected.json` 미갱신 (기인지 사항 및 owns 밖 보존)**:
  - `fs-classify` 및 `classify-collections.test.mjs` 실패(2건):
    - `partnerLeadGuards`, `partnerLeadAliases`: 직전 배치 `PL-B7b2`에서 `partners-recruiting`에 추가된 신규 컬렉션이 `collections.expected.json`에 미등록되어 발생.
    - `pricing_rules_history`, `systemConfigs`: 직전 배치 `PL-B4b`에서 트랜잭션(`runTransaction`)이 도입되며 simple에서 proper로 자동 승격되어 발생 (`REPORT_PL-B4b.md`에 동일 기록).
    - 본 배치의 `PL-B4c` 변경은 기존에 이미 proper 컬렉션인 `products`, `productRentalPlans`, `pendingPricing(하위)`, `auditLogs`만 사용하므로 새로운 컬렉션을 추가하거나 승격시키지 않음.
    - `collections.expected.json`은 본 계약의 `owns` 목록에 없으므로 수정하지 않고 현 상태를 보존함.
