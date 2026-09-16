# PROGRESS_A2_MOCKS

- [x] 1. `attendance.test.ts`:
  - 붉음: `TypeError: firestore.runTransaction is not a function` (:152, autoAssignLead)
  - 초록: `✓ server/attendance.test.ts (5 tests) 24ms` (runTransaction 위임형 목, doc.get/where limit 체이닝, mockUserStore 기반 쿼리 스냅샷, invalid_state_transition 및 agent_inactive_or_transferred 변형 2건 통과)
- [x] 2. `branch.isolation.routers2.test.ts`:
  - 붉음: `TRPCError: tx.getAll is not a function` (4-3)
  - 초록: `✓ server/branch.isolation.routers2.test.ts (26 tests) 33ms` (mockTxGetAll 추가, tx.getAll 구현, 4-3 단언 강화, 4-4 미존재 id 건너뛰기 변형 테스트 통과)
- [x] 3. `branch.isolation.routers4.test.ts`:
  - 붉음: `AssertionError: expected "spy" to be called with arguments ... Number of calls: 0` (5번 appointments.create)
  - 초록: `✓ server/branch.isolation.routers4.test.ts (9 tests) 12ms` (mockCreate 위임형 목, createdDocs 저장소 단언, mockAdd -> mockCreate 6개 단언 전환, 5b 시간 중복 CONFLICT 거부 변형 통과)
- [x] 4. `portal.reissue.test.ts`:
  - 붉음: `AssertionError: expected undefined to be defined` (:146, stored.newPortalToken undefined)
  - 초록: `✓ server/portal.reissue.test.ts (2 tests) 9ms` (where().limit() 체이닝 목 추가로 enumeration 방어 catch 우회 방지, newPortalToken.length >= 32 단언 통과)
- [x] 5. `consultations.dedupe.test.ts`:
  - 붉음: 초록이지만 tx.create: vi.fn() 저장 0 및 leadGuards 조회 항상 exists:false 인 껍데기 목
  - 초록: `✓ server/consultations.dedupe.test.ts (10 tests) 45ms` (txDocStore Map 연동으로 tx.create/set 저장 및 tx.get 즉시 반영, 8번 같은 번호 연속 접수 시 leadGuards 기반 isDuplicate:true 및 기존 ID 반환 통과)
- [x] 6. `crmDispatcher.test.ts`:
  - 붉음: 초록이지만 consultationDoc(id).get 항상 exists:false 로 상태 검사 미실행 껍데기 목
  - 초록: `✓ server/crmDispatcher.test.ts (4 tests) 9ms` (consultationStore 연동 get 목 구현, cancelled 상담 배정 시 rejects.toThrow("이미 취소되거나 완료된 상담은 배정할 수 없습니다.") 및 mockSet 0회 단언 통과)

## 통합 실행 결과
- `npx vitest run server/attendance.test.ts server/branch.isolation.routers2.test.ts server/branch.isolation.routers4.test.ts server/portal.reissue.test.ts server/consultations.dedupe.test.ts server/crmDispatcher.test.ts`: 6 passed, 56 passed (56)
- `npx tsc --noEmit -p .`: 0 errors (Exit code 0)
- 파일 200줄 규칙 전수 검사 통과:
  - `attendance.test.ts`: 180 lines
  - `branch.isolation.routers2.test.ts`: 200 lines
  - `branch.isolation.routers4.test.ts`: 184 lines
  - `portal.reissue.test.ts`: 188 lines
  - `consultations.dedupe.test.ts`: 200 lines
  - `crmDispatcher.test.ts`: 135 lines
