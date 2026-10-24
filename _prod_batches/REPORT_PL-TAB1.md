# REPORT_PL-TAB1: 세컨드잡 단계 탭 스타일 복구 + 개수 배지 + 모바일 한 줄

## 1. 개요 및 변경 내역
- **목적**: `/admin/partner-leads`의 단계 탭(전체, 지원 중, 승인 완료, 보류·탈락)이 CSS 클래스명 불일치로 일반 버튼처럼 보이던 현상 복구 및 알약 배지/모바일 1줄 UI 적용.
- **수정 파일 (owns 대조)**:
  - `customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.tsx`: className을 `partner-pipeline-tab` / `is-active`로 복구, `Icon size={15}`, 개수 괄호 제거 `<span className="partner-tab-count">{count}{hasMore ? "+" : ""}</span>`.
  - `customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.test.tsx`: 괄호 단언 제거 (`(10)` -> `10`, `(7)` -> `7`, `(2)` -> `2`, `(1)` -> `1`, `(N+)` -> `N+`), expect 개수 보존.
  - `customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.style.test.tsx`: 신규 추가 (실제 렌더링 클래스명 검증, adminFixes.css 내 규칙 실존 검증, 개수 표기 검증).
  - `customer-home/client/src/components/admin/adminFixes.css`: §7에 `.partner-pipeline-tab .partner-tab-count`, `.is-active .partner-tab-count`, `@media (max-width: 640px)`, `.partner-pipeline-tabs { scrollbar-width: none; }` 추가.
  - `customer-home/client/src/pages/AdminPartnerLeads.css`: 6행 충돌 규칙 `.partner-tab-count { font-size: 12px; margin-left: 2px; }` 제거.
  - `_prod_batches/REPORT_PL-TAB1.md`: 본 보고서 생성.

## 2. expect 수 보존 검증
- 수정 전 (`HEAD`): `17`
- 수정 후: `17`
- 변경 전후 `expect(` 개수 100% 동일 유지.

## 3. 단일 vitest 실행 결과
```text
> vitest run client/src/components/admin/partner-leads/PartnerPipelineTabs.style.test.tsx --testTimeout=20000
Test Files  1 passed (1)
Tests  3 passed (3)

> vitest run client/src/components/admin/partner-leads/PartnerPipelineTabs.test.tsx --testTimeout=20000
Test Files  1 passed (1)
Tests  3 passed (3)
```

## 4. verify (하네스) 실행 결과
실행 명령: `HARNESS_SKIP_FACTS=1 npm run harness`
종료 코드: `exit 0`
끝 30줄 출력:
```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 196.39초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 범위 밖 발견 사항 및 미작업 항목
- 없음 (계약된 모든 항목 100% 완료).
