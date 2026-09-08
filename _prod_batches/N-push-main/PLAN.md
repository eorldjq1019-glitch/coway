---
intent: 사장님 승인("끝나면 안티 시켜서 푸시해")에 따라 로컬 main의 검증 완료 커밋 17개(G1~G10, G1b)를 origin/main으로 push해 Vercel 프로덕션 배포를 트리거한다
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/_prod_batches/N-push-main/PUSH_REPORT.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && git fetch -q origin && test "$(git rev-parse origin/main)" = "$(git rev-parse HEAD)" && echo "origin/main == HEAD"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# N — origin/main push (배포 트리거)

## 할 일 (이것만)
1. `cd C:/Users/cs376/안티그래비티/코웨이` 에서 `git branch --show-current`가 `main`인지, `git status --short`에 **커밋되지 않은 변경은 커밋하지 말고 그대로 둔다**(실사 씬 배선 파일 등은 별도 작업).
2. `git log --oneline origin/main..main`으로 push 대상 커밋 목록을 `PUSH_REPORT.md`에 적는다.
3. `git push origin main` 실행. 출력 전문을 `PUSH_REPORT.md`에 붙인다. 실패하면(거부·인증) 원인만 적고 **재시도·force push·rebase 금지**.
4. `git fetch origin && git rev-parse origin/main HEAD` 두 값이 같음을 `PUSH_REPORT.md`에 기록.

## 하지 말 것
- 코드·문서 수정 금지. `git add`·`git commit`·`--force`·브랜치 생성 금지. 다른 저장소 push 금지. 토큰·URL의 자격증명 부분을 보고서에 적지 말 것(`https://***@github.com/...`로 마스킹).

## 보고
`PUSH_REPORT.md` 내용 그대로
