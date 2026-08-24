# 🎯 파트너스 리크루팅 & 본사 마스터 100점 완성 계획 (/goal & /1)

## 1. 개요 & 도메인 규격
- 파트너스 리드(AdminPartnerLeads): 상태별(대기/승인/거절) 원클릭 필터 탭 & 승인 시 추천인 코드 자동 발급.
- 추천인 실적(AdminReferralPerformance): 파트너스별 예상 정산 수수료(Commissions) 자동 계산 KPI 장착.
- 감사 로그(AdminAuditLog): WORM 보안 감사 로그 가독성 극대화 및 날짜/작업 필터 테이블 뷰 리팩토링.
- 200줄 단일 책임 원칙(200-Line Rule) 100% 준수.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/pages/AdminPartnerLeads.tsx`
- Leaf 2: `customer-home/client/src/pages/AdminReferralPerformance.tsx`
- Leaf 3: `customer-home/client/src/pages/AdminAuditLog.tsx`

## 3. 검증 & V4 동기화 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append 완료
