---
intent: PL-AP1 — 사장님 10-30 "세부 상담 시간대 이거는 빼줘, 상담 희망 시간으로 하면 될 것 같아". 세컨드잡 신청 화면에서 "세부 상담 시간대" 선택칸을 없애고 "상담 희망 시간" 하나만 받는다. 서버는 세부 시간대를 더 이상 필수로 요구하지 않는다(옛 화면·옛 임시저장에서 값이 오면 그대로 저장 — 하위 호환). 관리자 화면의 기존 표시는 그대로(이미 값 없음 허용).
risk: medium
owns:
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/lib/consultationForm.ts
  - partners-recruiting/client/src/lib/consultationForm.test.ts
  - partners-recruiting/client/src/pages/ApplyTimeOptions.ts
  - partners-recruiting/client/src/pages/ApplyTimeOptions.test.ts
  - partners-recruiting/client/src/lib/applyFieldErrors.test.ts
  - partners-recruiting/server/partnersSchemas.ts
  - partners-recruiting/server/partnersSchemas.test.ts
  - partners-recruiting/client/src/pages/ap1.noTimeSlot.test.tsx
  - customer-home/scripts/admin-qa/journeyHelpers.mjs
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/pages/Apply.consent.test.tsx
  - _prod_batches/REPORT_PL-AP1.md
owns_source: 클로드 확인(main e468c12, 서브 조사 + 직접 확인) — Apply.tsx(196줄) :158 상담 희망 시간 `#apply-time-select`(onChange 에서 setPreferredTimeSlot("")), :159 세부 시간대 `#apply-timeslot-select`(required), 그 외 preferredTimeSlot 사용 :24 PreferenceDraft 타입·:26 FORM_FIELD_NAMES·:43 useState·:68 values·:89·:93 임시저장·:103 focus targetMap·:118 제출 payload. 검증·진행률 client/src/lib/consultationForm.ts(53줄) :5 타입·:25 필수 오류문구·:37·:48 진행률(total 5·6). 임시저장 정리 client/src/pages/ApplyTimeOptions.ts :1-6 timeOptions.slots·:15·:30·:34-37 sanitizePreferenceDraft. 서버 필수 server/partnersSchemas.ts:12 `preferredTimeSlot: z.string().trim().min(1,"세부 상담 시간대를 선택해 주세요.").max(40)`(submitConsultation 입력, routers.ts:77). 저장 경로는 이미 null 허용(shared/consultationCore.ts:86 `?? null`, messaging.ts:95-96 `{{time}}` 은 없으면 preferredTime). 완료 화면 ApplyComplete.tsx:24 `preferredTimeSlot || preferredTime`(수정 불필요). 영향 시험: lib/applyFieldErrors.test.ts:5, lib/consultationForm.test.ts:11·15, pages/ApplyTimeOptions.test.ts:42-70, server/partnersSchemas.test.ts:10·22·28·42·48. 서버 시험 다수(idempotency·leadFlow·operations 등)는 payload 에 값을 넣기만 함 — optional 이면 그대로 통과(수정 금지). QA customer-home/scripts/admin-qa/journeyHelpers.mjs:134-140(`#apply-time-select` 선택 → `#apply-timeslot-select` 활성 대기 5초 → selectOption) — 칸이 없어지면 대기에서 실패하므로 :136-140 을 지운다.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 owns 안 구현·새 시험을 마쳤지만 owns 밖 시험 2개가 깨져 계약대로 멈췄다 — pages/Apply.test.tsx:94·pages/Apply.consent.test.tsx:79 가 `getAllByRole("combobox")` 의 `selects[1]`(세부 시간대)을 순서 번호로 집어 값을 넣는다. 클로드 조사가 필드 이름(preferredTimeSlot·#apply-timeslot-select)으로만 grep 해 순서 번호 접근을 놓쳤다
open:
  - none
---

# PL-AP1 — 세컨드잡 신청 화면 "세부 상담 시간대" 삭제

## 2차 이어서 하기 (먼저 읽어라)
작업 트리에 1차 변경(owns 안 10개 파일 + ap1.noTimeSlot.test.tsx)이 미커밋으로 있다. 되돌리지 말고 이어서.
1. `pages/Apply.test.tsx:94` 와 `pages/Apply.consent.test.tsx:79` 의 `fireEvent.change(selects[1], { target: { value: "오전 9시~10시" } });` 한 줄씩만 삭제(세부 시간대 칸이 없어졌다). 그 외 줄·단언 수정 금지. 두 파일 단독 vitest 통과.
2. `partners-recruiting/shared/productImageManifest.json` 은 빌드·시험이 다시 만든 생성 파일이다 — **커밋하지 마라**(`git -C <레인> checkout -- partners-recruiting/shared/productImageManifest.json` 로 되돌린 뒤 커밋).
3. verify 포그라운드 끝까지 exit 0 → 1차 변경과 함께 커밋 하나. REPORT 에 2차 절.

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. 모든 파일 200줄 이하. 커밋 `fix(coway): PL-AP1 세컨드잡 신청 화면 세부 상담 시간대 삭제` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - 새 `client/src/pages/ap1.noTimeSlot.test.tsx`: Apply 를 렌더(기존 Apply.test.tsx 의 목 방식을 따른다)하면 `#apply-time-select` 는 있고 `#apply-timeslot-select` 와 "세부 상담 시간대" 글자는 없다. 상담 희망 시간만 고르고(다른 필수칸 채움) 제출하면 mutation 이 1회 불리고 payload 에 preferredTimeSlot 키가 없다.
   - `server/partnersSchemas.test.ts`: 세부 시간대 없이 파싱 성공, 값이 있으면 그대로 통과(최대 40자) 단언으로 바꾼다(필수 오류 단언은 "없어도 통과"로 교체 — 지우지 말고 바꿔라).
   - `consultationForm.test.ts`: 진행률 total 이 하나 줄어든 값(5→4, 6→5) 단언으로 교체. `applyFieldErrors.test.ts:5`·`ApplyTimeOptions.test.ts` 의 세부 시간대 단언은 삭제된 필드에 맞게 교체(세부값 정리 시험은 "옛 임시저장에 preferredTimeSlot 이 있어도 무시되고 오류 없음"으로).
   - expect 개수 전·후를 파일별로 REPORT 에(줄면 이유).
2. `Apply.tsx`: :159 세부 시간대 label 전체 삭제, :158 onChange 의 `setPreferredTimeSlot("")` 삭제, preferredTimeSlot 상태·타입·FORM_FIELD_NAMES·임시저장·focus map·제출 payload 에서 제거. 상담 희망 시간 칸·옵션은 그대로.
3. `consultationForm.ts`: 세부 시간대 필수 검사·진행률 항목 제거. `ApplyTimeOptions.ts`: slots 목록과 sanitize 의 세부값 처리 제거(옛 임시저장 값은 조용히 무시).
4. `server/partnersSchemas.ts:12` → `preferredTimeSlot: z.string().trim().max(40).optional(),`(오류 문구 삭제). 저장 코드는 건드리지 마라.
5. `customer-home/scripts/admin-qa/journeyHelpers.mjs`: :136-140(세부 시간대 활성 대기·선택) 삭제, :134-135 주석을 "희망 시간 선택"으로. 그 외 그대로.
6. `grep -rn "apply-timeslot-select\|세부 상담 시간대" partners-recruiting/client/src customer-home/scripts/admin-qa` 0줄 확인 → 단일 vitest → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, grep 결과, verify 끝 30줄(두 앱).

## 하지 마라 / 해도 된다
- 하지 마라: 상담 희망 시간 옵션 변경, 서버 저장 코드·관리자 화면·완료 화면 수정, 옵션 위치 이동, 다른 서버 시험 수정, 시험 단언 삭제로 통과시키기.
- 해도 된다: 세부 시간대 관련 코드·시험 단언 교체, 서버 스키마 optional 화, QA 대기 5줄 삭제.
