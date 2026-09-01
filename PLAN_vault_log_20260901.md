---
intent: 2026-08-31~09-01 코웨이/코빌원 검증 세션 작업 로그를 금고에 기록한다
risk: low
owns:
  - C:/Users/cs376/second-brain/Inbox/coway_session_20260831.md
verify: node "C:/Users/cs376/second-brain/_Scripts/harness.mjs"
attempt: 1
prior_failure: []
open:
  - none
---

# 금고 작업 로그 기록

## ⛔ 먼저 — 내용을 새로 쓰지 마라

**아래 §2 블록을 그대로 복사해 붙이는 것이 이 작업의 전부다.**
요약하거나 다시 쓰거나 수치를 보태지 마라. 오늘 세션의 주제가 정확히
"지어낸 완료 기록"이었고, 그 로그를 지어내면 안 된다.

## 1. 대상 파일

`C:/Users/cs376/second-brain/Inbox/coway_session_20260831.md`

**이미 존재하는 파일이다.** 하단에 append 한다. 덮어쓰지 마라.
기존 내용(2026-08-31 논문 문서 검증 섹션)은 그대로 보존한다.

**이 파일 외에는 금고의 어떤 문서도 수정하지 마라.**
`00_코웨이_통합시스템_마스터대시보드.md`, `Works/COWAY/*`, `Works/COBIL-ONE/*` 는
오늘 status 마커 작업이 끝난 상태다. 건드리면 그 정정이 훼손된다.
→ **단, 대상 파일 하단에 append 하는 것은 당연히 해도 된다.**

## 2. 붙여넣을 내용 (이 블록 전체를 파일 끝에 그대로 추가)

```markdown

---

## 📌 [2026-09-01] 인증 우회 프로덕션 노출 대응 및 런타임 게이트 신설

### 1. 사건 요약

커밋 `cb247a2` 가 GitHub `origin/main`(Vercel Production 트래킹)에 푸시됐고,
그 안에 **관리자 인증이 클라이언트·서버 양쪽에서 제거된 코드**가 들어 있었다.

- **클라이언트**: `AdminProtected` 가 검사 없이 children 을 그대로 렌더.
  `RoleGate`(역할 랭크·승인대기·거절)와 `onAuthStateChanged` 삭제됨.
- **서버**: `DEV_MASTER_USER`(`role: "president"`) 폴백 3군데.
  토큰 없음 / `openId` 없음 / 토큰 검증 실패(catch) 모두 대표이사 권한으로 통과.

결과적으로 URL 만 알면 CRM 고객 개인정보·정산·개발자 콘솔에 접근 가능했고 서버 API 도 막지 않았다.

### 2. 🎴 4대 의사결정 카드

- **🎯 결정**: 보안 코드를 새로 쓰지 않고 `git checkout 2e1e2fd -- <2파일>` 로
  **정상 동작하던 원본을 바이트 단위로 복원**했다. 그 후 런타임 인증 게이트를 하네스에 추가했다.
- **💡 이유**: 손으로 다시 쓰면 미묘한 구멍이 생긴다. 우회는 `cb247a2` 에서 처음 들어왔고
  직전 `2e1e2fd` 는 fail-closed(토큰 없으면 `UNAUTHORIZED` throw)임을 확인했으므로
  복원 기준선이 확실했다. `2e1e2fd` 의 `trpc.ts` export 목록이 현재와 동일해
  신규 라우터(MBO/SCM/featureFlags)가 깨지지 않는 것도 사전 확인했다.
- **⚠️ 제약**: `AdminAuth.css` 171줄(에메랄드 디자인)은 정상 작업이라 복원 대상에서 제외.
  `DEV_MASTER_USER` 가 `trpc.ts` 밖에서 참조되지 않음을 확인한 뒤 제거.
- **📋 다음 확인**: 코웨이 레포에 **미커밋 소스 68개·에셋 25개**가 남아 있다.
  오늘 푸시한 것은 인증 복구와 게이트뿐이다. 이 잔여분의 커밋 여부는 별도 판단 필요.

### 3. 🔴 핵심 교훈 — 하네스가 이 사고를 통과시켰다

인증이 완전히 뚫린 상태에서 `npm run harness` 는 **12개 게이트 전건 PASS** 를 찍었다.
그중에는 `4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)` 도 있었다.

이유는 그 게이트가 **소스 텍스트 문자열 매칭**만 하기 때문이다.

    const trpcContent = fs.readFileSync(trpcPath, "utf8");
    const hasAgent = trpcContent.includes('export const agentProcedure')
                  && trpcContent.includes('role === "agent"');

우회 버전에도 이 문자열은 그대로 있었다. 추가된 것은 `DEV_MASTER_USER` 폴백인데
게이트는 그걸 보지 않는다. **"권한 매트릭스가 정의돼 있는가"만 묻고
"인증 없이 거기 도달 가능한가"는 묻지 않았다.**

### 4. 신설 게이트 — `무인증 요청 차단 (런타임 tRPC 호출)`

`customer-home/scripts/harness/02-business-guard.ts` 에 추가. 문자열이 아니라 **실제로 호출**한다.

`appRouter` 는 쓰지 않는다 — 19개 하위 라우터가 딸려오며 Firestore/Supabase 초기화가 끌려온다.
대신 `trpc.ts` 가 export 하는 프로시저로 최소 프로브 라우터를 만들어 `createCaller` 로 호출한다.

| # | 호출 | 컨텍스트 | 기대 |
| :-- | :-- | :-- | :-- |
| 1 | `open()` | 토큰 없음 | **성공** (과교정으로 공개 폼 막는 것 방지) |
| 2 | `needsUser()` | 토큰 없음 | UNAUTHORIZED |
| 3 | `agentOnly()` | 토큰 없음 | UNAUTHORIZED |
| 4 | `presidentOnly()` | 토큰 없음 | UNAUTHORIZED |
| 5 | `agentOnly()` | 토큰 없음 + **user 주입** | UNAUTHORIZED |

5번이 이번 사고의 정확한 벡터다. 컨텍스트에 유저를 끼워 넣어 토큰 검증을 건너뛴 방식이었다.

### 5. 검증 (전부 직접 실행)

**깨뜨리기 검증** — 실제 우회 버전(`cb247a2`)을 주입하고 하네스 실행:

    ❌ FAIL : 무인증 요청 차단 (런타임 tRPC 호출)
       #2 needsUser() 무인증 호출이 예외 없이 성공함; #3 agentOnly() ...;
       #4 presidentOnly() ...; #5 agentOnly(유저 주입) ...
    📊 총 13개 게이트 중 12개 통과 / 1개 실패        EXIT=1

**"12개 통과"가 핵심이다.** 기존 게이트는 전부 통과했고 새 게이트만 잡았다.

원복 후: `md5sum -c` 일치, `DEV_MASTER_USER` 0건, 하네스 **13/13 PASS**, `tsc` 0 errors.

**프로덕션 확인**: `curl /api/trpc/admin.me` (토큰 없음) → **HTTP 401 UNAUTHORIZED**.
`/admin/customers` 접속 → 관리자 로그인 화면.

### 6. 푸시 이력

| 커밋 | 내용 |
| :-- | :-- |
| `2e1e2fd` | docs/ git 추적 편입, 일회성 논문 스크립트 13개 `_archive/` 이동 |
| `cb247a2` | (사장님 푸시) 신규 기능 + **인증 우회 포함** |
| `c6af6a9` | 인증 복구 — `trpc.ts`, `AdminAuth.tsx` 2파일만 |
| `b003119` | 런타임 인증 게이트 — `02-business-guard.ts` 1파일만 |

### 7. 같은 날 병행 작업 (논문 문서 검증)

- 코웨이 `docs/02·03`: 인용 50편 **전량 가짜** → 인용부 제거 + `status: 폐기`
- 코웨이 `docs/04·05`: 인용 실존하나 **본문 불일치 16건** → `status: 부분오류`
- 코빌원 `Works/COBIL-ONE/00·06·07·마스터리스트`: `status:` 마커 신규 부착.
  특히 `06_근거출처_종합검수보고서` 는 가짜 50편을 "PASS (A+)"로 인증한 **허위 검수보고서**
- `_tools/verify-papers.mjs` 결함 5건 수정 (`--dir` 비재귀가 가장 위험 — 하위 14개 파일을
  조용히 건너뛰고 "인용 0 / 통과" 보고)
- `_tools/check-citation-relevance.py` 신설 — 본문↔인용 정합 검사.
  정밀도 80% / 재현율 36% / **커버리지 22%**.
  ⚠️ **자동 실패 게이트로 쓰지 말 것. 우선순위 도구다.**

### 8. 📋 다음 확인 (미착수)

1. 코웨이 레포 미커밋 소스 68개·에셋 25개 — 커밋 범위 판단 필요
2. 다국어 서브패스(`PLAN_MULTILINGUAL_SEO_SUBPATH.md`) — 계획 단계.
   `i18n/` 파일은 있으나 `App.tsx` 에 `:lang` 라우트 없음, `SeoHead.tsx` 미구현.
   **번역 기능은 동작하지 않는 껍데기 상태.**
3. 하네스의 나머지 문자열 게이트도 같은 맹점이 있는지 점검
```

## 3. 완료 조건

1. `Inbox/coway_session_20260831.md` 파일 **끝에** 위 블록이 추가돼 있을 것.
   기존 2026-08-31 섹션이 그대로 남아 있을 것.
2. `node "C:/Users/cs376/second-brain/_Scripts/harness.mjs"` → **8/8 PASS, Exit 0**
3. `git -C "C:/Users/cs376/second-brain" status --short` 로 **이 파일 외에 변경된 금고 문서가
   없음**을 확인하고 출력을 보고에 붙일 것. 다른 파일이 나오면 범위 이탈이다.
4. 보고에 파일 마지막 30줄(`tail -30`)을 붙일 것.
