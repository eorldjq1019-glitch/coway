---
intent: PL-FX3 — 배포 직전 마지막 QA(dep1031e, main 0115611)의 남은 1건. 화면 점검 도구가 /admin/partner-frontend 의 탭 "히어로 슬라이드"·"커리어 카드"를 바로 누르려는데, PL-LT2·FX2 로 이 탭들이 "예전 홈 자료" 접힘 안에 들어가 이동 실패 8건(navFail). 점검 대상 목록을 "접힘을 먼저 열고 그 안의 두 탭을 잰다"로 바꾼다(점검 범위는 그대로, 기준 완화 아님).
bundle: 배포를 막는 마지막 1건이고 다른 진행 계약이 없다.
risk: low
owns:
  - customer-home/scripts/admin-qa/uxTabTargets.mjs
  - customer-home/scripts/admin-qa/ux-sweep.test.mjs
  - _prod_batches/REPORT_PL-FX3.md
owns_source: 클로드 확인 — check-admin-qa 출력 "이동실패 8 (pc 라이트 /partner-frontend#히어로 슬라이드, #커리어 카드 …)". uxTabTargets.mjs:10 탭 목록 "/admin/partner-frontend" 두 탭, :17-19 열기 대상 형식 path·open·key·inline·tabs(:19 새제품 예시가 inline true 와 tabs 를 함께 쓴다). ux-sweep.test.mjs:268 열기 대상 key 목록을 알림창·내세션·새제품 으로 정확히 단언.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-FX3 — 화면 점검 대상: 예전 홈 자료 펼친 뒤 두 탭 측정

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·QA 레인을 돌리지 마라, 백그라운드 실행 금지.** 커밋 `fix(coway): PL-FX3 화면 점검 대상 예전 홈 자료 펼침 후 측정` + REPORT.

## 할 일
1. uxTabTargets.mjs: :10 의 `"/admin/partner-frontend": ["히어로 슬라이드", "커리어 카드"]` 줄을 지우고, 열기 대상 배열(:17-19)에 `{ path: "/admin/partner-frontend", open: "summary:has-text('예전 홈 자료')", key: "예전홈자료", inline: true, tabs: ["히어로 슬라이드", "커리어 카드"] }` 를 추가(새제품 항목과 같은 형식).
2. ux-sweep.test.mjs:268 기대 key 목록에 "예전홈자료" 를 추가(순서는 배열 순서대로). 단언 삭제 금지.
3. 단독 시험 포그라운드 `npx vitest run scripts/admin-qa/ux-sweep.test.mjs --testTimeout=20000` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: ux-sweep.mjs·check-admin-qa.mjs 등 도구 본체 수정, 다른 대상 삭제, 기준 완화.
- 해도 된다: 위 두 파일의 해당 줄.
