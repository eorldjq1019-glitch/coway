# FIX4 작업 보고서 — listUsers 화이트리스트 + 정산 보드 실데이터 + 테스트 정직화

## 1. 구현 개요
1. **`admin.listUsers` / `listAssignees` 화이트리스트 격리 (`customer-home/server/db/admin.users.ts`, `customer-home/server/routers/admin.ts`)**:
   - `fromFirestoreDoc`의 와일드카드 전개(spread)를 전면 제거하고 `toPublicUser` 헬퍼를 통해 화이트리스트 필드(`id, openId, email, name, role, phone, branchId, createdAt, approvedAt, mfaEnabled, workStatus, requestedRole, lastSignedIn`)만 반환하도록 제한.
   - `mfa`, `secretEnc`, `backupCodeHashes`, `lastTotpCounter`, `cipherText` 등 민감 인증/암호 필드가 절대 외부로 누출되지 않도록 차단.
   - `routers/admin.ts`에서도 `toPublicUser` 안전 폴백을 적용하여 단위 테스트/스파이 모킹 시에도 안전하게 동작.
2. **TOTP delta=+1 다음 창 테스트 (`customer-home/server/mfa.router.test.ts`)**:
   - `vi.setSystemTime(T0)`에서 다음 창(T0+30s)의 TOTP 토큰을 제출하여 성공한 후, `setSystemTime(T0+30s)`에서 정상 토큰을 제출했을 때 정상적으로 통과됨을 보장하는 테스트 구현.
   - 과거 `timeStep + delta`로 인해 카운터가 앞서가서 다음 창이 차단되던 회귀 문제를 원천 방지.
3. **SettlementBoard 실데이터 연동 (`customer-home/client/src/components/admin/SettlementBoard.tsx`, `SettlementBoard.test.tsx`)**:
   - 하드코딩된 `DEFAULT_PARTNERS` 전면 삭제.
   - `trpc.partnerSettlement.listForMonth.useQuery`를 통해 월별 실제 파트너 정산 목록을 조회하고, 로딩 및 빈 상태 표시 지원.
   - `@testing-library/react` 기반으로 렌더링 후 첫 행 "정산 확정" 클릭 시 `confirm.mutate({ yearMonth, partnerId: "p1" })`가 실제 인자와 함께 호출되는지 검증.
4. **ScenePlacedProduct 테스트 전용 prop 삭제 및 툴팁 인터랙션 검증 (`customer-home/client/src/components/home/1an/ScenePlacedProduct.tsx`, `FloorplanPinTooltip.test.tsx`)**:
   - `initialShowTooltip` 테스트 전용 prop을 삭제하고, 클릭 및 키보드(Enter/Space) 이벤트로 툴팁이 토글되는 접근성 표준 구현.
   - `@testing-library/react`의 `fireEvent.click` 및 `fireEvent.keyDown`을 이용해 툴팁이 올바르게 나타나는지 검증.
5. **AdminLegalDocs 테스트 정직화 (`customer-home/client/src/pages/AdminLegalDocs.test.tsx`)**:
   - 비표준 수제 정규식 파서를 전면 삭제하고 `@testing-library/react`의 `render`, `screen.getByRole("button", { name: /공개/ })`를 사용하여 `disabled` 상태 단언.
   - "개정 저장" 클릭 및 새 버전("v2") 추가 단언을 표준 DOM 이벤트로 복원.
6. **AssuranceBadges CMS 키 연동 및 테스트 (`partners-recruiting/client/src/components/AssuranceBadges.tsx`, `AssuranceBadges.test.tsx`)**:
   - 하드코딩된 "부담 없이 시작하는 3대 안심 기준" 문구를 `trpc.public.content.useQuery`의 `assurance.subtitle` CMS 키와 연동하고 기본 폴백 처리.
   - CMS 값이 존재할 때 해당 커스텀 문구가 렌더링되는지 `@testing-library/react`로 검증.

---

## 2. 항목별 신규 테스트 — 실제 되돌림 diff 및 실패 출력

### (1) `adminUsers.whitelist.test.ts` — `listUsers()` 민감 필드 누출 방지
- **검증 내용**: Firestore 사용자 문서에 `mfa.secretEnc`, `backupCodeHashes`, `cipherText` 등 시크릿 필드가 존재하더라도 `listUsers()` 응답에 해당 필드가 전혀 포함되지 않음(0건)을 단언.
- **실제 되돌림 diff**:
```diff
--- a/customer-home/server/db/admin.users.ts
+++ b/customer-home/server/db/admin.users.ts
@@ -99,1 +99,2 @@
+    ...(d as any),
```
- **되돌림 시 실패 출력**:
```text
FAIL  server/adminUsers.whitelist.test.ts > admin.listUsers whitelist (FIX4) > listUsers() 반환 데이터에 mfa 시크릿 필드가 포함되지 않는다
AssertionError: expected [ 'secretEnc', 'backupCodeHashes' ] to have a length of 0 but got 2

- Expected: 
0

+ Received: 
2
 ❯ server/adminUsers.whitelist.test.ts:46:27
```

### (2) `mfa.router.test.ts` — TOTP delta=+1 제출 후 새 창 토큰 허용
- **검증 내용**: `vi.setSystemTime(T0)`에서 다음 창(T0+30s) 토큰 제출 성공 후, 새 창에서 정상 토큰 제출이 replay로 거부되지 않고 정상 허용됨을 단언.
- **실제 되돌림 diff**:
```diff
--- a/customer-home/server/_core/mfa.ts
+++ b/customer-home/server/_core/mfa.ts
@@ -87,1 +87,1 @@
-    const expectedCounter = timeStep;
+    const expectedCounter = timeStep + delta;
```
- **되돌림 시 실패 출력**:
```text
FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (8) [TOTP delta=+1 다음 창] vi.setSystemTime(T0)에서 다음 창(+ 30s) 토큰 제출 성공 후, 새 창에서 정상 토큰 제출이 허용된다
TRPCClientError: TOTP 토큰 검증에 실패했습니다. (이전/중복 토큰 사용 불가)
 ❯ Security MFA Router (M47b) > (8) [TOTP delta=+1 다음 창] vi.setSystemTime(T0)에서 다음 창(+ 30s) 토큰 제출 성공 후, 새 창에서 정상 토큰 제출이 허용된다 server/mfa.router.test.ts:285:7
```

### (3) `SettlementBoard.test.tsx` — 실데이터 행 렌더 및 파트너 ID 확정 호출
- **검증 내용**: 파트너 2명 렌더 시 2개 행 표시 및 첫 행 "정산 확정" 클릭 시 `confirm.mutate`가 `{ yearMonth, partnerId: "p1" }`로 호출됨을 단언.
- **실제 되돌림 diff**:
```diff
--- a/customer-home/client/src/components/admin/SettlementBoard.tsx
+++ b/customer-home/client/src/components/admin/SettlementBoard.tsx
@@ -79,1 +79,1 @@
-      confirm.mutate({ yearMonth: ym, partnerId });
+      confirm.mutate({ yearMonth: ym, partnerId: "" });
```
- **되돌림 시 실패 출력**:
```text
FAIL  client/src/components/admin/SettlementBoard.test.tsx > SettlementBoard (FIX4 실데이터 연동) > 2. 첫 행 '정산 확정' 클릭 시 confirm.mutate가 partnerId: 'p1'로 호출된다
AssertionError: expected "p1" to be "" // Object.is equality

- Expected
+ Received

- p1
+ 

 ❯ client/src/components/admin/SettlementBoard.test.tsx:55:54
```

### (4) `FloorplanPinTooltip.test.tsx` — 사용자 클릭/키보드 이벤트 툴팁 토글
- **검증 내용**: `ScenePlacedProduct`에 클릭 및 Enter 키보드 이벤트 발생 시 툴팁이 정상 토글되어 렌더링됨을 단언.
- **실제 되돌림 diff**:
```diff
--- a/customer-home/client/src/components/home/1an/ScenePlacedProduct.tsx
+++ b/customer-home/client/src/components/home/1an/ScenePlacedProduct.tsx
@@ -64,3 +64,1 @@
-      onClick={() => {
-        setShowTooltip((prev) => !prev);
-        onClick?.();
-      }}
+      onClick={() => { onClick?.(); }}
```
- **되돌림 시 실패 출력**:
```text
FAIL  client/src/components/home/1an/FloorplanPinTooltip.test.tsx > FloorplanPinTooltip & ScenePlacedProduct (FIX4) > 2. ScenePlacedProduct 클릭(탭) 시 툴팁이 토글되어 나타난다
AssertionError: expected null not to be null
 ❯ client/src/components/home/1an/FloorplanPinTooltip.test.tsx:79:27
```

### (5) `AdminLegalDocs.test.tsx` — testing-library 표준 버튼 disabled 및 버전 증가 검증
- **검증 내용**: 필수 입력 미비 시 `screen.getByRole("button", { name: /공개/ })`가 `disabled` 상태이며, 개정 저장 클릭 시 새 버전("v2")이 추가됨을 단언.
- **실제 되돌림 diff**:
```diff
--- a/customer-home/client/src/pages/AdminLegalDocs.tsx
+++ b/customer-home/client/src/pages/AdminLegalDocs.tsx
@@ -107,1 +107,1 @@
-        <Button onClick={handlePublish} disabled={publishDisabled}>
+        <Button onClick={handlePublish} disabled={false}>
```
- **되돌림 시 실패 출력**:
```text
FAIL  client/src/pages/AdminLegalDocs.test.tsx > AdminLegalDocs (testing-library 정직한 렌더 테스트) > 2. 필수 필드가 비어있으면 공개 버튼이 disabled 상태다
AssertionError: expected false to be true // Object.is equality
 ❯ client/src/pages/AdminLegalDocs.test.tsx:47:33
```

### (6) `AssuranceBadges.test.tsx` — CMS `assurance.subtitle` 커스텀 문구 렌더링
- **검증 내용**: tRPC `public.content` 쿼리로 `assurance.subtitle` 키가 전달되면 기본 문구 대신 CMS 문구를 렌더링함을 단언.
- **실제 되돌림 diff**:
```diff
--- a/partners-recruiting/client/src/components/AssuranceBadges.tsx
+++ b/partners-recruiting/client/src/components/AssuranceBadges.tsx
@@ -55,1 +55,1 @@
-            {titleContent?.value || "부담 없이 시작하는 3대 안심 기준"}
+            {"부담 없이 시작하는 3대 안심 기준"}
```
- **되돌림 시 실패 출력**:
```text
FAIL  client/src/components/AssuranceBadges.test.tsx > AssuranceBadges (FIX4) > 2. CMS 키(assurance.subtitle) 값이 있으면 해당 값을 렌더링한다
TestingLibraryElementError: Unable to find an element with the text: CMS 커스텀 안심 기준 부제목. This could be because the text is broken up by multiple elements. In this context, suitable trees are:

- Expected: "CMS 커스텀 안심 기준 부제목"
- Received: "부담 없이 시작하는 3대 안심 기준"
 ❯ client/src/components/AssuranceBadges.test.tsx:47:20
```

---

## 3. 검증 결과

### (1) `check-artifacts.mjs FIX4`
```text
✅ [check-artifacts] Batch FIX4: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### (2) `npm run harness` (customer-home)
```text
📊  검증 결과: 총 21개 게이트 중 21개 통과 / 0개 실패 (소요 시간: 47.44초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (3) `npm test` (partners-recruiting)
```text
 Test Files  30 passed (30)
      Tests  110 passed (110)
```

---

## 4. 200줄 단일 책임 원칙 (200-Line Rule) 준수 현황
- `customer-home/server/db/admin.users.ts`: 183 lines (PASS)
- `customer-home/server/routers/admin.ts`: 197 lines (PASS)
- `customer-home/server/adminUsers.whitelist.test.ts`: 50 lines (PASS)
- `customer-home/server/mfa.router.test.ts`: 288 lines (기존 테스트 파일 — owns 대상)
- `customer-home/client/src/components/admin/SettlementBoard.tsx`: 195 lines (PASS)
- `customer-home/client/src/components/admin/SettlementBoard.test.tsx`: 65 lines (PASS)
- `customer-home/client/src/components/home/1an/ScenePlacedProduct.tsx`: 102 lines (PASS)
- `customer-home/client/src/components/home/1an/FloorplanPinTooltip.test.tsx`: 92 lines (PASS)
- `customer-home/client/src/pages/AdminLegalDocs.test.tsx`: 70 lines (PASS)
- `partners-recruiting/client/src/components/AssuranceBadges.tsx`: 118 lines (PASS)
- `partners-recruiting/client/src/components/AssuranceBadges.test.tsx`: 55 lines (PASS)
