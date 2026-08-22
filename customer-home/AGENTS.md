# 코웨이 고객용 홈페이지 (렌탈 홈투어 쇼룸) 엔지니어링 표준

> **적용 범위**: 고객용 인터랙티브 홈투어, 렌탈 플랜 바스켓, 상담 예약 퍼널, 관리자 카탈로그/CRM 시스템

---

## 🔒 1. 핵심 보안 & 아키텍처 규격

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

---

## 📐 2. 코딩 & 품질 규칙

1. **Karpathy 4대 원칙**: Think First, Simplicity First, Surgical Changes, Goal-Driven.
2. **200줄 단일 책임 원칙**: 모든 신규/수정 파일 200줄 이하 엄격 유지 (초과 시 Custom Hook, 하위 컴포넌트, 유틸 분리).
3. **TypeScript Strict Mode 100%**: `tsc --noEmit` 실행 시 0 에러 유지.
4. **Anti-! 규칙**: `!` (Non-null Assertion) 연산자 사용 전면 금지 -> 옵셔널 체이닝/널 병합 활용.
5. **i18n 다국어 자동 적용**: 신규 UI 컴포넌트 생성 시 다국어 키 체계 즉시 적용.
6. **메모리 누수 방지**: 룸투어 인터랙션, 드래그/리사이즈 이벤트 리스너의 `useEffect` cleanup 함수 필수 작성.

---

## 🔄 3. 검증 게이트 (Verify-Don't-Trust)

- 작업 완료 전 아래 명령어를 직접 실행하여 100% 통과 검증:
  - `npm.cmd run check` (TypeScript 0 Errors)
  - `npm.cmd run test` (Vitest 100% Pass)
  - `npm.cmd run build` (Vite + esbuild 빌드 성공)
