# 🎯 4대 영역 100점 완결 및 파트너스 허브 슬림화 계획 (/goal & /1)

## 1. 개요 & 구현 항목
1. 파트너스 메뉴 8개 -> 3개로 극적 슬림화 (AdminPartnerHub 신설 및 AdminNavAccordion 개편).
2. 상담 드로어(AdminLeadDetailDrawer): 문자 발송 시 고객 맞춤 문구 클립보드 자동 복사 이중 지원.
3. 3D 장면 편집기(AdminSceneEditorCanvas): 터치 조작성 및 touch-action 보정.
4. 감사 로그(AdminAuditLog): 최대 5,000건 대량 WORM 추출 지원.
5. 200줄 규칙 준수, origin/main 푸시, 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/pages/AdminPartnerHub.tsx`, `customer-home/client/src/components/admin/AdminNavAccordion.tsx`, `App.tsx`
- Leaf 2: `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`
- Leaf 3: `customer-home/client/src/components/admin/AdminSceneEditorCanvas.tsx`
- Leaf 4: `customer-home/client/src/pages/AdminAuditLog.tsx`, `customer-home/server/routers/adminOps.ts`

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
