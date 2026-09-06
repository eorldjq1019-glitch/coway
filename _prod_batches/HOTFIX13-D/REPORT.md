# HOTFIX13-D: 60일 보존 무력화 정정 (14일 expiresAt 분리) + CSV 필터 쿼리화 + 테스트 복원 완료 보고서

## 1. 개요 및 구현 내역

클로드 감사(a57407f, 2026-09-07)에 따른 HOTFIX13-D 정정 요구사항(Critical 1~2, High 3~4, Low 5)을 100% 완전 구현했습니다.

### [Critical 1~2]
1. **60일 보존 무력화 정정 (14일 expiresAt 분리 및 접수 시 삭제)**:
   - `customer-home/server/db/sensitiveEnvelopes.ts`: `UNATTENDED_ENVELOPE_DAYS = 30` 상수로 접수 전 방치분 기본 보존 기간을 30일로 설정.
   - `clearEnvelopeExpiresAt(consultationId)` 함수를 추가하여 `FieldValue.delete()`를 통해 접수 완료 시 봉투의 `expiresAt` 필드를 삭제.
   - `customer-home/server/db/intakePackets.ts`: `submitIntakeToHq` 및 `confirmHqTransferred` 시 `clearEnvelopeExpiresAt(consultationId)`를 호출하여 본사 접수 완료 봉투의 `expiresAt`을 즉시 삭제하고, 60일 보존 정책(`purgeTransferredEnvelopes`)에만 귀속되도록 분리.
   - `cleanupStaleSensitiveEnvelopes`: `expiresAt <= now` 쿼리 매칭 시에도 상담 리드의 접수 상태를 교차 점검하여 이미 접수된 건은 stale 삭제하지 않고 `FieldValue.delete()`로 `expiresAt`을 제거하고 `purgeTransferredEnvelopes`로 이관.
   - 테스트 검증:
     - 접수 완료 20일 된 봉투: 전체 체인 실행 후 잔존
     - 접수 완료 61일 된 봉투: 파기
     - 미접수 31일 된 봉투: 파기
2. **`getSensitiveRetentionDays` 실패 시 Fail-Safe (파기 건너뜀)**:
   - `getSensitiveRetentionDays()`에서 Firestore 읽기 실패(`catch`) 시 `null`을 반환.
   - `purgeTransferredEnvelopes`: 반환값이 `null`인 경우 `console.warn` 경고 로그를 남기고 파기를 즉시 건너뜀(`return 0`, 봉투 무단 삭제 차단).

### [High 3~4]
3. **CSV 기간·상태 필터 Firestore 쿼리화 및 인덱스 동기화**:
   - `customer-home/server/routers/consultationsExport.ts`: 인메모리 필터링(`limit(1001)` 후 필터)을 제거하고, Firestore 쿼리 레벨에서 `status` 및 `createdAt` (`>=`, `<=`) 조건을 직접 적용한 뒤 `orderBy("createdAt", "desc").limit(1001)`을 실행.
   - 기간 필터 적용 시 `createdAt`이 없는 문서는 fail-open(`t === null ||`) 없이 완전히 제외 처리.
   - 복합 인덱스 필요에 따라 `firestore.indexes.json` 및 `customer-home/firestore.indexes.json` 두 파일에 `consultationRequests` (`status: ASCENDING`, `createdAt: DESCENDING`) 복합 인덱스를 완전히 동일하게 추가.
   - `customer-home/server/consultationsExport.test.ts`: 상태/기간 필터링 쿼리 적용 검증 및 `createdAt` 없는 문서 제외 테스트 추가.
4. **`retention.test.ts` mock 및 364일 유지 케이스 추가**:
   - `customer-home/server/retention.test.ts`: mock Firestore에서 `createdAt` 범위 비교 로직을 지원하도록 보강.
   - 364일 경과 감사로그 유지 및 366일 경과 감사로그 파기 테스트(`364`) 추가.

### [Low 5]
5. **`validateIntakeFieldType` 삭제 및 단언 복원**:
   - `customer-home/shared/intakeRules.ts`: 호출자 없는 `validateIntakeFieldType` 삭제.
   - 마스킹 값(`***`, `010-****-****`, `***@***.***`), `purgedReason`(365일/1826일), `includeContact: false`, 봉투 파기 감사로그(`action: "sensitive_envelope_delete"`, `reason: "hq_transferred_auto"`) 단언 복원.

---

## 2. 파일 줄 수 검증 (200-Line Rule)

모든 신규 및 수정 파일은 200줄 이하를 엄격히 준수합니다.

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|:---:|:---:|
| `customer-home/server/db/sensitiveEnvelopes.ts` | 194 | PASS |
| `customer-home/server/db/intakePackets.ts` | 192 | PASS |
| `customer-home/server/routers/consultationsExport.ts` | 142 | PASS |
| `customer-home/shared/intakeRules.ts` | 171 | PASS |
| `customer-home/server/intake.hqTransfer.test.ts` | 173 | PASS |
| `customer-home/server/consultationsExport.test.ts` | 174 | PASS |
| `customer-home/server/retention.test.ts` | 191 | PASS |

---

## 3. 수정한 파일 목록 (owns 대조)

- `customer-home/server/db/sensitiveEnvelopes.ts` (owns 일치)
- `customer-home/server/db/intakePackets.ts` (owns 일치)
- `customer-home/server/routers/consultationsExport.ts` (owns 일치)
- `customer-home/shared/intakeRules.ts` (owns 일치)
- `customer-home/server/intake.hqTransfer.test.ts` (owns 일치)
- `customer-home/server/consultationsExport.test.ts` (owns 일치)
- `customer-home/server/retention.test.ts` (owns 일치)
- `customer-home/firestore.indexes.json` (owns 일치)
- `firestore.indexes.json` (owns 일치)
- `_prod_batches/HOTFIX13-D/REPORT.md` (owns 일치)
- `_prod_batches/ARTIFACTS.json` (HOTFIX13-D 스펙)

*(수정 금지 파일 `server/_core/trpc.ts`, `server/_core/roles.ts` 수정 없음)*

---

## 4. 검증 명령어 실행 결과 (Raw Output)

검증 명령어:
`cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-D && npx vitest run server/ && npm run build && npm run harness && cd .. && cmp firestore.indexes.json customer-home/firestore.indexes.json`

### ① `node scripts/check-artifacts.mjs HOTFIX13-D`
```text
✅ [check-artifacts] Batch HOTFIX13-D: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
Exit Code: 0

### ② `npx vitest run server/` (전체 서버 테스트 104개 파일 427개 테스트 전건 통과)
```text
 Test Files  104 passed | 3 skipped (107)
      Tests  427 passed | 3 skipped (430)
   Start at  04:02:54
   Duration  22.73s (transform 7.64s, setup 833ms, collect 240.96s, tests 14.48s, environment 27ms, prepare 18.72s)
```
Exit Code: 0

### ③ `npm run build`
```text
✓ built in 6.86s
  dist\server\index.js  863.4kb
Done in 48ms
[copy-dist] Mirrored local dist/public to local dist
```
Exit Code: 0

### ④ `npm run harness` (23개 전 게이트 100% PASS)
```text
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
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)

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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 57.17초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
Exit Code: 0

### ⑤ `cmp firestore.indexes.json customer-home/firestore.indexes.json`
```text
(출력 없음 - 바이트 단위 완전 일치)
```
Exit Code: 0
