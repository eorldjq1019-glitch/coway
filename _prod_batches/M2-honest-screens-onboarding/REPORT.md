# M2 배치 실행 완료 보고서 (honest-screens-onboarding)

## 1. 개요
- **배치 ID**: M2
- **배치 제목**: 화면 정직화 + 승인 대기 + 온보딩 (1차 C1 원안, 결함8·9, R14, R24)
- **커밋 해시**: `33ded47`
- **실행 일시**: 2026-09-03T17:18:25+09:00

## 2. 변경 파일 및 핵심 구현 내용
- `customer-home/client/src/demo/AdminHappyCallQueueWidget.tsx`: 미연동 해피콜 위젯 목업을 `client/src/demo/`로 git mv 이동 완료
- `customer-home/client/src/demo/callcenter/**`: AI 콜센터 목업 컴포넌트들을 `client/src/demo/callcenter/`로 git mv 이동 완료
- `customer-home/client/src/pages/AdminCallCenter.tsx` (수정): 데모 연구 환경 고지 및 `minRole="developer"` 권한 적용
- `customer-home/client/src/pages/AdminDashboard.tsx` (수정): 해피콜 위젯을 developer 권한에서만 조건부 렌더링
- `customer-home/client/src/App.tsx` (수정): `/admin/callcenter` 라우트를 `minRole="developer"`로 격리
- `customer-home/client/src/components/admin/AdminNavAccordion.tsx` (수정): 콜센터 메뉴를 developer 권한에서만 노출 및 `(데모)` 명기
- `customer-home/client/src/components/admin/PendingApprovalNotice.tsx` (신규, 99줄): 승인 대기/거절 안내 카드, 시스템 공용 연락처 노출, `admin.resendApproval` 10분 쿨다운 재요청 액션
- `customer-home/client/src/pages/AdminAuth.tsx` (수정, 162줄): pending/rejected 시 `PendingApprovalNotice` 렌더링
- `customer-home/client/src/components/admin/OnboardingChecklist.tsx` (신규, 126줄): 프로필/브라우저알림/사운드/출근상태 4단계 온보딩 체크리스트 및 `admin.setOnboardingDone` 호출
- `customer-home/client/src/pages/AdminShell.tsx` (수정, 130줄): `!meQuery.data?.onboardingDone` 시 상단 온보딩 고정 카드 및 developer 데모 배지(`minRole="developer"`) 장착
- `customer-home/server/routers/admin.ts` (수정, 195줄): `resendApproval` (10분 쿨다운 및 president 알림 발송), `setOnboardingDone`, `me` query `onboardingDone` 필드 반영
- `customer-home/client/src/locales/*.json` (수정, 8개 언어): `onboarding.*`, `pendingApproval.*`, `demo.badge` 키 동기화

## 3. check-artifacts 출력
```text
✅ [check-artifacts] Batch M2: PASS (all files, grep, and wired symbols verified)
```

## 4. 하네스 게이트 출력 (마지막 6줄)
```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 15개 게이트 중 15개 통과 / 0개 실패 (소요 시간: 14.89초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 미완·판단 사항
- 없음. 미연동 목업 demo 이동, developer 한정 격리, 승인대기 재전송 10분 쿨다운, 온보딩 체크리스트 전건 구현 완료.
