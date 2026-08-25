# 🎯 [신규 고객 등록] 4대 실무 디테일 보완 계획 (/1)

## 1. 개요 & 세부 구현
1. AdminManualLeadModal.tsx: 전화번호 실시간 중복 감지 경고 (기존 고객명/담당자/진행단계 표출).
2. AdminManualLeadModal.tsx: [등록 후 바로 상세 관리 열기] 체크박스 및 onSuccess(id) 드로어 즉시 오픈 연동.
3. AdminCustomers.tsx & AdminDashboard.tsx: Alt+N 단축키로 [신규 고객 등록] 번개 팝업.
4. attendance 및 CRM 통계 Invalidation 완벽 동기화.
5. 전 파일 200줄 이하 엄격 준수, TypeScript Strict 0-Error.
6. origin/main 배포 푸시 및 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/components/admin/AdminManualLeadModal.tsx`
- Leaf 2: `customer-home/client/src/pages/AdminCustomers.tsx`
- Leaf 3: `customer-home/client/src/pages/AdminDashboard.tsx`

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
