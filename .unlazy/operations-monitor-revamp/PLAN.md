# 🎯 2단계: 예약·태그 운영 전면 정상화 & Multi-Tenant 지점 격리 계획 (/1)

## 1. 개요 & 구현 항목
1. 백엔드 벌크 태그 API (products.bulkUpdateTags) 및 지점 인계 메모 Acknowledge API 신설.
2. 시각적 태그 일괄 배치 관리자 (AdminBulkTagManager.tsx): 제품 체크박스 다중 선택 & 일괄 추가/제거.
3. 지점 인계 메모 & 비상 공지 허브 (AdminHandoverNotes.tsx): 긴급도(urgent/important/normal) 및 확인 완료(Acknowledge) 연동.
4. 예약 게시 타임라인 & 카운트다운 (AdminScheduledTimeline.tsx).
5. AdminOperationsMonitor.tsx를 200줄 이하의 깔끔한 총괄 컨테이너로 리팩토링.
6. origin/main 배포 푸시 및 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/server/routers/products.ts` & `customer-home/server/routers/adminOps.ts`
- Leaf 2: `customer-home/client/src/components/admin/AdminBulkTagManager.tsx` & `AdminBulkTagManager.css`
- Leaf 3: `customer-home/client/src/components/admin/AdminHandoverNotes.tsx` & `AdminHandoverNotes.css`
- Leaf 4: `customer-home/client/src/pages/AdminOperationsMonitor.tsx`

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
