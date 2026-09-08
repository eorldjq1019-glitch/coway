---
intent: Vercel 빌드 실패 원인 제거 — vercel.json `functions`에 존재하지 않는 `api/cron/aggregate-daily.ts` 패턴(M48 ca30f45)이 있어 "doesn't match any Serverless Functions" 오류로 5443265 프로덕션 배포가 5초 만에 실패했다(사장님 Vercel 로그 스크린샷 2026-09-06 01:12)
risk: low
owns:
  - customer-home/vercel.json
  - customer-home/server/vercelConfig.test.ts
  - _prod_batches/HOTFIX3/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX3 && npx vitest run server/vercelConfig.test.ts && npm run build
attempt: 1
prior_failure:
  - M48이 실제 API 파일이 하나(`api/index.ts`, 모든 /api/*는 rewrite로 여기로 감)뿐인데 개별 함수 경로를 functions에 추가했다. 로컬 build는 vercel.json을 검증하지 않아 통과했다
open:
  - none
---

# HOTFIX3 — vercel.json 미존재 함수 패턴 제거

## 할 일
1. `customer-home/vercel.json` `functions`에서 `"api/cron/aggregate-daily.ts"` 항목 삭제. `"api/**/*.ts"` 항목만 유지. crons 키는 절대 추가하지 않는다(Hobby).
2. 테스트 `server/vercelConfig.test.ts`(기존 파일이 있으면 케이스 추가): `functions`의 모든 키를 `fast-glob`/수동 glob으로 `customer-home/api/**`와 대조해 **매칭되는 파일이 1개 이상**인지 단언(패턴 `api/**/*.ts`는 `api/index.ts`에 매칭). `crons` 키 부재 단언 유지. 되돌리면(항목 복원) 실패하는 출력 REPORT 첨부.
3. 커밋 제목 `HOTFIX3: vercel.json 미존재 함수 패턴 제거(배포 실패 원인)`. push 금지. REPORT에 `npm run build` 마지막 3줄.
