# M3 배치 실행 완료 보고서 (visitor-analytics)

## 1. 개요
- **배치 ID**: M3
- **배치 제목**: 방문자 행동 분석 R31 (1차 D3 원안, 고객용 + 파트너스용, 자체 구현)
- **커밋 해시**: `e2359a7`
- **실행 일시**: 2026-09-03T17:29:22+09:00

## 2. 변경 파일 및 핵심 구현 내용
- `customer-home/shared/analytics.ts` (신규, 57줄): zod 기반 이벤트 및 배치 스키마, `PII_FORBIDDEN_KEYS`(전화번호/이메일/성명 등) 차단 유효성 검사기
- `customer-home/client/src/lib/track.ts` (신규, 94줄): 30일 익명 sid, 5초/20건 큐잉, `navigator.sendBeacon("/api/track")` 및 `visibilitychange`/`pagehide` 플러시
- `customer-home/client/src/components/home/1an/HomeConsultModal.tsx` (수정): 상담 모달 진입 시 `consult_open` 트래킹 이벤트 연동
- `customer-home/server/_core/track.ts` (신규, 66줄): 32KB/50건 제한, PII 필터링, IP SHA-256 단방향 해싱, UA 모바일/데스크톱/봇 분류기
- `customer-home/server/_core/app.ts` (수정): `POST /api/track` 무인증 엔드포인트 실배선
- `customer-home/server/db/analyticsEvents.ts` (신규, 101줄): Supabase REST 저장 및 환경변수 미설정 시 Firestore `analytics_events` 폴백
- `customer-home/server/routers/analytics.ts` (신규, 167줄): 일별 방문자, 전환 퍼널(이탈률), 상위 씬/섹션 체류시간, 유입원 분석, 60초 메모리 캐시
- `customer-home/server/routers.ts` (수정): `analytics` 라우터 정식 연결
- `customer-home/server/analytics.test.ts` (신규, 142줄): 본문 크기/건수 제한, PII 차단, 익명 해싱, 퍼널 산식, Firestore 폴백 테스트 5건 전건 통과
- `customer-home/client/src/components/admin/charts/BarChart.tsx` (신규, 76줄): recharts 없는 순수 SVG 일별 방문자 막대 차트
- `customer-home/client/src/components/admin/charts/FunnelBars.tsx` (신규, 85줄): 고객 여정 단계별 도달/이탈률 막대 시각화 컴포넌트
- `customer-home/client/src/pages/AdminVisitorAnalytics.tsx` (신규, 161줄): `/admin/visitors` 관리자 화면, customer/partners 전환 탭, 기간 필터, 핵심 KPI
- `customer-home/client/src/components/admin/AdminNavAccordion.tsx` (수정): CRM 메뉴군에 '방문자 행동 분석' 네비게이션 등록
- `customer-home/client/src/App.tsx` (수정): `/admin/visitors` 라우트 등록 (`minRole="manager"`)
- `customer-home/docs/analytics_events.sql` (신규): Supabase `analytics_events` 테이블 및 고속 집계 인덱스 DDL
- `partners-recruiting/client/src/lib/track.ts` (신규, 120줄): 파트너스 앱 전용 비콘 트래킹 모듈
- `partners-recruiting/server/track.ts` (신규, 82줄): 파트너스 서버 전용 `/api/track` 수집기
- `partners-recruiting/server/index.ts` (수정): `/api/track` 라우트 등록
- `customer-home/client/src/locales/*.json` (수정, 8개 언어): `visitorAnalytics.*` 다국어 키 동기화

## 3. 테스트 및 검증 출력
```text
 ✓ server/analytics.test.ts (5 tests) 6ms
 Test Files  1 passed (1)
      Tests  5 passed (5)

✅ [check-artifacts] Batch M3: PASS (all files, grep, and wired symbols verified)
```

## 4. 하네스 게이트 출력 (마지막 6줄)
```text
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 15개 게이트 중 15개 통과 / 0개 실패 (소요 시간: 16.29초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 파트너스 검증
```text
> partner-growth-studio@1.0.0 check (tsc --noEmit) -> 0 errors
> partner-growth-studio@1.0.0 test (vitest run) -> 15 passed (15), 55 passed (55)
```

## 6. 미완·판단 사항
- 없음. 외부 상용 솔루션 없이 완전 자체 구현된 프라이버시 중심 비콘 트래커 및 관제 대시보드 구축 완료.
