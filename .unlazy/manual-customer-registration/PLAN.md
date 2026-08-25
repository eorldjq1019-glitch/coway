# 🎯 [신규 고객 등록] 수동 인입 시스템 구축 계획 (/1)

## 1. 개요 & 도메인 규격
- 상담원(agent)부터 지점장까지 누구나 전화 상담/지인 소개 고객을 즉시 등록할 수 있는 수동 인입 파이프라인.
- 고객 생성 + 첫 CTI 통화 이력 자동 적재 + WORM 감사 로그 원자적 기록.
- 상담 CRM(AdminCustomers) 및 지점 관제탑(AdminDashboard)에 [+ 신규 고객 등록] 버튼 상시 노출.
- 전 파일 200줄 이하 엄격 준수, TypeScript Strict 0-Error.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/server/routers/adminOps.ts` (createManualConsultation API)
- Leaf 2: `customer-home/client/src/components/admin/AdminManualLeadModal.tsx` & `AdminManualLeadModal.css` (신규 고객 등록 모달)
- Leaf 3: `customer-home/client/src/pages/AdminCustomers.tsx` (상담 CRM 연동)
- Leaf 4: `customer-home/client/src/pages/AdminDashboard.tsx` (관제탑 대시보드 연동)

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
