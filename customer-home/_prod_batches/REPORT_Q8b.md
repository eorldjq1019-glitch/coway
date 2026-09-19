# REPORT_Q8b — write-safe-misc 의 중복 lock 시나리오 3건 제거

작성: Antigravity (agy). 2026-09-19 KST.

## 1. 삭제한 3 객체의 id 및 줄 범위
파일: `scripts/admin-qa/scenarios/write-safe-misc.mjs`
삭제 전 줄 범위: 71 ~ 100행 (총 30줄 삭제, 150줄 → 120줄)

1. `consultationLocks.lockConsultation` (:71-81)
2. `consultationLocks.heartbeatLock` (:82-91)
3. `consultationLocks.unlockConsultation` (:92-100)

그 외의 다른 시나리오, import(`trpcCall`), 모듈 레벨 변수(`cLeadId` 등)는 다른 시나리오에서 활성 사용 중이므로 그대로 보존.

## 2. consultationLocks 잔여 현황 대조
실행 명령: `git grep -n "consultationLocks\." scripts/admin-qa/scenarios/write-safe-*.mjs`

```
scripts/admin-qa/scenarios/write-safe-crm.mjs:159:    id: "consultationLocks.lockConsultation",
scripts/admin-qa/scenarios/write-safe-crm.mjs:172:      await trpcCall(page, "consultationLocks.lockConsultation", { consultationId: cLockLeadId });
scripts/admin-qa/scenarios/write-safe-crm.mjs:177:    id: "consultationLocks.heartbeatLock",
scripts/admin-qa/scenarios/write-safe-crm.mjs:182:      await trpcCall(page, "consultationLocks.heartbeatLock", { consultationId: cLockLeadId });
scripts/admin-qa/scenarios/write-safe-crm.mjs:187:    id: "consultationLocks.unlockConsultation",
scripts/admin-qa/scenarios/write-safe-crm.mjs:191:      await trpcCall(page, "consultationLocks.unlockConsultation", { consultationId: cLockLeadId });
```
- `write-safe-misc.mjs`: 0건 (완전 삭제)
- `write-safe-crm.mjs`: 각 id당 1회씩만 존재 (Q8에서 격리된 자기 상담 `QA_lock_*` 전용 시나리오)

## 3. 전체 시나리오 수 검증
- 기존: 130개
- 변경 후: 127개 (목표 127건 / 127 pass 규격 일치)

## 4. node --check 결과
실행 명령: `node --check scripts/admin-qa/scenarios/write-safe-misc.mjs`
출력: (exit code 0, 에러 없음)

## 5. verify 실행 결과
실행 명령: `node --check scripts/admin-qa/scenarios/write-safe-misc.mjs && node scripts/check-artifacts.mjs Q8b`
- `node --check scripts/admin-qa/scenarios/write-safe-misc.mjs`: PASS (exit code 0)
- `node scripts/check-artifacts.mjs Q8b`: FAIL (exit code 1)
  ```
  ❌ [check-artifacts] Batch Q8b: FAIL with 1 error(s):
    - ID "Q8b" not found in ARTIFACTS.json.
  ```
  *원인: `_prod_batches/ARTIFACTS.json`에 `Q8b` 명세가 등록되지 않은 상태로 계약(PLAN.md)이 이관됨. `_prod_batches/ARTIFACTS.json`은 `owns` 목록 밖 파일이므로 Strict "Only owns / 다른 파일 수정 금지" 규격에 따라 agy가 임의 수정하지 않고 있는 그대로 보고함.*
