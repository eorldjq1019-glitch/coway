# 🎯 4대 실무 디테일 보완 계획 (/1)

## 1. 개요 & 세부 구현
1. ConsultDialog.tsx: 30일 쿠키 추천인 코드(getStoredReferralCode) 폼 자동 주입.
2. AdminLeadDetailDrawer.tsx: tel: Click-to-Call 및 CTI 실시간 통화 타이머 (자동 통화 시간 바인딩).
3. AdminBulkTagManager.tsx: 카테고리별(정수기/공기청정기/비데/매트리스) 원클릭 퀵 다중 선택 칩.
4. AdminHandoverNotes.tsx: 확인 완료(Acknowledge) 건 숨기기 / 미확인 건만 보기 필터.
5. 전 파일 200줄 이하 엄격 준수, TypeScript Strict 0-Error.
6. origin/main 배포 푸시 및 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/components/home/ConsultDialog.tsx` & `customer-home/client/src/hooks/useHomeDialogs.ts`
- Leaf 2: `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`
- Leaf 3: `customer-home/client/src/components/admin/AdminBulkTagManager.tsx`
- Leaf 4: `customer-home/client/src/components/admin/AdminHandoverNotes.tsx`

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
