---
intent: C5-B 시작 후 추가된 사장님 요구(관리자 화면 보강)가 5c8e0c9에 미반영 — 월 초기화 안내, 설정 가능한 임계치, 알림 이력 표, 각주
risk: low
owns:
  - customer-home/client/src/components/admin/ClientErrorsPanel.tsx
  - customer-home/client/src/components/admin/ClientErrorsPanel.test.tsx
  - customer-home/client/src/components/admin/ScaleThresholdsCard.tsx
  - customer-home/client/src/components/admin/ScaleThresholdsCard.test.tsx
  - customer-home/client/src/pages/AdminSystem.tsx
  - customer-home/server/routers/systemConfig.ts
  - customer-home/server/routers/operations.ts
  - customer-home/server/routers.ts
  - customer-home/server/db/scaleThresholds.ts
  - customer-home/server/**/*.test.ts
  - customer-home/client/src/locales/*.json
  - _prod_batches/C5-C/**
verify: cd customer-home && node scripts/check-artifacts.mjs C5-C && npx vitest run && npm run check && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---
# C5-C — 규모 알림 관리자 화면 보강 (C5-B 위에서)
1. `ClientErrorsPanel`: 게이지 아래 "매월 1일 00:00(KST) 초기화 · 다음 초기화까지 D일"(KST 계산, 서버 시각 기준). 게이지 색 60% 노랑·90% 빨강. 각주: "5,000 = 외부 오류 수집(Sentry) 무료 한도이자 Firestore 쓰기 비용이 보이기 시작하는 선. 오류 문서는 365일 보관 후 자동 삭제, 월 카운터만 초기화."
2. **설정 가능 임계치**: `systemConfigs/scaleThresholds`(`errorsWarn 3000, errorsSentry 4500, visitorsWarn 8000, errorsMax 5000, visitorsMax 10000`). `systemConfig.ts`에 읽기(managerProcedure)·쓰기(presidentProcedure, 감사로그 `scale.thresholds_update`, 값 범위 100~1,000,000·warn<sentry<max 검증). `scaleThresholds.ts`는 이 문서를 읽고 없으면 코드 기본값. `AdminSystem.tsx`에 `ScaleThresholdsCard` 편집 카드.
3. **알림 이력 표**: `operations.scaleAlerts.list`(managerProcedure) → `scaleAlerts` 최근 6개월(월·키·발송 시각·당시 수치). 패널 하단 표.
4. 테스트: 초기화 D일 계산(월말 경계), 임계치 검증(순서 위반 400), 이력 6개월 제한, 8로케일.
규칙: 재해석 금지. push 금지. **세컨드브레인(second-brain) 폴더에 어떤 파일도 만들지 마라 — 세션 기록·아카이브 포함**. 새 env 금지. 검증 포그라운드. 커밋 1개 `C5-C: 규모 알림 관리자 화면(월 초기화 안내·설정 가능 임계치·알림 이력)`. REPORT 원문.
