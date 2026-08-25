# 🎯 3단계: CRM 타임라인 단일화 & CTI 통화/방문 캘린더 & PIPA WORM 감사로그 계획 (/1)

## 1. 개요 & 구현 항목
1. CRM 활동 로그 스키마 일원화 (consultations/{id}/activities) 및 시스템/수동 활동 통합 조회.
2. CTI 통화 결과(상담완료/부재중/통화중/결번) 및 통화 시간 기록 UI 연동.
3. 실측/방문 예약 캘린더 모달 및 .ics 다운로드 지원.
4. PIPA 준수 온디맨드 전화번호 마스킹 해제 API (adminOps.unmaskConsultationPhone) 및 WORM 감사로그 연동.
5. 전 파일 200줄 이하 엄격 유지, TypeScript Strict 0-Error.
6. origin/main 배포 푸시 및 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/server/db/crmActivities.ts` & `customer-home/server/routers/crmActivitiesRouter.ts`
- Leaf 2: `customer-home/server/routers/adminOps.ts` (unmaskConsultationPhone mutation)
- Leaf 3: `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` (마스킹 해제 감사 & CTI 통화 폼)
- Leaf 4: `customer-home/client/src/components/admin/AdminLeadTimeline.tsx` & `AdminLeadTimeline.css` (통합 타임라인)
- Leaf 5: `customer-home/client/src/components/admin/AdminVisitScheduleModal.tsx` (방문 예약 캘린더)

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
