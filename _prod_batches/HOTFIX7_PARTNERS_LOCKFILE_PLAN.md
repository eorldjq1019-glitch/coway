---
intent: 파트너스 Vercel 배포가 f58ab1a 이후 전부 실패한 실제 원인(사장님 로그 2026-09-06 07:23) — `pnpm-lock.yaml` + `packageManager: pnpm@10.4.1`이 남아 있어 Vercel이 pnpm frozen-lockfile로 설치하는데, PE2 이후 의존성은 npm(package-lock.json)으로만 추가돼 pnpm 락이 구버전 → ERR_PNPM_OUTDATED_LOCKFILE. customer-home처럼 npm 단일화한다
risk: low
owns:
  - partners-recruiting/pnpm-lock.yaml
  - partners-recruiting/package.json
  - partners-recruiting/package-lock.json
  - partners-recruiting/server/vercelConfig.test.ts
  - partners-recruiting/OPERATIONS.md
  - _prod_batches/HOTFIX7/**
verify: cd partners-recruiting && npm ci --ignore-scripts --dry-run && npm run check && npm test && cd ../customer-home && node scripts/check-artifacts.mjs HOTFIX7
attempt: 1
prior_failure:
  - HOTFIX6는 prebuild 경로 문제를 고쳤지만 진짜 원인(락파일 불일치)은 Vercel 로그를 보기 전까지 알 수 없었다. 로컬 재현이 npm 기반이라 pnpm 경로를 타지 않았다
open:
  - none
---

# HOTFIX7 — 파트너스 패키지 매니저 npm 단일화 (단일 커밋 `HOTFIX7: partners pnpm 락 제거·npm 단일화(배포 실패 원인)`)

## 할 일
1. `partners-recruiting/pnpm-lock.yaml` 삭제, `package.json`의 `packageManager` 필드 삭제. `package-lock.json`이 `package.json`과 정합인지 `npm ci --ignore-scripts --dry-run` exit 0으로 확인(불일치면 `npm install --package-lock-only`로 갱신).
2. `server/vercelConfig.test.ts`에 케이스 추가: 폴더에 락파일이 **정확히 1개(package-lock.json)**, `package.json`에 `packageManager` 없음. 되돌리면(pnpm-lock 복원) 실패.
3. `OPERATIONS.md`에 "패키지 매니저는 npm 단일. pnpm-lock.yaml을 다시 만들지 말 것(Vercel이 pnpm frozen-lockfile로 전환해 배포가 깨진다)" 1줄.
