---
intent: PL-DOC1c — PL-DOC1b 가 서류 업로드 연동 시험 파일 안에 넣은 `vi.mock("./storagePrivate.js")` 가 적용되지 않아, 10-24 15:2x QA 레인(main f7824ac)에서 같은 시험이 다시 `TRPCError: 서류 저장소 준비 중입니다.` 로 실패. 원인(클로드 확인): 연동 시험 setupFiles 인 server/integration.setup.ts:6 이 `import { appRouter } from "./routers.js"` 로 라우터 → partnerPortal → 실제 storagePrivate 를 시험 파일보다 먼저 불러온다. 같은 파일 :8 에 이미 `vi.mock("./firebaseToken.js", …)` 선례가 있다 — 비공개 저장소 목도 여기로 옮긴다(연동 시험은 어떤 경우에도 실제 R2 에 접속하면 안 되므로 전역 목이 맞다).
risk: low
owns:
  - customer-home/server/integration.setup.ts
  - customer-home/server/adminMutations.partner.integration.test.ts
  - _prod_batches/REPORT_PL-DOC1c.md
owns_source: 클로드 확인(main f7824ac) — server/integration.setup.ts:1 `import { beforeAll, vi } from "vitest"`, :6 appRouter import, :8-? vi.mock("./firebaseToken.js") / vitest.integration.config.ts:17 `setupFiles: ["./server/integration.setup.ts"]` / server/adminMutations.partner.integration.test.ts 상단의 vi.mock("./storagePrivate.js") 와 `import { privatePut } from "./storagePrivate.js"`(DOC1b 2f96e87), 성공 시험의 privatePut 1회·키 접두사 단언, 거부 시험의 privatePut 0회·전후 건수 동일 단언(a60227b). 실패 원문: c:/tmp/dep1024b/customer-home/_prod_batches/ADMIN_FULL_QA_20260918/facts-full.integration.json.
verify: firebase emulators:exec --only firestore --project coway-2026 --import customer-home/scripts/admin-qa/seed/export "cd customer-home && npx vitest run --config vitest.integration.config.ts server/adminMutations.partner.integration.test.ts" && cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-DOC1c — 비공개 저장소 목을 연동 시험 준비 파일로

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. verify 첫 명령은 **이 레인 최상위 폴더에서** 실행한다(시드 import 포함 — 시드가 없으면 integration.setup 의 시드 가드에 걸린다). 에뮬레이터만 쓰고 운영 DB 접속 없음(integration.setup 이 127.0.0.1 만 허용). 연동 시험이 통과해야 완료다 — 실패하면 원문을 REPORT 에 적고 멈춤. 커밋 `test(coway): PL-DOC1c 비공개 저장소 목을 연동 시험 준비 파일로` + REPORT(verify 원문 끝 40줄).

## 할 일
1. server/integration.setup.ts 의 기존 `vi.mock("./firebaseToken.js", …)` 바로 아래에 `vi.mock("./storagePrivate.js", () => ({ privatePut: vi.fn(async (key: string) => ({ key })), privateSignedUrl: vi.fn(async (key: string) => \`https://signed.example.test/${key}\`), privateDelete: vi.fn(async () => true) }))` 를 추가.
2. server/adminMutations.partner.integration.test.ts 상단의 `vi.mock("./storagePrivate.js", …)` 블록만 지운다. `import { privatePut } from "./storagePrivate.js"` 와 `vi.mocked(privatePut).mockClear()`·모든 `expect(` 줄은 그대로 둔다(이제 준비 파일의 목을 가리킨다).
3. verify 실행 — 성공 시험·거부 시험 둘 다 통과해야 한다.

## 하지 마라 / 해도 된다
- 하지 마라: 소스 코드(server/storagePrivate.ts·routers 등) 수정, 비공개 버킷 설정값(가짜 포함) env 주입, `expect(` 삭제·약화, 다른 시험 파일 수정.
- 해도 된다: 목 함수에 타입 표기 추가.
