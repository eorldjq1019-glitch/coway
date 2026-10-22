---
intent: PL-B2c1 — 마케팅 수신 동의 화면·CSV 정상화. 목록이 '최대 limit×3 건만 읽고 메모리로 거른 뒤 자르기'라 100명을 넘으면 나머지를 볼 수 없고, CSV 는 1000건에서 조용히 잘리며, 잘못된 시각 값이 '지금 시각'으로 표시되고(shared/kst.ts toKstDate 가 실패 시 new Date() 반환), 철회 시각만 문자열로 저장돼 정렬·비교 타입이 섞인다.
risk: medium
owns:
  - customer-home/server/routers/marketingConsents.ts
  - customer-home/server/db/marketingConsentList.ts
  - customer-home/server/db/consentTime.ts
  - customer-home/server/consentTime.test.ts
  - customer-home/server/marketingConsents.cursor.test.ts
  - customer-home/server/marketingConsents.test.ts
  - customer-home/server/marketingConsents.decrypt.test.ts
  - customer-home/server/listOrder.test.ts
  - customer-home/server/qf2.presidentOnly.test.ts
  - customer-home/server/exportDecrypt.test.ts
  - customer-home/server/branch.isolation.routers2.test.ts
  - customer-home/server/partnerExclusion.aggregate.test.ts
  - customer-home/client/src/pages/AdminMarketingConsents.tsx
  - customer-home/client/src/locales/*.json
  - customer-home/client/src/lib/adminHelp/screens/marketing.ts
  - customer-home/server/repo/tx-ledger.json
  - _prod_batches/REPORT_PL-B2c1.md
owns_source: 클로드 확인(main 6074b9f) — customer-home/server/routers/marketingConsents.ts(199줄, 200줄 한도 직전) list :37-91 `where("marketingConsentAt","!=",null).orderBy(같은 필드, needsRenewal?asc:desc).limit(input.limit*3)` → 메모리 필터(철회·isPurged :54, 지점 :57-60, source :62-66, 2년 :68-70) → 항상 내림차순 재정렬 :72-76(asc 쿼리와 어긋남) → slice, total :90 은 읽은 건수 / exportCsv :93-165 `.limit(1000)` 커서 없음·잘림 무표시 / optOut :170-196 `marketingOptOutAt`·`updatedAt` 을 `new Date().toISOString()` 문자열로 저장 / 시각 해석 shared/kst.ts toKstDate 는 잘못된 값에 new Date() 반환(이 계약은 kst.ts 를 고치지 않고 새 헬퍼 사용) / 소비처 server/sms/smsPolicy.ts:17·30(Date|string 수용), server/sms/smsSendService.ts:129(스냅샷 복사) / 화면 client/src/pages/AdminMarketingConsents.tsx(189줄) list 를 limit:100 로 호출, "100+" 표시 / 도움말 client/src/lib/adminHelp/screens/marketing.ts 의 "/marketing-consents" 항목("최대 100명 단위") / 이 라우터를 부르는 시험은 `grep -rln "marketingConsents" --include=*.test.* server client scripts` 로 열거(owns 에 전부).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B2c1 — 마케팅 수신 동의 목록·CSV

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지(기존 버튼 클래스 재사용).
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 200줄 규칙: 라우터에서 조회·CSV 로직을 `server/db/marketingConsentList.ts` 로 옮겨 라우터는 입력·권한·감사만.
4. 커밋은 항목별(`fix(coway): PL-B2c1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(쿼리 체인 목은 새 체인에 맞게 바꾸되 단언 의미 유지, REPORT 에 전후 표), 목에 맞춘 SDK 메서드 존재 분기(`typeof q.startAfter === "function"` 등) 금지.

## 할 일
1. **시각 헬퍼**: 새 `server/db/consentTime.ts` — `export function toConsentDate(v: unknown): Date | null`: Date(유효) → 그대로, `{ toDate(): Date }`(Firestore Timestamp) → toDate(), 문자열 → `Date.parse` 가 유한하고 **앞 10자가 YYYY-MM-DD 면 월이 1~12 이고 일이 그 달의 말일(`new Date(Date.UTC(Y, M, 0)).getUTCDate()`) 이하인 경우만**(`"2026-02-30"` 이 3월 2일로 넘어가는 것 차단 — 시각대 변환과 무관하게 문자열의 날짜 부분만 본다), 그 외(null·undefined·""·0·"abc"·"2026-13-45"·NaN Date) → null. 라우터의 kstDateTime·isOlderThanTwoYears·정렬이 이것을 쓴다(null 이면 표시 "", 재동의 판정 false, 정렬 맨 뒤). shared/kst.ts 수정 금지.
   - 시험 `server/consentTime.test.ts`: 위 입력 전부 + `"2026-09-01T10:00:00Z"`·`"2026-09-01T19:00:00+09:00"`(같은 순간)·`"2026-09-01"`(날짜만 → 유효)·`"2026-02-30"`·`"2026-02-30T10:00:00Z"`(→ null) / `"2026-09-01T00:00:00+09:00"`(UTC 로는 8월 31일 — 유효로 통과).
2. **철회 시각 Timestamp + 감사 원자화**: optOut 의 `marketingOptOutAt`·`updatedAt` 을 `new Date()`(Date 객체 → Firestore Timestamp)로. 문서 갱신과 감사 기록을 `firestore.runTransaction` 하나로 — 감사 문서 id 는 트랜잭션 **밖에서 한 번** `firestore.collection("auditLogs").doc().id` 로 미리 받아 모든 재시도에서 같은 id 를 쓰고, 안에서 `tx.update(doc, …)` + `txAuditLog(tx, <그 id>, …)`(server/db/txAudit.ts:5, server/db/timeline.ts:67 사용례 형식). 감사 afterJson 의 marketingOptOutAt 은 ISO 문자열 유지. server/repo/tx-ledger.json 에 사이트 `server/routers/marketingConsents.ts#optOut#1`(또는 옮긴 파일 기준 이름) 항목을 기존 형식으로 추가. 시험: 감사 쓰기가 실패하면(tx 안에서 throw) update 도 반영 0회. smsPolicy·smsSendService 는 수정 금지(이미 Date 수용) — 대신 `grep -rn "marketingOptOutAt" server shared client/src` 결과를 REPORT 에 붙이고 소비처마다 Date 수용 여부 한 줄.
   - 시험: optOut 후 update 인자의 marketingOptOutAt instanceof Date.
3. **목록 커서**: 저장값이 Timestamp·문자열로 섞여 있을 수 있으므로(백필 전) 커서는 **원래 저장 타입을 보존**한다: `cursor: z.object({ kind: z.enum(["ts", "str"]), v: z.string().min(1).max(64), id: z.string().trim().min(1).max(128) }).nullish()` — kind "ts" 는 v 가 `z.string().datetime()` 을 통과하는 ISO 여야 하고(아니면 입력 단계 BAD_REQUEST — `{kind:"ts",v:"abc"}` 가 서버 오류가 되지 않게) → `Timestamp.fromDate(new Date(v))`, kind "str" 은 v 를 문자열 그대로 startAfter 첫 인자로. 응답 `{ items, nextCursor: {kind,v,id} | null, hasMore: boolean }`(total 필드는 지우지 말고 `items.length` — 화면이 안 쓰면 그대로). 조회는 `where("marketingConsentAt","!=",null).orderBy("marketingConsentAt", dir).orderBy(FieldPath.documentId(), dir)` + cursor 가 있으면 `startAfter(복원값, cursor.id)`, 한 번에 200건씩 최대 5라운드. **문서를 하나씩 순서대로** 메모리 필터(기존 조건 그대로)에 넣고, 통과분이 limit 에 닿는 **그 문서에서 즉시 멈추고 그 문서를 nextCursor** 로 삼는다(같은 라운드에 남은 문서가 있거나 라운드가 꽉 찼으면 hasMore=true). 통과분이 limit 에 못 미친 채 5라운드가 끝나면 마지막으로 읽은 문서를 nextCursor·hasMore=true, 더 읽을 문서가 없으면 null·false. **정렬은 쿼리 방향 그대로**(메모리 재정렬 제거 — 재동의 필터는 오래된 순, 기본은 최신 순). 사실 전제: 운영 쓰기 경로(consultationCore·autoAssign)는 전부 Date→Timestamp 로 저장하고 문자열은 시험·QA 시드에만 있다 — 문자열이 섞이면 Firestore 가 타입별로 묶어 정렬하는데, 이 계약은 kind 커서로 **누락·중복 없음**만 보장하고 타입 혼재 정렬은 백필(PL-B2c2)로 해소한다. 이 한계를 REPORT 에 한 줄로.
   - 시험 `server/marketingConsents.cursor.test.ts`(Firestore 목은 기존 marketingConsents.test.ts 방식, 메서드 체인 기록): 첫 페이지 → nextCursor 존재·두 번째 호출이 startAfter(복원값, id) 로 이어짐 / 200건 모두 통과·limit 100 → 두 페이지 합이 정확히 200건(101~200번 누락 없음) / 같은 시각 문서 2건이 페이지 경계에 걸려도 중복·누락 없음 / 문자열 저장 문서가 경계에 걸리면 kind "str" 커서로 이어짐 / 철회 문서만 200건 연속 → 다음 라운드로 넘어감 / 5라운드 후 멈춤·hasMore true / needsRenewal → asc 쿼리·응답도 오래된 순 / 시각이 "abc" 인 문서 → 표시 "" 이고 목록에서 빠지지 않음.
4. **CSV 상한 오류**: exportCsv 를 같은 커서 반복으로 문서를 하나씩 필터하며 통과 행을 모은다 — **통과 행이 5001번째가 되는 순간 즉시** `TRPCError({ code: "BAD_REQUEST", message: "내보낼 대상이 5,000건을 넘습니다. 출처·재동의 필터로 나눠 내보내세요." })`(감사 기록·CSV 생성 0회), 정확히 5000행이면 데이터가 소진될 때까지 읽어 5001번째가 없음을 확인한 뒤 성공. 감사 afterJson 에 `rowCount` 와 `scanned`(읽은 문서 수). **ids**: `ids === undefined` 만 전체 대상, `ids` 가 주어졌는데 빈 배열이면 BAD_REQUEST("내보낼 대상을 선택하세요.")(지금은 빈 배열이 전체 개인정보 CSV 로 새는 경로), 원소가 있으면 그 ids 만.
   - 시험: 행 5000 → 성공·rowCount 5000 / 5001 → BAD_REQUEST·createAuditLog 0회 / ids 2건 → 2행 / ids [] → BAD_REQUEST·감사 0회.
5. **화면 '더 보기'**: AdminMarketingConsents.tsx 를 `trpc.marketingConsents.list.useInfiniteQuery({ source, needsRenewal, limit: 100 }, { getNextPageParam: (p) => p.nextCursor ?? undefined })` 로, 페이지 items 를 이어 붙여 표시, hasNextPage 면 목록 아래 "더 보기" 버튼(i18n 키 `marketing.loadMore`, 8개 로케일 — ko "더 보기"). "100+" 표시는 '불러온 N명'으로(i18n 키 `marketing.loadedCount`, `{{count}}`). data-testid="marketing-limit-text" 유지. 200줄 넘으면 목록 부분을 하위 컴포넌트로.
6. **도움말**: marketing.ts "/marketing-consents" 의 "최대 100명 단위 목록을 조회합니다" 를 "목록은 100명씩 불러오며 '더 보기'로 이어서 봅니다" 로, CSV 문장 뒤 cautions 에 "CSV 는 한 번에 5,000건까지이며 넘으면 필터로 나눠 내보내야 합니다" 추가 → `node scripts/admin-help-hash.mjs /marketing-consents` 로 sourceHash, reviewedAt 오늘 KST.

## 하지 마라 / 해도 된다
- 하지 마라: shared/kst.ts·smsPolicy.ts·smsSendService.ts·consultationCore.ts 수정, 인덱스 파일 수정(단일 필드 + documentId 정렬은 자동 색인 — 필요하다고 판단되면 고치지 말고 REPORT 에), 기존 저장 문서 변환(백필은 PL-B2c2), presidentProcedure 권한 변경.
- 해도 된다: 새 db 파일·시험 파일 생성, 위 owns 시험의 쿼리 체인 목 갱신, 로케일 키 2개 추가.
