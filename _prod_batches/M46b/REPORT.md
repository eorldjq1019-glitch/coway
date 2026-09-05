# M46b 검증 보고서

- 배치 ID: M46b
- 완료 조건:
  1. `node customer-home/scripts/check-artifacts.mjs M46b`: PASS
  2. `npm run harness`: 21/21 게이트 PASS
  3. `partnerPortal.ts` 내 인메모리 Map 제거 및 `db/rateGuard.ts`(`checkRateGuardLimit`) 교체 완료 (5회 초과 차단 테스트 통과)
  4. `PortalPenaltyCalculator.tsx` 내 임의 10% 폴백 산식 제거 및 `penaltyAt` 없을 때 안내 문구 처리
  5. `server/db`, `server/routers` 내 `isTest()` 전수 제거 완료 (`grep -rn "isTest()"` 0건)
  6. `portalMessages.ts` 내 `sender`, `senderName` 입력 필드 제거 및 클라이언트 호출부 정리
  7. `@hookform/resolvers` 제거 및 `package-lock.json` 갱신 (사용처 0건)
  8. `server/silentCatchGuard.test.ts` 신설 및 무음 catch 0건 통과
  9. `ShowroomHeader.tsx` 법적 링크 텍스트를 info 아이콘 버튼 1개로 축약 및 푸터 스크롤 연동
