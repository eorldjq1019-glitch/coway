# M25: 상담이 부담스러운 고객을 위한 경로 (비대면·저부담) 완료 보고서

## 1. 수정 및 신규 파일 목록 (owns 대조)
- [NEW] `customer-home/client/src/components/home/ConsultEntryChooser.tsx`: 세 가지 진입 버튼 (전화/무전화/자가견적) 및 안심 약속 고지 컴포넌트 (78줄)
- [NEW] `customer-home/client/src/components/home/SelfQuoteSheet.tsx`: 연락처 입력 없는 자가 진단 견적서 PDF 다운로드 및 30일 공유 링크 생성 (156줄)
- [NEW] `customer-home/client/src/components/home/HowItWorks.tsx`: 4단계 투명 렌탈 진행 절차 및 전화 없는 전 과정 안내 (89줄)
- [NEW] `customer-home/client/src/components/portal/PortalMessages.tsx`: 고객 포털 내 1:1 비동기 문답 인터페이스 및 읽음 처리 (144줄)
- [NEW] `customer-home/client/src/components/portal/RemoteInstallRequest.tsx`: 전화 통화 없는 비대면 설치 요청서 제출 폼 및 허위 약속 금지 준수 (177줄)
- [NEW] `customer-home/client/src/components/admin/LeadMessagesPanel.tsx`: 관리자 상세 내 포털 메시지 답장, 템플릿 답변, 고객 SMS 안내 문구 복사 (147줄)
- [NEW] `customer-home/client/src/lib/contactGuard.ts`: no-call 판정, 요일/시간창 가드, 팀장 권한 강제 해제 순수 함수 (96줄)
- [NEW] `customer-home/client/src/lib/contactGuard.test.ts`: no-call 차단, 팀장 해제, 시간창, 요일 가드 4/4 테스트 통과 (48줄)
- [NEW] `customer-home/server/db/portalMessages.ts`: Firestore messages 서브컬렉션 저장, 1000자 제한, 고객 질문 시 M1 운영자 알림, 일괄 읽음 처리 (126줄)
- [NEW] `customer-home/server/routers/portalMessages.ts`: send, list, markRead tRPC 라우터 및 레이트리밋 보호 (45줄)
- [NEW] `customer-home/server/portalMessages.test.ts`: 1000자 제한, 빈 메시지 차단, 고객 질문 시 알림 발송, 읽음 일괄 갱신 4/4 테스트 통과 (104줄)
- [MOD] `customer-home/server/routers.ts`: portalMessagesRouter 바인딩 (75줄)
- [MOD] `customer-home/server/routers/consultations.ts`: contactPreference 및 status: "remote-request" 스키마 추가, no-call 시 전화 채널 강제 제외 (197줄)
- [MOD] `customer-home/server/consultations.quote.test.ts`: contactPreference 저장 및 no-call 시 preferredChannel!=phone 강제 검증 테스트 추가 (189줄)
- [MOD] `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`: contactGuard 기반 전화 차단 사유/뱃지 표시 및 LeadMessagesPanel 섹션 연동 (198줄)
- [MOD] `customer-home/client/src/components/admin/AdminKanbanCRM.tsx`: 칸반 STAGES에 "비대면 요청" (remote-request) 열 추가 (193줄)
- [MOD] `customer-home/client/src/pages/AdminReports.tsx`: 고객 진입 경로별 (entry channel) 성과 카드 추가 (174줄)
- [MOD] `customer-home/client/src/pages/CustomerPortal.tsx`: PortalMessages, RemoteInstallRequest, HowItWorks 연동 (171줄)
- [MOD] `customer-home/client/src/components/home/ConsultDialog.tsx`: ConsultEntryChooser 및 SelfQuoteSheet 연동 (184줄)
- [MOD] `customer-home/client/src/locales/*.json` (8개 국어): entry.*, contactPref.*, selfQuote.*, portalMsg.*, remoteInstall.*, howItWorks.* 정적 키 동기화

## 2. 검증 결과 및 Exit Code
1. `node scripts/check-i18n.mjs`:
   - ✅ PASS (코드->사전 누락 0건, 언어별 미번역 0건, exit code 0)
2. `node scripts/check-artifacts.mjs M25`:
   - ✅ PASS (all files, grep, and wired symbols verified, exit code 0)
3. `npm test -- server/portalMessages.test.ts client/src/lib/contactGuard.test.ts server/consultations.quote.test.ts`:
   - ✅ 3 test files passed, 12/12 tests passed (exit code 0)
4. `npm run check`:
   - ✅ tsc --noEmit 0 Errors (exit code 0)
5. `npm run harness`:
   - ✅ 16개 게이트 100% PASS (200줄 단일 책임 원칙 준수, esbuild 번들링, 보안, 라이프사이클 전건 통과, exit code 0)
6. `partners-recruiting`:
   - ✅ `npm run check; npm test; npm run build` 100% PASS (exit code 0)

## 3. 처리하지 못한 항목 (미완)
- 없음. 전 항목 요구사항 및 명세 완수.

## 4. 작업 중 발견 사항 (범위 밖)
- 없음.
