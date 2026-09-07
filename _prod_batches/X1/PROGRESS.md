# X1 진행 현황

- [x] 1. partners 지원 알림 → `operatorNotifications` (고객앱이 읽는 스키마, `shared/collections.ts` 상수, parity 테스트 검증)
- [x] 2. `approvePartner` → 포털 토큰 발행·응답·감사로그·인박스 카드(체크리스트 "포털 링크 발송")에 기록, SMS 템플릿 재사용
- [x] 3. partners 생성 문서 `leadStage:"new"` (shared enum import), `partnerApprovalStatus`만 갱신하고 `status` 미변경, 수수료 50,000 하드코딩 제거
- [x] 4. 수수료 CMS 미설정: `getCommissionTiers` throw + 정산 내보내기 503 + 관리자 알림(`operatorNotifications`, 1일 1회) + 화면 표시용 "미설정"
- [x] 5. `createConsultationCore`를 `customer-home/shared/consultationCore.ts`로 올려 양 앱 재사용(복사 금지), `leadFlow.parity.test.ts` 필드 패리티 단언
