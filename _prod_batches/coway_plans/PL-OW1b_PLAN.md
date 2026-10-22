---
intent: PL-OW1b — PL-OW1 합류 후 보정 3건. ① PL-B7b2 시험(leadReapply.core.test.ts)의 '배정 조회 0회' 카운터가 siteSettings 조회까지 세어, OW1 이 신청마다 잠금 요일을 읽게 되자 2건 실패(파트너스 vitest 533/535) ② 사이트 설정 저장이 Promise.all 이라 일부 키만 저장될 수 있다(문구는 반영됐는데 잠금 요일 저장 실패) ③ 잠금 요일 조회 자체가 실패(Firestore 장애·타임아웃)하면 예외가 그대로 나가 모든 신청이 막힌다.
risk: medium
owns:
  - partners-recruiting/server/leadReapply.core.test.ts
  - partners-recruiting/server/idempotency.test.ts
  - partners-recruiting/server/applyDayLock.ts
  - partners-recruiting/server/applyDayLock.test.ts
  - customer-home/server/db/partnerSettings.ts
  - customer-home/server/partnerSettings.atomic.test.ts
  - customer-home/server/partnerOps.m4.test.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-OW1b.md
owns_source: 클로드 확인(main, OW1 합류 직후) — 파트너스 `npm test` 실패 2건: server/leadReapply.core.test.ts:65-76 "same idempotency key…"·"merge…" 의 `expect(calls.lookups).toBe(0)` 가 1 — 목 :18-23 query().get 이 trackingEvents 외 모든 컬렉션 조회를 lookups 로 센다, OW1 의 server/applyDayLock.ts assertApplyDayOpen → server/db/core.ts:190-195 getSetting(siteSettings doc get, 없으면 where 조회)이 그 1회 / customer-home/server/db/partnerSettings.ts:~55-83 updatePartnerSiteSettings 가 tasks 배열을 `Promise.all`(partnerUpsertSetting = siteSettings/{key} 쓰기, evidenceNote delete 포함) / applyDayLock.ts:9-28 은 JSON 파싱 오류만 잡고 getSetting 예외는 전파.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-OW1b — OW1 합류 보정

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(파트너스는 시험 파일도 센다 — 기존 시험 파일 줄 수를 늘리지 마라).
4. 커밋은 항목별(`fix(coway): PL-OW1b-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, 단언 값(0) 변경 금지 — 카운터가 무엇을 세는지만 의도대로 좁힌다.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **시험 카운터 의도 정합**: leadReapply.core.test.ts 의 lookups 는 '배정 조회(agentAttendances·users·consultationRequests count 등)'를 세려는 것 — 목 query().get 의 제외 조건에 `siteSettings` 를 추가(`col !== "trackingEvents" && col !== "siteSettings"`). idempotency.test.ts 에 같은 구조의 카운터가 있으면 같은 방식으로. 그 외 단언 변경 금지. 줄 수 늘리지 마라(같은 줄 수정).
2. **설정 저장 원자화**: updatePartnerSiteSettings 의 siteSettings 쓰기를 `firestore.batch()` 하나로 모아 한 번에 commit — partnerUpsertSetting 이 쓰는 것과 같은 문서·필드(`{ settingKey, settingValue, updatedAt }`, 원문 확인)를 batch.set 으로, evidenceNote 삭제도 batch.delete 로(지금은 실패를 삼키고 있다 — batch 에 넣으면 실패 시 전체 실패가 되므로 **evidenceNote 삭제는 batch 밖에 지금처럼 catch 로 남긴다**). 다른 저장 함수(savePartnerCommission 등)는 그대로.
   - 새 시험 `server/partnerSettings.atomic.test.ts`: batch.commit 실패 → 함수 throw, 어떤 설정 문서도 바뀌지 않음(목 batch 는 commit 때만 반영) / 정상 → 입력 키 문서 모두 갱신, 입력에 없는 키(예 heroHeadline 미전송)는 미변경 / partnerOps.m4.test.ts 기존 단언 유지(목에 batch 추가는 허용).
3. **조회 실패 시 신청 허용**: applyDayLock.ts assertApplyDayOpen 에서 getSetting 호출을 try/catch — 예외면 `await captureServerError(err, { stage: "applyDayLock.read" })`(server/_core/monitoring 의 실제 export 이름 원문 확인) 후 return(잠금 없음으로 통과). 파싱 실패도 지금처럼 통과.
   - 시험(applyDayLock.test.ts 줄 수 늘리지 말고 필요하면 새 파일 `server/applyDayLock.fail.test.ts` — owns 로 본다): getSetting reject → 통과·capture 1회 / getSetting 이 timeout 처럼 지연 후 reject → 통과.
4. 마지막에 `cd customer-home && node scripts/ds/scan-public-writes.mjs --write`(재생성 전 public-writes.json 이 정상 JSON 인지 확인 — 충돌 표시가 있으면 멈추고 보고).

## 하지 마라 / 해도 된다
- 하지 마라: 잠금 요일 판정 규칙·메시지 변경, 다른 설정 키 형식 변경, Apply 화면 수정.
- 해도 된다: 목에 batch·captureServerError 추가, 새 시험 파일.
