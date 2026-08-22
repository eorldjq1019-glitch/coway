# CI에 npm audit 보안 게이트 추가 — partners-recruiting

## 배경
`.github/workflows/partners-recruiting-ci.yml`(이미 존재)에 의존성 취약점 감사
스텝을 추가한다. **이 파일만 건드리고 `customer-home-ci.yml`은 절대 건드리지
말 것** — 동시에 다른 프로세스가 그 파일을 작업 중이다. 이 작업이 읽어야 할
계획 파일은 `PLAN.md`가 아니라 **이 파일(`ci-partners-audit.PLAN.md`)** 자체다.

## 작업
`.github/workflows/partners-recruiting-ci.yml`의 `pnpm install --frozen-lockfile`
스텝 다음에 `pnpm audit --audit-level=high` 스텝 추가.
`continue-on-error: true`로 설정(빌드를 막지 않되 결과는 요약에 표시).

## 검증
- YAML 문법 유효
- `git status`로 이 파일 하나만 수정됐는지 확인
- 커밋(푸시는 하지 말 것)
