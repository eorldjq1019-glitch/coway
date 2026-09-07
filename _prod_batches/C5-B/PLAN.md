---
intent: 사장님 요청(2026-09-08) — 규모가 문제 되기 전에 알림. 자체 오류 수집(C5)과 방문 집계에 월 누적 임계치를 두고 관리자 인박스 알림을 낸다: 오류 월 3,000건(주의)·4,500건(Sentry 전환 검토), 월 방문자 8,000명(주의)
risk: low
owns:
  - customer-home/server/db/clientErrors.ts
  - customer-home/server/db/scaleThresholds.ts
  - customer-home/server/db/scaleThresholds.test.ts
  - customer-home/server/_core/cronRoutes.ts
  - customer-home/server/cronRoutes.test.ts
  - customer-home/server/**/*.test.ts
  - customer-home/client/src/components/admin/ClientErrorsPanel.tsx
  - customer-home/client/src/locales/*.json
  - _prod_batches/C5-B/**
verify: cd customer-home && node scripts/check-artifacts.mjs C5-B && npx vitest run && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---
# C5-B — 규모 임계 알림 (C5 위에서)
1. `server/db/scaleThresholds.ts`: 야간 체인 단계 `scale-thresholds`(cronRoutes에 등록). 계산: (a) 이번 달 `clientErrors` `count` 합, (b) 이번 달 방문자 = 기존 일별 집계(`dailyAggregation`이 쓰는 컬렉션의 `uniqueVisitors` 합; 없으면 `consultationRequests`+`partner leads` 생성 건수로 대체하고 REPORT에 명시). 임계: 오류 3,000 → `scale.errors_warn`, 4,500 → `scale.errors_sentry_review`, 방문 8,000 → `scale.visitors_warn`. 각 키는 **월 1회만** `operatorNotifications`(president 대상, 제목에 현재 수치·한도·"Sentry 전환 검토" 문구)로 발송, `scaleAlerts/{yyyy-mm}` 문서에 발송 기록.
2. `ClientErrorsPanel`에 상단 게이지 2개(이번 달 오류 N/5,000 · 방문 N/10,000)와 마지막 알림 시각.
3. 테스트: 임계 미만 0건, 3,000 도달 1건, 같은 달 재실행 0건, 다음 달 리셋, 4,500 도달 시 두 번째 키. 8로케일.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 새 env 금지. Firestore 쓰기는 테스트 mock. 검증 포그라운드. 커밋 1개 `C5-B: 규모 임계 알림(오류 3,000/4,500·방문 8,000, 월 1회)`. REPORT 원문.

## 4. (사장님 추가 2026-09-08) 관리자 화면 보강
- 게이지 아래 "매월 1일 00:00(KST) 초기화 · 다음 초기화까지 D일" 안내. 게이지 색: 60% 노랑, 90% 빨강.
- **임계치는 설정 가능**: `systemConfigs/scaleThresholds` 문서(`errorsWarn=3000, errorsSentry=4500, visitorsWarn=8000, errorsMax=5000, visitorsMax=10000`)를 president 이상이 화면에서 수정(감사로그 `scale.thresholds_update`). 코드 기본값은 위 숫자.
- **알림 이력 표**: `scaleAlerts/{yyyy-mm}` 최근 6개월 — 월·키·발송 시각·당시 수치.
- 각주: "5,000 = 외부 오류 수집(Sentry) 무료 한도이자 Firestore 쓰기 비용이 보이기 시작하는 선. 오류 문서는 365일 보관 후 자동 삭제, 월 카운터만 초기화."
- owns 추가: `customer-home/server/routers/systemConfig.ts`, `customer-home/client/src/pages/AdminSystem.tsx`(임계치 편집 카드).
