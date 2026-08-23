# 다이얼로그 글자 확대 시 화면 밖으로 넘치는 문제 수정

## 배경 (근본 원인)
`client/src/index.css`의
`.consult-dialog, .panel-content-interactive { zoom: var(--dialog-text-scale, 1); }`가
문제다. `.consult-dialog`는 **자기 자신에게** `max-height: calc(100dvh - 48px);
overflow-y: auto;`가 이미 걸려 있는 바로 그 요소인데, 같은 요소에 `zoom`을
걸면 CSS 스펙상 `zoom`은 그 요소 자신의 사용 값(used value)들을 배율만큼
같이 확대시킨다 — 즉 `max-height: calc(100dvh - 48px)`이라는 "뷰포트에 맞춰
제한하는" 제약 자체가 배율만큼 커져 버려서, 글자를 키우면 다이얼로그
전체가 뷰포트보다 커지고 위아래로 잘려 보인다.

`.panel-content-interactive`는 문제 없다 — 그건 높이 제한이 걸린 부모
(`.rental-panel`, `max-height: calc(100dvh - 40px); overflow-y: auto;`)의
**자식**이라서, 부모의 높이 제한은 그대로 100% 배율로 유지되고 자식만
확대되어 부모의 `overflow-y: auto`가 정상적으로 스크롤을 만들어준다 —
바로 이 구조를 다이얼로그에도 그대로 적용해야 한다.

## 작업 (`client/src/index.css`)

`.consult-dialog, .panel-content-interactive { zoom: var(--dialog-text-scale, 1); }`
규칙을 아래로 교체:
```css
.consult-dialog > *, .panel-content-interactive { zoom: var(--dialog-text-scale, 1); }
```
(`.consult-dialog` 자신은 이제 zoom 대상에서 빠지고, 그 **직계 자식들**만
확대되도록 바꾼 것. 이렇게 하면 `.consult-dialog`의 `max-height`/
`overflow-y: auto`는 항상 100% 배율(=실제 뷰포트 기준)로 유지되면서, 안의
콘텐츠(제목, 제품 목록, 버튼 등)만 커지고 그게 부모 높이를 넘으면 부모의
`overflow-y: auto`가 정상적으로 스크롤을 만들어준다.)

## 검증 (반드시 실제로 확인)
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 "가 +"를 최대(1.3배)까지 눌러 글자를 최대로 키운 뒤:
  1. "플랜 검토"(PlanSummaryDialog) 다이얼로그를 열어서, 다이얼로그 자체가
     화면 안에 완전히 들어오고(위아래로 안 잘리고) 내부 스크롤이 정상
     작동하는지
  2. 상담 신청 다이얼로그(ConsultDialog) 등 `.consult-dialog` 클래스를 쓰는
     다른 다이얼로그도 동일하게 화면 밖으로 안 넘치는지
  3. `ProductDetailPanel`도 여전히 정상인지(이번 변경으로 영향 없어야 함,
     회귀 확인 차원)
  4. 글자 확대 안 한 기본 상태(100%)에서 레이아웃이 이전과 동일한지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
