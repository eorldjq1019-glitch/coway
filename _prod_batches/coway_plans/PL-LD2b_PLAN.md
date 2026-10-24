---
intent: PL-LD2b — PL-LD2(eec8f52)의 인계 카드 CSS 결함. `.admin-handover-head > div:first-child { flex: 1 1 220px }` 가 모바일(640px 이하, head 가 세로 방향)에서 높이 220px 로 해석돼 제목·설명 아래에 큰 빈칸이 생긴다(10-25 375 운영 데이터 캡처로 확인 — 클로드 계약 결함). 모바일에서 첫 자식의 flex 를 자동으로 되돌리고, 지점 셀렉트·날짜 칸이 브라우저 기본 모양인 것도 맞춘다.
risk: low
owns:
  - customer-home/client/src/components/admin/AdminHandoverNotes.css
  - customer-home/client/src/components/admin/ld2.mobilePolish.test.tsx
  - _prod_batches/REPORT_PL-LD2b.md
owns_source: 클로드 확인(main, LD2 합류 후) — AdminHandoverNotes.css 끝 LD2 블록의 `.admin-handover-head > div:first-child { flex: 1 1 220px; min-width: 0; }` 와 640px 블록의 `.admin-handover-head { flex-direction: column; }`. 지점 select·날짜 input 은 AdminHandoverNotes.tsx:91,96 인라인 스타일(fontSize 11px·height 24px) — tsx 는 이번에 안 바꾸고 CSS 에서 `!important` 없이 덮을 수 없으므로 셀렉트·날짜 모양은 이번 범위에서 뺀다. 시험: ld2.mobilePolish.test.tsx(LD2 가 만든 파일, (e) 항목이 이 CSS 를 원문 검사).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LD2b — 인계 카드 모바일 빈칸 제거

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `fix(coway): PL-LD2b 인계 카드 모바일에서 제목 아래 큰 빈칸 — 세로 배치일 때 flex-basis 해제` + REPORT.

## 할 일
1. **실패하는 시험 먼저**: `ld2.mobilePolish.test.tsx` 에 it 1개 추가(기존 it·expect 는 그대로) — AdminHandoverNotes.css 의 `@media (max-width: 640px)` 블록 안에 `.admin-handover-head > div:first-child` 규칙이 있고 그 규칙에 `flex: 0 0 auto` 가 있다. 단일 vitest 로 실패 확인.
2. AdminHandoverNotes.css 의 `@media (max-width: 640px)` 블록 안, `.admin-handover-head { flex-direction: column; align-items: stretch; }` 다음 줄에 `.admin-handover-head > div:first-child { flex: 0 0 auto; }` 추가. 다른 줄은 바꾸지 마라.
3. 단일 vitest(--testTimeout=20000) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 시험 결과와 verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: AdminHandoverNotes.tsx 수정, 기존 시험 단언 수정·삭제, 다른 CSS 수정.
- 해도 된다: 위 한 줄 추가, 시험 it 1개 추가.
