# M4 배치 실행 완료 보고서 (consultations-robustness)

## 1. 개요
- **배치 ID**: M4
- **배치 제목**: 상담 생성 견고화 + 자동 배정 + 중복 리드 + 유입 경로 (1차 A3 원안, 결함6, R10, R5, R29)
- **커밋 해시**: `15fe8cd`
- **실행 일시**: 2026-09-03T17:48:29+09:00

## 2. 변경 파일 및 핵심 구현 내용
- `customer-home/server/db/autoAssign.ts` (신규, 188줄): `systemConfigs/autoAssign` 기반 라운드로빈 및 출근자(onlyOnDuty) 최소 배정자 알고리즘, 배정 시 감사로그 및 상담원 알림, 출근자 부재 시 팀장/관리자 알림 및 미배정 대기, 30일 이내 동일 정규화 번호 리드 재신청 병합(`checkDuplicateLead`) 로직
- `customer-home/client/src/lib/leadSource.ts` (신규, 53줄): `extractLeadSource` - referrer, utm_source/medium/campaign, shareToken, partnerCode, cta 자동 추출 및 세션 스토리지 보존
- `customer-home/client/src/hooks/useHomeDialogs.ts` (수정, 198줄): 상담 접수 시 `source: extractLeadSource("form")` 자동 결합 전달
- `customer-home/server/routers/consultations.ts` (수정, 196줄): 활동 기록·알림·추천·자동배정·동기화를 모두 try-catch 격리(`sync_failures` 기록), 30일 중복 리드 인입 시 기존 문서에 `reopenedAt`·`reapplyCount`·`duplicateOf` 갱신 및 기존 포털 토큰 반환, 상담 접수는 항상 성공(200) 보장
- `customer-home/server/db/crmDispatcher.ts` (수정, 170줄): 신규 상담 접수 후속 처리 보조 디스패처
- `customer-home/client/src/components/admin/AdminKanbanCRM.tsx` (수정, 197줄): 상담 카드에 `reapplyCount > 1`일 때 `재신청 n회` 주황색 배지 및 `source` 유입 태그 배지 표기
- `customer-home/server/autoAssign.test.ts` (신규, 128줄): 라운드로빈/최소배정자 자동 배정, 출근자 없음 시 미배정 처리 및 관리자 알림 발행 단위 테스트 3건 전건 통과
- `customer-home/server/consultations.dedupe.test.ts` (신규, 143줄): 30일 이내 동일 전화번호 리드 재신청 병합 검증, 후속 활동 서비스 장애 시에도 200 성공 응답 반환 단위 테스트 2건 전건 통과
- `customer-home/client/src/locales/*.json` (수정, 8개 언어): `leadSource.*`, `reapply.*` 다국어 키 동기화

## 3. 테스트 및 검증 출력
```text
 ✓ server/autoAssign.test.ts (3 tests) 6ms
 ✓ server/consultations.dedupe.test.ts (2 tests) 16ms

 Test Files  2 passed (2)
      Tests  5 passed (5)

✅ [check-artifacts] Batch M4: PASS (all files, grep, and wired symbols verified)
```

## 4. 하네스 게이트 출력 (마지막 6줄)
```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 15개 게이트 중 15개 통과 / 0개 실패 (소요 시간: 15.25초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 미완·판단 사항
- 없음. 30일 중복 리드 병합, 출근 기반 라운드로빈 자동 배정, 유입 경로 트래킹, 회복탄력적 try-catch 격리 완비.
