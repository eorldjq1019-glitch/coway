# REPORT_Q8 — approvals 목록 중복 key 정정 + unlockConsultation 시나리오 격리

작성: 클로드(2026-09-19 KST). agy 코드 수정 8.6분, verify·커밋은 클로드.

## 1. 결함 #11 — `client/src/pages/AdminUserApproval.tsx:59`
- `key={u.openId || u.id}` → `key={u.id}` (Firestore 문서 id). 같은 openId 문서가 둘 이상일 때(중복 계정 병합 대상) React "Encountered two children with the same key" 콘솔 오류가 나던 것.
- `AdminUserApproval.test.tsx`: 같은 openId 사용자 2명 렌더 시 console.error 호출 0회 — `Tests 1 passed (1)`.

## 2. `scripts/admin-qa/scenarios/write-safe-crm.mjs`
- lock/heartbeat/unlock 3 시나리오가 시드 상담 대신 자기 상담 문서(`QA_lock_<ts>`)를 만들어 사용 → destructive 그룹의 forceUnlock 과 간섭 없음. `node --check` OK.

## 3. 근거
- 전 그룹 통합 주행(facts-full, 클로드 2026-09-19 17:36) 123/127 의 실패 4건이 이 2건의 원인이었다(approvals 3건 콘솔 오류 + unlock 1건 `lockedBy: null` vs 부재).
- 재검증: main 통합 후 전 그룹 재주행 결과는 REPORT_Q6.md "실측" 절에.

## 4. 하네스
(아래 클로드 실행 원문 — 이 워크트리에는 facts-full 이 없어 `check-admin-qa` 게이트 1건은 FAIL 이 정상)

```
$ npm run harness  # 클로드, Q8 attempt 2 후 (check-admin-qa 는 이 워크트리에 facts-full 없음 → FAIL 정상)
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
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)
  ❌ FAIL : 관리자 QA 실주행 게이트 (check-admin-qa)
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증
exit=1
```
