---
intent: 코웨이는 CLAUDE.md 자체가 없어 Claude 세션이 프로젝트 규칙을 전혀 못 읽음 — 진입점 생성 + 규칙 @import 연결
risk: low
owns:
  - CLAUDE.md
  - AGENTS.md
verify: npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# Claude Code 진입점 생성 및 규칙 연결

## 배경

두 가지 문제가 있다.

1. **`CLAUDE.md`가 아예 없다.** Claude Code는 `CLAUDE.md`를 진입점으로 읽는데 이 프로젝트엔
   그 파일이 없어서, Claude 세션이 이 프로젝트 규칙을 **하나도 못 본다.**
2. `.agents/rules/`는 **Antigravity(agy) 전용** 경로다. Claude Code는 이 폴더를 읽지 않는다.
   규칙을 모듈로 분리하면서 `AGENTS.md`가 862자 포인터만 남아, 실제 내용이 Claude에게 안 보인다.

코빌원(MY-DB, COBIL-admin)은 `CLAUDE.md` → `@AGENTS.md` 구조로 되어 있다. 같은 구조로 맞춘다.

## 작업 1 — `CLAUDE.md` 신규 생성

프로젝트 루트에 아래 내용으로 만든다:

```markdown
@AGENTS.md
```

**딱 이 한 줄이면 된다.** 다른 내용을 넣지 마라 (코빌원 프로젝트들과 동일한 방식).

## 작업 2 — `AGENTS.md` 하단에 import 추가

기존 내용은 그대로 두고 **맨 아래에만** 덧붙인다.

```markdown
---

## 규칙 모듈 (Claude Code용 자동 로드)

아래는 Antigravity가 트리거 기반으로 선택 로드하는 규칙들이며,
Claude Code는 `.agents/rules/`를 직접 읽지 못하므로 여기서 import 한다.

@.agents/rules/coding-standards.md
@.agents/rules/security-architecture.md
@.agents/rules/verification-gates.md
@.agents/rules/handoff.md
```

## 확인할 것

각 `@` 경로가 실재하는 파일인지 확인하라 (이 프로젝트 `.agents/rules/`의 4개 파일).
없는 경로는 빼고 그 사실을 보고하라. **없는 파일을 가리키게 두지 마라.**

> 참고: 코웨이는 코빌원과 **별개 워크스페이스**라 코빌원의 `.agents/rules/`를 상속받지 않는다.
> 상위 경로(`../`)를 import 하려 하지 마라. 이 프로젝트 것만 연결한다.

## 하지 말 것

- `AGENTS.md`의 기존 내용을 수정하거나 삭제하지 마라. **맨 아래 추가만.**
- `.agents/rules/` 아래 파일을 수정하지 마라 (`owns` 밖).
- 프로덕션 코드, 하네스 스크립트를 건드리지 마라.
- git commit / push 금지. 새 npm 패키지 설치 금지.

## 완료 조건

1. `CLAUDE.md` 생성됨 (`@AGENTS.md` 한 줄)
2. `AGENTS.md` 하단에 import 4개 추가, 모두 실재 파일을 가리킴
3. `npm run harness` **4/4 통과, exit 0**

## 보고할 것

- 생성한 `CLAUDE.md` 내용
- 추가한 import 목록과 파일 존재 확인 결과
- `npm run harness` 결과와 exit code
