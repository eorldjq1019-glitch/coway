# PROGRESS_BC_TESTS (COWAY-LEFTOVER-BC-TESTS)

- [x] 1. `server/moduleSurface.test.ts` — `expectedKeys` 에 `"isServerSecretKey"` 정렬 위치 추가 (8/8 PASS)
  - 붉음 원문: `FAIL server/moduleSurface.test.ts > M32: db.ts 모듈 서피스 무결성 검증 (moduleSurface.test.ts) > 5. admin.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)` (Received: `"isServerSecretKey"`)
  - 초록 원문: `✓ server/moduleSurface.test.ts (8 tests) 7ms` (Test Files 1 passed (1), Tests 8 passed (8))
- [x] 2. `server/pricingBulk.test.ts` — `:145` 메시지 정정 및 2-b 변형 테스트 추가 (6/6 PASS)
  - 붉음 원문: `FAIL server/pricingBulk.test.ts > M18: 가격 운영 고도화 검증 (pricingBulk.test.ts) > 2. 오류 행 거부: 존재하지 않는 제품, 잘못된 채널, 음수 요금은 거부된다` (Expected: "렌탈료는 0보다 큰 숫자", Received: "렌탈료는 0~99,999,999 원화 정수여야 합니다 (지수·소수 불가): -5000")
  - 초록 원문: `✓ server/pricingBulk.test.ts (6 tests) 8ms` (Test Files 1 passed (1), Tests 6 passed (6))
