---
intent: A2(0ac1910)가 권한을 대표(president) 이상으로 올린 것은 옳으나, **옛 권한 기준을 단언하던 기존 테스트 5건이 깨진 채 남았다**(owns 밖이라 손대지 않은 것은 규칙상 맞다). 감사로그 조회와 권한 부여의 기대 메시지·기대 동작을 새 기준으로 갱신한다
risk: medium
owns:
  - customer-home/server/audit.viewer.test.ts
  - customer-home/server/rbac.manager-scope.test.ts
  - _prod_batches/A2-FIX/**
verify: cd customer-home && npx vitest run && npm run check && npm run build && npm run harness
attempt: 2
prior_failure:
  - A2는 owns 밖 테스트를 고치지 않아 5건이 빨간 채로 남았다. 이번 배치는 **테스트만** 고친다
  - 1차에서 클로드가 파일명을 `rbac.matrix.test.ts`로 잘못 적어 agy가 중단했다(명세를 고치지 않고 멈춘 것은 옳은 판단). 실제 파일명은 `rbac.manager-scope.test.ts`다. `audit.viewer.test.ts`는 1차에서 이미 수정돼 미커밋 상태이니 **원복하지 말고 이어서** 진행할 것
open:
  - none
---
# A2-FIX — A2로 깨진 기존 테스트 5건 갱신

## 공통 규칙
재해석 금지. **프로덕션 코드 수정 금지**(테스트 파일만 고친다). 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 검증 포그라운드. 커밋 1개 `A2-FIX: 권한 상향에 맞춰 감사로그·RBAC 테스트 기대값 갱신`. REPORT는 명령 출력 원문(실패 5건 → 0건 전후 비교 포함).

## 사실(클로드 확인, `npx vitest run` 실측)
- `server/audit.viewer.test.ts` — "일반 상담원(agent)은 감사로그 조회가 차단되어야 한다"가 `'지점장/팀장 이상의 권한이 필요합니다.'`를 기대하는데 실제는 `'사장님(대표) 이상의 권한이 필요합니다.'`. A2가 `auditLogsRouter.ts:18`을 `presidentProcedure`로 올렸기 때문이며 **의도된 변경**이다.
- `server/rbac.manager-scope.test.ts` — `'타 지점 사용자의 권한은 변경할 수 없습니다.'`, `'지점장은 상담원/팀장 권한만 부여할 수 있습니다.'`를 기대하는 케이스가 이제 `'사장님(대표) 이상의 권한이 필요합니다.'`로 먼저 막힌다. 매니저가 권한을 부여할 수 없게 된 것이 A2의 목적이다.
- 총 5건 실패, 1010건 통과. 타입 검사 0건, 하네스는 통과.

## 할 일
1. 위 두 파일의 실패 케이스 5건을 **새 기준으로 갱신**한다. 원칙:
   - 매니저(지점장)가 권한 부여·감사로그 조회를 시도하는 케이스는 `'사장님(대표) 이상의 권한이 필요합니다.'`로 차단되는 것을 단언한다.
   - "타 지점 사용자 변경 불가", "지점장은 상담원/팀장까지만" 같은 **하위 규칙은 삭제하지 말고**, 요청자를 대표(president)로 바꿔 그 규칙이 여전히 작동하는지 검증하는 케이스로 살린다(대표가 타 지점 사용자를 바꾸려 할 때 차단, 대표가 자기 등급 이상을 부여하려 할 때 차단).
   - 즉 **케이스 수를 줄이지 말 것**. 5건이 그대로 또는 더 많아져야 한다.
2. 테스트 제목도 새 기준에 맞게 고친다(예: "일반 상담원은 감사로그 조회 차단" → 유지, 기대 메시지만 변경).
3. `npx vitest run`을 돌려 **실패 0건**을 확인하고 출력 원문을 REPORT에 붙인다. 실행 전/후 실패 수를 함께 적는다.

## 0단계 — 산출물 명세 등록
아래 `A2-FIX` 키를 `_prod_batches/ARTIFACTS.json`에 **그대로** 추가한다(다른 키 유지, BOM 없이 indent 2). 값 완화·삭제 금지. 통과가 어려우면 명세를 고치지 말고 REPORT에 사유를 적고 중단한다.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"A2-FIX": {
  "files": ["_prod_batches/A2-FIX/REPORT.md"],
  "grep": [["customer-home/server/audit.viewer.test.ts", "사장님\\(대표\\) 이상의 권한이 필요합니다"],
           ["customer-home/server/rbac.manager-scope.test.ts", "사장님\\(대표\\) 이상의 권한이 필요합니다"],
           ["customer-home/server/rbac.manager-scope.test.ts", "타 지점"],
           ["customer-home/server/rbac.manager-scope.test.ts", "president"]],
  "wired": [], "absent": ["_prod_batches/A2-FIX/patch-artifacts.mjs"], "maxLines": [], "minCount": []
}
```

## 금지·허용
- 프로덕션 코드(`server/routers/**`, `server/_core/**`)를 고쳐서 테스트를 통과시키지 말 것. A2의 권한 상향은 유지한다.
- 테스트를 `skip`·`todo`로 돌리거나 단언을 지워서 통과시키지 말 것.
- 다른 테스트 파일 수정 금지.
