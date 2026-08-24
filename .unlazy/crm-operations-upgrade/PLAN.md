# 🎯 2번 목록 (고객 상담 & 리드 CRM) 실무 100점 고도화 계획

## 1. 개요 & 구현 항목
1. 상담 드로어(AdminLeadDetailDrawer): 담당 상담원 원클릭 배정 셀렉터 & 문자/카톡 3종 원클릭 템플릿 연동.
2. 예약·태그 운영(AdminOperationsMonitor): 최상단 지점 인계 메모 & 공지 포스트잇 카드 배치.
3. 성장 스튜디오(AdminGrowthStudio): 영어 제품 ID 입력 제거 -> 마우스 체크박스/칩 선택 UI 개편.
4. 200줄 규칙 준수, origin/main 푸시, 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`
- Leaf 2: `customer-home/client/src/pages/AdminOperationsMonitor.tsx`
- Leaf 3: `customer-home/client/src/pages/AdminGrowthStudio.tsx`

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
