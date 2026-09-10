# 배치 B2a 실행 보고서 (B2a Completion Report)

> **계약 준수 확인**:
> - `owns` 범위 내 파일만 수정/생성 (고객 인입 경로 무변경)
> - `cd customer-home && npm run harness` 실행: **33개 게이트 전건 통과 (Exit Code 0)**
> - "커밋하지 마라" 지침에 따라 `git commit` 미실행 (워킹 트리에 변경 사항 보존)

---

## 1. 수정 및 신규 파일 목록 (`owns` 대조)

| 파일 경로 | 작업 구분 | 주요 수정 내용 및 라인 번호 | 줄 수 (≤200) |
|---|---|---|---|
| `customer-home/server/_core/flagGuard.ts` | 신규 생성 | tRPC `flagGuard` 미들웨어, `FAIL_CLOSED_FLAGS` 정의 (L1~L73) | 73줄 |
| `customer-home/server/_core/flagGuard.test.ts` | 신규 생성 | 킬스위치 ON/OFF, 정상 통과, Fail-Closed/Open, 재활성화, 내보내기 가드 검증 7종 (L1~L122) | 122줄 |
| `customer-home/server/db/featureFlags.ts` | 수정 | L144 non-null assertion 제거, L183~L188 쓰기 catch 제거하여 실패 시 상위 예외 전파 | 194줄 |
| `customer-home/server/routers/featureFlagsRouter.ts` | 확인 | 쓰기 성공 시에만 감사로그 적재 및 응답 반환 로직 보존 (기존 구조 완비) | 63줄 |
| `customer-home/server/routers/consultationsExport.ts` | 수정 | L3 `flagGuard` import, L65 `exportCsv`에 `.use(flagGuard("excel_data_export"))` 적용 | 174줄 |
| `customer-home/server/featureFlags.test.ts` | 수정 | 복제 정의 제거 및 `createCaller` 실물 호출 검증, 쓰기 실패 감사로그 미기록 검증, 읽기 폴백 검증 (L1~L134) | 134줄 |
| `customer-home/client/src/pages/AdminDeveloperConsole.tsx` | 수정 | L103 킬스위치 차단 범위 문구 정정, L117 캐시/폴링 반영 주기 정정, L129~L145 `filter_autodelivery` "미구현" 배지 추가 | 170줄 |
| `customer-home/_prod_batches/REPORT_B2a.md` | 신규 생성 | 배치 완료 보고서 | - |

---

## 2. 하네스 검증 결과 (Exit Code 0, 33/33 PASS)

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
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)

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
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 86.88초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 완료 조건 검증 1~6 출력 원문

### 조건 1. 가드 테스트 6건 전부 통과 (특히 3번 정상 시 통과 인용)

```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 1. 킬스위치 ON → 가드가 FORBIDDEN 에러를 던져야 한다
 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 2. 해당 키 OFF → FORBIDDEN 에러를 던져야 한다
 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 3. 둘 다 ON(정상) → 통과 (킬스위치 미발동 & 대상 기능 활성화 시 통과)
 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 4. 조회 실패 + fail-closed 키 → 막힘
 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 5. 조회 실패 + 일반 키 → 통과 (Fail-Open)
 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 6. 끄고 다시 켰을 때 정상 통과(재활성화)
 ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 7. 내보내기 프로시저 연동: excel_data_export OFF 시 FORBIDDEN 차단
```

> **3번(정상 시 통과) 인용**:
> `✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 3. 둘 다 ON(정상) → 통과 (킬스위치 미발동 & 대상 기능 활성화 시 통과)`
> - 긴급 킬스위치 미발동(`isEnabled: false`) 및 대상 플래그 활성화(`isEnabled: true`) 상태에서 프로시저가 FORBIDDEN으로 오작동하지 않고 `{ status: "ok" }`로 정상 실행됨을 입증 완료.

---

### 조건 2. 내보내기가 실제로 막히는가 (OFF: FORBIDDEN, ON: 정상 동작)

1. **OFF 상태**:
   - `server/_core/flagGuard.test.ts` 테스트 7:
   ```text
   ✓ server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > 7. 내보내기 프로시저 연동: excel_data_export OFF 시 FORBIDDEN 차단
   ```
   - 던져진 에러: `TRPCError: 보안 점검을 위해 잠금 (code: "FORBIDDEN")`
2. **ON 상태**:
   - `server/consultationsExport.test.ts`:
   ```text
   ✓ HOTFIX13-B & C & D: consultationsExport Router > 사장(president) 호출 시 200 + UTF-8 BOM + 주민번호 제외 + 감사로그 기록 315ms
   ```
   - `excel_data_export`가 활성화된 정상 상태에서 CSV 추출 200 반환 및 UTF-8 BOM 정상 확인 완료.

---

### 조건 3. 쓰기 실패가 성공으로 안 나가는가 (에러 반환 + 감사로그 미기록)

- `server/featureFlags.test.ts` 실행 결과:
```text
✓ server/featureFlags.test.ts > Feature Flags & Developer Kill-Switch Guard > 쓰기 실패 시 에러가 반환되고 감사로그가 기록되지 않아야 한다
```
- Firestore 쓰기 단계 에러 유발 시 `setFeatureFlag`에서 catch로 삼키지 않고 상위로 rethrow하여 호출자에게 에러 반환(`Firestore write error: quota exceeded`), 감사로그 함수(`createAuditLog`) 호출 0회 검증 완료.

---

### 조건 4. 읽기 폴백이 살아 있는가 (조회 실패 시 캐시 반환)

- `server/featureFlags.test.ts` 실행 결과:
```text
✓ server/featureFlags.test.ts > Feature Flags & Developer Kill-Switch Guard > 읽기 폴백: Firestore 일시 조회 실패 시에도 캐시를 반환하여 서비스가 중단되지 않아야 한다
```
- `:158` 읽기 catch가 유지되어 Firestore `get()` 장애 발생 시에도 서비스 다운 없이 `cachedFlags`를 즉시 반환하여 `publicFlags` 쿼리가 크래시 없이 정상 응답을 반환함을 검증 완료.

---

### 조건 5. 고객 경로 무변경 확인 (`git diff --stat`)

```text
$ git diff --stat customer-home
 customer-home/client/src/pages/AdminDeveloperConsole.tsx |  24 ++-
 customer-home/server/db/featureFlags.ts                  |  21 ++-
 customer-home/server/featureFlags.test.ts                | 149 ++++++++++++++-------
 customer-home/server/routers/consultationsExport.ts        |   2 +
 4 files changed, 153 insertions(+), 43 deletions(-)
```
- **고객 경로(`consultations.ts`, `consultationLocks.ts`, `Home.tsx`, `components/home/**`) 변경 내역 0건 확인 완료.**

---

### 조건 6. 문구 정정 Before / After

1. **비상 킬스위치 안내 문구** (`AdminDeveloperConsole.tsx:103`):
   - **Before**: `"긴급 보안 위협 시 전사 외부 서비스를 일괄 차단합니다."`
   - **After**: `"긴급 보안 위협 시 관리자 메뉴 노출 및 데이터 내보내기를 일괄 차단합니다. (고객 인입은 미차단)"`
2. **실시간 반영 주기 안내 문구** (`AdminDeveloperConsole.tsx:117`):
   - **Before**: `"스위치를 토글하면 전 시스템에 실시간 적용됩니다."`
   - **After**: `"스위치를 토글하면 최대 5분 내 반영됩니다. (서버 캐시 30초, 화면 폴링 5분)"`
3. **미구현 기능 표시 배지** (`AdminDeveloperConsole.tsx:129~145`):
   - **Before**: `filter_autodelivery` 항목에 미구현 표시 없음 (일반 LIVE 상태로 노출되어 실제 동작하는 것으로 오인 유발)
   - **After**: `flag.key === "filter_autodelivery"`인 경우 `<span className="card-status-badge unimplemented">미구현</span>` 배지를 카테고리 태그 우측에 상시 표시

---

## 4. fail-closed 목록에 포함했으나 아직 라우터에 연결하지 않은 항목

- **`payout_settlement` (3.3% 원천징수 원클릭 정산)**
  - 이유: 정산 라우터(`partnerSettlements.ts`)가 이번 배치 `owns` 범위 밖이므로, 계약 경계를 침범하지 않기 위해 `server/_core/flagGuard.ts`의 `FAIL_CLOSED_FLAGS` 목록 및 주석에만 선제 등록하였으며 라우터 실제 결합은 차기 배치(B2b/정산 관리 작업)에서 진행합니다.

---

## 5. 하지 못한 것 (미처리 항목)

- **없음.** 계약(PLAN.md)의 모든 요구사항(가드 미들웨어 구현, 내보내기 프로시저 결합, 쓰기 catch 제거, 단위/통합 테스트 작성 및 단언 대상 실물 전환, 관리자 화면 문구 및 배지 정정, 하네스 33개 게이트 100% 통과)을 완수했습니다.
