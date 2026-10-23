---
intent: PL-PT1b — PL-PT1(plpt1 7c89a95) 이 공개 토큰 프로시저 partnerPortal.reviewStatus 를 추가해 하네스 등록부 3곳에 올려야 한다(안티 보고: public-procedures.json·check-branch-scope.mjs·public-writes.json, owns 밖이라 미반영). 기존 partnerPortal.summary·getBankAccount 와 같은 형식으로 등록만 한다. **plpt1 레인 위에서 이어서.**
risk: low
owns:
  - customer-home/scripts/harness/public-procedures.json
  - customer-home/scripts/check-branch-scope.mjs
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-PT1b.md
owns_source: 클로드 확인(plpt1 7c89a95) — customer-home/scripts/harness/public-procedures.json:24 "partnerPortal.getBankAccount", :27 "partnerPortal.summary"(같은 배열에 "partnerPortal.reviewStatus" 추가) / customer-home/scripts/check-branch-scope.mjs:72 `"partnerPortal.getBankAccount": "공개 토큰 마스킹 계좌"` 같은 사전(사유 문자열)에 `"partnerPortal.reviewStatus": "공개 토큰 심사 진행 상황(메모 제외)"` 추가 / public-writes.json 은 `node scripts/scan-public-writes.mjs --write` 로 갱신(reviewStatus 는 읽기 전용이라 변경이 없거나 행 번호만 바뀌어야 한다 — provisional 개수가 직전과 같은지 REPORT 에).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PT1b — 회원 포털 새 프로시저 등록

owns 밖 수정 금지(서버·화면 코드 수정 금지), push 금지, 금고 접근 금지, BOM 금지. 커밋 1개 `fix(coway): PL-PT1b 포털 심사 상황 프로시저 하네스 등록` + REPORT(verify 원문 끝 30줄 — 63/63 이어야 함). 하네스 포그라운드.

## 할 일
1. 위 3곳에 기존 형식 그대로 등록(정렬 규칙이 있으면 지킨다).
2. 하네스가 다른 이유로 실패하면 고치지 말고 원문을 REPORT 에 적고 멈춘다.
