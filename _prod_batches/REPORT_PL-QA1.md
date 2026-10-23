# PL-QA1 작업 완료 보고서

## 1. 수정한 파일 목록 (`owns` 대조)
- `customer-home/shared/testAccount.ts`: `isSystemUser` 함수 추가 (`systemAccount: true`, `.local` 이메일, `qa-system-` 접두어 openId/id 통합 판정)
- `customer-home/shared/testAccount.test.ts`: `isSystemUser` 단위 테스트 6건
- `customer-home/server/db/admin.users.ts`: `toPublicUser` 매핑 시 `systemAccount: isSystemUser(d)` 처리 및 `listUsers` 캐시/조회 경로에서 시스템 계정 완전 제외
- `customer-home/server/routers/admin.ts`: `listUsers` 조회 결과에서 `systemAccount` 계정 항상 제외 필터링 적용
- `customer-home/server/systemAccount.hidden.test.ts`: 개발자 화면에서도 점검/시스템 계정 숨김 단언 업데이트 (기존 super_admin 계정은 유지)
- `customer-home/server/db/assignableGuard.ts`: `assertAssignableUser`에서 `isSystemUser` 단일 검사로 전환
- `customer-home/server/db/assignCandidates.ts`: `pickAssignCandidates`에서 `isSystemUser` 단일 검사로 전환
- `customer-home/server/db/attendance.ts`: `listOnDutyAgents`에서 `isSystemUser` 단일 검사로 전환
- `customer-home/server/db/autoAssign.ts`: 트랜잭션 내부 `isSystemUser` 단일 검사로 전환
- `customer-home/server/db/partnerLeads.ts`: `listStaffUsers`에서 `isSystemUser` 단일 검사로 전환
- `customer-home/server/db/analyticsLeads.ts`: `computeAgentPerformanceMetrics`에서 `isSystemUser` 및 `qa-system-` 접두어 계정을 사전 제외 집합으로 추출하고 users 루프와 leads 루프 양쪽에서 배제
- `customer-home/server/db/analyticsLeads.qa1.test.ts`: 상담원 순위 집계 시 점검 계정 제외 및 배정 리드 존재 시에도 순위 미노출 단위 테스트
- `customer-home/server/systemUser.qa1.test.ts`: 통합 검증 (직원 목록, assignees, 세컨드잡 staffUsers, 출근 현황, 배정 후보에서 점검 계정 제외 검증)
- `partners-recruiting/server/db/systemUser.ts`: 앱 간 직접 import 금지 원칙에 따라 `isSystemUser` 독립 모듈 구현
- `partners-recruiting/server/systemUser.qa1.test.ts`: 파트너스 앱 내 `isSystemUser` 단위 테스트
- `partners-recruiting/server/db/operations.ts`: `listStaffUsers` 및 `listAllUsersForAdmin`에서 `isSystemUser` 필터링 적용
- `_prod_batches/REPORT_PL-QA1.md`: 본 보고서

모든 수정/신규 파일은 `PLAN.md`의 `owns` 목록 내에만 존재하며, 파일 라인 수는 200줄 이내(엄격 준수) 및 UTF-8 No BOM 규격을 만족합니다.

---

## 2. `verify` 명령의 실제 실행 결과와 exit code
실행 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm run check && npm run harness && npm test`
Exit Code: 0 (전체 게이트 및 테스트 100% PASS)

### customer-home 하네스 검증 출력 (마지막 30줄)
```
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 224.05초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### partners-recruiting 하네스 및 전체 테스트 검증 출력 (마지막 30줄)
```
| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 10.18s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 2.33s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 2.70s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 2.71s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 2.42s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 12.74s | `npm run build` |
| 7 | brand | ✅ PASS | 0.48s | `npm run check:brand` |
| 8 | test | ✅ PASS | 16.44s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.09s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 3.51s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 1.15s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

Test Files  109 passed (109)
     Tests  544 passed (544)
  Duration  35.01s
```

---

## 3. 처리하지 못한 항목
- 없음 (계획된 1, 2, 2-1, 2-2, 3, 4 항목 모두 100% 이행 완료)

---

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)
- `scripts/unassign-system-accounts.mjs`: `isSystemUser` 로직이 스크립트 내부에 인라인되어 있으나, 계약의 `하지 마라` 규정("scripts/ 수정 금지")에 따라 수정하지 않음.
