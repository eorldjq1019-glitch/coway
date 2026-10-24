# REPORT_PL-DEN2

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/server/db/opsDashboard.ts` (owns 포함, 199줄)
- `customer-home/server/den2.systemAgents.test.ts` (owns 포함, 23줄)
- `customer-home/scripts/admin-qa/live-routes.mjs` (owns 포함, 167줄)
- `customer-home/scripts/admin-qa/live.test.mjs` (owns 포함, 228줄)
- `_prod_batches/REPORT_PL-DEN2.md` (owns 포함)

## 2. 바꾼 내용 및 줄 수
- `opsDashboard.ts`:
  - 3행: `import { isSystemUser } from "../../shared/testAccount.js";` 추가
  - 36행: `if ((u.role && !FIELD_STAFF_ROLES.includes(u.role)) || isSystemUser(u)) continue;` 로 QA 및 시스템 계정 제외
  - 파일 총 라인 수: 199줄 (200줄 제한 엄격 준수)
- `live-routes.mjs`:
  - `ADMIN_NAV_ITEMS` 목록에서 리다이렉트 옛 주소 3개(`/assets`, `/tags`, `/operations`) 삭제
- `live.test.mjs`:
  - 75행: 대표 라우트 수 기대값 20 -> 17 반영 (`expect(pres.routes.length).toBeGreaterThanOrEqual(17);`)
  - 파일 총 라인 수: 228줄 (기존 래칫 줄 수 유지)
- `den2.systemAgents.test.ts`:
  - `computeOpsDashboard` 호출 시 `qa-system-*` 및 `systemAccount: true` 계정이 상담원 목록에서 제외되고 일반 상담원만 남는지 검증하는 단위 테스트 추가

## 3. verify 명령 실제 실행 결과 및 exit code
- 실행 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- exit code: `0`
- 출력 끝 30줄:
```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 238.07초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 처리하지 못한 항목
- 없음 (100% 완료)

## 5. 작업 중 발견했으나 고치지 않은 것 (범위 밖)
- 없음
