---
intent: "Q8 — 전 그룹 통합 주행(facts-full)이 잡은 2건: ① /admin/approvals 목록의 중복 React key(결함 #11, key={u.openId||u.id} → 같은 openId 문서가 둘이면 충돌) ② write-safe 의 unlockConsultation 시나리오가 시드 상담을 공유해 destructive 의 forceUnlock 뒤 값이 달라짐(시나리오 격리)"
risk: low
owns_source: 'ls client/src/pages/AdminUserApproval.tsx scripts/admin-qa/scenarios/write-safe-crm.mjs'
owns:
  - client/src/pages/AdminUserApproval.tsx
  - client/src/pages/AdminUserApproval.test.tsx
  - scripts/admin-qa/scenarios/write-safe-crm.mjs
  - scripts/check-admin-qa.test.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/DEFECTS_FOUND.md
  - _prod_batches/REPORT_Q8.md
verify: npx vitest run client/src/pages/AdminUserApproval.test.tsx scripts/check-admin-qa.test.mjs && node --check scripts/admin-qa/scenarios/write-safe-crm.mjs && npm run harness && node scripts/check-artifacts.mjs Q8
attempt: 2
prior_failure:
  - 1차(8.6분): ①② 반영, AdminUserApproval.test 1/1, node --check OK. verify 미실행·미커밋. 클로드 하네스: vitest FAIL 1건 — `scripts/check-admin-qa.test.mjs` "정상 facts → PASS" 가 `expected false to be true`. 원인: Q6 가 만든 테스트 픽스처가 **실제 expected.json**(uiRequired 17·uiRequiredDestructive 16·allowedSkips 3) 을 읽는데 픽스처 시나리오가 전부 `mode:"api"` 라 judge 의 uiRequired 강제에 걸린다(Q4 가 assert.mjs 에 uiRequiredDestructive 강제를 넣은 뒤 깨짐). attempt 2 의 할 일 추가: `check-admin-qa.test.mjs` 의 "정상 facts" 픽스처를 expected.json 에서 **생성**하도록 — 모든 그룹 id 를 넣되 `uiRequired ∪ uiRequiredDestructive` 에 있는 id 는 `mode:"ui"`, 나머지 `api`, `allowedSkips` 는 skipped 표시, integration 은 `groups.integration.length` 로. 다른 3건(FAIL 케이스)은 유지. 하네스에서 이 파일이 PASS 인지 확인(check-admin-qa 게이트 자체는 이 워크트리에 facts-full 이 없어 FAIL 이 정상 — REPORT 에 명시).
  - agy 는 verify 를 안 돌린다 — 클로드가 돌린다. 코드만 정확히. 커밋은 반드시.
open:
  - none
---

# Q8: 통합 주행이 잡은 2건

## 절대 규칙
- 포그라운드만, 하네스 마지막 1회, 200줄 이하, `!` 금지, 새 의존성 금지. 끝에 `git add <owns> && git commit -m "Q8: approvals 목록 중복 key 정정 + unlockConsultation 시나리오 격리"`.

## 1. 결함 #11 — `client/src/pages/AdminUserApproval.tsx:59`
- `key={u.openId || u.id}` → **`key={u.id}`**(Firestore 문서 id, 항상 유일). `u.id` 가 없을 수 있으면 `key={u.id ?? \`${u.openId}-${index}\`}`. 다른 로직 변경 금지.
- `AdminUserApproval.test.tsx`(있으면 추가, 없으면 신규): 같은 openId 를 가진 사용자 2명(id 다름)을 목록으로 렌더했을 때 콘솔에 "same key" 경고가 **없음**(`vi.spyOn(console, "error")` 로 호출 0회) 1건.

## 2. `scripts/admin-qa/scenarios/write-safe-crm.mjs` — `consultationLocks.unlockConsultation`
- 현재 시드 상담(cLeadId)을 lock→unlock 하고 `lockedBy` **부재**를 단언한다. 전 그룹 주행에서는 destructive 의 `forceUnlockConsultation` 이 같은 문서에 `lockedBy: null` 을 남겨 `actual: null` 이 된다. **setup 에서 자기 상담 문서를 새로 만들어**(`adminDb.collection("consultationRequests").doc(\`QA_lock_${Date.now()}\`).set({...시드 문서 복사, assigneeId: QA openId})`) lock→heartbeat→unlock 3개 시나리오가 그 문서를 쓰도록 하고, unlock 단언은 `lockedBy` 가 **부재 또는 null** 둘 다 통과하도록(`doc.expected: "__absent__"` 유지가 어려우면 `field: "lockedBy", expected: null` 로 하고 서버가 delete 하는 경우를 위해 assert 가 부재를 null 로 읽는지 확인 — `assert.mjs` 는 owns 밖이므로 `__absent__` 가 맞으면 setup 격리만으로 해결된다).
- 같은 파일의 lockConsultation·heartbeatLock 도 같은 문서를 쓰도록 변수 공유.

## 3. DEFECTS_FOUND.md #11 → "정정 완료(Q8)". REPORT_Q8.md: diff 요약·테스트 출력·하네스 원문(36/37 — check-admin-qa 게이트는 facts-full 재생성 전까지 FAIL 일 수 있음, 그 사실을 적는다).
