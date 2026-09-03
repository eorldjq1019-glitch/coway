---
intent: 프로덕션에 배포된 관리자 인증 우회를 제거하고 로그인·권한 검사를 복구한다
risk: high
owns:
  - customer-home/server/_core/trpc.ts
  - customer-home/client/src/pages/AdminAuth.tsx
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 관리자 인증 복구 (프로덕션 노출 상태)

## 🔴 상황 — 이미 배포됐다

커밋 `cb247a2` 가 GitHub `origin/main` 에 푸시됐고 이 브랜치가 Vercel Production 이다.
그 안에 **관리자 인증이 클라이언트·서버 양쪽 모두 제거된 코드**가 들어 있다.

**클라이언트** — `AdminProtected` 가 아무 검사 없이 children 을 그대로 렌더한다.
`RoleGate`(역할 랭크·승인대기·거절 처리)와 `onAuthStateChanged` 가 통째로 삭제됐다.

**서버** — `DEV_MASTER_USER`(`role: "president"`) 폴백이 3군데 박혀 있다.
토큰 없음 / `openId` 없음 / 토큰 검증 실패(catch) 모두 **대표이사 권한으로 통과**한다.

결과: URL 만 알면 누구나 CRM 고객 개인정보·정산·개발자 콘솔에 접근할 수 있고
서버 API 도 막지 않는다.

## 복구 기준선 — 정확히 확인됐다

우회는 `cb247a2` 에서 처음 들어왔다. 직전 커밋 `2e1e2fd` 는 정상이다.

```
d917e20 : DEV_MASTER_USER 0건 / RoleGate 2건
2e1e2fd : DEV_MASTER_USER 0건 / RoleGate 2건     ← 복구 기준선
cb247a2 : DEV_MASTER_USER 7건 / RoleGate 0건     ← 우회 도입
```

**기준선이 fail-closed 임을 확인했다**: 토큰 없으면 `UNAUTHORIZED` throw,
`openId` 없어도 throw. 즉 복구하면 실제로 막힌다.

**의존성도 확인했다**:
- `2e1e2fd` 의 `trpc.ts` export 목록이 현재와 **완전히 동일**하다 (`DEV_MASTER_USER` 만 추가된 것).
  신규 라우터가 쓰는 `firebaseAuthedProcedure` · `superAdminProcedure` · `firebaseAdminProcedure` ·
  `firebaseAgentProcedure` · `developerProcedure` · `managerProcedure` 전부 기준선에 존재한다.
- `DEV_MASTER_USER` 는 `trpc.ts` **밖에서 참조되지 않는다**. 지워도 다른 곳이 안 깨진다.
- `AdminAuth.tsx` 의 변경은 54행 이후뿐이다. `AdminLoginPage`(1~53행)는 손대지 않았으므로
  파일 통째 복구해도 신규 에메랄드 디자인과 충돌하지 않는다.

## 할 일 — 두 파일을 기준선에서 그대로 되살린다

**새로 작성하지 마라. 정확히 복원하라.**

```bash
git checkout 2e1e2fd -- customer-home/server/_core/trpc.ts
git checkout 2e1e2fd -- customer-home/client/src/pages/AdminAuth.tsx
```

이 두 명령이 전부다. 보안 코드를 손으로 다시 쓰면 미묘한 구멍이 생긴다.
기준선은 이미 프로덕션에서 정상 동작하던 코드다.

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `customer-home/client/src/pages/AdminAuth.css` 복구.
  거기 171줄은 이번에 추가된 정상적인 에메랄드 디자인 작업이다. **그대로 둔다.**
- **하지 마라**: 신규 모듈(AI 콜센터, 개발자 콘솔, MBO/SCM, 아카이브 CRM, 이미지 스튜디오)
  관련 파일 수정. 이번 복구 대상은 위 두 파일뿐이다.
  → **단, 복구 후 타입 에러가 나면 그 원인을 보고하라.** 임의로 고치지 말고 멈춰서 보고할 것.
- **하지 마라**: `if (role && !allowed)` 같은 기존 패턴을 "개선"하는 것.
  기준선과 **바이트 단위로 같아야** 검증이 성립한다.
  → **단, 이 패턴이 왜 안전한지 확인은 해도 된다** — 기준선은 토큰 없으면 그 앞에서 이미
    throw 하므로 role 이 없는 상태로 이 분기에 도달할 수 없다.
- **하지 마라**: `git push`. **절대 푸시하지 마라.** 커밋까지만 한다.
  검증 후 사람이 직접 푸시한다. 잘못된 수정이 자동 배포되면 안 된다.
- **하지 마라**: `git add .` / `git add -A`. 경로를 명시해서 스테이징하라.

## 커밋

```bash
git add customer-home/server/_core/trpc.ts customer-home/client/src/pages/AdminAuth.tsx
git commit -m "fix(auth): restore admin authentication and role gate removed in cb247a2

Revert DEV_MASTER_USER prepass fallbacks in trpc.ts and the client-side
AdminProtected bypass. Admin routes and tRPC procedures were reachable
without authentication in production.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

## 완료 조건 — 전부 실제 출력을 보고에 붙일 것

1. **정확 복원 증명 (가장 중요)**
   ```bash
   git diff 2e1e2fd -- customer-home/server/_core/trpc.ts customer-home/client/src/pages/AdminAuth.tsx
   ```
   → **출력이 완전히 비어 있어야 한다.** 한 줄이라도 나오면 정확 복원이 아니므로 실패다.

2. **우회 흔적 소거 확인**
   ```bash
   grep -c "DEV_MASTER_USER" customer-home/server/_core/trpc.ts   # → 0
   grep -c "RoleGate" customer-home/client/src/pages/AdminAuth.tsx # → 2 이상
   grep -rn "프리패스" customer-home/server customer-home/client   # → 결과 없음
   ```

3. **fail-closed 확인**
   ```bash
   grep -n "UNAUTHORIZED" customer-home/server/_core/trpc.ts
   ```
   → 토큰 없음 / openId 없음 경로에서 throw 하는 줄이 보여야 한다.

4. **타입·테스트·하네스**
   ```bash
   cd customer-home && npm run check      # tsc --noEmit, 0 errors
   cd customer-home && npm run harness    # 12개 게이트 전건 PASS, Exit 0
   ```

5. **범위 확인**
   ```bash
   git show --stat HEAD
   ```
   → 변경 파일이 **정확히 2개**여야 한다. `AdminAuth.css` 가 들어가 있으면 실패다.

6. `git status -sb` → `ahead 1` 상태여야 하고 **푸시하지 않았음**을 확인할 것.
