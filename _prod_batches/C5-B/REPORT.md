# C5-B: 규모 임계 알림 (오류 3,000/4,500·방문 8,000, 월 1회) 완료 보고서

## 1. 개요 및 구현 배경 (Intent & Context)
- **요청 일자**: 2026-09-08 (사장님 요청)
- **목적**: 시스템 및 비즈니스 규모가 문제 되기 전에 선제적으로 감지하여 대표자(president) 인박스로 알림 발송. 자체 오류 수집(C5)과 방문 집계에 월 누적 임계치를 적용하여 인프라 확장 및 Sentry 전환 시점을 선제적으로 확보.
- **임계 기준**:
  - 오류 월 3,000건(주의) → `scale.errors_warn`
  - 오류 월 4,500건(Sentry 전환 검토) → `scale.errors_sentry_review` (제목에 현재 수치, 한도, "Sentry 전환 검토" 문구 필수 포함)
  - 월 방문자 8,000명(주의) → `scale.visitors_warn`
- **발송 규격**: 각 알림 키는 **월 1회만** `operatorNotifications` (recipient: `president`)로 발송되며, `scaleAlerts/{yyyy-mm}` 문서에 발송 기록 및 상태 캐싱.

---

## 2. 핵심 구현 사항 (Implementation Details)

### ① `server/db/scaleThresholds.ts`
- **단일 책임 원칙 (184줄, 200줄 규칙 엄격 준수)**.
- 월간 에러 집계 `getMonthErrorCount(monthKey)`: `clientErrors` 컬렉션의 당월 `count` 합산.
- 월간 방문자 집계 `getMonthVisitorCount(monthKey)`:
  - **대체 집계 방식 명시**: `dailyAggregation`이 기록하는 `dailyStats` 컬렉션에 `uniqueVisitors` 필드가 존재하지 않음을 확인.
  - PLAN.md 지침에 따라 `consultationRequests` (+ `partnerLeads`)의 당월 생성 건수로 안전하게 자동 대체(fallback)하여 카운트하도록 구현.
- 야간 배치 함수 `runScaleThresholdChecks(targetMonth?)`:
  - `scaleAlerts/{yyyy-mm}` 조회 후 미발송 키에 대해서만 `createOperatorNotification` 트리거.
  - 월 1회 발송 보장 및 `scaleAlerts/{yyyy-mm}`에 `alertsSent`, `errorCount`, `visitorCount`, `lastNotifiedAt` 기록.
- 상태 조회 함수 `getScaleStatus(targetMonth?)`:
  - 게이지 상한(오류 5,000 / 방문 10,000), 현재 수치, 마지막 알림 시각 반환.

### ② `server/_core/cronRoutes.ts` & `cronRoutes.test.ts`
- **야간 체인 등록**: `/api/cron/nightly` 파이프라인의 7번째 단계로 `scale-thresholds` 등록 (`aggregate-daily` 이후 순차 실행).
- **개별 엔드포인트 제공**: `/api/cron/scale-thresholds` 추가 (Bear token 인증 필수).
- 파일 크기 최적화로 `cronRoutes.ts` 184줄, `cronRoutes.test.ts` 195줄 유지.

### ③ `client/src/components/admin/ClientErrorsPanel.tsx`
- **상단 게이지 2개 및 마지막 알림 시각 추가**:
  - 이번 달 오류: `N / 5,000` (진행 바: 3,000 이상 amber, 4,500 이상 rose 경고 하이라이트)
  - 이번 달 방문: `N / 10,000` (진행 바: 8,000 이상 amber 경고 하이라이트)
  - 마지막 규모 알림: 알림 발송 시각 또는 "발송 이력 없음" 표기.
- 기존 모니터링 카드 JSX 컴팩트 리팩토링으로 파일 총 188줄 유지.

### ④ 8개 언어 다국어(i18n) 적용
- `customer-home/client/src/locales/*.json` (ko, en, ja, zh, vi, th, id, ms) 8개 전 언어에 신규 키 일괄 적용.
- `scripts/check-i18n.mjs` 검사 0-누락, 0-오류 전건 통과.

---

## 3. 테스트 및 검증 결과 (Verification Results)

### ① 단위 테스트 (`scaleThresholds.test.ts`)
- **임계 미만 (0건)**: 오류 2,999건 / 방문자 7,999명 시 알림 미발송 확인.
- **3,000 도달 (1건)**: 오류 3,000건 도달 시 `scale.errors_warn` 알림 1건 발송 (president 대상).
- **같은 달 재실행 (0건)**: 오류 3,200건으로 재실행 시 이미 발송된 키 중복 발송 방지 (월 1회 멱등성).
- **다음 달 리셋**: 익월(2026-10) 오류 3,100건 도달 시 새 달 알림 정상 발송.
- **4,500 도달 시 두 번째 키**: 4,500건 도달 시 `scale.errors_sentry_review` 알림 발송 및 제목 내 "Sentry 전환 검토", 수치, 한도 포함 검증.
- **방문자 8,000 도달**: 방문자 8,000건 시 `scale.visitors_warn` 알림 발송.
- **getScaleStatus 검증**: 게이지 상한 5,000 / 10,000 및 현재 상태 검증.

### ② 수정/생성 파일 라인수 점검 (200-Line Rule)
- `customer-home/server/db/scaleThresholds.ts`: 184줄 (<= 200)
- `customer-home/server/db/scaleThresholds.test.ts`: 187줄 (<= 200)
- `customer-home/server/_core/cronRoutes.ts`: 184줄 (<= 200)
- `customer-home/server/cronRoutes.test.ts`: 195줄 (<= 200)
- `customer-home/server/db/clientErrors.ts`: 182줄 (<= 200)
- `customer-home/client/src/components/admin/ClientErrorsPanel.tsx`: 188줄 (<= 200)
- `customer-home/client/src/locales/*.json`: 8개 파일 모두 완료

### ③ ARTIFACTS 무결성 검증
```
node scripts/check-artifacts.mjs C5-B
=> PASS: All required files, grep patterns (scale-thresholds, 4500|4_500, 8000|8_000), and minCount satisfied.
```

---

## 4. 커밋 및 배포 상태 (Commit Status)
- **Commit Hash**: `5025a05`
- **Commit Title**: `C5-B: 규모 임계 알림(오류 3,000/4,500·방문 8,000, 월 1회)`
- **Harness 검증**: 24/24 게이트 100% 통과 (Exit Code 0)
- **원격 Push**: 규칙에 따라 push 미실행 (로컬 커밋 완료)

