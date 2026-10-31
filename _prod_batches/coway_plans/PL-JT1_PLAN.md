---
intent: PL-JT1 — 사장님 10-31 지적 2건(세컨드잡 사이트). ① 문의 시트에서 "약관 전체 동의"를 체크하면 아래 약관 목록(개인정보 수집·이용 [필수], 광고성 정보 수신 [선택])이 펼쳐져 무엇에 동의했는지 보여야 한다 — 지금은 체크만 되고 목록은 접힌 채 ② 접수 완료 화면(/apply/complete)이 예전 세컨드잡 디자인(회색 테두리 카드·큰 검정 제목)이다 — 장팀장렌탈 랜딩 디자인(원본 완료 모달 .dm 형태, 처리방침 화면과 같은 헤더)으로 바꾼다.
bundle: 같은 문의 흐름(시트 동의 → 제출 → 완료 화면)에서 사장님이 연달아 지적한 2건을 묶었다.
risk: low
owns:
  - partners-recruiting/client/src/components/ConsentAccordion.tsx
  - partners-recruiting/client/src/components/ConsentAccordion.test.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.test.tsx
  - partners-recruiting/client/src/components/hk3.test.tsx
  - partners-recruiting/client/src/styles/landing-complete.css
  - partners-recruiting/client/src/lib/consultationCompletion.ts
  - partners-recruiting/client/src/lib/consultationCompletion.test.ts
  - partners-recruiting/client/src/pages/jt1.completeAndConsent.test.tsx
  - _prod_batches/REPORT_PL-JT1.md
owns_source: 클로드 확인 — ConsentAccordion.tsx:45-50 handleMasterToggle 은 onChange 만 부르고 listOpen(:30) 은 안 건드림, 목록 펼침은 머리줄 클릭(:63)만. 이 부품은 InquiryConsent.tsx(문의 시트)와 Apply.tsx 둘이 쓴다. ApplyComplete.tsx:79-88 바깥 apply-page complete-page 와 complete-main(index.css:164-165 회색 테두리 카드), :82-83 접수 완료 알약과 상담 접수 완료 눈썹이 중복. LegalPage.tsx:20-45 장팀장렌탈 헤더(lp lp-legal, 로고·장팀장렌탈·상담 신청 버튼) 와 landing.css:664-690 라이트 고정. 원본 완료 모달 규칙 landing.css:512-518(.dm, .dm__ico 60px 원 primary-weak), 명세 _prod_batches/landing_v2/DESIGN_ORIGINAL.md 6.16(제목 20/28/800, 설명 14/21 neutral-sub, 요약 dl r12 neutral-weak 2열). consultationCompletion.ts:15 summary 에 세컨드잡 활동 문구. quality.static.test.ts:30 ApplyComplete 에 CONSULTATION RECEIVED 금지(유지).
verify: cd partners-recruiting && npm run check && npm run harness && npm test -- --testTimeout=20000 && npm run build
attempt: 1
open:
  - none
---

# PL-JT1 — 전체 동의 시 약관 목록 펼침, 접수 완료 화면 장팀장렌탈 디자인

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test·build 를 돌리지 마라, 백그라운드 실행 금지** — 아래 단독 시험만 포그라운드로. 전체 검증은 클로드가 한다. 한글은 Edit 도구로 써라(셸 리다이렉트 한글은 ?? 로 깨진다). 커밋 `feat(coway): PL-JT1 전체 동의 시 약관 펼침·접수 완료 화면 장팀장렌탈 디자인` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. 새 시험 `client/src/pages/jt1.completeAndConsent.test.tsx`(먼저 실패 확인):
   - ConsentAccordion: 처음엔 목록이 접혀 있다(`#consent-items-list` 에 invisible 클래스 또는 aria-expanded=false). "약관 전체 동의" 체크박스를 누르면 → 목록이 펼쳐진다(머리줄 aria-expanded=true). 다시 눌러 전체 해제하면 목록은 **그대로 펼친 채**(접지 않는다). 머리줄을 눌러 접는 기존 동작은 그대로.
   - ApplyComplete(정상 접수 데이터 목): 바깥에 `.lp` 와 `.lp-complete` 가 있고, 헤더에 "장팀장렌탈" 글자, 완료 아이콘 원 `.dm__ico`, 제목 "상담 신청이 정상적으로 접수되었어요." 가 한 번만, "접수 완료" 알약은 없다(중복 제거). 요약(dl)에 희망 상담 시간·연락 방법 값이 있다. "소개 페이지로 돌아가기" 버튼이 있다.
2. ConsentAccordion.tsx: handleMasterToggle 에서 전체 동의로 바뀔 때(nextState true) `setListOpen(true)`. 그 외 동작·마크업·aria 그대로. 전체 해제 때 접지 않는다.
3. ApplyComplete.tsx 를 장팀장렌탈 디자인으로(데이터 로직 — completion·config 조회, guide, timeLabel, assigneeGuide, isKakaoEnabled, 상태 분기 existing/invalid/loading/error — 는 그대로):
   - 바깥 `<div className="lp lp-legal lp-complete min-h-screen flex flex-col">`, LegalPage.tsx:20-45 와 같은 헤더(로고·"장팀장렌탈" 홈 링크. 오른쪽 상담 신청 버튼은 빼라 — 방금 신청했다). `import "@/styles/landing.css"` 와 새 `@/styles/landing-complete.css`.
   - 본문은 가운데 카드 `<main className="lp-complete-card" aria-live="polite">` — 원본 완료 모달(.dm)의 모양을 고정 위치 없이: 너비 min(100%, 400px), padding 28px 22px 20px, radius var(--r24), 배경 var(--white), 가운데 정렬, 위아래 여백 40px. 아이콘은 `<span className="dm__ico" aria-hidden="true">✓</span>`(기존 .lp .dm__ico 규칙 재사용 — 이 규칙이 .dm 안에서만 걸리면 .lp-complete-card .dm__ico 에도 같은 값을 써라). 제목 h1 20px/28px/800 color var(--neutral-main 또는 원본 제목 색 토큰), 설명 p 14px/21px var(--neutral-sub).
   - 정상 접수: 제목 "상담 신청이 정상적으로 접수되었어요."(줄바꿈·strong 없이 한 문장), 설명 assigneeGuide, 그 아래 요약 `<dl>`(원본 .dm dl: margin-top 18px, padding 14px 16px, r12, 배경 var(--neutral-weak), grid 2열 auto 1fr, gap 8px 14px, 13px/20px, dt var(--neutral-sub), dd 600) 항목: 연락 방법 = guide.method, 희망 상담 시간 = timeLabel, 다음 단계 = guide.nextStep. 그 아래 guide.summary 와 guide.note, OPERATING_NOTICE 를 12~13px var(--neutral-sub) 작은 글로. 카카오톡 버튼(조건 그대로)은 `btn btn--line` 폭 100%. 맨 아래 "소개 페이지로 돌아가기" 를 `btn btn--primary` 폭 100% 버튼(setLocation("/")).
   - "접수 완료" 알약·"상담 접수 완료" 눈썹·lucide 큰 아이콘 줄은 지운다. existing/invalid/loading/error 분기도 같은 카드 안에서 같은 제목·설명 스타일(invalid 의 "새 상담 신청하기" 는 btn btn--primary).
   - landing-complete.css 는 전부 `.lp.lp-complete` 또는 `.lp .lp-complete-card` 아래로 범위 한정, 색은 landing.css 토큰 변수만(새 hex 금지). 다크 모드에서도 라이트 고정(.lp-legal 규칙을 같이 받으므로 확인만). 375px 폭에서 가로 넘침 없게.
4. consultationCompletion.ts:15 "세컨드잡 활동과 상담 절차" → "렌탈 부업 활동과 상담 절차". consultationCompletion.test.ts 에 이 문구 단언이 있으면 기대값만 바꿔라.
5. ApplyComplete.test.tsx·hk3.test.tsx·ConsentAccordion.test.tsx 의 기존 단언이 깨지면 새 마크업 기준으로 **찾는 방법만** 고쳐라(단언 삭제·완화 금지). hk3 의 "고객 포털 버튼·링크 없음" 단언은 유지돼야 한다.
6. 단독 시험 포그라운드: `npx vitest run client/src/pages/jt1.completeAndConsent.test.tsx client/src/components/ConsentAccordion.test.tsx client/src/pages/ApplyComplete.test.tsx client/src/components/hk3.test.tsx client/src/lib/consultationCompletion.test.ts client/src/quality.static.test.ts client/src/components/landing/lp2.inquiry.test.tsx client/src/pages/Apply.test.tsx --testTimeout=20000` 와 `npx tsc --noEmit` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: InquirySheet·InquiryConsent·Apply.tsx·서버·라우팅·landing.css 수정, 제출·조회 로직 변경, 시험 단언 삭제, 새 색 hex.
- 해도 된다: ConsentAccordion 한 줄, ApplyComplete 마크업 전면 교체(로직 유지), 새 CSS 파일, 완료 문구 한 군데.
