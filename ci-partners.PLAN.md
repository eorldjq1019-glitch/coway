# GitHub Actions CI 추가 — partners-recruiting

## 배경
customer-home용 CI 워크플로(`customer-home-ci.yml`)는 별도 작업으로 동시에
진행 중이다. **이 작업은 `.github/workflows/partners-recruiting-ci.yml` 파일
하나만 새로 만드는 것이고, `customer-home-ci.yml`은 절대 건드리지 말 것** —
같은 저장소에서 다른 프로세스가 그 파일을 동시에 작업 중이므로 충돌을 피해야
한다. 이 작업이 읽어야 할 계획 파일은 리포 루트의 `PLAN.md`가 아니라
**이 파일(`ci-partners.PLAN.md`)** 자체다.

## 작업
리포 루트에 `.github/workflows/partners-recruiting-ci.yml` 신규 생성:
- 트리거: `push`/`pull_request`, `paths: ["partners-recruiting/**"]`로 제한.
- Node.js 20 + pnpm 10 setup (`pnpm/action-setup@v4`, `actions/setup-node@v4`
  with `cache: pnpm`, `cache-dependency-path: partners-recruiting/pnpm-lock.yaml`).
- `working-directory: partners-recruiting`로 이후 스텝 전부 지정.
- 스텝: `pnpm install --frozen-lockfile` → `pnpm run check`(tsc) →
  `pnpm run test`(vitest) → `pnpm run build`.
- Firebase 자격 증명 없이도 통과하는지 확인. 특정 테스트가 실제 자격 증명을
  요구해서 실패하면 그 테스트의 기존 skip 처리 여부만 확인하고 보고할 것
  (테스트나 프로덕션 코드를 CI 맞춤으로 억지로 고치지 말 것).

## 검증
- YAML 문법 유효성 확인
- 신규 파일 1개(`partners-recruiting-ci.yml`)만 추가됐는지 `git status`로 확인,
  `customer-home-ci.yml`은 손대지 않았는지 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
