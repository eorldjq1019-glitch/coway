# 🎯 100점짜리 지점 총괄 운영 대시보드 전면 구축 계획

## 1. 핵심 목표 & 도메인 규격
- 대시보드 내 편집기/업로드 폼 100% 도려내기.
- 🚨 30분 골든타임 방치 상담 실시간 경보(SLA Alert) 및 즉시 배정.
- 💰 당월 확정 월 렌탈료(MRR) & 총 계약 건수 & 전환 성공률 KPI.
- 📈 5단계 상담 파이프라인 실시간 관제.
- 🤝 파트너스 신규 지원자 및 추천인 유입 실적 관제.
- 👥 상담원별 배정 가동 현황 및 실시간 인입 피드.
- 200줄 단일 책임 원칙 (200-Line Rule) 100% 준수.

## 2. Leaf 분할 및 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/components/admin/AdminDashboardSlaKpi.tsx`, `AdminDashboardSlaKpi.css` (골든타임 경보 & 매출 KPI)
- Leaf 2: `customer-home/client/src/components/admin/AdminDashboardLiveFeed.tsx`, `AdminDashboardLiveFeed.css` (파이프라인 & 파트너스 & 실시간 피드)
- Leaf 3: `customer-home/client/src/pages/AdminDashboard.tsx` (총괄 대시보드 통합 연동)

## 3. 통합 게이트 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
