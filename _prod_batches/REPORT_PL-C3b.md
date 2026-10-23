# REPORT: PL-C3b — C3 이후 깨진 시험 3건 수정

## 1. 수정한 파일 목록 (owns 대조)
- [x] `customer-home/server/bodyLimit.test.ts` (owns 일치)
- [x] `partners-recruiting/server/bodyLimit.test.ts` (owns 일치)
- [x] `partners-recruiting/server/notFound.c3.test.ts` (owns 일치)
- [x] `_prod_batches/REPORT_PL-C3b.md` (owns 일치)

## 2. 작업 내용
1. **PL-C3b-1: 두 bodyLimit.test.ts 라우트 레이어 재배치**
   - `customer-home/server/bodyLimit.test.ts`: `/test-body-limit` 라우트 등록 직후 stack에서 pop하여 `apiNotFoundHandler` 미들웨어 바로 앞 index로 splice 이동 및 `idx > -1` 단언 추가.
   - `partners-recruiting/server/bodyLimit.test.ts`: `/test-body-limit` 라우트 등록 직후 stack에서 pop하여 `partnersApiNotFoundHandler` 미들웨어 바로 앞 index로 splice 이동 및 `idx > -1` 단언 추가.
2. **PL-C3b-2: 세컨드잡 notFound.c3.test.ts health mock 추가**
   - `partners-recruiting/server/notFound.c3.test.ts`: 파일 상단에 `vi.mock("../server/ds/health.js", () => ({ buildDsHealthHandler: () => (_req: any, res: any) => res.json({ status: "ok" }) }))` 추가하여 실제 Firestore 연결 없이 즉시 200 응답 반환.
3. **PL-C3b-3: 전체 verify 하네스 통과**
   - partners-recruiting: check, harness (11/11), test (115/115 passed), build 전부 PASS.
   - customer-home: harness (63/63) 전부 PASS.

## 3. verify 명령 실제 실행 결과 (exit code 0)
- 실행 명령:
  `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- Exit Code: `0`

### partners-recruiting 하네스 검증 결과 원문:
```text
------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 32.27초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 3.22s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.73s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.80s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.52s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.90s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 6.77s | `npm run build` |
| 7 | brand | ✅ PASS | 0.44s | `npm run check:brand` |
| 8 | test | ✅ PASS | 17.10s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.04s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.65s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.10s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### customer-home 하네스 검증 결과 원문 (끝 40줄):
```text
📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 198.07초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 미처리 항목
- 없음 (모든 할 일 완료).

## 5. 범위 밖 발견 사항
- 없음.
