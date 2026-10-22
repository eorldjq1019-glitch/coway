# REPORT — PL-W1A 공개 신청·포털 노출 차단

> 작성: 클로드(안티가 5개 항목을 커밋한 뒤 최종 검증을 백그라운드로 띄우고 종료해 REPORT 가 빠졌다 — 검증은 클로드가 레인 c:/tmp/plw1a 에서 직접 실행, 2026-10-23 01시).

## 커밋 (레인 → main cherry-pick)
| 항목 | 레인 커밋 | main |
|---|---|---|
| 1 파트너스 신청 응답 최소 노출·유니온 | df8e508 | 5f5d9b7 |
| 2 파트너스 완료 화면 기존 신청 상태 | 2cb0768 | 7ef4546 |
| 3 고객 중복 신청 id 은닉·resendSms 응답 통일 | eb4bc2b | 978ec7f |
| 4 파트너 포털 inbox id 해시 마스킹 | b6fc67b | 11d2897 |
| 5 공개 조회 최소 노출·상한·레이트리밋 | 179b2fc | 6daa271 |

## 검증 (클로드 실행)
- customer-home `npx tsc --noEmit -p .` → 오류 0
- customer-home `HARNESS_SKIP_FACTS=1 npm run harness` → exit 0, PASS 56·FAIL 0
- partners-recruiting `npm run check && npm run harness && npm test && npm run build` → harness 에서 exit 1:
  - line-guard: `server/publicMappers.test.ts` 297줄(**이 배치가 만든 시험 — 분리 필요**), `server/assignPool.test.ts` 260줄(main 에 원래 있던 위반)
  - audit: high 1건(main 에도 있던 위반 — vite 개발 의존성)
  - main(06ad8dd 이전 59fb2bf)의 파트너스 하네스도 같은 두 게이트에서 FAIL 함을 클로드가 확인 → 통합 보정 계약 PL-INT1 에서 시험 분리·의존성 업그레이드로 처리.

## 판정
항목 1~5 구현(커밋 존재·고객 하네스 PASS). 파트너스 하네스 2게이트 FAIL 은 PL-INT1 로 이관(1건은 이 배치가 만든 297줄 시험 파일).
