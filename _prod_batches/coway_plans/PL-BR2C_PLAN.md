---
intent: PL-BR2C — PL-BR2A 후속 묶음(2건, 단독 계약 아님 — 아래 bundle 사유). ① BR2A 가 계약대로 /privacy·/terms 에서 옛 헤더·옛 하단 바를 뺐는데, 옛 시험 lp1.shell.test.tsx:183-195 가 "/privacy 에서는 SiteHeader·ConsultBar 가 있다"고 단언해 세컨드잡 시험 1건 실패(클로드가 owns 에서 빠뜨림) ② 글자 목록 사본(landingTextFields.json) 동일성 게이트 등록 — BR2A §4 는 게이트 시험이 PAIRS 를 정확히 단언해서(owns 밖이라) 되돌렸다.
bundle: 광고 배포를 막는 시험 실패 수정이고 진행 중 계약(UI1·CS1)은 다른 앱·다른 파일이라 합칠 수 없다. 남은 후속 2건을 한 계약에 묶었다.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/lp1.shell.test.tsx
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs
  - _prod_batches/REPORT_PL-BR2C.md
owns_source: 클로드 확인 — lp1.shell.test.tsx:183 시험 이름 "App 렌더 시 / 에서는 SiteHeader/ConsultBar 가 없고, /privacy 에서는 있다", :190 mockLocation "/privacy", :194 site-header-nav 가 있다, :195 상담 신청 빠른 실행 바가 있다. 게이트 shared-copy-parity.gate.mjs:6 PAIRS 배열, 시험 shared-copy-parity.gate.test.mjs:31 PAIRS 를 toEqual 로 정확히 단언. 두 사본 customer-home/shared/landingTextFields.json 과 partners-recruiting/shared/landingTextFields.json 은 지금 바이트 동일(클로드 cmp 확인).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-BR2C — BR2A 후속(시험 기대값·동일성 게이트)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 커밋 `fix(coway): PL-BR2C BR2A 후속(옛 헤더 시험 기대값·글자 목록 동일성 게이트)` + REPORT.

## 할 일
1. `lp1.shell.test.tsx:183-195`: 시험 이름을 "App 렌더 시 / 와 /privacy 모두 옛 SiteHeader·ConsultBar 가 없다(처리방침은 장팀장렌탈 화면)" 로, :194·:195 를 `.toBeNull()` 로 바꾼다(단언 개수 유지 — 바뀐 동작을 단언).
2. `shared-copy-parity.gate.mjs` PAIRS 끝에 `"landingTextFields.json"` 추가, `shared-copy-parity.gate.test.mjs:31` 기대 배열에도 같은 항목 추가.
3. verify 포그라운드 끝까지 exit 0(두 앱) → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 바꾼 줄, verify 끝 20줄(두 앱).

## 하지 마라 / 해도 된다
- 하지 마라: 다른 파일 수정, 시험 단언 삭제, 사본 파일 수정.
- 해도 된다: 위 세 파일의 해당 줄.
