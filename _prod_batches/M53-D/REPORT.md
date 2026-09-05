# M53-D 작업 완료 보고서: 정산 보드 실데이터 + API 장애 시 화면 공백 방지

## 4대 의사결정 카드

### 1. 결정 (Decision)
- **정산 보드 실데이터 바인딩 및 타입 안전성 확보**:
  - `customer-home/server/db/partnerSettlements.ts`에 `listPartnerSettlementsForMonth(yearMonth)` 신설: 월별 파트너 정산 내역 집계(`partnerId`, `name`, `cowaySellerCode`, `contracts`, `estimated`, `hqAmount`, `confirmedAt`, `unmapped`).
  - `customer-home/server/routers/partnerSettlementRouter.ts`에 `listForMonth` tRPC 쿼리 프로시저 신설.
  - `customer-home/client/src/components/admin/SettlementBoard.tsx`에서 기존 존재하지 않던 프로시저 호출 및 `as any` 캐스팅을 100% 제거하고 `trpc.partnerSettlement.listForMonth.useQuery({ yearMonth })`를 직접 연동.
- **API 장애 시 화면 공백 방지 (우아한 실패 & 에러 경계)**:
  - `partners-recruiting/client/src/components/ErrorBoundary.tsx`에 커스텀 `fallback?: ReactNode` 지원 추가.
  - `partners-recruiting/client/src/pages/Home.tsx`에서 `public.config`, `heroSlides`, `content` tRPC 쿼리가 실패하거나 지연되어도 `DEFAULT_COMMISSION`, 정적 FAQ 폴백, 기본 캐러셀 슬라이드로 정상 렌더링되도록 구현하고, 상단에 "일부 정보를 불러오지 못했습니다. 기본 설정으로 표시 중입니다." 안내 배너 노출. 주요 섹션을 `ErrorBoundary`로 보호.
  - `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx`에서도 주거 카드 및 가전 설정 쿼리 오류 발생 시 기본 주거 목록 및 폴백 카드를 렌더링하며 "일부 맞춤 가전 정보를 불러오지 못했습니다. 기본 구성으로 표시 중입니다." 배너 및 `ErrorBoundary` 적용.

### 2. 이유 (Reason)
- 기존 관리자 화면 `SettlementBoard`가 백엔드에 존재하지 않는 프로시저를 호출하여 항상 빈 목록이 표시되고 임시 `as any` 우회가 남아있었음. 이를 정식 스키마와 집계 함수로 교체하여 운영 데이터가 올바르게 로드되도록 정상화.
- 파트너스 홈 및 고객용 홈 화면에서 네트워크 순시 단절이나 tRPC 백엔드 에러 발생 시 히어로 이하 주요 섹션(지갑, 가전 선택, FAQ, CTA)이 통째로 붕괴하거나 화면이 하얗게 비는 치명적 UX 결함을 방지하기 위함.

### 3. 제약 (Constraint)
- 200줄 단일 책임 원칙 준수:
  - `customer-home/server/db/partnerSettlements.ts`: 182줄 (<= 200)
  - `customer-home/server/routers/partnerSettlementRouter.ts`: 168줄 (<= 200)
  - `customer-home/client/src/components/admin/SettlementBoard.tsx`: 199줄 (<= 200, `as any` 0개)
  - `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx`: 163줄 (<= 200)
  - `partners-recruiting/client/src/components/ErrorBoundary.tsx`: 67줄 (<= 200)
- `check-artifacts.mjs M53-D` 및 하네스 22/22 ALL PASS, 파트너스 검사 `npm run check && npm test` 100% 통과.

### 4. 다음 확인 (Next Action)
- M53-A, M53-B, M53-C, M53-D 전체 4개 배치 구현 완료.
- 클로드 검수 준비 완료 (`git log --oneline -5`, 하네스 통과 로그, 파트너스 빌드/테스트 로그, 정적 셸 JSON-LD 확인).

---

## 신규 테스트 실패 및 복원 증빙 (Test Invalidation & Recovery)

### 1. 고객용 홈 주거 선택 화면 (HousingSelectionScreen) 에러 배너 검증
- **테스트 파일**: `customer-home/client/src/components/home/1an/HousingSelectionScreen.test.tsx`
- **테스트 항목**: API 오류/실패 플래그 시 장애 알림 배너("일부 맞춤 가전 정보를 불러오지 못했습니다") 렌더 검증
- **배너 코드 임시 비활성화 diff hunk**:
```diff
--- a/customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
+++ b/customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
@@ -48,7 +48,7 @@ export function HousingSelectionScreen({ onSelect }: HousingSelectionScreenProps
-        {isDegraded && (
+        {false && (
           <div
             data-testid="degraded-banner"
```
- **실제 실패 콘솔 출력 (Failing Output)**:
```text
 FAIL  client/src/components/home/1an/HousingSelectionScreen.test.tsx > M53-D: HousingSelectionScreen API 실패 대응 및 폴백 렌더 검증 > 1. API 실패/에러 발생 시 장애 알림 배너가 렌더된다
TestingLibraryElementError: Unable to find an element with the text: /일부 맞춤 가전 정보를 불러오지 못했습니다/i. This could be because the text is broken up by multiple elements. In this case you can provide a function for your text matcher to make your matcher more flexible.

Ignored nodes: comments, script, style
<body>
  <div>
    <div
      class="max-w-xl mx-auto px-4 py-8"
    >
      <div
        class="text-center mb-8"
      >
        <h2
          class="text-2xl font-bold text-gray-900"
        >
          살고 계신 주거 형태를 선택해주세요
        </h2>
...
 ❯ client/src/components/home/1an/HousingSelectionScreen.test.tsx:50:23
     48|     render(<HousingSelectionScreen isError={true} />);
     49| 
     50|     expect(screen.getByText(/일부 맞춤 가전 정보를 불러오지 못했습니다/i)).toBeInTheDocument();
       |                       ^
```

---

### 2. 파트너스 홈 화면 (Home.tsx) tRPC Mock Reject 우아한 폴백 검증
- **테스트 파일**: `partners-recruiting/client/src/pages/Home.test.tsx`
- **테스트 항목**: tRPC API 쿼리가 reject로 실패해도 기본 지갑 금액, FAQ 4개, CTA 버튼이 폴백 렌더되고 장애 알림 배너 노출
- **장애 알림 배너 임시 비활성화 diff hunk**:
```diff
--- a/partners-recruiting/client/src/pages/Home.tsx
+++ b/partners-recruiting/client/src/pages/Home.tsx
@@ -124,3 +124,3 @@ export default function Home() {
-      {isDegraded && (
+      {false && (
         <div
```
- **실제 실패 콘솔 출력 (Failing Output)**:
```text
 FAIL  client/src/pages/Home.test.tsx > Home Page (Portrait Reskin) > tRPC mock이 reject / 오류로 실패해도 기본 지갑 금액, FAQ 4개, CTA 버튼이 정상 렌더되고 장애 알림 배너가 표시된다
TestingLibraryElementError: Unable to find an element with the text: /일부 정보를 불러오지 못했습니다/i. This could be because the text is broken up by multiple elements. In this case you can provide a function for your text matcher to make your matcher more flexible.

 ❯ client/src/pages/Home.test.tsx:135:25
    133|     render(<Home />);
    134| 
    135|     expect(screen.getByText(/일부 정보를 불러오지 못했습니다/i)).toBeInTheDocument();
       |                         ^
```

---

### 3. 백엔드 월별 정산 집계 (partnerSettlements.ts) 검증
- **테스트 파일**: `customer-home/server/partnerSettlements.test.ts`
- **테스트 항목**: `listPartnerSettlementsForMonth` 반환 데이터 무결성 및 미매핑 플래그 검증
- **집계 반환 코드 빈 배열 반환 diff hunk**:
```diff
--- a/customer-home/server/db/partnerSettlements.ts
+++ b/customer-home/server/db/partnerSettlements.ts
@@ -120,3 +120,3 @@ export async function listPartnerSettlementsForMonth(yearMonth: string) {
-  return result;
+  return [];
```
- **실제 실패 콘솔 출력 (Failing Output)**:
```text
 FAIL  server/partnerSettlements.test.ts > listPartnerSettlementsForMonth > returns settlement aggregates with unmapped flags
AssertionError: expected [] to have a length of 2 but got 0

- Expected: 
2

+ Received: 
0

 ❯ server/partnerSettlements.test.ts:98:21
     96|     const list = await listPartnerSettlementsForMonth("2026-08");
     97|     expect(Array.isArray(list)).toBe(true);
     98|     expect(list).toHaveLength(2);
       |                     ^
```

### 4. 복원 후 테스트 전건 통과
- 모든 임시 비활성화 코드 원복 완료.
- customer-home: 3개 테스트 파일 7개 테스트 전건 통과.
- partners-recruiting: 30개 테스트 파일 111개 테스트 전건 통과.
