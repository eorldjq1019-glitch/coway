---
intent: COWAYHEALTH1 — 코웨이 고객 홈·파트너스가 죽어도 아무도 모른다(바깥에서 /api/health 를 부르는 곳 0). 이미 10분마다 도는 운영 크론 워크플로 끝에 health 확인 단계를 붙여, 실패하면 GitHub Actions 실패 메일이 가게 한다
risk: low
bundle: 코웨이 워크플로 한 파일 변경이고 진행 중인 코웨이 계약이 없어 묶을 곳이 없음
owns:
  - .github/workflows/cron.yml
  - PLAN.md
  - REPORT.md
owns_source: ls .github/workflows/cron.yml
verify: python -c "import yaml; d=yaml.safe_load(open('.github/workflows/cron.yml',encoding='utf-8')); s=d['jobs']['cron']['steps']; last=s[-1]; assert last['name']=='Production Health Check', last['name']; assert 'always()' in last['if'] and '*/10 * * * *' in last['if']; assert 'coway.cowaygoodlife.kr/api/health' in last['run'] and 'good.cowaygoodlife.kr/api/health' in last['run']; assert len(s)==7, len(s); print('PASS cron.yml')"
attempt: 1
tests_checked: 클로드가 git grep 으로 확인 — cron.yml 원문을 읽는 시험 0건(plan-lint 가 찾은 24개는 cron 이름만 같은 서버 시험)
open:
  - none
---

포그라운드로만 실행. 하위 에이전트 금지. BOM 없이, 줄 끝은 원래 파일과 같게. 이 레인(`A:/lanes/cowayhealth`, 코웨이 저장소 worktree)에서만 일한다. push 금지.

## 확정 사실 (클로드가 11-19 직접 확인)
- `curl https://coway.cowaygoodlife.kr/api/health` → 200 `{"ok":true,"service":"rental-home-experience",…}` (고객 홈)
- `curl https://good.cowaygoodlife.kr/api/health` → 200 `{"status":"ok",…}` (파트너스)
- 두 health 주소는 인증 없는 공개 주소다. 새 단계는 저장소 비밀값을 하나도 쓰지 않는다.
- `.github/workflows/cron.yml` 은 92줄, job `cron` 의 단계는 지금 6개다. 10분 일정 `'*/10 * * * *'`(8줄)에 예약 발행(53줄)·failover(61줄) 단계가 묶여 있다.
- 새 job 을 따로 만들지 않는 이유: 10분마다 도는 job 이 하나 더 생기면 Actions 사용 시간이 두 배가 된다. 그래서 같은 job 의 **마지막 단계**로 붙이고 `always()` 로 앞 단계 실패와 상관없이 돌게 한다.

## 할 일 1 — 단계 추가
`cron.yml` 맨 끝(마지막 단계 `Trigger Official Prices Cron` 뒤)에 아래 단계를 같은 들여쓰기(6칸 `- name:`)로 덧붙인다. 다른 줄은 한 글자도 바꾸지 마라.
```yaml
      - name: Production Health Check
        if: always() && github.event_name == 'schedule' && github.event.schedule == '*/10 * * * *'
        run: |
          fail=0
          for url in https://coway.cowaygoodlife.kr/api/health https://good.cowaygoodlife.kr/api/health; do
            if curl --fail --max-time 15 -sS -o /dev/null "$url" || { sleep 20; curl --fail --max-time 15 -sS -o /dev/null "$url"; }; then
              echo "OK $url"
            else
              echo "::error::health check failed: $url"
              fail=1
            fi
          done
          exit $fail
```

## 할 일 2 — 확인·보고·커밋
- verify 를 포그라운드로 돌려 `PASS cron.yml` 줄을 REPORT.md 에 붙인다.
- REPORT.md(새로 만듦): 더한 줄 범위, 다른 단계 변경 0건(`git diff --stat` 출력 붙임).
- 커밋: `git add .github/workflows/cron.yml PLAN.md REPORT.md` 후 `git commit -m "COWAYHEALTH1: 운영 크론 끝에 고객홈·파트너스 health 확인 단계"`. push 금지.
- 금지: 기존 단계·일정·저장소 비밀값 참조 변경, 새 job 추가, `continue-on-error` 추가(실패 메일이 안 가게 된다).
