# routers.ts 200줄 원칙 분리 + 죽은 코드 정리

## 배경
`server/routers.ts`가 658줄로 커져있다(제품/인증/분석/상담/adminOps/자산/공유플랜/
관리자승인/시스템설정/파트너스관리 10개 도메인이 한 파일에 다 들어있음). 예전
partners-recruiting에서 이미 같은 원칙으로 분리한 선례가 있다(`git show e91266c` —
AIChatMessages, analytics.ts, templates.ts 등으로 도메인별 파일 분리). 같은 패턴을
이 파일에 적용한다.

**추가 발견**: `server/routersPartnerAdmin.ts`(57줄)가 존재하는데 **어디서도 import
되지 않는 완전한 죽은 코드**다(`partnerAdmin` 라우터는 실제로 `routers.ts` 안에
인라인으로 199줄짜리 블록으로 따로 존재함 — 예전 통합 작업 때 이 파일을 만들었다가
실제로는 다른 방식으로 병합되고 이 파일만 정리가 안 된 것으로 보임). 이 작업에서
같이 삭제한다.

**중요 — 기능 변경 절대 없음**: 이건 순수 파일 구조 리팩토링이다. tRPC 라우터
트리 구조(`appRouter.products.*`, `appRouter.partnerAdmin.*` 등 클라이언트가 호출하는
경로)는 **한 글자도 바뀌면 안 된다** — 파일 위치만 바뀌는 것이지 프로시저 이름,
입력 스키마, 로직은 그대로 복사해야 한다.

## 작업

### 1. `server/routersPartnerAdmin.ts` 삭제
- 먼저 `grep -rn "routersPartnerAdmin" server client`로 정말 아무 데서도 안
  쓰이는지 재확인(이미 확인했지만 다시 한번 확인할 것). 확인되면 삭제.

### 2. 신규 `server/routers/` 디렉토리에 도메인별 파일 생성
각 파일은 `router({ ... })`로 감싼 서브라우터를 export하고, 필요한 db 함수만
`../db.js`에서 import할 것(현재 routers.ts 최상단의 거대한 단일 import 문에서
필요한 것만 나눠 가져갈 것):

- `server/routers/products.ts` — 현재 `products: router({...})` 블록(약 22~95줄)
- `server/routers/auth.ts` + `server/routers/analytics.ts` — 각각 작아서(8줄
  안팎) 굳이 따로 두 파일로 안 나누고 `server/routers/misc.ts` 하나에 같이 넣어도
  됨(과설계 금지, 실용적으로 판단).
- `server/routers/consultations.ts` — `consultations: router({...})` 블록(약
  112~229줄, 상담 신청·포털 관련)
- `server/routers/adminOps.ts` — `adminOps: router({...})` 블록(약 230~307줄)
- `server/routers/adminAssets.ts` — `adminAssets: router({...})` 블록(약
  308~340줄)
- `server/routers/sharePlan.ts` — `sharePlan: router({...})` 블록(약 341~375줄)
- `server/routers/admin.ts` — `admin: router({...})` 블록(약 376~416줄, 유저
  승인/권한)
- `server/routers/systemConfigs.ts` — `systemConfigs: router({...})` 블록(약
  417~458줄)
- `server/routers/partnerAdmin.ts` — `partnerAdmin: router({...})` 블록(약
  459~658줄, 파트너스 관리 전체)

### 3. `server/routers.ts`를 얇은 조합 파일로 축소
각 서브라우터를 import해서 `export const appRouter = router({ products, auth,
analytics, consultations, adminOps, adminAssets, sharePlan, admin,
systemConfigs, partnerAdmin });` 형태로 조합만 하도록 줄일 것. 최종적으로 이
파일은 50줄 안팎이어야 한다.

### 4. 공통 타입/스키마 import 정리
현재 routers.ts 상단에 있는 `leadUpdateSchema`, `referralCodeInputSchema`,
`contentTypeSchema` 등은 각자 실제로 쓰이는 서브라우터 파일에서 개별 import
하도록 옮길 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과 — **특히 기존
  admin.approval.test.ts, consultations.idempotency.test.ts 등 라우터를 참조하는
  기존 테스트가 전부 그대로 통과해야 함**(회귀 없음이 핵심).
- `wc -l server/routers.ts server/routers/*.ts` 결과로 각 파일이 200줄 이하인지
  확인.
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
