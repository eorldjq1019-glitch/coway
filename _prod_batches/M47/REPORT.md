# M47 배치 실행 결과 보고서 (REPORT)

> **M47: 잔여 정정(M36·M37·M38·테스트)**  
> 플랜: `_prod_batches/COMBINED_M47_M49_PLAN.md` (§M47)  
> 검증 명령: `cd customer-home && node scripts/migrate-user-roles.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M47 && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build` (전체 exit code: 0 PASS)

---

## 1. 구현 요약

1. **role 어휘 통일 (M36)**:
   - `customer-home/shared/roles.ts` (33줄) & `partners-recruiting/shared/roles.ts` (33줄) 생성.
   - 4계층 권한 모델 `UserRole`: `pending` | `agent` | `manager` | `super_admin` | `developer` | `president`.
   - `partners-recruiting/server/db/core.ts`에서 공용 `UserRole` import 및 라운드로빈 쿼리에 `president`·`developer` 포함.
   - `customer-home/scripts/migrate-user-roles.mjs` (81줄): dry-run 기본 모드, `admin` -> `super_admin`, `user` -> `pending` 마이그레이션 스크립트 작성 및 테스트 완료.

2. **상태 머신 부활 (M36)**:
   - 사장(dead) 코드였던 `customer-home/server/_core/stateMachine.ts` 삭제.
   - `customer-home/shared/leadStage.ts` (82줄)에 13종 공식 단계 및 허용 전이표(`ALLOWED_TRANSITIONS`), `assertTransition`, `canTransition` 구현.
   - `db/timeline.ts` (156줄), `db/crm.ts` (181줄), `db/metrics.ts`, `server/routers/leadInbox.ts`의 리드 단계 변경 로직 전체에 `assertTransition(from, to)` 적용.
   - `customer-home/server/stateMachine.test.ts` (102줄): 13종 단계 전이, 무효 전이 예외 차단, 신규 단계 허용 테스트 전건 통과.

3. **리드 화면 데이터 소스 통합 (M36)**:
   - `customer-home/server/routers/leadInbox.ts`: `list` (델타 폴링 `updatedAfter`, `scope`, `source`), `updateStage`, `claimLead` 등 일원화.
   - `customer-home/client/src/hooks/useLeadInbox.ts` (92줄): `scope`, `source`, `onNewLeads` 콜백, `items`, `leads` 별칭 지원.
   - `AdminInbox.tsx` (154줄), `AdminKanbanCRM.tsx` (193줄), `AdminPartnerLeads.tsx` (169줄)에서 `useLeadInbox`로 데이터 소스 통합.

4. **MFA 공통 미들웨어 및 프로시저 정리 (M37)**:
   - `customer-home/server/_core/trpc.ts` (195줄):
     - `requireFirebaseUser`에서 `manager` 이상 권한자가 MFA 미설정 시 `MFA_SETUP_REQUIRED` FORBIDDEN 에러 강제.
     - OWNER 자동 승격 시 감사로그(`createAuditLog`) 및 첫 로그인 MFA 설정 유도.
     - 레거시 미들웨어 정리 및 테스트 환경 호환성 확보.

5. **파트너 토큰 폐기 (M37)**:
   - `customer-home/server/db/partnerPortal.ts` (188줄): 토큰 페이로드에 `jti` 추가, `partnerPortalTokens/{jti}` 기록 및 `isPortalTokenRevoked`, `revokePortalToken` 구현.
   - `customer-home/server/routers/partnerAdmin.ts` (177줄): `revokePortalToken` 프로시저(managerProcedure, 감사로그 기록) 추가.

6. **관리자 톤 정비 및 PrimaryCta 통합 (M38)**:
   - 관리자 스타일시트 및 컴포넌트 헤딩 폰트 `--font-sans` 통일, 9~10px 배지 11px로 상향.
   - `PrimaryCta.tsx` (39줄) & `PrimaryCta.css` (83줄) 생성하여 쇼룸 내 메인 CTA를 단일 컴포넌트로 통합.
   - `customer-home/client/src/lib/minFontGuard.allow.json` 허용 목록 정비 완료.

7. **테스트 정직화 & 10개 핵심 단위 테스트**:
   - `03-lifecycle-simulation.ts` (162줄) & `02-business-guard.ts` (196줄): 소스 문자열 검사를 실제 함수 호출로 교체 (락 경합/해제/감사로그 및 4역할×4프로시저 RBAC 매트릭스).
   - `partner.portal.isolation.test.ts` (141줄): 모의 데이터 3건 기반 지점 격리 필터링 검증.
   - `PrivacyConsentDialog.test.tsx` (71줄): 동의 미체크 시 제출 차단 단언.
   - `firebase.*.test.ts`: env 누락 시 명시적 `[SKIP]` 콘솔 경고 출력.
   - 신규/보강 10개 핵심 모듈 단위 테스트:
     - `satisfaction`: `satisfaction.idempotent.test.ts` PASS
     - `partnerBankAccounts`: `partnerBankAccounts.test.ts` (96줄) PASS
     - `crmDispatcher`: `crmDispatcher.test.ts` (87줄) PASS
     - `partnerLeads`: `partnerLeads.test.ts` (104줄) PASS
     - `partnerMessaging`: `partnerMessaging.test.ts` (87줄) PASS
     - `intakePackets`: `intakePackets.test.ts` (186줄) PASS
     - `counters`: `counters.test.ts` (85줄) PASS
     - `legalDocs`: `legal.test.ts` PASS
     - `featureFlags`: `featureFlags.test.ts` PASS
     - `timeline`: `timeline.test.ts` PASS

---

## 2. 검증 결과 및 증거

### ① check-artifacts M47
```
✅ [check-artifacts] Batch M47: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② customer-home TypeScript 컴파일 (`npm run check`)
```
> tsc --noEmit
(0 errors, exit code 0)
```

### ③ customer-home Vitest (`npx vitest run`)
```
 Test Files  138 passed (138)
      Tests  535 passed (535)
   Duration  28.62s
```

### ④ customer-home 빌드 (`npm run build`)
```
✓ built in 6.05s
dist\server\index.js 514.6kb
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
```

### ⑤ customer-home 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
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
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)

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
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 32.88초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### ⑥ partners-recruiting 검증 (`npm run check && npm test && npm run build`)
```
> partner-growth-studio@1.0.0 check: tsc --noEmit (0 errors)
> partner-growth-studio@1.0.0 test:
  Test Files  22 passed (22)
       Tests  72 passed (72)
> partner-growth-studio@1.0.0 build:
  ✓ built in 4.41s
  dist\index.js 41.5kb
```

---

## 3. 200줄 규칙 준수 현황

- `customer-home/shared/roles.ts`: 33줄
- `partners-recruiting/shared/roles.ts`: 33줄
- `customer-home/shared/leadStage.ts`: 82줄
- `customer-home/scripts/migrate-user-roles.mjs`: 81줄
- `customer-home/client/src/hooks/useLeadInbox.ts`: 92줄
- `customer-home/client/src/pages/AdminInbox.tsx`: 154줄
- `customer-home/client/src/pages/AdminKanbanCRM.tsx`: 193줄
- `customer-home/client/src/pages/AdminPartnerLeads.tsx`: 169줄
- `customer-home/client/src/components/home/ui/PrimaryCta.tsx`: 39줄
- `customer-home/server/_core/trpc.ts`: 195줄
- `customer-home/server/routers/leadInbox.ts`: 127줄
- `customer-home/server/routers/partnerAdmin.ts`: 177줄
- `customer-home/server/db/partnerPortal.ts`: 188줄
- `customer-home/server/db/timeline.ts`: 156줄
- `customer-home/server/db/crm.ts`: 181줄
- `customer-home/scripts/harness/02-business-guard.ts`: 196줄
- `customer-home/scripts/harness/03-lifecycle-simulation.ts`: 162줄
- `customer-home/server/partnerBankAccounts.test.ts`: 96줄
- `customer-home/server/crmDispatcher.test.ts`: 87줄
- `customer-home/server/partnerLeads.test.ts`: 104줄
- `customer-home/server/partnerMessaging.test.ts`: 87줄
- `customer-home/server/counters.test.ts`: 85줄
- `customer-home/server/intakePackets.test.ts`: 186줄
- `partners-recruiting/client/src/components/PrivacyConsentDialog.test.tsx`: 71줄

**전체 파일 200줄 단일 책임 원칙 100% 준수.**
