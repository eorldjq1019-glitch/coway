---
intent: PL-DEN2 — 10-25 운영 실테스트 보완 2건. ① 운영 대시보드 상담원 순위에 QA 점검 계정("QA 점검(상담원)" 등, uid qa-system-*)이 실제 직원과 섞여 나온다 — 이미 있는 판별 함수 isSystemUser 로 순위에서 뺀다. ② 운영 실주행 점검 도구(scripts/admin-qa/live-routes.mjs)의 화면 목록에 일부러 다른 화면으로 넘기는 옛 주소 3개(/assets·/tags → 제품, /operations → 홈; AdminApp.tsx:64,69,74)가 남아 있어 같은 화면을 세 번 찍고 "같은 화면" 오탐을 낸다 — 목록에서 뺀다.
risk: low
owns:
  - customer-home/server/db/opsDashboard.ts
  - customer-home/server/den2.systemAgents.test.ts
  - customer-home/scripts/admin-qa/live-routes.mjs
  - customer-home/scripts/admin-qa/live.test.mjs
  - _prod_batches/REPORT_PL-DEN2.md
owns_source: 클로드 확인(main) — ① server/db/opsDashboard.ts:33-41 agentMap 이 options.users 를 role(FIELD_STAFF_ROLES)로만 거른다. shared/testAccount.ts:6-17 `isSystemUser(u)`(systemAccount===true, 테스트 이메일, openId/id 가 ^qa-system-)가 이미 있고 admin.users.ts·assignCandidates.ts·autoAssign.ts 등에서 쓴다. opsDashboard.ts 는 197줄(200 넘기지 마라). 기존 시험: server/opsDashboard.test.ts(computeOpsDashboard import)·opsDashboard.route.test.ts·ops1.devices.test.ts·read1.cache.test.ts·staffRoles.branchManager.test.ts — owns 밖, 통과 유지. 시험의 사용자 목 uid 가 qa-system- 으로 시작하면 이번 변경으로 깨질 수 있다 — 깨지면 시험을 고치지 말고 멈추고 REPORT 에 어떤 시험·어떤 목인지 적어라. ② live-routes.mjs:27 `/assets`, :28 `/tags`, :32 `/operations`(ADMIN_NAV_ITEMS). 같은 파일 SUBDIR_ROUTE_MAP 의 `operations: ""` 는 소스 폴더→화면 대응이라 그대로 둔다. live.test.mjs:75 `expect(pres.routes.length).toBeGreaterThanOrEqual(20)` — 대표 화면이 지금 정확히 20개라 3개를 빼면 17 → 기대값을 17 로(목록이 줄어드는 게 의도). live.test.mjs 는 228줄(기존 래칫 위반 파일 — 줄 수를 늘리지 마라). ALL_ADMIN_ROUTES·ADMIN_NAV_ITEMS·getRoutesForRole 사용처는 `git grep -ln` 으로 live-routes.mjs·live.mjs·live.test.mjs 셋뿐. 에뮬레이터 QA 레인(routes-all.mjs 등)은 다른 목록을 쓴다 — 건드리지 마라.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-DEN2 — 상담원 순위에서 QA·시스템 계정 제외, 점검 도구 옛 주소 정리

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `fix(coway): PL-DEN2 운영 대시보드 상담원 순위에서 QA·시스템 계정 제외, 실주행 점검 목록의 리다이렉트 옛 주소 3개 정리` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `server/den2.systemAgents.test.ts`: `computeOpsDashboard`(server/opsDashboard.test.ts 와 같은 방식으로 호출)에 users 로 `{ id: "u1", role: "agent", name: "김상담" }`, `{ id: "qa-system-agent", role: "agent", name: "QA 점검(상담원)" }`, `{ id: "u3", role: "agent", name: "시스템", systemAccount: true }` 를 넣으면 결과 agents 의 userId 가 `["u1"]` 하나뿐이다. u1 에 배정된 상담 1건을 넣었을 때 u1 의 assigned 가 1 이다(정상 통과 단언). 단일 vitest 로 지금 실패 확인.
2. opsDashboard.ts: `import { isSystemUser } from "../../shared/testAccount.js";` 추가, agentMap 루프의 role 검사 줄 다음에 `if (isSystemUser(u)) continue;`. 그 외 그대로. 200줄 이하 유지(import 를 늘려 넘으면 role 검사와 한 줄로 합쳐라: `if ((u.role && !FIELD_STAFF_ROLES.includes(u.role)) || isSystemUser(u)) continue;`).
3. live-routes.mjs ADMIN_NAV_ITEMS 에서 `/assets`, `/tags`, `/operations` 세 줄 삭제. live.test.mjs:75 의 20 → 17(다른 단언 그대로). customer-home 에서 `npx vitest run scripts/admin-qa/live.test.mjs` 통과 확인.
4. 단일 vitest(새 파일 + server/opsDashboard.test.ts + server/opsDashboard.route.test.ts + server/ops1.devices.test.ts + server/read1.cache.test.ts + server/staffRoles.branchManager.test.ts) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, opsDashboard.ts 줄 수, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: isSystemUser(shared/testAccount.ts) 수정, 상담 집계·전환율·SLA 계산 변경, owns 밖 시험 수정, 에뮬레이터 QA 시나리오·check-admin-live 수정, 하네스 스크립트 수정.
- 해도 된다: 위 import·continue 한 줄, 목록 3줄 삭제와 기대값 20→17, 새 시험 파일.
