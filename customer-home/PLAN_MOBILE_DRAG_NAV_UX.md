# 모바일 드래그 이동: 방향 라벨 표시 + 실수로 다른 방 넘어가는 문제 완화

## 배경
사용자 지적 두 가지:
1. 모바일에서 화면 가장자리에 좌/우/위/아래 이동 화살표(`.spatial-link`)는
   있지만, `client/src/pages/HomeUx.css` 90번째 줄
   `@media (max-width: 700px) { ... .spatial-link-copy { display: none
   !important; } ...}`로 그 방향이 어느 방으로 가는지 알려주는 텍스트
   라벨이 완전히 숨겨져 있어서 화살표만 덩그러니 보이고 어디로 가는지 알
   수가 없다.
2. 방 안에서 대충 드래그해도 인접한 방으로 튕겨 넘어가는 느낌이 있다.
   `client/src/pages/Home.tsx` 289~311번째 줄의 `SWIPE_THRESHOLD = 70`이
   모바일 터치 드래그 기준으로 너무 낮아서, 방 안을 좀 크게 훑어보려는
   손짓만으로도 다음 방으로 이동하는 임계값을 넘기기 쉽다.

## 작업

### 1. 모바일에서도 방향 라벨이 보이게 (`client/src/pages/HomeUx.css`)
90번째 줄 `@media (max-width: 700px) { .spatial-link { max-width: none;
padding: 5px; background: rgba(247,240,226,.82); }.spatial-link-icon {
width: 42px; height: 42px; }.spatial-link-copy { display: none !important;
}.spatial-link-left { left: 8px; }.spatial-link-right { right: 8px;
}.spatial-link-up { top: 77px; }.spatial-link-down { bottom: 128px;
}.spatial-swipe-hint { bottom: 105px; color: #5a4737; text-shadow: 0 1px 6px
rgba(255,249,238,.9); }.spatial-swipe-hint i { width: 14px; } }`에서
`.spatial-link-copy { display: none !important; }` 부분만 아래로 교체
(나머지는 그대로 유지):
```css
.spatial-link-copy { display: block !important; padding: 0 6px 0 0; }
.spatial-link-copy small { display: none; }
.spatial-link-copy b { font-size: 10px; }
```
(라벨 전체(작은 힌트 문구 + 굵은 방 이름) 중 힌트 문구(`<small>`)는
모바일에서 계속 숨기고, 방 이름(`<b>`, 예: "큰방"/"욕실"/"주방")만 작게
보이게 해서 공간을 아끼면서도 어디로 가는지는 알 수 있게 함.)

### 2. 모바일 드래그 임계값 완화 (`client/src/pages/Home.tsx`)
289~290번째 줄
```ts
const SWIPE_THRESHOLD = 70;
const OVERSHOOT_THRESHOLD = 40;
```
을 모바일에서만 더 크게(더 확실하게 끝까지 드래그해야 이동하도록) 조정:
```ts
const SWIPE_THRESHOLD = nav.isMobileViewport ? 120 : 70;
const OVERSHOOT_THRESHOLD = nav.isMobileViewport ? 64 : 40;
```
(데스크톱 마우스 드래그 기준값은 그대로 유지 — 모바일 터치에서만 실수로
넘어가는 걸 줄이는 목적. `nav.isMobileViewport`는 이미
`useHomeNavigation.ts`에서 제공되는 값이라 새로 만들 필요 없음 — 이
`onEndScenePan` 콜백이 `nav` 객체에 접근 가능한 스코프인지 확인 후, 안
되면 `const isMobile = nav.isMobileViewport;`을 콜백 바깥에서 미리
꺼내서 클로저로 참조하게 할 것.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 브라우저 폭을 700px 이하(모바일)로 줄이고 확인: (1)
  화면 가장자리 화살표 밑에 방 이름이 작게 보이는지, (2) 방 안에서 짧게
  드래그했을 때는 방이 안 바뀌고, 확실히 끝까지(가장자리를 넘어서까지)
  드래그해야만 다음 방으로 넘어가는지, (3) 데스크톱 폭(700px 초과)에서는
  기존 동작(민감도)이 그대로인지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
