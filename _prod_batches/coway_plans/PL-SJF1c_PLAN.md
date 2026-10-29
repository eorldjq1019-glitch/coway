---
intent: PL-SJF1c — PL-SJF1 이 고친 연동 시험이 QA 레인에서 실패(클로드 10-29 깨끗한 폴더 dep1029d, 연동 16/18). server/adminMutations.partner.integration.test.ts 의 "partnerAdmin.revealBankAccount" describe(:74-) beforeEach 가 계좌 저장 뒤 partnerBankApproval.approve 를 부르는데, 승인 라우터의 지점 범위 검사(assertLeadAccessById)가 파트너의 상담 문서(consultationRequests/{partnerId})를 요구하고 시험 데이터에 그 문서가 없어 "상담 정보를 찾을 수 없습니다"로 두 시험이 실패한다. 운영에서는 파트너 ID = 상담 문서 ID 라 문제없다 — 시험 픽스처만 고친다.
risk: low
owns:
  - customer-home/server/adminMutations.partner.integration.test.ts
  - _prod_batches/REPORT_PL-SJF1c.md
owns_source: 클로드 확인(main 0a199d6 이후) — 실패 2건(facts-full.integration.json): "partnerAdmin.revealBankAccount 사장님 권한으로 파트너 계좌를 복호화 조회하고 감사로그가 기록된다"·"… 상담원 권한으로 계좌 열람 시도 시 FORBIDDEN 거절된다", 둘 다 TRPCError "상담 정보를 찾을 수 없습니다." at assertLeadAccessById(server/leadAccessHelpers.ts:65) ← assertLeadBranchScope(server/routers/partnerBankApprovalRouter.ts). 같은 파일의 상담 문서 픽스처 본보기 :14-23(partnerAdmin.createSurvey beforeEach — consultationRequests doc set, branchId "gangnam", assignedToUserId TEST_USERS.agent.id). 연동 시험은 하네스가 돌리지 않는다(QA 레인 전용, `npm run test:integration` = vitest.integration.config.ts, 에뮬레이터 필요).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJF1c — 계좌 연동 시험 픽스처에 파트너 상담 문서 추가

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `test(coway): PL-SJF1c 계좌 승인 연동 시험에 파트너 상담 문서 픽스처` + REPORT.

## 할 일
1. `server/adminMutations.partner.integration.test.ts` 의 `describe("partnerAdmin.revealBankAccount")` beforeEach 맨 앞(savePartnerBankAccount 호출 전)에 :14-23 본보기와 같은 모양으로 `consultationRequests/{partnerId}` 문서를 만든다: `id: partnerId, branchId: "gangnam", assignedToUserId: TEST_USERS.agent.id, name: "계좌시험파트너", phone: "01011112222", partnerApprovalStatus: "approved", updatedAt: new Date("2026-09-01T00:00:00Z")`. 그 외 줄·단언은 한 글자도 바꾸지 마라.
2. 에뮬레이터가 이 환경에서 뜨면 `npm run test:integration -- server/adminMutations.partner.integration.test.ts` 를 돌려 결과를 REPORT 에(못 띄우면 "에뮬레이터 실행 불가"라고만 적고 넘어가라 — 클로드가 QA 레인에서 확인한다). verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄 원문, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 소스(server/routers·server/db) 수정, 다른 describe·단언 수정, 시험 삭제·skip.
- 해도 된다: beforeEach 에 문서 생성 한 블록.
