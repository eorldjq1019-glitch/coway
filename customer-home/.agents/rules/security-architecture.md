---
trigger: glob
globs:
  - "server/**"
  - "api/**"
  - "db/**"
---

# 핵심 보안 & 아키텍처 규격

1. **카탈로그 DB 단일 진실 공급원 (Single Source of Truth)**
   - 제품, 렌탈 요금, 마커 좌표, 노출 여부는 Drizzle ORM DB(`products`, `productRentalPlans`, `productPositions`)를 통해서만 관리하며, 브라우저 localStorage에 의존하지 않습니다.
   - 관리자가 수정 시 `products.upsert` tRPC mutation을 통해 실시간 DB 저장 및 전체 고객 뷰 동기화.

2. **상담 신청 멱등성 및 PII 보호**
   - 상담 신청 시 `requestId` 기반 중복 클릭 방지.
   - 고객 포털(`/my-consultation/:token`) 응답 시 내부 CRM 필드(`operatorNote`, `assigneeId` 등) 누출 차단 (화이트리스트 필터링 필수).

3. **Fail-Fast 시크릿 & 레이트리밋**
   - `server/_core/env.ts`: `JWT_SECRET` 32자 미만 시 프로덕션 기동 즉시 차단.
   - `trust proxy` 설정 유지 및 IP/세션별 레이트리밋 적용.

4. **WORM 감사 로그**
   - 제품/요금 수정 및 고객 상담 정보 변경 시 `audit_logs` 테이블에 전건 기록.
