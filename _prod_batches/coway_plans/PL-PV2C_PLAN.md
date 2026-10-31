---
intent: PL-PV2C — PL-PV2(32cc8a4, 레인 pv2) 3차. 클로드 검수 결함 — 두 스크립트가 서비스 계정 JSON 파싱 실패 때 e.message 를 출력한다. Node 26 의 JSON.parse 오류 메시지는 입력 앞 10자를 담는다(재현: Unexpected token 'a', "abcdefSECR"... is not valid JSON) — 자격증명 조각이 터미널에 찍힐 수 있다. 원문 없는 고정 문구로 바꾼다.
risk: high
owns:
  - customer-home/scripts/purge-related-for-purged-leads.ts
  - customer-home/scripts/legal-doc-replace.ts
  - customer-home/scripts/pv2c.noSecretInErrors.test.mjs
  - _prod_batches/REPORT_PL-PV2C.md
owns_source: 클로드 확인 — purge-related-for-purged-leads.ts:22 console.error 에 자격증명 파싱 실패 e.message 포함, legal-doc-replace.ts:114 console.error 에 자격증명 실패 e.message 포함. 두 파일 모두 dotenv 로 .env·.env.local 을 읽고 FIREBASE_SERVICE_ACCOUNT_JSON 을 JSON.parse 한다.
verify: cd customer-home && npx vitest run scripts/pv2c.noSecretInErrors.test.mjs scripts/purge-related-for-purged-leads.test.mjs scripts/legal-doc-replace.test.mjs --testTimeout=20000 && npx tsc --noEmit -p .
attempt: 3
prior_failure:
  - 예외 메시지를 그대로 출력해 자격증명 조각이 새어 나갈 수 있었다 — 자격증명을 다루는 코드의 오류 출력은 고정 문구로
  - 시험 확장자를 vitest include 와 다르게 지정했다(PV2B 에서 수정)
open:
  - none
---

# PL-PV2C — 자격증명 파싱 오류 출력에서 원문 제거

이 레인(pv2)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **운영 접속·스크립트 실행 금지.** 하네스 금지, 백그라운드 금지. 시험에 진짜처럼 보이는 키 문자열을 쓰지 마라(가짜 값은 "NOT_JSON_abc123" 같은 평범한 문자열).

## 할 일 (실패하는 시험 먼저)
1. 새 시험 pv2c.noSecretInErrors.test.mjs(200줄 이하): FIREBASE_SERVICE_ACCOUNT_JSON 을 "NOT_JSON_abc123secret" 로 두고 각 스크립트의 자격증명 로딩 경로를 실행(기존 두 시험의 목·실행 방식을 따라라)했을 때 console.error 로 나간 모든 문자열에 "NOT_JSON"·"abc123" 이 없다. 먼저 실패 확인.
2. 두 파일의 해당 catch 출력을 `"자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 을 JSON 으로 읽지 못했습니다(값은 출력하지 않습니다)."` 로 바꾼다(e.message·e 출력 금지). 같은 파일의 다른 catch 가 자격증명 원문이나 e 전체를 출력하는지 보고 같은 방식으로.
3. verify 명령 통과 → owns 파일만 경로 지정 add → 커밋 `fix(coway): PL-PV2C 스크립트 자격증명 파싱 오류에서 원문 제거` → REPORT.
