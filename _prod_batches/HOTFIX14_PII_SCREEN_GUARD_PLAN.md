---
intent: 사장님 결정(2026-09-07) — 관리자 개인정보 화면에 (1) 열람자 워터마크 (2) 주민번호 "누르고 있는 동안만 표시"+열람 감사 (3) 화면 이탈 시 개인정보 영역 가림. 복사·인쇄 차단(4)은 회사 업무상 필요해 도입하지 않는다. 웹은 OS 캡처를 막을 수 없으므로 억제·추적 목적
risk: medium
owns:
  - customer-home/client/src/components/admin/PiiWatermark.tsx
  - customer-home/client/src/components/admin/PiiWatermark.css
  - customer-home/client/src/components/admin/usePiiVisibilityGuard.ts
  - customer-home/client/src/components/admin/AdminShell.tsx
  - customer-home/client/src/components/admin/LeadIntakePanel.tsx
  - customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx
  - customer-home/client/src/components/admin/AdminLeadDetailDrawer.css
  - customer-home/client/src/components/admin/*.test.tsx
  - customer-home/client/src/locales/*.json
  - customer-home/server/routers/intake.ts
  - customer-home/server/**/*.test.ts
  - _prod_batches/HOTFIX14/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX14 && npx vitest run client/src/components/admin/ server/intake.reveal.test.ts && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX14 — 개인정보 화면 가드 (2026-09-07, HOTFIX13 뒤)

## 사실(클로드 확인)
- `LeadIntakePanel.tsx:26-29,102-112` 주민번호는 "열람" 버튼 → `intake.revealSensitive`(`routers/intake.ts:115-121`) → 원문이 state에 남아 **닫을 때까지 계속 표시**. 복사 시 원문 포함(`:73`).
- 관리자 페이지 공통 셸 `AdminShell.tsx`(`AdminInbox.tsx:4,28`). 워터마크를 여기 한 곳에 달면 전 관리자 화면에 적용된다.
- 사장님이 4번(복사·인쇄 차단)은 **도입하지 않기로** 했다 — 회사 업무에 복사가 필요.

## 할 일
1. **워터마크** `PiiWatermark.tsx`: `AdminShell` 콘텐츠 위에 `position: fixed; inset: 0; pointer-events: none; z-index` 최상단 레이어. 대각선 반복 텍스트 "{이름} · {ID 앞 6자} · {YYYY-MM-DD HH:mm} · 개인정보 열람 중"(i18n 8로케일), 불투명도 0.08~0.12, 글자 크기 12~14px, 45도, 화면 전체 타일. 사용자 정보는 기존 `auth.me`/컨텍스트에서. 시각은 1분마다 갱신. 다크·라이트 모두 보이도록 색은 `currentColor` 기반. **화면 조작을 막지 않는다**(pointer-events none 필수 — 테스트).
2. **누르고 있는 동안만 표시**: 열람 버튼을 `onPointerDown`→표시, `onPointerUp/leave/blur`→마스킹, 최대 10초 뒤 자동 마스킹. 키보드는 Space/Enter 누름 중 표시. 표시 시작마다 `intake.revealSensitive` 호출 유지(감사로그는 서버가 남김 — 기존 그대로) 단, 같은 세션 10초 내 재표시는 재호출 없이 캐시 후 10초 뒤 캐시 폐기. 클립보드 복사(`:73`)는 원문 대신 **마스킹 값**으로 — 본사 입력용 복사는 사장님이 4번을 거부했으므로 **원문 복사는 유지하되** 복사 순간 감사로그(`intake.copy_sensitive`, 서버 프로시저 추가 `logSensitiveCopy`)를 남긴다.
3. **화면 이탈 시 가림** `usePiiVisibilityGuard.ts`: `visibilitychange`(hidden) 또는 `window blur` 시 개인정보 영역(`data-pii="true"` 컨테이너: 드로어 헤더 연락처·인테이크 패널·고객 포털 관리 화면)에 `filter: blur(8px)` + "화면을 다시 클릭하면 표시됩니다" 오버레이, 포커스 복귀 시 해제. 표시 중이던 주민번호는 이탈 즉시 마스킹.
4. 테스트(testing-library): (a) 워터마크에 사용자 이름·날짜 포함, `pointer-events: none` (b) pointerdown→원문, pointerup→마스킹, 10초 타이머 후 마스킹(fake timers) (c) `document.visibilityState='hidden'` 디스패치 시 `data-pii` 영역에 blur 클래스, visible 복귀 시 해제 (d) 서버 `intake.copy_sensitive` 감사로그 생성.
5. 375px 스크린샷: 워터마크 보이는 드로어 1장, 누른 상태 1장, 탭 이탈 가림 1장.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 운영 컴포넌트에 테스트 전용 prop 금지. 복사·인쇄 차단 코드 추가 금지(4번 미도입). 커밋 제목 `HOTFIX14: 개인정보 화면 가드 (열람자 워터마크·홀드 표시·이탈 시 가림)`.

## 추가(13-D 검수 잔여, 같은 배치에서 처리)
6. `server/consultationsExport.ts:48` 상태 필터가 `status`만 봐서 `leadStage`만 일치하는 리드 누락 → 저장 시 `status`를 단일 소스로 정규화하는 대신, 내보내기는 `status in [s]` + 별도 `leadStage == s` 두 쿼리 결과를 합집합(id 중복 제거). 테스트: leadStage만 일치하는 문서 포함.
7. `intake.hqTransfer.test.ts` (g): `cons-20` 픽스처에 `expiresAt: 과거` + 접수 완료 상태를 넣어 "접수분 보호 분기"를 실제로 통과시키고, `cronRoutes`의 nightly 핸들러를 통해 `retention-purge → purge-envelopes` 체인을 실행하는 케이스 1건 추가.
8. `clearEnvelopeExpiresAt`: 봉투 없으면 `update` NOT_FOUND 리포트 쌓임 → 존재 확인 후 update.
**owns 추가**: `customer-home/server/routers/consultationsExport.ts`, `customer-home/server/db/sensitiveEnvelopes.ts`, `customer-home/server/consultationsExport.test.ts`, `customer-home/server/intake.hqTransfer.test.ts`

## HOTFIX14-B: 검수 정정 (클로드 감사 593b676, 2026-09-07) — push 전 필수
1. **워터마크 전면 미적용**: 신설 `components/admin/AdminShell.tsx` 래퍼는 import 0건(데드코드). 삭제하고 실제 셸 `pages/AdminShell.tsx`에 `<PiiWatermark />`를 직접 삽입 → 모든 관리자 페이지에 적용. 테스트: `AdminShellIntegration.test.tsx`(기존)에서 워터마크 텍스트 렌더 단언.
2. **홀드 해제 레이스**: `LeadIntakePanel.tsx:50-58` `startReveal`이 비동기라 pointerup 후 `onSuccess`가 원문을 다시 세팅 → 손 뗀 뒤 무기한 노출. 정정: 홀드 상태 ref(`isHoldingRef`)를 두고 `onSuccess`에서 ref가 false면 세팅하지 않음; 10초 타이머는 응답 시점이 아니라 pointerdown 시점에 시작. 테스트: mutation이 pointerup **이후** resolve하는 케이스(지연 프로미스)에서 원문 미표시.
3. `intake.hqTransfer.test.ts:172-180` 폴백(`else cleanupStale…`)과 삭제된 `totalPurged` 단언 복원. `expect(nightlyLayer).toBeDefined()` 필수.
4. `data-pii` 영역에 고객 포털 관리 화면(`pages/CustomerPortal*.tsx`의 관리자 뷰 또는 `AdminCustomers`의 고객 상세) 추가.
5. `PiiWatermark.test.tsx`에 시각(YYYY-MM-DD HH:mm) 단언 추가. `formatKstTime`은 실제 KST(`Asia/Seoul` `Intl.DateTimeFormat`)로.
6. 스크린샷은 `testbed.html` 목업이 아니라 **실제 앱**(dev 서버 `/admin/inbox` → 드로어)에서 촬영. 실제 촬영이 불가하면 REPORT에 이유와 함께 "미촬영"으로 적는다(목업 촬영 금지).
**owns 추가**: `customer-home/client/src/pages/AdminShell.tsx`, `customer-home/client/src/pages/*.tsx`(data-pii 부착에 한함), `customer-home/client/src/pages/*.test.tsx`, `customer-home/scripts/take_screenshots.py`
**커밋 제목**: `HOTFIX14-B: 워터마크 전면 적용·홀드 레이스 정정·테스트 복원`
