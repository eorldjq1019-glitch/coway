# CI에 npm audit 보안 게이트 추가 — customer-home

## 배경
`.github/workflows/customer-home-ci.yml`(이미 존재, tsc+test+build만 실행)에
의존성 취약점 감사 스텝을 추가한다. **이 작업은 `customer-home-ci.yml` 파일만
건드리고, `partners-recruiting-ci.yml`은 절대 건드리지 말 것** — 동시에 다른
프로세스가 그 파일을 작업 중이다.

## 작업
`.github/workflows/customer-home-ci.yml`의 `pnpm install --frozen-lockfile` 스텝
다음에 `pnpm audit --audit-level=high` 스텝 추가. `continue-on-error: true`로
설정할 것(당장 `xlsx` 패키지에 알려진 high severity 취약점이 있고 패치가 없어서
빌드를 막으면 안 됨 — export 전용 사용이라 실제 위험은 낮다고 이미 검토 완료).
대신 이 스텝의 결과가 GitHub Actions 요약에 보이도록 해서, 사람이 주기적으로
확인할 수 있게만 한다.

## 검증
- YAML 문법 유효
- `git status`로 이 파일 하나만 수정됐는지 확인
- 커밋(푸시는 하지 말 것)
