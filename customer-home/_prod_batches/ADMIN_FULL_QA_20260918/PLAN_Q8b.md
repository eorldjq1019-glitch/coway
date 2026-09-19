---
intent: "Q8b — Q8 이 lock/heartbeat/unlock 3 시나리오를 write-safe-crm.mjs 에 새로 넣으면서 원래 있던 write-safe-misc.mjs 의 같은 id 3건을 지우지 않아 전 그룹 주행에서 중복 실행(총 130)·옛 unlock 단언(expected 미정의) 1건 FAIL. 옛 3건 삭제로 127건·127 pass 로 맞춘다"
risk: low
owns_source: 'ls scripts/admin-qa/scenarios/write-safe-misc.mjs'
owns:
  - scripts/admin-qa/scenarios/write-safe-misc.mjs
  - _prod_batches/REPORT_Q8b.md
verify: node --check scripts/admin-qa/scenarios/write-safe-misc.mjs && node scripts/check-artifacts.mjs Q8b
attempt: 1
prior_failure:
  - 클로드 실측(main, 전 그룹): scenarios total 130 / pass 129 / fail 1 — `▶ consultationLocks.lockConsultation|heartbeatLock|unlockConsultation` 이 각각 2회 실행. 실패한 것은 write-safe-misc.mjs:72-100 의 옛 unlock(시드 상담 공유, `expected` 없음). Q8 의 새 3건(write-safe-crm.mjs:159-192, 자기 상담 `QA_lock_*`, expected null)은 PASS.
open:
  - none
---

# Q8b: 중복 lock 시나리오 3건 제거

## 절대 규칙
- 포그라운드만. `scripts/admin-qa/scenarios/write-safe-misc.mjs` 에서 **`consultationLocks.lockConsultation`·`heartbeatLock`·`unlockConsultation` 세 객체(:72-100 부근)만 삭제**한다. 그 파일의 다른 시나리오·import·모듈 변수는 건드리지 않는다(삭제로 미사용이 된 변수가 있으면 같이 지운다). 다른 파일 수정 금지. 하네스·레인 실행 금지(클로드가 main 에서 전 그룹 주행으로 확인).
- REPORT_Q8b.md: 삭제한 3 객체의 id·줄 범위, `grep -n "consultationLocks\." scripts/admin-qa/scenarios/write-safe-*.mjs` 출력(각 id 1회만 남았음을 보인다), `node --check` 결과.
- 끝에 `git add scripts/admin-qa/scenarios/write-safe-misc.mjs _prod_batches/REPORT_Q8b.md && git commit -m "Q8b: write-safe-misc 의 중복 lock 시나리오 3건 제거"`.
