# 🎯 [100점 마스터 검증 하네스] 구축 계획 (/1)

## 1. 개요 & 3계층 하네스 구조
- 1계층: 정적 무결성 가드 (200줄 전수 검사, esbuild 서버 번들, tRPC 라우터 바인딩, Anti-!)
- 2계층: 비즈니스 산식 & 보안 가드 (3.3% 세무 원천징수, 4-Tier RBAC, PIPA 마스킹)
- 3계층: E2E 라이프사이클 시뮬레이터 (전화인입-상담-락-통화-목표, 30일 쿠키 귀속, 팀장 강제해제)
- 마스터 러너 (customer-home/scripts/harness.mjs): 100점 만점 점수표 출력 및 자동 차단.
- 전 파일 200줄 이하 엄격 준수, TypeScript Strict 0-Error.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/scripts/harness/01-static-guard.mjs`
- Leaf 2: `customer-home/scripts/harness/02-business-guard.mjs`
- Leaf 3: `customer-home/scripts/harness/03-lifecycle-simulation.mjs`
- Leaf 4: `customer-home/scripts/harness.mjs` & `customer-home/package.json`

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- node scripts/harness.mjs 실행하여 [100 / 100점] ALL PASS 확인
- origin/main 배포 푸시 및 세컨드브레인 V4 Append
