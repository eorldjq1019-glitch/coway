---
intent: 관리자 상담 상세 드로어(AdminInbox → AdminLeadDetailDrawer/LeadIntakePanel)가 사장님 실클릭에서 걸린 3건 — (1) 옛 크림·오렌지 톤이라 현재 관리자 다크그린 테마와 안 맞고 마스킹 필드가 안 보임 (2) 375px에서 스와이프해도 내려가지 않음 (3) "본사 이관 완료 확인 (봉투 파기)" 문구가 상담 기록 삭제처럼 읽힘 — 실제는 민감정보 봉투만 파기
risk: medium
owns:
  - customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx
  - customer-home/client/src/components/admin/AdminLeadDetailDrawer.css
  - customer-home/client/src/components/admin/LeadIntakePanel.tsx
  - customer-home/client/src/components/admin/LeadIntakePanel.css
  - customer-home/client/src/components/admin/*.test.tsx
  - customer-home/client/src/locales/*.json
  - _prod_batches/HOTFIX12/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX12 && npx vitest run client/src/components/admin/ && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX12 — 상담 상세 드로어 톤·스크롤·문구 (2026-09-07)

## 사실(클로드 확인)
- `AdminLeadDetailDrawer.css:14,33` `background: #fffdf9 / #fffaf4`(크림) + 오렌지 리터럴 8건, `LeadIntakePanel.tsx` 4건. 관리자 셸은 `:root` 다크그린(`--background`·`--foreground`·`--card`·`--primary`) 토큰. 결과: 헤더의 마스킹 전화·지역 텍스트가 크림 위 연두색으로 거의 안 보임(스크린샷).
- `.admin-drawer-panel` `position: fixed; height: 100%`인데 `.admin-drawer-body`에 `overflow-y: auto`·터치 스크롤이 없어 375px에서 스와이프가 먹지 않음.
- `AdminLeadDetailDrawer.tsx:132` `{consultation.preferredTime || "상시 가능"}` — 값이 객체(`{slot,...}`)인 경우 `[object Object]` 출력(스크린샷 "상담 희망 시간 [object Object]").
- 헤더 소제목 `LEAD INTELLIGENCE & COLLISION GUARD` 영문 하드코딩.
- `LeadIntakePanel.tsx:150` 버튼 "본사 이관 완료 확인 (봉투 파기)" → `intake.confirmHqTransferred` → `deleteSensitiveEnvelope`(`server/db/sensitiveEnvelopes.ts:57-70`)는 **sensitiveEnvelopes 문서 1건만 삭제**하고 auditLog를 남긴다. `consultationRequests` 문서·`intakePackets`(status `submitted-to-hq`, `submittedToHqAt`)·정산·활동 이력은 유지. 즉 실적 증빙은 안 지워진다. 문구가 오해를 부른다.

## 할 일
1. **테마**: 두 파일의 크림·오렌지·연두 리터럴 전부 삭제 → `var(--card)`·`var(--foreground)`·`var(--muted-foreground)`·`var(--primary)`·`var(--border)`. 헤더 마스킹 필드는 `--foreground`에 대비 4.5:1 이상(하네스 contrast 게이트가 있으면 그것으로, 없으면 REPORT에 computed color 원문). 카드·칩·버튼 모양은 유지.
2. **스크롤**: `.admin-drawer-panel`을 `display:flex; flex-direction:column; max-height:100dvh`, `.admin-drawer-body`에 `flex:1; min-height:0; overflow-y:auto; -webkit-overflow-scrolling:touch; overscroll-behavior:contain`. ≤768px에서는 하단 시트(높이 92dvh, 상단 둥근 모서리). 오버레이 클릭 닫기 유지.
3. **[object Object]**: `preferredTime`이 문자열이 아니면 `preferredTimeSlot` 또는 객체의 표시 가능한 필드를 골라 문자열로(`formatPreferredTime()` 헬퍼, 순수 함수 + 단위 테스트: 문자열/객체/null 3케이스).
4. **문구**: 소제목 영문 → i18n 키(8로케일). 버튼 라벨 → "본사 이관 완료 처리", 바로 아래 캡션 "주민번호·주소 등 민감정보 봉투만 파기됩니다. 상담 기록·이관 상태·정산 실적은 유지됩니다." 클릭 시 확인 다이얼로그에 같은 설명 + "파기 후 복구 불가" 표시. 성공 토스트 문구도 동일 취지로. 8로케일 실번역.
5. **테스트**(render 기반, testing-library): (a) body 요소 computed style `overflow-y: auto` (b) preferredTime 객체 입력 시 "[object Object]" 미출력 (c) 버튼 라벨에 "봉투 파기" 0건, 캡션에 "상담 기록" 포함 (d) 다이얼로그 확인 전에는 mutation 미호출.
6. 375×812 스크린샷 2장(상단·하단 스크롤 후) + 데스크톱 1장. 클로드가 판정.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 운영 컴포넌트에 테스트 전용 prop 금지. 커밋 제목 `HOTFIX12: 상담 상세 드로어 다크 테마·모바일 스크롤·이관 완료 문구 정정`. REPORT는 명령 출력 원문.
