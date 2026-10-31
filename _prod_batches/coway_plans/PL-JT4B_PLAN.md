---
intent: PL-JT4B — PL-JT4(24a7936, 레인 jt4) 2차. 클로드 검수에서 나온 2건 ① 희망 시간 "시간 조율 희망" 을 고르면 설명이 "시간 조율 희망에 전화로 담당자가 연락드릴게요" 로 어색 ② Home.tsx 가 InquiryDoneModal 에 매 렌더 새 onClose 함수를 넘겨, 모달 effect(deps open·onClose)가 렌더마다 lp-lock 제거·추가와 포커스 이동을 되풀이.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/InquiryDoneModal.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/components/landing/jt4.doneModal.test.tsx
  - _prod_batches/REPORT_PL-JT4B.md
owns_source: 클로드 확인 — InquiryDoneModal.tsx:57-60 description 이 summary.time 을 그대로 앞에 붙인다. 시간 라벨 목록 client/src/pages/ApplyTimeOptions.ts:2-5(오전 9시~12시, 오후 12시~3시, 오후 3시~5시, 시간 조율 희망). InquiryDoneModal.tsx:32-50 useEffect deps open·onClose. Home.tsx 의 InquiryDoneModal onClose 가 인라인 화살표 함수.
verify: cd partners-recruiting && npm run check && npm run harness && npm test -- --testTimeout=20000 && npm run build
attempt: 2
prior_failure:
  - 시간 라벨을 문장에 그대로 끼워 "시간 조율 희망에" 처럼 어색한 문장이 나올 수 있는 값을 검사하지 않았다
  - 부모가 넘기는 콜백을 effect 의존성에 넣으면서 부모 쪽 함수 고정을 안 했다
open:
  - none
---

# PL-JT4B — 완료 모달 문장·콜백 고정

이 레인(jt4, HEAD 24a7936)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·전체 npm test·build 를 돌리지 마라, 백그라운드 실행 금지.** 한글은 Edit 도구로. 커밋 `fix(coway): PL-JT4B 완료 모달 시간 조율 문장·닫기 콜백 고정` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. jt4.doneModal.test.tsx 에 단언 추가(먼저 실패 확인): time "시간 조율 희망", via "전화" → 설명이 정확히 "담당자가 전화로 연락해 편한 시간을 맞춰 드릴게요. 신청만으로 가입·결제되지 않아요." / via "카카오톡" → "담당자가 카카오톡으로 연락해 편한 시간을 맞춰 드릴게요. 신청만으로 가입·결제되지 않아요." 그리고 모달이 열린 채 부모(Home)가 다시 렌더돼도 html.lp-lock 클래스가 계속 있고 classList.remove 가 호출되지 않는다(또는 effect 정리 함수가 렌더마다 돌지 않는다). 기존 단언 삭제 금지.
2. InquiryDoneModal.tsx: time 이 "시간 조율 희망" 이면 위 문장, 아니면 기존 문장 그대로. onClose 를 useRef 에 담아 effect deps 에서 빼고(deps 는 open 만) Esc 에서 ref.current() 호출.
3. Home.tsx: onClose 를 useCallback(() => setDone(null), []) 로 고정.
4. 단독 시험 포그라운드 `npx vitest run client/src/components/landing client/src/pages/Home.test.tsx --testTimeout=20000` 와 `npx tsc --noEmit` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 문구·마크업·CSS 변경, 시트·서버 수정, 시험 단언 삭제.
- 해도 된다: 문장 분기 1개, onClose ref, useCallback.
