---
trigger: always_on
---

# 핵심 보안 & 아키텍처 규격

1. **데이터베이스 단일 진실 공급원 (Single Source of Truth)**
   - 카탈로그·상담·사용자·감사로그의 진실원은 **Firestore**(서버 `firebase-admin` 경유, 클라이언트 직접 접근 금지 — `firestore.rules` 전면 차단). 주요 컬렉션: 카탈로그(`products`, `productRentalPlans`, `productPositions`), 상담(`consultationRequests`), 사용자(`users`), 감사로그(`auditLogs`). 브라우저 localStorage에 의존하지 않습니다.
   - **Supabase**는 상담 리드 이중 동기화·분석용 보조 저장소이며 실패해도 상담 생성은 성공하고 `sync_failures`에 기록.
   - **Cloudflare R2**는 업로드 자산 저장소이며 프로덕션에서 미설정이면 기동 실패.
   - 관리자가 수정 시 `products.upsert` tRPC mutation을 통해 실시간 DB 저장 및 전체 고객 뷰 동기화.

2. **상담 신청 멱등성 및 PII 보호**
   - 상담 신청 시 `requestId` 기반 중복 클릭 방지.
   - 고객 포털(`/my-consultation/:token`) 응답 시 내부 CRM 필드(`operatorNote`, `assigneeId` 등) 누출 차단 (화이트리스트 필터링 필수).

3. **Fail-Fast 시크릿 & 레이트리밋**
   - `server/_core/env.ts`: `JWT_SECRET` 32자 미만 시 프로덕션 기동 즉시 차단.
   - `trust proxy` 설정 유지 및 IP/세션별 레이트리밋 적용.

4. **WORM 감사 로그**
   - 제품/요금 수정 및 고객 상담 정보 변경 시 `auditLogs` 컬렉션에 전건 기록.

