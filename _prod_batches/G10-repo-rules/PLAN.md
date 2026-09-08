---
intent: 저장소에 PLAN 문서 114개·중복 스크립트·미참조 스캐폴딩이 추적되고, 규칙 문서는 실제와 반대(Drizzle)로 적혀 있으며, 200줄 게이트는 검사 범위가 좁아 실제 초과 25개를 PASS로 찍고, vitest include가 좁다. 규칙과 게이트를 현실에 맞추고 저장소를 정리한다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/PLAN_*.md
  - C:/Users/cs376/안티그래비티/코웨이/PLAN.md
  - C:/Users/cs376/안티그래비티/코웨이/AGENTS.md
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/PLAN_*.md
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/PLAN.md
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/docs/plans/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/config.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/template.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/SKILL.md
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/generate_gemini_room_composites.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/.agents/rules/*.md
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/AGENTS.md
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/01-static-guard.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/line-limit.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/line-limit-baseline.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/check-baseline.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vitest.config.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && node "C:/Users/cs376/안티그래비티/_tools/check-rules.mjs" && node scripts/harness/check-baseline.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G10 — 저장소·규칙 위생

> **실행 순서: G4 완료 후**(`01-static-guard.mjs`의 esbuild 줄을 G4가 먼저 고친다). 시작 전 `grep -n "dist/server" scripts/harness/01-static-guard.mjs`로 확인해 보고. 하네스는 마지막에 한 번만.

## 사실(직접 확인함)
- 저장소 루트 `PLAN_*.md` 53개 + `customer-home/PLAN_*.md` 61개, git 추적 97개. `코웨이/PLAN.md`·`customer-home/PLAN.md`(옛 진행 문서)도 존재.
- 중복·잔재: `customer-home/generate_gemini_room_composites.mjs`(= `scripts/` 사본), `config.json`(83KB, 참조 0), `template.json`, `SKILL.md`(27KB, 참조 0).
- `.agents/rules/security-architecture.md:8` "Drizzle ORM DB(`products`, `productRentalPlans`, `productPositions`) 단일 진실원" — 저장소에 drizzle 0건. 상위 `코웨이/AGENTS.md`에도 Drizzle 트랜잭션 언급. 실제: Firestore(`firebase-admin`, 서버 29개 파일) + Supabase REST(3개, 상담 리드 이중 동기화·분석) + Cloudflare R2(업로드 자산). `firestore.rules`는 전면 차단, 클라이언트는 tRPC만 경유.
- `scripts/harness/01-static-guard.mjs`(154줄) 200줄 게이트가 `ui/`·`_core/` 제외 + 일부 경로만 검사 → 실제 초과 25개(`ui/sidebar.tsx` 734, `server/db/business.ts` 491, `server/_core/llm.ts` 454 …)가 PASS.
- `vitest.config.ts:17` include: `server/**/*.test.ts`, `server/**/*.spec.ts`, `client/src/lib/**/*.test.ts`. `jsdom`은 devDependencies에 없음.
- `check-rules.mjs`(안티그래비티 `_tools`)는 규칙 문서에 언급된 스크립트 경로 실존을 검사(검사 3)하고 금지어("100점"·"만점"·"미들웨어에 의해")를 잡는다(검사 2).

## 할 일
1. **PLAN 문서 보관**: `git mv`로 루트 `PLAN_*.md`·`PLAN.md` → `customer-home/docs/plans/_archive/root/`, `customer-home/PLAN_*.md`·`customer-home/PLAN.md` → `customer-home/docs/plans/_archive/customer-home/`. **제외**: `코웨이/PLAN_DRAFT_scene_images_v3.md`(진행 중), `_prod_batches/**`, `_scene_batches/**`(경로가 다르므로 와일드카드에 안 걸리지만 명시). 삭제 금지. `docs/plans/README.md`에 "완료된 작업 계약 보관소. 신규 계약은 `_prod_batches/`·`_scene_batches/`" 한 줄.
2. **잔재 삭제**: `customer-home/generate_gemini_room_composites.mjs`(`scripts/generate_gemini_room_composites.mjs`와 `diff`가 비어 있을 때만), `config.json`, `template.json`, `SKILL.md` — 각각 저장소 전체 grep(파일명 기준)으로 참조 0건 확인 후 `git rm`. 참조가 있으면 남기고 보고.
3. **규칙 문서 정정**: `customer-home/.agents/rules/security-architecture.md` 1항을 실제 스택으로 재작성 — "카탈로그·상담·사용자·감사로그의 진실원은 **Firestore**(서버 `firebase-admin` 경유, 클라이언트 직접 접근 금지 — `firestore.rules` 전면 차단). **Supabase**는 상담 리드 이중 동기화·분석용 보조 저장소이며 실패해도 상담 생성은 성공하고 `sync_failures`에 기록. **Cloudflare R2**는 업로드 자산 저장소이며 프로덕션에서 미설정이면 기동 실패." 컬렉션 이름은 `server/db/*.ts`에서 실제 이름을 읽어 적는다. `verification-gates.md`에 "`npm run harness`(= `scripts/harness.mjs`) exit 0이 완료 조건. 하네스 PASS는 설계·설정 결함을 잡지 못하므로 보안·설정 변경은 클로드 검수 필수" 추가 — **스크립트는 프로젝트 루트 기준 상대경로로 적는다**(check-rules 검사 3). 상위 `코웨이/AGENTS.md`와 `customer-home/AGENTS.md`의 Drizzle 문구도 같은 내용으로. 금지어("100점", "만점", "미들웨어에 의해") 사용 금지.
4. **200줄 게이트 래칫**: 로직을 `scripts/harness/line-limit.mjs`(신설, ≤200줄)로 분리하고 `01-static-guard.mjs`는 import해서 호출만. 검사 대상 `client/src/**/*.{ts,tsx}`, `server/**/*.ts`, `shared/**/*.ts`, `api/**/*.ts`(node_modules·dist·`*.test.ts`·`*.spec.ts` 제외). `scripts/harness/line-limit-baseline.json` 신설: `{ "generatedAt": ISO, "files": [{ "path": "<customer-home 기준 posix 상대경로>", "lines": n }] }` — 현재 200줄 초과 파일 전부. 판정: baseline에 없는 파일이 200줄 초과 → FAIL; baseline 파일은 기록된 줄 수보다 **늘어나면** FAIL, 같거나 줄면 PASS(자동 갱신 없음, 출력에 "줄었으면 baseline을 수동으로 낮추세요" 안내). 경로 비교는 항상 `/`로 정규화. 게이트 이름 "200줄 단일 책임 원칙 준수(래칫)".
5. **`scripts/harness/check-baseline.mjs`**(verify가 호출): baseline JSON을 읽어 `files`가 20개 이상이고 각 `path`가 실제 존재하며 `/`만 쓰는지 확인, 아니면 exit 1.
6. **vitest include**: `jsdom`이 devDependencies에 **없으므로** `client/src/**/*.test.ts`(ts만)를 include에 추가한다. tsx/jsdom 확장은 하지 않고 보고에 "jsdom 도입 시 확장" 메모.

## 하지 말 것
- `client/src`·`server`·`api` 코드 수정 금지 — 문서·게이트·설정만. 기존 PLAN 문서 내용 수정 금지(이동만). `_prod_batches`·`_scene_batches` 건드리지 않음.
- **파일 200줄 초과 금지**(게이트 파일 자체 포함).

## 보고
이동 파일 수(루트/customer-home) · 삭제 파일 목록 / baseline 파일 수와 상위 5개 / 규칙 문서 diff / 하네스·check-rules·check-baseline 출력
