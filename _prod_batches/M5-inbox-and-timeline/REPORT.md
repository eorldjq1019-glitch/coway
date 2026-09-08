# M5 배치 실행 완료 보고서 (inbox-and-timeline)

## 1. 개요
- **배치 ID**: M5
- **배치 제목**: 상담원 개인 인박스 + 상담 결과 기록 + 재통화 예약 (1차 B1 원안, 결함7, R8, R11)
- **커밋 해시**: `73eaec1`
- **실행 일시**: 2026-09-03T17:56:39+09:00

## 2. 변경 파일 및 핵심 구현 내용
- `customer-home/server/db/timeline.ts` (신규, 134줄): `consultationRequests/{id}/activities` 타임라인 활동 저장, WORM 감사로그 연동, 재통화 예약(`scheduleLeadCallback`) 및 `reminder` 이벤트 자동 발행
- `customer-home/server/routers/leadTimeline.ts` (신규, 119줄): `getTimeline`, `addActivity`, `scheduleCallback`, `inboxLeads` tRPC 프로시저, 본인 배정 리드 및 팀장/관리자 이상 4-Tier RBAC 권한 검증
- `customer-home/server/routers.ts` (수정, 55줄): `leadTimeline` 라우터 마운트
- `customer-home/server/timeline.test.ts` (신규, 186줄): 담당자 활동 기록 허용, 타 상담원(FORBIDDEN) 차단, 팀장 전체 리드 접근 허용, 재통화 일정 등록 시 `reminder` 이벤트 생성 테스트 4건 전건 통과
- `customer-home/client/src/components/admin/ConsultResultForm.tsx` (신규, 112줄): 통화 결과(부재/상담완료/가망/거절), 상담 메모, 다음 액션 선택 및 저장 시 상태 전이 + 타임라인 자동 등록
- `customer-home/client/src/components/admin/CallbackScheduler.tsx` (신규, 123줄): 재통화 날짜·시간 선택, 브라우저 알림 권한 및 15분 전 로컬 알림 타이머 예약
- `customer-home/client/src/pages/AdminInbox.tsx` (신규, 161줄): "내 배정 상담" (기본) 및 "지점 전체" 탭, SLA 마감시간 오름차순(긴급) 정렬, 클릭 시 우측 드로어로 결과 입력 + 재통화 예약 + 실시간 타임라인 통합 제공
- `customer-home/client/src/App.tsx` (수정, 118줄): `/admin/inbox` 라우트 등록 (`minRole="agent"`)
- `customer-home/client/src/components/admin/AdminNavAccordion.tsx` (수정, 165줄): CRM 그룹에 "상담원 인박스" 메뉴 등록
- `customer-home/client/src/locales/*.json` (수정, 8개 언어): `inbox.*`, `consultResult.*`, `callback.*` 다국어 키 동기화

## 3. 테스트 및 검증 출력
```text
 ✓ server/timeline.test.ts (4 tests) 19ms

 Test Files  1 passed (1)
      Tests  4 passed (4)

✅ [check-artifacts] Batch M5: PASS (all files, grep, and wired symbols verified)
```

## 4. 하네스 게이트 출력 (마지막 6줄)
```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 15개 게이트 중 15개 통과 / 0개 실패 (소요 시간: 15.74초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 미완·판단 사항
- 없음. 상담원 개인 인박스, 통화 결과 등록, 15분 전 재통화 예약 알림, 상담 타임라인 실기능 배선 완비.
