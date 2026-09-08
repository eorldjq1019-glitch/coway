---
intent: 2026-09-09 사장님 승인으로 검수 완료된 25개 커밋을 origin/main에 push 한다
risk: high
owns:
  - (없음 — 코드 수정 금지. git push 만 실행한다)
verify: git fetch origin main && git rev-parse origin/main
attempt: 1
open:
  - none
---

# N2 — origin/main push

## 승인 정보

- **승인 시각**: 2026-09-09, 사장님 지시("다끝나면 안티시켜서 푸시해")
- **범위**: 코웨이 정리 배치 11건(CL-A1 ~ CL-D2) + 게이트·플랜 문서
- **푸시 대상 HEAD**: `bd3520ee9ecca1be86d505b64c17641f49dbc074`
- **origin/main 대비**: 25 커밋 앞섬

## 클로드가 이미 확인한 선행 조건 (재확인 불필요)

클린 워크트리(`C:/tmp/cw-verify`, HEAD `ce95b98`)에서 실측:

| 항목 | 결과 |
|---|---|
| customer-home `tsc --noEmit` | 0 errors |
| customer-home `npm run build` | exit 0 |
| customer-home `npm run harness` | **32/32 PASS** |
| partners `tsc --noEmit` | 0 errors |
| partners `npm run build` | exit 0 |
| partners `vitest` | 47 파일 통과 |
| `git status` | 미커밋 0건 |

## 할 일 — 이것만 한다

1. `cd C:/Users/cs376/안티그래비티/코웨이`
2. **HEAD가 `bd3520ee9ecca1be86d505b64c17641f49dbc074` 인지 먼저 확인한다.**
   ```
   git rev-parse HEAD
   ```
   **다르면 push 하지 말고 즉시 중단하고 보고하라.**
   (그 사이 누군가 커밋을 쌓았다면 검수되지 않은 코드가 섞여 올라간다.
    2026-09-05에 실제로 그 사고가 있었다.)
3. 일치하면 push 한다:
   ```
   git push origin main
   ```
4. 결과를 대조한다:
   ```
   git fetch origin main
   git rev-parse origin/main
   ```
   `origin/main` 이 `bd3520ee9ecca1be86d505b64c17641f49dbc074` 과 **같아야** 한다.
   다르면 실패로 보고하라.

## 하지 마라 / 단, 이건 해도 된다

- **하지 마라**: `--force` / `-f` / `rebase` / `reset`. 어떤 형태의 강제 푸시도 금지.
- **하지 마라**: 코드·설정 파일 수정. 이 배치는 **push 실행만** 한다.
- **하지 마라**: 새 커밋 생성. `git commit` 을 실행하지 마라.
- **하지 마라**: `main` 외 다른 브랜치로 push.
- **하지 마라**: 시크릿 값(토큰·키)을 출력하거나 로그에 남기는 것.
  원격 URL에 토큰이 박혀 있으므로 `git remote -v` 출력을 그대로 붙이지 마라.
- **단, 해도 된다**: `git fetch` / `git rev-parse` / `git log --oneline` 같은 읽기 명령.
- **단, 해도 된다**: push 가 네트워크 오류로 실패하면 **같은 명령을 1회만** 재시도.

## REPORT 에 반드시 포함할 것

1. `git rev-parse HEAD` 출력 (push 전)
2. `git push origin main` 출력 원문 (토큰 제외)
3. `git rev-parse origin/main` 출력 (push 후)
4. 2번의 해시와 3번의 해시가 일치하는지 판정
