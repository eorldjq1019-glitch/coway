# REPORT PL-B2b (attempt 2)

## 항목별 판정
| 항목 | 커밋 | 판정 |
|---|---|---|
| 1 지점 쿼리화 (crm.ts·adminOps.ts, crmList.branch.test.ts) | dcc0120 (직전 시도) | 완료 |
| 2 지표 count (metricsCounts.ts·metrics.ts) | a82cbc8 | 완료 — 5개 metrics 시험 30/30 PASS. 시험 갱신: metrics.test.ts 목에 count() 추가·호출 수 +4 단위, metrics.cache.test.ts 105·121 → 4 |
| 3 개요 truncated 안내 | a2d87eb | 완료 — AdminOverview.test.tsx 5/5 (수정 전 truncated true 시험 FAIL → PASS), 8개 언어 실번역 |

FAIL→PASS: item3 `truncated true 면 안내 문구를 보인다` 수정 전 TestingLibraryElementError → 수정 후 PASS.

## verify
- `npx tsc --noEmit -p .` exit 0
- `HARNESS_SKIP_FACTS=1 npm run harness` **exit 1** (미통과)
- max-lines 200 (5개 파일) exit 0
- 하네스 FAIL 2건 (전체 vitest 913 파일 중 1건 실패):
  1. `ds-public-writes` — `docs/design/dual-store/public-writes.json` 이 `server/db/crm.ts:123:add` 로 기록, 실제는 `:124` (crm.ts where 1줄 추가로 줄 이동). **owns 밖 파일이라 수정 안 함.** 조치: 해당 json 의 crm.ts:123 → 124 갱신 (consultationPortal.reissueLink·reschedule·consultations.create 등 4곳).
  2. `check-admin-help` — `/overview`(AdminOverview.tsx 변경, 이번 작업) 외 `/inbox`·`/pricing-rules` 도 해시 불일치(이번 작업 무관, 선행 변경). owns 밖(도움말 데이터). 조치: `node scripts/admin-help-hash.mjs /overview` 등으로 sourceHash·reviewedAt 갱신 — 화면 확인 후.

## 못 한 항목
- 하네스 exit 0 (위 2건이 owns 밖 파일 수정 필요) — 클로드가 owns 확장 또는 별도 처리 필요.

## 범위 밖 발견
- /inbox·/pricing-rules 도움말 해시 불일치는 PL-W1D 등 선행 작업 유래.
- 사장님 판단: `countIncludesHidden` 는 응답에만 추가, 화면 변경 없음.
