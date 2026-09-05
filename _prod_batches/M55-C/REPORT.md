# M55-C 고객 취소·삭제요청 경로 + 운영 런북 보고서

## 1. 개요
- **목적**: 고객이 스스로 상담을 취소하거나 개인정보보호법에 따른 개인정보 삭제요구권을 행사할 수 있는 종단 간 경로를 구축하고, 인덱스·크론·환경변수·백업·MFA 복구 규격을 망라한 실운영 런북(`docs/operations-runbook.md`)을 정식 구축.
- **수행 내역**:
  1. **고객 포털 취소/삭제 프로시저 (`server/routers/consultationPortal.ts`, `server/db/consultations.ts`)**:
     - `consultationPortal.requestCancel`: 포털 토큰 검증, 취소 사유(3종 선택 + 자유 100자), `cancel_requested` 상태 전이, 감사로그(`consultation_cancel_requested`) 기록. 이미 설치/완료(`installed`/`completed`)된 상담은 409 CONFLICT 차단.
     - `consultationPortal.requestDeletion`: 포털 토큰 검증, 10일 법정 처리기한(`deletionDueAt`), 감사로그(`consultation_deletion_requested`) 기록.
     - 관리자 확정 처리(`processConsultationCancel`, `processConsultationDeletion`): 관리자 권한으로 취소 확정(`cancelled`, `lost`) 또는 개인정보 안전 마스킹(`010-****-****`, `***`). 단, 전자상거래법 제6조에 따른 계약 체결 건은 법정 5년 보존 사유를 명시하고 마스킹에서 제외.
  2. **관리자 인박스 통합 (`client/src/components/admin/LeadInboxPanel.tsx`, `server/routers/leadInbox.ts`)**:
     - `cancel_requested` 시 "취소 요청" 칩 및 "취소 확정" 버튼 제공 (`leadInbox.processCancel`).
     - `deletionRequestedAt` 시 "삭제 요청 (기한: 10일)" 칩 및 "파기/마스킹" 버튼 제공 (`leadInbox.processDeletion`).
  3. **고객 포털 UI 컴포넌트 배선 (`client/src/components/portal/PortalCustomerActions.tsx`, `pages/CustomerPortal.tsx`)**:
     - 실제 라우트(`/my-consultation/:token`)에 `PortalCustomerActions` 렌더링 및 `requestCancel`/`requestDeletion` 뮤테이션 연결.
     - 8개 다국어 로케일(`ko`, `en`, `ja`, `zh`, `ms`, `th`, `vi`, `id`) 취소/삭제 키 전수 번역 적용.
  4. **실운영 런북 작성 (`docs/operations-runbook.md`)**:
     - Firestore 인덱스 배포 명령어(`firebase deploy --only firestore:indexes`).
     - GitHub Actions 크론 워크플로 2종 및 `CRON_SECRET` 인증 규격.
     - 프로덕션 필수 환경 변수 목록 및 Fail-Closed 기동 차단 명시.
     - `FIRESTORE_BACKUP_BUCKET` 자동 백업 및 재해 복구(DR) 절차.
     - 최고관리자 MFA 복구 절차(`_prod_batches/M52/RECOVERY.md`) 및 파트너스 별도 Vercel 프로젝트 링크.
  5. **엄격한 규격 준수**:
     - 수정 및 신규 9개 파일 전수 200줄 이하 엄격 유지.
     - `second-brain` 폴더 접근 및 수정 0건.

---

## 2. 신규 테스트 되돌림 실패 검증 (Actual Reverted Diff Hunk & Failing Output)

### 2.1 `server/consultationPortal.cancellation.test.ts`
#### Reverted Diff Hunk (`customer-home/server/db/consultations.ts`에서 설치/완료 건 취소 방어 차단 로직 주석 처리 시):
```diff
diff --git a/customer-home/server/db/consultations.ts b/customer-home/server/db/consultations.ts
--- a/customer-home/server/db/consultations.ts
+++ b/customer-home/server/db/consultations.ts
@@ -30,3 +30,3 @@
   if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
-  if (["installed", "completed"].includes(request.status)) {
-    throw new TRPCError({ code: "CONFLICT", message: "이미 설치/완료된 상담은 취소할 수 없습니다." });
-  }
+  // if (["installed", "completed"].includes(request.status)) {
+  //   throw new TRPCError({ code: "CONFLICT", message: "이미 설치/완료된 상담은 취소할 수 없습니다." });
+  // }
```

#### Failing Output:
```text
 FAIL  server/consultationPortal.cancellation.test.ts > M55-C Consultation Portal Cancellation & Deletion Lifecycle > 2. 이미 설치/완료된 상담에 대해 취소 요청 시 409 CONFLICT를 반환한다
AssertionError: promise resolved "{ success: true, …(1) }" instead of rejecting

- Expected
+ Received

- [Error: rejected promise]
+ Object {
+   "status": "cancel_requested",
+   "success": true,
+ }

 ❯ server/consultationPortal.cancellation.test.ts:62:91
     60|   it("2. 이미 설치/완료된 상담에 대해 취소 요청 시 409 CONFLICT를 반환…
     61|     mockDocs["doc_installed"] = { id: "doc_installed", portalToken: "t…
     62|     await expect(requestConsultationCancel("token_installed_1234567890…
```

---

### 2.2 `client/src/pages/CustomerPortal.cancellation.test.tsx`
#### Reverted Diff Hunk (`customer-home/client/src/components/portal/PortalCustomerActions.tsx`에서 취소 버튼 라벨 변조 시):
```diff
diff --git a/customer-home/client/src/components/portal/PortalCustomerActions.tsx b/customer-home/client/src/components/portal/PortalCustomerActions.tsx
--- a/customer-home/client/src/components/portal/PortalCustomerActions.tsx
+++ b/customer-home/client/src/components/portal/PortalCustomerActions.tsx
@@ -88,3 +88,3 @@
             <XCircle className="mr-1 h-3.5 w-3.5" />
-            {t("portal.cancel", { defaultValue: "상담 취소" })}
+            취소하기
           </Button>
```

#### Failing Output:
```text
 FAIL  client/src/pages/CustomerPortal.cancellation.test.tsx > CustomerPortal Cancellation & Deletion UI (M55-C) > 1. 신규 상담 상태에서는 '상담 취소' 및 '개인정보 삭제 요청' 버튼이 렌더된다
TestingLibraryElementError: Unable to find an element with the text: 상담 취소. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.

 ❯ client/src/pages/CustomerPortal.cancellation.test.tsx:70:12
     68|     );
     69| 
     70|     expect(getByText("상담 취소")).toBeDefined();
       |            ^
     71|     expect(getByText("개인정보 삭제 요청")).toBeDefined();
     72|   });
```
