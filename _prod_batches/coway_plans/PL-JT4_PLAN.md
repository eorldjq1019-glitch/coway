---
intent: PL-JT4 — 사장님 10-31 "신청 완료 같은 것도 이런 식으로 뜨게"(원본 랜딩 완료 모달 스크린샷). 지금 랜딩 문의 시트는 제출 성공 시 /apply/complete 페이지로 이동한다. 원본처럼 시트를 닫고 그 자리(홈)에 완료 모달(.dm — ✓ 원 아이콘, 제목, 설명, 이름·연락처·희망 시간·연락 방법 요약, 확인 버튼)을 띄운다.
bundle: 문의 흐름 완료 표시 1건(시트·홈·새 모달·시험)이고 진행 중인 다른 계약이 없다.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/InquirySheet.tsx
  - partners-recruiting/client/src/components/landing/InquiryDoneModal.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx
  - partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx
  - partners-recruiting/client/src/components/landing/br2b.behaviors.test.tsx
  - partners-recruiting/client/src/components/landing/lpw.wiring.test.tsx
  - partners-recruiting/client/src/components/landing/lp1.shell.test.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - partners-recruiting/client/src/pages/Home.faq.test.tsx
  - partners-recruiting/client/src/components/landing/jt4.doneModal.test.tsx
  - _prod_batches/REPORT_PL-JT4.md
owns_source: 클로드 확인 — InquirySheet.tsx:102-110 onSuccess 가 gaLead·trackEvent 뒤 setLocation 으로 /apply/complete?state=existing 또는 ?token=…&customer=… 이동, :129 open 이 거짓이면 null 반환(시트 안에 모달을 두면 같이 사라진다), :42-47 name·phone·time·via·consents·website 상태, :69-87 열릴 때 html.lp-lock 추가·Esc 닫기·닫힐 때 제거. Home.tsx:87-91 InquirySheet 를 open·onClose·initialMethod 로 렌더. 원본 모달 CSS 는 이미 있다 landing.css:511-523(.dm-dim, .dm, .is-on, .dm__ico, .dm h2·p·dl·dt·dd, .dm__btns). 원본 명세 _prod_batches/landing_v2/DESIGN_ORIGINAL.md 6.16·8.10(sent 제목·설명, 시트 닫고 340ms 뒤 열림, 닫기 확인·어둠·Esc, 포커스 트랩, sent 면 폼 리셋). lp2.inquiry.test.tsx:140,144 가 /apply/complete 이동을 단언. 이 시트를 렌더하는 시험 grep 결과 lp1·lp2·lp8b·br2b·lpw·Home·Home.faq. useInquirySubmit.ts 는 호출부 0건(건드리지 않는다).
verify: cd partners-recruiting && npm run check && npm run harness && npm test -- --testTimeout=20000 && npm run build
attempt: 1
open:
  - none
---

# PL-JT4 — 문의 완료를 홈 위 모달로 (원본 .dm)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **npm run harness·전체 npm test·build 를 돌리지 마라, 백그라운드 실행 금지** — 아래 단독 시험만 포그라운드로. 전체 검증은 클로드가 한다. 한글은 Edit 도구로 써라(셸 리다이렉트 한글은 ?? 로 깨진다). 커밋 `feat(coway): PL-JT4 문의 완료를 홈 위 원본 완료 모달로` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. 새 시험 `jt4.doneModal.test.tsx`(먼저 실패 확인). 변형 입력 전부:
   - 제출 성공(isExisting 없음, via "전화", time "오전 9시~12시", name "테스트", phone "010-1234-5678") → setLocation 호출 0회, 시트가 닫히고(onClose 1회) 340ms 뒤(가짜 타이머) `role="alertdialog"` 모달에 제목 "신청을 완료했습니다", 설명 "오전 9시~12시에 전화로 담당자가 연락드릴게요. 신청만으로 가입·결제되지 않아요.", dl 에 이름·연락처·희망 시간·연락 방법 4쌍(값 그대로), 버튼 "확인" 1개(btn--primary). "공식" 글자 0회.
   - via "카카오톡" → 설명이 "카카오톡으로 …"(받침 있으면 "으로", 없으면 "로" — "문자 메시지로", "전화로").
   - 성공 응답에 isExisting true → 제목 "이미 접수된 신청이에요", 설명 "담당자가 확인 후 연락드릴게요.", 요약 dl 은 그대로, setLocation 0회.
   - 확인 클릭·어둠(.dm-dim) 클릭·Esc 각각 → 모달 닫힘(DOM 에서 사라지거나 hidden), html 에 lp-lock 이 남지 않는다.
   - 모달이 열리면 포커스가 확인 버튼에 간다. Tab 이 모달 밖으로 나가지 않는다(버튼이 하나면 확인에 머문다).
   - sent 뒤 시트를 다시 열면 이름·연락처·시간·동의가 비어 있다(폼 리셋). existing 뒤에는 리셋하지 않는다.
   - 실패 응답(onError) → 모달 안 뜸, 기존 오류 문구 그대로.
   - gaLead 는 성공 시 정확히 1회(기존 동작 유지).
2. 새 `InquiryDoneModal.tsx`: props `{ open: boolean; state: "sent" | "existing"; summary: { name: string; phone: string; time: string; via: string }; onClose: () => void }`. 마크업은 원본 그대로 `<div className="dm-dim is-on" onClick={onClose} />` + `<section className="dm is-on" role="alertdialog" aria-modal="true" aria-labelledby="dmTitle" aria-describedby="dmDesc">` 안에 `<div className="dm__ico" aria-hidden="true">✓</div>`, `<h2 id="dmTitle">`, `<p id="dmDesc">`, `<dl>`(dt 이름/연락처/희망 시간/연락 방법), `<div className="dm__btns"><button className="btn btn--primary" type="button">확인</button></div>`. open 이 거짓이면 null. 열릴 때 html.lp-lock 추가, 닫힐 때 제거(시트와 같은 방식), Esc 닫기, 확인 버튼 자동 포커스, Tab/Shift+Tab 은 확인 버튼에 머문다. 받침 판별 함수(마지막 한글 글자 (code-0xAC00)%28 !== 0 이면 "으로") 는 이 파일 안 작은 함수로. 새 CSS·새 색 금지(landing.css .dm 규칙 재사용). 200줄 이하.
3. InquirySheet.tsx: props 에 `onDone?: (r: { state: "sent" | "existing"; summary: { name; phone; time; via } }) => void` 추가. onSuccess 에서 gaLead·trackEvent 는 그대로 두고 setLocation 두 줄을 지운다 → summary 를 지금 입력값(time 은 사용자가 고른 라벨 그대로, via 그대로)으로 만들고, sent 면 폼 상태(name·phone·time·consents·website·errors) 초기화(via 는 기존 초기값 규칙 유지), 그다음 `onClose()` 후 `onDone?.(…)`. useLocation import 가 안 쓰이면 지운다.
4. Home.tsx: `const [done, setDone] = useState<null | {state; summary}>(null)`, InquirySheet 에 `onDone={(r) => window.setTimeout(() => setDone(r), 340)}`(언마운트 시 타이머 정리), 시트 아래에 `<InquiryDoneModal open={!!done} state={done?.state ?? "sent"} summary={done?.summary ?? 빈값} onClose={() => setDone(null)} />`.
5. lp2.inquiry.test.tsx:140,144 의 /apply/complete 이동 단언은 새 동작(onDone 호출과 그 인자)으로 기대값을 바꿔라 — 단언 삭제 금지. 나머지 owns 시험은 깨지면 찾는 방법만 고쳐라.
6. /apply/complete 페이지와 Apply.tsx(별도 신청 페이지)는 그대로 둔다 — 이번 범위는 홈 문의 시트만.
7. 단독 시험 포그라운드: `npx vitest run client/src/components/landing client/src/pages/Home.test.tsx client/src/pages/Home.faq.test.tsx --testTimeout=20000` 와 `npx tsc --noEmit` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 서버·제출 페이로드·전환 추적(gaLead·metaLead·trackEvent) 변경, landing.css 수정, ApplyComplete·Apply·라우팅 수정, useInquirySubmit.ts 수정, 시험 단언 삭제.
- 해도 된다: 새 모달 파일, 시트 onSuccess 교체와 폼 리셋, 홈에 모달 상태.
