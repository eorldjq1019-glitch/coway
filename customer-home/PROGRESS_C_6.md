# PROGRESS_C_6

- [x] [시작] COWAY-FIX-C-6 작업 착수 (cwd: customer-home/server)
- [x] [항목 1] 소유권 판정 통일: `db/partnerPortal.ts` referralCodeOwner 헬퍼 단일화, 부재 시 FORBIDDEN, branchId 불일치 FORBIDDEN
- [x] [항목 2] 테스트 9건 초록 완료: referralCodes 픽스처 partnerId 적용, issueToken 정상 발급 통과 1건 / 타 소유 FORBIDDEN / partnerId 부재 FORBIDDEN / 문서 없음 NOT_FOUND / db 쪽 요약 조회 타 파트너 FORBIDDEN / branchId 불일치 FORBIDDEN
- [x] [항목 3] `db/partnerSettlements.ts:178` limit(500) 절단 삭제 확인 및 fetchAllDocs documentId+startAfter 루프 검증, 파일 198줄 유지
- [x] [항목 4] `db/partnerSettlements.ts:156` `if (!s?.ref) s.ref = d.ref;` 삭제 유지, `partnerSettlements.test.ts` 및 `settlement.server-truth.test.ts` 목의 `ref.get()` 반환에 `ref` 포함 완료
- [x] [항목 5] 커서 테스트 201건 -> 501건(2페이지) 확장 및 `startAfter` 호출 >= 1회 단언 통과
- [x] [항목 6] REPORT_COWAY_FIX_C_6.md 작성 완료
