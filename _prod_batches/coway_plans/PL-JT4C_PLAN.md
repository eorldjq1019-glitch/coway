---
intent: PL-JT4C — PL-JT4·JT4B(레인 jt4, HEAD d1a13c0) 3차. 세컨드잡 하네스 line-guard 실패 — 새 시험 jt4.doneModal.test.tsx 396줄, lp2.inquiry.test.tsx 206줄(200줄 초과 파일 3개, 기준 1개). 단언을 하나도 지우지 않고 파일만 나눈다.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/jt4.doneModal.test.tsx
  - partners-recruiting/client/src/components/landing/jt4.doneModalSheet.test.tsx
  - partners-recruiting/client/src/components/landing/jt4.doneModalDirect.test.tsx
  - partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx
  - partners-recruiting/client/src/components/landing/lp2.inquiryDone.test.tsx
  - _prod_batches/REPORT_PL-JT4B.md
  - _prod_batches/REPORT_PL-JT4C.md
owns_source: 클로드 확인 — 하네스 line-guard 출력 "신규 200줄 초과 jt4.doneModal.test.tsx (396줄) / lp2.inquiry.test.tsx (206줄) / 200줄 초과 파일 개수 3개가 baseline 1개 초과". 측정 jt4.doneModal.test.tsx expect 44개·it 9개(describe 43줄, it 88·149·173·204·242·260·318·341·367줄), lp2.inquiry.test.tsx expect 28개·it 7개. REPORT_PL-JT4B.md 는 미커밋 상태로 남아 있다.
verify: cd partners-recruiting && npm run check && npm run harness && npm test -- --testTimeout=20000 && npm run build
attempt: 3
prior_failure:
  - 시험을 한 파일에 몰아 써서 200줄 래칫을 넘겼다 — 새 시험은 주제별 새 파일로
  - (과거 사고) 줄 수를 맞추려고 단언을 지운 적이 있다 — 이번엔 단언 수가 정확히 보존돼야 한다
open:
  - none
---

# PL-JT4C — 완료 모달 시험 파일 나누기(단언 보존)

이 레인(jt4)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·전체 npm test·build 를 돌리지 마라, 백그라운드 실행 금지.** 커밋 `test(coway): PL-JT4C 완료 모달 시험 파일 분할(단언 보존)` + REPORT.

## 할 일
1. jt4.doneModal.test.tsx(396줄)를 지우고 두 파일로 나눈다. 각 파일은 필요한 vi.mock·목·헬퍼를 각자 갖는다(공유 모듈로 빼지 마라 — vi.mock 은 파일마다 끌어올려진다).
   - jt4.doneModalSheet.test.tsx: 시트를 거치는 it — 원래 88·260·318줄(성공 sent, 폼 리셋, onError) 3개.
   - jt4.doneModalDirect.test.tsx: 모달을 직접 렌더하는 it — 원래 149·173·204·242·341·367줄 6개. 이 중 시트·Home 목이 필요한 것이 있으면 Sheet 파일로 옮겨도 되지만 각 파일 200줄 이하.
   - 두 파일 합계 expect 정확히 44개, it 정확히 9개. it 이름·본문은 그대로(옮기기만).
2. lp2.inquiry.test.tsx(206줄): JT4 에서 바꾼 완료 처리 it(onDone 호출 단언) 하나를 새 파일 lp2.inquiryDone.test.tsx 로 옮기고 필요한 목을 그 파일에 둔다. 두 파일 합계 expect 정확히 28개, it 정확히 7개, 각 200줄 이하.
3. REPORT_PL-JT4B.md(미커밋)도 이번 커밋에 같이 넣는다.
4. 확인 포그라운드: 위 4개 시험 파일의 `grep -c "expect("` 와 `grep -c -E "^\s*it\("` 를 REPORT 에 출력 그대로, `wc -l` 로 4개 모두 200 이하, `npx vitest run client/src/components/landing --testTimeout=20000` 통과 → owns 파일만 경로 지정 add(지운 파일은 git rm) → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 단언 삭제·합치기·완화, it 이름 변경, 소스(.tsx 컴포넌트) 수정, line-guard baseline 수정.
- 해도 된다: 시험을 새 파일로 옮기기, 파일마다 목 중복.
