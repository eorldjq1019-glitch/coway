# A1 배치 실행 완료 보고서 (consultation-collection)

## 1. 개요
- **배치 ID**: A1
- **커밋 해시**: `e1dc544`
- **실행 일시**: 2026-09-03T11:59:55+09:00
- **목표**: 상담 데이터 컬렉션 일원화 (`consultations` ➔ `consultationRequests` 정본 통일 및 리터럴 금지 정적 게이트 추가)

## 2. 변경 파일 및 라인 수
- `customer-home/server/db/collections.ts` (신규, 8줄): `CONSULTATIONS`, `ACTIVITIES`, `consultationDoc`, `activitiesOf`
- `customer-home/server/db/crm.ts` (수정, 172줄): 리터럴 9곳을 `CONSULTATIONS`/`consultationDoc`으로 교체
- `customer-home/server/db/crmActivities.ts` (수정, 76줄): `activitiesOf` 헬퍼 적용
- `customer-home/server/db/crmDispatcher.ts` (수정, 99줄): `consultationDoc` 헬퍼 적용
- `customer-home/server/db/partnerAnalytics.ts` (수정, 195줄): `CONSULTATIONS` 상수 적용 및 200줄 룰 이하 유지
- `customer-home/server/db/partnerLeads.ts` (수정, 198줄): `CONSULTATIONS` 및 `consultationDoc` 헬퍼 적용 (198줄)
- `customer-home/server/db/partnerMessaging.ts` (수정, 176줄): `consultationDoc` 적용
- `customer-home/server/db/partnerReferrals.ts` (수정, 144줄): `consultationDoc` 적용
- `customer-home/server/db/partnerSurveys.ts` (수정, 82줄): `CONSULTATIONS` 적용
- `customer-home/server/routers/adminOps.ts` (수정, 187줄): 수동 리드 생성 정본 스키마 일치(`manual-<uuid>`, `slaDueAt`, `priority`, `leadStage`) 및 번호 마스킹 해제 정본 연결
- `customer-home/server/routers/consultationLocks.ts` (수정, 67줄): `consultationDoc` 적용
- `customer-home/scripts/harness/01-static-guard.mjs` (수정, 152줄): '상담 컬렉션 리터럴 금지' 게이트 8번 추가
- `customer-home/scripts/migrate-consultations.mjs` (신규, 110줄): dry-run 기본 / --apply 지원 안전 이관 스크립트
- `customer-home/server/collections.test.ts` (신규, 36줄): 정본 상수 및 server/ 내 리터럴 0건 검증 단위 테스트

## 3. 테스트 출력
```text
 ✓ server/collections.test.ts (2 tests) 16ms
 Test Files  1 passed (1)
      Tests  2 passed (2)
```

## 4. 하네스 검증 출력 (마지막 6줄)
```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 15개 게이트 중 15개 통과 / 0개 실패 (소요 시간: 12.06초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 미완·판단 사항
- 기존 `consultations` 실데이터 이관은 `scripts/migrate-consultations.mjs` 계약에 따라 이번 배치에서는 실행하지 않고 안전하게 dry-run/apply 스크립트 배포만 완료.
- 미완료 항목 0건, 모든 게이트 100% 통과.
