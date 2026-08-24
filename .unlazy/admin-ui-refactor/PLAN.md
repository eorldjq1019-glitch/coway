# 🎯 관리자 사이드바 아코디언·실시간 검색·지점 분리 및 승인센터 개편 계획

## 1. 개요 & 아키텍처 원칙
- 모든 아코디언 폴더는 초기 진입 시 기본 닫힘(Closed) 유지 (현재 접속 중인 라우트만 스마트 열림).
- 상단 실시간 검색어 입력 시 매칭되는 메뉴 자동 펼침 및 필터링.
- Multi-Tenant 지점 분리: 사장님/개발자는 전 지점 전환 드롭다운, 팀장/상담원은 소속 지점 고정 뱃지.
- 승인 센터 3단 아코디언 적용 (대기 / 활성 / 거절).
- 200줄 단일 책임 원칙(200-Line Rule) 및 Anti-! 엄격 준수.

## 2. Leaf 분할 및 파일 소유권 (Disjoint OWNS)

### Leaf 1: 사이드바 아코디언 네비게이션 & 실시간 검색 컴포넌트
- **OWNS**: `customer-home/client/src/components/admin/AdminNavAccordion.tsx`, `customer-home/client/src/components/admin/AdminNavAccordion.css`
- **TIER**: Tier 2 (Standard)

### Leaf 2: Multi-Tenant 지점 선택기 컴포넌트
- **OWNS**: `customer-home/client/src/components/admin/AdminBranchSelector.tsx`, `customer-home/client/src/components/admin/AdminBranchSelector.css`
- **TIER**: Tier 1 (Light/Fast)

### Leaf 3: AdminShell 경량화 및 통합 연동
- **OWNS**: `customer-home/client/src/pages/AdminShell.tsx`
- **TIER**: Tier 2 (Standard)

### Leaf 4: 관리자 승인 센터 아코디언 카드화
- **OWNS**: `customer-home/client/src/pages/AdminUserApproval.tsx`
- **TIER**: Tier 2 (Standard)

## 3. 통합 게이트 (Root Gate)
- 전 파일 200줄 이하 유지
- TypeScript 0 에러
- Vercel `origin/main` 배포 및 세컨드브레인 V4 Append 동기화
