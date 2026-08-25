# 🎯 직원 출근/근태 & 스마트 가용성 리드 디스패처 구축 계획 (/goal & /1)

## 1. 개요 & 도메인 규격
- 코빌원(COBIL-ONE)의 검증된 근태/가용성 모델을 이식하여 지점 상담원의 실시간 출근/자리비움/퇴근 관리.
- 출근(on_duty) 상태의 상담원에게만 신규 리드를 배정하는 스마트 가용성 디스패처 구축 (Ghost Assignment 원천 차단).
- 상담원 일일 목표(10콜) 및 당월 계약 목표(3건) 실시간 달성률 게이지 장착.
- 전 파일 200줄 이하 엄격 준수, TypeScript Strict 0-Error.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/server/db/attendance.ts` & `customer-home/server/routers/attendance.ts` (백엔드 근태/가용성 tRPC)
- Leaf 2: `customer-home/client/src/components/admin/AgentStatusBar.tsx` & `customer-home/client/src/components/admin/AgentStatusBar.css` (상단 헤더 원클릭 근태 토글)
- Leaf 3: `customer-home/client/src/components/admin/AgentGoalTracker.tsx` & `customer-home/client/src/components/admin/AgentGoalTracker.css` (일일 10콜/월간 계약 목표 게이지)
- Leaf 4: `customer-home/client/src/components/admin/AdminDashboardLiveFeed.tsx`, `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`, `customer-home/client/src/pages/AdminShell.tsx` (대시보드 실출근자 연동 및 드로어 가용성 뱃지)

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
