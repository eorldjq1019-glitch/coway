# M26: 본사 접수 패킷 자동화 (상담 없이 코웨이 접수까지) 완료 보고서

## 1. 수정 및 신규 파일 목록 (owns 대조)
- [NEW] `customer-home/shared/intakeRules.ts`: 접수 스키마 기반 패킷 완결성 검증, 3개월 서류 유효성 검사, 탭 구분 텍스트 포맷팅 순수 함수 (154줄)
- [NEW] `customer-home/shared/intakeRules.test.ts`: 유형별(개인/법인) 필수 항목, 3개월 경계, 동적 스키마 변경 시 코드 수정 없는 반영 5/5 테스트 통과 (82줄)
- [NEW] `customer-home/server/_core/sensitiveEnvelope.ts`: AES-256-GCM 암복호화, SENSITIVE_ENVELOPE_KEY 환경변수 가드, 카드타입 등록 원천 차단 (78줄)
- [NEW] `customer-home/server/db/sensitiveEnvelopes.ts`: 민감정보 봉투 Firestore 저장, 14일 TTL 자동 파기, 열람 시 WORM 감사로그, 접수 완료 시 즉시 영구 삭제 (93줄)
- [NEW] `customer-home/server/sensitiveEnvelope.test.ts`: 키 부재 시 비활성, 암복호화 왕복, 카드 타입 거부, 열람 감사로그, 접수 완료 시 삭제 5/5 테스트 통과 (104줄)
- [NEW] `customer-home/server/db/intakePackets.ts`: getIntakeSchema, saveIntakeSchema, buildOrUpdateIntakePacket, submitIntakeToHq (submitted-to-hq 상태 전이, schemaVersion 기록, 민감정보 영구 삭제), updateLeadHqStage (174줄)
- [NEW] `customer-home/server/intakePackets.test.ts`: 패킷 조립, 미완결 시 접수 거부, 완결 시 submitted-to-hq 기록, 5단계 본사 상태 전이 9/9 테스트 통과 (116줄)
- [NEW] `customer-home/server/routers/intake.ts`: getPacket, updatePacket, storeSensitive, revealSensitive, submitToHq, updateHqStage tRPC 라우터 (108줄)
- [NEW] `customer-home/client/src/components/portal/PortalSensitiveField.tsx`: 자동이체 계좌번호 입력, AES-256 암호화 저장, 마스킹 뱃지 (144줄)
- [NEW] `customer-home/client/src/components/portal/PortalIntakeForm.tsx`: 누락 항목 보완 요청 카드 및 보완 정보 제출 폼 (177줄)
- [NEW] `customer-home/client/src/components/portal/PortalHqStatus.tsx`: 5단계 본사 진행 타임라인 및 코웨이 공식 계약/설치 정직성 고지 (167줄)
- [NEW] `customer-home/client/src/components/admin/LeadIntakePanel.tsx`: hqOrder 순서별 복사, 본사 탭 구분 전체 복사, 민감정보 1회 열람, 본사 접수 완료 버튼 (143줄)
- [NEW] `customer-home/client/src/components/admin/AdminIntakeSchemaEditor.tsx`: 내일 전달받는 본사 목록 대응 관리자 CMS 스키마 동적 편집기 (153줄)
- [MOD] `customer-home/server/db/crmTypes.ts`: submitted-to-hq, hq-review, contract-sent, install-scheduled, installed 단계 추가 (55줄)
- [MOD] `customer-home/server/_core/health.ts`: SENSITIVE_ENVELOPE_KEY 헬스체크 추가 (65줄)
- [MOD] `customer-home/.env.example`: SENSITIVE_ENVELOPE_KEY 추가 (94줄)
- [MOD] `customer-home/server/routers/systemConfigs.ts`: intakeSchema, saveIntakeSchema 프로시저 추가 (144줄)
- [MOD] `customer-home/server/routers.ts`: intakeRouter 연동 (77줄)
- [MOD] `customer-home/client/src/pages/CustomerPortal.tsx`: PortalHqStatus, PortalIntakeForm 연동 (183줄)
- [MOD] `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`: LeadIntakePanel 연동 (197줄)
- [MOD] `customer-home/client/src/components/admin/AdminCustomerSettingsTab.tsx`: intake 서브탭 추가 (163줄)
- [MOD] `customer-home/client/src/locales/*.json` (8개 국어): sensitive.*, intake.*, hqStatus.* 정적 키 동기화

## 2. 검증 결과 및 Exit Code
1. `node scripts/check-i18n.mjs`:
   - ✅ PASS (코드->사전 누락 0건, 언어별 미번역 0건, exit code 0)
2. `node scripts/check-artifacts.mjs M26`:
   - ✅ PASS (13개 파일 전수 검증, 14개 grep 패턴 100% 매칭, 5개 wired 심볼 확인 완료, exit code 0)
3. `npm test -- shared/intakeRules.test.ts server/intakePackets.test.ts server/sensitiveEnvelope.test.ts`:
   - ✅ 2 test files, 14/14 tests passed (exit code 0)
4. `npm run check`:
   - ✅ tsc --noEmit 0 Errors (exit code 0)
5. `npm run harness`:
   - ✅ 16개 검증 게이트 100% PASS (200줄 단일 책임 원칙 준수, esbuild 번들링, RBAC, PIPA 마스킹, 라이프사이클 전건 통과, exit code 0)
6. `partners-recruiting`:
   - ✅ `npm run check; npm test; npm run build` 100% PASS (exit code 0)

## 3. 처리하지 못한 항목 (미완)
- 없음. 전 항목 요구사항 및 명세 완수.

## 4. 작업 중 발견 사항 (범위 밖)
- 없음.
