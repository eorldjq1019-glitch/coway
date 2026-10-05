# SEC2 — 직원 계정 흐름 결함 정정 진행 보고서

## 1. 항목별 파일 및 줄 번호

1. **삭제·익명화 등급 검사**
   - `customer-home/shared/userPurge.ts:1-62` (`decidePurgeMode`에 `sanitizeRole` 정규화 및 `ROLE_RANK[targetRole] >= ROLE_RANK[actorRole]` 거부 검사 추가)
   - `customer-home/server/routers/admin.ts:133-144` (`purgeUser` 호출부에서 대상/실행자 역할 정규화 전달 및 blocked 처리)

2. **대표의 권한 회수·퇴사**
   - `customer-home/server/routers/admin.ts:33-35` (`handleSetUserRole` 내 대표 허용 상태 목록에 `"revoked"`, `"resigned"` 추가)

3. **이름 변경 등급 및 지점 검사**
   - `customer-home/server/routers/admin.ts:92-106` (`updateUserName`에서 대상 등급 < 실행자 등급 검사, 대표 미만 시 동일 지점 검사 강제)

4. **지점 지정 등급 검사**
   - `customer-home/server/routers/admin.ts:110-128` (`setUserBranch`에서 대상 등급 < 실행자 등급 검사 강제)

5. **지점 인수인계 메모 격리**
   - `customer-home/server/routers/adminOps.ts:124-150` (`operationNotes`, `addOperationNote`, `acknowledgeOperationNote`에서 `entityType === "branch"`일 때 대표 미만 사용자 대상 타 지점 접근 차단)

6. **대표 병합 예외 적용**
   - `customer-home/server/_core/adminMergeGuard.ts:28-30` (`callerRole !== "president"` 조건 추가하여 대표의 지점 소속 요구 예외 허용)
   - `customer-home/server/_core/adminMergeGuard.test.ts:72-87` (지점 소속 필수 검사는 `branch_manager`로 검증하고, 대표의 무지점 통과 테스트 추가)

7. **삭제·병합 시 Firebase Auth 계정 비활성화**
   - `customer-home/server/routers/admin.ts:15-22, 142, 153` (`disableAuthUser` 헬퍼 함수 구현 및 `purgeUser`(hard_delete), `mergeDuplicateUsers`에서 `auth().updateUser(uid, { disabled: true })` 호출 및 실패 시 감사로그 기록)
   - `customer-home/server/_core/firebaseAuth.ts`: 변경 불필요 (Firebase Auth 수준에서 비활성화되어 재로그인 차단)

8. **가입 화면 프로필 실패 처리 및 재시도 UI**
   - `customer-home/client/src/pages/AdminSignUpForm.tsx:20-38, 88-89, 182-186` (프로필 저장 실패 시 "프로필 저장에 실패했습니다. 잠시 후 다시 시도해 주세요." 오류 표시 및 재시도 버튼 제공)

---

## 2. 테스트 (a)~(j) 결과 (`server/staffAccountGuards.test.ts`)

- **(a) 대표가 다른 대표 삭제 → 거부, 쓰기 0회**: PASS
- **(b) 대표가 상담원 삭제 → 허용 (hard_delete)**: PASS
- **(c) 옛 "developer" 역할 대상 삭제 → 거부 ("개발자" 차단)**: PASS
- **(d) 대표가 팀장을 revoked → 허용, sessionVersion 증가**: PASS
- **(e) 대표가 다른 대표를 revoked → 거부, 쓰기 0회**: PASS
- **(f) 팀장이 다른 지점 상담원 이름 변경 → 거부. 같은 지점 상담원 → 허용. 대표 이름 → 거부**: PASS
- **(g) 대표가 다른 대표의 지점 변경 → 거부**: PASS
- **(h) 팀장이 다른 지점 branch 메모 조회 → FORBIDDEN. 자기 지점 → 허용. 대표 → 다른 지점도 허용**: PASS
- **(i) 지점 없는 대표의 병합 → 판정 통과**: PASS
- **(j) 삭제 처리 시 `auth().updateUser(uid, { disabled: true })` 1회 호출(목으로 확인)**: PASS

---

## 3. verify 끝 15줄

```
············stderr | server/referral.validate.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

··stderr | server/adminUsers.whitelist.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

·······

 Test Files  192 passed | 1 skipped (193)
      Tests  1041 passed | 1 skipped (1042)
   Start at  05:31:01
   Duration  38.38s (transform 21.49s, setup 2.53s, import 421.43s, tests 21.90s, environment 31ms)
```
