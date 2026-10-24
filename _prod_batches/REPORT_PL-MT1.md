# REPORT — PL-MT1 모바일 표 공통 카드화 (표 4종)

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/client/src/components/admin/adminMobileTable.css` (신규 생성, 11줄)
- `customer-home/client/src/admin-main.tsx` (1줄 추가)
- `customer-home/client/src/pages/AdminMarketingConsents.tsx` (+10, -10줄)
- `customer-home/client/src/components/admin/AgentPerformanceTable.tsx` (+10, -10줄)
- `customer-home/client/src/components/admin/ReferralPerformanceTable.tsx` (+1, -1줄)
- `customer-home/client/src/components/admin/partner-referrals/PerformanceRow.tsx` (+8, -8줄)
- `customer-home/client/src/components/admin/SettlementPartnerRow.tsx` (+2, -2줄)
- `customer-home/client/src/lib/adminHelp/screens/marketing.ts` (+2, -2줄)
- `customer-home/client/src/components/admin/mt1.mobileTable.test.tsx` (신규 테스트 파일, 98줄)
- `_prod_batches/REPORT_PL-MT1.md` (본 보고서)

## 2. 표별 변경 내역
- **AdminMarketingConsents.tsx**: `amc-table` 에 `admin-mtable` 클래스 추가, `td` 9개에 대응하는 `data-label` ("이름", "연락처(마스킹)", "출처", "동의일시", "마케팅 수신 동의", "상태", "최근 연락", "작업", 체크박스 `data-label=""`) 추가.
- **AgentPerformanceTable.tsx**: `table` 태그에 `admin-mtable` 클래스 추가, 순위 열 `data-label="순위"` 및 각 `td`에 다국어 라벨 매핑.
- **ReferralPerformanceTable.tsx & PerformanceRow.tsx**: `partner-table` 에 `admin-mtable` 클래스 추가, `PerformanceRow` 각 셀에 `data-label` ("코드", "파트너 / 지점", "건수", "이번 달 실적", "상태", "최근 유입", "관리") 추가 및 코드 글자 `whiteSpace: "nowrap"` 적용.
- **SettlementPartnerRow.tsx**: 행 컨테이너에 `flex-wrap gap-2` 추가, 금액·상태 묶음에 `whitespace-nowrap` 추가.

## 3. 도움말 원장 해시
- `sourceHash`: `0698d37aa5a9`
- `reviewedAt`: `2026-10-25`
- `node scripts/check-admin-help.mjs`: `PASS`

## 4. verify (harness) 실행 결과 (끝 30줄)
```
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 378.55초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- exit code: 0

## 5. 미완료 / 예외 사항
- 없음 (모든 항목 완수)
