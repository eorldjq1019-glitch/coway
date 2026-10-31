---
intent: PL-PV2B — PL-PV2(레인 pv2, 미커밋) 2차. 계약 실수로 시험 파일을 .test.ts 로 지정했는데 customer-home/vitest.config.ts include 는 scripts 아래 *.test.mjs 만 잡아 시험이 실행되지 않았다. 시험을 기존 관례(scripts/*.test.mjs)로 옮기고 커밋한다.
risk: high
owns:
  - customer-home/scripts/purge-related-for-purged-leads.ts
  - customer-home/scripts/legal-doc-replace.ts
  - customer-home/scripts/purge-related-for-purged-leads.test.ts
  - customer-home/scripts/legal-doc-replace.test.ts
  - customer-home/scripts/purge-related-for-purged-leads.test.mjs
  - customer-home/scripts/legal-doc-replace.test.mjs
  - _prod_batches/REPORT_PL-PV2.md
owns_source: 클로드 확인 — vitest.config.ts:19-26 include 에 server·client/src·shared 의 *.test.ts 와 scripts/**/*.test.mjs 만 있다. 기존 scripts 시험은 전부 .test.mjs(backfill-contracted-at.test.mjs 등). 레인 pv2 작업 트리에 미커밋으로 purge-related-for-purged-leads.ts 수정, legal-doc-replace.ts·두 .test.ts 신규가 있다.
verify: cd customer-home && npx vitest run scripts/purge-related-for-purged-leads.test.mjs scripts/legal-doc-replace.test.mjs --testTimeout=20000 && npx tsc --noEmit -p .
attempt: 2
prior_failure:
  - 계약이 시험 확장자를 vitest include 와 맞지 않게(.test.ts) 지정해 시험이 0개 실행됐다 — 시험 경로는 include 패턴으로 확인
open:
  - none
---

# PL-PV2B — 스크립트 시험을 .test.mjs 로 옮기고 커밋

이 레인(pv2)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **운영 접속·스크립트 실행 금지(시험은 목으로만).** 하네스 금지, 백그라운드 금지. vitest.config.ts 는 고치지 마라.

## 할 일
1. 두 .test.ts 를 같은 이름의 .test.mjs 로 옮긴다(타입 표기만 걷어내고 단언·목·시험 이름은 그대로, 각 200줄 이하). 다른 scripts/*.test.mjs 가 .ts 모듈을 어떻게 import 하는지 확인해 같은 방식으로. 옛 .test.ts 는 지운다(아직 커밋 전이니 파일 삭제).
2. `npx vitest run scripts/purge-related-for-purged-leads.test.mjs scripts/legal-doc-replace.test.mjs --testTimeout=20000` 에서 두 파일 모두 실행되고(Test Files 2) 통과하는지 확인. 실패하면 스크립트 쪽 결함을 고쳐라(계약 PL-PV2 의 동작 규칙 그대로 — 미리보기 쓰기 0회, 원문 출력 금지, 백업 한 번만, --project 일치 확인). `npx tsc --noEmit -p .` 통과.
3. owns 의 파일만 경로 지정 add → 커밋 `feat(coway): PL-PV2 파기 재정리 --rerun-done·처리방침 문구 교체 스크립트(미리보기 기본)` → REPORT_PL-PV2.md 에 시험 출력 원문과 사장님 명령 예시(package.json 의 ts 실행 방식 확인: 미리보기 2개, apply 2개 `--project coway-2026`).
