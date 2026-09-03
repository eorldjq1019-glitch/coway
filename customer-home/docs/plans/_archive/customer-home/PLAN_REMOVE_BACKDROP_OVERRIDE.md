# 하단 플랜바 글래스모피즘을 무효화하는 backdrop-filter:none 제거

## 배경
`client/src/index.css` 66번째 줄 근처, "Post-review material pass" 주석
바로 다음에 있는 규칙:
```css
.rental-planner { border-top-color: rgba(241,223,203,.62); background: rgba(53,45,34,.92); backdrop-filter: none; }
```
이 규칙이 CSS 파일 뒤쪽에 선언돼 있어서, 앞쪽(35~40번째 줄 근처)에 이미
추가해둔 `.rental-planner { ... backdrop-filter: blur(16px); ... }`를
캐스케이드 순서상 덮어써서 무효화시키고 있다. 그래서 blur를 추가했는데도
사용자 눈엔 전혀 안 보였던 것.

## 작업
`client/src/index.css`에서 이 특정 규칙(`.rental-planner { border-top-color:
rgba(241,223,203,.62); background: rgba(53,45,34,.92); backdrop-filter: none; }`)에서
**`backdrop-filter: none;`만 제거**할 것. `border-top-color`/`background` 값은
그대로 유지(다른 의도적 색상 조정일 수 있으니 건드리지 말 것 — 딱
`backdrop-filter: none;` 이 한 선언만 삭제).

같은 줄에 있는 `.tour-header`, `.brand-lockup`, `.visit-label`, `.help-button`,
`.arrival-hint`의 `backdrop-filter: none;`은 **건드리지 말 것** — 이번
사용자 지적은 하단 플랜바(`.rental-planner`)에 국한된 것이고, 나머지는
의도된 디자인일 수 있으니 범위를 넘어서지 말 것.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 수정 후 `grep -n "\.rental-planner {" client/src/index.css`로 두 규칙(35번째
  줄 근처의 blur 규칙, 66번째 줄 근처의 나머지 색상 규칙) 모두 확인해서
  `.rental-planner`에 `backdrop-filter: none`이 최종적으로 어디에도 안 남아있는지
  확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
