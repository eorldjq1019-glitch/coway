# 🎯 [실시간 상담 잠금 & 팀장 강제 해제] 구축 계획 (/1)

## 1. 개요 & 도메인 규격
- 동시 통화 및 메모 덮어쓰기 충돌 방지를 위한 실시간 상담 락 (Lead Occupancy Lock).
- 15분 자동 만료 TTL 안전장치.
- 팀장/지점장 전용 원클릭 [🔓 잠금 강제 해제] 및 WORM 감사로그(consultation.force_unlock) 기록.
- 키보드 ESC 키 지원.
- 전 파일 200줄 이하 엄격 준수, TypeScript Strict 0-Error.

## 2. 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/server/routers/adminOps.ts` (lock, unlock, forceUnlock API)
- Leaf 2: `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` & `AdminLeadDetailDrawer.css` (상담 락 배너 및 강제 해제 UI)

## 3. 검증 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
