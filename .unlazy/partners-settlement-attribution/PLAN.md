# 🎯 4단계: 파트너스 30일 쿠키 귀속 & 세무 정산 및 CSV 익스포트 계획 (/1)

## 1. 개요 & 구현 항목
1. 클라이언트 추천인 30일 쿠키/로컬스토리지 자동 귀속 훅 (useReferralAttribution.ts).
2. 고객 상담 신청 모달에서 추천인 코드 자동 바인딩.
3. 파트너스 3.3% 원천징수 세무 정산 엔진 및 WORM 감사로그 연동 CSV 추출 (AdminReferralPerformance.tsx).
4. 전 파일 200줄 이하 엄격 유지, TypeScript Strict 0-Error.
5. origin/main 배포 푸시 및 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/hooks/useReferralAttribution.ts` (30일 쿠키 귀속 훅)
- Leaf 2: `customer-home/client/src/App.tsx` (App 진입점 Attribution 훅 마운트)
- Leaf 3: `customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx` (3.3% 원천징수 명세서 및 CSV 다운로드)
- Leaf 4: `customer-home/client/src/pages/AdminReferralPerformance.tsx` (정산 대시보드 리팩토링)

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
