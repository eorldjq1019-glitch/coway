# 🎯 관리자 승격 옵션 정리 및 엔터프라이즈 센터 삭제 계획

## 1. 개요
- 신규 대기자 승인 선택지는 2개(팀장, 상담원)로 명확히 유지.
- 활동 중인 관리자 아코디언에서 [👑 사장으로 승격] 기능 장착.
- 불필요한 엔터프라이즈 센터(AdminEnterpriseCenter)를 사이드바, 헤더, 라우트에서 완전 제거.
- 200줄 규칙 및 Anti-! 준수.

## 2. 파일 소유권 (Disjoint OWNS)
- `customer-home/client/src/pages/AdminUserApproval.tsx` ([👑 사장으로 승격] 버튼 연동)
- `customer-home/client/src/components/admin/AdminNavAccordion.tsx` (엔터프라이즈 메뉴 제거)
- `customer-home/client/src/pages/AdminShell.tsx` (엔터프라이즈 아이콘 버튼 제거)
- `customer-home/client/src/App.tsx` (엔터프라이즈 라우트 정리)

## 3. 검증
- 전 파일 200줄 이하 엄격 준수
- origin/main 푸시 및 세컨드브레인 V4 Append
