---
intent: PL-CB1 — 사장님 10-30 "이거 조금 내려야 나오던데 처음부터 밑에 바로 나오게 해줘". 세컨드잡 사이트 하단 상담 바("궁금한 점이 있으신가요? / 신청하기")가 지금은 첫 화면의 신청 버튼(#hero-cta)이 화면에서 벗어난 뒤에만 보인다 → 처음부터 바로 보이게. 입력칸에 글을 쓰는 중(포커스)에는 숨기는 동작은 그대로.
risk: low
owns:
  - partners-recruiting/client/src/components/ConsultBar.tsx
  - partners-recruiting/client/src/components/ConsultBar.test.tsx
  - _prod_batches/REPORT_PL-CB1.md
owns_source: 클로드 확인(main 9dab1d0) — ConsultBar.tsx(92줄) :4-6 `heroTargetId?` prop, :23 `heroOutOfView` 상태, :26-41 IntersectionObserver 효과(#hero-cta 가 10% 이상 보이면 숨김), :65 `const visible = heroOutOfView && !isEditing;`. 사용처 App.tsx:62 `{!isApply && <ConsultBar />}`(prop 없이). 화면 아래 여백은 index.css:233-235 `body:has([aria-label="상담 신청 빠른 실행"]) { padding-bottom: calc(88px + env(safe-area-inset-bottom)); }` 로 이미 있다(바가 보이면 자동 적용). 시험 ConsultBar.test.tsx: :6-19 IntersectionObserver 목, 시험 1(:29, 히어로 벗어남 후 표시·입력 포커스 숨김), 시험 2(:69, 히어로 보이면 숨김 — 이 계약으로 뒤집히는 동작), 시험 3(:93, body 인라인 padding 없음). 다른 시험 px2.test.tsx:36-37 은 `render(<ConsultBar />)` 로 클래스만 본다.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-CB1 — 세컨드잡 하단 상담 바 처음부터 표시

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. 커밋 `fix(coway): PL-CB1 세컨드잡 하단 상담 바를 처음부터 표시` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인) — `ConsultBar.test.tsx`:
   - 시험 2(:69-91)를 **교체**: "처음 렌더 직후(스크롤·관찰 콜백 없이) 바로 보인다 — #hero-cta 가 화면에 있어도 보인다". `#hero-cta` 요소를 붙인 채 render 하고 바로 `getByRole("region", { name: "상담 신청 빠른 실행" })` 가 있다.
   - 시험 1(:29-)에서 `observerCallback([{ isIntersecting: false }])` 단계를 빼고, 나머지 단언(입력 focusin 숨김·focusout 다시 표시·체크박스는 유지)은 그대로. 시험 이름의 "히어로 CTA 벗어남 시 표시되며"는 "처음부터 표시되며"로.
   - 필요 없어진 IntersectionObserver 목(:6-19 의 stubGlobal 포함)은 지운다. `heroTargetId` prop 을 넘기는 render 는 `render(<ConsultBar />)` 로. 시험 3 단언은 그대로. expect 개수는 줄면 안 된다(시험 2 교체 뒤 개수 전·후를 REPORT 에).
2. `ConsultBar.tsx`: `heroOutOfView` 상태와 IntersectionObserver useEffect 를 지우고 `const visible = !isEditing;`. `ConsultBarProps`·`heroTargetId` prop 도 지우고 `export function ConsultBar()`. 쓰지 않게 된 import 정리. 입력 포커스 숨김 로직·마크업·클래스는 한 글자도 바꾸지 마라.
3. `grep -rn "heroTargetId" partners-recruiting/client/src` 결과 0줄 확인 → 단일 vitest(ConsultBar.test.tsx·px2.test.tsx) → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: index.css·App.tsx·Home 의 #hero-cta 수정, 바 디자인·문구 변경, 입력 포커스 숨김 동작 변경, 다른 시험 수정.
- 해도 된다: 관찰 로직·prop 삭제, 시험 2 교체, 목 삭제.
