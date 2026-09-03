---
trigger: always_on
description: "빌드, 테스트, 타입 체크, 검증 게이트 확인 또는 작업 완료 검증 시 적용"
---

# 검증 게이트 (Verify-Don't-Trust)

- `npm run harness`(= `scripts/harness.mjs`) exit 0이 완료 조건. 하네스 PASS는 설계·설정 결함을 잡지 못하므로 보안·설정 변경은 클로드 검수 필수.
- 작업 완료 전 아래 명령어를 직접 실행하여 100% 통과 검증:
  - `npm.cmd run check` (TypeScript 0 Errors)
  - `npm.cmd run test` (Vitest 100% Pass)
  - `npm.cmd run build` (Vite + esbuild 빌드 성공)
