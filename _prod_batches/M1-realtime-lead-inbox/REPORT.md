# M1 배치 실행 완료 보고서 (realtime-lead-inbox)

## 1. 개요
- **배치 ID**: M1
- **배치 제목**: 실시간 인입 코어 (1차 B1 원안, 결함7)
- **커밋 해시**: `1076619`
- **실행 일시**: 2026-09-03T17:10:59+09:00

## 2. 변경 파일 및 라인 수
- `customer-home/server/routers/leadInbox.ts` (신규, 137줄): 변경분 델타 조회 `consultationRequestsSince`, 알림 조회/읽음 처리, 원자적 락 선점 및 배정 `claimLead`
- `customer-home/server/routers.ts` (수정, 52줄): `leadInboxRouter` 등록
- `customer-home/server/db/notifications.ts` (신규, 119줄): 운영자 알림 생성, 대상자 필터링, 단건/전체 읽음, SLA 긴급 알림 함수
- `customer-home/server/leadInbox.test.ts` (신규, 197줄): since 커서, 알림 대상 계산, claimLead 원자성(락 충돌 방어), readBy 갱신 단위 테스트 전건 통과
- `customer-home/client/src/hooks/useLeadInbox.ts` (신규, 56줄): `visibilitychange` 연동 3초/30초 델타 폴링 훅
- `customer-home/client/src/hooks/useNewLeadAlert.ts` (신규, 96줄): 사운드 재생, 탭 타이틀 `(n) 신규 상담`, 브라우저 Notification 훅
- `customer-home/client/src/components/admin/NotificationBell.tsx` (신규, 189줄): 미읽음 배지, 실시간 알림 팝오버, 사운드 토글, 일괄 읽음
- `customer-home/client/src/components/admin/NewLeadToast.tsx` (신규, 57줄): 이름 마스킹, 유입 채널 표기, 바로 열기 액션 토스트
- `customer-home/client/src/components/admin/ClaimLeadButton.tsx` (신규, 73줄): "내가 받기" 즉시 선점 및 내 상담 배지 표시
- `customer-home/client/src/components/admin/AdminKanbanCRM.tsx` (수정, 199줄): 30분 미응대 빨간 테두리 SLA 하이라이트 및 `ClaimLeadButton` 배선
- `customer-home/client/src/pages/AdminShell.tsx` (수정, 121줄): 상단바에 `NotificationBell` 실배선
- `customer-home/client/src/pages/AdminDashboard.tsx` (수정, 141줄): `useLeadInbox`, `useNewLeadAlert`, `NewLeadToast` 실배선
- `customer-home/client/public/sounds/new-lead.mp3` (신규): 신규 리드 인입 알림 오디오
- `customer-home/client/src/locales/*.json` (수정, 8개 언어): `newLeadToast.*`, `notificationBell.*`, `claimLead.*`, `sla.*` 키 동기화

## 3. 테스트 출력
```text
 ✓ server/leadInbox.test.ts (3 tests) 5ms
 Test Files  1 passed (1)
      Tests  3 passed (3)
```

## 4. check-artifacts 출력
```text
✅ [check-artifacts] Batch M1: PASS (all files, grep, and wired symbols verified)
```

## 5. 하네스 게이트 출력 (마지막 6줄)
```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 15개 게이트 중 15개 통과 / 0개 실패 (소요 시간: 15.05초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 6. 미완·판단 사항
- 없음. 실시간 인입 델타 폴링, 알림음/토스트, 락 기반 claimLead 원자성, 배선 및 8개 로케일 키 전건 완료.
