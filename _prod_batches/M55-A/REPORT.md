# M55-A 관리자 운영 UX 통합 보고서

## 1. 개요
- **목적**: 관리자 사이드바 누락 페이지(`AdminInbox`, `AdminPricingRules`, `AdminLegalDocs`)에 `AdminShell` 통일 적용, 사장/관리자 전용 시스템 설정 메뉴(`/admin/system`) 분리 및 라우트 연결, 인박스 대리접수 대기 탭 및 실시간 배지 필터링, 파트너 승인 시 포털 링크 발송 체크리스트 및 문자 템플릿 복사 기능 구현.
- **수행 내역**:
  1. **사이드바 레이아웃 통일**:
     - `AdminInbox.tsx`, `AdminPricingRules.tsx`, `AdminLegalDocs.tsx`를 `AdminShell`로 감싸 좌측 공통 내비게이션(`AdminNavAccordion`)과 통합.
     - 라우트가 없는 데드 컴포넌트 `AdminKanbanCRM.tsx` (pages) 안전 삭제 (`git rm`).
  2. **인박스 상태 필터 및 대리접수 대기 배지**:
     - `AdminInbox.tsx`: `전체 / 대리접수 대기 / 미배정 / 진행중` 탭 UI 추가 및 대리접수 대기 실시간 카운트 배지 렌더.
     - `leadInbox.ts`: `status` 및 `source` 필터 지원, `agent_pending_confirmation` 건수 분리 집계(`agentPendingCount`).
     - 복합 쿼리 지원을 위해 `firestore.indexes.json`에 `branchId` + `status`, `status`, `branchId` + `source`, `source` 복합 인덱스 추가.
  3. **파트너 포털 링크 통지 체크리스트**:
     - `server/db/partnerLeads.ts`: `portalLinkSentAt` 필드 매핑 및 `markPortalLinkSent` 추가.
     - `server/routers/partnerAdmin.ts`: `markPortalLinkSent` 프로시저 및 `partner.portal_link_sent` WORM 감사로그 기록.
     - `PartnerTokenIssuer.tsx`: "포털 링크 발송 완료" 체크박스 토글 및 "문자 문구 복사" 기능 연동.
     - `AdminPartnerLeads.tsx`: 포털 링크 미발송 건에 `⚠️ 포털 링크 미발송 (안내 문자 필요)` 경고 배지 표시.
  4. **시스템 설정 메뉴 분리 (`/admin/system`)**:
     - `AdminCustomers.tsx` 내에 있던 `SystemConfigForm` 및 정적 셸 스냅샷 갱신 버튼을 독립 페이지 `AdminSystem.tsx`로 분리.
     - `AdminNavAccordion.tsx`에 manager 이상 전용 메뉴(`/admin/system`) 추가 및 `App.tsx` 라우트 등록.
  5. **규격 준수**:
     - 수정 및 신규 생성된 모든 파일은 200줄 단일 책임 원칙(Strict <= 200 lines)을 완벽 준수.

---

## 2. 신규 테스트 되돌림 실패 검증 (Actual Reverted Diff Hunk & Failing Output)

### ① `server/leadInbox.filter.test.ts` (대리접수 대기 필터 쿼리 검증)
#### Reverted Diff Hunk (`leadInbox.ts` 내 status 필터 주석 처리 시):
```diff
diff --git a/customer-home/server/routers/leadInbox.ts b/customer-home/server/routers/leadInbox.ts
--- a/customer-home/server/routers/leadInbox.ts
+++ b/customer-home/server/routers/leadInbox.ts
@@ -46,3 +46,3 @@
-      if (input?.status && input.status === "agent_pending_confirmation") {
-        query = query.where("status", "==", "agent_pending_confirmation");
-      }
+      /* if (input?.status && input.status === "agent_pending_confirmation") {
+        query = query.where("status", "==", "agent_pending_confirmation");
+      } */
```

#### Failing Output:
```text
 FAIL  server/leadInbox.filter.test.ts > leadInboxRouter status/source filter & agentPendingCount > 대리접수 대기 필터(status: agent_pending_confirmation) 적용 시 해당 건만 반환하고 count를 반환한다
AssertionError: expected 3 to be 2 // Object.is equality

- Expected
+ Received

- 2
+ 3

 ❯ server/leadInbox.filter.test.ts:113:33
    111|     });
    112| 
    113|     expect(result.items.length).toBe(2);
       |                                 ^
    114|     expect(result.items.every((i: any) => i.status === "agent_pending_confirmation")).toBe(true);
    115|     expect(result.agentPendingCount).toBe(2);
```

---

### ② `server/leadInbox.filter.test.ts` (`partnerAdmin.markPortalLinkSent` 갱신 검증)
#### Reverted Diff Hunk:
```diff
diff --git a/customer-home/server/routers/partnerAdmin.ts b/customer-home/server/routers/partnerAdmin.ts
--- a/customer-home/server/routers/partnerAdmin.ts
+++ b/customer-home/server/routers/partnerAdmin.ts
@@ -164,4 +164,1 @@
-    const { markPortalLinkSent } = await import("../db/partnerLeads.js");
-    const res = await markPortalLinkSent(input.consultationId, input.sent);
-    await createAuditLog({ actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin", actorEmail: ctx.user?.email ?? null, action: "partner.portal_link_sent", entityType: "consultation", entityId: input.consultationId, afterJson: { portalLinkSentAt: res.portalLinkSentAt } });
-    return res;
+    return { success: false, portalLinkSentAt: null };
```

#### Failing Output:
```text
 FAIL  server/leadInbox.filter.test.ts > leadInboxRouter status/source filter & agentPendingCount > partnerAdmin.markPortalLinkSent 호출 시 portalLinkSentAt이 정상 갱신된다
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ server/leadInbox.filter.test.ts:128:25
    126|     });
    127| 
    128|     expect(res.success).toBe(true);
       |                         ^
    129|     expect(res.portalLinkSentAt).toBeDefined();
    130|     expect(mockDocRef.set).toHaveBeenCalledWith(
```

---

### ③ `client/src/pages/AdminShellIntegration.test.tsx` (`AdminInbox` 내 `AdminShell` 렌더 검증)
#### Reverted Diff Hunk (`AdminInbox.tsx`에서 AdminShell 래퍼 제거 시):
```diff
diff --git a/customer-home/client/src/pages/AdminInbox.tsx b/customer-home/client/src/pages/AdminInbox.tsx
--- a/customer-home/client/src/pages/AdminInbox.tsx
+++ b/customer-home/client/src/pages/AdminInbox.tsx
@@ -28,3 +28,3 @@
   return (
-    <AdminShell eyebrow="LEAD INBOX" title={t("inbox.title", { defaultValue: "상담원 인박스" })}>
+    <div>
       <div className="flex h-full flex-col gap-4 p-3 sm:gap-6 sm:p-6">
@@ -189,1 +189,1 @@
-    </AdminShell>
+    </div>
```

#### Failing Output:
```text
 FAIL  client/src/pages/AdminShellIntegration.test.tsx > Admin Pages Shell & Sidebar Integration (M55-A) > AdminInbox 렌더 시 AdminShell, 내비게이션 및 상태 탭(대리접수 대기 배지)이 렌더된다
TestingLibraryElementError: Unable to find an element with the text: RENTAL OPS. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.

 ❯ Object.getElementError node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:109:15
 ❯ Object.getAllByText client/src/pages/AdminShellIntegration.test.tsx:28:66
 ❯ client/src/pages/AdminShellIntegration.test.tsx:119:19
```

---

## 3. 검증 결과
- `node scripts/check-artifacts.mjs M55-A`: PASS
- `npm run check` (`tsc --noEmit`): PASS (0 Errors)
- `npm test`: PASS (173 passed | 687 tests passed)
- `npm run harness`: PASS (22개 게이트 전건 통과 / 0개 실패)
