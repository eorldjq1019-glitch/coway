# 씬 마커("+") 클릭이 즉시 플랜에 추가되는 문제 수정 — 클릭하면 상세 패널만 열리게

## 배경
`client/src/components/home/HomeTourStage.tsx` 139번째 줄
`onClick={() => onToggleProduct(product)}`가 씬 위의 제품 마커
(`.appliance-card`, "+"버튼 포함) 클릭 시 곧바로 `onToggleProduct`를
호출한다. `client/src/pages/Home.tsx`의 `toggleProduct` 함수(194~198번째 줄
근처)는 `plan.toggleProduct(product)`(플랜에 추가/제거)와
`setFocusProductId(product.id)`(상세 패널 열기)를 **동시에** 실행하므로,
사용자가 살펴보려고 마커를 눌렀을 뿐인데 확인 없이 바로 플랜에 담겨버린다.

**목표**: 씬 마커 클릭은 상세 패널을 **여는 것만** 하고, 실제 플랜 추가는
패널 안의 "플랜에 추가하기" 버튼(`ProductDetailPanel.tsx`의
`.selection-toggle`, 이미 `onToggleProduct(focusedProduct)`를 호출하도록
연결돼 있음 — 이건 그대로 둠)을 명시적으로 눌러야만 일어나게 분리한다.

**건드리지 않을 것**: `client/src/components/home/RoomSheet.tsx`(모바일 방별
제품 목록 시트)의 즉시 토글 동작은 그대로 유지 — 그건 체크리스트 형태의
UI라 클릭=선택/해제가 UX상 자연스럽고 사용자 요청 범위도 아니다.

## 작업

### 1. `client/src/pages/Home.tsx` 수정
기존 `toggleProduct` 함수(194~198번째 줄 근처, `plan.toggleProduct(product)` +
`setFocusProductId` + `recordMarkerClick.mutate`를 함께 하는 함수)는 그대로
유지하되(`RoomSheet`와 `ProductDetailPanel`의 "플랜에 추가하기" 버튼이 계속
이 함수를 씀), **새 함수**를 하나 추가:
```ts
const openProduct = (product: Product) => {
  setFocusProductId(product.id);
  recordMarkerClick.mutate({ productId: product.id, sceneId: nav.currentScene.id, sessionId: analyticsSessionId });
};
```
(`recordMarkerClick` 애널리틱스는 "마커를 눌러서 살펴봄" 이벤트로도
의미가 통하므로 그대로 유지 — 새로 만들 필요 없음.)

`<HomeTourStage ... onToggleProduct={toggleProduct} ... />` 호출부에서
`onToggleProduct={toggleProduct}`를 `onToggleProduct={openProduct}`로 변경
(prop 이름 자체는 HomeTourStage 쪽에서 바꿀 것 — 2번 참고).

### 2. `client/src/components/home/HomeTourStage.tsx` 수정
prop 이름을 의미에 맞게 `onToggleProduct` → `onOpenProduct`로 변경(25번째
줄 인터페이스 선언, 35번째 줄 구조분해, 139번째 줄 `onClick` 세 군데 모두):
```ts
onOpenProduct: (product: Product) => void;
```
```tsx
onClick={() => onOpenProduct(product)}
```
`onFocus={() => onFocusProduct(product.id)}`(140번째 줄, 키보드 포커스 이동
시 패널 여는 것)는 이미 별개 prop이므로 그대로 유지.

### 3. `client/src/pages/Home.tsx`의 `<HomeTourStage>` 호출부 prop 이름도
맞춰서 `onToggleProduct={openProduct}` → `onOpenProduct={openProduct}`로
수정.

### 4. 다른 곳 영향 없음 재확인
`RoomSheet`(`onToggleProduct={toggleProduct}`)와 `ProductDetailPanel`의
`.selection-toggle` 버튼(`onClick={() => onToggleProduct(focusedProduct)}`,
이건 `ProductDetailPanel`이 받는 자기 prop이라 `HomeTourStage`와 이름은
같지만 별개 컴포넌트/별개 prop — 손대지 말 것)은 이번 변경과 무관하게
기존 `toggleProduct`(즉시 추가/제거)를 그대로 쓴다.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 씬 위의 "+" 마커를 클릭하면 하단 플랜바 개수가
  안 바뀌고 상세 패널만 열리는지, (2) 패널 안 "플랜에 추가하기" 버튼을
  눌러야 실제로 플랜바 개수가 올라가는지, (3) 모바일 방 목록 시트에서는
  여전히 항목을 탭하면 바로 추가/제거되는지(기존 동작 유지 확인)
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
