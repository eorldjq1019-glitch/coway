# 패널 드래그 핸들 — 그랩 영역 확대 + 텍스트 선택 방지 + 시각 강화

## 배경
사용자가 실사용 중 "제품 설계 보드" 헤더를 잡고 드래그하는 게 잘 안 되고
(그랩 가능 영역이 좁게 느껴짐), 드래그 시도 중 텍스트가 선택되는 문제를
지적함. `ui-ux-pro-max` 스킬의 터치 타겟 44×44px 최소 기준에도 현재
`.panel-head`(높이 약 28px)가 못 미친다.

**CSS만 수정. JS 드래그 로직(방금 복원 완료)은 절대 건드리지 말 것.**

## 작업 (`client/src/index.css`, `client/src/pages/HomeUx.css`)

### 1. 그랩 영역 확대
`.panel-head`에 `min-height: 44px;`와 `padding: 8px 0;` 정도 추가해서 실제
터치/클릭 가능한 세로 영역을 44px 기준에 맞출 것(현재 index.css의
`.panel-head { display: flex; align-items: center; justify-content: space-between; }`
규칙에 추가).

### 2. 텍스트 선택 방지 강화
`.panel-head`, `.panel-kicker`에 명시적으로 `user-select: none;`
`-webkit-user-select: none;` 추가(현재 `.panel-drag-handle`에만 있고
`.panel-head` 자체엔 없음 — 상속에만 의존하지 말고 명시적으로 걸어서 확실히
막을 것).

### 3. 시각적 그랩 신호 추가 (드래그 가능함을 명확히 표시)
`.panel-kicker` 앞이나 뒤에 작은 그립 아이콘을 추가해서 "여기를 잡으세요"가
시각적으로 명확해지게 할 것. `client/src/components/home/ProductDetailPanel.tsx`에서
`lucide-react`의 `GripVertical` 아이콘을 import하고, `panel-kicker` span 안
Sparkles 아이콘 뒤(또는 별도 위치)에 작게 추가:
```tsx
<span className="panel-kicker"><Sparkles size={14} /> 제품 설계 보드 <GripVertical size={13} className="panel-grip-icon" /></span>
```
CSS에 `.panel-grip-icon { margin-left: auto; opacity: .5; }` 추가(선택
사항 — 너무 복잡하게 만들지 말고 심플하게).

### 4. 커서 피드백 확인
`.panel-head { cursor: grab; }` / `.panel-head:active { cursor: grabbing; }`가
이미 `HomeUx.css` 264~265줄 근처에 있음 — 그대로 유지, 중복 추가하지 말 것.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
