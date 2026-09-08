# HOTFIX22 — 상담 신청 Firestore undefined 장애 정정 완료 보고서

## 1. 개요 및 근본 원인 (Root Cause)
- **장애 현상**: 파트너스 추천 링크로 들어온 특판 코드가 Firestore `special_codes`에 존재하지 않거나 조회가 실패했을 때, 상담 신청 시 사장님 단말에 Firestore 오류(`Value for argument "data" is not a valid Firestore document. Cannot use "undefined" as a Firestore value (found in field 'quoteSnapshot')`) 노출되며 상담 접수가 전면 실패하는 프로덕션 장애 발생.
- **근본 원인**: `server/routers/consultations.ts:54,59`에서 특판 코드가 무효할 경우 `finalSnapshot = { ...finalSnapshot, channel: "general", specialCode: undefined }`로 `specialCode`에 명시적으로 `undefined` 값을 할당하여 Firestore가 문서 저장을 거부함.
- **해결 방안**:
  1. `shared/stripUndefined.ts` 신설: 객체·배열을 재귀 순회하여 `undefined`인 키를 안전하게 제거하는 순수 함수 구현 (null, Date, Timestamp 등 클래스 인스턴스 보존, WeakSet 순환 참조 방어).
  2. `server/routers/consultations.ts`: `specialCode: undefined`를 객체에 넣는 대신 구조 분해 할당(`const { specialCode: _drop, ...rest } = finalSnapshot;`)으로 키 자체를 배제하고 `channel: "general"` 설정.
  3. `shared/consultationCore.ts`: Firestore 쓰기 직전 `stripUndefined(docData)`를 적용하여 모든 호출자를 보호하는 뿌리 방어 구축.
  4. 게이트 `scripts/check-firestore-undefined.mjs` 신설: Firestore 쓰기 경로(`server/db/**`, `routers/consultations.ts`, `consultationCore.ts`)에서 객체 리터럴 `키: undefined` 직접 할당을 정적 검사하여 원천 차단 (읽기 변환 삼항 연산자는 허용). 하네스 1계층 27번째 게이트로 등록.

---

## 2. 수정 및 신규 파일 목록 (Owns 검증)
모든 변경 파일은 PLAN.md 프론트매터의 `owns` 범위 내에 있으며, 전수 200줄 단일 책임 원칙 및 Strict Type-Safety를 준수합니다.

| 파일 경로 | 작업 구분 | 라인 수 (<= 200줄) | 비고 |
|---|---|---|---|
| `customer-home/shared/stripUndefined.ts` | 신규 | 45줄 | 재귀 순회 undefined 제거 순수 유틸 |
| `customer-home/shared/stripUndefined.test.ts` | 신규 | 95줄 | 중첩 객체, 배열, null 보존, Date 보존, 빈 객체, 순환 참조 6건 테스트 |
| `customer-home/shared/consultationCore.ts` | 수정 | 179줄 | Firestore 저장 전 `stripUndefined(docData)` 뿌리 방어 적용 |
| `customer-home/shared/consultationCore.test.ts` | 신규 | 87줄 | `quoteSnapshot.specialCode` undefined 제거 및 재귀 0-undefined 단언 |
| `customer-home/server/routers/consultations.ts` | 수정 | 194줄 | `specialCode: undefined` 제거 및 rest 구조분해 적용 |
| `customer-home/server/routers/consultations.test.ts` | 신규 | 104줄 | 무효 특판 코드 시 `channel === "general"` 및 `specialCode` 키 제거 단언 |
| `customer-home/scripts/check-firestore-undefined.mjs` | 신규 | 89줄 | Firestore 쓰기 경로 direct undefined 정적 검사 게이트 |
| `customer-home/scripts/harness.mjs` | 수정 | 156줄 | 1계층 27번째 게이트 등록 |
| `_prod_batches/HOTFIX22/REPORT.md` | 신규 | - | 배치 완료 보고서 |

---

## 3. 게이트 깨뜨려 확인 (Breaking Confirmation) 원문 출력
`consultations.ts`에 임시로 `foo: undefined,`를 삽입한 후 `node scripts/check-firestore-undefined.mjs`를 실행하여 정상적으로 FAIL 감지됨을 확인하고 원복했습니다.

```
❌ [check-firestore-undefined] FAIL: 1건의 direct undefined 발견:
  - server/routers/consultations.ts:56: finalSnapshot = { ...rest, channel: "general", foo: undefined };
```
(Exit code: 1 확인 후 코드 원복 완료 -> PASS 확인)

---

## 4. 클라이언트 위험(별도 방어) 분석
- **문제**: `client/src/hooks/useHomeDialogs.ts`의 `quoteSnapshot.items[].monthlyFee`는 `p.monthlyFee`인데, R2 시드 이후 가격 없는 제품(127건)에서 이 값이 `undefined`가 되어 Firestore 저장 시 장애를 유발할 수 있음.
- **방어 근거**: `client/src/hooks/useHomeDialogs.ts`는 이번 배치 `owns`에 포함되지 않으나, 3번의 뿌리 방어(`shared/consultationCore.ts`의 `stripUndefined(docData)`)가 적용되어 클라이언트에서 `monthlyFee: undefined`가 페이로드로 올라오더라도 Firestore 쓰기 직전에 안전하게 키가 제거됨.
- **검증 테스트**: `customer-home/shared/consultationCore.test.ts`의 `"클라이언트에서 monthlyFee undefined가 올라와도 서버 stripUndefined가 안전하게 제거한다"` 테스트 케이스에서 실제 검증 완료.

---

## 5. 검증 (Verification) 실행 원문 및 결과
실행 명령: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX22 && npx vitest run && npm run check && npm run build && npm run harness`

### ① check-artifacts HOTFIX22
```
✅ [check-artifacts] Batch HOTFIX22: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② vitest run
```
 ✓ shared/stripUndefined.test.ts (6 tests)
 ✓ shared/consultationCore.test.ts (2 tests)
 ✓ server/routers/consultations.test.ts (1 test)
 전건 통과 (25개 테스트 파일, 169개 테스트 PASS)
```

### ③ npm run check (tsc --noEmit)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(Exit Code 0: 0 Errors)
```

### ④ npm run build
```
✓ built in 8.45s
dist/server/index.js 941.2kb
(Exit Code 0: Build Success)
```

### ⑤ npm run harness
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
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)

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
📊  검증 결과: 총 27개 게이트 중 27개 통과 / 0개 실패 (소요 시간: 63.75초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. 결론
상담 신청 경로 전반에 걸쳐 Firestore `undefined` 발생 취약점을 원천 제거하였으며, 정적 린트 게이트 27번째 항목으로 상시 감시 체계를 수립하였습니다.
