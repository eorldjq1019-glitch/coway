---
intent: **권한(RBAC) 보안 결함 정정** — 관리자 화면은 대표(president) 전용인데 서버 API는 매니저부터 통과하는 곳이 있다. 매니저가 API를 직접 호출해 대기 계정을 승인·승격할 수 있고(권한 상승), 전 지점 감사 로그를 열람할 수 있다. 또 역할 서열 정의가 4벌로 갈라져 있고, 거절된 계정이 상담원 메뉴를 보게 된다. 같은 이메일이 승인 대기와 활동 중에 동시에 뜨는 것은 사용자 문서가 중복 생성되기 때문이다
risk: high
owns:
  - customer-home/server/routers/admin.ts
  - customer-home/server/routers/admin.test.ts
  - customer-home/server/routers/auditLogsRouter.ts
  - customer-home/server/routers/auditLogsRouter.test.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/routers/partnerCampaignRouter.ts
  - customer-home/server/routers/portalMessages.ts
  - customer-home/server/routers/inventoryScmRouter.ts
  - customer-home/server/db/admin.users.ts
  - customer-home/server/db/admin.users.test.ts
  - customer-home/server/_core/roles.ts
  - customer-home/shared/roles.ts
  - customer-home/shared/roles.test.ts
  - customer-home/client/src/components/admin/AdminNavAccordion.tsx
  - customer-home/client/src/components/admin/AdminProtected.tsx
  - customer-home/client/src/pages/AdminAuth.tsx
  - customer-home/client/src/pages/AdminUserApproval.tsx
  - customer-home/client/src/**/*.test.tsx
  - customer-home/scripts/check-rbac-parity.mjs
  - customer-home/scripts/harness.mjs
  - _prod_batches/A2/**
verify: cd customer-home && node scripts/check-artifacts.mjs A2 && npx vitest run && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 프로덕션 users 컬렉션에 실제 중복 문서가 있는지는 확인하지 않았다(클로드가 별도 dry-run으로 조회한다). 이 배치는 **코드 결함만** 고친다
---
# A2 — 관리자 권한 결함 정정

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. **Firestore 데이터 수정·마이그레이션 실행 금지**(코드만 고친다). 검증 포그라운드. 커밋 1개 `A2: 관리자 권한 결함 정정(승인 API 권한 상향·감사로그·역할 서열 단일화·사용자 문서 중복 방지)`. REPORT는 명령 출력 원문.

## 사실(클로드 확인, 파일:줄)
- `server/_core/trpc.ts:96-106,141`: `adminProcedure` = `firebaseAdminProcedure` = **manager 이상**. 이름이 오해를 부른다.
- `server/routers/admin.ts:145-155`: `setUserRole`·`updateUserRole`·`approveUser`가 `firebaseAuthedProcedure`(로그인만 확인, `trpc.ts:85`)이고, 내부 `admin.ts:9-12`가 manager 이상을 허용 → **매니저가 대기 계정을 승인·승격 가능**. 화면은 `App.tsx:81`·`AdminNavAccordion.tsx:83`에서 president 전용.
- `admin.ts:24-26`은 `>` 비교라 **동급 승격 허용**, `:30` `if (existing.branchId && ...)`이라 지점이 없는 신규 계정은 지점 제한을 통과.
- `server/routers/auditLogsRouter.ts:18`: `list`가 `firebaseAdminProcedure`(manager). 화면은 president(`App.tsx:77-78`). CSV만 super_admin(`:41`).
- `admin.ts:99-104`: `listUsers`가 `firebaseAuthedProcedure` + 인라인 문자열 비교. 반환에 email·phone·branchId 포함(`server/db/admin.users.ts:98-112`). `admin.ts:126`의 지점 필터가 `!u.branchId ||` 조건이라 **지점 없는 사용자는 모든 매니저에게 노출**.
- 화면 등급 > API 등급 불일치: `partnerAdmin.ts:92`(settings, manager ↔ 화면 president), `partnerCampaignRouter.ts:12,16,40`(agent ↔ 화면 manager), `portalMessages.ts`(agent ↔ 화면 manager), `inventoryScmRouter.ts:6,10`(agent ↔ 화면 manager).
- 역할 서열이 4벌: `server/_core/roles.ts:3-10`(super_admin 5), `shared/roles.ts:18-25`(5), `client/.../AdminNavAccordion.tsx:96-98`(**4, rejected 키 없음**), `pages/AdminAuth.tsx:62`(4).
- `AdminNavAccordion.tsx:108` `ROLE_RANK[userRole] ?? 1` → **rejected가 agent(1)로 폴백**해 상담원 메뉴가 보인다. `AdminProtected.tsx:78`은 `?? 0`이라 진입은 막힌다.
- `AdminProtected.tsx:77`·`AdminShell.tsx:31` `me` 조회 실패 시 `?? "agent"` → fail-open 기본값.
- `server/db/admin.users.ts:32-64` `upsertUser`: `where("openId","==",...)`로만 조회하고 없으면 `usersRef.add(...)`(auto-ID). 이메일 유니크 없음, 트랜잭션 없음 → 로그인 수단이 바뀌거나 동시 요청이면 **같은 사람 문서가 2개**. 하나는 pending, 하나는 agent로 남아 두 목록에 동시에 뜬다.
- `admin.users.ts:116-138` `listUsers` 60초 메모리 캐시. `updateUserRole`(`:156`)이 `clearCache()`(`:140`)를 호출하지 않아 승인 후 최대 60초간 옛 목록이 보인다.

## 할 일(순서대로)
1. **역할 서열 단일화**: `shared/roles.ts`를 유일한 정본으로 삼는다. `server/_core/roles.ts`는 `shared/roles.ts`를 re-export만 하도록 바꾸고, `AdminNavAccordion.tsx`·`AdminAuth.tsx`의 사본 상수를 삭제하고 `shared/roles.ts`에서 import한다. 값은 `pending 0, rejected 0, agent 1, manager 2, president 3, super_admin 5`(서버 정본 유지). 폴백은 **양쪽 다 `?? 0`**으로 통일한다.
2. **승인·권한부여 API 권한 상향**: `admin.ts`의 `setUserRole`·`updateUserRole`·`approveUser`를 **president 이상 전용 프로시저**로 바꾼다(없으면 `trpc.ts`에 만들지 말고 기존 `presidentProcedure`·`superAdminProcedure` 중 president에 해당하는 것을 쓰고, 정말 없으면 `_core/trpc.ts`에 `presidentProcedure`를 **추가**한다 — 이 파일은 owns 밖이므로 추가가 필요하면 REPORT에 적고 중단하라). 내부 인라인 검사도 president 기준으로 올린다. 동급 승격 금지(`>=` 아닌 `>` 유지하되 대상 역할이 **요청자 역할보다 낮아야** 한다). 지점 검사는 `existing.branchId`가 없을 때도 **요청자 지점과 대상 지점이 다르면 거절**하도록 고친다(신규 계정은 요청자 지점으로 귀속).
3. **감사 로그**: `auditLogsRouter.ts:18` `list`를 president 이상으로 올린다.
4. **`listUsers` 방어**: `admin.ts:99`를 manager 이상 프로시저로 바꾸고(인라인 검사는 남겨도 됨), `:126` 지점 필터에서 `!u.branchId ||`를 제거해 **지점이 없는 사용자는 president 이상에게만** 보이게 한다.
5. **화면-API 등급 정합**: `partnerAdmin.ts:92`는 president, `partnerCampaignRouter.ts:12,16,40`·`portalMessages.ts`의 조회 5건·`inventoryScmRouter.ts:6,10`은 manager로 올린다. **화면 등급을 낮추는 방향으로 맞추지 말 것**(권한을 넓히는 변경 금지).
6. **사용자 문서 중복 방지**: `admin.users.ts` `upsertUser`를 `usersRef.doc(user.openId).set({...}, { merge: true })`로 바꿔 **문서 ID를 openId로 고정**한다(auto-ID·중복 불가). 기존 auto-ID 문서를 찾기 위해 `where("openId","==",...)` 조회는 **먼저 시도**하고, 있으면 그 문서를 갱신하고 없을 때만 `doc(openId).set`을 쓴다(기존 데이터 호환). 이메일 중복은 **막지 말고**(같은 이메일로 다른 계정이 있을 수 있다) `listUsers` 응답에 `duplicateEmail: boolean`을 넣어 화면에서 경고할 수 있게 한다.
7. **캐시 무효화**: `updateUserRole`·`approveUser`·역할을 바꾸는 모든 경로에서 `listUsers.clearCache()`를 호출한다. `AdminUserApproval.tsx:27`에서 `admin.me`도 함께 invalidate한다.
8. **게이트** `scripts/check-rbac-parity.mjs`: 라우트별 화면 최소 등급(`AdminNavAccordion`의 `minRole` + `App.tsx`의 `AdminProtected minRole`)과 그 화면이 호출하는 tRPC 프로시저 등급을 대조해, **화면 등급 > API 등급**인 조합이 있으면 FAIL. 매핑 테이블은 스크립트 안에 명시적으로 적되(정적 분석이 어려우면 수동 매핑 허용), 라우트가 새로 생겼는데 테이블에 없으면 그것도 FAIL. 하네스 1계층 29번째 게이트로 등록. 깨뜨려 확인(임시로 한 항목을 낮춰 FAIL 출력 후 되돌림, 출력 REPORT에).
9. 테스트: (a) manager 토큰으로 `approveUser`·`setUserRole` 호출 시 거절, president는 성공. (b) manager가 `auditLogs.list` 호출 시 거절. (c) `upsertUser`를 같은 openId로 2회 호출해도 문서가 1개. (d) 역할 서열 상수가 서버·클라이언트에서 동일(단일 import). (e) `rejected` 역할의 랭크가 0.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"A2": {
  "files": ["_prod_batches/A2/REPORT.md", "customer-home/scripts/check-rbac-parity.mjs"],
  "grep": [["customer-home/scripts/harness.mjs", "check-rbac-parity"],
           ["customer-home/server/db/admin.users.ts", "clearCache\\(\\)"],
           ["customer-home/client/src/components/admin/AdminNavAccordion.tsx", "from \"@shared/roles\"|from \"@/shared/roles\"|shared/roles"],
           ["customer-home/client/src/components/admin/AdminNavAccordion.tsx", "^(?![^]*super_admin: 4)[^]*$"],
           ["customer-home/server/routers/auditLogsRouter.ts", "president"],
           ["customer-home/server/db/admin.users.ts", "doc\\(user\\.openId\\)"]],
  "wired": [], "absent": ["_prod_batches/A2/patch-artifacts.mjs"], "maxLines": [], "minCount": []
}
```

## 금지·허용
- 권한을 **넓히는** 변경 금지(화면 등급을 API에 맞춰 낮추지 말 것). 좁히는 방향만.
- Firestore 데이터 마이그레이션 스크립트 실행 금지. 작성은 허용하되 `--dry-run` 기본값이어야 하고 실행은 클로드가 한다.
- `_core/trpc.ts`는 owns 밖이다. president 프로시저가 없어 추가가 필요하면 **중단하고 보고**하라.
- 기존 테스트 삭제 금지.
