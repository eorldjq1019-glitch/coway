# HOTFIX9-F 완료 보고서: D 검수 불합격 정정 (i18n 게이트 allowlist 제거·baseline 재산정, VITEST 분기 제거, 감시 테스트 실효화)

## 1. 개요 및 구현 내역

HOTFIX9-D 검수 불합격 사유 6종을 외과적으로 전수 수정하고 하네스 23/23 완전 복구를 달성했습니다.

### ① `check-i18n.mjs` allowlist 제거 및 검사 범위 정상화 (True Widening)
- `isCustomerSurface()` 및 관련 허용목록(경로 4종, 정규식 4종)을 전면 삭제했습니다.
- 검사 대상을 `client/src/**/*.tsx` 전체로 복원(단위/통합 테스트 파일 제외)했습니다.
- 스캐너 함수를 `scanKoreanLiterals(target)`로 모듈 레벨에서 export하여 감시 테스트가 직접 스캐너를 호출해 판정할 수 있도록 리팩토링했습니다 (200줄 룰 준수: 196줄).
- **스캔 범위 및 위반 수 전후 비교**:
  - 인위적 필터(`isCustomerSurface`) 적용 시: **473건** (기준선 484건 이내 편법 통과)
  - 필터 제거 후 `client/src/**/*.tsx` 전체 스캔 시: **2,551건**
  - 신규 baseline: `scripts/harness/baseline.json`의 `maxCustomerTsxKoreanLiterals`를 **2551**로 정직하게 재산정 완료 (래칫 악화 차단).

### ② `scripts/check-i18n.test.mjs` 감시 테스트 실효화 (토톨로지 제거)
- 소스 코드 문자열 부재 grep 검사를 전면 삭제했습니다.
- 임시 디렉터리에 `AdminFoo.tsx`(한글 1개)와 `Bar.tsx`(0개)를 직접 생성하고 `scanKoreanLiterals(tmpDir)`를 호출하여 위반 1건이 `AdminFoo.tsx`로 정확히 감지·보고되는지 동작 수준에서 실효성 있게 단언하도록 개편했습니다.

### ③ `scripts/export-static-snapshot.mjs` VITEST 환경변수 분기 제거
- 코드 내 `if (!process.env.VITEST)` 분기를 완전히 도려내고, `exportStaticSnapshot(outputPath = snapshotFile)` 형태로 출력 경로 주입을 허용하도록 리팩토링했습니다.
- `scripts/export-static-snapshot.test.mjs`에서 임시 파일 경로를 넘겨 실제 파일 생성 여부 및 등록비 키 부재를 검증하도록 수정했습니다.

### ④ `shared/sceneSlots.test.ts` 다각형 검사 대조군(Negative Control) 추가
- 실제 `SCENE_UNIT_POLYGON` 좌표를 기준으로 다각형 바깥 좌표(`{ xPct: 1, yPct: 1 }`)를 넣은 가짜 슬롯이 검사에 명확히 실패(`expect(inside).toBe(false)`)하는 대조 케이스를 추가했습니다.

### ⑤ `client/src/components/home/ProductJsonLd.test.tsx` 정규 복원
- 최상단 `// @vitest-environment jsdom` 적용 및 실제 `jsdom` 환경 활성화.
- 가짜 `(globalThis as any).document` 스텁을 삭제하고 `@testing-library/react`의 `render`를 복원했습니다.
- XSS 단언을 완화 이전 규격인 `expect(content).not.toContain("</script>")`로 완전 복원했습니다.

### ⑥ `scripts/harness/check-indexes.test.mjs` vitest 전환
- 잔여 `node:test` / `node:assert` 3개 케이스를 vitest(`test`, `expect`)로 1:1 변환하여 vitest 단일 러너 체계를 완성했습니다.

---

## 2. 검증 실행 결과 (Raw Output)

### ① check-artifacts HOTFIX9-F
```
> node scripts/check-artifacts.mjs HOTFIX9-F
✅ [check-artifacts] Batch HOTFIX9-F: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② 단위 및 통합 테스트 실행 (vitest)
```
> npx vitest run scripts/ shared/sceneSlots.test.ts client/src/components/home/ProductJsonLd.test.tsx

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ scripts/export-static-snapshot.test.mjs (1 test) 25ms
 ✓ shared/sceneSlots.test.ts (6 tests) 7ms
 ✓ scripts/check-i18n.test.mjs (2 tests) 23ms
 ✓ scripts/check-artifacts.test.mjs (10 tests) 118ms
 ✓ scripts/r2-upload-products.test.mjs (17 tests) 13ms
 ✓ scripts/harness/check-indexes.test.mjs (3 tests) 146ms
 ✓ scripts/build-i18n-shells.test.mjs (4 tests) 184ms
 ✓ client/src/components/home/ProductJsonLd.test.tsx (3 tests) 27ms

 Test Files  8 passed (8)
      Tests  46 passed (46)
   Start at  00:37:09
   Duration  1.85s (transform 407ms, setup 108ms, collect 959ms, tests 543ms, environment 1.01s, prepare 1.29s)
```

### ③ check-i18n 단독 검증 (재산정 baseline 기준)
```
> node scripts/check-i18n.mjs
[check-i18n] 동적 키 제외        : 20건 (${} 포함 템플릿 리터럴)
[check-i18n] 코드→사전 누락     : 0건 / 허용: 0건
[check-i18n] 언어별 미번역       : 0건 / 허용: 0건
[check-i18n] 비-ko 한글 복사     : 0건 (목표: 0)
[check-i18n] 고객 TSX 한글 리터럴: 2551건 / 기준: 2551건
✅ [check-i18n] 모든 다국어 검사 통과
```

### ④ npm run harness 전체 검증 (23/23 PASS)
```
> node scripts/harness.mjs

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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 38.75초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 수정 파일 목록 및 owns 준수 확인

### 수정한 파일 목록 (`owns` 전수 대조)
- `customer-home/scripts/check-i18n.mjs` (수정, `owns` 포함, 196줄 <= 200줄)
- `customer-home/scripts/check-i18n.test.mjs` (수정, `owns` 포함, 38줄 <= 200줄)
- `customer-home/scripts/export-static-snapshot.mjs` (수정, `owns` 포함, 97줄 <= 200줄)
- `customer-home/scripts/export-static-snapshot.test.mjs` (수정, `owns` 포함, 51줄 <= 200줄)
- `customer-home/scripts/harness/baseline.json` (수정, `owns` 포함, 5줄)
- `customer-home/scripts/harness/check-indexes.test.mjs` (수정, `owns` 포함, 69줄 <= 200줄)
- `customer-home/shared/sceneSlots.test.ts` (수정, `owns` 포함, 93줄 <= 200줄)
- `customer-home/client/src/components/home/ProductJsonLd.test.tsx` (수정, `owns` 포함, 55줄 <= 200줄)
- `_prod_batches/HOTFIX9-F/REPORT.md` (신규, `owns` 포함)

### 수정 금지 파일 준수 확인
- `server/roles.normalize.test.ts`: 변경 없음 (미수정 준수)
- `server/trpc.noDeveloperLiteral.test.ts`: 변경 없음 (미수정 준수)
- `server/notifications.role.test.ts`: 변경 없음 (미수정 준수)
- `vitest.config.ts`: 변경 없음 (미수정 준수)

**`owns` 밖 파일 수정: 0건 (엄격 준수)**
