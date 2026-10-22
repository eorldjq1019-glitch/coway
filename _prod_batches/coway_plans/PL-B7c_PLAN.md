---
intent: PL-B7c — 파트너스 운영 안전장치. 운영 필수 키 1단계(경고 + health 에 키 유무 boolean), 분석 IP 해시의 고정 대체 비밀값 제거, 분석 레이트리밋 장애 시 fail-closed, 서버 Sentry 이벤트 개인정보 가림, Sentry CSP 허용, .env.example 정정.
risk: medium
owns:
  - partners-recruiting/server/_core/env.ts
  - partners-recruiting/server/_core/env.test.ts
  - partners-recruiting/server/ds/health.ts
  - partners-recruiting/server/ds/health.test.ts
  - partners-recruiting/server/track.ts
  - partners-recruiting/server/track.ratelimit.test.ts
  - partners-recruiting/server/track.iphash.test.ts
  - partners-recruiting/server/_core/monitoring.ts
  - partners-recruiting/server/_core/monitoring.test.ts
  - partners-recruiting/vercel.json
  - partners-recruiting/server/vercelConfig.test.ts
  - partners-recruiting/.env.example
  - _prod_batches/REPORT_PL-B7c.md
owns_source: 클로드 확인(main 028fcbf) — env.ts:16-18 SENSITIVE_ENVELOPE_KEY 는 warn 만, 운영 throw 블록(:19-31)에 ENVELOPE·IP_HASH_SECRET 없음 / track.ts:95 `process.env.IP_HASH_SECRET || "dev-only-fallback-ip-hash-secret-32-chars"` / track.ts:61-66 TOO_MANY_REQUESTS 외 예외를 삼켜 통과(fail-open), track.ratelimit.test.ts:68 이 fail-open 을 단언 / server/_core/monitoring.ts(21줄) beforeSend 없음·setExtras(context) 그대로 / vercel.json:35 CSP connect-src 에 sentry 없음 / ds/health.ts:20-27 응답 {status} 만, health.test.ts:64·89·106 toEqual 고정 / .env.example 에 IP_HASH_SECRET 없음, :40-42 Sentry 주석이 "대체됨"이라 코드와 어긋남. 가림 유틸은 server/_core/tokenPath.ts:20 maskTokenPath·:43 maskTokenDeep(클라이언트 client/src/lib/monitoring.ts:4-62 scrubSentryEvent 가 같은 방식).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-B7c — 파트너스 운영 안전장치 (1단계)

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**: 각 항목은 시험을 먼저 고치거나 추가해 실패를 확인한 뒤 구현한다.
4. 커밋은 항목별(`fix(coway): PL-B7c-<번호> …`), 마지막에 REPORT(verify 출력 원문 끝 30줄·항목별 판정·common-security 표 중 3·6·9절).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(바뀌는 기대값은 고치되 REPORT 에 전후 표기), 목에 맞춘 존재 분기 금지, 문자열 쪼개기 금지.

## 할 일
1. **운영 필수 키 1단계 (기동 거부 아님)**: env.ts 에 `export function getKeyReadiness(): { envelope: boolean; ipHash: boolean }` — envelope = SENSITIVE_ENVELOPE_KEY 를 `trim()` 한 길이 ≥ 32, ipHash = IP_HASH_SECRET 를 `trim()` 한 길이 ≥ 32(공백만인 값은 false). `validateCoreEnv()` 는 운영(ENV.isProduction)에서 둘 중 하나라도 false 면 `console.error("[CONFIG] ... 2단계 배포에서 기동 거부 예정")`(키 **이름만**, 값 출력 금지) — **throw 하지 마라**(운영 다운 위험, 2단계는 운영 확인 후 별도 계약). 기존 throw 4종은 그대로.
   - 시험(env.test.ts 에 추가): 운영 + 두 키 없음 → throw 없음·console.error 1회·getKeyReadiness 둘 다 false / 31자 → false / 32자 → true / 공백 32개 → false / 출력 문자열에 키 값이 없음.
2. **health 에 키 유무**: ds/health.ts 의 200·503 응답 본문에 `keys: getKeyReadiness()` 를 추가(boolean 두 개만). health.test.ts:64·89·106 의 toEqual 기대값에 keys 를 넣어 고친다. 추가 시험: 키 값을 넣은 상태에서 `JSON.stringify(res.body)` 에 그 값이 포함되지 않음.
3. **IP 해시 대체 비밀값 제거**: track.ts:95 의 고정 문자열 대체를 없앤다. 규칙 — IP_HASH_SECRET 이 있으면 지금 코드와 같은 HMAC(비밀값 + 기존 날짜 문자열, 날짜 계산식 변경 금지); 없고 운영이면 레코드 `ip_hash`(track.ts:110 의 실제 필드명) 에 고정 표식 문자열 `"unconfigured"` 를 넣는다(IP 를 해시하지 않는다 — Supabase 스키마 customer-home/docs/analytics_events.sql:13 이 `ip_hash VARCHAR(64) NOT NULL` 이라 null 은 저장 실패); 없고 운영이 아니면 개발용 상수 사용 가능(상수는 track.ts 안 `DEV_ONLY_IP_HASH_SECRET` 이름으로, 운영 분기에서 절대 쓰이지 않게). 비밀값 판정은 `trim()` 뒤 길이 ≥ 32(공백만인 값은 없는 것으로).
   - 새 시험 `server/track.iphash.test.ts`: (a) 비밀값 있음 → ip_hash 64자 hex (b) 운영+없음 → 저장 레코드 ip_hash === "unconfigured"·응답 200·레코드 어디에도 원 IP 문자열 없음 (c) 비운영+없음 → hex (d) 공백 32개 비밀값 + 운영 → "unconfigured". 저장 레코드는 기존 track.firestore.test.ts 의 목 방식을 복사해 확인.
4. **레이트리밋 장애 fail-closed**: track.ts:61-66 — TOO_MANY_REQUESTS 는 지금처럼 429, **그 외 예외는 503 `{ error: "RATE_LIMIT_UNAVAILABLE" }` 반환 후 즉시 return**. track.ratelimit.test.ts:68 (b) 를 503 기대로 바꾸고, 이 경우 Supabase fetch·Firestore batch 호출이 **0회**임을 단언(부수효과 0회).
5. **서버 Sentry 가림**: monitoring.ts 에 `export function scrubServerEvent(event: any): any` — ① event.extra·event.contexts 를 **모든 깊이까지 재귀**로 처리: 키 이름이 `/phone|tel|mobile|token|secret|password|account|email/i` 에 맞으면 값 "[redacted]", 그 외 문자열 값은 ③④ 적용(배열 원소 포함, 순환 참조는 WeakSet 으로 건너뜀) ② event.transaction·request.url·query_string·request.headers(①과 같은 재귀 규칙 — 키 이름 판정 + 문자열 값 가림)·message·exception.values[].value·exception.values[].stacktrace.frames[].filename·breadcrumbs[].message·breadcrumbs[].data.url/to/from 에 ③④ 적용(클라이언트 client/src/lib/monitoring.ts:7-8·37-43·52-61 이 가리는 필드와 같게) ③ 경로·쿼리 가림: 전체 문자열을 한 번에 decode 하지 말고 **유효 `%XX` 를 부분 디코딩**: 한 번에 `s.replace(/(?:%[0-9A-Fa-f]{2})+/g, m => { try { return decodeURIComponent(m); } catch { return m.replace(/%([0-7][0-9A-Fa-f])/g, (_, h) => String.fromCharCode(parseInt(h, 16))); } })`(UTF-8 로 못 푸는 구간은 ASCII 범위 `%00-%7F` 만 글자로) 를 문자열이 더 바뀌지 않을 때까지 최대 3회 반복(이중 인코딩 `%2574` 대응)한 뒤 `maskTokenPath` — 인코딩된 `?%74oken=SECRET`·`/partner%2Fp%2FSECRET` 도 가려져야 한다 ④ 전화번호 가림: 국내형 `01[016789]` + 7~8자리(하이픈·공백·점 허용)와 국제형 `\+82[\s-]?1[016789]` 로 시작하는 번호 모두 `***` 로. `Sentry.init` 에 `beforeSend: scrubServerEvent` 와 `beforeSendTransaction: scrubServerEvent`(tracesSampleRate 로 만들어지는 transaction 은 beforeSend 를 안 거친다), captureServerError 의 setExtras 에도 가린 값. 클라이언트 client/src/lib/monitoring.ts 는 수정 금지(참고만).
   - 새 시험 `server/_core/monitoring.test.ts`: 토큰 경로 URL·인코딩된 토큰 URL·`?%74oken=SECRET&bad=%ZZ`·`?%2574oken=SECRET`·`%E0%A4%74oken=SECRET`(셋 다 예외 없이 처리하고 결과에 `SECRET` 없음)·`request.headers: { "x-customer-phone": "010-1234-5678" }`·`Sentry.init` 이 받은 옵션에 beforeSend·beforeSendTransaction 둘 다 scrubServerEvent(Sentry 모듈 목으로 단언)·transaction·stack frame filename·breadcrumb data.url 에 든 토큰 경로·`{ phone: "010-1234-5678" }`·`{ contexts: { form: { customerPhone: "010-1234-5678" } } }`(중첩)·메시지 안 `01012345678`·`+82 10-1234-5678`·`+821012345678` — 각각 원문이 결과 JSON 어디에도 없음을 단언, 민감하지 않은 키(예: `step: "submit"`)는 보존, 순환 참조 객체에서 예외 없음.
6. **Sentry CSP**: vercel.json:35 CSP 의 connect-src 끝에 `https://*.ingest.sentry.io https://*.ingest.us.sentry.io` 추가(다른 지시어 변경 금지). vercelConfig.test.ts 에 CSP 헤더 값의 connect-src 에 두 호스트가 있는지 단언 추가.
7. **.env.example**: `IP_HASH_SECRET=`(주석: 32자 이상 임의 문자열, 운영 필수 — 1단계는 경고·2단계 기동 거부) 추가, :40-42 Sentry 주석을 "SENTRY_DSN·VITE_SENTRY_DSN 을 넣으면 서버·클라이언트 오류가 Sentry 로 전송된다(서버는 토큰 경로·전화·민감 키 가림, 클라이언트는 토큰 경로 가림)"로 사실대로 고친다. 값은 비워 둔다.

## 범위 밖 (하지 마라)
- FAQ·JSON-LD·AssuranceBadges·Strength 단정 문구 — 고객 공개 문구라 C 단계(사장님 확인 후 공개)로 이관. 손대지 마라.
- 운영 키 2단계 throw, 복사본 쌍·동의 버전·재신청 병합(B7a·B7b).

## 해도 된다
- 바뀌는 기대값이 있는 위 시험 파일의 해당 단언 수정, 새 시험 파일 2개 생성, track.ts 안 상수 추가.
