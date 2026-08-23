# 미니맵에 방문한 방 표시 (투어 진행률)

## 배경
상단에 "TOUR 03/06"은 있지만 6개 방 중 실제로 몇 개를 둘러봤는지 표시가
없다. 미니맵(`HomeMinimap`)에 이미 각 방 칸이 있으니, 방문한 방에 작은
체크 표시를 추가해서 진행 상황을 보여준다.

## 작업

### 1. `client/src/hooks/useHomeNavigation.ts` 수정
`sceneIndex` state 선언 다음에 방문 기록 state 추가:
```ts
const [visitedSceneIds, setVisitedSceneIds] = useState<Set<SceneId>>(() => new Set([scenes[sceneIndex].id]));
```
`changeScene` 함수(현재 `setTransitionMode`/`setTransitionDirection`/
`setSceneIndex`를 호출하는 함수) 안에 한 줄 추가:
```ts
const changeScene = (nextIndex: number, mode: TransitionMode = "fade", direction: TransitionDirection = "none") => {
  setTransitionMode(mode);
  setTransitionDirection(direction);
  setSceneIndex(nextIndex);
  setVisitedSceneIds((current) => new Set(current).add(scenes[nextIndex].id));
};
```
반환 객체(`return { ... }`)에 `visitedSceneIds,` 추가.

### 2. `client/src/components/home/HomeMinimap.tsx` 수정
`HomeMinimapProps` 인터페이스에 `visitedSceneIds: Set<Scene["id"]>;` 추가.
구조분해 목록에도 추가.
방 버튼 렌더링 부분에서 `isExpanded`처럼 `const isVisited =
visitedSceneIds.has(scene.id) && scene.id !== currentSceneId;`를 계산해서,
`className`에 `isVisited && "is-visited"` 추가:
```tsx
className={cn("home-minimap-room", scene.id === currentSceneId && "is-active", isVisited && "is-visited")}
```
버튼 안, 기존 `{count > 0 && <i className="home-minimap-badge">{count}</i>}`
다음에 방문 체크 아이콘 추가(제품 담긴 뱃지와 겹치지 않게 반대쪽 모서리):
```tsx
{isVisited && <span className="home-minimap-visited-dot" aria-hidden="true" />}
```
(맨 위에 `import { Check } from "lucide-react";` 등은 필요 없음 — 아래
CSS로 작은 점만 표시.)

### 3. `client/src/pages/Home.tsx` 수정
`<HomeMinimap ... />` 호출부에 `visitedSceneIds={nav.visitedSceneIds}` prop
추가.

### 4. CSS 추가 (`client/src/index.css`, `.home-minimap-badge` 규칙 다음)
```css
.home-minimap-room.is-visited:not(.is-active) { border-color: rgba(212,111,58,.5); }
.home-minimap-visited-dot { position: absolute; bottom: 3px; right: 3px; width: 6px; height: 6px; border-radius: 50%; background: #7eb27d; }
```

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 여러 방을 옮겨 다닌 뒤 미니맵을 열어서, 방문했던
  방(현재 방 제외)에 작은 초록 점이 찍혀 있는지, 아직 안 가본 방엔 없는지
  확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
