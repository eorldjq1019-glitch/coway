# COWAY FIX D 완료 보고서 (운영·내보내기·크론)

- **작업 일시**: 2026-09-14
- **대상 저장소**: `customer-home`
- **계약 문서**: `PLAN.md` (`risk: medium`)
- **기반 검수 문서**: `../_prod_batches/GO_LIVE_CHECK/review/review_d.txt`

---

## 1. 6개 항목 수정 요약

### ① storageProxy 서명 URL 및 접근 제어 (`server/_core/storageProxy.ts`, `server/storageProxy.test.ts`)
- **배경 및 결함**: 단순 차단 목록만 존재하여 의도치 않은 비공개 R2 버킷 파일이 서명 URL 리다이렉트로 노출될 위험 및 브라우저 캐싱 문제.
- **조치 사항**:
  - `ALLOWED_STORAGE_PREFIXES = ["public/", "scenes/", "products/", "partners/public/"]` 허용 prefix 상수 적용.
  - `BLOCKED_STORAGE_PREFIXES = ["auditLogs/", "hq-reports/", "admin-assets/", "internal/"]` 명시적 차단 prefix 적용.
  - 경로 순회(`..`, `%2e%2e`) 탐지 시 즉시 400 Bad Request 반환.
  - 허용되지 않은 prefix 또는 차단 대상 prefix 접근 시 즉시 `403 Forbidden` 반환 및 `Cache-Control: no-store` 헤더 설정.
  - 정상 서명 URL 리다이렉트(307) 응답에도 `Cache-Control: no-store` 헤더를 설정하여 서명 URL 캐시 방지.
- **테스트**: `auditLogs/x.ndjson` 등 차단 403 검증, `products/...` 등 허용 prefix 307 검증, `..` 순회 400 검증 완료.

### ② XLSX 수식 인젝션 방어 (`server/routers/hqReportExport.ts`, `server/hqReportExport.test.ts`)
- **배경 및 결함**: 엑셀(XLSX) 내보내기 시 셀 내용이 `=`, `+`, `-`, `@` 등으로 시작할 경우 스프레드시트 수식 실행 취약점(CSV/Formula Injection) 발생 가능.
- **조치 사항**:
  - `escapeXlsxCell(val: unknown): unknown` 유틸리티 함수 구현 및 수출.
  - 문자열 셀 값이 `=`, `+`, `-`, `@`, `\t`, `\r`로 시작하는 경우 선행 작은따옴표(`'`)를 부착하여 텍스트 리터럴로 강제 이스케이프.
  - `hqReportExport.ts` 내 XLSX 셀 쓰기 반복문 전체에 `escapeXlsxCell` 적용.
- **테스트**: `=1+1` 문자열이 `XlsxPopulate` 셀에 `'=1+1`로 안전하게 삽입되는지 검증 완료.

### ③ 오류 수집 라우트 PII 마스킹 및 상한 (`server/_core/clientErrorRoute.ts`, `server/db/clientErrors.ts`, `server/clientErrorRoute.test.ts`)
- **배경 및 결함**: 클라이언트 에러 페이로드 내 민감 개인정보(PII: 전화번호, 이메일, 주민등록번호)가 가공되지 않고 DB에 저장될 위험 및 페이로드 크기 상한 부재.
- **조치 사항**:
  - `clientErrorRoute.ts`: 본문 크기 상한을 기존 16KB에서 32KB(`limit: "32kb"`)로 정합화.
  - `clientErrors.ts`: `maskErrorPii(text: string)` 함수 구현 (전화번호 `010-****-5678`, 이메일 `us***@domain`, 주민번호 `900101-*******` 마스킹).
  - DB 적재 전 `message` 2KB(2048자), `stack` 8KB(8192자), `url`/`userAgent` 1KB(1000자)로 절삭 및 `maskErrorPii` 적용.
- **테스트**: 전화번호/이메일/주민번호가 포함된 에러 페이로드가 마스킹되어 DB에 저장되는지, 32KB 초과 시 413 페이로드 에러 반환되는지 검증 완료.

### ④ 크론 일일/야간 작업 결과 추출 정합화 (`server/_core/cronRoutes.ts`, `server/cronRoutes.test.ts`)
- **배경 및 결함**: `purgeAuditLogs()`가 `{ deleted, archived }` 객체를 반환할 때 `deletedCount`가 숫자로 정확히 매핑되지 않거나 nightly count 체인에서 `deleted` 누락 가능성. 에러 캡처 시 비동기 누락 가능성.
- **조치 사항**:
  - line 56: `deletedCount: typeof purgeRes === "number" ? purgeRes : (purgeRes?.deleted ?? 0)`로 확실한 숫자형 추출.
  - line 68: nightly count 추출 체인에 `r.deleted` 추가.
  - 모든 에러 기록 단계에서 `await captureServerError(...)`를 일관되게 `await` 처리.
- **테스트**: purge 결과 `{ deleted: 3 }` 전달 시 count 3 정상 반영 검증 완료.

### ⑤ 감사 로그 커버리지 테스트 행위 기반 전환 (`server/auditCoverage.test.ts`)
- **배경 및 결함**: 정적 파일의 단순 문자열 grep 기반 검증은 실제 런타임 감사 로그 기록 누락을 잡지 못함.
- **조치 사항**:
  - `createAuditLog` 스파이와 각 mutation 라우터를 모의 호출하여 실제로 감사 로그가 기록되는지 행위 기반(Behavioral) 테스트로 전환 (`llmOps.testConnection`, `partnerSettlementRouter.close`).
  - `llmOps.ts:84-140` (`translateProductText`)의 감사 로그 누락 결함은 본 배치의 `owns` 밖이므로 `it.todo`로 등록하여 누락 상태를 명시하고 테스트 스위트 정상 통과 유지.
- **테스트**: 5개 테스트 (4 passed, 1 todo) 통과.

### ⑥ WORM 감사 로그 정책 주석 정정 (`server/db/auditLogs.ts`)
- **배경 및 결함**: 365일 경과 로그 삭제가 WORM 원칙 위반처럼 보이나, 실제로는 사장님 정책(5년 법정 보관, 365일 후 R2 콜드 아카이브로 안전 이관 및 무결성 검증 후 삭제)에 따른 합법적 라이프사이클임.
- **조치 사항**:
  - 코드 로직 무변경.
  - 상단 주석을 `"수정 불가. 365일 경과 문서는 R2 이관·검증 후 삭제(5년 보관, 사장님 정책 2026-09-12)"`로 정정.

---

## 2. storageProxy 허용 prefix 근거 및 분석

`server/_core/storageProxy.ts`에 정의된 `ALLOWED_STORAGE_PREFIXES`:
- `public/`: 정적 공개 자산 (쇼룸 공용 이미지, 배너 등)
- `scenes/`: 3D 쇼룸 씬 데이터 및 glb/gltf 파일
- `products/`: 제품 카탈로그 이미지 (`seedProducts.data.ts`, `productImageFallback.server.ts` 연계)
- `partners/public/`: 파트너스 리크루팅 공용 소개/가이드 자료

**명시 차단 목록 (`BLOCKED_STORAGE_PREFIXES`)**:
- `auditLogs/`: WORM 감사 로그 아카이브 NDJSON
- `hq-reports/`: 본사 리포트 엑셀/데이터
- `admin-assets/`: 관리자 전용 비공개 업로드 자산
- `internal/`: 서버 내부 설정 및 상태 파일

---

## 3. 누락된 감사 로그 목록 (Missing Audit Coverage)

- **위치**: `server/routers/llmOps.ts:84-140` (`translateProductText` mutation)
- **현황**: 번역 실행 mutation 호출 시 `createAuditLog` 호출이 누락되어 있음.
- **사유**: `server/routers/llmOps.ts`는 현재 PLAN 계약의 `owns` 목록 밖이며 병렬 배치 충돌 방지를 위해 임의 수정하지 않고 `server/auditCoverage.test.ts`에 `it.todo("llmOps.translateProductText missing createAuditLog call (defect in review_d.txt)")`로 기록함.

---

## 4. 200줄 단일 책임 원칙 준수 확인

수정된 11개 파일의 라인 수 전수 검사 (기준: <= 200줄):
1. `server/_core/storageProxy.ts`: 98줄 (PASS)
2. `server/storageProxy.test.ts`: 134줄 (PASS)
3. `server/routers/hqReportExport.ts`: 186줄 (PASS)
4. `server/hqReportExport.test.ts`: 176줄 (PASS)
5. `server/_core/clientErrorRoute.ts`: 104줄 (PASS)
6. `server/db/clientErrors.ts`: 196줄 (PASS)
7. `server/clientErrorRoute.test.ts`: 196줄 (PASS)
8. `server/_core/cronRoutes.ts`: 189줄 (PASS)
9. `server/cronRoutes.test.ts`: 200줄 (PASS)
10. `server/auditCoverage.test.ts`: 135줄 (PASS)
11. `server/db/auditLogs.ts`: 35줄 (PASS)

---

## 5. 원본 검증 출력 (Raw Command Outputs)

### ① `git diff --stat` (11개 owns 파일)
```text
 customer-home/server/_core/clientErrorRoute.ts |  23 +++--
 customer-home/server/_core/cronRoutes.ts       |  32 +++---
 customer-home/server/_core/storageProxy.ts     |  33 ++++++-
 customer-home/server/auditCoverage.test.ts     |  64 +++++++++++-
 customer-home/server/clientErrorRoute.test.ts  | 129 ++++++++++++-------------
 customer-home/server/cronRoutes.test.ts        |  41 ++++----
 customer-home/server/db/auditLogs.ts           |   2 +-
 customer-home/server/db/clientErrors.ts        |  33 ++++---
 customer-home/server/hqReportExport.test.ts    |  35 ++++++-
 customer-home/server/routers/hqReportExport.ts |  13 ++-
 customer-home/server/storageProxy.test.ts      |  79 ++++++++++++++-
 11 files changed, 353 insertions(+), 131 deletions(-)
```

### ② `npm run check` (TypeScript 엄격 컴파일)
```text
> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit code: 0
```

### ③ `npx vitest run server/storageProxy.test.ts server/hqReportExport.test.ts server/clientErrorRoute.test.ts server/cronRoutes.test.ts server/auditCoverage.test.ts`
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/storageProxy.test.ts (4 tests) 70ms
 ✓ server/auditCoverage.test.ts (5 tests | 1 skipped) 1357ms
   ✓ M34d: Audit Log Coverage & MFA Enforcement > 2. Verifies mutation procedures behaviorally invoke createAuditLog spy when executed 1339ms
 ✓ server/cronRoutes.test.ts (9 tests) 68ms
 ✓ server/clientErrorRoute.test.ts (8 tests) 84ms
 ✓ server/hqReportExport.test.ts (5 tests) 2943ms
   ✓ hqReportExport router > 3. 대표 정상 추출, 암호화 엑셀, 단일 사용 토큰 및 R2 즉시 삭제 1009ms
   ✓ hqReportExport router > 4. 1000건 초과 시 truncated: true 반영 928ms
   ✓ hqReportExport router > 5. XLSX 셀 수식(=, +, -, @, \t, \r) 이스케이프 방어 (=1+1 -> '=1+1) 999ms

 Test Files  5 passed (5)
      Tests  30 passed | 1 todo (31)
   Start at  12:32:55
   Duration  5.22s (transform 1.70s, setup 82ms, collect 7.11s, tests 4.52s, environment 1ms, prepare 1.27s)
Exit code: 0
```

### ④ `npm run harness` (35/35 게이트 통과)
```text
> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12224개 키 검사 완료 (위반 0건)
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
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 62.08초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit code: 0
```
