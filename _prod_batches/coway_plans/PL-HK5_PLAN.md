---
intent: PL-HK5 — 세컨드잡 사이트에서 지원이 들어오면 직원 알림이 "새 공식대리점 상담 신청 / ○○님이 상담을 신청했습니다"로 떠서 고객 상담과 구분이 안 된다(10-23 세컨드잡 관리 감사 A-8). PL-SJ2 는 관리자 앱 경로만 고쳤고, 실제 세컨드잡 지원 알림은 세컨드잡 사이트 서버가 만든다. **운영 origin/main(02437ca) 기반 — 세컨드잡 사이트만 따로 반영할 작업.**
risk: low
owns:
  - partners-recruiting/server/db/leadNotification.ts
  - partners-recruiting/server/leadNotification.test.ts
  - partners-recruiting/server/leadFlow.parity.test.ts
  - _prod_batches/REPORT_PL-HK5.md
owns_source: 클로드 확인(origin/main 02437ca, git grep) — partners-recruiting/server/db/leadNotification.ts:24 `title: isReapply ? "공식대리점 재신청" : "새 공식대리점 상담 신청"`, :25 message `님이 다시 신청했습니다.` / `님이 상담을 신청했습니다.` / 이 문구를 단언하는 시험: server/leadNotification.test.ts:42-43·:113-114, server/leadFlow.parity.test.ts:158. (customer-home/scripts/admin-qa/ux-sweep.mjs:118 은 에뮬레이터 시드용 고정 문자열이라 그대로 둔다.)
verify: cd partners-recruiting && npm run check && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-HK5 — 세컨드잡 지원 알림 문구

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인.

## 할 일
1. **시험 먼저**: leadNotification.test.ts :42-43 기대값을 제목 "새 세컨드잡 지원", 본문 "홍**님이 세컨드잡에 지원했습니다." 로, :113-114 를 제목 "세컨드잡 재지원", 본문 "홍**님이 다시 지원했습니다." 로, leadFlow.parity.test.ts:158 을 "새 세컨드잡 지원" 으로(단언 삭제 금지).
2. leadNotification.ts :24-25 를 위 문구로.
3. verify 실행(하네스는 zod 보안 권고로 audit 게이트가 실패하므로 이 계약 verify 에서 뺐다 — 클로드가 배포 전 따로 돌린다). 커밋 `fix(coway): PL-HK5 세컨드잡 지원 알림 문구` + REPORT(verify 원문 끝 20줄).

## 하지 마라
- 알림 type 값(lead_new·lead_reapply)·문서 ID 규칙·대상 역할 변경, customer-home 수정.
