# 🎯 코웨이 맞춤형 코어 엔진 (COBIL-ONE Core Essentials) 구현 계획

## 1. 개요 & 아키텍처 원칙
코빌원의 무거운 QMS/제조 기능을 걷어내고, 코웨이 지점 시스템(고객 상담 및 파트너스 리크루팅)에 필요한 4대 핵심 코어를 구축한다.

## 2. Leaf 분할 및 파일 소유권 (Disjoint OWNS)

### Leaf 1: 원자적 채번 엔진 (`doc_counters`)
- **OWNS**: `customer-home/server/db/counters.ts`, `customer-home/server/counters.test.ts`
- **NEEDS**: 없음 (READY)
- **TIER**: Tier 2 (Standard)
- **내용**: Firestore 트랜잭션 기반 `CS-2026-0001`, `EST-2026-0001`, `REC-2026-0001` 순차 고유 채번 생성 및 테스트

### Leaf 2: 상태 전이 무결성 가드 (`assertTransition`)
- **OWNS**: `customer-home/server/_core/stateMachine.ts`, `customer-home/server/stateMachine.test.ts`
- **NEEDS**: 없음 (READY)
- **TIER**: Tier 2 (Standard)
- **내용**: 리드/상담 라이프사이클 전이 검증, 비인가 건너뛰기 방어, 단위 테스트

### Leaf 3: CRM 상담 타임라인 & PIPA 5년 안심 보관 API
- **OWNS**: `customer-home/server/db/crmActivities.ts`, `customer-home/server/routers/crmActivitiesRouter.ts`
- **NEEDS**: Leaf 1, Leaf 2
- **TIER**: Tier 2 (Standard)
- **내용**: `consultations/{id}/activities` 타임라인 기록, 메모 추가, 전화번호 기본 마스킹, tRPC 라우터 연동

### Leaf 4: 고밀도 사이드 드로어 및 벤토 KPI 컴포넌트
- **OWNS**: `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`, `customer-home/client/src/components/admin/AdminBentoKpiGrid.tsx`, `customer-home/client/src/components/admin/AdminLeadDetailDrawer.css`
- **NEEDS**: 없음 (READY)
- **TIER**: Tier 2 (Standard)
- **내용**: 고객/리드 클릭 시 우측에서 열리는 사이드 드로어, 실시간 활동 타임라인 표시 및 메모 작성, 벤토 KPI 카드

## 3. 통합 게이트 (Root Gate)
- 모든 Leaf의 파일 라인 수 200줄 이하 엄격 유지
- Anti-! (Non-null Assertion 금지)
- TypeScript Strict Mode 0-Errors
