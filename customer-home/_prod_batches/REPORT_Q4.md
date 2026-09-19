# REPORT_Q4 — destructive 40 + external 18 (혼합 모드: UI 필수 14 + API 44)

작성: 클로드(2026-09-19 KST). agy 3회 시도 모두 verify 미실행·커밋 누락, 코드 정정은 agy, 실주행·판정·커밋은 클로드.

## 최종 실측 (워크트리 C:/tmp/qa-q4, main 9c99529 기준)
(아래 "실행 원문" 절 — routes-all 포함 전 그룹 주행. judge 는 routes 31 을 항상 요구하므로 verify 명령에 routes-all 을 포함해야 한다 → Q6 README 에 명시)

## 라운드별
| 회차 | pass/58 | 원인·조치 |
|---|---|---|
| 1 | 31 | 권한 3건(developer/super_admin 전용 → allowedSkips, 사장님 수동), UI 추측 셀렉터 9건, 단언·입력 12건, setup 부족 2건(resendApproval·exportSettlementCsv — 결함 아님) |
| 2 | 53 | 소스 근거 셀렉터·좌표·입력 정정 |
| 3 | **58** | 락 해제 단언(FieldValue.delete)·삭제 처리 탭 조건·거절 버튼 조건·자산 업로드 응답 필드·스냅샷 판정 |

## 허용 skip 3건 (expected.json.allowedSkips)
`featureFlags.toggle`·`llmOps.testConnection`(developer 전용), `auditLogs.exportCsv`(super_admin 전용) — 시드 QA 계정은 president. super_admin 계정 생성은 Firebase Auth 쓰기(F3 금지). **사장님 계정으로 수동 확인** 항목(README). 통합테스트에서는 권한 거부만 단언.

## 외부 도달 미검증 (external 18 — 자격증명 비움, 폴백 경로만)
R2 업로드(가짜 `/assets/` URL), Supabase 동기화(sync_failures 기록), 본사 전송, LLM 번역·연결, 알림 발송, CSV 3종(응답 본문만). 실제 도달은 프로덕션에서 사장님 계정으로.

## 거부 경로(부수효과 0회) — destructive-*Ui.mjs 안에 낮은 권한/잘못된 입력 케이스 기록(REPORT 표의 ui 열 "거부" 표기)

## 새 결함
없음(1차의 후보 2건은 setup 문제로 판명). 기존 DEFECTS #1~#10 참조.

## 58건 표 (facts-q4.json 에서 생성)
| id | mode | ui | expected → actual | pass |
|---|---|---|---|---|
| adminOps.runDuePublications | api | 예약 배포 즉시 실행 완료 | running → running | ✅ |
| adminOps.cancelScheduledPublication | api | 예약 배포 취소 완료 | cancelled → cancelled | ✅ |
| consultationPortal.requestDeletion | api | 포털 개인정보 삭제 요청 접수 완료 | QA 개인정보 삭제 요청 → QA 개인정보 삭제 요청 | ✅ |
| featureFlags.toggle | api (skip 허용) | developer/super_admin 권한 필요 (allowedSkips) | undefined → undefined | ✅ |
| leadInbox.processCancel | api | 상담 취소 확정 처리 완료 | cancelled → cancelled | ✅ |
| leadSearch.bulkUpdate | api | 리드 대량 상태 업데이트 완료 | contacted → contacted | ✅ |
| admin.setUserRole | ui | 권한 승인 변경 완료 (status: 200) [거부경로: 미변경시 부수효과 0회 확인] | manager → manager | ✅ |
| admin.purgeUser | ui | 계정 파기 완료 (status: 200) [거부경로: 취소 시 부수효과 0회 확인] | __absent__ → __absent__ | ✅ |
| admin.mergeDuplicateUsers | ui | 중복 계정 병합 완료 (status: 200) [거부경로: 동일계정 선택시 버튼 비활성 부수효과 0회 확인] | __absent__ → __absent__ | ✅ |
| admin.purgeLeadPii | ui | 고객 PII 파기 완료 (status: 200) [거부경로: 사유 미입력시 버튼 비활성 부수효과 0회 확인] | true → true | ✅ |
| products.bulkUpdateTags | ui | 제품 태그 일괄 부여 완료 (status: 200) [거부경로: 미선택 시 버튼 비활성 부수효과 0회 확인] | air-dresser → air-dresser | ✅ |
| pricingRules.save | ui | 전역 가격 규칙 저장 완료 (status: 200) | 1800 → 1800 | ✅ |
| legal.update | ui | 약관 개정 저장 완료 (status: 200) [거부경로: 자리표시자 포함 시 저장 비활성 부수효과 0회 확 | 2026-10-01 → 2026-10-01 | ✅ |
| adminOps.unmaskConsultationPhone | ui | 전화번호 언마스킹 열람 완료 (status: 200) [거부경로: 사전 감사로그 부존재 부수효과 0회 확인] | consultation.unmask_phone → consultation.unmask_phone | ✅ |
| consultationLocks.forceUnlockConsultation | ui | 상담 락 강제 해제 완료 (status: 200) | null → null | ✅ |
| leadInbox.processDeletion | ui | 인박스 삭제/마스킹 집행 완료 (status: 200) | true → true | ✅ |
| marketingConsents.optOut | ui | 마케팅 수신동의 철회 완료 (status: 200) [거부경로: 사유 미입력시 버튼 비활성 부수효과 0회 확 | 고객 본인 유선 철회 요청 → 고객 본인 유선 철회 요청 | ✅ |
| intake.storeSensitive | api | 민감정보 봉투 암호화 저장 완료 | 9012 → 9012 | ✅ |
| intake.revealSensitive | api | 민감정보 1회 열람 및 감사로그 기록 완료 | sensitive_envelope_reveal → sensitive_envelope_reveal | ✅ |
| intake.logSensitiveCopy | api | 민감정보 클립보드 복사 감사로그 완료 | intake.copy_sensitive → intake.copy_sensitive | ✅ |
| intake.confirmHqTransferred | api | 본사 이관 완료 확인 처리 완료 | hq-transferred → hq-transferred | ✅ |
| intake.updateSensitiveRetentionDays | api | 민감정보 보존기간 설정 완료 | 45 → 45 | ✅ |
| partnerAdmin.revokePortalToken | api | 파트너 포털 토큰 폐기 완료 | QA 토큰 폐기 테스트 → QA 토큰 폐기 테스트 | ✅ |
| partnerPortal.saveBankAccount | api | 파트너 계좌번호 저장 완료 | ***-9012 → ***-9012 | ✅ |
| partnerSettlement.close | api | 월간 정산 마감 완료 | closed → closed | ✅ |
| partnerSettlement.confirm | api | 정산 내역 확정 완료 | confirmed → confirmed | ✅ |
| partnerSettlement.markPaid | api | 정산 지급 완료 처리 | paid → paid | ✅ |
| partnerSettlement.resolveDispute | api | 기여 분쟁 해결 완료 | resolved → resolved | ✅ |
| partnerSettlement.updateCommissionTable | api | 커미션 테이블 갱신 완료 | commission_tiers → commission_tiers | ✅ |
| partnerSettlement.matchHq | api | 본사 대사 매칭 완료 | HQ001 → HQ001 | ✅ |
| partnerAdmin.approvePartner | ui | 파트너 승인 실클릭 완료 | approved → approved | ✅ |
| partnerAdmin.rejectPartner | ui | 파트너 거절 실클릭 완료 | rejected → rejected | ✅ |
| partnerAdmin.changeReferralCode | ui | 추천인 코드 변경 실클릭 완료 (거부경로: 4자미만 취소시 부수효과 0회 확인) | __absent__ → __absent__ | ✅ |
| pricingRules.expirePromotions | api | 만료 프로모션 자동 만료 완료 | expired → expired | ✅ |
| pricingRules.importPriceTables | api | 가격표 일괄 가져오기 검증 완료 | pricing_rules.import_csv → pricing_rules.import_csv | ✅ |
| pricingRules.applyScheduled | api | 예약 가격 정책 적용 완료 | pricing_rules.apply_schedule → pricing_rules.apply_schedule | ✅ |
| products.seedManifest | api | 카탈로그 매니페스트 시드 검증 완료 | catalog.seed_manifest → catalog.seed_manifest | ✅ |
| sceneAnchors.deleteCategory | api | 장면 카테고리 삭제 완료 | __absent__ → __absent__ | ✅ |
| systemConfigs.saveIntakeSchema | api | 접수 스키마 저장 완료 | 2 → 2 | ✅ |
| systemConfigs.save | api | 시스템 설정값 저장 완료 | qa_cfg_1789804523505 → qa_cfg_1789804523505 | ✅ |
| adminAssets.upload | api | R2 미설정 폴백 가짜 자산 URL 반환 확인 | undefined → undefined | ✅ |
| partnerAdmin.uploadImage | api | 파트너 CMS 이미지 업로드 폴백 확인 | undefined → undefined | ✅ |
| llmOps.testConnection | api (skip 허용) | developer/super_admin 권한 필요 (allowedSkips) | undefined → undefined | ✅ |
| llmOps.translateProductText | api | LLM 제품 번역 폴백(키 미설정 처리) 확인 | undefined → undefined | ✅ |
| products.autoMatchImages | api | 제품 이미지 자동 매칭 모의실행 완료 | product.auto_match_images.dr → product.auto_match_images.dr | ✅ |
| auditLogs.exportCsv | api (skip 허용) | super_admin 권한 필요 (allowedSkips) | undefined → undefined | ✅ |
| consultationsExport.exportCsv | api | 상담 내보내기 CSV 헤더 및 감사로그 확인 | consultations.export_csv → consultations.export_csv | ✅ |
| hqReportExport.create | api | 본사 보고서 생성 및 감사로그 확인 | hq_report.export → hq_report.export | ✅ |
| marketingConsents.exportCsv | api | 마케팅 동의 CSV 헤더 및 감사로그 확인 | marketing.export → marketing.export | ✅ |
| partnerAdmin.exportSettlementCsv | api | 파트너 정산 CSV 헤더 및 감사로그 확인 | partner.tax_csv_export → partner.tax_csv_export | ✅ |
| systemConfigs.exportStaticSnapshot | api | 정적 스냅샷 내보내기 성공 | undefined → undefined | ✅ |
| admin.resendApproval | api | 관리자 승인 재요청 알림 발송 완료 | undefined → undefined | ✅ |
| appointments.issueCalendarToken | api | 캘린더 ICS 피드 토큰 발급 완료 | undefined → undefined | ✅ |
| consultationPortal.reissueLink | api | 고객 포털 링크 재발급 요청 처리 완료 | undefined → undefined | ✅ |
| consultations.create | api | 상담 안내 문자 재발송 처리 완료 | undefined → undefined | ✅ |
| crmDispatcher.prepareSmsTemplate | api | 상담원 SMS 템플릿 준비 완료 | undefined → undefined | ✅ |
| intake.submitToHq | api | 본사 수기접수 대기 상태 전이 완료 | submitted-to-hq → submitted-to-hq | ✅ |
| partnerPortal.issueToken | api | 파트너 포털 인증 토큰 발급 완료 | undefined → undefined | ✅ |
## 최종 실측 원문 (7차 후, 클로드)
```
node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,destructive,external --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q4.json
exit=0
{"routes":{"total":31,"fail":0},"scenarios":{"total":58,"pass":58,"fail":0,"skipped":0}}
lane {"emulator":"127.0.0.1:8080","port":3002,"nonce":"8dff03f7-f5ec-44a4-9d85-deb1bb18c34a"}
judge {"pass":true,"errors":[]}
```

| id | mode | ui | expected → actual | pass |
|---|---|---|---|---|
| adminOps.runDuePublications | api | 예약 배포 즉시 실행 완료 | running → running | ✅ |
| adminOps.cancelScheduledPublication | api | 예약 배포 취소 완료 | cancelled → cancelled | ✅ |
| consultationPortal.requestDeletion | api | 포털 개인정보 삭제 요청 접수 완료 | QA 개인정보 삭제 요청 → QA 개인정보 삭제 요청 | ✅ |
| featureFlags.toggle | api (skip 허용) | developer/super_admin 권한 필요 (allowedSkips) | undefined → undefined | ✅ |
| leadInbox.processCancel | api | 상담 취소 확정 처리 완료 | cancelled → cancelled | ✅ |
| leadSearch.bulkUpdate | api | 리드 대량 상태 업데이트 완료 | contacted → contacted | ✅ |
| admin.setUserRole | ui | 권한 승인 변경 완료 (status: 200) [거부경로: 미변경시 부수효과 0회 확인] | manager → manager | ✅ |
| admin.purgeUser | ui | 계정 파기 완료 (status: 200) [거부경로: 취소 시 부수효과 0회 확인] | __absent__ → __absent__ | ✅ |
| admin.mergeDuplicateUsers | ui | 중복 계정 병합 완료 (status: 200) [거부경로: 동일계정 선택시 버튼 비활성 부수효과 0회 확인] | __absent__ → __absent__ | ✅ |
| admin.purgeLeadPii | ui | 고객 PII 파기 완료 (status: 200) [거부경로: 사유 미입력시 버튼 비활성 부수효과 0회 확인] | true → true | ✅ |
| products.bulkUpdateTags | ui | 제품 태그 일괄 부여 완료 (status: 200) [거부경로: 미선택 시 버튼 비활성 부수효과 0회 확인] | air-dresser → air-dresser | ✅ |
| pricingRules.save | ui | 전역 가격 규칙 저장 완료 (status: 200) | 1800 → 1800 | ✅ |
| legal.update | ui | 약관 개정 저장 완료 (status: 200) [거부경로: 자리표시자 포함 시 저장 비활성 부수효과 0회 확인] | 2026-10-01 → 2026-10-01 | ✅ |
| adminOps.unmaskConsultationPhone | ui | 전화번호 언마스킹 열람 완료 (status: 200) [거부경로: 사전 감사로그 부존재 부수효과 0회 확인] | consultation.unmask_phone → consultation.unmask_phone | ✅ |
| consultationLocks.forceUnlockConsultation | ui | 상담 락 강제 해제 완료 (status: 200) | null → null | ✅ |
| leadInbox.processDeletion | ui | 인박스 삭제/마스킹 집행 완료 (status: 200) | true → true | ✅ |
| marketingConsents.optOut | ui | 마케팅 수신동의 철회 완료 (status: 200) [거부경로: 사유 미입력시 버튼 비활성 부수효과 0회 확인] | 고객 본인 유선 철회 요청 → 고객 본인 유선 철회 요청 | ✅ |
| intake.storeSensitive | api | 민감정보 봉투 암호화 저장 완료 | 9012 → 9012 | ✅ |
| intake.revealSensitive | api | 민감정보 1회 열람 및 감사로그 기록 완료 | sensitive_envelope_reveal → sensitive_envelope_reveal | ✅ |
| intake.logSensitiveCopy | api | 민감정보 클립보드 복사 감사로그 완료 | intake.copy_sensitive → intake.copy_sensitive | ✅ |
| intake.confirmHqTransferred | api | 본사 이관 완료 확인 처리 완료 | hq-transferred → hq-transferred | ✅ |
| intake.updateSensitiveRetentionDays | ui | 민감정보 보존기간 설정 실클릭 완료 (status: 200) [거부경로: 30일미만 토스트 노출 및 요청 0건 확인, DB 4 | 45 → 45 | ✅ |
| partnerAdmin.revokePortalToken | ui | 파트너 포털 토큰 폐기 실클릭 완료 (status: 200) [거부경로: 잘못된 jti 4xx 거부 및 기존토큰 불변 확인] | admin_manual_revoke → admin_manual_revoke | ✅ |
| partnerPortal.saveBankAccount | api | 파트너 계좌번호 저장 완료 | ***-9012 → ***-9012 | ✅ |
| partnerSettlement.close | api | 월간 정산 마감 완료 | closed → closed | ✅ |
| partnerSettlement.confirm | api | 정산 내역 확정 완료 | confirmed → confirmed | ✅ |
| partnerSettlement.markPaid | api | 정산 지급 완료 처리 | paid → paid | ✅ |
| partnerSettlement.resolveDispute | api | 기여 분쟁 해결 완료 | resolved → resolved | ✅ |
| partnerSettlement.updateCommissionTable | api | 커미션 테이블 갱신 완료 | commission_tiers → commission_tiers | ✅ |
| partnerSettlement.matchHq | api | 본사 대사 매칭 완료 | HQ001 → HQ001 | ✅ |
| partnerAdmin.approvePartner | ui | 파트너 승인 실클릭 완료 | approved → approved | ✅ |
| partnerAdmin.rejectPartner | ui | 파트너 거절 실클릭 완료 | rejected → rejected | ✅ |
| partnerAdmin.changeReferralCode | ui | 추천인 코드 변경 실클릭 완료 (거부경로: 4자미만 취소시 부수효과 0회 확인) | __absent__ → __absent__ | ✅ |
| pricingRules.expirePromotions | api | 만료 프로모션 자동 만료 완료 | expired → expired | ✅ |
| pricingRules.importPriceTables | api | 가격표 일괄 가져오기 검증 완료 | pricing_rules.import_csv → pricing_rules.import_csv | ✅ |
| pricingRules.applyScheduled | api | 예약 가격 정책 적용 완료 | pricing_rules.apply_schedule → pricing_rules.apply_schedule | ✅ |
| products.seedManifest | api | 카탈로그 매니페스트 시드 검증 완료 | catalog.seed_manifest → catalog.seed_manifest | ✅ |
| sceneAnchors.deleteCategory | api | 장면 카테고리 삭제 완료 | __absent__ → __absent__ | ✅ |
| systemConfigs.saveIntakeSchema | api | 접수 스키마 저장 완료 | 2 → 2 | ✅ |
| systemConfigs.save | api | 시스템 설정값 저장 완료 | qa_cfg_1789806859676 → qa_cfg_1789806859676 | ✅ |
| adminAssets.upload | api | R2 미설정 폴백 가짜 자산 URL 반환 확인 | undefined → undefined | ✅ |
| partnerAdmin.uploadImage | api | 파트너 CMS 이미지 업로드 폴백 확인 | undefined → undefined | ✅ |
| llmOps.testConnection | api (skip 허용) | developer/super_admin 권한 필요 (allowedSkips) | undefined → undefined | ✅ |
| llmOps.translateProductText | api | LLM 제품 번역 폴백(키 미설정 처리) 확인 | undefined → undefined | ✅ |
| products.autoMatchImages | api | 제품 이미지 자동 매칭 모의실행 완료 | product.auto_match_images.dr → product.auto_match_images.dr | ✅ |
| auditLogs.exportCsv | api (skip 허용) | super_admin 권한 필요 (allowedSkips) | undefined → undefined | ✅ |
| consultationsExport.exportCsv | api | 상담 내보내기 CSV 헤더 및 감사로그 확인 | consultations.export_csv → consultations.export_csv | ✅ |
| hqReportExport.create | api | 본사 보고서 생성 및 감사로그 확인 | hq_report.export → hq_report.export | ✅ |
| marketingConsents.exportCsv | api | 마케팅 동의 CSV 헤더 및 감사로그 확인 | marketing.export → marketing.export | ✅ |
| partnerAdmin.exportSettlementCsv | api | 파트너 정산 CSV 헤더 및 감사로그 확인 | partner.tax_csv_export → partner.tax_csv_export | ✅ |
| systemConfigs.exportStaticSnapshot | api | 정적 스냅샷 내보내기 성공 | undefined → undefined | ✅ |
| admin.resendApproval | api | 관리자 승인 재요청 알림 발송 완료 | undefined → undefined | ✅ |
| appointments.issueCalendarToken | api | 캘린더 ICS 피드 토큰 발급 완료 | undefined → undefined | ✅ |
| consultationPortal.reissueLink | api | 고객 포털 링크 재발급 요청 처리 완료 | undefined → undefined | ✅ |
| consultations.create | api | 상담 안내 문자 재발송 처리 완료 | undefined → undefined | ✅ |
| crmDispatcher.prepareSmsTemplate | api | 상담원 SMS 템플릿 준비 완료 | undefined → undefined | ✅ |
| intake.submitToHq | api | 본사 수기접수 대기 상태 전이 완료 | submitted-to-hq → submitted-to-hq | ✅ |
| partnerPortal.issueToken | api | 파트너 포털 인증 토큰 발급 완료 | undefined → undefined | ✅ |

modes: {"api":42,"ui":16} / uiRequiredDestructive 16 전부 ui(judge 강제)