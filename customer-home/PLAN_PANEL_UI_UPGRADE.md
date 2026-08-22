# 제품 설계 보드 패널 — 글래스모피즘 + 터치 접근성 업그레이드

## 배경
방금 원본 기능(확대/축소/초기화/리사이즈)을 복원 완료했다. 이제
`responsive-glassmorphism-ui`, `ui-ux-pro-max` 스킬 기준으로 시각적 품질을
한 단계 올린다. **CSS만 수정하며, 방금 복원한 JS 로직/상태/핸들러는 절대
건드리지 말 것.**

## 근거 (스킬 기준 대비 현재 상태)
- `responsive-glassmorphism-ui`: 반투명 배경은 80~90%가 기준인데 현재
  `.rental-panel`의 `background: rgba(249,245,235,.94)`는 94%로 거의 불투명 —
  실제 유리 느낌이 안 남. 또한 광택감을 주는 테두리(border)가 전혀 없음.
- `ui-ux-pro-max` (Touch & Interaction, CRITICAL 우선순위): 터치 타겟 최소
  44×44px 권장인데, `.panel-head-actions button`이 26×26px로 미달(모바일에서
  특히 문제).

## 작업 (`client/src/index.css`, `client/src/pages/HomeUx.css`)

### 1. 글래스모피즘 배경 조정
`.rental-panel`의 `background: rgba(249,245,235,.94)`를
`rgba(249,245,235,.88)`로 낮추고(80~90% 범위 안착), `border: 1px solid
rgba(255,255,255,.35)` 추가(광택감). 기존 `backdrop-filter: blur(18px)`는
유지(이미 lg급 블러 충족).

**가독성 방어**: 배경을 더 투명하게 만들면서 텍스트 대비가 떨어질 수 있으니,
`.panel-body`(스크롤되는 본문 영역, 실제 클래스명은 파일에서 확인)에
`background: rgba(249,245,235,.4)` 정도의 옅은 불투명 레이어를 추가로 깔아서
스크롤 시 뒤 배경 사진 글씨 겹침을 방지할 것 — 이미 비슷한 sticky
`.panel-head` 배경 처리가 있는지 먼저 확인(`.rental-panel .panel-head` 관련
sticky 배경 규칙이 이미 있으면 그 패턴을 참고해서 일관되게 적용).

### 2. 터치 타겟 확대 (모바일 전용)
`@media (max-width: 700px)` 블록 안에 아래 규칙 추가(데스크톱 26px는 유지,
모바일에서만 확대):
```css
.panel-head-actions button { width: 40px; height: 40px; }
```
(44px가 이상적이지만 헤더 공간이 좁으므로 40px로 절충 — 26px보다는 충분히
개선됨. 과설계 금지, 헤더 레이아웃이 깨지지 않는 선에서.)

### 3. 리사이즈 핸들 터치 영역
`.panel-resize-handle`이 `width: 22px; height: 22px;`로 작은데, 모바일에서는
이미 `display: none`(700px 이하에서 숨김 처리돼있음 — 확인만 하고 그대로 둘 것,
모바일은 리사이즈 대신 고정 레이아웃이 맞음). 데스크톱에서만 26px로 살짝
키우는 것 정도만 고려(선택 사항, 필수 아님 — 시간 없으면 스킵해도 됨).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과(CSS만 바꾸므로 tsc는 사실상
  영향 없어야 함)
- 패널 텍스트가 배경 사진 위에서도 읽기 편한지(가독성 방어 레이어 확인)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
