# PL-B5b 완료 보고서 — 리드 운영 권한·감사 보강

## 1. 수정한 파일 목록 (`owns` 대조)
- `customer-home/server/procedures/updateConsultationRequest.ts` (owns 일치, 168줄)
- `customer-home/server/routers/leadInbox.ts` (owns 일치, 197줄)
- `customer-home/server/routers/adminOps.ts` (owns 일치, 174줄)
- `customer-home/server/repo/tx-ledger.json` (owns 일치)
- `customer-home/scripts/admin-qa/scenarios/journey.mjs` (owns 일치)
- `customer-home/server/leadOps.b5b.test.ts` (owns 일치, 신규 182줄)
- `customer-home/server/adminOps.assign.test.ts` (owns 일치, 135줄)
- `customer-home/server/agent/agentConsentGuard.test.ts` (owns 일치, 155줄)
- `customer-home/server/branch.isolation.routers2.test.ts` (owns 일치, 200줄)
- `customer-home/server/db/contractedAt.writers.test.ts` (owns 일치, 208줄)
- `customer-home/server/idm2b.test.ts` (owns 일치, 435줄)
- `customer-home/server/idm2b2.test.ts` (owns 일치, 186줄)
- `customer-home/server/leadInbox.updateStage.test.ts` (owns 일치, 154줄)
- `_prod_batches/REPORT_PL-B5b.md` (owns 일치)

## 2. 항목별 판정
- **1. 범용 수정의 전이 검사**: PASS
  - `updateConsultationRequest.ts` 트랜잭션 내부에서 `canStatusTransition` 및 `assertTransition` 적용.
  - 현재 `leadStage` 등록값 미포함(`""`, 공백, 미등록값) 시 BAD_REQUEST 사전 차단.
  - 기존 `agent_pending_confirmation` CONFLICT 검사 순서 유지.
- **2. 선점 권한·감사 원자화 (`claimLead`)**: PASS
  - 현재 담당자(`assigneeId` / `assignedToUserId` 중 첫 비어있지 않은 값) 추출 및 타 상담원 배정 건 선점 시 `canChangeAssignee` 검증 후 FORBIDDEN 차단.
  - 트랜잭션 내부에서 `txAuditLog` 원자적 기록(`previousAssigneeId` 추가), 트랜잭션 외부 `createAuditLog` 제거.
  - `tx-ledger.json` 라인 번호 갱신(160줄).
- **3. 연락처 열람 사유·횟수 (`unmaskConsultationPhone`)**: PASS
  - `reason` 스키마 `z.string().trim().min(2).max(255)`로 필수화 및 자동 trim.
  - `assertRateLimit(\`unmask:${actorId}\`, { maxRequests: 30, windowMs: 3600000 })` 적용.
  - 감사 로그 저장 완료 후 번호 반환 보장.
- **4. QA 시나리오 정합**: PASS
  - `journey.mjs:185`: `new` -> `consulting` -> `won` 2단계 전이 호출로 정합.
  - `write-safe-adminOpsApi.mjs:64`: 신규 상담(new) -> `contacted` 전이로 이미 허용 전이(`canStatusTransition` 통과). 수정 불필요.
  - `write-safe-crm.mjs:114`: 호출 직전 리드를 `assigneeId: null, lockedBy: null, status: "new"`로 초기화하여 미배정 리드 선점이므로 규칙 통과. 수정 불필요.
- **5. 2라운드 보강: 트랜잭션 안 재검사 및 담당 필드 동기화**: PASS
  - `updateConsultationRequest` 및 `claimLead` 트랜잭션 내부 `assertLeadAccess` 재검사로 쓰기 전 지점/권한 불일치 차단.
  - `claimLead` 성공 시 `assigneeId`와 `assignedToUserId` 동시 업데이트.

## 3. verify 실제 출력 원문 (끝 30줄, exit code: 0)
```text
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)
  ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)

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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 223.94초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 처리하지 못한 항목
- 없음 (0건)

## 5. 범위 밖이라 안 고친 발견 사항
- 없음
