# REPORT: PL-OPS1 운영 대시보드 숫자 오류 3건 해결

## 1. 개요 및 요약
- **기기 비율 계산 오류**: `server/db/opsDashboard.ts`에서 analytics 이벤트 건수를 그대로 반환하던 것을 `mobile` / `desktop` 합산 기준 백분율(%)로 계산하여 반환하도록 수정 (소계 100% 보장).
- **방문자 범례 오류**: `OpsDailyChart.tsx`에서 날짜별 고유 방문자 단순 합계인 `({totalVisitors})` 숫자를 제거하고, 라벨 및 truncate 안내만 유지하도록 수정.
- **유입 경로 중복 노출 및 누락 키**: `OpsChannelTable.tsx`에서 채널 코드 중복 출력 태그 `({item.channel})`를 제거하고, `ko.json`에 `"inbox.source.store": "스토어 사이트"` 번역 키 추가.

## 2. 수정한 파일 (owns 대조)
- `customer-home/server/db/opsDashboard.ts` (197줄 유지, 200줄 룰 준수)
- `customer-home/client/src/components/admin/ops/OpsDailyChart.tsx`
- `customer-home/client/src/components/admin/ops/OpsChannelTable.tsx`
- `customer-home/client/src/locales/ko.json`
- `customer-home/server/ops1.devices.test.ts` (신규 테스트)
- `customer-home/client/src/components/admin/ops/ops1.numbers.test.tsx` (신규 테스트)
- `_prod_batches/REPORT_PL-OPS1.md` (본 보고서)

## 3. 시험 결과
단일 vitest 4개 파일 결과:
```
 Test Files  4 passed (4)
      Tests  25 passed (25)
   Start at  05:43:59
   Duration  4.98s
```
- `server/ops1.devices.test.ts` (4 passed)
- `client/src/components/admin/ops/ops1.numbers.test.tsx` (3 passed)
- `server/opsDashboard.test.ts` (8 passed)
- `client/src/pages/AdminOpsDashboard.test.tsx` (10 passed)

## 4. verify (하네스) 실행 결과
명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
Exit code: `0`

하네스 끝 30줄 출력:
```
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 229.15초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
