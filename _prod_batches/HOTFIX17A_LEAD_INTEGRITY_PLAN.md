---
intent: 재감사(2026-09-07) 차단급 — 중복 상담 신청 시 기존 리드의 portalToken을 익명 신청자에게 반환(전화번호만 알면 타인 포털 접근), 중복 재신청이 설치완료 건도 leadStage를 new로 초기화, 예약 희망일이 UTC 변환으로 KST 00~09시 신청 시 전날로 저장. 개인정보·데이터 무결성이라 push 전 필수
risk: high
owns:
  - customer-home/server/db/autoAssign.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/client/src/components/home/ConsultSentView.tsx
  - customer-home/client/src/components/home/BookingDialog.tsx
  - customer-home/shared/kst.ts
  - customer-home/server/kstGuard.test.ts
  - customer-home/scripts/harness/baseline.json
  - customer-home/server/**/*.test.ts
  - customer-home/client/src/**/*.test.tsx
  - customer-home/client/src/locales/*.json
  - _prod_batches/HOTFIX17-A/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX17-A && npx vitest run server/ && npm run build && npm run harness
attempt: 1
prior_failure:
  - 15-A가 폴백 제거 대신 `.catch(() => [])`로 오류를 빈 상태로 위장했다. 이번엔 "중복이면 토큰을 아예 만들지도 반환하지도 않는다"를 응답 JSON 테스트로 고정한다
open:
  - none
---

# HOTFIX17-A — 리드 무결성·개인정보 차단 3건 (2026-09-07)

## 사실(클로드 확인, HEAD 16636ab)
- `server/db/autoAssign.ts:48` 같은 전화번호 24h 내 중복 판정 시 **기존 리드의 `portalToken`을 반환** → `server/routers/consultations.ts:74` 응답 → `client/src/components/home/ConsultSentView.tsx:85` 포털 링크·QR 표시. 익명 신청자가 전화번호만 알면 타인 상담 포털에 접근.
- `autoAssign.ts:39` 중복 재신청이 `leadStage:"new"`로 무조건 초기화(설치완료·종결 건 포함).
- `client/src/components/home/BookingDialog.tsx:94-95` 희망일을 `toISOString().split("T")[0]`로 전송 → KST 00~09시에 전날 날짜.
- `server/kstGuard.test.ts:21-23` `toISOString` 스캔 대상이 `server/**`만이라 클라이언트 위반을 못 잡음.

## 할 일(선택지 없음)
1. **중복 리드 응답에서 토큰 제거.** `autoAssign` 중복 분기는 `{ isDuplicate: true, docId }`만 반환, `portalToken`·`confirmationToken` 필드 자체를 넣지 않는다. `consultations.create` 응답 타입에서 중복 시 토큰은 `undefined`. `ConsultSentView`는 `isDuplicate`면 링크·QR 대신 "이미 접수된 상담이 있습니다. 기존 안내 문자를 다시 보내드릴까요?" + [문자 재발송] 버튼 → 기존 SMS 발송 로직(`server/sms*` 또는 `notifications` 안의 기존 함수 재사용, 신규 발송 채널 금지)으로 **기존 리드의 전화번호로만** 발송, 응답에 번호·토큰 미포함, 레이트리밋 3회/일/전화(기존 rateLimit 유틸 재사용). 테스트: 중복 제출 응답을 `JSON.stringify`해 `portalToken|confirmationToken|/my-consultation/` 0건 단언 + 재발송 4회째 429.
2. **stage 보존.** 중복 재신청 시 기존 `leadStage`가 `installed`·`completed`·`closed*`(shared enum에서 종결군 그대로 사용)면 **변경 없음**, 그 외도 stage는 그대로 두고 `reopenedAt`·`reopenCount`만 갱신. `LeadStageGuard` 우회 금지. 테스트 2건(종결군 유지 / 진행군 유지+reopenedAt 기록).
3. **KST 날짜.** `shared/kst.ts`에 이미 KST 유틸이 있으면 재사용, 없으면 `toKstDateString(d: Date): string`(YYYY-MM-DD, UTC+9) 추가. `BookingDialog.tsx` 두 곳을 이것으로 교체. `kstGuard.test.ts` 스캔 대상에 `client/src` 추가, 현재 위반 수를 `scripts/harness/baseline.json`에 `kstGuardClient`로 등록(래칫: 낮추기만). 위반 목록을 REPORT에 원문으로.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 리터럴 분할·allowlist·`process.env.VITEST` 분기·`.catch(() => ...)` 오류 위장 금지. 8로케일 실번역. 커밋 1개, 제목 `HOTFIX17-A: 중복 리드 포털 토큰 반환 차단, leadStage 보존, 예약일 KST 정정`. `git add`는 owns 경로만. REPORT 원문(중복 응답 JSON, 429 출력, kstGuard 위반 목록 포함).
