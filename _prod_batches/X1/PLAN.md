---
intent: 파트너스↔고객앱 리드 흐름 단절 4건 + 상담 생성 코어 공유 — MERGED_PLAN_20260907.md의 X1 묶음(= HOTFIX17_18_REMAINING_GAPS_PLAN.md §17-B 1~4 + §18-B 2). 선행 P1·C1·C2는 main HEAD에 있음(78e9a32)
risk: high
owns:
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/db/core.ts
  - partners-recruiting/shared/**
  - partners-recruiting/server/**/*.test.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/server/db/partnerReferrals.ts
  - customer-home/server/db/partnerSettings.ts
  - customer-home/server/db/partnerSettlementExport.ts
  - customer-home/server/db/notifications.ts
  - customer-home/shared/collections.ts
  - customer-home/shared/leadStage.ts
  - customer-home/shared/consultationCore.ts
  - customer-home/server/**/*.test.ts
  - customer-home/client/src/components/admin/PartnerTokenIssuer.tsx
  - customer-home/client/src/locales/*.json
  - _prod_batches/X1/**
verify: cd customer-home && node scripts/check-artifacts.mjs X1 && npx vitest run && npm run build && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build
attempt: 1
prior_failure:
  - C3에서 새 라우트를 진입점(api/index.ts)에 연결하지 않아 프로덕션 404. 이번 알림·토큰 발행 경로는 실제 호출 경로(라우터 등록·진입점)까지 연결하고 테스트는 진입점 앱을 import
  - P1에서 vitest·vite build만 verify에 넣어 tsc 4건이 통과됐다. verify에 `npm run check` 포함
open:
  - none
---
# X1 — 파트너스↔고객앱 흐름 단절 4건 + 상담 생성 코어 공유

항목 원문은 `../HOTFIX17_18_REMAINING_GAPS_PLAN.md` **§17-B 1·2·3·4**와 **§18-B 2**를 그대로 따른다(숫자·컬렉션명·throw 규칙 포함). 요약:
1. partners 지원 알림 → `operatorNotifications`(고객앱이 읽는 스키마, `shared/collections.ts` 상수). parity 테스트에 컬렉션명·필드.
2. `approvePartner` → 포털 토큰 발행·응답·감사로그·인박스 카드, SMS 템플릿 재사용.
3. partners 생성 문서 `leadStage:"new"`(shared enum), `status` 미변경, 수수료 50,000 하드코딩 제거.
4. 수수료 CMS 미설정 시 `getCommissionTiers` throw + 정산 내보내기 503 + 관리자 알림 1일 1회.
5. `createConsultationCore`를 `customer-home/shared/consultationCore.ts`로 올려 양 앱 재사용(복사 금지), `leadFlow.parity.test.ts`에 필드 집합(`portalToken`·`confirmationToken`·`slaDueAt`·`contactPreference`·`consultationActivities`) 단언.

규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 오류 위장(`.catch(() => [])`)·런타임 우회 금지. 8로케일 실번역. 항목마다 `_prod_batches/X1/PROGRESS.md` 체크. 검증 포그라운드. 커밋 1개 `X1: 파트너스 알림 컬렉션 통일·승인 시 포털 토큰 발행·리드 상태 표준·수수료 미설정 차단·상담 생성 코어 공유`. REPORT 원문(깨뜨려서 확인: 수수료 미설정 상태 정산 내보내기 503 출력 포함).
