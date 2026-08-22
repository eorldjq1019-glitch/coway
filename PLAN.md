# GitHub Actions CI 추가 — customer-home

## 배경
지금은 push/PR 시 자동 검증이 전혀 없고, tsc/build/vitest를 사람이 수동으로
로컬에서 돌린 뒤에만 배포가 안전하다고 확인하는 구조다. customer-home용 CI
워크플로를 신규 추가한다. **이 작업은 `.github/workflows/customer-home-ci.yml`
파일 하나만 새로 만드는 것이고, 다른 파일은 절대 건드리지 말 것** — 같은
저장소에서 partners-recruiting용 CI 워크플로도 동시에 별도 작업으로 진행 중이므로
파일 충돌을 피해야 한다.

## 작업
리포 루트에 `.github/workflows/customer-home-ci.yml` 신규 생성:
- 트리거: `push`/`pull_request`, `paths: ["customer-home/**"]`로 제한(이 앱 변경시에만 실행).
- Node.js 20 + pnpm 10 setup (`pnpm/action-setup@v4`, `actions/setup-node@v4`
  with `cache: pnpm`, `cache-dependency-path: customer-home/pnpm-lock.yaml`).
- `working-directory: customer-home`로 이후 스텝 전부 지정.
- 스텝: `pnpm install --frozen-lockfile` → `pnpm run check`(tsc) →
  `pnpm run test`(vitest) → `pnpm run build`.
- 시크릿(예: `FIREBASE_SERVICE_ACCOUNT_JSON`)이 없어도 tsc/build/vitest가
  통과하는지 먼저 확인할 것 — 만약 특정 테스트가 실제 Firebase 자격 증명을
  요구해서 CI에서 실패한다면(로컬에서는 .env로 우회했을 수 있음), 그 테스트들이
  이미 `describe.skip`/조건부 skip 처리돼 있는지 확인하고, 안 돼 있으면 새
  기능을 추가하지 말고 **기존 테스트 파일의 skip 조건을 건드리지 말고 보고만 할 것**
  (프로덕션 코드나 테스트를 CI에 맞춰 억지로 고치지 말 것).

## 검증
- YAML 문법 유효성 확인 (들여쓰기, 키 중복 없음)
- 신규 파일 1개만 추가됐는지 `git status`로 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
