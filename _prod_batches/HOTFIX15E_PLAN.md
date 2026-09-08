---
intent: 15-D 검수 잔여 — 주민번호 xlsx 다운로드 엔드포인트가 `x-test-role: president` 헤더만으로 인증을 건너뛴다(프로덕션 코드에 테스트용 우회). 파트너스 public.config의 cmsStatus가 CMS 읽기 실패를 "미설정"으로 위장(.catch(() => []))
risk: high
owns:
  - customer-home/server/_core/cronRoutes.ts
  - customer-home/server/cronRoutes.test.ts
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/**/*.test.ts
  - _prod_batches/HOTFIX15-E/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX15-E && npx vitest run server/cronRoutes.test.ts && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build
attempt: 1
prior_failure:
  - 15-D가 테스트 편의를 위해 `x-test-role` 헤더 우회를 프로덕션 핸들러에 넣었다. 테스트는 인증 함수를 vi.mock으로 대체해야 하며 런타임 우회 경로는 어떤 형태(헤더·env·쿼리)로도 금지
open:
  - none
---

# HOTFIX15-E (2026-09-07)
1. `cronRoutes.ts` `/api/hq-report/:token`: `x-test-role` 분기 **삭제**. 항상 `resolveFirebaseUser(req)` → president/super_admin만. 테스트는 `vi.mock("./_core/firebaseAuth.js")`(또는 실제 모듈 경로)로 사용자 주입. 추가 테스트: 헤더 `x-test-role: president`만 보내고 인증 없음 → 403. 다운로드 성공 시 감사로그(`intake.hq_report_download`, 사용자 id, 토큰 접두 8자)도 기록되는지 확인, 없으면 추가.
2. `partners-recruiting/server/routers.ts` cmsStatus: `.catch(() => [])` 3개 삭제. 읽기 실패 시 해당 필드는 `null`(=확인 불가)로, `cmsStatus.error: true`를 함께 반환하고 `captureServerError`(있으면) 호출. 고객앱 관리자 배지는 `null`이면 "확인 불가"로 표시(고객앱 파일은 owns 밖이므로 서버 응답 계약만 바꾸고 REPORT에 표시 로직 변경 필요 여부를 적는다).
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 테스트 삭제·약화 금지. 커밋 1개 `HOTFIX15-E: 본사 보고서 다운로드 헤더 우회 삭제, cmsStatus 오류 위장 제거`. REPORT 원문(403 출력 포함).
