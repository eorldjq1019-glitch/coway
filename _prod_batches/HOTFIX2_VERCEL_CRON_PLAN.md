---
intent: Vercel Hobby 플랜에서는 vercel.json crons가 있으면 배포가 안 뜬다(코빌원 선례, 2개여도 실패) — crons를 전부 제거하고 스케줄은 GitHub Actions로 옮긴다
risk: medium
owns:
  - customer-home/vercel.json
  - customer-home/server/_core/cronRoutes.ts
  - customer-home/server/cronRoutes.test.ts
  - .github/workflows/cron.yml
  - _prod_batches/HOTFIX2-VERCEL-CRON/**
verify: cd customer-home && npm run check && npx vitest run && npm run build && npm run harness
attempt: 1
prior_failure:
  - M44가 크론 5개(10분·매시 포함)를 등록했는데 Vercel Hobby는 크론 2개·하루 1회만 허용해 배포 자체가 거부된 것으로 보인다
open:
  - none
---

# HOTFIX2 — Vercel Hobby 크론 제한 대응 (2026-09-05, HOTFIX 다음 · M48 재개 전)

> M48 미커밋 파일 중 `vercel.json`·`server/_core/cronRoutes.ts`가 있다. **그 변경을 되돌리지 말고 그 위에서** 아래를 반영한 뒤, 이 두 파일과 테스트·REPORT만 경로 한정 커밋한다(`git add -- customer-home/vercel.json customer-home/server/_core/cronRoutes.ts customer-home/server/cronRoutes.test.ts .github/workflows/cron.yml _prod_batches/HOTFIX2-VERCEL-CRON`). M48의 다른 파일은 작업 트리에 그대로 둔다.

## 사실
- `customer-home/vercel.json`(bb10621) `crons` 5개: `30 18 * * *`, `*/10 * * * *`, `0 19 * * *`, `0 0 * * *`, `0 * * * *`.
- Vercel 프로젝트는 **Hobby** 플랜(사장님 스크린샷 좌측 "Hobby"). Hobby는 크론 **2개까지, 스케줄은 하루 1회**만 허용한다. 10분·매시 스케줄이 있으면 배포가 거부된다.
- 증상: push bb10621 후 8분 넘게 프로덕션이 M42 코드 그대로(`products.sceneOrders` NOT_FOUND). `npm ci`·`npm run build`(VERCEL_PROJECT_PRODUCTION_URL 폴백)는 클린 체크아웃에서 exit 0이므로 빌드 단계는 아니다.

## 할 일
1. `customer-home/vercel.json`에서 **`crons` 키를 완전히 제거**(사장님 실측: Hobby에서는 크론이 2개여도 배포가 뜨지 않는다). 주석 대신 `_prod_batches/HOTFIX2-VERCEL-CRON/REPORT.md`에 "스케줄은 GitHub Actions가 담당, Pro 전환 시 vercel.json crons로 되돌릴 수 있음"을 적는다.
2. `cronRoutes.ts`에 `/api/cron/nightly` 추가: 순서대로 `retention-purge` → `purge-envelopes` → `filter-delivery` → `run-publications` → `retry-sync`를 **한 요청에서** 실행하고 단계별 `{step, ok, count, ms}` 배열 반환. 한 단계 실패해도 다음 계속(`captureServerError`). 기존 개별 라우트 5개 유지(같은 Bearer 검사). 각 단계 `limit` 100 유지(함수 10초 제한).
3. **GitHub Actions 스케줄러** `.github/workflows/cron.yml`: `schedule` 2개 — `30 18 * * *`(KST 03:30) → `POST https://eorldjq1019-glitch-coway-4dsk.vercel.app/api/cron/nightly`, `*/10 * * * *` → `POST .../api/cron/run-publications`(GitHub는 5분 단위 허용, 무료). `Authorization: Bearer ${{ secrets.CRON_SECRET }}`, `curl --fail --max-time 60`, 실패 시 워크플로 실패로 알림. `workflow_dispatch`로 수동 실행 가능. **사장님 몫**: GitHub 저장소 → Settings → Secrets and variables → Actions → `CRON_SECRET`(Vercel과 같은 값) 등록 — REPORT 상단 굵게.
4. 예약 게시는 10분 주기 워크플로 + 관리자 화면 접속 시 자동 실행(`useRunDuePublications`) 이중.
5. 테스트 `server/cronRoutes.test.ts`: Bearer 없음 401, 틀림 401, nightly 5단계 결과 배열, 한 단계 throw 시 나머지 계속. `vercel.json`에 `crons` 키 부재를 `cssClassGuard`류 정적 테스트로 고정(`server/vercelConfig.test.ts` 대신 같은 파일에 케이스 1개).
