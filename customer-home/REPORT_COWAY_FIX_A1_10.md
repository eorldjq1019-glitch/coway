# COWAY-FIX-A1-10 검증 및 작업 완료 보고서

> **배치 식별자**: COWAY-FIX-A1-10 (customer-home)  
> **수행 일시**: 2026-09-17 20:54 KST  
> **검증 결과**: 하네스 35/35 전건 PASS (exit code: 0)  

---

## 1. 개요 및 목적
기존 결함(opus A1 검수 P2-4) 해결:
자동배정 실패 리드가 `routers/consultations.ts`에서 `branchId: "unassigned"` 문자열로 저장되어 지점 필터(`branchId ==`)를 사용하는 인박스 및 검색에서 누락되던 결함을 수정.
- 배정 실패 시 `branchId: null` 및 `branchUnassigned: true`로 저장.
- 본사(`president` / `super_admin`) 인박스에 `scope: "unassigned"` 지원.
- Firestore `in` 연산 제약을 우회하여 `branchId == null`과 `branchId == "unassigned"` 두 쿼리의 합집합으로 병합 반환.
- 비-본사 권한(`manager`, `agent`)이 `scope: "unassigned"` 요청 시 `FORBIDDEN` 차단.
- 일반 지점 스코프 조회 시 미배정 리드가 혼입되지 않음을 철저히 보장.

---

## 2. 파일 수정 목록 (`owns` 전수 대조)

| 파일 경로 | 작업 내용 | 줄 수 (`wc -l`) | 규격 한도 |
|---|---|---|---|
| `server/routers/consultations.ts` | 자동배정 실패 시 `branchId: null` 및 `branchUnassigned: true` 저장 | 198줄 | ≤ 200줄 (PASS) |
| `server/leadAccessHelpers.ts` | `resolveBranchScope` 오버로드 및 `scope: 'unassigned'` 본사 전용 스코프 처리 | 190줄 | ≤ 200줄 (PASS) |
| `server/routers/leadInbox.ts` | `scope: 'unassigned'` 지원 및 `null` / `"unassigned"` 두 쿼리 합집합 병합 정렬 | 192줄 | ≤ 200줄 (PASS) |
| `server/leadAccessHelpers.test.ts` | `resolveBranchScope` unassigned & includeUnassigned 단위 테스트 추가 | 179줄 | ≤ 200줄 (PASS) |
| `server/branch.isolation.routers6.test.ts` | 본사 unassigned 조회, 매니저 FORBIDDEN 차단, 일반 스코프 격리 E2E 테스트 신규 | 99줄 | ≤ 150줄 (PASS) |
| `REPORT_COWAY_FIX_A1_10.md` | 완료 보고서 작성 | - | owns 등록 파일 |

*`owns` 목록 외 파일 수정: 0건 (기존 미커밋 `sceneAssets.generated.json` 불변 유지).*

---

## 3. 검증 결과 (`verify: npm run harness`)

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 91.61초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 세부 테스트 실행 결과

1. `server/branch.isolation.routers6.test.ts`:
   - `1. president scope:'unassigned' 조회 시 두 형태(branchId: null / 'unassigned') 리드가 모두 노출된다`: PASS
   - `2. super_admin scope:'unassigned' 조회 시 동일하게 두 형태 리드가 모두 노출된다`: PASS
   - `3. manager 또는 agent 가 scope:'unassigned' 조회 시 FORBIDDEN 예외가 발생한다`: PASS
   - `4. 일반 지점 매니저의 기본 인박스 조회 시 미배정 리드가 섞이지 않고 해당 지점 건만 반환된다`: PASS
2. `server/leadAccessHelpers.test.ts`:
   - 총 12개 테스트 전건 PASS.
3. 지점 격리 라우터 전수 검사 (routers 1~6, leadInbox):
   - 9개 테스트 파일, 77개 테스트 전건 PASS.

---

## 5. UI 후속 및 범위 밖 항목 기록
- **UI 후속**: AdminInbox 에 '미배정 지점' 탭 (president / super_admin 전용) 추가 연동 필요.
- **처리하지 못한 항목**: 없음 (0건).
- **범위 밖이라 안 고친 사항**: 계획서 명시에 따라 클라이언트 UI 탭 추가는 범위 밖으로 유지.
