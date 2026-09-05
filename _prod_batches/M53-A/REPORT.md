# M53-A: 사장 MFA 복구 권한 부여 및 dependabot 보안 패치 전용화 완료 보고서

- **작업 일자**: 2026-09-06
- **배치**: M53-A
- **커밋 제목**: `M53-A: 사장 MFA 복구 권한 부여 및 dependabot 보안 패치 전용화`

---

## 1. 세컨드브레인 4대 의사결정 카드

### 결정 (Decision)
- **권한 위계 4단 단일화**: 개발자(5, 내부 super_admin) > 사장(3, president) > 팀장(2, manager) > 상담원(1, agent) 체계 확립. 기존 `developer`(4)는 `super_admin`(5)과 동일 랭크로 취급하고 `DEPRECATED` 주석 처리, 권한 승인 UI에서 제거. 기존 `developer` 문서를 `super_admin`으로 일괄 전환하는 마이그레이션 스크립트(`scripts/migrate-developer-role.mjs`) 구비.
- **사장 MFA 복구 권한 부여**: `roles.ts` 내 순수 함수 `canResetMfa` 및 `MFA_RESET_ROLES`를 신설하여 사장이 팀장·상담원·다른 사장의 MFA를 초기화할 수 있도록 허용(본인 및 개발자 계정 초기화는 거부). `securityMfa.disable` 감사로그에 실행자 role 기록.
- **UI 및 다국어 8종 개편**: 화면 표시 명칭을 개발자, 사장, 팀장, 상담원으로 통일하고 `ko.json`을 비롯한 8개 로케일에서 "최고관리자" 단어 전면 제거 (`customer-home/client/src` 내 0건 검증 완료). 복구 가능 관리자가 2명 미만일 때 경고 배너 표출.
- **Dependabot 보안 패치 전용화**: `.github/dependabot.yml`의 `open-pull-requests-limit: 0` 설정으로 단순 버전 업데이트 PR 생성을 차단하고, GitHub Settings를 통한 보안 업데이트 전용화 가이드 명시. `vercelConfig.test.ts`로 단언 고정.

### 이유 (Reason)
- 사장님이 긴급 상황에서 지점 관리자들의 계정을 복구할 수 있도록 자율권을 부여하되, 개발자(최고관리자) 계정에 대한 비정상 접근은 원천 방어.
- `developer`와 `super_admin`이 중복 존재하여 발생하던 위계 혼선 제거.
- 매일 쏟아지는 dependabot의 무의미한 버전 업그레이드 PR로 인한 CI/CD 빌드 낭비 및 Vercel 프리뷰 실패 제거.

### 제약 (Constraint)
- 모든 신규 및 수정 파일은 200줄 단일 책임 원칙(`<= 200 lines`)을 엄격 준수.
- 기존 DB 호환성을 위해 `super_admin` 내부 키는 유지하며 `developer` role은 정규화(`normalizeRole`)를 통해 `super_admin`으로 투명 매핑.
- `@testing-library/react`를 활용한 실제 컴포넌트 렌더 및 사용자 이벤트(`fireEvent.click`, `fireEvent.change`, `fireEvent.submit`) 기반 테스트 작성(테스트 전용 prop 및 임의 DOM 변조 금지).

### 다음 확인 (Next Action)
- M53-B: 에이전트 접수 API(`POST /api/agent/consultations`) 및 고객 동의 확인 절차(전사 보안 규칙 §11) 구현.

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 줄 수 | 설명 |
| :--- | :--- | :--- |
| `customer-home/server/_core/roles.ts` | 76줄 | `DEPRECATED` 주석, `developer: 5`, `canResetMfa`, `normalizeRole`, `isOwnerClaims` isomorphic 처리 |
| `customer-home/scripts/migrate-developer-role.mjs` | 86줄 | developer -> super_admin 마이그레이션 스크립트 (dry-run/apply) |
| `customer-home/server/routers/securityMfa.ts` | 198줄 | `role !== "super_admin"` 제거 및 `canResetMfa` 적용, 감사로그 role 기록 |
| `customer-home/server/routers/admin.ts` | 197줄 | "개발자만 가능합니다" 에러 메시지 갱신 및 developer 미노출 |
| `customer-home/client/src/components/admin/AdminUserRoleSelect.tsx` | 57줄 | 4단 역할 선택 셀렉트 컴포넌트 |
| `customer-home/server/roles.canReset.test.ts` | 104줄 | `canResetMfa` 9가지 권한 매트릭스 단위 테스트 |
| `customer-home/server/mfa.router.test.ts` | 187줄 | president의 manager 리셋 성공 및 developer 리셋 FORBIDDEN 통합 테스트 |
| `customer-home/server/vercelConfig.test.ts` | 67줄 | dependabot limit: 0 및 보안 업데이트 주석 검증 테스트 |
| `customer-home/client/src/components/admin/MfaRecoveryPanel.tsx` | 124줄 | `canResetMfa` 기반 버튼 활성화 및 2명 미만 경고 배너 |
| `customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx` | 192줄 | testing-library 기반 컴포넌트 렌더 및 사용자 이벤트 테스트 |
| `customer-home/client/src/pages/AdminStaffApprovals.tsx` | 162줄 | 승인 목록 테이블 역할명 한글 표시 통일 |
| `customer-home/client/src/locales/*.json` | 8종 | 8개 언어 번역(mfa.recoverySingleAdminWarning, admin.role.*), 최고관리자 제거 |
| `.github/dependabot.yml` | 27줄 | limit 0 설정 및 GitHub Settings 안내 주석 |
| `_prod_batches/M53-A/REPORT.md` | - | 완료 보고서 및 테스트 실패 증빙 |

---

## 3. 신규 테스트 실패 검증 (Actual Reverted Diff Hunk + Failing Output)

### 3.1. `roles.ts`에서 사장의 리셋 권한을 임시 무효화했을 때의 Git Diff Hunk
```diff
diff --git a/customer-home/server/_core/roles.ts b/customer-home/server/_core/roles.ts
--- a/customer-home/server/_core/roles.ts
+++ b/customer-home/server/_core/roles.ts
@@ -40,3 +40,3 @@
   if (actorRole === "president") {
-    return targetRole === "agent" || targetRole === "manager" || targetRole === "president";
+    return false;
   }
```

### 3.2. 해당 변경 시 실제 테스트 실패 출력
```
 FAIL  server/roles.canReset.test.ts > canResetMfa permission rules (M53-A) > president -> manager O (성공)
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ server/roles.canReset.test.ts:26:7
     24|         { openId: "mgr_1", role: "manager" }
     25|       )
     26|     ).toBe(true);

 FAIL  client/src/components/admin/MfaRecoveryPanel.test.tsx > MfaRecoveryPanel Component (M52 & M53-A) > president 로그인 시 manager 행 버튼 보임·developer 행 버튼 없음 (M53-A)
TestingLibraryElementError: Unable to find an accessible element with the role "button" and name `/MFA 초기화/i`

 FAIL  client/src/components/admin/MfaRecoveryPanel.test.tsx > MfaRecoveryPanel Component (M52 & M53-A) > MFA 초기화 버튼 클릭 및 사유 입력 후 확인 제출 시 disable mutation이 트리거된다 (사용자 이벤트)
TestingLibraryElementError: Unable to find an accessible element with the role "button" and name `/MFA 초기화/i`

 Test Files  2 failed (2)
      Tests  4 failed | 11 passed (15)
```

### 3.3. 코드 복구 후 정상 통과 출력
```
 ✓ server/vercelConfig.test.ts (5 tests) 14ms
 ✓ server/roles.canReset.test.ts (9 tests) 5ms
 ✓ client/src/components/admin/MfaRecoveryPanel.test.tsx (6 tests) 185ms
 ✓ server/mfa.router.test.ts (14 tests) 7048ms

 Test Files  4 passed (4)
      Tests  34 passed (34)
```

---

## 4. 최종 검증 (`verify`)

- `check-artifacts.mjs M53-A`: 100% PASS
- `npm run harness`: 21개 게이트 전건 PASS (정적 무결성, 비즈니스 보안 가드, 라이프사이클 E2E)
