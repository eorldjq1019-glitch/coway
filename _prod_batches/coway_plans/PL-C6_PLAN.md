---
intent: PL-C6 — 출시 전 점검 5번. 사장님이 승인한(10-23 "FAQ 이대로 넣고") 고객 사이트 FAQ 5문항(_prod_batches/PRELAUNCH_C6_FAQ_DRAFT.md, 코웨이 공식 FAQ 요약·출처 표기)을 홈 하단 상담 영역 바로 위에 "자주 묻는 질문" 섹션으로 넣는다. **prelaunch 브랜치 전용.**
risk: low
owns:
  - customer-home/client/src/store/storeFaq.ts
  - customer-home/client/src/store/sections/HomeFaqSection.tsx
  - customer-home/client/src/store/sections/HomeFaqSection.test.tsx
  - customer-home/client/src/store/StoreHomeContent.tsx
  - _prod_batches/REPORT_PL-C6.md
owns_source: 클로드 확인(main f79ecd7) — 문안 원본 _prod_batches/PRELAUNCH_C6_FAQ_DRAFT.md(문항 1~5, 각 '출처' 줄) / 홈 섹션 조립 customer-home/client/src/store/StoreHomeContent.tsx(140줄):38-92 레이아웃 키별 노드(…:85 HomeBenefitSection, :92 HomeQuickConsult) / FAQ 디자인 참고 customer-home/client/src/store/pages/StoreGuide.tsx:104-116(section mt-10 border-t, h2 text-lg font-bold, 카드 rounded-lg bg-muted/40 p-4, 질문 h3 text-sm font-semibold, 답 p text-sm text-muted-foreground).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-C6 — 홈 FAQ 섹션

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령은 동기로 끝까지, 시작 전 기준선 하네스 금지. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라(커밋 전 diff 에 `??` 없는지 확인). 커밋 항목별(`feat(coway): PL-C6-<번호> …`) + REPORT(verify 원문 끝 30줄). 새 디자인 만들지 마라 — StoreGuide FAQ 의 모양 그대로.

## 할 일
1. **문안 상수** client/src/store/storeFaq.ts: `STORE_FAQ_TITLE = "자주 묻는 질문"`, `STORE_FAQ: { q, a, sourceLabel, sourceUrl }[]` 5개 — q·a 는 PRELAUNCH_C6_FAQ_DRAFT.md 의 문항 제목과 본문 문단을 **한 글자도 바꾸지 말고** 옮긴다(굵은 글씨·번호 기호는 빼고 문장만). sourceLabel 은 각 '출처' 줄의 따옴표 안 제목, sourceUrl 은 `https://www.coway.com/cs/faq`. 아래에 공통 안내 `STORE_FAQ_NOTE = "답변은 코웨이 공식 자주 찾는 질문을 요약한 것이며, 계약 조건에 따라 달라질 수 있습니다."`.
2. **섹션** client/src/store/sections/HomeFaqSection.tsx: StoreGuide.tsx:104-116 과 같은 클래스의 section·h2 에, 문항은 네이티브 `<details>`/`<summary>`(summary = 질문, 펼치면 답 + 작은 출처 링크 "출처: 코웨이 공식 FAQ — {sourceLabel}", `target="_blank" rel="noopener noreferrer"`). 섹션 끝에 STORE_FAQ_NOTE. 컨테이너 폭·좌우 여백은 같은 화면의 HomeQuickConsult 와 같게.
3. **위치**: StoreHomeContent.tsx 에서 HomeQuickConsult 노드를 만들 때 그 **바로 앞**에 HomeFaqSection 을 함께 넣는다(상담 영역이 레이아웃에서 꺼져 있으면 FAQ 도 같이 안 보이게 — 같은 분기 안). 다른 섹션 순서 변경 금지.
4. 시험 `HomeFaqSection.test.tsx`: 질문 5개 렌더 / 각 질문 펼치면 답과 출처 링크(href https://www.coway.com/cs/faq, rel noopener) / 문안이 초안과 같음(storeFaq.ts 의 q 5개가 초안 파일의 "### N. " 제목과 일치 — 시험에서 초안 파일을 읽어 비교).
