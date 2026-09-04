# M35b: 정산 CSV 정직화 검증 보고서

## 1. 개요 및 구현 내역
1. **파트너 정산 계좌 암호화 수집 및 조회**:
   - `shared/kst.ts`: KST(UTC+9) 날짜 유틸리티 `monthKeyKst`, `ymdKst`, `toKstDate` 구현 (Firestore Timestamp 및 UTC/KST 경계 완벽 처리).
   - `server/db/partnerBankAccounts.ts`: `savePartnerBankAccount` (AES-256-GCM 암호화 및 `***-1234` 마스킹), `getPartnerBankAccountMasked`, `revealPartnerBankAccount` (president 권한 및 WORM 감사로그 영구 기록), `getDecryptedBankAccountForExport` 구현.
   - `server/routers/partnerPortal.ts`: `saveBankAccount`, `getBankAccount` (publicProcedure, 포털 토큰 검증, 은행명 enum + 계좌번호 검증).
   - `scripts/harness/public-procedures.json`: `partnerPortal.getBankAccount`, `partnerPortal.saveBankAccount` 등록.
2. **정산 CSV 내역 정직화 & KST 월별 필터**:
   - `server/db/partnerSettlementExport.ts`:
     - 하드코딩된 은행 및 계좌(`국민은행`, `123-****-5678`) 완전 제거.
     - `exportPartnerSettlementCsv`: `monthKeyKst(u.createdAt) === ym` 기반으로 해당 월 실적만 필터링.
     - 계좌는 암호화 봉투에서 복호화하여 주입. 미등록 파트너는 `계좌 미등록`으로 표기하고 `unregisterCount` 및 `summary` ("미등록 N명") 반환.
     - `getMonthlySettlementSummary`: 에이전트 프로시저에서 민감정보 누출 방지 및 `monthKeyKst` 기준 실적 집계.
   - `server/routers/partnerAdmin.ts`:
     - `exportSettlementCsv`: `firebaseAgentProcedure` -> `presidentProcedure`로 권한 상향.
     - `revealBankAccount`: `presidentProcedure` 신설 (대표 권한 복호화 및 감사로그).
     - `settlementSummary`: 기본 `yearMonth`를 `monthKeyKst()`로 설정.
3. **클라이언트 파트너 포털 화면**:
   - `client/src/components/partner/PartnerBankAccountCard.tsx`: 마스킹된 계좌(`***-1234`) 표시, 안전한 암호화 등록 폼 및 변경 기능.
   - `client/src/pages/PartnerPortal.tsx`: 파트너 전용 포털 화면. 유입 실적, 계약 수, 정산 계좌 카드, 유입 고객 상담 현황 표시.
4. **테스트 가드 추가**:
   - `server/partnerSettlementExport.test.ts`: KST 기준 다른 달 usage 제외 검증, 계좌 미등록 표기 및 summary 요약 검증, 하드코딩 `123-****-5678` 부재 검증.
   - `shared/kst.test.ts`: KST 1일 00:30 (UTC 전월 말) 경계 검증 및 형식 검증.
   - 모든 신규 및 수정 파일 200줄 이하 엄격 유지.

---

## 2. 검증 명령 실행 결과 원문 (Full Raw Output)

### (1) `npm run check`
```text
> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit code: 0
```

### (2) `npx vitest run`
```text
 Test Files  113 passed | 3 skipped (116)
      Tests  447 passed | 3 skipped (450)
   Start at  11:39:57
   Duration  11.08s (transform 5.38s, setup 0ms, collect 101.75s, tests 2.07s, environment 27ms, prepare 15.32s)
Exit code: 0
```

### (3) `node scripts/harness/scan-public-procedures.mjs`
```text
✅ [PASS] 공개 프로시저 허용목록 검증 완료 (총 40개 공인 프로시저 확인)
Exit code: 0
```

### (4) `node scripts/check-artifacts.mjs M35b`
```text
✅ [check-artifacts] Batch M35b: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit code: 0
```

### (5) `npm run harness`
```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 138), client/src/components/home/ConsultDialog.tsx (182 -> 181), server/db/catalogTypes.ts (205 -> 143), server/seedProducts.ts (225 -> 32)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ⚠️  SKIP(네트워크 불가) : 의존성 보안 감사 (npm audit high 0건)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 19개 게이트 중 19개 통과 / 0개 실패 (소요 시간: 49.73초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit code: 0
```
