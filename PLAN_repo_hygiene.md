---
intent: 지식문서 docs/ 를 버전관리에 넣고, _tools 를 재발명한 논문 스크립트를 아카이브한다
risk: medium
owns:
  - .gitignore
  - docs/**
  - scripts/**
  - _archive/**
verify: git status --short docs/ scripts/
attempt: 1
prior_failure: []
open:
  - none
---

# 코웨이 레포 정리 (docs 추적 + 논문 스크립트 아카이브)

## ⛔ 범위 경고 — 먼저 읽을 것

이 레포에는 **커밋되지 않은 소스코드 68개, 에셋 25개, 수정된 추적 파일 34개**가 있다
(마지막 커밋 `d917e20`, 2026-08-29 01:06 이후 이틀치 작업).

**그것들은 이 PLAN 의 대상이 아니다. 절대 건드리지 마라.**
`customer-home/` 이하는 **한 파일도** 스테이징하거나 커밋하지 마라. 별도 판단이 진행 중이다.

`git add .` / `git add -A` / `git commit -a` **금지.** 반드시 경로를 명시해서 스테이징하라.
→ **단, `git add docs/ scripts/ .gitignore _archive/` 처럼 경로를 못 박아 스테이징하는 것은 해도 된다.**

**`git push` 금지.** 이 레포는 push 하면 Vercel Production 이 바뀐다. 커밋까지만 한다.

## 배경

- `docs/` — 논문 리서치 지식문서 5개(약 270KB)가 **git 미추적**이다. 오늘 이 문서들에
  `status:` 정정 마커를 달았는데, 그 정정 이력이 버전관리에 남지 않는다. 되돌릴 수도, 누가 언제
  무엇을 고쳤는지 확인할 수도 없다.
- `scripts/` — 논문 수집·검증 파이썬 11개(약 228KB)가 `_tools/verify-papers.mjs` 와
  `_tools/paper-pipeline.py` 를 재발명한 것이다. **어디에서도 참조되지 않는다**(grep 확인 완료).
  일회성 생성기라 남겨두면 다음 사람이 어느 게 정본인지 헷갈린다.

## 할 일

### 1) `.gitignore` 에 `__pycache__/` 추가

`scripts/__pycache__/` 가 미추적으로 잡힌다. 기존 항목 아래에 한 줄 추가한다.

### 2) 논문 스크립트를 아카이브로 **이동** (삭제 아님)

`_archive/paper-scripts-20260831/` 을 만들고 아래 **11개 파일과 1개 폴더**를 옮긴다.

```
scripts/build_auto_verified_papers.py
scripts/build_coway_papers.py
scripts/build_web_verified_papers.py
scripts/build_with_cache.py
scripts/generate_full_papers.py
scripts/live_audit_50_papers.py
scripts/live_audit_web_14_papers.py
scripts/live_verification_results.json
scripts/paper_matcher.py
scripts/paper_validator.py
scripts/resolve_exact_titles.py
scripts/sync_obsidian_v4.py
scripts/sync_obsidian_web_v4.py
scripts/__pycache__/          ← 이동 말고 삭제
```

> **🚨 `scripts/mirror-root-dist.cjs` 는 절대 옮기지 마라.**
> 루트 `package.json` 의 `build` 스크립트가 `node ../scripts/mirror-root-dist.cjs` 로 실제 호출한다.
> 옮기면 **빌드가 깨지고 배포가 실패한다.** `scripts/` 에는 이 파일만 남아야 한다.

**삭제가 아니라 이동이다.** "상위에 있겠지" 하고 지웠다가 규칙을 유실한 전례가 있다.

`_archive/paper-scripts-20260831/README.md` 를 함께 작성한다. 내용:

- 무엇을 왜 아카이브했는가 — 일회성 생성기이며 참조 0건
- **대체재 명시**: 인용 실존 검증은 `_tools/verify-papers.mjs`,
  논문 수집은 `_tools/paper-pipeline.py` 와 `_tools/COBIL_Paper_Studio/`
- **이 스크립트들이 만든 문서는 신뢰할 수 없다**는 사실:
  `docs/02`·`docs/03` 은 인용 50편이 전량 가짜로 확인되어 인용부를 제거했고,
  `docs/04`·`docs/05` 는 인용은 실존하나 본문과 불일치하는 사례가 확인되어
  `status: 부분오류` 마커가 붙어 있다.
- `live_verification_results.json` 은 당시 검증 로그이므로 증거로 보존한다는 점

### 3) `docs/` 를 git 추적으로 편입

`git add docs/` 로 5개 md 파일을 스테이징한다.

### 4) 커밋 (push 금지)

경로를 명시해 스테이징하고 커밋한다.

```
git add docs/ scripts/ _archive/ .gitignore
git commit -m "chore(docs): track research docs in git and archive one-off paper scripts"
```

커밋 메시지 끝에 아래 한 줄을 넣는다:

```
Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

## 완료 조건

1. `git status --short docs/ scripts/` → **출력 없음** (둘 다 추적·정리 완료)
2. `git show --stat HEAD` → 변경 파일에 **`customer-home/` 경로가 단 한 건도 없어야 한다.**
   하나라도 있으면 범위 이탈이므로 실패다.
3. `ls scripts/` → **`mirror-root-dist.cjs` 하나만** 남아 있을 것
4. `node -e "console.log(require('./package.json').scripts.build)"` 로 build 스크립트를 출력하고,
   거기 적힌 `mirror-root-dist.cjs` 경로가 실제로 존재하는지 `ls` 로 확인할 것
5. `git log --oneline -1` 로 커밋이 생겼는지 확인. **`git push` 는 실행하지 마라.**
6. 보고에 위 1~5 의 실제 출력을 붙일 것.
