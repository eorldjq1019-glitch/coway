---
intent: PL-B6d — LLM 호출 안전화(S). 상품 번역이 Gemini API 키를 URL 쿼리(`?key=`)에 실어 보내 프록시·로그·오류 보고에 키가 남을 수 있고, LLM fetch 4곳에 타임아웃이 없어 응답이 늦으면 서버 함수가 30초 상한까지 붙잡힌다.
risk: medium
owns:
  - customer-home/server/routers/llmOps.ts
  - customer-home/server/_core/llmFetch.ts
  - customer-home/server/llmFetch.test.ts
  - customer-home/server/llmOps.keyHeader.test.ts
  - _prod_batches/REPORT_PL-B6d.md
owns_source: 클로드 확인(main 6074b9f) — customer-home/server/routers/llmOps.ts(198줄, 한도 직전) translateProductText 의 fetch `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${rawKey}`(파일 :116 부근), testConnection 은 이미 헤더(:51 x-goog-api-key, :53 Authorization Bearer, :55 x-api-key) / fetch 4곳 모두 AbortSignal 없음, vercel.json maxDuration 30 이 유일한 상한 / 실패 경로는 failAiJob 호출 후 `{ ok:false, ... }` 반환(catch 포함) / fetch 를 가짜로 바꾸는 시험 server/idm4.test.ts·idm4b.test.ts·idm4c.test.ts(vi.stubGlobal, URL 단언 없음), server/auditCoverage.test.ts 는 원문 검사(createAuditLog 문자열 존재 — 유지할 것, owns 밖). imageGeneration.ts 는 범위 밖.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B6d — LLM 키 헤더 이전·타임아웃

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. llmOps.ts 는 200줄 이하 유지(헬퍼를 새 파일로).
4. 커밋은 항목별(`fix(coway): PL-B6d-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지. 키 값을 로그·오류 메시지·감사 afterJson 에 넣지 마라.

## 할 일
1. **fetch 헬퍼**: 새 `server/_core/llmFetch.ts` — `export async function llmFetch(url: string, init: RequestInit, timeoutMs = 10_000): Promise<Response>` 가 `AbortSignal.timeout(timeoutMs)` 를 init.signal 로 넣어 fetch(호출자가 signal 을 이미 줬으면 `AbortSignal.any([그것, timeout])`). `new URL(url).searchParams` 의 키 이름 중 소문자로 바꿔 `key`·`api_key`·`apikey`·`access_token` 인 것이 하나라도 있으면(값이 비어도) 호출 전에 `throw new Error("llmFetch: API key must be sent in a header")`(메시지에 URL·값을 넣지 마라).
   - 시험 `server/llmFetch.test.ts`: fetch 목은 **전달받은 init.signal 의 abort 이벤트에서만** reject(자체 타이머로 거부하지 않는다) — 가짜 타이머를 쓰지 말고 짧은 실제 timeoutMs(50)로 호출 → reject·signal.aborted === true·signal 이 전달됐음 단언 / 호출자 signal 결합: timeoutMs 60000 + 호출자 `AbortController` 를 넘기고 `abort()` → 즉시 reject·전달된 합성 signal.aborted === true / 정상 → 응답 그대로 / `?key=abc`·`?KEY=abc`·`?%6b%65%79=abc`·`?key=`·`?a=1&key=x&key=y`·`?api_key=z` → 즉시 throw·fetch 0회 / 오류 메시지에 "abc" 미포함.
2. **번역 키 헤더 이전**: translateProductText 의 URL 에서 `?key=${rawKey}` 를 지우고 headers 에 `"x-goog-api-key": rawKey` 추가. fetch 4곳 전부 llmFetch 로(번역 20초, 연결 시험 10초).
   - 시험(새 `server/llmOps.keyHeader.test.ts` — idm4*.test.ts 는 수정 금지, 목 방식만 복사): stubGlobal fetch 의 첫 인자 URL 에 "key=" 없음, init.headers["x-goog-api-key"] 가 설정 키 / fetch 가 AbortError 로 reject → failAiJob 1회 호출·응답 ok:false·message 에 키 문자열 미포함 / testConnection 3종도 llmFetch 경유(헤더 단언 유지).

## 하지 마라 / 해도 된다
- 하지 마라: imageGeneration.ts·모델 이름·프롬프트·캐시·감사 문구 변경, 키 저장 방식 변경.
- 해도 된다: 새 헬퍼·시험 파일. 기존 idm4·idm4b·idm4c 시험은 그대로 통과해야 한다(깨지면 고치지 말고 실패 이유를 적고 멈춰라).
