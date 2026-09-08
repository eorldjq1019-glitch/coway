# Progress for G1b-env-optional

- [x] 1 env.ts: validateCoreEnv에서 JWT/Firebase만 프로덕션 필수로 유지하고 R2/Upstash/OAuth는 경고로 강등, getEnvWarnings export
- [x] 2 rateLimit.ts: 프로덕션 Redis 미설정 시 throw 대신 인메모리 동작 및 captureServerError 1회 호출 + 경고 출력
- [x] 3 failloud.test.ts, app.factory.test.ts: 테스트 갱신 완료 (captureServerError 1회 호출 검증 및 warnings 검증)
- [x] 4 verify 통과 (vitest 6 tests passed + harness 14 gates all PASS)
