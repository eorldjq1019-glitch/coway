---
intent: 통합 HEAD 82255cc 클린 체크아웃 검수에서 partners-recruiting `tsc --noEmit`이 4건 실패(P1이 만든 `server/db/cmsNightCheck.ts`가 존재하지 않는 `./settings.js`와 `content.js`의 미존재 export를 import, `server/db/core.ts:68` UserRole 타입 불일치). vitest·vite build는 타입을 안 봐서 P1 verify가 통과했다. 푸시 전 필수
risk: medium
owns:
  - partners-recruiting/server/db/cmsNightCheck.ts
  - partners-recruiting/server/db/cmsNightCheck.test.ts
  - partners-recruiting/server/db/core.ts
  - partners-recruiting/package.json
  - _prod_batches/P1-FIX/**
verify: cd partners-recruiting && npm run check && npm test && npm run build
attempt: 1
prior_failure:
  - P1 verify에 `npm run check`(tsc)가 없어 타입 오류가 통과했다. 이후 partners 배치 verify에는 항상 `npm run check`를 넣는다
open:
  - none
---
# P1-FIX — partners 타입 오류 4건 (2026-09-07)
1. `cmsNightCheck.ts`: 실제 존재하는 모듈만 import. 수수료·사업자정보는 `server/db/settingsConfig.ts`(있음)의 export를, 슬라이드·카드·FAQ는 `server/db/content.ts`에 **실제로 있는 함수명**으로(없으면 `routers.ts`의 public.config가 쓰는 함수를 그대로 재사용). 새 export를 만들어야 하면 이유를 REPORT에.
2. `core.ts:68`: `"admin"` 리터럴을 `UserRole` 유니온의 실제 값으로 바꾸거나, `UserRole`에 없는 역할이면 해당 분기 삭제. 타입 단언(`as`)·`!`·`any`로 덮지 말 것.
3. `package.json` `test` 스크립트 앞에 `npm run check &&`를 붙여(또는 `pretest`) 앞으로 테스트가 타입 검사를 포함하게 한다.
4. 기존 `cmsNightCheck.test.ts`가 mock 경로를 바꿔야 하면 갱신(삭제·약화 금지).
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 커밋 1개 `P1-FIX: partners 타입 오류 4건 정정 + test에 tsc 포함`. REPORT에 `npm run check` 출력 원문.
