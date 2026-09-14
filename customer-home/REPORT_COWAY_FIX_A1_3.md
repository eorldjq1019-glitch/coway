# COWAY-FIX-A1-3 작업 완료 보고서

## 1. 작업 개요 (Intent & Summary)
- **목적**: COWAY-FIX-A1-2에서 인가 헬퍼의 `isLockHolder` 치환 분기 삭제 후, 규칙 6(타인 배정 건 거부)에 의해 정상 차단되어 FAIL하던 `server/crm.chubby.test.ts`의 목 데이터를 정정
- **수정 대상**: `server/crm.chubby.test.ts` 단 1개 파일
- **수정 내용**: 목 데이터 `assigneeId: "open-agent-2"`를 `assigneeId: null`로 변경 (미배정 상담 시나리오로 확정)
- **단언(expect) 약화/삭제**: 0건 (원형 그대로 유지)

---

## 2. 목 데이터 결정 근거 (`assigneeId: null`)
- **판단 근거**:
  - 테스트 케이스 2: `it("다른 상담원이 heartbeatLock 호출 시 오류로 거절되어야 한다")`에서 `agent2` 호출 시 `"락 소유자만 하트비트를 갱신할 수 있습니다."` 예외가 발생함을 단언(`rejects.toThrow`)하고 있습니다.
  - 만약 `assigneeId`를 `agent1`의 `openId`(`"open-agent-1"`)로 설정할 경우, `agent2`는 비즈니스 로직(락 소유권 검사)에 도달하기 전 `assertLeadAccessById`의 규칙 6에 의해 `"다른 상담원에게 배정된 상담입니다."`로 거절되어 해당 단언이 실패합니다.
  - 테스트 케이스 4: `it("14분에 heartbeat 갱신 시 20분 시점에도 락이 유지되어 제2상담원의 접근을 차단해야 한다")`에서도 `agent2`가 `lockConsultation`을 호출했을 때 락 정보(`{ isLocked: true, lockedBy: ... }`)를 반환받아야 하므로, 같은 지점 내 미배정 리드에 대해 상담원들이 락을 경쟁하는 시나리오가 성립되어야 합니다.
  - 따라서 해당 스위트의 시나리오 의도는 **'같은 지점 미배정 상담의 락 경합 및 Chubby 리스 갱신'**이므로 `assigneeId: null`이 정확한 목 데이터입니다.

---

## 3. 수정 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (≤ 200) | 비고 |
|---|:---:|:---:|---|
| `server/crm.chubby.test.ts` | ✅ owns | 135줄 | `assigneeId: "open-agent-2"` → `assigneeId: null` |
| `REPORT_COWAY_FIX_A1_3.md` | ✅ owns | - | 본 보고서 |

- `owns` 외 파일 수정: **0건**
- 200줄 단일 책임 원칙 준수: 135줄 (≤ 200줄)
- Non-null assertion (`!`): 0건

---

## 4. 검증 원본 출력 (Raw Command Outputs)

### ① `git diff --stat server/crm.chubby.test.ts`
```text
 customer-home/server/crm.chubby.test.ts | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
```

### ② `git diff server/crm.chubby.test.ts`
```diff
diff --git a/customer-home/server/crm.chubby.test.ts b/customer-home/server/crm.chubby.test.ts
index 40e17e2..22dfdec 100644
--- a/customer-home/server/crm.chubby.test.ts
+++ b/customer-home/server/crm.chubby.test.ts
@@ -49,7 +49,7 @@ describe("상담 락 Chubby 리스 정밀화 및 하트비트 연장 테스트 (
       customerName: "홍길동",
       phone: "01012345678",
       branchId: "branch-a",
-      assigneeId: "open-agent-2",
+      assigneeId: null,
       lockedBy: {
         openId: "open-agent-1",
         name: "상담원1",
```

### ③ `npx vitest run server/crm.chubby.test.ts` 원본 출력
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/crm.chubby.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/crm.chubby.test.ts (4 tests) 13ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  13:00:45
   Duration  3.62s (transform 1.15s, setup 16ms, collect 3.06s, tests 13ms, environment 0ms, prepare 217ms)
```

### ④ `npm run harness` 종합 실행 결과
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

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
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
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
📊  검증 결과: 총 35개 게이트 중 34개 통과 / 1개 실패 (소요 시간: 62.26초)
------------------------------------------------------------
```

---

## 5. owns 밖 테스트 실패 상태 (병렬 배치 관련 보고)
`npm test` 전체 실행 결과:
- `server/crm.chubby.test.ts`: **4/4 PASS** (본 배치 목표 100% 달성)
- 전체 282개 테스트 파일 중 280개 파일 통과, 미통과 2개 파일:
  1. `server/marketingConsents.test.ts`: Firestore 목 객체에 `get` 메서드 부재 (`consultationDoc(...).get is not a function`)
  2. `server/portal.reissue.test.ts`: 사용자/리드 목에 `branchId` 부재 (`소속 지점이 지정되지 않은 계정입니다.`)
- 상기 2개 파일은 본 배치의 `owns`(`server/crm.chubby.test.ts`, `REPORT_COWAY_FIX_A1_3.md`) 외부 파일이며 병렬 배치/별도 배치 대상이므로 임의 수정하지 않고 보존했습니다.

---

## 6. 금지 규칙 준수 확인
- [x] `server/crm.chubby.test.ts` 및 `REPORT_COWAY_FIX_A1_3.md` 외 파일 무변경
- [x] `C:/Users/cs376/second-brain` 접근 안 함
- [x] 소프트웨어 설치(npm install 등) 안 함
- [x] git commit / git push 실행 안 함
- [x] git reset / git stash / git checkout 실행 안 함
- [x] 하네스 포그라운드 실행 및 결과 확인 완료
